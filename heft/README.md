# Heft

A round kettlebell in polished blue chrome, with a handle you can see through. It leans in to sound waves, looks up at a trail of bubbles to think, stacks bricks to work, and slumps when it's offline. Its handle cracks when something goes wrong, and a big exclamation mark means it needs you. It's too heavy to jump, so it rocks along.

An Avatar Spec 0.1 **instance** package. It needs no code to show: the pictures are finished files.

| Path | What it is |
|---|---|
| `avatar.json` | The manifest: levels L0, L1 and L2, a label for each state, and a checksum for every file |
| `l0/<state>.png`, `l0/<state>-{64,128,512}.png` | A still for each state |
| `l1/<state>.webp` | A loop for each state. Its first frame is the rest pose, so a host that stops motion shows that |
| `body/sheet.png`, `body/sheet.json` | The walking sheet, in TexturePacker JSON. 10 frames a second |
| `LICENCES.md` | Who made what, and under which license |

The states are `idle`, `listening`, `thinking`, `working`, `speaking`, `needs-you`, `error` and `offline`. The smallest size it's made for is 24 px. Below that, show a badge instead.

## Walking

The sheet faces right. Flip it to face left.

| Clip | Animation in the sheet |
|---|---|
| `locomotion.idle` | `idle` |
| `locomotion.walk` | `walk` |
| `locomotion.run` | `run` |
| `idle` | `idle` |
| `listening` | `listening` |
| `thinking` | `thinking` |
| `working` | `working` |
| `speaking` | `speaking` |
| `needs-you` | `needs-you` |
| `error` | `error` |
| `offline` | `offline` |

## License

Art: CC0-1.0. Manifest and sheet data: Apache-2.0. Details and credits are in [`LICENCES.md`](LICENCES.md).
