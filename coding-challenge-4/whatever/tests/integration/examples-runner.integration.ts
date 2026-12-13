import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const PACKAGE = join(import.meta.dirname, '../..');
const DATA = join(PACKAGE, '../data');
const DATA_FILES = [
  'fees.json',
  'provinces.json',
  'regions.json',
  'fuel-prices.json',
  'capacity.json',
  'mapping.csv',
  'roads.json',
];

const runExamples = (args: string[]) =>
  spawnSync('node', ['scripts/examples.mjs', ...args], { cwd: PACKAGE, encoding: 'utf8' });

describe('worked-examples runner', () => {
  it('matches all 22 orders through run.sh', () => {
    const result = runExamples([]);
    expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
  }, 30_000);

  it('matches a second data set with different fee values', () => {
    const alt = mkdtempSync(join(tmpdir(), 'whatever-alt-'));
    try {
      for (const file of DATA_FILES) copyFileSync(join(DATA, file), join(alt, file));

      const fees = JSON.parse(readFileSync(join(alt, 'fees.json'), 'utf8'));
      fees.lanes.LOCAL.first_block = 20000;
      writeFileSync(join(alt, 'fees.json'), JSON.stringify(fees));

      const order = {
        order_id: 'alt-1',
        created_at: '2025-07-07',
        weight_g: 800,
        from: { ward: 'Tân Phong', district: 'Quận 7', province: 'Hồ Chí Minh' },
        to: { ward: 'Tân Quy', district: 'Quận 7', province: 'Hồ Chí Minh' },
      };
      const expected = {
        order_id: 'alt-1',
        status: 'quoted',
        lane: 'LOCAL',
        chargeable_g: 800,
        base: 20000,
        surcharge: 0,
        total: 20000,
        distance_km: null,
        pickup_date: '2025-07-07',
        promised_date: '2025-07-07',
        duplicate: false,
        reason: null,
      };
      writeFileSync(
        join(alt, 'examples.json'),
        JSON.stringify([{ name: 'alt-local', orders: [order], expected: [expected] }]),
      );

      const result = runExamples(['--examples', join(alt, 'examples.json'), '--data', alt]);
      expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
    } finally {
      rmSync(alt, { recursive: true, force: true });
    }
  }, 30_000);
});
