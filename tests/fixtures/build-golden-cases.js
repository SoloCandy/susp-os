// The case grid behind build-golden.json, shared by make-build-golden.js (which records it) and
// tests-build.js (which re-solves it against the current index.html). One copy, so the two can't
// disagree about what a row means.
//
// It pins every printed value Build Type reaches (docs/KNOWN_ISSUES.md "RACE is TRACK with more
// camber" lists the tables): the suspension (printedTuneKey, which RANGE's band reaches), the five
// alignment values, the camber target and alignment's balance lean, the diff's locks and centre,
// and the BRAKES REC centre. Plus a share code made at the recording ref, and what that code
// prints when decoded there, so a later app must read every old code to the same tune.
//
// 7 builds × 3 layouts × 3 tiers × 3 games × 2 chassis × 3 alignment states × 2 feel = 2,268 rows.
const BUILDS = ['street', 'track', 'race', 'drift', 'rally', 'offroad', 'drag'];
const LAYOUTS = ['FWD', 'RWD', 'AWD'];
const TIERS = ['beginner', 'intermediate', 'pro'];
const GAMES = ['horizon', 'motorsport', 'beamng'];
const CHS = [
  ['default', {}],
  ['tall narrow', { cgHeight: 0.62, trackF: 1.42, trackR: 1.40, frontBias: 58 }],
];
// AUTO alone; AUTO with every alignment offset and diff intent moved; MANUAL alignment.
const ALIGN = [
  ['AUTO', {}],
  ['AUTO+ofs', { alignOfsCamberF: -0.5, alignOfsCamberR: 0.3, alignOfsToeF: 0.1, alignOfsToeR: -0.05, alignOfsCaster: 0.7,
    diffBiasExit: 10, diffBiasEntry: -8, diffFrontExitBias: 6 }],
  ['MANUAL', { alignManual: true, alignManCamberF: -2.2, alignManCamberR: -1.4, alignManToeF: 0.05, alignManToeR: 0.15, alignManCaster: 6.1 }],
];
// A soft default feel, and a stiff one that aims at the build's RANGE band (MECH solves to it), so
// the band reaches the springs and bars.
const FEEL = [
  ['1.5 Hz', { rideStiffness: 1.5 }],
  ['2.8 Hz ×1.15 RANGE MECH', { rideStiffness: 2.8, rearHzMode: 'multiplier', rearHzMult: 1.15,
    arbBalMode: 'mech', arbBalTargetMode: 'range' }],
];

const CASES = [];
for (const build of BUILDS) for (const layout of LAYOUTS) for (const tier of TIERS) for (const game of GAMES)
  for (const [cn, co] of CHS) for (const [an, ao] of ALIGN) for (const [fn, fo] of FEEL)
    CASES.push({ note: `${build} ${layout} ${tier} ${game} ${cn} ${an} ${fn}`, tier,
      ch: { layout, ...co }, fe: { gameMode: game, ...fo }, dr: { buildType: build, ...ao } });

const NAMES = ['DEF_CH', 'DEF_FE', 'DEF_DR', 'resolveFeEffective', 'solveTune', 'printedTuneKey', 'springUnit',
  'computeAlignment', 'alignOut', 'alignInGame', 'alignBalanceOf', 'camberGainOf', 'alignDrOut', 'computeDiff',
  'encodeTune', 'decodeTune', 'sanitizeTune', 'CODEC_FIELDS'];
// brakeRecOf exists from the commit that moved the REC centre out of App; before it, null. The camber
// target helpers exist from the commit that made the target a control (codec id 127); before it, null.
const load = src => {
  const slice = (a, b) => {
    const i = src.indexOf(a), j = src.indexOf(b, i);
    if (i < 0 || j < 0) throw new Error(`index.html slice failed: "${a}" .. "${b}"`);
    return src.slice(i, j);
  };
  return new Function('localStorage',
    slice('// ── colour meanings ──', 'const arbRowMeta=') + '\n' +
    slice('const DEF_CH=', 'const BRAKE_BIAS_SCALE=') + '\n' +
    slice('const GAME_MODE_ENC=', 'const CODEC_FIELDS=') + '\n' +
    slice('const CODEC_FIELDS=', 'const useTwoTap=') +
    `\nreturn{${NAMES.join(',')},brakeRecOf:typeof brakeRecOf==='function'?brakeRecOf:null,` +
    `camber:typeof camberTargetOf==='function'?{camberTargetOf,camberTargetDefOf,camberTargetClamp,CAMBER_TARGET_BY_BUILD}:null};`)({ getItem: () => null });
};

const KEYS = ['camberF', 'camberR', 'toeF', 'toeR', 'caster'];
const cap = k => k[0].toUpperCase() + k.slice(1);
const DIFF_KEYS = ['accel', 'decel', 'frontAccel', 'frontDecel', 'rearAccel', 'rearDecel', 'center'];
// Everything printed for (ch, fe, dr) at a tier, as App computes it (alignOut, alignBalanceOf in
// INT/PRO, computeDiff on the effective fe, the REC centre). Only output fields: a field a later
// change adds beside them (a `why`, a label) is not part of the print.
const printOf = (M, ch, fe, dr, tier) => {
  const feR = M.resolveFeEffective(ch, fe, dr.buildType, null);
  const solved = M.solveTune(ch, feR, fe.gameMode, dr.buildType, null);
  const tune = solved.tune, feEff = solved.target == null ? feR : { ...feR, arbBalTarget: solved.target };
  const su = fe.gameMode === 'beamng' ? null : M.springUnit('lbin');
  // The base applied (codec id 137); a ref from before it solved from the build.
  // As App passes it: Beginner aims at the base's default whatever the stored target says.
  const auto = M.computeAlignment(ch, tune, ch.layout, 'alignBase' in M.DEF_DR ? dr.alignBase : dr.buildType, tier === 'beginner' ? null : dr.alignCamberTarget);
  const al = M.alignOut(auto, dr, tier, fe.gameMode);   // as App passes it; an older ref ignores the game
  const { camberGain, rearGainMult } = M.camberGainOf(ch, ch.layout);
  const bal = tier === 'beginner' ? { toeF: 0, toeR: 0, camber: 0 } : M.alignBalanceOf(al, auto.target, auto.roll ?? tune.rollDeg, camberGain, rearGainMult);  // App passes autoAlign.roll; older refs have none
  const diff = M.computeDiff(ch, feEff, dr);
  const rec = M.brakeRecOf ? M.brakeRecOf(ch, dr.buildType, tier).bias : null;
  return {
    key: M.printedTuneKey(ch, tune, fe.gameMode, su),
    align: KEYS.map(k => M.alignInGame(k, al['rec' + cap(k)], fe.gameMode)),
    limit: KEYS.map(k => !!al.limit[k]),
    target: [auto.target.camberF, auto.target.camberR],
    bal: [bal.toeF, bal.toeR, bal.camber],
    diff: DIFF_KEYS.map(k => diff[k] ?? null),
    diffBal: [diff.bDiffAccel ?? null, diff.bDiffDecel ?? null],
    brake: rec,
    auto,
  };
};
const solveCase = (M, c) => {
  const ch = { ...M.DEF_CH, ...c.ch }, fe = { ...M.DEF_FE, ...c.fe }, dr = { ...M.DEF_DR, alignBase: c.dr.buildType, ...c.dr };   // the build's suggestion applied: what every row recorded
  const p = printOf(M, ch, fe, dr, c.tier);
  return { p, code: M.encodeTune(ch, fe, M.alignDrOut(p.auto, dr), c.tier) };
};
// A code as LOAD CODE reads it: decoded, sanitized, over the defaults; printed at the case's tier.
const printCode = (M, code, tier) => {
  const s = M.sanitizeTune(M.decodeTune(code));
  return printOf(M, { ...M.DEF_CH, ...s.ch }, { ...M.DEF_FE, ...s.fe }, { ...M.DEF_DR, ...s.dr }, tier);
};
// A print as the fixture stores it: the readable parts as strings, every value in the hash.
const rowOf = (p, crypto) => {
  const { auto, ...out } = p;
  return {
    key: out.key, align: out.align.join('|'), diff: out.diff.join('|'), brake: out.brake,
    hash: crypto.createHash('sha1').update(JSON.stringify({ ...out, brake: undefined })).digest('hex').slice(0, 16),
  };
};

module.exports = { CASES, load, printOf, solveCase, printCode, rowOf };
