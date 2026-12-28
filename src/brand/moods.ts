import type { MoodId } from '../types';

export interface MoodConfig {
  id: MoodId;
  label: string;
  tagline: string;
  color: string;
  svg: string;
}

function face(body: string, background: string): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" aria-hidden="true" focusable="false">` +
    `<circle cx="24" cy="24" r="24" fill="${background}"/>` +
    `<circle cx="24" cy="20" r="18" fill="#ffffff" opacity=".08"/>` +
    body +
    `</svg>`
  );
}

const HAPPY = face(
      '<circle cx="12.7" cy="28" r="2.3" fill="#FFC83D" opacity=".9"/>' +
    '<circle cx="35.3" cy="28" r="2.3" fill="#FFC83D" opacity=".9"/>' +
    '<circle cx="17.4" cy="21" r="2.7" fill="#fff"/>' +
    '<circle cx="30.6" cy="21" r="2.7" fill="#fff"/>' +
    '<path d="M14.6 28.6c4.5 6.2 14.3 6.2 18.8 0" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>',
  '#6C4DFF',
);

const CHILL = face(
  '<rect x="10.5" y="17.8" width="12" height="8" rx="3.6" fill="#0B1B36"/>' +
    '<rect x="25.5" y="17.8" width="12" height="8" rx="3.6" fill="#0B1B36"/>' +
    '<path d="M22.5 21h3" stroke="#0B1B36" stroke-width="2.4" stroke-linecap="round"/>' +
    '<path d="M16.8 31.2c3.8 4.2 10.6 4.2 14.4 0" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>' +
    '<path d="M12.2 19.2l2.2-2" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".65"/>',
  '#12C98A',
);

const SPEEDY = face(
  '<path d="M13.8 17.2l6.8 2.1M34.2 17.2l-6.8 2.1" stroke="#0B1B36" stroke-width="2.5" stroke-linecap="round"/>' +
    '<circle cx="17.6" cy="23.2" r="2.5" fill="#fff"/>' +
    '<circle cx="30.4" cy="23.2" r="2.5" fill="#fff"/>' +
    '<path d="M15.8 29.4c4.2 5 12.2 5 16.4 0" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>',
  '#FF8A34',
);

const starShape = (cx: number, cy: number) =>
  `M${cx} ${cy - 4.6}l1.3 3.3 3.3 1.3-3.3 1.3L${cx} ${cy + 4.6}l-1.3-3.3-3.3-1.3 3.3-1.3z`;

const STAR = face(
  `<path d="${starShape(17.4, 21)}" fill="#FFD84A"/>` +
    `<path d="${starShape(30.6, 21)}" fill="#FFD84A"/>` +
    '<path d="M14.6 28.2c4.7 6.8 14.1 6.8 18.8 0" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>',
  '#8B6BFF',
);

export const MOODS: MoodConfig[] = [
  { id: 'happy', label: 'Souriant', tagline: 'Toujours de bonne humeur', color: '#6C4DFF', svg: HAPPY },
  { id: 'chill', label: 'Détendu', tagline: 'Zen au volant', color: '#12C98A', svg: CHILL },
  { id: 'speedy', label: 'Pressé', tagline: 'Fonce, mais en douceur', color: '#FF8A34', svg: SPEEDY },
  { id: 'star', label: 'Super star', tagline: 'Vous brillez sur la route', color: '#8B6BFF', svg: STAR },
];

export const MOOD_MAP: Record<MoodId, MoodConfig> = MOODS.reduce(
  (acc, mood) => {
    acc[mood.id] = mood;
    return acc;
  },
  {} as Record<MoodId, MoodConfig>,
);

export function parseMood(value: unknown): MoodId | null {
  return typeof value === 'string' && value in MOOD_MAP ? (value as MoodId) : null;
}
