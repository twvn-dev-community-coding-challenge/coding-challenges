// Owner: C (Dispatch and Service). AC-05, AC-06 rule 6.
//
// The hub is where capacity is counted. A motorbike hub is a province and a
// truck hub is a region (brief 2.1). Hubs follow provinces: from the merger date
// a motorbike order uses the hub of its new province, so an old order that slips
// past the merger is picked up from the merged hub while its lane and price stay
// the same. Truck hubs do not change.
import { isOnOrAfter } from '../core/dates.js';
import { MOTORBIKE, TRUCK } from '../distance/vehicle.js';
import { newProvinceOf } from '../merger/mapping.js';
import type { DataSet, IsoDate, ResolvedAddress, Vehicle } from '../types.js';

export type HubResolver = (
  origin: ResolvedAddress,
  vehicle: Vehicle,
  pickupDay: IsoDate,
  createdAt: IsoDate,
) => string;

/**
 * Resolves the hub for `pickupDay`.
 * `createdAt` says whether the address is old format: before the merger the
 * merger step keeps it unchanged, from the merger it converts it.
 */
export function createHubResolver(dataSet: DataSet): HubResolver {
  return (origin, vehicle, pickupDay, createdAt) => {
    if (vehicle === TRUCK) return origin.region;
    if (vehicle !== MOTORBIKE) throw new Error(`unknown vehicle: ${vehicle}`);

    const addressIsOldFormat = !isOnOrAfter(createdAt, dataSet.mergerDate);
    const pickupIsAfterMerger = isOnOrAfter(pickupDay, dataSet.mergerDate);
    if (addressIsOldFormat && pickupIsAfterMerger) {
      return newProvinceOf(dataSet, origin.province);
    }
    return origin.province;
  };
}
