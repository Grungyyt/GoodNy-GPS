import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { Info, X } from 'lucide-react';
import {
  fetchGoogleAuthUrl,
  fetchVthAuthUrl,
  signIn,
  signUp,
  type AuthSession,
} from '../lib/authApi';
import { ReportsApiError } from '../lib/reportsApi';

interface AuthModalProps {
  onClose: () => void;
  onSuccess: (session: AuthSession) => void;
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
 * Fenêtre de compte : connexion VTH, Google ou compte e-mail GoodNy
 * (e-mail + mot de passe). Un compte est nécessaire pour gagner des points.
 */
export function AuthModal({ onClose, onSuccess }: AuthModalProps) {
  const sheetRef = useRef<HTMLElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const [mode, setMode] = useState<'signup' | 'login'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'form' | 'google' | 'vth' | null>(null);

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

  const toggleMode = () => {
    setMode((previous) => (previous === 'signup' ? 'login' : 'signup'));
    setError(null);
  };

  const handleVth = async () => {
    if (busy) return;
    setError(null);
    setBusy('vth');
    try {
      const url = await fetchVthAuthUrl(window.location.origin);
      window.location.assign(url);
    } catch (caught) {
      setBusy(null);
      setError(
        caught instanceof ReportsApiError
          ? caught.message
          : 'Connexion VTH impossible pour le moment. Utilisez un compte e-mail GoodNy.',
      );
    }
  };

  const handleGoogle = async () => {
    if (busy) return;
    setError(null);
    setBusy('google');
    try {
      const url = await fetchGoogleAuthUrl(window.location.origin);
      window.location.assign(url);
    } catch (caught) {
      setBusy(null);
      setError(
        caught instanceof ReportsApiError
          ? caught.message
          : 'Connexion Google impossible pour le moment. Utilisez un compte e-mail GoodNy.',
      );
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Entrez votre adresse e-mail.');
      return;
    }
    if (mode === 'signup' && password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (!password) {
      setError('Entrez votre mot de passe.');
      return;
    }
    setError(null);
    setBusy('form');
    try {
      const session =
        mode === 'signup'
          ? await signUp(cleanEmail, password)
          : await signIn(cleanEmail, password);
      onSuccess(session);
    } catch (caught) {
      setError(
        caught instanceof ReportsApiError
          ? caught.message
          : 'Connexion impossible. Vérifiez votre réseau et réessayez.',
      );
    } finally {
      setBusy(null);
    }
  };

  const signingUp = mode === 'signup';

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
            <h2 id="auth-title">{signingUp ? 'Créer votre compte' : 'Se connecter'}</h2>
            <p>Un compte est nécessaire pour gagner et garder vos points.</p>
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
            onClick={() => void handleVth()}
            disabled={busy !== null}
          >
            <span className="auth-vth-icon" aria-hidden="true">V</span>
            <span>{busy === 'vth' ? 'Ouverture de VTH…' : 'Continuer avec VTH'}</span>
          </button>
          <button
            type="button"
            className="auth-google"
            onClick={() => void handleGoogle()}
            disabled={busy !== null}
          >
            <GoogleIcon />
            <span>{busy === 'google' ? 'Ouverture de Google…' : 'Continuer avec Google'}</span>
          </button>
          <div className="auth-divider">
            <span>ou avec un compte e-mail GoodNy</span>
          </div>
        </div>

        <form className="auth-form" onSubmit={(event) => void handleSubmit(event)} noValidate>
          <label className="auth-field">
            <span>Adresse e-mail</span>
            <input
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              placeholder="vous@exemple.fr"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={busy !== null}
              required
            />
          </label>
          <label className="auth-field">
            <span>Mot de passe</span>
            <input
              type="password"
              name="password"
              autoComplete={signingUp ? 'new-password' : 'current-password'}
              placeholder={signingUp ? '8 caractères minimum' : 'Votre mot de passe'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={busy !== null}
              minLength={signingUp ? 8 : undefined}
              required
            />
          </label>
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="auth-submit" disabled={busy !== null}>
            {busy === 'form'
              ? 'Patientez…'
              : signingUp
                ? 'Créer mon compte e-mail'
                : 'Se connecter'}
          </button>
        </form>

        <p className="auth-switch">
          {signingUp ? 'Déjà un compte ?' : 'Pas encore de compte ?'}{' '}
          <button type="button" onClick={toggleMode} disabled={busy !== null}>
            {signingUp ? 'Se connecter' : 'Créer un compte e-mail'}
          </button>
        </p>

        <p className="report-sheet__note">
          <Info size={14} aria-hidden="true" />
          Vos points sont liés à votre compte. VTH et Google ouvrent votre compte existant ; le
          compte e-mail GoodNy demande seulement un e-mail et un mot de passe.
        </p>
      </section>
    </div>
  );
}
