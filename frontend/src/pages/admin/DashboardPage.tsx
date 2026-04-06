import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  Tag,
  Upload,
  LayoutGrid,
  Globe,
  Ticket,
  CircleCheckBig,
  BadgeDollarSign,
  ArrowRight,
} from 'lucide-react';
import apiClient from '../../api/client';

// ─── Интерфейсы ──────────────────────────────────────────────────────────────

interface EventItem {
  id: string;
  title: string;
  city: string | null;
  start_date: string | null;
  price_min: number | null;
}

interface WidgetItem {
  id: string;
  name: string;
  event_ids: string[];
  created_at: string;
}

interface SiteItem {
  id: string;
  name: string;
  slug: string | null;
  is_published: boolean;
  event_ids?: string[];
  created_at: string;
}

interface SitesSummaryStats {
  total_sites: number;
  published_sites: number;
  total_views: number;
}

interface TicketTableItem {
  id: string;
  order_id: string;
  customer_name: string;
  customer_email: string;
  category_name: string | null;
  category_price: number | null;
  order_status: string;
  deactivation_reason: string | null;
  is_used: boolean;
  created_at: string;
}

interface TicketDashboardStats {
  total_sold: number;
  total_refunded: number;
  revenue: number;
}

interface ImportItem {
  id: string;
  filename: string;
  total: number;
  success: number;
  errors_count: number;
  status: string;
  created_at: string;
}

interface DashboardData {
  totalEvents: number;
  recentEvents: EventItem[];
  totalCategories: number;
  widgets: WidgetItem[];
  sitesSummary: SitesSummaryStats;
  sites: SiteItem[];
  ticketStats: TicketDashboardStats;
  recentTickets: TicketTableItem[];
  totalImports: number;
  recentImports: ImportItem[];
}

const EMPTY: DashboardData = {
  totalEvents: 0,
  recentEvents: [],
  totalCategories: 0,
  widgets: [],
  sitesSummary: { total_sites: 0, published_sites: 0, total_views: 0 },
  sites: [],
  ticketStats: { total_sold: 0, total_refunded: 0, revenue: 0 },
  recentTickets: [],
  totalImports: 0,
  recentImports: [],
};

// ─── Компонент ───────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData>(EMPTY);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [eventsRes, categoriesRes, widgetsRes, sitesRes, summaryRes, ticketStatsRes, recentTicketsRes, importsRes] =
          await Promise.all([
            apiClient.get('/events/my?page=1&per_page=5'),
            apiClient.get('/events/categories/'),
            apiClient.get('/widgets/config/'),
            apiClient.get('/pages/config/'),
            apiClient.get('/pages/config/stats/summary'),
            apiClient.get('/tickets/tickets/summary').catch(() => ({ data: { total_sold: 0, total_refunded: 0, revenue: 0 } })),
            apiClient.get('/tickets/tickets/?page=1&per_page=5').catch(() => ({ data: { items: [] } })),
            apiClient.get('/import/history?page=1&per_page=5'),
          ]);

        setData({
          totalEvents: eventsRes.data.total ?? 0,
          recentEvents: eventsRes.data.items ?? [],
          totalCategories: (categoriesRes.data as unknown[]).length,
          widgets: widgetsRes.data as WidgetItem[],
          sitesSummary: summaryRes.data,
          sites: sitesRes.data as SiteItem[],
          ticketStats: ticketStatsRes.data as TicketDashboardStats,
          recentTickets: recentTicketsRes.data.items ?? [],
          totalImports: importsRes.data.total ?? 0,
          recentImports: importsRes.data.items ?? [],
        });
      } catch {
        /* оставляем EMPTY */
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  const { sitesSummary, widgets, sites, ticketStats, recentTickets } = data;
  const totalEventsInWidgets = [...new Set(widgets.flatMap(w => w.event_ids))].length;

  const ticketStatusColor = (t: TicketTableItem): string => {
    if (t.deactivation_reason === 'refunded') return 'text-orange-400';
    if (t.deactivation_reason) return 'text-red-400';
    if (t.is_used) return 'text-gray-400';
    if (t.order_status === 'paid') return 'text-green-400';
    return 'text-gray-400';
  };
  const ticketStatusLabel = (t: TicketTableItem): string => {
    if (t.deactivation_reason === 'refunded') return 'Возврат';
    if (t.deactivation_reason === 'deactivated') return 'Деактивирован';
    if (t.is_used) return 'Использован';
    if (t.order_status === 'paid') return 'Активен';
    return t.order_status ?? '—';
  };
  const importStatusColor: Record<string, string> = {
    completed: 'text-green-400',
    partial: 'text-yellow-400',
    failed: 'text-red-400',
  };

  return (
    <div className="space-y-10">
      {/* Заголовок */}
      <div>
        <h1 className="text-2xl font-bold text-gray-100">Дашборд</h1>
        <p className="text-gray-500 mt-1">Обзор вашей платформы</p>
      </div>

      {/* ── Быстрые действия ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <QuickAction
          to="/admin/events/create"
          icon={<CalendarDays size={20} />}
          title="Создать мероприятие"
          description="Добавьте новое мероприятие на платформу"
          color="blue"
        />
        <QuickAction
          to="/admin/widgets"
          icon={<LayoutGrid size={20} />}
          title="Создать виджет"
          description="Настройте виджет для встраивания на сайт"
          color="indigo"
        />
        <QuickAction
          to="/admin/sites"
          icon={<Globe size={20} />}
          title="Создать сайт"
          description="Опубликуйте лендинг для вашего мероприятия"
          color="green"
        />
      </div>

      {/* ── Мероприятия ─────────────────────────────────────────────────── */}
      <section>
        <SectionHeader title="Мероприятия" to="/admin/events" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
          <StatCard icon={<CalendarDays size={18} />} title="Всего мероприятий" value={String(data.totalEvents)} color="blue" />
          <StatCard icon={<Tag size={18} />} title="Категорий" value={String(data.totalCategories)} color="purple" />
          <StatCard icon={<Upload size={18} />} title="Импортов CSV" value={String(data.totalImports)} color="teal" />
        </div>
        {data.recentEvents.length > 0 && (
          <div className="bg-surface rounded-lg border border-edge overflow-hidden">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 pt-3 pb-2">
              Последние мероприятия
            </p>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-edge text-gray-500 text-xs">
                  <th className="text-left px-4 py-2 font-medium">Название</th>
                  <th className="text-left px-4 py-2 font-medium">Город</th>
                  <th className="text-left px-4 py-2 font-medium">Дата</th>
                  <th className="text-right px-4 py-2 font-medium">Цена от</th>
                </tr>
              </thead>
              <tbody>
                {data.recentEvents.map(ev => (
                  <tr key={ev.id} className="border-b border-edge/50 last:border-0 hover:bg-white/5 transition-colors">
                    <td className="px-4 py-2.5 text-gray-100 font-medium truncate max-w-50">{ev.title}</td>
                    <td className="px-4 py-2.5 text-gray-400">{ev.city ?? '—'}</td>
                    <td className="px-4 py-2.5 text-gray-400">
                      {ev.start_date
                        ? new Date(ev.start_date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })
                        : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right text-gray-300">
                      {ev.price_min != null ? `${ev.price_min.toLocaleString('ru-RU')} ₽` : 'Бесплатно'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data.recentImports.length > 0 && (
          <div className="bg-surface rounded-lg border border-edge overflow-hidden mt-4">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 pt-3 pb-2">
              Последние импорты
            </p>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-edge text-gray-500 text-xs">
                  <th className="text-left px-4 py-2 font-medium">Файл</th>
                  <th className="text-right px-4 py-2 font-medium">Всего</th>
                  <th className="text-right px-4 py-2 font-medium">Успешно</th>
                  <th className="text-right px-4 py-2 font-medium">Ошибок</th>
                  <th className="text-right px-4 py-2 font-medium">Статус</th>
                </tr>
              </thead>
              <tbody>
                {data.recentImports.map(imp => (
                  <tr key={imp.id} className="border-b border-edge/50 last:border-0 hover:bg-white/5 transition-colors">
                    <td className="px-4 py-2.5 text-gray-300 truncate max-w-45">{imp.filename}</td>
                    <td className="px-4 py-2.5 text-right text-gray-400">{imp.total}</td>
                    <td className="px-4 py-2.5 text-right text-green-400">{imp.success}</td>
                    <td className="px-4 py-2.5 text-right text-red-400">{imp.errors_count}</td>
                    <td className={`px-4 py-2.5 text-right text-xs font-medium ${importStatusColor[imp.status] ?? 'text-gray-400'}`}>
                      {imp.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ── Виджеты ─────────────────────────────────────────────────────── */}
      <section>
        <SectionHeader title="Виджеты" to="/admin/widgets" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <StatCard icon={<LayoutGrid size={18} />} title="Всего виджетов" value={String(widgets.length)} color="indigo" />
          <StatCard icon={<CalendarDays size={18} />} title="Мероприятий подключено" value={String(totalEventsInWidgets)} color="blue" sub="уникальных" />
        </div>
        {widgets.length > 0 && (
          <div className="bg-surface rounded-lg border border-edge overflow-hidden">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 pt-3 pb-2">
              Список виджетов
            </p>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-edge text-gray-500 text-xs">
                  <th className="text-left px-4 py-2 font-medium">Название</th>
                  <th className="text-right px-4 py-2 font-medium">Мероприятий</th>
                  <th className="text-right px-4 py-2 font-medium">Создан</th>
                </tr>
              </thead>
              <tbody>
                {widgets.map(w => (
                  <tr key={w.id} className="border-b border-edge/50 last:border-0 hover:bg-white/5 transition-colors">
                    <td className="px-4 py-2.5 text-gray-100 font-medium">{w.name}</td>
                    <td className="px-4 py-2.5 text-right text-gray-300">{w.event_ids.length}</td>
                    <td className="px-4 py-2.5 text-right text-gray-400">
                      {new Date(w.created_at).toLocaleDateString('ru-RU')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ── Сайты ───────────────────────────────────────────────────────── */}
      <section>
        <SectionHeader title="Сайты" to="/admin/sites" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <StatCard icon={<Globe size={18} />} title="Всего сайтов" value={String(sitesSummary.total_sites)} color="green" />
          <StatCard
            icon={<Globe size={18} />}
            title="Опубликовано"
            value={String(sitesSummary.published_sites)}
            color="green"
            sub={`из ${sitesSummary.total_sites}`}
          />
        </div>
        {sites.length > 0 && (
          <div className="bg-surface rounded-lg border border-edge overflow-hidden">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 pt-3 pb-2">
              Список сайтов
            </p>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-edge text-gray-500 text-xs">
                  <th className="text-left px-4 py-2 font-medium">Название</th>
                  <th className="text-left px-4 py-2 font-medium">Slug</th>
                  <th className="text-right px-4 py-2 font-medium">Статус</th>
                  <th className="text-right px-4 py-2 font-medium">Создан</th>
                </tr>
              </thead>
              <tbody>
                {sites.map(s => (
                  <tr key={s.id} className="border-b border-edge/50 last:border-0 hover:bg-white/5 transition-colors">
                    <td className="px-4 py-2.5 text-gray-100 font-medium truncate max-w-50">{s.name}</td>
                    <td className="px-4 py-2.5 text-gray-400 font-mono text-xs">{s.slug ?? '—'}</td>
                    <td className={`px-4 py-2.5 text-right text-xs font-medium ${s.is_published ? 'text-green-400' : 'text-gray-500'}`}>
                      {s.is_published ? 'Опубликован' : 'Черновик'}
                    </td>
                    <td className="px-4 py-2.5 text-right text-gray-400">
                      {new Date(s.created_at).toLocaleDateString('ru-RU')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ── Билеты ──────────────────────────────────────────────────────── */}
      <section>
        <SectionHeader title="Билеты" to="/admin/tickets" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
          <StatCard icon={<Ticket size={18} />} title="Продано билетов" value={String(ticketStats.total_sold)} color="orange" />
          <StatCard icon={<CircleCheckBig size={18} />} title="Возвращено" value={String(ticketStats.total_refunded)} color="red" sub={`из ${ticketStats.total_sold}`} />
          <StatCard icon={<BadgeDollarSign size={18} />} title="Выручка" value={`${ticketStats.revenue.toLocaleString('ru-RU')} ₽`} color="yellow" />
        </div>
        {recentTickets.length > 0 && (
          <div className="bg-surface rounded-lg border border-edge overflow-hidden">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 pt-3 pb-2">
              Последние билеты
            </p>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-edge text-gray-500 text-xs">
                  <th className="text-left px-4 py-2 font-medium">Покупатель</th>
                  <th className="text-left px-4 py-2 font-medium">Email</th>
                  <th className="text-left px-4 py-2 font-medium">Категория</th>
                  <th className="text-right px-4 py-2 font-medium">Цена</th>
                  <th className="text-right px-4 py-2 font-medium">Статус</th>
                  <th className="text-right px-4 py-2 font-medium">Дата</th>
                </tr>
              </thead>
              <tbody>
                {recentTickets.map(t => (
                  <tr key={t.id} className="border-b border-edge/50 last:border-0 hover:bg-white/5 transition-colors">
                    <td className="px-4 py-2.5 text-gray-100 font-medium truncate max-w-35">{t.customer_name}</td>
                    <td className="px-4 py-2.5 text-gray-400 truncate max-w-40">{t.customer_email}</td>
                    <td className="px-4 py-2.5 text-gray-400 truncate max-w-35">{t.category_name ?? '—'}</td>
                    <td className="px-4 py-2.5 text-right text-gray-300">
                      {t.category_price != null ? `${t.category_price.toLocaleString('ru-RU')} ₽` : '—'}
                    </td>
                    <td className={`px-4 py-2.5 text-right text-xs font-medium ${ticketStatusColor(t)}`}>
                      {ticketStatusLabel(t)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-gray-400">
                      {new Date(t.created_at).toLocaleDateString('ru-RU')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

// ─── Вспомогательные компоненты ──────────────────────────────────────────────

function SectionHeader({ title, to }: { title: string; to: string }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <h2 className="text-lg font-semibold text-gray-100">{title}</h2>
      <Link to={to} className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-300 transition-colors">
        Перейти <ArrowRight size={12} />
      </Link>
    </div>
  );
}

const colorMap: Record<string, string> = {
  blue: 'bg-blue-500/15 text-blue-400',
  purple: 'bg-purple-500/15 text-purple-400',
  teal: 'bg-teal-500/15 text-teal-400',
  green: 'bg-green-500/15 text-green-400',
  indigo: 'bg-indigo-500/15 text-indigo-400',
  orange: 'bg-orange-500/15 text-orange-400',
  yellow: 'bg-yellow-500/15 text-yellow-400',
  red: 'bg-red-500/15 text-red-400',
};

function StatCard({
  icon,
  title,
  value,
  sub,
  color = 'blue',
}: {
  icon: React.ReactNode;
  title: string;
  value: string;
  sub?: string;
  color?: string;
}) {
  return (
    <div className="bg-surface rounded-lg border border-edge p-5 flex items-start gap-4">
      <div className={`p-2 rounded-lg shrink-0 ${colorMap[color] ?? colorMap.blue}`}>{icon}</div>
      <div className="min-w-0">
        <p className="text-xs text-gray-500 mb-0.5 truncate">{title}</p>
        <p className="text-2xl font-bold text-gray-100 leading-tight">{value}</p>
        {sub && <p className="text-xs text-gray-600 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

function QuickAction({
  to,
  icon,
  title,
  description,
  color = 'blue',
}: {
  to: string;
  icon: React.ReactNode;
  title: string;
  description: string;
  color?: string;
}) {
  return (
    <Link
      to={to}
      className="bg-surface rounded-lg border border-edge p-5 flex items-start gap-4 hover:border-gray-600 hover:bg-white/5 transition-all group"
    >
      <div className={`p-2.5 rounded-lg shrink-0 ${colorMap[color] ?? colorMap.blue}`}>{icon}</div>
      <div className="min-w-0">
        <p className="font-semibold text-gray-100 group-hover:text-white transition-colors">{title}</p>
        <p className="text-xs text-gray-500 mt-0.5 leading-snug">{description}</p>
      </div>
      <ArrowRight size={14} className="shrink-0 text-gray-600 group-hover:text-gray-400 transition-colors mt-1 ml-auto" />
    </Link>
  );
}
