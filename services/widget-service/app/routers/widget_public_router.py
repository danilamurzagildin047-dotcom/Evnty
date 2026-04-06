import json
import uuid
from pathlib import Path
from urllib.parse import quote

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, Response
from fastapi.responses import HTMLResponse
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.dependencies import get_db, get_redis
from app.services.api_key_validation_service import APIKeyValidationService
from app.services.rate_limiter import RateLimiter
from app.services.widget_js_service import WidgetJSService
from app.services.widget_service import WidgetService

router = APIRouter(tags=["Widget Public"])

_TEST_PAGE = Path("/app/tests/test-page.html")


def _parse_preview_draft(draft: str | None) -> dict:
    """Безопасно разбирает draft-конфиг из query-параметра."""
    if not draft:
        return {}
    try:
        data = json.loads(draft)
        return data if isinstance(data, dict) else {}
    except (json.JSONDecodeError, TypeError):
        return {}


def _as_bool(value, default: bool) -> bool:
    if isinstance(value, bool):
        return value
    return default


def _as_int(value, default: int) -> int:
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def _as_float(value, default: float) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def _build_map_html(
    events_json: str,
    ymaps_key: str,
    primary_color: str,
    map_theme: str,
    marker_color: str = "",
    map_type: str = "vector",
    cluster_grid_size: int = 64,
) -> str:
    """Генерирует HTML-страницу с картой Яндекс (ymaps3) + кластеризация."""
    bg_color = "#1a1a1a" if map_theme == "dark" else "#fff"
    actual_marker_color = marker_color if marker_color else primary_color
    # Выбираем контрастный цвет текста для маркеров и кластеров
    _mc = actual_marker_color.lstrip("#")
    if len(_mc) == 6:
        _ml = (int(_mc[0:2], 16) * 299 + int(_mc[2:4], 16) * 587 + int(_mc[4:6], 16) * 114) / 1000
    else:
        _ml = 255
    cluster_text_color = "#1a1a1a" if _ml > 150 else "#ffffff"
    is_satellite = "true" if map_type == "satellite" else "false"
    return f"""<!DOCTYPE html>
<html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
html,body{{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:{bg_color}}}
#map{{width:100%;height:100%}}
.evnty-marker{{
  width:28px;height:28px;border-radius:50%;
  border:2px solid #fff;
  box-shadow:0 2px 6px rgba(0,0,0,.35);
  cursor:pointer;
  background:{actual_marker_color};
  transform:translate(-50%,-50%);
  transition:transform .15s;
}}
.evnty-marker:hover{{transform:translate(-50%,-50%) scale(1.25)}}
.evnty-marker.selected{{transform:translate(-50%,-50%) scale(1.35);box-shadow:0 0 0 4px rgba(255,255,255,.7),0 2px 8px rgba(0,0,0,.5);z-index:100}}
.evnty-cluster{{
  display:flex;align-items:center;justify-content:center;
  border-radius:50%;
  border:3px solid rgba(255,255,255,.6);
  box-shadow:0 3px 8px rgba(0,0,0,.4);
  cursor:pointer;
  font-weight:700;
  color:{cluster_text_color};
  background:{actual_marker_color};
  transform:translate(-50%,-50%);
  transition:transform .15s;
  box-sizing:border-box;
}}
.evnty-cluster:hover{{transform:translate(-50%,-50%) scale(1.1)}}
</style>
</head><body>
<div id="map"></div>
<script src="https://api-maps.yandex.ru/v3/?apikey={ymaps_key}&lang=ru_RU"></script>
<script>
var EVENTS={events_json};

ymaps3.ready.then(async function(){{
  var clustererPkg=await ymaps3.import('@yandex/ymaps3-clusterer@0.0.1');
  var YMapClusterer=clustererPkg.YMapClusterer;
  var clusterByGrid=clustererPkg.clusterByGrid;

  // Формируем GeoJSON-совместимые фичи из событий
  var features=EVENTS
    .filter(function(ev){{return ev.latitude&&ev.longitude}})
    .map(function(ev,i){{
      return {{
        type:'Feature',
        id:ev.id||String(i),
        geometry:{{
          type:'Point',
          coordinates:[parseFloat(ev.longitude),parseFloat(ev.latitude)]
        }},
        properties:{{title:ev.title||''}}
      }};
    }});

  var initLocation;
  if(features.length>0){{
    var lons=features.map(function(f){{return f.geometry.coordinates[0];}});
    var lats=features.map(function(f){{return f.geometry.coordinates[1];}});
    var minLon=Math.min.apply(null,lons),maxLon=Math.max.apply(null,lons);
    var minLat=Math.min.apply(null,lats),maxLat=Math.max.apply(null,lats);
    var padLon=Math.max((maxLon-minLon)*0.15,0.05);
    var padLat=Math.max((maxLat-minLat)*0.15,0.05);
    initLocation={{bounds:[[minLon-padLon,minLat-padLat],[maxLon+padLon,maxLat+padLat]]}};
  }}else{{
    initLocation={{center:[37.6173,55.7558],zoom:10}};
  }}

  var map=new ymaps3.YMap(document.getElementById('map'),{{
    location:initLocation,
    mode:'vector'
  }});
  if({is_satellite}){{
    map.addChild(new ymaps3.YMapDefaultSatelliteLayer());
  }}else{{
    map.addChild(new ymaps3.YMapDefaultSchemeLayer({{theme:'{map_theme}'}}));
  }}
  map.addChild(new ymaps3.YMapDefaultFeaturesLayer({{zIndex:1800}}));

  var selectedMarkerEl=null;
  var selectedMarkerId=null;
  var markerElements={{}};

  function makeMarker(feature){{
    var el=document.createElement('div');
    el.className='evnty-marker';
    el.title=feature.properties.title;
    var fid=String(feature.id);
    if(fid===selectedMarkerId){{
      el.classList.add('selected');
      selectedMarkerEl=el;
    }}
    el.addEventListener('click',function(e){{
      e.stopPropagation();
      if(selectedMarkerId===fid){{
        el.classList.remove('selected');
        selectedMarkerEl=null;
        selectedMarkerId=null;
        window.parent.postMessage({{type:'evnty-select',id:null}},'*');
      }}else{{
        if(selectedMarkerEl)selectedMarkerEl.classList.remove('selected');
        el.classList.add('selected');
        selectedMarkerEl=el;
        selectedMarkerId=fid;
        window.parent.postMessage({{type:'evnty-select',id:fid}},'*');
      }}
    }});
    markerElements[fid]=el;
    return new ymaps3.YMapMarker(
      {{coordinates:feature.geometry.coordinates,zIndex:10,mapFollowsOnDrag:false}},
      el
    );
  }}

  function makeCluster(coordinates,clusterFeatures){{
    var size=clusterFeatures.length;
    var dim=size<10?36:size<100?44:52;
    var el=document.createElement('div');
    el.className='evnty-cluster';
    el.style.width=dim+'px';
    el.style.height=dim+'px';
    el.style.fontSize=(dim<44?13:15)+'px';
    el.textContent=size;
    return new ymaps3.YMapMarker(
      {{coordinates:coordinates,zIndex:20,mapFollowsOnDrag:false}},
      el
    );
  }}

  var clusterer=new YMapClusterer({{
    method:clusterByGrid({{gridSize:{cluster_grid_size}}}),
    features:features,
    marker:makeMarker,
    cluster:makeCluster
  }});
  map.addChild(clusterer);

  window.addEventListener('message',function(msg){{
    if(!msg.data)return;
    if(msg.data.type==='evnty-filter'){{
      var ids=msg.data.ids;
      var shown=ids===null?features:features.filter(function(f){{return ids.indexOf(f.id)!==-1;}});
      clusterer.update({{features:shown}});
    }}
    if(msg.data.type==='evnty-select'){{
      var sid=msg.data.id;
      if(selectedMarkerEl){{selectedMarkerEl.classList.remove('selected');selectedMarkerEl=null;}}
      selectedMarkerId=sid||null;
      if(sid){{
        var feat=features.filter(function(f){{return String(f.id)===sid;}})[0];
        if(feat){{
          map.setLocation({{center:feat.geometry.coordinates,zoom:14,duration:400}});
        }}
        // После зума кластеризатор пересоздаст маркеры — makeMarker подхватит selectedMarkerId
        // Но если маркер уже отрисован, выделим его напрямую
        if(markerElements[sid]){{
          markerElements[sid].classList.add('selected');
          selectedMarkerEl=markerElements[sid];
        }}
      }}
    }}
  }});
}});
</script>
</body></html>"""

# CORS headers for cross-origin requests
_CORS_HEADERS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "X-API-Key, Content-Type",
}


async def _fetch_published_events(
    tenant_id: uuid.UUID,
    limit: int | None = None,
    event_ids: list[uuid.UUID] | None = None,
) -> list:
    """Загружает опубликованные события постранично, чтобы не упираться в per_page=100."""
    # Пустой список = явно задано «никаких событий», не запрашиваем ничего
    if event_ids is not None and len(event_ids) == 0:
        return []

    events: list = []
    page = 1
    per_page = 100

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            while True:
                req_params: dict = {
                    "tenant_id": str(tenant_id),
                    "published_only": "true",
                    "page": page,
                    "per_page": per_page,
                }
                if event_ids is not None:
                    req_params["event_ids"] = ",".join(str(eid) for eid in event_ids)
                resp = await client.get(
                    f"{settings.event_service_url}/",
                    params=req_params,
                )
                if resp.status_code != 200:
                    break

                body = resp.json()
                items = body.get("items", []) if isinstance(body, dict) else body
                if not isinstance(items, list) or not items:
                    break

                events.extend(items)

                if limit is not None and len(events) >= limit:
                    return events[:limit]

                if len(items) < per_page:
                    break
                page += 1
    except httpx.HTTPError:
        return events

    return events


@router.options("/init")
async def options_init():
    """CORS preflight for /init."""
    return Response(headers=_CORS_HEADERS)


@router.options("/events")
async def options_events():
    """CORS preflight for /events."""
    return Response(headers=_CORS_HEADERS)


@router.options("/config")
async def options_config():
    """CORS preflight for /config."""
    return Response(headers=_CORS_HEADERS)


@router.get("/test", response_class=HTMLResponse, include_in_schema=False)
async def serve_test_page():
    if not _TEST_PAGE.exists():
        raise HTTPException(404, "Test page not found")
    return HTMLResponse(_TEST_PAGE.read_text())


@router.get("/map-frame", response_class=HTMLResponse)
async def map_frame(
    key: str = Query(..., description="API Key"),
    preview: bool = Query(False, description="Режим предпросмотра без проверки домена"),
    draft: str | None = Query(None, description="JSON-черновик конфигурации для live preview"),
    request: Request = None,
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
):
    """HTML-страница с Яндекс Картой для встраивания в iframe виджета.

    Карта загружается с нашего origin, поэтому ограничения API-ключа
    Яндекс Карт по HTTP Referer не мешают стороннему сайту.
    """
    tenant_id = await _validate_api_key(request, redis, key, preview=preview)

    service = WidgetService(db)
    config = await service.get_by_embed_key(key)
    if not config:
        config = await service.get_or_default(tenant_id)
    draft_data = _parse_preview_draft(draft) if preview else {}

    # Получаем события через event-service (без жёсткого лимита 100)
    events_data = await _fetch_published_events(tenant_id, event_ids=config.event_ids)

    import html as html_mod
    events_json = json.dumps(events_data, ensure_ascii=False, default=str)
    ymaps_key = html_mod.escape(settings.yandex_maps_api_key or "")
    secondary_color = html_mod.escape(str(draft_data.get("secondary_color") or getattr(config, "secondary_color", "#3498db") or "#3498db"))
    map_theme = html_mod.escape(str(draft_data.get("theme") or config.theme or "light"))
    map_type = html_mod.escape(str(draft_data.get("map_type") or getattr(config, "map_type", "vector") or "vector"))
    cluster_grid_size = max(32, min(256, _as_int(draft_data.get("cluster_grid_size"), getattr(config, "cluster_grid_size", 64) or 64)))

    page_html = _build_map_html(events_json, ymaps_key, secondary_color, map_theme, "", map_type, cluster_grid_size)
    return HTMLResponse(page_html, headers={
        "Cache-Control": "no-store",
        "X-Frame-Options": "ALLOWALL",
    })


@router.get("/preview", response_class=HTMLResponse)
async def widget_preview(
    tenant_id: uuid.UUID = Query(...),
    widget_id: uuid.UUID | None = Query(None),
    draft: str | None = Query(None, description="JSON-черновик конфигурации для live preview"),
    db: AsyncSession = Depends(get_db),
):
    """Предпросмотр виджета для админ-панели."""
    import html as html_mod

    service = WidgetService(db)
    config = await service.get_config_by_tenant_or_id(tenant_id, widget_id)
    draft_data = _parse_preview_draft(draft)

    events_data = await _fetch_published_events(tenant_id, event_ids=config.event_ids)
    events_json = json.dumps(events_data, ensure_ascii=False, default=str)

    # --- Цвета ---
    # primary_color = фон виджета, secondary_color = акцент (кнопки, маркеры и т.д.)
    primary_color = html_mod.escape(str(draft_data.get("primary_color") or config.primary_color or "#ffffff"))
    secondary_color = html_mod.escape(str(draft_data.get("secondary_color") or getattr(config, "secondary_color", "#3498db") or "#3498db"))
    accent_color = secondary_color

    # --- Видимость блоков ---
    show_search = "true" if _as_bool(draft_data.get("show_search"), config.show_search) else "false"
    show_list   = "true" if _as_bool(draft_data.get("show_list"),   config.show_list)   else "false"
    show_map    = "true" if _as_bool(draft_data.get("show_map"),    config.show_map)    else "false"

    # --- Тема (влияет только на карту, не на виджет) ---
    theme = html_mod.escape(str(draft_data.get("theme") or config.theme or "light"))
    # Фон виджета берётся из primary_color
    bg_color     = primary_color
    # Определяем яркость фона для выбора цвета текста
    _pr = primary_color.lstrip("#")
    if len(_pr) == 6:
        _lum = (int(_pr[0:2], 16) * 299 + int(_pr[2:4], 16) * 587 + int(_pr[4:6], 16) * 114) / 1000
    else:
        _lum = 255
    _is_light_bg = _lum > 128
    text_color   = "#1f2937" if _is_light_bg else "#f3f4f6"
    border_color = "rgba(0,0,0,0.12)" if _is_light_bg else "rgba(255,255,255,0.12)"
    input_bg     = "rgba(0,0,0,0.05)" if _is_light_bg else "rgba(255,255,255,0.07)"
    input_border = "rgba(0,0,0,0.2)" if _is_light_bg else "rgba(255,255,255,0.2)"
    hover_bg     = "rgba(0,0,0,0.06)" if _is_light_bg else "rgba(255,255,255,0.08)"
    # На ярких/тёмных фонах используем более контрастный sub-color
    sub_color    = "#374151" if _is_light_bg else "#d1d5db"

    # --- Шрифт ---
    font_family = html_mod.escape(str(draft_data.get("font_family") or getattr(config, "font_family", "system") or "system"))
    _font_stacks = {
        "roboto": "'Roboto',sans-serif",
        "inter": "'Inter',sans-serif",
        "montserrat": "'Montserrat',sans-serif",
    }
    font_stack = _font_stacks.get(font_family, "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif")
    _font_links = {
        "roboto": "<link rel='preconnect' href='https://fonts.googleapis.com'><link href='https://fonts.googleapis.com/css2?family=Roboto:wght@400;600;700&display=swap' rel='stylesheet'>",
        "inter":  "<link rel='preconnect' href='https://fonts.googleapis.com'><link href='https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap' rel='stylesheet'>",
        "montserrat": "<link rel='preconnect' href='https://fonts.googleapis.com'><link href='https://fonts.googleapis.com/css2?family=Montserrat:wght@400;600;700&display=swap' rel='stylesheet'>",
    }
    font_link = _font_links.get(font_family, "")

    # --- Раскладка ---
    layout = str(draft_data.get("layout") or getattr(config, "layout", "vertical") or "vertical")
    map_height = max(200, min(800, _as_int(draft_data.get("map_height"), getattr(config, "map_height", 400) or 400)))

    # --- Карточки ---
    event_card_style = html_mod.escape(str(draft_data.get("event_card_style") or config.event_card_style or "compact"))
    card_border_radius = max(0, min(24, _as_int(draft_data.get("card_border_radius"), getattr(config, "card_border_radius", 8) or 8)))
    card_shadow_key = str(draft_data.get("card_shadow") or getattr(config, "card_shadow", "soft") or "soft")
    _shadows = {"none": "none", "soft": "0 1px 3px rgba(0,0,0,.08)", "strong": "0 4px 12px rgba(0,0,0,.12)"}
    card_shadow_css = _shadows.get(card_shadow_key, _shadows["soft"])
    show_price = "true" if _as_bool(draft_data.get("show_price"), getattr(config, "show_price", True)) else "false"
    show_date  = "true" if _as_bool(draft_data.get("show_date"),  getattr(config, "show_date",  True)) else "false"
    show_image = "true" if _as_bool(draft_data.get("show_image"), getattr(config, "show_image", False)) else "false"
    date_format = html_mod.escape(str(draft_data.get("date_format") or getattr(config, "date_format", "short") or "short"))
    event_link_target = html_mod.escape(str(draft_data.get("event_link_target") or getattr(config, "event_link_target", "_blank") or "_blank"))

    # --- Список ---
    events_per_page = max(1, min(100, _as_int(draft_data.get("events_per_page"), getattr(config, "events_per_page", 20) or 20)))
    default_sort = html_mod.escape(str(draft_data.get("default_sort") or getattr(config, "default_sort", "date_asc") or "date_asc"))

    # --- Контент ---
    header_text_value = draft_data.get("header_text") if "header_text" in draft_data else config.header_text
    header_text_js = json.dumps(header_text_value, ensure_ascii=False) if header_text_value is not None else "null"
    search_placeholder_val = draft_data.get("search_placeholder") if "search_placeholder" in draft_data else getattr(config, "search_placeholder", None)
    search_placeholder_js = json.dumps(search_placeholder_val or "Поиск событий...", ensure_ascii=False)
    show_more_url_val = draft_data.get("show_more_url") if "show_more_url" in draft_data else getattr(config, "show_more_url", None)
    show_more_url_js = json.dumps(show_more_url_val, ensure_ascii=False) if show_more_url_val else "null"

    # --- URL карты ---
    map_frame_src = f"/api/widgets/map-frame-preview?tenant_id={tenant_id}"
    if draft:
        map_frame_src = f"{map_frame_src}&draft={quote(draft, safe='')}"

    # --- Layout CSS ---
    if layout == "side_by_side":
        layout_css = (
            f"@media(min-width:520px){{"
            f".content-wrap{{flex-direction:row}}"
            f".map-section{{flex:0 0 55%;min-width:0}}"
            f".list-section{{flex:1;max-height:{map_height}px;border-left:1px solid {border_color}}}"
            f"}}"
        )
        content_wrap_extra = ""
    else:
        layout_css = ""
        content_wrap_extra = ""

    preview_html = f"""<!DOCTYPE html>
<html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
{font_link}
<style>
*{{margin:0;padding:0;box-sizing:border-box}}
body{{font-family:{font_stack};background:{bg_color}}}
.widget{{width:100%;background:{bg_color};color:{text_color}}}
.widget-header{{padding:14px 16px;font-weight:700;font-size:16px;border-bottom:1px solid {border_color};border-left:4px solid {accent_color};padding-left:12px}}
.search-wrap{{padding:10px 12px;border-bottom:1px solid {border_color}}}
.search-input{{width:100%;padding:9px 12px;border:1.5px solid {input_border};border-radius:6px;font-size:14px;background:{input_bg};color:{text_color};outline:none;transition:border-color .15s,box-shadow .15s}}
.search-input:focus{{border-color:{accent_color};box-shadow:0 0 0 3px {accent_color}22}}
.content-wrap{{display:flex;flex-direction:column}}
{layout_css}
.map-section{{}}
.map-container{{width:100%;height:{map_height}px}}
.map-container iframe{{width:100%;height:100%;border:none;display:block}}
.list-section{{flex:1;overflow-y:auto}}
.event-card{{padding:12px 16px;border-bottom:1px solid {border_color};cursor:pointer;transition:background .12s;border-left:3px solid transparent;border-radius:{card_border_radius}px;box-shadow:{card_shadow_css};margin:0}}
.event-card:hover{{background:{hover_bg};border-left-color:{accent_color}}}
.event-img{{width:100%;height:110px;object-fit:cover;display:block;border-radius:{card_border_radius}px {card_border_radius}px 0 0}}
.event-title{{font-weight:600;font-size:14px;line-height:1.35;margin-bottom:3px}}
.event-meta{{font-size:12px;color:{sub_color};display:flex;flex-wrap:wrap;gap:6px;margin-top:2px}}
.event-price{{color:{accent_color};font-weight:600}}
.event-desc{{font-size:12px;color:{sub_color};margin-top:5px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:1.4}}
.load-more-btn{{display:none;width:100%;padding:11px;text-align:center;font-size:13px;font-weight:600;color:#fff;background:{accent_color};border:none;cursor:pointer;transition:opacity .12s}}
.load-more-btn:hover{{opacity:.85}}
.show-more-link{{display:block;padding:11px;text-align:center;font-size:13px;font-weight:600;color:{accent_color};text-decoration:none;border-top:1px solid {border_color};transition:background .12s}}
.show-more-link:hover{{background:{hover_bg}}}
.empty{{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:48px 24px;color:{sub_color};text-align:center}}
.empty svg{{margin-bottom:12px;opacity:.35}}
.empty p{{font-size:14px;line-height:1.5;max-width:240px}}
.empty-state{{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:60px 24px;color:{sub_color};text-align:center}}
.empty-state svg{{margin-bottom:16px;opacity:.4}}
.empty-state p{{font-size:15px;line-height:1.5;max-width:280px}}
</style>
</head><body>
<div class="widget">
  <div id="slot-header" style="display:none"></div>
  <div id="slot-search"></div>
  <div class="content-wrap">
    <div class="map-section" id="slot-map" style="display:none"></div>
    <div class="list-section" id="slot-list" style="display:none"></div>
  </div>
  <div id="slot-footer"></div>
  <div id="slot-empty" style="display:none"></div>
</div>
<script>
var EVENTS={events_json};
var SHOW_SEARCH={show_search};
var SHOW_LIST={show_list};
var SHOW_MAP={show_map};
var CARD_STYLE='{event_card_style}';
var HEADER_TEXT={header_text_js};
var SHOW_PRICE={show_price};
var SHOW_DATE={show_date};
var SHOW_IMAGE={show_image};
var DATE_FMT='{date_format}';
var LINK_TARGET='{event_link_target}';
var SEARCH_PH={search_placeholder_js};
var SHOW_MORE_URL={show_more_url_js};
var DEFAULT_SORT='{default_sort}';
var EVENTS_PP={events_per_page};

var sortedEvts=sortFn(EVENTS,DEFAULT_SORT);
var filteredEvts=sortedEvts;
var shownCount=0;

function sortFn(arr,s){{
  var a=arr.slice();
  if(s==='date_desc')a.sort(function(x,y){{return new Date(y.start_date||0)-new Date(x.start_date||0);}});
  else if(s==='price_asc')a.sort(function(x,y){{return(x.price_min||0)-(y.price_min||0);}});
  else a.sort(function(x,y){{return new Date(x.start_date||0)-new Date(y.start_date||0);}});
  return a;
}}

function fmtDate(ds){{
  if(!ds)return'';var d=new Date(ds);if(isNaN(d))return'';
  if(DATE_FMT==='full')return d.toLocaleDateString('ru',{{day:'numeric',month:'long',year:'numeric',weekday:'short'}});
  return d.toLocaleDateString('ru',{{day:'numeric',month:'short',year:'numeric'}});
}}

function esc(s){{var d=document.createElement('div');d.appendChild(document.createTextNode(s||''));return d.innerHTML}}

// Заголовок
if(HEADER_TEXT !== null){{
  var sh=document.getElementById('slot-header');
  sh.style.display='';
  sh.innerHTML='<div class="widget-header">'+esc(HEADER_TEXT)+'</div>';
}}

// Поиск
if(SHOW_SEARCH){{
  var sw=document.createElement('div');sw.className='search-wrap';
  var inp=document.createElement('input');inp.className='search-input';
  inp.placeholder=SEARCH_PH;
  inp.addEventListener('input',function(e){{
    var q=e.target.value.toLowerCase();
    filteredEvts=sortedEvts.filter(function(ev){{
      return ev.title.toLowerCase().indexOf(q)!==-1||(ev.city&&ev.city.toLowerCase().indexOf(q)!==-1);
    }});
    shownCount=0;
    var ls=document.getElementById('slot-list');if(ls)ls.innerHTML='';
    renderMore();
  }});
  sw.appendChild(inp);document.getElementById('slot-search').appendChild(sw);
}}

// Карта
if(SHOW_MAP){{
  var ms=document.getElementById('slot-map');ms.style.display='';
  var mc=document.createElement('div');mc.className='map-container';
  var mf=document.createElement('iframe');
  mf.src=window.location.origin+'{map_frame_src}';
  mf.setAttribute('title','Карта мероприятий');
  mc.appendChild(mf);ms.appendChild(mc);
}}

// Список
if(SHOW_LIST){{
  document.getElementById('slot-list').style.display='';
  renderMore();
  var lmb=document.createElement('button');lmb.className='load-more-btn';lmb.id='lmb';
  lmb.onclick=function(){{renderMore();}};
  document.getElementById('slot-list').after(lmb);
  updMoreBtn();
}}

if(SHOW_MORE_URL){{
  var sml=document.createElement('a');sml.className='show-more-link';
  sml.href=SHOW_MORE_URL;sml.target='_blank';sml.rel='noopener';
  sml.textContent='Смотреть все события →';
  document.getElementById('slot-footer').appendChild(sml);
}}

// Заглушка если все блоки отключены
if(HEADER_TEXT===null && !SHOW_SEARCH && !SHOW_MAP && !SHOW_LIST){{
  var se=document.getElementById('slot-empty');se.style.display='';
  se.innerHTML='<div class="empty-state">'
    +'<svg width="48" height="48" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">'
    +'<path stroke-linecap="round" stroke-linejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.646.87a6.47 6.47 0 0 1 .636.382c.304.227.672.319 1.036.22l1.236-.362c.527-.154 1.093.06 1.368.532l1.296 2.245c.275.473.166 1.07-.256 1.409l-1.023.919c-.285.256-.428.639-.405 1.031q.017.282.017.568 0 .286-.017.568c-.023.392.12.775.405 1.031l1.023.919c.422.34.531.936.256 1.409l-1.296 2.245c-.275.473-.84.686-1.368.532l-1.236-.362c-.364-.099-.732-.007-1.036.22a6.5 6.5 0 0 1-.636.382c-.333.184-.583.496-.646.87l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.212-1.281c-.063-.374-.313-.686-.647-.87a6.5 6.5 0 0 1-.636-.382c-.304-.227-.672-.319-1.035-.22l-1.237.362c-.527.154-1.093-.06-1.368-.532L3.57 16.14c-.275-.473-.166-1.07.256-1.409l1.023-.919c.285-.256.428-.639.405-1.031A6 6 0 0 1 5.237 12q0-.286.017-.568c.023-.392-.12-.775-.405-1.031l-1.023-.919c-.422-.339-.53-.936-.256-1.409l1.297-2.245c.274-.473.84-.686 1.368-.532l1.236.362c.364.099.732.007 1.036-.22.2-.15.413-.284.636-.382.334-.184.584-.496.647-.87zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0"/>'
    +'</svg>'
    +'<p>Включите блоки виджета<br>в настройках слева</p>'
    +'</div>';
}}

function renderMore(){{
  var ls=document.getElementById('slot-list');if(!ls)return;
  var batch=filteredEvts.slice(shownCount,shownCount+EVENTS_PP);
  if(batch.length===0&&shownCount===0){{
    ls.innerHTML='<div class="empty">'
      +'<svg width="40" height="40" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">'
      +'<path stroke-linecap="round" stroke-linejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5"/>'
      +'</svg>'
      +'<p>Событий пока нет</p>'
      +'</div>';
    updMoreBtn();return;
  }}
  batch.forEach(function(ev){{
    var card=document.createElement('div');card.className='event-card';
    if(ev.url)card.onclick=function(){{window.open(ev.url,LINK_TARGET);}};
    var h='';
    var imgSrc=ev.image_url||ev.cover_url||ev.thumbnail_url||'';
    if(SHOW_IMAGE&&imgSrc)h+='<img class="event-img" src="'+esc(imgSrc)+'" alt="">';
    var pad=SHOW_IMAGE&&imgSrc?'8px 12px 12px':'0';
    h+='<div style="padding:'+pad+'">';
    h+='<div class="event-title">'+esc(ev.title)+'</div>';
    var metas=[];
    if(SHOW_DATE&&ev.start_date)metas.push(fmtDate(ev.start_date));
    if(ev.city)metas.push(esc(ev.city));
    if(SHOW_PRICE){{if(ev.price_min!=null)metas.push('<span class="event-price">от '+ev.price_min+' ₽</span>');else metas.push('<span class="event-price">Бесплатно</span>');}}
    if(metas.length)h+='<div class="event-meta">'+metas.map(function(m){{return'<span>'+m+'</span>';}}).join('')+'</div>';
    if(CARD_STYLE==='full'&&ev.description)h+='<div class="event-desc">'+esc(ev.description)+'</div>';
    h+='</div>';
    card.innerHTML=h;ls.appendChild(card);
  }});
  shownCount+=batch.length;updMoreBtn();
}}

function updMoreBtn(){{
  var b=document.getElementById('lmb');if(!b)return;
  var rem=filteredEvts.length-shownCount;
  if(rem>0){{b.textContent='Показать ещё ('+rem+')';b.style.display='block';}}
  else b.style.display='none';
  notifyH();
}}

function notifyH(){{
  var bh=document.body?document.body.scrollHeight:0;
  var rh=document.documentElement?document.documentElement.scrollHeight:0;
  var h=Math.max(bh,rh,1);
  if(window.parent&&window.parent!==window)window.parent.postMessage({{type:'evnty-preview-height',height:h}},window.location.origin);
}}

window.addEventListener('load',function(){{notifyH();setTimeout(notifyH,150);setTimeout(notifyH,500);}});
if(window.ResizeObserver&&document.body)new ResizeObserver(function(){{notifyH();}}).observe(document.body);
notifyH();
</script>
</body></html>"""
    return HTMLResponse(preview_html, headers={"X-Frame-Options": "SAMEORIGIN"})


@router.get("/map-frame-preview", response_class=HTMLResponse)
async def map_frame_preview(
    tenant_id: uuid.UUID = Query(...),
    widget_id: uuid.UUID | None = Query(None),
    draft: str | None = Query(None, description="JSON-черновик конфигурации для live preview"),
    db: AsyncSession = Depends(get_db),
):
    """Карта для iframe предпросмотра (без API-ключа, по tenant_id)."""
    import html as html_mod

    service = WidgetService(db)
    config = await service.get_config_by_tenant_or_id(tenant_id, widget_id)
    draft_data = _parse_preview_draft(draft)

    events_data = await _fetch_published_events(tenant_id, event_ids=config.event_ids)

    events_json = json.dumps(events_data, ensure_ascii=False, default=str)
    ymaps_key = html_mod.escape(settings.yandex_maps_api_key or "")
    secondary_color = html_mod.escape(str(draft_data.get("secondary_color") or getattr(config, "secondary_color", "#3498db") or "#3498db"))
    map_theme = html_mod.escape(str(draft_data.get("theme") or config.theme or "light"))
    map_type = html_mod.escape(str(draft_data.get("map_type") or getattr(config, "map_type", "vector") or "vector"))
    cluster_grid_size = max(32, min(256, _as_int(draft_data.get("cluster_grid_size"), getattr(config, "cluster_grid_size", 64) or 64)))

    page_html = _build_map_html(events_json, ymaps_key, secondary_color, map_theme, "", map_type, cluster_grid_size)
    return HTMLResponse(page_html, headers={"X-Frame-Options": "SAMEORIGIN"})


async def _validate_api_key(
    request: Request,
    redis: Redis,
    api_key: str,
    preview: bool = False,
) -> uuid.UUID:
    """Общая логика валидации API ключа + rate limiting."""
    # Rate limiting
    limiter = RateLimiter(redis)
    if not await limiter.check(api_key):
        raise HTTPException(429, "Превышен лимит запросов")

    origin = None if preview else (request.headers.get("origin") or request.headers.get("referer"))

    valid, tenant_id = await APIKeyValidationService.validate(api_key, origin)
    if not valid or not tenant_id:
        raise HTTPException(403, "Невалидный API ключ или Origin")

    return tenant_id


@router.get("/widget.js")
async def get_widget_js(
    key: str = Query(..., description="API Key"),
    preview: bool = Query(False, description="Режим предпросмотра без проверки домена"),
    redis: Redis = Depends(get_redis),
    request: Request = None,
):
    """Генерация персонализированного widget.js."""
    # Валидируем ключ (без rate limiting для .js файла — он кэшируется)
    origin = None if preview else (request.headers.get("origin") or request.headers.get("referer"))
    valid, tenant_id = await APIKeyValidationService.validate(key, origin)
    if not valid:
        raise HTTPException(403, "Невалидный API ключ")

    js_content = WidgetJSService.generate(key, preview_mode=preview)
    return Response(
        content=js_content,
        media_type="application/javascript; charset=utf-8",
        headers={
            "Cache-Control": "public, max-age=300",
            **_CORS_HEADERS,
        },
    )


@router.get("/init")
async def widget_init(
    request: Request,
    x_api_key: str = Header(..., alias="X-API-Key"),
    preview: bool = Query(False, description="Режим предпросмотра без проверки домена"),
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
):
    """Инициализация виджета — возвращает конфиг."""
    tenant_id = await _validate_api_key(request, redis, x_api_key, preview=preview)

    service = WidgetService(db)
    config = await service.get_by_embed_key(x_api_key)
    if not config:
        config = await service.get_or_default(tenant_id)

    return Response(
        content=json.dumps({
            "primary_color": config.primary_color,
            "secondary_color": getattr(config, "secondary_color", "#f0f4f8"),
            "marker_color": getattr(config, "marker_color", None),
            "theme": config.theme,
            "font_family": getattr(config, "font_family", "system"),
            "enabled_filters": config.enabled_filters,
            "show_list": config.show_list,
            "show_search": config.show_search,
            "show_map": config.show_map,
            "layout": getattr(config, "layout", "vertical"),
            "map_height": getattr(config, "map_height", 400),
            "map_type": getattr(config, "map_type", "vector"),
            "cluster_grid_size": getattr(config, "cluster_grid_size", 64),
            "event_card_style": config.event_card_style,
            "card_border_radius": getattr(config, "card_border_radius", 8),
            "card_shadow": getattr(config, "card_shadow", "soft"),
            "show_price": getattr(config, "show_price", True),
            "show_date": getattr(config, "show_date", True),
            "show_image": getattr(config, "show_image", False),
            "date_format": getattr(config, "date_format", "short"),
            "event_link_target": getattr(config, "event_link_target", "_blank"),
            "events_per_page": getattr(config, "events_per_page", 20),
            "default_sort": getattr(config, "default_sort", "date_asc"),
            "header_text": config.header_text,
            "search_placeholder": getattr(config, "search_placeholder", None),
            "show_more_url": getattr(config, "show_more_url", None),
        }),
        media_type="application/json",
        headers=_CORS_HEADERS,
    )


@router.get("/events")
async def widget_events(
    request: Request,
    x_api_key: str = Header(..., alias="X-API-Key"),
    preview: bool = Query(False, description="Режим предпросмотра без проверки домена"),
    category_id: uuid.UUID | None = None,
    city: str | None = None,
    date_from: str | None = None,
    date_to: str | None = None,
    search: str | None = None,
    page: int = Query(default=1, ge=1),
    per_page: int = Query(default=50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
):
    """Получение событий tenant'а через Event Service."""
    tenant_id = await _validate_api_key(request, redis, x_api_key, preview=preview)

    service = WidgetService(db)
    config = await service.get_by_embed_key(x_api_key)
    widget_event_ids = config.event_ids if config else None

    # Пустой список = явно задано «никаких событий»
    if widget_event_ids is not None and len(widget_event_ids) == 0:
        return Response(
            content='{"items":[],"total":0,"page":1,"per_page":20}',
            media_type="application/json",
            headers=_CORS_HEADERS,
        )

    params: dict = {
        "tenant_id": str(tenant_id),
        "published_only": "true",
        "page": page,
        "per_page": per_page,
    }
    if category_id:
        params["category_id"] = str(category_id)
    if city:
        params["city"] = city
    if date_from:
        params["date_from"] = date_from
    if date_to:
        params["date_to"] = date_to
    if search:
        params["search"] = search
    if widget_event_ids is not None:
        params["event_ids"] = ",".join(str(eid) for eid in widget_event_ids)

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                f"{settings.event_service_url}/",
                params=params,
            )
            resp.raise_for_status()
            return Response(
                content=resp.content,
                media_type="application/json",
                headers=_CORS_HEADERS,
            )
    except httpx.HTTPError:
        raise HTTPException(502, "Ошибка получения событий")


@router.get("/config")
async def widget_config(
    request: Request,
    x_api_key: str = Header(..., alias="X-API-Key"),
    preview: bool = Query(False, description="Режим предпросмотра без проверки домена"),
    draft: str | None = Query(None, description="JSON-черновик конфигурации для live preview"),
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
):
    """Получение конфига виджета (публичный)."""
    tenant_id = await _validate_api_key(request, redis, x_api_key, preview=preview)

    service = WidgetService(db)
    config = await service.get_by_embed_key(x_api_key)
    if not config:
        config = await service.get_or_default(tenant_id)
    draft_data = _parse_preview_draft(draft) if preview else {}

    return Response(
        content=json.dumps({
            "primary_color": str(draft_data.get("primary_color") or config.primary_color),
            "secondary_color": str(draft_data.get("secondary_color") or getattr(config, "secondary_color", "#f0f4f8")),
            "marker_color": draft_data.get("marker_color") if "marker_color" in draft_data else getattr(config, "marker_color", None),
            "theme": str(draft_data.get("theme") or config.theme),
            "font_family": str(draft_data.get("font_family") or getattr(config, "font_family", "system")),
            "enabled_filters": draft_data.get("enabled_filters") if isinstance(draft_data.get("enabled_filters"), list) else config.enabled_filters,
            "show_list": _as_bool(draft_data.get("show_list"), config.show_list),
            "show_search": _as_bool(draft_data.get("show_search"), config.show_search),
            "show_map": _as_bool(draft_data.get("show_map"), config.show_map),
            "layout": str(draft_data.get("layout") or getattr(config, "layout", "vertical")),
            "map_height": max(200, min(800, _as_int(draft_data.get("map_height"), getattr(config, "map_height", 400)))),
            "map_type": str(draft_data.get("map_type") or getattr(config, "map_type", "vector")),
            "cluster_grid_size": max(32, min(256, _as_int(draft_data.get("cluster_grid_size"), getattr(config, "cluster_grid_size", 64)))),
            "event_card_style": str(draft_data.get("event_card_style") or config.event_card_style),
            "card_border_radius": max(0, min(24, _as_int(draft_data.get("card_border_radius"), getattr(config, "card_border_radius", 8)))),
            "card_shadow": str(draft_data.get("card_shadow") or getattr(config, "card_shadow", "soft")),
            "show_price": _as_bool(draft_data.get("show_price"), getattr(config, "show_price", True)),
            "show_date": _as_bool(draft_data.get("show_date"), getattr(config, "show_date", True)),
            "show_image": _as_bool(draft_data.get("show_image"), getattr(config, "show_image", False)),
            "date_format": str(draft_data.get("date_format") or getattr(config, "date_format", "short")),
            "event_link_target": str(draft_data.get("event_link_target") or getattr(config, "event_link_target", "_blank")),
            "events_per_page": max(1, min(100, _as_int(draft_data.get("events_per_page"), getattr(config, "events_per_page", 20)))),
            "default_sort": str(draft_data.get("default_sort") or getattr(config, "default_sort", "date_asc")),
            "list_display": str(draft_data.get("list_display") or getattr(config, "list_display", "scroll")),
            "header_text": draft_data.get("header_text") if "header_text" in draft_data else config.header_text,
            "search_placeholder": draft_data.get("search_placeholder") if "search_placeholder" in draft_data else getattr(config, "search_placeholder", None),
            "show_more_url": draft_data.get("show_more_url") if "show_more_url" in draft_data else getattr(config, "show_more_url", None),
            "checkout_base_url": None if preview else settings.frontend_url,
        }),
        media_type="application/json",
        headers=_CORS_HEADERS,
    )
