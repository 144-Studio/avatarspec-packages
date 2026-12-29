# Polybot: a sample L3 package

Polybot is a small robot by Polygonal Mind, released under CC0. This package makes it an Avatar Spec 0.1 avatar at three levels: stills (L0), loops (L1) and a rigged 3D model (L3). It is an `instance`: one character, not a generator.

## See it

The 3D demo is in [`demo/3d/`](https://github.com/144-Studio/avatarspec/tree/main/demo/3d) in the specification repository. From the root of that repository, fetch its libraries once, then serve the folder:

```sh
npm ci --ignore-scripts
node tools/3d/copy-vendor.mjs
python3 -m http.server 8000      # then open http://localhost:8000/demo/3d/
```

The demo fetches the model and manifest from its own site only, and sends that site's sign-in cookies. Behind a login wall, the model loads for a visitor who is signed in.

## Files

| File | What it is |
|---|---|
| `avatar.json` | The manifest |
| `polybot.vrm` | The model, unmodified |
| `*.vrma` | The animation clips, as VRM Animation files |
| `LICENCES.md` | Source, hash and licence evidence for the model |
| Image files | The L0 stills and L1 loops, listed under `assets` in `avatar.json` |

## The model is VRM 0.x

`polybot.vrm` is a VRM 0.x file, not VRM 1.0. No VRM 1.0 model released under CC0 could be verified. The specification recommends VRM 1.0 for L3 but does not require it (SPEC §6.1). A VRM 0.x file is a glTF 2.0 file with an extra extension, so the manifest declares `body.model.profile` as `glTF-2.0`.

## Expressions

These are the VRM 1.0 names, as three-vrm exposes them for this file.

| | Presets |
|---|---|
| Provided | `aa`, `ih`, `ou`, `ee`, `oh`, `blink` |
| Missing | `happy`, `angry`, `sad`, `relaxed`, `surprised`, `neutral`, `blinkLeft`, `blinkRight`, `lookUp`, `lookDown`, `lookLeft`, `lookRight` |

`body.expressions` names only presets the model has: `glad` uses a little `ih`, and `offline` closes the eyes with `blink`. `curious` and `sheepish` have no entry, because the model has no preset for them; their poses carry the mood. Where a preset is missing, a host falls back one tier (SPEC §3.9), from presets to the state, mood or event itself.

## Clips

The model ships no animations, so the clips are made for this package: one VRM Animation file (`.vrma`) each, as SPEC §7.6 allows. Any host that loads VRM Animation can play them, on this model or on another VRM humanoid. They carry the body's motion, the blink and the talking mouth. The faces that a mood or `offline` holds are in `body.expressions`.

The source of the clips is [`demo/3d/clips.json`](https://github.com/144-Studio/avatarspec/blob/main/demo/3d/clips.json) in the specification repository: a held pose for each clip, with motion on top. `packages/tools/vrm/export-clips.mjs` writes the files from it. The 3D demo plays that source directly, so it does not need a VRM Animation loader. The source format is the demo's own and is not part of the specification.

| Kind | Names in `body.clips` |
|---|---|
| States | `idle`, `listening`, `thinking`, `working`, `speaking`, `needs-you`, `error`, `offline` |
| Moods | `glad`, `curious`, `sheepish` |
| Events | `greet`, `celebrate` |
| Locomotion | `locomotion.idle` (plays `idle`), `locomotion.walk` (plays `walk`) |
| Interactions | `interact.greet.initiator` and `.responder` (play `greet`), `interact.celebrate-with.initiator` and `.responder` (play `celebrate`) |

## Budget

Measured from `polybot.vrm` and the clips, against the `lite` tier of SPEC §8.4.

| | Polybot | `lite` limit |
|---|---|---|
| Triangles | 2,130 | 7,500 |
| Bones (skin joints) | 55 | 75 |
| Skinned meshes | 1 | 1 |
| Materials | 1 | 1–2 |
| Textures | 1, at 1024 × 1024 | 2, at up to 1024 × 1024 |
| Texture memory (calculated) | about 4.2 MB, or 5.6 MB with mipmaps | 10 MB |
| Download, model and clips | 1,130,492 bytes | 5 MB |
| Blendshapes | 16 | 52 |

Texture memory is worked out for uncompressed 8-bit RGBA. The tier's speed target, 30 fps with 20 characters on an integrated GPU, has not been tested.

## Fallbacks for 2D hosts

The L0 stills and L1 loops are rendered from this model and these clips by `packages/tools/vrm/render-fallbacks.mjs`, so a 2D host shows the same character in the same poses. The images show it from the shins up, so the face stays readable.

The states differ mostly by pose, which needs some room to read. The package therefore declares `display.minPx: 64`; below that a host shows its own badge.

## Design choices

- **Lighting:** a soft key light from the upper left, a low fill, a faint light from behind and a soft contact shadow. The camera is turned slightly toward a three-quarter view.
- **Silhouettes:** states differ by pose, so they can be told apart in a still. `speaking` opens both arms and the mouth, `listening` puts a hand to its ear, `thinking` puts one to its chin, and `working` holds both in front.
- **`needs-you`** is the biggest change of outline: the body leans away and one hand goes up, clear above the head.
- **`offline`** looks powered down: head lowered, eyes closed, lights dimmed, no movement. `error` is a different pose, with both hands to the head.
- **Moods** keep both hands low, so they do not read as states: `glad` holds the arms away from the body, `curious` tilts its head, and `sheepish` looks aside with its hands together.
- **2D packages** appear beside the model as a rounded card with no border, facing the camera. The demo scales the model to 1.6 units, the default card height (SPEC §6.4), so the two stand equally tall.
- **Reduced motion** holds the pose of each state, and the caption names the state.

## A possible swap

Brain Dude (299, 100 Avatars R3) has emotion presets, which Polybot lacks. It is not covered by the first-party CC0 release, so it is not used here.

## Licence

The model is CC0 1.0. So are the clips and the rendered stills and loops, made for Avatar Spec. The manifest declares code as Apache-2.0 and art as CC0 1.0. See [`LICENCES.md`](LICENCES.md) for the source, hash and evidence.
