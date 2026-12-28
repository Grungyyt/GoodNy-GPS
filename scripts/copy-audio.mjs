import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Les annonces vocales et leur manifeste vivent dans audio/ à la racine (servis par Vite en dev).
// On les copie dans dist/audio pour que le build statique et GitHub Pages les publient aussi.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(root, 'audio');
const target = resolve(root, 'dist', 'audio');

if (!existsSync(source)) {
  console.error('Dossier audio/ introuvable : les annonces vocales ne sont pas copiées.');
  process.exit(1);
}

mkdirSync(dirname(target), { recursive: true });
cpSync(source, target, { recursive: true });
console.log('GoodNy · audio/ copié dans dist/audio (WAV + manifeste).');
