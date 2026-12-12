// SUSP.OS — slider direction tests
// Run with: node tests/tests-direction.js
// No dependencies required.
//
// THIS FILE READS index.html. docs/SLIDERS.md's direction rule: on a balance slider left is
// understeer and right oversteer; on a stiffness slider left is softer and right stiffer. Where
// the stored value runs the other way, the slider is shown negated or drawn mirrored (`flip`),
// and only the drawing turns round. A flip is one sign or one prop in the render, easy to lose in
// an edit that looks unrelated, so every slider's direction is pinned here by what the render
// passes: its end labels, the value expression it draws, and whether it is mirrored.
//
// What it guards:
//   1. Coverage: every FeelSlider and every Field with a slider in index.html is classified in
//      SLIDERS below, exactly once, so a new slider has to be placed under the rule (or written
//      down as an exception, as SLIDERS.md's rule says).
//   2. Each slider's ends, drawn value and flip, as pinned in SLIDERS.
//   3. The ALIGNMENT intent rows: Camber F, Turn-in and Rear stability mirrored, Camber R and
//      Steering feel not, with their end words.
//   4. The mirroring itself: Field swaps its printed ends under flip, and SliderTrack draws the
//      range input at min + max − value.
//   5. The AUTO Offset number on the ARB card's header uses the slider's (negated) sign.
//
// If an anchor below stops matching, index.html has been reorganised — fix the anchor rather
// than deleting the test. Changing a slider's direction on purpose means changing its row here
// and SLIDERS.md's rule in the same commit.

const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').replace(/\r\n/g, '\n');

let pass = 0, fail = 0;
const t = (name, fn) => {
  try { const r = fn(); if (r === true || r === undefined) { pass++; console.log(`  ✓ ${name}`); } else { fail++; console.log(`  ✗ ${name}\n      ${r}`); } }
  catch (e) { fail++; console.log(`  ✗ ${name}\n      ${e.message}`); }
};

// The text with // and /* */ comments taken out, string-aware: a comment beside a prop ("do NOT
// also flip the sign…") must not read as the prop.
const stripComments = text => {
  let out = '', q = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { out += c; if (c === '\\') { out += text[++i]; continue; } if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; out += c; continue; }
    if (c === '/' && text[i + 1] === '/') { const n = text.indexOf('\n', i); i = n < 0 ? text.length : n - 1; continue; }
    if (c === '/' && text[i + 1] === '*') { i = text.indexOf('*/', i) + 1; continue; }
    out += c;
  }
  return out;
};

// Every <FeelSlider …/> and <Field …/> element in the source, brace- and string-aware, with its
// start offset. A Field with a bare `noSlider` prop draws only its box and is left out.
const tags = (() => {
  const out = [], re = /<(FeelSlider|Field)\b/g;
  let m;
  while ((m = re.exec(src))) {
    let i = m.index + 1, d = 0, q = null;
    for (; i < src.length; i++) {
      const c = src[i];
      if (q) { if (c === '\\') { i++; continue; } if (c === q) q = null; continue; }
      if (c === '"' || c === "'" || c === '`') { q = c; continue; }
      // Comments sit between props and inside expressions; an apostrophe in one isn't a string.
      if (c === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); continue; }
      if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i) + 1; continue; }
      if (c === '{') d++; else if (c === '}') d--; else if (d === 0 && c === '/' && src[i + 1] === '>') break;
    }
    const text = stripComments(src.slice(m.index, i + 2));
    if (/\snoSlider[\s/]/.test(text)) continue;
    out.push({ kind: m[1], at: m.index, text, line: src.slice(0, m.index).split('\n').length });
  }
  return out;
})();

// A prop's value as written: `name="…"` gives the string, `name={…}` the expression inside the
// braces (brace-matched), a bare `name` gives true, absent gives null.
const prop = (text, name) => {
  const re = new RegExp(`\\s${name}(=|(?=[\\s/>]))`, 'g');
  const m = re.exec(text);
  if (!m) return null;
  let i = m.index + m[0].length;
  if (m[1] !== '=') return true;
  if (text[i] === '"') return text.slice(i + 1, text.indexOf('"', i + 1));
  if (text[i] !== '{') return undefined;
  let d = 0, j = i;
  for (; j < text.length; j++) { if (text[j] === '{') d++; else if (text[j] === '}' && --d === 0) break; }
  return text.slice(i + 1, j);
};

// rule: which half of the direction rule the slider answers to, or why it is outside it.
//   balance    left = understeer, right = oversteer
//   stiffness  left = softer, right = stiffer
//   both       a balance and a stiffness slider at once; the two agree
//   exception  written down in SLIDERS.md's rule (MANUAL diff locks and Centre Split: the game's
//              own 0 → 100)
//   outside    not a tuning direction: a measured value, or a control that changes how, not what
// anchor: a string only that slider's element contains (count: how many elements share it).
// left / right: the end labels as passed (Field prints min / max, swapped under flip).
// value: the value expression the slider draws, which carries a negation.
// flip: whether it is drawn mirrored.
const SLIDERS = [
  // BEG
  { name: 'Stiffness (BEG)', anchor: 'label="Stiffness"', rule: 'stiffness', left: 'SOFT', right: 'STIFF', flip: false },
  { name: 'Balance (BEG)', anchor: 'label="Balance"', rule: 'balance', left: 'UNDERSTEER', right: 'OVERSTEER', flip: false },
  { name: 'Damping (BEG)', anchor: 'label="Damping"', rule: 'stiffness', left: 'SOFT', right: 'FIRM', value: 'dampVal', flip: false },
  // Throttle's exitVal is EXIT's own drawn value (negated on FWD), worked out above the slider.
  { name: 'Throttle (BEG)', anchor: 'label="Throttle"', rule: 'balance', left: 'GRIP', right: 'LOOSE', value: 'exitVal', flip: false },
  { name: 'Front Weight Bias', anchor: "value={ch.frontBias} onChange={pCh('frontBias')}", count: 2, rule: 'outside', flip: false, min: '30', max: '70' },
  { name: 'Front Bias (MEASURE)', anchor: 'label="Front Bias"', rule: 'outside', flip: false, min: '30', max: '70' },
  // BALANCE (PRO)
  { name: 'Mech Balance Target (NATURAL)', anchor: 'value={fe.arbBalTarget??0}', rule: 'balance', value: 'fe.arbBalTarget??0', flip: false },
  { name: 'Mech Balance Target (MANUAL)', anchor: 'value={fe.arbBalAbs??MECH_BALANCE_TARGET}', rule: 'balance', value: 'fe.arbBalAbs??MECH_BALANCE_TARGET', flip: false, min: 'BAL_TARGET_MIN', max: 'BAL_TARGET_MAX' },
  { name: 'Balance Offset', anchor: 'value={fe.arbBalDelta??0}', rule: 'balance', value: 'fe.arbBalDelta??0', flip: false, min: '-0.20', max: '0.20' },
  { name: 'EXIT Load (PHASE)', anchor: 'label="EXIT Load"', rule: 'outside', flip: false },
  // ANTI-ROLL BARS
  { name: 'AUTO Offset', anchor: 'label="AUTO Offset"', rule: 'stiffness', value: '-(fe.arbAutoOffset??0)||0', flip: false, min: '-AUTO_OFFSET_MAX', max: '-AUTO_OFFSET_MIN' },
  { name: 'ARB Stiffness (BASIC)', anchor: 'label="ARB Stiffness"', rule: 'stiffness', flip: false, min: '0', max: '100' },
  { name: 'ARB Share', anchor: 'value={fe.arbShareMan??15}', rule: 'stiffness', flip: false, min: '0', max: '80' },
  { name: 'One-Wheel Coupling', anchor: 'label="One-Wheel Coupling"', rule: 'stiffness', flip: false, min: '0', max: '50' },
  { name: 'Spring Share (CO-SOLVE)', anchor: 'leftLabel="ARB ONLY"', rule: 'outside', left: 'ARB ONLY', right: 'SPRING ONLY', flip: false },
  { name: 'ARB Bias', anchor: 'label="ARB Bias"', rule: 'balance', left: 'UNDERSTEER', right: 'OVERSTEER', value: 'fe.arbBias', flip: false },
  // RIDE
  { name: 'Bottom-Out g', anchor: 'value={shownBottomG}', rule: 'stiffness', flip: false },
  { name: 'Ride Stiffness Hz (INT/PRO)', anchor: 'value={primaryHz}', rule: 'stiffness', flip: false },
  { name: 'Target Speed', anchor: 'label="Target Speed"', rule: 'both', left: 'OFF', right: 'CITY', value: '240-fe.targetSpeed', flip: false },
  { name: 'Rear/Front Multiplier', anchor: 'value={fe.rearHzMult??1.20}', rule: 'both', left: '×0.50', right: '×3.00', flip: false },
  { name: 'Independent Hz', anchor: 'value={fe.rearHzMan??secHz}', rule: 'stiffness', flip: false },
  // DAMPERS
  { name: 'Settle Target', anchor: 'label="Settle Target"', rule: 'stiffness', left: '4.00s', right: '0.10s', value: 'fe.settleTarget??0.80', flip: true },
  { name: 'Rebound ζ', anchor: 'value={fe.reboundZeta??70}', rule: 'stiffness', left: '1%', right: '200%', flip: false },
  { name: 'Damping Bias', anchor: 'value={-(fe.dampingBias??0)}', rule: 'balance', left: 'FRONT', right: 'REAR', value: '-(fe.dampingBias??0)', flip: false },
  { name: 'Drop (LANDING)', anchor: 'label="Drop"', rule: 'stiffness', flip: false },
  { name: 'Bump Ratio', anchor: 'value={fe.bumpRatio??56}', rule: 'stiffness', left: '1%', right: '100%', flip: false },
  { name: 'Bump ζ', anchor: 'label="Bump ζ"', rule: 'stiffness', left: '1%', right: '115%', flip: false },
  { name: 'Bump Bias', anchor: 'value={-(fe.bumpDampingBias??0)}', rule: 'balance', left: 'FRONT', right: 'REAR', value: '-(fe.bumpDampingBias??0)', flip: false },
  // BRAKES
  { name: 'Brake Bias', anchor: 'label="Brake Bias"', rule: 'balance', left: 'STABLE', right: 'LOOSE', value: 'dr.brakeBiasShift??0', flip: false },
  { name: 'Entry vs MID', anchor: 'label="Entry vs MID"', rule: 'balance', value: 'dr.brakeEntryTarget??0', flip: false, min: '-5', max: '5' },
  { name: 'Decel (GRIP)', anchor: 'label="Decel"', rule: 'balance', value: 'dr.brakeDecel??DEF_DR.brakeDecel', flip: true, min: '0.3', max: '1.5' },
  // DIFFERENTIAL
  { name: 'EXIT — FRONT AXLE (AWD)', anchor: 'value={-(dr.diffFrontExitBias??0)}', rule: 'balance', left: 'PUSH', right: 'LOOSE', value: '-(dr.diffFrontExitBias??0)', flip: false },
  { name: 'EXIT', anchor: "dnaDot('diffExit')", rule: 'balance', left: 'GRIP', right: 'LOOSE', value: "ch.layout==='FWD'?-(dr.diffBiasExit??0):(dr.diffBiasExit??0)", flip: false },
  { name: 'ENTRY', anchor: "dnaDot('diffEntry')", rule: 'balance', left: 'STABLE', right: 'LOOSE', value: '-(dr.diffBiasEntry??0)', flip: false },
  { name: 'Exit vs MID', anchor: 'label="Exit vs MID"', rule: 'balance', left: 'PUSH', right: 'LOOSE', value: 'dr.diffExitTarget??0', flip: false },
  { name: 'Power Split', anchor: 'label="Power Split"', rule: 'balance', left: 'FRONT', right: 'REAR', value: 'autoCenterOf(ch,dr)-50', flip: false },
  { name: 'Front Accel (MANUAL)', anchor: 'label="Front Accel"', rule: 'exception', flip: false, min: '0', max: '100' },
  { name: 'Front Decel (MANUAL)', anchor: 'label="Front Decel"', rule: 'exception', flip: false, min: '0', max: '100' },
  { name: 'Rear Accel (MANUAL)', anchor: 'label="Rear Accel"', rule: 'exception', flip: false, min: '0', max: '100' },
  { name: 'Rear Decel (MANUAL)', anchor: 'label="Rear Decel"', rule: 'exception', flip: false, min: '0', max: '100' },
  { name: 'Centre Split (MANUAL)', anchor: 'label="Centre Split"', rule: 'exception', flip: false, min: '0', max: '100' },
  { name: 'Accel Lock (MANUAL)', anchor: 'label="Accel Lock"', rule: 'exception', flip: false, min: '0', max: '100' },
  { name: 'Decel Lock (MANUAL)', anchor: 'label="Decel Lock"', rule: 'exception', flip: false, min: '0', max: '100' },
  // The two that draw several sliders from one element, checked against their tables below.
  // Moves both axles' camber alike, so it has no balance direction; drawn negated so MORE is right.
  { name: 'Camber Target', anchor: 'label="Camber Target"', rule: 'outside', left: 'LESS', right: 'MORE', value: '-(t)', flip: false, min: '0', max: '3.5' },
  // TERRAIN's Rest Camber, in the Camber Target's place: the same, both axles alike.
  { name: 'Rest Camber (TERRAIN)', anchor: 'label="Rest Camber"', rule: 'outside', left: 'LESS', right: 'MORE', value: '-(rt)', flip: false, min: '-0.5', max: '3' },
  { name: 'ALIGNMENT intent rows', anchor: 'value={flip?-ofs:ofs}', rule: 'table', value: 'flip?-ofs:ofs' },
  { name: 'DNA axes', anchor: 'value={dnaDraft.axes[k]}', rule: 'table', value: 'dnaDraft.axes[k]', flip: false },
];

console.log('\n── coverage ──');
t('every slider element is classified exactly once', () => {
  const owner = new Map();
  const problems = [];
  for (const s of SLIDERS) {
    const hits = tags.filter(g => g.text.includes(s.anchor));
    if (hits.length !== (s.count ?? 1)) problems.push(`${s.name}: anchor matches ${hits.length} elements, expected ${s.count ?? 1}`);
    for (const h of hits) {
      if (owner.has(h.at)) problems.push(`line ${h.line}: claimed by ${owner.get(h.at)} and ${s.name}`);
      owner.set(h.at, s.name);
    }
  }
  for (const g of tags) if (!owner.has(g.at))
    problems.push(`line ${g.line}: <${g.kind} ${(prop(g.text, 'label') ?? '').slice(0, 40)}> is not in SLIDERS — place it under the direction rule`);
  return problems.length === 0 || problems.join('; ');
});
t('every rule is one SLIDERS.md names', () => {
  const bad = SLIDERS.filter(s => !['balance', 'stiffness', 'both', 'exception', 'outside', 'table'].includes(s.rule));
  return bad.length === 0 || bad.map(s => s.name).join(', ');
});

console.log('\n── each slider\'s ends, value and flip ──');
for (const s of SLIDERS) {
  t(s.name, () => {
    const problems = [];
    for (const g of tags.filter(x => x.text.includes(s.anchor))) {
      const flip = prop(g.text, 'flip');
      if (s.flip != null && !!flip !== s.flip) problems.push(`flip is ${!!flip}, pinned ${s.flip}`);
      for (const k of ['left', 'right']) {
        if (s[k] == null) continue;
        const got = prop(g.text, `${k}Label`);
        if (got !== s[k]) problems.push(`${k}Label is ${JSON.stringify(got)}, pinned "${s[k]}"`);
      }
      if (s.value != null && prop(g.text, 'value') !== s.value) problems.push(`value is {${prop(g.text, 'value')}}, pinned {${s.value}}`);
      for (const k of ['min', 'max'])
        if (s[k] != null && prop(g.text, k) !== s[k]) problems.push(`${k} is {${prop(g.text, k)}}, pinned {${s[k]}}`);
    }
    return problems.length === 0 || problems.join('; ');
  });
}

console.log('\n── ALIGNMENT intent rows ──');
const alignRows = (() => {
  const i = src.indexOf('const ALIGN_INTENT_ROWS=[');
  const j = src.indexOf('\n];', i);
  if (i < 0 || j < 0) throw new Error('cannot find ALIGN_INTENT_ROWS in index.html');
  return new Function(`return ${src.slice(src.indexOf('[', i), j + 2)};`)();
})();
const ALIGN = {
  // More front camber is more front grip: MORE is the oversteer end, on the right.
  camberF: { left: 'LESS', right: 'MORE', flip: true },
  // More rear camber is more rear grip: MORE is the understeer end, on the left.
  camberR: { left: 'MORE', right: 'LESS', flip: false },
  // + = toe-in; toe-out (the looser end) is on the right.
  toeF: { left: 'STABLE', right: 'SHARP', flip: true },
  toeR: { left: 'PLANTED', right: 'FREE', flip: true },
  // More caster: heavier steering, the firmer end on the right.
  caster: { left: 'LIGHT', right: 'WEIGHTED', flip: false },
};
t('every intent row is pinned', () => {
  const keys = alignRows.map(r => r.k).sort().join(), want = Object.keys(ALIGN).sort().join();
  return keys === want || `rows ${keys}, pinned ${want}`;
});
for (const r of alignRows) {
  t(`${r.label} (${r.k})`, () => {
    const p = ALIGN[r.k];
    if (!p) return 'not pinned';
    const got = { left: r.left, right: r.right, flip: !!r.flip };
    return JSON.stringify(got) === JSON.stringify(p) || `${JSON.stringify(got)}, pinned ${JSON.stringify(p)}`;
  });
}

console.log('\n── DNA axes ──');
t('every DNA axis runs min → max, + toward the stiffer or oversteer end', () => {
  // The DNA editor's sliders draw each axis min to max, unflipped; each axis's sign is the
  // slider it compiles onto (DNA_AXES' comments: dampBias + = REAR, diffExit / diffEntry + = LOOSE,
  // balanceOffset + = OS). Pinned as written so a re-signed axis shows up here.
  const i = src.indexOf('const DNA_AXES={'), j = src.indexOf('\n};', i);
  const body = src.slice(i, j);
  const want = ['platformHz', 'pitchRatio', 'arbShare', 'balanceOffset', 'reboundZeta', 'bumpRatio', 'dampBias', 'diffExit', 'diffEntry'];
  const got = [...body.matchAll(/^\s+(\w+):\s*\{/gm)].map(m => m[1]);
  if (got.join() !== want.join()) return `axes ${got.join()}, pinned ${want.join()}`;
  const signs = { dampBias: /\+ = REAR/, diffExit: /\+ = LOOSE/, diffEntry: /\+ = LOOSE/, balanceOffset: /\+ = OS/ };
  const bad = Object.entries(signs).filter(([k, re]) => !re.test(body.split('\n').find(l => l.trim().startsWith(`${k}:`)) ?? ''));
  return bad.length === 0 || `sign comment changed on ${bad.map(([k]) => k).join(', ')}`;
});

console.log('\n── the mirroring ──');
t('Field prints its ends swapped under flip', () =>
  /leftLabel=\{fieldEnd\(flip\?max:min,step,unit\)\} rightLabel=\{fieldEnd\(flip\?min:max,step,unit\)\}/.test(src)
  || 'Field no longer swaps fieldEnd(min) / fieldEnd(max) under flip');
t('SliderTrack draws the range input at min + max − value under flip (1 − t on a scaled track), and maps both back', () => {
  const i = src.indexOf('const SliderTrack=('), j = src.indexOf('\n};', i);
  const body = src.slice(i, j);
  const ok = /const mir=v=>flip\?parseFloat\(\(min\+max-v\)\.toFixed\(6\)\):v;/.test(body)
    && body.includes('value={scaled?t:mir(value)}')
    && body.includes('onChange(scaled?scale.fromT(flip?1-v:v):mir(v))')
    && /const toT=flip\?v=>1-toT0\(v\):toT0;/.test(body);
  return ok || 'SliderTrack flip mapping changed';
});
t('SliderTrack finds the active region on the stored value, not the drawn one', () => {
  const i = src.indexOf('const SliderTrack=('), j = src.indexOf('\n};', i);
  return src.slice(i, j).includes('let act=zs.findIndex(z=>value<z.hi);') || 'active-region rule changed';
});
t('FeelSlider and Field wheel-step the way the thumb moves under flip', () => {
  const n = (src.match(/\(e\.deltaY<0\?1:-1\)\*\(flip\?-1:1\)/g) || []).length;
  return n === 2 || `found ${n} flipped wheel steps, expected 2 (Field, FeelSlider)`;
});

console.log('\n── AUTO Offset on the ARB card ──');
t('the card header prints the offset in the slider\'s sign', () =>
  src.includes('const autoOfs=-Math.round(physics.arbAutoOffset??0)||0,') || 'arbView autoOfs is no longer negated');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
