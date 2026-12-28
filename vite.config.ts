import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Le site GitHub Pages vit dans un sous-dossier : https://<compte>.github.io/GoodNy-GPS/.
// En développement, la racine reste / pour que http://localhost:3000/ fonctionne.
// `vite preview` tourne en mode production : il sert donc aussi le build sous /GoodNy-GPS/.
const PAGES_BASE = '/GoodNy-GPS/';

export default defineConfig(({ mode }) => ({
  base: mode === 'production' ? PAGES_BASE : '/',
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    // En développement, les appels /api partent vers l'API locale (Hono + Neon).
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
}));
