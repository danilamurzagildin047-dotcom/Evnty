import { useState, useEffect } from 'react';
import { isAxiosError } from 'axios';
import { useTicketStore } from '../../../stores/ticketStore';
import type { TicketCategory } from '../../../stores/ticketStore';
import type { EventItem } from '../../../stores/eventStore';

interface TicketCategoryFormProps {
  events: EventItem[];
  onClose: () => void;
}

export default function TicketCategoryForm({ events, onClose }: TicketCategoryFormProps) {
  const { categories, fetchCategories, createCategory, updateCategory, deleteCategory } =
    useTicketStore();

  const [selectedEvent, setSelectedEvent] = useState(events[0]?.id || '');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [maxQuantity, setMaxQuantity] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (selectedEvent) {
      fetchCategories(selectedEvent);
    }
  }, [selectedEvent, fetchCategories]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setPrice('');
    setMaxQuantity('');
    setIsActive(true);
    setError('');
  };

  const startEdit = (cat: TicketCategory) => {
    setEditingId(cat.id);
    setName(cat.name);
    setPrice(String(cat.price));
    setMaxQuantity(String(cat.max_quantity));
    setIsActive(cat.is_active);
  };

  const handleSubmit = async () => {
    setError('');
    if (!name.trim() || !price || !maxQuantity) {
      setError('Заполните все поля');
      return;
    }
    try {
      if (editingId) {
        await updateCategory(editingId, {
          name: name.trim(),
          price: parseFloat(price),
          max_quantity: parseInt(maxQuantity),
          is_active: isActive,
        });
      } else {
        await createCategory({
          event_id: selectedEvent,
          name: name.trim(),
          price: parseFloat(price),
          max_quantity: parseInt(maxQuantity),
          is_active: isActive,
        });
      }
      resetForm();
      fetchCategories(selectedEvent);
    } catch (err) {
      if (isAxiosError(err)) setError(err.response?.data?.detail || 'Ошибка');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Удалить категорию?')) return;
    try {
      await deleteCategory(id);
    } catch (err) {
      if (isAxiosError(err)) setError(err.response?.data?.detail || 'Ошибка удаления');
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-surface rounded-lg p-6 max-w-2xl w-full max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Категории билетов</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-400 text-xl">
            ×
          </button>
        </div>

        {/* Event selector */}
        <select
          value={selectedEvent}
          onChange={(e) => {
            setSelectedEvent(e.target.value);
            resetForm();
          }}
          className="w-full border border-edge-strong rounded-lg px-3 py-2 text-sm mb-4 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
        >
          <option value="">Выберите мероприятие</option>
          {events.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title}
            </option>
          ))}
        </select>

        {error && (
          <div className="bg-red-500/10 text-red-400 text-sm px-4 py-2 rounded-lg mb-4">{error}</div>
        )}

        {/* Categories list */}
        <div className="space-y-2 mb-4">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="flex items-center justify-between border border-edge rounded-lg p-3"
            >
              <div>
                <span className="font-medium text-gray-100">{cat.name}</span>
                <span className="ml-2 text-sm text-gray-500">{cat.price} ₽</span>
                <span className="ml-2 text-xs text-gray-400">
                  {cat.sold_count}/{cat.max_quantity}
                </span>
                {!cat.is_active && (
                  <span className="ml-2 text-xs text-red-500">неактивна</span>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => startEdit(cat)}
                  className="text-sm text-purple-400 hover:text-purple-300"
                >
                  Изменить
                </button>
                <button
                  onClick={() => handleDelete(cat.id)}
                  className="text-sm text-red-400 hover:text-red-300"
                >
                  Удалить
                </button>
              </div>
            </div>
          ))}
          {categories.length === 0 && selectedEvent && (
            <p className="text-sm text-gray-500">Нет категорий для этого мероприятия</p>
          )}
        </div>

        {/* Form */}
        {selectedEvent && (
          <div className="border-t border-edge pt-4">
            <h4 className="text-sm font-medium text-gray-300 mb-3">
              {editingId ? 'Редактировать категорию' : 'Новая категория'}
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Название"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
              />
              <input
                type="number"
                placeholder="Цена (₽)"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                min="0"
                step="0.01"
                className="border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
              />
              <input
                type="number"
                placeholder="Макс. количество"
                value={maxQuantity}
                onChange={(e) => setMaxQuantity(e.target.value)}
                min="1"
                className="border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
              />
              <label className="flex items-center gap-2 text-sm text-gray-300">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded"
                />
                Активна
              </label>
            </div>
            <div className="flex gap-2 mt-3">
              <button
                onClick={handleSubmit}
                className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary-hover"
              >
                {editingId ? 'Сохранить' : 'Создать'}
              </button>
              {editingId && (
                <button
                  onClick={resetForm}
                  className="border border-edge-strong text-gray-300 px-4 py-2 rounded-lg text-sm hover:bg-surface-hover"
                >
                  Отмена
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
