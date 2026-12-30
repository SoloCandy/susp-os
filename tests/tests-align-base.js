// SUSP.OS — the alignment baseline and the build's suggestion
// Run with: node tests/tests-align-base.js
// No dependencies required.
//
// LIKE tests-terrain.js, THIS FILE READS index.html — it lifts the real alignment, codec and load
// paths out of the app rather than mirroring them. docs/ALIGNMENT.md has the model.
//
// 1. Maths — the baseline's figures, and each build's unchanged.
// 2. The field — codec id 137, and every way a record from before it arrives (stored tune, share code,
//    garage build, COPY CODE, DNA): each keeps its own build's alignment.
// 5. The words: the card hint's opening, and LOAD CODE's ALIGNMENT row.
// 4. The suggestion: what a build would print, whether it is applied, and what a tap writes.
// 3. A build pick and a factory preset — neither moves the alignment.

const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

const slice = (a, b) => {
  const i = src.indexOf(a), j = src.indexOf(b, i);
  if (i < 0 || j < 0) throw new Error(`index.html slice failed: "${a}" .. "${b}"`);
  return src.slice(i, j);
};
// Each name is a getter, so a name the app doesn't define yet fails the test that reads it, not the file.
const NAMES = ['DEF_CH', 'DEF_FE', 'DEF_DR', 'computeAlignment', 'alignOut', 'alignBaseLabelOf', 'CODEC_FIELDS', 'ALIGN_BASE_DEC',
  'encodeTune', 'decodeTune', 'sanitizeTune', 'mergeTune', 'partDiffers', 'repairDr', 'buildDrOnLoad', 'recordCode', 'buildAsCode', 'dnaAsBuild', 'DNA_ARCHETYPES',
  'ALIGN_DR_KEYS', 'alignFieldsOf', 'PRESET_SAVES', 'presetExitOf', 'camberTargetOf', 'restTargetOf', 'alignSuggestionOf', 'alignBaseState', 'alignBasePatch', 'alignOffsetsText', 'alignInGame', 'alignLeadOf', 'alignCodeText'];
const store = {};
const M = new Function('localStorage',
  slice('// ── colour meanings ──', 'const arbRowMeta=') + '\n' +
  slice('const DEF_CH=', 'const BRAKE_BIAS_SCALE=') + '\n' +
  slice('const GAME_MODE_ENC=', 'const CODEC_FIELDS=') + '\n' +
  slice('const fmtSigned=', '\n') + '\n' +
  slice('// ── Share mode matching ──', 'const mergeDefaults=') + '\n' +
  slice('const DNA_ARCHETYPES=', 'const Hint=') + '\n' +
  slice('// ── Section visibility', '// Every preset authors damping') + '\n' +
  slice('// ── GARAGE entry model', '// Auto-tags: DERIVED') + '\n' +
  slice('const PRESET_SAVES=(()=>{', '// LEGACY — the six') + '\n' +
  slice('const presetExitOf=', '\n};') + '\n};\n' +
  slice('const CODEC_FIELDS=', 'const useTwoTap=') +
  `\nreturn{${NAMES.map(n => `get ${n}(){return ${n};}`).join(',')}};`)({ getItem: k => store[k] ?? null });

let pass = 0, fail = 0;
const t = (name, fn) => {
  try { fn(); pass++; console.log(`  ✓  ${name}`); }
  catch (e) { fail++; console.log(`  ✗  ${name}\n       ${e.message}`); }
};
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const eq = (a, b, what) => ok(Object.is(a, b) || a === b, `${what}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);

const LAYOUTS = ['FWD', 'RWD', 'AWD'];
const chOf = (layout, o = {}) => ({ ...M.DEF_CH, ...o, layout });
const ch0 = chOf('RWD', { frontBias: 52, cgHeight: 0.45 }), tune0 = { fHz: 2.2, rHz: 2.3, rollDeg: 2.5 };
const five = a => [a.recCamberF, a.recCamberR, a.recToeF, a.recToeR, a.recCaster];

console.log('\n1. Maths: the baseline, and each build');
t('the baseline prints the design\'s figures', () => {
  const a = M.computeAlignment(ch0, tune0, 'RWD', 'baseline');
  eq(JSON.stringify(five(a)), '[-2.7,-2.3,0,0,5.4]', 'values');
  eq(a.target.camberR, -1.0, 'target'); eq(a.roll, 2.5, 'roll at 1 g');
  eq(a.why.camberR[0][0], 'BASELINE', 'first term');
  eq(JSON.stringify(five(M.computeAlignment(ch0, tune0, 'RWD'))), JSON.stringify(five(a)), 'no base given');
});
t('each build still prints the design\'s table', () => {
  const want = { street: [-2.7, -2.3, 0, 0.1, 5.4], track: [-3.2, -2.8, -0.1, 0.1, 6], race: [-3.7, -3.3, -0.1, 0.1, 6],
    drift: [-4.2, -3.8, -0.1, 0, 5], rally: [-2, -1.7, 0, 0.1, 6], offroad: [-1.3, -1.1, 0, 0.1, 4.7], drag: [-1.9, -1.5, 0, 0, 4.2] };
  for (const [b, w] of Object.entries(want)) eq(JSON.stringify(five(M.computeAlignment(ch0, tune0, 'RWD', b))), JSON.stringify(w), b);
});
t('baseline toe has no build term in any layout, and FWD keeps its own adjustments', () => {
  for (const l of LAYOUTS) {
    const w = M.computeAlignment(chOf(l), tune0, l, 'baseline').why;
    eq(w.toeF[0][1], 0, `${l} toe F`); eq(w.toeR[0][1], 0, `${l} toe R`); eq(w.caster[0][1], 5.2, `${l} caster`);
  }
  const w = M.computeAlignment(chOf('FWD'), tune0, 'FWD', 'baseline').why;
  ok(w.camberF.some(([l, v]) => l === 'FWD' && v === 0.3) && w.caster.some(([l, v]) => l === 'FWD' && v === -0.5), 'FWD terms');
});
t('TERRAIN on the baseline rests at −0.5, the rear at half', () => {
  const w = M.computeAlignment(ch0, tune0, 'RWD', 'baseline', null, 'terrain').why;
  eq(w.camberF[0][1], -0.5, 'front'); eq(w.camberR[0][1], -0.25, 'rear');
});
t('a base is named in capitals, and a missing one is the baseline', () => {
  eq(['baseline', 'drift', undefined].map(M.alignBaseLabelOf).join(), 'BASELINE,DRIFT,BASELINE', 'labels');
});

console.log('\n2. The field: id 137, and records from before it');
const drOf = o => ({ ...M.DEF_DR, ...o });
const codeOf = dr => M.encodeTune(M.DEF_CH, M.DEF_FE, drOf(dr), 'pro');
const pairs = code => atob(code).split('|').filter(p => !p.startsWith('~'));
const stripId = (code, id) => btoa(pairs(code).filter(p => !p.startsWith(`${id}:`)).join('|'));
const setId = (code, id, v) => btoa(pairs(code).map(p => p.startsWith(`${id}:`) ? `${id}:${v}` : p).join('|'));
const liveTune = dr => ({ ch: { ...M.DEF_CH }, fe: { ...M.DEF_FE }, dr: drOf(dr) });
// The stored tune as usePersist hands it to repairDr: over the defaults, the raw record in the store.
const storedDr = raw => {
  if (raw) store.suspos_dr_v8 = JSON.stringify(raw); else delete store.suspos_dr_v8;
  try { return M.repairDr({ ...M.DEF_DR, ...raw }); } finally { delete store.suspos_dr_v8; }
};
t('id 137 is alignBase, always written, with the permanent table', () => {
  const f = M.CODEC_FIELDS.find(x => x.id === 137);
  ok(f && f.group === 'dr' && f.key === 'alignBase' && f.always, JSON.stringify(f));
  eq(JSON.stringify(M.ALIGN_BASE_DEC), JSON.stringify(['baseline', 'street', 'track', 'race', 'drift', 'rally', 'offroad', 'drag']), 'table');
  M.ALIGN_BASE_DEC.forEach((b, i) => eq(f.enc[b], i, b));
});
t('a baseline DRIFT tune round-trips as baseline, and an applied one as DRIFT', () => {
  for (const b of ['baseline', 'drift']) eq(M.sanitizeTune(M.decodeTune(codeOf({ buildType: 'drift', alignBase: b }))).dr.alignBase, b, b);
});
t('a code without 137 takes its own build, and ALIGNMENT taken alone keeps the sender\'s', () => {
  const raw = M.decodeTune(stripId(codeOf({ buildType: 'drift' }), 137)), inc = M.sanitizeTune(raw);
  eq(raw.dr.alignBase, 'drift', 'decoded'); eq(inc.dr.alignBase, 'drift', 'sanitized');
  const out = M.mergeTune(liveTune({ buildType: 'track' }), inc, { align: true });
  eq(out.dr.alignBase, 'drift', 'merged'); eq(out.dr.buildType, 'track', 'build untouched');
  eq(M.mergeTune(liveTune({ buildType: 'track' }), inc, { dr: true }).dr.alignBase, 'baseline', 'DRIVETRAIN alone leaves the alignment');
});
t('an unknown 137 index and a corrupt stored value read as baseline', () => {
  eq(M.sanitizeTune(M.decodeTune(setId(codeOf({ buildType: 'drift' }), 137, 99))).dr.alignBase, 'baseline', 'index');
  eq(storedDr({ buildType: 'drift', alignBase: 'nope' }).alignBase, 'baseline', 'stored');
});
t('a stored tune from before the field takes its build; a new visitor gets the baseline', () => {
  eq(storedDr({ buildType: 'rally' }).alignBase, 'rally', 'old'); eq(storedDr({ buildType: 'rally', alignBase: null }).alignBase, 'rally', 'null');
  eq(storedDr({ diffAccel: 40 }).alignBase, 'street', 'no build'); eq(storedDr({ buildType: 'nope' }).alignBase, 'street', 'bad build');
  eq(storedDr({ buildType: 'rally', alignBase: 'baseline' }).alignBase, 'baseline', 'current'); eq(storedDr(null).alignBase, 'baseline', 'new');
});
t('LOAD BUILD: an old build brings its own alignment, whole; one with none keeps the live one', () => {
  const live = drOf({ alignAuto: 'terrain', alignCamberTarget: -3, alignBase: 'race' });
  const a = M.buildDrOnLoad(live, { buildType: 'drift', alignManual: false, alignOfsToeF: 0.2 }, ch0);
  eq([a.alignBase, a.alignAuto, a.alignCamberTarget, a.alignOfsToeF].join(), 'drift,corner,,0.2', 'own');
  const b = M.buildDrOnLoad(live, { buildType: 'drift' }, ch0);
  eq([b.alignBase, b.alignAuto, b.alignCamberTarget, b.buildType].join(), 'race,terrain,-3,drift', 'live kept');
  eq(M.buildDrOnLoad(live, drOf({ buildType: 'drift' }), ch0).alignBase, 'baseline', 'a current build keeps its base');
  ok(/if\(e\.dr\)setDr\(p=>buildDrOnLoad\(p,e\.dr,ch\)\);/.test(src), 'garageLoadBuild does not use it');
});
t('COPY CODE and buildAsCode of an old build, and a DNA build, keep the build\'s alignment', () => {
  const old = { kind: 'build', fe: {}, dr: { buildType: 'drift' } };
  eq(M.decodeTune(M.recordCode(old, [old], M.DEF_CH, M.DEF_DR)).dr.alignBase, 'drift', 'COPY CODE');
  eq(M.buildAsCode(old).tune.dr.alignBase, 'drift', 'buildAsCode');
  eq(M.dnaAsBuild(M.DNA_ARCHETYPES[0]).dr.alignBase, 'street', 'DNA');
  ok(/dr:\{\.\.\.DEF_DR,diffCenterOfs:null,alignBase:null,\.\.\.s\.dr\}/.test(src), 'the V9 import takes the default baseline');
});

console.log('\n3. A build pick and a preset leave the alignment alone');
const BUILDS = ['street', 'track', 'race', 'drift', 'rally', 'offroad', 'drag'], TIERS = ['beginner', 'intermediate', 'pro'];
// The printed alignment as App computes it: Beginner ignores a set target and TERRAIN.
const autoOf = (dr, tier) => { const beg = tier === 'beginner';
  return M.computeAlignment(ch0, tune0, 'RWD', dr.alignBase, beg ? null : dr.alignCamberTarget, beg ? 'corner' : dr.alignAuto, dr.alignRestTarget); };
const printAlign = (dr, tier) => { const a = autoOf(dr, tier), o = M.alignOut(a, dr, tier, 'horizon'); return [...five(o), a.roll, a.target, M.camberTargetOf(dr), M.restTargetOf(dr)]; };
t('App, the ALIGNMENT modes and DECODE all solve from alignBase', () => {
  // alignSuggestionOf's `base` is the one it is asked about; dr.buildType's is the suggestion the sliders bracket.
  const calls = [...src.matchAll(/computeAlignment\(ch,tune,(?:ch\.)?layout,([\w.]+)/g)].map(m => m[1]).filter(b => !['base', 'dr.buildType'].includes(b));
  eq([...new Set(calls)].sort().join(), 'dr.alignBase,p.alignBase', 'bases');
});
t('a build pick writes buildType and nothing else', () => {
  const p = drOf({ buildType: 'track', alignBase: 'drift', alignCamberTarget: -1.8, alignRestTarget: -0.6 });
  const pick = new Function(slice('const buildPickOf=', '\n  // What a pick moved') + '\nreturn buildPickOf;')();
  eq(JSON.stringify(pick(p, 'race')), JSON.stringify({ ...p, buildType: 'race' }), 'pick');
});
t('for the same tune, no build moves a printed alignment number, in any tier or mode', () => {
  for (const tier of TIERS) for (const o of [{}, { alignAuto: 'terrain' }, { alignManual: true }, { alignOfsToeF: 0.2, alignCamberTarget: -1.8 }])
    eq(new Set(BUILDS.map(b => JSON.stringify(printAlign(drOf({ ...o, buildType: b }), tier)))).size, 1, `${tier} ${JSON.stringify(o)}`);
});
t('a factory preset keeps every live alignment field', () => {
  const body = slice('const loadPreset=', '// ── GARAGE actions'), m = body.match(/const exitV=[^\n]*\n\s*const presetDr=[^\n]*/), u = body.match(/setDr\((p=>\(\{[\s\S]*?\}\))\);/);
  ok(m && u, 'loadPreset has moved');
  const load = new Function('M', 's', 'ch', `const{DEF_DR,alignFieldsOf,presetExitOf}=M;${m[0]}\nreturn ${u[1]};`);
  const live = drOf({ alignBase: 'drift', alignAuto: 'terrain', alignOfsToeF: 0.2, alignCamberTarget: -1.8, alignRestTarget: -0.6, alignManCaster: 6.6 });
  for (const s of Object.values(M.PRESET_SAVES)) {
    const d = load(M, s, M.DEF_CH)(live);
    for (const k of M.ALIGN_DR_KEYS) eq(d[k], live[k], `${s.name} ${k}`);
    eq(d.buildType, s.dr.buildType, `${s.name} build`);
  }
});

console.log('\n4. The suggestion and its tap');
const vals = (base, auto = 'corner') => M.alignSuggestionOf(ch0, tune0, base, auto, 'horizon');
const st = (dr, tier = 'pro', held = []) => M.alignBaseState(dr, dr.buildType, tier, vals(dr.buildType, dr.alignAuto), held);
// A tap as App commits it: HOLD puts the held fields back after the patch.
const tap = (dr, tier = 'pro', held = []) => { const q = M.alignBasePatch(dr, dr.buildType, st(dr, tier, held), b => vals(b, dr.alignAuto), tier); for (const k of held) q[k] = dr[k]; return q; };
t('the suggestion is what the build prints, held to the game', () => {
  for (const b of ['baseline', ...BUILDS]) for (const auto of ['corner', 'terrain']) {
    const o = M.alignOut(autoOf(drOf({ alignBase: b, alignAuto: auto }), 'pro'), drOf({ alignBase: b, alignAuto: auto }), 'pro', 'horizon');
    eq(JSON.stringify(Object.values(vals(b, auto))), JSON.stringify(five(o)), `${b} ${auto}`);
  }
});
t('tap applies, tap again returns to the baseline', () => {
  const d = drOf({ buildType: 'drift' }), a = tap(d);
  eq(st(d), 'off', 'before'); eq(a.alignBase, 'drift', 'applied'); eq(st(a), 'applied', 'state');
  eq(JSON.stringify(tap(a)), JSON.stringify(d), 'back');
});
t('an adjusted suggestion goes clean first, then to the baseline', () => {
  const a = drOf({ buildType: 'drift', alignBase: 'drift', alignOfsToeF: 0.2, alignCamberTarget: -2 }), b = tap(a);
  eq(st(a), 'adjusted', 'state'); eq([b.alignBase, b.alignOfsToeF, b.alignCamberTarget].join(), 'drift,0,', 'clean');
  eq(tap(b).alignBase, 'baseline', 'then baseline');
});
t('a target typed at the default is not an adjustment; Rest Camber counts under TERRAIN only', () => {
  const on = o => st(drOf({ buildType: 'drift', alignBase: 'drift', ...o }));
  eq(on({ alignCamberTarget: M.camberTargetOf({ alignBase: 'drift' }) }), 'applied', 'default target');
  eq(on({ alignRestTarget: -0.2 }), 'applied', 'CORNER'); eq(on({ alignRestTarget: -0.2, alignAuto: 'terrain' }), 'adjusted', 'TERRAIN');
});
t('a held control does not trap the button, in AUTO or MANUAL', () => {
  const held = ['alignOfsCamberF'], a = tap(drOf({ buildType: 'drift', alignOfsCamberF: -0.3 }), 'pro', held);
  eq(a.alignOfsCamberF, -0.3, 'kept'); eq(st(a, 'pro', held), 'applied', 'state'); eq(tap(a, 'pro', held).alignBase, 'baseline', 'second tap');
  const h2 = ['alignManCaster'], m = tap(drOf({ buildType: 'drift', alignManual: true, alignManCaster: 6.3 }), 'pro', h2);
  eq(st(m, 'pro', h2), 'applied', 'MANUAL'); eq(tap(m, 'pro', h2).alignBase, 'baseline', 'MANUAL second tap');
});
t('Beginner ignores stored adjustments: one tap always changes what it prints', () => {
  const a = drOf({ buildType: 'drift', alignBase: 'drift', alignOfsToeF: 0.2, alignManual: true });
  eq(st(a, 'beginner'), 'applied', 'state'); eq(tap(a, 'beginner').alignBase, 'baseline', 'tap');
});
t('a Beginner tap changes only whose alignment is applied: what INT or PRO set is kept', () => {
  const a = drOf({ buildType: 'drift', alignManual: true, alignManCamberF: -3.3, alignManCaster: 6.6, alignOfsToeF: 0.2, alignCamberTarget: -1.8, alignAuto: 'terrain', alignRestTarget: -0.7 });
  eq(JSON.stringify(tap(a, 'beginner')), JSON.stringify({ ...a, alignBase: 'drift' }), 'tap');
});
t('under MANUAL a tap writes the suggestion and stays in MANUAL; TERRAIN is kept', () => {
  const a = tap(drOf({ buildType: 'drift', alignManual: true })), v = vals('drift');
  eq(JSON.stringify([a.alignManual, a.alignManCamberF, a.alignManCamberR, a.alignManToeF, a.alignManToeR, a.alignManCaster]),
     JSON.stringify([true, v.camberF, v.camberR, v.toeF, v.toeR, v.caster]), 'values');
  eq(st(a), 'applied', 'state'); eq(st({ ...a, alignManToeR: 0.4 }), 'adjusted', 'edited');
  eq(tap(drOf({ buildType: 'drift', alignAuto: 'terrain' })).alignAuto, 'terrain', 'mode');
});
t('the offsets read as the design has them', () => {
  const V = (camberF, camberR, toeF, toeR, caster) => ({ camberF, camberR, toeF, toeR, caster }), z = V(-2, -1.5, 0, 0, 5.2);
  eq(M.alignOffsetsText(z, V(-3.5, -3, 0, 0, 4.8), 'horizon'), 'camber −1.5° · caster −0.4°', 'pair');
  eq(M.alignOffsetsText(z, V(-1.3, -0.9, 0, 0, 5.2), 'horizon'), 'camber F +0.7° · camber R +0.6°', 'split');
  eq(M.alignOffsetsText(z, z, 'horizon'), '', 'none');
  const toe = M.alignInGame('toeF', -0.1, 'horizon') - M.alignInGame('toeF', 0, 'horizon');
  eq(M.alignOffsetsText(z, V(-2, -1.5, -0.1, 0, 5.2), 'horizon'), `toe F ${toe > 0 ? '+' : '−'}0.1°`, "toe in the game's sign");
});

console.log('\n5. The words');
t("the card's hint names the base applied, its surface g and its own toe pattern", () => {
  const lead = (alignBase, layout = 'RWD', mode = 'auto', buildType = 'offroad') => M.alignLeadOf(mode, drOf({ buildType, alignBase }), layout, { roll: 2, target: { camberR: -1 } });
  ok(lead('baseline').startsWith('Baseline alignment. Camber targets -1.0° dynamic at 2.00° roll.'), lead('baseline'));
  ok(!/toe|TRACK|0\.6 g/.test(lead('baseline') + lead('baseline', 'FWD')), 'a build\'s toe or surface on the baseline');
  ok(lead('drift').startsWith('DRIFT alignment.') && /toe-out/.test(lead('drift')), lead('drift'));
  ok(/0\.6 g/.test(lead('offroad')) && /toe-in/.test(lead('drift', 'FWD')), 'surface or FWD toe');
  ok(lead('drift', 'RWD', 'manual').startsWith('Manual values.'), 'MANUAL'); ok(/Rest Camber/.test(lead('drift', 'RWD', 'terrain')), 'TERRAIN');
});
t("LOAD CODE's row: the base, TERRAIN when set, then the offsets in the reader's signs", () => {
  eq(M.alignCodeText(drOf({ alignBase: 'drift' }), 'horizon'), 'DRIFT · no offsets', 'plain');
  eq(M.alignCodeText(drOf({ alignOfsToeF: -0.1 }), 'horizon'), `BASELINE · toe F ${M.alignInGame('toeF', -0.1, 'horizon') > 0 ? '+' : '-'}0.1°`, 'offset');
  eq(M.alignCodeText(drOf({ alignBase: 'offroad', alignAuto: 'terrain' }), 'beamng'), 'OFFROAD · TERRAIN · no offsets', 'terrain');
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
