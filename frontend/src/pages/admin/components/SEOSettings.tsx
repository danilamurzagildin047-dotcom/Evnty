import { useState } from 'react';

interface SEOSettingsProps {
  metaTitle: string;
  metaDescription: string;
  saving: boolean;
  onSave: (title: string, description: string) => void;
}

export default function SEOSettings({
  metaTitle,
  metaDescription,
  saving,
  onSave,
}: SEOSettingsProps) {
  const [title, setTitle] = useState(metaTitle);
  const [desc, setDesc] = useState(metaDescription);

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-1">
          Meta Title <span className="text-gray-400">({title.length}/60)</span>
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value.slice(0, 60))}
          className="w-full border border-edge-strong rounded-lg px-3 py-2 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
          placeholder="Название страницы для поисковиков"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-1">
          Meta Description <span className="text-gray-400">({desc.length}/160)</span>
        </label>
        <textarea
          value={desc}
          onChange={(e) => setDesc(e.target.value.slice(0, 160))}
          rows={2}
          className="w-full border border-edge-strong rounded-lg px-3 py-2 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
          placeholder="Описание для поисковиков"
        />
      </div>
      <button
        onClick={() => onSave(title, desc)}
        disabled={saving}
        className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary-hover transition-colors disabled:opacity-50"
      >
        {saving ? 'Сохранение...' : 'Сохранить SEO'}
      </button>
    </div>
  );
}
