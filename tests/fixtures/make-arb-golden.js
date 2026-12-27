#!/usr/bin/env node
// Golden ARB solves of the four roll-priced Stiffness Modes (and MAN) under every Balance Mode,
// made on the commit before ARB Stiffness 1-WHEEL % (docs/superpowers/plans/2026-12-09-arb-one-wheel-mode.md).
//
// That change pulled the bar split out of computeTune into arbSplitOf, so the 1-WHEEL cap could ask
// for the split at any budget. The existing modes must not move by a bit: tests-wheel.js re-solves
// every row and compares the whole tune (a hash of it) and the printed tune. Re-running this on a
// later ref makes a different fixture: don't, unless the existing modes' output is what you mean to pin.
// Re-recorded since, on bias-consistency (2026-12), when ARB Bias became a Mech Balance step held on
// Forza's display: every bias-0 row prints and hashes as before; the biased rows print the new step.
// Made from the working tree, not a ref (the script reads git show; point src at the file instead).
// Re-recorded again for DAMPING_CALIBRATION 0.001 (2026-12): only the Forza rows' damper values moved.
//
//   node tests/fixtures/make-arb-golden.js <ref> > tests/fixtures/arb-golden.json
//
// Rows: {note, key, hash}, in arb-golden-cases.js's CASES order: key is printedTuneKey, hash the
// first 16 hex of sha1 over the whole solved tune.
const { execFileSync } = require('node:child_process');
const crypto = require('node:crypto');
const path = require('node:path');

const ref = process.argv[2] || 'HEAD';
const src = execFileSync('git', ['-C', path.join(__dirname, '..', '..'), 'show', `${ref}:index.html`],
  { encoding: 'utf8', maxBuffer: 64 << 20 });
const M = require('./arb-golden-cases.js').load(src);
const { CASES, solveCase } = require('./arb-golden-cases.js');

const rows = CASES.map(c => {
  const s = solveCase(M, c);
  return { note: c.note, key: s.key, hash: crypto.createHash('sha1').update(s.json).digest('hex').slice(0, 16) };
});
process.stdout.write(JSON.stringify(rows, null, 0).replace(/\},\{"note"/g, '},\n{"note"') + '\n');
