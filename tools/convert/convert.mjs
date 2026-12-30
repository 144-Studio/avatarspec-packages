#!/usr/bin/env node
// Avatar Spec converter: DiceBear definition + state table → an Avatar Spec generator package
// (SPEC.md §7.3 `dicebear-definition/3`), with baked L0 and L1 samples and the conformance checks.
//
//   node tools/convert/convert.mjs --all              rebuild every package in this repository
//   node tools/convert/convert.mjs moods lorelei      rebuild the named style packages
//   node tools/convert/convert.mjs minimal-l0         rebuild the minimal L0 instance package
//   node tools/convert/convert.mjs --batch <file>     rebuild the styles listed in a file (a JSON array,
//                                                     or one name per line; # starts a comment)
//   options: --seeds <n> (rule a/b seed count, default 1000), --deps <dir> (folder whose
//            node_modules holds the pinned dependencies; default: this folder), --spec <dir> (the
//            Avatar Spec checkout whose schema the manifests are validated against; default: the folder
//            this repository is mounted in, see lib/spec.mjs), --browser <path> (a Chromium that compares
//            the pictures of a remix that moves a blend mode or an opacity, see lib/blend.mjs)
//
// A new style needs only tools/convert/styles/<style>.json (the state table) and the remix it names
// under inputs/. The mark, the talk frames and the timelines are optional: a style with no `mark`
// component leaves needs-you, error and offline to the host badge, and a style with no `talk` timeline
// or `talkFrames` bakes speaking like any other state. Every build is gated: one failed check in any
// style makes the run exit non-zero.
//
// Licence: Apache-2.0.
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import * as TL from './lib/timeline.mjs';
import { BUDGET, definitionProblems, manifestPaths, pathProblem, svgProblems } from './lib/checks.mjs';
import { PIXELS, comparePixels, undoBlendMove } from './lib/blend.mjs';
import { drawsInitial, withInitial } from './lib/initial.mjs';
import { PACKAGES_ROOT, specRoot } from './lib/spec.mjs';
import { ORIGINS, OURS, dicebearOrigin } from '../origin/origin.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PACKAGES = PACKAGES_ROOT;

// ---------- arguments and dependencies ----------
const argv = process.argv.slice(2);
const SPEC = specRoot(argv);
const flag = (name, dflt) => { const i = argv.indexOf(name); if (i < 0) return dflt; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const SEED_COUNT = Number(flag('--seeds', '1000'));
const depsArg = flag('--deps', null);
const batchArg = flag('--batch', null);
const browserArg = flag('--browser', null);
const ALL = argv.includes('--all');
const batch = batchArg ? readBatch(batchArg) : [];
const targets = [...new Set(ALL ? [...readdirSync(join(HERE, 'styles')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)), 'minimal-l0'] : [...batch, ...argv.filter((a) => !a.startsWith('--'))])];
if (!targets.length) { console.error('usage: convert.mjs --all | --batch <file> | <style>… | minimal-l0  [--seeds n] [--deps dir] [--spec dir] [--browser path]'); process.exit(2); }
const unknown = targets.filter((t) => t !== 'minimal-l0' && !existsSync(join(HERE, 'styles', `${t}.json`)));
if (unknown.length) { console.error(`no state table in tools/convert/styles/ for: ${unknown.join(', ')}`); process.exit(2); }
// A build deletes and rewrites the folder its state table names, so every name is checked before the first build:
// a-z, 0-9 and - only, which keeps it directly under the package root, and never tools/, which holds this converter.
const badNames = targets.filter((t) => t !== 'minimal-l0').flatMap((t) => {
  const name = JSON.parse(readFileSync(join(HERE, 'styles', `${t}.json`), 'utf8')).package;
  return typeof name === 'string' && /^[a-z0-9-]+$/.test(name) && name !== 'tools' ? [] : [`${t}.json: ${JSON.stringify(name) ?? 'missing'}`];
});
// Redrawn samples go in a folder of their own, named after the package version that brought them.
const badFolders = targets.filter((t) => t !== 'minimal-l0').filter((t) => !/^(?:\d+\.\d+\.\d+)?$/.test(JSON.parse(readFileSync(join(HERE, 'styles', `${t}.json`), 'utf8')).samples ?? ''));
if (badFolders.length) { console.error(`"samples" must be a version such as 0.3.0: ${badFolders.join(', ')}`); process.exit(2); }
if (badNames.length) { console.error(`"package" must be a folder name of a-z, 0-9 and -, other than "tools":\n  ${badNames.join('\n  ')}`); process.exit(2); }

function readBatch(file) {
  const text = readFileSync(file, 'utf8');
  if (text.trim().startsWith('[')) return JSON.parse(text);
  return text.split('\n').map((l) => l.replace(/#.*/, '').trim()).filter(Boolean);
}

const depDirs = [depsArg, process.env.AVATARSPEC_CONVERT_DEPS, HERE].filter(Boolean);
const depDir = depDirs.find((d) => existsSync(join(d, 'node_modules', '@dicebear', 'core')));
if (!depDir) { console.error(`dependencies not found in: ${depDirs.join(', ')}\nrun: npm ci --ignore-scripts (in tools/convert)`); process.exit(2); }
const require = createRequire(join(depDir, 'package.json'));
const { Avatar, Style, OptionsDescriptor } = await import(require.resolve('@dicebear/core'));
const { Resvg } = require('@resvg/resvg-js');
const sharp = require('sharp');
const UPNG = require('upng-js');
const Ajv2020 = require('ajv/dist/2020').default;
const addFormats = require('ajv-formats').default ?? require('ajv-formats');
const versionOf = (pkg) => JSON.parse(readFileSync(join(depDir, 'node_modules', ...pkg.split('/'), 'package.json'), 'utf8')).version;
const CORE_VERSION = versionOf('@dicebear/core');
const STYLES_VERSION = versionOf('@dicebear/styles');

const SCHEMA = JSON.parse(readFileSync(join(SPEC, 'schema', '0.1', 'avatar.json'), 'utf8'));
const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);
const validateManifest = ajv.compile(SCHEMA);

// ---------- shared constants ----------
const STATES = ['idle', 'listening', 'thinking', 'working', 'speaking', 'needs-you', 'error', 'offline'];
const MOODS = ['glad', 'curious', 'sheepish'];
const LABEL = { idle: '{name}', listening: '{name}, listening', thinking: '{name}, thinking', working: '{name}, working', speaking: '{name}, speaking', 'needs-you': '{name}, needs you', error: '{name}, error', offline: '{name}, offline' };
const SAMPLE_NAMES = ['scout', 'nova', 'echo', 'moss', 'pip', 'quill', 'juniper', 'atlas'];
const L0_SIZES = [64, 512];
const LOOP_SIZE = 512;
const REMIXER = OURS.name;
const SUMMARY = 'One style, eleven expressions, endless faces.';
const PERMISSIONS = { avatarPermission: 'everyone', commercialUsage: 'corporation', modification: 'allowModificationRedistribution', creditNotation: 'unnecessary', allowRedistribution: true, embodiment: 'anyone' };

const sha256hex = (b) => createHash('sha256').update(b).digest('hex');
const sri = (b) => 'sha256-' + createHash('sha256').update(b).digest('base64');
const json = (o) => JSON.stringify(o, null, 2) + '\n';
const noMeta = (s) => s.replace(/<metadata[\s\S]*?<\/metadata>/, '');
const stillOf = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => !/Animation$/.test(k)));

// Text in a drawing (Initial Face's mouth is a letter) is drawn with this font, never the computer's own, so every build gives the same pictures.
const FONT = { loadSystemFonts: false, fontFiles: [join(HERE, 'fonts', 'Geist-SemiBold.ttf')], defaultFontFamily: 'Geist' };

function rasterRGBA(svg, px) {
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: px }, font: FONT }).render().asPng();
  const img = UPNG.decode(png);
  return { png, rgba: Buffer.from(UPNG.toRGBA8(img)[0]), width: img.width, height: img.height };
}

// A shipped still: the same pixels, recompressed losslessly (resvg writes fast, not small, PNGs).
async function stillPng(svg, px) {
  const r = rasterRGBA(svg, px);
  const png = await sharp(r.rgba, { raw: { width: r.width, height: r.height, channels: 4 } }).png({ compressionLevel: 9, adaptiveFiltering: true, effort: 10, palette: false }).toBuffer();
  const back = Buffer.from(UPNG.toRGBA8(UPNG.decode(png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength)))[0]);
  if (!samePixels(back, r.rgba)) throw new Error('lossless PNG recompression changed pixels');
  return { ...r, png: png.length < r.png.length ? png : r.png };
}

// Equal pixels; RGB of fully transparent pixels is ignored (encoders may drop it).
function samePixels(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 4) {
    if (a[i + 3] !== b[i + 3]) return false;
    if (a[i + 3] !== 0 && (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2])) return false;
  }
  return true;
}

// ---------- reporting ----------
class Report {
  constructor(name) { this.name = name; this.items = []; }
  add(id, status, detail) { this.items.push({ id, status, detail }); console.log(`  ${status.padEnd(4)} ${id}: ${detail}`); }
  ok(id, d) { this.add(id, 'pass', d); }
  fail(id, d) { this.add(id, 'FAIL', d); }
  warn(id, d) { this.add(id, 'warn', d); }
  get failed() { return this.items.filter((i) => i.status === 'FAIL').length; }
}

// ---------- rule (e): what a remix changed ----------
function stripAnimations(node, where, out) {
  if (Array.isArray(node)) return node.map((n, i) => stripAnimations(n, `${where}[${i}]`, out));
  if (!node || typeof node !== 'object') return node;
  const r = {};
  for (const [k, v] of Object.entries(node)) {
    if (k === 'animations') out.push({ where, list: v });
    else r[k] = stripAnimations(v, `${where}.${k}`, out);
  }
  return r;
}

function checkRemix(up, rx, report, descriptor, moved) {
  const problems = [];
  const upA = [], rxA = [];
  const U = stripAnimations(up, '', upA), R = stripAnimations(rx, '', rxA);
  for (const k of ['colors', 'attributes']) if (!isDeepStrictEqual(U[k], R[k])) problems.push(`${k} changed`);
  for (const k of ['creator', 'source']) if (!isDeepStrictEqual(U.meta?.[k], R.meta?.[k])) problems.push(`meta.${k} changed`);
  if (U.meta?.license?.name !== R.meta?.license?.name) problems.push('meta.license.name changed');
  const { elements: ue, ...ucanvas } = U.canvas, { elements: re, ...rcanvas } = R.canvas;
  if (!isDeepStrictEqual(ucanvas, rcanvas)) problems.push('canvas settings changed');
  ue.forEach((e, i) => { if (!isDeepStrictEqual(e, re[i])) problems.push(`canvas element ${i} changed`); });
  const addedCanvas = re.slice(ue.length);
  for (const e of addedCanvas) if (e.type !== 'component' || U.components[e.name]) problems.push(`added canvas element ${e.name} is not a new component`);
  let addedVariants = 0, addedComponents = 0;
  for (const [c, comp] of Object.entries(R.components)) {
    const uc = U.components[c];
    if (!uc) {
      addedComponents++;
      if (comp.probability !== 0) problems.push(`new component ${c} has probability ${comp.probability}`);
      for (const [v, val] of Object.entries(comp.variants || {})) { addedVariants++; if (val.weight !== 0) problems.push(`variant ${c}.${v} has weight ${val.weight}`); }
      continue;
    }
    const { variants: uv, ...us } = uc, { variants: rv, ...rs } = comp;
    if (!isDeepStrictEqual(us, rs)) problems.push(`component ${c} settings changed`);
    for (const [v, val] of Object.entries(uv)) if (!isDeepStrictEqual(val, rv[v])) problems.push(`variant ${c}.${v} changed or removed`);
    for (const [v, val] of Object.entries(rv)) if (!uv[v]) { addedVariants++; if (val.weight !== 0) problems.push(`added variant ${c}.${v} has weight ${val.weight}`); }
  }
  for (const c of Object.keys(U.components)) if (!R.components[c]) problems.push(`component ${c} removed`);
  problems.length ? report.fail('rule-e', problems.slice(0, 6).join('; ')) : report.ok('rule-e', `structure unchanged apart from ${addedComponents} new probability-0 component(s), ${addedVariants} weight-0 variant(s) and ${addedCanvas.length} canvas reference(s) to them${moved.length ? `; the blend mode and opacity inside ${moved.join(', ')} moved to its canvas references, with nothing else changed` : ''}`);

  // Timelines: added ones (new names, or appended to existing elements) and modified upstream ones.
  const upBy = new Map(upA.map((a) => [a.where, a.list]));
  const added = [], modified = [];
  for (const { where, list } of rxA) {
    const prev = upBy.get(where) || [];
    list.forEach((a, i) => { if (i < prev.length) { if (!isDeepStrictEqual(a, prev[i])) modified.push({ where, a, before: prev[i] }); } else added.push({ where, a }); });
  }
  for (const where of upBy.keys()) if (!rxA.some((x) => x.where === where)) problems.push(`timelines removed at ${where}`);
  const tlProblems = [];
  const REST = { translateX: 0, translateY: 0, rotate: 0, scaleX: 1, scaleY: 1, opacity: 1 };
  for (const { where, a } of [...added, ...modified]) {
    if (!a.name) tlProblems.push(`unnamed timeline at ${where}`);
    if (a.fill && a.fill !== 'none') tlProblems.push(`${a.name} at ${where}: fill ${a.fill}`);
    for (const [track, { keyframes }] of Object.entries(a.tracks || {})) if (keyframes[0].at !== 0 || keyframes[0].value !== REST[track]) tlProblems.push(`${a.name}.${track} at ${where}: first keyframe is not the rest transform`);
    if (a.name && !descriptor[`${a.name}Animation`]) tlProblems.push(`${a.name}: no ${a.name}Animation switch`);
  }
  const names = [...new Set(added.map((x) => x.a.name))];
  tlProblems.length ? report.fail('timelines', tlProblems.slice(0, 6).join('; ')) : report.ok('timelines', `${added.length} added timeline(s) [${names.join(', ') || 'none'}]${modified.length ? ` and ${modified.length} retimed upstream timeline(s) [${[...new Set(modified.map((x) => x.a.name))].join(', ')}]` : ''}: each named, switchable, first keyframe at rest, fill none`);
  if (modified.length) report.warn('rule-e-retime', `${modified.length} upstream timeline(s) retimed (${[...new Set(modified.map((x) => `${x.a.name} at canvas${x.where.replace(/^\.canvas\.elements/, '')}`))].join(', ')}); the still is unaffected, but rule (e) does not say whether a remix may retime an existing timeline`);
}

// ---------- descriptor validation ----------
function optionProblems(descriptor, opts, where) {
  const p = [];
  for (const [k, v] of Object.entries(opts)) {
    const f = descriptor[k];
    if (!f) { p.push(`${where}: ${k} is not an option of this style`); continue; }
    const vals = Array.isArray(v) ? v : [v];
    if (f.type === 'enum') for (const x of vals) { if (!f.values.includes(x)) p.push(`${where}: ${k}=${x} not in descriptor`); }
    else if (f.type === 'boolean') { if (typeof v !== 'boolean') p.push(`${where}: ${k} must be boolean`); }
    else if (f.type === 'range' || f.type === 'number') for (const x of vals) { if (typeof x !== 'number' || (f.min !== undefined && x < f.min) || (f.max !== undefined && x > f.max)) p.push(`${where}: ${k}=${x} out of range`); }
  }
  return p;
}

// ---------- the L1 bake ----------
async function encodeLoops(frames, durations, size) {
  // frames: RGBA buffers; durations: ms. Always at least two frames so both formats stay animated.
  if (frames.length === 1) { const d = durations[0]; frames = [frames[0], frames[0]]; durations = [Math.floor(d / 2), d - Math.floor(d / 2)]; }
  const stacked = Buffer.concat(frames);
  const webp = await sharp(stacked, { raw: { width: size, height: size * frames.length, channels: 4, pageHeight: size } })
    .webp({ lossless: true, effort: 6, loop: 0, delay: durations, exact: false })
    .toBuffer();
  const apng = Buffer.from(UPNG.encode(frames.map((f) => f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength)), size, size, 0, durations));
  return { webp, apng };
}

async function firstFrame(webp, apng, size) {
  const w = await sharp(webp, { pages: 1 }).ensureAlpha().raw().toBuffer();
  const a = UPNG.decode(apng.buffer.slice(apng.byteOffset, apng.byteOffset + apng.byteLength));
  return { webp: w, apng: Buffer.from(UPNG.toRGBA8(a)[0]), webpPages: (await sharp(webp).metadata()).pages, apngFrames: a.frames.length };
}

// ---------- one style package ----------
async function buildStyle(styleName, report) {
  const cfg = JSON.parse(readFileSync(join(HERE, 'styles', `${styleName}.json`), 'utf8'));
  const out = join(PACKAGES, cfg.package), samples = cfg.samples ? `samples/${cfg.samples}/` : 'samples/';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, samples), { recursive: true });

  const upDef = JSON.parse(readFileSync(require.resolve(`@dicebear/styles/${cfg.upstream.style}.json`), 'utf8'));
  const rxDef = JSON.parse(readFileSync(join(HERE, cfg.definition), 'utf8'));
  if (STYLES_VERSION !== cfg.upstream.version) report.fail('pin', `installed @dicebear/styles ${STYLES_VERSION}, package pins ${cfg.upstream.version}`);
  else report.ok('pin', `@dicebear/core ${CORE_VERSION}, @dicebear/styles ${STYLES_VERSION}`);
  // The remix as it would be without the one change §7.3 rule (e) allows to the style's own drawing.
  const { definition: unmoved, moved } = undoBlendMove(upDef, rxDef);
  // The shipped definition names the remix in $comment; meta (and so the SVG <metadata>) keeps crediting the artist.
  const added = [rxDef.components?.mark && !upDef.components?.mark ? "a probability-0 'mark' component with weight-0 variants" : null, JSON.stringify(rxDef).includes('"animations"') ? 'part timelines' : null].filter(Boolean);
  rxDef.$comment = `${upDef.$comment ? upDef.$comment + ' ' : ''}Remix for Avatar Spec states by ${REMIXER}: adds only ${added.join(', and ') || 'nothing'}${moved.length ? `, and moves the blend mode and opacity inside '${moved.join("', '")}' to the canvas references around it` : ''} (SPEC.md §7.3 rule e).`;
  if (rxDef.meta?.license && rxDef.meta.source && rxDef.meta.creator) rxDef.meta.license.text = `Remix of „${rxDef.meta.source.name}” (${rxDef.meta.source.url}) by „${rxDef.meta.creator.name}”, licensed under „${rxDef.meta.license.name}”. States remix for Avatar Spec, CC0 1.0.`;
  const lic = upDef.meta?.license?.name;
  lic === 'CC0 1.0' ? report.ok('licence', `upstream meta.license is "${lic}", creator "${upDef.meta.creator.name}" kept`) : report.fail('licence', `upstream licence is ${lic}`);

  const up = new Style(upDef), rx = new Style(rxDef);
  // A style that draws an initial draws the name's own, not the one of its seed.
  const styleFor = (name) => (cfg.initial ? new Style(withInitial(rxDef, name)) : rx);
  const descriptor = new OptionsDescriptor(rx).toJSON();
  const defFile = `${cfg.style}-states.definition.json`, descFile = `${cfg.style}-states.options.json`;
  const files = new Map(); // relative path → Buffer (everything written into the package)
  const put = (rel, data) => { const b = Buffer.isBuffer(data) ? data : Buffer.from(data); mkdirSync(dirname(join(out, rel)), { recursive: true }); writeFileSync(join(out, rel), b); files.set(rel, b); return b; };
  put(defFile, json(rxDef));
  put(descFile, json(descriptor));

  // Definition content (§7.4 applies to every SVG fragment in a definition).
  const dp = definitionProblems(rxDef);
  dp.length ? report.fail('svg-definition', dp.slice(0, 5).join('; ')) : report.ok('svg-definition', 'no script, handler, external reference, foreignObject or SMIL in any definition fragment');

  checkRemix(upDef, unmoved, report, descriptor, moved);

  // Table checks: expression parts, descriptor, rule b (static), rule c, rule d.
  const parts = new Set(cfg.expressionParts);
  // Identity parts a style must never pin (cheeks, for example, are drawn per seed); expressionParts are checked against them.
  const ep = [...parts].filter((p) => !rxDef.components?.[p]).map((p) => `${p} is not a component of the remix`);
  for (const p of cfg.identityParts || []) if (parts.has(p)) ep.push(`${p} is an identity part`);
  ep.length ? report.fail('expression-parts', ep.join('; ')) : report.ok('expression-parts', `${[...parts].join('/')} are components of the remix${cfg.identityParts?.length ? `; identity parts ${cfg.identityParts.join('/')} are not among them` : ''}`);
  const op = [...optionProblems(descriptor, cfg.options, 'options')];
  const staticB = [], ruleC = [], ruleD = [];
  const colourKeys = new Set(Object.entries(descriptor).filter(([, f]) => f.type === 'color').map(([k]) => k));
  for (const [S, o] of Object.entries(cfg.expressions)) {
    op.push(...optionProblems(descriptor, o, S));
    for (const k of Object.keys(o)) {
      if (k === 'tags' || /Tags$/.test(k)) ruleC.push(`${S}: ${k}`);
      if (colourKeys.has(k)) ruleD.push(`${S}: sets colour ${k}`);
      if (/Animation$/.test(k)) continue;
      const m = k.match(/^(.+?)(Variant|Probability)$/);
      if (!m || !parts.has(m[1])) staticB.push(`${S}: ${k}`);
      if (m && m[2] === 'Probability' && upDef.components[m[1]]) staticB.push(`${S}: ${k} sets the probability of an identity component`);
      if (m && m[2] === 'Variant') for (const v of o[k]) { const hides = rxDef.components[m[1]]?.variants?.[v]?.hides || []; for (const h of hides) if (!parts.has(h)) ruleD.push(`${S}: ${m[1]}.${v} hides identity part ${h}`); }
    }
  }
  for (const k of Object.keys(cfg.options)) if (k === 'seed' || k === 'tags') ruleC.push(`options: ${k}`);
  op.length ? report.fail('descriptor', op.slice(0, 5).join('; ')) : report.ok('descriptor', `options and all ${Object.keys(cfg.expressions).length} expressions validate against ${descFile}`);
  staticB.length ? report.fail('rule-b-names', staticB.join('; ')) : report.ok('rule-b-names', `expressions name only ${[...parts].join('/')} (Variant, Probability of the state-only part) and animation switches`);
  ruleC.length ? report.fail('rule-c', ruleC.join('; ')) : report.ok('rule-c', 'no tags');
  ruleD.length ? report.fail('rule-d', ruleD.join('; ')) : report.ok('rule-d', 'no pinned variant hides an identity part; no colour group set');
  const marks = descriptor.markVariant?.values || [];
  const am = Object.entries(cfg.attentionMarks || {}).flatMap(([k, v]) => v.filter((x) => !marks.includes(x)).map((x) => `${k}:${x}`));
  const talkKey = cfg.talkPart ? `${cfg.talkPart}Variant` : null;
  const tf = [];
  if (cfg.talkFrames && !talkKey) tf.push('talkFrames without talkPart');
  if (cfg.talkFrames && talkKey) {
    if (!parts.has(cfg.talkPart)) tf.push(`talkPart ${cfg.talkPart} is not an expression part`);
    tf.push(...[...(cfg.talkFrames.open || []), ...(cfg.talkFrames.closed || [])].filter((x) => !descriptor[talkKey]?.values.includes(x)));
    if (!cfg.talkFrames.open?.length || !cfg.talkFrames.closed?.length) tf.push('talkFrames needs open and closed');
    const speakingPin = cfg.expressions.speaking?.[talkKey];
    if (speakingPin && !isDeepStrictEqual(speakingPin, cfg.talkFrames.open)) tf.push(`speaking pins ${speakingPin}, talkFrames.open is ${cfg.talkFrames.open}`);
  }
  const markText = marks.length ? 'attentionMarks name mark variants' : 'no mark component, so needs-you, error and offline rely on the host badge (SPEC.md §8.2)';
  const talkText = cfg.talkFrames ? `talkFrames name ${talkKey} values and open matches the speaking still` : 'no talkFrames, so speaking bakes like any other state';
  am.length || tf.length ? report.fail('marks-talk', [...am, ...tf].join('; ')) : report.ok('marks-talk', `${markText}; ${talkText}`);
  if (!marks.length) report.warn('marks', 'the remix has no mark component: the states rely on the host badge for needs-you, error and offline');
  else for (const S of ['needs-you', 'error', 'offline']) if (!cfg.expressions[S]?.markVariant) report.warn('marks', `${S} shows no mark`);

  // Rules (a) and (b) on SEED_COUNT seeds; frame 0 of the live animated render on the first 100.
  const seeds = Array.from({ length: SEED_COUNT }, (_, i) => `avatarspec-test-${i}`);
  const modes = Object.keys(cfg.expressions);
  let aFail = 0, bLeaks = 0, bShifts = 0, f0Checked = 0, f0Fail = 0, f0Wrappers = 0;
  const leakNames = new Set(), shiftNames = new Set(), pairs = [];
  // A part's own record keys (eyesVariant, eyesRotate, …) may change; a longer name that only shares the prefix may not.
  const isPartKey = (k) => [...parts].some((p) => k === p || (k.startsWith(p) && /[A-Z]/.test(k[p.length] || ''))) || /^animation|Animation(Speed|Delay)?$/.test(k);
  for (const [i, seed] of seeds.entries()) {
    const idleStill = noMeta(new Avatar(rx, { seed, ...cfg.options, ...stillOf(cfg.expressions.idle) }).toString());
    const original = new Avatar(up, { seed });
    if (moved.length) {
      // Compared by pixels below. Here: every choice the style makes from the seed is still the same.
      const now = new Avatar(rx, { seed, ...cfg.options, ...stillOf(cfg.expressions.idle) }).toJSON().options;
      if (Object.entries(original.toJSON().options).some(([k, v]) => !isDeepStrictEqual(v, now[k]))) aFail++;
      pairs.push([noMeta(original.toString()), idleStill]);
    } else if (idleStill !== noMeta(original.toString())) aFail++;
    const base = new Avatar(rx, { seed, ...cfg.options, ...cfg.expressions.idle }).toJSON().options;
    for (const S of modes) {
      const rec = new Avatar(rx, { seed, ...cfg.options, ...cfg.expressions[S] }).toJSON().options;
      // A leak is an identity key present in both records with a different value. A key that only appears or
      // disappears belongs to a part the pinned variant brings or drops (bears' `horn` mouth brings its confetti).
      for (const k of new Set([...Object.keys(base), ...Object.keys(rec)])) {
        if (isPartKey(k) || isDeepStrictEqual(base[k], rec[k])) continue;
        if (k in base && k in rec) { bLeaks++; leakNames.add(`${S}:${k}`); } else { bShifts++; shiftNames.add(`${S}:${k}`); }
      }
      if (i < 100 && Object.keys(cfg.expressions[S]).some((k) => /Animation$/.test(k) && cfg.expressions[S][k])) {
        const animSvg = new Avatar(rx, { seed, ...cfg.options, ...cfg.expressions[S] }).toString();
        const still = new Avatar(rx, { seed, ...cfg.options, ...stillOf(cfg.expressions[S]) }).toString();
        const anims = TL.parseAnimations(animSvg);
        if (!anims.size) continue;
        f0Checked++;
        let bad = TL.stripStyle(TL.unwrapAll(animSvg)) !== still;
        for (const a of anims.values()) { f0Wrappers++; if (!TL.isRest(a.track, TL.valueAt(a, 0)) || a.fill !== 'none') bad = true; }
        if (bad) f0Fail++;
      }
    }
  }
  if (moved.length) {
    const upstream = `upstream ${cfg.upstream.style} ${cfg.upstream.version}`;
    if (aFail) report.fail('rule-a', `the seed chooses something else than in ${upstream} for ${aFail}/${SEED_COUNT} seeds`);
    else if (!browserArg) report.fail('rule-a', 'this remix moves a blend mode or an opacity, so its pictures must be compared in a browser: pass --browser <path to Chromium>');
    else {
      const { different, browser } = await comparePixels(browserArg, join(HERE, '.temp'), pairs);
      different ? report.fail('rule-a', `idle differs from ${upstream} for ${different}/${SEED_COUNT} seeds, at ${PIXELS} px in ${browser}`)
        : report.ok('rule-a', `idle with animation off equals ${upstream} pixel for pixel for ${SEED_COUNT}/${SEED_COUNT} seeds, drawn at ${PIXELS} px in ${browser}; every choice made from the seed is the same`);
    }
  } else aFail ? report.fail('rule-a', `idle differs from upstream ${cfg.upstream.style} ${cfg.upstream.version} for ${aFail}/${SEED_COUNT} seeds`) : report.ok('rule-a', `idle with animation off is byte-identical to upstream ${cfg.upstream.style} ${cfg.upstream.version} for ${SEED_COUNT}/${SEED_COUNT} seeds (<metadata> excluded)`);
  if (bShifts) report.warn('rule-b-presence', `${bShifts} identity keys appear or disappear with a pinned variant (not counted as leaks), e.g. ${[...shiftNames].slice(0, 5).join(', ')}`);
  bLeaks ? report.fail('rule-b', `${bLeaks} identity changes, e.g. ${[...leakNames].slice(0, 5).join(', ')}`) : report.ok('rule-b', `across ${modes.length} rows × ${SEED_COUNT} seeds, only ${[...parts].join('/')} (and animation switches) differ in the resolved record`);
  f0Fail ? report.fail('rule-a-frame0', `${f0Fail}/${f0Checked} animated renders fail`) : f0Checked ? report.ok('rule-a-frame0', `${f0Checked} animated renders (${Math.min(100, SEED_COUNT)} seeds): all ${f0Wrappers} wrappers at the rest transform at t = 0 with fill none, and with <style> and wrappers removed each is byte-equal to its still`) : report.ok('rule-a-frame0', 'no row switches on a timeline in this style');

  if (cfg.initial) {
    const noText = (s) => s.replace(/(<text[^>]*>)[^<]*/g, '$1');
    const drawn = (style, name) => new Avatar(style, { seed: sha256hex(name), ...cfg.options }).toString();
    const moved = seeds.filter((name) => noText(drawn(styleFor(name), name)) !== noText(drawn(rx, name)));
    if (cfg.initial !== 'name' || !drawsInitial(rxDef)) report.fail('initial', 'initial must be "name", in a style that draws one');
    else moved.length ? report.fail('initial', `more than the letter changes for ${moved.length}/${SEED_COUNT} names`) : report.ok('initial', `the name's own letter changes nothing else, for ${SEED_COUNT}/${SEED_COUNT} names`);
  }

  // Samples.
  const bake = cfg.bake, S = bake.seconds, fps = bake.fps, nFrames = Math.round(S * fps);
  const bounds = Array.from({ length: nFrames + 1 }, (_, i) => Math.round((i * 1000) / fps));
  const svgIssues = [], budget = [], loopIssues = [], frame0Issues = [], textIssues = [];
  let texts = 0;
  let maxLoop = 0, maxStill64 = 0, maxStill512 = 0, maxSvg = 0, maxSet = 0, maxSetSvg = 0, maxSetPng = 0, maxAllSvg = 0, maxAllPng = 0, maxL1Webp = 0, maxL1Apng = 0, loops = 0, moving = 0, held = 0;
  // PNG sizes of the L0 stills. A style may ship fewer (marbles: 64 px only), since an SVG still is the vector §6 allows.
  const l0Sizes = cfg.l0Sizes || L0_SIZES;
  const topIndex = { avatarSpec: '0.1', package: cfg.package, seed: { input: 'name', derive: 'sha256' }, avatars: [] };
  for (const name of SAMPLE_NAMES) {
    const hash = sha256hex(name);
    const dir = `${samples}${hash}`;
    const own = styleFor(name);
    const listed = [];
    // The L0 set budget counts the eight core states; moods and events are reported as a warning.
    let setBytes = 0, setSvg = 0, setPng = 0, allSvg = 0, allPng = 0, l1Webp = 0, l1Apng = 0;
    for (const mode of modes) {
      const expr = cfg.expressions[mode];
      const baseOpts = { seed: hash, ...cfg.options };
      const stillSvg = new Avatar(own, { ...baseOpts, ...stillOf(expr) }).toString();
      svgIssues.push(...svgProblems(stillSvg).map((p) => `${name}/${mode}.svg: ${p}`));
      const core = STATES.includes(mode);
      const sv = put(`${dir}/${mode}.svg`, stillSvg); listed.push(`${mode}.svg`); allSvg += sv.length; if (core) { setBytes += sv.length; setSvg += sv.length; } maxSvg = Math.max(maxSvg, sv.length);
      let still512;
      for (const px of l0Sizes) {
        const r = await stillPng(stillSvg, px);
        const b = put(`${dir}/${mode}-${px}.png`, r.png); listed.push(`${mode}-${px}.png`); allPng += b.length; if (core) { setBytes += b.length; setPng += b.length; }
        if (px <= 64) maxStill64 = Math.max(maxStill64, b.length); else maxStill512 = Math.max(maxStill512, b.length);
        if (px === LOOP_SIZE) still512 = r.rgba;
      }
      if (!still512) still512 = rasterRGBA(stillSvg, LOOP_SIZE).rgba;
      if (stillSvg.includes('<text')) {
        texts++;
        if (samePixels(still512, rasterRGBA(stillSvg.replace(/<text[\s\S]*?<\/text>/g, ''), LOOP_SIZE).rgba)) textIssues.push(`${name}/${mode}`);
      }

      // L1: animated render(s), evaluated frame by frame. Speaking swaps talkFrames at 4 Hz in place of the talk timeline.
      const talk = mode === 'speaking' && cfg.talkFrames;
      const animOpts = { ...baseOpts, ...expr };
      if (talk) delete animOpts.talkAnimation;
      const variants = [new Avatar(own, animOpts).toString()];
      if (talk) variants.push(new Avatar(own, { ...animOpts, [talkKey]: cfg.talkFrames.closed }).toString());
      const prepared = variants.map((svg) => {
        svgIssues.push(...svgProblems(svg).map((p) => `${name}/${mode} animated: ${p}`));
        const anims = TL.parseAnimations(svg);
        const boxes = new Map();
        const defs = TL.stripStyle(svg.match(/<defs>[\s\S]*?<\/defs>/)?.[0] || '');
        const head = svg.slice(0, svg.indexOf('>') + 1);
        for (const w of TL.wrappers(svg)) {
          const a = anims.get(w.className);
          if (!a?.fillBox) continue;
          const b = new Resvg(`${head}${defs}<g>${TL.unwrapAll(w.inner)}</g></svg>`, { font: FONT }).getBBox();
          if (b) boxes.set(w.className, { x: b.x, y: b.y, width: b.width, height: b.height });
        }
        const maps = new Map();
        for (const a of anims.values()) { try { maps.set(a.className, TL.loopMapper(a, S)); } catch (e) { loopIssues.push(`${name}/${mode}: ${e.message}`); maps.set(a.className, (t) => t); } }
        return { svg, anims, boxes, maps };
      });
      // Frames are shared by SVG text and then by pixels: a timeline on a part this seed hides changes the SVG, not the picture.
      const cache = new Map(), byPixels = new Map(), raws = [];
      for (let i = 0; i < nFrames; i++) {
        const t = i / fps;
        const v = talk ? prepared[Math.floor((t * 1000 + 1e-6) / 125) % 2] : prepared[0];
        const values = new Map([...v.anims.values()].map((a) => [a.className, TL.valueAtTime(a, v.maps.get(a.className)(t))]));
        const frame = TL.frameSvg(v.svg, v.anims, values, v.boxes);
        if (!cache.has(frame)) {
          const rgba = rasterRGBA(frame, LOOP_SIZE).rgba, key = sha256hex(rgba);
          if (!byPixels.has(key)) byPixels.set(key, rgba);
          cache.set(frame, byPixels.get(key));
        }
        raws.push(cache.get(frame));
        if (i === 0 && frame !== stillSvg) frame0Issues.push(`${name}/${mode}: baked frame 0 SVG differs from the still`);
      }
      const frames = [], durations = [];
      raws.forEach((r, i) => { const d = bounds[i + 1] - bounds[i]; if (frames.length && frames[frames.length - 1] === r) durations[durations.length - 1] += d; else { frames.push(r); durations.push(d); } });
      const { webp, apng } = await encodeLoops(frames, durations, LOOP_SIZE);
      const w = put(`${dir}/${mode}-${LOOP_SIZE}.webp`, webp), a = put(`${dir}/${mode}-${LOOP_SIZE}.apng`, apng);
      listed.push(`${mode}-${LOOP_SIZE}.webp`, `${mode}-${LOOP_SIZE}.apng`);
      l1Webp += w.length; l1Apng += a.length; loops++;
      maxLoop = Math.max(maxLoop, w.length, a.length);
      const total = durations.reduce((x, y) => x + y, 0);
      if (total > BUDGET.loopSeconds * 1000) loopIssues.push(`${name}/${mode}: loop ${total} ms`);
      const f0 = await firstFrame(webp, apng, LOOP_SIZE);
      if (!samePixels(f0.webp, still512)) frame0Issues.push(`${name}/${mode}: WebP frame 0 ≠ L0 still`);
      if (!samePixels(f0.apng, still512)) frame0Issues.push(`${name}/${mode}: APNG frame 0 ≠ L0 still`);
      // A state with no part timeline is one held frame; the WebP encoder folds the repeat into a single page.
      if (frames.length > 1 && (f0.webpPages < 2 || f0.apngFrames < 2)) loopIssues.push(`${name}/${mode}: lost its motion (${f0.webpPages} WebP pages, ${f0.apngFrames} APNG frames)`);
      if (frames.length > 1) moving++; else held++;
    }
    maxSet = Math.max(maxSet, setBytes); maxSetSvg = Math.max(maxSetSvg, setSvg); maxSetPng = Math.max(maxSetPng, setPng); maxAllSvg = Math.max(maxAllSvg, allSvg); maxAllPng = Math.max(maxAllPng, allPng); maxL1Webp = Math.max(maxL1Webp, l1Webp); maxL1Apng = Math.max(maxL1Apng, l1Apng);
    const index = { avatarSpec: '0.1', package: cfg.package, hash, files: Object.fromEntries(listed.map((f) => [f, sha256hex(files.get(`${dir}/${f}`))])) };
    put(`${dir}/index.json`, json(index));
    topIndex.avatars.push({ name, hash, index: `${dir}/index.json`, sha256: sha256hex(files.get(`${dir}/index.json`)) });
  }
  put(`${samples}index.json`, json(topIndex));

  svgIssues.length ? report.fail('svg-output', [...new Set(svgIssues)].slice(0, 5).join('; ')) : report.ok('svg-output', `all ${SAMPLE_NAMES.length * modes.length} still SVGs and every animated render pass the §7.4 content rule`);
  if (texts) textIssues.length ? report.fail('text', `the text does not show in ${textIssues.slice(0, 5).join(', ')}`) : report.ok('text', `the text shows in the pictures of all ${texts} stills that have some`);
  frame0Issues.length ? report.fail('l1-frame0', frame0Issues.slice(0, 5).join('; ')) : report.ok('l1-frame0', `frame 0 of all ${loops * 2} loops (WebP and APNG) equals the ${LOOP_SIZE} px L0 still, pixel for pixel; the baked frame 0 SVG is byte-equal to the still`);
  loopIssues.length ? report.fail('l1-loops', loopIssues.slice(0, 5).join('; ')) : report.ok('l1-loops', `${loops * 2} loops (${loops} per format), each ${S} s at ${fps} fps with identical frames merged and seamless; ${moving} per format move (part timelines; speaking swaps talkFrames every 125 ms), ${held} hold one frame because the state has no part timeline; host moves are not baked`);
  const kb = (n) => `${(n / 1000).toFixed(1)} KB`;
  if (maxStill64 > BUDGET.stillSmall) budget.push(`64 px still ${kb(maxStill64)}`);
  if (maxStill512 > BUDGET.stillLarge) budget.push(`512 px still ${kb(maxStill512)}`);
  if (maxSvg > BUDGET.svg) budget.push(`SVG ${kb(maxSvg)}`);
  if (Math.max(maxSetSvg, maxSetPng) > BUDGET.l0Set) budget.push(`L0 set per format ${kb(Math.max(maxSetSvg, maxSetPng))}`);
  if (maxLoop > BUDGET.loop) budget.push(`loop ${kb(maxLoop)}`);
  if (Math.max(maxL1Webp, maxL1Apng) > BUDGET.l1Package) budget.push(`L1 set ${kb(Math.max(maxL1Webp, maxL1Apng))}`);
  budget.length ? report.fail('budget', budget.join('; ')) : report.ok('budget', `largest: 64 px still ${kb(maxStill64)} (≤ 20 KB), 512 px still ${l0Sizes.includes(512) ? `${kb(maxStill512)} (≤ 100 KB)` : 'none (SVG and 64 px PNG only)'}, SVG ${kb(maxSvg)} (≤ 128 KB), L0 set per avatar (8 core states) ${kb(maxSetPng)} PNG and ${kb(maxSetSvg)} SVG (≤ 512 KB per format), loop ${kb(maxLoop)} (≤ 512 KiB), L1 set per avatar and format ${kb(Math.max(maxL1Webp, maxL1Apng))} (≤ 2 MB)`);
  if (Math.max(maxAllSvg, maxAllPng) > BUDGET.l0Set) report.warn('budget-l0-rows', `with all ${modes.length} rows (moods and events too) the L0 set per avatar is ${kb(maxAllPng)} PNG and ${kb(maxAllSvg)} SVG; the budget counts the 8 core states`);
  if (maxSet > BUDGET.l0Set) report.warn('budget-l0-set', `L0 set per avatar (8 core states) is ${kb(maxSet)} with SVG and both PNG sizes added together (each format alone is within 512 KB); §8.4 does not say whether "set" is per format`);
  if (modes.length > BUDGET.l1Clips) report.warn('budget-clips', `${modes.length} L1 clips per avatar (${modes.filter((m) => STATES.includes(m)).length} states + ${modes.filter((m) => !STATES.includes(m)).length} moods and events) against the §8.4 "≤ 8 clips"; the budget does not say whether moods and events count`);

  // Manifest.
  const manifest = {
    $schema: 'https://avatarspec.org/schema/0.1/avatar.json',
    avatarSpec: '0.1',
    kind: 'generator',
    id: `urn:avatarspec:generator:dicebear-${cfg.package}`,
    name: cfg.name,
    summary: SUMMARY,
    description: cfg.description,
    levels: ['L0', 'L1'],
    ...(cfg.display ? { display: cfg.display } : {}),
    ...(cfg.stage ? { color: { stage: cfg.stage } } : {}),
    seed: { input: 'name', derive: 'sha256' },
    renderer: {
      type: 'dicebear-definition/3',
      definition: defFile,
      core: CORE_VERSION.split('.')[0],
      upstream: { ...cfg.upstream, remixer: REMIXER },
      descriptor: descFile,
      expressionParts: cfg.expressionParts,
      version: `${cfg.package} ${cfg.version ?? '0.1.0'}`,
      ...(cfg.initial ? { initial: cfg.initial } : {}),
      options: cfg.options,
      expressions: cfg.expressions,
      bake: cfg.bake,
      ...(cfg.attentionMarks && marks.length ? { attentionMarks: cfg.attentionMarks } : {}),
      ...(cfg.talkFrames ? { talkFrames: cfg.talkFrames } : {}),
      ...(cfg.hostMotion ? { hostMotion: cfg.hostMotion } : {}),
    },
    urls: {
      L0: `https://avatarspec.org/packages/${cfg.package}/${samples}{hash}/{mode}-{size}.png`,
      L1: `https://avatarspec.org/packages/${cfg.package}/${samples}{hash}/{mode}-{size}.webp`,
      index: `https://avatarspec.org/packages/${cfg.package}/${samples}{hash}/index.json`,
      immutable: true,
    },
    label: LABEL,
    motion: { reducedMotion: 'frame0', maxFps: 30 },
    license: { code: 'Apache-2.0', art: 'CC0-1.0', url: 'https://www.dicebear.com/licenses/', permissions: PERMISSIONS },
    origin: dicebearOrigin(upDef, unmoved, cfg.upstream.url, cfg.expressions, cfg.initial, moved.length > 0),
    integrity: Object.fromEntries([defFile, descFile, `${samples}index.json`, ...topIndex.avatars.map((a) => a.index)].map((f) => [f, sri(files.get(f))])),
  };
  finishManifest(out, manifest, files, report);
  return { out, files };
}

// ---------- the minimal L0 instance package ----------
async function buildMinimal(report) {
  const src = join(HERE, 'inputs', 'minimal-l0');
  await import('./inputs/minimal-l0/make.mjs'); // regenerates the hand-drawn stills from their source
  const out = join(PACKAGES, 'minimal-l0');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const files = new Map();
  const put = (rel, data) => { const b = Buffer.isBuffer(data) ? data : Buffer.from(data); writeFileSync(join(out, rel), b); files.set(rel, b); return b; };
  const modes = [...STATES, ...MOODS];
  const sizes = [64, 128, 512];
  const problems = [], budget = [];
  let set = 0, max64 = 0, max128 = 0, max512 = 0, maxSvg = 0;
  for (const mode of modes) {
    const svg = readFileSync(join(src, `disc-${mode}.svg`), 'utf8');
    problems.push(...svgProblems(svg).map((p) => `disc-${mode}.svg: ${p}`));
    const b = put(`disc-${mode}.svg`, svg); set += b.length; maxSvg = Math.max(maxSvg, b.length);
    for (const px of sizes) {
      const r = await stillPng(svg, px);
      const p = put(`disc-${mode}-${px}.png`, r.png); set += p.length;
      if (px === 64) max64 = Math.max(max64, p.length); else if (px === 128) max128 = Math.max(max128, p.length); else max512 = Math.max(max512, p.length);
    }
  }
  problems.length ? report.fail('svg-output', problems.join('; ')) : report.ok('svg-output', `all ${modes.length} SVG stills pass the §7.4 content rule`);
  const kb = (n) => `${(n / 1000).toFixed(1)} KB`;
  if (max64 > BUDGET.stillSmall) budget.push(`64 px ${kb(max64)}`);
  if (Math.max(max128, max512) > BUDGET.stillLarge) budget.push(`large still ${kb(Math.max(max128, max512))}`);
  if (maxSvg > BUDGET.svg) budget.push(`SVG ${kb(maxSvg)}`);
  if (set > BUDGET.l0Set) budget.push(`set ${kb(set)}`);
  budget.length ? report.fail('budget', budget.join('; ')) : report.ok('budget', `largest: 64 px ${kb(max64)} (≤ 20 KB), 128 px ${kb(max128)}, 512 px ${kb(max512)} (≤ 100 KB), SVG ${kb(maxSvg)} (≤ 128 KB); whole L0 set ${kb(set)} (≤ 512 KB)`);
  const manifest = {
    $schema: 'https://avatarspec.org/schema/0.1/avatar.json',
    avatarSpec: '0.1',
    kind: 'instance',
    id: 'urn:avatarspec:example:minimal-l0',
    name: 'Disc',
    summary: 'The smallest kind of package: eleven drawings, and that’s all of it.',
    description: 'The smallest complete L0 package: one hand-drawn disc face per core state and mood, as SVG and as PNG at 64, 128 and 512 px. Marks carry needs-you, error, offline and thinking, so no state relies on colour alone.',
    levels: ['L0'],
    label: LABEL,
    color: { ground: '#F2C14E' },
    assets: {
      L0: {
        formats: ['image/svg+xml', 'image/png'],
        files: Object.fromEntries(modes.map((m) => [m, `disc-${m}.svg`])),
        sizes: { 'image/png': sizes },
        purpose: ['any'],
      },
    },
    license: { code: 'Apache-2.0', art: 'CC0-1.0', permissions: PERMISSIONS },
    origin: ORIGINS['minimal-l0'],
    integrity: Object.fromEntries([...files.keys()].sort().map((f) => [f, sri(files.get(f))])),
  };
  finishManifest(out, manifest, files, report);
  return { out, files };
}

function finishManifest(out, manifest, files, report) {
  const valid = validateManifest(manifest);
  valid ? report.ok('schema', 'avatar.json validates against schema/0.1/avatar.json (JSON Schema 2020-12, ajv)') : report.fail('schema', ajv.errorsText(validateManifest.errors, { separator: '; ' }));
  const pp = manifestPaths(manifest).map((p) => pathProblem(out, p) || (existsSync(join(out, p)) ? null : `missing file ${p}`)).filter(Boolean);
  pp.length ? report.fail('paths', pp.slice(0, 5).join('; ')) : report.ok('paths', `${manifestPaths(manifest).length} manifest paths are relative, safe (§7.1) and exist`);
  const bad = Object.entries(manifest.integrity).filter(([f, h]) => sri(readFileSync(join(out, f))) !== h);
  bad.length ? report.fail('integrity', bad.map(([f]) => f).join(', ')) : report.ok('integrity', `${Object.keys(manifest.integrity).length} integrity entries match the files`);
  writeFileSync(join(out, 'avatar.json'), json(manifest));
  // Every JSON file in the package parses.
  const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
  const all = walk(out);
  const jsonBad = all.filter((f) => f.endsWith('.json')).filter((f) => { try { JSON.parse(readFileSync(f, 'utf8')); return false; } catch { return true; } });
  jsonBad.length ? report.fail('json', jsonBad.map((f) => relative(out, f)).join(', ')) : report.ok('json', `all ${all.filter((f) => f.endsWith('.json')).length} JSON files parse`);
  const bytes = all.reduce((n, f) => n + statSync(f).size, 0);
  report.ok('size', `${all.length + 1} files, ${(bytes / 1e6).toFixed(2)} MB`);
}

// ---------- main ----------
let failed = 0;
const summary = [];
for (const t of targets) {
  console.log(`\n${t}`);
  const report = new Report(t);
  const { out } = t === 'minimal-l0' ? await buildMinimal(report) : await buildStyle(t, report);
  const checks = { package: relative(PACKAGES, out), tool: 'tools/convert/convert.mjs', core: CORE_VERSION, styles: STYLES_VERSION, seeds: SEED_COUNT, result: report.failed ? 'fail' : 'pass', checks: report.items };
  writeFileSync(join(out, 'checks.json'), json(checks));
  console.log(`  => ${report.failed ? `${report.failed} FAILED` : 'all checks pass'}${report.items.some((i) => i.status === 'warn') ? ' (with warnings)' : ''}`);
  failed += report.failed;
  summary.push(`  ${report.failed ? 'FAIL' : 'pass'} ${t}${report.failed ? `: ${report.items.filter((i) => i.status === 'FAIL').map((i) => i.id).join(', ')}` : ''}`);
}
if (targets.length > 1) console.log(`\n${targets.length} packages, seeds ${SEED_COUNT}\n${summary.join('\n')}`);
process.exit(failed ? 1 : 0);
