import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import apiClient from '../../../api/client';

interface WidgetPreviewProps {
  widgetId?: string;
  /** Изменяется при сохранении настроек — триггерит перезагрузку iframe */
  refreshKey: number;
  /** Черновик настроек для обновления предпросмотра в реальном времени */
  previewDraft: Record<string, unknown>;
}

interface WidgetConfigForPreview {
  embed_api_key: string | null;
}

export default function WidgetPreview({ widgetId, refreshKey, previewDraft }: WidgetPreviewProps) {
  const [embedApiKey, setEmbedApiKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [noKey, setNoKey] = useState(false);
  const [iframeHeight, setIframeHeight] = useState(1);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const draftJson = useMemo(() => JSON.stringify(previewDraft), [previewDraft]);
  const [debouncedDraftJson, setDebouncedDraftJson] = useState(draftJson);

  const fetchEmbedKey = useCallback(async () => {
    if (!widgetId) { setNoKey(true); setLoading(false); return; }
    try {
      const { data } = await apiClient.get<WidgetConfigForPreview>(`/widgets/config/${widgetId}`);
      if (data.embed_api_key) {
        setEmbedApiKey(data.embed_api_key);
        setNoKey(false);
      } else {
        setNoKey(true);
      }
    } catch {
      setNoKey(true);
    } finally {
      setLoading(false);
    }
  }, [widgetId]);

  useEffect(() => {
    fetchEmbedKey();
  }, [fetchEmbedKey]);

  useEffect(() => {
    setIframeHeight(1);
  }, [embedApiKey, refreshKey, debouncedDraftJson]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setDebouncedDraftJson(draftJson);
    }, 200);
    return () => window.clearTimeout(timeoutId);
  }, [draftJson]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      // srcdoc-фреймы имеют origin === "null" — проверяем source вместо origin
      const fromIframe = iframeRef.current && event.source === iframeRef.current.contentWindow;
      const fromSameOrigin = event.origin === window.location.origin;
      if (!fromIframe && !fromSameOrigin) {
        return;
      }
      const payload = event.data as { type?: string; height?: number };
      if (payload?.type !== 'evnty-preview-height') {
        return;
      }
      if (typeof payload.height !== 'number' || !Number.isFinite(payload.height)) {
        return;
      }
      setIframeHeight(Math.max(1, Math.ceil(payload.height)));
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const syncIframeHeight = useCallback(() => {
    const iframe = iframeRef.current;
    if (!iframe) {
      return;
    }
    try {
      const doc = iframe.contentWindow?.document;
      if (!doc) {
        return;
      }
      const widgetHost = doc.getElementById('eventlist-widget');
      const widgetHeight = widgetHost ? Math.ceil(widgetHost.getBoundingClientRect().height) : 0;
      const bodyHeight = doc.body?.scrollHeight ?? 0;
      const rootHeight = doc.documentElement?.scrollHeight ?? 0;
      const nextHeight = Math.max(widgetHeight, bodyHeight, rootHeight, 1);
      setIframeHeight(nextHeight);
    } catch {
      // fallback: оставляем текущее значение
    }
  }, []);

  const handleIframeLoad = useCallback(() => {
    syncIframeHeight();
    window.setTimeout(syncIframeHeight, 120);
    window.setTimeout(syncIframeHeight, 450);
  }, [syncIframeHeight]);

  const srcDoc = useMemo(() => {
    if (!embedApiKey) {
      return '';
    }
    const scriptSrc = `${window.location.origin}/api/widgets/widget.js?key=${encodeURIComponent(embedApiKey)}&preview=1&draft=${encodeURIComponent(debouncedDraftJson)}&_t=${refreshKey}`;
    return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="referrer" content="no-referrer" />
    <style>
      html, body { margin: 0; padding: 0; }
      body { background: transparent; }
      #eventlist-widget { width: 100%; }
    </style>
  </head>
  <body>
    <div id="eventlist-widget"></div>
    <script referrerpolicy="no-referrer" src="${scriptSrc}"></script>
    <script>
      (function () {
        function notifyHeight() {
          var host = document.getElementById('eventlist-widget');
          var hostHeight = host ? Math.ceil(host.getBoundingClientRect().height) : 0;
          var bh = document.body ? document.body.scrollHeight : 0;
          var rh = document.documentElement ? document.documentElement.scrollHeight : 0;
          var h = Math.max(hostHeight, bh, rh, 1);
          if (window.parent && window.parent !== window) {
            window.parent.postMessage({ type: 'evnty-preview-height', height: h }, '*');
          }
        }

        window.addEventListener('load', function () {
          notifyHeight();
          setTimeout(notifyHeight, 120);
          setTimeout(notifyHeight, 450);
          setTimeout(notifyHeight, 900);
        });

        if (window.ResizeObserver && document.documentElement) {
          new ResizeObserver(function () {
            notifyHeight();
          }).observe(document.documentElement);
        }

        notifyHeight();
      })();
    </script>
  </body>
</html>`;
  }, [embedApiKey, refreshKey, debouncedDraftJson]);

  if (loading) {
    return (
      <div className="bg-surface rounded-lg border border-edge p-6">
        <h3 className="text-sm font-medium text-gray-300 mb-4">Предпросмотр</h3>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      </div>
    );
  }

  if (noKey) {
    return (
      <div className="bg-surface rounded-lg border border-edge p-6">
        <h3 className="text-sm font-medium text-gray-300 mb-4">Предпросмотр</h3>
        <div className="flex flex-col items-center justify-center h-64 text-gray-400">
          <p className="text-sm">Сохраните настройки виджета, чтобы создать ключ встраивания.</p>
          <p className="text-sm">После этого предпросмотр станет идентичен реальному embed.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-surface rounded-lg border border-edge p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-gray-300">Предпросмотр</h3>
      </div>

      <div className="border border-edge overflow-hidden">
        <iframe
          ref={iframeRef}
          key={`${refreshKey}-${embedApiKey}-${debouncedDraftJson}`}
          srcDoc={srcDoc}
          title="Предпросмотр виджета"
          onLoad={handleIframeLoad}
          className="w-full border-0 block"
          sandbox="allow-scripts allow-same-origin"
          style={{ height: `${iframeHeight}px`, minHeight: 0 }}
        />
      </div>
    </div>
  );
}
