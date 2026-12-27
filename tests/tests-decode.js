// SUSP.OS — Tune Check DECODE import tests
// Run with: node tests/tests-decode.js
// No dependencies required.
//
// Reads index.html and drives the real physics, as tests-beamng.js does. What it guards: typed
// in-game numbers go through decodeFe and the real solver and come back as typed, and whenever
// they can't, decodeLimits says why. The seeded sweep catches what the examples don't: a value that
// misses with no limit named for it.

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
  slice('const BEG_LOCK=', 'const BEG_LOCK_LABEL=') +
  '\nreturn{computeCheck,checkToWheel,decodeFe,decodeLimits,DECODE_LIMIT_COPY,computeTune,feelToPhysics,' +
  'DEF_CH,DEF_FE,GAME_LIMITS,DAMPING_CALIBRATION,LB_IN_TO_NM,PHYS_SNAP,BEG_LOCK,cornerMasses,isPhysical,limitsOf,arbOut,jbAdj};'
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

// Typed numbers → decode → solve. spr is lb/in [f, r] (BeamNG included, the unit the checker holds
// them in), dmp [rebF, rebR, bumpF, bumpR], arb [f, r] as the game shows them.
const rt = (gm, tier, chOver, spr, dmp, arb, prev) => {
  const ch = { ...M.DEF_CH, ...chOver }, phys = M.isPhysical(gm);
  const s = { f: spr[0], r: spr[1] };
  const d = { rebF: dmp[0], rebR: dmp[1], bumpF: dmp[2], bumpR: dmp[3] };
  const wheel = phys ? M.checkToWheel(ch, s, d) : { spr: s, dmp: d };
  const ck = M.computeCheck(wheel.spr, wheel.dmp, M.cornerMasses(ch), phys ? 1 : M.DAMPING_CALIBRATION);
  const fe = M.decodeFe({ ...M.DEF_FE, gameMode: gm, ...prev }, ck, { f: arb[0], r: arb[1] }, { ch, gameMode: gm, tier });
  const tune = M.computeTune(ch, M.feelToPhysics(ch, fe), gm);
  return { fe, tune, limits: M.decodeLimits(ck, { gameMode: gm, tier }), wheel };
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
  ]) {
    const { tune, limits } = rt(gm, 'pro', {}, s, d, [20, 28]);
    eq([tune.springF, tune.springR].map(r1), s); eq([tune.rebF, tune.rebR, tune.bumpF, tune.bumpR], d);
    eq([tune.arbF, tune.arbR], [20, 28]); eq(limits, []);
  }
});
t('the import leaves BOTTOM G\'s and the old ride reference', () => {
  const { fe } = rt('horizon', 'pro', {}, [400, 300], [5, 5, 3, 3], [20, 20],
    { rideStiffMode: 'bottomG', rideBottomG: 2.5, rideRef: 'rear' });
  eq([fe.rideStiffMode, fe.rideRef, fe.rearHzMode], ['hz', 'front', 'independent']);
});
t('each limit is named', () => {
  const ids = (tier, s, d) => rt('horizon', tier, {}, s, d, [20, 20]).limits;
  has(ids('pro', [15, 300], [2, 5, 1, 3]), 'hzLow');
  has(ids('pro', [6000, 300], [20, 5, 9, 3]), 'hzHigh');
  has(ids('pro', [150, 150], [16, 16, 3, 3]), 'rebHigh');
  has(ids('pro', [400, 300], [9, 3, 3, 3]), 'rebSplit');
  has(ids('pro', [400, 300], [5, 5, 9, 3]), 'bumpSplit');
  has(ids('pro', [150, 150], [9, 9, 9, 9]), 'bumpHigh');
  has(ids('beginner', [400, 300], [5, 5, 8, 8]), 'begBump');
  // The rear bump alone over the front rebound: it lands at 12.4 clicks.
  eq(rt('motorsport', 'beginner', {}, [63.6, 295.7], [6.1, 12.6, 6, 32.4], [20, 20]).limits, ['begBump']);
  has(ids('beginner', [400, 300], [5, 5, 3, 3]), 'begSplit');
  has(ids('beginner', [100, 1200], [5, 5, 3, 3]), 'begHz');
});
t('a value held to a range takes nothing else with it', () => {
  for (const [gm, tier, s, d, land, want] of [
    ['horizon', 'pro', [150, 150], [16, 10, 3, 3], [12.6, 10, 3, 3], ['rebHigh']],
    ['horizon', 'pro', [150, 150], [5, 5, 9, 9], [5, 5, 7.2, 9], ['bumpHigh']],
    ['motorsport', 'pro', [200, 400], [10, 10, 12, 8], [10, 10, null, 8], ['bumpHigh']],
    ['horizon', 'beginner', [150, 150], [14, 14.3, 10, 10.2], [null, null, 10, null], ['rebHigh', 'begSplit']],
    ['horizon', 'beginner', [150, 150], [14, 14, 14, 14], [null, null, 12.6, null], ['rebHigh', 'begBump']],
    // The spring is held too: the same clicks, at the ζ they are on the softer spring.
    ['horizon', 'pro', [6000, 300], [15, 5, 9, 3], [15, 5, 9, 3], ['hzHigh']],
  ]) {
    const { tune, limits } = rt(gm, tier, {}, s, d, [20, 20]), what = `${gm} ${tier} ${s} ${d}`;
    const got = [tune.rebF, tune.rebR, tune.bumpF, tune.bumpR].map(r1);
    assert(land.every((v, i) => v == null || v === got[i]), `${what}: landed ${got}, expected ${land}`);
    assert(limits.join() === want.join(), `${what}: named ${limits}, expected ${want}`);
  }
});
t('an INT or PRO import keeps its springs through a switch to Beginner', () => {
  for (const tier of ['intermediate', 'pro']) for (const s of [[400, 300], [200, 900]]) {
    const { fe } = rt('horizon', tier, {}, s, [5, 5, 3, 3], [20, 20], { rearHzMult: 1.2 });
    const beg = M.computeTune(M.DEF_CH, M.feelToPhysics(M.DEF_CH, { ...fe, ...M.BEG_LOCK }), 'horizon');
    eq([beg.springF, beg.springR].map(r1), s);
  }
});
t('every limit has its words, and the modal\'s own id', () => {
  eq(Object.keys(M.DECODE_LIMIT_COPY), ['hzLow', 'hzHigh', 'begHz', 'dampLow', 'rebHigh', 'bumpHigh',
    'rebSplit', 'bumpSplit', 'begBump', 'begSplit', 'held']);
  for (const [k, v] of Object.entries(M.DECODE_LIMIT_COPY)) assert(typeof v === 'string' && v.length > 0, k);
});
t('every limit\'s words are quoted in HINTS.md', () => {
  const hints = fs.readFileSync(path.join(__dirname, '..', 'docs', 'HINTS.md'), 'utf8');
  for (const [k, v] of Object.entries(M.DECODE_LIMIT_COPY)) assert(hints.includes(v), `${k} is not in HINTS.md`);
});
t('prev is not mutated', () => {
  const prev = { ...M.DEF_FE, rideRef: 'rear' }, before = JSON.stringify(prev);
  M.decodeFe(prev, { hF: 2, hR: 2, zRebF: 50, zRebR: 50, zBmpF: 30, zBmpR: 30 }, { f: 20, r: 20 },
    { ch: M.DEF_CH, gameMode: 'horizon', tier: 'pro' });
  eq(JSON.stringify(prev), before);
});
t('a 0 damper in BeamNG stays finite and is named', () => {
  const { fe, limits } = rt('beamng', 'pro', {}, [400, 300], [5000, 0, 3000, 3000], [20000, 20000]);
  for (const [k, v] of Object.entries(fe)) if (typeof v === 'number') assert(Number.isFinite(v), k);
  has(limits, 'dampLow');
  eq(fe.dampingBias, 50);                  // the softest rear there is, not an even split
});
t('Beginner gets its own modes already locked', () => {
  const { fe } = rt('horizon', 'beginner', {}, [400, 300], [6, 4, 3, 2], [20, 20]);
  eq(['rearHzMode', 'dampCharMode', 'dampBalMode', 'dampingBias', 'bumpBalMode', 'bumpDampingBias', 'arbBalMode', 'dampingMode']
    .map(k => fe[k]), ['multiplier', 'zeta', 'standard', 0, 'same', 0, 'weight', 'ratio']);
});

// The sweep below leaves the bars out, and a physical mode's go through checkArbRs rather than the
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
  rebF: ['rebHigh', 'dampLow'], rebR: ['rebHigh', 'dampLow', 'rebSplit', 'begSplit'],
  bumpF: ['bumpHigh', 'begBump', 'dampLow'], bumpR: ['bumpHigh', 'begBump', 'dampLow', 'bumpSplit', 'begSplit'],
};
const sweep = (gm, tier, chMr, seed) => {
  const rand = rng(seed), phys = M.isPhysical(gm), lim = M.limitsOf(gm);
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
    // Half of Beginner's tunes get an even split, or nearly every one of them would be named.
    if (tier === 'beginner' && i % 2) {
      const m = M.cornerMasses(ch), k = Math.sqrt(spr[1] * m.rear / (spr[0] * m.front));
      dmp[1] = snap(dmp[0] * k); dmp[3] = snap(dmp[2] * k);
    }
    const { tune, limits, wheel } = rt(gm, tier, { ...chOver, ...chMr }, spr, dmp, phys ? [20000, 20000] : [20, 20]);
    if (!limits.length) clean++;
    // One BeamNG slider step, two where a motion ratio makes a snapped spring move the damping too.
    const steps = chMr.motionRatioF ? 2 : 1;
    const off = (got, want, abs) => !(Math.abs(got - want) <= Math.max(abs, 0.02 * Math.abs(want)));
    // begSplit lets a split of 0.03 in log2 go unnamed, which is 2.1%; in BeamNG the step adds to it.
    const damperAbs = v => !phys ? (tier === 'beginner' ? 0.31 : 0.11)
      : steps * 100 + (tier === 'beginner' ? 0.021 * v : 0);
    // Past the click range the solve scales both axles of a stroke, so a rear that can't land takes
    // the front with it. Only then does the rear's limit cover the front.
    const covers = k => COVERS[tune.dampingClamped ? k.replace(/^(reb|bump)F$/, '$1R') : k];
    const want = { springF: wheel.spr.f, springR: wheel.spr.r, ...wheel.dmp };
    const bad = Object.keys(COVERS).filter(k => off(tune[k], want[k], k.startsWith('spring') ? (phys ? 500 / M.LB_IN_TO_NM : 0)
      : damperAbs(want[k])) && !covers(k).some(id => limits.includes(id)));
    if (bad.length) {
      misses++;
      first ??= `${name} spr ${spr.map(r1)} dmp ${dmp}: ${bad.map(k => `${k} ${r1(tune[k])} for ${r1(want[k])}`).join(', ')} [${limits}]`;
    }
  }
  assert(!misses, `${gm} ${tier}: ${misses} silent misses, first: ${first}`);
  assert(clean >= 20, `${gm} ${tier}: only ${clean} tunes without a limit`);
};
t('a value that misses always has a limit named for it', () => {
  let seed = 1;
  for (const gm of Object.keys(M.GAME_LIMITS))
    for (const tier of ['beginner', 'intermediate', 'pro']) sweep(gm, tier, {}, seed++);
  sweep('beamng', 'pro', { motionRatioF: 0.7, motionRatioR: 0.85 }, seed++);
});

// Whatever the tune was set to before, the import lands where it does over a fresh one.
t('the previous tune\'s modes don\'t reach the import', () => {
  const rand = rng(99), u = (a, b) => a + rand() * (b - a), pick = a => a[Math.floor(rand() * a.length)];
  const KEYS = ['springF', 'springR', 'rebF', 'rebR', 'bumpF', 'bumpR', 'arbF', 'arbR'];
  const hostile = () => ({
    rideStiffness: u(0.5, 6), rideStiffMode: pick(['hz', 'bottomG']), rideBottomG: u(1.2, 5), rideRef: pick(['front', 'rear', 'shared']),
    rearHzMode: pick(['flatRide', 'independent', 'multiplier', 'mech', 'shared']), rearHzMan: u(0.5, 6), rearHzMult: u(0.5, 3), targetSpeed: u(30, 200),
    dampCharMode: pick(['zeta', 'settle']), settleTarget: u(0.1, 4), reboundZeta: u(1, 200),
    dampBalMode: pick(['standard', 'sync', 'neutral', 'hybrid']), dampingBias: u(-50, 50),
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

console.log(`\n${pass + fail} tests: ${pass} passed, ${fail} failed\n`);
process.exit(fail ? 1 : 0);
