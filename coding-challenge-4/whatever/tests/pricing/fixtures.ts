// Made-up settings, deliberately different from ../data: a value hard-coded from the
// example files would fail these tests.
import { normalise } from '../../src/core/normalise.js';
import type { DataSet, FeesFile, Order } from '../../src/types.js';

export const FEES: FeesFile = {
  first_block_g: 2000,
  extra_block_g: 300,
  lanes: {
    LOCAL: { first_block: 11000, per_extra_block: 1000, vehicle: 'motorbike', transit_days: 0 },
    SAME_PROVINCE: { first_block: 12000, per_extra_block: 2000, vehicle: 'motorbike', transit_days: 1 },
    SAME_REGION: { first_block: 13000, per_extra_block: 3000, vehicle: 'truck', transit_days: 2 },
    CROSS_REGION: { first_block: 14000, per_extra_block: 4000, vehicle: 'truck', transit_days: 3 },
  },
  fuel: {
    motorbike: { type: 'petrol', reference_price: 10000 },
    truck: { type: 'diesel', reference_price: 8000 },
  },
  surcharge_percent_per_step: 4,
  cap_percent: 10,
};

/** A valid pre-merger order; override what the test is about. */
export function order(overrides: Partial<Order> = {}): Order {
  return {
    order_id: 'o-1',
    created_at: '2025-06-30',
    weight_g: 1500,
    from: { ward: 'Phú Cường', district: 'Thủ Dầu Một', province: 'Bình Dương' },
    to: { ward: 'Bến Nghé', district: 'Quận 1', province: 'Hồ Chí Minh' },
    ...overrides,
  };
}

const REGIONS = { 'Hà Nội': 'Bắc', 'Bình Dương': 'Nam', 'Hồ Chí Minh': 'Nam' };

/** A whole data set in memory; override what the test is about. */
export function dataSet(overrides: Partial<DataSet> = {}): DataSet {
  const provinces = Object.keys(REGIONS);
  return {
    fees: FEES,
    provinces,
    regions: REGIONS,
    provinceByKey: new Map(provinces.map((name) => [normalise(name), name])),
    fuelBoards: [
      { effective_from: '2025-06-10', petrol: 11000, diesel: 8000 },
      { effective_from: '2025-06-20', petrol: 9999, diesel: 10500 },
    ],
    capacityBoards: [],
    mapping: [],
    mergerDate: '2025-07-15',
    roads: { effective_from: '2025-09-15', motorbike_max_km: 50, extra_day_km: 500, roads: [] },
    distanceDate: '2025-09-15',
    ...overrides,
  };
}
