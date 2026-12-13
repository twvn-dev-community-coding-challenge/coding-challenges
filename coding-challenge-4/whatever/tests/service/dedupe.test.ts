import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadData } from '../../src/data/load.js';
import { createEngine, createRunState } from '../../src/engine.js';
import { createDedupeStore } from '../../src/service/dedupe.js';
import { quoted, rejected, type Order, type QuoteLine } from '../../src/types.js';

const DATA = join(import.meta.dirname, '../../../data');

const sampleQuote = (orderId: string, total = 36000): QuoteLine =>
  quoted(orderId, {
    lane: 'SAME_REGION',
    chargeable_g: 1500,
    base: 35000,
    surcharge: 1050,
    total,
    distance_km: null,
    pickup_date: '2025-06-30',
    promised_date: '2025-07-02',
  });

describe('dedupe store', () => {
  it('has no line before an order is remembered', () => {
    const store = createDedupeStore();
    expect(store.get('order-1')).toBeUndefined();
  });

  it('returns the line it remembered', () => {
    const store = createDedupeStore();
    const line = sampleQuote('order-1');
    store.remember(line);
    expect(store.get('order-1')).toBe(line);
  });

  it('keeps the first line when the same order_id is remembered again', () => {
    const store = createDedupeStore();
    const first = sampleQuote('order-1');
    store.remember(first);
    store.remember(rejected('order-1', 'TOO_HEAVY'));
    expect(store.get('order-1')).toBe(first);
  });

  it('remembers a rejected first line too', () => {
    const store = createDedupeStore();
    const line = rejected('order-2', 'TOO_HEAVY');
    store.remember(line);
    expect(store.get('order-2')).toBe(line);
  });

  it('keeps different order_ids independent', () => {
    const store = createDedupeStore();
    const firstLine = sampleQuote('order-a');
    const secondLine = sampleQuote('order-b', 15000);
    store.remember(firstLine);
    store.remember(secondLine);
    expect(store.get('order-a')).toBe(firstLine);
    expect(store.get('order-b')).toBe(secondLine);
  });
});

describe('engine duplicate handling (AC-08)', () => {
  it('prints the remembered first line again with duplicate: true, without pricing again', () => {
    const data = loadData(DATA);
    const state = createRunState(data);
    const first = sampleQuote('order-dup');
    state.seen.remember(first);

    const engine = createEngine(data, state);
    const order: Order = {
      order_id: 'order-dup',
      created_at: '2025-06-30',
      from: { province: 'Bình Dương' },
      to: { province: 'Hồ Chí Minh' },
    };

    // The pricing stubs still throw, so a passing call proves the duplicate path
    // returns before pricing and dispatch: a duplicate takes no capacity.
    expect(engine.quote(order)).toEqual({ ...first, duplicate: true });
  });

  it('re-emits a rejected first line with duplicate: true', () => {
    const data = loadData(DATA);
    const state = createRunState(data);
    const first = rejected('order-dup-rejected', 'TOO_HEAVY');
    state.seen.remember(first);

    const engine = createEngine(data, state);
    const order: Order = {
      order_id: 'order-dup-rejected',
      created_at: '2025-06-30',
      from: { province: 'Bình Dương' },
      to: { province: 'Hồ Chí Minh' },
    };

    expect(engine.quote(order)).toEqual({ ...first, duplicate: true });
  });

  it('keeps the first line when a repeated order_id has different contents', () => {
    const data = loadData(DATA);
    const state = createRunState(data);
    const first = sampleQuote('order-dup-different');
    state.seen.remember(first);

    const engine = createEngine(data, state);
    const order: Order = {
      order_id: 'order-dup-different',
      created_at: '2025-09-08',
      weight_g: 999999,
      from: { province: 'Hà Nội' },
      to: { province: 'Cà Mau' },
    };

    expect(engine.quote(order)).toEqual({ ...first, duplicate: true });
  });
});
