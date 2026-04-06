import { useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import apiClient from '../../api/client';
import VisitkaHero from './sections/VisitkaHero';
import VisitkaAbout from './sections/VisitkaAbout';
import VisitkaEvents from './sections/VisitkaEvents';
import VisitkaContacts from './sections/VisitkaContacts';
import VisitkaGallery from './sections/VisitkaGallery';
import TicketSection from './sections/TicketSection';

interface SectionData {
  type: string;
  enabled: boolean;
  data: Record<string, unknown>;
}

interface PageData {
  tenant_id: string;
  theme: string;
  primary_color: string;
  font_family: string;
  meta_title: string;
  meta_description: string;
  custom_css: string | null;
  event_ids: string[] | null;
  sections: SectionData[];
}

interface VisitkaPageProps {
  slug?: string;
  previewId?: string;
}

export default function VisitkaPage({ slug: propSlug, previewId: propPreviewId }: VisitkaPageProps) {
  const { slug: paramSlug, previewId: paramPreviewId } = useParams<{ slug?: string; previewId?: string }>();
  const slug = propSlug || paramSlug || '';
  const previewId = propPreviewId || paramPreviewId || '';
  const isPreview = !!previewId;
  const [page, setPage] = useState<PageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!slug && !previewId) return;
    setLoading(true);
    const url = previewId
      ? `/pages/config/${previewId}/preview`
      : `/pages/by-subdomain/${slug}`;
    apiClient
      .get<PageData>(url)
      .then((res) => setPage(res.data))
      .catch(() => setError('Страница не найдена'))
      .finally(() => setLoading(false));
  }, [slug, previewId]);

  useEffect(() => {
    if (!page) return;
    if (page.meta_title) document.title = page.meta_title;
    const desc = document.querySelector('meta[name="description"]');
    if (desc && page.meta_description) {
      desc.setAttribute('content', page.meta_description);
    }
  }, [page]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (error || !page) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-500">
        <p>{error || 'Страница не найдена'}</p>
      </div>
    );
  }

  const enabledSections = page.sections.filter((s) => s.enabled);

  return (
    <div
      className="min-h-screen"
      style={{ backgroundColor: page.primary_color }}
    >
      {page.custom_css && <style>{page.custom_css}</style>}
      {enabledSections.map((section, idx) => (
        <div key={idx}>{renderSection(section, page.primary_color, page.tenant_id, page.event_ids, isPreview)}</div>
      ))}
      {enabledSections.length === 0 && (
        <div className="min-h-screen flex items-center justify-center text-gray-400">
          <p>Страница пока пуста</p>
        </div>
      )}
    </div>
  );
}

function renderSection(section: SectionData, primaryColor: string, tenantId?: string, eventIds?: string[] | null, previewMode?: boolean) {
  const data = section.data || {};
  switch (section.type) {
    case 'hero':
      return <VisitkaHero data={data} primaryColor={primaryColor} />;
    case 'about':
      return <VisitkaAbout data={data} />;
    case 'events':
      return <VisitkaEvents data={data} tenantId={tenantId} eventIds={eventIds || null} previewMode={previewMode} />;
    case 'contacts':
      return <VisitkaContacts data={data} />;
    case 'gallery':
      return <VisitkaGallery data={data} />;
    case 'tickets':
      return <TicketSection data={data} primaryColor={primaryColor} previewMode={previewMode} />;
    default:
      return null;
  }
}
