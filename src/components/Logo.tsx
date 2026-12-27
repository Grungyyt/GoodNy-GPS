import { useId } from 'react';

interface LogoMarkProps {
  size?: number;
  className?: string;
}

/** Symbole GoodNy : une épingle souriante avec une étincelle de soleil. */
export function LogoMark({ size = 40, className }: LogoMarkProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `gn-blue-${uid}`;
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={gradId} x1="10" y1="6" x2="55" y2="60" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2F7BFF" />
          <stop offset="1" stopColor="#12BDF4" />
        </linearGradient>
      </defs>
      <path
        d="M32 4.5C18.4 4.5 7.5 15.2 7.5 28.5C7.5 39.8 16.1 48.6 26.8 56.2C29.1 57.9 30.5 59 32 60.2C33.5 59 34.9 57.9 37.2 56.2C47.9 48.6 56.5 39.8 56.5 28.5C56.5 15.2 45.6 4.5 32 4.5Z"
        fill={`url(#${gradId})`}
      />
      <path
        d="M15.2 21.2C17.8 13.8 24.4 9.8 32 9.6"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.28"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="23.3" cy="26.8" r="3.3" fill="#FFFFFF" />
      <circle cx="40.7" cy="26.8" r="3.3" fill="#FFFFFF" />
      <path
        d="M21.3 35.2C24.4 40.6 39.6 40.6 42.7 35.2"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      <circle cx="53.5" cy="13.5" r="5.5" fill="#FFC93D" stroke="#FFFFFF" strokeWidth="2.4" />
    </svg>
  );
}

interface LogoProps {
  size?: number;
  className?: string;
}

/** Logotype horizontal : symbole + « GoodNy ». */
export function Logo({ size = 34, className = '' }: LogoProps) {
  return (
    <div className={`logo ${className}`.trim()} role="img" aria-label="GoodNy">
      <LogoMark size={size} />
      <span
        className="logo__word"
        style={{ fontSize: Math.round(size * 0.93) }}
        aria-hidden="true"
      >
        Good<span>Ny</span>
      </span>
    </div>
  );
}
