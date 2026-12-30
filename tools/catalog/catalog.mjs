// catalog.mjs [--check] [--root <dir>]: writes avatar-catalog.json, the list of every package in this repository.
// Everything in it comes from the packages. Only the title, the owner and the order are typed, in settings.json beside this file.
// --check writes nothing and fails if the file is missing or out of date. No dependencies. Experimental.
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mouthProblem } from '../mouth/mouth.mjs';
import { authorLine } from '../origin/origin.mjs';
import { checkOrigin, hexColor, items, line, tagList, word } from '../origin/text.mjs';

export const FILE = 'avatar-catalog.json';
export const SETTINGS = 'tools/catalog/settings.json';
const STATES = ['idle', 'listening', 'thinking', 'working', 'speaking', 'needs-you', 'error', 'offline'];
const MOODS = ['glad', 'curious', 'sheepish'];
const NOT_PACKAGES = new Set(['tools', 'node_modules', 'LICENSES']);
const NO_HASH = new Set(['avatar.json', 'checks.json', 'README.md', 'LICENCES.md']); // the only files in a package that need no hash

// ---------- The labels. Change them here and nowhere else. ----------

export const format = (p) => (p.manifest.body?.model ? '3d' : '2d');
export const CAPABILITIES = {
  generative: (p) => p.manifest.kind === 'generator',
  talks: (p) => !!p.manifest.renderer?.talkFrames || drawnMouth(p) || modelTalks(p),
  walks: (p) => !!p.manifest.body?.clips?.['locomotion.walk'],
};

// A drawn face talks when its mouth file has a picture for every shape of the set it names (SPEC.md §7.10).
function drawnMouth({ dir, manifest: { mouth } }) {
  if (mouth === undefined) return false;
  const problem = mouthProblem(mouth, readFileSync(join(dir, safe(mouth?.file))));
  if (problem) throw new Error(problem);
  return true;
}

// A model talks when all five VRM vowel shapes move something (VRM 1.0, or 0.x).
function modelTalks({ dir, manifest }) {
  const file = manifest.body?.model?.file;
  if (!file) return false;
  const b = readFileSync(join(dir, safe(file)));
  if (b.length < 20 || b.toString('latin1', 0, 4) !== 'glTF') throw new Error(`${file} is not a binary glTF file`);
  const x = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))).extensions ?? {};
  const one = x.VRMC_vrm?.expressions?.preset, zero = x.VRM?.blendShapeMaster?.blendShapeGroups;
  if (one) return ['aa', 'ih', 'ou', 'ee', 'oh'].every((k) => one[k]?.morphTargetBinds?.length);
  if (zero) return ['a', 'i', 'u', 'e', 'o'].every((k) => zero.some((g) => g.presetName === k && g.binds?.length));
  return false;
}

// The art licenses somebody has read, and whether each asks for credit. Add one here only after reading it.
const LICENSES = { 'CC0-1.0': { credit: false }, 'CC-BY-4.0': { credit: true } };

/** Fails when the history and the package's own license do not agree. A person has to look at those. */
function checkLicense(own, origin) {
  const stop = (why) => { throw new Error(`has a license a person must look at: ${why}`); };
  const known = (id, where) => (Object.hasOwn(LICENSES, id) ? LICENSES[id] : stop(`${where} has one this script does not know`));
  const { credit } = known(own, 'the package'), steps = origin?.steps ?? [], last = steps.at(-1)?.license;
  if (last && last !== own) stop('the last step of its origin says another one');
  for (const [i, s] of steps.entries()) if (s.license && known(s.license, `origin.steps[${i}]`).credit && !credit) stop(`origin.steps[${i}] asks for credit and the package does not`);
}

// ---------- Reading the packages ----------

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const first = (v) => [v].flat()[0];
// The relative-path rule of SPEC.md §7.1, as in schema/0.1/avatar.json.
const RELATIVE = /^(?!\/)(?!(?:.*\/)?\.\.?(?:\/|$))[^\s:\\%]+$/;
const safe = (p) => { if (typeof p !== 'string' || !RELATIVE.test(p)) throw new Error(`has an unsafe path: ${JSON.stringify(p)}`); return p; };
const isLink = (p) => !!lstatSync(p, { throwIfNoEntry: false })?.isSymbolicLink();

/** The entries of a folder. A link is refused, because it could lead out of the repository. */
function list(d, at = '') {
  return readdirSync(d, { withFileTypes: true }).filter((e) => at || !NOT_PACKAGES.has(e.name)).map((e) => {
    if (e.isSymbolicLink()) throw new Error(`has a link, which is not allowed: ${at}${e.name}`);
    return e;
  });
}
const folders = (d, at) => list(d, at).filter((e) => e.isDirectory() && !e.name.startsWith('.')).map((e) => e.name);
/** Every file in a package, by its path there. */
const filesIn = (d, at = '') => list(d, at || './').flatMap((e) => (e.isDirectory() ? filesIn(join(d, e.name), `${at}${e.name}/`) : [`${at}${e.name}`]));
const shownFiles = (files) => files.filter((f) => !f.split('/').some((part) => part.startsWith('.')));

/** The folder of a generator's current samples: the one `urls.index` names, such as samples/0.3.0/, if `integrity` lists its index. */
function samplesFolder(manifest) {
  const named = /\/(samples\/(?:[^/{}]+\/)*)\{hash\}\/index\.json$/.exec(manifest.urls?.index ?? '')?.[1];
  return named && Object.hasOwn(manifest.integrity ?? {}, `${named}index.json`) ? safe(named) : 'samples/';
}

/** Fails if the manifest gives no hash for a file. A sample's pictures have theirs in the sample's own index. */
function checkHashes(dir, manifest, files) {
  const has = new Set(Object.keys(manifest.integrity ?? {}));
  for (const f of files) if (has.has(f) && /^samples\/.+\/index\.json$/.test(f)) for (const g of Object.keys(readJson(join(dir, f)).files ?? {})) has.add(f.replace(/index\.json$/, '') + g);
  const missing = files.filter((f) => !has.has(f) && !NO_HASH.has(f));
  if (missing.length) throw new Error(`has no hash for ${missing.slice(0, 3).join(', ')}${missing.length > 3 ? ` and ${missing.length - 3} more` : ''}`);
}

/** Package folders at the top level, or one level down (blockbuddies/heavy-kakapo). */
export function findPackages(root) {
  const is = (slug) => !!lstatSync(join(root, slug, 'avatar.json'), { throwIfNoEntry: false }); // a link counts, so that it is refused later
  return folders(root).flatMap((d) => (is(d) ? [d] : folders(join(root, d), `${d}/`).map((e) => `${d}/${e}`).filter(is))).sort();
}

/** The pictures a card can show, by state, mood or event. A generator's come from its first sample. */
function pictures({ dir, manifest }) {
  const still = {}, loop = {};
  let base = '', seed;
  if (manifest.kind === 'generator') {
    const folder = samplesFolder(manifest), sample = readJson(join(dir, folder, 'index.json')).avatars[0];
    base = `${folder}${safe(sample.hash)}/`;
    seed = line(sample.name, 'the name of the first sample', 200);
    const { files } = readJson(join(dir, safe(sample.index)));
    const modes = Object.keys(files).filter((f) => f.endsWith('.svg')).map((f) => f.slice(0, -4));
    for (const m of modes) {
      still[m] = [`${m}-512.png`, `${m}-64.png`].find((f) => f in files) ?? `${m}.svg`;
      if (`${m}-512.webp` in files) loop[m] = `${m}-512.webp`;
    }
  } else {
    const { L0, L1 } = manifest.assets ?? {};
    const largest = Math.max(0, ...(L0?.sizes?.['image/png'] ?? []));
    for (const [m, v] of Object.entries(L0?.files ?? {})) {
      const f = safe(first(v)), sized = f.replace(/\.png$/, `-${largest}.png`);
      still[m] = existsSync(join(dir, sized)) ? sized : f;
    }
    for (const [m, v] of Object.entries(L1?.files ?? {})) loop[m] = first(v);
  }
  return { base, seed, still, loop };
}

export function entry(root, slug) {
  const dir = join(root, safe(slug)), files = shownFiles(filesIn(dir)), file = join(dir, 'avatar.json'), manifest = readJson(file), p = { dir, manifest };
  checkHashes(dir, manifest, files);
  const shown = pictures(p), modes = [...new Set([...Object.keys(shown.still), ...Object.keys(shown.loop)])];
  if (!shown.still.idle) throw new Error('has no idle picture');
  for (const f of [...Object.values(shown.still), ...Object.values(shown.loop)]) if (!existsSync(join(dir, shown.base, safe(f)))) throw new Error(`names a picture that is missing: ${shown.base}${f}`);
  for (const m of modes) word(m, 'the name of a state', /^[a-z0-9][a-z0-9.:-]*$/);
  const minPx = manifest.display?.minPx ?? 16;
  if (!Number.isInteger(minPx) || minPx < 8 || minPx > 512) throw new Error('display.minPx is not a whole number from 8 to 512');
  const known = new Set([...STATES, ...MOODS]);
  const { version, summary, tags, origin, renderer, license, color } = manifest;
  if (origin !== undefined) checkOrigin(origin);
  checkLicense(license.art, origin);
  return {
    id: word(manifest.id, 'id', /^[a-z][a-z0-9+.-]*:[!#-;=?-Z_a-z~]+$/i),
    slug,
    manifest: `${slug}/avatar.json`,
    integrity: `sha256-${createHash('sha256').update(readFileSync(file)).digest('base64')}`,
    name: line(manifest.name, 'name', 200),
    ...(version !== undefined && { version: line(version, 'version', 64) }),
    ...(summary !== undefined && { summary: line(summary, 'summary', 120) }),
    ...(manifest.description && { description: line(manifest.description, 'description', 2000) }),
    ...(tags !== undefined && { tags: tagList(tags) }),
    ...(origin && { author: authorLine(origin) }),
    format: format(p),
    capabilities: Object.keys(CAPABILITIES).filter((c) => CAPABILITIES[c](p)),
    levels: items(manifest.levels, 'levels', 4).map((l) => word(l, 'a level', /^L[0-3]$/)),
    ...(renderer?.type && { renderer: word(renderer.type, 'renderer.type', /^(module|[a-z][a-z0-9-]*\/[0-9]+)$/) }),
    states: STATES.filter((s) => modes.includes(s)),
    moods: MOODS.filter((s) => modes.includes(s)),
    events: modes.filter((s) => !known.has(s)),
    minPx,
    ...(color?.ground && { ground: hexColor(color.ground, 'color.ground') }),
    ...(color?.stage !== undefined && { stage: hexColor(color.stage, 'color.stage').toLowerCase() }),
    license: { art: license.art, code: line(license.code, 'license.code', 200) },
    bytes: files.reduce((n, f) => n + lstatSync(join(dir, f)).size, 0),
    preview: { base: `${slug}/${shown.base}`, ...(shown.seed && { seed: shown.seed }), still: shown.still, loop: shown.loop },
  };
}

export function build(root) {
  for (const f of [SETTINGS, FILE]) if (isLink(join(root, f))) throw new Error(`${f} is a link, which is not allowed`);
  const { name, title, owner, order = [] } = readJson(join(root, SETTINGS));
  const slugs = findPackages(root), problems = [];
  for (const s of order) if (!slugs.includes(s)) problems.push(`${SETTINGS}: "${s}" in "order" is not a package`);
  if (new Set(order).size !== order.length) problems.push(`${SETTINGS}: "order" names a package twice`);
  const packages = [], ids = new Map();
  for (const slug of [...new Set([...order.filter((s) => slugs.includes(s)), ...slugs])]) {
    try {
      const e = entry(root, slug);
      if (ids.has(e.id)) problems.push(`${slug}: has the same id as ${ids.get(e.id)}`);
      ids.set(e.id, slug);
      packages.push(e);
    } catch (e) { problems.push(`${slug}: ${e.message}`); }
  }
  if (problems.length) throw new Error(problems.join('\n'));
  // The typed order first, then the rest by name.
  const at = (p) => (order.includes(p.slug) ? order.indexOf(p.slug) : order.length);
  packages.sort((a, b) => at(a) - at(b) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return { avatarSpec: '0.1', name, title, owner, packages };
}

export const text = (catalog) => `${JSON.stringify(catalog, null, 2)}\n`;

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const at = process.argv.indexOf('--root');
  const root = at > 0 ? resolve(process.argv[at + 1]) : resolve(dirname(fileURLToPath(import.meta.url)), '../..');
  try {
    const catalog = build(root), now = text(catalog), file = join(root, FILE);
    const count = (f) => catalog.packages.filter(f).length;
    const summary = [`${catalog.packages.length} packages`, ...['2d', '3d'].map((f) => `${f} ${count((p) => p.format === f)}`), ...Object.keys(CAPABILITIES).map((c) => `${c} ${count((p) => p.capabilities.includes(c))}`)].join(', ');
    if (process.argv.includes('--check')) {
      if (!existsSync(file) || readFileSync(file, 'utf8') !== now) { console.error(`${FILE} is out of date. Run: node tools/catalog/catalog.mjs`); process.exit(1); }
      console.log(`${FILE} is up to date: ${summary}`);
    } else { writeFileSync(file, now); console.log(`Wrote ${FILE}: ${summary}`); }
  } catch (e) { console.error(e.message); process.exit(1); }
}
