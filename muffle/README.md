# Muffle

A mitten-shaped body in rose fur, with two pale eyes and loose hair that trails behind it. Each state melts an extra part onto it: an ear to listen, a bump that roams its head to think, two hands to work and a waving arm when it needs you. It stretches and sends out rings to speak, caves in and tips over on an error, and melts into a grey mound when offline.

An Avatar Spec 0.1 **instance** package. It needs no code to show: the pictures are finished files.

| Path | What it is |
|---|---|
| `avatar.json` | The manifest: levels L0 and L1, a label for each state, and a checksum for every file |
| `l0/<state>.png`, `l0/<state>-{64,128,512}.png` | A still for each state |
| `l1/<state>.webp` | A loop for each state. Its first frame is the rest pose, so a host that stops motion shows that |
| `LICENCES.md` | Who made what, and under which license |

The states are `idle`, `listening`, `thinking`, `working`, `speaking`, `needs-you`, `error` and `offline`. The smallest size it's made for is 32 px. Below that, show a badge instead.

## License

Art: CC0-1.0. Manifest: Apache-2.0. Details and credits are in [`LICENCES.md`](LICENCES.md).
