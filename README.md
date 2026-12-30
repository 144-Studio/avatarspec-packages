# Avatar Spec sample packages

The sample avatar packages of the [Avatar Spec](https://avatarspec.org), and the tools that build them. The specification repository mounts this repository at `packages/`, pinned by commit, and serves every package from there.

**Making an avatar?** Read [Make an avatar](https://avatarspec.org/docs/authors/). You don't need this repository for that. **Changing a sample or a tool here?** Read [`AGENTS.md`](AGENTS.md).

## What is here

- One folder per package, each with its `avatar.json` at the root and a `checks.json` reporting the checks it passed when it was built:
  - every CC0 DiceBear face style, given the eight core states, three moods and two events, as `dicebear-definition/3` generator packages (`<style>-states/`);
  - `minimal-l0/`, the smallest complete package;
  - `toon-adventurer/`, an embodied 2D (L2) sprite;
  - `blockbuddies/`, three published Block Buddies as instance packages, one folder each;
  - `polybot-l3/` and `understudy/`, two rigged 3D (L3) robots. They have no `checks.json`; the specification's conformance run checks them.
- [`PACKAGES.md`](PACKAGES.md): what each package is, what the builds check, and how to rebuild them.
- [`avatar-catalog.json`](avatar-catalog.json): a list of every package, for programs to read. It is experimental and may change. It is generated, so do not edit it.
- [`LICENCES.md`](LICENCES.md): the art licence of every package, with its evidence.
- [`tools/convert/`](tools/convert/): the converter that turns a DiceBear style and a state table into a generator package.
- [`tools/catalog/`](tools/catalog/): the script that writes the list. Its order, title and owner are in `settings.json` there. It stops when a text or a licence breaks the rules. In the list, `author` is a short line for people to read; a program that needs to know who made what reads `origin` in the package's `avatar.json`.
- [`tools/mouth/`](tools/mouth/): adds the mouth pictures a drawn package talks with.
- [`tools/origin/`](tools/origin/): where each package's art came from, and the text rules.
- [`tools/sprite/`](tools/sprite/): the build of the sprite package.
- [`tools/vrm/`](tools/vrm/): the clip exporter and the still and loop renderer of the 3D packages.

## Licences

Code, manifests and data are under the Apache License 2.0 ([`LICENSE`](LICENSE)). The one font, used only to build pictures, is under the SIL Open Font License 1.1 ([`tools/convert/fonts/`](tools/convert/fonts/)). Every art asset is CC0 1.0 ([`LICENSES/CC0-1.0.txt`](LICENSES/CC0-1.0.txt)), each package's provenance is listed in [`LICENCES.md`](LICENCES.md), and the original artists stay credited in each style definition's `meta`.

## Rebuilding

The tools need Node.js 20 or later and read the specification's schema from the checkout this repository is mounted in; run standalone, pass `--spec <dir>` with a checkout of the specification.

```sh
cd tools/convert
npm ci --ignore-scripts
node convert.mjs --all            # rebuild every converter package and run every check
```

After any change to a package, write the list again from the root of this repository. CI fails if it is out of date.

```sh
node tools/catalog/catalog.mjs
```

Builds are deterministic: the same inputs give byte-identical packages. See [`PACKAGES.md`](PACKAGES.md) for the details.
