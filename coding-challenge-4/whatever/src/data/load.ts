// Reads the data folder once into one DataSet. Nothing else reads these files.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sortBoards } from '../core/boards.js';
import { normalise } from '../core/normalise.js';
import type {
  CapacityBoard,
  DataSet,
  FeesFile,
  FuelBoard,
  MappingRow,
  ProvincesFile,
  RegionsFile,
  RoadsFile,
} from '../types.js';

const readJsonFile = <T>(directory: string, fileName: string): T =>
  JSON.parse(readFileSync(join(directory, fileName), 'utf8')) as T;

const MAPPING_COLUMNS = [
  'old_province',
  'old_district',
  'old_ward',
  'new_province',
  'new_ward',
  'effective_from',
] as const;

/** Splits one CSV line, honouring double-quoted fields and "" escapes. */
function splitCsvLine(line: string): string[] {
  const fields: string[] = [];
  let currentField = '';
  let inQuotes = false;
  for (let index = 0; index < line.length; index++) {
    const character = line[index];
    if (inQuotes) {
      if (character === '"' && line[index + 1] === '"') {
        currentField += '"';
        index++;
      } else if (character === '"') inQuotes = false;
      else currentField += character;
    } else if (character === '"') inQuotes = true;
    else if (character === ',') {
      fields.push(currentField);
      currentField = '';
    } else currentField += character;
  }
  fields.push(currentField);
  return fields.map((field) => field.trim());
}

export function parseMappingCsv(csvText: string): MappingRow[] {
  const byteOrderMark = String.fromCharCode(0xfeff);
  const csvLines = (csvText.startsWith(byteOrderMark) ? csvText.slice(1) : csvText)
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '');
  const [header, ...rows] = csvLines;
  if (header === undefined) return [];
  const headerColumns = splitCsvLine(header);
  const columnIndexes = MAPPING_COLUMNS.map((name) => {
    const columnIndex = headerColumns.indexOf(name);
    if (columnIndex < 0) throw new Error(`mapping.csv: missing column ${name}`);
    return columnIndex;
  });
  return rows.map((line) => {
    const fields = splitCsvLine(line);
    const [oldProvince, oldDistrict, oldWard, newProvince, newWard, effectiveFrom] = columnIndexes.map(
      (columnIndex) => (fields[columnIndex] ?? '').normalize('NFC'),
    );
    return {
      old_province: oldProvince!,
      old_district: oldDistrict!,
      old_ward: oldWard!,
      new_province: newProvince!,
      new_ward: newWard!,
      effective_from: effectiveFrom!,
    };
  });
}

function mergerDateOf(mapping: readonly MappingRow[]): string {
  const firstRow = mapping[0];
  if (!firstRow) throw new Error('mapping.csv has no rows, so there is no merger date');
  const mismatchedRow = mapping.find((row) => row.effective_from !== firstRow.effective_from);
  if (mismatchedRow) {
    throw new Error(
      `mapping.csv: effective_from differs between rows (${firstRow.effective_from} vs ${mismatchedRow.effective_from})`,
    );
  }
  return firstRow.effective_from;
}

/** NFC-normalises every string in a parsed JSON value, keys included. */
function normaliseToNfc<T>(value: T): T {
  if (typeof value === 'string') return value.normalize('NFC') as T;
  if (Array.isArray(value)) return value.map(normaliseToNfc) as T;
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, nestedValue]) => [key.normalize('NFC'), normaliseToNfc(nestedValue)]),
    ) as T;
  }
  return value;
}

export function loadData(dataDirectory: string): DataSet {
  const fees = normaliseToNfc(readJsonFile<FeesFile>(dataDirectory, 'fees.json'));
  const provinces = normaliseToNfc(readJsonFile<ProvincesFile>(dataDirectory, 'provinces.json'));
  const regions = normaliseToNfc(readJsonFile<RegionsFile>(dataDirectory, 'regions.json'));
  const fuelBoards = sortBoards(
    normaliseToNfc(readJsonFile<FuelBoard[]>(dataDirectory, 'fuel-prices.json')),
  );
  const capacityBoards = sortBoards(
    normaliseToNfc(readJsonFile<CapacityBoard[]>(dataDirectory, 'capacity.json')),
  );
  const roads = normaliseToNfc(readJsonFile<RoadsFile>(dataDirectory, 'roads.json'));
  const mapping = parseMappingCsv(readFileSync(join(dataDirectory, 'mapping.csv'), 'utf8'));

  const provinceByKey = new Map<string, string>();
  for (const name of provinces) provinceByKey.set(normalise(name), name);

  return {
    fees,
    provinces,
    regions,
    provinceByKey,
    fuelBoards,
    capacityBoards,
    mapping,
    mergerDate: mergerDateOf(mapping),
    roads,
    distanceDate: roads.effective_from,
  };
}
