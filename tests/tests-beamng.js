// SUSP.OS — physical-unit (BeamNG) game mode tests
// Run with: node tests/tests-beamng.js
// No dependencies required.
//
// THIS FILE READS index.html and drives the real physics. tests.js mostly tests a hand-kept
// mirror instead — cross-checked against index.html function by function, but that proves the
// mirror matches, not how computeTune composes them. The BeamNG mode is defined entirely by what it *doesn't*
// do to the solver's output, which a mirror cannot express — a mirror of "return the value
// unchanged" asserts nothing. So this suite lifts the real physics layer out of index.html
// and drives it directly.
//
// What it guards:
//   1. beamng emits exactly the pre-conversion physics (no calibration constant involved).
//   2. horizon/motorsport output is still recoverable from beamng output by applying only
//      the documented conversions — i.e. the branch diverges only where intended.
//   3. Physical mode is free of FORZA's quantisation — no click grid, no 1..lim floor or
//      ceiling. It has its own: BeamNG's sliders snap (500 N/m spring, 1000 N/m anti-roll,
//      100 N/m/s damper), and since the app is a starting-point calculator whose numbers get
//      typed into that menu, the solve reports the physics of the snapped value. What this
//      suite pins is that the two quantisations stay separate and that mr stays out of both.
//   4. CO-SOLVE's ARB_UTIL_REF substitution is neutral (the denominator cancels).
//
// If the slice() markers below stop matching, index.html has been reorganised — fix the
// markers rather than deleting the test.

const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const slice = (a, b) => {
  const i = src.indexOf(a), j = src.indexOf(b);
  if (i < 0 || j < 0 || j <= i) throw new Error(`index.html slice failed: "${a}" .. "${b}"`);
  return src.slice(i, j);
};

// Order matters: the DEF_* literals execute at eval time and the enum block reads them.
const M = new Function(
  slice('// ── colour meanings ──', 'const KG_TO_LB=') + '\n' + // C_*, CAT_RAMP: read by the slices below
  slice('const DEF_CH=', 'const BRAKE_BIAS_SCALE=') + '\n' +
  slice('const GAME_MODE_ENC=', 'const CODEC_FIELDS=') + '\n' +
  slice('const KG_TO_LB=', 'const arbRowMeta=') + '\n' +
  slice('const computeCheck=', '// NOTE: arrays fall through') +
  '\nreturn{computeCheck,checkToWheel,checkArbRs,dampMr,jbAdj,jbMenu,jbActual,jbIsId,JB_KEYS,JB_KINDS,' +
  'JB_SCALE_MAX,JB_OFS_MAX,ARB_MAN_LIN_MAX,ARB_MR_TYPICAL,roundTo,computeTune,feelToPhysics,DEF_CH,DEF_FE,GAME_LIMITS,ARB_RS_SCALE,' +
  'DAMPING_CALIBRATION,LB_IN_TO_NM,NMM_PER_LBIN,KGFMM_PER_LBIN,springUnit,cornerMasses,isPhysical,' +
  'springOut,dampOut,arbOut,warnOver,mrDiv,PHYS_SNAP,arbScaleOf,solveArbScale,solveTune,' +
  'displayRsBalance,displayNatOffsetOf,ARB_SCALE_MAX,tireCorrOf,arbScaleStale,limitsOf,' +
  'natGeomOf,natRsOf,natDisplayOf,natDisplayModelOf,measuredNatBalOf,natBalRefOf,natBalStale,NAT_BAL_STALE_TOL,resolveFeEffective,' +
  'arbClickRsOf,arbScaleSplit,fmtArbScale,arbProbesOf,arbProbeBalOf,arbReadReachable,fitArbScales,arbPartialScaleOf,minLogScale,ARB_FIT_MISFIT,ARB_READ_HALF_STEP,ARB_SCALE_MIN,' +
  'TYRE_HZ,TYRE_HZ_MIN,TYRE_HZ_MAX,TYRE_HZ_STALE_TOL,tyreFitOf,tyreHzOf,tyreSplitBalOf,displayRsBalanceAt,arbTyreStale,' +
  'MEASURE_BAR_CLICKS,natAnchorRsOf,fitArbScalesStable,withArbScale,splitBandOf,tyreSplitSdOf,fitTyreHz,tyreSplitsOf,TYRE_HZ_PRIOR_SD,TYRE_BAND_Z};'
)();

let pass = 0, fail = 0;
const t = (name, fn) => {
  try { fn(); pass++; console.log(`  ✓  ${name}`); }
  catch (e) { fail++; console.log(`  ✗  ${name}\n       ${e.message}`); }
};
const near = (got, want, tol, what) => {
  if (Math.abs(got - want) > tol * Math.max(1, Math.abs(want)))
    throw new Error(`${what}: got ${got}, expected ${want}`);
};
const solve = (chOver, feOver, mode) => {
  const ch = { ...M.DEF_CH, ...chOver }, fe = { ...M.DEF_FE, ...feOver };
  return { ch, fe, tune: M.computeTune(ch, M.feelToPhysics(ch, fe), mode) };
};

const CHS = [
  ['default', {}],
  ['light RWD', { weight: 2400, frontBias: 45, layout: 'RWD', trackF: 1.45, trackR: 1.48 }],
  ['heavy FWD', { weight: 4200, frontBias: 60, layout: 'FWD', trackF: 1.62, trackR: 1.58 }],
];

console.log('\n── mode plumbing ──');
t('beamng is a registered game mode with no ceiling', () => {
  const g = M.GAME_LIMITS.beamng;
  if (!g) throw new Error('GAME_LIMITS.beamng missing');
  if (g.arb !== null || g.damping !== null) throw new Error('beamng must have null limits');
  if (!M.isPhysical('beamng')) throw new Error('isPhysical(beamng) should be true');
});
t('the Forza modes are not physical', () => {
  if (M.isPhysical('horizon') || M.isPhysical('motorsport'))
    throw new Error('a click-scale mode must not report physical');
});
// A persisted fe.gameMode that names no mode used to blank the app on every reload:
// GAME_LIMITS[bad] is undefined and computeTune dereferences it. limitsOf is the contract
// that stops it; App's repair effect puts the stored value back. See docs/HISTORY.md.
t('limitsOf never returns undefined, and falls back to the default mode', () => {
  const want = M.GAME_LIMITS[M.DEF_FE.gameMode];
  if (!want) throw new Error(`DEF_FE.gameMode (${M.DEF_FE.gameMode}) is not in GAME_LIMITS`);
  for (const bad of ['', 'forza', 'HORIZON', null, undefined, 0, {}]) {
    const got = M.limitsOf(bad);
    if (got !== want)
      throw new Error(`limitsOf(${JSON.stringify(bad)}) gave ${JSON.stringify(got)}, expected the ${M.DEF_FE.gameMode} entry`);
  }
  for (const gm of Object.keys(M.GAME_LIMITS))
    if (M.limitsOf(gm) !== M.GAME_LIMITS[gm]) throw new Error(`limitsOf(${gm}) must pass a real mode straight through`);
});
t('computeTune survives a junk gameMode and matches the default mode', () => {
  const ch = { ...M.DEF_CH }, fe = { ...M.DEF_FE };
  const phys = M.feelToPhysics(ch, fe);
  const good = M.computeTune(ch, phys, M.DEF_FE.gameMode);
  for (const bad of ['', 'forza', undefined]) {
    let out;
    try { out = M.computeTune(ch, phys, bad); }
    catch (e) { throw new Error(`computeTune threw on gameMode ${JSON.stringify(bad)}: ${e.message}`); }
    for (const k of ['springF', 'springR', 'arbF', 'arbR'])
      if (out[k] !== good[k])
        throw new Error(`gameMode ${JSON.stringify(bad)} gave ${k}=${out[k]}, default mode gives ${good[k]}`);
  }
});
t('NMM_PER_LBIN matches Forza "N/mm" (10x true N/mm), KGFMM_PER_LBIN is Forza kgf/mm (also 10x)', () => {
  // Forza's metric spring label is N/mm but its number is N/cm — verified in-game
  // (1903.7 shown vs 190.4 true N/mm). See docs/HISTORY.md before "fixing" this to /1000.
  // Asserted from first principles, not the app's own constants.
  near(M.NMM_PER_LBIN, 10 * 4.4482216152605 / 25.4, 1e-6, 'Forza N/mm per lb/in');
  near(M.KGFMM_PER_LBIN, 10 * 0.45359237 / 25.4, 1e-9, 'kgf/mm per lb/in');
});

console.log('\n── output units (verified against BeamNG\'s own sliders) ──');
t('springs come out in N/m, not N/mm, snapped to the slider grid', () => {
  // The unit BeamNG's Spring Rate slider uses. Confusing the two is a 1000x error.
  const o = M.springOut(400, 'beamng', false);
  if (o.unit !== 'N/m') throw new Error(`unit is "${o.unit}"`);
  // Snapped to BeamNG's 500 N/m step, not the raw conversion: the printed number has to be
  // one the slider can actually hold. Asserted as "the grid point nearest the true value" so
  // this still fails if the conversion itself regresses, not just if the snap is dropped.
  const raw = 400 * M.LB_IN_TO_NM;
  near(o.value, Math.round(raw / M.PHYS_SNAP.spring) * M.PHYS_SNAP.spring, 1e-9, 'N/m value');
  if (o.value % M.PHYS_SNAP.spring !== 0) throw new Error(`${o.value} is off the 500 N/m grid`);
  if (Math.abs(o.value - raw) > M.PHYS_SNAP.spring / 2) throw new Error('snapped to the wrong grid point');
  if (o.value < 10000) throw new Error(`${o.value} looks like N/mm, not N/m`);
});
t('the Forza spring-unit paths are untouched by the physical branch', () => {
  if (M.springOut(400, 'horizon', M.springUnit('lbin')).unit !== 'lb/in') throw new Error('lb/in changed');
  if (M.springOut(400, 'horizon', M.springUnit('nmm')).unit !== 'N/mm') throw new Error('N/mm changed');
  if (M.springOut(400, 'horizon', M.springUnit('kgfmm')).unit !== 'kgf/mm') throw new Error('kgf/mm changed');
  // Absolute, not `400 * M.NMM_PER_LBIN` — comparing the function against the same
  // constant it uses passes under any value and would pin nothing.
  near(M.springOut(400, 'horizon', M.springUnit('nmm')).value, 700.5, 1e-2, 'Forza N/mm value');
  near(M.springOut(400, 'horizon', M.springUnit('kgfmm')).value, 71.43, 1e-2, 'kgf/mm value');
});
t('damping is labelled N/m/s, BeamNG\'s spelling of N·s/m', () => {
  const o = M.dampOut(5000, M.GAME_LIMITS.beamng);
  if (o.unit !== 'N/m/s') throw new Error(`unit is "${o.unit}"`);
  near(o.value, 5000, 1e-12, 'value passes through unscaled at mr=1');
});
t('ARB comes out as a LINEAR N/m rate, not torsional N·m/rad', () => {
  const track = 1.55, rs = 12000;
  const o = M.arbOut(rs, M.GAME_LIMITS.beamng, track);
  if (o.unit !== 'N/m') throw new Error(`unit is "${o.unit}"`);
  // Same treatment as springs: the linear rate, snapped to the 1000 N/m Anti-Roll grid.
  const raw = 2 * rs / (track * track);
  near(o.value, Math.round(raw / M.PHYS_SNAP.arb) * M.PHYS_SNAP.arb, 1e-9, 'k = 2·rs/track²');
  if (Math.abs(o.value - raw) > M.PHYS_SNAP.arb / 2) throw new Error('snapped to the wrong grid point');
});
t('Forza readouts still show a "/ N" denominator', () => {
  if (M.dampOut(7.8, M.GAME_LIMITS.horizon).unit !== '/ 20') throw new Error('damper suffix');
  if (M.arbOut(21.4, M.GAME_LIMITS.motorsport).unit !== '/ 40') throw new Error('ARB suffix');
});

console.log('\n── motion ratio (display-only) ──');
t('mrDiv squares the ratio and defends against nonsense input', () => {
  near(M.mrDiv(1), 1, 1e-12, 'unity'); near(M.mrDiv(0.7), 0.49, 1e-12, 'squared');
  for (const bad of [0, -1, null, undefined, NaN, 'x'])
    if (M.mrDiv(bad) !== 1) throw new Error(`mrDiv(${String(bad)}) = ${M.mrDiv(bad)}`);
});
t('a motion ratio below 1 stiffens the displayed spring and damper rate', () => {
  // Both sides snap, so compare against the snapped expectation rather than the exact quotient.
  const snap = (v, step) => Math.round(v / step) * step;
  const raw = 400 * M.LB_IN_TO_NM;
  near(M.springOut(400, 'beamng', false, 0.7).value, snap(raw / 0.49, M.PHYS_SNAP.spring), 1e-9, 'spring at mr 0.7');
  near(M.dampOut(5000, M.GAME_LIMITS.beamng, 0.5).value, snap(5000 / 0.25, M.PHYS_SNAP.damp), 1e-9, 'damper at mr 0.5');
  // The direction is the actual claim: a lower ratio must raise the printed number.
  if (M.springOut(400, 'beamng', false, 0.7).value <= M.springOut(400, 'beamng', false, 1).value)
    throw new Error('mr 0.7 did not stiffen the displayed spring rate');
});
t('motion ratio never reaches the physics — Hz and balance are wheel-rate quantities', () => {
  const a = solve({}, {}, 'beamng').tune;
  const b = solve({ motionRatioF: 0.6, motionRatioR: 0.55 }, {}, 'beamng').tune;
  for (const k of ['springF', 'springR', 'rebF', 'bumpR', 'arbF', 'arbR', 'fHz', 'rHz',
                   'mechBalance', 'bTot', 'arbShare', 'rollDeg'])
    near(a[k], b[k], 1e-12, `${k} moved when a motion ratio was set`);
});
t('ARB motion ratio never reaches the physics either', () => {
  const a = solve({}, {}, 'beamng').tune;
  const b = solve({ arbMotionRatioF: 0.45, arbMotionRatioR: 0.62 }, {}, 'beamng').tune;
  for (const k of ['springF', 'springR', 'rebF', 'bumpR', 'arbF', 'arbR', 'fHz', 'rHz',
                   'mechBalance', 'bTot', 'arbShare', 'rollDeg'])
    near(a[k], b[k], 1e-12, `${k} moved when an ARB motion ratio was set`);
});
t('ARB motion ratio scales the printed N/m by 1/mr², per axle', () => {
  const lim = M.GAME_LIMITS.beamng, rs = 12000, track = 1.55;
  near(M.arbOut(rs, lim, track, 1).value, M.arbOut(rs, lim, track).value, 1e-12,
       'default must match an omitted ratio');
  const plain = M.arbOut(rs, lim, track, 1).value, scaled = M.arbOut(rs, lim, track, 0.45).value;
  near(scaled / plain, 1 / M.mrDiv(0.45), 0.02, 'scaling is 1/mr² up to the 1000 N/m snap');
});
t('ARB display and MAN-mode entry invert each other exactly', () => {
  // The two conversions live apart (arbOut vs the MAN field / TUNE CHECK import). An
  // asymmetry between them made a spring value round-trip to a different tune once.
  const lim = M.GAME_LIMITS.beamng;
  for (const track of [1.40, 1.55, 1.82])
    for (const mr of [1, 0.45, 0.2, 1.5])
      for (const rs of [4000, 12000, 45000, 120000]) {
        const shown = M.arbOut(rs, lim, track, mr).value;
        const stored = shown * track * track * M.mrDiv(mr) / 2;   // what MAN entry stores
        near(M.arbOut(stored, lim, track, mr).value, shown, 1e-9,
             `round-trip drifted at track ${track}, mr ${mr}, rs ${rs}`);
      }
});
t('motion ratio is inert in the Forza modes', () => {
  const o = M.springOut(400, 'horizon', false, 0.5);
  near(o.value, 400, 1e-12, 'lb/in output ignores mr');
});

console.log('\n── springs ──');
for (const [label, over] of CHS) {
  t(`${label}: spring rate is mode-invariant up to BeamNG's slider grid`, () => {
    // No longer bit-identical across modes: BeamNG snaps the spring to its 500 N/m step and
    // re-derives Hz from the snapped rate, so the tune describes what the slider can hold.
    // Forza has no comparable spring grid and is left exact. The solve underneath is still the
    // same one, which is what this pins — the two may differ by at most half a step.
    const b = solve(over, {}, 'beamng').tune.springF, h = solve(over, {}, 'horizon').tune.springF;
    const halfStepLbIn = (M.PHYS_SNAP.spring / 2) / M.LB_IN_TO_NM;
    if (Math.abs(b - h) > halfStepLbIn + 1e-9)
      throw new Error(`springF ${b} vs ${h} differs by more than half a 500 N/m step`);
    if (Math.abs(Math.round(b * M.LB_IN_TO_NM / M.PHYS_SNAP.spring) * M.PHYS_SNAP.spring - b * M.LB_IN_TO_NM) > 1e-6)
      throw new Error(`beamng springF ${b} lb/in is not on the 500 N/m grid`);
  });
  t(`${label}: N/m output equals the wheel rate exactly`, () => {
    const { ch, tune } = solve(over, {}, 'beamng');
    const m = M.cornerMasses(ch);
    const wr = Math.pow(tune.fHz * 2 * Math.PI, 2) * m.front;   // N/m
    near(M.springOut(tune.springF, 'beamng', false, ch.motionRatioF).value, wr, 1e-9, 'springF in N/m');
  });
}

console.log('\n── dampers ──');
for (const [label, over] of CHS) {
  t(`${label}: beamng damping is the raw coefficient, uncalibrated`, () => {
    const { ch, tune } = solve(over, {}, 'beamng');
    const m = M.cornerMasses(ch);
    const wr = Math.pow(tune.fHz * 2 * Math.PI, 2) * m.front;
    const cc = 2 * Math.sqrt(wr * m.front);                     // N.s/m
    near(tune.rebF, cc * (tune.zetaF / 100), 1e-9, 'rebF');
  });
  t(`${label}: horizon damping == beamng damping x DAMPING_CALIBRATION`, () => {
    const b = solve(over, {}, 'beamng').tune, h = solve(over, {}, 'horizon').tune;
    near(h.rebF, Math.round(b.rebF * M.DAMPING_CALIBRATION * 10) / 10, 1e-9, 'rebF');
    near(h.bumpR, Math.round(b.bumpR * M.DAMPING_CALIBRATION * 10) / 10, 1e-9, 'bumpR');
  });
  t(`${label}: damping lands inside BeamNG's documented 500-20000 N/m/s band`, () => {
    const b = solve(over, {}, 'beamng').tune;
    for (const k of ['rebF', 'rebR', 'bumpF', 'bumpR'])
      if (!(b[k] > 200 && b[k] < 30000)) throw new Error(`${k} = ${b[k].toFixed(1)} N.s/m`);
  });
}

t('an extreme setup that pins horizon is left unclamped in beamng', () => {
  const over = { weight: 5200, trackF: 1.7, trackR: 1.7 };
  const fe = { rearHzMode: 'independent', rearHzInd: 3.4, reboundZeta: 110 };
  if (!solve(over, fe, 'horizon').tune.dampingClamped)
    throw new Error('fixture no longer pins horizon — pick a harsher one');
  if (solve(over, fe, 'beamng').tune.dampingClamped)
    throw new Error('beamng reported dampingClamped despite having no ceiling');
});

t("physical damping snaps to BeamNG's grid, not to Forza's 0.1 clicks", () => {
  const b = solve({}, {}, 'beamng').tune;
  // The claim this test has always made is that Forza's click quantisation does not leak into
  // the physical modes. That still holds — but "full precision" no longer does, because these
  // modes now snap to BeamNG's own 100 N/m/s damper step and report the zeta that value gives.
  for (const k of ['rebF', 'rebR', 'bumpF', 'bumpR'])
    if (b[k] % M.PHYS_SNAP.damp !== 0) throw new Error(`${k} = ${b[k]} is off the 100 N/m/s grid`);
  // A value on the 100 grid is trivially also on a 0.1 grid, so the old check cannot tell the
  // two apart. What actually distinguishes them: Forza's clicks are bounded by lim.damping and
  // these are not, and a click value would be orders of magnitude smaller.
  if (b.rebF < 100) throw new Error(`rebF ${b.rebF} looks like a click value, not N/m/s`);
});

console.log('\n── anti-roll bars ──');
for (const [label, over] of CHS) {
  t(`${label}: beamng ARB output IS the roll stiffness`, () => {
    const b = solve(over, {}, 'beamng').tune;
    near(b.rsAbF, b.arbF, 1e-12, 'rsAbF vs arbF');
    near(b.rsAbR, b.arbR, 1e-12, 'rsAbR vs arbR');
  });
  t(`${label}: horizon clicks == beamng N.m/rad / (ARB_RS_SCALE x track^2)`, () => {
    const { ch } = solve(over, {}, 'beamng');
    const b = solve(over, {}, 'beamng').tune, h = solve(over, {}, 'horizon').tune;
    // Both modes quantise, on different grids — Forza to 0.1 clicks, BeamNG to 1000 N/m of
    // linear anti-roll rate — so this can no longer be an exact identity. It pins the thing
    // that matters: the same roll-stiffness budget underneath, agreeing once both snaps are
    // allowed for. One Forza click is ARB_RS_SCALE*track^2 of roll stiffness, so half a
    // BeamNG step is half of (1000*track^2/2) expressed in clicks.
    const tol = (t2) => (M.PHYS_SNAP.arb * t2 / 2) / 2 / (M.ARB_RS_SCALE * t2) + 0.05 + 1e-9;
    const cF = b.arbF / (M.ARB_RS_SCALE * ch.trackF * ch.trackF);
    const cR = b.arbR / (M.ARB_RS_SCALE * ch.trackR * ch.trackR);
    if (Math.abs(h.arbF - cF) > tol(ch.trackF * ch.trackF)) throw new Error(`arbF ${h.arbF} vs ${cF}`);
    if (Math.abs(h.arbR - cR) > tol(ch.trackR * ch.trackR)) throw new Error(`arbR ${h.arbR} vs ${cR}`);
  });
}

t('MAN ARB values are taken verbatim in physical mode', () => {
  const b = solve({}, { arbMode: 'man', arbManF: 14000, arbManR: 9000 }, 'beamng').tune;
  near(b.arbF, 14000, 1e-12, 'arbF'); near(b.arbR, 9000, 1e-12, 'arbR');
});

t('NEUTRAL never reports "ARB maxed" without a ceiling', () => {
  for (const [, over] of CHS)
    if (solve(over, { arbBalMode: 'neutral', arbBias: 45 }, 'beamng').tune.neutralClamped)
      throw new Error('neutralClamped fired in a mode with no maximum');
});

t('an ARB row with no bars reads "— ARB", not NaN% (the old TRACK preset in BeamNG)', () => {
  const arbRowMeta = new Function(slice('const arbRowMeta=', 'const diffCtx=') + '\nreturn arbRowMeta;')();
  // The old TRACK preset's feel (LEGACY_PRESET_SAVES_V9): springs alone already beat ROLL 1.5°, so both bars floor at 0.
  const x = solve({}, { rideStiffness: 2.50, rearHzMode: 'multiplier', rearHzMult: 1.05,
    arbMode: 'roll', arbTargetRollMan: 1.5 }, 'beamng').tune;
  if (x.arbF !== 0 || x.arbR !== 0) throw new Error(`fixture no longer zeroes both bars (${x.arbF}/${x.arbR})`);
  for (const [rsAb, rsSp] of [[x.rsAbF, x.rsSpF], [x.rsAbR, x.rsSpR]]) {
    const m = arbRowMeta(rsAb, rsSp, x.rsAbF + x.rsAbR);
    if (m.join(' ') !== '0% roll — ARB') throw new Error(`got "${m.join(' ')}"`);
  }
  const live = arbRowMeta(3, 7, 5);
  if (live.join(' ') !== '30% roll 60% ARB') throw new Error(`with bars: got "${live.join(' ')}"`);
});

t('roll angle stays physical across chassis', () => {
  for (const [label, over] of CHS) {
    const d = solve(over, {}, 'beamng').tune.rollDeg;
    if (!(d > 0 && d < 15)) throw new Error(`${label}: rollDeg ${d}`);
  }
});

console.log('\n── CO-SOLVE ──');
t('ARB_UTIL_REF substitution is neutral across a target sweep', () => {
  // lim.arb divides BOTH sides of the spUtil/abUtil comparison, so it cancels. Any
  // divergence here means the saturation clamp is biting differently between modes.
  const bad = [];
  for (let x = 40; x <= 80; x += 2) {
    const fe = { arbBalMode: 'coSolve', arbBalTarget: x / 100, springShareAuto: true };
    const h = solve({}, fe, 'horizon').tune.coSolveAutoS;
    const b = solve({}, fe, 'beamng').tune.coSolveAutoS;
    if (h !== b) bad.push(`${x / 100}: horizon ${h} vs beamng ${b}`);
  }
  if (bad.length) throw new Error(bad.join('; '));
});
t('CO-SOLVE still converges in physical mode (not pinned across the range)', () => {
  const seen = new Set();
  for (let x = 54; x <= 80; x += 2)
    seen.add(solve({}, { arbBalMode: 'coSolve', arbBalTarget: x / 100, springShareAuto: true }, 'beamng').tune.coSolveAutoS);
  if (seen.size < 5) throw new Error(`only ${seen.size} distinct S values — search looks stuck`);
});

console.log('\n── Forza regression guard ──');
t('every Forza mode/ARB-mode combination still solves identically to its own math', () => {
  // Not a stored snapshot: each Forza value is re-derived from the beamng value through the
  // documented conversion, so this stays meaningful if the underlying physics legitimately
  // changes. It only fails if the beamng branch leaks into the Forza path.
  const FES = [
    {}, { arbBalMode: 'neutral', arbBias: 20 }, { arbBalMode: 'mech', arbBalTarget: 0.58 },
    { arbMode: 'roll', arbTargetRollMan: 1.2 }, { arbMode: 'share', arbShareMan: 28 },
  ];
  for (const mode of ['horizon', 'motorsport']) {
    const lim = M.GAME_LIMITS[mode];
    for (const [label, over] of CHS)
      for (const fe of FES) {
        const r = solve(over, fe, mode).tune;
        for (const k of ['rebF', 'rebR', 'bumpF', 'bumpR'])
          if (r[k] < 1 || r[k] > lim.damping)
            throw new Error(`${mode}/${label}: ${k}=${r[k]} outside 1..${lim.damping}`);
        for (const k of ['arbF', 'arbR'])
          if (r[k] < 1 || r[k] > lim.arb)
            throw new Error(`${mode}/${label}: ${k}=${r[k]} outside 1..${lim.arb}`);
      }
  }
});

console.log('\n── MEASURE NAT BAL ──');
t('a measured natural balance is not double-counted with the tyre-width correction', () => {
  // Ultima Evo, 245/335 tyres, Forza reads 0.65 at equal Hz and 1/1 bars. The measured value is
  // taken off Forza's display, which already contains the tyre-width effect, so the app must read
  // back exactly that value at the same setup — it used to show 0.674 (tireCorr added twice).
  const ch = { weight: 2102, frontBias: 38, trackF: 1.605, trackR: 1.515, cgHeight: 0.425,
    tyreF: '245/30/18', tyreR: '335/25/18', useMeasuredNatBal: true, measuredNatBal: 0.65 };
  const fe = { rideStiffness: 2.5, rearHzMode: 'multiplier', rearHzMult: 1.0, rideRef: 'shared',
    arbMode: 'man', arbManF: 1, arbManR: 1 };
  for (const mode of ['horizon', 'motorsport'])
    near(solve(ch, fe, mode).tune.mechBalance, 0.65, 0.003, `${mode} anchor`);
  // Square tyres: no tyre term, so the same measurement must also read back unchanged.
  near(solve({ ...ch, tyreF: '355/20/18', tyreR: '355/25/18' }, fe, 'horizon').tune.mechBalance,
    0.65, 0.003, 'square-tyre anchor');
});

console.log('\n── MEASURE ARB ──');
const ARB_CAL = { weight: 2950, frontBias: 65, trackF: 1.553, trackR: 1.561, tyreF: '235/35R19',
  tyreR: '235/35R19', useMeasuredNatBal: true, measuredNatBal: 0.38 };
const ARB_CAL_FE = { rideStiffness: 2.5, rearHzMode: 'multiplier', rearHzMult: 1.0, rideRef: 'shared', arbMode: 'man' };
t('a measured scale is flagged stale when MEAS. NAT BAL or its Hz changes, never when unknown', () => {
  const ok = { ...ARB_CAL, measuredNatBalHz: 2.5, useMeasuredArbClick: true, measuredArbClick: 600, measuredArbNat: 0.38, measuredArbNatHz: 2.5 };
  if (M.arbScaleStale(ok)) throw new Error('fresh flagged');
  if (!M.arbScaleStale({ ...ok, measuredNatBal: 0.40 })) throw new Error('NAT change missed');
  if (!M.arbScaleStale({ ...ok, measuredNatBalHz: 3.0 })) throw new Error('Hz change missed');
  if (!M.arbScaleStale({ ...ok, useMeasuredNatBal: false })) throw new Error('cleared NAT missed');
  if (M.arbScaleStale({ ...ok, measuredNatBalHz: null })) throw new Error('null Hz is 2.5');
  if (M.arbScaleStale({ ...ok, measuredArbNat: null })) throw new Error('older scale flagged');
  if (M.arbScaleStale({ ...ok, useMeasuredArbClick: false, measuredNatBal: 0.40 })) throw new Error('default scale flagged');
});
t('no measured scale falls back to ARB_RS_SCALE; a measured one is used and clamped', () => {
  if (M.arbScaleOf(M.DEF_CH) !== M.ARB_RS_SCALE) throw new Error('default scale');
  if (M.arbScaleOf({ useMeasuredArbClick: true, measuredArbClick: 600 }) !== 600) throw new Error('measured');
  if (M.arbScaleOf({ useMeasuredArbClick: false, measuredArbClick: 600 }) !== M.ARB_RS_SCALE) throw new Error('flag off');
  if (M.arbScaleOf({ useMeasuredArbClick: true, measuredArbClick: 50000 }) !== M.ARB_SCALE_MAX) throw new Error('clamp');
  // The retired pre-tyre-model fields must not be read as the new scale (they'd halve the bars).
  if (M.arbScaleOf({ useMeasuredArbScale: true, measuredArbScale: 305 }) !== M.ARB_RS_SCALE) throw new Error('retired field read');
});
t('solveArbScale recovers the scale the model used, from either bar direction', () => {
  // Round trip through computeTune: solve the balance a known scale produces, then ask the
  // solver which scale gives that balance. Catches a wrong formula or a missed offset term.
  for (const scale of [300, 540, 900])
    for (const [f, r] of [[1, 46], [46, 1], [14, 51]]) {
      const ch = { ...ARB_CAL, useMeasuredArbClick: true, measuredArbClick: scale };
      const bal = solve(ch, { ...ARB_CAL_FE, arbManF: f, arbManR: r }, 'horizon').tune.mechBalance;
      near(M.solveArbScale(ch, 2.5, f, r, bal), scale, 1e-6, `scale ${scale} bars ${f}/${r}`);
    }
});
t('solveArbScale matches the in-game Scirocco R readings (all-row fit ~626)', () => {
  // Two readings carry Forza's 2dp rounding, so they land within several percent of the fit.
  const a = M.solveArbScale(ARB_CAL, 2.5, 14, 51, 0.47), b = M.solveArbScale(ARB_CAL, 2.5, 62, 3, 0.31);
  near((a + b) / 2, 670, 0.03, 'averaged rear/front-biased scale');
});
t('solveArbScale rejects a reading on the wrong side of natural', () => {
  // Rear bars can only move balance rearward; a reading below natural has no solution.
  if (M.solveArbScale(ARB_CAL, 2.5, 1, 46, 0.30) !== null) throw new Error('expected null');
});
t('a measured scale changes AUTO clicks inversely and leaves roll stiffness alone', () => {
  // Offset −30: at 2.5 Hz AUTO at its default sits near the natural roll, where the bars have no
  // budget and both rest on the 1-click floor, which no scale moves.
  const fe = { rideStiffness: 2.5, arbAutoOffset: -30 };
  const r1 = solve(ARB_CAL, fe, 'horizon').tune;
  const r2 = solve({ ...ARB_CAL, useMeasuredArbClick: true, measuredArbClick: 2 * M.ARB_RS_SCALE }, fe, 'horizon').tune;
  near(r2.arbR, r1.arbR / 2, 0.05, 'rear clicks halve');
  near(r2.rsAbR, r1.rsAbR, 0.02, 'rear roll stiffness');
});

console.log('\n── per-axle ARB scale (four readings) ──');
// The four-reading fit on a chassis whose step 1 matches the model exactly, so what is left is
// the fit itself. Readings are generated from a known front/rear pair and offset within Forza's
// rounding the way a real 2dp readout would be.
const FIT_HZ = 2.2;
const fitCh = over => {
  const base = { ...M.DEF_CH, ...over };
  const nat = M.arbProbeBalOf({ ...base, useMeasuredNatBal: false }, FIT_HZ, 0, 0)(540, 540);
  return { ...base, useMeasuredNatBal: true, measuredNatBal: nat, measuredNatBalHz: FIT_HZ };
};
const readsFor = (ch, probes, sF, sR, offs = [0, 0, 0, 0]) =>
  probes.map(([f, r], i) => M.arbProbeBalOf(ch, FIT_HZ, f, r)(sF, sR) + offs[i]);
const P65 = M.arbProbesOf(65);
// Worst-case rounding patterns: the corners of the ±half-step box, plus none.
const OFFS = [[0, 0, 0, 0], [1, -1, 1, -1], [-1, 1, -1, 1], [1, 1, -1, -1], [-1, -1, 1, 1]]
  .map(o => o.map(x => x * 0.0049));
t('arbScaleOf: rear falls back to the front, is clamped, and the flag off ignores both', () => {
  const on = { useMeasuredArbClick: true, measuredArbClick: 600 };
  if (M.arbScaleOf(on, 'R') !== 600) throw new Error('rear fallback');
  if (M.arbScaleOf({ ...on, measuredArbClickR: 480 }, 'R') !== 480) throw new Error('rear own');
  if (M.arbScaleOf({ ...on, measuredArbClickR: 480 }, 'F') !== 600) throw new Error('front untouched');
  if (M.arbScaleOf({ ...on, measuredArbClickR: 1 }, 'R') !== M.ARB_SCALE_MIN) throw new Error('rear clamp');
  if (M.arbScaleOf({ measuredArbClick: 600, measuredArbClickR: 480 }, 'R') !== M.ARB_RS_SCALE) throw new Error('flag off');
  // A rear with no front is a split of nothing.
  if (M.arbScaleOf({ useMeasuredArbClick: true, measuredArbClickR: 480 }, 'R') !== M.ARB_RS_SCALE) throw new Error('rear alone');
  if (M.arbScaleSplit(on) || !M.arbScaleSplit({ ...on, measuredArbClickR: 480 })) throw new Error('split flag');
  if (M.fmtArbScale({ ...on, measuredArbClickR: 480 }) !== '600 / 480' || M.fmtArbScale(on) !== '600') throw new Error('format');
});
t('arbClickRsOf is each axle\'s scale times its own track squared', () => {
  const ch = { ...M.DEF_CH, trackF: 1.6, trackR: 1.5, useMeasuredArbClick: true, measuredArbClick: 600, measuredArbClickR: 500 };
  near(M.arbClickRsOf(ch, 'F'), 600 * 1.6 * 1.6, 1e-12, 'front');
  near(M.arbClickRsOf(ch, 'R'), 500 * 1.5 * 1.5, 1e-12, 'rear');
});
t('the probe set is 1/H, H/H, H/1, half/half — one bar moving per step until the last', () => {
  const p = JSON.stringify(M.arbProbesOf(65)), q = JSON.stringify(M.arbProbesOf(40));
  if (p !== '[[1,65],[65,65],[65,1],[33,33]]') throw new Error('horizon ' + p);
  if (q !== '[[1,40],[40,40],[40,1],[20,20]]') throw new Error('motorsport ' + q);
});
t('arbPartialScaleOf recovers one scale from any subset of the readings, and skips the unusable', () => {
  const ch = fitCh({});
  for (const s of [380, 540, 820]) {
    const reads = readsFor(ch, P65, s, s);
    for (const keep of [[0], [1], [2], [3], [0, 2], [1, 3]]) {
      const part = reads.map((v, i) => keep.includes(i) ? v : null);
      near(M.arbPartialScaleOf(ch, FIT_HZ, P65, part), s, s * 0.01, `${s} from ${keep}`);
    }
  }
  if (M.arbPartialScaleOf(ch, FIT_HZ, P65, [null, null, null, null]) !== null) throw new Error('nothing typed');
  if (M.arbPartialScaleOf(ch, FIT_HZ, P65, [0.05, null, null, null]) !== null) throw new Error('unreachable reading used');
});
t('fitArbScales recovers a known front/rear pair from exact readings', () => {
  for (const over of [{}, { frontBias: 62 }, { trackF: 1.52, trackR: 1.60 }])
    for (const [sF, sR] of [[700, 540], [540, 380], [880, 550]]) {
      const ch = fitCh(over), fit = M.fitArbScales(ch, FIT_HZ, P65, readsFor(ch, P65, sF, sR));
      if (!fit || !fit.split) throw new Error(`${JSON.stringify(over)} ${sF}/${sR}: expected a split`);
      near(fit.sF, sF, 0.01, 'front'); near(fit.sR, sR, 0.01, 'rear');
    }
});
t('readings one scale explains within rounding fall back to that one scale', () => {
  // The whole point of the fallback: on a car whose axles match, a split fits only the rounding.
  for (const over of [{}, { frontBias: 62 }, { trackF: 1.52, trackR: 1.60 }])
    for (const offs of OFFS) {
      const ch = fitCh(over), fit = M.fitArbScales(ch, FIT_HZ, P65, readsFor(ch, P65, 540, 540, offs));
      if (!fit || fit.split) throw new Error(`${JSON.stringify(over)} ${offs}: expected one scale`);
      if (fit.sF !== fit.sR) throw new Error('single fit must use one value');
      near(fit.sF, 540, 0.08, 'single scale');
      if (fit.res.some(e => Math.abs(e) > M.ARB_READ_HALF_STEP + 1e-9)) throw new Error('residual past half a step');
    }
});
t('a real front/rear difference splits through rounding, and predicts balance better than one scale', () => {
  for (const ratio of [1.3, 1.6])
    for (const offs of OFFS) {
      const ch = fitCh({ frontBias: 62 }), sF = 540 * ratio, sR = 540;
      const fit = M.fitArbScales(ch, FIT_HZ, P65, readsFor(ch, P65, sF, sR, offs));
      if (!fit || !fit.split || fit.misfit) throw new Error(`ratio ${ratio}: expected a clean split`);
      // Judge it where it matters — the balance an ordinary tune shows — not the scale itself.
      const at = (f, r, a, b) => M.arbProbeBalOf(ch, FIT_HZ, f, r)(a, b);
      for (const [f, r] of [[20, 20], [30, 10], [10, 30]]) {
        const err = Math.abs(at(f, r, fit.sF, fit.sR) - at(f, r, sF, sR));
        if (err > 0.008) throw new Error(`ratio ${ratio} bars ${f}/${r}: off by ${err.toFixed(4)}`);
      }
    }
});
t('one mistyped reading is flagged as a misfit, and a reading nothing can produce returns null', () => {
  const ch = fitCh({}), reads = readsFor(ch, P65, 540, 540);
  const bad = M.fitArbScales(ch, FIT_HZ, P65, [reads[0], reads[1], reads[2] + 0.05, reads[3]]);
  if (!bad || !bad.misfit) throw new Error('expected a misfit');
  const worst = bad.res.reduce((w, e, i) => Math.abs(e) > Math.abs(bad.res[w]) ? i : w, 0);
  if (Math.abs(bad.res[worst]) <= M.ARB_FIT_MISFIT) throw new Error('worst residual under the misfit bound');
  // Rear bar at the ceiling can only move balance rearward of natural.
  if (M.arbReadReachable(ch, FIT_HZ, 1, 65, ch.measuredNatBal - 0.05)) throw new Error('unreachable read accepted');
  if (M.fitArbScales(ch, FIT_HZ, P65, [ch.measuredNatBal - 0.05, reads[1], reads[2], reads[3]]) !== null) throw new Error('expected null');
  if (M.fitArbScales(ch, FIT_HZ, P65, [reads[0], null, reads[2], reads[3]]) !== null) throw new Error('unset reading must be null');
});
t('a split scale reaches computeTune: MAN bars show the balance the fit predicts', () => {
  // Round trip through the real solve: the same bars on the same springs must display what the
  // fitted pair says, or a call site is still on one scale.
  const ch = { ...fitCh({ frontBias: 62 }), measuredNatBalHz: 2.5, useMeasuredArbClick: true, measuredArbClick: 700, measuredArbClickR: 520 };
  const one = { ...ch, measuredArbClickR: null };
  const fe = { ...ARB_CAL_FE, arbManF: 30, arbManR: 20 };
  const split = solve(ch, fe, 'horizon').tune, single = solve(one, fe, 'horizon').tune;
  near(split.rsAbF, 30 * 700 * ch.trackF * ch.trackF, 1e-6, 'front bar stiffness');
  near(split.rsAbR, 20 * 520 * ch.trackR * ch.trackR, 1e-6, 'rear bar stiffness');
  if (!(split.mechBalance < single.mechBalance)) throw new Error('a softer rear scale must move balance forward');
});

console.log('\n── tyre-series display ──');
// MX-5 Cup far-offset sweep: springs split front/rear, ARB 1/1, readings off Forza's display.
const MX5 = { weight: 2374, frontBias: 50, trackF: 1.495, trackR: 1.505, cgHeight: 0.429,
  tyreF: '215/40R17', tyreR: '215/40R17', useMeasuredNatBal: true, measuredNatBal: 0.52 };
const MX5_ROWS = [ // lb/in front, rear, Forza's reading
  [379, 379, .52], [342, 418, .56], [306, 460, .59], [272, 505, .63], [418, 342, .49], [460, 307, .46],
  [504, 272, .42], [532, 990, .62], [989, 533, .44], [465, 1087, .65], [1085, 466, .40], [341, 799, .66], [797, 342, .39]];
const displayFor = (ch, kF, kR) => {
  const rs = (k, tr) => k * M.LB_IN_TO_NM * tr * tr / 2 + M.ARB_RS_SCALE * tr * tr; // springs + a 1-click bar
  return M.displayRsBalance(ch, rs(kF, ch.trackF), rs(kR, ch.trackR)) + M.displayNatOffsetOf(ch);
};
t('the tyre-series display reproduces the MX-5 spring sweep within Forza\'s rounding', () => {
  // Without the tyre term these rows miss by up to 0.075 (rms 0.05). With it, rms is ~0.007: the
  // model is anchored on the 2dp 0.52 reading, whose true value the full fit put at 0.524, so every
  // row carries ~0.005 of that rounding on top of its own.
  const ch = { ...M.DEF_CH, ...MX5 };
  let ss = 0;
  for (const [kF, kR, g] of MX5_ROWS) {
    const d = displayFor(ch, kF, kR) - g; ss += d * d;
    if (Math.abs(d) > 0.015) throw new Error(`${kF}/${kR}: off by ${d.toFixed(3)}`);
  }
  const rms = Math.sqrt(ss / MX5_ROWS.length);
  if (rms > 0.009) throw new Error(`rms ${rms.toFixed(4)}`);
});
// Scirocco R (65% front) and Ultima Evo (38% front, 245/335 tyres) sweeps, springs split at 2.5 and
// 3.5 Hz. The uneven cars are what pin how tyre stiffness scales with load: sqrt(load) fits both;
// stiffness proportional to load misses the Scirocco's rows by ~0.01 more.
const SWEEPS = [
  [{ weight: 2950, frontBias: 65, trackF: 1.553, trackR: 1.561, tyreF: '235/35R19', tyreR: '235/35R19',
     useMeasuredNatBal: true, measuredNatBal: 0.38, measuredNatBalHz: 2.5 },
   [[613.1, 330.2, .38], [492.1, 402.2, .44], [439.1, 439.2, .47], [1201.2, 647.2, .39], [964.2, 788.1, .44],
    [1503.2, 502.1, .33], [861.2, 860.1, .47]]],
  [{ weight: 2102, frontBias: 38, trackF: 1.605, trackR: 1.515, tyreF: '245/30R18', tyreR: '335/25R18',
     useMeasuredNatBal: true, measuredNatBal: 0.65, measuredNatBalHz: 2.5 },
   [[255.3, 416.2, .65], [309.3, 337.2, .58], [338.3, 301.2, .55], [500.3, 816.2, .64], [397.3, 1004.2, .70],
    [606.3, 660.2, .58], [662.3, 589.4, .55]]]];
t('the tyre-series display reproduces the Scirocco and Ultima spring sweeps', () => {
  let ss = 0, n = 0;
  for (const [over, rows] of SWEEPS) {
    const ch = { ...M.DEF_CH, ...over };
    for (const [kF, kR, g] of rows) {
      const d = displayFor(ch, kF, kR) + M.tireCorrOf(ch) - g; ss += d * d; n++;
      if (Math.abs(d) > 0.02) throw new Error(`${over.frontBias}% front, ${kF}/${kR}: off by ${d.toFixed(3)}`);
    }
  }
  const rms = Math.sqrt(ss / n);
  // sqrt(load) gives ~0.006; load-proportional ~0.009 and fixed stiffness ~0.011.
  if (rms > 0.0075) throw new Error(`rms ${rms.toFixed(4)}`);
});
t('the display equals MEASURE NAT BAL at equal springs of the Hz it was read at', () => {
  // Ultima-like: nat moves with Hz on an uneven car, so the stored Hz must be the anchor.
  const base = { weight: 2102, frontBias: 38, trackF: 1.605, trackR: 1.515, tyreF: '245/30R18', tyreR: '335/25R18',
    useMeasuredNatBal: true, measuredNatBal: 0.64 };
  for (const hz of [2.5, 3.5]) {
    const ch = { ...M.DEF_CH, ...base, measuredNatBalHz: hz };
    const tune = solve(ch, { rideStiffness: hz, rearHzMode: 'multiplier', rearHzMult: 1.0, rideRef: 'shared',
      arbMode: 'man', arbManF: 1, arbManR: 1 }, 'horizon').tune;
    // exact, not ±0.004: the reading was taken with the bars at 1, and the anchor now counts them
    near(tune.mechBalance, 0.64, 1e-6, `anchor at ${hz} Hz`);
  }
});

console.log('\n── solveTune ──');
const TARGET_FES = [
  ['MECH', { arbBalMode: 'mech' }], ['CO-SOLVE', { arbBalMode: 'coSolve' }],
  ['Rear Hz MECH', { rearHzMode: 'mech', rideRef: 'shared', arbMode: 'man', arbManF: 1, arbManR: 1 }]];
t('the displayed balance lands on the target in every target-seeking mode', () => {
  for (const [label, over] of TARGET_FES)
    for (const tgt of [0.45, 0.55, 0.62]) {
      const fe = { ...M.DEF_FE, rideStiffness: 2.5, ...over, arbBalTarget: tgt };
      const { tune } = M.solveTune({ ...M.DEF_CH }, fe, 'horizon');
      if (tune.mechBalClamped) continue;
      near(tune.mechBalance, tgt, 0.002, `${label} ${tgt}`);
    }
});
t('without the outer loop the same solves land short (so the loop is doing the work)', () => {
  const fe = { ...M.DEF_FE, rideStiffness: 3.0, rearHzMode: 'mech', rideRef: 'shared', arbMode: 'man',
    arbManF: 1, arbManR: 1, arbBalTarget: 0.62 };
  const direct = solve({}, fe, 'horizon').tune.mechBalance, looped = M.solveTune({ ...M.DEF_CH }, fe, 'horizon').tune.mechBalance;
  if (Math.abs(direct - 0.62) < 0.02) throw new Error(`direct solve already hits the target (${direct})`);
  near(looped, 0.62, 0.002, 'looped');
});
t('an unreachable target is reported against the target asked for, not the internal one', () => {
  const fe = { ...M.DEF_FE, arbBalMode: 'mech', arbMode: 'share', arbShareMan: 5, arbBalTarget: 0.85 };
  const { tune } = M.solveTune({ ...M.DEF_CH }, fe, 'horizon');
  if (!tune.mechBalClamped) throw new Error(`not flagged at ${tune.mechBalance}`);
});
t('physical modes and non-target modes pass straight through', () => {
  // Offset −30 keeps AUTO's own budget past what the target needs: a budget grown to just reach it
  // splits so lopsidedly that BeamNG's bar snap moves the balance, and the loop then has work to do.
  for (const [mode, fe] of [['beamng', { arbBalMode: 'mech', arbBalTarget: 0.6, arbAutoOffset: -30 }], ['horizon', {}]]) {
    const f = { ...M.DEF_FE, ...fe };
    const a = JSON.stringify(M.solveTune({ ...M.DEF_CH }, f, mode).tune), b = JSON.stringify(solve({}, fe, mode).tune);
    if (a !== b) throw new Error(`${mode} changed`);
  }
});

console.log('\n── bars at a click limit ──');
t('a bar pinned at a click limit holds the roll balance the unclamped split asked for', () => {
  // WEIGHT, SHARE 30%, stiff springs on a rear-weighted car: the front bar wants past 65 clicks.
  // BeamNG has no ceiling, so its roll balance is the unclamped one (to spring-snap noise).
  const fe = { arbBalMode: 'weight', arbMode: 'share', arbBias: -50, arbShareMan: 30, rideStiffness: 3 };
  const rb = x => (x.rsSpR + x.rsAbR) / (x.rsSpF + x.rsSpR + x.rsAbF + x.rsAbR);
  const h = solve({ frontBias: 40 }, fe, 'horizon').tune, b = solve({ frontBias: 40 }, fe, 'beamng').tune;
  if (h.arbF < 65) throw new Error(`front bar no longer pinned (${h.arbF})`);
  near(rb(h), rb(b), 0.005, 'roll balance vs unclamped');
});

// No bar budget: ROLL ° softer than the springs alone give. Both bars used to drop to 1 / 1, which
// shifts the balance toward the bars' own 1:1 split. The floor pin now holds the springs' balance,
// the limit every mode's small-budget handling converges on. See docs/PHYSICS.md.
const NO_BUDGET = { arbMode: 'roll', arbTargetRollMan: 5, rideStiffness: 3.5, rearHzMult: 1.6 };
const rbOf = x => (x.rsSpR + x.rsAbR) / (x.rsSpF + x.rsSpR + x.rsAbF + x.rsAbR);
const spOf = x => x.rsSpR / (x.rsSpF + x.rsSpR);
// Half a 0.1-click step on each bar, in balance units — the rounding the pin cannot beat.
const stepTol = x => 0.05 * (x.rsAbF / x.arbF + x.rsAbR / x.arbR) / (x.rsSpF + x.rsSpR + x.rsAbF + x.rsAbR);
t('with no bar budget, every non-target Balance Mode holds the springs\' own balance', () => {
  for (const [name, over] of [['default', {}], ['FWD 65', { frontBias: 65, layout: 'FWD' }], ['RWD 40', { frontBias: 40 }]])
    for (const bal of [{ arbBalMode: 'weight' }, { arbBalMode: 'chassis' }, { arbBalMode: 'neutral' },
                       { arbBalMode: 'neutral', arbNeutralEqual: true }, { arbBalMode: 'neutral', arbNeutralEqual: true, arbBias: -40 },
                       { arbBalMode: 'weight', arbBias: 40 }])
      for (const mode of ['horizon', 'motorsport']) {
        const x = solve(over, { ...NO_BUDGET, ...bal }, mode).tune;
        const tag = `${name} ${JSON.stringify(bal)} ${mode}`;
        if (Math.min(x.arbF, x.arbR) !== 1) throw new Error(`${tag}: lighter bar left the floor (${x.arbF}/${x.arbR})`);
        near(rbOf(x), spOf(x), stepTol(x) + 1e-9, `${tag}: roll balance vs springs`);
      }
});
t('EQUAL ROLL with no bar budget gives equal ARB roll % and no ARB AT LIMIT', () => {
  const x = solve({ frontBias: 65, layout: 'FWD' }, { ...NO_BUDGET, arbBalMode: 'neutral', arbNeutralEqual: true }, 'horizon').tune;
  const pF = x.rsAbF / (x.rsSpF + x.rsAbF), pR = x.rsAbR / (x.rsSpR + x.rsAbR);
  if (x.arbF === x.arbR) throw new Error('bars still 1 / 1 — springs are lopsided enough to need a split');
  near(pF / pR, 1, 0.06, 'ARB roll % F vs R (0.1-click rounding at ~1 click)');
  if (x.neutralClamped) throw new Error('neutralClamped fired on a split that was held');
});
t('CANCEL\'s chip judges the cancel, and names the limit it hit', () => {
  // A bar on the floor whose partner re-solved to cancel the springs is a success, not a warning.
  const held = solve({}, { arbMode: 'share', arbShareMan: 15, arbBalMode: 'neutral' }, 'horizon').tune;
  if (Math.min(held.arbF, held.arbR) !== 1) throw new Error(`fixture no longer floors a bar (${held.arbF}/${held.arbR})`);
  near(held.bTot, 0, 0.05, 'NET with a floored bar');
  if (held.neutralClamped) throw new Error('chip fired on a cancel that was achieved');
  // SHARE 0%: no budget, bars on the floor, springs uncancelled — the floor, not "maxed".
  const none = solve({}, { arbMode: 'share', arbShareMan: 0, arbBalMode: 'neutral' }, 'horizon').tune;
  if (!none.neutralClamped || none.neutralClampEnd !== 'floor')
    throw new Error(`SHARE 0%: neutralClamped ${none.neutralClamped}, end ${none.neutralClampEnd}`);
  // A big budget on lopsided springs runs a bar into the ceiling before it cancels them. ARB Bias
  // once pushed the split 40 points to get here; it now steps the balance (ARB_BIAS_GAIN), and a
  // bias the bars can't follow raises its own flag, arbBiasClamped.
  const max = solve({}, { arbMode: 'roll', arbTargetRollMan: 0.5, rearHzMode: 'multiplier', rearHzMult: 2.0, arbBalMode: 'neutral' }, 'horizon').tune;
  if (!max.neutralClamped || max.neutralClampEnd !== 'ceiling')
    throw new Error(`ROLL 0.5° ×2.0: neutralClamped ${max.neutralClamped}, end ${max.neutralClampEnd}`);
  const pushed = solve({}, { arbMode: 'roll', arbTargetRollMan: 0.5, rearHzMode: 'multiplier', rearHzMult: 1.6, arbBalMode: 'neutral', arbBias: -40 }, 'horizon').tune;
  if (!pushed.arbBiasClamped) throw new Error('ROLL 0.5° ×1.6 bias −40: a bar on the ceiling, but arbBiasClamped is false');
});
t('no discontinuity where the bar budget reaches zero', () => {
  // The ROLL target that springs alone meet (the no-budget roll with the bars taken back out),
  // then either side of it: a sliver of budget, and none.
  for (const bal of [{ arbBalMode: 'weight' }, { arbBalMode: 'chassis' }, { arbBalMode: 'neutral', arbNeutralEqual: true }]) {
    const base = { ...NO_BUDGET, rideStiffness: 2.0, rearHzMult: 1.6, ...bal };
    const x0 = solve({}, base, 'horizon').tune;
    const r0 = x0.rollDeg * (x0.rsSpF + x0.rsSpR + x0.rsAbF + x0.rsAbR) / (x0.rsSpF + x0.rsSpR);
    const lo = solve({}, { ...base, arbTargetRollMan: r0 * 0.9995 }, 'horizon').tune;
    const hi = solve({}, { ...base, arbTargetRollMan: r0 * 1.01 }, 'horizon').tune;
    if (Math.abs(lo.arbF - hi.arbF) > 0.2 || Math.abs(lo.arbR - hi.arbR) > 0.2)
      throw new Error(`${bal.arbBalMode}: ${lo.arbF}/${lo.arbR} just inside the budget, ${hi.arbF}/${hi.arbR} past it`);
  }
});
t('MECH with no bar budget never lands further from its target than 1 / 1 would', () => {
  for (const tgt of [0.3, 0.5, 0.7])
    for (const over of [{}, { frontBias: 65, layout: 'FWD' }]) {
      const ch = { ...M.DEF_CH, ...over };
      const fe = M.resolveFeEffective(ch, { ...M.DEF_FE, ...NO_BUDGET, arbBalMode: 'mech', arbBalTargetMode: 'abs', arbBalAbs: tgt, gameMode: 'horizon' });
      const x = M.solveTune(ch, fe, 'horizon').tune;
      // In the balance the target is set in: the displayed one, tyres in series. Judged in roll-
      // stiffness space instead, a bar that moved the display toward the target could read as a miss.
      const scF = x.rsAbF / x.arbF, scR = x.rsAbR / x.arbR;
      const one = M.displayRsBalance(ch, x.rsSpF + scF, x.rsSpR + scR) + M.tireCorrOf(ch) + M.displayNatOffsetOf(ch);
      if (Math.abs(x.mechBalance - tgt) > Math.abs(one - tgt) + stepTol(x))
        throw new Error(`target ${tgt}: ${x.arbF}/${x.arbR} shows ${x.mechBalance.toFixed(4)}, 1 / 1 would show ${one.toFixed(4)}`);
    }
});

// MEAS. NAT BAL replaces the geometry outright (natDisplayOf returns the reading and
// never looks at the chassis), so a chassis edit after the reading leaves the app reporting a
// number the car no longer produces. natBalStale is the guard; NAT_BAL_STALE_TOL is the reading's
// own 2dp resolution. See docs/HISTORY.md.
console.log('\n── MEAS. NAT BAL staleness ──');
const measured = (over = {}) => {
  const base = { ...M.DEF_CH, ...over };
  return { ...base, useMeasuredNatBal: true, measuredNatBal: 0.47,
           measuredNatBalHz: 2.2, measuredNatBalRef: M.natBalRefOf(base) };
};
t('a reading on an unchanged chassis is not stale', () => {
  if (M.natBalStale(measured())) throw new Error('flagged with nothing changed');
});
t('a legacy reading with no reference is never stale', () => {
  const ch = { ...measured(), measuredNatBalRef: null };
  if (M.natBalStale(ch)) throw new Error('a reading with no reference must not be flagged');
});
t('an unmeasured chassis is never stale', () => {
  if (M.natBalStale({ ...M.DEF_CH })) throw new Error('flagged without a reading');
  if (M.natBalStale({ ...measured(), useMeasuredNatBal: false }))
    throw new Error('flagged with the reading switched off');
});
t('front bias, track and tyres each trip it once they move the prediction', () => {
  const ch = measured();
  const ref = ch.measuredNatBalRef;
  for (const [what, over] of [
    ['frontBias', { frontBias: M.DEF_CH.frontBias + 8 }],
    ['trackR',    { trackR: M.DEF_CH.trackR + 0.10 }],
    ['trackF',    { trackF: M.DEF_CH.trackF + 0.10 }],
    ['tyreR',     { tyreR: '335/30R18' }],
  ]) {
    const moved = { ...ch, ...over };
    const delta = Math.abs(M.natBalRefOf(moved) - ref);
    if (delta < 0.01) throw new Error(`${what} fixture moved the prediction only ${delta} — pick a bigger change`);
    if (!M.natBalStale(moved)) throw new Error(`${what} moved the prediction by ${delta} and was not flagged`);
  }
});
t('a real change below the reading resolution is not flagged', () => {
  const ch = measured();
  // Half a point of front bias: a genuine edit that genuinely moves the prediction (~0.005),
  // but by less than the 0.01 the reading itself is typed at. Deliberately NOT a weight nudge —
  // weight cancels exactly (see below), so that would test floating-point noise, not a change.
  const nudged = { ...ch, frontBias: ch.frontBias + 0.5 };
  const delta = Math.abs(M.natBalRefOf(nudged) - ch.measuredNatBalRef);
  if (delta < 1e-4) throw new Error(`fixture barely moved the prediction (${delta}) — test proves nothing`);
  if (delta >= M.NAT_BAL_STALE_TOL) throw new Error(`fixture moved the prediction ${delta}, at or past the tolerance`);
  if (M.natBalStale(nudged)) throw new Error(`flagged on a ${delta} move, under the ${M.NAT_BAL_STALE_TOL} tolerance`);
});
t('the tolerance lands where the docs say: ~1 point of front bias, ~3 cm of track', () => {
  // Pins the practical sensitivity, so a change to natGeomOf or TIRE_MECH_SCALE that quietly
  // makes the flag hair-trigger or useless fails here rather than in the field.
  const ch = measured();
  const moved = over => Math.abs(M.natBalRefOf({ ...ch, ...over }) - ch.measuredNatBalRef);
  const cases = [
    ['frontBias +1',   { frontBias: ch.frontBias + 1 },   false],
    ['frontBias +2',   { frontBias: ch.frontBias + 2 },   true],
    ['trackR +0.01 m', { trackR: ch.trackR + 0.01 },      false],
    ['trackR +0.05 m', { trackR: ch.trackR + 0.05 },      true],
  ];
  for (const [what, over, shouldFlag] of cases) {
    const got = M.natBalStale({ ...ch, ...over });
    if (got !== shouldFlag)
      throw new Error(`${what}: moved ${moved(over).toFixed(5)}, flag ${got}, expected ${shouldFlag}`);
  }
});
t('the tolerance is the boundary, and it is inclusive', () => {
  const ch = measured();
  const just = { ...ch, measuredNatBalRef: M.natBalRefOf(ch) - M.NAT_BAL_STALE_TOL };
  if (!M.natBalStale(just)) throw new Error('a move of exactly the tolerance should flag');
  const under = { ...ch, measuredNatBalRef: M.natBalRefOf(ch) - M.NAT_BAL_STALE_TOL * 0.9 };
  if (M.natBalStale(under)) throw new Error('a move just under the tolerance should not flag');
});
t('weight alone does not trip it — it scales both corners together', () => {
  // Worth pinning: corner mass appears in numerator and denominator of natGeomOf, so a uniform
  // weight change cancels. Only the SPLIT moves the prediction. If that ever stops being true,
  // this test says so rather than the staleness flag quietly changing meaning.
  const ch = measured();
  const heavy = { ...ch, weight: ch.weight * 1.5 };
  // Exactly zero, not merely small: corner mass is in both the numerator and the denominator.
  if (Math.abs(M.natBalRefOf(heavy) - ch.measuredNatBalRef) > 1e-12)
    throw new Error('uniform weight now moves the geometric prediction — revisit what stale means');
});
t('natural: geometry unmeasured in roll-stiffness space, the reading verbatim in display space', () => {
  const ch = { ...M.DEF_CH };
  if (M.natRsOf(ch) !== M.natGeomOf(ch))
    throw new Error('unmeasured, the roll-stiffness natural must be the geometry itself');
  const m = measured();
  for (const gm of ['horizon', 'motorsport', 'beamng'])
    if (M.natDisplayOf(m, gm) !== m.measuredNatBal)
      throw new Error(`${gm}: a reading must be returned verbatim in display space, not blended with geometry`);
});
t('the two spaces differ by exactly the tyre-width term when measured', () => {
  // natRsOf is the reading with tireCorr taken out — the term is part of what Forza DISPLAYS,
  // not of the car's roll stiffness. On square tyres the two coincide.
  for (const tyres of [{}, { tyreF: '235/35R18', tyreR: '305/30R19' }, { tyreF: '305/30R19', tyreR: '235/35R18' }]) {
    const m = measured(tyres);
    near(M.natDisplayOf(m, 'horizon') - M.natRsOf(m), M.tireCorrOf(m), 1e-12, `display - rs on ${JSON.stringify(tyres)}`);
  }
});
t('unmeasured, the physical-mode natural is geometry plus the tyre-width term', () => {
  // Physical modes display the suspension fraction plus tireCorr (computeTune's physUnits branch),
  // so their natural is that too — no tyre-series compression, which is a Forza display effect.
  for (const tyres of [{}, { tyreF: '235/35R18', tyreR: '305/30R19' }]) {
    const ch = { ...M.DEF_CH, ...tyres };
    near(M.natDisplayOf(ch, 'beamng'), M.natGeomOf(ch) + M.tireCorrOf(ch), 1e-12, JSON.stringify(tyres));
  }
});
t('unmeasured, a 0-delta target solves to a car that DISPLAYS its own natural', () => {
  // The point of taking the delta from the display-space natural: "0 delta" asks for nothing but
  // what the car already shows. Checked end to end through the solver, in MECH mode, on square
  // and staggered tyres and every game mode — the staggered Forza case is the one that used to
  // miss by tireCorr.
  for (const gm of ['horizon', 'motorsport', 'beamng'])
    for (const tyres of [{}, { tyreF: '235/35R18', tyreR: '305/30R19' }, { tyreF: '305/30R19', tyreR: '235/35R18' }]) {
      const ch = { ...M.DEF_CH, ...tyres, useRideHeightCG: false };
      const tune = M.solveTune(ch, M.resolveFeEffective(ch, { ...M.DEF_FE, arbBalMode: 'mech', arbBalTarget: 0, gameMode: gm }), gm).tune;
      near(tune.mechBalance, M.natDisplayOf(ch, gm), 0.006, `${gm} ${JSON.stringify(tyres)}: displayed balance vs natural`);
    }
});

console.log('\n── MAN ARB stiffness ──');
// Rear Hz Mode MECH solves the springs around the user's fixed MAN bars. That solve keyed on
// arbBalMode 'man', a value sanitizeTune and the mount migration both rewrite to arbMode 'man',
// so it never ran and the springs ignored the bars (0.416 for a 0.47 target). Where it did run,
// it read BeamNG's N·m/rad as clicks and railed the rear at 5.5 Hz.
t('Rear Hz MECH under MAN lands on the target in BeamNG, with the bars as typed', () => {
  for (const rideRef of ['front', 'rear', 'shared']) {
    const ch = { ...M.DEF_CH };
    const fe = M.resolveFeEffective(ch, { ...M.DEF_FE, gameMode: 'beamng', arbMode: 'man', arbManF: 40000, arbManR: 15000,
      rearHzMode: 'mech', rideRef, arbBalTargetMode: 'abs', arbBalAbs: 0.47 });
    const ph = M.feelToPhysics(ch, fe), tune = M.computeTune(ch, ph, 'beamng');
    if (tune.arbF !== 40000 || tune.arbR !== 15000) throw new Error(`${rideRef}: bars moved to ${tune.arbF}/${tune.arbR}`);
    if (ph.rearHzClamped) throw new Error(`${rideRef}: a Hz rail was hit`);
    near(tune.mechBalance, 0.47, 0.005, `${rideRef}: balance`);
  }
});
t('Rear Hz MECH under MAN moves the springs for the bars in Forza', () => {
  // Forza's displayed balance adds tyres in series to a suspension-space solve, so the check is
  // that the bars are accounted for at all: the same target with AUTO bars lands within 0.005.
  const ch = { ...M.DEF_CH };
  const run = arbMode => {
    const fe = M.resolveFeEffective(ch, { ...M.DEF_FE, gameMode: 'horizon', arbMode, arbManF: 30, arbManR: 10,
      rearHzMode: 'mech', arbBalTargetMode: 'abs', arbBalAbs: 0.47 });
    return M.computeTune(ch, M.feelToPhysics(ch, fe), 'horizon');
  };
  const man = run('man');
  if (man.arbF !== 30 || man.arbR !== 10) throw new Error(`bars moved to ${man.arbF}/${man.arbR}`);
  near(man.mechBalance, run('auto').mechBalance, 0.005, 'MAN vs AUTO achieved balance');
});
t('a CO-SOLVE left over from before MAN does not move the springs', () => {
  // MAN hides Balance Mode, so a stored CO-SOLVE has no visible control and no way out.
  for (const gm of ['horizon', 'beamng']) for (const rideRef of ['front', 'rear']) {
    const ch = { ...M.DEF_CH };
    const run = arbBalMode => {
      const fe = M.resolveFeEffective(ch, { ...M.DEF_FE, gameMode: gm, arbMode: 'man', arbBalMode, rideRef,
        rearHzMode: 'multiplier', rearHzMult: 1.1, arbManF: gm === 'beamng' ? 20000 : 20, arbManR: gm === 'beamng' ? 20000 : 20 });
      return M.computeTune(ch, M.feelToPhysics(ch, fe), gm);
    };
    const a = run('coSolve'), b = run('weight');
    if (a.fHz !== b.fHz || a.rHz !== b.rHz) throw new Error(`${gm} ${rideRef}: ${a.fHz}/${a.rHz} vs ${b.fHz}/${b.rHz}`);
  }
});

console.log('\n── AUTO with Balance Target solves ──');
// Rear Hz Mode MECH springs around bars that split without looking at the target. It assumed they
// split at the geometric natural (not WEIGHT's weight %, OPPOSITE and ARB Bias included), and that
// CHASSIS bars and ROLL/BASIC budgets added nothing, leaving solveTune's secant to close up to 0.2.
t('Rear Hz MECH lands on the target in one pass under WEIGHT/CHASSIS bars in BeamNG', () => {
  for (const arbBalMode of ['weight', 'chassis']) for (const arbMode of ['auto', 'share'])
    for (const [arbBias, arbSplitOpposite] of [[0, false], [30, true]]) for (const frontBias of [40, 64]) {
      const ch = { ...M.DEF_CH, frontBias, trackF: 1.48, trackR: 1.64 };
      const fe = M.resolveFeEffective(ch, { ...M.DEF_FE, gameMode: 'beamng', arbMode, arbBalMode, arbBias, arbSplitOpposite,
        arbShareMan: 25, rearHzMode: 'mech', rideStiffness: 2.6, arbBalTargetMode: 'abs', arbBalAbs: 0.48 });
      const ph = M.feelToPhysics(ch, fe);
      if (ph.rearHzClamped) continue;
      near(M.computeTune(ch, ph, 'beamng').mechBalance, 0.48, 0.01, `${arbBalMode} ${arbMode} bias ${arbBias} fb ${frontBias}`);
    }
});
t('Rear Hz MECH keeps stiffening the rear as the target rises, with ROLL bars on soft springs', () => {
  // The bars carry most of the roll stiffness here. A fixed-point estimate of their share diverges
  // and sends the rear Hz back down past a 0.545 target, so mechSpringSplit bisects instead.
  const ch = { ...M.DEF_CH, frontBias: 40 };
  let prev = 0;
  for (let tgt = 0.50; tgt <= 0.58; tgt += 0.01) {
    const fe = M.resolveFeEffective(ch, { ...M.DEF_FE, gameMode: 'beamng', arbMode: 'roll', arbTargetRollMan: 1.5, arbBalMode: 'weight',
      arbSplitOpposite: true, rearHzMode: 'mech', rideStiffness: 1.75, arbBalTargetMode: 'abs', arbBalAbs: tgt });
    const r = M.feelToPhysics(ch, { ...fe, arbBalTarget: tgt }).rearHz;
    if (r < prev - 1e-9) throw new Error(`rear Hz fell from ${prev.toFixed(3)} to ${r.toFixed(3)} at target ${tgt.toFixed(2)}`);
    prev = r;
  }
});
t('solveTune steps past a stretch where a clamp holds the result', () => {
  // The first internal target puts rear Hz on HZ_MIN, so the next one gives the same balance. A
  // secant that stops on a flat step ends at 0.475, although a slightly stiffer rear reaches 0.48.
  const ch = { ...M.DEF_CH, frontBias: 64, weight: 2400 };
  const fe = M.resolveFeEffective(ch, { ...M.DEF_FE, gameMode: 'horizon', arbMode: 'basic', arbBalMode: 'weight', arbBias: 30,
    arbSplitOpposite: true, rearHzMode: 'mech', rideStiffness: 1.75, arbBalTargetMode: 'abs', arbBalAbs: 0.48 });
  const r = M.solveTune(ch, fe, 'horizon');
  near(r.tune.mechBalance, 0.48, 0.002, 'balance');
  if (r.physics.rearHzClamped) throw new Error('reported a Hz clamp it climbed out of');
});
t('CO-SOLVE on AUTO reaches the target with the springs taking none of it', () => {
  // Spring Share 0 leaves the bars the whole correction. AUTO's plain roll-feel budget could not
  // carry it; it now grows as MECH's does. BeamNG has no click ceiling, so every case lands.
  for (const frontBias of [40, 52, 64]) for (const tgt of [0.40, 0.50, 0.60]) for (const rearHzMult of [0.9, 1.4]) {
    const ch = { ...M.DEF_CH, frontBias };
    const fe = M.resolveFeEffective(ch, { ...M.DEF_FE, gameMode: 'beamng', arbBalMode: 'coSolve', springShareAuto: false, springShare: 0,
      rearHzMult, arbBalTargetMode: 'abs', arbBalAbs: tgt });
    const { tune } = M.solveTune(ch, fe, 'beamng');
    if (tune.mechBalClamped) throw new Error(`fb ${frontBias} target ${tgt}: clamped at ${tune.mechBalance.toFixed(3)}`);
    near(tune.mechBalance, tgt, 0.01, `fb ${frontBias} target ${tgt} ×${rearHzMult}`);
  }
});

console.log('\n── damper motion ratio + JBEAM ADJUST ──');
// Display-only fields, like the motion ratios: what they may move is the printed menu value and
// the menu → wheel inverse (Tune Check, ARB MAN). Everything else must stay where it was.
const LIM_B = () => M.GAME_LIMITS.beamng;
const ADJ_ALL = { damperMotionRatioF: 0.62, damperMotionRatioR: 0.8,
  jbScaleSpringF: 0.8, jbOffsetSpringF: 2000, jbScaleSpringR: 1.25, jbOffsetSpringR: -3000,
  jbScaleArbF: 0.5, jbOffsetArbF: 5000, jbScaleArbR: 2, jbOffsetArbR: -10000,
  jbScaleBumpF: 1, jbOffsetBumpF: -1000, jbScaleBumpR: 0.9, jbOffsetBumpR: -1000,
  jbScaleRebF: 1.1, jbOffsetRebF: -4000, jbScaleRebR: 1, jbOffsetRebR: -4000 };

t('DEF_CH spells out exactly JB_KEYS, at the identity, and damper MR at SAME (0)', () => {
  const inDef = Object.keys(M.DEF_CH).filter(k => k.startsWith('jb')).sort();
  const want = [...M.JB_KEYS].sort();
  if (JSON.stringify(inDef) !== JSON.stringify(want))
    throw new Error(`DEF_CH jb keys ${inDef} ≠ JB_KEYS ${want}`);
  for (const k of M.JB_KEYS) {
    const want1 = k.startsWith('jbScale') ? 1 : 0;
    if (M.DEF_CH[k] !== want1) throw new Error(`${k} defaults to ${M.DEF_CH[k]}, not ${want1}`);
  }
  if (M.DEF_CH.damperMotionRatioF !== 0 || M.DEF_CH.damperMotionRatioR !== 0)
    throw new Error('damperMotionRatio must default to 0 (SAME), never 1.0');
});
t('damper motion ratio and JBEAM ADJUST never reach the physics', () => {
  for (const [label, over] of CHS) {
    const a = solve(over, {}, 'beamng').tune;
    const b = solve({ ...over, motionRatioF: 0.7, ...ADJ_ALL }, {}, 'beamng').tune;
    for (const k of ['springF', 'springR', 'rebF', 'rebR', 'bumpF', 'bumpR', 'arbF', 'arbR', 'fHz', 'rHz',
                     'mechBalance', 'bTot', 'arbShare', 'rollDeg'])
      near(a[k], b[k], 1e-12, `${label}: ${k} moved when the display fields were set`);
  }
});
t('SAME (0) follows Motion Ratio; any other value replaces it, per axle', () => {
  const ch = { ...M.DEF_CH, motionRatioF: 0.7, motionRatioR: 0.9 };
  if (M.dampMr(ch, 'F') !== 0.7 || M.dampMr(ch, 'R') !== 0.9) throw new Error('SAME did not follow Motion Ratio');
  const own = { ...ch, damperMotionRatioF: 0.55 };
  if (M.dampMr(own, 'F') !== 0.55 || M.dampMr(own, 'R') !== 0.9) throw new Error('OWN leaked across axles');
  // A tune from before the field: no key at all reads as SAME.
  const legacy = { ...ch }; delete legacy.damperMotionRatioF;
  if (M.dampMr(legacy, 'F') !== 0.7) throw new Error('a missing field must read as SAME');
});
t('at SAME and the identity, every output is exactly what it was before the fields existed', () => {
  const lim = LIM_B();
  for (const mr of [1, 0.7, 0.45]) for (const v of [0, 950, 4321, 18000]) {
    const ch = { ...M.DEF_CH, motionRatioF: mr };
    const adj = M.jbAdj(ch, 'Bump', 'F');
    if (!M.jbIsId(adj)) throw new Error('default adjust is not the identity');
    near(M.dampOut(v, lim, M.dampMr(ch, 'F'), adj).value, M.roundTo(v / M.mrDiv(mr), 100), 1e-12, `damp mr ${mr} v ${v}`);
    near(M.springOut(v / 10, 'beamng', false, mr, adj).value, M.roundTo(v / 10 * M.LB_IN_TO_NM / M.mrDiv(mr), 500), 1e-12, `spring mr ${mr}`);
    near(M.arbOut(v, lim, 1.55, mr, adj).value, M.roundTo(2 * v / (1.55 * 1.55 * M.mrDiv(mr)), 1000), 1e-12, `arb mr ${mr}`);
  }
});
t('Bolide: offset −1000 bump / −4000 rebound add exactly 1000 / 4000 to the menu value', () => {
  const lim = LIM_B();
  for (const v of [3000, 7400, 12345]) {
    near(M.dampOut(v, lim, 1, { scale: 1, offset: -1000 }).value, M.dampOut(v, lim, 1).value + 1000, 1e-12, 'bump');
    near(M.dampOut(v, lim, 1, { scale: 1, offset: -4000 }).value, M.dampOut(v, lim, 1).value + 4000, 1e-12, 'rebound');
  }
});
t('a scale divides the value at the mount before the slider snap, and combines with an offset', () => {
  const lim = LIM_B();
  near(M.dampOut(8000, lim, 1, { scale: 0.8, offset: 0 }).value, 10000, 1e-12, 'scale 0.8');
  near(M.dampOut(8000, lim, 1, { scale: 0.8, offset: -2000 }).value, 12500, 1e-12, 'scale 0.8 offset −2000');
  // Snap after the division: 7000/0.8 = 8750 lands on the 100 grid; 7010/0.8 = 8762.5 → 8800.
  near(M.dampOut(7010, lim, 1, { scale: 0.8, offset: 0 }).value, 8800, 1e-12, 'snap after scale');
  // Motion ratio first, then the jbeam: (v/mr²)·… not (v·…)/mr².
  near(M.dampOut(4900, lim, 0.7, { scale: 2, offset: 0 }).value, 5000, 1e-12, 'mr before scale');
});
t('spring and anti-roll take their own adjust, including the ≈ typical anti-roll figure', () => {
  const lim = LIM_B(), adjS = { scale: 0.5, offset: 1000 }, adjA = { scale: 2, offset: -10000 };
  const lbIn = 40000 / M.LB_IN_TO_NM;
  near(M.springOut(lbIn, 'beamng', false, 1, adjS).value, 78000, 1e-9, 'spring (40000 − 1000)/0.5');
  const atBar = 2 * 12000 / (1.55 * 1.55);
  near(M.arbOut(12000, lim, 1.55, 1, adjA).value, M.roundTo((atBar + 10000) / 2, 1000), 1e-12, 'arb');
  const typ = 2 * 12000 / (1.55 * 1.55 * M.mrDiv(M.ARB_MR_TYPICAL));
  near(M.arbOut(12000, lim, 1.55, M.ARB_MR_TYPICAL, adjA).value, M.roundTo((typ + 10000) / 2, 1000), 1e-12, '≈ typical');
});
t('an adjust that needs a negative menu value prints 0 and says so', () => {
  const lim = LIM_B();
  const o = M.dampOut(3000, lim, 1, { scale: 1, offset: 5000 });
  if (o.value !== 0 || !o.below) throw new Error(`got ${o.value}, below ${o.below}`);
  if (Object.is(o.value, -0)) throw new Error('printed −0');
  if (M.dampOut(3000, lim, 1).below) throw new Error('the identity reported below');
  if (M.dampOut(0, lim, 1).below) throw new Error('a 0 output is not below the slider');
});
t('Forza outputs ignore the adjust entirely', () => {
  const adj = { scale: 0.5, offset: 9999 };
  near(M.springOut(400, 'horizon', M.springUnit('lbin'), 0.6, adj).value, 400, 1e-12, 'spring');
  near(M.dampOut(7.5, M.GAME_LIMITS.horizon, 0.6, adj).value, 7.5, 1e-12, 'damper');
  near(M.arbOut(20, M.GAME_LIMITS.horizon, 1.55, 0.6, adj).value, 20, 1e-12, 'arb');
});
t('jbActual inverts jbMenu off the snap', () => {
  for (const adj of [{ scale: 1, offset: 0 }, { scale: 0.8, offset: -1000 }, { scale: 2.5, offset: 300 }])
    for (const menu of [1200, 5000, 33000])
      near(M.jbMenu(M.jbActual(menu, adj), adj, 100).value, menu, 1e-9, `scale ${adj.scale} offset ${adj.offset}`);
});
t('ARB MAN / Tune Check anti-roll entry inverts the printed rate exactly, with every adjust', () => {
  const lim = LIM_B();
  for (const track of [1.40, 1.82]) for (const amr of [1, 0.45]) for (const [s, o] of [[1, 0], [0.5, 5000], [2, -10000]]) {
    const ch = { ...M.DEF_CH, trackF: track, arbMotionRatioF: amr, jbScaleArbF: s, jbOffsetArbF: o };
    for (const menu of [6000, 20000, 90000]) {
      const rs = M.checkArbRs(ch, 'F', menu);
      near(M.arbOut(rs, lim, track, amr, M.jbAdj(ch, 'Arb', 'F')).value, menu, 1e-9,
           `track ${track} amr ${amr} ×${s} +${o} menu ${menu}`);
    }
  }
});
t('BeamNG has no ARB, JBEAM ADJUST or track ceiling, so neither has the MAN Field', () => {
  if (M.ARB_MAN_LIN_MAX !== Infinity) throw new Error(`ARB_MAN_LIN_MAX is ${M.ARB_MAN_LIN_MAX}`);
  if (M.JB_SCALE_MAX !== Infinity) throw new Error(`JB_SCALE_MAX is ${M.JB_SCALE_MAX}`);
  for (const k of ['Spring', 'Arb', 'Bump', 'Reb'])
    if (M.JB_OFS_MAX[k] !== Infinity) throw new Error(`JB_OFS_MAX.${k} is ${M.JB_OFS_MAX[k]}`);
  // A wide truck, a big ratio and a big adjust: the menu value still round-trips.
  const ch = { ...M.DEF_CH, trackF: 3.4, arbMotionRatioF: 2.2, jbScaleArbF: 40, jbOffsetArbF: 2e6 };
  const rs = M.checkArbRs(ch, 'F', 900000);
  if (!(Number.isFinite(rs) && rs > 0)) throw new Error(`roll stiffness ${rs}`);
});

console.log('\n── Tune Check (computeCheck) ──');
// computeCheck had no direct test before: only IMPORT AS DNA reached it, through tests-dna.js.
t('computeCheck: Hz and ζ from first principles, Forza and BeamNG', () => {
  const masses = { front: 420, rear: 380 };
  const sprLbIn = { f: 400, r: 300 };
  const kF = 400 * M.LB_IN_TO_NM, kR = 300 * M.LB_IN_TO_NM;
  for (const [calib, dmp] of [[M.DAMPING_CALIBRATION, { rebF: 6, rebR: 5, bumpF: 3.5, bumpR: 3 }],
                              [1, { rebF: 9000, rebR: 7000, bumpF: 4000, bumpR: 3500 }]]) {
    const ck = M.computeCheck(sprLbIn, dmp, masses, calib);
    near(ck.hF, Math.sqrt(kF / 420) / (2 * Math.PI), 1e-12, 'hF');
    near(ck.hR, Math.sqrt(kR / 380) / (2 * Math.PI), 1e-12, 'hR');
    near(ck.zRebF, dmp.rebF / calib / (2 * Math.sqrt(kF * 420)) * 100, 1e-12, 'zRebF');
    near(ck.zBmpR, dmp.bumpR / calib / (2 * Math.sqrt(kR * 380)) * 100, 1e-12, 'zBmpR');
  }
  const z = M.computeCheck({ f: 0, r: 0 }, { rebF: 5, rebR: 5, bumpF: 3, bumpR: 3 }, masses);
  if (z.hF !== 0 || z.zRebF !== 0) throw new Error('a zero spring must read 0, not NaN');
});
t('checkToWheel is the identity at MR 1, SAME and no adjust', () => {
  const spr = { f: 400, r: 300 }, dmp = { rebF: 9000, rebR: 7000, bumpF: 4000, bumpR: 3500 };
  const w = M.checkToWheel(M.DEF_CH, spr, dmp);
  for (const k of ['f', 'r']) near(w.spr[k], spr[k], 1e-12, `spr ${k}`);
  for (const k of Object.keys(dmp)) near(w.dmp[k], dmp[k], 1e-12, `dmp ${k}`);
});
t('Tune Check reads the printed BeamNG card back to the tune that printed it', () => {
  // The round-trip the fix is for: type the card's menu values into DECODE and get the solved
  // Hz and ζ back, with motion ratios and JBEAM ADJUST set. Tolerance is the slider grids.
  const lim = LIM_B();
  for (const [label, over] of CHS) {
    const { ch, tune } = solve({ ...over, motionRatioF: 0.7, motionRatioR: 0.85, ...ADJ_ALL }, {}, 'beamng');
    const masses = M.cornerMasses(ch);
    const menuSpr = ax => M.springOut(tune[`spring${ax}`], 'beamng', false, ch[`motionRatio${ax}`], M.jbAdj(ch, 'Spring', ax)).value;
    const menuD = (kind, key, ax) => M.dampOut(tune[key], lim, M.dampMr(ch, ax), M.jbAdj(ch, kind, ax)).value;
    const spr = { f: menuSpr('F') / M.LB_IN_TO_NM, r: menuSpr('R') / M.LB_IN_TO_NM };
    const dmp = { rebF: menuD('Reb', 'rebF', 'F'), rebR: menuD('Reb', 'rebR', 'R'),
                  bumpF: menuD('Bump', 'bumpF', 'F'), bumpR: menuD('Bump', 'bumpR', 'R') };
    const w = M.checkToWheel(ch, spr, dmp);
    const back = M.computeCheck(w.spr, w.dmp, masses, 1);
    const truth = M.computeCheck({ f: tune.springF, r: tune.springR },
      { rebF: tune.rebF, rebR: tune.rebR, bumpF: tune.bumpF, bumpR: tune.bumpR }, masses, 1);
    for (const k of ['hF', 'hR']) near(back[k], truth[k], 0.02, `${label}: ${k}`);
    for (const k of ['zRebF', 'zRebR', 'zBmpF', 'zBmpR']) near(back[k], truth[k], 0.03, `${label}: ${k}`);
    // And the bug it fixes: the menu values read as wheel values are well off.
    const raw = M.computeCheck(spr, dmp, masses, 1);
    if (Math.abs(raw.hF / truth.hF - 1) < 0.05) throw new Error(`${label}: the uncorrected read is not off — test proves nothing`);
  }
});

console.log('\n── SPRING SPLITS (per-car tyre stiffness) ──');
// The 315/360-tyred car that prompted the feature: 1098 kg, 50/50, MEAS. NAT BAL 0.51 at 3.5 Hz.
const TYRE_CAR = { ...M.DEF_CH, weight: 2422, frontBias: 50, wheelbase: 2.4, trackF: 1.55, trackR: 1.52,
  tyreF: '315/30R18', tyreR: '360/26R18', useMeasuredNatBal: true, measuredNatBal: 0.51, measuredNatBalHz: 3.5 };
const r2 = v => Math.round(v * 100) / 100;
// What the game would show on springs fHz/rHz (bars 1/1) for a car whose tyre is tHz and whose
// true natural at its step-1 Hz is nat — the model's own display, which is what the fit inverts.
const gameShows = (ch, tHz, nat, fHz, rHz) => {
  const hz = ch.measuredNatBalHz;
  return M.tyreSplitBalOf(ch, tHz, fHz, rHz) - M.tyreSplitBalOf(ch, tHz, hz, hz) + nat;
};
const withSplits = (ch, tHz, nat, rows = [[2.5, 4.5], [4.5, 2.5]]) => {
  const out = { ...ch, measuredNatBal: r2(nat) };
  rows.forEach(([f, r], j) => Object.assign(out, { [`measuredTyreHzF${j + 1}`]: f, [`measuredTyreHzR${j + 1}`]: r,
    [`measuredTyreBal${j + 1}`]: r2(gameShows(ch, tHz, nat, f, r)) }));
  return out;
};
t('no split readings: the default tyre and the typed natural, exactly as before', () => {
  const ch = { ...TYRE_CAR };
  if (M.tyreFitOf(ch) !== null) throw new Error('fit without readings');
  if (M.tyreHzOf(ch) !== M.TYRE_HZ) throw new Error(`tyre ${M.tyreHzOf(ch)}`);
  if (M.measuredNatBalOf(ch) !== 0.51) throw new Error(`nat ${M.measuredNatBalOf(ch)}`);
  const kF = 150000, kR = 190000;
  if (M.displayRsBalance(ch, kF, kR) !== M.displayRsBalanceAt(ch, kF, kR, M.TYRE_HZ)) throw new Error('display moved');
});
t('a mirrored pair recovers the tyre from 2dp readings, on three different cars', () => {
  const cars = [['315/360 car', TYRE_CAR],
    ['MX-5-like', { ...M.DEF_CH, ...MX5, measuredNatBalHz: 2.5 }],
    ['Scirocco-like', { ...M.DEF_CH, ...SWEEPS[0][0] }]];
  for (const [name, ch] of cars)
    for (const tHz of [3.5, 4.7, 6]) {
      const nat = ch.measuredNatBal + 0.003; // the typed reading is rounded; the truth isn't
      const fit = M.tyreFitOf(withSplits(ch, tHz, nat));
      near(fit.hz, tHz, 0.3, `${name} at ${tHz} Hz: tyre`);
      if (Math.abs(fit.natRes) > M.ARB_READ_HALF_STEP + 1e-9) throw new Error(`${name}: natural moved past half a step`);
      if (fit.misfit) throw new Error(`${name} at ${tHz} Hz: consistent readings flagged as a misfit`);
    }
});
t('the motivating reading (0.58 at 3.19/3.94 Hz) fits a stiffer tyre than the default', () => {
  // bars 1/1 on the build's own springs; the model at 3.94 Hz said 0.567.
  const ch = { ...TYRE_CAR, measuredTyreHzF1: 3.192, measuredTyreHzR1: 3.943, measuredTyreBal1: 0.58 };
  const fit = M.tyreFitOf(ch);
  if (!(fit.hz > 4.2 && fit.hz < 6)) throw new Error(`tyre ${fit.hz.toFixed(2)} Hz`);
  near(fit.res[0], 0, M.ARB_READ_HALF_STEP, 'its own residual');
  if (fit.res[1] !== null) throw new Error('an unset row has a residual');
});
t('the fitted tyre moves the display, and the refined natural reaches every consumer', () => {
  const ch = withSplits(TYRE_CAR, 4.7, 0.513);
  if (M.tyreHzOf(ch) === M.TYRE_HZ) throw new Error('tyre not applied');
  near(M.measuredNatBalOf(ch), M.tyreFitOf(ch).nat, 1e-12, 'measuredNatBalOf');
  near(M.natDisplayOf(ch, 'horizon'), M.tyreFitOf(ch).nat, 1e-12, 'natDisplayOf');
  // the display still reproduces the (refined) natural at step 1's equal springs
  const mc = M.cornerMasses(ch), hz = ch.measuredNatBalHz;
  const k = (h, m, tr) => Math.pow(h * 2 * Math.PI, 2) * m * tr * tr / 2;
  near(M.displayRsBalance(ch, k(hz, mc.front, ch.trackF), k(hz, mc.rear, ch.trackR)) + M.tireCorrOf(ch) + M.displayNatOffsetOf(ch),
    M.tyreFitOf(ch).nat, 1e-9, 'anchor at step 1 springs');
});
t('readings that contradict each other are a misfit', () => {
  const ch = { ...TYRE_CAR, measuredTyreHzF1: 2.5, measuredTyreHzR1: 4.5, measuredTyreBal1: 0.70,
    measuredTyreHzF2: 4.5, measuredTyreHzR2: 2.5, measuredTyreBal2: 0.70 };
  if (!M.tyreFitOf(ch).misfit) throw new Error('not flagged');
});
t('the fit reports a range, and the true tyre sits inside it', () => {
  for (const tHz of [3.5, 4.7, 6]) {
    const fit = M.tyreFitOf(withSplits(TYRE_CAR, tHz, 0.513));
    if (!(fit.lo < fit.hz && fit.hz < fit.hi)) throw new Error(`${tHz}: ${fit.lo}..${fit.hz}..${fit.hi}`);
    if (!(fit.lo < tHz && tHz < fit.hi)) throw new Error(`${tHz} Hz outside ${fit.lo.toFixed(2)}–${fit.hi.toFixed(2)}`);
    if (!(fit.sd > 0.03 && fit.sd < 0.3)) throw new Error(`${tHz}: sd ${fit.sd}`);
  }
});
t('one split: a band of tyres fits exactly, and the fit sits inside it, not at an edge', () => {
  // The old least squares returned whichever end of the band kept the anchor on the typed 0.51.
  const ch = { ...TYRE_CAR, measuredTyreHzF1: 3.192, measuredTyreHzR1: 3.943, measuredTyreBal1: 0.58 };
  const fit = M.tyreFitOf(ch);
  if (!(fit.hi - fit.lo > 1)) throw new Error(`one split pinned the tyre to ${fit.lo.toFixed(2)}–${fit.hi.toFixed(2)}`);
  if (!(fit.hz - fit.lo > 0.3 && fit.hi - fit.hz > 0.3)) throw new Error(`fit ${fit.hz.toFixed(2)} at an edge of ${fit.lo.toFixed(2)}–${fit.hi.toFixed(2)}`);
  if (fit.atBound) throw new Error('flagged at bound');
});
t('the prior is weak: a mirrored pair pulls the tyre where it reads, against it', () => {
  // 6 Hz is 1.7σ out; the pair still lands within a tenth of a Hz of the prior-free answer.
  const ch = withSplits(TYRE_CAR, 6, 0.513);
  const flat = M.fitTyreHz({ ...ch });
  if (Math.abs(flat.hz - 6) > 0.15) throw new Error(`6 Hz fits ${flat.hz.toFixed(2)}`);
});
t('readings no tyre can explain still flag the edge and the misfit', () => {
  const ch = withSplits(TYRE_CAR, 4.7, 0.513);
  const fit = M.fitTyreHz({ ...ch, measuredTyreBal1: 0.80, measuredTyreBal2: 0.24 });
  if (!fit.atBound || !fit.misfit) throw new Error(`atBound ${fit.atBound}, misfit ${fit.misfit}`);
});
t('splitBandOf: an unread row\'s band holds what any plausible tyre would read; the other row narrows it', () => {
  const nat = { ...TYRE_CAR };
  const wide = M.splitBandOf(nat, 0, 2.5, 4.5);
  const seed = gameShows(nat, M.TYRE_HZ, 0.51, 2.5, 4.5);
  if (!(wide[0] < seed && seed < wide[1])) throw new Error(`seed ${seed} outside ${wide}`);
  if (!(wide[1] - wide[0] > 0.08)) throw new Error(`prior band only ${wide[1] - wide[0]} wide`);
  const ch = withSplits(TYRE_CAR, 4.7, 0.513);
  const loo = M.splitBandOf(ch, 0, 2.5, 4.5);
  if (!(loo[1] - loo[0] < (wide[1] - wide[0]) / 3)) throw new Error(`the other row did not narrow it: ${loo}`);
  const v = ch.measuredTyreBal1;
  if (v < loo[0] - M.ARB_READ_HALF_STEP || v > loo[1] + M.ARB_READ_HALF_STEP) throw new Error(`a consistent reading ${v} outside ${loo}`);
  // the band leaves row 0 out: a typo there doesn't drag its own band along
  const typo = { ...ch, measuredTyreBal1: v - 0.1 };
  near(M.splitBandOf(typo, 0, 2.5, 4.5)[0], loo[0], 1e-12, 'band moved with its own reading');
  if (!(typo.measuredTyreBal1 < loo[0] - M.ARB_READ_HALF_STEP)) throw new Error('typo inside the band');
  if (M.splitBandOf({ ...ch, measuredNatBal: null }, 0, 2.5, 4.5) !== null) throw new Error('band without NAT BAL');
});
t('tyreSplitSdOf reproduces PHYSICS.md\'s split table for the 315/360 car', () => {
  // ±0.15 / ±0.09 / ±0.07 Hz at a 4.7 Hz tyre, mirrored pairs, 2dp readings
  near(M.tyreSplitSdOf(TYRE_CAR, 4.7, 3.5, [[2.5, 3.5], [3.5, 2.5]]), 0.15, 0.01, '2.5/3.5');
  near(M.tyreSplitSdOf(TYRE_CAR, 4.7, 3.5, [[2.5, 4.5], [4.5, 2.5]]), 0.09, 0.01, '2.5/4.5');
  near(M.tyreSplitSdOf(TYRE_CAR, 4.7, 3.5, [[2.0, 5.0], [5.0, 2.0]]), 0.07, 0.01, '2.0/5.0');
  if (M.tyreSplitSdOf(TYRE_CAR, 4.7, 3.5, [[3.5, 3.5]]) !== Infinity) throw new Error('equal springs pin the tyre');
});
t('the memo never serves a fit for different readings', () => {
  const a = withSplits(TYRE_CAR, 4.7, 0.513), b = { ...a, measuredTyreBal1: a.measuredTyreBal1 + 0.02 };
  const fa = M.tyreFitOf(a).hz, fb = M.tyreFitOf(b).hz;
  if (fa === fb) throw new Error('same fit for different readings');
  near(M.tyreFitOf({ ...a }).hz, fa, 1e-12, 'a copy of the first');
});
t('a measured ARB scale goes RE-MEASURE when the tyre moves, and not before', () => {
  const scaled = { ...TYRE_CAR, useMeasuredArbClick: true, measuredArbClick: 747, measuredArbNat: 0.51, measuredArbNatHz: 3.5 };
  if (M.arbScaleStale(scaled)) throw new Error('stale with nothing changed');
  const split = withSplits(scaled, 4.7, 0.513);
  split.measuredNatBal = 0.51;
  if (!M.arbTyreStale(split) || !M.arbScaleStale(split)) throw new Error('not stale after splits');
  if (M.arbScaleStale({ ...split, measuredArbTyreHz: M.tyreHzOf(split) })) throw new Error('stale after refitting on the new tyre');
  if (M.arbScaleStale({ ...split, measuredArbNat: null })) throw new Error('a legacy scale (no fingerprint) flagged');
});

console.log('\n── MEASURE bars at 1 (the anchor counts them) ──');
t('a probe at bars 1/1 on step 1\'s springs reads the step 1 reading, at any candidate scale', () => {
  const ch = { ...M.DEF_CH, weight: 1747, frontBias: 40, trackF: 1.605, trackR: 1.54, tyreF: '245/30R18', tyreR: '335/25R18',
    useMeasuredNatBal: true, measuredNatBal: 0.63, measuredNatBalHz: 2.26 };
  for (const [sF, sR] of [[200, 200], [377, 408], [900, 600]])
    near(M.arbProbeBalOf(ch, 2.26, 1, 1)(sF, sR), 0.63, 1e-9, `scales ${sF}/${sR}`);
  // and the unmeasured prediction carries the same click: bars at 0 would read differently
  const [kF, kR] = M.natAnchorRsOf(ch, 2.2, 540, 540);
  if (!(kF > M.natAnchorRsOf(ch, 2.2, 0, 0)[0])) throw new Error('anchor has no bar term');
  if (M.MEASURE_BAR_CLICKS !== 1) throw new Error(`MEASURE_BAR_CLICKS ${M.MEASURE_BAR_CLICKS}`);
});
// The 1747 lb Ultima that showed the bias: MEAS. NAT BAL 0.63 at 2.26 Hz, splits 2.26/4.1 → 0.79 and
// 5.03/1.85 → 0.32, and the step-2 readings its stored 377/408 scale implied. The game showed 0.70 at
// bars 1/20.4 and 0.71 at 1/27.6 on its tune; the old anchor (bars at 0) put 1/27.6 at 0.703.
const ULTIMA = { ...M.DEF_CH, weight: 1747, frontBias: 40, trackF: 1.605, trackR: 1.54, tyreF: '245/30R18', tyreR: '335/25R18',
  useMeasuredNatBal: true, measuredNatBal: 0.63, measuredNatBalHz: 2.26,
  measuredTyreHzF1: 2.26, measuredTyreHzR1: 4.1, measuredTyreBal1: 0.79, measuredTyreHzF2: 5.03, measuredTyreHzR2: 1.85, measuredTyreBal2: 0.32 };
t('the Ultima: refitted with the bars counted, its tune reads what the game showed', () => {
  const fit = M.fitArbScalesStable(ULTIMA, 2.26, M.arbProbesOf(65), [0.739, 0.591, 0.469, 0.600]);
  const ch = M.withArbScale(ULTIMA, Math.round(fit.sF), fit.split ? Math.round(fit.sR) : null);
  if (M.tyreFitOf(ch).misfit) throw new Error('split readings misfit');
  // the tune's springs, 274.5 / 607.0 lb/in, front bar at 1
  const sp = (k, tr) => k * M.LB_IN_TO_NM * tr * tr / 2;
  const at = r => M.displayRsBalance(ch, sp(274.525, ch.trackF) + M.arbClickRsOf(ch, 'F'), sp(607.040, ch.trackR) + r * M.arbClickRsOf(ch, 'R'))
    + M.tireCorrOf(ch) + M.displayNatOffsetOf(ch);
  if (Math.round(at(20.4) * 100) !== 70) throw new Error(`1/20.4 reads ${at(20.4).toFixed(4)}, game showed 0.70`);
  if (!(at(27.6) > 0.704)) throw new Error(`1/27.6 reads ${at(27.6).toFixed(4)}, game showed 0.71`);
});
t('fitArbScalesStable: refitting on the scale it stored gives the same scale back', () => {
  const ch = ULTIMA;
  const P = M.arbProbesOf(65), R = [0.739, 0.591, 0.469, 0.600];
  const a = M.fitArbScalesStable(ch, 2.26, P, R);
  const stored = M.withArbScale(ch, Math.round(a.sF), a.split ? Math.round(a.sR) : null);
  const b = M.fitArbScalesStable(stored, 2.26, P, R);
  if (Math.round(b.sF) !== Math.round(a.sF) || Math.round(b.sR) !== Math.round(a.sR)) throw new Error(`${Math.round(a.sF)}/${Math.round(a.sR)} then ${Math.round(b.sF)}/${Math.round(b.sR)}`);
  if (M.arbTyreStale({ ...stored, measuredArbNat: 0.63, measuredArbNatHz: 2.26, measuredArbTyreHz: M.tyreHzOf(stored) })) throw new Error('stale on its own tyre');
});
t('fitArbScalesStable: the scale the car is on now never changes the answer', () => {
  // MEASURED refits on every edit, so the car arrives on whatever the last edit stored. In the
  // browser the same four readings once gave 375 from one path and 374 from another.
  const P = M.arbProbesOf(65), R = [0.74, 0.59, 0.47, 0.60];
  const key = c => { const f = M.fitArbScalesStable(c, 2.26, P, R); return Math.round(f.sF) + '/' + (f.split ? Math.round(f.sR) : '-'); };
  const want = key(ULTIMA);
  for (const [F, Rr] of [[369, null], [374, null], [375, null], [600, null], [300, 450]]) {
    const got = key(M.withArbScale(ULTIMA, F, Rr));
    if (got !== want) throw new Error(`on ${F}/${Rr}: ${got}, from scratch ${want}`);
  }
});

// ARB AUTO on the natural roll can hand the bars no budget at all (springs at or past the chassis's
// natural, offset 0). Forza turns that into a vanishing budget before MECH/CO-SOLVE; a physical mode
// kept it at 0, which skipped the Balance Target's budget growth. Spec 2026-12-08, "Balance targets
// that need more bar".
console.log('\n── AUTO at zero share under a Balance Target (beamng) ──');
{
  const solveB = feOver => {
    const ch = M.DEF_CH, fe = { ...M.DEF_FE, gameMode: 'beamng', arbMode: 'auto', arbAutoOffset: 0,
      rideStiffness: 3.0, rearHzMode: 'multiplier', rearHzMult: 1, ...feOver };
    return M.solveTune(ch, M.resolveFeEffective(ch, fe), 'beamng').tune;
  };
  t('MECH on AUTO at zero share still reaches the target', () => {
    const tune = solveB({ arbBalMode: 'mech', arbBalTarget: 0.06 });
    if (tune.arbAutoBudget !== 0) throw new Error(`AUTO's own budget ${tune.arbAutoBudget}, expected 0`);
    if (tune.arbAutoHeld !== true) throw new Error('budget not marked held by the target');
    if (!(tune.arbF + tune.arbR > 0)) throw new Error(`bars ${tune.arbF}/${tune.arbR}`);
    if (tune.mechBalClamped) throw new Error('target reported unreachable');
    near(tune.mechBalance, M.natDisplayOf(M.DEF_CH, 'beamng') + 0.06, 0.01, 'mechBalance');
  });
  t('MECH/CO-SOLVE on AUTO at zero share: bars stay finite near the springs\' own balance', () => {
    const bad = [];
    for (const arbBalMode of ['mech', 'coSolve']) for (let d = -0.1; d <= 0.1 + 1e-9; d += 0.005) {
      const tune = solveB({ arbBalMode, arbBalTarget: Math.round(d * 1000) / 1000 });
      if (!Number.isFinite(tune.arbF) || !Number.isFinite(tune.arbR) || tune.arbF < 0 || tune.arbR < 0)
        bad.push(`${arbBalMode} ${d.toFixed(3)}: ${tune.arbF}/${tune.arbR}`);
    }
    if (bad.length) throw new Error(bad.slice(0, 4).join('; '));
  });
}

console.log(`\n${pass + fail} tests: ${pass} passed, ${fail} failed\n`);
process.exit(fail ? 1 : 0);
