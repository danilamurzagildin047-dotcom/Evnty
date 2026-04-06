from app.config import settings


class WidgetJSService:
    """Генерация персонализированного widget.js."""

    @staticmethod
    def generate(api_key: str, preview_mode: bool = False) -> str:
        widget_base_url = settings.widget_public_url
        preview_flag = "true" if preview_mode else "false"

        return f"""(function() {{
  'use strict';

  var API_KEY = '{api_key}';
  var BASE_URL = '{widget_base_url}';
  var PREVIEW_MODE = {preview_flag};
  var DRAFT_JSON = '';
  try {{
    var currentScript = document.currentScript;
    if (currentScript && currentScript.src) {{
      var scriptUrl = new URL(currentScript.src, window.location.href);
      var inferredPath = scriptUrl.pathname.replace(/\\/widget\\.js$/, '');
      BASE_URL = scriptUrl.origin + inferredPath;
      if (PREVIEW_MODE) {{
        var draftParam = scriptUrl.searchParams.get('draft');
        if (draftParam) DRAFT_JSON = draftParam;
      }}
    }}
  }} catch (e) {{
    // fallback to configured BASE_URL
  }}
  var previewParams = new URLSearchParams();
  if (PREVIEW_MODE) {{
    previewParams.set('preview', '1');
    if (DRAFT_JSON) previewParams.set('draft', DRAFT_JSON);
  }}
  var PREVIEW_PATH_QUERY = previewParams.toString() ? ('?' + previewParams.toString()) : '';

  var container = document.getElementById('eventlist-widget');
  if (!container) {{
    console.error('[EventList] Container #eventlist-widget not found');
    return;
  }}

  // Создаём Shadow DOM для изоляции стилей
  var shadow = container.attachShadow({{ mode: 'open' }});

  var style = document.createElement('style');
  style.textContent = `
    :host {{
      display: block;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      overflow-x: hidden;
    }}
    .evnty-widget {{
      width: 100%;
      border-radius: 0;
      box-sizing: border-box;
      position: relative;
      overflow-x: hidden;
    }}
    .evnty-widget.theme-light {{
      background: var(--bg-color, #fff);
      color: var(--text-color, #1f2937);
    }}
    .evnty-widget.theme-dark {{
      background: var(--bg-color, #1f2937);
      color: var(--text-color, #f3f4f6);
    }}
    .evnty-header {{
      padding: 14px 16px;
      font-weight: 700;
      font-size: 16px;
      border-bottom: 1px solid var(--border-color, rgba(0,0,0,0.12));
      border-left: 4px solid var(--accent-color, #3498db);
      padding-left: 12px;
    }}
    .evnty-map-container {{
      width: 100%;
      height: var(--map-height, 400px);
      position: relative;
      z-index: 1;
    }}
    .evnty-search-wrap {{
    }}
    .evnty-search-row {{
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 16px;
      border-bottom: 1px solid var(--border-color, rgba(0,0,0,0.12));
      box-sizing: border-box;
    }}
    .evnty-search {{
      flex: 1;
      padding: 8px 12px;
      border: 1px solid var(--input-border, rgba(0,0,0,0.2));
      border-radius: 6px;
      font-size: 14px;
      box-sizing: border-box;
      background: var(--input-bg, rgba(0,0,0,0.05));
      color: inherit;
      outline: none;
      min-width: 0;
    }}
    .evnty-search:focus {{
      border-color: var(--accent-color, #3498db);
    }}
    .evnty-filter-toggle {{
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 8px 12px;
      background: var(--input-bg, rgba(0,0,0,0.05));
      border: 1px solid var(--input-border, rgba(0,0,0,0.2));
      border-radius: 6px;
      cursor: pointer;
      color: var(--text-color, #1f2937);
      font-size: 13px;
      font-weight: 500;
      white-space: nowrap;
      flex-shrink: 0;
      transition: background 0.12s, border-color 0.12s;
    }}
    .evnty-filter-toggle:hover {{
      background: var(--hover-bg, rgba(0,0,0,0.08));
    }}
    .evnty-filter-toggle.active {{
      background: var(--accent-color, #3498db);
      color: var(--accent-text, #fff);
      border-color: var(--accent-color, #3498db);
    }}
    .evnty-filter-arrow {{
      transition: transform 0.2s;
      opacity: 0.6;
    }}
    .evnty-filter-toggle.open .evnty-filter-arrow {{
      transform: rotate(180deg);
    }}
    .evnty-filter-backdrop {{
      display: none;
    }}
    .evnty-filter-panel {{
      display: none;
      flex-direction: column;
      gap: 14px;
      padding: 14px 16px;
      background: var(--bg-color, #fff);
      border-bottom: 1px solid var(--border-color, rgba(0,0,0,0.14));
      box-sizing: border-box;
    }}
    .evnty-filter-panel.open {{
      display: flex;
    }}
    .evnty-filter-pair-row {{
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
    }}
    .evnty-filter-group {{
      display: flex;
      flex-direction: column;
      gap: 6px;
    }}
    .evnty-filter-group-label {{
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--sub-color, #6b7280);
      margin: 0;
    }}
    .evnty-filter-row {{
      display: flex;
      align-items: center;
      gap: 8px;
    }}
    .evnty-filter-row span {{
      font-size: 12px;
      color: var(--sub-color, #6b7280);
      flex-shrink: 0;
    }}
    .evnty-filter-input {{
      flex: 1;
      padding: 6px 10px;
      border: 1px solid var(--input-border, rgba(0,0,0,0.2));
      border-radius: 6px;
      font-size: 13px;
      box-sizing: border-box;
      background: var(--input-bg, rgba(0,0,0,0.05));
      color: inherit;
      outline: none;
      min-width: 0;
    }}
    .evnty-filter-input:focus {{
      border-color: var(--accent-color, #3498db);
    }}
    .evnty-filter-select {{
      width: 100%;
      padding: 6px 10px;
      border: 1px solid var(--input-border, rgba(0,0,0,0.2));
      border-radius: 6px;
      font-size: 13px;
      box-sizing: border-box;
      background: var(--input-bg, rgba(0,0,0,0.05));
      color: inherit;
      outline: none;
      cursor: pointer;
      -webkit-appearance: none;
      appearance: none;
      background-image: url("data:image/svg+xml,%3Csvg width='10' height='6' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%236b7280' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
      background-repeat: no-repeat;
      background-position: right 10px center;
      padding-right: 28px;
    }}
    .evnty-filter-select:focus {{
      border-color: var(--accent-color, #3498db);
    }}
    .evnty-list {{
      overflow-y: auto;
      height: var(--list-height, auto);
      max-height: var(--list-max-height, none);
      -webkit-overflow-scrolling: touch;
    }}
    .evnty-event-card {{
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) auto;
      align-items: center;
      gap: 16px;
      padding: 16px;
      padding-left: 12px;
      border-bottom: 1px solid var(--border-color, rgba(0,0,0,0.12));
      border-left: 4px solid transparent;
      cursor: pointer;
      transition: background 0.12s, border-left-color 0.12s;
    }}
    .evnty-event-card:hover {{
      background: var(--hover-bg, rgba(0,0,0,0.06));
      border-left-color: var(--accent-color, #3498db);
    }}
    .evnty-event-card.selected {{
      background: var(--hover-bg, rgba(0,0,0,0.08));
      border-left-color: var(--accent-color, #3498db);
    }}
    .evnty-card-info {{
      min-width: 0;
    }}
    .evnty-card-category {{
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: var(--sub-color, #6b7280);
      margin-bottom: 2px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }}
    .evnty-card-title {{
      font-weight: 700;
      font-size: 15px;
      line-height: 1.3;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }}
    .evnty-card-date {{
      display: flex;
      align-items: center;
      gap: 6px;
    }}
    .evnty-card-day {{
      font-size: 28px;
      font-weight: 700;
      line-height: 1;
      min-width: 2ch;
      text-align: right;
      font-variant-numeric: tabular-nums;
    }}
    .evnty-card-date-text {{
      font-size: 11px;
      text-transform: uppercase;
      color: var(--sub-color, #6b7280);
      line-height: 1.3;
    }}
    .evnty-card-venue {{
      min-width: 0;
    }}
    .evnty-card-city {{
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: var(--sub-color, #6b7280);
      margin-bottom: 2px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }}
    .evnty-card-address {{
      font-size: 14px;
      font-weight: 600;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }}
    .evnty-card-price {{
      display: inline-block;
      padding: 8px 16px;
      background: var(--accent-color, #3498db);
      color: var(--accent-text, #fff);
      border-radius: 6px;
      font-weight: 600;
      font-size: 14px;
      white-space: nowrap;
      justify-self: end;
      min-width: 90px;
      text-align: center;      text-decoration: none;
      cursor: pointer;
      transition: opacity 0.15s;
    }}
    a.evnty-card-price:hover {{
      opacity: 0.85;    }}
    .evnty-loading {{
      text-align: center;
      padding: 24px;
      color: var(--sub-color, #6b7280);
    }}
    .evnty-error {{
      text-align: center;
      padding: 24px;
      color: #ef4444;
    }}
    .evnty-empty {{
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 48px 24px;
      color: var(--sub-color, #6b7280);
      text-align: center;
      gap: 12px;
    }}
    .evnty-empty svg {{
      opacity: 0.35;
    }}
    .evnty-empty p {{
      font-size: 14px;
      line-height: 1.5;
      max-width: 240px;
    }}
    .evnty-marker {{
      width: 24px;
      height: 24px;
      border-radius: 50%;
      border: 2px solid #fff;
      background: var(--accent-color, #3498db);
      box-shadow: 0 2px 4px rgba(0,0,0,0.3);
      cursor: pointer;
      transition: transform 0.2s;
    }}
    .evnty-marker:hover {{
      transform: scale(1.2);
    }}
    
    /* ── Mobile ── */
    @media (max-width: 768px) {{
      .evnty-event-card {{
        grid-template-columns: 1fr auto;
        grid-template-rows: auto auto;
        gap: 6px 12px;
        padding: 12px;
        align-items: start;
      }}
      .evnty-card-info {{
        grid-row: 1;
        grid-column: 1;
      }}
      .evnty-card-date {{
        grid-row: 1;
        grid-column: 2;
        justify-self: end;
        text-align: right;
      }}
      .evnty-card-venue {{
        grid-row: 2;
        grid-column: 1;
      }}
      .evnty-card-price {{
        grid-row: 2;
        grid-column: 2;
        justify-self: end;
        align-self: center;
        padding: 6px 14px;
        font-size: 13px;
        min-width: auto;
      }}
      .evnty-card-day {{
        font-size: 22px;
      }}
      .evnty-card-title {{
        white-space: normal;
        font-size: 14px;
      }}
      .evnty-card-address {{
        white-space: normal;
        font-size: 13px;
      }}
      .evnty-map-container {{
        height: 250px;
      }}
      .evnty-search-row {{
        padding: 8px 12px;
      }}
      .evnty-filter-toggle {{
        padding: 7px 10px;
        font-size: 12px;
      }}
      .evnty-filter-panel {{
        padding: 10px 12px;
        gap: 10px;
      }}
      .evnty-filter-pair-row {{
        grid-template-columns: 1fr;
      }}
      .evnty-header {{
        font-size: 14px;
        padding: 10px 12px;
        padding-left: 10px;
      }}
      .evnty-empty {{
        padding: 32px 16px;
      }}
    }}
    /* ── Small phone ── */
    @media (max-width: 400px) {{
      .evnty-event-card {{
        padding: 10px;
        gap: 3px 8px;
      }}
      .evnty-card-title {{
        font-size: 13px;
      }}
      .evnty-card-day {{
        font-size: 18px;
      }}
      .evnty-card-date-text {{
        font-size: 10px;
      }}
      .evnty-card-price {{
        padding: 5px 12px;
        font-size: 12px;
        min-width: auto;
      }}
      .evnty-card-address {{
        font-size: 12px;
      }}
      .evnty-card-city {{
        font-size: 10px;
      }}
      .evnty-card-category {{
        font-size: 10px;
      }}
      .evnty-map-container {{
        height: 200px;
      }}
      .evnty-search {{
        font-size: 13px;
        padding: 7px 10px;
      }}
      .evnty-filter-input {{
        font-size: 12px;
        padding: 5px 8px;
      }}
      .evnty-filter-select {{
        font-size: 12px;
        padding: 5px 8px;
      }}
    }}
  `;
  shadow.appendChild(style);

  var widget = document.createElement('div');
  widget.className = 'evnty-widget';
  widget.innerHTML = '<div class="evnty-loading">Загрузка виджета...</div>';
  shadow.appendChild(widget);

  var widgetConfig = null;
  var events = [];

  function fetchJSON(url) {{
    return fetch(url, {{
      headers: {{ 'X-API-Key': API_KEY }}
    }}).then(function(r) {{
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }});
  }}

  var mapFrame = null;
  var selectedEventId = null;

  function renderWidget() {{
    widget.innerHTML = '';

    var theme = widgetConfig.theme || 'light';
    widget.className = 'evnty-widget theme-' + theme;

    var bgColor = widgetConfig.primary_color || '#ffffff';
    var pc = bgColor.replace('#', '');
    var _r = pc.length >= 6 ? parseInt(pc.substring(0, 2), 16) : 255;
    var _g = pc.length >= 6 ? parseInt(pc.substring(2, 4), 16) : 255;
    var _b = pc.length >= 6 ? parseInt(pc.substring(4, 6), 16) : 255;
    var lum = (_r * 299 + _g * 587 + _b * 114) / 1000;
    var isLight = lum > 128;

    widget.style.setProperty('--bg-color', bgColor);
    widget.style.setProperty('--accent-color', widgetConfig.secondary_color || '#3498db');
    widget.style.setProperty('--text-color', isLight ? '#1f2937' : '#f3f4f6');
    // На ярких/тёмных фонах используем более контрастный sub-color
    widget.style.setProperty('--sub-color', isLight ? '#374151' : '#d1d5db');
    widget.style.setProperty('--border-color', isLight ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.12)');
    widget.style.setProperty('--input-border', isLight ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.2)');
    widget.style.setProperty('--input-bg', isLight ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.07)');
    widget.style.setProperty('--hover-bg', isLight ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)');
    widget.style.setProperty('--list-max-height', (widgetConfig.list_display === 'full') ? 'none' : '400px');
    widget.style.setProperty('--list-height', (widgetConfig.list_display === 'full') ? 'auto' : '400px');
    widget.style.setProperty('--map-height', (widgetConfig.map_height || 400) + 'px');
    widget.style.background = bgColor;
    widget.style.color = isLight ? '#1f2937' : '#f3f4f6';

    // Шрифт
    var fontFamilies = {{
      roboto: "@import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;600;700&display=swap');\\n:host{{font-family:'Roboto',sans-serif!important}}",
      inter: "@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap');\\n:host{{font-family:'Inter',sans-serif!important}}",
      montserrat: "@import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@400;600;700&display=swap');\\n:host{{font-family:'Montserrat',sans-serif!important}}",
    }};
    if (widgetConfig.font_family && fontFamilies[widgetConfig.font_family]) {{
      var fontStyle = document.createElement('style');
      fontStyle.textContent = fontFamilies[widgetConfig.font_family];
      shadow.insertBefore(fontStyle, shadow.firstChild);
    }}

    // Заголовок виджета
    if (widgetConfig.header_text !== undefined && widgetConfig.header_text !== null) {{
      var header = document.createElement('div');
      header.className = 'evnty-header';
      header.textContent = widgetConfig.header_text;
      widget.appendChild(header);
    }}

    if (widgetConfig.show_search) {{
      var enabledFilters = Array.isArray(widgetConfig.enabled_filters) ? widgetConfig.enabled_filters : ['date','category','price','city'];
      var dateFrom = '';
      var dateTo = '';
      var activeCategory = '';
      var activeCity = '';
      var priceFrom = '';
      var priceTo = '';
      var searchQuery = '';

      // --- Строка поиска + кнопка фильтров ---
      var searchRow = document.createElement('div');
      searchRow.className = 'evnty-search-row';

      var searchInput = document.createElement('input');
      searchInput.className = 'evnty-search';
      searchInput.placeholder = '\u041f\u043e\u0438\u0441\u043a \u0441\u043e\u0431\u044b\u0442\u0438\u0439...';
      searchInput.addEventListener('input', function(e) {{
        searchQuery = e.target.value;
        applyFilters();
      }});

      var filterToggle = document.createElement('button');
      filterToggle.type = 'button';
      filterToggle.className = 'evnty-filter-toggle';
      filterToggle.innerHTML =
        '<svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">'
        + '<path stroke-linecap="round" stroke-linejoin="round" d="M3 4a1 1 0 0 1 1-1h16a1 1 0 0 1 .707 1.707L14 11.414V20a1 1 0 0 1-1.447.894l-4-2A1 1 0 0 1 8 18v-6.586L3.293 5.707A1 1 0 0 1 3 4z"/>'
        + '</svg>'
        + '<span>\u0424\u0438\u043b\u044c\u0442\u0440\u044b</span>'
        + '<svg class="evnty-filter-arrow" width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">'
        + '<path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"/>'
        + '</svg>';

      var filterPanel = document.createElement('div');
      filterPanel.className = 'evnty-filter-panel';

      var filterBackdrop = document.createElement('div');
      filterBackdrop.className = 'evnty-filter-backdrop';

      function hasActiveFilters() {{
        return dateFrom || dateTo || activeCategory || activeCity || priceFrom || priceTo;
      }}
      function updateToggleState() {{
        filterToggle.classList.toggle('active', !!hasActiveFilters() && !filterPanel.classList.contains('open'));
      }}

      function closeFilters() {{
        filterPanel.classList.remove('open');
        filterBackdrop.classList.remove('open');
        filterToggle.classList.remove('open');
        updateToggleState();
      }}

      filterToggle.addEventListener('click', function() {{
        var isOpen = filterPanel.classList.toggle('open');
        if (isOpen) {{
          filterToggle.classList.add('open');
          filterToggle.classList.remove('active');
        }} else {{
          filterToggle.classList.remove('open');
          updateToggleState();
        }}
      }});

      // --- Панель фильтров ---

      // Дата (с / до)
      var dateGroup = document.createElement('div');
      dateGroup.className = 'evnty-filter-group';
      var dateLabel = document.createElement('div');
      dateLabel.className = 'evnty-filter-group-label';
      dateLabel.textContent = '\u0414\u0430\u0442\u0430';
      var dateRow = document.createElement('div');
      dateRow.className = 'evnty-filter-row';
      var dateFromSpan = document.createElement('span');
      dateFromSpan.textContent = '\u0441';
      var dateFromInput = document.createElement('input');
      dateFromInput.type = 'date';
      dateFromInput.className = 'evnty-filter-input';
      dateFromInput.addEventListener('change', function(e) {{ dateFrom = e.target.value; applyFilters(); }});
      var dateToSpan = document.createElement('span');
      dateToSpan.textContent = '\u0434\u043e';
      var dateToInput = document.createElement('input');
      dateToInput.type = 'date';
      dateToInput.className = 'evnty-filter-input';
      dateToInput.addEventListener('change', function(e) {{ dateTo = e.target.value; applyFilters(); }});
      dateRow.appendChild(dateFromSpan);
      dateRow.appendChild(dateFromInput);
      dateRow.appendChild(dateToSpan);
      dateRow.appendChild(dateToInput);
      dateGroup.appendChild(dateLabel);
      dateGroup.appendChild(dateRow);
      // Категория (select)
      var categories = [];
      events.forEach(function(ev) {{
        if (ev.category && ev.category.name && categories.indexOf(ev.category.name) === -1) {{
          categories.push(ev.category.name);
        }}
      }});
      var catGroup = document.createElement('div');
      catGroup.className = 'evnty-filter-group';
      var catLabel = document.createElement('div');
      catLabel.className = 'evnty-filter-group-label';
      catLabel.textContent = '\u041a\u0430\u0442\u0435\u0433\u043e\u0440\u0438\u044f';
      var catSelect = document.createElement('select');
      catSelect.className = 'evnty-filter-select';
      var catOptAll = document.createElement('option');
      catOptAll.value = '';
      catOptAll.textContent = '\u0412\u0441\u0435 \u043a\u0430\u0442\u0435\u0433\u043e\u0440\u0438\u0438';
      catSelect.appendChild(catOptAll);
      categories.forEach(function(cat) {{
        var opt = document.createElement('option');
        opt.value = cat;
        opt.textContent = cat;
        catSelect.appendChild(opt);
      }});
      catSelect.addEventListener('change', function(e) {{ activeCategory = e.target.value; applyFilters(); }});
      catGroup.appendChild(catLabel);
      catGroup.appendChild(catSelect);

      // Строка 1: Дата + Категория
      var filterRow1 = document.createElement('div');
      filterRow1.className = 'evnty-filter-pair-row';
      var dateAdded = enabledFilters.indexOf('date') !== -1;
      var catAdded = enabledFilters.indexOf('category') !== -1;
      if (dateAdded) {{ filterRow1.appendChild(dateGroup); }}
      if (catAdded) {{ filterRow1.appendChild(catGroup); }}
      if (dateAdded || catAdded) {{ filterPanel.appendChild(filterRow1); }}

      // Цена (от / до)
      var priceGroup = document.createElement('div');
      priceGroup.className = 'evnty-filter-group';
      var priceLabel = document.createElement('div');
      priceLabel.className = 'evnty-filter-group-label';
      priceLabel.textContent = '\u0426\u0435\u043d\u0430';
      var priceRow = document.createElement('div');
      priceRow.className = 'evnty-filter-row';
      var priceFromSpan = document.createElement('span');
      priceFromSpan.textContent = '\u043e\u0442';
      var priceFromInput = document.createElement('input');
      priceFromInput.type = 'number';
      priceFromInput.className = 'evnty-filter-input';
      priceFromInput.placeholder = '0';
      priceFromInput.min = '0';
      priceFromInput.addEventListener('input', function(e) {{ priceFrom = e.target.value; applyFilters(); }});
      var priceToSpan = document.createElement('span');
      priceToSpan.textContent = '\u0434\u043e';
      var priceToInput = document.createElement('input');
      priceToInput.type = 'number';
      priceToInput.className = 'evnty-filter-input';
      priceToInput.placeholder = '\u221e';
      priceToInput.min = '0';
      priceToInput.addEventListener('input', function(e) {{ priceTo = e.target.value; applyFilters(); }});
      priceRow.appendChild(priceFromSpan);
      priceRow.appendChild(priceFromInput);
      priceRow.appendChild(priceToSpan);
      priceRow.appendChild(priceToInput);
      priceGroup.appendChild(priceLabel);
      priceGroup.appendChild(priceRow);

      // Город (select)
      var cities = [];
      events.forEach(function(ev) {{
        if (ev.city && cities.indexOf(ev.city) === -1) {{
          cities.push(ev.city);
        }}
      }});
      var cityGroup = document.createElement('div');
      cityGroup.className = 'evnty-filter-group';
      var cityLabel = document.createElement('div');
      cityLabel.className = 'evnty-filter-group-label';
      cityLabel.textContent = '\u0413\u043e\u0440\u043e\u0434';
      var citySelect = document.createElement('select');
      citySelect.className = 'evnty-filter-select';
      var cityOptAll = document.createElement('option');
      cityOptAll.value = '';
      cityOptAll.textContent = '\u0412\u0441\u0435 \u0433\u043e\u0440\u043e\u0434\u0430';
      citySelect.appendChild(cityOptAll);
      cities.forEach(function(city) {{
        var opt = document.createElement('option');
        opt.value = city;
        opt.textContent = city;
        citySelect.appendChild(opt);
      }});
      citySelect.addEventListener('change', function(e) {{ activeCity = e.target.value; applyFilters(); }});
      cityGroup.appendChild(cityLabel);
      cityGroup.appendChild(citySelect);

      // Строка 2: Цена + Город
      var filterRow2 = document.createElement('div');
      filterRow2.className = 'evnty-filter-pair-row';
      var priceAdded = enabledFilters.indexOf('price') !== -1;
      var cityAdded = enabledFilters.indexOf('city') !== -1;
      if (priceAdded) {{ filterRow2.appendChild(priceGroup); }}
      if (cityAdded) {{ filterRow2.appendChild(cityGroup); }}
      if (priceAdded || cityAdded) {{ filterPanel.appendChild(filterRow2); }}

      function applyFilters() {{
        updateToggleState();
        var q = searchQuery.toLowerCase();
        var dfVal = dateFrom ? new Date(dateFrom + 'T00:00:00') : null;
        var dtVal = dateTo ? new Date(dateTo + 'T23:59:59') : null;
        var pfVal = priceFrom !== '' ? Number(priceFrom) : null;
        var ptVal = priceTo !== '' ? Number(priceTo) : null;

        var filtered = events.filter(function(ev) {{
          if (q && ev.title.toLowerCase().indexOf(q) === -1 && !(ev.city && ev.city.toLowerCase().indexOf(q) !== -1)) return false;
          if (activeCategory && !(ev.category && ev.category.name === activeCategory)) return false;
          if (activeCity && ev.city !== activeCity) return false;
          if (pfVal !== null && (ev.price_min == null || ev.price_min < pfVal)) return false;
          if (ptVal !== null && (ev.price_min == null || ev.price_min > ptVal)) return false;
          if (ev.start_date) {{
            var d = new Date(ev.start_date);
            if (dfVal && d < dfVal) return false;
            if (dtVal && d > dtVal) return false;
          }} else {{
            if (dfVal || dtVal) return false;
          }}
          return true;
        }});
        renderEventList(filtered);
        if (mapFrame && mapFrame.contentWindow) {{
          var filteredIds = filtered.map(function(ev) {{ return String(ev.id); }});
          mapFrame.contentWindow.postMessage({{ type: 'evnty-filter', ids: filteredIds }}, '*');
        }}
      }}

      searchRow.appendChild(searchInput);
      if (enabledFilters.length > 0) {{ searchRow.appendChild(filterToggle); }}

      var searchWrap = document.createElement('div');
      searchWrap.className = 'evnty-search-wrap';
      searchWrap.appendChild(searchRow);
      searchWrap.appendChild(filterPanel);

      widget.appendChild(searchWrap);
    }}

    // Карта — только если show_map включён
    var mapContainer = null;
    if (widgetConfig.show_map !== false) {{
      mapContainer = document.createElement('div');
      mapContainer.className = 'evnty-map-container';

      mapFrame = document.createElement('iframe');
      var mapFrameSrc = BASE_URL + '/map-frame?key=' + encodeURIComponent(API_KEY) + '&t=' + Date.now();
      if (PREVIEW_PATH_QUERY) {{
        mapFrameSrc += '&' + PREVIEW_PATH_QUERY.slice(1);
      }}
      mapFrame.src = mapFrameSrc;
      mapFrame.style.cssText = 'width:100%;height:100%;border:none;display:block;';
      mapFrame.setAttribute('loading', 'lazy');
      mapFrame.setAttribute('title', 'Карта мероприятий');
      mapContainer.appendChild(mapFrame);
      if (widgetConfig.layout !== 'map_bottom') {{
        widget.appendChild(mapContainer);
      }}
    }}

    if (widgetConfig.show_list) {{
      var list = document.createElement('div');
      list.className = 'evnty-list';
      list.id = 'evnty-list';
      widget.appendChild(list);
      renderEventList(events);
    }}

    // Карта снизу (layout === 'map_bottom')
    if (mapContainer && widgetConfig.layout === 'map_bottom') {{
      widget.appendChild(mapContainer);
    }}

    // Заглушка если все блоки отключены
    var hasHeader = widgetConfig.header_text !== undefined && widgetConfig.header_text !== null;
    if (!hasHeader && !widgetConfig.show_search && widgetConfig.show_map === false && !widgetConfig.show_list) {{
      widget.innerHTML = '<div class="evnty-empty">'
        + '<svg width="48" height="48" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">'
        + '<path stroke-linecap="round" stroke-linejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.646.87a6.47 6.47 0 0 1 .636.382c.304.227.672.319 1.036.22l1.236-.362c.527-.154 1.093.06 1.368.532l1.296 2.245c.275.473.166 1.07-.256 1.409l-1.023.919c-.285.256-.428.639-.405 1.031q.017.282.017.568 0 .286-.017.568c-.023.392.12.775.405 1.031l1.023.919c.422.34.531.936.256 1.409l-1.296 2.245c-.275.473-.84.686-1.368.532l-1.236-.362c-.364-.099-.732-.007-1.036.22a6.5 6.5 0 0 1-.636.382c-.333.184-.583.496-.646.87l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.212-1.281c-.063-.374-.313-.686-.647-.87a6.5 6.5 0 0 1-.636-.382c-.304-.227-.672-.319-1.035-.22l-1.237.362c-.527.154-1.093-.06-1.368-.532L3.57 16.14c-.275-.473-.166-1.07.256-1.409l1.023-.919c.285-.256.428-.639.405-1.031A6 6 0 0 1 5.237 12q0-.286.017-.568c.023-.392-.12-.775-.405-1.031l-1.023-.919c-.422-.339-.53-.936-.256-1.409l1.297-2.245c.274-.473.84-.686 1.368-.532l1.236.362c.364.099.732.007 1.036-.22.2-.15.413-.284.636-.382.334-.184.584-.496.647-.87zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0"/>'
        + '</svg>'
        + '<p>\u0412\u043a\u043b\u044e\u0447\u0438\u0442\u0435 \u0431\u043b\u043e\u043a\u0438 \u0432\u0438\u0434\u0436\u0435\u0442\u0430</p>'
        + '</div>';
    }}
  }}

  function renderEventList(items) {{
    var list = shadow.getElementById('evnty-list');
    if (!list) return;
    list.innerHTML = '';
    if (!items || items.length === 0) {{
      list.innerHTML = '<div class="evnty-empty">'
        + '<svg width="40" height="40" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">'
        + '<path stroke-linecap="round" stroke-linejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5"/>'
        + '</svg>'
        + '<p>\u0421\u043e\u0431\u044b\u0442\u0438\u0439 \u043f\u043e\u043a\u0430 \u043d\u0435\u0442</p>'
        + '</div>';
      return;
    }}
    var MONTHS_GEN = ['\u044f\u043d\u0432\u0430\u0440\u044f','\u0444\u0435\u0432\u0440\u0430\u043b\u044f','\u043c\u0430\u0440\u0442\u0430','\u0430\u043f\u0440\u0435\u043b\u044f','\u043c\u0430\u044f','\u0438\u044e\u043d\u044f','\u0438\u044e\u043b\u044f','\u0430\u0432\u0433\u0443\u0441\u0442\u0430','\u0441\u0435\u043d\u0442\u044f\u0431\u0440\u044f','\u043e\u043a\u0442\u044f\u0431\u0440\u044f','\u043d\u043e\u044f\u0431\u0440\u044f','\u0434\u0435\u043a\u0430\u0431\u0440\u044f'];
    var WEEKDAYS = ['\u0432\u043e\u0441\u043a\u0440\u0435\u0441\u0435\u043d\u044c\u0435','\u043f\u043e\u043d\u0435\u0434\u0435\u043b\u044c\u043d\u0438\u043a','\u0432\u0442\u043e\u0440\u043d\u0438\u043a','\u0441\u0440\u0435\u0434\u0430','\u0447\u0435\u0442\u0432\u0435\u0440\u0433','\u043f\u044f\u0442\u043d\u0438\u0446\u0430','\u0441\u0443\u0431\u0431\u043e\u0442\u0430'];
    var today = new Date(); today.setHours(0,0,0,0);

    // Вычисляем цвет текста для кнопки цены (на фоне accent)
    var accentHex = (widgetConfig.secondary_color || '#3498db').replace('#','');
    var aR = accentHex.length >= 6 ? parseInt(accentHex.substring(0,2),16) : 0;
    var aG = accentHex.length >= 6 ? parseInt(accentHex.substring(2,4),16) : 0;
    var aB = accentHex.length >= 6 ? parseInt(accentHex.substring(4,6),16) : 0;
    var accentLum = (aR*299+aG*587+aB*114)/1000;
    widget.style.setProperty('--accent-text', accentLum > 150 ? '#1a1a1a' : '#ffffff');

    items.forEach(function(ev) {{
      var card = document.createElement('div');
      card.className = 'evnty-event-card';
      card.setAttribute('data-event-id', ev.id || '');
      var html = '';

      // Колонка 1: категория + название
      var catName = ev.category ? escapeHTML(ev.category.name) : '';
      html += '<div class="evnty-card-info">';
      if (catName) html += '<div class="evnty-card-category">' + catName + '</div>';
      html += '<div class="evnty-card-title">' + escapeHTML(ev.title) + '</div>';
      html += '</div>';

      // Колонка 2: дата
      if (ev.start_date) {{
        var d = new Date(ev.start_date);
        var dd = d.getDate();
        var dCheck = new Date(d); dCheck.setHours(0,0,0,0);
        var dayLabel = dCheck.getTime() === today.getTime() ? '\u0441\u0435\u0433\u043e\u0434\u043d\u044f' : WEEKDAYS[d.getDay()];
        html += '<div class="evnty-card-date">';
        html += '<span class="evnty-card-day">' + dd + '</span>';
        html += '<span class="evnty-card-date-text">' + dayLabel + '<br>' + MONTHS_GEN[d.getMonth()] + '</span>';
        html += '</div>';
      }}

      // Колонка 3: город + площадка
      if (ev.city || ev.address) {{
        html += '<div class="evnty-card-venue">';
        if (ev.city) html += '<div class="evnty-card-city">' + escapeHTML(ev.city) + '</div>';
        if (ev.address) html += '<div class="evnty-card-address">' + escapeHTML(ev.address) + '</div>';
        html += '</div>';
      }}

      // Колонка 4: цена
      var checkoutUrl = (!PREVIEW_MODE && widgetConfig.checkout_base_url && ev.id)
        ? widgetConfig.checkout_base_url + '/checkout/' + ev.id
        : null;
      var linkTarget = widgetConfig.event_link_target || '_blank';
      if (ev.price_min != null) {{
        if (checkoutUrl) {{
          html += '<a class="evnty-card-price" href="' + checkoutUrl + '" target="' + linkTarget + '">\u043e\u0442 ' + Number(ev.price_min).toLocaleString('ru') + ' \u20bd</a>';
        }} else {{
          html += '<span class="evnty-card-price">\u043e\u0442 ' + Number(ev.price_min).toLocaleString('ru') + ' \u20bd</span>';
        }}
      }} else {{
        if (checkoutUrl) {{
          html += '<a class="evnty-card-price" href="' + checkoutUrl + '" target="' + linkTarget + '">\u0411\u0435\u0441\u043f\u043b\u0430\u0442\u043d\u043e</a>';
        }} else {{
          html += '<span class="evnty-card-price">\u0411\u0435\u0441\u043f\u043b\u0430\u0442\u043d\u043e</span>';
        }}
      }}

      card.innerHTML = html;
      // Клик по кнопке цены — переход на оплату, не выделяем карточку
      var priceBtn = card.querySelector('.evnty-card-price');
      if (priceBtn && priceBtn.tagName === 'A') {{
        priceBtn.addEventListener('click', function(e) {{
          e.stopPropagation();
        }});
      }}
      card.addEventListener('click', (function(eventId) {{
        return function() {{
          selectEvent(eventId);
        }};
      }})(String(ev.id || '')));
      list.appendChild(card);
    }});
  }}

  function selectEvent(eventId) {{
    var isSame = selectedEventId === eventId;
    selectedEventId = isSame ? null : eventId;
    // Обновляем класс selected на карточках
    var list = shadow.getElementById('evnty-list');
    if (list) {{
      var cards = list.querySelectorAll('.evnty-event-card');
      for (var i = 0; i < cards.length; i++) {{
        var cid = cards[i].getAttribute('data-event-id');
        cards[i].classList.toggle('selected', cid === selectedEventId);
      }}
    }}
    // Отправляем в карту
    if (mapFrame && mapFrame.contentWindow) {{
      mapFrame.contentWindow.postMessage({{ type: 'evnty-select', id: selectedEventId }}, '*');
    }}
  }}

  // Слушаем сообщения от карты (клик по маркеру)
  window.addEventListener('message', function(msg) {{
    if (!msg.data || msg.data.type !== 'evnty-select') return;
    var eventId = msg.data.id;
    selectedEventId = eventId;
    var list = shadow.getElementById('evnty-list');
    if (list) {{
      var cards = list.querySelectorAll('.evnty-event-card');
      for (var i = 0; i < cards.length; i++) {{
        var cid = cards[i].getAttribute('data-event-id');
        var isSelected = cid === eventId;
        cards[i].classList.toggle('selected', isSelected);
        if (isSelected) {{
          cards[i].scrollIntoView({{ behavior: 'smooth', block: 'nearest' }});
        }}
      }}
    }}
  }});

  function filterEvents(query) {{
    var q = query.toLowerCase();
    var filtered = events.filter(function(ev) {{
      return ev.title.toLowerCase().indexOf(q) !== -1 ||
        (ev.city && ev.city.toLowerCase().indexOf(q) !== -1);
    }});
    renderEventList(filtered);
  }}


  function escapeHTML(str) {{
    var div = document.createElement('div');
    div.appendChild(document.createTextNode(str || ''));
    return div.innerHTML;
  }}

  Promise.all([
    fetchJSON(BASE_URL + '/config' + PREVIEW_PATH_QUERY),
    fetchJSON(BASE_URL + '/events' + PREVIEW_PATH_QUERY)
  ]).then(function(results) {{
    widgetConfig = results[0];
    events = results[1].items || results[1];
    renderWidget();
  }}).catch(function(err) {{
    widget.innerHTML = '<div class="evnty-error">Не удалось загрузить виджет: ' + escapeHTML(err.message) + '</div>';
    console.error('[EventList]', err);
  }});
}})();"""
