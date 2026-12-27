#!/usr/bin/env node
// SUSP.OS — the Beginner panel
//
// Beginner's FEEL sliders are thin mappings onto stored fields, written beside the presets
// (── Beginner panel ──). This suite reads index.html and checks:
//   - Balance's spring half (begBalMult) depends only on where the slider ends, never on the path:
//     arrow keys, a slow drag and one jump land on the same multiplier, and centre restores it;
//   - Damping (begDampV / begDampZ) reaches ζ 25–95%, is centred on 60%, holds every Rebound ζ
//     band and every factory preset, and a build point clicked lands exactly on itself;
//   - Throttle draws and writes EXIT exactly as the INT/PRO EXIT slider does (negated on FWD), and
//     locks under a MANUAL diff, which a load can bring in at BEG;
//   - the Beginner lock is one table (BEG_LOCK), used by loadPreset and by begLockFe, which also turns
//     MANUAL springs and dampers into Beginner's modes; the tier effect and the switch into Beginner
//     write begLockFe, and the switch writes it inside its undo step so ↩ in INT or PRO can return to it;
//   - the panel keeps the zone ids the tutorial and layouts target, and adds zone-throttle.
//
// No dependencies. Run it by hand:  node tests/tests-beginner.js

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

const sliceFrom = (start, end) => {
  const i = SRC.indexOf(start);
  if (i < 0) throw new Error(`cannot find ${start}`);
  const j = SRC.indexOf(end, i);
  if (j < 0) throw new Error(`cannot find ${end} after ${start}`);
  return SRC.slice(i, j);
};
const M = new Function(
  sliceFrom('// ── colour meanings ──', 'const arbRowMeta=') + '\n' +
  sliceFrom('const DEF_CH=', 'const BRAKE_BIAS_SCALE=') + '\n' +
  sliceFrom('const PRESET_SAVES=', '// Vehicle DNA factory archetypes') +
  'return {DEF_FE,PRESET_SAVES,BEG_DAMP_MID,begDampV,begDampZ,BEG_BAL_SPRING,begBalMult,BEG_LOCK,BEG_LOCK_LABEL,begLockChanges,manualOf};')();
const T = new Function(sliceFrom('const BUILD_TYPICAL={', '// ── DNA converter') + 'return {BUILD_TYPICAL};')();
const PANEL = sliceFrom('{/* BEGINNER panel', '{/* Section jump bar');
const tagOf = label => {
  const i = PANEL.indexOf(`<FeelSlider label="${label}"`);
  if (i < 0) throw new Error(`no ${label} slider`);
  return PANEL.slice(i, PANEL.indexOf('/>', PANEL.indexOf('hintTerm=', i)));
};

// ── Balance ──────────────────────────────────────────────────────────────────
console.log('\nBalance');

// Move the slider from `from` to `to` one step at a time, as arrow keys or a slow drag do.
const walk = (m, from, to) => {
  const d = to > from ? 1 : -1;
  for (let c = from; c !== to; c += d) m = M.begBalMult(m, c, c + d);
  return m;
};
const STARTS = [[1.20, 0], [1.15, -10], [1.05, 0], [1.30, 20], [0.92, 0], [1.1783, -10], [0.50, 0], [2.9, 0]];

// A multiplier the clamp has touched can't recover what it lost, so path independence holds while
// both ends of the slider stay inside 0.50–3.00 (KNOWN_ISSUES has the clamp case).
const INSIDE = ([m, c]) => { const b = m / (1 + M.BEG_BAL_SPRING * c); return b * 0.88 >= 0.5 && b * 1.12 <= 3; };
check('the same position gives the same multiplier by any path (keys, jump, there and back)', () => {
  const bad = [];
  for (const [m0, c0] of STARTS.filter(INSIDE)) for (const to of [-50, -17, 0, 23, 50]) {
    const step = walk(m0, c0, to), jump = M.begBalMult(m0, c0, to);
    const via = M.begBalMult(walk(m0, c0, -50), -50, to);
    if (step !== jump || via !== jump) bad.push(`${m0}@${c0}→${to}: keys ${step}, jump ${jump}, via −50 ${via}`);
  }
  return bad.length === 0 || bad.join('; ');
});

check('back at its starting position the multiplier is what it was (away from the clamps)', () => {
  const bad = [];
  for (const [m0, c0] of STARTS.filter(INSIDE)) {
    const back = walk(walk(m0, c0, 50), 50, c0);
    if (Math.abs(back - m0) > 1e-4) bad.push(`${m0}@${c0}: back to ${back}`);
  }
  return bad.length === 0 || bad.join('; ');
});

check('the ends reach ±12% of the centre multiplier', () => {
  const c = M.begBalMult(1.20, 0, 50) / 1.20, l = M.begBalMult(1.20, 0, -50) / 1.20;
  return (Math.abs(c - 1.12) < 1e-4 && Math.abs(l - 0.88) < 1e-4) || `+50 ×${c}, −50 ×${l}`;
});

check('the multiplier stays inside 0.50–3.00', () => {
  const hi = M.begBalMult(2.9, 0, 50), lo = M.begBalMult(0.52, 0, -50);
  return (hi === 3.00 && lo === 0.50) || `hi ${hi}, lo ${lo}`;
});

check('Balance writes arbBias and the multiplier through begBalMult, and its modes write Split Direction', () => {
  const t = tagOf('Balance');
  const bad = [];
  if (!/arbBias:c,/.test(t)) bad.push('does not write arbBias');
  if (!/rearHzMult:begBalMult\(old,prevC,c\)/.test(t)) bad.push('does not write rearHzMult through begBalMult');
  if (!/pFe\('arbSplitOpposite'\)\(false\)\}>KEEP MY CAR/.test(PANEL)) bad.push('KEEP MY CAR is not SAME');
  if (!/pFe\('arbSplitOpposite'\)\(true\)\}>COUNTER MY CAR/.test(PANEL)) bad.push('COUNTER MY CAR is not OPPOSITE');
  if (!/label:'YOUR CAR'/.test(t)) bad.push('the centre is not YOUR CAR');
  return bad.length === 0 || bad.join('; ');
});

// ── Damping ──────────────────────────────────────────────────────────────────
console.log('\nDamping');

check('Damping reaches ζ 25–95%, centred on 60%', () => {
  const r = [M.begDampZ(-50), M.begDampZ(0), M.begDampZ(50)];
  return JSON.stringify(r) === '[25,60,95]' || `ends and centre ${r}`;
});

check('every Rebound ζ band and every preset fits inside its reach', () => {
  const bad = [];
  for (const [b, v] of Object.entries(T.BUILD_TYPICAL.reboundZeta)) {
    if (!Array.isArray(v)) continue;
    if (M.begDampV(v[0]) < -50 || M.begDampV(v[1]) > 50) bad.push(`${b} band ${v}`);
  }
  for (const p of Object.values(M.PRESET_SAVES)) {
    const v = M.begDampV(p.fe.reboundZeta);
    if (v < -50 || v > 50) bad.push(`${p.name} ζ ${p.fe.reboundZeta}`);
  }
  return bad.length === 0 || bad.join('; ');
});

check('a preset\'s build point, clicked, lands exactly on its ζ', () => {
  const bad = Object.values(M.PRESET_SAVES).filter(p => M.begDampZ(M.begDampV(p.fe.reboundZeta)) !== p.fe.reboundZeta)
    .map(p => `${p.name} ${p.fe.reboundZeta} → ${M.begDampZ(M.begDampV(p.fe.reboundZeta))}`);
  return bad.length === 0 || bad.join('; ');
});

check('Damping writes rebound ζ only, and draws its band through begDampV', () => {
  const t = tagOf('Damping');
  const bad = [];
  if (!/onChange=\{v=>pFe\('reboundZeta'\)\(begDampZ\(v\)\)\}/.test(t)) bad.push('onChange is not reboundZeta ← begDampZ');
  if (/bumpRatio/.test(t)) bad.push('it touches bumpRatio');
  if (!/typicalBand\('reboundZeta',\{map:begDampV\}\)/.test(t)) bad.push('its band is not mapped through begDampV');
  return bad.length === 0 || bad.join('; ');
});

// ── Throttle ─────────────────────────────────────────────────────────────────
console.log('\nThrottle');

check('Throttle reads and writes EXIT as the INT/PRO EXIT slider does, on every layout', () => {
  const pick = re => { const m = re.exec(PANEL); if (!m) throw new Error(`no ${re}`); return m[1]; };
  const valueExpr = pick(/const exitVal=([^;]+);/), fwdExpr = pick(/const fwd=([^;]+);/);
  const onChange = pick(/onChange=\{v=>pDr\('diffBiasExit'\)\(([^)]+?)\)\}/);
  const exitSlider = /value=\{(ch\.layout==='FWD'\?-\(dr\.diffBiasExit\?\?0\):\(dr\.diffBiasExit\?\?0\))\}/.exec(SRC);
  if (!exitSlider) return 'cannot find the INT/PRO EXIT slider';
  const bad = [];
  for (const layout of ['FWD', 'RWD', 'AWD']) for (const stored of [-20, 0, 15]) {
    const ch = { layout }, dr = { diffBiasExit: stored };
    const fwd = new Function('ch', `return ${fwdExpr};`)(ch);
    const beg = new Function('ch', 'dr', 'fwd', `return ${valueExpr};`)(ch, dr, fwd);
    const pro = new Function('ch', 'dr', `return ${exitSlider[1]};`)(ch, dr);
    if (beg !== pro) bad.push(`${layout} ${stored}: Throttle ${beg}, EXIT ${pro}`);
    const back = new Function('v', 'fwd', `return ${onChange};`)(beg, fwd);
    if (back !== stored) bad.push(`${layout} ${stored}: writes back ${back}`);
  }
  return bad.length === 0 || bad.join('; ');
});

check('on RWD DRIFT the right half is shaded and reads MAX LOCK', () => {
  const t = tagOf('Throttle');
  return (/const capped=ch\.layout==='RWD'&&build==='drift';/.test(PANEL) && /dim=\{capped\?\[0,50\]:null\}/.test(t)
    && /capped&&exitVal>0\?'MAX LOCK'/.test(t)) || 'the RWD DRIFT cap is not drawn or read out';
});

check('a MANUAL diff locks Throttle (a load can bring one in at BEG)', () => {
  const t = tagOf('Throttle');
  return (/locked=\{!!dr\.diffManual\}/.test(t) && /lockedText="SET IN PRO"/.test(t)
    && /\{dr\.diffManual&&<div style=\{noteSt\}>Diff set by hand in Pro\.<\/div>\}/.test(PANEL))
    || 'Throttle no longer locks under a MANUAL diff';
});

// ── the Beginner lock ────────────────────────────────────────────────────────
console.log('\nThe Beginner lock');

check('the tier effect locks Beginner with begLockFe, and runs when a MANUAL mode turns on there', () => {
  const fx = sliceFrom('const hzRatioRef=useRef(', '// sidebar grows with the display');
  const bad = [];
  if (!/const p=uiMode!=='beginner'\?p0:begLockFe\(ch,p0,dr\.buildType\);/.test(fx)) bad.push('it does not write begLockFe');
  if (!/const begManual=uiMode==='beginner'&&Object\.values\(manualOf\(fe\)\)\.some\(Boolean\);/.test(fx)) bad.push('begManual is not manualOf in Beginner');
  if (!/\},\[uiMode,restoreTick,begManual\]\);/.test(fx)) bad.push('begManual is not a dependency');
  return bad.length === 0 || bad.join('; ');
});

check('switching into Beginner writes begLockFe inside its own undo step', () => {
  const sw = sliceFrom('const switchTier=m=>{', 'const tryAccessMode=');
  return (/commit\('switch to BEG',\(\)=>\{setFeRaw\(p=>begLockFe\(ch,p,dr\.buildType\)\);setUiMode\(m\);\}\)/.test(sw)
    && /begLockChanges\(fe\)/.test(sw)) || 'switchTier no longer commits the lock';
});

check('a preset loaded in Beginner gets the same lock', () =>
  /if\(uiMode==='beginner'\)adjustedFe=\{\.\.\.adjustedFe,\.\.\.BEG_LOCK,arbMode:'auto'\};/.test(sliceFrom('const loadPreset=i=>{', '// ── GARAGE actions'))
  || 'loadPreset\'s Beginner branch no longer spreads BEG_LOCK');

// loadPreset spreads BEG_LOCK alone, which is enough only while no preset can be on MANUAL.
check('no preset is on MANUAL', () => {
  const bad = Object.values(M.PRESET_SAVES).filter(p => Object.values({ ...M.DEF_FE, ...p.fe }).includes('man')).map(p => p.name);
  return bad.length === 0 || bad.join();
});

check('begLockChanges names what the lock would change, and nothing on a default tune', () => {
  const bad = [];
  if (M.begLockChanges(M.DEF_FE).length) bad.push(`default: ${M.begLockChanges(M.DEF_FE)}`);
  const got = M.begLockChanges({ ...M.DEF_FE, dampingBias: 5, arbBalMode: 'mech', springShare: 30 }).sort().join();
  if (got !== 'arbBalMode,dampingBias') bad.push(`got ${got}`);
  for (const k of Object.keys(M.BEG_LOCK_LABEL)) if (!(k in M.BEG_LOCK) && !['rideStiffMode', 'dampingMode'].includes(k)) bad.push(`${k} labelled but not locked`);
  return bad.length === 0 || bad.join('; ');
});

// ── zones ────────────────────────────────────────────────────────────────────
console.log('\nZones');

check('the panel keeps its zone ids and adds zone-throttle', () => {
  const want = ['layout-build', 'weight', 'build-type', 'ride-stiffness', 'balance', 'character', 'throttle'];
  const got = [...PANEL.matchAll(/id="zone-([\w-]+)"/g)].map(m => m[1]);
  return JSON.stringify(got) === JSON.stringify(want) || `zones ${got}`;
});

console.log(`\n${pass + fail} checks: ${pass} passed, ${fail} failed`);
if (fail) {
  console.log('\nFailures:');
  for (const [n, r] of failures) console.log(`  ✗ ${n}\n      ${r}`);
  process.exit(1);
}
