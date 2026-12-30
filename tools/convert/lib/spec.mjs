// Where the build tools find the Avatar Spec files they read (schema/, registry/, demo/sprite/): a checkout of
// the specification repository. This repository is mounted in it at packages/, so by default that is the folder
// above this repository's root; --spec <dir> or AVATARSPEC_SPEC names another checkout, and then only that one will do.
//
// Licence: Apache-2.0.
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** This repository's root, where every package folder lives. */
export const PACKAGES_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

/** The spec checkout: removes `--spec <dir>` from argv when present. Exits with a usage line when none is found. */
export function specRoot(argv) {
  const i = argv.indexOf('--spec');
  const root = i >= 0 ? argv.splice(i, 2)[1] : process.env.AVATARSPEC_SPEC || join(PACKAGES_ROOT, '..');
  if (!root || !existsSync(join(root, 'schema', '0.1', 'avatar.json'))) {
    console.error(`no Avatar Spec checkout found (needs schema/0.1/avatar.json); tried: ${root || 'nothing, because --spec names no folder'}\npass --spec <dir> or set AVATARSPEC_SPEC`);
    process.exit(2);
  }
  return resolve(root);
}
