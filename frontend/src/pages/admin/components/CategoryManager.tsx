import { useState } from 'react';
import { useEventStore, type Category } from '../../../stores/eventStore';

interface CategoryManagerProps {
  onClose: () => void;
}

export default function CategoryManager({ onClose }: CategoryManagerProps) {
  const { categories, createCategory, updateCategory, deleteCategory } = useEventStore();
  const [name, setName] = useState('');
  const [color, setColor] = useState('#3498db');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    setError('');
    try {
      if (editingId) {
        await updateCategory(editingId, { name: name.trim(), color });
      } else {
        await createCategory({ name: name.trim(), color });
      }
      setName('');
      setColor('#3498db');
      setEditingId(null);
    } catch {
      setError('Ошибка сохранения');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (cat: Category) => {
    setEditingId(cat.id);
    setName(cat.name);
    setColor(cat.color);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Удалить категорию?')) return;
    try {
      await deleteCategory(id);
    } catch {
      setError('Ошибка удаления');
    }
  };

  const handleCancel = () => {
    setEditingId(null);
    setName('');
    setColor('#3498db');
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-surface rounded-xl shadow-xl w-full max-w-md mx-4">
        <div className="flex items-center justify-between px-6 py-4 border-b border-edge">
          <h3 className="text-lg font-semibold text-gray-100">Категории</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-400 text-xl">
            ✕
          </button>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div className="bg-red-500/10 text-red-400 text-sm px-3 py-2 rounded-lg">{error}</div>
          )}

          {/* Form */}
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Название категории"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="flex-1 border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
              onKeyDown={(e) => e.key === 'Enter' && handleSave()}
            />
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="w-10 h-10 rounded-lg border border-edge-strong cursor-pointer"
            />
            <button
              onClick={handleSave}
              disabled={saving || !name.trim()}
              className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary-hover disabled:opacity-50"
            >
              {editingId ? 'Сохранить' : 'Добавить'}
            </button>
            {editingId && (
              <button
                onClick={handleCancel}
                className="text-gray-500 hover:text-gray-300 text-sm"
              >
                Отмена
              </button>
            )}
          </div>

          {/* List */}
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {categories.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-4">Нет категорий</p>
            ) : (
              categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between px-3 py-2 rounded-lg border border-edge hover:bg-surface-hover"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-4 h-4 rounded-full inline-block"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className="text-sm text-gray-200">{cat.name}</span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleEdit(cat)}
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
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
