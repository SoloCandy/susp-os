// SUSP.OS — damper pill tests (experimental, docs/superpowers/specs/2026-12-28-damper-pill-design.md)
// Run with: node tests/tests-damp-pill.js
// No dependencies required.
//
// The pill draws the app's own solve as two dots and turns a dragged dot back into fe fields. These
// tests pin both directions against solveTune, so the pill can never compute a damper the app wouldn't.
// Like tests-bias.js, this file lifts the real functions out of index.html. If the slice() markers stop
// matching, index.html has been reorganised: fix the markers rather than deleting the test.

const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const slice = (a, b) => {
  const i = src.indexOf(a), j = src.indexOf(b);
  if (i < 0 || j < 0 || j <= i) throw new Error(`index.html slice failed: "${a}" .. "${b}"`);
  return src.slice(i, j);
};

const M = new Function(
  slice('// ── colour meanings ──', 'const KG_TO_LB=') + '\n' +
  slice('const DEF_CH=', 'const BRAKE_BIAS_SCALE=') + '\n' +
  slice('const GAME_MODE_ENC=', 'const CODEC_FIELDS=') + '\n' +
  slice('const KG_TO_LB=', 'const arbRowMeta=') + '\n' +
  slice('// ── Damper pill (experimental) ──', '// ── Balance Guide readouts ──') + '\n' +
  slice('// ── Section visibility', '// Every preset authors damping') + '\n' +
  slice('const PRESET_SAVES=', 'const PRESET_DESC') + '\n' +
  slice('const BUILD_PRESET_MAP=', "// WHY FOR <BUILD>'s last sentence: what the build's factory") +
  '\nreturn{DEF_CH,DEF_FE,PRESET_SAVES,solveTune,resolveFeEffective,splitDampZetas,solveDampRaw,impliedZeta,cornerMasses,' +
  'damperMetrics,manualOf,isPhysical,refZeta,DAMPING_CALIBRATION,PHYS_SNAP,LANDING_PCT_MIN,LANDING_PCT_MAX,' +
  'PILL_B,PILL_Z,PILL_SNAP,pillDotOf,pillPairOf,pillAskOf,pillCentreOf,pillMidOf,pillPatch,pillNudge,pillHold,pillSnapOf,pillType,pillX,pillY,pillWide,PILL_UI_DEF,repairPillUI,pillPresetPatch,pillSays,pillPrinted,pillReport,PILL_REPORT_MAX,pillChipText,manOutAx,pillLandingOf,pillDropPatch,landingCatchDrop,LANDING_ZETA_MAX,LANDING_ZETA_MIN,PILL_CAR,pillCarOf,pillCarClip,pillRockField,pillBumpRule,rockBackOf,bumpDelayOf,bumpMphOf,BUILD_PRESET_MAP,sectionDefaults};'
)();

let pass = 0, fail = 0;
const t = (name, fn) => {
  try { fn(); pass++; console.log(`  ✓  ${name}`); }
  catch (e) { fail++; console.log(`  ✗  ${name}\n       ${e.message}`); }
};
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const eq = (got, want, msg = '') => { if (got !== want) throw new Error(`${msg}\n       got      ${got}\n       expected ${want}`); };
const near = (got, want, tol, what) => {
  if (!(Math.abs(got - want) <= tol)) throw new Error(`${what}: got ${got}, expected ${want} (+/-${tol})`);
};

const RH = { rideHeightF: 0.14, rideHeightR: 0.15 };
const CH = { ...M.DEF_CH, ...RH };
const FE = { ...M.DEF_FE };
// The app's own solve as the pill reads it.
const solve = (ch, fe) => {
  const c = { ...M.DEF_CH, ...ch }, f = { ...M.DEF_FE, ...fe };
  return { ch: c, fe: f, ...M.solveTune(c, M.resolveFeEffective(c, f, 'street', null), f.gameMode, 'street', null) };
};
const refOf = c => c.physics.rideRef;
const dotOf = (c, stroke = 'reb') => M.pillDotOf(refOf(c), M.pillAskOf(c)[stroke]);
const after = (c, patch) => solve(c.ch, { ...c.fe, ...patch });

const REFS = ['front', 'rear', 'shared'];
const MODES = ['standard', 'sync', 'hybrid', 'neutral'];
const MAN = { horizon: { reb: [6.2, 7.4], bump: [3.1, 3.9] }, motorsport: { reb: [6.2, 7.4], bump: [3.1, 3.9] }, beamng: { reb: [4200, 5100], bump: [2100, 2600] } };
const rebFields = (mode, gm) => mode === 'man'
  ? { dampCharMode: 'man', rebManF: MAN[gm].reb[0], rebManR: MAN[gm].reb[1] }
  : { dampCharMode: mode, reboundZeta: 58, settleTarget: 0.31 };
const bumpFields = (mode, gm) => mode === 'man'
  ? { dampingMode: 'man', bumpManF: MAN[gm].bump[0], bumpManR: MAN[gm].bump[1] }
  : { dampingMode: mode, bumpRatio: 52, bumpZeta: 31, landingPct: 95 };
const SPRINGS = [{ rearHzMult: 1.2 }, { rearHzMult: 0.9 }, { arbBalMode: 'coSolve' }];
// Rebound modes × bump modes × balances × Ride Refs × games, CO-SOLVE included.
let CASES = null;
const cases = () => {
  if (CASES) return CASES;
  CASES = [];
  for (const gm of ['horizon', 'motorsport', 'beamng']) for (const rideRef of REFS) for (const [si, sp] of SPRINGS.entries())
    for (const rm of ['zeta', 'settle', 'man']) for (const bm of ['ratio', 'independent', 'landing', 'man'])
      for (const [i, bal] of MODES.entries()) for (const bb of ['same', MODES[(i + 1) % 4], ...(bm === 'landing' ? ['catch'] : [])]) {
        const fe = { gameMode: gm, rideRef, ...sp, ...rebFields(rm, gm), ...bumpFields(bm, gm), dampBalMode: bal, bumpBalMode: bb, dampingBias: -6, bumpDampingBias: 4 };
        CASES.push({ ...solve(CH, fe), name: `${gm} ${rideRef} s${si} ${rm}/${bm} ${bal}/${bb}`, rm, bm, bb });
      }
  return CASES;
};
// Deterministic random numbers, so a failure repeats.
let seed = 7;
const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };

console.log('\nDots and pairs');

t('dot and pair are inverses', () => {
  for (const ref of REFS) for (const b of [-30, -7, 0, 12, 30]) for (const z of [12, 55, 88]) {
    const d = M.pillDotOf(ref, M.pillPairOf(ref, { b, z }));
    near(d.b, b, 1e-9, 'b'); near(d.z, z, 1e-9, 'z');
  }
});

t('ask matches the printed tune', () => {
  let n = 0;
  for (const c of cases()) {
    if (c.tune.dampingClamped) continue;
    n++;
    const a = M.pillAskOf(c), m = M.cornerMasses(c.ch), phys = M.isPhysical(c.fe.gameMode);
    const calib = phys ? 1 : M.DAMPING_CALIBRATION, step = phys ? M.PHYS_SNAP.damp : 0.1;
    // EQUAL CATCH steps an axle up where rounding left it short of its drop (catchUp).
    const half = step * 0.501, up = c.physics.bumpBalMode === 'catch' ? step * 1.1 : half;
    const raw = (hz, mass, z) => M.solveDampRaw(hz, mass, z, calib);
    near(raw(c.tune.fHz, m.front, a.reb.zF), c.tune.rebF, half, `${c.name} rebF`);
    near(raw(c.tune.rHz, m.rear, a.reb.zR), c.tune.rebR, half, `${c.name} rebR`);
    near(raw(c.tune.fHz, m.front, a.bump.zF), c.tune.bumpF, up, `${c.name} bumpF`);
    near(raw(c.tune.rHz, m.rear, a.bump.zR), c.tune.bumpR, up, `${c.name} bumpR`);
  }
  ok(n > 500, `only ${n} unclamped cases`);
});

t('a tune far outside the pill keeps its true numbers', () => {
  const c = solve(CH, { reboundZeta: 130, dampingBias: 45 }), d = dotOf(c);
  near(d.z, 130, 1e-9, 'z'); near(d.b, -45, 1e-9, 'b');
});

t('no ride heights, LANDING and CATCH stored: dormant, finite', () => {
  const c = solve({ rideHeightF: null, rideHeightR: null }, { dampingMode: 'landing', bumpBalMode: 'catch' });
  ok(Object.values(M.pillAskOf(c).bump).every(Number.isFinite), 'finite');
  ok(Object.values(M.pillPatch('bump', { b: 0, z: 40 }, c)).every(Number.isFinite), 'patch finite');
});

console.log('\nLines and the middle');

t('TIME and FORCE sit where the formulas say', () => {
  const c = solve(CH, { rideRef: 'front', reboundZeta: 50 });
  const m = M.cornerMasses(c.ch), f = c.physics.frontHz, r = c.tune.rHzTarget;
  near(M.pillCentreOf('standard', c, 50), 0, 1e-9, 'ζ');
  near(M.pillCentreOf('sync', c, 50), 50 * Math.log2(f / r), 1e-6, 'TIME');
  near(M.pillCentreOf('neutral', c, 50), 50 * Math.log2(m.front * f / (m.rear * r)), 1e-6, 'FORCE');
});

t('CO-SOLVE on REAR: lines use the solved rear Hz', () => {
  const c = solve(CH, { rideRef: 'rear', arbBalMode: 'coSolve', reboundZeta: 50 });
  near(M.pillCentreOf('sync', c, 50), 50 * Math.log2(c.physics.frontHz / c.tune.rHzTarget), 1e-6, 'TIME');
});

t('a held dot is in the middle', () => {
  for (const rideRef of REFS) for (const mode of MODES) {
    const c0 = solve(CH, { rideRef, reboundZeta: 58, dampingBias: -9 }), c = after(c0, M.pillHold('reb', mode, c0));
    near(dotOf(c).b, M.pillMidOf(c), 0.01, `${rideRef} ${mode}`);
    ok(c.fe.dampingBias === 0 && c.fe.dampBalMode === mode, 'mode set, bias 0');
  }
});

t('distance from the middle is the displayed bias', () => {
  for (const mode of MODES) {
    const c = solve(CH, { dampBalMode: mode, dampingBias: -8, reboundZeta: 50 });
    near(dotOf(c).b - M.pillMidOf(c), 8, 0.01, mode);
  }
});

t('the middle is 0 on MANUAL rebound', () => {
  ok(M.pillMidOf(solve(CH, { ...rebFields('man', 'horizon'), dampBalMode: 'sync' })) === 0, 'mid');
});

t('holding FORCE evens the force', () => {
  const c = solve(CH, { reboundZeta: 60 }), held = after(c, M.pillHold('reb', 'neutral', c));
  near(M.damperMetrics(held.tune, held.ch).force, 0.5, 0.01, 'share');
});

t('holding a line keeps the height, on both strokes', () => {
  for (const rideRef of REFS) for (const stroke of ['reb', 'bump']) for (const mode of MODES) for (const bm of ['ratio', 'independent', 'landing']) {
    const c = solve(CH, { rideRef, reboundZeta: 62, ...bumpFields(bm, 'horizon') });
    const held = after(c, M.pillHold(stroke, mode, c));
    near(dotOf(held, stroke).z, dotOf(c, stroke).z, 0.15, `${rideRef} ${stroke} ${mode} ${bm}`);
  }
});

t('on MANUAL a line only places the pair: the mode stays', () => {
  const c = solve(CH, rebFields('man', 'horizon')), p = M.pillHold('reb', 'neutral', c);
  ok(Object.keys(p).sort().join() === 'rebManF,rebManR', Object.keys(p).join());
  near(p.rebManF, p.rebManR, 0.11, 'even force');
});

t('snap reach', () => {
  const c = solve(CH, { rearHzMult: 1.6, reboundZeta: 50 });
  ok(M.pillSnapOf({ b: 1.0, z: 50 }, c, 50) === 'standard', 'in');
  ok(M.pillSnapOf({ b: 1.2, z: 50 }, c, 50) === null, 'out');
  ok(M.pillSnapOf({ b: M.pillCentreOf('sync', c, 50) + 0.4, z: 50 }, c, 50) === 'sync', 'TIME');
});

console.log('\nDragging');

const ALLOWED = {
  reb: { zeta: ['reboundZeta', 'dampingBias'], settle: ['settleTarget', 'dampingBias'], man: ['rebManF', 'rebManR'] },
  bump: { ratio: ['bumpRatio', 'bumpDampingBias'], independent: ['bumpZeta', 'bumpDampingBias'], landing: ['landingPct', 'bumpDampingBias'], man: ['bumpManF', 'bumpManR'] },
};
// Could any setting put the stroke there? false where a slider's own limit is in the way.
const atLimit = p => ['dampingBias', 'bumpDampingBias'].some(k => Math.abs(p[k] ?? 0) >= 50)
  || p.landingPct != null && (p.landingPct <= M.LANDING_PCT_MIN || p.landingPct >= M.LANDING_PCT_MAX)
  || p.bumpRatio >= 100 || p.bumpRatio <= 1 || p.settleTarget <= 0.10 || p.settleTarget >= 4;
const tolOf = (c, stroke) => {
  const man = stroke === 'reb' ? c.physics.rebMan : c.physics.bumpMan;
  if (!man) return stroke === 'reb' && c.physics.dampCharMode === 'settle' ? { b: 0.06, z: 0.3 } : { b: 0.06, z: 0.06 };
  // MANUAL lands on the menu's own step: half of one on each axle, as ζ and as a share of the pair.
  const phys = M.isPhysical(c.fe.gameMode), v = phys ? M.PHYS_SNAP.damp : 0.1, calib = phys ? 1 : M.DAMPING_CALIBRATION, m = M.cornerMasses(c.ch);
  const z = Math.max(M.impliedZeta(v, c.tune.fHz, m.front, calib), M.impliedZeta(v, c.tune.rHz, m.rear, calib)) * 0.51;
  return { z, b: null, zAxle: z };
};

t('a patch puts the dot where it was dropped', () => {
  let n = 0;
  for (const stroke of ['reb', 'bump']) for (const mode of Object.keys(ALLOWED[stroke])) for (const rideRef of REFS) for (let i = 0; i < 300; i++) {
    const gm = i % 5 ? 'horizon' : 'beamng', bal = MODES[i % 4], own = stroke === 'bump' && i % 2 ? MODES[(i >> 1) % 4] : 'same';
    const fe = { gameMode: gm, rideRef, rearHzMult: rnd(0.85, 1.25), dampBalMode: bal, bumpBalMode: own, ...(i % 7 ? {} : { arbBalMode: 'coSolve' }),
      ...rebFields(stroke === 'reb' ? mode : 'zeta', gm), reboundZeta: 88, ...bumpFields(stroke === 'bump' ? mode : 'ratio', gm) };
    const c = solve(CH, fe), mid = stroke === 'reb' ? M.pillMidOf(c) : 0;
    const want = { b: mid + rnd(-28, 28), z: rnd(12, stroke === 'reb' ? 88 : 80) };
    const p = M.pillPatch(stroke, want, c), ctx = `${stroke} ${mode} ${rideRef} ${gm} ${bal}/${own} b=${want.b.toFixed(2)} z=${want.z.toFixed(2)} ${JSON.stringify(p)}`;
    ok(Object.keys(p).every(k => ALLOWED[stroke][mode].includes(k)), `writes ${Object.keys(p)}: ${ctx}`);
    if (atLimit(p)) continue;
    const c2 = after(c, p), pair = M.pillAskOf(c2)[stroke], got = M.pillDotOf(rideRef, pair), tol = tolOf(c2, stroke);
    // SYNC and HYBRID hold an axle at critical damping: past it no bias reaches the ratio.
    if (Math.max(pair.zF, pair.zR) >= 99.9) continue;
    if (mode === 'man') {
      const w = M.pillPairOf(rideRef, want), v = M.isPhysical(gm) ? M.PHYS_SNAP.damp : 1;
      const floor = k => M.impliedZeta(v, k === 'zF' ? c2.tune.fHz : c2.tune.rHz, M.cornerMasses(CH)[k === 'zF' ? 'front' : 'rear'], M.isPhysical(gm) ? 1 : M.DAMPING_CALIBRATION);
      for (const k of ['zF', 'zR']) if (w[k] > floor(k)) near(pair[k], w[k], tol.zAxle, `${k} ${ctx}`);
    } else {
      if (!(stroke === 'bump' && own === 'same')) near(got.b, want.b, tol.b, `b ${ctx}`);
      near(got.z, want.z, tol.z, `z ${ctx}`);
    }
    n++;
  }
  ok(n > 4000, `only ${n} drags checked`);
});

t('on CLICKS every arrow press moves a damper the way it points', () => {
  const T = { horizon: [[1.4, 1.5], [1.8, 2], [3, 3.4], [5, 6], [8, 9]], beamng: [[1400, 1500], [2100, 2600], [2400, 2600], [7000, 8000]] };
  const stuck = [];
  for (const [gm, pairs] of Object.entries(T)) for (const rideRef of REFS) for (const [F, R] of pairs) for (const stroke of ['reb', 'bump']) {
    const k = stroke + 'Man', c = solve(CH, { gameMode: gm, rideRef, dampCharMode: 'man', dampingMode: 'man',
      rebManF: F, rebManR: R, bumpManF: F, bumpManR: R });
    for (const [db, dz] of [[1, 0], [-1, 0], [5, 0], [-5, 0], [0, 1], [0, -1]]) {
      const p = M.pillNudge(stroke, db, dz, c), f = p[k + 'F'], r = p[k + 'R'], at = `${gm} ${rideRef} ${stroke} ${F}/${R} (${db},${dz}) -> ${f}/${r}`;
      if (!(db ? (r / f - R / F) * db > 0 : (f + r - F - R) * dz > 0)) stuck.push(at);
      // Across keeps the Ride Ref's axle, as a drag does.
      if (db && rideRef !== 'shared') ok(rideRef === 'front' ? f === F : r === R, `moved the ${rideRef} axle: ${at}`);
    }
  }
  ok(!stuck.length, `${stuck.length} presses did nothing or went back, first ${stuck[0]}`);
});

t('on CLICKS an arrow at the end of the range moves the other axle, or nothing', () => {
  const at = (F, R, db, dz) => { const c = solve(CH, { rideRef: 'front', dampCharMode: 'man', rebManF: F, rebManR: R }), p = M.pillNudge('reb', db, dz, c); return [p.rebManF, p.rebManR]; };
  ok(at(1.5, 1, -1, 0).join() === '1.6,1', `rear on the floor, left: ${at(1.5, 1, -1, 0)}`);
  ok(at(1, 1, 0, -1).join() === '1,1', `both on the floor, down: ${at(1, 1, 0, -1)}`);
});

t('no move writes nothing new, whatever decimals are stored', () => {
  const c = solve(CH, { reboundZeta: 58.37, dampingBias: -3.52, bumpBalMode: 'sync', bumpDampingBias: 2.27, bumpRatio: 38.41 });
  for (const stroke of ['reb', 'bump']) for (const [k, v] of Object.entries(M.pillPatch(stroke, dotOf(c, stroke), c)))
    ok(v === c.fe[k], `${k}: ${c.fe[k]} -> ${v}`);
});

t('a straight up drag leaves a stored bias alone', () => {
  const c = solve(CH, { dampingBias: -3.52 }), d = dotOf(c), p = M.pillPatch('reb', { b: d.b, z: d.z - 12 }, c);
  ok((p.dampingBias ?? -3.52) === -3.52, `bias ${p.dampingBias}`);
});

t('bump on SAME moves up and down only', () => {
  for (const bm of ['ratio', 'independent', 'landing']) {
    const p = M.pillPatch('bump', { b: 20, z: 30 }, solve(CH, bumpFields(bm, 'horizon')));
    ok(!('bumpDampingBias' in p), `${bm}: no bias`);
  }
});

t('EQUAL CATCH moves up and down only, and lands', () => {
  for (const rideRef of REFS) for (const z of [45, 60, 75]) { // under about 34 this car's rear sits on the 1-click floor
    const c = solve(CH, { rideRef, dampingMode: 'landing', bumpBalMode: 'catch', bumpDampingBias: 5 });
    const p = M.pillPatch('bump', { b: 20, z }, c);
    ok(Object.keys(p).join() === 'landingPct', Object.keys(p).join());
    near(dotOf(after(c, p), 'bump').z, z, 0.1, `${rideRef} z`);
  }
});

t('BUMP RATIO of MANUAL rebound lands', () => {
  const c = solve(CH, rebFields('man', 'horizon')), z = dotOf(c).z * 0.4;
  near(dotOf(after(c, M.pillPatch('bump', { b: 0, z }, c)), 'bump').z, z, 0.06, 'z');
});

t('exact: a typed axle keeps the other to 0.001', () => {
  const c = solve(CH, { reboundZeta: 58, dampBalMode: 'sync' }), a = M.pillAskOf(c).reb;
  const p = M.pillPatch('reb', M.pillDotOf(refOf(c), { zF: 61.234, zR: a.zR }), c, true), b = M.pillAskOf(after(c, p)).reb;
  near(b.zF, 61.234, 0.002, 'front'); near(b.zR, a.zR, 0.002, 'rear');
});

console.log('\nThe toggle, as stored');

t('a typed damper is what prints, and the other axle stays', () => {
  const KEY = { reb: ['rebF', 'rebR'], bump: ['bumpF', 'bumpR'] };
  let n = 0;
  for (const c of cases()) for (const stroke of ['reb', 'bump']) for (const [i, ax] of ['F', 'R'].entries()) for (const k of [0.85, 1.12]) {
    const phys = M.isPhysical(c.fe.gameMode), step = phys ? 100 : 0.1, max = phys ? Infinity : c.fe.gameMode === 'motorsport' ? 40 : 20;
    const [mine, other] = [KEY[stroke][i], KEY[stroke][1 - i]];
    const v = Math.max(1, Math.min(max, +(Math.round(c.tune[mine] * k / step) * step).toFixed(6)));
    const p = M.pillType(stroke, ax, v, c), got = after(c, p);
    const at = (key, lo, hi) => p[key] != null && (p[key] <= lo || p[key] >= hi);
    if (at('dampingBias', -50, 50) || at('bumpDampingBias', -50, 50) || at('bumpRatio', 1, 100) || at('landingPct', 10, 600) || at('bumpZeta', 1, 115) || at('settleTarget', 0.1, 4)) continue;
    n++;
    const what = `${c.name} ${mine} ${c.tune[mine]} → ${v}`, tied = stroke === 'bump' && c.bm !== 'man' && (c.bb === 'same' || c.bb === 'catch');
    // A pair that moves together stops where its other end meets the click range.
    if (tied && got.tune.dampClamp.bmp && Math.abs(got.tune[mine] - v) > step * 1.001) { ok(got.tune[other] <= 1.001 || got.tune[other] >= max - 1e-3, `${what}: clamped, with ${other} at ${got.tune[other]}`); continue; }
    near(got.tune[mine], v, step * 1.001, what);
    if (!tied) near(got.tune[other], c.tune[other], step * 1.001, `${what}: ${other}`);
  }
  ok(n > 5000, `only ${n} cases`);
});

t('across and up: one mapping, whatever the size', () => {
  near(M.pillX(7, 7, 240), 120, 1e-9, 'the middle'); near(M.pillX(37, 7, 168), 168, 1e-9, 'the right edge');
  near(M.pillY(90, 340), 0, 1e-9, 'the top'); near(M.pillY(10, 238), 238, 1e-9, 'the bottom');
  near(M.pillWide(50), 30, 1e-9, 'half width at the middle'); near(M.pillWide(90), 0, 1e-6, 'at the top');
});

t("★ LOAD: a build's preset dampers, and nothing else", () => {
  const keys = Object.keys(M.sectionDefaults('dampers')).sort().join();
  for (const b of Object.keys(M.BUILD_PRESET_MAP)) {
    const p = M.pillPresetPatch(b);
    ok(p && Object.keys(p).sort().join() === keys, `${b}: ${p && Object.keys(p)}`);
    ok(Object.values(p).every(v => v !== undefined), `${b} has an undefined value`);
  }
  const p = M.pillPresetPatch('rally');
  ok(p.reboundZeta === 58 && p.bumpRatio === 38 && p.dampingBias === -3.52, JSON.stringify(p));
});

t('the plain words follow the dots', () => {
  const say = fe => M.pillSays(solve(CH, fe));
  ok(say({ reboundZeta: 50, bumpRatio: 50 }) === 'Soft body, normal over kerbs. Even front to rear.', say({ reboundZeta: 50, bumpRatio: 50 }));
  ok(say({ reboundZeta: 85, bumpRatio: 60, dampingBias: -20 }) === 'Held tight, firm over kerbs. Rotates more turning in.', say({ reboundZeta: 85, bumpRatio: 60, dampingBias: -20 }));
  ok(say({ reboundZeta: 30, bumpRatio: 40, dampingBias: 6 }) === 'Loose body, soaks up kerbs. A touch steadier turning in.', say({ reboundZeta: 30, bumpRatio: 40, dampingBias: 6 }));
});

t('off by default, and a bad value takes its default', () => {
  ok(JSON.stringify(M.PILL_UI_DEF) === '{"on":false,"rock":true,"drop":true}', JSON.stringify(M.PILL_UI_DEF));
  const same = (v, want) => ok(JSON.stringify(M.repairPillUI(v)) === JSON.stringify(want), `${JSON.stringify(v)} -> ${JSON.stringify(M.repairPillUI(v))}`);
  same({ on: 'yes' }, { on: false, rock: true, drop: true });
  same({ on: true, rock: false, drop: 1, extra: 3 }, { on: true, rock: false, drop: true });
  same(null, { on: false, rock: true, drop: true });
});

console.log('\nThe landing line');

const catches = (c, { zF, zR }) => [M.landingCatchDrop(zF, c.tune.fHz, c.ch.rideHeightF), M.landingCatchDrop(zR, c.tune.rHz, c.ch.rideHeightR)];
const LAND = [];
for (const rideRef of REFS) for (const sp of SPRINGS) for (const landingPct of [40, 95, 160]) for (const dampBalMode of MODES)
  LAND.push(solve(CH, { rideRef, ...sp, landingPct, dampBalMode, dampingBias: -6 }));

t('the line is the softest bump that catches the drop at both ends', () => {
  let n = 0, tight = 0;
  for (const c of LAND) {
    const L = M.pillLandingOf(c), mid = M.pillMidOf(c), ref = refOf(c);
    near(L.pts[0].b, mid - 30, 1e-9, 'left end'); near(L.pts[L.pts.length - 1].b, mid + 30, 1e-9, 'right end');
    ok(L.pts.length >= 61 && L.drop === c.physics.landingDrop, 'points');
    for (const p of L.pts) {
      const pair = M.pillPairOf(ref, p);
      if (Math.max(pair.zF, pair.zR) >= M.LANDING_ZETA_MAX - 0.01 || Math.min(pair.zF, pair.zR) <= M.LANDING_ZETA_MIN + 0.01) continue;
      n++;
      ok(Math.min(...catches(c, pair)) >= L.drop * 0.999, `${ref} b ${p.b}: catches ${catches(c, pair)} of ${L.drop}`);
      if (p.z > 2) { tight++; ok(Math.min(...catches(c, M.pillPairOf(ref, { b: p.b, z: p.z - 1 }))) < L.drop, `${ref} b ${p.b}: one softer still catches it`); }
    }
  }
  ok(n > 2000 && tight > 2000, `only ${n} points checked`);
});

t('at its bend both ends catch the same drop', () => {
  let n = 0;
  for (const c of LAND) {
    const L = M.pillLandingOf(c), z = L.pts.reduce((m, p) => Math.abs(p.b - L.bend) < Math.abs(m.b - L.bend) ? p : m);
    if (Math.abs(z.b - L.bend) > 1e-9) continue; // off the pill
    const pair = M.pillPairOf(refOf(c), z), [f, r] = catches(c, pair);
    if (Math.max(pair.zF, pair.zR) >= M.LANDING_ZETA_MAX - 0.01 || Math.min(pair.zF, pair.zR) <= M.LANDING_ZETA_MIN + 0.01) continue;
    n++; near(f / r, 1, 0.005, 'front ÷ rear catch');
  }
  ok(n > 30, `only ${n} bends`);
});

t('no ride heights, no line', () => {
  for (const fe of [{}, { dampingMode: 'landing' }, { dampingMode: 'landing', bumpBalMode: 'catch' }]) ok(M.pillLandingOf(solve({}, fe)) === null, JSON.stringify(fe));
});

t('dragging the line puts it where it is dropped, and moves dampers only under LANDING', () => {
  let n = 0;
  for (const c0 of LAND) for (const dampingMode of ['ratio', 'landing']) {
    const c = solve(c0.ch, { ...c0.fe, dampingMode }), at = { b: M.pillMidOf(c) - 15, z: rnd(25, 60) };
    const patch = M.pillDropPatch(at, c), d = after(c, patch);
    ok(Object.keys(patch).join() === 'landingPct', Object.keys(patch).join());
    if (patch.landingPct === M.LANDING_PCT_MIN || patch.landingPct === M.LANDING_PCT_MAX) continue;
    n++;
    const p = M.pillLandingOf(d).pts.find(q => Math.abs(q.b - at.b) < 1e-9);
    near(p.z, at.z, 0.6, `${refOf(c)} ${dampingMode} line`);
    if (dampingMode === 'ratio') for (const k of ['rebF', 'rebR', 'bumpF', 'bumpR']) ok(d.tune[k] === c.tune[k], `${k} moved under RATIO`);
  }
  ok(n > 150, `only ${n} drags`);
});

t('a push past the line’s end never moves the drop the other way', () => {
  const c = solve(CH, { landingPct: 600 }), b = M.pillMidOf(c) - 15;
  ok(M.pillDropPatch({ b, z: 90 }, c, 1).landingPct === 600, 'up from the top');
  const s = solve(CH, { landingPct: 10 });
  ok(M.pillDropPatch({ b, z: 1 }, s, -1).landingPct === 10, 'down from the bottom');
});

console.log('\nRock');

const delayOf = c => M.bumpDelayOf(c.ch.wheelbase, M.bumpMphOf(c.physics, c.fe.targetSpeed));
const rockAt = (c, dot) => {
  const p = M.pillPairOf(refOf(c), dot), u = M.pillBumpRule(c)(p);
  return M.rockBackOf({ hz: c.tune.fHz, reb: p.zF, bmp: u.zF }, { hz: c.tune.rHz, reb: p.zR, bmp: u.zR }, delayOf(c));
};
const ROCK = [];
for (const rideRef of REFS) for (const rideStiffness of [0.9, 2.2, 5]) for (const rearHzMult of [0.92, 1.15]) for (const bump of [{ bumpRatio: 50 }, { dampingMode: 'independent', bumpZeta: 30 }])
  ROCK.push(solve(CH, { rideRef, rideStiffness, rearHzMult, ...bump }));

t('the bump rule gives the bump the tune asks for, at the rebound it has', () => {
  for (const c of cases()) {
    const a = M.pillAskOf(c), u = M.pillBumpRule(c)(a.reb);
    near(u.zF, a.bump.zF, 0.02, `${c.name} front`); near(u.zR, a.bump.zR, 0.02, `${c.name} rear`);
  }
});

t('the bump rule at another rebound is what the app solves there', () => {
  let n = 0;
  for (const c of cases()) {
    if (c.rm === 'man') continue;
    const d = after(c, M.pillPatch('reb', { b: M.pillMidOf(c) + 8, z: 47 }, c)), a = M.pillAskOf(d), u = M.pillBumpRule(c)(a.reb);
    // HYBRID on SHARED has an anchor off the pair's mean.
    near(u.zF, a.bump.zF, 0.15, `${c.name} front`); near(u.zR, a.bump.zR, 0.15, `${c.name} rear`); n++;
  }
  ok(n > 500, `only ${n}`);
});

t('every cell is the rock-back DYNAMICS prints', () => {
  let n = 0, worst = 0;
  for (const c of ROCK) {
    const F = M.pillRockField(c), mid = M.pillMidOf(c);
    ok(F.cells.length === 22 && F.cells.every(r => r.length === 21), 'grid');
    F.cells.forEach((row, j) => row.forEach((v, i) => {
      const dot = { b: mid - 30 + i * 3, z: 11.25 + j * 3.75 }, p = M.pillPairOf(refOf(c), dot);
      if (Math.max(p.zF, p.zR) > 100) { ok(v === null, `a cell past 100% reads ${v}`); return; }
      n++; const want = rockAt(c, dot); worst = Math.max(worst, Math.abs(v - want));
      near(v, want, 0.4, `${refOf(c)} ${c.tune.fHz.toFixed(2)}/${c.tune.rHz.toFixed(2)} Hz at ${dot.b.toFixed(0)}, ${dot.z}`);
    }));
  }
  ok(n > 5000, `only ${n} cells`); console.log(`       worst cell ${worst.toFixed(3)} points out`);
});

t('the contour is where it reads 10%', () => {
  let n = 0;
  for (const c of ROCK) for (const run of M.pillRockField(c).limit) for (const p of run) { n++; near(rockAt(c, p), 10, 0.5, `${refOf(c)} ${c.tune.fHz.toFixed(2)} Hz at ${p.b.toFixed(1)}, ${p.z.toFixed(1)}`); }
  ok(n > 100, `only ${n} points`);
});

t('one field is quick enough to redraw on a change', () => {
  M.pillRockField(ROCK[0]);
  const t0 = process.hrtime.bigint(); for (let i = 0; i < 10; i++) M.pillRockField(ROCK[i]);
  const ms = Number(process.hrtime.bigint() - t0) / 1e7;
  ok(ms < 40, `${ms.toFixed(1)} ms`); console.log(`       ${ms.toFixed(1)} ms a field`);
});

console.log('\nThe car');

// Soft to stiff, floaty to tied down, small and huge drops, a slow Target Speed (a late rear wheel).
const CARS = [];
for (const rideRef of ['front', 'shared']) for (const rideStiffness of [0.9, 2.2, 5]) for (const reboundZeta of [12, 45, 95]) for (const landingPct of [20, 95, 600])
  for (const sp of [{ rearHzMult: 0.92 }, { rearHzMult: 1.4 }, { rearHzMode: 'flatRide', targetSpeed: 20 }])
    CARS.push(solve(CH, { rideRef, rideStiffness, rearHzMode: 'multiplier', ...sp, reboundZeta, landingPct }));
// Slammed, raked, a tall truck, a small city car, odd tyres.
const STANCES = [{ rideHeightF: 0.06, rideHeightR: 0.07 }, { rideHeightF: 0.10, rideHeightR: 0.18 }, { rideHeightF: 0.30, rideHeightR: 0.32, wheelbase: 3.4, tyreF: '315/70R17', tyreR: '315/70R17' },
  { rideHeightF: 0.12, rideHeightR: 0.12, wheelbase: 2.2, tyreF: '165/65R14', tyreR: '165/65R14' }, { tyreF: '245/35R19', tyreR: '345/30R20', wheelbase: 2.65 }]
  .flatMap(ch => [40, 150, 600].map(landingPct => solve({ ...CH, ...ch }, { landingPct })));
const clips = () => [...CARS, ...STANCES].flatMap(c => ['bump', 'drop'].map(k => ({ c, k, clip: M.pillCarClip(k, c), name: `${k} ${c.tune.fHz.toFixed(2)}/${c.tune.rHz.toFixed(2)} Hz ${c.fe.reboundZeta}% drop ${c.fe.landingPct}` })));
const frames = clip => { const out = [], dt = clip.rate / 60; for (let t = 0; t < clip.dur; t += dt) out.push(clip.at(t)); return [...out, clip.at(clip.dur)]; };

t('a wheel never leaves its arch', () => {
  for (const { c, clip, name } of clips()) for (const p of [...frames(clip), clip.still])
    ok(p.wf - p.f <= M.pillCarOf(c).gap[0] + 1e-6 && p.wr - p.r <= M.pillCarOf(c).gap[1] + 1e-6, `${name}: ${(p.wf - p.f).toFixed(1)} / ${(p.wr - p.r).toFixed(1)} px into the arch`);
});

t('nothing jumps between two frames, and every clip starts and ends still', () => {
  for (const { k, clip, name } of clips()) {
    const all = frames(clip);
    ok(all.every(p => [p.f, p.r, p.wf, p.wr, p.up].every(Number.isFinite)), `${name}: not finite`);
    all.slice(1).forEach((p, i) => { for (const a of ['f', 'r', 'wf', 'wr', 'up']) ok(Math.abs(p[a] - all[i][a]) < 3, `${name}: ${a} jumps ${(p[a] - all[i][a]).toFixed(1)} px`); });
    const end = all[all.length - 1]; for (const a of ['f', 'r', 'wf', 'wr', 'up']) near(end[a], 0, 0.05, `${name} ends with ${a}`);
    if (k === 'bump') for (const a of ['f', 'r', 'wf', 'wr']) near(all[0][a], 0, 1e-9, `${name} starts with ${a}`);
    ok(clip.dur / clip.rate <= 5, `${name}: ${(clip.dur / clip.rate).toFixed(1)} s`);
  }
});

t('on a bump the nose goes up first, and the still is where it has rocked back furthest', () => {
  for (const { c, k, clip, name } of clips()) {
    if (k !== 'bump') continue;
    const lean = frames(clip).map(p => p.f - p.r), first = lean.find(v => Math.abs(v) > 0.05);
    ok(first > 0, `${name}: first lean ${first}`);
    if (rockAt(c, dotOf(c)) > 8) ok(clip.still.f - clip.still.r < 0, `${name}: the still leans ${clip.still.f - clip.still.r}`);
  }
});

t('every tune of a car takes the same bump, and leans back by exactly its rock-back', () => {
  let n = 0;
  for (const { c, k, clip, name } of clips()) {
    if (k !== 'bump') continue;
    const step = Math.min(M.PILL_CAR.step, ...M.pillCarOf(c).gap);
    near(Math.max(...frames(clip).map(p => p.up)), step, 1e-9, `${name} bump`);
    const back = M.rockBackOf({ hz: c.tune.fHz, reb: c.tune.zetaF, bmp: c.tune.bumpZetaF }, { hz: c.tune.rHz, reb: c.tune.zetaR, bmp: c.tune.bumpZetaR }, delayOf(c));
    // rockBackOf looks 8 s ahead; the clip is shorter, so a floaty car can peak after it.
    const drawn = (clip.still.r - clip.still.f) / step * 100;
    ok(drawn <= back + 0.5, `${name}: leans ${drawn} of ${back}`);
    if (c.fe.reboundZeta >= 45 && c.tune.fHz > 1.5) { n++; near(drawn, back, 0.5, `${name} lean`); }
  }
  ok(n > 50, `only ${n}`);
});

t('a drop squashes each end by its real travel, at the drawn car’s own scale', () => {
  for (const c of [...CARS, ...STANCES]) {
    const clip = M.pillCarClip('drop', c), all = frames(clip), { px } = M.pillCarOf(c), T = [c.ch.rideHeightF * 0.88, c.ch.rideHeightR * 0.88];
    const got = catches(c, { zF: c.tune.bumpZetaF, zR: c.tune.bumpZetaR }), deep = i => Math.min(1, Math.sqrt(c.physics.landingDrop / got[i])) * T[i] * px;
    near(-Math.min(...all.map(p => p.f)), deep(0), 0.4, 'front'); near(-Math.min(...all.map(p => p.r)), deep(1), 0.4, 'rear');
    ok(all[0].wf <= c.physics.landingDrop * px + 1e-6, 'fall');
  }
});

t('it stands at its ride heights, wheelbase and tyre sizes', () => {
  const px = 220 / 2.7, k = M.pillCarOf(solve(CH, {}));
  near(k.px, px, 1e-9, 'scale'); near(k.r[0], 0.32135 * px, 1e-6, '265/35R18'); near(k.rim[0], 0.2286 * px, 1e-6, '18 in rim');
  near(k.gap[0], RH.rideHeightF * 0.88 * px, 1e-9, 'front gap is its travel'); near(k.gap[1], RH.rideHeightR * 0.88 * px, 1e-9, 'rear gap');
  const at = ch => M.pillCarOf(solve({ ...CH, ...ch }, {}));
  ok(at({ rideHeightF: 0.10 }).lift[0] < k.lift[0] && at({ rideHeightF: 0.10 }).lift[1] === k.lift[1], 'a lower front drops the front alone');
  near(k.lift[0] - at({ rideHeightF: 0.10 }).lift[0], 0.04 * 0.88 * px, 1e-9, 'by its share');
  ok(at({ wheelbase: 3.2 }).r[0] < k.r[0] && at({ tyreF: '265/45R18' }).r[0] > k.r[0], 'a longer car has smaller wheels for its length');
  // The top of the arch sits exactly the gap above the tyre, whatever the car.
  for (const c of STANCES) { const a = M.pillCarOf(c); for (const i of [0, 1]) near((M.PILL_CAR.hub - a.arch[i] - a.lift[i]) - (M.PILL_CAR.road - 2 * a.r[i]), -a.gap[i], 1e-9, 'arch over tyre'); }
  const none = M.pillCarOf(solve({}, {})); ok(none.gap[0] === none.gap[1] && none.gap[0] > 5, 'a plain stance without ride heights');
});

t('any car fits its box', () => {
  for (const c of [...STANCES, ...[0.01, 0.4, 9].map(wheelbase => solve({ ...CH, wheelbase }, {})), solve({ ...CH, tyreF: '265', tyreR: '' }, {}), solve({ ...CH, rideHeightF: 0.001, rideHeightR: 2 }, {})]) {
    const a = M.pillCarOf(c), n = JSON.stringify(a);
    ok(!/null/.test(n) && Math.max(...a.r) <= 32 + 1e-9 && Math.max(...a.gap) <= 24 + 1e-9 && Math.max(...a.arch) <= 38, n);
    for (const k of ['bump', 'drop']) for (const p of frames(M.pillCarClip(k, c))) ok([p.f, p.r, p.wf, p.wr].every(Number.isFinite) && 43 - Math.max(p.f + a.lift[0], p.r + a.lift[1]) > -1, `${k}: roof off the top ${JSON.stringify(p)} ${n}`);
  }
});

t('no ride heights, no drop to play', () => ok(M.pillCarClip('drop', solve({}, {})) === null && M.pillCarClip('bump', solve({}, {})) !== null, 'clip'));

console.log('\nWhat a change did');

const P = { rebF: '5.8', rebR: '6.4', bumpF: '3.3', bumpR: '3.6', rock: '0.3' };
t('report: one damper, with the line picked and ROCK', () => {
  eq(M.pillReport(P, { ...P, rebR: '5.4', rock: '5.8' }, 'TIME'), 'TIME: rear rebound 6.4 → 5.4 · ROCK 0.3 → 5.8%');
});
t('report: rear rebound and rear bump, no line', () => {
  eq(M.pillReport(P, { ...P, rebR: '5.4', bumpR: '3.0' }), 'Rear rebound 6.4 → 5.4 · rear bump 3.6 → 3.0');
});
t('report: both ends of a stroke give the pair', () => {
  eq(M.pillReport(P, { ...P, rebF: '6.0', rebR: '6.6' }), 'Rebound 5.8 / 6.4 → 6.0 / 6.6');
});
t('report: nothing printed changed is null, whatever was picked', () => {
  eq(M.pillReport(P, { ...P }, 'TIME'), null);
});
t('report: ROCK alone is worth saying', () => {
  eq(M.pillReport(P, { ...P, rock: '0.4' }), 'ROCK 0.3 → 0.4%');
});
t('report: ROCK goes first when it would pass two lines', () => {
  const w = { rebF: '4200', rebR: '5100', bumpF: '2100', bumpR: '2600', rock: '0.3' };
  const s = M.pillReport(w, { rebF: '4300', rebR: '4400', bumpF: '2200', bumpR: '2300', rock: '5.8' }, 'TIME');
  eq(s, 'TIME: rebound 4200 / 5100 → 4300 / 4400 · bump 2100 / 2600 → 2200 / 2300');
  ok(s.length <= M.PILL_REPORT_MAX, `${s.length} characters`);
});
t('pillPrinted: the dampers as the output prints them, and ROCK', () => {
  for (const gameMode of ['horizon', 'motorsport', 'beamng']) {
    const c = solve(CH, { gameMode }), p = M.pillPrinted(c);
    for (const [k, v] of Object.entries(p)) ok(v && !/NaN|undefined/.test(v), `${gameMode} ${k}: ${v}`);
    for (const k of ['reb', 'bump']) for (const ax of ['F', 'R']) {
      const o = M.manOutAx(k, c.ch, gameMode, null, ax, c.tune[k + ax]);
      eq(p[k + ax], o.value.toFixed(o.decimals), `${gameMode} ${k}${ax}`);
    }
  }
});

t('the landing chip points to a line that is off the pill', () => {
  eq(M.pillChipText('3.8 in', 6), '3.8 in ▾'); eq(M.pillChipText('3.8 in', 95), '3.8 in ▴');
  for (const z of [10, 40, 90]) eq(M.pillChipText('3.8 in', z), '3.8 in', `at ${z}`);
});

console.log('\nWhere a dot cannot go');

t('a bias past ±50 stops there', () => {
  const c = solve(CH, { bumpBalMode: 'standard' });
  ok(M.pillPatch('bump', { b: 70, z: 30 }, c).bumpDampingBias === -50, 'rear'); ok(M.pillPatch('bump', { b: -70, z: 30 }, c).bumpDampingBias === 50, 'front');
});

t('a drop past 10–600% stops there', () => {
  const c = solve({ ...CH, rideHeightF: 0.4, rideHeightR: 0.4 }, { dampingMode: 'landing', rideStiffness: 4 });
  ok(M.pillPatch('bump', { b: 0, z: 90 }, c).landingPct === M.LANDING_PCT_MAX, 'top');
  const s = solve({ ...CH, rideHeightF: 0.03, rideHeightR: 0.03 }, { dampingMode: 'landing', rideStiffness: 0.6 });
  ok(M.pillPatch('bump', { b: 0, z: 1 }, s).landingPct === M.LANDING_PCT_MIN, 'bottom');
});

t('EQUAL CATCH with an axle on the 1-click floor stays finite and in range', () => {
  for (const z of [2, 6, 12]) {
    const c = solve({ ...CH, weight: 1500 }, { dampingMode: 'landing', bumpBalMode: 'catch', landingPct: 10, bumpDampingBias: 40 });
    const { landingPct } = M.pillPatch('bump', { b: 0, z }, c);
    ok(Number.isFinite(landingPct) && landingPct >= M.LANDING_PCT_MIN && landingPct <= M.LANDING_PCT_MAX, `drop ${landingPct}`);
  }
});

console.log(`\n${pass} passed, ${fail} failed\n`);
process.exit(fail ? 1 : 0);
