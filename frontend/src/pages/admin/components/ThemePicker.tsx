const THEMES = [
  { value: 'default', label: 'Классика', preview: 'bg-surface border-blue-500' },
  { value: 'modern', label: 'Современный', preview: 'bg-slate-800 border-purple-500' },
  { value: 'minimal', label: 'Минимал', preview: 'bg-base border-emerald-500' },
  { value: 'dark', label: 'Тёмный', preview: 'bg-[#0d0d0d] border-purple-500' },
];

interface ThemePickerProps {
  value: string;
  onChange: (theme: string) => void;
}

export default function ThemePicker({ value, onChange }: ThemePickerProps) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-300 mb-2">Тема</label>
      <div className="grid grid-cols-4 gap-3">
        {THEMES.map((t) => (
          <button
            key={t.value}
            type="button"
            onClick={() => onChange(t.value)}
            className={`rounded-lg border-2 p-3 text-center transition-all ${
              value === t.value
                ? `${t.preview} border-2`
                : 'border-edge hover:border-edge-strong'
            }`}
          >
            <div
              className={`w-full h-12 rounded mb-2 ${
                t.value === 'dark' ? 'bg-gray-800' : t.value === 'modern' ? 'bg-slate-700' : t.value === 'minimal' ? 'bg-muted' : 'bg-blue-500/10'
              }`}
            />
            <span className={`text-xs font-medium ${t.value === 'dark' && value === t.value ? 'text-white' : 'text-gray-300'}`}>
              {t.label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
