// Owner: C (Dispatch and Service). AC-08.
import type { QuoteLine } from '../types.js';

/** First output line per order_id in this run. */
export interface DedupeStore {
  get(orderId: string): QuoteLine | undefined;
  remember(line: QuoteLine): void;
}

export function createDedupeStore(): DedupeStore {
  const firstLineByOrderId = new Map<string, QuoteLine>();
  return {
    get: (orderId) => firstLineByOrderId.get(orderId),
    remember: (quoteLine) => {
      if (!firstLineByOrderId.has(quoteLine.order_id)) firstLineByOrderId.set(quoteLine.order_id, quoteLine);
    },
  };
}
