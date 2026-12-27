#!/usr/bin/env node
/**
 * Générateur du kit de logos GoodNy.
 *
 * Produit 4 concepts × 4 mises en page × 3 déclinaisons de couleur
 * dans brand/logos/<concept>/<mise-en-page>/<variante>.svg :
 *   concepts    : smile-pin (principal), good-loop, good-flow, wordmark (signature GN)
 *   mises en page : horizontal, vertical, icon, wordmark
 *   variantes   : full-color, mono-dark, mono-light
 *
 * Les tracés du logotype et du monogramme proviennent de Outfit ExtraBold (OFL),
 * converti en courbes (scripts/wordmark-800.json, scripts/monogram.json).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const outRoot = join(root, 'brand', 'logos');

const readJson = (name) => JSON.parse(readFileSync(join(__dirname, name), 'utf8'));
const W = readJson('wordmark-800.json');
const MONO = readJson('monogram.json');

const INK = '#0B1B36';
const BRAND = '#1E63F5';
const BRIGHT = '#2F7BFF';
const DEEP = '#0C70E4';
const CYAN = '#12BDF4';
const SUN = '#FFC93D';
const WHITE = '#FFFFFF';

const PIN_PATH =
  'M32 4.5C18.4 4.5 7.5 15.2 7.5 28.5C7.5 39.8 16.1 48.6 26.8 56.2C29.1 57.9 30.5 59 32 60.2C33.5 59 34.9 57.9 37.2 56.2C47.9 48.6 56.5 39.8 56.5 28.5C56.5 15.2 45.6 4.5 32 4.5Z';

const CONCEPTS = {
  'smile-pin': {
    label: 'Smile Pin',
    desc: 'Une épingle de carte souriante, bleu vers cyan, avec une étincelle de soleil jaune.',
  },
  'good-loop': {
    label: 'Good Loop',
    desc: 'Un G dessiné comme un itinéraire en boucle, terminé par un point de destination jaune.',
  },
  'good-flow': {
    label: 'Good Flow',
    desc: 'Un flux en N, comme une route qui serpente, avec un point de destination jaune.',
  },
  wordmark: {
    label: 'Signature GoodNy',
    desc: 'Le monogramme GN dans un badge bleu, accompagné du logotype GoodNy et de son sourire.',
  },
};

const LAYOUTS = ['horizontal', 'vertical', 'icon', 'wordmark'];
const VARIANTS = [
  { key: 'full-color', mode: 'full' },
  { key: 'mono-dark', mode: 'dark' },
  { key: 'mono-light', mode: 'light' },
];

/* ------------------------------------------------------------------ */
/* Logotype (Outfit ExtraBold vectorisé)                              */
/* ------------------------------------------------------------------ */

/**
 * Retourne les defs et le corps du logotype « GoodNy ».
 * tx / ty / scale placent le texte ; la ligne de base est à y = 0 dans
 * les données d'origine.
 */
function wordmark({ mode, tx, ty, scale }) {
  const goodColor = mode === 'light' ? WHITE : INK;
  const nyColor = mode === 'full' ? 'url(#gn-ny)' : goodColor;
  const defs =
    mode === 'full'
      ? `<linearGradient id="gn-ny" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0" stop-color="${BRAND}"/><stop offset="1" stop-color="${CYAN}"/></linearGradient>`
      : '';
  const body =
    `<g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${scale})">` +
    `<path d="${W.good}" fill="${goodColor}"/>` +
    `<path d="${W.ny}" fill="${nyColor}"/>` +
    `</g>`;
  return { defs, body };
}

/** Swoosh « sourire » sous « Good », signature du concept wordmark. */
function smileSwoosh(mode) {
  const color = mode === 'light' ? WHITE : INK;
  const stroke = mode === 'full' ? 'url(#gn-swoosh)' : color;
  const dotFill = mode === 'full' ? SUN : color;
  const defs =
    mode === 'full'
      ? `<linearGradient id="gn-swoosh" x1="16" y1="108" x2="170" y2="100" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${BRAND}"/><stop offset="1" stop-color="${CYAN}"/></linearGradient>`
      : '';
  const body =
    `<path d="M16 99C44 112 82 114 116 104C136 98 152 97 170 101" fill="none" stroke="${stroke}" stroke-width="5.5" stroke-linecap="round"/>` +
    `<circle cx="183.5" cy="103.5" r="5.4" fill="${dotFill}"${mode === 'full' ? ` stroke="${WHITE}" stroke-width="2.2"` : ''}/>`;
  return { defs, body };
}

/* ------------------------------------------------------------------ */
/* Marques (repère 64 × 64)                                           */
/* ------------------------------------------------------------------ */

function smilePinMark(mode) {
  if (mode === 'full') {
    const defs =
      `<linearGradient id="gn-mark" x1="10" y1="6" x2="55" y2="60" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${BRIGHT}"/><stop offset="1" stop-color="${CYAN}"/></linearGradient>`;
    const body =
      `<path d="${PIN_PATH}" fill="url(#gn-mark)"/>` +
      `<path d="M15.2 21.2C17.8 13.8 24.4 9.8 32 9.6" fill="none" stroke="${WHITE}" stroke-opacity="0.28" stroke-width="2.4" stroke-linecap="round"/>` +
      `<circle cx="23.3" cy="26.8" r="3.3" fill="${WHITE}"/>` +
      `<circle cx="40.7" cy="26.8" r="3.3" fill="${WHITE}"/>` +
      `<path d="M21.3 35.2C24.4 40.6 39.6 40.6 42.7 35.2" fill="none" stroke="${WHITE}" stroke-width="3.8" stroke-linecap="round"/>` +
      `<circle cx="53.5" cy="13.5" r="5.5" fill="${SUN}" stroke="${WHITE}" stroke-width="2.4"/>`;
    return { defs, body };
  }
  const color = mode === 'light' ? WHITE : INK;
  const defs =
    `<mask id="gn-knock" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">` +
    `<rect x="0" y="0" width="64" height="64" fill="#000"/>` +
    `<path d="${PIN_PATH}" fill="#fff"/>` +
    `<circle cx="23.3" cy="26.8" r="3.3" fill="#000"/>` +
    `<circle cx="40.7" cy="26.8" r="3.3" fill="#000"/>` +
    `<path d="M21.3 35.2C24.4 40.6 39.6 40.6 42.7 35.2" fill="none" stroke="#000" stroke-width="3.8" stroke-linecap="round"/>` +
    `<circle cx="53.5" cy="13.5" r="8.9" fill="#000"/>` +
    `<circle cx="53.5" cy="13.5" r="5.5" fill="#fff"/>` +
    `</mask>`;
  const body = `<rect x="0" y="0" width="64" height="64" fill="${color}" mask="url(#gn-knock)"/>`;
  return { defs, body };
}

function goodLoopMark(mode) {
  const path = 'M47.6 17.9A21 21 0 1 0 53 32H47.2';
  if (mode === 'full') {
    const defs =
      `<linearGradient id="gn-mark" x1="12" y1="12" x2="53" y2="50" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${BRIGHT}"/><stop offset="1" stop-color="${CYAN}"/></linearGradient>`;
    const body =
      `<path d="${path}" fill="none" stroke="url(#gn-mark)" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<circle cx="33.5" cy="32" r="5.5" fill="${SUN}" stroke="${WHITE}" stroke-width="2.2"/>`;
    return { defs, body };
  }
  const color = mode === 'light' ? WHITE : INK;
  const body =
    `<path d="${path}" fill="none" stroke="${color}" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="33.5" cy="32" r="5.5" fill="${color}"/>`;
  return { defs: '', body };
}

function goodFlowMark(mode) {
  const path = 'M15 49V28Q15 16 24 22L40 43Q49 54 49 39V27';
  if (mode === 'full') {
    const defs =
      `<linearGradient id="gn-mark" x1="15" y1="50" x2="49" y2="14" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${BRAND}"/><stop offset="1" stop-color="${CYAN}"/></linearGradient>`;
    const body =
      `<path d="${path}" fill="none" stroke="url(#gn-mark)" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<circle cx="15" cy="49" r="2.7" fill="${WHITE}"/>` +
      `<circle cx="49" cy="12.5" r="6.2" fill="${SUN}" stroke="${WHITE}" stroke-width="2.2"/>`;
    return { defs, body };
  }
  const color = mode === 'light' ? WHITE : INK;
  const body =
    `<path d="${path}" fill="none" stroke="${color}" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="49" cy="12.5" r="6.2" fill="${color}"/>`;
  return { defs: '', body };
}

const G = MONO.G;
const N = MONO.N;

function monogramLetters(fill) {
  const s = 0.31;
  const gap = 3.6;
  const [gx0, gy0, gx1] = G.bounds;
  const [nx0, ny0, nx1] = N.bounds;
  const gVisW = (gx1 - gx0) * s;
  const nVisW = (nx1 - nx0) * s;
  const total = gVisW + gap + nVisW;
  const left = (64 - total) / 2;
  const gVisH = (G.bounds[3] - gy0) * s;
  const top = 32 - gVisH / 2;
  const baseline = top + -gy0 * s;
  const gx = left - gx0 * s;
  const nx = left + gVisW + gap - nx0 * s;
  return (
    `<g transform="translate(${gx.toFixed(2)} ${baseline.toFixed(2)}) scale(${s})"><path d="${G.path}" fill="${fill}"/></g>` +
    `<g transform="translate(${nx.toFixed(2)} ${baseline.toFixed(2)}) scale(${s})"><path d="${N.path}" fill="${fill}"/></g>`
  );
}

function wordmarkMark(mode) {
  if (mode === 'full') {
    const defs =
      `<linearGradient id="gn-badge" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${BRIGHT}"/><stop offset="0.55" stop-color="${BRAND}"/><stop offset="1" stop-color="${CYAN}"/></linearGradient>`;
    const body = `<rect x="4" y="4" width="56" height="56" rx="15" fill="url(#gn-badge)"/>${monogramLetters(WHITE)}`;
    return { defs, body };
  }
  const color = mode === 'light' ? WHITE : INK;
  const defs =
    `<mask id="gn-knock" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">` +
    `<rect x="4" y="4" width="56" height="56" rx="15" fill="#fff"/>` +
    monogramLetters('#000') +
    `</mask>`;
  const body = `<rect x="4" y="4" width="56" height="56" rx="15" fill="${color}" mask="url(#gn-knock)"/>`;
  return { defs, body };
}

function mark(concept, mode) {
  switch (concept) {
    case 'smile-pin':
      return smilePinMark(mode);
    case 'good-loop':
      return goodLoopMark(mode);
    case 'good-flow':
      return goodFlowMark(mode);
    case 'wordmark':
      return wordmarkMark(mode);
    default:
      throw new Error(`Concept inconnu : ${concept}`);
  }
}

/* ------------------------------------------------------------------ */
/* Mises en page                                                      */
/* ------------------------------------------------------------------ */

const WORD_BOUNDS = W.bounds; // x: 2.75, y: -72.9, width: 370.93, height: 93.65
const WORD_CAP = -WORD_BOUNDS.y; // 72.9 (hauteur au-dessus de la ligne de base)

function wrapSvg(width, height, title, desc, inner) {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-labelledby="gn-title gn-desc">\n` +
    `  <title id="gn-title">${title}</title>\n` +
    `  <desc id="gn-desc">${desc}</desc>\n` +
    `${inner}\n` +
    `</svg>\n`
  );
}

function svgDocument(width, height, title, desc, pieces) {
  const defs = pieces
    .map((piece) => piece.defs)
    .filter(Boolean)
    .join('');
  const body = pieces.map((piece) => piece.body).join('\n');
  const inner = defs ? `  <defs>${defs}</defs>\n  ${body}` : `  ${body}`;
  return wrapSvg(width, height, title, desc, inner);
}

function buildLayout(concept, layout, mode) {
  const meta = CONCEPTS[concept];
  const variantLabel = mode === 'full' ? 'couleur' : mode === 'dark' ? 'monochrome foncé' : 'monochrome clair';
  const title = `GoodNy — ${meta.label} — ${layout} — ${variantLabel}`;
  const desc = `${meta.desc} Mise en page ${layout}, déclinaison ${variantLabel}.`;

  if (layout === 'icon') {
    return buildIcon(concept, mode, title, desc);
  }

  if (layout === 'wordmark') {
    // Logotype seul : 310 × 102 ; la signature GN ajoute le sourire (310 × 124).
    const scale = 0.78;
    const left = 10;
    const top = 14;
    const tx = left - WORD_BOUNDS.x * scale;
    const baseline = top + WORD_CAP * scale;
    if (concept === 'wordmark') {
      const word = wordmark({ mode, tx, ty: baseline, scale });
      const swoosh = smileSwoosh(mode);
      const width = 310;
      const height = 124;
      return {
        width,
        height,
        svg: svgDocument(width, height, title, desc, [word, swoosh]),
      };
    }
    const word = wordmark({ mode, tx, ty: baseline, scale });
    return { width: 310, height: 102, svg: svgDocument(310, 102, title, desc, [word]) };
  }

  if (layout === 'horizontal') {
    // Marque à gauche (104 px), logotype à droite (échelle 0,66).
    const width = 386;
    const height = 120;
    const markSize = 104;
    const markX = 6;
    const markY = 8;
    const markScale = markSize / 64;
    const wordScale = 0.66;
    const wordLeft = markX + markSize + 18;
    const wordTop = 60 - (WORD_CAP * wordScale) / 2;
    const tx = wordLeft - WORD_BOUNDS.x * wordScale;
    const baseline = wordTop + WORD_CAP * wordScale;
    const markPiece = mark(concept, mode);
    const word = wordmark({ mode, tx, ty: baseline, scale: wordScale });
    const body = `<g transform="translate(${markX} ${markY}) scale(${markScale})">${markPiece.body}</g>\n  ${word.body}`;
    return {
      width,
      height,
      svg: svgDocument(width, height, title, desc, [
        { defs: markPiece.defs, body },
        { defs: word.defs, body: '' },
      ]),
    };
  }

  if (layout === 'vertical') {
    // Marque au-dessus (112 px), logotype centré dessous (échelle 0,66).
    const width = 360;
    const height = 206;
    const markSize = 112;
    const markX = (width - markSize) / 2;
    const markY = 8;
    const markScale = markSize / 64;
    const wordScale = 0.66;
    const wordWidth = WORD_BOUNDS.width * wordScale;
    const wordLeft = (width - wordWidth) / 2;
    const wordTop = 128;
    const tx = wordLeft - WORD_BOUNDS.x * wordScale;
    const baseline = wordTop + WORD_CAP * wordScale;
    const markPiece = mark(concept, mode);
    const word = wordmark({ mode, tx, ty: baseline, scale: wordScale });
    const body = `<g transform="translate(${markX} ${markY}) scale(${markScale})">${markPiece.body}</g>\n  ${word.body}`;
    return {
      width,
      height,
      svg: svgDocument(width, height, title, desc, [
        { defs: markPiece.defs, body },
        { defs: word.defs, body: '' },
      ]),
    };
  }

  throw new Error(`Mise en page inconnue : ${layout}`);
}

/* ------------------------------------------------------------------ */
/* Génération                                                         */
/* ------------------------------------------------------------------ */

// Cas particulier de l'icône : la marque est mise à l'échelle ×2 dans un carré 128.
function buildIcon(concept, mode, title, desc) {
  const markPiece = mark(concept, mode);
  return {
    width: 128,
    height: 128,
    svg: svgDocument(128, 128, title, desc, [
      { defs: markPiece.defs, body: `<g transform="translate(0 0) scale(2)">${markPiece.body}</g>` },
    ]),
  };
}

const manifest = { brand: 'GoodNy', concepts: [] };
let count = 0;

for (const concept of Object.keys(CONCEPTS)) {
  const meta = CONCEPTS[concept];
  const entry = { slug: concept, label: meta.label, description: meta.desc, files: [] };
  for (const layout of LAYOUTS) {
    for (const variant of VARIANTS) {
      const variantLabel =
        variant.mode === 'full' ? 'couleur' : variant.mode === 'dark' ? 'monochrome foncé' : 'monochrome clair';
      const title = `GoodNy — ${meta.label} — ${layout} — ${variantLabel}`;
      const desc = `${meta.desc} Mise en page ${layout}, déclinaison ${variantLabel}.`;
      const built =
        layout === 'icon'
          ? buildIcon(concept, variant.mode, title, desc)
          : buildLayout(concept, layout, variant.mode);
      const dir = join(outRoot, concept, layout);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, `${variant.key}.svg`), built.svg, 'utf8');
      entry.files.push({
        layout,
        variant: variant.key,
        path: `brand/logos/${concept}/${layout}/${variant.key}.svg`,
        width: built.width,
        height: built.height,
      });
      count += 1;
    }
  }
  manifest.concepts.push(entry);
}

writeFileSync(join(outRoot, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
console.log(`GoodNy · ${count} fichiers SVG générés dans brand/logos (${manifest.concepts.length} concepts).`);
