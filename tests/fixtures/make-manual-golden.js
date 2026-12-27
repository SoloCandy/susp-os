#!/usr/bin/env node
// Golden printed tunes from before MANUAL springs and dampers
// (docs/superpowers/specs/2026-12-27-manual-springs-dampers-design.md).
//
// Loads index.html AS IT WAS at a git ref (default HEAD; the fixture was made on the commit before
// MANUAL) and records the tune the page printed then (printedTuneKey) for 600 seeded random tunes.
// tests-manual.js checks that every one still prints the same with MANUAL off. Re-running it on a
// later ref makes a different fixture: don't, unless a solver change is meant to move printed tunes.
//
//   node tests/fixtures/make-manual-golden.js b7212da > tests/fixtures/manual-golden.json
//
// Rows: {ch, fe, key}, ch and fe holding only what differs from DEF_CH / DEF_FE. Solved on STREET.
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const ref = process.argv[2] || 'HEAD';
const src = execFileSync('git', ['-C', path.join(__dirname, '..', '..'), 'show', `${ref}:index.html`],
  { encoding: 'utf8', maxBuffer: 64 << 20 });
const slice = (a, b) => {
  const i = src.indexOf(a), j = src.indexOf(b, i);
  if (i < 0 || j < 0) throw new Error(`index.html slice failed: "${a}" .. "${b}"`);
  return src.slice(i, j);
};
const NAMES = ['DEF_CH', 'DEF_FE', 'solveTune', 'resolveFeEffective', 'printedTuneKey', 'springUnit'];
const M = new Function('localStorage',
  slice('// ── colour meanings ──', 'const arbRowMeta=') + '\n' +
  slice('const DEF_CH=', 'const BRAKE_BIAS_SCALE=') + '\n' +
  slice('const GAME_MODE_ENC=', 'const CODEC_FIELDS=') +
  `\nreturn{${NAMES.join(',')}};`)({ getItem: () => null });

// mulberry32: the same rows on every machine.
let seed = 20261227;
const rnd = () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
const pick = a => a[Math.floor(rnd() * a.length)];
const num = (lo, hi, dp = 0) => +(lo + rnd() * (hi - lo)).toFixed(dp);

const GAMES = ['horizon', 'motorsport', 'beamng'];
const suOf = g => g === 'beamng' ? null : M.springUnit('lbin');
const rows = [];
for (let i = 0; i < 600; i++) {
  const gameMode = GAMES[i % 3];
  const ch = {
    ...pick([{}, { weight: 2400, frontBias: 44, layout: 'RWD' }, { weight: 4200, frontBias: 60, layout: 'FWD' }]),
    ...(rnd() < 0.6 ? { rideHeightF: num(0.09, 0.2, 3), rideHeightR: num(0.09, 0.2, 3) } : {}),
    ...(rnd() < 0.4 ? { motionRatioF: 0.7, motionRatioR: 0.85 } : {}),
  };
  const fe = {
    gameMode, rideStiffness: num(1, 4, 2), rideRef: pick(['front', 'rear', 'shared']),
    rearHzMode: pick(['multiplier', 'flatRide', 'independent', 'mech', 'shared']), rearHzMult: num(0.7, 1.7, 2), rearHzMan: num(1, 4, 2),
    arbMode: pick(['auto', 'roll', 'share', 'man', 'basic', 'wheel']), arbBias: pick([0, num(-50, 50)]),
    arbManF: gameMode === 'beamng' ? num(5000, 40000) : num(1, 40, 1), arbManR: gameMode === 'beamng' ? num(5000, 40000) : num(1, 40, 1),
    arbBalMode: pick(['weight', 'mech', 'coSolve', 'neutral', 'chassis']), arbBalDelta: pick([0, 0.05, -0.05]),
    dampCharMode: pick(['zeta', 'settle']), reboundZeta: num(5, 160), settleTarget: num(0.2, 1.4, 2),
    dampBalMode: pick(['standard', 'sync', 'hybrid', 'neutral']), dampingBias: num(-50, 50),
    dampingMode: pick(['ratio', 'independent', 'landing']), bumpRatio: num(10, 100), bumpZeta: num(5, 110), landingPct: num(20, 250),
    bumpBalMode: pick(['same', 'standard', 'sync', 'hybrid', 'neutral', 'catch']), bumpDampingBias: num(-50, 50),
  };
  const c = { ...M.DEF_CH, ...ch }, f = { ...M.DEF_FE, ...fe };
  const { tune } = M.solveTune(c, M.resolveFeEffective(c, f, 'street', null), gameMode, 'street', null);
  rows.push({ ch, fe, key: M.printedTuneKey(c, tune, gameMode, suOf(gameMode)) });
}
process.stdout.write('[\n' + rows.map(r => JSON.stringify(r)).join(',\n') + '\n]\n');
