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
//
// Needs network: React, ReactDOM and Babel load from their CDNs, as on the live site.
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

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
const PAGE = pathToFileURL(path.join(ROOT, 'index.html')).href;

// Console errors that are not failures. Babel logs this note through console.error on every load
// because index.html's JSX is over its 500KB pretty-printing limit.
const BENIGN = [/\[BABEL\] Note: The code generator has deoptimised the styling/];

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

const cases = [
  ...TIERS.flatMap(tier => GAMES.map(game => ({ tier, game, viewport: DESKTOP, name: `${tier} · ${game} · desktop` }))),
  ...TIERS.map(tier => ({ tier, game: 'horizon', viewport: PHONE, name: `${tier} · horizon · phone` })),
];

class NeverRendered extends Error {
  constructor(shown) { super(`page never rendered #zone-output${shown ? `. Page shows: ${shown}` : ''}`); }
}

async function run(browser, { tier, game, viewport }) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => {
    if (m.type() === 'error' && !BENIGN.some(re => re.test(m.text()))) errors.push(`console.error: ${m.text()}`);
  });
  // Seed the stored tier and game (usePersist merges a partial fe over DEF_FE).
  await page.addInitScript(([t, g]) => {
    localStorage.setItem('suspos_uimode_v1', JSON.stringify(t));
    localStorage.setItem('suspos_fe_v8', JSON.stringify({ gameMode: g }));
  }, [tier, game]);

  const problems = [];
  try {
    await page.goto(PAGE);
    await page.waitForSelector('#zone-output', { state: 'attached', timeout: 15000 })
      .catch(async () => {
        // The page's own load-failure screen names the cause (e.g. a Babel syntax error).
        const shown = await page.innerText('body').catch(() => '');
        throw new NeverRendered(shown.replace(/\s+/g, ' ').trim().slice(0, 300));
      });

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

    // VISUALS (INT and PRO): open it and check it rendered.
    if (tier !== 'beginner' && viewport === DESKTOP) {
      const vis = await page.$('button:has-text("VISUALS")');
      if (!vis) problems.push('no VISUALS button');
      else {
        await vis.evaluate(e => e.click());
        await page.waitForSelector('#zone-visuals', { state: 'attached', timeout: 5000 })
          .catch(() => problems.push('VISUALS did not render #zone-visuals'));
      }
    }

    await page.waitForTimeout(300);
    if (!(await page.$('#zone-output'))) problems.push('#zone-output gone after interaction (render crash?)');
  } catch (e) {
    problems.push(e instanceof NeverRendered ? e.message : `threw: ${e.message.split('\n')[0]}`);
    if (e instanceof NeverRendered) problems.neverRendered = true;
  }
  await page.close();
  return Object.assign([...problems, ...errors.map(e => e.split('\n')[0])], { neverRendered: problems.neverRendered });
}

const browser = await chromium.launch();
let failed = 0, ran = 0;
for (const c of cases) {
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
console.log(`\n${ran} of ${cases.length} cases run: ${ran - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
