import type { MoodId } from '../types';

export interface MoodConfig {
  id: MoodId;
  label: string;
  tagline: string;
  color: string;
  /** Prix en points communauté (0 = gratuit). */
  price: number;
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

const FOX = face(
  '<path d="M9.8 17.4 12.6 5.4l6 6.2zM38.2 17.4 35.4 5.4l-6 6.2z" fill="#C2410C"/>' +
    '<ellipse cx="24" cy="30.6" rx="9.2" ry="6.4" fill="#FFF7ED" opacity=".95"/>' +
    '<circle cx="18" cy="21.4" r="2.5" fill="#3B1A0A"/>' +
    '<circle cx="30" cy="21.4" r="2.5" fill="#3B1A0A"/>' +
    '<path d="M24 27.4l-2-2.2h4z" fill="#3B1A0A"/>' +
    '<path d="M24 27.8c0 2.6-2.8 3.7-4.6 2.2M24 27.8c0 2.6 2.8 3.7 4.6 2.2" fill="none" stroke="#3B1A0A" stroke-width="1.9" stroke-linecap="round"/>',
  '#FF8A3D',
);

const CAT = face(
  '<path d="M10.6 17.4 12.4 5.2l7.3 6.4zM37.4 17.4 35.6 5.2l-7.3 6.4z" fill="#B45309"/>' +
    '<path d="M13.2 14.8 14.2 8.6l4.2 3.7zM34.8 14.8 33.8 8.6l-4.2 3.7z" fill="#FDA4AF"/>' +
    '<circle cx="18" cy="21.8" r="2.6" fill="#3B1A0A"/>' +
    '<circle cx="30" cy="21.8" r="2.6" fill="#3B1A0A"/>' +
    '<path d="M22.4 26.6h3.2l-1.6 2.1z" fill="#FB7185"/>' +
    '<path d="M24 28.8c0 2.2-2.4 3-3.9 1.8M24 28.8c0 2.2 2.4 3 3.9 1.8" fill="none" stroke="#3B1A0A" stroke-width="1.8" stroke-linecap="round"/>' +
    '<path d="M8.4 24.6 13 25M8.6 29l4.5-1M39.6 24.6 35 25M39.4 29l-4.5-1" stroke="#fff" stroke-width="1.7" stroke-linecap="round" opacity=".85"/>',
  '#FBBF24',
);

const ROBOT = face(
  '<path d="M24 7.2V11" stroke="#BFDBFE" stroke-width="2.3" stroke-linecap="round"/>' +
    '<circle cx="24" cy="5.8" r="2.4" fill="#93C5FD"/>' +
    '<rect x="10" y="15.4" width="28" height="13.6" rx="6.8" fill="#0B1B36"/>' +
    '<circle cx="18.2" cy="22.2" r="3" fill="#7DD3FC"/>' +
    '<circle cx="29.8" cy="22.2" r="3" fill="#7DD3FC"/>' +
    '<path d="M18 33.4h12" stroke="#E0F2FE" stroke-width="3" stroke-linecap="round"/>' +
    '<circle cx="11.6" cy="22.2" r="1.6" fill="#BFDBFE"/>' +
    '<circle cx="36.4" cy="22.2" r="1.6" fill="#BFDBFE"/>',
  '#3B82F6',
);

const PANDA = face(
  '<circle cx="12.4" cy="13" r="5.6" fill="#111827"/>' +
    '<circle cx="35.6" cy="13" r="5.6" fill="#111827"/>' +
    '<ellipse cx="17.6" cy="21.6" rx="4.8" ry="5.4" fill="#111827"/>' +
    '<ellipse cx="30.4" cy="21.6" rx="4.8" ry="5.4" fill="#111827"/>' +
    '<circle cx="18.2" cy="21.8" r="1.9" fill="#fff"/>' +
    '<circle cx="29.8" cy="21.8" r="1.9" fill="#fff"/>' +
    '<ellipse cx="24" cy="29" rx="2.3" ry="1.5" fill="#111827"/>' +
    '<path d="M16.8 31c4 4.2 10.4 4.2 14.4 0" fill="none" stroke="#111827" stroke-width="2.6" stroke-linecap="round"/>',
  '#10B981',
);

const ASTRO = face(
  '<circle cx="24" cy="23.6" r="15.4" fill="#E0F2FE"/>' +
    '<rect x="14.2" y="16.4" width="19.6" height="14.4" rx="7.2" fill="#0B1B36"/>' +
    '<circle cx="19.4" cy="23.4" r="2.2" fill="#fff"/>' +
    '<circle cx="28.6" cy="23.4" r="2.2" fill="#fff"/>' +
    '<path d="M18.4 27.8c3.2 2.6 8 2.6 11.2 0" fill="none" stroke="#7DD3FC" stroke-width="2" stroke-linecap="round"/>' +
    '<circle cx="36.6" cy="9.4" r="1.7" fill="#FDE68A"/>' +
    '<circle cx="10.6" cy="33.8" r="1.4" fill="#FDE68A"/>',
  '#1D4ED8',
);

const DRAGON = face(
  '<path d="M13.6 15 12.2 5.4l7 4.7zM34.4 15l1.4-9.6-7 4.7z" fill="#FBBF24"/>' +
    '<circle cx="17.8" cy="21.6" r="3.1" fill="#FDE047"/>' +
    '<circle cx="30.2" cy="21.6" r="3.1" fill="#FDE047"/>' +
    '<circle cx="18.2" cy="21.8" r="1.3" fill="#0B1B36"/>' +
    '<circle cx="29.8" cy="21.8" r="1.3" fill="#0B1B36"/>' +
    '<path d="M15.6 29.4c4.6 4.8 12.2 4.8 16.8 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M19.2 31.4l1.6 2.7 1.6-2.7zM25.6 31.4l1.6 2.7 1.6-2.7z" fill="#FDE047"/>',
  '#8B5CF6',
);

export const MOODS: MoodConfig[] = [
  { id: 'happy', label: 'Souriant', tagline: 'Toujours de bonne humeur', color: '#6C4DFF', price: 0, svg: HAPPY },
  { id: 'chill', label: 'Détendu', tagline: 'Zen au volant', color: '#12C98A', price: 0, svg: CHILL },
  { id: 'speedy', label: 'Pressé', tagline: 'Fonce, mais en douceur', color: '#FF8A34', price: 0, svg: SPEEDY },
  { id: 'star', label: 'Super star', tagline: 'Vous brillez sur la route', color: '#8B6BFF', price: 0, svg: STAR },
  { id: 'fox', label: 'Renard', tagline: 'Malin et rapide', color: '#FF8A3D', price: 30, svg: FOX },
  { id: 'cat', label: 'Chat', tagline: 'Toujours à l’heure', color: '#FBBF24', price: 45, svg: CAT },
  { id: 'robot', label: 'Robot', tagline: 'Zéro erreur d’itinéraire', color: '#3B82F6', price: 60, svg: ROBOT },
  { id: 'panda', label: 'Panda', tagline: 'Cool, même dans les bouchons', color: '#10B981', price: 75, svg: PANDA },
  { id: 'astro', label: 'Astronaute', tagline: 'La tête dans les étoiles', color: '#1D4ED8', price: 100, svg: ASTRO },
  { id: 'dragon', label: 'Dragon', tagline: 'La route lui obéit', color: '#8B5CF6', price: 150, svg: DRAGON },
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
