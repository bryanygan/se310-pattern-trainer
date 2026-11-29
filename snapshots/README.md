# Visual snapshots

`npx tsx scripts/snapshots.ts` builds nothing itself — run `npm run build` first. It opens `dist/index.html`
over `file://` in the system Edge/Chrome and writes PNGs to `snapshots/out/` (git-ignored):

- `<size>-<domain>-<seed>-quiz.png` / `-study.png` — the app at 1900×1200
- `<size>-<domain>-<seed>-full.png` — the whole diagram at scale 1, for close inspection
- `cheatsheet.png`, `card-NN.png` — the 14 canonical pattern cards

It exits non-zero if the page logged any console error.

`snapshots/ref/` holds a few reviewed reference images (checked by eye against the course's Final Review
pattern UMLs and `vehicleCityVersionWithUtilities.png`): heads on the correct ends, italics/underlines,
no overlaps, merged inheritance trunks, legible notes.
