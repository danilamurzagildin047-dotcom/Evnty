import { useState, useEffect } from 'react';
import { CreditCard, Eye, EyeOff, CheckCircle, AlertCircle, Loader2, Trash2 } from 'lucide-react';
import apiClient from '../../api/client';
import { useAuthStore } from '../../stores/authStore';

export default function PaymentSettingsPage() {
  const fetchYookassaStatus = useAuthStore((s) => s.fetchYookassaStatus);

  const [shopId, setShopId] = useState('');
  const [secretKey, setSecretKey] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient.get<{ yookassa_shop_id: string | null; yookassa_configured: boolean }>('/auth/me/yookassa')
      .then((res) => {
        setShopId(res.data.yookassa_shop_id ?? '');
        setConfigured(res.data.yookassa_configured);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    if (!shopId.trim()) {
      setError('Введите Shop ID');
      return;
    }
    if (!secretKey.trim()) {
      setError('Введите секретный ключ');
      return;
    }
    setSaving(true);
    try {
      // Если введён новый ключ — сначала проверяем его через YooKassa
      if (secretKey) {
        const verify = await apiClient.post<{ valid: boolean; detail?: string | null; account_id?: string | null; test?: boolean | null }>('/auth/me/yookassa/verify', {
          yookassa_shop_id: shopId,
          yookassa_secret_key: secretKey,
        });
        if (!verify.data.valid) {
          setError(verify.data.detail ?? 'Неверный Shop ID или секретный ключ');
          setSaving(false);
          return;
        }
      }
      await apiClient.put('/auth/me/yookassa', {
        yookassa_shop_id: shopId || null,
        yookassa_secret_key: secretKey || null,
      });
      setSuccess(true);
      setConfigured(!!(shopId && secretKey));
      setSecretKey('');
      await fetchYookassaStatus();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        'Ошибка при сохранении';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setError(null);
    setSuccess(false);
    try {
      await apiClient.put('/auth/me/yookassa', {
        yookassa_shop_id: null,
        yookassa_secret_key: null,
      });
      setShopId('');
      setSecretKey('');
      setConfigured(false);
      setSuccess(false);
      await fetchYookassaStatus();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        'Ошибка при удалении';
      setError(msg);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-100 flex items-center gap-2">
          <CreditCard className="h-6 w-6" />
          Настройки оплаты
        </h1>
        <p className="text-gray-500 mt-1">
          Укажите реквизиты вашего магазина YooKassa — оплата за билеты будет поступать напрямую на ваш счёт.
        </p>
      </div>

      <div className={`mb-6 flex items-center gap-2 px-4 py-3 rounded-lg text-sm ${configured ? 'bg-green-950 text-green-400' : 'bg-yellow-950 text-yellow-400'}`}>
        {configured
          ? <><CheckCircle className="h-4 w-4 shrink-0" /> YooKassa подключена</>
          : <><AlertCircle className="h-4 w-4 shrink-0" /> YooKassa не настроена — приём оплаты недоступен</>
        }
      </div>

      <form onSubmit={handleSave} className="bg-[#111] border border-white/10 rounded-xl p-6 space-y-5">
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1.5">
            Shop ID
          </label>
          <input
            type="text"
            value={shopId}
            onChange={(e) => setShopId(e.target.value)}
            placeholder="123456"
            readOnly={configured}
            className={`w-full bg-surface border border-white/10 rounded-lg px-3 py-2.5 text-white text-sm placeholder:text-gray-600 focus:outline-none focus:border-white/30 ${configured ? 'opacity-50 cursor-not-allowed select-none' : ''}`}
          />
          <p className="text-xs text-gray-600 mt-1">
            Идентификатор магазина из настроек YooKassa
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1.5">
            Секретный ключ
          </label>
          <div className="relative">
            <input
              type={showSecret ? 'text' : 'password'}
              value={secretKey}
              onChange={(e) => setSecretKey(e.target.value)}
              placeholder={configured ? '•••••••••' : 'test_...'}
              readOnly={configured}
              className={`w-full bg-surface border border-white/10 rounded-lg px-3 py-2.5 pr-10 text-white text-sm placeholder:text-gray-600 focus:outline-none focus:border-white/30 ${configured ? 'opacity-50 cursor-not-allowed select-none' : ''}`}
            />
            <button
              type="button"
              onClick={() => setShowSecret((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
            >
              {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <p className="text-xs text-gray-600 mt-1">Секретный ключ из личного кабинета YooKassa. Хранится в зашифрованном виде.</p>
        </div>

        {error && (
          <p className="text-sm text-red-400">{error}</p>
        )}
        {success && (
          <p className="text-sm text-green-400">Настройки сохранены</p>
        )}

        {configured ? (
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="w-full flex items-center justify-center gap-2 bg-red-600 text-white font-medium py-2.5 rounded-lg text-sm hover:bg-red-700 transition-colors disabled:opacity-50"
          >
            {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            {deleting ? 'Удаляем...' : 'Удалить данные оплаты'}
          </button>
        ) : (
          <button
            type="submit"
            disabled={saving}
            className="w-full flex items-center justify-center gap-2 bg-white text-black font-medium py-2.5 rounded-lg text-sm hover:bg-gray-100 transition-colors disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving ? 'Сохраняем...' : 'Сохранить'}
          </button>
        )}
      </form>

      <div className="mt-4 px-4 py-3 text-xs text-gray-500 space-y-1">
        <p className="font-medium text-gray-400">Как получить реквизиты?</p>
        <p>1. Зайдите в <a href="https://yookassa.ru/my" target="_blank" rel="noreferrer" className="underline hover:text-gray-300">личный кабинет YooKassa</a></p>
        <p>2. Перейдите в Настройки → Интеграция → Ключи API</p>
        <p>3. Скопируйте Shop ID и Секретный ключ</p>
      </div>
    </div>
  );
}
