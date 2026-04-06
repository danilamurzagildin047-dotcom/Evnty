import { useState } from 'react';
import FontPicker from '../FontPicker';
import ColorPicker from '../ColorPicker';

type MapPosition = 'left' | 'right' | 'top' | 'bottom';

const MAP_POSITIONS: { value: MapPosition; label: string }[] = [
  { value: 'left', label: 'Слева' },
  { value: 'right', label: 'Справа' },
  { value: 'top', label: 'Сверху' },
  { value: 'bottom', label: 'Снизу' },
];

interface EventsEditorProps {
  data: Record<string, unknown>;
  onSave: (data: Record<string, unknown>) => void;
}

export default function EventsEditor({ data, onSave }: EventsEditorProps) {
  const [title, setTitle] = useState((data.title as string) || 'Мероприятия');
  const [showMap, setShowMap] = useState((data.show_map as boolean) ?? true);
  const [showFilters, setShowFilters] = useState((data.show_filters as boolean) ?? false);
  const [showList, setShowList] = useState((data.show_list as boolean) ?? true);
  const [mapPosition, setMapPosition] = useState<MapPosition>((data.map_position as MapPosition) || 'left');
  const [fontFamily, setFontFamily] = useState((data.font_family as string) || 'Inter');
  const [bgColor, setBgColor] = useState((data.bg_color as string) || '');
  const [accentColor, setAccentColor] = useState((data.accent_color as string) || '#7c3aed');
  const [mapTheme, setMapTheme] = useState<'dark' | 'light'>((data.map_theme as 'dark' | 'light') || 'dark');

  const handleSave = () => {
    onSave({
      title,
      show_map: showMap,
      show_filters: showFilters,
      show_list: showList,
      map_position: mapPosition,
      font_family: fontFamily,
      bg_color: bgColor,
      accent_color: accentColor,
      map_theme: mapTheme,
    });
  };

  return (
    <div className="space-y-3">
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-1">Заголовок</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full border border-edge-strong rounded-lg px-3 py-2 text-sm"
        />
      </div>
      <div className="space-y-2">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={showMap}
            onChange={(e) => setShowMap(e.target.checked)}
            className="w-4 h-4 text-purple-400 rounded"
          />
          <span className="text-sm text-gray-300">Показывать карту</span>
        </label>
        {showMap && (
          <div className="ml-6 space-y-2">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Расположение карты</label>
              <div className="grid grid-cols-4 gap-1">
                {MAP_POSITIONS.map((pos) => (
                  <button
                    key={pos.value}
                    type="button"
                    onClick={() => setMapPosition(pos.value)}
                    className={`px-2 py-1 text-xs rounded-md transition-colors ${
                      mapPosition === pos.value
                        ? 'bg-primary text-white'
                        : 'bg-muted text-gray-400 hover:bg-surface-hover'
                    }`}
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Тема карты</label>
              <div className="grid grid-cols-2 gap-1">
                {(['dark', 'light'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setMapTheme(t)}
                    className={`px-2 py-1 text-xs rounded-md transition-colors ${
                      mapTheme === t
                        ? 'bg-primary text-white'
                        : 'bg-muted text-gray-400 hover:bg-surface-hover'
                    }`}
                  >
                    {t === 'dark' ? 'Тёмная' : 'Светлая'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={showFilters}
            onChange={(e) => setShowFilters(e.target.checked)}
            className="w-4 h-4 text-purple-400 rounded"
          />
          <span className="text-sm text-gray-300">Показывать фильтры</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={showList}
            onChange={(e) => setShowList(e.target.checked)}
            className="w-4 h-4 text-purple-400 rounded"
          />
          <span className="text-sm text-gray-300">Показывать список</span>
        </label>
      </div>
      <FontPicker value={fontFamily} onChange={setFontFamily} />
      <div className="flex gap-3">
        <div className="flex-1">
          <ColorPicker label="Цвет фона" value={bgColor} onChange={setBgColor} />
        </div>
        <div className="flex-1">
          <ColorPicker label="Цвет акцента" value={accentColor} onChange={setAccentColor} />
        </div>
      </div>
      <button
        onClick={handleSave}
        className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-hover"
      >
        Сохранить
      </button>
    </div>
  );
}
