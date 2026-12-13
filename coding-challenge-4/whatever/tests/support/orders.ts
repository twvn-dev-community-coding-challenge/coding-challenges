import type { Address, IsoDate, Order } from '../../src/types.js';

/** A valid 1,500 g order between two addresses; tests override only what they need. */
export function order(created_at: IsoDate, from: Address, to: Address, extra: Partial<Order> = {}): Order {
  return { order_id: 'test-order', created_at, weight_g: 1500, from, to, ...extra };
}

/** Old-format address: province, district, ward. */
export const old = (province: string, district: string, ward: string): Address => ({
  province,
  district,
  ward,
});

/** New-format address: province and ward, no district. */
export const neu = (province: string, ward: string): Address => ({ province, ward });
