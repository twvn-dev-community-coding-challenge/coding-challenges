# Scale (AC-09)

`npm run bench:1m` unzips `../load/orders-1m.jsonl.gz` into the ignored `../load/orders-1m.jsonl`, builds first, then times only the run on Node 24 (single process):

```text
$ npm run bench:1m
orders=1000000 elapsed_ms=10074
```

**1,000,000 orders in 10.07 s** (target < 60 s), writing 1,000,000 quote lines. Input is read one line at a time; output is one JSON object per line, flushed in batches of 1,000 lines for throughput. The data set is loaded once, and distances are cached per depot pair.

## 20M/day on several machines

- **Can run in parallel:** loading the read-only `DataSet` once per worker; validation and pricing
  for an order (stateless); distance lookup (memoised per depot pair); formatting the output line.
- **Must keep arrival order:** the first-line dedupe rule per `order_id`, and the capacity ledger
  per `(hub, day)` — first fit in order of arrival.
- **Where the state lives:** partition the input by `order_id` hash for dedupe and by hub for
  capacity. One ordered writer per hub (or per `(hub, day)`) owns the capacity map; the dedupe map
  is partitioned by `order_id`; outputs are merged in input order. No worker reads a clock: the
  order's `created_at` selects the rule set.
