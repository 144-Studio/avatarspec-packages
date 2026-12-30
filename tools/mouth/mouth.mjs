// mouth.mjs [--spec <dir>] [<package> …]: gives a drawn package the mouth pictures it talks with (SPEC.md §7.10, `mouth`).
// It copies the face file the specification repository keeps for the voice player to <package>/mouth.json, names it in
// avatar.json with its hash, and brings checks.json up to date. No picture changes. Run it after a package is built again,
// then run tools/catalog/catalog.mjs. With no package named it does all of PACKAGES. No dependencies. Experimental.
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PACKAGES_ROOT, specRoot } from '../convert/lib/spec.mjs';

export const FILE = 'mouth.json';
export const PACKAGES = ['minimal-l0', 'toon-adventurer', 'blockbuddies/gritty-sphinx', 'blockbuddies/heavy-kakapo', 'blockbuddies/trench-trawler'];
const MAX = 128_000; // bytes, SPEC.md §7.10
/** The shapes of each mouth set: VOICE.md §6.1, and the Block Buddies' own seven, which the reference voice player knows. */
export const SETS = {
  'open-close': ['closed', 'open'],
  'shapes-6': ['closed', 'teeth', 'open', 'wide', 'round', 'pucker'],
  'shapes-7': ['closed', 'bite', 'teeth', 'open', 'wide', 'round', 'pucker'],
  'blockbuddies-7': ['rest', 'mbp', 'fv', 'small', 'aa', 'ee', 'oo'],
};

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const drawn = (v) => [v].flat().length > 0 && [v].flat().every((s) => typeof s === 'string' && s.trim());

/** Why this mouth cannot talk, or null when it can: a set we know, and a different picture for every shape in it. */
export function mouthProblem(mouth, bytes) {
  if (!isObj(mouth) || !Object.hasOwn(SETS, mouth.set)) return 'mouth.set is not a mouth set this script knows';
  if (bytes.length > MAX) return 'its mouth file is over 128 KB';
  let face;
  try { face = JSON.parse(bytes.toString('utf8')); } catch { return 'its mouth file is not JSON'; }
  if (!isObj(face) || !isObj(face.mouths)) return 'its mouth file holds no mouths';
  if (face.set !== mouth.set) return 'its mouth file is drawn for another set';
  const shapes = SETS[mouth.set];
  if (!shapes.every((s) => Object.hasOwn(face.mouths, s) && drawn(face.mouths[s]))) return 'its mouth file does not draw every shape of its set';
  if (new Set(shapes.map((s) => JSON.stringify(face.mouths[s]))).size !== shapes.length) return 'its mouth file draws two shapes the same';
  return null;
}

/** True when the face at rest is the package's own idle picture. */
export function restIsIdle(dir, manifest, face) {
  const idle = [manifest.assets.L0.files.idle].flat()[0], bytes = readFileSync(join(dir, idle));
  if (idle.endsWith('.svg')) return face.rest === bytes.toString('utf8').trim().replace(/<\?xml[^>]*>\s*/, '');
  return face.rest.includes(`href="data:image/png;base64,${bytes.toString('base64')}"`);
}

const json = (v) => `${JSON.stringify(v, null, 2)}\n`;
const filesIn = (d, at = '') => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesIn(join(d, e.name), `${at}${e.name}/`) : [`${at}${e.name}`]));

/** The manifest with `mouth` before `license`, and the file's hash in its place. */
function declare({ mouth: _, ...manifest }, set, bytes) {
  const integrity = { ...manifest.integrity, [FILE]: `sha256-${createHash('sha256').update(bytes).digest('base64')}` };
  const members = Object.entries(manifest), at = members.findIndex(([k]) => k === 'license');
  members.splice(at, 0, ['mouth', { set, file: FILE }]);
  return { ...Object.fromEntries(members), integrity: Object.fromEntries(Object.entries(integrity).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) };
}

export function addMouth(root, slug, bytes) {
  const dir = join(root, slug), file = join(dir, 'avatar.json'), before = JSON.parse(readFileSync(file, 'utf8')), face = JSON.parse(bytes.toString('utf8'));
  const why = mouthProblem({ set: face.set }, bytes) ?? (restIsIdle(dir, before, face) ? null : 'its mouth file is not drawn on its idle picture');
  if (why) throw new Error(`${slug}: ${why}`);
  const manifest = declare(before, face.set, bytes);
  writeFileSync(join(dir, FILE), bytes);
  writeFileSync(file, json(manifest));
  // The counts and sizes in the build's report, and a line of its own.
  const report = JSON.parse(readFileSync(join(dir, 'checks.json'), 'utf8')), all = filesIn(dir).filter((f) => f !== 'checks.json');
  const total = all.reduce((n, f) => n + lstatSync(join(dir, f)).size, 0), hashes = Object.keys(manifest.integrity).length;
  const now = {
    integrity: (d) => d.replace(/^\d+/, hashes), json: (d) => d.replace(/\d+/, all.filter((f) => f.endsWith('.json')).length),
    size: () => `${all.length + 1} files, ${(total / 1e6).toFixed(2)} MB`, 'l2-budget': (d) => d.replace(/^package \d+ B/, `package ${total} B`),
  };
  report.checks = report.checks.filter((c) => c.id !== 'mouth').map((c) => (now[c.id] ? { ...c, detail: now[c.id](c.detail) } : c));
  report.checks.push({ id: 'mouth', status: 'pass', detail: `${FILE} draws all ${SETS[face.set].length} shapes of ${face.set}, on the idle picture; ${(bytes.length / 1000).toFixed(1)} KB (≤ 128 KB)` });
  writeFileSync(join(dir, 'checks.json'), json(report));
  return `${slug}: ${face.set}, ${bytes.length} bytes`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), spec = specRoot(args), unknown = args.filter((a) => !PACKAGES.includes(a));
  if (unknown.length) { console.error(`not a package this script gives a mouth: ${unknown.join(', ')}`); process.exit(2); }
  try {
    for (const slug of args.length ? args : PACKAGES) console.log(addMouth(PACKAGES_ROOT, slug, readFileSync(join(spec, 'demo/voice/faces', `${basename(slug)}.json`))));
  } catch (e) { console.error(e.message); process.exit(1); }
}
