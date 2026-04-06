import { useState, useRef } from 'react';
import { Upload, Link, X } from 'lucide-react';
import apiClient from '../../../../api/client';
import FontPicker from '../FontPicker';
import ColorPicker from '../ColorPicker';

interface GalleryEditorProps {
  data: Record<string, unknown>;
  siteId: string;
  onSave: (data: Record<string, unknown>) => void;
}

export default function GalleryEditor({ data, siteId, onSave }: GalleryEditorProps) {
  const [title, setTitle] = useState((data.title as string) || 'Галерея');
  const [images, setImages] = useState<string[]>((data.images as string[]) || []);
  const [newUrl, setNewUrl] = useState('');
  const [fontFamily, setFontFamily] = useState((data.font_family as string) || 'Inter');
  const [bgColor, setBgColor] = useState((data.bg_color as string) || '');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const uploadFiles = async (files: FileList | File[]) => {
    const arr = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (!arr.length) return;
    setUploading(true);
    setUploadError('');
    const urls: string[] = [];
    for (let i = 0; i < arr.length; i++) {
      setUploadProgress(`${i + 1} / ${arr.length}`);
      try {
        const form = new FormData();
        form.append('file', arr[i]);
        const { data: res } = await apiClient.post<{ url: string }>(
          `/pages/config/${siteId}/media`,
          form,
          { headers: { 'Content-Type': 'multipart/form-data' } },
        );
        urls.push(res.url);
      } catch {
        setUploadError(`Ошибка загрузки: ${arr[i].name}`);
      }
    }
    setImages((prev) => [...prev, ...urls]);
    setUploading(false);
    setUploadProgress('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const addUrlImage = () => {
    if (!newUrl.trim()) return;
    setImages((prev) => [...prev, newUrl.trim()]);
    setNewUrl('');
  };

  const removeImage = (index: number) => {
    setImages(images.filter((_, i) => i !== index));
  };

  const handleSave = () => {
    onSave({ title, images, font_family: fontFamily, bg_color: bgColor });
  };

  return (
    <div className="space-y-3">
      <div>
        <label className="block text-xs font-medium text-gray-300 mb-1">Заголовок</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full border border-edge-strong rounded-md px-2.5 py-1.5 text-sm bg-transparent text-gray-100"
        />
      </div>

      {/* Фотографии */}
      <div className="space-y-2">
        <label className="block text-xs font-medium text-gray-300">Фотографии</label>

        {images.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {images.map((url, idx) => (
              <div key={idx} className="relative group">
                <img
                  src={url}
                  alt={`Gallery ${idx + 1}`}
                  className="w-full h-20 object-cover rounded-md"
                />
                <button
                  onClick={() => removeImage(idx)}
                  className="absolute top-0.5 right-0.5 bg-black/70 rounded-full p-0.5 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* URL ввод */}
        <div className="flex items-center gap-2">
          <Link className="h-4 w-4 text-gray-500 shrink-0" />
          <input
            type="url"
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addUrlImage()}
            className="flex-1 border border-edge-strong rounded-md px-2.5 py-1.5 text-sm bg-transparent text-gray-100"
            placeholder="URL изображения..."
          />
          <button
            onClick={addUrlImage}
            className="px-2.5 py-1.5 bg-muted text-gray-300 text-xs rounded-md hover:bg-surface-hover"
          >
            +
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs text-gray-600">
          <div className="flex-1 border-t border-edge" />
          <span>или</span>
          <div className="flex-1 border-t border-edge" />
        </div>

        {/* Зона загрузки */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => { if (e.target.files) uploadFiles(e.target.files); }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            if (e.dataTransfer.files) uploadFiles(e.dataTransfer.files);
          }}
          className={`w-full border border-dashed rounded-md py-4 flex flex-col items-center gap-1 transition-colors ${
            dragOver
              ? 'border-primary text-primary bg-primary/5'
              : 'border-edge-strong text-gray-500 hover:text-gray-300 hover:border-gray-500'
          } disabled:opacity-50`}
        >
          <Upload className="h-5 w-5" />
          <span className="text-xs">
            {uploading
              ? `Загрузка ${uploadProgress}...`
              : 'Загрузить фото'}
          </span>
        </button>
        {uploadError && <p className="text-xs text-red-400">{uploadError}</p>}
      </div>

      <FontPicker value={fontFamily} onChange={setFontFamily} />
      <ColorPicker label="Цвет фона" value={bgColor} onChange={setBgColor} />

      <button
        onClick={handleSave}
        className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-hover"
      >
        Сохранить
      </button>
    </div>
  );
}
