import { useState } from 'react';
import { isAxiosError } from 'axios';
import { useTicketStore } from '../../stores/ticketStore';
import type { VerifyResult } from '../../stores/ticketStore';

export default function TicketVerifyPage() {
  const { verifyTicket } = useTicketStore();
  const [qrInput, setQrInput] = useState('');
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleVerify = async () => {
    if (!qrInput.trim()) return;
    setError('');
    setResult(null);
    setLoading(true);
    try {
      const res = await verifyTicket(qrInput.trim());
      setResult(res);
    } catch (err) {
      if (isAxiosError(err)) {
        setError(err.response?.data?.detail || 'Ошибка верификации');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-gray-100">Проверка билета</h1>

      <div className="bg-surface rounded-lg border border-edge p-6">
        <label className="block text-sm font-medium text-gray-300 mb-2">
          Введите код билета (QR)
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={qrInput}
            onChange={(e) => setQrInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleVerify()}
            placeholder="EVL-xxxxxxxx-0-xxxxxxxx"
            className="flex-1 border border-edge-strong rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
          />
          <button
            onClick={handleVerify}
            disabled={loading}
            className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary-hover disabled:opacity-50"
          >
            {loading ? 'Проверка...' : 'Проверить'}
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 text-red-400 text-sm px-4 py-3 rounded-lg">{error}</div>
      )}

      {result && (
        <div
          className={`rounded-lg border p-6 ${
            result.valid
              ? 'bg-green-500/10 border-green-500/20'
              : 'bg-red-500/10 border-red-500/20'
          }`}
        >
          <div className="flex items-center gap-3 mb-3">
            <span className="text-3xl">{result.valid ? '✅' : '❌'}</span>
            <div>
              <p className={`text-lg font-semibold ${result.valid ? 'text-green-400' : 'text-red-400'}`}>
                {result.message}
              </p>
              {result.category_name && (
                <p className="text-sm text-gray-400">Категория: {result.category_name}</p>
              )}
            </div>
          </div>
          {result.ticket && (
            <div className="mt-3 pt-3 border-t border-edge text-sm text-gray-400 space-y-1">
              <p>Код: {result.ticket.qr_data}</p>
              <p>ID билета: {result.ticket.id}</p>
              {result.ticket.is_used && result.ticket.used_at && (
                <p>
                  Использован:{' '}
                  {new Date(result.ticket.used_at).toLocaleString('ru-RU')}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
