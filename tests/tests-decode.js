// SUSP.OS — Tune Check DECODE import tests
// Run with: node tests/tests-decode.js
// No dependencies required.
//
// Reads index.html and drives the real physics, as tests-beamng.js does. What it guards: typed
// in-game numbers go through decodeImport and the real solver and come back as typed (always at INT
// and PRO, which import into MANUAL), the groups left untyped keep their settings, and decodeRows,
// the typed vs result table, marks each row and says why it missed. The seeded sweeps catch what the
// examples don't: Beginner's conversion missing with no limit named, or a row off with no reason.

const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const slice = (a, b) => {
  const i = src.indexOf(a), j = src.indexOf(b);
  if (i < 0 || j < 0 || j <= i) throw new Error(`index.html slice failed: "${a}" .. "${b}"`);
  return src.slice(i, j);
};

const M = new Function(
  slice('// ── colour meanings ──', 'const KG_TO_LB=') + '\n' +
  slice('const DEF_CH=', 'const BRAKE_BIAS_SCALE=') + '\n' +
  slice('const GAME_MODE_ENC=', 'const CODEC_FIELDS=') + '\n' +
  slice('const KG_TO_LB=', 'const arbRowMeta=') + '\n' +
  slice('const computeCheck=', '// NOTE: arrays fall through') + '\n' +
  slice('const BEG_LOCK=', '// Vehicle DNA factory archetypes') +
  '\nreturn{computeCheck,checkToWheel,decodeFe,decodeLimits,DECODE_LIMIT_COPY,decodeCurrent,decodePatch,decodeImport,decodeResult,decodeRows,' +
  'computeTune,feelToPhysics,solveTune,resolveFeEffective,computeAlignment,alignOut,alignInGame,begLockFe,printedTuneKey,springUnit,bottomGOf,' +
  'manualOf,DEF_CH,DEF_FE,DEF_DR,GAME_LIMITS,DAMPING_CALIBRATION,LB_IN_TO_NM,PHYS_SNAP,BEG_LOCK,cornerMasses,isPhysical,limitsOf,arbOut,jbAdj};'
)();

let pass = 0, fail = 0;
const t = (name, fn) => {
  try { fn(); pass++; console.log(`  ✓  ${name}`); }
  catch (e) { fail++; console.log(`  ✗  ${name}\n       ${e.message}`); }
};
const assert = (ok, what) => { if (!ok) throw new Error(what); };
const eq = (got, want) => assert(JSON.stringify(got) === JSON.stringify(want),
  `got ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);
const has = (arr, x) => assert(arr.includes(x), `${JSON.stringify(arr)} lacks ${x}`);
const r1 = v => Math.round(v * 10) / 10;

// Typed numbers → import → solve, every suspension group typed. spr is lb/in [f, r] (BeamNG included, the
// unit the checker holds them in), dmp [rebF, rebR, bumpF, bumpR], arb [f, r] as the game shows them.
const rt = (gm, tier, chOver, spr, dmp, arb, prev) => {
  const ch = { ...M.DEF_CH, ...chOver }, phys = M.isPhysical(gm);
  const s = { f: spr[0], r: spr[1] };
  const d = { rebF: dmp[0], rebR: dmp[1], bumpF: dmp[2], bumpR: dmp[3] };
  const wheel = phys ? M.checkToWheel(ch, s, d) : { spr: s, dmp: d };
  const ck = M.computeCheck(wheel.spr, wheel.dmp, M.cornerMasses(ch), phys ? 1 : M.DAMPING_CALIBRATION);
  const { fe } = M.decodeImport({ ch, fe: { ...M.DEF_FE, gameMode: gm, ...prev }, dr: M.DEF_DR, tune: null, gameMode: gm, tier, phaseIn: null },
    { spr: s, dmp: d, arb: { f: arb[0], r: arb[1] } }, { spr: true, dmp: true, arb: true });
  const tune = M.computeTune(ch, M.feelToPhysics(ch, fe), gm);
  return { fe, tune, limits: tier === 'beginner' ? M.decodeLimits(ck) : null, wheel };
};

const CHS = [
  ['default', {}],
  ['light RWD', { weight: 2400, frontBias: 45, layout: 'RWD', trackF: 1.45, trackR: 1.48 }],
  ['heavy FWD', { weight: 4200, frontBias: 60, layout: 'FWD', trackF: 1.62, trackR: 1.58 }],
];

console.log('\n── decode round trip ──');
t('typed numbers come back exactly', () => {
  for (const gm of ['horizon', 'motorsport']) for (const [s, d] of [
    [[400, 300], [5, 5, 3, 3]], [[400, 300], [6, 4, 3, 2]], [[400, 300], [4, 6, 2, 3]],
    [[400, 300], [5, 5, 8, 8]],            // bump above rebound
    [[200, 1200], [5, 7, 3, 5]],           // rear Hz far above the front's
    [[15, 6000], [20, 1, 1, 20]],          // past every limit of the modes that solve
  ]) {
    const { tune, limits } = rt(gm, 'pro', {}, s, d, [20, 28]);
    eq([tune.springF, tune.springR].map(r1), s); eq([tune.rebF, tune.rebR, tune.bumpF, tune.bumpR], d);
    eq([tune.arbF, tune.arbR], [20, 28]); eq(limits, null);
  }
});
t('the import leaves BOTTOM G\'s, and Beginner the old ride reference', () => {
  const prev = { rideStiffMode: 'bottomG', rideBottomG: 2.5, rideRef: 'rear' };
  const of = tier => { const { fe } = rt('horizon', tier, {}, [400, 300], [5, 5, 3, 3], [20, 20], prev); return [fe.rideStiffMode, fe.rideRef, fe.rearHzMode]; };
  eq(of('pro'), ['man', 'rear', 'multiplier']); eq(of('beginner'), ['hz', 'front', 'multiplier']);
});
t('each limit is named, on the springs or the stroke it hit', () => {
  for (const [s, d, spr, reb, bump, gm = 'horizon'] of [
    [[400, 335], [5, 5, 3, 3], [], ['begSplit'], ['begSplit']],
    [[15, 300], [2, 5, 1, 3], ['hzLow', 'begHz'], ['begSplit'], ['begSplit']],
    [[6000, 300], [20, 5, 9, 3], ['hzHigh', 'begHz'], ['begSplit'], ['begSplit']],
    [[100, 1200], [5, 5, 3, 3], ['begHz'], ['begSplit'], ['begSplit']],
    [[150, 150], [16, 16, 3, 3], [], ['rebHigh'], ['begSplit']],
    [[400, 300], [5, 5, 8, 8], [], ['begSplit'], ['begBump']],
    // The rear bump alone over the front rebound: it lands at 12.4 clicks.
    [[63.6, 295.7], [6.1, 12.6, 6, 32.4], [], [], ['begBump'], 'motorsport'],
  ]) eq(rt(gm, 'beginner', {}, s, d, [20, 20]).limits, { spr, reb, bump });
});
t('a value held to a range takes nothing else with it', () => {
  for (const [d, land, want] of [
    [[14, 14.3, 10, 10.2], [null, null, 10, null], { spr: [], reb: ['rebHigh'], bump: ['begSplit'] }],
    [[14, 14, 14, 14], [null, null, 12.6, null], { spr: [], reb: ['rebHigh'], bump: ['begBump'] }],
  ]) {
    const { tune, limits } = rt('horizon', 'beginner', {}, [150, 150], d, [20, 20]);
    const got = [tune.rebF, tune.rebR, tune.bumpF, tune.bumpR].map(r1);
    assert(land.every((v, i) => v == null || v === got[i]), `${d}: landed ${got}, expected ${land}`);
    eq(limits, want);
  }
});
t('an INT or PRO import keeps its springs through a switch to Beginner', () => {
  for (const tier of ['intermediate', 'pro']) for (const s of [[400, 300], [200, 900]]) {
    const { fe } = rt('horizon', tier, {}, s, [5, 5, 3, 3], [20, 20], { rearHzMult: 1.2 });
    const beg = M.computeTune(M.DEF_CH, M.feelToPhysics(M.DEF_CH, M.begLockFe(M.DEF_CH, fe, 'street')), 'horizon');
    eq([beg.springF, beg.springR].map(Math.round), s);   // begLockFe rounds its Hz, inside the printed lb/in
  }
});
t('every reason has its words, and the modal\'s own id', () => {
  eq(Object.keys(M.DECODE_LIMIT_COPY), ['heldRow', 'range', 'hzLow', 'hzHigh', 'begHz', 'dampLow', 'rebHigh',
    'begBump', 'begSplit', 'step', 'close', 'springsEndCo', 'barsEndCo', 'held']);
  for (const [k, v] of Object.entries(M.DECODE_LIMIT_COPY)) assert(typeof v === 'string' && v.length > 0, k);
});
t('every reason\'s words are quoted in HINTS.md', () => {
  const hints = fs.readFileSync(path.join(__dirname, '..', 'docs', 'HINTS.md'), 'utf8');
  for (const [k, v] of Object.entries(M.DECODE_LIMIT_COPY)) assert(hints.includes(v), `${k} is not in HINTS.md`);
});
t('the import patch holds only what was typed, a half left out when nothing in it was', () => {
  const vals = { spr: { f: 400, r: 300 }, dmp: { rebF: 5, rebR: 5, bumpF: 3, bumpR: 3 }, arb: { f: 20, r: 28 },
    al: { camberF: -2, camberR: -1, toeF: 0.1, toeR: 0, caster: 6 } };
  const at = (tier, typed) => M.decodePatch({ ch: M.DEF_CH, fe: M.DEF_FE, dr: M.DEF_DR,
    tune: { springF: 260, springR: 340 }, gameMode: 'horizon', tier, phaseIn: null }, vals, typed);
  for (const tier of ['beginner', 'pro']) {
    eq(at(tier, {}), {});
    eq(Object.keys(at(tier, { arb: true }).fe).sort(), ['arbBalMode', 'arbManF', 'arbManR', 'arbMode']);
    for (const g of ['spr', 'dmp', 'arb']) eq(Object.keys(at(tier, { [g]: true })), ['fe']);
  }
  eq(Object.keys(at('pro', { al: true })), ['dr']);
  eq(Object.keys(at('pro', { al: true, dmp: true })), ['fe', 'dr']);
});
t('prev is not mutated', () => {
  const prev = { ...M.DEF_FE, rideRef: 'rear' }, before = JSON.stringify(prev);
  M.decodeFe(prev, { hF: 2, hR: 2, zRebF: 50, zRebR: 50, zBmpF: 30, zBmpR: 30 }, { f: 20, r: 20 },
    { ch: M.DEF_CH, gameMode: 'horizon' });
  rt('horizon', 'pro', {}, [400, 300], [5, 5, 3, 3], [20, 20], prev);
  eq(JSON.stringify(prev), before);
});
t('a 0 damper in BeamNG stays finite, and Beginner names it', () => {
  for (const tier of ['beginner', 'pro']) {
    const { fe, tune, limits } = rt('beamng', tier, {}, [400, 300], [5000, 0, 3000, 3000], [20000, 20000]);
    for (const o of [fe, tune]) for (const [k, v] of Object.entries(o)) if (typeof v === 'number') assert(Number.isFinite(v), k);
    if (tier === 'beginner') eq([limits.reb.includes('dampLow'), limits.bump.includes('dampLow')], [true, false]);
  }
});
t('Beginner gets its own modes already locked', () => {
  const { fe } = rt('horizon', 'beginner', {}, [400, 300], [6, 4, 3, 2], [20, 20]);
  eq(['rearHzMode', 'dampCharMode', 'dampBalMode', 'dampingBias', 'bumpBalMode', 'bumpDampingBias', 'arbBalMode', 'dampingMode']
    .map(k => fe[k]), ['multiplier', 'zeta', 'standard', 0, 'same', 0, 'weight', 'ratio']);
});

// The limits sweep below leaves the bars out, and a physical mode's go through checkArbRs rather than the
// click clamp, so they get their own round trip: through arbOut, as the output card prints them.
t('bars come back in every game and tier', () => {
  const amr = { arbMotionRatioF: 0.7, arbMotionRatioR: 0.85 };
  for (const gm of Object.keys(M.GAME_LIMITS)) {
    const phys = M.isPhysical(gm), lim = M.limitsOf(gm);
    for (const tier of ['beginner', 'intermediate', 'pro'])
      for (const [name, chOver] of CHS) for (const typed of phys ? [[20000, 85000], [60000, 30000]] : [[20, 28], [33.3, 6.7]]) {
        const over = { ...chOver, ...(phys ? amr : {}) }, ch = { ...M.DEF_CH, ...over };
        const { tune } = rt(gm, tier, over, [400, 300], [5000, 5000, 3000, 3000].map(v => phys ? v : v / 1000), typed);
        ['F', 'R'].forEach((ax, i) => {
          const got = M.arbOut(tune[`arb${ax}`], lim, ch[`track${ax}`], ch[`arbMotionRatio${ax}`], M.jbAdj(ch, 'Arb', ax)).value;
          assert(Math.abs(got - typed[i]) <= (phys ? M.PHYS_SNAP.arb : 0),
            `${gm} ${tier} ${name} arb${ax}: got ${got}, typed ${typed[i]}`);
        });
      }
  }
});

// ── seeded search for silent misses ──
// mulberry32: the same tunes on every run, so a failure can be repeated.
const rng = seed => () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
const N = 4000;
// The limits that explain a miss of each value. A tune naming some other limit is still a silent miss.
const COVERS = {
  springF: ['hzLow', 'hzHigh'], springR: ['hzLow', 'hzHigh', 'begHz'],
  rebF: ['rebHigh', 'dampLow'], rebR: ['rebHigh', 'dampLow', 'begSplit'],
  bumpF: ['begBump', 'dampLow'], bumpR: ['begBump', 'dampLow', 'begSplit'],
};
const sweep = (gm, chMr, seed) => {
  const tier = 'beginner', rand = rng(seed), phys = M.isPhysical(gm), lim = M.limitsOf(gm);
  const spring = () => {
    const lbin = 10 * Math.pow(600, rand());
    return phys ? Math.max(500, Math.round(lbin * M.LB_IN_TO_NM / 500) * 500) / M.LB_IN_TO_NM : lbin;
  };
  const snap = v => phys ? Math.max(0, Math.min(20000, Math.round(v / 100) * 100))
    : Math.max(1, Math.min(lim.damping, r1(v)));
  const damper = () => snap(phys ? rand() * 20000 : 1 + rand() * (lim.damping - 1));
  let clean = 0, misses = 0, first = null;
  for (let i = 0; i < N; i++) {
    const [name, chOver] = CHS[i % CHS.length], ch = { ...M.DEF_CH, ...chOver, ...chMr };
    const spr = [spring(), spring()], dmp = [damper(), damper(), damper(), damper()];
    // Half the tunes get an even split, or nearly every one of them would be named.
    if (i % 2) {
      const m = M.cornerMasses(ch), mr = chMr.motionRatioF ? chMr.motionRatioF / chMr.motionRatioR : 1;
      const k = Math.sqrt(spr[1] * m.rear / (spr[0] * m.front)) * mr;     // of menu values: damping × mr², over the spring's √mr²
      dmp[1] = snap(dmp[0] * k); dmp[3] = snap(dmp[2] * k);
    }
    const { tune, limits, wheel } = rt(gm, tier, { ...chOver, ...chMr }, spr, dmp, phys ? [20000, 20000] : [20, 20]);
    if (!Object.values(limits).flat().length) clean++;
    // One BeamNG slider step, two where a motion ratio makes a snapped spring move the damping too.
    const steps = chMr.motionRatioF ? 2 : 1;
    const off = (got, want, abs) => !(Math.abs(got - want) <= Math.max(abs, 0.02 * Math.abs(want)));
    // begSplit lets a split of 0.03 in log2 go unnamed, which is 2.1%; the click's rounding
    // or BeamNG's step adds to it.
    const damperAbs = v => !phys ? Math.max(0.31, 0.021 * v + 0.05) : steps * 100 + 0.021 * v;
    // Past the click range the solve scales both axles of a stroke, so a rear that can't land takes
    // the front with it. Only then does the rear's limit cover the front.
    const covers = k => COVERS[tune.dampingClamped ? k.replace(/^(reb|bump)F$/, '$1R') : k];
    const want = { springF: wheel.spr.f, springR: wheel.spr.r, ...wheel.dmp };
    const bad = Object.keys(COVERS).filter(k => off(tune[k], want[k], k.startsWith('spring') ? (phys ? 500 / M.LB_IN_TO_NM : 0)
      : damperAbs(want[k])) && !covers(k).some(id => limits[k.startsWith('spring') ? 'spr' : k.slice(0, -1)].includes(id)));
    if (bad.length) {
      misses++;
      first ??= `${name} spr ${spr.map(r1)} dmp ${dmp}: ${bad.map(k => `${k} ${r1(tune[k])} for ${r1(want[k])}`).join(', ')} ${JSON.stringify(limits)}`;
    }
  }
  assert(!misses, `${gm} ${tier}: ${misses} silent misses, first: ${first}`);
  assert(clean >= 20, `${gm} ${tier}: only ${clean} tunes without a limit`);
};
t('a value Beginner misses always has a limit named for it', () => {
  let seed = 1;
  for (const gm of Object.keys(M.GAME_LIMITS)) sweep(gm, {}, seed++);
  sweep('beamng', { motionRatioF: 0.7, motionRatioR: 0.85 }, seed++);
});

// Whatever the tune was set to before, the import lands where it does over a fresh one.
t('the previous tune\'s modes don\'t reach the import', () => {
  const rand = rng(99), u = (a, b) => a + rand() * (b - a), pick = a => a[Math.floor(rand() * a.length)];
  const KEYS = ['springF', 'springR', 'rebF', 'rebR', 'bumpF', 'bumpR', 'arbF', 'arbR'];
  const hostile = () => ({
    rideStiffness: u(0.5, 6), rideStiffMode: pick(['hz', 'bottomG']), rideBottomG: u(1.2, 5), rideRef: pick(['front', 'rear', 'shared']),
    rearHzMode: pick(['flatRide', 'independent', 'multiplier', 'mech', 'shared']), rearHzMan: u(0.5, 6), rearHzMult: u(0.5, 3), targetSpeed: u(30, 200),
    dampCharMode: pick(['zeta', 'settle']), settleTarget: u(0.1, 4), reboundZeta: u(1, 200),
    dampBalMode: pick(['standard', 'sync', 'neutral', 'hybrid', 'least']), dampingBias: u(-50, 50),
    dampingMode: pick(['ratio', 'independent', 'landing']), bumpRatio: u(1, 100), bumpZeta: u(1, 115), landingPct: u(10, 600),
    bumpBalMode: pick(['same', 'standard', 'sync', 'neutral', 'hybrid', 'catch']), bumpDampingBias: u(-50, 50),
    arbMode: pick(['auto', 'roll', 'share', 'basic', 'wheel', 'man']), arbTargetRollMan: u(0.3, 5), arbShareMan: u(0, 80), arbBasicMan: u(0, 100),
    arbWheelMan: u(0, 50), arbAutoOffset: u(-20, 20), arbManF: u(1, 40), arbManR: u(1, 40), arbBias: u(-50, 50),
    arbBalMode: pick(['weight', 'mech', 'coSolve', 'neutral', 'chassis', 'manual']), arbSplitOpposite: rand() < 0.5, arbNeutralEqual: rand() < 0.5,
    springShareAuto: rand() < 0.5, springShare: u(0, 100), arbBalTarget: u(0.3, 0.9), arbBalAbs: u(0.3, 0.9), arbBalDelta: u(-0.2, 0.2),
    arbBalTargetMode: pick(['natural', 'range', 'grip', 'phase', 'abs']), phaseExitG: u(0.05, 0.6),
  });
  const rh = { rideHeightF: 0.12, rideHeightR: 0.13 };   // the travel modes lie dormant without them
  for (const gm of Object.keys(M.GAME_LIMITS)) for (const tier of ['beginner', 'intermediate', 'pro']) for (let i = 0; i < 50; i++) {
    const phys = M.isPhysical(gm), prev = hostile(), s = [u(150, 900), u(150, 900)];
    const d = [0, 0, 0, 0].map(() => phys ? u(1500, 9000) : u(1, M.limitsOf(gm).damping));
    const solve = p => { const { tune } = rt(gm, tier, rh, s, d, phys ? [30000, 50000] : [20, 28], p); return KEYS.map(k => tune[k]); };
    const got = solve(prev), want = solve({});
    assert(got.every((v, j) => Math.abs(v - want[j]) <= 1e-9 * Math.abs(want[j])),
      `${gm} ${tier}: ${got.map(r1)}, not ${want.map(r1)}, over ${JSON.stringify(prev)}`);
  }
});

// ── by group, and the typed vs result rows ──
console.log('\n── import by group ──');
const LBIN = M.springUnit('lbin'), NMM = M.springUnit('nmm');
const TIERS = ['beginner', 'intermediate', 'pro'], GROUPS = ['spr', 'dmp', 'arb'];
// The tune on screen, as App hands it over: solved, and at Beginner already locked.
const ctx = (gameMode, tier, over = {}, chOver = {}, drOver = {}, phaseIn = null) => {
  const ch = { ...M.DEF_CH, ...chOver }, dr = { ...M.DEF_DR, ...drOver };
  let fe = { ...M.DEF_FE, gameMode, ...over };
  if (tier === 'beginner') fe = M.begLockFe(ch, fe, dr.buildType);
  const { tune } = M.solveTune(ch, M.resolveFeEffective(ch, fe, dr.buildType, phaseIn), gameMode, dr.buildType, phaseIn);
  return { ch, fe, dr, tune, gameMode, tier, phaseIn };
};
const alignOf = c => M.alignOut(M.computeAlignment(c.ch, c.tune, c.ch.layout, c.dr.alignBase, c.dr.alignCamberTarget, c.dr.alignAuto,
  c.dr.alignRestTarget), c.dr, c.tier, c.gameMode);
// The rows for the groups in `some` typed over the tune on screen.
const rowsOf = (c, some, { held = null, su = LBIN, align = null } = {}) => {
  const was = M.decodeCurrent(c, su, align), vals = { ...was, ...some };
  return M.decodeRows({ ctx: c, vals, typed: Object.fromEntries(Object.keys(some).map(k => [k, true])), held, was, su });
};
const rowsFor = (gm, tier, some, over, opts, chOver) => rowsOf(ctx(gm, tier, over, chOver), some, opts);
const marks = rows => rows.map(r => r.mark), whys = r => r.reasons.map(x => x.id);

// What each group may write, so an untyped one can be shown to keep its own.
const FIELDS = {
  spr: ['rideStiffMode', 'rideManF', 'rideManR', 'rideRef', 'rideStiffness', 'rearHzMode', 'rearHzMult'],
  dmp: ['dampCharMode', 'rebManF', 'rebManR', 'dampingMode', 'bumpManF', 'bumpManR', 'dampBalMode', 'reboundZeta', 'dampingBias', 'bumpRatio',
    'bumpBalMode', 'bumpDampingBias'],
  arb: ['arbMode', 'arbBalMode', 'arbManF', 'arbManR'],
};
const MIXES = [1, 2, 3, 4, 5, 6, 7].map(n => GROUPS.filter((_, i) => n >> i & 1));
// N_EACH tunes per game and tier, every mix of groups on each. DECODE_N and DECODE_SEED run a longer or another one.
const N_EACH = Number(process.env.DECODE_N) || 4000, SEED = Number(process.env.DECODE_SEED) || 500;
const COUNTS = {};
const eachAlone = (gm, tier, seed) => {
  const rand = rng(seed), u = (a, b) => a + rand() * (b - a), pick = a => a[Math.floor(rand() * a.length)];
  const phys = M.isPhysical(gm), lim = M.limitsOf(gm), beg = tier === 'beginner';
  const grid = (v, step) => Math.round(v / step) * step;
  const spring = () => { const v = 10 * Math.pow(600, rand()); return phys ? grid(v * M.LB_IN_TO_NM, 100) / M.LB_IN_TO_NM : v; };
  const damper = () => phys ? grid(u(0, 20000), 50) : r1(u(1, lim.damping)), bar = () => phys ? grid(u(0, 120000), 500) : r1(u(1, lim.arb));
  const count = Object.fromEntries(['spr', 'reb', 'bump', 'arb'].map(id => [id, { ok: 0, near: 0, miss: 0, step: 0, close: 0 }]));
  for (let i = 0; i < N_EACH; i++) {
    const rh = rand() < 0.6 ? { rideHeightF: 0.13, rideHeightR: 0.12 } : {};
    const chOver = { ...CHS[i % CHS.length][1], ...rh, ...(phys && rand() < 0.4 ? { motionRatioF: 0.7, motionRatioR: 0.85, arbMotionRatioF: 0.7 } : {}) };
    const hz = u(1, 4), over = {
      rideStiffness: hz, rideRef: pick(['front', 'rear', 'shared']), rearHzMode: pick(['multiplier', 'flatRide', 'independent', 'mech', 'shared']),
      rearHzMult: u(0.7, 1.7), rearHzMan: u(1, 4), ...(rh.rideHeightF && rand() < 0.3 ? { rideStiffMode: 'bottomG', rideBottomG: M.bottomGOf(hz, 125) } : {}),
      arbMode: pick(['auto', 'auto', 'share', 'roll', 'man']), arbBalMode: pick(['weight', 'mech', 'coSolve', 'neutral', 'chassis']), arbBias: pick([0, u(-20, 20)]),
      arbBalTargetMode: pick(['natural', 'range', 'phase']), arbManF: phys ? u(1e4, 6e4) : u(1, 40), arbManR: phys ? u(1e4, 6e4) : u(1, 40),
      dampCharMode: pick(['zeta', 'settle']), reboundZeta: u(20, 140), settleTarget: u(0.2, 1.2), dampBalMode: pick(['standard', 'sync', 'hybrid', 'neutral', 'least']),
      dampingBias: u(-50, 50), dampingMode: pick(['ratio', 'independent', 'landing']), bumpRatio: u(20, 100), bumpZeta: u(10, 100),
      bumpBalMode: pick(['same', 'standard', 'sync', 'catch']), bumpDampingBias: u(-50, 50),
    };
    const c = ctx(gm, tier, over, chOver, {}, { brakeBias: 52, driveF: 0 }), su = i % 2 ? NMM : LBIN, was = M.decodeCurrent(c, su, null);
    const vals = { spr: { f: spring(), r: spring() }, arb: { f: bar(), r: bar() }, dmp: { rebF: damper(), rebR: damper(), bumpF: damper(), bumpR: damper() }, al: null };
    const at = t => `${gm} ${tier} tune ${i} [${t}] ${JSON.stringify(vals)} over ${JSON.stringify(over)} ${JSON.stringify(chOver)}`;
    if (rowsOf(c, {}, { su }).some(r => r.mark || r.moved)) throw new Error(`nothing typed, yet a row moved: ${at('')}`);
    // Half of Beginner's tunes get dampers it can hold on their springs, or hardly any would be ✓.
    const m = M.cornerMasses(c.ch), even = beg && i % 2;
    for (const mix of MIXES) {
      const typed = Object.fromEntries(mix.map(g => [g, true])), mine = { ...was, ...Object.fromEntries(mix.map(g => [g, vals[g]])) };
      if (even && typed.dmp) {
        const s = typed.spr ? phys ? M.checkToWheel(c.ch, vals.spr, vals.dmp).spr : vals.spr : { f: c.tune.springF, r: c.tune.springR };
        const mr = phys ? (c.ch.motionRatioF / c.ch.motionRatioR) ** 2 : 1, k = Math.sqrt(s.r * m.rear / (s.f * m.front)) * mr;
        const top = phys ? 20000 : lim.damping, f = u(phys ? 1000 : 2, top) / Math.max(1, k), b = f * u(0.3, 1), q = v => phys ? grid(v, 100) : Math.max(1, r1(v));
        mine.dmp = { rebF: q(f), rebR: q(f * k), bumpF: q(b), bumpR: q(b * k) };
      }
      const imp = M.decodeImport(c, mine, typed);
      for (const g of GROUPS) if (!typed[g]) for (const k of FIELDS[g])
        if (imp.fe[k] !== c.fe[k] && !(k === 'arbBalMode' && typed.spr && !beg && c.fe[k] === 'coSolve' && imp.fe[k] === 'mech'))
          throw new Error(`${k} went ${c.fe[k]} -> ${imp.fe[k]} untyped: ${at(mix)}`);
      const rows = M.decodeRows({ ctx: c, vals: mine, typed, held: null, was, su });
      for (const r of rows) {
        const on = typed[{ reb: 'dmp', bump: 'dmp' }[r.id] ?? r.id];
        if (!r.got.every(Number.isFinite)) throw new Error(`${r.id} got ${r.got}: ${at(mix)}`);
        if (!on) { if (r.mark !== null || r.reasons.length || r.typed) throw new Error(`${r.id} is untyped but marked: ${at(mix)}`); continue; }
        count[r.id][r.mark]++;
        if (r.mark === 'ok' ? r.reasons.length : !r.reasons.length) throw new Error(`${r.id} is ${r.mark} with ${whys(r)}: ${at(mix)}`);
        if (['step', 'close'].includes(whys(r)[0])) count[r.id][whys(r)[0]]++;
        // `close` is the fallback, so on its own it must be true: in Forza, only of dampers whose ζ front and
        // rear, on the springs they landed on, differ by no more than the 0.03 in log2 begSplit lets go.
        if (beg && !phys && whys(r)[0] === 'close') {
          const { spr } = M.decodeResult(c, mine, typed, null).vals, [f, b] = r.typed;
          const split = r.id === 'spr' || r.id === 'arb' ? NaN : Math.abs(Math.log2(b / f * Math.sqrt(spr.f * m.front / (spr.r * m.rear))));
          if (!(split <= 0.03 + 1e-6)) throw new Error(`${r.id} is ${r.mark}, ${r.got} for ${r.typed}, with only "close": ${at(mix)} typed ${JSON.stringify(mine)}`);
        }
        if (!beg && r.mark !== 'ok') throw new Error(`${r.id} is ${r.mark}, ${r.got} for ${r.typed}: ${at(mix)} typed ${JSON.stringify(mine)}`);
      }
    }
  }
  COUNTS[`${gm} ${tier}`] = count;
  for (const [id, n] of Object.entries(count)) assert(n.ok >= 20, `${gm} ${tier}: ${id} was ✓ only ${n.ok} times`);
};
t('each group alone lands as typed and leaves the others\' settings', () => {
  const only = process.env.DECODE_ONLY;                            // "horizon pro": one combination
  let seed = SEED;
  for (const gm of Object.keys(M.GAME_LIMITS)) for (const tier of TIERS) { seed++; if (!only || only === `${gm} ${tier}`) eachAlone(gm, tier, seed); }
});
if (process.env.DECODE_N) for (const [k, v] of Object.entries(COUNTS)) console.log(`       ${k}: ${JSON.stringify(v)}`);

t('the current tune reads back as the cards print it', () => {
  const c = ctx('horizon', 'pro', {}), v = M.decodeCurrent(c, LBIN, null);
  eq(M.decodeImport(c, v, {}), { fe: c.fe, dr: c.dr });          // nothing typed, nothing changed
  for (const gm of Object.keys(M.GAME_LIMITS)) for (const su of [LBIN, NMM]) for (const chOver of [{}, { motionRatioF: 0.7, jbScaleSpringR: 1.5, jbOffsetRebF: -1000 }]) {
    const d = ctx(gm, 'pro', { rideStiffness: 2.13 }, chOver), p = M.isPhysical(gm), x = M.decodeCurrent(d, su, null);
    const card = M.printedTuneKey(d.ch, d.tune, gm, su).split('|').map(Number), f = p ? M.LB_IN_TO_NM : su.f, dp = p ? 0 : su.dp;
    eq([+(x.spr.f * f).toFixed(dp), +(x.spr.r * f).toFixed(dp), x.arb.f, x.arb.r, x.dmp.rebF, x.dmp.rebR, x.dmp.bumpF, x.dmp.bumpR], card);
    eq(x.al, null);
  }
});
t('springs only: the row says what moved', () => {
  const rows = rowsFor('horizon', 'pro', { spr: { f: 600, r: 500 } });
  eq(rows.map(r => r.id), ['spr', 'reb', 'bump', 'arb']);
  eq(rows.map(r => r.mark), ['ok', null, null, null]);
  assert(rows[1].moved && rows[3].moved && !rows[0].moved, 'dampers and bars should show their old numbers');
  const { tune } = ctx('horizon', 'pro');
  eq(rows[1].moved, [tune.rebF, tune.rebR]); eq([rows[0].typed, rows[1].typed], [[600, 500], null]);
});
t('springs typed on CO-SOLVE hold, and the bars go to MECH', () => {
  for (const arbMode of ['auto', 'man']) {
    const c = ctx('horizon', 'pro', { arbBalMode: 'coSolve', arbMode, rideRef: 'rear' }), v = { ...M.decodeCurrent(c, LBIN, null), spr: { f: 600, r: 500 } };
    // MAN bars were not running it, so theirs is left stored.
    eq(M.decodeImport(c, v, { spr: true }).fe.arbBalMode, arbMode === 'man' ? 'coSolve' : 'mech');
    const [spr] = rowsOf(c, { spr: { f: 600, r: 500 } });
    eq([spr.got, spr.mark], [[600, 500], 'ok']);
  }
  // Bars typed too: theirs is the mode that lands.
  const c = ctx('horizon', 'pro', { arbBalMode: 'coSolve' }), v = M.decodeCurrent(c, LBIN, null);
  eq(M.decodeImport(c, v, { spr: true, arb: true }).fe.arbBalMode, 'manual');
});
t('bars typed on CO-SOLVE show the springs they move', () => {
  const rows = rowsFor('horizon', 'pro', { arb: { f: 30, r: 12 } }, { arbBalMode: 'coSolve' });
  eq(marks(rows), [null, null, null, 'ok']); assert(rows[0].moved, 'the springs moved and the row does not say so');
});
t('an untyped row says so when the import ends CO-SOLVE, judged on what lands', () => {
  const spr = { f: 400, r: 300 }, arb = { f: 30, r: 12 }, dmp = { rebF: 5, rebR: 5, bumpF: 3, bumpR: 3 };
  const notes = (some, over, fe = [], tier = 'pro') => rowsFor('horizon', tier, some, over, { held: { ch: [], fe, dr: [] } }).map(r => r.note?.id ?? null);
  const co = { arbBalMode: 'coSolve' }, none = [null, null, null, null], bars = [null, null, null, 'springsEndCo'], springs = ['barsEndCo', null, null, null];
  eq(notes({ spr }, co), bars); eq(notes({ spr, dmp }, co), bars);
  eq(notes({ arb }, co), springs);
  for (const some of [{ dmp }, { spr, arb }]) eq(notes(some, co), none);
  // CO-SOLVE not running before: another balance, MAN bars, or MANUAL springs.
  for (const over of [{ arbBalMode: 'mech' }, { ...co, arbMode: 'man', arbManF: 20000, arbManR: 20000 }, { ...co, rideStiffMode: 'man', rideManF: 300, rideManR: 300 }])
    for (const some of [{ spr }, { arb }]) eq(notes(some, over), none);
  // A layout's holds: a held ARB Balance is not changed; held bars leave CO-SOLVE only when both fields stay.
  eq(notes({ spr }, co, ['arbBalMode']), none);
  eq(notes({ arb }, co, ['arbBalMode', 'arbMode']), none);
  eq(notes({ arb }, co, ['arbBalMode']), springs);
  // The springs a CO-SOLVE tune goes back to are the ones its own Ride Balance and Ride Ref. set: those of the
  // same tune never on CO-SOLVE, with the same bars, since Ride Balance MECH solves the rear around them.
  for (const over of [{}, { rideRef: 'rear' }, { rearHzMode: 'multiplier', rearHzMult: 1.3 }, { rearHzMode: 'mech' }])
    eq(rowsFor('horizon', 'pro', { arb }, { ...co, ...over })[0].got, rowsFor('horizon', 'pro', { arb }, { ...over, arbBalMode: 'weight' })[0].got);
});
// The ARB Balance change comes with the typed numbers: refused by a hold, it would move the tune for nothing.
t('a hold that refuses typed springs or bars leaves ARB Balance alone', () => {
  const spr = { f: 400, r: 300 }, arb = { f: 30, r: 12 }, held = fe => ({ ch: [], fe, dr: [] });
  const RIDE = JSON.parse(/key:'ride',[^\n]*fields:\['fe',(\[[^\]]*\])\]/.exec(src)[1].replace(/'/g, '"')), STIFF = ['rideStiffMode', 'rideManF', 'rideManR'];
  for (const [what, some, fe, arbBalMode] of [['RIDE', { spr }, RIDE, 'coSolve'], ['Stiffness Mode', { spr }, STIFF, 'coSolve'],
    ['ARB Stiffness Mode', { arb }, ['arbMode'], 'coSolve'], ['ARB Stiffness Mode, on MECH', { arb }, ['arbMode'], 'mech']]) {
    const c = ctx('horizon', 'pro', { arbBalMode }), was = M.decodeCurrent(c, LBIN, null), typed = Object.fromEntries(Object.keys(some).map(k => [k, true]));
    const rows = rowsOf(c, some, { held: held(fe) }), i = some.spr ? 0 : 3;
    const got = M.decodeResult(c, { ...was, ...some }, typed, held(fe));
    eq([what, got.fe.arbBalMode, got.vals], [what, arbBalMode, M.decodeResult(c, was, {}, null).vals]);
    eq([what, ...rows.map(r => [r.note, r.moved])], [what, ...rows.map(() => [null, null])]);
    eq([what, rows[i].mark, whys(rows[i])], [what, 'miss', ['heldRow']]);
    // A build has no holds, so TO GARAGE's patch still brings the balance that goes with the typed numbers.
    eq(M.decodePatch(c, { ...was, ...some }, typed).fe.arbBalMode, some.spr ? 'mech' : 'manual');
  }
  // The other group still lands, and brings its own.
  const co = ctx('horizon', 'pro', { arbBalMode: 'coSolve' });
  const both = fe => M.decodeResult(co, { ...M.decodeCurrent(co, LBIN, null), spr, arb }, { spr: true, arb: true }, held(fe));
  eq([both(RIDE).fe.arbBalMode, both(RIDE).vals.arb], ['manual', arb]);
  eq([both(['arbMode']).fe.arbBalMode, both(['arbMode']).fe.rideManF], ['mech', 400]);
  // Bars already on MAN take the typed numbers, whatever balance is stored under them.
  const man = rowsFor('horizon', 'pro', { arb }, { arbMode: 'man', arbManF: 20, arbManR: 20, arbBalMode: 'coSolve' }, { held: held(['arbMode']) });
  eq([man[3].got, man[3].mark, man[0].moved], [[30, 12], 'ok', null]);
});
t('Beginner\'s ARB Balance is its lock\'s, whatever is held', () => {
  const c = ctx('horizon', 'beginner'), vals = { ...M.decodeCurrent(c, LBIN, null), spr: { f: 400, r: 300 }, arb: { f: 30, r: 12 } };
  for (const typed of [{ spr: true }, { arb: true }]) for (const fe of [['rideStiffMode'], ['arbMode']]) {
    const held = { ch: [], fe, dr: [] }, was = M.decodePatch(c, vals, typed).fe, now = M.decodePatch(c, vals, typed, held).fe;
    eq(Object.keys(was).filter(k => k !== 'arbBalMode' && was[k] !== now[k]), []);
    eq(M.decodeResult(c, vals, typed, held).fe.arbBalMode, 'weight');
  }
});
t('past the range: 24 clicks prints 20, ✗, and says why', () => {
  const [, reb] = rowsFor('horizon', 'pro', { dmp: { rebF: 24, rebR: 16, bumpF: 3, bumpR: 3 } });
  eq([reb.got, reb.mark, reb.reasons.map(x => x.id)], [[20, 16], 'miss', ['range']]);
  eq([reb.typed, reb.reasons[0].text], [[24, 16], 'Outside this game\'s range (1–20).']);
  const arb = rowsFor('motorsport', 'pro', { arb: { f: 0, r: 60 } })[3];
  eq([arb.got, arb.mark, arb.reasons[0].text], [[1, 40], 'miss', 'Outside this game\'s range (1–40).']);
});
t('the marks: ✓ to the limit, ~ to twice it, on the worse axle', () => {
  const of = f => { const [, r] = rowsFor('horizon', 'pro', { dmp: { rebF: f, rebR: 16, bumpF: 3, bumpR: 3 } }); return [r.mark, whys(r)]; };
  eq([20.5, 20.6, 21, 21.1].map(of), [['ok', []], ['near', ['range']], ['near', ['range']], ['miss', ['range']]]);
});
t('a held damper shows its held result', () => {
  const held = { ch: [], fe: ['dampCharMode', 'rebManF', 'rebManR'], dr: [] }, dmp = { rebF: 12, rebR: 11, bumpF: 3, bumpR: 2.5 };
  const c = ctx('horizon', 'pro'), [, reb, bump] = rowsOf(c, { dmp }, { held });
  eq([reb.got, reb.mark, whys(reb)], [[c.tune.rebF, c.tune.rebR], 'miss', ['heldRow']]);
  eq([bump.got, bump.mark], [[3, 2.5], 'ok']);
  const v = { ...M.decodeCurrent(c, LBIN, null), dmp };
  eq(M.decodeImport(c, v, { dmp: true }).fe.rebManF, 12);        // TO GARAGE takes the typed one
  eq(M.decodeResult(c, v, { dmp: true }, held).fe.dampCharMode, 'zeta');
});
t('heldRow only where the hold changes what the row prints', () => {
  const why = (tier, some, fe, over, i) => whys(rowsFor('horizon', tier, some, over, { held: { ch: [], fe, dr: [] } })[i]);
  const reb = ['dampCharMode', 'rebManF', 'rebManR'], dmp = { rebF: 12, rebR: 11, bumpF: 24, bumpR: 3 };
  eq([1, 2].map(i => why('pro', { dmp }, reb, {}, i)), [['heldRow'], ['range']]);
  eq(why('pro', { arb: { f: 80, r: 20 } }, ['arbBalMode'], {}, 3), ['range']);
  eq(why('beginner', { dmp: { rebF: 9, rebR: 3, bumpF: 3, bumpR: 1 } }, ['dampBalMode'], {}, 1), ['begSplit']);
  // Beginner's dampers are decoded on the typed springs, so held springs move them.
  const both = { spr: { f: 1400, r: 1260 }, dmp: { rebF: 9, rebR: 8.2, bumpF: 4.5, bumpR: 4.1 } };
  const spr = ['rideStiffMode', 'rideRef', 'rideStiffness', 'rearHzMode', 'rearHzMult'];
  eq(marks(rowsFor('horizon', 'beginner', both)), ['ok', 'ok', 'ok', null]);
  eq([0, 1, 2].map(i => why('beginner', both, spr, {}, i)), [['heldRow'], ['heldRow'], ['heldRow']]);
});
t('Beginner: clicks past the range write what the range\'s end writes', () => {
  const c = ctx('horizon', 'beginner'), was = M.decodeCurrent(c, LBIN, null), spr = { f: 1200, r: 1200 };
  const of = (rebF, bumpF, typed) => M.decodeImport(c, { ...was, spr, dmp: { rebF, rebR: 16, bumpF, bumpR: 8 } }, typed).fe;
  for (const typed of [{ spr: true, dmp: true }, { dmp: true }]) {
    eq(of(24, 8, typed), of(20, 8, typed)); eq(of(20, 0, typed), of(20, 1, typed)); eq(of(20, 30, typed), of(20, 20, typed));
  }
  const [, reb] = rowsOf(c, { spr, dmp: { rebF: 24, rebR: 16, bumpF: 8, bumpR: 8 } });
  eq([reb.typed, whys(reb)], [[24, 16], ['range', 'begSplit']]);
});
t('Beginner: an uneven split misses on either axle, and the reason names neither', () => {
  const TEXT = 'Beginner uses the same damping ratio front and rear, so a split that needs two different ones lands away from what you typed.';
  for (const [rideRef, dmp, exact] of [['front', [6, 4], [true, false]], ['rear', [6, 4], [false, true]], ['shared', [6, 4], [false, false]]]) {
    const [, reb] = rowsFor('horizon', 'beginner', { dmp: { rebF: dmp[0], rebR: dmp[1], bumpF: 3, bumpR: 2 } }, { rideRef });
    eq(reb.typed.map((v, i) => v === reb.got[i]), exact); eq(reb.reasons, [{ id: 'begSplit', text: TEXT }]);
  }
});
t('Beginner, dampers only, on a rear Ride Ref. follow the rear', () => {
  const dmp = { rebF: 6, rebR: 4, bumpF: 3, bumpR: 2 }, at = {};
  for (const rideRef of ['front', 'rear', 'shared']) {
    const c = ctx('horizon', 'beginner', { rideRef }), { fe } = M.decodeImport(c, { ...M.decodeCurrent(c, LBIN, null), dmp }, { dmp: true });
    eq([fe.rideRef, fe.rideStiffness, fe.rearHzMult], [rideRef, c.fe.rideStiffness, c.fe.rearHzMult]);
    const [spr, reb, bump] = rowsOf(c, { dmp });
    eq(spr.moved, null); at[rideRef] = [reb.got, bump.got];
  }
  eq([at.front[0][0], at.front[1][0]], [6, 3]); eq([at.rear[0][1], at.rear[1][1]], [4, 2]);
  assert(at.shared[0][0] < 6 && at.shared[0][1] > 4, `shared should land between: ${at.shared[0]}`);
});
t('BeamNG: a bar typed 10,500 is ✓', () => {
  for (const tier of TIERS) {
    const arb = rowsFor('beamng', tier, { arb: { f: 10500, r: 60000 } })[3];
    eq([arb.mark, arb.got[1]], ['ok', 60000]);
  }
});
t('BeamNG motion ratios and JBEAM ADJUST: typed menu values come back', () => {
  const chOver = { motionRatioF: 0.7, motionRatioR: 0.85, damperMotionRatioR: 0.6, arbMotionRatioF: 0.7, arbMotionRatioR: 0.4,
    jbScaleSpringF: 1.5, jbOffsetSpringR: -4000, jbOffsetRebR: -1000, jbScaleBumpF: 0.5, jbOffsetArbF: 5000 };
  const spr = { f: 70000 / M.LB_IN_TO_NM, r: 52500 / M.LB_IN_TO_NM }, dmp = { rebF: 9000, rebR: 7500, bumpF: 4000, bumpR: 3100 }, arb = { f: 40000, r: 61000 };
  for (const tier of ['intermediate', 'pro']) {
    const rows = rowsFor('beamng', tier, { spr, dmp, arb }, {}, {}, chOver);
    eq(rows.map(r => r.got), [[70000, 52500], [9000, 7500], [4000, 3100], [40000, 61000]]); eq(marks(rows), ['ok', 'ok', 'ok', 'ok']);
  }
});
t('BeamNG in Beginner: a row off by one step says so, and no more than one', () => {
  // The springs snap to the grid at the wheel, so a Motion Ratio can put the menu value a step away.
  const r = rng(3), n = { step: 0, close: 0 }, v = () => Math.round(80 + r() * 100) * 100 / M.LB_IN_TO_NM;
  for (let i = 0; i < 400; i++) {
    const [row] = rowsFor('beamng', 'beginner', { spr: { f: v(), r: v() } }, {}, {}, { motionRatioF: 0.7, motionRatioR: 0.85 });
    if (row.mark === 'ok') continue;
    const off = Math.max(...row.typed.map((x, k) => Math.abs(x - row.got[k])));
    eq([whys(row).length, off <= 500 ? 'step' : 'close'], [1, whys(row)[0]]); n[whys(row)[0]]++;
    if (off <= 500) eq(row.reasons[0].text, 'SUSP.OS prints this in steps of 500 N/m.');
  }
  assert(n.step && n.close, `saw ${JSON.stringify(n)}`);
});
t('alignment lands as typed, toe in the game\'s sign', () => {
  const al = { camberF: -1.7, camberR: -0.9, toeF: 0.2, toeR: -0.3, caster: 6.4 };
  for (const gm of ['horizon', 'motorsport']) for (const tier of ['intermediate', 'pro']) {
    const c = ctx(gm, tier), align = alignOf(c), rows = rowsOf(c, { al }, { align });
    eq(rows.map(r => r.id), ['spr', 'reb', 'bump', 'arb', 'camber', 'toe', 'caster']);
    eq(rows.slice(4).map(r => [r.typed, r.got, r.mark]), [[[-1.7, -0.9], [-1.7, -0.9], 'ok'], [[0.2, -0.3], [0.2, -0.3], 'ok'], [[6.4], [6.4], 'ok']]);
    assert(rows.slice(0, 4).every(r => !r.mark && !r.moved), 'an alignment moved the suspension');
    const { fe, dr } = M.decodeImport(c, { ...M.decodeCurrent(c, LBIN, align), al }, { al: true });
    eq([fe, dr.alignManual, dr.alignManToeF, dr.alignManToeR], [c.fe, true, -0.2, 0.3]);
    const held = { ch: [], fe: [], dr: ['alignManual', 'alignManCamberF', 'alignManCamberR'] };
    const [camber] = rowsOf(c, { al: { ...al, camberF: 3 } }, { align, held }).slice(4);
    eq([camber.mark, whys(camber)], ['miss', ['heldRow']]);
    // Untyped, it is AUTO's own, which follows the springs.
    const auto = rowsOf(c, { spr: { f: 150, r: 120 } }, { align }).slice(4);
    assert(auto.every(r => r.mark === null) && auto[0].moved, 'AUTO camber should follow the springs');
  }
  const beg = ctx('horizon', 'beginner'), v = { ...M.decodeCurrent(beg, LBIN, alignOf(beg)), al };
  eq(M.decodeImport(beg, v, { al: true }).dr, beg.dr);           // Beginner has no ALIGNMENT to put it in
});
t('every ~ and ✗ has a reason', () => {
  const beg = (some, over, id = 0) => { const r = rowsFor('horizon', 'beginner', some, over)[id]; assert(r.mark !== 'ok', `${r.id} is ✓`); return whys(r); };
  eq(beg({ spr: { f: 15, r: 15 } }), ['hzLow']);
  eq(beg({ spr: { f: 6000, r: 6000 } }), ['hzHigh']);
  eq(beg({ spr: { f: 100, r: 1200 } }), ['begHz']);
  eq(beg({ dmp: { rebF: 9, rebR: 3, bumpF: 3, bumpR: 1 } }, {}, 1), ['begSplit']);
  eq(beg({ dmp: { rebF: 5, rebR: 5, bumpF: 9, bumpR: 9 } }, {}, 2), ['begBump']);
  eq(beg({ spr: { f: 100, r: 100 }, dmp: { rebF: 18, rebR: 18, bumpF: 3, bumpR: 3 } }, {}, 1), ['rebHigh']);
  // Motorsport bump at its rebound: the split moves it, and rebound's ceiling is not its reason.
  const rows = rowsFor('motorsport', 'beginner', { spr: { f: 300, r: 300 }, dmp: { rebF: 20, rebR: 20, bumpF: 16, bumpR: 16 } });
  eq(rows.slice(1, 3).map(whys), [['rebHigh'], ['begSplit']]); eq(rows[2].got, [16, 15.4]);
  // A split inside begSplit's own slack, on enough clicks to miss: nothing above names it.
  const [, reb] = rowsFor('motorsport', 'beginner', { spr: { f: 3541.4, r: 4474.4 }, dmp: { rebF: 30.3, rebR: 37.7, bumpF: 20, bumpR: 24.7 } }, {}, {},
    { weight: 2400, frontBias: 45, layout: 'RWD', trackF: 1.45, trackR: 1.48 });
  eq([reb.mark, reb.reasons[0]], ['near', { id: 'close', text: 'This is as close as your current mode gets.' }]);
});

console.log(`\n${pass + fail} tests: ${pass} passed, ${fail} failed\n`);
process.exit(fail ? 1 : 0);
