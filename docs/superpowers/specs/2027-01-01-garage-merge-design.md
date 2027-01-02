# Garage: two tabs, and MERGE on restore

Date: 2027-01-01. Status: design approved by the owner; both PRs built. Checked against `main` at fe47182.
Two PRs, in this order: the two-tab fix, then MERGE.

## Why

Two ways the garage loses saved work today, both reproduced:

- **Two open tabs.** Save a build in tab A, then one in tab B: after a reload only B's is left. `usePersist` applies each change to the
  tab's own copy of the list and writes the whole list back, so the last tab to write wins. Nothing warns you.
- **RESTORE replaces.** Save on a PC and a phone, move a backup across, and whatever was only on the receiving device goes. The
  screen says so and takes two taps, but it offers no way to keep both.

## Goals

- A garage change in one tab never drops a change made in another.
- RESTORE can bring a backup in without removing anything of yours, and doing it twice adds nothing.

## Non-goals

- Sync, accounts or any server.
- The same fix for other keys. The live tune and the layouts are still last-write-wins across tabs; layouts could opt in later.
- Saying which entries were deleted. A backup can't tell "deleted" from "never had", so MERGE brings deleted ones back.
- The backup reminder, dated filenames, `navigator.storage.persist()`, sharing and a file size limit. Discussed and left for later.
- Any change to share codes, physics or the backup file format. The BeamNG helper is unaffected.

## PR 1: two tabs

An opt-in for `usePersist`, used by `suspos_garage_v3` only.

- **Before a function update** (`set` or `trySet`), the hook reads the stored string. If it isn't the one this tab last read or wrote,
  another tab changed it: the update applies to the stored list, repaired as at load, not to this tab's copy.
- **When another tab writes**, this tab takes the new list and redraws (the `storage` event). It writes nothing in reply.
- **This tab's copy is kept instead** when its own last write failed (storage full or switched off), since the screen then holds edits
  that storage doesn't, and when the stored value is missing or unreadable.
- A value set still replaces everything, which the migrations rely on. RESTORE therefore becomes a function update.
- A build saved or moved into a car another tab has deleted goes to BUILDS.
- An edit to an entry another tab has deleted does nothing. It doesn't bring the entry back.

**Known limit:** if a tab's last write failed, its next one that fits writes that tab's list, over anything another tab saved since. The
storage-full banner is up at that point.

## PR 2: MERGE

### What you see

MERGE is preselected, and REPLACE is today's RESTORE unchanged: same counts, same warning, two taps. MERGE takes one tap, since it
removes nothing.

```
[ MERGE ] [ REPLACE ]
☑ CARS    4 new · 1 differs · 9 already here
☑ BUILDS  2 new · 0 differ · 3 already here

Your garage goes from 31 to 38 entries. Nothing is removed.
1 differs from yours: both kept, the incoming one tagged "from backup".
2 of yours take a newer name, or added tags, notes or a folder.
3 entries in the file can't be read and are skipped.
Entries you deleted here come back if the backup has them.

[CANCEL]  [MERGE]
```

A line whose count is 0 is left out. MERGE is greyed out when it would change nothing.

### Rules

1. **Match.** Same kind and same `createdAt`. Not `id`: ids move when they clash, and two devices that each migrated an old garage can
   hold different builds under one id. A car with no match also matches one of yours with the same name and an identical chassis, one each, and
   never one the file already holds by `createdAt`.
2. **Compare the tune or chassis.** Every stored field counts, including ones share codes leave out (MANUAL alignment). Both sides have
   been through `normalizeRecord`. A missing field reads as its default, except those whose absence means something:
   `schemaV`, `diffCenterOfs`, `alignBase` and `alignManual` read as `null`, and a missing part isn't one at its defaults. `id`, `updatedAt`, tier and folder don't count.
3. **Same tune or chassis:** one entry. It takes the newer name, both sets of tags, and the notes of whichever side has some. `from backup`
   is never added this way.
4. **Different tune or chassis, or both sides have notes and they differ:** yours stays exactly as it is, and the incoming entry is
   added with the tag `from backup`. With several matches of yours, an identical one is looked for first.
5. **No match:** added as it is.
6. **Folders.** Incoming builds follow their car: into yours if it matched, into the added one otherwise. A build you already have stays in
   its folder; if it is in none, it takes the incoming one. A build whose car isn't in the file goes to BUILDS.
7. **Clashing ids** move on the incoming side only.
8. The ticks choose CARS and BUILDS as they do now. The current tune and current car don't change. If storage is full, nothing changes.

Rule 2 corrects the version discussed in chat, which ignored `schemaV`. A build with no chassis can't be converted until it loads, so
the same number can mean different targets under two versions. Ignoring the version could drop one of them as a duplicate.

### What piles up

One extra copy per distinct version, not per merge. The owner chose this over "newer wins", which would drop the older edit when a build was
changed on both devices. Old versions travel: PC → phone → PC leaves the old version on both, tagged on the device that received it.
Searching "from backup" lists them. A copy deleted on one device returns if a later backup still holds it.

## Approaches

| | Approach | Trade-off |
|---|---|---|
| **Two tabs** | **Re-read before each change (picked)** | Nothing is lost while storage works |
| | Only listen for other tabs' writes | A background tab may not have caught up when you save |
| | Lock the garage to one tab | The second tab can't save at all |
| **Same build differs** | **Keep both (picked by the owner)** | Old copies pile up |
| | Newer wins | Loses an edit made on both devices |
| **Label** | **An ordinary tag (picked)** | Searchable, one tap to remove, no format change |
| | In the name | Every kept copy needs renaming |
| | A new field | Needs new UI, and older copies of the app drop it |

## Left to the builder

Exact wording within the style above, and how the MERGE / REPLACE choice is drawn, using the dialog's existing buttons.
