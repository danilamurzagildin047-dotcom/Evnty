import { useEffect } from 'react';
import { useEventStore } from '../../stores/eventStore';

interface MapFiltersProps {
  categoryId: string;
  onCategoryChange: (v: string) => void;
  city: string;
  onCityChange: (v: string) => void;
  dateFrom: string;
  onDateFromChange: (v: string) => void;
  dateTo: string;
  onDateToChange: (v: string) => void;
  priceMin: string;
  onPriceMinChange: (v: string) => void;
  priceMax: string;
  onPriceMaxChange: (v: string) => void;
  onReset: () => void;
}

export default function MapFilters({
  categoryId,
  onCategoryChange,
  city,
  onCityChange,
  dateFrom,
  onDateFromChange,
  dateTo,
  onDateToChange,
  priceMin,
  onPriceMinChange,
  priceMax,
  onPriceMaxChange,
  onReset,
}: MapFiltersProps) {
  const { categories, fetchCategories } = useEventStore();

  useEffect(() => {
    if (categories.length === 0) fetchCategories();
  }, [categories.length, fetchCategories]);

  const hasFilters = categoryId || city || dateFrom || dateTo || priceMin || priceMax;

  return (
    <div className="flex flex-wrap gap-2 mb-3">
      <select
        value={categoryId}
        onChange={(e) => onCategoryChange(e.target.value)}
        className="border border-edge-strong rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-primary focus:border-primary outline-none"
      >
        <option value="">Все категории</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>

      <input
        type="text"
        placeholder="Город"
        value={city}
        onChange={(e) => onCityChange(e.target.value)}
        className="border border-edge-strong rounded-lg px-3 py-1.5 text-sm w-36 focus:ring-2 focus:ring-primary focus:border-primary outline-none"
      />

      <input
        type="date"
        value={dateFrom}
        onChange={(e) => onDateFromChange(e.target.value)}
        className="border border-edge-strong rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-primary focus:border-primary outline-none"
      />

      <input
        type="date"
        value={dateTo}
        onChange={(e) => onDateToChange(e.target.value)}
        className="border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary focus:border-primary outline-none"
      />

      <input
        type="number"
        placeholder="Цена от"
        value={priceMin}
        onChange={(e) => onPriceMinChange(e.target.value)}
        className="border border-edge-strong rounded-lg px-3 py-1.5 text-sm w-24 focus:ring-2 focus:ring-primary focus:border-primary outline-none"
      />
      <input
        type="number"
        placeholder="Цена до"
        value={priceMax}
        onChange={(e) => onPriceMaxChange(e.target.value)}
        className="border border-edge-strong rounded-lg px-3 py-1.5 text-sm w-24 focus:ring-2 focus:ring-primary focus:border-primary outline-none"
      />

      {hasFilters && (
        <button
          onClick={onReset}
          className="text-sm text-gray-500 hover:text-gray-300 px-2"
        >
          Сбросить
        </button>
      )}
    </div>
  );
}
