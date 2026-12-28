interface LogoMarkProps {
  size?: number;
  className?: string;
}

/**
 * Nouveau symbole GoodNy : un N-itinéraire blanc sur un carré bleu arrondi,
 * avec un point de départ jaune soleil.
 */
export function LogoMark({ size = 40, className }: LogoMarkProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 120 120"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="120" height="120" rx="28" fill="#2456F5" />
      <g
        fill="none"
        stroke="#FFFFFF"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="12"
      >
        <path d="M36 86V38L84 86V36" />
        <path d="M70 45L84 30L98 45" />
      </g>
      <circle cx="36" cy="86" r="11" fill="#FFB020" />
    </svg>
  );
}

interface LogoProps {
  size?: number;
  className?: string;
}

/**
 * Logotype horizontal : le carré GoodNy suivi du mot-symbole linéaire
 * « GoodNy » (Good à la couleur du texte, Ny à la couleur de marque).
 */
export function Logo({ size = 34, className = '' }: LogoProps) {
  const wordHeight = Math.round(size * 0.88 * 10) / 10;
  const wordWidth = Math.round(wordHeight * (456 / 124) * 10) / 10;

  return (
    <div className={`logo ${className}`.trim()} role="img" aria-label="GoodNy">
      <LogoMark size={size} />
      <span
        className="logo__word"
        aria-hidden="true"
        style={{ display: 'inline-flex', width: wordWidth, height: wordHeight }}
      >
        <svg
          viewBox="-8 10 456 124"
          width={wordWidth}
          height={wordHeight}
          fill="none"
          strokeWidth="14"
          strokeLinecap="round"
          strokeLinejoin="round"
          focusable="false"
          aria-hidden="true"
        >
          <g className="logo__good" stroke="var(--ink, #171433)">
            <circle cx="26" cy="74" r="26" />
            <path d="M52 48V100A26 26 0 0 1 11 121" />
            <circle cx="98" cy="74" r="26" />
            <circle cx="170" cy="74" r="26" />
            <circle cx="242" cy="74" r="26" />
            <path d="M268 20V100" />
          </g>
          <g className="logo__ny" stroke="var(--brand, #6C4DFF)">
            <path d="M302 100V48M302 74A26 26 0 0 1 354 74V100" />
            <path d="M382 48L408 98M434 48L396 124" />
          </g>
        </svg>
      </span>
    </div>
  );
}
