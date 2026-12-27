import type { MoodId } from '../types';
import { MOOD_MAP } from '../brand/moods';

interface MoodAvatarProps {
  mood: MoodId;
  size?: number;
  className?: string;
}

/** Avatar d'humeur GoodNy (SVG partagé avec les marqueurs de la carte). */
export function MoodAvatar({ mood, size = 36, className = '' }: MoodAvatarProps) {
  return (
    <span
      className={`mood-avatar ${className}`.trim()}
      style={{ width: size, height: size }}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: MOOD_MAP[mood].svg }}
    />
  );
}
