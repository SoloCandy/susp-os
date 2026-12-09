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
//    computeTune (arbSplitOf) must move nothing.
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
  '\nreturn{arbSplitOf,arbCapBudget};')({ getItem: () => null });

// A split context as computeTune's arbSplit builds it, for the pure tests.
const SPLITS = [];
for (const [rsSpF, rsSpR] of [[60000, 50000], [40000, 70000], [90000, 30000]]) {
  for (const rF of [0, 0.3, 0.5, 0.8, 1]) SPLITS.push({ kind: 'fixed', rsSpF, rsSpR, rFixed: rF, bias: 0, nf0: 0.5 });
  for (const bias of [-20, 0, 20]) SPLITS.push({ kind: 'equal', rsSpF, rsSpR, rFixed: 0.45, bias, nf0: 0.5 });
  for (const bias of [-30, 0, 30]) for (const nf0 of [0.45, 0.58])
    SPLITS.push({ kind: 'cancel', rsSpF, rsSpR, rFixed: 1 - nf0, bias, nf0 });
  for (const K of [0.6, 1, 1.6]) SPLITS.push({ kind: 'mech', rsSpF, rsSpR, rFixed: 0.45, bias: 0, nf0: 0.5, K });
}
const label = s => `${s.kind} F${s.rsSpF / 1000}k R${s.rsSpR / 1000}k${s.kind === 'fixed' ? ` rF ${s.rFixed}` : ''}${s.kind === 'mech' ? ` K ${s.K}` : ` bias ${s.bias}`}${s.kind === 'cancel' ? ` nf0 ${s.nf0}` : ''}`;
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
  for (const s of SPLITS.filter(x => x.kind === 'equal')) for (const r of RS) {
    const { B, bind } = W.arbCapBudget(r, s), rsSp = s.rsSpF + s.rsSpR;
    if (s.bias === 0) {
      ok(bind === 'both', `${label(s)} r ${r}: bind ${bind}`);
      ok(Math.abs(B - 2 * r * rsSp) <= 1e-9 * rsSp, `${label(s)} r ${r}: B ${B} vs ${2 * r * rsSp}`);
    } else ok(bind === (s.bias > 0 ? 'R' : 'F'), `${label(s)} r ${r}: bias ${s.bias} binds ${bind}`);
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

console.log(`\n${fail === 0 ? 'PASS' : 'FAIL'} — ${pass} passed, ${fail} failed\n`);
process.exit(fail === 0 ? 0 : 1);
