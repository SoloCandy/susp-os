#!/usr/bin/env node
// SUSP.OS — the flag list (flagsOf)
//
// Every warning about a tune comes from one pure function, flagsOf(ctx), outside App
// (docs/superpowers/specs/2026-12-23-flags-panel-design.md). This suite reads it out of the real
// index.html, solves real tunes with the app's own functions, and checks:
//   - every catalogue flag has a case that raises it and a near neighbour that does not;
//   - every flag has a title, a detail, a level, an axle, a fingerprint and a source, ids are
//     unique, and detail and fix are plain data (strings and {term}), never JSX;
//   - every control and source is a part of the page that exists in that tier and game;
//   - the rules: one cause one flag, the clamped axle, bump stops in LANDING only;
//   - the default car and every factory preset raise no Missed flag, and no Check or Missed flag is up on
//     most ordinary tunes; a landing flag is never one step's rounding;
//   - a fingerprint moves only with the values behind its flag;
//   - the panel's grouping and order, the button's state, and where each link leads. Whether a link's
//     target is drawn is tests/browser/smoke.mjs's to check.
//
// ctxOf below builds flagsOf's input the way App does. If App's call changes, change it here.
//
// No dependencies. Run it by hand:  node tests/tests-flags.js

const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').replace(/\r\n?/g, '\n');
const srcStart = html.indexOf('>', html.indexOf('<script id="app-source"')) + 1;
const SRC = html.slice(srcStart, html.indexOf('</script>', srcStart));

let pass = 0, fail = 0;
const t = (name, fn) => {
  let r;
  try { r = fn(); } catch (e) { r = `threw: ${e.message}`; }
  if (r === true || r === undefined || r === '') { pass++; console.log(`  ✓  ${name}`); }
  else { fail++; console.log(`  ✗  ${name}\n       ${r}`); }
};

// ── extraction ───────────────────────────────────────────────────────────────
const slice = (a, b) => {
  const i = SRC.indexOf(a), j = SRC.indexOf(b, i + 1);
  if (i < 0 || j < 0) throw new Error(`index.html slice failed: "${a}" .. "${b}"`);
  return SRC.slice(i, j);
};
const FLAGS_SRC = slice('// ── flags: every warning about the tune, in one list ──', '// ── end of flags ──');
const NAMES = ['DEF_CH', 'DEF_FE', 'DEF_DR', 'resolveFeEffective', 'solveTune', 'computeAlignment', 'alignOut', 'alignBeyondReach',
  'brakeRecOf', 'gripBrakeBiasOf', 'entryBrakeBiasFor', 'exitSplitOf', 'phaseRsOf', 'phaseInOf', 'awdCenterOf', 'driveFrontOf',
  'balTargetModeOf', 'hasBalTargetSolve', 'hasRideHeights', 'diffTypeOf', 'limitsOf', 'landingAxesOf', 'landingCatchDrop', 'landingCaughtOf', 'landingShort', 'balanceEnvelope', 'staggerTermOf', 'BUILD_TYPICAL', 'settleTimeFromZeta',
  'BRAKE_BIAS_MIN', 'BRAKE_BIAS_MAX', 'HZ_MIN', 'HZ_MAX', 'KG_TO_LB', 'natBalRefOf', 'PRESET_SAVES', 'presetExitOf',
  'HIDE_BY_ID', 'HIDE_ITEMS', 'hideItemTiers', 'FLAG_BEG_SPOTS', 'flagsOf', 'arbAdviceOf',
  'SECTION_VIS', 'flagSecOf', 'flagGroupsOf', 'flagButtonOf', 'flagsBySpot', 'flagSpotWhere', 'outCardOf', 'flagResultOf',
  'BEG_LOCK', 'hzClampedOf', 'flagGone', 'flagRowsMissed', 'flagMissedAt', 'landingStopsOf', 'landingViewOf', 'speedText'];
const M = new Function('localStorage',
  slice('// ── colour meanings ──', 'const arbRowMeta=') + '\n' +
  slice('const GUIDE_STAGGER_WARN=', '// The Balance Guide\'s MOVE line') + '\n' +
  slice('const DEF_CH=', '// Retired HIDE_ITEMS ids') + '\n' +
  slice('const GAME_MODE_ENC=', 'const CODEC_FIELDS=') + '\n' +
  slice('const PRESET_SAVES=', '// Vehicle DNA factory archetypes') + '\n' +
  slice('const fieldEnd=', '// "= FRONT"') + '\n' +
  slice('const BUILD_LABEL=', '\n') + '\n' + slice('const buildLabelOf=', '\n') + '\n' +
  slice('const fmtSigned=', 'const BiasSeg=') + '\n' +
  slice('const fmtPct=', '\n') + '\n' + FLAGS_SRC +
  `\nreturn{${NAMES.join(',')}};`)({ getItem: () => null });

const GAMES = ['horizon', 'motorsport', 'beamng'], TIERS = ['beginner', 'intermediate', 'pro'], LAYOUTS = ['FWD', 'RWD', 'AWD'];
const LEVELS = ['missed', 'risk', 'check'];
const IMPERIAL = { mass: false, len: false, speed: false }, METRIC = { mass: true, len: true, speed: true };

// flagsOf's input, as App builds it: the solve, alignment, the brake bias and the two PRO solvers.
const ctxOf = ({ tier = 'pro', ch: c = {}, fe: f = {}, dr: d = {}, metric = IMPERIAL }) => {
  const ch = { ...M.DEF_CH, ...c }, fe = { ...M.DEF_FE, ...f }, dr = { ...M.DEF_DR, ...d }, gm = fe.gameMode, beg = tier === 'beginner';
  const rec = M.brakeRecOf(ch, dr.buildType, tier).bias, stock = !beg && !!dr.brakeStock;
  const brakeGrip = !stock && tier === 'pro' && dr.brakeCentre === 'grip', brakeEntry = !stock && tier === 'pro' && dr.brakeCentre === 'entry';
  const brakeCentre = brakeGrip ? Math.round(M.gripBrakeBiasOf(ch, dr.brakeDecel)) : rec;
  const hold = v => Math.max(M.BRAKE_BIAS_MIN, Math.min(M.BRAKE_BIAS_MAX, v));
  const set = beg ? rec : stock ? null : hold(brakeCentre - (dr.brakeBiasShift ?? 0));
  const phaseOn = M.balTargetModeOf(fe) === 'phase';
  const driveF = M.driveFrontOf({ layout: ch.layout, center: M.awdCenterOf(ch, dr, gm) });
  const ph = phaseOn ? (brakeEntry ? { brk: dr.brakeEntryTarget ?? 0, driveF } : { brakeBias: set, driveF }) : null;
  const feR = M.resolveFeEffective(ch, fe, dr.buildType, ph), s = M.solveTune(ch, feR, gm, dr.buildType, ph), tune = s.tune;
  const autoAlign = M.computeAlignment(ch, tune, ch.layout, dr.alignBase, beg ? null : dr.alignCamberTarget, beg ? 'corner' : dr.alignAuto, dr.alignRestTarget);
  const exitOn = dr.diffSplitMode === 'exit' && tier === 'pro' && ch.layout === 'AWD' && !dr.diffManual && M.diffTypeOf(dr, gm) !== 'sport'
    && !(phaseOn && M.hasBalTargetSolve(fe));
  const entrySolve = brakeEntry ? M.entryBrakeBiasFor(ch, tune, dr.brakeEntryTarget ?? 0) : null;
  const target = s.target ?? feR.arbBalTarget;
  return { ch, fe, dr, tier, physics: s.physics, tune, target, arbAdvice: M.arbAdviceOf({ ch, fe, build: dr.buildType, phaseIn: ph, tune, target }), lim: M.limitsOf(gm), metric,
    autoAlign, align: M.alignOut(autoAlign, dr, tier, gm), alignReach: beg ? [] : M.alignBeyondReach(autoAlign, dr, gm),
    brakeBias: !beg && entrySolve ? hold(Math.round(entrySolve.bias)) : set, brakeCentre, brakeGrip, brakeEntry, entrySolve,
    exitSplit: exitOn ? M.exitSplitOf(ch, M.phaseRsOf(ch, tune), dr.diffExitTarget ?? 0) : null };
};
const flags = c => M.flagsOf(ctxOf(c));
const ids = c => flags(c).map(x => x.id);
const get = (c, id) => flags(c).find(x => x.id === id);
const textOf = parts => parts.filter(p => typeof p === 'string').join(' ');
const NAMED = Object.fromEntries(M.HIDE_ITEMS.map(it => [it.id, it]));

const RH = { rideHeightF: 0.13, rideHeightR: 0.12 };
const mech = v => ({ arbBalMode: 'mech', arbBalTargetMode: 'abs', arbBalAbs: v });
const measured = (ch = {}) => ({ ...ch, useMeasuredNatBal: true, measuredNatBal: 0.5, measuredNatBalHz: 2, measuredNatBalRef: M.natBalRefOf({ ...M.DEF_CH, ...ch }) });

// ── the catalogue: [id, level, a case that raises it, a neighbour that does not] ─────────────
const CATALOGUE = [
  ['arb.rollTarget', 'missed', { fe: { arbMode: 'roll', arbTargetRollMan: 5 } }, { fe: { arbMode: 'roll', arbTargetRollMan: 1.8 } }],
  ['arb.wheelCap', 'missed', { fe: { arbMode: 'wheel', arbWheelMan: 0 } }, { fe: { arbMode: 'wheel', arbWheelMan: 20 } }],
  ['arb.balTarget', 'missed', { fe: mech(0.9) }, { fe: mech(0.55) }],
  ['arb.shareTarget', 'missed', { fe: { arbMode: 'share', arbShareMan: 80, rideStiffness: 4 } }, { fe: { arbMode: 'share', arbShareMan: 15 } }],
  ['arb.biasStep', 'missed', { fe: { arbMode: 'basic', arbBasicMan: 0, arbBias: 50 } }, { fe: { arbBias: 5 } }],
  ['arb.neutral', 'missed', { fe: { arbBalMode: 'neutral', arbMode: 'basic', arbBasicMan: 0, rearHzMult: 1.6 } }, { fe: { arbBalMode: 'neutral', rearHzMult: 1.05 } }],
  ['arb.balEdge', 'risk', null, { fe: mech(0.55) }], // found by search below: it needs a target met with a bar on its stop
  ['ride.hzClamp', 'missed', { fe: { rideStiffness: 5.5, rearHzMult: 2 } }, { fe: { rideStiffness: 2, rearHzMult: 2 } }],
  ['ride.liftRisk', 'risk', { fe: { ...mech(0.75), arbBalMode: 'coSolve', springShareAuto: false, springShare: 100 } }, { fe: { ...mech(0.5), arbBalMode: 'coSolve' } }],
  ['ride.flatRatio', 'risk', { fe: { rearHzMode: 'flatRide', rideStiffness: 3.5, targetSpeed: 60 } }, { fe: { rearHzMode: 'flatRide', rideStiffness: 1.5, targetSpeed: 180 } }],
  ['damp.clicks', 'missed', { fe: { rideStiffness: 5, reboundZeta: 150 } }, {}],
  ['damp.crit', 'missed', { fe: { dampBalMode: 'sync', reboundZeta: 90, dampingBias: -50 } }, { fe: { dampBalMode: 'sync', reboundZeta: 60 } }],
  ['damp.landing', 'missed', { ch: RH, fe: { dampingMode: 'landing', landingPct: 600 } }, { ch: RH, fe: { dampingMode: 'landing', landingPct: 75, bumpBalMode: 'catch', rideStiffness: 2.5 } }],
  ['damp.settleTarget', 'missed', { fe: { dampCharMode: 'settle', settleTarget: 0.10 } }, { fe: { dampCharMode: 'settle', settleTarget: 0.21 } }],
  ['damp.manRange', 'missed', { fe: { dampCharMode: 'man', rebManF: 25, rebManR: 5 } }, { fe: { dampCharMode: 'man', rebManF: 20, rebManR: 5 } }],
  ['damp.over', 'risk', { fe: { reboundZeta: 130 } }, { fe: { reboundZeta: 80 } }],
  ['damp.under', 'risk', { fe: { reboundZeta: 25 } }, { fe: { reboundZeta: 60 } }],
  ['damp.crossed', 'risk', { fe: { dampingMode: 'independent', bumpZeta: 80, reboundZeta: 50 } }, { fe: { dampingMode: 'independent', bumpZeta: 40, reboundZeta: 70 } }],
  ['brake.entry', 'missed', { ch: { frontBias: 35, cgHeight: 0.40 }, dr: { brakeCentre: 'entry', brakeEntryTarget: 3 } }, { dr: { brakeCentre: 'entry', brakeEntryTarget: 0 } }],
  ['brake.limit', 'missed', { dr: { brakeBiasShift: 40 } }, { dr: { brakeBiasShift: 5 } }],
  ['align.limit', 'missed', { dr: { alignOfsCamberF: -4.5 } }, { dr: { alignOfsCamberF: -0.5 } }],
  ['align.reach', 'risk', { dr: { alignManual: true, alignManCamberF: -7 } }, { dr: { alignManual: true, alignManCamberF: -4 } }],
  ['diff.exitTarget', 'missed', { ch: { layout: 'AWD' }, dr: { diffType: 'race', diffSplitMode: 'exit', diffExitTarget: 10 } }, { ch: { layout: 'AWD' }, dr: { diffType: 'race', diffSplitMode: 'exit', diffExitTarget: 2 } }],
  ['out.belowZero', 'missed', { ch: { jbOffsetBumpR: 90000 }, fe: { gameMode: 'beamng' } }, { ch: { jbOffsetBumpR: -1000 }, fe: { gameMode: 'beamng' } }],
  ['susp.bumpStops', 'risk', null, { ch: RH, fe: { dampingMode: 'landing' } }], // see "bump stops" below
  ['grip.lift', 'risk', { ch: { cgHeight: 1.3 } }, {}],
  ['model.fit', 'check', { ch: { rideHeightF: -0.4, rideHeightR: -0.4 } }, { fe: { rideStiffness: 1.5 } }], // no ride height the boxes take gets there: a tyre's radius alone clears the CG floor
  ['cal.natBal', 'check', { ch: { ...measured(), frontBias: 60 } }, { ch: measured() }],
  ['cal.arbScale', 'check', { ch: { useMeasuredArbClick: true, measuredArbClick: 500, measuredArbNat: 0.5 } }, {}],
  ['car.unusual', 'check', { ch: { weight: 20000 } }, {}],
  ['car.tyres', 'check', { ch: { ...RH, useRideHeightCG: true, tyreF: '265' } }, { ch: { ...RH, useRideHeightCG: true } }],
];
const isId = (x, id) => x === id || (id === 'car.unusual' && x.startsWith('car.unusual.'));

// A MECH target the bars just reach, one of them on its stop: the first in a fine sweep.
const EDGE = (() => {
  for (let v = 0.40; v < 0.80; v += 0.0025) { const c = { fe: mech(+v.toFixed(4)) }; if (ids(c).includes('arb.balEdge')) return c; }
  return null;
})();
CATALOGUE.find(r => r[0] === 'arb.balEdge')[2] = EDGE;

console.log('\n── every catalogue flag ──');
for (const [id, level, on, off] of CATALOGUE) {
  if (id !== 'susp.bumpStops') t(`${id}: raised, as ${level}`, () => {
    if (!on) return 'no case raises it';
    const f = flags(on).find(x => isId(x.id, id));
    return !f ? `not raised; got ${ids(on).join(', ') || 'none'}` : f.level === level || `level ${f.level}`;
  });
  t(`${id}: not raised by its neighbour`, () => !ids(off).some(x => isId(x, id)) || 'raised');
}

// ── a broad grid, for what must hold of every flag anywhere ──────────────────
const GRID = [];
{
  const rows = CATALOGUE.flatMap(r => [r[2], r[3]]).filter(Boolean);
  const more = [
    { ch: RH, fe: { dampingMode: 'landing', landingPct: 300, bumpBalMode: 'catch', bumpDampingBias: 50 } },
    { ch: RH, fe: { rideRef: 'shared', rearHzMode: 'shared', rideStiffness: 5.9 } },
    { ch: { layout: 'AWD' }, fe: { rearHzMode: 'mech', arbBalTargetMode: 'range', arbBalDelta: 0.2 } },
    { fe: { rearHzMode: 'mech', arbBalTargetMode: 'abs', arbBalAbs: 0.95, rideRef: 'rear', rideStiffness: 3 } },
    { fe: { arbMode: 'man', arbManF: 65, arbManR: 1, rearHzMode: 'mech', arbBalTargetMode: 'abs', arbBalAbs: 0.9 } },
    { fe: { ...mech(0.9), arbMode: 'wheel', arbWheelMan: 5 } }, { fe: { ...mech(0.15), arbMode: 'roll', arbTargetRollMan: 0.5 } },
    { ch: { weight: 900, frontBias: 25, wheelbase: 0.3, trackF: 0.9, trackR: 0.9, cgHeight: 0.1, rideHeightF: 2, rideHeightR: 2 } },
    { ch: { frontBias: 68 }, dr: { alignAuto: 'terrain', alignOfsCaster: 5, brakeCentre: 'grip', brakeBiasShift: -20 } },
    { ch: { jbOffsetArbF: 1e6, jbOffsetSpringR: 1e6, jbOffsetRebF: 1e6 } },
  ];
  for (const r of [...rows, ...more]) for (const tier of TIERS) for (const g of GAMES)
    GRID.push({ tier, ch: r.ch, dr: r.dr, fe: { ...r.fe, gameMode: g } });
}
const GRID_FLAGS = GRID.flatMap(c => flags(c).map(x => ({ x, c })));
const bad = f => { const out = [...new Set(GRID_FLAGS.map(({ x, c }) => { const r = f(x, c); return r ? `${x.id} (${c.tier}, ${c.fe.gameMode}): ${r}` : null; }).filter(Boolean))]; return out.slice(0, 4).join('; '); };

console.log('\n── every flag, over the grid ──');
t('title, detail, level, axle, sources and fingerprint are all there', () => bad(x =>
  !x.title ? 'no title' : !Array.isArray(x.detail) || !textOf(x.detail) ? 'no detail' : !LEVELS.includes(x.level) ? `level ${x.level}`
  : ![null, 'F', 'R', 'both'].includes(x.axle) ? `axle ${x.axle}` : !x.sources?.length ? 'no source' : typeof x.fp !== 'string' || !x.fp ? 'no fp' : !('control' in x) ? 'no control field' : null));
t('every flag says what to change', () => bad(x => !Array.isArray(x.fix) || !textOf(x.fix) ? 'no fix' : null));
t('detail and fix are strings and glossary terms, with no broken values', () => bad(x => [...x.detail, ...x.fix].map(p =>
  typeof p === 'string' ? (/undefined|NaN|null|\[object/.test(p) ? `"${p}"` : p !== p.trim() || /  /.test(p) ? `stray space in "${p}"` : null)
  : p && Object.keys(p).join() === 'term' ? (SRC.includes(`{id:'${p.term}',term:`) ? null : `no glossary entry ${p.term}`) : 'not a string or {term}').find(Boolean)));
t('ids are unique within a tune', () => GRID.map(c => { const l = ids(c); return new Set(l).size === l.length ? null : `${l.join(', ')}`; }).find(Boolean));
t('every id is in the catalogue', () => bad(x => CATALOGUE.some(r => isId(x.id, r[0])) ? null : 'not in it'));
const spotOk = (id, { tier, fe }) => {
  if (tier === 'beginner' && M.FLAG_BEG_SPOTS.includes(id)) return true;
  const it = NAMED[id];
  if (!it) return false;
  if (it.games && !it.games.includes(fe.gameMode)) return false;
  // The output rows show in every tier; HIDE_TIERS is only where the edit view can hide them.
  return tier === 'beginner' ? it.sec === 'output' && !it.tiers : M.hideItemTiers(it).includes(tier);
};
t('every control exists in that tier and game', () => bad((x, c) => x.control == null || spotOk(x.control, c) ? null : `control ${x.control}`));
t('every source exists in that tier and game', () => bad((x, c) => x.sources.map(s => spotOk(s, c) ? null : `source ${s}`).find(Boolean)));
t('every page id the list names is a real part of the page', () => {
  const lit = [...FLAGS_SRC.matchAll(/'((?:chassis|build|balance|align|arb|ride|dampers|brakes|drive|visuals|out|bar|beg)\.[\w.]+)'/g)].map(m => m[1])
    .filter(id => !CATALOGUE.some(r => r[0] === id));
  const unknown = [...new Set(lit)].filter(id => !NAMED[id] && !NAMED[id + 'F'] && !M.FLAG_BEG_SPOTS.includes(id)); // 'out.arb' + axle
  return lit.length > 20 ? unknown.join(', ') : 'found too few ids: the scan is broken';
});
t('the Beginner spots are controls Beginner draws', () => {
  const beg = slice("head('1 · YOUR CAR')", '{/* Section jump bar');
  const labels = { 'chassis.layout': 'label="Layout"', 'chassis.weight': 'label="Weight"', 'chassis.frontBias': 'label="Front Weight Bias"', 'build.type': 'guide="build.type"' };
  // The build suggestion's button is the one on the results, where alignView draws it for every tier.
  if (!/const action=<Hide id="align\.base"/.test(SRC)) return 'no align.base on the ALIGNMENT card';
  return M.FLAG_BEG_SPOTS.filter(id => id !== 'align.base' && !beg.includes(labels[id] ?? `guide="${id}"`)).join(', ');
});

console.log('\n── the rules ──');
t('the default car and every preset raise no Missed flag', () => {
  const found = [];
  const cars = [['default', {}, {}, null], ...Object.entries(M.PRESET_SAVES).map(([i, p]) => [p.name, p.fe, p.dr, p])];
  for (const [name, f, d, preset] of cars) for (const g of GAMES) for (const layout of LAYOUTS) for (const tier of TIERS) {
    const ex = preset && M.presetExitOf(preset, layout), dr = preset ? { ...d, diffBiasExit: layout === 'FWD' ? -ex || 0 : ex } : d;
    for (const x of flags({ tier, ch: { layout }, fe: { ...f, gameMode: g }, dr })) if (x.level === 'missed') found.push(`${name} ${g} ${x.id}`);
  }
  return [...new Set(found)].sort().join('; ');
});
t('OFFROAD\'s flag is its bump, scaled up off the 1-click floor, and a Risk', () => {
  const p = Object.values(M.PRESET_SAVES).find(p => p.dr.buildType === 'offroad'), c = { fe: { ...p.fe, gameMode: 'horizon' }, dr: p.dr };
  const { tune } = ctxOf(c), f = get(c, 'damp.clicks');
  return (f.level === 'risk' && tune.dampClamp.bmp === 'floor' && !tune.dampClamp.reb && /bump up off the 1-click floor/.test(textOf(f.detail))) || textOf(f.detail);
});
t('RIDE BALANCE MECH stopping short raises arb.balTarget, with no clamp set', () => {
  for (const cg of [{}, { layout: 'FWD', frontBias: 62 }, { frontBias: 40 }]) for (const v of [0.05, 0.1, 0.9, 0.95]) for (const hz of [1.5, 2, 3]) for (const arbMode of ['auto', 'man']) {
    const c = { ch: cg, fe: { rearHzMode: 'mech', arbBalTargetMode: 'abs', arbBalAbs: v, rideStiffness: hz, arbMode } }, x = ctxOf(c);
    if (x.physics.rearHzClamped || x.tune.mechBalClamped || Math.abs(x.tune.mechBalance - x.target) <= 0.01) continue;
    const l = M.flagsOf(x).map(f => f.id);
    return (l.includes('arb.balTarget') && !l.includes('ride.hzClamp')) || l.join(', ');
  }
  return 'no case stops short without a clamp';
});
t('and only that flag when the Hz clamped too, with the clamp in its detail', () => {
  for (const v of [0.05, 0.1, 0.85, 0.95]) for (const hz of [3, 4, 5]) for (const rideRef of ['front', 'rear', 'shared']) {
    const x = ctxOf({ fe: { rearHzMode: 'mech', arbBalTargetMode: 'abs', arbBalAbs: v, rideStiffness: hz, rideRef } });
    if (!x.physics.rearHzClamped || Math.abs(x.tune.mechBalance - x.target) <= 0.01) continue;
    const l = M.flagsOf(x), f = l.find(q => q.id === 'arb.balTarget');
    if (!f || l.some(q => q.id === 'ride.hzClamp')) return l.map(q => q.id).join(', ');
    return /limit and was clamped to/.test(textOf(f.detail)) || textOf(f.detail);
  }
  return 'no case misses with the Hz clamped';
});
t('ride.hzClamp names the axle that clamped', () => {
  const axle = fe => get({ fe }, 'ride.hzClamp')?.axle, out = [];
  // The spec's bug 1 case, and Ride Stiffness on the limit itself, where both axles read 6.00.
  const cases = [['F', { rideRef: 'rear', rideStiffness: 5.5, rearHzMult: 0.5 }], ['F', { rideRef: 'rear', rideStiffness: 6, rearHzMult: 0.5 }],
    ['R', { rideStiffness: 5.5, rearHzMult: 2 }], ['R', { rideStiffness: 6, rearHzMult: 1.2 }],
    ['R', { rideRef: 'shared', rideStiffness: 5, rearHzMult: 3 }], ['F', { rideRef: 'shared', rideStiffness: 5, rearHzMult: 0.5 }]];
  for (const [want, fe] of cases) { const got = axle(fe); if (got !== want) out.push(`${JSON.stringify(fe)}: ${got}, not ${want}`); }
  return out.join('; ');
});
t('damp.settleTarget: the default car asked for 0.10 s gives 0.21 s', () => {
  const c = { fe: { dampCharMode: 'settle', settleTarget: 0.10 } }, s = textOf(get(c, 'damp.settleTarget').detail);
  return (/0\.10 s/.test(s) && /0\.21 s/.test(s) && ctxOf(c).tune.settleF.toFixed(2) === '0.21') || s;
});
t('damp.over, damp.under and damp.crossed say what the DAMPERS rows say', () => {
  const x = ctxOf({ fe: { dampingMode: 'independent', bumpZeta: 80, reboundZeta: 50, dampingBias: 0 } });
  const f = M.flagsOf(x).find(q => q.id === 'damp.crossed');
  return (f.axle === 'both' && /[Ff]ront/.test(textOf(f.detail)) && /[Rr]ear/.test(textOf(f.detail))) || textOf(f.detail);
});
t('caster held at the limit: back to the baseline only where that clears it, else softer front springs', () => {
  const ask = (dr, hz, tier = 'pro') => { const f = get({ tier, ch: { frontBias: 60 }, fe: { rideStiffness: hz }, dr }, 'align.limit'); return f && [f.fix[0], f.control].join(' | '); };
  const T = { buildType: 'track', alignBase: 'track' }, B = { buildType: 'track', alignBase: 'baseline' }, out = [];
  const back = 'Return to the baseline. | align.base', soft = c => `Soften the front springs: less front Hz asks for less caster. | ${c}`;
  for (const [what, got, want] of [
    ['TRACK at 4.5 Hz', ask(T, 4.5), back], ['TRACK at 4.5 Hz, Beginner', ask(T, 4.5, 'beginner'), back],
    ['TRACK at 5.5 Hz', ask(T, 5.5), soft('ride.stiffness')], ['the baseline at 5.5 Hz', ask(B, 5.5), soft('ride.stiffness')],
    ['the baseline at 5.5 Hz, Beginner', ask(B, 5.5, 'beginner'), soft('beg.stiffness')],
    ['the baseline at 4.5 Hz', ask(B, 4.5), undefined], ['TRACK under TERRAIN', ask({ ...T, alignAuto: 'terrain' }, 5.5), soft('ride.stiffness')],
  ]) if (got !== want) out.push(`${what}: ${got}`);
  return out.join('; ');
});
t("the caster advice says what the button it links to does, when another build's alignment is applied", () => {
  const ask = (alignBase, buildType, hz, more = {}) => { const f = get({ ch: { frontBias: 62 }, fe: { rideStiffness: hz }, dr: { alignBase, buildType, ...more } }, 'align.limit'); return f && [f.fix[0], f.control].join(' | '); };
  const out = [];
  for (const [what, got, want] of [
    ['RACE applied, RALLY picked', ask('race', 'rally', 4.5), 'Return to the baseline: tap [RALLY] on the ALIGNMENT card twice. | align.base'],
    ['RACE applied, DRIFT picked', ask('race', 'drift', 4.5), "Apply DRIFT's alignment: tap [DRIFT] on the ALIGNMENT card. | align.base"],
    ['RACE applied and its target moved', ask('race', 'race', 4.5, { alignCamberTarget: -1.2 }), 'Return to the baseline: tap [RACE] on the ALIGNMENT card twice. | align.base'],
  ]) if (got !== want) out.push(`${what}: ${got}`);
  return out.join('; ');
});
t("the build suggestion's button is a place a flag can go, on the results in every tier", () => TIERS.map(tier => M.flagSpotWhere('align.base', tier)?.place).join() === 'output,output,output' || 'elsewhere');
t('align.limit and align.reach never come together', () => GRID.find(c => { const l = ids(c); return l.includes('align.limit') && l.includes('align.reach'); }) ? 'both raised' : undefined);
t('model.fit and grip.lift stay PRO, the only tier with their figures', () => bad((x, c) => /^(model|cal)\.|^grip\./.test(x.id) && c.tier !== 'pro' ? 'below PRO' : null));
t('grip.lift is balanceEnvelope\'s LIFT, and model.fit leaves it out', () => {
  const l = flags({ ch: { cgHeight: 1.3 } });
  return (/unload completely/.test(textOf(l.find(x => x.id === 'grip.lift').detail)) && !/LIFT|unload/.test(textOf(l.find(x => x.id === 'model.fit')?.detail ?? []))) || 'mixed';
});
t('car.unusual: one flag per field, judged in the units shown', () => {
  const c = { ch: { weight: 20000, trackF: 0.8, trackR: 0.8 } }, l = ids(c).filter(x => x.startsWith('car.unusual'));
  const kg = textOf(get({ ...c, metric: METRIC }, 'car.unusual.weight').detail);
  return (l.join() === 'car.unusual.weight,car.unusual.trackF,car.unusual.trackR' && /kg/.test(kg) && !/lb/.test(kg)) || `${l.join()} · ${kg}`;
});
t('car.unusual in Beginner uses its own weight and bias box', () => {
  const l = c => ids({ tier: 'beginner', ch: c }).filter(x => x.startsWith('car.unusual')).join();
  return (l({ weight: 7000 }) === 'car.unusual.weight' && l({ layout: 'RWD', frontBias: 60 }) === 'car.unusual.frontBias' && l({}) === '') || `${l({ weight: 7000 })} · ${l({ layout: 'RWD', frontBias: 60 })} · ${l({})}`;
});

t('in Beginner, no flag appears without a Beginner control', () => bad((x, c) => c.tier === 'beginner' && !M.FLAG_BEG_SPOTS.includes(x.control) ? `control ${x.control}` : null));
t('the same cases keep their flags in the other tiers', () => {
  const c = { fe: { arbMode: 'roll', arbTargetRollMan: 5 } };
  const l = TIERS.map(tier => +ids({ ...c, tier }).includes('arb.rollTarget')).join('');
  return l === '011' || l;
});
t('a Beginner fix names a control Beginner has, and none it lacks', () => {
  // On the modes Beginner locks: the tier effect holds them, so no other state stays on screen.
  const HAS = /\b(Weight|Front Weight Bias|Layout|Build|Stiffness|Balance|Damping|Throttle)\b/;
  const LACKS = /Ride Stiffness|RIDE|Multiplier|Bias back|Damping Bias|Bump|Rebound|ARB|Hz|Target|STANDARD|SYNC/;
  const out = new Set();
  let n = 0;
  for (const c of GRID) if (c.tier === 'beginner') for (const f of flags({ ...c, fe: { ...c.fe, ...M.BEG_LOCK } })) {
    const s = textOf(f.fix); n++;
    if (!HAS.test(s) || LACKS.test(s)) out.add(`${f.id}: ${s}`);
  }
  return !n ? 'no flags to read' : out.size ? [...out].join(' | ') : true;
});

t('Beginner: a bump its Damping slider cannot move is not blamed on it', () => {
  // BUMP MODE isn't locked: LANDING or INDEPENDENT carried down from a higher tier keeps its own bump.
  const l = (fe, tier = 'beginner') => flags({ tier, ch: { ...RH, weight: 6000 }, fe: { ...M.BEG_LOCK, rideStiffness: 4, reboundZeta: 30, ...fe } })
    .filter(f => /^damp\.(clicks|over|under|crossed)$/.test(f.id)).map(f => `${f.id}:${/SOFT/.test(textOf(f.fix)) ? 'S' : ''}${/FIRM/.test(textOf(f.fix)) ? 'F' : ''}`).join();
  const got = [l({ dampingMode: 'landing', landingPct: 300 }), l({ dampingMode: 'independent', bumpZeta: 130 }), l({ dampingMode: 'landing', landingPct: 300, reboundZeta: 90 })];
  const pro = l({ dampingMode: 'independent', bumpZeta: 130 }, 'pro').includes('damp.clicks');
  return (got.every(s => !(s.includes('S') && s.includes('F')) && s) && !/clicks/.test(got[0] + got[1]) && /clicks:S/.test(got[2]) && pro) || `${got.join(' · ')} · ${pro}`;
});

console.log('\n── which axle clamped ──');
t('hzClampedOf: the derived axle, or under SHARED the one at the band\'s end', () => {
  const p = (rideRef, frontHz, rearHz, rearHzClamped = true) => M.hzClampedOf({ rideRef, frontHz, rearHz, rearHzClamped }).join('');
  const l = [p('rear', 6, 6), p('front', 6, 6), p(undefined, 6, 6), p('shared', 5.79, 6), p('shared', 6, 5.79), p('shared', 0.5, 6), p('rear', 6, 5.5, false)].join();
  return l === 'F,R,R,R,F,FR,' || l;
});
t('REAR reference at 6.0 Hz: both axles read 6.00 and only the front clamped', () => {
  const l = [5.5, 6].map(rideStiffness => { const p = ctxOf({ fe: { rideRef: 'rear', rearHzMode: 'multiplier', rideStiffness, rearHzMult: 0.5 } }).physics;
    return `${p.frontHz.toFixed(2)}/${p.rearHz.toFixed(2)} ${M.hzClampedOf(p).join('')}`; }).join();
  return l === '6.00/5.50 F,6.00/6.00 F' || l;
});

console.log('\n── amber: what a Missed flag names ──');
t('DAMPERS table: the rows a Missed flag is about, and no others', () => {
  const l = c => [...M.flagRowsMissed(flags(c))].sort().join('+');
  const got = {
    plain: l({ fe: { rearHzMult: 1.2 } }),
    hybrid: l({ fe: { dampBalMode: 'hybrid', dampingBias: 20 } }),
    over: l({ fe: { reboundZeta: 130 } }),
    sync: l({ fe: { dampBalMode: 'sync', reboundZeta: 90, dampingBias: -50 } }),
    settle: l({ fe: { dampCharMode: 'settle', settleTarget: 0.10 } }),
    landing: l({ ch: RH, fe: { dampingMode: 'landing', landingPct: 600 } }),
  };
  return JSON.stringify(got) === JSON.stringify({ plain: '', hybrid: '', over: '', sync: 'settle', settle: 'settle', landing: 'catch' }) || JSON.stringify(got);
});
t('every flag with table rows also names the table', () => bad((x, c) => x.rows && c.tier !== 'beginner' && !x.sources.includes('dampers.table') ? 'rows without the table' : null));
t('a covering flag names the covered one\'s figures too', () => bad(x => (x.covers ?? []).some(c => c.sources.some(s => !x.sources.includes(s))) ? 'covered figures unnamed' : null));
t('bars and springs both on MECH: the clamped spring row carries the flag', () => {
  const f = get({ fe: { ...mech(0.95), rearHzMode: 'mech', rideStiffness: 5.5 } }, 'arb.balTarget');
  return (!!f?.covers && f.sources.includes('out.springR') && !f.sources.includes('out.springF')) || JSON.stringify(f?.sources);
});
t('a figure is amber for a Missed flag only', () => {
  const by = M.flagsBySpot([{ id: 'r', level: 'risk', sources: ['a', 'b'] }, { id: 'm', level: 'missed', sources: ['b'] }]);
  const l = ['a', 'b', 'c'].map(s => +M.flagMissedAt(by, s)).join('');
  return l === '010' || l;
});
t('an out-of-reach ENTRY target names the BRAKES card\'s row in both games', () => {
  const l = GAMES.map(gameMode => get({ ch: { frontBias: 35, cgHeight: 0.40 }, fe: { gameMode }, dr: { brakeCentre: 'entry', brakeEntryTarget: 3 } }, 'brake.entry')?.sources.includes('out.brakeBias'));
  return l.every(x => x === true) || l.join();
});

t('one cause, one flag: dampers scaled to the clicks also say what that did to ζ', () => {
  // Two flags would tell you to lower Rebound ζ and to raise it.
  const heavy = flags({ ch: { weight: 20000 }, fe: { rideStiffness: 5.5, reboundZeta: 130 } });
  const l = heavy.map(f => f.id), d = textOf(heavy.find(f => f.id === 'damp.clicks')?.detail ?? []);
  return (l.includes('damp.clicks') && !l.includes('damp.under') && /That leaves front rebound ζ \d+%, rear rebound ζ \d+%: underdamped\./.test(d)) || `${l} · ${d}`;
});

console.log('\n── dismiss ──');
t('a dismissed Risk or Check stays away until its fingerprint changes; a Missed cannot be', () => {
  const f = (level, fp) => ({ id: 'x', level, fp });
  const l = [M.flagGone(f('risk', '1'), { x: '1' }), M.flagGone(f('check', '1'), { x: '1' }), M.flagGone(f('risk', '2'), { x: '1' }), M.flagGone(f('risk', '1'), {}), M.flagGone(f('missed', '1'), { x: '1' })].map(Number).join('');
  return l === '11000' || l;
});
t('a dismissal survives a change that leaves the flag\'s text alone', () => {
  // ζ is printed in whole percent, so a hair of drift is not news.
  const fp = z => { const x = ctxOf({ fe: { reboundZeta: 130 } }); return M.flagsOf({ ...x, tune: { ...x.tune, zetaF: x.tune.zetaF + z } }).find(q => q.id === 'damp.over').fp; };
  return (fp(0) === fp(0.02) && fp(0) !== fp(5)) || `${fp(0)} · ${fp(0.02)} · ${fp(5)}`;
});

console.log('\n── bump stops ──');
// The chart marks a peak that rounds past 100%; damp.landing takes over at 1% short of the drop, both
// after half a damper step's allowance. The two all but meet, so the drop is set by hand to land between them.
const bumpCtx = () => {
  const x = ctxOf({ ch: { ...RH, rideHeightR: 0.2 }, fe: { dampingMode: 'landing', landingPct: 75 } });
  const caught = M.landingCaughtOf(x.tune, x.ch, 'horizon').f;
  return { ...x, physics: { ...x.physics, landingDrop: caught / 0.99004 } };
};
t('susp.bumpStops: raised in LANDING for an axle past the stops', () => {
  const f = M.flagsOf(bumpCtx()).find(q => q.id === 'susp.bumpStops');
  return (f?.level === 'risk' && f.axle === 'F') || JSON.stringify(f);
});
t('susp.bumpStops: dropped on an axle damp.landing already covers', () => {
  const l = flags({ ch: RH, fe: { dampingMode: 'landing', landingPct: 600 } }).map(x => x.id);
  return (l.includes('damp.landing') && !l.includes('susp.bumpStops')) || l.join();
});
t('susp.bumpStops: never outside LANDING', () => {
  for (const g of GAMES) for (const rideRef of ['front', 'rear', 'shared']) for (const dampingMode of ['ratio', 'independent']) for (const hz of [1, 1.75, 3]) for (const m of [0.7, 1.2, 1.8])
    if (ids({ ch: RH, fe: { gameMode: g, rideRef, dampingMode, rideStiffness: hz, rearHzMult: m } }).includes('susp.bumpStops')) return `${g} ${rideRef} ${dampingMode} ${hz} ×${m}`;
});

console.log('\n── fingerprints ──');
t('a fingerprint ignores unrelated settings and the display units', () => {
  const out = [];
  for (const [id, , on] of CATALOGUE) {
    if (!on) continue;
    const fp = c => flags(c).find(x => isId(x.id, id))?.fp, a = fp(on);
    const b = fp({ ...on, metric: METRIC, dr: { ...on.dr, diffBiasEntry: 12 } });
    if (a !== b) out.push(`${id}: ${a} → ${b}`);
    // A setting from the far end of the sidebar: brakes for the suspension's flags, damping for the rest.
    const far = /^(arb|ride|damp|grip|model|cal|car|out)\./.test(id) ? { ...on, dr: { ...on.dr, brakeBiasShift: 3, alignOfsToeF: 0.1 } } : { ...on, fe: { ...on.fe, reboundZeta: 66 } };
    if (a !== fp(far)) out.push(`${id}: moved with a far setting`);
  }
  return out.join('; ');
});
t('a fingerprint moves when its own values do', () => {
  const fp = (c, id) => get(c, id).fp;
  return (fp({ fe: { reboundZeta: 130 } }, 'damp.over') !== fp({ fe: { reboundZeta: 150 } }, 'damp.over')
    && fp({ ch: { weight: 20000 } }, 'car.unusual.weight') !== fp({ ch: { weight: 21000 } }, 'car.unusual.weight')) || 'stayed';
});

console.log('\n── the panel: groups, order, the button and the links ──');
const mk = (id, level) => ({ id, level });
const groups = (l, order) => M.flagGroupsOf(l, order).map(g => `${g.level}:${g.flags.map(f => f.id).join('+')}`).join(' ');
const SECS = M.SECTION_VIS.map(s => s.key);
t('groups run MISSED, RISK, CHECK, and an empty one is skipped', () => {
  const got = groups([mk('car.tyres', 'check'), mk('damp.over', 'risk'), mk('arb.neutral', 'missed')], SECS);
  return (got === 'missed:arb.neutral risk:damp.over check:car.tyres' && groups([mk('damp.over', 'risk')], SECS) === 'risk:damp.over' && groups([], SECS) === '') || got;
});
t('inside a group, flags follow the sidebar\'s section order, a layout\'s own included', () => {
  const l = [mk('damp.clicks', 'missed'), mk('arb.neutral', 'missed'), mk('arb.wheelCap', 'missed'), mk('brake.limit', 'missed')];
  const def = groups(l, SECS), own = groups(l, ['dampers', 'brakes', 'arb']);
  const want = [...l].sort((a, b) => SECS.indexOf(M.flagSecOf(a.id)) - SECS.indexOf(M.flagSecOf(b.id))).map(f => f.id).join('+');
  return (def === `missed:${want}` && own === 'missed:damp.clicks+brake.limit+arb.neutral+arb.wheelCap') || `${def} · ${own}`;
});
t('every catalogue flag belongs to a sidebar section', () => CATALOGUE.map(([id]) => id).filter(id => !SECS.includes(M.flagSecOf(id))).join(', '));
t('the button: amber only for a Missed, a count whenever there is a flag', () => {
  const b = l => { const r = M.flagButtonOf(l); return `${r.n}${r.amber ? '!' : ''}`; };
  const got = [b([]), b([mk('a', 'risk'), mk('b', 'check')]), b([mk('a', 'risk'), mk('b', 'missed')])].join();
  return got === '0,2,2!' || got;
});
t('a row lists its flags worst first', () => {
  const by = M.flagsBySpot([{ ...mk('r', 'risk'), sources: ['out.arbF'] }, { ...mk('m', 'missed'), sources: ['out.arbF', 'out.arbR'] }]);
  return (by['out.arbF'].map(f => f.id).join() === 'm,r' && by['out.arbR'].map(f => f.id).join() === 'm') || JSON.stringify(by);
});
t('every link target has a place on the page to open', () => {
  const bad = new Set();
  for (const tier of TIERS) for (const game of GAMES) for (const c of GRID) {
    for (const f of flags({ ...c, tier, fe: { ...c.fe, gameMode: game } })) for (const id of [f.control, ...f.sources].filter(Boolean)) {
      const w = M.flagSpotWhere(id, tier);
      if (!w || !['inputs', 'output', 'bar', 'visuals'].includes(w.place) || (tier !== 'beginner' && w.place === 'inputs' && !SECS.includes(w.sec))) bad.add(`${id} (${tier})`);
      // The card is what a layout can hide around a row, so it must be a card this game draws.
      if (id.startsWith('out.')) { const k = NAMED[M.outCardOf(id, game)]; if (!k || (k.games && !k.games.includes(game))) bad.add(`${id} card (${game})`); }
    }
  }
  return [...bad].join(', ');
});
t('grip.lift under MAN points at a bar, since Balance Mode is not drawn there', () => {
  const got = new Set();
  for (const arbMode of ['man', 'auto']) for (const frontBias of [20, 35, 52, 65, 80]) for (const cgHeight of [0.5, 0.6, 0.7, 0.8]) {
    const f = flags({ tier: 'pro', ch: { cgHeight, frontBias }, fe: { arbMode } }).find(x => x.id === 'grip.lift');
    if (f && f.axle !== 'both') got.add(`${arbMode} ${f.axle}:${f.control}`);
  }
  const l = [...got].sort().join();
  return (l.includes('man F:arb.manR,man R:arb.manF') && [...got].every(x => x.startsWith('man') || x.endsWith('arb.balMode'))) || l;
});
t('SHOW RESULT: the first source on show, and never the control again', () => {
  const f = { control: 'chassis.weight', sources: ['chassis.weight', 'out.arbF', 'bar.mechHead'] };
  const r = (hide, x = f) => M.flagResultOf(x, 'horizon', id => hide.includes(id)), got = [r([]), r(['out.arbF']), r(['out.card.arb']), r(['out.arbF', 'bar.mechHead']), r([], { control: 'chassis.weight', sources: ['chassis.weight'] })];
  return got.join() === 'out.arbF,bar.mechHead,bar.mechHead,,' || got.join();
});
t('the old warning surfaces are gone', () => ['outWarnsOf', 'OUT_WARN_FLAGS', 'outWarnSummary', 'const OutWarn', 'mechReachBanner', 'const Keep'].filter(x => SRC.includes(x)).join(', '));

// ── advice that names a figure: applying it clears the flag ──────────────────
const ADVICE_GRID = [];
for (const gameMode of GAMES) for (const frontBias of [38, 45, 52, 60]) for (const weight of [1800, 3200])
  for (const rideStiffness of [1.5, 2.1, 2.6, 3.6]) ADVICE_GRID.push({ ch: { frontBias, weight }, fe: { gameMode, rideStiffness } });
const withFe = (c, f) => ({ ...c, fe: { ...c.fe, ...f } });
t('ARB Share\'s suggested % holds once it is set, and is not in the wrong direction', () => {
  let named = 0; const bad = [];
  for (const g of ADVICE_GRID) for (const bal of [{}, mech(0.4), mech(0.6), { ...mech(0.6), arbBalMode: 'coSolve' }]) for (const arbShareMan of [0, 1, 4.5, 6.5, 20.5, 40, 80]) {
    const c = withFe(g, { ...bal, arbMode: 'share', arbShareMan }), f = get(c, 'arb.shareTarget');
    if (!f) continue;
    const m = /(raise|lower) ARB Share % (?:toward|to) (\d+)%/.exec(textOf(f.fix));
    if (!m) continue;
    named++;
    // The request as printed (half steps included) is never the figure suggested.
    const [, asked] = /ARB Share ([\d.]+)% couldn't be held/.exec(f.detail[0]);
    if (+asked !== arbShareMan || +asked === +m[2]) bad.push(`${JSON.stringify(c)}: ${f.detail[0]} ${m[0]}`);
    if ((m[1] === 'raise') !== (+m[2] > arbShareMan) || get(withFe(c, { arbShareMan: +m[2] }), 'arb.shareTarget')) bad.push(`${JSON.stringify(c)}: ${m[0]}`);
  }
  return named < 50 ? `only ${named} named a figure` : !bad.length || `${bad.length} of ${named}, first ${bad[0]}`;
});
t('1-WHEEL %\'s suggested % reaches the balance target once it is set; none named means none reaches it', () => {
  let named = 0, none = 0; const bad = [];
  for (const g of ADVICE_GRID) for (const arbBalMode of ['mech', 'coSolve']) for (const v of [0.35, 0.45, 0.55, 0.65]) for (const arbWheelMan of [0, 10, 25]) {
    const c = withFe(g, { ...mech(v), arbBalMode, arbMode: 'wheel', arbWheelMan }), f = get(c, 'arb.balTarget');
    if (!f) continue;
    const at = w => !get(withFe(c, { arbWheelMan: w }), 'arb.balTarget');
    const m = /1-WHEEL % to ([\d.]+)%/.exec(textOf(f.fix));
    if (m) { named++; if (!(+m[1] > arbWheelMan && +m[1] <= 50 && at(+m[1]))) bad.push(`${JSON.stringify(c)}: ${m[0]}`); }
    else {
      none++;
      for (let w = arbWheelMan + 2.5; w <= 50; w += 2.5) if (at(w)) { bad.push(`${JSON.stringify(c)}: names none, ${w}% reaches it`); break; }
    }
  }
  return named < 50 || none < 5 ? `named ${named}, none ${none}` : !bad.length || `${bad.length} of ${named + none}, first ${bad[0]}`;
});

console.log('\n── how often: a flag that is nearly always up says nothing ──');
// Ordinary cars with every slider mid-band for its build: what a tune looks like with nothing odd asked.
const ORDINARY = [];
for (const gameMode of ['horizon', 'beamng']) for (const { dr: { buildType: b } } of Object.values(M.PRESET_SAVES))
  for (const [weight, frontBias] of [[2300, 45], [3200, 53], [4000, 60]]) for (const [rideHeightF, rideHeightR] of [[0.11, 0.12], [0.16, 0.13]]) for (const at of [0.2, 0.8]) {
    const v = k => { const [lo, hi] = M.BUILD_TYPICAL[k][b]; return lo + (hi - lo) * at; };
    ORDINARY.push({ ch: { weight, frontBias, rideHeightF, rideHeightR, tyreF: '245/40R18', tyreR: '265/40R18' }, dr: { buildType: b },
      fe: { gameMode, rideStiffness: +v('hz').toFixed(2), rearHzMult: +v('hzMult').toFixed(2), reboundZeta: Math.round(v('reboundZeta')), bumpRatio: Math.round(v('bumpRatio')), landingPct: Math.round(v('landingPct')) } });
  }
const LAND = ['front', 'rear', 'shared'].flatMap(rideRef => ['same', 'standard', 'sync', 'hybrid', 'neutral', 'catch'].map(bumpBalMode => ({ rideRef, bumpBalMode, dampingMode: 'landing' })));
// Can this axle catch the drop at all: is even the 115% ceiling, or the click ceiling, short of it?
const outOfReach = (x, F) => M.landingCatchDrop(115, F ? x.tune.fHz : x.tune.rHz, F ? x.ch.rideHeightF : x.ch.rideHeightR) < x.physics.landingDrop
  || (x.lim.damping != null && (F ? x.tune.bumpF : x.tune.bumpR) >= x.lim.damping);
t('no Check or Missed flag is up on more than a quarter of ordinary tunes', () => {
  const n = {};
  for (const c of ORDINARY) for (const x of flags(c)) if (x.level !== 'risk') n[x.id] = (n[x.id] ?? 0) + 1;
  return Object.entries(n).filter(([, k]) => k > ORDINARY.length / 4).map(([id, k]) => `${id} ${k}/${ORDINARY.length}`).join(', ');
});
t('EQUAL CATCH, Bump Bias centred: both axles catch the drop unless one can\'t, and only then is it flagged', () => {
  const out = []; let flagged = 0;
  for (const c of ORDINARY) for (const rideRef of ['front', 'rear', 'shared']) {
    const c2 = withFe(c, { rideRef, dampingMode: 'landing', bumpBalMode: 'catch' }), x = ctxOf(c2), f = M.flagsOf(x).find(q => q.id === 'damp.landing');
    const stuck = [true, false].filter(F => outOfReach(x, F)), drop = x.physics.landingDrop;
    for (const F of [true, false]) if (!stuck.includes(F) && M.landingShort(M.landingCatchDrop(F ? x.tune.bumpZetaF : x.tune.bumpZetaR, F ? x.tune.fHz : x.tune.rHz, F ? x.ch.rideHeightF : x.ch.rideHeightR), drop))
      out.push(`${JSON.stringify(c2.fe)} ${F ? 'front' : 'rear'} short`);
    if (!f) continue;
    flagged++;
    if (!stuck.length || f.level !== 'missed' || /Bump Bias/.test(textOf(f.fix))) out.push(`${JSON.stringify(c2.fe)}: ${f.level} ${textOf(f.detail)} ${textOf(f.fix)}`);
  }
  return !flagged ? 'none out of reach' : out.length ? `${out.length}, first ${out[0]}` : '';
});
t('a split that leaves the other axle short is a Risk; Missed is kept for a drop out of reach', () => {
  const seen = { risk: 0, missed: 0 }, out = [];
  for (const c of ORDINARY) for (const l of LAND) {
    if (l.bumpBalMode === 'catch') continue;
    const x = ctxOf(withFe(c, l)), f = M.flagsOf(x).find(q => q.id === 'damp.landing');
    if (!f) continue;
    seen[f.level]++;
    const hz = l.rideRef === 'front' ? x.tune.fHz : l.rideRef === 'rear' ? x.tune.rHz : (x.tune.fHz + x.tune.rHz) / 2;
    const rh = l.rideRef === 'front' ? x.ch.rideHeightF : l.rideRef === 'rear' ? x.ch.rideHeightR : (x.ch.rideHeightF + x.ch.rideHeightR) / 2;
    const cant = M.landingCatchDrop(115, hz, rh) < x.physics.landingDrop || x.tune.dampClamp.bmp === 'ceil';
    if ((f.level === 'missed') !== cant) out.push(`${JSON.stringify(x.fe.rideRef)} ${l.bumpBalMode} ${f.level}: ${textOf(f.detail)}`);
    // The axle the bump was solved for is not called short for a rounding.
    if (!cant && l.rideRef !== 'shared' && (f.axle === 'both' || f.axle === (l.rideRef === 'front' ? 'F' : 'R'))) out.push(`${l.rideRef} ${l.bumpBalMode}: names ${f.axle}: ${textOf(f.detail)}`);
  }
  return !seen.risk || !seen.missed ? JSON.stringify(seen) : out.length ? `${out.length}, first ${out[0]}` : '';
});
t('Bump Bias asking one end to catch less is a Risk, and says so', () => {
  const f = get({ ch: { ...RH, rideHeightF: 0.15, rideHeightR: 0.15 }, fe: { dampingMode: 'landing', landingPct: 120, bumpBalMode: 'catch', bumpDampingBias: 40, rideStiffness: 2.2 } }, 'damp.landing');
  return (f?.level === 'risk' && /centre it for an equal catch/.test(textOf(f.fix))) || JSON.stringify(f);
});
t('landing never reports the bump stops for a rounding', () => {
  const l = ORDINARY.flatMap(c => LAND.map(x => withFe(c, x))).filter(c => { const l = ids(c); return l.includes('susp.bumpStops') && !l.includes('damp.landing'); });
  return l.length ? `${l.length}: ${JSON.stringify(l[0].fe)}` : '';
});
t('WILL IT BOTTOM OUT? names a missed drop exactly when a flag names the landing', () => {
  const out = []; let rounding = 0, into = 0;
  for (const c of ORDINARY) for (const l of LAND) for (const landingPct of [c.fe.landingPct, 90, 140]) {
    const x = ctxOf(withFe(c, { ...l, landingPct })), got = M.landingStopsOf(x.tune, x.ch, x.fe.gameMode, x.physics.landingDrop);
    const named = M.flagsOf(x).some(f => f.id === 'damp.landing' || f.id === 'susp.bumpStops');
    if (named) into++;
    else if (M.landingAxesOf(x.tune, x.physics, x.ch, x.physics.landingDrop).some(a => Math.round(a.peak * 100) > 100)) rounding++;
    if ((got.F || got.R) !== named) out.push(`${JSON.stringify(x.fe)}: ${JSON.stringify(got)}, flagged ${named}`);
  }
  return !into || !rounding ? `into ${into}, rounding ${rounding}` : out.length ? `${out.length}, first ${out[0]}` : '';
});
t('outside LANDING the test landing bottoms out without a flag', () => {
  let over = 0;
  for (const c of ORDINARY) for (const dampingMode of ['ratio', 'independent']) {
    const x = ctxOf(withFe(c, { dampingMode })), f = M.flagsOf(x).find(q => q.id === 'damp.landing' || q.id === 'susp.bumpStops');
    if (M.landingViewOf(x.tune, x.physics, x.ch, x.fe.gameMode)?.ends.some(e => e.over)) over++;
    if (f) return `${f.id}: ${JSON.stringify(x.fe)}`;
  }
  return over > 10 || `only ${over} bottom out`;
});
t('nothing is judged without ride heights', () => {
  const x = ctxOf({ fe: { dampingMode: 'landing' } });
  return M.landingViewOf(x.tune, x.physics, x.ch, x.fe.gameMode) === null || 'a view';
});
t('a landing flag never gives a drop as a length, or a share of travel', () => {
  let n = 0;
  for (const c of ORDINARY) for (const l of LAND) for (const landingPct of [90, 140]) for (const metric of [IMPERIAL, METRIC])
    for (const f of M.flagsOf({ ...ctxOf(withFe(c, { ...l, landingPct })), metric })) if (/^damp.landing$|^susp.bumpStops$/.test(f.id)) {
      n++; const s = textOf(f.detail); if (/\d (in|cm)\b|% of its travel/.test(s)) return s;
    }
  return n > 100 || `only ${n}`;
});
t('the bump-stop flag says how fast each end hits on LANDING\'s drop, in the speed unit', () => {
  const x = bumpCtx(), s = m => textOf(M.flagsOf({ ...x, metric: m }).find(q => q.id === 'susp.bumpStops').detail);
  return (/^On the 75% drop the front hits its bump stops at \d+\.\d mph\.$/.test(s(IMPERIAL)) && /at \d+\.\d km\/h\.$/.test(s(METRIC))) || s(IMPERIAL) + s(METRIC);
});
t('speeds: one decimal, mph or km/h', () => [M.speedText(0.9388, false), M.speedText(0.9388, true)].join() === '2.1 mph,3.4 km/h' || M.speedText(0.9388, true));
t('the VISUALS answer reads landingViewOf', () => /visBottomAnswer\(\{rh:true,[^}]*view:landing\}/.test(SRC) || 'not wired');
t('the stagger line gives percentage points, not a share of GRIP BIAS', () => {
  const s = SRC.match(/data-stagger-note[^>]*>\s*([^\n]+)/)?.[1] ?? '';
  return (/shifts this by \{[^}]*\} percentage points/.test(s) && !/% of this/.test(s)) || s;
});
t('bump lifted off the floor is a Risk alone; rebound, or a ceiling, is still Missed', () => {
  const l = c => get(c, 'damp.clicks')?.level;
  const got = [l({ fe: { rideStiffness: 5, reboundZeta: 150 } }), l({ ch: { weight: 1200 }, fe: { rideStiffness: 0.8, reboundZeta: 15, bumpRatio: 30 } })].join();
  return got === 'missed,missed' || got;
});
t('softly outside the fitted range is the FIT? badge\'s, not a flag; stagger is the Balance Guide\'s note', () => {
  const c = { fe: { rideStiffness: 1.5 }, ch: { tyreF: '255/35R18', tyreR: '295/35R18' } }, x = ctxOf(c);
  const soft = M.balanceEnvelope(x.ch, x.tune, 'horizon').some(e => e.tag === 'HZ' && !e.hard);
  return (soft && !ids(c).some(i => i.startsWith('model.')) && /_stagger\)>GUIDE_STAGGER_WARN/.test(SRC) && /fitSoft\.length/.test(SRC)) || ids(c).join();
});

console.log('\n── MANUAL springs and dampers ──');
{
  const REB = (f, r) => ({ dampCharMode: 'man', rebManF: f, rebManR: r }), BMP = (f, r) => ({ dampingMode: 'man', bumpManF: f, bumpManR: r });
  const SPR = (f, r) => ({ rideStiffMode: 'man', rideManF: f, rideManR: r });
  t('damp.manRange names the axle, the stroke and the value used', () => {
    const f = get({ fe: { ...REB(25, 5), ...BMP(3, 0.4) } }, 'damp.manRange'), s = f && f.detail.join(' ');
    return (f && f.axle === 'both' && /front rebound 25\.0/i.test(s) && /20\.0/.test(s) && /rear bump 0\.4/i.test(s) && /1\.0/.test(s) && f.control === 'dampers.rebManF') || JSON.stringify(f);
  });
  t('damp.manRange follows the game\'s own ceiling, and BeamNG has none', () => {
    const on = (gameMode, v) => ids({ fe: { gameMode, ...REB(v, 5000) } }).includes('damp.manRange');
    const one = (gameMode, v) => ids({ fe: { gameMode, ...REB(v, 5) } }).includes('damp.manRange');
    const got = [one('horizon', 20), one('horizon', 20.1), one('motorsport', 25), one('motorsport', 41), on('beamng', 60000), on('beamng', 0)].join();
    return got === 'false,true,false,true,false,false' || got;
  });
  t('a damping flag on a MANUAL stroke names its box and points at it', () => {
    const over = get({ fe: { ...REB(20, 5), ...BMP(3, 3) } }, 'damp.over'), under = get({ fe: REB(6, 1) }, 'damp.under'), cross = get({ fe: { ...REB(5, 5), ...BMP(3, 9) } }, 'damp.crossed');
    const got = [over, under, cross].map(f => f && `${f.axle} ${f.control} ${textOf(f.fix)}`).join(' | ');
    return got === 'F dampers.rebManF Lower Front Rebound. | R dampers.rebManR Raise Rear Rebound. | R dampers.bumpManR Lower Rear Bump, or raise Rear Rebound.' || got;
  });
  // The page parts MANUAL takes away, and the words for them.
  const GONE = { spring: [/^ride\.(stiffness|hzMode|targetSpeed|hzMult|hzMan)$/, /RIDE multiplier|RIDE BALANCE|Ride Stiffness|CO-SOLVE|Rear\/Front Multiplier|Target Speed/],
    reb: [/^dampers\.(settle|reboundZeta|balMode|bias)$/, /Rebound ζ(?! \d)|Settle Target|Damping Bias|Damping Balance Mode/],
    bump: [/^dampers\.(landing|bumpRatio|bumpZeta|bumpBalMode|bumpBias)$/, /Bump Ratio|LANDING Drop|Bump Bias|BUMP BALANCE/] };
  t('no flag points at, or names, a control MANUAL hides', () => {
    let n = 0;
    const vals = [[1, 1], [3, 9], [20, 5], [25, 0.2], [6, 4]], springs = [[40, 900], [400, 300], [2500, 200], [9000, 9000]];
    for (const tier of ['intermediate', 'pro']) for (const gameMode of GAMES) for (const on of [['spring'], ['reb'], ['bump'], ['spring', 'reb', 'bump']])
      for (const s of springs) for (const v of vals) for (const rest of [{}, mech(0.85), { arbBalMode: 'coSolve', arbBalTargetMode: 'abs', arbBalAbs: 0.3 }, { arbBalMode: 'neutral', arbMode: 'basic', arbBasicMan: 0 },
        { dampingMode: 'landing', landingPct: 500 }, { dampCharMode: 'settle', settleTarget: 0.1 }, { dampBalMode: 'sync', dampingBias: -50, reboundZeta: 90 }]) {
        const k = gameMode === 'beamng' ? 1000 : 1;
        const fe = { ...rest, gameMode, rideRef: 'front', ...(on.includes('spring') ? SPR(...s) : {}), ...(on.includes('reb') ? REB(v[0] * k, v[1] * k) : {}), ...(on.includes('bump') ? BMP(v[1] * k, v[0] * k) : {}) };
        for (const f of flags({ tier, ch: RH, fe })) for (const g of on) {
          n++;
          const text = [...f.detail, ...f.fix].filter(p => typeof p === 'string').join(' ');
          if (GONE[g][0].test(f.control ?? '')) return `${f.id} points at ${f.control} under MANUAL ${g}`;
          if (GONE[g][1].test(text)) return `${f.id} under MANUAL ${g}: ${text}`;
        }
      }
    return n > 1000 || `only ${n} flags read`;
  });
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
