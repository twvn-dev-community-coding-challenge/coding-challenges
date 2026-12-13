// Owner: B (Merger and Distance). AC-10.
import { isOnOrAfter } from '../core/dates.js';
import {
  ok,
  reject,
  type Checked,
  type DataSet,
  type IsoDate,
  type Lane,
  type ResolvedAddress,
  type Vehicle,
} from '../types.js';
import { distanceBetween } from './shortestPath.js';

/**
 * The two vehicles of the distance rule. These are names from the fixed file format
 * (roads.json `motorbike_max_km`, capacity.json `motorbike_kg_per_day` / `truck_kg_per_day`),
 * not data values, so they live here once.
 */
export const MOTORBIKE: Vehicle = 'motorbike';
export const TRUCK: Vehicle = 'truck';

export interface VehicleChoice {
  vehicle: Vehicle;
  /** null before the distance rule starts. */
  distance_km: number | null;
  /** One day per full extra_day_km of the distance; 0 before the rule starts. */
  extra_days: number;
}

/**
 * Before roads.json effective_from: the lane's vehicle, no distance, no extra days.
 * From it: shortest route between depots decides the vehicle; NO_ROUTE when none.
 * The order date decides, whenever the order is picked up (brief 2.5 rule 6).
 */
export function chooseVehicle(
  lane: Lane,
  from: ResolvedAddress,
  to: ResolvedAddress,
  date: IsoDate,
  data: DataSet,
): Checked<VehicleChoice> {
  if (!isOnOrAfter(date, data.distanceDate)) {
    return ok({ vehicle: data.fees.lanes[lane].vehicle, distance_km: null, extra_days: 0 });
  }
  const km = distanceBetween(data, from.depot, to.depot);
  if (km === Infinity) return reject('NO_ROUTE');
  const { motorbike_max_km, extra_day_km } = data.roads;
  return ok({
    vehicle: km <= motorbike_max_km ? MOTORBIKE : TRUCK,
    distance_km: km,
    extra_days: Math.floor(km / extra_day_km),
  });
}
