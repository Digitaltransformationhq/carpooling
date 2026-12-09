// CACommute — logo kit generator.
//
// The mark, redrawn as exact vectors from the original CACommute logo: a
// yellow C whose tail sweeps under an A, a road curving out from inside the A,
// and a destination dot at its foot. The primary mark keeps the original's
// finish (bright face, slim darker rim to the lower-left); flat and one-colour
// versions are for small sizes and print.
//
// Usage (tools live outside the repo, like the GSTInvoice Pro kit):
//   npm i opentype.js @resvg/resvg-js png-to-ico @fontsource/overpass   (in some folder T)
//   LOGO_TOOLS=T node brand/logo/build-logo.mjs brand/logo
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const TOOLS = process.env.LOGO_TOOLS;
if (!TOOLS) throw new Error('Set LOGO_TOOLS to the folder where the tools are installed.');
const req = createRequire(path.join(TOOLS, 'noop.js'));
const load = async (m) => import(pathToFileURL(req.resolve(m)).href);
const opentype = (await load('opentype.js')).default;
const { Resvg } = await load('@resvg/resvg-js');
const pngToIco = (await load('png-to-ico')).default;

const OUT = process.argv[2] ?? '.';
const PNG = path.join(OUT, 'png');
fs.mkdirSync(PNG, { recursive: true });

// ---------- Brand colours (the app's road-sign tokens) ----------
export const C = {
  sign: '#FFC20E',      // Road-sign yellow
  signDeep: '#F0B000',  // Sign yellow, shade
  signInk: '#7A5600',   // Text on yellow
  asphalt: '#1C1B17',   // Asphalt
  ink: '#16150F',       // Ink
  paper: '#F4F2EC',     // Paper
  roadGrey: '#8A8578',  // "Commute" in the wordmark
  go: '#1D7A4B',        // Go green (status only)
};

// ---------- Geometry (512 grid, measured from the original artwork) ----------
const f = (v) => +v.toFixed(1);
const J = (p) => p.join(' ');
// C: slightly taller than wide; the hole sits a touch right and low, so the
// ring is heaviest at the top-left, as in the original.
const G = { cx: 219, cy: 230, R: 130, RY: 134, r: 84, icx: 224, icy: 231, topOut: -53, topIn: -50, tail: [272, 306] };
const po = (a) => [f(G.cx + G.R * Math.cos((a * Math.PI) / 180)), f(G.cy + G.RY * Math.sin((a * Math.PI) / 180))];
const pi = (a) => [f(G.icx + G.r * Math.cos((a * Math.PI) / 180)), f(G.icy + G.r * Math.sin((a * Math.PI) / 180))];
const C_PATH =
  `M${J(po(G.topOut))}A${G.R} ${G.RY} 0 1 0 ${J(po(108))}` +
  `C${J([200, 344])} ${J([246, 322])} ${J(G.tail)}C${J([266, 308.5])} ${J([261, 309.5])} ${J(pi(68))}` +
  `A${G.r} ${G.r} 0 1 1 ${J(pi(G.topIn))}Z`;
// A: legs at the same slope; the left leg stops where the C's tail passes.
const SLOPE = 0.59, AX = 308.5, OUT_Y = 153.5, IN_Y = 210.5;
const ax = (y, y0, side) => f(AX + side * (y - y0) * SLOPE);
const A_PATH =
  `M${ax(174, OUT_Y, -1)} 174Q${AX} ${OUT_Y - 2} ${ax(174, OUT_Y, 1)} 174` +
  `L${ax(362, OUT_Y, 1) + 1} 362L${ax(362, IN_Y, 1)} 362L${AX} ${IN_Y}` +
  `L${ax(296, IN_Y, -1)} 296L${ax(296, OUT_Y, -1)} 296Z`;
// Smooth curve through measured points (Catmull-Rom as cubic Béziers).
function through(pts) {
  const P = [pts[0], ...pts, pts.at(-1)];
  let d = `M${J(pts[0])}`;
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${J(p2)}`;
  }
  return d;
}
// Road: a smooth tapered ribbon — narrow, rounded end inside the A, sharp
// corner at the bottom right, long point to the bottom left.
const ROAD_PATH =
  'M301 269C314 280 315 296 301 305C270 325 222 348 176 361' +
  'Q236 368 300 367C318 348 340 324 340 302C339 286 330 275 314 269Q307 266 301 269Z';
const LANE_PATH = 'M314 278C323 290 325 305 316 316C303 331 282 343 248 354';
const DOT = { cx: 353, cy: 349, r: 16 };
const RIM = [-5, 5]; // depth of the original's 3D edge
const BOX = { x: 72, y: 84, w: 378, h: 300 };

/** The mark. A palette with `face`/`rim` gets the original's finish;
 *  otherwise it's flat `body` colour. `cut` is the background colour for the
 *  thin gap that lifts the road off the letters. */
let uid = 0;
function mark(pal) {
  const n = ++uid;
  const id = (k) => `cac${n}${k}`;
  const finish = !!pal.face;
  // The road's white gap cuts the letters and their 3D edge, never the background.
  const t = `transform="translate(${RIM[0]} ${RIM[1]})"`;
  const edge = pal.face ? `<path ${t} d="${C_PATH}"/><path ${t} d="${A_PATH}"/>` : '';
  let defs = `<clipPath id="${id('c')}"><path d="${C_PATH}"/><path d="${A_PATH}"/>${edge}</clipPath>`;
  let face = pal.body, rim = null;
  if (finish) {
    defs +=
      `<linearGradient id="${id('f')}" x1="0.2" y1="0" x2="0.55" y2="1"><stop offset="0" stop-color="${pal.face[0]}"/><stop offset="0.55" stop-color="${pal.face[1]}"/><stop offset="1" stop-color="${pal.face[2]}"/></linearGradient>` +
      `<linearGradient id="${id('r')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal.rim[0]}"/><stop offset="1" stop-color="${pal.rim[1]}"/></linearGradient>` +
      `<linearGradient id="${id('h')}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".35"/><stop offset=".6" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>`;
    face = `url(#${id('f')})`;
    rim = `url(#${id('r')})`;
  }
  const letters = (fill, dx = 0, dy = 0) =>
    `<g${dx || dy ? ` transform="translate(${f(dx)} ${f(dy)})"` : ''}><path fill="${fill}" d="${C_PATH}"/>` +
    `<path fill="${fill}" stroke="${fill}" stroke-width="10" stroke-linejoin="round" d="${A_PATH}"/></g>`;
  let s = `<defs>${defs}</defs>`;
  if (rim) for (let i = 12; i >= 1; i--) s += letters(rim, (RIM[0] * i) / 12, (RIM[1] * i) / 12);
  s += letters(face);
  if (pal.cut) s += `<path fill="none" stroke="${pal.cut}" stroke-width="10" clip-path="url(#${id('c')})" d="${ROAD_PATH}"/>`;
  s += `<path fill="${pal.road}" d="${ROAD_PATH}"/>`;
  s += `<path fill="none" stroke="${pal.lane}" stroke-width="6" stroke-dasharray="15 11" d="${LANE_PATH}"/>`;
  if (rim) s += `<circle fill="${rim}" cx="${DOT.cx + RIM[0] * 0.6}" cy="${DOT.cy + RIM[1] * 0.6}" r="${DOT.r}"/>`;
  s += `<circle fill="${face}" cx="${DOT.cx}" cy="${DOT.cy}" r="${DOT.r}"/>`;
  return s;
}

const FACE = ['#FFE21A', '#FFCB05', '#FFB400'];
const RIMC = ['#F2A900', '#E08E00'];
const PAL = {
  primary: { face: FACE, rim: RIMC, road: '#1F1F1D', lane: '#FFD21F', cut: '#FFFFFF' },
  flat: { body: C.sign, road: C.asphalt, lane: C.sign, cut: '#FFFFFF' },
  dark: { face: FACE, rim: RIMC, road: '#3A3832', lane: '#FFD21F', cut: C.asphalt },
  monoInk: { body: C.ink, road: C.ink, lane: '#FFFFFF', cut: '#FFFFFF' },
  monoWhite: { body: '#FFFFFF', road: '#FFFFFF', lane: C.asphalt, cut: C.asphalt },
  onSign: { body: C.ink, road: C.ink, lane: C.sign, cut: C.sign },
};

const svgDoc = (vb, inner, w, h) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"${w ? ` width="${w}" height="${h}"` : ''}>${inner}</svg>`;
const markSvg = (pal, bg) =>
  svgDoc(`${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}`, (bg ? `<rect x="${BOX.x}" y="${BOX.y}" width="${BOX.w}" height="${BOX.h}" fill="${bg}"/>` : '') + mark(pal));

// ---------- Wordmark: Overpass Black, outlined ----------
const fontFile = req.resolve('@fontsource/overpass/files/overpass-latin-900-normal.woff');
const buf = fs.readFileSync(fontFile);
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const SIZE = 200, TRACK = -0.04 * SIZE;
function word(text, x, y) {
  let d = '', cursor = x;
  for (const ch of text) {
    const g = font.charToGlyph(ch);
    d += g.getPath(cursor, y, SIZE).toPathData(1);
    cursor += (g.advanceWidth / font.unitsPerEm) * SIZE + TRACK;
  }
  return { d, end: cursor - TRACK };
}
const ca = word('CA', 0, 0);
const commute = word('Commute', ca.end + TRACK, 0);
const capH = (font.tables.os2.sCapHeight / font.unitsPerEm) * SIZE;
const WORD_W = Math.ceil(commute.end);
const wordmark = (caCol, rest) => `<path fill="${caCol}" d="${ca.d}"/><path fill="${rest}" d="${commute.d}"/>`;
// Wordmark box: baseline at y=0, cap height above it.
const descent = 0.22 * SIZE;

// ---------- Lockups ----------
function horizontal(pal, caCol, rest, bg) {
  // Mark at the wordmark's cap height × 1.9, vertically centred on it.
  const mh = capH * 1.9, s = mh / BOX.h, mw = BOX.w * s, gapX = capH * 0.5;
  const pad = capH * 0.35;
  const W = f(pad + mw + gapX + WORD_W + pad), H = f(mh + pad * 2);
  const wy = pad + mh / 2 + capH / 2;
  const inner =
    (bg ? `<rect width="${W}" height="${H}" fill="${bg}"/>` : '') +
    `<g transform="translate(${f(pad - BOX.x * s)} ${f(pad - BOX.y * s)}) scale(${f(s * 1000) / 1000})">${mark(pal)}</g>` +
    `<g transform="translate(${f(pad + mw + gapX)} ${f(wy)})">${wordmark(caCol, rest)}</g>`;
  return { svg: svgDoc(`0 0 ${W} ${H}`, inner), W, H };
}
function stacked(pal, caCol, rest) {
  const mh = capH * 3.2, s = mh / BOX.h, mw = BOX.w * s, pad = capH * 0.4;
  const W = f(Math.max(mw, WORD_W) + pad * 2), H = f(pad + mh + capH * 0.6 + capH + descent * 0.4 + pad);
  const inner =
    `<g transform="translate(${f((W - mw) / 2 - BOX.x * s)} ${f(pad - BOX.y * s)}) scale(${f(s * 1000) / 1000})">${mark(pal)}</g>` +
    `<g transform="translate(${f((W - WORD_W) / 2)} ${f(pad + mh + capH * 0.6 + capH)})">${wordmark(caCol, rest)}</g>`;
  return { svg: svgDoc(`0 0 ${W} ${H}`, inner), W, H };
}

// ---------- App icon: the full-colour mark on a white tile, as today ----------
function appIcon({ maskable = false, small = false } = {}) {
  const S = 512, k = maskable ? 0.62 : small ? 0.9 : 0.78;
  const s = (S * k) / Math.max(BOX.w, BOX.h);
  const tx = (S - BOX.w * s) / 2 - BOX.x * s, ty = (S - BOX.h * s) / 2 - BOX.y * s;
  const tile = maskable ? `<rect width="${S}" height="${S}" fill="#FFFFFF"/>` : `<rect width="${S}" height="${S}" rx="112" fill="#FFFFFF"/>`;
  return svgDoc(`0 0 ${S} ${S}`, tile + `<g transform="translate(${f(tx)} ${f(ty)}) scale(${f(s * 1000) / 1000})">${mark(small ? PAL.flat : PAL.primary)}</g>`);
}

// ---------- Write files ----------
const files = {
  'cacommute-mark.svg': markSvg(PAL.primary),
  'cacommute-mark-flat.svg': markSvg(PAL.flat),
  'cacommute-mark-dark-bg.svg': markSvg(PAL.dark, C.asphalt),
  'cacommute-mark-mono-ink.svg': markSvg(PAL.monoInk),
  'cacommute-mark-mono-white.svg': markSvg(PAL.monoWhite, C.asphalt),
  'cacommute-mark-on-yellow.svg': markSvg(PAL.onSign, C.sign),
  'cacommute-wordmark.svg': svgDoc(`-8 ${f(-capH - 16)} ${WORD_W + 16} ${f(capH + descent + 24)}`, wordmark(C.ink, C.roadGrey)),
  'cacommute-lockup-horizontal.svg': horizontal(PAL.primary, C.ink, C.roadGrey).svg,
  'cacommute-lockup-horizontal-dark.svg': horizontal(PAL.dark, C.paper, C.sign, C.asphalt).svg,
  'cacommute-lockup-stacked.svg': stacked(PAL.primary, C.ink, C.roadGrey).svg,
  'cacommute-app-icon.svg': appIcon(),
  'cacommute-app-icon-maskable.svg': appIcon({ maskable: true }),
  'cacommute-app-icon-small.svg': appIcon({ small: true }),
};
for (const [name, svg] of Object.entries(files)) fs.writeFileSync(path.join(OUT, name), svg);

const png = (svg, w) => new Resvg(svg, { fitTo: { mode: 'width', value: w } }).render().asPng();
const pngs = {
  'mark-16.png': [files['cacommute-mark-flat.svg'], 16],
  'mark-32.png': [files['cacommute-mark-flat.svg'], 32],
  'mark-64.png': [files['cacommute-mark.svg'], 64],
  'mark-256.png': [files['cacommute-mark.svg'], 256],
  'mark-1024.png': [files['cacommute-mark.svg'], 1024],
  'mark-dark-bg-1024.png': [files['cacommute-mark-dark-bg.svg'], 1024],
  'lockup-horizontal-2000.png': [files['cacommute-lockup-horizontal.svg'], 2000],
  'lockup-horizontal-dark-2000.png': [files['cacommute-lockup-horizontal-dark.svg'], 2000],
  'lockup-stacked-1200.png': [files['cacommute-lockup-stacked.svg'], 1200],
  'app-icon-16.png': [files['cacommute-app-icon-small.svg'], 16],
  'app-icon-32.png': [files['cacommute-app-icon-small.svg'], 32],
  'app-icon-48.png': [files['cacommute-app-icon-small.svg'], 48],
  'app-icon-180.png': [files['cacommute-app-icon.svg'], 180],
  'app-icon-192.png': [files['cacommute-app-icon.svg'], 192],
  'app-icon-512.png': [files['cacommute-app-icon.svg'], 512],
  'app-icon-1024.png': [files['cacommute-app-icon.svg'], 1024],
  'app-icon-maskable-192.png': [files['cacommute-app-icon-maskable.svg'], 192],
  'app-icon-maskable-512.png': [files['cacommute-app-icon-maskable.svg'], 512],
};
for (const [name, [svg, w]] of Object.entries(pngs)) fs.writeFileSync(path.join(PNG, name), png(svg, w));
fs.writeFileSync(
  path.join(OUT, 'favicon.ico'),
  await pngToIco(['app-icon-16.png', 'app-icon-32.png', 'app-icon-48.png'].map((n) => fs.readFileSync(path.join(PNG, n))))
);

// Shared pieces for the brand sheet.
fs.writeFileSync(path.join(OUT, 'kit.json'), JSON.stringify({ colors: C, files: Object.keys(files), geometry: { C: C_PATH, A: A_PATH, road: ROAD_PATH, lane: LANE_PATH, dot: DOT, rim: RIM, box: BOX, face: FACE, rimColors: RIMC } }, null, 2));
console.log(`Wrote ${Object.keys(files).length} SVGs, ${Object.keys(pngs).length} PNGs and favicon.ico to ${OUT}`);

// ---------- Brand sheet (brand-sheet.html) ----------
const inline = (name) => files[name].replace('<svg ', '<svg class="art" ');
const sw = (name, hex, dark) =>
  `<div class="sw" style="background:${hex};color:${dark ? '#fff' : C.ink}"><b>${name}</b><span>${hex}</span></div>`;
const sheet = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>CACommute · logo</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Overpass:wght@400;600;800;900&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0}
body{background:${C.paper};color:${C.ink};font:400 15px/1.6 Overpass,system-ui,sans-serif;font-feature-settings:"tnum";padding:64px 60px 80px;width:1240px}
h1{font-weight:900;font-size:44px;letter-spacing:-.03em;line-height:1.1}
h1 .d{color:${C.signDeep}}
.lede{max-width:700px;margin-top:12px;color:#4a473e}
h2{font-weight:900;font-size:22px;letter-spacing:-.02em;margin:56px 0 16px;display:flex;align-items:center;gap:10px}
h2:before{content:"";width:10px;height:10px;background:${C.sign};transform:rotate(45deg);outline:1.5px solid ${C.ink}}
.card{background:#fff;border-radius:18px;position:relative;overflow:hidden}
.cap{position:absolute;left:16px;bottom:12px;font-size:12px;font-weight:600;color:#6b675c}
.dark .cap{color:#bdb8aa}
.hero{display:grid;grid-template-columns:1fr 1fr;align-items:center;gap:40px;padding:56px;margin-top:36px}
.hero .art{width:100%;height:auto}
ol{padding-left:20px;font-size:14.5px}
ol li{margin:0 0 12px}
ol b{color:${C.signInk}}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
.grid5{display:grid;grid-template-columns:repeat(5,1fr);gap:16px}
.tile{height:240px;display:flex;align-items:center;justify-content:center;padding:36px 36px 44px}
.tile .art{max-width:100%;max-height:100%;height:auto}
.lock .art{width:88%}
.vari{height:200px}
.vari .art{height:120px;width:auto}
.dark{background:${C.asphalt}}
.yellow{background:${C.sign}}
.icons{height:230px;display:flex;align-items:flex-end;justify-content:center;gap:22px;padding-bottom:48px}
.icons figure{text-align:center;font-size:12px;color:#6b675c}
.icons img{display:block;margin:0 auto 6px}
.round img{border-radius:50%}
.sw{height:120px;border-radius:14px;padding:14px;display:flex;flex-direction:column;justify-content:flex-end;font-size:13px}
.sw b{font-weight:800}
.sw.line{box-shadow:inset 0 0 0 1px #d6d1c2}
.rules{padding:28px 32px;font-size:14.5px}
.rules li{margin:0 0 10px}
.clear{height:300px;display:flex;align-items:center;justify-content:center}
.clear div{outline:1.5px dashed #c9c3b1;padding:26px}
.clear .art{height:150px;width:auto;display:block}
.type{padding:28px 32px}
.type .big{font-weight:900;font-size:64px;letter-spacing:-.04em;line-height:1}
.type .row{display:flex;gap:28px;margin-top:18px;font-size:22px}
</style></head><body>
<h1>CACommute<span class="d"> ·</span> logo</h1>
<p class="lede">A yellow C whose tail sweeps under an A, and a road that curves out from inside the A toward a destination dot. CA for every member, the road for the shared drive, the dot for where you’re headed.</p>

<div class="card hero">
  <div>${inline('cacommute-mark.svg')}</div>
  <ol>
    <li><b>CA, first.</b> The two letters every member carries after their name, so the mark reads as “for Chartered Accountants” before anything else.</li>
    <li><b>The road out.</b> A road curves out from inside the A, with yellow lane markings, so the letters themselves hold the commute.</li>
    <li><b>The sweep.</b> The C’s tail sweeps under the A and lifts the road, like a kerb guiding the way, with a white gap keeping each piece crisp.</li>
    <li><b>The destination dot.</b> The dot at the A’s foot is the stop you’re heading to, the same idea as the pins on the ride map.</li>
    <li><b>Sign-yellow finish.</b> A bright yellow face with a slim darker edge to the lower-left gives the mark its depth. Below 64 px, and in print, use the flat version.</li>
  </ol>
</div>

<h2>Lockups</h2>
<div class="grid2">
  <div class="card tile lock">${inline('cacommute-lockup-horizontal.svg')}<span class="cap">Primary · horizontal</span></div>
  <div class="card tile lock dark">${inline('cacommute-lockup-horizontal-dark.svg')}<span class="cap">Horizontal · dark backgrounds</span></div>
  <div class="card tile" style="height:300px">${inline('cacommute-lockup-stacked.svg')}<span class="cap">Stacked</span></div>
  <div class="card tile lock" style="height:300px">${inline('cacommute-wordmark.svg')}<span class="cap">Wordmark only</span></div>
</div>

<h2>Mark variants</h2>
<div class="grid5">
  <div class="card tile vari">${inline('cacommute-mark-flat.svg')}<span class="cap">Flat · small sizes</span></div>
  <div class="card tile vari dark">${inline('cacommute-mark-dark-bg.svg')}<span class="cap">Dark backgrounds</span></div>
  <div class="card tile vari yellow">${inline('cacommute-mark-on-yellow.svg')}<span class="cap" style="color:${C.signInk}">On yellow</span></div>
  <div class="card tile vari">${inline('cacommute-mark-mono-ink.svg')}<span class="cap">One colour · print</span></div>
  <div class="card tile vari dark">${inline('cacommute-mark-mono-white.svg')}<span class="cap">Reversed</span></div>
</div>

<h2>App icon</h2>
<div class="grid3">
  <div class="card icons" style="align-items:center;padding-bottom:30px"><img src="png/app-icon-192.png" width="150" height="150" alt=""><span class="cap">iOS, Android, desktop</span></div>
  <div class="card icons round" style="align-items:center;padding-bottom:30px"><img src="png/app-icon-maskable-192.png" width="150" height="150" alt=""><span class="cap">PWA maskable (safe zone)</span></div>
  <div class="card icons">
    <figure><img src="png/app-icon-16.png" width="16" height="16" alt="">16</figure>
    <figure><img src="png/app-icon-32.png" width="32" height="32" alt="">32</figure>
    <figure><img src="png/app-icon-48.png" width="48" height="48" alt="">48</figure>
    <figure><img src="png/app-icon-180.png" width="90" height="90" alt="">180</figure>
    <span class="cap">Favicon and small sizes</span>
  </div>
</div>

<h2>Colour</h2>
<div class="grid5" style="grid-template-columns:repeat(6,1fr)">
  ${sw('Road-sign yellow', C.sign)}${sw('Sign shade', C.signDeep)}${sw('Asphalt', C.asphalt, true)}${sw('Ink', C.ink, true)}${sw('Road grey', C.roadGrey, true)}${sw('Paper', C.paper).replace('class="sw"', 'class="sw line"')}
</div>

<h2>Type</h2>
<div class="card type">
  <div class="big">Overpass Black</div>
  <p style="margin-top:10px;color:#4a473e">Overpass is drawn from Highway Gothic, the lettering on road signs. The wordmark is Overpass Black, tightened to −4% and converted to outlines: don't retype it. The app uses Overpass for everything, with tabular figures for times and seats.</p>
  <div class="row"><span style="font-weight:900">Black 900</span><span style="font-weight:800">ExtraBold 800</span><span style="font-weight:600">SemiBold 600</span><span style="font-weight:400">Regular 400</span></div>
</div>

<h2>Using it right</h2>
<div class="grid2">
  <div class="card clear"><div>${inline('cacommute-mark.svg')}</div><span class="cap">Clear space = the width of the A’s leg on every side</span></div>
  <ul class="card rules">
    <li>Keep clear space of at least the width of the A’s leg on every side.</li>
    <li>Minimum size: mark 16 px, horizontal lockup 120 px wide.</li>
    <li>Use the full-colour mark everywhere you can. Use the flat mark below 64 px, and one colour for print, stamps and embossing.</li>
    <li>On asphalt or photos use the dark version or the app-icon tile.</li>
    <li>Never rotate, stretch, outline, add shadows, or recolour the road or the yellow.</li>
    <li>Yellow text never sits on white. On light backgrounds the wordmark is ink and road grey.</li>
    <li>The name is always written CACommute: one word, CA in capitals.</li>
  </ul>
</div>
</body></html>`;
fs.writeFileSync(path.join(OUT, 'brand-sheet.html'), sheet);
console.log('Wrote brand-sheet.html');
