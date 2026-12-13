// Owner: C (Dispatch and Service). AC-05.
import { boardOn } from '../core/boards.js';
import { addDays } from '../core/dates.js';
import { kilogramsToGrams } from '../core/units.js';
import { MOTORBIKE } from '../distance/vehicle.js';
import { createHubResolver, type HubResolver } from './hubs.js';
import {
  ok,
  reject,
  type Checked,
  type DataSet,
  type IsoDate,
  type ResolvedAddress,
  type Vehicle,
} from '../types.js';

export interface DispatchRequest {
  /** Province before the merger is the old one; dispatch maps it to the hub of the pickup day. */
  origin: ResolvedAddress;
  vehicle: Vehicle;
  chargeable_g: number;
  created_at: IsoDate;
  transit_days: number;
  extra_days: number;
}

export interface Dispatched {
  pickup_date: IsoDate;
  promised_date: IsoDate;
}

/** Per hub, per day grams already taken in this run. Opaque to everyone but dispatch. */
export interface CapacityLedger {
  readonly kind: 'capacity-ledger';
}

interface LedgerState {
  readonly gramsTakenByHub: Map<string, Map<IsoDate, number>>;
  readonly resolveHub: HubResolver;
}

const ledgerStates = new WeakMap<CapacityLedger, LedgerState>();

export function createLedger(dataSet: DataSet): CapacityLedger {
  const ledger: CapacityLedger = { kind: 'capacity-ledger' };
  ledgerStates.set(ledger, { gramsTakenByHub: new Map(), resolveHub: createHubResolver(dataSet) });
  return ledger;
}

function ledgerStateOf(ledger: CapacityLedger): LedgerState {
  const state = ledgerStates.get(ledger);
  if (!state) throw new Error('dispatch: capacity ledger was not created by createLedger');
  return state;
}

function capacityGrams(
  hubName: string,
  vehicle: Vehicle,
  pickupDay: IsoDate,
  dataSet: DataSet,
): number | undefined {
  const board = boardOn(dataSet.capacityBoards, pickupDay);
  if (!board) return undefined;
  const kilograms =
    vehicle === MOTORBIKE ? board.motorbike_kg_per_day[hubName] : board.truck_kg_per_day[hubName];
  return kilograms === undefined ? undefined : kilogramsToGrams(kilograms);
}

/** First day from created_at with room at the hub of that day; TOO_HEAVY is the last check. */
export function dispatch(
  ledger: CapacityLedger,
  request: DispatchRequest,
  dataSet: DataSet,
): Checked<Dispatched> {
  const { gramsTakenByHub, resolveHub } = ledgerStateOf(ledger);
  const { origin, vehicle, chargeable_g, created_at, transit_days, extra_days } = request;

  let pickupDay = created_at;
  let pickupHub = resolveHub(origin, vehicle, pickupDay, created_at);
  let dailyCapacityGrams = capacityGrams(pickupHub, vehicle, pickupDay, dataSet);
  if (dailyCapacityGrams === undefined || chargeable_g > dailyCapacityGrams) {
    return reject<Dispatched>('TOO_HEAVY');
  }

  for (;;) {
    let gramsTakenByDay = gramsTakenByHub.get(pickupHub);
    if (!gramsTakenByDay) {
      gramsTakenByDay = new Map<IsoDate, number>();
      gramsTakenByHub.set(pickupHub, gramsTakenByDay);
    }
    const gramsTaken = gramsTakenByDay.get(pickupDay) ?? 0;
    if (gramsTaken + chargeable_g <= dailyCapacityGrams) {
      gramsTakenByDay.set(pickupDay, gramsTaken + chargeable_g);
      return ok({
        pickup_date: pickupDay,
        promised_date: addDays(pickupDay, transit_days + extra_days),
      });
    }
    pickupDay = addDays(pickupDay, 1);
    pickupHub = resolveHub(origin, vehicle, pickupDay, created_at);
    dailyCapacityGrams = capacityGrams(pickupHub, vehicle, pickupDay, dataSet);
    if (dailyCapacityGrams === undefined || chargeable_g > dailyCapacityGrams) {
      return reject<Dispatched>('TOO_HEAVY');
    }
  }
}
