// SUSP.OS — Build Type tests
// Run with: node tests/tests-build.js
// No dependencies required.
//
// LIKE tests-wheel.js, THIS FILE READS index.html — it lifts the real solver, alignment, diff, brake
// and codec out of the app rather than mirroring them. Build Type is an AUTO input, like layout: it
// keys the alignment, diff and REC brake bases, the DRIFT lock ceiling and the RANGE band
// (docs/KNOWN_ISSUES.md "RACE is TRACK with more camber"), and it is named wherever it acts.
//
// 1. Golden — every value Build Type reaches prints bit-identically to the fixture
//    (tests/fixtures/build-golden.json, build-golden-cases.js), and every fixture share code, made
//    on that ref, still decodes to what it printed there.
// 2. Camber target, old tunes — no fixture code carries id 127, an untouched tune writes none, and
//    a target left unset prints exactly the build's default.
// 3. Camber target, build pick — an unset target follows every build (7 × 7 pairs) to today's camber;
//    a set one carries its nudge, clamped; Beginner ignores a hand-set target; the pick writes only
//    buildType, the target and the AUTO centre split (App's buildPickOf).
// 4. Camber target, codec — id 127 round-trips, a missing 127 reads as the build's default (id 19),
//    and sanitizeTune rounds a target to 0.1°, past the slider's −3.5…0 if typed there.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { CASES, load, printOf, solveCase, printCode, rowOf } = require('./fixtures/build-golden-cases.js');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const M = load(src);

let pass = 0, fail = 0;
const t = (name, fn) => {
  try { fn(); pass++; console.log(`  ✓  ${name}`); }
  catch (e) { fail++; console.log(`  ✗  ${name}\n       ${e.message}`); }
};
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };

console.log('\n1. Golden: what Build Type reaches prints as the fixture');
const gold = require('./fixtures/build-golden.json');
t(`fixture rows match the case grid (${CASES.length})`, () => {
  ok(gold.length === CASES.length, `fixture has ${gold.length} rows, case grid ${CASES.length}`);
  CASES.forEach((c, i) => ok(gold[i].note === c.note, `row ${i}: fixture "${gold[i].note}" vs case "${c.note}"`));
});
t('every case prints its suspension, alignment, diff and REC brake bit-identically', () => {
  const bad = [];
  CASES.forEach((c, i) => {
    const r = rowOf(solveCase(M, c).p, crypto), g = gold[i];
    const diff = ['key', 'align', 'diff', 'brake', 'hash'].filter(k => r[k] !== g[k]);
    if (diff.length) bad.push(`${c.note}: ${diff.map(k => `${k} ${r[k]} vs ${g[k]}`).join(', ')}`);
  });
  ok(!bad.length, `${bad.length} moved, first: ${bad.slice(0, 3).join(' | ')}`);
});
t('every fixture share code decodes to what it printed on the recording ref', () => {
  const bad = [];
  CASES.forEach((c, i) => {
    const r = rowOf(printCode(M, gold[i].code, c.tier), crypto);
    const got = r.hash + (r.brake == null ? '' : `/${r.brake}`);
    if (got !== gold[i].coded) bad.push(`${c.note}: ${got} vs ${gold[i].coded}`);
  });
  ok(!bad.length, `${bad.length} moved, first: ${bad.slice(0, 3).join(' | ')}`);
});

const C = M.camber;
const BUILDS = Object.keys(C.CAMBER_TARGET_BY_BUILD).filter(b => b !== 'baseline');
const LAYOUTS = ['FWD', 'RWD', 'AWD'];
const TIERS = ['beginner', 'intermediate', 'pro'];
const chOf = layout => ({ ...M.DEF_CH, layout });
const feOf = () => ({ ...M.DEF_FE });
const drOf = o => ({ ...M.DEF_DR, ...o });
const same = (a, b) => JSON.stringify(rowOf(a, crypto)) === JSON.stringify(rowOf(b, crypto))
  && JSON.stringify(a.target) === JSON.stringify(b.target);
const idsOf = code => Buffer.from(code, 'base64').toString('binary').split('|').slice(1)
  .filter(p => p.includes(':')).map(p => Number(p.split(':')[0]));

console.log('\n2. Camber target: old tunes print as they did');
t('the codec has id 127 for alignCamberTarget, default null', () => {
  const f = M.CODEC_FIELDS.find(x => x.id === 127);
  ok(f && f.group === 'dr' && f.key === 'alignCamberTarget', `id 127 is ${JSON.stringify(f)}`);
  ok(M.DEF_DR.alignCamberTarget === null, `DEF_DR.alignCamberTarget is ${M.DEF_DR.alignCamberTarget}`);
});
t('no fixture code carries id 127, and an untouched tune writes none', () => {
  const bad = gold.filter(g => idsOf(g.code).includes(127)).map(g => g.note);
  ok(!bad.length, `${bad.length} fixture codes carry 127, first ${bad[0]}`);
  for (const b of BUILDS) ok(!idsOf(M.encodeTune(chOf('RWD'), feOf(), drOf({ buildType: b }), 'pro')).includes(127), `${b} wrote 127`);
});
t('an unset target prints the build\'s default, set or not, in every build, layout and tier', () => {
  const bad = [];
  for (const b of BUILDS) for (const l of LAYOUTS) for (const tier of TIERS) {
    const unset = printOf(M, chOf(l), feOf(), drOf({ buildType: b }), tier);
    const atDef = printOf(M, chOf(l), feOf(), drOf({ buildType: b, alignCamberTarget: C.camberTargetDefOf(b) }), tier);
    if (!same(unset, atDef)) bad.push(`${b} ${l} ${tier}`);
    if (unset.target[1] !== C.CAMBER_TARGET_BY_BUILD[b]) bad.push(`${b} ${l} ${tier}: rear target ${unset.target[1]}`);
  }
  ok(!bad.length, bad.slice(0, 5).join('; '));
});
t('the camber term is named for the build on its default, TARGET once moved', () => {
  const tune = { fHz: 2.2, rHz: 2.4, rollDeg: 1.5 };
  ok(M.computeAlignment(chOf('RWD'), tune, 'RWD', 'race').why.camberR[0][0] === 'RACE', 'default not named RACE');
  ok(M.computeAlignment(chOf('RWD'), tune, 'RWD', 'race', -2.0).why.camberR[0][0] === 'RACE', '-2.0 on RACE not named RACE');
  ok(M.computeAlignment(chOf('RWD'), tune, 'RWD', 'race', -2.4).why.camberR[0][0] === 'TARGET', '-2.4 on RACE not named TARGET');
});

console.log('\n3. Camber target: a build pick');
t('an unset target follows every pick (7 × 7) to the new build\'s print', () => {
  const bad = [];
  for (const a of BUILDS) for (const b of BUILDS) {
    const v = C.camberTargetCarry(null, a, b);
    if (v !== null) { bad.push(`${a}→${b} wrote ${v}`); continue; }
    for (const l of LAYOUTS) {
      const got = printOf(M, chOf(l), feOf(), drOf({ buildType: b, alignCamberTarget: v }), 'pro');
      const want = printOf(M, chOf(l), feOf(), drOf({ buildType: b }), 'pro');
      if (!same(got, want)) bad.push(`${a}→${b} ${l}`);
    }
  }
  ok(!bad.length, bad.slice(0, 5).join('; '));
});
t('a target on its build\'s default lands on the new build\'s default (7 × 7)', () => {
  const bad = [];
  for (const a of BUILDS) for (const b of BUILDS) {
    const v = C.camberTargetCarry(C.camberTargetDefOf(a), a, b);
    if (v !== C.camberTargetDefOf(b)) bad.push(`${a}→${b}: ${v}`);
  }
  ok(!bad.length, bad.join('; '));
});
t('a nudged target carries its nudge, past the slider\'s −3.5…0 if it lands there', () => {
  const bad = [];
  for (const a of BUILDS) for (const b of BUILDS) for (const n of [-0.4, 0.3, -1.5, 1.0]) {
    const from = C.camberTargetClamp(C.camberTargetDefOf(a) + n);
    const want = Math.round((C.camberTargetDefOf(b) + (from - C.camberTargetDefOf(a))) * 10) / 10;
    const v = C.camberTargetCarry(from, a, b);
    if (Math.abs(v - want) > 1e-9) bad.push(`${a}→${b} ${n}: ${v} vs ${want}`);
  }
  ok(!bad.length, bad.slice(0, 5).join('; '));
  ok(C.camberTargetCarry(-1.8, 'track', 'race') === -2.3, 'TRACK −1.8 → RACE should be −2.3');
});
t('Beginner prints the build\'s default whatever target is stored', () => {
  for (const b of BUILDS) for (const l of LAYOUTS) {
    const set = printOf(M, chOf(l), feOf(), drOf({ buildType: b, alignCamberTarget: -3.2 }), 'beginner');
    const unset = printOf(M, chOf(l), feOf(), drOf({ buildType: b }), 'beginner');
    ok(same(set, unset), `${b} ${l}: a hand-set target moved Beginner`);
  }
  const pro = printOf(M, chOf('RWD'), feOf(), drOf({ buildType: 'track', alignCamberTarget: -3.2 }), 'pro');
  ok(pro.target[1] === -3.2, `PRO should aim at −3.2, aims at ${pro.target[1]}`);
});
t('App\'s build pick writes only buildType, the camber target and the Rest Camber (the AUTO split follows REC on its own)', () => {
  const i = src.indexOf('const buildPickOf=(p,b)=>{'), j = src.indexOf('\n  };', i);
  ok(i > 0 && j > i, 'cannot find buildPickOf in index.html');
  const body = src.slice(i, j);
  const keys = new Set([...body.matchAll(/(?:\{|,)\s*(?:\.\.\.\w+,)?\s*(\w+):/g)].map(m => m[1]));
  const extra = [...keys].filter(k => !['buildType', 'alignCamberTarget', 'alignRestTarget'].includes(k));  // TERRAIN's Rest Camber carries too
  ok(!extra.length, `buildPickOf writes ${extra.join(', ')}`);
});

console.log('\n4. Camber target: the codec');
t('id 127 round-trips through encode, decode and sanitizeTune', () => {
  for (const v of [-3.5, -2.3, -0.7, 0]) {
    const code = M.encodeTune(chOf('AWD'), feOf(), drOf({ buildType: 'drift', alignCamberTarget: v }), 'pro');
    ok(idsOf(code).includes(127), `${v}: no 127 written`);
    const s = M.sanitizeTune(M.decodeTune(code));
    ok(s.dr.alignCamberTarget === v, `${v} came back ${s.dr.alignCamberTarget}`);
  }
});
t('a code without 127 decodes to null, which prints the build\'s default', () => {
  const code = M.encodeTune(chOf('RWD'), feOf(), drOf({ buildType: 'race' }), 'pro');
  const s = M.sanitizeTune(M.decodeTune(code));
  ok(s.dr.alignCamberTarget === null, `decoded ${s.dr.alignCamberTarget}`);
  ok(C.camberTargetOf(s.dr) === -2.0, `camberTargetOf ${C.camberTargetOf(s.dr)}`);
});
t('sanitizeTune rounds a target to 0.1° (any value), and anything not a number to null', () => {
  const cases = [[-9, -9], [0.5, 0.5], [-1.234, -1.2], [-1.25, -1.2], [NaN, null], ['x', null], [undefined, null], [null, null]];
  for (const [v, want] of cases) {
    const got = M.sanitizeTune({ ch: M.DEF_CH, fe: M.DEF_FE, dr: drOf({ alignCamberTarget: v }) }).dr.alignCamberTarget;
    ok(Object.is(got, want) || got === want, `${String(v)} → ${got}, want ${want}`);
  }
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
