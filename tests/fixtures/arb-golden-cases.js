// The case grid behind arb-golden.json, shared by make-arb-golden.js (which records it) and
// tests-wheel.js (which re-solves it against the current index.html). One copy, so the two can't
// disagree about what a row means.
const GAMES = ['horizon', 'motorsport', 'beamng'];
const CHS = [
  ['default', {}],
  ['tall narrow', { cgHeight: 0.62, trackF: 1.42, trackR: 1.40, frontBias: 58 }],
];
const STIFF = [
  ['AUTO 0', { arbMode: 'auto', arbAutoOffset: 0 }],
  ['AUTO -40', { arbMode: 'auto', arbAutoOffset: -40 }],
  ['SHARE 0', { arbMode: 'share', arbShareMan: 0 }],
  ['SHARE 25', { arbMode: 'share', arbShareMan: 25 }],
  ['ROLL 0.8', { arbMode: 'roll', arbTargetRollMan: 0.8 }],
  ['ROLL 2.5', { arbMode: 'roll', arbTargetRollMan: 2.5 }],
  ['BASIC 20', { arbMode: 'basic', arbBasicMan: 20 }, 'forza'],
  ['BASIC 70', { arbMode: 'basic', arbBasicMan: 70 }, 'forza'],
  ['MAN', { arbMode: 'man' }],
];
const BALS = [
  ...[-30, 0, 30].flatMap(b => [
    [`WEIGHT bias ${b}`, { arbBalMode: 'weight', arbBias: b }],
    [`WEIGHT OPP bias ${b}`, { arbBalMode: 'weight', arbSplitOpposite: true, arbBias: b }],
    [`CHASSIS bias ${b}`, { arbBalMode: 'chassis', arbBias: b }],
    [`NEUTRAL CANCEL bias ${b}`, { arbBalMode: 'neutral', arbBias: b }],
    [`NEUTRAL EQUAL bias ${b}`, { arbBalMode: 'neutral', arbNeutralEqual: true, arbBias: b }],
  ]),
  ...['mech', 'coSolve'].flatMap(m => [0, 0.06, -0.08].map(d =>
    [`${m === 'mech' ? 'MECH' : 'CO-SOLVE'} natural${d ? (d > 0 ? '+' : '') + d : ''}`, { arbBalMode: m, arbBalTarget: d }])),
];
const RIDE = [
  ['1.5 Hz', { rideStiffness: 1.5 }],
  ['2.8 Hz ×1.15', { rideStiffness: 2.8, rearHzMode: 'multiplier', rearHzMult: 1.15 }],
];

const CASES = [];
for (const game of GAMES) for (const [cn, co] of CHS) for (const [sn, so, only] of STIFF) {
  if (only === 'forza' && game === 'beamng') continue;
  for (const [bn, bo] of BALS) for (const [rn, ro] of RIDE)
    CASES.push({ note: `${game} ${cn} ${sn} ${bn} ${rn}`, ch: co, fe: { gameMode: game, ...so, ...bo, ...ro } });
}

const load = src => {
  const slice = (a, b) => {
    const i = src.indexOf(a), j = src.indexOf(b, i);
    if (i < 0 || j < 0) throw new Error(`index.html slice failed: "${a}" .. "${b}"`);
    return src.slice(i, j);
  };
  const NAMES = ['DEF_CH', 'DEF_FE', 'DEF_DR', 'resolveFeEffective', 'solveTune', 'printedTuneKey', 'springUnit'];
  return new Function('localStorage',
    slice('// ── colour meanings ──', 'const arbRowMeta=') + '\n' +
    slice('const DEF_CH=', 'const BRAKE_BIAS_SCALE=') + '\n' +
    slice('const GAME_MODE_ENC=', 'const CODEC_FIELDS=') + '\n' +
    slice('const CODEC_FIELDS=', 'const useTwoTap=') +
    `\nreturn{${NAMES.join(',')}};`)({ getItem: () => null });
};

// Only the fields the 1-WHEEL change adds to the tune (its readout, and the pre-click split its seed
// reads) are left out of the hash, so a new readout doesn't read as drift; every value that existed
// before is in it.
const NEW_FIELDS = ['arbWheel', 'arbSplitRF'];
const solveCase = (M, c) => {
  const ch = { ...M.DEF_CH, ...c.ch }, fe = { ...M.DEF_FE, ...c.fe }, dr = M.DEF_DR;
  const tune = M.solveTune(ch, M.resolveFeEffective(ch, fe, dr.buildType, null), fe.gameMode, dr.buildType, null).tune;
  const kept = Object.fromEntries(Object.entries(tune).filter(([k]) => !NEW_FIELDS.includes(k)));
  const su = fe.gameMode === 'beamng' ? null : M.springUnit('lbin');
  return {
    key: M.printedTuneKey(ch, tune, fe.gameMode, su),
    json: JSON.stringify(kept),
    tune,
  };
};

module.exports = { CASES, load, solveCase };
