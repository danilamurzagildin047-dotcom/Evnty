import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { isAxiosError } from 'axios';
import { Settings, X, ChevronLeft, Globe, GlobeLock } from 'lucide-react';
import apiClient from '../../api/client';
import ColorPicker from './components/ColorPicker';
import SectionEditor from './components/SectionEditor';
import SiteEventsTab from './components/SiteEventsTab';

interface SiteConfig {
  id: string;
  tenant_id: string;
  name: string;
  slug: string | null;
  meta_title: string | null;
  meta_description: string | null;
  theme: string;
  primary_color: string;
  font_family: string;
  is_published: boolean;
  custom_css: string | null;
  event_ids: string[] | null;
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

export default function SiteSettingsPage() {
  const { siteId } = useParams<{ siteId: string }>();
  const navigate = useNavigate();
  const [config, setConfig] = useState<SiteConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarMounted, setSidebarMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<'settings' | 'events'>('settings');

  // Ключ для перезагрузки iframe после сохранения
  const [previewKey, setPreviewKey] = useState(0);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugStatus, setSlugStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const slugTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [primaryColor, setPrimaryColor] = useState('#3498db');
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');

  const checkSlugAvailability = useCallback((value: string, savedSlug: string) => {
    if (slugTimerRef.current) clearTimeout(slugTimerRef.current);
    if (!value || value === savedSlug || value.length < 3) {
      setSlugStatus('idle');
      return;
    }
    setSlugStatus('checking');
    slugTimerRef.current = setTimeout(async () => {
      try {
        await apiClient.get(`/pages/by-subdomain/${value}`);
        setSlugStatus('taken');
      } catch {
        setSlugStatus('available');
      }
    }, 500);
  }, []);

  const fetchConfig = useCallback(async () => {
    if (!siteId) { setLoading(false); return; }
    try {
      const { data } = await apiClient.get<SiteConfig>(`/pages/config/${siteId}`);
      setConfig(data);
      setName(data.name || '');
      setSlug(data.slug || '');
      setPrimaryColor(data.primary_color || '#3498db');
      setMetaTitle(data.meta_title || '');
      setMetaDescription(data.meta_description || '');
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 404) {
        navigate('/admin/sites');
      } else {
        setError('Ошибка загрузки конфигурации');
      }
    } finally {
      setLoading(false);
    }
  }, [siteId, navigate]);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  useEffect(() => {
    const t = setTimeout(() => setSidebarMounted(true), 0);
    return () => clearTimeout(t);
  }, []);

  const handleSave = async () => {
    if (!siteId) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const payload: Record<string, unknown> = {
        name,
        primary_color: primaryColor,
        meta_title: metaTitle || null,
        meta_description: metaDescription || null,
      };
      if (slug) payload.slug = slug;
      const { data } = await apiClient.put<SiteConfig>(`/pages/config/${siteId}`, payload);
      setConfig(data);
      setSuccess('Сохранено');
      setPreviewKey((k) => k + 1);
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
    if (!config || !siteId) return;
    try {
      const { data } = await apiClient.post<SiteConfig>(`/pages/config/${siteId}/publish`, {
        is_published: !config.is_published,
      });
      setConfig(data);
    } catch (err) {
      if (isAxiosError(err)) {
        setError(err.response?.data?.detail || 'Ошибка');
      }
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-[#0d0d0d]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!config) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-[#0d0d0d]">
        <p className="text-gray-500">Не удалось загрузить сайт</p>
      </div>
    );
  }

  return (
    <div className="fixed inset-0">

      {/* ─── Сайдбар настроек (overlay) ─── */}
      <div
        className={`absolute top-4 left-4 z-30 h-[calc(100%-2rem)] bg-[#0d0d0d]/90 backdrop-blur-md border border-edge rounded-lg flex flex-col overflow-hidden ${
          sidebarMounted ? 'transition-[transform] duration-300' : ''
        } w-105 ${sidebarOpen ? 'translate-x-0' : '-translate-x-[calc(100%+1rem)]'}`}
      >
        <div className="flex-1 overflow-y-auto w-105">
          {/* Шапка */}
          <div className="sticky top-0 z-10 bg-[#0d0d0d] border-b border-edge px-4 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <h2 className="font-semibold text-gray-100 truncate">{config.name}</h2>
                {config.is_published ? (
                  <Globe className="h-4 w-4 text-green-400 shrink-0" />
                ) : (
                  <GlobeLock className="h-4 w-4 text-gray-500 shrink-0" />
                )}
              </div>
              <button
                onClick={() => setSidebarOpen(false)}
                className="text-gray-500 hover:text-gray-300 shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Табы */}
          <div className="border-b border-edge px-4">
            <nav className="flex gap-4">
              {([
                { key: 'settings' as const, label: 'Настройки' },
                { key: 'events' as const, label: 'Мероприятия' },
              ]).map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`py-2.5 text-xs font-medium border-b-2 transition-colors ${
                    activeTab === tab.key
                      ? 'border-primary text-primary'
                      : 'border-transparent text-gray-500 hover:text-gray-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>

          {/* Уведомления */}
          <div className="px-4 pt-3">
            {success && (
              <div className="bg-green-500/10 border border-green-500/20 text-green-400 px-3 py-2 rounded-lg text-xs mb-3">{success}</div>
            )}
            {error && (
              <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-3 py-2 rounded-lg text-xs mb-3">{error}</div>
            )}
          </div>

          {/* ─── Вкладка: Настройки ─── */}
          {activeTab === 'settings' && (
            <div className="px-4 pb-4 space-y-4">
              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Основные</h3>
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">Название</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={100}
                    className="w-full px-2.5 py-1.5 border border-edge-strong rounded-md text-sm focus:ring-2 focus:ring-primary focus:border-primary bg-transparent text-gray-100"
                    placeholder="Мой сайт"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">Поддомен</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={slug}
                      onChange={(e) => {
                        const v = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '');
                        setSlug(v);
                        checkSlugAvailability(v, config.slug || '');
                      }}
                      className="flex-1 px-2.5 py-1.5 border border-edge-strong rounded-md text-sm focus:ring-2 focus:ring-primary focus:border-primary bg-transparent text-gray-100"
                      placeholder="my-site"
                    />
                    <span className="text-xs text-gray-500 whitespace-nowrap">.eventlist.ru</span>
                  </div>
                  {slugStatus === 'checking' && <p className="text-xs text-gray-400 mt-0.5">Проверка...</p>}
                  {slugStatus === 'available' && <p className="text-xs text-green-400 mt-0.5">Свободен ✓</p>}
                  {slugStatus === 'taken' && <p className="text-xs text-red-400 mt-0.5">Занят</p>}
                  {slugStatus === 'idle' && slug && slug === config.slug && (
                    <p className="text-xs text-gray-500 mt-0.5">Текущий поддомен</p>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Оформление</h3>
                <ColorPicker label="Цвет фона сайта" value={primaryColor} onChange={setPrimaryColor} />
              </div>

              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">SEO</h3>
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">
                    Meta Title <span className="text-gray-600">({metaTitle.length}/60)</span>
                  </label>
                  <input
                    type="text"
                    value={metaTitle}
                    onChange={(e) => setMetaTitle(e.target.value)}
                    maxLength={60}
                    className="w-full px-2.5 py-1.5 border border-edge-strong rounded-md text-sm focus:ring-2 focus:ring-primary focus:border-primary bg-transparent text-gray-100"
                    placeholder="Заголовок страницы"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">
                    Meta Description <span className="text-gray-600">({metaDescription.length}/160)</span>
                  </label>
                  <textarea
                    value={metaDescription}
                    onChange={(e) => setMetaDescription(e.target.value)}
                    maxLength={160}
                    rows={2}
                    className="w-full px-2.5 py-1.5 border border-edge-strong rounded-md text-sm focus:ring-2 focus:ring-primary focus:border-primary resize-none bg-transparent text-gray-100"
                    placeholder="Описание для поисковых систем"
                  />
                </div>
              </div>


              {siteId && (
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Секции</h3>
                  <SectionEditor
                    siteId={siteId}
                    sections={config.sections}
                    onUpdate={() => { fetchConfig(); setPreviewKey((k) => k + 1); }}
                  />
                </div>
              )}
            </div>
          )}

          {/* ─── Вкладка: Мероприятия ─── */}
          {activeTab === 'events' && siteId && (
            <div className="px-4 pb-4">
              <SiteEventsTab siteId={siteId} />
            </div>
          )}
        </div>

        {/* Нижняя панель */}
        <div className="border-t border-edge px-4 py-3 bg-[#0d0d0d] flex items-center gap-2 w-105">
          <button
            onClick={() => navigate('/admin/sites')}
            className="flex items-center gap-1 px-2 py-1.5 text-gray-500 hover:text-gray-300 hover:bg-white/5 rounded-md transition-colors text-xs"
            title="К списку сайтов"
          >
            <ChevronLeft className="h-4 w-4" />
             Назад
          </button>
          <button
            onClick={handlePublish}
            className={`px-3 py-2 rounded-md text-xs font-medium transition-colors ${
              config.is_published
                ? 'bg-red-500/10 text-red-400 hover:bg-red-500/15'
                : 'bg-green-600 text-white hover:bg-green-700'
            }`}
          >
            {config.is_published ? 'Снять с публикации' : 'Опубликовать'}
          </button>
          <div className="flex-1" />
          <button
            onClick={handleSave}
            disabled={saving}
            className="bg-primary text-white px-4 py-2 rounded-md text-xs font-medium hover:bg-primary-hover disabled:opacity-50 transition-colors"
          >
            {saving ? 'Сохранение...' : 'Сохранить'}
          </button>
        </div>
      </div>

      {/* ─── Кнопка открытия сайдбара ─── */}
      {!sidebarOpen && (
        <button
          onClick={() => setSidebarOpen(true)}
          className="absolute top-4 left-4 z-30 bg-[#0d0d0d]/90 border border-edge rounded-lg p-2.5 text-gray-400 hover:text-gray-100 hover:bg-surface transition-colors shadow-lg backdrop-blur-sm"
          title="Открыть настройки"
        >
          <Settings className="h-5 w-5" />
        </button>
      )}

      {/* ─── Предпросмотр (iframe) ─── */}
      <div className="w-full h-full bg-gray-900">
        <iframe
          key={previewKey}
          src={`/sites/preview/${siteId}?v=${previewKey}`}
          className="w-full h-full border-0"
          title="Предпросмотр сайта"
        />
      </div>
    </div>
  );
}
