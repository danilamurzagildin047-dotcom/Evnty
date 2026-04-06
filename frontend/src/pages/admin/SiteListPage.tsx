import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, Globe, GlobeLock, ExternalLink } from 'lucide-react';
import apiClient from '../../api/client';
import ConfirmDialog from '../../components/ConfirmDialog';

interface SiteListItem {
  id: string;
  name: string;
  slug: string | null;
  is_published: boolean;
  created_at: string;
  updated_at: string | null;
}

export default function SiteListPage() {
  const navigate = useNavigate();
  const [sites, setSites] = useState<SiteListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState('');
  const pendingAction = useRef<(() => void) | null>(null);

  const fetchSites = useCallback(async () => {
    try {
      const { data } = await apiClient.get<SiteListItem[]>('/pages/config/');
      setSites(data);
    } catch {
      setError('Ошибка загрузки сайтов');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSites();
  }, [fetchSites]);

  const handleCreate = async () => {
    setCreating(true);
    setError('');
    try {
      const { data } = await apiClient.post('/pages/config/', {
        name: 'Новый сайт',
      });
      navigate(`/admin/sites/${data.id}`);
    } catch {
      setError('Ошибка создания сайта');
    } finally {
      setCreating(false);
    }
  };

  const askDelete = (site: SiteListItem) => {
    setConfirmMessage(`Удалить сайт «${site.name}»?`);
    pendingAction.current = async () => {
      try {
        await apiClient.delete(`/pages/config/${site.id}`);
        setSites((prev) => prev.filter((s) => s.id !== site.id));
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
        <h1 className="text-2xl font-bold text-gray-100">Сайты</h1>
        <button
          onClick={handleCreate}
          disabled={creating}
          className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary-hover disabled:opacity-50 transition-colors"
        >
          <Plus className="h-4 w-4" />
          {creating ? 'Создание...' : 'Новый сайт'}
        </button>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {sites.length === 0 ? (
        <div className="bg-surface rounded-lg border border-edge p-12 text-center">
          <p className="text-gray-400 mb-4">У вас пока нет сайтов</p>
          <button
            onClick={handleCreate}
            disabled={creating}
            className="inline-flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary-hover disabled:opacity-50 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Создать сайт
          </button>
        </div>
      ) : (
        <div className="grid gap-4">
          {sites.map((site) => (
            <div
              key={site.id}
              className="bg-surface rounded-lg border border-edge p-4 flex items-center justify-between hover:border-edge-strong transition-colors"
            >
              <div
                className="flex-1 cursor-pointer flex items-center gap-3"
                onClick={() => navigate(`/admin/sites/${site.id}`)}
              >
                <div className="shrink-0">
                  {site.is_published ? (
                    <Globe className="h-5 w-5 text-green-400" />
                  ) : (
                    <GlobeLock className="h-5 w-5 text-gray-500" />
                  )}
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-gray-100">{site.name}</h3>
                  <div className="flex items-center gap-3 mt-1">
                    {site.slug && (
                      <span className="text-xs text-gray-500">{site.slug}.eventlist.ru</span>
                    )}
                    <span className="text-xs text-gray-500">
                      Создан {new Date(site.created_at).toLocaleDateString('ru')}
                    </span>
                    <span className={`text-xs ${site.is_published ? 'text-green-400' : 'text-gray-500'}`}>
                      {site.is_published ? 'Опубликован' : 'Черновик'}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => navigate(`/admin/sites/${site.id}`)}
                  className="p-2 text-gray-400 hover:text-gray-200 hover:bg-white/5 rounded-lg transition-colors"
                  title="Редактировать"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                {site.slug && (
                  <a
                    href={`http://localhost:3000/sites/${site.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2 text-gray-400 hover:text-blue-400 hover:bg-blue-500/10 rounded-lg transition-colors"
                    title="Перейти к сайту"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
                <button
                  onClick={() => askDelete(site)}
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
        title="Удаление сайта"
        message={confirmMessage}
        onConfirm={onConfirm}
        onCancel={() => { setConfirmOpen(false); pendingAction.current = null; }}
      />
    </div>
  );
}
