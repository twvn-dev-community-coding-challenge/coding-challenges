// End-to-end acceptance: every block of worked-examples.json through a fresh
// engine. Deliberately outside `npm test`; run with `npm run test:integration`.
// Red until slices A (pricing) and B (merger/distance) land.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadData } from '../../src/data/load.js';
import { createEngine } from '../../src/engine.js';
import type { Order, QuoteLine } from '../../src/types.js';

interface WorkedExampleBlock {
  name: string;
  orders: Order[];
  expected: QuoteLine[];
}

const BASE = join(import.meta.dirname, '../../..');
const data = loadData(join(BASE, 'data'));
const blocks = JSON.parse(
  readFileSync(join(BASE, 'examples/worked-examples.json'), 'utf8'),
) as WorkedExampleBlock[];

describe('worked examples, end to end', () => {
  it('has 22 orders', () => {
    expect(blocks.reduce((n, block) => n + block.orders.length, 0)).toBe(22);
  });

  it.each(blocks.map((block) => [block.name, block] as const))('%s', (_name, block) => {
    const engine = createEngine(data);
    const actual = block.orders.map((order) => engine.quote(order));
    expect(actual).toEqual(block.expected);
  });
});
