import React, { useState, useEffect, useCallback, useRef } from 'react';
import { isAxiosError } from 'axios';
import { useTicketStore } from '../../stores/ticketStore';
import { useEventStore } from '../../stores/eventStore';
import type { TicketTableItem, VerifyResult } from '../../stores/ticketStore';
import ConfirmDialog from '../../components/ConfirmDialog';

type Tab = 'orders' | 'verify';

export default function TicketsPage() {
  const { ticketsList, ticketsTotal, ticketsPage, ticketsPerPage, loading, stats, categories, fetchTicketsList, fetchStats, fetchCategories, refundTicket, verifyTicket, deactivateTicket, reactivateTicket } =
    useTicketStore();
  const { events, fetchMyEvents } = useEventStore();

  const [activeTab, setActiveTab] = useState<Tab>('orders');
  const [eventFilter, setEventFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState('');
  const [selectedTicket, setSelectedTicket] = useState<TicketTableItem | null>(null);
  const [ticketActionLoading, setTicketActionLoading] = useState<string | null>(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState('');
  const pendingAction = useRef<(() => void) | null>(null);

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

  // Verify state
  const [qrInput, setQrInput] = useState('');
  const [verifyResult, setVerifyResult] = useState<VerifyResult | null>(null);
  const [verifyLoading, setVerifyLoading] = useState(false);

  const loadTickets = useCallback(
    (pg = 1) => {
      if (!eventFilter) return;
      fetchTicketsList({ event_id: eventFilter, page: pg, per_page: ticketsPerPage });
    },
    [fetchTicketsList, eventFilter, ticketsPerPage],
  );

  useEffect(() => {
    fetchMyEvents({ per_page: 100 });
  }, [fetchMyEvents]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  useEffect(() => {
    if (eventFilter) {
      fetchStats(eventFilter);
      fetchCategories(eventFilter);
    }
  }, [eventFilter, fetchStats, fetchCategories]);

  const totalPages = Math.ceil(ticketsTotal / ticketsPerPage);

  const handleRefund = (ticketId: string) => {
    askConfirm('Вернуть средства за этот билет?', async () => {
      try {
        const updated = await refundTicket(ticketId);
        setSelectedTicket((prev) =>
          prev && prev.id === ticketId
            ? { ...prev, is_used: updated.is_used, used_at: updated.used_at, deactivation_reason: updated.deactivation_reason }
            : prev
        );
        // Перезагружаем список и статистику, чтобы отразить актуальный статус заказа
        loadTickets(ticketsPage);
        if (eventFilter) fetchStats(eventFilter);
      } catch (err) {
        if (isAxiosError(err)) setError(err.response?.data?.detail || 'Ошибка возврата');
      }
    });
  };

  const handleDeactivateTicket = async (ticketId: string) => {
    setTicketActionLoading(ticketId);
    try {
      const updated = await deactivateTicket(ticketId);
      setSelectedTicket((prev) =>
        prev?.id === ticketId
          ? { ...prev, is_used: updated.is_used, used_at: updated.used_at, deactivation_reason: updated.deactivation_reason as TicketTableItem['deactivation_reason'] }
          : prev
      );
    } catch (err) {
      if (isAxiosError(err)) setError(err.response?.data?.detail || 'Ошибка деактивации');
    } finally {
      setTicketActionLoading(null);
    }
  };

  const handleReactivateTicket = async (ticketId: string) => {
    setTicketActionLoading(ticketId);
    try {
      const updated = await reactivateTicket(ticketId);
      setSelectedTicket((prev) =>
        prev?.id === ticketId
          ? { ...prev, is_used: updated.is_used, used_at: updated.used_at, deactivation_reason: updated.deactivation_reason as TicketTableItem['deactivation_reason'] }
          : prev
      );
    } catch (err) {
      if (isAxiosError(err)) setError(err.response?.data?.detail || 'Ошибка активации');
    } finally {
      setTicketActionLoading(null);
    }
  };

  const handleVerify = async () => {
    if (!qrInput.trim()) return;
    setError('');
    setVerifyResult(null);
    setVerifyLoading(true);
    try {
      const res = await verifyTicket(qrInput.trim());
      setVerifyResult(res);
    } catch (err) {
      if (isAxiosError(err)) {
        setError(err.response?.data?.detail || 'Ошибка верификации');
      }
    } finally {
      setVerifyLoading(false);
    }
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const eventsMap = Object.fromEntries(events.map((ev) => [ev.id, ev]));

  const displayTickets = ticketsList.filter((t) => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      if (
        !t.customer_name.toLowerCase().includes(q) &&
        !t.customer_email.toLowerCase().includes(q) &&
        !t.qr_data.toLowerCase().includes(q) &&
        !t.id.toLowerCase().includes(q)
      )
        return false;
    }
    if (categoryFilter && t.ticket_category_id !== categoryFilter) return false;
    if (statusFilter) {
      if (statusFilter === 'active' && t.deactivation_reason !== null) return false;
      if (statusFilter !== 'active' && t.deactivation_reason !== statusFilter) return false;
    }
    return true;
  });

  const getStatusBadge = (t: TicketTableItem) => {
    if (t.deactivation_reason === 'used')
      return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-red-500/15 text-red-400">Использован</span>;
    if (t.deactivation_reason === 'deactivated')
      return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-orange-500/15 text-orange-400">Деактивирован</span>;
    if (t.deactivation_reason === 'refunded')
      return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-500/15 text-gray-400">Возвращён</span>;
    return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-500/15 text-green-400">Активен</span>;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-100">Билеты и заказы</h1>
      </div>

      {/* Tabs */}
      <div className="border-b border-edge">
        <nav className="flex gap-6">
          <button
            onClick={() => setActiveTab('orders')}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'orders'
                ? 'border-primary text-purple-400'
                : 'border-transparent text-gray-500 hover:text-gray-300'
            }`}
          >
            Заказы
          </button>
          <button
            onClick={() => setActiveTab('verify')}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'verify'
                ? 'border-primary text-purple-400'
                : 'border-transparent text-gray-500 hover:text-gray-300'
            }`}
          >
            Проверка билетов
          </button>
        </nav>
      </div>

      {error && (
        <div className="bg-red-500/10 text-red-400 text-sm px-4 py-3 rounded-lg">{error}</div>
      )}

      {activeTab === 'orders' ? (
        <>
          {/* Event selector */}
          <div className="bg-surface rounded-lg border border-edge p-4">
            <div className="flex flex-wrap gap-3">
              <select
                value={eventFilter}
                onChange={(e) => {
                  setEventFilter(e.target.value);
                  setSearchQuery('');
                  setStatusFilter('');
                  setCategoryFilter('');
                }}
                className="border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
              >
                <option value="" disabled>Выберите мероприятие</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Event info card */}
          {eventFilter && eventsMap[eventFilter] && (
            <div className=" p-5">
              <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-gray-100">
                    {eventsMap[eventFilter].title}
                  </h2>
                  <div className="flex flex-wrap gap-3 mt-1 text-sm text-gray-400">
                    {eventsMap[eventFilter].city && (
                      <span>{eventsMap[eventFilter].city}</span>
                    )}
                    {eventsMap[eventFilter].venue_name && (
                      <span>{eventsMap[eventFilter].venue_name}</span>
                    )}
                    <span>{formatDate(eventsMap[eventFilter].start_date)}</span>
                  </div>
                </div>
                {stats && (
                  <div className="flex flex-wrap gap-6">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-gray-100">
                        {stats.sold_tickets}
                        <span className="text-sm font-normal text-gray-500">
                          /{stats.total_tickets}
                        </span>
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5">Продано билетов</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-gray-100">
                        {stats.total_revenue.toLocaleString('ru-RU')} ₽
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5">Доход</p>
                    </div>
                  </div>
                )}
              </div>
              {stats && stats.categories.length > 0 && (
                <div className="mt-4 pt-4 border-t border-edge">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                    По категориям
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {stats.categories.map((c) => (
                      <div
                        key={c.name}
                        className="flex items-center gap-1.5 bg-base rounded-lg px-2.5 py-1 text-sm"
                      >
                        <span className="text-gray-400">{c.name}</span>
                        <span className="text-gray-100 font-medium">{c.sold}/{c.max_quantity}</span>
                      </div>
                      
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

      {/* Orders table */}
      {eventFilter && (
      <>
        {/* Search & filter bar */}
        <div className="bg-surface rounded-lg border border-edge p-4">
          <div className="flex flex-wrap gap-3">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Имя, email или код билета..."
              className="w-56 border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
            >
              <option value="">Все статусы</option>
              <option value="active">Активен</option>
              <option value="used">Использован</option>
              <option value="deactivated">Деактивирован</option>
              <option value="refunded">Возвращён</option>
            </select>
            {categories.length > 0 && (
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
            )}
          </div>
        </div>

        <div className="bg-surface rounded-lg border border-edge overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500">Загрузка...</div>
        ) : displayTickets.length === 0 ? (
          <div className="p-8 text-center text-gray-500">Билеты не найдены</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-base border-b border-edge">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-gray-400">ID билета</th>
                <th className="px-4 py-3 text-left font-medium text-gray-400">ID заказа</th>
                <th className="px-4 py-3 text-left font-medium text-gray-400">Покупатель</th>
                <th className="px-4 py-3 text-left font-medium text-gray-400">Email</th>
                <th className="px-4 py-3 text-left font-medium text-gray-400">Цена</th>
                <th className="px-4 py-3 text-left font-medium text-gray-400">Категория</th>
                <th className="px-4 py-3 text-left font-medium text-gray-400">Статус</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-edge">
              {displayTickets.map((ticket) => (
                <tr
                  key={ticket.id}
                  className="hover:bg-surface-hover cursor-pointer"
                  onClick={() => setSelectedTicket(ticket)}
                >
                  <td className="px-4 py-3 text-gray-400 font-mono text-xs">{ticket.id.slice(0, 8)}</td>
                  <td className="px-4 py-3 text-gray-500 font-mono text-xs">{ticket.order_id.slice(0, 8)}</td>
                  <td className="px-4 py-3 font-medium text-gray-100">{ticket.customer_name}</td>
                  <td className="px-4 py-3 text-gray-400">{ticket.customer_email}</td>
                  <td className="px-4 py-3 text-gray-100">{ticket.category_price != null ? ticket.category_price.toLocaleString('ru-RU') + ' ₽' : '—'}</td>
                  <td className="px-4 py-3 text-gray-300">{ticket.category_name || <span className="text-gray-500">—</span>}</td>
                  <td className="px-4 py-3">{getStatusBadge(ticket)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            disabled={ticketsPage <= 1}
            onClick={() => loadTickets(ticketsPage - 1)}
            className="px-3 py-1.5 text-sm border border-edge-strong rounded-lg disabled:opacity-40 hover:bg-surface-hover"
          >
            ←
          </button>
          <span className="text-sm text-gray-400">
            {ticketsPage} / {totalPages}
          </span>
          <button
            disabled={ticketsPage >= totalPages}
            onClick={() => loadTickets(ticketsPage + 1)}
            className="px-3 py-1.5 text-sm border border-edge-strong rounded-lg disabled:opacity-40 hover:bg-surface-hover"
          >
            →
          </button>
        </div>
      )}
      </>
      )}
        </>
      ) : (
        <>
          {/* Verify tab */}
          <div className="max-w-lg mx-auto space-y-6">
            <div className="bg-surface rounded-lg border border-edge p-6">
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Введите код билета (QR)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleVerify()}
                  placeholder="EVL-xxxxxxxx-0-xxxxxxxx"
                  className="flex-1 border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
                />
                <button
                  onClick={handleVerify}
                  disabled={verifyLoading}
                  className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary-hover disabled:opacity-50"
                >
                  {verifyLoading ? 'Проверка...' : 'Проверить'}
                </button>
              </div>
            </div>

            {verifyResult && (
              <div
                className={`rounded-lg border p-6 ${
                  verifyResult.valid
                    ? 'bg-green-500/10 border-green-500/20'
                    : 'bg-red-500/10 border-red-500/20'
                }`}
              >
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-3xl">{verifyResult.valid ? '✅' : '❌'}</span>
                  <div>
                    <p className={`text-lg font-semibold ${verifyResult.valid ? 'text-green-400' : 'text-red-400'}`}>
                      {verifyResult.message}
                    </p>
                    {verifyResult.category_name && (
                      <p className="text-sm text-gray-400">Категория: {verifyResult.category_name}</p>
                    )}
                  </div>
                </div>
                {verifyResult.ticket && (
                  <div className="mt-3 pt-3 border-t border-edge text-sm text-gray-400 space-y-1">
                    <p>Код: {verifyResult.ticket.qr_data}</p>
                    <p>ID билета: {verifyResult.ticket.id}</p>
                    {verifyResult.ticket.is_used && verifyResult.ticket.used_at && (
                      <p>
                        Использован:{' '}
                        {new Date(verifyResult.ticket.used_at).toLocaleString('ru-RU')}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {/* Ticket detail modal */}
      {selectedTicket && (() => {
        const reason = selectedTicket.deactivation_reason;
        const date = selectedTicket.used_at ? new Date(selectedTicket.used_at).toLocaleString('ru-RU') : '';
        const eventPassed = eventsMap[eventFilter]?.start_date ? new Date(eventsMap[eventFilter].start_date) < new Date() : false;
        const canDeactivate = !reason && !eventPassed;
        const canReactivate = reason === 'deactivated' && !eventPassed;

        let statusNode: React.ReactNode;
        if (reason === 'used') {
          statusNode = <span className="text-red-400">Использован{date ? ` — ${date}` : ''}</span>;
        } else if (reason === 'deactivated') {
          statusNode = <span className="text-orange-400">Деактивирован{date ? ` — ${date}` : ''}</span>;
        } else if (reason === 'refunded') {
          statusNode = <span className="text-gray-400">Возврат средств{date ? ` — ${date}` : ''}</span>;
        } else {
          statusNode = <span className="text-green-400">Активен</span>;
        }

        return (
          <div
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
            onClick={() => setSelectedTicket(null)}
          >
            <div
              className="bg-surface rounded-lg p-6 max-w-lg w-full max-h-[85vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h3 className="text-lg font-semibold">Билет</h3>
                  <p className="text-xs font-mono text-gray-400 mt-0.5">{selectedTicket.id}</p>
                </div>
                <button
                  onClick={() => setSelectedTicket(null)}
                  className="text-gray-400 hover:text-gray-200 text-xl leading-none"
                >
                  ×
                </button>
              </div>

              {/* QR */}
              {selectedTicket.qr_code_url && (
                <div className="flex justify-center mb-4">
                  <img src={selectedTicket.qr_code_url} alt="QR" className="w-36 h-36 rounded" />
                </div>
              )}

              {/* Status */}
              <div className="text-center mb-5 text-sm">{statusNode}</div>

              {/* Info grid */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-base rounded-lg p-3 col-span-2">
                  <p className="text-xs text-gray-500 mb-1">Мероприятие</p>
                  <p className="text-sm text-gray-100">{eventsMap[eventFilter]?.title || '—'}</p>
                </div>
                <div className="bg-base rounded-lg p-3 col-span-2">
                  <p className="text-xs text-gray-500 mb-1">Код билета</p>
                  <p className="text-sm font-mono text-gray-100 break-all">{selectedTicket.qr_data}</p>
                </div>
                <div className="bg-base rounded-lg p-3">
                  <p className="text-xs text-gray-500 mb-1">Покупатель</p>
                  <p className="text-sm text-gray-100">{selectedTicket.customer_name}</p>
                </div>
                <div className="bg-base rounded-lg p-3">
                  <p className="text-xs text-gray-500 mb-1">Email</p>
                  <p className="text-sm text-gray-100 break-all">{selectedTicket.customer_email}</p>
                </div>
                <div className="bg-base rounded-lg p-3">
                  <p className="text-xs text-gray-500 mb-1">Категория</p>
                  <p className="text-sm text-gray-100">{selectedTicket.category_name || '—'}</p>
                </div>
                <div className="bg-base rounded-lg p-3">
                  <p className="text-xs text-gray-500 mb-1">Цена</p>
                  <p className="text-sm text-gray-100">{selectedTicket.category_price != null ? selectedTicket.category_price.toLocaleString('ru-RU') + ' ₽' : '—'}</p>
                </div>
                <div className="bg-base rounded-lg p-3">
                  <p className="text-xs text-gray-500 mb-1">Дата мероприятия</p>
                  <p className="text-sm text-gray-100">{eventsMap[eventFilter]?.start_date ? new Date(eventsMap[eventFilter].start_date).toLocaleString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}</p>
                </div>
                <div className="bg-base rounded-lg p-3">
                  <p className="text-xs text-gray-500 mb-1">Дата заказа</p>
                  <p className="text-sm text-gray-100">{new Date(selectedTicket.order_created_at).toLocaleString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
                </div>
                <div className="bg-base rounded-lg p-3 col-span-2">
                  <p className="text-xs text-gray-500 mb-1">ID платежа</p>
                  <p className="text-xs font-mono text-gray-400 break-all">{selectedTicket.payment_id || '—'}</p>
                </div>
                <div className="bg-base rounded-lg p-3 col-span-2">
                  <p className="text-xs text-gray-500 mb-1">ID заказа</p>
                  <p className="text-xs font-mono text-gray-400 break-all">{selectedTicket.order_id}</p>
                </div>
              </div>

              {/* Actions */}
              <div className="mt-5 pt-4 border-t border-edge flex gap-2 justify-end flex-wrap">
                {canDeactivate && (
                  <button
                    disabled={ticketActionLoading === selectedTicket.id}
                    onClick={() => handleDeactivateTicket(selectedTicket.id)}
                    className="text-sm text-red-400 hover:text-red-300 border border-red-400/30 rounded-lg px-4 py-2 disabled:opacity-50"
                  >
                    {ticketActionLoading === selectedTicket.id ? '...' : 'Деактивировать'}
                  </button>
                )}
                {canReactivate && (
                  <button
                    disabled={ticketActionLoading === selectedTicket.id}
                    onClick={() => handleReactivateTicket(selectedTicket.id)}
                    className="text-sm text-green-400 hover:text-green-300 border border-green-400/30 rounded-lg px-4 py-2 disabled:opacity-50"
                  >
                    {ticketActionLoading === selectedTicket.id ? '...' : 'Активировать'}
                  </button>
                )}
                {selectedTicket.order_status === 'paid' && !selectedTicket.deactivation_reason && (
                  <button
                    onClick={() => handleRefund(selectedTicket.id)}
                    className="text-sm text-red-400 hover:text-red-300 border border-red-400/30 rounded-lg px-4 py-2"
                  >
                    Оформить возврат
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      <ConfirmDialog
        open={confirmOpen}
        title="Подтверждение"
        message={confirmMessage}
        onConfirm={onConfirm}
        onCancel={onCancelConfirm}
      />

    </div>
  );
}
