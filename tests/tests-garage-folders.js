// SUSP.OS — car-folder garage tests (cars hold their builds; builds carry the car they were made on)
// Run with: node tests/tests-garage-folders.js
// No dependencies required.
//
// LIKE tests-share.js, THIS FILE READS index.html. The garage's rules are pure functions under the
// `── GARAGE folders ──` banner, beside the v2 entry model they migrate from; a mirrored copy would
// keep passing the day the app's own rules moved.
//
// What it guards:
//   1. Records and the v2 → v3 migration: every saved thing survives, ids stay unique, a second
//      run changes nothing, and BACKUP files of every age parse.
//   2. The garage actions (garageReduce): what each writes, and that only SAVE CAR and deleting
//      the current car change which car you're on.
//   3. Loading: a build on its own car loads directly; on another chassis it goes through matching.
//   4. Codes in and out, DECODE's destination, BACKUP / RESTORE never orphaning a build.
//
// If the slice() markers below stop matching, index.html has been reorganised — fix the
// markers rather than deleting the test.

const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const slice = (a, b) => {
  const i = src.indexOf(a), j = src.indexOf(b, i);
  if (i < 0 || j < 0 || j <= i) throw new Error(`index.html slice failed: "${a}" .. "${b}"`);
  return src.slice(i, j);
};
const FOLDER_NAMES = ['normalizeRecord', 'migrateGarageV2', 'uniqueIds', 'parseBackup', 'GARAGE_V3_KEY',
  'garageReduce', 'carEdited', 'buildLoadMode', 'buildAsCode', 'recordCode', 'importAsRecords',
  'backupOf', 'restoreInto', 'mergeInto', 'MERGE_TAG', 'garageGroupOf', 'dropGarageV2',
  'dnaAsBuild', 'dnaRecordAsBuild', 'convertSavedDna', 'GARAGE_GROUPS', 'dnaRetireStep',
  'factoryBuilds', 'FACTORY_BUILD_DESC', 'dnaCodeAsPending'];

const M = new Function(
  slice('// ── colour meanings ──', 'const KG_TO_LB=') + '\n' +
  slice('const DEF_CH=', 'const BRAKE_BIAS_SCALE=') + '\n' +
  slice('const GAME_MODE_ENC=', 'const CODEC_FIELDS=') + '\n' +
  slice('const KG_TO_LB=', 'const arbRowMeta=') + '\n' +
  slice('const fmtSigned=', '\n') + '\n' +
  slice('// ── Share mode matching ──', 'const mergeDefaults=') + '\n' +
  slice('const DNA_ARCHETYPES=', 'const Hint=') + '\n' +
  slice('// ── Section visibility', '// Every preset authors damping') + '\n' +
  slice('// ── GARAGE entry model', '// Auto-tags: DERIVED') + '\n' +
  slice('const CODEC_FIELDS=', 'const sanitizeTune=') + '\n' +
  slice('const sanitizeTune=', '\nconst useTwoTap') + '\n' +
  'return{DEF_CH,DEF_FE,DEF_DR,CARRY_BIT,encodeTune,decodeTune,sanitizeTune,mergeTune,mergeMatched,carriesOf,' +
  'partDiffers,normalizeEntry,migrateEntry,kindOf,unifyLegacy,SHARE_PART_IDS,applyDNA,DNA_ARCHETYPES,decodeDNA,' +
  FOLDER_NAMES.map(n => `${n}:typeof ${n}==='undefined'?undefined:${n}`).join(',') + '};'
)();

let pass = 0, fail = 0;
const t = (name, fn) => {
  try { fn(); pass++; console.log(`  ✓  ${name}`); }
  catch (e) { fail++; console.log(`  ✗  ${name}\n       ${e.message}`); }
};
const section = s => console.log(`\n── ${s} ──`);
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
const need = (...names) => { const m = names.filter(n => M[n] === undefined); if (m.length) throw new Error('not defined: ' + m.join(', ')); };
const same = (a, b, what) => assert(JSON.stringify(a) === JSON.stringify(b), `${what}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`);

const N = 1700000000000;
const carEntry = (id = N, o = {}) => ({ id, name: 'Supra', ch: { weight: 3300 }, fe: { rideStiffness: 2.4 }, dr: { buildType: 'track' },
  tier: 'pro', tags: ['a'], notes: 'n', createdAt: 1, updatedAt: 2, ...o });

section('records and the v2 migration');
t('car entry splits into a car and its build', () => {
  need('migrateGarageV2');
  const out = M.migrateGarageV2([carEntry()]);
  assert(out.length === 2, `${out.length} records`);
  const [car, b] = out;
  assert(car.id === N && car.kind === 'car' && car.name === 'Supra' && car.tier === 'pro', 'car ' + JSON.stringify(car));
  same([car.tags, car.notes, car.createdAt, car.updatedAt], [['a'], 'n', 1, 2], 'car meta');
  assert(car.ch.weight === 3300, 'car weight ' + car.ch.weight);
  assert(b.kind === 'build' && b.carId === N && b.name === 'Supra' && b.id !== N, 'build ' + JSON.stringify({ ...b, madeOn: 0, fe: 0, dr: 0 }));
  assert(b.madeOn.weight === 3300 && b.fe.rideStiffness === 2.4 && b.dr.buildType === 'track', 'build payload');
  same([b.tier, b.tags, b.notes, b.createdAt, b.updatedAt], ['pro', ['a'], 'n', 1, 2], 'build meta');
});
t('chassis-only becomes an empty car', () => {
  need('migrateGarageV2');
  const out = M.migrateGarageV2([{ id: N, name: 'c', ch: { weight: 3000 } }]);
  assert(out.length === 1 && out[0].kind === 'car' && out[0].ch.weight === 3000, JSON.stringify(out));
});
t('build-only becomes a generic build without madeOn', () => {
  need('migrateGarageV2');
  const out = M.migrateGarageV2([{ id: N, name: 'b', fe: { rideStiffness: 2 }, dr: {} }]);
  assert(out.length === 1 && out[0].kind === 'build' && out[0].carId === null && !('madeOn' in out[0]), JSON.stringify(out));
});
t('dna stays dna', () => {
  need('migrateGarageV2');
  const dna = { name: 'D', axes: { platform: 2 } };
  const out = M.migrateGarageV2([{ id: N, name: 'D', dna }]);
  assert(out.length === 1 && out[0].kind === 'dna', JSON.stringify(out));
  same(out[0].dna, dna, 'dna');
});
t('empty stays a delete-only record', () => {
  need('migrateGarageV2');
  const out = M.migrateGarageV2([{ id: N, name: 'x', notes: 'keep me' }]);
  assert(out.length === 1 && out[0].kind === 'empty' && out[0].name === 'x' && out[0].notes === 'keep me', JSON.stringify(out));
});
t('ids stay unique', () => {
  need('migrateGarageV2', 'uniqueIds');
  const out = M.uniqueIds(M.migrateGarageV2([carEntry(N), carEntry(N + 1), carEntry(N + 2)]));
  const ids = out.map(r => r.id);
  assert(new Set(ids).size === ids.length, 'ids ' + ids);
  same(out.filter(r => r.kind === 'car').map(r => r.id), [N, N + 1, N + 2], 'car ids');
});
t('migration is idempotent', () => {
  need('migrateGarageV2');
  const v2 = [carEntry(), { id: N + 5, name: 'b', fe: {}, dr: {} }], before = JSON.stringify(v2);
  same(M.migrateGarageV2(v2), M.migrateGarageV2(v2), 'two runs');
  assert(JSON.stringify(v2) === before, 'input mutated');
});
t('parseBackup reads v3, v2 and legacy files', () => {
  need('migrateGarageV2', 'parseBackup');
  const recs = M.uniqueIds(M.migrateGarageV2([carEntry()]));
  same(M.parseBackup(JSON.parse(JSON.stringify({ version: 3, records: recs }))), recs, 'v3');
  same(M.parseBackup({ version: 2, entries: [carEntry()] }), M.uniqueIds(M.migrateGarageV2([carEntry()].map(M.normalizeEntry))), 'v2');
  const leg = M.parseBackup({ garage: [{ id: 1, name: 'g', ch: {} }], builds: [{ id: 2, name: 'b', fe: {}, dr: {} }] });
  assert(leg && leg.filter(r => r.kind === 'car').length === 1 && leg.filter(r => r.kind === 'build' && r.carId === null).length === 1,
    'legacy ' + JSON.stringify(leg && leg.map(r => r.kind)));
  assert(M.parseBackup([]) === null && M.parseBackup({}) === null, 'junk not null');
});

t('a v3 backup with a damaged version still restores', () => {
  need('parseBackup');
  const records = [{ id: 1, kind: 'car', name: 'c', ch: { weight: 3000 } }];
  for (const version of ['3', undefined, 4]) {
    const got = M.parseBackup(version === undefined ? { records } : { version, records });
    assert(Array.isArray(got) && got.length === 1 && got[0].kind === 'car', 'version ' + version + ': ' + JSON.stringify(got));
  }
});

t('the old garage is dropped only once the new one holds it', () => {
  // Arguments are the raw localStorage strings: suspos_garage_v3, then suspos_garage_v2.
  need('dropGarageV2');
  const v2 = JSON.stringify([{ id: 1, name: 'Supra', ch: { weight: 3300 } }]);
  const v3 = JSON.stringify([{ id: 1, kind: 'car', name: 'Supra', ch: { weight: 3300 } }]);
  assert(M.dropGarageV2(v3, v2) === true, 'saved and read back: drop');
  assert(M.dropGarageV2(null, v2) === false, 'not converted yet: keep');
  assert(M.dropGarageV2(v3, null) === false, 'nothing to drop');
  assert(M.dropGarageV2('[]', v2) === false, 'new garage empty while the old holds entries: keep it');
  assert(M.dropGarageV2('[]', '[]') === true, 'both empty: drop');
  assert(M.dropGarageV2('{oops', v2) === false, 'new garage unreadable: keep');
  assert(M.dropGarageV2('{"a":1}', v2) === false, 'new garage not a list: keep');
  assert(M.dropGarageV2(v3, '{oops') === true, 'old copy unreadable, new one holds the garage: drop');
});

section('garage actions');
const CH = { weight: 3300 }, FE = { rideStiffness: 2.4 }, DR = { buildType: 'track' };
const T = 1800000000000;
const red = (records, action, now = T) => { need('garageReduce'); return M.garageReduce(records, action, now); };
const saved = () => red([], { type: 'saveCar', name: 'Supra', ch: CH, fe: FE, dr: DR, tier: 'pro' });
t('saveCar makes the current car with its first build', () => {
  const r = saved();
  assert(r.records.length === 2, `${r.records.length} records`);
  const car = r.records.find(x => x.kind === 'car'), b = r.records.find(x => x.kind === 'build');
  assert(car && b && car.id !== b.id, 'ids ' + JSON.stringify(r.records.map(x => x.id)));
  assert(r.currentCarId === car.id, 'currentCarId ' + r.currentCarId);
  assert(car.ch.weight === 3300 && car.name === 'Supra' && car.tier === 'pro', 'car');
  assert(b.carId === car.id && b.madeOn.weight === 3300 && b.fe.rideStiffness === 2.4 && b.dr.buildType === 'track', 'build');
  assert(car.createdAt === T && b.updatedAt === T, 'dates');
});
t('saveBuild files into the given car or BUILDS', () => {
  const r0 = saved(), carId = r0.currentCarId;
  const r1 = red(r0.records, { type: 'saveBuild', name: 'B2', ch: CH, fe: FE, dr: DR, tier: 'intermediate', carId }, T + 5);
  const b = r1.records[0];
  assert(b.kind === 'build' && b.carId === carId && b.name === 'B2' && b.madeOn.weight === 3300, 'into car ' + JSON.stringify(b.carId));
  const r2 = red(r1.records, { type: 'saveBuild', name: 'G', ch: CH, fe: FE, dr: DR, tier: 'intermediate', carId: null }, T + 6);
  assert(r2.records[0].carId === null, 'into BUILDS');
  assert(new Set(r2.records.map(x => x.id)).size === r2.records.length, 'ids unique');
  assert(r2.records[0].name === 'G' && red([], { type: 'saveBuild', name: '  ', ch: CH, fe: FE, dr: DR, carId: null }).records[0].name === 'Untitled', 'blank name');
});
t('updateCar leaves the builds\' madeOn alone', () => {
  const r0 = saved();
  const r1 = red(r0.records, { type: 'updateCar', id: r0.currentCarId, ch: { weight: 3500 }, tier: 'intermediate' }, T + 9);
  const car = r1.records.find(x => x.kind === 'car'), b = r1.records.find(x => x.kind === 'build');
  assert(car.ch.weight === 3500 && car.tier === 'intermediate' && car.updatedAt === T + 9, 'car ' + car.ch.weight);
  assert(b.madeOn.weight === 3300 && b.updatedAt === T, 'build touched');
});
t('rewriteBuild keeps its folder and restamps madeOn', () => {
  const r0 = saved(), b0 = r0.records.find(x => x.kind === 'build');
  // An old build may still hold the DNA it came from; a rewrite drops it (DNA is retired).
  const old = r0.records.map(x => x.id === b0.id ? { ...x, dna: { name: 'D' } } : x);
  const b1 = red(old, { type: 'rewriteBuild', id: b0.id, ch: { weight: 3100 }, fe: { rideStiffness: 3 }, dr: DR, tier: 'beginner' }, T + 3).records.find(x => x.id === b0.id);
  assert(b1.carId === b0.carId && b1.madeOn.weight === 3100 && b1.fe.rideStiffness === 3 && b1.tier === 'beginner' && b1.updatedAt === T + 3, 'rewrite');
  assert(!('dna' in b1), 'dna kept after a rewrite');
});
t('moveBuild refiles it', () => {
  const r0 = saved(), b0 = r0.records.find(x => x.kind === 'build');
  assert(red(r0.records, { type: 'moveBuild', id: b0.id, carId: null }).records.find(x => x.id === b0.id).carId === null, 'to BUILDS');
});
t('deleting a car keeps its builds', () => {
  const r0 = saved(), carId = r0.currentCarId;
  const r1 = red(r0.records, { type: 'saveBuild', name: 'B2', ch: CH, fe: FE, dr: DR, carId }, T + 1);
  const r2 = red(r1.records, { type: 'deleteCar', id: carId, currentCarId: carId });
  assert(!r2.records.some(x => x.kind === 'car'), 'car still there');
  const bs = r2.records.filter(x => x.kind === 'build');
  assert(bs.length === 2 && bs.every(x => x.carId === null && x.madeOn.weight === 3300), JSON.stringify(bs.map(x => x.carId)));
  assert('currentCarId' in r2 && r2.currentCarId === null, 'current car not cleared');
  const r3 = red(r1.records, { type: 'deleteCar', id: carId, currentCarId: 12345 });
  assert(!('currentCarId' in r3), 'a non-current car changed the current car');
});
t('rename, notes, tags and delete', () => {
  const r0 = saved(), id = r0.records[1].id;
  let r = red(r0.records, { type: 'rename', id, name: '  ' }).records;
  assert(r.find(x => x.id === id).name === 'Untitled', 'blank rename');
  r = red(r, { type: 'notes', id, notes: 'hi' }).records;
  r = red(r, { type: 'addTag', id, tag: 'x' }).records;
  r = red(r, { type: 'addTag', id, tag: 'x' }).records;
  assert(r.find(x => x.id === id).notes === 'hi', 'notes');
  same(r.find(x => x.id === id).tags, ['x'], 'tags');
  r = red(r, { type: 'removeTag', id, tag: 'x' }).records;
  same(r.find(x => x.id === id).tags, [], 'removeTag');
  assert(red(r, { type: 'delete', id }).records.length === 1, 'delete');
});
t('carEdited follows the chassis part', () => {
  need('carEdited');
  const car = { kind: 'car', ch: { ...M.DEF_CH, weight: 3300 } };
  assert(M.carEdited(car, { ...M.DEF_CH, weight: 3300 }) === false, 'equal reads edited');
  assert(M.carEdited(car, { ...M.DEF_CH, weight: 3301 }) === true, 'weight +1 reads unedited');
});
t('a car saved with fewer chassis fields reads as LOAD CAR leaves it', () => {
  need('carEdited', 'buildLoadMode');
  const car = { kind: 'car', ch: { weight: 3300 } };
  assert(M.carEdited(car, { ...M.DEF_CH, weight: 3300 }) === false, 'just loaded, reads edited');
  assert(M.buildLoadMode({ madeOn: { weight: 3300 }, fe: {}, dr: {} }, { ...M.DEF_CH, weight: 3300, frontBias: M.DEF_CH.frontBias + 4 }) === 'match',
    'a chassis field the build left out is compared at its default');
});
t('nothing else changes the current car', () => {
  const r0 = saved(), carId = r0.currentCarId, b = r0.records.find(x => x.kind === 'build');
  const acts = [{ type: 'saveBuild', name: 'x', ch: CH, fe: FE, dr: DR, carId }, { type: 'updateCar', id: carId, ch: CH },
    { type: 'rewriteBuild', id: b.id, ch: CH, fe: FE, dr: DR }, { type: 'moveBuild', id: b.id, carId: null },
    { type: 'delete', id: b.id }, { type: 'rename', id: carId, name: 'n' }, { type: 'notes', id: carId, notes: '' },
    { type: 'addTag', id: carId, tag: 't' }, { type: 'removeTag', id: carId, tag: 't' }, { type: 'add', records: [] }];
  const moved = acts.filter(a => 'currentCarId' in red(r0.records, a));
  assert(moved.length === 0, 'changed it: ' + moved.map(a => a.type));
});

const liveCh = () => ({ ...M.DEF_CH, weight: 3300 });
const rec = (id, kind, o = {}) => ({ id, kind, name: 'r' + id, tags: [], notes: '', createdAt: id, updatedAt: id,
  ...(kind === 'car' ? { ch: liveCh() } : kind === 'build' ? { carId: null, madeOn: liveCh(), fe: {}, dr: {} } : kind === 'dna' ? { dna: { name: 'd', axes: {} } } : {}), ...o });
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

section('loading a build');
const bld = o => ({ id: 1, kind: 'build', name: 'b', carId: null, madeOn: liveCh(), fe: { ...M.DEF_FE, rideStiffness: 2.4 }, dr: { ...M.DEF_DR }, tier: 'pro', ...o });
t('load decision follows the chassis part', () => {
  need('buildLoadMode');
  assert(M.buildLoadMode(bld(), liveCh()) === 'direct', 'same chassis');
  assert(M.buildLoadMode(bld(), { ...liveCh(), weight: 3301 }) === 'match', 'weight +1');
  assert(M.buildLoadMode(bld(), { ...liveCh(), useMeasuredNatBal: true, measuredNatBal: 51 }) === 'match', 'a MEASURE reading');
  const b = bld(); delete b.madeOn;
  assert(M.buildLoadMode(b, { ...liveCh(), weight: 2000 }) === 'direct', 'no madeOn');
});
t('a build made in another game goes through matching, so you keep your game', () => {
  need('buildLoadMode');
  const h = bld({ fe: { ...M.DEF_FE, gameMode: 'horizon' } });
  assert(M.buildLoadMode(h, liveCh(), 'horizon') === 'direct', 'same chassis, same game');
  assert(M.buildLoadMode(h, liveCh(), 'beamng') === 'match', 'same chassis, BeamNG');
  assert(M.buildLoadMode(h, liveCh(), 'motorsport') === 'match', 'same chassis, Motorsport');
  const noGame = bld({ fe: { rideStiffness: 2.4 } });
  assert(M.buildLoadMode(noGame, liveCh(), 'beamng') === 'direct', 'a build with no game of its own');
  const noMade = bld({ fe: { ...M.DEF_FE, gameMode: 'horizon' } }); delete noMade.madeOn;
  assert(M.buildLoadMode(noMade, liveCh(), 'beamng') === 'direct', 'no madeOn: nothing to match against');
});
t('buildAsCode stages what the build holds', () => {
  need('buildAsCode');
  const c = M.buildAsCode(bld({ madeOn: { weight: 3100 } }));
  assert(c.tune.ch.weight === 3100 && c.tune.ch.wheelbase === M.DEF_CH.wheelbase, 'ch ' + c.tune.ch.weight);
  assert(c.tune.fe.rideStiffness === 2.4 && c.tune.fe.targetSpeed === M.DEF_FE.targetSpeed, 'fe');
  assert(c.tune.dr.buildType === M.DEF_DR.buildType, 'dr');
  assert(c.carries === 7 && c.tier === 'pro', `carries ${c.carries} tier ${c.tier}`);
  const cur = { ch: liveCh(), fe: { ...M.DEF_FE }, dr: { ...M.DEF_DR } };
  const sel = { ...Object.fromEntries(M.SHARE_PART_IDS.map(id => [id, true])), ch: false };
  const out = M.mergeMatched(cur, c.tune, sel, {}, null);
  same(out.ch, cur.ch, 'CHASSIS unticked keeps the live chassis');
  assert(out.fe.rideStiffness === 2.4, 'the build arrives');
});

t('a build loaded through matching gets the same legacy fixes as a pasted code', () => {
  // A v2 car entry from before dampBalMode still carries settleMode/settleBias; stageCode runs
  // sanitizeTune, so the garage's staging must too, or APPLY drops TIME SYNC and its bias.
  need('buildAsCode');
  const fe = { rideStiffness: 2.4, settleMode: true, settleBias: 20 };
  const c = M.buildAsCode(bld({ madeOn: { weight: 3100 }, fe }));
  const ref = M.sanitizeTune({ ch: { ...M.DEF_CH, weight: 3100 }, fe: { ...M.DEF_FE, ...fe }, dr: { ...M.DEF_DR } });
  assert(ref.fe.dampBalMode === 'sync', 'reference: sanitizeTune migrates settleMode (' + ref.fe.dampBalMode + ')');
  assert(c.tune.fe.dampBalMode === 'sync' && c.tune.fe.dampingBias === ref.fe.dampingBias,
    `staged ${c.tune.fe.dampBalMode}/${c.tune.fe.dampingBias}, sanitizeTune ${ref.fe.dampBalMode}/${ref.fe.dampingBias}`);
  same(c.tune, ref, 'staged tune is the sanitized tune');
});

section('codes in and out');
const dec = code => M.decodeTune(code);
const carried = code => M.carriesOf(dec(code).meta?.carries);
t('a build\'s code carries the chassis it was made on', () => {
  need('recordCode');
  const b = bld({ madeOn: { ...liveCh(), weight: 3100 } });
  const code = M.recordCode(b, [b], liveCh(), M.DEF_DR);
  assert(carried(code) === 7, 'carries ' + carried(code));
  assert(dec(code).ch.weight === 3100, 'ch.weight ' + dec(code).ch.weight);
  assert(Math.abs(dec(code).fe.rideStiffness - 2.4) < 1e-6, 'fe');
});
t('a migrated build-only entry\'s code is an old code', () => {
  need('recordCode');
  const b = bld(); delete b.madeOn;
  const code = M.recordCode(b, [b], { ...liveCh(), weight: 2000 }, M.DEF_DR);
  assert((carried(code) & M.CARRY_BIT.ch) === 0, 'chassis bit set: ' + carried(code));
  assert((carried(code) & M.CARRY_BIT.fe) && (carried(code) & M.CARRY_BIT.dr), 'fe/dr bits: ' + carried(code));
});
t('a car\'s code takes its newest build', () => {
  need('recordCode');
  const car = { id: 10, kind: 'car', name: 'c', ch: { ...liveCh(), weight: 3600 }, tier: 'pro' };
  const on = { ...liveCh(), weight: 3600 };
  const old = bld({ id: 11, carId: 10, madeOn: on, fe: { ...M.DEF_FE, rideStiffness: 2.0 }, updatedAt: 1 });
  const nu = bld({ id: 12, carId: 10, madeOn: on, fe: { ...M.DEF_FE, rideStiffness: 3.0 }, updatedAt: 2 });
  const other = bld({ id: 13, carId: 99, fe: { ...M.DEF_FE, rideStiffness: 4.0 }, updatedAt: 3 });
  const code = M.recordCode(car, [car, old, nu, other], liveCh(), M.DEF_DR);
  assert(carried(code) === 7 && dec(code).ch.weight === 3600, 'car chassis ' + dec(code).ch.weight);
  assert(Math.abs(dec(code).fe.rideStiffness - 3.0) < 1e-6, 'newest build ' + dec(code).fe.rideStiffness);
  const lone = M.recordCode(car, [car], liveCh(), M.DEF_DR);
  assert(carried(lone) === M.CARRY_BIT.ch, 'chassis alone carries ' + carried(lone));
});
t('a car\'s code never pairs its chassis with a build made on another', () => {
  // After UPDATE CAR, or a MOVE of a build from elsewhere, the newest build may not be made on the
  // car's chassis: sending it with the car's chassis would make the receiver match it wrongly.
  need('recordCode');
  const car = { id: 10, kind: 'car', name: 'c', ch: { ...liveCh(), weight: 3600 }, tier: 'pro' };
  const mine = bld({ id: 11, carId: 10, madeOn: { ...liveCh(), weight: 3600 }, fe: { ...M.DEF_FE, rideStiffness: 2.0 }, updatedAt: 1 });
  const before = bld({ id: 12, carId: 10, madeOn: { ...liveCh(), weight: 3100 }, fe: { ...M.DEF_FE, rideStiffness: 3.0 }, updatedAt: 2 });
  const moved = bld({ id: 13, carId: 10, fe: { ...M.DEF_FE, rideStiffness: 4.0 }, updatedAt: 3 }); delete moved.madeOn;
  const code = M.recordCode(car, [car, mine, before, moved], liveCh(), M.DEF_DR);
  assert(Math.abs(dec(code).fe.rideStiffness - 2.0) < 1e-6, 'took a build made elsewhere: ' + dec(code).fe.rideStiffness);
  const none = M.recordCode(car, [car, before, moved], liveCh(), M.DEF_DR);
  assert(carried(none) === M.CARRY_BIT.ch && dec(none).ch.weight === 3600, 'no build on its chassis: chassis alone, carries ' + carried(none));
});
t('TO GARAGE with and without CHASSIS', () => {
  need('importAsRecords');
  const merged = { ch: { ...liveCh(), weight: 3900 }, fe: { ...M.DEF_FE, rideStiffness: 2.2 }, dr: { ...M.DEF_DR } };
  const sel = { ch: true, fe: true, dr: true };
  const withCh = M.importAsRecords(merged, sel, 'pro', 'Imported x', T);
  assert(withCh.length === 2, `${withCh.length} records`);
  const car = withCh.find(r => r.kind === 'car'), b = withCh.find(r => r.kind === 'build');
  assert(car && b && b.carId === car.id && car.id !== b.id, 'build not in its car');
  assert(car.ch.weight === 3900 && b.madeOn.weight === 3900 && b.fe.rideStiffness === 2.2 && b.tier === 'pro' && b.name === 'Imported x', 'payload');
  const without = M.importAsRecords(merged, { ...sel, ch: false }, null, 'Imported y', T);
  assert(without.length === 1 && without[0].kind === 'build' && without[0].carId === null && without[0].madeOn.weight === 3900, JSON.stringify(without.map(r => [r.kind, r.carId])));
  assert(!('tier' in without[0]), 'tier invented');
  const chOnly = M.importAsRecords(merged, { ch: true, fe: false, dr: false }, null, 'z', T);
  assert(chOnly.length === 1 && chOnly[0].kind === 'car', 'CHASSIS alone: ' + JSON.stringify(chOnly.map(r => r.kind)));
  const r = red([], { type: 'add', records: withCh });
  assert(!('currentCarId' in r) && r.records.length === 2, 'TO GARAGE changed the current car');
});

t('a car added with a taken id keeps its build', () => {
  need('importAsRecords');
  const have = [{ id: T, kind: 'build', name: 'mine', carId: null, fe: {}, dr: {}, tags: [], notes: '', createdAt: T, updatedAt: T }];
  const merged = { ch: liveCh(), fe: { ...M.DEF_FE }, dr: { ...M.DEF_DR } };
  const sel = { ch: true, fe: true, dr: true };
  const out = red(have, { type: 'add', records: M.importAsRecords(merged, sel, null, 'x', T) }).records;
  const car = out.find(r => r.kind === 'car'), b = out.find(r => r.kind === 'build' && r.name === 'x');
  assert(new Set(out.map(r => r.id)).size === 3, 'ids ' + out.map(r => r.id));
  assert(b.carId === car.id, `build points at ${b.carId}, its car is ${car.id}`);
  assert(out.find(r => r.name === 'mine').id === T, 'the kept record moved');
});

section('BACKUP and RESTORE');
const mine = () => [rec(1, 'car'), rec(2, 'build', { carId: 1 }), rec(3, 'build'), rec(4, 'dna'), rec(5, 'empty')];
const ALL3 = { cars: true, builds: true };
t('backup groups by folder', () => {
  need('backupOf');
  const ids = sel => M.backupOf(mine(), sel).records.map(r => r.id);
  assert(M.backupOf(mine(), ALL3).version === 3, 'version');
  same(ids({ cars: true, builds: false }), [1, 2], 'CARS carries a car and its builds');
  same(ids({ cars: false, builds: true }), [3], 'BUILDS: the generic ones');
  same(ids(ALL3), [1, 2, 3], 'an empty record, or a stray DNA, never travels');
  same(M.GARAGE_GROUPS.map(g => g.key), ['cars', 'builds'], 'two groups: DNA is retired');
});
t('restore never orphans', () => {
  need('restoreInto');
  const file = [rec(10, 'car'), rec(11, 'build', { carId: 10 }), rec(12, 'build')];
  const r1 = M.restoreInto(mine(), file, { cars: true, builds: false, dna: false }, 1);
  assert(r1.currentCarId === null, 'current car replaced but still current: ' + r1.currentCarId);
  same(r1.records.map(r => r.id).sort((a, b) => a - b), [3, 4, 5, 10, 11], 'CARS only keeps your generic builds, DNA and empty');
  assert(r1.records.find(r => r.id === 11).carId === 10, 'the restored build left its car');
  const keptInReplaced = [rec(1, 'car'), rec(2, 'build', { carId: 1 }), rec(3, 'build', { carId: 1 })];
  // A build filed in a car the restore replaces, kept because BUILDS was left unticked, would point
  // at nothing: build 3 is generic in the file's eyes only if its car survives.
  const r2 = M.restoreInto([...keptInReplaced, rec(7, 'build', { carId: 99 })], file, { cars: true, builds: false, dna: false }, 7);
  assert(r2.records.every(r => r.kind !== 'build' || r.carId === null || r2.records.some(c => c.kind === 'car' && c.id === r.carId)), 'orphan: ' + JSON.stringify(r2.records.map(r => [r.id, r.carId])));
  const r3 = M.restoreInto(mine(), file, { cars: false, builds: true, dna: false }, 1);
  assert(r3.currentCarId === 1, 'current car dropped by a BUILDS restore');
});
t('restoring CARS replaces the builds filed in your cars too', () => {
  // What the glossary and PERSISTENCE now say: CARS is cars plus their builds, as BACKUP counts it.
  need('restoreInto');
  const newer = rec(9, 'build', { carId: 1 });
  const r = M.restoreInto([...mine(), newer], [rec(10, 'car')], { cars: true, builds: false, dna: false }, null);
  assert(!r.records.some(x => x.id === 2 || x.id === 9), 'a build filed in a replaced car survived');
  assert(r.records.some(x => x.id === 3), 'your generic build went');
});
t('restore keeps ids unique', () => {
  need('restoreInto');
  const file = [rec(3, 'car'), rec(4, 'build', { carId: 3 })];
  const r = M.restoreInto(mine(), file, { cars: true, builds: false, dna: false }, null);
  const ids = r.records.map(x => x.id);
  assert(new Set(ids).size === ids.length, 'ids ' + ids);
  const car = r.records.find(x => x.kind === 'car'), b = r.records.find(x => x.kind === 'build' && x.name === 'r4');
  assert(b.carId === car.id, `restored build points at ${b.carId}, its car is ${car.id}`);
  assert(r.records.some(x => x.id === 3 && x.kind === 'build'), 'your build 3 moved');
});
t('restore of a big garage stays fast', () => {
  // Your 600 builds in BUILDS, BUILDS ticked, and a file whose builds are all filed in cars: each
  // of your records asks "does the file have any BUILDS?" and gets no early answer.
  need('restoreInto');
  const yours = [...Array(600)].map((_, i) => rec(1e6 + i, 'build'));
  const file = [...Array(20)].flatMap((_, c) => [rec(2e6 + c * 100, 'car'),
    ...[...Array(30)].map((_, b) => rec(2e6 + c * 100 + b + 1, 'build', { carId: 2e6 + c * 100 }))]);
  const t0 = Date.now();
  const r = M.restoreInto(yours, file, { cars: false, builds: true, dna: false }, null);
  const ms = Date.now() - t0;
  assert(r.records.length === 600, 'records ' + r.records.length);
  assert(ms < 40, `took ${ms} ms for 600 + 620 records`);
});
t('a kind the file has none of is never replaced', () => {
  need('restoreInto');
  const r = M.restoreInto(mine(), [rec(20, 'build')], ALL3, 1);
  assert(r.records.some(x => x.id === 1) && r.records.some(x => x.id === 2) && r.currentCarId === 1, 'your cars went');
  assert(!r.records.some(x => x.id === 3) && r.records.some(x => x.id === 20), 'BUILDS not replaced');
});

t('BACKUP and RESTORE ticks are always the group keys', () => {
  // Opening BACKUP reset its ticks with the old kind names, so CARS and BUILDS were silently left out.
  const writes = [...src.matchAll(/(?:setExportSel|setRestoreSel)\(\{[^}]*\}|const\[(?:exportSel|restoreSel),\w+\]=useState\([^)]*\)/g)].map(m => m[0]);
  const bad = writes.filter(w => !/GARAGE_GROUPS|allGroups/.test(w));
  assert(bad.length === 0, 'literal tick sets: ' + bad.join(' | '));
});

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
t('a car of yours the file knows by date is not also matched by name', () => {
  // The file's own copy of your car was renamed since, and a second car of that name and chassis was saved.
  const inc = [rec(1, 'car', { name: 'street', updatedAt: 9 }), rec(10, 'car', { name: 'Supra' }), rec(11, 'build', { carId: 10 })];
  const r = merge([rec(1, 'car', { name: 'Supra' }), rec(2, 'build', { carId: 1 })], inc);
  const supra = named(r, 'Supra');
  assert(supra && supra.id !== 1 && named(r, 'r11').carId === supra.id, 'the second folder was folded into the first');
  same(merge(r.records, inc).records, r.records, 'a second merge');
});
t('one car of yours takes in one car of the file by name', () => {
  const inc = [rec(10, 'car', { name: 'M' }), rec(11, 'car', { name: 'M' }), rec(12, 'build', { carId: 11 })];
  const r = merge([rec(1, 'car', { name: 'M' })], inc);
  assert(r.records.filter(x => x.kind === 'car').length === 2 && named(r, 'r12').carId !== 1, 'two folders became one');
  same(merge(r.records, inc).records, r.records, 'a second merge');
});
t('a build of yours whose car is missing is not taken in by another car', () => {
  const r = merge([rec(3, 'build', { carId: 10 })], [rec(10, 'car'), rec(4, 'build', { carId: 10 })]);
  assert(named(r, 'r3').carId === null && named(r, 'r4').carId === 10 && r.updated === 0, 'adopted');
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
t('notes one file entry gave yours are not dropped for the next one\'s', () => {
  // Two entries of the file match the same one of yours, which had no notes: the first fills them in.
  const inc = [rec(1, 'build', { notes: 'x' }), rec(2, 'build', { createdAt: 1, notes: 'y' })];
  const r = merge([rec(1, 'build')], inc);
  same(r.records.map(x => x.notes).sort(), ['x', 'y'], 'notes');
  same(merge(r.records, inc).records, r.records, 'a second merge');
});
t('a part a build was saved without is not a part at its defaults', () => {
  // LOAD BUILD leaves the live tune alone where the build has none: no fe, no chassis, no alignment.
  const full = { fe: { ...M.DEF_FE }, dr: { ...M.DEF_DR }, madeOn: { ...M.DEF_CH } };
  for (const k of ['fe', 'dr', 'madeOn'])
    assert(merge([rec(1, 'build', full)], [rec(1, 'build', { ...full, [k]: undefined })]).counts.builds.differs === 1, k);
  const old = Object.fromEntries(Object.entries(M.DEF_DR).filter(([k]) => k !== 'alignBase'));
  const older = Object.fromEntries(Object.entries(old).filter(([k]) => !k.startsWith('align')));
  assert(merge([rec(1, 'build', { dr: old })], [rec(1, 'build', { dr: older })]).counts.builds.differs === 1, 'no alignment read as AUTO');
});
t('neither list is changed', () => {
  const mine = [rec(1, 'build')].map(M.normalizeRecord), inc = file([rec(1, 'build', { name: 'new', tags: ['b'], notes: 'n', updatedAt: 9 })]);
  const before = JSON.stringify([mine, inc]);
  M.mergeInto(mine, inc, ALL2);
  assert(JSON.stringify([mine, inc]) === before, 'an input changed');
});
t('a merge of a big garage stays fast', () => {
  const many = (from, n) => [...Array(n)].map((_, i) => rec(from + i, 'build'));
  const a = many(1e6, 600).map(M.normalizeRecord), b = file(many(1e6 + 300, 600)), t0 = Date.now();
  assert(M.mergeInto(a, b, ALL2).records.length === 900, 'count');
  assert(Date.now() - t0 < 1000, `took ${Date.now() - t0} ms`);
});

section('DNA becomes a build');
t('an archetype becomes a build made on the default car', () => {
  need('dnaAsBuild');
  for (const a of M.DNA_ARCHETYPES) {
    const b = M.dnaAsBuild(a), ref = M.applyDNA(M.DEF_CH, M.DEF_FE, M.DEF_DR, a);
    same(b.madeOn, M.DEF_CH, a.name + ' madeOn');
    same(b.fe, ref.fe, a.name + ' fe'); same(b.dr, { ...ref.dr, alignBase: 'street' }, a.name + ' dr');   // a DNA has no alignment: its Build Type's, as before id 137
    assert(M.buildLoadMode({ ...b, kind: 'build' }, { ...M.DEF_CH, weight: 4000 }) === 'match', a.name + ' on another car');
    assert(M.buildLoadMode({ ...b, kind: 'build' }, { ...M.DEF_CH }, M.DEF_FE.gameMode) === 'direct', a.name + ' on the default car');
    assert(M.buildLoadMode({ ...b, kind: 'build' }, { ...M.DEF_CH }, 'beamng') === 'match', a.name + ' on the default car in BeamNG');
  }
});
t('a saved DNA keeps its name, notes, tags and dates', () => {
  need('dnaRecordAsBuild');
  const b = M.dnaRecordAsBuild({ id: 7, kind: 'dna', name: 'Mine', dna: M.DNA_ARCHETYPES[2], tags: ['x'], notes: 'n', createdAt: 1, updatedAt: 2 });
  assert(b.id === 7 && b.name === 'Mine' && b.notes === 'n' && b.createdAt === 1 && b.updatedAt === 2, JSON.stringify(b).slice(0, 200));
  same(b.tags, ['x'], 'tags');
  assert(b.kind === 'build' && b.carId === null && b.tier === 'pro' && !('dna' in b), `kind ${b.kind} carId ${b.carId} tier ${b.tier} dna ${'dna' in b}`);
  same(b.madeOn, M.DEF_CH, 'madeOn');
});
t('a partial or old DNA still converts', () => {
  need('dnaAsBuild');
  for (const d of [{ axes: { platformHz: 9 } }, { v: 1, name: 'old', axes: {} }, {}]) {
    const b = M.dnaAsBuild(d);
    assert(b && typeof b.fe === 'object' && typeof b.dr === 'object' && typeof b.madeOn === 'object', JSON.stringify(d));
  }
});
t('a backup\'s DNAs read as builds', () => {
  need('dnaRecordAsBuild');
  const v3 = M.parseBackup({ version: 3, records: [{ id: 9, kind: 'dna', name: 'd', dna: M.DNA_ARCHETYPES[0] }] });
  assert(v3.length === 1 && v3[0].kind === 'build' && v3[0].name === 'd', 'v3 ' + JSON.stringify(v3.map(r => r.kind)));
  const v2 = M.parseBackup({ version: 2, entries: [{ id: 3, name: 'd', dna: M.DNA_ARCHETYPES[0] }] });
  assert(v2.length === 1 && v2[0].kind === 'build', 'v2 ' + JSON.stringify(v2.map(r => r.kind)));
});
t('saved DNAs convert once and the originals are kept', () => {
  need('convertSavedDna');
  const d = { id: 4, kind: 'dna', name: 'My DNA', dna: M.DNA_ARCHETYPES[1], tags: [], notes: '', createdAt: 4, updatedAt: 4 };
  const car = { id: 1, kind: 'car', name: 'c', ch: liveCh(), tags: [], notes: '', createdAt: 1, updatedAt: 1 };
  const b = { id: 9, kind: 'build', name: 'b', carId: null, fe: {}, dr: {}, tags: [], notes: '', createdAt: 9, updatedAt: 9 };
  const out = M.convertSavedDna([car, d, b]);
  same(out.records.map(r => [r.id, r.kind]), [[1, 'car'], [4, 'build'], [9, 'build']], 'order and ids');
  same(out.retired, [d], 'the original, as it was');
  same(out.records[0], car, 'others untouched'); same(out.records[2], b, 'others untouched');
  const again = M.convertSavedDna(out.records);
  same(again.retired, [], 'nothing left to convert');
  same(again.records, out.records, 'a second run changes nothing');
});
t('a DNA met after the conversion converts too, its original kept', () => {
  // dnaRetireStep(garage list, kept originals or null when suspos_dna_retired_v1 is absent) →
  // {records: the list to write or null, kept: the originals to write or null}.
  need('dnaRetireStep');
  const d1 = { id: 4, kind: 'dna', name: 'A', dna: M.DNA_ARCHETYPES[0] }, d2 = { id: 5, kind: 'dna', name: 'B', dna: M.DNA_ARCHETYPES[1] };
  const car = { id: 1, kind: 'car', name: 'c', ch: liveCh() };
  const first = M.dnaRetireStep([car, d1], null);
  assert(first.records && first.records[1].kind === 'build', 'first run converts');
  same(first.kept, [d1], 'first run keeps the original');
  const again = M.dnaRetireStep(first.records, first.kept);
  assert(again.records === null && again.kept === null, 'a second run writes nothing: ' + JSON.stringify(again).slice(0, 120));
  const none = M.dnaRetireStep([car], null);
  assert(none.records === null, 'no DNAs: no garage write'); same(none.kept, [], 'the guard is written even with none');
  const later = M.dnaRetireStep([car, d2], [d1]);
  assert(later.records && later.records[1].kind === 'build', 'an old tab\'s later DNA converts');
  same(later.kept, [d1, d2], 'its original joins the kept ones');
  const retry = M.dnaRetireStep([car, d1], [d1]);
  assert(retry.records && retry.kept === null, 'a garage write that failed is retried, originals not duplicated');
});
t('a backup\'s DNAs restore as builds', () => {
  need('restoreInto');
  const file = M.parseBackup({ version: 3, records: [{ id: 30, kind: 'dna', name: 'shared', dna: M.DNA_ARCHETYPES[0] }] });
  const off = M.restoreInto(mine(), file, { cars: true, builds: false }, null);
  assert(!off.records.some(x => x.name === 'shared') && off.records.some(x => x.id === 3), 'BUILDS unticked still took it, or dropped yours');
  const on = M.restoreInto(mine(), file, { cars: false, builds: true }, null);
  assert(on.records.some(x => x.name === 'shared' && x.kind === 'build' && x.carId === null), 'not restored as a build');
});
t('the archetypes are the factory builds', () => {
  need('factoryBuilds');
  const fb = M.factoryBuilds();
  same(fb.map(b => b.name), M.DNA_ARCHETYPES.map(a => a.name), 'names, in order');
  const DESC = { 'MOMENTUM': 'Firm and flat · near-neutral · carries speed',
    'RALLY / B-ROAD': 'Soft and supple · leans to grip · steady over bumps',
    'GT3': 'Very firm · flat · leans to grip',
    'TAIL-HAPPY RWD': 'Medium springs · leans to oversteer · rotates on the throttle' };
  fb.forEach((b, i) => {
    assert(b.desc === DESC[b.name], `${b.name} desc "${b.desc}"`);
    assert(b.id === 'factory:' + b.name && b.kind === 'build' && b.carId === null && b.tier === 'pro', b.name + ' shape');
    const c = M.dnaAsBuild(M.DNA_ARCHETYPES[i]);
    same({ fe: b.fe, dr: b.dr, madeOn: b.madeOn }, c, b.name + ' is dnaAsBuild of its archetype');
  });
});
// DNA codes made by the app's encodeDNA before it was removed (the GT3 archetype, and a two-axis DNA).
const GT3_CODE = 'DNA-MXx+MzBwZjIxfDEwOkdUM3wxOjMuM3wyOjAuOTZ8Mzo0LjV8NDotMC4wMjV8NTo0NS41fDY6NjN8NzotMTB8ODo1fDk6LTV8MTE6MDIzMTQ=';
const TWO_AXIS_CODE = 'DNA-MXx+ZDlibGdjfDEwOlRXTyUyMEFYSVN8MToyLjR8Mzo2';
t('a DNA code stages as a factory-made build', () => {
  need('dnaCodeAsPending');
  const p = M.dnaCodeAsPending(GT3_CODE);
  assert(p.from === 'dna' && p.name === 'GT3' && p.carries === 7 && p.tier === 'pro', JSON.stringify({ from: p.from, name: p.name, carries: p.carries, tier: p.tier }));
  same(p.tune.ch, M.sanitizeTune({ ch: M.DEF_CH, fe: M.DEF_FE, dr: M.DEF_DR }).ch, 'made on the default car');
  const b = M.dnaAsBuild(M.DNA_ARCHETYPES[2]);
  same(p.tune.fe, M.buildAsCode({ ...b, tier: 'pro' }).tune.fe, 'the GT3 archetype, solved');
  const two = M.dnaCodeAsPending('  dna-' + TWO_AXIS_CODE.slice(4) + ' ');
  assert(two.name === 'TWO AXIS', 'two-axis name ' + two.name);
});
t('a damaged DNA code keeps its own error', () => {
  need('dnaCodeAsPending');
  let err = null;
  try { M.dnaCodeAsPending(GT3_CODE.slice(0, 40)); } catch (e) { err = e; }
  assert(err && err.codec === true, 'no codec error: ' + err);
  assert(err.message === 'This DNA code is damaged or cut short — copy it again from the sender.', err.message);
});
t('a saved DNA read from storage is a build', () => {
  const b = M.normalizeRecord({ id: 6, kind: 'dna', name: 'Stored', dna: M.DNA_ARCHETYPES[3], tags: [], notes: '', createdAt: 6, updatedAt: 6 });
  assert(b.kind === 'build' && b.name === 'Stored' && b.id === 6 && b.carId === null, JSON.stringify(b).slice(0, 160));
  same(b.madeOn, M.DEF_CH, 'made on the default car');
  assert(M.normalizeRecord({ id: 7, kind: 'dna', name: 'x', dna: 'junk' }).kind === 'empty', 'a DNA record without a DNA is corrupt');
});
t('the DNA layer is gone', () => {
  const gone = ['showDnaModal', 'dnaStore', 'dnaDot', 'visDna', 'onImportDna', 'dnaSavedOpen', "'tbDna'", "id:'dna'",
    "id:'dna-priority'", "id:'dna-match'", 'IMPORT AS DNA', 'MY DNA', "title:'Vehicle DNA'", "title:'DNA MATCH'"];
  // The two layout ids stay listed in HIDE_RETIRED (retired, never reused), and nowhere else.
  const retiredLine = src.slice(src.indexOf('const HIDE_RETIRED='), src.indexOf('\n', src.indexOf('const HIDE_RETIRED=')));
  assert(retiredLine.includes("'tbDna'") && retiredLine.includes("'visuals.dna'"), 'tbDna and visuals.dna not retired');
  const rest = src.replace(retiredLine, '');
  const left = [...gone, "'visuals.dna'"].filter(g => rest.includes(g));
  assert(left.length === 0, 'still in index.html: ' + left.join(', '));
});
t('a build forgets the DNA it came from', () => {
  const b = M.normalizeRecord({ id: 1, kind: 'build', fe: {}, dr: {}, dna: { name: 'x' } });
  assert(!('dna' in b), 'dna kept');
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
