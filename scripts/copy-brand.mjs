import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Le brand board et ses 48 logos vivent dans brand/ à la racine (servis par Vite en dev).
// On les copie dans dist/brand pour que le build statique les publie aussi.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(root, 'brand');
const target = resolve(root, 'dist', 'brand');

if (!existsSync(source)) {
  console.error('Dossier brand/ introuvable : brand board non copié.');
  process.exit(1);
}

mkdirSync(dirname(target), { recursive: true });
cpSync(source, target, { recursive: true });
console.log('GoodNy · brand/ copié dans dist/brand (brand board + logos).');
