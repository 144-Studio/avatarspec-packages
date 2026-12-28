// The 3D packages these tools can build, by folder name, and what differs between them.
//
//   files    how the names of the drawn pictures start
//   clips    the source of the clips, from the root of the specification repository
//   framing  what every picture shows: its size and the height of its middle, as fractions of the model's height
//
// Licence: Apache-2.0.
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// The specification repository, which mounts this one at packages/ and holds demo/3d/.
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

const CHARACTERS = {
  // Head to shin. Whole-body framing leaves the face too small to read at 64 px; this keeps the raised hand of
  // needs-you and both hands of working in view.
  'polybot-l3': { files: 'polybot', clips: 'demo/3d/clips.json', framing: { size: 0.9, y: 0.645 } },
  understudy: { files: 'understudy', clips: 'packages/tools/vrm/clips/understudy.json', framing: { size: 0.86, y: 0.645 } },
};

/** What to build, from the value of --package. No value means Polybot. */
export function characterOf(name = 'polybot-l3') {
  if (!Object.hasOwn(CHARACTERS, name)) throw new Error(`--package takes one of: ${Object.keys(CHARACTERS).join(', ')}`);
  return { ...CHARACTERS[name], name, folder: join(ROOT, 'packages', name) };
}
