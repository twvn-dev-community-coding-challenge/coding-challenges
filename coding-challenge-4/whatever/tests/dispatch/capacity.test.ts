import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadData } from '../../src/data/load.js';
import {
  createLedger,
  dispatch,
  type Dispatched,
  type DispatchRequest,
} from '../../src/dispatch/capacity.js';
import type { Checked, DataSet, ResolvedAddress } from '../../src/types.js';

const DATA = join(import.meta.dirname, '../../../data');
const data = loadData(DATA);

const fractionalCapacityData: DataSet = {
  ...data,
  capacityBoards: data.capacityBoards.map((board) =>
    board.effective_from === '2025-06-01'
      ? { ...board, motorbike_kg_per_day: { ...board.motorbike_kg_per_day, 'Hồ Chí Minh': 2.01 } }
      : board,
  ),
};

const address = (province: string, region = 'Nam'): ResolvedAddress => ({
  province,
  region,
  localityKey: province.toLowerCase(),
  depot: province,
});

const hoChiMinh = address('Hồ Chí Minh');
const binhDuong = address('Bình Dương');
const dongNai = address('Đồng Nai');

const order = (over: Partial<DispatchRequest> = {}): DispatchRequest => ({
  origin: hoChiMinh,
  vehicle: 'motorbike',
  chargeable_g: 1000,
  created_at: '2025-06-28',
  transit_days: 1,
  extra_days: 0,
  ...over,
});

const sent = (result: Checked<Dispatched>): Dispatched => {
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(`unexpected rejection: ${result.reason}`);
  return result.value;
};

describe('dispatch capacity ledger (AC-05)', () => {
  it('picks the order day when the hub has room and adds transit days', () => {
    const out = sent(dispatch(createLedger(data), order({ chargeable_g: 25000 }), data));
    expect(out).toEqual({ pickup_date: '2025-06-28', promised_date: '2025-06-29' });
  });

  it('lets a day fill exactly, then rolls the next order to the next day', () => {
    const ledger = createLedger(data);
    expect(sent(dispatch(ledger, order({ chargeable_g: 30000 }), data)).pickup_date).toBe('2025-06-28');
    expect(sent(dispatch(ledger, order({ chargeable_g: 30000 }), data)).pickup_date).toBe('2025-06-28');
    const rolled = sent(dispatch(ledger, order({ chargeable_g: 1000 }), data));
    expect(rolled).toEqual({ pickup_date: '2025-06-29', promised_date: '2025-06-30' });
  });

  it('rejects TOO_HEAVY on the order date, and a rejection takes no room', () => {
    const ledger = createLedger(data);
    const rejected = dispatch(
      ledger,
      order({ origin: binhDuong, chargeable_g: 25000, created_at: '2025-06-30' }),
      data,
    );
    expect(rejected).toEqual({ ok: false, reason: 'TOO_HEAVY' });

    const exact = sent(
      dispatch(ledger, order({ origin: binhDuong, chargeable_g: 20000, created_at: '2025-06-30' }), data),
    );
    expect(exact.pickup_date).toBe('2025-06-30');
  });

  it('moves a slipping old order to the merged province hub on the pickup day (AC-06 rule 6)', () => {
    const ledger = createLedger(data);
    const first = sent(
      dispatch(ledger, order({ origin: binhDuong, chargeable_g: 15000, created_at: '2025-06-30' }), data),
    );
    expect(first.pickup_date).toBe('2025-06-30');

    const slipped = sent(
      dispatch(ledger, order({ origin: binhDuong, chargeable_g: 15000, created_at: '2025-06-30' }), data),
    );
    expect(slipped).toEqual({ pickup_date: '2025-07-01', promised_date: '2025-07-02' });
  });

  it('uses the region for a truck hub and keeps it across the merger', () => {
    const ledger = createLedger(data);
    const first = sent(
      dispatch(
        ledger,
        order({
          origin: binhDuong,
          vehicle: 'truck',
          chargeable_g: 100000,
          created_at: '2025-06-30',
          transit_days: 2,
        }),
        data,
      ),
    );
    expect(first.pickup_date).toBe('2025-06-30');

    const slipped = sent(
      dispatch(
        ledger,
        order({
          origin: binhDuong,
          vehicle: 'truck',
          chargeable_g: 1000,
          created_at: '2025-06-30',
          transit_days: 2,
        }),
        data,
      ),
    );
    expect(slipped.pickup_date).toBe('2025-07-01');
  });

  it('adds extra distance days to the promised date', () => {
    const out = sent(
      dispatch(createLedger(data), order({ created_at: '2025-09-08', transit_days: 2, extra_days: 1 }), data),
    );
    expect(out.promised_date).toBe('2025-09-11');
  });

  it('counts capacity per hub, not across hubs', () => {
    const ledger = createLedger(data);
    sent(dispatch(ledger, order({ origin: hoChiMinh, chargeable_g: 60000 }), data));
    const other = sent(dispatch(ledger, order({ origin: dongNai, chargeable_g: 40000 }), data));
    expect(other.pickup_date).toBe('2025-06-28');
  });

  it('treats a fractional-kg capacity as whole grams without float drift', () => {
    const exact = sent(
      dispatch(createLedger(fractionalCapacityData), order({ chargeable_g: 2010 }), fractionalCapacityData),
    );
    expect(exact.pickup_date).toBe('2025-06-28');

    const over = dispatch(
      createLedger(fractionalCapacityData),
      order({ chargeable_g: 2011 }),
      fractionalCapacityData,
    );
    expect(over).toEqual({ ok: false, reason: 'TOO_HEAVY' });
  });

  it('rejects an order whose hub has no capacity instead of throwing', () => {
    const result = dispatch(
      createLedger(data),
      order({ origin: address('Kiên Giang'), chargeable_g: 1000, created_at: '2025-06-30' }),
      data,
    );
    expect(result).toEqual({ ok: false, reason: 'TOO_HEAVY' });
  });

  it('rejects instead of looping when a later board cannot fit the order', () => {
    const baseBoard = data.capacityBoards[0]!;
    const shrinking: DataSet = {
      ...data,
      capacityBoards: [
        {
          ...baseBoard,
          effective_from: '2025-06-01',
          motorbike_kg_per_day: { ...baseBoard.motorbike_kg_per_day, 'Hồ Chí Minh': 1 },
        },
        {
          ...baseBoard,
          effective_from: '2025-06-29',
          motorbike_kg_per_day: { ...baseBoard.motorbike_kg_per_day, 'Hồ Chí Minh': 0 },
        },
      ],
    };
    const ledger = createLedger(shrinking);
    sent(dispatch(ledger, order({ chargeable_g: 1000 }), shrinking));
    expect(dispatch(ledger, order({ chargeable_g: 1000 }), shrinking)).toEqual({
      ok: false,
      reason: 'TOO_HEAVY',
    });
  });
});
