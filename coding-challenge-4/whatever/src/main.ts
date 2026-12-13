// Owner: C (Dispatch and Service). Streams stdin to stdout, one JSON line each way.
// Minimal version so run.sh works end to end; C owns buffering and the 1M-order tuning.
import { createInterface } from 'node:readline';
import { loadData } from './data/load.js';
import { createEngine } from './engine.js';
import type { Order } from './types.js';

const dataDirectory = process.argv[2] ?? './data';
const engine = createEngine(loadData(dataDirectory));

const inputLines = createInterface({ input: process.stdin, crlfDelay: Infinity });
const outputBatch: string[] = [];
const flushOutput = () => {
  if (outputBatch.length === 0) return;
  process.stdout.write(outputBatch.join('\n') + '\n');
  outputBatch.length = 0;
};

try {
  for await (const inputLine of inputLines) {
    if (inputLine.trim() === '') continue;
    const order = JSON.parse(inputLine) as Order;
    outputBatch.push(JSON.stringify(engine.quote(order)));
    if (outputBatch.length >= 1000) flushOutput();
  }
} finally {
  flushOutput();
}
