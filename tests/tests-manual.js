// SUSP.OS — MANUAL springs and dampers tests
// Run with: node tests/tests-manual.js
// No dependencies required.
//
// Reads index.html like tests-share.js and drives the real solveTune. What it guards:
//   1. MANUAL off: 600 random tunes print as they did before MANUAL existed (manual-golden.json).
//   2. Typed springs and dampers print back exactly, in every game and beside every other mode, and
//      no weight, bias, Ride Ref. or stored spring-solving mode moves them.
//   3. What the modes left running do around typed values: ARB Balance, BUMP RATIO, INDEPENDENT,
//      LANDING and Bump Balance.
//   4. A MANUAL mode missing a value runs as its default, and extreme values stay finite.
//   5. Share codes: a MANUAL tune round-trips, and an app from before MANUAL reads a close one.
//   6. Dampers change units with the game wherever the values stay while the game changes.
//   7. A saved or shared MANUAL mode missing a value loads as its default.
//   8. Mode switches into and out of MANUAL hold the printed tune wherever the new mode can.
//   9. Beginner turns a MANUAL tune into the modes it runs, once.
//  10. The MANUAL boxes: what is typed as the game's menu value is what the output prints.
//
// If the slice() markers below stop matching, index.html has been reorganised — fix the
// markers rather than deleting the test.

const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const golden = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'manual-golden.json'), 'utf8'));
const slice = (a, b) => {
  const i = src.indexOf(a), j = src.indexOf(b, i);
  if (i < 0 || j < 0 || j <= i) throw new Error(`index.html slice failed: "${a}" .. "${b}"`);
  return src.slice(i, j);
};
const M = new Function(
  slice('// ── colour meanings ──', 'const arbRowMeta=') + '\n' +
  slice('const DEF_CH=', 'const BRAKE_BIAS_SCALE=') + '\n' +
  slice('const BEG_LOCK=', '// Vehicle DNA factory archetypes') + '\n' +
  slice('// ── Share mode matching ──', 'const mergeDefaults=') + '\n' +
  slice('const GAME_MODE_ENC=', 'const CODEC_FIELDS=') + '\n' +
  slice('const CODEC_FIELDS=', 'const useTwoTap=') +
  '\nreturn{DEF_CH,DEF_FE,DEF_DR,BEG_LOCK,encodeTune,decodeTune,sanitizeTune,repairFe,mergeTune,matchIncoming,CARRY_BIT,' +
  ['manualEquivalents', 'manualExact', 'crossDampUnits', 'heldFeValues', 'switchSeed', 'begLockFe', 'begLockChanges', 'bottomGOf', 'settleTimeFromZeta', 'settleRefHz', 'landingSeedPct', 'manSpringAt', 'manOutAx', 'sameBumpBias', 'bumpModeSeed', 'bumpAnchorOf', 'seedKeep', 'damperTargets', 'dampBiasFor', 'damperMetrics', 'manDampAt'].map(n => `${n}:typeof ${n}==="undefined"?null:${n}`).join(',') + ',solveTune,resolveFeEffective,printedTuneKey,springOutAx,dampOut,jbAdj,springUnit,limitsOf,isPhysical,mrDiv,dampMr,' +
  'LB_IN_TO_NM,DAMP_ZETA_FLOOR,DAMP_ZETA_CEIL,hasBalTargetSolve,' +
  'manualOf:typeof manualOf==="undefined"?null:manualOf,refZeta:typeof refZeta==="undefined"?null:refZeta};'
)();

let pass = 0, fail = 0;
const t = (name, fn) => {
  try { fn(); pass++; console.log(`  ✓  ${name}`); }
  catch (e) { fail++; console.log(`  ✗  ${name}\n       ${e.message}`); }
};
const section = s => console.log(`\n── ${s} ──`);
const assert = (cond, msg) => { if (!cond) throw new Error(msg ?? 'assertion failed'); };
const eq = (a, b, msg = '') => assert(JSON.stringify(a) === JSON.stringify(b), `${msg} got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);
const near = (a, b, tol, msg = '') => assert(Math.abs(a - b) <= tol, `${msg} got ${a}, want ${b} ± ${tol}`);

// mulberry32, reseeded per test so adding one doesn't move the others' tunes.
const seeded = seed => {
  const rnd = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  return { rnd, pick: a => a[Math.floor(rnd() * a.length)], int: (lo, hi) => Math.round(lo + rnd() * (hi - lo)) };
};

const GAMES = ['horizon', 'motorsport', 'beamng'], REFS = ['front', 'rear', 'shared'];
const BUMP_MODES = ['ratio', 'independent', 'landing'], BUMP_BALS = ['same', 'standard', 'sync', 'hybrid', 'neutral', 'catch'];
const su = gm => M.isPhysical(gm) ? null : M.springUnit('lbin');
const run = (ch, fe) => M.solveTune(ch, M.resolveFeEffective(ch, fe, 'street', null), fe.gameMode, 'street', null);
const keyOf = (ch, fe) => M.printedTuneKey(ch, run(ch, fe).tune, fe.gameMode, su(fe.gameMode));
const printed = (ch, fe) => keyOf(ch, fe).split('|').map(Number); // [spring, bar, rebound, bump] × [F, R]

const CH = { ...M.DEF_CH, rideHeightF: 0.13, rideHeightR: 0.12 };
const MAN_SPR = { rideStiffMode: 'man', rideManF: 400, rideManR: 300 };
const MAN_REB = { dampCharMode: 'man', rebManF: 6, rebManR: 4 };
const MAN_BMP = { dampingMode: 'man', bumpManF: 3.6, bumpManR: 2.4 };
const ALL_MAN = { ...M.DEF_FE, ...MAN_SPR, ...MAN_REB, ...MAN_BMP };

const randCh = ({ rnd, pick }, gm) => ({
  ...CH, ...pick([{}, { weight: 2400, frontBias: 45, layout: 'RWD' }, { weight: 4200, frontBias: 60, layout: 'FWD' }]),
  ...(rnd() < 0.4 ? { rideHeightF: null, rideHeightR: null } : {}),
  ...(M.isPhysical(gm) && rnd() < 0.4 ? { motionRatioF: 0.7, motionRatioR: 0.85 } : {}),
});
const randFe = ({ rnd, pick, int }, gm) => ({
  ...M.DEF_FE, gameMode: gm, rideStiffness: int(100, 400) / 100, rideRef: pick(REFS),
  rearHzMode: pick(['multiplier', 'flatRide', 'independent', 'mech', 'shared']), rearHzMult: int(70, 170) / 100,
  arbMode: pick(['auto', 'man', 'share']), arbBalMode: pick(['weight', 'mech', 'coSolve', 'neutral', 'chassis']),
  dampCharMode: pick(['zeta', 'settle']), reboundZeta: int(20, 140), settleTarget: int(20, 120) / 100,
  dampBalMode: pick(['standard', 'sync', 'hybrid', 'neutral', 'least']), dampingBias: int(-50, 50),
  dampingMode: pick(BUMP_MODES), bumpRatio: int(20, 100), bumpZeta: int(10, 100), landingPct: int(20, 220),
  bumpBalMode: pick(BUMP_BALS), bumpDampingBias: int(-50, 50),
});

section('MANUAL off');

t('with MANUAL off every tune prints as before', () => {
  eq(golden.length, 600, 'rows');
  for (const [i, r] of golden.entries()) eq(keyOf({ ...M.DEF_CH, ...r.ch }, { ...M.DEF_FE, ...r.fe }), r.key, `row ${i}`);
});

section('what counts as MANUAL');

t('a mode without both values is not MANUAL', () => {
  const fe = { ...M.DEF_FE, rideStiffMode: 'man', rideManF: 400, rideManR: null };
  eq(M.manualOf(fe).spring, null); eq(printed(CH, fe), printed(CH, M.DEF_FE));
  // Every group, every bad value, either axle; each falls back to its default mode.
  for (const bad of [null, undefined, NaN, Infinity, '5']) for (const ax of ['F', 'R'])
    for (const [o, k, d] of [[MAN_SPR, 'rideMan', 'spring'], [MAN_REB, 'rebMan', 'reb'], [MAN_BMP, 'bumpMan', 'bump']]) {
      const f = { ...M.DEF_FE, ...o, [k + ax]: bad };
      eq(M.manualOf(f)[d], null, `${k}${ax} ${bad}`); eq(printed(CH, f), printed(CH, M.DEF_FE), `${k}${ax} ${bad}`);
    }
});
t('values under a mode that is not MANUAL do nothing', () => {
  const fe = { ...ALL_MAN, rideStiffMode: 'hz', dampCharMode: 'zeta', dampingMode: 'ratio' };
  eq(M.manualOf(fe), { spring: null, reb: null, bump: null }); eq(printed(CH, fe), printed(CH, M.DEF_FE));
});
t('values are floored, and held to the game\'s click range', () => {
  const of = (gameMode, v) => M.manualOf({ ...ALL_MAN, gameMode, rideManF: v, rebManF: v, bumpManR: v });
  for (const [gm, top] of [['horizon', 20], ['motorsport', 40], ['beamng', 60000]]) {
    eq(of(gm, 60000), { spring: [60000, 300], reb: [top, 4], bump: [3.6, top] }, gm);
    eq(of(gm, 0), { spring: [1, 300], reb: [1, 4], bump: [3.6, 1] }, gm);
  }
});

section('typed values hold');

t('typed values print back', () => {
  const r = seeded(7), GROUPS = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, 1, 1]];
  const checked = [0, 0, 0];
  for (let i = 0; i < 3000; i++) {
    const gm = GAMES[i % 3], ph = M.isPhysical(gm), ch = randCh(r, gm), fe = randFe(r, gm), on = r.pick(GROUPS);
    // As the game's menu shows them; a BeamNG value is stored at the wheel.
    const spr = () => ph ? 500 * r.int(20, 220) : r.int(100, 1600), dmp = () => ph ? 100 * r.int(5, 155) : r.int(10, M.limitsOf(gm).damping * 10) / 10;
    const s = [spr(), spr()], reb = [dmp(), dmp()], bmp = [dmp(), dmp()];
    const rate = (v, ax) => ph ? v * M.mrDiv(ch[`motionRatio${ax}`]) / M.LB_IN_TO_NM : v, coef = (v, ax) => ph ? v * M.mrDiv(M.dampMr(ch, ax)) : v;
    if (on[0]) Object.assign(fe, { rideStiffMode: 'man', rideManF: rate(s[0], 'F'), rideManR: rate(s[1], 'R') });
    if (on[1]) Object.assign(fe, { dampCharMode: 'man', rebManF: coef(reb[0], 'F'), rebManR: coef(reb[1], 'R') });
    if (on[2]) Object.assign(fe, { dampingMode: 'man', bumpManF: coef(bmp[0], 'F'), bumpManR: coef(bmp[1], 'R') });
    const k = printed(ch, fe), clamp = run(ch, fe).tune.dampClamp, at = `tune ${i} ${gm} [${on}]`;
    if (on[0]) { eq(k.slice(0, 2), s, `${at} springs`); checked[0]++; }
    if (on[1]) { eq(k.slice(4, 6), reb, `${at} rebound`); eq(clamp.reb, null, `${at} clamp`); checked[1]++; }
    if (on[2]) { eq(k.slice(6, 8), bmp, `${at} bump`); eq(clamp.bmp, null, `${at} clamp`); checked[2]++; }
    assert(k.every(Number.isFinite), `${at}: ${k}`);
  }
  assert(Math.min(...checked) > 500, `too few of a group: ${checked}`);
});
t('weight, bias and tyre edits leave typed values alone', () => {
  const a = run(CH, ALL_MAN), b = run({ ...CH, weight: 4000, frontBias: 60, tyreF: '305/30R19' }, ALL_MAN);
  for (const k of ['springF', 'springR', 'rebF', 'rebR', 'bumpF', 'bumpR']) eq(b.tune[k], a.tune[k], k);
  assert(b.tune.fHz !== a.tune.fHz && b.tune.zetaF !== a.tune.zetaF, 'Hz and ζ should follow the car');
});
t('stored CO-SOLVE, MECH and Ride Ref. move no typed spring', () => {
  for (const o of [{ arbBalMode: 'coSolve' }, { rearHzMode: 'mech' }, { rideRef: 'rear' }, { rideRef: 'shared' }]) {
    const { tune } = run(CH, { ...ALL_MAN, ...o }); eq([tune.springF, tune.springR], [400, 300], JSON.stringify(o));
  }
});
t('each axle is held to the range on its own', () => {
  const { tune } = run(CH, { ...ALL_MAN, rebManF: 25, rebManR: 4 }); eq([tune.rebF, tune.rebR], [20, 4]);
  const b = run(CH, { ...ALL_MAN, bumpManF: 0.2, bumpManR: 9 }).tune; eq([b.bumpF, b.bumpR], [1, 9]);
  eq([tune.dampClamp, tune.dampingClamped, b.dampClamp], [{ reb: null, bmp: null }, false, { reb: null, bmp: null }], 'nothing was scaled');
});

section('the solve around typed springs');

t('springs outside 0.5–6 Hz are not clamped, and Hz is read from them', () => {
  for (const [lb, ok] of [[15, hz => hz < 0.5], [6000, hz => hz > 6]]) {
    const { tune, physics } = run(CH, { ...ALL_MAN, rideManF: lb, rideManR: lb });
    assert(ok(tune.fHz) && ok(tune.rHz), `${lb} lb/in: ${tune.fHz}/${tune.rHz}`);
    eq([tune.springF, tune.springR, physics.rearHzClamped, physics.rearHzMode], [lb, lb, false, 'independent']);
  }
});
t('ARB Balance MECH still reaches its target around typed springs', () => {
  const fe = { ...M.DEF_FE, ...MAN_SPR, arbBalMode: 'mech' };
  const r = run(CH, fe);
  eq([r.tune.springF, r.tune.springR], [400, 300]);
  assert(!r.tune.mechBalClamped); near(r.tune.mechBalance, r.target, 0.01);
});
t('stored CO-SOLVE runs as WEIGHT, and stored Ride Balance solves nothing', () => {
  for (const gm of GAMES) for (const rideRef of REFS) for (const arbBias of [0, 20, -35]) for (const arbMode of ['auto', 'share', 'man']) {
    const fe = { ...M.DEF_FE, ...MAN_SPR, gameMode: gm, rideRef, arbBias, arbMode, arbBalMode: 'weight' }, at = `${gm} ${rideRef} ${arbBias} ${arbMode}`;
    const want = keyOf(CH, fe);
    eq(keyOf(CH, { ...fe, arbBalMode: 'coSolve' }), want, `CO-SOLVE ${at}`);
    for (const rearHzMode of ['mech', 'flatRide', 'shared', 'independent']) eq(keyOf(CH, { ...fe, rearHzMode }), want, `${rearHzMode} ${at}`);
  }
  for (const o of [{ arbBalMode: 'coSolve' }, { rearHzMode: 'mech' }]) {
    assert(!M.hasBalTargetSolve({ ...ALL_MAN, ...o }), `${JSON.stringify(o)} still solves`);
    assert(M.hasBalTargetSolve({ ...ALL_MAN, ...o, rideManR: null }), `${JSON.stringify(o)} stopped without MANUAL`);
  }
  assert(M.hasBalTargetSolve({ ...ALL_MAN, arbBalMode: 'mech' }), 'ARB Balance MECH should still solve');
});

section('bump around typed rebound');

t('refZeta reads the Ride Ref. axle', () => eq(['front', 'rear', 'shared'].map(r => M.refZeta(r, 40, 90)), [40, 90, 60]));
t('BUMP RATIO is a percentage of each axle\'s own rebound', () => {
  const { tune } = run(CH, { ...ALL_MAN, dampingMode: 'ratio', bumpRatio: 50, rebManF: 8, rebManR: 4 });
  eq([tune.bumpF, tune.bumpR], [4, 2]);
  // One axle at the floor does not lift the other, whatever Damping Balance Mode is stored.
  for (const dampBalMode of ['standard', 'sync', 'neutral']) {
    const lo = run(CH, { ...ALL_MAN, dampBalMode, dampingBias: 40, dampingMode: 'ratio', bumpRatio: 30, rebManF: 10, rebManR: 2 }).tune;
    eq([lo.bumpF, lo.bumpR], [3, 1], dampBalMode);
  }
  const b = run(CH, { ...ALL_MAN, gameMode: 'beamng', dampingMode: 'ratio', bumpRatio: 50, rebManF: 5100, rebManR: 120 }).tune;
  eq([b.bumpF, b.bumpR], [2600, 100]);
});
t('INDEPENDENT and LANDING split bump in rebound\'s ratio, holding the anchor', () => {
  const r = seeded(11); let n = 0, stopped = 0, anchored = 0;
  for (let i = 0; i < 1500; i++) {
    const gm = GAMES[i % 3], ch = { ...randCh(r, gm), rideHeightF: 0.13, rideHeightR: 0.12 }, k = M.isPhysical(gm) ? 1000 : 1;
    const fe = { ...randFe(r, gm), dampCharMode: 'man', rebManF: k * r.int(30, 180) / 10, rebManR: k * r.int(30, 180) / 10,
      dampingMode: r.pick(['independent', 'landing']), bumpBalMode: 'same' };
    const { tune, physics } = run(ch, fe), pair = [tune.bumpZetaF, tune.bumpZetaR], clicks = [tune.bumpF, tune.bumpR];
    // Scaling a pair to fit the click range keeps its ratio, so those tunes count. It goes only where one
    // axle is stopped on its own: the 200% ceiling, or the smallest step (in Forza, under a scale-down).
    const step = k > 1 ? 100 : 0.1, atMin = Math.min(...clicks) <= (k > 1 ? 100 : 1);
    if (Math.max(physics.bumpZetaF, physics.bumpZetaR, ...pair) >= M.DAMP_ZETA_CEIL - 1 || atMin && (k > 1 || tune.dampClamp.bmp === 'ceil')) { stopped++; continue; }
    n++;
    // Half a printed step on each axle is all that may separate the two ratios.
    const slip = v => -Math.log(1 - 0.501 * step / v);
    near(Math.log(pair[1] / pair[0]), Math.log(tune.zetaR / tune.zetaF), slip(clicks[0]) + slip(clicks[1]), `tune ${i} ${gm} ratio`);
    if (fe.dampingMode === 'independent' && !tune.dampClamp.bmp) {
      // BeamNG's spring grid moves the Hz a hair after the anchor is set.
      const ref = fe.rideRef === 'rear' ? clicks[1] : fe.rideRef === 'front' ? clicks[0] : Math.min(...clicks);
      near(Math.log(M.refZeta(fe.rideRef, ...pair) / physics.bumpZeta), 0, slip(ref) + (k > 1 ? 0.02 : 0), `tune ${i} ${gm} anchor`);
      anchored++;
    }
  }
  assert(n > 1200 && anchored > 300, `only ${n} of 1500 tunes tested the ratio, ${anchored} the anchor (${stopped} stopped)`);
});
t('Bump Balance\'s own modes anchor BUMP RATIO on the reference rebound, at the final Hz', () => {
  // REAR and SHARED under CO-SOLVE are the case that needs the final Hz: the rear is solved last.
  for (const gm of GAMES) for (const rideRef of REFS) for (const o of [{}, MAN_SPR, { arbBalMode: 'coSolve' }]) {
    const k = M.isPhysical(gm) ? 1000 : 1;
    const fe = { ...M.DEF_FE, ...o, gameMode: gm, rideRef, dampCharMode: 'man', rebManF: 12 * k, rebManR: 9 * k, bumpRatio: 60, bumpBalMode: 'standard' };
    const { tune } = run(CH, fe), at = `${gm} ${rideRef} ${JSON.stringify(o)}`;
    const want = 0.6 * M.refZeta(rideRef, tune.zetaF, tune.zetaR);
    near(M.refZeta(rideRef, tune.bumpZetaF, tune.bumpZetaR) / want, 1, 0.02, at);
    near(tune.bumpZetaF / tune.bumpZetaR, 1, 0.04, `${at} STANDARD at bias 0 is one ζ`);
  }
});
t('MANUAL bump ignores Bump Balance, and MANUAL rebound Damping Balance', () => {
  for (const bumpBalMode of BUMP_BALS) for (const dampBalMode of ['standard', 'sync', 'hybrid', 'neutral'])
    eq(printed(CH, { ...ALL_MAN, bumpBalMode, dampBalMode, dampingBias: 50, bumpDampingBias: -50 }), printed(CH, ALL_MAN), `${bumpBalMode}/${dampBalMode}`);
});
t('physics and tune agree on typed dampers', () => {
  for (const gm of GAMES) for (const dampingMode of ['man', 'ratio', 'independent']) {
    const k = M.isPhysical(gm) ? 1000 : 1;
    const { physics: p, tune } = run(CH, { ...ALL_MAN, gameMode: gm, dampingMode, rebManF: 6 * k, rebManR: 4 * k, bumpManF: 3.6 * k, bumpManR: 2.4 * k });
    const tol = dampingMode === 'independent' ? 2 : 1e-9;
    for (const z of ['zetaF', 'zetaR', 'bumpZetaF', 'bumpZetaR']) near(p[z], tune[z], tol, `${gm} ${dampingMode} ${z}`);
    eq([p.springMan, p.rebMan, p.bumpMan], [[400, 300], [6 * k, 4 * k], dampingMode === 'man' ? [3.6 * k, 2.4 * k] : null]);
  }
});

section('share codes');

const MAN_KEYS = ['rideManF', 'rideManR', 'rebManF', 'rebManR', 'bumpManF', 'bumpManR'], MAN_MODES = ['rideStiffMode', 'dampCharMode', 'dampingMode'];
const pickKeys = (o, ks) => Object.fromEntries(ks.map(k => [k, o[k]]));
const decoded = (ch, fe) => M.sanitizeTune(M.decodeTune(M.encodeTune(ch, fe, M.DEF_DR, 'pro')));
// The tune an app from before MANUAL reads: it skips ids 131-136 and turns an unknown mode index into the default.
const asOldReader = code => {
  const d = M.decodeTune(code);
  for (const k of MAN_KEYS) delete d.fe[k];
  for (const k of MAN_MODES) if (d.fe[k] === 'man') d.fe[k] = M.DEF_FE[k];
  return M.sanitizeTune(d);
};
// A random tune with random groups on MANUAL, its values on the game's grid and inside its range.
const randMan = (r, gm, on = [r.rnd() < 0.6, r.rnd() < 0.6, r.rnd() < 0.6]) => {
  const ph = M.isPhysical(gm), ch = randCh(r, gm), fe = randFe(r, gm), spr = () => ph ? 500 * r.int(30, 180) / M.LB_IN_TO_NM : r.int(150, 1000);
  const dmp = () => ph ? 100 * r.int(10, 150) : r.int(10, M.limitsOf(gm).damping * 10) / 10;
  if (on[0]) Object.assign(fe, { rideStiffMode: 'man', rideManF: spr(), rideManR: spr() });
  if (on[1]) Object.assign(fe, { dampCharMode: 'man', rebManF: dmp(), rebManR: dmp() });
  if (on[2]) Object.assign(fe, { dampingMode: 'man', bumpManF: dmp(), bumpManR: dmp() });
  return { ch, fe, on };
};

t('a MANUAL code round-trips', () => {
  const r = seeded(21);
  for (let i = 0; i < 500; i++) {
    const { ch, fe } = randMan(r, GAMES[i % 3]), d = decoded(ch, fe);
    eq(pickKeys(d.fe, [...MAN_KEYS, ...MAN_MODES]), pickKeys(fe, [...MAN_KEYS, ...MAN_MODES]), `tune ${i}`);
    eq(keyOf(d.ch, d.fe), keyOf(ch, fe), `tune ${i} prints`);
  }
});
t('the enum indices are the permanent ones', () => {
  const pairs = atob(M.encodeTune(CH, ALL_MAN, M.DEF_DR, 'pro')).split('|');
  for (const p of ['11:3', '51:2', '63:2', '131:400', '132:300', '133:6', '134:4', '135:3.6', '136:2.4']) assert(pairs.includes(p), `${p} missing from ${pairs}`);
});
t('a code with no MANUAL mode on carries only what is stored', () => {
  eq(M.manualEquivalents(CH, M.DEF_FE, 'street'), {});
  eq(M.manualEquivalents(CH, { ...ALL_MAN, rideStiffMode: 'hz', dampCharMode: 'zeta', dampingMode: 'ratio' }, 'street'), {});
  const only = M.manualEquivalents(CH, { ...M.DEF_FE, ...MAN_BMP }, 'street');
  eq(Object.keys(only).sort(), ['bumpRatio', 'bumpZeta'], 'bump alone');
});
t('an older version reads a close tune', () => {
  const old = asOldReader(M.encodeTune(CH, { ...ALL_MAN, rearHzMode: 'flatRide' }, M.DEF_DR, 'pro'));
  eq([old.fe.rideStiffMode, old.fe.dampCharMode, old.fe.dampingMode, old.fe.rearHzMode], ['hz', 'zeta', 'ratio', 'multiplier']);
  const { tune } = run(old.ch, old.fe);
  near(tune.springF, 400, 1); near(tune.springR, 300, 1); near(tune.rebF, 6, 0.1); near(tune.rebR, 4, 0.1);
});
t('an older version keeps the springs, and rebound and bump where its modes can hold them', () => {
  const r = seeded(22), seen = { spring: 0, reb: 0, bump: 0, catch: 0, shared: 0, same: 0, ceil: 0, coSolve: 0, firm: 1 };
  for (let i = 0; i < 6000; i++) {
    const gm = GAMES[i % 3], ph = M.isPhysical(gm), { ch, fe, on } = randMan(r, gm), at = `tune ${i} ${gm} ${fe.rideRef} [${on}]`;
    // Firm rebound on some, so that its pair is scaled down to the click ceiling.
    if (!on[1] && i % 2) Object.assign(fe, { dampCharMode: 'zeta', reboundZeta: r.int(80, 180), rideStiffness: r.int(200, 450) / 100, ...(on[2] ? { bumpBalMode: 'same' } : {}) });
    // Bump under SAME has no bias to hold an odd pair: it is typed as BUMP RATIO prints it. Elsewhere it is
    // 40 to 90% of rebound per axle: a random pair is mostly past BUMP RATIO's 100%.
    const linked = fe.bumpBalMode === 'same';
    if (on[2] && linked) { const t0 = run(ch, { ...fe, dampingMode: 'ratio' }).tune; Object.assign(fe, { bumpManF: t0.bumpF, bumpManR: t0.bumpR }); }
    else if (on[2]) { const t0 = run(ch, fe).tune, of = v => ph ? 100 * Math.ceil(v * r.int(40, 90) / 1e4) : Math.max(1, Math.round(v * r.int(40, 90) / 10) / 10); Object.assign(fe, { bumpManF: of(t0.rebF), bumpManR: of(t0.rebR) }); }
    const { tune: a, physics: ap } = run(ch, fe), o = asOldReader(M.encodeTune(ch, fe, M.DEF_DR, 'pro')), b = run(o.ch, o.fe).tune;
    const inBand = Math.min(a.fHz, a.rHz) > 0.5 && Math.max(a.fHz, a.rHz) < 6 && a.rHz / a.fHz > 0.5 && a.rHz / a.fHz < 3;
    // 0.001 Hz of rounding on each axle, and BeamNG's half step of 250 N/m.
    if (on[0] && inBand) { seen.spring++; for (const k of ['springF', 'springR']) near(b[k], a[k], a[k] * 0.004 + (ph ? 1.5 : 0), `${at} ${k}`); }
    if (on[0] && !inBand) continue;
    const step = ph ? 101 : 0.101, split = (z1, z2, m = 1) => Math.abs(Math.log2(z2 / z1)) < m;
    // STANDARD reaches a 2:1 split at any ζ, and TIME SYNC and HYBRID on SHARED, and EQUAL CATCH, are sent as it. The
    // other modes' reach depends on the car: a bias short of the slider's end says the split was inside it.
    // EQUAL FORCE on SHARED is sent as it is. Its anchor isn't refZeta's mean: it reads firmer by the
    // arithmetic over the geometric mean of the axles' mass × Hz.
    const reach = (mode, bias, z1, z2) => ['standard', 'catch'].includes(mode) || fe.rideRef === 'shared' && ['sync', 'hybrid'].includes(mode) ? split(z1, z2)
      : fe.rideRef !== 'shared' && Math.abs(bias) < 49.9;
    const rebOk = !on[1] || reach(fe.dampBalMode, o.fe.dampingBias, a.zetaF, a.zetaR) && Math.max(a.zetaF, a.zetaR) <= 200;
    if (on[1] && rebOk) { seen.reb++; for (const k of ['rebF', 'rebR']) near(b[k], a[k], step, `${at} ${k}`); }
    if (on[1] && fe.rideRef === 'shared' && fe.dampBalMode === 'neutral' && Math.abs(o.fe.dampingBias) < 49.9 && Math.max(a.zetaF, a.zetaR) <= 200) {
      const x = a.springR / a.rHz / (a.springF / a.fHz), firm = (1 + x) / (2 * Math.sqrt(x)); seen.shared++; seen.firm = Math.max(seen.firm, firm);
      for (const k of ['rebF', 'rebR']) assert(b[k] > a[k] * 0.99 - step && b[k] < a[k] * firm * 1.01 + step, `${at} ${k}, EQUAL FORCE on SHARED: got ${b[k]}, want ${a[k]} to × ${firm}`);
    }
    const anchor = M.refZeta(fe.rideRef, a.bumpZetaF, a.bumpZetaR) / M.refZeta(fe.rideRef, a.zetaF, a.zetaR);
    if (on[2] && rebOk && !linked && reach(fe.bumpBalMode, o.fe.bumpDampingBias, a.bumpZetaF, a.bumpZetaR) && anchor <= 1) {
      seen.bump++; if (fe.bumpBalMode === 'catch') seen.catch++; for (const k of ['bumpF', 'bumpR']) near(b[k], a[k], step, `${at} ${k}`);
    }
    // Not where an axle was stopped on its own, which no one percentage gives back: the 200% ceiling under
    // STANDARD (ap's ζ, before the pair is scaled to the click range), or MANUAL rebound's smallest step.
    const capped = fe.dampBalMode === 'standard' && Math.max(ap.zetaF, ap.zetaR) >= M.DAMP_ZETA_CEIL - 1;
    if (on[2] && rebOk && linked && !capped && !(on[1] && Math.min(a.bumpF, a.bumpR) <= (ph ? 100 : 1))) {
      seen.same++; if (a.dampClamp.reb === 'ceil' && fe.dampBalMode !== 'standard') seen.ceil++; if (fe.arbBalMode === 'coSolve' && !on[0]) seen.coSolve++;
      // The ratio is read off the Ride Ref. axle's printed bump, so its half step carries to the other.
      const ref = fe.rideRef === 'rear' ? a.bumpR : fe.rideRef === 'front' ? a.bumpF : Math.min(a.bumpF, a.bumpR);
      for (const k of ['bumpF', 'bumpR']) near(b[k], a[k], step + a[k] * 0.51 * step / ref, `${at} ${k}, ${fe.bumpBalMode}`);
    }
  }
  assert(seen.spring > 1000 && seen.reb > 400 && seen.bump > 200 && seen.catch > 100 && seen.shared > 40 && seen.same > 300 && seen.ceil > 40 && seen.coSolve > 60, `too few checked: ${JSON.stringify(seen)}`);
});
t('bump typed as BUMP RATIO printed it comes back when rebound is at the click ceiling', () => {
  // The ceiling scales the rebound pair down after BUMP RATIO has read it, so printed rebound gives too high a ratio.
  const ch = { ...CH, weight: 4200, frontBias: 60, layout: 'FWD' };
  const base = { ...M.DEF_FE, rideStiffness: 3, dampBalMode: 'sync', reboundZeta: 110, bumpRatio: 50 };
  const first = run(ch, base).tune;
  eq([first.rebF, first.rebR, first.bumpF, first.bumpR], [20, 7.8, 11.9, 4.6]);
  let n = 0;
  // CO-SOLVE moves the rear Hz after physics' own ζ pair is worked out; HYBRID and TIME SYNC split on it.
  for (const o of [{}, { arbBalMode: 'coSolve' }]) for (const rideRef of REFS) for (const dampBalMode of ['sync', 'hybrid', 'neutral']) for (const bumpBalMode of ['same', 'catch']) {
    // REAR and SHARED take a firmer car to bring the front to the ceiling.
    const fe = { ...base, ...o, ...(rideRef === 'front' ? {} : { rideStiffness: 4, reboundZeta: 130 }), rideRef, dampBalMode, bumpBalMode }, was = run(ch, fe).tune, at = `${JSON.stringify(o)} ${rideRef} ${dampBalMode} ${bumpBalMode}`;
    if (was.dampClamp.reb === 'ceil') n++;
    const man = { ...fe, dampingMode: 'man', bumpManF: was.bumpF, bumpManR: was.bumpR };
    const old = asOldReader(M.encodeTune(ch, man, M.DEF_DR, 'pro'));
    near(M.manualExact(ch, man, 'street').bumpRatio, 50, 1, `${at} ratio`);
    for (const [who, c, f] of [['old reader', old.ch, old.fe], ['manualExact', ch, { ...man, ...M.manualExact(ch, man, 'street'), dampingMode: 'ratio' }]]) {
      // EQUAL CATCH goes out as STANDARD, which stops at 2:1.
      if (who === 'old reader' && bumpBalMode === 'catch' && Math.abs(Math.log2(was.bumpZetaR / was.bumpZetaF)) > 1) continue;
      const { tune } = run(c, f);
      for (const k of ['bumpF', 'bumpR']) near(tune[k], was[k], Math.max(0.101, was[k] * 0.02), `${at} ${who} ${k}`);
    }
  }
  assert(n > 25, `only ${n} of 36 at the ceiling`);
});
t('equivalents are finite, in range and on the 0.001 grid, and match their exact values', () => {
  const RANGE = { rideStiffness: [0.5, 6], rearHzMult: [0.5, 3], rearHzMan: [0.5, 6], reboundZeta: [1, 200], dampingBias: [-50, 50], bumpRatio: [1, 100], bumpZeta: [1, 115], bumpDampingBias: [-50, 50] };
  const r = seeded(23);
  const check = (ch, fe, at) => {
    const p = M.manualEquivalents(ch, fe, 'street'), x = M.manualExact(ch, fe, 'street');
    // A Balance Mode sent as STANDARD brings STANDARD's bias, which the exact values don't hold.
    const std = { dampingBias: p.dampBalMode, bumpDampingBias: p.bumpBalMode };
    // EQUAL CATCH, which BUMP RATIO runs as SAME, has no bias of its own, and its exact ratio can be SAME's.
    const caught = fe.dampingMode === 'man' && fe.bumpBalMode === 'catch';
    eq(Object.keys(p).filter(k => !['dampBalMode', 'bumpBalMode', caught && 'bumpDampingBias'].includes(k)), Object.keys(x), at);
    if (caught) std.bumpRatio = std.bumpDampingBias = p.bumpBalMode;
    for (const [k, v] of Object.entries(p)) if (typeof v === 'number') {
      assert(Number.isFinite(x[k]) || caught && k === 'bumpDampingBias', `${at} exact ${k} = ${x[k]}`);
      assert(v >= RANGE[k][0] && v <= RANGE[k][1] && Math.abs(v * 1000 - Math.round(v * 1000)) < 1e-6, `${at} ${k} = ${v}`);
      if (!std[k]) near(v, x[k], 0.000501, `${at} ${k}`);
    }
  };
  for (let i = 0; i < 600; i++) { const { ch, fe } = randMan(r, GAMES[i % 3]); check(ch, fe, `tune ${i}`); }
  for (const lb of [0, 20000]) for (const d of [0, 60000]) for (const gameMode of GAMES) for (const rideRef of REFS) for (const m of ['standard', 'sync', 'hybrid', 'neutral'])
    check(CH, { ...ALL_MAN, gameMode, rideRef, dampBalMode: m, bumpBalMode: m, rideManF: lb, rebManR: d, bumpManF: d }, `${lb} ${d} ${gameMode} ${rideRef} ${m}`);
});
t('under MANUAL springs an older version solves no spring of its own', () => {
  for (const rideRef of REFS) for (const rearHzMode of ['flatRide', 'independent', 'multiplier', 'mech', 'shared']) for (const arbBalMode of ['weight', 'coSolve', 'mech']) {
    const fe = { ...ALL_MAN, rideRef, rearHzMode, arbBalMode }, p = M.manualEquivalents(CH, fe, 'street'), at = `${rideRef} ${rearHzMode} ${arbBalMode}`;
    // INDEPENDENT holds the springs too, except on SHARED, where it runs FLAT RIDE.
    eq(p.rearHzMode ?? rearHzMode, rearHzMode === 'independent' && rideRef !== 'shared' ? 'independent' : 'multiplier', at);
    eq(p.arbBalMode ?? arbBalMode, arbBalMode === 'coSolve' ? 'weight' : arbBalMode, at);
    const o = asOldReader(M.encodeTune(CH, fe, M.DEF_DR, 'pro')), { tune } = run(o.ch, o.fe);
    near(tune.springF, 400, 1, at); near(tune.springR, 300, 1, at);
    eq(keyOf(CH, decoded(CH, fe).fe), keyOf(CH, fe), `${at}: this version prints the same`);
  }
});
t('TIME SYNC and HYBRID on SHARED go out as STANDARD, for the group on MANUAL only', () => {
  for (const gameMode of GAMES) for (const rideRef of REFS) for (const [mode, on] of [[MAN_REB, 'reb'], [MAN_BMP, 'bump'], [{ ...MAN_REB, ...MAN_BMP }, 'both']])
    for (const bal of ['standard', 'sync', 'hybrid', 'neutral']) for (const dampingMode of on === 'reb' ? BUMP_MODES : ['man']) {
      const k = M.isPhysical(gameMode) ? 1000 : 1, at = `${gameMode} ${rideRef} ${on} ${bal} ${dampingMode}`;
      const fe = { ...M.DEF_FE, ...mode, gameMode, rideRef, dampingMode, dampBalMode: bal, bumpBalMode: bal, dampingBias: 12, bumpDampingBias: -9,
        rebManF: 14 * k, rebManR: 9 * k, bumpManF: 8 * k, bumpManR: 6 * k };
      const p = M.manualEquivalents(CH, fe, 'street'), x = M.manualExact(CH, fe, 'street'), std = rideRef === 'shared' && ['sync', 'hybrid'].includes(bal);
      eq([p.dampBalMode, p.bumpBalMode], [std && on !== 'bump' ? 'standard' : undefined, std && on !== 'reb' ? 'standard' : undefined], at);
      // The exact values, which mode switches start from, keep the stored modes, with those modes' biases.
      assert(!('dampBalMode' in x) && !('bumpBalMode' in x), `${at}: a mode in the exact values`);
      eq(keyOf(CH, decoded(CH, fe).fe), keyOf(CH, fe), `${at}: this version prints the same`);
      // Beginner locks every field this changes, so it gets the same tune either way.
      const beg = q => ({ ...fe, ...q, ...M.BEG_LOCK, dampingMode: 'ratio' }), { dampBalMode, bumpBalMode, ...rest } = p;
      eq(beg(p), beg({ ...rest, dampingBias: x.dampingBias, bumpDampingBias: x.bumpDampingBias }), `${at}: Beginner`);
    }
});
t('MANUAL bump beside EQUAL CATCH goes out as STANDARD with its bias; SAME goes out as it is', () => {
  // An app from before MANUAL runs EQUAL CATCH as SAME outside LANDING, and split bump like rebound.
  for (const gameMode of GAMES) for (const rideRef of REFS) for (const reb of [{}, MAN_REB]) for (const c of [CH, { ...CH, rideHeightF: null, rideHeightR: null }]) {
    const k = M.isPhysical(gameMode) ? 1000 : 1, at = `${gameMode} ${rideRef} ${JSON.stringify(reb)} ${c.rideHeightF}`;
    const fe = { ...M.DEF_FE, reboundZeta: 90, gameMode, rideRef, ...reb, rebManF: 8 * k, rebManR: 7 * k, ...MAN_BMP, bumpManF: 3 * k, bumpManR: 4.5 * k, bumpBalMode: 'catch' };
    const p = M.manualEquivalents(c, fe, 'street'), x = M.manualExact(c, fe, 'street');
    eq(p.bumpBalMode, 'standard', at); assert(!('bumpBalMode' in x) && !('bumpDampingBias' in x), `${at}: the exact values changed`);
    const o = asOldReader(M.encodeTune(c, fe, M.DEF_DR, 'pro')), b = run(o.ch, o.fe).tune;
    near(b.bumpF, 3 * k, 0.101 * k, at); near(b.bumpR, 4.5 * k, 0.101 * k, at);
    eq(keyOf(c, decoded(c, fe).fe), keyOf(c, fe), `${at}: this version prints the same`);
    assert(!('bumpBalMode' in M.manualEquivalents(c, { ...fe, bumpBalMode: 'same' }, 'street')), `${at}: SAME changed`);
  }
});
t('MANUAL rebound under a stored CO-SOLVE on REAR and SHARED uses the solved rear Hz', () => {
  // physics.baseZeta is worked out before CO-SOLVE moves the rear; the tune's own ζ is what the car has.
  let apart = 0;
  for (const rideRef of ['rear', 'shared']) {
    const fe = { ...M.DEF_FE, ...MAN_REB, rideRef, arbBalMode: 'coSolve' }, { physics, tune } = run(CH, fe);
    const want = M.refZeta(rideRef, tune.zetaF, tune.zetaR);
    near(M.manualExact(CH, fe, 'street').reboundZeta, want, 1e-9, rideRef);
    apart = Math.max(apart, Math.abs(physics.baseZeta - want));
    const o = asOldReader(M.encodeTune(CH, fe, M.DEF_DR, 'pro')), b = run(o.ch, o.fe).tune;
    near(b.rebF, 6, 0.1, rideRef); near(b.rebR, 4, 0.1, rideRef);
  }
  assert(apart > 1, `the stale ζ is only ${apart} away, so this proves nothing`);
});

section('crossing games');

t('Forza → BeamNG → Forza returns the same clicks', () => {
  const b = M.crossDampUnits({ ...ALL_MAN, gameMode: 'beamng' }, 'horizon');
  eq([b.rebManF, b.rebManR, b.bumpManF, b.bumpManR], [6000, 4000, 3600, 2400]);
  eq(M.crossDampUnits({ ...b, gameMode: 'horizon' }, 'beamng').rebManF, 6);
  for (const gm of ['horizon', 'motorsport']) for (let c = 10; c <= M.limitsOf(gm).damping * 10; c++) {
    const v = M.crossDampUnits({ ...M.crossDampUnits({ ...ALL_MAN, rebManF: c / 10, gameMode: 'beamng' }, gm), gameMode: gm }, 'beamng').rebManF;
    eq(v, c / 10, gm);
  }
});
t('Motorsport to Horizon holds clicks to 20', () => {
  eq(M.crossDampUnits({ ...ALL_MAN, rebManF: 35, gameMode: 'horizon' }, 'motorsport').rebManF, 20);
  eq(M.crossDampUnits({ ...ALL_MAN, rebManF: 15, gameMode: 'motorsport' }, 'horizon'), { ...ALL_MAN, rebManF: 15, gameMode: 'motorsport' });
});
t('values convert whether or not their mode is on, and blanks stay blank', () => {
  const b = M.crossDampUnits({ ...M.DEF_FE, rebManF: 5, rebManR: 4, bumpManF: 3, bumpManR: null, gameMode: 'beamng' }, 'horizon');
  eq(pickKeys(b, MAN_KEYS.slice(2)), { rebManF: 5000, rebManR: 4000, bumpManF: 3000, bumpManR: null });
  // Read as the old game runs them, rounded to 0.1 click, and held to the new game's 1 to 20.
  const c = M.crossDampUnits({ ...M.DEF_FE, rebManF: 300, rebManR: 4260, bumpManF: 26000, bumpManR: 1000, gameMode: 'horizon' }, 'beamng');
  eq(pickKeys(c, MAN_KEYS.slice(2)), { rebManF: 1, rebManR: 4.3, bumpManF: 20, bumpManR: 1 });
  eq(M.crossDampUnits({ ...M.DEF_FE, rebManF: 25, gameMode: 'beamng' }, 'horizon').rebManF, 20000, 'a value Horizon holds to 20');
  const same = { ...ALL_MAN, rebManF: 35 }; assert(M.crossDampUnits(same, 'horizon') === same, 'no change of game, no change of fe');
});

const CODE_TUNE = (fe = {}) => ({ ch: { ...CH }, fe: { ...ALL_MAN, ...fe }, dr: { ...M.DEF_DR } });
t('DAMPERS taken into another game are converted', () => {
  const cur = CODE_TUNE({ ...M.DEF_FE, gameMode: 'beamng' }), sel = { damp: true };
  const inc = M.matchIncoming(cur, CODE_TUNE(), sel), out = M.mergeTune(cur, inc, sel);
  eq([inc.fe.gameMode, inc.fe.rebManF, out.fe.gameMode, out.fe.dampCharMode], ['beamng', 6000, 'beamng', 'man']);
  eq([out.fe.rebManF, out.fe.rebManR, out.fe.bumpManF, out.fe.bumpManR], [6000, 4000, 3600, 2400]);
});
t('SPRINGS taken without DAMPERS convert the reader\'s own', () => {
  const code = CODE_TUNE({ gameMode: 'beamng', rebManF: 9000, rebManR: 9000 }), sel = { ch: true, ride: true };
  const cur = CODE_TUNE(), out = M.mergeTune(cur, M.matchIncoming(cur, code, sel), sel);
  eq([out.fe.gameMode, out.fe.rebManF, out.fe.bumpManR], ['beamng', 6000, 2400]);
  // With DAMPERS taken too they are the code's, already in its units.
  eq(M.mergeTune(cur, code, { ...sel, damp: true }).fe.rebManF, 9000);
});
t('held values keep their meaning when the load changes the game', () => {
  const cur = { ...ALL_MAN }, next = { ...M.DEF_FE, gameMode: 'beamng' };
  eq(M.heldFeValues(cur, next, ['rebManF', 'rebManR', 'rideManF', 'reboundZeta']), { rebManF: 6000, rebManR: 4000, rideManF: 400, reboundZeta: 70 });
  eq(M.heldFeValues(cur, { ...next, gameMode: 'horizon' }, ['rebManF']), { rebManF: 6 }, 'same game');
  eq(M.heldFeValues(cur, next, ['rebManF', 'gameMode']), { rebManF: 6, gameMode: 'horizon' }, 'the game is held too');
  eq(M.heldFeValues(cur, next, ['arbManF', 'bumpManF']), { arbManF: M.DEF_FE.arbManF, bumpManF: 3600 }, 'only the dampers convert');
});

section('missing and bad values');

t('a MANUAL mode with a missing or bad value loads as its default', () => {
  for (const [o, k, mode] of [[MAN_SPR, 'rideMan', 'rideStiffMode'], [MAN_REB, 'rebMan', 'dampCharMode'], [MAN_BMP, 'bumpMan', 'dampingMode']])
    for (const ax of ['F', 'R']) for (const bad of [null, NaN, 'x']) {
      const fe = { ...M.DEF_FE, ...o, [k + ax]: bad }, other = k + (ax === 'F' ? 'R' : 'F'), at = `${k}${ax} ${bad}`;
      for (const [name, out] of [['sanitizeTune', M.sanitizeTune({ ch: CH, fe, dr: M.DEF_DR }).fe], ['repairFe', M.repairFe(fe, fe)]]) {
        eq([out[mode], out[k + ax], out[other]], [M.DEF_FE[mode], null, o[other]], `${name} ${at}`);
        assert(printed(CH, out).every(Number.isFinite), `${name} ${at} prints ${printed(CH, out)}`);
      }
    }
  const good = { ...ALL_MAN }; assert(M.repairFe(good, good) === good, 'a good MANUAL record was rebuilt');
  eq(M.sanitizeTune({ ch: CH, fe: good, dr: M.DEF_DR }).fe.dampingMode, 'man');
});
t('a code\'s values are held to its own game', () => {
  const of = (gameMode, v) => { const f = M.sanitizeTune({ ch: CH, fe: { ...ALL_MAN, gameMode, rideManF: v, rebManF: v, bumpManR: v }, dr: M.DEF_DR }).fe; return [f.rideManF, f.rebManF, f.bumpManR]; };
  for (const [gm, top] of [['horizon', 20], ['motorsport', 40], ['beamng', 60000]]) { eq(of(gm, 60000), [60000, top, top], gm); eq(of(gm, 0), [1, 1, 1], gm); }
});

section('switching in and out');

const GROUP = { ride: ['springs', 0], damp: ['rebound', 4], bump: ['bump', 6] };
const ctxOf = (ch, fe) => { const { physics, tune } = run(ch, fe); return { ch, fe, buildType: 'street', phaseIn: null, su: su(fe.gameMode), physics, tune }; };
const switched = (to, ch, fe) => ({ ...fe, ...M.switchSeed(to, ctxOf(ch, fe)) });
const isMan = (fe, g) => !!M.manualOf(fe)[{ ride: 'spring', damp: 'reb', bump: 'bump' }[g]];
// Every number a switch out of MANUAL writes, and the range its control takes.
const SEED_RANGE = { rideStiffness: [0.5, 6], rearHzMult: [0.5, 3], rearHzMan: [0.5, 6], rideBottomG: [1, Infinity], reboundZeta: [1, 200], settleTarget: [0.1, 4],
  dampingBias: [-50, 50], bumpRatio: [1, 100], bumpZeta: [1, 115], landingPct: [10, 600], bumpDampingBias: [-50, 50] };
const inRange = (patch, at) => { for (const [k, v] of Object.entries(patch)) if (typeof v !== 'string') {
  assert(k in SEED_RANGE, `${at}: ${k} was written`); assert(Number.isFinite(v) && v >= SEED_RANGE[k][0] && v <= SEED_RANGE[k][1], `${at}: ${k} = ${v}`);
} };

t('into MANUAL: springs, rebound and bump each print what was on screen', () => {
  const r = seeded(31);
  for (let i = 0; i < 1000; i++) {
    const gm = GAMES[i % 3], ch = randCh(r, gm), fe = randFe(r, gm), was = printed(ch, fe);
    for (const g of ['ride', 'damp', 'bump']) {
      const next = switched(`${g}.man`, ch, fe), now = printed(ch, next), [name, k] = GROUP[g], at = `tune ${i} ${gm} ${name}`;
      assert(isMan(next, g), `${at}: not MANUAL`);
      eq(now.slice(k, k + 2), was.slice(k, k + 2), at);
      if (g !== 'damp') continue;
      eq(now.slice(0, 4), was.slice(0, 4), `${at}: springs and bars`);
    }
  }
});
t('into MANUAL rebound moves bump by more than one step in few tunes', () => {
  // The target is under 5%. Ordinary settings meet it. Settings drawn from the sliders' whole range don't (6 to 7%),
  // so that bound is what was measured. Most misses are TIME SYNC or HYBRID rebound with INDEPENDENT bump on SAME:
  // their split isn't in proportion to the anchor, so bump in rebound's ratio is another pair at any anchor.
  const share = ordinary => {
    const r = seeded(31), n = 3000; let any = 0, more = 0;
    for (let i = 0; i < n; i++) {
      const gm = GAMES[i % 3], ch = randCh(r, gm), fe = randFe(r, gm);
      if (ordinary) Object.assign(fe, { dampingBias: r.int(-15, 15), bumpDampingBias: r.int(-15, 15), reboundZeta: r.int(40, 95), settleTarget: r.int(30, 90) / 100,
        bumpRatio: r.int(40, 75), bumpZeta: r.int(20, 60), landingPct: r.int(50, 150) });
      // Measured at the wheel: BeamNG's menu step grows with the motion ratio.
      const a = run(ch, fe).tune, b = run(ch, switched('damp.man', ch, fe)).tune, d = Math.max(Math.abs(a.bumpF - b.bumpF), Math.abs(a.bumpR - b.bumpR)) / (M.isPhysical(gm) ? 100 : 0.1);
      if (d > 0.01) any++; if (d > 1.01) more++;
    }
    console.log(`       ${ordinary ? 'ordinary' : 'whole-range'} settings: bump moved in ${any} of ${n}, by more than one step in ${more} (${(100 * more / n).toFixed(1)}%)`);
    return more / n;
  };
  const o = share(true), w = share(false);
  assert(o < 0.05, `ordinary settings: ${o}`); assert(w < 0.075, `whole range: ${w}`);
});
t('into MANUAL bump: nothing moves', () => {
  const r = seeded(32);
  for (let i = 0; i < 1000; i++) {
    const gm = GAMES[i % 3], { ch, fe } = randMan(r, gm, [r.rnd() < 0.3, r.rnd() < 0.3, false]);
    const next = switched('bump.man', ch, fe); assert(isMan(next, 'bump'), `tune ${i}: not MANUAL`);
    eq(keyOf(ch, next), keyOf(ch, fe), `tune ${i} ${gm}`);
  }
});
t('LEAST ROCK: a switch that keeps the springs keeps the dampers, though it leaves FLAT RIDE\'s speed', () => {
  // LEAST ROCK is solved at Target Speed under FLAT RIDE and at 70 mph otherwise.
  const r = seeded(36), kept = {}, flat = { least: 0, standard: 0 };
  for (let i = 0; i < 900; i++) {
    const gm = GAMES[i % 3], ch = randCh(r, gm), fe = { ...randFe(r, gm), rearHzMode: 'flatRide', rideStiffMode: 'hz', arbBalMode: 'weight', dampBalMode: 'least', targetSpeed: r.pick([60, 90, 120, 160]), dampingBias: r.pick([-30, -15, 0, 15, 30]) };
    for (const to of ['hz.multiplier', 'hz.independent', 'ride.man']) {
      if (to === 'hz.independent' && fe.rideRef === 'shared') continue; // not offered there
      const was = printed(ch, fe), next = switched(to, ch, fe), now = printed(ch, next), std = { ...fe, dampBalMode: 'standard' };
      if (String(printed(ch, switched(to, ch, std))) !== String(printed(ch, std))) continue; // the springs can't be held, whatever the balance
      eq(now, was, `tune ${i} ${gm} ${to} ${fe.rideRef} bias ${fe.dampingBias}`);
      assert(Math.abs(next.dampingBias) <= 50, `tune ${i}: bias ${next.dampingBias}`); flat[next.dampBalMode]++; kept[to] = (kept[to] ?? 0) + 1;
    }
  }
  console.log(`       kept ${JSON.stringify(kept)}, on ${JSON.stringify(flat)}`);
  // At the slider's end neither LEAST ROCK nor STANDARD may reach the split: it lands on the slider, on one of them.
  for (let i = 0; i < 150; i++) {
    const gm = GAMES[i % 3], ch = randCh(r, gm), fe = { ...randFe(r, gm), rearHzMode: 'flatRide', rideStiffMode: 'hz', arbBalMode: 'weight', dampBalMode: 'least', targetSpeed: 120, dampingBias: r.pick([-50, 50]) }, p = switched('hz.multiplier', ch, fe);
    assert(Math.abs(p.dampingBias) <= 50 && ['least', 'standard'].includes(p.dampBalMode), `tune ${i}: ${p.dampBalMode} ${p.dampingBias}`);
  }
  assert(Object.keys(kept).length === 3 && Math.min(...Object.values(kept)) > 200, JSON.stringify(kept)); assert(flat.standard < 0.2 * flat.least, JSON.stringify(flat));
});
t('into MANUAL springs from CO-SOLVE lands on MECH', () => {
  const r = seeded(33);
  for (let i = 0; i < 1000; i++) {
    const gm = GAMES[i % 3], ch = randCh(r, gm), fe = { ...randFe(r, gm), arbMode: r.pick(['auto', 'share']) };
    const p = b => M.switchSeed('ride.man', ctxOf(ch, { ...fe, arbBalMode: b }));
    eq(p('coSolve').arbBalMode, 'mech', `tune ${i}`);
    for (const b of ['weight', 'neutral', 'chassis', 'mech']) assert(!('arbBalMode' in p(b)), `tune ${i}: ${b} was changed`);
  }
  // Under MAN bars CO-SOLVE isn't running, so there is nothing to replace.
  assert(!('arbBalMode' in M.switchSeed('ride.man', ctxOf(CH, { ...M.DEF_FE, arbMode: 'man', arbBalMode: 'coSolve' }))), 'MAN bars');
});
t('into MANUAL springs keeps the unit\'s own decimals where they hold the tune', () => {
  const p = (k, o = {}) => { const fe = { ...M.DEF_FE, rideStiffness: 2.137, ...o }; return M.switchSeed('ride.man', { ...ctxOf(CH, fe), su: M.springUnit(k) }); };
  const a = p('lbin'); eq([a.rideManF, a.rideManR].map(v => Number.isInteger(v)), [true, true], JSON.stringify(a));
  const b = p('nmm'), f = M.springUnit('nmm').f; for (const v of [b.rideManF, b.rideManR]) near(v * f * 10, Math.round(v * f * 10), 1e-6, 'N/mm to 0.1');
});

// Two axles within 2:1, the reach of STANDARD at ±50.
const within2 = (a, b) => Math.abs(Math.log2(b / a)) < 0.999;
t('out of MANUAL springs holds the tune when both Hz are 0.5–6', () => {
  const r = seeded(34), seen = { hz: 0, bottomG: 0, shared: 0, kept: 0 };
  for (let i = 0; i < 1000; i++) {
    const gm = GAMES[i % 3], { ch: c0, fe } = randMan(r, gm, [true, r.rnd() < 0.3, r.rnd() < 0.3]), { tune } = run(c0, fe), q = tune.rHz / tune.fHz;
    if (Math.min(tune.fHz, tune.rHz) < 0.5 || Math.max(tune.fHz, tune.rHz) > 6 || fe.rideRef === 'shared' && (q < 0.5 || q > 3)) continue;
    for (const mode of ['hz', 'bottomG']) {
      const ch = mode === 'hz' ? c0 : { ...c0, rideHeightF: 0.13, rideHeightR: 0.12 }, next = switched(`ride.${mode}`, ch, fe), at = `tune ${i} ${gm} ${fe.rideRef} ${fe.rearHzMode} → ${mode}`;
      eq([next.rideStiffMode, keyOf(ch, next)], [mode, keyOf(ch, fe)], at);
      // The ratio is stored whichever Ride Balance holds: Beginner's lock runs on it.
      near(next.rearHzMult, Math.max(0.5, Math.min(3, q)), 0.01, `${at} ratio`);
      // SHARED belongs to BOTTOM G's on Ride Ref. SHARED, INDEPENDENT to FRONT and REAR.
      assert(next.rearHzMode !== 'shared' || mode === 'bottomG' && fe.rideRef === 'shared', `${at} left on SHARED`);
      assert(next.rearHzMode !== 'independent' || fe.rideRef !== 'shared', `${at} left on INDEPENDENT`);
      if (mode === 'bottomG') near(next.rideBottomG, M.bottomGOf(next.rideStiffness, { front: 0.13, rear: 0.12, shared: 0.125 }[fe.rideRef]), 1e-12, `${at} g`);
      seen[mode]++; if (fe.rideRef === 'shared') seen.shared++; if (next.rearHzMode === fe.rearHzMode) seen.kept++;
    }
  }
  assert(Math.min(seen.hz, seen.bottomG) > 700 && seen.shared > 300 && seen.kept > 300, `too few checked: ${JSON.stringify(seen)}`);
});
t('out of MANUAL rebound and bump holds the tune when the split is within 2:1', () => {
  const r = seeded(35), seen = {}, kept = { n: 0, same: 0 };
  for (let i = 0; i < 1000; i++) {
    const gm = GAMES[i % 3], { ch: c0, fe } = randMan(r, gm, [r.rnd() < 0.5, true, true]);
    const ch = { ...c0, rideHeightF: 0.13, rideHeightR: 0.12 };
    for (const [to, reb] of [['damp.zeta', 1], ['damp.settle', 1], ['bump.ratio', 1], ['bump.independent', 1], ['bump.landing', 1], ['bump.ratio', 0], ['bump.independent', 0], ['bump.landing', 0]]) {
      const from = reb ? fe : { ...fe, dampCharMode: 'zeta' }, { tune: a, physics: p } = run(ch, from), damp = to.startsWith('damp'), at = `tune ${i} ${gm} ${fe.rideRef} ${fe.dampBalMode}/${fe.bumpBalMode} → ${to}${reb ? '' : ', rebound solved'}`;
      const z = damp ? [a.zetaF, a.zetaR] : [a.bumpZetaF, a.bumpZetaR], anchor = M.refZeta(fe.rideRef, ...z);
      if (!within2(...z) || Math.max(...z) > 200) continue;
      // SETTLE TIME can't name a ζ past critical, nor a time outside its slider.
      if (to === 'damp.settle') { const s = M.settleTimeFromZeta(anchor, M.settleRefHz(fe.rideRef, p.frontHz, p.rearHz)); if (anchor > 100 || s < 0.1 || s > 4) continue; }
      if (!damp && anchor > 115) continue;
      // LANDING's Drop stops at 10% and 600% of ride height.
      if (to === 'bump.landing') { const v = M.landingSeedPct(fe.rideRef, p.frontHz, a.rHzTarget, ch, anchor); if (v <= 10 || v >= 600) continue; }
      if (to === 'bump.ratio' && anchor > (reb ? M.refZeta(fe.rideRef, a.zetaF, a.zetaR) : p.baseZeta)) continue;
      const next = switched(to, ch, from);
      eq([next[damp ? 'dampCharMode' : 'dampingMode'], keyOf(ch, next)], [to.split('.')[1], keyOf(ch, from)], at);
      seen[to + reb] = (seen[to + reb] ?? 0) + 1; kept.n++; if (next.dampBalMode === fe.dampBalMode && next.bumpBalMode === fe.bumpBalMode) kept.same++;
    }
  }
  assert(Object.keys(seen).length === 8 && Math.min(...Object.values(seen)) > 100, `too few checked: ${JSON.stringify(seen)}`);
  assert(kept.same > 0.4 * kept.n, `the stored Balance Mode was kept in only ${kept.same} of ${kept.n}`);
});
t('EQUAL CATCH comes back from MANUAL bump with its own bias', () => {
  let n = 0;
  for (const gm of GAMES) for (const rideRef of REFS) for (const bumpDampingBias of [0, 25, -30]) for (const arbBalMode of ['weight', 'coSolve']) {
    const fe = { ...M.DEF_FE, gameMode: gm, rideRef, arbBalMode, rideStiffness: 2, dampingMode: 'landing', landingPct: 90, bumpBalMode: 'catch', bumpDampingBias };
    const man = { ...switched('bump.man', CH, fe), bumpDampingBias: 11, landingPct: 300 }, back = switched('bump.landing', CH, man), at = `${gm} ${rideRef} ${bumpDampingBias} ${arbBalMode}`;
    eq([back.bumpBalMode, keyOf(CH, back)], ['catch', keyOf(CH, fe)], at); near(back.bumpDampingBias, bumpDampingBias, 6, at); n++;
  }
  eq(n, 54);
});
t('MANUAL rebound under CO-SOLVE leaves on the solved rear Hz', () => {
  for (const gm of GAMES) for (const rideRef of REFS) for (const to of ['damp.zeta', 'damp.settle', 'bump.independent']) {
    const k = M.isPhysical(gm) ? 1000 : 1, fe = { ...M.DEF_FE, gameMode: gm, rideRef, arbBalMode: 'coSolve', dampCharMode: 'man', rebManF: 6 * k, rebManR: 5 * k, dampingMode: 'man', bumpManF: 4 * k, bumpManR: 3 * k };
    eq(keyOf(CH, switched(to, CH, fe)), keyOf(CH, fe), `${gm} ${rideRef} ${to}`);
  }
});
t('out of MANUAL past those limits lands within the new mode\'s range', () => {
  const r = seeded(36); let past = 0;
  for (let i = 0; i < 1000; i++) {
    const gm = GAMES[i % 3], ph = M.isPhysical(gm), { ch, fe } = randMan(r, gm, [true, true, true]), top = ph ? 60000 : M.limitsOf(gm).damping, lb = () => r.pick([1, 20, 300, 5000, 20000]), d = () => r.pick([1, top / 10, top]);
    Object.assign(fe, { rideManF: lb(), rideManR: lb(), rebManF: d(), rebManR: d(), bumpManF: d(), bumpManR: d() });
    for (const to of ['ride.hz', 'ride.bottomG', 'damp.zeta', 'damp.settle', 'bump.ratio', 'bump.independent', 'bump.landing']) {
      const patch = M.switchSeed(to, ctxOf(ch, fe)), next = { ...fe, ...patch }, at = `tune ${i} ${gm} → ${to}`;
      inRange(patch, at); assert(!isMan(next, to.split('.')[0]), `${at}: still MANUAL`);
      const k = printed(ch, next); assert(k.every(Number.isFinite), `${at}: ${k}`);
      if (keyOf(ch, next) !== keyOf(ch, fe)) past++;
    }
  }
  assert(past > 2000, `only ${past} switches were past a limit`);
});
t('a switch out of MANUAL writes no more decimals than it needs', () => {
  const p = M.switchSeed('damp.zeta', ctxOf(CH, { ...M.DEF_FE, ...MAN_REB, ...MAN_BMP }));
  for (const k of ['reboundZeta', 'dampingBias']) assert(String(p[k]).replace(/^[^.]*\.?/, '').length <= 3, `${k} = ${p[k]}`);
});
t('the ride and bump targets seed nothing while the group is not on MANUAL', () => {
  for (const to of ['ride.hz', 'ride.bottomG', 'bump.ratio', 'bump.independent', 'bump.landing']) eq(M.switchSeed(to, ctxOf(CH, M.DEF_FE)), {}, to);
});

section('Beginner');

t('Beginner: a MANUAL tune lands on HZ, MULTIPLIER, CHARACTER and BUMP RATIO', () => {
  const fe = M.begLockFe(CH, { ...ALL_MAN, rearHzMult: 2.6 }, 'street'), { tune } = run(CH, fe);
  eq([fe.rideStiffMode, fe.rearHzMode, fe.dampCharMode, fe.dampingMode, fe.dampingBias], ['hz', 'multiplier', 'zeta', 'ratio', 0]);
  near(tune.springF, 400, 1); near(tune.springR, 300, 1); near(tune.rebF, 6, 0.1);
});
t('Beginner keeps typed springs on every Ride Ref., and converting twice changes nothing', () => {
  const r = seeded(37); let n = 0;
  for (let i = 0; i < 1000; i++) {
    const gm = GAMES[i % 3], { ch, fe } = randMan(r, gm), once = M.begLockFe(ch, fe, 'street'), at = `tune ${i} ${gm} ${fe.rideRef}`;
    eq(M.manualOf(once), { spring: null, reb: null, bump: null }, at);
    eq(M.begLockFe(ch, once, 'street'), once, `${at}: again`);
    for (const [k, v] of Object.entries(M.BEG_LOCK)) eq(once[k], v, `${at} ${k}`);
    const a = run(ch, fe).tune, b = run(ch, once).tune, q = a.rHz / a.fHz;
    if (!M.manualOf(fe).spring || Math.min(a.fHz, a.rHz) < 0.5 || Math.max(a.fHz, a.rHz) > 6 || q < 0.5 || q > 3) continue;
    n++; for (const k of ['springF', 'springR']) near(b[k], a[k], a[k] * 0.004 + (M.isPhysical(gm) ? 3 : 0), `${at} ${k}`);
  }
  assert(n > 400, `only ${n}`);
});
t('Beginner prints typed bump back whatever rebound its lock turns on', () => {
  // The lock runs the stored Rebound ζ, not SETTLE TIME's, so the ratio is of that one.
  for (const o of [{ dampCharMode: 'settle', settleTarget: 0.8, reboundZeta: 90 }, { dampCharMode: 'settle', settleTarget: 0.35, reboundZeta: 60 }, { dampCharMode: 'zeta' }]) {
    const { tune } = run(CH, M.begLockFe(CH, { ...M.DEF_FE, ...o, dampingMode: 'man', bumpManF: 4, bumpManR: 3.5 }, 'street'));
    near(tune.bumpF, 4, 0.101, JSON.stringify(o));
  }
  // Rebound ζ 40 is under 4 clicks here: BUMP RATIO stops at 100% of it.
  const soft = M.begLockFe(CH, { ...M.DEF_FE, dampCharMode: 'settle', settleTarget: 0.35, reboundZeta: 40, dampingMode: 'man', bumpManF: 4, bumpManR: 3.5 }, 'street'), { tune } = run(CH, soft);
  eq([soft.bumpRatio, tune.bumpF], [100, tune.rebF]); assert(tune.rebF < 4, `rebound ${tune.rebF}`);
});
t('Beginner prints typed bump back on the Ride Ref. axle, across what the lock changes', () => {
  const r = seeded(38), seen = { settle: 0, zeta: 0, man: 0, shared: 0, coSolve: 0, springs: 0 };
  for (let i = 0; i < 6000; i++) {
    const gm = GAMES[i % 3], ph = M.isPhysical(gm), { ch, fe } = randMan(r, gm, [r.rnd() < 0.3, r.rnd() < 0.25, true]);
    // Bump at 20 to 90% of the rebound Beginner runs, so that most ratios are in range.
    const t0 = run(ch, M.begLockFe(ch, { ...fe, dampingMode: 'ratio' }, 'street')).tune, of = v => ph ? 100 * Math.ceil(v * r.int(20, 90) / 1e4) : Math.max(1, Math.round(v * r.int(20, 90) / 10) / 10);
    Object.assign(fe, { bumpManF: of(t0.rebF), bumpManR: of(t0.rebR) });
    const beg = M.begLockFe(ch, fe, 'street'), { tune: b } = run(ch, beg), at = `tune ${i} ${gm} ${fe.rideRef} ${fe.dampCharMode} ${fe.arbBalMode} ${fe.rearHzMode} ratio ${beg.bumpRatio}`;
    // Out of the ratio's range, or the pair was scaled to fit the clicks: no ratio gives it back.
    if (beg.bumpRatio >= 100 || beg.bumpRatio <= 1 || b.dampClamp.bmp || Math.min(b.bumpF, b.bumpR) <= (ph ? 100 : 1)) continue;
    const step = ph ? 101 : 0.101, mean = (f, q) => M.refZeta(fe.rideRef, f, q);
    near(mean(b.bumpF, b.bumpR), mean(fe.bumpManF, fe.bumpManR), step, at);
    seen[fe.dampCharMode]++; if (fe.rideRef === 'shared') seen.shared++; if (fe.arbBalMode === 'coSolve' && fe.arbMode !== 'man') seen.coSolve++; if (M.manualOf(fe).spring) seen.springs++;
  }
  assert(Math.min(...Object.values(seen)) > 300, `too few checked: ${JSON.stringify(seen)}`);
});
t('Beginner with MANUAL off gets the lock and nothing else', () => {
  const fe = { ...M.DEF_FE, dampingMode: 'independent', rideStiffMode: 'bottomG', rearHzMult: 1.4, dampingBias: 12 };
  eq(M.begLockFe(CH, fe, 'street'), { ...fe, ...M.BEG_LOCK });
  eq(M.begLockFe(CH, { ...fe, rearHzMult: null }, 'street').rearHzMult, 1);
});
t('Beginner\'s note names Stiffness, Rebound Mode and Bump Mode', () => {
  const has = fe => ['rideStiffMode', 'dampCharMode', 'dampingMode'].map(k => M.begLockChanges(fe).includes(k));
  eq(has(ALL_MAN), [true, true, true]); eq(has(M.DEF_FE), [false, false, false]);
  // Only MANUAL is reset: Beginner keeps INDEPENDENT bump and BOTTOM G's as stored.
  eq(has({ ...M.DEF_FE, dampingMode: 'independent', rideStiffMode: 'bottomG' }), [false, false, false]);
});

section('the boxes');

t('a typed spring or damper is what the output prints, in every unit and through JBEAM ADJUST', () => {
  const r = seeded(41);
  let n = 0;
  for (let i = 0; i < 3000; i++) {
    const gm = GAMES[i % 3], ph = M.isPhysical(gm), unit = M.springUnit(['lbin', 'nmm', 'kgfmm'][i % 9 / 3 | 0]), lim = M.limitsOf(gm);
    // JBEAM ADJUST and motion ratios are BeamNG's alone; set in Forza too, where they must do nothing.
    const ch = { ...CH, motionRatioF: r.int(50, 120) / 100, motionRatioR: r.int(50, 120) / 100 };
    for (const k of ['Spring', 'Bump', 'Reb']) for (const ax of ['F', 'R'])
      Object.assign(ch, { [`jbScale${k}${ax}`]: r.int(50, 300) / 100, [`jbOffset${k}${ax}`]: r.int(-10, 10) * 100 });
    for (const ax of ['F', 'R']) {
      const menu = ph ? 500 * r.int(10, 300) : r.int(10, 2000) / 10 ** unit.dp;
      const at = M.manSpringAt(ch, gm, unit, ax, menu), o = M.springOutAx(ch, { springF: at, springR: at }, gm, unit, ax);
      eq(o.value.toFixed(o.decimals), menu.toFixed(o.decimals), `${gm} ${unit.label} spring ${ax}`);
      for (const kind of ['Reb', 'Bump']) {
        const d = ph ? 100 * r.int(30, 600) : r.int(10, lim.damping * 10) / 10;
        const v = M.dampOut(M.manDampAt(ch, gm, kind, ax, d), lim, M.dampMr(ch, ax), M.jbAdj(ch, kind, ax));
        eq(v.value.toFixed(v.decimals), d.toFixed(v.decimals), `${gm} ${kind} ${ax}`);
        n++;
      }
    }
  }
  assert(n === 12000, `${n} dampers`);
});
t('a menu value an offset takes below nothing is held at nothing', () => {
  const ch = { ...CH, jbOffsetSpringF: -90000, jbOffsetRebF: -9000 };
  eq(M.manSpringAt(ch, 'beamng', null, 'F', 500), 0); eq(M.manDampAt(ch, 'beamng', 'Reb', 'F', 100), 0);
});

t('a box shows what the output prints, at the bottom of the range too', () => {
  const r = seeded(43);
  for (let i = 0; i < 3000; i++) {
    const gm = GAMES[i % 3], ph = M.isPhysical(gm), unit = M.springUnit('lbin'), lim = M.limitsOf(gm);
    const ch = { ...CH };
    if (ph) for (const ax of ['F', 'R']) { ch[`motionRatio${ax}`] = r.int(10, 120) / 100; for (const k of ['Spring', 'Bump', 'Reb']) ch[`jbOffset${k}${ax}`] = r.pick([0, 0, -1000, 1000]); }
    const menu = r.pick([0, 0, 0, 1, 2]), d = ph ? menu * 100 : r.int(100, lim.damping * 100) / 100, k = { rideStiffMode: 'man', dampCharMode: 'man', dampingMode: 'man' };
    for (const ax of ['F', 'R']) k[`rideMan${ax}`] = ph ? M.manSpringAt(ch, gm, unit, ax, menu * 500) : r.int(1, 900);
    for (const ax of ['F', 'R']) { k[`rebMan${ax}`] = M.manDampAt(ch, gm, 'Reb', ax, d); k[`bumpMan${ax}`] = M.manDampAt(ch, gm, 'Bump', ax, d); }
    const { tune } = run(ch, { ...M.DEF_FE, gameMode: gm, ...k }), p = o => o.value.toFixed(o.decimals);
    for (const ax of ['F', 'R']) {
      eq(p(M.manOutAx('spring', ch, gm, unit, ax, k[`rideMan${ax}`])), p(M.springOutAx(ch, tune, gm, unit, ax)), `${gm} spring ${ax}, menu ${menu}`);
      for (const [g, kind] of [['reb', 'Reb'], ['bump', 'Bump']])
        eq(p(M.manOutAx(g, ch, gm, unit, ax, k[g + 'Man' + ax])), p(M.dampOut(tune[g + ax], lim, M.dampMr(ch, ax), M.jbAdj(ch, kind, ax))), `${gm} ${g} ${ax}`);
    }
  }
  // The case found in review: 0 typed on a Motion Ratio of 0.5 runs at the 1 lb/in floor.
  eq(M.manOutAx('spring', { ...CH, motionRatioF: 0.5 }, 'beamng', null, 'F', 0).value, 500);
});
t('Forza clicks are kept to 0.1, and every click on that grid as typed', () => {
  for (const gm of ['horizon', 'motorsport']) for (let i = 10; i <= M.limitsOf(gm).damping * 10; i++) eq(M.manDampAt(CH, gm, 'Reb', 'F', i / 10), i / 10);
  eq([6.05, 6.04, 6.26].map(v => M.manDampAt(CH, 'horizon', 'Bump', 'R', v)), [6.1, 6, 6.3]);
});

section('Bump Balance picked under MANUAL rebound');

const leaveSame = (ch, fe, k) => M.sameBumpBias(k, { ch, fe, buildType: 'street', phaseIn: null, su: su(fe.gameMode), ...run(ch, fe) });

// Every tune whose bump still moves is scanned over the whole slider, to show that no bias would have held it,
// and over the range searched, to show that none there comes closer.
// Measured: 23 of 2400 move, 3 of them with the bias at an end of the slider (those can be out by more than a step).
t('leaving SAME holds the printed bump wherever a bias on the slider can', () => {
  let n = 0, moved = 0, worst = 0;
  const r = seeded(47);
  for (let i = 0; i < 600; i++) for (const k of ['standard', 'sync', 'hybrid', 'neutral']) {
    const fe = { ...M.DEF_FE, gameMode: GAMES[i % 3], rideRef: r.pick(REFS), rideStiffness: 1.75 + r.rnd(), rearHzMode: 'multiplier', rearHzMult: 0.8 + r.rnd() * 0.5,
      dampCharMode: 'man', dampingMode: r.pick(['ratio', 'independent']), bumpBalMode: 'same', bumpRatio: r.int(40, 80), bumpZeta: r.int(25, 50) };
    const u = M.isPhysical(fe.gameMode) ? 500 : 1; fe.rebManF = r.int(50, 90) / 10 * u; fe.rebManR = r.int(50, 90) / 10 * u;
    const bias = leaveSame(CH, fe, k), at = b => ({ ...fe, bumpBalMode: k, bumpDampingBias: b }), now = keyOf(CH, fe);
    n++; assert(Math.abs(bias) <= 50, `bias ${bias}`);
    if (keyOf(CH, at(bias)) === now) continue;
    moved++;
    for (let b = -5000; b <= 5000; b++) assert(keyOf(CH, at(b / 100)) !== now, `tune ${i} ${fe.gameMode} ${fe.rideRef} ${k}: ${bias} moves the bump, ${b / 100} holds it`);
    const a = printed(CH, fe), c = printed(CH, at(bias)), s = run(CH, fe);
    const off = b => { const p = printed(CH, at(b)); return Math.abs(p[6] - a[6]) + Math.abs(p[7] - a[7]); }, least = off(bias);
    const mid = Math.round(M.dampBiasFor(k, s.tune.zetaR / s.tune.zetaF, { ch: CH, ...s }, s.physics.bumpZeta) * 100);
    for (let b = Math.max(-5000, mid - 300); b <= Math.min(5000, mid + 300); b++)
      assert(off(b / 100) > least - 1e-6, `tune ${i} ${fe.gameMode} ${fe.rideRef} ${k}: ${bias} is ${least} out, ${b / 100} only ${off(b / 100)}`);
    if (Math.abs(bias) < 50) for (const x of [6, 7]) worst = Math.max(worst, Math.abs(a[x] - c[x]) / (M.isPhysical(fe.gameMode) ? 100 : 0.1));
  }
  eq(n, 2400); assert(moved <= n * 0.01 && worst < 1.01, `${moved} of ${n} moved, worst ${worst} steps`);
});
t('off MANUAL the bias is Damping Bias, as before; EQUAL CATCH starts at an equal drop', () => {
  const at = o => { const fe = { ...M.DEF_FE, dampingBias: 17, ...o }; return k => leaveSame(CH, fe, k); };
  eq(['standard', 'sync', 'catch'].map(at({})), [17, 17, 17]);
  eq(at({ ...MAN_REB, dampingMode: 'landing' })('catch'), 0);
});
t('stiffer springs under typed rebound lower ζ and keep the settle time; more weight lengthens it', () => {
  const at = (k, w) => { const ch = { ...CH, weight: CH.weight * w }, { tune } = run(ch, { ...M.DEF_FE, ...MAN_SPR, rideManF: 400 * k, rideManR: 300 * k, ...MAN_REB }); return [tune.zetaF, M.damperMetrics(tune, ch).settle.f]; };
  const [z, s] = at(1, 1), [z2, s2] = at(2, 1), [z3, s3] = at(1, 1.3);
  assert(z2 < z && z3 < z && s3 > s * 1.2); near(s2, s, 1e-9);
});

section('Bump Mode picked under MANUAL rebound');

// The three buttons other than MANUAL, and the control each writes.
const BUMP_CTL = { ratio: ['bumpRatio', 1, 100, 0.05], independent: ['bumpZeta', 1, 115, 0.05], landing: ['landingPct', 10, 600, 0.2] };
const bumpsOf = (ch, fe) => printed(ch, fe).slice(6);
const outBy = (a, b) => Math.round((Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])) * 1e3);

t('a Bump Mode click holds the printed bump wherever the new mode can, CO-SOLVE and Ride Ref. included', () => {
  const r = seeded(77);
  let ran = 0, moved = 0;
  for (let i = 0; i < 324; i++) {
    const gm = GAMES[i % 3], rideRef = REFS[Math.floor(i / 3) % 3], arbBalMode = i % 2 ? 'coSolve' : 'weight', from = BUMP_MODES[Math.floor(i / 9) % 3];
    const k = gm === 'beamng' ? 1000 : 1, F = r.int(30, 120) / 10, ch = { ...CH, ...r.pick([{}, { weight: 2400, frontBias: 45 }, { weight: 4200, frontBias: 60 }]) };
    const fe = { ...M.DEF_FE, gameMode: gm, rideRef, arbBalMode, rideStiffness: r.int(150, 350) / 100, rearHzMode: 'multiplier', rearHzMult: r.int(85, 130) / 100,
      dampCharMode: 'man', rebManF: F * k, rebManR: Math.round(F * r.int(70, 140) / 10) / 10 * k, dampingMode: from, bumpRatio: r.int(30, 90), bumpZeta: r.int(15, 60),
      landingPct: r.int(10, 200), bumpBalMode: r.pick(['same', 'same', 'standard', 'sync', 'hybrid', 'neutral']), bumpDampingBias: r.int(-20, 20) };
    const was = bumpsOf(ch, fe);
    for (const to of BUMP_MODES) {
      if (to === from) continue;
      ran++;
      const at = `tune ${i} ${gm} ${rideRef} ${arbBalMode} ${fe.bumpBalMode}: ${from} to ${to}`, [key, lo, hi, step] = BUMP_CTL[to];
      const patch = M.bumpModeSeed(to, ctxOf(ch, fe));
      eq(Object.keys(patch), ['dampingMode', key], at); eq(patch.dampingMode, to, at);
      assert(patch[key] >= lo && patch[key] <= hi, `${at}: ${key} ${patch[key]}`);
      const now = bumpsOf(ch, { ...fe, ...patch });
      if (!outBy(now, was)) continue;
      moved++;
      // The whole slider: nothing on it prints the bump that was there.
      for (let v = lo; v <= hi; v += step) assert(outBy(bumpsOf(ch, { ...fe, ...patch, [key]: v }), was), `${at}: ${patch[key]} moves ${was} to ${now}, ${v} holds it`);
    }
  }
  // What is left is past the new control: bump above rebound under BUMP RATIO, a drop off LANDING's 10-600%, bump over 115%.
  assert(moved < ran * 0.15, `${moved} of ${ran} moved`);
});
t('the near-default car: BUMP RATIO to INDEPENDENT and LANDING on Ride Ref. REAR with CO-SOLVE', () => {
  const fe = { ...M.DEF_FE, rideRef: 'rear', arbBalMode: 'coSolve', ...MAN_REB, rebManF: 7.3, rebManR: 6.8 }, was = bumpsOf(CH, fe);
  for (const to of ['independent', 'landing']) eq(bumpsOf(CH, { ...fe, ...M.bumpModeSeed(to, ctxOf(CH, fe)) }), was, to);
});
t('LANDING to BUMP RATIO keeps a bump scaled up to 1 click', () => {
  for (const [rebManF, rebManR] of [[6, 9], [4, 6], [9, 6], [5, 7.5], [12, 8]]) for (const rideRef of REFS) for (const landingPct of [10, 11, 13]) {
    const fe = { ...M.DEF_FE, rideStiffness: 3, rideRef, ...MAN_REB, rebManF, rebManR, dampingMode: 'landing', landingPct }, was = bumpsOf(CH, fe);
    eq(Math.min(...was), 1, 'on the floor');
    eq(bumpsOf(CH, { ...fe, ...M.bumpModeSeed('ratio', ctxOf(CH, fe)) }), was, `${rebManF} / ${rebManR} ${rideRef} ${landingPct}%`);
  }
});
t('with rebound solved, Bump Mode seeds are the anchor to 0.001, as before', () => {
  const r = seeded(78);
  for (let i = 0; i < 300; i++) {
    const gm = GAMES[i % 3], ch = { ...randCh(r, gm), rideHeightF: 0.13, rideHeightR: 0.12 }, fe = randFe(r, gm), c = ctxOf(ch, fe), p = c.physics, z = M.bumpAnchorOf(p, c.tune, ch);
    const cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    if (fe.dampingMode !== 'ratio') eq(M.bumpModeSeed('ratio', c), { dampingMode: 'ratio', bumpRatio: cl(M.seedKeep(100 * z / p.baseZeta), 1, 100) });
    if (fe.dampingMode !== 'independent') eq(M.bumpModeSeed('independent', c), { dampingMode: 'independent', bumpZeta: cl(M.seedKeep(z), 1, 115) });
    if (fe.dampingMode !== 'landing') eq(M.bumpModeSeed('landing', c), { dampingMode: 'landing', landingPct: M.landingSeedPct(p.rideRef, p.frontHz, c.tune.rHzTarget ?? c.tune.rHz, ch, p.bumpZeta) });
  }
});

section('extremes');

t('extremes stay finite', () => {
  let n = 0;
  for (const lb of [1, 40, 3000, 20000]) for (const d of [0, 1, 20, 60000]) for (const gameMode of GAMES) for (const rideRef of REFS)
    for (const dampingMode of [...BUMP_MODES, 'man']) for (const bumpBalMode of ['same', 'sync', 'catch']) {
      const fe = { ...M.DEF_FE, gameMode, rideRef, bumpBalMode, dampingMode, rideStiffMode: 'man', rideManF: lb, rideManR: 2 * lb,
        dampCharMode: 'man', rebManF: d, rebManR: d, bumpManF: d, bumpManR: d };
      for (const [k, v] of Object.entries(run(CH, fe).tune)) if (typeof v === 'number') {
        n++; assert(Number.isFinite(v), `${k} = ${v} at ${lb} lb/in, damper ${d}, ${gameMode} ${rideRef} ${dampingMode} ${bumpBalMode}`);
      }
    }
  assert(n > 10000, `only ${n} fields read`);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
