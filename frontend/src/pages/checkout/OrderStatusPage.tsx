import { useEffect, useState, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle, XCircle, RotateCcw, ArrowLeft } from 'lucide-react';
import { useTicketStore } from '../../stores/ticketStore';
import type { Order, TicketItem } from '../../stores/ticketStore';


export default function OrderStatusPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const returnUrl = sessionStorage.getItem('checkout_return_url');
  const { fetchOrder, fetchOrderTickets, fetchCategories, categories } = useTicketStore();

  const [order, setOrder] = useState<Order | null>(null);
  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const downloadTickets = async (ticketList: TicketItem[]) => {
    for (const ticket of ticketList) {
      if (!ticket.qr_code_url) continue;
      try {
        const resp = await fetch(ticket.qr_code_url);
        const blob = await resp.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ticket-${ticket.qr_data}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } catch {
        // fallback: open in new tab
        window.open(ticket.qr_code_url, '_blank');
      }
    }
  };

  useEffect(() => {
    if (!orderId) return;

    const load = async () => {
      try {
        const o = await fetchOrder(orderId);
        setOrder(o);

        if (o.status === 'paid') {
          const t = await fetchOrderTickets(orderId);
          setTickets(t);
          await fetchCategories(o.event_id);
          if (intervalRef.current) clearInterval(intervalRef.current);
        } else if (o.status === 'cancelled' || o.status === 'refunded') {
          if (intervalRef.current) clearInterval(intervalRef.current);
        }
      } catch {
        setError('Заказ не найден');
        if (intervalRef.current) clearInterval(intervalRef.current);
      } finally {
        setLoading(false);
      }
    };

    load();
    intervalRef.current = setInterval(load, 3000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [orderId, fetchOrder, fetchOrderTickets]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-500">
        <p>{error || 'Заказ не найден'}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-base py-12 px-6">
      <div className="max-w-lg mx-auto">
        <div className="flex items-center mb-6">
          {returnUrl && (
            <a
              href={returnUrl}
              className="flex items-center gap-1.5 text-gray-400 hover:text-gray-100 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="text-sm">Назад на сайт</span>
            </a>
          )}
        </div>

        <h1 className="text-2xl font-bold text-gray-100 mb-6 text-center">
          Статус заказа
        </h1>

        <div className=" p-6 mb-6">
          <div className="text-center mb-4">
            {order.status === 'pending' && (
              <>
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-3" />
                <p className="text-lg font-medium text-yellow-400">Ожидание оплаты...</p>
                <p className="text-sm text-gray-500 mt-1">
                  Страница обновится автоматически
                </p>
              </>
            )}
            {order.status === 'paid' && (
              <>
                <CheckCircle className="w-12 h-12 text-green-400 mx-auto" />
                <p className="text-lg font-medium text-green-400 mt-2">Оплачено!</p>
              </>
            )}
            {order.status === 'cancelled' && (
              <>
                <XCircle className="w-12 h-12 text-red-400 mx-auto" />
                <p className="text-lg font-medium text-red-400 mt-2">Заказ отменён</p>
              </>
            )}
            {order.status === 'refunded' && (
              <>
                <RotateCcw className="w-12 h-12 text-gray-400 mx-auto" />
                <p className="text-lg font-medium text-gray-400 mt-2">Средства возвращены</p>
              </>
            )}
          </div>

          <div className="border-t border-edge pt-4 text-sm space-y-2">
            <div className="flex justify-between">
              <span className="text-gray-500">Заказ</span>
              <span className="text-gray-100 font-mono">#{order.id.slice(0, 8)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Покупатель</span>
              <span className="text-gray-100">{order.customer_name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-100 text-2xl font-medium">Сумма</span>
              <span className="text-gray-100 text-2xl">{order.total_amount} ₽</span>
            </div>
          </div>
        </div>

        {/* Tickets */}
        {tickets.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-gray-100">Ваши билеты</h2>
            {tickets.map((ticket) => {
              const categoryName = categories.find((c) => c.id === ticket.ticket_category_id)?.name;
              return (
              <div
                key={ticket.id}
                className="bg-surface rounded-lg border border-edge p-4 text-center"
              >
                {categoryName && (
                  <p className="text-sm font-medium text-gray-300 mb-3">{categoryName}</p>
                )}
                {ticket.qr_code_url && (
                  <img
                    src={ticket.qr_code_url}
                    alt="QR-код билета"
                    className="w-48 h-48 mx-auto mb-3"
                  />
                )}
                <p className="text-sm font-mono text-gray-400">{ticket.qr_data}</p>
              </div>
            );})}

            <button
              onClick={() => downloadTickets(tickets)}
              className="w-full bg-primary text-white py-2.5 rounded-lg font-medium hover:bg-primary-hover transition-colors"
            >
              Скачать билеты
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
