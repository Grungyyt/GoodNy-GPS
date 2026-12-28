import { copyFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// GitHub Pages sert 404.html pour une URL inconnue. On y recopie l'app pour que
// /GoodNy-GPS/<identifiant>/ continue de fonctionner après un rechargement.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(root, 'dist', 'index.html');
const target = resolve(root, 'dist', '404.html');

if (!existsSync(source)) {
  console.error('dist/index.html introuvable : 404.html non créé.');
  process.exit(1);
}

copyFileSync(source, target);
console.log('GoodNy · dist/404.html créé (fallback SPA pour /<identifiant>/).');
