import * as Q from './cues.mjs';

// ---------- easing ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t, a, b) => clamp((t - a) / (b - a));
const outCubic = (p) => 1 - Math.pow(1 - p, 3);
const outQuint = (p) => 1 - Math.pow(1 - p, 5);
const inOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const outBack = (p, s = 1.5) => 1 + (s + 1) * Math.pow(p - 1, 3) + s * Math.pow(p - 1, 2);
const lerp = (a, b, p) => a + (b - a) * p;
const n = (v, d = 3) => (+v).toFixed(d);

// ---------- the mark (exact paths from brand/logo/build-logo.mjs) ----------
const G = window.GEOM;
const INK = '#16150F', ROAD = '#1F1F1D', LANE = '#FFD21F';
const MCX = 263, MCY = 231.5;                 // optical centre of the mark
const VIS_H = 271, VIS_W = 348;               // visible size of the mark in its own units

// Guide lines the reveals travel along.
const ROAD_LINE = 'M160 364C240 360 300 342 322 318C336 302 333 280 304 262';
const a2p = (deg, r = 107, cx = 221, cy = 230) => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)];
const p110 = a2p(110), p314 = a2p(314);
const C_LINE = `M300 296L262 316Q222 336 ${n(p110[0], 1)} ${n(p110[1], 1)}A107 107 0 1 1 ${n(p314[0], 1)} ${n(p314[1], 1)}L330 116`;

const svg = document.getElementById('svg');
svg.innerHTML = `
<defs>
  <linearGradient id="face" gradientUnits="userSpaceOnUse" x1="150" y1="90" x2="330" y2="380"><stop offset="0" stop-color="${G.face[0]}"/><stop offset="0.55" stop-color="${G.face[1]}"/><stop offset="1" stop-color="${G.face[2]}"/></linearGradient>
  <linearGradient id="rim" gradientUnits="userSpaceOnUse" x1="0" y1="90" x2="0" y2="380"><stop offset="0" stop-color="${G.rimColors[0]}"/><stop offset="1" stop-color="${G.rimColors[1]}"/></linearGradient>
  <filter id="sh" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow id="shd" dx="0" dy="6" stdDeviation="10" flood-color="#5A4300" flood-opacity="0"/></filter>
  <mask id="mRoad" maskUnits="userSpaceOnUse" x="-200" y="-200" width="900" height="900">
    <path id="roadGuide" d="${ROAD_LINE}" fill="none" stroke="#fff" stroke-width="72" pathLength="1" stroke-dasharray="1 1.02"/>
  </mask>
  <mask id="mC" maskUnits="userSpaceOnUse" x="-200" y="-200" width="900" height="900">
    <path id="cGuide" d="${C_LINE}" fill="none" stroke="#fff" stroke-width="86" pathLength="1" stroke-dasharray="1 1.02"/>
  </mask>
  <mask id="mCut" maskUnits="userSpaceOnUse" x="-200" y="-200" width="900" height="900">
    <rect x="-200" y="-200" width="900" height="900" fill="#fff"/>
    <g mask="url(#mRoad)"><path d="${G.road}" fill="#000" stroke="#000" stroke-width="10"/></g>
  </mask>
  <clipPath id="clipA"><rect x="-200" y="-400" width="900" height="768"/></clipPath>
  <clipPath id="clipWord" clipPathUnits="userSpaceOnUse"><rect id="wordRect" x="-50" y="0" width="4000" height="0"/></clipPath>
</defs>
<g id="cam" filter="url(#sh)">
  <g mask="url(#mCut)">
    <g id="rims"></g>
    <g id="faceC" mask="url(#mC)"><path d="${G.C}" fill="url(#face)"/></g>
    <g clip-path="url(#clipA)"><g id="faceA"><path d="${G.A}" fill="url(#face)" stroke="url(#face)" stroke-width="10" stroke-linejoin="round"/></g></g>
  </g>
  <g mask="url(#mRoad)">
    <path d="${G.road}" fill="${ROAD}"/>
    <path id="lane" d="${G.lane}" fill="none" stroke="${LANE}" stroke-width="6" stroke-dasharray="15 11"/>
  </g>
  <g id="dot">
    <circle id="dotRim" cx="${G.dot.cx}" cy="${G.dot.cy}" r="${G.dot.r}" fill="url(#rim)"/>
    <circle cx="${G.dot.cx}" cy="${G.dot.cy}" r="${G.dot.r}" fill="url(#face)"/>
  </g>
</g>
<g id="lockup"><g id="word" clip-path="url(#clipWord)"></g></g>`;

// The 3D edge: copies of C and A stepped toward the lower-left, under the face.
const RIM_STEPS = 12;
const rims = document.getElementById('rims');
rims.innerHTML = Array.from({ length: RIM_STEPS }, (_, i) =>
  `<g class="rs"><g mask="url(#mC)"><path d="${G.C}" fill="url(#rim)"/></g>` +
  `<g clip-path="url(#clipA)"><g class="rsA"><path d="${G.A}" fill="url(#rim)" stroke="url(#rim)" stroke-width="10" stroke-linejoin="round"/></g></g></g>`).join('');
const rimEls = [...rims.querySelectorAll('.rs')], rimAEls = [...rims.querySelectorAll('.rsA')];

const $ = (id) => document.getElementById(id);
const cam = $('cam'), roadGuide = $('roadGuide'), cGuide = $('cGuide'), lane = $('lane'), faceA = $('faceA'), dot = $('dot'), dotRim = $('dotRim'), shd = $('shd'), tag = $('tag');

// ---------- wordmark: CA (Black) + Commute (Medium), as in the app header ----------
await document.fonts.ready;
const SIZE = 178, TRACK = -0.015 * SIZE;
const ctx = document.createElement('canvas').getContext('2d');
const LETTERS = [];
let x = 0;
for (const [text, weight] of [['CA', 900], ['Commute', 500]]) {
  ctx.font = `${weight} ${SIZE}px Overpass`;
  for (let i = 0; i < text.length; i++) {
    const before = ctx.measureText(text.slice(0, i)).width;
    LETTERS.push({ ch: text[i], weight, x: x + before + i * TRACK });
  }
  x += ctx.measureText(text).width + text.length * TRACK;
}
const WORD_W = x - TRACK;
ctx.font = `900 ${SIZE}px Overpass`;
const CAP = ctx.measureText('C').actualBoundingBoxAscent;
const word = $('word');
word.innerHTML = LETTERS.map((l, i) => `<text id="L${i}" x="${n(l.x, 2)}" y="0" font-family="Overpass" font-weight="${l.weight}" font-size="${SIZE}" fill="${INK}">${l.ch}</text>`).join('');
const letterEls = LETTERS.map((_, i) => $('L' + i));
$('wordRect').setAttribute('y', n(-CAP - 60, 1));
$('wordRect').setAttribute('height', n(CAP + 60 + 6, 1));

// ---------- lockup layout on the 1920 x 1080 frame ----------
const END_S = 1.18, GAP = 78, LOCK_Y = 500;
const totalW = VIS_W * END_S + GAP + WORD_W;
const left = (1920 - totalW) / 2;
const MARK_END = { x: left + (VIS_W * END_S) / 2, y: LOCK_Y, s: END_S };
const wordX = left + VIS_W * END_S + GAP, baseY = LOCK_Y + CAP / 2;
$('lockup').setAttribute('transform', `translate(${n(wordX, 2)} ${n(baseY, 2)})`);

// ---------- the frame at time t ----------
function seek(t) {
  // 1. road unrolls from the bottom-left up into the A
  const rp = outCubic(prog(t, Q.ROAD.t0, Q.ROAD.t1));
  roadGuide.setAttribute('stroke-dashoffset', n(1.02 * (1 - rp), 4));
  roadGuide.style.visibility = rp > 0 ? 'visible' : 'hidden';
  // lane dashes stream along, slowing to rest at their final spacing
  const lp = prog(t, Q.LANE.t0, Q.LANE.t1);
  lane.setAttribute('stroke-dashoffset', n(-26 * 3.2 * (1 - outCubic(lp)), 2));

  // 2. C sweeps round from its tail, under the road, up to its top end
  const cp = inOut(prog(t, Q.C.t0, Q.C.t1));
  cGuide.setAttribute('stroke-dashoffset', n(1.02 * (1 - cp), 4));
  cGuide.style.visibility = cp > 0 ? 'visible' : 'hidden';

  // 3. A rises out of the road line, overshoots a touch and settles
  const ap = prog(t, Q.A.t0, Q.A.t1);
  const ay = ap <= 0 ? 260 : (1 - outBack(ap, 1.3)) * 260;
  faceA.setAttribute('transform', `translate(0 ${n(ay, 2)})`);
  rimAEls.forEach((el) => el.setAttribute('transform', `translate(0 ${n(ay, 2)})`));

  // 4. destination dot drops in, squashes on landing, settles
  const { t0, land, t1 } = Q.DOT;
  let dy = 0, sx = 1, sy = 1, vis = t >= t0;
  if (t < land) { const p = prog(t, t0, land); dy = -330 * (1 - p * p); sy = 1 + 0.18 * p; sx = 1 - 0.1 * p; }
  else if (t < t1) {
    const p = prog(t, land, t1);
    const sq = Math.sin(Math.PI * clamp(p / 0.35)) * (p < 0.35 ? 1 : 0);
    sx = 1 + 0.2 * sq; sy = 1 - 0.24 * sq;
    if (p >= 0.35) { const b = (p - 0.35) / 0.65; dy = -18 * Math.sin(Math.PI * b) * (1 - b * 0.4); }
  }
  const bx = G.dot.cx, by = G.dot.cy + G.dot.r;
  dot.style.visibility = vis ? 'visible' : 'hidden';
  dot.setAttribute('transform', `translate(${bx} ${n(by + dy, 2)}) scale(${n(sx)} ${n(sy)}) translate(${-bx} ${-by})`);

  // 5. the yellow gets its edge
  const d = outCubic(prog(t, Q.DEPTH.t0, Q.DEPTH.t1));
  rimEls.forEach((el, i) => {
    const k = ((RIM_STEPS - i) / RIM_STEPS) * d;
    el.setAttribute('transform', `translate(${n(G.rim[0] * k, 2)} ${n(G.rim[1] * k, 2)})`);
  });
  dotRim.setAttribute('transform', `translate(${n(G.rim[0] * 0.6 * d, 2)} ${n(G.rim[1] * 0.6 * d, 2)})`);
  shd.setAttribute('flood-opacity', n(0.04 + 0.12 * d));
  shd.setAttribute('dy', n(4 + 10 * d, 1));

  // camera: slow push while it builds, a small pop on the landing, then the glide into the lockup
  const push = lerp(1.9, 2.0, inOut(prog(t, 0, Q.LOCKUP.t0)));
  const pop = 1 + 0.03 * Math.sin(Math.PI * prog(t, land - 0.02, land + 0.28));
  const lk = inOut(prog(t, Q.LOCKUP.t0, Q.LOCKUP.t1));
  const cx = lerp(960, MARK_END.x, lk), cy = lerp(540, MARK_END.y, lk), s = lerp(push * pop, MARK_END.s, lk);
  cam.setAttribute('transform', `translate(${n(cx, 2)} ${n(cy, 2)}) scale(${n(s, 5)}) translate(${-MCX} ${-MCY})`);

  // 6. letters rise one by one; a breath between CA and Commute
  const rise = CAP * 1.3;
  LETTERS.forEach((l, i) => {
    const t0w = Q.WORD.t0 + i * Q.WORD.dt + (i >= 2 ? 0.07 : 0);
    const p = outQuint(prog(t, t0w, t0w + Q.WORD.each));
    letterEls[i].setAttribute('transform', `translate(0 ${n((1 - p) * rise, 2)})`);
  });

  // 7. tagline
  const tp = outCubic(prog(t, Q.TAG.t0, Q.TAG.t1));
  tag.style.opacity = n(tp);
  tag.style.transform = `translateY(${n((1 - tp) * 18, 1)}px)`;
}

window.seek = seek;
window.DUR = Q.DUR;
const q = new URLSearchParams(location.search);
if (q.has('render')) { seek(0); window.__ready = true; }
else if (q.has('t')) { seek(Number(q.get('t'))); window.__ready = true; }
else {
  const s0 = performance.now();
  const loop = (now) => { seek(((now - s0) / 1000) % (Q.DUR + 0.8)); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  window.__ready = true;
}
