# Retire Vehicle DNA — design

Date: 2026-12-15. Status: built, merged in SoloCandy/susp-os#96. Approved by the owner on 2026-12-15 (the design as proposed in
conversation; the calls marked *(builder's call)* were filled in afterwards and are listed at the end
for the owner to check). Step 4, the last, of the share / garage revamp; steps 1–3 shipped as
[2026-12-13-share-mode-matching-design.md](2026-12-13-share-mode-matching-design.md) and
[2026-12-15-car-folder-garage-design.md](2026-12-15-car-folder-garage-design.md). Plan:
`docs/superpowers/plans/2026-12-15-retire-vehicle-dna.md`.

## Why

Vehicle DNA was built to move a handling character between cars: describe how a car should drive,
then solve that onto whatever chassis is loaded. Since steps 1–3, the rest of the app does that job.
A share code carries the chassis it was made on, LOAD CODE matches its modes to your car, and a
garage build made on one car loads onto another through the same matching. Two ways of moving
handling between cars is one too many to maintain and to explain, and DNA's is the one only PRO
sees. LOAD CODE's matching already carries its own copy of the one DNA reading it needed
(`── Share mode matching ──`: "measureDNA's outcome reading, copied rather than called so the DNA
core can go"), so nothing else depends on DNA.

## The revamp, in order (agreed)

1. Codes always carry the chassis. *(shipped)*
2. Mode matching in LOAD CODE. *(shipped)*
3. Car-folder garage, generic builds, DECODE into the garage. *(shipped)*
4. **Retire Vehicle DNA. This doc.** Parked question, answered here: what replaces describing a
   car's handling from scratch (the DNA editor)? **Nothing replaces the editor; the four archetypes
   survive as factory builds that load through matching.**

## Decisions (owner)

- **The four archetypes become factory builds.** MOMENTUM, RALLY / B-ROAD, GT3 and TAIL-HAPPY RWD
  each become a build made on a reference chassis. Loading one onto your car goes through LOAD
  CODE's matching, so the starting points survive without an editor.
- **Saved DNAs convert into builds** under BUILDS, keeping their names, notes and tags. They land
  close to the DNA, not exactly on it; the DNA's priority order (which target gives way) is dropped,
  because matching resolves clashes its own way.
- **A pasted `DNA-` code still loads**, in LOAD CODE, converted the same way, so codes already
  shared keep working. Nothing new is written as a `DNA-` code.
- **Everything else goes:** the DNA editor and its menu item, MY DNA, the sidebar DNA line and its
  control dots, the VISUALS DNA MATCH card, Tune Check's IMPORT AS DNA (SAVE TO GARAGE covers it),
  and the DNA link on builds and in undo.
- **Stored DNA data is never deleted.** It is converted once, and the old data is left in place, as
  the garage conversion did.

## Goals, non-goals, anti-goals

- **Goal:** one way to move handling between cars (codes, matching, garage builds), every tier
  seeing the same app, and the DNA layer's UI and state gone from the code.
- **Non-goals:** changing the matching, the physics, the factory presets or the tune codec; a new
  "describe handling from targets" tool; retuning the archetypes' values.
- **Anti-goals:**
  - **Losing a saved thing.** Every saved DNA comes through as a build with its name, notes, tags and
    dates, and a backup holding DNAs still restores.
  - **A shared `DNA-` code that stops working**, or one that silently lands raw numbers.
  - **Leftovers:** a DNA word, button, glossary entry or tutorial step pointing at something that
    is gone.

## How it works now (what this changes)

- **The DNA core** (`── Vehicle DNA ──`: `DNA_AXES`, `sanitizeDNA`, `encodeDNA`/`decodeDNA`,
  `measureDNA`, `dnaEvaluate`, `applyDNA` and its resolver) sits inside the BeamNG helper's first
  sliced region (`// ── colour meanings ──`..`const arbRowMeta=`); the helper exports none of it.
- **`DNA_ARCHETYPES`** (four seeds) and the DNA modal live in App and the PRO UI.
- **Storage:** `suspos_dna_v1` = `{draft, applied}`; saved DNAs are garage records of kind `'dna'`
  (shown only in MY DNA); a build may carry `dna` (which DNA it came from); the undo snapshot carries
  `dnaApplied`.
- **Codes:** `DNA-` codes have their own codec; LOAD CODE refuses one ("That is a DNA code — paste it
  into the DNA editor (PRO), not here.").
- **Elsewhere:** the toolbar layout item `tbDna`, a tutorial step and the glossary entries `dna`,
  `dna-priority`, `dna-match`, the VISUALS card `visDna`, `dnaDot` marks, IMPORT AS DNA
  (`onImportDna`), the leave-PRO warning about a DNA link, the BACKUP/RESTORE DNA group.

## Approaches

1. **Factory builds plus conversion** *(picked)*. The archetypes and every saved or pasted DNA
   become builds made on a reference chassis; matching does the rest. Keeps the starting points and
   all user data, at the cost of keeping DNA's solver as a hidden converter.
2. **Remove outright.** Drop the editor, archetypes and saved DNAs; refuse `DNA-` codes. Least code,
   but loses people's saved DNAs and breaks every shared DNA code — the first anti-goal.
3. **Keep a slim editor.** Keep axis targets in some form. Not a retirement; it keeps the second way
   of moving handling the revamp exists to remove.

## The design

### The conversion: a DNA becomes a build

`dnaAsBuild(dna)` → `{fe, dr, madeOn}`: `applyDNA(REF_CH, DEF_FE, DEF_DR, dna)`'s `fe` and `dr`,
made on the reference chassis. Loading it goes through `buildLoadMode` like any build: on a car with
a different chassis it stages in LOAD CODE's matching (CHASSIS unticked), which reads what the tune
does on the reference chassis and hits those targets on yours.

- **Reference chassis** *(builder's call)*: `DEF_CH`, the default car. It is the chassis the
  archetype seeds were converted on (DNA.md, "Archetypes"), so the archetypes land as authored.
- **Game and units** *(builder's call)*: the conversion runs in `DEF_FE`'s game mode; matching
  already re-reads in the reader's game ("the reader keeps their own game"), as for any code.
- **Tier** *(builder's call)*: a converted build carries tier `'pro'` (DNA was PRO-only, and its
  modes are PRO's); the archetype factory builds load in every tier, through matching, as a code does.
- **DNA's solver stays, as a converter only** *(builder's call)*: `sanitizeDNA`, `decodeDNA`,
  `dnaEvaluate`, `applyDNA` and what they need stay under a banner saying they exist only to
  convert archetypes, saved DNAs and `DNA-` codes. `encodeDNA`, the draft/applied state and every
  read-out go. Without the solver no DNA could be converted; the archetypes alone could be
  precomputed, but saved DNAs and pasted codes cannot. CODE_MAP's intentionally-retained-legacy
  section records why it stays.

### The archetypes: factory builds

The four archetypes show in the garage's FACTORY section, below the seven presets, as **FACTORY
BUILDS** *(builder's call on the heading)*: name, a one-line description (the archetype's own), and
LOAD BUILD. They are computed from `DNA_ARCHETYPES` with `dnaAsBuild` (not stored, like the presets,
so they are never garage entries and never in a backup). LOAD BUILD uses the garage's
`garageLoadBuildRec`, so on the default chassis it loads directly and on any other through LOAD
CODE's matching, with the "From your garage" line reading "Factory build: {name}, made on the
default car…" *(builder's call on wording)*.

### Saved DNAs: converted once, the originals kept

- **When:** a mount effect, guarded by a sentinel key (`suspos_dna_retired_v1`), finds the garage's
  `'dna'` records, writes them (as they are) to `suspos_dna_retired_v1`, then replaces each with
  `dnaAsBuild`'s build: same id, name, notes, tags, createdAt and updatedAt, `carId:null`, tier
  `'pro'`. Writing the originals first is the "never delete" rule: the converted list is the only
  write to the garage.
- **Backups:** `parseBackup` converts `'dna'` records the same way (pure, no copy needed: the file
  is the original). BACKUP has two groups again, CARS and BUILDS.
- **`suspos_dna_v1`** (draft and applied link) becomes read-only: never written, never deleted.
  Nothing reads it except PERSISTENCE.md's row.
- **A build's `dna` field** is dropped by `normalizeRecord` *(builder's call)*: it named the DNA a
  build came from, which no longer means anything. The tune itself is untouched.
- `GARAGE_KINDS` loses `'dna'` once nothing produces it; `kindOf`'s derived `'dna'` for v2 entries
  stays as a v2 read (the v2→v3 migration still meets them), and those records convert in turn.

### `DNA-` codes in LOAD CODE

`stageCode` recognises the `DNA-` prefix before the tune decoder: `decodeDNA`, then `dnaAsBuild`, then
the same staging as a garage build (`pending.from:'dna'`, CHASSIS unticked, matching rows). The
LOAD CODE line reads "A DNA code: converted into a build made on the default car, and matched to
yours." *(builder's call on wording)*. A damaged or outdated `DNA-` code keeps its own error text.
The DNA codec's ids are retired, not reused: CODEC.md keeps the table, marked read-only.

### What goes

- The DNA modal (`showDnaModal`), its toolbar menu item and layout id `tbDna` (a layout that hid it
  loses nothing; the id is dropped from the known ids and ignored on read *(builder's call)*).
- MY DNA, SAVE DNA, ↺ REWRITE WITH EDITOR DNA, LOAD DNA, the DNA `EntryCard` paths.
- The sidebar DNA line, `dnaDot` marks, the VISUALS `visDna` card and its catalogue entry.
- Tune Check's IMPORT AS DNA (`onImportDna`) and its half of the destination line.
- The applied link: `dnaStore`, `dnaApplied` in the undo snapshot, its `setDnaStore` calls in loads,
  the leave-PRO confirm about a DNA link.
- The tutorial step about DNA, the glossary entries `dna`, `dna-priority`, `dna-match`, and every
  hint or doc line that names them.
- `encodeDNA` and the editor's CODE box.

## Constraints

- **BeamNG helper:** the DNA core sits in the helper's first sliced region; removing parts of it
  changes `solver.js`. Run `../parity.sh --sync`, commit the regenerated `solver.js` in the helper,
  merge susp-os first, then the helper. None of the helper's exports change.
- **Ids are permanent:** the DNA codec's ids are retired, not reused; no tune-codec id changes.
- **`heritage/`** is never edited.
- **Docs in the same commit** as the behaviour: DNA.md becomes a short "retired" page pointing at
  what replaced each part (*builder's call*: keep the design history in HISTORY.md rather than
  deleting the reasoning outright), plus CODEC, PERSISTENCE, CODE_MAP, HINTS, TUTORIALS, VISUALS,
  PRESETS, HISTORY, KNOWN_ISSUES and the glossary.

## What's left to the builder

Task order and test layout; exactly which DNA helpers the converter needs (keep the smallest set
`applyDNA` and `decodeDNA` use); the factory builds' card styling (match the preset cards); the
sentinel's exact key name.

## Calls made after approval (for the owner to check)

1. Reference chassis = `DEF_CH`; conversion in `DEF_FE`'s game.
2. Converted builds carry tier `'pro'`; archetype factory builds load in every tier.
3. DNA's solver stays in the file as a converter only.
4. Archetypes show under a FACTORY BUILDS heading below the presets, computed, not stored.
5. Saved DNAs convert by a mount effect that first copies them to `suspos_dna_retired_v1`; backups
   convert in `parseBackup`; BACKUP/RESTORE go back to two groups.
6. A build's `dna` field is dropped on read.
7. `tbDna` is dropped from the layout ids and ignored on read.
8. DNA.md shrinks to a retirement page; the reasoning lives on in HISTORY.md and git.
9. LOAD CODE and garage wording for converted DNAs and factory builds, as quoted above.
