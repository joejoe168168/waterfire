'use strict';
// Every check that needs a real browser. Requires playwright on NODE_PATH or in node_modules;
// PW_CHROMIUM picks the browser (the scripts otherwise use Microsoft Edge). Pass names to run a few.
//   npm i --no-save playwright express peer && npx playwright install chromium
//   PW_CHROMIUM=$(node -p "require('playwright').chromium.executablePath()") node test-browser.cjs
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const suites = ['physics-check', 'visual-check', 'layout-check', 'qa-realm-wayfinding', 'qa-season2-visual',
  'qa-season3-visual', 'qa-ux', 'qa-integration', 'qa-arcade-coop', 'qa-arcade-versus', 'qa-workshop', 'qa-online-browser', 'qa-season5-extras', 'qa-bonus-levels'];
const wanted = process.argv.slice(2), failed = [];
for (const name of wanted.length ? wanted : suites) {
  console.log(`\n=== Running ${name}.cjs ===`);
  if (spawnSync(process.execPath, [path.join(__dirname, name + '.cjs')], { stdio: 'inherit' }).status !== 0) failed.push(name);
}
if (failed.length) { console.error('\nFAILED: ' + failed.join(', ')); process.exit(1); }
console.log('\nALL BROWSER CHECKS PASSED.');
