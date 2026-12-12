// SUSP.OS — TERRAIN alignment tests
// Run with: node tests/tests-terrain.js
// No dependencies required.
//
// LIKE tests-build.js, THIS FILE READS index.html: it lifts the real solver, alignment and codec out
// of the app. TERRAIN is the second AUTO alignment (docs/ALIGNMENT.md "TERRAIN"): camber from a
// Rest Camber target with no roll term, slight toe-in, high caster.
//
// 1. Maths — computeAlignment's TERRAIN branch, and CORNER left exactly as it was.
// 2. Storage, share codes, build pick — dr.alignAuto / dr.alignRestTarget (codec ids 129/130).
// 3. Switching modes — alignModePatch, and BEG always reading CORNER.

const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

const slice = (a, b) => {
  const i = src.indexOf(a), j = src.indexOf(b, i);
  if (i < 0 || j < 0) throw new Error(`index.html slice failed: "${a}" .. "${b}"`);
  return src.slice(i, j);
};
// Each name is a getter, so a name the app doesn't define yet fails the test that reads it, not the file.
const NAMES = ['DEF_CH', 'DEF_FE', 'DEF_DR', 'resolveFeEffective', 'solveTune', 'computeAlignment', 'alignOut',
  'alignOfsFrom', 'ALIGN_KEYS', 'alignRound', 'encodeTune', 'decodeTune', 'sanitizeTune', 'SHARE_PARTS',
  'TERRAIN_REST_BY_BUILD', 'TERRAIN_REAR_SHARE', 'TERRAIN_TOE_F', 'TERRAIN_TOE_R', 'TERRAIN_CASTER',
  'restTargetDefOf', 'restTargetOf', 'restTargetCarry', 'BUILD_TYPICAL', 'ALIGN_AUTO_ENC', 'ALIGN_AUTO_DEC',
  'alignModePatch', 'codecSum'];
const M = new Function('localStorage',
  slice('// ── colour meanings ──', 'const arbRowMeta=') + '\n' +
  slice('const DEF_CH=', 'const BRAKE_BIAS_SCALE=') + '\n' +
  slice('const GAME_MODE_ENC=', 'const CODEC_FIELDS=') + '\n' +
  slice('const CODEC_FIELDS=', 'const useTwoTap=') +
  `\nreturn{${NAMES.map(n => `get ${n}(){return ${n};}`).join(',')}};`)({ getItem: () => null });
// SECTION_VIS sits in the UI region no slice loads: read the ALIGNMENT row's field list off the source.
const alignmentSectionFields = () => {
  const m = src.match(/\{key:'alignment',[^\n]*fields:\['dr',\[([^\]]*)\]/);
  if (!m) throw new Error('SECTION_VIS alignment row not found');
  return m[1].split(',').map(k => k.trim().replace(/'/g, ''));
};

let pass = 0, fail = 0;
const t = (name, fn) => {
  try { fn(); pass++; console.log(`  ✓  ${name}`); }
  catch (e) { fail++; console.log(`  ✗  ${name}\n       ${e.message}`); }
};
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const eq = (a, b, what) => ok(Object.is(a, b) || a === b, `${what}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);

const BUILDS = ['street', 'track', 'race', 'drift', 'rally', 'offroad', 'drag'];
const LAYOUTS = ['FWD', 'RWD', 'AWD'];
const chOf = (layout, o = {}) => ({ ...M.DEF_CH, ...o, layout });
const tuneOf = (rollDeg, fHz = 1.8, rHz = 1.8) => ({ fHz, rHz, rollDeg });
const solved = (ch, fe, build, gm = 'horizon') =>
  M.solveTune(ch, M.resolveFeEffective(ch, { ...M.DEF_FE, gameMode: gm, ...fe }, build, null), gm, build, null).tune;
const TERRAIN = (ch, tune, build, rest = null) => M.computeAlignment(ch, tune, ch.layout, build, null, 'terrain', rest);

console.log('\n1. Maths: computeAlignment\'s TERRAIN branch');
t('terrain camber is the rest target whatever the roll', () => {
  for (const roll of [2, 18]) {
    const a = TERRAIN(chOf('AWD'), tuneOf(roll), 'offroad');
    eq(a.recCamberF, -0.3, `roll ${roll} front`); eq(a.recCamberR, 0, `roll ${roll} rear`);
  }
});
t('rally rear follows the front at half', () => {
  const a = TERRAIN(chOf('AWD'), tuneOf(3), 'rally');
  eq(a.recCamberF, -0.8, 'front'); eq(a.recCamberR, -0.4, 'rear');
});
t('FWD front adds 0.3', () => eq(TERRAIN(chOf('FWD'), tuneOf(3), 'offroad').recCamberF, 0, 'FWD front'));
t('a set rest target wins', () => {
  const a = TERRAIN(chOf('RWD'), tuneOf(3), 'rally', -1.2);
  eq(a.recCamberF, -1.2, 'front'); eq(a.recCamberR, -0.6, 'rear');
});
t('toe-in both axles at every bias', () => {
  for (let fb = 1; fb <= 99; fb += 7) for (const fHz of [0.8, 1.8, 3]) {
    const a = TERRAIN(chOf('RWD', { frontBias: fb }), tuneOf(2, fHz), 'offroad');
    ok(a.recToeF > 0 && a.recToeR > 0, `bias ${fb} fHz ${fHz}: toe ${a.recToeF}/${a.recToeR}`);
  }
});
t('caster sits 6–7.2° on a default chassis, FWD 0.5 below RWD', () => {
  for (const b of BUILDS) for (const l of LAYOUTS) {
    const c = TERRAIN(chOf(l), tuneOf(2), b).recCaster;
    ok(c >= 6 && c <= 7.2, `${b} ${l}: caster ${c}`);
  }
  const r = TERRAIN(chOf('RWD'), tuneOf(2), 'offroad').recCaster, f = TERRAIN(chOf('FWD'), tuneOf(2), 'offroad').recCaster;
  ok(Math.abs(r - f - 0.5) < 1e-9, `RWD ${r} vs FWD ${f}`);
});
t('a soft heavy truck sits near flat in TERRAIN, at Forza\'s −5 in CORNER', () => {
  const ch = chOf('AWD', { weight: 7000, cgHeight: 0.95, trackF: 1.75, trackR: 1.75, frontBias: 55 });
  const tune = solved(ch, { rideStiffness: 0.8, arbMode: 'man', arbManF: 1, arbManR: 1 }, 'offroad');
  const ter = M.alignOut(TERRAIN(ch, tune, 'offroad'), M.DEF_DR, 'pro', 'horizon');
  eq(ter.recCamberF, -0.3, 'TERRAIN front'); eq(ter.recCamberR, 0, 'TERRAIN rear'); ok(!ter.limit.camberF, 'TERRAIN LIMIT');
  const cor = M.alignOut(M.computeAlignment(ch, tune, 'AWD', 'offroad', null), M.DEF_DR, 'pro', 'horizon');
  eq(cor.recCamberF, -5, 'CORNER front'); ok(cor.limit.camberF, 'CORNER LIMIT');
});
t('CORNER is unchanged: no new arguments equals "corner"', () => {
  for (const b of BUILDS) for (const l of LAYOUTS) {
    const ch = chOf(l), tune = tuneOf(2.5, 1.9, 2.1);
    const a = M.computeAlignment(ch, tune, l, b, null), c = M.computeAlignment(ch, tune, l, b, null, 'corner', -2);
    eq(JSON.stringify(a), JSON.stringify(c), `${b} ${l}`);
    eq(a.auto, 'corner', `${b} ${l} auto`);
  }
});
t('TERRAIN keeps the corner target and roll for grading', () => {
  const ch = chOf('RWD'), tune = tuneOf(4);
  const c = M.computeAlignment(ch, tune, 'RWD', 'rally', -1.0), r = M.computeAlignment(ch, tune, 'RWD', 'rally', -1.0, 'terrain', -0.5);
  eq(JSON.stringify(r.target), JSON.stringify(c.target), 'target'); eq(r.roll, c.roll, 'roll'); eq(r.auto, 'terrain', 'auto');
});
t('a rest target past Forza\'s span is held there with LIMIT; BeamNG prints it', () => {
  const a = TERRAIN(chOf('RWD'), tuneOf(2), 'offroad', -8);
  const fz = M.alignOut(a, M.DEF_DR, 'pro', 'horizon'), bn = M.alignOut(a, M.DEF_DR, 'pro', 'beamng');
  eq(fz.recCamberF, -5, 'Forza'); ok(fz.limit.camberF, 'Forza LIMIT');
  eq(bn.recCamberF, -8, 'BeamNG'); ok(!bn.limit.camberF, 'BeamNG LIMIT');
});
t('restTargetDefOf and restTargetOf follow the build', () => {
  eq(M.restTargetDefOf('offroad'), -0.3, 'offroad'); eq(M.restTargetDefOf('rally'), -0.8, 'rally');
  eq(M.restTargetOf({ buildType: 'rally', alignRestTarget: null }), -0.8, 'unset');
  eq(M.restTargetOf({ buildType: 'rally', alignRestTarget: -1.1 }), -1.1, 'set');
});

console.log('\n2. Storage, share codes and build pick');
const drOf = o => ({ ...M.DEF_DR, ...o });
const codeOf = dr => M.encodeTune({ ...M.DEF_CH }, { ...M.DEF_FE }, drOf(dr), 'pro');
const pairsOf = code => Buffer.from(code, 'base64').toString('binary').split('|').slice(1);
t('DEF_DR defaults: corner and no rest target', () => {
  eq(M.DEF_DR.alignAuto, 'corner', 'alignAuto'); eq(M.DEF_DR.alignRestTarget, null, 'alignRestTarget');
});
t('codec round-trips TERRAIN and its rest target', () => {
  const d = M.decodeTune(codeOf({ alignAuto: 'terrain', alignRestTarget: -0.6 })).dr;
  eq(d.alignAuto, 'terrain', 'alignAuto'); eq(d.alignRestTarget, -0.6, 'alignRestTarget');
});
t('a default tune writes neither id, and reads corner and the default', () => {
  const ps = pairsOf(codeOf({}));
  ok(!ps.some(p => /^(129|130):/.test(p)), `ids in ${ps.join('|')}`);
  const d = M.decodeTune(codeOf({})).dr;
  eq(d.alignAuto, 'corner', 'alignAuto'); eq(d.alignRestTarget, null, 'alignRestTarget');
});
t('an unknown alignAuto index reads corner', () => {
  const body = ['129:7'].join('|');
  const code = Buffer.from(`4|~${M.codecSum(body)}|${body}`, 'binary').toString('base64');
  eq(M.decodeTune(code).dr.alignAuto, 'corner', 'alignAuto');
});
t('sanitizeTune: alignAuto is one of two, the rest target rounds to 0.1° with no limit', () => {
  const s = dr => M.sanitizeTune({ ch: M.DEF_CH, fe: M.DEF_FE, dr: drOf(dr) }).dr;
  eq(s({ alignAuto: 'banana' }).alignAuto, 'corner', 'banana');
  eq(s({ alignAuto: 'terrain' }).alignAuto, 'terrain', 'terrain');
  eq(s({ alignRestTarget: -0.66 }).alignRestTarget, -0.7, '-0.66');
  eq(s({ alignRestTarget: -12.34 }).alignRestTarget, -12.3, '-12.34');
  eq(s({ alignRestTarget: 'x' }).alignRestTarget, null, 'string');
});
t('the ALIGNMENT share part carries both', () => {
  const keys = M.SHARE_PARTS.find(p => p.id === 'align').keys;
  ok(keys.includes('alignAuto') && keys.includes('alignRestTarget'), keys.join(','));
});
t('the ALIGNMENT section lists both, so its reset and undo see them', () => {
  const f = alignmentSectionFields();
  ok(f.includes('alignAuto') && f.includes('alignRestTarget'), f.join(','));
});
t('a build pick carries a set Rest Camber\'s nudge; an unset one follows the build', () => {
  eq(M.restTargetCarry(-0.6, 'offroad', 'rally'), -1.1, 'set');
  eq(M.restTargetCarry(null, 'offroad', 'rally'), null, 'unset');
});

console.log('\n3. Switching modes: alignModePatch');
const ch3 = chOf('AWD', { weight: 5000, cgHeight: 0.8, trackF: 1.7, trackR: 1.7 }), tune3 = tuneOf(9, 1.1, 1.1);
const autoOf = (dr) => a => M.computeAlignment(ch3, tune3, 'AWD', dr.buildType, null, a, dr.alignRestTarget);
const MAN = { alignManual: true, alignManCamberF: -1.0, alignManCamberR: -0.2, alignManToeF: 0.1, alignManToeR: 0.1, alignManCaster: 6.6 };
t('MANUAL → TERRAIN, while alignAuto is still corner, lands on the MANUAL values', () => {
  const p = drOf({ buildType: 'offroad', alignAuto: 'corner', ...MAN });
  const q = M.alignModePatch(p, 'terrain', autoOf(p), 'pro', 'horizon');
  eq(q.alignManual, false, 'alignManual'); eq(q.alignAuto, 'terrain', 'alignAuto');
  const o = M.alignOut(autoOf(q)('terrain'), q, 'pro', 'horizon');
  for (const [k, v] of [['recCamberF', -1.0], ['recCamberR', -0.2], ['recToeF', 0.1], ['recToeR', 0.1], ['recCaster', 6.6]])
    ok(Math.abs(o[k] - v) < 1e-9, `${k} ${o[k]} vs ${v}`);
});
t('between the two AUTOs the offsets are kept', () => {
  const p = drOf({ buildType: 'rally', alignOfsCamberF: -0.4, alignOfsToeR: 0.1, alignOfsCaster: 0.5 });
  const q = M.alignModePatch(p, 'terrain', autoOf(p), 'pro', 'horizon');
  eq(q.alignAuto, 'terrain', 'to terrain');
  for (const k of ['alignOfsCamberF', 'alignOfsCamberR', 'alignOfsToeF', 'alignOfsToeR', 'alignOfsCaster']) eq(q[k], p[k], k);
  eq(M.alignModePatch(q, 'auto', autoOf(q), 'pro', 'horizon').alignAuto, 'corner', 'back to corner');
});
t('to MANUAL keeps alignAuto and starts from what the AUTO + intent prints', () => {
  const p = drOf({ buildType: 'offroad', alignAuto: 'terrain', alignOfsCamberF: -0.2 });
  const q = M.alignModePatch(p, 'manual', autoOf(p), 'pro', 'horizon');
  eq(q.alignManual, true, 'alignManual'); eq(q.alignAuto, 'terrain', 'alignAuto kept');
  const shown = M.alignOut(autoOf(p)('terrain'), p, 'pro', 'horizon');
  eq(q.alignManCamberF, shown.recCamberF, 'camber F'); eq(q.alignManCaster, shown.recCaster, 'caster');
});
t('picking the mode already active changes nothing', () => {
  const p = drOf({ alignAuto: 'terrain' });
  ok(M.alignModePatch(p, 'terrain', autoOf(p), 'pro', 'horizon') === p, 'new object');
});
t('BEG reads CORNER whatever is stored (App passes corner below INT)', () => {
  const src3 = src.match(/const alignAutoIn=([^;]*);/);
  ok(src3 && /beginner'\?'corner'/.test(src3[1]), `App's alignAutoIn: ${src3 && src3[1]}`);
});
t('the Rest Camber TYPICAL band follows the build', () => {
  eq(JSON.stringify(M.BUILD_TYPICAL.restCamber.offroad), '[-0.8,0]', 'offroad band');
  eq(JSON.stringify(M.BUILD_TYPICAL.restCamber.rally), '[-1.2,-0.3]', 'rally band');
});

console.log('\n4. VISUALS');
// visTyreAnswer sits in the VISUALS region no slice loads: lift the one function.
const visTyreAnswer = (() => {
  const a = src.indexOf('const visTyreAnswer='), b = src.indexOf('\n};\n', a);
  return new Function('alignFmt', src.slice(a, b + 3) + '\nreturn visTyreAnswer;')(v => (v > 0 ? '+' : '') + v.toFixed(1));
})();
t('the tyre answer in TERRAIN reports the front camber at roll, as information', () => {
  const a = visTyreAnswer(-2.6, -2.0, -0.3, 0, false, true);
  eq(a.text, 'TERRAIN · F -2.6° at roll', 'text'); eq(a.warn, false, 'warn');
  eq(visTyreAnswer(-0.3, 0, -0.3, 0, false).text, 'ON TARGET', 'corner unchanged');
});

console.log(`\n${pass + fail} tests: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
