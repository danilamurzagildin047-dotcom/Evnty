import { useGoogleFont } from '../useGoogleFont';
import { getSectionColors } from '../utils/contrastColor';

type ImagePosition = 'left' | 'right' | 'top' | 'bottom';

interface VisitkaAboutProps {
  data: Record<string, unknown>;
}

export default function VisitkaAbout({ data }: VisitkaAboutProps) {
  const title = (data.title as string) || '';
  const text = (data.text as string) || '';
  const image = (data.image as string) || '';
  const imagePosition = ((data.image_position as ImagePosition) || 'right') satisfies ImagePosition;
  const imageSize = typeof data.image_size === 'number' ? data.image_size : 50;
  const fontFamily = (data.font_family as string) || '';
  const bgColor = (data.bg_color as string) || '';

  useGoogleFont(fontFamily);
  const colors = getSectionColors(bgColor);

  const textEl = text ? (
    <p className="leading-relaxed whitespace-pre-line" style={{ color: colors ? colors.body : '#9ca3af' }}>{text}</p>
  ) : null;

  const imgEl = image ? (
    <img src={image} alt={title} className="rounded-xl shadow-md object-cover" style={{ width: `${imageSize}%` }} />
  ) : null;

  const renderContent = () => {
    if (!image) return textEl;
    if (imagePosition === 'left') {
      return (
        <div className="grid md:grid-cols-2 gap-8 items-center">
          {imgEl}
          {textEl}
        </div>
      );
    }
    if (imagePosition === 'right') {
      return (
        <div className="grid md:grid-cols-2 gap-8 items-center">
          {textEl}
          {imgEl}
        </div>
      );
    }
    if (imagePosition === 'top') {
      return (
        <div className="flex flex-col gap-6 items-center">
          {imgEl}
          <div className="w-full">{textEl}</div>
        </div>
      );
    }
    // bottom
    return (
      <div className="flex flex-col gap-6 items-center">
        <div className="w-full">{textEl}</div>
        {imgEl}
      </div>
    );
  };

  return (
    <section
      className="w-full"
      style={{ ...(bgColor ? { backgroundColor: bgColor } : {}) }}
    >
      <div
        className="max-w-4xl mx-auto px-6 py-16"
        style={{ ...(fontFamily ? { fontFamily } : {}) }}
      >
        {title && (
          <h2 className="text-3xl font-bold mb-6" style={{ color: colors ? colors.heading : '#f3f4f6' }}>
            {title}
          </h2>
        )}
        {renderContent()}
      </div>
    </section>
  );
}
