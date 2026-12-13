// Step 3: look up what Haiku read in mapping.csv. Haiku is never trusted: a name must be in the data.
import { normalise } from '../src/core/normalise.js';
import { indexMapping } from '../src/merger/mapping.js';
import type { Address, DataSet, IsoDate } from '../src/types.js';
import { isClose } from './close-name.js';

/** An address as Haiku read it. Null means the shop did not write that part. */
export interface ReadAddress {
  ward: string | null;
  district: string | null;
  province: string | null;
}

/** An address with Haiku's own match: the shop's exact words, and the places they may mean. */
export interface HeardAddress extends ReadAddress {
  /** The shop's own letters for the ward, or a landmark. Null when there is only a district or a province. */
  written?: string | null;
  /** Names from placeNames(). Haiku chose them, so they are checked and the shop must agree. */
  places?: string[];
}

/** Every place an order of this date may use, as Haiku is shown them. */
export function placeNames(created_at: IsoDate, data: DataSet): string[] {
  return [...new Set(allPlaces(created_at, data).map(write))];
}

/** The places Haiku chose. A name that is not in the data is dropped. */
export function chosenPlaces(names: string[], created_at: IsoDate, data: DataSet): Address[] {
  const wanted = new Set(names.map((name) => name.normalize('NFC').trim()));
  return allPlaces(created_at, data).filter((place) => wanted.has(write(place).normalize('NFC')));
}

/** Old addresses first, then the new ones, which exist only from the merger date on. */
function allPlaces(created_at: IsoDate, data: DataSet): Address[] {
  const old = data.mapping.map((row) => ({
    ward: row.old_ward,
    district: row.old_district,
    province: row.old_province,
  }));
  if (created_at < data.mergerDate) return old;
  return [...old, ...data.mapping.map((row) => ({ ward: row.new_ward, province: row.new_province }))];
}

/** Keeps one of the places that would give the same quote and have the same ward name. */
export function withoutRepeats(places: Address[], created_at: IsoDate, data: DataSet): Address[] {
  const kept = new Map<string, Address>();
  for (const place of places) {
    const id = `${place.ward}|${write(newNameOf(place, created_at, data) ?? place)}`;
    if (!kept.has(id)) kept.set(id, place);
  }
  return [...kept.values()];
}

export const write = (a: ReadAddress | Address): string =>
  [a.ward, a.district, a.province].filter((name) => name?.trim()).join(', ');

/**
 * Every place in mapping.csv that fits what the shop wrote.
 * One place: we are sure. None or several: the shop must be asked.
 */
export function findPlaces(read: ReadAddress, created_at: IsoDate, data: DataSet): Address[] {
  return search(read, created_at, data, (wanted, name) => normalise(wanted) === normalise(name));
}

/** Places whose names are close to what was read: a suggestion for the shop, never an answer. */
export function closePlaces(read: ReadAddress, created_at: IsoDate, data: DataSet): Address[] {
  return search(read, created_at, data, (wanted, name) => {
    // "Quảng Ninh" is a province of its own, not a misspelled "Quảng Bình".
    const province = data.provinceByKey.get(normalise(wanted));
    return province === undefined ? isClose(wanted, name) : normalise(province) === normalise(name);
  });
}

function search(
  read: ReadAddress,
  created_at: IsoDate,
  data: DataSet,
  same: (wanted: string, name: string) => boolean,
): Address[] {
  const ward = read.ward?.trim() ?? '';
  const district = read.district?.trim() ?? '';
  const province = read.province?.trim() ?? '';
  if (ward === '') return []; // A district or a province alone covers many wards.

  /** A part the shop left out fits any name. */
  const fits = (wanted: string, name: string) => wanted === '' || same(wanted, name);
  const merged = created_at >= data.mergerDate;
  const places = new Map<string, Address>();

  // New addresses: only from the merger date on, and they have no district.
  if (merged && district === '') {
    for (const row of data.mapping) {
      if (!same(ward, row.new_ward) || !fits(province, row.new_province)) continue;
      const id = [row.new_province, row.new_ward, row.new_ward].join('|');
      places.set(id, { ward: row.new_ward, province: row.new_province });
    }
  }

  // Old addresses: still allowed after the merger (AC-07).
  for (const row of data.mapping) {
    if (!same(ward, row.old_ward)) continue;
    if (!fits(district, row.old_district) || !fits(province, row.old_province)) continue;
    // After the merger, an old ward and the new ward it became are the same place, so keep one
    // when they also share the name.
    const id = merged
      ? [row.new_province, row.new_ward, row.old_ward].join('|')
      : [row.old_province, row.old_district, row.old_ward].join('|');
    if (places.has(id)) continue;
    places.set(id, { ward: row.old_ward, district: row.old_district, province: row.old_province });
  }
  return [...places.values()];
}

/**
 * What an old address is called since the merger, or null when there is nothing to show.
 * It reads the same index as the engine, so the page shows what the quote was based on.
 */
export function newNameOf(address: Address, created_at: IsoDate, data: DataSet): Address | null {
  if (created_at < data.mergerDate || !address.district) return null;
  const place = indexMapping(data).findOld(address.province, address.district, address.ward ?? '');
  return place ? { ward: place.newWard, province: place.newProvince } : null;
}
