# Clover

A teapot drawn on a grid of 24 by 24. Its handle turns into an ear to listen, its lid lifts while steam gathers into a thought, it pours a cup to work, blows its lid into the air when it needs you, cracks and leaks when something goes wrong, and wears a cosy when it's offline. It walks on two short legs and runs with steam behind it.

An Avatar Spec 0.1 **instance** package. It needs no code to show: the pictures are finished files.

| Path | What it is |
|---|---|
| `avatar.json` | The manifest: levels L0, L1 and L2, a label for each state, and a checksum for every file |
| `l0/<state>.svg`, `l0/<state>.png`, `l0/<state>-{64,128,512}.png` | A still for each state |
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
