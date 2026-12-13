// The pricing columns of ../examples/worked-examples.json, without slices B and C.
// What B would hand over (resolved addresses, vehicle) is written out by hand below.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { normalise } from '../../src/core/normalise.js';
import { loadData } from '../../src/data/load.js';
import { baseFee, chargeableWeight } from '../../src/pricing/fee.js';
import { surcharge, total } from '../../src/pricing/fuel.js';
import { laneOf } from '../../src/pricing/lane.js';
import { validateInput } from '../../src/pricing/validate.js';
import type { Address, Order, QuoteLine, ResolvedAddress, Vehicle } from '../../src/types.js';

const BASE = join(import.meta.dirname, '../../..');
const data = loadData(join(BASE, 'data'));
const blocks = JSON.parse(readFileSync(join(BASE, 'examples/worked-examples.json'), 'utf8')) as {
  orders: Order[];
  expected: QuoteLine[];
}[];
const cases = blocks.flatMap((b) => b.orders.map((order, i) => ({ order, expected: b.expected[i]! })));

const at = (province: string, locality: string): ResolvedAddress => ({
  province,
  region: data.regions[province]!,
  localityKey: normalise(locality),
  depot: province,
});

/** Before the merger an address stays as given, and LOCAL compares districts. */
const asGiven = (a: Address) => at(data.provinceByKey.get(normalise(a.province))!, a.district!);

/** From the merger date: new province and new ward, then the vehicle once distance decides it. */
const HCM = 'Hồ Chí Minh';
const AFTER_MERGER: Record<string, [ResolvedAddress, ResolvedAddress, Vehicle?]> = {
  'order-0007': [at(HCM, 'Thủ Dầu Một'), at(HCM, 'Sài Gòn')],
  'order-0008': [at(HCM, 'Thủ Dầu Một'), at(HCM, 'Sài Gòn')],
  'order-0009': [at(HCM, 'Sài Gòn'), at(HCM, 'Bến Thành')],
  'order-0010': [at(HCM, 'Tân Hưng'), at(HCM, 'Tân Hưng')],
  'order-0014': [at(HCM, 'Thủ Dầu Một'), at(HCM, 'Sài Gòn')],
  'order-0018': [at('Đồng Nai', 'Trấn Biên'), at(HCM, 'Sài Gòn'), 'motorbike'],
  'order-0019': [at('Đà Nẵng', 'Hội An'), at('Đà Nẵng', 'Hải Châu'), 'truck'],
  'order-0020': [at('Đồng Nai', 'Bình Phước'), at('Đồng Nai', 'Trấn Biên'), 'truck'],
  'order-0021': [at('Hà Nội', 'Hoàn Kiếm'), at(HCM, 'Sài Gòn'), 'truck'],
};

describe('worked examples, pricing columns', () => {
  const quoted = cases.filter((c) => c.expected.status === 'quoted');

  it('covers all 22 orders, 19 of them quoted', () => {
    expect(cases).toHaveLength(22);
    expect(quoted).toHaveLength(19);
  });

  it.each(quoted)('$order.order_id', ({ order, expected }) => {
    const [from, to, byDistance] = AFTER_MERGER[order.order_id] ?? [asGiven(order.from), asGiven(order.to)];

    expect(validateInput(order, data)).toBeNull();
    const lane = laneOf(from, to);
    const chargeable_g = chargeableWeight(order);
    const base = baseFee(lane, chargeable_g, data.fees);
    const fuel = surcharge(base, byDistance ?? data.fees.lanes[lane].vehicle, order.created_at, data);

    expect({ lane, chargeable_g, base, surcharge: fuel, total: total(base, fuel) }).toEqual({
      lane: expected.lane,
      chargeable_g: expected.chargeable_g,
      base: expected.base,
      surcharge: expected.surcharge,
      total: expected.total,
    });
  });

  it('rejects only order-0004; TOO_HEAVY and NO_ROUTE belong to later steps', () => {
    const reasons = cases
      .filter((c) => c.expected.status === 'rejected')
      .map((c) => validateInput(c.order, data));
    expect(reasons).toEqual(['NO_PRICE_BOARD', null, null]);
  });
});
