import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { isAxiosError } from 'axios';
import apiClient from '../../api/client';
import { useEventStore, type EventItem, type EventFilters } from '../../stores/eventStore';
import ImportPage from './ImportPage';
import ConfirmDialog from '../../components/ConfirmDialog';
import { Plus, Pencil, Trash2, Import, ChevronDown, Copy } from 'lucide-react';

interface WidgetListItem {
  id: string;
  name: string;
  event_ids: string[] | null;
}

interface SitePage {
  id: string;
  name: string;
  slug: string | null;
  is_published: boolean;
  event_ids: string[] | null;
}

type SortField = 'title' | 'date' | 'city' | 'price';
type SortDir = 'asc' | 'desc';

function OverflowBadges({ items, colorClass }: { items: { key: string; label: string }[]; colorClass: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  if (items.length <= 2) {
    return (
      <div className="flex flex-wrap gap-1">
        {items.map((i) => (
          <span key={i.key} className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${colorClass} max-w-30 overflow-hidden`} title={i.label}>
            <span className="truncate min-w-0">{i.label}</span>
          </span>
        ))}
      </div>
    );
  }

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((v) => !v)} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${colorClass}`}>
        <span className="truncate min-w-0 max-w-20" title={items[0].label}>{items[0].label}</span>
        <span className="opacity-70">+{items.length - 1}</span>
        <ChevronDown className="w-3 h-3 opacity-70" />
      </button>
      {open && (
        <div className="absolute top-full left-0 mt-1 z-50 bg-surface border border-edge rounded-lg shadow-xl min-w-36 py-1">
          {items.map((i) => (
            <div key={i.key} className="px-3 py-1.5 text-xs text-gray-200 truncate" title={i.label}>{i.label}</div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function EventsPage() {
  const navigate = useNavigate();
  const { events, total, page, perPage, loading, fetchMyEvents, categories, fetchCategories } =
    useEventStore();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [widgetFilter, setWidgetFilter] = useState('');
  const [siteFilter, setSiteFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [priceFrom, setPriceFrom] = useState('');
  const [priceTo, setPriceTo] = useState('');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [showImport, setShowImport] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState('');
  const pendingAction = useRef<(() => void) | null>(null);
  const [showWidgetMenu, setShowWidgetMenu] = useState(false);
  const widgetMenuRef = useRef<HTMLDivElement>(null);
  const [showSiteMenu, setShowSiteMenu] = useState(false);
  const siteMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showWidgetMenu) return;
    const handler = (e: MouseEvent) => {
      if (widgetMenuRef.current && !widgetMenuRef.current.contains(e.target as Node)) {
        setShowWidgetMenu(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showWidgetMenu]);

  useEffect(() => {
    if (!showSiteMenu) return;
    const handler = (e: MouseEvent) => {
      if (siteMenuRef.current && !siteMenuRef.current.contains(e.target as Node)) {
        setShowSiteMenu(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showSiteMenu]);

  // Widget & site data for filter + table display
  const [widgets, setWidgets] = useState<WidgetListItem[]>([]);
  const [sites, setSites] = useState<SitePage[]>([]);

  useEffect(() => {
    apiClient.get<WidgetListItem[]>('/widgets/config/').then(({ data }) => setWidgets(data)).catch(() => {});
    apiClient.get<SitePage[]>('/pages/config/').then(({ data }) => setSites(data)).catch(() => {});
  }, []);

  const askConfirm = (message: string, action: () => void) => {
    setConfirmMessage(message);
    pendingAction.current = action;
    setConfirmOpen(true);
  };

  const onConfirm = () => {
    setConfirmOpen(false);
    pendingAction.current?.();
    pendingAction.current = null;
  };

  const onCancelConfirm = () => {
    setConfirmOpen(false);
    pendingAction.current = null;
  };

  const sortParam = (() => {
    if (sortField === 'title') return sortDir === 'asc' ? 'title_asc' : 'title_desc';
    if (sortField === 'date') return sortDir === 'asc' ? 'date_asc' : 'date_desc';
    if (sortField === 'price') return sortDir === 'asc' ? 'price' : 'price_desc';
    return 'date_asc';
  })();

  const loadEvents = useCallback(
    (pg = 1) => {
      const filters: EventFilters = { page: pg, per_page: perPage, sort: sortParam };
      if (search) filters.search = search;
      if (categoryFilter) filters.category_id = categoryFilter;
      if (dateFrom) filters.date_from = dateFrom;
      if (dateTo) filters.date_to = dateTo;

      if (priceFrom) filters.price_from = Number(priceFrom);
      if (priceTo) filters.price_to = Number(priceTo);
      fetchMyEvents(filters);
    },
    [fetchMyEvents, perPage, sortParam, search, categoryFilter, dateFrom, dateTo, priceFrom, priceTo],
  );

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const totalPages = Math.ceil(total / perPage);

  const handleClone = async (ev: EventItem) => {
    try {
      const { data: newEvent } = await apiClient.post('/events/', {
        title: `Копия: ${ev.title}`,
        description: ev.description ?? undefined,
        category_id: ev.category_id ?? undefined,
        address: ev.address ?? undefined,
        city: ev.city ?? undefined,
        venue_name: ev.venue_name ?? undefined,
        latitude: ev.latitude ?? undefined,
        longitude: ev.longitude ?? undefined,
        start_date: ev.start_date,
        end_date: ev.end_date ?? undefined,
        max_tickets: ev.max_tickets ?? undefined,
      });

      // Копируем категории билетов
      const { data: ticketCategories } = await apiClient.get<{ id: string; name: string; price: number; max_quantity: number }[]>(
        `/tickets/categories/?event_id=${ev.id}`,
      );
      for (const tc of ticketCategories) {
        await apiClient.post('/tickets/categories/', {
          event_id: newEvent.id,
          name: tc.name,
          price: tc.price,
          max_quantity: tc.max_quantity,
        });
      }

      loadEvents(page);
    } catch (err) {
      if (isAxiosError(err)) setError(err.response?.data?.detail || 'Ошибка клонирования');
    }
  };

  const handleDelete = (id: string) => {
    askConfirm('Удалить мероприятие?', async () => {
      try {
        await apiClient.delete(`/events/${id}`);
        loadEvents(page);
      } catch (err) {
        if (isAxiosError(err)) setError(err.response?.data?.detail || 'Ошибка удаления');
      }
    });
  };


  const handleBulkDelete = () => {
    if (selected.size === 0) return;
    askConfirm(`Удалить ${selected.size} мероприятий?`, async () => {
      try {
        await Promise.all([...selected].map((id) => apiClient.delete(`/events/${id}`)));
        setSelected(new Set());
        loadEvents(page);
      } catch {
        setError('Ошибка при удалении');
      }
    });
  };


  const handleBulkAddToWidget = async (widgetId: string) => {
    setShowWidgetMenu(false);
    if (selected.size === 0) return;
    try {
      // Всегда берём актуальные event_ids с сервера, чтобы не затереть изменения
      const { data: freshWidget } = await apiClient.get<WidgetListItem>(`/widgets/config/${widgetId}`);
      const currentIds = new Set(freshWidget.event_ids || []);
      [...selected].forEach((id) => currentIds.add(id));
      const newIds = Array.from(currentIds);
      await apiClient.put(`/widgets/config/${widgetId}`, { event_ids: newIds });
      setWidgets((prev) =>
        prev.map((w) => (w.id === widgetId ? { ...w, event_ids: newIds } : w)),
      );
      setSelected(new Set());
    } catch {
      setError('Ошибка добавления в виджет');
    }
  };

  const handleBulkAddToSite = async (siteId: string) => {
    setShowSiteMenu(false);
    if (selected.size === 0) return;
    try {
      const { data: freshSite } = await apiClient.get<{ event_ids: string[] | null }>(`/pages/config/${siteId}`);
      const currentIds = new Set(freshSite.event_ids || []);
      [...selected].forEach((id) => currentIds.add(id));
      const newIds = Array.from(currentIds);
      await apiClient.put(`/pages/config/${siteId}`, { event_ids: newIds });
      setSites((prev) =>
        prev.map((s) => (s.id === siteId ? { ...s, event_ids: newIds } : s)),
      );
      setSelected(new Set());
    } catch {
      setError('Ошибка добавления на сайт');
    }
  };

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selected.size === events.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(events.map((e) => e.id)));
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

  // Helpers to get widget/site names for an event
  const getEventWidgets = (eventId: string) =>
    widgets.filter((w) => w.event_ids?.includes(eventId));

  const getEventSites = (eventId: string) =>
    sites.filter((s) => s.event_ids?.includes(eventId));

  // Client-side filter by widget/site
  const filteredEvents = events.filter((ev) => {
    if (widgetFilter) {
      const inWidget = getEventWidgets(ev.id).some((w) => w.id === widgetFilter);
      if (!inWidget) return false;
    }
    if (siteFilter) {
      const inSite = getEventSites(ev.id).some((s) => s.id === siteFilter);
      if (!inSite) return false;
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-100">Мероприятия</h1>
        <div className="flex gap-2">
          <button
            onClick={() => setShowImport(!showImport)}
            className={`border px-4 py-2 rounded-lg text-sm ${
              showImport
                ? 'border-primary bg-purple-500/10 text-purple-300'
                : 'border-edge-strong text-gray-300 hover:bg-surface-hover'
            }`}
            title='Импорт событий'
          >
            <span className="flex items-center gap-2">
              <Import className="w-5" /> CSV
            </span>
          </button>
          <button
            onClick={() => navigate('/admin/events/create')}
            className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary-hover disabled:opacity-50 transition-colors"
            title='Создать событие'
          >
            <Plus className="w-4 h-4"/> Создать 
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 text-red-400 text-sm px-4 py-3 rounded-lg">{error}</div>
      )}

      {/* Filters */}
      <div>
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
          <select
            value={widgetFilter}
            onChange={(e) => setWidgetFilter(e.target.value)}
            className="border border-edge-strong rounded-lg px-3 py-2 text-sm w-44 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
          >
            <option value="">Все виджеты</option>
            {widgets.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
          <select
            value={siteFilter}
            onChange={(e) => setSiteFilter(e.target.value)}
            className="border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
          >
            <option value="">Все сайты</option>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>{s.slug ? `${s.slug}.eventlist.ru` : s.name}</option>
            ))}
          </select>
          <input
            type="date"
            placeholder="Начало"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 outline-none"
          />
          <div className='py-2 text-sm'>—</div>
          <input
            type="date"
            placeholder="Конец"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 outline-none"
          />
          <input
            type="number"
            placeholder="Цена от"
            value={priceFrom}
            onChange={(e) => setPriceFrom(e.target.value)}
            className="border border-edge-strong rounded-lg px-3 py-2 text-sm w-24 focus:ring-2 focus:ring-purple-500 outline-none"
          />
          <div className='py-2 text-sm'>—</div>
          <input
            type="number"
            placeholder="Цена до"
            value={priceTo}
            onChange={(e) => setPriceTo(e.target.value)}
            className="border border-edge-strong rounded-lg px-3 py-2 text-sm w-24 focus:ring-2 focus:ring-purple-500 outline-none"
          />
        </div>
      </div>

      {/* Bulk actions */}
      {selected.size > 0 && (
        <div className="flex items-center gap-3 bg-surface px-4 py-3 rounded-lg flex-wrap">
          <span className="text-sm text-gray-400">Выбрано: {selected.size}</span>

          {/* Добавить в виджет */}
          <div className="relative" ref={widgetMenuRef}>
            <button
              onClick={() => setShowWidgetMenu((v) => !v)}
              className="text-sm text-purple-400 hover:underline flex items-center gap-1"
            >
              Добавить в виджет
            </button>
            {showWidgetMenu && (
              <div className="absolute top-full left-0 mt-1 z-50 bg-surface border border-edge rounded-lg shadow-xl min-w-44 py-1">
                {widgets.length === 0 ? (
                  <p className="px-3 py-2 text-sm text-gray-400">Нет виджетов</p>
                ) : (
                  widgets.map((w) => (
                    <button
                      key={w.id}
                      onClick={() => handleBulkAddToWidget(w.id)}
                      className="w-full text-left px-3 py-2 text-sm text-gray-200 hover:bg-surface-hover"
                    >
                      {w.name}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Добавить на сайт */}
          {sites.length > 0 && (
            <div className="relative" ref={siteMenuRef}>
              <button
                onClick={() => setShowSiteMenu((v) => !v)}
                className="text-sm text-green-400 hover:underline flex items-center gap-1"
              >
                Добавить на сайт
              </button>
              {showSiteMenu && (
                <div className="absolute top-full left-0 mt-1 z-50 bg-surface border border-edge rounded-lg shadow-xl min-w-44 py-1">
                  {sites.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => handleBulkAddToSite(s.id)}
                      className="w-full text-left px-3 py-2 text-sm text-gray-200 hover:bg-surface-hover"
                    >
                      {s.slug ? `${s.slug}.eventlist.ru` : s.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <span className="text-gray-600">|</span>
          <button onClick={handleBulkDelete} className="text-sm text-red-400 hover:underline">
            Удалить
          </button>
        </div>
      )}

      {/* Table */}
      <div className="bg-surface rounded-lg border border-edge overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500">Загрузка...</div>
        ) : filteredEvents.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            Нет мероприятий.{' '}
            <button
              onClick={() => navigate('/admin/events/create')}
              className="text-purple-400 hover:underline"
            >
              Создать первое
            </button>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-base border-b border-edge">
              <tr>
                <th className="px-4 py-3 text-left">
                  <input
                    type="checkbox"
                    checked={selected.size === filteredEvents.length && filteredEvents.length > 0}
                    onChange={toggleSelectAll}
                    className="rounded"
                  />
                </th>
                <th
                  className="px-4 py-3 text-left font-medium text-gray-400 cursor-pointer select-none hover:text-gray-200"
                  onClick={() => handleSort('title')}
                >
                  Название<SortArrow field="title" />
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-400">Категория</th>
                <th
                  className="px-4 py-3 text-left font-medium text-gray-400 cursor-pointer select-none hover:text-gray-200"
                  onClick={() => handleSort('date')}
                >
                  Дата<SortArrow field="date" />
                </th>
                <th
                  className="px-4 py-3 text-left font-medium text-gray-400 cursor-pointer select-none hover:text-gray-200"
                  onClick={() => handleSort('city')}
                >
                  Город<SortArrow field="city" />
                </th>
                <th
                  className="px-4 py-3 text-left font-medium text-gray-400 cursor-pointer select-none hover:text-gray-200"
                  onClick={() => handleSort('price')}
                >
                  Цена<SortArrow field="price" />
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-400">Виджет</th>
                <th className="px-4 py-3 text-left font-medium text-gray-400">Сайт</th>
                <th className="px-4 py-3 text-right font-medium text-gray-400">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-edge">
              {filteredEvents.map((ev) => {
                const evWidgets = getEventWidgets(ev.id);
                const evSites = getEventSites(ev.id);
                return (
                  <tr key={ev.id} className="hover:bg-surface-hover">
                    <td className="px-4 py-3">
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
                    <td className="px-4 py-3">
                      {evWidgets.length > 0 ? (
                        <OverflowBadges
                          items={evWidgets.map((w) => ({ key: w.id, label: w.name }))}
                          colorClass="bg-purple-500/15 text-purple-400"
                        />
                      ) : (
                        <span className="text-gray-500 text-xs">Не используется</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {evSites.length > 0 ? (
                        <OverflowBadges
                          items={evSites.map((s) => ({ key: s.id, label: s.slug ? `${s.slug}.eventlist.ru` : s.name }))}
                          colorClass="bg-green-500/15 text-green-400"
                        />
                      ) : (
                        <span className="text-gray-500 text-xs">Не используется</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => navigate(`/admin/events/${ev.id}/edit`)}
                          className="p-2 text-gray-400 hover:text-gray-200 hover:bg-white/5 rounded-lg transition-colors"
                          title="Редактировать"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleClone(ev)}
                          className="p-2 text-gray-400 hover:text-blue-400 hover:bg-blue-500/10 rounded-lg transition-colors"
                          title="Клонировать"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(ev.id)}
                          className="p-2 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                          title="Удалить"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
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

      <ConfirmDialog
        open={confirmOpen}
        title="Подтверждение"
        message={confirmMessage}
        onConfirm={onConfirm}
        onCancel={onCancelConfirm}
      />

      {showImport && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 overflow-y-auto py-10">
          <div className="bg-surface rounded-xl shadow-xl w-full max-w-3xl mx-4 p-6 relative">
            <button
              onClick={() => { setShowImport(false); loadEvents(); }}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-400 text-xl"
            >
              ✕
            </button>
            <ImportPage />
          </div>
        </div>
      )}
    </div>
  );
}
