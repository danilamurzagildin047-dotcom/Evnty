import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../../../api/client';
import YandexMap from '../../../components/map/YandexMap';
import { useGoogleFont } from '../useGoogleFont';
import { getSectionColors, isLightColor } from '../utils/contrastColor';
import type { EventItem, EventListResponse } from '../../../stores/eventStore';

type MapPosition = 'left' | 'right' | 'top' | 'bottom';

interface VisitkaEventsProps {
  data: Record<string, unknown>;
  tenantId?: string;
  eventIds: string[] | null;
  previewMode?: boolean;
}

function getDateParts(iso: string) {
  const d = new Date(iso);
  const isCurrentYear = d.getFullYear() === new Date().getFullYear();
  return {
    day: d.getDate(),
    month: d.toLocaleDateString('ru-RU', { month: 'long' }),
    year: isCurrentYear ? null : d.getFullYear(),
    weekday: d.toLocaleDateString('ru-RU', { weekday: 'long' }),
  };
}

function formatPrice(ev: EventItem) {
  if (ev.price_min == null && ev.price_max == null) return 'Бесплатно';
  if (ev.price_min != null && ev.price_max != null && ev.price_min !== ev.price_max)
    return `${ev.price_min} – ${ev.price_max} ₽`;
  return `${ev.price_min ?? ev.price_max} ₽`;
}

export default function VisitkaEvents({ data, tenantId, eventIds, previewMode }: VisitkaEventsProps) {
  const navigate = useNavigate();
  const title = (data.title as string) || 'Мероприятия';
  const showMap = (data.show_map as boolean) ?? true;
  const showFilters = (data.show_filters as boolean) ?? false;
  const showList = (data.show_list as boolean) ?? true;
  const mapPosition = (data.map_position as MapPosition) || 'left';
  const fontFamily = (data.font_family as string) || '';
  const bgColor = (data.bg_color as string) || '';
  const accentColor = (data.accent_color as string) || '#7c3aed';
  const mapTheme = (data.map_theme as 'dark' | 'light') || 'dark';

  useGoogleFont(fontFamily);
  const colors = getSectionColors(bgColor);
  const headingColor = colors ? colors.heading : '#f3f4f6';
  const bodyColor = colors ? colors.body : '#d1d5db';
  const mutedColor = colors ? colors.muted : '#9ca3af';
  const dividerColor = colors ? colors.divider : 'rgba(255,255,255,0.1)';
  const hoverBg = colors ? colors.hoverBg : 'rgba(255,255,255,0.05)';
  // Button: contrast text on accent, visible border when accent ≈ bg
  const accentTextColor = isLightColor(accentColor) ? '#111827' : '#ffffff';
  const accentBorderColor = isLightColor(accentColor) ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.18)';
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [focusCoordinates, setFocusCoordinates] = useState<{ lat: number; lon: number } | null>(null);

  const fetchEvents = useCallback(async () => {
    if (!tenantId || !eventIds?.length) {
      setLoading(false);
      return;
    }
    try {
      const params = new URLSearchParams();
      params.set('tenant_id', tenantId);
      params.set('event_ids', eventIds.join(','));
      params.set('per_page', '50');
      const { data } = await apiClient.get<EventListResponse>(`/events/?${params}`);
      setEvents(data.items);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [tenantId, eventIds]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const handleMapEventClick = (ev: EventItem) => {
    setHighlightId(ev.id);
    const el = document.getElementById(`visitka-event-${ev.id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleListEventClick = (ev: EventItem) => {
    setHighlightId(ev.id);
    if (ev.latitude != null && ev.longitude != null) {
      setFocusCoordinates({ lat: ev.latitude, lon: ev.longitude });
    }
  };

  if (loading) {
    return (
      <section className="px-6 py-16">
        <div className="max-w-6xl mx-auto text-center text-gray-500">Загрузка...</div>
      </section>
    );
  }

  // Если event_ids задан (привязаны конкретные мероприятия) но пустой — не показываем
  // Если event_ids не задан (null) — показываем все по tenant_id
  const noEvents = events.length === 0;

  const isHorizontal = mapPosition === 'left' || mapPosition === 'right';
  const mapFirst = mapPosition === 'left' || mapPosition === 'top';

  const mapBlock = showMap ? (
    <div className={isHorizontal ? 'min-h-100' : 'h-87.5'}>
      <YandexMap
        tenantId={tenantId}
        eventIds={eventIds}
        onEventClick={handleMapEventClick}
        highlightEventId={highlightId}
        showFilters={showFilters}
        accentColor={accentColor}
        focusCoordinates={focusCoordinates}
        mapTheme={mapTheme}
        className="h-full min-h-100"
      />
    </div>
  ) : null;

  const listBlock = showList ? (
    <div className="max-h-150 overflow-y-auto">
      {events.map((ev) => {
        const { day, month, year, weekday } = getDateParts(ev.start_date);
        return (
          <div
            key={ev.id}
            id={`visitka-event-${ev.id}`}
            onClick={() => handleListEventClick(ev)}
            className="grid items-center gap-4 py-4 pl-3 pr-4 border-b border-l-4 cursor-pointer transition-all"
            style={{
              gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr) minmax(0,1fr) auto',
              borderBottomColor: dividerColor,
              borderLeftColor: highlightId === ev.id ? accentColor : 'transparent',
              backgroundColor: highlightId === ev.id ? `${accentColor}1a` : undefined,
            }}
            onMouseEnter={(e) => { if (highlightId !== ev.id) (e.currentTarget as HTMLElement).style.backgroundColor = hoverBg; }}
            onMouseLeave={(e) => { if (highlightId !== ev.id) (e.currentTarget as HTMLElement).style.backgroundColor = ''; }}
          >
            {/* Info: category + title */}
            <div className="min-w-0">
              {ev.category?.name && (
                <p className="text-[11px] uppercase tracking-[0.5px] mb-0.5 truncate" style={{ color: mutedColor }}>{ev.category.name}</p>
              )}
              <p className="font-bold text-[15px] leading-tight truncate" style={{ color: bodyColor }}>{ev.title}</p>
            </div>

            {/* Date: big day + month/weekday */}
            <div className="flex items-center gap-2">
              <span className="text-[28px] font-bold leading-none tabular-nums" style={{ color: headingColor }}>{day}</span>
              <div className="text-[11px] uppercase leading-snug" style={{ color: mutedColor }}>
                <div>{month}{year ? ` ${year}` : ''}</div>
                <div>{weekday}</div>
              </div>
            </div>

            {/* Venue: city + address */}
            <div className="min-w-0">
              {ev.city && (
                <p className="text-[11px] uppercase tracking-[0.5px] mb-0.5 truncate" style={{ color: mutedColor }}>{ev.city}</p>
              )}
              {ev.address && (
                <p className="text-sm font-semibold truncate" style={{ color: bodyColor }}>{ev.address}</p>
              )}
            </div>

            {/* Price */}
            <div
              onClick={(e) => { if (previewMode) return; e.stopPropagation(); sessionStorage.setItem('checkout_return_url', window.location.href); navigate(`/checkout/${ev.id}`); }}
              className={`px-4 py-2 rounded-md font-semibold text-sm whitespace-nowrap text-center min-w-22.5 transition-opacity${previewMode ? ' cursor-default opacity-60' : ' cursor-pointer hover:opacity-85'}`}
              style={{ backgroundColor: accentColor, color: accentTextColor, border: `1px solid ${accentBorderColor}`, boxSizing: 'border-box' }}
            >
              {formatPrice(ev)}
            </div>
          </div>
        );
      })}
    </div>
  ) : null;

  const gridClass = isHorizontal
    ? 'grid grid-cols-1 lg:grid-cols-2 gap-6'
    : 'flex flex-col gap-6';

  return (
    <section
      className="w-full"
      style={{ ...(bgColor ? { backgroundColor: bgColor } : {}) }}
    >
      <div
        className="max-w-6xl mx-auto px-6 py-16"
        style={{ ...(fontFamily ? { fontFamily } : {}) }}
      >
        <h2 className="text-3xl font-bold mb-8" style={{ color: headingColor }}>{title}</h2>

        {noEvents ? (
          <p className="text-center py-8" style={{ color: mutedColor }}>Мероприятия пока не добавлены</p>
        ) : showMap && showList ? (
          <div className={gridClass}>
            {mapFirst ? (
              <>{mapBlock}{listBlock}</>
            ) : (
              <>{listBlock}{mapBlock}</>
            )}
          </div>
        ) : (
          <>
            {mapBlock}
            {listBlock}
          </>
        )}

        {!noEvents && !showMap && !showList && (
          <p className="text-center py-8" style={{ color: mutedColor }}>Секция пуста</p>
        )}
      </div>
    </section>
  );
}
