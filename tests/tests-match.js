// SUSP.OS — share mode matching tests (LOAD CODE matches a code's modes to the reader's car)
// Run with: node tests/tests-match.js
// No dependencies required.
//
// LIKE tests-share.js, THIS FILE READS index.html. The matching is a promise about the real
// solve (solveTune) and the real mode-switch seeds (switchSeed): a mirrored copy of either
// would prove nothing the moment one of them changed.
//
// What it guards:
//   1. switchSeed still seeds every mode switch exactly as it did before seedSpecOf took its
//      closed forms out (frozen results on three cars).
//   2. targetsOf reads what a tune did, and scoreOption marks a candidate against it, with
//      the miss and its cause when a target is out of reach.
//   3. Each selector's options hit the sender's targets on the sender's own car (self-match)
//      and on other cars within tolerance, or say what they missed.
//   4. matchCode / mergeMatched: AS SENT is today's merge, the reader keeps their game, and
//      HOLD, tier, layout and ride heights decide what is offered.
//   5. A tune typed in Tune Check's DECODE (decodeStage): with every pick AS TYPED it is the tune in
//      DECODE's table, and the table follows the picks.
//
// If the slice() markers below stop matching, index.html has been reorganised — fix the
// markers rather than deleting the test.

const fs = require('fs');
const path = require('path');

// --freeze-picks <file> records from another version's index.html.
const src = fs.readFileSync(process.argv[2] === '--freeze-picks' ? process.argv[3] : path.join(__dirname, '..', 'index.html'), 'utf8');
const slice = (a, b) => {
  const i = src.indexOf(a), j = src.indexOf(b, i);
  if (i < 0 || j < 0 || j <= i) throw new Error(`index.html slice failed: "${a}" .. "${b}"`);
  return src.slice(i, j);
};
const has = name => new RegExp(`\\b(const|let|function)\\s+${name}\\b`).test(src);
const MATCH_NAMES = ['MATCH_KEYS', 'MATCH_NEAR', 'targetsOf', 'matchTolerances', 'fitOf', 'matchSolve',
  'senderPhOf', 'scoreOption', 'seedSpecOf', 'balKeyOf', 'matchArbBal', 'matchArbStiff', 'matchRideStiff', 'matchRideBal',
  'matchRebound', 'matchDampBal', 'matchBumpMode', 'matchBumpBal', 'MATCH_SELECTORS', 'MATCH_COPY', 'matchCode',
  'defaultPicks', 'mergeMatched', 'MATCH_SOLVE_BUDGET', 'matchOptionFe', 'matchValueText', 'manSpringAt', 'dampBiasFor', 'refZeta',
  'matchPatchOf', 'decodeStage', 'decodePatch', 'decodeResult', 'decodeRows', 'decodeCurrent', 'begLockFe', 'manualOf', 'checkArbRs'];

let solves = 0;
const M = new Function('countSolve',
  slice('// ── colour meanings ──', 'const KG_TO_LB=') + '\n' +
  slice('const DEF_CH=', 'const BRAKE_BIAS_SCALE=') + '\n' +
  slice('const GAME_MODE_ENC=', 'const CODEC_FIELDS=') + '\n' +
  // solveTune is made reassignable so every full solve can be counted (the matching budget).
  slice('const KG_TO_LB=', 'const arbRowMeta=').replace('const solveTune=(', 'let solveTune=(') + '\n' +
  'const _solveTune=solveTune;solveTune=(...a)=>{countSolve();return _solveTune(...a);};\n' +
  // fmtSigned (a one-liner far below) prints the picker's signed values (matchValueText).
  slice('const fmtSigned=', '\n') + '\n' +
  // DECODE's functions, which stage a typed tune here.
  slice('const computeCheck=', '// ── Balance Guide readouts ──') + '\n' + slice('const BEG_LOCK=', '// Vehicle DNA factory archetypes') + '\n' +
  (src.includes('// ── Share mode matching ──') ? slice('// ── Share mode matching ──', 'const mergeDefaults=') + '\n' : '') +
  slice('const DNA_ARCHETYPES=', 'const Hint=') + '\n' +
  // HIDE_OPTS, heldFields and buildModeOffered: which options a selector offers, as the UI draws it.
  slice('// ── Section visibility', '// Every preset authors damping') + '\n' +
  slice('const CODEC_FIELDS=', 'const sanitizeTune=') + '\n' +
  slice('const sanitizeTune=', '\nconst useTwoTap') + '\n' +
  'return{DEF_CH,DEF_FE,DEF_DR,CARRY_BIT,encodeTune,decodeTune,sanitizeTune,mergeTune,carriedSel,crossArbUnits,' +
  'solveTune,resolveFeEffective,printedTuneKey,springUnit,switchSeed,HZ_MAX,gripNeutralOf,rollKOf,isPhysical,' +
  'buildModeOffered,balTargetModeOf,limitsOf,hasRideHeights,bottomGOf,hzOfBottomG,carriesOf,partCarried,heldFields,driveFrontOf,awdCenterOf,' +
  MATCH_NAMES.map(n => `${n}:typeof ${n}==='undefined'?undefined:${n}`).join(',') + '};'
)(() => { solves++; });

let pass = 0, fail = 0;
// Recording prints the fixture alone.
if (process.argv[2] === '--freeze-picks') console.log = () => {};
const t = (name, fn) => {
  try { fn(); pass++; console.log(`  ✓  ${name}`); }
  catch (e) { fail++; console.log(`  ✗  ${name}\n       ${e.message}`); }
};
const section = s => console.log(`\n── ${s} ──`);
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
const near = (a, b, tol, what) => assert(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b} (±${tol})`);

const suOf = g => g === 'beamng' ? null : M.springUnit('lbin');
const solve = (chO, feO, drO) => {
  const ch = { ...M.DEF_CH, ...chO }, fe = { ...M.DEF_FE, ...feO }, dr = { ...M.DEF_DR, ...drO };
  const r = M.solveTune(ch, M.resolveFeEffective(ch, fe, dr.buildType, null), fe.gameMode, dr.buildType, null);
  return { ch, fe, dr, physics: r.physics, tune: r.tune };
};
const seedCtx = s => ({ ch: s.ch, fe: s.fe, buildType: s.dr.buildType, phaseIn: null, su: suOf(s.fe.gameMode), physics: s.physics, tune: s.tune });

// Three cars for the frozen switchSeed results: the default car, a heavy nose-heavy one on SHARE
// in BeamNG, and a light tail-heavy one on MAN bars.
const SEED_CARS = [
  ['default AUTO', {}, {}],
  ['heavy SHARE beamng', { weight: 4400, frontBias: 60 }, { gameMode: 'beamng', arbMode: 'share', arbShareMan: 31, rideRef: 'rear', rearHzMode: 'independent', rearHzMan: 2.4 }],
  ['light MAN', { weight: 2200, frontBias: 42 }, { arbMode: 'man', arbManF: 22, arbManR: 14, dampCharMode: 'settle', settleTarget: 0.4 }],
];
const SEED_TO = ['arb.auto', 'arb.roll', 'arb.share', 'arb.wheel', 'arb.basic', 'damp.settle', 'damp.zeta', 'hz.independent', 'hz.multiplier'];

if (process.argv[2] === '--freeze') {
  const out = {};
  for (const [n, c, f] of SEED_CARS) { const s = solve(c, f); out[n] = Object.fromEntries(SEED_TO.map(to => [to, M.switchSeed(to, seedCtx(s))])); }
  console.log(JSON.stringify(out));
  process.exit(0);
}

const need = (...names) => { const m = names.filter(n => M[n] === undefined); if (m.length) throw new Error('not defined: ' + m.join(', ')); };

section('switchSeed: unchanged by seedSpecOf');
// switchSeed's results before its closed forms moved into seedSpecOf, frozen. Regenerate only for
// a deliberate change to a seed: node tests/tests-match.js --freeze
const FROZEN_SEEDS = {"default AUTO":{"arb.auto":{"arbMode":"auto","arbAutoOffset":0},"arb.roll":{"arbMode":"roll","arbTargetRollMan":1.81},"arb.share":{"arbMode":"share","arbShareMan":23},"arb.wheel":{"arbMode":"wheel","arbWheelMan":17.8},"arb.basic":{"arbMode":"basic","arbBasicMan":21.47},"damp.settle":{"dampCharMode":"settle","settleTarget":0.299},"damp.zeta":{"dampCharMode":"zeta","reboundZeta":70},"hz.independent":{"rearHzMode":"independent","rearHzMan":2.1},"hz.multiplier":{"rearHzMode":"multiplier","rearHzMult":1.2}},"heavy SHARE beamng":{"arb.auto":{"arbMode":"auto","arbAutoOffset":-20.5},"arb.roll":{"arbMode":"roll","arbTargetRollMan":1.27},"arb.share":{"arbMode":"share","arbShareMan":31},"arb.wheel":{"arbMode":"wheel","arbWheelMan":35},"arb.basic":{"arbMode":"basic","arbBasicMan":59},"damp.settle":{"dampCharMode":"settle","settleTarget":0.2991},"damp.zeta":{"dampCharMode":"zeta","reboundZeta":70},"hz.independent":{"rearHzMode":"independent","rearHzMan":2.4},"hz.multiplier":{"rearHzMode":"multiplier","rearHzMult":0.73}},"light MAN":{"arb.auto":{"arbMode":"auto","arbAutoOffset":-16},"arb.roll":{"arbMode":"roll","arbTargetRollMan":1.5},"arb.share":{"arbMode":"share","arbShareMan":34.2},"arb.wheel":{"arbMode":"wheel","arbWheelMan":46.9},"arb.basic":{"arbMode":"basic","arbBasicMan":26.7},"damp.settle":{"dampCharMode":"settle","settleTarget":0.4},"damp.zeta":{"dampCharMode":"zeta","reboundZeta":52.34},"hz.independent":{"rearHzMode":"independent","rearHzMan":2.1},"hz.multiplier":{"rearHzMode":"multiplier","rearHzMult":1.2}}};
for (const [n, c, f] of SEED_CARS) t(`every switch seeds as before: ${n}`, () => {
  const s = solve(c, f);
  for (const to of SEED_TO) {
    const got = JSON.stringify(M.switchSeed(to, seedCtx(s))), want = JSON.stringify(FROZEN_SEEDS[n][to]);
    assert(got === want, `${to}: ${got} vs ${want}`);
  }
});

section('targets, tolerances and the scorer');
const base = solve({}, {});
t('targetsOf reads what the tune did', () => {
  need('targetsOf');
  const T = M.targetsOf(base.ch, base.tune, base.fe), u = base.tune;
  const want = {
    fHz: u.fHz, hzRatio: u.rHz / u.fHz, arbShare: u.arbShare,
    balOffset: u.mechBalance - M.gripNeutralOf(base.ch, base.fe.gameMode, M.rollKOf(u)),
    rebZeta: u.zetaF, rebRatio: u.zetaR / u.zetaF, bumpZeta: u.bumpZetaF, bumpRatio: u.bumpZetaR / u.bumpZetaF,
  };
  assert(JSON.stringify(Object.keys(T).sort()) === JSON.stringify([...M.MATCH_KEYS].sort()), 'keys ' + Object.keys(T));
  for (const k of M.MATCH_KEYS) near(T[k], want[k], 1e-9, k);
});
t('a tune scored against its own targets fits', () => {
  need('scoreOption', 'targetsOf');
  const T = M.targetsOf(base.ch, base.tune, base.fe);
  const s = M.scoreOption({ ch: base.ch, fe: base.fe, dr: base.dr, ph: null }, {}, T, M.MATCH_KEYS);
  assert(s.fit === 'ok', `fit ${s.fit} miss ${JSON.stringify(s.miss)}`);
  assert(s.cause === null, 'cause ' + s.cause);
});
t('unreachable target: a miss with a cause, nothing NaN', () => {
  need('scoreOption', 'targetsOf');
  const T = { ...M.targetsOf(base.ch, base.tune, base.fe), fHz: M.HZ_MAX + 1 };
  const s = M.scoreOption({ ch: base.ch, fe: base.fe, dr: base.dr, ph: null }, { rideStiffness: M.HZ_MAX + 1 }, T, ['fHz', 'hzRatio']);
  assert(s.fit === 'miss', 'fit ' + s.fit);
  assert(Object.values(s.miss).every(Number.isFinite), 'miss ' + JSON.stringify(s.miss));
  assert(typeof s.cause === 'string' && s.cause.length > 0, 'cause ' + s.cause);
});
t('fitOf: within tolerance ok, within the near band near, else miss', () => {
  need('fitOf');
  assert(M.fitOf(0.004, 0.005, 0.05) === 'ok', 'ok');
  assert(M.fitOf(-0.012, 0.005, 0.05) === 'near', 'near by floor');
  assert(M.fitOf(0.06, 0.005, 0.05) === 'miss', 'miss');
  assert(M.fitOf(0.25, 0.1, 0.05) === 'near', 'near by 3× tolerance');
});

// A selector's context on a car: the fe the options patch, and what the selector offers there.
const ctxOf = (s, tier = 'pro') => ({ ch: s.ch, fe: s.fe, dr: s.dr, ph: null, tier,
  offered: (g, v, p = {}) => M.buildModeOffered(g, v, { ch: s.ch, fe: { ...s.fe, ...p }, dr: s.dr }, tier, s.fe.gameMode) });
const scored = (ctx, opts, T, keys) => opts.map(o => ({ ...o, ...M.scoreOption(ctx, o.patch, T, o.keys ?? keys, o.why) }));
const showFit = r => r.map(o => `${o.key}:${o.fit}${o.cause ? '(' + o.cause + ')' : ''}`).join(' ');

section('ARB Balance');
const BAL_SENDERS = [
  ['weight', { arbBalMode: 'weight', arbBias: 12 }],
  ['weight opposite', { arbBalMode: 'weight', arbSplitOpposite: true, arbBias: -8 }],
  ['chassis', { arbBalMode: 'chassis', arbBias: 5 }],
  ['neutral cancel', { arbBalMode: 'neutral', arbBias: 10 }],
  ['neutral equal', { arbBalMode: 'neutral', arbNeutralEqual: true }],
  ['mech grip', { arbBalMode: 'mech', arbBalTargetMode: 'grip', arbBalDelta: 0.03 }],
  ['mech natural', { arbBalMode: 'mech', arbBalTargetMode: 'natural', arbBalTarget: 0.02 }],
  ['mech range', { arbBalMode: 'mech', arbBalTargetMode: 'range', arbBalDelta: -0.02 }],
  ['coSolve abs', { arbBalMode: 'coSolve', arbBalTargetMode: 'abs', arbBalAbs: 0.55 }],
];
for (const [n, f] of BAL_SENDERS) t(`arb bal self-match: ${n}`, () => {
  need('matchArbBal', 'balKeyOf');
  const s = solve({}, f), T = M.targetsOf(s.ch, s.tune, s.fe), ctx = ctxOf(s);
  const r = scored(ctx, M.matchArbBal(ctx, T), T, ['balOffset']);
  const own = r.find(o => o.key === M.balKeyOf(s.fe));
  assert(own, `no option ${M.balKeyOf(s.fe)} in ${r.map(o => o.key)}`);
  assert(own.fit === 'ok', `own mode ${own.key}: ${own.fit} ${JSON.stringify(own.miss)}`);
  for (const o of r) assert(o.fit === 'ok' || o.cause, `${o.key} ${o.fit} without a cause`);
});
t('arb bal cross chassis: nose-heavy sender, tail-heavy reader', () => {
  need('matchArbBal');
  const snd = solve({ frontBias: 56 }, { arbBalMode: 'mech', arbBalTargetMode: 'grip', arbBalDelta: 0.04 }), T = M.targetsOf(snd.ch, snd.tune, snd.fe);
  const rd = solve({ frontBias: 47 }, {}), ctx = ctxOf(rd);
  const r = scored(ctx, M.matchArbBal(ctx, T), T, ['balOffset']);
  for (const o of r) {
    assert(o.fit !== 'ok' || Math.abs(o.miss.balOffset) <= 0.01 + 1e-9, `${o.key} ok but missed ${o.miss.balOffset}`);
    assert(o.fit === 'ok' || o.cause, `${o.key} ${o.fit} without a cause`);
  }
  assert(r.some(o => o.key.startsWith('neutral.')), 'NEUTRAL not offered: ' + showFit(r));
  for (const k of ['mech.grip', 'mech.abs', 'weight.same']) {
    const o = r.find(x => x.key === k);
    assert(o && o.fit === 'ok', `${k} should reach: ${showFit(r)}`);
  }
});
t('arb bal tiers: INT is offered no PRO balance modes', () => {
  need('matchArbBal');
  const s = solve({}, {}), T = M.targetsOf(s.ch, s.tune, s.fe);
  const keys = M.matchArbBal(ctxOf(s, 'intermediate'), T).map(o => o.key);
  assert(['weight.same', 'weight.opposite', 'neutral.cancel', 'neutral.equal'].every(k => keys.includes(k)), 'keys ' + keys);
  assert(!keys.some(k => /^(chassis|mech|coSolve)\./.test(k)), 'PRO keys at INT: ' + keys);
});
t('arb bal CO-SOLVE options are scored on the spring ratio too', () => {
  need('matchArbBal');
  const s = solve({}, {}), T = M.targetsOf(s.ch, s.tune, s.fe);
  const co = M.matchArbBal(ctxOf(s), T).filter(o => o.key.startsWith('coSolve.'));
  assert(co.length && co.every(o => (o.keys ?? []).includes('hzRatio')), JSON.stringify(co.map(o => o.keys)));
});

section('ARB Stiffness');
const STIFF_SENDERS = [
  ['default AUTO', {}, {}],
  ['heavy SHARE beamng', { weight: 4400, frontBias: 60 }, { gameMode: 'beamng', arbMode: 'share', arbShareMan: 31 }],
  ['light ROLL', { weight: 2200, frontBias: 42 }, { arbMode: 'roll', arbTargetRollMan: 1.4 }],
];
for (const [n, c, f] of STIFF_SENDERS) t(`arb stiff self-match: ${n}`, () => {
  need('matchArbStiff');
  const s = solve(c, f), T = M.targetsOf(s.ch, s.tune, s.fe), ctx = ctxOf(s);
  const opts = M.matchArbStiff(ctx, T);
  assert(opts.length >= 4, 'options ' + opts.map(o => o.key));
  const phys = M.isPhysical(s.fe.gameMode);
  for (const o of opts) {
    if (o.key === 'man') continue;
    const mine = solve(c, { ...f, ...o.patch }).tune, seed = solve(c, { ...f, ...M.switchSeed('arb.' + o.key, seedCtx(s)) }).tune;
    const click = phys ? 0.01 * Math.max(1, seed.rsAbF + seed.rsAbR) : 0.1 + 1e-9;
    near(mine.arbF, seed.arbF, click, `${o.key} front bar`);
    near(mine.arbR, seed.arbR, click, `${o.key} rear bar`);
  }
  const sc = scored(ctx, opts, T, ['arbShare']);
  for (const o of sc) assert(o.fit !== 'miss', `${o.key} missed its own car: ${JSON.stringify(o.miss)} ${o.cause}`);
});
t('share to budget: SHARE % carries the bar share straight across', () => {
  need('matchArbStiff');
  const s = solve({}, {}), T = { ...M.targetsOf(s.ch, s.tune, s.fe), arbShare: 38 };
  const o = M.matchArbStiff(ctxOf(s), T).find(x => x.key === 'share');
  near(o.patch.arbShareMan, 38, 0.05, 'arbShareMan');
});
t('ceiling miss: a share the bars cannot reach names the ceiling', () => {
  need('matchArbStiff');
  const s = solve({}, { rideStiffness: 1.2 }), T = { ...M.targetsOf(s.ch, s.tune, s.fe), arbShare: 80 };
  const ctx = ctxOf(s), r = scored(ctx, M.matchArbStiff(ctx, T), T, ['arbShare']);
  const o = r.find(x => x.key === 'share');
  assert(o.fit === 'miss', `share fit ${o.fit} ${JSON.stringify(o.miss)}`);
  assert(o.cause === 'bars at the ceiling', 'cause ' + o.cause);
});
t('MAN bars land in the reader\'s units', () => {
  need('matchArbStiff');
  for (const g of ['horizon', 'beamng']) {
    const s = solve({}, { gameMode: g }), T = M.targetsOf(s.ch, s.tune, s.fe);
    const o = M.matchArbStiff(ctxOf(s), T).find(x => x.key === 'man');
    const r = solve({}, { gameMode: g, ...o.patch }).tune;
    near(r.arbShare, T.arbShare, g === 'beamng' ? 0.5 : 1.5, `${g} MAN share`);
  }
});

section('SPRINGS');
const RH = { rideHeightF: 0.132, rideHeightR: 0.132 };
// ctx with the reader's own fe (own) and the code's (sent): SPRINGS options keep the reader's Ride Ref.
const withOwn = (ctx, own, sent) => ({ ...ctx, own, sent });
t('ride self-match: MULTIPLIER and INDEPENDENT equal the mode switch', () => {
  need('matchRideBal');
  for (const [c, f] of [[{}, {}], [{ weight: 4400 }, { rideRef: 'rear', rearHzMode: 'independent', rearHzMan: 2.4 }]]) {
    const s = solve(c, f), T = M.targetsOf(s.ch, s.tune, s.fe), ctx = withOwn(ctxOf(s), s.fe, s.fe);
    const opts = M.matchRideBal(ctx, T);
    for (const k of ['multiplier', 'independent']) {
      const o = opts.find(x => x.key === k), seed = M.switchSeed('hz.' + k, seedCtx(s));
      assert(o, `no ${k}: ${opts.map(x => x.key)}`);
      const fld = k === 'multiplier' ? 'rearHzMult' : 'rearHzMan';
      near(o.patch[fld], seed[fld], 0.006, `${k} ${fld}`);
    }
    for (const o of scored(ctx, opts, T, ['fHz', 'hzRatio'])) assert(o.fit !== 'miss' || o.cause, `${o.key} miss without cause`);
  }
});
t('ride ref kept: a reader on REAR gets rear Hz in Ride Stiffness', () => {
  need('matchRideStiff');
  const snd = solve({}, {}), T = M.targetsOf(snd.ch, snd.tune, snd.fe);
  const rd = solve({}, { rideRef: 'front' }), own = { ...rd.fe, rideRef: 'rear' };
  const o = M.matchRideStiff(withOwn(ctxOf(rd), own, snd.fe), T).find(x => x.key === 'hz');
  assert(o.patch.rideRef === 'rear', 'rideRef ' + o.patch.rideRef);
  near(o.patch.rideStiffness, T.fHz * T.hzRatio, 0.0011, 'rideStiffness');
});
t('bottomG needs ride heights, and hits the front Hz when it has them', () => {
  need('matchRideStiff', 'matchRideBal');
  const snd = solve(RH, {}), T = M.targetsOf(snd.ch, snd.tune, snd.fe);
  const no = solve({}, {}), ctxNo = withOwn(ctxOf(no), no.fe, snd.fe);
  assert(!M.matchRideStiff(ctxNo, T).some(o => o.key === 'bottomG'), 'bottomG without ride heights');
  assert(!M.matchRideBal(ctxNo, T).some(o => o.key === 'shared'), 'shared without ride heights');
  const yes = solve(RH, {}), ctx = withOwn(ctxOf(yes), yes.fe, snd.fe);
  const o = M.matchRideStiff(ctx, T).find(x => x.key === 'bottomG');
  assert(o, 'no bottomG with ride heights');
  const r = M.scoreOption(ctx, o.patch, T, ['fHz']);
  assert(r.fit === 'ok', `bottomG ${r.fit} ${JSON.stringify(r.miss)} ${JSON.stringify(o.patch)}`);
});
t('flatRide scored: sets the mode (and the sender\'s speed) and has a fit', () => {
  need('matchRideBal');
  const snd = solve({}, { rearHzMode: 'flatRide', targetSpeed: 90 }), T = M.targetsOf(snd.ch, snd.tune, snd.fe);
  const rd = solve({ weight: 2800 }, {}), ctx = withOwn(ctxOf(rd), rd.fe, snd.fe);
  const o = M.matchRideBal(ctx, T).find(x => x.key === 'flatRide');
  assert(o && o.patch.rearHzMode === 'flatRide' && o.patch.targetSpeed === 90, JSON.stringify(o?.patch));
  const r = M.scoreOption(ctx, o.patch, T, ['fHz', 'hzRatio']);
  assert(['ok', 'near', 'miss'].includes(r.fit) && Object.values(r.miss).every(Number.isFinite), JSON.stringify(r.miss));
});
t('MECH, SHARED and FLAT RIDE keep the front Hz on a REAR reader', () => {
  need('matchRideBal');
  const snd = solve(RH, {}), T = M.targetsOf(snd.ch, snd.tune, snd.fe);
  const rd = solve(RH, { rideRef: 'rear' }), ctx = withOwn(ctxOf(rd), rd.fe, snd.fe);
  for (const o of M.matchRideBal(ctx, T).filter(x => ['mech', 'flatRide'].includes(x.key))) {
    const r = M.scoreOption(ctx, o.patch, T, ['fHz']);
    assert(r.fit !== 'miss', `${o.key} front Hz ${r.fit} ${JSON.stringify(r.miss)}`);
  }
});

section('DAMPERS');
const DAMP_SENDERS = [
  ['default', {}, {}],
  ['heavy SYNC rear-ref beamng', { weight: 4400, frontBias: 58 }, { gameMode: 'beamng', rideRef: 'rear', dampBalMode: 'sync', dampingBias: 10 }],
  ['light STANDARD settle', { weight: 2200, frontBias: 44 }, { dampCharMode: 'settle', settleTarget: 0.45, dampBalMode: 'standard', dampingBias: -12 }],
];
for (const [n, c, f] of DAMP_SENDERS) t(`damp self-match: ${n}`, () => {
  need('matchRebound', 'matchDampBal');
  const s = solve(c, f), T = M.targetsOf(s.ch, s.tune, s.fe), ctx = withOwn(ctxOf(s), s.fe, s.fe);
  const reb = M.matchRebound(ctx, T);
  const z = reb.find(o => o.key === 'zeta'), st = reb.find(o => o.key === 'settle');
  // Matching aims at the ζ the rounded clicks print, the seed at the anchor behind them: they can sit
  // half a printed click apart, which on a light car is more than 0.6 ζ.
  const tol = Math.max(0.6, M.matchTolerances(s.tune, s.fe.gameMode).rebZeta);
  near(z.patch.reboundZeta, M.switchSeed('damp.zeta', seedCtx(s)).reboundZeta, tol, 'reboundZeta');
  const want = M.switchSeed('damp.settle', seedCtx(s)).settleTarget;   // settle goes as 1/ζ: the same share
  near(st.patch.settleTarget, want, Math.max(0.006, want * tol / s.tune.zetaF), 'settleTarget');
  for (const o of scored(ctx, reb, T, ['rebZeta'])) assert(o.fit !== 'miss', `${o.key} ${JSON.stringify(o.miss)}`);
  const own = s.fe.dampBalMode ?? 'standard';
  const bal = scored(ctx, M.matchDampBal(ctx, T), T, ['rebRatio']);
  const mine = bal.find(o => o.key === own);
  assert(mine && mine.fit === 'ok', `own ${own}: ${showFit(bal)}`);
  for (const o of bal) assert(o.fit === 'ok' || o.cause, `${o.key} ${o.fit} without a cause`);
});
t('standard inverse: STANDARD\'s bias reproduces the rebound split on three cars', () => {
  need('matchDampBal');
  const snd = solve({}, { dampBalMode: 'sync', dampingBias: 15 }), T = M.targetsOf(snd.ch, snd.tune, snd.fe);
  for (const c of [{}, { weight: 4000, frontBias: 58 }, { weight: 2400, frontBias: 45 }]) {
    const rd = solve(c, {}), ctx = withOwn(ctxOf(rd), rd.fe, snd.fe);
    const o = M.matchDampBal(ctx, T).find(x => x.key === 'standard');
    const r = M.scoreOption(ctx, o.patch, T, o.keys ?? ['rebRatio']);
    assert(r.fit !== 'miss', `${JSON.stringify(c)}: ${r.fit} ${JSON.stringify(r.miss)} ${JSON.stringify(o.patch)}`);
  }
});
t('bump: each mode reaches the sender\'s front bump ζ on its own car', () => {
  need('matchBumpMode', 'matchBumpBal');
  const s = solve(RH, { dampingMode: 'independent', bumpZeta: 45 }), T = M.targetsOf(s.ch, s.tune, s.fe), ctx = withOwn(ctxOf(s), s.fe, s.fe);
  const r = scored(ctx, M.matchBumpMode(ctx, T), T, ['bumpZeta']);
  assert(['ratio', 'independent', 'landing'].every(k => r.some(o => o.key === k)), showFit(r));
  for (const o of r) assert(o.fit !== 'miss' || o.cause, `${o.key} miss without cause`);
  for (const k of ['ratio', 'independent']) assert(r.find(o => o.key === k).fit !== 'miss', showFit(r));
  const b = scored(ctx, M.matchBumpBal(ctx, T), T, ['bumpRatio']);
  assert(b.find(o => o.key === 'same').fit === 'ok', showFit(b));
});
t('catch needs LANDING and ride heights', () => {
  need('matchBumpBal');
  const s = solve({}, { dampingMode: 'landing' }), T = M.targetsOf(s.ch, s.tune, s.fe);
  assert(!M.matchBumpBal(withOwn(ctxOf(s), s.fe, s.fe), T).some(o => o.key === 'catch'), 'catch without ride heights');
  const s2 = solve(RH, { dampingMode: 'ratio' }), T2 = M.targetsOf(s2.ch, s2.tune, s2.fe);
  assert(!M.matchBumpBal(withOwn(ctxOf(s2), s2.fe, s2.fe), T2).some(o => o.key === 'catch'), 'catch without LANDING');
  const s3 = solve(RH, { dampingMode: 'landing' }), T3 = M.targetsOf(s3.ch, s3.tune, s3.fe);
  assert(M.matchBumpBal(withOwn(ctxOf(s3), s3.fe, s3.fe), T3).some(o => o.key === 'catch'), 'catch missing with LANDING + ride heights');
});

section('matchCode and mergeMatched');
// The owner's code (PRO, Horizon): BOTTOM G's, FLAT RIDE, RIDE REF REAR, NEUTRAL · EQUAL bias +10,
// SETTLE 0.30 s, TIME SYNC −5, LANDING 100%, EQUAL CATCH −5, MEASURE NAT BAL 0.56 @ 2.07 Hz.
const OWNER = 'NHx+MXRjZXNkZXwxOjMyNzR8Mjo0M3wzOjIuNjV8NDowLjQ2MzgwNXw3OjIuMjI2fDg6MTB8OTo2MHwxMToyfDE0OjF8Mjg6NzR8MzA6MHwzMzotNXwzNDoyMzV8MzU6MzM1fDM2OjQ1fDM4OjMwfDQxOjR8NDQ6MXw1MDowLjN8NTE6MXw4OToxfDEyNDoxMDB8NjA6MXw2MTowLjU2fDYyOjF8NjM6MXwxMjM6My42MzMwMjYzMDg1MjAxMDk1fDY1OjAuMTMyMDc5OTk5OTk5OTk5OTh8NjY6MC4xMzIwNzk5OTk5OTk5OTk5OHw2NzoxfDcyOjIuMDd8NzM6MXw3NDo2MDd8NzU6MC41Nnw3NjoyLjA3fDc4OjAuNTg4NzU3Nzc5NjM0NjcwN3w3NzoyfDg2OjV8ODc6LTV8MTI4OjA=';
const stage = code => { const d = M.decodeTune(code); return { tune: M.sanitizeTune(d), carries: M.carriesOf(d.meta.carries), tier: d.meta.tier }; };
const codeOf = (s, carries = M.CARRY_BIT.ch | M.CARRY_BIT.fe | M.CARRY_BIT.dr) => M.encodeTune(s.ch, s.fe, s.dr, 'pro', carries);
const ALL = { ch: false, ride: true, damp: true, arb: true, dr: true, align: true };
const readerOf = s => ({ ch: s.ch, fe: s.fe, dr: s.dr });
const run = (p, reader, { sel = ALL, picks = {}, tier = 'pro', held = [], hidden = [], cache, ph = null, su } = {}) =>
  M.matchCode({ sender: p.tune, carries: p.carries, reader, sel: { ...sel }, picks, tier, held, hidden, phReader: ph, su, cache: cache ?? new Map() });
// What the tune APPLY commits does on the reader's car: mergeMatched, then the held fields kept
// as commit keeps them, solved with the PHASE inputs App builds from the car it lands on.
const appliedTargets = (cur, p, sel, picks, m, held = []) => {
  const out = M.mergeMatched(cur, p.tune, sel, picks, m), hf = M.heldFields(held, 'pro');
  const keep = (g, a) => { const o = { ...a }; for (const f of hf[g]) o[f] = cur[g][f]; return o; };
  const ch = keep('ch', { ...M.DEF_CH, ...out.ch }), fe = keep('fe', out.fe), dr = keep('dr', { ...M.DEF_DR, ...out.dr });
  const ph = { driveF: M.driveFrontOf({ layout: ch.layout, center: M.awdCenterOf(ch, dr, fe.gameMode) }) };
  return M.targetsOf(ch, M.matchSolve(ch, fe, dr, ph).tune, fe);
};
// The picked option's shown value of target k, and what APPLY delivers, agree.
const shownVsApplied = (m, id, k, got, tol, label) => {
  const x = selOf(m, id), pick = m.picks[id];
  const o = x.options.find(o => pick === 'asSent' ? o.asSent : !o.asSent && o.key === pick);
  const shown = m.targets[k] + o.miss[k];
  assert(Math.abs(shown - got[k]) <= tol, `${label}: ${id} pick ${pick} shows ${k} ${shown.toFixed(4)}, APPLY gives ${got[k].toFixed(4)}`);
};
const selOf = (m, id) => m.selectors.find(x => x.id === id);
const optOf = (m, id, k) => selOf(m, id)?.options.find(o => !o.asSent && o.key === k);
const allPicks = (m, k) => Object.fromEntries(m.selectors.map(x => [x.id, k]));

t('as sent equals today: every pick AS SENT, reader in the sender\'s game', () => {
  need('matchCode', 'mergeMatched');
  const codes = [OWNER, codeOf(solve({ weight: 2900 }, { arbMode: 'share', arbShareMan: 30, dampBalMode: 'sync' })),
    codeOf(solve({ frontBias: 58 }, { gameMode: 'beamng', arbBalMode: 'mech', arbBalTargetMode: 'grip' }))];
  for (const c of codes) {
    const p = stage(c), rd = solve({ weight: 3600 }, { gameMode: p.tune.fe.gameMode }), cur = readerOf(rd);
    for (const sel of [ALL, { ...ALL, ch: true }, { ch: false, ride: false, damp: true, arb: true, dr: false, align: false }]) {
      const m = run(p, cur, { sel });
      const got = M.mergeMatched(cur, p.tune, sel, allPicks(m, 'asSent'), m), want = M.mergeTune(cur, p.tune, sel);
      assert(JSON.stringify(got) === JSON.stringify(want), `differs for ${JSON.stringify(sel)}`);
    }
  }
});
t('reader keeps game: a BeamNG code read in Horizon stays Horizon unless CHASSIS and SPRINGS', () => {
  need('mergeMatched', 'matchCode');
  const p = stage(codeOf(solve({}, { gameMode: 'beamng' }))), cur = readerOf(solve({}, { gameMode: 'horizon' }));
  const m = run(p, cur);
  assert(M.mergeMatched(cur, p.tune, ALL, {}, m).fe.gameMode === 'horizon', 'took the sender\'s game');
  const both = { ...ALL, ch: true };
  assert(M.mergeMatched(cur, p.tune, both, {}, run(p, cur, { sel: both })).fe.gameMode === 'beamng', 'CHASSIS + SPRINGS kept the reader\'s game');
});
t('man bars cross games: Horizon MAN bars read in BeamNG with ARB and not SPRINGS', () => {
  need('mergeMatched', 'matchCode');
  const snd = solve({}, { arbMode: 'man', arbManF: 22, arbManR: 14 }), p = stage(codeOf(snd));
  const cur = readerOf(solve({}, { gameMode: 'beamng' })), sel = { ...ALL, ride: false };
  const out = M.mergeMatched(cur, p.tune, sel, {}, run(p, cur, { sel }));
  assert(out.fe.gameMode === 'beamng', 'game ' + out.fe.gameMode);
  const want = M.crossArbUnits({ ...p.tune.fe, gameMode: 'beamng' }, cur.ch, 'horizon');
  assert(out.fe.arbManF === want.arbManF && out.fe.arbManR === want.arbManR, `bars ${out.fe.arbManF}/${out.fe.arbManR} vs ${want.arbManF}/${want.arbManR}`);
  assert(out.fe.arbManF > 100, 'bars not converted to roll stiffness: ' + out.fe.arbManF);
});
t('owner code no ride heights: ride-height modes greyed, the closest picked, none applied', () => {
  need('matchCode', 'defaultPicks', 'mergeMatched');
  const p = stage(OWNER), cur = readerOf(solve({}, {}));
  const m = run(p, cur);
  for (const id of ['ride.stiffMode', 'dampers.bumpMode', 'dampers.bumpBalMode']) {
    const a = selOf(m, id).options.find(o => o.asSent);
    assert(a && a.available === false && a.reason === M.MATCH_COPY.rh, `${id} AS SENT: ${JSON.stringify(a && { av: a.available, r: a.reason })}`);
    assert(m.picks[id] !== 'asSent', `${id} still picks AS SENT`);
  }
  const out = M.mergeMatched(cur, p.tune, ALL, m.picks, m);
  assert(out.fe.rideStiffMode !== 'bottomG' && out.fe.dampingMode !== 'landing' && out.fe.bumpBalMode !== 'catch',
    `applied ${out.fe.rideStiffMode}/${out.fe.dampingMode}/${out.fe.bumpBalMode}`);
});
t('owner code self-match: on its own chassis every AS SENT fits', () => {
  need('matchCode');
  const p = stage(OWNER), cur = readerOf(solve({}, {})), sel = { ...ALL, ch: true };
  const m = run(p, cur, { sel });
  assert(m.status === 'matched', 'status ' + m.status);
  for (const x of m.selectors) {
    const a = x.options.find(o => o.asSent);
    assert(a.available && a.fit === 'ok', `${x.id}: ${a.available} ${a.fit} ${JSON.stringify(a.miss)} ${a.cause}`);
  }
});
t('owner code self-match: a search that any value satisfies keeps the sender\'s value', () => {
  // The owner's LANDING 100%: below ~100% the front bump ζ sits on the damper's floor, so every
  // drop from 10% to 100% hits it. The LANDING option keeps the sender's 100%, not the search's end.
  need('matchCode');
  const p = stage(OWNER), cur = readerOf(solve({}, {})), sel = { ...ALL, ch: true };
  const o = optOf(run(p, cur, { sel }), 'dampers.bumpMode', 'landing');
  assert(o && o.patch.landingPct === 100, `LANDING drop ${o && o.patch.landingPct}`);
});
t('cross grid: every fit is within tolerance or names its cause', () => {
  need('matchCode');
  const CARS = [['light', { weight: 2200 }], ['heavy', { weight: 4400 }], ['nose', { frontBias: 60 }], ['tail', { frontBias: 42 }]];
  for (const g of ['horizon', 'beamng']) for (const [sn, sc] of CARS) for (const [rn, rc] of CARS) {
    if (sn === rn) continue;
    const p = stage(codeOf(solve(sc, { gameMode: g, arbBalMode: 'mech', arbBalTargetMode: 'grip', arbBalDelta: 0.02 })));
    const rg = g === 'horizon' ? 'beamng' : 'horizon', m = run(p, readerOf(solve(rc, { gameMode: rg })));
    for (const x of m.selectors) for (const o of x.options) {
      if (!o.available) continue;
      assert(o.fit === 'ok' || o.cause, `${g}→${rg} ${sn}→${rn} ${x.id}:${o.key} ${o.fit} no cause`);
      if (o.fit === 'ok') assert(Object.values(o.miss).every(Number.isFinite), `${x.id}:${o.key} ok with ${JSON.stringify(o.miss)}`);
    }
  }
});
t('pick change rescores dependents only', () => {
  need('matchCode');
  const p = stage(codeOf(solve({}, {}))), cur = readerOf(solve({ weight: 3000 }, {})), cache = new Map();
  const m0 = run(p, cur, { cache });
  assert(m0.computed.length === m0.selectors.length, 'first pass computed ' + m0.computed);
  const m1 = run(p, cur, { cache, picks: { 'dampers.balMode': 'standard' } });
  assert(!m1.computed.some(id => id.startsWith('ride.') || id.startsWith('arb.') || id === 'dampers.reboundMode' || id === 'dampers.balMode'),
    'recomputed ' + m1.computed);
  assert(m1.computed.includes('dampers.bumpMode'), 'bump not recomputed: ' + m1.computed);
  const m2 = run(p, cur, { cache, picks: { 'ride.hzMode': 'independent', 'dampers.balMode': 'standard' } });
  assert(['arb.mode', 'arb.balMode', 'dampers.reboundMode'].every(id => m2.computed.includes(id)), 'after a SPRINGS pick: ' + m2.computed);
  assert(m2.picks['dampers.balMode'] === 'standard', 'a lower pick was dropped');
});
t('held fields: what a held section keeps is what the rows below are scored on', () => {
  // The code runs 3.2 Hz ×1.3 with SHARE 30%; the reader holds SPRINGS at 1.8 Hz ×1.0. ARB STIFFNESS
  // must be scored on the reader's springs, which APPLY keeps, not the code's.
  need('matchCode');
  const p = stage(codeOf(solve({}, { rideStiffness: 3.2, rearHzMode: 'multiplier', rearHzMult: 1.3, arbMode: 'share', arbShareMan: 30 })));
  const cur = readerOf(solve({}, { rideStiffness: 1.8, rearHzMode: 'multiplier', rearHzMult: 1.0 }));
  for (const held of [['ride'], ['arb.share']]) {
    const m = run(p, cur, { held });
    for (const o of selOf(m, 'arb.mode').options) {
      if (!o.available) continue;
      const picks = { ...m.picks, 'arb.mode': o.asSent ? 'asSent' : o.key };
      const m2 = run(p, cur, { held, picks });
      shownVsApplied(m2, 'arb.mode', 'arbShare', appliedTargets(cur, p, ALL, m2.picks, m2, held), 0.5, `held ${held}`);
    }
  }
});
t('PHASE inputs: with CHASSIS ticked, PHASE is solved on the drive split the car lands with', () => {
  // An AWD sender on MECH · PHASE, read by a RWD car (App's phaseIn: driveF 0) with CHASSIS ticked:
  // AS SENT lands the sender's car as sent, so it fits.
  need('matchCode');
  const p = stage(codeOf(solve({ layout: 'AWD', weight: 3300, frontBias: 55 }, { arbBalMode: 'mech', arbBalTargetMode: 'phase', arbBalDelta: 0.02 })));
  const cur = readerOf(solve({ layout: 'RWD' }, {})), sel = { ...ALL, ch: true };
  const m = run(p, cur, { sel, ph: { driveF: 0 } });
  const a = selOf(m, 'arb.balMode').options.find(o => o.asSent);
  assert(a.fit === 'ok', `AS SENT ${a.key} ${a.fit} ${JSON.stringify(a.miss)}`);
  shownVsApplied(m, 'arb.balMode', 'balOffset', appliedTargets(cur, p, sel, m.picks, m), 0.005, 'PHASE');
});
t('lower picks: a balance pick re-scores the picked rows above it', () => {
  // Sender on Ride MECH + MECH · GRIP; the reader picks ARB BALANCE CO-SOLVE · GRIP (or WEIGHT).
  // RIDE BALANCE and ARB STIFFNESS show what APPLY then gives, not what they gave before the pick.
  need('matchCode');
  const p = stage(codeOf(solve({ weight: 3000, frontBias: 52 }, { rearHzMode: 'mech', arbBalMode: 'mech', arbBalTargetMode: 'grip', arbBalDelta: 0.03 })));
  const cur = readerOf(solve({ weight: 3600, frontBias: 56 }, {})), cache = new Map();
  for (const pick of ['coSolve.grip', 'weight.same']) {
    const m = run(p, cur, { picks: { 'arb.balMode': pick }, cache });
    assert(m.picks['arb.balMode'] === pick, `pick ${pick} not kept: ${m.picks['arb.balMode']}`);
    const got = appliedTargets(cur, p, ALL, m.picks, m);
    shownVsApplied(m, 'ride.hzMode', 'hzRatio', got, 0.005, pick);
    shownVsApplied(m, 'arb.mode', 'arbShare', got, 0.5, pick);
  }
});
t('lower picks: a picked row above prints the values APPLY writes', () => {
  // The owner's code. On the default car, DAMPERS BALANCE STANDARD refits the rebound anchor
  // (SETTLE 0.30 s → 0.32 s); with CHASSIS ticked, RIDE BALANCE MECH rewrites the stiffness
  // (BOTTOM G's 3.63 g → 2.63 g). The picked AS SENT above prints what APPLY writes.
  need('matchCode', 'mergeMatched', 'matchOptionFe', 'matchValueText');
  const p = stage(OWNER), cur = readerOf(solve({}, {}));
  for (const [ch, pickId, pick, rowId] of [[false, 'dampers.balMode', 'standard', 'dampers.reboundMode'], [true, 'ride.hzMode', 'mech', 'ride.stiffMode']]) {
    const sel = { ...ALL, ch }, m = run(p, cur, { sel, picks: { [pickId]: pick } });
    assert(m.picks[pickId] === pick, `${pick} not kept`);
    const out = M.mergeMatched(cur, p.tune, sel, m.picks, m), x = selOf(m, rowId);
    const o = x.options.find(o => m.picks[x.id] === 'asSent' ? o.asSent : !o.asSent && o.key === m.picks[x.id]);
    const sentFe = M.mergeTune(cur, p.tune, sel).fe, gm = out.fe.gameMode;
    const shown = M.matchValueText(x.id, o.key, M.matchOptionFe(m, x, o, sentFe), gm), applied = M.matchValueText(x.id, o.key, out.fe, gm);
    assert(shown === applied, `${pick}: ${rowId} ${o.key} prints ${shown}, APPLY writes ${applied}`);
  }
});
t('codes from before id 85 (v1–v4, no carries) carry their chassis and are matched; AS SENT is today\'s merge', () => {
  // A whole-tune code writes no id 85 (mask 7 is the default), today's included, so a code without it
  // cannot be told from one written before id 85. Both carry their chassis and are matched.
  need('matchCode', 'mergeMatched');
  const cur = readerOf(solve({ weight: 3000 }, {}));
  for (const v of [1, 2, 3, 4]) {
    const code = Buffer.from(Buffer.from(M.encodeTune({ ...M.DEF_CH, weight: 3800, frontBias: 57 }, { ...M.DEF_FE, dampingMode: 'landing' }, M.DEF_DR), 'base64')
      .toString('latin1').replace(/^\d+\|/, `${v}|`), 'latin1').toString('base64');
    let p, m;
    try { p = stage(code); m = run(p, cur); } catch (e) { throw new Error(`v${v} threw: ${e.message}`); }
    assert(m.status === 'matched', `v${v} status ${m.status}`);
    const out = M.mergeMatched(cur, p.tune, ALL, allPicks(m, 'asSent'), m);
    assert(JSON.stringify(out) === JSON.stringify(M.mergeTune(cur, p.tune, ALL)), `v${v} AS SENT differs from mergeTune`);
  }
});
t('old codes: no chassis bit is an old code, and nothing throws', () => {
  need('matchCode');
  const cur = readerOf(solve({}, {}));
  const p = stage(codeOf(solve({}, {}), M.CARRY_BIT.fe | M.CARRY_BIT.dr));
  const m = run(p, cur);
  assert(m.status === 'old' && m.selectors.length === 0, 'status ' + m.status);
  const nf = run(stage(codeOf(solve({}, {}), M.CARRY_BIT.ch)), cur);
  assert(nf.status === 'noFeel', 'status ' + nf.status);
  assert(run(stage(OWNER), cur, { tier: 'beginner' }).status === 'beginner', 'beginner matched');
  const out = M.mergeMatched(cur, p.tune, ALL, {}, m);
  assert(out.fe.gameMode === cur.fe.gameMode, 'old code moved the game');
});
t('held and hidden: a held section lists nothing; a hidden option is listed and tagged', () => {
  need('matchCode');
  const p = stage(OWNER), cur = readerOf(solve({}, {}));
  const m = run(p, cur, { held: ['arb'], hidden: ['arb.balMode:mech', 'dampers.balMode:standard'] });
  for (const id of ['arb.mode', 'arb.balMode']) assert(selOf(m, id).held === true && selOf(m, id).options.length === 0, id + ' not held');
  const st = optOf(m, 'dampers.balMode', 'standard');
  assert(st && st.hidden === true, 'standard not tagged hidden');
  assert(optOf(m, 'dampers.balMode', 'sync').hidden === false, 'sync tagged hidden');
});
t('int greys pro: a CO-SOLVE code at INT greys AS SENT and picks another', () => {
  need('matchCode');
  const p = stage(codeOf(solve({}, { arbBalMode: 'coSolve', arbBalTargetMode: 'grip' }))), cur = readerOf(solve({}, {}));
  const m = run(p, cur, { tier: 'intermediate' });
  const a = selOf(m, 'arb.balMode').options.find(o => o.asSent);
  assert(a.available === false && a.reason === M.MATCH_COPY.needs.replace('{tier}', 'PRO'), JSON.stringify({ av: a.available, r: a.reason }));
  assert(m.picks['arb.balMode'] && m.picks['arb.balMode'] !== 'asSent', 'pick ' + m.picks['arb.balMode']);
  assert(selOf(m, 'arb.balMode').closest === m.picks['arb.balMode'], 'closest ' + selOf(m, 'arb.balMode').closest);
});
t('measure untouched: the reader\'s MEASURE readings stay unless CHASSIS is ticked', () => {
  need('mergeMatched', 'matchCode');
  const p = stage(OWNER), cur = readerOf(solve({ useMeasuredNatBal: false, measuredNatBal: null }, {}));
  const out = M.mergeMatched(cur, p.tune, ALL, {}, run(p, cur));
  assert(out.ch.useMeasuredNatBal === false && out.ch.measuredNatBal === null, 'MEASURE taken without CHASSIS');
  const both = { ...ALL, ch: true }, o2 = M.mergeMatched(cur, p.tune, both, {}, run(p, cur, { sel: both }));
  assert(o2.ch.measuredNatBal === 0.56, 'MEASURE not taken with CHASSIS');
});
t('solve budget: a full pass on the owner\'s code stays within MATCH_SOLVE_BUDGET', () => {
  need('matchCode');
  const p = stage(OWNER), cur = readerOf(solve({}, {}));
  solves = 0;
  run(p, cur);
  assert(typeof M.MATCH_SOLVE_BUDGET === 'number', 'no MATCH_SOLVE_BUDGET');
  assert(solves <= M.MATCH_SOLVE_BUDGET, `${solves} solves > ${M.MATCH_SOLVE_BUDGET}`);
  console.log(`       (${solves} solves)`);
});

// What LOAD CODE picked and how each option fitted before MANUAL springs and dampers (index.html at 3c3ec00), for
// codes with no MANUAL and no MAN bars in them. The MANUAL option added since is left out. Re-record only for a
// deliberate change to the matching:
//   git show <ref>:index.html > /tmp/old.html; node tests/tests-match.js --freeze-picks /tmp/old.html > tests/fixtures/match-golden.json
const PICK_CODES = [['the owner\'s code', OWNER],
  ['CO-SOLVE, SHARED, HYBRID', codeOf(solve({ weight: 2900, frontBias: 47 }, { arbBalMode: 'coSolve', rideRef: 'shared', dampBalMode: 'hybrid', dampingBias: 8, dampingMode: 'independent', bumpZeta: 42 }))],
  ['BeamNG, INDEPENDENT, SETTLE TIME, Bump Balance', codeOf(solve({ weight: 3600, frontBias: 57 }, { gameMode: 'beamng', arbMode: 'share', arbShareMan: 28, rearHzMode: 'independent', rearHzMan: 2.5, dampCharMode: 'settle', settleTarget: 0.45, bumpBalMode: 'neutral', bumpDampingBias: 6 }))]];
const PICK_CARS = [['light, Horizon', { weight: 2300, frontBias: 44 }, {}], ['heavy, BeamNG', { weight: 4300, frontBias: 59 }, { gameMode: 'beamng', rideRef: 'rear' }]];
const picksOf = (code, ch, fe) => {
  const m = run(stage(code), readerOf(solve(ch, fe))), r4 = v => +v.toFixed(4) || 0;
  return Object.fromEntries(m.selectors.map(x => [x.id, { pick: m.picks[x.id], closest: x.closest,
    options: x.options.filter(o => o.key !== 'man' || x.id === 'arb.mode').map(o => [(o.asSent ? 'sent:' : '') + o.key, o.available ? o.fit : o.reason, o.cause ?? '', ...Object.values(o.miss ?? {}).map(r4)].join(' ')) }]));
};
const allPicksOf = () => Object.fromEntries(PICK_CODES.flatMap(([n, code]) => PICK_CARS.map(([c, ch, fe]) => [`${n} on ${c}`, picksOf(code, ch, fe)])));
if (process.argv[2] === '--freeze-picks') { fs.writeSync(1, JSON.stringify(allPicksOf(), null, 1) + '\n'); process.exit(0); }
t('a code with no MANUAL in it is matched as it was before MANUAL', () => {
  const want = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'match-golden.json'), 'utf8')), got = allPicksOf();
  assert(JSON.stringify(Object.keys(got)) === JSON.stringify(Object.keys(want)), 'cases ' + Object.keys(got));
  for (const n of Object.keys(want)) for (const id of new Set([...Object.keys(want[n]), ...Object.keys(got[n])])) {
    // LEAST ROCK is newer than the fixture: its own option is left out, and must be all that differs.
    if (got[n][id]) got[n][id].options = got[n][id].options.filter(o => !/^least /.test(o));
    const g = JSON.stringify(got[n][id]), w = JSON.stringify(want[n][id]);
    assert(g === w, `${n}: ${id}\n       got  ${g}\n       want ${w}`);
  }
});

section('MANUAL springs and dampers');
const ALL_MAN = { rideStiffMode: 'man', rideManF: 400, rideManR: 300, dampCharMode: 'man', rebManF: 6, rebManR: 4, dampingMode: 'man', bumpManF: 3.6, bumpManR: 2.4 };
const HEAVY = { weight: 4200, frontBias: 60 };
const MAN_ROWS = ['ride.stiffMode', 'dampers.reboundMode', 'dampers.bumpMode'];
const pickedOf = (m, x) => x.options.find(o => m.picks[x.id] === 'asSent' ? o.asSent : !o.asSent && o.key === m.picks[x.id]);
const sentOf = (m, id) => selOf(m, id).options.find(o => o.asSent);
const manCode = (chO = {}, feO = {}) => stage(codeOf(solve(chO, { ...ALL_MAN, ...feO })));
const showOpt = o => o ? `${o.key}:${o.fit} ${JSON.stringify(o.miss)} ${o.cause}` : 'no option';

t('a MANUAL code on the same car is ✓ throughout, AS SENT', () => {
  for (const g of ['horizon', 'motorsport', 'beamng']) {
    const d = g === 'beamng' ? { rebManF: 6000, rebManR: 4000, bumpManF: 3600, bumpManR: 2400 } : {};
    const p = manCode({}, { gameMode: g, ...d }), m = run(p, readerOf(solve({}, { gameMode: g })));
    for (const x of m.selectors) {
      assert(m.picks[x.id] === 'asSent', `${g} ${x.id} picks ${m.picks[x.id]}`);
      assert(pickedOf(m, x).fit === 'ok', `${g} ${x.id} ${showOpt(pickedOf(m, x))}`);
    }
    for (const id of MAN_ROWS) assert(sentOf(m, id).key === 'man', `${g} ${id} AS SENT reads ${sentOf(m, id).key}`);
  }
});
t('on another car MANUAL is ✓ and AS SENT shows its real fit', () => {
  for (const g of ['horizon', 'motorsport', 'beamng']) for (const ref of ['front', 'rear', 'shared']) {
    const cur = readerOf(solve(HEAVY, { gameMode: g, rideRef: ref })), p = manCode();
    const m = run(p, cur, { picks: Object.fromEntries(MAN_ROWS.map(id => [id, 'man'])) });
    for (const id of MAN_ROWS) assert(optOf(m, id, 'man')?.fit === 'ok', `${g} ${ref} ${id} ${showOpt(optOf(m, id, 'man'))}`);
    // What the picks add up to does on this car what the code did on its own.
    const got = appliedTargets(cur, p, ALL, m.picks, m), T = m.targets;
    near(got.fHz, T.fHz, 0.02, 'front Hz'); near(got.hzRatio, T.hzRatio, 0.02, 'ratio');
    near(got.rebZeta, T.rebZeta, 1, 'rebound'); near(got.rebRatio, T.rebRatio, 0.03, 'rebound split');
    near(got.bumpZeta, T.bumpZeta, 1, 'bump'); near(got.bumpRatio, T.bumpRatio, 0.03, 'bump split');
    const as = run(p, cur, { picks: allPicks(m, 'asSent') }), did = appliedTargets(cur, p, ALL, as.picks, as);
    for (const [id, ks] of [['ride.stiffMode', ['fHz', 'hzRatio']], ['dampers.reboundMode', ['rebZeta', 'rebRatio']], ['dampers.bumpMode', ['bumpZeta', 'bumpRatio']]]) {
      const o = sentOf(as, id);
      assert(o.available && o.fit === 'miss', `${g} ${id} AS SENT ${showOpt(o)}`);
      for (const k of ks) near(T[k] + o.miss[k], did[k], 1e-6, `${g} ${id} AS SENT ${k}`);
    }
  }
});
t('a CHARACTER code offers MANUAL, and it is ✓', () => {
  for (const [sf, rc, rf] of [[{}, HEAVY, {}], [{ rideRef: 'rear', dampBalMode: 'sync', dampingBias: 10 }, HEAVY, {}],
    [{}, HEAVY, { gameMode: 'beamng' }], [{ gameMode: 'beamng' }, { weight: 2600 }, {}]]) {
    const m = run(stage(codeOf(solve({}, sf))), readerOf(solve(rc, rf)));
    for (const id of MAN_ROWS) assert(optOf(m, id, 'man')?.fit === 'ok', `${JSON.stringify([sf, rf])} ${id} ${showOpt(optOf(m, id, 'man'))}`);
  }
});
t('MANUAL lands on the menu\'s own step: UNITS, Motion Ratio and JBEAM ADJUST', () => {
  const p = stage(codeOf(solve({}, { arbBalMode: 'weight' })));
  const at = (cur, su) => run(p, cur, { su, picks: Object.fromEntries(MAN_ROWS.map(id => [id, 'man'])) });
  for (const [u, dp] of [['lbin', 0], ['nmm', 1], ['kgfmm', 1]]) {
    const su = M.springUnit(u), m = at(readerOf(solve(HEAVY, {})), su), v = m.fe.rideManF * su.f;
    near(v, +v.toFixed(dp), 1e-9, `${u} front spring`);
    assert(optOf(m, 'ride.stiffMode', 'man').fit === 'ok', `${u} ${showOpt(optOf(m, 'ride.stiffMode', 'man'))}`);
  }
  for (const c of [{ motionRatioF: 0.7, motionRatioR: 1.4 }, { jbScaleSpringF: 1.5, jbOffsetSpringF: 2000, jbScaleRebF: 1.5 }]) {
    const m = at(readerOf(solve({ ...HEAVY, ...c }, { gameMode: 'beamng' })));
    for (const id of MAN_ROWS) {
      const o = optOf(m, id, 'man');
      assert(o.fit === 'ok', `${JSON.stringify(c)} ${id} ${showOpt(o)}`);
    }
    const text = M.matchValueText('ride.stiffMode', 'man', m.fe, 'beamng', m.ch), [f] = text.split(' / ').map(Number);
    const back = M.manSpringAt(m.ch, 'beamng', null, 'F', f);
    near(back, m.fe.rideManF, 1e-6, `${JSON.stringify(c)} the rate the printed ${text} gives`);
  }
});
t('MANUAL prints its pair in the reader\'s units', () => {
  const lb = M.springUnit('lbin'), text = (id, f) => M.matchValueText(id, 'man', { ...M.DEF_FE, ...ALL_MAN, ...f }, f.gameMode ?? 'horizon', M.DEF_CH, lb);
  assert(text('ride.stiffMode', {}) === '400 / 300 lb/in', text('ride.stiffMode', {}));
  assert(text('dampers.reboundMode', {}) === '6.0 / 4.0', text('dampers.reboundMode', {}));
  assert(text('dampers.bumpMode', {}) === '3.6 / 2.4', text('dampers.bumpMode', {}));
  assert(/^\d+ \/ \d+ N\/m$/.test(text('ride.stiffMode', { gameMode: 'beamng' })), text('ride.stiffMode', { gameMode: 'beamng' }));
  const reb = text('dampers.reboundMode', { gameMode: 'beamng', rebManF: 6000, rebManR: 4000 });
  assert(reb === '6000 / 4000 N/m/s', reb);
});
t('a picked MANUAL hides the row below, and it comes back with its pick', () => {
  const p = stage(codeOf(solve({}, {}))), cur = readerOf(solve({ weight: 3000 }, {}));
  for (const [up, low, back, lowPick] of [['ride.stiffMode', 'ride.hzMode', 'hz', 'independent'], ['dampers.reboundMode', 'dampers.balMode', 'zeta', 'sync'],
    ['dampers.bumpMode', 'dampers.bumpBalMode', 'ratio', 'neutral'], ['arb.mode', 'arb.balMode', 'share', 'weight.opposite']]) {
    const ids = picks => run(p, cur, { picks }).selectors.map(x => x.id), all = ids({});
    assert(all.includes(low), `${low} missing to begin with`);
    const on = ids({ [up]: 'man', [low]: lowPick });
    assert(JSON.stringify(on) === JSON.stringify(all.filter(id => id !== low)), `${up} MANUAL lists ${on}`);
    const m = run(p, cur, { picks: { [up]: back, [low]: lowPick } });
    assert(m.picks[low] === lowPick, `${low} came back on ${m.picks[low]}`);
  }
});
t('a MANUAL or MAN code\'s stand-in modes are not shown as AS SENT', () => {
  const p = stage(codeOf(solve({}, { ...ALL_MAN, arbMode: 'man', arbManF: 22, arbManR: 14 }))), cur = readerOf(solve(HEAVY, {}));
  assert(run(p, cur).selectors.length === 4, 'rows ' + run(p, cur).selectors.map(x => x.id));
  const m = run(p, cur, { picks: { 'ride.stiffMode': 'hz', 'arb.mode': 'share', 'dampers.reboundMode': 'zeta', 'dampers.bumpMode': 'ratio' } });
  assert(m.selectors.length === 8, 'rows ' + m.selectors.map(x => x.id));
  for (const id of ['ride.hzMode', 'arb.balMode', 'dampers.balMode', 'dampers.bumpBalMode']) {
    assert(!sentOf(m, id), `${id} shows AS SENT ${sentOf(m, id)?.key}`);
    assert(m.picks[id] && m.picks[id] === selOf(m, id).closest, `${id} picks ${m.picks[id]}`);
  }
  const got = appliedTargets(cur, p, ALL, m.picks, m);
  near(got.fHz, m.targets.fHz, 0.02, 'front Hz'); near(got.hzRatio, m.targets.hzRatio, 0.02, 'ratio');
  near(got.rebZeta, m.targets.rebZeta, 2, 'rebound'); near(got.bumpZeta, m.targets.bumpZeta, 2, 'bump');
});
t('a MANUAL past the game\'s clicks is ✗ and says why', () => {
  const p = manCode({}, { rideManF: 1400, rideManR: 1200, rebManF: 20, rebManR: 19 });
  const m = run(p, readerOf(solve({ weight: 6000 }, {})), { picks: { 'ride.stiffMode': 'man' } }), o = optOf(m, 'dampers.reboundMode', 'man');
  assert(o.fit === 'miss' && o.cause === 'damper at its limit', showOpt(o));
  assert(o.patch.rebManF === 20 && o.patch.rebManR <= 20, JSON.stringify(o.patch));
});
t('a missed AS SENT MANUAL says whose numbers they are, or that a layout holds one', () => {
  const p = manCode(), cur = readerOf(solve(HEAVY, { rideStiffMode: 'man', rideManF: 555, rideManR: 480, rebManF: 9, rebManR: 9, bumpManF: 5, bumpManR: 5 }));
  const m = run(p, cur);
  for (const id of MAN_ROWS) assert(sentOf(m, id).fit !== 'ok' && sentOf(m, id).cause === "typed for the sender's car", `${id} ${showOpt(sentOf(m, id))}`);
  // Another stroke's click ceiling is not why a typed pair misses.
  const q = manCode({}, { dampingMode: 'independent', bumpZeta: 110, bumpBalMode: 'neutral', bumpDampingBias: 45 }), stiff = run(q, readerOf(solve({ weight: 9000 }, {})), { picks: { 'ride.stiffMode': 'hz' } });
  assert(stiff.fe.dampCharMode === 'man' && sentOf(stiff, 'dampers.reboundMode').cause === "typed for the sender's car", showOpt(sentOf(stiff, 'dampers.reboundMode')));
  // One axle's value held by the reader's layout: AS SENT and the MANUAL option both run on it.
  const h = run(p, cur, { held: ['ride.manF', 'dampers.rebManR', 'dampers.bumpManF'] });
  for (const id of MAN_ROWS) for (const o of [sentOf(h, id), optOf(h, id, 'man')]) assert(o.available && o.fit !== 'ok' && o.cause === 'held by your layout', `${id} held: ${showOpt(o)}`);
  // The re-score of a picked row above a pick keeps the reason.
  const low = run(p, cur, { picks: { 'arb.balMode': 'neutral.cancel', 'dampers.bumpMode': 'man' } });
  assert(sentOf(low, 'ride.stiffMode').cause === "typed for the sender's car", showOpt(sentOf(low, 'ride.stiffMode')));
  // Clicks this game doesn't have were capped on the way in.
  const cap = run(manCode({}, { gameMode: 'motorsport', rebManF: 34, rebManR: 30 }), readerOf(solve({}, {})));
  assert(sentOf(cap, 'dampers.reboundMode').cause === 'damper at its limit', showOpt(sentOf(cap, 'dampers.reboundMode')));
});
t('MANUAL springs outside the stiffness band are not blamed on it', () => {
  const m = run(manCode({}, { rideManF: 12, rideManR: 9 }), readerOf(solve(HEAVY, {}))), o = sentOf(m, 'ride.stiffMode');
  assert(o.fit !== 'ok' && o.cause !== 'front Hz at its limit', showOpt(o));
  assert(/Hz at its limit/.test(optOf(m, 'ride.stiffMode', 'hz').cause), showOpt(optOf(m, 'ride.stiffMode', 'hz')));
});
t('MANUAL is not offered in Beginner or where its mode is held', () => {
  const s = solve({}, {}), T = M.targetsOf(s.ch, s.tune, s.fe);
  for (const [tier, want] of [['beginner', false], ['intermediate', true], ['pro', true]]) {
    const ctx = withOwn(ctxOf(s, tier), s.fe, s.fe);
    for (const f of [M.matchRideStiff, M.matchRebound, M.matchBumpMode]) assert(f(ctx, T).some(o => o.key === 'man') === want, `${tier}: ${f(ctx, T).map(o => o.key)}`);
  }
  const own = solve({ weight: 3000 }, { ...ALL_MAN, rideManF: 555 }), p = stage(codeOf(s));
  const m = run(p, readerOf(own), { held: MAN_ROWS });
  for (const id of MAN_ROWS) assert(selOf(m, id).held && !selOf(m, id).options.length, id + ' not held');
  // The held MANUAL is in force, so the rows under it are gone too, and it is what APPLY keeps.
  assert(!m.selectors.some(x => ['ride.hzMode', 'dampers.balMode', 'dampers.bumpBalMode'].includes(x.id)), 'rows ' + m.selectors.map(x => x.id));
  assert(m.fe.rideManF === 555, 'front spring ' + m.fe.rideManF);
});
t('a MANUAL code\'s springs are matched ✓ by the modes that can hold them', () => {
  for (const [f, r] of [[400, 300], [237, 411], [655, 583]]) for (const g of ['horizon', 'motorsport']) for (const ref of ['front', 'rear', 'shared']) {
    const m = run(manCode({}, { rideManF: f, rideManR: r }), readerOf(solve(HEAVY, { gameMode: g, rideRef: ref })), { picks: { 'ride.stiffMode': 'hz' } });
    for (const k of ref === 'shared' ? ['multiplier'] : ['multiplier', 'independent']) assert(optOf(m, 'ride.hzMode', k).fit === 'ok', `${f}/${r} ${g} ${ref} ${showOpt(optOf(m, 'ride.hzMode', k))}`);
    assert(m.picks['ride.hzMode'] === selOf(m, 'ride.hzMode').closest, 'picks ' + m.picks['ride.hzMode']);
  }
});
t('MANUAL is never picked for you', () => {
  // The owner's BOTTOM G's and LANDING can't run without ride heights: the pick falls to a mode that follows the car.
  for (const w of [1900, 2400, 3000, 3700, 4500, 5400]) for (const g of ['horizon', 'beamng']) {
    const m = run(stage(OWNER), readerOf(solve({ weight: w }, { gameMode: g })));
    for (const id of MAN_ROWS) assert(optOf(m, id, 'man') && selOf(m, id).closest !== 'man' && m.picks[id] !== 'man', `${w} ${g} ${id} picks ${m.picks[id]}`);
  }
});
t('a held blank MANUAL value: MANUAL cannot run, so it is neither offered nor picked', () => {
  const m = run(manCode(), readerOf(solve(HEAVY, {})), { held: ['ride.manF', 'dampers.rebManR'] });
  for (const id of ['ride.stiffMode', 'dampers.reboundMode']) {
    assert(!optOf(m, id, 'man'), `${id} offers MANUAL`);
    assert(!sentOf(m, id).available && sentOf(m, id).reason === M.MATCH_COPY.held, `${id} AS SENT ${JSON.stringify(sentOf(m, id))}`);
    assert(m.picks[id] !== 'asSent', `${id} picks AS SENT`);
  }
});
t('MANUAL dampers cross games: a Horizon code read in BeamNG, and back', () => {
  const p = manCode(), m = run(p, readerOf(solve({}, { gameMode: 'beamng' })));
  for (const id of MAN_ROWS) assert(sentOf(m, id).fit === 'ok', `${id} ${showOpt(sentOf(m, id))}`);
  assert(M.matchValueText('dampers.reboundMode', 'man', m.sent, 'beamng', m.ch) === '6000 / 4000 N/m/s', 'printed ' + M.matchValueText('dampers.reboundMode', 'man', m.sent, 'beamng', m.ch));
  const q = manCode({}, { gameMode: 'beamng', rebManF: 6000, rebManR: 4000, bumpManF: 3600, bumpManR: 2400 }), n = run(q, readerOf(solve({}, {})));
  for (const id of MAN_ROWS) assert(sentOf(n, id).fit === 'ok', `${id} ${showOpt(sentOf(n, id))}`);
  assert(n.sent.rebManF === 6 && n.sent.bumpManR === 2.4, JSON.stringify(n.sent));
});
t('MANUAL springs leave no CO-SOLVE: not offered, and AS SENT CO-SOLVE is greyed', () => {
  const p = stage(codeOf(solve({}, { arbBalMode: 'coSolve', arbBalTargetMode: 'grip' })));
  const m = run(p, readerOf(solve(HEAVY, {})), { picks: { 'ride.stiffMode': 'man' } }), x = selOf(m, 'arb.balMode');
  assert(!x.options.some(o => !o.asSent && o.key.startsWith('coSolve')), x.options.map(o => o.key).join(' '));
  assert(!sentOf(m, 'arb.balMode').available && sentOf(m, 'arb.balMode').reason === M.MATCH_COPY.state, JSON.stringify(sentOf(m, 'arb.balMode')));
  // A garage build can hold a CO-SOLVE under MANUAL springs, run as WEIGHT: AS SENT says WEIGHT, and is
  // not listed once the springs are solved again, where the stored CO-SOLVE would run.
  const s = solve({}, { ...ALL_MAN, arbBalMode: 'coSolve' }), b = { tune: { ch: s.ch, fe: s.fe, dr: s.dr }, carries: 7 }, cur = readerOf(solve(HEAVY, {}));
  assert(sentOf(run(b, cur), 'arb.balMode').key === 'weight.same', sentOf(run(b, cur), 'arb.balMode').key);
  assert(!sentOf(run(b, cur, { picks: { 'ride.stiffMode': 'hz' } }), 'arb.balMode'), 'AS SENT CO-SOLVE listed');
});
t('MANUAL rebound with CO-SOLVE on Ride Ref. REAR and SHARED: matched on the solved rear Hz', () => {
  // physics.baseZeta and bumpZeta are of the rear Hz before CO-SOLVE there. Each BUMP BALANCE is set from
  // the bump the tune solves to, so its bias is the one that ζ needs, and its fit is honest.
  let stale = 0;
  for (const ref of ['rear', 'shared']) for (const c of [HEAVY, { weight: 2600, frontBias: 43 }]) {
    const sf = { rideRef: ref, arbBalMode: 'coSolve', arbBalTargetMode: 'grip', dampCharMode: 'man', rebManF: 9, rebManR: 9, bumpRatio: 90, bumpBalMode: 'sync', bumpDampingBias: 6 };
    const p = stage(codeOf(solve(c, sf))), cur = readerOf(solve(c, { rideRef: ref })), m = run(p, cur);
    // RIDE BALANCE has nothing to pick: CO-SOLVE solves the rear Hz.
    for (const x of m.selectors.filter(x => x.id !== 'ride.hzMode')) assert(pickedOf(m, x).fit === 'ok', `${ref} ${x.id} ${showOpt(pickedOf(m, x))}`);
    assert(sentOf(m, 'dampers.reboundMode').key === 'man', 'rebound ' + sentOf(m, 'dampers.reboundMode').key);
    const s = solve(c, sf), q = M.refZeta(ref, s.tune.bumpZetaF, s.tune.bumpZetaR);
    if (Math.abs(s.physics.bumpZeta - q) > 1) stale++;
    for (const k of ['standard', 'sync', 'hybrid', 'neutral']) {
      const o = optOf(m, 'dampers.bumpBalMode', k), want = Math.round(M.dampBiasFor(k, m.targets.bumpRatio, s, q, 16));
      assert(o.patch.bumpDampingBias === want, `${ref} ${k} bias ${o.patch.bumpDampingBias} vs ${want}`);
      assert(o.fit !== 'miss' || o.cause !== null, `${ref} ${showOpt(o)}`);
    }
    // On another car, MANUAL rebound and bump land on the ζ of the springs CO-SOLVE ends on.
    const other = run(p, readerOf(solve({ weight: 3300, frontBias: 53 }, { rideRef: ref })), { picks: { 'dampers.reboundMode': 'man', 'dampers.bumpMode': 'man' } });
    for (const id of ['dampers.reboundMode', 'dampers.bumpMode']) assert(optOf(other, id, 'man').fit === 'ok', `${ref} ${id} ${showOpt(optOf(other, id, 'man'))}`);
  }
  assert(stale > 0, 'no case where physics.bumpZeta was stale: the test proves nothing');
});
t('a full pass stays within MATCH_SOLVE_BUDGET with every mode MANUAL', () => {
  const p = stage(codeOf(solve(RH, { ...ALL_MAN, arbMode: 'man', arbManF: 22, arbManR: 14 }))), cur = readerOf(solve({ ...RH, ...HEAVY }, { rideRef: 'rear' }));
  const cost = (code, picks = {}) => { solves = 0; run(code, cur, { picks }); return solves; };
  const all = cost(p), one = cost(p, { 'ride.stiffMode': 'hz', 'arb.mode': 'share', 'dampers.reboundMode': 'zeta', 'dampers.bumpMode': 'landing' });
  const own = cost(stage(OWNER));
  console.log(`       (${all} solves MANUAL throughout, ${one} with every row back, ${own} the owner's code)`);
  for (const n of [all, one, own]) assert(n <= M.MATCH_SOLVE_BUDGET, `${n} solves > ${M.MATCH_SOLVE_BUDGET}`);
});

t('MAN bars print as the menu shows them', () => {
  const ch = { ...M.DEF_CH, arbMotionRatioF: 0.8 }, back = (ax, v) => M.checkArbRs(ch, ax, v);
  const text = (g, f) => M.matchValueText('arb.mode', 'man', { ...M.DEF_FE, ...f }, g, ch);
  assert(text('beamng', { arbManF: back('F', 24000), arbManR: back('R', 10000) }) === '24000 / 10000 N/m', text('beamng', { arbManF: back('F', 24000), arbManR: back('R', 10000) }));
  assert(text('horizon', { arbManF: 24, arbManR: 9.5 }) === '24.0 / 9.5', text('horizon', { arbManF: 24, arbManR: 9.5 }));
});

section('a tune typed in DECODE');
const GRPS = ['spr', 'dmp', 'arb'], DEC_MIXES = [1, 2, 3, 4, 5, 6, 7].map(n => GRPS.filter((_, i) => n >> i & 1));
const onOf = gs => Object.fromEntries(gs.map(g => [g, true]));
const valsFor = g => ({ spr: { f: 420, r: 310 }, arb: g === 'beamng' ? { f: 24000, r: 15000 } : { f: 23, r: 14 },
  dmp: g === 'beamng' ? { rebF: 6500, rebR: 5000, bumpF: 3500, bumpR: 3000 } : { rebF: 8.4, rebR: 6.1, bumpF: 4.2, bumpR: 3.7 } });
const PH = { brakeBias: 58, driveF: 0 };
// The live tune as App hands it to DECODE and to LOAD CODE.
const decCtx = (gameMode, tier, feO = {}, chO = {}) => {
  let s = { ch: { ...M.DEF_CH, ...chO }, fe: { ...M.DEF_FE, gameMode, ...feO }, dr: { ...M.DEF_DR } };
  if (tier === 'beginner') s.fe = M.begLockFe(s.ch, s.fe, s.dr.buildType);
  const { tune } = M.solveTune(s.ch, M.resolveFeEffective(s.ch, s.fe, s.dr.buildType, PH), gameMode, s.dr.buildType, PH);
  return { ...s, tune, gameMode, tier, phaseIn: PH };
};
const staged = (c, on, { picks = {}, held = [], vals = valsFor(c.gameMode) } = {}) => {
  const hf = M.heldFields(held, c.tier), st = M.decodeStage(c, vals, on, hf);
  const m = M.matchCode({ sender: st.sender, reader: st.reader, sel: st.sel, carries: 7, tier: c.tier, picks, held, phReader: PH, su: suOf(c.gameMode) ?? undefined });
  return { m, over: M.matchPatchOf(m), vals, hf, st, got: M.decodeResult(c, vals, on, hf, M.matchPatchOf(m)) };
};
const sameFe = (a, b, what) => { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) assert(JSON.stringify(a[k]) === JSON.stringify(b[k]), `${what}: ${k} ${a[k]} vs ${b[k]}`); };
const LIVE = [['WEIGHT', {}], ['MECH', { arbBalMode: 'mech' }], ['CO-SOLVE', { arbBalMode: 'coSolve' }], ['CO-SOLVE · PHASE', { arbBalMode: 'coSolve', arbBalTargetMode: 'phase' }],
  ['BOTTOM G, REAR', { rideStiffMode: 'bottomG', rideRef: 'rear' }], ['MANUAL and MAN', { ...ALL_MAN, arbMode: 'man', arbManF: 9, arbManR: 20, arbBalMode: 'manual' }]];

t('every pick AS TYPED is the tune in DECODE\'s table, whatever was typed over', () => {
  need('decodeStage', 'matchPatchOf');
  for (const g of ['horizon', 'motorsport', 'beamng']) for (const tier of ['intermediate', 'pro']) for (const [n, f] of LIVE) for (const gs of DEC_MIXES) {
    const what = `${g} ${tier} ${n} ${gs}`, c = decCtx(g, tier, f), r = staged(c, onOf(gs));
    assert(r.m.status === 'matched', `${what}: ${r.m.status}`);
    assert(r.m.selectors.map(x => x.id).join() === [['spr', 'ride.stiffMode'], ['arb', 'arb.mode'], ['dmp', 'dampers.reboundMode'], ['dmp', 'dampers.bumpMode']].filter(([k]) => gs.includes(k)).map(([, id]) => id).join(), `${what} rows ${r.m.selectors.map(x => x.id)}`);
    for (const x of r.m.selectors) assert(r.m.picks[x.id] === 'asSent' && pickedOf(r.m, x).fit === 'ok', `${what} ${x.id} ${r.m.picks[x.id]} ${showOpt(pickedOf(r.m, x))}`);
    assert(!Object.keys(r.over).length, `${what} patch ${JSON.stringify(r.over)}`);
    sameFe(r.m.fe, M.decodeResult(c, r.vals, onOf(gs), null).fe, what);
  }
});
t('a balance row appears once its group leaves MANUAL or MAN, and the table follows the picks', () => {
  const PICKS = [{ 'ride.stiffMode': 'hz' }, { 'arb.mode': 'auto' }, { 'dampers.reboundMode': 'zeta' }, { 'dampers.bumpMode': 'independent' },
    { 'ride.stiffMode': 'hz', 'arb.mode': 'share', 'arb.balMode': 'mech.phase', 'dampers.reboundMode': 'zeta', 'dampers.bumpMode': 'ratio' }];
  const below = { 'ride.stiffMode': 'ride.hzMode', 'arb.mode': 'arb.balMode', 'dampers.reboundMode': 'dampers.balMode', 'dampers.bumpMode': 'dampers.bumpBalMode' };
  for (const g of ['horizon', 'beamng']) for (const [n, f] of LIVE) for (const picks of PICKS) {
    const what = `${g} ${n} ${JSON.stringify(picks)}`, c = decCtx(g, 'pro', f), r = staged(c, onOf(GRPS), { picks });
    for (const [id, k] of Object.entries(picks)) {
      assert(r.m.picks[id] === k, `${what}: ${id} picks ${r.m.picks[id]}`);
      if (below[id]) assert(selOf(r.m, below[id]), `${what}: no ${below[id]}`);
    }
    sameFe(r.m.fe, r.got.fe, what);
    // What the row marks ✓ comes back as typed.
    const rows = M.decodeRows({ ctx: c, vals: r.vals, typed: onOf(GRPS), held: null, su: M.springUnit('lbin'), was: M.decodeCurrent(c, M.springUnit('lbin'), null), over: r.over });
    assert(JSON.stringify(rows.find(x => x.id === 'arb').got) === JSON.stringify([r.got.vals.arb.f, r.got.vals.arb.r]), `${what}: the table prints another tune`);
    if (n === 'WEIGHT' && picks['ride.stiffMode'] && !picks['arb.mode']) assert(rows[0].mark === 'ok', `${what}: springs ${JSON.stringify(rows[0])}`);
  }
});
t('springs typed on CO-SOLVE leave the bars on MECH, as typed or on a picked mode', () => {
  const c = decCtx('horizon', 'pro', { arbBalMode: 'coSolve' });
  for (const picks of [{}, { 'ride.stiffMode': 'hz' }]) {
    const r = staged(c, { spr: true }, { picks });
    assert(r.m.fe.arbBalMode === 'mech' && r.got.fe.arbBalMode === 'mech', `${JSON.stringify(picks)}: ${r.m.fe.arbBalMode}, ${r.got.fe.arbBalMode}`);
    sameFe(r.m.fe, r.got.fe, JSON.stringify(picks));
  }
  // Not where a layout refuses the springs.
  assert(staged(c, { spr: true }, { held: ['ride'] }).got.fe.arbBalMode === 'coSolve', 'a refused import ended CO-SOLVE');
});
t('an unticked part is as if it was not typed, in Beginner too', () => {
  for (const tier of ['beginner', 'intermediate']) {
    const c = decCtx('horizon', tier), v = valsFor('horizon'), live = M.decodeCurrent(c, M.springUnit('lbin'), null);
    const a = staged(c, { spr: false, dmp: true, arb: false }), b = M.decodeResult(c, { ...live, dmp: v.dmp }, { dmp: true }, null);
    sameFe(a.got.fe, b.fe, tier);
    for (const ax of ['f', 'r']) near(a.got.vals.spr[ax], live.spr[ax], 0.5, `${tier}: spring ${ax}`);
  }
});
t('held dampers stay on the car, and the build takes the typed ones', () => {
  const c = decCtx('horizon', 'pro'), on = { spr: true, dmp: true }, r = staged(c, on, { held: ['dampers'] });
  assert(selOf(r.m, 'dampers.reboundMode').held, 'the rebound row is not held');
  for (const k of ['dampCharMode', 'reboundZeta', 'dampingMode']) assert(r.got.fe[k] === c.fe[k], `${k} ${r.got.fe[k]}`);
  sameFe(r.m.fe, r.got.fe, 'held');
  const build = M.decodePatch(c, r.vals, on, null, r.over).fe;
  assert(build.rebManF === 8.4 && build.bumpManR === 3.7 && build.rideManF === 420, JSON.stringify(build));
});
t('Beginner has parts and no modes: the patch is the conversion alone', () => {
  const c = decCtx('horizon', 'beginner'), r = staged(c, onOf(GRPS));
  assert(r.m.status === 'beginner' && !r.m.selectors.length && !Object.keys(r.over).length, r.m.status);
  sameFe(r.got.fe, M.decodeResult(c, r.vals, onOf(GRPS), null).fe, 'Beginner');
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
