# Car-folder garage, builds that travel, DECODE into the garage — design

Date: 2026-12-15. Status: built, merged in SoloCandy/susp-os#95. Approved by the owner on 2026-12-15 (the design as proposed in
conversation; the calls marked *(builder's call)* were filled in afterwards and are listed at the end
for the owner to check). Step 3 of the share / garage revamp; steps 1–2 shipped as
[2026-12-13-share-mode-matching-design.md](2026-12-13-share-mode-matching-design.md). Plan:
`docs/superpowers/plans/2026-12-15-car-folder-garage.md`.

## Why

Since step 2, a share code carries the car it was made on, and LOAD CODE matches its modes to the
reader's car. The garage hasn't caught up: a saved build is raw settings with no car attached, so
loading it onto another car lands the numbers as they are, and the garage is one flat list where a
car, its chassis and its tunes are separate entries. The owner wants the garage organised around
their cars, and builds that can go onto any car the way a code now does. That is what Vehicle DNA
does today (move one character between cars), so this step is what lets step 4 retire DNA.

## The revamp, in order (agreed)

1. Codes always carry the chassis. *(shipped)*
2. Mode matching in LOAD CODE. *(shipped)*
3. **Car-folder garage, generic builds, DECODE into the garage. This doc.**
4. Retire Vehicle DNA. Separate design, after 1–3 replace what it does.

## Decisions (owner)

- **Cars are folders.** The GARAGE lists your cars; each car holds its chassis and the builds made
  on it.
- **A build carries the car it was made on.** Every saved build stores that chassis inside it, as a
  share code does. Loading a build onto a different car opens the same matching rows as LOAD CODE.
- **A car stays the same car after a chassis edit.** Saving a changed chassis updates the car in
  place; its builds keep the chassis they were made on, so an old build loaded after the change is
  matched to the car as it is now. *(The first parked question.)*
- **Generic builds.** A build that belongs to no car sits in a BUILDS section and loads through
  matching.
- **DECODE gets SAVE TO GARAGE**, defaulting to this car's folder, with "new car" or BUILDS as the
  other destinations. *(The second parked question.)*
- **Existing entries migrate.** A car entry becomes a folder with one build; a chassis-only entry an
  empty folder; a build-only entry a build with no chassis, which loads as before, with no matching,
  like an old code.

## Goals, non-goals, anti-goals

- **Goal:** save, find and load by car; take any build onto any car with the matching rows, so a
  build made on one car lands doing on another what it did on its own.
- **Non-goals:** retiring DNA or its MY DNA drawer (step 4; DNA entries keep their place and their
  shape); the factory presets (they stay read-only and load as today); notes/tags rework; cloud or
  cross-device sync; any change to the physics, the codec ids or the matching itself.
- **Anti-goals:**
  - **Losing a saved thing.** Every existing entry survives the migration with its name, notes,
    tags, tier and dates, and an old backup file still restores.
  - **A load that silently lands raw numbers on a different car** when the build knows the car it
    was made on. Different chassis → the matching rows, never a silent raw load.
  - **A load that asks questions it doesn't need to.** A build loaded onto the car it was made on
    loads directly, one undo step, as LOAD BUILD does today.
  - **The current car changing under you.** Nothing switches which car you're on except a load of a
    car or NEW CAR.

## How it works now (what this changes)

- `suspos_garage_v2` is one list of entries `{id, name, ch?, fe?, dr?, dna?, tier?, tags, notes,
  createdAt, updatedAt}`; the kind (chassis / build / car / dna / empty) is derived from the payloads
  (`kindOf`). A car entry has LOAD CHASSIS and LOAD BUILD; ↺ rewrites an entry as CHASSIS, BUILD or
  BOTH. SAVE CHASSIS / SAVE BUILD / SAVE CAR add entries.
- LOAD BUILD (`garageLoadBuild`) spreads the build's fe/dr over the live tune: no matching.
- An entry's COPY CODE sends the payloads it has; a build-only entry's code has no chassis bit and
  loads as an old code.
- LOAD CODE's TO GARAGE (`garageImport`) saves the merged result as a new entry of the ticked parts.
- BACKUP writes `suspos-data.json` by kind (CHASSIS, BUILDS, CARS, DNA); RESTORE replaces ticked kinds.
- DECODE (Tune Check) has IMPORT TUNE (writes the decoded patch into the live tune) and, at PRO,
  IMPORT AS DNA. Nothing goes to the garage.
- The app has no notion of which saved car is on screen.

## Design

### 1. The model

Two record kinds in the garage, plus DNA as today *(builder's call: shapes and key)*:

```js
car:   { id, kind:'car', name, ch, tier?, tags, notes, createdAt, updatedAt }
build: { id, kind:'build', name, carId|null, madeOn?, fe, dr, dna?, tier?, tags, notes, createdAt, updatedAt }
dna:   { id, kind:'dna', name, dna, tags, notes, createdAt, updatedAt }        // unchanged content
```

- `madeOn` is the chassis the build was saved on (a full `ch`), the build's reference for matching.
  Absent only on builds migrated from build-only entries; those load as today, with no matching.
- `carId` files a build in a car's folder; `null` is a generic build (BUILDS). A build in a folder
  keeps its own `madeOn`, which can differ from its car's current chassis after the car is updated.
- The kind is now **stored**. It no longer follows from the payloads (a build carries a chassis too),
  and the old reason against storing it (a rewrite changing the payloads) doesn't arise: a car is
  never turned into a build or back.
- Stored under a new key, `suspos_garage_v3`; `suspos_garage_v2` is kept read-only as the migration
  source, as v1 was *(builder's call)*.

### 2. The current car

A persisted `currentCarId` (its own small key, *builder's call*) says which car folder the live tune
belongs to. It is set by loading a car (its chassis), by NEW CAR / SAVE CAR, and by DECODE's "new
car". It is cleared when that car is deleted. Nothing else changes it: editing the live chassis does
not, so the car you're on is still that car, now **edited**. The folder shows that the live chassis
differs from the saved one (`partDiffers(…,'ch')`), with UPDATE CAR to write it into the car in place
— the owner's "same car after an edit" rule. A fresh install, or after the current car is deleted,
has no current car.

### 3. The garage panel

Top to bottom *(builder's call: layout, within today's drawer and phone tab)*:

- **Save row:** the name box, then SAVE BUILD (a build in the current car's folder, or in BUILDS when
  there is no current car) and SAVE CAR (a new car folder from the live chassis, with the live tune
  as its first build, named by the box; it becomes the current car). SAVE CHASSIS goes: a car with
  no builds is SAVE CAR followed by deleting the build, which no one needs; NEW CAR on its own was
  considered and folded in. *(builder's call)*
- **Filter:** ALL · CARS · BUILDS, with counts; search and sort as today. Search matches a car by its
  own text or any of its builds'.
- **FACTORY:** unchanged.
- **CARS:** one card per car, the current car first and marked. A card shows name, chassis summary
  and auto-tags (the chassis chips today's car entries show), the edited state with UPDATE CAR when
  it is the current car and the live chassis differs, and LOAD CAR (loads the chassis, makes it
  current; one undo step). It opens to list its builds.
- **A build row** (in a folder or in BUILDS): name, auto-tags (the build chips today), LOAD, COPY
  CODE, ↺ (rewrite from the live tune, keeping its folder; `madeOn` becomes the live chassis), move
  (to another car or to BUILDS), notes, tags, delete (two taps, as today).
- **BUILDS:** the generic builds, as rows.
- **DNA** keeps its MY DNA drawer and is not listed here (as today).

### 4. Loading a build

- **Made on the car you're on** (`madeOn` present and `partDiffers(live, {ch: madeOn}, 'ch')` false):
  LOAD lands directly, exactly as LOAD BUILD does today (`garageLoadBuild`: one undo step, DNA link
  from the build's `dna`).
- **Made on another chassis:** LOAD opens SHARE on LOAD CODE with the build staged as a code from
  the garage — `{ch: madeOn, fe, dr}`, carries chassis, feel and drivetrain, the build's tier — with
  CHASSIS unticked so you keep your car, and every matching row as for a pasted code. APPLY SELECTED
  is the load (one undo step); DISCARD leaves everything. *(builder's call: reuse the LOAD CODE
  picker rather than a second one in the garage.)*
- **No `madeOn`** (a migrated build-only entry): loads directly as today, no matching.
- Loading a build never changes the current car.

### 5. Saving and codes

- SAVE BUILD and ↺ stamp `madeOn` with the live chassis, `tier` with the current tier, and `dna` as
  today.
- A build's COPY CODE sends `madeOn` as the code's chassis (the chassis bit set), so a code from the
  garage is matched like one from SHARE. A build without `madeOn` sends no chassis, as today. A car's
  COPY CODE sends its chassis with its most recent build, or the chassis alone when it has none
  *(builder's call)*.
- **LOAD CODE's TO GARAGE** saves the code as a build *(builder's call)*: with CHASSIS ticked, as a
  new car folder holding it (the code's chassis is a car you didn't have); without, as a generic
  build in BUILDS with the code's chassis as its `madeOn`. The parts left unticked come from your
  live tune, as today's merge does. It never changes the current car.

### 6. DECODE → SAVE TO GARAGE

Step 2 of DECODE gets SAVE TO GARAGE beside IMPORT TUNE, with a destination: **this car** (default;
shown as "BUILDS" when there is no current car), **new car**, or **BUILDS**. It saves the tune IMPORT
TUNE would give — `decodedFe` over the live fe, `decodedDr` when the alignment was typed — as a build
named by a box (default "Decoded {date}"), with the live chassis as `madeOn` (DECODE reads its spring
rates against the live weight and bias, so that is the car the numbers describe). "New car" also
makes a car folder from the live chassis and makes it current. Nothing in the live tune changes;
the button reads SAVED ✓ as IMPORT TUNE reads IMPORTED ✓. Available in every tier that has DECODE.
*(builder's call: the box and the three-way pick.)*

### 7. Migration and backup

- **Entries** (`suspos_garage_v2` → `v3`, once, and on RESTORE of an older file):
  - car entry → a car `{ch}` plus one build in it named as the entry, `madeOn` = its chassis, and the
    entry's tier, tags, notes and dates on both;
  - chassis-only → a car with no builds;
  - build-only → a generic build with no `madeOn` (loads as today);
  - dna → unchanged; empty (corrupt, no payload) → kept as `kind:'empty'`, still a delete-only card
    under ALL, so its name and notes aren't lost *(builder's call)*.
  - Ids: the car keeps the entry's id; a build made from a car entry gets a fresh unique one.
- **BACKUP** writes the v3 records, with kinds CARS (each car with its builds), BUILDS (generic) and
  DNA; **RESTORE** reads v3 files, and v2 / legacy files through the migration, replacing the ticked
  kinds as today. Restoring CARS without BUILDS keeps your generic builds, and vice versa.
- `currentCarId` is not in backups (per device, like the live tune).

## Testing

- **Migration:** every v2 shape (car, chassis, build, dna, empty, a legacy-file import) to v3, with
  names, tags, notes, tiers and dates kept, ids unique, and a second run changing nothing.
- **Loading:** a build on its own car loads directly (equal to today's LOAD BUILD); on a car with a
  different chassis it stages LOAD CODE with CHASSIS unticked and APPLY equals `mergeMatched` of the
  build; one without `madeOn` loads directly.
- **Current car:** set only by LOAD CAR, SAVE CAR and DECODE's new car; cleared on delete; the
  edited state follows `partDiffers`; UPDATE CAR writes the live chassis into the car and leaves its
  builds' `madeOn` alone.
- **Codes:** a build's COPY CODE carries `madeOn` with the chassis bit; TO GARAGE with and without
  CHASSIS; a migrated build-only entry's code is an old code.
- **DECODE:** SAVE TO GARAGE to each destination saves exactly IMPORT TUNE's tune, changes nothing
  live, and only "new car" changes the current car.
- **Backup:** v3 round trip; a v2 file and a legacy file restore through the migration; partial
  kinds keep the rest.
- **Browser:** the panel at every tier, desktop and phone; `smoke.mjs` opens the garage with a
  migrated v2 list and loads a build on another car into LOAD CODE.

## Docs to update

PERSISTENCE.md (the v3 records, `currentCarId`, migration, backup format), CODEC.md (a garage
build's code carries `madeOn`), the glossary's `garage`, `backup`, `share-code` and `tune-check`, the
garage tutorial step (TUTORIALS.md, "SAVE CHASSIS …"), HINTS.md (the garage panel's words),
CODE_MAP.md (the entry model banner, new functions), HISTORY.md, KNOWN_ISSUES.md if a limitation
remains.

## Left to the builder

- Function names, the exact card layout and copy (in the house style; HINTS.md quotes it).
- The tutorial step's new wording.
- Whether a car card opens by default when it is the current car.

## Calls made after approval (for the owner to check)

1. The kind becomes a stored field, under a new key `suspos_garage_v3` (v2 kept read-only).
2. A persisted current car, changed only by LOAD CAR, SAVE CAR, DECODE's new car, or deleting it; an
   edited chassis shows UPDATE CAR rather than switching cars.
3. SAVE CHASSIS goes; SAVE CAR makes a folder with the live tune as its first build.
4. A build on another chassis loads through the LOAD CODE picker (CHASSIS unticked), not a second
   picker in the garage. "Another chassis" is `partDiffers` on the chassis part.
5. A car's COPY CODE sends its chassis with its most recent build.
6. TO GARAGE: CHASSIS ticked → a new car with the build; unticked → a generic build.
7. DECODE's SAVE TO GARAGE: destinations this car / new car / BUILDS, a name box, the live chassis as
   the build's car.
8. Empty (corrupt) entries are carried over as delete-only cards, as today.
