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
//   - the default car and every factory preset raise no Missed flag, bar the one named exception;
//   - a fingerprint moves only with the values behind its flag;
//   - what the Forza cards, the summary and BeamNG's box show (outWarnsOf): only the flags they
//     showed before the list existed.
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
  'balTargetModeOf', 'hasBalTargetSolve', 'hasRideHeights', 'diffTypeOf', 'limitsOf', 'landingAxesOf', 'landingCatchDrop', 'settleTimeFromZeta',
  'BRAKE_BIAS_MIN', 'BRAKE_BIAS_MAX', 'HZ_MIN', 'HZ_MAX', 'KG_TO_LB', 'natBalRefOf', 'PRESET_SAVES', 'presetExitOf',
  'HIDE_BY_ID', 'HIDE_ITEMS', 'hideItemTiers', 'C_WARN', 'FLAG_BEG_SPOTS', 'flagsOf', 'outWarnsOf'];
const M = new Function('localStorage',
  slice('// ── colour meanings ──', 'const arbRowMeta=') + '\n' +
  slice('const GUIDE_STAGGER_WARN=', '// The Balance Guide\'s MOVE line') + '\n' +
  slice('const DEF_CH=', '// Retired HIDE_ITEMS ids') + '\n' +
  slice('const GAME_MODE_ENC=', 'const CODEC_FIELDS=') + '\n' +
  slice('const PRESET_SAVES=', '// Vehicle DNA factory archetypes') + '\n' +
  slice('const fieldEnd=', '// "= FRONT"') + '\n' +
  slice('const fmtSigned=', 'const BiasSeg=') + '\n' +
  slice('const fmtPct=', '\n') + '\n' + FLAGS_SRC +
  `\nreturn{${NAMES.join(',')}};`)({ getItem: () => null });

const GAMES = ['horizon', 'motorsport', 'beamng'], TIERS = ['beginner', 'intermediate', 'pro'], LAYOUTS = ['FWD', 'RWD', 'AWD'];
const LEVELS = ['missed', 'risk', 'check'];
const IMPERIAL = { mass: false, len: false }, METRIC = { mass: true, len: true };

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
  const autoAlign = M.computeAlignment(ch, tune, ch.layout, dr.buildType, beg ? null : dr.alignCamberTarget, beg ? 'corner' : dr.alignAuto, dr.alignRestTarget);
  const exitOn = dr.diffSplitMode === 'exit' && tier === 'pro' && ch.layout === 'AWD' && !dr.diffManual && M.diffTypeOf(dr, gm) !== 'sport'
    && !(phaseOn && M.hasBalTargetSolve(fe));
  const entrySolve = brakeEntry ? M.entryBrakeBiasFor(ch, tune, dr.brakeEntryTarget ?? 0) : null;
  return { ch, fe, dr, tier, physics: s.physics, tune, target: s.target ?? feR.arbBalTarget, lim: M.limitsOf(gm), metric,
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
  ['model.fit', 'check', {}, { fe: { rideStiffness: 2.8, rearHzMult: 1.1 } }],
  ['model.stagger', 'check', { ch: { tyreF: '255/35R18', tyreR: '295/35R18' } }, {}],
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
  return M.FLAG_BEG_SPOTS.filter(id => !beg.includes(labels[id] ?? `guide="${id}"`)).join(', ');
});

console.log('\n── the rules ──');
t('the default car and every preset raise no Missed flag, but OFFROAD\'s damp.clicks in the Forza games', () => {
  const found = [];
  const cars = [['default', {}, {}, null], ...Object.entries(M.PRESET_SAVES).map(([i, p]) => [p.name, p.fe, p.dr, p])];
  for (const [name, f, d, preset] of cars) for (const g of GAMES) for (const layout of LAYOUTS) for (const tier of TIERS) {
    const ex = preset && M.presetExitOf(preset, layout), dr = preset ? { ...d, diffBiasExit: layout === 'FWD' ? -ex || 0 : ex } : d;
    for (const x of flags({ tier, ch: { layout }, fe: { ...f, gameMode: g }, dr })) if (x.level === 'missed') found.push(`${name} ${g} ${x.id}`);
  }
  const offroad = Object.values(M.PRESET_SAVES).find(p => p.dr.buildType === 'offroad').name;
  const got = [...new Set(found)].sort().join('; '), want = ['horizon', 'motorsport'].map(g => `${offroad} ${g} damp.clicks`).sort().join('; ');
  return got === want || `got: ${got || 'none'}`;
});
t('OFFROAD\'s flag is its bump, scaled up off the 1-click floor', () => {
  const p = Object.values(M.PRESET_SAVES).find(p => p.dr.buildType === 'offroad'), c = { fe: { ...p.fe, gameMode: 'horizon' }, dr: p.dr };
  const { tune } = ctxOf(c), f = get(c, 'damp.clicks');
  return (tune.dampClamp.bmp === 'floor' && !tune.dampClamp.reb && /bump up off the 1-click floor/.test(textOf(f.detail))) || textOf(f.detail);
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
t('align.limit and align.reach never come together', () => GRID.find(c => { const l = ids(c); return l.includes('align.limit') && l.includes('align.reach'); }) ? 'both raised' : undefined);
t('model.fit and grip.lift stay PRO, the only tier with their figures', () => bad((x, c) => /^(model|cal)\.|^grip\./.test(x.id) && c.tier !== 'pro' ? 'below PRO' : null));
t('grip.lift is balanceEnvelope\'s LIFT, and model.fit leaves it out', () => {
  const l = flags({ ch: { cgHeight: 1.3 } });
  return (/unload completely/.test(textOf(l.find(x => x.id === 'grip.lift').detail)) && !/LIFT|unload/.test(textOf(l.find(x => x.id === 'model.fit').detail))) || 'mixed';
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

console.log('\n── bump stops ──');
// The chart marks a peak that rounds past 100%; damp.landing takes over at 1% short of the drop. The
// two all but meet, so the drop is set by hand to land between them.
const bumpCtx = () => {
  const x = ctxOf({ ch: { ...RH, rideHeightR: 0.2 }, fe: { dampingMode: 'landing', landingPct: 75 } });
  const caught = M.landingCatchDrop(x.tune.bumpZetaF, x.tune.fHz, x.ch.rideHeightF);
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
    if (!on || id === 'model.fit') continue; // model.fit reads almost everything; its own test is below
    const fp = c => flags(c).find(x => isId(x.id, id))?.fp, a = fp(on);
    const b = fp({ ...on, metric: METRIC, dr: { ...on.dr, diffBiasEntry: 12 } });
    if (a !== b) out.push(`${id}: ${a} → ${b}`);
    // A setting from the far end of the sidebar: brakes for the suspension's flags, damping for the rest.
    const far = /^(arb|ride|damp|grip|model|cal|car|out)\./.test(id) ? { ...on, dr: { ...on.dr, brakeBiasShift: 3, alignOfsToeF: 0.1 } } : { ...on, fe: { ...on.fe, reboundZeta: 66 } };
    if (a !== fp(far)) out.push(`${id}: moved with a far setting`);
  }
  return out.join('; ');
});
t('model.fit\'s fingerprint ignores damping and brakes', () => get({}, 'model.fit').fp === get({ fe: { reboundZeta: 66 }, dr: { brakeBiasShift: 3 } }, 'model.fit').fp);
t('a fingerprint moves when its own values do', () => {
  const fp = (c, id) => get(c, id).fp;
  return (fp({ fe: { reboundZeta: 130 } }, 'damp.over') !== fp({ fe: { reboundZeta: 150 } }, 'damp.over')
    && fp({ ch: { weight: 20000 } }, 'car.unusual.weight') !== fp({ ch: { weight: 21000 } }, 'car.unusual.weight')
    && fp({ fe: { rideStiffness: 1.5 } }, 'model.fit') !== fp({ fe: { rideStiffness: 2 } }, 'model.fit')) || 'stayed';
});

console.log('\n── what the cards, the summary and BeamNG\'s box show ──');
const shown = c => { const x = ctxOf(c), w = M.outWarnsOf(M.flagsOf(x), x.tune); return { ...w, all: [...w.arb, ...w.springs, ...w.dampers] }; };
const say = w => [w.text, ...w.terms.map(id => `<${id}>`)].join(' ');
t('only the flags they showed before the list: the new and widened ones stay hidden', () => {
  const HIDDEN = ['arb.shareTarget', 'arb.neutral', 'ride.flatRatio', 'damp.settleTarget', 'damp.over', 'damp.under', 'damp.crossed', 'brake.entry', 'brake.limit',
    'align.limit', 'align.reach', 'diff.exitTarget', 'out.belowZero', 'grip.lift', 'model.fit', 'model.stagger', 'cal.natBal', 'cal.arbScale', 'car.unusual', 'car.tyres'];
  return HIDDEN.map(id => {
    const c = CATALOGUE.find(r => r[0] === id)[2], { title } = flags(c).find(x => isId(x.id, id));
    return shown(c).all.some(w => w.title === title) ? id : null;
  }).filter(Boolean).join(', ');
});
t('RIDE BALANCE MECH stopping short is not shown, but the Hz clamp behind it still is', () => {
  const seen = { quiet: 0, hz: 0 };
  for (const v of [0.05, 0.1, 0.9, 0.95]) for (const hz of [1.5, 3, 5]) {
    const c = { fe: { rearHzMode: 'mech', arbBalTargetMode: 'abs', arbBalAbs: v, rideStiffness: hz } }, x = ctxOf(c), w = shown(c);
    if (!M.flagsOf(x).some(f => f.id === 'arb.balTarget')) continue;
    if (w.arb.length) return `ARB card shows ${w.arb.map(q => q.title)}`;
    if (x.physics.rearHzClamped) { seen.hz++; if (w.springs.map(q => q.title).join() !== 'Hz clamped to the band') return `springs: ${w.springs.map(q => q.title)}`; }
    else { seen.quiet++; if (w.springs.length) return w.springs.map(q => q.title).join(); }
  }
  return (seen.quiet && seen.hz) ? undefined : `cases missing: ${JSON.stringify(seen)}`;
});
t('the wording is today\'s: one of each card, word for word', () => {
  const want = [
    [{ fe: { arbMode: 'roll', arbTargetRollMan: 5 } }, 'arb', /^Target 5\.00° couldn't be reached within the 1–65 range — achieved \d\.\d\d°\. Springs alone already exceed the target; softer springs give the bars room, or lower Target Roll Angle toward \d\.\d\d°\. Until then the bars sit at their floor, split to hold the balance, so ARB Bias has little or nothing to move\. <output-warnings>$/],
    [{ fe: mech(0.9) }, 'arb', /^Mech balance target \(0\.90\) couldn't be reached — achieved 0\.\d\d\. The (front|rear) .* or set RIDE BALANCE to MECH\. <output-warnings>$/],
    [{ fe: { rideStiffness: 5.5, rearHzMult: 2 } }, 'springs', /^Rear Hz hit the 0\.5–6\.0 Hz limit and was clamped to 6\.00 Hz\. Move the Rear\/Front Multiplier toward 1\.00, or adjust Ride Stiffness\. <output-warnings>$/],
    [{ fe: { rideStiffness: 5, reboundZeta: 150 } }, 'dampers', /^Dampers scaled to fit within 1–20 clicks: .*keeping its front\/rear ratio\. .* to restore the character\. <output-warnings>$/],
    [{ ch: RH, fe: { dampingMode: 'landing', landingPct: 600 } }, 'dampers', /^Short of the 600% \(30\.7 in\) landing\. Front: bump ζ .* <landing>$/],
  ];
  return want.map(([c, g, re]) => { const got = shown(c)[g].map(say); return got.some(s => re.test(s)) ? null : `${g}: ${got.join(' | ') || 'nothing'}`; }).filter(Boolean).join('\n       ');
});
t('a target met with a bar on its stop has a title (it used to read "Warning")', () => {
  const w = shown(EDGE).arb.find(q => /is reached with the/.test(q.text));
  return (!!w && !!w.title && w.title !== 'Warning') || JSON.stringify(w);
});
t('click scaling and a bias held at critical damping share one box, as before', () => {
  for (const g of ['horizon', 'motorsport']) for (const hz of [1, 3, 4, 5, 6]) for (const z of [70, 90, 100]) for (const b of [-50, 50]) for (const bz of [1, 2, 115]) {
    const c = { fe: { gameMode: g, dampBalMode: 'sync', reboundZeta: z, dampingBias: b, rideStiffness: hz, dampingMode: 'independent', bumpZeta: bz } }, l = ids(c);
    if (!(l.includes('damp.clicks') && l.includes('damp.crit'))) continue;
    const w = shown(c).dampers;
    return (w.length === 1 && w[0].title === 'Dampers scaled to fit the clicks' && /restore the character\. Damping Bias asks/.test(w[0].text)) || JSON.stringify(w);
  }
  return 'no case raises both';
});
t('every warning shown has a title', () => GRID.flatMap(c => shown(c).all).find(w => !w.title) ? 'one has none' : undefined);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
