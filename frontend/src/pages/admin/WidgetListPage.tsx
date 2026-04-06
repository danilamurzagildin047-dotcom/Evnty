import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import apiClient from '../../api/client';
import ConfirmDialog from '../../components/ConfirmDialog';

interface WidgetListItem {
  id: string;
  name: string;
  created_at: string;
  updated_at: string | null;
}

export default function WidgetListPage() {
  const navigate = useNavigate();
  const [widgets, setWidgets] = useState<WidgetListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState('');
  const pendingAction = useRef<(() => void) | null>(null);

  const fetchWidgets = useCallback(async () => {
    try {
      const { data } = await apiClient.get<WidgetListItem[]>('/widgets/config/');
      setWidgets(data);
    } catch {
      setError('Ошибка загрузки виджетов');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWidgets();
  }, [fetchWidgets]);

  const handleCreate = async () => {
    setCreating(true);
    setError('');
    try {
      const { data } = await apiClient.post('/widgets/config/', {
        name: 'Новый виджет',
        allowed_domains: ['https://example.com'],
      });
      navigate(`/admin/widgets/${data.id}`);
    } catch {
      setError('Ошибка создания виджета');
    } finally {
      setCreating(false);
    }
  };

  const askDelete = (widget: WidgetListItem) => {
    setConfirmMessage(`Удалить виджет «${widget.name}»?`);
    pendingAction.current = async () => {
      try {
        await apiClient.delete(`/widgets/config/${widget.id}`);
        setWidgets((prev) => prev.filter((w) => w.id !== widget.id));
      } catch {
        setError('Ошибка удаления');
      }
    };
    setConfirmOpen(true);
  };

  const onConfirm = () => {
    setConfirmOpen(false);
    pendingAction.current?.();
    pendingAction.current = null;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-100">Виджеты</h1>
        <button
          onClick={handleCreate}
          disabled={creating}
          className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary-hover disabled:opacity-50 transition-colors"
        >
          <Plus className="h-4 w-4" />
          {creating ? 'Создание...' : 'Новый виджет'}
        </button>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {widgets.length === 0 ? (
        <div className="bg-surface rounded-lg border border-edge p-12 text-center">
          <p className="text-gray-400 mb-4">У вас пока нет виджетов</p>
          <button
            onClick={handleCreate}
            disabled={creating}
            className="inline-flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary-hover disabled:opacity-50 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Создать виджет
          </button>
        </div>
      ) : (
        <div className="grid gap-4">
          {widgets.map((widget) => (
            <div
              key={widget.id}
              className="bg-surface rounded-lg border border-edge p-4 flex items-center justify-between hover:border-edge-strong transition-colors"
            >
              <div
                className="flex-1 cursor-pointer"
                onClick={() => navigate(`/admin/widgets/${widget.id}`)}
              >
                <h3 className="text-sm font-semibold text-gray-100">{widget.name}</h3>
                <p className="text-xs text-gray-500 mt-1">
                  Создан {new Date(widget.created_at).toLocaleDateString('ru')}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => navigate(`/admin/widgets/${widget.id}`)}
                  className="p-2 text-gray-400 hover:text-gray-200 hover:bg-white/5 rounded-lg transition-colors"
                  title="Редактировать"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => askDelete(widget)}
                  className="p-2 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                  title="Удалить"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Удаление виджета"
        message={confirmMessage}
        onConfirm={onConfirm}
        onCancel={() => { setConfirmOpen(false); pendingAction.current = null; }}
      />
    </div>
  );
}
