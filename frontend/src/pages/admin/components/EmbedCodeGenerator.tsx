import { useState, useEffect, useCallback } from 'react';
import apiClient from '../../../api/client';
import {Copy} from 'lucide-react';

interface WidgetConfigForEmbed {
  embed_api_key: string | null;
  allowed_domains: string[];
}

interface EmbedCodeGeneratorProps {
  widgetId?: string;
  allowedDomainsText: string;
  onDomainsChange: (text: string) => void;
  domainsError?: string;
  onSave: () => void;
  saving: boolean;
}

export default function EmbedCodeGenerator({ widgetId, allowedDomainsText, onDomainsChange, domainsError, onSave, saving }: EmbedCodeGeneratorProps) {
  const [embedApiKey, setEmbedApiKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const fetchEmbedData = useCallback(async () => {
    if (!widgetId) { setLoading(false); return; }
    try {
      const { data } = await apiClient.get<WidgetConfigForEmbed>(`/widgets/config/${widgetId}`);
      setEmbedApiKey(data.embed_api_key || null);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [widgetId]);

  useEffect(() => {
    fetchEmbedData();
  }, [fetchEmbedData]);

  const keyValue = embedApiKey;
  const embedCode = `<div id="eventlist-widget"></div>
<script src="${window.location.origin}/api/widgets/widget.js?key=${keyValue}"></script>`;

  const copyToClipboard = async () => {
    await navigator.clipboard.writeText(embedCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="bg-surface rounded-lg border border-edge p-8 text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto" />
      </div>
    );
  }

  return (
    <div className="flex justify-center items-start min-h-0">
      <div className="w-full max-w-2xl space-y-6">
        {/* Разрешённые домены */}
        <div className="p-6 space-y-4">
          <h2 className="text-lg font-semibold text-gray-100 mb-4">Разрешённые домены</h2>
          <p className="text-sm text-gray-500">
            Укажите домены, на которых будет работать виджет. Минимум один домен обязателен.
          </p>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">
              Домены (по одному на строку)
            </label>
            <textarea
              value={allowedDomainsText}
              onChange={(e) => onDomainsChange(e.target.value)}
              rows={4}
              placeholder={'https://mysite.com\nhttps://www.mysite.com'}
              className="w-full px-3 py-2 border border-edge-strong rounded-lg text-sm font-mono focus:ring-2 focus:ring-primary focus:border-primary"
            />
            {domainsError && (
              <p className="text-red-500 text-sm mt-1">{domainsError}</p>
            )}
          </div>
          <button
            onClick={onSave}
            disabled={saving}
            className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary-hover disabled:opacity-50 transition-colors"
          >
            {saving ? 'Сохранение...' : 'Сохранить домены'}
          </button>
        </div>

        {/* Код встраивания */}
        <div className="border-edge pl-6">
          <h2 className="text-lg font-semibold text-gray-100 mb-4">Код встраивания</h2>
          <p className="text-sm text-gray-400 mb-4">
            Скопируйте код и вставьте его в вашу HTML-страницу.
          </p>

          <div className="relative">
            <pre className="bg-[#000000] p-4 rounded-lg text-sm font-mono overflow-x-auto">
              {embedCode}
            </pre>
            <button
              onClick={copyToClipboard}
              className="absolute top-2 right-2 p-1.5 bg-gray-700 text-white rounded-md hover:bg-gray-600 transition-colors"
            >
              <Copy size={14} />
            </button>
          </div>
        </div>

        {!embedApiKey && (
          <div className="bg-amber-500/10 border border-amber-500/20 text-amber-400 px-4 py-3 rounded-lg text-sm">
            Сохраните настройки виджета с минимум одним разрешённым доменом, чтобы получить ключ.
          </div>
        )}
      </div>
    </div>
  );
}
