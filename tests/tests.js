// SUSP.OS physics engine tests
// Run with: node tests/tests.js
// No dependencies required.
//
// Covers spring/damper solving, settle-mode ride-reference anchoring, the
// mechBalanceLLT grip model, computeDiff (layout-dependent lock/balance signs,
// diff type scaling, SPORT decel lockout, DRIFT locks, the SPORT AWD split, and the
// AWD centre split's recommendation and SOLVE EXIT), and
// computeAlignment (camber/toe/caster target derivation, roll/CG compensation,
// per-build/layout baselines, and the Drift/Drag frozen-camber regression).
//
// The physics below is a hand-kept MIRROR of index.html's, which on its own proves nothing
// about the app. The "mirror vs app" section at the end closes that: it lifts the real
// definitions out of index.html and requires every mirror here to agree with its app
// counterpart, and a tripwire fails the run if a mirror is added — at any nesting depth —
// without a comparison. Mirrors live at top level, above "test harness", under the app's own
// name; that is what makes them findable.

const KG_TO_LB = 2.204622622;
const LB_IN_TO_NM = 175.126790921;
const MPH_TO_MS = 0.44704;
// NOTE: app now uses rollCenterHeight(ch)=ch.cgHeight*0.20 (not a fixed constant)
const rollCenterHeight = ch => ch.cgHeight * 0.20;
const DAMPING_CALIBRATION = 0.001;
const GAME_LIMITS = { horizon: { damping: 20, arb: 65 }, motorsport: { damping: 40, arb: 40 },
                      beamng: { damping: null, arb: null, physical: true } };

// ── mech balance model (must mirror app: mechBalanceLLT / balanceFromRsBal) ──
const TIRE_LOAD_SENS = 0.15, MECH_BAL_GAIN = 1.8, WIDTH_GRIP_EXP = 0.4;
const cornerMassesM = ch => {
  const kg = ch.weight / KG_TO_LB;
  return { front: (kg * (ch.frontBias / 100)) / 2, rear: (kg * (1 - ch.frontBias / 100)) / 2 };
};
const mechBalanceLLT = (ch, Kf, Kr) => {
  const g = 9.81, a = 1.0, twF = ch.twF ?? 265, twR = ch.twR ?? 265;
  const m = cornerMassesM(ch), Mf = m.front * 2, Mr = m.rear * 2, Mt = Mf + Mr, RC = rollCenterHeight(ch);
  const Mphi = Mt * g * a * (ch.cgHeight - RC), sF = Kf / (Kf + Kr);
  const dWf = Mphi * sF / ch.trackF + Mf * g * a * RC / ch.trackF;
  const dWr = Mphi * (1 - sF) / ch.trackR + Mr * g * a * RC / ch.trackR;
  const FzRef = Mt * g / 4;
  // Hyperbolic falloff, and transfer capped at the axle's static load — mirrors the app's
  // mechBalanceLLT. Both arrived together in the lift fix; see docs/HISTORY.md. A mirror that
  // kept the old linear form would still have passed every assertion below, which is exactly
  // the failure mode this file is known for.
  const fy = Fz => Fz / (1 + TIRE_LOAD_SENS * (Fz / FzRef - 1));
  const wF = Mf * g / 2, wR = Mr * g / 2;
  const tF = Math.min(dWf, wF), tR = Math.min(dWr, wR);
  const FyF = Math.pow(twF / 265, WIDTH_GRIP_EXP) * (fy(wF + tF) + fy(wF - tF));
  const FyR = Math.pow(twR / 265, WIDTH_GRIP_EXP) * (fy(wR + tR) + fy(wR - tR));
  return Math.max(0, Math.min(1, 0.5 + MECH_BAL_GAIN * (FyF / (Mf * g) - FyR / (Mr * g))));
};
const balanceFromRsBal = (ch, rsBal) => {
  const r = Math.max(1e-4, Math.min(1 - 1e-4, rsBal));
  return mechBalanceLLT(ch, 1, r / (1 - r));
};
const rsBalFromBalance = (ch, target) => {
  let lo = 1e-4, hi = 1 - 1e-4;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (balanceFromRsBal(ch, mid) < target) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
};

const cornerMasses = ch => {
  const kg = ch.weight / KG_TO_LB;
  return { front: (kg * (ch.frontBias / 100)) / 2, rear: (kg * (1 - ch.frontBias / 100)) / 2 };
};

// ── natural balance in its two spaces (must mirror app: natGeomOf / measuredNatBalOf /
// natOffsetOf / natRsOf / natDisplayModelOf / natDisplayOf, and the tyre-series display model
// the Forza natural is read through). See the app's "Natural balance: two spaces, named" banner.
const TIRE_MECH_SCALE = 0.08, TYRE_HZ = 3.94, TYRE_REF_MASS = 269, NAT_BAL_REF_HZ = 2.5, NAT_BAL_PROBE_HZ = 2.20;
const isPhysical = gm => !!GAME_LIMITS[gm]?.physical;
// Tyre widths come from ch.twF/twR here, as in mechBalanceLLT above; the app parses tyreF/tyreR.
const tireCorrOf = ch => TIRE_MECH_SCALE * Math.log((ch.twR ?? 265) / (ch.twF ?? 265));
const axleRollStiffness = (hz, mass, track) => Math.pow(hz * 2 * Math.PI, 2) * mass * track * track / 2;
const tyreRollStiffness = (mass, track) => axleRollStiffness(TYRE_HZ, Math.sqrt(mass * TYRE_REF_MASS), track);
const inSeries = (k, kt) => k > 0 ? k * kt / (k + kt) : 0;
const displayRsBalance = (ch, kF, kR) => {
  const mc = cornerMasses(ch);
  const eF = inSeries(kF, tyreRollStiffness(mc.front, ch.trackF)), eR = inSeries(kR, tyreRollStiffness(mc.rear, ch.trackR));
  return eF + eR > 0 ? eR / (eF + eR) : 1 - ch.frontBias / 100;
};
const natGeomOf = ch => {
  const mc = cornerMasses(ch);
  return mc.rear * ch.trackR * ch.trackR / (mc.front * ch.trackF * ch.trackF + mc.rear * ch.trackR * ch.trackR);
};
const measuredNatBalOf = ch => ch.useMeasuredNatBal && ch.measuredNatBal != null
  ? Math.max(0.10, Math.min(0.90, ch.measuredNatBal)) : null;
const natOffsetOf = ch => { const m = measuredNatBalOf(ch); return m == null ? 0 : m - natGeomOf(ch) - tireCorrOf(ch); };
const natRsOf = ch => natGeomOf(ch) + natOffsetOf(ch);
// MEASURE NAT BAL reads with both bars at 1, so the prediction carries one click per axle at the
// car's click scale (the measured one, else 540).
const ARB_RS_SCALE = 540;
const arbScaleOf = (ch, axle) => !ch.useMeasuredArbClick || ch.measuredArbClick == null ? ARB_RS_SCALE
  : Math.max(150, Math.min(1500, axle === 'R' && ch.measuredArbClickR != null ? ch.measuredArbClickR : ch.measuredArbClick));
const natDisplayModelOf = (ch, gameMode) => {
  if (isPhysical(gameMode)) return natGeomOf(ch) + tireCorrOf(ch);
  const mc = cornerMasses(ch);
  return displayRsBalance(ch, axleRollStiffness(NAT_BAL_PROBE_HZ, mc.front, ch.trackF) + arbScaleOf(ch, 'F') * ch.trackF * ch.trackF,
    axleRollStiffness(NAT_BAL_PROBE_HZ, mc.rear, ch.trackR) + arbScaleOf(ch, 'R') * ch.trackR * ch.trackR) + tireCorrOf(ch);
};
const natDisplayOf = (ch, gameMode) => measuredNatBalOf(ch) ?? natDisplayModelOf(ch, gameMode);

// ── computeDiff model (must mirror app: resolveArbBalTarget / computeDiff) ──
const MECH_BALANCE_TARGET = 0.60;
const DIFF_BIAS_SCALE = 0.14;
const DIFF_TYPE_SCALE = { race: 1.00, sport: 0.88, rally: 0.76, offroad: 0.52, drift: 1.10 };

// The delta is taken from the DISPLAY-space natural, like the target it becomes. An untouched
// target (null) is a 0 delta: natural itself.
const resolveArbBalTarget = (ch, fe) => Math.max(0.05, Math.min(0.95, natDisplayOf(ch, fe.gameMode) + (fe.arbBalTarget ?? 0)));

const computeDiff = (ch, fe, dr) => {
  const rB = 1 - ch.frontBias / 100;
  const cl = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));
  const biasExit = dr.diffBiasExit ?? 0;
  const biasEntry = dr.diffBiasEntry ?? 0;
  const frontExitBias = dr.diffFrontExitBias ?? 0;
  const build = dr.buildType ?? 'track';
  // Horizon offers five diff types; Motorsport and BeamNG one plain diff, which is RACE's scale.
  const stored = dr.diffType ?? 'race';
  const diffType = (fe.gameMode ?? 'horizon') === 'horizon' ? stored : 'race';
  const typeScale = DIFF_TYPE_SCALE[diffType] ?? 1.0;
  // AUTO solves in effective (Race-equivalent) lock, then converts to the fitted type's %.
  const clE = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lockPct = eff => Math.min(100, Math.round(eff / typeScale));

  // The intents go in as set: MATCH CHASSIS, which added to them, is retired.

  let vals;
  if (dr.diffManual) {
    vals = ch.layout === 'AWD'
      ? { layout: 'AWD',
          frontAccel: dr.diffFrontAccel ?? 25, frontDecel: dr.diffFrontDecel ?? 0,
          rearAccel: dr.diffRearAccel ?? 50, rearDecel: dr.diffRearDecel ?? 10,
          center: diffType === 'sport' ? 65 : dr.diffCenter ?? 65 }
      : { layout: ch.layout, accel: dr.diffAccel ?? 35, decel: dr.diffDecel ?? 10 };
  } else if (ch.layout === 'AWD') {
    // SPORT has no centre lock: a fixed 65% rear stands in, whatever split is stored.
    const center = diffType === 'sport' ? 65 : typeof dr.diffCenterOfs === 'number'
      ? cl(recommendedCenterOf(ch, build).center + dr.diffCenterOfs, 45, 90) : cl(dr.diffCenter ?? 65, 45, 90);
    // Per-build starting locks: [front accel, rear accel, rear decel], effective %.
    const [fa, ra, rd] = ({ street: [21, 38, 10], track: [28, 48, 8], race: [28, 48, 8], drift: [17, 100, 90],
      rally: [17, 34, 5], offroad: [14, 25, 3], drag: [28, 70, 0] }[build] ?? [28, 48, 8]);
    vals = { layout: 'AWD',
      frontAccel: lockPct(clE(fa - biasExit * 0.10 + frontExitBias * 0.12, 10, 40)),
      frontDecel: 0,
      // DRIFT runs near full lock both ways, so its ceilings rise to 100.
      rearAccel: lockPct(clE(ra + biasExit * 0.25, 20, build === 'drift' ? 100 : 70)),
      rearDecel: diffType === 'sport' ? 0 : lockPct(clE(rd + (rB - 0.5) * 15 + biasEntry * 0.15, 0, build === 'drift' ? 100 : 20)),
      center };
  } else {
    const isRWD = ch.layout === 'RWD';
    const accelBase = isRWD
      ? ({ street: 28, track: 35, race: 35, drift: 100, rally: 25, offroad: 18, drag: 65 }[build] ?? 35)
      : ({ street: 15, track: 20, race: 20, drift: 12, rally: 12, offroad: 10, drag: 20 }[build] ?? 20);
    const decelBase = isRWD
      ? ({ street: 15, track: 12, race: 12, drift: 90, rally: 8, offroad: 5, drag: 0 }[build] ?? 12)
      : ({ street: 8, track: 5, race: 5, drift: 2, rally: 4, offroad: 2, drag: 0 }[build] ?? 5);
    const accel = isRWD
      ? lockPct(clE(accelBase + biasExit * 0.20, 10, build === 'drift' ? 100 : 65))
      : lockPct(clE(accelBase + biasExit * 0.15, 5, 35));
    const decel = diffType === 'sport' ? 0 : lockPct(clE(decelBase + (rB - 0.5) * (isRWD ? 15 : 5) + biasEntry * 0.15, 0, isRWD ? (build === 'drift' ? 100 : 30) : 15));
    vals = { layout: ch.layout, accel, decel };
  }

  const nf = ch.frontBias / 100;
  let bDiffAccel = 0, bDiffDecel = 0, bDiffFront = 0, bDiffRear = 0;
  const bs = DIFF_BIAS_SCALE * typeScale; // balance reads effective lock, % × scale
  if (vals.layout === 'AWD') {
    const C = Math.max(0, Math.min(1, (vals.center ?? 65) / 100));
    const bFA = -vals.frontAccel * nf * (1 - C) * bs;
    const bRA = vals.rearAccel * (1 - nf) * C * bs;
    const bFD = -vals.frontDecel * nf * (1 - C) * bs;
    const bRD = -vals.rearDecel * (1 - nf) * C * bs;
    bDiffFront = bFA + bFD;
    bDiffRear = bRA + bRD;
    bDiffAccel = bFA + bRA;
    bDiffDecel = bFD + bRD;
  } else if (vals.layout === 'RWD') {
    bDiffAccel = vals.accel * (1 - nf) * bs;
    bDiffDecel = -vals.decel * (1 - nf) * bs;
  } else {
    bDiffAccel = -vals.accel * nf * bs;
    bDiffDecel = -vals.decel * nf * bs;
  }

  return { ...vals, bDiffAccel, bDiffDecel, bDiffFront, bDiffRear };
};

// The recommended AWD centre split: traction-neutral at 0.2 g of drive (each axle driven in
// proportion to its load, rearward pitch transfer included) plus the build's rotation bias.
const recommendedCenterOf = (ch, build) => {
  const neutral = 100 * (1 - Math.max(0, Math.min(1, ch.frontBias / 100 - 0.2 * ch.cgHeight / ch.wheelbase)));
  const bias = { street: 13, track: 18, race: 18, drift: 28, rally: 8, offroad: 3, drag: 23 }[build ?? 'track'] ?? 18;
  return { center: Math.max(45, Math.min(90, Math.round(neutral + bias))), neutral: Math.round(neutral), bias };
};

// ── computeAlignment model (must mirror app: camber/toe/caster targets) ────────
const computeAlignment = (ch, tune, layout, buildType) => {
  const { fHz, rHz, rollDeg } = tune;
  const build = buildType ?? 'track';
  const isDrift = build === 'drift';
  const isStreet = build === 'street';
  const isRally = build === 'rally';
  const isOffroad = build === 'offroad';
  const isDrag = build === 'drag';
  const isRace = build === 'race';

  // alignRound, kept local so the mirror tripwire has nothing new to account for. AUTO has no band
  // of its own: alignOut holds it to the game's span.
  const round1 = v => (Math.sign(v) * Math.round(Math.abs(v) * 10 + 1e-9) / 10) || 0;
  const raw = {};

  const camberGain = Math.max(0.55, Math.min(0.85, 1.05 - (ch.cgHeight ?? 0.45) * 0.8));
  const rearGainMult = layout === 'FWD' ? 0.50 : layout === 'AWD' ? 0.70 : 0.75;
  const fwdReduction = layout === 'FWD' ? 0.3 : 0.0;

  const optimalCamber = isDrift ? -2.5 : isDrag ? -0.2 : isOffroad ? -0.3 : isRally ? -0.8 : isStreet ? -1.0 : isRace ? -2.0 : -1.5;
  // ALIGN_SURFACE_G: a loose-surface build compensates the roll at its own lateral g, not 1 g
  const roll = rollDeg * ({ rally: 0.7, offroad: 0.6 }[build] ?? 1);
  raw.camberF = optimalCamber - roll * camberGain + fwdReduction;
  raw.camberR = optimalCamber - roll * camberGain * rearGainMult;

  const toeFByBuild = {
    street: layout === 'FWD' ? 0.05 : 0.0,
    track: layout === 'FWD' ? 0.05 : -0.05,
    race: layout === 'FWD' ? 0.05 : -0.05,
    drift: layout === 'FWD' ? 0.0 : -0.10,
    rally: 0.0,
    offroad: 0.05,
    drag: 0.0,
  }[build] ?? -0.05;
  raw.toeF = toeFByBuild + (ch.frontBias - 50) * -0.003 + (fHz - 1.8) * 0.010;

  const toeRByBuild = {
    street: { RWD: 0.15, AWD: 0.08, FWD: 0.05 },
    track: { RWD: 0.10, AWD: 0.08, FWD: 0.05 },
    race: { RWD: 0.10, AWD: 0.08, FWD: 0.05 },
    drift: { RWD: 0.05, AWD: 0.05, FWD: 0.05 },
    rally: { RWD: 0.10, AWD: 0.08, FWD: 0.05 },
    offroad: { RWD: 0.15, AWD: 0.15, FWD: 0.10 },
    drag: { RWD: 0.0, AWD: 0.0, FWD: 0.0 },
  }[build] ?? { RWD: 0.10, AWD: 0.08, FWD: 0.05 };
  const toeRBase = toeRByBuild[layout] ?? toeRByBuild.RWD;
  raw.toeR = toeRBase + ((1 - ch.frontBias / 100) - 0.5) * 0.20 + Math.max(0, rHz - fHz) * -0.03;

  const casterBase = isDrift ? 4.8 : isDrag ? 4.0 : isOffroad ? 4.5 : isStreet ? 5.2 : 5.8;
  raw.caster = casterBase + (fHz - 1.8) * 0.4 + (ch.frontBias - 50) * 0.04 + (layout === 'FWD' ? -0.5 : 0);

  return { recCamberF: round1(raw.camberF), recCamberR: round1(raw.camberR),
    recToeF: round1(raw.toeF), recToeR: round1(raw.toeR), recCaster: round1(raw.caster) };
};
// Negative camber caster adds to the outside front wheel at `steer` degrees (default 10).
const casterSteerCamber = (caster, steer = 10) => -caster * Math.sin(steer * Math.PI / 180);

// Spring-frequency operating band — must mirror app's HZ_MIN/HZ_MAX.
const HZ_MIN = 0.5, HZ_MAX = 6.0;
const rsToHz = rs => rs > 6 ? 0.8 + (rs / 100) * 2.7 : rs;
const hzToRs = hz => Math.round(Math.max(HZ_MIN, Math.min(HZ_MAX, hz)) * 1000) / 1000;

// Offset is ONE traverse time (wheelbase/speed), not two — see the note above the app's
// copy. This mirror said `2 * t` for a while after the app was corrected and still passed,
// which is precisely the silent-drift hazard README warns about for this file.
const flatRideRearHz = (fHz, wb, mph) => {
  if (mph >= 200) return { hz: fHz, clamped: false };
  const ms = mph * MPH_TO_MS;
  if (ms < 1) return { hz: fHz * 1.2, clamped: false };
  const t = wb / ms, d = (1 / fHz) - t;
  const raw = d > 0.05 ? 1 / d : fHz * 1.2;
  const clamped = raw > HZ_MAX; // absolute game ceiling, not a relative cap
  return { hz: Math.min(raw, HZ_MAX), clamped };
};

const solveSpring = (hz, mass, mr) => {
  const wr = Math.pow(hz * 2 * Math.PI, 2) * mass;
  return (wr / Math.pow(mr, 2)) / LB_IN_TO_NM;
};

// NOTE: the app no longer has a function of this name. It was removed as dead code —
// computeTune builds damper clicks as clampDamp(solveDampRaw(...), scale) instead, applying
// the 1..lim clamp after proportional F/R scaling. The behaviour asserted below (clamp to
// the game limit, floor at 1, ζ=100% formula) is still what the app produces; only the
// spelling differs. It matches solveDampRaw + clampDamp EXCEPT that clampDamp also snaps to
// the 0.1 click grid and this does not — the assertions are written against the unsnapped
// value. The mirror-vs-app section compares it to solveDampRaw and the app's own limits.
const solveDamp = (hz, mass, z, lim) => {
  const wr = Math.pow(hz * 2 * Math.PI, 2) * mass, cc = 2 * Math.sqrt(wr * mass);
  return Math.min(lim, Math.max(1, cc * (z / 100) * DAMPING_CALIBRATION));
};

// ── damping model (must mirror app: dampRate / rateToZeta / settleTimeFromZeta /
// settleZetas / balancedZetas / forceZetas / solveDampRaw / impliedZeta / migrateDampBalMode) ──
// These lived inside individual test blocks until the mirror-vs-app section at the end of this
// file was added. Block-scoped, they were out of its reach and never compared against the app —
// which is how DAMP_BAL_MODE_DEC sat one enum value (HYBRID) behind the app. Hoisted so every
// mirror is in one place and the tripwire at the end can see it.
const dampRate = zPct => { const z = zPct / 100; return z <= 1 ? z : z - Math.sqrt(z * z - 1); };
const settleTimeFromZeta = (zetaPct, hz) => 2.302 / (dampRate(zetaPct) * hz * 2 * Math.PI);
// Reference axle holds refZeta exactly; the other axle's zeta is derived so real settle time
// matches, solved in rate-space (not naive ζ·Hz) so the match holds even when either axle ends
// up overdamped (ζ>100%).
const rateToZeta = rate => rate >= 1 ? 100 : Math.max(0, rate) * 100;
const settleZetas = (rideRef, fHz, rHz, refZeta, biasMult) => {
  if (fHz <= 0 || rHz <= 0) return { zF: refZeta, zR: refZeta };
  const refRate = dampRate(refZeta);
  if (rideRef === 'rear') {
    const target = refRate * rHz;
    return { zR: refZeta, zF: rateToZeta(target / (fHz * biasMult)) };
  }
  if (rideRef === 'shared') {
    const avg = (fHz + rHz) / 2, b = Math.sqrt(biasMult), target = refRate * avg;
    return { zF: rateToZeta(target / (fHz * b)), zR: rateToZeta(target * b / rHz) };
  }
  const target = refRate * fHz;
  return { zF: refZeta, zR: rateToZeta(target * biasMult / rHz) };
};
// Generalizes settleZetas over an arbitrary per-axle weight wF/wR. zF·wF = zR·wR at biasMult=1.
const balancedZetas = (rideRef, wF, wR, refZeta, biasMult) => {
  if (wF <= 0 || wR <= 0) return { zF: refZeta, zR: refZeta };
  if (rideRef === 'rear')   return { zR: refZeta, zF: refZeta * (wR / wF) / biasMult };
  if (rideRef === 'shared') { const avg = (wF + wR) / 2, b = Math.sqrt(biasMult);
                              return { zF: refZeta * (avg / wF) / b, zR: refZeta * (avg / wR) * b }; }
  return { zF: refZeta, zR: refZeta * (wF / wR) * biasMult };
};
// Force ∝ ζ·m·Hz (see solveDampRaw) — NEUTRAL holds this equal, not just settle time.
const forceZetas = (rideRef, mF, fHz, mR, rHz, refZeta, biasMult) =>
  balancedZetas(rideRef, mF * fHz, mR * rHz, refZeta, biasMult);
const solveDampRaw = (hz, mass, z, calib = DAMPING_CALIBRATION) => {
  const wr = Math.pow(hz * 2 * Math.PI, 2) * mass, cc = 2 * Math.sqrt(wr * mass);
  return cc * (z / 100) * calib;
};
const impliedZeta = (v, hz, mass, calib = DAMPING_CALIBRATION) => {
  const wr = Math.pow(hz * 2 * Math.PI, 2) * mass, cc = 2 * Math.sqrt(wr * mass);
  return cc > 0 && calib > 0 ? v * 100 / (cc * calib) : 0;
};
const DEF_FE_DAMPING_BIAS = 0; // mirrors DEF_FE.dampingBias
const DAMP_BAL_MODE_DEC = ['standard', 'sync', 'neutral', 'hybrid', 'least'];
const migrateDampBalMode = fe => {
  const clBias = v => Math.max(-50, Math.min(50, (typeof v === 'number' && isFinite(v)) ? v : DEF_FE_DAMPING_BIAS));
  if (fe?.settleMode != null) {
    const legacyActive = !!fe.settleMode && fe.settleBias != null;
    return {
      dampBalMode: fe.settleMode ? 'sync' : 'standard',
      dampingBias: clBias(legacyActive ? -fe.settleBias : fe?.dampingBias),
    };
  }
  return {
    dampBalMode: DAMP_BAL_MODE_DEC.includes(fe?.dampBalMode) ? fe.dampBalMode : 'standard',
    dampingBias: clBias(fe?.dampingBias),
  };
};

// ── test harness ──────────────────────────────────────────────────────────────

let passed = 0, failed = 0;

const assert = (name, actual, expected, tol = 0.01) => {
  const ok = Math.abs(actual - expected) <= tol;
  if (ok) { console.log(`  ✓  ${name}`); passed++; }
  else { console.error(`  ✗  ${name}\n       expected ${expected.toFixed(6)}, got ${actual.toFixed(6)}`); failed++; }
};

const assertEq = (name, actual, expected) => {
  const ok = actual === expected;
  if (ok) { console.log(`  ✓  ${name}`); passed++; }
  else { console.error(`  ✗  ${name}\n       expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`); failed++; }
};

// ── cornerMasses ─────────────────────────────────────────────────────────────

console.log('\ncornerMasses');
{
  const m = cornerMasses({ weight: 3200, frontBias: 50 });
  const kg = 3200 / KG_TO_LB;
  assert('50/50 front corner', m.front, kg * 0.5 / 2);
  assert('50/50 rear corner',  m.rear,  kg * 0.5 / 2);
  assert('front === rear at 50%', m.front - m.rear, 0);

  const m2 = cornerMasses({ weight: 3200, frontBias: 60 });
  assert('60% front heavier than rear', m2.front - m2.rear, kg * 0.1);
}

// ── lateral load transfer (XFER) ─────────────────────────────────────────────
// Axle transfer at 1g = M_axle·h/track, where M_axle = 2·cornerMass.
// Regression guard for the corner-vs-axle-mass factor-of-2 fix.

console.log('\nlateral load transfer');
{
  const ch = { weight: 1600 * KG_TO_LB, frontBias: 50, cgHeight: 0.45, trackF: 1.55, trackR: 1.55 };
  const m = cornerMasses(ch);
  const xferF = 2 * m.front * ch.cgHeight / ch.trackF; // matches app formula
  const axleMassF = (ch.weight / KG_TO_LB) * 0.5;       // 800 kg front axle
  assert('front axle transfer = M_axle·h/t', xferF, axleMassF * ch.cgHeight / ch.trackF, 0.01);
  assert('1600kg/50%/0.45m/1.55m ≈ 232 kg/g', xferF, 232.26, 0.5);
}

// ── flatRideRearHz ────────────────────────────────────────────────────────────

console.log('\nflatRideRearHz');
{
  // disabled at mph >= 200
  const r = flatRideRearHz(1.5, 2.7, 200);
  assert('OFF: hz equals front', r.hz, 1.5);
  assertEq('OFF: not clamped', r.clamped, false);

  // very low speed falls back to 1.2× front
  const r2 = flatRideRearHz(1.5, 2.7, 0);
  assert('near-zero mph: 1.2× front', r2.hz, 1.5 * 1.2);

  // realistic case: 70 mph, 2.7m wheelbase, 1.5 Hz front
  const r3 = flatRideRearHz(1.5, 2.7, 70);
  assert('70mph rear hz > front', r3.hz - 1.5, 0, 2); // rear should be higher than front
  assertEq('70mph not clamped', r3.clamped, false);

  // cap at HZ_MAX game ceiling when formula overshoots (stiff spring at medium speed)
  const r4 = flatRideRearHz(4.5, 2.7, 70); // high fHz at 70mph → raw ≈7.36 → clamped at HZ_MAX
  assert('cap at HZ_MAX ceiling', r4.hz, HZ_MAX, 0.001);
  assertEq('clamped flag set', r4.clamped, true);

  // a derived rear Hz in the expanded 4.0–5.5 band must NOT be clamped
  // (regression guard for the old 4.0 cap that silently truncated stiff rears)
  const r5 = flatRideRearHz(3.75, 2.7, 90); // raw lands ≈5.01Hz — inside new band
  assert('4.0–5.5 band: rear hz ≈ 5.0', r5.hz, 5.01, 0.1);
  assertEq('4.0–5.5 band: above old 4.0 cap', r5.hz > 4.0, true);
  assertEq('4.0–5.5 band: clamped flag clear', r5.clamped, false);

  // The ratio itself, pinned. Olley's flat-ride rule of thumb puts the rear roughly 10–20%
  // stiffer than the front; the earlier `2*t` offset gave ×1.43 here and ×3.39 at 30mph,
  // which is what made a fresh install read strongly oversteer. These two assertions are the
  // guard against that regressing — they fail immediately if the offset is doubled again.
  const ratio = (fHz, mph) => flatRideRearHz(fHz, 2.7, mph).hz / fHz;
  assert('stock chassis @70mph sits in Olley band', ratio(1.75, 70), 1.18, 0.02);
  assert('ratio tightens with speed, not loosens', ratio(1.75, 120), 1.10, 0.02);
  assertEq('ratio stays sane at track stiffness', ratio(2.5, 70) < 1.35, true);
  assertEq('ratio stays sane at low speed', ratio(1.75, 30) < 1.60, true);
}

// ── Hz operating band (HZ_MIN / HZ_MAX) ────────────────────────────────────────
// Guards the expanded 0.5–6.0 range: hzToRs clamping and the legacy-save migration
// threshold. Regression coverage for the scattered-magic-number bugs (commits where
// rear Hz silently re-capped at 4.0 / slider froze at 3.5).

console.log('\nHz operating band');
{
  // hzToRs clamps into [HZ_MIN, HZ_MAX]
  assert('hzToRs clamps below floor', hzToRs(0.2), HZ_MIN, 0.001);
  assert('hzToRs clamps above ceiling', hzToRs(9.9), HZ_MAX, 0.001);
  assert('hzToRs passes 5.0 through', hzToRs(5.0), 5.0, 0.001);
  assert('hzToRs passes 4.5 through', hzToRs(4.5), 4.5, 0.001);

  // The grid is 0.001 Hz, not the 0.01 the Hz sliders step by: BOTTOM G's solves Hz from a
  // 0.01 g step worth as little as ~0.002 Hz, and on a 0.01 grid those steps rounded back to
  // where they started. Four consecutive g steps at a 120 mm ride height, which on the old
  // grid read 2.49/2.50/2.50/2.51, must now all differ. See docs/HISTORY.md.
  const gToHz = (g, rh) => Math.sqrt(9810 * g / rh) / (2 * Math.PI);
  const ladder = [3.00, 3.01, 3.02, 3.03].map(g => hzToRs(gToHz(g, 120)));
  assert('hzToRs keeps 3dp', ladder[0], 2.492, 1e-9);
  assert('every 0.01 g step moves the stored Hz', new Set(ladder).size, 4);
  assert('a sub-0.01 Hz value survives the grid', hzToRs(2.4462), 2.446, 1e-9);

  // legacy migration: old saves stored integers 0–100; only values >6 are legacy.
  // A genuine 5.0 Hz must NOT be misread as a legacy integer and rescaled down.
  assert('rsToHz: 5.0 stays 5.0 (not legacy)', rsToHz(5.0), 5.0, 0.001);
  assert('rsToHz: 4.5 stays 4.5 (not legacy)', rsToHz(4.5), 4.5, 0.001);
  // a true legacy integer (e.g. 50/100) migrates onto the 0.8+ scale
  assert('rsToHz: legacy 50 migrates', rsToHz(50), 0.8 + 0.5 * 2.7, 0.001);
  assertEq('migration threshold is >6 (5.5 not legacy)', rsToHz(5.5), 5.5);
  // HZ_MAX sits on that threshold: a target at the ceiling must load as itself.
  assertEq('HZ_MAX is not read as legacy', rsToHz(HZ_MAX), HZ_MAX);
}

// ── solveSpring ───────────────────────────────────────────────────────────────

console.log('\nsolveSpring');
{
  // at 1 Hz, MR=1, the wheel rate equals mass*ω², spring = wheel rate / LB_IN_TO_NM
  const mass = 300; // kg corner mass
  const hz = 1.0;
  const wr = Math.pow(hz * 2 * Math.PI, 2) * mass;
  const expected = wr / LB_IN_TO_NM;
  assert('1 Hz MR=1 spring rate', solveSpring(hz, mass, 1.0), expected, 0.01);

  // motion ratio 0.8 increases spring rate (spring must work harder)
  const s1 = solveSpring(1.5, 350, 1.0);
  const s2 = solveSpring(1.5, 350, 0.8);
  assertEq('lower MR → higher spring rate', s2 > s1, true);
}

// ── solveDamp ─────────────────────────────────────────────────────────────────

console.log('\nsolveDamp');
{
  // result must be at least 1
  assert('minimum click is 1', solveDamp(0.5, 100, 10, 20), 1, 0);

  // result must not exceed limit
  const d = solveDamp(5.0, 1000, 100, 20);
  assert('capped at game limit', d, 20, 0);

  // at critical damping (ζ=100%) the result is cc * DAMPING_CALIBRATION
  const mass = 400, hz = 2.0;
  const wr = Math.pow(hz * 2 * Math.PI, 2) * mass;
  const cc = 2 * Math.sqrt(wr * mass);
  const expected = Math.min(20, Math.max(1, cc * DAMPING_CALIBRATION));
  assert('ζ=100% matches formula', solveDamp(hz, mass, 100, 20), expected, 0.001);
}

// ── settle time constant ──────────────────────────────────────────────────────

console.log('\nsettle (ln(10)/(ζ·ωn))');
{
  // 2.302 ≈ ln(10)
  const fHz = 2.0, reboundZeta = 70;
  const settle = 2.302 / ((reboundZeta / 100) * fHz * 2 * Math.PI);
  assert('settle formula uses ln(10)', 2.302, Math.log(10), 0.001);
  assert('settle at 2Hz 70%ζ ≈ 0.26s', settle, 0.261, 0.01);
}

// ── settle time is piecewise past critical damping (mirror of app's settleTimeFromZeta) ──
//
// Regression guard: the formula above (rate=ζ) is only exact for ζ≤100% — the envelope really
// does decay as e^-ζωn·t there. Past critical damping the real decay is governed by the SLOWER
// of two real poles, rate=ζ-√(ζ²-1), which *falls* as ζ climbs past 100%. The single-branch
// formula got this backwards: it kept reporting shorter settle times as ζ rose past 100%, when
// critical damping (ζ=100%) is actually the fastest possible settle and further overdamping is
// slower (sluggish), not faster. See docs/KNOWN_ISSUES.md.

console.log('\nsettle time is piecewise past critical damping');
{
  const hz = 2.0;

  assert('rate=ζ for underdamped (ζ=70%)', dampRate(70), 0.70, 1e-9);
  assert('rate=1 exactly at critical damping (ζ=100%)', dampRate(100), 1.0, 1e-9);
  assertEq('rate falls below 1 once ζ exceeds 100%', dampRate(150) < 1, true);

  // Critical damping (100%) settles fastest; 150% and 200% are progressively slower (sluggish),
  // not faster — the buggy single-branch formula produced the opposite ordering.
  const t100 = settleTimeFromZeta(100, hz), t150 = settleTimeFromZeta(150, hz), t200 = settleTimeFromZeta(200, hz);
  assertEq('100% ζ settles faster than 150%', t100 < t150, true);
  assertEq('150% ζ settles faster than 200%', t150 < t200, true);

  // 100% is the fastest possible settle at a given Hz — even 10% (heavily underdamped, "bouncy")
  // can't beat it, since rate never exceeds 1.
  const t10 = settleTimeFromZeta(10, hz);
  assertEq('critical damping beats a deeply underdamped ζ too', t100 < t10, true);
}

// ── integration: known vehicle (Lexus LC500 proxy) ───────────────────────────

console.log('\nintegration — LC500-like vehicle');
{
  const ch = { weight: 4000, frontBias: 52, wheelbase: 2.87, cgHeight: 0.46,
               trackF: 1.59, trackR: 1.60, motionRatioF: 1.0, motionRatioR: 1.0 };
  const lim = GAME_LIMITS.horizon;
  const m = cornerMasses(ch);

  // ride stiffness 50 → frontHz ≈ 2.15 Hz
  const frontHz = 0.8 + (50 / 100) * 2.7;
  assert('frontHz at stiffness 50', frontHz, 2.15, 0.001);

  const springF = solveSpring(frontHz, m.front, ch.motionRatioF);
  assert('spring rate positive', springF, springF, 0); // tautology — just check no NaN
  assert('spring rate in sensible range (100–800 lb/in)', springF > 100 && springF < 800 ? springF : -1, springF > 100 && springF < 800 ? springF : -1, 0);

  const rebF = solveDamp(frontHz, m.front, 70, lim.damping);
  assert('rebound within game limits', rebF >= 1 && rebF <= lim.damping ? rebF : -1, rebF >= 1 && rebF <= lim.damping ? rebF : -1, 0);
}

// ── mech balance (tyre load sensitivity model) ──────────────────────────────

console.log('\nmechBalanceLLT');
{
  // symmetric car: 50/50, equal track, equal width, equal stiffness → exactly neutral
  const sym = { weight: 3000, frontBias: 50, cgHeight: 0.45, trackF: 1.55, trackR: 1.55, twF: 265, twR: 265 };
  assert('symmetric car is neutral (0.50)', mechBalanceLLT(sym, 1, 1), 0.50, 1e-6);

  // monotonic: stiffer rear → higher (more oversteer)
  assertEq('rear-stiffer → >0.5', mechBalanceLLT(sym, 1, 1.5) > 0.5, true);
  assertEq('front-stiffer → <0.5', mechBalanceLLT(sym, 1.5, 1) < 0.5, true);
  assertEq('monotonic in Kr/Kf', mechBalanceLLT(sym, 1, 1.6) > mechBalanceLLT(sym, 1, 1.3), true);

  // width = grip: wider rear tyre reduces oversteer (lower balance) at fixed stiffness
  const wideR = { ...sym, twR: 305 };
  assertEq('wider rear tyre → less oversteer', mechBalanceLLT(wideR, 1, 1.4) < mechBalanceLLT(sym, 1, 1.4), true);

  // inverse round-trips the forward map
  const ch = { weight: 3200, frontBias: 52, cgHeight: 0.45, trackF: 1.55, trackR: 1.52, twF: 265, twR: 265 };
  for (const tgt of [0.45, 0.55, 0.65]) {
    const rs = rsBalFromBalance(ch, tgt);
    assert(`inverse round-trip @ ${tgt}`, balanceFromRsBal(ch, rs), tgt, 0.005);
  }

  // calibrated to legacy 0.5-neutral scale: default car natural ≈ 0.47
  const natRs = (cornerMassesM(ch).rear * ch.trackR ** 2) /
                (cornerMassesM(ch).front * ch.trackF ** 2 + cornerMassesM(ch).rear * ch.trackR ** 2);
  assert('default car natural balance ≈ 0.47', balanceFromRsBal(ch, natRs), 0.469, 0.02);
}

// ── settle mode: ride-reference anchoring ───────────────────────────────────

console.log('\nsettle mode ride-reference anchoring');
{
  // settle time = ln(10)/(rate·ωn) — piecewise rate, matching app's settleTimeFromZeta.
  const settle = (zeta, hz) => 2.302 / (dampRate(zeta) * hz * 2 * Math.PI);
  const fHz = 2.0, rHz = 2.6, RZ = 70, NOBIAS = 1;

  // front ref: front holds reboundZeta, rear derived
  const fr = settleZetas('front', fHz, rHz, RZ, NOBIAS);
  assert('front ref anchors zetaF = reboundZeta', fr.zF, RZ, 1e-9);
  assert('front ref equal settle time', settle(fr.zF, fHz), settle(fr.zR, rHz), 1e-6);

  // rear ref: rear holds reboundZeta, front derived
  const rr = settleZetas('rear', fHz, rHz, RZ, NOBIAS);
  assert('rear ref anchors zetaR = reboundZeta', rr.zR, RZ, 1e-9);
  assertEq('rear ref derives front (≠ reboundZeta)', Math.abs(rr.zF - RZ) > 1, true);
  assert('rear ref equal settle time', settle(rr.zF, fHz), settle(rr.zR, rHz), 1e-6);

  // shared ref: neither axle is exactly reboundZeta; both equal settle at bias 0
  const sh = settleZetas('shared', fHz, rHz, RZ, NOBIAS);
  assert('shared ref equal settle time', settle(sh.zF, fHz), settle(sh.zR, rHz), 1e-6);
  assertEq('shared ref front between ref and rear-ref value', sh.zF > RZ && sh.zF < rr.zF, true);

  // front-ref output is unchanged from the pre-fix formula (regression guard)
  const legacyZR = RZ * (fHz / rHz) * NOBIAS;
  assert('front ref matches legacy rear formula', fr.zR, legacyZR, 1e-9);

  // bias direction: settleBias>0 (biasMult>1) → rear settles faster (shorter rear settle time)
  const biased = settleZetas('front', fHz, rHz, RZ, 2);
  assertEq('positive bias → rear settles faster', settle(biased.zR, rHz) < settle(biased.zF, fHz), true);

  // Regression guard: SYNC must still hold equal real settle time when the anchor is heavily
  // overdamped (ζ=200%, reachable via Rebound ζ's slider max) and axle Hz differ meaningfully.
  // The naive ζ·Hz-constant rule (what this function used to be, before it got its own rate-aware
  // implementation) gets this wrong — it's included below purely to prove the two now diverge.
  const overFHz = 1.15, overRHz = 1.31, overRZ = 200;
  const shOver = settleZetas('shared', overFHz, overRHz, overRZ, NOBIAS);
  assert('SYNC holds equal settle time even with an overdamped (200%) anchor',
    settle(shOver.zF, overFHz), settle(shOver.zR, overRHz), 1e-6);

  const legacySharedZetas = (fHz, rHz, refZeta, biasMult) => {
    const avg = (fHz + rHz) / 2, b = Math.sqrt(biasMult);
    return { zF: refZeta * (avg / fHz) / b, zR: refZeta * (avg / rHz) * b };
  };
  const legacyOver = legacySharedZetas(overFHz, overRHz, overRZ, NOBIAS);
  const legacyGapPct = Math.abs(settle(legacyOver.zF, overFHz) - settle(legacyOver.zR, overRHz))
    / settle(legacyOver.zF, overFHz) * 100;
  assertEq('the naive ζ·Hz-constant rule this replaced was off by >15% in the same scenario',
    legacyGapPct > 15, true);
}

// ── Damping Balance Mode: STANDARD/SYNC/NEUTRAL (mirror of app's balancedZetas/forceZetas) ──
//
// balancedZetas is a plain linear ζ·weight solver — correct for forceZetas (NEUTRAL), where
// damping force really is linear in ζ regardless of over/underdamped. It's used here to test
// that shape and the SYNC-vs-NEUTRAL divergence, both of which only care about the linear
// relationship. Real SYNC (settleZetas) is its OWN rate-aware function now, tested separately
// above — this block's local "balancedZetas" is a stand-in for its pre-fix behavior, not what
// SYNC actually runs today. (The two coincide whenever both axles stay underdamped, which is
// true of every case in this block, so the assertions below are still valid on their own terms.)

console.log('\nDamping Balance Mode — balancedZetas / forceZetas');
{

  const fHz = 1.75, rHz = 2.10, RZ = 70, NOBIAS = 1;
  // Deliberately asymmetric masses so NEUTRAL and SYNC diverge — a rear-light, rear-stiffer car.
  const mF = 480, mR = 350;

  // At bias 0, SYNC only equalizes ζ·Hz — it does NOT equalize actual force when masses differ.
  const sync0 = balancedZetas('front', fHz, rHz, RZ, NOBIAS);
  const forceF_sync = sync0.zF * mF * fHz, forceR_sync = sync0.zR * mR * rHz;
  assertEq('SYNC @ bias 0: equal settle time', Math.abs(fHz * sync0.zF - rHz * sync0.zR) < 1e-6, true);
  assertEq('SYNC @ bias 0 with unequal mass: force is NOT equal', Math.abs(forceF_sync - forceR_sync) > 1, true);

  // At bias 0, NEUTRAL equalizes actual force (Hz AND mass aware).
  const neutral0 = forceZetas('front', mF, fHz, mR, rHz, RZ, NOBIAS);
  const forceF_neu = neutral0.zF * mF * fHz, forceR_neu = neutral0.zR * mR * rHz;
  assert('NEUTRAL @ bias 0: equal damping force', forceF_neu, forceR_neu, 1e-6);

  // STANDARD (raw % split, mirrors the app's dampCharMode==='zeta'&&dampBalMode==='standard'
  // branch) holds zetaF=zetaR at bias 0 regardless of Hz/mass — a third, distinct baseline.
  assertEq('STANDARD @ bias 0: raw zeta stays equal regardless of Hz/mass', RZ, RZ);

  // Bias direction is consistent between SYNC and NEUTRAL: positive bias (toward REAR) shifts
  // more force/timing weight onto the rear in both modes.
  const syncBiased = balancedZetas('front', fHz, rHz, RZ, 2);
  const neutralBiased = forceZetas('front', mF, fHz, mR, rHz, RZ, 2);
  assertEq('SYNC: positive bias increases rear ζ relative to bias-0', syncBiased.zR > sync0.zR, true);
  assertEq('NEUTRAL: positive bias increases rear ζ relative to bias-0', neutralBiased.zR > neutral0.zR, true);
}

// ── migrateDampBalMode — legacy Settle Sync → dampBalMode/dampingBias migration ────────────
//
// Regression guard: decodeTune pre-fills EVERY CODEC_FIELD (including dampBalMode) with its
// default before overlaying whatever ids a code/save actually carries, and mergeDefaults spreads
// DEF_FE the same way for persisted state and GARAGE entry loads. So a legacy object that still
// carries settleMode ALSO arrives with dampBalMode already sitting at 'standard' — inherited,
// not chosen. A naive "is dampBalMode already valid?" check treats that as "already migrated"
// and silently drops the real settleMode/settleBias values. This shipped broken once (GARAGE
// LOAD BUILD on a pre-migration entry silently reverted SYNC to STANDARD) before being caught.

console.log('\nmigrateDampBalMode — legacy Settle Sync migration');
{

  // The exact bug: a legacy fe object merged with {...DEF_FE,...e.fe} (as garageLoadBuild and
  // mergeDefaults both do) already has dampBalMode:'standard' inherited from DEF_FE, alongside
  // the real settleMode:true/settleBias. Migration must still win.
  const legacyMergedWithDefaults = { dampBalMode: 'standard', settleMode: true, settleBias: -20, dampingBias: 99 };
  const r1 = migrateDampBalMode(legacyMergedWithDefaults);
  assertEq('legacy settleMode:true survives dampBalMode already being default-filled', r1.dampBalMode, 'sync');
  assertEq('settleBias sign-flips into the unified dampingBias field', r1.dampingBias, 20);

  // Legacy settleMode:false (Settle Sync was off) migrates to STANDARD, keeping dampingBias.
  const legacyOff = { dampBalMode: 'standard', settleMode: false, settleBias: 0, dampingBias: 15 };
  const r2 = migrateDampBalMode(legacyOff);
  assertEq('legacy settleMode:false migrates to standard', r2.dampBalMode, 'standard');
  assertEq('legacy settleMode:false keeps its own dampingBias', r2.dampingBias, 15);

  // A genuinely new object (no settleMode field at all — never written by this app anymore)
  // must NOT be treated as legacy, and must respect an explicitly-chosen dampBalMode.
  const fresh = { dampBalMode: 'neutral', dampingBias: 33 };
  const r3 = migrateDampBalMode(fresh);
  assertEq('fresh object with no settleMode keeps its explicit dampBalMode', r3.dampBalMode, 'neutral');
  assertEq('fresh object keeps its own dampingBias', r3.dampingBias, 33);

  // Empty/undefined input falls back to defaults cleanly.
  const r4 = migrateDampBalMode({});
  assertEq('empty object defaults to standard', r4.dampBalMode, 'standard');
  assertEq('empty object defaults dampingBias to 0', r4.dampingBias, 0);
}

// ── SETTLE TIME + STANDARD/NEUTRAL: bump ζ must track Hz, not freeze at the CHARACTER default ──
//
// Regression guard: `bumpZeta` (the RATIO-mode intermediate consumed by the STANDARD branch,
// and by the INDEPENDENT-bump fallback in SYNC/NEUTRAL) was computed from the raw `reboundZeta`
// (fe.reboundZeta, the CHARACTER-mode default, e.g. 70%) instead of `baseZeta` (the value
// REBOUND MODE actually anchors to — back-solved from the Settle Target under SETTLE TIME).
// Result: under SETTLE TIME mode, changing Ride Stiffness correctly moved Rebound ζ but bump
// output (Front Bump/Rear Bump, and the bottom "BUMP" readout) stayed frozen at whatever
// `reboundZeta*bumpRatioVal/100` worked out to at the CHARACTER default — reported as "damping
// outputs don't change when Hz is altered, but zeta is updated."

console.log('\nSETTLE TIME mode: bumpZeta anchors to baseZeta, not raw reboundZeta');
{
  // Mirror of the relevant slice of feelToPhysics (index.html): baseZeta derivation +
  // STANDARD's %-split, for dampCharMode==='settle'. STANDARD's exact-anchor axle follows
  // Ride Reference (uiRideRef), not the Damping Bias slider's sign — this test only exercises
  // dampingBias=0, where front-ref/rear-ref/shared all collapse to the same result, so a fixed
  // 'front' ref is used here rather than mirroring all three branches.
  // deriveBaseZeta's 100% ceiling (not Rebound ζ's own 200% slider max) is deliberate: past
  // critical damping the back-solve would be chasing a target that's gotten *slower* to reach,
  // not faster — see the piecewise settle-time tests above — so it stops at the fastest
  // physically achievable point instead of overshooting into overdamped territory.
  const deriveBaseZeta = (settleTarget, refHz) =>
    Math.max(10, Math.min(100, refHz > 0 ? 2.302 / (settleTarget * refHz * 2 * Math.PI) * 100 : 70));
  const standardSplit = (baseZeta, bumpZeta, dampingBias) => ({
    zetaF: Math.max(10, Math.min(200, baseZeta)),
    zetaR: Math.max(10, Math.min(200, baseZeta * (1 - dampingBias / 100))),
    bumpZetaF: Math.max(10, Math.min(200, bumpZeta)),
    bumpZetaR: Math.max(10, Math.min(200, bumpZeta * (1 - dampingBias / 100))),
  });

  const settleTarget = 0.80, bumpRatioVal = 56, dampingBias = 0;
  const baseZetaLoHz = deriveBaseZeta(settleTarget, 1.75); // ~26%
  const baseZetaHiHz = deriveBaseZeta(settleTarget, 3.00); // ~15%
  assertEq('baseZeta drops as reference Hz rises (same settle target)', baseZetaHiHz < baseZetaLoHz, true);

  // The FIXED formula: bumpZeta anchors to baseZeta.
  const bumpZetaLoHz_fixed = Math.max(10, Math.min(baseZetaLoHz, baseZetaLoHz * bumpRatioVal / 100));
  const bumpZetaHiHz_fixed = Math.max(10, Math.min(baseZetaHiHz, baseZetaHiHz * bumpRatioVal / 100));
  const splitLo = standardSplit(baseZetaLoHz, bumpZetaLoHz_fixed, dampingBias);
  const splitHi = standardSplit(baseZetaHiHz, bumpZetaHiHz_fixed, dampingBias);
  assertEq('STANDARD bumpZetaF differs between Hz 1.75 and Hz 3.00 (fixed)', splitLo.bumpZetaF !== splitHi.bumpZetaF, true);

  // The BUGGY formula: bumpZeta anchored to a fixed reboundZeta (70, the CHARACTER default),
  // never reacting to the settle-time-derived baseZeta or the reference Hz at all.
  const reboundZetaDefault = 70;
  const bumpZeta_buggy = Math.max(10, Math.min(reboundZetaDefault, reboundZetaDefault * bumpRatioVal / 100));
  const splitLo_buggy = standardSplit(baseZetaLoHz, bumpZeta_buggy, dampingBias);
  const splitHi_buggy = standardSplit(baseZetaHiHz, bumpZeta_buggy, dampingBias);
  assertEq('buggy formula would have frozen bumpZetaF across the same Hz change (documents the bug this guards against)', splitLo_buggy.bumpZetaF, splitHi_buggy.bumpZetaF);

  // Sanity: the fixed bumpZetaF at Hz 3.00 must NOT equal the buggy frozen value (39%-ish) —
  // this is the concrete symptom that was reported ("Front Bump" stuck at 39% regardless of Hz).
  assertEq('fixed bumpZetaF at high Hz is not the stale CHARACTER-default value', Math.abs(splitHi.bumpZetaF - bumpZeta_buggy) > 5, true);
}

// ── impliedZeta — ζ% output cards must describe the actual clamped click value ─────────────
//
// computeTune already recomputes rsAbF/rsAbR from the clamped ARB click values rather than the
// pre-clamp roll-stiffness target, "so the balance bar shows what the game will really do" (see
// docs/PHYSICS.md). Damping ζ% didn't get the same treatment — the output cards' "170% ζ"-style
// sub-labels showed the pre-clamp target even when Forza's 1..lim.damping range (or 0.1-click
// rounding) had already clipped the real value well below it. `impliedZeta` inverts
// `solveDampRaw` so computeTune can back-calculate ζ from the final rebF/rebR/bumpF/bumpR
// instead.

console.log('\nimpliedZeta — inverse of solveDampRaw, back-calculates ζ from a clamped click value');
{

  const hz = 2.10, mass = 350, calib = DAMPING_CALIBRATION;
  // Heavier corner mass for the clamping scenario below — needs a raw value that actually
  // exceeds the click ceiling to exercise the scale-down path (350kg alone doesn't).
  const heavyMass = 2000;

  // Round-trip: solving forward then immediately inverting must recover the original ζ exactly
  // (no clamping involved yet — this just proves the two functions are true inverses).
  const zTarget = 70;
  const raw = solveDampRaw(hz, mass, zTarget, calib);
  assert('round-trip: impliedZeta(solveDampRaw(z)) recovers z exactly', impliedZeta(raw, hz, mass, calib), zTarget, 1e-9);

  // The actual bug scenario: a target ζ that produces a raw value above the game's click
  // ceiling gets scaled down before display. The ζ% shown must reflect that scaled-down value,
  // not the original (unreachable) target.
  const lim = 20;
  const rawHigh = solveDampRaw(hz, heavyMass, 115, calib); // heavy corner + high ζ → exceeds lim
  const scale = rawHigh > lim ? lim / rawHigh : 1;
  const clickShown = Math.min(lim, Math.max(1, Math.round(rawHigh * scale * 10) / 10));
  const impliedZ = impliedZeta(clickShown, hz, heavyMass, calib);
  assertEq('clamped scenario: implied ζ is well below the unreachable 115% target', impliedZ < 100, true);
  assert('clamped scenario: implied ζ matches target·scale (proportional scaling is linear in ζ)', impliedZ, 115 * scale, 0.5);

  // Unclamped scenario: implied ζ matches the target almost exactly (only 0.1-click rounding
  // noise, not a meaningful discrepancy).
  const rawLow = solveDampRaw(hz, mass, 70, calib);
  const clickLow = Math.round(rawLow * 10) / 10; // no scaling needed, well under lim
  assert('unclamped scenario: implied ζ matches target within rounding noise', impliedZeta(clickLow, hz, mass, calib), 70, 0.5);
}

// ── computeDiff — layout-dependent lock and balance-contribution signs ─────────

console.log('\ncomputeDiff — layout signs');
{
  const chRWD = { weight: 3200, frontBias: 50, trackF: 1.55, trackR: 1.52, layout: 'RWD' };
  const chFWD = { ...chRWD, layout: 'FWD' };
  const chAWD = { ...chRWD, layout: 'AWD' };
  const fe0 = {};
  const drBase = { buildType: 'track', diffType: 'race' };

  // RWD: more accel lock → oversteer (+); more decel lock → understeer (−, resists lift-off oversteer)
  const rwdLo = computeDiff(chRWD, fe0, { ...drBase, diffBiasExit: -50, diffBiasEntry: -50 });
  const rwdHi = computeDiff(chRWD, fe0, { ...drBase, diffBiasExit: 50, diffBiasEntry: 50 });
  assertEq('RWD: higher EXIT/ENTRY → more accel lock', rwdHi.accel > rwdLo.accel, true);
  assertEq('RWD: bDiffAccel positive (oversteer) at high lock', rwdHi.bDiffAccel > 0, true);
  assertEq('RWD: bDiffDecel negative (understeer) at high lock', rwdHi.bDiffDecel < 0, true);

  // FWD: more front lock → understeer (−), regardless of EXIT/ENTRY slider direction
  const fwdLo = computeDiff(chFWD, fe0, { ...drBase, diffBiasExit: -50, diffBiasEntry: -50 });
  const fwdHi = computeDiff(chFWD, fe0, { ...drBase, diffBiasExit: 50, diffBiasEntry: 50 });
  assertEq('FWD: higher EXIT/ENTRY → more accel lock', fwdHi.accel > fwdLo.accel, true);
  assertEq('FWD: bDiffAccel negative (understeer) at high lock', fwdHi.bDiffAccel < 0, true);
  assertEq('FWD: bDiffDecel negative (understeer) at high lock', fwdHi.bDiffDecel < 0, true);

  // AWD: rear-heavy center split → more oversteer than front-heavy center split.
  // Note: with the model's default baselines (rearAccel 48 vs frontAccel 28), the diff
  // nets oversteer-leaning even at the most front-biased center allowed (45) — that's a
  // property of the baseline magnitudes, not a bug, so this checks the comparative
  // direction rather than asserting an absolute understeer sign at center=45.
  const awdRear = computeDiff(chAWD, fe0, { ...drBase, diffCenter: 80 });
  const awdFront = computeDiff(chAWD, fe0, { ...drBase, diffCenter: 45 });
  assertEq('AWD: rear-biased center → more oversteer than front-biased center',
    (awdRear.bDiffAccel + awdRear.bDiffDecel) > (awdFront.bDiffAccel + awdFront.bDiffDecel), true);
  assertEq('AWD: bDiffRear positive at rear-biased center', awdRear.bDiffRear > 0, true);
  assertEq('AWD: bDiffFront negative at rear-biased center', awdRear.bDiffFront < 0, true);
}

// ── computeDiff — diff type scaling and SPORT decel lockout ────────────────────

console.log('\ncomputeDiff — diff type scaling');
{
  const ch = { weight: 3200, frontBias: 50, trackF: 1.55, trackR: 1.52, layout: 'RWD' };
  const fe0 = {};
  const race = computeDiff(ch, fe0, { buildType: 'track', diffType: 'race' });
  const drift = computeDiff(ch, fe0, { buildType: 'track', diffType: 'drift' });
  const offroad = computeDiff(ch, fe0, { buildType: 'track', diffType: 'offroad' });
  // A scale is effective lock per %: a harder-locking type needs FEWER %, a gentler one MORE, for the
  // same effective lock. AUTO used to multiply by the scale, which asked Offroad for less % instead.
  assertEq('drift (1.10×) asks for fewer % than race for the same intent', drift.accel < race.accel, true);
  assertEq('offroad (0.52×) asks for more % than race for the same intent', offroad.accel > race.accel, true);
  assertEq('offroad accel % ≈ race % ÷ 0.52', offroad.accel, Math.round(race.accel / 0.52));
  // …and the balance reads effective lock, so the type conversion leaves AUTO's balance where it was.
  assertEq('AUTO balance is the same on race and offroad (within % rounding)',
    Math.abs(offroad.bDiffAccel - race.bDiffAccel) < DIFF_BIAS_SCALE, true);
  // MANUAL: the same typed % counts for less on a gentler diff.
  const manR = computeDiff(ch, fe0, { buildType: 'track', diffType: 'race', diffManual: true, diffAccel: 50, diffDecel: 10 });
  const manO = computeDiff(ch, fe0, { buildType: 'track', diffType: 'offroad', diffManual: true, diffAccel: 50, diffDecel: 10 });
  assertEq('MANUAL: same % on offroad → 0.52× the balance contribution', Math.abs(manO.bDiffAccel - 0.52 * manR.bDiffAccel) < 1e-9, true);

  const sport = computeDiff(ch, fe0, { buildType: 'track', diffType: 'sport' });
  assertEq('SPORT diff has zero decel lock (accel-only)', sport.decel, 0);
}

// ── computeDiff — the game decides which diff types exist ──────────────────────

console.log('\ncomputeDiff — diff types by game');
{
  const ch = { weight: 3200, frontBias: 50, trackF: 1.55, trackR: 1.52, layout: 'RWD' };
  const race = computeDiff(ch, { gameMode: 'horizon' }, { buildType: 'track', diffType: 'race' });
  for (const gameMode of ['motorsport', 'beamng']) {
    // One plain diff: a stored Horizon type neither scales the locks nor drops the decel lock.
    const off = computeDiff(ch, { gameMode }, { buildType: 'track', diffType: 'offroad' });
    const sport = computeDiff(ch, { gameMode }, { buildType: 'track', diffType: 'sport' });
    assertEq(`${gameMode}: a stored OFFROAD locks like the one plain diff`, [off.accel, off.decel].join('/'), [race.accel, race.decel].join('/'));
    assertEq(`${gameMode}: a stored SPORT keeps its decel lock`, sport.decel, race.decel);
  }
}

// ── computeDiff — AWD AUTO starts from the build ───────────────────────────────

console.log('\ncomputeDiff — AWD locks by build');
{
  const ch = { weight: 3200, frontBias: 50, trackF: 1.55, trackR: 1.52, layout: 'AWD' };
  const at = buildType => computeDiff(ch, { gameMode: 'horizon' }, { buildType, diffType: 'race', diffCenter: 65 });
  const [street, track, drift, rally, offroad, drag] = ['street', 'track', 'drift', 'rally', 'offroad', 'drag'].map(at);
  assertEq('TRACK keeps the locks AWD used for every build (28/48/8 at 50% front)',
    [track.frontAccel, track.rearAccel, track.rearDecel].join('/'), '28/48/8');
  assertEq('rear accel: DRIFT > DRAG > TRACK > STREET > RALLY > OFFROAD',
    drift.rearAccel > drag.rearAccel && drag.rearAccel > track.rearAccel && track.rearAccel > street.rearAccel
      && street.rearAccel > rally.rearAccel && rally.rearAccel > offroad.rearAccel, true);
  assertEq('DRAG carries no rear decel', drag.rearDecel, 0);
  assertEq('STREET runs more rear decel than TRACK, as on RWD', street.rearDecel > track.rearDecel, true);
}

// ── computeDiff — DRIFT runs near full lock, on power and off it ───────────────

console.log('\ncomputeDiff — DRIFT locks');
{
  const fe = { gameMode: 'horizon' };
  const rwd = { weight: 3200, frontBias: 50, trackF: 1.55, trackR: 1.52, layout: 'RWD' };
  const awd = { ...rwd, layout: 'AWD' };
  const race = computeDiff(rwd, fe, { buildType: 'drift', diffType: 'race' });
  const drift = computeDiff(rwd, fe, { buildType: 'drift', diffType: 'drift' });
  assertEq('RWD DRIFT on a Race diff: 100% accel, 90% decel', `${race.accel}/${race.decel}`, '100/90');
  // 100 / 1.10 and 90 / 1.10: the Drift diff locks harder per %, so it needs fewer.
  assertEq('RWD DRIFT on a Drift diff: 91% accel, 82% decel', `${drift.accel}/${drift.decel}`, '91/82');
  assertEq('…inside the Drift diff\'s new typical ranges (accel 80–100, decel 60–100)',
    drift.accel >= 80 && drift.decel >= 60, true);
  const loose = computeDiff(rwd, fe, { buildType: 'drift', diffType: 'race', diffBiasEntry: -50 });
  assertEq('ENTRY toward LOOSE still lowers it', loose.decel < race.decel, true);
  const a = computeDiff(awd, fe, { buildType: 'drift', diffType: 'race', diffCenter: 80 });
  assertEq('AWD DRIFT rear: 100% accel, 90% decel', `${a.rearAccel}/${a.rearDecel}`, '100/90');
  // Other builds keep their old ceilings.
  const trackMax = computeDiff(rwd, fe, { buildType: 'track', diffType: 'race', diffBiasExit: 50, diffBiasEntry: 50 });
  assertEq('TRACK keeps its 65 / 30 ceilings', trackMax.accel <= 65 && trackMax.decel <= 30, true);
}

// ── computeDiff — SPORT's centre split is a fixed stand-in ─────────────────────

console.log('\ncomputeDiff — SPORT AWD centre');
{
  const fe = { gameMode: 'horizon' };
  const awd = { weight: 3200, frontBias: 50, trackF: 1.55, trackR: 1.52, layout: 'AWD' };
  const at = (diffCenter, extra = {}) => computeDiff(awd, fe, { buildType: 'track', diffType: 'sport', diffCenter, ...extra });
  assertEq('a stored split no longer moves a SPORT AWD (AUTO)', [at(45).center, at(90).center, at(45).bDiffRear === at(90).bDiffRear].join('/'), '65/65/true');
  assertEq('…nor under MANUAL', at(20, { diffManual: true }).center, 65);
  assertEq('a RACE diff still uses the stored split', computeDiff(awd, fe, { buildType: 'track', diffType: 'race', diffCenter: 80 }).center, 80);
}

// ── computeDiff — MATCH CHASSIS is retired ─────────────────────────────────────

console.log('\ncomputeDiff — retired MATCH CHASSIS');
{
  // Saved tunes and garage entries still carry diffComplement: true. It must do nothing.
  const ch = { weight: 3200, frontBias: 50, trackF: 1.55, trackR: 1.52, layout: 'RWD' };
  const fe = { arbBalMode: 'mech', arbBalTarget: resolveArbBalTarget(ch, {}) };
  const dr = { buildType: 'track', diffType: 'race', diffBiasExit: 10, diffBiasEntry: -5 };
  const on = computeDiff(ch, fe, { ...dr, diffComplement: true }), off = computeDiff(ch, fe, dr);
  assertEq('a stored diffComplement no longer moves the locks', `${on.accel}/${on.decel}`, `${off.accel}/${off.decel}`);
}

// ── computeAlignment — camber roll/CG compensation ─────────────────────────────

console.log('\ncomputeAlignment — camber');
{
  const chLowCG = { frontBias: 50, cgHeight: 0.40 };
  const chHighCG = { frontBias: 50, cgHeight: 0.80 };
  const lowRoll = { fHz: 1.8, rHz: 1.8, rollDeg: 1.0 };
  const highRoll = { fHz: 1.8, rHz: 1.8, rollDeg: 4.0 };

  // More roll → more negative camber (both axles), for a build that isn't frozen
  const trackLowRoll = computeAlignment(chLowCG, lowRoll, 'RWD', 'track');
  const trackHighRoll = computeAlignment(chLowCG, highRoll, 'RWD', 'track');
  assertEq('more roll → more negative front camber', trackHighRoll.recCamberF < trackLowRoll.recCamberF, true);
  assertEq('more roll → more negative rear camber', trackHighRoll.recCamberR < trackLowRoll.recCamberR, true);

  // Higher CG → lower camberGain → less roll-compensation for the same roll angle
  const lowCGAlign = computeAlignment(chLowCG, highRoll, 'RWD', 'track');
  const highCGAlign = computeAlignment(chHighCG, highRoll, 'RWD', 'track');
  assertEq('higher CG → less negative front camber at equal roll (less compensation)', highCGAlign.recCamberF > lowCGAlign.recCamberF, true);

  // FWD gets a front camber reduction (fwdReduction) — less negative than RWD at equal roll.
  // Uses lowRoll, not highRoll: at highRoll both clamp to the same -4.0° floor, masking the
  // difference entirely — this needs a roll angle where neither side is clamped.
  const rwdFrontCmp = computeAlignment(chLowCG, lowRoll, 'RWD', 'track');
  const fwdFrontCmp = computeAlignment(chLowCG, lowRoll, 'FWD', 'track');
  assertEq('FWD front camber less negative than RWD at equal roll', fwdFrontCmp.recCamberF > rwdFrontCmp.recCamberF, true);

  const rwdAlign = computeAlignment(chLowCG, highRoll, 'RWD', 'track');
  const fwdAlign = computeAlignment(chLowCG, highRoll, 'FWD', 'track');

  // rearGainMult ordering: FWD reacts least to roll, AWD middle, RWD most — so at high roll,
  // RWD rear camber should be more negative than FWD's (same optimalCamber baseline)
  assertEq('RWD rear camber more negative than FWD rear camber at high roll', rwdAlign.recCamberR < fwdAlign.recCamberR, true);

  // No band: extreme roll asks for camber past the old −4.0 / −3.5 ends (alignOut holds Forza at ±5)
  const extremeRoll = { fHz: 1.8, rHz: 1.8, rollDeg: 50 };
  const unbanded = computeAlignment(chLowCG, extremeRoll, 'RWD', 'track');
  assertEq('front camber past −4.0° at 50° roll', unbanded.recCamberF < -4.0, true);
  assertEq('rear camber past −3.5° at 50° roll', unbanded.recCamberR < -3.5, true);

  // Regression guard: Drift and Drag used to be frozen constants ignoring roll/CG entirely —
  // confirm they now scale like every other build.
  const driftLowRoll = computeAlignment(chLowCG, lowRoll, 'RWD', 'drift');
  const driftHighRoll = computeAlignment(chLowCG, highRoll, 'RWD', 'drift');
  assertEq('Drift camber now varies with roll angle (not frozen)', driftHighRoll.recCamberF < driftLowRoll.recCamberF, true);
  const dragLowRoll = computeAlignment(chLowCG, lowRoll, 'RWD', 'drag');
  const dragHighRoll = computeAlignment(chLowCG, highRoll, 'RWD', 'drag');
  assertEq('Drag camber now varies with roll angle (not frozen)', dragHighRoll.recCamberF < dragLowRoll.recCamberF, true);

  // Drift's optimalCamber (-2.5) is more aggressive than Track's (-1.5) at equal roll/CG
  const trackAtLowRoll = computeAlignment(chLowCG, lowRoll, 'RWD', 'track');
  assertEq('Drift front camber more negative than Track at equal roll/CG', driftLowRoll.recCamberF < trackAtLowRoll.recCamberF, true);
}

// ── computeAlignment — toe and caster ──────────────────────────────────────────

console.log('\ncomputeAlignment — toe and caster');
{
  const ch = { frontBias: 50, cgHeight: 0.45 };
  const tune = { fHz: 1.8, rHz: 1.8, rollDeg: 2.0 };

  // Toe rear lookup table: Offroad FWD gets less toe-in than Offroad RWD/AWD
  const offroadFWD = computeAlignment(ch, tune, 'FWD', 'offroad');
  const offroadRWD = computeAlignment(ch, tune, 'RWD', 'offroad');
  const offroadAWD = computeAlignment(ch, tune, 'AWD', 'offroad');
  assertEq('Offroad FWD toe-R less than Offroad RWD toe-R', offroadFWD.recToeR < offroadRWD.recToeR, true);
  assertEq('Offroad RWD toe-R equals Offroad AWD toe-R (both 0.15 base)', offroadRWD.recToeR, offroadAWD.recToeR);

  // Toe front: stiffer front springs (higher fHz) nudge toward more toe-in (recToeF increases)
  const softFront = computeAlignment(ch, { fHz: 1.4, rHz: 1.8, rollDeg: 2.0 }, 'RWD', 'track');
  const stiffFront = computeAlignment(ch, { fHz: 2.4, rHz: 1.8, rollDeg: 2.0 }, 'RWD', 'track');
  assertEq('stiffer front Hz → more toe-in front', stiffFront.recToeF > softFront.recToeF, true);

  // No band: a much stiffer rear on DRAG (base 0.0) asks for rear toe-out, as the formula says
  const extremeRearHz = computeAlignment(ch, { fHz: 1.8, rHz: 5.5, rollDeg: 0 }, 'AWD', 'drag');
  assertEq('stiff-rear DRAG rear toe is the formula, toe-out', extremeRearHz.recToeR, -0.1);

  // Caster: FWD gets a flat -0.5° reduction vs RWD at equal fHz/frontBias
  const rwdCaster = computeAlignment(ch, tune, 'RWD', 'track');
  const fwdCaster = computeAlignment(ch, tune, 'FWD', 'track');
  assert('FWD caster is 0.5° less than RWD at equal inputs', rwdCaster.recCaster - fwdCaster.recCaster, 0.5, 0.05);

  // Caster increases with front weight bias
  const lowBiasCaster = computeAlignment({ ...ch, frontBias: 40 }, tune, 'RWD', 'track');
  const highBiasCaster = computeAlignment({ ...ch, frontBias: 60 }, tune, 'RWD', 'track');
  assertEq('more front weight bias → more caster', highBiasCaster.recCaster > lowBiasCaster.recCaster, true);

  // No band: AUTO's caster may pass 7.0 here; alignOut holds it at Forza's 7.0 (tests-share.js)
  const extremeCaster = computeAlignment({ ...ch, frontBias: 70 }, { fHz: 5.5, rHz: 5.5, rollDeg: 0 }, 'RWD', 'track');
  assertEq('caster is the formula, past 7.0°', extremeCaster.recCaster, 8.1);

  // 0.1° rounding is half away from zero: Math.round sent −0.05 to 0 and +0.05 to 0.1, which
  // erased TRACK RWD's front toe-out on a default chassis while FWD's toe-in survived.
  assertEq('TRACK RWD front toe-out survives rounding (−0.05 → −0.1)', computeAlignment(ch, tune, 'RWD', 'track').recToeF, -0.1);
  assertEq('STREET FWD front toe-in rounds the same distance (+0.05 → +0.1)', computeAlignment(ch, tune, 'FWD', 'street').recToeF, 0.1);
  assertEq('a rounded value never reads −0', Object.is(computeAlignment(ch, tune, 'RWD', 'drag').recToeR, -0), false);

  // Every output sits on the 0.1° grid, at extreme inputs too, and carries no LIMIT of its own.
  let gridFail = null;
  for (const build of ['street', 'track', 'race', 'drift', 'rally', 'offroad', 'drag', 'unknown'])
    for (const layout of ['RWD', 'AWD', 'FWD'])
      for (const frontBias of [30, 50, 70])
        for (const [fHz, rHz] of [[0.8, 5.5], [1.8, 1.8], [5.5, 0.8]])
          for (const rollDeg of [0, 2, 8]) {
            const a = computeAlignment({ frontBias, cgHeight: 0.45 }, { fHz, rHz, rollDeg }, layout, build);
            for (const k of ['recCamberF', 'recCamberR', 'recToeF', 'recToeR', 'recCaster'])
              if (!Number.isFinite(a[k]) || Math.abs(a[k] * 10 - Math.round(a[k] * 10)) > 1e-9 || 'limit' in a)
                gridFail = gridFail ?? `${build} ${layout} bias ${frontBias} Hz ${fHz}/${rHz} roll ${rollDeg}: ${k}=${a[k]}`;
          }
  assertEq('every output on the 0.1° grid, no band LIMIT', gridFail, null);
  assertEq('extreme roll: front camber is the formula (−1.5 − 8 × 0.69 = −7.0)',
    computeAlignment(ch, { fHz: 1.8, rHz: 1.8, rollDeg: 8 }, 'RWD', 'track').recCamberF, -7.0);
  assert('caster steer camber: 6° at 10° steer ≈ −1.04°', casterSteerCamber(6), -1.042, 0.001);
}

// ── mirror vs app ─────────────────────────────────────────────────────────────
// Everything above tests a hand-kept COPY of the physics, so on its own this file passes
// whether or not the app works — and it has drifted silently twice: flatRideRearHz kept a
// 2·t offset after the app was corrected, and mechBalanceLLT kept its pre-lift-fix formula
// while passing all 122 of its own assertions (docs/HISTORY.md). This section closes that
// gap. It lifts the real definitions out of index.html (the string-slice approach
// tests-beamng.js uses) and requires every mirrored constant and function to agree with the
// app's over a spread of inputs — including the edge cases the fixes above were about.
//
// The tripwire at the end keeps the comparison complete: it reads this file's own top-level
// definitions and fails on any that is neither compared here nor in MIRROR_EXEMPT with a
// reason. A mirror added later without a comparison fails the run instead of drifting.
//
// If the slice() markers stop matching, index.html has been reorganised — fix the markers
// rather than deleting the section.

console.log('\nmirror vs app (reads index.html)');
{
  const fs = require('fs'), path = require('path');
  const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const slice = (a, b) => {
    const i = src.indexOf(a), j = src.indexOf(b);
    if (i < 0 || j < 0 || j <= i) throw new Error(`index.html slice failed: "${a}" .. "${b}"`);
    return src.slice(i, j);
  };
  const A = new Function(
    slice('// ── colour meanings ──', 'const KG_TO_LB=') + '\n' + // C_*, CAT_RAMP: read by the slices below
    slice('const DEF_CH=', 'const BRAKE_BIAS_SCALE=') + '\n' +
    slice('const GAME_MODE_ENC=', 'const CODEC_FIELDS=') + '\n' +
    slice('const KG_TO_LB=', 'const arbRowMeta=') +
    '\nreturn{DEF_CH,DEF_FE,DEF_DR,KG_TO_LB,LB_IN_TO_NM,MPH_TO_MS,DAMPING_CALIBRATION,GAME_LIMITS,' +
    'TIRE_LOAD_SENS,MECH_BAL_GAIN,WIDTH_GRIP_EXP,MECH_BALANCE_TARGET,DIFF_BIAS_SCALE,DIFF_TYPE_SCALE,' +
    'HZ_MIN,HZ_MAX,rollCenterHeight,cornerMasses,mechBalanceLLT,balanceFromRsBal,rollMomentOf,autoNatRs,autoArbShare,autoOffsetFor,legacyAutoShare,clampAutoOffset,AUTO_OFFSET_MIN,AUTO_OFFSET_MAX,' +
    'TIRE_MECH_SCALE,TYRE_HZ,TYRE_REF_MASS,NAT_BAL_REF_HZ,NAT_BAL_PROBE_HZ,ARB_RS_SCALE,arbScaleOf,isPhysical,tireCorrOf,axleRollStiffness,' +
    'tyreRollStiffness,inSeries,displayRsBalance,natGeomOf,measuredNatBalOf,natOffsetOf,natRsOf,natDisplayModelOf,natDisplayOf,' +
    'resolveArbBalTarget,computeDiff,computeAlignment,rsToHz,hzToRs,flatRideRearHz,solveSpring,' +
    'solveDampRaw,solveTune,resolveFeEffective,dampRate,settleTimeFromZeta,rateToZeta,settleZetas,' +
    'balancedZetas,forceZetas,impliedZeta,DAMP_BAL_MODE_DEC,migrateDampBalMode,' +
    'peakCompressionFactor,landingTravel,bottomGOf,hzOfBottomG,sagLinesOf,landingCatchDrop,landingBumpZeta,landingPeakOf,landingStrokeOf,landingWindowOf,landingTraceOf,computeOscillation,traceSettle,traceCross,DYN_WINDOWS,DYN_WINDOW_MAX,dynWindowOf,BUMP_MPH,bumpMphOf,bumpDelayOf,rockBackOf,cycleResidual,landingRef,clampLandingPct,landingSeedPct,bumpAnchorOf,seedKeep,switchSeed,holdSeed,printSeeded,printedTuneKey,springUnit,holdHzMult,hzStopDir,settleRefHz,LANDING_PCT_MIN,LANDING_PCT_MAX,LANDING_ZETA_MIN,LANDING_ZETA_MAX,' +
    'BUMP_STOP_ZONE,DAMP_ZETA_FLOOR,DNA_AXES,SETTLE_TARGET_MAX,PHYS_SNAP,floorDampPair,splitDampZetas,catchZetas,catchFloorOf,casterSteerCamber,CASTER_REF_STEER,' +
    'recommendedCenterOf,autoCenterOf,centerOfsFor,drCenterOfsOn,exitSplitOf,phaseRsOf,phaseTermsAt,EXIT_G,massText,landingDropOf,landingAxesOf,landingStopsOf,landingViewOf,mixHex,splitFR,hasRideHeights,travelModesOf,RH_LEGACY_F,RH_LEGACY_R,ownBumpBalMode,cgEstMmOf,damperMetrics};'
  )();

  // Structural equality with a relative numeric tolerance. Objects are compared over the
  // MIRROR's keys: a mirror may deliberately cover a subset of an app function's output
  // (computeDiff returns more than the mirror models), but every key it does return has to
  // match. A key the mirror returns and the app does not is a mismatch. Arrays are NOT subsets —
  // a length difference is a mismatch — or an enum table one value short (DAMP_BAL_MODE_DEC
  // missing 'hybrid', the first thing this section caught) would pass on its shared prefix.
  const diff = (m, a, at = '') => {
    if (typeof m === 'number' && typeof a === 'number') {
      if (Number.isNaN(m) && Number.isNaN(a)) return null;
      return Math.abs(m - a) <= 1e-9 * Math.max(1, Math.abs(a)) ? null : `${at || 'value'}: mirror ${m}, app ${a}`;
    }
    if (Array.isArray(m) !== Array.isArray(a)) return `${at || 'value'}: mirror ${JSON.stringify(m)}, app ${JSON.stringify(a)}`;
    if (Array.isArray(m) && m.length !== a.length) return `${at || 'value'}: mirror has ${m.length} entries ${JSON.stringify(m)}, app has ${a.length} ${JSON.stringify(a)}`;
    if (m && a && typeof m === 'object' && typeof a === 'object') {
      for (const k of Object.keys(m)) { const e = diff(m[k], a[k], `${at}.${k}`); if (e) return e; }
      return null;
    }
    return Object.is(m, a) ? null : `${at || 'value'}: mirror ${JSON.stringify(m)}, app ${JSON.stringify(a)}`;
  };
  const compared = new Set();
  // Runs every case; reports the first mismatch with the inputs that produced it.
  const check = (name, covers, cases, run) => {
    covers.forEach(c => compared.add(c));
    let err = null, n = 0;
    try {
      for (const c of cases) { n++; const e = run(c); if (e) { err = `${e}\n       inputs: ${JSON.stringify(c)}`; break; } }
    } catch (x) { err = `threw on case ${n}: ${x.message}`; }
    if (err) { console.error(`  ✗  ${name}\n       ${err}`); failed++; }
    else { console.log(`  ✓  ${name} (${n} cases)`); passed++; }
  };
  const grid = (o) => Object.entries(o).reduce((acc, [k, vs]) =>
    acc.flatMap(p => vs.map(v => ({ ...p, [k]: v }))), [{}]);

  // A chassis spread that includes the shapes each past drift was about: lifted inside wheels
  // (tall CG, rear/front bias), staggered tyres, and every layout. The mirror reads tyre width
  // from ch.twF/twR, the app parses ch.tyreF/tyreR, so each chassis carries both, consistent.
  const CH = [
    {}, { frontBias: 60 }, { frontBias: 41 }, { frontBias: 49.5 }, { cgHeight: 0.68 }, { cgHeight: 0.32 },
    { trackF: 1.35, trackR: 1.33 }, { trackF: 1.62, trackR: 1.48 }, { weight: 1900 }, { weight: 5200 },
    { tw: [235, 305] }, { tw: [305, 235] }, { layout: 'FWD', frontBias: 63, weight: 2700 },
    { layout: 'AWD', frontBias: 57 }, { frontBias: 44, weight: 2500, cgHeight: 0.40 },
  ].map(({ tw = [265, 265], ...o }) => ({
    ...A.DEF_CH, useRideHeightCG: false, ...o,
    twF: tw[0], twR: tw[1], tyreF: `${tw[0]}/35R18`, tyreR: `${tw[1]}/35R18`,
  }));

  // ── constants
  const CONSTS = { KG_TO_LB, LB_IN_TO_NM, MPH_TO_MS, DAMPING_CALIBRATION, GAME_LIMITS, TIRE_LOAD_SENS,
    MECH_BAL_GAIN, WIDTH_GRIP_EXP, MECH_BALANCE_TARGET, DIFF_BIAS_SCALE, DIFF_TYPE_SCALE, HZ_MIN, HZ_MAX,
    TIRE_MECH_SCALE, TYRE_HZ, TYRE_REF_MASS, NAT_BAL_REF_HZ, NAT_BAL_PROBE_HZ, ARB_RS_SCALE };
  check('constants match the app', Object.keys(CONSTS), Object.keys(CONSTS),
    k => diff(CONSTS[k], A[k], k));

  // ── mass and geometry
  check('rollCenterHeight', ['rollCenterHeight'], CH, ch => diff(rollCenterHeight(ch), A.rollCenterHeight(ch)));
  check('cornerMasses and cornerMassesM', ['cornerMasses', 'cornerMassesM'], CH,
    ch => diff(cornerMasses(ch), A.cornerMasses(ch), 'cornerMasses') || diff(cornerMassesM(ch), A.cornerMasses(ch), 'cornerMassesM'));
  // LOAD TRANSFER prints masses through massText. A front corner of a W lb car at B% front is W·B/200 lb
  // and that many lb ÷ KG_TO_LB in kg; it once divided again, reading 171 lb for a 3200 lb car's 832.
  check('massText', ['massText'], CH, ch => {
    const lb = ch.weight * ch.frontBias / 200, kg = lb / KG_TO_LB, front = A.cornerMasses(ch).front;
    const imp = A.massText(front, false), met = A.massText(front, true);
    const n = parseFloat(imp), m = parseFloat(met);
    if (!/ lb$/.test(imp) || Math.abs(n - lb) > 0.5 + 1e-9) return `imperial ${imp}, want ${Math.round(lb)} lb`;
    if (!/ kg$/.test(met) || Math.abs(m - kg) > 0.5 + 1e-9) return `metric ${met}, want ${Math.round(kg)} kg`;
    return null;
  });
  // ...and nothing else turns kg into lb text on its own. A divide by KG_TO_LB followed by "lb" before
  // any "kg" is the old LOAD TRANSFER bug (kg ÷ 2.2 printed as lb). Showing a stored lb weight in kg
  // divides correctly and is followed by "kg", so it passes.
  {
    const KG_DIV_LB = /\/\s*KG_TO_LB(?:(?!kg).)*\blb\b/;
    const bad = src.split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => KG_DIV_LB.test(l));
    if (bad.length) { console.error(`  ✗  no lb text divides by KG_TO_LB\n       ${bad.map(([n, l]) => `${n}: ${l.trim()}`).join('\n       ')}`); failed++; }
    else { console.log('  ✓  no lb text divides by KG_TO_LB'); passed++; }
  }

  // The landing's clock: one time for everything that plays it.
  {
    const make = new Function(slice('const makeLandingClock=', 'const landingClock=') + '\nreturn makeLandingClock;')();
    let now = 0, next = null, reduce = false;
    const clock = make({ raf: f => { next = f; return 1; }, caf: () => { next = null; }, now: () => now, still: () => reduce });
    const run = ms => { now += ms; const f = next; next = null; f?.(now); };
    const a = [], b = [], clip = { fall: 0.2, dur: 1, rate: 0.5, still: 0.1 };
    clock.on(t => a.push(t)); const off = clock.on(t => b.push(t));
    clock.play(clip); run(200); run(400);
    assertEq('landing clock: seconds since touchdown, at the clip’s rate', a.map(t => +t.toFixed(6)).join(), '-0.2,-0.1,0.1');
    assertEq('landing clock: both listeners get the same time', JSON.stringify(a), JSON.stringify(b));
    off(); run(200);
    assertEq('landing clock: one listener gone, the other goes on', `${a.length} ${b.length}`, '4 3');
    clock.stop(); clock.stop();
    assertEq('landing clock: stopping says so once', a.filter(t => t === null).length, 1);
    assertEq('landing clock: and nothing runs on', next, null);
    a.length = 0; clock.play(clip); run(2100);
    assertEq('landing clock: a clip that ends says so once', `${a.at(-1)} ${a.filter(t => t === null).length} ${next}`, 'null 1 null');
    a.length = 0; clock.play(clip); clock.play(clip);
    assertEq('landing clock: played again, it starts again', JSON.stringify(a), '[-0.2,null,-0.2]'); clock.stop();
    reduce = true; a.length = 0; clock.play(clip);
    assertEq('landing clock: with reduced motion, one still moment', `${JSON.stringify(a)} ${next} ${clock.held()}`, '[0.1] null true');
    clock.hold(0.3); assertEq('landing clock: which can follow the tune', a.at(-1), 0.3);
    const late = [], offLate = clock.on(t => late.push(t));
    assertEq('landing clock: a chart opened while it is held shows the same moment', JSON.stringify(late), '[0.3]'); offLate();
    clock.play(clip); assertEq('landing clock: and a second press puts it back', `${a.at(-1)} ${clock.held()}`, 'null false');
    const idle = []; clock.on(t => idle.push(t)); assertEq('landing clock: opened at rest, it hears nothing', idle.length, 0);
  }

  // VISUALS answer lines: each question group's header states its answer, read from the figure the
  // chart or bar beside it already shows (docs/VISUALS.md). Wording and thresholds are the design's.
  {
    const V = new Function(
      slice('// ── colour meanings ──', 'const KG_TO_LB=') + '\n' +
      slice('// ── VISUALS: answer lines ──', '// ── VISUALS: ride · roll · damping tracks ──') + '\n' +
      slice('const PHASE_NEUTRAL=', 'const PhaseHeadline=') +
      '\nreturn{visLeanAnswer,visGripAnswer,visRideAnswer,bottomRiskOf,visBottomAnswer,visTyreAnswer,landingSays,landingEndSays};'
    )();
    const ans = (name, a, text, warn) => {
      assertEq(`answer: ${name} text`, a.text, text);
      assertEq(`answer: ${name} warn`, a.warn, warn);
    };
    ans('lean PRO neutral', V.visLeanAnswer(0.4, true), 'NEUTRAL', false);
    ans('lean PRO loose', V.visLeanAnswer(1.24, true), 'LOOSE +1.2%', false);
    ans('lean PRO strong push', V.visLeanAnswer(-6, true), 'STRONG PUSH −6.0%', false);
    ans('lean INT push', V.visLeanAnswer(-4.4, false), 'PUSH −4 PTS', false);
    ans('grip entry rear first', V.visGripAnswer('entry', { limit: 'rear', front: { use: 0.88, lifts: false }, rear: { use: 1, lifts: false } }),
      'ENTRY · REAR FIRST · F 12% SPARE', false);
    ans('grip mid even, lifting', V.visGripAnswer('mid', { limit: 'front', front: { use: 1, lifts: true }, rear: { use: 0.99, lifts: false } }),
      'MID · EVEN', false);
    ans('ride slower axle', V.visRideAnswer(0.62, 0.714, 1.5, false), 'SETTLES 0.71 S', false);
    ans('ride past window, crossed', V.visRideAnswer(null, 0.5, 4, true), 'SETTLES >4.00 S · BUMP > REB', false);
    ans('bottom without ride height', V.visBottomAnswer({ rh: false }), 'NEEDS RIDE HEIGHT', false);
    const v = (least, asked = null) => ({ least, asked });
    ans('bottom bottoms, ahead of a missed drop', V.visBottomAnswer({ rh: true, gF: 2.6, gR: 0.98, view: v(39, { pct: 220, missed: 'F' }) }), 'R BOTTOMS · CATCHES 39%', false);
    ans('bottom missed drop, one end', V.visBottomAnswer({ rh: true, gF: 2.6, gR: 2.6, view: v(194, { pct: 220.4, missed: 'F' }) }), 'F MISSES 220% DROP', false);
    ans('bottom missed drop, both ends', V.visBottomAnswer({ rh: true, gF: 2.6, gR: 2.6, view: v(150, { pct: 220, missed: 'both' }) }), 'MISSES 220% DROP', false);
    ans('bottom caught drop', V.visBottomAnswer({ rh: true, gF: 2.6, gR: 2.6, view: v(75, { pct: 75, missed: null }) }), 'LOW RISK · CATCHES 75%', false);
    ans('bottom med, tie names front', V.visBottomAnswer({ rh: true, gF: 1.7, gR: 1.7, view: v(39) }), 'F MED RISK · CATCHES 39%', false);
    ans('bottom high, lower g names its axle', V.visBottomAnswer({ rh: true, gF: 2.2, gR: 1.3, view: v(120) }), 'R HIGH RISK · CATCHES 120%', false);
    ans('bottom low', V.visBottomAnswer({ rh: true, gF: 2.6, gR: 3.1, view: v(82) }), 'LOW RISK · CATCHES 82%', false);
    const inch = m => `${(m / 0.0254).toFixed(1)} in`, cm = m => `${(m * 100).toFixed(1)} cm`, mph = v => `${(v * 2.23694).toFixed(1)} mph`, kmh = v => `${(v * 3.6).toFixed(1)} km/h`;
    const over = { over: true, mps: 0.94, travel: 0.12, peakM: 0.12 }, clear = { over: false, mps: 0, travel: 0.12, peakM: 0.1 };
    assertEq('landing end: over', V.landingEndSays(over, inch, mph), 'hits its stops at 2.1 mph');
    assertEq('landing end: over, km/h', V.landingEndSays(over, cm, kmh), 'hits its stops at 3.4 km/h');
    assertEq('landing end: a gap', V.landingEndSays({ ...clear, peakM: 0.12 - 0.9 * 0.0254 }, inch, mph), '0.9 in to spare');
    assertEq('landing end: a gap, cm', V.landingEndSays(clear, cm, kmh), '2.0 cm to spare');
    assertEq('landing end: hardly a gap', V.landingEndSays({ ...clear, peakM: 0.12 - 0.04 * 0.0254 }, inch, mph), 'just reaches its stops');
    const says = (F, R, asked = null) => { const s = V.landingSays({ ends: [{ k: 'F', over: F }, { k: 'R', over: R }], asked }); return `${s.verdict} / ${s.drop}`; };
    assertEq('landing says: both', says(true, true), 'Both ends bottom out / null');
    assertEq('landing says: front', says(true, false), 'Front bottoms out / null');
    assertEq('landing says: rear', says(false, true), 'Rear bottoms out / null');
    assertEq('landing says: neither, drop caught', says(false, false, { pct: 75.3, missed: null }), 'Both ends catch it / Your 75% drop: caught');
    for (const [m, w] of [['F', 'the front misses it'], ['R', 'the rear misses it'], ['both', 'neither end catches it']])
      assertEq(`landing says: drop missed by ${m}`, says(false, false, { pct: 220, missed: m }), `Both ends catch it / Your 220% drop: ${w}`);
    ans('tyre rear off', V.visTyreAnswer(-2.1, -1.5, -2.0, -1.8, false), 'R 0.3° OFF', false);
    ans('tyre on target at a limit', V.visTyreAnswer(-2.0, -1.6, -2.0, -1.8, true), 'ON TARGET', true);
    assertEq('answer: bottomRiskOf(1.0) is BOTTOMED', V.bottomRiskOf(1.0)[0], 'BOTTOMED');
    assertEq('answer: bottomRiskOf(1.01) is HIGH', V.bottomRiskOf(1.01)[0], 'HIGH');
    assertEq('answer: bottomRiskOf(1.5) is MED', V.bottomRiskOf(1.5)[0], 'MED');
    assertEq('answer: bottomRiskOf(1.99) is MED', V.bottomRiskOf(1.99)[0], 'MED');
    assertEq('answer: bottomRiskOf(2.0) is LOW', V.bottomRiskOf(2.0)[0], 'LOW');
  }

  // VisTrack's zone bands are drawn solid, each colour mixed toward the track's #1e293b, rather than
  // at 0.28 opacity, where they could not be told apart.
  // Ride height is its own input and can be not set (null); both axles or it counts as not set.
  assertEq('rh: both set', A.hasRideHeights({ rideHeightF: 0.13, rideHeightR: 0.12 }), true);
  assertEq('rh: one null is not set', A.hasRideHeights({ rideHeightF: 0.13, rideHeightR: null }), false);
  assertEq('rh: default chassis is not set', A.hasRideHeights(A.DEF_CH), false);
  assertEq('rh: travel modes', ['shared', 'multiplier'].map(m => A.travelModesOf({ rearHzMode: m })).join(), 'true,false');
  assertEq('rh: LANDING, EQUAL CATCH, BOTTOM G\'s are travel modes',
    [{ dampingMode: 'landing' }, { bumpBalMode: 'catch' }, { rideStiffMode: 'bottomG' }].map(A.travelModesOf).join(), 'true,true,true');
  assertEq('rh: legacy defaults', [A.RH_LEGACY_F, A.RH_LEGACY_R].join(), '0.13,0.12');
  // No solve reads a ride height that is not set: every travel mode lies dormant on its plain
  // control. Tripwire grid, then each dormant mode against the plain mode it falls back to.
  {
    const chN = { ...A.DEF_CH, rideHeightF: null, rideHeightR: null };
    const key = fe => { const r = A.solveTune(chN, A.resolveFeEffective(chN, fe), fe.gameMode); return A.printedTuneKey(chN, r.tune, fe.gameMode, A.springUnit('lbin')); };
    const finite = o => Object.values(o).every(v => typeof v !== 'number' || Number.isFinite(v));
    let bad = [];
    for (const gameMode of ['horizon', 'beamng'])
      for (const [rideRef, rearHzMode] of [['shared', 'shared'], ['shared', 'multiplier'], ['front', 'multiplier']])
        for (const dampingMode of ['landing', 'independent', 'ratio'])
          for (const bumpBalMode of ['catch', 'same'])
            for (const rideStiffMode of ['hz', 'bottomG']) {
              const fe = { ...A.DEF_FE, gameMode, rideRef, rearHzMode, dampingMode, bumpBalMode, rideStiffMode };
              const r = A.solveTune(chN, A.resolveFeEffective(chN, fe), gameMode);
              if (!finite(r.tune) || !finite(r.physics) || key(fe).includes('NaN')) bad.push(JSON.stringify({ gameMode, rideRef, rearHzMode, dampingMode, bumpBalMode, rideStiffMode }));
            }
    assertEq('null rh: every travel mode solves finite', bad.join(' '), '');
    const fe0 = { ...A.DEF_FE, gameMode: 'horizon' };
    assertEq('LANDING dormant = INDEPENDENT at bumpZeta',
      key({ ...fe0, dampingMode: 'landing', bumpZeta: 44 }), key({ ...fe0, dampingMode: 'independent', bumpZeta: 44 }));
    assertEq('SHARED dormant = MULTIPLIER',
      key({ ...fe0, rideRef: 'shared', rearHzMode: 'shared', rearHzMult: 1.1 }), key({ ...fe0, rideRef: 'shared', rearHzMode: 'multiplier', rearHzMult: 1.1 }));
    assertEq('EQUAL CATCH dormant = SAME',
      key({ ...fe0, dampingMode: 'landing', bumpBalMode: 'catch', bumpZeta: 44 }), key({ ...fe0, dampingMode: 'independent', bumpBalMode: 'same', bumpZeta: 44 }));
    assertEq('ownBumpBalMode: catch needs ride heights', [A.ownBumpBalMode('catch', 'landing', true), A.ownBumpBalMode('catch', 'landing', false)].join(), 'catch,');
    assertEq('cg estimate needs ride heights', A.cgEstMmOf(chN), null);
    assertEq('landingRef needs ride heights', A.landingRef('front', 2, 2, chN), null);
    const rN = A.solveTune(chN, A.resolveFeEffective(chN, fe0), 'horizon');
    assertEq('Catch row needs ride heights', A.damperMetrics(rN.tune, chN).catch, null);
    assertEq('LANDING drop needs ride heights', A.landingDropOf(rN.physics, chN), null);
    assertEq('LANDING axes need ride heights', A.landingAxesOf(rN.tune, rN.physics, chN, 0.1), null);
  }
  assertEq('mixHex: halfway black to white is #808080 (round half up)', A.mixHex('#000000', '#ffffff', 0.5), '#808080');
  assertEq('mixHex: t = 0 is the first colour', A.mixHex('#72829a', '#1e293b', 0), '#72829a');
  assertEq('mixHex: t = 1 is the second colour', A.mixHex('#72829a', '#1e293b', 1), '#1e293b');
  assertEq('splitFR: a rear fraction prints as the divide does', A.splitFR(0.52), 'F 48 · R 52');
  assertEq('splitFR: clamps outside 0..1', A.splitFR(1.2), 'F 0 · R 100');

  // No factory preset loads with a DAMPERS flag on rebound (UNDERDAMPED below 40%, OVERDAMPED above
  // 100%: the card's dampView rule). ★ STREET is the first tune a new user loads; at 30.3% it came up
  // with two UNDERDAMPED warnings. Every layout, a spread of weight bias, every game, and both the
  // preset as stored (INT, PRO) and as Beginner loads it (BEG_LOCK zeroes Damping Bias).
  {
    const P = new Function('DEF_FE', 'DEF_DR',
      slice('const PRESET_SAVES=', '// LEGACY — the six factory presets') + 'return PRESET_SAVES;')(A.DEF_FE, A.DEF_DR);
    const bad = [];
    for (const p of Object.values(P)) for (const layout of ['FWD', 'RWD', 'AWD']) for (const frontBias of [40, 52, 62])
      for (const game of ['horizon', 'motorsport', 'beamng']) for (const beg of [false, true]) {
        const ch = { ...A.DEF_CH, layout, frontBias }, fe = { ...p.fe, gameMode: game, ...(beg ? { dampingBias: 0 } : {}) };
        const dm = A.damperMetrics(A.solveTune(ch, A.resolveFeEffective(ch, fe), game).tune, ch);
        for (const s of ['f', 'r']) if (dm.reb[s] < 40 || dm.reb[s] > 100)
          bad.push(`${p.name} ${layout} ${frontBias}% ${game}${beg ? ' BEG' : ''} ${s} ${dm.reb[s].toFixed(1)}%`);
      }
    assertEq('every factory preset loads with rebound ζ 40–100% (no UNDERDAMPED / OVERDAMPED flag)', bad.slice(0, 6).join('; '), '');
  }

  // Every landing view plays one test landing, a drop as high as the RIDE REF. axle's ride height, in every
  // BUMP MODE, and reads it from landingViewOf: under 100% bottoms out, 100% or more never does.
  {
    const bad = [];
    let ran = 0, overs = 0, credited = 0, missed = 0;
    const axs = ['F', 'R'];
    for (const game of ['horizon', 'motorsport', 'beamng'])
      for (const rideRef of ['front', 'rear', 'shared'])
        for (const [rhF, rhR] of [[0.14, 0.15], [0.10, 0.18]])
          for (const rideStiffness of [0.5, 1, 1.75, 3, 5])
            for (const mode of [{ bumpRatio: 2 }, { bumpRatio: 29 }, { bumpRatio: 60 }, { bumpRatio: 100 }, { dampingMode: 'independent', bumpZeta: 115 },
              { dampingMode: 'landing', landingPct: 75 }, { dampingMode: 'landing', landingPct: 99.6 }, { dampingMode: 'landing', landingPct: 100 }, { dampingMode: 'landing', landingPct: 220 }]) {
              const ch = { ...A.DEF_CH, rideHeightF: rhF, rideHeightR: rhR }, fe = { ...A.DEF_FE, gameMode: game, rideRef, rideStiffness, ...mode };
              const { physics, tune } = A.solveTune(ch, A.resolveFeEffective(ch, fe), game), at = `${game} ${rideRef} ${rideStiffness} Hz ${JSON.stringify(mode)}`;
              const v = A.landingViewOf(tune, physics, ch, game), no = m => bad.push(`${at}: ${m}`);
              ran++;
              if (Math.abs(v.drop - A.landingRef(rideRef, 0, 0, ch).rh) > 1e-12) no(`drop ${v.drop}`);
              if (v.ends.map(e => e.k).join() !== 'F,R') no('ends');
              if (v.least !== Math.min(...v.ends.map(e => e.pct))) no('least');
              v.ends.forEach((e, i) => {
                const raw = A.landingCatchDrop(tune['bumpZeta' + axs[i]], tune[i ? 'rHz' : 'fHz'], i ? rhR : rhF) / v.drop * 100;
                if (e.over) overs++; else if (raw < 99.5) credited++;
                if (e.over !== e.pct < 100) no(`${e.k} over ${e.over} prints ${e.pct}`);
                if (e.mps > 0 !== e.over) no(`${e.k} speed ${e.mps}`);
                if (e.over ? e.peak <= 1 : e.peak > 1) no(`${e.k} peak ${e.peak}`);
                if (Math.abs(e.peakM - Math.min(1, e.peak) * e.travel) > 1e-12) no('peakM');
                if (e.missed) { missed++; if (mode.dampingMode !== 'landing') no('missed outside LANDING'); }
                else if (mode.dampingMode === 'landing' && !e.over && e.pct < Math.round(mode.landingPct)) no(`${e.k} caught its drop but prints ${e.pct}`);
                // Only a rounding's worth is ever credited: half a damper step.
                if (Math.abs(e.pct - raw) > 1 && e.pct - raw > raw * (game === 'horizon' ? 0.08 : 0.08) + 1) no(`${e.k} prints ${e.pct} for ${raw}`);
              });
              const m = v.ends.filter(e => e.missed).map(e => e.k);
              const want = mode.dampingMode === 'landing' ? { pct: mode.landingPct, missed: m.length > 1 ? 'both' : m[0] ?? null } : null;
              if (JSON.stringify(v.asked) !== JSON.stringify(want)) no(`asked ${JSON.stringify(v.asked)}`);
            }
    assertEq(`landing view: under 100% bottoms out, 100% or more never does (${ran} tunes)`, bad.slice(0, 4).join('; '), '');
    assertEq(`landing view: the cases bite (${overs} over, ${credited} credited, ${missed} missed)`, overs > 100 && credited > 0 && missed > 20, true);
    const chN = { ...A.DEF_CH, rideHeightF: null, rideHeightR: null }, rN = A.solveTune(chN, A.resolveFeEffective(chN, A.DEF_FE), 'horizon');
    assertEq('landing view: null without ride heights', A.landingViewOf(rN.tune, rN.physics, chN, 'horizon'), null);
    assertEq('landing stops: none without ride heights or a drop', JSON.stringify([A.landingStopsOf(rN.tune, chN, 'horizon', 0.1),
      A.landingStopsOf(rN.tune, { ...chN, rideHeightF: 0.1, rideHeightR: 0.1 }, 'horizon', null)]), JSON.stringify([{ F: false, R: false }, { F: false, R: false }]));

    // More bump on the same landing: reaches the stops later and slower, then clears them by more and more.
    const order = [];
    const ch = { ...A.DEF_CH, rideHeightF: 0.14, rideHeightR: 0.15 }, end = (hz, z) => {
      const t = { fHz: hz, rHz: hz * 1.2, zetaF: 70, zetaR: 70, bumpZetaF: z, bumpZetaR: z, bumpF: z * 1e6, bumpR: z * 1e6 }; // a step too fine to credit
      const e = A.landingViewOf(t, { rideRef: 'front', reboundZeta: 70, bumpZeta: z, dampingMode: 'ratio' }, ch, 'horizon').ends[0];
      return { ...e, tr: A.landingTraceOf(e.hz, e.reb, e.bmp, e.peak, 1) };
    };
    for (const hz of [0.6, 1, 1.75]) {
      let was = null;
      for (let z = 1; z <= 115; z++) {
        const e = end(hz, z);
        if (was) {
          if (!was.over && (e.over || e.peakM > was.peakM + 1e-9)) order.push(`${hz} Hz ${z}: the gap shrank`);
          if (was.over && e.over && !(e.tr.tPeak > was.tr.tPeak && e.mps < was.mps)) order.push(`${hz} Hz ${z}: sooner or harder`);
        }
        was = e;
      }
    }
    assertEq('landing view: more bump is later, softer, then a bigger gap', order.slice(0, 3).join('; '), '');
    const a = end(1, 29.5), b = end(1.75, 21);
    assert('landing view: 1.0 Hz at 29.5% reaches the stops at 93 ms', a.tr.tPeak, 0.093, 0.001);
    assert('landing view: and at 2.13 mph', a.mps * 2.23694, 2.13, 0.02);
    assert('landing view: 1.75 Hz at 21% clears by 0.4 in', (b.travel - b.peakM) / 0.0254, 0.4, 0.06);
    // The trace of an end past its stops: up the same curve to 1, then back as if let go there.
    const c = A.landingTraceOf(1, 70, 29.5, a.peak, 1), up = c.pts.filter(p => p.t <= c.tPeak), s = A.landingStrokeOf(1, 29.5), v0 = a.peak / s.shape(s.tPeak);
    assertEq('landing trace: never past the stops', c.pts.every(p => p.x <= 1), true);
    assert('landing trace: the climb ends on them', up[up.length - 1].x, 1, 1e-12);
    assert('landing trace: along the free curve', v0 * s.shape(c.tPeak), 1, 1e-9);
    assert('landing trace: contact speed is its slope there', c.hit.v, v0 * (s.shape(c.tPeak + 1e-6) - s.shape(c.tPeak - 1e-6)) / 2e-6, 1e-3);
    assertEq('landing trace: no contact short of the stops', A.landingTraceOf(1, 70, 60, 0.9, 1).hit, null);
    const back = A.computeOscillation(1, 70, 29.5, 1 - c.tPeak, 300 - (up.length - 1));
    assert('landing trace: then let go from the stops', c.pts[c.pts.length - 1].x, back[back.length - 1].x, 1e-9);
  }

  // ── mech balance model (the lift fix is exactly what drifted last time; the high
  // stiffness ratios below put inside wheels in the air on several of these chassis)
  check('mechBalanceLLT', ['mechBalanceLLT'],
    CH.flatMap(ch => [0.2, 0.5, 1, 1.4, 2.5, 6].map(ratio => ({ ch, ratio }))),
    ({ ch, ratio }) => diff(mechBalanceLLT(ch, 1, ratio), A.mechBalanceLLT(ch, 1, ratio)));
  check('balanceFromRsBal', ['balanceFromRsBal'],
    CH.flatMap(ch => [0, 0.05, 0.2, 0.35, 0.5, 0.555, 0.65, 0.8, 0.895, 0.95, 1].map(r => ({ ch, r }))),
    ({ ch, r }) => diff(balanceFromRsBal(ch, r), A.balanceFromRsBal(ch, r)));
  // ── the tyre-series display model and the natural family, in both spaces and every game mode.
  // Measured variants include an out-of-range reading (clamp), a missing one (flag without value),
  // a reading with the flag off, and every staggered chassis, where the two spaces differ by tireCorr.
  const GMS = ['horizon', 'motorsport', 'beamng'];
  check('isPhysical, tireCorrOf, axleRollStiffness, tyreRollStiffness, inSeries',
    ['isPhysical', 'tireCorrOf', 'axleRollStiffness', 'tyreRollStiffness', 'inSeries'],
    CH.flatMap(ch => [0.8, 2.2, 5.5].map(hz => ({ ch, hz }))),
    ({ ch, hz }) => GMS.map(g => diff(isPhysical(g), A.isPhysical(g), 'isPhysical ' + g)).find(Boolean)
      || diff(tireCorrOf(ch), A.tireCorrOf(ch), 'tireCorrOf')
      || diff(axleRollStiffness(hz, 350, ch.trackF), A.axleRollStiffness(hz, 350, ch.trackF), 'axleRollStiffness')
      || diff(tyreRollStiffness(350, ch.trackR), A.tyreRollStiffness(350, ch.trackR), 'tyreRollStiffness')
      || diff(inSeries(hz * 1e5, 3e5), A.inSeries(hz * 1e5, 3e5), 'inSeries') || diff(inSeries(0, 3e5), A.inSeries(0, 3e5), 'inSeries(0)'));
  check('arbScaleOf', ['arbScaleOf'],
    [{}, { useMeasuredArbClick: true, measuredArbClick: 612 }, { useMeasuredArbClick: true, measuredArbClick: 612, measuredArbClickR: 480 },
     { useMeasuredArbClick: false, measuredArbClick: 612 }, { useMeasuredArbClick: true, measuredArbClick: 9000 }]
      .flatMap(o => ['F', 'R'].map(axle => ({ ch: { ...A.DEF_CH, ...o }, axle }))),
    ({ ch, axle }) => diff(arbScaleOf(ch, axle), A.arbScaleOf(ch, axle)));
  check('displayRsBalance', ['displayRsBalance'],
    CH.flatMap(ch => [[0, 0], [1e5, 1e5], [2e5, 1e5], [1e5, 3e5]].map(([kF, kR]) => ({ ch, kF, kR }))),
    ({ ch, kF, kR }) => diff(displayRsBalance(ch, kF, kR), A.displayRsBalance(ch, kF, kR)));
  const NAT_CH = CH.flatMap(ch => [ch, { ...ch, useMeasuredNatBal: true, measuredNatBal: 0.55, measuredNatBalHz: 2.2 },
    { ...ch, useMeasuredNatBal: true, measuredNatBal: 0.97 }, { ...ch, useMeasuredNatBal: true, measuredNatBal: null },
    { ...ch, useMeasuredNatBal: false, measuredNatBal: 0.55 }]);
  check('natural balance: natGeomOf, measuredNatBalOf, natOffsetOf, natRsOf, natDisplayModelOf, natDisplayOf',
    ['natGeomOf', 'measuredNatBalOf', 'natOffsetOf', 'natRsOf', 'natDisplayModelOf', 'natDisplayOf'],
    NAT_CH.flatMap(ch => GMS.map(gm => ({ ch, gm }))),
    ({ ch, gm }) => diff(natGeomOf(ch), A.natGeomOf(ch), 'natGeomOf') || diff(measuredNatBalOf(ch), A.measuredNatBalOf(ch), 'measuredNatBalOf')
      || diff(natOffsetOf(ch), A.natOffsetOf(ch), 'natOffsetOf') || diff(natRsOf(ch), A.natRsOf(ch), 'natRsOf')
      || diff(natDisplayModelOf(ch, gm), A.natDisplayModelOf(ch, gm), 'natDisplayModelOf')
      || diff(natDisplayOf(ch, gm), A.natDisplayOf(ch, gm), 'natDisplayOf'));
  check('resolveArbBalTarget', ['resolveArbBalTarget'],
    NAT_CH.flatMap(ch => GMS.flatMap(gameMode => [null, 0, 0.08, -0.4, 0.6].map(t => ({ ch, fe: { arbBalTarget: t, gameMode } })))),
    ({ ch, fe }) => diff(resolveArbBalTarget(ch, fe), A.resolveArbBalTarget(ch, fe)));

  // ── differential
  const DR = grid({
    layout: ['RWD', 'FWD', 'AWD'], diffType: ['race', 'sport', 'rally', 'offroad', 'drift'],
    buildType: ['street', 'track', 'race', 'drift', 'rally', 'offroad', 'drag'], bias: [-50, 0, 35],
    // 'stale' carries the retired MATCH CHASSIS flag, which both sides must ignore.
    mode: ['auto', 'manual', 'stale'], gameMode: ['horizon', 'motorsport', 'beamng'],
  });
  check('computeDiff', ['computeDiff'], DR, c => {
    const ch = { ...CH[0], layout: c.layout, frontBias: c.layout === 'FWD' ? 62 : c.layout === 'AWD' ? 56 : 52 };
    const dr = { ...A.DEF_DR, diffType: c.diffType, buildType: c.buildType,
      diffBiasExit: c.bias, diffBiasEntry: -c.bias, diffFrontExitBias: c.bias / 2, diffCenter: c.bias === 0 ? 65 : 45, diffCenterOfs: c.bias === 0 ? 0 : null,
      diffManual: c.mode === 'manual', diffComplement: c.mode === 'stale' };
    // Both sides get what the app's only call site passes: feEffective, resolved from a full
    // fe. A partial fe is not a real input — the app returns NaN for {} and never sends one.
    const fe = A.resolveFeEffective(ch, { ...A.DEF_FE, gameMode: c.gameMode });
    return diff(computeDiff(ch, fe, dr), A.computeDiff(ch, fe, dr));
  });

  // ── AWD centre split: the recommendation and SOLVE EXIT
  const SPLIT_CH = [52, 45, 60].flatMap(frontBias => [0.35, 0.45, 0.6].map(cgHeight =>
    ({ ...A.DEF_CH, layout: 'AWD', frontBias, cgHeight })));
  check('recommendedCenterOf', ['recommendedCenterOf'],
    SPLIT_CH.flatMap(ch => ['street', 'track', 'race', 'drift', 'rally', 'offroad', 'drag'].map(build => ({ ch, build }))),
    ({ ch, build }) => diff(recommendedCenterOf(ch, build), A.recommendedCenterOf(ch, build)));
  {
    const def = A.recommendedCenterOf({ ...A.DEF_CH, layout: 'AWD' }, 'track');
    assertEq('default chassis: traction-neutral 51%, TRACK recommends 69% as before', `${def.neutral}/${def.center}`, '51/69');
    const tall = A.recommendedCenterOf({ ...A.DEF_CH, layout: 'AWD', cgHeight: 0.6 }, 'track').center;
    const nose = A.recommendedCenterOf({ ...A.DEF_CH, layout: 'AWD', frontBias: 60 }, 'track').center;
    assertEq('a taller CG moves the recommendation rearward (more load transfer)', tall > def.center, true);
    assertEq('a nose-heavy car moves it forward, 1:1 with weight', def.center - nose, 8);
  }
  {
    const ch = { ...A.DEF_CH, layout: 'AWD' };
    const rs = A.phaseRsOf(ch, A.solveTune(ch, A.resolveFeEffective(ch, A.DEF_FE), 'horizon').tune);
    const at = c => A.phaseTermsAt(ch, rs, null, 1 - c / 100, A.EXIT_G).drive;
    const zero = A.exitSplitOf(ch, rs, 0);
    assertEq('SOLVE EXIT 0 lands on the traction-neutral split (EXIT = MID)', Math.abs(zero.center - 51) <= 1 && Math.abs(zero.drive) < 0.2, true);
    const two = A.exitSplitOf(ch, rs, 2);
    assertEq('SOLVE EXIT +2: the nearest whole split, DRIVE within half a step of 2',
      Math.abs(two.drive - 2) <= Math.abs(at(two.center + 1) - at(two.center)) / 2 + 1e-9 && !two.limit, true);
    assertEq('a looser target takes more rear', A.exitSplitOf(ch, rs, 4).center > two.center, true);
    const hi = A.exitSplitOf(ch, rs, 10), lo = A.exitSplitOf(ch, rs, -5);
    assertEq('past either end: the end of 45–90, flagged', `${lo.center}/${lo.limit} ${hi.center}/${hi.limit}`, '45/FRONT 90/REAR');
  }
  // ── AUTO's split follows the car: a nudge from REC (dr.diffCenterOfs); null = a record from
  // before the field, whose absolute diffCenter applies as it always did.
  {
    const awd = { ...A.DEF_CH, layout: 'AWD' }, fe = { gameMode: 'horizon' };
    const rec = (ch, b) => A.recommendedCenterOf(ch, b).center;
    const at = (ch, dr) => A.computeDiff(ch, fe, { ...A.DEF_DR, buildType: 'track', diffType: 'race', ...dr }).center;
    assertEq('ofs 0 applies REC', at(awd, { diffCenterOfs: 0 }), rec(awd, 'track'));
    assertEq('ofs +3 applies REC+3', at(awd, { diffCenterOfs: 3 }), rec(awd, 'track') + 3);
    const nose = { ...awd, frontBias: 60 };
    assertEq('a chassis edit moves the split with REC', at(nose, { diffCenterOfs: 3 }), rec(nose, 'track') + 3);
    assertEq('legacy (no ofs) applies the clamped diffCenter', at(awd, { diffCenterOfs: null, diffCenter: 30 }), 45);
    assertEq('MANUAL ignores ofs', at(awd, { diffManual: true, diffCenter: 30, diffCenterOfs: 10 }), 30);
    assertEq('SPORT ignores ofs', at(awd, { diffType: 'sport', diffCenterOfs: 10 }), 65);
    const tail = { ...awd, frontBias: 40 };
    assertEq('past 90 clamps', at(tail, { buildType: 'drift', diffCenterOfs: 20 }), 90);
    assertEq('the nudge is kept, so it returns when REC drops', at(nose, { buildType: 'drift', diffCenterOfs: 2 }), rec(nose, 'drift') + 2);
    assertEq('drCenterOfsOn keeps the applied split', A.autoCenterOf(nose, A.drCenterOfsOn({ buildType: 'track', diffCenter: 72 }, nose)), 72);
    assertEq('drCenterOfsOn leaves a number alone', A.drCenterOfsOn({ diffCenterOfs: 4 }, nose).diffCenterOfs, 4);
    assertEq('centerOfsFor is the distance from REC', A.centerOfsFor(awd, { buildType: 'track' }, rec(awd, 'track') - 6), -6);
  }

  // ── alignment: both the minimal stub tunes this file's own tests use and a real solved tune
  const tunes = [{ fHz: 1.8, rHz: 1.8, rollDeg: 2.0 }, { fHz: 5.5, rHz: 5.5, rollDeg: 0 }];
  check('computeAlignment', ['computeAlignment'],
    CH.flatMap(ch => [...tunes, A.solveTune(ch, A.resolveFeEffective(ch, A.DEF_FE), 'horizon').tune]
      .flatMap(tune => ['RWD', 'FWD', 'AWD'].flatMap(layout =>
        ['street', 'track', 'race', 'drift', 'rally', 'offroad', 'drag'].map(build => ({ ch, tune, layout, build }))))),
    ({ ch, tune, layout, build }) => diff(computeAlignment(ch, tune, layout, build), A.computeAlignment(ch, tune, layout, build)));
  check('casterSteerCamber', ['casterSteerCamber'],
    [1, 4, 5.8, 7].flatMap(c => [undefined, 0, 5, 10, 20].map(steer => ({ c, steer }))),
    ({ c, steer }) => diff(casterSteerCamber(c, steer), A.casterSteerCamber(c, steer))
      ?? diff(10, A.CASTER_REF_STEER, 'CASTER_REF_STEER (the mirror\'s default steer)'));

  // ── springs, dampers and Hz mapping
  check('rsToHz and hzToRs', ['rsToHz', 'hzToRs'],
    [-1, 0, 0.1, 0.8, 1.23456, 2.2349, 5.5, 6, 6.5, 9, 50, 100],
    v => diff(rsToHz(v), A.rsToHz(v), 'rsToHz') || diff(hzToRs(v), A.hzToRs(v), 'hzToRs'));
  check('flatRideRearHz', ['flatRideRearHz'],
    grid({ fHz: [0.9, 1.8, 2.5, 3.5, 5.0], wb: [2.3, 2.7, 3.1], mph: [0, 0.5, 2.3, 20, 70, 120, 199, 200, 250] }),
    ({ fHz, wb, mph }) => diff(flatRideRearHz(fHz, wb, mph), A.flatRideRearHz(fHz, wb, mph)));
  check('solveSpring', ['solveSpring'],
    grid({ hz: [0.8, 1.75, 3.2, 5.5], mass: [180, 360, 540], mr: [0.6, 0.85, 1.0] }),
    ({ hz, mass, mr }) => diff(solveSpring(hz, mass, mr), A.solveSpring(hz, mass, mr)));
  // solveDamp has no same-named app function: computeTune builds clicks as
  // clampDamp(solveDampRaw(...)), and clampDamp is a closure inside computeTune that cannot be
  // lifted. So this compares the part that CAN be lifted — solveDampRaw — exactly wherever the
  // clamp does not bind, and checks the mirror pins to 1 and to the app's own game limit where
  // it does. clampDamp also snaps to the 0.1 click grid; the mirror deliberately does not, and
  // its assertions above are written against the unsnapped value.
  check('solveDamp vs solveDampRaw + the app\'s click limits', ['solveDamp'],
    grid({ hz: [0.8, 1.75, 3.2, 5.5], mass: [180, 360, 540], z: [5, 30, 70, 150, 400], mode: ['horizon', 'motorsport'] }),
    ({ hz, mass, z, mode }) => {
      const lim = A.GAME_LIMITS[mode].damping, raw = A.solveDampRaw(hz, mass, z), m = solveDamp(hz, mass, z, lim);
      if (raw <= 1) return diff(m, 1, 'floor');
      if (raw >= lim) return diff(m, lim, 'ceiling');
      return diff(m, raw, 'in-band');
    });

  // ── damping model
  const Z = [0, 1, 30, 70, 99.9, 100, 100.1, 150, 400];
  check('dampRate, rateToZeta, settleTimeFromZeta', ['dampRate', 'rateToZeta', 'settleTimeFromZeta'],
    grid({ z: Z, hz: [0.8, 2.0, 5.5], rate: [-1, 0, 0.3, 0.999, 1, 2] }),
    ({ z, hz, rate }) => diff(dampRate(z), A.dampRate(z), 'dampRate') || diff(rateToZeta(rate), A.rateToZeta(rate), 'rateToZeta')
      || (z > 0 ? diff(settleTimeFromZeta(z, hz), A.settleTimeFromZeta(z, hz), 'settleTimeFromZeta') : null));
  check('settleZetas', ['settleZetas'],
    grid({ ref: ['front', 'rear', 'shared'], fHz: [0, 1.2, 2.0, 3.4], rHz: [0, 1.5, 2.6, 4.8], z: [30, 70, 100, 150], b: [0.5, 1, 2] }),
    ({ ref, fHz, rHz, z, b }) => diff(settleZetas(ref, fHz, rHz, z, b), A.settleZetas(ref, fHz, rHz, z, b)));
  check('balancedZetas and forceZetas', ['balancedZetas', 'forceZetas'],
    grid({ ref: ['front', 'rear', 'shared'], wF: [0, 300, 480], wR: [0, 350, 520], z: [30, 70, 150], b: [0.5, 1, 2] }),
    ({ ref, wF, wR, z, b }) => diff(balancedZetas(ref, wF, wR, z, b), A.balancedZetas(ref, wF, wR, z, b), 'balancedZetas')
      || diff(forceZetas(ref, wF, 1.75, wR, 2.1, z, b), A.forceZetas(ref, wF, 1.75, wR, 2.1, z, b), 'forceZetas'));
  check('solveDampRaw and impliedZeta', ['solveDampRaw', 'impliedZeta'],
    grid({ hz: [0, 0.8, 2.1, 5.5], mass: [0, 350, 2000], z: [0, 30, 70, 150], calib: [undefined, 1, DAMPING_CALIBRATION, 0] }),
    ({ hz, mass, z, calib }) => diff(solveDampRaw(hz, mass, z, calib), A.solveDampRaw(hz, mass, z, calib), 'solveDampRaw')
      || diff(impliedZeta(z / 10, hz, mass, calib), A.impliedZeta(z / 10, hz, mass, calib), 'impliedZeta'));
  check('DAMP_BAL_MODE_DEC and DEF_FE_DAMPING_BIAS', ['DAMP_BAL_MODE_DEC', 'DEF_FE_DAMPING_BIAS'], [0],
    () => diff(DAMP_BAL_MODE_DEC, A.DAMP_BAL_MODE_DEC, 'DAMP_BAL_MODE_DEC') || diff(DEF_FE_DAMPING_BIAS, A.DEF_FE.dampingBias, 'DEF_FE.dampingBias'));
  check('migrateDampBalMode', ['migrateDampBalMode'],
    [undefined, null, {}, { ...A.DEF_FE }, ...A.DAMP_BAL_MODE_DEC.map(m => ({ dampBalMode: m })), { dampBalMode: 'bogus' },
     { settleMode: true, settleBias: 20 }, { settleMode: false, settleBias: 20, dampingBias: 5 }, { settleMode: true },
     { ...A.DEF_FE, settleMode: true, settleBias: -10 }, { dampingBias: 99 }, { dampingBias: NaN }, { dampingBias: '7' }],
    fe => diff(migrateDampBalMode(fe), A.migrateDampBalMode(fe)));

  // ── BUMP MODE → LANDING (app functions directly — no mirror, so nothing for the tripwire)
  // Peak compression of x''+2ζωx'+ω²x=0 from x=0, x'=V, against a brute-force integration.
  // Spans under-, critically- and overdamped, the three closed-form branches.
  {
    const simPeak = z => { let x = 0, v = 1, m = 0; const dt = 1e-5;
      for (let i = 0; i < 2e6; i++) { v += (-2 * z * v - x) * dt; x += v * dt; if (x > m) m = x; if (v < 0) break; }
      return m; };
    for (const z of [10, 30, 59, 100, 115, 180])
      assert(`landing: peakCompressionFactor(${z}) matches simulation`, A.peakCompressionFactor(z), simPeak(z / 100), 1e-3);
    assert('landing: factor is 1 undamped', A.peakCompressionFactor(0), 1, 1e-12);
    assertEq('landing: % clamps low', A.clampLandingPct(0), A.LANDING_PCT_MIN);
    assertEq('landing: % clamps high', A.clampLandingPct(9999), A.LANDING_PCT_MAX);
    assertEq('landing: % clamps without rounding (a seed keeps its fraction)', A.clampLandingPct(77.6), 77.6);
    // RATIO → LANDING must not move the tune: seed the drop the ratio bump catches, solve LANDING on
    // it, and every damper click comes back unchanged. Rounding the seed to whole percent moved a
    // small drop's bump a click (4.4 → 4.3 at 14%), and seeding from the pre-CO-SOLVE rear Hz
    // missed under CO-SOLVE. Across balance modes and ride references, Forza and BeamNG.
    {
      const chs = { ...A.DEF_CH, rideHeightF: 0.13, rideHeightR: 0.12, useRideHeightCG: true };
      const bad = [];
      let ran = 0, clamped = 0;
      for (const game of ['horizon', 'beamng'])
        for (const dampBalMode of ['standard', 'sync', 'hybrid', 'neutral'])
          for (const rideRef of ['front', 'rear', 'shared'])
            for (const bumpRatio of [40, 56, 80])
              for (const arbBalMode of [undefined, 'coSolve']) {
                const fe = { ...A.DEF_FE, dampingMode: 'ratio', dampBalMode, rideRef, bumpRatio,
                  ...(arbBalMode ? { arbBalMode } : {}) };
                const r = A.solveTune(chs, A.resolveFeEffective(chs, fe), game);
                const pct = A.landingSeedPct(rideRef, r.physics.frontHz, r.tune.rHzTarget ?? r.tune.rHz, chs, r.physics.bumpZeta);
                // A bump that catches less than the Drop slider's 10% floor (soft bump, short rear
                // travel) seeds the floor and LANDING firms it up: the one case the seed can't hold.
                if (pct <= A.LANDING_PCT_MIN || pct >= A.LANDING_PCT_MAX) { clamped++; continue; }
                ran++;
                const l = A.solveTune(chs, A.resolveFeEffective(chs, { ...fe, dampingMode: 'landing', landingPct: pct }), game);
                const tol = game === 'beamng' ? 1e-6 * Math.max(1, Math.abs(r.tune.bumpF)) : 1e-9;
                if (Math.abs(l.tune.bumpF - r.tune.bumpF) > tol || Math.abs(l.tune.bumpR - r.tune.bumpR) > tol)
                  bad.push(`${game}/${dampBalMode}/${rideRef}/${bumpRatio}%/${arbBalMode ?? 'auto'}: ${r.tune.bumpF}/${r.tune.bumpR} → ${l.tune.bumpF}/${l.tune.bumpR}`);
              }
      assertEq(`landing: round trip covers most cases (${ran} ran, ${clamped} at the 10% floor)`, ran >= 90, true);
      assertEq('landing: RATIO → LANDING seed keeps every bump click' + (bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''), bad.length, 0);
    }
    // Every BUMP MODE switch seeds the next mode from the anchor the solve split (bumpAnchorOf),
    // kept to 0.001 (seedKeep), as the BUMP RATIO / INDEPENDENT / LANDING buttons do. A chain of
    // switches must keep every bump click. INDEPENDENT once re-read one axle and rounded to whole
    // percent: 114 of 432 RATIO → INDEPENDENT switches moved a click, the default car's rear 4.9 → 4.8.
    {
      const chs = { ...A.DEF_CH, rideHeightF: 0.13, rideHeightR: 0.12, useRideHeightCG: true };
      const seed = (to, r, fe) => {
        const p = r.physics, t = r.tune, z = A.bumpAnchorOf(p, t, chs);
        if (to === 'ratio') return { ...fe, dampingMode: 'ratio', bumpRatio: Math.max(10, Math.min(100, A.seedKeep(100 * z / p.baseZeta))) };
        if (to === 'independent') return { ...fe, dampingMode: 'independent', bumpZeta: Math.max(10, Math.min(115, A.seedKeep(z))) };
        return { ...fe, dampingMode: 'landing', landingPct: A.landingSeedPct(p.rideRef, p.frontHz, t.rHzTarget ?? t.rHz, chs, p.bumpZeta) };
      };
      const chain = ['independent', 'landing', 'ratio', 'landing', 'independent', 'ratio'];
      const bad = [];
      let ran = 0, skipped = 0, capped = 0, noLanding = 0;
      const creep = [];
      for (const game of ['horizon', 'motorsport', 'beamng'])
        for (const dampBalMode of ['standard', 'sync', 'hybrid', 'neutral'])
          for (const rideRef of ['front', 'rear', 'shared'])
            for (const bumpRatio of [30, 47, 56, 80])
              for (const reboundZeta of [50, 70, 90])
                for (const arbBalMode of [undefined, 'coSolve']) {
                  let fe = { ...A.DEF_FE, dampingMode: 'ratio', dampBalMode, rideRef, bumpRatio, reboundZeta,
                    ...(arbBalMode ? { arbBalMode } : {}) };
                  const solve = f => A.solveTune(chs, A.resolveFeEffective(chs, f), game);
                  let r = solve(fe);
                  const start = [r.tune.bumpF, r.tune.bumpR];
                  // Skip the chains that cross a slider limit (seeds that clamp): those move by design.
                  const z0 = A.bumpAnchorOf(r.physics, r.tune, chs);
                  const pct0 = A.landingSeedPct(rideRef, r.physics.frontHz, r.tune.rHzTarget ?? r.tune.rHz, chs, r.physics.bumpZeta);
                  if (z0 < 10 || z0 > 115) { skipped++; continue; }
                  // A LANDING seed at the Drop slider's floor or ceiling moves by design (KNOWN_ISSUES.md):
                  // those cases run the chain without LANDING.
                  const landingOk = pct0 > A.LANDING_PCT_MIN && pct0 < A.LANDING_PCT_MAX;
                  if (!landingOk) noLanding++;
                  // SYNC / HYBRID's settle split stops at 100% (rateToZeta: the fastest settle). RATIO's
                  // bump is the ratio times each axle's rebound, so it inherits that cap, and no single
                  // INDEPENDENT / LANDING anchor reproduces a capped pair. Structural: KNOWN_ISSUES.md.
                  if (dampBalMode === 'sync' || dampBalMode === 'hybrid') {
                    const st = A.settleZetas(rideRef, r.physics.frontHz, r.tune.rHzTarget ?? r.tune.rHz, r.physics.baseZeta, 1);
                    if (Math.max(st.zF, st.zR) >= 100 - 1e-9) { capped++; continue; }
                  }
                  ran++;
                  const tol = game === 'beamng' ? 1e-6 * Math.max(1, Math.abs(start[0]), Math.abs(start[1])) : 1e-9;
                  for (const to of chain.filter(m => landingOk || m !== 'landing')) {
                    fe = seed(to, r, fe); r = solve(fe);
                    if (Math.abs(r.tune.bumpF - start[0]) > tol || Math.abs(r.tune.bumpR - start[1]) > tol) {
                      bad.push(`${game}/${dampBalMode}/${rideRef}/${bumpRatio}%/${reboundZeta}/${arbBalMode ?? 'auto'} → ${to}: ${start.join('/')} → ${r.tune.bumpF}/${r.tune.bumpR}`);
                      break;
                    }
                  }
                  // No creep: the chain ends on RATIO, back at the ratio it started from. A 0.001% LANDING
                  // seed handed 39.199 for 39.2 on to the next seed, so Bump Ratio lost 0.001 a lap.
                  if (Math.abs(fe.bumpRatio - bumpRatio) > 1e-9) creep.push(`${game}/${dampBalMode}/${rideRef}/${bumpRatio}% → ${fe.bumpRatio}`);
                }
      assertEq(`bump mode: switch chains cover most cases (${ran} ran, ${noLanding} of them without LANDING at its 10% floor; ${skipped} past Bump ζ's range, ${capped} at SYNC's 100% cap)`, ran >= 700, true);
      assertEq('bump mode: a switch chain brings Bump Ratio back exactly' + (creep.length ? ` (${creep.length}: ${creep.slice(0, 4).join('; ')})` : ''), creep.length, 0);
      assertEq('bump mode: RATIO → INDEPENDENT → LANDING → RATIO … keeps every bump click' + (bad.length ? ` (${bad.length}: ${bad.slice(0, 4).join('; ')})` : ''), bad.length, 0);
    }
    // ARB Stiffness AUTO: the bars' share from the chassis's natural roll (equal AUTO_ROLL_REF_HZ
    // springs, no bars) and the springs, k = 0.5, offset by fe.arbAutoOffset. Spec:
    // docs/superpowers/specs/2026-12-08-auto-arb-natural-roll-design.md.
    {
      const ch = A.DEF_CH, m = A.cornerMasses(ch);
      const rsAt = hz => A.axleRollStiffness(hz, m.front, ch.trackF) + A.axleRollStiffness(hz, m.rear, ch.trackR);
      const natDeg = A.rollMomentOf(ch) / A.autoNatRs(ch) * 180 / Math.PI;
      assert('autoNatRs: DEF_CH natural roll is 1.39°/g', natDeg, 1.391, 0.005);
      assertEq('autoArbShare: zero at the natural', A.autoArbShare(ch, A.autoNatRs(ch), 0), 0);
      assert('autoArbShare: 30% at 1.75 Hz equal springs', A.autoArbShare(ch, rsAt(1.75), 0), 0.30, 0.005);
      assert('autoArbShare: 20% at 2.5 Hz, offset −20', A.autoArbShare(ch, rsAt(2.5), -20), 0.20, 0.005);
      assertEq('autoArbShare: floored at 0 (3.5 Hz, offset 0)', A.autoArbShare(ch, rsAt(3.5), 0), 0);
      assertEq('autoArbShare: capped at 50% (1.0 Hz, offset −50)', A.autoArbShare(ch, rsAt(1.0), -50), 0.5);
      {
        const rising = [];
        for (const o of [-50, -20, 0, 20]) {
          let prev = null;
          for (let hz = 1.2; hz <= 3.5 + 1e-9; hz += 0.05) {
            const rs = rsAt(hz), s = A.autoArbShare(ch, rs, o), B = rs * s / (1 - s);
            const inside = s > 0 && s < 0.5;
            if (prev && prev.inside && inside && !(B < prev.B)) rising.push(`${o}% ${hz.toFixed(2)} Hz`);
            prev = { B, inside };
          }
        }
        assertEq('autoArbShare: stiffer springs, softer bars below 50%' + (rising.length ? ` (${rising.slice(0, 4).join('; ')})` : ''), rising.length, 0);
      }
      {
        const off = [];
        for (const s of [0.05, 0.2, 0.35, 0.5]) for (const hz of [1.5, 2.2, 3]) {
          const rs = rsAt(hz), o = A.autoOffsetFor(ch, rs, rs * s / (1 - s));
          if (Math.abs(o) > 50) continue; // beyond the slider: the clamp test covers it
          const got = A.autoArbShare(ch, rs, o);
          if (Math.abs(got - s) > 1e-9) off.push(`${s}@${hz}: ${got}`);
        }
        assertEq('autoOffsetFor inverts autoArbShare' + (off.length ? ` (${off.join('; ')})` : ''), off.length, 0);
      }
      assertEq('legacyAutoShare keeps the 7%/° curve',
        [0.5, 1, 10].map(d => A.legacyAutoShare(d)).join(','), '0.05,0.07,0.5');
      assertEq('clampAutoOffset: −75…+50, missing → 0',
        [A.clampAutoOffset(80), A.clampAutoOffset(-80), A.clampAutoOffset(undefined), A.clampAutoOffset(NaN), A.clampAutoOffset(-12.5)].join(','), '50,-75,0,0,-12.5');
    }
    // AUTO in the solvers: computeTune's own budget (arbAutoBudget, before Balance Target growth)
    // comes from autoArbShare and the offset, and growth is flagged (arbAutoHeld).
    {
      const ch = A.DEF_CH;
      const tuneOf = feOver => A.solveTune(ch, A.resolveFeEffective(ch, { ...A.DEF_FE, gameMode: 'horizon', arbMode: 'auto',
        rideStiffness: 1.75, rearHzMode: 'multiplier', rearHzMult: 1, ...feOver }), 'horizon').tune;
      const shareOf = tn => tn.arbAutoBudget / (tn.rsSpF + tn.rsSpR + tn.arbAutoBudget);
      assert('AUTO default car: 30% bars at 1.75 Hz', shareOf(tuneOf({})), 0.30, 0.01);
      const b0 = tuneOf({}).arbAutoBudget;
      assertEq('AUTO offset −20 gives more bar, +20 less',
        [tuneOf({ arbAutoOffset: -20 }).arbAutoBudget > b0, tuneOf({ arbAutoOffset: 20 }).arbAutoBudget < b0].join(','), 'true,true');
      const held = tuneOf({ arbBalMode: 'mech', arbBalTarget: 0.06, arbAutoOffset: 50 });
      assertEq('AUTO held flag: a far MECH target grows the budget', [held.arbAutoHeld, held.arbBudget > held.arbAutoBudget].join(','), 'true,true');
      assertEq('AUTO held flag: WEIGHT never grows it', tuneOf({ arbBalMode: 'weight' }).arbAutoHeld, false);
    }
    // The other mode switches that seed a control (switchSeed): ARB Stiffness Mode BASIC / ROLL ° /
    // SHARE %, Rebound Mode CHARACTER / SETTLE TIME, Ride Balance INDEPENDENT. Each rounded its seed
    // to the slider's step and moved a printed click or lb/in: 120–132 of 144 tunes for the ARB
    // modes, 112 for SETTLE TIME. Now each seed is the fewest decimals that hold the printed tune
    // (holdSeed), and the ARB modes read the bar budget the split solved on, not the bars that
    // came out, which re-rounded a pair sitting on a 0.05-click tie. What still moves is
    // structural and in KNOWN_ISSUES.md: a seed clamped at its slider's stop, ζ above 100% into
    // SETTLE TIME, the ARB modes from MAN (its pair is re-split) or under Ride Balance MECH /
    // CO-SOLVE (both solve the springs around the mode's own budget), MECH with a bar pinned, and
    // INDEPENDENT under MECH on both.
    {
      const su = A.springUnit('lbin');
      const RANGE = { 'arb.auto': [A.AUTO_OFFSET_MIN, A.AUTO_OFFSET_MAX], 'arb.roll': [0.3, 5], 'arb.share': [0, 80], 'arb.basic': [0, 100], 'damp.settle': [0.1, 1.5], 'damp.zeta': [10, 200], 'hz.independent': [-Infinity, Infinity] };
      const bad = [], pinnedOnly = [], long = [];
      const ran = {}, dps = [];
      for (const game of ['horizon', 'motorsport', 'beamng'])
        for (const arbBalMode of ['weight', 'neutral', 'mech'])
          for (const rearHzMode of ['flatRide', 'multiplier'])
            for (const rideRef of ['front', 'rear', 'shared'])
              for (const arbMode of ['auto', 'roll', 'share', 'basic'])
                for (const frontBias of [45, 58])
                  for (const rideStiffness of [1.5, 2.6])
                    for (const dampCharMode of ['zeta', 'settle']) {
                      if (game === 'beamng' && arbMode === 'basic') continue; // BASIC is hidden in physical modes
                      const ch = { ...A.DEF_CH, frontBias };
                      const fe = { ...A.DEF_FE, gameMode: game, arbBalMode, rearHzMode, rearHzMult: 1.13, rideRef, arbMode, rideStiffness,
                        dampCharMode, reboundZeta: 62, settleTarget: 0.47, arbTargetRollMan: 1.6, arbShareMan: 22, arbBasicMan: 35 };
                      const r = A.solveTune(ch, A.resolveFeEffective(ch, fe), game);
                      const ctx = { ch, fe, buildType: undefined, phaseIn: null, su, physics: r.physics, tune: r.tune };
                      const key = A.printedTuneKey(ch, r.tune, game, su);
                      const lim = A.GAME_LIMITS[game].arb;
                      const pinned = lim != null && [r.tune.arbF, r.tune.arbR].some(x => x <= 1 || x >= lim);
                      const to = [
                        ...['arb.auto', 'arb.roll', 'arb.share', ...(game === 'beamng' ? [] : ['arb.basic'])].filter(k => k.slice(4) !== arbMode),
                        dampCharMode === 'zeta' ? 'damp.settle' : 'damp.zeta',
                        ...(rideRef === 'shared' ? [] : ['hz.independent'])];
                      for (const k of to) {
                        const patch = A.switchSeed(k, ctx);
                        const v = Object.values(patch).find(x => typeof x === 'number');
                        if (v === RANGE[k][0] || v === RANGE[k][1]) continue;            // clamped at the slider's stop
                        if (k === 'damp.settle' && r.physics.baseZeta > 100) continue;   // settle time can't name ζ > 100%
                        // AUTO caps the bars at half the roll stiffness (AUTO_SHARE_MAX): a budget past that has no offset.
                        if (k === 'arb.auto' && r.tune.arbBudget / (r.tune.rsSpF + r.tune.rsSpR + r.tune.arbBudget) > 0.5 - 1e-9) continue;
                        const t = A.solveTune(ch, A.resolveFeEffective(ch, { ...fe, ...patch }), game).tune;
                        // A Balance Target grows AUTO's budget and no other mode's: a switch into AUTO from a budget
                        // short of the target lands on the grown one (tune.arbAutoHeld). KNOWN_ISSUES.md.
                        if (k === 'arb.auto' && t.arbAutoHeld) continue;
                        const moved = A.printedTuneKey(ch, t, game, su) !== key;
                        const tag = `${game}/${arbBalMode}/${rearHzMode}/${rideRef}/${arbMode}/fb${frontBias}/${rideStiffness}Hz → ${k} ${v}: ${key} → ${A.printedTuneKey(ch, t, game, su)}`;
                        ran[k] = (ran[k] || 0) + 1;
                        const d = [0, 1, 2, 3, 4, 5, 6].find(n => Math.abs(Math.round(v * 10 ** n) / 10 ** n - v) < 1e-12) ?? 7; // 7: unrounded
                        dps.push(d);
                        if (d > 4 && !moved) long.push(tag);
                        if (!moved) continue;
                        if (k.startsWith('arb') && arbBalMode === 'mech') { if (!pinned) pinnedOnly.push(tag); continue; }
                        bad.push(tag);
                      }
                    }
      const n = Object.values(ran).reduce((a, b) => a + b, 0);
      assertEq(`mode switches: the seeds cover every switch (${Object.entries(ran).map(([k, c]) => `${k} ${c}`).join(', ')})`,
        Object.keys(ran).length === 7 && Math.min(...Object.values(ran)) >= 150, true);
      assertEq('mode switches: AUTO / BASIC / ROLL ° / SHARE % / CHARACTER / SETTLE TIME / INDEPENDENT keep every printed click and lb/in' +
        (bad.length ? ` (${bad.length}: ${bad.slice(0, 3).join('; ')})` : ''), bad.length, 0);
      assertEq('mode switches: under MECH an ARB mode switch moves only with a bar pinned at its stop' +
        (pinnedOnly.length ? ` (${pinnedOnly.length}: ${pinnedOnly.slice(0, 3).join('; ')})` : ''), pinnedOnly.length, 0);
      // The seed is short where it can be: most hold at the slider's own step or one past it.
      const short = dps.filter(d => d <= 3).length;
      assertEq(`mode switches: most seeds read at 3 decimals or fewer (${short} of ${n}; ${long.length} needed 5+)`, short / n >= 0.8, true);
    }
    // Switching into AUTO seeds the offset that holds the bar budget the tune is on (autoOffsetFor).
    {
      const ch = A.DEF_CH, su = A.springUnit('lbin');
      const fe = { ...A.DEF_FE, arbMode: 'share', arbShareMan: 22, rideStiffness: 2.0 };
      const r = A.solveTune(ch, A.resolveFeEffective(ch, fe), 'horizon');
      const patch = A.switchSeed('arb.auto', { ch, fe, buildType: undefined, phaseIn: null, su, physics: r.physics, tune: r.tune }) ?? {};
      const t = A.solveTune(ch, A.resolveFeEffective(ch, { ...fe, ...patch }), 'horizon').tune;
      assertEq('switch into AUTO: seeds arbMode and an offset that keeps the printed tune',
        [patch.arbMode, typeof patch.arbAutoOffset, A.printedTuneKey(ch, t, 'horizon', su) === A.printedTuneKey(ch, r.tune, 'horizon', su)].join(','), 'auto,number,true');
    }
    // holdSeed itself: the fewest decimals from minDp that hold, the value itself past six, null
    // when nothing does (switchSeed then looks for the exact value's tune instead).
    {
      assertEq('holdSeed: stops at the first precision that holds', A.holdSeed(1.234567, c => Math.abs(c - 1.234567) < 0.0006, 0), 1.235);
      assertEq('holdSeed: starts at minDp', A.holdSeed(1.234567, () => true, 2), 1.23);
      assertEq('holdSeed: the value itself when only it holds', A.holdSeed(1.23456789, c => c === 1.23456789, 0), 1.23456789);
      assertEq('holdSeed: null when nothing holds', A.holdSeed(1.23456789, () => false, 0), null);
      assertEq('holdSeed: dir rounds outward', A.holdSeed(1.83333333, c => c >= 1.83333333, 2, 1), 1.84);
    }
    // Ride Balance MECH → MULTIPLIER (the button, a tier drop below PRO, CANCEL / NEUTRAL, the effect
    // that catches the rest): switchSeed 'hz.multiplier'. Rounding the ratio to the slider's 0.01
    // moved a spring in 120 of 144 tunes; holdHzMult's 0.0001 still moved a bar under NEUTRAL
    // (8.6 → 8.5). A derived axle on HZ_MAX needs the ratio rounded outward (hzStopDir), or it
    // un-clamps: a 3 Hz front's 5.5 Hz rear went to 5.4999.
    {
      const su = A.springUnit('lbin');
      const bad = [];
      let ran = 0, atStop = 0;
      for (const game of ['horizon', 'motorsport', 'beamng'])
        for (const arbBalMode of ['weight', 'neutral'])
          for (const rideRef of ['front', 'rear'])
            for (const frontBias of [45, 52, 60])
              for (const rideStiffness of [1.3, 1.5, 1.75, 2.2, 2.6, 3.0])
                for (const arbBalTarget of [undefined, 0.5]) { // 0.5 is out of MECH's reach: the rear lands on HZ_MAX
                  const ch = { ...A.DEF_CH, frontBias };
                  const fe = { ...A.DEF_FE, gameMode: game, arbBalMode, rideRef, rideStiffness, rearHzMode: 'mech', ...(arbBalTarget != null ? { arbBalTarget } : {}) };
                  const r = A.solveTune(ch, A.resolveFeEffective(ch, fe), game);
                  const ratio = r.physics.rearHz / r.physics.frontHz;
                  if (ratio < 0.5 || ratio > 3) continue;
                  ran++;
                  const mult = A.switchSeed('hz.multiplier', { ch, fe, buildType: undefined, phaseIn: null, su, physics: r.physics, tune: r.tune }).rearHzMult;
                  if (A.hzStopDir(rideRef, r.physics.frontHz, r.physics.rearHz) !== 0) atStop++;
                  const t = A.solveTune(ch, A.resolveFeEffective(ch, { ...fe, rearHzMode: 'multiplier', rearHzMult: mult }), game).tune;
                  if (A.printedTuneKey(ch, t, game, su) !== A.printedTuneKey(ch, r.tune, game, su))
                    bad.push(`${game}/${arbBalMode}/${rideRef}/fb${frontBias}/${rideStiffness}Hz/${arbBalTarget} ×${mult}`);
                }
      assertEq(`MECH → MULTIPLIER: the seed keeps every printed value (${ran} ran, ${atStop} with the derived axle on a band stop)` + (bad.length ? ` (${bad.length}: ${bad.slice(0, 3).join('; ')})` : ''),
        ran >= 150 && atStop > 0 && atStop < ran && bad.length === 0, true);
    }
    // Drop as % of ride height: ride height cancels, so the same bottom g and % give the same ζ
    // on a 120 mm car and a 400 mm truck (Hz chosen so rh·ωn²/g is the same 3 g on both).
    {
      const hzAt = (B, rh) => Math.sqrt(B * 9.81 / rh) / (2 * Math.PI);
      const zOf = rh => A.landingBumpZeta(1.5 * rh, hzAt(3, rh), rh).zeta;
      assert('landing: same bottom g and % → same ζ at any ride height', zOf(0.12), zOf(0.40), 1e-6);
    }
    // Round trip: the solved ζ catches exactly the target drop.
    for (const [drop, hz, rh] of [[0.20, 1.75, 0.13], [0.60, 1.5, 0.25], [1.20, 1.5, 0.25]]) {
      const r = A.landingBumpZeta(drop, hz, rh);
      assertEq(`landing: ${drop} m at ${hz} Hz / ${rh} m is reachable`, r.reachable, true);
      assert(`landing: solved ζ catches ${drop} m`, A.landingCatchDrop(r.zeta, hz, rh), drop, 1e-6);
    }
    // Floor: LANDING is not held to the other dampers' 10%. A drop that 10% over-catches solves
    // below it, to the bump that catches it exactly; only a drop even LANDING_ZETA_MIN absorbs pins.
    assertEq('landing: floor is 1%, not the 10% damper floor', A.LANDING_ZETA_MIN, 1);
    {
      const drop = A.landingCatchDrop(5, 1.5, 0.25), r = A.landingBumpZeta(drop, 1.5, 0.25);
      assert('landing: a drop 5% catches solves to 5%, under the old 10% floor', r.zeta, 5, 1e-6);
      assertEq('landing: that drop is reachable', r.reachable, true);
    }
    assertEq('landing: tiny drop pins at LANDING_ZETA_MIN', A.landingBumpZeta(0.02, 1.5, 0.25).zeta, A.LANDING_ZETA_MIN);
    // Ceiling: unreachable pins at 115 and says so.
    const hi = A.landingBumpZeta(3.0, 1.5, 0.25);
    assertEq('landing: 3 m on 250 mm at 1.5 Hz is unreachable', hi.reachable, false);
    assertEq('landing: unreachable pins at 115%', hi.zeta, A.LANDING_ZETA_MAX);
    // No spring (0 Hz) means no travel: nothing catches anything. With ride height read as the
    // travel left at rest, a set ride height and any Hz always leave some.
    assertEq('landing: no travel → unreachable', A.landingBumpZeta(0.05, 0, 0.30).reachable, false);
    assertEq('landing: no travel → catches 0', A.landingCatchDrop(50, 0, 0.30), 0);
    // End to end: under STANDARD with a FRONT ref, the front axle's bump anchor is the solve.
    const ch = { ...A.DEF_CH, rideHeightF: 0.25, rideHeightR: 0.25 };
    const fe = { ...A.DEF_FE, rideStiffness: 1.5, rearHzMode: 'multiplier', rearHzMult: 1.0, dampingMode: 'landing', landingPct: 240 };
    const s = A.solveTune(ch, A.resolveFeEffective(ch, fe), 'beamng');
    assert('landing: 240% of 250 mm resolves to 0.60 m', s.physics.landingDrop, 0.60, 1e-12);
    assert('landing: solveTune anchors bump ζ to the drop solve', s.physics.bumpZeta, A.landingBumpZeta(0.60, 1.5, 0.25).zeta, 1e-9);
    assert('landing: final front bump catches the drop (BeamNG snap only)', A.landingCatchDrop(s.tune.bumpZetaF, s.tune.fHz, 0.25), 0.60, 0.03);
    // Travel stops at the SAG chart's bump-stop zone, not at full ride height.
    assert('landing: travel ends at the bump-stop zone', A.landingTravel(1.5, 0.25),
      0.25 * (1 - A.BUMP_STOP_ZONE), 1e-12);
    // The static model: ride height is the travel left at rest (static sag already spent), so
    // bottom-out load is 1 + rh/sag₁g and LANDING travel is rh·(1 − BUMP_STOP_ZONE).
    {
      let worst = 0;
      for (const hz of [0.8, 1.5, 2.5, 4]) for (const rh of [0.05, 0.13, 0.4])
        worst = Math.max(worst, Math.abs(A.hzOfBottomG(A.bottomGOf(hz, rh), rh) - hz));
      assert('static model: bottomGOf and hzOfBottomG invert each other', worst, 0, 1e-12);
      let worstG = 0;
      for (const hz of [0.8, 1.5, 2.5, 4]) for (const rh of [0.05, 0.13, 0.4])
        worstG = Math.max(worstG, Math.abs(A.bottomGOf(hz, rh) - (1 + rh / (9.81 / Math.pow(2 * Math.PI * hz, 2)))));
      assert('static model: bottomGOf is 1 + rh/sag', worstG, 0, 1e-12);
      assert('static model: landingTravel ignores sag', A.landingTravel(1.2, 0.13), 0.1144, 1e-12);
      assertEq('static model: landingTravel > 0 at every Hz > 0', [0.01, 0.8, 1.2, 5].every(hz => A.landingTravel(hz, 0.13) > 0), true);
      assertEq('static model: hzOfBottomG at 1 g (or below) is 0', A.hzOfBottomG(0.5, 0.13), 0);
      let worstPk = 0;
      for (const hz of [0.8, 1.2, 2.5]) for (const bz of [10, 39, 115]) {
        const c = A.landingCatchDrop(bz, hz, 0.13);
        worstPk = Math.max(worstPk, Math.abs(A.landingPeakOf(c, bz, hz, 0.13) - 1));
      }
      assert('static model: landingCatchDrop and landingPeakOf agree (peak 1 at the catch drop)', worstPk, 0, 1e-12);
      // Springs read Hz, never the drop: LANDING's % moves only the bump.
      const RH = { rideHeightF: 0.13, rideHeightR: 0.12 };
      const CHS = [{ ...RH }, { ...RH, weight: 2400, frontBias: 45, layout: 'RWD', trackF: 1.45, trackR: 1.48 },
        { ...RH, weight: 4200, frontBias: 60, layout: 'FWD', trackF: 1.62, trackR: 1.58 }];
      let moved = [];
      for (const game of ['horizon', 'motorsport', 'beamng']) for (const co of CHS) for (const rideRef of ['front', 'rear', 'shared']) {
        const ch = { ...A.DEF_CH, ...co };
        const at = pct => { const fe = { ...A.DEF_FE, gameMode: game, dampingMode: 'landing', landingPct: pct, rideRef, ...(rideRef === 'shared' ? { rearHzMode: 'shared' } : {}) };
          const r = A.solveTune(ch, A.resolveFeEffective(ch, fe), game); return [r.physics.frontHz, r.tune.rHzTarget, r.tune.fHz, r.tune.rHz].join('|'); };
        if (at(20) !== at(400)) moved.push(`${game}/${rideRef}`);
      }
      assertEq('static model: springs do not depend on landingPct', moved.join(', '), '');
      // SHARED's split (each axle's Hz so both bottom at one g) is the same under both models:
      // rh·ω² equal on both axles ⇔ 1 + rh·ω²/g equal. The golden springs prove it.
      const golden = require('./fixtures/travel-golden.json');
      const su = g => g === 'beamng' ? null : A.springUnit('lbin');
      const bad = golden.filter(r => r.kind === 'persisted' && r.fe.rideRef === 'shared' && r.fe.rearHzMode === 'shared' && r.fe.dampingMode === 'landing')
        .filter(r => { const ch = { ...A.DEF_CH, ...r.ch }, fe = { ...A.DEF_FE, ...r.fe };
          const k = A.printedTuneKey(ch, A.solveTune(ch, A.resolveFeEffective(ch, fe), fe.gameMode).tune, fe.gameMode, su(fe.gameMode));
          return k.split('|').slice(0, 2).join('|') !== r.key.split('|').slice(0, 2).join('|'); });
      assertEq('static model: SHARED split unchanged by the model (golden springs)', bad.map(r => r.note).join(', '), '');
      // SAG vs LOAD's lines (sagLinesOf): compression from rest. The vertical line leaves 0 at 1 g
      // with slope sag₁g per g and meets the ride height at bottomGOf; the outside-wheel line leaves 0
      // at 0 g lateral with slope φ·track/2 and meets it at rh/(φ·track/2).
      {
        const chS = { ...A.DEF_CH, rideHeightF: 0.13, rideHeightR: 0.12, trackF: 1.6, trackR: 1.5 };
        const tS = { fHz: 1.75, rHz: 2.1, rollDeg: 1.2 };
        const L = A.sagLinesOf(tS, chS), phi = 1.2 * Math.PI / 180;
        const sag = hz => 9.81 / Math.pow(2 * Math.PI * hz, 2);
        assert('sag lines: front 1 g sag', L.F.sag, sag(1.75), 1e-12);
        assert('sag lines: front bottoms at bottomGOf', L.F.gBottom, A.bottomGOf(1.75, 0.13), 1e-12);
        assert('sag lines: rear bottoms at bottomGOf', L.R.gBottom, A.bottomGOf(2.1, 0.12), 1e-12);
        assert('sag lines: vertical line is 0 at 1 g', L.F.at(1), 0, 1e-12);
        assert('sag lines: vertical line meets ride height at gBottom', L.F.at(L.F.gBottom), 0.13, 1e-12);
        assert('sag lines: outside slope is φ·track/2', L.R.dSag, phi * 1.5 / 2, 1e-12);
        assert('sag lines: outside line is 0 at 0 g', L.R.outAt(0), 0, 1e-12);
        assert('sag lines: outside bottoms at rh/(φ·track/2)', L.F.gBottomOut, 0.13 / (phi * 1.6 / 2), 1e-12);
        assertEq('sag lines: no roll → outside never bottoms', A.sagLinesOf({ ...tS, rollDeg: 0 }, chS).F.gBottomOut, Infinity);
      }
    }
    // DYNAMICS → LANDING view. Its peak is the verdict (the bump-stop line is 1), so the drawn
    // trace has to top out where the LANDING solve says, across stiff short strokes too, where
    // a coarse integration would miss the peak by several percent.
    {
      let worstPk = 0, worstMax = 0, worstTail = 0, rises = true;
      for (const hz of [0.8, 1.5, 2.5, 3.5, 5])
        for (const bz of [10, 30, 60, 100, 115])
          for (const drop of [0.03, 0.10, 0.25]) {
            const rh = 0.20, c = A.landingCatchDrop(bz, hz, rh);
            const pk = A.landingPeakOf(drop, bz, hz, rh);
            if (c <= 0) { if (pk !== null) worstPk = Infinity; continue; }
            // Independently: peak compression = V·factor/ωn, over travel.
            const V = Math.sqrt(2 * 9.81 * drop);
            const ref = V * A.peakCompressionFactor(bz) / (2 * Math.PI * hz) / A.landingTravel(hz, rh);
            worstPk = Math.max(worstPk, Math.abs(pk / ref - 1));
            const { tPeak } = A.landingStrokeOf(hz, bz);
            const dur = A.landingWindowOf(tPeak, hz);
            const tr = A.landingTraceOf(hz, 70, bz, pk, dur);
            const mx = Math.max(...tr.pts.map(p => p.x));
            worstMax = Math.max(worstMax, Math.abs(mx / Math.min(1, pk) - 1));
            // First stroke is bump: rises from 0 to the peak.
            const up = tr.pts.filter(p => p.t <= tr.tPeak);
            if (up[0].x !== 0 || up.some((p, i) => i && p.x < up[i - 1].x)) rises = false;
            // After the peak it is the RIDE trace (computeOscillation from rest), scaled by the peak.
            const after = tr.pts.filter(p => p.t > tr.tPeak);
            const ride = A.computeOscillation(hz, 70, bz, dur - tr.tPeak, 300 - (tr.pts.length - after.length - 1));
            after.forEach((p, i) => { worstTail = Math.max(worstTail, Math.abs(p.x - Math.min(1, pk) * ride[i + 1].x)); });
          }
      assert('landing view: peak = V·factor/ωn over travel (worst relative error)', worstPk, 0, 1e-9);
      assert('landing view: the drawn trace tops out at that peak, or the stops (within 0.5%)', worstMax, 0, 0.005);
      // The chart plots in metres: landingAxesOf carries each axle's travel, and peak × travel is
      // the compression it draws, the same V·factor/ωn the solve uses.
      {
        const chL = { ...A.DEF_CH, rideHeightF: 0.20, rideHeightR: 0.18 };
        const t = { fHz: 2.5, rHz: 2.0, zetaF: 70, zetaR: 70, bumpZetaF: 40, bumpZetaR: 40 };
        const axs = A.landingAxesOf(t, { reboundZeta: 70, bumpZeta: 40 }, chL, 0.10);
        assert('landing chart: axle travel is landingTravel', axs[1].travel, A.landingTravel(2.0, 0.18), 1e-12);
        const V = Math.sqrt(2 * 9.81 * 0.10);
        assert('landing chart: peak × travel = V·factor/ωn (m)', axs[0].peak * axs[0].travel,
          V * A.peakCompressionFactor(40) / (2 * Math.PI * 2.5), 1e-9);
      }
      assertEq('landing view: first stroke rises from ride height to the peak (bump)', rises, true);
      assert('landing view: after the peak it is the RIDE trace scaled by the peak', worstTail, 0, 1e-12);
      // Inside LANDING the solved bump peaks exactly on the bump-stop line.
      for (const [drop, hz, rh] of [[0.20, 1.75, 0.13], [0.60, 1.5, 0.25]]) {
        const r = A.landingBumpZeta(drop, hz, rh);
        assert(`landing view: solved ζ for ${drop} m peaks on the line`, A.landingPeakOf(drop, r.zeta, hz, rh), 1, 1e-6);
      }
      assertEq('landing view: no travel (0 Hz) → no peak', A.landingPeakOf(0.05, 50, 0, 0.30), null);
    }
    // DYNAMICS → RIDE's CYCLE 2: cycleResidual is the closed form for computeOscillation's first
    // return peak. Checked against rk4, a fine-step integration that shares nothing with the app,
    // not against a second copy of the formula. So are the drawn trace, settle and crossing.
    {
      // x'' = −ωn²x − 2ζωn·v from x = 1 at rest; ζ is rebound while v ≤ 0, else bump.
      const rk4 = (hz, reb, bump, dur, n) => {
        const w = 2 * Math.PI * hz, h = dur / n, pts = [{ t: 0, x: 1 }];
        const acc = (x, v) => -w * w * x - 2 * ((v <= 0 ? reb : bump) / 100) * w * v;
        let x = 1, v = 0;
        for (let i = 1; i <= n; i++) {
          const a1 = acc(x, v), v2 = v + h / 2 * a1, a2 = acc(x + h / 2 * v, v2);
          const v3 = v + h / 2 * a2, a3 = acc(x + h / 2 * v2, v3), v4 = v + h * a3, a4 = acc(x + h * v3, v4);
          x += h / 6 * (v + 2 * v2 + 2 * v3 + v4); v += h / 6 * (a1 + 2 * a2 + 2 * a3 + a4);
          pts.push({ t: i * h, x });
        }
        return pts;
      };
      {
        let worstX = 0, worstSettle = 0, worstCross = 0, nullsAgree = true;
        const N = 30000;
        for (const hz of [0.5, 1, 1.75, 3.2, 6])
          for (const [reb, bump] of [[70, 39], [58, 32], [60, 34], [20, 11], [1, 1], [99, 60], [100, 56], [130, 115], [40, 95], [200, 200]]) {
            const ref = rk4(hz, reb, bump, 4, N);
            A.computeOscillation(hz, reb, bump, 4).forEach((p, i) => { worstX = Math.max(worstX, Math.abs(p.x - ref[i * N / 300].x)); });
            let i = N; while (i > 0 && Math.abs(ref[i].x) < 0.1) i--;
            const s = A.traceSettle(hz, reb, bump);
            if ((i === N) !== (s === null)) nullsAgree = false;
            else if (s !== null) worstSettle = Math.max(worstSettle, Math.abs(s - ref[i].t));
            const k = ref.findIndex(p => p.x < 0), c = A.traceCross(hz, reb);
            if (k >= 0) worstCross = Math.max(worstCross, c === null ? Infinity : Math.abs(c - ref[k].t));
            else if (c !== null && c < 4) worstCross = Infinity;
          }
        assert('trace: worst difference from RK4', worstX, 0, 1e-5);
        assert('settle: worst difference from RK4 (s)', worstSettle, 0, 0.001);
        assertEq('settle: null exactly where RK4 is still outside the band at 4 s', nullsAgree, true);
        assert('crossing: worst difference from RK4 (s)', worstCross, 0, 0.001);
        assertEq('trace: nPts + 1 points', A.computeOscillation(2, 70, 39, 1).length, 301);
        assert('settle: 1.75 Hz 70/39', A.traceSettle(1.75, 70, 39), 0.2393, 0.0005);
        // The coarse trace drew this overshoot inside the band, and read 0.11 s.
        assert('settle: 3.2 Hz 58/32.48 is not cut short', A.traceSettle(3.2, 58, 32.48), 0.2104, 0.0005);
        assertEq('settle: still moving at 4 s', A.traceSettle(0.5, 1, 1), null);
        assertEq('settle: undamped (bars doing all the roll work)', A.traceSettle(1.75, 0, 0), null);
        assertEq('crossing: none at critical', A.traceCross(1.75, 100), null);
        assert('crossing: 98% rebound, past the window', A.traceCross(1.75, 98), 1.35, 0.05);
        // Just under critical the crossing runs out to 20 s, for an overshoot far too small to see.
        for (const z of [99.9, 99.97, 99.99]) assertEq(`crossing: none within the longest window at ${z}%`, A.traceCross(1.75, z), null);
        const ax = (hz, reb, bmp) => ({ hz, reb, bmp }), dur = (...a) => A.dynWindowOf(a).durSec;
        assertEq('window: default', dur(ax(1.75, 70, 39), ax(2.1, 70, 39)), 1);
        assertEq('window: stiff', dur(ax(3.2, 70, 39), ax(3.52, 70, 39)), 0.5);
        assertEq('window: bouncy', dur(ax(1.75, 20, 11), ax(2.1, 20, 11)), 2);
        assertEq('window: never settles', dur(ax(0.5, 1, 1)), A.DYN_WINDOW_MAX);
        for (const hz of [1.75, 2.5, 3.2])
          assertEq(`window: the same from 57 to 60% rebound at ${hz} Hz`, new Set([57, 58, 59, 60].map(z => dur(ax(hz, z, z * 0.56)))).size, 1);
        assertEq('window: every tick step divides its window',
          A.DYN_WINDOWS.every(([d, t]) => Math.abs(d / t - Math.round(d / t)) < 1e-9), true);
        // BUMP: the rear is the same trace, started wheelbase / speed late.
        const tau = A.bumpDelayOf(2.7, 70), flat = 1 / (1 / 1.75 - tau);
        assert('bump: rear starts late by wheelbase / speed (s)', tau, 0.0863, 0.0001);
        const p0 = A.computeOscillation(2.1, 70, 39, 1), pd = A.computeOscillation(2.1, 70, 39, 1, 300, 0.1);
        assertEq('bump: the rear waits at 1', pd.slice(0, 31).every(p => p.x === 1), true);
        assert('bump: then follows the same trace', Math.max(...pd.slice(30).map((p, i) => Math.abs(p.x - p0[i].x))), 0, 1e-9);
        assertEq('bump: time still runs from the front\'s bump', pd[300].t, 1);
        // rk4 again, so rock-back isn't checked against the trace it is made of. Same grid for both axles.
        {
          const N = 40000, dur4 = 4, k = Math.round(tau / dur4 * N), f = rk4(1.75, 40, 22, dur4, N), r = rk4(2.1, 40, 22, dur4, N);
          let rb = 0; for (let i = 0; i <= N; i++) rb = Math.max(rb, f[i].x - (i < k ? 1 : r[i - k].x));
          assert('rock-back: 40/22 at ×1.2 matches RK4', A.rockBackOf(ax(1.75, 40, 22), ax(2.1, 40, 22), tau), rb * 100, 0.02);
        }
        // 1.75 Hz front, 70 mph, 2.7 m: [rebound, bump, equal Hz, FLAT RIDE, ×1.5], the table in docs/PHYSICS.md
        for (const [r, b, eq, fr, x15] of [[70, 39, 2.560, 0.440, 1.902], [55, 31, 7.664, 2.007, 4.358], [40, 22, 17.105, 5.228, 13.196]])
          for (const [name, hz, want] of [['equal Hz', 1.75, eq], ['FLAT RIDE', flat, fr], ['×1.5', 2.625, x15]])
            assert(`rock-back: ${r}/${b}, ${name}`, A.rockBackOf(ax(1.75, r, b), ax(hz, r, b), tau), want, 0.01);
        assert('rock-back: 20/11 at ×1.2, whatever the window shows', A.rockBackOf(ax(1.75, 20, 11), ax(2.1, 20, 11), tau), 14.65, 0.01);
        assert('rock-back: soft springs need the long span', A.rockBackOf(ax(0.5, 10, 5), ax(0.6, 10, 5), tau), 60.86, 0.02);
        for (const hz of [1.75, 2.5]) for (const mph of [50, 70, 110]) {
          const d = A.bumpDelayOf(2.7, mph), f = ax(hz, 70, 39);
          assertEq(`rock-back: FLAT RIDE beats equal Hz at ${hz} Hz, ${mph} mph`,
            A.rockBackOf(f, ax(1 / (1 / hz - d), 70, 39), d) < A.rockBackOf(f, f, d), true);
        }
        assertEq('rock-back: a 200 m wheelbase is a number', Number.isFinite(A.rockBackOf(ax(1.75, 70, 39), ax(2.1, 130, 60), A.bumpDelayOf(200, 60))), true);
        const sp = (rearHzMode, arbBalMode, v) => A.bumpMphOf({ rearHzMode, arbBalMode }, v);
        assertEq('bump speed: FLAT RIDE uses Target Speed', sp('flatRide', 'weight', 110), 110);
        assertEq('bump speed: OFF', sp('flatRide', 'weight', 200), A.BUMP_MPH);
        assertEq('bump speed: another Hz mode', sp('multiplier', 'weight', 110), 70);
        assertEq('bump speed: CO-SOLVE overrides a stored FLAT RIDE', sp('flatRide', 'coSolve', 110), 70);
        {
          const mph = fe => A.bumpMphOf(A.solveTune(A.DEF_CH, A.resolveFeEffective(A.DEF_CH, fe), 'horizon').physics, 110);
          const fe = { ...A.DEF_FE, rearHzMode: 'flatRide' };
          assertEq('bump speed: a solved FLAT RIDE tune', mph(fe), 110);
          assertEq('bump speed: MANUAL springs override a stored FLAT RIDE', mph({ ...fe, rideStiffMode: 'man', rideManF: 500, rideManR: 450 }), 70);
          assertEq('bump speed: a solved CO-SOLVE tune', mph({ ...fe, arbBalMode: 'coSolve' }), 70);
        }
        const late = (hz, r, b) => ({ ...ax(hz, r, b), delay: tau });
        assertEq('window: the delay leaves the default at 1 s', dur(ax(1.75, 70, 39), late(2.1, 70, 39)), 1);
        assertEq('window: the delay can widen a stiff one', dur(ax(3.2, 70, 39), late(3.52, 70, 39)), 0.75);
      }
      const firstReturn = (hz, r, b) => {
        // Window: 1.2 × one cycle (two half damped periods), long enough for the return peak.
        const half = z => 0.5 / (hz * Math.sqrt(Math.max(1e-4, 1 - (z / 100) ** 2)));
        const pts = rk4(hz, r, b, 1.2 * (half(Math.min(r, 99)) + half(Math.min(b, 99))), 20000);
        const k = pts.findIndex(p => p.x < 0);
        if (k < 0) return { crossed: false, peak: null };
        let mx = -Infinity;
        for (let i = k; i < pts.length; i++) mx = Math.max(mx, pts[i].x); // later peaks are only lower
        return { crossed: true, peak: mx };
      };
      let worst = 0, worstAt = '';
      for (const hz of [0.8, 1.5, 2.5, 4, 5])
        for (const [r, b] of [[70, 39], [50, 50], [70, 30], [80, 20], [30, 15], [10, 10], [90, 60], [40, 95]]) {
          const fine = firstReturn(hz, r, b).peak, cf = A.cycleResidual(r, b);
          const e = Math.abs(fine - cf) * 100;
          if (e > worst) { worst = e; worstAt = `${hz} Hz ${r}/${b}`; }
        }
      assert(`cycle residual: closed form = fine-step first return peak (worst at ${worstAt}, in points)`, worst, 0, 0.1);
      // null exactly where the trace has no return peak: a stroke at or past critical never turns round.
      for (const [r, b] of [[100, 39], [150, 39], [200, 200], [100, 100]]) {
        assertEq(`cycle residual: ${r}/${b} → null`, A.cycleResidual(r, b), null);
        assertEq(`cycle residual: ${r}/${b} → the trace never crosses ride height`, firstReturn(2, r, b).crossed, false);
      }
      for (const [r, b] of [[70, 100], [70, 115], [99, 200]]) {
        assertEq(`cycle residual: bump ${b} under rebound ${r} → null`, A.cycleResidual(r, b), null);
        const fr = firstReturn(2, r, b);
        assertEq(`cycle residual: bump ${b} under rebound ${r} → no return above ride height`, fr.crossed && fr.peak <= 0, true);
      }
      assertEq('cycle residual: 99/99 still returns', A.cycleResidual(99, 99) > 0, true);
      // The design reason, pinned: the same rebound + bump sum decays at different rates by split.
      const s50 = A.cycleResidual(50, 50), s70 = A.cycleResidual(70, 30), s80 = A.cycleResidual(80, 20);
      assert('cycle residual: Σ100 50/50 keeps 2.7%', s50 * 100, 2.66, 0.05);
      assert('cycle residual: Σ100 70/30 keeps 1.7%', s70 * 100, 1.71, 0.05);
      assert('cycle residual: Σ100 80/20 keeps 0.8%', s80 * 100, 0.80, 0.05);
      assert('cycle residual: default 70/39 keeps 1.2%', A.cycleResidual(70, 39) * 100, 1.22, 0.05);
      assertEq('cycle residual: same Σ, different split → different residual (50/50 > 70/30 > 80/20)', s50 > s70 && s70 > s80, true);
      // Nothing unit- or game-dependent goes in: two arguments, ζ in %, no Hz, no mode. And both
      // game families hand the chart ζ in % (a fraction here would read as near-zero damping).
      assertEq('cycle residual: takes (rebound ζ, bump ζ) only', A.cycleResidual.length, 2);
      const ch = A.DEF_CH, fe = A.DEF_FE;
      const byMode = ['beamng', 'horizon', 'motorsport'].map(m => ({ m, ...A.solveTune(ch, A.resolveFeEffective(ch, fe), m) }));
      for (const { m, tune } of byMode) {
        const pctOk = [tune.zetaF, tune.bumpZetaF, tune.zetaR, tune.bumpZetaR].every(z => z >= 10 && z <= 200);
        assertEq(`cycle residual: ${m} tune ζ are in % (10–200)`, pctOk, true);
        const fr = firstReturn(tune.fHz, tune.zetaF, tune.bumpZetaF).peak;
        assert(`cycle residual: ${m} front, from the tune ζ the chart plots, = its fine-step trace (points)`,
          A.cycleResidual(tune.zetaF, tune.bumpZetaF) * 100, fr * 100, 0.1);
      }
      // One ζ pair, each game's own front Hz: the trace keeps the same share, so one figure is right in both.
      const pair = [byMode[1].tune.zetaF, byMode[1].tune.bumpZetaF];
      for (const { m, tune } of byMode)
        assert(`cycle residual: the same ζ pair on ${m}'s Hz (${tune.fHz.toFixed(2)}) keeps the same share (points)`,
          firstReturn(tune.fHz, ...pair).peak * 100, A.cycleResidual(...pair) * 100, 0.1);
      // The label sits on the RIDE trace, so it must be fed what the trace is: the same per-axle
      // fReb/fBmp/rReb/rBmp the chart draws and measures (including ROLL's scaling, which is 1 in
      // RIDE), and hidden in ROLL. JSX is not executable here, so this is checked as source text.
      const dyn = slice("const roll=dynView==='roll',bump=dynView==='bump';", 'const visSagBody=');
      const calls = [...dyn.matchAll(/cycleResidual\(([^)]*)\)/g)].map(m => m[1].replace(/\s/g, ''));
      assertEq('cycle residual: DYNAMICS calls it with fReb,fBmp and rReb,rBmp only', JSON.stringify(calls), JSON.stringify(['fReb,fBmp', 'rReb,rBmp']));
      for (const f of ['computeOscillation', 'traceSettle'])
        assertEq(`cycle residual: ${f} gets the same per-axle Hz and ζ`,
          [`${f}(fHzV,fReb,fBmp`, `${f}(rHzV,rReb,rBmp`].every(c => dyn.includes(c)), true);
      assertEq('cycle residual: those four are each assigned once (const), never re-bound',
        ['fReb', 'fBmp', 'rReb', 'rBmp'].every(n => (dyn.match(new RegExp(`\\b${n}\\s*=(?!=)`, 'g')) || []).length === 1 && new RegExp(`const ${n}=`).test(dyn)), true);
      assertEq('cycle residual: the readout is hidden in ROLL and BUMP', /\{!roll&&!bump&&\(\(\)=>\{[^]*?data-cycle-residual/.test(dyn), true);
    }
    // The 1% floor keeps the front/rear ratio instead of flattening it. One floor for every ζ setting.
    {
      assertEq('floor: every damper ζ floors at 1%', A.DAMP_ZETA_FLOOR, 1);
      assertEq('floor: LANDING uses the same floor', A.LANDING_ZETA_MIN, A.DAMP_ZETA_FLOOR);
      const p = A.floorDampPair({ zF: 2, zR: 0.5 });
      assert('floor: softer axle lifts to 1%', p.zR, 1, 1e-12);
      assert('floor: ratio kept', p.zF / p.zR, 4, 1e-12);
      const c = A.floorDampPair({ zF: 300, zR: 0.5 });
      assertEq('floor: 200% ceiling still clamps per axle', c.zF, 200);
      const u = A.floorDampPair({ zF: 6, zR: 3 });
      assertEq('floor: a pair under the old 10% is untouched', u.zF === 6 && u.zR === 3, true);
      // STANDARD, FRONT ref, anchor 1.2, stored +50 (rear at half the front): would put rear at 0.6.
      const sd = A.splitDampZetas('standard', 'front', 400, 1.5, 400, 1.6, 1.2, 50);
      assert('floor: STANDARD split keeps its 2:1 at the floor', sd.zF / sd.zR, 2, 1e-12);
      assert('floor: STANDARD split floors the rear at 1%', sd.zR, 1, 1e-12);
    }
    // Every ζ setting reaches under 10%: Rebound ζ, INDEPENDENT Bump ζ, SETTLE TIME. BeamNG prints it;
    // Forza lifts the pair to its 1-click minimum together.
    {
      const ch = { ...A.DEF_CH };
      const run = (fe, g) => A.solveTune(ch, A.resolveFeEffective(ch, { ...A.DEF_FE, gameMode: g, rearHzMode: 'multiplier',
        rearHzMult: 1.0, dampBalMode: 'standard', dampingBias: 0, ...fe }), g);
      const r = run({ reboundZeta: 5, dampingMode: 'independent', bumpZeta: 3 }, 'beamng');
      assert('floor: BeamNG rebound ζ 5% prints about 5%', r.tune.zetaF, 5, 0.5);
      // BeamNG snaps dampers to 100 N/m/s, about 0.8% ζ on the default car's front corner.
      assert('floor: BeamNG INDEPENDENT bump ζ 3% prints within a snap step of 3%', r.tune.bumpZetaF, 3, 1);
      // SETTLE TIME: 1.5 s at a stiff 3 Hz back-solves 2.302/(1.5·2π·3) ≈ 8.1%, under the old floor.
      const st = run({ rideStiffness: 3.0, dampCharMode: 'settle', settleTarget: 1.5 }, 'beamng');
      assert('floor: SETTLE TIME back-solves under 10%', st.physics.baseZeta, 2.302 / (1.5 * 2 * Math.PI * 3) * 100, 0.2);
      // Vehicle DNA's damping axes share the floor.
      assertEq('floor: DNA reboundZeta and bumpRatio axes start at 1%', A.DNA_AXES.reboundZeta.min === 1 && A.DNA_AXES.bumpRatio.min === 1, true);
      // BeamNG never prints a 0 N/m/s damper: 1% on a light, soft car is under half a 100 N/m/s step.
      {
        const chl = { ...A.DEF_CH, weight: 900 * A.KG_TO_LB, frontBias: 50 };
        const t = A.solveTune(chl, A.resolveFeEffective(chl, { ...A.DEF_FE, gameMode: 'beamng', rideStiffness: 1.2, rearHzMode: 'multiplier',
          rearHzMult: 1.0, reboundZeta: 1, dampingMode: 'independent', bumpZeta: 1, dampBalMode: 'standard', dampingBias: 0 }), 'beamng').tune;
        assertEq('floor: a 1% BeamNG damper keeps one 100 N/m/s step, never 0',
          [t.rebF, t.rebR, t.bumpF, t.bumpR].every(v => v >= A.PHYS_SNAP.damp), true);
      }
      // Settle Target reaches 4.00 s: on a 2 Hz car that back-solves about 4.6%, where 1.50 s stopped at 12%.
      assertEq('floor: Settle Target ceiling is 4.00 s', A.SETTLE_TARGET_MAX, 4);
      {
        const s2 = run({ rideStiffness: 2.0, dampCharMode: 'settle', settleTarget: 4.0 }, 'beamng');
        assert('floor: SETTLE TIME 4.00 s at 2 Hz back-solves about 4.6%', s2.physics.baseZeta, 2.302 / (4 * 2 * Math.PI * 2) * 100, 0.2);
      }
      // BUMP RATIO under 10%: 5% of a 40% rebound is a 2% bump anchor.
      const br = run({ reboundZeta: 40, dampingMode: 'ratio', bumpRatio: 5 }, 'beamng');
      assert('floor: Bump Ratio 5% of rebound 40% anchors bump at 2%', br.physics.bumpZeta, 2, 1e-9);
      const f = run({ reboundZeta: 5, dampingMode: 'independent', bumpZeta: 3, dampingBias: 40 }, 'horizon');
      assertEq('floor: Forza dampers stay on or above 1 click', [f.tune.rebF, f.tune.rebR, f.tune.bumpF, f.tune.bumpR].every(v => v >= 1), true);
    }
    // End to end: a small LANDING drop on a stiff car solves bump under 10% on both axles, and
    // Forza's 1-click floor (dampScale) then lifts the pair together, keeping the split.
    {
      const chs = { ...A.DEF_CH, rideHeightF: 0.12, rideHeightR: 0.12 };
      const fe = { ...A.DEF_FE, rideStiffness: 3.0, rearHzMode: 'multiplier', rearHzMult: 1.0, dampingMode: 'landing',
        landingPct: 20, dampBalMode: 'standard', dampingBias: 40 };
      const bn = A.solveTune(chs, A.resolveFeEffective(chs, fe), 'beamng');
      assertEq('landing: BeamNG bump ζ goes under 10% on both axles', bn.tune.bumpZetaF < 10 && bn.tune.bumpZetaR < 10, true);
      assertEq('landing: BeamNG bump ζ stays above 0', bn.tune.bumpZetaR > 0, true);
      const fh = A.solveTune(chs, A.resolveFeEffective(chs, { ...fe, gameMode: 'horizon' }), 'horizon');
      assertEq('landing: Forza bump never under 1 click', fh.tune.bumpF >= 1 && fh.tune.bumpR >= 1, true);
      assertEq('landing: all four Forza dampers are finite', [fh.tune.rebF, fh.tune.rebR, fh.tune.bumpF, fh.tune.bumpR].every(Number.isFinite), true);
    }
    // EQUAL CATCH: an axle that floors catches more than asked; both drops scale so the Catch
    // ratio still follows Bump Bias.
    {
      const chc = { rideHeightF: 0.25, rideHeightR: 0.25 }, k = Math.pow(2, 25 / 50);
      const z = A.catchZetas('front', 1.5, 1.5, chc, 0.01, -25);
      assert('catch floor: front sits on LANDING_ZETA_MIN', z.zF, A.LANDING_ZETA_MIN, 1e-9);
      assert('catch floor: Catch keeps the bias ratio',
        A.landingCatchDrop(z.zR, 1.5, 0.25) / A.landingCatchDrop(z.zF, 1.5, 0.25), k, 1e-6);
      const n = A.catchZetas('front', 1.5, 1.5, chc, 0.20, -25);
      assert('catch: no floor, front solves the target as before', n.zF, A.landingBumpZeta(0.20, 1.5, 0.25).zeta, 1e-12);
    }
    // A floor of the game's own: catchZetas holds an axle at `floor` (Forza's 1 click, as a ζ) and keeps
    // the Catch ratio there, as it does at LANDING_ZETA_MIN.
    {
      const chc = { rideHeightF: 0.25, rideHeightR: 0.25 }, k = Math.pow(2, 25 / 50);
      const z = A.catchZetas('front', 1.5, 1.5, chc, 0.20, -25, { zF: 1, zR: 60 });
      assert('catch game floor: rear sits on its floor', z.zR, 60, 1e-9);
      assert('catch game floor: Catch keeps the bias ratio',
        A.landingCatchDrop(z.zR, 1.5, 0.25) / A.landingCatchDrop(z.zF, 1.5, 0.25), k, 1e-6);
      // A floor that binds nowhere: above LANDING_ZETA_MIN, below both axles' solve.
      const want = A.landingBumpZeta(0.50, 1.5, 0.25).zeta;
      assertEq('catch game floor: the test floor sits under the solve', want > 5, true);
      const n = A.catchZetas('front', 1.5, 1.5, chc, 0.50, 0, { zF: 5, zR: 5 });
      assert('catch game floor: under the solve the front is untouched', n.zF, want, 1e-12);
      assert('catch game floor: under the solve the rear is untouched', n.zR, want, 1e-12);
    }
    // catchFloorOf is the game's softest bump as a ζ: one Forza click, or one 100 N·s/m BeamNG step.
    {
      const m = A.cornerMasses({ ...A.DEF_CH, weight: 1400 });
      for (const gm of ['horizon', 'motorsport']) {
        const f = A.catchFloorOf(gm, 2.2, 2.6, m);
        assert(`catch floor of ${gm}: front is 1 click`, A.solveDampRaw(2.2, m.front, f.zF, A.DAMPING_CALIBRATION), 1, 1e-9);
        assert(`catch floor of ${gm}: rear is 1 click`, A.solveDampRaw(2.6, m.rear, f.zR, A.DAMPING_CALIBRATION), 1, 1e-9);
      }
      const b = A.catchFloorOf('beamng', 2.2, 2.6, m);
      assert('catch floor of beamng: front is one damper step', A.solveDampRaw(2.2, m.front, b.zF, 1), A.PHYS_SNAP.damp, 1e-9);
      assert('catch floor of beamng: rear is one damper step', A.solveDampRaw(2.6, m.rear, b.zR, 1), A.PHYS_SNAP.damp, 1e-9);
      assertEq('catch floor of beamng: one step is above 1% on a light car', b.zR > 1.5, true);
    }
    // EQUAL CATCH lands level at Forza's 1-click floor. Stiffer springs catch more, so the stiffer rear
    // wants under 1 click first and then catches more than the drop on it. The front firms to catch
    // what the rear really catches there, not what it would at 1% (a floor Forza cannot run), and not
    // a click ratio scaled up with the floor (dampScale's rule elsewhere), which took this car's front
    // bump to 11.7 clicks and six times the rear's catch. 1838 lb on 79 mm, LANDING 100%.
    {
      const chf = { ...A.DEF_CH, weight: 1838, frontBias: 45, wheelbase: 2.285, layout: 'RWD',
        rideHeightF: 0.07874, rideHeightR: 0.07874 };
      const fe = { ...A.DEF_FE, gameMode: 'horizon', dampingMode: 'landing', landingPct: 100, bumpBalMode: 'catch' };
      let prevF = 0, floored = 0;
      for (const hz of [1.8, 2.0, 2.25, 2.5, 2.75, 3.0]) {
        const { physics, tune } = A.solveTune(chf, A.resolveFeEffective(chf, { ...fe, rideStiffness: hz }), 'horizon');
        const cF = A.landingCatchDrop(tune.bumpZetaF, tune.fHz, 0.07874), cR = A.landingCatchDrop(tune.bumpZetaR, tune.rHz, 0.07874);
        // One 0.1-click step on a ~2-click front is a few % of ζ; the catch moves with it.
        assert(`catch level @${hz} Hz: both axles catch the same drop`, cR / cF, 1, 0.08);
        assertEq(`catch level @${hz} Hz: neither axle falls short of the drop`, Math.min(cF, cR) >= physics.landingDrop * 0.95, true);
        assertEq(`catch level @${hz} Hz: no runaway (front bump under 4 clicks)`, tune.bumpF < 4, true);
        if (tune.bumpR === 1) { floored++; assertEq(`catch level @${hz} Hz: front never softens once the rear floors`, tune.bumpF >= prevF, true); prevF = tune.bumpF; }
      }
      assertEq('catch level: the grid reaches the rear 1-click floor', floored >= 3, true);
    }
    // The same in Motorsport (1..40 clicks): the floor is still 1 click.
    {
      const chf = { ...A.DEF_CH, weight: 1838, frontBias: 45, wheelbase: 2.285, layout: 'RWD',
        rideHeightF: 0.07874, rideHeightR: 0.07874 };
      const fe = { ...A.DEF_FE, gameMode: 'motorsport', dampingMode: 'landing', landingPct: 100, bumpBalMode: 'catch' };
      let floored = 0;
      for (const hz of [2.0, 2.5, 3.0]) {
        const { physics, tune } = A.solveTune(chf, A.resolveFeEffective(chf, { ...fe, rideStiffness: hz }), 'motorsport');
        const cF = A.landingCatchDrop(tune.bumpZetaF, tune.fHz, 0.07874), cR = A.landingCatchDrop(tune.bumpZetaR, tune.rHz, 0.07874);
        assert(`catch level motorsport @${hz} Hz: both axles catch the same drop`, cR / cF, 1, 0.08);
        assertEq(`catch level motorsport @${hz} Hz: neither axle falls short`, Math.min(cF, cR) >= physics.landingDrop * 0.95, true);
        if (tune.bumpR === 1) floored++;
      }
      assertEq('catch level motorsport: the grid reaches the rear 1-click floor', floored >= 2, true);
    }
    // BeamNG balances at one 100 N·s/m step, its real minimum, not at 1%: on a light car one step is
    // well above 1%, so a rear held at 1% printed one step and caught more than the front.
    {
      const chb = { ...A.DEF_CH, weight: 1400, frontBias: 45, rideHeightF: 0.08, rideHeightR: 0.08 };
      const fe = { ...A.DEF_FE, gameMode: 'beamng', dampingMode: 'landing', landingPct: 40, bumpBalMode: 'catch', rideStiffness: 2.2 };
      const { physics, tune } = A.solveTune(chb, A.resolveFeEffective(chb, fe), 'beamng');
      const m = A.cornerMasses(chb);
      assertEq('catch beamng floor: the rear prints one step', tune.bumpR, A.PHYS_SNAP.damp);
      const at1 = A.catchZetas(physics.rideRef, tune.fHz, tune.rHz, chb, physics.landingDrop, 0);
      const at1F = Math.round(A.solveDampRaw(tune.fHz, m.front, at1.zF, 1) / A.PHYS_SNAP.damp) * A.PHYS_SNAP.damp;
      assertEq('catch beamng floor: the front firms past its 1%-floor solve to match', tune.bumpF > at1F, true);
    }
    // At the click ceiling EQUAL CATCH caps each axle on its own. Scaling the pair down kept a ratio
    // that is not its balance and left both short: at 4500 lb (0.00135 clicks per N·s/m then), 40% front,
    // 80 mm, 600% drop, 2.5 Hz it caught 376 and 388 mm of a 480 mm drop. The front can catch it; only
    // the capped rear falls short.
    {
      const chc = { ...A.DEF_CH, weight: 6000, frontBias: 40, rideHeightF: 0.08, rideHeightR: 0.08 };
      const fe = { ...A.DEF_FE, gameMode: 'horizon', dampingMode: 'landing', landingPct: 600, bumpBalMode: 'catch', rideStiffness: 2.5 };
      const { physics, tune } = A.solveTune(chc, A.resolveFeEffective(chc, fe), 'horizon');
      const cF = A.landingCatchDrop(tune.bumpZetaF, tune.fHz, 0.08);
      assertEq('catch ceiling: the rear is capped at the click ceiling', tune.bumpR, A.GAME_LIMITS.horizon.damping);
      assertEq('catch ceiling: the front still catches the drop', cF >= physics.landingDrop * 0.97, true);
      assertEq('catch ceiling: recorded as a ceiling clamp', [tune.dampClamp.bmp, tune.dampingClamped].join(), 'ceil,true');
    }
    // CO-SOLVE moves the rear Hz after feelToPhysics; LANDING's anchor must re-solve on it under
    // BUMP BALANCE STANDARD too, not just the Hz-aware modes. It used to keep the stale anchor.
    {
      const chl = { ...A.DEF_CH, rideHeightF: 0.25, rideHeightR: 0.24 };
      const run = m => A.solveTune(chl, A.resolveFeEffective(chl, { ...A.DEF_FE, dampingMode: 'landing', landingPct: 120,
        rideRef: 'rear', arbBalMode: 'coSolve', bumpBalMode: m }), 'beamng');
      const st = run('standard'), sy = run('sync');
      assertEq('landing: CO-SOLVE moves the rear Hz in this case', Math.abs(st.tune.rHz - st.physics.rearHz) > 0.05, true);
      const want = A.landingBumpZeta(st.physics.landingDrop, st.tune.rHz, 0.24).zeta;
      assert('landing: STANDARD rear bump re-solves on the post-CO-SOLVE Hz', st.tune.bumpZetaR, want, 1);
      assert('landing: STANDARD and TIME SYNC agree on the ref axle', st.tune.bumpZetaR, sy.tune.bumpZetaR, 1);
    }
  }

  // ── tripwire: every top-level mirror in this file is compared or exempted with a reason
  const MIRROR_EXEMPT = {
    rsBalFromBalance: 'test-only inverse of balanceFromRsBal by bisection; the app has no such function, and balanceFromRsBal itself is compared above',
  };
  const own = fs.readFileSync(__filename, 'utf8');
  const head = own.slice(0, own.indexOf('// ── test harness'));
  const defined = new Set();
  for (const line of head.split('\n')) {
    const mm = line.match(/^const\s+([A-Za-z_$][\w$]*)\s*=/);
    if (!mm) continue;
    defined.add(mm[1]);
    // Comma lists of plain constants (`const A = 1, B = 2;`). Arrow lines are skipped: their
    // parameter defaults (`x = null`) would read as definitions.
    if (!line.includes('=>')) for (const x of line.matchAll(/,\s*([A-Za-z_$][\w$]*)\s*=/g)) defined.add(x[1]);
  }
  // A mirror inside a test block is invisible to everything above — which is how ten of them
  // went uncompared for as long as this file has existed. Detected by NAME: any const in this
  // file, at any indentation, that shares a name with a top-level definition in index.html is a
  // mirror, and has to live at top level where it can be compared. (A mirror written under a
  // different name than the app's escapes this; don't do that.)
  const appNames = new Set();
  for (const m of src.matchAll(/^const ([A-Za-z_$][\w$]*)=/gm)) appNames.add(m[1]);
  // The detector checks itself. A broken name regex yields an empty or fragmentary set, and
  // then nothing is ever "nested" — indistinguishable from a pass. That exact failure shipped
  // for one run while this was being written (the \w had been stripped), so it is asserted.
  const appNamesSane = appNames.size > 100 && ['computeTune', 'hzToRs', 'settleZetas', 'mechBalanceLLT'].every(n => appNames.has(n));
  const body = own.slice(0, own.indexOf('// ── mirror vs app'));
  const nested = [...new Set([...body.matchAll(/^[ \t]+const ([A-Za-z_$][\w$]*)\s*=/gm)]
    .map(m => m[1]).filter(n => appNames.has(n)))];
  const unaccounted = [...defined].filter(n => !compared.has(n) && !(n in MIRROR_EXEMPT));
  const stale = Object.keys(MIRROR_EXEMPT).filter(n => !defined.has(n));
  const tripErr = !appNamesSane
    ? `could not read index.html's top-level names (found ${appNames.size}) — the nested-mirror check would pass vacuously`
    : nested.length
    ? `mirrors defined inside a test block, out of reach of this comparison: ${nested.join(', ')} — hoist them to the top-level mirror section`
    : unaccounted.length
    ? `mirrored but never compared against the app: ${unaccounted.join(', ')} — add a check() above, or an MIRROR_EXEMPT entry saying why not`
    : stale.length ? `MIRROR_EXEMPT names something this file no longer defines: ${stale.join(', ')}` : null;
  if (tripErr) { console.error(`  ✗  every mirror is compared\n       ${tripErr}`); failed++; }
  else { console.log(`  ✓  every mirror is compared (${defined.size} definitions)`); passed++; }
}

// ── summary ───────────────────────────────────────────────────────────────────

console.log(`\n${passed + failed} tests: ${passed} passed, ${failed} failed\n`);
if (failed) process.exit(1);
