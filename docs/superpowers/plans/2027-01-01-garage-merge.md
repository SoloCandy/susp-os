# Garage Two-Tab Fix and MERGE Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two open tabs stop overwriting each other's garage, and RESTORE can merge a backup without removing anything.

**Architecture:** `usePersist` gains an opt-in that applies function updates to what is stored rather than to the tab's own copy, and follows
other tabs through the `storage` event. MERGE is one pure function, `mergeInto`, beside `restoreInto`; the RESTORE panel's preview and its
button both read its result.

**Tech Stack:** single-file `index.html` (React 18, in-browser Babel, no build), Node suites that slice it, Playwright smoke test.

**Spec:** `docs/superpowers/specs/2027-01-01-garage-merge-design.md`

## Global Constraints

- PR 1 (Tasks 1–2) is branch `garage-two-tabs` from `origin/main`. Its first commit adds the spec and this plan. PR 2 (Tasks 3–4) is branch
  `garage-merge`, from `origin/main` once PR 1 has merged. Never commit to `main`. `git fetch origin main` before every commit.
- Docs change in the same commit as the behaviour. No line numbers or drifting counts in docs.
- Before each commit, every suite: `f=0; for t in tests/*.js; do node "$t" || { echo "FAILED: $t"; f=1; }; done; [ $f = 0 ]`.
- Before each PR: `node tests/browser/smoke.mjs`, and `../parity.sh`, reporting its verdict. `solver.js` must not change.
- The tag is exactly `from backup`. New visible text has no em dashes. Text greys are `T_MUTED` or lighter.
- No change to the backup file format, share codes, or any existing storage key's shape.

## Review Focus

1. Storage is full in tab A with an edit on screen, and tab B saves: A's edit must stay on screen (Task 1).
2. Tab A edits an entry tab B deleted: it must not come back (Task 2).
3. Two builds that differ only in typed MANUAL alignment: both kept, not one dropped as a duplicate (Task 3).
4. An old v2 backup whose migrated ids clash with unrelated entries of yours: every entry kept, each build in its own car (Task 3).
5. An incoming car that matched one of yours, while an unrelated car of yours holds its incoming id: its builds go to the match (Task 3).

---

## PR 1: two tabs

### Task 1: `usePersist` follows the stored value

**Files:**
- Modify: `index.html` (`usePersist`)
- Test: `tests/tests-history.js` (`mkHost`, and a new section after "a full browser storage")

**Interfaces:**
- Produces: `usePersist(key, initial, repair, shared=false) → [val, set, trySet]`. With `shared` false, nothing changes.

- [x] **Step 1: Extend the harness.** `mkHost(stored, store = new Map(Object.entries(stored || {})))` so two hosts can share one store.
  Pass stubs for `useEffect` (runs its callback on first render only) and `window` (`addEventListener` / `removeEventListener`) into the
  `new Function`, and return `hear(key)`, which calls the captured `storage` listener with `{key}`.

- [x] **Step 2: Write the failing tests**, in a section `two tabs on one store (shared)`

```js
const tabs = stored => { const s = new Map(Object.entries(stored || {})); return [mkHost(null, s), mkHost(null, s)]; };
const R = h => h.render('g', [], undefined, true);
const list = v => JSON.stringify(v);

t('a save in each tab keeps both', () => {
  const [a, b] = tabs(); const A = R(a), B = R(b);
  A[2](l => ['a', ...l]); B[2](l => ['b', ...l]);
  assert(list(a.stored('g')) === '["b","a"]', list(a.stored('g')));
  A[1](l => ['c', ...l]);                                   // the plain setter too
  assert(list(a.stored('g')) === '["c","b","a"]', list(a.stored('g')));
});
t('another tab\'s write reaches this one, and is not written back', () => {
  const [a, b] = tabs(); R(a); R(b)[2](() => ['b']);
  const before = a.writes(); a.hear('g');
  assert(list(R(a)[0]) === '["b"]' && a.writes() === before, 'not taken, or echoed');
});
t('what another tab wrote is repaired as at load', () => {
  const [a, b] = tabs(); const fix = l => l.map(x => x.toUpperCase());
  const A = a.render('g', [], fix, true); R(b)[2](() => ['b']);
  A[1](l => ['a', ...l]);
  assert(list(a.stored('g')) === '["a","B"]', list(a.stored('g')));
});
t('an edit storage refused stays on screen when the other tab saves', () => {
  const [a, b] = tabs({ g: '["x"]' }); const A = R(a), B = R(b);
  a.limit(3); A[1](l => ['edit', ...l]);
  B[2](l => ['b', ...l]); a.hear('g');
  assert(list(R(a)[0]) === '["edit","x"]', list(R(a)[0]));
  a.limit(Infinity); A[1](l => ['more', ...l]);
  assert(a.stored('g').includes('edit') && a.stored('g').includes('more'), 'the edit went');
});
t('a missing or unreadable stored value leaves this tab\'s list', () => {
  for (const raw of [null, '[bad', '{"a":1}']) {
    const s = new Map([['g', '["x"]']]), h = mkHost(null, s), H = R(h);
    raw === null ? s.delete('g') : s.set('g', raw);
    h.hear('g'); H[1](l => ['y', ...l]);
    assert(list(h.stored('g')) === '["y","x"]', `${raw}: ${list(h.stored('g'))}`);
  }
});
t('not shared: unchanged, the tab\'s own copy wins', () => {
  const [a, b] = tabs(); const A = a.render('g', []), B = b.render('g', []);
  A[1](l => ['a', ...l]); B[1](l => ['b', ...l]);
  assert(list(a.stored('g')) === '["b"]', list(a.stored('g')));
});
```

  `writes()` is a per-host count of successful `setItem` calls.

- [x] **Step 3: Run** `node tests/tests-history.js`. Expected: the first three new tests fail; every older test passes. The
  other three already hold and must keep holding.

- [x] **Step 4: Implement.** Two refs: `lastRaw`, the string this tab last read or successfully wrote, and `unsaved`, true after any write that
  threw and kept its value, false after one that succeeded. A function update's base is `latest.current` unless all of these hold:
  `shared`; not `unsaved`; the stored string is non-null and differs from `lastRaw`; it parses to the same type as `initial` (array or
  object). Then the base is that value through `mergeDefaults` and `repair`, as at load. One effect, always called, adds the `storage`
  listener only when `shared`. For this key it re-reads storage by the same rule, sets state and `lastRaw`, and never writes. A `trySet`
  refused for quota changes neither ref. Say in the comment why a value set skips all this: the migrations replace the list on purpose.

- [x] **Step 5: Run** `node tests/tests-history.js`. Expected: `0 failed`.

- [x] **Step 6: Commit** `GARAGE: usePersist can follow what other tabs store`

### Task 2: the garage uses it

**Files:**
- Modify: `index.html` (`records`' `usePersist` call, `garageReduce`, the RESTORE button's `onConfirm`)
- Modify: `docs/PERSISTENCE.md`, `docs/CODE_MAP.md`, `docs/KNOWN_ISSUES.md`, `docs/HISTORY.md`
- Test: `tests/tests-garage-folders.js`, `tests/browser/smoke.mjs`

**Interfaces:**
- Consumes: `usePersist`'s fourth argument.
- Produces: `tryRecords(list => list)` as the only way RESTORE writes, which Task 4 reuses.

- [x] **Step 1: Write the failing unit tests**, in "garage actions"

```js
t('a build for a car that is gone goes to BUILDS', () => {
  const save = M.garageReduce([], { type: 'saveBuild', name: 'b', carId: 1, ch: {}, fe: {}, dr: {} }, 50).records[0];
  assert(save.carId === null, 'saved into a missing car');
  const moved = M.garageReduce([rec(3, 'build')], { type: 'moveBuild', id: 3, carId: 1 }, 50).records[0];
  assert(moved.carId === null, 'moved into a missing car');
});
t('editing an entry that is gone does not bring it back', () => {
  for (const a of [{ type: 'rename', name: 'x' }, { type: 'notes', notes: 'x' }, { type: 'addTag', tag: 'x' },
    { type: 'rewriteBuild', ch: {}, fe: {}, dr: {} }])
    same(M.garageReduce([rec(3, 'build')], { ...a, id: 9 }, 50).records, [rec(3, 'build')], a.type);
});
```

  Move the `rec` helper above that section. The second test already passes; it pins the behaviour.

- [x] **Step 2: Add the smoke case** `pro · horizon · desktop · two tabs keep each other's garage saves`, seeded with `garage: 'v3'`. It needs two
  pages in one browser context; `browser.newPage()` makes a separate context each time, so open the second with `page.context().newPage()`.
  Checks: SAVE BUILD "from A" in the first and "from B" in the second, and storage holds both; the first page's garage shows "from B"
  without a reload; delete "from B" in the second, rename "from A" in the first, and "from B" stays gone; after a reload
  of both, each lists the same entries.

- [x] **Step 3: Run** `node tests/tests-garage-folders.js` and `SMOKE_ONLY='two tabs' node tests/browser/smoke.mjs`. Expected: the first new unit
  test and the smoke case fail.

- [x] **Step 4: Implement.** Pass `true` as the fourth argument for `GARAGE_V3_KEY`. In `garageReduce`, `saveBuild` and `moveBuild` use
  `carId` only if the list holds a car with that id, else `null`. RESTORE calls `tryRecords(list => …)` and runs `restoreInto` on that `list`,
  taking `currentCarId` from the same result.

- [x] **Step 5: Run** both again. Expected: `0 failed`, and the smoke case passes.

- [x] **Step 6: Docs.** PERSISTENCE: the `shared` rule beside "The checked write". CODE_MAP: `usePersist`'s paragraph. KNOWN_ISSUES: the spec's
  "Known limit", and that the live tune and layouts are still last-write-wins across tabs. HISTORY: the bug and its cause. Run
  `node tests/tests-docs.js`.

- [x] **Step 7: Commit** `GARAGE: a save in one tab no longer drops another tab's`, then run the PR checks and open PR 1.

---

## PR 2: MERGE

### Task 3: `mergeInto`

**Files:**
- Modify: `index.html` (after `restoreInto`, before `// Auto-tags: DERIVED`)
- Test: `tests/tests-garage-folders.js` (new section after "BACKUP and RESTORE"; add both names to `FOLDER_NAMES`)

**Interfaces:**
- Consumes: `groupOfIn`, `uniqueIds`, `parseBackup` output (ids unique, every record normalized).
- Produces: `const MERGE_TAG='from backup'` and
  `mergeInto(records, incoming, sel) → {records, counts:{cars:{added,differs,same}, builds:{added,differs,same}}, updated}`.
  `counts` go by `groupOfIn(incoming)`, as BACKUP's do, so a build filed in a car counts under `cars`.
  `updated` is how many of your entries took a name, tag, notes or folder. Pure: neither input is changed.

- [x] **Step 1: Write the failing tests**

```js
section('MERGE');
const ALL2 = { cars: true, builds: true };
const file = list => M.parseBackup(JSON.parse(JSON.stringify(M.backupOf(list.map(M.normalizeRecord), ALL2))));
const merge = (mine, inc, sel = ALL2) => M.mergeInto(mine.map(M.normalizeRecord), file(inc), sel);
const named = (r, n) => r.records.find(x => x.name === n);
const hz = v => ({ fe: { ...M.DEF_FE, rideStiffness: v } });

t('a phone\'s and a PC\'s builds end up in the one car', () => {
  const r = merge([rec(1, 'car'), rec(5, 'build', { carId: 1 })], [rec(1, 'car'), rec(2, 'build', { carId: 1 })]);
  same(r.records.map(x => x.id).sort(), [1, 2, 5], 'ids');
  assert(named(r, 'r2').carId === 1 && named(r, 'r5').carId === 1, 'a build left its car');
  same(r.counts, { cars: { added: 1, differs: 0, same: 1 }, builds: { added: 0, differs: 0, same: 0 } }, 'a filed build counts under CARS');
});
t('a different tune keeps both, tags the incoming one and leaves yours alone', () => {
  const mine = [rec(1, 'build', hz(2))], r = merge(mine, [rec(1, 'build', { ...hz(3), updatedAt: 9 })]);
  same(r.records.find(x => x.id === 1), M.normalizeRecord(mine[0]), 'yours');
  const other = r.records.find(x => x.id !== 1);
  assert(other.fe.rideStiffness === 3, 'the incoming tune went'); same(other.tags, ['from backup'], 'tag');
});
t('the same file twice adds nothing', () => {
  const inc = [rec(1, 'car', { ch: { ...liveCh(), weight: 3333 } }), rec(2, 'build', { carId: 1, ...hz(3) }), rec(3, 'build', { notes: 'b' })];
  const one = merge([rec(1, 'car'), rec(2, 'build', { carId: 1, ...hz(2) }), rec(3, 'build', { notes: 'a' })], inc);
  const two = merge(one.records, inc);
  same(two.records, one.records, 'records'); assert(two.updated === 0, 'updated ' + two.updated);
});
t('PC to phone to PC settles at the two versions', () => {
  const pc = [rec(1, 'build', { ...hz(3), updatedAt: 9 })], phone = [rec(1, 'build', hz(2))];
  const p1 = merge(phone, pc).records, c1 = merge(pc, p1).records;
  assert(c1.length === 2 && merge(p1, c1).records.length === 2, 'copies grew');
  assert(!c1.find(x => x.fe.rideStiffness === 3).tags.includes('from backup'), 'the tag spread to the original');
});
t('same tune: newer name, both tags, the notes there are', () => {
  const r = merge([rec(1, 'build', { name: 'old', tags: ['a'] })], [rec(1, 'build', { name: 'new', tags: ['b', 'from backup'], notes: 'n', updatedAt: 9 })]);
  assert(r.records.length === 1 && r.updated === 1, 'not one entry');
  same([r.records[0].name, r.records[0].tags, r.records[0].notes], ['new', ['a', 'b'], 'n'], 'fields');
});
t('conflicting notes keep both', () => assert(merge([rec(1, 'build', { notes: 'a' })], [rec(1, 'build', { notes: 'b' })]).records.length === 2, 'notes lost'));
t('fields share codes leave out still count', () => {
  const dr = o => ({ dr: { ...M.DEF_DR, ...o } });
  assert(merge([rec(1, 'build', dr({}))], [rec(1, 'build', dr({ alignManual: true, alignManCamberF: -2.7 }))]).counts.builds.differs === 1, 'MANUAL alignment ignored');
});
t('an absent field is its default, except where absence means something', () => {
  const { alignBase, ...noBase } = M.DEF_DR, { bumpRatio, ...noBump } = M.DEF_FE;
  assert(merge([rec(1, 'build', { fe: { ...M.DEF_FE } })], [rec(1, 'build', { fe: noBump })]).counts.builds.same === 1, 'a default read as a change');
  assert(merge([rec(1, 'build', { dr: { ...M.DEF_DR } })], [rec(1, 'build', { dr: noBase })]).counts.builds.differs === 1, 'an old alignment read as baseline');
  const old = { madeOn: undefined, fe: { rideBottomG: 2 } }, now = { madeOn: undefined, fe: { rideBottomG: 2, schemaV: 3 } };
  assert(merge([rec(1, 'build', old)], [rec(1, 'build', now)]).counts.builds.differs === 1, 'an unconverted target read as the converted one');
});
t('a matched car\'s builds go to your car, whatever holds the incoming id', () => {
  const r = merge([rec(5, 'car', { name: 'other', createdAt: 99 }), rec(8, 'car', { createdAt: 50 })], [rec(5, 'car', { createdAt: 50 }), rec(6, 'build', { carId: 5 })]);
  assert(named(r, 'r6').carId === 8, 'filed in ' + named(r, 'r6').carId);
});
t('a changed chassis: new builds go with the added car, yours stay', () => {
  const r = merge([rec(1, 'car'), rec(2, 'build', { carId: 1 })], [rec(1, 'car', { ch: { ...liveCh(), weight: 3333 } }), rec(2, 'build', { carId: 1 }), rec(3, 'build', { carId: 1 })]);
  const copy = r.records.find(x => x.kind === 'car' && x.id !== 1);
  assert(copy.tags.includes('from backup') && named(r, 'r3').carId === copy.id && named(r, 'r2').carId === 1, 'folders');
});
t('a car you deleted comes back with its build in it', () => {
  const r = merge([rec(2, 'build')], [rec(1, 'car'), rec(2, 'build', { carId: 1 })]);
  assert(r.records.length === 2 && named(r, 'r2').carId === 1 && r.updated === 1, 'not refiled');
});
t('same name and chassis saved on two devices is one folder', () => {
  const r = merge([rec(1, 'car', { name: 'M' })], [rec(2, 'car', { name: 'M' }), rec(3, 'build', { carId: 2 })]);
  assert(r.records.length === 2 && named(r, 'r3').carId === 1, 'two folders');
});
t('old backups whose migrated ids clash lose nothing', () => {
  const e = (id, name, weight) => ({ id, name, ch: { ...liveCh(), weight }, fe: { ...M.DEF_FE }, dr: { ...M.DEF_DR }, createdAt: id, updatedAt: id });
  const r = M.mergeInto(M.migrateGarageV2([e(1, 'X', 3000), e(5, 'Y', 3100)]), M.parseBackup({ version: 2, entries: [e(2, 'Z', 3200), e(5, 'Y', 3100)] }), ALL2);
  assert(r.records.length === 6 && new Set(r.records.map(x => x.id)).size === 6, 'lost or clashing');
  const z = r.records.filter(x => x.name === 'Z');
  assert(z.find(x => x.kind === 'build').carId === z.find(x => x.kind === 'car').id, 'Z\'s build is in another car');
});
t('ticks, unreadable entries, and a build whose car is not in the file', () => {
  const inc = [...file([rec(1, 'car'), rec(2, 'build', { carId: 1 })]), M.normalizeRecord(rec(3, 'build', { carId: 77 })), M.normalizeRecord({ id: 9, kind: 'zz' })];
  const r = M.mergeInto([], inc, { cars: false, builds: true });
  same(r.records.map(x => [x.id, x.carId]), [[3, null]], 'records');
});
t('a merge of a big garage stays fast', () => {
  const many = (from, n) => [...Array(n)].map((_, i) => rec(from + i, 'build'));
  const a = many(1e6, 600).map(M.normalizeRecord), b = file(many(1e6 + 300, 600)), t0 = Date.now();
  assert(M.mergeInto(a, b, ALL2).records.length === 900, 'count');
  assert(Date.now() - t0 < 200, `took ${Date.now() - t0} ms`);
});
```

- [x] **Step 2: Run** `node tests/tests-garage-folders.js`. Expected: the MERGE section fails, the rest passes.

- [x] **Step 3: Implement `mergeInto`**, in this order, which the tests alone don't settle:
  1. Index your records by kind and `createdAt`. Candidates always come from **your** list as it was, never from entries this merge added.
  2. Take the ticked cars first, then the ticked builds (`groupOfIn(incoming)`).
  3. Among an entry's candidates with the same payload and no notes conflict, prefer one whose notes are equal, else take the first.
     If found, count `same` and update a copy of yours: its `updatedAt` becomes the later of the two. Otherwise count `differs` if there
     were candidates at all, `added` if not.
  4. Give added entries ids with `uniqueIds([...yours, ...added])`, so yours never move. Map every incoming car id to the id it ended up
     under, matched or added. Then set folders from that map, `null` when the id isn't in it. Never use an incoming `carId` directly.
  5. Return added entries first, then yours in their order.

  Payload comparison is a deep equality over the union of keys, numbers within 1e-9, each side filled from its `DEF_*` with the spec's
  three fields defaulting to `null`. Comment why `partDiffers` isn't used: it compares share-code parts, which leave out MANUAL alignment.

- [x] **Step 4: Run** it again. Expected: `0 failed`.

- [x] **Step 5: Commit** `GARAGE: mergeInto, a backup added without removing anything`

### Task 4: MERGE in the RESTORE panel

**Files:**
- Modify: `index.html` (RESTORE panel, `hints.restore`, the `backup` glossary entry)
- Modify: `docs/HINTS.md`, `docs/PERSISTENCE.md`, `docs/CODE_MAP.md`
- Test: `tests/browser/smoke.mjs`

**Interfaces:**
- Consumes: `mergeInto`, `MERGE_TAG`, `tryRecords(list => list)`.

- [x] **Step 1: Write the smoke cases**, desktop and `NARROW`: `RESTORE merges, and REPLACE still replaces`. Seed a car, a build in it and a generic
  build. Choose a file holding the same car, that build with another `rideStiffness`, a new generic build and one `{kind:'zz'}`. Checks:
  - MERGE is selected (`aria-pressed="true"`), and the panel reads `Your garage goes from 3 to 5 entries. Nothing is removed.`,
    `1 differs from yours` and `1 entry in the file can't be read and is skipped.`
  - One tap on MERGE closes the dialog. Storage holds 5 entries and exactly one tagged `from backup`. `suspos_car_v1` and the tune are unchanged.
  - Searching the garage for `from backup` shows that one build.
  - The same file again: MERGE is disabled and the panel reads `Everything in this backup is already here.`
  - REPLACE selected: the old "Ticked groups replace yours" text and the two-tap RESTORE button. After both taps storage holds the file's
    3 readable entries.
  - At 375 px nothing in the dialog is wider than it.

  In `fullProblems`, run the restore check twice: MERGE with one tap, and REPLACE with two. Both must show the not-saved line and change nothing.

- [x] **Step 2: Run** `SMOKE_ONLY='RESTORE merges' node tests/browser/smoke.mjs` and `SMOKE_ONLY='full browser storage' …`. Expected: both fail.

- [x] **Step 3: Implement.** State `restoreHow`, `'merge'` or `'replace'`, back to `'merge'` whenever a file is chosen or the panel opens. Two `.tog`
  buttons with `aria-pressed` under the "This backup holds…" line. Under REPLACE, today's rows, summary and `ConfirmBtn` are untouched.
  Under MERGE the rows and lines are the spec's, all from one `mergeInto(records, restoreData, restoreSel)`; lines with a count of 0 are left
  out and singulars read correctly. The button runs `mergeInto` again inside `tryRecords(list => …)`, shows `NotSaved` on refusal, and never
  calls `setCurrentCarId`. Add `restoreHow` to the dependencies of the effect that clears `notSaved`. The tab hint becomes:

  > Loads garage entries from a backup file. MERGE adds what you don't have and removes nothing. REPLACE swaps the ticked groups for the file's, for good, so it takes two taps. The current tune is not touched.

- [x] **Step 4: Run** both again. Expected: pass. Then look at the panel in a browser at desktop and phone width.

- [x] **Step 5: Docs.** PERSISTENCE "Backup file format": both choices and the merge rules, and why `createdAt` and not `id`. HINTS: the new hint and
  lines. CODE_MAP: `mergeInto` beside `restoreInto`, `ConfirmBtn`'s note, and what the suites cover. Glossary: MERGE, REPLACE, the tag, and
  that deleted entries come back. `grep -rn "Ticked groups" docs index.html` for leftovers. Run `node tests/tests-docs.js`.

- [x] **Step 6: Commit** `RESTORE: MERGE keeps both devices' saves`, run the PR checks, mark the spec and this plan built, and open PR 2.
