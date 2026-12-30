// SUSP.OS — layout visibility tests
// Run with: node tests/tests-sections.js
// No dependencies required.
//
// LIKE tests-garage.js, THIS FILE READS index.html. SECTION_VIS is the one table that says
// which fields each sidebar section owns; RESET writes them and a hidden section's stub reads
// them. HIDE_ITEMS does the same for every single part the layout edit view can hide. A
// mirrored copy here would keep passing the day either drifted from the render.
//
// What it guards:
//   1. Coverage: every sidebar section (SECTION_KEYS) is in SECTION_VIS, and every RESET
//      goes through sectionDefaults.
//   2. sectionChanged: defaults read as unchanged; a change reads as changed; BALANCE only
//      counts while something solves toward the target; below PRO, BRAKES counts only the
//      shift; sections with no fields never count.
//   3. HIDE_ITEMS against the render: ids are unique across both tables, every <Hide id>
//      and hid= in index.html is listed, every listed id is used, and every item's fields
//      exist and belong to its own section (or to none).
//   4. hiddenChangedIn: counts a hidden control that differs from its default, honours the
//      section gates and the item's own live() mode, and ignores shown controls.
//   5. repairHidden: junk input, unknown ids and ids from another tier are dropped; the
//      stored lists from before HIDE_ITEMS (section keys, tbDna, tbCheck) still load.
//   6. Tutorial spots: every step's spot id is a HIDE_ITEMS or SPOT_MARKS id, sits in a zone
//      the step focuses, and renders in the guide's tier; every SPOT_MARKS id is drawn as a
//      data-spot literal and used; spotCss lights each id and dims only focused zones.
//      Whether a spot is on screen at a given step is the browser's to check, not this file's.
//   7. Tutorial resume points: titles are unique within a guide, old index saves
//      (suspos_tutorial_step_v1) convert to the same step by title, and a save whose step
//      has gone falls back to its index, clamped.
//   8. Layouts: every HIDE_ITEMS row has a panel label and valid games; repairLayouts mends
//      junk, duplicate ids and missing assignments; the first load builds INT and PRO from the
//      old per-tier lists, PERSIST on becoming held lists; HOLD's holdable ids, HOLD_DEPS and
//      holdWarnings; importLayouts adds, renames and caps; a part of
//      another game doesn't apply here; section order, start-open and chip lists repair to known
//      sections, with a missing section put back near its default place.
//   9. Hidden choices: HIDE_OPTS against the render (every data-opt sits in its control's Hide and
//      is listed, every listed control tags its buttons), choice ids' tier and game gates, and
//      VISUALS parts (VisPart) against HIDE_ITEMS.
//  10. Output order: Forza's order keys are its card ids, the render draws each from outEl once,
//      BeamNG's three rows are all drawn, and stored orders repair per family.
//  11. Output figures: OUT_FIGS keys are unique, every figure key the render writes is listed and
//      every listed one is written; AUTO drops set figures, shows solved ones and info ones unless
//      def:false; ON / OFF override it; figs repair to known keys and modes; tiers and Forza-only
//      figures gate the panel list; every Forza card draws its CardFigs line.
//
// If the slice() markers below stop matching, index.html has been reorganised — fix the
// markers rather than deleting the test.

const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').replace(/\r\n/g, '\n');
const slice = (a, b) => {
  const i = src.indexOf(a), j = src.indexOf(b, i);
  if (i < 0 || j < 0 || j <= i) throw new Error(`index.html slice failed: "${a}" .. "${b}"`);
  return src.slice(i, j);
};

const M = new Function(
  slice('const balTargetModeOf=', '\n') + '\n' +
  slice('const BUMP_BAL_MODE_DEC=', '\n') + '\n' +
  slice('const ownBumpBalMode=', '\n') + '\n' +
  slice('const GAME_LIMITS=', '// Nominal full-scale') + '\n' + // isPhysical, limitsOf: manualOf reads them
  slice('const manualOf=', '// The Hz a wheel rate') + '\n' +
  slice('const hasBalTargetSolve=', '// rideStiffness now stores') + '\n' +
  slice('const DIFF_TYPE_DEC=', '// Community-estimated scale factors') + '\n' + // diffTypesOf, diffTypeOf
  slice('const alignBaseLabelOf=', '\n') + '\n' +
  slice('const mergeDefaults=', '// Storage-full tracking') + '\n' +
  slice('const DEF_CH=', '// ── Section visibility') + '\n' +
  slice('// ── Section visibility', '// Every preset authors damping') + '\n' +
  slice('const TUTORIALS={', '// Standalone reference') +
  '\nreturn{SECTION_VIS,HIDE_ITEMS,liveKeys,sectionKeysOf,sectionDefaults,sectionChanged,hiddenChangedIn,repairHidden,DEF_CH,DEF_FE,DEF_DR,' +
  'SEC_ZONE,SPOT_MARKS,spotZone,spotCss,TUTORIALS,DEF_TUT_PROGRESS,repairTutProgress,TUT_V1_TITLES,tutProgressFromV1,tutResumeStep,heldFields,holdWarnings,HOLD_DEPS,holdable,HIDE_BY_ID,' +
  'LAYOUT_GAMES,LAYOUT_MAX,LAYOUT_NAME_MAX,LAYOUT_FILE_KIND,LAYOUT_SECS,repairLayouts,legacyLayouts,importLayouts,hideIdApplies,' +
  'HIDE_OPTS,optOf,hideIdValid,OUT_ORDER_DEF,outFamily,OUT_FIGS,outFigShown,outFigApplies,outFigAutoFrom,repairFigs,MODE_GUIDE,SLIDER_PHASE,PHASE_TAGS,SLIDER_GUIDE,pillWords,tutView,BUILD_MODE,MARKS_DEF,repairMarks,' +
  'VIS_KEYS,VIS_HIDE_MIGRATE,VIS_PIN_MIGRATE,migrateVisHidden,repairVisUI,VIS_UI_DEF,mergeDefaults,visGuideShown,stepOver,HIDE_RETIRED};'
)();
const { SECTION_VIS, HIDE_ITEMS, liveKeys, sectionKeysOf, sectionDefaults, sectionChanged, hiddenChangedIn, repairHidden,
        DEF_CH, DEF_FE, DEF_DR, SEC_ZONE, SPOT_MARKS, spotZone, spotCss, TUTORIALS,
        DEF_TUT_PROGRESS, repairTutProgress, TUT_V1_TITLES, tutProgressFromV1, tutResumeStep, heldFields, holdWarnings, HOLD_DEPS, holdable, HIDE_BY_ID,
        LAYOUT_GAMES, LAYOUT_MAX, LAYOUT_NAME_MAX, LAYOUT_FILE_KIND, LAYOUT_SECS, repairLayouts, legacyLayouts, importLayouts, hideIdApplies,
        HIDE_OPTS, optOf, hideIdValid, OUT_ORDER_DEF, outFamily, OUT_FIGS, outFigShown, outFigApplies, outFigAutoFrom, repairFigs, MODE_GUIDE, SLIDER_PHASE, PHASE_TAGS, SLIDER_GUIDE, MARKS_DEF, repairMarks,
        VIS_KEYS, VIS_HIDE_MIGRATE, VIS_PIN_MIGRATE, migrateVisHidden, repairVisUI, VIS_UI_DEF, mergeDefaults,
        visGuideShown, stepOver, HIDE_RETIRED } = M;

let pass = 0, fail = 0;
const t = (name, fn) => {
  try { fn(); pass++; console.log(`  ✓  ${name}`); }
  catch (e) { fail++; console.log(`  ✗  ${name}\n       ${e.message}`); }
};
const section = s => console.log(`\n── ${s} ──`);
const eq = (a, b, msg) => {
  const A = JSON.stringify(a), B = JSON.stringify(b);
  if (A !== B) throw new Error(`${msg ?? ''}\n       got      ${A}\n       expected ${B}`);
};
const ok = (c, msg) => { if (!c) throw new Error(msg ?? 'expected true'); };
const st = (o = {}) => ({ ch: { ...DEF_CH, ...o.ch }, fe: { ...DEF_FE, ...o.fe },
                          dr: { ...DEF_DR, ...o.dr } });
const MECH = { arbBalMode: 'mech' };
const D = { ch: DEF_CH, fe: DEF_FE, dr: DEF_DR };

section('coverage');
t('every SECTION_KEYS section is in SECTION_VIS', () => {
  const keys = JSON.parse(slice('const SECTION_KEYS=', ';').replace('const SECTION_KEYS=', '').replace(/'/g, '"'));
  eq(keys.filter(k => !SECTION_VIS.some(s => s.key === k)), []);
});
t('every listed field exists in its DEF_* object', () => {
  const bad = SECTION_VIS.filter(s => s.fields).flatMap(s =>
    sectionKeysOf(s.key).filter(k => !(k in D[s.fields[0]])).map(k => `${s.key}.${k}`));
  eq(bad, []);
});
t('no field is owned by two sections', () => {
  const seen = {}, dup = [];
  for (const s of SECTION_VIS) if (s.fields) for (const k of sectionKeysOf(s.key)) {
    const id = `${s.fields[0]}.${k}`; if (seen[id]) dup.push(id); seen[id] = 1;
  }
  eq(dup, []);
});
t('every Sec RESET goes through sectionDefaults', () => {
  const resets = src.match(/onReset=\{[^\n]*\}>/g) ?? [];
  ok(resets.length >= 8, `found only ${resets.length} onReset props`);
  eq(resets.filter(r => !/sectionDefaults\('\w+'\)/.test(r)), []);
});
t('sectionDefaults returns DEF values for exactly the owned keys', () => {
  eq(Object.keys(sectionDefaults('brakes')), ['brakeStock', 'brakeBiasShift', 'brakeCentre', 'brakeDecel', 'brakeEntryTarget']);
  eq(Object.keys(sectionDefaults('alignment')).filter(k => !k.startsWith('align')), []);
  eq(sectionDefaults('alignment').alignManual, false);
  eq(sectionDefaults('chassis'), DEF_CH);
});
t("DRIVETRAIN's defaults carry the AUTO split's nudge at 0 (on REC)", () => {
  eq(sectionDefaults('drivetrain').diffCenterOfs, 0);
});
t('every Sec passes its own key to secProps', () => {
  const secs = src.match(/<Sec title="[^"]+"[^\n]*/g) ?? [];
  // Nine: VISUALS left the sidebar for its own column / view, so it is no longer a <Sec>.
  ok(secs.length >= 9, `found only ${secs.length} Secs`);
  const keys = secs.map(l => (l.match(/secProps\('(\w+)'\)/) ?? [])[1]);
  eq(keys.filter(k => !k || !SECTION_VIS.some(s => s.key === k)), []);
});

section('sectionChanged');
t('defaults: nothing changed in any section or tier', () => {
  for (const tier of ['intermediate', 'pro'])
    eq(SECTION_VIS.filter(s => sectionChanged(s.key, st(MECH), tier)).map(s => s.key), [], tier);
});
t("the AWD split counts only in the mode that applies it", () => {
  ok(!sectionChanged('drivetrain', st({ dr: { diffCenter: 30 } }), 'pro'), "AUTO: MANUAL's stored split counted");
  ok(sectionChanged('drivetrain', st({ dr: { diffCenterOfs: 3 } }), 'pro'), 'AUTO: a nudge not seen');
});
t('a change in each fielded section is seen', () => {
  ok(sectionChanged('chassis', st({ ch: { weight: 1400 } }), 'pro'), 'chassis');
  ok(sectionChanged('build', st({ dr: { buildType: 'race' } }), 'pro'), 'build');
  ok(sectionChanged('alignment', st({ dr: { alignOfsToeF: -0.2 } }), 'intermediate'), 'alignment offset');
  ok(sectionChanged('arb', st({ fe: { arbBias: 5 } }), 'pro'), 'arb');
  ok(sectionChanged('ride', st({ fe: { rideStiffness: 2.5 } }), 'pro'), 'ride');
  ok(sectionChanged('dampers', st({ fe: { dampingBias: 5 } }), 'pro'), 'dampers');
  ok(sectionChanged('drivetrain', st({ dr: { diffType: 'race' } }), 'pro'), 'drivetrain');
});
t('a change in another section does not leak', () => {
  ok(!sectionChanged('ride', st({ fe: { arbBias: 5 } }), 'pro'));
  ok(!sectionChanged('brakes', st({ dr: { diffType: 'race' } }), 'pro'));
});
t('BALANCE counts only while something solves toward the target', () => {
  const fe = { arbBalTargetMode: 'abs', arbBalAbs: 0.55 };
  ok(!sectionChanged('balance', st({ fe }), 'pro'), 'weight mode: target unused');
  ok(sectionChanged('balance', st({ fe: { ...fe, ...MECH } }), 'pro'), 'mech mode');
  ok(!sectionChanged('balance', st({ fe: { ...fe, ...MECH, arbMode: 'man' } }), 'pro'), 'manual ARBs');
  ok(sectionChanged('balance', st({ fe: { ...fe, rearHzMode: 'mech' } }), 'pro'), 'MECH rear Hz');
});
t('below PRO, BRAKES counts only the shift', () => {
  const centre = st({ dr: { brakeCentre: 'entry' } });
  ok(sectionChanged('brakes', centre, 'pro'), 'PRO sees the centre');
  ok(!sectionChanged('brakes', centre, 'intermediate'), 'INT ignores the centre');
  ok(sectionChanged('brakes', st({ dr: { brakeBiasShift: 2 } }), 'intermediate'), 'INT sees the shift');
});
t('ALIGNMENT counts the MANUAL values or the offsets, whichever is in use', () => {
  ok(!sectionChanged('alignment', st({ dr: { alignManCamberF: -3 } }), 'pro'), 'MANUAL value while AUTO');
  ok(sectionChanged('alignment', st({ dr: { alignManual: true } }), 'pro'), 'MANUAL itself');
  ok(sectionChanged('alignment', st({ dr: { alignManual: true, alignManToeF: 0.5 } }), 'pro'), 'MANUAL value while MANUAL');
  ok(!sectionChanged('alignment', st({ dr: { alignManCaster: 6 } }), 'intermediate'), 'MANUAL value, AUTO in use');
});
t('sections with no fields never count', () => {
  ok(!sectionChanged('visuals', st({ ch: { weight: 1 } }), 'pro'), 'visuals');
});

section('HIDE_ITEMS against the render');
// Every id the render hands to Hide (id="…") or to OutRow / Card / Sec (hid="…"), plus the
// dynamic ones, which are written as quoted literals ('out.arbF') next to their call.
const literalIds = new Set([...src.matchAll(/\b(?:id|hid)="([a-zA-Z]+\.[a-zA-Z.]+|tbDna|tbCheck)"/g)].map(m => m[1]));
const tableSrc = slice('const HIDE_ITEMS=[', '\n];');
const renderSrc = src.replace(tableSrc, '');
t('ids are unique across SECTION_VIS and HIDE_ITEMS', () => {
  const all = [...SECTION_VIS.map(s => s.key), ...HIDE_ITEMS.map(i => i.id)];
  eq(all.filter((k, i) => all.indexOf(k) !== i), []);
});
t('every <Hide id> / hid= literal in the render is listed', () => {
  eq([...literalIds].filter(id => !HIDE_ITEMS.some(i => i.id === id)), []);
});
t('every HIDE_ITEMS id is used by the render', () => {
  eq(HIDE_ITEMS.map(i => i.id).filter(id => !renderSrc.includes(`"${id}"`) && !renderSrc.includes(`'${id}'`)), []);
});
t('every item names a real section, or toolbar / output / bar', () => {
  eq(HIDE_ITEMS.filter(i => !['toolbar', 'output', 'bar'].includes(i.sec) && !SECTION_VIS.some(s => s.key === i.sec))
    .map(i => i.id), []);
});
t('an item renders only in tiers its section does', () => {
  eq(HIDE_ITEMS.filter(i => i.tiers && SECTION_VIS.some(s => s.key === i.sec)
    && i.tiers.some(tier => !SECTION_VIS.find(s => s.key === i.sec).tiers.includes(tier))).map(i => i.id), []);
});
t('every item field exists, and is its own section\'s or no section\'s', () => {
  const owner = {};
  for (const s of SECTION_VIS) if (s.fields) for (const k of sectionKeysOf(s.key)) owner[`${s.fields[0]}.${k}`] = s.key;
  const bad = HIDE_ITEMS.filter(i => i.fields).flatMap(i => i.fields[1].filter(k => {
    const id = `${i.fields[0]}.${k}`;
    return !(k in D[i.fields[0]]) || (owner[id] && owner[id] !== i.sec);
  }).map(k => `${i.id}:${k}`));
  eq(bad, []);
});
t('output, bar and toolbar items carry no fields', () => {
  eq(HIDE_ITEMS.filter(i => ['toolbar', 'output', 'bar'].includes(i.sec) && i.fields).map(i => i.id), []);
});

// Retired hide ids (HIDE_RETIRED): a stored layout may still hold one, so none is ever reused.
// The DIFFERENTIAL card's RECOMMENDED diff-type and centre-split boxes left the output: their ids
// are retired, and a layout that hid one drops it on repair (the thing it hid is gone).
t('retired hide ids: never a HIDE_ITEMS id, never a guide spot, dropped on repair', () => {
  ok(Array.isArray(HIDE_RETIRED), 'HIDE_RETIRED is not an array');
  for (const id of ['out.diff.rec', 'out.diff.recCenter']) ok(HIDE_RETIRED.includes(id), `${id} is not retired`);
  for (const id of HIDE_RETIRED) ok(!HIDE_BY_ID[id], `${id} is retired but still a HIDE_ITEMS row`);
  for (const [mode, steps] of Object.entries(TUTORIALS))
    for (const [i, st] of (Array.isArray(steps) ? steps : []).entries())
      for (const id of st.spot ?? []) ok(!HIDE_RETIRED.includes(id), `${mode} step ${i + 1} spots retired ${id}`);
  const r = repairLayouts({ layouts: [{ id: 'a', name: 'A', hidden: ['arb', 'out.diff.rec', 'out.diff.recCenter'] }] });
  eq(r.layouts[0].hidden, ['arb']);
});

section('hiddenChangedIn');
t('nothing hidden, or everything at its default: nothing counts', () => {
  const all = HIDE_ITEMS.map(i => i.id);
  for (const sec of SECTION_VIS.map(s => s.key)) {
    eq(hiddenChangedIn(sec, [], st({ fe: { arbBias: 9 } }), 'pro'), [], sec);
    eq(hiddenChangedIn(sec, all, st(MECH), 'pro'), [], sec + ' at defaults');
  }
});
t('a hidden control that differs is counted, a shown one is not', () => {
  const s = st({ fe: { arbBias: 9, dampingBias: 4 } });
  eq(hiddenChangedIn('arb', ['arb.bias'], s, 'intermediate'), ['arb.bias']);
  eq(hiddenChangedIn('arb', ['arb.mode'], s, 'intermediate'), []);
  eq(hiddenChangedIn('dampers', ['arb.bias'], s, 'intermediate'), [], 'wrong section');
});
t('live(): a control that only applies in another mode does not count', () => {
  const zeta = st({ fe: { reboundZeta: 90 } });
  eq(hiddenChangedIn('dampers', ['dampers.reboundZeta'], zeta, 'pro'), ['dampers.reboundZeta']);
  eq(hiddenChangedIn('dampers', ['dampers.reboundZeta'], st({ fe: { reboundZeta: 90, dampCharMode: 'settle' } }), 'pro'), []);
  const cg = { ch: { cgHeight: 0.6, rideHeightF: 0.13, rideHeightR: 0.12 } };
  eq(hiddenChangedIn('chassis', ['chassis.cgHeight'], st(cg), 'pro'), [], 'computed from ride height');
  eq(hiddenChangedIn('chassis', ['chassis.cgHeight'], st({ ch: { cgHeight: 0.6 } }), 'pro'), ['chassis.cgHeight'], 'no ride heights: CG Height is in force');
  eq(hiddenChangedIn('chassis', ['chassis.cgHeight'], st({ ch: { ...cg.ch, useRideHeightCG: false } }), 'pro'), ['chassis.cgHeight']);
});
t('section gates still apply: BALANCE and below-PRO BRAKES', () => {
  const abs = { arbBalTargetMode: 'abs', arbBalAbs: 0.55 };
  eq(hiddenChangedIn('balance', ['balance.targetAbs'], st({ fe: abs }), 'pro'), [], 'nothing solves toward it');
  eq(hiddenChangedIn('balance', ['balance.targetAbs'], st({ fe: { ...abs, ...MECH } }), 'pro'), ['balance.targetAbs']);
  eq(hiddenChangedIn('brakes', ['brakes.centre'], st({ dr: { brakeCentre: 'grip' } }), 'intermediate'), [], 'PRO-only item');
  eq(hiddenChangedIn('brakes', ['brakes.bias'], st({ dr: { brakeBiasShift: 3 } }), 'intermediate'), ['brakes.bias']);
});

section('repairHidden');
t('junk input repairs to empty lists', () => {
  for (const v of [undefined, null, 5, 'x', [], { pro: 'arb' }])
    eq(repairHidden(v), { intermediate: [], pro: [] }, JSON.stringify(v));
});
t('unknown ids are dropped, duplicates collapse', () => {
  eq(repairHidden({ pro: ['arb', 'ghost', 'arb.ghost', 'arb.bias', 'arb.bias', 7], intermediate: [] }).pro, ['arb', 'arb.bias']);
});
t('PRO-only sections and items are dropped from the INT list', () => {
  eq(repairHidden({ intermediate: ['balance', 'alignment', 'ride', 'chassis.wheelbase', 'bar.phase', 'chassis.weight'],
                    pro: ['balance', 'chassis.wheelbase'] }),
     { intermediate: ['alignment', 'ride', 'chassis.weight'], pro: ['balance', 'chassis.wheelbase'] });
});
t('lists stored before HIDE_ITEMS still load', () => {
  eq(repairHidden({ intermediate: ['tbCheck', 'visuals'], pro: ['tbCheck', 'dampers'] }),
     { intermediate: ['tbCheck', 'visuals'], pro: ['tbCheck', 'dampers'] });
});
t('a stored list holding the retired DNA ids drops them', () => {
  ok(HIDE_RETIRED.includes('tbDna') && HIDE_RETIRED.includes('visuals.dna'), 'not retired');
  eq(repairHidden({ pro: ['tbDna', 'visuals.dna', 'dampers'] }).pro, ['dampers']);
});
t('no beginner list is kept', () => {
  ok(!('beginner' in repairHidden({ beginner: ['arb'] })));
});

section('heldFields (HOLD)');
const NONE = { ch: [], fe: [], dr: [] };
t('nothing hidden holds nothing', () => {
  eq(heldFields([], 'pro'), NONE);
  eq(heldFields(undefined, 'pro'), NONE);
});
t('a hidden ARB section holds its own fields and its items\', MAN values included', () => {
  const h = heldFields(['arb'], 'pro');
  for (const k of ['arbMode', 'arbBias', 'arbManF', 'arbManR', 'springShareAuto']) ok(h.fe.includes(k), k);
  eq([h.ch, h.dr], [[], []]);
});
t('a hidden item holds exactly its fields', () => {
  eq(heldFields(['brakes.bias'], 'intermediate'), { ...NONE, dr: ['brakeBiasShift'] });
  eq(heldFields(['chassis.tyres'], 'pro'), { ...NONE, ch: ['tyreF', 'tyreR'] });
});
t('output, bar, toolbar and VISUALS parts hold nothing', () => {
  eq(heldFields(['out.card.arb', 'out.arbF', 'bar.stack', 'tbDna', 'visuals', 'visuals.q.ride'], 'pro'), NONE);
});
t('a hidden section holds its PRO-only items\' extra fields only in PRO', () => {
  // springShareAuto belongs to no section's RESET, only to PRO's arb.springShare item.
  ok(heldFields(['arb'], 'pro').fe.includes('springShareAuto'), 'PRO');
  ok(!heldFields(['arb'], 'intermediate').fe.includes('springShareAuto'), 'INT');
});
t('keys are listed once', () => {
  eq(heldFields(['align.mode', 'align.ofsToeF', 'alignment'], 'pro').dr.filter(k => k === 'alignManual' || k === 'alignOfsToeF').length, 2);
});

section('tutorial spots');
const TIERS = ['beginner', 'intermediate', 'pro'];
const markIds = SPOT_MARKS.map(m => m.id);
const HIDE_IDS = HIDE_ITEMS.map(i => i.id);
// Where an id renders: an item's own tiers, else its sidebar section's, else (output, bar,
// toolbar, and every spot mark) every tier.
const tiersOf = id => {
  const it = HIDE_ITEMS.find(i => i.id === id);
  return it?.tiers ?? SECTION_VIS.find(s => s.key === it?.sec)?.tiers ?? TIERS;
};
const steps = Object.entries(TUTORIALS).flatMap(([g, list]) => list.map(s => ({ g, ...s })));
// A step's wording for the damper pill is held to the same rules as the step.
steps.push(...steps.filter(s => s.pill).map(s => ({ ...M.tutView(s, true), g: s.g })));
const spotted = steps.filter(s => s.spot);
t('spot marks are unique and share no id with HIDE_ITEMS or SECTION_VIS', () => {
  const all = [...SECTION_VIS.map(s => s.key), ...HIDE_IDS, ...markIds];
  eq(all.filter((k, i) => all.indexOf(k) !== i), []);
});
t('every data-spot literal is a mark, and every mark is drawn', () => {
  // data-spot="…" on an element, or spot="…" on a MenuItem / MenuButton, which draws it as data-spot. Not data-flag-spot, FLAGS' own marks.
  const drawn = new Set([...src.matchAll(/(?:data-spot|(?<![\w-])spot)="([a-zA-Z]+\.[a-zA-Z.]+)"/g)].map(m => m[1]));
  eq([...drawn].filter(id => !markIds.includes(id)), [], 'drawn, not listed');
  eq(markIds.filter(id => !drawn.has(id)), [], 'listed, not drawn');
});
t('every spot id is a HIDE_ITEMS id or a spot mark', () => {
  eq(spotted.flatMap(s => s.spot.filter(id => !HIDE_IDS.includes(id) && !markIds.includes(id))
    .map(id => `${s.g}/${s.title}: ${id}`)), []);
});
t('every spot mark is used by some step', () => {
  eq(markIds.filter(id => !spotted.some(s => s.spot.includes(id))), []);
});
t('a guide step on a control MANUAL hides says so, and one on the Balance Target says what still solves', () => {
  const at = fe => ({ ch: DEF_CH, dr: DEF_DR, fe: { ...DEF_FE, ...fe } });
  const man = { rideStiffMode: 'man', rideManF: 400, rideManR: 300, dampCharMode: 'man', rebManF: 6, rebManR: 4, dampingMode: 'man', bumpManF: 3.6, bumpManR: 2.4 };
  const live = (id, st) => { const it = HIDE_ITEMS.find(i => i.id === id); return !!it && (it.live?.(st) ?? true); };
  const gone = spotted.filter(s => s.g !== 'beginner' && s.spot.some(id => live(id, at({})) && !live(id, at(man))));
  eq(gone.map(s => s.title), ['Ride Ref & Rear Hz', 'Dampers', 'RIDE BALANCE MECH']);
  eq(gone.filter(s => !/MANUAL/.test(s.absent?.text ?? '')).map(s => s.title), []);
  eq(steps.filter(s => /CO-SOLVE/.test(s.absent?.text ?? '') && !/MANUAL springs/.test(s.absent.text)).map(s => s.title), []);
});
t('SEC_ZONE covers every item section, and every zone exists', () => {
  eq([...new Set(HIDE_ITEMS.map(i => i.sec))].filter(s => !SEC_ZONE[s]), [], 'unmapped sections');
  const zones = [...Object.values(SEC_ZONE), ...SPOT_MARKS.map(m => m.zone)];
  eq([...new Set(zones)].filter(z => !src.includes(`id="zone-${z}"`)), [], 'no such zone');
});
t('each spot sits in a zone its step focuses (the balance guide: the bar)', () => {
  eq(spotted.flatMap(s => s.spot.filter(id => !(s.g === 'balance' ? ['balance-bar'] : s.focus ?? []).includes(spotZone(id)))
    .map(id => `${s.g}/${s.title}: ${id} in ${spotZone(id)}`)), []);
});
// The Layouts guide opens from the LAYOUT panel, and the VISUALS guide from VISUALS: INT and PRO have both.
t('a tier guide spots only what renders in its tier', () => {
  // The VISUALS guide runs in INT and PRO; a card that needs PRO shows only there.
  const tierOf = s => s.g === 'layout' ? 'intermediate'
    : s.g === 'visuals' ? (s.need?.includes('pro') ? 'pro' : 'intermediate') : s.g;
  eq(spotted.filter(s => s.g !== 'balance').flatMap(s => s.spot.filter(id => !tiersOf(id).includes(tierOf(s)))
    .map(id => `${s.g}/${s.title}: ${id}`)), []);
});
t('every balance-guide spot list holds something every tier renders', () => {
  eq(spotted.filter(s => s.g === 'balance' && !s.spot.some(id => tiersOf(id).length === TIERS.length))
    .map(s => s.title), []);
});
t('spotCss: no spot, no stylesheet', () => {
  eq(spotCss(undefined, ['arb']), '');
  eq(spotCss([], ['arb']), '');
});
t('spotCss: lights every id and dims each focused zone, only where a spot is', () => {
  const css = spotCss(['arb.bias', 'visuals.q.ride'], ['arb', 'visuals']);
  for (const id of ['arb.bias', 'visuals.q.ride'])
    ok(css.includes(`[data-hid="${id}"]`) && css.includes(`[data-spot="${id}"]`), id);
  const dims = css.split('\n').filter(l => l.includes('opacity'));
  eq(dims.map(l => l.match(/^#zone-([\w-]+):has\(/)?.[1]), ['arb', 'visuals']);
});

section('visuals guide');
const VG = TUTORIALS.visuals ?? [];
const vgTitles = st => { const sh = visGuideShown(VG, st); return VG.filter((_, i) => sh[i]).map(s => s.title); };
const INT_BEAM = { uiMode: 'intermediate', physMode: true, rh: false };
const PRO_FORZA = { uiMode: 'pro', physMode: false, rh: true };
t('visuals guide: 15 cards, every one focuses visuals', () => {
  eq(VG.length, 15);
  eq(VG.filter(s => JSON.stringify(s.focus) !== '["visuals"]').map(s => s.title), []);
});
t('visuals guide: PRO Forza with CG sees all 15', () => eq(vgTitles(PRO_FORZA).length, 15));
t('visuals guide: INT BeamNG, no CG sees 8', () =>
  eq(vgTitles(INT_BEAM), ['VISUALS', 'Which Way Will It Lean?', 'ROLL SPLIT', 'ARB Track & Rings',
    'How Does It Ride?', 'Hz & Damping Tracks', 'DYNAMICS', 'Will It Bottom Out?']));
t('visuals guide: ride heights add SAG vs LOAD and LANDING', () =>
  eq(vgTitles({ ...INT_BEAM, rh: true }).slice(-2), ['SAG vs LOAD', 'LANDING']));
t('visuals guide: DNA MATCH is gone with Vehicle DNA', () =>
  eq(VG.some(s => s.title === 'DNA MATCH' || (s.need ?? []).includes('dna')), false));
t('visuals guide: every visQ is a VIS_KEYS key, and the step spots its own group', () =>
  eq(VG.filter(s => s.visQ && (!VIS_KEYS.includes(s.visQ) || !s.spot?.every(id => id.startsWith(
    { visLean: 'visuals.q.lean', visGrip: 'visuals.q.grip', visRide: 'visuals.q.ride',
      visBottom: 'visuals.q.bottom', visTyre: 'visuals.q.tyre' }[s.visQ])))).map(s => s.title), []));
t('tier guides point to the VISUALS guide, not explain it', () => {
  const byTitle = (g, x) => TUTORIALS[g].find(s => s.title === x);
  eq(byTitle('intermediate', 'VISUALS')?.spot, ['vis.guide']);
  eq(byTitle('intermediate', 'ARB Bias')?.spot, ['arb.bias']);
  eq(byTitle('intermediate', 'ARB Bias & Visuals'), undefined);
  ok(byTitle('pro', 'Where the Grip Goes')?.spot.includes('vis.guide'));
});
// Review fixes: under RIDE REF. SHARED the LANDING drop is the axles' average, not one axle's; and the
// section tracking sits out while the guide runs, so cards say so rather than invite a try.
t('visuals guide: the LANDING card covers RIDE REF. SHARED', () =>
  ok(/SHARED/.test(VG.find(s => s.title === 'LANDING')?.body ?? '')));
t('visuals guide: cards that describe section tracking say it waits for the guide to close', () =>
  eq(VG.filter(s => /opening (a sidebar section|BRAKES)/i.test(s.body) && !/(after|once|outside) this guide/i.test(s.body))
    .map(s => s.title), []));
t('stepOver: skips hidden steps both ways, stays put at either end', () => {
  const sh = [true, false, false, true, false];
  eq(stepOver(sh, 0, 1), 3); eq(stepOver(sh, 3, -1), 0);
  eq(stepOver(sh, 3, 1), 3); eq(stepOver(sh, 0, -1), 0);
});

section('tutorial resume points');
const titleAt = (m, i) => TUTORIALS[m][i]?.title;
t('step titles are unique within each guide', () => {
  for (const [g, list] of Object.entries(TUTORIALS)) {
    const ts = list.map(s => s.title);
    eq(ts.filter((x, i) => ts.indexOf(x) !== i), [], g);
  }
});
// The guide revamp merged or retired these _v1 steps (PRO's Alignment Mode had moved to INT before).
t('the _v1 titles no longer in their guide are the retired ones', () => {
  eq(Object.entries(TUT_V1_TITLES).flatMap(([m, ts]) => ts.filter(x => !TUTORIALS[m].some(s => s.title === x))
    .map(x => `${m}: ${x}`)), ['beginner: Choose Your Units', 'beginner: Ride Stiffness', 'beginner: Character', 'beginner: Output Toolbar', 'intermediate: Chassis', 'intermediate: Build Type',
    'intermediate: Diff Type', 'intermediate: Corner Exit & Entry', 'intermediate: VISUALS Card',
    'intermediate: Reading the Results', 'intermediate: Output Toolbar', 'intermediate: Garage',
    'intermediate: Organizing & Searching', 'intermediate: Sharing & Backup', 'pro: Calibrating Natural Balance',
    'pro: Calibrating ARB Scale', 'pro: Alignment Mode', 'pro: Output Panel & Tune Check', 'pro: Vehicle DNA']);
});
t('_v1 indices convert to the same step by title, or the next _v1 step still there', () => {
  // _v1 counted BEG Output Toolbar as 11, INT Ride Ref & Rear Hz as 5 and Reading the Results as
  // 13, PRO Calibrating ARB Scale as 3 and Load Transfer (now Where the Grip Goes) as 12.
  const v2 = tutProgressFromV1({ beginner: 11, intermediate: 5, pro: 12 });
  const at = (m, t) => ({ title: t, step: TUTORIALS[m].findIndex(s => s.title === t) });
  eq(v2.beginner, at('beginner', 'Saving Your Own'));
  eq(v2.intermediate, at('intermediate', 'Ride Ref & Rear Hz'));
  eq(v2.pro, at('pro', 'Where the Grip Goes'));
  // Renamed since _v1, so TUT_V1_TITLES carries the new title: INT's ARB Bias (& Visuals) was 4.
  eq(tutProgressFromV1({ intermediate: 4 }).intermediate, at('intermediate', 'ARB Bias'));
  eq(tutProgressFromV1({ pro: 3 }).pro, at('pro', 'Mech Balance Target'));
  // Every INT step from Reading the Results on has gone: the last step.
  eq(tutProgressFromV1({ intermediate: 13 }).intermediate, at('intermediate', TUTORIALS.intermediate.at(-1).title));
  // PRO's Alignment Mode (6) moved to INT: resume at the next PRO step that _v1 had.
  eq(tutProgressFromV1({ pro: 6 }).pro, at('pro', 'PRO ARB Balance Modes'));
});
t('_v1 junk, zero or nothing converts to nothing to resume; too far clamps', () => {
  for (const v of [null, undefined, 'x', { beginner: 0 }, { beginner: -3, pro: 'a' }])
    eq(tutProgressFromV1(v), DEF_TUT_PROGRESS, JSON.stringify(v));
  eq(tutProgressFromV1({ pro: 999 }).pro.title, titleAt('pro', TUTORIALS.pro.length - 1));
});
t('resume finds the title wherever it moved, else the clamped index', () => {
  eq(tutResumeStep('intermediate', { title: 'Dampers', step: 3 }), TUTORIALS.intermediate.findIndex(s => s.title === 'Dampers'));
  eq(tutResumeStep('pro', { title: 'A step since removed', step: 7 }), 7);
  eq(tutResumeStep('pro', { title: 'A step since removed', step: 99 }), TUTORIALS.pro.length - 1);
  eq(tutResumeStep('beginner', null), 0);
});
t('repairTutProgress keeps well-formed saves only', () => {
  eq(repairTutProgress({ beginner: { title: 'Balance', step: 7 }, intermediate: 5, pro: { title: 3, step: 2 } }),
     { beginner: { title: 'Balance', step: 7 }, intermediate: null, pro: null });
  eq(repairTutProgress(null), DEF_TUT_PROGRESS);
});

section('layouts');
t('every HIDE_ITEMS row has a label and valid games', () => {
  eq(HIDE_ITEMS.filter(i => typeof i.label !== 'string' || !i.label.trim()).map(i => i.id), [], 'no label');
  eq(HIDE_ITEMS.filter(i => i.games && (!i.games.length || i.games.some(g => !LAYOUT_GAMES.includes(g)))).map(i => i.id), [], 'bad games');
});
t('labels are unique within a section', () => {
  const seen = new Set(), dup = [];
  for (const i of HIDE_ITEMS) { const k = i.sec + '|' + i.label + '|' + (i.tiers ?? []).join() + '|' + (i.games ?? []).join(); if (seen.has(k)) dup.push(i.id); seen.add(k); }
  eq(dup, []);
});
t('a part of another game does not apply here', () => {
  ok(hideIdApplies('out.card.springs', 'pro', 'horizon'));
  ok(!hideIdApplies('out.card.springs', 'pro', 'beamng'));
  ok(hideIdApplies('out.card.suspF', 'intermediate', 'beamng'));
  ok(!hideIdApplies('balance', 'intermediate', 'horizon'), 'PRO-only section');
  ok(hideIdApplies('arb.bias', 'intermediate', 'beamng'), 'every game');
});
t('junk repairs to an INT and a PRO layout, each tier on its own', () => {
  for (const v of [undefined, null, 5, 'x', [], { layouts: 'no' }, { layouts: [null, 3] }]) {
    const r = repairLayouts(v);
    eq(r.layouts.map(l => [l.id, l.name, l.hidden, l.held]), [['int', 'INT', [], []], ['pro', 'PRO', [], []]], JSON.stringify(v));
    eq(r.assign, { intermediate: { horizon: 'int', motorsport: 'int', beamng: 'int' }, pro: { horizon: 'pro', motorsport: 'pro', beamng: 'pro' } });
  }
});
t('repair drops unknown ids, fixes ids and names, keeps valid assignments', () => {
  const r = repairLayouts({ layouts: [
    { id: 'a', name: '  Track   day ', hidden: ['arb', 'ghost', 'arb', 7, 'out.card.suspF'], persist: true },
    { id: 'a', name: '', hidden: 'x' },
    { id: 'bad id!', name: 'x'.repeat(40) } ],
    assign: { intermediate: { horizon: 'a', beamng: 'gone' }, pro: { motorsport: 'a' } } });
  const { order, startOpen, noChip, pins, outOrder, figs, modeNotes, marks, ...rest } = r.layouts[0];
  eq(rest, { id: 'a', name: 'Track day', hidden: ['arb', 'out.card.suspF'], held: ['arb'] }, 'PERSIST on: what it hid that can be held is held');
  ok(r.layouts[1].id !== 'a' && r.layouts[1].name === 'LAYOUT 2' && r.layouts[1].hidden.length === 0, 'duplicate id renewed, blank name filled');
  ok(/^[\w-]+$/.test(r.layouts[2].id) && r.layouts[2].name.length === LAYOUT_NAME_MAX, 'bad id renewed, long name cut');
  eq(r.assign.intermediate, { horizon: 'a', motorsport: 'a', beamng: 'a' }, 'no int/pro layout: falls back to the first');
  eq(r.assign.pro.motorsport, 'a');
});
t('section order, start-open and chips repair to known sections', () => {
  eq(LAYOUT_SECS, SECTION_VIS.map(s => s.key).filter(k => k !== 'visuals'), 'every sidebar section, in SECTION_VIS order');
  const r = repairLayouts({ layouts: [{ id: 'a', name: 'A', order: ['ride', 'ghost', 'chassis', 'ride', 'visuals', 7],
    startOpen: ['ride', 'ride', 'visuals', 'nope'], noChip: 'x' }] }).layouts[0];
  ok(r.order.indexOf('ride') < r.order.indexOf('chassis'), 'kept keys keep their order');
  eq(r.order.slice(0, 2), ['mine', 'ride'], 'MY CONTROLS, which has no default predecessor, goes first');
  eq([...r.order].sort(), [...LAYOUT_SECS].sort(), 'every section exactly once');
  eq(r.startOpen, ['ride']); eq(r.noChip, []);
});
t('a section missing from a stored order goes back after its default predecessor', () => {
  const without = LAYOUT_SECS.filter(k => k !== 'dampers').reverse();
  const r = repairLayouts({ layouts: [{ id: 'a', name: 'A', order: without }] }).layouts[0].order;
  eq(r.indexOf('dampers'), r.indexOf('ride') + 1);
  eq(repairLayouts({ layouts: [{ id: 'a', name: 'A', order: ['brakes'] }] }).layouts[0].order.slice(0, 2), ['mine', 'chassis'], 'no predecessor: first');
});
t('the render draws every orderable section from secEl, once', () => {
  const map = slice('{(()=>{const secEl={', 'return sidebarOrder.map(');
  const keys = [...map.matchAll(/^ {10}(\w+):<>$/gm)].map(m => m[1]);
  eq(keys, LAYOUT_SECS, 'secEl keys, in default order');
  for (const k of LAYOUT_SECS) {
    const z = SEC_ZONE[k], i = map.indexOf(`\n          ${k}:<>`), j = map.indexOf('\n          </>,', i);
    ok(map.slice(i, j).includes(`id="zone-${z}"`), `${k}'s block holds zone-${z}`);
  }
});
t('junk order repairs to the default', () => {
  for (const o of [undefined, null, 'x', [], [1, 2]])
    eq(repairLayouts({ layouts: [{ id: 'a', name: 'A', order: o }] }).layouts[0].order, LAYOUT_SECS, JSON.stringify(o));
});
t('pins keep sidebar controls only, once each, in order', () => {
  const r = repairLayouts({ layouts: [{ id: 'a', name: 'A',
    pins: ['arb.bias', 'out.card.springs', 'tbDna', 'visuals.q.ride', 'bar.stack', 'arb', 'ghost', 'ride.ref', 'arb.bias', 3] }] }).layouts[0];
  eq(r.pins, ['arb.bias', 'ride.ref']);
  eq(repairLayouts({ layouts: [{ id: 'a', name: 'A', pins: 'x' }] }).layouts[0].pins, []);
});
t('a PERSIST-on layout migrates to held, less its pins; a stored held list wins', () => {
  const r = repairLayouts({ layouts: [
    { id: 'a', name: 'A', persist: true, hidden: ['arb', 'arb.bias', 'out.card.arb', 'visuals', 'tbDna', 'arb.mode:man', 'mine'], pins: ['arb.bias'] },
    { id: 'b', name: 'B', persist: false, hidden: ['arb'] },
    { id: 'c', name: 'C', persist: true, hidden: ['arb'], held: ['brakes.bias', 'ghost', 'out.arbF', 'brakes.bias', 'mine', 'dampers.table'] }] }).layouts;
  eq(r[0].held, ['arb'], 'pins, output, VISUALS, ⋯ items, choices and MY CONTROLS are not held');
  eq(r[1].held, []);
  eq(r[2].held, ['brakes.bias'], 'read-outs with no setting are not holdable');
  ok(r.every(l => !('persist' in l)), 'the switch is dropped');
});
t('holdWarnings names a held, kept control whose mode the commit changed', () => {
  const kept = new Set(['fe.dampingBias']);
  const changed = new Map([['fe.dampBalMode', ['sync', 'standard']], ['fe.arbMode', ['auto', 'man']]]);
  eq(holdWarnings(['dampers.bias'], 'pro', kept, changed), [{ id: 'dampers.bias', dep: 'dampers.balMode', from: 'TIME SYNC', to: 'STANDARD' }]);
  eq(holdWarnings(['dampers'], 'pro', kept, changed).map(w => w.id), ['dampers.bias'], 'held with its section');
  eq(holdWarnings(['dampers.bias'], 'pro', new Set(), changed), [], 'not kept (the load agreed): no warning');
  eq(holdWarnings(['dampers.bias'], 'pro', kept, new Map()), [], 'mode unchanged');
  eq(holdWarnings(['align.ofsToeF'], 'pro', new Set(['dr.alignOfsToeF']), new Map([['dr.alignManual', [false, true]]]))[0],
     { id: 'align.ofsToeF', dep: 'align.mode', from: 'AUTO', to: 'MANUAL' }, 'an on/off mode in words');
  eq(holdWarnings(['align.ofsToeF'], 'pro', new Set(['dr.alignOfsToeF']), new Map([['dr.alignBase', ['baseline', 'drift']]]))[0],
     { id: 'align.ofsToeF', dep: 'align.base', from: 'BASELINE', to: 'DRIFT' }, 'the base the offset is measured from');
  // ALIGNMENT's mode is two fields: alignManual, and alignAuto (CORNER or TERRAIN) under it.
  eq(holdWarnings(['align.ofsToeF'], 'pro', new Set(['dr.alignOfsToeF']), new Map([['dr.alignAuto', ['terrain', 'corner']]]))[0],
     { id: 'align.ofsToeF', dep: 'align.mode', from: 'TERRAIN', to: 'AUTO' }, 'TERRAIN → AUTO, the second field');
  eq(holdWarnings(['align.restTarget'], 'pro', new Set(['dr.alignRestTarget']), new Map([['dr.alignAuto', ['terrain', 'corner']]])).length, 1,
     'a held Rest Camber warns when TERRAIN goes');
});
t('every HOLD_DEPS entry joins holdable controls to a mode with fields', () => {
  for (const [id, deps] of Object.entries(HOLD_DEPS)) {
    ok(holdable(id), id + ' holdable');
    for (const d of deps) ok(HIDE_BY_ID[d]?.fields && HIDE_BY_ID[d].sec === HIDE_BY_ID[id].sec, `${id} → ${d}`);
  }
  ok(!holdable('mine') && holdable('dampers') && !holdable('dampers.table') && !holdable('out.arbF'));
});
t('every ARB Stiffness value is held under its mode, so a load that changes the mode warns', () => {
  // The sizing controls are the ones each Stiffness Mode shows alone (HIDE_ITEMS' live, on arbMode).
  const ids = HIDE_ITEMS.filter(i => i.sec === 'arb' && i.live && /arbMode===/.test(String(i.live))).map(i => i.id);
  ok(ids.length >= 7, 'found ' + ids);
  for (const id of ids) ok(HOLD_DEPS[id]?.includes('arb.mode'), id + ' has no arb.mode in HOLD_DEPS');
  eq(holdWarnings(['arb.wheel'], 'pro', new Set(['fe.arbWheelMan']), new Map([['fe.arbMode', ['wheel', 'auto']]])),
     [{ id: 'arb.wheel', dep: 'arb.mode', from: '1-WHEEL %', to: 'AUTO' }]);
});
t('a hidden section whose only change is a pinned control leaves no stub', () => {
  const s = st({ fe: { arbBias: 9 } });
  ok(sectionChanged('arb', s, 'pro'));
  ok(!sectionChanged('arb', s, 'pro', ['arb.bias']));
  ok(sectionChanged('arb', st({ fe: { arbBias: 9, arbMode: 'man' } }), 'pro', ['arb.bias']), 'another change still counts');
});
t('MY CONTROLS is an empty section: no fields, no parts, never changed', () => {
  const m = SECTION_VIS.find(s => s.key === 'mine');
  ok(m && m.fields === null && LAYOUT_SECS[0] === 'mine');
  eq(HIDE_ITEMS.filter(i => i.sec === 'mine'), []);
  ok(!sectionChanged('mine', st({ fe: { arbBias: 9 } }), 'pro'));
});
t('repair caps the number of layouts', () => {
  const many = Array.from({ length: LAYOUT_MAX + 5 }, (_, i) => ({ id: 'l' + i, name: 'L' + i }));
  eq(repairLayouts({ layouts: many }).layouts.length, LAYOUT_MAX);
});
t('first load: the old per-tier lists and PERSIST become INT and PRO', () => {
  const store = { suspos_hidden_v1: JSON.stringify({ intermediate: ['brakes', 'balance'], pro: ['arb.mode'] }), suspos_persist_v1: 'true' };
  global.localStorage = { getItem: k => store[k] ?? null };
  try {
    const r = legacyLayouts();
    eq(r.layouts.map(({ id, name, hidden, held }) => ({ id, name, hidden, held })),
       [{ id: 'int', name: 'INT', hidden: ['brakes'], held: ['brakes'] }, { id: 'pro', name: 'PRO', hidden: ['arb.mode'], held: ['arb.mode'] }]);
    eq(r.layouts[0].order, LAYOUT_SECS, 'default order'); eq([r.layouts[0].startOpen, r.layouts[0].noChip], [[], []]);
    eq(r.assign.intermediate.beamng, 'int'); eq(r.assign.pro.horizon, 'pro');
    global.localStorage = { getItem: () => null };
    eq(legacyLayouts().layouts.map(l => l.hidden.length + ':' + l.held.length), ['0:0', '0:0'], 'nothing stored');
    global.localStorage = { getItem: () => '{not json' };
    eq(legacyLayouts().layouts.length, 2, 'unreadable storage');
  } finally { delete global.localStorage; }
});
t('first load: retired VISUALS ids in the old per-tier lists migrate, not drop', () => {
  // suspos_hidden_v1 predates layouts and is read once into them; repairHidden filtered by
  // hideIdValid first, so a chart hidden then came back. migrateVisHidden runs before the filter.
  const store = { suspos_hidden_v1: JSON.stringify({ intermediate: ['visuals.sag', 'arb'], pro: ['visuals.dynamics', 'visuals.grip.notes'] }) };
  global.localStorage = { getItem: k => store[k] ?? null };
  try {
    const r = legacyLayouts();
    eq(r.layouts[0].hidden, ['visuals.q.bottom.sag', 'arb']);
    eq(r.layouts[1].hidden, ['visuals.q.ride.dynamics', 'visuals.q.bottom.landing', 'visuals.q.grip.notes']);
  } finally { delete global.localStorage; }
});
t('import adds layouts under new ids, renames clashes, rejects other files', () => {
  const base = repairLayouts(undefined);
  eq(importLayouts(base, { foo: 1 }).err, 'Not a SUSP.OS layouts file.');
  eq(importLayouts(base, null).err, 'Not a SUSP.OS layouts file.');
  eq(typeof importLayouts(base, { kind: LAYOUT_FILE_KIND, layouts: [] }).err, 'string', 'empty file');
  const r = importLayouts(base, { kind: LAYOUT_FILE_KIND, version: 1, layouts: [{ id: 'int', name: 'INT', hidden: ['arb', 'ghost'] }, { name: 'Rally' }] });
  eq(r.n, 2);
  eq(r.store.layouts.map(l => l.name), ['INT', 'PRO', 'INT (2)', 'Rally']);
  ok(r.store.layouts[2].id !== 'int', 'new id');
  eq(r.store.layouts[2].hidden, ['arb']);
  eq(r.store.assign, base.assign, 'assigns nothing');
});
t('import stops at the cap', () => {
  const full = repairLayouts({ layouts: Array.from({ length: LAYOUT_MAX }, (_, i) => ({ id: 'l' + i, name: 'L' + i })) });
  ok(/already have/.test(importLayouts(full, { kind: LAYOUT_FILE_KIND, layouts: [{ name: 'X' }] }).err));
  const one = repairLayouts({ layouts: Array.from({ length: LAYOUT_MAX - 1 }, (_, i) => ({ id: 'l' + i, name: 'L' + i })) });
  const r = importLayouts(one, { kind: LAYOUT_FILE_KIND, layouts: [{ name: 'X' }, { name: 'Y' }] });
  eq([r.n, r.skipped, r.store.layouts.length], [1, 1, LAYOUT_MAX]);
});

section('hidden choices and VISUALS parts');
t('HIDE_OPTS: every control is a HIDE_ITEMS row; values unique; gates valid', () => {
  for (const [id, os] of Object.entries(HIDE_OPTS)) {
    ok(HIDE_ITEMS.some(i => i.id === id), id + ' is not a HIDE_ITEMS id');
    eq(new Set(os.map(o => o[0])).size, os.length, id + ' duplicate value');
    for (const o of os) {
      ok(typeof o[1] === 'string' && o[1].trim(), `${id}:${o[0]} label`);
      ok(!String(o[0]).includes(':'), `${id}:${o[0]} value holds a colon`);
      for (const t of o[2]?.tiers ?? []) ok(['intermediate', 'pro'].includes(t), `${id}:${o[0]} tier ${t}`);
      for (const g of o[2]?.games ?? []) ok(LAYOUT_GAMES.includes(g), `${id}:${o[0]} game ${g}`);
    }
  }
});
// MODE_GUIDE: the picked option's line and the COMPARE section under every mode selector. Every
// choice the control offers must have a block with all five parts, so a choice added later fails
// here until it is written up. An option key may carry a variant after a dot ('weight.same'); its
// base is the choice. GUIDE_PENDING: an entry written ahead of the choice itself, as RACE's was
// before the RACE build. GUIDE_OWN: entries that are not HIDE_OPTS controls (BEG's Balance Mode,
// Spring Share's AUTO button); their choices are their own keys, each labelled, and the render must
// name them. GUIDE_NONE: HIDE_OPTS controls with no guide, on purpose.
const GUIDE_PENDING = {};
const GUIDE_OWN = { 'beg.balMode': 'guide="beg.balMode"', 'arb.springShare': 'gKey="arb.springShare"' };
const GUIDE_NONE = ['chassis.layout'];
const GUIDE_PARTS = ['line', 'pick', 'feel', 'use', 'avoid'];
t('MODE_GUIDE: every mode selector is covered (or listed as not), and the hand-drawn ones are drawn', () => {
  for (const id of Object.keys(HIDE_OPTS)) ok(id in MODE_GUIDE || GUIDE_NONE.includes(id), `${id} has no MODE_GUIDE entry`);
  for (const id of GUIDE_NONE) ok(!(id in MODE_GUIDE), `${id} is listed as unguided but has an entry`);
  for (const [id, needle] of Object.entries(GUIDE_OWN)) {
    ok(id in MODE_GUIDE, `${id} has no MODE_GUIDE entry`);
    ok(src.includes(needle), `${id}: the render never draws it (${needle})`);
  }
  for (const id of Object.keys(MODE_GUIDE)) ok(id in HIDE_OPTS || id in GUIDE_OWN, `${id} is neither a HIDE_OPTS control nor in GUIDE_OWN`);
  ok(!/\bMODE_INTENT\b|SPRING_SHARE_INTENT|DAMP_BAL_INTENT/.test(src), 'an old intent table is still referenced');
});
t('MODE_GUIDE: every choice has every part, tables line up', () => {
  for (const [id, g] of Object.entries(MODE_GUIDE)) {
    const own = id in GUIDE_OWN;
    const os = own ? Object.keys(g.options).map(k => [k]) : HIDE_OPTS[id];
    for (const f of ['decides', 'whyMode']) ok(typeof g[f] === 'string' && g[f].trim().length > 40, `${id}: ${f} missing or thin`);
    if (own) for (const [k, o] of Object.entries(g.options)) ok(typeof o.label === 'string' && o.label.trim(), `${id}:${k} needs a label (no HIDE_OPTS row names it)`);
    const vals = os.map(o => o[0]), keys = Object.keys(g.options), base = k => k.split('.')[0];
    for (const v of vals) ok(keys.some(k => base(k) === v), `${id}:${v} has no guide entry`);
    for (const k of keys) ok(vals.includes(base(k)) || (GUIDE_PENDING[id] ?? []).includes(base(k)), `${id}: entry ${k} is not one of its choices`);
    ok(keys.includes(g.def), `${id}: default ${g.def} is not an entry`);
    for (const [k, o] of Object.entries(g.options)) {
      for (const f of GUIDE_PARTS) ok(typeof o[f] === 'string' && o[f].trim().length > 20, `${id}:${k} has no ${f}`);
      ok(o.line.length <= 125, `${id}:${k} line is ${o.line.length} chars; keep it to two sidebar lines`);
      ok(!/^Pick this if/i.test(o.pick), `${id}:${k} pick repeats its own label`);
      if (k.includes('.')) ok(typeof o.label === 'string' && o.label.trim(), `${id}:${k} is a variant and needs its own label`);
    }
    ok(Array.isArray(g.cols) && g.cols.length >= 2, `${id}: table has no columns`);
    eq(Object.keys(g.rows).sort(), keys.slice().sort(), `${id}: table rows vs entries`);
    for (const [k, cells] of Object.entries(g.rows)) eq(cells.length, g.cols.length - 1, `${id}:${k} table row width`);
  }
});
t('MODE_GUIDE: the render passes Balance Mode its variant key, and BEG\'s Build its guide key', () => {
  ok(src.includes("guidePick={arbBalMode==='weight'?`weight.${fe.arbSplitOpposite?'opposite':'same'}`"), 'Balance Mode guidePick (WEIGHT)');
  ok(src.includes(":arbBalMode==='neutral'?`neutral.${fe.arbNeutralEqual?'equal':'cancel'}`:arbBalMode}"), 'Balance Mode guidePick (NEUTRAL)');
  ok(/<Toggle label="Build"[^\n]*guide="build\.type"/.test(src), 'BEG Build has no guide key');
  for (const k of ['weight.same', 'weight.opposite', 'neutral.equal', 'neutral.cancel', 'chassis', 'mech', 'coSolve'])
    ok(k in MODE_GUIDE['arb.balMode'].options, `arb.balMode has no ${k}`);
});
// Phase tags: each tagged slider is a layout row with a slider in it, each tag one of the four.
t('SLIDER_PHASE: tagged ids are HIDE_ITEMS rows drawing a slider; every tag has its title', () => {
  eq(Object.keys(PHASE_TAGS).sort(), ['BUMPS', 'ENTRY', 'EXIT', 'MID']);
  for (const [id, ph] of Object.entries(SLIDER_PHASE)) {
    ok(HIDE_BY_ID[id], `${id} is not a HIDE_ITEMS row`);
    ok(ph in PHASE_TAGS, `${id}: unknown phase ${ph}`);
    const at = src.indexOf(`<Hide id="${id}"`);
    ok(at >= 0, `${id}: no Hide in the render`);
    const blk = src.slice(at, src.indexOf('</Hide>', at));
    ok(/<FeelSlider\b|<Field\b/.test(blk), `${id}: its Hide draws no slider`);
  }
  ok(src.includes('label="Balance" phase="MID"') && src.includes('label="Throttle" phase="EXIT"'), "BEG's Balance and Throttle carry their tags");
});
// Slider guides (EACH END ▸): every entry is drawn, by its Hide's one slider or by a BEG slider's
// `guide`, has all four parts, and names the slider's own end labels where those are words.
t('SLIDER_GUIDE: every entry is drawn, has every part, and its ends are the slider\'s', () => {
  ok(Object.keys(SLIDER_GUIDE).length >= 24, 'SLIDER_GUIDE lists fewer sliders than expected');
  for (const [id, g] of Object.entries(SLIDER_GUIDE)) {
    ok(Array.isArray(g.ends) && g.ends.length === 2 && g.ends.every(e => typeof e === 'string' && e.trim()), `${id}: ends`);
    for (const f of ['left', 'right', 'use', 'past']) ok(typeof g[f] === 'string' && g[f].trim().length > 30, `${id}: ${f} missing or thin`);
    let blk;
    if (id.startsWith('beg.')) {
      const g0 = src.indexOf(` guide="${id}"`), at = src.lastIndexOf('<FeelSlider ', g0);
      ok(g0 >= 0 && at >= 0 && !src.slice(at, g0).includes('/>'), `${id}: no BEG slider passes it`);
      blk = src.slice(at, src.indexOf('/>', src.indexOf('hint', at)));
    } else {
      ok(HIDE_BY_ID[id], `${id} is not a HIDE_ITEMS row`);
      // The ALIGNMENT offsets are drawn by one map over ALIGN_INTENT_ROWS, each in its own Hide.
      const row = src.match(new RegExp(`\\{k:'\\w+',hid:'${id.replace('.', '\\.')}',label:'[^']+',left:'([^']+)',right:'([^']+)'`));
      if (row) {
        ok(/<Hide key=\{k\} id=\{hid\}>/.test(src), `${id}: the offsets no longer sit in their own Hide`);
        eq(g.ends, [row[1], row[2]], `${id}: ends vs the slider's end labels`);
        continue;
      }
      const at = src.indexOf(`<Hide id="${id}"`);
      ok(at >= 0, `${id}: no Hide in the render`);
      blk = src.slice(at, src.indexOf('</Hide>', at));
      const n = (blk.match(/<FeelSlider\b|<Field\b/g) || []).length;
      // Stiffness is one slider in two forms, HZ or BOTTOM G's: a ternary, never both.
      if (id === 'ride.stiffness') ok(n === 2 && /^<Hide id="ride\.stiffness">\{[^\n]*\?\n/.test(blk), `${id}: not one slider in two forms`);
      else eq(n, 1, `${id}: its Hide should draw exactly one slider`);
    }
    const L = /leftLabel="([A-Z][A-Z ]*)"/.exec(blk), R = /rightLabel="([A-Z][A-Z ]*)"/.exec(blk);
    if (L && R) eq(g.ends, [L[1], R[1]], `${id}: ends vs the slider's end labels`);
  }
  ok(/<SliderGuide guide=\{guide\}\/>/.test(src) && /\{!noSlider&&<SliderGuide\/>\}/.test(src), 'FeelSlider and Field draw SliderGuide');
});
t('MODE_GUIDE: no column head stops mid-sentence', () => {
  eq(Object.entries(MODE_GUIDE).flatMap(([id, g]) => g.cols.filter(c => / and$/.test(c) || c === 'Counts').map(c => `${id}: ${c}`)), []);
});
// The pill has its own names for the modes, and no sliders, table or suggestion line: the guide text it shows
// (COMPARE and EACH END) must not send anyone to a control that isn't there.
t('pillWords: what the pill shows names nothing that only the standard controls have', () => {
  const texts = [], walk = (at, v) => { if (typeof v === 'string') texts.push([at, v]); else if (v && typeof v === 'object') for (const k of Object.keys(v)) if (!['def', 'ends', 'src', 'opt'].includes(k)) walk(`${at}.${k}`, v[k]); };
  for (const id of ['dampers.reboundMode', 'dampers.balMode', 'dampers.bumpMode', 'dampers.bumpBalMode']) { walk(id, MODE_GUIDE[id]); walk(`build ${id}`, M.BUILD_MODE[id]); for (const o of HIDE_OPTS[id]) texts.push([`${id}:${o[0]}`, o[1]]); }
  for (const id of ['dampers.reboundZeta', 'dampers.bumpRatio', 'dampers.bias', 'dampers.bumpBias']) walk(id, SLIDER_GUIDE[id]);
  ok(texts.length > 100, `only ${texts.length} texts`);
  const old = /CHARACTER|INDEPENDENT|MANUAL|STANDARD|TIME SYNC|EQUAL FORCE|BUMP RATIO|BUMP MODE|SAME(?! AS REBOUND)|(Damping|Bump) Bias|Bump Mode|Bump Balance|Damping Balance|slider|bracket|≈|table below|Rebound Mode|undefined/;
  eq(texts.flatMap(([at, v]) => [false, true].map(p => [at, M.pillWords(v, p)])).filter(([, v]) => old.test(v)).map(([at, v]) => `${at}: ${v}`), []);
  eq(M.pillWords('MANUAL', false), 'CLICKS'); eq(M.pillWords('MANUAL', true), 'N/M/S');
  // Every sentence still starts with a capital where it did.
  for (const [at, v] of texts) ok(!/[.] [a-z]/.test(M.pillWords(v, false).replace(/i\.e\. |e\.g\. /g, '')) || /[.] [a-z]/.test(v), `${at}: ${M.pillWords(v, false)}`);
});
t('every guide step on a damper control has a wording for the pill, on the pill\'s own parts', () => {
  const list = Object.values(TUTORIALS).flat().filter(s => s.spot?.some(id => HIDE_BY_ID[id]?.sec === 'dampers'));
  ok(list.length >= 2, 'no damper steps');
  for (const s of list) {
    ok(s.pill?.body && s.pill.spot?.length && 'absent' in s.pill, `${s.title}: no pill wording`);
    eq(s.pill.spot.filter(id => !id.startsWith('pill.')), [], s.title);
    eq(M.tutView(s, false).body, s.body); eq(M.tutView(s, true).body, s.pill.body);
  }
});
t('layout marks: defaults for old layouts, junk repaired, times clamped, null hold kept; import keeps them', () => {
  const r = repairLayouts({ layouts: [{ id: 'a', name: 'A' },
    { id: 'b', name: 'B', marks: { end: 'timer', idle: 2, away: 99999, hold: null, was: 'inline' } },
    { id: 'c', name: 'C', marks: { end: 'nope', idle: 'x', hold: 'y', was: 7 } }] }).layouts;
  eq(r[0].marks, MARKS_DEF, 'a layout from before CHANGE MARKS gets the defaults');
  eq(r[1].marks, { end: 'timer', idle: 5, away: 3600, hold: null, was: 'inline' }, 'times clamped to 5..3600 s; null hold = until the next edit');
  eq(r[2].marks, MARKS_DEF, 'unknown values fall back');
  eq(repairMarks({ ...MARKS_DEF, idle: 90.4 }).idle, 90, 'whole seconds');
  const store = repairLayouts({ layouts: [{ id: 'a', name: 'A' }] });
  const imp = importLayouts(store, { kind: LAYOUT_FILE_KIND, version: 1, layouts: [{ name: 'X', marks: { ...MARKS_DEF, end: 'edit' } }, { name: 'Y' }] });
  eq(imp.store.layouts.slice(1).map(l => l.marks.end), ['edit', 'both']);
});
t('layout modeNotes: on unless stored false; repair and import keep it', () => {
  const r = repairLayouts({ layouts: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B', modeNotes: false }, { id: 'c', name: 'C', modeNotes: 'no' }] }).layouts;
  eq(r.map(l => l.modeNotes), [true, false, true]);
  const store = repairLayouts({ layouts: [{ id: 'a', name: 'A' }] });
  const imp = importLayouts(store, { kind: LAYOUT_FILE_KIND, version: 1, layouts: [{ name: 'X', modeNotes: false }, { name: 'Y' }] });
  eq(imp.store.layouts.slice(1).map(l => l.modeNotes), [false, true]);
});
t('every data-opt in the render sits in a listed control, with a listed value', () => {
  const bad = [];
  for (const m of src.matchAll(/<Hide id="([^"]+)"/g)) {
    const end = src.indexOf('</Hide>', m.index), blk = src.slice(m.index, end);
    const lits = [...blk.matchAll(/data-opt="([^"]+)"/g)].map(x => x[1]);
    const dyn = /data-opt=\{/.test(blk) || /<Toggle\b/.test(blk);
    if (!lits.length && !dyn) continue;
    if (!HIDE_OPTS[m[1]]) { bad.push(m[1] + ' tags choices but has no HIDE_OPTS row'); continue; }
    for (const v of lits) if (!HIDE_OPTS[m[1]].some(o => o[0] === v)) bad.push(`${m[1]}:${v} not listed`);
  }
  for (const id of Object.keys(HIDE_OPTS)) {
    const i = src.indexOf(`<Hide id="${id}"`), blk = src.slice(i, src.indexOf('</Hide>', i));
    if (i < 0 || !/data-opt[={]|<Toggle\b/.test(blk)) bad.push(id + ' lists choices but tags none');
  }
  eq(bad, []);
});
t('choice ids follow their control and their own gates', () => {
  eq(optOf('arb.balMode:mech'), { ctrl: 'arb.balMode', value: 'mech', label: 'MECH', tiers: ['pro'], games: undefined });
  eq(optOf('arb.balMode:nope'), null); eq(optOf('arb.bias'), null);
  ok(hideIdValid('arb.balMode:mech', 'pro') && !hideIdValid('arb.balMode:mech', 'intermediate'), 'PRO-only choice');
  ok(hideIdValid('arb.balMode:weight', 'intermediate'));
  ok(!hideIdValid('brakes.centre:grip', 'intermediate'), 'its control is PRO-only');
  ok(hideIdApplies('arb.mode:basic', 'pro', 'horizon') && !hideIdApplies('arb.mode:basic', 'pro', 'beamng'), 'Forza-only choice');
  ok(!hideIdApplies('drive.diffType:sport', 'pro', 'motorsport'), 'its control is Horizon-only');
});
t('layouts keep choice ids and drop unknown ones', () => {
  eq(repairLayouts({ layouts: [{ id: 'a', name: 'A', hidden: ['arb.balMode:mech', 'arb.balMode:ghost', 'ghost:mech'] }] }).layouts[0].hidden,
     ['arb.balMode:mech']);
});
// A part is a visuals row one segment below a group row: visuals.q.lean.split under visuals.q.lean.
t('every VisPart id is a visuals part row (one below its group row), and every such row is drawn', () => {
  const drawn = new Set([...src.matchAll(/<VisPart id="([^"]+)"/g)].map(m => m[1]));
  const vis = HIDE_ITEMS.filter(i => i.sec === 'visuals').map(i => i.id);
  const parent = id => id.split('.').slice(0, -1).join('.');
  const rows = vis.filter(id => parent(id) !== 'visuals' && vis.includes(parent(id)));
  eq([...drawn].filter(id => !rows.includes(id)), [], 'drawn but not listed, or its group row is missing');
  eq(rows.filter(id => !drawn.has(id)), [], 'listed but not drawn');
});

section('output order');
t('Forza order keys are Forza card ids; the render draws each from outEl once', () => {
  for (const k of OUT_ORDER_DEF.forza) ok(HIDE_ITEMS.some(i => i.id === k && i.sec === 'output'), k);
  const map = slice('{(()=>{const outEl={', 'return outOrder.forza.map(');
  eq([...map.matchAll(/^ {10}'([\w.]+)':<>$/gm)].map(m => m[1]), OUT_ORDER_DEF.forza);
  for (const k of OUT_ORDER_DEF.forza) {
    const i = map.indexOf(`\n          '${k}':<>`), j = map.indexOf('\n          </>,', i);
    ok(map.slice(i, j).includes(`<Card hid="${k}"`), `${k}'s block holds its card`);
  }
});
t('BeamNG rows: every key is drawn by the grid', () => {
  const grid = slice('{outOrder.beamng.map(', '</BeamngGrid>');
  const drawn = [...grid.matchAll(/k==='(bng\.\w+)'/g)].map(m => m[1]);
  eq(OUT_ORDER_DEF.beamng.filter(k => !drawn.includes(k)).length, 1, 'all but the last are named; the last is the else');
  ok(grid.includes('frontAlign') && grid.includes('rearAlign'), 'the else is the alignment row');
});
t('stored output orders repair per family', () => {
  const r = repairLayouts({ layouts: [{ id: 'a', name: 'A', outOrder: { forza: ['out.card.diff', 'ghost', 'out.card.align', 'out.card.diff'], beamng: 'x' } }] }).layouts[0];
  eq(r.outOrder.forza[0], 'out.card.diff'); eq([...r.outOrder.forza].sort(), [...OUT_ORDER_DEF.forza].sort());
  eq(r.outOrder.beamng, OUT_ORDER_DEF.beamng);
  eq(repairLayouts(undefined).layouts[0].outOrder, OUT_ORDER_DEF);
  eq([outFamily('horizon'), outFamily('motorsport'), outFamily('beamng')], ['forza', 'forza', 'beamng']);
});

section('output figures');
t('every figure key the render writes is in OUT_FIGS, and every listed key is written', () => {
  const keys = OUT_FIGS.map(f => f.k);
  eq(keys.length, new Set(keys).size, 'keys are unique');
  const reg = slice('const OUT_FIGS=[', '];');
  const rest = src.replace(reg, '');
  const used = new Set([...rest.matchAll(/\{k:'([a-z]+\.[a-z]+)'/g)].map(m => m[1]));
  // bal() and the ARB_FIG table pass keys as arguments: count those literals too.
  for (const m of rest.matchAll(/bal\('([a-z]+\.[a-z]+)'/g)) used.add(m[1]);
  for (const m of slice('const ARB_FIG=[', '];').matchAll(/'([a-z]+\.[a-z]+)'/g)) used.add(m[1]);
  eq([...used].filter(k => !keys.includes(k)), [], 'written but not listed');
  eq(keys.filter(k => !used.has(k)), [], 'listed but never written');
});
t('AUTO drops set figures, shows solved ones and info ones unless def:false; ON / OFF override', () => {
  eq(outFigShown(undefined, 'spr.hz', 'set'), false);
  eq(outFigShown(undefined, 'spr.hz', 'solved'), true);
  eq(outFigShown(undefined, 'spr.roll', 'info'), true);
  eq(outFigShown(undefined, 'spr.sag', 'info'), false, 'def:false');
  eq(outFigShown('always', 'spr.hz', 'set'), true);
  eq(outFigShown('never', 'spr.hz', 'solved'), false);
});
t("a tier's own AUTO comes before the kind rule, and a layout's ON / OFF before both", () => {
  // BEG shows Hz, ζ and both ratios even where they repeat a setting, and drops the finer detail.
  for (const k of ['spr.hz', 'spr.ratio', 'dmp.zeta', 'dmp.bratio']) eq(outFigShown(undefined, k, 'set', 'beginner'), true, k);
  for (const k of ['spr.roll', 'arb.roll', 'dmp.settle', 'dmp.bsettle', 'aln.dyn', 'aln.steer', 'dif.race'])
    eq(outFigShown(undefined, k, 'solved', 'beginner'), false, k);
  // INT sits a step under PRO.
  for (const k of ['spr.roll', 'arb.roll', 'dmp.bsettle', 'aln.steer']) {
    eq(outFigShown(undefined, k, 'info', 'intermediate'), false, k);
    eq(outFigShown(undefined, k, 'info', 'pro'), true, k);
    eq(outFigShown('always', k, 'info', 'intermediate'), true, k + ' ON');
    eq(outFigAutoFrom(k, 'intermediate'), 'pro', k);
  }
  eq(outFigShown(undefined, 'spr.hz', 'set', 'intermediate'), false, 'INT keeps the kind rule');
  eq(outFigShown('never', 'spr.hz', 'set', 'beginner'), false);
  eq(outFigAutoFrom('dmp.settle', 'beginner'), 'intermediate'); eq(outFigAutoFrom('spr.hz', 'intermediate'), null);
  // PRO is the full output: no figure has a PRO default.
  for (const f of OUT_FIGS) ok(!f.auto || (f.auto.pro == null && Object.keys(f.auto).every(t => ['beginner', 'intermediate'].includes(t))
    && Object.values(f.auto).every(m => m === 'always' || m === 'never')), f.k);
});
t('figs repair to known keys and modes; a layout without them gets {}', () => {
  eq(repairFigs({ 'spr.hz': 'always', 'spr.sag': 'never', ghost: 'always', 'dmp.zeta': 'auto', 'arb.roll': 1 }), { 'spr.hz': 'always', 'spr.sag': 'never' });
  eq(repairFigs(['spr.hz']), {}); eq(repairFigs(null), {});
  const r = repairLayouts({ layouts: [{ id: 'a', name: 'A', figs: { 'spr.ratio': 'never', x: 'always' } }, { id: 'b', name: 'B' }] }).layouts;
  eq(r[0].figs, { 'spr.ratio': 'never' }); eq(r[1].figs, {});
});
t('the panel lists a figure only in its tiers, and Forza-only ones not for BeamNG', () => {
  ok(!outFigApplies('brk.grip', 'intermediate', 'horizon') && outFigApplies('brk.grip', 'pro', 'horizon'), 'GRIP is PRO');
  ok(outFigApplies('spr.bal', 'pro', 'motorsport') && !outFigApplies('spr.bal', 'pro', 'beamng'), 'card lines are Forza');
  ok(outFigApplies('spr.hz', 'intermediate', 'beamng'), 'row figures reach BeamNG');
  ok(!outFigApplies('ghost', 'pro', 'horizon'));
  for (const f of OUT_FIGS) ok(['springs', 'arb', 'dampers', 'align', 'brakes', 'diff'].includes(f.card), f.k + ' card');
});
t('every Forza card draws its CardFigs line from cardFigs', () => {
  const map = slice('{(()=>{const outEl={', 'return outOrder.forza.map(');
  const names = { 'out.card.align': 'align', 'out.card.arb': 'arb', 'out.card.springs': 'springs', 'out.card.dampers': 'dampers', 'out.card.brakes': 'brakes', 'out.card.diff': 'diff' };
  for (const [k, c] of Object.entries(names)) {
    const i = map.indexOf(`\n          '${k}':<>`), j = map.indexOf('\n          </>,', i);
    ok(map.slice(i, j).includes(`<CardFigs figs={cardFigs.${c}}/>`), k);
  }
});

section('VISUALS question regroup: id and pin migration');
t('every old VISUALS hide id maps to new visuals.q.* ids (or visuals.dna) only', () => {
  for (const [k, v] of Object.entries(VIS_HIDE_MIGRATE)) {
    ok(!k.startsWith('visuals.q.'), k);
    ok(v.length && v.every(n => n === 'visuals.dna' || n.startsWith('visuals.q.')), k);
  }
});
t('migrateVisHidden: a hidden group becomes its parts; others pass through', () => {
  eq(migrateVisHidden(['arb', 'visuals.ride', 'visuals.ride.hz']),
     ['arb', 'visuals.q.lean.split', 'visuals.q.lean.arb', 'visuals.q.ride.hz', 'visuals.q.ride.damp']);
  eq(migrateVisHidden(['visuals.dynamics']), ['visuals.q.ride.dynamics', 'visuals.q.bottom.landing']);
  eq(migrateVisHidden(['visuals.q.ride.hz', 'visuals.dna']), ['visuals.q.ride.hz', 'visuals.dna']);
});
t('every old pin key maps only to VIS_KEYS members', () => {
  for (const [k, v] of Object.entries(VIS_PIN_MIGRATE)) ok(v.length && v.every(n => VIS_KEYS.includes(n)), k);
});
t('suspos_visuals_ui_v1: a stored v1 value migrates through usePersist\'s default merge', () => {
  // usePersist merges the stored value over its default before repairing it, so a default that
  // carried v:2 stamped every v1 value as already migrated and its pins were never mapped.
  eq(repairVisUI(mergeDefaults(VIS_UI_DEF, { dock: true, pins: ['visRide'] })).pins, ['visLean', 'visRide']);
  eq(repairVisUI(VIS_UI_DEF), { v: 2, dock: false, pins: [] });
});

t('repairVisUI: v1 pins migrate once; v2 pins are kept as stored', () => {
  const a = repairVisUI({ dock: true, pins: ['visRide', 'visDynamics', 'junk'] });
  eq(a, { v: 2, dock: true, pins: ['visLean', 'visRide', 'visBottom'] });
  eq(repairVisUI(a), a);
  eq(repairVisUI({ v: 2, dock: false, pins: ['visRide'] }).pins, ['visRide']);
  eq(repairVisUI(null), { v: 2, dock: false, pins: [] });
});

t('every VISUALS hide id a migration produces is a known HIDE_ITEMS id', () => {
  for (const v of Object.values(VIS_HIDE_MIGRATE)) for (const n of v) ok(HIDE_BY_ID[n], n);
});
t('no retired VISUALS id is still a HIDE_ITEMS id', () => {
  for (const k of Object.keys(VIS_HIDE_MIGRATE)) ok(!HIDE_BY_ID[k], k);
});
t('a layout (stored or imported) holding every old VISUALS id comes back with exactly the mapped set', () => {
  const old = Object.keys(VIS_HIDE_MIGRATE);
  const want = [...new Set(old.flatMap(k => VIS_HIDE_MIGRATE[k]))].sort();
  eq(repairLayouts({ layouts: [{ id: 'a', name: 'A', hidden: old }] }).layouts[0].hidden.slice().sort(), want);
  const im = importLayouts({ layouts: [] }, { kind: 'suspos-layouts', layouts: [{ name: 'X', hidden: old }] });
  eq(im.store.layouts[0].hidden.slice().sort(), want);
});
t('a hidden old group hides its parts, not the new group headers', () => {
  const h = repairLayouts({ layouts: [{ id: 'a', name: 'A', hidden: ['visuals.ride'] }] }).layouts[0].hidden;
  ok(!h.includes('visuals.q.lean') && !h.includes('visuals.q.ride'), 'no group id');
  ok(h.includes('visuals.q.lean.split') && h.includes('visuals.q.ride.damp'), 'parts');
});

section('ride height: its own input, gates what needs it');
{
  const live = (id, o) => { const it = HIDE_ITEMS.find(x => x.id === id); return it.live ? it.live({ ch: { ...DEF_CH, ...o.ch }, fe: { ...DEF_FE, ...o.fe } }) : true; };
  const RH = { rideHeightF: 0.13, rideHeightR: 0.12 };
  t('ride height fields live in every CG source', () => eq(
    [live('chassis.rideHeightF', { ch: { useRideHeightCG: false } }), live('chassis.rideHeightR', { ch: { useRideHeightCG: true } })], [true, true]));
  // MANUAL needs none, so the mode counts without them; only its BOTTOM G's button is greyed.
  t('stiffness mode applies with or without ride heights', () => eq(
    [live('ride.stiffMode', { ch: { useRideHeightCG: true } }), live('ride.stiffMode', { ch: { useRideHeightCG: false, ...RH } })], [true, true]));
  t('CG Height is in force unless the estimate is', () => eq(
    [live('chassis.cgHeight', { ch: { useRideHeightCG: true } }), live('chassis.cgHeight', { ch: { useRideHeightCG: true, ...RH } }),
     live('chassis.cgHeight', { ch: { useRideHeightCG: false, ...RH } })], [true, false, true]));
}

section('MANUAL springs and dampers');
{
  const MAN = { rideStiffMode: 'man', rideManF: 400, rideManR: 300, dampCharMode: 'man', rebManF: 6, rebManR: 4, dampingMode: 'man', bumpManF: 3.6, bumpManR: 2.4 };
  const live = (id, fe) => HIDE_BY_ID[id].live?.({ ch: { ...DEF_CH, rideHeightF: 0.13, rideHeightR: 0.12 }, fe: { ...DEF_FE, ...fe }, dr: { ...DEF_DR } }, 'pro') ?? true;
  const GROUPS = [
    ['ride.stiffMode', 'rideStiffMode', ['ride.manF', 'ride.manR'], ['rideManF', 'rideManR'], 'ride'],
    ['dampers.reboundMode', 'dampCharMode', ['dampers.rebManF', 'dampers.rebManR'], ['rebManF', 'rebManR'], 'dampers'],
    ['dampers.bumpMode', 'dampingMode', ['dampers.bumpManF', 'dampers.bumpManR'], ['bumpManF', 'bumpManR'], 'dampers'],
  ];
  t('holding a mode holds its typed numbers', () => {
    eq(heldFields(['dampers.reboundMode'], 'pro').fe, ['dampCharMode', 'rebManF', 'rebManR']);
    eq(heldFields(['ride.stiffMode'], 'pro').fe, ['rideStiffMode', 'rideManF', 'rideManR']);
    eq(heldFields(['dampers.bumpMode'], 'pro').fe, ['dampingMode', 'bumpManF', 'bumpManR']);
  });
  t('each value applies only in its mode, resets with its section, and is read under its mode', () => {
    for (const [mode, key, ids, keys, sec] of GROUPS) ids.forEach((id, i) => {
      eq(HIDE_BY_ID[id].fields, ['fe', [keys[i]]], id);
      eq([live(id, {}), live(id, MAN)], [false, true], id);
      ok(sectionKeysOf(sec).includes(keys[i]), `${sec} RESET leaves ${keys[i]}`);
      eq(HOLD_DEPS[id], [mode], id);
    });
  });
  t('MANUAL is a choice of each control, labelled MANUAL, with a full guide entry', () => {
    for (const [mode] of GROUPS) {
      eq(HIDE_OPTS[mode].at(-1).slice(0, 2), ['man', 'MANUAL'], mode);
      const o = MODE_GUIDE[mode].options;
      eq(Object.keys(o.man).sort(), Object.keys(Object.values(o)[0]).filter(k => k !== 'watch').sort(), mode);
      eq(o.man.line, 'Type the game\'s own numbers. They stay put when the car changes.');
      eq(MODE_GUIDE[mode].rows.man.length, MODE_GUIDE[mode].cols.length - 1, mode);
    }
  });
  t('what MANUAL hides does not count as applying', () => {
    for (const id of ['ride.stiffness', 'ride.hzMode', 'ride.targetSpeed', 'ride.hzMult', 'ride.hzMan', 'dampers.settle', 'dampers.reboundZeta', 'dampers.balMode',
      'dampers.bias', 'dampers.landing', 'dampers.bumpRatio', 'dampers.bumpZeta', 'dampers.bumpBalMode', 'dampers.bumpBias'])
      for (const o of [{}, { rearHzMode: 'multiplier', bumpBalMode: 'sync' }, { rearHzMode: 'independent' }]) eq(live(id, { ...MAN, ...o }), false, id);
    for (const id of ['ride.stiffness', 'dampers.balMode', 'dampers.bias', 'dampers.bumpBalMode']) eq(live(id, {}), true, id);
    // CO-SOLVE left stored under MANUAL springs runs as WEIGHT.
    eq(['arb.springShare', 'arb.bias', 'arb.splitDir'].map(id => live(id, { ...MAN, arbBalMode: 'coSolve' })), [false, true, true]);
  });
  t('typed numbers left behind by another mode change nothing', () => {
    const st = fe => ({ ch: { ...DEF_CH }, fe: { ...DEF_FE, ...fe }, dr: { ...DEF_DR } });
    const left = { rideManF: 400, rideManR: 300, rebManF: 6, rebManR: 4, bumpManF: 3, bumpManR: 2 };
    eq([sectionChanged('ride', st(left), 'pro'), sectionChanged('dampers', st(left), 'pro')], [false, false]);
    eq([sectionChanged('ride', st(MAN), 'pro'), sectionChanged('dampers', st(MAN), 'pro')], [true, true]);
    eq(hiddenChangedIn('dampers', ['dampers.reboundMode', 'dampers.rebManF'], st(left), 'pro'), []);
    eq(hiddenChangedIn('dampers', ['dampers.reboundMode', 'dampers.rebManF'], st(MAN), 'pro'), ['dampers.reboundMode', 'dampers.rebManF']);
  });
  t('a MANUAL mode missing a value runs its default, so its lone value counts as nothing', () => {
    const st = fe => ({ ch: { ...DEF_CH }, fe: { ...DEF_FE, ...fe }, dr: { ...DEF_DR } });
    // The mode at its default hides the mode field's own change, leaving the value alone to count.
    for (const [, key, , keys, sec] of GROUPS) {
      eq(liveKeys(sec, keys, st({ [key]: 'man', [keys[0]]: 6 }), 'pro'), [], key);
      eq(liveKeys(sec, keys, st({ [key]: 'man', [keys[0]]: 6, [keys[1]]: 4 }), 'pro'), keys, key);
    }
  });
  t('Bump Balance SAME\'s guide does not promise a bias MANUAL rebound has not got', () => {
    const o = MODE_GUIDE['dampers.bumpBalMode'].options.same;
    ok(!/bias/i.test(o.line), o.line);
    ok(!/Damping Bias/.test(o.feel) || /MANUAL rebound/.test(o.feel), o.feel);
  });
  t('a held value warns when its mode changes, not when the other number does', () => {
    const kept = new Set(['fe.rebManF']);
    eq(holdWarnings(['dampers.rebManF'], 'pro', kept, new Map([['fe.dampCharMode', ['man', 'zeta']]])),
      [{ id: 'dampers.rebManF', dep: 'dampers.reboundMode', from: 'MANUAL', to: 'CHARACTER' }]);
    eq(holdWarnings(['dampers.rebManF'], 'pro', kept, new Map([['fe.rebManR', [4, 5]]])), []);
  });
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
