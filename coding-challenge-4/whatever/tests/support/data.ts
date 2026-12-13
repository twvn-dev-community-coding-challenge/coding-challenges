import { join } from 'node:path';
import { loadData } from '../../src/data/load.js';
import type { DataSet } from '../../src/types.js';

/** The challenge's example data folder (coding-challenge-4/data), read in place. */
export const EXAMPLE_DATA_DIR = join(import.meta.dirname, '../../../data');

let cached: DataSet | undefined;

/** The example data set, loaded once for all tests. Treat it as read-only. */
export function exampleData(): DataSet {
  cached ??= loadData(EXAMPLE_DATA_DIR);
  return cached;
}
