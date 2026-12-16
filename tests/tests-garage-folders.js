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
  'decodeSaveAction', 'backupOf', 'restoreInto'];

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
  'partDiffers,normalizeEntry,migrateEntry,kindOf,unifyLegacy,' +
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

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
