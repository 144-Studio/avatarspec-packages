# Licences

## The model: `understudy.vrm`

| Field | Value |
|---|---|
| Name | Understudy |
| Author | Avatar Spec contributors |
| How it was made | Built from nothing by a script, which computes every shape, bone, blendshape and colour. It contains no third-party art |
| Format | VRM 1.0 (glTF 2.0 binary with the `VRMC_vrm` extension) |
| Also published as | `demo/wall/understudy-stack.vrm` in the [specification repository](https://github.com/144-Studio/avatarspec), the same file byte for byte |
| Licence | CC0 1.0 Universal (`CC0-1.0`) |
| Licence text | https://creativecommons.org/publicdomain/zero/1.0/legalcode |
| sha256 | `8bdb62b1c0d868e6930fb3a03c18b3932d704a6003ae8c44af3261e0f2199c3b` |
| Size | 1,257,784 bytes |

The licence block embedded in the file (`extensions.VRMC_vrm.meta`), verbatim:

```json
{
  "name": "Understudy (stack)",
  "version": "0.1",
  "authors": ["Avatar Spec contributors"],
  "copyrightInformation": "CC0 1.0. No rights reserved.",
  "licenseUrl": "https://vrm.dev/licenses/1.0/",
  "otherLicenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
  "avatarPermission": "everyone",
  "commercialUsage": "corporation",
  "creditNotation": "unnecessary",
  "allowRedistribution": true,
  "modification": "allowModificationRedistribution"
}
```

VRM 1.0 requires `licenseUrl` to hold that address. The licence of this file is the one in `otherLicenseUrl`, CC0 1.0, and the permissions above agree with it.

## The clips and the images

The clips (`*.vrma`) were written for this package: `tools/vrm/export-clips.mjs` exports them from `tools/vrm/clips/understudy.json`. The stills and loops (`understudy-*.png`, `.webp` and `.apng`) are rendered from the model and those clips by `tools/vrm/render-fallbacks.mjs`. They are made for Avatar Spec and released under CC0 1.0, like the model.
