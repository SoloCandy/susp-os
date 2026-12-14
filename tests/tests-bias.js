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
  slice('const KG_TO_LB=', 'const arbRowMeta=') + '\n' +
  slice('const PRESET_SAVES=', 'const PRESET_DESC') +
  '\nreturn{DEF_CH,DEF_FE,PRESET_SAVES,solveTune,resolveFeEffective,splitDampZetas,limitsOf,' +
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

console.log('\nARB Bias: a Mech Balance step from the mode\'s centre');

const GAIN = M.ARB_BIAS_GAIN;
const CHS = [{}, { frontBias: 62 }, { frontBias: 44 }];
const MODES = {
  weight: { arbBalMode: 'weight' }, chassis: { arbBalMode: 'chassis' },
  cancel: { arbBalMode: 'neutral' }, equal: { arbBalMode: 'neutral', arbNeutralEqual: true },
};
const STIFF = { auto: { arbMode: 'auto' }, share25: { arbMode: 'share', arbShareMan: 25 } };
const arbSolve = (over, fe, gm) => {
  const ch = { ...M.DEF_CH, ...over };
  return M.solveTune(ch, M.resolveFeEffective(ch, { ...M.DEF_FE, gameMode: gm, ...fe }), gm).tune;
};
// BeamNG snaps each bar to a 1000 N/m grid, about 0.004 of balance per step on these cars, and two
// prints (bias b and bias 0) each round both bars: they can disagree by up to a step on each.
const GRID = 0.008;

t('ARB_BIAS_GAIN is 0.002 per step', () => ok(GAIN === 0.002, `ARB_BIAS_GAIN ${GAIN}`));

t('beamng step: mech(b) − mech(0) = b × gain, or flagged', () => {
  const bad = [];
  for (const over of CHS) for (const [mk, mo] of Object.entries(MODES)) for (const [sk, so] of Object.entries(STIFF)) {
    const m0 = arbSolve(over, { ...mo, ...so, arbBias: 0 }, 'beamng').mechBalance;
    for (const b of [-30, -10, 10, 30]) {
      const tb = arbSolve(over, { ...mo, ...so, arbBias: b }, 'beamng');
      if (!(Math.abs(tb.mechBalance - m0 - b * GAIN) <= GRID || tb.arbBiasClamped === true))
        bad.push(`${JSON.stringify(over)} ${mk}/${sk} b=${b}: Δ ${(tb.mechBalance - m0).toFixed(4)}`);
    }
  }
  ok(!bad.length, bad.slice(0, 6).join('; '));
});

t('cancel continuity: CANCEL + AUTO never jumps off 0 (Review Focus 1)', () => {
  const bad = [];
  for (const rearHzMult of [1.0, 1.2, 1.4, 1.6, 1.8]) {
    const m = b => arbSolve({}, { arbBalMode: 'neutral', arbMode: 'auto', rearHzMode: 'multiplier', rearHzMult, arbBias: b }, 'beamng').mechBalance;
    const m0 = m(0), up = m(1) - m0, dn = m(-1) - m0;
    if (Math.abs(up) > 2 * GAIN + GRID || Math.abs(dn) > 2 * GAIN + GRID || up < -1e-9 || dn > 1e-9)
      bad.push(`×${rearHzMult}: +1 ${up.toFixed(4)}, −1 ${dn.toFixed(4)}`);
  }
  ok(!bad.length, bad.join('; '));
});

t('monotone: more bias never moves the balance toward understeer', () => {
  const bad = [];
  for (const over of CHS) for (const [mk, mo] of Object.entries(MODES)) for (const [sk, so] of Object.entries(STIFF)) {
    let prev = null;
    for (let b = -50; b <= 50; b += 5) {
      const m = arbSolve(over, { ...mo, ...so, arbBias: b }, 'beamng').mechBalance;
      if (prev != null && m < prev - GRID) bad.push(`${JSON.stringify(over)} ${mk}/${sk} ${b - 5}→${b}: ${prev.toFixed(4)}→${m.toFixed(4)}`);
      prev = m;
    }
  }
  ok(!bad.length, bad.slice(0, 6).join('; '));
});

t('no double MAX: CANCEL + AUTO at ±50 never puts both bars on the ceiling (Review Focus 2)', () => {
  const lim = M.limitsOf('horizon').arb;
  for (const b of [-50, 50]) {
    const tb = arbSolve({}, { arbBalMode: 'neutral', arbMode: 'auto', rearHzMode: 'multiplier', rearHzMult: 1.6, arbBias: b }, 'horizon');
    ok(!(tb.arbF >= lim && tb.arbR >= lim), `b=${b}: arbF ${tb.arbF}, arbR ${tb.arbR} (ceiling ${lim})`);
  }
});

t('tiny budget: SHARE 5% at ±50 flags, stays finite, moves the right way (Review Focus 4)', () => {
  const fe = { arbBalMode: 'weight', arbMode: 'share', arbShareMan: 5 };
  const m0 = arbSolve({}, { ...fe, arbBias: 0 }, 'beamng').mechBalance;
  for (const b of [-50, 50]) {
    const tb = arbSolve({}, { ...fe, arbBias: b }, 'beamng');
    ok(tb.arbBiasClamped === true, `b=${b}: arbBiasClamped ${tb.arbBiasClamped}`);
    ok(Number.isFinite(tb.mechBalance), `b=${b}: mechBalance ${tb.mechBalance}`);
    ok(Math.sign(tb.mechBalance - m0) === Math.sign(b), `b=${b}: moved ${(tb.mechBalance - m0).toFixed(4)}`);
  }
});

// Recorded at bias 0 on the commit before ARB Bias changed: [game, mode, stiffness, chassis, arbF, arbR, mechBalance].
const CENTRE = [["horizon","weight","auto",0,15,14.4,0.526012],["horizon","weight","auto",1,18.7,11.9,0.436986],["horizon","weight","auto",2,12.2,16.2,0.595281],["horizon","weight","share25",0,16.7,16,0.524453],["horizon","weight","share25",1,19.2,12.3,0.436946],["horizon","weight","share25",2,14.5,19.2,0.59258],["horizon","chassis","auto",0,15.3,14.1,0.524267],["horizon","chassis","auto",1,19,11.7,0.435555],["horizon","chassis","auto",2,12.5,15.9,0.593496],["horizon","chassis","share25",0,17,15.7,0.522764],["horizon","chassis","share25",1,19.5,12,0.43521],["horizon","chassis","share25",2,14.8,18.8,0.590688],["horizon","cancel","auto",0,22.8,6.3,0.480118],["horizon","cancel","auto",1,26.1,4.3,0.392707],["horizon","cancel","auto",2,19.9,8.2,0.54967],["horizon","cancel","share25",0,24.5,7.9,0.480027],["horizon","cancel","share25",1,26.6,4.6,0.392699],["horizon","cancel","share25",2,22.2,11.2,0.549246],["horizon","equal","auto",0,12.7,16.9,0.539934],["horizon","equal","auto",1,16.4,14.4,0.451011],["horizon","equal","auto",2,10.1,18.5,0.608266],["horizon","equal","share25",0,14.1,18.7,0.539396],["horizon","equal","share25",1,16.8,14.8,0.45112],["horizon","equal","share25",2,11.9,21.8,0.607406],["motorsport","weight","auto",0,15,14.4,0.526012],["motorsport","weight","auto",1,18.7,11.9,0.436986],["motorsport","weight","auto",2,12.2,16.2,0.595281],["motorsport","weight","share25",0,16.7,16,0.524453],["motorsport","weight","share25",1,19.2,12.3,0.436946],["motorsport","weight","share25",2,14.5,19.2,0.59258],["motorsport","chassis","auto",0,15.3,14.1,0.524267],["motorsport","chassis","auto",1,19,11.7,0.435555],["motorsport","chassis","auto",2,12.5,15.9,0.593496],["motorsport","chassis","share25",0,17,15.7,0.522764],["motorsport","chassis","share25",1,19.5,12,0.43521],["motorsport","chassis","share25",2,14.8,18.8,0.590688],["motorsport","cancel","auto",0,22.8,6.3,0.480118],["motorsport","cancel","auto",1,26.1,4.3,0.392707],["motorsport","cancel","auto",2,19.9,8.2,0.54967],["motorsport","cancel","share25",0,24.5,7.9,0.480027],["motorsport","cancel","share25",1,26.6,4.6,0.392699],["motorsport","cancel","share25",2,22.2,11.2,0.549246],["motorsport","equal","auto",0,12.7,16.9,0.539934],["motorsport","equal","auto",1,16.4,14.4,0.451011],["motorsport","equal","auto",2,10.1,18.5,0.608266],["motorsport","equal","share25",0,14.1,18.7,0.539396],["motorsport","equal","share25",1,16.8,14.8,0.45112],["motorsport","equal","share25",2,11.9,21.8,0.607406],["beamng","weight","auto",0,19220,18483.2,0.544672],["beamng","weight","auto",1,24025,15017.6,0.440529],["beamng","weight","auto",2,15616.25,19638.4,0.621675],["beamng","weight","share25",0,21622.5,19638.4,0.539952],["beamng","weight","share25",1,25226.25,15017.6,0.437246],["beamng","weight","share25",2,19220,24259.2,0.61881],["beamng","chassis","auto",0,20421.25,17328,0.537399],["beamng","chassis","auto",1,25226.25,15017.6,0.437246],["beamng","chassis","auto",2,15616.25,19638.4,0.621675],["beamng","chassis","share25",0,21622.5,19638.4,0.539952],["beamng","chassis","share25",1,25226.25,15017.6,0.437246],["beamng","chassis","share25",2,19220,23104,0.616228],["beamng","cancel","auto",0,30031.25,8086.4,0.479368],["beamng","cancel","auto",1,33635,5776,0.381875],["beamng","cancel","auto",2,26427.5,10396.8,0.559786],["beamng","cancel","share25",0,31232.5,10396.8,0.483141],["beamng","cancel","share25",1,34836.25,5776,0.379036],["beamng","cancel","share25",2,28830,13862.4,0.560843],["beamng","equal","auto",0,16817.5,20793.6,0.559229],["beamng","equal","auto",1,21622.5,18483.2,0.459143],["beamng","equal","auto",2,13213.75,23104,0.638716],["beamng","equal","share25",0,18018.75,23104,0.561321],["beamng","equal","share25",1,21622.5,18483.2,0.459143],["beamng","equal","share25",2,15616.25,27724.8,0.639503]];
t('centre unchanged: bias 0 prints what it did', () => {
  const bad = [];
  for (const [gm, mk, sk, ci, f, r, mb] of CENTRE) {
    const tb = arbSolve(CHS[ci], { ...MODES[mk], ...STIFF[sk], arbBias: 0 }, gm);
    if (Math.abs(tb.arbF - f) > 1e-3 || Math.abs(tb.arbR - r) > 1e-3 || Math.abs(tb.mechBalance - mb) > 1e-5)
      bad.push(`${gm} ${mk}/${sk} ch${ci}: ${tb.arbF}/${tb.arbR}/${tb.mechBalance.toFixed(5)} vs ${f}/${r}/${mb}`);
  }
  ok(!bad.length, bad.slice(0, 6).join('; '));
});

console.log('\nARB Bias: the step holds in the Mech Balance Forza displays');

// One 0.1-click step on two bars, in balance.
const CLICK = 0.006;
// The flag excuses a miss only where the bars really can't follow: a bar on its 1-click floor or the
// game's ceiling. A flag anywhere else would be the flag hiding the tyre squeeze, so it fails, and at
// least half the cases must hold the step unflagged for the check to mean anything.
const stepCheck = (gm, extra, chs = CHS, biases = [-30, -10, 10, 30]) => {
  const bad = [], lim = M.limitsOf(gm).arb;
  let n = 0, flagged = 0;
  for (const over of chs) for (const [mk, mo] of Object.entries(MODES)) for (const [sk, so] of Object.entries(STIFF)) {
    const m0 = arbSolve(over, { ...mo, ...so, ...extra, arbBias: 0 }, gm).mechBalance;
    for (const b of biases) {
      const tb = arbSolve(over, { ...mo, ...so, ...extra, arbBias: b }, gm);
      n++; if (tb.arbBiasClamped === true) flagged++;
      if (tb.arbBiasClamped === true && !(Math.min(tb.arbF, tb.arbR) <= 1 || Math.max(tb.arbF, tb.arbR) >= lim))
        bad.push(`${gm} ${JSON.stringify(over)} ${mk}/${sk} b=${b}: flagged with bars ${tb.arbF}/${tb.arbR} off every limit`);
      if (!(Math.abs(tb.mechBalance - m0 - b * GAIN) <= CLICK || tb.arbBiasClamped === true))
        bad.push(`${gm} ${JSON.stringify(over)} ${mk}/${sk} b=${b}: Δ ${(tb.mechBalance - m0).toFixed(4)}`);
    }
  }
  if (flagged > n / 2) bad.push(`${gm}: ${flagged} of ${n} flagged`);
  return bad;
};

t('horizon step: mech(b) − mech(0) = b × gain in Horizon and Motorsport, or flagged', () => {
  const bad = [...stepCheck('horizon', {}), ...stepCheck('motorsport', {})];
  ok(!bad.length, `${bad.length}: ${bad.slice(0, 6).join('; ')}`);
});

t('stiff horizon step: holds where the tyre squeeze is largest (Review Focus 3)', () => {
  const bad = stepCheck('horizon', { rideStiffness: 3.2 });
  ok(!bad.length, `${bad.length}: ${bad.slice(0, 6).join('; ')}`);
});

console.log('\nPresets keep their tune');

// Each factory preset on DEF_CH in Horizon, as it printed on the commit before this change (7dae340,
// docs only over 6616bf5): ARB Bias's stored values were refit so the new step lands where the old
// one did, and Damping Bias's in Task 1. The bars may land one 0.1 click apart (the bias is refit to
// 0.5, a 0.001 balance step); the Mech Balance holds to 0.01 and the dampers exactly.
const PRESET_T0 = {
  STREET: { arbF: 4.8, arbR: 3.9, mech: 0.5178, rebF: 6.3, rebR: 6.7 },
  TRACK: { arbF: 7.6, arbR: 7.3, mech: 0.4889, rebF: 7.2, rebR: 6.6 },
  RALLY: { arbF: 14.1, arbR: 10.6, mech: 0.4755, rebF: 5.8, rebR: 5.9 },
  DRIFT: { arbF: 10.2, arbR: 13.5, mech: 0.5624, rebF: 6.9, rebR: 6.8 },
  RACE: { arbF: 20.4, arbR: 19.6, mech: 0.4558, rebF: 13.3, rebR: 10.2 },
  OFFROAD: { arbF: 12.7, arbR: 8.8, mech: 0.4398, rebF: 2.6, rebR: 2.3 },
  DRAG: { arbF: 18, arbR: 17.3, mech: 0.4534, rebF: 5.2, rebR: 5.1 },
};
t('presets hold their tune: bars within a click, Mech Balance to 0.01, rebound exact', () => {
  const bad = [];
  for (const p of Object.values(M.PRESET_SAVES)) {
    const w = PRESET_T0[p.name];
    ok(w, `no recorded tune for ${p.name}`);
    const fe = { ...p.fe, gameMode: 'horizon' }, bt = p.dr?.buildType;
    const tn = M.solveTune(M.DEF_CH, M.resolveFeEffective(M.DEF_CH, fe, bt), 'horizon', bt).tune;
    const d = [];
    for (const k of ['arbF', 'arbR']) if (Math.abs(tn[k] - w[k]) > 0.1 + 1e-9) d.push(`${k} ${w[k]}→${tn[k]}`);
    if (Math.abs(tn.mechBalance - w.mech) > 0.01) d.push(`mech ${w.mech}→${tn.mechBalance.toFixed(4)}`);
    for (const k of ['rebF', 'rebR']) if (tn[k] !== w[k]) d.push(`${k} ${w[k]}→${tn[k]}`);
    if (d.length) bad.push(`${p.name} (arbBias ${p.fe.arbBias}): ${d.join(' ')}`);
  }
  ok(!bad.length, bad.join('; '));
});

console.log('\nARB Bias from a centre already on a bar stop (final review, Important 1)');

// NEUTRAL CANCEL + AUTO at a high Rear Multiplier: the cancelling split is past the front bar's
// ceiling, so the bias-0 print pins it and the rear on its floor. The step is measured from that
// print: toward OVERSTEER (+) neither stop blocks, so the balance must move, by the step or as far as
// the bars go, and a warning never asks for less than the centre already gives.
t('pinned centre: + steps from the printed bias-0 balance, never backwards', () => {
  const bad = [];
  for (const gm of ['horizon', 'motorsport']) for (const mult of [1.5, 1.6, 1.7, 1.8]) {
    const fe = { arbMode: 'auto', arbBalMode: 'neutral', arbNeutralEqual: false, rearHzMode: 'multiplier', rearHzMult: mult };
    const m0 = arbSolve({}, { ...fe, arbBias: 0 }, gm).mechBalance;
    for (const b of [2, 6, 10, 20]) {
      const tb = arbSolve({}, { ...fe, arbBias: b }, gm), d = tb.mechBalance - m0;
      if (tb.arbBiasWant != null && tb.arbBiasWant < m0 - 1e-9) bad.push(`${gm} ×${mult} b=${b}: want ${tb.arbBiasWant.toFixed(4)} below centre ${m0.toFixed(4)}`);
      if (!(Math.abs(d - b * GAIN) <= 0.006 || (tb.arbBiasClamped && d > 0)))
        bad.push(`${gm} ×${mult} b=${b}: Δ ${d.toFixed(4)}, clamped ${tb.arbBiasClamped}, bars ${tb.arbF}/${tb.arbR}`);
    }
  }
  ok(!bad.length, `${bad.length}: ${bad.slice(0, 6).join('; ')}`);
});

console.log('\nARB Bias under Ride Balance MECH (final review, Important 2)');

// The rear springs solve the Balance Target, so the balance is the target's whatever the bars do: ARB
// Bias still moves the bar split, but there is no step to promise, and no warning that it fell short.
t('Ride Balance MECH: ARB Bias asks no step and never warns, in every game', () => {
  const bad = [];
  for (const gm of ['horizon', 'motorsport', 'beamng']) for (const [mk, mo] of Object.entries(MODES)) for (const b of [-10, 10, 20]) {
    const tb = arbSolve({}, { ...mo, arbMode: 'auto', rearHzMode: 'mech', arbBalTargetMode: 'abs', arbBalAbs: 0.52, arbBias: b }, gm);
    if (tb.arbBiasClamped || tb.arbBiasWant != null) bad.push(`${gm} ${mk} b=${b}: want ${tb.arbBiasWant}, clamped ${tb.arbBiasClamped}`);
  }
  ok(!bad.length, `${bad.length}: ${bad.slice(0, 6).join('; ')}`);
});

console.log('\nDamping Bias crit flag only when the bias is held (final review, Important 3)');

// SYNC, RIDE REF REAR, ×1.6: at bias 0 the front is held at 100% by the Hz mismatch. A FRONT-softening
// bias (stored −) brings it off 100%, so nothing is held and the warning ("move it back toward centre")
// would send the front back to the stop. Flag only an axle the bias itself pushes into 100%.
t('crit not flagged when the bias moves an axle off critical damping', () => {
  const bad = [];
  for (const [zeta, mult] of [[70, 1.6], [80, 1.4]]) for (const b of [-5, -25, -50]) {
    const tn = solve({ gameMode: 'horizon', dampBalMode: 'sync', rideRef: 'rear', reboundZeta: zeta, rearHzMode: 'multiplier', rearHzMult: mult, dampingBias: b });
    if (tn.tune.dampClamp?.reb === 'crit') bad.push(`ζ${zeta} ×${mult} stored ${b}: crit flagged`);
  }
  ok(!bad.length, bad.join('; '));
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
