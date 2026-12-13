import { describe, expect, it } from 'vitest';
import { chooseVehicle, type VehicleChoice } from '../../src/distance/vehicle.js';
import type { Checked, DataSet, ResolvedAddress } from '../../src/types.js';
import { exampleData } from '../support/data.js';

const data = exampleData();

/** Only the depot matters to the distance rule; the rest is filler. */
const at = (depot: string): ResolvedAddress => ({ province: depot, region: 'Nam', localityKey: '', depot });

const value = (r: Checked<VehicleChoice>) => {
  if (!r.ok) throw new Error(`expected a vehicle, got ${r.reason}`);
  return r.value;
};

describe('chooseVehicle before the distance date', () => {
  it("keeps the lane's vehicle with no distance and no extra days (order-0018 dated 08-31)", () => {
    expect(
      value(chooseVehicle('SAME_REGION', at('Đồng Nai'), at('Hồ Chí Minh'), '2025-08-31', data)),
    ).toEqual({
      vehicle: 'truck',
      distance_km: null,
      extra_days: 0,
    });
  });

  it('does not reject a pair with no route', () => {
    const r = chooseVehicle('CROSS_REGION', at('Kiên Giang'), at('Hà Nội'), '2025-08-31', data);
    expect(value(r)).toEqual({ vehicle: 'truck', distance_km: null, extra_days: 0 });
  });
});

describe('chooseVehicle from the distance date', () => {
  it('takes the motorbike up to motorbike_max_km (order-0018: 35 km)', () => {
    expect(
      value(chooseVehicle('SAME_REGION', at('Đồng Nai'), at('Hồ Chí Minh'), '2025-09-08', data)),
    ).toEqual({
      vehicle: 'motorbike',
      distance_km: 35,
      extra_days: 0,
    });
  });

  it('takes the truck beyond it, even in a motorbike lane (order-0019: 70 km)', () => {
    expect(value(chooseVehicle('SAME_PROVINCE', at('Quảng Nam'), at('Đà Nẵng'), '2025-09-08', data))).toEqual(
      {
        vehicle: 'truck',
        distance_km: 70,
        extra_days: 0,
      },
    );
  });

  it('measures the shortest route, not the direct road (order-0020: 110 km)', () => {
    const r = value(chooseVehicle('SAME_PROVINCE', at('Bình Phước'), at('Đồng Nai'), '2025-09-08', data));
    expect(r).toEqual({ vehicle: 'truck', distance_km: 110, extra_days: 0 });
  });

  it('adds one day per full extra_day_km (order-0021: 1,630 km, 3 days)', () => {
    const r = value(chooseVehicle('CROSS_REGION', at('Hà Nội'), at('Hồ Chí Minh'), '2025-09-08', data));
    expect(r).toEqual({ vehicle: 'truck', distance_km: 1630, extra_days: 3 });
  });

  it('rejects a pair with no route with NO_ROUTE (order-0022)', () => {
    const r = chooseVehicle('SAME_REGION', at('Kiên Giang'), at('Hồ Chí Minh'), '2025-09-08', data);
    expect(r).toEqual({ ok: false, reason: 'NO_ROUTE' });
  });

  it('gives 0 km by motorbike for the same depot, even one missing from roads.json', () => {
    const r = value(chooseVehicle('SAME_PROVINCE', at('Kiên Giang'), at('Kiên Giang'), '2025-09-08', data));
    expect(r).toEqual({ vehicle: 'motorbike', distance_km: 0, extra_days: 0 });
  });

  it('starts on the distance date itself, read from the data', () => {
    const r = value(chooseVehicle('SAME_REGION', at('Đồng Nai'), at('Hồ Chí Minh'), data.distanceDate, data));
    expect(r.distance_km).toBe(35);
  });
});

describe('chooseVehicle reads every setting from the data', () => {
  it('follows motorbike_max_km', () => {
    const wider: DataSet = { ...data, roads: { ...data.roads, motorbike_max_km: 80 } };
    const r = value(chooseVehicle('SAME_PROVINCE', at('Quảng Nam'), at('Đà Nẵng'), '2025-09-08', wider));
    expect(r.vehicle).toBe('motorbike');
  });

  it('follows extra_day_km', () => {
    const shorter: DataSet = { ...data, roads: { ...data.roads, extra_day_km: 100 } };
    const r = value(chooseVehicle('SAME_PROVINCE', at('Bình Phước'), at('Đồng Nai'), '2025-09-08', shorter));
    expect(r.extra_days).toBe(1);
  });

  it('follows the distance date', () => {
    const later: DataSet = { ...data, distanceDate: '2025-10-01' };
    const r = value(chooseVehicle('SAME_REGION', at('Đồng Nai'), at('Hồ Chí Minh'), '2025-09-08', later));
    expect(r).toEqual({ vehicle: 'truck', distance_km: null, extra_days: 0 });
  });
});

describe('chooseVehicle with decimal road lengths', () => {
  // 1.1 + 2.2 is 3.3000000000000003 in floating point.
  const decimal: DataSet = {
    ...data,
    roads: {
      ...data.roads,
      motorbike_max_km: 3.3,
      extra_day_km: 3.3,
      roads: [
        { from: 'Bình Phước', to: 'Bình Dương', km: 1.1 },
        { from: 'Bình Dương', to: 'Đồng Nai', km: 2.2 },
      ],
    },
  };

  it('takes the motorbike at exactly motorbike_max_km, with a clean distance', () => {
    const r = value(chooseVehicle('SAME_REGION', at('Bình Phước'), at('Đồng Nai'), '2025-09-08', decimal));
    expect(r).toMatchObject({ vehicle: 'motorbike', distance_km: 3.3 });
  });

  it('adds the day at exactly extra_day_km, though 0.1 + 0.7 is 0.7999999999999999 in floating point', () => {
    const short: DataSet = {
      ...data,
      roads: {
        ...data.roads,
        extra_day_km: 0.8,
        roads: [
          { from: 'Bình Phước', to: 'Bình Dương', km: 0.1 },
          { from: 'Bình Dương', to: 'Đồng Nai', km: 0.7 },
        ],
      },
    };
    const r = value(chooseVehicle('SAME_REGION', at('Bình Phước'), at('Đồng Nai'), '2025-09-08', short));
    expect(r).toMatchObject({ distance_km: 0.8, extra_days: 1 });
  });
});
