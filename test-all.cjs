'use strict';
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const suites = [
  'check-invariants.cjs',
  'qa-season2.cjs',
  'qa-season3.cjs',
  'qa-online-coop.cjs'
];

for (const script of suites) {
  console.log(`\n=== Running ${script} ===`);
  execFileSync(process.execPath, [path.join(__dirname, script)], { stdio: 'inherit' });
}
console.log('\nALL TEST SUITES PASSED.');
