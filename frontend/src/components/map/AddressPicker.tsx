import { useState, useCallback, useRef, useEffect } from 'react';
import { useYandexMap } from './useYandexMap';

interface AddressPickerProps {
  address: string;
  onAddressChange: (address: string) => void;
  city: string;
  onCityChange: (city: string) => void;
  latitude: number | string;
  onLatitudeChange: (lat: number) => void;
  longitude: number | string;
  onLongitudeChange: (lon: number) => void;
}

interface GeocoderResult {
  response: {
    GeoObjectCollection: {
      featureMember: Array<{
        GeoObject: {
          Point: { pos: string };
          metaDataProperty: {
            GeocoderMetaData: {
              text: string;
              Address: {
                Components: Array<{ kind: string; name: string }>;
              };
            };
          };
        };
      }>;
    };
  };
}

export default function AddressPicker({
  address,
  onAddressChange,
  city,
  onCityChange,
  latitude,
  onLatitudeChange,
  longitude,
  onLongitudeChange,
}: AddressPickerProps) {
  const [geocoding, setGeocoding] = useState(false);
  const { containerRef, mapRef, ready } = useYandexMap({
    center: [
      typeof longitude === 'number' && longitude ? longitude : 37.6173,
      typeof latitude === 'number' && latitude ? latitude : 55.7558,
    ],
    zoom: 12,
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markerRef = useRef<any>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const updateMarker = useCallback(
    (lon: number, lat: number) => {
      if (!ready || !mapRef.current || !window.ymaps3) return;
      const { YMapMarker } = window.ymaps3;
      const map = mapRef.current;

      if (markerRef.current) {
        try { map.removeChild(markerRef.current); } catch { /* ignore */ }
      }

      const el = document.createElement('div');
      el.style.cssText = 'width:28px;height:28px;border-radius:50%;background:#8b5cf6;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3);transform:translate(-50%,-50%)';
      const marker = new YMapMarker({ coordinates: [lon, lat] }, el);
      map.addChild(marker);
      markerRef.current = marker;
    },
    [ready, mapRef],
  );

  // Geocode address → coords
  const geocodeAddress = useCallback(
    async (addr: string) => {
      if (!addr || addr.length < 3) return;
      setGeocoding(true);
      try {
        const url = `https://geocode-maps.yandex.ru/1.x/?apikey=${
          import.meta.env.VITE_YANDEX_GEOCODER_KEY || ''
        }&geocode=${encodeURIComponent(addr)}&format=json&results=1&lang=ru_RU`;
        const resp = await fetch(url);
        const data: GeocoderResult = await resp.json();
        const member = data.response.GeoObjectCollection.featureMember[0];
        if (!member) return;

        const [lon, lat] = member.GeoObject.Point.pos.split(' ').map(Number);
        onLatitudeChange(lat);
        onLongitudeChange(lon);
        updateMarker(lon, lat);

        // Extract city from components
        const components = member.GeoObject.metaDataProperty.GeocoderMetaData.Address.Components;
        const cityComp = components.find((c) => c.kind === 'locality');
        if (cityComp && !city) {
          onCityChange(cityComp.name);
        }

        // Pan map
        if (mapRef.current) {
          mapRef.current.setLocation({ center: [lon, lat], zoom: 15, duration: 300 });
        }
      } catch {
        // geocoding failed silently
      } finally {
        setGeocoding(false);
      }
    },
    [onLatitudeChange, onLongitudeChange, onCityChange, city, updateMarker, mapRef],
  );

  // Debounce geocoding on address input
  const handleAddressChange = (value: string) => {
    onAddressChange(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => geocodeAddress(value), 800);
  };

  // Show marker for initial coords
  useEffect(() => {
    if (typeof latitude === 'number' && typeof longitude === 'number' && latitude && longitude) {
      updateMarker(longitude, latitude);
    }
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // Map click → reverse geocode
  useEffect(() => {
    if (!ready || !mapRef.current || !window.ymaps3) return;
    const { YMapListener } = window.ymaps3;

    const listener = new YMapListener({
      onClick: async (_, event) => {
        const coords = event?.coordinates;
        if (!coords) return;
        const [lon, lat] = coords;
        onLatitudeChange(lat);
        onLongitudeChange(lon);
        updateMarker(lon, lat);

        // Reverse geocode
        try {
          const url = `https://geocode-maps.yandex.ru/1.x/?apikey=${
            import.meta.env.VITE_YANDEX_GEOCODER_KEY || ''
          }&geocode=${lon},${lat}&format=json&results=1&lang=ru_RU`;
          const resp = await fetch(url);
          const data: GeocoderResult = await resp.json();
          const member = data.response.GeoObjectCollection.featureMember[0];
          if (member) {
            const text = member.GeoObject.metaDataProperty.GeocoderMetaData.text;
            onAddressChange(text);
            const components = member.GeoObject.metaDataProperty.GeocoderMetaData.Address.Components;
            const cityComp = components.find((c) => c.kind === 'locality');
            if (cityComp) onCityChange(cityComp.name);
          }
        } catch {
          // ignore reverse geocode failure
        }
      },
    });

    mapRef.current.addChild(listener);
    return () => {
      try { mapRef.current?.removeChild(listener); } catch { /* */ }
    };
  }, [ready, mapRef, onLatitudeChange, onLongitudeChange, onAddressChange, onCityChange, updateMarker]);

  return (
    <div className="space-y-3">
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-1">Адрес *</label>
        <div className="relative">
          <input
            type="text"
            value={address}
            onChange={(e) => handleAddressChange(e.target.value)}
            placeholder="Введите адрес — координаты определятся автоматически"
            className="w-full border border-edge-strong rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary focus:border-primary outline-none"
          />
          {geocoding && (
            <span className="absolute right-3 top-2.5 text-xs text-gray-400">Поиск...</span>
          )}
        </div>
      </div>

      <div
        ref={containerRef}
        className="w-full h-56 rounded-lg border border-edge cursor-crosshair"
      />
      <p className="text-xs text-gray-400">Кликните на карту, чтобы выбрать точку</p>
    </div>
  );
}
