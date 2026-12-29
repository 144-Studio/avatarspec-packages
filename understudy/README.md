# Understudy: an L3 package with a face

Understudy is a small toy robot made for Avatar Spec and released under CC0. This package makes it an Avatar Spec 0.1 avatar at three levels: stills (L0), loops (L1) and a rigged 3D model (L3). It is an `instance`: one character, not a generator.

[Polybot](../polybot-l3/README.md) is the other 3D sample. It is lighter, but it is a VRM 0.x file with no emotions. Understudy is VRM 1.0, and its face shows emotions, looks around and makes all 15 mouth shapes.

## Files

| File | What it is |
|---|---|
| `avatar.json` | The manifest |
| `understudy.vrm` | The model, a VRM 1.0 file |
| `*.vrma` | The animation clips, as VRM Animation files |
| `LICENCES.md` | Who made it, its hash and its licence |
| Image files | The L0 stills and L1 loops, listed under `assets` in `avatar.json` |

## The face

| | Names |
|---|---|
| Emotions | `happy`, `angry`, `sad`, `relaxed`, `surprised` |
| Eyes | `blink`, `blinkLeft`, `blinkRight`, `lookUp`, `lookDown`, `lookLeft`, `lookRight` |
| Mouth, VRM presets | `aa`, `ih`, `ou`, `ee`, `oh` |
| Mouth, custom expressions | `viseme_sil`, `viseme_PP`, `viseme_FF`, `viseme_TH`, `viseme_DD`, `viseme_kk`, `viseme_CH`, `viseme_SS`, `viseme_nn`, `viseme_RR`, `viseme_aa`, `viseme_E`, `viseme_I`, `viseme_O`, `viseme_U` |

The `neutral` preset is missing: with every weight at 0, the face is already neutral.

`body.expressions` in the manifest gives each state and mood its face. It mixes presets to get in-between ones: `sad` at half strength levels the mouth of `needs-you`, so it does not look like a friendly wave.

## Clips

There is one VRM Animation file (`.vrma`) per clip, as SPEC §7.6 allows. They carry the body's motion, the blink and the talking mouth. The faces that a state or mood holds are in `body.expressions`.

| Kind | Names in `body.clips` |
|---|---|
| States | `idle`, `listening`, `thinking`, `working`, `speaking`, `needs-you`, `error`, `offline` |
| Moods | `glad`, `curious`, `sheepish` |
| Events | `greet`, `celebrate` |
| Locomotion | `locomotion.idle` (plays `idle`), `locomotion.walk` (plays `walk`) |
| Interactions | `interact.greet.initiator` and `.responder` (play `greet`), `interact.celebrate-with.initiator` and `.responder` (play `celebrate`) |

**Walking speed:** the walk plays in place, so the host moves the character. One cycle lasts 0.9 seconds and covers 0.42 of the character's height. That is 0.75 units a second for a character 1.6 units tall. At that speed the feet slide least, though they still slide a little, and the standing foot stays within 0.6 % of the character's height of the floor.

The clips are written in [`tools/vrm/clips/understudy.json`](https://github.com/144-Studio/avatarspec-packages/blob/main/tools/vrm/clips/understudy.json) in the packages repository: a held pose for each clip, with motion on top. `tools/vrm/export-clips.mjs` writes the files from it.

## Budget

Measured from `understudy.vrm` and the clips, against the `rich` tier of SPEC §8.4. The triangles and the three skinned meshes are what put it above `standard`.

| | Understudy | `standard` limit | `rich` limit |
|---|---|---|---|
| Triangles | 24,460 | 20,000 | 70,000 |
| Bones (skin joints) | 54 | 150 | 256 |
| Skinned meshes | 3 | 2 | 8 |
| Materials | 2 | 4 | 16 |
| Texture memory (calculated) | about 4 KB: one texture, 128 × 8 | 25 MB | 75 MB |
| Download, model and clips | 1,380,816 bytes | 10 MB | 50 MB |

It has 88 blendshapes: 72 on the face and 16 on the head. Texture memory is worked out for uncompressed 8-bit RGBA. The tiers' speed target has not been tested.

## Fallbacks for 2D hosts

The L0 stills and L1 loops are rendered from this model and these clips by `tools/vrm/render-fallbacks.mjs`, so a 2D host shows the same character in the same poses. They have a transparent background and show the character from the waist up, so the face stays readable. `color.ground` is the light blue that suits it.

The package declares `display.minPx: 64`. Below that the face is too small to read, and a host shows its own badge.

## Design choices

- **Silhouettes:** states differ by pose as well as by face, so they can be told apart in a still.
- **`needs-you`** is the biggest change of outline: the body leans away and one hand goes up.
- **`offline`** looks asleep: head lowered, eyes closed, lights dimmed, no movement. `error` is a different pose, with both hands up beside the head.
- **Raised hands go out to the side.** The arms are short and the head is wide, so a hand in front of the face would hide it.

## Licence

The model, the clips and the rendered stills and loops are CC0 1.0. The manifest declares code as Apache-2.0 and art as CC0 1.0. See [`LICENCES.md`](LICENCES.md).
