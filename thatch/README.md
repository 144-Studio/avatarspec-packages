# Thatch

A horned hill creature made of flat shapes, drawn from the shoulders up. It pricks an ear to listen, rolls its eyes up to think, puts its head down to work, and its fringe stands on end when it needs you. When something goes wrong it tips over and its ears droop. Offline, it goes gray and falls asleep.

An Avatar Spec 0.1 **instance** package. It needs no code to show: the pictures are finished files.

| Path | What it is |
|---|---|
| `avatar.json` | The manifest: levels L0 and L1, a label for each state, and a checksum for every file |
| `l0/<state>.svg`, `l0/<state>.png`, `l0/<state>-{64,128,512}.png` | A still for each state |
| `l1/<state>.webp` | A loop for each state. Its first frame is the rest pose, so a host that stops motion shows that |
| `LICENCES.md` | Who made what, and under which license |

The states are `idle`, `listening`, `thinking`, `working`, `speaking`, `needs-you`, `error` and `offline`. The smallest size it's made for is 24 px. Below that, show a badge instead.

## License

Art: CC0-1.0. Manifest: Apache-2.0. Details and credits are in [`LICENCES.md`](LICENCES.md).
