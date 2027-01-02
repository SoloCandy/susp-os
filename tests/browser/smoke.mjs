// Browser smoke test: loads index.html in headless Chromium and fails when the page doesn't
// render. The suites in tests/*.js prove the physics and the docs but never load the page, so a
// JSX error or a component that throws on render passes them all (docs/CODE_MAP.md, "Testing
// reality"). This closes that gap for the first render of every tier and game, every sidebar
// section opened, and VISUALS opened. It does not check that anything renders *correctly*.
//
// Lives in tests/browser/, not tests/, because it needs Playwright and CI's suite loop runs
// every tests/*.js with plain node.
//
//   npm install --no-save playwright && npx playwright install chromium
//   node tests/browser/smoke.mjs
//   SMOKE_SHARD=2/3 node tests/browser/smoke.mjs     # every third case, starting at the second
//   SMOKE_ONLY='damper pill' node tests/browser/smoke.mjs     # the cases whose name has that in it
//
// CI runs the shards side by side, on a machine each: one after another, the cases outgrew its time limit.
// Needs network: React, ReactDOM and Babel load from their CDNs, as on the live site.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Resolve Playwright from the working directory, so a copy installed beside the repo (or in CI's
// checkout) is found without a package.json here.
let chromium;
try {
  ({ chromium } = createRequire(path.join(process.cwd(), 'noop.js'))('playwright'));
} catch {
  console.error('smoke: Playwright not found. Run: npm install --no-save playwright && npx playwright install chromium');
  process.exit(2);
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// The page is served over http://127.0.0.1, not opened as a file:// URL. Chromium's localStorage for
// file:// was unreliable under load: on CI about one reload in 60 came back to an empty store (the
// DNA garage case read its garage as []), and one file:// page could read data that the next one,
// opened in the same tab, could not. A real origin keeps one store per context. It also keeps the
// deploy check (useDeployCheck) from fetching the live site at open, which a file:// copy does.
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.md': 'text/plain; charset=utf-8' };
const server = http.createServer((req, res) => {
  const file = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, body) => {
    if (err) { res.writeHead(404); res.end(); return; }
    // No Last-Modified: the deploy check then never fetches the page again mid-case.
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(req.method === 'HEAD' ? undefined : body);
  });
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const PAGE = `http://127.0.0.1:${server.address().port}/index.html`;

// Console errors that are not failures. Babel logs this note through console.error on every load
// because index.html's JSX is over its 500KB pretty-printing limit.
const BENIGN = [/\[BABEL\] Note: The code generator has deoptimised the styling/];
// A font that fails to download is a network blip, not a broken page. React, ReactDOM and Babel
// failing to load are not exempt: the page then never renders, which fails on its own.
const BENIGN_URL = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

// Zones every tier must render on desktop (docs/CODE_MAP.md, "zone-* ids").
const COMMON = ['zone-toolbar', 'zone-output', 'zone-balance-bar', 'zone-garage'];
const ZONES = {
  beginner: [...COMMON, 'zone-layout-build', 'zone-build-type', 'zone-weight', 'zone-ride-stiffness',
    'zone-balance', 'zone-character'],
  intermediate: [...COMMON, 'zone-chassis', 'zone-build', 'zone-brakes', 'zone-alignment',
    'zone-drivetrain', 'zone-arb', 'zone-feel', 'zone-damping'],
};
ZONES.pro = [...ZONES.intermediate, 'zone-balance-target'];

const TIERS = ['beginner', 'intermediate', 'pro'];
const GAMES = ['horizon', 'motorsport', 'beamng'];
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const NARROW = { width: 375, height: 812 };
// A tune off its defaults for the MANUAL cases to start from, and MANUAL values to land on it.
const MANUAL_FROM = { rideStiffness: 2.35, rearHzMode: 'multiplier', rearHzMult: 1.13, reboundZeta: 77, dampBalMode: 'sync', dampingBias: 8, bumpRatio: 61 };
const MANUAL_SET = { rideStiffMode: 'man', rideManF: 400, rideManR: 300, dampCharMode: 'man', rebManF: 6, rebManR: 4, dampingMode: 'man', bumpManF: 3.6, bumpManR: 2.4 };

const PILL_ON = { suspos_damp_pill_v1: { on: true, rock: true } };

const cases = [
  ...TIERS.flatMap(tier => GAMES.map(game => ({ tier, game, viewport: DESKTOP, name: `${tier} · ${game} · desktop` }))),
  ...TIERS.map(tier => ({ tier, game: 'horizon', viewport: PHONE, name: `${tier} · horizon · phone` })),
  // Every travel mode stored (LANDING + EQUAL CATCH, SHARED + BOTTOM G's): live with ride heights,
  // dormant without them (a fresh tune's default). Both must render.
  ...TIERS.flatMap(tier => GAMES.flatMap(game => [true, false].map(rh => ({ tier, game, viewport: DESKTOP,
    fe: { dampingMode: 'landing', bumpBalMode: 'catch', rideRef: 'shared', rearHzMode: 'shared', rideStiffMode: 'bottomG', rideBottomG: 2 },
    ch: rh ? { rideHeightF: 0.13, rideHeightR: 0.12 } : { rideHeightF: null, rideHeightR: null },
    name: `${tier} · ${game} · travel modes, ride heights ${rh ? 'set' : 'not set'}` })))),
  // DYNAMICS' BUMP reads this tune: Target Speed under FLAT RIDE (every other case prints the 70 mph
  // fallback), and no equal-Hz line or figure when the two Hz already match.
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, fe: { rearHzMode: 'flatRide', targetSpeed: 110 },
    bump: /^ROCK-BACK 0\.\d% · EQUAL HZ 1\.\d% 110 MPH · REAR \+0\.05 S$/, name: 'pro · horizon · BUMP at Target Speed' },
  { tier: 'intermediate', game: 'horizon', viewport: DESKTOP, fe: { rearHzMode: 'multiplier', rearHzMult: 1 },
    bump: /^ROCK-BACK 2\.\d% 70 MPH · REAR \+0\.09 S$/, name: 'intermediate · horizon · BUMP with equal Hz' },
  // A TYPICAL bracket with the value outside it: BEG Balance at +30 against STREET's −20..0.
  { tier: 'beginner', game: 'horizon', viewport: DESKTOP, fe: { arbBias: 30 }, typical: true,
    name: 'beginner · horizon · TYPICAL bracket moves the value inside' },
  // Build-mode marks: RALLY on STANDARD damping gets the ◆ on TIME SYNC and its nudge, which opens
  // COMPARE at the ◆ option's WHY and goes once TIME SYNC is picked. Beginner shows no ◆, and a
  // fresh STREET install no nudge.
  { tier: 'intermediate', game: 'horizon', viewport: DESKTOP, dr: { buildType: 'rally' },
    ch: { layout: 'AWD', rideHeightF: 0.13, rideHeightR: 0.12 }, buildMode: 'rally',
    name: 'intermediate · horizon · build ◆, nudge and WHY (RALLY)' },
  { tier: 'intermediate', game: 'horizon', viewport: PHONE, dr: { buildType: 'rally' },
    ch: { layout: 'AWD', rideHeightF: 0.13, rideHeightR: 0.12 }, buildMode: 'rally-phone', seen: true,
    name: 'intermediate · horizon · phone · See why is a finger-sized target' },
  { tier: 'beginner', game: 'horizon', viewport: DESKTOP, dr: { buildType: 'rally' }, buildMode: 'none',
    name: 'beginner · horizon · no build ◆' },
  { tier: 'intermediate', game: 'horizon', viewport: DESKTOP, buildMode: 'quiet',
    name: 'intermediate · horizon · a fresh STREET install shows no nudge' },
  { tier: 'intermediate', game: 'horizon', viewport: DESKTOP, ch: { layout: 'AWD' },
    dr: { buildType: 'track', diffType: 'race', diffCenter: 50 }, diffOut: 'horizon',
    name: 'intermediate · horizon · AWD: no RECOMMENDED boxes, REC sets the split' },
  { tier: 'intermediate', game: 'beamng', viewport: DESKTOP, ch: { layout: 'AWD' },
    dr: { buildType: 'track', diffType: 'race' }, diffOut: 'beamng',
    name: 'intermediate · beamng · AWD centre card: Base Torque Split only' },
  // LOAD CODE matching: the owner's PRO Horizon code opened as a link stages in LOAD CODE. PRO and
  // INT list each ticked part's selectors with AS SENT and the other options, and APPLY works;
  // Beginner keeps the plain picker. The phone shows the short list with SHOW ALL.
  ...[['pro', 'horizon', DESKTOP], ['intermediate', 'beamng', DESKTOP], ['pro', 'horizon', PHONE], ['beginner', 'horizon', DESKTOP]]
    .map(([tier, game, viewport]) => ({ tier, game, viewport, seen: true, loadCode: true,
      name: `${tier} · ${game} · ${viewport === PHONE ? 'phone' : 'desktop'} · LOAD CODE matches modes` })),
  // The car-folder garage: a v2 garage migrates into a car holding its build plus a generic build;
  // a build made on another chassis loads through LOAD CODE's matching.
  // The FLAGS panel, on a tune that raises several: it opens, each flag's links land on something lit,
  // on screen and focused, and the figure's badge opens the flag again.
  ...[...TIERS.flatMap(tier => GAMES.map(game => [tier, game, DESKTOP])), ...TIERS.map(tier => [tier, 'horizon', PHONE])]
    .map(([tier, game, viewport]) => ({ tier, game, viewport, seen: true, flags: true, ch: { weight: 20000 },
      fe: { rideStiffness: 5.5, rearHzMult: 2, reboundZeta: 130 },
      name: `${tier} · ${game} · ${viewport === PHONE ? 'phone' : 'desktop'} · FLAGS lists and links` })),
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, flags: 'hidden', ch: { weight: 20000 }, fe: { rideStiffness: 5.5, rearHzMult: 2, reboundZeta: 130 },
    name: 'pro · horizon · desktop · FLAGS links to a control the layout hides' },
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, garage: 'v2', name: 'pro · horizon · desktop · garage v2 migrates into cars and builds' },
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, garage: 'v3', name: 'pro · horizon · desktop · a build from another car loads through matching' },
  // ↩ after LOAD CAR puts back the car you were on, not only its chassis; ↪ loads it again.
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, garage: 'undo', name: 'pro · horizon · desktop · undoing LOAD CAR puts back the car you were on' },
  // DNA is retired: a saved DNA becomes a build under BUILDS, its original kept aside.
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, garage: 'dna', name: 'pro · horizon · desktop · saved DNAs become builds' },
  // The DNA archetypes as FACTORY BUILDS: made on the default car, so on a heavier one they load
  // through matching, in every tier, and APPLY keeps your chassis.
  ...['pro', 'beginner'].map(tier => ({ tier, game: 'horizon', viewport: DESKTOP, seen: true, ch: { weight: 4400 }, factory: true,
    name: `${tier} · horizon · desktop · a factory build loads through matching` })),
  // In another game the default car's factory builds go through matching too: you keep your game.
  { tier: 'pro', game: 'beamng', viewport: DESKTOP, seen: true, factory: true,
    name: 'pro · beamng · desktop · a factory build on the default car keeps your game' },
  // Your own build made in another game, on this chassis, goes through matching too, and says why.
  { tier: 'pro', game: 'beamng', viewport: DESKTOP, seen: true, garage: 'otherGame', name: 'pro · beamng · desktop · a build from another game keeps your game' },
  // A v2 garage holding a saved DNA: the migration and the conversion on the same first load.
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, garage: 'dnaV2', name: 'pro · horizon · desktop · a v2 garage\'s DNA is a build on first load' },
  // Stored DNA state (the old editor's draft and link, a layout hiding the old DNA ids) is ignored.
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, garage: 'dnaState', name: 'pro · horizon · desktop · stored DNA state is ignored' },
  // A DNA code (DNA is retired) converts in LOAD CODE into a build made on the default car, matched.
  { tier: 'intermediate', game: 'horizon', viewport: DESKTOP, seen: true, ch: { weight: 4400 }, dnaCode: 'DNA-MXx+MzBwZjIxfDEwOkdUM3wxOjMuM3wyOjAuOTZ8Mzo0LjV8NDotMC4wMjV8NTo0NS41fDY6NjN8NzotMTB8ODo1fDk6LTV8MTE6MDIzMTQ=',
    name: 'int · horizon · desktop · a DNA code loads through matching' },
  // RESET with Tutorials ticked leaves the tier you are on open, there and then and after a reload.
  ...['intermediate', 'pro'].map(tier => ({ tier, game: 'horizon', viewport: DESKTOP, reset: true,
    seed: { suspos_tutorial_seen_v1: { beginner: true, intermediate: true, pro: true } },
    name: `${tier} · horizon · desktop · RESET with Tutorials leaves the current tier open` })),
  // Storage filled to the browser's own limit: each way of adding to the garage says so and changes nothing.
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, garage: 'v3', full: true,
    name: 'pro · horizon · desktop · a full browser storage refuses garage saves' },
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, garage: 'v3', tabs: true, name: 'pro · horizon · desktop · two tabs keep each other\'s garage saves' },
  // RESTORE: MERGE, the one it opens on, adds and removes nothing; REPLACE is the two-tap swap.
  ...[DESKTOP, NARROW].map(viewport => ({ tier: 'pro', game: 'horizon', viewport, seen: true, garage: 'merge', merge: true,
    name: `pro · horizon · ${viewport === NARROW ? '375 px' : 'desktop'} · RESTORE merges, and REPLACE still replaces` })),
  // A DECODE import, applied in LOAD CODE, with springs and dampers typed, on a tune left on BOTTOM G's (and at PRO on a PHASE
  // target, whose inputs the table's solve must share): the output prints the table's YOU GET, a reload
  // changes nothing, and one ↩ takes it all back. Seeded once, so the reload reads what the page wrote.
  ...[...['intermediate', 'pro'].flatMap(tier => GAMES.map(game => [tier, game])), ['beginner', 'horizon']].map(([tier, game]) => ({
    tier, game, viewport: DESKTOP, seen: true, decode: 'import', ch: { rideHeightF: 0.12, rideHeightR: 0.12 },
    fe: { rideStiffMode: 'bottomG', rideBottomG: 2.5, rideRef: 'front', ...(tier === 'pro' ? { arbBalTargetMode: 'phase', arbBalMode: 'mech' } : {}) },
    name: `${tier} · ${game} · desktop · a DECODE import prints what YOU GET said` })),
  ...Object.entries({
    weight: 'DECODE keeps typed springs through a weight edit, and untyped dampers follow the tune',
    reopen: 'DECODE keeps what was typed through a close, and START OVER clears it',
    stale: 'DECODE ignores an entry from the old window, another game or with bad numbers',
    range: 'DECODE keeps a rebound past the range on screen, with its reason',
    align: 'DECODE imports an alignment typed alone, and nothing else',
  }).map(([decode, name]) => ({ tier: 'intermediate', game: decode === 'align' ? 'motorsport' : 'horizon', viewport: DESKTOP, seen: true, decode, name: `intermediate · desktop · ${name}` })),
  // LOAD CODE's panel for a decoded tune: its own ticks, a mode picked per row, and the ways out of it.
  ...[['intermediate', 'horizon', 'ticks', 'a decoded tune has its own ticks in LOAD CODE'], ['pro', 'horizon', 'pick', 'a decoded tune on picked modes prints what the table said'],
    ['pro', 'beamng', 'pick', 'a decoded tune on picked modes prints what the table said'], ['intermediate', 'horizon', 'back', 'BACK and Escape from a decoded tune']]
    .map(([tier, game, decode, name]) => ({ tier, game, viewport: DESKTOP, seen: true, decode, name: `${tier} · ${game} · desktop · ${name}` })),
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, decode: 'cosolve', fe: { arbBalMode: 'coSolve' }, name: 'pro · desktop · DECODE says when an import ends CO-SOLVE' },
  // The same import under a layout holding DAMPERS: the table and the card say so, the dampers stay, and
  // TO GARAGE's build has the typed ones.
  { tier: 'intermediate', game: 'horizon', viewport: DESKTOP, seen: true, decode: 'held', fe: { reboundZeta: 81, dampingBias: 12 },
    seed: { suspos_layouts_v1: { layouts: [{ id: 'l1', name: 'MINE', held: ['dampers'] }], assign: { intermediate: { horizon: 'l1' } } } },
    name: 'intermediate · horizon · desktop · a DECODE import keeps the dampers a layout holds' },
  ...[['beginner', 'horizon'], ['intermediate', 'beamng']].map(([tier, game]) => ({ tier, game, viewport: NARROW, seen: true, decode: 'narrow',
    name: `${tier} · ${game} · 375 px · DECODE's table fits` })),
  // Tune Check as a dialog: how it opens and closes, and what the keys do in it (`dialog`, see dialogProblems).
  ...Object.entries({
    open: 'Tune Check opens on DECODE from CHECK, takes focus and gives it back',
    tab: 'Tab stays inside Tune Check, on both tabs and both ways round',
    escape: 'Escape undoes a DECODE box and the group it took, then closes Tune Check',
    reading: 'Escape clears a MEASURE reading without closing Tune Check, and Enter moves on',
    glossary: 'Escape over Tune Check closes the glossary alone',
    tooltip: 'Escape closes an open tooltip before Tune Check',
    behind: 'the page behind Tune Check takes no focus and no Escape',
    undo: 'Ctrl+Z and redo work with Tune Check open',
    share: 'SHARE keeps Tab inside, and Escape closes it',
  }).flatMap(([dialog, name]) => [DESKTOP, ...(dialog === 'open' || dialog === 'tab' || dialog === 'share' ? [NARROW] : [])].map(viewport => ({
    tier: 'pro', game: 'horizon', viewport, seen: true, dialog,
    ch: dialog === 'tab' || dialog === 'reading' ? { useMeasuredNatBal: true, measuredNatBal: 0.5, measuredNatBalHz: 2.2 } : {},
    name: `pro · horizon · ${viewport === NARROW ? '375 px' : 'desktop'} · ${name}` }))),
  // A layout holding RIDE refuses the typed springs, and the CO-SOLVE they would have ended stays.
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, decode: 'heldRide', fe: { arbBalMode: 'coSolve' },
    seed: { suspos_layouts_v1: { layouts: [{ id: 'l1', name: 'MINE', held: ['ride'] }], assign: { pro: { horizon: 'l1' } } } },
    name: 'pro · horizon · desktop · a DECODE import a layout refuses changes nothing' },
  ...[['pro', 'horizon'], ['intermediate', 'beamng'], ['beginner', 'horizon']].map(([tier, game]) => ({ tier, game, viewport: DESKTOP, seen: true, decode: 'garage',
    name: `${tier} · ${game} · desktop · a DECODE build loads back as YOU GET said` })),
  // MANUAL springs and dampers: clicked in, typed, and left alone by the car; at INT and PRO in every game,
  // and on a narrow phone.
  ...[...['intermediate', 'pro'].flatMap(tier => GAMES.map(game => [tier, game, DESKTOP])), ['pro', 'horizon', NARROW]]
    .map(([tier, game, viewport]) => ({ tier, game, viewport, seen: true, manual: 'type', fe: MANUAL_FROM, ch: { rideHeightF: 0.13, rideHeightR: 0.12 },
      name: `${tier} · ${game} · ${viewport === NARROW ? '375 px' : 'desktop'} · MANUAL springs and dampers print what is typed` })),
  // Into Beginner, which has no control for them: the same tune, once, and ↩ in PRO brings them back.
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, manual: 'beginner', fe: { ...MANUAL_FROM, ...MANUAL_SET }, name: 'pro · horizon · desktop · MANUAL into Beginner, and ↩ back' },
  // A stored rear/front ratio Beginner's own Balance range would not hold, by each way a MANUAL tune gets there.
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, manual: 'routes', fe: { ...MANUAL_FROM, ...MANUAL_SET, rearHzMult: 2.6 },
    name: 'pro · horizon · desktop · MANUAL reaches Beginner by tier, share code and backup alike' },
  // MANUAL rebound under CO-SOLVE, whose ζ is only right on the solved rear Hz: the Bump Mode buttons and readouts.
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, manual: 'coSolve', ch: { rideHeightF: 0.13, rideHeightR: 0.12 },
    fe: { rideRef: 'rear', arbBalMode: 'coSolve', dampCharMode: 'man', rebManF: 7.3, rebManR: 6.8 }, name: 'pro · horizon · desktop · Bump Mode under MANUAL rebound and CO-SOLVE' },
  // A MANUAL code read on another car: why AS SENT misses, MANUAL matched to this car, the rows under it, APPLY.
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, manual: 'match', fe: { ...MANUAL_FROM, ...MANUAL_SET },
    name: 'pro · horizon · desktop · a MANUAL code matched onto another car' },
  // A BOTTOM G's target left stored under MANUAL springs must not re-solve them when a ride height changes.
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, manual: 'bottomG', ch: { rideHeightF: 0.13, rideHeightR: 0.12 },
    fe: { schemaV: 3, rideStiffMode: 'bottomG', rideBottomG: 3.5, rideRef: 'front' }, name: 'pro · horizon · desktop · MANUAL springs ignore a stored BOTTOM G\'s target' },
  // Springs far outside the stiffness slider's band still draw, the Balance Guide and VISUALS included.
  ...[['stiff', 9000, 7000], ['soft', 12, 9]].map(([what, f, r]) => ({ tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, manual: 'extreme',
    fe: { rideStiffMode: 'man', rideManF: f, rideManR: r }, ch: { rideHeightF: 0.13, rideHeightR: 0.12 },
    name: `pro · horizon · desktop · MANUAL springs far too ${what} still draw` })),
  // Every saved mode replaced with one no control accepts: the page loads on the defaults, the rest kept.
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, badModes: true, ch: { weight: 3300, layout: 'nope' },
    fe: { rideStiffness: 2.4, schemaV: 3, ...Object.fromEntries(['dampingMode', 'dampCharMode', 'dampBalMode', 'bumpBalMode', 'arbMode',
      'arbBalMode', 'arbBalTargetMode', 'rearHzMode', 'rideRef', 'rideStiffMode'].map(k => [k, 'nope'])) },
    dr: { diffAccel: 44, buildType: 'nope', diffType: 'nope', diffSplitMode: 'nope', brakeCentre: 'nope', alignAuto: 'nope' },
    name: 'pro · horizon · desktop · bad saved modes load as their defaults' },
  // The damper pill (experimental): its toggle swaps what DAMPERS shows and nothing else, in every game.
  ...['intermediate', 'pro'].flatMap(tier => GAMES.map(game => ({ tier, game, viewport: DESKTOP, seen: true, pill: 'toggle',
    ch: { rideHeightF: 0.13, rideHeightR: 0.12 }, name: `${tier} · ${game} · desktop · the damper pill's toggle and the table's move` }))),
  { tier: 'beginner', game: 'horizon', viewport: DESKTOP, seen: true, pill: 'beginner', seed: PILL_ON, name: 'beginner · horizon · desktop · no damper pill' },
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, pill: 'pins', seed: { ...PILL_ON, suspos_layouts_v1: {
    layouts: [{ id: 'l1', name: 'MINE', hidden: [], pins: ['dampers.bumpRatio'], startOpen: ['mine'] }],
    assign: Object.fromEntries(['intermediate', 'pro'].map(t => [t, Object.fromEntries(GAMES.map(g => [g, 'l1']))])) } },
    name: 'pro · horizon · desktop · a pinned damper control works with the pill on, and the edit view brings the rest back' },
  { tier: 'intermediate', game: 'horizon', viewport: DESKTOP, pill: 'guide', seed: PILL_ON, name: 'intermediate · horizon · desktop · the damper steps of a guide with the pill on' },
  ...[DESKTOP, NARROW].map(viewport => ({ tier: 'pro', game: 'horizon', viewport, seen: true, pill: 'notes', seed: PILL_ON, dr: { buildType: 'rally' },
    ch: { rideHeightF: 0.13, rideHeightR: 0.12 }, name: `pro · horizon · ${viewport === DESKTOP ? 'desktop' : '375 px'} · damper pill: COMPARE, EACH END and the ◆` })),
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, pill: 'notesoff', dr: { buildType: 'rally' }, seed: { ...PILL_ON, suspos_layouts_v1: {
    layouts: [{ id: 'l1', name: 'MINE', hidden: [], modeNotes: false }], assign: { pro: { horizon: 'l1' } } } }, name: 'pro · horizon · desktop · damper pill with MODE NOTES off' },
  ...[DESKTOP, NARROW].map(viewport => ({ tier: 'pro', game: 'horizon', viewport, seen: true, pill: 'use', seed: PILL_ON,
    name: `pro · horizon · ${viewport === DESKTOP ? 'desktop' : '375 px'} · damper pill` })),
  ...[DESKTOP, NARROW].map(viewport => ({ tier: 'intermediate', game: 'horizon', viewport, seen: true, pill: 'strip', seed: PILL_ON,
    name: `intermediate · horizon · ${viewport === DESKTOP ? 'desktop' : '375 px'} · damper pill: the balance strip, and what a change did` })),
  ...[DESKTOP, NARROW].map(viewport => ({ tier: 'intermediate', game: 'horizon', viewport, seen: true, pill: 'lock', seed: PILL_ON, dr: { buildType: 'rally' },
    name: `intermediate · horizon · ${viewport === DESKTOP ? 'desktop' : '375 px'} · damper pill: a dot locked to its balance` })),
  ...[DESKTOP, NARROW].map(viewport => ({ tier: 'pro', game: 'beamng', viewport, seen: true, pill: 'edge', seed: PILL_ON, fe: { reboundZeta: 130, dampingBias: 45 },
    name: `pro · beamng · ${viewport === DESKTOP ? 'desktop' : '375 px'} · damper pill, dots past its edge` })),
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, pill: 'edge', seed: PILL_ON, fe: { reboundZeta: 130, dampingBias: 45 },
    name: 'pro · horizon · desktop · damper pill, dots past its edge' },
  ...[['horizon', DESKTOP, 'desktop'], ['beamng', NARROW, '375 px']].map(([game, viewport, at]) => ({ tier: 'pro', game, viewport, seen: true, pill: 'around', seed: PILL_ON,
    ch: { rideHeightF: 0.13, rideHeightR: 0.12 }, fe: { reboundZeta: 63, dampingBias: 7, bumpRatio: 49 }, dr: { buildType: 'rally' }, name: `pro · ${game} · ${at} · damper pill: what stays put, and LOAD` })),
  ...[['horizon', DESKTOP, 'desktop'], ['beamng', NARROW, '375 px']].map(([game, viewport, at]) => ({ tier: 'pro', game, viewport, seen: true, pill: 'landing', seed: PILL_ON,
    ch: { rideHeightF: 0.13, rideHeightR: 0.12 }, fe: { reboundZeta: 70, bumpRatio: 50, landingPct: 90 }, name: `pro · ${game} · ${at} · damper pill: B carries the landing` })),
  ...[['horizon', DESKTOP, 'desktop'], ['beamng', NARROW, '375 px']].map(([game, viewport, at]) => ({ tier: 'pro', game, viewport, seen: true, pill: 'car', seed: PILL_ON,
    ch: { rideHeightF: 0.13, rideHeightR: 0.12 }, fe: { reboundZeta: 40, bumpRatio: 50, landingPct: 90 }, name: `pro · ${game} · ${at} · damper pill: the car, ROCK and the test landing` })),
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, pill: 'carstill', seed: PILL_ON, ch: { rideHeightF: 0.13, rideHeightR: 0.12 }, name: 'pro · horizon · desktop · damper pill: the car with reduced motion' },
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, pill: 'moved', seed: PILL_ON, ch: { rideHeightF: 0.13, rideHeightR: 0.12 }, fe: { schemaV: 99 }, name: 'pro · horizon · desktop · damper pill: what a car change moved' },
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, pill: 'ratiostop', seed: PILL_ON, ch: { rideHeightF: 0.13, rideHeightR: 0.12 },
    fe: { schemaV: 99, rideStiffness: 1, reboundZeta: 60, dampingMode: 'landing', landingPct: 220 }, name: 'pro · horizon · desktop · damper pill: RATIO stops at rebound' },
  { tier: 'pro', game: 'horizon', viewport: NARROW, seen: true, pill: 'stiff', seed: PILL_ON, ch: { rideHeightF: 0.13, rideHeightR: 0.12 },
    fe: { rideStiffness: 6 }, name: 'pro · horizon · 375 px · damper pill: a catch far past the scale' },
  { tier: 'pro', game: 'beamng', viewport: NARROW, seen: true, pill: 'stiff', seed: PILL_ON, ch: { rideHeightF: 0.9, rideHeightR: 0.9 },
    fe: { rideStiffness: 6 }, name: 'pro · beamng · 375 px · damper pill: a catch five figures long' },
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, pill: 'stops', seed: PILL_ON, ch: { rideHeightF: 0.13, rideHeightR: 0.12 }, fe: { schemaV: 99, rideStiffness: 1 }, name: 'pro · horizon · desktop · damper pill: STOPS on a soft car, and heights cleared mid-clip' },
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, pill: 'chart', seed: PILL_ON, ch: { rideHeightF: 0.13, rideHeightR: 0.12 }, fe: { schemaV: 99, rideStiffness: 1 }, name: 'pro · horizon · desktop · LANDING chart: plays with the car, and keeps the line before' },
  ...[DESKTOP, NARROW].map(viewport => ({ tier: 'pro', game: 'horizon', viewport, seen: true, pill: 'chartalone', seed: {}, ch: { rideHeightF: 0.13, rideHeightR: 0.12 }, fe: { schemaV: 99, rideStiffness: 1 },
    name: `pro · horizon · ${viewport === DESKTOP ? 'desktop' : '375 px'} · LANDING chart with the pill off` })),
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, pill: 'nostops', seed: PILL_ON, ch: { rideHeightF: 0.13, rideHeightR: 0.12 }, fe: { schemaV: 99, rideStiffness: 2.5 }, name: 'pro · horizon · desktop · damper pill: no STOPS on a stiff car' },
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, pill: 'layersoff', seed: { suspos_damp_pill_v1: { on: true, rock: false } },
    ch: { rideHeightF: 0.13, rideHeightR: 0.12 }, name: 'pro · horizon · desktop · damper pill with its layers off' },
  ...[DESKTOP, NARROW].map(viewport => ({ tier: 'pro', game: 'horizon', viewport, seen: true, pill: 'noheights', seed: PILL_ON, name: `pro · horizon · ${viewport === DESKTOP ? 'desktop' : '375 px'} · damper pill without ride heights` })),
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, pill: 'heightshidden', seed: { ...PILL_ON, suspos_layouts_v1: {
    layouts: [{ id: 'l1', name: 'MINE', hidden: ['chassis.rideHeightF'] }], assign: { pro: { horizon: 'l1' } } } }, name: 'pro · horizon · desktop · damper pill with Ride Height F hidden by the layout' },
  ...[DESKTOP, NARROW].map(viewport => ({ tier: 'intermediate', game: 'horizon', viewport, seen: true, pill: 'marks', seed: PILL_ON, ch: { rideHeightF: 0.13, rideHeightR: 0.12 },
    name: `intermediate · horizon · ${viewport === DESKTOP ? 'desktop' : '375 px'} · damper pill: the key, and the lines' edge` })),
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, pill: 'flag', fe: { dampingMode: 'independent', bumpZeta: 80, reboundZeta: 50 },
    seed: { ...PILL_ON, suspos_layouts_v1: { layouts: [{ id: 'l1', name: 'MINE', hidden: ['dampers.bumpZeta'] }], assign: { pro: { horizon: 'l1' } } } },
    name: "pro · horizon · desktop · damper pill: a flag in its status line, and GO TO CONTROL" },
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, alignBase: 'sliders', name: 'pro · horizon · desktop · ALIGNMENT sliders: marked at the applied base, bracketed for the build' },
  { tier: 'pro', game: 'horizon', viewport: DESKTOP, seen: true, alignBase: 'code', dr: { buildType: 'track', alignBase: 'baseline', alignManual: false },
    name: 'pro · horizon · desktop · ALIGNMENT alone from a code: APPLY and TO GARAGE take it' },
  // The ALIGNMENT card's build suggestion: a build pick moves no printed value, and one tap applies the
  // bracketed ones. On a phone, the longest header there is stays inside the card.
  ...TIERS.flatMap(tier => ['horizon', 'beamng'].map(game => ({ tier, game, viewport: DESKTOP, seen: true, alignBase: 'tap',
    name: `${tier} · ${game} · desktop · ALIGNMENT card: a build's suggestion, applied and taken back` }))),
  ...['horizon', 'beamng'].map(game => ({ tier: 'pro', game, viewport: NARROW, seen: true, alignBase: 'fits',
    dr: { buildType: 'offroad', alignBase: 'offroad', alignAuto: 'terrain', alignOfsToeF: 0.2, alignManual: false }, name: `pro · ${game} · 375 px · ALIGNMENT card: the header and its button fit` })),
];
// DRIFT with its alignment applied and Toe F −0.2, on the default car.
const ALIGN_CODE = 'NHx+MWp3ejE4d3wxOToyfDI4Ojc5fDc3OjJ8OTM6LTAuMnwxMjg6MHwxMzc6NA==';
const T0 = 1700000000000;
const GARAGE_SEED = {
  v2: { suspos_garage_v2: [
    { id: T0, name: 'Supra', ch: { weight: 3300 }, fe: { rideStiffness: 2.4 }, dr: { buildType: 'track' }, createdAt: T0, updatedAt: T0 },
    { id: T0 + 1, name: 'Generic', fe: { rideStiffness: 2.0 }, dr: { buildType: 'street' }, createdAt: T0 + 1, updatedAt: T0 + 1 }] },
  v3: { suspos_car_v1: T0, suspos_garage_v3: [
    { id: T0, kind: 'car', name: 'Heavy', ch: { weight: 4400, frontBias: 58 }, tags: [], notes: '', createdAt: T0, updatedAt: T0 },
    { id: T0 + 1, kind: 'build', name: 'Heavy grip', carId: T0, madeOn: { weight: 4400, frontBias: 58 },
      fe: { rideStiffness: 2.6 }, dr: { buildType: 'track' }, tier: 'pro', tags: [], notes: '', createdAt: T0, updatedAt: T0 }] },
  merge: { suspos_car_v1: T0, suspos_garage_v3: [
    { id: T0, kind: 'car', name: 'Heavy', ch: { weight: 4400, frontBias: 58 }, tags: [], notes: '', createdAt: T0, updatedAt: T0 },
    { id: T0 + 1, kind: 'build', name: 'Heavy grip', carId: T0, madeOn: { weight: 4400, frontBias: 58 },
      fe: { rideStiffness: 2.6 }, dr: { buildType: 'track' }, tier: 'pro', tags: [], notes: '', createdAt: T0, updatedAt: T0 },
    { id: T0 + 2, kind: 'build', name: 'Generic', carId: null, fe: { rideStiffness: 2 }, dr: {}, tags: [], notes: '', createdAt: T0 + 2, updatedAt: T0 + 2 }] },
  dnaState: { suspos_dna_v1: { draft: { v: 2, name: 'OLD', axes: {} }, applied: { name: 'OLD', axes: {}, achieved: {} } },
    suspos_layouts_v1: { layouts: [{ id: 'old', name: 'OLD', hidden: ['tbDna', 'visuals.dna'], held: [], order: [] }],
      assign: { pro: 'old' } } },
  dna: { suspos_garage_v3: [
    { id: T0, kind: 'car', name: 'Supra', ch: { weight: 3300 }, tags: [], notes: '', createdAt: T0, updatedAt: T0 },
    { id: T0 + 1, kind: 'dna', name: 'My DNA', tags: ['mine'], notes: 'kept', createdAt: T0 + 1, updatedAt: T0 + 1,
      dna: { v: 2, name: 'My DNA', axes: { platformHz: 2.8, pitchRatio: 1.1, arbShare: 7.5, balanceOffset: -0.0075, reboundZeta: 39,
        bumpRatio: 55, dampBias: 5, diffExit: 10, diffEntry: 0 } } }] },
  otherGame: { suspos_garage_v3: [
    { id: T0, kind: 'build', name: 'Horizon grip', carId: null, madeOn: { schemaV: 2 }, fe: { gameMode: 'horizon', rideStiffness: 2.6 },
      dr: { buildType: 'track' }, tier: 'pro', tags: [], notes: '', createdAt: T0, updatedAt: T0 }] },
  dnaV2: { suspos_garage_v2: [
    { id: T0, name: 'Supra', ch: { weight: 3300 }, fe: { rideStiffness: 2.4 }, dr: { buildType: 'track' }, createdAt: T0, updatedAt: T0 },
    { id: T0 + 1, name: 'My v2 DNA', tags: [], notes: '', createdAt: T0 + 1, updatedAt: T0 + 1,
      dna: { v: 2, name: 'My v2 DNA', axes: { platformHz: 2.8, arbShare: 7.5, reboundZeta: 39 } } }] },
  undo: { suspos_car_v1: T0, suspos_garage_v3: [
    { id: T0, kind: 'car', name: 'Light', ch: { weight: 2800 }, tags: [], notes: '', createdAt: T0, updatedAt: T0 },
    { id: T0 + 1, kind: 'car', name: 'Heavy', ch: { weight: 4400 }, tags: [], notes: '', createdAt: T0 + 1, updatedAt: T0 + 1 },
    // Light's chassis under another name: SAVE CAR twice on one chassis makes such a pair.
    { id: T0 + 2, kind: 'car', name: 'Light twin', ch: { weight: 2800 }, tags: [], notes: '', createdAt: T0 + 2, updatedAt: T0 + 2 }] },
};
// The owner's code (PRO, Horizon), as in tests-match.js.
const OWNER = 'NHx+MXRjZXNkZXwxOjMyNzR8Mjo0M3wzOjIuNjV8NDowLjQ2MzgwNXw3OjIuMjI2fDg6MTB8OTo2MHwxMToyfDE0OjF8Mjg6NzR8MzA6MHwzMzotNXwzNDoyMzV8MzU6MzM1fDM2OjQ1fDM4OjMwfDQxOjR8NDQ6MXw1MDowLjN8NTE6MXw4OToxfDEyNDoxMDB8NjA6MXw2MTowLjU2fDYyOjF8NjM6MXwxMjM6My42MzMwMjYzMDg1MjAxMDk1fDY1OjAuMTMyMDc5OTk5OTk5OTk5OTh8NjY6MC4xMzIwNzk5OTk5OTk5OTk5OHw2NzoxfDcyOjIuMDd8NzM6MXw3NDo2MDd8NzU6MC41Nnw3NjoyLjA3fDc4OjAuNTg4NzU3Nzc5NjM0NjcwN3w3NzoyfDg2OjV8ODc6LTV8MTI4OjA=';

class NeverRendered extends Error {
  constructor(shown) { super(`page never rendered #zone-output${shown ? `. Page shows: ${shown}` : ''}`); }
}

// The ×: the flag leaves the count and the list, its badge turns faint and still opens it, and it comes back.
async function dismissProblems(page, open, lit, tier) {
  const problems = [];
  await open();
  const look = () => page.evaluate(() => ({
    n: +/\d+$/.exec([...document.querySelectorAll('.tabbtn,[data-flags-button]')].find(b => /^FLAGS/.test(b.textContent)).textContent)?.[0] || 0,
    ids: [...document.querySelectorAll('[data-flag-id]')].map(e => e.dataset.flagId),
    away: document.querySelector('[data-flags-away]')?.textContent ?? null,
    missedX: document.querySelectorAll('[data-flag-group="missed"] [data-flag-dismiss]').length,
    faint: [...document.querySelectorAll('.flag-mark.gone')].map(e => e.dataset.flagMark),
    inPanel: !!document.activeElement.closest('#zone-flags') }));
  const before = await look();
  if (before.missedX) problems.push('a Missed flag has a ×');
  const id = await page.evaluate(() => {
    const b = [...document.querySelectorAll('[data-flag-dismiss]')], one = b[0];
    one?.focus(); one?.click();
    return one ? one.closest('[data-flag-id]')?.dataset.flagId ?? 'gone' : null;
  });
  if (!id) return [...problems, 'nothing to dismiss'];
  await page.waitForTimeout(100);
  const after = await look();
  const went = before.ids.find(x => !after.ids.includes(x));
  if (!went || after.n !== before.n - 1 || after.away !== '1 dismissed · SHOW') problems.push(`dismissing: ${before.n} → ${after.n}, "${after.away}", ${went} left`);
  if (!after.inPanel) problems.push('dismissing dropped the keyboard focus');
  // Its faint badge, wherever this tier draws one, still opens it among the dismissed.
  const tapped = await page.evaluate(f => { const m = [...document.querySelectorAll('.flag-mark.gone')].find(e => e.dataset.flagMark === f); m?.click(); return !!m; }, went);
  if (tapped) {
    await page.waitForTimeout(250);
    const l = await lit(), shown = await page.evaluate(f => document.querySelector(`[data-flag-id="${f}"]`)?.hasAttribute('data-flag-lit'), went);
    if (l.why || !shown) problems.push(`${went}'s faint badge did not open it: ${l.why ?? 'not lit'}`);
  } else if (tier !== 'beginner') problems.push(`${went} has no faint badge`); // Beginner's rows still carry a live Missed flag here
  if (!await page.evaluate(() => !!document.querySelector('[data-flag-restore]'))) await page.evaluate(() => document.querySelector('[data-flags-away]')?.click());
  await page.waitForTimeout(100);
  await page.evaluate(() => { const b = document.querySelector('[data-flag-restore]'); b?.focus(); b?.click(); });
  await page.waitForTimeout(100);
  const back = await look();
  if (!back.inPanel) problems.push('bringing a flag back dropped the keyboard focus');
  if (back.n !== before.n || back.away || back.faint.length) problems.push(`bringing it back: ${back.n} of ${before.n}, "${back.away}", faint: ${back.faint}`);
  return problems;
}

// The FLAGS panel's links, followed for every flag the seeded tune raises.
async function flagsProblems(page, phone, hidden, tier) {
  const problems = [];
  // An earlier check can leave a text box focused, which hides the phone's tab bar (the keyboard is up).
  await page.evaluate(() => document.activeElement?.blur());
  await page.waitForTimeout(250);
  const open = async () => {
    await page.evaluate(ph => {
      if (getComputedStyle(document.getElementById('zone-flags')).visibility === 'visible') return;
      (ph ? [...document.querySelectorAll('.tabbtn')].find(b => /^FLAGS/.test(b.textContent)) : document.querySelector('[data-flags-button]')).click();
    }, phone);
    await page.waitForTimeout(250);
  };
  // What is lit, whether the page really shows it there, and whether it has the keyboard.
  const lit = () => page.evaluate(() => {
    const els = [...document.querySelectorAll('[data-flag-lit]')];
    if (!els.length) return { why: 'nothing lit' };
    const b = els[0].getBoundingClientRect(), hit = document.elementFromPoint(b.left + b.width / 2, b.top + Math.min(b.height / 2, 20));
    return { spot: els[0].dataset.flagSpot, why: getComputedStyle(els[0]).outlineStyle === 'none' ? 'lit, but with no outline' : !hit || !(els[0].contains(hit) || hit.contains(els[0])) ? 'off screen or covered'
      : !els.some(e => e.contains(document.activeElement)) ? 'not focused' : null };
  });
  await open();
  const { ids, label } = await page.evaluate(ph => ({ ids: [...document.querySelectorAll('[data-flag-id]')].map(e => e.dataset.flagId),
    label: (ph ? [...document.querySelectorAll('.tabbtn')].find(b => /^FLAGS/.test(b.textContent)) : document.querySelector('[data-flags-button]')).textContent.trim() }), phone);
  if (ids.length < 2) problems.push(`the seeded tune raises too few flags: ${ids}`);
  if (label !== `FLAGS ${ids.length}`) problems.push(`the button reads ${label} for ${ids.length} flags`);
  if (hidden) {
    const t = await page.evaluate(() => document.querySelector('[data-flag-id="damp.clicks"] [data-flag-go="control"]')?.textContent);
    if (t !== 'SHOW IN LAYOUT') problems.push(`a hidden control's button reads ${t}`);
  }
  let controls = 0, results = 0, back = 0;
  for (const id of ids) for (const go of ['control', 'result']) {
    await open();
    const has = await page.evaluate(([f, g]) => {
      const b = document.querySelector(`[data-flag-id="${f}"] [data-flag-go="${g}"]`);
      b?.click();
      return !!b;
    }, [id, go]);
    if (!has) continue;
    await page.waitForTimeout(250);
    const r = await lit();
    if (r.why) { problems.push(`${id} ${go}${r.spot ? ` (${r.spot})` : ''}: ${r.why}`); continue; }
    if (go === 'control') { controls++; continue; }
    results++;
    const marked = await page.evaluate(f => {
      const m = [...document.querySelectorAll('[data-flag-lit] .flag-mark')].find(e => e.dataset.flagMark.split(' ').includes(f));
      m?.click();
      return !!m;
    }, id);
    // FIT? sits beside the figure it marks, not on it.
    if (!marked) { if (id !== 'model.fit') problems.push(`${id} result (${r.spot}): no badge on it`); continue; }
    await page.waitForTimeout(250);
    const e = await lit();
    const at = await page.evaluate(f => document.querySelector(`[data-flag-id="${f}"]`).hasAttribute('data-flag-lit'), id);
    if (e.why || !at) problems.push(`${id}'s badge did not open it: ${e.why ?? 'another flag is lit'}`);
    else back++;
  }
  // A control the layout hides: the button says so and unhides nothing until tapped. GARAGE takes the slot.
  if (hidden) {
    await open();
    const btn = () => page.evaluate(() => document.querySelector('[data-flag-id="damp.clicks"] [data-flag-go="control"]')?.textContent);
    const isHidden = () => page.evaluate(() => /"hidden":\[[^\]]*dampers\.reboundZeta/.test(localStorage.getItem('suspos_layouts_v1')));
    // The loop above has already shown it once.
    if (await isHidden() || await btn() !== 'GO TO CONTROL') problems.push(`SHOW IN LAYOUT left the control hidden: ${await btn()}`);
    await page.evaluate(() => [...document.querySelectorAll('button')].find(b => /^GARAGE/.test(b.textContent)).click());
    await page.waitForTimeout(300);
    if (await page.evaluate(() => getComputedStyle(document.getElementById('zone-flags')).visibility) !== 'hidden') problems.push('GARAGE left FLAGS open');
  }
  // Amber on an output value means a Missed flag names the row, and nothing else.
  const amber = await page.evaluate(() => [...document.querySelectorAll('#zone-output [data-flag-spot^="out."]')].flatMap(row => {
    const v = [...row.children].find(e => getComputedStyle(e).fontWeight === '700');
    if (!v) return [];
    const on = getComputedStyle(v).color === 'rgb(245, 158, 11)', want = !!row.querySelector('.flag-missed');
    return on === want ? [] : [`${row.dataset.flagSpot} is ${on ? 'amber with no Missed flag' : 'Missed but not amber'}`];
  }));
  problems.push(...amber);
  problems.push(...await dismissProblems(page, open, lit, tier));
  if (!controls || !results || !back) problems.push(`links followed: ${controls} control, ${results} result, ${back} back`);
  return problems;
}

// The level menu's tiers that carry a lock, right after RESET and after the reload that reopens the guide.
async function resetProblems(page, tier) {
  const click = re => page.evaluate(r => {
    const b = [...document.querySelectorAll('button')].find(b => new RegExp(r).test(b.textContent.trim()) && b.offsetParent);
    b?.click();
    return !!b;
  }, re);
  const locked = async () => {
    await page.evaluate(() => document.querySelector('[aria-label="Game, level and units"]').click());
    await page.waitForTimeout(150);
    const t = await page.evaluate(() => [...document.querySelectorAll('[aria-label="Level"] button')].map(b => b.textContent.trim()));
    await page.keyboard.press('Escape');
    return t;
  };
  const want = tier === 'pro' ? ['BEG', 'INT', 'PRO'] : ['BEG', 'INT', '🔒 PRO'];
  const problems = [];
  if (!(await click('^⋯'))) return ['no ⋯ menu'];
  await page.waitForTimeout(150);
  if (!(await click('^⟲ RESET…'))) return ['no ⟲ RESET… in the ⋯ menu'];
  await page.waitForTimeout(150);
  await page.click('text=Tutorials (mark all unseen)');
  await click('^RESET$');
  await page.waitForTimeout(200);
  const now = await locked();
  if (now.join() !== want.join()) problems.push(`right after RESET the level menu reads ${now.join(', ') || 'nothing'}`);
  await page.reload();
  await page.waitForSelector('#zone-output', { state: 'attached', timeout: 15000 });
  await page.waitForTimeout(300);
  await click('^✕$');
  const later = await locked();
  if (later.join() !== 'BEG,INT,PRO') problems.push(`after a reload the level menu reads ${later.join(', ') || 'nothing'}`);
  return problems;
}

// Tune Check's DECODE, a scenario each (`how`): see their comments in `cases`.
async function decodeProblems(page, how, tier, game) {
  const problems = [], wait = ms => page.waitForTimeout(ms);
  const click = re => page.evaluate(r => {
    const b = [...document.querySelectorAll('button')].find(b => new RegExp(r).test(b.textContent.trim()) && b.offsetParent && !b.disabled);
    b?.click();
    return !!b;
  }, re);
  const must = async re => { if (!(await click(re))) problems.push(`no button ${re}`); await wait(250); };
  const open = async () => { await must('^⋯'); await must('^CHECK'); await must('^DECODE$'); };
  const close = async () => { await page.evaluate(() => document.querySelector('[aria-label="Close Tune Check"]').click()); await wait(700); };
  // The window comes before the sidebar in the page, so a label both have finds the window's box.
  const type = async (label, v) => {
    const box = await page.$(`input.num[aria-label="${label}"]`);
    if (!box) { problems.push(`no ${label} box`); return; }
    await box.evaluate(e => e.focus());
    await wait(50);
    await box.fill(String(v));
    await box.evaluate(e => e.blur());
    await wait(150);
  };
  const read = labels => page.evaluate(ls => ls.map(l => parseFloat(document.querySelector(`input.num[aria-label="${l}"]`)?.value ?? 'NaN')), labels);
  const SPRINGS = ['Spring Rate Front', 'Spring Rate Rear'], DAMPERS = ['Rebound Front', 'Rebound Rear', 'Bump Front', 'Bump Rear'];
  const k = game === 'beamng' ? 1000 : 1, SPR = game === 'beamng' ? [70000, 52500] : [400, 300], DMP = [5, 5, 3, 3].map(v => v * k);
  const fill = async (labels, vals) => { for (const [i, l] of labels.entries()) await type(l, vals[i]); };
  // What the output prints for a table row, by the row's id.
  const OUT = { spr: ['springF', 'springR'], reb: ['rebF', 'rebR'], bump: ['bumpF', 'bumpR'], arb: ['arbF', 'arbR'], camber: ['camberF', 'camberR'], toe: ['toeF', 'toeR'], caster: ['caster'] };
  const out = () => page.evaluate(o => Object.fromEntries(Object.entries(o).map(([id, ks]) => [id,
    ks.map(k => parseFloat(document.querySelector(`#zone-output [data-flag-spot="out.${k}"]`)?.children[2]?.textContent ?? 'NaN'))])), OUT);
  const text = () => page.$eval('#zone-output', e => e.innerText);
  const rows = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('table[data-decode-table] [data-row]')].map(r => {
    const nums = e => (e.innerText.match(/-?\d+(\.\d+)?/g) ?? []).map(Number), td = r.querySelectorAll('td');
    return [r.dataset.row, { mark: r.dataset.mark, typed: nums(td[0]), got: nums(td[1]), text: r.innerText.replace(/\s+/g, ' '), hidden: r.querySelector('.vh')?.textContent }];
  })));
  const groups = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-decode-group]')].map(e => [e.dataset.decodeGroup, e.innerText.includes('TYPED')])));
  const fe = () => page.evaluate(() => localStorage.getItem('suspos_fe_v8'));
  const eq = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) problems.push(`${what}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); };
  const toGame = async g => { await page.locator('button[aria-label="Game, level and units"]').click(); await page.getByRole('button', { name: g, exact: true }).click(); await page.keyboard.press('Escape'); await wait(700); };
  const LOAD = '^LOAD DECODED TUNE AS SHARE CODE$';
  // Through LOAD CODE as it opens, every pick AS TYPED (Beginner has none); its table must be DECODE's.
  const load = async () => {
    const was = await rows(), f = await fe();
    await must(LOAD); await wait(200);
    if (!(await page.$('[data-from-decode]'))) { problems.push('no tune from DECODE in LOAD CODE'); return; }
    eq(await rows(), was, "LOAD CODE's table against DECODE's");
    const picks = await page.evaluate(() => [...document.querySelectorAll('[data-match-sel] input:checked')].map(e => 'asSent' in e.closest('[data-match-opt]').dataset));
    if (picks.includes(false) || (tier === 'beginner') !== !picks.length && how !== 'align' && how !== 'heldRide') problems.push(`AS TYPED is not picked throughout: ${picks}`);
    if ((await fe()) !== f) problems.push('loading changed the live tune');
  };
  const apply = async () => { await load(); await must('^APPLY SELECTED$'); await wait(700); if (await page.$('[data-from-decode]')) problems.push('LOAD CODE stayed open'); };
  const press = async t => { await page.evaluate(t => [...document.querySelectorAll('button')].find(b => b.title.startsWith(t) && b.offsetParent)?.click(), t); await wait(700); };
  await wait(500);

  if (how === 'stale') {
    const vals = { spr: { f: 111, r: 112 }, dmp: { rebF: 1, rebR: 2, bumpF: 3, bumpR: 4 }, arb: { f: 5, r: 6 } }, typed = { spr: true, dmp: true, arb: true };
    for (const [what, seed] of Object.entries({
      'the old key': { suspos_ck_decode_v1: { gameMode: 'horizon', ...vals, entered: true, alEntered: false } },
      'another game': { suspos_ck_decode_v2: { gameMode: 'beamng', typed, vals } },
      'a missing number': { suspos_ck_decode_v2: { gameMode: 'horizon', typed, vals: { ...vals, spr: { f: 111, r: null } } } },
      'no vals': { suspos_ck_decode_v2: { gameMode: 'horizon', typed } },
    })) {
      await page.evaluate(s => { sessionStorage.removeItem('suspos_ck_decode_v2'); for (const [k, v] of Object.entries(s)) sessionStorage.setItem(k, JSON.stringify(v)); }, seed);
      await open();
      if (Object.values(await groups()).some(Boolean) || await page.$('[data-decode-table]')) problems.push(`${what}: opened with something typed`);
      eq(await read(SPRINGS), (await out()).spr, `${what}: the spring boxes`);
      await close();
    }
    return problems;
  }

  const live = await out(), feBefore = await fe();
  await open();
  if (await page.$('[data-decode-table]')) problems.push('a table with nothing typed');
  if (await click(LOAD)) problems.push('the button is on with nothing typed');
  // Step 1 has an alignment to type only at INT and up in Forza.
  const empty = `Type your tune's springs, dampers${tier === 'beginner' || game === 'beamng' ? ' or bars' : ', bars or alignment'} in step 1. The boxes start on this car's own tune.`;
  if (!(await page.evaluate(t => document.body.innerText.includes(t), empty))) problems.push(`the empty card does not read "${empty}"`);
  // Untouched, every box shows the live tune.
  eq(await read(SPRINGS), live.spr, 'the spring boxes on opening');
  eq(await read(DAMPERS), [...live.reb, ...live.bump], 'the damper boxes on opening');

  if (how === 'weight') {
    await fill(SPRINGS, [410, 310]);
    await type('Weight', 4300); await wait(300);
    eq(await read(SPRINGS), [410, 310], 'the typed springs after a weight edit');
    const now = await out(), dampers = [...now.reb, ...now.bump];
    eq(await read(DAMPERS), dampers, 'the damper boxes after a weight edit');
    if (dampers.join() === [...live.reb, ...live.bump].join()) problems.push('the weight edit moved no damper, so this proves nothing');
    eq(await groups(), { al: false, arb: false, spr: true, dmp: false }, 'typed groups');
    return problems;
  }
  if (how === 'reopen') {
    await fill(SPRINGS, SPR); await type('Camber F', -2.2);
    await close(); await open();
    eq(await groups(), { al: true, arb: false, spr: true, dmp: false }, 'typed groups after a close');
    eq(await read([...SPRINGS, 'Camber F']), [...SPR, -2.2], 'the boxes after a close');
    await must('^START OVER$');
    eq(Object.values(await groups()).some(Boolean), false, 'something typed after START OVER');
    eq(await read(SPRINGS), live.spr, 'the spring boxes after START OVER');
    // The number a box already shows is still an entry when it is typed.
    await type(SPRINGS[0], live.spr[0]);
    eq((await groups()).spr, true, 'springs typed as they already were');
    return problems;
  }
  if (how === 'range') {
    await type('Rebound Front', 24);
    eq(await read(['Rebound Front']), [24], 'the box');
    const r = (await rows()).reb;
    eq([r.mark, r.typed[0], r.got[0]], ['miss', 24, 20], 'the rebound row');
    if (!r.text.includes("Outside this game's range (1–20).")) problems.push(`the rebound row gives no reason: ${r.text}`);
    eq(r.hidden, 'off', "the ✗'s hidden text");
    await apply();
    eq((await out()).reb[0], 20, 'the output');
    return problems;
  }
  if (how === 'cosolve') {
    const mode = async () => { const f = JSON.parse(await fe()); return [f.arbMode ?? 'auto', f.arbBalMode].join(); };
    const says = async (id, want) => {
      const r = (await rows())[id];
      if (!r.text.includes(want) || r.text.includes('keeps your settings')) problems.push(`the ${id} row reads "${r.text}"`);
      return r.got;
    };
    await fill(SPRINGS, SPR);
    const bars = await says('arb', "CO-SOLVE can't run on typed springs, so ARB Balance goes to MECH.");
    await apply();
    eq([await mode(), (await out()).arb], ['auto,mech', bars], 'after typed springs');
    await press('Undo');
    eq(await mode(), 'auto,coSolve', 'one ↩');
    await open(); await must('^START OVER$');
    await fill(['ARB Front', 'ARB Rear'], [30, 12]);
    const springs = await says('spr', 'Typed bars end CO-SOLVE, so the springs go back to your own settings.');
    await apply();
    eq([await mode(), (await out()).spr], ['man,manual', springs], 'after typed bars');
    return problems;
  }
  if (how === 'heldRide') {
    const before = await text();
    await fill(SPRINGS, SPR);
    const t = await rows();
    eq([t.spr.mark, t.spr.got, t.arb.got], ['miss', live.spr, live.arb], 'the rows');
    if (!t.spr.text.includes('Held in your layout.')) problems.push(`the springs row reads "${t.spr.text}"`);
    if (!t.arb.text.includes('keeps your settings')) problems.push(`the bars row reads "${t.arb.text}"`);
    await load();
    if (!(await page.$('[data-decode-limit="held"]'))) problems.push('no line on the layout\'s holds');
    if (!(await page.evaluate(() => document.querySelector('[data-match-sel="ride.stiffMode"]').innerText.includes('held — not loaded')))) problems.push('the held springs are offered modes');
    await must('^APPLY SELECTED$'); await wait(700);
    eq(await out(), live, 'the output');
    if (await text() !== before) problems.push('the import changed the output\'s text');
    eq(JSON.parse(await fe()).arbBalMode, 'coSolve', 'ARB Balance');
    return problems;
  }
  if (how === 'garage') {
    await fill(SPRINGS, SPR); await fill(DAMPERS, DMP);
    const t = await rows();
    await load(); await must('^TO GARAGE$'); await wait(500);
    if (await page.$('[data-from-decode]')) problems.push('LOAD CODE stayed open');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('suspos_garage_v3')).filter(r => r.kind === 'build').map(r => [r.name.replace(/ .*/, ''), r.carId]));
    eq(saved, [['Decoded', null]], 'the saved build with no car loaded');
    eq(await out(), live, 'the output after saving');
    await page.evaluate(() => document.querySelector('[title="Open your garage"]').click()); await wait(400);
    if (!(await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'LOAD BUILD' && !b.closest('[data-factory-build]')); b?.click(); return !!b; }))) return [...problems, 'no saved build to load'];
    await wait(900);
    if (await click('^APPLY SELECTED$')) problems.push('a build made on this car went through LOAD CODE');
    const now = await out();
    for (const id of Object.keys(t)) eq(now[id], t[id].got, `the loaded build's ${id} against YOU GET`);
    if (now.spr.join() === live.spr.join()) problems.push('the build loaded the tune already there, so this proves nothing');
    // On a car, the build goes into it, and the panel says so first.
    if (tier === 'pro') {
      if (!(await page.$('[data-spot="garage.save"] input'))) await page.evaluate(() => document.querySelector('[title="Open your garage"]').click());
      await wait(300);
      await page.fill('[data-spot="garage.save"] input', 'My car'); await must('^SAVE CAR$'); await wait(300);
      await open(); await load();
      if (!(await page.evaluate(() => document.body.innerText.includes('TO GARAGE saves the result as a build in My car instead.')))) problems.push('the panel does not name the car');
      await must('^TO GARAGE$'); await wait(400);
      const r = await page.evaluate(() => JSON.parse(localStorage.getItem('suspos_garage_v3'))), car = r.find(x => x.kind === 'car')?.id;
      eq(r.filter(x => x.kind === 'build' && x.name.startsWith('Decoded')).map(x => x.carId === car).sort(), [false, true], 'the decoded builds in the car');
    }
    return problems;
  }
  if (how === 'align') {
    const boxes = ['Camber F', 'Camber R', 'Toe F', 'Toe R', 'Caster'], vals = [-2.4, -1.6, 0.2, -0.1, 6.1];
    await fill(boxes, vals);
    const t = await rows();
    eq(['camber', 'toe', 'caster'].map(id => t[id].mark), ['ok', 'ok', 'ok'], 'the alignment marks');
    if (await page.evaluate(() => document.body.innerText.includes('Hz FRONT'))) problems.push('the Hz readout shows with no springs or dampers typed');
    await apply();
    const now = await out();
    eq([...now.camber, ...now.toe, ...now.caster], vals, 'the output');
    if ((await fe()) !== feBefore) problems.push('an alignment import changed the springs, dampers or bars');
    return problems;
  }

  if (how === 'ticks') {
    // A standing LOAD CODE tick turned off is for codes: it neither drops typed bars nor moves.
    const arb = () => page.evaluate(() => [...document.querySelectorAll('label')].find(l => l.textContent.startsWith('ARB') && l.querySelector('[type=checkbox]'))?.querySelector('input').checked);
    const untick = l => page.evaluate(l => [...document.querySelectorAll('label')].find(e => e.textContent.startsWith(l) && e.querySelector('[type=checkbox]')).querySelector('input').click(), l);
    await close(); await must('^SHARE$'); await must('^LOAD CODE$'); await untick('ARB'); await wait(150);
    eq(await arb(), false, 'the standing ARB tick, turned off');
    await page.keyboard.press('Escape'); await wait(300);
    await open(); await fill(['ARB Front', 'ARB Rear'], [30, 12]); await type('Camber F', -2.2);
    await load();
    const parts = () => page.evaluate(() => [...document.querySelectorAll('[data-from-decode] label input[type=checkbox]')].map(e => `${e.closest('label').innerText.split('\n')[0]} ${e.checked}`));
    eq(await parts(), ['ARB true', 'ALIGNMENT true'], 'the parts');
    const said = await page.evaluate(() => [document.querySelector('[data-from-decode]').innerText, !!document.querySelector('textarea')]);
    eq(said[1], false, 'a paste box');
    for (const [w, want] of [['From DECODE: typed for this car.', true], ['typed: ', true], ['AS TYPED MAN', true], ['AS SENT', false], ['sender', false], ['CHASSIS', false], ['DRIVETRAIN', false], ['tier', false]])
      if (said[0].includes(w) !== want) problems.push(`the panel ${want ? 'lacks' : 'has'} "${w}"`);
    // Unticked, a part is as if it was not typed.
    await untick('ARB'); await wait(250);
    eq(['typed' in (await rows()).arb && (await rows()).arb.mark, (await rows()).camber.mark], ['keep', 'ok'], 'the rows with ARB unticked');
    await untick('ALIGNMENT'); await wait(250);
    if (await click('^(APPLY SELECTED|TO GARAGE)$')) problems.push('a button is on with nothing ticked');
    await untick('ARB'); await wait(250);
    const t = await rows();
    await must('^APPLY SELECTED$'); await wait(700);
    const now = await out();
    // Camber is AUTO's, which follows the bars: its row says to where.
    eq([now.arb, now.camber, t.camber.mark], [[30, 12], t.camber.got, 'keep'], 'the output with only ARB ticked');
    await must('^SHARE$'); await must('^LOAD CODE$');
    eq(await arb(), false, 'the standing ARB tick afterwards');
    if (await page.$('[data-from-decode]')) problems.push('the decoded tune is still staged');
    return problems;
  }
  if (how === 'pick') {
    await fill(SPRINGS, SPR); await fill(DAMPERS, DMP); await fill(['ARB Front', 'ARB Rear'], [30, 12].map(v => v * k));
    await load();
    const sels = () => page.evaluate(() => [...document.querySelectorAll('[data-match-sel]')].map(e => e.dataset.matchSel));
    eq(await sels(), ['ride.stiffMode', 'dampers.reboundMode', 'dampers.bumpMode', 'arb.mode'], 'the rows on MANUAL and MAN');
    // AS TYPED is the only MANUAL or MAN offered, printed as it was typed.
    const man = await page.evaluate(() => [...document.querySelectorAll('[data-match-opt="man"]')].map(e => `${'asSent' in e.dataset} ${e.innerText.replace(/\s+/g, ' ')}`));
    if (man.length !== 4 || man.some(m => !/^true AS TYPED MAN/.test(m))) problems.push(`the MANUAL options are ${man.join(' | ')}`);
    if (!man[3].includes(game === 'beamng' ? '30000 / 12000 N/m' : '30.0 / 12.0')) problems.push(`the typed bars print as "${man[3]}"`);
    const pick = async (id, key) => { await page.locator(`[data-match-sel="${id}"] [data-match-opt="${key}"]:not([data-as-sent]) input`).click(); await wait(300); };
    await pick('ride.stiffMode', 'hz'); await pick('arb.mode', 'share'); await pick('arb.balMode', 'mech.phase'); await pick('dampers.reboundMode', 'zeta');
    eq(await sels(), ['ride.stiffMode', 'ride.hzMode', 'dampers.reboundMode', 'dampers.balMode', 'dampers.bumpMode', 'arb.mode', 'arb.balMode'], 'the rows with modes picked');
    if ((await fe()) !== feBefore) problems.push('picking changed the live tune');
    const t = await rows();
    await must('^APPLY SELECTED$'); await wait(700);
    const now = await out(), f = JSON.parse(await fe());
    for (const id of ['spr', 'reb', 'bump', 'arb']) eq(now[id], t[id].got, `the output's ${id} against the table`);
    eq([f.rideStiffMode, f.arbMode, f.arbBalMode, f.arbBalTargetMode, f.dampCharMode, f.dampingMode], ['hz', 'share', 'mech', 'phase', 'zeta', 'man'], 'the modes');
    await press('Undo');
    if ((await fe()) !== feBefore) problems.push('one ↩ did not put the settings back');
    return problems;
  }
  if (how === 'back') {
    await fill(SPRINGS, SPR); await load(); await must('^BACK$');
    eq([await read(SPRINGS), await groups()], [SPR, { al: false, arb: false, spr: true, dmp: false }], 'DECODE after BACK');
    await load(); await page.keyboard.press('Escape'); await wait(300);
    if (await page.$('[data-from-decode]')) problems.push('Escape left LOAD CODE open');
    if ((await fe()) !== feBefore) problems.push('closing changed the live tune');
    await must('^SHARE$'); await must('^LOAD CODE$');
    if (!(await page.$('textarea')) || await page.$('[data-from-decode]')) problems.push('the decoded tune is still staged');
    await page.keyboard.press('Escape'); await wait(300);
    // An undo that changes the game leaves the numbers in the other one's units: back to DECODE, which drops them.
    await toGame('MOTORSPORT'); await open(); await fill(SPRINGS, SPR); await load();
    await page.keyboard.press('Control+z'); await wait(700);
    eq([JSON.parse(await fe()).gameMode, !!(await page.$('[data-from-decode]')), (await groups()).spr], ['horizon', false, false], 'after an undo of the game');
    return problems;
  }

  await fill(SPRINGS, SPR); await fill(DAMPERS, DMP);
  if (how === 'narrow') await type('Rebound Front', 24 * k);
  const t = await rows();
  eq(['spr', 'reb', 'bump', 'arb'].map(id => id in t), [true, true, true, true], 'the rows');
  if (!/keeps your settings/.test(t.arb.text) || !/not typed/.test(t.arb.text)) problems.push(`the bars row reads "${t.arb.text}"`);
  if (how === 'narrow') {
    const wide = () => page.evaluate(() => {
      const t = document.querySelector('table[data-decode-table]'), card = t.closest('.card,[data-from-decode]').getBoundingClientRect(), bad = [];
      if (document.documentElement.scrollWidth > innerWidth) bad.push(`the page is ${document.documentElement.scrollWidth}px wide`);
      for (let e = t.parentElement; e && e !== document.body; e = e.parentElement) if (e.scrollWidth > e.clientWidth + 1) bad.push(`${e.className || e.tagName} scrolls sideways`);
      for (const c of t.querySelectorAll('*')) { const r = c.getBoundingClientRect(); if (r.width > 1 && (r.right > card.right || r.left < card.left)) { bad.push(`"${c.textContent}" runs past the card`); break; } }
      return bad;
    });
    problems.push(...await wide());
    await load();
    problems.push(...(await wide()).map(p => `LOAD CODE: ${p}`));
    // The longest rows: every mode shown, on a pick that brings the balance row.
    if (tier !== 'beginner') {
      await page.locator('[data-match-sel="ride.stiffMode"] [data-match-opt="hz"] input').click(); await wait(300);
      while (await click('^SHOW ALL$')) await wait(100);
      problems.push(...(await wide()).map(p => `LOAD CODE with a mode picked: ${p}`));
    }
    return problems;
  }
  // Beginner has one damping ratio for both axles, so an even pair of clicks on uneven springs can miss there.
  if (tier !== 'beginner') eq((how === 'held' ? ['spr'] : ['spr', 'reb', 'bump']).map(id => t[id].mark), how === 'held' ? ['ok'] : ['ok', 'ok', 'ok'], 'the marks');
  for (const id of ['spr', 'reb', 'bump']) eq(t[id].typed, id === 'spr' ? SPR : id === 'reb' ? DMP.slice(0, 2) : DMP.slice(2), `${id} TYPED`);
  if (how === 'held') {
    if (!t.reb.text.includes('Held in your layout.')) problems.push(`the rebound row reads "${t.reb.text}"`);
    await load();
    if (!(await page.$('[data-decode-limit="held"]'))) problems.push('no line on the layout\'s holds');
    await must('^TO GARAGE$'); await wait(500);
    if ((await fe()) !== feBefore) problems.push('TO GARAGE changed the live tune');
    const build = await page.evaluate(() => JSON.parse(localStorage.getItem('suspos_garage_v3')).find(r => r.kind === 'build')?.fe);
    eq(build && [build.rideManF, build.rideManR, build.rebManF, build.rebManR, build.bumpManF, build.bumpManR], [...SPR, ...DMP], 'the saved build');
    await open();
    eq(await read(SPRINGS), SPR, 'the typed springs after TO GARAGE');
  }
  await apply();
  const after = await text(), now = await out();
  for (const id of Object.keys(t)) eq(now[id], t[id].got, `the output's ${id} against YOU GET`);
  eq(now.spr, SPR, 'the output springs against the typed ones');
  if (tier !== 'beginner' && how !== 'held') eq([...now.reb, ...now.bump], DMP, 'the output dampers against the typed ones');
  const mode = JSON.parse(await fe()).rideStiffMode;
  // INT and PRO import into MANUAL; Beginner has none, so its springs become a Hz.
  if (mode !== (tier === 'beginner' ? 'hz' : 'man')) problems.push(`Ride Stiffness is left on ${mode}`);
  if (how === 'held') {
    const pick = s => { const f = JSON.parse(s); return ['dampCharMode', 'dampBalMode', 'dampingMode', 'bumpBalMode', 'reboundZeta', 'dampingBias', 'bumpRatio', 'bumpZeta', 'bumpDampingBias'].map(k => `${k} ${f[k]}`).join(', '); };
    eq(pick(await fe()), pick(feBefore), 'the held dampers');
    return problems;
  }
  const same = (got, want, what) => {
    if (got === want) return;
    const a = want.split('\n'), b = got.split('\n'), i = a.findIndex((l, n) => l !== b[n]);
    problems.push(`${what} changed the output at line ${i}: "${a[i]}" -> "${b[i]}"`);
  };
  eq(await fe() === feBefore, false, 'the import changed nothing');
  await press('Undo');
  eq(await out(), live, 'one ↩');
  if ((await fe()) !== feBefore) problems.push('one ↩ did not put the settings back');
  await press('Redo');
  await page.reload();
  await page.waitForSelector('#zone-output', { state: 'attached', timeout: 15000 });
  await wait(1000);
  same(await text(), after, 'a reload');
  return problems;
}

// Tune Check as a dialog, a scenario each (`how`). Real keys and clicks throughout: an element.click() or
// a synthetic key skips the focus moves these are about.
async function dialogProblems(page, how, viewport) {
  const problems = [], wait = ms => page.waitForTimeout(ms), key = async k => { await page.keyboard.press(k); await wait(120); };
  const eq = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) problems.push(`${what}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); };
  const box = page.getByRole('dialog', { name: 'TUNE CHECK' }), isOpen = async () => await page.locator('[aria-label="Close Tune Check"]').count() === 1;
  const more = page.locator('button[aria-haspopup="menu"]', { hasText: '⋯' });
  const check = async () => { await more.click(); await page.getByRole('menuitem', { name: /^CHECK/ }).click(); await wait(200); };
  const measure = async () => {
    if (viewport === NARROW) await page.getByRole('button', { name: 'INPUTS', exact: true }).click();
    const b = page.getByRole('button', { name: 'MEASURE NAT BAL', exact: true });
    if (!(await b.count())) await page.locator('.stog', { hasText: 'CHASSIS' }).first().click();
    await b.click(); await wait(200);
  };
  // Where focus is: the dialog itself, a control in it, or where it got out to.
  const at = () => page.evaluate(() => {
    const d = document.querySelector('[aria-label="Close Tune Check"]')?.closest('[role="dialog"]'), a = document.activeElement;
    const name = a.getAttribute('aria-label') || a.textContent.trim().slice(0, 40);
    return { on: a === d ? 'dialog' : d?.contains(a) ? 'inside' : `outside: ${a.tagName} ${a === document.body ? '' : name}`, name,
      bad: a.disabled || !a.getClientRects().length };
  });
  const groups = () => page.evaluate(() => [...document.querySelectorAll('[data-decode-group]')].filter(e => e.innerText.includes('TYPED')).map(e => e.dataset.decodeGroup));
  const field = l => box.getByLabel(l, { exact: true });
  await wait(400);

  if (how === 'open') {
    await measure();
    eq(await page.getByRole('button', { name: 'MEASURE', exact: true }).getAttribute('aria-pressed'), 'true', 'MEASURE NAT BAL opened on MEASURE');
    eq((await at()).on, 'dialog', 'focus on opening from MEASURE NAT BAL');
    await page.locator('[aria-label="Close Tune Check"]').click(); await wait(200);
    eq((await at()).name, 'MEASURE NAT BAL', 'focus after closing');
    await check();
    eq(await page.getByRole('button', { name: 'DECODE', exact: true }).getAttribute('aria-pressed'), 'true', 'CHECK opened on DECODE');
    eq([await box.count(), await box.getAttribute('aria-modal', { timeout: 1000 }).catch(() => null)], [1, 'true'], 'a modal dialog named TUNE CHECK');
    eq((await at()).on, 'dialog', 'focus on opening from CHECK');
    const x = await page.locator('[aria-label="Close Tune Check"]').boundingBox();
    if (x.width < 24 || x.height < 24) problems.push(`the close button is ${x.width} × ${x.height}`);
    // Still no backdrop close: a stray click there loses the place.
    await page.mouse.click(3, 300); await wait(150);
    if (!(await isOpen())) return [...problems, 'a click outside closed it'];
    await key('Escape');
    eq(await isOpen(), false, 'open after Escape');
    eq(await more.evaluate(e => e === document.activeElement), true, 'focus back on ⋯');
    return problems;
  }
  if (how === 'tab') {
    for (const tab of ['DECODE', 'MEASURE']) {
      if (tab === 'DECODE') await check(); else { await page.getByRole('button', { name: 'MEASURE', exact: true }).click(); await wait(150); }
      // Focus on a number box that takes a predicted reading re-renders, so walk by what has focus, not by index.
      for (const k of ['Tab', 'Shift+Tab']) {
        // From the top each time, and far enough to come round again.
        await page.locator('[aria-label="Close Tune Check"]').focus();
        const names = [];
        for (let i = 0; i < 80; i++) {
          await page.keyboard.press(k); await wait(15);
          const a = await at(); names.push(a.name);
          if (a.on !== 'inside' || a.bad) { problems.push(`${tab}, ${k} ${i + 1} from ${names.at(-2)}: ${a.on}${a.bad ? `, on a hidden or disabled ${a.name}` : ''}`); break; }
        }
        if (names.filter(n => n === 'Close Tune Check').length < 1) problems.push(`${tab}, ${k}: never came round`);
        if (new Set(names).size < 8) problems.push(`${tab}, ${k}: reached only ${[...new Set(names)]}`);
      }
    }
    // Enter leaves a DECODE box with nothing focused; Tab goes on from there, not from the top.
    await page.getByRole('button', { name: 'DECODE', exact: true }).click(); await wait(150);
    await field('Rebound Front').click(); await key('Enter'); await key('Tab');
    eq((await at()).name, 'Rebound Rear', 'Tab after Enter');
    await field('Rebound Front').click(); await key('Enter'); await key('Shift+Tab');
    eq((await at()).name, 'Spring Rate Rear', 'Shift+Tab after Enter');
    return problems;
  }
  if (how === 'escape') {
    await check();
    const F = 'Spring Rate Front', live = await field(F).inputValue();
    const back = async (what, want = live, g = []) => {
      eq([await isOpen(), (await at()).name, await field(F).inputValue(), await groups()], [true, F, want, g], what);
    };
    await field(F).click(); await wait(50); await page.keyboard.type('77'); await key('Escape'); await back('Escape after typing 77');
    await key('ArrowUp'); eq(await groups(), ['spr'], '↑ takes the springs'); await key('Escape'); await back('Escape after ↑');
    // Back on the number it started from is still an entry until Escape.
    await key('ArrowUp'); await key('ArrowDown'); await key('Escape'); await back('Escape after ↑ and ↓');
    await field(F).hover(); await page.mouse.wheel(0, -100); await wait(150); eq(await groups(), ['spr'], 'the wheel takes the springs');
    await key('Escape'); await back('Escape after the wheel');
    // The number it already shows is an entry too, so Escape has that to take back.
    await page.keyboard.type(live); await key('Escape'); await back('Escape after typing the same number');
    await page.keyboard.type('7'); await key('Control+z'); await key('Escape'); await back('Escape after the box\'s own Ctrl+Z');
    // A group typed before this edit stays typed, at what it was.
    await page.keyboard.type('444'); await key('Enter'); await field(F).click(); await key('ArrowUp'); await key('Escape'); await back('Escape in a typed group', '444', ['spr']);
    await field('ARB Front').click(); await key('ArrowUp'); eq(await groups(), ['arb', 'spr'], 'both groups'); await key('Escape');
    eq(await groups(), ['spr'], 'only the bars go back');
    // With nothing left to undo, Escape is the window's.
    await key('Escape'); eq(await isOpen(), false, 'open after an Escape with nothing to undo');
    await check(); eq(await groups(), ['spr'], 'the typed springs after closing with Escape');
    return problems;
  }
  if (how === 'reading') {
    await measure();
    const read = box.locator('[data-ck-read] input.num'), n = await read.count();
    await read.nth(n - 4).click(); await wait(100);
    if (!(await read.nth(n - 4).inputValue())) problems.push('the box did not take its prediction');
    await key('Escape');
    eq([await isOpen(), await read.nth(n - 4).inputValue()], [true, ''], 'Escape in a predicted reading');
    // NAT BAL typed as it stands is a retake, so Escape drops it first.
    const nat = box.getByLabel('Measured natural balance', { exact: true });
    await nat.click(); await wait(50); await page.keyboard.type('0.50'); await key('Escape');
    eq([await isOpen(), await nat.inputValue()], [true, '0.50'], 'Escape in NAT BAL typed as it was');
    await read.nth(n - 4).click(); await key('Enter');
    eq(await read.nth(n - 3).evaluate(e => e === document.activeElement), true, 'Enter moves to the next reading');
    eq(await isOpen(), true, 'open after Enter');
    // CLEAR goes with the reading it cleared, so nothing has focus when Ctrl+Z brings it back.
    const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('suspos_ch_v8')).measuredNatBal);
    await wait(700);
    await box.getByRole('button', { name: 'CLEAR', exact: true }).click(); await wait(700);
    eq(await stored(), null, 'the reading after CLEAR');
    await key('Control+z'); await wait(500);
    eq([await stored(), await isOpen()], [0.5, true], 'the reading and window after Ctrl+Z');
    return problems;
  }
  const gloss = () => page.locator('[aria-label="Close glossary"]').count();
  if (how === 'share') {
    const share = page.getByRole('dialog', { name: 'SHARE', exact: true }), btn = page.getByRole('button', { name: 'SHARE', exact: true }).first();
    const inside = () => share.evaluate(d => d === document.activeElement ? 'dialog' : d.contains(document.activeElement) ? 'inside' : 'outside');
    if (viewport === NARROW) await more.click();
    const opener = await btn.count() ? btn : page.getByRole('menuitem', { name: /^SHARE/ });
    await opener.click(); await wait(200);
    eq([await share.count(), await share.getAttribute('aria-modal')], [1, 'true'], 'a modal dialog named SHARE');
    eq(await inside(), 'dialog', 'focus on opening');
    for (const tab of ['COPY CODE', 'LOAD CODE']) {
      await share.getByRole('tab', { name: tab }).click(); await wait(100);
      for (const k of ['Tab', 'Shift+Tab']) for (let i = 0; i < 20; i++) {
        await page.keyboard.press(k); await wait(15);
        if (await inside() !== 'inside') { problems.push(`${tab}, ${k} ${i + 1}: focus is ${await inside()}`); break; }
      }
    }
    // With no clipboard API (plain http), the fallback copies from inside the dialog: outside it, the Tab trap takes the focus.
    await share.getByRole('tab', { name: 'COPY CODE' }).click();
    await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
      document.addEventListener('copy', () => { const t = document.activeElement; window.copied = t.value?.slice(t.selectionStart, t.selectionEnd) ?? ''; }, { once: true }); });
    await share.getByRole('button', { name: 'COPY LINK' }).click(); await wait(100);
    eq(await page.evaluate(() => /#t=./.test(window.copied)), true, 'a link copied with no clipboard API');
    await share.getByRole('tab', { name: 'LOAD CODE' }).click(); await wait(100);
    await share.locator('[data-term-link]').click(); await wait(200);
    eq(await gloss(), 1, 'the glossary');
    await key('Escape'); eq([await gloss(), await share.count()], [0, 1], 'glossary and window after Escape');
    await key('Escape'); eq(await share.count(), 0, 'open after the second Escape');
    eq(await page.evaluate(() => /^(SHARE|⋯)/.test(document.activeElement.textContent.trim())), true, 'focus back on its opener or ⋯');
    return problems;
  }
  if (how === 'glossary') {
    await check();
    const link = page.locator('[data-term-link="tune-check"]');
    for (const by of ['mouse', 'keyboard']) {
      if (by === 'mouse') await link.click(); else { await link.focus(); await key('Enter'); }
      await wait(200);
      eq(await gloss(), 1, `the glossary, by ${by}`);
      for (const k of ['Tab', 'Shift+Tab']) for (let i = 0; i < 12; i++) {
        await page.keyboard.press(k);
        if (!(await page.evaluate(() => !!document.activeElement.closest('[role="dialog"]')?.querySelector('[aria-label="Close glossary"]')))) { problems.push(`${k} ${i + 1} left the glossary: ${(await at()).on} ${(await at()).name}`); break; }
      }
      await key('Escape');
      eq([await gloss(), await isOpen()], [0, true], `glossary and window after Escape, by ${by}`);
      await wait(100);
      if (by === 'keyboard') eq(await link.evaluate(e => e === document.activeElement), true, 'focus back on the link');
      await key('Tab');
      eq([(await at()).on, (await at()).name], ['inside', 'Weight'], `Tab after the glossary closed, by ${by}`);
    }
    await key('Escape');
    eq(await isOpen(), false, 'open after the second Escape');
    return problems;
  }
  if (how === 'tooltip') {
    const tips = () => page.locator('[role="tooltip"]').count();
    await check();
    const i = box.locator('.hint-i').first();
    await i.scrollIntoViewIfNeeded(); await wait(400);
    await i.focus(); await key('Shift+Tab'); await key('Tab'); await wait(100);
    eq(await tips(), 1, 'tooltips on keyboard focus');
    await key('Escape'); eq([await tips(), await isOpen()], [0, true], 'tooltip and window after Escape');
    // Opened by the mouse with focus elsewhere.
    await page.getByRole('button', { name: 'DECODE', exact: true }).focus();
    await i.hover(); await wait(150); eq(await tips(), 1, 'tooltips on hover');
    await key('Escape'); eq([await tips(), await isOpen()], [0, true], 'tooltip and window after Escape, hovering');
    await key('Escape'); eq(await isOpen(), false, 'open after the second Escape');
    return problems;
  }
  if (how === 'undo') {
    const SPR = ['Spring Rate Front', 'Spring Rate Rear'], DMP = ['Rebound Front', 'Rebound Rear', 'Bump Front', 'Bump Rear'];
    const out = () => page.evaluate(() => ['springF', 'springR', 'rebF', 'rebR', 'bumpF', 'bumpR'].map(k =>
      parseFloat(document.querySelector(`#zone-output [data-flag-spot="out.${k}"]`)?.children[2]?.textContent ?? 'NaN')));
    const boxes = async ls => { const r = []; for (const l of ls) r.push(parseFloat(await field(l).inputValue())); return r; };
    const now = async (want, what) => {
      eq(await out(), want, `${what}: the output`);
      eq(await boxes(DMP), want.slice(2), `${what}: the untyped damper boxes`);
      eq(await boxes(SPR), [400, 300], `${what}: the typed spring boxes`);
      eq([await isOpen(), (await at()).on], [true, 'inside'], `${what}: window and focus`);
    };
    const live = await out();
    await check();
    for (const [i, l] of SPR.entries()) { await field(l).click(); await wait(50); await page.keyboard.type(['400', '300'][i]); await key('Enter'); }
    await box.getByRole('button', { name: 'LOAD DECODED TUNE AS SHARE CODE', exact: true }).click(); await wait(300);
    await page.getByRole('button', { name: 'APPLY SELECTED', exact: true }).click(); await wait(700);
    await check(); await page.locator('[aria-label="Close Tune Check"]').focus();
    const got = await out();
    if (got.slice(0, 2).join() !== '400,300' || got.slice(2).join() === live.slice(2).join()) problems.push(`the import printed ${got} from ${live}, so this proves little`);
    await now(got, 'after the import');
    // Inside a text box the keys are the box's own.
    await field(DMP[0]).click(); await wait(50); await page.keyboard.type('7'); await key('Control+z'); await wait(500);
    eq(await out(), got, 'the output after Ctrl+Z in a box');
    // Typed again, since the box's own undo has left Escape nothing to put back.
    await page.keyboard.type('7'); await key('Escape');
    await page.locator('[aria-label="Close Tune Check"]').focus();
    for (const redo of ['Control+Shift+z', 'Control+y']) {
      await key('Control+z'); await wait(500); await now(live, 'after Ctrl+Z');
      await key(redo); await wait(500); await now(got, `after ${redo}`);
    }
    return problems;
  }
  // behind: with the layout panel open beside the tune, and focus sent to the sidebar.
  const side = page.locator('.sidebar-scroll input.num').first();
  if (!(await side.count())) await page.locator('.stog').first().click();
  await more.click(); await page.getByRole('menuitem', { name: /^LAYOUT/ }).click(); await wait(200);
  await check();
  await side.evaluate(e => e.focus()); await wait(50);
  if (/^outside/.test((await at()).on)) problems.push(`the sidebar took focus: ${(await at()).on}`);
  await key('Escape');
  eq([await isOpen(), await page.locator('[data-layout-panel]').count()], [false, 1], 'window and layout panel after Escape');
  return problems;
}

// The MANUAL springs and dampers cases (`how`): see their comments in `cases`.
async function manualProblems(page, how, tier, game, viewport) {
  const problems = [], wait = ms => page.waitForTimeout(ms);
  const click = re => page.evaluate(r => {
    const b = [...document.querySelectorAll('button')].find(b => new RegExp(r).test(b.textContent.trim()) && b.offsetParent && !b.disabled);
    b?.click();
    return !!b;
  }, re);
  // The printed figures: [spring F, R, rebound F, R, bump F, R].
  const OUT = ['springF', 'springR', 'rebF', 'rebR', 'bumpF', 'bumpR'];
  // A row is label, figures, value, unit.
  const out = () => page.evaluate(ids => ids.map(id => parseFloat(document.querySelector(`#zone-output [data-flag-spot="out.${id}"]`)?.children[2]?.textContent ?? 'NaN')), OUT);
  const same = (got, want, what, ks = [0, 1, 2, 3, 4, 5]) => { for (const k of ks) if (got[k] !== want[k]) problems.push(`${what}: ${OUT[k]} prints ${got[k]}, not ${want[k]}`); };
  const openAll = async () => {
    for (let i = 0; i < 40; i++) {
      if (!(await page.evaluate(() => { const h = document.querySelector('.stog:not(.stog-open)'); h?.click(); return !!h; }))) break;
      await wait(30);
    }
  };
  const reload = async () => { await page.reload(); await page.waitForSelector('#zone-output', { state: 'attached', timeout: 15000 }); await wait(900); };
  const pick = (label, opt) => page.evaluate(([l, o]) => {
    const b = document.querySelector(`.seg[aria-label="${l}"] button[data-opt="${o}"]`); b?.click(); return !!b;
  }, [label, opt]);
  const type = async (label, v) => {
    const box = await page.$(`input.num[aria-label="${label}"]`);
    if (!box) { problems.push(`no ${label} box`); return; }
    await box.evaluate(e => e.focus());
    await wait(50);
    await box.fill(String(v));
    await box.evaluate(e => e.blur());
    await wait(120);
  };
  const toTier = async t => {
    await page.evaluate(() => document.querySelector('[aria-label="Game, level and units"]').click());
    await wait(150);
    if (!(await page.evaluate(t => { const b = [...document.querySelectorAll('[aria-label="Level"] button')].find(b => b.textContent.trim() === t); b?.click(); return !!b; }, t))) problems.push(`no ${t} in the level menu`);
    await page.keyboard.press('Escape');
    await wait(900);
  };
  const press = async t => { await page.evaluate(t => [...document.querySelectorAll('button')].find(b => b.title.startsWith(t) && b.offsetParent)?.click(), t); await wait(500); };
  const MODES = [['Stiffness', 'rideStiffMode'], ['Rebound Mode', 'dampCharMode'], ['Bump Mode', 'dampingMode']];
  const modes = () => page.evaluate(ks => { const f = JSON.parse(localStorage.getItem('suspos_fe_v8')); return ks.map(k => f[k]).join(); }, MODES.map(m => m[1]));
  await wait(500);

  if (how === 'type') {
    if (viewport === NARROW) { await click('^INPUTS$'); await wait(300); }
    await openAll();
    const before = await out();
    if (before.some(Number.isNaN)) return [`the output's springs and dampers did not read: ${before}`];
    for (const [l] of MODES) { if (!(await pick(l, 'man'))) problems.push(`no MANUAL in ${l}`); await wait(200); }
    same(await out(), before, 'switching to MANUAL');
    const k = game === 'beamng' ? 1000 : 1, want = game === 'beamng' ? [70000, 52500, 6000, 4000, 3600, 2400] : [400, 300, 6, 4, 3.6, 2.4];
    const boxes = ['Front Spring', 'Rear Spring', 'Front Rebound', 'Rear Rebound', 'Front Bump', 'Rear Bump'];
    for (const [i, b] of boxes.entries()) await type(b, want[i]);
    same(await out(), want, `after typing (dampers × ${k})`);
    await type('Weight', 4100);
    await wait(400);
    if ((await page.evaluate(() => JSON.parse(localStorage.getItem('suspos_ch_v8')).weight)) !== 4100) problems.push('the weight did not change');
    same(await out(), want, 'after a weight change');
    const wide = await page.evaluate(() => {
      const bad = [], w = document.documentElement.clientWidth;
      if (document.documentElement.scrollWidth > w) bad.push(`the page is ${document.documentElement.scrollWidth}px wide in ${w}`);
      for (const id of ['ride.stiffMode', 'dampers.reboundMode', 'dampers.bumpMode']) if (!document.querySelector(`[data-flag-spot="${id}"]`)) bad.push(`${id} is not drawn`);
      for (const l of ['Front Spring', 'Rear Spring', 'Front Rebound', 'Rear Rebound', 'Front Bump', 'Rear Bump']) {
        const e = document.querySelector(`input.num[aria-label="${l}"]`); if (!e) continue;
        const f = e.closest('[data-flag-spot]'), r = f.getBoundingClientRect(), sec = e.closest('.sidebar-scroll').getBoundingClientRect();
        for (const c of f.querySelectorAll('*')) { const q = c.getBoundingClientRect(); if (q.width && (q.right > r.right + 1 || q.right > sec.right + 1)) { bad.push(`${l} runs over its half by ${Math.round(q.right - r.right)}px`); break; } }
        const name = [...f.querySelectorAll('span')].find(s => s.children.length === 0 && s.textContent === l);
        if (name && name.scrollWidth > name.clientWidth + 1) bad.push(`${l}'s label is cut`);
      }
      for (const b of document.querySelectorAll('.seg button[data-opt="man"]')) if (b.scrollWidth > b.clientWidth + 1) bad.push(`a MANUAL button's text is cut`);
      return bad;
    });
    problems.push(...wide);
    for (const id of ['ride.stiffness', 'ride.hzMode', 'ride.hzMult', 'dampers.reboundZeta', 'dampers.balMode', 'dampers.bias', 'dampers.bumpRatio', 'dampers.bumpBalMode'])
      if (await page.$(`[data-flag-spot="${id}"]`)) problems.push(`${id} still shows under MANUAL`);
    if (tier === 'pro') {
      const co = await page.evaluate(() => { const b = document.querySelector('button[data-opt="coSolve"]'); return b && `${b.disabled} ${b.title}`; });
      if (co !== 'true MANUAL springs are set by hand') problems.push(`CO-SOLVE reads: ${co}`);
    }
    // And back out: every other button holds the printed tune, springs and rebound at least.
    for (const [l, o] of [['Stiffness', 'hz'], ['Rebound Mode', 'zeta'], ['Bump Mode', 'ratio']]) { await pick(l, o); await wait(250); }
    if ((await modes()) !== 'hz,zeta,ratio') problems.push(`left MANUAL on ${await modes()}`);
    same(await out(), want, 'leaving MANUAL', [0, 1, 2, 3]);
    // Each remaining way out, from the typed tune: ride heights are entered, so BOTTOM G's and LANDING are on.
    for (const [l, o, key] of [['Stiffness', 'bottomG', 'bottomG,man,man'], ['Rebound Mode', 'settle', 'man,settle,man'],
      ['Bump Mode', 'independent', 'man,man,independent'], ['Bump Mode', 'landing', 'man,man,landing']]) {
      for (const [m] of MODES) { await pick(m, 'man'); await wait(200); }
      for (const [i, b] of boxes.entries()) await type(b, want[i]);
      same(await out(), want, `typed again, before ${o}`);
      await pick(l, o); await wait(350);
      if ((await modes()) !== key) problems.push(`${l} ${o}: modes are ${await modes()}`);
      same(await out(), want, `${l} out to ${o}`);
    }
    // All of them off MANUAL at once, springs first. Bump comes last: LANDING solves it from the drop it has.
    for (const [l] of MODES) { await pick(l, 'man'); await wait(200); }
    for (const [i, b] of boxes.entries()) await type(b, want[i]);
    for (const [l, o] of [['Stiffness', 'bottomG'], ['Rebound Mode', 'settle'], ['Bump Mode', 'landing']]) { await pick(l, o); await wait(350); }
    if ((await modes()) !== 'bottomG,settle,landing') problems.push(`left MANUAL on ${await modes()}`);
    same(await out(), want, "out to BOTTOM G's, SETTLE TIME and LANDING");
    // MANUAL rebound, bump following it by ratio: a Bump Balance of its own starts from the split bump has.
    await pick('Rebound Mode', 'man'); await wait(200); await pick('Bump Mode', 'ratio'); await wait(300);
    const split = await out();
    if (!(await pick('Bump Balance', 'standard'))) problems.push('no STANDARD in Bump Balance');
    await wait(300);
    if ((await page.evaluate(() => JSON.parse(localStorage.getItem('suspos_fe_v8')).bumpBalMode)) !== 'standard') problems.push('Bump Balance is not on STANDARD');
    same(await out(), split, 'Bump Balance SAME to STANDARD under MANUAL rebound');
    if (game === 'beamng' && tier === 'pro') { // INT has no Motion Ratio
      // 0 is the box's own floor, and the solve holds 1 lb/in: box and output must agree on what that prints.
      await type('Motion Ratio F', 0.5); await wait(300); await pick('Stiffness', 'man'); await wait(200); await type('Front Spring', 0); await wait(200);
      const box = await page.evaluate(() => document.querySelector('input.num[aria-label="Front Spring"]').value);
      if (parseFloat(box) !== (await out())[0]) problems.push(`0 typed: the box reads ${box}, the output ${(await out())[0]}`);
    } else if (game !== 'beamng') {
      await type('Front Rebound', 6.05); await wait(200);
      const box = await page.evaluate(() => document.querySelector('input.num[aria-label="Front Rebound"]').value);
      if (box !== '6.1' || (await out())[2] !== 6.1) problems.push(`6.05 typed: the box reads ${box}, the output ${(await out())[2]}`);
    }
  } else if (how === 'beginner') {
    const before = await out();
    same(before, [400, 300, 6, 4, 3.6, 2.4], 'as loaded');
    await toTier('BEG');
    const beg = await out();
    same(beg, before, 'in Beginner', [0, 1, 2]);
    if (/man/.test(await modes())) problems.push(`Beginner is left on ${await modes()}`);
    await reload();
    same(await out(), beg, 'after a reload in Beginner');
    // The reload emptied the undo history: go round again for ↩.
    await page.evaluate(m => { const f = JSON.parse(localStorage.getItem('suspos_fe_v8')); localStorage.setItem('suspos_fe_v8', JSON.stringify({ ...f, ...m })); localStorage.setItem('suspos_uimode_v1', '"pro"'); }, MANUAL_SET);
    await reload();
    await toTier('BEG');
    await toTier('PRO');
    await press('Undo');
    if ((await modes()) !== 'man,man,man') problems.push(`↩ in PRO brought back ${await modes()}`);
    same(await out(), before, '↩ in PRO');
  } else if (how === 'routes') {
    const before = await out(), fe = await page.evaluate(() => JSON.parse(localStorage.getItem('suspos_fe_v8')));
    await page.evaluate(() => document.querySelector('[title="Open your garage"]').click());
    await wait(300);
    await click('^SHARE$'); await wait(300); await click('^COPY CODE$'); await wait(200);
    const code = await page.evaluate(() => [...document.querySelectorAll('textarea')].find(t => t.readOnly)?.value ?? null);
    if (!code) return ['no share code to paste'];
    await page.keyboard.press('Escape');
    const held = async what => {
      const beg = await out();
      same(beg, before, what, [0, 1, 2]);
      if (/man/.test(await modes())) problems.push(`${what}: Beginner is left on ${await modes()}`);
      await reload();
      same(await out(), beg, `${what}, after a reload`);
    };
    await toTier('BEG');
    await held('from PRO');
    const fresh = async () => { await page.evaluate(() => { localStorage.setItem('suspos_fe_v8', JSON.stringify({ gameMode: 'horizon' })); localStorage.setItem('suspos_uimode_v1', '"beginner"'); }); await reload(); };
    const garage = async tab => { await page.evaluate(() => document.querySelector('[title="Open your garage"]').click()); await wait(300); await click('^SHARE$'); await wait(300); await click(tab); await wait(200); };
    await fresh();
    if ((await out())[0] === before[0]) problems.push('the fresh Beginner tune already prints the MANUAL springs');
    await garage('^LOAD CODE$');
    await page.fill('textarea', code);
    await click('^READ CODE$'); await wait(500);
    if (!(await click('^APPLY SELECTED$'))) problems.push('no APPLY SELECTED');
    await wait(900);
    await held('from a share code');
    await fresh();
    await garage('^RESTORE$');
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), click('^CHOOSE FILE$')]);
    await chooser.setFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ version: 3,
      records: [{ id: 5, kind: 'build', name: 'Typed', carId: null, fe, dr: {}, notes: '', tags: [], createdAt: 5, updatedAt: 5 }] })) });
    await wait(300);
    await page.evaluate(() => document.querySelector('[data-merge]')?.click()); await wait(400);
    await page.keyboard.press('Escape'); await wait(200);
    const load = await page.evaluate(() => { const b = [...document.querySelectorAll('#zone-garage button, [data-build-move] button, button')].find(b => b.textContent.trim() === 'LOAD BUILD' && b.closest('[data-factory-build]') == null); b?.click(); return !!b; });
    if (!load) problems.push('no LOAD BUILD on the restored build');
    await wait(900);
    if (await click('^APPLY SELECTED$')) await wait(900);
    await held('from a backup');
    // The checks every case ends on expect the tier it started in.
    await page.evaluate(() => localStorage.setItem('suspos_uimode_v1', '"pro"'));
    await reload();
  } else if (how === 'coSolve') {
    await openAll();
    const before = await out();
    // The control's readout names the bump ζ the DAMPERS table shows, front then rear.
    const zetas = id => page.evaluate(id => {
      const nums = t => (t?.match(/\d+(?=%)/g) ?? []).map(Number), row = document.querySelector('[data-flag-spot="dampers.table"]').innerText.replace(/\s+/g, ' ').match(/Bump ζ[^A-Z]*/)?.[0];
      const c = document.querySelector(`[data-flag-spot="${id}"]`).innerText.replace(/\s+/g, ' ');
      return { row: nums(row), read: nums(c.match(/ζ \d+%|F \d+% \| \d+% R/)?.[0]), crossed: c.includes('CROSSED') };
    }, id);
    for (const [to, id] of [['independent', 'dampers.bumpZeta'], ['landing', null], ['ratio', 'dampers.bumpRatio']]) {
      await pick('Bump Mode', to); await wait(350);
      if (!(await modes()).endsWith(to)) problems.push(`Bump Mode is on ${await modes()}, not ${to}`);
      same(await out(), before, `Bump Mode to ${to}`);
      if (!id) continue;
      const z = await zetas(id);
      if (z.row.length !== 2) problems.push(`${to}: the table's Bump ζ row reads ${z.row}`);
      // INDEPENDENT prints a figure per axle only where the two differ.
      if (to === 'ratio' ? z.read[0] !== z.row[0] : z.read.length && z.read.join() !== z.row.join() || !z.read.length && z.row[0] !== z.row[1]) problems.push(`${to} reads ${z.read}, the table ${z.row}`);
      if (z.crossed) problems.push(`${to} reads CROSSED`);
    }
  } else if (how === 'match') {
    const garage = async tab => { await page.evaluate(() => document.querySelector('[title="Open your garage"]').click()); await wait(300); await click('^SHARE$'); await wait(300); await click(tab); await wait(200); };
    const sent = await out();
    await garage('^COPY CODE$');
    const code = await page.evaluate(() => [...document.querySelectorAll('textarea')].find(t => t.readOnly)?.value ?? null);
    if (!code) return ['no share code to paste'];
    // Another car, on a tune with no MANUAL in it.
    await page.evaluate(() => {
      localStorage.setItem('suspos_fe_v8', JSON.stringify({ gameMode: 'horizon', schemaV: 3 }));
      const ch = JSON.parse(localStorage.getItem('suspos_ch_v8') ?? '{}');
      localStorage.setItem('suspos_ch_v8', JSON.stringify({ ...ch, weight: 4300, frontBias: 58 }));
    });
    await reload();
    const plain = await out();
    await garage('^LOAD CODE$');
    await page.fill('textarea', code);
    await click('^READ CODE$'); await wait(700);
    // CHASSIS off, or the sender's car comes along.
    await page.evaluate(() => { const i = [...document.querySelectorAll('label')].find(l => /^CHASSIS/.test(l.innerText.trim()) && l.querySelector('input[type=checkbox]'))?.querySelector('input'); if (i?.checked) i.click(); });
    await wait(500);
    const rows = () => page.evaluate(() => [...document.querySelectorAll('[data-match-sel]')].map(e => e.dataset.matchSel));
    const asSent = id => page.evaluate(id => document.querySelector(`[data-match-sel="${id}"] [data-as-sent]`)?.innerText.replace(/\s+/g, ' ') ?? null, id);
    const choose = async (id, opt) => {
      if (!(await page.evaluate(([id, o]) => { const i = document.querySelector(`[data-match-sel="${id}"] [data-match-opt="${o}"]:not([data-as-sent]) input`); i?.click(); return !!i; }, [id, opt]))) problems.push(`no ${opt} in ${id}`);
      await wait(500);
    };
    // Each row, the row it hides under MANUAL, and another of its modes.
    for (const [id, low, other] of [['ride.stiffMode', 'ride.hzMode', 'hz'], ['dampers.reboundMode', 'dampers.balMode', 'zeta'], ['dampers.bumpMode', 'dampers.bumpBalMode', 'ratio']]) {
      const text = await asSent(id);
      if (!/MANUAL/.test(text) || !text.includes("typed for the sender's car")) problems.push(`${id} AS SENT reads ${text}`);
      await choose(id, other);
      if (!(await rows()).includes(low)) problems.push(`${low} did not come back under ${id} ${other}`);
      await choose(id, 'man');
      if ((await rows()).includes(low)) problems.push(`${low} still shows under ${id} MANUAL`);
    }
    // The pair each picked MANUAL row prints is what APPLY puts on the output.
    const pairs = await page.evaluate(() => ['ride.stiffMode', 'dampers.reboundMode', 'dampers.bumpMode'].flatMap(id =>
      (document.querySelector(`[data-match-sel="${id}"] [data-match-opt="man"]:not([data-as-sent])`)?.innerText.match(/([\d.]+) \/ ([\d.]+)/) ?? [0, NaN, NaN]).slice(1).map(Number)));
    if (!(await click('^APPLY SELECTED$'))) problems.push('no APPLY SELECTED');
    await wait(900);
    if ((await modes()) !== 'man,man,man') problems.push(`APPLY left ${await modes()}`);
    const got = await out();
    same(got, pairs, 'after APPLY');
    if (got[0] === sent[0] || got[0] === plain[0]) problems.push(`the front spring prints ${got[0]}: the sender's ${sent[0]} or the old tune's ${plain[0]}`);
    if ((await page.evaluate(() => JSON.parse(localStorage.getItem('suspos_ch_v8')).weight)) !== 4300) problems.push('the car changed');
  } else if (how === 'bottomG') {
    await openAll();
    const before = await out();
    await pick('Stiffness', 'man'); await wait(300);
    same(await out(), before, 'switching to MANUAL');
    const g = await page.evaluate(() => JSON.parse(localStorage.getItem('suspos_fe_v8')).rideBottomG);
    if (g !== 3.5) problems.push(`the stored target reads ${g}`);
    await type('Ride Height F', 9); await wait(500);
    if ((await page.evaluate(() => JSON.parse(localStorage.getItem('suspos_ch_v8')).rideHeightF)) === 0.13) problems.push('the ride height did not change');
    same(await out(), before, 'after a ride height change', [0, 1]);
  } else if (how === 'extreme') {
    await openAll();
    const o = await out();
    if (o.some(Number.isNaN)) problems.push(`the output reads ${o}`);
    // The Balance Guide open with the rest: whatever is folded on the balance bar.
    await page.evaluate(() => [...document.querySelectorAll('#zone-balance-bar [aria-expanded="false"]')].forEach(b => b.click()));
    await wait(400);
    const text = await page.evaluate(() => document.body.innerText);
    if (/\bNaN\b|Infinity|undefined/.test(text)) problems.push(`the page reads ${text.match(/.{0,30}(?:NaN|Infinity|undefined).{0,20}/)?.[0]}`);
  }
  return problems;
}

// The damper pill (docs/superpowers/specs/2026-12-28-damper-pill-design.md). how: a case's `pill`.
async function pillProblems(page, how, tier, game, viewport) {
  const problems = [], wait = ms => page.waitForTimeout(ms);
  const has = q => page.evaluate(q => !!document.querySelector(q), q);
  // Drawn, not merely in the page: a pinned control's home stays mounted under display:none.
  const seen = q => page.evaluate(q => [...document.querySelectorAll(q)].some(e => e.getClientRects().length), q);
  const fe = () => page.evaluate(() => localStorage.getItem('suspos_fe_v8'));
  const out = () => page.evaluate(() => document.querySelector('#zone-output').innerText);
  const openLanding = async () => {
      await page.evaluate(() => { if (!document.querySelector('#zone-visuals')) [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'VISUALS')?.click(); }); await wait(400);
      await page.evaluate(() => { if (!document.querySelector('[data-landing-chart]')) [...document.querySelectorAll('#zone-visuals .collapsible-hdr')].find(h => /WILL IT BOTTOM/.test(h.textContent))?.click(); }); await wait(400);
    };
    const openDampers = async () => { await page.evaluate(() => { const h = document.querySelector('#zone-damping .stog:not(.stog-open)'); h?.click(); }); await wait(200); };
  const undoOff = () => page.evaluate(() => document.querySelector('.undo-btn[aria-label="Undo"]')?.disabled ?? null);
  const TOGGLE = '#zone-damping [data-pill-toggle]', PILL = '#zone-damping [data-damp-pill]', MODE = '#zone-damping .seg[aria-label="Rebound Mode"]';
  // The DAMPERS table's rows as text, wherever `root` draws it.
  const table = root => page.evaluate(r => {
    const t = document.querySelector(`${r} [data-damper-table]`);
    return t ? Object.fromEntries([...t.querySelectorAll('[data-row]')].map(e => [e.dataset.row, [...e.children].slice(1).map(c => c.textContent.trim()).join(' ')])) : null;
  }, root);
  await wait(500);

  if (how === 'beginner') {
    if (await has('[data-pill-toggle]') || await has('[data-damp-pill]')) problems.push('Beginner has the pill');
    return problems;
  }
  await openDampers();

  if (how === 'toggle') {
    const first = await page.evaluate(() => {
      const all = document.querySelectorAll('#zone-damping button, #zone-damping input, #zone-damping [role=button], #zone-damping select');
      return [...all].find(e => !e.closest('.stog') && e.getClientRects().length)?.hasAttribute('data-pill-toggle');
    });
    if (!first) problems.push('the toggle is not the first control in DAMPERS');
    if (await has(PILL)) problems.push('the pill shows on a fresh page');
    if (!(await seen(MODE))) problems.push('no Rebound Mode with the pill off');
    const fe0 = await fe(), out0 = await out(), rows0 = await table('#zone-damping');
    if (!rows0) problems.push('no DAMPERS table with the pill off');
    if ((await undoOff()) !== true) problems.push('↩ is live, or not found, on a fresh page');
    if (await has(TOGGLE)) await page.click(TOGGLE);
    await wait(300);
    if (!(await seen(PILL))) problems.push('the toggle did not show the pill');
    if (await seen(MODE)) problems.push('Rebound Mode still shows with the pill on');
    if (await table('#zone-damping')) problems.push('the table is still in DAMPERS with the pill on');
    if ((await out()) !== out0) problems.push('the toggle moved the output');
    if ((await fe()) !== fe0) problems.push('the toggle changed fe');
    if ((await undoOff()) !== true) problems.push('the toggle made an undo step');
    // VISUALS: the four readings, as the sidebar printed them.
    await page.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'VISUALS')?.click());
    await wait(400);
    const openRide = () => page.evaluate(() => { const h = [...document.querySelectorAll('#zone-visuals button')].find(b => /HOW DOES IT RIDE AND SETTLE/.test(b.textContent)); if (h && !document.querySelector('#zone-visuals [data-dynamics], #zone-visuals [data-damper-table]') && /▼/.test(h.textContent)) h.click(); });
    await openRide(); await wait(300);
    const rows1 = await table('#zone-visuals');
    if (!rows1) problems.push('no table in VISUALS with the pill on');
    else {
      if (Object.keys(rows1).join() !== 'settle,force,roll,catch') problems.push(`VISUALS rows: ${Object.keys(rows1)}`);
      for (const k of Object.keys(rows1)) if (rows1[k] !== rows0?.[k]) problems.push(`${k} reads ${rows1[k]} in VISUALS, ${rows0?.[k]} in DAMPERS`);
    }
    await page.reload(); await page.waitForSelector('#zone-output', { state: 'attached', timeout: 15000 }); await wait(700);
    await openDampers();
    if (!(await seen(PILL))) problems.push('a reload lost the pill');
    if ((await out()) !== out0) problems.push('a reload with the pill on moved the output');
    if (await has(TOGGLE)) await page.click(TOGGLE);
    await wait(300);
    if (await has(PILL) || !(await seen(MODE)) || !(await table('#zone-damping'))) problems.push('switching off did not bring the standard controls back');
    await page.evaluate(() => { if (!document.querySelector('#zone-visuals')) [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'VISUALS')?.click(); });
    await wait(300); await openRide(); await wait(200);
    if (await table('#zone-visuals')) problems.push('the table is in VISUALS with the pill off');
  } else if (how === 'pins') {
    if (!(await seen(PILL))) problems.push('no pill');
    if (await seen(MODE)) problems.push('Rebound Mode shows beside the pill');
    const box = await page.$('#zone-mine input.num[aria-label="Bump Ratio"]');
    if (!box) problems.push('pinned Bump Ratio is not in MY CONTROLS');
    else {
      const bump = () => page.evaluate(() => parseFloat(document.querySelector('#zone-output [data-flag-spot="out.bumpF"]')?.children[2]?.textContent ?? 'NaN'));
      const a = await bump();
      await box.evaluate(e => e.focus()); await box.fill('90'); await box.evaluate(e => e.blur()); await wait(300);
      const b = await bump();
      if (!(b > a)) problems.push(`typing in the pinned Bump Ratio left bump at ${b} (was ${a})`);
    }
    await page.evaluate(() => document.querySelector('[aria-label="More tune actions"]').click()); await wait(200);
    await page.evaluate(() => [...document.querySelectorAll('button, [role=menuitem]')].find(b => /^LAYOUT/.test(b.textContent.trim()))?.click()); await wait(300);
    await page.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'EDIT ON PAGE')?.click()); await wait(400);
    if (!(await has('.layout-editing'))) problems.push('the edit view did not open');
    await openDampers();
    if (!(await seen(MODE))) problems.push('no Rebound Mode in the edit view');
    if (await has(PILL)) problems.push('the pill shows in the edit view');
  } else if (how === 'guide') {
    const step = () => page.evaluate(() => document.querySelector('[data-tut-body]')?.closest('div[style*="fixed"]')?.innerText ?? '');
    const next = async () => { await page.evaluate(() => [...document.querySelectorAll('button')].find(b => /^NEXT/.test(b.textContent.trim()))?.click()); await wait(650); };
    const lit = q => page.evaluate(q => { let e = document.querySelector(q); if (!e) return null; for (; e; e = e.parentElement) if (+getComputedStyle(e).opacity < 0.9) return false; return true; }, q);
    for (let i = 0; i < 12 && !/\nDampers\n/.test(await step()); i++) await next();
    if (!(await seen(PILL)) || await seen(MODE)) problems.push('the Dampers step does not show the pill');
    if (!/R is rebound/.test(await step())) problems.push(`the Dampers step reads "${await step()}"`);
    if (!(await lit('[data-pill-pad]'))) problems.push('the Dampers step dims the pad');
    await page.evaluate(() => document.querySelector('[data-pill-toggle]').click()); await wait(500);
    if (!/Rebound ζ starts/.test(await step()) || !(await seen(MODE))) problems.push('with the pill switched off the step keeps its wording');
    await page.evaluate(() => document.querySelector('[data-pill-toggle]').click()); await wait(500);
    await next();
    if (!/^[^]*B shows the biggest landing/.test(await step()) || await has('[data-tut-absent]')) problems.push(`the landing step reads "${await step()}"`);
    if (!(await lit('[data-pill-pad]')) || !(await lit('[data-pill-keep="bump"]'))) problems.push('the landing step dims the pad or the dropdowns');
  } else if (how === 'notes' || how === 'notesoff') {
    if (viewport.width <= 768) { await page.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'INPUTS')?.click()); await wait(400); await openDampers(); }
    const note = '[data-pill-note]', text = q => page.evaluate(q => document.querySelector(q)?.innerText ?? '', q);
    const tog = name => page.evaluate(n => { const b = [...document.querySelectorAll('[data-pill-guides] .guide-tog')].find(b => b.textContent.startsWith(n)); b?.click(); return !!b; }, name);
    const opts = k => page.evaluate(k => [...document.querySelectorAll(`[data-pill-${k}] option`)].filter(o => /◆/.test(o.textContent)).map(o => o.value), k);
    if (how === 'notesoff') {
      if (await has(note) || await has('[data-pill-guides] .guide-tog')) problems.push('MODE NOTES off left the note or a toggle');
      if ((await opts('keep="bump"')).length) problems.push('MODE NOTES off left a ◆');
      return problems;
    }
    // RALLY: ◆ on TIME, LANDING and EQUAL CATCH, none on what rebound keeps.
    const marks = []; for (const k of ['keep="reb"', 'bal="reb"', 'keep="bump"', 'bal="bump"']) marks.push(await opts(k));
    if (JSON.stringify(marks) !== '[[],["sync"],["landing"],["catch"]]') problems.push(`the ◆ marks are ${JSON.stringify(marks)}`);
    const wide = () => page.evaluate(() => { const b = document.querySelector('#zone-damping').getBoundingClientRect(); return [...document.querySelectorAll('[data-pill-guides] *')].filter(e => !e.closest('table') && e.getBoundingClientRect().right > b.right + 1).length; });
    // One guide open at a time, under its own row. unfold: the modes' text, shut at first.
    const unfold = () => page.evaluate(() => { for (const b of document.querySelectorAll('[data-pill-guides] .guide-fold[aria-expanded="false"]')) b.click(); });
    const guides = () => page.evaluate(() => { const box = document.querySelector('[data-pill-guides]').getBoundingClientRect(); return {
      rows: [...document.querySelectorAll('[data-pill-guides] .guide-tog')].map(b => { const r = b.getBoundingClientRect(); return { name: b.textContent.replace(/ [▸▾]$/, ''), h: r.height, off: Math.abs(r.width - box.width) }; }),
      gaps: [...document.querySelectorAll('[data-pill-guides] .guide-body')].map(e => Math.round(e.getBoundingClientRect().top - e.parentElement.querySelector('.guide-tog').getBoundingClientRect().bottom)) }; });
    const g0 = await guides();
    if (g0.rows.map(r => r.name).join() !== 'COMPARE KEEPS,COMPARE BALANCE,WHAT MOVING R DOES') problems.push(`the pill's guides are ${g0.rows.map(r => r.name)}`);
    if (g0.rows.some(r => r.off > 2 || (viewport.width <= 768 && r.h < 43.5))) problems.push(`a guide's row is not full size: ${JSON.stringify(g0.rows)}`);
    let t = '';
    for (const [n, list] of [['COMPARE KEEPS', ['WHAT THIS DECIDES', 'SETTLE TIME', '· selected']], ['COMPARE BALANCE', ['EVEN ζ', 'WHY FOR RALLY', '· selected']], ['WHAT MOVING R DOES', ['▴ FIRM', '◂ FRONT']]]) {
      if (!(await tog(n))) { problems.push(`no ${n}`); continue; }
      await wait(200); await unfold(); await wait(200);
      const g = await guides(); t = await text('[data-pill-guides]');
      if (g.gaps.length !== 1 || g.gaps[0] < 0 || g.gaps[0] > 12) problems.push(`${n}: bodies open ${g.gaps.length}, ${g.gaps} px under their rows`);
      for (const w of list) if (!t.includes(w)) problems.push(`${n} lacks "${w}"`);
      if (/CHARACTER|TIME SYNC|EQUAL FORCE|MANUAL|EACH END|slider/.test(t)) problems.push(`${n} shows a standard control's name`);
      if (await wide()) problems.push(`${n} is wider than the section`);
    }
    // Pressing a row under an open guide shuts that one: the pressed row stays where the finger is.
    await tog('COMPARE KEEPS'); await wait(200); await unfold(); await wait(200);
    const rowTop = n => page.evaluate(n => [...document.querySelectorAll('[data-pill-guides] .guide-tog')].find(b => b.textContent.startsWith(n)).getBoundingClientRect().top, n);
    await page.evaluate(() => [...document.querySelectorAll('[data-pill-guides] .guide-tog')][1].scrollIntoView({ block: 'center' })); await wait(200);
    const top0 = await rowTop('COMPARE BALANCE'); await tog('COMPARE BALANCE'); await wait(200); const top1 = await rowTop('COMPARE BALANCE');
    if (Math.abs(top1 - top0) > 2) problems.push(`COMPARE BALANCE jumped ${Math.round(top1 - top0)} px when pressed`);
    // The other dot: bump on SAME has no sideways.
    await page.focus('[data-pill-dot="bump"]'); await wait(300); await unfold(); await wait(200); t = await text('[data-pill-guides]');
    if (!t.includes('EQUAL CATCH')) problems.push('B\'s COMPARE BALANCE is not its own');
    if (!(await tog('WHAT MOVING B DOES'))) problems.push('no WHAT MOVING B DOES');
    await wait(200); t = await text('[data-pill-guides]');
    if (!t.includes('▴') || t.includes('◂ FRONT')) problems.push('B\'s guide is not its own');
    // CLICKS has no balance to compare.
    await page.selectOption('[data-pill-keep="bump"]', 'man'); await wait(400);
    if (await tog('COMPARE BALANCE')) problems.push('CLICKS still compares balances');
  } else if (how === 'around' || how === 'noheights' || how === 'heightshidden' || how === 'flag') {
    if (viewport.width <= 768) { await page.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'INPUTS')?.click()); await wait(400); await openDampers(); }
    const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('suspos_fe_v8') || '{}'));
    const rows = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#zone-output [data-flag-spot^="out."]')].map(e => [e.dataset.flagSpot, e.children[2]?.textContent ?? ''])));
    const damper = k => /^out\.(reb|bump)[FR]$/.test(k);
    const undo = async () => { await page.evaluate(() => document.querySelector('.undo-btn[aria-label="Undo"]').click()); await wait(400); };
    const pick = async (q, v) => { await page.selectOption(q, v); await wait(400); };
    const KEEP = { reb: '[data-pill-keep="reb"]', bump: '[data-pill-keep="bump"]' }, BAL = { reb: '[data-pill-bal="reb"]', bump: '[data-pill-bal="bump"]' };
    const off = (q, v) => page.evaluate(([q, v]) => document.querySelector(`${q} option[value="${v}"]`)?.disabled ?? null, [q, v]);
    const says = () => page.evaluate(() => document.querySelector('[data-pill-status]')?.innerText ?? null);
    if (!(await has(KEEP.reb))) return [...problems, 'no what-stays-put panel'];
    const goes = () => page.evaluate(() => { const b = [...document.querySelectorAll('[data-pill-card="landing"] button')].find(b => /Enter ride heights/.test(b.textContent)); return b ? { h: b.offsetHeight } : null; });
    if (how === 'heightshidden') {
      if (await goes()) problems.push('the landing card offers to go to a control the layout hides');
      if (!/Enter ride heights in CHASSIS/.test(await page.evaluate(() => document.querySelector('[data-pill-card="landing"]').innerText))) problems.push('the landing card does not ask for ride heights');
      return problems;
    }
    if (how === 'noheights') {
      if (await off(KEEP.bump, 'landing') !== true || await off(BAL.bump, 'catch') !== true) problems.push('LANDING or EQUAL CATCH is offered without ride heights');
      if (await off(KEEP.bump, 'independent') !== false) problems.push('bump DAMPING is greyed');
      if (!/Enter ride heights in CHASSIS/.test(await page.evaluate(() => document.querySelector('[data-pill-card="landing"]').innerText))) problems.push('the landing card does not ask for ride heights');
      if (!(await page.isDisabled('[data-pill-play="drop"]')) || await page.isDisabled('[data-pill-play="bump"]')) problems.push('▶: the landing should be off and ROCK on without ride heights');
      if (await has('[data-pill-tag-b]')) problems.push('B carries a figure without ride heights');
      const g = await goes();
      if (!g || (viewport.width <= 768 && g.h < 43.5)) problems.push(`the landing card's way to the ride heights: ${JSON.stringify(g)}`);
      else {
        await page.evaluate(() => [...document.querySelectorAll('[data-pill-card="landing"] button')].find(b => /Enter ride heights/.test(b.textContent)).click()); await wait(900);
        const at = await page.evaluate(() => { const r = document.querySelector('[data-flag-spot~="chassis.rideHeightF"]')?.getBoundingClientRect(); return r && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; });
        if (!at) problems.push('DROP\'s button did not bring Ride Height F on screen');
      }
      return problems;
    }
    if (how === 'flag') {
      if (!/Bump above rebound/.test(await says() ?? '')) problems.push(`the status line reads "${await says()}"`);
      await page.click('[data-pill-strip] [data-pill-line="sync"]'); await wait(400);
      if (await has('[data-pill-report]') || !/Bump above rebound/.test(await says() ?? '')) problems.push(`a report covers a live flag: "${await says()}"`);
      await page.click('button[data-pill-status]'); await wait(500);
      if (await page.evaluate(() => getComputedStyle(document.getElementById('zone-flags')).visibility) === 'hidden') problems.push('the status line did not open FLAGS');
      const go = await page.evaluate(() => { const b = [...document.querySelectorAll('#zone-flags button')].find(b => /^(GO TO CONTROL|SHOW IN LAYOUT)$/.test(b.textContent.trim())); b?.click(); return b?.textContent.trim(); });
      await wait(700);
      if (go !== 'GO TO CONTROL') problems.push(`the flag offers ${go} for a control the pill has`);
      if (!(await seen('[data-damp-pill] [data-flag-lit]'))) problems.push('GO TO CONTROL lit nothing on the pill');
      return problems;
    }
    const fe0 = await state(), r0 = await rows();
    // Keeps never moves a printed value.
    for (const [k, list] of [['reb', ['settle', 'man', 'zeta']], ['bump', ['independent', 'landing', 'man', 'ratio']]]) for (const v of list) {
      await pick(KEEP[k], v);
      const f = await state(), r = await rows();
      if ((k === 'reb' ? f.dampCharMode : f.dampingMode) !== v) problems.push(`${k} keeps ${v}: the mode is ${k === 'reb' ? f.dampCharMode : f.dampingMode}`);
      for (const id of Object.keys(r0)) if (r[id] !== r0[id]) problems.push(`${k} keeps ${v}: ${id} went from ${r0[id]} to ${r[id]}`);
      if ((await page.isDisabled(BAL[k])) !== (v === 'man')) problems.push(`${k} keeps ${v}: its Balance is ${v === 'man' ? 'not ' : ''}greyed`);
    }
    // Balance keeps the bias (bump on SAME has rebound's), SAME writes only itself.
    let f = await state(); const b0 = f.dampingBias, own0 = f.bumpBalMode, u0 = own0 === 'same' ? b0 : f.bumpDampingBias;
    if (!b0 || !u0) problems.push(`no bias to keep: ${b0}, ${u0}`);
    await pick(BAL.reb, 'sync'); f = await state();
    if (f.dampBalMode !== 'sync' || f.dampingBias !== b0) problems.push(`Balance TIME: ${f.dampBalMode}, bias ${f.dampingBias}`);
    await pick(BAL.bump, 'neutral'); f = await state();
    if (f.bumpBalMode !== 'neutral' || f.bumpDampingBias !== u0) problems.push(`Bump FORCE from ${own0}: ${f.bumpBalMode}, bias ${f.bumpDampingBias}, was ${u0}`);
    if (await off(BAL.bump, 'catch') !== true) problems.push('EQUAL CATCH is offered outside LANDING');
    await pick(BAL.bump, 'same'); f = await state();
    if (f.bumpBalMode !== 'same') problems.push(`Bump SAME: ${f.bumpBalMode}`);
    await pick(KEEP.bump, 'landing'); await pick(BAL.bump, 'catch'); f = await state();
    if (f.bumpBalMode !== 'catch') problems.push(`EQUAL CATCH: ${f.bumpBalMode}`);
    // LOAD: the build's dampers, one step, nothing else.
    const fe1 = await state(), r1 = await rows();
    await page.click('[data-pill-load]'); await wait(400);
    f = await state(); const r = await rows();
    if (f.reboundZeta !== 58 || f.bumpRatio !== 38 || f.dampingBias !== -3.52 || f.gameMode !== game) problems.push(`LOAD gave ${f.reboundZeta} / ${f.bumpRatio} / ${f.dampingBias} in ${f.gameMode}`);
    for (const id of Object.keys(r1)) if (!damper(id) && r[id] !== r1[id]) problems.push(`LOAD moved ${id} from ${r1[id]} to ${r[id]}`);
    if (r['out.rebF'] === r1['out.rebF']) problems.push('LOAD did not move the front rebound');
    await undo();
    if (JSON.stringify(await state()) !== JSON.stringify(fe1)) problems.push('one ↩ did not undo LOAD');
    if (!/(kerbs|\w)/.test(await says() ?? '')) problems.push('the status line is empty');
    const wide = await page.evaluate(() => { const b = document.querySelector('#zone-damping').getBoundingClientRect(); return [...document.querySelectorAll('#zone-damping [data-pill-around] *')].some(e => e.getBoundingClientRect().right > b.right + 1); });
    if (wide) problems.push('something is wider than the section');
  } else if (how === 'chartalone') {
    await openLanding();
    const m = () => page.evaluate(() => document.querySelector('[data-landing-moves="F"] rect')?.getAttribute('y') ?? null), rest = await m();
    if (rest === null) return [...problems, 'no LANDING chart'];
    if (await has('[data-pill-car]')) problems.push('the pill is on: the case tests nothing');
    await page.evaluate(() => document.querySelector('[data-landing-play]').scrollIntoView({ block: 'center' })); await page.click('[data-landing-play]');
    let moved = false; for (const t0 = Date.now(); Date.now() - t0 < 2500 && !moved;) { moved = (await m()) !== rest; await wait(30); }
    if (!moved) problems.push('▶ moves no wheel without the pill');
    const wide = await page.evaluate(() => { const c = document.querySelector('[data-landing-chart]'), b = c.getBoundingClientRect(); return [...c.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > b.right + 1).map(e => e.outerHTML.slice(0, 80)); });
    if (wide.length) problems.push(`wider than the chart: ${wide[0]}`);
    const small = await page.evaluate(() => { const c = document.querySelector('[data-landing-chart]'); return Math.min(...[...c.querySelectorAll('svg')].map(s => 11 * s.getBoundingClientRect().width / s.viewBox.baseVal.width)); });
    if (small < 10) problems.push(`its text is ${small.toFixed(1)} px tall`);
    // The charts beside it: F or R on every readout, one front blue, inches at one decimal.
    await page.evaluate(() => [...document.querySelectorAll('#zone-visuals .collapsible-hdr')].filter(h => /RIDE AND SETTLE/.test(h.textContent) && /▼/.test(h.textContent)).forEach(h => h.click())); await wait(400);
    const near = await page.evaluate(() => { const v = document.querySelector('#zone-visuals'), of = q => [...(v.querySelector(q)?.querySelectorAll('span') ?? [])].filter(e => /^rgb\((96, 165, 250|251, 146, 60|56, 189, 248)\)$/.test(e.style.color)).map(e => e.textContent);
      return { dyn: of('[data-dyn-readouts]'), sag: of('[data-sag-readouts]'), blue: /#38bdf8|rgb\(56, 189, 248\)/.test(v.innerHTML) }; });
    if (near.dyn.length !== 4 || near.sag.length !== 6 || [...near.dyn, ...near.sag].some(t => !/^[FR] /.test(t))) problems.push(`readouts without F or R: ${JSON.stringify(near)}`);
    if (near.blue) problems.push('a second front blue in VISUALS');
    if (!near.sag.some(t => /ride \d+\.\d in/.test(t)) || near.sag.some(t => /\d\.\d\d/.test(t))) problems.push(`SAG prints ${near.sag}`);
    // Folding the group mid-clip.
    await page.evaluate(() => [...document.querySelectorAll('#zone-visuals .collapsible-hdr')].find(h => /WILL IT BOTTOM/.test(h.textContent)).click()); await wait(700);
    if (await has('[data-landing-chart]')) problems.push('the group did not fold');
  } else if (!['use', 'strip', 'lock', 'marks', 'edge', 'landing', 'ratiostop', 'stiff', 'stops', 'nostops', 'chart', 'layersoff', 'car', 'carstill', 'moved'].includes(how)) {
    problems.push(`no checks for pill: '${how}'`);
  } else {
    if (viewport.width <= 768) { await page.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'INPUTS')?.click()); await wait(400); await openDampers(); }
    const FIELDS = ['reboundZeta', 'dampingBias', 'dampBalMode', 'bumpRatio', 'bumpDampingBias', 'bumpBalMode', 'dampCharMode', 'dampingMode', 'landingPct'];
    const feOf = () => page.evaluate(ks => { const f = JSON.parse(localStorage.getItem('suspos_fe_v8') || '{}'); return Object.fromEntries(ks.map(k => [k, f[k] ?? null])); }, FIELDS);
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    // Printed dampers off the output card, and the pill's own boxes.
    const printed = () => page.evaluate(() => Object.fromEntries(['rebF', 'rebR', 'bumpF', 'bumpR'].map(k =>
      [k, parseFloat(document.querySelector(`#zone-output [data-flag-spot="out.${k}"]`)?.children[2]?.textContent ?? 'NaN')])));
    const boxes = () => page.evaluate(() => Object.fromEntries(['rebF', 'rebR', 'bumpF', 'bumpR'].map(k =>
      [k, parseFloat(document.querySelector(`[data-pill-read="${k}"] input`)?.value ?? 'NaN')])));
    const rect = q => page.evaluate(q => { const r = document.querySelector(q)?.getBoundingClientRect(); return r && { x: r.x + r.width / 2, y: r.y + r.height / 2, l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width }; }, q);
    const R = '[data-pill-dot="reb"]', B = '[data-pill-dot="bump"]', PAD = '[data-pill-pad]';
    const lines = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-pill-path]')].map(p => [p.dataset.pillPath, p.getAttribute('d')])));
    const zones = () => page.evaluate(() => [...document.querySelectorAll('[data-pill-typical]')].map(p => ['x', 'y', 'width', 'height'].map(k => (+p.getAttribute(k)).toFixed(1)).join()).join(' '));
    const show = () => page.evaluate(q => document.querySelector(q)?.scrollIntoView({ block: 'center' }), PAD);
    const drag = async (q, dx, dy, mid = null) => {
      await show(); const p = await rect(q);
      await page.mouse.move(p.x, p.y); await page.mouse.down();
      for (let i = 1; i <= 8; i++) await page.mouse.move(p.x + dx * i / 8, p.y + dy * i / 8);
      await wait(150); const m = mid && await mid();
      await page.mouse.up(); await wait(450); return m;
    };
    const undo = async () => { await page.evaluate(() => document.querySelector('.undo-btn[aria-label="Undo"]').click()); await wait(450); };
    if (!(await rect(R)) || !(await rect(B))) return [...problems, 'no dots'];
    // The status line, in CSS px whatever the page's zoom.
    const status = () => page.evaluate(() => { const e = document.querySelector('[data-pill-status]'), r = e.querySelector('[data-pill-report]');
      return { text: e.innerText.replace(/\s+/g, ' ').trim(), report: r?.innerText ?? null, flag: e.tagName === 'BUTTON', h: e.offsetHeight, cut: [e, ...e.children].some(x => x.scrollWidth > x.clientWidth + 1 && x.clientWidth > 0) }; });
    await show();
    const pad0 = await rect(PAD), px = pad0.w / 60; // px per unit of bias
    const inside = async when => { const p = await rect(PAD); for (const q of [R, B]) { const d = await rect(q); if (d.x < p.l - 1 || d.x > p.r + 1 || d.y < p.t || d.y > p.b) problems.push(`${when}: ${q} is off the pill`); } };
    const match = async when => { const a = await printed(), b = await boxes(); for (const k of Object.keys(a)) if (!(Math.abs(a[k] - b[k]) < 0.051)) problems.push(`${when}: ${k} prints ${a[k]}, the pill's box reads ${b[k]}`); };
    const fits = async when => { const w = await page.evaluate(() => {
      const root = document.querySelector('[data-damp-pill]'), b = root.getBoundingClientRect();
      return [...root.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width && !e.closest('clipPath, pattern, defs') && !e.closest('[data-pill-clip], [data-pill-car]') && (r.left < b.left - 2 || r.right > b.right + 2); }).map(e => e.outerHTML.slice(0, 80)); });
      if (w.length) problems.push(`${when}: wider than the section: ${w[0]}`); };
    // The rock shading is a base64 picture, which can spell NaN by chance.
    const clean = async when => { if (await page.evaluate(() => /NaN|Infinity|undefined/.test(document.querySelector('#zone-damping').innerHTML.replace(/data:image[^"]*/g, '')))) problems.push(`${when}: NaN in the section`); };
    await inside('at first'); await match('at first'); await fits('at first'); await clean('at first');
    if (how === 'edge') {
      const f = await feOf();
      if (f.reboundZeta !== 130 || f.dampingBias !== 45) problems.push(`showing the pill changed fe: ${JSON.stringify(f)}`);
      // All four figures at their longest: the report keeps to two lines.
      if (game === 'beamng') {
        await drag(R, 0, 60); await drag(R, -30, 0);
        const st = await status(); if (!st.report && !st.flag) problems.push('no report after a drag');
        if (st.h > 50 || st.cut) problems.push(`the status line is ${st.h} px tall${st.cut ? ', and cut off' : ''}: ${st.text}`);
      }
      return problems;
    }
    if (how === 'layersoff') {
      if (await has('[data-pill-rock], [data-pill-limit]')) problems.push('a layer shows switched off');
      return problems;
    }
    if (how === 'car' || how === 'carstill') {
      const pose = () => page.evaluate(() => [...document.querySelectorAll('[data-pill-body], [data-pill-wheel]')].map(e => e.getAttribute('transform')).join('|') + document.querySelector('[data-pill-road]').getAttribute('d'));
      const atRest = p => p === rest;
      await page.evaluate(() => document.querySelector('[data-pill-car]').scrollIntoView({ block: 'center' }));
      const rest = await pose(); if (/NaN|undefined/.test(rest)) problems.push(`the car starts at ${rest}`);
      if (how === 'carstill') {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await drag(R, 0, -40); const a = await pose(); await wait(250);
        if (!atRest(a) || (await pose()) !== a) problems.push('the car moves on a drag with reduced motion');
        await page.click('[data-pill-play="bump"]'); await wait(100); const s = await pose(); await wait(300);
        if (atRest(s)) problems.push('▶ shows nothing with reduced motion');
        if ((await pose()) !== s) problems.push('▶ moves the car with reduced motion');
        await page.click('[data-pill-play="bump"]'); await wait(100);
        if (!atRest(await pose())) problems.push('▶ again did not put the car back');
        // The still follows the tune.
        await page.click('[data-pill-play="bump"]'); await wait(100); const s1 = await pose();
        await page.focus(R); for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowUp'); await wait(700);
        if ((await pose()) === s1 || atRest(await pose())) problems.push('the still did not follow a rebound edit');
        await page.click('[data-pill-play="bump"]'); await wait(100);
        // A chassis edit while the still is up keeps it up, so the next ▶ is the one that puts the car back.
        await page.click('[data-pill-play="bump"]'); await wait(100);
        const q = 'input.num[aria-label="Wheelbase"]'; await page.evaluate(() => document.querySelector('#zone-chassis .stog:not(.stog-open)')?.click()); await wait(300);
        const v = parseFloat(await page.inputValue(q)); await page.fill(q, String(+(v * 1.1).toFixed(2))); await page.press(q, 'Enter'); await wait(400);
        const kept = await pose(); await page.click('[data-pill-play="bump"]'); await wait(100); const back = await pose();
        if (kept === back) problems.push('after a wheelbase edit ▶ did nothing');
        await page.click('[data-pill-play="bump"]'); await wait(100);
        if ((await pose()) !== kept) problems.push('after a wheelbase edit the car stood in neither its still nor at rest');
        return problems;
      }
      // Its wheels sit inside the arches, under the FRONT and REAR halves, and stay there while a clip runs.
      const deep = () => page.evaluate(() => { const y = e => +(/translate\(0 (-?[\d.]+)\)/.exec(e.getAttribute('transform'))[1]), b = document.querySelector('[data-pill-body]');
        const gap = document.querySelector('[data-pill-car]').dataset.gap.split(' ').map(Number), tilt = Math.tan(+/rotate\((-?[\d.]+)/.exec(b.getAttribute('transform'))[1] * Math.PI / 180) * 110, w = k => y(document.querySelector(`[data-pill-wheel="${k}"]`));
        return [y(b) - tilt - w('F'), y(b) + tilt - w('R'), ...gap]; }); // each end's body against its wheel, down +, and the gaps
      const d0 = await deep();
      await drag(R, 0, -30); await page.evaluate(() => document.querySelector('[data-pill-car]').scrollIntoView({ block: 'center' }));
      const seenPoses = new Set(); let most = 0; const t0 = Date.now();
      while (Date.now() - t0 < 8000) { const p = await pose(); const d = await deep(); most = Math.max(most, d[0] - d0[0] - d[2], d[1] - d0[1] - d[3]); if (atRest(p) && seenPoses.size > 1) break; seenPoses.add(p); await wait(30); }
      if (seenPoses.size < 5) problems.push('letting go of R played nothing');
      if (!atRest(await pose())) problems.push('the clip is still running after 8 s');
      if (most > 0.1) problems.push(`a wheel went ${most.toFixed(1)} px past its arch`);
      // An arrow key plays too, a moment after the last press: B's the landing.
      await page.focus(B); await page.keyboard.press('ArrowUp'); await wait(250); if (!atRest(await pose())) problems.push('a key played before the run of presses ended');
      let moved = false; for (const t1 = Date.now(); Date.now() - t1 < 2500 && !moved;) { moved = !atRest(await pose()); await wait(30); }
      if (!moved) problems.push('ArrowUp on B played nothing'); await undo();
      for (const clip of ['bump', 'drop']) { await page.click(`[data-pill-play="${clip}"]`); await wait(700); if (atRest(await pose())) problems.push(`▶ on ${clip} played nothing`); }
      // It stands lower at the front alone when the front is lowered.
      if (viewport.width > 768) {
        const q = 'input.num[aria-label="Ride Height F"]'; await page.evaluate(() => document.querySelector('#zone-chassis .stog:not(.stog-open)')?.click()); await wait(300);
        if (await page.$(q)) { const v = parseFloat(await page.inputValue(q)); await page.fill(q, String(+(v * 0.7).toFixed(2))); await page.press(q, 'Enter'); await wait(400);
          const e = await deep(); if (!(e[0] > d0[0] + 1 && Math.abs(e[1] - d0[1]) < 0.1)) problems.push(`a lower front stands at ${e}, was ${d0}`); await undo(); }
        else problems.push('no front ride height box');
      }
      // The next drag stops a clip.
      await show(); const r = await rect(R); await page.mouse.move(r.x, r.y); await page.mouse.down(); await wait(100);
      if (!atRest(await pose())) problems.push('a drag left the clip running'); await page.mouse.up(); await wait(200);
      // ROCK is DYNAMICS BUMP's rock-back.
      if (viewport.width > 768) {
        const rock = await page.evaluate(() => document.querySelector('[data-pill-layer="rock"] b').textContent);
        const dyn = await page.evaluate(async () => { const nap = ms => new Promise(r => setTimeout(r, ms)), btn = (t, el = document) => [...el.querySelectorAll('button')].find(b => t.test(b.textContent.trim()));
          if (!document.querySelector('#zone-visuals')) { btn(/^VISUALS$/)?.click(); await nap(400); }
          const vis = document.querySelector('#zone-visuals'); if (!vis) return 'no VISUALS';
          if (!btn(/^BUMP$/, vis)) { btn(/HOW DOES IT RIDE AND SETTLE/, vis)?.click(); await nap(400); }
          btn(/^BUMP$/, vis)?.click(); await nap(400); return document.querySelector('[data-rock-back]')?.textContent ?? 'no rock-back'; });
        if (!dyn.startsWith(`ROCK-BACK ${rock}`)) problems.push(`ROCK reads ${rock}, DYNAMICS "${dyn}"`);
      }
      // The switches, and folding the section mid-clip.
      await page.click('[data-pill-layer="rock"]'); await wait(200);
      if (await has('[data-pill-rock]')) problems.push('the switch left its layer on');
      await page.click('[data-pill-layer="rock"]'); await wait(200);
      if (!(await has('[data-pill-rock]'))) problems.push('the switch did not bring its layer back');
      await fits('with the car'); await clean('with the car');
      await page.click('[data-pill-play="bump"]'); await wait(150);
      await page.evaluate(() => document.querySelector('#zone-damping .stog').click()); await wait(400);
      return problems;
    }
    if (how === 'moved') {
      const note = () => page.evaluate(() => document.querySelector('[data-pill-moved]')?.innerText.replace(/\s+/g, ' ') ?? null);
      const f1 = v => v.toFixed(1);
      if (await note()) problems.push(`a fresh page says "${await note()}"`);
      const weight = async by => { const q = 'input.num[aria-label="Weight"]'; await page.evaluate(() => document.querySelector('#zone-chassis .stog:not(.stog-open)')?.click()); await wait(300);
        const v = parseFloat(await page.inputValue(q)); await page.fill(q, String(v + by)); await page.press(q, 'Enter'); await wait(400); };
      const a = await printed(); await weight(600); const b = await printed();
      if (a.rebF === b.rebF) problems.push('600 more weight moved no damper: the case tests nothing');
      const want = `Rebound ${f1(a.rebF)} / ${f1(a.rebR)} → ${f1(b.rebF)} / ${f1(b.rebR)}`;
      if (!(await note())?.includes(want)) problems.push(`after a weight edit: "${await note()}", expected ${want}`);
      // Folding DAMPERS keeps it; an undo, or moving a dot, clears it.
      await page.evaluate(() => document.querySelector('#zone-damping .stog').click()); await wait(200); await openDampers(); await wait(200);
      if (!(await note())?.includes(want)) problems.push('folding DAMPERS lost the note');
      await undo(); if (await note()) problems.push(`after ↩: "${await note()}"`);
      await weight(600); await drag(R, 0, -20); if (await note()) problems.push(`after moving R: "${await note()}"`);
      await page.selectOption('[data-pill-keep="reb"]', 'man'); await page.selectOption('[data-pill-keep="bump"]', 'man'); await wait(300); await weight(-600);
      if (await note()) problems.push(`on CLICKS: "${await note()}"`);
      // On LANDING the app rewrites bump's stored ζ itself after a car change: that is no damper setting being changed.
      await page.selectOption('[data-pill-keep="reb"]', 'zeta'); await page.selectOption('[data-pill-keep="bump"]', 'landing'); await wait(400);
      const q = 'input.num[aria-label="Ride Height F"]', l0 = await printed(), v = parseFloat(await page.inputValue(q));
      await page.fill(q, String(+(v * 1.4).toFixed(2))); await page.press(q, 'Enter'); await wait(700); const l1 = await printed();
      if (l0.bumpF === l1.bumpF) problems.push('a taller front moved no bump on LANDING: the case tests nothing');
      const bump = `Bump ${f1(l0.bumpF)} / ${f1(l0.bumpR)} → ${f1(l1.bumpF)} / ${f1(l1.bumpR)}`;
      if (!(await note())?.includes(bump)) problems.push(`on LANDING after a ride height edit: "${await note()}", expected ${bump}`);
      await drag(B, 0, -20); if (await note()) problems.push(`on LANDING after moving B: "${await note()}"`);
      return problems;
    }
    const tagB = () => page.evaluate(() => document.querySelector('[data-pill-tag-b]')?.textContent ?? null);
    if (how === 'landing') {
      const pct = async () => (await feOf()).landingPct, out0 = await printed();
      if (await has('[data-pill-land], [data-pill-drop], [data-pill-grip]')) problems.push('the landing line is still there');
      const t0 = await tagB(), caught = +(t0 ?? '').match(/^catches (\d+)%$/)?.[1];
      if (!(caught > 0)) return [...problems, `B's tag reads "${t0}"`];
      const bars = await page.evaluate(() => document.querySelector('[data-pill-card="landing"]').innerText.replace(/\s+/g, ' '));
      const ends = [...bars.matchAll(/catches (\d+)%/g)].map(m => +m[1]);
      if (ends.length !== 2 || Math.min(...ends) !== caught || !/Test landing 100%/.test(bars) || !/typical/.test(bars)) problems.push(`B reads ${caught}%, the card "${bars}"`);
      if (!/bottoms? out|catch it/.test(bars)) problems.push(`no verdict on the card: "${bars}"`);
      if (!(await page.getAttribute(B, 'aria-valuetext')).endsWith(`, ${t0}`)) problems.push('B does not speak its figure');
      // Off B itself, off R, and on the pill.
      const tagFits = async when => { const g = await rect('[data-pill-tag-b]'), b = await rect(B), r = await rect(R), s = await rect('[data-damp-pill]');
        if (g.l < s.l - 1 || g.r > s.r + 1) problems.push(`${when}: B's tag leaves the section`);
        for (const [n, d] of [['B', b], ['R', r]]) if (d.x + 13 > g.l && d.x - 13 < g.r && d.y + 13 > g.t && d.y - 13 < g.b) problems.push(`${when}: the tag covers ${n}`); };
      await tagFits('at first');
      await drag(R, 0, -80); await drag(R, 60, 0); await tagFits('R to the right'); await undo(); await undo();
      // Under LANDING it is the drop, opening on what the RIDE REF. end (the front here) caught, and dragging B drags it.
      await page.selectOption('[data-pill-keep="bump"]', 'landing'); await wait(400);
      // (Within a step's rounding: the switch reads the bump asked for, the figure the clicks printed.)
      if (!(Math.abs(+(await tagB()).match(/^drop (\d+)%$/)?.[1] - ends[0]) <= ends[0] * 0.04)) problems.push(`picking LANDING turned "${t0}" into "${await tagB()}"`);
      if (!same(await printed(), out0)) problems.push('picking LANDING moved a damper');
      if (!/Your \d+% drop: caught/.test(await page.evaluate(() => document.querySelector('[data-pill-asked]')?.innerText ?? ''))) problems.push('the card does not judge the drop');
      const p0 = await pct(), o0 = await printed(); await drag(B, 0, -30); const o1 = await printed();
      if (!((await pct()) > p0) || !(o1.bumpF > o0.bumpF) || o1.rebF !== o0.rebF) problems.push(`B up under LANDING: ${p0} → ${await pct()}%, ${JSON.stringify(o0)} → ${JSON.stringify(o1)}`);
      if ((await tagB()) !== `drop ${Math.round(await pct())}%`) problems.push(`the tag reads "${await tagB()}" at ${await pct()}%`);
      await tagFits('after the drag'); await match('after the drag'); await clean('after the drag'); await fits('after the drag');
      return problems;
    }
    if (how === 'chart') {
      await openLanding();
      const state = () => page.evaluate(() => ({ car: document.querySelector('[data-pill-body]').getAttribute('transform'), wheel: document.querySelector('[data-landing-moves="F"] rect').getAttribute('y') }));
      const ghosts = () => page.evaluate(() => document.querySelectorAll('[data-landing-ghost]').length), rest = await state();
      const over = async ms => { for (const t0 = Date.now(); Date.now() - t0 < ms;) { if (same(await state(), rest)) return true; await wait(50); } return false; };
      // One figure everywhere, and the burst on a soft car.
      const n = +(await tagB()).match(/\d+/)[0], head = await page.evaluate(() => [...document.querySelectorAll('[data-vis-answer]')].map(e => e.textContent).find(t => /CATCHES/.test(t)));
      const reads = await page.evaluate(() => ['F', 'R'].map(k => +document.querySelector(`[data-landing-readout="${k}"]`).innerText.match(/catches (\d+)%/)[1]));
      const card = await page.evaluate(() => [...document.querySelector('[data-pill-card="landing"]').innerText.matchAll(/catches (\d+)%/g)].map(m => +m[1]));
      if (Math.min(...reads) !== n || !head?.endsWith(`CATCHES ${n}%`) || !same(reads, card)) problems.push(`B reads ${n}%, the header "${head}", the chart ${reads}, the card ${card}`);
      if (!(await has('[data-landing-stop="F"]'))) problems.push('a soft car bottoms out with no mark on the chart');
      // Either ▶ moves both.
      for (const q of ['[data-landing-play]', '[data-pill-play="drop"]']) {
        await page.click(q); let car = false, wheel = false;
        for (const t0 = Date.now(); Date.now() - t0 < 2500 && !(car && wheel);) { const s = await state(); car ||= s.car !== rest.car; wheel ||= s.wheel !== rest.wheel; await wait(30); }
        if (!car || !wheel) problems.push(`${q} moved ${car ? '' : 'no car '}${wheel ? '' : 'no wheel'}`);
        if (!(await over(9000))) problems.push(`${q} left ${JSON.stringify(await state())}, at rest ${JSON.stringify(rest)}`);
      }
      // The line before a change to bump, until the clip after it ends.
      const line = () => page.getAttribute('[data-landing-line="F"]', 'points'), l0 = await line();
      const during = await drag(B, 0, -50, ghosts);
      if (during !== 2 || (await ghosts()) !== 2) problems.push(`dragging B: ${during} dotted lines, then ${await ghosts()}`);
      if ((await line()) === l0) problems.push('dragging B left the chart where it was');
      for (const t0 = Date.now(); Date.now() - t0 < 9000 && await ghosts();) await wait(100);
      if (await ghosts()) problems.push('the dotted line outlasts its clip');
      // A run of keys leaves one, and a change to the car takes it away, mid-clip.
      await page.focus(B); for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown'); await wait(200);
      if ((await ghosts()) !== 2) problems.push(`three keys on B leave ${await ghosts()} dotted lines`);
      await undo(); if (await ghosts()) problems.push('an undo leaves the dotted line');
      // The pill switched off in the middle of a drag.
      const flip = () => page.evaluate(() => document.querySelector('[data-pill-toggle]').click());
      await show(); const at = await rect(B); await page.mouse.move(at.x, at.y); await page.mouse.down(); await page.mouse.move(at.x, at.y - 20, { steps: 4 }); await wait(150);
      if (!(await ghosts())) problems.push('no dotted line in the middle of a drag');
      await flip(); await wait(300); await page.mouse.up(); if (await ghosts()) problems.push('switching the pill off in the middle of a drag leaves the dotted line');
      await flip(); await wait(400);
      // With reduced motion the moment ▶ holds is still there when the chart is folded and opened again.
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.click('[data-landing-play]'); await wait(150); const stood = await state();
      const fold = () => page.evaluate(() => [...document.querySelectorAll('#zone-visuals .collapsible-hdr')].find(h => /WILL IT BOTTOM/.test(h.textContent)).click());
      await fold(); await wait(300); await fold(); await wait(300); const again = await state();
      if (!same(again, stood)) problems.push(`the chart reopened at ${JSON.stringify(again)}, held at ${JSON.stringify(stood)}`);
      await page.click('[data-landing-play]'); await wait(150); if (same(await state(), stood)) problems.push('▶ again does not put the car and the chart back');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      // Tapping slower than the clip's half-second wait, but still one run: the line it started from stays through the last clip.
      await wait(1200); const start = await line();
      await page.focus(B); await page.keyboard.press('ArrowUp'); await wait(750); await page.keyboard.press('ArrowUp'); await wait(250);
      const kept = await page.evaluate(() => [...document.querySelectorAll('[data-landing-ghost]')].map(e => e.getAttribute('points') ?? e.querySelector('polyline')?.getAttribute('points')));
      if (kept.length !== 2 || kept[0] !== start) problems.push(`two slow taps on B leave ${kept.length} dotted lines${kept.length ? ', not the one they started from' : ''}`);
      // Springs are a change to the car.
      await page.evaluate(() => document.querySelector('#zone-feel .stog:not(.stog-open)')?.click()); await wait(200);
      await drag(B, 0, -30); await wait(200); if (!(await ghosts())) problems.push('no dotted line before the springs change');
      const hz = 'input.num[aria-label="Ride Stiffness"]'; await page.fill(hz, '2.5'); await page.press(hz, 'Enter'); await wait(300);
      if (await ghosts()) problems.push('a springs change leaves the dotted line');
      await drag(B, 0, -30); await wait(300);
      const q = 'input.num[aria-label="Ride Height F"]'; await page.evaluate(() => document.querySelector('#zone-chassis .stog:not(.stog-open)')?.click()); await wait(200);
      if (!(await ghosts())) problems.push('no dotted line to clear: the case tests nothing');
      await page.fill(q, ''); await page.press(q, 'Enter'); await wait(500);
      if (await has('[data-landing-chart]')) problems.push('the chart outlives its ride heights');
      if (/Test landing.*catches/s.test(await page.evaluate(() => document.querySelector('[data-pill-card="landing"]').innerText))) problems.push('the card outlives its ride heights');
      await clean('with a height cleared');
      return problems;
    }
    if (how === 'stops' || how === 'nostops') {
      const tags = () => page.evaluate(() => [...document.querySelectorAll('[data-pill-stops]')].filter(e => e.style.display !== 'none').map(e => e.dataset.pillStops).join(''));
      const shown = new Set(); await page.click('[data-pill-play="drop"]');
      for (const t0 = Date.now(); Date.now() - t0 < 2500;) { shown.add(await tags()); await wait(30); }
      if (shown.has('FR') !== (how === 'stops') || (how === 'nostops' && [...shown].some(Boolean))) problems.push(`the tags shown: ${JSON.stringify([...shown])}`);
      if (how === 'stops') {
        await page.click('[data-pill-play="drop"]'); await wait(1200);
        const q = 'input.num[aria-label="Ride Height F"]'; await page.evaluate(() => document.querySelector('#zone-chassis .stog:not(.stog-open)')?.click()); await page.evaluate(q => document.querySelector(q)?.scrollIntoView(), q);
        await page.click('[data-pill-play="drop"]'); await page.fill(q, ''); await page.press(q, 'Enter'); await wait(500);
        const body = () => page.evaluate(() => document.querySelector('[data-pill-body]').getAttribute('transform')), a = await body(); await wait(300);
        if ((await body()) !== a || /NaN/.test(a) || await tags()) problems.push(`clearing Ride Height F mid-clip leaves the car at ${a}, tags "${await tags()}"`);
        if (!/Enter ride heights/.test(await page.evaluate(() => document.querySelector('[data-pill-card="landing"]').innerText))) problems.push('the card does not ask for the heights back');
      }
      return problems;
    }
    if (how === 'ratiostop') {
      const a = await printed(); await page.selectOption('[data-pill-keep="bump"]', 'ratio'); await wait(400); const b = await printed(), st = await status(), said = st.report;
      const f1 = v => v.toFixed(1), want = `RATIO stops at rebound: bump ${f1(a.bumpF)} / ${f1(a.bumpR)} → ${f1(b.bumpF)} / ${f1(b.bumpR)}`;
      if (!said?.startsWith(want)) problems.push(`leaving a 220% drop for RATIO says "${st.text}", expected "${want}"`);
      return problems;
    }
    if (how === 'stiff') {
      if (!(+(await tagB())?.match(/\d+/)?.[0] > 600)) problems.push(`the car is not stiff enough to test anything: ${await tagB()}`);
      const g = await rect('[data-pill-tag-b]'), s = await rect('[data-damp-pill]');
      if (g.l < s.l - 1 || g.r > s.r + 1) problems.push(`B's tag leaves the section: ${JSON.stringify([g, s])}`);
      // Off the figures and headings beside the pad, and off both dots.
      const p = await rect('[data-pill-pad]'); if (g.l < p.l - 6 || g.r > p.r + 6) problems.push(`B's tag "${await tagB()}" runs past the pad: ${JSON.stringify([g, p])}`);
      for (const q of [B, R]) { const d = await rect(q); if (d.x + 13 > g.l && d.x - 13 < g.r && d.y + 13 > g.t && d.y - 13 < g.b) problems.push(`B's tag covers ${q}`); }
      const over = await page.evaluate(() => [...document.querySelectorAll('[data-pill-card="landing"] *')].filter(e => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map(e => e.outerHTML.slice(0, 90)));
      if (over.length) problems.push(`the card overflows: ${over[0]}`);
      await fits('with a very stiff car'); await clean('with a very stiff car');
      return problems;
    }
    if (how === 'marks') {
      // Every line but ζ has a dark edge, all of them under every line, and the held line is on top: with equal ride
      // frequencies TIME lies on ζ, and its edge must not cover it.
      const order = () => page.evaluate(() => [...document.querySelectorAll('[data-pill-edge], [data-pill-path]')].map(e => [e.dataset.pillEdge ? 'edge' : 'line', e.dataset.pillEdge ?? e.dataset.pillPath, e.getAttribute('d')]));
      const drawn = await order(), of = k => drawn.filter(e => e[0] === k), held = (await feOf()).dampBalMode ?? 'standard';
      if (of('edge').map(e => e[1]).sort().join() !== of('line').map(e => e[1]).filter(m => m !== 'standard').sort().join()) problems.push(`edges for ${of('edge').map(e => e[1])}`);
      if (of('edge').some(e => of('line').find(l => l[1] === e[1])?.[2] !== e[2])) problems.push('an edge is off its line');
      if (drawn.findIndex(e => e[0] === 'line') < of('edge').length) problems.push(`an edge is drawn over a line: ${drawn.map(e => e[0] + ' ' + e[1])}`);
      if (drawn.at(-1)[1] !== held) problems.push(`${held} is held, and ${drawn.at(-1)[1]} is drawn on top`);
      // The key, beside TYPICAL.
      const i = await has('[data-pill-around] .hint-i'); if (i) await page.click('[data-pill-around] .hint-i'); await wait(300);
      const tip = await page.evaluate(() => document.querySelector('[role="tooltip"]')?.innerText ?? '');
      if (!i || !/The curve marks 10%/.test(tip) || !/^Dashed boxes/.test(tip.trim())) problems.push(`the key reads "${tip}"`);
      return problems;
    }
    if (how === 'lock') {
      const LOCK = '[data-pill-lock]', on = m => `[data-pill-strip] [data-pill-line="${m}"]`;
      await page.click(on('sync')); await wait(400); await drag(R, -10 * px, 0); const fe0 = await feOf();
      if (fe0.dampBalMode !== 'sync' || !(fe0.dampingBias > 3)) problems.push(`no offset to start from: ${JSON.stringify(fe0)}`);
      const isOn = () => page.evaluate(q => document.querySelector(q)?.getAttribute('aria-pressed') === 'true', LOCK);
      const held = async (when, mode = 'sync', bias = fe0.dampingBias) => { const f = await feOf(); if (f.dampBalMode !== mode || f.dampingBias !== bias) problems.push(`${when}: ${f.dampBalMode}, bias ${f.dampingBias}`); if (!(await isOn())) problems.push(`${when}: the lock is off`); return f; };
      const box = await page.evaluate(q => { const b = document.querySelector(q); return b && [b.offsetWidth, b.offsetHeight]; }, LOCK);
      if (!box || box.some(v => v < 43.5)) return [...problems, `the lock button is ${box}`];
      if (await isOn()) problems.push('locked on a fresh page');
      // On and off change nothing in the tune: the dot stays off its line where it was.
      await page.click(LOCK); await wait(400); await held('locking');
      await fits('with the lock');
      await page.click(LOCK); await wait(400); if (!same(await feOf(), fe0) || await isOn()) problems.push(`unlocking left ${JSON.stringify(await feOf())}, lock ${await isOn()}`);
      await page.click(LOCK); await wait(400); const f0 = await held('locking again');
      if (!same(f0, fe0)) problems.push(`locking changed the tune: ${JSON.stringify(f0)}`);
      // Sideways does nothing; up and across moves up only; nor do ◂ ▸.
      await drag(R, 15 * px, 0); if (!same(await feOf(), f0)) problems.push('a sideways drag moved a locked dot');
      await drag(R, 15 * px, -40); const f1 = await held('a drag up and across'); if (!(f1.reboundZeta > f0.reboundZeta)) problems.push('a locked dot does not move up');
      await page.focus(R); await page.keyboard.press('ArrowRight'); await wait(200); if (!same(await feOf(), f1)) problems.push('▸ moved a locked dot');
      await page.keyboard.press('ArrowUp'); await wait(200); await held('▴');
      // A typed figure moves both ends.
      const p0 = await printed(); await page.fill('[data-pill-read="rebR"] input', String(+(p0.rebR + 1).toFixed(1))); await page.keyboard.press('Enter'); await wait(400);
      const p1 = await printed(); await held('a typed figure'); if (Math.abs(p1.rebR - p0.rebR - 1) > 0.051 || !(p1.rebF > p0.rebF)) problems.push(`typed rear: ${JSON.stringify(p0)} -> ${JSON.stringify(p1)}`);
      // Another line keeps the lock and the offset, and the same one again takes the offset off. A reload keeps the lock too.
      await page.click(on('neutral')); await wait(400); await held('FORCE', 'neutral');
      await page.selectOption('[data-pill-bal="reb"]', 'hybrid'); await wait(400); await held('HYBRID from the dropdown', 'hybrid');
      await page.click(on('hybrid')); await wait(400); await held('HYBRID again', 'hybrid', 0);
      // (The harness stores its own tune again on a reload: ζ, no bias.)
      await page.reload(); await page.waitForSelector('#zone-output', { state: 'attached', timeout: 15000 }); await wait(700); if (viewport === NARROW) await page.getByRole('button', { name: 'INPUTS', exact: true }).click();
      await openDampers(); await wait(400); await held('a reload', 'standard', 0);
      // Every line at once, with the lock, still fits its button.
      await page.selectOption('[data-pill-bal="bump"]', 'hybrid'); await page.selectOption('[data-pill-bal="reb"]', 'least'); await wait(400);
      const tight = await page.evaluate(() => [...document.querySelectorAll('[data-pill-strip] button')].filter(b => b.scrollWidth > b.clientWidth).map(b => b.textContent));
      if (tight.length) problems.push(`the strip cuts ${tight}`);
      await fits('with every line'); await undo(); await undo(); await held('two ↩ after ROCK', 'standard', 0);
      // B is its own: greyed on SAME, free once it has a line. R stays locked.
      await page.focus(B); await wait(200); if (!(await page.isDisabled(LOCK))) problems.push('B on SAME can be locked');
      await page.click(on('standard')); await wait(400); if (await page.isDisabled(LOCK) || await isOn()) problems.push('B on ζ: the lock is greyed or on');
      await page.focus(R); await wait(200); await held('back on R', 'standard', 0);
      // LOAD brings a bias: it stays, and is what the lock then holds. CLICKS lets go.
      await page.click('[data-pill-load]'); await wait(500); const l = await feOf();
      if (!l.dampingBias) problems.push('LOAD brings no bias: the case tests nothing');
      await page.focus(R); await wait(200); await held('LOAD', l.dampBalMode, l.dampingBias); await drag(R, 15 * px, -20); await held('a drag after LOAD', l.dampBalMode, l.dampingBias);
      await page.selectOption('[data-pill-keep="reb"]', 'man'); await wait(400); if (!(await page.isDisabled(LOCK)) || await isOn()) problems.push('CLICKS can be locked');
      return problems;
    }
    if (how === 'strip') {
      const STRIP = '[data-pill-strip]', on = m => `${STRIP} [data-pill-line="${m}"]`, fe0 = await feOf(), out0 = await printed(), words = (await status()).text;
      const strip = () => page.evaluate(q => { const e = document.querySelector(q), pad = document.querySelector('[data-pill-pad]'); return e && { label: e.getAttribute('aria-label'), top: e.getBoundingClientRect().top - pad.getBoundingClientRect().bottom,
        text: e.innerText.replace(/\s+/g, ' ').trim(), h: [...e.querySelectorAll('button')].map(b => b.offsetHeight), pressed: [...e.querySelectorAll('[aria-pressed="true"]')].map(b => b.dataset.pillLine).join(), onPad: pad.querySelectorAll('.pill-line, [data-pill-line]').length }; }, STRIP);
      let s = await strip();
      if (!s) return [...problems, 'no balance strip'];
      if (s.label !== 'R balance' || !/^R ζ TIME FORCE HYBRID ROCK$/.test(s.text) || s.pressed !== 'standard') problems.push(`the strip starts as ${JSON.stringify(s)}`);
      if (s.top < 0 || s.onPad || s.h.length !== 6 || s.h.some(h => h < 43.5)) problems.push(`the strip's buttons: ${JSON.stringify(s)}`);
      // The names on the pill are only names.
      await show(); const tag = await rect('[data-pill-tag="sync"]');
      if (!tag) problems.push('no TIME on the pill'); else { await page.mouse.click(tag.x, tag.y); await wait(300); if (!same(await feOf(), fe0)) problems.push('a press on TIME\'s name wrote something'); }
      // TIME, and one undo.
      await page.click(on('sync')); await wait(400); let f = await feOf(), st = await status(); s = await strip();
      if (f.dampBalMode !== 'sync' || s.pressed !== 'sync') problems.push(`TIME: ${JSON.stringify(f)}, pressed ${s.pressed}`);
      if (!/^TIME: rear rebound 6\.\d → 5\.\d · rear bump .* · ROCK 0\.\d → 5\.\d%$/.test(st.report ?? '')) problems.push(`TIME reports "${st.report}"`);
      if (st.h > 50 || st.cut) problems.push(`the report is ${st.h} px tall${st.cut ? ' and cut off' : ''}`);
      await undo(); st = await status();
      if (!same(await feOf(), fe0) || st.report) problems.push(`one ↩ after TIME left ${JSON.stringify(await feOf())}, "${st.report}"`);
      // The line already held.
      await page.click(on('standard')); await wait(300);
      if ((await status()).report) problems.push(`holding the held line reports "${(await status()).report}"`);
      // B on SAME: nothing pressed; FORCE is bump's own.
      await page.focus(B); await wait(200); s = await strip();
      if (s.label !== 'B balance' || s.pressed || s.text !== 'B balance ζ TIME FORCE HYBRID') problems.push(`B's strip: ${JSON.stringify(s)}`);
      await page.click(on('neutral')); await wait(400); f = await feOf();
      if (f.bumpBalMode !== 'neutral' || f.dampBalMode !== fe0.dampBalMode) problems.push(`B on FORCE: ${JSON.stringify(f)}`);
      await undo();
      // A drag: after release, not before; gone when the next begins.
      const during = await drag(R, 0, -40, async () => (await status()).report); st = await status();
      if (during) problems.push(`a report during a drag: "${during}"`);
      if (!/^Rebound 5\.8 \/ 6\.4 → /.test(st.report ?? '')) problems.push(`a drag reports "${st.report}"`);
      const p = await rect(R); await page.mouse.move(p.x, p.y); await page.mouse.down(); await wait(150);
      if ((await status()).report) problems.push('the report stays into the next drag');
      await page.mouse.up(); await undo();
      // Quick arrow presses are one change, from before the first.
      await page.focus(R); for (let i = 0; i < 3; i++) { await page.keyboard.press('Shift+ArrowUp'); await wait(120); } await wait(200); st = await status();
      const now = await printed(); if (!(st.report ?? '').startsWith(`Rebound ${out0.rebF.toFixed(1)} / ${out0.rebR.toFixed(1)} → ${now.rebF.toFixed(1)} / ${now.rebR.toFixed(1)}`)) problems.push(`three presses report "${st.report}"`);
      // Any other write takes it away: LOAD here.
      await page.click('[data-pill-load]'); await wait(400);
      if ((await status()).report) problems.push(`LOAD left "${(await status()).report}"`);
      while (!same(await feOf(), fe0) && !(await page.isDisabled('.undo-btn[aria-label="Undo"]'))) await undo();
      // It goes by itself.
      await page.click(on('sync')); await wait(5000); if (!(await status()).report) problems.push('the report went before 5 s');
      await wait(1600); if ((await status()).report) problems.push('the report is still there after 6.6 s');
      await undo(); if ((await status()).text !== words) problems.push(`the plain words became "${(await status()).text}"`);
      // ROCK is always there for R, held or not; one press takes it, on CLICKS too.
      await page.focus(R); await wait(200); await page.click(on('least')); await wait(400); f = await feOf(); s = await strip();
      if (f.dampBalMode !== 'least' || f.dampingBias !== 0 || s.pressed !== 'least' || s.h.length !== 6) problems.push(`ROCK: ${JSON.stringify(f)}, ${JSON.stringify(s)}`);
      await page.click(on('sync')); await wait(400); s = await strip(); if (!/HYBRID ROCK/.test(s.text)) problems.push(`HYBRID or ROCK left the strip after TIME: "${s.text}"`);
      await undo(); await undo();
      await page.selectOption('[data-pill-keep="reb"]', 'man'); await wait(400); await page.click(on('sync')); await wait(400); const m0 = await printed(); await page.click(on('least')); await wait(400); const m1 = await printed();
      if (m1.rebF === m0.rebF && m1.rebR === m0.rebR) problems.push('ROCK on CLICKS moved nothing');
      await undo(); await undo(); await undo(); if (!same(await feOf(), fe0)) problems.push(`↩ after ROCK on CLICKS left ${JSON.stringify(await feOf())}`);
      // HYBRID from the dropdown presses its button; everything still fits.
      await page.selectOption('[data-pill-bal="reb"]', 'hybrid'); await wait(500); s = await strip();
      if (s.pressed !== 'hybrid' || s.h.length !== 6) problems.push(`HYBRID's strip: ${JSON.stringify(s)}`);
      if (!/^HYBRID: /.test((await status()).report ?? '')) problems.push(`the Balance dropdown reports "${(await status()).report}"`);
      await fits('with HYBRID'); return problems;
    }
    const names = await page.evaluate(() => [...document.querySelectorAll('[data-pill-line]')].map(e => e.dataset.pillLine).sort().join());
    if (names !== 'hybrid,least,neutral,standard,sync') problems.push(`lines: ${names}`);
    const fe0 = await feOf(), out0 = await printed();
    // Rock: shaded, with its contour, by rebound position and what bump does: moving R leaves it, a new bump doesn't.
    const rockImg = () => page.evaluate(() => document.querySelector('[data-pill-rock]')?.getAttribute('href') ?? null), rock0 = await rockImg();
    if (!rock0 || !(await page.evaluate(() => document.querySelector('[data-pill-limit]')?.getAttribute('d')))) problems.push('no rock shading');
    // Up.
    await drag(R, 0, -40);
    if ((await rockImg()) !== rock0) problems.push('moving R changed the rock shading');
    let f = await feOf(), o = await printed();
    if (!(o.rebF > out0.rebF && o.rebR > out0.rebR)) problems.push(`R up 40 px: rebound ${o.rebF}/${o.rebR}, was ${out0.rebF}/${out0.rebR}`);
    if (f.dampingBias !== fe0.dampingBias || f.dampBalMode !== fe0.dampBalMode) problems.push(`R up changed the balance: ${JSON.stringify(f)}`);
    await match('after R up'); await undo();
    if (!same(await feOf(), fe0)) problems.push(`one ↩ after R up left ${JSON.stringify(await feOf())}`);
    // Sideways: the lines hold still until release.
    const l0 = await lines();
    const l1 = await drag(R, -20 * px, 0, lines);
    if (!same(l0, l1)) problems.push('the lines moved during a drag');
    if (!((await feOf()).dampingBias > 15)) problems.push(`R 20 left gave bias ${(await feOf()).dampingBias}`);
    await undo();
    // Onto TIME.
    const at = await page.evaluate(() => { const p = document.querySelector('[data-pill-path="sync"]'), s = p.ownerSVGElement.getBoundingClientRect(), v = p.ownerSVGElement.viewBox.baseVal;
      const len = p.getTotalLength(), r = document.querySelector('[data-pill-dot="reb"]').getBoundingClientRect(), y = (r.y + r.height / 2 - s.y) / s.height * v.height;
      let best = null; for (let i = 0; i <= 400; i++) { const q = p.getPointAtLength(len * i / 400); if (!best || Math.abs(q.y - y) < Math.abs(best.y - y)) best = q; }
      return s.x + best.x / v.width * s.width; });
    await show(); const r0 = await rect(R);
    if (Math.abs(at - r0.x) < 4) problems.push('TIME is under the dot on this car: the case tests nothing');
    await drag(R, at - r0.x + 1.5, 0);
    f = await feOf();
    if (f.dampBalMode !== 'sync' || f.dampingBias !== 0) problems.push(`dropped on TIME: ${JSON.stringify(f)}`);
    await undo();
    if (!same(await feOf(), fe0)) problems.push(`one ↩ after TIME left ${JSON.stringify(await feOf())}`);
    // FORCE by its label.
    const z0 = await zones();
    await show(); await page.click('[data-pill-line="neutral"]'); await wait(500);
    f = await feOf(); o = await printed();
    if (f.dampBalMode !== 'neutral' || f.dampingBias !== 0) problems.push(`FORCE: ${JSON.stringify(f)}`);
    if (!(Math.abs(o.rebF - o.rebR) <= 0.1001)) problems.push(`FORCE prints ${o.rebF} / ${o.rebR}`);
    const c = await rect(R), p = await rect(PAD);
    if (Math.abs(c.x - p.x) > 1) problems.push(`R is ${c.x - p.x} px off the middle on FORCE`);
    if ((await zones()) !== z0 || !z0) problems.push(`TYPICAL moved from ${z0} to ${await zones()}`);
    await undo();
    // Keys.
    await page.focus(R); await page.keyboard.press('ArrowRight'); await wait(300);
    f = await feOf();
    if (Math.abs(f.dampingBias - ((fe0.dampingBias ?? 0) - 1)) > 1e-6) problems.push(`ArrowRight: stored bias ${f.dampingBias}, was ${fe0.dampingBias}`);
    if (!/rear 1 firmer/.test(await page.getAttribute(R, 'aria-valuetext'))) problems.push(`R says "${await page.getAttribute(R, 'aria-valuetext')}"`);
    await undo();
    // A typed box, then Escape, then a box left alone.
    const box = '[data-pill-read="rebF"] input';
    await page.fill(box, '7'); await page.press(box, 'Enter'); await wait(400);
    o = await printed();
    if (o.rebF !== 7 || o.rebR !== out0.rebR) problems.push(`7 typed at the front prints ${o.rebF} / ${o.rebR}, rear was ${out0.rebR}`);
    await undo();
    await page.fill(box, '9'); await page.press(box, 'Escape'); await wait(300);
    await page.focus(box); await page.evaluate(() => document.activeElement.blur()); await wait(200);
    if (!same(await feOf(), fe0)) problems.push('Escape, or a box left alone, wrote something');
    // Bump on SAME moves both ends, up and down only.
    await page.fill('[data-pill-read="bumpR"] input', '4'); await page.press('[data-pill-read="bumpR"] input', 'Enter'); await wait(400);
    o = await printed(); f = await feOf();
    if (o.bumpR !== 4 || !(o.bumpF > out0.bumpF) || f.dampingBias !== fe0.dampingBias) problems.push(`4 typed at rear bump prints ${o.bumpF} / ${o.bumpR}`);
    if ((await rockImg()) === rock0) problems.push('a new bump left the rock shading as it was');
    await match('after typing'); await clean('at the end'); await fits('at the end');
  }
  return problems;
}
// Fills the browser's storage to its last character, under the key 'fill'.
const fillStorage = page => page.evaluate(() => {
  let s = '';
  for (let n = 1 << 23; n >= 1; n >>= 1) { try { localStorage.setItem('fill', s + 'x'.repeat(n)); s += 'x'.repeat(n); } catch (e) { /* no room for n more */ } }
});

// SAVE, TO GARAGE (a code's and DECODE's) and RESTORE on a full storage: the line shows, and the garage, the
// typed name and the open dialog stay as they were. With room again, SAVE works.
async function fullProblems(page) {
  const problems = [];
  const wait = ms => page.waitForTimeout(ms);
  const click = (re, root = 'body') => page.evaluate(([r, q]) => {
    const b = [...document.querySelectorAll(`${q} button`)].find(b => new RegExp(r).test(b.textContent.trim()) && b.offsetParent && !b.disabled);
    b?.click();
    return !!b;
  }, [re, root]);
  const stored = () => page.evaluate(() => localStorage.getItem('suspos_garage_v3'));
  const line = () => page.evaluate(() => [...document.querySelectorAll('[data-not-saved]')].map(e => e.innerText).join('|'));
  const WANT = 'Not saved: browser storage is full. Back up and delete some entries, then try again.';
  const shown = () => page.evaluate(() => document.querySelector('#zone-garage').innerText.match(/GARAGE\s+(\d+)/)?.[1]);
  await fillStorage(page);
  const before = await stored();
  const check = async (what, extra) => {
    await wait(150);
    if ((await line()) !== WANT) problems.push(`${what}: the line reads "${await line()}"`);
    else if (!(await page.evaluate(() => { const r = document.querySelector('[data-not-saved]').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }))) problems.push(`${what}: the line is off screen`);
    if ((await stored()) !== before || (await shown()) !== '2') problems.push(`${what}: the garage changed`);
    if (extra) problems.push(...(await extra()).map(p => `${what}: ${p}`));
  };
  await page.evaluate(() => document.querySelector('[title="Open your garage"]').click());
  await wait(300);
  const name = () => page.inputValue('[data-spot="garage.save"] input');
  for (const b of ['SAVE BUILD', 'SAVE CAR']) {
    await page.fill('[data-spot="garage.save"] input', 'Kept name');
    if (!(await click(`^${b}$`))) problems.push(`no ${b}`);
    await check(b, async () => (await name()) === 'Kept name' ? [] : ['the typed name went']);
  }
  await click('^SHARE$');
  await wait(200);
  await click('^LOAD CODE$');
  await wait(150);
  await page.fill('textarea', OWNER);
  await click('^READ CODE$');
  await wait(400);
  if (await line()) problems.push('the line stayed after moving to LOAD CODE');
  if (!(await click('^TO GARAGE$'))) problems.push('no TO GARAGE');
  await check('TO GARAGE', async () => (await page.$('button >> text=/^TO GARAGE$/')) ? [] : ['the staged code went']);
  await click('^RESTORE$');
  await wait(150);
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), click('^CHOOSE FILE$')]);
  await chooser.setFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ version: 3,
    records: [{ id: 5, kind: 'build', name: 'From file', carId: null, fe: {}, dr: {}, notes: 'n'.repeat(500), tags: [], createdAt: 5, updatedAt: 5 }] })) });
  await wait(300);
  const go = () => page.evaluate(() => { const b = [...document.querySelectorAll('button')].filter(b => /^(RESTORE|SURE\?)$/.test(b.textContent.trim())).pop(); b?.click(); });
  const kept = async () => (await page.$('text=This backup holds')) ? [] : ['the backup went'];
  await page.evaluate(() => document.querySelector('[data-merge]')?.click());
  await check('MERGE', kept);
  await click('^REPLACE$'); await wait(100);
  if (await line()) problems.push('the line stayed after picking REPLACE');
  await go(); await wait(100); await go();
  await check('REPLACE', kept);
  await click('^CANCEL$');
  await wait(150);
  await click('^⋯'); await wait(150);
  await click('^CHECK'); await wait(400);
  await click('^DECODE$'); await wait(200);
  await page.fill('input.num[aria-label="Spring Rate Front"]', '400');
  await page.press('input.num[aria-label="Spring Rate Front"]', 'Enter'); await wait(200);
  if (!(await click('^LOAD DECODED TUNE AS SHARE CODE$'))) problems.push('no LOAD DECODED TUNE');
  await wait(300);
  if (!(await click('^TO GARAGE$'))) problems.push('no TO GARAGE for a decoded tune');
  await check("DECODE's TO GARAGE", async () => (await page.$('[data-from-decode]')) ? [] : ['the staged tune went']);
  await page.evaluate(() => localStorage.removeItem('fill'));
  await click('^TO GARAGE$');
  await wait(150);
  if (await line()) problems.push('with room again the line stayed');
  if (!(await stored()).includes('"Decoded ')) problems.push('with room again nothing was saved');
  await page.keyboard.press('Escape');
  return problems;
}

// Two tabs on one garage: each used to write back its own copy of the list, so the last to save dropped
// what the other had. The second page shares the first's browser context, as a second tab does.
async function tabsProblems(a) {
  const problems = [];
  const b = await a.context().newPage();
  b.on('pageerror', e => problems.push(`second tab: ${e.message}`));
  await b.goto(PAGE);
  await b.waitForSelector('#zone-output', { state: 'attached', timeout: 15000 });
  const stored = () => a.evaluate(() => JSON.parse(localStorage.getItem('suspos_garage_v3')).map(r => r.name).sort().join(', '));
  const open = async page => { await page.evaluate(() => document.querySelector('[title="Open your garage"]').click()); await page.waitForTimeout(300); };
  const shows = (page, name) => page.evaluate(n => document.querySelector('#zone-garage').innerText.includes(n), name);
  const save = async (page, name) => {
    await page.fill('[data-spot="garage.save"] input', name);
    await page.evaluate(() => [...document.querySelectorAll('[data-spot="garage.save"] button')].find(x => x.textContent.trim() === 'SAVE BUILD').click());
    await page.waitForTimeout(200);
  };
  const want = async (what, names) => { const got = await stored(); if (got !== names) problems.push(`${what}: the garage holds ${got}, not ${names}`); };
  await open(a); await open(b);
  await save(a, 'From A'); await save(b, 'From B');
  await want('a save in each tab', 'From A, From B, Heavy, Heavy grip');
  if (!(await shows(a, 'From B'))) problems.push('the first tab does not show the second\'s save');
  // The second deletes its build; a change in the first must not bring it back.
  for (const title of ['Delete', 'Click again to delete']) {
    await b.evaluate(t => {
      const buttons = [...document.querySelectorAll(`#zone-garage button[title="${t}"]`)];
      // The smallest card around the button is its own entry's.
      buttons.find(x => { let e = x; while (e && !/From B|From A|Heavy/.test(e.innerText)) e = e.parentElement; return e?.innerText.includes('From B') && !/From A|Heavy/.test(e.innerText); })?.click();
    }, title);
    await b.waitForTimeout(100);
  }
  await want('the second tab deletes its build', 'From A, Heavy, Heavy grip');
  await save(a, 'Again A');
  await want('a save after the other tab deleted one', 'Again A, From A, Heavy, Heavy grip');
  if (await shows(a, 'From B')) problems.push('the first tab still shows a deleted build');
  // What another tab stored before its event arrives: a page hears nothing of its own writes, so this
  // one, made behind the app's back, is such a list. Then a save with no room, and a RESTORE.
  const quietly = name => a.evaluate(n => {
    const all = JSON.parse(localStorage.getItem('suspos_garage_v3')), id = Math.max(...all.map(r => r.id)) + 1;
    localStorage.setItem('suspos_garage_v3', JSON.stringify([{ ...all.find(r => r.kind === 'car'), id, name: n }, ...all]));
  }, name);
  await quietly('Quiet car');
  await fillStorage(a);
  await save(a, 'No room');
  if (!(await a.$('[data-not-saved]'))) problems.push('a save refused for space says nothing when the other tab had saved');
  if (!(await shows(a, 'Quiet car'))) problems.push('a refused save does not show what the other tab saved');
  await a.evaluate(() => localStorage.removeItem('fill'));
  await quietly('Second car');
  const click = re => a.evaluate(r => [...document.querySelectorAll('button')].filter(x => new RegExp(r).test(x.textContent.trim()) && x.offsetParent && !x.disabled).pop()?.click(), re);
  await click('^SHARE$'); await a.waitForTimeout(200);
  await click('^RESTORE$'); await a.waitForTimeout(150);
  const [chooser] = await Promise.all([a.waitForEvent('filechooser'), click('^CHOOSE FILE$')]);
  await chooser.setFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ version: 3,
    records: [{ id: 5, kind: 'build', name: 'From file', carId: null, fe: {}, dr: {}, notes: '', tags: [], createdAt: 5, updatedAt: 5 }] })) });
  await a.waitForTimeout(300);
  await click('^REPLACE$'); await a.waitForTimeout(100);
  await click('^(RESTORE|SURE\\?)$'); await a.waitForTimeout(100); await click('^(RESTORE|SURE\\?)$'); await a.waitForTimeout(300);
  const after = await stored();
  for (const n of ['From file', 'Quiet car', 'Second car']) if (!after.includes(n)) problems.push(`RESTORE dropped ${n}: the garage holds ${after}`);
  await a.reload(); await b.reload();
  for (const [page, which] of [[a, 'first'], [b, 'second']]) {
    await page.waitForSelector('#zone-output', { state: 'attached', timeout: 15000 });
    await open(page);
    if (!(await shows(page, 'Again A')) || await shows(page, 'From B')) problems.push(`after a reload the ${which} tab lists something else`);
  }
  await b.close();
  return problems;
}

// RESTORE on a file that holds the garage's car, its build with another tune, a new build and an entry of
// no known kind. MERGE first, then the same file again, then REPLACE.
async function mergeProblems(page, viewport) {
  const problems = [];
  const wait = ms => page.waitForTimeout(ms);
  const get = k => page.evaluate(k => localStorage.getItem(k), k);
  const garage = async () => JSON.parse(await get('suspos_garage_v3'));
  const click = re => page.evaluate(r => { const b = [...document.querySelectorAll('button')].filter(b => new RegExp(r).test(b.textContent.trim()) && b.offsetParent && !b.disabled).pop(); b?.click(); return !!b; }, re);
  const dialog = () => page.evaluate(() => document.querySelector('[aria-labelledby="share-title"]')?.innerText.replace(/\s+/g, ' ') ?? null);
  const want = async (...texts) => { const d = await dialog(); for (const x of texts) if (!d?.includes(x)) problems.push(`no "${x}" in the panel: ${d?.slice(150, 900)}`); };
  const seed = GARAGE_SEED.merge.suspos_garage_v3;
  const file = { version: 3, records: [seed[0], { ...seed[1], fe: { rideStiffness: 3 } },
    { ...seed[2], id: T0 + 9, name: 'From the phone', createdAt: T0 + 9, updatedAt: T0 + 9 }, { id: T0 + 10, kind: 'zz' }] };
  const open = async () => {
    if (viewport === NARROW) { await page.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent.trim().startsWith('⋯')).click()); await wait(200); await page.evaluate(() => document.querySelector('[data-spot="tb.share"]').click()); }
    else await click('^SHARE$');
    await wait(200);
    await click('^RESTORE$'); await wait(150);
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), click('^CHOOSE FILE$')]);
    await chooser.setFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
    await wait(300);
    const wide = await page.evaluate(() => { const d = document.querySelector('[aria-labelledby="share-title"]'), r = d.getBoundingClientRect();
      return r.right > innerWidth || [...d.querySelectorAll('*')].some(e => e.getBoundingClientRect().right > r.right + 0.5 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline'); });
    if (wide) problems.push('something in the dialog is wider than it');
  };
  const pressed = () => page.evaluate(() => [...document.querySelectorAll('[aria-label="How to restore"] button')].filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.textContent).join());
  const before = await Promise.all(['suspos_car_v1', 'suspos_ch_v8', 'suspos_fe_v8', 'suspos_dr_v8'].map(get));

  await open();
  if ((await pressed()) !== 'MERGE') problems.push(`opens on ${await pressed()}, not MERGE`);
  await want('Your garage goes from 3 to 5 entries. Nothing is removed.', '1 differs from yours', "1 entry in the file can't be read and is skipped.", '1 differs · 1 already here', '1 new');
  await page.evaluate(() => document.querySelector('[data-merge]').click()); await wait(300);
  if (await dialog()) problems.push('the dialog stayed open after MERGE');
  let g = await garage();
  if (g.length !== 5 || g.filter(r => r.tags.includes('from backup')).length !== 1) problems.push(`after MERGE: ${JSON.stringify(g.map(r => [r.name, r.tags]))}`);
  if (JSON.stringify(await Promise.all(['suspos_car_v1', 'suspos_ch_v8', 'suspos_fe_v8', 'suspos_dr_v8'].map(get))) !== JSON.stringify(before)) problems.push('MERGE changed the tune or the current car');

  await open();
  await want('Everything in this backup is already here.');
  if (!(await page.evaluate(() => document.querySelector('[data-merge]').disabled))) problems.push('a second MERGE of the same file is offered');
  await click('^REPLACE$'); await wait(100);
  await want('Ticked groups replace yours; unticked groups are kept.');
  await click('^RESTORE$'); await wait(100);
  if ((await garage()).length !== 5) problems.push('REPLACE took one tap');
  await click('^SURE\\?$'); await wait(300);
  g = await garage();
  if (g.length !== 3 || g.some(r => r.name === 'Generic')) problems.push(`after REPLACE: ${JSON.stringify(g.map(r => r.name))}`);

  // The tag finds the kept copy: merge your own build back in and search for it.
  file.records = seed;
  await open();
  await page.evaluate(() => document.querySelector('[data-merge]').click()); await wait(300);
  if (viewport === NARROW) await click('GARAGE'); else await page.evaluate(() => document.querySelector('[title="Open your garage"]').click());
  await wait(300);
  await page.fill('input[placeholder^="Search name"]', 'from backup'); await wait(300);
  const list = await page.evaluate(() => document.querySelector('#zone-garage')?.innerText ?? document.body.innerText);
  if (!list.includes('Heavy grip') || list.includes('From the phone')) problems.push(`searching "from backup" lists ${list.slice(0, 400)}`);
  return problems;
}

async function alignBaseCase(page, how, { wait }) {
  const problems = [];
  const read = () => page.evaluate(() => {
    const row = k => document.querySelector(`#zone-output [data-flag-spot="out.${k}"]`), b = document.querySelectorAll('#zone-output [data-align-base]');
    const ks = ['camberF', 'camberR', 'toeF', 'toeR', 'caster'];
    return { n: b.length, state: b[0]?.dataset.alignBase, pressed: b[0]?.getAttribute('aria-pressed'), text: b[0]?.textContent,
      vals: ks.map(k => row(k)?.children[2]?.textContent.trim()),
      // The value each row's bracket offers; the printed one where there is no bracket.
      offers: ks.map(k => parseFloat(row(k)?.children[1]?.textContent.match(/\[([^\]]*)\]/)?.[1] ?? row(k)?.children[2]?.textContent)),
      brackets: ks.filter(k => /\[/.test(row(k)?.children[1]?.textContent ?? '')) };
  });
  const tap = async () => { await page.evaluate(() => document.querySelector('#zone-output [data-align-base]').click()); await wait(200); };
  const eq = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) problems.push(`${what}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); };
  const nums = v => v.map(parseFloat);
  if (how === 'fits') {
    await page.evaluate(() => document.querySelector('#zone-output [data-align-base]').scrollIntoView({ block: 'center' })); await wait(200);
    problems.push(...await page.evaluate(() => {
      const bad = [], b = document.querySelector('#zone-output [data-align-base]'), card = b.closest('.card'), r = b.getBoundingClientRect(), c = card.getBoundingClientRect();
      if (!r.width) return ['the button is not on screen'];
      if (r.left < c.left || r.right > c.right || r.top < c.top) bad.push('the button leaves the card');
      if (!/TERRAIN · OFFROAD · ADJUSTED/.test(card.textContent)) bad.push(`the header reads ${card.querySelector('.ch').textContent}`);
      if (document.documentElement.scrollWidth > innerWidth) bad.push(`the page is ${document.documentElement.scrollWidth}px wide`);
      for (const e of card.querySelectorAll('.ch, [data-flag-spot^="out."]')) if (e.scrollWidth > e.clientWidth + 1) bad.push(`${e.textContent.slice(0, 40)} overflows`);
      const parts = [...card.querySelector('.ch').children].map(e => e.getBoundingClientRect());
      if (parts.some((p, i) => i && p.left < parts[i - 1].right - 0.5)) bad.push('parts of the header overlap');
      const x = r.left + r.width / 2;
      for (const y of [r.top + 2, r.bottom + 9]) if (!b.contains(document.elementFromPoint(x, y))) bad.push(`no tap at ${Math.round(y - r.top)}px down the button`);
      return bad;
    }));
    const was = await read(); await tap();
    eq((await read()).state, 'applied', 'a tap on the adjusted suggestion'); if (was.state !== 'adjusted') problems.push(`starts ${was.state}`);
    return problems;
  }
  if (how === 'code') {
    // Every tick off but ALIGNMENT, then the button.
    const only = async button => {
      await wait(400);
      const left = await page.evaluate(() => { const on = () => [...document.querySelectorAll('label')].filter(l => l.querySelector('[type=checkbox]')?.checked && !l.querySelector('[type=checkbox]').disabled && !/^ALIGNMENT/.test(l.textContent.trim()) && /^(CHASSIS|BUILD|DRIVETRAIN|RIDE|DAMP|ARB|SPRINGS)/.test(l.textContent.trim()));
        for (const l of on()) l.querySelector('[type=checkbox]').click(); return new Promise(r => setTimeout(() => r([on().map(l => l.textContent.slice(0, 20)), [...document.querySelectorAll('label')].filter(l => /^ALIGNMENT/.test(l.textContent.trim())).map(l => l.querySelector('[type=checkbox]')?.checked)]), 150)); });
      eq(left, [[], [true]], 'the ticks');
      if (!(await page.evaluate(t => { const b = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === t && !b.disabled); b?.click(); return !!b; }, button))) problems.push(`no ${button}`);
      await wait(500);
    };
    const pick = d => [d?.buildType, d?.alignBase, d?.alignOfsToeF];
    await only('TO GARAGE');
    const made = await page.evaluate(() => JSON.parse(localStorage.getItem('suspos_garage_v3') ?? '[]').filter(r => r.kind === 'build').map(r => r.dr));
    eq(made.map(pick), [['track', 'drift', -0.2]], 'the build TO GARAGE made');
    await page.goto(`${PAGE}?again#t=${encodeURIComponent(ALIGN_CODE)}`); await page.waitForSelector('#zone-output', { state: 'attached', timeout: 15000 });
    await only('APPLY SELECTED');
    eq(pick(await page.evaluate(() => JSON.parse(localStorage.getItem('suspos_dr_v8')))), ['track', 'drift', -0.2], 'the tune after APPLY');
    return problems;
  }
  const first = await read();
  eq([first.n, first.state], [1, 'off'], 'a new tune');
  const picked = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'DRIFT' && !b.closest('#zone-output')); b?.click(); return !!b; });
  if (!picked) return ['no DRIFT in Build Type'];
  await wait(250);
  if (how === 'sliders') {
    await page.evaluate(() => { const z = document.querySelector('#zone-alignment'); if (!z.querySelector('input[type=range]')) z.querySelector('.sec-hdr, [aria-expanded], button')?.click(); }); await wait(300);
    // A slider's mark, its value now and its bracket, by its name.
    const at = l => page.evaluate(l => { const i = document.querySelector(`#zone-alignment input[type=range][aria-label="${l}"]`), w = i?.parentElement.parentElement; if (!i) return null;
      return { v: +i.value, mark: [...w.querySelectorAll('.sli-ref')].map(b => b.textContent).join(), band: w.querySelector('[data-typical]')?.textContent, on: w.querySelector('[data-typical]')?.dataset.typical }; }, l);
    const off = await at('Camber Target'), caster = await at('Steering feel');
    eq([off?.v, off?.mark, off?.band], [1, 'BASELINE', 'DRIFT −1.5°'], 'Camber Target on the baseline');
    await tap();
    const now = await at('Camber Target'), c2 = await at('Steering feel');
    eq([now?.v, now?.mark, now?.on], [2.5, 'DRIFT', off?.on], 'Camber Target with DRIFT applied');
    const mid = o => o.on.split('..').reduce((a, x) => a + +x / 2, 0);
    if (Math.abs(mid(c2) - mid(caster) - 0.4) > 0.01) problems.push(`Steering feel's bracket: ${caster.on} on the baseline, ${c2.on} applied (DRIFT asks for 0.4° less caster)`);
    // Twice: the first asks. Its text changes in between.
    for (let i = 0; i < 2; i++) { if (!(await page.evaluate(() => { const b = [...document.querySelectorAll('#zone-alignment button')].find(b => /reset|sure/i.test(b.title + b.getAttribute('aria-label') + b.textContent)); b?.click(); return !!b; }))) problems.push('no RESET on ALIGNMENT'); await wait(100); }
    await wait(200);
    eq((await at('Camber Target'))?.mark, 'BASELINE', "after ALIGNMENT's RESET");
    return problems;
  }
  const drift = await read();
  eq(drift.vals, first.vals, 'the printed alignment after a build pick'); eq(drift.text, '[DRIFT]', 'the button');
  if (!drift.brackets.includes('camberF')) problems.push(`no bracket on Camber Front: ${drift.brackets}`);
  await tap();
  const on = await read();
  eq(nums(on.vals), drift.offers, 'the values after a tap, against the brackets'); eq([on.state, on.pressed, on.brackets], ['applied', 'true', []], 'applied');
  await tap();
  eq((await read()).vals, first.vals, 'after a second tap');
  const undo = async () => { await page.evaluate(() => [...document.querySelectorAll('button')].find(b => b.title.startsWith('Undo') && b.offsetParent)?.click()); await wait(200); };
  await undo(); eq(await read(), on, '↩ of the second tap');
  await undo(); eq(await read(), drift, '↩ of the first');
  return problems;
}

async function run(browser, { tier, game, viewport, fe = {}, ch = null, dr = null, typical = false, buildMode = null, diffOut = null, seen = false, flags = false, loadCode = false, garage = null, tabs = false, merge = false, factory = false, dnaCode = null, seed = null, reset = false, full = false, badModes = false, decode = false, manual = false, dialog = null, bump: bumpWant = null, pill = null, alignBase = null }) {
  // A page of its own context by default; two tabs need a context that takes a second page.
  const page = tabs ? await (await browser.newContext({ viewport })).newPage() : await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => {
    if (m.type() !== 'error' || BENIGN.some(re => re.test(m.text()))) return;
    if (/^Failed to load resource/.test(m.text()) && BENIGN_URL.test(m.location().url || '')) return;
    errors.push(`console.error: ${m.text()}`);
  });
  // Seed the stored tier and game (usePersist merges a partial fe over DEF_FE).
  await page.addInitScript(([t, g, f, c, d, s, gs, once]) => {
    // A case that reloads to read back what the page wrote is seeded on its first load only.
    if (once) { if (sessionStorage.getItem('smoke_once')) return; sessionStorage.setItem('smoke_once', '1'); }
    // seen: the first-run tutorial marked done, so its panel doesn't lie over what a case clicks.
    if (s) localStorage.setItem('suspos_tutorial_seen_v1', JSON.stringify({ beginner: true, intermediate: true, pro: true }));
    localStorage.setItem('suspos_uimode_v1', JSON.stringify(t));
    localStorage.setItem('suspos_fe_v8', JSON.stringify({ gameMode: g, ...f }));
    if (c) localStorage.setItem('suspos_ch_v8', JSON.stringify({ schemaV: 2, ...c }));
    if (d) localStorage.setItem('suspos_dr_v8', JSON.stringify(d));
    // Once only: a reload must find what the page wrote, not the seed again.
    if (gs && !sessionStorage.getItem('smoke_seeded')) {
      for (const [k, v] of Object.entries(gs)) localStorage.setItem(k, JSON.stringify(v));
      sessionStorage.setItem('smoke_seeded', '1');
    }
  }, [tier, game, fe, ch, dr, seen, seed ?? (garage ? GARAGE_SEED[garage] : flags === 'hidden' ? { suspos_layouts_v1: {
    layouts: [{ id: 'l1', name: 'MINE', hidden: ['dampers.reboundZeta'] }],
    assign: Object.fromEntries(['intermediate', 'pro'].map(t => [t, Object.fromEntries(GAMES.map(g => [g, 'l1']))])),
  } } : null), decode || manual || dialog]);

  const problems = [];
  try {
    await page.goto(alignBase === 'code' ? `${PAGE}#t=${encodeURIComponent(ALIGN_CODE)}` : loadCode ? `${PAGE}#t=${encodeURIComponent(OWNER)}` : dnaCode ? `${PAGE}#t=${encodeURIComponent(dnaCode)}` : PAGE);
    await page.waitForSelector('#zone-output', { state: 'attached', timeout: 15000 })
      .catch(async () => {
        // The page's own load-failure screen names the cause (e.g. a Babel syntax error).
        const shown = await page.innerText('body').catch(() => '');
        throw new NeverRendered(shown.replace(/\s+/g, ' ').trim().slice(0, 300));
      });

    // The link opened SHARE on LOAD CODE with the code staged. Checked first, before the sidebar
    // sections are opened behind the dialog.
    if (loadCode) {
      await page.waitForTimeout(400);
      const count = q => page.evaluate(q => document.querySelectorAll(q).length, q);
      if (tier === 'beginner') {
        if (await count('[data-match-sel]')) problems.push('Beginner shows matched selectors');
      } else {
        const bal = '[data-match-sel="arb.balMode"]';
        if (!(await count(bal))) problems.push('no ARB Balance selector in LOAD CODE');
        else {
          if (!(await count(`${bal} [data-match-opt][data-as-sent]`))) problems.push('ARB Balance has no AS SENT row');
          if (viewport === PHONE) {
            const before = await count(`${bal} [data-match-opt]`);
            if (!(await count(`${bal} [data-match-showall]`))) problems.push('no SHOW ALL on the phone');
            else {
              await page.evaluate(q => document.querySelector(`${q} [data-match-showall]`).click(), bal);
              await page.waitForTimeout(100);
              if (!((await count(`${bal} [data-match-opt]`)) > before)) problems.push('SHOW ALL showed nothing more');
            }
          }
          if ((await count(`${bal} [data-match-opt]`)) < 4) problems.push('ARB Balance lists fewer than four options');
          // Pick another option, then apply: one undo step and no error.
          await page.evaluate(q => document.querySelector(`${q} [data-match-opt]:not([data-as-sent]):not([data-unavailable]) input`)?.click(), bal);
          await page.waitForTimeout(150);
        }
      }
      const apply = await page.$('button >> text=/^APPLY SELECTED$/');
      if (!apply) problems.push('no APPLY SELECTED');
      else { await apply.evaluate(e => e.click()); await page.waitForTimeout(300); }
      if (await page.$('button >> text=/^APPLY SELECTED$/')) problems.push('LOAD CODE still open after APPLY');
    }

    if (garage && !full && !tabs && !merge) {
      const count = q => page.evaluate(q => document.querySelectorAll(q).length, q);
      await page.evaluate(() => document.querySelector('[title="Open your garage"]').click());
      await page.waitForTimeout(300);
      const cars = garage === 'undo' ? 3 : garage === 'dnaState' || garage === 'otherGame' ? 0 : 1;
      if ((await count('[data-car]')) !== cars) problems.push(`garage shows ${await count('[data-car]')} cars, not ${cars}`);
      if (garage === 'dnaState') {
        const dnaText = await page.evaluate(() => [...document.querySelectorAll('button, [role=button], span, div')]
          .filter(e => e.children.length === 0 && /^DNA\b/.test(e.textContent.trim())).map(e => e.textContent.trim()).slice(0, 5));
        if (dnaText.length) problems.push(`DNA still on screen: ${JSON.stringify(dnaText)}`);
        // The same page without the stored DNA state must hold the same tune.
        const fe = await page.evaluate(() => localStorage.getItem('suspos_fe_v8'));
        await page.evaluate(() => { localStorage.removeItem('suspos_dna_v1'); localStorage.removeItem('suspos_layouts_v1'); });
        await page.reload(); await page.waitForSelector('#zone-output', { state: 'attached', timeout: 15000 }); await page.waitForTimeout(500);
        const fe2 = await page.evaluate(() => localStorage.getItem('suspos_fe_v8'));
        if (fe !== fe2) problems.push('the stored DNA state changed the tune');
      } else if (garage === 'dna') {
        const state = () => page.evaluate(() => ({
          garage: JSON.parse(localStorage.getItem('suspos_garage_v3')).map(r => [r.id, r.kind, r.name]),
          retired: JSON.parse(localStorage.getItem('suspos_dna_retired_v1') ?? 'null'),
          card: [...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'LOAD BUILD'
            && b.closest('[data-build-move]') === null && (b.parentElement?.closest('div')?.parentElement?.innerText ?? '').includes('My DNA')),
        }));
        const a = await state();
        const conv = a.garage.find(x => x[0] === T0 + 1);
        if (!conv || conv[1] !== 'build') problems.push(`the saved DNA did not become a build: ${JSON.stringify(a.garage)}`);
        if (!Array.isArray(a.retired) || a.retired.length !== 1 || a.retired[0].kind !== 'dna') problems.push(`original DNA not kept aside: ${JSON.stringify(a.retired)?.slice(0, 120)}`);
        if (!(await page.evaluate(() => document.body.innerText.includes('My DNA')))) problems.push('no My DNA card in the garage');
        await page.reload(); await page.waitForSelector('#zone-output', { state: 'attached', timeout: 15000 }); await page.waitForTimeout(500);
        const b = await state();
        if (JSON.stringify(b.garage) !== JSON.stringify(a.garage) || JSON.stringify(b.retired) !== JSON.stringify(a.retired)) problems.push(`a reload changed the converted garage or the kept originals: ${JSON.stringify(a.garage)} -> ${JSON.stringify(b.garage)}, kept ${a.retired?.length} -> ${b.retired?.length}`);
      } else if (garage === 'otherGame') {
        await page.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'LOAD BUILD'
          && !b.closest('[data-factory-build]'))?.click());
        await page.waitForTimeout(400);
        const line = await page.evaluate(() => document.querySelector('[data-from-garage]')?.innerText ?? '');
        if (!/made in HORIZON/.test(line)) problems.push(`the LOAD CODE line does not say the build is from Horizon: ${JSON.stringify(line)}`);
        const apply = await page.$('button >> text=/^APPLY SELECTED$/');
        if (!apply) problems.push('no APPLY SELECTED');
        else { await apply.evaluate(e => e.click()); await page.waitForTimeout(300); }
        const gm = await page.evaluate(() => JSON.parse(localStorage.getItem('suspos_fe_v8')).gameMode);
        if (gm !== 'beamng') problems.push(`loading a Horizon build switched the game to ${gm}`);
      } else if (garage === 'dnaV2') {
        const a = await page.evaluate(() => ({
          garage: JSON.parse(localStorage.getItem('suspos_garage_v3') ?? '[]').map(r => [r.id, r.kind, r.name]),
          retired: JSON.parse(localStorage.getItem('suspos_dna_retired_v1') ?? 'null'),
        }));
        const conv = a.garage.find(x => x[2] === 'My v2 DNA');
        if (!conv || conv[1] !== 'build') problems.push(`the v2 DNA is not a build on first load: ${JSON.stringify(a.garage)}`);
        if (!Array.isArray(a.retired) || !a.retired.some(r => r.name === 'My v2 DNA' && r.kind === 'dna')) problems.push(`the v2 DNA's original not kept aside: ${JSON.stringify(a.retired)?.slice(0, 120)}`);
        if (!(await page.evaluate(() => document.body.innerText.includes('My v2 DNA')))) problems.push('no My v2 DNA card in the garage on first load');
      } else if (garage === 'undo') {
        const current = () => page.evaluate(() => JSON.parse(localStorage.getItem('suspos_car_v1')));
        const loadCar = id => page.evaluate(id => [...document.querySelectorAll(`[data-car="${id}"] button`)].find(b => b.textContent.trim() === 'LOAD CAR').click(), id);
        const press = title => page.evaluate(t => [...document.querySelectorAll('button')].find(b => b.title.startsWith(t) && b.offsetParent)?.click(), title);
        await page.evaluate(id => [...document.querySelectorAll(`[data-car="${id}"] button`)].find(b => b.textContent.trim() === 'LOAD CAR').click(), T0 + 1);
        await page.waitForTimeout(300);
        if ((await current()) !== T0 + 1) problems.push(`LOAD CAR did not make Heavy current (${await current()})`);
        await press('Undo'); await page.waitForTimeout(300);
        if ((await current()) !== T0) problems.push(`↩ after LOAD CAR left the current car at ${await current()}, not Light`);
        await press('Redo'); await page.waitForTimeout(300);
        if ((await current()) !== T0 + 1) problems.push(`↪ did not load Heavy again (${await current()})`);
        // Between two cars with one chassis the step changes nothing but the car you're on.
        await loadCar(T0); await page.waitForTimeout(300);
        await loadCar(T0 + 2); await page.waitForTimeout(300);
        await press('Undo'); await page.waitForTimeout(300);
        if ((await current()) !== T0) problems.push(`↩ between same-chassis cars left the current car at ${await current()}, not Light`);
        await press('Redo'); await page.waitForTimeout(300);
        if ((await current()) !== T0 + 2) problems.push(`↪ between same-chassis cars did not go back to Light twin (${await current()})`);
      } else if (garage === 'v2') {
        // Not the current car, so its folder starts closed.
        await page.evaluate(() => document.querySelector('[data-car] [data-car-folder]').click());
        await page.waitForTimeout(150);
        if ((await count('[data-car] [data-build-move]')) !== 1) problems.push('the migrated car does not hold its build');
        if ((await count('[data-build-move]')) !== 2) problems.push('the generic build is not in BUILDS');
      } else {
        const load = await page.evaluateHandle(() => [...document.querySelectorAll('[data-car] button')].find(b => b.textContent.trim() === 'LOAD BUILD'));
        if (!load.asElement()) problems.push('no LOAD BUILD on the car\'s build');
        else {
          await load.asElement().evaluate(e => e.click());
          await page.waitForTimeout(400);
          if (!(await count('[data-match-sel]'))) problems.push('a build from another chassis did not open LOAD CODE matching');
          const apply = await page.$('button >> text=/^APPLY SELECTED$/');
          if (!apply) problems.push('no APPLY SELECTED');
          else { await apply.evaluate(e => e.click()); await page.waitForTimeout(300); }
        }
      }
    }

    if (dnaCode) {
      await page.waitForTimeout(400);
      const count = q => page.evaluate(q => document.querySelectorAll(q).length, q);
      // Opened as a link, then READ again from the box (the paste path): both convert it.
      for (const how of ['link', 'paste']) {
        if (how === 'paste') {
          await page.evaluate(() => [...document.querySelectorAll('button')].find(b => /^(RE-)?READ CODE$/.test(b.textContent.trim()))?.click());
          await page.waitForTimeout(300);
        }
        if (!(await count('[data-match-sel]'))) problems.push(`${how}: the DNA code did not open matching`);
        if (!(await count('[data-from-dna]'))) problems.push(`${how}: no DNA line in LOAD CODE`);
        const err = await page.evaluate(() => document.body.innerText.includes('That is a DNA code'));
        if (err) problems.push(`${how}: LOAD CODE refused the DNA code`);
      }
      const apply = await page.$('button >> text=/^APPLY SELECTED$/');
      if (!apply) problems.push('no APPLY SELECTED');
      else {
        await apply.evaluate(e => e.click()); await page.waitForTimeout(300);
        const w = await page.evaluate(() => JSON.parse(localStorage.getItem('suspos_ch_v8')).weight);
        if (w !== 4400) problems.push(`APPLY changed the chassis: weight ${w}`);
      }
    }

    if (factory) {
      const count = q => page.evaluate(q => document.querySelectorAll(q).length, q);
      await page.evaluate(() => document.querySelector('[title="Open your garage"]').click());
      await page.waitForTimeout(300);
      if (!(await count('[data-factory-build]'))) {
        await page.evaluate(() => [...document.querySelectorAll('[data-spot="garage.factory"] span')].find(s => s.textContent.trim() === 'FACTORY')?.click());
        await page.waitForTimeout(200);
      }
      if ((await count('[data-factory-build]')) !== 4) problems.push(`${await count('[data-factory-build]')} factory builds, not 4`);
      if (!(await page.evaluate(() => document.body.innerText.includes('FACTORY BUILDS')))) problems.push('no FACTORY BUILDS heading');
      const w0 = await page.evaluate(() => JSON.parse(localStorage.getItem('suspos_ch_v8') ?? '{}').weight);
      await page.evaluate(() => [...document.querySelectorAll('[data-factory-build="GT3"] button')].find(b => b.textContent.trim() === 'LOAD BUILD')?.click());
      await page.waitForTimeout(400);
      // Beginner's LOAD CODE keeps its plain picker (no matching rows); PRO and INT match each mode.
      if (tier !== 'beginner' && !(await count('[data-match-sel]'))) problems.push('GT3 did not open LOAD CODE matching');
      if (!(await count('[data-from-factory]'))) problems.push('no factory line in LOAD CODE');
      const apply = await page.$('button >> text=/^APPLY SELECTED$/');
      if (!apply) problems.push('no APPLY SELECTED');
      else {
        await apply.evaluate(e => e.click()); await page.waitForTimeout(300);
        const w = await page.evaluate(() => JSON.parse(localStorage.getItem('suspos_ch_v8') ?? '{}').weight);
        if (w !== w0) problems.push(`APPLY changed the chassis: weight ${w}, not ${w0}`);
        const gm = await page.evaluate(() => JSON.parse(localStorage.getItem('suspos_fe_v8')).gameMode);
        if (gm !== game) problems.push(`loading GT3 switched the game to ${gm}`);
      }
    }

    if (full) problems.push(...await fullProblems(page));
    if (tabs) problems.push(...await tabsProblems(page));
    if (merge) problems.push(...await mergeProblems(page, viewport));
    if (manual) problems.push(...await manualProblems(page, manual, tier, game, viewport));
    if (dialog) problems.push(...await dialogProblems(page, dialog, viewport));
    if (pill) problems.push(...await pillProblems(page, pill, tier, game, viewport));
    if (decode) problems.push(...await decodeProblems(page, decode, tier, game));
    if (badModes) {
      const st = await page.evaluate(() => ['ch', 'fe', 'dr'].map(k => localStorage.getItem(`suspos_${k}_v8`)));
      if (st.some(x => x.includes('nope'))) problems.push('a bad mode is still stored');
      const [c, f, d] = st.map(x => JSON.parse(x));
      if (c.weight !== 3300 || f.rideStiffness !== 2.4 || d.diffAccel !== 44) problems.push('the repair lost other settings');
    }
    if (reset) problems.push(...await resetProblems(page, tier));

    if (viewport === DESKTOP) {
      const present = await page.$$eval('[id^=zone-]', els => els.map(e => e.id));
      const missing = ZONES[tier].filter(z => !present.includes(z));
      if (missing.length) problems.push(`missing zones: ${missing.join(', ')}`);
      const outLen = await page.$eval('#zone-output', e => e.innerText.length);
      if (outLen < 200) problems.push(`#zone-output nearly empty (${outLen} chars)`);
    }

    // Open every collapsed sidebar section, so its contents render too. Clicked in the page: the
    // sticky sidebar intercepts a real pointer click on the headers.
    for (let i = 0; i < 40; i++) {
      const opened = await page.evaluate(() => {
        const h = document.querySelector('.stog:not(.stog-open)');
        if (!h) return false;
        h.click();
        return true;
      });
      if (!opened) break;
      await page.waitForTimeout(30);
    }
    // Fail rather than pass vacuously: a renamed class or a header that won't open would
    // otherwise leave the sections unrendered and the case green.
    const secs = await page.$$eval('.stog', els => ({
      all: els.length,
      closed: els.filter(e => !e.classList.contains('stog-open')).map(e => e.textContent.trim().slice(0, 20)),
    }));
    if (tier !== 'beginner' && secs.all === 0) problems.push('no sidebar section headers (.stog) found');
    if (secs.closed.length) problems.push(`sections still closed: ${secs.closed.join(', ')}`);

    // VISUALS (INT and PRO): open it and check it rendered.
    if (tier !== 'beginner' && viewport === DESKTOP && !pill) {
      const vis = await page.$('button >> text=/^VISUALS$/');
      if (!vis) problems.push('no VISUALS button');
      else if (await page.$('#zone-visuals')) problems.push('#zone-visuals was already open, so the button went untested');
      else {
        await vis.evaluate(e => e.click());
        const shown = await page.waitForSelector('#zone-visuals', { state: 'attached', timeout: 5000 })
          .then(() => true, () => { problems.push('VISUALS did not render #zone-visuals'); return false; });
        // Open every collapsed question group (its header shows ▼), so every chart renders.
        const openOne = () => {
          const a = [...document.querySelectorAll('#zone-visuals *')]
            .find(e => e.children.length === 0 && e.textContent.trim() === '▼');
          if (!a) return false;
          a.click();
          return true;
        };
        let groupsLeft = shown;
        for (let i = 0; groupsLeft && i < 20; i++) {
          groupsLeft = await page.evaluate(openOne);
          if (groupsLeft) await page.waitForTimeout(50);
        }
        if (groupsLeft) problems.push('a VISUALS group would not open (still ▼ after 20 tries)');
        // DYNAMICS: the buttons end the card, and neither they nor the time axis move with the view.
        const dyn = v => page.evaluate(async v => {
          const card = document.querySelector('[data-dyn-card]');
          if (!card) return null;
          const btn = l => [...card.lastElementChild.querySelectorAll('button')].find(b => b.textContent.trim() === l);
          if (!btn(v)) return { noButtons: true };
          btn(v).click();
          await new Promise(ok => setTimeout(ok, 100));
          const c = card.getBoundingClientRect(), svg = card.querySelector('svg[viewBox="0 0 280 180"]');
          const ys = [...(svg?.querySelectorAll('polyline') ?? [])].flatMap(p => p.getAttribute('points').trim().split(/\s+/).map(q => +q.split(',')[1]));
          return { on: btn(v).classList.contains('on'), h: c.height, top: btn(v).getBoundingClientRect().top - c.top,
            // How far across the rear's line stays at its starting height.
            wait: (() => { const q = (svg?.querySelector('polyline[stroke="#fb923c"]')?.getAttribute('points') ?? '').trim().split(/\s+/).map(p => p.split(',').map(Number));
              return (q.find(p => p[1] !== q[0][1]) ?? q[q.length - 1])[0]; })(),
            axis: [...(svg?.querySelectorAll('[data-dyn-tick]') ?? [])].map(t => t.textContent).join(' '),
            lo: Math.min(...ys), hi: Math.max(...ys), nan: /NaN/.test(card.innerHTML), text: card.querySelector('[data-dyn-readouts]')?.innerText ?? '',
            lean: !!card.querySelector('[data-dyn-lean]'), equal: !!card.querySelector('[data-dyn-equal]') };
        }, v);
        if (shown && (await page.$('[data-dyn-card]'))) {
          const roll = await dyn('ROLL'), bump = await dyn('BUMP'), ride = await dyn('RIDE');
          if (roll.noButtons || bump.noButtons || ride.noButtons) problems.push('DYNAMICS: RIDE / ROLL / BUMP do not end the card');
          else {
            if (!roll.on || !bump.on || !ride.on) problems.push('DYNAMICS: a view button did not switch the view');
            if (!/^0 .* s$/.test(ride.axis)) problems.push(`DYNAMICS time axis: "${ride.axis}"`);
            for (const [k, r] of Object.entries({ RIDE: ride, ROLL: roll, BUMP: bump })) {
              if (Math.abs(r.h - ride.h) > 0.5 || Math.abs(r.top - ride.top) > 0.5) problems.push(`DYNAMICS moves from RIDE to ${k}: ${JSON.stringify({ ride, [k]: r })}`);
              if (r.axis !== ride.axis) problems.push(`DYNAMICS time axis: RIDE "${ride.axis}", ${k} "${r.axis}"`);
              if (!(r.lo >= 0 && r.hi <= 168)) problems.push(`DYNAMICS ${k} leaves its plot: y ${r.lo} to ${r.hi}`);
              if (r.nan) problems.push(`DYNAMICS ${k} draws NaN`);
            }
            if (!bump.lean || ride.lean || roll.lean) problems.push('DYNAMICS: the lean line belongs to BUMP alone');
            if (!/ROCK-BACK (<0\.1|\d+\.\d)%/.test(bump.text) || !/\d+ (MPH|KM\/H) · REAR \+\d+\.\d\d S/.test(bump.text)) problems.push(`DYNAMICS BUMP readouts: "${bump.text}"`);
            // The rear waits for the delay it prints, in BUMP alone. Tolerances cover the print's rounding.
            const due = +(bump.text.match(/REAR \+([\d.]+) S/)?.[1] ?? NaN) / parseFloat(bump.axis.match(/([\d.]+) s$/)?.[1]) * 280;
            if (!(bump.wait > due - 4 && bump.wait < due + 10)) problems.push(`DYNAMICS BUMP: the rear moves at x ${bump.wait}, due at ${due.toFixed(1)}`);
            if (!(ride.wait < bump.wait && roll.wait < bump.wait)) problems.push(`DYNAMICS: the rear waits outside BUMP: ${ride.wait}, ${roll.wait}`);
            const said = bump.text.replace(/\s+/g, ' ').trim();
            if (bumpWant && !bumpWant.test(said)) problems.push(`DYNAMICS BUMP reads "${said}"`);
            if (bump.equal !== /EQUAL HZ/.test(bump.text)) problems.push('DYNAMICS BUMP: the equal-Hz line and its figure must come together');
          }
        } else if (shown) problems.push('no DYNAMICS card');
      }
    }

    if (alignBase) problems.push(...await alignBaseCase(page, alignBase, { wait: ms => page.waitForTimeout(ms) }));

    // A bracket the value sits outside is a button; clicking it moves the value inside, after which
    // it is drawing again and a click does nothing.
    if (typical) {
      // The first slider reading "outside typical", tagged so the checks below follow that one.
      await page.evaluate(() => {
        const b = [...document.querySelectorAll('[data-typical]')].find(b =>
          /outside typical/.test(b.parentElement.querySelector('input[type=range]')?.getAttribute('aria-valuetext') || ''));
        if (b) b.parentElement.setAttribute('data-smoke-typ', '');
      });
      const words = () => page.evaluate(() => document.querySelector('[data-smoke-typ] input[type=range]')?.getAttribute('aria-valuetext') ?? null);
      const isBtn = () => page.evaluate(() => document.querySelector('[data-smoke-typ] [data-typical]')?.tagName === 'BUTTON');
      const before = await words();
      if (!before) problems.push('no slider with a TYPICAL bracket');
      else if (!/outside typical/.test(before)) problems.push(`seeded value is not outside its bracket: ${before}`);
      else if (!(await isBtn())) problems.push('a bracket the value is outside is not a button');
      else {
        await page.evaluate(() => document.querySelector('[data-smoke-typ] [data-typical]').click());
        await page.waitForTimeout(150);
        const after = await words();
        if (!/inside typical/.test(after || '')) problems.push(`after a click the value is still outside: ${after}`);
        if (await isBtn()) problems.push('the bracket is still a button with the value inside');
        await page.evaluate(() => document.querySelector('[data-smoke-typ] [data-typical]').click());
        await page.waitForTimeout(150);
        if ((await words()) !== after) problems.push('a click inside the band moved the value');
      }
    }

    // The nudge shows once the mode-suggestion snapshot (300 ms after the last change) is current.
    if (buildMode) {
      await page.waitForTimeout(500);
      const count = sel => page.evaluate(q => document.querySelectorAll(q).length, sel);
      if (buildMode === 'none' && (await count('[data-build-mode]'))) problems.push('Beginner shows a build ◆');
      if (buildMode === 'quiet' && (await count('[data-build-nudge]'))) problems.push('a fresh STREET install shows a nudge');
      if (buildMode === 'rally-phone') {
        // The phone's INPUTS tab holds the sidebar; See why must take a finger, not just its 10px text.
        await page.evaluate(() => [...document.querySelectorAll('.tabbtn')].find(b => b.textContent.trim() === 'INPUTS')?.click());
        await page.waitForTimeout(300);
        const reach = await page.evaluate(() => {
          const b = document.querySelector('[data-build-nudge="dampers.balMode"] button');
          if (!b) return null;
          b.scrollIntoView({ block: 'center' });
          const r = b.getBoundingClientRect(), x = r.left + r.width / 2;
          return [r.top - 8, r.bottom + 3].map(y => b.contains(document.elementFromPoint(x, y)));
        });
        if (!reach) problems.push('no See why on the phone');
        else if (!reach.every(Boolean)) problems.push(`See why does not take a tap 8px above or 3px below its text: ${reach}`);
        const fold = await page.evaluate(() => { document.querySelector('[data-build-nudge="dampers.balMode"] button')?.click(); return new Promise(r => setTimeout(() => r(document.querySelector('[data-mode-compare="dampers.balMode"] .guide-fold')?.getBoundingClientRect().height ?? 0), 200)); });
        if (!(fold >= 43.5)) problems.push(`a mode's row in COMPARE is ${fold} px tall on a phone`);
      }
      if (buildMode === 'rally') {
        if (!(await count('button[data-opt="sync"][data-build-mode="RALLY"]'))) problems.push('no ◆ on TIME SYNC for RALLY');
        if (!(await count('[data-build-nudge="dampers.balMode"]'))) problems.push('no nudge under Damping Balance Mode');
        else {
          // COMPARE by its own toggle: the table first, every mode's text folded, any number of them open.
          const CMP = '[data-mode-compare="dampers.balMode"]', folds = () => page.evaluate(q => Object.fromEntries([...document.querySelectorAll(`${q} [data-guide-opt]`)]
            .map(e => [e.dataset.guideOpt, e.querySelector('.guide-fold')?.getAttribute('aria-expanded') ?? null])), CMP);
          const flip = () => page.evaluate(() => document.querySelector('[data-build-nudge="dampers.balMode"]').nextElementSibling.querySelector('.guide-tog').click());
          await flip(); await page.waitForTimeout(100);
          const cmp = await page.evaluate(q => { const e = document.querySelector(q), t = e.textContent; return { order: [t.indexOf(e.querySelector('table').textContent), t.indexOf('WHAT THIS DECIDES'), t.indexOf('PICK THIS FIRST')], pick: t.includes('Pick this if') }; }, CMP);
          if (!(cmp.order[0] >= 0 && cmp.order[0] < cmp.order[1] && cmp.order[1] < cmp.order[2])) problems.push(`COMPARE's table, decides and first are at ${cmp.order}`);
          if (cmp.pick || Object.values(await folds()).some(v => v !== 'false')) problems.push(`COMPARE opens with a mode's text showing: ${JSON.stringify(await folds())}`);
          for (const k of ['standard', 'neutral']) await page.evaluate(([q, k]) => document.querySelector(`${q} [data-guide-opt="${k}"] .guide-fold`)?.click(), [CMP, k]);
          await page.waitForTimeout(100);
          const want = JSON.stringify({ standard: 'true', sync: 'false', hybrid: 'false', neutral: 'true', least: 'false' });
          if (JSON.stringify(await folds()) !== want) problems.push(`two modes pressed: ${JSON.stringify(await folds())}`);
          await flip(); await page.waitForTimeout(100);
          await page.evaluate(() => document.querySelector('[data-build-nudge="dampers.balMode"] button').click());
          await page.waitForTimeout(150);
          if (JSON.stringify(await folds()) !== want.replace('"sync":"false"', '"sync":"true"')) problems.push(`See why left the modes ${JSON.stringify(await folds())}`);
          if (!(await count('[data-mode-compare="dampers.balMode"] [data-guide-opt="sync"] [data-guide-why]')))
            problems.push('See why did not open COMPARE at TIME SYNC\'s WHY FOR RALLY');
          // See why scrolls to the WHY block once; COMPARE's own toggle reopening it later doesn't.
          const scroller = () => page.evaluate(() => document.querySelector('[data-build-nudge="dampers.balMode"]').closest('.sidebar-scroll')?.scrollTop ?? null);
          const toggle = () => page.evaluate(() => document.querySelector('[data-build-nudge="dampers.balMode"]').nextElementSibling.querySelector('.guide-tog').click());
          if (!((await scroller()) > 0)) problems.push('See why did not scroll the sidebar to the WHY block');
          else {
            await toggle();
            await page.waitForTimeout(100);
            await page.evaluate(() => { document.querySelector('[data-build-nudge="dampers.balMode"]').closest('.sidebar-scroll').scrollTop = 0; });
            await toggle();
            await page.waitForTimeout(200);
            if ((await scroller()) !== 0) problems.push('reopening COMPARE with its toggle scrolled to the WHY block again');
          }
          await page.evaluate(() => document.querySelector('button[data-opt="sync"][data-build-mode="RALLY"]').click());
          await page.waitForTimeout(500);
          if (await count('[data-build-nudge="dampers.balMode"]')) problems.push('the nudge stayed after TIME SYNC was picked');
        }
      }
    }

    // The DIFFERENTIAL output lists values only: the RECOMMENDED boxes and their → USE are gone, and
    // POWER SPLIT's REC mark is how the recommended split is set.
    if (diffOut) {
      const out = await page.$eval('#zone-output', e => e.innerText);
      if (/RECOMMENDED|→ USE/.test(out)) problems.push('the output still shows a RECOMMENDED box or → USE');
      if (diffOut === 'beamng') {
        const centre = await page.evaluate(() => document.querySelector('[data-hid="out.card.center"]')?.innerText ?? null);
        if (centre == null) problems.push('no CENTRE SPLIT card');
        else if (!/Base Torque Split/.test(centre)) problems.push('CENTRE SPLIT card has no Base Torque Split');
      }
      if (diffOut === 'horizon') {
        const sel = '[data-hid="drive.powerSplit"]';
        const state = () => page.evaluate(q => ({
          box: document.querySelector(`${q} input.num`)?.value ?? null,
          words: document.querySelector(`${q} input[type=range]`)?.getAttribute('aria-valuetext') ?? '',
        }), sel);
        const before = await state();
        const rec = await page.evaluate(q => [...document.querySelectorAll(`${q} .sli-ref`)].find(b => b.textContent.trim() === 'REC') ? true : false, sel);
        if (before.box == null) problems.push('no POWER SPLIT box');
        else if (!rec) problems.push('POWER SPLIT has no REC mark');
        else if (/REC/.test(before.words)) problems.push(`the seeded split already sits on REC: ${before.words}`);
        else {
          await page.evaluate(q => [...document.querySelectorAll(`${q} .sli-ref`)].find(b => b.textContent.trim() === 'REC').click(), sel);
          await page.waitForTimeout(150);
          const after = await state();
          if (!/REC/.test(after.words)) problems.push(`clicking REC did not set the split to it: ${after.words}`);
          if (after.box === before.box) problems.push(`clicking REC left the box at ${before.box}`);
        }
      }
    }

    if (flags) problems.push(...await flagsProblems(page, viewport === PHONE, flags === 'hidden', tier));

    await page.waitForTimeout(300);
    if (!(await page.$('#zone-output'))) problems.push('#zone-output gone after interaction (render crash?)');
  } catch (e) {
    problems.push(e instanceof NeverRendered ? e.message : `threw: ${e.message.split('\n')[0]}`);
    if (e instanceof NeverRendered) problems.neverRendered = true;
  }
  await (tabs ? page.context() : page).close();
  return Object.assign([...problems, ...errors.map(e => e.split('\n')[0])], { neverRendered: problems.neverRendered });
}

const browser = await chromium.launch();
let failed = 0, ran = 0;
// SMOKE_SHARD=k/n runs every n-th case from the k-th, so shards 1..n run each case exactly once.
const shard = process.env.SMOKE_SHARD?.match(/^(\d+)\/(\d+)$/)?.slice(1).map(Number) ?? null;
if (process.env.SMOKE_SHARD && !(shard && shard[0] >= 1 && shard[0] <= shard[1])) {
  console.error(`smoke: SMOKE_SHARD must read k/n, such as 2/3, not ${process.env.SMOKE_SHARD}`);
  process.exit(2);
}
const only = process.env.SMOKE_ONLY; // part of a case's name
const mine = only ? cases.filter(c => c.name.includes(only)) : shard ? cases.filter((_, i) => i % shard[1] === shard[0] - 1) : cases;
if (shard) console.log(`shard ${shard.join('/')}: ${mine.length} of ${cases.length} cases`);
for (const c of mine) {
  ran++;
  const problems = await run(browser, c);
  if (problems.length) {
    failed++;
    console.log(`  ✗  ${c.name}`);
    for (const p of problems) console.log(`       ${p}`);
    if (problems.neverRendered) {
      console.log('\nThe page never rendered, so the remaining cases would only repeat this. Stopping.');
      break;
    }
  } else console.log(`  ✓  ${c.name}`);
}
await browser.close();
server.close();
console.log(`\n${ran} of ${mine.length} cases run: ${ran - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
