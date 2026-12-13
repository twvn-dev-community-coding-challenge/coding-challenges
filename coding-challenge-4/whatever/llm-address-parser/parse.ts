// Step 5: message -> Haiku reads -> code checks -> an order line for run.sh, or questions for the shop.
import { loadData } from '../src/data/load.js';
import { readArgs } from './args.js';
import { placeNames } from './check-address.js';
import { toOrder, type ReadMessage } from './to-order.js';

/** What the command prints and its exit code: 0 an order, 2 questions, 1 an error. */
export interface Outcome {
  code: 0 | 1 | 2;
  stdout: string;
  stderr: string;
}

const USAGE = 'Usage: npm run -s parse -- --date YYYY-MM-DD [--id chat-1] [--data ../data] "message"';

export async function parse(
  args: string[],
  read: (message: string, places: string[]) => Promise<ReadMessage>,
): Promise<Outcome> {
  try {
    const { message, date, id, dataDir } = readArgs(args, USAGE);
    if (message === '') throw new Error(USAGE);
    const data = loadData(dataDir);
    const result = toOrder(await read(message, placeNames(date, data)), id, date, data);
    if ('order' in result) return { code: 0, stdout: JSON.stringify(result.order), stderr: '' };
    // Questions go to stderr, so a pipe into run.sh carries only orders.
    return { code: 2, stdout: '', stderr: result.questions.join('\n') };
  } catch (error) {
    return { code: 1, stdout: '', stderr: error instanceof Error ? error.message : String(error) };
  }
}
