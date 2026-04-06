export function isLightColor(hex: string): boolean {
  const c = hex.replace('#', '');
  if (c.length < 6) return true;
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 128;
}

export interface SectionColors {
  heading: string;
  body: string;
  muted: string;
  divider: string;
  hoverBg: string;
}

export function getSectionColors(bgColor: string): SectionColors | null {
  if (!bgColor) return null;
  const light = isLightColor(bgColor);
  return {
    heading: light ? '#111827' : '#f3f4f6',
    body: light ? '#374151' : '#d1d5db',
    muted: light ? '#6b7280' : '#9ca3af',
    divider: light ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.1)',
    hoverBg: light ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)',
  };
}
