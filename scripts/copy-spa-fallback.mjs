import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// GitHub Pages sert 404.html pour une URL inconnue. On y recopie l'app pour que
// les routes du site (/traffic, /gps/start, /aide, /<identifiant>/, etc.)
// continuent de fonctionner après un rechargement.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(root, 'dist', 'index.html');
const target = resolve(root, 'dist', '404.html');

if (!existsSync(source)) {
  console.error('dist/index.html introuvable : 404.html non créé.');
  process.exit(1);
}

copyFileSync(source, target);
console.log('GoodNy · dist/404.html créé (fallback SPA pour les routes du site).');

// Pages de retour OAuth : le fournisseur revient sur le site, qui relaie vers
// l'API. Une vraie page statique évite une réponse 404 de GitHub Pages.
const callbacks = [
  resolve(root, 'dist', 'auth', 'vth', 'callback', 'index.html'),
  resolve(root, 'dist', 'auth', 'google', 'callback', 'index.html'),
];
for (const callback of callbacks) {
  mkdirSync(dirname(callback), { recursive: true });
  copyFileSync(source, callback);
}
console.log('GoodNy · pages de retour /auth/vth/callback et /auth/google/callback créées.');
