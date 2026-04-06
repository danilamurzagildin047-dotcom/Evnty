import { useState, useEffect } from 'react';
import { useTicketStore } from '../../../stores/ticketStore';

interface TicketSectionProps {
  data: Record<string, unknown>;
  primaryColor: string;
  eventId?: string;
  previewMode?: boolean;
}

export default function TicketSection({ data, primaryColor, eventId, previewMode }: TicketSectionProps) {
  const title = (data.title as string) || 'Билеты';
  const resolvedEventId = eventId || (data.event_id as string) || '';

  const { categories, fetchCategories, createOrder } = useTicketStore();
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (resolvedEventId) {
      fetchCategories(resolvedEventId);
    }
  }, [resolvedEventId, fetchCategories]);

  const activeCategories = categories.filter((c) => c.is_active);

  const updateQuantity = (catId: string, delta: number) => {
    setQuantities((prev) => {
      const current = prev[catId] || 0;
      const next = Math.max(0, Math.min(10, current + delta));
      return { ...prev, [catId]: next };
    });
  };

  const totalAmount = activeCategories.reduce(
    (sum, cat) => sum + cat.price * (quantities[cat.id] || 0),
    0,
  );

  const selectedItems = activeCategories
    .filter((cat) => (quantities[cat.id] || 0) > 0)
    .map((cat) => ({
      ticket_category_id: cat.id,
      quantity: quantities[cat.id],
    }));

  const handleSubmit = async () => {
    if (!email.trim() || !name.trim()) {
      setError('Заполните email и имя');
      return;
    }
    if (selectedItems.length === 0) {
      setError('Выберите хотя бы один билет');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const result = await createOrder({
        event_id: resolvedEventId,
        customer_email: email.trim(),
        customer_name: name.trim(),
        customer_phone: phone.trim() || undefined,
        items: selectedItems,
      });
      window.location.href = result.confirmation_url;
    } catch {
      setError('Ошибка при создании заказа');
      setLoading(false);
    }
  };

  if (activeCategories.length === 0) return null;

  return (
    <section className="py-16 px-6 bg-base">
      <div className="max-w-2xl mx-auto">
        <h2 className="text-3xl font-bold text-center mb-8">{title}</h2>

        {/* Categories */}
        <div className="space-y-3 mb-8">
          {activeCategories.map((cat) => {
            const available = cat.max_quantity - cat.sold_count;
            const qty = quantities[cat.id] || 0;

            return (
              <div
                key={cat.id}
                className="bg-surface rounded-lg border border-edge p-4 flex items-center justify-between"
              >
                <div>
                  <p className="font-medium text-gray-100">{cat.name}</p>
                  <p className="text-sm text-gray-500">
                    {cat.price} ₽ · осталось {available}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => updateQuantity(cat.id, -1)}
                    disabled={qty === 0 || previewMode}
                    className="w-8 h-8 rounded-full border border-edge-strong flex items-center justify-center text-gray-400 hover:bg-muted disabled:opacity-30"
                  >
                    −
                  </button>
                  <span className="w-8 text-center font-medium">{qty}</span>
                  <button
                    onClick={() => updateQuantity(cat.id, 1)}
                    disabled={qty >= available || qty >= 10 || previewMode}
                    className="w-8 h-8 rounded-full border border-edge-strong flex items-center justify-center text-gray-400 hover:bg-muted disabled:opacity-30"
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Total */}
        {totalAmount > 0 && (
          <div className="text-right mb-6">
            <span className="text-lg font-semibold text-gray-100">
              Итого: {totalAmount.toLocaleString('ru-RU')} ₽
            </span>
          </div>
        )}

        {/* Customer form */}
        {selectedItems.length > 0 && (
          <div className="bg-surface rounded-lg border border-edge p-6 space-y-4">
            <h3 className="font-medium text-gray-100">Данные покупателя</h3>
            <input
              type="email"
              placeholder="Email *"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
            />
            <input
              type="text"
              placeholder="Имя *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
            />
            <input
              type="tel"
              placeholder="Телефон"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
            />

            {error && (
              <div className="text-red-400 text-sm">{error}</div>
            )}

            <button
              onClick={handleSubmit}
              disabled={loading || !!previewMode}
              className="w-full py-3 rounded-lg text-white font-medium text-sm transition-colors disabled:opacity-50"
              style={{ backgroundColor: primaryColor }}
            >
              {loading ? 'Перенаправление...' : `Оплатить ${totalAmount.toLocaleString('ru-RU')} ₽`}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
