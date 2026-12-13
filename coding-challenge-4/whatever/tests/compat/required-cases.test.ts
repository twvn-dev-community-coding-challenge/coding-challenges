import { describe, expect, it } from 'vitest';
import { createEngine } from '../../src/engine.js';
import type { DataSet } from '../../src/types.js';
import { exampleData } from '../support/data.js';
import { neu, old, order } from '../support/orders.js';

const data = exampleData();

const twoKilogramHub: DataSet = {
  ...data,
  capacityBoards: data.capacityBoards.map((board) =>
    board.effective_from === '2025-06-01'
      ? { ...board, motorbike_kg_per_day: { ...board.motorbike_kg_per_day, 'Hồ Chí Minh': 2 } }
      : board,
  ),
};

const benNghe = old('Hồ Chí Minh', 'Quận 1', 'Bến Nghé');
const benThanh = old('Hồ Chí Minh', 'Quận 1', 'Bến Thành');
const tanPhong = old('Hồ Chí Minh', 'Quận 7', 'Tân Phong');

describe('required case: a hub that fills up', () => {
  it('quotes two 25 kg orders on day 1 and the third on day 2', () => {
    const engine = createEngine(data);
    const quote = (id: string) =>
      engine.quote(order('2025-06-28', benNghe, tanPhong, { order_id: id, weight_g: 25000 }));

    expect([quote('fill-1').pickup_date, quote('fill-2').pickup_date, quote('fill-3').pickup_date]).toEqual([
      '2025-06-28',
      '2025-06-28',
      '2025-06-29',
    ]);
  });
});

describe('required case: a duplicate order', () => {
  it('re-emits the first line for a different body and takes no capacity', () => {
    const engine = createEngine(twoKilogramHub);
    const first = engine.quote(order('2025-06-28', benNghe, benThanh, { order_id: 'dup', weight_g: 1000 }));
    const duplicate = engine.quote(
      order('2025-09-08', neu('Hà Nội', 'Hoàn Kiếm'), neu('Hà Nội', 'Hàng Bạc'), {
        order_id: 'dup',
        weight_g: 9999,
      }),
    );
    const next = engine.quote(
      order('2025-06-28', benNghe, benThanh, { order_id: 'dup-next', weight_g: 1000 }),
    );

    expect(first.lane).toBe('LOCAL');
    expect(first.pickup_date).toBe('2025-06-28');
    expect(duplicate).toEqual({ ...first, duplicate: true });
    expect(next.pickup_date).toBe('2025-06-28');
  });
});

describe('required case: a route that is not the direct road', () => {
  it('uses Bình Phước -> Bình Dương -> Đồng Nai (110 km, not the 120 km direct road)', () => {
    const engine = createEngine(data);
    const quote = engine.quote(
      order('2025-09-08', neu('Đồng Nai', 'Bình Phước'), neu('Đồng Nai', 'Trấn Biên'), {
        order_id: 'indirect',
        weight_g: 1000,
      }),
    );

    expect(quote.distance_km).toBe(110);
    expect(quote.promised_date).toBe('2025-09-09');
  });
});

describe('robustness: a missing hub does not stop the stream', () => {
  it('rejects the order', () => {
    const engine = createEngine(data);
    const quote = engine.quote(
      order(
        '2025-06-30',
        old('Kiên Giang', 'Phú Quốc', 'Dương Đông'),
        old('Kiên Giang', 'Phú Quốc', 'Dương Đông'),
        {
          order_id: 'missing-hub',
          weight_g: 1000,
        },
      ),
    );

    expect(quote.status).toBe('rejected');
    expect(quote.reason).toBe('TOO_HEAVY');
  });
});
