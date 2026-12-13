import { describe, expect, it } from 'vitest';
import { laneOf } from '../../src/pricing/lane.js';
import type { ResolvedAddress } from '../../src/types.js';

const at = (province: string, region: string, localityKey: string, depot = province): ResolvedAddress => ({
  province,
  region,
  localityKey,
  depot,
});

describe('laneOf (AC-01)', () => {
  const from = at('Hồ Chí Minh', 'Nam', '1');

  it.each([
    ['LOCAL', at('Hồ Chí Minh', 'Nam', '1')],
    ['SAME_PROVINCE', at('Hồ Chí Minh', 'Nam', '7')],
    ['SAME_REGION', at('Bình Dương', 'Nam', 'thủ dầu một')],
    ['CROSS_REGION', at('Hà Nội', 'Bắc', 'hoàn kiếm')],
  ] as const)('%s', (lane, to) => {
    expect(laneOf(from, to)).toBe(lane);
    expect(laneOf(to, from)).toBe(lane);
  });

  it('is not LOCAL when two provinces share a district name', () => {
    expect(laneOf(from, at('Bình Dương', 'Nam', '1'))).toBe('SAME_REGION');
    expect(laneOf(from, at('Hà Nội', 'Bắc', '1'))).toBe('CROSS_REGION');
  });

  it('ignores the depot: that is for distance, not for the lane', () => {
    expect(laneOf(from, at('Hồ Chí Minh', 'Nam', '1', 'Bình Dương'))).toBe('LOCAL');
  });
});
