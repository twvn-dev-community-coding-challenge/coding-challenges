// Owner: B (Merger and Distance). AC-06, AC-07.
import { hasDistrict } from '../core/address.js';
import { isOnOrAfter } from '../core/dates.js';
import { normalise } from '../core/normalise.js';
import { indexMapping, type MappingEntry, type MappingIndex } from './mapping.js';
import {
  ok,
  reject,
  type Address,
  type Checked,
  type DataSet,
  type Order,
  type ResolvedAddress,
} from '../types.js';

export interface ResolvedPair {
  from: ResolvedAddress;
  to: ResolvedAddress;
}

/**
 * Before the merger date: keep the old addresses (no conversion), locality = district.
 * From the merger date: convert both to the new format, locality = ward.
 * Rejects UNKNOWN_WARD / UNKNOWN_NEW_ADDRESS, checking `from` before `to`.
 */
export function resolveAddresses(order: Order, data: DataSet): Checked<ResolvedPair> {
  if (!isOnOrAfter(order.created_at, data.mergerDate)) {
    // Old orders keep their price (AC-07 rule 1): the mapping is never read.
    const from = beforeMerger(order.from, data);
    if (!from.ok) return from;
    const to = beforeMerger(order.to, data);
    if (!to.ok) return to;
    return ok({ from: from.value, to: to.value });
  }
  const index = indexMapping(data);
  // Mapping checks: `from` first, then `to` (brief 2.4 rule 5).
  const from = afterMerger(order.from, index, data);
  if (!from.ok) return from;
  const to = afterMerger(order.to, index, data);
  if (!to.ok) return to;
  return ok({ from: from.value, to: to.value });
}

function afterMerger(address: Address, index: MappingIndex, data: DataSet): Checked<ResolvedAddress> {
  // An address with a district is in the old format; with none (absent or empty) the new one.
  if (hasDistrict(address)) {
    const entry = index.findOld(address.province, address.district ?? '', address.ward ?? '');
    return fromEntry(entry, data) ?? reject('UNKNOWN_WARD');
  }
  const entry = index.findNew(address.province, address.ward ?? '');
  return fromEntry(entry, data) ?? reject('UNKNOWN_NEW_ADDRESS');
}

/**
 * From the merger date LOCAL compares wards (brief 2.4 rule 2), and the hub follows the new province.
 * undefined when the mapping has no row, or its new province has no region: either way the
 * address can't be placed, and the caller rejects it with the mapping reason of its format.
 */
function fromEntry(entry: MappingEntry | undefined, data: DataSet): Checked<ResolvedAddress> | undefined {
  if (!entry) return undefined;
  const region = data.regions[entry.newProvince];
  if (region === undefined) return undefined;
  return ok({
    province: entry.newProvince,
    region,
    localityKey: normalise(entry.newWard),
    depot: entry.depot,
  });
}

/**
 * validateInput (A) rejects unknown provinces first; UNKNOWN_PROVINCE here is the safety net, so
 * a province outside provinces.json or regions.json rejects one order instead of stopping the run.
 */
function beforeMerger(address: Address, data: DataSet): Checked<ResolvedAddress> {
  const province = data.provinceByKey.get(normalise(address.province));
  const region = province === undefined ? undefined : data.regions[province];
  if (province === undefined || region === undefined) return reject('UNKNOWN_PROVINCE');
  return ok({
    province,
    region,
    localityKey: normalise(address.district ?? ''),
    depot: province,
  });
}
