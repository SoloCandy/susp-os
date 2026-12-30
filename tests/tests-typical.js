#!/usr/bin/env node
// SUSP.OS — typical bands per build (BUILD_TYPICAL)
//
// Each input slider can draw a thin TYPICAL bracket for the build picked: where that build usually
// sits. The numbers live in one table, BUILD_TYPICAL[slider][build] = [lo, hi]; App's typicalBand
// hands a band to SliderTrack's `typical` prop. This suite reads index.html and checks:
//   - every slider in the app has a band (or a typicalMarks zone), and every row one for every build;
//   - every row names its source;
//   - every band is two numbers with lo < hi, inside the range of every slider that draws it;
//   - every row is drawn somewhere, and nothing draws a row that isn't there;
//   - ARB Bias's band is off under NEUTRAL, and no band is hidden by game;
//   - a slider drawn negated from its stored field passes { neg: true } unless its band is
//     already in drawn units (DRAWN), so a band can't land on the wrong side of the centre;
//   - guidance only: nothing in the solve, the codec or sanitizeTune reads the table;
//   - docs/SLIDERS.md's table gives the same bands, and every estimate (source E, or a
//     low-confidence D) is listed in docs/KNOWN_ISSUES.md.
//
// No dependencies. Run it by hand:  node tests/tests-typical.js

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(f, 'utf8').replace(/\r\n?/g, '\n');
const html = read(path.join(ROOT, 'index.html'));
const srcStart = html.indexOf('>', html.indexOf('<script id="app-source"')) + 1;
const SRC = html.slice(srcStart, html.indexOf('</script>', srcStart));
const KNOWN = read(path.join(ROOT, 'docs', 'KNOWN_ISSUES.md'));
const SLIDERS = read(path.join(ROOT, 'docs', 'SLIDERS.md'));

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
const T = new Function(
  sliceFrom('const BUILD_TYPICAL={', '// ── DNA converter') +
  'return {BUILD_TYPICAL,typicalOf};')();
const BUILD_LABEL = new Function(`${constLine('BUILD_LABEL')};return BUILD_LABEL;`)();
const BUILDS = Object.keys(BUILD_LABEL);
const LAYOUTS = ['FWD', 'RWD', 'AWD'];
// The constants slider ranges are written with.
const CONSTS = ['PHASE_EXIT_G_MIN', 'HZ_MIN', 'AUTO_OFFSET_MIN', 'LANDING_PCT_MIN', 'DIFF_EXIT_TARGET_MIN']
  .map(constLine).join(';');
const evalExpr = expr => new Function(`${CONSTS};return (${expr});`)();

// The unit maps a call may pass ({ map: name }): Beginner's Damping runs over rebound ζ.
// Settle Target's runs over it too, at the car's Hz: checked at each build's own Hz band, below.
const MAPS = { begDampV: new Function(`${constLine('BEG_DAMP_MID')};${constLine('begDampV')};return begDampV;`)() };
// Rows whose bands are in the slider's drawn units, where the slider shows its stored field
// negated: Damping Bias and Bump Bias (+ = REAR), the diff ENTRY and FRONT AXLE Exit, and EXIT
// (negated on FWD only). Any other negated slider must pass { neg: true }.
const DRAWN = ['dampBias', 'diffEntry', 'diffFrontExit', 'diffExit'];
// Rows drawn from a point that moves with the car (REC), checked on their own below.
const MOVING = ['centerSplit'];
// The ALIGNMENT offsets are drawn by one call, typicalBand(alignOfsKey(k),…), over ALIGN_INTENT_ROWS.
const ALIGN = new Function(`${constLine('ALIGN_OFS_RANGE')};${constLine('alignKeyCap')};${constLine('alignOfsKey')};` +
  `${sliceFrom('const ALIGN_INTENT_ROWS=', 'const alignGame=')};` +
  'return ALIGN_INTENT_ROWS.map(r=>({key:alignOfsKey(r.k),flip:!!r.flip,range:ALIGN_OFS_RANGE[r.k]}));')();

// Every typicalBand('key', …) call: its key, options, and the slider tag it sits in.
const CALLS = [...SRC.matchAll(/typicalBand\('(\w+)'(,\s*\{[^}]*\})?\)/g)].map(m => {
  const at = m.index;
  const tagAt = Math.max(SRC.lastIndexOf('<FeelSlider', at), SRC.lastIndexOf('<Field', at));
  const tagEnd = SRC.indexOf('/>', at);
  return { key: m[1], opts: m[2] || '', at, tag: SRC.slice(tagAt, tagEnd) };
}).filter(c => !/const typicalBand=/.test(SRC.slice(c.at - 40, c.at)));

const bandsOf = row => BUILDS.flatMap(b => {
  const v = row[b];
  if (v == null) return [];
  if (Array.isArray(v)) return [[b, v]];
  return LAYOUTS.filter(l => v[l] != null).map(l => [`${b}.${l}`, v[l]]);
});

console.log('\n── BUILD_TYPICAL ──');

check('every row has a band for every build (and layout), and names its source', () => {
  const bad = [];
  for (const [k, row] of Object.entries(T.BUILD_TYPICAL)) {
    if (typeof row.src !== 'string' || !row.src.trim()) bad.push(`${k}: no src`);
    for (const b of BUILDS) if (row[b] == null) bad.push(`${k}.${b} has no band`);
    for (const f of Object.keys(row)) if (f !== 'src' && !BUILDS.includes(f)) bad.push(`${k}.${f}: not a build`);
    for (const b of BUILDS) {
      const v = row[b];
      if (v != null && !Array.isArray(v)) {
        for (const l of Object.keys(v)) if (!LAYOUTS.includes(l)) bad.push(`${k}.${b}.${l}: not a layout`);
        for (const l of LAYOUTS) if (v[l] == null) bad.push(`${k}.${b}.${l} has no band`);
      }
    }
  }
  return bad.length === 0 || bad.join('; ');
});

check('every band is two finite numbers with lo < hi', () => {
  const bad = [];
  for (const [k, row] of Object.entries(T.BUILD_TYPICAL))
    for (const [b, r] of bandsOf(row))
      if (r.length !== 2 || !r.every(Number.isFinite) || !(r[0] < r[1])) bad.push(`${k}.${b} = ${JSON.stringify(r)}`);
  return bad.length === 0 || bad.join('; ');
});

check('typicalOf: build, layout and the STREET default', () => {
  const o = T.typicalOf;
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const bad = [];
  if (!eq(o('hz', undefined), T.BUILD_TYPICAL.hz.street)) bad.push('no build should read STREET');
  if (o('nope', 'street') !== null) bad.push('an unknown row should read null');
  for (const [k, row] of Object.entries(T.BUILD_TYPICAL)) for (const b of BUILDS) {
    const v = row[b];
    if (v != null && !Array.isArray(v)) for (const l of LAYOUTS)
      if (!eq(o(k, b, l), v[l] ?? null)) bad.push(`${k}.${b}.${l}`);
  }
  return bad.length === 0 || bad.join('; ');
});

console.log('\n── where the bands are drawn ──');

check('every row is drawn somewhere, and every call names a row', () => {
  const used = new Set(CALLS.map(c => c.key));
  if (/typical=\{typicalBand\(alignOfsKey\(k\),/.test(SRC)) ALIGN.forEach(a => used.add(a.key));
  const bad = [...used].filter(k => !(k in T.BUILD_TYPICAL)).map(k => `typicalBand('${k}') has no row`);
  for (const k of Object.keys(T.BUILD_TYPICAL)) if (!used.has(k)) bad.push(`${k} is never drawn`);
  return bad.length === 0 || bad.join('; ');
});

check('every band sits inside the range of each slider that draws it', () => {
  const bad = [];
  for (const c of CALLS) {
    if (MOVING.includes(c.key) || /map:(hzManOf|settleBandOf|hzToBottomG)/.test(c.opts)) continue;
    const mn = /\bmin=\{([^}]+)\}/.exec(c.tag), mx = /\bmax=\{([^}]+)\}/.exec(c.tag);
    if (!mn || !mx) { bad.push(`${c.key}: cannot read min/max at its slider`); continue; }
    const lo = evalExpr(mn[1]), hi = evalExpr(mx[1]);
    const neg = /neg:\s*true/.test(c.opts);
    const mapName = /map:\s*(\w+)/.exec(c.opts);
    const at = +(/at:\s*([\d.]+)/.exec(c.opts) || [0, 0])[1];
    const f = mapName ? MAPS[mapName[1]] : (v => v + at);
    if (!f) { bad.push(`${c.key}: unknown map ${mapName[1]}`); continue; }
    for (const [b, r] of bandsOf(T.BUILD_TYPICAL[c.key])) {
      const [a, z] = (neg ? [-r[1], -r[0]] : r).map(f);
      if (a < lo - 1e-9 || z > hi + 1e-9) bad.push(`${c.key}.${b} ${a}..${z} outside ${lo}..${hi}`);
    }
  }
  return bad.length === 0 || bad.join('; ');
});

check('a slider drawn negated passes { neg: true } unless its band is in drawn units', () => {
  const bad = [];
  for (const c of CALLS) {
    const negated = /\bvalue=\{(?:[^{}]*\?)?-\(/.test(c.tag) || /\bvalue=\{240-/.test(c.tag);
    const neg = /neg:\s*true/.test(c.opts);
    if (DRAWN.includes(c.key)) { if (neg) bad.push(`${c.key} is in drawn units but passes neg`); continue; }
    if (negated !== neg) bad.push(`${c.key}: slider ${negated ? 'is' : 'is not'} negated, call ${neg ? 'passes' : 'does not pass'} neg`);
  }
  return bad.length === 0 || bad.join('; ');
});

check('ARB Bias draws its band under WEIGHT and CHASSIS, not NEUTRAL', () => {
  const c = CALLS.filter(c => c.key === 'arbBias' && /label="ARB Bias"/.test(c.tag));
  if (c.length !== 1) return `expected one ARB Bias call, found ${c.length}`;
  return /typical=\{isNeutral\?null:typicalBand\('arbBias'\)\}/.test(c[0].tag) || 'ARB Bias no longer gates its band on isNeutral';
});

// Every <Field> / <FeelSlider> that draws a track, whole: to its own />, past any nested tag.
const SLIDERS_IN_APP = [...SRC.matchAll(/<(?:FeelSlider|Field)\b/g)].map(m => {
  let depth = 0, i = m.index;
  for (; i < SRC.length; i++) {
    if (SRC[i] === '{') depth++; else if (SRC[i] === '}') depth--;
    else if (depth === 0 && SRC.startsWith('/>', i)) break;
  }
  return SRC.slice(m.index, i);
}).filter(t => !/^<\w+\s(?:key=\{[^}]*\}*`?\}\s*)?[^{]*\bnoSlider\b/.test(t) && /\bmin=\{/.test(t));

check('every slider in the app draws a typical band', () => {
  if (SLIDERS_IN_APP.length < 40) return `found only ${SLIDERS_IN_APP.length} sliders`;
  const bad = SLIDERS_IN_APP.filter(t => !/\btypical=\{/.test(t) && !/\.\.\.typicalMarks\(/.test(t));
  return bad.length === 0 || bad.map(t => t.slice(0, 90).replace(/\s+/g, ' ')).join(' | ');
});

check('no band is hidden by game: typicalBand reads only the build and layout', () => {
  const body = sliceFrom('const typicalBand=', '\n  };');
  return !/physMode|gameMode|isPhysical/.test(body) || 'typicalBand gates on the game again';
});

check('the ALIGNMENT offsets: each band inside its slider, turned round where the row is flipped', () => {
  const bad = [];
  if (!/typical=\{typicalBand\(alignOfsKey\(k\),\{neg:!!flip,at:flip\?-sug:sug\}\)\}/.test(SRC)) bad.push('the offset sliders no longer turn the band and the suggestion round with flip');
  for (const a of ALIGN) for (const [b, r] of bandsOf(T.BUILD_TYPICAL[a.key]))
    if (r[0] < -a.range || r[1] > a.range || !(r[0] <= 0 && r[1] >= 0)) bad.push(`${a.key}.${b} ${r}: outside ±${a.range}, or clear of AUTO`);
  return bad.length === 0 || bad.join('; ');
});

check('the centre split band sits on REC, on POWER SPLIT and on MANUAL Centre Split', () => {
  const at = CALLS.filter(c => c.key === 'centerSplit').map(c => (/at:([^}]+)\}/.exec(c.opts) || [])[1]).sort();
  const bad = bandsOf(T.BUILD_TYPICAL.centerSplit).filter(([, r]) => !(r[0] < 0 && r[1] > 0)).map(([b]) => b);
  if (bad.length) return `REC outside its own band: ${bad.join(', ')}`;
  return at.join() === 'recommendedCenter,recommendedCenter-50' || `drawn at ${at.join(' and ') || 'nothing'}`;
});

check('Settle Target draws the Rebound ζ band: each edge back-solves to that ζ', () => {
  if (!CALLS.some(c => /label="Settle Target"/.test(c.tag) && c.key === 'reboundZeta' && /map:settleBandOf/.test(c.opts)))
    return 'Settle Target no longer draws reboundZeta through settleBandOf';
  const m = /const settleBandOf=([^;]+);/.exec(SRC);
  if (!m) return 'settleBandOf is gone';
  const mk = new Function('physics', `${sliceFrom('const dampRate=', '\n// Inverse of dampRate')};` +
    `${sliceFrom('const settleRefHz=', '// Equal damping FORCE')};return ${m[1]};`);
  const back = /2\.302\/\(settleTarget\*refHz\*2\*Math\.PI\)\*100/;
  if (!back.test(SRC)) return 'SETTLE TIME\'s back-solve changed: check settleBandOf still inverts it';
  const bad = [];
  for (const b of BUILDS) for (const hz of T.BUILD_TYPICAL.hz[b]) for (const rideRef of ['front', 'rear', 'shared']) {
    const p = { rideRef, frontHz: hz, rearHz: hz * 1.1 };
    const ref = rideRef === 'front' ? hz : rideRef === 'rear' ? hz * 1.1 : hz * 1.05;
    for (const z of T.BUILD_TYPICAL.reboundZeta[b]) {
      const s = mk(p)(z), got = 2.302 / (s * ref * 2 * Math.PI) * 100;
      if (Math.abs(got - z) > 0.01 || s < 0.10 || s > 4) bad.push(`${b} ${rideRef} ${hz} Hz: ${z}% → ${s.toFixed(2)} s → ${got.toFixed(1)}%`);
    }
  }
  return bad.length === 0 || bad.join('; ');
});

check('Bottom-Out draws the Hz band as g at the ride height, on ends the same for every car', () => {
  const c = CALLS.filter(c => /map:hzToBottomG/.test(c.opts));
  if (c.length !== 1 || c[0].key !== 'hz' || !/Avg Bottom-Out/.test(c[0].tag)) return 'Bottom-Out no longer draws hz through hzToBottomG';
  if (!/const hzToBottomG=hz=>bottomGOf\(hz,rhPrimary_mm\/1000\)/.test(SRC)) return 'hzToBottomG no longer reads the ride height';
  if (!/min=\{BOTTOM_G_MIN\} max=\{BOTTOM_G_MAX\}/.test(c[0].tag)) return 'the slider no longer runs BOTTOM_G_MIN to BOTTOM_G_MAX';
  const m = /const BOTTOM_G_MIN=([\d.]+),BOTTOM_G_MAX=([\d.]+);/.exec(SRC);
  const g = (hz, rh) => 1 + rh * (2 * Math.PI * hz) ** 2 / 9.81, bad = [];
  for (const [b, r] of bandsOf(T.BUILD_TYPICAL.hz)) for (const rh of [0.08, 0.10, 0.13, 0.15])
    if (g(r[0], rh) < +m[1] || g(r[1], rh) > +m[2]) bad.push(`${b} at ${rh * 100} cm: ${g(r[0], rh).toFixed(2)}..${g(r[1], rh).toFixed(2)} g`);
  return bad.length === 0 || `outside the slider: ${bad.join('; ')}`;
});

check('Bottom-Out keeps a value past its ends: only what the Hz range gives bounds it', () => {
  const tag = CALLS.find(c => /map:hzToBottomG/.test(c.opts)).tag, bad = [];
  if (!/const holdBottomG=g=>Math\.max\(bottomGLo,Math\.min\(bottomGHi,g\)\);/.test(SRC)
    || !/bottomGLo=hzToBottomG\(HZ_MIN\), bottomGHi=hzToBottomG\(HZ_MAX\)/.test(SRC)) bad.push('holdBottomG is not HZ_MIN..HZ_MAX at the ride height');
  if (!/const g=holdBottomG\(v\);setFe/.test(tag)) bad.push('a slider move can ask for springs under HZ_MIN');
  if (!/min:bottomGLo,max:bottomGHi/.test(SRC.slice(SRC.indexOf(tag), SRC.indexOf(tag) + tag.length + 900))) bad.push('the box is held to the slider\'s ends');
  return bad.length === 0 || bad.join('; ');
});

check('the 1-click bump note: both bump sliders show it, from the Bump ζ band, never in BeamNG', () => {
  const body = sliceFrom('const bumpFloorNote=', '\n  };'), bad = [];
  if ((SRC.match(/hintTerm="bump-(?:ratio|zeta)"\/>\{bumpFloorNote\(\)\}/g) || []).length !== 2) bad.push('not under both bump sliders');
  if (!/physMode\?null:typicalOf\('bumpZeta'/.test(body)) bad.push('no longer gated to Forza, or reads another row');
  if (!/Math\.min\(fl\.zF,fl\.zR\)/.test(body) || !/z>r\[1\]/.test(body)) bad.push('no longer compares the softer axle with the band\'s top');
  return bad.length === 0 || bad.join('; ');
});

check('INDEPENDENT Hz takes the ratio band at the axle that is set', () => {
  const m = /const hzManOf=([^;]+);/.exec(SRC);
  if (!m) return 'hzManOf is gone';
  const of = rRef => new Function('rRef', 'physics', `return ${m[1]};`)(rRef, { frontHz: 2, rearHz: 3 });
  return (of('front')(1.5) === 3 && of('rear')(1.5) === 2) || 'hzManOf no longer reads rear ÷ front';
});

check('Target Roll Angle, a box with no slider, gives its band in the hint', () => {
  const c = CALLS.filter(c => c.key === 'arbRoll');
  if (c.length !== 1) return `expected one arbRoll call, found ${c.length}`;
  return (/<Field noSlider label="Target Roll Angle"/.test(c[0].tag) && /Typical for \$\{buildLabelOf/.test(c[0].tag))
    || 'the Target Roll Angle hint no longer states the band';
});

check('Bump Ratio\'s one TYPICAL zone is gone, replaced by its build band', () => {
  const bad = [];
  if (/BUMP_RATIO_ZONES/.test(SRC)) bad.push('BUMP_RATIO_ZONES is back');
  if (!CALLS.some(c => c.key === 'bumpRatio' && /label="Bump Ratio"/.test(c.tag))) bad.push('Bump Ratio draws no band');
  return bad.length === 0 || bad.join('; ');
});

check('SliderTrack says "inside typical" or "outside typical" to a screen reader', () => {
  const st = sliceFrom('const SliderTrack=', '\nconst labelText=');
  return (/typ&&\(typ\.in\?'inside typical':'outside typical'\)/.test(st) && /aria-valuetext=\{words/.test(st))
    || 'the typical words are no longer in aria-valuetext';
});

check('FeelSlider and Field pass `typical` through to SliderTrack', () => {
  const bad = [];
  for (const [name, end] of [['const FeelSlider=', '\n};'], ['const Field=', '\n};']]) {
    const body = sliceFrom(name, end);
    if (!/typical=null/.test(body)) bad.push(`${name} takes no typical prop`);
    if (!/<SliderTrack[^>]*typical=\{typical\}/.test(body)) bad.push(`${name} does not pass it on`);
  }
  return bad.length === 0 || bad.join('; ');
});

check('guidance only: nothing but the sliders reads the table', () => {
  // Comments name the table freely; blank them, keeping every offset where it was.
  const code = SRC.replace(/(^|\s)\/\/[^\n]*/g, m => ' '.repeat(m.length));
  const uses = [...code.matchAll(/\b(BUILD_TYPICAL|typicalOf)\b/g)].map(m => m.index);
  const tableAt = SRC.indexOf('const BUILD_TYPICAL={'), tableEnd = SRC.indexOf('// ── DNA converter', tableAt);
  // typicalBand, and bumpFloorNote just after it, which only prints a line.
  const bandAt = SRC.indexOf('const typicalBand='), bandEnd = SRC.indexOf('\n  };', SRC.indexOf('const bumpFloorNote=', bandAt));
  const stray = uses.filter(i => !(i >= tableAt && i < tableEnd) && !(i >= bandAt && i < bandEnd));
  return stray.length === 0 || stray.map(i => SRC.slice(i - 30, i + 30).replace(/\s+/g, ' ')).join(' | ');
});

console.log('\n── docs ──');

check('docs/SLIDERS.md\'s table gives every row\'s bands as the code has them', () => {
  const num = x => `${x < 0 ? '−' : ''}${Math.abs(x)}`, band = r => r ? `${num(r[0])}..${num(r[1])}` : '—';
  const cell = v => {
    if (v == null || Array.isArray(v)) return band(v);
    const same = JSON.stringify(v.FWD) === JSON.stringify(v.AWD);
    return Object.entries(same ? { 'FWD/AWD': v.FWD, RWD: v.RWD } : v).map(([l, r]) => `${l} ${band(r)}`).join('; ');
  };
  const head = /\| Row \| Slider \|((?: [A-Z]+ \|)+)\n/.exec(SLIDERS);
  if (!head) return 'cannot find the table in docs/SLIDERS.md';
  const cols = head[1].split('|').map(c => c.trim()).filter(Boolean);
  const builds = cols.map(c => BUILDS.find(b => BUILD_LABEL[b] === c));
  const bad = [];
  if (builds.includes(undefined) || builds.length !== BUILDS.length) bad.push(`columns ${cols.join(', ')} are not the builds`);
  const rows = new Map([...SLIDERS.matchAll(/^\| `(\w+)` \| [^|]+ \|(.*)\|$/gm)].map(m => [m[1], m[2].split('|').map(c => c.trim())]));
  for (const [k, row] of Object.entries(T.BUILD_TYPICAL)) {
    const got = rows.get(k);
    if (!got) { bad.push(`${k} has no row`); continue; }
    builds.forEach((b, i) => { if (b && got[i] !== cell(row[b])) bad.push(`${k}.${b}: doc ${got[i]}, code ${cell(row[b])}`); });
  }
  for (const k of rows.keys()) if (!(k in T.BUILD_TYPICAL)) bad.push(`doc row ${k} is not in the code`);
  return bad.length === 0 || bad.join('; ');
});

check('docs/KNOWN_ISSUES.md lists every estimated row (source E, or low-confidence D)', () => {
  const miss = Object.entries(T.BUILD_TYPICAL)
    .filter(([, row]) => /\bE\b|low confidence/.test(row.src))
    .map(([k]) => k).filter(k => !KNOWN.includes(`\`${k}\``));
  return miss.length === 0 || `not listed: ${miss.join(', ')}`;
});

// ── MANUAL diff typical ranges (diffRangesOf) ───────────────────────────────
// Switching AUTO → MANUAL copies AUTO's locks into the fields, so with the intents at 0 those
// locks have to read inside the TYPICAL ranges drawn under them. The ranges once ignored the
// layout: every FWD build on every diff type landed below a rear-drive band (FWD's AUTO tops
// out at 35 effective accel and 15 decel). And a DRIFT build's near-full rear locks sat far
// above any type's band but Drift's, whose band in turn assumed a DRIFT build.
console.log('\nMANUAL diff typical ranges');
{
  const D = new Function(
    sliceFrom('// ── colour meanings ──', 'const KG_TO_LB=') +
    sliceFrom('const KG_TO_LB=', 'const arbRowMeta=') +
    sliceFrom('const DEF_CH=', 'const BRAKE_BIAS_SCALE=') +
    sliceFrom('// ── Section visibility', '// Every preset authors damping') +
    'return {DEF_CH,DEF_DR,computeDiff,diffRangesOf,DIFF_TYPE_DEC,DIFF_TYPE_BY_BUILD,drBuildDefaultsOf,recommendedCenterOf,splitRecLabel};')();
  const fe = { gameMode: 'horizon' };
  const inR = (v, r) => r == null || (v >= r[0] && v <= r[1]);
  const misses = [];
  for (const layout of LAYOUTS) for (const build of BUILDS) for (const t of D.DIFF_TYPE_DEC) {
    // OFFROAD and DRAG start AUTO well off the middle on purpose (the type's band is the type's,
    // not the build's), so only the builds the bands describe are held to them, and on a driven
    // rear only on the ◆ type and Race: an AWD rear sits a point under Rally's decel floor and
    // over Offroad's capped accel top (docs/KNOWN_ISSUES.md).
    if (layout !== 'FWD' && !['street', 'track', 'race', 'drift'].includes(build)) continue;
    if (layout !== 'FWD' && t !== 'race' && t !== D.DIFF_TYPE_BY_BUILD[build]) continue;
    const d = D.computeDiff({ ...D.DEF_CH, layout }, fe, { ...D.DEF_DR, buildType: build, diffType: t });
    const r = D.diffRangesOf(t, layout, build);
    const pairs = layout === 'AWD'
      ? [['rearAccel', d.rearAccel, r.rearAccel], ['rearDecel', d.rearDecel, r.decel]]
      : [['accel', d.accel, r.accel], ['decel', d.decel, r.decel]];
    for (const [k, v, rg] of pairs) if (t !== 'sport' || !/ecel/.test(k)) {
      if (!inR(v, rg)) misses.push(`${layout} ${build} ${t} ${k} ${v} not in ${JSON.stringify(rg)}`);
    }
  }
  check('AUTO locks at 0 intent sit inside the MANUAL TYPICAL ranges (FWD: every build and type)', () =>
    misses.length === 0 || misses.join('; '));
  check('FWD gets its own ranges, below the rear-drive ones', () => {
    const f = D.diffRangesOf('race', 'FWD', 'track'), r = D.diffRangesOf('race', 'RWD', 'track');
    return (f.accel[1] < r.accel[1] && f.decel[1] < r.decel[1]) || `FWD ${JSON.stringify(f)} RWD ${JSON.stringify(r)}`;
  });
  check('SPORT has no decel range on any layout', () =>
    LAYOUTS.every(l => D.diffRangesOf('sport', l, 'track').decel == null) || 'a SPORT decel range');
  check("a DRIFT build's rear ranges sit near full lock whatever the type", () =>
    ['race', 'rally', 'offroad', 'drift'].every(t => D.diffRangesOf(t, 'RWD', 'drift').accel[0] >= 80)
    || 'a DRIFT build band below 80');
  check('a Drift diff on a TRACK build is banded like Race, scaled, not as a drift tune', () => {
    const r = D.diffRangesOf('drift', 'RWD', 'track');
    return r.accel[1] < 80 || `got ${JSON.stringify(r.accel)}`;
  });
  check("DRIVETRAIN's RESET puts back the build's diff type; its split lands on REC (nudge 0)", () => {
    const ch = { ...D.DEF_CH, layout: 'AWD' };
    const bad = BUILDS.filter(b => {
      const x = D.drBuildDefaultsOf(ch, b);
      return JSON.stringify(Object.keys(x)) !== '["diffType"]' || x.diffType !== D.DIFF_TYPE_BY_BUILD[b];
    });
    return (bad.length === 0 && D.DEF_DR.diffCenterOfs === 0) || `wrong for ${bad.join(', ')}; DEF nudge ${D.DEF_DR.diffCenterOfs}`;
  });
  check('splitRecLabel names the distance from REC', () =>
    [D.splitRecLabel(0), D.splitRecLabel(3), D.splitRecLabel(-4)].join('|') === 'REC|REC +3|REC −4'
    || [D.splitRecLabel(0), D.splitRecLabel(3), D.splitRecLabel(-4)].join('|'));
}

// ── report ──────────────────────────────────────────────────────────────────
console.log(`\n${pass + fail} checks: ${pass} passed, ${fail} failed`);
if (fail) {
  console.log('\nFailures:');
  for (const [name, why] of failures) console.log(`  ✗ ${name}\n      ${why}`);
  process.exit(1);
}
console.log('ALL GREEN');
