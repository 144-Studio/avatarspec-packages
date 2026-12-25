# Licences

## The model: `polybot.vrm`

| Field | Value |
|---|---|
| Name | Polybot (100 Avatars, round 1, avatar 051) |
| Author | Polygonal Mind |
| File | `051_Polybot.vrm`, shipped here unmodified as `polybot.vrm` |
| Format | VRM 0.x (glTF 2.0 binary with the `VRM` extension, `specVersion` 0.0), not VRM 1.0 |
| Source | https://arweave.net/DUR8v-IugXppdMBxPdE1rDO2dZCJJ7ZgBTXSRgPJFNo (Arweave, content-addressed) |
| Found through | The Open Source Avatars registry, https://github.com/ToxSam/open-source-avatars at commit `0f9a1b2fd99894736563d55b2c9dc9125700d081`: `data/projects.json` lists `100avatars-r1` with `"license": "CC0"`, and `data/avatars/100avatars-r1.json` lists this file as avatar 051 |
| Licence | CC0 1.0 Universal (`CC0-1.0`) |
| First-party licence evidence | Polygonal Mind's own open-source release, https://github.com/PolygonalMind/initiative-opensource-release at commit `3f04639098df37342e2d6fa8a7193a7acfcbe73b`. Its `License.md` is the CC0 1.0 Universal legal code, and its README lists the 100 Avatars R1 Character Pack (release `230412.1`) under that licence |
| Licence text | https://creativecommons.org/publicdomain/zero/1.0/legalcode, and `License.md` in the repository above |
| sha256 | `e255bace0d7de8b5fc90756efc83e167080e6db97692f23623fec5f1c67c423d` |
| Size | 997,048 bytes |

The licence block embedded in the file (`extensions.VRM.meta`), verbatim:

```json
{
  "title": "Polybot",
  "version": "1.0",
  "author": "Polygonal Mind",
  "contactInformation": "www.polygonalmind.com",
  "reference": "",
  "allowedUserName": "Everyone",
  "violentUssageName": "Allow",
  "sexualUssageName": "Allow",
  "commercialUssageName": "Allow",
  "otherPermissionUrl": "",
  "licenseName": "CC0",
  "otherLicenseUrl": ""
}
```

`otherLicenseUrl` and `otherPermissionUrl` are empty: the file points at no further terms. The licence is CC0 at every layer: the file's own block, the first-party release and the registry. Only this copy, by the hash above, is covered by this record; other mirrors of the 100 Avatars files were not used.

## The clips and the images

The clips (`*.vrma`) were written for this package: `packages/tools/vrm/export-clips.mjs` exports them from `demo/3d/clips.json`. The stills and loops (`polybot-*.png`, `.webp` and `.apng`) are rendered from the model and those clips by `packages/tools/vrm/render-fallbacks.mjs`. They are made for Avatar Spec and released under CC0 1.0, like the model.

## Why VRM 0.x

No model released under CC0 could be verified as VRM 1.0. The VRM Consortium's 1.0 sample models use the VRM Public License, and every CC0 file found was VRM 0.x. The specification recommends VRM 1.0 for L3 without requiring it (SPEC §6.1), so this package ships a CC0 VRM 0.x file and declares `body.model.profile` as `"glTF-2.0"`, which a VRM 0.x file is.

## Code

The 3D demo's libraries (three.js and three-vrm, both MIT) are listed with versions and hashes in `demo/3d/vendor/THIRD-PARTY.md`. They are not part of this package.
