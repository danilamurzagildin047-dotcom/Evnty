import { useState, useEffect, useCallback } from 'react';
import { useGoogleFont } from '../useGoogleFont';
import { getSectionColors } from '../utils/contrastColor';

interface VisitkaGalleryProps {
  data: Record<string, unknown>;
}

export default function VisitkaGallery({ data }: VisitkaGalleryProps) {
  const title = (data.title as string) || 'Галерея';
  const images = (data.images as string[]) || [];
  const fontFamily = (data.font_family as string) || '';
  const bgColor = (data.bg_color as string) || '';

  useGoogleFont(fontFamily);
  const colors = getSectionColors(bgColor);

  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const close = useCallback(() => setLightboxIdx(null), []);
  const prev = useCallback(() => setLightboxIdx((i) => (i == null ? 0 : (i - 1 + images.length) % images.length)), [images.length]);
  const next = useCallback(() => setLightboxIdx((i) => (i == null ? 0 : (i + 1) % images.length)), [images.length]);

  useEffect(() => {
    if (lightboxIdx == null) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') prev();
      else if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [lightboxIdx, close, prev, next]);

  if (images.length === 0) return null;

  return (
    <>
      <section
        className="w-full"
        style={{ ...(bgColor ? { backgroundColor: bgColor } : {}) }}
      >
        <div
          className="max-w-5xl mx-auto px-6 py-16"
          style={{ ...(fontFamily ? { fontFamily } : {}) }}
        >
          <h2 className="text-3xl font-bold mb-6" style={{ color: colors ? colors.heading : '#f3f4f6' }}>{title}</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {images.map((url, idx) => (
              <button
                key={idx}
                onClick={() => setLightboxIdx(idx)}
                className="block w-full focus:outline-none group"
              >
                <img
                  src={url}
                  alt={`${title} ${idx + 1}`}
                  className="w-full h-48 object-cover rounded-xl shadow-sm transition-transform duration-200 group-hover:scale-[1.02] group-hover:shadow-lg"
                />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Lightbox */}
      {lightboxIdx !== null && (
        <div
          className="fixed inset-0 z-9999 flex items-center justify-center bg-black/90"
          onClick={close}
        >
          {/* Prev */}
          <button
            onClick={(e) => { e.stopPropagation(); prev(); }}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-white text-4xl leading-none hover:text-white/60 transition-colors px-50 py-100"
            aria-label="Предыдущее"
          >
            ‹
          </button>

          {/* Image */}
          <img
            src={images[lightboxIdx]}
            alt={`${title} ${lightboxIdx + 1}`}
            className="max-w-[90vw] max-h-[90vh] rounded-xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />

          {/* Next */}
          <button
            onClick={(e) => { e.stopPropagation(); next(); }}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-white text-4xl leading-none hover:text-white/60 transition-colors px-50 py-100"
            aria-label="Следующее"
          >
            ›
          </button>

          {/* Close */}
          <button
            onClick={close}
            className="absolute top-4 right-4 text-white text-2xl hover:text-white/60 transition-colors"
            aria-label="Закрыть"
          >
            ✕
          </button>

          {/* Counter */}
          <p className="absolute bottom-4 left-1/2 -translate-x-1/2 text-white/60 text-sm">
            {lightboxIdx + 1} / {images.length}
          </p>
        </div>
      )}
    </>
  );
}
