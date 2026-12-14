// SUSP.OS — bias slider consistency tests
// Run with: node tests/tests-bias.js
// No dependencies required.
//
// Every bias slider moves the quantity its label names by the same amount per step in every mode,
// and says so when it can't go further (docs/superpowers/specs/2026-12-13-bias-slider-consistency-design.md).
// Like tests-balance.js, this file reads index.html and lifts the real functions out of it, so a
// change made only in index.html cannot pass. If the slice() markers stop matching, index.html has
// been reorganised: fix the markers rather than deleting the test.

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
  slice('const KG_TO_LB=', 'const arbRowMeta=') +
  '\nreturn{DEF_CH,DEF_FE,solveTune,resolveFeEffective,splitDampZetas,' +
  "dampBiasShort:typeof dampBiasShort!=='undefined'?dampBiasShort:null," +
  "ARB_BIAS_GAIN:typeof ARB_BIAS_GAIN!=='undefined'?ARB_BIAS_GAIN:null};"
)();

let pass = 0, fail = 0;
const t = (name, fn) => {
  try { fn(); pass++; console.log(`  ✓  ${name}`); }
  catch (e) { fail++; console.log(`  ✗  ${name}\n       ${e.message}`); }
};
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const near = (got, want, tol, what) => {
  if (!(Math.abs(got - want) <= tol)) throw new Error(`${what}: got ${got}, expected ${want} (+/-${tol})`);
};

const solve = (fe, ch = {}) => M.solveTune({ ...M.DEF_CH, ...ch }, { ...M.DEF_FE, ...fe });
const RIDE_REFS = ['front', 'rear', 'shared'];

console.log('\nDamping Bias: one rule in every mode');

t('standard ratio: zR/zF = 2^(-stored/50)', () => {
  for (const rr of RIDE_REFS) for (const b of [-50, -25, -10, 10, 25, 50]) {
    const z = M.splitDampZetas('standard', rr, 300, 1.8, 280, 2.0, 60, b);
    near(z.zR / z.zF, 2 ** (-b / 50), 1e-9, `STANDARD ${rr} b=${b}`);
  }
});

t('all modes agree: ratio over the bias-0 ratio = 2^(-stored/50)', () => {
  for (const mode of ['standard', 'sync', 'neutral', 'hybrid']) for (const rr of RIDE_REFS) {
    const r = b => { const z = M.splitDampZetas(mode, rr, 300, 1.8, 280, 2.0, 50, b); return z.zR / z.zF; };
    const r0 = r(0);
    for (const b of [-30, 30]) near(r(b) / r0, 2 ** (-b / 50), 1e-6, `${mode} ${rr} b=${b}`);
  }
});

console.log('\nDamping Bias: the critical-damping flag');

t('crit from bias: SYNC at displayed +50 is flagged', () => {
  const { tune } = solve({ dampBalMode: 'sync', reboundZeta: 95, dampingBias: -50 });
  ok(tune.dampingClamped === true, `dampingClamped ${tune.dampingClamped}`);
  ok(tune.dampClamp.reb === 'crit', `dampClamp.reb ${tune.dampClamp.reb}`);
});

t('crit only from bias: no flag at bias 0, even with an axle held at 100%', () => {
  const a = solve({ dampBalMode: 'sync', reboundZeta: 95, dampingBias: 0 }).tune;
  ok(a.dampClamp.reb !== 'crit', `bias 0: dampClamp.reb ${a.dampClamp.reb}`);
  const b = solve({ dampBalMode: 'sync', rideRef: 'rear', reboundZeta: 95, rearHzMult: 1.6, dampingBias: 0 }).tune;
  near(b.zetaF, 100, 1.5, 'front ζ held at critical (the case is real)');
  ok(b.dampClamp.reb !== 'crit', `rear ref, held front: dampClamp.reb ${b.dampClamp.reb}`);
});

t('hybrid crit: HYBRID at displayed +50 is flagged', () => {
  const { tune } = solve({ dampBalMode: 'hybrid', reboundZeta: 95, dampingBias: -50 });
  ok(tune.dampClamp.reb === 'crit', `dampClamp.reb ${tune.dampClamp.reb}`);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
