import { useState, useEffect, useCallback, useRef } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useParams, useNavigate } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { isAxiosError } from 'axios';
import apiClient from '../../api/client';
import ColorPicker from './components/ColorPicker';
import EmbedCodeGenerator from './components/EmbedCodeGenerator';
import WidgetPreview from './components/WidgetPreview';
import WidgetEventsTab from './components/WidgetEventsTab';

interface WidgetConfig {
  id: string;
  name: string;
  primary_color: string;
  secondary_color: string;
  marker_color: string | null;
  theme: string;
  font_family: string;
  enabled_filters: string[];
  show_list: boolean;
  show_search: boolean;
  show_map: boolean;
  layout: string;
  map_height: number;
  map_type: string;
  cluster_grid_size: number;
  event_card_style: string;
  card_border_radius: number;
  card_shadow: string;
  show_price: boolean;
  show_date: boolean;
  show_image: boolean;
  date_format: string;
  event_link_target: string;
  events_per_page: number;
  default_sort: string;
  list_display: string;
  header_text: string | null;
  search_placeholder: string | null;
  show_more_url: string | null;
  allowed_domains: string[];
  embed_api_key: string | null;
  event_ids: string[] | null;
  max_events: number;
  border_radius: number;
  custom_css: string | null;
  created_at: string;
  updated_at: string | null;
}

const AVAILABLE_FILTERS = [
  { key: 'date', label: 'Дата' },
  { key: 'category', label: 'Категория' },
  { key: 'price', label: 'Цена' },
  { key: 'city', label: 'Город' },
];

const widgetSchema = z.object({
  name: z.string().min(1, 'Укажите название').max(100),
  primary_color: z.string(),
  secondary_color: z.string(),
  theme: z.string(),
  font_family: z.string(),
  enabled_filters: z.array(z.string()),
  show_search: z.boolean(),
  show_map: z.boolean(),
  layout: z.string(),
  map_height: z.number().min(200).max(800),
  event_card_style: z.string(),
  card_border_radius: z.number().min(0).max(24),
  card_shadow: z.string(),
  show_price: z.boolean(),
  show_date: z.boolean(),
  show_image: z.boolean(),
  date_format: z.string(),
  event_link_target: z.string(),
  events_per_page: z.number().min(1).max(100),
  default_sort: z.string(),
  list_display: z.string(),
  header_text: z.string(),
  show_more_url: z.string(),
  allowed_domains_text: z.string().refine(
    (val) => val.split('\n').map((d) => d.trim()).filter(Boolean).length > 0,
    'Укажите хотя бы один разрешенный домен',
  ),
});

type WidgetForm = z.infer<typeof widgetSchema>;

const DEFAULT_VALUES: WidgetForm = {
  name: 'Мой виджет',
  primary_color: '#ffffff',
  secondary_color: '#3498db',
  theme: 'light',
  font_family: 'system',
  enabled_filters: ['date', 'category', 'city', 'price'],
  show_search: true,
  show_map: true,
  layout: 'vertical',
  map_height: 400,
  event_card_style: 'compact',
  card_border_radius: 8,
  card_shadow: 'soft',
  show_price: true,
  show_date: true,
  show_image: false,
  date_format: 'short',
  event_link_target: '_blank',
  events_per_page: 20,
  default_sort: 'date_asc',
  list_display: 'scroll',
  header_text: '',
  show_more_url: '',
  allowed_domains_text: '',
};

export default function WidgetSettingsPage() {
  const { widgetId } = useParams<{ widgetId: string }>();
  const navigate = useNavigate();
  const [config, setConfig] = useState<WidgetConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const savedFormValues = useRef<WidgetForm | null>(null);
  const savedSectionTitle = useRef(true);
  const savedSectionEvents = useRef(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [activeTab, setActiveTab] = useState<'settings' | 'events' | 'embed'>('settings');
  const [previewRefreshKey, setPreviewRefreshKey] = useState(0);
  const [sectionTitle, setSectionTitle] = useState(true);
  const [sectionEvents, setSectionEvents] = useState(true);

  const { register, handleSubmit, setValue, getValues, control, reset, formState: { errors: formErrors, isDirty } } = useForm<WidgetForm>({
    resolver: zodResolver(widgetSchema),
    defaultValues: DEFAULT_VALUES,
  });

  const watchedValues = useWatch({ control });

  const fetchConfig = useCallback(async () => {
    if (!widgetId) { setLoading(false); return; }
    try {
      const { data } = await apiClient.get<WidgetConfig>(`/widgets/config/${widgetId}`);
      setConfig(data);
      setSectionTitle(data.header_text !== null && data.header_text !== undefined);
      setSectionEvents(data.show_list !== false);
      savedSectionTitle.current = data.header_text !== null && data.header_text !== undefined;
      savedSectionEvents.current = data.show_list !== false;
      const formValues: WidgetForm = {
        name: data.name || 'Мой виджет',
        primary_color: data.primary_color || '#ffffff',
        secondary_color: data.secondary_color || '#3498db',
        theme: data.theme || 'light',
        font_family: data.font_family || 'system',
        enabled_filters: data.enabled_filters || [],
        show_search: data.show_search,
        show_map: data.show_map ?? true,
        layout: data.layout || 'vertical',
        map_height: data.map_height || 400,
        event_card_style: data.event_card_style || 'compact',
        card_border_radius: data.card_border_radius ?? 8,
        card_shadow: data.card_shadow || 'soft',
        show_price: data.show_price ?? true,
        show_date: data.show_date ?? true,
        show_image: data.show_image ?? false,
        date_format: data.date_format || 'short',
        event_link_target: data.event_link_target || '_blank',
        events_per_page: data.events_per_page || 20,
        default_sort: data.default_sort || 'date_asc',
        list_display: data.list_display || 'scroll',
        header_text: data.header_text || '',
        show_more_url: data.show_more_url || '',
        allowed_domains_text: (data.allowed_domains || []).join('\n'),
      };
      savedFormValues.current = formValues;
      reset(formValues);
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 404) {
        navigate('/admin/widgets');
      } else {
        setError('Ошибка загрузки конфигурации');
      }
    } finally {
      setLoading(false);
    }
  }, [reset, widgetId, navigate]);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  const onSubmit = async (formData: WidgetForm) => {
    setSaving(true);
    setError('');
    setSuccess('');

    const allowedDomains = formData.allowed_domains_text
      .split('\n')
      .map((d) => d.trim())
      .filter(Boolean);

    const { allowed_domains_text: _, ...rest } = formData;
    const payload = {
      ...rest,
      header_text: sectionTitle ? (rest.header_text || null) : null,
      show_list: sectionEvents,
      list_display: rest.list_display,
      show_more_url: rest.show_more_url || null,
      allowed_domains: allowedDomains,
    };

    try {
      if (config && widgetId) {
        const { data } = await apiClient.put<WidgetConfig>(`/widgets/config/${widgetId}`, payload);
        setConfig(data);
      } else {
        const { data } = await apiClient.post<WidgetConfig>('/widgets/config/', payload);
        setConfig(data);
        if (data.id) navigate(`/admin/widgets/${data.id}`, { replace: true });
      }
      setSuccess('Настройки сохранены');
      setPreviewRefreshKey((k) => k + 1);
      savedSectionTitle.current = sectionTitle;
      savedSectionEvents.current = sectionEvents;
      const currentValues = getValues();
      savedFormValues.current = currentValues;
      reset(currentValues);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      if (isAxiosError(err)) {
        const detail = err.response?.data?.detail;
        if (typeof detail === 'string') {
          setError(detail);
        } else if (Array.isArray(detail)) {
          setError(detail.map((e: { msg?: string }) => e.msg || '').filter(Boolean).join('; ') || 'Ошибка сохранения');
        } else {
          setError('Ошибка сохранения');
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleFilter = (key: string) => {
    const current = getValues('enabled_filters');
    setValue(
      'enabled_filters',
      current.includes(key) ? current.filter((f) => f !== key) : [...current, key],
      { shouldDirty: true },
    );
  };

  const hasChanges = isDirty || sectionTitle !== savedSectionTitle.current || sectionEvents !== savedSectionEvents.current;

  const previewDraft: Record<string, unknown> = {
    primary_color: watchedValues.primary_color,
    secondary_color: watchedValues.secondary_color,
    theme: watchedValues.theme,
    font_family: watchedValues.font_family,
    enabled_filters: watchedValues.enabled_filters,
    show_search: watchedValues.show_search,
    show_map: watchedValues.show_map,
    layout: watchedValues.layout,
    map_height: watchedValues.map_height,
    event_card_style: watchedValues.event_card_style,
    card_border_radius: watchedValues.card_border_radius,
    card_shadow: watchedValues.card_shadow,
    show_price: watchedValues.show_price,
    show_date: watchedValues.show_date,
    show_image: watchedValues.show_image,
    date_format: watchedValues.date_format,
    event_link_target: watchedValues.event_link_target,
    events_per_page: watchedValues.events_per_page,
    default_sort: watchedValues.default_sort,
    list_display: watchedValues.list_display,
    header_text: sectionTitle ? (watchedValues.header_text ?? '') : null,
    show_more_url: watchedValues.show_more_url || null,
    show_list: sectionEvents,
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
        <button
        onClick={() => navigate('/admin/widgets')}
        className="top-6 z-20 text-gray-500 hover:text-gray-300 text-sm"
      >
        ← Назад
      </button>
        <h1 className="text-2xl font-bold text-gray-100">{config?.name || 'Виджет'}</h1>
      </div>

      {/* Tabs */}
      <div className="border-b border-edge">
        <nav className="flex gap-8">
          {([
            { key: 'settings' as const, label: 'Настройки виджета' },
            { key: 'events' as const, label: 'Мероприятия' },
            { key: 'embed' as const, label: 'Код встраивания' },
          ]).map((tab) => (
            <button
              key={tab.key}
              onClick={() => {
                if (activeTab === 'settings' && tab.key !== 'settings' && hasChanges) {
                  if (savedFormValues.current) reset(savedFormValues.current);
                  setSectionTitle(savedSectionTitle.current);
                  setSectionEvents(savedSectionEvents.current);
                }
                setActiveTab(tab.key);
              }}
              className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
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

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {success && (
        <div className="bg-green-500/10 border border-green-500/20 text-green-400 px-4 py-3 rounded-lg">
          {success}
        </div>
      )}

      {/* Settings Tab */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-6">
            {/* ── 0. Название виджета ── */}
            <div className='pl-6'>
              <div className="pb-6 border-b border-edge-strong">
                <h3 className="text-sm font-semibold text-gray-100">Название виджета</h3>
                <div className="mt-4">
                  <input
                    type="text"
                    {...register('name')}
                    placeholder="Мой виджет"
                    maxLength={100}
                    className="w-full px-3 py-2 border border-edge-strong rounded-lg text-sm focus:ring-2 focus:ring-primary focus:border-primary"
                  />
                  {formErrors.name && (
                    <p className="text-red-500 text-sm mt-1">{formErrors.name.message}</p>
                  )}
                </div>
              </div>
            </div>

            {/* ── 1. Настройка цветов ── */}
            <div className='pl-6'>
              <div className="pb-6 border-b border-edge-strong">
                <h3 className="text-sm font-semibold text-gray-100">Настройка цветов</h3>
                <div className="space-y-4 mt-4">
                  <ColorPicker value={watchedValues.primary_color ?? '#ffffff'} onChange={(v) => setValue('primary_color', v, { shouldDirty: true })} label="Основной цвет (фон виджета)" />
                  <ColorPicker value={watchedValues.secondary_color ?? '#3498db'} onChange={(v) => setValue('secondary_color', v, { shouldDirty: true })} label="Второстепенный цвет (акцент, маркеры)" />
                </div>
              </div>
            </div>

            {/* ── 1.5. Настройка шрифтов ── */}
            <div className='pl-6'>
              <div className="pb-6 border-b border-edge-strong">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-gray-100">Настройка шрифтов</h3>
                </div>
                <div className="mt-4">
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">Шрифт</label>
                  <select
                    {...register('font_family')}
                    className="w-full px-3 py-2 border border-edge-strong rounded-lg text-sm focus:ring-2 focus:ring-primary focus:border-primary"
                  >
                    <option value="system">Системный</option>
                    <option value="roboto">Roboto</option>
                    <option value="inter">Inter</option>
                    <option value="montserrat">Montserrat</option>
                    <option value="open-sans">Open Sans</option>
                    <option value="lato">Lato</option>
                    <option value="nunito">Nunito</option>
                    <option value="raleway">Raleway</option>
                    <option value="pt-sans">PT Sans</option>
                    <option value="source-sans">Source Sans 3</option>
                    <option value="ubuntu">Ubuntu</option>
                  </select>
                </div>
              </div>
            </div>

            {/* ── 2. Заголовок виджета ── */}
            <div className='pl-6'>
            <div className={`pb-6 border-b border-edge-strong transition-opacity ${sectionTitle ? '' : 'opacity-50 pointer-events-none'}`}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-100">Заголовок виджета</h3>
                <button
                  type="button"
                  onClick={() => setSectionTitle(!sectionTitle)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors pointer-events-auto ${sectionTitle ? 'bg-primary' : 'bg-gray-700'}`}
                >
                  <span className={`inline-block h-4 w-4 rounded-full bg-surface transition-transform ${sectionTitle ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
              </div>
              <div className="mt-4">
                <input
                  type="text"
                  {...register('header_text')}
                  placeholder="Ближайшие мероприятия"
                  maxLength={100}
                  className="w-full px-3 py-2 border border-edge-strong rounded-lg text-sm focus:ring-2 focus:ring-primary focus:border-primary"
                />
              </div>
            </div>
            </div>

            {/* ── 3. Поиск и фильтры ── */}
            <div className='pl-6'>
            <div className={`pb-6 border-b border-edge-strong transition-opacity ${watchedValues.show_search ? '' : 'opacity-50 pointer-events-none'}`}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-100">Поиск и фильтры</h3>
                <button
                  type="button"
                  onClick={() => setValue('show_search', !watchedValues.show_search, { shouldDirty: true })}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors pointer-events-auto ${watchedValues.show_search ? 'bg-primary' : 'bg-gray-700'}`}
                >
                  <span className={`inline-block h-4 w-4 rounded-full bg-surface transition-transform ${watchedValues.show_search ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
              </div>
              <div className="space-y-3 mt-4">
                {AVAILABLE_FILTERS.map((filter) => (
                  <label key={filter.key} className="flex items-center justify-between cursor-pointer">
                    <span className="text-sm font-medium text-gray-300">{filter.label}</span>
                    <button
                      type="button"
                      onClick={() => toggleFilter(filter.key)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${(watchedValues.enabled_filters ?? []).includes(filter.key) ? 'bg-primary' : 'bg-gray-700'}`}
                    >
                      <span className={`inline-block h-4 w-4 rounded-full bg-surface transition-transform ${(watchedValues.enabled_filters ?? []).includes(filter.key) ? 'translate-x-6' : 'translate-x-1'}`} />
                    </button>
                  </label>
                ))}
              </div>
            </div>
            </div>

            {/* ── 4. Настройки карты ── */}
            <div className='pl-6'>
            <div className={`pb-6 border-b border-edge-strong transition-opacity ${watchedValues.show_map ? '' : 'opacity-50 pointer-events-none'}`}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-100">Настройки карты</h3>
                <button
                  type="button"
                  onClick={() => setValue('show_map', !watchedValues.show_map, { shouldDirty: true })}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors pointer-events-auto ${watchedValues.show_map ? 'bg-primary' : 'bg-gray-700'}`}
                >
                  <span className={`inline-block h-4 w-4 rounded-full bg-surface transition-transform ${watchedValues.show_map ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
              </div>
              <div className="space-y-4 mt-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">Тема карты</label>
                  <select
                    {...register('theme')}
                    className="w-full px-3 py-2 border border-edge-strong rounded-lg text-sm focus:ring-2 focus:ring-primary focus:border-primary"
                  >
                    <option value="light">Светлая</option>
                    <option value="dark">Тёмная</option>
                  </select>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-sm font-medium text-gray-300">Высота карты</label>
                    <span className="text-sm text-gray-400">{watchedValues.map_height}px</span>
                  </div>
                  <input
                    type="range"
                    min={200}
                    max={800}
                    step={10}
                    {...register('map_height', { valueAsNumber: true })}
                    className="w-full accent-primary"
                  />
                  <div className="flex justify-between text-xs text-gray-500 mt-1">
                    <span>200px</span>
                    <span>800px</span>
                  </div>
                </div>
              </div>
            </div>
            </div>

            {/* ── 5. Настройка событий ── */}
            <div className='pl-6'>
            <div className={`pb-6 border-b border-edge-strong transition-opacity ${sectionEvents ? '' : 'opacity-50 pointer-events-none'}`}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-100">Настройка событий</h3>
                <button
                  type="button"
                  onClick={() => setSectionEvents(!sectionEvents)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors pointer-events-auto ${sectionEvents ? 'bg-primary' : 'bg-gray-700'}`}
                >
                  <span className={`inline-block h-4 w-4 rounded-full bg-surface transition-transform ${sectionEvents ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
              </div>
              <div className="mt-4 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">Раскладка виджета</label>
                  <select
                    {...register('layout')}
                    className="w-full px-3 py-2 border border-edge-strong rounded-lg text-sm focus:ring-2 focus:ring-primary focus:border-primary"
                  >
                    <option value="vertical">Карта сверху</option>
                    <option value="map_bottom">Карта снизу</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">Отображение списка событий</label>
                  <select
                    {...register('list_display')}
                    className="w-full px-3 py-2 border border-edge-strong rounded-lg text-sm focus:ring-2 focus:ring-primary focus:border-primary"
                  >
                    <option value="scroll">Со скроллом (фиксированная высота)</option>
                    <option value="full">Полностью (показать все события)</option>
                  </select>
                </div>
                <p className="text-xs text-gray-500">
                  Если событий много, рекомендуется использовать скролл — длинный список может занять много места на странице.
                </p>
              </div>
            </div>
            </div>

          </div>

          {/* Preview */}
          <div className="lg:sticky lg:top-6 h-fit flex flex-col gap-3">
            <WidgetPreview
              widgetId={widgetId}
              refreshKey={previewRefreshKey}
              previewDraft={previewDraft}
            />
          </div>
        </div>
      )}

      {/* Events Tab */}
      {activeTab === 'events' && widgetId && (
        <WidgetEventsTab widgetId={widgetId} />
      )}

      {/* Embed Code Tab */}
      {activeTab === 'embed' && (
        <EmbedCodeGenerator
          widgetId={widgetId}
          allowedDomainsText={getValues('allowed_domains_text')}
          onDomainsChange={(text) => setValue('allowed_domains_text', text, { shouldDirty: true })}
          domainsError={formErrors.allowed_domains_text?.message}
          onSave={handleSubmit(onSubmit)}
          saving={saving}
        />
      )}

      {/* Fixed bottom action bar */}
      {hasChanges && activeTab === 'settings' && (
      <div className="fixed bottom-0 left-64 right-0 z-30 pointer-events-none">
        <div className="flex justify-start p-4 pointer-events-auto">
          <div className="flex items-center gap-3 bg-black/60 backdrop-blur-sm px-4 py-3 rounded-xl border border-white/10 shadow-lg">
            <button
              onClick={handleSubmit(onSubmit)}
              disabled={saving}
              className="bg-primary text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-primary-hover disabled:opacity-50 transition-colors"
            >
              {saving ? 'Сохранение...' : 'Сохранить'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (savedFormValues.current) reset(savedFormValues.current);
                setSectionTitle(savedSectionTitle.current);
                setSectionEvents(savedSectionEvents.current);
              }}
              disabled={saving}
              className="bg-white/10 text-gray-300 px-5 py-2 rounded-lg text-sm font-medium hover:bg-white/20 disabled:opacity-50 transition-colors"
            >
              Отменить
            </button>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
