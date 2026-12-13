// The fixed pipeline. Frozen after kickoff: owners change their own modules, not this order.
//
//   0 duplicate?          service/dedupe       C   AC-08
//   1 input checks        pricing/validate     A   AC-04   NO_PRICE_BOARD .. BAD_DIMENSIONS
//   2 mapping checks      merger/convert       B   AC-06   UNKNOWN_WARD, UNKNOWN_NEW_ADDRESS
//   3 lane                pricing/lane         A   AC-01
//   4 chargeable weight   pricing/fee          A   AC-02
//   5 vehicle + distance  distance/vehicle     B   AC-10   NO_ROUTE
//   6 base, surcharge,    pricing/fee, fuel    A   AC-02, AC-03
//     total
//   7 dispatch            dispatch/capacity    C   AC-05   TOO_HEAVY (last check)
//
// The order of 1, 2, 5, 7 is the brief's check order, so the first failure names the reason.
import { createLedger, dispatch, type CapacityLedger } from './dispatch/capacity.js';
import { chooseVehicle } from './distance/vehicle.js';
import { resolveAddresses } from './merger/convert.js';
import { baseFee, chargeableWeight } from './pricing/fee.js';
import { surcharge, total } from './pricing/fuel.js';
import { laneOf } from './pricing/lane.js';
import { validateInput } from './pricing/validate.js';
import { createDedupeStore, type DedupeStore } from './service/dedupe.js';
import { quoted, rejected, type DataSet, type Order, type QuoteLine } from './types.js';

/** State of one run: it starts empty and only grows, in order of arrival. */
export interface RunState {
  seen: DedupeStore;
  ledger: CapacityLedger;
}

export function createRunState(data: DataSet): RunState {
  return { seen: createDedupeStore(), ledger: createLedger(data) };
}

export interface Engine {
  quote(order: Order): QuoteLine;
}

export function createEngine(data: DataSet, state: RunState = createRunState(data)): Engine {
  return {
    quote(order) {
      const first = state.seen.get(order.order_id);
      if (first) return { ...first, duplicate: true };
      const line = price(order, data, state);
      state.seen.remember(line);
      return line;
    },
  };
}

function price(order: Order, data: DataSet, state: RunState): QuoteLine {
  const id = order.order_id;

  const invalid = validateInput(order, data);
  if (invalid) return rejected(id, invalid);

  const pair = resolveAddresses(order, data);
  if (!pair.ok) return rejected(id, pair.reason);
  const { from, to } = pair.value;

  const lane = laneOf(from, to);
  const chargeable_g = chargeableWeight(order);

  const choice = chooseVehicle(lane, from, to, order.created_at, data);
  if (!choice.ok) return rejected(id, choice.reason);
  const { vehicle, distance_km, extra_days } = choice.value;

  const base = baseFee(lane, chargeable_g, data.fees);
  const fuel = surcharge(base, vehicle, order.created_at, data);
  const sum = total(base, fuel);

  const sent = dispatch(
    state.ledger,
    {
      origin: from,
      vehicle,
      chargeable_g,
      created_at: order.created_at,
      transit_days: data.fees.lanes[lane].transit_days,
      extra_days,
    },
    data,
  );
  if (!sent.ok) return rejected(id, sent.reason);

  return quoted(id, {
    lane,
    chargeable_g,
    base,
    surcharge: fuel,
    total: sum,
    distance_km,
    pickup_date: sent.value.pickup_date,
    promised_date: sent.value.promised_date,
  });
}
