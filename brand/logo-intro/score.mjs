// CACommute logo intro — sound design + sting, all synthesised (no stock audio, no licensing).
// Timing comes from cues.mjs so every sound lands on its frame. Output: out/score.wav (48 kHz, 24-bit stereo).
import { writeFileSync, mkdirSync } from 'node:fs';
import * as C from './cues.mjs';

const SR = 48000, N = Math.round(SR * C.DUR);
const L = new Float32Array(N), R = new Float32Array(N), SL = new Float32Array(N), SR_ = new Float32Array(N);
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; const noise = () => rnd() * 2 - 1;
const mtof = m => 440 * Math.pow(2, (m - 69) / 12), idx = t => Math.round(t * SR);
function add(i, l, r, send = 0) { if (i < 0 || i >= N) return; L[i] += l; R[i] += r; if (send) { SL[i] += l * send; SR_[i] += r * send; } }
function svf() { let lo = 0, bp = 0; return (x, fc, q = 0.7) => { const f = 2 * Math.sin(Math.PI * Math.min(Math.max(fc, 20), SR / 6) / SR); const hp = x - lo - q * bp; bp += f * hp; lo += f * bp; return { lo, bp, hp }; }; }

// paper moving through air: band-passed noise sweep, panned with the motion
function swish(tc, g = 0.18, pre = 0.25, post = 0.18, f0 = 900, f1 = 5200, panFrom = 0.6, panTo = -0.2) {
  const a = idx(tc - pre), len = idx(pre + post), fl = [svf(), svf()];
  for (let k = 0; k < len; k++) {
    const x = k / SR - pre, e = x < 0 ? Math.pow(1 + x / pre, 2.5) : Math.exp(-x / (post * 0.4));
    const fc = x < 0 ? f0 + (f1 - f0) * Math.pow(1 + x / pre, 1.5) : f1 * Math.exp(-x / 0.2) + 700;
    const pan = panFrom + (panTo - panFrom) * (k / len);
    add(a + k, fl[0](noise(), fc, 0.45).bp * e * g * (1 - pan * 0.7), fl[1](noise(), fc * 1.03, 0.45).bp * e * g * (1 + pan * 0.7), 0.15);
  }
}
// a crisp paper crease: a burst of tiny crackles plus a soft knock of the sheet
function crease(t, g = 0.16, pan = 0) {
  for (let c = 0; c < 7; c++) {
    const a = idx(t + c * 0.006 + rnd() * 0.004), bp = svf(), fc = 2600 + rnd() * 2600, amp = (1 - c / 8) * (0.6 + rnd() * 0.4);
    for (let k = 0; k < idx(0.012); k++) { const x = k / SR, s = bp(noise(), fc, 0.5).bp * Math.exp(-x / 0.0025) * amp * g; add(a + k, s * (1 - pan * 0.5), s * (1 + pan * 0.5), 0.1); }
  }
  const a = idx(t), lo = svf();
  for (let k = 0; k < idx(0.06); k++) { const x = k / SR, s = lo(noise(), 260, 0.9).lo * Math.exp(-x / 0.012) * g * 2.2; add(a + k, s, s); }
}
// paper landing flat on paper: short slap
function slap(t, g = 0.3) { const a = idx(t), bp = svf(), lo = svf(); for (let k = 0; k < idx(0.12); k++) { const x = k / SR; const s = (bp(noise(), 1500, 0.6).bp * Math.exp(-x / 0.01) + lo(noise(), 180, 0.9).lo * Math.exp(-x / 0.03) * 2.5 + Math.sin(2 * Math.PI * 95 * x) * Math.exp(-x / 0.05) * 0.5) * g; add(a + k, s, s, 0.12); } }
// soft mallet pluck (musical tick under each fold / letter)
function pluck(t, m, g = 0.1, pan = 0, dec = 0.25) { const a = idx(t), f = mtof(m); for (let k = 0; k < idx(dec * 4); k++) { const x = k / SR, e = Math.exp(-x / dec) * Math.min(1, x / 0.002); const s = (Math.sin(2 * Math.PI * f * x) + 0.35 * Math.sin(4 * Math.PI * f * x) * Math.exp(-x / 0.08) + 0.12 * Math.sin(6 * Math.PI * f * x) * Math.exp(-x / 0.03)) * e * g; add(a + k, s * (1 - pan), s * (1 + pan), 0.35); } }
// clean bell partials for the sting
function bell(t, f, g = 0.08, dec = 1.4, pan = 0) { const a = idx(t), parts = [[1, 1, 1], [2.0, 0.45, 0.6], [3.0, 0.2, 0.35], [4.16, 0.12, 0.25]]; for (let k = 0; k < idx(dec * 3.5); k++) { const x = k / SR; let s = 0; for (const [r, gg, d] of parts) s += Math.sin(2 * Math.PI * f * r * x) * gg * Math.exp(-x / (dec * d)); s *= g * Math.min(1, x / 0.003); add(a + k, s * (1 - pan), s * (1 + pan), 0.45); } }
// tight, clean low hit: short pitched thump, no long boom
function hit(t, g = 0.7) { const a = idx(t); let ph = 0; for (let k = 0; k < idx(0.7); k++) { const x = k / SR, f = 52 + 110 * Math.exp(-x / 0.035); ph += 2 * Math.PI * f / SR; const s = (Math.tanh(Math.sin(ph) * 1.6) * Math.exp(-x / 0.16) + noise() * Math.exp(-x / 0.003) * 0.25) * g; add(a + k, s, s, 0.1); } }
// warm pad (detuned saws, low-passed) that blooms after the hit
function pad(t0, t1, notes, g = 0.05, atk = 0.25, rel = 1.2) {
  const a = idx(t0), e = idx(t1 + rel), vs = [];
  notes.forEach(m => { for (let k = 0; k < 4; k++) vs.push({ f: mtof(m + (k - 1.5) * 0.06), ph: rnd(), pan: (k - 1.5) / 1.5 * 0.6 }); });
  const fl = [svf(), svf()];
  for (let i = a; i < e && i < N; i++) {
    const tt = i / SR, rt = tt - t0; let env = Math.min(1, rt / atk); if (tt > t1) env *= Math.max(0, 1 - (tt - t1) / rel);
    let l = 0, r = 0; for (const v of vs) { v.ph += v.f / SR; if (v.ph >= 1) v.ph -= 1; const s = 2 * v.ph - 1; l += s * (1 - v.pan); r += s * (1 + v.pan); }
    const cut = 700 + 1600 * Math.exp(-rt / 0.6);
    add(i, fl[0](l, cut, 0.6).lo * g * env / vs.length, fl[1](r, cut, 0.6).lo * g * env / vs.length, 0.4);
  }
}
// air riser into the hit
function riser(t0, t1, g = 0.08) { const a = idx(t0), len = idx(t1 - t0), fl = [svf(), svf()]; for (let k = 0; k < len; k++) { const x = k / len, fc = 400 + 7000 * x * x, e = Math.pow(x, 2.2) * g; add(a + k, fl[0](noise(), fc, 0.35).bp * e, fl[1](noise(), fc * 1.02, 0.35).bp * e, 0.3); } }

// tyre roll on asphalt: low filtered rumble with a rising whoosh, panned left to right
function roll(t0, t1, g = 0.12) { const a = idx(t0), len = idx(t1 - t0), fl = [svf(), svf()], lo = svf(); for (let k = 0; k < len; k++) { const x = k / len, e = Math.sin(Math.PI * Math.min(1, x * 1.3)) * g, fc = 500 + 2600 * x, pan = -0.7 + 1.2 * x; const r = lo(noise(), 140, 0.8).lo * 1.8; add(a + k, (fl[0](noise(), fc, 0.5).bp + r) * e * (1 - pan * 0.6), (fl[1](noise(), fc * 1.04, 0.5).bp + r) * e * (1 + pan * 0.6), 0.2); } }
// pin drop: a short falling whistle into a round "plink"
function drop(t0, land, g = 0.05) { const a = idx(t0), len = idx(land - t0); let ph = 0; for (let k = 0; k < len; k++) { const x = k / len, f = 2400 - 1500 * x * x; ph += 2 * Math.PI * f / SR; const s = Math.sin(ph) * g * x * x * 0.6; add(a + k, s, s, 0.4); } }

// ================================================================ cue sheet
// Key: D major. The road, C and A climb D-F#-A; the dot lands on a Dadd9 chord.
riser(0.3, C.DOT.land, 0.06);
roll(C.ROAD.t0 - 0.05, C.ROAD.t1 + 0.15, 0.13);                                   // road unrolls
pluck(C.ROAD.t1 - 0.1, 62, 0.1, -0.3);
swish((C.C.t0 + C.C.t1) / 2, 0.16, 0.36, 0.22, 700, 5200, -0.5, 0.4);             // C sweeps round
pluck(C.C.t1 - 0.12, 66, 0.1, -0.1);
swish(C.A.t0 + 0.14, 0.1, 0.14, 0.12, 1600, 4400, 0.3, 0.3);                      // A goes up
pluck(C.A.t0 + 0.26, 69, 0.11, 0.3); slap(C.A.t0 + 0.27, 0.12);
drop(C.DOT.t0, C.DOT.land, 0.06);                                                 // dot falls
hit(C.DOT.land, 0.6);                                                             // the sting
[[50, 0.06], [62, 0.09], [66, 0.07], [69, 0.07], [76, 0.05]].forEach(([m, g], i) => bell(C.DOT.land + i * 0.012, mtof(m + 12), g, 1.5, (i - 2) * 0.25));
pluck(C.DOT.land + 0.2, 86, 0.05, 0.35, 0.15);                                    // little bounce
pad(C.DOT.land, C.DUR - 0.9, [38, 50, 57, 62, 66], 0.22);
swish(C.LOCKUP.t0 + 0.3, 0.06, 0.3, 0.3, 600, 2600, 0.2, -0.4);                   // glide into the lockup
const scale = [74, 76, 78, 81, 83, 86, 88, 90, 93];
for (let i = 0; i < 9; i++) { const t = C.WORD.t0 + i * C.WORD.dt + (i >= 2 ? 0.07 : 0) + 0.1; pluck(t, scale[i], 0.035, (i / 8 - 0.5) * 0.8, 0.12); }
bell(C.WORD.t0 + 0.14, mtof(86), 0.05, 1.2, -0.3);                               // "CA" lands
bell(C.TAG.t0 + 0.1, mtof(78), 0.025, 1.6, 0);

// ================================================================ mix
function reverb(inp) { const combs = [1557, 1617, 1491, 1422].map(d => ({ d, b: new Float32Array(d), i: 0, f: 0 })), aps = [225, 556].map(d => ({ d, b: new Float32Array(d), i: 0 })); const o = new Float32Array(N); for (let n = 0; n < N; n++) { let s = 0; for (const c of combs) { const y = c.b[c.i]; c.f = y * 0.25 + c.f * 0.75; c.b[c.i] = inp[n] + c.f * 0.8; c.i = (c.i + 1) % c.d; s += y; } s *= 0.25; for (const a of aps) { const y = a.b[a.i]; const x = s + y * 0.5; a.b[a.i] = x; a.i = (a.i + 1) % a.d; s = y - x * 0.5; } o[n] = s; } return o; }
const rl = reverb(SL), rr = reverb(SR_);
let peak = 0; const OL = new Float32Array(N), OR = new Float32Array(N);
for (let i = 0; i < N; i++) {
  let l = L[i] + rl[i] * 0.3, r = R[i] + rr[i] * 0.3;
  l = Math.tanh(l * 1.1) / Math.tanh(1.1); r = Math.tanh(r * 1.1) / Math.tanh(1.1);
  const tail = i > N - SR * 0.7 ? (N - i) / (SR * 0.7) : 1; OL[i] = l * tail; OR[i] = r * tail;
  peak = Math.max(peak, Math.abs(OL[i]), Math.abs(OR[i]));
}
const g = 0.89 / peak;
const bytes = 3, buf = Buffer.alloc(44 + N * 2 * bytes);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 2 * bytes, 4); buf.write('WAVE', 8); buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2 * bytes, 28); buf.writeUInt16LE(2 * bytes, 32); buf.writeUInt16LE(24, 34); buf.write('data', 36); buf.writeUInt32LE(N * 2 * bytes, 40);
let o = 44; for (let i = 0; i < N; i++) for (const ch of [OL, OR]) { buf.writeIntLE(Math.round(Math.max(-1, Math.min(1, ch[i] * g)) * 8388607), o, 3); o += 3; }
mkdirSync('out', { recursive: true }); writeFileSync('out/score.wav', buf);
console.log('wrote out/score.wav, peak', peak.toFixed(3));
