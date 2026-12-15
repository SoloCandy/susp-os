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
const has = name => new RegExp(`\\b(const|let|function)\\s+${name}\\b`).test(src);
const MATCH_NAMES = ['MATCH_KEYS', 'MATCH_NEAR', 'targetsOf', 'matchTolerances', 'fitOf', 'matchSolve',
  'senderPhOf', 'scoreOption', 'seedSpecOf', 'balKeyOf', 'matchArbBal', 'matchArbStiff', 'matchRideStiff', 'matchRideBal',
  'matchRebound', 'matchDampBal', 'matchBumpMode', 'matchBumpBal', 'MATCH_SELECTORS', 'MATCH_COPY', 'matchCode',
  'defaultPicks', 'mergeMatched'];

let solves = 0;
const M = new Function('countSolve',
  slice('// ── colour meanings ──', 'const KG_TO_LB=') + '\n' +
  slice('const DEF_CH=', 'const BRAKE_BIAS_SCALE=') + '\n' +
  slice('const GAME_MODE_ENC=', 'const CODEC_FIELDS=') + '\n' +
  // solveTune is made reassignable so every full solve can be counted (the matching budget).
  slice('const KG_TO_LB=', 'const arbRowMeta=').replace('const solveTune=(', 'let solveTune=(') + '\n' +
  'const _solveTune=solveTune;solveTune=(...a)=>{countSolve();return _solveTune(...a);};\n' +
  (src.includes('// ── Share mode matching ──') ? slice('// ── Share mode matching ──', 'const mergeDefaults=') + '\n' : '') +
  slice('const DNA_ARCHETYPES=', 'const Hint=') + '\n' +
  // HIDE_OPTS, heldFields and buildModeOffered: which options a selector offers, as the UI draws it.
  slice('// ── Section visibility', '// Every preset authors damping') + '\n' +
  slice('const CODEC_FIELDS=', 'const sanitizeTune=') + '\n' +
  slice('const sanitizeTune=', '\nconst useTwoTap') + '\n' +
  'return{DEF_CH,DEF_FE,DEF_DR,CARRY_BIT,encodeTune,decodeTune,sanitizeTune,mergeTune,carriedSel,crossArbUnits,' +
  'solveTune,resolveFeEffective,printedTuneKey,springUnit,switchSeed,HZ_MAX,gripNeutralOf,rollKOf,isPhysical,' +
  'buildModeOffered,balTargetModeOf,limitsOf,hasRideHeights,bottomGOf,hzOfBottomG,' +
  MATCH_NAMES.map(n => `${n}:typeof ${n}==='undefined'?undefined:${n}`).join(',') + '};'
)(() => { solves++; });

let pass = 0, fail = 0;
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
const FROZEN_SEEDS = {"default AUTO":{"arb.auto":{"arbMode":"auto","arbAutoOffset":0},"arb.roll":{"arbMode":"roll","arbTargetRollMan":1.81},"arb.share":{"arbMode":"share","arbShareMan":23},"arb.wheel":{"arbMode":"wheel","arbWheelMan":17.8},"arb.basic":{"arbMode":"basic","arbBasicMan":21.47},"damp.settle":{"dampCharMode":"settle","settleTarget":0.3},"damp.zeta":{"dampCharMode":"zeta","reboundZeta":70},"hz.independent":{"rearHzMode":"independent","rearHzMan":2.1},"hz.multiplier":{"rearHzMode":"multiplier","rearHzMult":1.2}},"heavy SHARE beamng":{"arb.auto":{"arbMode":"auto","arbAutoOffset":-20.5},"arb.roll":{"arbMode":"roll","arbTargetRollMan":1.27},"arb.share":{"arbMode":"share","arbShareMan":31},"arb.wheel":{"arbMode":"wheel","arbWheelMan":35},"arb.basic":{"arbMode":"basic","arbBasicMan":59},"damp.settle":{"dampCharMode":"settle","settleTarget":0.2991},"damp.zeta":{"dampCharMode":"zeta","reboundZeta":70},"hz.independent":{"rearHzMode":"independent","rearHzMan":2.4},"hz.multiplier":{"rearHzMode":"multiplier","rearHzMult":0.73}},"light MAN":{"arb.auto":{"arbMode":"auto","arbAutoOffset":-16},"arb.roll":{"arbMode":"roll","arbTargetRollMan":1.5},"arb.share":{"arbMode":"share","arbShareMan":34.2},"arb.wheel":{"arbMode":"wheel","arbWheelMan":46.9},"arb.basic":{"arbMode":"basic","arbBasicMan":26.7},"damp.settle":{"dampCharMode":"settle","settleTarget":0.4},"damp.zeta":{"dampCharMode":"zeta","reboundZeta":52.3},"hz.independent":{"rearHzMode":"independent","rearHzMan":2.1},"hz.multiplier":{"rearHzMode":"multiplier","rearHzMult":1.2}}};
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
const scored = (ctx, opts, T, keys) => opts.map(o => ({ ...o, ...M.scoreOption(ctx, o.patch, T, o.keys ?? keys, o.hint) }));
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
  near(z.patch.reboundZeta, M.switchSeed('damp.zeta', seedCtx(s)).reboundZeta, 0.6, 'reboundZeta');
  near(st.patch.settleTarget, M.switchSeed('damp.settle', seedCtx(s)).settleTarget, 0.006, 'settleTarget');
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

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
