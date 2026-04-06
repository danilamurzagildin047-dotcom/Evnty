import { useState } from 'react';
import { ChevronUp, ChevronDown, Pencil, Trash2 } from 'lucide-react';
import { isAxiosError } from 'axios';
import apiClient from '../../../api/client';
import type { SectionData } from '../SiteSettingsPage';
import HeroEditor from './editors/HeroEditor';
import AboutEditor from './editors/AboutEditor';
import EventsEditor from './editors/EventsEditor';
import ContactsEditor from './editors/ContactsEditor';
import GalleryEditor from './editors/GalleryEditor';

const SECTION_TYPES: Record<string, string> = {
  hero: 'Hero',
  about: 'Описание',
  events: 'Мероприятия',
  contacts: 'Контакты',
  gallery: 'Галерея',
};

interface SectionEditorProps {
  siteId: string;
  sections: SectionData[];
  onUpdate: () => void;
}

export default function SectionEditor({ siteId, sections, onUpdate }: SectionEditorProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const toggleExpanded = (id: string) =>
    setExpandedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');

  const handleAdd = async (type: string) => {
    setAdding(true);
    setError('');
    try {
      await apiClient.post(`/pages/config/${siteId}/sections`, {
        type,
        order: sections.length,
        data: getDefaultData(type),
      });
      onUpdate();
    } catch (err) {
      if (isAxiosError(err)) {
        setError(err.response?.data?.detail || 'Ошибка добавления');
      }
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (sectionId: string) => {
    try {
      await apiClient.delete(`/pages/config/${siteId}/sections/${sectionId}`);
      onUpdate();
    } catch (err) {
      if (isAxiosError(err)) {
        setError(err.response?.data?.detail || 'Ошибка удаления');
      }
    }
  };

  const handleUpdateSection = async (sectionId: string, data: Record<string, unknown>) => {
    try {
      await apiClient.put(`/pages/config/${siteId}/sections/${sectionId}`, { data });
      onUpdate();
    } catch (err) {
      if (isAxiosError(err)) {
        setError(err.response?.data?.detail || 'Ошибка обновления');
      }
    }
  };

  const handleToggle = async (sectionId: string, enabled: boolean) => {
    try {
      await apiClient.put(`/pages/config/${siteId}/sections/${sectionId}`, { enabled });
      onUpdate();
    } catch {
      // ignore
    }
  };

  const handleMove = async (from: number, to: number) => {
    const newOrder = [...sections];
    const [moved] = newOrder.splice(from, 1);
    newOrder.splice(to, 0, moved);
    try {
      await apiClient.put(`/pages/config/${siteId}/sections/reorder`, {
        ids: newOrder.map((s) => s.id),
      });
      onUpdate();
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-3">
      {error && (
        <div className="bg-red-500/10 text-red-400 text-sm px-4 py-2 rounded-lg">{error}</div>
      )}

      {sections.map((section, idx) => (
        <div
          key={section.id}
          className="border border-edge rounded-lg overflow-hidden"
        >
          <div className="flex items-center justify-between px-3 py-3 bg-base">
            <div className="flex items-center gap-2">
              <div className="flex flex-col">
                <button
                  onClick={() => handleMove(idx, idx - 1)}
                  disabled={idx === 0}
                  className="text-gray-500 hover:text-gray-300 disabled:opacity-20 disabled:hover:text-gray-500"
                >
                  <ChevronUp className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => handleMove(idx, idx + 1)}
                  disabled={idx === sections.length - 1}
                  className="text-gray-500 hover:text-gray-300 disabled:opacity-20 disabled:hover:text-gray-500"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
              </div>
              <span className="text-sm font-medium text-gray-300">
                {SECTION_TYPES[section.type] || section.type}
              </span>
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={section.enabled}
                  onChange={(e) => handleToggle(section.id, e.target.checked)}
                  className="w-4 h-4 text-purple-400 rounded"
                />
                <span className="text-xs text-gray-500">Вкл</span>
              </label>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => toggleExpanded(section.id)}
                className={`transition-colors ${expandedIds.has(section.id) ? 'text-purple-300' : 'text-purple-400 hover:text-purple-300'}`}
                title="Редактировать"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                onClick={() => handleDelete(section.id)}
                className="text-red-500 hover:text-red-400 transition-colors"
                title="Удалить"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {expandedIds.has(section.id) && (
            <div className="p-4 border-t border-edge">
              {renderEditor(section, siteId, (data) => handleUpdateSection(section.id, data))}
            </div>
          )}
        </div>
      ))}

      {/* Добавление секции */}
      <div className="border-2 border-dashed border-edge-strong rounded-lg p-4">
        <p className="text-sm text-gray-500 mb-3">Добавить секцию</p>
        <div className="flex flex-wrap gap-2">
          {Object.entries(SECTION_TYPES).map(([type, label]) => (
            <button
              key={type}
              onClick={() => handleAdd(type)}
              disabled={adding}
              className="px-3 py-1.5 bg-muted text-gray-300 text-sm rounded-lg hover:bg-surface-hover transition-colors disabled:opacity-50"
            >
              + {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function renderEditor(
  section: SectionData,
  siteId: string,
  onSave: (data: Record<string, unknown>) => void,
) {
  const data = (section.data || {}) as Record<string, unknown>;
  switch (section.type) {
    case 'hero':
      return <HeroEditor data={data} siteId={siteId} onSave={onSave} />;
    case 'about':
      return <AboutEditor data={data} siteId={siteId} onSave={onSave} />;
    case 'events':
      return <EventsEditor data={data} onSave={onSave} />;
    case 'contacts':
      return <ContactsEditor data={data} onSave={onSave} />;
    case 'gallery':
      return <GalleryEditor data={data} siteId={siteId} onSave={onSave} />;
    default:
      return <p className="text-gray-400 text-sm">Неизвестный тип секции</p>;
  }
}

function getDefaultData(type: string): Record<string, unknown> {
  switch (type) {
    case 'hero':
      return { title: '', subtitle: '', title_font: 'Inter', title_size: 48, subtitle_font: 'Inter', subtitle_size: 20, media_type: 'none', bg_image: '', bg_video: '', overlay_opacity: 40, hero_height: 50, content_width: 60 };
    case 'about':
      return { title: 'О нас', text: '', image: '' };
    case 'events':
      return { title: 'Мероприятия', show_map: true, show_filters: false, show_list: true, map_position: 'left', font_family: 'Inter' };
    case 'contacts':
      return { email: '', phone: '', address: '', social_links: {} };
    case 'gallery':
      return { title: 'Галерея', images: [] };
    default:
      return {};
  }
}
