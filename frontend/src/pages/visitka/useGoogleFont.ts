import { useEffect } from 'react';

export function useGoogleFont(fontFamily: string) {
  useEffect(() => {
    if (!fontFamily) return;
    const id = `gfont-${fontFamily.replace(/\s+/g, '-')}`;
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fontFamily)}:wght@400;700&display=swap`;
    document.head.appendChild(link);
  }, [fontFamily]);
}
