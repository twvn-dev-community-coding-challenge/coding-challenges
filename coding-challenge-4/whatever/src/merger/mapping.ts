// Owner: B (Merger and Distance). The mapping.csv index, built once per data set.
import { normalise } from '../core/normalise.js';
import type { DataSet } from '../types.js';

/** Where an address lives after the merger. */
export interface MappingEntry {
  /** Canonical new province name, as written in provinces.json. */
  newProvince: string;
  /** Canonical new ward name, as written in mapping.csv. */
  newWard: string;
  /** Old province the wards of the new ward came from, canonical: the depot of the distance rule. */
  depot: string;
}

export interface MappingIndex {
  /** The row for an old-format address, or undefined when the mapping has none. */
  findOld(province: string, district: string, ward: string): MappingEntry | undefined;
  /** The row for a new-format address, or undefined when the mapping has none. */
  findNew(province: string, ward: string): MappingEntry | undefined;
  /** The new province of an old one, or undefined when no row names it. */
  provinceOf(oldProvince: string): string | undefined;
}

/** A control character cannot appear in a name, so joined keys never collide. */
const SEP = '\u0001';
const keyOf = (...names: string[]): string => names.map(normalise).join(SEP);

const cache = new WeakMap<DataSet, MappingIndex>();

/** The index for this data set, built on first use and reused after that. */
export function indexMapping(data: DataSet): MappingIndex {
  let index = cache.get(data);
  if (!index) {
    index = buildIndex(data);
    cache.set(data, index);
  }
  return index;
}

function buildIndex(data: DataSet): MappingIndex {
  const byOld = new Map<string, MappingEntry>();
  const byNew = new Map<string, MappingEntry>();
  // All wards of an old province go to one new province (brief 2.1).
  const byOldProvince = new Map<string, string>();
  // mapping.csv may spell a province another way than provinces.json; use the canonical name,
  // which is the key of regions.json and capacity.json.
  const canonical = (name: string) => data.provinceByKey.get(normalise(name));
  for (const row of data.mapping) {
    const newProvince = canonical(row.new_province);
    const depot = canonical(row.old_province);
    // A row naming a province outside provinces.json can't place an address: leave it out, so
    // the address is rejected as not in the mapping instead of stopping the run.
    if (newProvince === undefined || depot === undefined) continue;
    // All old wards of a new ward come from one old province (brief 2.1), so the first row
    // for a new ward fixes its depot and later rows for it agree.
    const newKey = keyOf(row.new_province, row.new_ward);
    let entry = byNew.get(newKey);
    if (!entry) {
      entry = { newProvince, newWard: row.new_ward, depot };
      byNew.set(newKey, entry);
    }
    byOld.set(keyOf(row.old_province, row.old_district, row.old_ward), entry);
    byOldProvince.set(keyOf(row.old_province), newProvince);
  }
  return {
    findOld: (province, district, ward) => byOld.get(keyOf(province, district, ward)),
    findNew: (province, ward) => byNew.get(keyOf(province, ward)),
    provinceOf: (oldProvince) => byOldProvince.get(keyOf(oldProvince)),
  };
}

/**
 * The province an old province belongs to from the merger date: the hub of a motorbike order
 * that slips past the merger (brief 2.4 rule 6). A province with no mapping row keeps its name.
 */
export function newProvinceOf(data: DataSet, oldProvince: string): string {
  return indexMapping(data).provinceOf(oldProvince) ?? oldProvince;
}
