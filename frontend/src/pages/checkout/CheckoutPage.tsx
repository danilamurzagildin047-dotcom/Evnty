import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import apiClient from '../../api/client';
import { useTicketStore } from '../../stores/ticketStore';
import { useYandexMap } from '../../components/map/useYandexMap';
import type { EventItem } from '../../stores/eventStore';

export default function CheckoutPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();

  const { categories, fetchCategories, createOrder } = useTicketStore();

  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!eventId) return;
    Promise.all([
      apiClient.get<EventItem>(`/events/${eventId}`),
      fetchCategories(eventId),
    ])
      .then(([res]) => setEvent(res.data))
      .catch(() => setError('Мероприятие не найдено'))
      .finally(() => setLoading(false));
  }, [eventId, fetchCategories]);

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
      setFormError('Заполните email и имя');
      return;
    }
    if (selectedItems.length === 0) {
      setFormError('Выберите хотя бы один билет');
      return;
    }
    if (!eventId) return;

    setFormError('');
    setSubmitting(true);
    try {
      const result = await createOrder({
        event_id: eventId,
        customer_email: email.trim(),
        customer_name: name.trim(),
        customer_phone: phone.trim() || undefined,
        items: selectedItems,
      });
      window.location.href = result.confirmation_url;
    } catch {
      setFormError('Ошибка при создании заказа');
      setSubmitting(false);
    }
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const formatPrice = () => {
    if (event == null) return '';
    if (event.price_min == null && event.price_max == null) return 'Бесплатно';
    if (event.price_min != null && event.price_max != null && event.price_min !== event.price_max)
      return `${event.price_min} – ${event.price_max} ₽`;
    return `${event.price_min ?? event.price_max} ₽`;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-500">
        <p>{error || 'Мероприятие не найдено'}</p>
      </div>
    );
  }

  const isFree = activeCategories.length === 0;

  return (
    <div className="min-h-screen bg-base">
      {/* Hero image */}
      {event.image_url && (
        <div className="w-full h-64 md:h-80 overflow-hidden">
          <img src={event.image_url} alt={event.title} className="w-full h-full object-cover" />
        </div>
      )}

      <div className="max-w-4xl mx-auto px-6 py-8 space-y-8">
        <button
          onClick={() => navigate(-1)}
          className="text-gray-400 hover:text-gray-100 text-sm font-medium"
        >
          ← Назад
        </button>

        {/* Title & meta */}
        <div>
          <div className="flex items-start gap-3 mb-3">
            <h1 className="text-3xl font-bold text-gray-100">{event.title}</h1>
            {event.category && (
              <span
                className="inline-flex items-center px-3 py-1 rounded-full font-medium text-white mt-1"
                style={{  }}
              >
                {event.category.name}
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-4 text-sm text-gray-400">
            <span className="flex items-center gap-1">
              {formatDate(event.start_date)}
              {event.end_date && ` — ${formatDate(event.end_date)}`}
            </span>
            {event.address && (
              <span className="flex items-center gap-1">
                {event.address}{event.city && `, ${event.city}`}
              </span>
            )}
          </div>
        </div>

        {/* Description */}
        {event.description && (
          <div className="">
            <h2 className="text-lg font-semibold text-gray-200 mb-3">Описание</h2>
            <p className="text-gray-300 whitespace-pre-line">{event.description}</p>
          </div>
        )}

        {/* Map */}
        {event.latitude != null && event.longitude != null && (
          <div className="">
            <EventMiniMap lat={event.latitude} lon={event.longitude} />
            {event.address && (
              <p className="text-sm text-gray-500 mt-2">
                {event.address}{event.city && `, ${event.city}`}
              </p>
            )}
          </div>
        )}

        {/* Ticket selection */}
        <div>
          <h2 className="text-lg font-semibold text-gray-100 mb-4">Купить билеты</h2>

          {isFree ? (
            <p className="text-gray-400">Мероприятие бесплатное</p>
          ) : (
            <>
              <div className="space-y-3">
                {activeCategories.map((cat) => {
                  const available = cat.max_quantity - cat.sold_count;
                  const qty = quantities[cat.id] || 0;

                  return (
                    <div
                      key={cat.id}
                      className="flex items-center justify-between py-3 border-b border-edge last:border-b-0"
                    >
                      <div>
                        <p className="font-medium text-gray-100">{cat.name}</p>
                        <p className="text-sm text-gray-500">
                          {cat.price.toLocaleString('ru-RU')} ₽
                          {available <= 10 && (
                            <span className="ml-2 text-yellow-500">· осталось {available}</span>
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => updateQuantity(cat.id, -1)}
                          disabled={qty === 0}
                          className="w-8 h-8 rounded-full border border-edge-strong flex items-center justify-center text-gray-400 hover:bg-muted disabled:opacity-30 transition-colors"
                        >
                          −
                        </button>
                        <span className="w-6 text-center font-medium text-gray-100 tabular-nums">{qty}</span>
                        <button
                          onClick={() => updateQuantity(cat.id, 1)}
                          disabled={qty >= available || qty >= 10}
                          className="w-8 h-8 rounded-full border border-edge-strong flex items-center justify-center text-gray-400 hover:bg-muted disabled:opacity-30 transition-colors"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {totalAmount > 0 && (
                <div className="flex justify-between items-center mt-4 pt-4 border-t border-edge">
                  <span className="text-gray-400">Итого</span>
                  <span className="text-lg font-bold text-gray-100">
                    {totalAmount.toLocaleString('ru-RU')} ₽
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Customer form */}
        {selectedItems.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-gray-100">Данные покупателя</h2>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Email *</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                className="w-full border border-edge-strong rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Имя *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ваше имя"
                className="w-full border border-edge-strong rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Телефон</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+7 (999) 123-45-67"
                className="w-full border border-edge-strong rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
              />
            </div>

            {formError && <p className="text-red-400 text-sm">{formError}</p>}

            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="w-full bg-primary text-white py-3 rounded-lg font-medium text-sm hover:bg-primary-hover disabled:opacity-50 transition-colors"
            >
              {submitting
                ? 'Перенаправление на оплату...'
                : `Оплатить ${totalAmount.toLocaleString('ru-RU')} ₽`}
            </button>

            <p className="text-xs text-gray-500 text-center">
              После оплаты билеты будут отправлены на указанный email
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function EventMiniMap({ lat, lon }: { lat: number; lon: number }) {
  const { containerRef, mapRef, ready } = useYandexMap({ center: [lon, lat], zoom: 15 });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markerAdded = useRef(false);

  useEffect(() => {
    if (!ready || !mapRef.current || !window.ymaps3 || markerAdded.current) return;
    const { YMapMarker } = window.ymaps3;
    const el = document.createElement('div');
    el.innerHTML = `<div style="width:28px;height:28px;background:#8b5cf6;border:3px solid white;border-radius:50%;box-shadow:0 2px 8px rgba(0,0,0,0.3);"></div>`;
    const marker = new YMapMarker({ coordinates: [lon, lat] }, el);
    mapRef.current.addChild(marker);
    markerAdded.current = true;
  }, [ready, mapRef, lat, lon]);

  return <div ref={containerRef} className="w-full h-64 rounded-lg" />;
}
