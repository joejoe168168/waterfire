'use strict';
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const suites = [
  'check-invariants.cjs',
  'qa-engine.cjs',
  'qa-season2.cjs',
  'qa-season3.cjs',
  'qa-season4.cjs',
  'qa-season5.cjs',
  'qa-season5-devices.cjs',
  'qa-season5-baron.cjs',
  'qa-season5-extras.cjs --node',
  'qa-online-coop.cjs',
  'qa-workshop.cjs --node'
];

for (const script of suites) {
  console.log(`\n=== Running ${script} ===`);
  const [file, ...args] = script.split(' ');
  execFileSync(process.execPath, [path.join(__dirname, file), ...args], { stdio: 'inherit' });
}
console.log('\nALL TEST SUITES PASSED.');
