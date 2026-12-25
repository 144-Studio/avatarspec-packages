#!/usr/bin/env node
// Turns a state sheet into converter input: tools/convert/styles/<style>.json plus the remix
// under tools/convert/inputs/. Review the result by eye, then build it with convert.mjs.
//
//   node tools/convert/import-states.mjs <style> <states.json> <remix.definition.json>
//        [--large-only] [--talk-closed v1,v2] [--deps dir] [--spec dir]
//
// <states.json> is `{ <state, mood or event>: DiceBear options + "motion": [move names] }`. Each move is
// a part timeline in the remix (switched on with `<name>Animation`) or a host move from the registry
// (written to `renderer.hostMotion`); anything else stops the import. Speaking's pin on the talk part
// becomes `talkFrames.open`; `--talk-closed` names the closed frame, or the package has no talkFrames.
//
// Licence: Apache-2.0.
import { createRequire } from 'node:module';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { specRoot } from './lib/spec.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const SPEC = specRoot(argv);
const flag = (name, dflt) => { const i = argv.indexOf(name); if (i < 0) return dflt; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const bool = (name) => { const i = argv.indexOf(name); if (i < 0) return false; argv.splice(i, 1); return true; };
const depsArg = flag('--deps', null);
const talkClosed = flag('--talk-closed', null);
const largeOnly = bool('--large-only');
const [style, statesPath, remixPath] = argv;
if (!style || !statesPath || !remixPath) { console.error('usage: import-states.mjs <style> <states.json> <remix.definition.json> [--large-only] [--talk-closed v1,v2] [--deps dir] [--spec dir]'); process.exit(2); }

const depDirs = [depsArg, process.env.AVATARSPEC_CONVERT_DEPS, HERE].filter(Boolean);
const depDir = depDirs.find((d) => existsSync(join(d, 'node_modules', '@dicebear', 'styles')));
if (!depDir) { console.error(`dependencies not found in: ${depDirs.join(', ')}`); process.exit(2); }
const require = createRequire(join(depDir, 'package.json'));
const upDef = JSON.parse(readFileSync(require.resolve(`@dicebear/styles/${style}.json`), 'utf8'));
const version = JSON.parse(readFileSync(join(depDir, 'node_modules', '@dicebear', 'styles', 'package.json'), 'utf8')).version;
const states = JSON.parse(readFileSync(statesPath, 'utf8'));
const remix = JSON.parse(readFileSync(remixPath, 'utf8'));
const motion = JSON.parse(readFileSync(join(SPEC, 'registry', 'motion.json'), 'utf8'));

const timelines = new Set();
(function walk(n) {
  if (Array.isArray(n)) return n.forEach(walk);
  if (!n || typeof n !== 'object') return;
  for (const [k, v] of Object.entries(n)) { if (k === 'animations') for (const a of v) timelines.add(a.name); else walk(v); }
})(remix.canvas?.elements ?? []);
(function walk(n) {
  if (Array.isArray(n)) return n.forEach(walk);
  if (!n || typeof n !== 'object') return;
  for (const [k, v] of Object.entries(n)) { if (k === 'animations') for (const a of v) timelines.add(a.name); else walk(v); }
})(remix.components ?? {});
const hostMoves = new Set(Object.keys(motion.hostMoves));
const partTimelines = new Set(Object.keys(motion.partTimelines));

const problems = [];
const expressions = {}, hostMotion = {};
const parts = new Set();
for (const [S, row] of Object.entries(states)) {
  const { motion: moves = [], ...opts } = row;
  for (const m of moves) {
    // Registry names decide: a host move stays the host's even when the upstream style ships an ambient
    // timeline of the same name (cats' `tilt`, critters' `bob`), which stays off.
    if (hostMoves.has(m)) (hostMotion[S] ??= []).push(m);
    else if (partTimelines.has(m) && timelines.has(m)) opts[`${m}Animation`] = true;
    else problems.push(`${S}: move "${m}" is neither a registry part timeline in the remix nor a registry host move`);
  }
  for (const k of Object.keys(opts)) {
    const m = k.match(/^(.+?)(Variant|Probability)$/);
    if (m) parts.add(m[1]);
    else if (!/Animation$/.test(k)) problems.push(`${S}: ${k} is not a variant pin, a probability or an animation switch`);
  }
  expressions[S] = opts;
}
for (const S of ['idle', 'listening', 'thinking', 'working', 'speaking', 'needs-you', 'error', 'offline', 'glad', 'curious', 'sheepish']) if (!expressions[S]) problems.push(`no row for ${S}`);
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }

const hasMark = Boolean(remix.components?.mark);
const expressionParts = [...parts].sort((a, b) => (a === 'mark') - (b === 'mark'));
const talkPart = expressionParts.find((p) => expressions.speaking?.[`${p}Variant`] && p === 'mouth') ?? expressionParts.find((p) => expressions.speaking?.[`${p}Variant`] && p !== 'mark');
const talkFrames = talkClosed && talkPart ? { open: expressions.speaking[`${talkPart}Variant`], closed: talkClosed.split(',') } : undefined;
const options = timelines.has('blink') ? { blinkAnimationDelay: [0, 6.5] } : {};
const identityParts = Object.keys(upDef.components).filter((c) => /cheek/i.test(c));
const title = style.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
const list = (xs) => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;
const pinned = expressionParts.filter((p) => p !== 'mark');
const cfg = {
  $comment: `Converter input for the ${title} states package.${largeOnly ? ' Large-size only.' : ''}${hasMark ? '' : ' No mark component: needs-you, error and offline rely on the host badge.'}`,
  package: `${style}-states`,
  style,
  name: `${title} (DiceBear) with states`,
  description: `The CC0 DiceBear ${title} style given the eight core states, three moods and two events as option overrides: the seed sets every identity part, each state pins only the ${list([...pinned, ...(hasMark ? ['a state mark'] : [])])}. The definition is a remix of ${style} ${version} that only adds ${list([...(hasMark ? ["a probability-0 'mark' component with weight-0 variants"] : []), ...(timelines.size ? ['part timelines'] : [])]) || 'nothing'}, so idle renders identical to upstream. ${largeOnly ? 'Large-size only (48 px and up).' : 'Reads at every size.'}`,
  definition: `inputs/${style}-states.definition.json`,
  upstream: { style, version, license: 'CC0-1.0', url: `https://www.dicebear.com/styles/${style}/` },
  expressionParts,
  ...(identityParts.length ? { identityParts } : {}),
  options,
  expressions,
  ...(hasMark ? { attentionMarks: { input: ['question'], select: ['question'], approval: ['bang'], auth: ['bang'], alert: ['bang'] } } : {}),
  ...(talkFrames ? { talkFrames, talkPart } : {}),
  hostMotion,
  ...(largeOnly ? { display: { minPx: 48, below: 'badge' } } : {}),
  bake: { seconds: 4, fps: 24 },
};
writeFileSync(join(HERE, 'styles', `${style}.json`), compactRows(cfg) + '\n');
copyFileSync(remixPath, join(HERE, 'inputs', `${style}-states.definition.json`));
console.log(`wrote styles/${style}.json and inputs/${style}-states.definition.json: parts ${expressionParts.join('/')}, timelines ${[...timelines].join('/') || 'none'}, ${hasMark ? 'mark' : 'NO mark'}, ${talkFrames ? `talkFrames on ${talkPart}` : 'no talkFrames'}, ${largeOnly ? 'large-only' : 'full'}`);

// One row per line keeps the tables readable in review.
function compactRows(o) {
  const rows = (obj) => `{\n${Object.entries(obj).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v).replace(/":/g, '": ').replace(/,"/g, ', "').replace(/^\{/, '{ ').replace(/\}$/, ' }').replace(/^\{  \}$/, '{}')}`).join(',\n')}\n  }`;
  const s = JSON.stringify({ ...o, expressions: '@E', attentionMarks: o.attentionMarks && '@A', hostMotion: '@H' }, null, 2);
  return s.replace('"@E"', rows(o.expressions)).replace('"@A"', o.attentionMarks ? rows(o.attentionMarks) : 'null').replace('"@H"', rows(o.hostMotion));
}
