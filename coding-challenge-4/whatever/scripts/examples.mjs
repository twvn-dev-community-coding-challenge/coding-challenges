#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const packageDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function option(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const examplesPath = resolve(packageDir, option('examples', '../examples/worked-examples.json'));
const dataDir = resolve(packageDir, option('data', '../data'));
const runScript = resolve(packageDir, option('run', './run.sh'));

const blocks = JSON.parse(readFileSync(examplesPath, 'utf8'));
let failures = 0;
let orderCount = 0;

for (const block of blocks) {
  orderCount += block.orders.length;
  const input = block.orders.map((order) => JSON.stringify(order)).join('\n') + '\n';
  const result = spawnSync('bash', [runScript, dataDir], {
    cwd: packageDir,
    input,
    encoding: 'utf8',
  });

  if (result.error) {
    console.error(`✗ ${block.name}: ${result.error.message}`);
    failures++;
    continue;
  }
  if (result.status !== 0) {
    console.error(`✗ ${block.name}: run.sh exited ${result.status}\n${result.stderr}`);
    failures++;
    continue;
  }

  const actual = result.stdout.split('\n').filter((line) => line !== '');
  const expected = block.expected.map((line) => JSON.stringify(line));
  if (actual.length !== expected.length) {
    console.error(`✗ ${block.name}: expected ${expected.length} line(s), got ${actual.length}`);
    failures++;
    continue;
  }
  for (let index = 0; index < expected.length; index++) {
    if (actual[index] !== expected[index]) {
      console.error(
        `✗ ${block.name} order ${index + 1}\n  expected: ${expected[index]}\n  actual:   ${actual[index]}`,
      );
      failures++;
    }
  }
}

if (failures > 0) {
  console.error(`\n✗ ${failures} mismatch(es) across ${blocks.length} blocks.`);
  process.exit(1);
}
console.log(`✓ ${orderCount} orders in ${blocks.length} blocks matched.`);
