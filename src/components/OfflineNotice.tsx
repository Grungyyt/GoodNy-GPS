import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

/** Bandeau discret affiché quand le navigateur passe hors ligne. */
export function OfflineNotice() {
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );

  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    setOnline(navigator.onLine);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (online) return null;

  return (
    <div className="offline-notice" role="status" aria-live="polite">
      <WifiOff size={16} aria-hidden="true" />
      <span>Hors ligne · GoodNy utilise les données déjà chargées.</span>
    </div>
  );
}

export default OfflineNotice;
