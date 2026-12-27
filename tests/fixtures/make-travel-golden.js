#!/usr/bin/env node
// Golden printed tunes for the static-ride-height travel model change (PR 2 of
// docs/superpowers/specs/2026-12-07-ride-height-decouple-design.md).
//
// Loads index.html AS IT WAS at a git ref (default HEAD; the fixture was made at 069775f, PR 1's
// head) and records, for a grid of LANDING and BOTTOM G's builds, the tune the page printed then
// (printedTuneKey). tests-share.js and the helper's solver.test.js read the result and check the
// new model prints the same after converting each stored target. Re-running it on a later ref
// makes a different fixture: don't, unless the old model's output is what you mean to pin.
//
//   node tests/fixtures/make-travel-golden.js 069775f 0.001 > tests/fixtures/travel-golden.json
//
// Rows: {kind, note, game, code?, ch?, fe?, dr?, key, catchRef?}
//   code       LOAD CODE with every part ticked into DEF (decode → sanitize → merge → solve)
//   persisted  the stored ch/fe pair (no fe.schemaV), solved
//   entry      a garage car+build entry ({ch, fe, dr}), solved
//   build      a build-only entry ({fe, dr}); ch is the live chassis it is loaded onto
// BOTTOM G's rows are solved after one bottomGStep resolve, as App does on load.
// catchRef: EQUAL CATCH rows, the RIDE REF. axle whose bump must hold ('F' or 'R').
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const ref = process.argv[2] || 'HEAD';
// The old model with today's damper scale: a second argument swaps DAMPING_CALIBRATION into the ref's
// source, so a recalibration re-records the clicks and nothing else (0.00135 → 0.001, December 2026).
const calib = process.argv[3];
const read = execFileSync('git', ['-C', path.join(__dirname, '..', '..'), 'show', `${ref}:index.html`],
  { encoding: 'utf8', maxBuffer: 64 << 20 });
const src = calib ? read.replace(/^const DAMPING_CALIBRATION=[\d.]+;/m, `const DAMPING_CALIBRATION=${calib};`) : read;
if (calib && !src.includes(`const DAMPING_CALIBRATION=${calib};`)) throw new Error('DAMPING_CALIBRATION not found');
const slice = (a, b) => {
  const i = src.indexOf(a), j = src.indexOf(b, i);
  if (i < 0 || j < 0) throw new Error(`index.html slice failed: "${a}" .. "${b}"`);
  return src.slice(i, j);
};
const NAMES = ['DEF_CH', 'DEF_FE', 'DEF_DR', 'encodeTune', 'decodeTune', 'sanitizeTune', 'mergeTune', 'carriedSel',
  'SHARE_PART_IDS', 'resolveFeEffective', 'solveTune', 'printedTuneKey', 'springUnit', 'bottomGStep', 'rsToHz',
  'hzToRs', 'feelToPhysics'];
const M = new Function('localStorage',
  slice('// ── colour meanings ──', 'const arbRowMeta=') + '\n' +
  slice('const DEF_CH=', 'const BRAKE_BIAS_SCALE=') + '\n' +
  slice('const GAME_MODE_ENC=', 'const CODEC_FIELDS=') + '\n' +
  slice('const CODEC_FIELDS=', 'const useTwoTap=') +
  `\nreturn{${NAMES.join(',')}};`)({ getItem: () => null });

const GAMES = ['horizon', 'motorsport', 'beamng'];
const suOf = g => g === 'beamng' ? null : M.springUnit('lbin');
const RH = { rideHeightF: 0.13, rideHeightR: 0.12 };
const CHS = [
  ['default', { ...RH }],
  ['light RWD', { ...RH, weight: 2400, frontBias: 45, layout: 'RWD', trackF: 1.45, trackR: 1.48 }],
  ['heavy FWD', { ...RH, weight: 4200, frontBias: 60, layout: 'FWD', trackF: 1.62, trackR: 1.58 }],
];
const REFS = ['front', 'rear', 'shared'];

// App's load: the BOTTOM G's target resolves to Hz once (a fresh bottomGPrevRef), then the solve.
const resolveBG = (ch, fe) => {
  if (fe.rideStiffMode !== 'bottomG' || fe.rideBottomG == null) return fe;
  const rRef = M.feelToPhysics(ch, fe).rideRef ?? 'front';
  const rh_mm = rRef === 'rear' ? ch.rideHeightR * 1000 : rRef === 'shared' ? (ch.rideHeightF + ch.rideHeightR) / 2 * 1000 : ch.rideHeightF * 1000;
  const r = M.bottomGStep({ rh: null, rRef: null, dormant: false }, { wantsG: true, live: true, rRef, rh_mm,
    hzNow: M.rsToHz(fe.rideStiffness ?? M.DEF_FE.rideStiffness), target: fe.rideBottomG, rs: fe.rideStiffness, restoring: false });
  return r.patch ? { ...fe, ...r.patch } : fe;
};
const keyOf = (ch0, fe0, dr0) => {
  const ch = { ...M.DEF_CH, ...ch0 }, dr = { ...M.DEF_DR, ...dr0 };
  const fe = resolveBG(ch, { ...M.DEF_FE, ...fe0 });
  const tune = M.solveTune(ch, M.resolveFeEffective(ch, fe, dr.buildType, null), fe.gameMode, dr.buildType, null).tune;
  return M.printedTuneKey(ch, tune, fe.gameMode, suOf(fe.gameMode));
};
const codeKey = code => {
  const dec = M.decodeTune(code);
  if (!dec) throw new Error(`PR 1 refused its own code ${code}`);
  const inc = M.sanitizeTune(dec);
  const sel = M.carriedSel(Object.fromEntries(M.SHARE_PART_IDS.map(id => [id, true])), dec.meta.carries);
  const m = M.mergeTune({ ch: M.DEF_CH, fe: M.DEF_FE, dr: M.DEF_DR }, inc, sel);
  return keyOf(m.ch, m.fe, m.dr);
};

const builds = [];
for (const game of GAMES) for (const [cn, co] of CHS) {
  for (const pct of [10, 40, 75, 200, 600]) for (const rideRef of REFS) for (const bal of ['default', 'catch']) {
    const fe = { gameMode: game, dampingMode: 'landing', landingPct: pct, rideRef,
      ...(rideRef === 'shared' ? { rearHzMode: 'shared' } : {}), ...(bal === 'catch' ? { bumpBalMode: 'catch' } : {}) };
    builds.push({ note: `${game} ${cn} LANDING ${pct}% ${rideRef}${bal === 'catch' ? ' EQUAL CATCH' : ''}`, game, ch: co, fe,
      catchRef: bal === 'catch' && rideRef !== 'shared' ? (rideRef === 'rear' ? 'R' : 'F') : undefined,
      catchShared: bal === 'catch' && rideRef === 'shared' });
  }
  for (const g of [1.2, 2, 3]) for (const rideRef of REFS)
    builds.push({ note: `${game} ${cn} BOTTOM G's ${g} ${rideRef}`, game, ch: co,
      fe: { gameMode: game, rideStiffMode: 'bottomG', rideBottomG: g, rideRef, ...(rideRef === 'shared' ? { rearHzMode: 'shared' } : {}) } });
  // both targets on one build
  builds.push({ note: `${game} ${cn} BOTTOM G's 2 + LANDING 75% front`, game, ch: co,
    fe: { gameMode: game, rideStiffMode: 'bottomG', rideBottomG: 2, dampingMode: 'landing', landingPct: 75, rideRef: 'front' } });
}
// A soft car: at 1.2 Hz the old travel 0.88·rh − sag is ≤ 0 on the front (old ⚠ SAG IN BUMP STOPS,
// bump ζ pinned at LANDING_ZETA_MAX).
for (const game of GAMES) for (const pct of [40, 75]) for (const rideRef of ['front', 'rear'])
  builds.push({ note: `${game} soft 1.2 Hz LANDING ${pct}% ${rideRef} (no old travel)`, game, soft: true, ch: { ...RH },
    fe: { gameMode: game, dampingMode: 'landing', landingPct: pct, rideRef, rideStiffness: M.hzToRs(1.2) } });

const rows = [];
const strip = o => JSON.parse(JSON.stringify(o)); // drops undefined
for (const b of builds) {
  // EQUAL CATCH on SHARED: neither axle is the RIDE REF., so no bump is promised; left out.
  if (b.catchShared) continue;
  const base = { note: b.note, game: b.game, ...(b.catchRef ? { catchRef: b.catchRef } : {}), ...(b.soft ? { soft: true } : {}) };
  const ch = { ...M.DEF_CH, ...b.ch }, fe = { ...M.DEF_FE, ...b.fe };
  const key = keyOf(ch, fe, M.DEF_DR);
  const code = M.encodeTune(ch, fe, M.DEF_DR, 'pro');
  rows.push(strip({ kind: 'code', ...base, code, key: codeKey(code) }));
  if (b.fe.dampingMode === 'landing') {
    const v1 = btoa(atob(code).replace(/^\d+\|/, '1|'));
    rows.push(strip({ kind: 'code', ...base, note: `${b.note} (v1 code)`, code: v1, key: codeKey(v1) }));
  }
  const rawCh = { ...b.ch, schemaV: 2 }, rawFe = { ...b.fe };
  rows.push(strip({ kind: 'persisted', ...base, ch: rawCh, fe: rawFe, key }));
  rows.push(strip({ kind: 'entry', ...base, ch: rawCh, fe: rawFe, dr: {}, key }));
  rows.push(strip({ kind: 'build', ...base, ch: b.ch, fe: rawFe, dr: {}, key }));
}
process.stdout.write('[\n' + rows.map(r => JSON.stringify(r)).join(',\n') + '\n]\n');
