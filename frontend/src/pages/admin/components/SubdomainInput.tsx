import { useState, useEffect, useRef } from 'react';
import apiClient from '../../../api/client';

interface SubdomainInputProps {
  currentSlug: string;
}

export default function SubdomainInput({ currentSlug }: SubdomainInputProps) {
  const [slug, setSlug] = useState(currentSlug);
  const [status, setStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (slug === currentSlug || slug.length < 3) {
      setStatus('idle');
      return;
    }

    setStatus('checking');

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = setTimeout(async () => {
      try {
        await apiClient.get(`/pages/by-subdomain/${slug}`);
        setStatus('taken');
      } catch {
        setStatus('available');
      }
    }, 500);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [slug, currentSlug]);

  return (
    <div>
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={slug}
          onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
          className="flex-1 border border-edge-strong rounded-lg px-3 py-2 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
        />
        <span className="text-sm text-gray-500 whitespace-nowrap">.eventlist.ru</span>
      </div>
      {status === 'checking' && (
        <p className="text-gray-400 text-sm mt-1">Проверка доступности...</p>
      )}
      {status === 'available' && (
        <p className="text-green-400 text-sm mt-1">Subdomain свободен</p>
      )}
      {status === 'taken' && (
        <p className="text-red-500 text-sm mt-1">Subdomain занят</p>
      )}
      {slug === currentSlug && (
        <p className="text-gray-400 text-sm mt-1">Текущий subdomain</p>
      )}
    </div>
  );
}
