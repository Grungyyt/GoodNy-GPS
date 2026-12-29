#!/usr/bin/env node
/**
 * Générateur du kit de logos GoodNy.
 *
 * Produit un concept (goodny) × 5 mises en page × 3 déclinaisons de couleur
 * dans brand/logos/goodny/<mise-en-page>/<variante>.svg :
 *   mises en page : horizontal, vertical, icon, round, wordmark
 *   variantes     : full-color, mono-dark, mono-light
 *
 * Le symbole est le carré bleu #2456F5 au N-itinéraire blanc et point soleil
 * #FFB020 ; le mot-symbole linéaire « GoodNy » reprend les tracés du logo
 * fourni (Good dans la couleur du texte, Ny dans la couleur de marque).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const outRoot = join(root, 'brand', 'logos');

const ICON_BLUE = '#2456F5';
const SUN = '#FFB020';
const INK = '#171433';
const BRAND = '#6C4DFF';
const WHITE = '#FFFFFF';

const CONCEPT = 'goodny';
const CONCEPT_META = {
  label: 'GoodNy',
  desc: 'Le N-itinéraire blanc sur carré bleu avec son point de départ soleil, accompagné du mot-symbole linéaire GoodNy.',
};

const LAYOUTS = ['horizontal', 'vertical', 'icon', 'round', 'wordmark'];
const VARIANTS = [
  { key: 'full-color', mode: 'full' },
  { key: 'mono-dark', mode: 'dark' },
  { key: 'mono-light', mode: 'light' },
];

/* Mot-symbole linéaire : repère d’origine 0..448 × 13..131. */
const WORD_VIEW = { x: -8, y: 10, width: 456, height: 124 };

function wordmarkBody(mode) {
  const goodColor = mode === 'light' ? WHITE : INK;
  const nyColor = mode === 'full' ? BRAND : goodColor;
  return (
    `<g fill="none" stroke-width="14" stroke-linecap="round" stroke-linejoin="round">` +
    `<g class="gn-good" stroke="${goodColor}">` +
    `<circle cx="26" cy="74" r="26"/>` +
    `<path d="M52 48V100A26 26 0 0 1 11 121"/>` +
    `<circle cx="98" cy="74" r="26"/>` +
    `<circle cx="170" cy="74" r="26"/>` +
    `<circle cx="242" cy="74" r="26"/>` +
    `<path d="M268 20V100"/>` +
    `</g>` +
    `<g class="gn-ny" stroke="${nyColor}">` +
    `<path d="M302 100V48M302 74A26 26 0 0 1 354 74V100"/>` +
    `<path d="M382 48L408 98M434 48L396 124"/>` +
    `</g>` +
    `</g>`
  );
}

function markBody(mode, shape = 'square') {
  const round = shape === 'circle';
  if (mode === 'full') {
    return (
      (round
        ? `<circle cx="60" cy="60" r="60" fill="${ICON_BLUE}"/>`
        : `<rect width="120" height="120" rx="28" fill="${ICON_BLUE}"/>`) +
      `<g fill="none" stroke="${WHITE}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round">` +
      `<path d="M36 86V38L84 86V36"/>` +
      `<path d="M70 45L84 30L98 45"/>` +
      `</g>` +
      `<circle cx="36" cy="86" r="11" fill="${SUN}"/>`
    );
  }
  const color = mode === 'light' ? WHITE : INK;
  const defs =
    `<mask id="gn-knock" maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120">` +
    (round
      ? `<circle cx="60" cy="60" r="60" fill="#fff"/>`
      : `<rect width="120" height="120" rx="28" fill="#fff"/>`) +
    `<g fill="none" stroke="#000" stroke-width="12" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="M36 86V38L84 86V36"/>` +
    `<path d="M70 45L84 30L98 45"/>` +
    `</g>` +
    `<circle cx="36" cy="86" r="11" fill="#000"/>` +
    `</mask>`;
  const body = round
    ? `<circle cx="60" cy="60" r="60" fill="${color}" mask="url(#gn-knock)"/>`
    : `<rect width="120" height="120" rx="28" fill="${color}" mask="url(#gn-knock)"/>`;
  return { defs, body };
}

function mark(mode, shape = 'square') {
  const result = markBody(mode, shape);
  return typeof result === 'string' ? { defs: '', body: result } : result;
}

function wrapSvg(width, height, title, desc, inner) {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-labelledby="gn-title gn-desc">\n` +
    `  <title id="gn-title">${title}</title>\n` +
    `  <desc id="gn-desc">${desc}</desc>\n` +
    `  ${inner}\n` +
    `</svg>\n`
  );
}

/** Place le mot-symbole (repère 456 × 124) centré sur (centerX, centerY). */
function wordmarkAt(scale, centerX, centerY, mode) {
  const tx = centerX - scale * (WORD_VIEW.x + WORD_VIEW.width / 2);
  const ty = centerY - scale * (WORD_VIEW.y + WORD_VIEW.height / 2);
  return `<g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${scale})">${wordmarkBody(mode)}</g>`;
}

function buildLayout(layout, mode, title, desc) {
  const piece = mark(mode, layout === 'round' ? 'circle' : 'square');
  const defs = piece.defs ? `  <defs>${piece.defs}</defs>\n` : '';

  if (layout === 'icon' || layout === 'round') {
    return {
      width: 128,
      height: 128,
      svg: wrapSvg(128, 128, title, desc, `${defs}  <g transform="translate(4 4)">${piece.body}</g>`),
    };
  }

  if (layout === 'wordmark') {
    const width = 472;
    const height = 140;
    const body = wordmarkAt(1, 236, 70, mode);
    return {
      width,
      height,
      svg: wrapSvg(width, height, title, desc, `  ${body}`),
    };
  }

  if (layout === 'horizontal') {
    const width = 532;
    const height = 144;
    const markX = 12;
    const markY = 12;
    const wordScale = 0.8;
    const wordWidth = WORD_VIEW.width * wordScale;
    const wordCenterX = markX + 120 + 20 + wordWidth / 2;
    const body = `<g transform="translate(${markX} ${markY})">${piece.body}</g>\n  ${wordmarkAt(wordScale, wordCenterX, height / 2, mode)}`;
    return {
      width,
      height,
      svg: wrapSvg(width, height, title, desc, `${defs}  ${body}`),
    };
  }

  if (layout === 'vertical') {
    const width = 360;
    const height = 264;
    const markX = (width - 120) / 2;
    const markY = 16;
    const wordScale = 0.72;
    const body = `<g transform="translate(${markX} ${markY})">${piece.body}</g>\n  ${wordmarkAt(wordScale, width / 2, 200, mode)}`;
    return {
      width,
      height,
      svg: wrapSvg(width, height, title, desc, `${defs}  ${body}`),
    };
  }

  throw new Error(`Mise en page inconnue : ${layout}`);
}

const variantLabel = (mode) =>
  mode === 'full' ? 'couleur' : mode === 'dark' ? 'monochrome foncé' : 'monochrome clair';

const manifest = { brand: 'GoodNy', concepts: [] };
const entry = {
  slug: CONCEPT,
  label: CONCEPT_META.label,
  description: CONCEPT_META.desc,
  files: [],
};
let count = 0;

for (const layout of LAYOUTS) {
  for (const variant of VARIANTS) {
    const vLabel = variantLabel(variant.mode);
    const layoutLabel = layout === 'round' ? 'ronde' : layout;
    const title = `GoodNy — ${layoutLabel} — ${vLabel}`;
    const desc =
      layout === 'round'
        ? `Le N-itinéraire blanc sur disque bleu avec son point de départ soleil. Mise en page ronde, déclinaison ${vLabel}.`
        : `${CONCEPT_META.desc} Mise en page ${layoutLabel}, déclinaison ${vLabel}.`;
    const built = buildLayout(layout, variant.mode, title, desc);
    const dir = join(outRoot, CONCEPT, layout);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, `${variant.key}.svg`), built.svg, 'utf8');
    entry.files.push({
      layout,
      variant: variant.key,
      path: `brand/logos/${CONCEPT}/${layout}/${variant.key}.svg`,
      width: built.width,
      height: built.height,
    });
    count += 1;
  }
}

manifest.concepts.push(entry);
writeFileSync(join(outRoot, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
console.log(`GoodNy · ${count} fichiers SVG générés dans brand/logos (${manifest.concepts.length} concept).`);
