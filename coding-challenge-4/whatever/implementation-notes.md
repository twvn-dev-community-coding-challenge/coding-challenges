# Implementation notes

Plan: [Challenge 4 Team Plan](https://claude.ai/artifact/2RsvtaTKVSjqB6P8SVzMiB), section
"Shared foundation (kickoff, all three, ~1 h)".

## Scope of this pass: the shared foundation

| # | Plan item | Where |
| --- | --- | --- |
| 1 | Scaffold: package.json, tsconfig, Vitest, ESLint (ban `Date.now` / `new Date()`), `run.sh`, CI | `package.json`, `tsconfig*.json`, `eslint.config.js`, `run.sh` |
| 2 | `types.ts`: Order, Address, Quote, Reason, one shape per data file | `src/types.ts` |
| 3 | Data loader: each file once into one `DataSet` | `src/data/load.ts` |
| 4 | `normalise()`: NFC, trim, collapse spaces, ignore case, drop one prefix | `src/core/normalise.ts` |
| 5 | One "latest board on or before date" lookup | `src/core/boards.ts` |
| 6 | Dates: `addDays`, `compare`, epoch-day conversion | `src/core/dates.ts` |
| 7 | Stub `engine.ts`: the check order as a fixed pipeline of signatures | `src/engine.ts` + one stub per owner file |

Paths in this file are relative to the team folder, `coding-challenge-4/whatever/`.

## Folder layout

The submission rules want team code under `coding-challenge-<n>/<team-name>/`, on a branch named
`coding-challenge-<n>/<team-name>`. So team "Whatever" uses the folder `coding-challenge-4/whatever/`
and the branch `coding-challenge-4/whatever`, and leaves the challenge base as it is.

```
coding-challenge-4/
├── README.md            base, untouched
├── data/                base, untouched
├── examples/            base, untouched
├── load/                base, untouched
└── whatever/            team code
    ├── run.sh           default: ./data beside it, else ../data
    ├── src/
    ├── tests/
    ├── docs/
    └── package.json, tsconfig*.json, eslint.config.js, vitest.config.ts, .nvmrc, .prettierrc.json, ...
```

- `run.sh` uses `./data` beside itself when present, else `../data`, so it works from any directory.
  The judges pass their own folder as the first argument.
- The tests read `../data` and `../examples` in place. Nothing is copied into the team folder.
- The 1M-order run is `./run.sh ../load/data < ../load/orders-1m.jsonl`, after unzipping the file
  in `../load/`.

## Slice B: Merger and Distance

Plan: [Slice B Plan](https://claude.ai/artifact/3MWrEobe4kcXjgdTqG6PRi) (`docs/plans/slice-b-plan.html`),
built test-first. Each cycle is a `test(slice-b):` commit whose new tests fail, then a
`feat(slice-b):` commit that makes them pass. They were reviewed and merged through
[PR #14](https://github.com/thaiquangquy/coding-challenges-whatever/pull/14).

| Cycle | Red commit | Green commit |
| --- | --- | --- |
| 1 Old address lookup | `9638fca` | `f4b72c5` |
| 2 New address and depot | `4cde269` | `75361ed` |
| 3 `newProvinceOf`, `hasDistrict` | `5b30810` | `1e9b371` |
| 4 Before the merger: no conversion | `b39cec5` | `2cc14c2` |
| 5 Old format after the merger (and cycle 8, region) | `df1959c` | `57a3c16` |
| 6 New format = old format | `603be9c` | `f5b3d60` |
| 7 `UNKNOWN_WARD`, `UNKNOWN_NEW_ADDRESS`, `from` first | `ad54403` | `1065d23` |
| 9 Shortest route | `b6d26dc` | `4de79a6` |
| 10 One search per depot pair | `a1ae383` | `2d1594a` |
| 11 Vehicle by road distance | `79d8d25` | `5931f02` |
| 12 AC-07 through the engine | `c4ded52` (skipped) | switched on in `5331c32` |
| Review fix: route km without float noise | `3849a27` | `31faab2` |
| Review fix: data province names never stop the run | `31eca03` | `58b8ca2` |

## Deviations

### Foundation

- **Loader path `src/data/load.ts`, not `data/load.ts`.** `data/` already holds the example JSON
  files that the judges replace with their own folder, so code there would be mixed with swappable
  data. The plan's work-split table also puts all code under `src/`. Conservative: keep data and code apart.
- **Stubs live in each owner's file, `engine.ts` only wires them.** The plan says "stub `engine.ts`
  ... each owner replaces their own stub". Putting each stub in the file the work split already
  assigns (`pricing/validate.ts`, `merger/convert.ts`, `dispatch/capacity.ts`, ...) keeps the
  signatures in `engine.ts`'s imports frozen while owners edit only their own files, so three
  parallel branches do not conflict on `engine.ts`. Same contract, fewer merge conflicts.
- **TypeScript pinned to `~6.0.3`, though 7.0 is the npm `latest`.** The plan names 6.0, and
  `typescript-eslint` 8.74 supports only `<6.1.0`. Following the plan keeps lint working.
- **Dates use pure integer arithmetic (days-from-civil), not `Date`.** The plan bans `Date.now` and
  `new Date()`; `Date.UTC` would be allowed but invites the banned forms nearby. The integer
  algorithm needs no `Date` at all, so the lint rule can stay strict with no exceptions.
- **`normalise()` keeps the prefix when dropping it would leave an empty name** (e.g. a bare
  `"Q."`). The brief does not cover this; keeping the text is the least surprising result and
  cannot make two different names collide.
- **Merger date: the loader throws if `mapping.csv` is empty or rows disagree on `effective_from`.**
  The brief promises one date on every row; failing loudly at load beats silently picking one.
- **`run.sh` rebuilds `dist/` when any `src/` file is newer than `dist/main.js`** (and runs `npm ci`
  if `node_modules` is missing). The plan says `run.sh` runs the compiled JS; a stale `dist/` would
  give wrong answers silently, so the check is the safer default. A warm run pays no compile cost.
- **`main.ts` is a minimal working stream (readline in, one write per line out).** It is C's file;
  it is here only so `run.sh` runs end to end. C owns its buffering and the 1M-order tuning.
- **The foundation went in as one commit (`b033f02`), not as `test:` then `feat:` pairs.** It was
  committed in one step when asked. The TDD order for the bonus starts with the slices: from there on,
  every behaviour gets a failing `test:` commit before its `feat:` commit.
- **No files outside the team folder.** A CI workflow and a root ignore rule for the unzipped
  1M-order file were used while building, then removed before submission, because the season rules
  put all team code in the team folder. `load/orders-1m.jsonl` is therefore no longer ignored: do
  not commit it.
- **Not built here (outside the seven foundation items):** `CLAUDE.md`, `docs/ai-log.md`, the AI-log
  hooks in `.claude/settings.json`, and `npm run examples` (C's worked-examples runner).
  Since added: `npm run examples`, `CLAUDE.md` and `docs/ai-log.md`. The hooks were not set up.

### Slice B
- **The plan's pending edit went in first as its own commit (`85850e7`).** It was uncommitted when
  the work started; committing it apart keeps every cycle commit about one behaviour.
- **Red commits also add signature-only stubs in `src/`.** Without them the new tests fail because
  a module or export is missing, which the plan says does not count as red. Each stub either throws
  "not implemented" or returns a wrong placeholder, so the test fails on behaviour. Placeholders were
  used where a throwing stub would also have broken the earlier cycles' tests (cycle 2). The plan's
  other rule holds: no `feat:` commit touches a test file.
- **Cycle 8 (region follows the new province) was folded into cycle 5.** A converted address needs a
  region to exist at all, so cycle 5's code already set it. Writing it wrong on purpose so cycle 8
  could fail would be fake TDD. Cycle 5's red commit carries the region test, using a copied
  `DataSet` that moves Quảng Nam to another region. That also fixes the plan's noted risk that the
  example data has no cross-region merger to test with.
- **One cycle 2 test was tightened before its red commit.** "Matches new names through normalise()"
  passed against the stub (undefined equals undefined), so it now also checks the found value.
- **Test helpers added that the plan's file list did not name:** `tests/support/data.ts` (example
  data loaded once) and `tests/support/orders.ts` (order and address builders).
- **Review fix (replaces the earlier "`regionOf` throws" entry): a province name never stops the run.**
  The review found that one order could end the whole stream: mapping.csv provinces were used as
  written, and a name missing from `regions.json` threw. The index now stores canonical names
  (through `provinceByKey`); a row naming a province outside `provinces.json` is left out; a missing
  region rejects the order with its mapping reason (`UNKNOWN_WARD` / `UNKNOWN_NEW_ADDRESS`), and
  before the merger with `UNKNOWN_PROVINCE`. Conservative: one bad order is rejected and visible in
  the output, the other 999,999 are still quoted; a throw would lose them all.
- **Review fix: route km are rounded to a millionth of a km.** Decimal road lengths add with float
  noise (1.1 + 2.2 = 3.3000000000000003), which flipped the motorbike limit, dropped an extra day at a
  full `extra_day_km`, and printed in `distance_km`. 1e-6 km removes the noise and keeps every decimal
  a road length could reasonably have; rounding to whole km would change the data's own values.
- **Before the merger, the province is made canonical through `provinceByKey`,** so "TP Hồ Chí Minh"
  and "Hồ Chí Minh" compare equal in the lane. It falls back to the input name, which only happens
  if A's `UNKNOWN_PROVINCE` check did not run first. (Since the review fix it rejects with
  `UNKNOWN_PROVINCE` instead of falling back.)
- **`createDistanceCache(graph, search)` takes the search function as an argument** so a test can
  count searches. `distanceBetween(data, a, b)` keeps one cache per `DataSet` in a `WeakMap`; a
  copied data set (as the tests use) gets its own graph and cache.
- **`MappingIndex` has a `provinceOf` method** that backs `newProvinceOf`. It is built in the same
  pass over the rows.
- **The "merger date" section was first written in `docs/readme/merger-date.md`,** before the team
  README existed. [README.md](README.md) now has the current version.

### Slices A and C

Their decisions and review fixes are in the pull requests:
[pricing](https://github.com/thaiquangquy/coding-challenges-whatever/pull/11),
[dispatch and service](https://github.com/thaiquangquy/coding-challenges-whatever/pull/13),
[examples and benchmark](https://github.com/thaiquangquy/coding-challenges-whatever/pull/16) and
[hardening](https://github.com/thaiquangquy/coding-challenges-whatever/pull/17).
