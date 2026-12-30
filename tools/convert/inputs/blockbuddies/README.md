# Block Buddies instance packages

The script and notes behind `blockbuddies/`: examples of the published [Block Buddies](https://blockbuddies.io/), packaged for Avatar Spec 0.1.

## What is here

Three Avatar Spec `instance` packages, as examples of the 37 published Block Buddies: **Heavy Kakapo** (mono scheme, four-block layout), **Gritty Sphinx** (night scheme, one large block: a calm one) and **Trench Trawler** (poster scheme, two large blocks: a bright one). They were picked for range: three of the four colour schemes and three different layouts. One folder per buddy, named after the buddy. The other 34 are not carried here: `make.mjs --all` builds every published buddy the same way, from the same published tree (below).

Each package has:

- **L0**: one SVG still per core state and mood (`tile.svg` for idle, `tile-<mode>.svg` for the rest) and PNGs at 128, 256 and 512 px (`<still>-<size>.png`). `listening` has no pose of its own and falls back to idle.
- **L1**: one 3 s animated WebP loop per state and mood at 512 px (`tile-<mode>-512.webp`), 30 fps at most. Frame 0 is the 512 px still.
- `mouth.json`, the mouth pictures it talks with (`mouth`): the seven shapes the Block Buddies package draws, on the published pictures. The three examples have it; [`tools/mouth/mouth.mjs`](../../../mouth/mouth.mjs) adds it after the build.
- `TRADEMARKS.md`, the Block Buddies trademark note (`license.marks`).
- `avatar.json`, with an `integrity` entry for every file, and `checks.json`, the checks it passed.

The id is `urn:avatarspec:blockbuddies:<hash>`, where the hash is the buddy's seed hash: `sha256("blockbuddies/name/v1:" + normalize(name))`, the same name path the generator manifest declares. Every `files` value is one path, so a host never makes a seeded pick.

## Licence and provenance

The art is CC0 1.0. The names and marks are not licensed. [`LICENCES.md`](LICENCES.md) has the details and the source of every file.

## Where the files come from

Nothing is rendered here. Every picture file is copied from the immutable trees published at `blockbuddies.io/r/`, and checked against the sha256 that `/r/PUBLISHED.json` records for it:

| Files | Tree | Renderer |
|---|---|---|
| stills, all modes but speaking | `/r/1.8.1/` | bb-render 1.8.1 |
| speaking stills | `/r/1.10.0/` | bb-render 1.10.0 (replaced the 1.8.1 speaking stills) |
| loops | `/r/1.9.0/` | bb-render 1.9.0 animation export; speaking loops drawn by 1.10.0 |

## Rebuilding

```sh
node tools/convert/inputs/blockbuddies/make.mjs --from <published /r/ tree> --deps <folder with node_modules>   # the three examples, here
node tools/convert/inputs/blockbuddies/make.mjs --from <tree> --all --out <dir>              # all 37 published buddies, elsewhere
node tools/convert/inputs/blockbuddies/make.mjs --from <tree> --only core-sloth,lucid-volt   # chosen buddies, by folder name
```

`--from` (or `BLOCKBUDDIES_PUBLISHED`) is a local copy of the published `/r/` tree, `PUBLISHED.json` at its root. The script needs `sharp` and `ajv` (the converter's pinned versions). Outside a checkout of the specification, add `--spec <dir>` with one. The same tree gives byte-identical packages. A build exits non-zero if any check fails.

## What the script checks

| Check | Rule |
|---|---|
| source | every copied file matches its sha256 in `PUBLISHED.json` (the build stops otherwise) |
| `svg-output` | §7.4: no script, event handler, external reference, `<foreignObject>` or SMIL in any SVG still |
| `l1-loops` | every loop is 512 px, loops forever, runs ≤ 5 s at ≤ 30 fps, and its frame 0 matches the 512 px still (mean difference ≤ 2 levels; a few loops use a lossy WebP rung) |
| `budget` | §8.4: 512 px still ≤ 100 KB, SVG ≤ 128 KB, L0 set ≤ 512 KB, loop ≤ 512 KiB, L1 set ≤ 2 MB |
| `schema`, `paths`, `integrity` | `avatar.json` validates against `schema/0.1/avatar.json`; every path is relative, safe (§7.1) and exists; integrity covers every file and matches |

This repository's CI also runs the specification's conformance suite over these packages.
