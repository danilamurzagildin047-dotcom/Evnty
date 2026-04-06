import { useState, useRef } from 'react';
import { Upload, X, Link } from 'lucide-react';
import apiClient from '../../../../api/client';
import FontPicker from '../FontPicker';
import ColorPicker from '../ColorPicker';

type ImagePosition = 'left' | 'right' | 'top' | 'bottom';

const IMAGE_POSITIONS: { value: ImagePosition; label: string }[] = [
  { value: 'left', label: 'Слева' },
  { value: 'right', label: 'Справа' },
  { value: 'top', label: 'Сверху' },
  { value: 'bottom', label: 'Снизу' },
];

interface AboutEditorProps {
  data: Record<string, unknown>;
  siteId: string;
  onSave: (data: Record<string, unknown>) => void;
}

export default function AboutEditor({ data, siteId, onSave }: AboutEditorProps) {
  const [title, setTitle] = useState((data.title as string) || '');
  const [text, setText] = useState((data.text as string) || '');
  const [image, setImage] = useState((data.image as string) || '');
  const [imagePosition, setImagePosition] = useState<ImagePosition>((data.image_position as ImagePosition) || 'right');
  const [imageSize, setImageSize] = useState<number>(typeof data.image_size === 'number' ? data.image_size : 50);
  const [fontFamily, setFontFamily] = useState((data.font_family as string) || 'Inter');
  const [bgColor, setBgColor] = useState((data.bg_color as string) || '');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (file: File) => {
    setUploading(true);
    setUploadError('');
    try {
      const form = new FormData();
      form.append('file', file);
      const { data: res } = await apiClient.post<{ url: string }>(
        `/pages/config/${siteId}/media`,
        form,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      );
      setImage(res.url);
    } catch {
      setUploadError('Ошибка загрузки файла');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = () => {
    onSave({ title, text, image, image_position: imagePosition, image_size: imageSize, font_family: fontFamily, bg_color: bgColor });
  };

  return (
    <div className="space-y-3">
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-1">Заголовок</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full border border-edge-strong rounded-lg px-3 py-2 text-sm"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-1">Текст</label>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full border border-edge-strong rounded-lg px-3 py-2 text-sm"
          rows={5}
          placeholder="Расскажите о себе..."
        />
      </div>

      {/* Фото */}
      <div className="space-y-2">
        <label className="block text-sm font-medium text-gray-300">Фото</label>
        <div className="flex items-center gap-2">
          <Link className="h-4 w-4 text-gray-500 shrink-0" />
          <input
            type="url"
            value={image}
            onChange={(e) => setImage(e.target.value)}
            className="flex-1 border border-edge-strong rounded-md px-2.5 py-1.5 text-sm bg-transparent text-gray-100"
            placeholder="https://..."
          />
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-600">
          <div className="flex-1 border-t border-edge" />
          <span>или</span>
          <div className="flex-1 border-t border-edge" />
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUpload(f); }}
        />
        {image ? (
          <div className="relative">
            <img src={image} alt="" className="w-full h-24 object-cover rounded-md" />
            <button
              onClick={() => setImage('')}
              className="absolute top-1 right-1 bg-black/70 rounded-full p-0.5 text-white"
            >
              <X className="h-3 w-3" />
            </button>
            <button
              onClick={() => { setImage(''); fileRef.current?.click(); }}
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
            <span className="text-xs">{uploading ? 'Загрузка...' : 'Загрузить фото'}</span>
          </button>
        )}
        {uploadError && <p className="text-xs text-red-400">{uploadError}</p>}
      </div>

      {/* Расположение и размер фото */}
      {image && (
        <>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Расположение фото</label>
            <div className="grid grid-cols-4 gap-1">
              {IMAGE_POSITIONS.map((pos) => (
                <button
                  key={pos.value}
                  type="button"
                  onClick={() => setImagePosition(pos.value)}
                  className={`px-2 py-1 text-xs rounded-md transition-colors ${
                    imagePosition === pos.value
                      ? 'bg-primary text-white'
                      : 'bg-muted text-gray-400 hover:bg-surface-hover'
                  }`}
                >
                  {pos.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">
              Размер фото — {imageSize}%
            </label>
            <input
              type="range"
              min={10}
              max={100}
              step={5}
              value={imageSize}
              onChange={(e) => setImageSize(Number(e.target.value))}
              className="w-full accent-primary"
            />
          </div>
        </>
      )}

      <FontPicker value={fontFamily} onChange={setFontFamily} />
      <ColorPicker label="Цвет фона секции" value={bgColor} onChange={setBgColor} />
      <button
        onClick={handleSave}
        className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-hover"
      >
        Сохранить
      </button>
    </div>
  );
}
