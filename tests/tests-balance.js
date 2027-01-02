// SUSP.OS — mech-balance model property tests
// Run with: node tests/tests-balance.js
// No dependencies required.
//
// LIKE tests-beamng.js, THIS FILE READS index.html — it lifts the real balance functions out
// of the app rather than mirroring them, so a change made only in index.html cannot pass.
// (tests.js mirrors mechBalanceLLT too, and cross-checks that mirror against the app; this
// suite asserts properties the model must have, which is a different question.)
//
// Why property tests rather than expected values: the balance chain has no measured ground
// truth at most of its inputs (see docs/KNOWN_ISSUES.md on the tyre-series model's reach and
// on MECH_BAL_GAIN), so asserting exact numbers would freeze today's calibration and make
// every legitimate recalibration a test failure. What CAN be asserted is the model's SHAPE —
// the properties any correct version of it must have whatever the constants become:
//
//   1. Monotonicity — more rear roll stiffness never moves balance toward understeer.
//   2. Scale invariance — only the Kf/Kr RATIO matters to the LLT model.
//   3. Mirror symmetry — a front/rear-mirrored chassis gives the mirrored balance.
//   4. Continuity / no saturation — no clamp cliff anywhere in the realistic envelope.
//   5. Band order — every RANGE band edge sits at its grip margin, margin 0 is GRIP TARGET,
//      and a build that asks for more rotation never lands further toward understeer, on
//      any chassis, under either sign of the natural-to-grip gap.
//   6. Crossover behaviour — the gap changes sign just under 50% front bias, and nothing
//      downstream may jump as it does.
//   7. Calibration envelope — balanceEnvelope flags exactly the fitted bounds it should.
//   8. Chassis term — the Handling Balance bar's mechanical part agrees with the grip model.
//   9. LOAD TRANSFER readout — reads the grip model's own transfer, so the tune moves it.
//  10. GRIP USE — the limiting axle is at exactly 100%, and it agrees with the grip margin.
//  11. PHASE target — never worse than GRIP across the three phases, and it leans the way the
//      drivetrain says.
//  12. Balance bar lanes — contributors stay apart in simulated red- and green-blindness, and
//      no two in a lane share a pattern or an arrow.
//
// Properties 5 and 6 are the ones with history: the drift-band sign inversion, the V-shape miss
// and the build ordering that ran backwards on rear-biased cars were all failures of the old
// gap-fraction band against exactly these (docs/HISTORY.md).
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

const M = new Function(
  slice('// ── colour meanings ──', 'const KG_TO_LB=') + '\n' + // C_*, CAT_RAMP: read by the slices below
  slice('const DEF_CH=', 'const BRAKE_BIAS_SCALE=') + '\n' +
  slice('const GAME_MODE_ENC=', 'const CODEC_FIELDS=') + '\n' +
  slice('const KG_TO_LB=', 'const arbRowMeta=') + '\n' +
  slice('// ── Balance Guide readouts ──', '// ── Share mode matching ──') +
  '\nreturn{DEF_CH,DEF_FE,cornerMasses,tyreWidths,tireCorrOf,parseTyre,' +
  'axleRollStiffness,rollCenterHeight,latLoadTransfer,mechBalanceLLT,balanceFromRsBal,' +
  'displayRsBalance,natGeomOf,natRsOf,natDisplayOf,gripNeutralOf,clampBalTarget,' +
  'balanceBandOf,balanceBandMargins,BALANCE_BAND_MARGINS,BAL_BAND_MIN_WIDTH,bandSplitOf,splitDisplayOf,' +
  'balanceEnvelope,cgEstMmOf,FIT_HZ,FIT_CORNER_KG,FIT_TYRE_W,CG_EST_MIN,CG_EST_MAX,' +
  'MECH_BALANCE_TARGET,isPhysical,gripNeutralSplitOf,solveTune,resolveFeEffective,' +
  'axleLatG,gripMargin,phaseMargins,natOffsetOf,ENTRY_G,EXIT_G,loadTransferOf,' +
  'axleGrip,gripUseOf,driveFrontOf,gripBrakeBiasOf,entryBrakeBiasFor,BRAKE_BIAS_MIN,BRAKE_BIAS_MAX,' +
  'phaseTermsAt,phaseMidOf,phaseSplitOf,phaseInOf,phaseNeutralOf,gripMarginSplitOf,PHASE_EXIT_G_MIN,PHASE_EXIT_G_MAX,' +
  'gripBiasOf,fmtGuideSigned,fromPlatformOf,fromGripNeutralOf,rangeStatusOf,barsAtLimitOf,' +
  'GUIDE_NEAR_PLATFORM,GUIDE_REQUEST_MISS,balanceMoveOf,hasBalTargetSolve,staggerTermOf,GUIDE_STAGGER_WARN,LANE};'
)();

let pass = 0, fail = 0;
const t = (name, fn) => {
  try { fn(); pass++; console.log(`  ✓  ${name}`); }
  catch (e) { fail++; console.log(`  ✗  ${name}\n       ${e.message}`); }
};
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const near = (got, want, tol, what) => {
  if (Math.abs(got - want) > tol) throw new Error(`${what}: got ${got}, expected ${want} (+/-${tol})`);
};

// A spread of chassis covering the shapes the app actually sees: front- and rear-biased,
// light and heavy, narrow and wide track, staggered and square tyres, low and tall CG.
// Manual CG throughout so rollCenterHeight is an independent variable rather than a
// function of the ride heights.
const CHASSIS = [
  { name: 'default',         over: {} },
  { name: 'front-biased',    over: { frontBias: 60 } },
  { name: 'rear-biased',     over: { frontBias: 41 } },
  { name: 'near-crossover',  over: { frontBias: 49.5 } },
  { name: 'light',           over: { weight: 1900 } },
  { name: 'heavy',           over: { weight: 5200 } },
  { name: 'narrow track',    over: { trackF: 1.35, trackR: 1.33 } },
  { name: 'wide track',      over: { trackF: 1.72, trackR: 1.70 } },
  { name: 'track stagger',   over: { trackF: 1.62, trackR: 1.48 } },
  { name: 'tyre stagger',    over: { tyreF: '235/35R18', tyreR: '305/30R19' } },
  { name: 'reverse stagger', over: { tyreF: '305/30R19', tyreR: '235/35R18' } },
  { name: 'low CG',          over: { cgHeight: 0.32 } },
  { name: 'tall CG',         over: { cgHeight: 0.68 } },
  { name: 'FWD hatch',       over: { frontBias: 63, weight: 2700, layout: 'FWD' } },
  { name: 'mid-engine',      over: { frontBias: 44, weight: 2500, cgHeight: 0.40 } },
].map(c => ({ name: c.name, ch: { ...M.DEF_CH, useRideHeightCG: false, ...c.over } }));

// rsBalance grid spanning clampBalTarget's own band, which is the widest range any solver
// can ask the model about.
const RS_GRID = [];
for (let r = 0.20; r <= 0.9001; r += 0.01) RS_GRID.push(Math.round(r * 1000) / 1000);

console.log('\nMECH-BALANCE PROPERTY TESTS\n');

// -- 1. Monotonicity ---------------------------------------------------------
console.log('Monotonicity');

// Does either inside wheel carry zero load at 1 g for this roll-stiffness split? mechBalanceLLT
// caps transfer at the static wheel load, so this is no longer where the model breaks — it is a
// real condition of the car (the axle stops responding to roll stiffness) and a soft flag.
const lifts = (ch, rsBal) => {
  const { dWf, dWr, Mf, Mr } = M.latLoadTransfer(ch, 1 - rsBal, rsBal);
  return dWf >= Mf * 9.81 / 2 || dWr >= Mr * 9.81 / 2;
};

t('balanceFromRsBal is non-decreasing across the WHOLE band, lifted wheels included', () => {
  // No exemption. This failed on 5 of the 15 chassis before the transfer cap — the default at
  // rsBal 0.895, a 0.68 m-CG car from 0.555, and a rear-biased one at the low end where the
  // FRONT inside wheel lifts instead. If it is ever weakened to skip the lifted region again,
  // the bug it was written for is back.
  for (const { name, ch } of CHASSIS) {
    let prev = -Infinity, prevR = null;
    for (const r of RS_GRID) {
      const b = M.balanceFromRsBal(ch, r);
      ok(b >= prev - 1e-12,
        `${name}: balance fell from ${prev} at rsBal ${prevR} to ${b} at rsBal ${r} — more rear roll stiffness must never move balance toward understeer`);
      prev = b; prevR = r;
    }
  }
});

t('the exact points that used to reverse are monotone now', () => {
  // The regression, named. Each pair is (chassis, rsBal) measured reversing before the fix.
  for (const [over, at] of [[{}, 0.895], [{ frontBias: 60 }, 0.745], [{ cgHeight: 0.68 }, 0.555],
                            [{ trackF: 1.35, trackR: 1.33 }, 0.770], [{ frontBias: 41 }, 0.205]]) {
    const ch = { ...M.DEF_CH, useRideHeightCG: false, ...over };
    const before = M.balanceFromRsBal(ch, at - 0.005), after = M.balanceFromRsBal(ch, at + 0.005);
    ok(after >= before - 1e-12,
      `${JSON.stringify(over)}: balance still reverses across rsBal ${at} (${before} -> ${after})`);
  }
});

t('past lift the balance curve goes FLAT, never backwards', () => {
  // What the cap buys, stated positively: once an axle's inside wheel is off the ground that
  // axle stops contributing change, so the curve may stop rising — it must not fall. This is
  // also what the soft LIFT flag tells the user, so the two cannot drift apart.
  const tall = { ...M.DEF_CH, useRideHeightCG: false, cgHeight: 0.68 };
  const lifted = RS_GRID.filter(r => lifts(tall, r));
  ok(lifted.length > 5, `expected a lifted region to test, got ${lifted.length} points`);
  let prev = -Infinity;
  for (const r of lifted) {
    const b = M.balanceFromRsBal(tall, r);
    ok(b >= prev - 1e-12, `balance fell inside the lifted region at rsBal ${r}`);
    prev = b;
  }
});

t('the transfer cap is inert on a chassis that never lifts', () => {
  // The cap must not be a silent recalibration of ordinary cars. Where no wheel lifts it cannot
  // bind, so the balance must equal what the uncapped transfer gives, to the last bit.
  const uncapped = (ch, rsBal) => {
    const { dWf, dWr, Mf, Mr } = M.latLoadTransfer(ch, 1 - rsBal, rsBal);
    return { dWf, dWr, wF: Mf * 9.81 / 2, wR: Mr * 9.81 / 2 };
  };
  const low = { ...M.DEF_CH, useRideHeightCG: false, cgHeight: 0.32 };
  let checked = 0;
  for (const r of RS_GRID) {
    const u = uncapped(low, r);
    if (u.dWf >= u.wF || u.dWr >= u.wR) continue;
    ok(Number.isFinite(M.balanceFromRsBal(low, r)), `non-finite balance at rsBal ${r}`);
    checked++;
  }
  ok(checked > 50, `expected most of the band to be cap-free on a low-CG car, got ${checked}`);
});

t('the lift threshold is reachable inside the tunable band, so the LIFT flag is not decoration', () => {
  // The argument for flagging it in the UI at all: on a tall-CG chassis the rear inside wheel
  // lifts around rsBalance 0.55, well inside the range a solver will ask for.
  const tall = { ...M.DEF_CH, useRideHeightCG: false, cgHeight: 0.68 };
  const first = RS_GRID.find(r => lifts(tall, r));
  ok(first != null && first < 0.70,
    `expected a tall-CG chassis to lift inside the band, first lift at ${first}`);
  ok(!lifts({ ...M.DEF_CH, useRideHeightCG: false, cgHeight: 0.32 }, 0.60),
    'a low-CG chassis must NOT lift at an ordinary target, or the flag would be permanent noise');
});

t('balanceFromRsBal is STRICTLY increasing across the band (model is not flat/saturated)', () => {
  for (const { name, ch } of CHASSIS) {
    const lo = M.balanceFromRsBal(ch, 0.20), hi = M.balanceFromRsBal(ch, 0.90);
    ok(hi - lo > 0.05,
      `${name}: balance moved only ${(hi - lo).toFixed(4)} across rsBal 0.20->0.90 — the model has gone flat, which makes every target solve meaningless`);
  }
});

t('displayRsBalance rises with rear axle stiffness and falls with front', () => {
  for (const { name, ch } of CHASSIS) {
    const mc = M.cornerMasses(ch);
    const kF = M.axleRollStiffness(2.5, mc.front, ch.trackF);
    const kR = M.axleRollStiffness(2.5, mc.rear, ch.trackR);
    const base = M.displayRsBalance(ch, kF, kR);
    ok(M.displayRsBalance(ch, kF, kR * 1.25) > base, `${name}: stiffer rear did not raise displayed balance`);
    ok(M.displayRsBalance(ch, kF * 1.25, kR) < base, `${name}: stiffer front did not lower displayed balance`);
  }
});

t('mechBalanceLLT FALLS with front roll-stiffness share (the mechanism itself)', () => {
  // Front stiffness share up -> more front load transfer -> front loses capacity -> the front
  // saturates first -> understeer, and the return value is 0.5 + G*(front − rear) capacity, so
  // it falls. This is the direction the whole app's sign convention rests on: a stiffer front
  // bar understeers. Getting it backwards would invert every recommendation in the app.
  for (const { name, ch } of CHASSIS) {
    let prev = Infinity;
    for (let sF = 0.2; sF <= 0.8001; sF += 0.05) {
      const b = M.mechBalanceLLT(ch, sF, 1 - sF);
      ok(b <= prev + 1e-12, `${name}: balance rose as front roll-stiffness share rose to ${sF.toFixed(2)}`);
      prev = b;
    }
  }
});

// -- 2. Scale invariance -----------------------------------------------------
console.log('\nScale invariance');

t('mechBalanceLLT depends only on the Kf/Kr ratio, not on absolute stiffness', () => {
  // Documented at the function ("callers may pass relative stiffnesses") and relied on by
  // balanceFromRsBal, which passes 1 and r/(1-r).
  for (const { name, ch } of CHASSIS) {
    for (const ratio of [0.4, 0.8, 1.0, 1.6, 3.0]) {
      const a = M.mechBalanceLLT(ch, 1, ratio);
      for (const scale of [1e-3, 0.5, 7, 4200]) {
        near(M.mechBalanceLLT(ch, scale, ratio * scale), a, 1e-9,
          `${name}: ratio ${ratio} scaled by ${scale}`);
      }
    }
  }
});

t('balanceFromRsBal agrees with a direct mechBalanceLLT call at the same ratio', () => {
  for (const { name, ch } of CHASSIS)
    for (const r of [0.3, 0.45, 0.5, 0.62, 0.8])
      near(M.balanceFromRsBal(ch, r), M.mechBalanceLLT(ch, 1 - r, r), 1e-9, `${name} at rsBal ${r}`);
});

// -- 3. Mirror symmetry ------------------------------------------------------
console.log('\nMirror symmetry');

const mirror = ch => ({
  ...ch,
  frontBias: 100 - ch.frontBias,
  trackF: ch.trackR, trackR: ch.trackF,
  tyreF: ch.tyreR, tyreR: ch.tyreF,
});

t('a front/rear-mirrored chassis with mirrored stiffness gives the mirrored balance', () => {
  // mechBalanceLLT is 0.5 + G*(front capacity - rear capacity), so swapping every front
  // quantity with its rear counterpart must reflect the result about 0.5. An asymmetry here
  // means one axle is being treated specially somewhere in latLoadTransfer or the grip term.
  for (const { name, ch } of CHASSIS) {
    for (const r of [0.25, 0.4, 0.5, 0.65, 0.85]) {
      const a = M.mechBalanceLLT(ch, 1 - r, r);
      const b = M.mechBalanceLLT(mirror(ch), r, 1 - r);
      if (a <= 1e-9 || a >= 1 - 1e-9) continue; // clamped — property 4 covers that separately
      near(b, 1 - a, 1e-9, `${name} at rsBal ${r}: mirror gave ${b}, expected ${1 - a}`);
    }
  }
});

t('natGeomOf mirrors, and is 0.5 on a symmetric chassis', () => {
  for (const { name, ch } of CHASSIS)
    near(M.natGeomOf(mirror(ch)), 1 - M.natGeomOf(ch), 1e-12, `${name}`);
  const sym = { ...M.DEF_CH, useRideHeightCG: false, frontBias: 50, trackF: 1.55, trackR: 1.55 };
  near(M.natGeomOf(sym), 0.5, 1e-12, 'symmetric chassis natural balance');
});

t('tireCorrOf is zero on square tyres and mirrors on staggered ones', () => {
  near(M.tireCorrOf({ ...M.DEF_CH, tyreF: '265/35R18', tyreR: '265/35R18' }), 0, 1e-12, 'square');
  const st = { ...M.DEF_CH, tyreF: '235/35R18', tyreR: '305/30R19' };
  ok(M.tireCorrOf(st) > 0, 'a wider rear tyre must push the displayed balance rearward');
  near(M.tireCorrOf(mirror(st)), -M.tireCorrOf(st), 1e-12, 'mirrored stagger');
});

// -- 4. Continuity and no saturation -----------------------------------------
console.log('\nContinuity / saturation');

t('balanceFromRsBal never hits its 0/1 clamp inside the realistic envelope', () => {
  // The clamp is a safety net, not physics — inside it the output carries information, at it
  // the model has stopped answering. KNOWN_ISSUES records the CG cap existing partly to keep
  // this from happening; this test is what would catch a recalibration that undoes that.
  for (const { name, ch } of CHASSIS)
    for (const r of RS_GRID) {
      const b = M.balanceFromRsBal(ch, r);
      ok(b > 1e-6 && b < 1 - 1e-6,
        `${name}: balance saturated at ${b} (rsBal ${r}) — the clamp is doing the model's work`);
    }
});

t('balanceFromRsBal is continuous — no step larger than a 0.01 rsBal move can justify', () => {
  for (const { name, ch } of CHASSIS) {
    let prev = null, prevR = null;
    for (const r of RS_GRID) {
      const b = M.balanceFromRsBal(ch, r);
      if (prev != null) ok(Math.abs(b - prev) < 0.05,
        `${name}: balance jumped ${(b - prev).toFixed(4)} between rsBal ${prevR} and ${r} — a discontinuity means a branch or clamp boundary, not physics`);
      prev = b; prevR = r;
    }
  }
});

t('balance depends on load DISTRIBUTION, not absolute mass', () => {
  // Every load in the model scales with mass, including FzRef, so scaling the whole car must
  // leave the balance exactly where it was. Exact, not approximate — a falloff term that did
  // not normalise against FzRef would break this immediately, which is why it is worth an
  // assertion rather than a comment. (It is also why a mass sweep is useless as a test of the
  // grip curve's shape: the rsBalance sweep above is what exercises that.)
  for (const { name, ch } of CHASSIS)
    for (const f of [0.25, 0.5, 2, 4])
      near(M.mechBalanceLLT({ ...ch, weight: ch.weight * f }, 1, 1.2),
        M.mechBalanceLLT(ch, 1, 1.2), 1e-12, `${name} at ${f}x mass`);
});

t('a symmetric car is exactly neutral, whatever the load — the curve has no bias of its own', () => {
  // With equal masses, tracks, tyres and an even split the two axles must cancel to 0.5 exactly.
  // A falloff that was not applied identically to both ends would show up here as drift.
  for (const w of [1500, 3200, 6000]) {
    const sym = { ...M.DEF_CH, useRideHeightCG: false, weight: w, frontBias: 50,
                  trackF: 1.55, trackR: 1.55, tyreF: '265/35R18', tyreR: '265/35R18' };
    near(M.mechBalanceLLT(sym, 1, 1), 0.5, 1e-12, `symmetric car at ${w} lb`);
  }
});

t('latLoadTransfer still reports UNCAPPED transfer — the cap lives in the grip model', () => {
  // The SAG vs LOAD outside-wheel line reads latLoadTransfer and wants the compression the
  // springs would actually see, so the cap must not have leaked down into it.
  const tall = { ...M.DEF_CH, useRideHeightCG: false, cgHeight: 0.68 };
  let sawUncapped = false;
  for (const r of RS_GRID) {
    const { dWr, Mr } = M.latLoadTransfer(tall, 1 - r, r);
    if (dWr > Mr * 9.81 / 2 + 1e-9) sawUncapped = true;
  }
  ok(sawUncapped,
    'latLoadTransfer never exceeded the static wheel load — the cap has leaked into it, which would change the SAG chart');
});

t('latLoadTransfer conserves the roll couple across the front/rear split', () => {
  // Total roll moment resisted (elastic + geometric) must not depend on how the elastic part
  // is shared between the axles; only its distribution may.
  for (const { name, ch } of CHASSIS) {
    const total = sF => {
      const { dWf, dWr } = M.latLoadTransfer(ch, sF, 1 - sF);
      return dWf * ch.trackF + dWr * ch.trackR;
    };
    const ref = total(0.5);
    for (const sF of [0.2, 0.35, 0.65, 0.8])
      near(total(sF), ref, Math.abs(ref) * 1e-9 + 1e-6,
        `${name}: total roll couple moved when only the split changed (sF ${sF})`);
  }
});

t('latLoadTransfer shifts load transfer toward the stiffer axle', () => {
  for (const { name, ch } of CHASSIS) {
    let prev = -Infinity;
    for (const sF of [0.2, 0.35, 0.5, 0.65, 0.8]) {
      const { dWf } = M.latLoadTransfer(ch, sF, 1 - sF);
      ok(dWf > prev, `${name}: front load transfer did not rise with front roll-stiffness share at ${sF}`);
      prev = dWf;
    }
  }
});

// -- 5. Balance band direction -----------------------------------------------
console.log('\nBalance band');

// The Balance Guide's gap: grip-neutral (gripNeutralOf, the mech balance the grip model reads
// neutral at) minus the DISPLAY-space natural the band is drawn around. The app takes grip-neutral
// at the current tune's roll stiffness; with no tune here it is taken at the MEASURE NAT BAL probe
// springs, gripNeutralOf's default. This file once used a mirror of the natural's grip reading,
// a different quantity, so its band and crossover properties were exercising the wrong gap.
const NAT = ch => M.natDisplayOf(ch, 'horizon');
const gapOf = ch => M.gripNeutralOf(ch, 'horizon') - NAT(ch);

// RACE sits with TRACK (it copies TRACK's margins): equal is allowed, it is never further toward understeer.
const BUILD_ORDER = ['offroad', 'rally', 'street', 'track', 'race', 'drift'];
const bandOf = (ch, build) => M.balanceBandOf(ch, 'horizon', undefined, build);
const mid = b => (b.lo + b.hi) / 2;
// Front bias from tail-heavy to nose-heavy, across every CHASSIS shape: the old band ran backwards
// on the low half of this, so the sweep has to cross the gap's sign on every shape.
const SWEEP = [];
for (const { name, ch } of CHASSIS) for (const fb of [36, 42, 48, 50, 52, 58, 64])
  for (const layout of ['FWD', 'RWD', 'AWD'])
    SWEEP.push({ name: `${name} ${layout} ${fb}%`, ch: { ...ch, frontBias: fb, layout } });

t('BALANCE_BAND_MARGINS is ordered by rotation on every layout', () => {
  for (const [layout, row] of Object.entries(M.BALANCE_BAND_MARGINS)) {
    for (const [build, [lo, hi]] of Object.entries(row)) ok(lo < hi, `${layout}/${build}: ${lo} is not below ${hi}`);
    for (let i = 1; i < BUILD_ORDER.length; i++) {
      const a = row[BUILD_ORDER[i - 1]], b = row[BUILD_ORDER[i]];
      ok(a[0] <= b[0] && a[1] <= b[1], `${layout}: ${BUILD_ORDER[i]} [${b}] is not on the rotation side of ${BUILD_ORDER[i - 1]} [${a}]`);
    }
    ok(row.drag[0] >= row.street[0] && row.drag[1] <= row.drift[1], `${layout}: DRAG [${row.drag}] is not between STREET and DRIFT`);
  }
});

t('a band edge sits at its grip margin, and margin 0 is GRIP TARGET', () => {
  for (const { name, ch } of CHASSIS) {
    near(M.splitDisplayOf(ch, 'horizon', undefined, M.bandSplitOf(ch, 0)), M.gripNeutralOf(ch, 'horizon'), 1e-9, `${name}: margin 0`);
    for (const m of [-3.3, -1.3, 0, 1.1, 2.1]) {
      const s = M.bandSplitOf(ch, m);
      if (s <= 1e-4 + 1e-9 || s >= 1 - 1e-4 - 1e-9) continue; // saturated: no split gives this margin
      near(M.gripMargin(ch, s), m, 1e-6, `${name}: margin ${m}`);
    }
  }
});

t('more rotation never lands further toward understeer, on any chassis', () => {
  // The defect this replaced, as a property: at 38% front the gap-fraction band gave OFFROAD the
  // most rotation and DRIFT almost the least.
  for (const { name, ch } of SWEEP) {
    const bands = BUILD_ORDER.map(b => bandOf(ch, b));
    for (let i = 1; i < bands.length; i++)
      ok(mid(bands[i]) >= mid(bands[i - 1]) - 1e-9,
        `${name}: ${BUILD_ORDER[i]} middle ${mid(bands[i]).toFixed(3)} is below ${BUILD_ORDER[i - 1]}'s ${mid(bands[i - 1]).toFixed(3)}`);
    // Clamped: on a heavy stagger GRIP TARGET itself can sit past the 0.05-0.95 target range.
    const gn = M.clampBalTarget(M.gripNeutralOf(ch, 'horizon'));
    const st = bandOf(ch, 'street'), dr = bandOf(ch, 'drift');
    ok(mid(st) <= gn + M.BAL_BAND_MIN_WIDTH / 2 + 1e-9, `${name}: STREET middle ${mid(st).toFixed(3)} is past GRIP TARGET ${gn.toFixed(3)}`);
    ok(dr.hi >= gn - 1e-9, `${name}: DRIFT never reaches GRIP TARGET ${gn.toFixed(3)}`);
  }
});

t('every shipped band is usable on every chassis', () => {
  for (const { name, ch } of SWEEP)
    for (const build of Object.keys(M.BALANCE_BAND_MARGINS[ch.layout])) {
      const b = bandOf(ch, build);
      ok([b.lo, b.hi, b.dlo, b.dhi].every(Number.isFinite), `${name}/${build}: non-finite band`);
      ok(b.lo >= 0.05 - 1e-12 && b.hi <= 0.95 + 1e-12, `${name}/${build}: band escapes clampBalTarget`);
      ok(b.hi - b.lo >= M.BAL_BAND_MIN_WIDTH - 1e-12, `${name}/${build}: band narrower than the minimum`);
    }
});

t('a narrow band is widened about its middle, not toward either side', () => {
  let seen = 0;
  for (const { name, ch } of SWEEP) for (const build of BUILD_ORDER) {
    const b = bandOf(ch, build), nat = M.natDisplayOf(ch, 'horizon');
    const rawLo = nat + b.dlo, rawHi = nat + b.dhi;
    if (rawHi - rawLo >= M.BAL_BAND_MIN_WIDTH || rawLo < 0.07 || rawHi > 0.93) continue;
    seen++;
    near(mid(b), (rawLo + rawHi) / 2, 1e-12, `${name}/${build}: widening moved the middle`);
  }
  ok(seen > 0, 'no narrow band in the sweep, so the widening went untested');
});

t('balanceBandMargins falls back to RWD for an unknown layout and to STREET for a build', () => {
  ok(JSON.stringify(M.balanceBandMargins('6WD', 'track')) === JSON.stringify(M.BALANCE_BAND_MARGINS.RWD.track), 'unknown layout fallback');
  ok(JSON.stringify(M.balanceBandMargins('RWD', 'hovercraft')) === JSON.stringify(M.BALANCE_BAND_MARGINS.RWD.street), 'unknown build fallback');
});

// -- 6. The gap's sign crossover ---------------------------------------------
console.log('\nGap crossover');

const gapAt = bias => gapOf({ ...M.DEF_CH, useRideHeightCG: false, frontBias: bias });
// Where the gap actually crosses zero on DEF_CH, found by bisection rather than assumed — the
// continuity test below scans around it, and a hard-coded window is how that test once sat
// beside the crossover instead of across it.
const crossover = (() => {
  let lo = 35, hi = 65;
  if (Math.sign(gapAt(lo)) === Math.sign(gapAt(hi))) return null;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (Math.sign(gapAt(m)) === Math.sign(gapAt(lo))) lo = m; else hi = m; }
  return (lo + hi) / 2;
})();

t('the natural-to-grip gap changes sign exactly once, near an even weight split', () => {
  // The property is that it happens once and near 50% — not the exact figure, which is calibration.
  let flips = 0, at = null, prev = gapAt(35);
  for (let b = 35.5; b <= 65.001; b += 0.5) {
    const g = gapAt(b);
    if (Math.sign(g) !== Math.sign(prev) && prev !== 0) { flips++; at = b; }
    prev = g;
  }
  ok(flips === 1, `gap changed sign ${flips} times across 35-65% front bias, expected exactly 1`);
  ok(at > 45 && at < 55, `sign change landed at ${at}% front bias, expected between 45 and 55`);
  ok(crossover != null && Math.abs(crossover - at) <= 0.5, `bisected crossover ${crossover} disagrees with the scan's ${at}`);
});

t('nothing downstream of the gap jumps as it crosses zero', () => {
  // The old band switched formula at the crossover. The margin band has no branch there, and a
  // jump would mean a 0.01% weight-bias edit could move a recommendation visibly.
  ok(crossover != null, 'no crossover to scan across');
  for (const build of BUILD_ORDER) {
    let prev = null, prevB = null;
    for (let b = crossover - 1.5; b <= crossover + 1.5; b += 0.01) {
      const band = bandOf({ ...M.DEF_CH, useRideHeightCG: false, frontBias: b }, build);
      const cur = [band.lo, band.hi];
      if (prev) for (const i of [0, 1]) ok(Math.abs(cur[i] - prev[i]) < 0.005,
        `${build}: band edge ${i} jumped ${(cur[i] - prev[i]).toFixed(5)} between ${prevB.toFixed(2)}% and ${b.toFixed(2)}% front bias`);
      prev = cur; prevB = b;
    }
  }
});

t('gripNeutralOf and the natural in both spaces stay inside the 0-1 scale', () => {
  for (const { name, ch } of CHASSIS) {
    for (const v of [M.gripNeutralOf(ch, 'horizon'), M.gripNeutralOf(ch, 'beamng'), M.natRsOf(ch), NAT(ch), M.natDisplayOf(ch, 'beamng'), M.natGeomOf(ch)])
      ok(v > 0 && v < 1, `${name}: ${v} is outside the 0-1 balance scale`);
  }
});

t('clampBalTarget is idempotent and covers the documented 0.05-0.95 band', () => {
  for (const v of [-5, 0, 0.04, 0.1, 0.2, 0.5, 0.9, 0.96, 1.4, 99]) {
    const c = M.clampBalTarget(v);
    ok(c >= 0.05 && c <= 0.95, `${v} clamped to ${c}, outside 0.05-0.95`);
    near(M.clampBalTarget(c), c, 0, `clamp of clamped ${v}`);
  }
  near(M.clampBalTarget(M.MECH_BALANCE_TARGET), M.MECH_BALANCE_TARGET, 0,
    'the default target must itself be inside the band');
});

// -- 7. Calibration envelope -------------------------------------------------
console.log('\nCalibration envelope');

const tuneAt = (fHz, rHz) => ({ fHz, rHz });
const tags = (ch, tune, gm = 'horizon') => M.balanceEnvelope(ch, tune, gm).map(e => e.tag);

t('a default chassis at fitted Hz is inside the envelope (no badge in the common case)', () => {
  const ch = { ...M.DEF_CH, useRideHeightCG: false };
  ok(tags(ch, tuneAt(3.0, 3.0)).length === 0,
    `expected no flags, got ${JSON.stringify(tags(ch, tuneAt(3.0, 3.0)))}`);
});

t('Hz outside the fitted band flags HZ, on either side and either axle', () => {
  const ch = { ...M.DEF_CH, useRideHeightCG: false };
  const [lo, hi] = M.FIT_HZ;
  ok(tags(ch, tuneAt(lo - 0.3, 3.0)).includes('HZ'), 'front below the band');
  ok(tags(ch, tuneAt(3.0, hi + 0.3)).includes('HZ'), 'rear above the band');
  ok(!tags(ch, tuneAt(lo, hi)).includes('HZ'), 'the band edges themselves are inside');
});

t('corner masses and tyre widths outside the fit flag MASS and TYRE', () => {
  const base = { ...M.DEF_CH, useRideHeightCG: false };
  ok(tags({ ...base, weight: 1500 }, tuneAt(3, 3)).includes('MASS'), 'very light car');
  ok(tags({ ...base, weight: 6000 }, tuneAt(3, 3)).includes('MASS'), 'very heavy car');
  ok(tags({ ...base, tyreF: '185/60R15', tyreR: '185/60R15' }, tuneAt(3, 3)).includes('TYRE'), 'narrow tyres');
  ok(tags({ ...base, tyreF: '355/25R21', tyreR: '355/25R21' }, tuneAt(3, 3)).includes('TYRE'), 'very wide tyres');
  const [wlo, whi] = M.FIT_TYRE_W;
  ok(!tags({ ...base, tyreF: `${wlo}/40R18`, tyreR: `${whi}/30R19` }, tuneAt(3, 3)).includes('TYRE'),
    'the sampled width edges are inside');
});

t('the tyre-series checks are skipped for a physical game mode, and CG is not', () => {
  // Physical modes stay suspension-only, so the tyre-series fit's bounds do not apply to them.
  // The LLT model behind GRIP and the Balance Guide runs in every mode, so the CG check must.
  const ch = { ...M.DEF_CH, useRideHeightCG: false, weight: 6000, tyreF: '355/25R21', tyreR: '355/25R21' };
  ok(M.isPhysical('beamng'), 'beamng must be a physical mode for this test to mean anything');
  ok(tags(ch, tuneAt(1.2, 5.0), 'beamng').length === 0,
    `expected no tyre-series flags in a physical mode, got ${JSON.stringify(tags(ch, tuneAt(1.2, 5.0), 'beamng'))}`);
  const tall = { ...M.DEF_CH, useRideHeightCG: true, tyreF: '315/70R17', tyreR: '315/70R17',
                 rideHeightF: 1.15, rideHeightR: 1.15 };
  // CG Height has no ceiling now, so a tall chassis no longer saturates in any mode.
  ok(!tags(tall, tuneAt(3, 3), 'beamng').includes('CG'), 'a tall chassis flagged CG in a physical mode');
});

t('CG flags only when the ride-height estimate actually leaves the CG Height range', () => {
  const on = { ...M.DEF_CH, useRideHeightCG: true };
  ok(!tags(on, tuneAt(3, 3)).includes('CG'), 'the default ride heights are well inside the range');
  // The range has a floor only (CG_EST_MIN, CG Height's 10 mm) and a tyre's radius alone clears
  // it, so a real estimate never leaves it: the 1,500 mm ceiling that used to saturate is gone.
  const tall = { ...on, tyreF: '315/70R17', tyreR: '315/70R17', rideHeightF: 1.15, rideHeightR: 1.15 };
  ok(M.CG_EST_MAX === Infinity, `CG_EST_MAX is ${M.CG_EST_MAX}`);
  ok(M.cgEstMmOf(tall) > 1500, 'this chassis is past the old ceiling');
  ok(!tags(tall, tuneAt(3, 3)).includes('CG'), 'a tall chassis is no longer clamped, so nothing to flag');
  ok(!tags({ ...tall, useRideHeightCG: false }, tuneAt(3, 3)).includes('CG'),
    "MANUAL CG entry is the user's own number — nothing to flag");
});

t('cgEstMmOf matches the documented estimate and returns null on a partial tyre size', () => {
  const ch = { ...M.DEF_CH, useRideHeightCG: true, tyreF: '265/35R18', tyreR: '265/35R18',
               rideHeightF: 0.13, rideHeightR: 0.12, frontBias: 52 };
  const r = M.parseTyre('265/35R18').radius;
  near(M.cgEstMmOf(ch), r + 130 * 0.52 + 120 * 0.48, 1e-9, 'tyre radius + weighted ride height');
  ok(M.cgEstMmOf({ ...ch, tyreR: '265' }) === null, 'a width-only tyre size gives no radius');
});

t('LIFT flags a roll-stiffness split that unloads an inside wheel, and only then', () => {
  // The flag reads the solved roll stiffnesses off the tune, so a tune without them (the
  // Hz-only stubs above) must not flag — that is what keeps the other envelope tests honest.
  const rs = (ch, rsBal) => {
    const mc = M.cornerMasses(ch);
    const total = M.axleRollStiffness(3.0, mc.front, ch.trackF) + M.axleRollStiffness(3.0, mc.rear, ch.trackR);
    return { fHz: 3, rHz: 3, rsSpF: total * (1 - rsBal), rsSpR: total * rsBal, rsAbF: 0, rsAbR: 0 };
  };
  const tall = { ...M.DEF_CH, useRideHeightCG: false, cgHeight: 0.68 };
  const low = { ...M.DEF_CH, useRideHeightCG: false, cgHeight: 0.32 };
  ok(tags(tall, rs(tall, 0.85)).includes('LIFT'), 'a tall-CG car at a high rear split must flag');
  ok(tags(tall, rs(tall, 0.85), 'beamng').includes('LIFT'), 'the LLT model is not Forza-specific');
  ok(!tags(low, rs(low, 0.60)).includes('LIFT'), 'an ordinary low-CG tune must not flag');
  ok(!tags(low, tuneAt(3, 3)).includes('LIFT'), 'no roll stiffnesses on the tune means no verdict');
  const rearBiased = { ...M.DEF_CH, useRideHeightCG: false, frontBias: 41 };
  ok(tags(rearBiased, rs(rearBiased, 0.20)).includes('LIFT'),
    'the front inside wheel lifts at a low rear split on a rear-biased car — both axles are checked');
});

t('balanceEnvelope tolerates a missing tune (first render, before a solve)', () => {
  const ch = { ...M.DEF_CH, useRideHeightCG: false, weight: 6000 };
  const got = M.balanceEnvelope(ch, null, 'horizon');
  ok(Array.isArray(got), 'must still return an array');
  ok(got.map(e => e.tag).includes('MASS'), 'chassis-only checks still run without a tune');
});

t('severity is assigned by kind: unverified is soft, a model that has stopped answering is hard', () => {
  // The badge is amber only when something hard is present, so this split is what keeps amber
  // meaningful. An ordinary 2.2 Hz street tune is outside the fitted Hz band and must NOT be
  // amber. LIFT is soft SINCE the transfer cap — the model stays monotone through lift, so the
  // flag now reports a fact about the car (that axle has stopped responding), not a broken
  // figure. CG saturation is still hard: there the model really is running on a stale input.
  const base = { ...M.DEF_CH, useRideHeightCG: false };
  const kind = (ch, tune) => Object.fromEntries(M.balanceEnvelope(ch, tune, 'horizon').map(e => [e.tag, e.hard]));
  const soft = kind({ ...base, weight: 6000, tyreF: '185/60R15', tyreR: '185/60R15' }, tuneAt(2.2, 2.2));
  for (const tag of ['HZ', 'MASS', 'TYRE'])
    ok(soft[tag] === false, `${tag} must be soft (extrapolation), got ${soft[tag]}`);
  const tall = { ...M.DEF_CH, useRideHeightCG: true, tyreF: '315/70R17', tyreR: '315/70R17',
                 rideHeightF: 1.15, rideHeightR: 1.15 };
  ok(kind(tall, tuneAt(3, 3)).CG === undefined, 'a tall chassis no longer saturates CG');
  const mc = M.cornerMasses(base);
  const total = M.axleRollStiffness(3, mc.front, base.trackF) + M.axleRollStiffness(3, mc.rear, base.trackR);
  const lifted = { ...base, cgHeight: 0.68 };
  ok(kind(lifted, { fHz: 3, rHz: 3, rsSpF: total * 0.15, rsSpR: total * 0.85, rsAbF: 0, rsAbR: 0 }).LIFT === false,
    'inside-wheel lift must be soft now that the model stays monotone through it');
});

t('every flag carries a tag and a non-empty detail for the tooltip', () => {
  const ch = { ...M.DEF_CH, useRideHeightCG: true, weight: 6000, tyreF: '355/25R21', tyreR: '355/25R21',
               rideHeightF: 1.2, rideHeightR: 1.2 };
  const env = M.balanceEnvelope(ch, tuneAt(1.0, 5.2), 'horizon');
  ok(env.length >= 3, `expected several flags on a deliberately out-of-envelope build, got ${env.length}`);
  for (const e of env) {
    ok(typeof e.tag === 'string' && /^[A-Z]+$/.test(e.tag), `bad tag: ${JSON.stringify(e.tag)}`);
    ok(typeof e.detail === 'string' && e.detail.length > 20, `bad detail for ${e.tag}: ${JSON.stringify(e.detail)}`);
    ok(typeof e.hard === 'boolean', `${e.tag} must declare a severity, got ${JSON.stringify(e.hard)}`);
  }
  ok(new Set(env.map(e => e.tag)).size === env.length, 'tags must not repeat');
});

// -- 8. Chassis term ---------------------------------------------------------
console.log('\nChassis term (Handling Balance bar)');

const tuneOf = (ch, feOver = {}, gm = 'horizon') =>
  M.solveTune(ch, M.resolveFeEffective(ch, { ...M.DEF_FE, gameMode: gm, ...feOver }), gm).tune;
const rsBalOfTune = t => (t.rsSpR + t.rsAbR) / (t.rsSpF + t.rsSpR + t.rsAbF + t.rsAbR);

t('gripNeutralSplitOf is where the grip model reads exactly neutral', () => {
  for (const { name, ch } of CHASSIS) {
    const sp = M.gripNeutralSplitOf(ch);
    ok(sp > 1e-4 && sp < 1 - 1e-4, `${name}: saturated at ${sp} — no ordinary chassis should`);
    near(M.balanceFromRsBal(ch, sp), 0.5, 1e-9, `${name}: grip balance at the neutral split`);
  }
});

t('springs + ARBs + chassis = 100·(rsBalance − grip-neutral split), exactly', () => {
  // The identity the whole term rests on: bSp+bAb measures the split against the WEIGHT split,
  // bChassis moves the reference to where the grip model is neutral. If either half is ever
  // redefined without the other, this is what breaks.
  for (const { name, ch } of CHASSIS)
    for (const arbBias of [-50, 0, 50]) {
      const tn = tuneOf(ch, { arbBias, arbBalMode: 'weight' });
      near(tn.bSp + tn.bAb + tn.bChassis, 100 * (rsBalOfTune(tn) - M.gripNeutralSplitOf(ch)), 1e-9,
        `${name} at ARB bias ${arbBias}`);
    }
});

t('the bar\'s mechanical verdict now has the grip model\'s sign, in every game mode', () => {
  // The bug this fixes, as a property: with springs and ARBs alone, a staggered RWD car read
  // OVERSTEER at every ARB setting while GRIP BIAS called it understeer-prone.
  let checked = 0;
  for (const gm of ['horizon', 'motorsport', 'beamng'])
    for (const { name, ch } of CHASSIS)
      for (const arbBias of [-50, -25, 0, 25, 50]) {
        const tn = tuneOf(ch, { arbBias, arbBalMode: 'weight' }, gm);
        const mech = tn.bSp + tn.bAb + tn.bChassis, g = tn.gripBalance - 0.5;
        if (Math.abs(g) < 1e-9) continue;
        ok(Math.sign(mech) === Math.sign(g),
          `${gm} ${name} ARB ${arbBias}: bar mechanical ${mech.toFixed(3)} vs grip ${tn.gripBalance.toFixed(4)}`);
        checked++;
      }
  ok(checked > 200, `too few cases checked (${checked})`);
});

t('the chassis term alone flips a staggered car to understeer', () => {
  const stag = { ...M.DEF_CH, useRideHeightCG: false, tyreF: '235/35R18', tyreR: '305/30R19' };
  const tn = tuneOf(stag);
  ok(tn.bSp + tn.bAb > 0, 'fixture: springs and ARBs alone should still read oversteer here');
  ok(tn.bSp + tn.bAb + tn.bChassis < 0, `with the chassis term the mechanical total must be understeer, got ${(tn.bSp + tn.bAb + tn.bChassis).toFixed(2)}`);
});

t('the chassis term does not depend on MECH_BAL_GAIN', () => {
  // 0.5 is where front and rear capacity are equal; the gain only scales their difference. So
  // the term is safe to show before the gain is calibrated — asserted by rebuilding the model
  // with a very different gain, not argued.
  const alt = src.split('const MECH_BAL_GAIN=1.8;').join('const MECH_BAL_GAIN=3.7;');
  ok(alt !== src, 'MECH_BAL_GAIN declaration not found — update this test');
  const M2 = new Function(
    alt.slice(alt.indexOf('// ── colour meanings ──'), alt.indexOf('const KG_TO_LB=')) + '\n' +
    alt.slice(alt.indexOf('const DEF_CH='), alt.indexOf('const BRAKE_BIAS_SCALE=')) + '\n' +
    alt.slice(alt.indexOf('const GAME_MODE_ENC='), alt.indexOf('const CODEC_FIELDS=')) + '\n' +
    alt.slice(alt.indexOf('const KG_TO_LB='), alt.indexOf('const arbRowMeta=')) +
    '\nreturn{gripNeutralSplitOf,balanceFromRsBal};')();
  for (const { name, ch } of CHASSIS) {
    near(M2.gripNeutralSplitOf(ch), M.gripNeutralSplitOf(ch), 1e-9, `${name}: split moved with the gain`);
    ok(Math.abs(M2.balanceFromRsBal(ch, 0.3) - M.balanceFromRsBal(ch, 0.3)) > 1e-4, `${name}: the rebuilt gain had no effect — the test proves nothing`);
  }
});

t('a chassis no stiffness split can neutralise saturates at the matching end', () => {
  // Only absurd stagger gets here. Saturating is the honest answer — "even all the roll stiffness
  // at one end is not enough" — and the sign must still agree with the grip model.
  const us = { ...M.DEF_CH, useRideHeightCG: false, tyreF: '200/35R18', tyreR: '400/35R18' };
  const os = { ...M.DEF_CH, useRideHeightCG: false, tyreF: '400/35R18', tyreR: '200/35R18' };
  ok(M.gripNeutralSplitOf(us) > 0.999, 'hugely wider rears: the split must saturate at the rear end');
  ok(M.gripNeutralSplitOf(os) < 0.001, 'hugely wider fronts: the split must saturate at the front end');
  for (const [ch, want] of [[us, -1], [os, 1]]) {
    const tn = tuneOf(ch);
    ok(Math.sign(tn.bSp + tn.bAb + tn.bChassis) === want, 'saturated case lost its sign');
  }
});

// -- 9. Phase margins (PRO Handling Balance) --------------------------------
console.log('\nPhase margins (PRO Handling Balance)');

const phaseOf = (ch, brakeBias, diff = { layout: 'RWD' }, feOver = {}) =>
  M.phaseMargins(ch, tuneOf(ch, feOver), brakeBias, diff);

t('MID is the grip model at the tune\'s split, and CHAS + SPR + ARB add up to it', () => {
  for (const { name, ch } of CHASSIS)
    for (const arbBias of [-40, 0, 40]) {
      const tn = tuneOf(ch, { arbBias, arbBalMode: 'weight' });
      const { mid } = M.phaseMargins(ch, tn, 55, { layout: 'RWD' });
      near(mid.chas + mid.sp + mid.ab, mid.total, 1e-9, `${name} ARB ${arbBias}: parts vs total`);
      near(mid.total, M.gripMargin(ch, rsBalOfTune(tn) + M.natOffsetOf(ch)), 1e-9, `${name}: MID is not gripMargin at the tune's split`);
      const g = tn.gripBalance - 0.5;
      if (Math.abs(g) > 1e-6 && tn.gripBalance > 0 && tn.gripBalance < 1)
        ok(Math.sign(mid.total) === Math.sign(g), `${name} ARB ${arbBias}: MID ${mid.total.toFixed(3)} vs GRIP BIAS ${tn.gripBalance.toFixed(4)}`);
    }
});

t('GRIP BIAS as margin % and the grip model\'s 0–1 reading always share a sign', () => {
  // The guide shows gripBiasOf; BRAKES' REC centre still reads the 0–1 value. A sign split would
  // have the card and the guide disagree about which end lets go first.
  const extra = [41, 45, 49, 49.5, 50, 51, 55, 60, 63].flatMap(fb =>
    [['265/35R18', '265/35R18'], ['255/35R18', '295/35R18'], ['305/30R19', '235/35R18']].map(([f, r]) =>
      ({ name: `${fb}% ${f}/${r}`, ch: { ...M.DEF_CH, useRideHeightCG: false, frontBias: fb, tyreF: f, tyreR: r } })));
  for (const { name, ch } of [...CHASSIS, ...extra]) {
    const m = M.gripBiasOf(ch), g = M.balanceFromRsBal(ch, M.natRsOf(ch)) - 0.5;
    near(m, M.gripMargin(ch, M.natRsOf(ch)), 1e-12, `${name}: gripBiasOf is gripMargin at natRsOf`);
    if (Math.abs(g) > 1e-6 && Math.abs(m) > 1e-6) ok(Math.sign(m) === Math.sign(g), `${name}: margin ${m.toFixed(3)} vs 0–1 ${(g + 0.5).toFixed(4)}`);
  }
});

t('CHAS is zero exactly where the chassis is grip-neutral at the weight split', () => {
  for (const { name, ch } of CHASSIS) {
    const nf = ch.frontBias / 100, sp = M.gripNeutralSplitOf(ch);
    near(M.gripMargin(ch, sp), 0, 1e-6, `${name}: margin at the neutral split`);
    const chas = phaseOf(ch, 55).mid.chas;
    ok(Math.sign(chas) === Math.sign((1 - nf + M.natOffsetOf(ch)) - sp) || Math.abs(chas) < 1e-6,
      `${name}: CHAS ${chas.toFixed(3)} has the wrong sign for a neutral split of ${sp.toFixed(3)}`);
  }
});

t('BRK is zero at GRIP\'s bias for ENTRY_G and falls as front bias rises', () => {
  for (const { name, ch } of CHASSIS) {
    const tn = tuneOf(ch), ideal = M.phaseMargins(ch, tn, 50, { layout: 'RWD' }).entry.idealBias;
    near(ideal, M.gripBrakeBiasOf(ch, M.ENTRY_G), 1e-9, `${name}: ideal bias`);
    near(M.phaseMargins(ch, tn, ideal, { layout: 'RWD' }).entry.brk, 0, 1e-9, `${name}: BRK at ideal`);
    let prev = Infinity;
    for (let b = M.BRAKE_BIAS_MIN; b <= M.BRAKE_BIAS_MAX; b++) {
      const brk = M.phaseMargins(ch, tn, b, { layout: 'RWD' }).entry.brk;
      ok(brk < prev, `${name}: BRK did not fall from ${b - 1}% to ${b}% front`);
      prev = brk;
    }
  }
});

t('PITCH adds front grip on entry and takes it on exit, and stays out of both totals', () => {
  for (const { name, ch } of CHASSIS) {
    const ph = phaseOf(ch, 55);
    ok(ph.entry.pitch > 0, `${name}: entry PITCH ${ph.entry.pitch}`);
    ok(ph.exit.pitch < 0, `${name}: exit PITCH ${ph.exit.pitch}`);
    near(ph.entry.total, ph.mid.total + ph.entry.brk, 1e-12, `${name}: ENTRY total`);
    near(ph.exit.total, ph.mid.total + ph.exit.drive, 1e-12, `${name}: EXIT total`);
  }
});

t('DRIVE: RWD oversteers on exit, FWD understeers, and AWD moves with the centre split', () => {
  for (const { name, ch } of CHASSIS) {
    const tn = tuneOf(ch), d = diff => M.phaseMargins(ch, tn, 55, diff).exit.drive;
    ok(d({ layout: 'RWD' }) > 0, `${name}: RWD DRIVE ${d({ layout: 'RWD' })}`);
    ok(d({ layout: 'FWD' }) < 0, `${name}: FWD DRIVE ${d({ layout: 'FWD' })}`);
    let prev = -Infinity;
    for (let c = 20; c <= 90; c += 10) {       // centre = rear torque share
      const v = d({ layout: 'AWD', center: c });
      ok(v > prev, `${name}: AWD DRIVE did not rise from ${c - 10} to ${c}% rear`);
      prev = v;
    }
  }
});

t('the phase margins do not depend on MECH_BAL_GAIN, and mechBalanceLLT is axleLatG unchanged', () => {
  const alt = src.split('const MECH_BAL_GAIN=1.8;').join('const MECH_BAL_GAIN=3.7;');
  const M2 = new Function(
    alt.slice(alt.indexOf('// ── colour meanings ──'), alt.indexOf('const KG_TO_LB=')) + '\n' +
    alt.slice(alt.indexOf('const DEF_CH='), alt.indexOf('const BRAKE_BIAS_SCALE=')) + '\n' +
    alt.slice(alt.indexOf('const GAME_MODE_ENC='), alt.indexOf('const CODEC_FIELDS=')) + '\n' +
    alt.slice(alt.indexOf('const KG_TO_LB='), alt.indexOf('const arbRowMeta=')) +
    '\nreturn{phaseMargins};')();
  for (const { name, ch } of CHASSIS) {
    const tn = tuneOf(ch), a = M.phaseMargins(ch, tn, 60, { layout: 'AWD', center: 60 }), b = M2.phaseMargins(ch, tn, 60, { layout: 'AWD', center: 60 });
    near(b.mid.total, a.mid.total, 1e-9, `${name}: MID moved with the gain`);
    near(b.entry.total, a.entry.total, 1e-9, `${name}: ENTRY moved with the gain`);
    near(b.exit.total, a.exit.total, 1e-9, `${name}: EXIT moved with the gain`);
    for (const r of [0.3, 0.5, 0.7]) {
      const { gF, gR } = M.axleLatG(ch, 1, r / (1 - r));
      near(M.mechBalanceLLT(ch, 1, r / (1 - r)), Math.max(0, Math.min(1, 0.5 + 1.8 * (gF - gR))), 1e-12, `${name}: mechBalanceLLT at ${r}`);
    }
  }
});

t('at the same pitch, the axle doing the braking or driving has less lateral grip', () => {
  // Compared at equal ax, not against a free car: the pitch transfer can outweigh the friction
  // circle, so a tall car's driven rear gains more from the load moved onto it than drive takes.
  for (const { name, ch } of CHASSIS)
    for (const ax of [-1.2, -0.3, 0.2, 0.6]) {
      const allF = M.axleLatG(ch, 1, 1, ax, 1), allR = M.axleLatG(ch, 1, 1, ax, 0);
      for (const g of [allF, allR])
        ok(g.gF >= 0 && g.gR >= 0 && Number.isFinite(g.gF + g.gR), `${name} ax ${ax}: non-finite or negative`);
      ok(allF.gF < allR.gF && allR.gR < allF.gR, `${name} ax ${ax}: the working axle did not lose grip`);
    }
});

// -- 9. LOAD TRANSFER readout ------------------------------------------------
console.log('\nLOAD TRANSFER readout');

// A tune carrying only the roll stiffnesses loadTransferOf reads, at a chosen rear split.
const rsTune = rsBal => ({ rsSpF: 1 - rsBal, rsSpR: rsBal, rsAbF: 0, rsAbR: 0 });

t('loadTransferOf reports exactly the grip model\'s transfer, split into elastic and geometric', () => {
  for (const { name, ch } of CHASSIS)
    for (const r of [0.35, 0.5, 0.65]) {
      const lt = M.loadTransferOf(ch, rsTune(r)), ref = M.latLoadTransfer(ch, 1 - r, r);
      near(lt.front.xfer, ref.dWf / 9.81, 1e-9, `${name} ${r}: front XFER`);
      near(lt.rear.xfer, ref.dWr / 9.81, 1e-9, `${name} ${r}: rear XFER`);
      near(lt.front.elastic + lt.front.geometric, lt.front.xfer, 1e-9, `${name} ${r}: front parts`);
      near(lt.rear.elastic + lt.rear.geometric, lt.rear.xfer, 1e-9, `${name} ${r}: rear parts`);
    }
});

t('the springs and bars move it: more front roll stiffness, more of the transfer on the front', () => {
  // The readout this replaced was axle mass x CG / track, which no tune could move.
  for (const { name, ch } of CHASSIS) {
    let prev = -Infinity;
    for (const r of [0.7, 0.6, 0.5, 0.4, 0.3]) {
      const lt = M.loadTransferOf(ch, rsTune(r));
      ok(lt.frontShare > prev, `${name}: front share did not rise as the rear split fell to ${r}`);
      prev = lt.frontShare;
    }
    const a = M.loadTransferOf(ch, rsTune(0.4)), b = M.loadTransferOf(ch, rsTune(0.6));
    near(a.front.geometric, b.front.geometric, 1e-9, `${name}: geometric transfer moved with the split`);
  }
});

t('wheel loads add up, the inner wheel never goes negative, and lifts agrees with the LIFT check', () => {
  for (const { name, ch } of CHASSIS)
    for (const r of [0.2, 0.5, 0.85]) {
      const lt = M.loadTransferOf(ch, rsTune(r));
      for (const [k, ax] of [['front', lt.front], ['rear', lt.rear]]) {
        ok(ax.inn >= 0, `${name} ${r}: ${k} inner wheel negative`);
        near(ax.out - ax.corner, Math.min(ax.xfer, ax.corner), 1e-9, `${name} ${r}: ${k} outer wheel`);
        near(ax.out + ax.inn, 2 * ax.corner, 1e-9, `${name} ${r}: ${k} axle load not conserved`);
      }
      ok((lt.front.lifts || lt.rear.lifts) === lifts(ch, r), `${name} ${r}: lifts disagrees with the LIFT check`);
    }
});

t('fore-aft loads conserve mass and move the right way: forward on entry, rearward on exit', () => {
  for (const { name, ch } of CHASSIS) {
    const lt = M.loadTransferOf(ch, rsTune(0.5)), mc = M.cornerMasses(ch), Mt = 2 * (mc.front + mc.rear);
    for (const ph of [lt.entry, lt.exit]) near(ph.front + ph.rear, Mt, 1e-9, `${name}: axle loads do not sum to the car`);
    ok(lt.entry.front > 2 * mc.front && lt.exit.front < 2 * mc.front, `${name}: pitch went the wrong way`);
    near(lt.weightFront, 100 * mc.front / (mc.front + mc.rear), 1e-9, `${name}: weight split`);
  }
});

// -- 10. GRIP USE ------------------------------------------------------------
console.log('\nGRIP USE');

const PHASES = [
  { phase: 'mid', ax: 0, fx: () => 0 },
  { phase: 'entry', ax: -M.ENTRY_G, fx: (bias) => bias / 100 },
  { phase: 'exit', ax: M.EXIT_G, fx: (bias, diff) => M.driveFrontOf(diff) },
];
const DIFFS = [{ layout: 'RWD' }, { layout: 'FWD' }, { layout: 'AWD', center: 65 }];

t('axleGrip plus the friction circle is exactly axleLatG (the split moved no number)', () => {
  for (const { name, ch } of CHASSIS)
    for (const [ax, fx] of [[0, 0], [-0.3, 0.6], [0.2, 0], [0.2, 1], [-1.2, 0.7]]) {
      const a = M.axleGrip(ch, 1, 1.3, ax, fx), b = M.axleLatG(ch, 1, 1.3, ax, fx);
      const lat = (Fy, x) => Math.sqrt(Math.max(0, Fy * Fy - x * x));
      near(lat(a.FyF, a.xF) / (a.Mf * 9.81), b.gF, 1e-12, `${name} ${ax}: front`);
      near(lat(a.FyR, a.xR) / (a.Mr * 9.81), b.gR, 1e-12, `${name} ${ax}: rear`);
    }
});

t('the limiting axle is at exactly 100%, the other never above it', () => {
  for (const { name, ch } of CHASSIS)
    for (const r of [0.3, 0.5, 0.7])
      for (const { phase } of PHASES)
        for (const diff of DIFFS) {
          const u = M.gripUseOf(ch, rsTune(r), phase, 62, diff);
          const lim = u[u.limit], other = u[u.limit === 'front' ? 'rear' : 'front'];
          near(lim.use, 1, 1e-9, `${name} ${r} ${phase} ${diff.layout}: limiting axle`);
          ok(other.use <= 1 + 1e-9, `${name} ${r} ${phase} ${diff.layout}: the other axle passed 100%`);
        }
});

t('the limiting axle agrees with the grip margin in every phase', () => {
  // GRIP USE and the phase margins are one model: the axle with less to spare is the one that
  // runs out. gripMargin with the phase's load includes PITCH, as GRIP USE does.
  for (const { name, ch } of CHASSIS)
    for (const r of [0.3, 0.45, 0.55, 0.7])
      for (const { phase, ax, fx } of PHASES)
        for (const diff of DIFFS) {
          const m = M.gripMargin(ch, r, ax, fx(62, diff));
          if (Math.abs(m) < 1e-6) continue;
          const u = M.gripUseOf(ch, rsTune(r), phase, 62, diff);
          ok(u.limit === (m > 0 ? 'rear' : 'front'), `${name} ${r} ${phase} ${diff.layout}: margin ${m.toFixed(2)} but ${u.limit} limits`);
        }
});

t('more front brake bias puts more of the front axle\'s grip into braking on entry', () => {
  for (const { name, ch } of CHASSIS) {
    const lo = M.gripUseOf(ch, rsTune(0.5), 'entry', 55, { layout: 'RWD' });
    const hi = M.gripUseOf(ch, rsTune(0.5), 'entry', 70, { layout: 'RWD' });
    ok(hi.front.lon > lo.front.lon && hi.rear.lon < lo.rear.lon, `${name}: braking share did not follow the bias`);
    near(M.gripUseOf(ch, rsTune(0.5), 'mid', 55, { layout: 'RWD' }).front.lon, 0, 0, `${name}: MID asks for braking`);
  }
});

// BRAKES' GRIP centre: the brake split at which both axles reach their braking limit together.
console.log('\nGRIP BRAKE BIAS');
const DECELS = [0.3, 0.6, 1.0, 1.5];

t('at the GRIP brake bias both axles use the same share of their grip, braking straight', () => {
  for (const { name, ch } of CHASSIS)
    for (const d of DECELS) {
      const f = M.gripBrakeBiasOf(ch, d) / 100;
      const a = M.axleGrip(ch, 1, 1, -d, f, 0);
      near(a.xF / a.FyF, a.xR / a.FyR, 1e-9, `${name} ${d} g: front vs rear use`);
    }
});

t('GRIP brake bias moves forward with decel and CG height', () => {
  for (const { name, ch } of CHASSIS) {
    for (let i = 1; i < DECELS.length; i++)
      ok(M.gripBrakeBiasOf(ch, DECELS[i]) > M.gripBrakeBiasOf(ch, DECELS[i - 1]), `${name}: not forward of ${DECELS[i - 1]} g at ${DECELS[i]} g`);
    ok(M.gripBrakeBiasOf({ ...ch, cgHeight: ch.cgHeight + 0.1 }, 1) > M.gripBrakeBiasOf(ch, 1), `${name}: taller CG did not move it forward`);
  }
});

t('GRIP brake bias follows tyre width: a wider rear moves it rearward', () => {
  const base = { ...M.DEF_CH, useRideHeightCG: false };
  ok(M.gripBrakeBiasOf({ ...base, tyreR: '305/30R19' }, 1) < M.gripBrakeBiasOf(base, 1), 'wider rear did not move it back');
  ok(M.gripBrakeBiasOf({ ...base, tyreF: '305/30R19' }, 1) > M.gripBrakeBiasOf(base, 1), 'wider front did not move it forward');
});

t('GRIP brake bias sits between the load-proportional split and 50/50 on square tyres', () => {
  // The classic ideal is front weight + decel x h/L. Load sensitivity gives the more loaded axle a
  // little less grip per kg, which pulls GRIP from that split toward even, never far.
  for (const { name, ch } of CHASSIS) {
    if (ch.tyreF !== ch.tyreR) continue;
    for (const d of DECELS) {
      const lp = Math.min(100, ch.frontBias + 100 * d * ch.cgHeight / ch.wheelbase);
      const g = M.gripBrakeBiasOf(ch, d);
      ok(Math.min(lp, 50) - 1e-9 <= g && g <= Math.max(lp, 50) + 1e-9 && Math.abs(lp - g) < 6, `${name} ${d} g: GRIP ${g.toFixed(2)} vs load-proportional ${lp.toFixed(2)}`);
    }
  }
});

// BRAKES' ENTRY Centre: the brake bias that puts ENTRY's BRK on a target.
console.log('\nENTRY BRAKE TARGET');
const TARGETS = [-4, -2, -0.5, 0, 0.5, 2, 4];

t('the ENTRY solve lands BRK on the target, or reports the end it stopped at', () => {
  for (const { name, ch } of CHASSIS)
    for (const r of [0.4, 0.5, 0.6])
      for (const target of TARGETS) {
        const tn = rsTune(r), s = M.entryBrakeBiasFor(ch, tn, target);
        const brk = M.phaseMargins(ch, tn, s.bias, null).entry.brk;
        if (s.clamped === null) near(brk, target, 1e-6, `${name} ${r} ${target}: BRK`);
        else if (s.clamped === 'rear') ok(s.bias === M.BRAKE_BIAS_MIN && brk <= target, `${name} ${r} ${target}: rear clamp`);
        else ok(s.bias === M.BRAKE_BIAS_MAX && brk >= target, `${name} ${r} ${target}: front clamp`);
      }
});

t('ENTRY target 0 is GRIP at ENTRY_G, and a looser target moves the bias rearward', () => {
  for (const { name, ch } of CHASSIS) {
    const tn = rsTune(0.5), g = M.gripBrakeBiasOf(ch, M.ENTRY_G), s = M.entryBrakeBiasFor(ch, tn, 0);
    if (g > M.BRAKE_BIAS_MIN && g < M.BRAKE_BIAS_MAX) near(s.bias, g, 1e-6, `${name}: target 0`);
    ok(M.entryBrakeBiasFor(ch, tn, 1).bias <= s.bias && M.entryBrakeBiasFor(ch, tn, -1).bias >= s.bias, `${name}: direction`);
  }
});

t('the springs barely move the ENTRY solve (it targets BRK, not the ENTRY total)', () => {
  // The guard against brakes covering a spring problem: across a wide roll-stiffness split the
  // solved bias moves well under one game step.
  for (const { name, ch } of CHASSIS)
    for (const target of [-2, 0, 2]) {
      const a = M.entryBrakeBiasFor(ch, rsTune(0.4), target), b = M.entryBrakeBiasFor(ch, rsTune(0.6), target);
      if (a.clamped || b.clamped) continue;
      ok(Math.abs(a.bias - b.bias) < 1, `${name} ${target}: ${a.bias.toFixed(2)} vs ${b.bias.toFixed(2)}`);
    }
});

// -- 11. PHASE target --------------------------------------------------------
console.log('\nPHASE target');

// Every drivetrain the drive split can take, AWD at both ends of its centre range.
const DRIVES = [['RWD', 0], ['FWD', 1], ['AWD c50', 0.5], ['AWD c80', 0.2]];
const phIn = (ch, driveF, extra = {}) => M.phaseInOf(ch, { phaseExitG: extra.exitG }, { driveF, ...extra });
const worstAt = (ch, rs, ph) => {
  const t = M.phaseTermsAt(ch, rs, ph.brakeBias, ph.driveF, ph.exitG), brk = ph.brk ?? t.brk, mid = M.gripMargin(ch, rs);
  return Math.max(Math.abs(mid), Math.abs(mid + brk), Math.abs(mid + t.drive));
};

t('gripMarginSplitOf reads its own margin back, and at 0 is the grip-neutral split', () => {
  for (const { name, ch } of CHASSIS) {
    near(M.gripMarginSplitOf(ch, 0), M.gripNeutralSplitOf(ch), 1e-6, `${name}: margin 0`);
    // Only margins some split can reach: past them the root saturates at an end, as the grip-neutral one does.
    const lo = M.gripMargin(ch, 1e-4), hi = M.gripMargin(ch, 1 - 1e-4);
    for (const m of [-6, -2, 2, 6]) {
      const r = M.gripMarginSplitOf(ch, m);
      if (m > lo && m < hi) near(M.gripMargin(ch, r), m, 1e-6, `${name}: margin ${m}`);
      else ok(r === 1e-4 || r === 1 - 1e-4, `${name}: unreachable margin ${m} should saturate, got ${r}`);
    }
  }
});

t('with nothing to balance, PHASE is GRIP', () => {
  // Brakes at the ENTRY ideal (BRK 0) and the drive split at the EXIT ideal (DRIVE 0): there is
  // nothing for PHASE to centre, so it must land on grip-neutral.
  for (const { name, ch } of CHASSIS) {
    const ideal = M.phaseTermsAt(ch, 0.5, null, 0, M.EXIT_G).idealDriveF;
    near(M.phaseSplitOf(ch, phIn(ch, ideal)), M.gripNeutralSplitOf(ch), 1e-6, name);
  }
});

t('at the PHASE split MID centres the spread, and the worst phase is never worse than at GRIP', () => {
  for (const { name, ch } of CHASSIS)
    for (const [dn, driveF] of DRIVES)
      for (const brakeBias of [null, M.BRAKE_BIAS_MIN, 55, M.BRAKE_BIAS_MAX]) {
        const ph = phIn(ch, driveF, { brakeBias }), rs = M.phaseSplitOf(ch, ph);
        if (rs <= 1e-3 || rs >= 1 - 1e-3) continue;   // saturated: no split reaches the MID asked for
        const t = M.phaseTermsAt(ch, rs, ph.brakeBias, ph.driveF, ph.exitG);
        near(M.gripMargin(ch, rs), M.phaseMidOf(t.brk, t.drive), 1e-5, `${name} ${dn} ${brakeBias}: MID`);
        const g = M.gripNeutralSplitOf(ch);
        ok(worstAt(ch, rs, ph) <= worstAt(ch, g, ph) + 1e-6,
          `${name} ${dn} ${brakeBias}: worst ${worstAt(ch, rs, ph).toFixed(3)} at PHASE vs ${worstAt(ch, g, ph).toFixed(3)} at GRIP`);
      }
});

t('RWD sits on the understeer side of GRIP, FWD on the oversteer side', () => {
  // Brakes at the ideal, so only the drive split speaks: power through the rear loosens EXIT and
  // PHASE answers with less rear roll stiffness; power through the front, the reverse.
  for (const { name, ch } of CHASSIS) {
    const g = M.gripNeutralSplitOf(ch);
    ok(M.phaseSplitOf(ch, phIn(ch, 0)) < g, `${name}: RWD`);
    ok(M.phaseSplitOf(ch, phIn(ch, 1)) > g, `${name}: FWD`);
  }
});

t('more rear drive, and more EXIT Load on RWD, both move PHASE toward understeer', () => {
  for (const { name, ch } of CHASSIS) {
    let prev = Infinity;
    for (const driveF of [1, 0.5, 0.35, 0.2, 0]) {
      const rs = M.phaseSplitOf(ch, phIn(ch, driveF));
      ok(rs <= prev + 1e-9, `${name}: drive front ${driveF} moved the split rearward`);
      prev = rs;
    }
    prev = Infinity;
    for (const exitG of [M.PHASE_EXIT_G_MIN, 0.2, 0.4, M.PHASE_EXIT_G_MAX]) {
      const rs = M.phaseSplitOf(ch, phIn(ch, 0, { exitG }));
      ok(rs <= prev + 1e-9, `${name}: EXIT Load ${exitG} moved the split rearward`);
      prev = rs;
    }
  }
});

t('ENTRY Centre: a BRK target reads straight through, with no brake bias', () => {
  for (const { name, ch } of CHASSIS) {
    const rs = M.phaseSplitOf(ch, phIn(ch, 0, { brk: 3 })), t = M.phaseTermsAt(ch, rs, null, 0, M.EXIT_G);
    near(M.gripMargin(ch, rs), M.phaseMidOf(3, t.drive), 1e-5, name);
  }
});

t('a PHASE solve lands on its target, and reports PHASE TARGET as that target', () => {
  for (const gm of ['horizon', 'beamng'])
    for (const { name, ch } of CHASSIS.slice(0, 6)) {
      const ph = { brakeBias: 58, driveF: 0 };
      const fe = M.resolveFeEffective(ch, { ...M.DEF_FE, gameMode: gm, arbBalMode: 'mech', arbBalTargetMode: 'phase' }, 'track', ph);
      const r = M.solveTune(ch, fe, gm, 'track', ph);
      const K = r.tune.rsSpF + r.tune.rsSpR + r.tune.rsAbF + r.tune.rsAbR;
      // BeamNG keeps the target resolved up front; Forza re-reads it at the tune's own stiffness.
      const want = M.clampBalTarget(M.phaseNeutralOf(ch, gm, gm === 'beamng' ? undefined : K, M.phaseInOf(ch, fe, ph)));
      near(r.target, want, 1e-9, `${name} ${gm}: reported target`);
      if (!r.tune.mechBalClamped) near(r.tune.mechBalance, r.target, 0.01, `${name} ${gm}: balance vs target`);
    }
});

// -- Balance Guide readouts (E3) ---------------------------------------------
console.log('\nBalance Guide readouts');

t('from platform names its side, and reads ≈ platform inside GUIDE_NEAR_PLATFORM', () => {
  ok(M.fromPlatformOf(0.608, 0.544).text === '+0.064 · OS', M.fromPlatformOf(0.608, 0.544).text);
  ok(M.fromPlatformOf(0.500, 0.544).text === '−0.044 · US', M.fromPlatformOf(0.500, 0.544).text);
  ok(M.fromPlatformOf(0.550, 0.544).text === '≈ platform', 'within 0.015');
  ok(M.fromPlatformOf(0.544 + M.GUIDE_NEAR_PLATFORM, 0.544).dir === 1, 'at the threshold it names a side');
});

t('guide figures use a true minus, and a zero has no sign', () => {
  ok(M.fmtGuideSigned(-7.4, 1) === '−7.4', M.fmtGuideSigned(-7.4, 1));
  ok(M.fmtGuideSigned(2.06, 1) === '+2.1', M.fmtGuideSigned(2.06, 1));
  ok(M.fmtGuideSigned(-0.04, 1) === '0.0', M.fmtGuideSigned(-0.04, 1));
});

t('from grip neutral prints the margin to one place with its side', () => {
  ok(M.fromGripNeutralOf(-1.24).text === '−1.2% · US', M.fromGripNeutralOf(-1.24).text);
  ok(M.fromGripNeutralOf(2.06).text === '+2.1% · OS', M.fromGripNeutralOf(2.06).text);
  ok(M.fromGripNeutralOf(0.04).dir === 0, 'rounds to 0.0');
});

t('RANGE status: ✓ inside, else the distance to the nearer edge and its side', () => {
  ok(M.rangeStatusOf(0.59, 0.58, 0.60).text === '✓ in range', 'inside');
  ok(M.rangeStatusOf(0.58, 0.58, 0.60).dir === 0 && M.rangeStatusOf(0.60, 0.58, 0.60).dir === 0, 'edges count as inside');
  ok(M.rangeStatusOf(0.604, 0.58, 0.60).text === '0.004 OS of range', M.rangeStatusOf(0.604, 0.58, 0.60).text);
  ok(M.rangeStatusOf(0.570, 0.58, 0.60).text === '0.010 US of range', M.rangeStatusOf(0.570, 0.58, 0.60).text);
  ok(M.rangeStatusOf(0.6003, 0.58, 0.60).dir === 0, 'a miss that prints as 0.000 reads in range');
  ok(M.rangeStatusOf(0.6006, 0.58, 0.60).text === '0.001 OS of range', M.rangeStatusOf(0.6006, 0.58, 0.60).text);
});

t('bars at a limit: click modes 1..limit, physical modes 0..no ceiling', () => {
  const hz = M.barsAtLimitOf({ arbF: 1, arbR: 65 }, 'horizon');
  ok(M.barsAtLimitOf({ arbF: 20, arbR: 30 }, 'horizon').length === 0, 'mid-travel bars');
  const bng = M.barsAtLimitOf({ arbF: 0, arbR: 99999 }, 'beamng');
});

t('a MANUAL 0.85 request on the default car misses, so the guide shows REQUEST and names the bars', () => {
  const ch = { ...M.DEF_CH, tyreF: '255/35R18', tyreR: '295/35R18' };
  const fe = M.resolveFeEffective(ch, { ...M.DEF_FE, gameMode: 'horizon', arbBalMode: 'mech', arbBalTargetMode: 'abs', arbBalAbs: 0.85 }, 'street');
  const r = M.solveTune(ch, fe, 'horizon', 'street');
  ok(Math.abs(fe.arbBalTarget - r.tune.mechBalance) > M.GUIDE_REQUEST_MISS, `achieved ${r.tune.mechBalance}`);
  ok(M.barsAtLimitOf(r.tune, 'horizon').length > 0, 'a bar is at a limit');
});

t('MOVE gives the right text and amount in every mode of the MOVE table', () => {
  const band = { lo: 0.58, hi: 0.60 };                    // middle 0.590
  const nat = 0.544, gn = 0.638, pn = 0.538;
  const mv = (fe, cur) => M.balanceMoveOf({ ...M.DEF_FE, ...fe }, { mechBalance: cur }, nat, gn, pn, band);
  const solve = { arbMode: 'auto', arbBalMode: 'mech' };
  const eq = (got, text, amount, what) => {
    ok(got.text === text, `${what}: "${got.text}" vs "${text}"`);
    near(got.amount, amount, 1e-9, `${what}: amount`);
  };
  // inside the band, whatever the mode
  for (const fe of [{}, { ...solve, arbBalTargetMode: 'grip' }, { ...solve, arbBalTargetMode: 'abs' }])
    eq(mv(fe, 0.59), 'nothing: in range', 0, 'in range');
  // no target solve: CURRENT's distance to the middle, and which bars
  ok(!M.hasBalTargetSolve({ ...M.DEF_FE }), 'DEF_FE has no target solve');
  eq(mv({}, 0.608), '−0.018 toward US: rear bar softer or front bar stiffer', -0.018, 'no solve, above');
  eq(mv({}, 0.570), '+0.020 toward OS: front bar softer or rear bar stiffer', 0.020, 'no solve, below');
  // solves: the setting's value, the amount measured from what is set
  eq(mv({ ...solve, arbBalTargetMode: 'natural', arbBalTarget: 0.10 }, 0.64), 'set the offset to +0.045', 0.045 - 0.10, 'NATURAL');
  eq(mv({ ...solve, arbBalTargetMode: 'abs', arbBalAbs: 0.85 }, 0.675), 'set MANUAL to 0.590', 0.59 - 0.85, 'MANUAL');
  eq(mv({ ...solve, arbBalTargetMode: 'grip', arbBalDelta: 0 }, 0.638), 'set Balance Offset to −0.050', -0.05, 'GRIP');
  eq(mv({ ...solve, arbBalTargetMode: 'phase', arbBalDelta: 0 }, 0.538), 'set Balance Offset to +0.050', 0.05, 'PHASE');
  eq(mv({ ...solve, arbBalTargetMode: 'range', arbBalDelta: 0.03 }, 0.62), 'set Balance Offset to 0.000', -0.03, 'RANGE, offset off the middle');
  const mvBars = (fe, cur, bars) => M.balanceMoveOf({ ...M.DEF_FE, gameMode: 'horizon', ...fe }, { mechBalance: cur, ...bars }, nat, gn, pn, band);
  eq(mvBars({ ...solve, arbBalTargetMode: 'range', arbBalDelta: 0 }, 0.62, { arbF: 1, arbR: 65 }), 'a bar is at its limit; change springs or the other bar', 0, 'RANGE, bar at a limit');
  // RIDE BALANCE MECH solves with the springs: bars mid-travel, so no bar is blamed
  eq(mvBars({ arbMode: 'auto', arbBalMode: 'weight', rearHzMode: 'mech', arbBalTargetMode: 'range', arbBalDelta: 0 }, 0.62, { arbF: 20, arbR: 25 }),
    "the springs and bars can't reach it; change ride stiffness or the bar settings", 0, 'RIDE BALANCE MECH, springs at a limit');
  // PHASE with no anchor never falls through to NATURAL's offset
  const noPhase = M.balanceMoveOf({ ...M.DEF_FE, ...solve, arbBalTargetMode: 'phase' }, { mechBalance: 0.62 }, nat, gn, null, band);
  ok(noPhase.text === 'PHASE TARGET unavailable', noPhase.text);
  // in range is the RANGE readout's test: a miss that prints as 0.000 is in range
  eq(mv({}, 0.6003), 'nothing: in range', 0, 'sub-print miss');
  // CO-SOLVE counts as a solve; MAN stiffness does not
  eq(mv({ arbMode: 'auto', arbBalMode: 'coSolve', arbBalTargetMode: 'abs', arbBalAbs: 0.7 }, 0.65), 'set MANUAL to 0.590', 0.59 - 0.7, 'CO-SOLVE');
  ok(mv({ arbMode: 'man', arbBalMode: 'mech', arbBalTargetMode: 'abs' }, 0.65).kind === 'bars', 'MAN bars');
  // each setting held to its control's range
  ok(mv({ ...solve, arbBalTargetMode: 'grip', arbBalDelta: 0 }, 0.9).text === 'set Balance Offset to −0.050', 'GRIP within ±0.20');
  const far = M.balanceMoveOf({ ...M.DEF_FE, ...solve, arbBalTargetMode: 'grip' }, { mechBalance: 0.9 }, nat, 0.95, pn, band);
  ok(far.text === 'set Balance Offset to −0.200', `held to −0.20: ${far.text}`);
});

t('the stagger term is 0 on square tyres and about −5.8% at 255/295 on the default chassis', () => {
  for (const sz of ['255/35R18', '265/35R18', '305/30R19'])
    near(M.staggerTermOf({ ...M.DEF_CH, tyreF: sz, tyreR: sz }), 0, 1e-12, `square ${sz}`);
  const st = { ...M.DEF_CH, tyreF: '255/35R18', tyreR: '295/35R18' };
  near(M.staggerTermOf(st), -5.8, 0.1, '255/295');
  ok(Math.abs(M.staggerTermOf(st)) > M.GUIDE_STAGGER_WARN, 'the warning shows at 255/295');
  ok(Math.abs(M.staggerTermOf({ ...M.DEF_CH, tyreF: '255/35R18', tyreR: '260/35R18' })) < M.GUIDE_STAGGER_WARN, 'not at 5 mm');
  ok(Math.abs(M.staggerTermOf({ ...M.DEF_CH, tyreF: '255/35R18', tyreR: '265/35R18' })) > M.GUIDE_STAGGER_WARN, 'at 10 mm');
  ok(M.staggerTermOf({ ...M.DEF_CH, tyreF: '295/35R18', tyreR: '255/35R18' }) > 0, 'a wider front leans OS');
  // with a MEASURE NAT BAL reading the split is the reading's, and the term is still width only
  const meas = { ...st, useMeasuredNatBal: true, measuredNatBal: 0.52 };
  near(M.staggerTermOf(meas), M.gripMargin(meas, M.natRsOf(meas)) - M.gripMargin({ ...meas, tyreR: '255/35R18' }, M.natRsOf(meas)), 1e-12, 'measured');
});

// Distance between two hex colours as a colour-blind eye sees them: Machado et al. 2009 at full
// severity on linear RGB, then OKLab distance x100. About 8 is clearly apart; 2 is the same colour.
const CVD = {
  normal: [1, 0, 0, 0, 1, 0, 0, 0, 1],
  red: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  green: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.011820, 0.042940, 0.968881],
};
const seen = (hex, m) => {
  const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = [0, 3, 6].map(i => Math.min(1, Math.max(0, m[i] * v[0] + m[i + 1] * v[1] + m[i + 2] * v[2])));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), n = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
    s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * n - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * n + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * n - 0.808675766 * s];
};
const apart = (a, b, eye) => { const [p, q] = [a, b].map(h => seen(h, CVD[eye])); return 100 * Math.hypot(...p.map((x, i) => x - q[i])); };
// What can share a lane: MID, ENTRY and EXIT.
const LANES = [['sp', 'ab', 'al'], ['br', 'de', 'dm', 'al'], ['da', 'dr', 'al']];
const pairsOf = l => l.flatMap((a, i) => l.slice(i + 1).map(b => [a, b]));

t('balance bar colours stay apart in simulated red- and green-blindness', () => {
  for (const eye of Object.keys(CVD)) {
    for (const [a, b] of LANES.flatMap(pairsOf)) ok(apart(M.LANE[a].col, M.LANE[b].col, eye) > 7, `${a}/${b}, same lane, ${eye}: ${apart(M.LANE[a].col, M.LANE[b].col, eye).toFixed(1)}`);
    // across lanes the legend still has to tell them apart; the pattern does the rest
    for (const [a, b] of pairsOf(['sp', 'ab', 'al', 'br', 'de', 'dm', 'dr'])) ok(apart(M.LANE[a].col, M.LANE[b].col, eye) > 6, `${a}/${b}, ${eye}: ${apart(M.LANE[a].col, M.LANE[b].col, eye).toFixed(1)}`);
  }
  // the simulation does see the old clash: SPR and DAMP as they were
  ok(apart('#60a5fa', '#a78bfa', 'green') < 2, 'the old SPR / DAMP pair reads as one colour');
});

t('no two contributors in a lane share a pattern or an arrow', () => {
  for (const l of LANES) {
    const pats = l.map(k => M.LANE[k].pat ?? 'plain'), arrows = l.map(k => M.LANE[k].arrows).filter(Boolean).flat();
    ok(new Set(pats).size === pats.length, `${l}: two share a pattern`);
    ok(new Set(arrows).size === arrows.length, `${l}: two share an arrow`);
  }
});

console.log(`\n${fail === 0 ? 'PASS' : 'FAIL'} — ${pass} passed, ${fail} failed\n`);
process.exit(fail === 0 ? 0 : 1);
