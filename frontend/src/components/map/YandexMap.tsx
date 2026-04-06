import { useEffect, useRef, useState, useCallback } from 'react';
import apiClient from '../../api/client';
import { useYandexMap } from './useYandexMap';
import MapFilters from './MapFilters';
import type { EventItem, EventListResponse } from '../../stores/eventStore';

interface ClusterItem {
  cluster_id: number;
  count: number;
  center_lon: number;
  center_lat: number;
}

interface YandexMapProps {
  tenantId?: string;
  eventIds?: string[] | null;
  onEventClick?: (event: EventItem) => void;
  highlightEventId?: string | null;
  showFilters?: boolean;
  className?: string;
  accentColor?: string;
  focusCoordinates?: { lat: number; lon: number } | null;
  mapTheme?: 'light' | 'dark';
}

export default function YandexMap({ tenantId, eventIds, onEventClick, highlightEventId, showFilters = true, className, accentColor = '#6366f1', focusCoordinates, mapTheme = 'dark' }: YandexMapProps) {
  const { containerRef, mapRef, ready, error } = useYandexMap({ theme: mapTheme });
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [popupEvent, setPopupEvent] = useState<EventItem | null>(null);
  const [popupPos, setPopupPos] = useState<{ x: number; y: number } | null>(null);
  const [clusters, setClusters] = useState<ClusterItem[]>([]);
  const [currentZoom, setCurrentZoom] = useState(10);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const eventMarkersRef = useRef<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const clusterMarkersRef = useRef<any[]>([]);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasCenteredRef = useRef(false);

  // Filters
  const [categoryId, setCategoryId] = useState('');
  const [city, setCity] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');

  const fetchEvents = useCallback(
    async (bbox?: string) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (tenantId) params.set('tenant_id', tenantId);
        if (eventIds?.length) {
          params.set('event_ids', eventIds.join(','));
          // Don't pass bbox when event_ids are set — the backend ANDs them,
          // which would hide events outside the current viewport.
        } else if (bbox) {
          params.set('bbox', bbox);
        }
        if (categoryId) params.set('category_id', categoryId);
        if (city) params.set('city', city);
        if (dateFrom) params.set('date_from', dateFrom);
        if (dateTo) params.set('date_to', dateTo);
        if (priceMin) params.set('price_min', priceMin);
        if (priceMax) params.set('price_max', priceMax);
        params.set('per_page', '100');

        const { data } = await apiClient.get<EventListResponse>(`/events/?${params}`);
        setEvents(data.items);
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    },
    [tenantId, eventIds, categoryId, city, dateFrom, dateTo, priceMin, priceMax],
  );

  const fetchClusters = useCallback(
    async (bbox: string, zoom: number) => {
      try {
        const params = new URLSearchParams();
        if (tenantId) params.set('tenant_id', tenantId);
        if (eventIds?.length) params.set('event_ids', eventIds.join(','));
        params.set('bbox', bbox);
        params.set('zoom', String(zoom));
        const { data } = await apiClient.get<ClusterItem[]>(`/events/clusters?${params}`);
        setClusters(Array.isArray(data) ? data : []);
      } catch {
        setClusters([]);
      }
    },
    [tenantId, eventIds],
  );

  // Load events on filter change
  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  // Center map on loaded events when event_ids are provided (only once per eventIds change)
  useEffect(() => {
    hasCenteredRef.current = false;
  }, [eventIds]);

  useEffect(() => {
    if (!ready || !mapRef.current || !eventIds?.length || events.length === 0) return;
    if (hasCenteredRef.current) return;
    hasCenteredRef.current = true;
    const located = events.filter((e) => e.latitude != null && e.longitude != null);
    if (located.length === 0) return;
    if (located.length === 1) {
      mapRef.current.setLocation({
        center: [located[0].longitude!, located[0].latitude!],
        zoom: 14,
        duration: 300,
      });
    } else {
      const lons = located.map((e) => e.longitude!);
      const lats = located.map((e) => e.latitude!);
      const centerLon = (Math.min(...lons) + Math.max(...lons)) / 2;
      const centerLat = (Math.min(...lats) + Math.max(...lats)) / 2;
      const span = Math.max(Math.max(...lons) - Math.min(...lons), Math.max(...lats) - Math.min(...lats));
      const zoom = span < 0.01 ? 15 : span < 0.1 ? 12 : span < 1 ? 9 : 6;
      mapRef.current.setLocation({
        center: [centerLon, centerLat],
        zoom,
        duration: 300,
      });
    }
  }, [ready, events, eventIds, mapRef]);

  // Fly to coordinates when focusCoordinates changes
  useEffect(() => {
    if (!ready || !mapRef.current || !focusCoordinates) return;
    mapRef.current.setLocation({
      center: [focusCoordinates.lon, focusCoordinates.lat],
      zoom: 16,
      duration: 400,
    });
  }, [ready, focusCoordinates, mapRef]);

  // Add map move listener
  useEffect(() => {
    if (!ready || !mapRef.current || !window.ymaps3) return;

    const { YMapListener } = window.ymaps3;
    const listener = new YMapListener({
      onUpdate: ({ location }) => {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => {
          const map = mapRef.current;
          if (!map?.bounds) return;
          const b = map.bounds;
          const bbox = `${b[0][0]},${b[0][1]},${b[1][0]},${b[1][1]}`;
          const zoom = Math.round(location.zoom);
          setCurrentZoom(zoom);
          fetchEvents(bbox);
          if (zoom < 14) {
            fetchClusters(bbox, zoom);
          } else {
            setClusters([]);
          }
        }, 300);
      },
    });

    mapRef.current.addChild(listener);

    // Trigger initial fetch once bounds are available (onUpdate may not fire on first render)
    setTimeout(() => {
      const map = mapRef.current;
      if (!map?.bounds) return;
      const b = map.bounds;
      const bbox = `${b[0][0]},${b[0][1]},${b[1][0]},${b[1][1]}`;
      const zoom = Math.round(map.zoom ?? 10);
      setCurrentZoom(zoom);
      fetchEvents(bbox);
      if (zoom < 14) fetchClusters(bbox, zoom);
    }, 100);

    return () => {
      if (mapRef.current) {
        try {
          mapRef.current.removeChild(listener);
        } catch {
          // map may already be destroyed
        }
      }
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [ready, mapRef, fetchEvents, fetchClusters]);

  // Render cluster markers (only at zoom < 14)
  useEffect(() => {
    if (!ready || !mapRef.current || !window.ymaps3) return;
    const map = mapRef.current;
    const { YMapMarker } = window.ymaps3;

    // Clear old cluster markers
    for (const m of clusterMarkersRef.current) {
      try { map.removeChild(m); } catch { /* */ }
    }
    clusterMarkersRef.current = [];

    if (currentZoom >= 14) return; // hide clusters at high zoom

    for (const cl of clusters) {
      if (cl.count <= 1) continue;
      const el = document.createElement('div');
      const size = Math.min(24 + cl.count * 2, 56);
      el.innerHTML = `
        <div style="
          width: ${size}px;
          height: ${size}px;
          background: ${accentColor};
          border: 2px solid white;
          border-radius: 50%;
          box-shadow: 0 2px 8px rgba(0,0,0,0.3);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-weight: 700;
          font-size: ${size > 40 ? 16 : 13}px;
          transform: translate(-50%, -50%);
        ">${cl.count}</div>
      `;
      el.addEventListener('click', () => {
        map.setLocation({ center: [cl.center_lon, cl.center_lat], zoom: currentZoom + 2, duration: 300 });
      });
      const marker = new YMapMarker({ coordinates: [cl.center_lon, cl.center_lat] }, el);
      map.addChild(marker);
      clusterMarkersRef.current.push(marker);
    }
  }, [clusters, ready, mapRef, currentZoom, accentColor]);

  // Render event markers (always, regardless of zoom)
  useEffect(() => {
    if (!ready || !mapRef.current || !window.ymaps3) return;
    const map = mapRef.current;
    const { YMapMarker } = window.ymaps3;

    // Clear old event markers
    for (const m of eventMarkersRef.current) {
      try {
        map.removeChild(m);
      } catch {
        // ignore
      }
    }
    eventMarkersRef.current = [];

    // Add new markers
    for (const ev of events) {
      if (ev.longitude == null || ev.latitude == null) continue;

      const el = document.createElement('div');
      el.className = 'ymap-marker';
      const isHighlighted = highlightEventId === ev.id;
      const color = accentColor;

      el.innerHTML = `
        <div style="
          width: ${isHighlighted ? '32px' : '24px'};
          height: ${isHighlighted ? '32px' : '24px'};
          background: ${color};
          border: 2px solid white;
          border-radius: 50%;
          box-shadow: 0 2px 6px rgba(0,0,0,0.3);
          cursor: pointer;
          transition: all 0.2s;
          display: flex;
          align-items: center;
          justify-content: center;
          transform: translate(-50%, -50%);
        ">
          ${ev.category?.icon ? `<span style="font-size:12px">${ev.category.icon}</span>` : ''}
        </div>
      `;

      el.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        setPopupEvent(ev);
        setPopupPos({ x: e.clientX, y: e.clientY });
        onEventClick?.(ev);
      });

      const marker = new YMapMarker({ coordinates: [ev.longitude, ev.latitude] }, el);
      map.addChild(marker);
      eventMarkersRef.current.push(marker);
    }
  }, [events, ready, mapRef, highlightEventId, onEventClick, accentColor]);

  if (error) {
    return (
      <div className={`flex items-center justify-center bg-muted rounded-lg ${className || 'h-96'}`}>
        <p className="text-gray-500 text-sm">{error}</p>
      </div>
    );
  }

  return (
    <div className={className || ''}>
      {showFilters && <MapFilters
        categoryId={categoryId}
        onCategoryChange={setCategoryId}
        city={city}
        onCityChange={setCity}
        dateFrom={dateFrom}
        onDateFromChange={setDateFrom}
        dateTo={dateTo}
        onDateToChange={setDateTo}
        priceMin={priceMin}
        onPriceMinChange={setPriceMin}
        priceMax={priceMax}
        onPriceMaxChange={setPriceMax}
        onReset={() => {
          setCategoryId('');
          setCity('');
          setDateFrom('');
          setDateTo('');
          setPriceMin('');
          setPriceMax('');
        }}
      />}
      <div className="relative">
        <div ref={containerRef} className="w-full h-96 rounded-lg" onClick={() => setPopupEvent(null)} />
        {loading && (
          <div className="absolute top-2 right-2 bg-surface/80 text-xs text-gray-500 px-2 py-1 rounded">
            Загрузка...
          </div>
        )}
        {popupEvent && popupPos && (
          <div
            className="absolute z-50 bg-surface rounded-lg shadow-xl border border-edge p-3 w-64"
            style={{
              left: Math.min(popupPos.x - (containerRef.current?.getBoundingClientRect().left || 0), (containerRef.current?.clientWidth || 300) - 270),
              top: Math.min(popupPos.y - (containerRef.current?.getBoundingClientRect().top || 0) - 10, (containerRef.current?.clientHeight || 400) - 180),
            }}
          >
            <button
              onClick={() => setPopupEvent(null)}
              className="absolute top-1 right-2 text-gray-400 hover:text-gray-400 text-lg"
            >&times;</button>
            <h4 className="font-semibold text-gray-100 text-sm pr-4 line-clamp-2">{popupEvent.title}</h4>
            <p className="text-xs text-gray-500 mt-1">
              {new Date(popupEvent.start_date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}
            </p>
            {popupEvent.address && (
              <p className="text-xs text-gray-500 mt-0.5">📍 {popupEvent.address}</p>
            )}
            <p className="text-xs font-medium mt-1" style={{ color: '#ffffff' }}>
              {popupEvent.price_min != null ? `от ${popupEvent.price_min} ₽` : 'Бесплатно'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
