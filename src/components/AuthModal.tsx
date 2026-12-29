import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Info, X } from 'lucide-react';
import { fetchGoogleAuthUrl, fetchVthAuthUrl } from '../lib/authApi';
import { ReportsApiError } from '../lib/reportsApi';

interface AuthModalProps {
  onClose: () => void;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.75h3.56c2.08-1.92 3.28-4.74 3.28-8.08z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.75c-.98.66-2.24 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.12a6.6 6.6 0 0 1 0-4.24V7.04H2.18a11 11 0 0 0 0 9.92l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.04l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"
      />
    </svg>
  );
}

/**
 * Fenêtre de compte : connexion VTH ou Google uniquement. Un compte est
 * nécessaire pour gagner et garder des points communauté.
 */
export function AuthModal({ onClose }: AuthModalProps) {
  const sheetRef = useRef<HTMLElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'google' | 'vth' | null>(null);

  useEffect(() => {
    restoreRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    sheetRef.current?.focus({ preventScroll: true });
    return () => {
      const target = restoreRef.current;
      if (target && target.isConnected) target.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const handleKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Tab') return;
    const sheet = sheetRef.current;
    if (!sheet) return;
    const focusables = Array.from(
      sheet.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    );
    if (focusables.length === 0) {
      event.preventDefault();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    if (event.shiftKey) {
      if (active === sheet || active === first) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const startAuth = async (provider: 'vth' | 'google') => {
    if (busy) return;
    setError(null);
    setBusy(provider);
    try {
      const url =
        provider === 'vth'
          ? await fetchVthAuthUrl(window.location.origin)
          : await fetchGoogleAuthUrl(window.location.origin);
      window.location.assign(url);
    } catch (caught) {
      setBusy(null);
      setError(
        caught instanceof ReportsApiError
          ? caught.message
          : `Connexion ${provider === 'vth' ? 'VTH' : 'Google'} impossible pour le moment. Réessayez.`,
      );
    }
  };

  return (
    <div className="report-layer auth-layer">
      <button
        type="button"
        className="report-layer__scrim"
        onClick={onClose}
        aria-label="Fermer la fenêtre de compte"
        tabIndex={-1}
      />
      <section
        ref={sheetRef}
        className="report-sheet auth-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
      >
        <header className="report-sheet__head">
          <div>
            <span className="eyebrow">Points communauté</span>
            <h2 id="auth-title">Se connecter</h2>
            <p>Un compte VTH ou Google est nécessaire pour gagner et garder vos points.</p>
          </div>
          <button
            type="button"
            className="icon-btn icon-btn--soft"
            onClick={onClose}
            aria-label="Fermer"
          >
            <X size={19} aria-hidden="true" />
          </button>
        </header>

        <div className="auth-options">
          <button
            type="button"
            className="auth-google"
            onClick={() => void startAuth('vth')}
            disabled={busy !== null}
          >
            <span className="auth-vth-icon" aria-hidden="true">V</span>
            <span>{busy === 'vth' ? 'Ouverture de VTH…' : 'Continuer avec VTH'}</span>
          </button>
          <button
            type="button"
            className="auth-google"
            onClick={() => void startAuth('google')}
            disabled={busy !== null}
          >
            <GoogleIcon />
            <span>{busy === 'google' ? 'Ouverture de Google…' : 'Continuer avec Google'}</span>
          </button>
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
        </div>

        <p className="report-sheet__note">
          <Info size={14} aria-hidden="true" />
          Vos points sont liés à votre compte VTH ou Google. Aucun mot de passe GoodNy n’est
          demandé.
        </p>
      </section>
    </div>
  );
}
