// Shared shapes. Frozen after kickoff: a change here needs a PR the other two approve.

/** A calendar date as `YYYY-MM-DD`. ISO dates compare correctly as strings. */
export type IsoDate = string;

// ---------------------------------------------------------------------------
// Input (brief 2.7)
// ---------------------------------------------------------------------------

/** An address as the shop sent it. No district (absent, null or empty) means the new format. */
export interface Address {
  province: string;
  district?: string | null;
  ward?: string | null;
}

/**
 * One input line. `order_id`, `created_at`, `from` and `to` are always right.
 * Nothing is promised about weight and dimensions, so they stay `unknown` until
 * pricing/validate.ts checks them.
 */
export interface Order {
  order_id: string;
  created_at: IsoDate;
  from: Address;
  to: Address;
  weight_g?: unknown;
  length_cm?: unknown;
  width_cm?: unknown;
  height_cm?: unknown;
}

// ---------------------------------------------------------------------------
// Domain values
// ---------------------------------------------------------------------------

export type Lane = 'LOCAL' | 'SAME_PROVINCE' | 'SAME_REGION' | 'CROSS_REGION';

/** Vehicle names are keys of `fees.json` -> `fuel`, so they are data, not a closed union. */
export type Vehicle = string;

/** Rejection reasons, listed in the order the checks run (brief 2.2 step 5, 2.4, 2.5, 2.3). */
export const REASONS = [
  'NO_PRICE_BOARD',
  'UNKNOWN_PROVINCE',
  'MISSING_DISTRICT',
  'BAD_WEIGHT',
  'BAD_DIMENSIONS',
  'UNKNOWN_WARD',
  'UNKNOWN_NEW_ADDRESS',
  'NO_ROUTE',
  'TOO_HEAVY',
] as const;
export type Reason = (typeof REASONS)[number];

/**
 * An address after the merger step. Pricing, distance and dispatch read only this.
 * Before the merger date it is the old address as given; from the merger date it is the new one.
 */
export interface ResolvedAddress {
  /** Canonical province name from the data (new province from the merger date on). */
  province: string;
  /** Region of `province`, from regions.json. */
  region: string;
  /** What LOCAL compares: the normalised district before the merger, the normalised ward from it. */
  localityKey: string;
  /** Old province this address is served from, for the distance rule (brief 2.5 rule 1). */
  depot: string;
}

/** Result of a step that may reject the order. */
export type Checked<T> = { ok: true; value: T } | { ok: false; reason: Reason };

export const ok = <T>(value: T): Checked<T> => ({ ok: true, value });
export const reject = <T = never>(reason: Reason): Checked<T> => ({ ok: false, reason });

// ---------------------------------------------------------------------------
// Output (brief 2.7). Key order here is the print order.
// ---------------------------------------------------------------------------

export interface QuoteLine {
  order_id: string;
  status: 'quoted' | 'rejected';
  lane: Lane | null;
  chargeable_g: number | null;
  base: number | null;
  surcharge: number | null;
  total: number | null;
  distance_km: number | null;
  pickup_date: IsoDate | null;
  promised_date: IsoDate | null;
  duplicate: boolean;
  reason: Reason | null;
}

export interface QuoteValues {
  lane: Lane;
  chargeable_g: number;
  base: number;
  surcharge: number;
  total: number;
  distance_km: number | null;
  pickup_date: IsoDate;
  promised_date: IsoDate;
}

export function quoted(order_id: string, v: QuoteValues): QuoteLine {
  return {
    order_id,
    status: 'quoted',
    lane: v.lane,
    chargeable_g: v.chargeable_g,
    base: v.base,
    surcharge: v.surcharge,
    total: v.total,
    distance_km: v.distance_km,
    pickup_date: v.pickup_date,
    promised_date: v.promised_date,
    duplicate: false,
    reason: null,
  };
}

export function rejected(order_id: string, reason: Reason): QuoteLine {
  return {
    order_id,
    status: 'rejected',
    lane: null,
    chargeable_g: null,
    base: null,
    surcharge: null,
    total: null,
    distance_km: null,
    pickup_date: null,
    promised_date: null,
    duplicate: false,
    reason,
  };
}

// ---------------------------------------------------------------------------
// Data files (brief 2.1). Shapes are fixed; values come from the judges' folder.
// ---------------------------------------------------------------------------

export interface LaneFee {
  first_block: number;
  per_extra_block: number;
  vehicle: Vehicle;
  transit_days: number;
}

export interface FuelSetting {
  /** Key into each fuel board, e.g. "petrol" or "diesel". */
  type: string;
  reference_price: number;
}

/** fees.json */
export interface FeesFile {
  first_block_g: number;
  extra_block_g: number;
  lanes: Record<Lane, LaneFee>;
  fuel: Record<Vehicle, FuelSetting>;
  surcharge_percent_per_step: number;
  cap_percent: number;
}

/** provinces.json: the 63 old province names; the 34 new ones are among them. */
export type ProvincesFile = string[];

/** regions.json: province name -> region name. */
export type RegionsFile = Record<string, string>;

/** Anything that applies from its date until the next one. */
export interface Board {
  effective_from: IsoDate;
}

/** One entry of fuel-prices.json. Prices are keyed by `FuelSetting.type`. */
export interface FuelBoard extends Board {
  [fuelType: string]: number | string;
}

/** One entry of capacity.json. A motorbike hub is a province, a truck hub is a region. */
export interface CapacityBoard extends Board {
  motorbike_kg_per_day: Record<string, number>;
  truck_kg_per_day: Record<string, number>;
}

/** One row of mapping.csv. */
export interface MappingRow {
  old_province: string;
  old_district: string;
  old_ward: string;
  new_province: string;
  new_ward: string;
  effective_from: IsoDate;
}

export interface Road {
  from: string;
  to: string;
  km: number;
}

/** roads.json */
export interface RoadsFile extends Board {
  motorbike_max_km: number;
  extra_day_km: number;
  roads: Road[];
}

/** Everything in the data folder, loaded once (src/data/load.ts). */
export interface DataSet {
  fees: FeesFile;
  provinces: ProvincesFile;
  regions: RegionsFile;
  /** normalise(name) -> canonical province name, for every name in provinces.json. */
  provinceByKey: ReadonlyMap<string, string>;
  /** Sorted by effective_from, oldest first. */
  fuelBoards: readonly FuelBoard[];
  /** Sorted by effective_from, oldest first. */
  capacityBoards: readonly CapacityBoard[];
  mapping: readonly MappingRow[];
  /** The one effective_from of mapping.csv. */
  mergerDate: IsoDate;
  roads: RoadsFile;
  /** roads.json effective_from: the day the distance rule starts. */
  distanceDate: IsoDate;
}
