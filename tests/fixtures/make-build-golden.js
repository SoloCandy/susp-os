#!/usr/bin/env node
// Golden prints of every value Build Type reaches, made on the commit that moved the BRAKES REC
// centre out of App (brakeRecOf), before the camber target became a control
// (docs/superpowers/plans/2026-12-11-build-type-auto-input.md).
//
// tests-build.js re-solves every row against the current index.html and decodes every row's code:
// a tune that does not touch the camber target must print bit-identically. Re-running this on a
// later ref makes a different fixture: don't, unless what it prints is what you mean to pin.
// A deliberate print change re-pins only the rows it moves and keeps every code as recorded (the
// December 2026 retirement of AUTO's alignment band did, and DAMPING_CALIBRATION 0.001 after it:
// docs/HISTORY.md).
//
//   node tests/fixtures/make-build-golden.js <ref> > tests/fixtures/build-golden.json
//
// Rows, in build-golden-cases.js's CASES order: {note, key, align, diff, brake, hash, code, coded}.
// key/align/diff/brake are the readable print; hash covers every printed value but the brake (which
// a ref before brakeRecOf cannot print); code is the share code the ref made for the case, coded
// what that code printed when decoded there (rowOf).
const { execFileSync } = require('node:child_process');
const crypto = require('node:crypto');
const path = require('node:path');
const { CASES, load, solveCase, printCode, rowOf } = require('./build-golden-cases.js');

const ref = process.argv[2] || 'HEAD';
const src = execFileSync('git', ['-C', path.join(__dirname, '..', '..'), 'show', `${ref}:index.html`],
  { encoding: 'utf8', maxBuffer: 64 << 20 });
const M = load(src);

const rows = CASES.map(c => {
  const { p, code } = solveCase(M, c);
  const coded = rowOf(printCode(M, code, c.tier), crypto);
  return { note: c.note, ...rowOf(p, crypto), code, coded: coded.hash + (coded.brake == null ? '' : `/${coded.brake}`) };
});
process.stdout.write(JSON.stringify(rows, null, 0).replace(/\},\{"note"/g, '},\n{"note"') + '\n');
