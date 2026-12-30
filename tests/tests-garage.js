// SUSP.OS — garage auto-tag tests
// Run with: node tests/tests-garage.js
// No dependencies required.
//
// LIKE tests-share.js, THIS FILE READS index.html. autoTagsOf is a promise about how App
// applies stored fields — mostly BRAKES' tier gating — and a mirrored copy would keep
// passing the day the app's gating moved.
//
// What it guards:
//   1. Payload gating: each tag appears only when the entry carries what it reads.
//   2. Diff: the type chip is suffixed DIFF (never a duplicate of the build chip), and
//      MANUAL DIFF is ungated by tier.
//   3. BRAKES: BEG shows none, INT shows the shift but never a centre, PRO's ENTRY
//      replaces the shift, and a pre-tier entry shows what it stores.
//   4. Provenance: DNA only on a stamped build, then TIER last.
//   5. MANUAL: the summary prints the typed springs and dampers, never the Hz or ζ left stored under
//      them; the Hz chip reads the typed springs on the entry's chassis; LOAD BUILD repairs a bad one.
//
// If the slice() markers below stop matching, index.html has been reorganised — fix the
// markers rather than deleting the test.

const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const slice = (a, b) => {
  const i = src.indexOf(a), j = src.indexOf(b, i);
  if (i < 0 || j < 0 || j <= i) throw new Error(`index.html slice failed: "${a}" .. "${b}"`);
  return src.slice(i, j);
};

const M = new Function(
  slice('// ── colour meanings ──', 'const arbRowMeta=') + '\n' +
  slice('const DEF_CH=', 'const BRAKE_CENTRE_DEC=') + '\n' +
  slice('const TIER_DEC=', '// meta is a codec group') + '\n' +
  slice('const obj=', '\n') + '\n' + slice('const hasRideHeights=', '\n') + '\n' + slice('const NOTES_MAX=', 'const KIND_META=') +
  '\nreturn{autoTagsOf,entrySummary,DEF_CH,DEF_FE,DEF_DR,hzCtx,cornerMasses,hzOfSpring,springUnit};'
)();
const { autoTagsOf, entrySummary, DEF_CH, DEF_FE, DEF_DR } = M;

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
const labels = e => autoTagsOf(e).map(x => x.label);
const brakes = e => labels(e).filter(l => /BRAKES/.test(l));
const build = (dr, extra = {}) => ({ fe: { rideStiffness: 2.0 }, dr: { ...DEF_DR, ...dr }, ...extra });

section('payload gating');
t('chassis-only entry gets no build, diff or brake tags', () => {
  eq(labels({ ch: { layout: 'AWD', frontBias: 50 } }), ['AWD', 'BALANCED']);
});
t('a build tags the chassis it was made on', () => {
  eq(labels({ kind: 'build', madeOn: { layout: 'AWD', frontBias: 58 }, fe: { rideStiffness: 2.0 }, dr: { ...DEF_DR } }).slice(0, 2), ['AWD', 'NOSE HEAVY']);
});
t('build entry gets no layout/balance tag', () => {
  const l = labels(build({}));
  if (l.includes('RWD') || l.includes('BALANCED')) throw new Error(l.join(', '));
});
t('empty entry gets nothing', () => eq(labels({}), []));

section('diff');
t('diff type chip is suffixed, so RALLY build + RALLY diff are distinct', () => {
  const l = labels(build({ buildType: 'rally', diffType: 'rally' }));
  if (!l.includes('RALLY') || !l.includes('RALLY DIFF')) throw new Error(l.join(', '));
});
t('missing diffType falls back to DEF_DR, as a garage load does', () => {
  const { diffType: _, ...dr } = DEF_DR;
  if (!labels({ dr }).includes(DEF_DR.diffType.toUpperCase() + ' DIFF')) throw new Error(labels({ dr }).join(', '));
});
t('MANUAL DIFF shows at every tier', () => {
  for (const tier of [undefined, 'beginner', 'intermediate', 'pro'])
    if (!labels(build({ diffManual: true }, { tier })).includes('MANUAL DIFF')) throw new Error(String(tier));
});
t('no MANUAL DIFF on an AUTO diff', () => {
  if (labels(build({})).includes('MANUAL DIFF')) throw new Error('present');
});

section('brakes');
t('default brakes (shift 0, rec) tag nothing', () => eq(brakes(build({}, { tier: 'pro' })), []));
t('+ shift is LOOSE, − shift is STABLE', () => {
  eq(brakes(build({ brakeBiasShift: 3 }, { tier: 'intermediate' })), ['BRAKES LOOSE']);
  eq(brakes(build({ brakeBiasShift: -2 }, { tier: 'intermediate' })), ['BRAKES STABLE']);
});
t('BEG ignores the shift and the centre', () => {
  eq(brakes(build({ brakeBiasShift: 5, brakeCentre: 'grip' }, { tier: 'beginner' })), []);
  eq(brakes(build({ brakeCentre: 'entry' }, { tier: 'beginner' })), []);
});
t('INT shows the shift but never a centre', () => {
  eq(brakes(build({ brakeBiasShift: 5, brakeCentre: 'grip' }, { tier: 'intermediate' })), ['BRAKES LOOSE']);
  eq(brakes(build({ brakeBiasShift: -5, brakeCentre: 'entry' }, { tier: 'intermediate' })), ['BRAKES STABLE']);
});
t('PRO GRIP keeps the shift on top', () => {
  eq(brakes(build({ brakeBiasShift: 4, brakeCentre: 'grip' }, { tier: 'pro' })), ['GRIP BRAKES', 'BRAKES LOOSE']);
});
t('PRO ENTRY replaces the shift', () => {
  eq(brakes(build({ brakeBiasShift: 4, brakeCentre: 'entry' }, { tier: 'pro' })), ['ENTRY BRAKES']);
});
t('pre-tier entry shows what it stores', () => {
  eq(brakes(build({ brakeBiasShift: -1, brakeCentre: 'grip' })), ['GRIP BRAKES', 'BRAKES STABLE']);
});
t('STOCK replaces every other brake chip, from INT', () => {
  eq(brakes(build({ brakeStock: true, brakeBiasShift: 4, brakeCentre: 'grip' }, { tier: 'pro' })), ['STOCK BRAKES']);
  eq(brakes(build({ brakeStock: true, brakeBiasShift: -3 }, { tier: 'intermediate' })), ['STOCK BRAKES']);
  eq(brakes(build({ brakeStock: true })), ['STOCK BRAKES']);
});
t('BEG ignores STOCK', () => eq(brakes(build({ brakeStock: true }, { tier: 'beginner' })), []));

section('provenance');
t('TIER last, and no DNA chip even on an old build stamped from one (DNA is retired)', () => {
  const l = labels(build({}, { dna: { axes: {} }, tier: 'pro' }));
  eq(l.slice(-1), ['PRO TIER']);
  if (l.includes('DNA')) throw new Error('DNA chip present');
});

// ── ride heights: entries migrate once, on read and on import ──
{
  const assert = (c, m) => { if (!c) throw new Error(m); };
  const G = new Function(
    slice('// ── colour meanings ──', 'const KG_TO_LB=') + '\n' +
    slice('const DEF_CH=', 'const BRAKE_BIAS_SCALE=') + '\n' +
    slice('// ── GARAGE entry model ──', '// Auto-tags:') + '\n' +
    slice('const KG_TO_LB=', 'const arbRowMeta=') + '\n' + // the solve, for legacyLandingPct
    slice('const GAME_MODE_ENC=', 'const CODEC_FIELDS=') +
    '\nreturn{normalizeEntry,parseBackup:parseBackupV2,migrateEntry,buildFeOnLoad,entryCodeFe,DEF_CH,DEF_FE,DEF_DR,RH_SCHEMA,FE_SCHEMA,autoCenterOf,' +
    'solveTune,resolveFeEffective,printedTuneKey,springUnit,bottomGStep,rsToHz,feelToPhysics};'
  )();
  // An entry as the app saved it before ride height could be not set: no schemaV, 130/120 mm.
  const oldEntry = (ch = {}, fe) => {
    const c = { ...G.DEF_CH, rideHeightF: 0.13, rideHeightR: 0.12, ...ch };
    delete c.schemaV; delete c.cgHeightSet;
    return { id: 1700000000000, name: 'old', ch: c, ...(fe ? { fe: { ...G.DEF_FE, ...fe } } : {}) };
  };
  t('entry MANUAL, plain modes → not set', () => eq(G.normalizeEntry(oldEntry({ useRideHeightCG: false }, {})).ch.rideHeightF, null));
  t('entry MANUAL in SHARED keeps (same springs as before)', () => {
    const c = G.normalizeEntry(oldEntry({ useRideHeightCG: false }, { rideRef: 'shared', rearHzMode: 'shared' })).ch;
    eq([c.rideHeightF, c.rideHeightR, c.cgHeightSet], [0.13, 0.12, true]);
  });
  t('entry RIDE HEIGHT keeps', () => eq(G.normalizeEntry(oldEntry({ useRideHeightCG: true }, {})).ch.rideHeightF, 0.13));
  t('chassis-only entry migrates against the default modes', () => eq(G.normalizeEntry(oldEntry({ useRideHeightCG: false })).ch.rideHeightF, null));
  t('an entry from before ride heights existed reads the old defaults', () => {
    const e = oldEntry({ useRideHeightCG: true }, {}); delete e.ch.rideHeightF; delete e.ch.rideHeightR;
    eq([G.normalizeEntry(e).ch.rideHeightF, G.normalizeEntry(e).ch.rideHeightR], [0.13, 0.12]);
  });
  t('restored pre-change backup migrates once', () => {
    const once = G.parseBackup({ version: 2, entries: [oldEntry({ useRideHeightCG: false }, { dampingMode: 'landing' })] });
    eq(G.parseBackup({ version: 2, entries: once }), once);
    eq(once[0].ch.schemaV, G.RH_SCHEMA);
  });
  // AWD split: an entry saved before diffCenterOfs keeps the split it had. One with its own chassis
  // is converted on it here; a build-only entry waits for LOAD BUILD, which knows the live chassis.
  t('an entry with a chassis: its split becomes a nudge on that chassis, same split', () => {
    const awd = { ...G.DEF_CH, layout: 'AWD', frontBias: 60 };
    const e = G.migrateEntry({ id: 1, name: 'x', ch: awd, dr: { buildType: 'track', diffCenter: 72 } });
    assert(typeof e.dr.diffCenterOfs === 'number', `not converted: ${JSON.stringify(e.dr)}`);
    eq(G.autoCenterOf(awd, { ...G.DEF_DR, ...e.dr }), 72);
    assert(G.migrateEntry(e) === e, 'converted twice');
  });
  t('the V9 save migration marks its builds legacy (diffCenterOfs null), so LOAD BUILD converts their split', () => {
    const i = src.indexOf("savedAt:'imported'"), line = src.slice(src.lastIndexOf('\n', i), i);
    assert(/dr:\{\.\.\.DEF_DR,diffCenterOfs:null,alignBase:null,\.\.\.s\.dr\}/.test(line), `V9 migration writes: ${line.trim()}`);
  });
  t('a restored entry with a chassis converts its split on arrival (normalizeEntry), not only after reload', () => {
    const awd = { ...G.DEF_CH, layout: 'AWD', frontBias: 60 };
    const e = G.normalizeEntry({ id: 3, name: 'r', ch: awd, dr: { buildType: 'track', diffCenter: 72 } });
    assert(typeof e.dr.diffCenterOfs === 'number', `not converted: ${JSON.stringify(e.dr)}`);
    eq(G.autoCenterOf(awd, { ...G.DEF_DR, ...e.dr }), 72);
  });
  t('garage COPY CODE marks a pre-update entry legacy (diffCenterOfs null), so its code carries its own split', () => {
    // The garage's COPY CODE is recordCode (── GARAGE folders ──).
    const i = src.indexOf('const recordCode='), body = src.slice(i, src.indexOf('\n};', i));
    assert(i >= 0 && /\{\.\.\.DEF_DR,diffCenterOfs:null,alignBase:null,\.\.\.b\.dr\}/.test(body), `COPY CODE encodes: ${body.slice(0, 300)}`);
  });
  t('a build-only entry is left for load time', () => {
    const b = G.migrateEntry({ id: 2, name: 'y', dr: { buildType: 'track', diffCenter: 72 } });
    assert(!('diffCenterOfs' in b.dr), 'converted without a chassis');
  });
  t('stored entries migrate on read (migrateEntry), current ones untouched', () => {
    const e = oldEntry({ useRideHeightCG: false }, {});
    eq(G.migrateEntry(e).ch.rideHeightF, null);
    const cur = G.migrateEntry(e);
    assert(G.migrateEntry(cur) === cur, 'a migrated entry was rewritten');
    const dna = { id: 1, name: 'd', dna: { axes: {} } };
    assert(G.migrateEntry(dna) === dna, 'a DNA entry was touched');
  });

  // ── static travel model: entries convert their BOTTOM G's and LANDING targets once ──
  const GOLDEN = require('./fixtures/travel-golden.json');
  const su = g => g === 'beamng' ? null : G.springUnit('lbin');
  const resolveBG = (ch, fe) => {
    if (fe.rideStiffMode !== 'bottomG' || fe.rideBottomG == null) return fe;
    const rRef = G.feelToPhysics(ch, fe).rideRef ?? 'front';
    const rh_mm = rRef === 'rear' ? ch.rideHeightR * 1000 : rRef === 'shared' ? (ch.rideHeightF + ch.rideHeightR) / 2 * 1000 : ch.rideHeightF * 1000;
    const r = G.bottomGStep({ rh: null, rRef: null, dormant: false }, { wantsG: true, live: true, rRef, rh_mm,
      hzNow: G.rsToHz(fe.rideStiffness ?? G.DEF_FE.rideStiffness), target: fe.rideBottomG, rs: fe.rideStiffness, restoring: false });
    return r.patch ? { ...fe, ...r.patch } : fe;
  };
  const keyOf = (ch0, fe0, dr0) => {
    const ch = { ...G.DEF_CH, ...ch0 }, dr = { ...G.DEF_DR, ...dr0 }, fe = resolveBG(ch, { ...G.DEF_FE, ...fe0 });
    return G.printedTuneKey(ch, G.solveTune(ch, G.resolveFeEffective(ch, fe, dr.buildType, null), fe.gameMode, dr.buildType, null).tune, fe.gameMode, su(fe.gameMode));
  };
  // EQUAL CATCH keeps only the RIDE REF. axle's bump; the 10% FRONT ones move that too (tests-share.js).
  const same = (got, row) => {
    if (/LANDING 10% front EQUAL CATCH/.test(row.note)) return true;
    if (!row.catchRef) return got === row.key;
    const skip = row.catchRef === 'F' ? 7 : 6, a = got.split('|'), b = row.key.split('|');
    return a.every((v, i) => i === skip || v === b[i]);
  };
  const entryOf = row => ({ id: 1700000000000, name: row.note, ...(row.ch && row.kind === 'entry' ? { ch: row.ch } : {}), fe: row.fe, dr: row.dr });
  t('every golden garage entry prints as under PR 1', () => {
    const bad = [];
    for (const row of GOLDEN.filter(r => r.kind === 'entry')) {
      const e = G.migrateEntry(entryOf(row));
      const got = keyOf(e.ch, e.fe, e.dr);
      if (!same(got, row)) bad.push(`${row.note}: ${row.key} → ${got}`);
    }
    assert(bad.length === 0, `${bad.length} moved: ` + bad.slice(0, 8).join(' / '));
  });
  t('a build-only entry converts against the chassis it loads onto', () => {
    const bad = [];
    for (const row of GOLDEN.filter(r => r.kind === 'build')) {
      const e = G.migrateEntry(entryOf(row));
      const live = { ...G.DEF_CH, ...row.ch };
      const got = keyOf(live, G.buildFeOnLoad(e.fe, live, G.DEF_DR), e.dr);
      if (!same(got, row)) bad.push(`${row.note}: ${row.key} → ${got}`);
    }
    assert(bad.length === 0, `${bad.length} moved: ` + bad.slice(0, 8).join(' / '));
  });
  t('COPY CODE of a build-only entry carries the targets LOAD BUILD would', () => {
    const e = G.migrateEntry({ id: 1, name: 'b', fe: { rideStiffMode: 'bottomG', rideBottomG: 1.6 } });
    const live = { ...G.DEF_CH, rideHeightF: 0.13, rideHeightR: 0.12 };
    const fe = G.entryCodeFe(e, live, G.DEF_DR);
    assert(Math.abs(fe.rideBottomG - 2.6) < 1e-9 && fe.schemaV === G.FE_SCHEMA, JSON.stringify(fe));
    const row = GOLDEN.find(r => r.kind === 'build' && r.fe.dampingMode === 'landing');
    const b = G.migrateEntry(entryOf(row)), lv = { ...G.DEF_CH, ...row.ch };
    assert(G.entryCodeFe(b, lv, G.DEF_DR).landingPct === G.buildFeOnLoad(b.fe, lv, G.DEF_DR).landingPct);
    const withCh = G.migrateEntry({ id: 2, name: 'c', ch: { rideHeightF: 0.13, rideHeightR: 0.12 }, fe: { rideStiffMode: 'bottomG', rideBottomG: 1.6 } });
    assert(G.entryCodeFe(withCh, live, G.DEF_DR) === withCh.fe);
  });
  t('a build-only entry keeps no schemaV on read, and gets it on load', () => {
    const row = GOLDEN.find(r => r.kind === 'build' && r.fe.dampingMode === 'landing');
    const e = G.migrateEntry(entryOf(row));
    assert(e.fe.schemaV === undefined && e.fe.landingPct === row.fe.landingPct, JSON.stringify(e.fe));
    const loaded = G.buildFeOnLoad(e.fe, { ...G.DEF_CH, ...row.ch }, G.DEF_DR);
    assert(loaded.schemaV === G.FE_SCHEMA && loaded.landingPct !== row.fe.landingPct, JSON.stringify(loaded));
    assert(G.buildFeOnLoad(loaded, { ...G.DEF_CH, ...row.ch }, G.DEF_DR) === loaded, 'converted twice');
  });
  t('import (normalizeEntry) converts like a read', () => {
    const row = GOLDEN.find(r => r.kind === 'entry' && r.fe.rideStiffMode === 'bottomG');
    const n = G.normalizeEntry(entryOf(row)), m = G.migrateEntry(entryOf(row));
    assert(n.fe.schemaV === G.FE_SCHEMA && n.fe.rideBottomG === row.fe.rideBottomG + 1, JSON.stringify(n.fe));
    assert(JSON.stringify(n.fe) === JSON.stringify(m.fe), 'import and read disagree');
    assert(JSON.stringify(G.normalizeEntry(n).fe) === JSON.stringify(n.fe), 'twice is not once');
  });
  // ARB AUTO: entries convert old AUTO to the offset that prints the same (tests/fixtures/auto-golden.json).
  const AUTO_GOLDEN = require('./fixtures/auto-golden.json');
  t('every old AUTO garage entry prints as it did', () => {
    const bad = [];
    for (const row of AUTO_GOLDEN.filter(r => r.kind === 'entry')) {
      const e = G.migrateEntry({ id: 1700000000000, name: row.note, ch: row.ch, fe: row.fe, dr: row.dr });
      const got = keyOf(e.ch, e.fe, e.dr);
      const tol = row.game === 'beamng' ? [1000, 1000, 1000, 1000, 100, 100, 100, 100] : [3, 3, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1];
      const step = /rear MECH|CO-SOLVE/.test(row.note) && got.split('|').every((v, i) => Math.abs(+v - +row.key.split('|')[i]) <= tol[i] + 1e-9);
      const unstable = /NEUTRAL CANCEL/.test(row.note) && /rear MECH/.test(row.note); // see tests-share.js
      if (got !== row.key && Math.abs(e.fe.arbAutoOffset) !== 50 && !step && !unstable) bad.push(`${row.note}: ${row.key} → ${got}`);
      if (e.fe.schemaV !== G.FE_SCHEMA) bad.push(`${row.note}: schemaV ${e.fe.schemaV}`);
    }
    assert(bad.length === 0, `${bad.length} moved: ` + bad.slice(0, 8).join(' / '));
  });
  t('a schema-2 entry migrates once: BOTTOM G\'s untouched, AUTO converted', () => {
    const e = G.migrateEntry({ id: 1, name: 's2', ch: { ...G.DEF_CH, rideHeightF: 0.13, rideHeightR: 0.12, schemaV: G.RH_SCHEMA },
      fe: { rideStiffMode: 'bottomG', rideBottomG: 2.4, arbMode: 'auto', schemaV: 2 } });
    assert(e.fe.rideBottomG === 2.4 && e.fe.schemaV === 3 && typeof e.fe.arbAutoOffset === 'number', JSON.stringify(e.fe));
    assert(G.migrateEntry(e) === e, 'migrated twice');
  });
  t('an entry keeps only the keys it stored (no DEF_FE spread in)', () => {
    const e = G.migrateEntry({ id: 1, name: 'x', ch: { ...G.DEF_CH, rideHeightF: 0.13, rideHeightR: 0.12 }, fe: { rideStiffMode: 'bottomG', rideBottomG: 2 } });
    // arbAutoOffset is a converted key, like rideBottomG: no arbMode stored means AUTO (DEF_FE's), so
    // the old AUTO bars convert.
    assert(JSON.stringify(Object.keys(e.fe).sort()) === JSON.stringify(['arbAutoOffset', 'rideBottomG', 'rideStiffMode', 'schemaV']), JSON.stringify(e.fe));
  });
}

section('MANUAL springs and dampers');
{
  const ALL_MAN = { ...DEF_FE, rideStiffness: 5.5, reboundZeta: 133, rideStiffMode: 'man', rideManF: 400, rideManR: 300, dampCharMode: 'man', rebManF: 6, rebManR: 4,
    dampingMode: 'man', bumpManF: 3.6, bumpManR: 2.4 };
  const on = (fe, ch) => ({ kind: 'build', fe: { ...ALL_MAN, ...fe }, ...(ch ? { madeOn: { ...DEF_CH, ...ch } } : {}) });
  t('the summary prints the typed values, never the leftover Hz or ζ', () => {
    for (const ch of [null, {}, { rideHeightF: 0.13, rideHeightR: 0.12 }]) {
      const s = entrySummary(on({}, ch), false);
      for (const w of ['400 / 300 lb/in', '6.0 / 4.0 rebound', '3.6 / 2.4 bump']) if (!s.includes(w)) throw new Error(`no ${w}: ${s}`);
      if (/Hz|ζ|% bump/.test(s)) throw new Error(s);
    }
  });
  t('the summary uses the UNITS spring unit, and BeamNG\'s own', () => {
    const s = entrySummary(on({}), true, M.springUnit('nmm')), b = entrySummary(on({ gameMode: 'beamng', rideManF: 399.7, rebManF: 6000, rebManR: 4000 }), false);
    if (!s.includes('700.5 / 525.4 N/mm')) throw new Error(s);
    if (!b.includes('70000 / 52500 N/m') || !b.includes('6000 / 4000 N/m/s rebound')) throw new Error(b);
  });
  t('one group on MANUAL leaves the others as they read', () => {
    const s = entrySummary(on({ rideStiffMode: 'hz', dampingMode: 'ratio', bumpRatio: 50 }), false);
    if (!/5\.50 Hz · 6\.0 \/ 4\.0 rebound · 50% bump/.test(s)) throw new Error(s);
  });
  t('the Hz chip reads the typed springs on the entry\'s chassis, and is absent without one', () => {
    const band = fe => { const ch = { ...DEF_CH }, hz = M.hzOfSpring(fe.rideManF, M.cornerMasses(ch).front); return M.hzCtx(hz)[0]; };
    const soft = { rideManF: 60, rideManR: 60 }, all = ['SOFT', 'ROAD', 'FIRM', 'RACE'];
    eq(labels(on(soft, {})).filter(l => all.includes(l)), [band(soft)]);
    if (band(soft) === M.hzCtx(5.5)[0]) throw new Error('the case cannot tell the leftover Hz apart');
    eq(labels(on(soft)).filter(l => all.includes(l)), []);
  });
  t('LOAD BUILD repairs a MANUAL mode missing a value', () => {
    const load = new Function('e', 'let out=null;const commit=(l,f)=>f(),ch={},dr={},setFe=v=>{out=v;},setDr=()=>{},buildFeOnLoad=fe=>fe,migrateDampBalMode=()=>({});' +
      slice('const GAME_LIMITS=', '// Nominal full-scale') + slice('const manualOf=', '// The Hz a wheel rate') + slice('const DEF_FE=', 'const DEF_DR=') +
      slice('const MAN_DAMP_KEYS=', '\n') + '\n' + slice('const MAN_MODES=', '// The fe values a load leaves alone') +
      slice('const garageLoadBuild=', '// LOAD BUILD: straight') + 'garageLoadBuild(e);return out;');
    const f = load({ name: 'x', fe: { ...ALL_MAN, rideManR: null, rebManF: 'x' } });
    eq([f.rideStiffMode, f.dampCharMode, f.dampingMode, f.rebManF, f.bumpManF], ['hz', 'zeta', 'man', null, 3.6]);
  });
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
