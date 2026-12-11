// SUSP.OS — Build Type tests
// Run with: node tests/tests-build.js
// No dependencies required.
//
// LIKE tests-wheel.js, THIS FILE READS index.html — it lifts the real solver, alignment, diff, brake
// and codec out of the app rather than mirroring them. Build Type is an AUTO input, like layout: it
// keys the alignment, diff and REC brake bases, the DRIFT lock ceiling and the RANGE band
// (docs/KNOWN_ISSUES.md "RACE is TRACK with more camber"), and it is named wherever it acts.
//
// 1. Golden — every value Build Type reaches prints bit-identically to the fixture
//    (tests/fixtures/build-golden.json, build-golden-cases.js), and every fixture share code, made
//    on that ref, still decodes to what it printed there.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { CASES, load, solveCase, printCode, rowOf } = require('./fixtures/build-golden-cases.js');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const M = load(src);

let pass = 0, fail = 0;
const t = (name, fn) => {
  try { fn(); pass++; console.log(`  ✓  ${name}`); }
  catch (e) { fail++; console.log(`  ✗  ${name}\n       ${e.message}`); }
};
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };

console.log('\n1. Golden: what Build Type reaches prints as the fixture');
const gold = require('./fixtures/build-golden.json');
t(`fixture rows match the case grid (${CASES.length})`, () => {
  ok(gold.length === CASES.length, `fixture has ${gold.length} rows, case grid ${CASES.length}`);
  CASES.forEach((c, i) => ok(gold[i].note === c.note, `row ${i}: fixture "${gold[i].note}" vs case "${c.note}"`));
});
t('every case prints its suspension, alignment, diff and REC brake bit-identically', () => {
  const bad = [];
  CASES.forEach((c, i) => {
    const r = rowOf(solveCase(M, c).p, crypto), g = gold[i];
    const diff = ['key', 'align', 'diff', 'brake', 'hash'].filter(k => r[k] !== g[k]);
    if (diff.length) bad.push(`${c.note}: ${diff.map(k => `${k} ${r[k]} vs ${g[k]}`).join(', ')}`);
  });
  ok(!bad.length, `${bad.length} moved, first: ${bad.slice(0, 3).join(' | ')}`);
});
t('every fixture share code decodes to what it printed on the recording ref', () => {
  const bad = [];
  CASES.forEach((c, i) => {
    const r = rowOf(printCode(M, gold[i].code, c.tier), crypto);
    const got = r.hash + (r.brake == null ? '' : `/${r.brake}`);
    if (got !== gold[i].coded) bad.push(`${c.note}: ${got} vs ${gold[i].coded}`);
  });
  ok(!bad.length, `${bad.length} moved, first: ${bad.slice(0, 3).join(' | ')}`);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
