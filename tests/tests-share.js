// SUSP.OS — share parts tests (loading a code in pieces)
// Run with: node tests/tests-share.js
// No dependencies required.
//
// LIKE tests-dna.js AND tests-beamng.js, THIS FILE READS index.html. SHARE_PARTS is a
// promise about CODEC_FIELDS — every field belongs to exactly one part — and a mirrored
// copy of either table would prove nothing the moment one of them changed.
//
// What it guards:
//   1. Coverage and disjointness: every codec field lands on exactly one part, and no part
//      names a key the codec does not carry. Adding a field without giving it a part fails
//      here, which is the whole point.
//   2. Each part merges in isolation: it takes its own keys and leaves every other key alone.
//   3. An empty or missing parts map changes nothing, and merging never mutates the current
//      tune.
//   4. decode(encode(x)) merges identically to x — the part split survives the wire format.
//   5. meta.tier is listed but never applied (applies:false).
//   6. carries (id 85): a part the sender left out under INCLUDE is never offered or applied.
//   7. The `~` checksum: a code cut short or edited is refused; a legacy code still decodes.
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

// Order matters: the DEF_* literals execute at eval time and the enum block reads them.
const M = new Function(
  slice('// ── colour meanings ──', 'const KG_TO_LB=') + '\n' + // C_*, CAT_RAMP: read by the slices below
  slice('const DEF_CH=', 'const BRAKE_BIAS_SCALE=') + '\n' +
  slice('const GAME_MODE_ENC=', 'const CODEC_FIELDS=') + '\n' +
  slice('const KG_TO_LB=', 'const arbRowMeta=') + '\n' +
  slice('const DNA_ARCHETYPES=', 'const Hint=') + '\n' +
  slice('const CODEC_FIELDS=', 'const sanitizeTune=') + '\n' +
  slice('const sanitizeTune=', '\nconst useTwoTap') + '\n' +
  slice('const PHASE_NEUTRAL=', 'const PhaseHeadline=') +
  '\nreturn{DEF_CH,DEF_FE,DEF_DR,DEF_META,CODEC_FIELDS,codecFieldGroup,codecFieldKey,' +
  'SHARE_PARTS,SHARE_PART_IDS,mergeTune,partDiffers,autoCenterOf,migrateCenterOfs,encodeTune,decodeTune,sanitizeTune,' +
  'GAME_LIMITS,arbScaleOf,arbClickRsOf,CARRY_BIT,CARRY_ALL,partCarried,carriedSel,codecSum,crossArbUnits,ARB_MAN_LIN_MAX,' +
  'computeAlignment,alignOut,alignOfsFrom,alignDrOut,ALIGN_KEYS,ALIGN_GAME,ALIGN_OFS_RANGE,' +
  'migrateLegacyAl,alignBeyondReach,alignFieldsOf,alignReachText,alignInGame,migrateToeSign,' +
  'alignBalanceOf,ALIGN_BAL_TOE,ALIGN_BAL_CAMBER,balWord,PHASE_NEUTRAL,PHASE_STRONG,PTS_NEUTRAL,PTS_STRONG,migrateRideHeights,RH_SCHEMA,CODEC_VERSION,repairCh,' +
  'legacyLandingPct,legacyAutoOffset,legacyAutoShare,autoArbShare,rollMomentOf,AUTO_OFFSET_MIN,AUTO_OFFSET_MAX,HZ_MAX,migrateFeTargets,FE_SCHEMA,repairFe,repairDr,repairUiMode,PERSISTED_MODES,tierOpen,storedCh,solveTune,resolveFeEffective,printedTuneKey,springUnit,bottomGStep,rsToHz,feelToPhysics,landingRef,landingBumpZeta};'
)();

let pass = 0, fail = 0;
const t = (name, fn) => {
  try { fn(); pass++; console.log(`  ✓  ${name}`); }
  catch (e) { fail++; console.log(`  ✗  ${name}\n       ${e.message}`); }
};
const section = s => console.log(`\n── ${s} ──`);
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };

const DEFAULTS = { ch: M.DEF_CH, fe: M.DEF_FE, dr: M.DEF_DR };
const mine = () => ({ ch: { ...M.DEF_CH }, fe: { ...M.DEF_FE }, dr: { ...M.DEF_DR } });

// A tune that differs from the defaults in every part, so "took my keys / left yours" is
// observable for each one.
const theirs = () => ({
  ch: { ...M.DEF_CH, weight: 3100, frontBias: 58, trackF: 1.62, tyreF: '245/40R18', motionRatioF: 0.85 },
  fe: { ...M.DEF_FE, rideStiffness: 2.35, rearHzMode: 'multiplier', rearHzMult: 1.08, targetSpeed: 120,
        reboundZeta: 0.55, bumpRatio: 62, dampingBias: 7, dampBalMode: 'sync',
        arbBias: 12, arbMode: 'share', arbShareMan: 40, springShare: 65, springShareAuto: false },
  dr: { ...M.DEF_DR, buildType: 'track', diffType: 'sport', diffAccel: 55, diffCenter: 70 },
});

section('coverage: every codec field belongs to exactly one part');
t('every codec field lands on a part', () => {
  const missing = M.CODEC_FIELDS.filter(f => !M.SHARE_PARTS.some(p =>
    p.group === M.codecFieldGroup(f) && p.keys.includes(M.codecFieldKey(f))));
  assert(missing.length === 0,
    `no part claims: ${missing.map(f => `${f.id} ${M.codecFieldGroup(f)}.${M.codecFieldKey(f)}`).join(', ')}`);
});
t('no group.key in two parts', () => {
  const seen = new Set();
  for (const p of M.SHARE_PARTS) for (const k of p.keys) {
    const id = `${p.group}.${k}`;
    assert(!seen.has(id), `${id} appears in more than one part`);
    seen.add(id);
  }
});
t('no part names a key the codec does not carry', () => {
  const codec = new Set(M.CODEC_FIELDS.map(f => `${M.codecFieldGroup(f)}.${M.codecFieldKey(f)}`));
  for (const p of M.SHARE_PARTS) for (const k of p.keys)
    assert(codec.has(`${p.group}.${k}`), `${p.group}.${k} is in part '${p.id}' but has no codec id`);
});
// settleBias/settleMode (ids 48/49) are decode-only: old codes still carry them and
// sanitizeTune migrates them into dampBalMode/dampingBias, so they have no DEF_FE entry.
// They still belong to a part — the `damp` one — so the migration can never be split
// across a partial apply. Any OTHER key without a default is a typo.
const NO_DEFAULT = new Set(['fe.settleBias', 'fe.settleMode']);
t('every applied part key exists in its group defaults', () => {
  for (const p of M.SHARE_PARTS) {
    if (p.applies === false) continue;
    for (const k of p.keys) assert(k in DEFAULTS[p.group] || NO_DEFAULT.has(`${p.group}.${k}`),
      `${p.group}.${k} is not a DEF_${p.group.toUpperCase()} key`);
  }
});
t('the retired settle fields ride with the dampers', () => {
  const damp = M.SHARE_PARTS.find(p => p.id === 'damp');
  for (const k of ['settleBias', 'settleMode', 'dampBalMode', 'dampingBias'])
    assert(damp.keys.includes(k), `${k} must be in the damp part so its migration cannot split`);
});
t('meta.tier is listed but never applied', () => {
  const tier = M.SHARE_PARTS.find(p => p.group === 'meta');
  assert(tier && tier.applies === false, 'the meta part must exist with applies:false');
  assert(!M.SHARE_PART_IDS.includes(tier.id), 'SHARE_PART_IDS must exclude a non-applying part');
});

section('mergeTune: each part in isolation');
for (const p of M.SHARE_PARTS.filter(x => x.applies !== false)) {
  t(`'${p.id}' takes its own keys and leaves the rest`, () => {
    const cur = mine(), inc = theirs();
    const out = M.mergeTune(cur, inc, { [p.id]: true });
    for (const k of p.keys) assert(out[p.group][k] === inc[p.group][k],
      `${p.group}.${k} should have come from the code`);
    for (const q of M.SHARE_PARTS) {
      if (q.id === p.id || q.group === 'meta') continue;
      for (const k of q.keys) assert(out[q.group][k] === cur[q.group][k],
        `${q.group}.${k} moved, but only part '${p.id}' was ticked`);
    }
  });
}
t('all parts ticked = the whole code', () => {
  const cur = mine(), inc = theirs();
  const all = Object.fromEntries(M.SHARE_PART_IDS.map(id => [id, true]));
  const out = M.mergeTune(cur, inc, all);
  for (const f of M.CODEC_FIELDS) {
    if (f.group === 'meta') continue;
    const g = M.codecFieldGroup(f), k = M.codecFieldKey(f);
    assert(out[g][k] === inc[g][k], `${g}.${k} did not take the code's value`);
  }
});
t('a tier tick is ignored even if one is passed', () => {
  const out = M.mergeTune(mine(), { ...theirs(), meta: { tier: 'pro' } }, { tier: true });
  assert(out.meta === undefined, 'mergeTune must not produce a meta group');
});

section('mergeTune: nothing ticked, nothing touched');
t('empty parts map changes nothing', () => {
  const cur = mine(), out = M.mergeTune(cur, theirs(), {});
  for (const g of ['ch', 'fe', 'dr']) for (const k of Object.keys(cur[g]))
    assert(out[g][k] === cur[g][k], `${g}.${k} changed with no part ticked`);
});
t('missing parts map changes nothing', () => {
  assert(M.mergeTune(mine(), theirs()).fe.rideStiffness === M.DEF_FE.rideStiffness,
    'undefined parts map applied something');
});
t('does not mutate the current tune', () => {
  const cur = mine();
  M.mergeTune(cur, theirs(), Object.fromEntries(M.SHARE_PART_IDS.map(id => [id, true])));
  assert(cur.ch.weight === M.DEF_CH.weight && cur.fe.rideStiffness === M.DEF_FE.rideStiffness
    && cur.dr.buildType === M.DEF_DR.buildType, 'the current tune was written to');
});
t('keys the code does not carry are left alone', () => {
  const cur = mine();
  cur.ch.useRideHeightCG = true; // local-only, deliberately outside the codec
  const out = M.mergeTune(cur, { ch: { weight: 4000 } }, { ch: true });
  assert(out.ch.useRideHeightCG === true, 'a non-codec field was wiped by a partial incoming object');
  assert(out.ch.weight === 4000 && out.ch.frontBias === M.DEF_CH.frontBias, 'partial incoming ch merged wrong');
});

section('partDiffers');
t('a changed part differs', () => assert(M.partDiffers(mine(), theirs(), 'arb'), 'arb should differ'));
t('an identical part does not', () => assert(!M.partDiffers(mine(), mine(), 'arb'), 'identical arb reported as different'));
t('an unknown part id is false', () => assert(!M.partDiffers(mine(), theirs(), 'nope'), 'unknown id should be false'));
t('the tier part never differs', () => assert(!M.partDiffers(mine(), theirs(), 'tier'), 'tier is never applied, so never differs'));

section('round trip: decode(encode(x)) merges identically');
t('a decoded code merges to the same tune', () => {
  const inc = theirs();
  const dec = M.sanitizeTune(M.decodeTune(M.encodeTune(inc.ch, inc.fe, inc.dr, 'pro')));
  const all = Object.fromEntries(M.SHARE_PART_IDS.map(id => [id, true]));
  const viaCode = M.mergeTune(mine(), dec, all);
  const direct = M.mergeTune(mine(), M.sanitizeTune(inc), all);
  for (const f of M.CODEC_FIELDS) {
    if (f.group === 'meta') continue;
    const g = M.codecFieldGroup(f), k = M.codecFieldKey(f);
    // Under AUTO, id 28 sends the split the sender's car runs, not MANUAL's stored one.
    if (g === 'dr' && k === 'diffCenter' && !inc.dr.diffManual) {
      assert(viaCode.dr.diffCenter === M.autoCenterOf(inc.ch, inc.dr), `dr.diffCenter: ${viaCode.dr.diffCenter}, applied ${M.autoCenterOf(inc.ch, inc.dr)}`);
      continue;
    }
    assert(viaCode[g][k] === direct[g][k], `${g}.${k}: round trip gave ${viaCode[g][k]}, direct gave ${direct[g][k]}`);
  }
});
t('one part of a decoded code leaves the others alone', () => {
  const inc = theirs();
  const dec = M.sanitizeTune(M.decodeTune(M.encodeTune(inc.ch, inc.fe, inc.dr, 'pro')));
  const cur = mine();
  const out = M.mergeTune(cur, dec, { damp: true });
  assert(out.fe.reboundZeta === dec.fe.reboundZeta, 'dampers did not load');
  assert(out.fe.arbBias === cur.fe.arbBias && out.fe.rideStiffness === cur.fe.rideStiffness,
    'ARB or springs moved on a dampers-only load');
  assert(out.ch.weight === cur.ch.weight && out.dr.buildType === cur.dr.buildType,
    'chassis or drivetrain moved on a dampers-only load');
});

// arbManF/arbManR are the only fe fields whose UNITS depend on gameMode, so sanitizeTune's
// clamp has to read it. A hardcoded 1..65 crushed every shared BeamNG MAN tune to 65 and
// applied Horizon's ceiling to MOTORSPORT; see docs/HISTORY.md. Nothing crashed, which is
// why the round-trip tests above passed throughout — they compare two sanitized tunes, and
// both were wrong in the same way.
section('gameMode-dependent ARB MAN bounds');
const manTune = (gameMode, arbManF, arbManR) => ({
  ch: { ...M.DEF_CH },
  fe: { ...M.DEF_FE, gameMode, arbMode: 'man', arbManF, arbManR },
  dr: { ...M.DEF_DR },
});
const roundTrip = tune => M.sanitizeTune(M.decodeTune(M.encodeTune(tune.ch, tune.fe, tune.dr, 'pro')));

t('a physical-mode MAN tune survives a share code exactly', () => {
  // What the game-mode selector actually writes (crossArbUnits): clicks × arbClickRsOf(ch,axle).
  const ch = M.DEF_CH;
  const f = Math.round(20 * M.arbClickRsOf(ch, 'F'));
  const r = Math.round(20 * M.arbClickRsOf(ch, 'R'));
  assert(f > 1000 && r > 1000, `fixture is not in physical units: ${f}/${r}`);
  const out = roundTrip(manTune('beamng', f, r));
  assert(out.fe.arbManF === f && out.fe.arbManR === r,
    `roll stiffness was clamped away: sent ${f}/${r}, got ${out.fe.arbManF}/${out.fe.arbManR}`);
  assert(out.fe.gameMode === 'beamng' && out.fe.arbMode === 'man', 'mode did not survive');
});

t('each click mode clamps MAN to its own ceiling, not the Horizon ceiling', () => {
  for (const gm of ['horizon', 'motorsport']) {
    const ceiling = M.GAME_LIMITS[gm].arb;
    const out = roundTrip(manTune(gm, 65, 65));
    assert(out.fe.arbManF === ceiling && out.fe.arbManR === ceiling,
      `${gm}: 65 clicks should clamp to ${ceiling}, got ${out.fe.arbManF}/${out.fe.arbManR}`);
  }
});

t('a legal click value in each mode is untouched', () => {
  for (const gm of ['horizon', 'motorsport']) {
    const out = roundTrip(manTune(gm, 31, 28));
    assert(out.fe.arbManF === 31 && out.fe.arbManR === 28,
      `${gm}: legal clicks were moved to ${out.fe.arbManF}/${out.fe.arbManR}`);
  }
});

t('the click floor stays 1 and the physical floor stays 0', () => {
  const clicks = M.sanitizeTune(manTune('horizon', 0, -5));
  assert(clicks.fe.arbManF === 1 && clicks.fe.arbManR === 1,
    `clicks should floor at 1, got ${clicks.fe.arbManF}/${clicks.fe.arbManR}`);
  const phys = M.sanitizeTune(manTune('beamng', 0, -5));
  assert(phys.fe.arbManF === 0 && phys.fe.arbManR === 0,
    `physical should floor at 0 (computeTune reads Math.max(0, …)), got ${phys.fe.arbManF}/${phys.fe.arbManR}`);
});

t('a junk gameMode falls back to the default mode bounds, not a crash', () => {
  const out = M.sanitizeTune(manTune('', 65, 65));
  assert(out.fe.gameMode === M.DEF_FE.gameMode, `gameMode should fall back, got ${JSON.stringify(out.fe.gameMode)}`);
  const ceiling = M.GAME_LIMITS[M.DEF_FE.gameMode].arb;
  assert(out.fe.arbManF === Math.min(65, ceiling), `bounds should follow the fallback mode, got ${out.fe.arbManF}`);
});

t('a physical MAN ARB has no ceiling in a share code', () => {
  // The MAN Field is in N/m, storage in N·m/rad = k·track²·amr²/2. BeamNG has no ceiling, so a
  // code carries whatever the Field (also uncapped) let through.
  const rs = 5e9;
  const out = M.sanitizeTune(manTune('beamng', rs, 240000));
  assert(out.fe.arbManF === rs && out.fe.arbManR === 240000,
    `typed ceiling was cut: sent ${rs}/240000, got ${out.fe.arbManF}/${out.fe.arbManR}`);
});

// The bars' units follow gameMode, and gameMode rides with `ride`. A load that takes `ride` but
// not `arb` keeps the reader's bars, so they cross the boundary the way the game-mode selector
// would carry them. Every other combination brings the bars in the units they arrive with: the
// App effect this replaced converted on EVERY mode change, so a Horizon MAN code's 20 clicks
// loaded in BeamNG became 20 / 26000 → 0 N·m/rad.
section('MAN ARB units across a game-mode change');
const kOf = (ch, axle) => M.arbClickRsOf(ch, axle);

t('crossArbUnits converts clicks ↔ roll stiffness losslessly and clamps to the new ceiling', () => {
  const ch = M.DEF_CH;
  const fe = { ...M.DEF_FE, arbMode: 'man', arbManF: 21.4, arbManR: 9.7 };
  const phys = M.crossArbUnits({ ...fe, gameMode: 'beamng' }, ch, 'horizon');
  assert(phys.arbManF === Math.round(21.4 * kOf(ch, 'F')), `F to N·m/rad: ${phys.arbManF}`);
  const back = M.crossArbUnits({ ...phys, gameMode: 'horizon' }, ch, 'beamng');
  assert(back.arbManF === 21.4 && back.arbManR === 9.7, `round trip moved the bars: ${back.arbManF}/${back.arbManR}`);
  const big = M.crossArbUnits({ ...fe, gameMode: 'motorsport', arbManF: 60 * kOf(ch, 'F') }, ch, 'beamng');
  assert(big.arbManF === 40, `a bar past MOTORSPORT's ceiling should land on 40, got ${big.arbManF}`);
  const same = { ...fe, gameMode: 'motorsport' };
  assert(M.crossArbUnits(same, ch, 'horizon') === same, 'a click → click switch must be a no-op');
});

t('crossArbUnits drops BASIC to AUTO in a physical mode and leaves non-MAN bars alone', () => {
  const fe = { ...M.DEF_FE, arbMode: 'basic', arbManF: 20, arbManR: 20, gameMode: 'beamng' };
  const out = M.crossArbUnits(fe, M.DEF_CH, 'horizon');
  assert(out.arbMode === 'auto', `BASIC should become AUTO, got ${out.arbMode}`);
  assert(out.arbManF === 20 && out.arbManR === 20, 'inert bars were converted');
});

const horizonMan = () => ({ ch: { ...M.DEF_CH }, fe: { ...M.DEF_FE, gameMode: 'horizon', arbMode: 'man', arbManF: 20, arbManR: 12 }, dr: { ...M.DEF_DR } });
const beamngMan = () => ({ ch: { ...M.DEF_CH }, fe: { ...M.DEF_FE, gameMode: 'beamng', arbMode: 'man', arbManF: 48000, arbManR: 30000 }, dr: { ...M.DEF_DR } });

t('a whole code from the other game keeps its bars as sent', () => {
  const all = { ch: true, ride: true, damp: true, arb: true, dr: true };
  const a = M.mergeTune(beamngMan(), horizonMan(), all);
  assert(a.fe.gameMode === 'horizon' && a.fe.arbManF === 20 && a.fe.arbManR === 12,
    `Horizon code into BeamNG: ${a.fe.gameMode} ${a.fe.arbManF}/${a.fe.arbManR}`);
  const b = M.mergeTune(horizonMan(), beamngMan(), all);
  assert(b.fe.gameMode === 'beamng' && b.fe.arbManF === 48000 && b.fe.arbManR === 30000,
    `BeamNG code into Horizon: ${b.fe.gameMode} ${b.fe.arbManF}/${b.fe.arbManR}`);
  const c = M.mergeTune(beamngMan(), horizonMan(), { ride: true, arb: true });
  assert(c.fe.arbManF === 20 && c.fe.arbManR === 12, `SPRINGS + ARB: ${c.fe.arbManF}/${c.fe.arbManR}`);
});

t('SPRINGS without ARB carries the reader\'s own bars into the new mode', () => {
  const cur = horizonMan();
  const out = M.mergeTune(cur, beamngMan(), { ride: true });
  assert(out.fe.gameMode === 'beamng', 'gameMode did not come across');
  assert(out.fe.arbManF === Math.round(20 * kOf(cur.ch, 'F'))
    && out.fe.arbManR === Math.round(12 * kOf(cur.ch, 'R')),
    `the reader's 20/12 clicks should become N·m/rad, got ${out.fe.arbManF}/${out.fe.arbManR}`);
});

t('ARB without SPRINGS is left as sent (the arbUnitClash warning\'s case)', () => {
  const out = M.mergeTune(horizonMan(), beamngMan(), { arb: true });
  assert(out.fe.gameMode === 'horizon' && out.fe.arbManF === 48000,
    `expected the sender's bars unconverted under the reader's mode, got ${out.fe.gameMode} ${out.fe.arbManF}`);
});

section('per-axle ARB click scale (id 90)');
const scaled = over => ({ ch: { ...M.DEF_CH, useMeasuredArbClick: true, measuredArbClick: 680,
  measuredArbNat: 0.55, measuredArbNatHz: 2.2, ...over }, fe: { ...M.DEF_FE }, dr: { ...M.DEF_DR } });

t('a split scale survives a share code, and crossArbUnits converts each axle on its own scale', () => {
  const out = roundTrip(scaled({ measuredArbClickR: 540 }));
  assert(out.ch.measuredArbClick === 680 && out.ch.measuredArbClickR === 540,
    `pair did not survive: ${out.ch.measuredArbClick}/${out.ch.measuredArbClickR}`);
  const ch = out.ch, fe = { ...M.DEF_FE, arbMode: 'man', arbManF: 20, arbManR: 20 };
  const phys = M.crossArbUnits({ ...fe, gameMode: 'beamng' }, ch, 'horizon');
  assert(phys.arbManF === Math.round(20 * 680 * ch.trackF * ch.trackF)
    && phys.arbManR === Math.round(20 * 540 * ch.trackR * ch.trackR), `per-axle conversion: ${phys.arbManF}/${phys.arbManR}`);
});
t('a single scale omits id 90 and decodes with no rear scale', () => {
  // Base64 over "v|~sum|id:val|…"; a single scale must not emit a 90: pair, a split must.
  const ids = c => atob(c).split('|').slice(2).map(p => p.split(':')[0]);
  assert(!ids(M.encodeTune(scaled({}).ch, M.DEF_FE, M.DEF_DR, 'pro')).includes('90'), 'single scale emitted id 90');
  assert(ids(M.encodeTune(scaled({ measuredArbClickR: 540 }).ch, M.DEF_FE, M.DEF_DR, 'pro')).includes('90'), 'split omitted id 90');
  const out = roundTrip(scaled({}));
  assert(out.ch.measuredArbClick === 680 && out.ch.measuredArbClickR === null, `got ${out.ch.measuredArbClickR}`);
});
t('sanitizeTune nulls a rear scale with the flag off or no front, and clamps it', () => {
  const off = M.sanitizeTune(scaled({ useMeasuredArbClick: false, measuredArbClickR: 540 }));
  assert(off.ch.measuredArbClickR === null, 'flag off kept a rear scale');
  const alone = M.sanitizeTune(scaled({ measuredArbClick: null, measuredArbClickR: 540 }));
  assert(alone.ch.measuredArbClickR === null, 'rear kept with no front');
  const big = M.sanitizeTune(scaled({ measuredArbClickR: 99999 }));
  assert(big.ch.measuredArbClickR === 1500, `rear not clamped: ${big.ch.measuredArbClickR}`);
});

section('BUMP MODE → LANDING');

t('a LANDING tune and its drop % survive the wire format', () => {
  const tune = mine();
  tune.fe = { ...tune.fe, dampingMode: 'landing', landingPct: 237 };
  const out = roundTrip(tune);
  assert(out.fe.dampingMode === 'landing', `dampingMode came back ${JSON.stringify(out.fe.dampingMode)}`);
  assert(out.fe.landingPct === 237, `landingPct came back ${out.fe.landingPct}`);
});

t('an out-of-range drop % clamps to 10-600', () => {
  const lo = M.sanitizeTune({ ...mine(), fe: { ...M.DEF_FE, landingPct: 0 } });
  const hi = M.sanitizeTune({ ...mine(), fe: { ...M.DEF_FE, landingPct: 9999 } });
  assert(lo.fe.landingPct === 10 && hi.fe.landingPct === 600, `got ${lo.fe.landingPct} / ${hi.fe.landingPct}`);
});

t('an unknown bump mode (an older client\'s view of a newer one) falls back to RATIO', () => {
  const out = M.sanitizeTune({ ...mine(), fe: { ...M.DEF_FE, dampingMode: 'bogus' } });
  assert(out.fe.dampingMode === 'ratio', `got ${out.fe.dampingMode}`);
});

section('carries (id 85): parts the sender left out');

const codeOf = (tune, carries) => M.encodeTune(tune.ch, tune.fe, tune.dr, 'pro', carries);
const carriesIn = code => M.decodeTune(code).meta.carries;

t('a whole-tune code omits id 85, so it reads exactly as it always did', () => {
  const plain = atob(codeOf(theirs(), M.CARRY_ALL));
  assert(!/\|85:/.test(plain), `id 85 should be omitted, got ${plain}`);
  assert(carriesIn(codeOf(theirs())) === null, 'carries should decode to null (= everything)');
});

t('a DRIVETRAIN-only code carries only dr\'s parts (DRIVETRAIN, ALIGNMENT); every other part is unofferable', () => {
  const code = M.encodeTune(M.DEF_CH, M.DEF_FE, theirs().dr, 'pro', M.CARRY_BIT.dr);
  const c = carriesIn(code);
  assert(c === M.CARRY_BIT.dr, `carries decoded as ${c}`);
  for (const id of M.SHARE_PART_IDS)
    assert(M.partCarried(c, id) === (id === 'dr' || id === 'align'), `${id}: partCarried ${M.partCarried(c, id)}`);
});

t('ALIGNMENT travels as offsets and puts the reader in AUTO; MANUAL values never travel', () => {
  const dr = { ...M.DEF_DR, alignOfsToeF: -0.2, alignOfsCaster: 1.2, alignManual: true, alignManCamberF: -3.3 };
  const dec = M.decodeTune(M.encodeTune(M.DEF_CH, M.DEF_FE, dr, 'intermediate'));
  assert(Math.abs(dec.dr.alignOfsToeF + 0.2) < 1e-9 && Math.abs(dec.dr.alignOfsCaster - 1.2) < 1e-9, JSON.stringify(dec.dr));
  assert(!('alignManual' in dec.dr) && !('alignManCamberF' in dec.dr), 'MANUAL state decoded');
  const me = { ch: M.DEF_CH, fe: M.DEF_FE, dr: { ...M.DEF_DR, alignManual: true, alignManCamberF: -2.0 } };
  const out = M.mergeTune(me, M.sanitizeTune(dec), { align: true });
  assert(out.dr.alignManual === false, 'reader left in MANUAL');
  assert(out.dr.alignManCamberF === -2.0, 'reader\'s own MANUAL values kept');
  assert(Math.abs(out.dr.alignOfsToeF + 0.2) < 1e-9, 'offset applied');
  const keep = M.mergeTune(me, M.sanitizeTune(dec), { dr: true });
  assert(keep.dr.alignManual === true && keep.dr.alignOfsToeF === 0, 'DRIVETRAIN alone touched the alignment');
});

// ── alignment: AUTO + intent, MANUAL, and the translation between them ──
{
  const ch = { ...M.DEF_CH }, tune = { fHz: 1.8, rHz: 1.8, rollDeg: 2 };
  const auto = M.computeAlignment(ch, tune, 'RWD', 'track');
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  t('alignOut: no offsets is AUTO exactly; an offset adds, rounded to 0.1°', () => {
    const plain = M.alignOut(auto, M.DEF_DR, 'intermediate');
    for (const k of M.ALIGN_KEYS) assert(near(plain['rec' + k[0].toUpperCase() + k.slice(1)], auto['rec' + k[0].toUpperCase() + k.slice(1)]), k);
    const o = M.alignOut(auto, { ...M.DEF_DR, alignOfsToeF: -0.2, alignOfsCaster: 0.30000000000000004 }, 'intermediate');
    assert(near(o.recToeF, auto.recToeF - 0.2) && near(o.recCaster, auto.recCaster + 0.3), JSON.stringify(o));
  });
  t('alignOut: BEG reads pure AUTO, ignoring both offsets and MANUAL', () => {
    const o = M.alignOut(auto, { ...M.DEF_DR, alignManual: true, alignOfsToeF: -0.2 }, 'beginner');
    assert(!o.manual && near(o.recToeF, auto.recToeF), JSON.stringify(o));
  });
  t('alignOut: AUTO + an offset reaches the game limit, and LIMIT marks the game edge', () => {
    // caster 6.4 + 1.5 would be 7.9: the game stops at 7.0
    const hi = M.computeAlignment({ ...ch, frontBias: 60 }, { fHz: 3.0, rHz: 1.8, rollDeg: 2 }, 'RWD', 'track');
    const o = M.alignOut(hi, { ...M.DEF_DR, alignOfsCaster: 1.5 }, 'pro');
    assert(o.recCaster === M.ALIGN_GAME.caster[1] && o.limit.caster, JSON.stringify({ base: hi.recCaster, o }));
    // rear toe AUTO 0.1 + 0.3 = 0.4 and not a LIMIT: the game allows it
    const t2 = M.alignOut(auto, { ...M.DEF_DR, alignOfsToeR: 0.3 }, 'pro');
    assert(near(auto.recToeR, 0.1) && near(t2.recToeR, 0.4) && !t2.limit.toeR, JSON.stringify({ base: auto.recToeR, t2 }));
  });
  t('alignOut: AUTO has no band of its own; Forza holds it at the game edge (LIMIT), BeamNG not at all', () => {
    // caster: 5.8 base + (5.5 − 1.8) × 0.4 + 20 × 0.04 ≈ 8.1, past Forza's 7.0
    const big = M.computeAlignment({ ...ch, frontBias: 70 }, { fHz: 5.5, rHz: 5.5, rollDeg: 0 }, 'RWD', 'track');
    assert(big.recCaster > 7 && !('limit' in big), JSON.stringify(big));
    const fz = M.alignOut(big, M.DEF_DR, 'pro', 'horizon'), bn = M.alignOut(big, M.DEF_DR, 'pro', 'beamng');
    assert(fz.recCaster === 7 && fz.limit.caster, JSON.stringify(fz));
    assert(near(bn.recCaster, big.recCaster) && !bn.limit.caster, JSON.stringify(bn));
    // BEG reads AUTO held the same way
    const beg = M.alignOut(big, M.DEF_DR, 'beginner', 'horizon');
    assert(beg.recCaster === 7 && beg.limit.caster, JSON.stringify(beg));
    // inside the game span AUTO is never LIMIT, even where the old band would have held it (−4.0)
    const deep = M.computeAlignment(ch, { fHz: 1.8, rHz: 1.8, rollDeg: 2.5 }, 'RWD', 'drift');
    const d = M.alignOut(deep, M.DEF_DR, 'pro', 'horizon');
    assert(deep.recCamberF < -4 && deep.recCamberF > -5 && d.recCamberF === deep.recCamberF && !d.limit.camberF, JSON.stringify({ deep, d }));
  });
  t('MANUAL → offsets → AUTO lands on the MANUAL values when they are within the slider ranges', () => {
    const man = { camberF: auto.recCamberF - 0.7, camberR: auto.recCamberR + 0.4, toeF: auto.recToeF + 0.1,
                  toeR: auto.recToeR - 0.2, caster: auto.recCaster + 1.1 };
    const dr = { ...M.DEF_DR, ...M.alignOfsFrom(auto, man) };
    const o = M.alignOut(auto, dr, 'intermediate');
    for (const k of M.ALIGN_KEYS) assert(near(o['rec' + k[0].toUpperCase() + k.slice(1)], Math.round(man[k] * 10) / 10), `${k}: ${JSON.stringify(o)}`);
  });
  t('MANUAL beyond a slider range translates exactly: the slider span is not a limit', () => {
    const ofs = M.alignOfsFrom(auto, { camberF: -5, camberR: auto.recCamberR, toeF: 3, toeR: auto.recToeR, caster: 1 });
    const r = v => Math.round(v * 10) / 10;
    assert(ofs.alignOfsCamberF === r(-5 - auto.recCamberF) && ofs.alignOfsToeF === r(3 - auto.recToeF)
      && ofs.alignOfsCaster === r(1 - auto.recCaster) && ofs.alignOfsToeR === 0, JSON.stringify(ofs));
    assert(Math.abs(ofs.alignOfsToeF) > M.ALIGN_OFS_RANGE.toeF, 'this case must pass the slider span to mean anything');
  });
  t('alignDrOut: AUTO leaves dr alone; MANUAL writes the translated offsets beside the MANUAL values', () => {
    const dr = { ...M.DEF_DR, alignOfsToeF: 0.1 };
    assert(M.alignDrOut(auto, dr) === dr, 'AUTO copied');
    const m = { ...M.DEF_DR, alignManual: true, alignManToeF: auto.recToeF - 0.3 };
    const out = M.alignDrOut(auto, m);
    assert(out.alignManual === true && out.alignManToeF === m.alignManToeF && near(out.alignOfsToeF, -0.3), JSON.stringify(out));
  });
  t('alignBeyondReach: nothing under AUTO or within reach; lists what the sliders cannot reach', () => {
    assert(M.alignBeyondReach(auto, { ...M.DEF_DR, alignManCamberF: -9 }).length === 0, 'AUTO listed');
    const within = { ...M.DEF_DR, alignManual: true, ...Object.fromEntries(M.ALIGN_KEYS.map(k =>
      ['alignMan' + k[0].toUpperCase() + k.slice(1), auto['rec' + k[0].toUpperCase() + k.slice(1)]])) };
    assert(M.alignBeyondReach(auto, within).length === 0, 'MANUAL equal to AUTO listed');
    // Past the slider span but inside the game's: reachable, since an offset may pass the span.
    assert(M.alignBeyondReach(auto, { ...within, alignManCamberF: auto.recCamberF + 2.4 }).length === 0, 'past the slider span listed');
    // Past Forza's −5° (a stored value, the Field won't take it): lands on the game's end.
    const far = M.alignBeyondReach(auto, { ...within, alignManCamberF: -7 }, 'horizon');
    assert(far.length === 1 && far[0].k === 'camberF' && far[0].reach === -5, JSON.stringify(far));
    assert(/camber F .* → /.test(M.alignReachText(far)), M.alignReachText(far));
    // BeamNG has no alignment limits: nothing is beyond reach.
    assert(M.alignBeyondReach(auto, { ...within, alignManCamberF: -7 }, 'beamng').length === 0, 'BeamNG listed a value');
  });
  t('alignFieldsOf: exactly the alignment fields, only those present', () => {
    const f = M.alignFieldsOf({ ...M.DEF_DR, alignManual: true, alignOfsToeF: 0.2 });
    // 15: alignManual, alignAuto (TERRAIN or CORNER), alignBase, the two targets, five MANUAL values, five offsets
    assert(f.alignManual === true && f.alignAuto === 'corner' && f.alignOfsToeF === 0.2 && !('buildType' in f) && Object.keys(f).length === 15, JSON.stringify(f));
    assert(Object.keys(M.alignFieldsOf({ buildType: 'track' })).length === 0, 'invented fields');
  });
}

// ── migrateLegacyAl: alignment's move from suspos_al_v2 into dr ──
{
  const store = {};
  globalThis.localStorage = { getItem: k => (k in store ? store[k] : null) };
  const set = (dr, al) => { for (const k in store) delete store[k];
    if (dr !== undefined) store.suspos_dr_v8 = JSON.stringify(dr); if (al !== undefined) store.suspos_al_v2 = JSON.stringify(al); };
  const legacyManual = { mode: 'manual', camberF: -2.7, camberR: -1.9, toeF: -0.2, toeR: 0.2, caster: 6.1, nudgeStrength: 50 };
  t('a stored dr from before the move takes MANUAL and its angles from the old key', () => {
    set({ buildType: 'track' }, legacyManual);
    const out = M.migrateLegacyAl({ ...M.DEF_DR, buildType: 'track' });
    assert(out.alignManual === true && out.alignManCamberF === -2.7 && out.alignManCaster === 6.1 && out.alignManToeR === 0.2, JSON.stringify(out));
  });
  t('MECH and GRIP come across as AUTO; the legacy alignManual boolean still counts', () => {
    set({}, { ...legacyManual, mode: 'mech' });
    assert(M.migrateLegacyAl({ ...M.DEF_DR }).alignManual === false, 'mech');
    set({}, { camberF: -3, alignManual: true });
    const o = M.migrateLegacyAl({ ...M.DEF_DR });
    assert(o.alignManual === true && o.alignManCamberF === -3, JSON.stringify(o));
  });
  t('a dr written since the move, no stored dr, or no old key: nothing changes', () => {
    const dr = { ...M.DEF_DR };
    set({ alignManual: false }, legacyManual); assert(M.migrateLegacyAl(dr) === dr, 'new dr migrated again');
    set(undefined, legacyManual);             assert(M.migrateLegacyAl(dr) === dr, 'fresh install migrated');
    set({ buildType: 'track' }, undefined);   assert(M.migrateLegacyAl(dr) === dr, 'no old key');
  });
  t('junk in the old key falls back to the defaults', () => {
    set({}, { mode: 'manual', camberF: 'x', toeF: null });
    const o = M.migrateLegacyAl({ ...M.DEF_DR });
    assert(o.alignManual === true && o.alignManCamberF === M.DEF_DR.alignManCamberF && o.alignManToeF === M.DEF_DR.alignManToeF, JSON.stringify(o));
    store.suspos_al_v2 = '{not json'; assert(M.migrateLegacyAl(M.DEF_DR) === M.DEF_DR, 'parse error');
  });
  // ── migrateToeSign: Forza MANUAL toe was read with the wrong sign until checked on the car ──
  const setFe = fe => { store.suspos_fe_v8 = JSON.stringify(fe); };
  const manual = { ...M.DEF_DR, alignManual: true, alignManToeF: 0.2, alignManToeR: -0.1 };
  t('a Forza MANUAL toe saved before the fix is negated once, and flagged', () => {
    set({ alignManual: true }); setFe({ gameMode: 'horizon' });
    const o = M.migrateToeSign(manual);
    assert(o.alignManToeF === -0.2 && o.alignManToeR === 0.1 && o.alignToeV2 === true, JSON.stringify(o));
    assert(o.alignManCamberF === manual.alignManCamberF, 'camber touched');
  });
  t('migrateToeSign leaves alone: a flagged dr, AUTO, BeamNG, a fresh install', () => {
    set({ alignManual: true, alignToeV2: true }); setFe({ gameMode: 'horizon' });
    assert(M.migrateToeSign(manual) === manual, 'flagged dr negated again');
    set({ alignManual: false }); setFe({ gameMode: 'horizon' });
    const auto0 = { ...manual, alignManual: false };
    assert(M.migrateToeSign(auto0) === auto0, 'AUTO negated');
    set({ alignManual: true }); setFe({ gameMode: 'beamng' });
    assert(M.migrateToeSign(manual) === manual, 'BeamNG negated');
    set(undefined);
    assert(M.migrateToeSign(manual) === manual, 'fresh install negated');
  });
  delete globalThis.localStorage;
}

t('alignInGame: Forza toe is the model negated, BeamNG toe and every camber/caster unchanged, and it is its own inverse', () => {
  for (const gm of ['horizon', 'motorsport']) {
    assert(M.alignInGame('toeF', 0.1, gm) === -0.1 && M.alignInGame('toeR', -0.2, gm) === 0.2, gm);
    assert(M.alignInGame('toeF', M.alignInGame('toeF', 0.3, gm), gm) === 0.3, 'not self-inverse');
    assert(Object.is(M.alignInGame('toeF', 0, gm), 0), 'returned -0');
  }
  assert(M.alignInGame('toeF', 0.1, 'beamng') === 0.1, 'BeamNG flipped');
  for (const k of ['camberF', 'camberR', 'caster']) assert(M.alignInGame(k, -1.5, 'horizon') === -1.5, k);
});
// ── alignment in the Handling Balance (alignBalanceOf) and the three-phase words (balWord) ──
{
  const tgt = { camberF: -1.5, camberR: -1.5 }, roll = 2, gain = 0.69, rear = 0.75;
  const onTarget = { recCamberF: -1.5 - roll * gain, recCamberR: -1.5 - roll * gain * rear, recToeF: 0, recToeR: 0 };
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  t('alignBalanceOf: zero toe and camber on target lean nowhere', () => {
    const b = M.alignBalanceOf(onTarget, tgt, roll, gain, rear);
    assert(near(b.toeF, 0) && near(b.toeR, 0) && near(b.camber, 0), JSON.stringify(b));
  });
  t('alignBalanceOf: toe-in leans understeer, toe-out oversteer, front and rear (model sign)', () => {
    const inn = M.alignBalanceOf({ ...onTarget, recToeF: 0.1, recToeR: 0.2 }, tgt, roll, gain, rear);
    assert(near(inn.toeF, -0.1 * M.ALIGN_BAL_TOE) && near(inn.toeR, -0.2 * M.ALIGN_BAL_TOE), JSON.stringify(inn));
    const out = M.alignBalanceOf({ ...onTarget, recToeF: -0.1 }, tgt, roll, gain, rear);
    assert(out.toeF > 0, 'front toe-out not toward oversteer');
  });
  t('alignBalanceOf: camber off target either way — front toward understeer, rear toward oversteer', () => {
    for (const d of [-0.8, 0.8]) {
      const f = M.alignBalanceOf({ ...onTarget, recCamberF: onTarget.recCamberF + d }, tgt, roll, gain, rear);
      assert(near(f.camber, -0.8 * M.ALIGN_BAL_CAMBER), `front ${d}: ${f.camber}`);
      const r = M.alignBalanceOf({ ...onTarget, recCamberR: onTarget.recCamberR + d }, tgt, roll, gain, rear);
      assert(near(r.camber, 0.8 * M.ALIGN_BAL_CAMBER), `rear ${d}: ${r.camber}`);
    }
  });
  t('alignment stays small: the intent sliders at full reach stay inside a few points', () => {
    const b = M.alignBalanceOf({ ...onTarget, recToeF: 0.3, recToeR: 0.3, recCamberF: onTarget.recCamberF - 2 }, tgt, roll, gain, rear);
    assert(Math.abs(b.toeF) <= 1.5 + 1e-9 && Math.abs(b.toeR) <= 1.5 + 1e-9 && Math.abs(b.camber) <= 2 + 1e-9, JSON.stringify(b));
  });
  t('balWord: NEUTRAL inside the band, PUSH / LOOSE past it, STRONG past the strong edge', () => {
    const w = v => M.balWord(v, M.PTS_NEUTRAL, M.PTS_STRONG);
    assert(w(0) === 'NEUTRAL' && w(2.9) === 'NEUTRAL' && w(-2.9) === 'NEUTRAL', 'band');
    assert(w(3) === 'LOOSE' && w(-3) === 'PUSH', 'edge');
    assert(w(M.PTS_STRONG) === 'STRONG LOOSE' && w(-M.PTS_STRONG) === 'STRONG PUSH', 'strong');
    assert(M.balWord(0.5, M.PHASE_NEUTRAL, M.PHASE_STRONG) === 'NEUTRAL' && M.balWord(-6, M.PHASE_NEUTRAL, M.PHASE_STRONG) === 'STRONG PUSH', 'PRO');
  });
}

t('alignReachText prints toe in the game\'s sign', () => {
  const txt = M.alignReachText([{ k: 'toeR', man: 0.5, reach: 0.4 }], 'horizon');
  assert(txt === 'toe R -0.5 → -0.4°', txt);
});

t('sanitizeTune keeps any offset (the slider span is not a limit) and junk falls back', () => {
  const t = M.sanitizeTune({ ch: M.DEF_CH, fe: M.DEF_FE, dr: { ...M.DEF_DR, alignOfsToeF: 9, alignOfsCaster: -9, alignOfsCamberR: 'x' } });
  assert(t.dr.alignOfsToeF === 9 && t.dr.alignOfsCaster === -9 && t.dr.alignOfsCamberR === 0, JSON.stringify(t.dr));
});

t('APPLY with every tick on leaves the parts a code does not carry alone', () => {
  const tn = theirs();
  const me = { ...mine(), ch: { ...M.DEF_CH, weight: 4100 }, fe: { ...M.DEF_FE, rideStiffness: 3.2 } };
  const code = M.encodeTune(M.DEF_CH, M.DEF_FE, tn.dr, 'pro', M.CARRY_BIT.dr);
  const all = Object.fromEntries(M.SHARE_PART_IDS.map(id => [id, true]));
  const out = M.mergeTune(me, M.sanitizeTune(M.decodeTune(code)), M.carriedSel(all, carriesIn(code)));
  assert(out.ch.weight === 4100 && out.fe.rideStiffness === 3.2,
    `own ch/fe were overwritten: ${out.ch.weight} / ${out.fe.rideStiffness}`);
  assert(out.dr.diffAccel === tn.dr.diffAccel, `dr not taken: ${out.dr.diffAccel}`);
});

t('carriedSel never turns a tick ON, and a junk mask reads as everything', () => {
  const none = Object.fromEntries(M.SHARE_PART_IDS.map(id => [id, false]));
  assert(M.SHARE_PART_IDS.every(id => !M.carriedSel(none, M.CARRY_ALL)[id]), 'an unticked part came back ticked');
  for (const junk of [null, undefined, NaN, -1, 8, 2.5, 'x'])
    assert(M.SHARE_PART_IDS.every(id => M.partCarried(junk, id)), `mask ${String(junk)} should mean every part`);
});

section('integrity: a damaged code is refused, not half-loaded');

t('every new code carries a checksum as its second pair', () => {
  const parts = atob(codeOf(theirs())).split('|');
  assert(parts[1].startsWith('~'), `second pair is ${parts[1]}`);
  assert(M.codecSum(parts.slice(2).join('|')) === parts[1].slice(1), 'checksum does not match its body');
});

t('a code cut short at any length is refused with the codec\'s own message', () => {
  const code = codeOf(theirs());
  for (let cut = 1; cut < code.length; cut++) {
    const short = code.slice(0, code.length - cut);
    // Dropping only base64 '=' padding decodes to the identical text — not damage.
    let same = false;
    try { same = atob(short) === atob(code); } catch {}
    if (same) continue;
    let threw = null;
    try { M.decodeTune(short); } catch (e) { threw = e; }
    assert(threw, `cut ${cut} decoded without an error`);
    assert(threw.codec === true, `cut ${cut}: a non-codec error leaked out: ${threw.message}`);
  }
});

t('an edited value is refused', () => {
  const plain = atob(codeOf(theirs()));
  assert(plain.includes('|1:3100'), `fixture changed: ${plain}`);
  let threw = false;
  try { M.decodeTune(btoa(plain.replace('|1:3100', '|1:3900'))); } catch (e) { threw = /damaged/.test(e.message); }
  assert(threw, 'an edited code was accepted');
});

t('a legacy code (no checksum) still decodes', () => {
  const out = M.decodeTune(btoa('1|1:3100|7:2.35|77:2'));
  assert(out.ch.weight === 3100 && out.fe.rideStiffness === 2.35, `got ${out.ch.weight} / ${out.fe.rideStiffness}`);
});

t('an outdated version keeps its own message', () => {
  let msg = '';
  try { M.decodeTune(btoa('9|1:3100')); } catch (e) { msg = e.codec ? e.message : ''; }
  assert(/Outdated/.test(msg), `got ${JSON.stringify(msg)}`);
});

section('small guards');

t('partDiffers ignores float noise on the live side', () => {
  const tn = M.sanitizeTune(theirs());
  const me = { ...tn, fe: { ...tn.fe, rideStiffness: tn.fe.rideStiffness + 1e-12 } };
  assert(!M.partDiffers(me, tn, 'ride'), 'a 1e-12 difference read as "from the code"');
});

t('rideBottomG keeps the floor of every legal ride height and Hz, and no ceiling', () => {
  const g = v => M.sanitizeTune({ ...mine(), fe: { ...M.DEF_FE, rideBottomG: v } }).fe.rideBottomG;
  const hi = g(1e6), lo = g(1e-9);
  assert(hi === 1e6, `upper clamp ${hi}`); // ride height has no ceiling, so neither has this
  assert(lo > 1 && lo < 1.01, `lower clamp ${lo}`); // 1 + rh/sag at the softest Hz and lowest ride height
  assert(g(1.4) === 1.4, `an ordinary target moved: ${g(1.4)}`);
});

section('Damper motion ratio + JBEAM ADJUST (ids 98–115)');
const JB_SET = { damperMotionRatioF: 0.62, damperMotionRatioR: 0,
  jbScaleSpringF: 0.8, jbOffsetSpringF: 2000, jbScaleArbR: 2, jbOffsetArbR: -10000,
  jbOffsetBumpR: -1000, jbOffsetRebR: -4000, jbScaleRebF: 1.1 };
t('every new field round-trips through a share code', () => {
  const tune = { ch: { ...M.DEF_CH, ...JB_SET }, fe: { ...M.DEF_FE, gameMode: 'beamng' }, dr: M.DEF_DR };
  const out = roundTrip(tune).ch;
  for (const [k, v] of Object.entries(JB_SET)) assert(out[k] === v, `${k}: sent ${v}, got ${out[k]}`);
});
t('a code from before ids 98–115 decodes to SAME and the identity', () => {
  const ids = new Set(M.CODEC_FIELDS.filter(f => f.id >= 98 && f.id <= 115).map(f => f.id));
  assert(ids.size === 18, `expected 18 ids in 98–115, got ${ids.size}`);
  const code = M.encodeTune({ ...M.DEF_CH, motionRatioF: 0.7 }, M.DEF_FE, M.DEF_DR, 'pro');
  const body = atob(code).split('|').slice(2);
  assert(!body.some(p => ids.has(+p.split(':')[0])), 'a default tune carries a new id');
  const out = M.sanitizeTune(M.decodeTune(code)).ch;
  assert(out.damperMotionRatioF === 0 && out.jbScaleBumpF === 1 && out.jbOffsetRebR === 0,
    `old code decoded to ${out.damperMotionRatioF} / ${out.jbScaleBumpF} / ${out.jbOffsetRebR}`);
});
t('sanitizeTune keeps SAME (0) and clamps the rest', () => {
  const s = ch => M.sanitizeTune({ ch: { ...M.DEF_CH, ...ch }, fe: M.DEF_FE, dr: M.DEF_DR }).ch;
  assert(s({ damperMotionRatioF: 0 }).damperMotionRatioF === 0, 'SAME lost');
  assert(s({ damperMotionRatioF: -3 }).damperMotionRatioF === 0, 'negative should read as SAME');
  assert(s({ damperMotionRatioF: 'x' }).damperMotionRatioF === 0, 'junk should read as SAME');
  assert(s({ damperMotionRatioF: 0.05 }).damperMotionRatioF === 0.2, 'below range not clamped to 0.2');
  assert(s({ damperMotionRatioF: 9 }).damperMotionRatioF === 9, 'a ratio has no ceiling');
  assert(s({ jbScaleBumpF: 0 }).jbScaleBumpF === 0.05, 'scale 0 must clamp, never divide by 0');
  assert(s({ jbScaleBumpF: 99 }).jbScaleBumpF === 99, 'scale has no ceiling');
  assert(s({ jbOffsetBumpF: -1e9 }).jbOffsetBumpF === -1e9, 'damper offset has no floor');
  assert(s({ jbOffsetSpringR: 1e9 }).jbOffsetSpringR === 1e9, 'spring offset has no ceiling');
  assert(s({ jbOffsetRebF: 12.6 }).jbOffsetRebF === 13, 'offsets are whole numbers');
  assert(s({ jbScaleArbF: null }).jbScaleArbF === 1, 'missing scale reads as 1');
});
t('the CHASSIS part carries every new field', () => {
  const ch = M.SHARE_PARTS.find(p => p.id === 'ch').keys;
  for (const k of ['damperMotionRatioF', 'damperMotionRatioR', ...Object.keys(M.DEF_CH).filter(k => k.startsWith('jb'))])
    assert(ch.includes(k), `${k} is not in the CHASSIS part`);
});

section('SPRING SPLITS (ids 116-122)');
const splitCh = () => ({ ...M.DEF_CH, useMeasuredNatBal: true, measuredNatBal: 0.51, measuredNatBalHz: 3.5,
  measuredTyreHzF1: 2.5, measuredTyreHzR1: 4.5, measuredTyreBal1: 0.70,
  measuredTyreHzF2: 4.5, measuredTyreHzR2: 2.5, measuredTyreBal2: 0.33,
  useMeasuredArbClick: true, measuredArbClick: 582, measuredArbNat: 0.51, measuredArbNatHz: 3.5, measuredArbTyreHz: 4.75 });
t('the split readings and the scale\'s tyre fingerprint survive a code', () => {
  const ch = splitCh();
  const dec = M.sanitizeTune(M.decodeTune(M.encodeTune(ch, M.DEF_FE, M.DEF_DR, 'pro')));
  for (const k of ['measuredTyreHzF1', 'measuredTyreHzR1', 'measuredTyreBal1', 'measuredTyreHzF2',
    'measuredTyreHzR2', 'measuredTyreBal2', 'measuredArbTyreHz'])
    assert(dec.ch[k] === ch[k], `${k}: ${dec.ch[k]} vs ${ch[k]}`);
});
t('a split row survives only whole, and only on top of a MEAS. NAT BAL reading', () => {
  const part = M.sanitizeTune({ ch: { ...splitCh(), measuredTyreBal2: null }, fe: M.DEF_FE, dr: M.DEF_DR }).ch;
  assert(part.measuredTyreHzF2 === null && part.measuredTyreHzR2 === null, 'a partial row kept its Hz');
  assert(part.measuredTyreBal1 === 0.70, 'the whole row was dropped too');
  const noNat = M.sanitizeTune({ ch: { ...splitCh(), useMeasuredNatBal: false }, fe: M.DEF_FE, dr: M.DEF_DR }).ch;
  assert(noNat.measuredTyreBal1 === null && noNat.measuredTyreHzF1 === null, 'splits kept without a reading');
});
t('a code without the new ids decodes to no splits and the default tyre fingerprint', () => {
  const dec = M.sanitizeTune(M.decodeTune(M.encodeTune({ ...M.DEF_CH, useMeasuredNatBal: true, measuredNatBal: 0.51 },
    M.DEF_FE, M.DEF_DR, 'pro')));
  assert(dec.ch.measuredTyreBal1 === null && dec.ch.measuredArbTyreHz === null, 'not null');
});

section('ride height: not set, sanitize, per-record migration');
t('sanitize keeps null and clamps 0 to the 1 mm floor', () => {
  assert(M.sanitizeTune({ ch: { ...M.DEF_CH, rideHeightF: null }, fe: M.DEF_FE, dr: M.DEF_DR }).ch.rideHeightF === null, 'null not kept');
  assert(M.sanitizeTune({ ch: { ...M.DEF_CH, rideHeightF: 'x' }, fe: M.DEF_FE, dr: M.DEF_DR }).ch.rideHeightF === null, 'non-number not null');
  assert(M.sanitizeTune({ ch: { ...M.DEF_CH, rideHeightF: 0, rideHeightR: 0.12 }, fe: M.DEF_FE, dr: M.DEF_DR }).ch.rideHeightF === 0.001, '0 not clamped');
});
t('sanitize carries schemaV and cgHeightSet', () => {
  const c = M.sanitizeTune({ ch: { ...M.DEF_CH, schemaV: M.RH_SCHEMA, cgHeightSet: true }, fe: M.DEF_FE, dr: M.DEF_DR }).ch;
  assert(c.schemaV === M.RH_SCHEMA && c.cgHeightSet === true, JSON.stringify([c.schemaV, c.cgHeightSet]));
  const d = M.sanitizeTune({ ch: { ...M.DEF_CH, schemaV: undefined, cgHeightSet: undefined }, fe: M.DEF_FE, dr: M.DEF_DR }).ch;
  assert(d.schemaV === undefined && d.cgHeightSet === false, 'a pre-change record must stay unversioned: ' + JSON.stringify([d.schemaV, d.cgHeightSet]));
});
t('DEF_CH: not set, current schema, CG untouched', () => {
  assert(M.DEF_CH.rideHeightF === null && M.DEF_CH.rideHeightR === null, 'not null');
  assert(M.DEF_CH.schemaV === M.RH_SCHEMA && M.RH_SCHEMA === 2 && M.DEF_CH.cgHeightSet === false, 'schema/flag');
});
{
  const old = { ...M.DEF_CH, schemaV: undefined, rideHeightF: 0.13, rideHeightR: 0.12 };
  const mig = (ch, fe = M.DEF_FE) => M.migrateRideHeights(ch, fe);
  t('rh: MANUAL, no travel mode → null', () => assert(mig({ ...old, useRideHeightCG: false }).rideHeightF === null, 'kept'));
  t('rh: MANUAL in LANDING keeps', () => assert(mig({ ...old, useRideHeightCG: false }, { ...M.DEF_FE, dampingMode: 'landing' }).rideHeightF === 0.13, 'lost'));
  t('rh: MANUAL with only BOTTOM G\'s → null (it lay dormant under MANUAL, so the heights never shaped the tune)', () =>
    assert(mig({ ...old, useRideHeightCG: false }, { ...M.DEF_FE, rideStiffMode: 'bottomG' }).rideHeightF === null, 'kept, which wakes a stale target'));
  t('rh: a code in BOTTOM G\'s at legacy defaults keeps (the reader\'s default source ran it)', () =>
    assert(mig(Object.fromEntries(Object.entries(old).filter(([k]) => k !== 'useRideHeightCG')), { ...M.DEF_FE, rideStiffMode: 'bottomG' }).rideHeightF === 0.13, 'lost'));
  t('rh: RIDE HEIGHT keeps', () => assert(mig({ ...old, useRideHeightCG: true }).rideHeightF === 0.13, 'lost'));
  t('rh: MANUAL marks CG set, RIDE HEIGHT does not', () => {
    assert(mig({ ...old, useRideHeightCG: false }).cgHeightSet === true, 'MANUAL');
    assert(mig({ ...old, useRideHeightCG: true }).cgHeightSet === false, 'RIDE HEIGHT');
  });
  t('rh: migration writes the schema version', () => assert(mig({ ...old, useRideHeightCG: false }).schemaV === M.RH_SCHEMA, 'no schemaV'));
  const { useRideHeightCG, ...codeCh } = old;
  t('rh: code at legacy defaults, no travel mode → null', () => assert(mig(codeCh).rideHeightR === null, 'kept'));
  t('rh: code at legacy defaults in SHARED keeps', () => assert(mig(codeCh, { ...M.DEF_FE, rearHzMode: 'shared' }).rideHeightR === 0.12, 'lost'));
  t('rh: code with real heights keeps', () => assert(mig({ ...codeCh, rideHeightF: 0.2 }).rideHeightF === 0.2, 'lost'));
  t('rh: code carrying a CG marks it set', () => {
    assert(mig({ ...codeCh, cgHeight: 0.5 }).cgHeightSet === true, 'typed CG');
    assert(mig(codeCh).cgHeightSet === false, 'default CG');
  });
  t('migration is idempotent', () => {
    const once = mig({ ...old, useRideHeightCG: false });
    assert(JSON.stringify(mig(once)) === JSON.stringify(once), 'changed on a second run');
    const cur = { ...M.DEF_CH, rideHeightF: 0.2, rideHeightR: 0.2, useRideHeightCG: false };
    assert(mig(cur) === cur, 'a current record was rewritten');
  });
}

section('codec v2: ride height absent means not set; v1 codes keep theirs');
{
  const withVersion = (code, v) => btoa(atob(code).replace(/^\d+\|/, `${v}|`));
  const decodesOk = c => { try { M.decodeTune(c); return true; } catch { return false; } };
  // A v1 code as the old app wrote it: ride heights at their old default were omitted.
  const v1 = (ch = {}, fe = {}) => withVersion(M.encodeTune({ ...M.DEF_CH, ...ch }, { ...M.DEF_FE, ...fe }, M.DEF_DR), 1);
  const dec = c => M.sanitizeTune(M.decodeTune(c));
  t('CODEC_VERSION is 4; decode accepts 1, 2, 3 and 4 only', () => {
    assert(M.CODEC_VERSION === 4 && atob(M.encodeTune(M.DEF_CH, M.DEF_FE, M.DEF_DR)).startsWith('4|'), 'not 4');
    const c = M.encodeTune(M.DEF_CH, M.DEF_FE, M.DEF_DR);
    assert([1, 2, 3, 4, 5, 0].map(v => decodesOk(withVersion(c, v))).join() === 'true,true,true,true,false,false', 'wrong versions accepted');
    let msg = ''; try { M.decodeTune(withVersion(c, 5)); } catch (e) { msg = e.message; }
    assert(/Outdated or invalid/.test(msg), msg);
  });
  t('v1 code without 65/66, no travel mode → not set', () => assert(dec(v1()).ch.rideHeightF === null && dec(v1()).ch.rideHeightR === null, 'set'));
  t('v1 code without 65/66 in LANDING → 130/120', () => {
    const c = dec(v1({}, { dampingMode: 'landing' })).ch;
    assert(c.rideHeightF === 0.13 && c.rideHeightR === 0.12, JSON.stringify([c.rideHeightF, c.rideHeightR]));
  });
  t('v1 code without 65/66 in SHARED / EQUAL CATCH / BOTTOM G\'s → 130/120', () => {
    for (const fe of [{ rideRef: 'shared', rearHzMode: 'shared' }, { dampingMode: 'landing', bumpBalMode: 'catch' }, { rideStiffMode: 'bottomG' }])
      assert(dec(v1({}, fe)).ch.rideHeightF === 0.13, JSON.stringify(fe));
  });
  t('v1 code with real ride heights keeps them', () => assert(dec(v1({ rideHeightF: 0.2, rideHeightR: 0.19 })).ch.rideHeightR === 0.19, 'lost'));
  t('v1 chassis-only load uses the code\'s fe', () => {
    const local = { ch: { ...M.DEF_CH, rideHeightF: null, rideHeightR: null }, fe: { ...M.DEF_FE }, dr: { ...M.DEF_DR } };
    const out = M.mergeTune(local, dec(v1({}, { dampingMode: 'landing' })), { ch: true });
    assert(out.ch.rideHeightF === 0.13 && out.fe.dampingMode === M.DEF_FE.dampingMode, JSON.stringify([out.ch.rideHeightF, out.fe.dampingMode]));
  });
  t('v2 round-trip keeps null', () => {
    const c = dec(M.encodeTune({ ...M.DEF_CH }, M.DEF_FE, M.DEF_DR)).ch;
    assert(c.rideHeightF === null && c.schemaV === M.RH_SCHEMA, JSON.stringify([c.rideHeightF, c.schemaV]));
  });
  t('v2 keeps ride heights that equal the old defaults', () => {
    const c = dec(M.encodeTune({ ...M.DEF_CH, rideHeightF: 0.13, rideHeightR: 0.12 }, M.DEF_FE, M.DEF_DR)).ch;
    assert(c.rideHeightF === 0.13 && c.rideHeightR === 0.12, 'v2 heights were migrated away');
  });
  t('a code carrying id 4 marks CG set, v1 and v2', () => {
    assert(dec(v1({ cgHeight: 0.5 })).ch.cgHeightSet === true, 'v1');
    assert(dec(M.encodeTune({ ...M.DEF_CH, cgHeight: 0.5 }, M.DEF_FE, M.DEF_DR)).ch.cgHeightSet === true, 'v2');
    assert(dec(M.encodeTune(M.DEF_CH, M.DEF_FE, M.DEF_DR)).ch.cgHeightSet === false, 'default CG');
  });
  t('loading a chassis with a set CG brings it in force (MANUAL), and its flag', () => {
    const local = { ch: { ...M.DEF_CH, useRideHeightCG: true, cgHeightSet: false }, fe: { ...M.DEF_FE }, dr: { ...M.DEF_DR } };
    const out = M.mergeTune(local, dec(M.encodeTune({ ...M.DEF_CH, cgHeight: 0.5 }, M.DEF_FE, M.DEF_DR)), { ch: true });
    assert(out.ch.cgHeight === 0.5 && out.ch.cgHeightSet === true && out.ch.useRideHeightCG === false, JSON.stringify(out.ch));
    const kept = M.mergeTune(local, dec(M.encodeTune({ ...M.DEF_CH, cgHeight: 0.5 }, M.DEF_FE, M.DEF_DR)), { damp: true });
    assert(kept.ch.useRideHeightCG === true && kept.ch.cgHeightSet === false, 'touched without the chassis part');
  });
  t('decode run twice gives the same tune', () => {
    const c = v1({}, { dampingMode: 'landing' });
    const once = dec(c);
    assert(JSON.stringify(M.sanitizeTune(once)) === JSON.stringify(once), 'second pass changed it');
  });
}

section('persisted chassis: migrates on read, against the stored fe');
{
  const raw = { ...M.DEF_CH, rideHeightF: 0.13, rideHeightR: 0.12, useRideHeightCG: false };
  delete raw.schemaV; delete raw.cgHeightSet;
  const merged = { ...M.DEF_CH, ...raw };   // what usePersist's mergeDefaults hands repair
  t('repairCh: MANUAL, plain modes → not set', () => assert(M.repairCh(merged, raw, M.DEF_FE).rideHeightF === null, 'kept'));
  t('repairCh: MANUAL in LANDING keeps', () => assert(M.repairCh(merged, raw, { ...M.DEF_FE, dampingMode: 'landing' }).rideHeightF === 0.13, 'lost'));
  t('repairCh: MANUAL marks CG set', () => assert(M.repairCh(merged, raw, M.DEF_FE).cgHeightSet === true, 'flag'));
  t('repairCh: nothing stored is the default', () => assert(M.repairCh(M.DEF_CH, null, M.DEF_FE) === M.DEF_CH, 'touched'));
  t('repairCh: a current record is untouched', () => {
    const cur = { ...M.DEF_CH, rideHeightF: 0.2, rideHeightR: 0.2 };
    assert(JSON.stringify(M.repairCh(cur, cur, M.DEF_FE)) === JSON.stringify(cur), 'changed');
  });
  t('repairCh: twice is once', () => {
    const once = M.repairCh(merged, raw, M.DEF_FE);
    assert(JSON.stringify(M.repairCh(once, once, M.DEF_FE)) === JSON.stringify(once), 'changed');
  });
}

// ── PR 2 of the ride-height work: the static travel model. Old BOTTOM G's (id 64) and LANDING (id 84)
// targets convert so the tune prints as it did. tests/fixtures/travel-golden.json was made from the
// app before the change (tests/fixtures/make-travel-golden.js).
const GOLDEN = require('./fixtures/travel-golden.json');
const suOf = g => g === 'beamng' ? null : M.springUnit('lbin');
// App's load: one BOTTOM G's resolve on a fresh bottomGPrevRef, then the solve.
const resolveBG = (ch, fe) => {
  if (fe.rideStiffMode !== 'bottomG' || fe.rideBottomG == null) return fe;
  const rRef = M.feelToPhysics(ch, fe).rideRef ?? 'front';
  const rh_mm = rRef === 'rear' ? ch.rideHeightR * 1000 : rRef === 'shared' ? (ch.rideHeightF + ch.rideHeightR) / 2 * 1000 : ch.rideHeightF * 1000;
  const r = M.bottomGStep({ rh: null, rRef: null, dormant: false }, { wantsG: true, live: true, rRef, rh_mm,
    hzNow: M.rsToHz(fe.rideStiffness ?? M.DEF_FE.rideStiffness), target: fe.rideBottomG, rs: fe.rideStiffness, restoring: false });
  return r.patch ? { ...fe, ...r.patch } : fe;
};
const goldenKeyOf = (ch0, fe0, dr0) => {
  const ch = { ...M.DEF_CH, ...ch0 }, dr = { ...M.DEF_DR, ...dr0 };
  const fe = resolveBG(ch, { ...M.DEF_FE, ...fe0 });
  const tune = M.solveTune(ch, M.resolveFeEffective(ch, fe, dr.buildType, null), fe.gameMode, dr.buildType, null).tune;
  return M.printedTuneKey(ch, tune, fe.gameMode, suOf(fe.gameMode));
};
const loadCode = (code, current = { ch: M.DEF_CH, fe: M.DEF_FE, dr: M.DEF_DR }, sel = null) => {
  const d = M.decodeTune(code);
  const m = M.mergeTune(current, M.sanitizeTune(d), M.carriedSel(sel ?? Object.fromEntries(M.SHARE_PART_IDS.map(id => [id, true])), d.meta.carries));
  return m;
};
// EQUAL CATCH (the accepted exception): only the RIDE REF. axle's bump must hold.
const sameKey = (got, row) => {
  if (!row.catchRef) return got === row.key;
  const skip = row.catchRef === 'F' ? 7 : 6, a = got.split('|'), b = row.key.split('|');
  return a.every((v, i) => i === skip || v === b[i]);
};
// Builds whose printed bump the conversion moves, listed by golden note (a v1 copy of a code row
// shares its note plus " (v1 code)"). None is a 10..600% clamp: on this grid every conversion that
// would pass 600% had its old ζ pinned at 115, and still has. All are EQUAL CATCH on a FRONT ref at
// 10%, where the rear catches the drop at the 10% floor: catchZetas then scales both drops until the
// floored axle's catch is its target, so the old front bump was set by the rear's floor, and the rear
// has a different travel ratio. The accepted EQUAL CATCH exception (spec, PR 2), and KNOWN_ISSUES.
const CLAMPED = ['horizon', 'motorsport', 'beamng'].flatMap(g => ['default', 'light RWD', 'heavy FWD']
  .map(c => `${g} ${c} LANDING 10% front EQUAL CATCH`)).flatMap(n => [n, `${n} (v1 code)`]);
const goldenCheck = (kind, keyOf) => {
  const bad = [], clamped = [];
  for (const row of GOLDEN.filter(r => r.kind === kind)) {
    const got = keyOf(row);
    if (sameKey(got, row)) continue;
    (CLAMPED.includes(row.note) ? clamped : bad).push(`${row.note}: ${row.key} → ${got}`);
  }
  return { bad, clamped };
};

section('ARB AUTO: old codes and stored records print as before');
{
  // tests/fixtures/auto-golden.json: the tunes old AUTO (7 %/° of spring roll) printed, made from the
  // app before the redesign (tests/fixtures/make-auto-golden.js). Each converts to the AUTO offset
  // that prints the same (legacyAutoOffset); only one sitting on a stop of the slider (AUTO_OFFSET_MIN…MAX) may move.
  const AUTO_GOLDEN = require('./fixtures/auto-golden.json');
  const keyOfFe = (ch0, fe0, dr0) => {
    const ch = { ...M.DEF_CH, ...ch0 }, dr = { ...M.DEF_DR, ...dr0 }, fe = { ...M.DEF_FE, ...fe0 };
    const tune = M.solveTune(ch, M.resolveFeEffective(ch, fe, dr.buildType, null), fe.gameMode, dr.buildType, null).tune;
    return M.printedTuneKey(ch, tune, fe.gameMode, fe.gameMode === 'beamng' ? null : M.springUnit('lbin'));
  };
  const onStop = fe => fe.arbAutoOffset === M.AUTO_OFFSET_MIN || fe.arbAutoOffset === M.AUTO_OFFSET_MAX;
  // Where the springs depend on the share (Rear Hz MECH, CO-SOLVE) the solver reads it at two spring
  // pairs (the rear solve's and the final one), and the two curves can only agree at one: the tune
  // may move by one display step. NEUTRAL CANCEL on Rear Hz MECH is excluded: that solve jumps between
  // spring solutions as its inputs move, before this change too (1.755 → 1.76 Hz moved the old rear
  // spring 218 → 50 lb/in), so it has no offset to land on. KNOWN_ISSUES.md.
  const springsFollow = note => /rear MECH|CO-SOLVE/.test(note);
  const unstable = note => /NEUTRAL CANCEL/.test(note) && /rear MECH/.test(note);
  const STEP = { forza: [3, 3, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1], beamng: [1000, 1000, 1000, 1000, 100, 100, 100, 100] };
  const withinStep = (got, row) => {
    const tol = STEP[row.game === 'beamng' ? 'beamng' : 'forza'], a = got.split('|').map(Number), b = row.key.split('|').map(Number);
    return a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol[i] + 1e-9);
  };
  const autoSame = (got, row, fe) => got === row.key || onStop(fe) || unstable(row.note) || (springsFollow(row.note) && withinStep(got, row));
  const all = sel => Object.fromEntries(M.SHARE_PART_IDS.map(id => [id, sel]));
  t('every old AUTO code prints as it did', () => {
    const bad = [];
    for (const row of AUTO_GOLDEN.filter(r => r.kind === 'code')) {
      const d = M.decodeTune(row.code);
      const m = M.mergeTune({ ch: M.DEF_CH, fe: M.DEF_FE, dr: M.DEF_DR }, M.sanitizeTune(d), M.carriedSel(all(true), d.meta.carries));
      const got = keyOfFe(m.ch, m.fe, m.dr);
      if (!autoSame(got, row, m.fe)) bad.push(`${row.note}: ${row.key} → ${got} (offset ${m.fe.arbAutoOffset})`);
    }
    assert(bad.length === 0, `${bad.length} moved:\n       ` + bad.slice(0, 12).join('\n       '));
  });
  t('every old AUTO stored record prints as it did', () => {
    const store = {};
    globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
    const bad = [];
    for (const row of AUTO_GOLDEN.filter(r => r.kind === 'persisted')) {
      store.suspos_ch_v8 = JSON.stringify(row.ch); store.suspos_fe_v8 = JSON.stringify(row.fe); delete store.suspos_dr_v8;
      const ch = M.repairCh({ ...M.DEF_CH, ...row.ch }, row.ch, { ...M.DEF_FE, ...row.fe });
      const fe = M.repairFe({ ...M.DEF_FE, ...row.fe }, row.fe);
      const got = keyOfFe(ch, fe, M.DEF_DR);
      if (!autoSame(got, row, fe)) bad.push(`${row.note}: ${row.key} → ${got}`);
      if (fe.schemaV !== M.FE_SCHEMA) bad.push(`${row.note}: schemaV ${fe.schemaV}`);
    }
    assert(bad.length === 0, `${bad.length} moved:\n       ` + bad.slice(0, 12).join('\n       '));
  });
  t('old AUTO codes off Rear Hz MECH and CO-SOLVE print exactly as they did', () => {
    const bad = [];
    for (const row of AUTO_GOLDEN.filter(r => r.kind === 'code' && !springsFollow(r.note))) {
      const d = M.decodeTune(row.code);
      const m = M.mergeTune({ ch: M.DEF_CH, fe: M.DEF_FE, dr: M.DEF_DR }, M.sanitizeTune(d), M.carriedSel(all(true), d.meta.carries));
      const got = keyOfFe(m.ch, m.fe, m.dr);
      if (got !== row.key && !onStop(m.fe)) bad.push(`${row.note}: ${row.key} → ${got}`);
    }
    assert(bad.length === 0, `${bad.length} moved: ` + bad.slice(0, 8).join(' / '));
  });
  // The golden grid stops short of the stiffest springs, where old AUTO's 5 % floor needs the most
  // negative offset: (1 − s)·√(rsNat/rsSp) − 1 is lowest at HZ_MAX on a tall, narrow chassis. Every
  // one of those must convert inside the slider's range, to the offset whose share is old AUTO's.
  t('old AUTO on the stiffest springs converts inside the offset range, on any chassis', () => {
    const CHS = [{}, { cgHeight: 1.5, trackF: 1.0, trackR: 1.0 }, { frontBias: 30, cgHeight: 1.5, trackF: 1.0, trackR: 1.0 },
      { frontBias: 70, cgHeight: 1.5, trackF: 1.0, trackR: 1.0 }, { cgHeight: 0.2, trackF: 2.6, trackR: 2.6 }];
    const FES = [{}, { rearHzMode: 'independent', rearHzMan: M.HZ_MAX }];
    const bad = [];
    for (const chO of CHS) for (const feO of FES) for (const gameMode of ['horizon', 'beamng'])
      for (const hz of [3.5, 4.5, 5.0, M.HZ_MAX]) {
        const ch = { ...M.DEF_CH, ...chO }, fe = { ...M.DEF_FE, ...feO, gameMode, rideStiffness: hz };
        const o = M.legacyAutoOffset(ch, fe, M.DEF_DR);
        const { tune } = M.solveTune(ch, M.resolveFeEffective(ch, { ...fe, arbAutoOffset: o }, M.DEF_DR.buildType, null), gameMode, M.DEF_DR.buildType, null);
        const rsSp = tune.rsSpF + tune.rsSpR;
        const want = M.legacyAutoShare(M.rollMomentOf(ch) / rsSp * 180 / Math.PI), got = M.autoArbShare(ch, rsSp, o);
        if (!(o > M.AUTO_OFFSET_MIN) || Math.abs(got - want) > 1e-6)
          bad.push(`${JSON.stringify(chO)} ${JSON.stringify(feO)} ${gameMode} ${hz} Hz: offset ${o}, share ${got.toFixed(4)} want ${want.toFixed(4)}`);
      }
    assert(bad.length === 0, `${bad.length} off:\n       ` + bad.slice(0, 8).join('\n       '));
  });
  t('codec v4 round-trips arbAutoOffset', () => {
    assert(M.CODEC_VERSION === 4, `CODEC_VERSION ${M.CODEC_VERSION}`);
    const code = M.encodeTune(M.DEF_CH, { ...M.DEF_FE, arbAutoOffset: -12.345678 }, M.DEF_DR, 'pro');
    const d = M.decodeTune(code);
    assert(d.fe.arbAutoOffset === -12.345678, String(d.fe.arbAutoOffset));
    assert(M.SHARE_PARTS.find(p => p.id === 'arb').keys.includes('arbAutoOffset'), 'arbAutoOffset is not in the arb part');
  });
  t('only AUTO converts: a v3 SHARE % code gets no offset', () => {
    const v3 = btoa(atob(M.encodeTune(M.DEF_CH, { ...M.DEF_FE, arbMode: 'share', arbShareMan: 22 }, M.DEF_DR, 'pro')).replace(/^\d+\|/, '3|'));
    const d = M.decodeTune(v3);
    assert(d.fe.arbMode === 'share' && d.fe.arbAutoOffset === 0, JSON.stringify([d.fe.arbMode, d.fe.arbAutoOffset]));
  });
  t('a ride-only load of an old AUTO code keeps the reader\'s offset', () => {
    const row = AUTO_GOLDEN.find(r => r.kind === 'code');
    const d = M.decodeTune(row.code);
    const sel = { ...all(false), ride: true };
    const m = M.mergeTune({ ch: M.DEF_CH, fe: { ...M.DEF_FE, arbAutoOffset: -30 }, dr: M.DEF_DR }, M.sanitizeTune(d), M.carriedSel(sel, d.meta.carries));
    assert(m.fe.arbAutoOffset === -30, String(m.fe.arbAutoOffset));
  });
  t('repairFe: a schema-2 record converts AUTO once and keeps its BOTTOM G\'s', () => {
    const store = {};
    globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
    const raw = { gameMode: 'horizon', rideStiffMode: 'bottomG', rideBottomG: 2.4, arbMode: 'auto', schemaV: 2 };
    store.suspos_ch_v8 = JSON.stringify({ ...M.DEF_CH, rideHeightF: 0.13, rideHeightR: 0.12, schemaV: M.RH_SCHEMA });
    store.suspos_fe_v8 = JSON.stringify(raw);
    const r = M.repairFe({ ...M.DEF_FE, ...raw }, raw);
    assert(r.rideBottomG === 2.4 && r.schemaV === 3 && typeof r.arbAutoOffset === 'number', JSON.stringify([r.rideBottomG, r.schemaV, r.arbAutoOffset]));
    assert(M.repairFe(r, JSON.parse(JSON.stringify(r))) === r, 'converted twice');
  });
}

section('ARB AUTO offset: sanitizeTune');
t('sanitizeTune clamps arbAutoOffset to AUTO_OFFSET_MIN…MAX, missing → 0', () => {
  const at = v => M.sanitizeTune({ ch: M.DEF_CH, fe: { ...M.DEF_FE, arbAutoOffset: v }, dr: M.DEF_DR }).fe.arbAutoOffset;
  const got = [at(80), at(-80), at(undefined), at(-12.5)].join(',');
  assert(got === `${M.AUTO_OFFSET_MAX},${M.AUTO_OFFSET_MIN},0,-12.5`, got);
});

section('static travel model: old codes print as before');
t('every golden code prints as under PR 1', () => {
  const { bad, clamped } = goldenCheck('code', row => { const m = loadCode(row.code); return goldenKeyOf(m.ch, m.fe, m.dr); });
  assert(bad.length === 0, `${bad.length} moved:\n       ` + bad.slice(0, 12).join('\n       '));
  assert(clamped.length === CLAMPED.filter(n => GOLDEN.some(r => r.kind === 'code' && r.note === n)).length, `a listed clamp no longer moves: ${clamped.length}`);
});
t('64/84 are never written; 123/124 are', () => {
  const code = M.encodeTune({ ...M.DEF_CH, rideHeightF: 0.13, rideHeightR: 0.12 },
    { ...M.DEF_FE, rideStiffMode: 'bottomG', rideBottomG: 2.5, dampingMode: 'landing', landingPct: 120 }, M.DEF_DR, 'pro');
  const ids = atob(code).split('|').slice(2).map(p => +p.split(':')[0]);
  assert(!ids.includes(64) && !ids.includes(84), `retired id written: ${ids}`);
  assert(ids.includes(123) && ids.includes(124), `live id missing: ${ids}`);
  const d = M.decodeTune(code);
  assert(d.fe.rideBottomG === 2.5 && d.fe.landingPct === 120 && d.fe.schemaV === M.FE_SCHEMA, JSON.stringify([d.fe.rideBottomG, d.fe.landingPct, d.fe.schemaV]));
});
// A v2 code as PR 1 wrote it: ids 64/84 hold old-model values.
const oldCode = (ch, fe, v = 2) => {
  const body = atob(M.encodeTune({ ...M.DEF_CH, ...ch }, { ...M.DEF_FE, ...fe, rideBottomG: null, landingPct: M.DEF_FE.landingPct }, M.DEF_DR, 'pro'))
    .split('|').slice(2);
  if (fe.rideBottomG != null) body.push(`64:${fe.rideBottomG}`);
  if (fe.landingPct != null && fe.landingPct !== 75) body.push(`84:${fe.landingPct}`);
  return btoa([v, '~' + M.codecSum(body.join('|')), ...body].join('|'));
};
const RH = { rideHeightF: 0.13, rideHeightR: 0.12 };
t('old code: a soft rideBottomG below the new floor converts before the clamp', () => {
  for (const g of [0.4, 0.9]) {
    const got = M.decodeTune(oldCode(RH, { rideStiffMode: 'bottomG', rideBottomG: g })).fe.rideBottomG;
    assert(Math.abs(got - (g + 1)) < 1e-9, `${g} → ${got}`);
  }
});
t('old code: a tall-ride LANDING drop past 600% clamps there (the bump moves; KNOWN_ISSUES)', () => {
  const fe = M.decodeTune(oldCode({ rideHeightF: 0.30, rideHeightR: 0.30 }, { dampingMode: 'landing', landingPct: 400 })).fe;
  assert(fe.landingPct === 600, String(fe.landingPct));
});
t('old code: rideBottomG converts by +1 exactly', () => {
  for (const g of [1.2, 2, 3.37]) {
    const d = M.decodeTune(oldCode(RH, { rideStiffMode: 'bottomG', rideBottomG: g }));
    assert(d.fe.rideBottomG === g + 1, `${g} → ${d.fe.rideBottomG}`);
  }
});
t('old code with no old travel converts to the drop that pins 115', () => {
  const rows = GOLDEN.filter(r => r.kind === 'code' && r.soft);
  assert(rows.length > 0, 'no soft golden rows');
  for (const row of rows) {
    const m = loadCode(row.code), ch = { ...M.DEF_CH, ...m.ch }, fe = { ...M.DEF_FE, ...m.fe };
    const r = M.solveTune(ch, M.resolveFeEffective(ch, fe), fe.gameMode);
    const ref = M.landingRef(r.physics.rideRef, r.physics.frontHz, r.tune.rHzTarget ?? r.tune.rHz, ch);
    const z = M.landingBumpZeta(r.physics.landingDrop, ref.hz, ref.rh);
    assert(z.zeta === 115 && !z.reachable, `${row.note}: ζ ${z.zeta}`);
  }
});
t('old code without id 84 in LANDING converts the default 75', () => {
  const code = oldCode(RH, { dampingMode: 'landing', landingPct: 75 });
  assert(!atob(code).split('|').some(p => p.startsWith('84:')), 'carries 84');
  const d = M.decodeTune(code);
  const want = M.legacyLandingPct(M.sanitizeTune(d).ch, { ...M.sanitizeTune(d).fe, landingPct: 75 }, M.sanitizeTune(d).dr);
  assert(d.fe.landingPct !== 75 && Math.abs(d.fe.landingPct - want) < 1e-9, `${d.fe.landingPct} vs ${want}`);
});
t('a dampers-only load converts on the code\'s own chassis', () => {
  const code = oldCode({ ...RH, weight: 2400, frontBias: 45 }, { dampingMode: 'landing', landingPct: 40 });
  const d = M.decodeTune(code), s = M.sanitizeTune(d);
  const own = M.legacyLandingPct(s.ch, { ...s.fe, landingPct: 40, schemaV: undefined }, s.dr);
  const recv = { ch: { ...M.DEF_CH, rideHeightF: 0.2, rideHeightR: 0.2, weight: 4200 }, fe: { ...M.DEF_FE, dampingMode: 'landing' }, dr: M.DEF_DR };
  const other = M.legacyLandingPct(recv.ch, { ...recv.fe, landingPct: 40 }, recv.dr);
  const m = loadCode(code, recv, { damp: true });
  assert(Math.abs(m.fe.landingPct - own) < 1e-9 && Math.abs(own - other) > 1e-3, `${m.fe.landingPct} own ${own} receiver ${other}`);
});
t('migrateFeTargets is idempotent', () => {
  const ch = { ...M.DEF_CH, ...RH }, dr = M.DEF_DR;
  const fe = { ...M.DEF_FE, dampingMode: 'landing', landingPct: 40, rideStiffMode: 'bottomG', rideBottomG: 1.6, schemaV: undefined };
  const once = M.migrateFeTargets(fe, ch, dr), twice = M.migrateFeTargets(once, ch, dr);
  assert(once.schemaV === M.FE_SCHEMA && once.rideBottomG === 2.6 && once.landingPct !== 40, JSON.stringify(once));
  assert(twice === once, 'second pass changed it');
  const cur = { ...M.DEF_FE };
  assert(M.migrateFeTargets(cur, ch, dr) === cur && M.DEF_FE.schemaV === M.FE_SCHEMA && M.FE_SCHEMA === 3, 'a current fe moved');
});
t('legacyLandingPct: null outside LANDING or without ride heights', () => {
  assert(M.legacyLandingPct({ ...M.DEF_CH, ...RH }, M.DEF_FE, M.DEF_DR) === null, 'ratio mode');
  assert(M.legacyLandingPct(M.DEF_CH, { ...M.DEF_FE, dampingMode: 'landing' }, M.DEF_DR) === null, 'no ride heights');
});

section('static travel model: stored records convert once');
{
  // usePersist hands repair the record merged with DEF_* (v) and the stored one (raw), and the other
  // keys are read from localStorage. PR 1's write-back has already saved ch migrated (schemaV 2).
  const store = {};
  globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
  const persist = (ch, fe) => { store.suspos_ch_v8 = JSON.stringify(ch); store.suspos_fe_v8 = JSON.stringify(fe); delete store.suspos_dr_v8; };
  const loadFe = raw => M.repairFe({ ...M.DEF_FE, ...raw }, raw);
  t('every golden persisted record prints as under PR 1', () => {
    const bad = [];
    for (const row of GOLDEN.filter(r => r.kind === 'persisted')) {
      persist(row.ch, row.fe);
      const ch = M.repairCh({ ...M.DEF_CH, ...row.ch }, row.ch, { ...M.DEF_FE, ...row.fe });
      const got = goldenKeyOf(ch, loadFe(row.fe), M.DEF_DR);
      if (!sameKey(got, row) && !CLAMPED.includes(row.note)) bad.push(`${row.note}: ${row.key} → ${got}`);
    }
    assert(bad.length === 0, `${bad.length} moved:\n       ` + bad.slice(0, 12).join('\n       '));
  });
  t('repairFe converts an unversioned fe whatever the stored ch\'s version', () => {
    const fe = { gameMode: 'horizon', dampingMode: 'landing', landingPct: 40, rideStiffMode: 'bottomG', rideBottomG: 1.6 };
    persist({ ...M.DEF_CH, rideHeightF: 0.13, rideHeightR: 0.12, schemaV: M.RH_SCHEMA }, fe);
    const r = loadFe(fe);
    assert(r.schemaV === M.FE_SCHEMA && r.rideBottomG === 2.6 && r.landingPct > 40, JSON.stringify([r.schemaV, r.rideBottomG, r.landingPct]));
    const again = M.repairFe(r, JSON.parse(JSON.stringify(r)));
    assert(again === r, 'a converted fe converted again');
  });
  t('repairFe: nothing stored, or a current record, is left alone', () => {
    persist(M.DEF_CH, M.DEF_FE);
    assert(M.repairFe(M.DEF_FE, null) === M.DEF_FE, 'fresh install touched');
    const cur = { ...M.DEF_FE, rideStiffMode: 'bottomG', rideBottomG: 2.6 };
    assert(M.repairFe(cur, cur) === cur, 'current touched');
  });
  t('repairFe still repairs a bad gameMode', () => assert(M.repairFe({ ...M.DEF_FE, gameMode: 'nope' }, { gameMode: 'nope', schemaV: 2 }).gameMode === M.DEF_FE.gameMode, 'kept'));
  delete globalThis.localStorage;
}

section('RACE build type');
t('RACE round-trips a share code as build id 6', () => {
  const dr = { ...M.DEF_DR, buildType: 'race' };
  const out = M.sanitizeTune(M.decodeTune(M.encodeTune(M.DEF_CH, M.DEF_FE, dr, 'pro')));
  assert(out.dr.buildType === 'race', `read back ${out.dr.buildType}`);
});
t('the existing build ids are unchanged, and RACE is appended', () => {
  const field = M.CODEC_FIELDS.find(f => f.key === 'buildType');
  assert(field && field.id === 19, 'buildType is no longer id 19');
  assert(JSON.stringify(field.dec) === JSON.stringify(['street', 'track', 'drift', 'rally', 'offroad', 'drag', 'race']), JSON.stringify(field.dec));
  for (const [i, b] of field.dec.entries()) assert(field.enc[b] === i, `${b} encodes as ${field.enc[b]}, not ${i}`);
});
t('a build an app does not know reads as STREET (how an older app reads RACE)', () => {
  const out = M.sanitizeTune({ ch: M.DEF_CH, fe: M.DEF_FE, dr: { ...M.DEF_DR, buildType: 'hovercraft' } });
  assert(out.dr.buildType === 'street', `read ${out.dr.buildType}`);
});
t('RACE aligns as TRACK, with 0.5° more camber', () => {
  const tune = { fHz: 2.5, rHz: 2.6, rollDeg: 1.2 };
  for (const layout of ['FWD', 'RWD', 'AWD']) {
    const ch = { ...M.DEF_CH, layout };
    const tr = M.computeAlignment(ch, tune, layout, 'track'), rc = M.computeAlignment(ch, tune, layout, 'race');
    assert(Math.abs((rc.target.camberF - tr.target.camberF) + 0.5) < 1e-9 && Math.abs((rc.target.camberR - tr.target.camberR) + 0.5) < 1e-9, `${layout}: camber target`);
    for (const k of ['recToeF', 'recToeR', 'recCaster']) assert(rc[k] === tr[k], `${layout}: ${k} ${rc[k]} vs TRACK ${tr[k]}`);
  }
});

section('AWD split: id 128 and the applied split in id 28');
{
  // An old code: a new one with id 128 and the checksum taken out (a code without ~sum decodes
  // unchecked, as codes from before it did).
  const stripId = (code, id) => btoa(atob(code).split('|').filter(p => !p.startsWith(`${id}:`) && !p.startsWith('~')).join('|'));
  const awd = { ...M.DEF_CH, layout: 'AWD' }, other = { ...awd, frontBias: 60 };
  const drA = { ...M.DEF_DR, buildType: 'track', diffType: 'race', diffCenterOfs: 3, diffCenter: 50 };
  const code = M.encodeTune(awd, M.DEF_FE, drA, 'pro');
  const dec = M.decodeTune(code);
  t('128 round-trips', () => assert(dec.dr.diffCenterOfs === 3, `got ${dec.dr.diffCenterOfs}`));
  t('28 carries the applied split under AUTO', () => assert(dec.dr.diffCenter === M.autoCenterOf(awd, drA), `got ${dec.dr.diffCenter}`));
  t('128 is written at 0 too', () => {
    const z = M.decodeTune(M.encodeTune(awd, M.DEF_FE, { ...drA, diffCenterOfs: 0 }, 'pro')).dr.diffCenterOfs;
    assert(z === 0, `got ${z}`);
  });
  t('MANUAL sends its typed split in 28', () => {
    const d = M.decodeTune(M.encodeTune(awd, M.DEF_FE, { ...drA, diffManual: true, diffCenter: 30 }, 'pro'));
    assert(d.dr.diffCenter === 30, `got ${d.dr.diffCenter}`);
  });
  // An old code that carried 72 in 28.
  const old72 = M.sanitizeTune(M.decodeTune(btoa(atob(stripId(code, 128)).replace(/\|28:[^|]*/, '') + '|28:72')));
  t('absent 128 decodes to null', () => assert(old72.dr.diffCenterOfs === null, `got ${old72.dr.diffCenterOfs}`));
  t('old code, DRIVETRAIN alone on another car: applies its 28', () => {
    const merged = M.mergeTune({ ch: other, fe: M.DEF_FE, dr: M.DEF_DR }, old72, { dr: true });
    assert(M.autoCenterOf(merged.ch, merged.dr) === 72, `applies ${M.autoCenterOf(merged.ch, merged.dr)}`);
    assert(typeof merged.dr.diffCenterOfs === 'number', 'not converted to a nudge');
  });
  t('a new code, DRIVETRAIN alone on another car: keeps the distance from REC', () => {
    const merged = M.mergeTune({ ch: other, fe: M.DEF_FE, dr: M.DEF_DR }, M.sanitizeTune(dec), { dr: true });
    assert(merged.dr.diffCenterOfs === 3, `got ${merged.dr.diffCenterOfs}`);
  });
  const mine2 = { ch: awd, fe: M.DEF_FE, dr: drA };
  t('same as yours: a new code of my own tune', () => assert(!M.partDiffers(mine2, M.sanitizeTune(dec), 'dr'), 'reported different'));
  t('same as yours: an old code of my own tune', () =>
    assert(!M.partDiffers(mine2, M.sanitizeTune(M.decodeTune(stripId(code, 128))), 'dr'), 'reported different'));
  t('a different split differs', () =>
    assert(M.partDiffers(mine2, M.sanitizeTune(M.decodeTune(M.encodeTune(awd, M.DEF_FE, { ...drA, diffCenterOfs: 5 }, 'pro'))), 'dr'), 'reported same'));
}

section('AWD split: a stored tune from before diffCenterOfs');
{
  const awd = { ...M.DEF_CH, layout: 'AWD', frontBias: 60 };
  const withStore = (store, fn) => {
    globalThis.localStorage = { getItem: k => (k in store ? JSON.stringify(store[k]) : null) };
    try { return fn(); } finally { delete globalThis.localStorage; }
  };
  t('a stored AUTO tune applies the same split after the update', () => withStore(
    { suspos_ch_v8: awd, suspos_dr_v8: { buildType: 'track', diffCenter: 72 } }, () => {
      const d = M.migrateCenterOfs({ ...M.DEF_DR, buildType: 'track', diffCenter: 72 });
      assert(typeof d.diffCenterOfs === 'number', 'not converted');
      assert(M.autoCenterOf(awd, d) === 72, `applies ${M.autoCenterOf(awd, d)}`);
    }));
  t('a stored MANUAL tune: back to AUTO gives the split AUTO gave before', () => withStore(
    { suspos_ch_v8: awd, suspos_dr_v8: { buildType: 'track', diffManual: true, diffCenter: 30 } }, () => {
      const d = M.migrateCenterOfs({ ...M.DEF_DR, buildType: 'track', diffManual: true, diffCenter: 30 });
      assert(M.autoCenterOf(awd, { ...d, diffManual: false }) === 45, `applies ${M.autoCenterOf(awd, { ...d, diffManual: false })}`);
    }));
  t('a stored tune that has the field, or none stored, is left alone', () => {
    const cur = { ...M.DEF_DR, diffCenterOfs: 4 };
    withStore({ suspos_dr_v8: { diffCenterOfs: 4 } }, () => assert(M.migrateCenterOfs(cur) === cur, 'rewritten'));
    withStore({}, () => assert(M.migrateCenterOfs(M.DEF_DR) === M.DEF_DR, 'a fresh install rewritten'));
  });
}

section('SHARE always writes the chassis');
{
  const modal = slice('{/* DATA MODAL', '{/* LOAD CODE */}');
  t('the INCLUDE list has no CHASSIS row', () =>
    assert(!/\{key:'ch',label:'CHASSIS'/.test(modal), 'a CHASSIS tick is still offered'));
  t('the code always carries the chassis bit', () =>
    assert(/const shareCarries=CARRY_BIT\.ch\|/.test(modal), 'shareCarries does not start from CARRY_BIT.ch'));
  t('a chassis + FEEL code offers the chassis and not the drivetrain', () => {
    const c = M.decodeTune(M.encodeTune(M.DEF_CH, M.DEF_FE, M.DEF_DR, 'pro', M.CARRY_BIT.ch | M.CARRY_BIT.fe)).meta.carries;
    assert(M.partCarried(c, 'ch') === true, 'chassis not carried');
    assert(M.partCarried(c, 'dr') === false, 'drivetrain carried');
  });
}

section('tier gating (tierOpen)');
{
  const seen = (b, i, p) => ({ beginner: b, intermediate: i, pro: p });
  const T = ['beginner', 'intermediate', 'pro'];
  const opens = (at, s) => T.filter(m => M.tierOpen(m, at, s)).join();
  t('RESET with Tutorials ticked never locks the tier you are on, or one below it', () => {
    assert(opens('pro', seen(false, false, false)) === T.join(), 'on PRO');
    assert(opens('intermediate', seen(false, false, false)) === 'beginner,intermediate', 'on INT');
    assert(opens('beginner', seen(false, false, false)) === 'beginner', 'on BEG');
  });
  t('after the reload that reopens the current guide, the same tiers stay open', () => {
    assert(opens('pro', seen(false, false, true)) === T.join(), 'on PRO');
    assert(opens('intermediate', seen(false, true, false)) === T.join(), 'on INT');
  });
  t('a higher tier still needs the guide below it', () => {
    assert(opens('beginner', seen(true, false, false)) === 'beginner,intermediate', 'BEG guide seen');
    assert(opens('beginner', seen(true, true, false)) === T.join(), 'INT guide seen');
  });
}

section('saved modes checked on load (repairFe, repairCh, repairDr, repairUiMode)');
{
  // localStorage as the repairs' migrations read it, holding just these records.
  const withStore = (rec, fn) => {
    const old = global.localStorage;
    global.localStorage = { getItem: k => k in rec ? JSON.stringify(rec[k]) : null, setItem: () => {} };
    try { return fn(); } finally { global.localStorage = old; }
  };
  const DEF = { ch: M.DEF_CH, fe: M.DEF_FE, dr: M.DEF_DR };
  const KEY = { ch: 'suspos_ch_v8', fe: 'suspos_fe_v8', dr: 'suspos_dr_v8' };
  const FIX = { ch: M.repairCh, fe: M.repairFe, dr: M.repairDr };
  const load = (g, raw) => withStore({ [KEY[g]]: raw }, () => FIX[g]({ ...DEF[g], ...raw }, raw));
  const current = { ch: { ...M.DEF_CH }, fe: { ...M.DEF_FE }, dr: { ...M.DEF_DR } };

  t('every enum a share code carries is checked on load too', () => {
    const missing = M.CODEC_FIELDS.filter(f => f.dec && DEF[f.group] && f.key in DEF[f.group]
      && !M.PERSISTED_MODES[f.group][f.key]).map(f => `${f.group}.${f.key}`);
    assert(!missing.length, `unchecked: ${missing}`);
  });
  t('a bad saved mode falls back to its default, and the rest of the record is kept', () => {
    for (const g of ['ch', 'fe', 'dr']) for (const k of Object.keys(M.PERSISTED_MODES[g])) for (const bad of ['', 'nope', null, 3]) {
      if (k === 'alignBase' && bad === null) continue;   // null is a record from before it: its own build (tests-align-base.js)
      const raw = { ...current[g], [k]: bad, mark: 'kept' };
      const r = load(g, raw);
      assert(r[k] === DEF[g][k], `${g}.${k}: ${JSON.stringify(bad)} became ${JSON.stringify(r[k])}`);
      assert(r.mark === 'kept', `${g}.${k}: lost the rest`);
    }
  });
  t('every value a control accepts survives, and a good record comes back as the same object', () => {
    for (const g of ['ch', 'fe', 'dr']) {
      // A MANUAL mode is kept only with its values (tests-manual.js has the ones without).
      const typed = g === 'fe' ? { rideManF: 400, rideManR: 300, rebManF: 6, rebManR: 4, bumpManF: 3, bumpManR: 2 } : {};
      for (const [k, ok] of Object.entries(M.PERSISTED_MODES[g])) for (const v of ok)
        assert(load(g, { ...current[g], ...typed, [k]: v })[k] === v, `${g}.${k}: ${v} was replaced`);
      const good = withStore({ [KEY[g]]: current[g] }, () => FIX[g](current[g], current[g]) === current[g]);
      assert(good, `${g}: a good record was rebuilt`);
    }
  });
  t('legacy values later migrations still read are kept', () => {
    assert(load('fe', { ...current.fe, arbBalMode: 'man' }).arbBalMode === 'man', "arbBalMode 'man'");
    assert(load('fe', { ...current.fe, arbBalMode: 'manual' }).arbBalMode === 'manual', "arbBalMode 'manual'");
    assert(load('fe', { ...current.fe, arbBalTargetMode: 'manual' }).arbBalTargetMode === 'manual', "arbBalTargetMode 'manual'");
    const s = load('fe', { ...current.fe, settleMode: true, settleBias: 12 });
    assert(s.settleMode === true && s.settleBias === 12, 'Settle Sync');
  });
  t('the check runs after the version conversion: an old record with a bad mode still converts', () => {
    const { schemaV, ...old } = current.fe;
    const r = load('fe', { ...old, rideRef: 'nope', rideBottomG: 1.5 });
    assert(r.schemaV === M.FE_SCHEMA && r.rideBottomG === 2.5 && r.rideRef === 'front', JSON.stringify([r.schemaV, r.rideBottomG, r.rideRef]));
  });
  t('a bad saved tier is Beginner; a good one is kept', () => {
    for (const bad of ['', 'expert', null, 2]) assert(M.repairUiMode(bad) === 'beginner', `${bad}`);
    for (const m of ['beginner', 'intermediate', 'pro']) assert(M.repairUiMode(m) === m, m);
  });
}

section('codes with MANUAL springs and dampers off');

// Recorded from index.html at b7212da, the commit before MANUAL. A code is permanent once shared, so
// these move only with a deliberate codec change.
{
  const tune = (ch, fe, dr) => ({ ch: { ...M.DEF_CH, ...ch }, fe: { ...M.DEF_FE, ...fe }, dr: { ...M.DEF_DR, ...dr } });
  const FIXED = {
    'DEF': [mine(), 'NHx+MWhkcmF4dXwyODo2NHw3NzoyfDEyODow'],
    'theirs': [theirs(), 'NHx+bDgzOWxnfDE6MzEwMHwyOjU4fDU6MS42Mnw3OjIuMzV8ODoxMnw5OjEyMHwxMjowLjU1fDEzOjYyfDE1OjJ8MTc6NDB8MTk6MXwyMjo1NXwyODo2M3wzMjoxLjA4fDMzOjd8MzQ6MjQ1fDM2OjQwfDQzOjY1fDU1OjB8NTg6MC44NXw2MjoxfDc3OjJ8MTI4OjA='],
    'theirs, FEEL only': [theirs(), 'NHx+MWUyanhsbHwxOjMxMDB8Mjo1OHw1OjEuNjJ8NzoyLjM1fDg6MTJ8OToxMjB8MTI6MC41NXwxMzo2MnwxNToyfDE3OjQwfDE5OjF8MjI6NTV8Mjg6NjN8MzI6MS4wOHwzMzo3fDM0OjI0NXwzNjo0MHw0Mzo2NXw1NTowfDU4OjAuODV8NjI6MXw3NzoyfDg1OjJ8MTI4OjA=', M.CARRY_BIT.fe],
    'Horizon MAN bars': [horizonMan(), 'NHx+bGhuZWJxfDE1OjR8Mjg6NjR8NDc6MTJ8Nzc6MnwxMjg6MA=='],
    'BeamNG MAN bars': [beamngMan(), 'NHx+cXZmbzk5fDEwOjJ8MTU6NHwyODo2NHw0Njo0ODAwMHw0NzozMDAwMHw3NzoyfDEyODow'],
    'SPRING SPLITS': [tune(splitCh()), 'NHx+OWhyaXJhfDI4OjY0fDYwOjF8NjE6MC41MXw3MjozLjV8NzM6MXw3NDo1ODJ8NzU6MC41MXw3NjozLjV8Nzc6MnwxMjg6MHwxMTY6Mi41fDExNzo0LjV8MTE4OjAuN3wxMTk6NC41fDEyMDoyLjV8MTIxOjAuMzN8MTIyOjQuNzU='],
    "BOTTOM G's, SETTLE TIME and LANDING": [tune(RH, { rideStiffMode: 'bottomG', rideBottomG: 3.1, dampCharMode: 'settle', settleTarget: 0.6,
      dampingMode: 'landing', landingPct: 120, bumpBalMode: 'catch', bumpDampingBias: -8, arbBalMode: 'coSolve', rearHzMode: 'mech' }), 'NHx+MW4xNGNzY3wxMToyfDI4OjY0fDMwOjN8NDE6Mnw1MDowLjZ8NTE6MXwxMjQ6MTIwfDYzOjF8MTIzOjMuMXw2NTowLjEzfDY2OjAuMTJ8Nzc6Mnw4Njo1fDg3Oi04fDEyODow'],
  };
  // Recorded before id 137 (alignBase), which every code now writes: without that pair, checksum redone, a
  // code must still be the recorded one, so adding the id moved nothing else.
  const less137 = code => {
    const [v, , ...ps] = atob(code).split('|'), rest = ps.filter(p => !p.startsWith('137:'));
    assert(rest.length === ps.length - 1, 'a code should carry id 137 once');
    return btoa([v, '~' + M.codecSum(rest.join('|')), ...rest].join('|'));
  };
  for (const [name, [x, want, carries]] of Object.entries(FIXED)) t(`${name}: the same code, byte for byte`, () => {
    const got = less137(codeOf(x, carries));
    assert(got === want, `got ${got} (${atob(got)}), want ${want} (${atob(want)})`);
  });
  t('600 random tunes: the same codes', () => {
    const codes = require('./fixtures/manual-golden.json').map(r => less137(codeOf(tune(r.ch, r.fe))));
    const sum = require('crypto').createHash('sha256').update(codes.join('\n')).digest('hex');
    assert(codes.length === 600 && sum === '64d749f6a54ca8646891a3994ccd0dbc4ef548a47eb71b8b1743c53953805697', `${codes.length} codes, sha256 ${sum}`);
  });
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
