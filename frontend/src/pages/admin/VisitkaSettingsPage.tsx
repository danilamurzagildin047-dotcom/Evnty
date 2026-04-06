import { useState, useEffect, useCallback } from 'react';
import { isAxiosError } from 'axios';
import apiClient from '../../api/client';
import ThemePicker from './components/ThemePicker';
import ColorPicker from './components/ColorPicker';
import FontPicker from './components/FontPicker';
import SEOSettings from './components/SEOSettings';
import SectionEditor from './components/SectionEditor';

interface PageData {
  id: string;
  tenant_id: string;
  slug: string | null;
  meta_title: string | null;
  meta_description: string | null;
  theme: string;
  primary_color: string;
  font_family: string;
  is_published: boolean;
  custom_css: string | null;
  sections: SectionData[];
}

export interface SectionData {
  id: string;
  page_id: string;
  type: string;
  order: number;
  enabled: boolean;
  data: Record<string, unknown> | null;
}

export default function VisitkaSettingsPage() {
  const [page, setPage] = useState<PageData | null>(null);
  const [slug, setSlug] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const fetchPage = useCallback(async () => {
    try {
      const pageRes = await apiClient.get('/pages/my');
      setPage(pageRes.data);
      setSlug(pageRes.data.slug);
    } catch {
      // Страница может ещё не существовать
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPage();
  }, [fetchPage]);

  const handleUpdate = async (updates: Partial<PageData>) => {
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const { data } = await apiClient.put('/pages/my', updates);
      setPage(data);
      setSuccess('Сохранено');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      if (isAxiosError(err)) {
        setError(err.response?.data?.detail || 'Ошибка сохранения');
      } else {
        setError('Ошибка сохранения');
      }
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!page) return;
    try {
      const { data } = await apiClient.post('/pages/my/publish', {
        is_published: !page.is_published,
      });
      setPage(data);
    } catch (err) {
      if (isAxiosError(err)) {
        setError(err.response?.data?.detail || 'Ошибка');
      }
    }
  };

  const handlePreview = () => {
    if (slug) {
      window.open(`/visitka/${slug}`, '_blank');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-gray-500">Загрузка...</p>
      </div>
    );
  }

  if (!page) {
    return (
      <div className="text-center py-20 text-gray-500">
        <p>Не удалось загрузить страницу визитки</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-100">Конструктор визитки</h1>
        <div className="flex items-center gap-3">
          <button
            onClick={handlePreview}
            className="text-sm text-purple-400 hover:text-purple-300 font-medium"
          >
            Предпросмотр ↗
          </button>
          <button
            onClick={handlePublish}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              page.is_published
                ? 'bg-red-500/10 text-red-400 hover:bg-red-500/15'
                : 'bg-green-600 text-white hover:bg-green-700'
            }`}
          >
            {page.is_published ? 'Снять с публикации' : 'Опубликовать'}
          </button>
        </div>
      </div>

      {success && (
        <div className="bg-green-500/10 text-green-400 text-sm px-4 py-3 rounded-lg">{success}</div>
      )}
      {error && (
        <div className="bg-red-500/10 text-red-400 text-sm px-4 py-3 rounded-lg">{error}</div>
      )}

      {/* Тема и стили */}
      <div className="bg-surface rounded-lg border border-edge p-6 space-y-6">
        <h2 className="text-lg font-semibold text-gray-200">Оформление</h2>
        <ThemePicker
          value={page.theme}
          onChange={(theme) => handleUpdate({ theme })}
        />
        <div className="grid grid-cols-2 gap-4">
          <ColorPicker
            value={page.primary_color}
            onChange={(primary_color) => handleUpdate({ primary_color })}
          />
          <FontPicker
            value={page.font_family}
            onChange={(font_family) => handleUpdate({ font_family })}
          />
        </div>
      </div>

      {/* SEO */}
      <div className="bg-surface rounded-lg border border-edge p-6">
        <h2 className="text-lg font-semibold text-gray-200 mb-4">SEO</h2>
        <SEOSettings
          metaTitle={page.meta_title || ''}
          metaDescription={page.meta_description || ''}
          saving={saving}
          onSave={(meta_title, meta_description) =>
            handleUpdate({ meta_title, meta_description })
          }
        />
      </div>

      {/* Секции */}
      <div className="bg-surface rounded-lg border border-edge p-6">
        <h2 className="text-lg font-semibold text-gray-200 mb-4">Секции</h2>
        <SectionEditor sections={page.sections} onUpdate={fetchPage} />
      </div>
    </div>
  );
}
