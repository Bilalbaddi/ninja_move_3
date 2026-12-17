# Third-party 3D assets

The provenance of every third-party asset under `public/models/` is recorded here,
including where the licence does not strictly require attribution. Nothing enters
this directory unless it is CC0, CC-BY or MIT with a traceable source.

## `instruction-body/adult-female.*` — Microsoft Rocketbox, MIT

| file | what | bytes |
|---|---|---|
| `instruction-body/adult-female.glb` | Rocketbox `Female_Adult_09`, rig + mesh, no textures | 477,220 |
| `instruction-body/adult-female-body.webp` | body colour map, re-coloured, 1024² | ≈61 kB |
| `instruction-body/adult-female-head.webp` | head colour map, re-coloured, 1024² | ≈53 kB |
| `instruction-body/adult-female-hair.webp` | hair cards, RGBA | ≈82 kB |
| `instruction-body/ROCKETBOX-LICENSE.txt` | the MIT notice, which must travel with the work | — |

- **source:** https://github.com/microsoft/Microsoft-Rocketbox —
  `Assets/Avatars/Adults/Female_Adult_09/Export/Female_Adult_09.fbx` and its
  colour textures.
- **licence:** MIT, "Copyright (c) 2020 Microsoft". Commercial use, modification
  and redistribution permitted with the notice included — hence the `.txt`
  above and the row in `src/config/legal/asset-attributions.ts`.
- **why this one:** a rigged, production-quality human under a licence that
  passes muster for a commercial product — plain primitive geometry or an
  unlicensed downloaded rig were both ruled out. `Female_Adult_09` gives a
  long-sleeved top over trousers and hair in a bun, close to the demonstrator
  this build's other games' art direction implies.
- **modifications:** FBX → glTF (names normalised, vertices welded, materials
  simplified, animation removed); textures re-coloured as athletic wear; a red
  kacha/sash tied at runtime (`costume.ts`). Skeleton and skin weights are the
  original.
- **used by:** the Nagada Duel's "How it Works" 3D demonstration
  (`src/components/games/shared/instruction-scene/`), for its plank clip.

## What is NOT here, and why

`adult-neutral.glb` and the stone-pier/stone-span CC0 rocks that a sibling
reference release also ships are deliberately not brought into this repository —
only the one body this build's demonstration actually uses was added, to keep
this directory's footprint tied to what is shipped.

## What is NOT yet done

No `/legal/attributions` route renders `src/config/legal/asset-attributions.ts`
in this app yet. Until one exists, the MIT notice this credits still ships
beside the asset (`ROCKETBOX-LICENSE.txt`), which is the letter of what MIT
requires; a page that surfaces it to a reader is a follow-up, not a blocker.
