import { parseArgs } from 'node:util';
import { fromEpochDay, toEpochDay } from '../src/core/dates.js';

/** The options both commands share. Throws with `usage` when they are wrong. */
export function readArgs(args: string[], usage: string) {
  let parsed;
  try {
    parsed = parseArgs({
      args,
      allowPositionals: true,
      options: {
        // Required: like the engine, the parser never asks what day it is today.
        date: { type: 'string' },
        id: { type: 'string', default: 'chat-1' },
        data: { type: 'string', default: '../data' },
      },
    });
  } catch (error) {
    throw new Error(`${(error as Error).message}\n${usage}`, { cause: error });
  }
  const { date, id, data } = parsed.values;
  if (date === undefined || !isRealDate(date)) throw new Error(usage);
  return { message: parsed.positionals.join(' ').trim(), date, id, dataDir: data };
}

/** "2025-02-30" has the right shape but comes back from the day count as another date. */
const isRealDate = (date: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(date) && fromEpochDay(toEpochDay(date)) === date;
