import { useEffect, useRef, useState, useCallback } from 'react';

declare global {
  interface Window {
    ymaps3: typeof import('./ymaps3.types').ymaps3 | undefined;
  }
}

const API_URL = `https://api-maps.yandex.ru/v3/?apikey=${import.meta.env.VITE_YANDEX_GEOCODER_KEY}&lang=ru_RU`;
let loadPromise: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (loadPromise) return loadPromise;
  if (window.ymaps3) return Promise.resolve();

  loadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = API_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Yandex Maps'));
    document.head.appendChild(script);
  });
  return loadPromise;
}

interface UseYandexMapOptions {
  center?: [number, number]; // [lon, lat]
  zoom?: number;
  containerId?: string;
  theme?: 'light' | 'dark';
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type YMap = any;

export function useYandexMap({ center = [37.62, 55.75], zoom = 10, theme = 'dark' }: UseYandexMapOptions = {}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<YMap | null>(null);
  const schemeLayerRef = useRef<YMap | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        await loadScript();
        if (cancelled || !containerRef.current || !window.ymaps3) return;

        await window.ymaps3.ready;

        if (cancelled || !containerRef.current) return;

        const { YMap, YMapDefaultSchemeLayer, YMapDefaultFeaturesLayer } = window.ymaps3;

        const map = new YMap(containerRef.current, {
          location: { center, zoom },
        });

        const schemeLayer = new YMapDefaultSchemeLayer({ theme } as Record<string, unknown>);
        map.addChild(schemeLayer);
        map.addChild(new YMapDefaultFeaturesLayer({}));
        schemeLayerRef.current = schemeLayer;

        mapRef.current = map;
        if (!cancelled) setReady(true);
      } catch {
        if (!cancelled) setError('Не удалось загрузить карту');
      }
    })();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.destroy();
        mapRef.current = null;
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Swap scheme layer when theme changes
  useEffect(() => {
    if (!mapRef.current || !window.ymaps3 || !schemeLayerRef.current) return;
    const { YMapDefaultSchemeLayer } = window.ymaps3;
    try {
      mapRef.current.removeChild(schemeLayerRef.current);
    } catch { /* */ }
    const newLayer = new YMapDefaultSchemeLayer({ theme } as Record<string, unknown>);
    mapRef.current.addChild(newLayer);
    schemeLayerRef.current = newLayer;
  }, [theme]);

  const getBounds = useCallback((): [number, number, number, number] | null => {
    if (!mapRef.current) return null;
    const bounds = mapRef.current.bounds;
    if (!bounds) return null;
    // bounds = [[lon1, lat1], [lon2, lat2]]
    return [bounds[0][0], bounds[0][1], bounds[1][0], bounds[1][1]];
  }, []);

  const getZoom = useCallback((): number => {
    return mapRef.current?.zoom ?? zoom;
  }, [zoom]);

  return { containerRef, mapRef, ready, error, getBounds, getZoom };
}
