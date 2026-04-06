import { useCallback, useEffect, useRef, useState } from 'react';
import { useImportStore, type ImportError } from '../../stores/importStore';

export default function ImportPage() {
  const {
    importing, result, error, historyError, history, historyTotal, historyDetail, loading,
    importCSV, downloadTemplate, fetchHistory, fetchHistoryDetail, clearResult,
  } = useImportStore();

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string[][]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [historyPage, setHistoryPage] = useState(1);
  const [showDetail, setShowDetail] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchHistory(1);
  }, [fetchHistory]);

  const parsePreview = useCallback((f: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const lines = text.split('\n').filter(Boolean).slice(0, 11);
      const rows = lines.map((line) => {
        const result: string[] = [];
        let current = '';
        let inQuotes = false;
        for (const ch of line) {
          if (ch === '"') { inQuotes = !inQuotes; continue; }
          if (ch === ',' && !inQuotes) { result.push(current.trim()); current = ''; continue; }
          current += ch;
        }
        result.push(current.trim());
        return result;
      });
      setPreview(rows);
    };
    reader.readAsText(f);
  }, []);

  const handleFile = useCallback((f: File) => {
    if (!f.name.toLowerCase().endsWith('.csv')) {
      return;
    }
    setFile(f);
    clearResult();
    parsePreview(f);
  }, [clearResult, parsePreview]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped) handleFile(dropped);
  }, [handleFile]);

  const handleImport = async () => {
    if (!file) return;
    await importCSV(file);
    fetchHistory(1);
    setHistoryPage(1);
  };

  const handleHistoryClick = (id: string) => {
    fetchHistoryDetail(id);
    setShowDetail(true);
  };

  const previewHeader = preview[0] || [];
  const previewRows = preview.slice(1);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-100">Импорт событий</h1>
        <button
          onClick={downloadTemplate}
          className="rounded-lg bg-muted px-4 py-2 text-sm font-medium text-gray-300 hover:bg-surface-hover"
        >
          📥 Скачать шаблон CSV
        </button>
      </div>

      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-12 transition-colors ${
          dragOver
            ? 'border-blue-500 bg-blue-500/10'
            : 'border-edge-strong bg-base hover:border-gray-400'
        }`}
      >
        <span className="mb-2 text-4xl">📄</span>
        <p className="text-sm text-gray-400">
          {file ? file.name : 'Перетащите CSV файл сюда или нажмите для выбора'}
        </p>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
          }}
        />
      </div>

      {/* Preview */}
      {preview.length > 0 && (
        <div className="rounded-xl border bg-surface p-4">
          <h3 className="mb-3 text-sm font-semibold text-gray-300">
            Превью (первые {previewRows.length} строк)
          </h3>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b bg-base">
                  {previewHeader.map((col, i) => (
                    <th key={i} className="px-3 py-2 text-left font-medium text-gray-400">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {previewRows.map((row, ri) => (
                  <tr key={ri} className="border-b last:border-0">
                    {row.map((cell, ci) => (
                      <td key={ci} className="px-3 py-2 text-gray-300">
                        {cell || <span className="text-gray-400">—</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Import button */}
      {file && !result && (
        <button
          onClick={handleImport}
          disabled={importing}
          className="rounded-lg bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {importing ? '⏳ Импортируем...' : '🚀 Импортировать'}
        </button>
      )}

      {/* Result */}
      {result && (
        <div className="rounded-xl border bg-surface p-6">
          <h3 className="mb-3 text-lg font-semibold">Результат импорта</h3>
          <div className="mb-4 flex gap-6">
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-100">{result.total}</div>
              <div className="text-xs text-gray-500">Всего строк</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-400">{result.success}</div>
              <div className="text-xs text-gray-500">Создано</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-red-400">{result.errors.length}</div>
              <div className="text-xs text-gray-500">Ошибок</div>
            </div>
          </div>
          {result.success > 0 && result.errors.length > 0 && (
            <p className="mb-3 text-sm text-amber-400">
              ⚠️ {result.success} из {result.total} событий создано, {result.errors.length} ошибок
            </p>
          )}
          {result.success === result.total && result.errors.length === 0 && (
            <p className="mb-3 text-sm text-green-400">✅ Все события успешно созданы</p>
          )}
          {result.errors.length > 0 && (
            <ErrorTable errors={result.errors} />
          )}
          <button
            onClick={() => { clearResult(); setFile(null); setPreview([]); }}
            className="mt-4 rounded-lg bg-muted px-4 py-2 text-sm text-gray-300 hover:bg-surface-hover"
          >
            Импортировать ещё
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
          ❌ {error}
        </div>
      )}

      {/* History */}
      <div className="rounded-xl border bg-surface p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">История импортов</h3>
          <button
            onClick={() => fetchHistory(historyPage)}
            disabled={loading}
            className="text-sm text-gray-400 hover:text-gray-200 disabled:opacity-40 transition-colors"
          >
            ↻ Обновить
          </button>
        </div>
        {loading && <p className="text-sm text-gray-500">Загрузка...</p>}
        {historyError && !loading && (
          <p className="text-sm text-red-400">{historyError}</p>
        )}
        {!loading && !historyError && history.length === 0 && (
          <p className="text-sm text-gray-500">Импортов пока нет</p>
        )}
        {history.length > 0 && (
          <>
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b bg-base">
                  <th className="px-3 py-2 text-left font-medium text-gray-400">Дата</th>
                  <th className="px-3 py-2 text-left font-medium text-gray-400">Файл</th>
                  <th className="px-3 py-2 text-left font-medium text-gray-400">Всего</th>
                  <th className="px-3 py-2 text-left font-medium text-gray-400">Успешно</th>
                  <th className="px-3 py-2 text-left font-medium text-gray-400">Ошибок</th>
                  <th className="px-3 py-2 text-left font-medium text-gray-400">Статус</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => handleHistoryClick(item.id)}
                    className="cursor-pointer border-b hover:bg-surface-hover"
                  >
                    <td className="px-3 py-2">{new Date(item.created_at).toLocaleString('ru-RU')}</td>
                    <td className="px-3 py-2 font-medium">{item.filename}</td>
                    <td className="px-3 py-2">{item.total}</td>
                    <td className="px-3 py-2 text-green-400">{item.success}</td>
                    <td className="px-3 py-2 text-red-400">{item.errors_count}</td>
                    <td className="px-3 py-2">
                      <StatusBadge status={item.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {historyTotal > 20 && (
              <div className="mt-4 flex gap-2">
                <button
                  disabled={historyPage <= 1}
                  onClick={() => { const p = historyPage - 1; setHistoryPage(p); fetchHistory(p); }}
                  className="rounded bg-muted px-3 py-1 text-sm disabled:opacity-50"
                >
                  ← Назад
                </button>
                <span className="px-3 py-1 text-sm text-gray-400">
                  Страница {historyPage} из {Math.ceil(historyTotal / 20)}
                </span>
                <button
                  disabled={historyPage >= Math.ceil(historyTotal / 20)}
                  onClick={() => { const p = historyPage + 1; setHistoryPage(p); fetchHistory(p); }}
                  className="rounded bg-muted px-3 py-1 text-sm disabled:opacity-50"
                >
                  Вперёд →
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Detail modal */}
      {showDetail && historyDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowDetail(false)}>
          <div className="max-h-[80vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-surface p-6" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold">Детали импорта: {historyDetail.filename}</h3>
              <button onClick={() => setShowDetail(false)} className="text-gray-400 hover:text-gray-400">✕</button>
            </div>
            <div className="mb-4 flex gap-6">
              <div><span className="text-gray-500">Всего:</span> {historyDetail.total}</div>
              <div><span className="text-gray-500">Успешно:</span> <span className="text-green-400">{historyDetail.success}</span></div>
              <div><span className="text-gray-500">Ошибок:</span> <span className="text-red-400">{historyDetail.errors_count}</span></div>
              <div><StatusBadge status={historyDetail.status} /></div>
            </div>
            {historyDetail.error_details && historyDetail.error_details.length > 0 && (
              <ErrorTable errors={historyDetail.error_details} />
            )}
            {historyDetail.created_event_ids && historyDetail.created_event_ids.length > 0 && (
              <div className="mt-4">
                <p className="text-sm text-gray-500">Создано событий: {historyDetail.created_event_ids.length}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    processing: 'bg-yellow-500/15 text-yellow-300',
    completed: 'bg-green-500/15 text-green-300',
    failed: 'bg-red-500/15 text-red-800',
  };
  const labels: Record<string, string> = {
    processing: 'Обработка',
    completed: 'Завершён',
    failed: 'Ошибка',
  };
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${styles[status] ?? 'bg-muted text-gray-200'}`}>
      {labels[status] ?? status}
    </span>
  );
}

function ErrorTable({ errors }: { errors: ImportError[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-sm">
        <thead>
          <tr className="border-b bg-red-500/10">
            <th className="px-3 py-2 text-left font-medium text-red-400">Строка</th>
            <th className="px-3 py-2 text-left font-medium text-red-400">Колонка</th>
            <th className="px-3 py-2 text-left font-medium text-red-400">Ошибка</th>
          </tr>
        </thead>
        <tbody>
          {errors.map((err, i) => (
            <tr key={i} className="border-b last:border-0">
              <td className="px-3 py-2">{err.row || '—'}</td>
              <td className="px-3 py-2">{err.column || '—'}</td>
              <td className="px-3 py-2 text-red-400">{err.message}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
