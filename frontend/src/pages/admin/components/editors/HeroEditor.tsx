import { useState, useRef } from 'react';
import { Upload, X, Link } from 'lucide-react';
import apiClient from '../../../../api/client';
import { FONT_OPTIONS } from './fontOptions';
import ColorPicker from '../ColorPicker';

interface HeroEditorProps {
  data: Record<string, unknown>;
  siteId: string;
  onSave: (data: Record<string, unknown>) => void;
}

type MediaType = 'none' | 'image' | 'video';

function normalizeViewportSize(value: unknown, fallback: number) {
  const parsedValue = typeof value === 'number' ? value : Number(value);
  const numericValue = Number.isFinite(parsedValue) ? parsedValue : fallback;
  const normalizedValue = numericValue > 100 ? fallback : numericValue;
  return Math.min(100, Math.max(30, normalizedValue));
}

export default function HeroEditor({ data, siteId, onSave }: HeroEditorProps) {
  const [title, setTitle] = useState((data.title as string) || '');
  const [subtitle, setSubtitle] = useState((data.subtitle as string) || '');

  // Шрифты
  const [titleFont, setTitleFont] = useState((data.title_font as string) || 'Inter');
  const [titleSize, setTitleSize] = useState((data.title_size as number) || 48);
  const [subtitleFont, setSubtitleFont] = useState((data.subtitle_font as string) || 'Inter');
  const [subtitleSize, setSubtitleSize] = useState((data.subtitle_size as number) || 20);

  // Media — unified: 'none' | 'image' | 'video'
  const savedType = (data.media_type as string) || 'none';
  const normalised = savedType.startsWith('image') ? 'image' : savedType.startsWith('video') ? 'video' : 'none';
  const [mediaType, setMediaType] = useState<MediaType>(normalised as MediaType);
  const [bgImage, setBgImage] = useState((data.bg_image as string) || '');
  const [bgVideo, setBgVideo] = useState((data.bg_video as string) || '');
  const [bgColor, setBgColor] = useState((data.bg_color as string) || '');
  const [overlayOpacity, setOverlayOpacity] = useState((data.overlay_opacity as number) ?? 40);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  // Layout
  const [heroHeight, setHeroHeight] = useState(normalizeViewportSize(data.hero_height, 50));
  const [contentWidth, setContentWidth] = useState(normalizeViewportSize(data.content_width, 60));

  const handleUpload = async (file: File) => {
    setUploading(true);
    setUploadError('');
    try {
      const form = new FormData();
      form.append('file', file);
      const { data: res } = await apiClient.post<{ url: string }>(
        `/pages/config/${siteId}/media`,
        form,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      if (mediaType === 'image') setBgImage(res.url);
      else setBgVideo(res.url);
    } catch {
      setUploadError('Ошибка загрузки файла');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = () => {
    onSave({
      title,
      subtitle,
      title_font: titleFont,
      title_size: titleSize,
      subtitle_font: subtitleFont,
      subtitle_size: subtitleSize,
      media_type: mediaType,
      bg_image: mediaType === 'image' ? bgImage : '',
      bg_video: mediaType === 'video' ? bgVideo : '',
      bg_color: mediaType === 'none' ? bgColor : '',
      overlay_opacity: overlayOpacity,
      hero_height: heroHeight,
      content_width: contentWidth,
    });
  };

  const currentUrl = mediaType === 'image' ? bgImage : bgVideo;
  const setCurrentUrl = mediaType === 'image' ? setBgImage : setBgVideo;

  return (
    <div className="space-y-4">
      {/* Заголовок */}
      <div className="space-y-2">
        <label className="block text-xs font-medium text-gray-300">Заголовок</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full border border-edge-strong rounded-md px-2.5 py-1.5 text-sm bg-transparent text-gray-100"
          placeholder="Главный заголовок"
        />
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Шрифт</label>
            <select
              value={titleFont}
              onChange={(e) => setTitleFont(e.target.value)}
              className="w-full border border-edge-strong rounded-md px-2 py-1.5 text-xs bg-transparent text-gray-100"
            >
              {FONT_OPTIONS.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Размер (px)</label>
            <input
              type="number"
              min={16} max={120} step={1}
              value={titleSize}
              onChange={(e) => setTitleSize(Number(e.target.value))}
              className="w-full border border-edge-strong rounded-md px-2 py-1.5 text-xs bg-transparent text-gray-100"
            />
          </div>
        </div>
      </div>

      {/* Подзаголовок */}
      <div className="space-y-2">
        <label className="block text-xs font-medium text-gray-300">Подзаголовок</label>
        <input
          type="text"
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
          className="w-full border border-edge-strong rounded-md px-2.5 py-1.5 text-sm bg-transparent text-gray-100"
          placeholder="Описание"
        />
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Шрифт</label>
            <select
              value={subtitleFont}
              onChange={(e) => setSubtitleFont(e.target.value)}
              className="w-full border border-edge-strong rounded-md px-2 py-1.5 text-xs bg-transparent text-gray-100"
            >
              {FONT_OPTIONS.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Размер (px)</label>
            <input
              type="number"
              min={12} max={60} step={1}
              value={subtitleSize}
              onChange={(e) => setSubtitleSize(Number(e.target.value))}
              className="w-full border border-edge-strong rounded-md px-2 py-1.5 text-xs bg-transparent text-gray-100"
            />
          </div>
        </div>
      </div>

      {/* Медиа */}
      <div className="border-t border-edge pt-3 space-y-3">
        <label className="block text-xs font-medium text-gray-300">Фон</label>
        <div className="grid grid-cols-3 gap-1">
          {([
            { value: 'none' as MediaType, label: 'Нет' },
            { value: 'image' as MediaType, label: 'Фото' },
            { value: 'video' as MediaType, label: 'Видео' },
          ]).map((opt) => (
            <button
              key={opt.value}
              onClick={() => setMediaType(opt.value)}
              className={`px-2 py-1.5 rounded text-xs font-medium transition-colors ${
                mediaType === opt.value
                  ? 'bg-primary text-white'
                  : 'bg-edge text-gray-400 hover:text-gray-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Цвет фона — только при mediaType === none */}
        {mediaType === 'none' && (
          <ColorPicker label="Цвет фона" value={bgColor} onChange={setBgColor} />
        )}

        {/* Фото / Видео — URL + загрузка */}
        {mediaType !== 'none' && (
          <div className="space-y-2">
            {/* URL ввод */}
            <div className="flex items-center gap-2">
              <Link className="h-4 w-4 text-gray-500 shrink-0" />
              <input
                type="url"
                value={currentUrl}
                onChange={(e) => setCurrentUrl(e.target.value)}
                className="flex-1 border border-edge-strong rounded-md px-2.5 py-1.5 text-sm bg-transparent text-gray-100"
                placeholder={mediaType === 'image' ? 'URL изображения...' : 'URL видео...'}
              />
            </div>

            <div className="flex items-center gap-2 text-xs text-gray-600">
              <div className="flex-1 border-t border-edge" />
              <span>или</span>
              <div className="flex-1 border-t border-edge" />
            </div>

            {/* Загрузка файла */}
            <input
              ref={fileRef}
              type="file"
              accept={mediaType === 'image' ? 'image/*' : 'video/*'}
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUpload(f);
              }}
            />
            {currentUrl ? (
              <div className="relative">
                {mediaType === 'image' ? (
                  <img src={currentUrl} alt="" className="w-full h-24 object-cover rounded-md" />
                ) : (
                  <video src={currentUrl} className="w-full h-24 object-cover rounded-md" muted />
                )}
                <button
                  onClick={() => setCurrentUrl('')}
                  className="absolute top-1 right-1 bg-black/70 rounded-full p-0.5 text-white"
                >
                  <X className="h-3 w-3" />
                </button>
                <button
                  onClick={() => { setCurrentUrl(''); fileRef.current?.click(); }}
                  className="absolute bottom-1 right-1 bg-black/70 rounded px-1.5 py-0.5 text-white text-xs"
                >
                  Заменить
                </button>
              </div>
            ) : (
              <button
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="w-full border border-dashed border-edge-strong rounded-md py-3 flex flex-col items-center gap-1 text-gray-500 hover:text-gray-300 hover:border-gray-500 transition-colors"
              >
                <Upload className="h-5 w-5" />
                <span className="text-xs">{uploading ? 'Загрузка...' : 'Загрузить файл'}</span>
              </button>
            )}
            {uploadError && <p className="text-xs text-red-400 mt-1">{uploadError}</p>}

            {/* Затемнение */}
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">
                Затемнение <span className="text-gray-500">{overlayOpacity}%</span>
              </label>
              <input
                type="range"
                min={0} max={80} step={5}
                value={overlayOpacity}
                onChange={(e) => setOverlayOpacity(Number(e.target.value))}
                className="w-full accent-primary"
              />
            </div>
          </div>
        )}
      </div>

      {/* Layout */}
      <div className="border-t border-edge pt-3 space-y-3">
        <div>
          <label className="block text-xs font-medium text-gray-300 mb-1">
            Высота <span className="text-gray-500">{heroHeight}vh</span>
          </label>
          <input
            type="range"
            min={30} max={100} step={5}
            value={heroHeight}
            onChange={(e) => setHeroHeight(Number(e.target.value))}
            onMouseUp={handleSave}
            onTouchEnd={handleSave}
            onKeyUp={handleSave}
            className="w-full accent-primary"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-300 mb-1">
            Ширина контента <span className="text-gray-500">{contentWidth}vw</span>
          </label>
          <input
            type="range"
            min={30} max={100} step={5}
            value={contentWidth}
            onChange={(e) => setContentWidth(Number(e.target.value))}
            onMouseUp={handleSave}
            onTouchEnd={handleSave}
            onKeyUp={handleSave}
            className="w-full accent-primary"
          />
        </div>
      </div>

      <button
        onClick={handleSave}
        className="w-full px-4 py-2 bg-primary text-white text-sm rounded-md hover:bg-primary-hover transition-colors"
      >
        Сохранить
      </button>
    </div>
  );
}
