import { useGoogleFont } from '../useGoogleFont';
import { getSectionColors } from '../utils/contrastColor';

interface VisitkaHeroProps {
  data: Record<string, unknown>;
  primaryColor: string;
}

function normalizeViewportSize(value: unknown, fallback: number) {
  const parsedValue = typeof value === 'number' ? value : Number(value);
  const numericValue = Number.isFinite(parsedValue) ? parsedValue : fallback;
  const normalizedValue = numericValue > 100 ? fallback : numericValue;
  return Math.min(100, Math.max(30, normalizedValue));
}

export default function VisitkaHero({ data, primaryColor }: VisitkaHeroProps) {
  const title = (data.title as string) || '';
  const subtitle = (data.subtitle as string) || '';
  const titleFont = (data.title_font as string) || 'Inter';
  const titleSize = (data.title_size as number) || 48;
  const subtitleFont = (data.subtitle_font as string) || 'Inter';
  const subtitleSize = (data.subtitle_size as number) || 20;
  const mediaType = (data.media_type as string) || 'none';
  const bgImage = (data.bg_image as string) || '';
  const bgVideo = (data.bg_video as string) || '';
  const bgColor = (data.bg_color as string) || '';
  const overlayOpacity = (data.overlay_opacity as number) ?? 40;
  const heroHeight = normalizeViewportSize(data.hero_height, 50);
  const contentWidth = normalizeViewportSize(data.content_width, 60);

  useGoogleFont(titleFont);
  useGoogleFont(subtitleFont);

  // Support both old (image_url/image_file) and new (image) format
  const isImage = (mediaType === 'image' || mediaType.startsWith('image_')) && bgImage;
  const isVideo = (mediaType === 'video' || mediaType.startsWith('video_')) && bgVideo;
  const hasOverlay = (isImage || isVideo) && overlayOpacity > 0;

  // For plain bg (no media), compute contrast text color
  const hasMedia = isImage || isVideo;
  const plainBg = !hasMedia ? ((mediaType === 'none' && bgColor) ? bgColor : primaryColor) : '';
  const sectionColors = !hasMedia ? getSectionColors(plainBg) : null;
  const textColor = sectionColors ? sectionColors.heading : '#ffffff';
  const subtitleColor = sectionColors ? sectionColors.body : 'rgba(255,255,255,0.85)';

  return (
    <section
      className="w-full"
      style={{
        backgroundColor: (mediaType === 'none' && bgColor) ? bgColor : primaryColor,
      }}
    >
      <div
        className="relative flex items-center justify-center overflow-hidden mx-auto"
        style={{
          backgroundImage: isImage ? `url(${bgImage})` : undefined,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          minHeight: `${heroHeight}vh`,
          width: `${contentWidth}vw`,
        }}
      >
        {isVideo && (
          <video
            autoPlay
            muted
            loop
            playsInline
            className="absolute inset-0 w-full h-full object-cover"
          >
            <source src={bgVideo} />
          </video>
        )}

        {hasOverlay && (
          <div
            className="absolute inset-0"
            style={{ backgroundColor: `rgba(0,0,0,${overlayOpacity / 100})` }}
          />
        )}

        <div className="relative z-10 px-6 text-center w-full">
          {title && (
            <h1
              className="font-bold mb-4"
              style={{ fontFamily: titleFont, fontSize: `${titleSize}px`, color: textColor }}
            >
              {title}
            </h1>
          )}
          {subtitle && (
            <p
              className="mb-6"
              style={{ fontFamily: subtitleFont, fontSize: `${subtitleSize}px`, color: subtitleColor }}
            >
              {subtitle}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
