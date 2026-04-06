interface ColorPickerProps {
  value: string;
  onChange: (color: string) => void;
  label?: string;
}

export default function ColorPicker({ value, onChange, label = 'Основной цвет' }: ColorPickerProps) {
  return (
    <div>
      <div className="text-sm font-medium text-gray-300 mb-2">{label}</div>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={value || '#1f2937'}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-9 rounded-lg border border-edge-strong cursor-pointer p-0.5 bg-surface shrink-0"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="#1f2937"
          style={{ width: `${Math.max(7, (value || '#1f2937').length + 2)}ch` }}
          className="min-w-0 border border-edge-strong rounded-lg px-3 py-1.5 text-sm font-mono bg-surface text-gray-100 focus:outline-none focus:ring-1 focus:ring-primary"
        />
      </div>
    </div>
  );
}
