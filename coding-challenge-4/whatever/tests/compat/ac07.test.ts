// AC-07 backward compatibility, through the whole engine.
// Integration gate 1 is open: pricing, merger/distance and dispatch have merged.
import { describe, expect, it } from 'vitest';
import { createEngine } from '../../src/engine.js';
import type { DataSet, Order, QuoteLine } from '../../src/types.js';
import { exampleData } from '../support/data.js';
import { neu, old, order } from '../support/orders.js';

const data = exampleData();

// The example capacity file lists only a few hubs; AC-07 compares addresses, so
// fill every province/region to match the brief's complete-board promise.
const allProvinces = Object.fromEntries(data.provinces.map((p) => [p, 1000] as const));
const allRegions = Object.fromEntries(Object.values(data.regions).map((r) => [r, 1000] as const));
const compatData: DataSet = {
  ...data,
  capacityBoards: data.capacityBoards.map((board) => ({
    ...board,
    motorbike_kg_per_day: { ...allProvinces, ...board.motorbike_kg_per_day },
    truck_kg_per_day: { ...allRegions, ...board.truck_kg_per_day },
  })),
};

/** The quote values AC-07 rule 1 freezes: everything except the dispatch dates. */
const price = (q: QuoteLine) => ({
  status: q.status,
  reason: q.reason,
  lane: q.lane,
  chargeable_g: q.chargeable_g,
  base: q.base,
  surcharge: q.surcharge,
  total: q.total,
  distance_km: q.distance_km,
});

const withoutId = ({ order_id: _id, ...rest }: QuoteLine) => rest;

describe('AC-07 rule 1: old orders keep their price', () => {
  // "Exactly as if there were no mapping": the same data with the merger out of reach.
  const noMerger: DataSet = { ...compatData, mergerDate: '9999-12-31' };
  const phuCuong = old('Bình Dương', 'Thủ Dầu Một', 'Phú Cường');
  const laiThieu = old('Bình Dương', 'Thuận An', 'Lái Thiêu');
  const benNghe = old('Hồ Chí Minh', 'Quận 1', 'Bến Nghé');

  it('prices a pre-merger order the same with and without the mapping (order-0001)', () => {
    const o = order('2025-06-30', phuCuong, benNghe, { order_id: 'order-0001' });
    expect(price(createEngine(compatData).quote(o))).toEqual(price(createEngine(noMerger).quote(o)));
  });

  it('keeps the price of orders that slip past the merger date (orders 0016 and 0017)', () => {
    const run = (d: DataSet) => {
      const engine = createEngine(d);
      return ['order-0016', 'order-0017'].map((id) =>
        engine.quote(order('2025-06-30', phuCuong, laiThieu, { order_id: id, weight_g: 15000 })),
      );
    };
    const withMapping = run(compatData);
    expect(withMapping.map(price)).toEqual(run(noMerger).map(price));
    // Only dispatch looks ahead: the second order is picked up on the merger date.
    expect(withMapping[1]?.pickup_date).toBe(data.mergerDate);
  });
});

describe('AC-07 rule 2: old addresses still work after the merger', () => {
  it.each(
    data.mapping.map((r) => [`${r.old_ward}, ${r.old_province} -> ${r.new_ward}, ${r.new_province}`, r]),
  )('old and new address of a place give the same quote in two fresh runs: %s', (_label, row) => {
    const viaOld = old(row.old_province, row.old_district, row.old_ward);
    const viaNew = neu(row.new_province, row.new_ward);
    const a: Order = order('2025-07-07', viaOld, viaOld, { order_id: 'via-old' });
    const b: Order = order('2025-07-07', viaNew, viaNew, { order_id: 'via-new' });
    // Two runs that start from the same (empty) state, so neither order takes the other's room.
    expect(withoutId(createEngine(compatData).quote(b))).toEqual(
      withoutId(createEngine(compatData).quote(a)),
    );
  });

  it('gives order-0008 the same quote as order-0007', () => {
    const o7 = order(
      '2025-07-07',
      old('Bình Dương', 'Thủ Dầu Một', 'Phú Cường'),
      old('Hồ Chí Minh', 'Quận 1', 'Bến Nghé'),
      { order_id: 'order-0007' },
    );
    const o8 = order('2025-07-07', neu('Hồ Chí Minh', 'Thủ Dầu Một'), neu('Hồ Chí Minh', 'Sài Gòn'), {
      order_id: 'order-0008',
    });
    expect(withoutId(createEngine(compatData).quote(o8))).toEqual(
      withoutId(createEngine(compatData).quote(o7)),
    );
  });
});
