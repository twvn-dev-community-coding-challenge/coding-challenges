import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const PACKAGE = join(import.meta.dirname, '../..');

const input =
  JSON.stringify({
    order_id: 'valid-local',
    created_at: '2025-06-30',
    weight_g: 800,
    from: { ward: 'Bến Nghé', district: 'Quận 1', province: 'Hồ Chí Minh' },
    to: { ward: 'Bến Thành', district: 'Quận 1', province: 'Hồ Chí Minh' },
  }) +
  '\n' +
  JSON.stringify({
    order_id: 'missing-hub',
    created_at: '2025-06-30',
    weight_g: 1000,
    from: { ward: 'Dương Đông', district: 'Phú Quốc', province: 'Kiên Giang' },
    to: { ward: 'Dương Đông', district: 'Phú Quốc', province: 'Kiên Giang' },
  }) +
  '\n';

describe('run.sh stream robustness', () => {
  it('keeps quoting after a missing-hub order and uses ../data by default', () => {
    const result = spawnSync('bash', ['run.sh'], { cwd: PACKAGE, input, encoding: 'utf8' });
    expect(result.status, result.stderr).toBe(0);

    const lines = result.stdout
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line));
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatchObject({ order_id: 'valid-local', status: 'quoted' });
    expect(lines[1]).toMatchObject({ order_id: 'missing-hub', status: 'rejected', reason: 'TOO_HEAVY' });
  }, 30_000);
});
