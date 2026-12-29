import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/nunito';
import 'leaflet/dist/leaflet.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/app.css';
import './styles/map.css';
import './styles/overlays.css';
import './styles/responsive.css';
import App from './App';
import { forwardAuthCallback } from './lib/authApi';

// Le retour Google/VTH arrive sur le site (page statique) : on le renvoie
// aussitôt vers l'API, qui seule détient les clés privées.
if (forwardAuthCallback()) {
  const root = document.getElementById('root');
  if (root) root.textContent = 'Connexion en cours…';
} else {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
