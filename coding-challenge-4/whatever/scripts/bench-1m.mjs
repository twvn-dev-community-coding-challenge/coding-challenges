#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { createGunzip } from 'node:zlib';

const packageDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const gz = resolve(packageDir, '../load/orders-1m.jsonl.gz');
const jsonl = resolve(packageDir, '../load/orders-1m.jsonl');

if (!existsSync(jsonl)) {
  await pipeline(createReadStream(gz), createGunzip(), createWriteStream(jsonl));
}

const build = spawn(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'build'], {
  cwd: packageDir,
  stdio: 'ignore',
});
const buildCode = await new Promise((resolveExit) => build.on('close', resolveExit));
if (buildCode !== 0) {
  console.error('build failed');
  process.exit(1);
}

const started = process.hrtime.bigint();
const run = spawn('bash', ['run.sh', '../load/data'], { cwd: packageDir });
createReadStream(jsonl).pipe(run.stdin);
let lines = 0;
run.stdout.on('data', (chunk) => {
  for (const byte of chunk) {
    if (byte === 10) lines++;
  }
});
const code = await new Promise((resolveExit) => run.on('close', resolveExit));
const elapsedMs = Number(process.hrtime.bigint() - started) / 1e6;

if (code !== 0) {
  console.error(`run.sh exited ${code}`);
  process.exit(1);
}
if (lines !== 1_000_000) {
  console.error(`expected 1,000,000 output lines, got ${lines}`);
  process.exit(1);
}
console.log(`orders=${lines} elapsed_ms=${elapsedMs.toFixed(0)}`);
if (elapsedMs >= 60_000) {
  console.error('over the 60 s target');
  process.exit(1);
}
