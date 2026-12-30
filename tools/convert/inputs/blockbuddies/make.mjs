#!/usr/bin/env node
// Block Buddies instance packages: one Avatar Spec `instance` package per published buddy, built only
// from files already published under blockbuddies.io/r/ (no rendering). L0 stills per state and mood
// from the 1.8.1 tree (speaking from 1.10.0, which replaced those stills); L1 loops per state and mood
// from the 1.9.0 animation export. Every source file is checked against /r/PUBLISHED.json before it is
// copied, so a rebuild from the same tree is byte-identical.
//
//   node tools/convert/inputs/blockbuddies/make.mjs --from <dir holding PUBLISHED.json> [--all | --only a,b] [--out <dir>] [--deps <dir>] [--spec <dir>]
//   (or set BLOCKBUDDIES_PUBLISHED instead of --from). With no --all or --only it builds the three example
//   packages the repository carries (EXAMPLES); --all builds every published buddy, best with --out <dir>.
//
// Writes blockbuddies/<buddy>/ (avatar.json, checks.json, the files). Afterwards tools/mouth/mouth.mjs adds the mouth
// the three examples talk with.
// Exits non-zero if any check fails. Build-time only: nothing here runs in a host.
//
// Licence: Apache-2.0 (this script). The art it copies is Block Buddies art; see LICENCES.md here.
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUDGET, manifestPaths, pathProblem, svgProblems } from '../../lib/checks.mjs';
import { PACKAGES_ROOT, specRoot } from '../../lib/spec.mjs';
import { ORIGINS } from '../../../origin/origin.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT_DEFAULT = join(PACKAGES_ROOT, 'blockbuddies');
// The three buddies the repository carries as examples: one per colour scheme mono, night (calm) and poster (bright).
const EXAMPLES = ['heavy-kakapo', 'gritty-sphinx', 'trench-trawler'];

// ---------- arguments and dependencies ----------
const argv = process.argv.slice(2);
const SPEC = specRoot(argv);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? null : argv[i + 1]; };
const FROM = flag('--from') || process.env.BLOCKBUDDIES_PUBLISHED;
const ONLY = flag('--only') ? new Set(flag('--only').split(',')) : argv.includes('--all') ? null : new Set(EXAMPLES);
const OUT = flag('--out') || OUT_DEFAULT;
if (!FROM || !existsSync(join(FROM, 'PUBLISHED.json'))) {
  console.error('usage: make.mjs --from <published /r/ tree with PUBLISHED.json> [--all | --only a,b] [--out dir] [--deps dir] [--spec dir]');
  process.exit(2);
}
const depDirs = [flag('--deps'), process.env.AVATARSPEC_CONVERT_DEPS, join(HERE, '..', '..')].filter(Boolean);
const depDir = depDirs.find((d) => existsSync(join(d, 'node_modules', 'sharp')) && existsSync(join(d, 'node_modules', 'ajv')));
if (!depDir) { console.error(`dependencies (sharp, ajv, ajv-formats) not found in: ${depDirs.join(', ')}`); process.exit(2); }
const require = createRequire(join(depDir, 'package.json'));
const sharp = require('sharp');
const Ajv2020 = require('ajv/dist/2020').default;
const addFormats = require('ajv-formats').default ?? require('ajv-formats');
const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);
const validateManifest = ajv.compile(JSON.parse(readFileSync(join(SPEC, 'schema', '0.1', 'avatar.json'), 'utf8')));

// ---------- constants ----------
const PUBLISHED = JSON.parse(readFileSync(join(FROM, 'PUBLISHED.json'), 'utf8'));
const STILLS = '1.8.1', SPEAKING = '1.10.0', LOOPS = '1.9.0';
const MODES = ['idle', 'thinking', 'working', 'speaking', 'needs-you', 'error', 'offline', 'glad', 'curious', 'sheepish'];
const PNG_SIZES = [128, 256, 512];
const LOOP_SIZE = 512;
const LABEL = { idle: '{name}', listening: '{name}, listening', thinking: '{name}, thinking', working: '{name}, working', speaking: '{name}, speaking', 'needs-you': '{name}, needs you', error: '{name}, error', offline: '{name}, offline' };
// The art is CC0 1.0, so it carries no restriction (SPEC.md §7.7), as in the other sample packages.
const PERMISSIONS = { avatarPermission: 'everyone', commercialUsage: 'corporation', modification: 'allowModificationRedistribution', creditNotation: 'unnecessary', allowRedistribution: true, embodiment: 'anyone' };
const MARKS = 'TRADEMARKS.md';

const sha256 = (b) => createHash('sha256').update(b).digest();
const sri = (b) => `sha256-${sha256(b).toString('base64')}`;
const json = (v) => JSON.stringify(v, null, 2) + '\n';
const kb = (n) => `${(n / 1000).toFixed(1)} KB`;
const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const stem = (mode) => (mode === 'idle' ? 'tile' : `tile-${mode}`);

/** Read one published file and check it against PUBLISHED.json. */
function published(version, hash, file) {
  const key = `${version}/av/${hash}/${file}`;
  const want = PUBLISHED.files[key];
  if (!want) throw new Error(`not in PUBLISHED.json: ${key}`);
  const b = readFileSync(join(FROM, key));
  if (sha256(b).toString('hex') !== want) throw new Error(`sha256 differs from PUBLISHED.json: ${key}`);
  return b;
}

class Report {
  constructor() { this.items = []; this.failed = 0; }
  ok(id, detail) { this.items.push({ id, status: 'pass', detail }); }
  fail(id, detail) { this.items.push({ id, status: 'fail', detail }); this.failed++; console.log(`  FAIL ${id}: ${detail}`); }
}

// Frame 0 of a loop against the 512 px still: same size, and how far apart the pixels are.
async function frame0Diff(webp, png) {
  const a = await sharp(webp, { pages: 1 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const b = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (a.info.width !== b.info.width || a.info.height !== b.info.height) return { size: `${a.info.width}x${a.info.height} vs ${b.info.width}x${b.info.height}` };
  let max = 0, sum = 0;
  for (let i = 0; i < a.data.length; i++) { const d = Math.abs(a.data[i] - b.data[i]); sum += d; if (d > max) max = d; }
  return { max, mean: sum / a.data.length };
}

// ---------- one buddy ----------
async function buildBuddy(hash, report) {
  const idx = JSON.parse(published(LOOPS, hash, 'index.json'));
  const name = idx.name, folder = slug(name);
  if (!folder) throw new Error(`no folder name can be made from the name of ${hash}`); // an empty one would clear the whole output folder
  const out = join(OUT, folder);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const files = new Map();
  const put = (rel, b) => { writeFileSync(join(out, rel), b); files.set(rel, b); return b; };

  // L0: one SVG and three PNGs per mode.
  const svgBad = [];
  let l0Set = 0, maxSvg = 0, max512 = 0;
  for (const mode of MODES) {
    const v = mode === 'speaking' ? SPEAKING : STILLS;
    const svg = put(`${stem(mode)}.svg`, published(v, hash, `${stem(mode)}.svg`));
    svgBad.push(...svgProblems(svg.toString('utf8')).map((p) => `${stem(mode)}.svg: ${p}`));
    l0Set += svg.length; maxSvg = Math.max(maxSvg, svg.length);
    for (const px of PNG_SIZES) {
      const png = put(`${stem(mode)}-${px}.png`, published(v, hash, `${stem(mode)}-${px}.png`));
      l0Set += png.length; if (px === 512) max512 = Math.max(max512, png.length);
    }
  }
  svgBad.length ? report.fail('svg-output', svgBad.join('; ')) : report.ok('svg-output', `all ${MODES.length} SVG stills pass the §7.4 content rule`);

  // L1: one animated WebP per mode; frame 0 against the 512 px still.
  let l1Set = 0, maxLoop = 0, maxSeconds = 0, maxFps = 0, worst = 0;
  const loopBad = [];
  for (const mode of MODES) {
    const file = `tile-${mode}-${LOOP_SIZE}.webp`;
    const webp = put(file, published(LOOPS, hash, file));
    l1Set += webp.length; maxLoop = Math.max(maxLoop, webp.length);
    const meta = await sharp(webp, { animated: true }).metadata();
    const delays = meta.delay || [];
    const seconds = delays.reduce((n, d) => n + d, 0) / 1000;
    const fps = delays.length ? 1000 / Math.min(...delays) : 0;
    maxSeconds = Math.max(maxSeconds, seconds); maxFps = Math.max(maxFps, fps);
    if (meta.width !== LOOP_SIZE || meta.pageHeight !== LOOP_SIZE) loopBad.push(`${file}: ${meta.width}x${meta.pageHeight}`);
    if (meta.loop !== 0) loopBad.push(`${file}: loop count ${meta.loop}, not endless`);
    if (seconds > BUDGET.loopSeconds) loopBad.push(`${file}: ${seconds} s`);
    if (fps > 30.5) loopBad.push(`${file}: ${fps.toFixed(1)} fps at 512 px`);
    const d = await frame0Diff(webp, files.get(`${stem(mode)}-${LOOP_SIZE}.png`));
    if (d.size) loopBad.push(`${file}: frame 0 is ${d.size}`);
    else { worst = Math.max(worst, d.max); if (d.mean > 2) loopBad.push(`${file}: frame 0 is ${d.mean.toFixed(2)} levels off the still on average`); }
  }
  loopBad.length ? report.fail('l1-loops', loopBad.join('; '))
    : report.ok('l1-loops', `${MODES.length} endless loops at ${LOOP_SIZE} px, ≤ ${maxSeconds} s, ≤ ${Math.round(maxFps)} fps; frame 0 matches the ${LOOP_SIZE} px still (${worst ? `largest channel difference ${worst} of 255, a lossy WebP rung` : 'pixel for pixel'})`);

  const budget = [];
  if (max512 > BUDGET.stillLarge) budget.push(`512 px still ${kb(max512)}`);
  if (maxSvg > BUDGET.svg) budget.push(`SVG ${kb(maxSvg)}`);
  if (l0Set > BUDGET.l0Set) budget.push(`L0 set ${kb(l0Set)}`);
  if (maxLoop > BUDGET.loop) budget.push(`loop ${kb(maxLoop)}`);
  if (l1Set > BUDGET.l1Package) budget.push(`L1 set ${kb(l1Set)}`);
  budget.length ? report.fail('budget', budget.join('; '))
    : report.ok('budget', `largest: 512 px ${kb(max512)} (≤ 100 KB), SVG ${kb(maxSvg)} (≤ 128 KB); L0 set ${kb(l0Set)} (≤ 512 KB); loop ${kb(maxLoop)} (≤ 524.3 KB); L1 set ${kb(l1Set)} (≤ 2 MB)`);

  put(MARKS, readFileSync(join(HERE, MARKS)));

  const manifest = {
    $schema: 'https://avatarspec.org/schema/0.1/avatar.json',
    $comment: 'Art: Block Buddies by 144 Studio, released under CC0 1.0. Every picture file is copied unchanged from the published tree named in upstream and matches the sha256 that /r/PUBLISHED.json records for it. The names and marks are not licensed (TRADEMARKS.md). listening has no pose of its own and falls back to idle.',
    avatarSpec: '0.1',
    kind: 'instance',
    id: `urn:avatarspec:blockbuddies:${hash}`,
    name,
    summary: 'One character, drawn from a few big shapes. It keeps an eye on you.',
    description: `${name}, a Block Buddy (genome v1, names v1). Stills from bb-render ${STILLS} (speaking from ${SPEAKING}); loops from the ${LOOPS} animation export.`,
    levels: ['L0', 'L1'],
    label: LABEL,
    color: { ground: idx.ground },
    assets: {
      L0: {
        formats: ['image/svg+xml', 'image/png'],
        files: Object.fromEntries(MODES.map((m) => [m, `${stem(m)}.svg`])),
        sizes: { 'image/png': PNG_SIZES },
        purpose: ['any'],
      },
      L1: {
        formats: ['image/webp'],
        loop: { seconds: idx.loop.seconds, frame0: 'rest' },
        files: Object.fromEntries(MODES.map((m) => [m, `tile-${m}-${LOOP_SIZE}.webp`])),
      },
    },
    motion: { reducedMotion: 'frame0', maxFps: 30 },
    budget: { L1: { bytesPerAsset: 307200, fps: 30 } },
    upstream: {
      name: 'Block Buddies',
      creator: '144 Studio',
      url: 'https://blockbuddies.io/',
      source: `https://blockbuddies.io/r/${STILLS}/av/${hash}/`,
      version: `stills bb-render ${STILLS}, speaking bb-render ${SPEAKING}, loops bb-render ${LOOPS}; genome v1, names v1`,
      published: 'https://blockbuddies.io/r/PUBLISHED.json',
      license: 'CC0-1.0',
    },
    license: { code: 'MIT', art: 'CC0-1.0', url: 'https://creativecommons.org/publicdomain/zero/1.0/', marks: MARKS, permissions: PERMISSIONS },
    origin: ORIGINS['blockbuddies/heavy-kakapo'], // the same for every buddy
    integrity: Object.fromEntries([...files.keys()].sort().map((f) => [f, sri(files.get(f))])),
  };

  validateManifest(manifest) ? report.ok('schema', 'avatar.json validates against schema/0.1/avatar.json (JSON Schema 2020-12, ajv)')
    : report.fail('schema', ajv.errorsText(validateManifest.errors, { separator: '; ' }));
  const paths = [...manifestPaths(manifest), MARKS];
  const pp = paths.map((p) => pathProblem(out, p) || (existsSync(join(out, p)) ? null : `missing file ${p}`)).filter(Boolean);
  pp.length ? report.fail('paths', pp.slice(0, 5).join('; ')) : report.ok('paths', `${new Set(paths).size} manifest paths are relative, safe (§7.1) and exist`);
  const onDisk = readdirSync(out).sort();
  const uncovered = onDisk.filter((f) => !(f in manifest.integrity));
  const bad = Object.entries(manifest.integrity).filter(([f, h]) => sri(readFileSync(join(out, f))) !== h);
  bad.length || uncovered.length ? report.fail('integrity', [...bad.map(([f]) => `${f} differs`), ...uncovered.map((f) => `${f} not covered`)].join(', '))
    : report.ok('integrity', `${Object.keys(manifest.integrity).length} integrity entries cover every file and match`);

  writeFileSync(join(out, 'avatar.json'), json(manifest));
  const bytes = readdirSync(out).reduce((n, f) => n + statSync(join(out, f)).size, 0);
  report.ok('size', `${readdirSync(out).length + 1} files, ${(bytes / 1e6).toFixed(2)} MB`);
  return { folder, name, hash, out };
}

// ---------- main ----------
const hashes = [...new Set(Object.keys(PUBLISHED.files).filter((k) => k.startsWith(`${LOOPS}/av/`)).map((k) => k.split('/')[2]))].sort();
const seen = new Map();
let failed = 0, built = 0;
for (const hash of hashes) {
  const name = JSON.parse(published(LOOPS, hash, 'index.json')).name;
  if (seen.has(slug(name))) throw new Error(`two buddies share the folder ${slug(name)}`);
  seen.set(slug(name), hash);
  if (ONLY && !ONLY.has(slug(name))) continue;
  console.log(slug(name));
  const report = new Report();
  const r = await buildBuddy(hash, report);
  const checks = { package: `blockbuddies/${r.folder}`, tool: 'tools/convert/inputs/blockbuddies/make.mjs', source: { stills: STILLS, speaking: SPEAKING, loops: LOOPS }, result: report.failed ? 'fail' : 'pass', checks: report.items };
  writeFileSync(join(r.out, 'checks.json'), json(checks));
  console.log(`  => ${report.failed ? `${report.failed} FAILED` : 'all checks pass'}`);
  failed += report.failed;
  built++;
}
console.log(`\n${built} built${failed ? `, ${failed} FAILED` : ''}`);
process.exit(failed ? 1 : 0);
