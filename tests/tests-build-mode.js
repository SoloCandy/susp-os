#!/usr/bin/env node
// SUSP.OS — build-mode marks (BUILD_MODE)
//
// INT and PRO mark with ◆ the mode option that suits the Build Type, under a MODE_GUIDE selector.
// One table, BUILD_MODE[selector][build] = {opt, nudge, why, est?, def?}; a nudge entry also gets a
// line under its selector pointing into COMPARE, at most one per section, and none where a mode
// suggestion (#76) already speaks. Design: docs/superpowers/specs/2026-12-11-build-mode-star-design.md.
// This suite reads index.html and checks:
//   - every entry names a real selector, build and option, and agrees with MODE_GUIDE's own text
//     (use: names the build unless the entry is an estimate; avoid: never does);
//   - every MODE_GUIDE selector is either in the table or in BUILD_MODE_NONE with a reason;
//   - no ◆ on a default, but the one flagged (DIFF TYPE on STREET);
//   - DIFF TYPE's ◆ is recommendedDiffType's table, word for word;
//   - the nudge budget, its precedence under a mode suggestion, and what is offered where;
//   - the preset note in WHY FOR <BUILD>;
//   - the DIFFERENTIAL card's RECOMMENDED boxes are gone, their hide ids retired.
//
// No dependencies. Run it by hand:  node tests/tests-build-mode.js

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
const KNOWN = fs.readFileSync(path.join(ROOT, 'docs', 'KNOWN_ISSUES.md'), 'utf8');
const slice = (a, b) => {
  const i = src.indexOf(a), j = src.indexOf(b, i);
  if (i < 0 || j < 0 || j <= i) throw new Error(`index.html slice failed: "${a}" .. "${b}"`);
  return src.slice(i, j);
};

const M = new Function(
  slice('const C_TAG=', '\n') + '\n' +
  slice('const balTargetModeOf=', '\n') + '\n' +
  slice('const BUMP_BAL_MODE_DEC=', '\n') + '\n' +
  slice('const DAMP_BAL_KEYS=', '\n') + '\n' +
  slice('const ownBumpBalMode=', '\n') + '\n' +
  slice('const GAME_LIMITS=', '// Nominal full-scale') + '\n' + // isPhysical, limitsOf: manualOf reads them
  slice('const manualOf=', '// The Hz a wheel rate') + '\n' +
  slice('const hasBalTargetSolve=', '// rideStiffness now stores') + '\n' +
  slice('const DIFF_TYPE_DEC=', '// Community-estimated scale factors') + '\n' +
  slice('const mergeDefaults=', '// Storage-full tracking') + '\n' +
  slice('const DEF_CH=', '// ── Section visibility') + '\n' +
  slice('// ── Section visibility', '// Every preset authors damping') + '\n' +
  slice('// Every preset authors damping', '// ── Beginner panel ──') + '\n' +
  slice('const guideBase=', 'const guideProOnly=') + '\n' +
  slice('const BUILD_LABEL=', '\n') + '\n' +
  slice('const buildLabelOf=', '\n') + '\n' +
  'return{DEF_CH,DEF_FE,DEF_DR,HIDE_OPTS,HIDE_BY_ID,MODE_GUIDE,guideBase,guideLabelOf,' +
  'DIFF_TYPE_BY_BUILD,DIFF_REC_REASON,BUILD_MODE,BUILD_MODE_NONE,SUGGEST_SEC,' +
  'buildModePickOf,buildModeOf,buildModeOffered,buildNudgeOf,buildModePresetNote,buildModeColorOf,buildNudgeLabel,suggestedSecsOf,C_TAG};'
)();
const { DEF_CH, DEF_FE, DEF_DR, HIDE_OPTS, HIDE_BY_ID, MODE_GUIDE, guideBase,
        DIFF_TYPE_BY_BUILD, DIFF_REC_REASON, BUILD_MODE, BUILD_MODE_NONE, SUGGEST_SEC,
        buildModePickOf, buildModeOf, buildModeOffered, buildNudgeOf, buildModePresetNote, buildModeColorOf, buildNudgeLabel, suggestedSecsOf, C_TAG } = M;

let pass = 0, fail = 0;
const t = (name, fn) => {
  try { fn(); pass++; console.log(`  ✓  ${name}`); }
  catch (e) { fail++; console.log(`  ✗  ${name}\n       ${e.message}`); }
};
const eq = (a, b, msg) => {
  const A = JSON.stringify(a), B = JSON.stringify(b);
  if (A !== B) throw new Error(`${msg ?? ''}\n       got      ${A}\n       expected ${B}`);
};
const ok = (c, msg) => { if (!c) throw new Error(msg ?? 'expected true'); };

const BUILDS = ['street', 'track', 'race', 'drift', 'rally', 'offroad', 'drag'];
const TIERS = ['intermediate', 'pro'];
const GAMES = ['horizon', 'motorsport', 'beamng'];
const SECS = ['balance', 'arb', 'ride', 'dampers', 'brakes', 'drivetrain'];
const RH = { rideHeightF: 0.12, rideHeightR: 0.13 };
const st = (o = {}) => ({ ch: { ...DEF_CH, ...o.ch }, fe: { ...DEF_FE, ...o.fe }, dr: { ...DEF_DR, ...o.dr } });
const entries = () => Object.entries(BUILD_MODE).flatMap(([g, row]) =>
  BUILDS.filter(b => row[b]).map(b => [g, b, row[b]]));
const none = () => ({ isHidden: () => false, modeNotes: true, suggested: new Set() });
const word = b => new RegExp(`\\b${b.toUpperCase()}\\b`);

console.log('\n── the table ──');
t('coverage: every entry is a real selector, build and option', () => {
  for (const [g, row] of Object.entries(BUILD_MODE)) {
    ok(g in MODE_GUIDE, `${g} has no MODE_GUIDE entry`);
    ok(g in HIDE_OPTS, `${g} is not a HIDE_OPTS control`);
    ok(typeof row.src === 'string' && row.src.length > 0, `${g} names no src`);
    for (const k of Object.keys(row)) ok(k === 'src' || BUILDS.includes(k), `${g}: ${k} is not a build`);
  }
  for (const [g, b, e] of entries()) {
    ok(e.opt in MODE_GUIDE[g].options, `${g}.${b}: ${e.opt} is not a MODE_GUIDE option`);
    ok(HIDE_OPTS[g].some(o => o[0] === guideBase(e.opt)), `${g}.${b}: ${e.opt} is not a HIDE_OPTS choice`);
    ok(typeof e.nudge === 'boolean', `${g}.${b}: nudge is not a boolean`);
    ok(typeof e.why === 'string' && e.why.length > 20, `${g}.${b}: no why`);
  }
});
t('left alone: every MODE_GUIDE selector is in BUILD_MODE or BUILD_MODE_NONE, never both', () => {
  for (const g of Object.keys(MODE_GUIDE))
    ok((g in BUILD_MODE) !== (g in BUILD_MODE_NONE), `${g}: in ${g in BUILD_MODE ? 'both' : 'neither'}`);
  for (const [g, why] of Object.entries(BUILD_MODE_NONE)) ok(typeof why === 'string' && why.length > 10, `${g}: no reason`);
});
t('no ◆ on a default, but the flagged one (DIFF TYPE on STREET)', () => {
  const flagged = [];
  for (const [g, b, e] of entries()) {
    const onDef = guideBase(e.opt) === guideBase(MODE_GUIDE[g].def);
    if (e.def) flagged.push(`${g}.${b}`);
    ok(!onDef || e.def, `${g}.${b}: ◆ on the default ${e.opt}`);
    ok(!e.def || onDef, `${g}.${b}: flagged def but ${e.opt} is not the default`);
  }
  eq(flagged, ['drive.diffType.street']);
});
t('agrees with the guide: use: names the build (unless an estimate), avoid: never does', () => {
  for (const [g, b, e] of entries()) {
    const o = MODE_GUIDE[g].options[e.opt];
    if (!e.est) ok(word(b).test(o.use), `${g}.${b}: ${e.opt}'s use: doesn't name ${b.toUpperCase()}`);
    ok(!word(b).test(o.avoid ?? ''), `${g}.${b}: ${e.opt}'s avoid: names ${b.toUpperCase()}`);
  }
});
t('every estimate is listed in KNOWN_ISSUES.md', () => {
  for (const [g, b, e] of entries())
    if (e.est) ok(KNOWN.includes(`\`${g}\` ${b.toUpperCase()}`), `${g} ${b.toUpperCase()} (est) not in KNOWN_ISSUES.md`);
});
t('DIFF TYPE: one table with recommendedDiffType, its reason word for word, a nudge for every build', () => {
  for (const b of BUILDS) {
    const e = BUILD_MODE['drive.diffType'][b];
    eq(e.opt, DIFF_TYPE_BY_BUILD[b], `${b} opt`);
    eq(e.why, DIFF_REC_REASON[e.opt], `${b} why`);
    eq(e.nudge, true, `${b} nudge`);
  }
  const app = slice('const recommendedDiffType=', '\n  // limitsOf');
  ok(app.includes('DIFF_TYPE_BY_BUILD'), 'recommendedDiffType does not read DIFF_TYPE_BY_BUILD');
});

console.log('\n── who sees it ──');
t('beginner gets nothing', () => {
  for (const g of Object.keys(BUILD_MODE)) for (const b of BUILDS) eq(buildModeOf(g, b, 'beginner'), null, `${g}.${b}`);
  for (const b of BUILDS) for (const s of SECS)
    eq(buildNudgeOf(s, st({ ch: RH, dr: { buildType: b } }), 'beginner', 'horizon', none()), null, `${s} ${b}`);
});
t('buildModeOf: the entry in INT and PRO, null for a build with none', () => {
  eq(buildModeOf('dampers.balMode', 'rally', 'intermediate').opt, 'sync');
  eq(buildModeOf('dampers.balMode', 'street', 'pro'), null);
  eq(buildModeOf('arb.splitDir', 'rally', 'pro'), null);
});
t('PRO-only options are not offered in INT', () => {
  const s = st({ ch: { ...RH, layout: 'AWD' }, dr: { diffType: 'race' } });
  for (const [g, o] of [['brakes.centre', 'grip'], ['drive.splitMode', 'solve'], ['balance.targetMode', 'grip']]) {
    eq(buildModeOffered(g, o, s, 'intermediate', 'horizon'), false, `${g}:${o} INT`);
    eq(buildModeOffered(g, o, s, 'pro', 'horizon'), true, `${g}:${o} PRO`);
  }
});
t('ride heights: BOTTOM G\'s and EQUAL CATCH offered greyed; EQUAL CATCH only under LANDING; SHARED only under its gate', () => {
  const noRh = st({ dr: { buildType: 'rally' } });
  eq(buildModeOffered('ride.stiffMode', 'bottomG', noRh, 'intermediate', 'horizon'), true, 'bottomG greyed is offered');
  eq(buildNudgeOf('ride', noRh, 'intermediate', 'horizon', none()), 'ride.stiffMode');
  eq(buildModeOffered('dampers.bumpBalMode', 'catch', st({ ch: RH }), 'intermediate', 'horizon'), false, 'catch under RATIO');
  eq(buildModeOffered('dampers.bumpBalMode', 'catch', st({ fe: { dampingMode: 'landing' } }), 'intermediate', 'horizon'), true, 'catch greyed under a dormant LANDING');
  eq(buildModeOffered('dampers.bumpBalMode', 'catch', st({ ch: RH, fe: { dampingMode: 'landing' } }), 'intermediate', 'horizon'), true, 'catch under LANDING');
  eq(buildModeOffered('ride.hzMode', 'shared', st({ ch: RH, fe: { rideStiffMode: 'bottomG' } }), 'intermediate', 'horizon'), false, 'SHARED under FRONT');
  eq(buildModeOffered('ride.hzMode', 'shared', st({ ch: RH, fe: { rideRef: 'shared', rideStiffMode: 'bottomG' } }), 'intermediate', 'horizon'), true, 'SHARED under its gate');
});

console.log('\n── the nudge budget ──');
t('one nudge per section at most, and only a nudge entry', () => {
  let n = 0;
  for (const b of BUILDS) for (const tier of TIERS) for (const game of GAMES)
    for (const ch of [{}, RH]) for (const dampingMode of ['ratio', 'landing']) for (const rideRef of ['front', 'shared'])
      for (const rideStiffMode of ['hz', 'bottomG']) for (const layout of ['RWD', 'AWD']) {
        const s = st({ ch: { ...ch, layout }, fe: { dampingMode, rideRef, rideStiffMode, gameMode: game }, dr: { buildType: b } });
        for (const sec of SECS) {
          const g = buildNudgeOf(sec, s, tier, game, none());
          if (g == null) continue;
          n++;
          eq(HIDE_BY_ID[g].sec, sec, `${g} is not in ${sec}`);
          ok(buildModeOf(g, b, tier)?.nudge, `${g}.${b} is not a nudge entry`);
          ok(buildModePickOf(g, s) !== guideBase(buildModeOf(g, b, tier).opt), `${g}.${b} nudges though picked`);
        }
      }
  ok(n > 0, 'no nudge anywhere in the grid');
});
t('precedence: a mode suggestion in the section, or a stale snapshot, silences the nudge', () => {
  const s = st({ ch: RH, dr: { buildType: 'rally' } });
  eq(buildNudgeOf('dampers', s, 'intermediate', 'horizon', none()), 'dampers.balMode');
  eq(buildNudgeOf('dampers', s, 'intermediate', 'horizon', { ...none(), suggested: new Set(['dampers']) }), null);
  eq(buildNudgeOf('dampers', s, 'intermediate', 'horizon', { ...none(), suggested: null }), null);
  eq(buildNudgeOf('dampers', s, 'intermediate', 'horizon', { ...none(), modeNotes: false }), null);
  eq(SUGGEST_SEC, { arb: 'arb', damp: 'dampers', bump: 'dampers', brake: 'brakes', target: 'balance' });
});
t('a hidden ◆ option passes the line to the next nudge entry in the section', () => {
  const s = st({ ch: RH, dr: { buildType: 'rally' } });
  eq(buildNudgeOf('dampers', s, 'intermediate', 'horizon', { ...none(), isHidden: k => k === 'dampers.balMode:sync' }), 'dampers.bumpMode');
  eq(buildNudgeOf('dampers', s, 'intermediate', 'horizon', { ...none(), isHidden: k => k === 'dampers.balMode' }), 'dampers.bumpMode');
});
t('picked = ◆: no nudge there', () => {
  const s = st({ ch: RH, fe: { dampBalMode: 'sync' }, dr: { buildType: 'rally' } });
  eq(buildNudgeOf('dampers', s, 'intermediate', 'horizon', none()), 'dampers.bumpMode');
});
t('game gate: DIFF TYPE nudges in Horizon only', () => {
  const s = g => st({ ch: { ...RH, layout: 'AWD' }, fe: { gameMode: g }, dr: { buildType: 'track', diffType: 'sport' } });
  eq(buildNudgeOf('drivetrain', s('horizon'), 'pro', 'horizon', none()), 'drive.diffType');
  eq(buildNudgeOf('drivetrain', s('beamng'), 'pro', 'beamng', none()), null);
  eq(buildNudgeOf('drivetrain', s('motorsport'), 'pro', 'motorsport', none()), null);
});
t('a fresh install (STREET, SPORT) shows no nudge anywhere', () => {
  for (const tier of TIERS) for (const sec of SECS)
    eq(buildNudgeOf(sec, st(), tier, 'horizon', none()), null, `${tier} ${sec}`);
});

console.log('\n── the preset note ──');
t('buildModePresetNote names what the build\'s preset loads, or nothing when it matches', () => {
  eq(buildModePresetNote('dampers.balMode', 'rally', DEF_CH), 'The RALLY preset loads STANDARD; TIME SYNC is the step after it.');
  eq(buildModePresetNote('drive.diffType', 'street', DEF_CH), 'The STREET preset loads RACE.');
  eq(buildModePresetNote('drive.diffType', 'rally', DEF_CH), null);
});

console.log('\n── the RECOMMENDED boxes are gone ──');
const APP = src.slice(src.indexOf('>', src.indexOf('<script id="app-source"')) + 1);
t('no DiffTypeRec or CenterSplitRec, and the retired ids only in HIDE_RETIRED', () => {
  ok(!/\bDiffTypeRec\b/.test(APP), 'DiffTypeRec is still in index.html');
  ok(!/\bCenterSplitRec\b/.test(APP), 'CenterSplitRec is still in index.html');
  const retired = slice('const HIDE_RETIRED=', '\n');
  for (const id of ['out.diff.rec', 'out.diff.recCenter']) {
    const n = APP.split(`'${id}'`).length - 1 + APP.split(`"${id}"`).length - 1;
    eq(n, retired.split(`'${id}'`).length - 1, `${id} appears outside HIDE_RETIRED`);
  }
});
t('POWER SPLIT\'s hint names the recommended split and the build\'s reason', () => {
  const ps = slice('label="Power Split"', 'hintTerm="power-split"');
  ok(/hint=\{powerSplitHint\}/.test(ps), 'POWER SPLIT does not use powerSplitHint');
  const def = slice('const powerSplitHint=', '\n');
  ok(def.includes('CENTER_REASON[') && def.includes('recommendedCenter') && def.includes('Click REC'), `powerSplitHint: ${def}`);
});

console.log('\n── the nudge line ──');
t('the nudge names the option; DIFF TYPE adds "diff", since its options share the builds\' names', () => {
  eq(buildNudgeLabel('dampers.balMode', 'sync'), 'TIME SYNC');
  eq(buildNudgeLabel('drive.diffType', 'rally'), 'RALLY diff');
  ok(/\{buildNudgeLabel\(gKey,bm\.e\.opt\)\} suits/.test(src), 'GuideLine does not draw the nudge through buildNudgeLabel');
});

console.log('\n── the suggestion snapshot ──');
t('a stale snapshot keeps the last sections, so no nudge drops out under a drag', () => {
  const prev = new Set(['dampers']);
  eq(suggestedSecsOf({ damp: { mode: 'sync' } }, false, {}, () => false, prev), prev);
  eq(suggestedSecsOf(null, false, {}, () => false, null), null);
});
t('a current snapshot counts only the suggestions that show', () => {
  const snap = { arb: { mode: 'x' }, damp: { mode: 'sync' }, brake: null };
  eq([...suggestedSecsOf(snap, true, {}, () => false, null)].sort(), ['arb', 'dampers']);
  eq([...suggestedSecsOf(snap, true, { arb: {} }, () => false, null)], ['dampers'], 'a suggestion the user hid');
  eq([...suggestedSecsOf(snap, true, {}, id => id === 'dampers.bias', null)], ['arb'], 'its slider hidden by the layout');
});

console.log('\n── text the boxes left behind ──');
t('the Build hint, which Beginner shares, says the ◆ is INT and PRO only', () => {
  const h = slice('const HINT_BUILD_TYPE=', '\n');
  ok(/In INT and PRO,? a ◆/.test(h), h);
});
t('no glossary entry speaks of a RECOMMENDED box, a recommended CENTRE SPLIT or → USE', () => {
  const g = slice('const GLOSSARY=[', 'const GLOSSARY_SUM=');
  const hits = g.match(/[^.]*(RECOMMENDED|recommended CENTRE SPLIT|→ USE)[^.]*/g) ?? [];
  eq(hits, []);
});
t('the AWD Centre Diff step spots the Centre Split row Horizon\'s output shows', () => {
  const step = slice("{title:'AWD Centre Diff'", 'glossary:');
  ok(step.includes("'out.diff.center'"), step.slice(0, 200));
});

console.log('\n── colour ──');
t('balance.targetMode\'s ◆ is grey, clear of the Balance Guide\'s violet PHASE TARGET diamond', () => {
  eq(buildModeColorOf('balance.targetMode'), C_TAG);
  for (const g of Object.keys(BUILD_MODE).filter(g => g !== 'balance.targetMode')) eq(buildModeColorOf(g), '#a78bfa', g);
  // Every place that draws a ◆ takes its colour from buildModeColorOf: the button's corner (through
  // --bm-col), the nudge, and COMPARE's row header and WHY block.
  ok(/\.tog\[data-build-mode\]::after\{[^}]*color:var\(--bm-col/.test(src), 'the ◆ CSS does not read --bm-col');
  ok(/'--bm-col':buildModeColorOf\(/.test(src), 'OptionSeg does not set --bm-col');
  const uses = APP.split('BUILD_MODE_COLOR').length - 1;
  eq(uses, 2, 'BUILD_MODE_COLOR outside its definition and buildModeColorOf');
});

t('MANUAL is never a build\'s mode', () => {
  for (const [g, row] of Object.entries(M.BUILD_MODE)) for (const [b, e] of Object.entries(row)) if (typeof e === 'object') ok(!/^man/.test(e.opt), `${g} ${b}`);
  eq(['ride.stiffMode', 'dampers.bumpMode'].map(g => M.buildModePickOf(g, { ch: { ...M.DEF_CH }, dr: { ...M.DEF_DR },
    fe: { ...M.DEF_FE, rideStiffMode: 'man', rideManF: 400, rideManR: 300, dampingMode: 'man', bumpManF: 3, bumpManR: 2 } })), ['man', 'man']);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
