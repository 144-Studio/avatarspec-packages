#!/usr/bin/env node
// The promise of `"immutable": true` in a package's urls: a sample file that has been published never changes at its
// address. It may leave the package only if the site keeps serving it, from the same bytes in the specification
// repository's site/frozen/packages/. Redrawn samples go in a new folder, such as samples/0.3.0/. A package keeps the
// promise for as long as it holds a sample published under it.
//
//   node tools/catalog/published.mjs <commit>     compare HEAD with an earlier commit of this repository
//   option: --spec <dir>   the specification checkout (default: the folder this repository is mounted in)
//
// Licence: Apache-2.0.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PACKAGES_ROOT, specRoot } from '../convert/lib/spec.mjs';

/**
 * What breaks the promise. `before` and `after` are each { files, promised }: files maps a path to the git id of its
 * bytes, and promised lists the packages whose addresses are marked immutable. `frozen` maps a path to a git id too.
 */
export function brokenPromises(before, after, frozen) {
  const sample = ({ promised }, path) => promised.some((slug) => path.startsWith(`${slug}/samples/`)), out = [];
  for (const [path, id] of before.files) {
    if (!sample(before, path) || after.files.get(path) === id) continue;
    if (after.files.has(path)) out.push(`${path} changed. Published samples keep their bytes: put the new ones in a new folder`);
    else if (!frozen.has(path)) out.push(`${path} is gone, and the site has no frozen copy of it`);
    else if (frozen.get(path) !== id) out.push(`${path} is gone, and the site's frozen copy of it is not the same`);
  }
  for (const slug of before.promised) {
    if (!after.promised.includes(slug) && [...before.files.keys()].some((path) => path.startsWith(`${slug}/samples/`) && after.files.has(path))) out.push(`${slug}/avatar.json no longer says "immutable": true, but the package still holds samples published with that promise`);
  }
  // An address that only the frozen copy still serves may not be used again for something else.
  for (const [path, id] of after.files) if (!before.files.has(path) && frozen.has(path) && frozen.get(path) !== id) out.push(`${path} is new, but the site already serves another file at that address`);
  return out;
}

const git = (...args) => execFileSync('git', ['-C', PACKAGES_ROOT, ...args], { encoding: 'utf8', maxBuffer: 2 ** 28 });

/** Every file of a commit with its id, and the packages that promise fixed addresses. */
function published(commit) {
  const files = new Map(git('ls-tree', '-r', '-z', commit).split('\0').filter(Boolean).map((l) => { const [, id, path] = /^\d+ \w+ (\w+)\t([^]*)$/.exec(l); return [path, id]; }));
  const manifests = [...files.keys()].filter((f) => /^(?!tools\/).+\/avatar\.json$/.test(f));
  return { files, promised: manifests.filter((f) => JSON.parse(git('show', `${commit}:${f}`)).urls?.immutable === true).map((f) => f.slice(0, -'/avatar.json'.length)) };
}

/** The files the site keeps serving, by their path in this repository, with the id git would give their bytes. */
function frozenFiles(root, at = '') {
  if (!lstatSync(join(root, at), { throwIfNoEntry: false })?.isDirectory()) return [];
  return readdirSync(join(root, at), { withFileTypes: true }).flatMap((e) => {
    const path = at ? `${at}/${e.name}` : e.name;
    if (e.isDirectory()) return frozenFiles(root, path);
    if (!e.isFile()) return [];
    const bytes = readFileSync(join(root, path));
    return [[path, createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex')]];
  });
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), spec = specRoot(args), [commit] = args;
  if (args.length !== 1 || !/^[\w^~/.]+$/.test(commit)) { console.error('usage: node tools/catalog/published.mjs <commit> [--spec <dir>]'); process.exit(2); }
  const before = published(commit), problems = brokenPromises(before, published('HEAD'), new Map(frozenFiles(join(spec, 'site', 'frozen', 'packages'))));
  if (problems.length) {
    console.error(`${problems.length} published sample file(s) break the promise of their address:\n  ${problems.slice(0, 20).join('\n  ')}${problems.length > 20 ? `\n  and ${problems.length - 20} more` : ''}`);
    process.exit(1);
  }
  console.log(`published samples: ${[...before.files.keys()].filter((f) => before.promised.some((s) => f.startsWith(`${s}/samples/`))).length} files in ${before.promised.length} packages keep their addresses`);
}
