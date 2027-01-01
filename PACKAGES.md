# Sample packages

Avatar Spec 0.1 sample packages: every CC0 DiceBear face style with states and a minimal instance, built by the converter in [`tools/convert/`](tools/convert/), an L2 sprite built by [`tools/sprite/`](tools/sprite/), two L3 robots whose clips and images come from [`tools/vrm/`](tools/vrm/), and nineteen characters drawn for Avatar Spec. Each is checked against the specification's conformance rules on every build. Code and manifests are Apache-2.0; the art is CC0 1.0 ([`LICENCES.md`](LICENCES.md)).

| Package | Kind | Levels | Sizes | What it shows |
|---|---|---|---|---|
| [`moods-states/`](moods-states/) | generator, `dicebear-definition/3` | L0, L1 | every size | DiceBear's Moods style with the eight core states and three moods |
| [`lorelei-states/`](lorelei-states/) | generator, `dicebear-definition/3` | L0, L1 | 48 px and up (`display.minPx`) | DiceBear's Lorelei style, the same way |
| [`open-peeps-states/`](open-peeps-states/) | generator, `dicebear-definition/3` | L0, L1 | 48 px and up (`display.minPx`) | DiceBear's Open Peeps style, the same way |
| [`bears-states/`](bears-states/) | generator, `dicebear-definition/3` | L0, L1 | 48 px and up (`display.minPx`) | DiceBear's Bears style |
| [`clay-states/`](clay-states/) | generator, `dicebear-definition/3` | L0, L1 | 48 px and up (`display.minPx`) | DiceBear's Clay style. States pin only the mouth and the mark: eye count is identity. |
| [`critters-states/`](critters-states/) | generator, `dicebear-definition/3` | L0, L1 | every size | DiceBear's Critters style. States pin only the mouth and the mark: eye count is identity. |
| [`cutouts-states/`](cutouts-states/) | generator, `dicebear-definition/3` | L0, L1 | 48 px and up (`display.minPx`) | DiceBear's Cutouts style |
| [`dogs-states/`](dogs-states/) | generator, `dicebear-definition/3` | L0, L1 | every size | DiceBear's Dogs style |
| [`initial-face-states/`](initial-face-states/) | generator, `dicebear-definition/3` | L0, L1 | 48 px and up (`display.minPx`) | DiceBear's Initial Face style. States pin only the eyes and the mark: the mouth is the initial, so there is no talk loop. |
| [`jonna-states/`](jonna-states/) | generator, `dicebear-definition/3` | L0, L1 | 48 px and up (`display.minPx`) | DiceBear's Jonna style |
| [`jonna-kids-states/`](jonna-kids-states/) | generator, `dicebear-definition/3` | L0, L1 | 48 px and up (`display.minPx`) | DiceBear's Jonna Kids style |
| [`line-face-states/`](line-face-states/) | generator, `dicebear-definition/3` | L0, L1 | every size | DiceBear's Line Face style |
| [`lorelei-neutral-states/`](lorelei-neutral-states/) | generator, `dicebear-definition/3` | L0, L1 | every size | DiceBear's Lorelei Neutral style |
| [`notionists-states/`](notionists-states/) | generator, `dicebear-definition/3` | L0, L1 | 48 px and up (`display.minPx`) | DiceBear's Notionists style |
| [`notionists-neutral-states/`](notionists-neutral-states/) | generator, `dicebear-definition/3` | L0, L1 | every size | DiceBear's Notionists Neutral style |
| [`pixel-art-states/`](pixel-art-states/) | generator, `dicebear-definition/3` | L0, L1 | every size | DiceBear's Pixel Art style |
| [`pixel-art-neutral-states/`](pixel-art-neutral-states/) | generator, `dicebear-definition/3` | L0, L1 | every size | DiceBear's Pixel Art Neutral style |
| [`pixelbot-states/`](pixelbot-states/) | generator, `dicebear-definition/3` | L0, L1 | every size | DiceBear's Pixelbot style |
| [`shape-face-states/`](shape-face-states/) | generator, `dicebear-definition/3` | L0, L1 | 48 px and up (`display.minPx`) | DiceBear's Shape Face style |
| [`sprouts-states/`](sprouts-states/) | generator, `dicebear-definition/3` | L0, L1 | every size | DiceBear's Sprouts style |
| [`thumbs-states/`](thumbs-states/) | generator, `dicebear-definition/3` | L0, L1 | 48 px and up (`display.minPx`) | DiceBear's Thumbs style |
| [`voxel-art-states/`](voxel-art-states/) | generator, `dicebear-definition/3` | L0, L1 | 48 px and up (`display.minPx`) | DiceBear's Voxel Art style |
| [`voxel-bot-states/`](voxel-bot-states/) | generator, `dicebear-definition/3` | L0, L1 | 48 px and up (`display.minPx`) | DiceBear's Voxel Bot style. States pin only the mouth and the mark: eye shape is identity. |
| [`cats-states/`](cats-states/) | generator, `dicebear-definition/3` | L0, L1 | every size | DiceBear's Cats style |
| [`marbles-states/`](marbles-states/) | generator, `dicebear-definition/3` | L0, L1 | every size | DiceBear's Marbles style. L0 stills ship as SVG and 64 px PNG: the SVG is the vector, and 512 px PNGs of its gradients would exceed the L0 budget. |
| [`minimal-l0/`](minimal-l0/) | instance | L0 | every size | The smallest complete package: a hand-drawn disc face |
| [`toon-adventurer/`](toon-adventurer/) | instance | L0, L1, L2 | 48 px and up (`display.minPx`) | An embodied 2D sprite: Kenney's Toon Characters adventurer with a TexturePacker atlas, walking, the eight core states as body clips, and a greet |
| [`polybot-l3/`](polybot-l3/) | instance | L0, L1, L3 | 64 px and up (`display.minPx`) | A rigged 3D robot (VRM 0.x), with stills and loops rendered from the model |
| [`understudy/`](understudy/) | instance | L0, L1, L3 | 64 px and up (`display.minPx`) | A rigged 3D robot (VRM 1.0) whose face shows emotions and all 15 mouth shapes, with stills and loops rendered from the model |
| [`blockbuddies/`](blockbuddies/) | instance, one folder per buddy | L0, L1 | every size | Three published Block Buddies (Heavy Kakapo, Gritty Sphinx, Trench Trawler), stills and loops |
| [`quince/`](quince/) | instance | L0, L1, L2 | 24 px and up (`display.minPx`) | A small purple fruit bat in a golden ruff, who delivers parcels. |
| [`clover/`](clover/) | instance | L0, L1, L2 | 24 px and up (`display.minPx`) | A green pixel teapot with a pink lid and two small feet. |
| [`purl/`](purl/) | instance | L0, L1, L2 | 24 px and up (`display.minPx`) | A knitted cactus in a plum pot that does its own knitting. |
| [`heft/`](heft/) | instance | L0, L1, L2 | 24 px and up (`display.minPx`) | A shiny chrome kettlebell that rocks from side to side to walk. |
| [`thatch/`](thatch/) | instance | L0, L1 | 24 px and up (`display.minPx`) | A shaggy green hill creature with horns, floppy ears and a fringe. |
| [`perry/`](perry/) | instance | L0, L1, L2 | 24 px and up (`display.minPx`) | A pear with a leaf on top, big eyebrows and small orange shoes. |
| [`crackle/`](crackle/) | instance | L0, L1, L2 | 24 px and up (`display.minPx`) | A small pixel radio with a screen for a face, a bendy aerial and blue boots. |
| [`nibble/`](nibble/) | instance | L0, L1, L2 | 24 px and up (`display.minPx`) | A slice of watermelon with a bite out of one corner, seeds for eyes and yellow shoes. |
| [`skip/`](skip/) | instance | L0, L1, L2 | 24 px and up (`display.minPx`) | A round pebble with a purple hoop that turns into whatever it needs. |
| [`drift/`](drift/) | instance | L0, L1, L2 | 24 px and up (`display.minPx`) | A small blue jellyfish that says it with its arms. |
| [`bap/`](bap/) | instance | L0, L1, L2 | 24 px and up (`display.minPx`) | A soft clay bread roll that hops about. |
| [`twill/`](twill/) | instance | L0, L1, L2 | 24 px and up (`display.minPx`) | A pink glass bobbin that walks from one rim to the other. |
| [`tuft/`](tuft/) | instance | L0, L1, L2 | 24 px and up (`display.minPx`) | A furry green acorn that bounces along. |
| [`glim/`](glim/) | instance | L0, L1 | 24 px and up (`display.minPx`) | A dark glass ball whose light takes a different shape in every state. |
| [`cubby/`](cubby/) | instance | L0, L1, L2 | 24 px and up (`display.minPx`) | A robot made of boxes, with a screen for a face and a tail that swings. |
| [`postie/`](postie/) | instance | L0, L1, L2 | 24 px and up (`display.minPx`) | A tortoise with a yellow scarf and a skateboard. |
| [`neep/`](neep/) | instance | L0, L1, L2 | 24 px and up (`display.minPx`) | A turnip with leaves for hair. The leaves show how it feels. |
| [`dollop/`](dollop/) | instance | L0, L1, L2 | 32 px and up (`display.minPx`) | A glossy teal blob with two lobes on top, moved by springs. It hops. |
| [`muffle/`](muffle/) | instance | L0, L1 | 32 px and up (`display.minPx`) | A furry rose mitten with a thumb, moved by springs. |

Each package folder holds an `avatar.json` and, except `polybot-l3/`, `understudy/` and the characters drawn for Avatar Spec, a `checks.json`, the report of the checks it passed when it was built. [`LICENCES.md`](LICENCES.md) lists every package's art licence with its evidence; `node tools/convert/licences.mjs` regenerates it and fails on any style that is not `CC0 1.0` at the pinned version.

## The generator packages

A DiceBear style gives every seed a face but knows nothing about state. These packages add states the way SPEC.md §7.3 describes, without a new algorithm:

- **`<style>-states.definition.json`** is a remix of the upstream style at DiceBear 11.2.1. It only adds: a `mark` component at `probability: 0` whose variants (`question`, `bang`, `dots`, `cross`, `zzz`) are all `weight: 0`, and part timelines (`blink`, `talk`) that emit nothing until their `<name>Animation` switch is on. Initial Face's also moves a blend mode and an opacity to the references around the face, because Firefox leaves out the blend mode inside a group that is moved or turned, and showed the eyes and the letter in black. The original artist stays in `meta.creator`, so the SVG `<metadata>` keeps crediting them.
- **`<style>-states.options.json`** is the options descriptor the DiceBear core builds for the remix. `renderer.options` and every `renderer.expressions[state]` validate against it.
- **`renderer.expressions`** maps each state and mood to a DiceBear options object that pins only the style's expression parts (`renderer.expressionParts`). Rendering state S is `new Avatar(definition, { seed, ...options, ...expressions[S] })` on a vanilla core.
- **`samples/`** holds eight sample avatars, one folder per avatar named by the seed hash (`sha256` of the name, as `seed` declares). The names are `scout`, `nova`, `echo`, `moss`, `pip`, `quill`, `juniper` and `atlas`. For each state, mood and event in `renderer.expressions` a folder has:
  - `<mode>.svg`, the L0 still (animation off);
  - `<mode>-64.png` and `<mode>-512.png`, the L0 PNGs;
  - `<mode>-512.webp` and `<mode>-512.apng`, the baked L1 loops.

  `index.json` in each folder lists every file with its `sha256`, as `urls.index` requires. `samples/index.json` lists the avatars and the hash of each index. The manifest's `integrity` covers the definition, the descriptor and every index, and the indexes cover every sample file.

A published sample never changes at its address (`urls.immutable`). When samples are redrawn, the new ones go in a folder named after the package version, such as `samples/0.3.0/`, and `urls` names that folder. The package holds only its current samples; avatarspec.org keeps serving the earlier ones. **A package with such a folder needs `<as-avatar>` 0.1.2 or newer.** Today that is `initial-face-states/`. If you host the package yourself, update `as-avatar.js` too: an older one looks in `samples/`, finds nothing and shows an emoji.

How the loops are baked: each loop runs 4 s at 24 fps (`renderer.bake`), and identical frames are merged into one longer frame. Frame 0 is the state's rest pose: the converter checks that the baked frame 0 is byte-equal to the still SVG, and that it matches the 512 px L0 PNG pixel for pixel. A blink on a 6.5 s clock is placed at the end of the 4 s loop, so the loop stays seamless and frame 0 stays at rest. `speaking` alternates the `talkFrames` variants every 125 ms (4 Hz) in place of the live `talk` timeline. A state with no part timeline holds one frame. Whole-tile moves (`tilt`, `bob` and the other `renderer.hostMotion` entries) are the host's job and are not baked in.

Moods reads at every size. Lorelei and Open Peeps tell only four of the eight states apart at 24 px, by their marks, so they declare `display.minPx: 48` and ship as large-size only. Open Peeps draws its eyes and mouth as a single `expression` part. So it has no blink, and its eyes change with each talk frame.

The other styles follow the same pattern; the table above says which read at every size. The newer packages also give `greet` and `celebrate` their own expressions. Where eye count or eye shape is part of the identity (Clay, Critters, Voxel Bot), states pin only the mouth and the mark, and Initial Face pins only the eyes and the mark, because its mouth is the initial. That letter is the first letter or digit of the name (`renderer.initial`, SPEC.md §7.10, experimental); the package's pictures draw it in Geist, and an app that draws the face itself uses the viewer's own fonts. Upstream ambient timelines (a cat's tail wag, a sprout's sway) stay in the definitions and are never switched on.

## The minimal L0 package

`minimal-l0/` is the floor of the specification: an `instance` with one still per core state and mood. Each still ships as SVG and as PNG at 64, 128 and 512 px, with a label per state and an `integrity` entry for every file. The faces are drawn by hand in [`../tools/convert/inputs/minimal-l0/make.mjs`](tools/convert/inputs/minimal-l0/make.mjs). Marks carry `thinking`, `needs-you`, `error` and `offline`, so no state is told by color alone.

## The L2 sprite package

`toon-adventurer/` is the L2 (embodied 2D) sample: one sprite atlas, a `body` block (SPEC.md §7.6) and, under it, the L0 stills and L1 loops lower hosts need, all cut from the same frames. It is built by [`tools/sprite/build.mjs`](tools/sprite/build.mjs), not the converter. Its own [README](toon-adventurer/README.md) maps each clip to its frames, and its `checks.json` lists its checks.

`polybot-l3/` is the lighter L3 (rigged 3D) sample: one VRM 0.x model, its clips as VRM Animation files, and the L0 stills and L1 loops lower hosts need, drawn from the same model and clips. Its [README](polybot-l3/README.md) covers the format, the budget and the design choices.

`understudy/` is the L3 sample with a face: a VRM 1.0 model made for Avatar Spec, with emotions, gaze and mouth shapes. It is built the same way, in the `rich` budget tier. Its [README](understudy/README.md) lists the expressions and clips. To rebuild it, run `tools/vrm/export-clips.mjs` and then `tools/vrm/render-fallbacks.mjs`, both with `--package understudy`.

## The characters drawn for Avatar Spec

All of them walk except `thatch/`, `glim/` and `muffle/`, which have stills and loops only, and `drift/`, which swims. Each one that moves has a `body` block and a sheet laid out like the one in `toon-adventurer/`, with `locomotion.idle`, `locomotion.walk` and `locomotion.run`. The sheet faces right, and a player flips it to face left.

Each has a still and a loop for the eight core states. The loops are animated WebP, with no APNG copy. The pictures are finished files: the code that drew them isn't in this repository, so they can't be rebuilt from it.

## Mouths for talking

Five drawn packages carry the mouth pictures they talk with, in `mouth.json`: `minimal-l0/`, `toon-adventurer/` and the three in `blockbuddies/`. The manifest names the file and its mouth set in `mouth` (SPEC.md §7.10, experimental). The file is in the draft format of the specification's voice player, and it is a copy of the one in the specification repository, in `demo/voice/faces/`.

Building one of these packages again leaves the mouth out. To put it back, run `node tools/mouth/mouth.mjs <package>` and then `node tools/catalog/catalog.mjs`. The package list says "talks" only when the file has a picture for every shape of its set.

## What the converter checks

The converter writes every result into `checks.json`. A build exits non-zero if any check fails.

| Check | Rule |
|---|---|
| `rule-a` | With animation off, `idle` is byte-identical to the upstream style at the pinned version for 1,000 seeds, `<metadata>` excluded (§7.3 a). A remix that moves a blend mode or an opacity is compared pixel for pixel instead, at 512 px in a browser that `checks.json` names, and every choice made from the seed must be the same |
| `rule-a-frame0` | With animation on, every animated wrapper sits at the rest transform at t = 0 with fill `none`. With its `<style>` and wrappers removed, each animated render is byte-equal to its still (100 seeds) |
| `rule-b`, `rule-b-names` | Between states only the expression parts change in the resolved record (1,000 seeds). Expressions name only those parts' variants, the state-only part's probability and animation switches |
| `rule-c`, `rule-d` | No `tags`. No pinned variant `hides` an identity part. No color group is set |
| `rule-e`, `timelines` | The remix adds only probability-0 components, weight-0 variants and part timelines, and may move a blend mode or an opacity from the groups in a component to the references around it. Each timeline is named, has its switch, starts at the rest transform and has fill `none` |
| `descriptor`, `marks-talk` | Options validate against the descriptor. `attentionMarks` and `talkFrames` name real variants. `talkFrames.open` is the `speaking` still |
| `svg-definition`, `svg-output` | §7.4: no script, event handler, external reference (including `@import` and non-fragment `url()`), `<foreignObject>` or SMIL, in any definition fragment or generated SVG |
| `l1-frame0`, `l1-loops` | Frame 0 of every WebP and APNG loop equals the L0 still. Loops are ≤ 5 s and seamless, and states with motion stay animated |
| `budget` | §8.4: ≤ 20 KB per still at ≤ 64 px, ≤ 100 KB at 512 px, SVG ≤ 128 KB, L0 set ≤ 512 KB, loop ≤ 512 KiB, L1 set ≤ 2 MB |
| `schema`, `paths`, `integrity`, `json` | `avatar.json` validates against `schema/0.1/avatar.json`. Every path is relative and safe (§7.1) and exists. Every integrity hash matches. Every JSON file parses |

## Rebuilding

The converter needs Node.js 20 or later and pinned dependencies: DiceBear core and styles 11.2.1, `@resvg/resvg-js` to rasterise, `sharp` for animated WebP, `upng-js` for APNG, and `ajv` to validate the schema. `package.json` pins each one exactly and `package-lock.json` pins everything they depend on, so install with `npm ci --ignore-scripts`, never `npm install`.

```sh
cd tools/convert
npm ci --ignore-scripts           # installs exactly what package-lock.json pins, and runs no install scripts
node convert.mjs --all            # rebuilds every converter package and runs every check
node convert.mjs moods            # or named styles (moods, cats, …), or minimal-l0
node convert.mjs --all --seeds 100   # a quicker run of rules a and b
```

Initial Face also needs `--browser <path to Chromium>`, and so does `--all`: its pictures are compared with DiceBear's in that browser. It must be one that draws DiceBear's style correctly, so not Firefox.

`node tools/catalog/published.mjs <commit>` compares the samples with those of an earlier commit. It fails if one changed at its address, or is gone while the specification repository has no identical copy in `site/frozen/`. CI runs it on every change.

`--deps <dir>` points the converter at a different folder whose `node_modules` holds the same dependencies. The converter validates each manifest against the specification's schema, which it reads from the Avatar Spec checkout this repository is mounted in (the folder above it); run standalone, pass `--spec <dir>` or set `AVATARSPEC_SPEC` to a checkout of the specification. Builds are deterministic: the same inputs give byte-identical packages.

The sprite package rebuilds with `node tools/sprite/build.mjs --src <the pack's Tilesheet folder>`, using the same dependencies and the same `--spec`; see its [README](toon-adventurer/README.md).

The Block Buddies packages rebuild with `node tools/convert/inputs/blockbuddies/make.mjs --from <published /r/ tree>`, with the same `--spec`; see their [README](tools/convert/inputs/blockbuddies/README.md).

The 3D package rebuilds from a checkout of the specification with this repository at `packages/`, because its clip data and its renderer's stage are in the specification's `demo/3d/`: `node packages/tools/vrm/export-clips.mjs`, then `node packages/tools/vrm/render-fallbacks.mjs --browser <path to Chromium>`.

To convert another DiceBear style, add `tools/convert/styles/<style>.json` (the state table, `expressionParts`, `attentionMarks`, `talkFrames`, `talkPart`, `hostMotion`, `display`, `bake`, and `samples` for redrawn samples, such as `"0.3.0"`) and its remix under `tools/convert/inputs/`, then run `node convert.mjs <style>`. Several styles build in one gated run with `node convert.mjs bears cats dogs`, or `--batch <file>` (a JSON array of names, or one per line); the run exits non-zero if any check fails in any style.

- `identityParts` (optional) lists parts drawn per seed that a state must never pin, such as `cheeks`; the `expression-parts` check fails if one appears in `expressionParts`.
- The mark is optional. A remix with no `mark` component ships no `attentionMarks`, and `needs-you`, `error` and `offline` rely on the host badge (§8.2); the build warns.
- `talkFrames` and `talkPart` are optional. Without them `speaking` bakes like any other state.
- A part timeline's period must divide `bake.seconds` (twice the period for `alternate`), or be longer than the loop and at rest at its start, as `blink` is.

`node import-states.mjs <style> <states.json> <remix.json> [--large-only] [--talk-closed <variants>]` writes both files from a state sheet in the `{ row: options + "motion": [moves] }` shape: each move becomes an animation switch (a part timeline in the remix) or a `hostMotion` entry (a registry host move).

## Corrected pictures

- `initial-face-states/`, December 2026: the PNG, WebP and APNG pictures had no mouth. They were corrected at the same addresses, so fetch them again if you kept a copy. The SVGs did not change.
- `initial-face-states/` 0.2.0, December 2026: every sample now shows the first letter of its name, where it used to show a letter from a code made from the name. Colors, eyes and layout did not change. The new pictures are at the same addresses.
- `initial-face-states/` 0.3.0, December 2026: Firefox showed the eyes and the letter of the SVGs in black, and now shows their colors. Other browsers show the same picture as before. The new pictures have new addresses, in `samples/0.3.0/`; the earlier ones stay where they are on avatarspec.org.
