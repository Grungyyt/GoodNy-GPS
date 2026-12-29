import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Le site est servi à la racine du domaine personnalisé https://goodny.vth-mc.fr/.
// En développement, la racine reste / pour que http://localhost:3000/ fonctionne.
// `vite preview` sert donc aussi le build à la racine.
export default defineConfig(() => ({
  base: '/',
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
