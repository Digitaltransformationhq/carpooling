// node render.mjs stills 1,5.5,10        -> frames/still_<t>.png
// node render.mjs sheet 1,2,3,...        -> frames/sheet.jpg (contact sheet, 3 columns)
// node render.mjs video [fps] [scale]    -> out/reel.mp4 (muxes out/score.wav if present)
import { createRequire } from 'node:module';
const req = createRequire(process.env.FILM_TOOLS || 'D:/Invoice/logo-intro/noop.js');
const puppeteer = req('puppeteer-core');
const ffmpegPath = req('ffmpeg-static');
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url));
const mode = process.argv[2] || 'stills';
const FMT = process.env.FMT || 'wide', VW = FMT === 'reel' ? 1080 : 1920, VH = FMT === 'reel' ? 1920 : 1080, TW = FMT === 'reel' ? 360 : 640, TH = FMT === 'reel' ? 640 : 360;
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--force-color-profile=srgb', '--disable-lcd-text', '--font-render-hinting=none', '--hide-scrollbars', '--allow-file-access-from-files', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const page = await browser.newPage();
page.on('pageerror', e => console.error('PAGE ERROR', e.message)); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.error('CONSOLE', m.text()); });
await page.setViewport({ width: VW, height: VH, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(path.join(here, 'film.html')).href + '?render&fmt=' + FMT, { waitUntil: 'networkidle0', timeout: 180000 });
await page.waitForFunction('window.__ready === true', { timeout: 180000 });
const cdp = await page.createCDPSession();
const shot = async (fmt = 'jpeg', q = 95) => Buffer.from((await cdp.send('Page.captureScreenshot', { format: fmt, quality: fmt === 'jpeg' ? q : undefined })).data, 'base64');
mkdirSync(path.join(here, 'frames'), { recursive: true }); mkdirSync(path.join(here, 'out'), { recursive: true });
if (mode === 'stills' || mode === 'sheet') {
  const ts = (process.argv[3] || '1').split(',').map(Number); const files = [];
  for (const t of ts) { await page.evaluate(t => window.seek(t), t); const f = path.join(here, 'frames', `still_${t.toFixed(2)}.png`); writeFileSync(f, await shot('png')); files.push(f); }
  if (mode === 'sheet') {
    const cols = 3, rows = Math.ceil(files.length / cols);
    const args = ['-y']; files.forEach(f => args.push('-i', f)); for (let i = files.length; i < cols * rows; i++) args.push('-f', 'lavfi', '-i', `color=c=black:s=${VW}x${VH}:d=1`);
    const n = cols * rows; const inputs = Array.from({ length: n }, (_, i) => `[${i}:v]scale=${TW}:${TH},drawtext=text='${(ts[i] ?? 0).toFixed(2)}s':x=10:y=10:fontsize=28:fontcolor=yellow:box=1:boxcolor=black@0.5[v${i}]`).join(';');
    const tile = Array.from({ length: n }, (_, i) => `[v${i}]`).join('') + `xstack=inputs=${n}:layout=${Array.from({ length: n }, (_, i) => `${(i % cols) * TW}_${Math.floor(i / cols) * TH}`).join('|')}[out]`;
    args.push('-filter_complex', `${inputs};${tile}`, '-map', '[out]', '-frames:v', '1', '-q:v', '3', path.join(here, 'frames', (process.argv[4] || 'sheet') + '.jpg'));
    execFileSync(ffmpegPath, args, { stdio: 'pipe' });
    console.log('sheet written');
  } else console.log('stills:', ts.join(', '));
} else if (mode === 'video') {
  const fps = Number(process.argv[3] || 60), scale = Number(process.argv[4] || 1);
  if (scale > 1) await page.setViewport({ width: VW, height: VH, deviceScaleFactor: scale });
  const dur = await page.evaluate(() => window.DUR), frames = Math.round(dur * fps);
  const outFile = path.join(here, 'out', process.argv[5] || 'reel.mp4'), audio = path.join(here, 'out', 'score.wav');
  const ff = spawn(ffmpegPath, ['-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', ...(existsSync(audio) ? ['-i', audio] : []), '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-tune', 'film', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', ...(existsSync(audio) ? ['-c:a', 'aac', '-b:a', '320k', '-shortest'] : []), '-movflags', '+faststart', outFile], { stdio: ['pipe', 'ignore', 'pipe'] });
  let err = ''; ff.stderr.on('data', d => { err += d; if (err.length > 20000) err = err.slice(-8000); });
  const t0 = Date.now(); const prog = path.join(here, 'out', 'progress.txt');
  for (let f = 0; f < frames; f++) {
    await page.evaluate(t => window.seek(t), f / fps);
    const buf = await shot('jpeg', 96);
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (f % 60 === 0) { const el = (Date.now() - t0) / 1000, eta = el / Math.max(1, f) * (frames - f); const line = `frame ${f}/${frames}  ${(f / frames * 100).toFixed(1)}%  elapsed ${el.toFixed(0)}s  eta ${eta.toFixed(0)}s`; process.stdout.write(line + '\n'); writeFileSync(prog, line); }
  }
  ff.stdin.end(); const code = await new Promise(r => ff.on('close', r));
  if (code !== 0) { console.error(err.slice(-3000)); process.exit(1); }
  console.log('wrote', outFile, `in ${((Date.now() - t0) / 1000).toFixed(0)}s`); writeFileSync(prog, 'done');
}
await browser.close();
