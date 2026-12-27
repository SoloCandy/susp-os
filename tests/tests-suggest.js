#!/usr/bin/env node
// SUSP.OS — mode suggestions
//
// When a bias is doing by hand what another mode does by itself, a faint line under the bias
// slider names that mode, with USE (── Mode suggestions ──, beside switchSeed). This suite drives
// the real finders on the real solver and checks:
//   - each pair finds its match (SAME ↔ OPPOSITE, WEIGHT → NEUTRAL · CANCEL, STANDARD → TIME SYNC /
//     EQUAL FORCE for rebound and bump, REC → GRIP, NATURAL → GRIP), with the solver's own numbers;
//   - USE keeps printedTuneKey exactly wherever the finder says nothing moves;
//   - the rules: nothing under ±20 (±4 on Brake Bias), nothing whose own bias would be past ±10 or
//     more than half the user's, and SAME −50 at an ordinary spring ratio never offers CANCEL;
//   - Beginner gets KEEP MY CAR / COUNTER MY CAR and never CANCEL; MECH, MAN and the other modes
//     get nothing;
//   - the line sits under every bias slider, and MODE NOTES hides it.
//
// No dependencies. Run it by hand:  node tests/tests-suggest.js

const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').replace(/\r\n?/g, '\n');
const slice = (a, b) => {
  const i = src.indexOf(a), j = src.indexOf(b, i);
  if (i < 0 || j < 0) throw new Error(`index.html slice failed: "${a}" .. "${b}"`);
  return src.slice(i, j);
};
const M = new Function(
  slice('// ── colour meanings ──', 'const KG_TO_LB=') + '\n' +
  slice('const DEF_CH=', 'const BRAKE_BIAS_SCALE=') + '\n' +
  slice('const GAME_MODE_ENC=', 'const CODEC_FIELDS=') + '\n' +
  slice('const KG_TO_LB=', 'const arbRowMeta=') +
  '\nreturn{DEF_CH,DEF_FE,solveTune,resolveFeEffective,printedTuneKey,hzToRs,natDisplayOf,gripNeutralOf,rollKOf,' +
  'SUGGEST_LIM,suggestFits,arbSuggestion,dampSuggestion,brakeSuggestion,targetSuggestion};')();

let pass = 0, fail = 0;
const failures = [];
function check(name, fn) {
  let result;
  try { result = fn(); }
  catch (e) { result = `threw: ${e.message}`; }
  if (result === true || result === undefined) { pass++; console.log(`  ✓  ${name}`); }
  else { fail++; failures.push([name, result]); console.log(`  ✗  ${name}\n       ${result}`); }
}

// The state App hands the finders: the tune solved the way App solves it.
const ctxOf = (chO, feO, phaseIn = null) => {
  const ch = { ...M.DEF_CH, ...chO }, fe = { ...M.DEF_FE, gameMode: 'horizon', ...feO };
  const s = M.solveTune(ch, M.resolveFeEffective(ch, fe, 'street', phaseIn), 'horizon', 'street', phaseIn);
  return { ch, fe, buildType: 'street', phaseIn, su: 'lbin', physics: s.physics, tune: s.tune };
};
// USE's patch, solved: does the printed tune stay where it was?
const keeps = (ctx, s) => {
  const nfe = { ...ctx.fe, ...s.patch }, gm = 'horizon';
  const now = M.printedTuneKey(ctx.ch, ctx.tune, gm, ctx.su);
  const t = M.solveTune(ctx.ch, M.resolveFeEffective(ctx.ch, nfe, 'street', ctx.phaseIn), gm, 'street', ctx.phaseIn).tune;
  return M.printedTuneKey(ctx.ch, t, gm, ctx.su) === now;
};
const BASE = { rearHzMode: 'multiplier', rearHzMult: 1.15, rideStiffness: M.hzToRs(1.75), arbMode: 'auto', arbBalMode: 'weight' };
const CARS = { 'front-engine RWD, 60% front': { layout: 'RWD', frontBias: 60 }, 'FWD hatch, 63%': { layout: 'FWD', frontBias: 63 },
  'mid-engine, 44%': { layout: 'RWD', frontBias: 44 } };
const desc = s => s ? `${s.label} at ${s.at}${s.moves ? `, ${s.moves} moved` : ''}` : 'nothing';

// ── the rule ─────────────────────────────────────────────────────────────────
console.log('\nThe rule');

check('suggestFits: at least min out, the new bias within near and at most half the user\'s', () => {
  const L = M.SUGGEST_LIM.arb, bad = [];
  const want = (u, c, v, lim = L) => { if (M.suggestFits(u, c, lim) !== v) bad.push(`${u} → ${c}: ${!v}`); };
  want(20, 10, true); want(-20, 0, true); want(19, 0, false); want(50, 11, false); want(-30, -10, true);
  // with min and near apart, half binds (every SUGGEST_LIM has min = 2·near, where it can't)
  want(12, 8, false, { min: 10, near: 10 }); want(16, 8, true, { min: 10, near: 10 });
  for (const [k, v] of Object.entries(M.SUGGEST_LIM)) if (!(v.min >= 2 * v.near)) bad.push(`${k}: min under 2·near`);
  return bad.length === 0 || bad.join('; ');
});

// ── ARB Bias ─────────────────────────────────────────────────────────────────
console.log('\nARB Bias (and Beginner Balance)');

const ARB_CASES = [
  // [car, fe, expected key, expected at (±1)], and the reverse pair. ARB Bias steps the Mech Balance
  // (ARB_BIAS_GAIN), so a bias matches the other mode where the two balances meet: on the 60% car
  // OPPOSITE sits about 19 steps rear of SAME, on the 44% car 11 steps front.
  // The step holds in Forza's display too (solveTune's ARB Bias pass), so these read straight off it.
  ['front-engine RWD, 60% front', { arbBias: 25 }, 'opposite', 6],
  ['mid-engine, 44%', { arbBias: -20 }, 'opposite', -9],
  ['front-engine RWD, 60% front', { arbBias: -25, arbSplitOpposite: true }, 'same', -6],
  ['mid-engine, 44%', { arbBias: 20, arbSplitOpposite: true }, 'same', 9],
];
for (const [car, fe, key, at] of ARB_CASES) {
  check(`${car}, ${fe.arbSplitOpposite ? 'OPPOSITE' : 'SAME'} ${fe.arbBias > 0 ? '+' : ''}${fe.arbBias} → ${key.toUpperCase()} at ${at}, tune held`, () => {
    const ctx = ctxOf(CARS[car], { ...BASE, ...fe }), s = M.arbSuggestion(ctx, 'intermediate');
    if (!s || s.key !== key || Math.abs(s.at - at) > 1) return `got ${desc(s)}`;
    return (s.moves === 0 && keeps(ctx, s)) || `USE moves the printed tune (${s.moves})`;
  });
}

check('FWD hatch, 63%: SAME +50 matches OPPOSITE only past ±10, so nothing', () => {
  const s = M.arbSuggestion(ctxOf(CARS['FWD hatch, 63%'], { ...BASE, arbBias: 50 }), 'intermediate');
  return s == null || `got ${desc(s)}`;
});

// CANCEL's centre sits about 36 steps rear of SAME's here, so SAME +40 is CANCEL at about +4.
check('stiffer front springs (×0.75) with the bias pushed rear → NEUTRAL · CANCEL, tune held', () => {
  const ctx = ctxOf({ layout: 'RWD', frontBias: 44 }, { ...BASE, rearHzMult: 0.75, arbBias: 40 });
  const s = M.arbSuggestion(ctx, 'intermediate');
  if (!s || s.key !== 'cancel') return `got ${desc(s)}`;
  return (s.patch.arbBalMode === 'neutral' && s.patch.arbNeutralEqual === false && s.moves === 0 && keeps(ctx, s))
    || `patch ${JSON.stringify(s.patch)}, moves ${s.moves}`;
});

check('SAME −50 at an ordinary ratio (×1.15) never offers CANCEL, on any car', () => {
  const bad = [];
  for (const [car, co] of Object.entries(CARS)) for (const fb of [0, -6, 6]) {
    const s = M.arbSuggestion(ctxOf({ ...co, frontBias: co.frontBias + fb }, { ...BASE, arbBias: -50 }), 'intermediate');
    if (s && s.key === 'cancel') bad.push(`${car} ${fb}: ${desc(s)}`);
  }
  return bad.length === 0 || bad.join('; ');
});

check('Beginner reads KEEP MY CAR / COUNTER MY CAR, in the label and the why, and never CANCEL', () => {
  const a = M.arbSuggestion(ctxOf(CARS['mid-engine, 44%'], { ...BASE, arbBias: -20 }), 'beginner');
  const b = M.arbSuggestion(ctxOf(CARS['mid-engine, 44%'], { ...BASE, arbBias: 20, arbSplitOpposite: true }), 'beginner');
  // the CANCEL case above, where only CANCEL matches in INT
  const c = M.arbSuggestion(ctxOf({ layout: 'RWD', frontBias: 44 }, { ...BASE, rearHzMult: 0.75, arbBias: 50 }), 'beginner');
  const bad = [];
  if (a?.label !== 'COUNTER MY CAR') bad.push(`SAME −20: ${desc(a)}`);
  if (b?.label !== 'KEEP MY CAR') bad.push(`OPPOSITE +20: ${desc(b)}`);
  if (/OPPOSITE/.test(a?.why ?? '') || /OPPOSITE/.test(b?.why ?? '')) bad.push(`why names OPPOSITE: ${b?.why}`);
  if (c) bad.push(`offered ${desc(c)}`);
  return bad.length === 0 || bad.join('; ');
});

check('nothing under ±20, under MAN, MECH, NEUTRAL, or with the bars at their floor', () => {
  const car = CARS['front-engine RWD, 60% front'], bad = [];
  const none = (what, fe) => { const s = M.arbSuggestion(ctxOf(car, { ...BASE, ...fe }), 'pro'); if (s) bad.push(`${what}: ${desc(s)}`); };
  none('SAME +19', { arbBias: 19 });
  none('MAN', { arbBias: 50, arbMode: 'man' });
  none('MECH', { arbBias: 50, arbBalMode: 'mech' });
  none('NEUTRAL', { arbBias: 50, arbBalMode: 'neutral' });
  none('bars at floor (3.4 Hz, no budget)', { arbBias: 50, rideStiffness: M.hzToRs(3.4), arbAutoOffset: 75 });
  return bad.length === 0 || bad.join('; ');
});

// ── Damping Bias and Bump Bias ───────────────────────────────────────────────
console.log('\nDamping Bias and Bump Bias');

check('STANDARD → EQUAL FORCE and TIME SYNC on every Ride Reference, tune held where nothing moves', () => {
  const bad = []; let found = 0;
  for (const rideRef of ['front', 'rear', 'shared']) for (const b of [-30, -20, 20]) {
    const ctx = ctxOf(CARS['front-engine RWD, 60% front'], { ...BASE, rideRef, dampingBias: b });
    const s = M.dampSuggestion(ctx, 'reb');
    if (!s) continue;
    found++;
    if (!['sync', 'neutral'].includes(s.key)) bad.push(`${rideRef} ${b}: ${desc(s)}`);
    if (s.moves === 0 && !keeps(ctx, s)) bad.push(`${rideRef} ${b}: says nothing moves, but the tune does`);
    if (s.at !== -(s.patch.dampingBias) && !(s.at === 0 && s.patch.dampingBias === 0)) bad.push(`${rideRef} ${b}: reads ${s.at}, writes ${s.patch.dampingBias}`);
  }
  return (bad.length === 0 && found >= 6) || bad.join('; ') || `only ${found} found`;
});

check('CO-SOLVE: a suggested mode keeps the damping split, on the solved rear Hz', () => {
  // CO-SOLVE moves the rear Hz after feelToPhysics, and TIME SYNC / EQUAL FORCE re-split on the
  // solved one; matching on the pre-solve Hz offered a bias that moved the split.
  const bad = []; let found = 0;
  for (const rideRef of ['front', 'rear']) for (const share of [20, 80]) for (const b of [-40, -30, -20, 20, 30, 40]) {
    const ctx = ctxOf(CARS['front-engine RWD, 60% front'],
      { ...BASE, rideRef, arbBalMode: 'coSolve', springShareAuto: false, springShare: share, dampingBias: b });
    const s = M.dampSuggestion(ctx, 'reb');
    if (!s) continue;
    found++;
    const nfe = { ...ctx.fe, ...s.patch };
    const t = M.solveTune(ctx.ch, M.resolveFeEffective(ctx.ch, nfe, 'street', null), 'horizon', 'street', null).tune;
    const r0 = ctx.tune.zetaR / ctx.tune.zetaF, r1 = t.zetaR / t.zetaF;
    if (Math.abs(r1 / r0 - 1) > 0.01) bad.push(`${rideRef} S${share} ${b} → ${desc(s)}: ζR/ζF ${r0.toFixed(3)} → ${r1.toFixed(3)}`);
  }
  return (bad.length === 0 && found >= 4) || bad.join('; ') || `only ${found} found`;
});

// STANDARD's ratio is 2^(stored/50) (docs/FORMULAS.md), so EQUAL FORCE's 1.3× on this car is stored
// −19; under the old linear rule it was −30. −20 is the nearest a suggestion fires (SUGGEST_LIM.damp).
check('front reference: stored −20 → EQUAL FORCE at 1; stored +20 → TIME SYNC', () => {
  const a = M.dampSuggestion(ctxOf(CARS['front-engine RWD, 60% front'], { ...BASE, dampingBias: -20 }), 'reb');
  const b = M.dampSuggestion(ctxOf(CARS['front-engine RWD, 60% front'], { ...BASE, dampingBias: 20 }), 'reb');
  return (a?.key === 'neutral' && Math.abs(a.at) <= 1 && b?.key === 'sync') || `${desc(a)}; ${desc(b)}`;
});

check('Bump Bias: own STANDARD → TIME SYNC, writing bump fields only; SAME offers nothing', () => {
  const ctx = ctxOf(CARS['front-engine RWD, 60% front'], { ...BASE, bumpBalMode: 'standard', bumpDampingBias: 20 });
  const s = M.dampSuggestion(ctx, 'bump');
  const same = M.dampSuggestion(ctxOf(CARS['front-engine RWD, 60% front'], { ...BASE, bumpBalMode: 'same', bumpDampingBias: 20 }), 'bump');
  if (!s || s.key !== 'sync') return `got ${desc(s)}`;
  if (Object.keys(s.patch).sort().join() !== 'bumpBalMode,bumpDampingBias') return `patch ${JSON.stringify(s.patch)}`;
  return (same == null && keeps(ctx, s)) || `SAME: ${desc(same)}`;
});

check('Damping: nothing under ±20, or from TIME SYNC / EQUAL FORCE / HYBRID', () => {
  const car = CARS['front-engine RWD, 60% front'], bad = [];
  if (M.dampSuggestion(ctxOf(car, { ...BASE, dampingBias: 19 }), 'reb')) bad.push('±19');
  for (const m of ['sync', 'neutral', 'hybrid']) if (M.dampSuggestion(ctxOf(car, { ...BASE, dampBalMode: m, dampingBias: 30 }), 'reb')) bad.push(m);
  return bad.length === 0 || bad.join(', ');
});

// ── Brake Bias ───────────────────────────────────────────────────────────────
console.log('\nBrake Bias');

check('REC 60% with a −6 shift (66%) and GRIP at 66% → GRIP at 0, the bias unchanged', () => {
  const s = M.brakeSuggestion({ centre: 'rec', stock: false, rec: 60, grip: 66, bias: 66, shift: -6 });
  return (s?.key === 'grip' && s.at === 0 && s.patch.brakeCentre === 'grip' && s.patch.brakeBiasShift === 0 && s.group === 'dr')
    || `got ${desc(s)}`;
});

check('Brake: nothing under ±4, past ±2, more than half, on GRIP / ENTRY, or on stock brakes', () => {
  const bad = [], none = (what, o) => { const s = M.brakeSuggestion({ centre: 'rec', stock: false, rec: 60, grip: 66, bias: 66, shift: -6, ...o }); if (s) bad.push(`${what}: ${desc(s)}`); };
  none('shift −3', { shift: -3, bias: 63, grip: 63 });
  none('GRIP 3 away', { grip: 69 });
  none('GRIP', { centre: 'grip' });
  none('ENTRY', { centre: 'entry' });
  none('stock', { stock: true });
  return bad.length === 0 || bad.join('; ');
});

// ── Balance Target ───────────────────────────────────────────────────────────
console.log('\nBalance Target');

check('MECH, NATURAL offset landing next to GRIP TARGET → GRIP, tune held', () => {
  const car = CARS['front-engine RWD, 60% front'], ch = { ...M.DEF_CH, ...car };
  const nat = M.natDisplayOf(ch, 'horizon');
  const probe = ctxOf(car, { ...BASE, arbBalMode: 'mech', arbBalTargetMode: 'natural', arbBalTarget: 0.1 });
  const grip = M.gripNeutralOf(ch, 'horizon', M.rollKOf(probe.tune));
  const off = Math.round((grip - nat - 0.005) / 0.005) * 0.005;
  const ctx = ctxOf(car, { ...BASE, arbBalMode: 'mech', arbBalTargetMode: 'natural', arbBalTarget: off });
  const T = M.resolveFeEffective(ctx.ch, ctx.fe, 'street', null).arbBalTarget;
  const K = M.rollKOf(ctx.tune);
  const s = M.targetSuggestion(ctx, T, { natural: nat, range: null, grip: M.gripNeutralOf(ch, 'horizon', K), phase: null }, null);
  if (!s || s.key !== 'grip') return `offset ${off}: got ${desc(s)}`;
  return (s.patch.arbBalTargetMode === 'grip' && Math.abs(s.at) <= 0.01 && (s.moves > 0 || keeps(ctx, s))) || `got ${desc(s)}`;
});

check('Balance Target: nothing under 0.02, or from GRIP / PHASE / MANUAL', () => {
  const car = CARS['front-engine RWD, 60% front'], bad = [];
  const anchors = { natural: 0.40, range: 0.45, grip: 0.42, phase: null };
  const small = ctxOf(car, { ...BASE, arbBalMode: 'mech', arbBalTargetMode: 'natural', arbBalTarget: 0.015 });
  if (M.targetSuggestion(small, 0.415, anchors, null)) bad.push('0.015');
  for (const m of ['grip', 'phase', 'abs']) {
    const ctx = ctxOf(car, { ...BASE, arbBalMode: 'mech', arbBalTargetMode: m, arbBalDelta: 0.05 });
    if (M.targetSuggestion(ctx, 0.45, anchors, null)) bad.push(m);
  }
  return bad.length === 0 || bad.join(', ');
});

// ── the line ─────────────────────────────────────────────────────────────────
console.log('\nThe line');

check('a suggestion line sits under every bias slider', () => {
  const want = { arb: ['hintTerm="arb-bias"/>{suggestLine(\'arb\')}', "{suggestLine('arb')}\n                </div>"],
    damp: ['hintTerm="damping-bias"/>{suggestLine(\'damp\')}'], bump: ['hintTerm="bump-balance"/>{suggestLine(\'bump\')}'],
    brake: ["{suggestLine('brake')}</Hide>}"], target: ['hintTerm="mech-balance-target"/>\n                    {suggestLine(\'target\')}', 'hintTerm="balance-offset"/>{suggestLine(\'target\')}'] };
  const bad = [];
  for (const [k, needles] of Object.entries(want)) for (const n of needles) if (!src.includes(n)) bad.push(`${k}: ${n.slice(0, 40)}`);
  return bad.length === 0 || `missing ${bad.join('; ')}`;
});

check('MODE NOTES hides it, and USE goes through one commit (one ↩)', () => {
  const comp = slice('const ModeSuggest=', '// A labelled selector:');
  const line = slice('const suggestLine=k=>{', '\n  };');
  const bad = [];
  if (!/if\(!s\|\|L\.modeNotes===false\)return null;/.test(comp)) bad.push('ModeSuggest ignores MODE NOTES');
  if (!/onUse=\{\(\)=>commit\(`use \$\{s\.label\}`/.test(line)) bad.push('USE is not one commit');
  if (!/suggest\.fe!==fe\|\|suggest\.dr!==dr\|\|suggest\.ch!==ch\|\|suggest\.uiMode!==uiMode/.test(line)) bad.push('a stale suggestion could show');
  return bad.length === 0 || bad.join('; ');
});

check('no damping suggestion for a stroke on MANUAL, whose bias is not in force', () => {
  const bias = { ...BASE, dampBalMode: 'standard', dampingBias: 34, bumpBalMode: 'standard', bumpDampingBias: 34, rearHzMult: 1.5 };
  const on = ctxOf(CARS['mid-engine, 44%'], { ...bias, dampCharMode: 'man', rebManF: 6, rebManR: 4, dampingMode: 'man', bumpManF: 3, bumpManR: 2 });
  let some = 0;
  for (let b = -50; b <= 50; b++) { const x = ctxOf(CARS['mid-engine, 44%'], { ...bias, dampingBias: b }); if (M.dampSuggestion(x, 'reb')) some++; }
  if (!some) return 'the case never suggests with MANUAL off either';
  for (let b = -50; b <= 50; b++) for (const k of ['reb', 'bump']) {
    const s = M.dampSuggestion({ ...on, fe: { ...on.fe, dampingBias: b, bumpDampingBias: b } }, k);
    if (s) return `${k} at ${b}: ${s.label}`;
  }
});

console.log(`\n${pass + fail} checks: ${pass} passed, ${fail} failed`);
if (fail) {
  console.log('\nFailures:');
  for (const [n, r] of failures) console.log(`  ✗ ${n}\n      ${r}`);
  process.exit(1);
}
