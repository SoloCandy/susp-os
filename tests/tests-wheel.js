// SUSP.OS — ARB Stiffness 1-WHEEL % (one-wheel coupling cap) tests
// Run with: node tests/tests-wheel.js
// No dependencies required.
//
// LIKE tests-balance.js, THIS FILE READS index.html — it lifts the real solver out of the app rather
// than mirroring it. docs/PHYSICS.md "ARB 1-WHEEL: one-wheel coupling" has the model:
//   r = rsAb / (2·rsSp) per axle, one-wheel Hz = Hz·√(1+r),
//   budget = the largest B (first crossing) whose split keeps rsAbF ≤ 2r·rsSpF and rsAbR ≤ 2r·rsSpR.
//
// 1. Golden — the four roll-priced modes and MAN under every Balance Mode print bit-identically to
//    the commit before this mode (tests/fixtures/arb-golden.json): pulling the split out of
//    computeTune (arbSplitOf) must move nothing. Re-recorded when ARB Bias became a Mech Balance
//    step, with every bias-0 row printing as before (make-arb-golden.js says how).
// 2. r per axle from solved values, and the derivation's calibration points.
// 3. The cap — binds FRONT, REAR or BOTH; at B_cap every axle is under it and just past it the
//    reported axle breaks it; closed form = scan; monotone in r.
// 4. r = 0 is SHARE 0%'s vanishing-budget path, unchanged.
// 5. Balance Target — the cap is a ceiling growth cannot cross; the reach note names it.
// 6. Mode-switch seed holds the printed tune; codec round-trip of the mode and id 126.
// 7. Forza FLOOR — flagged exactly when the 1-click floor beats the cap.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { CASES, load, solveCase } = require('./fixtures/arb-golden-cases.js');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const M = load(src);

let pass = 0, fail = 0;
const t = (name, fn) => {
  try { fn(); pass++; console.log(`  ✓  ${name}`); }
  catch (e) { fail++; console.log(`  ✗  ${name}\n       ${e.message}`); }
};
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };

console.log('\n1. Golden: existing Stiffness and Balance Modes unchanged');
t(`${CASES.length} solves print and hash as on the commit before 1-WHEEL %`, () => {
  const gold = require('./fixtures/arb-golden.json');
  ok(gold.length === CASES.length, `fixture has ${gold.length} rows, case grid ${CASES.length}`);
  const bad = [];
  CASES.forEach((c, i) => {
    const s = solveCase(M, c), g = gold[i];
    ok(g.note === c.note, `row ${i}: fixture "${g.note}" vs case "${c.note}"`);
    const h = crypto.createHash('sha1').update(s.json).digest('hex').slice(0, 16);
    if (s.key !== g.key || h !== g.hash) bad.push(`${c.note}: key ${s.key} vs ${g.key}${h !== g.hash ? ' (tune hash differs)' : ''}`);
  });
  ok(!bad.length, `${bad.length} moved, first: ${bad.slice(0, 3).join(' | ')}`);
});

// The rest reads the new mode's own functions, which the golden loader (made to load the commit
// before them) does not name.
const slice = (a, b) => {
  const i = src.indexOf(a), j = src.indexOf(b, i);
  if (i < 0 || j < 0) throw new Error(`index.html slice failed: "${a}" .. "${b}"`);
  return src.slice(i, j);
};
const W = new Function('localStorage',
  slice('// ── colour meanings ──', 'const arbRowMeta=') + '\n' +
  slice('const DEF_CH=', 'const BRAKE_BIAS_SCALE=') + '\n' +
  slice('const GAME_MODE_ENC=', 'const CODEC_FIELDS=') + '\n' +
  slice('const CODEC_FIELDS=', 'const useTwoTap=') +
  slice('const mechReachParts=', 'const HandlingVerdict=') +
  '\nreturn{arbSplitOf,arbCapBudget,wheelCouplingOf,DEF_CH,DEF_FE,DEF_DR,solveTune,resolveFeEffective,printedTuneKey,springUnit,' +
  'switchSeed,encodeTune,decodeTune,sanitizeTune,mergeTune,carriedSel,SHARE_PART_IDS,CODEC_FIELDS,ARB_MODE_DEC,arbClickRsOf,GAME_LIMITS,mechReachParts};')({ getItem: () => null });

// A split context as computeTune's arbSplit builds it, for the pure tests.
const SPLITS = [];
for (const [rsSpF, rsSpR] of [[60000, 50000], [40000, 70000], [90000, 30000]]) {
  for (const rF of [0, 0.3, 0.5, 0.8, 1]) SPLITS.push({ kind: 'fixed', rsSpF, rsSpR, rFixed: rF, nf0: 0.5 });
  SPLITS.push({ kind: 'equal', rsSpF, rsSpR, rFixed: 0.45, nf0: 0.5 });
  for (const nf0 of [0.45, 0.58]) SPLITS.push({ kind: 'cancel', rsSpF, rsSpR, rFixed: 1 - nf0, nf0 });
  for (const K of [0.6, 1, 1.6]) SPLITS.push({ kind: 'mech', rsSpF, rsSpR, rFixed: 0.45, nf0: 0.5, K });
  // ARB Bias wraps a mode's bias-0 spec and steps its balance by d (roll-stiffness space).
  for (const base of [{ kind: 'fixed', rFixed: 0.45 }, { kind: 'equal', rFixed: 0.45 }, { kind: 'cancel', rFixed: 0.42, nf0: 0.58 }])
    for (const d of [-0.06, 0.06])
      SPLITS.push({ kind: 'bias', rsSpF, rsSpR, rFixed: base.rFixed, d, base: { ...base, rsSpF, rsSpR, nf0: base.nf0 ?? 0.5 } });
}
const label = s => `${s.kind}${s.kind === 'bias' ? `(${s.base.kind}) d ${s.d}` : ''} F${s.rsSpF / 1000}k R${s.rsSpR / 1000}k${s.kind === 'fixed' ? ` rF ${s.rFixed}` : ''}${s.kind === 'mech' ? ` K ${s.K}` : ''}${s.kind === 'cancel' ? ` nf0 ${s.nf0}` : ''}`;
const bars = (B, s) => { const rF = W.arbSplitOf(B, s).rF; return [B * (1 - rF), B * rF]; };
const RS = [0.02, 0.05, 0.1, 0.2, 0.3, 0.5];

console.log('\n3. The cap: largest first-crossing budget under the active split');
t('both axles at or under 2r·rsSp at B_cap, and every budget below it too', () => {
  for (const s of SPLITS) for (const r of RS) {
    const { B } = W.arbCapBudget(r, s), cF = 2 * r * s.rsSpF, cR = 2 * r * s.rsSpR;
    for (let i = 1; i <= 200; i++) {
      const [f, rr] = bars(B * i / 200, s);
      ok(f <= cF * (1 + 1e-9) && rr <= cR * (1 + 1e-9), `${label(s)} r ${r}: B ${B.toFixed(1)} at ${i}/200 gives F ${f.toFixed(1)}/${cF.toFixed(1)} R ${rr.toFixed(1)}/${cR.toFixed(1)}`);
    }
  }
});
t('just past B_cap the reported binding axle breaks its cap (or B_cap is the 2r·rsSp ceiling)', () => {
  for (const s of SPLITS) for (const r of RS) {
    const { B, bind } = W.arbCapBudget(r, s), cF = 2 * r * s.rsSpF, cR = 2 * r * s.rsSpR;
    ok(['F', 'R', 'both'].includes(bind), `${label(s)} r ${r}: bind ${bind}`);
    if (Math.abs(B - (cF + cR)) < 1e-6 * (cF + cR)) { ok(bind === 'both', `${label(s)} r ${r}: at the ceiling bind is ${bind}`); continue; }
    const [f, rr] = bars(B * 1.001, s);
    if (bind !== 'R') ok(f > cF, `${label(s)} r ${r}: bind ${bind} but F ${f} ≤ ${cF} past B_cap`);
    if (bind !== 'F') ok(rr > cR, `${label(s)} r ${r}: bind ${bind} but R ${rr} ≤ ${cR} past B_cap`);
  }
});
t('a fixed split has the closed form B = 2r·min(rsSpF/(1−rF), rsSpR/rF)', () => {
  for (const s of SPLITS.filter(x => x.kind === 'fixed')) for (const r of RS) {
    const want = Math.min(s.rFixed < 1 ? 2 * r * s.rsSpF / (1 - s.rFixed) : Infinity, s.rFixed > 0 ? 2 * r * s.rsSpR / s.rFixed : Infinity);
    const { B, bind } = W.arbCapBudget(r, s);
    ok(Math.abs(B - want) <= 1e-9 * want, `${label(s)} r ${r}: B ${B} vs ${want}`);
    const wantBind = s.rFixed === 0 ? 'F' : s.rFixed === 1 ? 'R' : Math.abs(s.rsSpF / (1 - s.rFixed) - s.rsSpR / s.rFixed) < 1e-9 * s.rsSpF ? 'both'
      : s.rsSpF / (1 - s.rFixed) < s.rsSpR / s.rFixed ? 'F' : 'R';
    ok(bind === wantBind, `${label(s)} r ${r}: bind ${bind} vs ${wantBind}`);
  }
});
t('EQUAL ROLL with ARB Bias centred binds BOTH at B = 2r·rsSp; off centre one axle binds', () => {
  for (const s of SPLITS.filter(x => x.kind === 'equal' || (x.kind === 'bias' && x.base.kind === 'equal'))) for (const r of RS) {
    const { B, bind } = W.arbCapBudget(r, s), rsSp = s.rsSpF + s.rsSpR;
    if (s.kind === 'equal') {
      ok(bind === 'both', `${label(s)} r ${r}: bind ${bind}`);
      ok(Math.abs(B - 2 * r * rsSp) <= 1e-9 * rsSp, `${label(s)} r ${r}: B ${B} vs ${2 * r * rsSp}`);
    } else ok(bind === (s.d > 0 ? 'R' : 'F'), `${label(s)} r ${r}: binds ${bind}`);
  }
});
t('each axle binds in turn across the cases (F, R and BOTH all occur)', () => {
  const seen = new Set();
  for (const s of SPLITS) for (const r of RS) seen.add(W.arbCapBudget(r, s).bind);
  for (const b of ['F', 'R', 'both']) ok(seen.has(b), `never binds ${b}`);
});
t('B_cap never falls as r rises', () => {
  for (const s of SPLITS) {
    let prev = 0;
    for (let r = 0; r <= 0.5 + 1e-12; r += 0.005) {
      const { B } = W.arbCapBudget(r, s);
      ok(B >= prev * (1 - 1e-12), `${label(s)}: B ${B} at r ${r.toFixed(3)} < ${prev}`);
      prev = B;
    }
  }
});
t('r = 0 (or no springs on an axle) gives no budget', () => {
  for (const s of SPLITS) {
    const z = W.arbCapBudget(0, s);
    ok(z.B === 0 && z.bind === null, `${label(s)}: r 0 gives ${JSON.stringify(z)}`);
    ok(W.arbCapBudget(0.1, { ...s, rsSpF: 0 }).B === 0, `${label(s)}: no front springs`);
  }
});

// ── the mode in the solver ──
const GAMES = ['horizon', 'motorsport', 'beamng'];
const CARS = [
  ['default', {}],
  ['tall narrow', { cgHeight: 0.62, trackF: 1.42, trackR: 1.40, frontBias: 58 }],
  ['light', { weight: 2100, frontBias: 52 }],
];
const BALS = [
  ['WEIGHT', { arbBalMode: 'weight' }],
  ['WEIGHT bias 30', { arbBalMode: 'weight', arbBias: 30 }],
  ['CHASSIS', { arbBalMode: 'chassis' }],
  ['NEUTRAL CANCEL', { arbBalMode: 'neutral' }],
  ['NEUTRAL CANCEL bias -30', { arbBalMode: 'neutral', arbBias: -30 }],
  ['NEUTRAL EQUAL', { arbBalMode: 'neutral', arbNeutralEqual: true }],
  ['NEUTRAL EQUAL bias 20', { arbBalMode: 'neutral', arbNeutralEqual: true, arbBias: 20 }],
  ['MECH', { arbBalMode: 'mech', arbBalTarget: 0 }],
  ['MECH +0.06', { arbBalMode: 'mech', arbBalTarget: 0.06 }],
  ['CO-SOLVE', { arbBalMode: 'coSolve', arbBalTarget: 0 }],
];
const RIDES = [['1.5 Hz', { rideStiffness: 1.5 }], ['2.8 Hz ×1.15', { rideStiffness: 2.8, rearHzMode: 'multiplier', rearHzMult: 1.15 }]];
const suOf = g => g === 'beamng' ? null : W.springUnit('lbin');
const solve = (chO, feO) => {
  const ch = { ...W.DEF_CH, ...chO }, fe = { ...W.DEF_FE, ...feO };
  const r = W.solveTune(ch, W.resolveFeEffective(ch, fe, W.DEF_DR.buildType, null), fe.gameMode, W.DEF_DR.buildType, null);
  return { ch, fe, ...r, key: W.printedTuneKey(ch, r.tune, fe.gameMode, suOf(fe.gameMode)) };
};
const each = fn => { for (const game of GAMES) for (const [cn, co] of CARS) for (const [bn, bo] of BALS) for (const [rn, ro] of RIDES) fn(game, co, { gameMode: game, ...bo, ...ro }, `${game} ${cn} ${bn} ${rn}`); };

console.log('\n2. r per axle from solved values, and the derivation\'s calibration');
t('the tune reports r = rsAb/(2·rsSp) per axle and one-wheel Hz = Hz·√(1+r), in every Stiffness Mode', () => {
  each((game, co, fo, note) => {
    for (const arbMode of ['auto', 'share', 'wheel']) {
      const { tune } = solve(co, { ...fo, arbMode, arbShareMan: 25, arbWheelMan: 12 });
      const w = tune.arbWheel;
      ok(w, `${note} ${arbMode}: no tune.arbWheel`);
      ok(w.rF === tune.rsAbF / (2 * tune.rsSpF) && w.rR === tune.rsAbR / (2 * tune.rsSpR), `${note} ${arbMode}: r ${w.rF}/${w.rR}`);
      ok(Math.abs(w.hzF - tune.fHz * Math.sqrt(1 + w.rF)) < 1e-12 && Math.abs(w.hzR - tune.rHz * Math.sqrt(1 + w.rR)) < 1e-12, `${note} ${arbMode}: one-wheel Hz`);
    }
  });
});
t('calibration: bars 15% / 40% of roll stiffness split as the springs are gives r = 0.0882 / 0.3333 (pre-click)', () => {
  for (const game of GAMES) for (const [cn, co] of CARS) for (const [share, want] of [[15, 0.15 / 0.85 / 2], [40, 0.4 / 0.6 / 2]]) {
    const { tune } = solve(co, { gameMode: game, arbMode: 'share', arbShareMan: share, arbBalMode: 'neutral', arbNeutralEqual: true });
    const pre = tune.arbBudget / (2 * (tune.rsSpF + tune.rsSpR));   // EQUAL ROLL: both axles carry B·rsSp_ax/rsSp
    ok(Math.abs(pre - want) < 1e-9, `${game} ${cn} SHARE ${share}: pre-click r ${pre} vs ${want}`);
    ok(Math.abs(tune.arbWheel.rF - want) < 0.03 && Math.abs(tune.arbWheel.rR - want) < 0.03, `${game} ${cn} SHARE ${share}: printed r ${tune.arbWheel.rF.toFixed(4)}/${tune.arbWheel.rR.toFixed(4)}`);
  }
  ok(Math.abs(0.15 / 0.85 / 2 - 0.0882) < 1e-4 && Math.abs(0.4 / 0.6 / 2 - 0.3333) < 1e-4, 'the brief\'s figures');
});

console.log('\n3b. The cap in the solver');
t('the budget is the cap of the solved springs, and never passes 2r·rsSp', () => {
  const binds = new Set();
  each((game, co, fo, note) => {
    for (const pct of [5, 10, 30, 50]) {
      const { tune } = solve(co, { ...fo, arbMode: 'wheel', arbWheelMan: pct });
      const r = pct / 100, w = tune.arbWheel;
      ok(w.r === r, `${note} ${pct}%: arbWheel.r ${w.r}`);
      ok(['F', 'R', 'both'].includes(w.bind), `${note} ${pct}%: bind ${w.bind}`);
      binds.add(w.bind);
      ok(tune.arbBudget <= 2 * r * (tune.rsSpF + tune.rsSpR) * (1 + 1e-9), `${note} ${pct}%: budget ${tune.arbBudget} past the caps' sum`);
      // What the game can be given: past the cap only by a bar the floor or a click/grid step holds there.
      if (!w.clamped) ok(w.rF <= r + w.tolF + 1e-12 && w.rR <= r + w.tolR + 1e-12, `${note} ${pct}%: r ${w.rF}/${w.rR} past ${r} unflagged`);
    }
  });
  for (const b of ['F', 'R', 'both']) ok(binds.has(b), `no solve binds ${b}`);
});
t('BeamNG has no floor: the printed bars stay within a grid step of the cap', () => {
  each((game, co, fo, note) => {
    if (game !== 'beamng') return;
    for (const pct of [5, 10, 30]) {
      const w = solve(co, { ...fo, arbMode: 'wheel', arbWheelMan: pct }).tune.arbWheel;
      ok(!w.clamped && w.floor.length === 0, `${note} ${pct}%: clamped ${w.clamped} floor ${w.floor}`);
    }
  });
});

console.log('\n4. r = 0 lands on the vanishing-budget path, unchanged');
t('1-WHEEL 0% solves exactly as SHARE 0% under every Balance Mode and game', () => {
  each((game, co, fo, note) => {
    const a = solve(co, { ...fo, arbMode: 'wheel', arbWheelMan: 0 }).tune, b = solve(co, { ...fo, arbMode: 'share', arbShareMan: 0 }).tune;
    for (const k of ['arbF', 'arbR', 'arbBudget', 'rsAbF', 'rsAbR', 'mechBalance', 'rollDeg', 'rHz', 'springR', 'mechBalClamped', 'neutralClamped', 'balArbSplit'])
      ok(Object.is(a[k], b[k]), `${note}: ${k} ${a[k]} vs SHARE 0% ${b[k]}`);
  });
});

console.log('\n5. Balance Target: the cap is a ceiling growth cannot cross');
t('MECH reaches the target iff r ≥ the reported reach; the budget stays under the cap; the note names it', () => {
  let missed = 0, reached = 0;
  for (const game of GAMES) for (const [cn, co] of CARS) for (const d of [-0.15, -0.08, 0.08, 0.15]) for (const [rn, ro] of RIDES) {
    const fo = { gameMode: game, arbBalMode: 'mech', arbBalTarget: d, ...ro };
    const lo = solve(co, { ...fo, arbMode: 'wheel', arbWheelMan: 2 });
    const tune = lo.tune, w = tune.arbWheel, note = `${game} ${cn} ${d} ${rn}`;
    ok(tune.arbBudget <= 2 * 0.02 * (tune.rsSpF + tune.rsSpR) * (1 + 1e-9), `${note}: grew past the cap`);
    if (!tune.mechBalClamped) continue;
    const lim = game === 'beamng' ? null : W.GAME_LIMITS[game].arb;
    const atCeil = lim != null && Math.max(tune.arbF, tune.arbR) >= lim - 0.05;
    if (atCeil) continue;
    missed++;
    ok(w.reachR > 0.02, `${note}: reach ${w.reachR} not above r`);
    const txt = Object.values(W.mechReachParts({ tune, target: lo.physics.arbBalTarget ?? 0.5, arbMode: 'wheel', arbBalMode: 'mech', springShareAuto: true, arbLim: lim })).join(' ');
    ok(/one-wheel cap/i.test(txt) && (w.reachR > 0.5 ? /beyond/.test(txt) : txt.includes(`${(Math.ceil(w.reachR * 200) / 2).toFixed(1).replace(/\.0$/, '')}%`)),
      `${note}: note "${txt}" (reach ${w.reachR})`);
    if (w.reachR <= 0.5) {
      const hi = solve(co, { ...fo, arbMode: 'wheel', arbWheelMan: Math.ceil(w.reachR * 200) / 2 }).tune;
      const pinned = lim != null && [hi.arbF, hi.arbR].some(x => x <= 1 || x >= lim);
      if (!pinned) { ok(!hi.mechBalClamped, `${note}: still short at the reported ${Math.ceil(w.reachR * 200) / 2}%`); reached++; }
    }
  }
  ok(missed > 10 && reached > 5, `exercised ${missed} misses, ${reached} reached`);
});

console.log('\n6. Mode switching and the codec');
t('switching AUTO / SHARE % / ROLL ° / BASIC → 1-WHEEL % keeps the printed tune', () => {
  const bad = [], ran = { n: 0, target: 0 };
  for (const game of GAMES) for (const [cn, co] of CARS) for (const [bn, bo] of BALS) for (const [rn, ro] of RIDES)
    for (const arbMode of ['auto', 'share', 'roll', 'basic']) {
      if (game === 'beamng' && arbMode === 'basic') continue;
      const s0 = solve(co, { gameMode: game, ...bo, ...ro, arbMode, arbShareMan: 22, arbTargetRollMan: 1.6, arbBasicMan: 35 });
      const patch = W.switchSeed('arb.wheel', { ch: s0.ch, fe: s0.fe, buildType: undefined, phaseIn: null, su: suOf(game), physics: s0.physics, tune: s0.tune });
      ok(patch.arbMode === 'wheel' && typeof patch.arbWheelMan === 'number', `${game} ${cn} ${bn} ${arbMode}: patch ${JSON.stringify(patch)}`);
      if (patch.arbWheelMan >= 50) continue;                                      // the slider's stop
      const s1 = solve(co, { ...s0.fe, ...patch });
      ran.n++;
      if (s1.key === s0.key) continue;
      const lim = game === 'beamng' ? null : W.GAME_LIMITS[game].arb;
      const pinned = lim != null && [s0.tune.arbF, s0.tune.arbR].some(x => x <= 1 || x >= lim);
      if (/mech|coSolve/.test(bo.arbBalMode) && pinned) continue;              // as every ARB switch under MECH
      // MECH / CO-SOLVE: the cap's budget moves with the target solveTune's secant iterates, so the secant
      // takes another path to the same balance and stops inside its 0.0005 tolerance a bar step away
      // (KNOWN_ISSUES.md). The switch must still reach the target whenever the old mode did (mechBalClamped,
      // 0.01), and the balance stays within that tolerance of where it was.
      if (/mech|coSolve/.test(bo.arbBalMode)) {
        ok((!s1.tune.mechBalClamped || s0.tune.mechBalClamped) && Math.abs(s1.tune.mechBalance - s0.tune.mechBalance) < 0.01,
          `${game} ${cn} ${bn} ${rn} ${arbMode}: balance ${s0.tune.mechBalance} → ${s1.tune.mechBalance}, clamped ${s0.tune.mechBalClamped} → ${s1.tune.mechBalClamped}`);
        ran.target++; continue;
      }
      // ARB Bias off centre runs its own secant (arbBiasCorr) toward the step, so it too can stop a bar
      // step away by another path: the balance stays within one 0.1-click step on two bars (0.006) and a
      // bias the old mode met is still met. Where AUTO grew its budget for the step, AUTO's centre is the
      // bias-0 split at AUTO's own budget and 1-WHEEL's is at its cap, so the two land apart
      // (KNOWN_ISSUES.md); those are counted, not judged.
      if ((bo.arbBias ?? 0) !== 0) {
        if (arbMode === 'auto' && s0.tune.arbAutoHeld) { ran.autoGrew = (ran.autoGrew ?? 0) + 1; continue; }
        ok((!s1.tune.arbBiasClamped || s0.tune.arbBiasClamped) && Math.abs(s1.tune.mechBalance - s0.tune.mechBalance) <= 0.006,
          `${game} ${cn} ${bn} ${rn} ${arbMode}: balance ${s0.tune.mechBalance} → ${s1.tune.mechBalance}, clamped ${s0.tune.arbBiasClamped} → ${s1.tune.arbBiasClamped}`);
        ran.target++; continue;
      }
      bad.push(`${game} ${cn} ${bn} ${rn} ${arbMode} → ${patch.arbWheelMan}: ${s0.key} → ${s1.key}`);
    }
  ok(ran.n > 300, `only ${ran.n} switches ran`);
  ok(ran.target < 0.25 * ran.n, `${ran.target} of ${ran.n} moved within a Balance Target's tolerance`);
  ok((ran.autoGrew ?? 0) < 0.05 * ran.n, `${ran.autoGrew} of ${ran.n} AUTO switches had grown the budget for ARB Bias`);
  ok(!bad.length, `${bad.length} moved: ${bad.slice(0, 3).join(' | ')}`);
});
t('the seed is the larger axle\'s r (the binding one under the cap)', () => {
  const s0 = solve({}, { arbMode: 'share', arbShareMan: 22, arbBalMode: 'weight', arbBias: 30 });
  const patch = W.switchSeed('arb.wheel', { ch: s0.ch, fe: s0.fe, buildType: undefined, phaseIn: null, su: suOf('horizon'), physics: s0.physics, tune: s0.tune });
  const B = s0.tune.arbBudget, rF = s0.tune.arbSplitRF;
  const want = 100 * Math.max(B * (1 - rF) / (2 * s0.tune.rsSpF), B * rF / (2 * s0.tune.rsSpR));
  // switchSeed keeps the fewest decimals that still print the same tune, so the seed may sit up to half
  // a 0.1 step off the exact r.
  ok(Math.abs(patch.arbWheelMan - want) <= 0.05 + 1e-9, `seed ${patch.arbWheelMan} vs max-axle ${want}`);
});
t('codec: the mode (arbMode index 6) and id 126 arbWheelMan round-trip; an old code repairs to 10%', () => {
  const f = W.CODEC_FIELDS.find(x => x.id === 126);
  ok(f && f.key === 'arbWheelMan' && f.group === 'fe', `id 126 is ${JSON.stringify(f)}`);
  ok(W.ARB_MODE_DEC[6] === 'wheel', `ARB_MODE_DEC[6] ${W.ARB_MODE_DEC[6]}`);
  for (const game of GAMES) {
    const fe = { ...W.DEF_FE, gameMode: game, arbMode: 'wheel', arbWheelMan: 17.5 };
    const dec = W.sanitizeTune(W.decodeTune(W.encodeTune(W.DEF_CH, fe, W.DEF_DR, 'pro')));
    ok(dec.fe.arbMode === 'wheel' && dec.fe.arbWheelMan === 17.5, `${game}: ${dec.fe.arbMode} ${dec.fe.arbWheelMan}`);
  }
  const old = W.sanitizeTune(W.decodeTune(W.encodeTune(W.DEF_CH, { ...W.DEF_FE, arbMode: 'share' }, W.DEF_DR, 'pro')));
  ok(old.fe.arbWheelMan === 10, `absent field repairs to ${old.fe.arbWheelMan}`);
  ok(W.sanitizeTune({ fe: { arbWheelMan: 80 } }).fe.arbWheelMan === 50 && W.sanitizeTune({ fe: { arbWheelMan: -3 } }).fe.arbWheelMan === 0, 'clamped to 0–50');
});

console.log('\n7. Forza: the 1-click floor against the cap');
t('FLOOR lists exactly the axles whose 1-click bar is stiffer than the cap', () => {
  let fired = 0;
  for (const game of ['horizon', 'motorsport']) for (const [cn, co] of CARS) for (const [bn, bo] of BALS) for (const pct of [0.5, 2, 5, 10]) {
    const { ch, tune } = solve(co, { gameMode: game, ...bo, arbMode: 'wheel', arbWheelMan: pct });
    const want = ['F', 'R'].filter(ax => W.arbClickRsOf(ch, ax) > 2 * (pct / 100) * (ax === 'F' ? tune.rsSpF : tune.rsSpR));
    ok(JSON.stringify(tune.arbWheel.floor) === JSON.stringify(want), `${game} ${cn} ${bn} ${pct}%: floor ${tune.arbWheel.floor} vs ${want}`);
    if (want.length) { fired++; ok(tune.arbWheel.clamped, `${game} ${cn} ${bn} ${pct}%: floor without the clamped flag`); }
  }
  ok(fired > 0, 'the floor never beat the cap in the grid');
});

console.log(`\n${fail === 0 ? 'PASS' : 'FAIL'} — ${pass} passed, ${fail} failed\n`);
process.exit(fail === 0 ? 0 : 1);
