const FONTS = [
  'Inter',
  'Roboto',
  'Open Sans',
  'Montserrat',
  'PT Sans',
  'Nunito',
  'Raleway',
  'Playfair Display',
];

interface FontPickerProps {
  value: string;
  onChange: (font: string) => void;
}

export default function FontPicker({ value, onChange }: FontPickerProps) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-300 mb-2">Шрифт</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border border-edge-strong rounded-lg px-3 py-2 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
      >
        {FONTS.map((font) => (
          <option key={font} value={font} style={{ fontFamily: font }}>
            {font}
          </option>
        ))}
      </select>
    </div>
  );
}
