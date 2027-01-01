# Glim

A ball of dark blue glass with sea-green light inside, and no face. The light rests as a low pool when idle, opens into a ring to listen, circles as three sparks to think, runs as slanted stripes to work and stands as three bars to speak. It forms an exclamation mark when it needs you, turns red with a crack through it on an error, and is one dim line when offline.

An Avatar Spec 0.1 **instance** package. It needs no code to show: the pictures are finished files.

| Path | What it is |
|---|---|
| `avatar.json` | The manifest: levels L0 and L1, a label for each state, and a checksum for every file |
| `l0/<state>.png`, `l0/<state>-{64,128,512}.png` | A still for each state |
| `l1/<state>.webp` | A loop for each state. Its first frame is the rest pose, so a host that stops motion shows that |
| `LICENCES.md` | Who made what, and under which license |

The states are `idle`, `listening`, `thinking`, `working`, `speaking`, `needs-you`, `error` and `offline`. The smallest size it's made for is 24 px. Below that, show a badge instead.

## License

Art: CC0-1.0. Manifest: Apache-2.0. Details and credits are in [`LICENCES.md`](LICENCES.md).
