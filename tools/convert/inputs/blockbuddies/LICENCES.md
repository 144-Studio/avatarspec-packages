# Block Buddies packages: licence and provenance

**Art: CC0 1.0** ([legal text](https://creativecommons.org/publicdomain/zero/1.0/legalcode)). Block Buddies by 144 Studio, released into the public domain under CC0 1.0. Code: MIT. The names **Block Buddies** and `blockbuddies`, the wordmark and the logo are not licensed; `TRADEMARKS.md` in each package says how they may be used.

| | |
|---|---|
| Creator | 144 Studio |
| Source | blockbuddies.io, the immutable trees under `https://blockbuddies.io/r/` |
| Trees and renderers | stills `/r/1.8.1/` (bb-render 1.8.1), speaking stills `/r/1.10.0/` (bb-render 1.10.0), loops `/r/1.9.0/` (bb-render 1.9.0 animation export) |
| Genome and names | genome v1, names v1 |
| Mouth shapes | `mouth.json` holds the published pictures with mouth shapes drawn by the Block Buddies package's own code. CC0 1.0, like the rest of the art |
| Hashes | every picture file matches the sha256 that `https://blockbuddies.io/r/PUBLISHED.json` records for it (checked by `make.mjs`), and the manifest's `integrity` covers every file |

The packages are in `blockbuddies/`. Each manifest says the same in `upstream` (`creator`, `url`, `source`, `version`, `published`, `license: "CC0-1.0"`) and `license` (`art: "CC0-1.0"`, `code: "MIT"`, `marks: "TRADEMARKS.md"`). These packages hold images and manifests only: no renderer code. The Block Buddies word lists are not included here; they are MIT, like the rest of the Block Buddies code. Since the art is CC0, `license.permissions` is open, as in the other sample packages.
