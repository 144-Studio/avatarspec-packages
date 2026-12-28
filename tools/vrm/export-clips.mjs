#!/usr/bin/env node
// Writes the clips of a 3D package as VRM Animation files (.vrma: glTF 2.0 with VRMC_vrm_animation 1.0),
// one per clip, from the source data that characters.mjs names, and updates `budget.L3.bytes` in avatar.json. A clip
// carries bone rotations, the body's lift as hips movement, the blink and the mouth. A face that a state or mood
// holds is in the manifest's body.expressions, and dimmed lights are the host's, so neither is in a file.
//
//   node packages/tools/vrm/export-clips.mjs [--package <folder name>]        default: polybot-l3
//
// Then run render-fallbacks.mjs beside it, which renews `integrity`.
//
// Same input, same bytes. Licence: Apache-2.0.
import { readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Euler, Quaternion } from 'three';
import { VOWELS, motionAt, poseOf } from '../../../demo/3d/clips.js';
import { ROOT, characterOf } from './characters.mjs';

const argv = process.argv.slice(2);
if (argv.length && (argv.length !== 2 || argv[0] !== '--package')) { console.error('usage: export-clips.mjs [--package <folder name>]'); process.exit(2); }
const { folder: PACKAGE, clips: SOURCE } = characterOf(argv[1]);
const FPS = 30;
const data = JSON.parse(readFileSync(join(ROOT, SOURCE), 'utf8'));
const manifest = JSON.parse(readFileSync(join(PACKAGE, 'avatar.json'), 'utf8'));

// ---------- the skeleton ----------
// The model's humanoid bones at rest. Its nodes have no rotation or scale, so a bone's offset is its translation;
// a VRM 0.x body faces -z and a VRM Animation body +z, so x and z are negated. A VRM 1.0 body faces +z already.
const glb = readFileSync(join(PACKAGE, manifest.body.model.file));
const model = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8'));
if (model.nodes.some((n) => n.scale?.some((v) => Math.abs(v - 1) > 1e-4) || (n.rotation && Math.abs(n.rotation[3]) < 0.9999))) throw new Error('the rest pose has rotations or scales; this exporter does not handle them');
const parentOf = new Map(model.nodes.flatMap((n, i) => (n.children || []).map((c) => [c, i])));
const vrm1 = model.extensions.VRMC_vrm, facing = vrm1 ? 1 : -1;
const named = vrm1 ? Object.entries(vrm1.humanoid.humanBones).map(([bone, { node }]) => ({ bone, node })) : model.extensions.VRM.humanoid.humanBones;
const bones = named.filter((b) => !/Thumb|Index|Middle|Ring|Little/.test(b.bone));
const boneAt = new Map(bones.map((b) => [b.node, b.bone]));
const skeleton = bones.map(({ bone, node }) => {
  const offset = [0, 0, 0];
  let at = node;
  do {
    (model.nodes[at].translation || []).forEach((v, i) => { offset[i] += v; });
    at = parentOf.get(at);
  } while (at !== undefined && !boneAt.has(at));
  return { bone, parent: at === undefined ? null : boneAt.get(at), offset: [facing * offset[0] || 0, offset[1], facing * offset[2] || 0] };
});
const hips = skeleton.find((b) => b.bone === 'hips');
const extents = model.meshes.flatMap((m) => m.primitives.map((p) => model.accessors[p.attributes.POSITION]));
const height = Math.max(...extents.map((a) => a.max[1])) - Math.min(...extents.map((a) => a.min[1]));

// ---------- one clip ----------
/** The tracks of a clip: [target, path, times, values, interpolation], a target being a bone or an expression. */
function tracksOf(clip) {
  const count = Math.round(clip.seconds * FPS);
  const times = Array.from({ length: count + 1 }, (_, i) => (clip.seconds * i) / count);
  // The end of a loop is its start; motionAt() wraps there by itself.
  const motion = times.map((t) => motionAt(clip, t));
  const pose = poseOf(data, clip);
  const tracks = [];
  for (const { bone } of skeleton) {
    const base = pose[bone];
    const moves = motion.some((m) => m.bones[bone]);
    if (!base && !moves) continue;
    const q = new Quaternion(), e = new Euler();
    const at = (m) => {
      const [x, y, z] = [0, 1, 2].map((i) => (base?.[i] ?? 0) + (m.bones[bone]?.[i] ?? 0));
      return q.setFromEuler(e.set(x, y, z)).toArray();
    };
    // A held bone needs its first and last key only.
    const used = moves ? motion.map((m, i) => [times[i], m]) : [[0, motion[0]], [clip.seconds, motion[0]]];
    tracks.push([bone, 'rotation', used.map(([t]) => t), used.flatMap(([, m]) => at(m)), 'LINEAR']);
  }
  if (clip.lift) tracks.push(['hips', 'translation', times, motion.flatMap((m) => [hips.offset[0], hips.offset[1] + m.lift * height, hips.offset[2]]), 'LINEAR']);
  if (clip.blink) {
    const keys = [[0, 0], ...clip.blink.flatMap((t) => [[t, 0], [t + 0.08, 1], [t + 0.16, 0]]), [clip.seconds, 0]];
    tracks.push(['blink', 'weight', keys.map(([t]) => t), keys.flatMap(([, w]) => [w, 0, 0]), 'LINEAR']);
  }
  if (clip.mouth) {
    const { steps, weight } = clip.mouth;
    const at = [...steps.map((_, i) => (clip.seconds * i) / steps.length), clip.seconds];
    for (const v of VOWELS) tracks.push([v, 'weight', at, [...steps, steps[0]].flatMap((s) => [s === v ? weight : 0, 0, 0]), 'STEP']);
  }
  return tracks;
}

// ---------- the file ----------
function vrma(name, clip) {
  const tracks = tracksOf(clip);
  const faces = [...new Set(tracks.filter((t) => t[1] === 'weight').map((t) => t[0]))];
  const nodes = [
    ...skeleton.map((b) => {
      const children = skeleton.flatMap((c, i) => (c.parent === b.bone ? [i] : []));
      return { name: b.bone, translation: b.offset, ...(children.length && { children }) };
    }),
    ...faces.map((f) => ({ name: f })),
  ];
  const nodeOf = (target) => nodes.findIndex((n) => n.name === target);
  const chunks = [], bufferViews = [], accessors = [], channels = [], samplers = [];
  let size = 0;
  const add = (values, type, range) => {
    const bytes = Buffer.from(new Float32Array(values).buffer);
    bufferViews.push({ buffer: 0, byteOffset: size, byteLength: bytes.length });
    accessors.push({ bufferView: bufferViews.length - 1, componentType: 5126, count: values.length / { SCALAR: 1, VEC3: 3, VEC4: 4 }[type], type, ...(range && { min: [Math.fround(values[0])], max: [Math.fround(values.at(-1))] }) });
    chunks.push(bytes);
    size += bytes.length;
    return accessors.length - 1;
  };
  const shared = new Map(); // tracks with the same key times share one accessor
  for (const [target, path, times, values, interpolation] of tracks) {
    const key = times.join();
    if (!shared.has(key)) shared.set(key, add(times, 'SCALAR', true));
    samplers.push({ input: shared.get(key), output: add(values, path === 'rotation' ? 'VEC4' : 'VEC3'), interpolation });
    channels.push({ sampler: samplers.length - 1, target: { node: nodeOf(target), path: path === 'rotation' ? 'rotation' : 'translation' } });
  }
  const json = {
    asset: { version: '2.0', generator: 'avatarspec tools/vrm/export-clips.mjs', copyright: 'CC0 1.0' },
    extensionsUsed: ['VRMC_vrm_animation'],
    extensions: {
      VRMC_vrm_animation: {
        specVersion: '1.0',
        humanoid: { humanBones: Object.fromEntries(skeleton.map((b) => [b.bone, { node: nodeOf(b.bone) }])) },
        ...(faces.length && { expressions: { preset: Object.fromEntries(faces.map((f) => [f, { node: nodeOf(f) }])) } }),
      },
    },
    scene: 0,
    scenes: [{ nodes: nodes.flatMap((n, i) => (n.name === 'hips' || faces.includes(n.name) ? [i] : [])) }],
    nodes, animations: [{ name, channels, samplers }], accessors, bufferViews, buffers: [{ byteLength: size }],
  };
  const pad = (b, fill) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, fill)]);
  const chunk = (type, b) => { const h = Buffer.alloc(8); h.writeUInt32LE(b.length, 0); h.write(type, 4, 'latin1'); return Buffer.concat([h, b]); };
  const body = Buffer.concat([chunk('JSON', pad(Buffer.from(JSON.stringify(json)), 0x20)), chunk('BIN\0', Buffer.concat(chunks))]);
  const head = Buffer.alloc(12);
  head.write('glTF', 0, 'latin1');
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(12 + body.length, 8);
  return Buffer.concat([head, body]);
}

const files = [...new Set(Object.values(manifest.body.clips).flat())];
for (const f of readdirSync(PACKAGE)) if (f.endsWith('.vrma') && !files.includes(f)) rmSync(join(PACKAGE, f)); // a clip since renamed
for (const f of files) {
  const name = f.replace(/\.vrma$/, '');
  if (name === f || !Object.hasOwn(data.clips, name)) throw new Error(`body.clips names ${f}, which is no clip of ${SOURCE}`);
  const bytes = vrma(name, data.clips[name]);
  writeFileSync(join(PACKAGE, f), bytes);
  console.log(`${f.padEnd(18)}${(bytes.length / 1000).toFixed(1).padStart(6)} KB`);
}
// What an L3 host downloads: the model and its clips.
manifest.budget.L3.bytes = [manifest.body.model.file, ...files].reduce((n, f) => n + statSync(join(PACKAGE, f)).size, 0);
writeFileSync(join(PACKAGE, 'avatar.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`model and clips   ${(manifest.budget.L3.bytes / 1000).toFixed(1).padStart(6)} KB`);
