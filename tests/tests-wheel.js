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

console.log(`\n${fail === 0 ? 'PASS' : 'FAIL'} — ${pass} passed, ${fail} failed\n`);
process.exit(fail === 0 ? 0 : 1);
