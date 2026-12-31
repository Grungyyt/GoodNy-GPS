import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/nunito';
import 'leaflet/dist/leaflet.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/app.css';
import './styles/map.css';
import './styles/overlays.css';
import './styles/pages.css';
import './styles/responsive.css';
import App from './App';
import SitePage from './components/SitePage';
import OfflineNotice from './components/OfflineNotice';
import SkipLink from './components/SkipLink';
import { forwardAuthCallback } from './lib/authApi';
import { resolveSiteRoute } from './lib/siteRoutes';

function registerServiceWorker(): void {
  if (!import.meta.env.PROD || typeof navigator === 'undefined') return;
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener(
    'load',
    () => {
      void navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
        console.error('Service worker GoodNy non enregistré :', error);
      });
    },
    { once: true },
  );
}

// Le retour Google/VTH arrive sur le site (page statique) : on le renvoie
// aussitôt vers l'API, qui seule détient les clés privées.
if (forwardAuthCallback()) {
  const root = document.getElementById('root');
  if (root) root.textContent = 'Connexion en cours…';
} else {
  // Chaque URL connue ouvre la carte ou une page d'information ; GitHub Pages
  // sert 404.html (copie de index.html) pour les chemins sans fichier.
  const route = resolveSiteRoute(window.location.pathname);
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <SkipLink />
      <OfflineNotice />
      {route.kind === 'info' ? <SitePage route={route} /> : <App />}
    </StrictMode>,
  );
  registerServiceWorker();
}
