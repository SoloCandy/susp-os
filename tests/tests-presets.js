#!/usr/bin/env node
// SUSP.OS — factory presets (PRESET_SAVES)
//
// One preset per build, named after it, built from the TYPICAL band table. This suite reads
// index.html and checks:
//   - every build has exactly one ★ preset (BUILD_PRESET_MAP), which stores that build and is
//     named after it, and every preset has a PRESET_DESC and a garage card;
//   - every value a preset sets, read as its slider draws it, lies inside its build's TYPICAL
//     band on every layout (EXIT per layout, as loadPreset applies it);
//   - the same tune in every tier: each preset already uses the modes Beginner's loadPreset
//     forces, so loading it there changes nothing but Damping Bias;
//   - no inert values: no MANUAL diff locks, no off-mode ARB or Settle numbers, and no EXIT where
//     it can do nothing (RWD DRIFT);
//   - EXIT is stored as intent: after loadPreset, the EXIT slider reads the preset's own number on
//     FWD, RWD and AWD (★ STREET's GRIP used to load as LOOSE on FWD);
//   - the one-time suspos_saves_v9 migration still compares old slots against the frozen
//     LEGACY_PRESET_SAVES_V9, never against today's presets.
//
// No dependencies. Run it by hand:  node tests/tests-presets.js

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(f, 'utf8').replace(/\r\n?/g, '\n');
const html = read(path.join(ROOT, 'index.html'));
const srcStart = html.indexOf('>', html.indexOf('<script id="app-source"')) + 1;
const SRC = html.slice(srcStart, html.indexOf('</script>', srcStart));

let pass = 0, fail = 0;
const failures = [];
function check(name, fn) {
  let result;
  try { result = fn(); }
  catch (e) { result = `threw: ${e.message}`; }
  if (result === true || result === undefined) { pass++; console.log(`  ✓  ${name}`); }
  else { fail++; failures.push([name, result]); console.log(`  ✗  ${name}\n       ${result}`); }
}

// ── extraction ───────────────────────────────────────────────────────────────
const sliceFrom = (start, end) => {
  const i = SRC.indexOf(start);
  if (i < 0) throw new Error(`cannot find ${start}`);
  const j = SRC.indexOf(end, i);
  if (j < 0) throw new Error(`cannot find ${end} after ${start}`);
  return SRC.slice(i, j);
};
const constLine = name => {
  const m = new RegExp(`const [^\\n]*\\b${name}=[^\\n]*`).exec(SRC);
  if (!m) throw new Error(`cannot find ${name}`);
  return m[0];
};
const M = new Function(
  sliceFrom('const DEF_CH=', 'const BRAKE_BIAS_SCALE=') + '\n' +
  sliceFrom('const PRESET_SAVES=', '// Vehicle DNA factory archetypes') +
  'return {DEF_FE,DEF_DR,PRESET_SAVES,LEGACY_PRESET_SAVES_V9,PRESET_DESC,BUILD_PRESET_MAP,presetExitOf};')();
const T = new Function(
  sliceFrom('const BUILD_TYPICAL={', '// ── Vehicle DNA') +
  'return {BUILD_TYPICAL,typicalOf};')();
const BUILD_LABEL = new Function(`${constLine('BUILD_LABEL')};return BUILD_LABEL;`)();
const BUILDS = Object.keys(BUILD_LABEL);
const LAYOUTS = ['FWD', 'RWD', 'AWD'];
const SLOTS = Object.keys(M.PRESET_SAVES).map(Number);

// loadPreset's EXIT conversion, lifted from its body, and the EXIT slider's own reading.
const loadBody = sliceFrom('const loadPreset=i=>{', '// ── GARAGE actions');
const exitLines = ['const exitV=', 'const presetDr='].map(k => {
  const m = new RegExp(`${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^\\n]*`).exec(loadBody);
  if (!m) throw new Error(`loadPreset has no ${k}`);
  return m[0];
});
const presetDrOf = new Function('s', 'ch', 'presetExitOf', `${exitLines.join('\n')}\nreturn presetDr;`);
const exitSliderExpr = (() => {
  const at = SRC.indexOf("typicalBand('diffExit')");
  const m = /value=\{(ch\.layout==='FWD'\?[^\n]*?)\}\s/.exec(SRC.slice(SRC.lastIndexOf('<FeelSlider', at), at));
  if (!m) throw new Error('cannot find the EXIT slider value');
  return new Function('ch', 'dr', `return (${m[1]});`);
})();

// Each TYPICAL row a preset sets, read as its slider draws it (bands are in drawn units, except
// autoOffset, which is in its stored sign). Rows of modes no preset uses (SHARE, ROLL, BASIC,
// one-wheel coupling, SETTLE, INDEPENDENT bump, LANDING, GRIP and ENTRY brakes, SOLVE EXIT) and
// bottomG, which is hz in other units, are not read.
const READ = {
  hz:            (p) => p.fe.rideStiffness,
  hzMult:        (p) => p.fe.rearHzMult,
  arbBias:       (p) => p.fe.arbBias,
  autoOffset:    (p) => p.fe.arbAutoOffset,
  reboundZeta:   (p) => p.fe.reboundZeta,
  bumpRatio:     (p) => p.fe.bumpRatio,
  dampBias:      (p) => -(p.fe.dampingBias ?? 0),
  brakeShift:    (p) => p.dr.brakeBiasShift ?? 0,
  diffExit:      (p, layout) => M.presetExitOf(p, layout),
  diffEntry:     (p) => -(p.dr.diffBiasEntry ?? 0),
  diffFrontExit: (p, layout) => layout === 'AWD' ? -(p.dr.diffFrontExitBias ?? 0) : null,
};
// The modes Beginner's loadPreset forces (except dampingBias, which it zeroes).
const BEG_FORCED = { arbBalMode: 'weight', rearHzMode: 'multiplier', dampCharMode: 'zeta',
  dampBalMode: 'standard', bumpBalMode: 'same', bumpDampingBias: 0, arbMode: 'auto' };
// Fields only a mode no preset uses reads; a preset leaves them at the default.
const OFF_MODE_FE = ['arbTargetRollMan', 'arbShareMan', 'arbBasicMan', 'arbWheelMan', 'arbManF',
  'arbManR', 'settleTarget', 'bumpZeta', 'landingPct', 'rearHzMan'];
const MANUAL_DR = ['diffAccel', 'diffDecel', 'diffFrontAccel', 'diffFrontDecel', 'diffRearAccel',
  'diffRearDecel'];

// ── one preset per build ─────────────────────────────────────────────────────
console.log('\nOne preset per build');

check('BUILD_PRESET_MAP gives every build exactly one preset, and maps every preset once', () => {
  const keys = Object.keys(M.BUILD_PRESET_MAP).sort();
  if (keys.join() !== [...BUILDS].sort().join()) return `map keys ${keys} ≠ builds ${BUILDS}`;
  const bad = BUILDS.filter(b => (M.BUILD_PRESET_MAP[b] || []).length !== 1);
  if (bad.length) return `not exactly one preset: ${bad.join(', ')}`;
  const used = BUILDS.map(b => M.BUILD_PRESET_MAP[b][0]).sort((a, b) => a - b);
  return used.join() === SLOTS.join() || `mapped ${used} ≠ slots ${SLOTS}`;
});

check('each ★ preset stores its build and is named after it', () => {
  const bad = BUILDS.filter(b => {
    const p = M.PRESET_SAVES[M.BUILD_PRESET_MAP[b][0]];
    return !p || p.dr.buildType !== b || p.name !== BUILD_LABEL[b];
  });
  return bad.length === 0 || `mismatched: ${bad.join(', ')}`;
});

check('every preset has a PRESET_DESC tag and sub', () => {
  const bad = SLOTS.filter(i => !M.PRESET_DESC[i]?.tag || !M.PRESET_DESC[i]?.sub);
  const extra = Object.keys(M.PRESET_DESC).map(Number).filter(i => !M.PRESET_SAVES[i]);
  return (bad.length === 0 && extra.length === 0) || `missing ${bad}, extra ${extra}`;
});

check('the FACTORY grid draws every preset, not a fixed list of slots', () => {
  const at = SRC.indexOf('data-spot="garage.factory"');
  const grid = SRC.slice(at, SRC.indexOf('LOAD</button>', at));
  if (/\[\s*1\s*,\s*2\s*,\s*3[^\]]*\]\.map/.test(grid)) return 'grid maps a literal slot list';
  return /Object\.keys\(PRESET_SAVES\)/.test(grid) || 'grid does not map PRESET_SAVES';
});

// ── inside the bands ─────────────────────────────────────────────────────────
console.log('\nEvery value inside its build\'s TYPICAL band');

for (const i of SLOTS) {
  const p = M.PRESET_SAVES[i], b = p.dr.buildType;
  check(`${p.name}: every row inside ${BUILD_LABEL[b]}'s band on FWD, RWD and AWD`, () => {
    const out = [];
    for (const layout of LAYOUTS) for (const [key, rd] of Object.entries(READ)) {
      const v = rd(p, layout);
      if (v == null) continue;
      if (!Number.isFinite(v)) { out.push(`${key} ${layout}: ${v}`); continue; }
      const band = T.typicalOf(key, b, layout);
      if (!band) continue;
      if (v < band[0] || v > band[1]) out.push(`${key} ${layout} ${v} ∉ [${band}]`);
    }
    return out.length === 0 || out.join('; ');
  });
}

check('every row READ names a BUILD_TYPICAL row', () => {
  const bad = Object.keys(READ).filter(k => !T.BUILD_TYPICAL[k]);
  return bad.length === 0 || bad.join(', ');
});

// ── the same tune in every tier ──────────────────────────────────────────────
console.log('\nThe same tune in every tier');

check('every preset already uses the modes Beginner\'s loadPreset forces', () => {
  const bad = [];
  for (const i of SLOTS) for (const [k, v] of Object.entries(BEG_FORCED))
    if (M.PRESET_SAVES[i].fe[k] !== v) bad.push(`${M.PRESET_SAVES[i].name}.${k}=${M.PRESET_SAVES[i].fe[k]}`);
  return bad.length === 0 || bad.join(', ');
});

check('BEG_FORCED matches what loadPreset\'s Beginner branch writes', () => {
  const beg = loadBody.slice(loadBody.indexOf("if(uiMode==='beginner'){"), loadBody.indexOf('const exitV='));
  const wrote = Object.fromEntries([...beg.matchAll(/adjustedFe\.(\w+)=([^;]+);/g)]
    .map(m => [m[1], new Function(`return ${m[2]}`)()]));
  delete wrote.dampingBias; // the one field Beginner still changes (docs/PRESETS.md)
  const a = JSON.stringify(Object.entries(wrote).sort()), e = JSON.stringify(Object.entries(BEG_FORCED).sort());
  return a === e || `loadPreset writes ${a}`;
});

// ── no inert values ──────────────────────────────────────────────────────────
console.log('\nNo inert values');

check('no preset sets a MANUAL diff lock or turns MANUAL on', () => {
  const bad = [];
  for (const i of SLOTS) {
    const d = M.PRESET_SAVES[i].dr;
    if (d.diffManual) bad.push(`${M.PRESET_SAVES[i].name}.diffManual`);
    for (const k of MANUAL_DR) if (d[k] !== M.DEF_DR[k]) bad.push(`${M.PRESET_SAVES[i].name}.${k}`);
  }
  return bad.length === 0 || bad.join(', ');
});

check('no preset sets a field only an unused mode reads', () => {
  const bad = [];
  for (const i of SLOTS) for (const k of OFF_MODE_FE)
    if (M.PRESET_SAVES[i].fe[k] !== M.DEF_FE[k]) bad.push(`${M.PRESET_SAVES[i].name}.${k}`);
  return bad.length === 0 || bad.join(', ');
});

check('RWD DRIFT\'s EXIT is 0 (its rear lock already sits at DRIFT_LOCK_MAX)', () => {
  const p = M.PRESET_SAVES[M.BUILD_PRESET_MAP.drift[0]];
  return M.presetExitOf(p, 'RWD') === 0 || `RWD EXIT ${M.presetExitOf(p, 'RWD')}`;
});

// ── EXIT stored as intent ────────────────────────────────────────────────────
console.log('\nEXIT stored as intent');

check('after loadPreset the EXIT slider reads the preset\'s own EXIT on every layout', () => {
  const bad = [];
  for (const i of SLOTS) for (const layout of LAYOUTS) {
    const p = M.PRESET_SAVES[i], ch = { layout };
    const dr = presetDrOf(p, ch, M.presetExitOf);
    const shown = exitSliderExpr(ch, dr), want = M.presetExitOf(p, layout);
    if (shown !== want || Object.is(dr.diffBiasExit, -0)) bad.push(`${p.name} ${layout}: shows ${shown}, preset ${want}`);
  }
  return bad.length === 0 || bad.join('; ');
});

check('★ STREET loads GRIP-leaning (EXIT < 0) on FWD', () => {
  const p = M.PRESET_SAVES[M.BUILD_PRESET_MAP.street[0]];
  const v = exitSliderExpr({ layout: 'FWD' }, presetDrOf(p, { layout: 'FWD' }, M.presetExitOf));
  return v < 0 || `EXIT reads ${v}`;
});

// ── the legacy comparison ────────────────────────────────────────────────────
console.log('\nThe suspos_saves_v9 migration');

check('LEGACY_PRESET_SAVES_V9 keeps the six presets as they were', () => {
  const L = M.LEGACY_PRESET_SAVES_V9;
  const names = Object.keys(L).map(k => L[k].name).join();
  if (names !== 'STREET,TRACK,RALLY,DRIFT,MOTORSPT,X COUNTRY') return `names ${names}`;
  // A fingerprint of the fields each one set: a change here makes old untouched slots look
  // customised, so it must be deliberate.
  const fp = Object.keys(L).map(k => [L[k].fe.rideStiffness, L[k].fe.rearHzMult, L[k].fe.reboundZeta,
    L[k].fe.bumpRatio, L[k].fe.dampingBias, L[k].fe.arbMode, L[k].dr.buildType, L[k].dr.diffBiasExit,
    L[k].dr.diffBiasEntry].join('/')).join(' | ');
  const want = '2.2/1.15/30.3/52/0/auto/street/-10/10 | 2.5/1.05/36.6/58/5/roll/track/5/0 | '
    + '1.55/1.05/58/38/-5/share/rally/-5/-15 | 1.8/1.3/60/40/18/auto/drift/22/-18 | '
    + '3.2/0.92/45.8/64/10/roll/track/10/-5 | 0.9/1/40.7/38/5/share/offroad/0/0';
  return fp === want || `fingerprint ${fp}`;
});

check('suspos_saves_v9 defaults to, and the migration compares with, the legacy presets', () => {
  if (!/usePersist\('suspos_saves_v9',LEGACY_PRESET_SAVES_V9\)/.test(SRC)) return 'saves_v9 default is not LEGACY_PRESET_SAVES_V9';
  const mig = sliceFrom("if(localStorage.getItem('suspos_builds_migrated_v1'))return;", "localStorage.setItem('suspos_builds_migrated_v1'");
  if (/PRESET_SAVES\[/.test(mig.replace(/LEGACY_PRESET_SAVES_V9/g, ''))) return 'migration reads PRESET_SAVES';
  return /def=LEGACY_PRESET_SAVES_V9\[i\]/.test(mig) || 'migration does not compare with LEGACY_PRESET_SAVES_V9';
});

// ── summary ──────────────────────────────────────────────────────────────────
console.log(`\n${pass + fail} checks: ${pass} passed, ${fail} failed`);
if (fail) {
  console.log('\nFailures:');
  for (const [n, r] of failures) console.log(`  ✗ ${n}\n      ${r}`);
  process.exit(1);
}
