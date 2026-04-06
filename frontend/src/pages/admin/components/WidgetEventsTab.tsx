import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useEventStore, type EventItem, type EventFilters } from '../../../stores/eventStore';
import apiClient from '../../../api/client';

interface WidgetEventsTabProps {
  widgetId: string;
}

type SortField = 'title' | 'date' | 'city' | 'price';
type SortDir = 'asc' | 'desc';

export default function WidgetEventsTab({ widgetId }: WidgetEventsTabProps) {
  const navigate = useNavigate();
  const { events, total, page, perPage, loading: eventsLoading, fetchMyEvents, categories, fetchCategories } =
    useEventStore();

  // IDs of events assigned to this widget (source of truth from server)
  const [widgetEventIds, setWidgetEventIds] = useState<string[]>([]);
  // Checkboxes for bulk actions
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [configLoading, setConfigLoading] = useState(true);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [priceFrom, setPriceFrom] = useState('');
  const [priceTo, setPriceTo] = useState('');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const sortParam = (() => {
    if (sortField === 'date') return sortDir === 'asc' ? 'date_asc' : 'date_desc';
    if (sortField === 'price') return sortDir === 'asc' ? 'price' : 'price_desc';
    return 'date_asc';
  })();

  const loadEvents = useCallback(
    (pg = 1) => {
      if (widgetEventIds.length === 0) return;
      const filters: EventFilters = {
        page: pg,
        per_page: perPage,
        sort: sortParam,
        event_ids: widgetEventIds.join(','),
      };
      if (search) filters.search = search;
      if (categoryFilter) filters.category_id = categoryFilter;
      if (dateFrom) filters.date_from = dateFrom;
      if (dateTo) filters.date_to = dateTo;
      if (cityFilter) filters.city = cityFilter;
      if (priceFrom) filters.price_from = Number(priceFrom);
      if (priceTo) filters.price_to = Number(priceTo);
      fetchMyEvents(filters);
    },
    [fetchMyEvents, perPage, sortParam, search, categoryFilter, dateFrom, dateTo, cityFilter, priceFrom, priceTo, widgetEventIds],
  );

  useEffect(() => {
    fetchCategories();
    apiClient
      .get<{ event_ids: string[] | null }>(`/widgets/config/${widgetId}`)
      .then(({ data }) => {
        setWidgetEventIds(data.event_ids || []);
      })
      .catch(() => setError('Ошибка загрузки конфигурации виджета'))
      .finally(() => setConfigLoading(false));
  }, [widgetId, fetchCategories]);

  useEffect(() => {
    if (!configLoading) loadEvents();
  }, [loadEvents, configLoading]);

  const totalPages = Math.ceil(total / perPage);

  const toggleSelect = (eventId: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(eventId)) next.delete(eventId);
      else next.add(eventId);
      return next;
    });
  };

  const toggleSelectAll = () => {
    const allSelected = events.every((e) => selected.has(e.id));
    if (allSelected) {
      setSelected((prev) => {
        const next = new Set(prev);
        events.forEach((e) => next.delete(e.id));
        return next;
      });
    } else {
      setSelected((prev) => {
        const next = new Set(prev);
        events.forEach((e) => next.add(e.id));
        return next;
      });
    }
  };

  const handleRemoveFromWidget = async () => {
    setRemoving(true);
    setError('');
    setSuccess('');
    try {
      const remaining = widgetEventIds.filter((id) => !selected.has(id));
      await apiClient.put(`/widgets/config/${widgetId}`, {
        // [] = явно «никаких событий», null = «все события»
        event_ids: remaining.length > 0 ? remaining : [],
      });
      setWidgetEventIds(remaining);
      setSelected(new Set());
      setSuccess('События удалены из виджета');
      setTimeout(() => setSuccess(''), 3000);
    } catch {
      setError('Ошибка при удалении из виджета');
    } finally {
      setRemoving(false);
    }
  };

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const formatPrice = (ev: EventItem) => {
    if (ev.price_min == null && ev.price_max == null) return 'Бесплатно';
    if (ev.price_min != null && ev.price_max != null && ev.price_min !== ev.price_max)
      return `${ev.price_min} – ${ev.price_max} ₽`;
    return `${ev.price_min ?? ev.price_max} ₽`;
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const SortArrow = ({ field }: { field: SortField }) => {
    if (sortField !== field) return null;
    return <span className="ml-1">{sortDir === 'asc' ? '↑' : '↓'}</span>;
  };

  if (configLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  // No events assigned to widget at all
  if (widgetEventIds.length === 0) {
    return (
      <div className="bg-surface rounded-lg border border-edge p-12 text-center">
        <p className="text-gray-500">В этом виджете нет событий.</p>
        <button
          onClick={() => navigate('/admin/events')}
          className="mt-2 text-purple-400 hover:underline text-sm"
        >
          Перейти к мероприятиям
        </button>
      </div>
    );
  }

  // Events on current page that are checked
  const pageSelected = events.filter((e) => selected.has(e.id));

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="bg-surface rounded-lg border border-edge p-4">
        <div className="flex flex-wrap gap-3">
          <input
            type="text"
            placeholder="Поиск по названию..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border border-edge-strong rounded-lg px-3 py-2 text-sm w-52 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
          />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
          >
            <option value="">Все категории</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 outline-none"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 outline-none"
          />
          <input
            type="text"
            placeholder="Город"
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="border border-edge-strong rounded-lg px-3 py-2 text-sm w-36 focus:ring-2 focus:ring-purple-500 outline-none"
          />
          <input
            type="number"
            placeholder="Цена от"
            value={priceFrom}
            onChange={(e) => setPriceFrom(e.target.value)}
            className="border border-edge-strong rounded-lg px-3 py-2 text-sm w-24 focus:ring-2 focus:ring-purple-500 outline-none"
          />
          <input
            type="number"
            placeholder="Цена до"
            value={priceTo}
            onChange={(e) => setPriceTo(e.target.value)}
            className="border border-edge-strong rounded-lg px-3 py-2 text-sm w-24 focus:ring-2 focus:ring-purple-500 outline-none"
          />
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-3 py-2 rounded-lg text-sm">
          {error}
        </div>
      )}
      {success && (
        <div className="bg-green-500/10 border border-green-500/20 text-green-400 px-3 py-2 rounded-lg text-sm">
          {success}
        </div>
      )}

      {/* Bulk action bar */}
      {pageSelected.length > 0 && (
        <div className="flex items-center gap-3 bg-purple-500/10 px-4 py-3 rounded-lg">
          <span className="text-sm text-purple-300">Выбрано: {pageSelected.length}</span>
          <button
            onClick={handleRemoveFromWidget}
            disabled={removing}
            className="text-sm text-red-400 hover:underline disabled:opacity-50"
          >
            {removing ? 'Удаление...' : 'Удалить из виджета'}
          </button>
        </div>
      )}

      {/* Table */}
      <div className="bg-surface rounded-lg border border-edge overflow-hidden">
        {eventsLoading ? (
          <div className="p-8 text-center text-gray-500">Загрузка...</div>
        ) : events.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            Добавьте события в виджет.{' '}
            <button
              onClick={() => navigate('/admin/events')}
              className="text-purple-400 hover:underline"
            >
              Перейти к мероприятиям
            </button>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-base border-b border-edge">
              <tr>
                <th className="px-4 py-3 text-left w-10">
                  <input
                    type="checkbox"
                    checked={events.length > 0 && events.every((e) => selected.has(e.id))}
                    onChange={toggleSelectAll}
                    className="rounded"
                  />
                </th>
                <th
                  className="px-4 py-3 text-left font-medium text-gray-400 cursor-pointer select-none hover:text-gray-200"
                  onClick={() => handleSort('title')}
                >
                  Название
                  <SortArrow field="title" />
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-400">Категория</th>
                <th
                  className="px-4 py-3 text-left font-medium text-gray-400 cursor-pointer select-none hover:text-gray-200"
                  onClick={() => handleSort('date')}
                >
                  Дата
                  <SortArrow field="date" />
                </th>
                <th
                  className="px-4 py-3 text-left font-medium text-gray-400 cursor-pointer select-none hover:text-gray-200"
                  onClick={() => handleSort('city')}
                >
                  Город
                  <SortArrow field="city" />
                </th>
                <th
                  className="px-4 py-3 text-left font-medium text-gray-400 cursor-pointer select-none hover:text-gray-200"
                  onClick={() => handleSort('price')}
                >
                  Цена
                  <SortArrow field="price" />
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-edge">
              {events.map((ev) => (
                <tr
                  key={ev.id}
                  className={`hover:bg-surface-hover cursor-pointer ${selected.has(ev.id) ? 'bg-purple-500/5' : ''}`}
                  onClick={() => toggleSelect(ev.id)}
                >
                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selected.has(ev.id)}
                      onChange={() => toggleSelect(ev.id)}
                      className="rounded"
                    />
                  </td>
                  <td className="px-4 py-3 font-medium text-gray-100">{ev.title}</td>
                  <td className="px-4 py-3">
                    {ev.category ? (
                      <span
                        className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium text-white"
                        style={{ backgroundColor: ev.category.color }}
                      >
                        {ev.category.name}
                      </span>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-400">{formatDate(ev.start_date)}</td>
                  <td className="px-4 py-3 text-gray-400">{ev.city || '—'}</td>
                  <td className="px-4 py-3 text-gray-400">{formatPrice(ev)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            disabled={page <= 1}
            onClick={() => loadEvents(page - 1)}
            className="px-3 py-1.5 text-sm border border-edge-strong rounded-lg disabled:opacity-40 hover:bg-surface-hover"
          >
            ←
          </button>
          <span className="text-sm text-gray-400">
            {page} / {totalPages}
          </span>
          <button
            disabled={page >= totalPages}
            onClick={() => loadEvents(page + 1)}
            className="px-3 py-1.5 text-sm border border-edge-strong rounded-lg disabled:opacity-40 hover:bg-surface-hover"
          >
            →
          </button>
        </div>
      )}

    </div>
  );
}
