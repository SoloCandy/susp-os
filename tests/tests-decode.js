// SUSP.OS — Tune Check DECODE import tests
// Run with: node tests/tests-decode.js
// No dependencies required.
//
// Reads index.html and drives the real physics, as tests-beamng.js does. What it guards: typed
// in-game numbers go through decodeFe and the real solver and come back as typed, and whenever
// they can't, decodeLimits says why. The last test is the one that catches what the others don't:
// a miss with no limit named.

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
  slice('const computeCheck=', '// NOTE: arrays fall through') +
  '\nreturn{computeCheck,checkToWheel,decodeFe,decodeLimits,DECODE_LIMIT_COPY,computeTune,feelToPhysics,' +
  'DEF_CH,DEF_FE,GAME_LIMITS,DAMPING_CALIBRATION,LB_IN_TO_NM,PHYS_SNAP,cornerMasses,isPhysical,limitsOf,arbOut,jbAdj};'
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
  has(ids('beginner', [400, 300], [5, 5, 3, 3]), 'begSplit');
  has(ids('beginner', [100, 1200], [5, 5, 3, 3]), 'begHz');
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
    if (limits.length) continue;
    clean++;
    // One BeamNG slider step, two where a motion ratio makes a snapped spring move the damping too.
    const steps = chMr.motionRatioF ? 2 : 1;
    const off = (got, want, abs) => !(Math.abs(got - want) <= Math.max(abs, 0.02 * Math.abs(want)));
    const bad = [];
    for (const k of ['f', 'r']) {
      const K = k.toUpperCase();
      if (off(tune[`spring${K}`], wheel.spr[k], phys ? 500 / M.LB_IN_TO_NM : 0)) bad.push(`spring${K}`);
    }
    for (const k of ['rebF', 'rebR', 'bumpF', 'bumpR'])
      if (off(tune[k], wheel.dmp[k], phys ? steps * 100 : tier === 'beginner' ? 0.31 : 0.11)) bad.push(k);
    if (bad.length) {
      misses++;
      first ??= `${name} spr ${spr.map(r1)} dmp ${dmp}: ${bad.map(k => `${k} ${r1(tune[k])} for ${
        r1(k.startsWith('spring') ? wheel.spr[k.slice(-1).toLowerCase()] : wheel.dmp[k])}`).join(', ')}`;
    }
  }
  assert(!misses, `${gm} ${tier}: ${misses} silent misses, first: ${first}`);
  assert(clean >= 20, `${gm} ${tier}: only ${clean} tunes without a limit`);
};
t('a tune that misses always has a limit named', () => {
  let seed = 1;
  for (const gm of Object.keys(M.GAME_LIMITS))
    for (const tier of ['beginner', 'intermediate', 'pro']) sweep(gm, tier, {}, seed++);
  sweep('beamng', 'pro', { motionRatioF: 0.7, motionRatioR: 0.85 }, seed++);
});

console.log(`\n${pass + fail} tests: ${pass} passed, ${fail} failed\n`);
process.exit(fail ? 1 : 0);
