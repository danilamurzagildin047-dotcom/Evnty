import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { isAxiosError } from 'axios';
import apiClient from '../../api/client';
import { useEventStore } from '../../stores/eventStore';
import AddressPicker from '../../components/map/AddressPicker';

interface WidgetListItem {
  id: string;
  name: string;
  event_ids: string[] | null;
}

interface SiteListItem {
  id: string;
  name: string;
  slug: string | null;
  is_published: boolean;
  event_ids: string[] | null;
}

const eventSchema = z.object({
  title: z.string().min(1, 'Введите название').max(200),
  description: z.string().min(1, 'Введите описание'),
  category_id: z.string().optional(),
  address: z.string().min(1, 'Введите место проведения'),
  city: z.string().optional(),
  venue_name: z.string().max(200).optional(),
  latitude: z.union([z.coerce.number().min(-90).max(90), z.literal('')]).optional() as z.ZodType<number | "" | undefined>,
  longitude: z.union([z.coerce.number().min(-180).max(180), z.literal('')]).optional() as z.ZodType<number | "" | undefined>,
  start_date: z.string().min(1, 'Выберите дату начала'),
  end_date: z.string().optional(),
  max_tickets: z.union([z.coerce.number().min(0), z.literal('')]).optional() as z.ZodType<number | "" | undefined>,
});

type EventForm = z.infer<typeof eventSchema>;

export default function EventCreatePage() {
  const navigate = useNavigate();
  const { categories, fetchCategories, createCategory } = useEventStore();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  // Создание категории
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('#3498db');
  const [savingCategory, setSavingCategory] = useState(false);

  // Билеты (сохраняются после создания события)
  const [tickets, setTickets] = useState<{ name: string; price: number; qty: string }[]>([]);
  const [newTicketName, setNewTicketName] = useState('');
  const [newTicketPrice, setNewTicketPrice] = useState('');
  const [newTicketQty, setNewTicketQty] = useState('');

  // Виджеты
  const [widgets, setWidgets] = useState<WidgetListItem[]>([]);
  const [selectedWidgetIds, setSelectedWidgetIds] = useState<Set<string>>(new Set());

  // Сайты (визитки)
  const [sites, setSites] = useState<SiteListItem[]>([]);
  const [selectedSiteIds, setSelectedSiteIds] = useState<Set<string>>(new Set());

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isDirty },
  } = useForm<EventForm>({
    resolver: zodResolver(eventSchema),
    defaultValues: { title: '', description: '', start_date: '' },
  });

  const loadWidgets = useCallback(async () => {
    try {
      const { data } = await apiClient.get<WidgetListItem[]>('/widgets/config/');
      setWidgets(data);
    } catch {
      // не критично
    }
  }, []);

  useEffect(() => {
    fetchCategories();
    loadWidgets();
    apiClient.get<SiteListItem[]>('/pages/config/').then(({ data }) => setSites(data)).catch(() => {});
  }, [fetchCategories, loadWidgets]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setError('Допустимые форматы: JPEG, PNG');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Максимальный размер: 5 МБ');
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleCreateCategory = async () => {
    if (!newCatName.trim()) return;
    setSavingCategory(true);
    try {
      const cat = await createCategory({ name: newCatName.trim(), color: newCatColor });
      setValue('category_id', cat.id);
      setNewCatName('');
      setNewCatColor('#3498db');
      setShowNewCategory(false);
    } catch {
      setError('Ошибка создания категории');
    } finally {
      setSavingCategory(false);
    }
  };

  const handleAddTicket = () => {
    if (!newTicketName.trim()) return;
    setTickets((prev) => [
      ...prev,
      { name: newTicketName.trim(), price: Number(newTicketPrice) || 0, qty: newTicketQty },
    ]);
    setNewTicketName('');
    setNewTicketPrice('');
    setNewTicketQty('');
  };

  const handleRemoveTicket = (index: number) => {
    setTickets((prev) => prev.filter((_, i) => i !== index));
  };

  const toggleWidget = (widgetId: string) => {
    setSelectedWidgetIds((prev) => {
      const next = new Set(prev);
      if (next.has(widgetId)) next.delete(widgetId);
      else next.add(widgetId);
      return next;
    });
  };

  const onSubmit = async (formData: EventForm) => {
    setSaving(true);
    setError('');
    try {
      const body: Record<string, unknown> = {
        title: formData.title,
        start_date: new Date(formData.start_date).toISOString(),
      };
      if (formData.description) body.description = formData.description;
      if (formData.category_id) body.category_id = formData.category_id;
      if (formData.address) body.address = formData.address;
      if (formData.city) body.city = formData.city;
      if (formData.venue_name) body.venue_name = formData.venue_name;
      if (formData.latitude !== '' && formData.latitude != null) body.latitude = Number(formData.latitude);
      if (formData.longitude !== '' && formData.longitude != null) body.longitude = Number(formData.longitude);
      if (formData.end_date) body.end_date = new Date(formData.end_date).toISOString();
      if (formData.max_tickets !== '' && formData.max_tickets != null) body.max_tickets = Number(formData.max_tickets);

      const { data } = await apiClient.post('/events/', body);

      if (imageFile) {
        const fd = new FormData();
        fd.append('file', imageFile);
        await apiClient.post(`/events/${data.id}/image`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      }

      // Создаём категории билетов
      for (const ticket of tickets) {
        await apiClient.post('/tickets/categories/', {
          event_id: data.id,
          name: ticket.name,
          price: ticket.price,
          max_quantity: Number(ticket.qty) || 9999,
        });
      }

      // Привязываем к виджетам (берём актуальные event_ids с сервера)
      for (const wId of selectedWidgetIds) {
        const { data: freshWidget } = await apiClient.get<{ event_ids: string[] | null }>(`/widgets/config/${wId}`);
        const currentIds = new Set(freshWidget.event_ids || []);
        currentIds.add(data.id);
        await apiClient.put(`/widgets/config/${wId}`, { event_ids: Array.from(currentIds) });
      }

      // Привязываем к сайтам (берём актуальные event_ids с сервера)
      for (const sId of selectedSiteIds) {
        const { data: freshSite } = await apiClient.get<{ event_ids: string[] | null }>(`/pages/config/${sId}`);
        const currentIds = new Set(freshSite.event_ids || []);
        currentIds.add(data.id);
        await apiClient.put(`/pages/config/${sId}`, { event_ids: Array.from(currentIds) });
      }

      navigate('/admin/events');
    } catch (err) {
      if (isAxiosError(err)) {
        setError(err.response?.data?.detail || 'Ошибка создания');
      } else {
        setError('Ошибка создания');
      }
    } finally {
      setSaving(false);
    }
  };

  const hasChanges = isDirty || tickets.length > 0 || !!imageFile || selectedWidgetIds.size > 0 || selectedSiteIds.size > 0;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <button
        onClick={() => navigate('/admin/events')}
        className="text-gray-500 hover:text-gray-300 text-sm"
      >
        ← Назад
      </button>
      <h1 className="text-2xl font-bold text-gray-100">Создать мероприятие</h1>

      {error && (
        <div className="bg-red-500/10 text-red-400 text-sm px-4 py-3 rounded-lg">{error}</div>
      )}

      <form className="space-y-6">
        {/* Основная информация */}
        <div className="bg-surface rounded-lg border border-edge p-6 space-y-4">
          <h2 className="text-lg font-semibold text-gray-200">Основная информация</h2>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Название *</label>
            <input
              type="text"
              {...register('title')}
              className={`w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none ${errors.title ? 'border-red-500' : 'border-edge-strong'}`}
            />
            {errors.title && <p className="text-red-500 text-sm mt-1">{errors.title.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Описание *</label>
            <textarea
              {...register('description')}
              rows={4}
              className={`w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none ${errors.description ? 'border-red-500' : 'border-edge-strong'}`}
            />
            {errors.description && <p className="text-red-500 text-sm mt-1">{errors.description.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Категория</label>
            <div className="flex gap-2">
              <select
                {...register('category_id')}
                className="flex-1 border border-edge-strong rounded-lg px-3 py-2 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
              >
                <option value="">Без категории</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowNewCategory(!showNewCategory)}
                className="border border-edge-strong text-gray-300 w-10 h-10 rounded-lg flex items-center justify-center hover:bg-surface-hover text-lg"
                title="Добавить категорию"
              >
                +
              </button>
            </div>
            {showNewCategory && (
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  placeholder="Название категории"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="flex-1 border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 outline-none"
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleCreateCategory())}
                />
                <input
                  type="color"
                  value={newCatColor}
                  onChange={(e) => setNewCatColor(e.target.value)}
                  className="w-10 h-10 rounded-lg border border-edge-strong cursor-pointer"
                />
                <button
                  type="button"
                  onClick={handleCreateCategory}
                  disabled={savingCategory || !newCatName.trim()}
                  className="bg-primary text-white px-3 py-2 rounded-lg text-sm font-medium hover:bg-primary-hover disabled:opacity-50"
                >
                  Добавить
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Дата и время */}
        <div className="bg-surface rounded-lg border border-edge p-6 space-y-4">
          <h2 className="text-lg font-semibold text-gray-200">Дата и время</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Начало *</label>
              <input
                type="datetime-local"
                {...register('start_date')}
                className={`w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none ${errors.start_date ? 'border-red-500' : 'border-edge-strong'}`}
              />
              {errors.start_date && (
                <p className="text-red-500 text-sm mt-1">{errors.start_date.message}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Окончание</label>
              <input
                type="datetime-local"
                {...register('end_date')}
                className="w-full border border-edge-strong rounded-lg px-3 py-2 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
              />
            </div>
          </div>
        </div>

        {/* Место проведения */}
        <div className={`bg-surface rounded-lg border p-6 space-y-4 ${errors.address ? 'border-red-500' : 'border-edge'}`}>
          <h2 className="text-lg font-semibold text-gray-200">Место проведения</h2>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Название места</label>
            <input
              type="text"
              {...register('venue_name')}
              placeholder="Стадион, Парк, Конференц-зал..."
              className="w-full border border-edge-strong rounded-lg px-3 py-2 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
            />
          </div>
          <AddressPicker
            address={watch('address') || ''}
            onAddressChange={(v) => setValue('address', v, { shouldValidate: true })}
            city={watch('city') || ''}
            onCityChange={(v) => setValue('city', v)}
            latitude={watch('latitude') || ''}
            onLatitudeChange={(v) => setValue('latitude', v)}
            longitude={watch('longitude') || ''}
            onLongitudeChange={(v) => setValue('longitude', v)}
          />
          {errors.address && <p className="text-red-500 text-sm mt-1">{errors.address.message}</p>}
        </div>

        {/* Билеты */}
        <div className="bg-surface rounded-lg border border-edge p-6 space-y-4">
          <h2 className="text-lg font-semibold text-gray-200">Билеты</h2>

          {tickets.length === 0 && (
            <p className="text-sm text-gray-400">Если билеты не добавлены, мероприятие считается бесплатным.</p>
          )}

          {tickets.length > 0 && (
            <div className="space-y-2">
              {tickets.map((t, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between px-3 py-2 rounded-lg border border-edge"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-gray-200">{t.name}</span>
                    <span className="text-sm text-gray-400">{t.price} ₽</span>
                    {t.qty && <span className="text-sm text-gray-400">{t.qty} шт.</span>}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveTicket(i)}
                    className="text-sm text-red-400 hover:text-red-300"
                  >
                    Удалить
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Название билета"
              value={newTicketName}
              onChange={(e) => setNewTicketName(e.target.value)}
              className="flex-1 border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 outline-none"
            />
            <input
              type="number"
              step="0.01"
              placeholder="Цена (₽)"
              value={newTicketPrice}
              onChange={(e) => setNewTicketPrice(e.target.value)}
              className="w-28 border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 outline-none"
            />
            <input
              type="number"
              placeholder="Кол-во (∞)"
              value={newTicketQty}
              onChange={(e) => setNewTicketQty(e.target.value)}
              className="w-24 border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 outline-none"
            />
            <button
              type="button"
              onClick={handleAddTicket}
              disabled={!newTicketName.trim()}
              className="bg-primary text-white px-3 py-2 rounded-lg text-sm font-medium hover:bg-primary-hover disabled:opacity-50"
            >
              +
            </button>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Макс. билетов</label>
            <input
              type="number"
              {...register('max_tickets')}
              className="w-full border border-edge-strong rounded-lg px-3 py-2 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
              placeholder="Без ограничений"
            />
          </div>
        </div>

        {/* Изображение */}
        <div className="bg-surface rounded-lg border border-edge p-6 space-y-4">
          <h2 className="text-lg font-semibold text-gray-200">Изображение</h2>
          <div className="flex items-center gap-4">
            {imagePreview && (
              <img src={imagePreview} alt="Preview" className="w-32 h-20 object-cover rounded-lg" />
            )}
            <label className="cursor-pointer bg-muted hover:bg-surface-hover text-gray-300 px-4 py-2 rounded-lg text-sm transition-colors">
              Выбрать файл
              <input type="file" accept="image/jpeg,image/png" onChange={handleImageChange} className="hidden" />
            </label>
          </div>
          <p className="text-xs text-gray-400">JPEG или PNG, до 5 МБ. Будет масштабировано до 1200×800.</p>
        </div>

        {/* Отображение */}
        <div className="bg-surface rounded-lg border border-edge p-6 space-y-6">
          <h2 className="text-lg font-semibold text-gray-200">Отображение</h2>

          {/* Виджеты */}
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-gray-300">Виджеты</h3>
            {widgets.length === 0 ? (
              <p className="text-sm text-gray-400">Нет созданных виджетов</p>
            ) : (
              <div className="space-y-1.5">
                {widgets.map((w) => (
                  <label key={w.id} className="flex items-center gap-3 px-3 py-2 rounded-lg border border-edge hover:bg-surface-hover cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedWidgetIds.has(w.id)}
                      onChange={() => toggleWidget(w.id)}
                      className="rounded"
                    />
                    <span className="text-sm text-gray-200">{w.name}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Сайты */}
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-gray-300">Сайты</h3>
            {sites.length === 0 ? (
              <p className="text-sm text-gray-400">Нет созданных сайтов</p>
            ) : (
              <div className="space-y-1">
                {sites.map((s) => (
                  <label key={s.id} className="flex items-center gap-3 px-3 py-2 rounded-lg border border-edge hover:bg-surface-hover cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedSiteIds.has(s.id)}
                      onChange={() => setSelectedSiteIds((prev) => {
                        const next = new Set(prev);
                        if (next.has(s.id)) next.delete(s.id); else next.add(s.id);
                        return next;
                      })}
                      className="rounded"
                    />
                    <span className="text-sm text-gray-200">
                      {s.slug ? `${s.slug}.eventlist.ru` : s.name}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Действия */}
        {hasChanges && (
          <div className="sticky bottom-4 flex items-center gap-3 bg-black/60 backdrop-blur-sm px-4 py-3 rounded-xl border border-white/10 shadow-lg">
            <button
              type="button"
              disabled={saving}
              onClick={handleSubmit(onSubmit)}
              className="bg-primary text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-primary-hover disabled:opacity-50 transition-colors"
            >
              {saving ? 'Сохранение...' : 'Создать'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
