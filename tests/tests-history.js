// SUSP.OS — undo / redo history core tests
// Run with: node tests/tests-history.js
// No dependencies required.
//
// THIS FILE READS index.html and tests the makeHistory that ships. It covers the pure core only:
// stacks, bursts, labels, the cap and no-op handling. The wiring — which setters record, when a
// burst ends, which effects stand down during a restore — lives in App and needs the browser
// (docs/CODE_MAP.md, "Testing reality").
//
// It also runs the shipped usePersist, the store under every one of those snapshots: same-tick
// function updates compose, localStorage is written before set() returns, and rehydration.
//
// If the slice() markers below stop matching, index.html has been reorganised — fix the markers
// rather than deleting the test.

const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const slice = (a, b) => {
  const i = src.indexOf(a), j = src.indexOf(b, i);
  if (i < 0 || j < 0 || j <= i) throw new Error(`index.html slice failed: "${a}" .. "${b}"`);
  return src.slice(i, j);
};

const M = new Function(
  slice('const HISTORY_CAP=', '// ── GARAGE entry model') +
  '\nreturn{HISTORY_CAP,sameSnap,makeHistory};'
)();

let pass = 0, fail = 0;
const t = (name, fn) => {
  try { fn(); pass++; console.log(`  ✓  ${name}`); }
  catch (e) { fail++; console.log(`  ✗  ${name}\n       ${e.message}`); }
};
const section = s => console.log(`\n── ${s} ──`);
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
const eq = (got, want, what) =>
  assert(M.sameSnap(got, want), `${what}: got ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);

// App rebuilds its snapshot object on every render. `render` mimics that: a fresh object each
// call, so identity means "nothing rendered since", exactly as close() relies on.
const S = v => ({ ch: { w: v }, fe: {}, dr: {}, al: {}, dnaApplied: null });
const render = v => S(v);

section('commit / undo / redo');

t('undo returns the state before a commit, redo returns the state after', () => {
  const h = M.makeHistory();
  h.commit(render(1), 'load');
  eq(h.undo(render(2)), S(1), 'undo');
  eq(h.redo(render(1)), S(2), 'redo');
  assert(h.canUndo && !h.canRedo, 'after redo: undo available, redo empty');
});

t('a kept step survives as a no-op: close, undo and redo leave it to restore', () => {
  // LOAD CAR between two cars with one chassis changes nothing in the snapshot, only the car
  // you're on, which App keeps beside it; the step must still be there for ↩ to put the car back.
  const kept = new WeakSet();
  const h = M.makeHistory(undefined, s => kept.has(s));
  h.commit(render(1), 'edit');
  const pre = render(2); kept.add(pre);
  h.commit(pre, 'load car');
  assert(!h.close(render(2)), 'close dropped the kept step');
  const at = render(2);
  assert(h.undo(at) === pre, 'undo skipped the kept step');
  kept.add(at); // App marks the snapshot it leaves, so ↪ can take the car back too
  assert(h.redo(render(2)) === at, 'redo skipped the kept step');
});

t('multi-step round trip lands on every state in order', () => {
  const h = M.makeHistory();
  h.commit(render(1), 'a'); h.commit(render(2), 'b'); h.commit(render(3), 'c');
  eq(h.undo(render(4)), S(3), 'undo 1'); eq(h.undo(render(3)), S(2), 'undo 2'); eq(h.undo(render(2)), S(1), 'undo 3');
  assert(h.undo(render(1)) === null, 'nothing past the first state');
  eq(h.redo(render(1)), S(2), 'redo 1'); eq(h.redo(render(2)), S(3), 'redo 2'); eq(h.redo(render(3)), S(4), 'redo 3');
  assert(h.redo(render(4)) === null, 'nothing past the last state');
});

t('a new change after undo empties redo', () => {
  const h = M.makeHistory();
  h.commit(render(1), 'a'); h.commit(render(2), 'b');
  h.undo(render(3));
  assert(h.canRedo, 'redo available after undo');
  h.record(render(2));
  assert(!h.canRedo, 'record cleared redo');
  h.close(render(9));
  h.undo(render(9)); h.commit(render(2), 'x');
  assert(!h.canRedo, 'commit cleared redo');
});

t('labels follow the step across undo and redo', () => {
  const h = M.makeHistory();
  h.commit(render(1), 'apply DNA GT3');
  assert(h.undoLabel === 'apply DNA GT3', `undoLabel ${h.undoLabel}`);
  h.undo(render(2));
  assert(h.redoLabel === 'apply DNA GT3' && h.undoLabel === null, `redoLabel ${h.redoLabel}`);
});

t('dnaApplied is part of the snapshot, so undoing APPLY restores the link state', () => {
  const h = M.makeHistory();
  const before = { ...S(1), dnaApplied: null };
  h.commit(before, 'apply DNA');
  const after = { ...S(2), dnaApplied: { name: 'GT3' } };
  eq(h.undo(after).dnaApplied, null, 'undo clears the link');
  eq(h.redo({ ...before }).dnaApplied, { name: 'GT3' }, 'redo restores it');
});

section('bursts');

t('every change in one burst is one step', () => {
  const h = M.makeHistory();
  assert(h.record(render(1)) === true, 'first change opens a step');
  assert(h.record(render(2)) === false && h.record(render(3)) === false, 'later changes extend it');
  h.close(render(4));
  eq(h.undo(render(4)), S(1), 'undo goes to before the burst');
  assert(!h.canUndo, 'only one step');
});

t('closing a burst starts a new step on the next change', () => {
  const h = M.makeHistory();
  h.record(render(1)); h.close(render(2));
  h.record(render(2)); h.close(render(3));
  eq(h.undo(render(3)), S(2), 'second step'); eq(h.undo(render(2)), S(1), 'first step');
});

t('a commit mid-burst is still its own step', () => {
  const h = M.makeHistory();
  h.record(render(1));
  h.commit(render(2), 'load');
  eq(h.undo(render(3)), S(2), 'undo the commit'); eq(h.undo(render(2)), S(1), 'then the burst');
});

section('no-op steps');

t('close drops a step that changed nothing once it has rendered', () => {
  const h = M.makeHistory();
  h.commit(render(1), 'a');
  h.record(render(2));
  assert(h.close(render(2)) === true, 'dropped');
  eq(h.undo(render(2)), S(1), 'undo skips straight to the real step');
});

t('close keeps a step when nothing has rendered yet (same snapshot object)', () => {
  const h = M.makeHistory();
  const cur = render(1);
  h.record(cur);
  assert(h.close(cur) === false, 'kept — the change may not have rendered');
  assert(h.canUndo, 'still undoable');
});

t('undo and redo skip leftover no-op entries', () => {
  const h = M.makeHistory();
  h.commit(render(1), 'a');
  h.commit(render(2), 'no-op');
  eq(h.undo(render(2)), S(1), 'undo skipped the no-op');
  assert(h.undo(render(1)) === null && !h.canUndo, 'stack empty');
});

section('cap');

t(`past is capped at HISTORY_CAP (${M.HISTORY_CAP}), dropping the oldest`, () => {
  const h = M.makeHistory();
  for (let i = 0; i < M.HISTORY_CAP + 25; i++) h.commit(render(i), 'c');
  let n = 0, last;
  for (let cur = render(M.HISTORY_CAP + 25); ; n++) {
    const s = h.undo(cur); if (!s) break; last = s; cur = { ...s };
  }
  assert(n === M.HISTORY_CAP, `undo steps ${n}`);
  eq(last, S(25), 'oldest kept');
});

// usePersist, the shipped hook, run against a one-component stand-in for React's hooks and an
// in-memory localStorage. `render` re-runs the component with the hook slots it had last time,
// as React would; set() only queues the new value until the next render.
section('usePersist');

// Two hosts given one `store` are two tabs on one origin; hear(key) is the browser telling a tab that
// another one wrote that key.
const mkHost = (stored, store = new Map(Object.entries(stored || {}))) => {
  const slots = [], listeners = [];
  let at = 0, writes = 0;
  const useState = init => {
    const k = at++;
    if (!(k in slots)) slots[k] = { v: typeof init === 'function' ? init() : init };
    const s = slots[k];
    return [s.v, nv => { s.v = typeof nv === 'function' ? nv(s.v) : nv; }];
  };
  const useRef = init => { const k = at++; if (!(k in slots)) slots[k] = { current: init }; return slots[k]; };
  const useEffect = fn => { const k = at++; if (!(k in slots)) { slots[k] = true; fn(); } };  // mount only
  const window = { addEventListener: (type, fn) => { if (type === 'storage') listeners.push(fn); }, removeEventListener: () => {} };
  // room: the most characters any one value may take, as a full browser storage behaves: the write
  // throws and the stored value stays as it was. blocked: storage switched off, a different error.
  let room = Infinity, blocked = false;
  const localStorage = { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => {
    if (blocked) throw Object.assign(new Error('denied'), { name: 'SecurityError' });
    if (String(v).length > room) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' });
    store.set(k, String(v)); writes++;
  } };
  const P = new Function('useState', 'useRef', 'useEffect', 'window', 'localStorage',
    slice('const mergeDefaults=', '// ── Deploy check') + '\nreturn{usePersist,storageFull};')(useState, useRef, useEffect, window, localStorage);
  return { render: (...a) => { at = 0; return P.usePersist(...a); }, stored: k => JSON.parse(store.get(k)), has: k => store.has(k),
    writes: () => writes, hear: key => listeners.forEach(fn => fn({ key })),
    full: P.storageFull, limit: n => { room = n; }, block: () => { blocked = true; } };
};
const DEF = { cgHeight: 0.45, wheelbase: 2.7, rideHeightF: 0.13 };

t('two function updates in one tick compose (the RIDE HEIGHT → CG sync and the BEG/INT auto-scale)', () => {
  const h = mkHost();
  const [, set] = h.render('ch', DEF);
  set(p => ({ ...p, cgHeight: 0.44655 }));  // the CG sync effect
  set(p => ({ ...p, wheelbase: 2.75 }));    // the weight auto-scale effect, same mount pass
  const [now] = h.render('ch', DEF);
  eq(now, { cgHeight: 0.44655, wheelbase: 2.75, rideHeightF: 0.13 }, 'state');
  eq(h.stored('ch'), now, 'localStorage');
});

t('localStorage is written before set() returns (the GARAGE migration reads it back on mount)', () => {
  const h = mkHost();
  const [, set] = h.render('ch', DEF);
  set(p => ({ ...p, cgHeight: 0.5 }));
  eq(h.stored('ch').cgHeight, 0.5, 'stored without a render');
});

t('a value set replaces, and a later function update builds on it', () => {
  const h = mkHost();
  const [, set] = h.render('ch', DEF);
  set(p => ({ ...p, cgHeight: 0.5 }));
  set({ ...DEF, wheelbase: 3 });
  set(p => ({ ...p, rideHeightF: 0.1 }));
  eq(h.render('ch', DEF)[0], { ...DEF, wheelbase: 3, rideHeightF: 0.1 }, 'state');
});

t('updates across renders keep building on the latest value', () => {
  const h = mkHost();
  h.render('ch', DEF)[1](p => ({ ...p, cgHeight: 0.5 }));
  h.render('ch', DEF)[1](p => ({ ...p, wheelbase: 3 }));
  eq(h.render('ch', DEF)[0], { ...DEF, cgHeight: 0.5, wheelbase: 3 }, 'state');
});

t('rehydration merges stored keys over the defaults, then runs repair', () => {
  const h = mkHost({ ch: JSON.stringify({ cgHeight: 0.6, junk: 1 }) });
  const [v] = h.render('ch', DEF, x => { const { junk, ...rest } = x; return rest; });
  eq(v, { ...DEF, cgHeight: 0.6 }, 'state');
});

t('a repaired value is written back, so the next load does not judge the stored record again', () => {
  const h = mkHost({ ch: JSON.stringify({ cgHeight: 0.6 }) });
  h.render('ch', DEF, x => ({ ...x, rideHeightF: null }));
  eq(h.stored('ch'), { ...DEF, cgHeight: 0.6, rideHeightF: null }, 'stored');
});

t('a repair that changes nothing writes nothing', () => {
  const h = mkHost();
  h.render('ch', DEF, x => x);
  eq(h.has('ch'), false, 'wrote defaults');
});

section('a full browser storage (usePersist\'s third value, the checked write)');

t('a checked write the browser refuses changes nothing: state, storage and banner', () => {
  const h = mkHost({ g: '["old"]' });
  h.limit(10);
  const [, , trySet] = h.render('g', []);
  assert(trySet(l => ['a longer new entry', ...l]) === false, 'did not report the refusal');
  eq(h.render('g', [])[0], ['old'], 'state');
  eq(h.stored('g'), ['old'], 'stored');
  assert(!h.full.keys.size && h.full.gen === 0, 'raised the banner');
});

t('after a refusal the next update builds on the old list, not the refused one', () => {
  const h = mkHost({ g: '["old"]' });
  h.limit(10);
  h.render('g', [])[2](l => ['a longer new entry', ...l]);
  h.limit(Infinity);
  assert(h.render('g', [])[2](l => ['b', ...l]) === true, 'refused with room');
  eq(h.render('g', [])[0], ['b', 'old'], 'state');
  eq(h.stored('g'), ['b', 'old'], 'stored');
});

t('a checked write that fits clears an earlier refusal of the same key', () => {
  const h = mkHost({ g: '["old"]' });
  h.limit(10);
  h.render('g', [])[1](['a longer note']);
  assert(h.full.keys.has('g'), 'an ordinary refused write did not raise the banner');
  h.limit(Infinity);
  h.render('g', [])[2](l => ['b', ...l]);
  assert(!h.full.keys.size, 'the banner stayed');
});

t('with storage switched off a checked write still works for the session, as before', () => {
  const h = mkHost();
  h.block();
  assert(h.render('g', [])[2](['a']) === true, 'refused');
  eq(h.render('g', [])[0], ['a'], 'state');
});

section('two tabs on one store (shared)');

const tabs = stored => { const s = new Map(Object.entries(stored || {})); return [mkHost(null, s), mkHost(null, s)]; };
const R = h => h.render('g', [], undefined, true);
const list = v => JSON.stringify(v);

t('a save in each tab keeps both', () => {
  const [a, b] = tabs(); const A = R(a), B = R(b);
  A[2](l => ['a', ...l]); B[2](l => ['b', ...l]);
  assert(list(a.stored('g')) === '["b","a"]', list(a.stored('g')));
  A[1](l => ['c', ...l]);                                   // the plain setter too
  assert(list(a.stored('g')) === '["c","b","a"]', list(a.stored('g')));
});
t('another tab\'s write reaches this one, and is not written back', () => {
  const [a, b] = tabs(); R(a); R(b)[2](() => ['b']);
  const before = a.writes(); a.hear('g');
  assert(list(R(a)[0]) === '["b"]' && a.writes() === before, 'not taken, or echoed');
});
t('what another tab wrote is repaired as at load', () => {
  const [a, b] = tabs(); const fix = l => l.map(x => x.toUpperCase());
  const A = a.render('g', [], fix, true); R(b)[2](() => ['b']);
  A[1](l => ['a', ...l]);
  assert(list(a.stored('g')) === '["a","B"]', list(a.stored('g')));
});
t('an edit storage refused stays on screen when the other tab saves', () => {
  const [a, b] = tabs({ g: '["x"]' }); const A = R(a), B = R(b);
  a.limit(3); A[1](l => ['edit', ...l]);
  B[2](l => ['b', ...l]); a.hear('g');
  assert(list(R(a)[0]) === '["edit","x"]', list(R(a)[0]));
  a.limit(Infinity); A[1](l => ['more', ...l]);
  assert(a.stored('g').includes('edit') && a.stored('g').includes('more'), 'the edit went');
});
t('a missing or unreadable stored value leaves this tab\'s list', () => {
  for (const raw of [null, '[bad', '{"a":1}']) {
    const s = new Map([['g', '["x"]']]), h = mkHost(null, s), H = R(h);
    raw === null ? s.delete('g') : s.set('g', raw);
    h.hear('g'); H[1](l => ['y', ...l]);
    assert(list(h.stored('g')) === '["y","x"]', `${raw}: ${list(h.stored('g'))}`);
  }
});
t('a tab whose refused edit was later stored follows the other tab again', () => {
  const [a, b] = tabs({ g: '["x"]' }); const A = R(a), B = R(b);
  a.limit(3); A[1](l => ['edit', ...l]); a.limit(Infinity);
  assert(A[2](l => ['saved', ...l]) === true, 'refused with room');
  B[2](l => ['b', ...l]); a.hear('g');
  assert(list(R(a)[0]) === '["b","saved","edit","x"]', list(R(a)[0]));
});
t('a write that lands while this tab is mounting is drawn', () => {
  const s = new Map([['g', '[]']]), h = mkHost(null, s);
  const late = l => { s.set('g', '["late"]'); return l; };  // after the first read, before the effects
  h.render('g', [], late, true);
  assert(list(h.render('g', [], late, true)[0]) === '["late"]', 'the list on screen is the old one');
});
t('not shared: unchanged, the tab\'s own copy wins', () => {
  const [a, b] = tabs(); const A = a.render('g', []), B = b.render('g', []);
  A[1](l => ['a', ...l]); B[1](l => ['b', ...l]);
  assert(list(a.stored('g')) === '["b"]', list(a.stored('g')));
});
t('a save refused for space still shows what the other tab saved', () => {
  const [a, b] = tabs(); const A = R(a); R(b)[2](() => ['b']);
  a.limit(5);
  assert(A[2](l => ['a', ...l]) === false, 'not refused');
  assert(list(R(a)[0]) === '["b"]' && list(a.stored('g')) === '["b"]', list(R(a)[0]));
});

console.log(`\n${pass + fail} tests: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
