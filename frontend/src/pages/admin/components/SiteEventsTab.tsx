import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useEventStore, type EventItem, type EventFilters } from '../../../stores/eventStore';
import apiClient from '../../../api/client';

interface SiteEventsTabProps {
  siteId: string;
}

type SortField = 'title' | 'date' | 'city' | 'price';
type SortDir = 'asc' | 'desc';

export default function SiteEventsTab({ siteId }: SiteEventsTabProps) {
  const navigate = useNavigate();
  const { events, total, page, perPage, loading: eventsLoading, fetchMyEvents, categories, fetchCategories } =
    useEventStore();

  const [siteEventIds, setSiteEventIds] = useState<string[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [configLoading, setConfigLoading] = useState(true);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const sortParam = (() => {
    if (sortField === 'date') return sortDir === 'asc' ? 'date_asc' : 'date_desc';
    if (sortField === 'price') return sortDir === 'asc' ? 'price' : 'price_desc';
    return 'date_asc';
  })();

  const loadEvents = useCallback(
    (pg = 1) => {
      if (siteEventIds.length === 0) return;
      const filters: EventFilters = {
        page: pg,
        per_page: perPage,
        sort: sortParam,
        event_ids: siteEventIds.join(','),
      };
      if (search) filters.search = search;
      if (categoryFilter) filters.category_id = categoryFilter;
      if (dateFrom) filters.date_from = dateFrom;
      if (dateTo) filters.date_to = dateTo;
      if (cityFilter) filters.city = cityFilter;
      fetchMyEvents(filters);
    },
    [fetchMyEvents, perPage, sortParam, search, categoryFilter, dateFrom, dateTo, cityFilter, siteEventIds],
  );

  useEffect(() => {
    fetchCategories();
    apiClient
      .get<{ event_ids: string[] | null }>(`/pages/config/${siteId}`)
      .then(({ data }) => {
        setSiteEventIds(data.event_ids || []);
      })
      .catch(() => setError('Ошибка загрузки конфигурации сайта'))
      .finally(() => setConfigLoading(false));
  }, [siteId, fetchCategories]);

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

  const handleRemoveFromSite = async () => {
    setRemoving(true);
    setError('');
    setSuccess('');
    try {
      const remaining = siteEventIds.filter((id) => !selected.has(id));
      await apiClient.put(`/pages/config/${siteId}`, {
        event_ids: remaining.length > 0 ? remaining : [],
      });
      setSiteEventIds(remaining);
      setSelected(new Set());
      setSuccess('События удалены из сайта');
      setTimeout(() => setSuccess(''), 3000);
    } catch {
      setError('Ошибка при удалении из сайта');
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

  if (siteEventIds.length === 0) {
    return (
      <div className="bg-surface rounded-lg border border-edge p-12 text-center">
        <p className="text-gray-500">В этом сайте нет событий.</p>
        <button
          onClick={() => navigate('/admin/events')}
          className="mt-2 text-purple-400 hover:underline text-sm"
        >
          Перейти к мероприятиям
        </button>
      </div>
    );
  }

  const pageSelected = events.filter((e) => selected.has(e.id));

  return (
    <div className="space-y-4">
      {/* Фильтры */}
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
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)}
            className="border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 outline-none" />
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)}
            className="border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 outline-none" />
          <input type="text" placeholder="Город" value={cityFilter} onChange={(e) => setCityFilter(e.target.value)}
            className="border border-edge-strong rounded-lg px-3 py-2 text-sm w-36 focus:ring-2 focus:ring-purple-500 outline-none" />
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-3 py-2 rounded-lg text-sm">{error}</div>
      )}
      {success && (
        <div className="bg-green-500/10 border border-green-500/20 text-green-400 px-3 py-2 rounded-lg text-sm">{success}</div>
      )}

      {pageSelected.length > 0 && (
        <div className="flex items-center gap-3 bg-purple-500/10 px-4 py-3 rounded-lg">
          <span className="text-sm text-purple-300">Выбрано: {pageSelected.length}</span>
          <button
            onClick={handleRemoveFromSite}
            disabled={removing}
            className="text-sm text-red-400 hover:underline disabled:opacity-50"
          >
            {removing ? 'Удаление...' : 'Удалить из сайта'}
          </button>
        </div>
      )}

      <div className="bg-surface rounded-lg border border-edge overflow-hidden">
        {eventsLoading ? (
          <div className="p-8 text-center text-gray-500">Загрузка...</div>
        ) : events.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            Добавьте события в сайт.{' '}
            <button onClick={() => navigate('/admin/events')} className="text-purple-400 hover:underline">
              Перейти к мероприятиям
            </button>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-base border-b border-edge">
              <tr>
                <th className="px-4 py-3 text-left w-10">
                  <input type="checkbox"
                    checked={events.length > 0 && events.every((e) => selected.has(e.id))}
                    onChange={toggleSelectAll} className="rounded" />
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-400 cursor-pointer select-none hover:text-gray-200"
                  onClick={() => handleSort('title')}>
                  Название<SortArrow field="title" />
                </th>
                <th className="px-4 py-3 pl-6 text-left font-medium text-gray-400 cursor-pointer select-none hover:text-gray-200"
                  onClick={() => handleSort('date')}>
                  Дата<SortArrow field="date" />
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-400 cursor-pointer select-none hover:text-gray-200"
                  onClick={() => handleSort('city')}>
                  Город<SortArrow field="city" />
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-400 cursor-pointer select-none hover:text-gray-200"
                  onClick={() => handleSort('price')}>
                  Цена<SortArrow field="price" />
                </th>
              </tr>
            </thead>
            <tbody>
              {events.map((ev) => (
                <tr key={ev.id} className={`border-b border-edge hover:bg-white/2 ${selected.has(ev.id) ? 'bg-purple-500/5' : ''}`}>
                  <td className="px-4 py-3">
                    <input type="checkbox" checked={selected.has(ev.id)} onChange={() => toggleSelect(ev.id)} className="rounded" />
                  </td>
                  <td className="px-4 py-3 text-gray-200">{ev.title}</td>
                  <td className="px-4 py-3s pl-10 text-gray-400">{formatDate(ev.start_date)}</td>
                  <td className="px-4 py-3 text-gray-400">{ev.city || '—'}</td>
                  <td className="px-4 py-3 text-gray-400">{formatPrice(ev)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex justify-center gap-2">
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
            <button key={p} onClick={() => loadEvents(p)}
              className={`px-3 py-1.5 rounded-lg text-sm ${page === p ? 'bg-primary text-white' : 'bg-surface text-gray-400 hover:bg-surface-hover'}`}>
              {p}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
