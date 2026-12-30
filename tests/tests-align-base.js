// SUSP.OS — the alignment baseline and the build's suggestion
// Run with: node tests/tests-align-base.js
// No dependencies required.
//
// LIKE tests-terrain.js, THIS FILE READS index.html — it lifts the real alignment, codec and load
// paths out of the app rather than mirroring them. docs/ALIGNMENT.md has the model.
//
// 1. Maths — the baseline's figures, and each build's unchanged.

const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

const slice = (a, b) => {
  const i = src.indexOf(a), j = src.indexOf(b, i);
  if (i < 0 || j < 0) throw new Error(`index.html slice failed: "${a}" .. "${b}"`);
  return src.slice(i, j);
};
// Each name is a getter, so a name the app doesn't define yet fails the test that reads it, not the file.
const NAMES = ['DEF_CH', 'DEF_FE', 'DEF_DR', 'computeAlignment', 'alignOut', 'alignBaseLabelOf'];
const M = new Function('localStorage',
  slice('// ── colour meanings ──', 'const arbRowMeta=') + '\n' +
  slice('const DEF_CH=', 'const BRAKE_BIAS_SCALE=') + '\n' +
  slice('const GAME_MODE_ENC=', 'const CODEC_FIELDS=') + '\n' +
  slice('const CODEC_FIELDS=', 'const useTwoTap=') +
  `\nreturn{${NAMES.map(n => `get ${n}(){return ${n};}`).join(',')}};`)({ getItem: () => null });

let pass = 0, fail = 0;
const t = (name, fn) => {
  try { fn(); pass++; console.log(`  ✓  ${name}`); }
  catch (e) { fail++; console.log(`  ✗  ${name}\n       ${e.message}`); }
};
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const eq = (a, b, what) => ok(Object.is(a, b) || a === b, `${what}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);

const LAYOUTS = ['FWD', 'RWD', 'AWD'];
const chOf = (layout, o = {}) => ({ ...M.DEF_CH, ...o, layout });
const ch0 = chOf('RWD', { frontBias: 52, cgHeight: 0.45 }), tune0 = { fHz: 2.2, rHz: 2.3, rollDeg: 2.5 };
const five = a => [a.recCamberF, a.recCamberR, a.recToeF, a.recToeR, a.recCaster];

console.log('\n1. Maths: the baseline, and each build');
t('the baseline prints the design\'s figures', () => {
  const a = M.computeAlignment(ch0, tune0, 'RWD', 'baseline');
  eq(JSON.stringify(five(a)), '[-2.7,-2.3,0,0,5.4]', 'values');
  eq(a.target.camberR, -1.0, 'target'); eq(a.roll, 2.5, 'roll at 1 g');
  eq(a.why.camberR[0][0], 'BASELINE', 'first term');
  eq(JSON.stringify(five(M.computeAlignment(ch0, tune0, 'RWD'))), JSON.stringify(five(a)), 'no base given');
});
t('each build still prints the design\'s table', () => {
  const want = { street: [-2.7, -2.3, 0, 0.1, 5.4], track: [-3.2, -2.8, -0.1, 0.1, 6], race: [-3.7, -3.3, -0.1, 0.1, 6],
    drift: [-4.2, -3.8, -0.1, 0, 5], rally: [-2, -1.7, 0, 0.1, 6], offroad: [-1.3, -1.1, 0, 0.1, 4.7], drag: [-1.9, -1.5, 0, 0, 4.2] };
  for (const [b, w] of Object.entries(want)) eq(JSON.stringify(five(M.computeAlignment(ch0, tune0, 'RWD', b))), JSON.stringify(w), b);
});
t('baseline toe has no build term in any layout, and FWD keeps its own adjustments', () => {
  for (const l of LAYOUTS) {
    const w = M.computeAlignment(chOf(l), tune0, l, 'baseline').why;
    eq(w.toeF[0][1], 0, `${l} toe F`); eq(w.toeR[0][1], 0, `${l} toe R`); eq(w.caster[0][1], 5.2, `${l} caster`);
  }
  const w = M.computeAlignment(chOf('FWD'), tune0, 'FWD', 'baseline').why;
  ok(w.camberF.some(([l, v]) => l === 'FWD' && v === 0.3) && w.caster.some(([l, v]) => l === 'FWD' && v === -0.5), 'FWD terms');
});
t('TERRAIN on the baseline rests at −0.5, the rear at half', () => {
  const w = M.computeAlignment(ch0, tune0, 'RWD', 'baseline', null, 'terrain').why;
  eq(w.camberF[0][1], -0.5, 'front'); eq(w.camberR[0][1], -0.25, 'rear');
});
t('a base is named in capitals, and a missing one is the baseline', () => {
  eq(['baseline', 'drift', undefined].map(M.alignBaseLabelOf).join(), 'BASELINE,DRIFT,BASELINE', 'labels');
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
