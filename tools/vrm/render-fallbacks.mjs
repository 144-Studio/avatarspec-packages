#!/usr/bin/env node
// Draws the 2D fallbacks of packages/polybot-l3/ from its 3D model: the L0 stills and the L1 loops, one per core
// state and mood, with the same stage, model and clips as the 3D demo. Then it updates `assets`, `integrity`,
// `budget.L0` and `budget.L1` in the package's avatar.json and leaves every other member alone.
//
//   node tools/3d/copy-vendor.mjs                                            once, after npm ci
//   node packages/tools/vrm/render-fallbacks.mjs --browser <path> --deps <dir>
//   --browser <path>  a Chromium or chrome-headless-shell binary (or AVATARSPEC_BROWSER)
//   --deps <dir>      a folder whose node_modules holds sharp and upng-js, as for packages/tools/convert (or
//                     AVATARSPEC_CONVERT_DEPS; default: packages/tools/convert)
//   --out <dir>       write the images to this folder instead, and leave the package alone
//
// Nothing is written unless every check passes. Every frame is drawn at an exact clip time with a software WebGL
// renderer, so two runs on one machine give the same bytes. Another browser version, encoder version or machine
// can give different bytes for the same picture; the report names the versions used, the package does not.
//
// Licence: Apache-2.0.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { clipFor } from '../../../demo/3d/clips.js';
import { verifyVendor } from '../../../tools/3d/copy-vendor.mjs';
import { BUDGET } from '../convert/lib/checks.mjs';
import { launch, serve } from './browser.mjs';

// The specification repository, which mounts this one at packages/ and holds demo/3d/.
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const PACKAGE = join(ROOT, 'packages', 'polybot-l3');
const STATES = ['idle', 'listening', 'thinking', 'working', 'speaking', 'needs-you', 'error', 'offline'];
const MOODS = ['glad', 'curious', 'sheepish'];
const NAMES = [...STATES, ...MOODS];

// ---------- what to draw ----------
// One framing for every picture, as fractions of the model's height: head to shin. Whole-body framing leaves the
// face too small to read at 64 px; this keeps the raised hand of needs-you and both hands of working in view.
const FRAMING = { size: 0.9, y: 0.645 };
const STILL_SIZES = [64, 512];
// 10 fps gives the speaking mouth, which changes 5 times a second, two frames for every shape. 192 px is the
// largest size at which all the loops of one format fit the 2 MB budget at that rate.
const LOOP = { size: 192, fps: 10, webpQuality: 75, apngColours: 64 };
// The encoders are lossy, so "the same picture" means a mean difference of at most this much, on a 0-255 scale.
const SAME = 2;

// ---------- arguments and dependencies ----------
const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? null : argv.splice(i, 2)[1]; };
const browserPath = flag('--browser') || process.env.AVATARSPEC_BROWSER;
const depDirs = [flag('--deps'), process.env.AVATARSPEC_CONVERT_DEPS, join(ROOT, 'packages', 'tools', 'convert')].filter(Boolean).map((d) => resolve(d));
const outArg = flag('--out');
const stop = (message) => { console.error(message); process.exit(2); };
if (argv.length) stop(`unknown argument: ${argv[0]}\nusage: render-fallbacks.mjs --browser <path> --deps <dir> [--out <dir>]`);
if (!browserPath || !existsSync(browserPath)) stop('no browser: pass --browser <path to Chromium or chrome-headless-shell> or set AVATARSPEC_BROWSER');
const depDir = depDirs.find((d) => existsSync(join(d, 'node_modules', 'sharp')) && existsSync(join(d, 'node_modules', 'upng-js')));
if (!depDir) stop('sharp and upng-js not found: run npm ci in packages/tools/convert, or pass --deps <dir>');
const require = createRequire(join(depDir, 'package.json'));
const sharp = require('sharp');
const UPNG = require('upng-js');
const versionOf = (name) => JSON.parse(readFileSync(join(depDir, 'node_modules', name, 'package.json'), 'utf8')).version;
verifyVendor(ROOT);

const readJson = (file) => JSON.parse(readFileSync(join(PACKAGE, file), 'utf8'));
const clips = JSON.parse(readFileSync(join(ROOT, 'demo', '3d', 'clips.json'), 'utf8'));
const body = readJson('avatar.json').body;
const clipOf = (name) => {
  const clip = clipFor(body, clips, name);
  if (!clip) throw new Error(`no clip for ${name}`);
  return clip;
};

const problems = [];
const check = (ok, message) => { if (!ok) problems.push(message); };
const kb = (n) => `${(n / 1000).toFixed(1)} KB`;
const sum = (list) => list.reduce((a, b) => a + b, 0);

// ---------- pictures ----------
const arrayBuffer = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);

/** Mean difference per channel, 0-255, with colour weighted by alpha: what is invisible does not count. */
function difference(a, b) {
  if (a.length !== b.length) return Infinity;
  let d = 0;
  for (let i = 0; i < a.length; i += 4) {
    const p = a[i + 3] / 255, q = b[i + 3] / 255;
    d += Math.abs(a[i] * p - b[i] * q) + Math.abs(a[i + 1] * p - b[i + 1] * q) + Math.abs(a[i + 2] * p - b[i + 2] * q) + Math.abs(a[i + 3] - b[i + 3]);
  }
  return d / a.length;
}

/** Reject an empty, full or single-tone image, and one that touches the top or a side: that is a cropped limb. */
function inspect(rgba, size, where) {
  let solid = 0, bright = 0, dark = 0, cropped = false;
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue;
    solid++;
    const luma = 0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2];
    if (luma > 90) bright++;
    if (luma < 60) dark++;
    const n = i / 4, x = n % size;
    if (n < size || x === 0 || x === size - 1) cropped = true;
  }
  const share = solid / (size * size);
  check(share > 0.1 && share < 0.9 && bright > solid * 0.05 && dark > solid * 0.01, `${where}: blank or single-tone (${Math.round(share * 100)} % covered)`);
  check(!cropped, `${where}: cropped at the top or a side`);
}

// Stills are lossless at 64 px. Larger ones get a palette of up to 256 colours: the model's fine surface texture
// makes lossless ones too big for the budget of the whole set.
async function still(rgba, size, name) {
  const options = size > 64 ? { palette: true, colours: 256, dither: 0, effort: 10 } : { adaptiveFiltering: true };
  const png = await sharp(rgba, { raw: { width: size, height: size, channels: 4 } }).png({ compressionLevel: 9, ...options }).toBuffer();
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  check(info.width === size && info.height === size, `${name}: ${info.width} x ${info.height}, not ${size}`);
  const d = difference(data, rgba);
  check(d <= SAME, `${name}: encoding changed the picture (${d.toFixed(2)})`);
  inspect(data, size, name);
  return { png, rgba: data };
}

/** Encode the frames as WebP and APNG, decode both again, and check what a host will see. */
async function loop(drawn, seconds, name, rest) {
  const { size, fps, webpQuality, apngColours } = LOOP;
  const ms = 1000 / fps;
  const frames = [], delays = [];
  for (const f of drawn) {
    if (frames.length && frames.at(-1).equals(f)) delays[delays.length - 1] += ms;
    else { frames.push(f); delays.push(ms); }
  }
  const held = frames.length === 1; // no motion: one held frame, which both formats store as a plain image
  const webp = await sharp(Buffer.concat(frames), { raw: { width: size, height: size * frames.length, channels: 4, ...(!held && { pageHeight: size }) } })
    .webp({ quality: webpQuality, alphaQuality: 100, effort: 5, ...(!held && { loop: 0, delay: delays }) }).toBuffer();
  const apng = Buffer.from(UPNG.encode(frames.map(arrayBuffer), size, size, apngColours, held ? undefined : delays));

  const meta = await sharp(webp).metadata();
  const webpRaw = await sharp(webp, { pages: held ? 1 : -1 }).ensureAlpha().raw().toBuffer();
  const bytes = size * size * 4;
  const image = UPNG.decode(arrayBuffer(apng));
  const seen = {
    webp: { frames: Array.from({ length: webpRaw.length / bytes }, (_, i) => webpRaw.subarray(i * bytes, (i + 1) * bytes)), delays: meta.delay || [], width: meta.width },
    apng: { frames: UPNG.toRGBA8(image).map((f) => Buffer.from(f)), delays: image.frames.map((f) => f.delay), width: image.width },
  };
  let worst = 0;
  for (const [format, s] of Object.entries(seen)) {
    const where = `${name}.${format}`;
    check(s.width === size && s.frames.length === frames.length, `${where}: ${s.frames.length} frames at ${s.width} px, expected ${frames.length} at ${size}`);
    if (!held) check(sum(s.delays) === Math.round(seconds * 1000), `${where}: lasts ${sum(s.delays)} ms, the clip ${seconds * 1000}`);
    s.frames.forEach((f, i) => {
      inspect(f, size, `${where} frame ${i}`);
      const d = difference(f, frames[i] || Buffer.alloc(0));
      worst = Math.max(worst, d);
      check(d <= SAME, `${where} frame ${i}: encoding changed the picture (${d.toFixed(2)})`);
    });
    const d0 = difference(s.frames[0], rest);
    check(d0 <= SAME, `${where}: frame 0 is not the ${size} px still (${d0.toFixed(2)})`);
  }
  if (!held) {
    const steps = drawn.map((f, i) => difference(f, drawn[(i + 1) % drawn.length]));
    const wrap = steps.pop();
    check(wrap <= Math.max(...steps) * 1.25, `${name}: jumps where it repeats (${wrap.toFixed(2)}, largest step ${Math.max(...steps).toFixed(2)})`);
  }
  return { webp, apng, frames: frames.length, worst };
}

// ---------- draw and encode ----------
async function render() {
  const files = new Map(), rows = [], stills = {};
  let worst = 0;
  mkdirSync(join(ROOT, '.temp'), { recursive: true });
  const profile = mkdtempSync(join(ROOT, '.temp', 'render-fallbacks-'));
  const clean = () => rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  const quit = () => process.exit(130); // the exit handler of launch() stops the browser
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(signal, quit);
  let server, browser, versions;
  try {
    server = await serve(ROOT);
    browser = await launch(resolve(browserPath), profile);
    await browser.open(`${server.origin}/packages/tools/vrm/capture.html`, '!!window.fallbacks');
    const page = await browser.evaluate(`fallbacks.open('../../polybot-l3/', ${JSON.stringify(FRAMING)})`);
    versions = `${await browser.version()}, ${page.renderer}`;
    for (const s of [...STILL_SIZES, LOOP.size]) if (!page.square || page.size % s) throw new Error(`the ${page.size} px drawing does not divide into ${s} px`);
    const draw = async (name, times, size) => {
      const [state, mood] = MOODS.includes(name) ? ['idle', name] : [name, null];
      const frames = await browser.evaluate(`fallbacks.draw(${[state, mood, times, size].map((v) => JSON.stringify(v)).join(', ')})`);
      return frames.map((f) => Buffer.from(f, 'base64'));
    };

    for (const name of NAMES) {
      const clip = clipOf(name), count = Math.round(clip.seconds * LOOP.fps);
      check(clip.loop, `${name}: the clip does not loop`);
      check(clip.seconds <= BUDGET.loopSeconds, `${name}: ${clip.seconds} s, more than ${BUDGET.loopSeconds}`);
      check(Math.abs(count / LOOP.fps - clip.seconds) < 1e-9, `${name}: ${clip.seconds} s is not a whole number of frames at ${LOOP.fps} fps`);
      const base = `polybot-${name}`;
      for (const size of STILL_SIZES) {
        const [rgba] = await draw(name, [0], size);
        files.set(`${base}-${size}.png`, (await still(rgba, size, `${base}-${size}.png`)).png);
      }
      const drawn = await draw(name, Array.from({ length: count }, (_, i) => i / LOOP.fps), LOOP.size);
      // The file `assets.L0.files` names: the still at the loop's size, so frame 0 has a shipped still to match.
      // Drawn again on its own, so it also shows that a frame does not depend on the ones before it.
      const [alone] = await draw(name, [0], LOOP.size);
      check(alone.equals(drawn[0]), `${name}: t = 0 drew differently the second time`);
      const rest = await still(alone, LOOP.size, `${base}.png`);
      files.set(`${base}.png`, rest.png);
      stills[name] = rest.rgba;
      const l = await loop(drawn, clip.seconds, `${base}-${LOOP.size}`, rest.rgba);
      worst = Math.max(worst, l.worst);
      files.set(`${base}-${LOOP.size}.webp`, l.webp);
      files.set(`${base}-${LOOP.size}.apng`, l.apng);
      rows.push([name, ...STILL_SIZES.map((s) => kb(files.get(`${base}-${s}.png`).length)), kb(rest.png.length), kb(l.webp.length), kb(l.apng.length), String(l.frames), `${clip.seconds} s`]);
    }
    for (const p of new Set(browser.problems)) check(false, `page: ${p}`);
  } finally {
    await browser?.close();
    await server?.close();
    clean();
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.off(signal, quit);
  }
  for (const [i, a] of NAMES.entries()) for (const b of NAMES.slice(i + 1)) check(!stills[a].equals(stills[b]), `${a} and ${b} are the same picture`);
  return { files, rows, versions, worst };
}

/** The package's files, relative with forward slashes, without dotfiles. */
function packageFiles(dir = PACKAGE) {
  return readdirSync(dir, { withFileTypes: true }).filter((e) => !e.name.startsWith('.'))
    .flatMap((e) => (e.isDirectory() ? packageFiles(join(dir, e.name)) : [relative(PACKAGE, join(dir, e.name)).split(sep).join('/')])).sort();
}

const started = Date.now();
const { files, rows, versions, worst } = await render();
const sizesOf = (test) => [...files].filter(([f]) => test(f)).map(([, b]) => b.length);
const png = sizesOf((f) => f.endsWith('.png')), small = sizesOf((f) => f.endsWith('-64.png')), large = sizesOf((f) => f.endsWith('.png') && !f.endsWith('-64.png'));
const webp = sizesOf((f) => f.endsWith('.webp')), apng = sizesOf((f) => f.endsWith('.apng'));
const limits = [
  ['largest 64 px still', Math.max(...small), BUDGET.stillSmall],
  ['largest larger still', Math.max(...large), BUDGET.stillLarge],
  ['all stills', sum(png), BUDGET.l0Set],
  ['largest WebP loop', Math.max(...webp), BUDGET.loop],
  ['largest APNG loop', Math.max(...apng), BUDGET.loop],
  ['all WebP loops', sum(webp), BUDGET.l1Package],
  ['all APNG loops', sum(apng), BUDGET.l1Package],
];
for (const [what, n, max] of limits) check(n <= max, `${what}: ${kb(n)}, more than ${kb(max)}`);
check(LOOP.fps <= 30 && LOOP.size <= 512, 'loops: more than 30 fps or 512 px');

const head = ['', ...STILL_SIZES.map((s) => `${s} px`), `${LOOP.size} px`, 'WebP', 'APNG', 'frames', 'length'];
for (const row of [head, ...rows]) console.log(row.map((c, i) => (i ? c.padStart(10) : c.padEnd(11))).join(''));
console.log();
for (const [what, n, max] of limits) console.log(`${what.padEnd(22)}${kb(n).padStart(10)}  of ${kb(max)}`);
console.log(`\nloops: ${LOOP.size} px, ${LOOP.fps} fps; largest encoding difference ${worst.toFixed(2)} of 255 (limit ${SAME})`);
console.log(`drawn with ${versions}\nencoded with sharp ${versionOf('sharp')}, upng-js ${versionOf('upng-js')}`);

if (problems.length) {
  console.error(`\n${problems.length} checks failed, nothing written:\n${problems.slice(0, 20).map((p) => `  ${p}`).join('\n')}${problems.length > 20 ? '\n  ...' : ''}`);
  process.exit(1);
}

const out = outArg ? resolve(outArg) : PACKAGE;
mkdirSync(out, { recursive: true });
for (const [f, b] of files) writeFileSync(join(out, f), b);
if (!outArg) {
  // Remove pictures an earlier run with other sizes left behind.
  const ours = new RegExp(`^polybot-(${NAMES.join('|')})(-\\d+)?\\.(png|webp|apng)$`);
  for (const f of packageFiles()) if (ours.test(f) && !files.has(f)) rmSync(join(PACKAGE, f));

  const manifest = readJson('avatar.json');
  const names = (suffix) => Object.fromEntries(NAMES.map((n) => [n, `polybot-${n}${suffix}`]));
  manifest.assets = {
    L0: { formats: ['image/png'], files: names('.png'), sizes: { 'image/png': STILL_SIZES }, purpose: ['any'] },
    // `files` names the WebP; the APNG beside it has the same name. An array would mean variants, not formats.
    L1: { formats: ['image/webp', 'image/apng'], files: names(`-${LOOP.size}.webp`) },
  };
  // L1 bytes: the larger of the two formats, since a host loads one of them.
  manifest.budget = {
    ...manifest.budget,
    L0: { bytes: sum(png), bytesPerAsset: Math.max(...png) },
    L1: { bytes: Math.max(sum(webp), sum(apng)), bytesPerAsset: Math.max(...webp, ...apng), fps: LOOP.fps },
  };
  const covered = packageFiles().filter((f) => !['avatar.json', 'README.md', 'LICENCES.md'].includes(f));
  manifest.integrity = Object.fromEntries(covered.map((f) => [f, `sha256-${createHash('sha256').update(readFileSync(join(PACKAGE, f))).digest('base64')}`]));
  writeFileSync(join(PACKAGE, 'avatar.json'), JSON.stringify(manifest, null, 2) + '\n');
}
console.log(`\nall checks pass: ${files.size} files written${outArg ? '' : ', avatar.json updated'} in ${((Date.now() - started) / 1000).toFixed(0)} s`);
