#!/usr/bin/env node
// Golden printed tunes of ARB Stiffness AUTO before its natural-roll redesign
// (docs/superpowers/specs/2026-12-08-auto-arb-natural-roll-design.md).
//
// Loads index.html AS IT WAS at a git ref (default HEAD; the fixture was made on the commit before
// the redesign) and records, for a grid of AUTO builds, the tune the page printed then
// (printedTuneKey). tests-share.js and tests-garage.js read the result and check that the new AUTO
// prints the same after converting each old tune to an offset (legacyAutoOffset). Re-running it on a
// later ref makes a different fixture: don't, unless the old AUTO's output is what you mean to pin.
//
//   node tests/fixtures/make-auto-golden.js 3fe73c5 0.001 > tests/fixtures/auto-golden.json
//
// Rows: {kind, note, game, code?, ch?, fe?, dr?, key}
//   code       LOAD CODE with every part ticked into DEF (decode → sanitize → merge → solve)
//   persisted  the stored ch/fe pair (fe at schema 2), solved
//   entry      a garage car+build entry ({ch, fe, dr}), solved
// The old codes chained through the v1→v3 conversions are travel-golden.json's: every one of them
// is AUTO too (DEF_FE's arbMode), so that fixture checks the two conversions together.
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
  'SHARE_PART_IDS', 'resolveFeEffective', 'solveTune', 'printedTuneKey', 'springUnit'];
const M = new Function('localStorage',
  slice('// ── colour meanings ──', 'const arbRowMeta=') + '\n' +
  slice('const DEF_CH=', 'const BRAKE_BIAS_SCALE=') + '\n' +
  slice('const GAME_MODE_ENC=', 'const CODEC_FIELDS=') + '\n' +
  slice('const CODEC_FIELDS=', 'const useTwoTap=') +
  `\nreturn{${NAMES.join(',')}};`)({ getItem: () => null });

const GAMES = ['horizon', 'motorsport', 'beamng'];
const suOf = g => g === 'beamng' ? null : M.springUnit('lbin');
const CHS = [
  ['default', {}],
  ['tall narrow', { cgHeight: 0.62, trackF: 1.42, trackR: 1.40, frontBias: 58 }],
];
const BALS = [
  ['WEIGHT', { arbBalMode: 'weight' }],
  ['NEUTRAL CANCEL', { arbBalMode: 'neutral' }],
  ['NEUTRAL EQUAL', { arbBalMode: 'neutral', arbNeutralEqual: true }],
  ['CHASSIS', { arbBalMode: 'chassis' }],
  ...['mech', 'coSolve'].flatMap(m => [0, 0.06, -0.06].map(d =>
    [`${m === 'mech' ? 'MECH' : 'CO-SOLVE'} natural${d ? (d > 0 ? '+' : '') + d : ''}`,
      { arbBalMode: m, arbBalTarget: d }])),
];
const HZ = [1.5, 1.75, 2.2, 2.8, 3.5];
const REAR = [['×1.15', { rearHzMode: 'multiplier', rearHzMult: 1.15 }], ['rear MECH', { rearHzMode: 'mech' }]];

const keyOf = (ch0, fe0, dr0) => {
  const ch = { ...M.DEF_CH, ...ch0 }, dr = { ...M.DEF_DR, ...dr0 }, fe = { ...M.DEF_FE, ...fe0 };
  const tune = M.solveTune(ch, M.resolveFeEffective(ch, fe, dr.buildType, null), fe.gameMode, dr.buildType, null).tune;
  return M.printedTuneKey(ch, tune, fe.gameMode, suOf(fe.gameMode));
};
const codeKey = code => {
  const dec = M.decodeTune(code);
  const inc = M.sanitizeTune(dec);
  const sel = M.carriedSel(Object.fromEntries(M.SHARE_PART_IDS.map(id => [id, true])), dec.meta.carries);
  const m = M.mergeTune({ ch: M.DEF_CH, fe: M.DEF_FE, dr: M.DEF_DR }, inc, sel);
  return keyOf(m.ch, m.fe, m.dr);
};

const rows = [];
for (const game of GAMES) for (const [cn, co] of CHS) for (const [bn, bo] of BALS)
  for (const hz of HZ) for (const [rn, ro] of REAR) {
    const note = `${game} ${cn} ${bn} ${hz} Hz ${rn}`;
    const fe = { gameMode: game, arbMode: 'auto', rideStiffness: hz, ...bo, ...ro };
    const ch = { ...M.DEF_CH, ...co };
    const code = M.encodeTune(ch, { ...M.DEF_FE, ...fe }, M.DEF_DR, 'pro');
    rows.push({ kind: 'code', note, game, code, key: codeKey(code) });
    if (cn === 'default' && (hz === 1.75 || hz === 2.8)) {
      const key = keyOf(co, fe, {});
      const rawFe = { ...fe, schemaV: 2 };
      rows.push({ kind: 'persisted', note, game, ch: { ...co, schemaV: 2 }, fe: rawFe, key });
      rows.push({ kind: 'entry', note, game, ch: { ...co, schemaV: 2 }, fe: rawFe, dr: {}, key });
    }
  }
process.stdout.write('[\n' + rows.map(r => JSON.stringify(r)).join(',\n') + '\n]\n');
