# Whatever - Merger Day at Mini Delivery/works

A quote engine: one order in, one price and delivery date out. The date on the order picks the rules, so an old order keeps its old price after Vietnam's 2025 province merger.

All 22 worked examples match, and 1,000,000 orders take about 10 seconds.

## Team Members

| Member | Slice |
| --- | --- |
| Quy Thai | Merger and distance, shared foundation, plan |
| Jessica | Pricing |
| Aden | Dispatch and service |

## How to Run

You need Node 24 and bash. The first run installs the dependencies and builds the code.

```bash
./run.sh ../data < orders.jsonl      # one order per line in, one quote per line out
```

The argument is the data folder. Without one, `run.sh` uses `./data` beside it if that exists, otherwise `../data`.

We keep no copy of the challenge files in this folder and have not changed them:

| Used by | Data folder |
| --- | --- |
| `run.sh` with no argument, unit tests, worked examples | `../data`, with the orders in `../examples` |
| The 1,000,000-order run | `../load/data` |
| The judges | Their own folder, as the first argument |

| Command | What it does |
| --- | --- |
| `npm run examples` | Runs the 22 worked examples through `run.sh` and compares every line |
| `npm run check` | Types, lint, formatting and unit tests |
| `npm run test:integration` | End-to-end tests through `run.sh` |
| `npm run bench:1m` | Unzips the 1,000,000-order file, builds, then times only the run |

After a fresh clone, run `npm ci` before the `npm` commands.

To check another scenario file in the same format:

```bash
npm run examples -- --examples path/to/scenarios.json --data path/to/data
```

## Approach

Each order goes through the same fixed steps, and the first one that fails gives the rejection reason. [`src/engine.ts`](src/engine.ts) only connects the steps. The rules live in small modules.

```mermaid
flowchart TD
  IN[Order] --> DUP{Seen this order_id?}
  DUP -- yes --> AGAIN[First quote again, duplicate: true]
  DUP -- no --> VAL[Check the input]
  VAL --> ADDR[Resolve both addresses]
  ADDR --> LANE[Lane and chargeable weight]
  LANE --> VEH[Vehicle and distance]
  VEH --> FEE[Base fee, surcharge, total]
  FEE --> DIS[Hub, pickup day, promised date]
  DIS --> OUT[Quote]

  DATA[(Data folder, loaded once)] -.-> VAL & ADDR & VEH & FEE & DIS
  SEEN[(First quote per order_id)] <-.-> DUP
  LEDGER[(Grams taken per hub and day)] <-.-> DIS
```

Only two parts remember anything between orders: the first quote for each `order_id`, so a repeated order gets the same one, and the capacity ledger, which records how much each hub has taken each day. Every other step depends only on the order and the data files.

| Step | Code | Rules |
| --- | --- | --- |
| Input checks, lane, weight, fees, surcharge, total | [`src/pricing/`](src/pricing) | AC-01 to AC-04 |
| Address conversion | [`src/merger/`](src/merger) | AC-06, AC-07 |
| Shortest route and vehicle | [`src/distance/`](src/distance) | AC-10 |
| Hubs, pickup day, promised date | [`src/dispatch/`](src/dispatch) | AC-05, AC-06 |
| Duplicates | [`src/service/`](src/service) | AC-08 |
| Names, dates, "latest board" lookup | [`src/core/`](src/core) | Shared |

## Design Decisions

### How we handle the merger date, and why

**The order date picks the rules, and the changeover dates come from the data folder.** The merger date is the `effective_from` in `mapping.csv`, and the distance date is the one in `roads.json`. Neither is written in the code.

| Order date | Address | `LOCAL` means | Vehicle |
| --- | --- | --- | --- |
| Before the merger | Kept as given | Same district | From the lane |
| From the merger | Converted to the new one | Same ward | From the lane |
| From the distance date | Converted to the new one | Same ward | From the road distance |

- **Old orders never read the mapping to get a price.** This is what keeps their price unchanged. A test moves the merger date out of reach and gets the same price.
- **Addresses are converted once, early.** Both periods produce the same `ResolvedAddress`, so the lane code never asks which period it is in.
- **Only dispatch looks at the pickup day.** If a Bình Dương order slips to the merger date, it uses the Hồ Chí Minh hub but keeps its old price.
- **Old and new addresses of the same place give the same quote.** We test this for every row of `mapping.csv`.

How an address and a vehicle are chosen:

```mermaid
flowchart TD
  A{Order dated before the merger?}
  A -- yes --> OLD[Keep the address as given. Locality = district, depot = province]
  A -- no --> D{Has a district?}
  D -- yes --> R{Old address in mapping.csv?}
  D -- no --> N{New address in mapping.csv?}
  R -- no --> UW[Reject: UNKNOWN_WARD]
  N -- no --> UN[Reject: UNKNOWN_NEW_ADDRESS]
  R -- yes --> NEW[New province. Locality = new ward, depot = old province of the ward]
  N -- yes --> NEW
  OLD --> E{Order dated before the distance rule?}
  NEW --> E
  E -- yes --> LV[Vehicle of the lane, distance_km null]
  E -- no --> S{Is there a route between the depots?}
  S -- no --> NR[Reject: NO_ROUTE]
  S -- yes --> V[Motorbike up to motorbike_max_km, otherwise truck. One more day per full extra_day_km]
```

Code: [`mapping.ts`](src/merger/mapping.ts), [`convert.ts`](src/merger/convert.ts), [`shortestPath.ts`](src/distance/shortestPath.ts), [`vehicle.ts`](src/distance/vehicle.ts).

### Other choices and trade-offs

| What we chose | What else we considered | Why | What it costs |
| --- | --- | --- | --- |
| **A fixed pipeline of small steps**, connected in [`engine.ts`](src/engine.ts) | One large function with all the rules | The order of the steps decides the rejection reason, so it is visible in one place. Each rule can be changed and tested alone. | A new step means changing the pipeline and the types passed between steps |
| **Only two parts keep state:** the first quote for each `order_id`, and the capacity ledger | Let any step remember things | Pricing depends only on the order and the data, so it is easy to test and can run in parallel | Those two parts must handle orders one at a time, in arrival order |
| **Convert addresses once, before the lane** | Check the date inside every step | Lane, distance and dispatch all read one address shape | Dispatch still needs its own date check, for old orders picked up after the merger |
| **Search a route when it is first needed, then reuse it** ([`shortestPath.ts`](src/distance/shortestPath.ts)) | Work out every pair of depots at the start | We only search the pairs that appear in the orders | The first order for each pair is slower |
| **Keep state in memory** | A database | No setup, and no network call per order | State is lost if the process stops, and memory grows with every order: 1.1 GB for 1,000,000 |
| **One process, one order at a time** | Several workers | Arrival order is kept without any coordination, and it meets the 60 s target | It does not use the other CPU cores. See the scale question below. |
| **Reject one bad order and continue** | Stop the whole run | One bad order does not lose the other 999,999 | A gap in the data can look like a normal rejection, such as `TOO_HEAVY` for a missing hub |

Reading values from the data folder, whole-number money and never using the system clock are not in this table, because the brief requires them.

### Why TypeScript and Node

The team's challenge 2 submission used TypeScript, and Node handles 1,000,000 JSON lines well inside the 60-second limit. Types for the order, the quote and each data file also let three people build against shared shapes before the code behind them existed.

| Alternative | Why not |
| --- | --- |
| Go | Fastest, but fewer of us know it |
| Python | Risks missing the 60-second limit without tuning |
| Kotlin on the JVM | Works, but needs more setup for a command-line tool |

### Where the brief left room

- A district made only of spaces counts as missing.
- Two addresses with the same depot are 0 km apart, even if `roads.json` does not list that depot.
- A hub missing from the capacity board rejects that order with `TOO_HEAVY`, and the run continues.
- A missing fuel price for a vehicle stops the run with an error, so we never print a wrong price.

### Known gap in the example data

The brief promises that every capacity board is complete, but `../data/capacity.json` lists only six motorbike hubs, and four after the merger. A motorbike order from any other province, such as Kiên Giang, is rejected with `TOO_HEAVY`.

- **Worked examples and the 1,000,000-order file:** not affected.
- **Our old-and-new address tests:** they fill in the missing hubs in memory, so every row of `mapping.csv` can be compared.
- **Trying your own orders:** use a province that has a hub, or a copy of the data folder with the missing hubs added.

## Speed: 1,000,000 Orders

**1,000,000 orders took 10.07 s on one process with Node 24. The target is under 60 s.**

```text
$ npm run bench:1m
orders=1000000 elapsed_ms=10074
```

- The data folder is loaded once.
- Orders are read one line at a time, so the input file is never held in memory.
- Quotes are written in batches of 1,000 lines.
- Each distance is searched once per pair of depots, then reused.

## The Scale Question: 20,000,000 Orders in One Day

**Pricing can run in parallel. Duplicate checks and hub capacity must keep the order of arrival, so each part of that state has exactly one owner.**

| Step | Parallel? | Where the state lives |
| --- | --- | --- |
| Input checks, addresses, distance, pricing | Yes, on any machine | No shared state. Each machine has its own read-only copy of the data. |
| Duplicates | Split by `order_id`, in arrival order within each part | The owner of that `order_id` keeps its first quote |
| Hub capacity | Split by hub, in arrival order within each hub | The owner of that hub keeps its ledger |

How an order would flow:

1. Give each order an arrival number.
2. Send it to the owner of its `order_id`. A repeated order waits for the first quote and goes no further.
3. Price it on any free machine.
4. Send it to the owner of its hub, which handles orders by arrival number.
5. Put the output back in arrival order.

Two details matter:

- **Split by hub, not by hub and day.** A full day pushes orders into the next one, so one owner must see all the days of a hub.
- **Hubs that merge share an owner.** An old Bình Dương order can slip into the Hồ Chí Minh hub, so motorbike hubs are grouped by their new province.

Truck hubs are regions, so there are only a few owners for them. That limits how far this step can be split, but it is the cheap part: a lookup and an addition for each day tried.


## Tests

378 unit tests (262 for the engine, 116 for the address parser) and 23 end-to-end tests. 

| Case | Test |
| --- | --- |
| Old orders keep their price | [`ac07.test.ts`](tests/compat/ac07.test.ts) |
| Old addresses still work | [`ac07.test.ts`](tests/compat/ac07.test.ts) |
| A hub that fills up | [`required-cases.test.ts`](tests/compat/required-cases.test.ts) |
| A duplicate order | [`required-cases.test.ts`](tests/compat/required-cases.test.ts) |
| A route that is not the direct road | [`required-cases.test.ts`](tests/compat/required-cases.test.ts) |

In the three slices, we mostly committed a failing test before the code that makes it pass.

## Challenges Faced

| Challenge | What we did |
| --- | --- |
| Three slices built at the same time | Agreed `types.ts` and the pipeline in `engine.ts` first, so each person filled in their own stubs |
| Two slices needing the same rule, such as "has no district" | Moved it into [`core/address.ts`](src/core/address.ts) once both were merged |
| Old orders that slip past the merger date | Only dispatch looks at the pickup day, so price stays and the hub changes |
| Tests passing while the code was wrong | A review found that decimal road lengths could flip the vehicle. See [the AI log](docs/ai-log.md) |
| Example capacity boards that miss hubs | Reject that order and continue, and fill the hubs in memory for the old-and-new address tests |

## What We Learned

- Agreeing the shared shapes before writing code let three people work at once.
- Green tests only cover the data we thought of. The example roads are whole numbers, so they never showed the rounding error.
- One rule that gives the same answer for old and new addresses is easiest to prove by looping over every row of the mapping.

## With More Time, We Would...

- Split the run across workers, as described in the scale question.
- Keep duplicates and hub capacity outside memory, so a stopped run can resume.
- Build a `roads.json` for all 63 provinces from coordinates.
- Record AI prompts automatically, as we planned to.

## How We Worked With AI

We used Claude Code with Claude Opus 5.5. 

**What we gave it:** the challenge brief, the example data, our team plan and a plan for the slice, and fixed rules: test first, small commits, never read the system clock, and no values from the data files in the code ([CLAUDE.md](CLAUDE.md)). Choices made along the way are in [`implementation-notes.md`](implementation-notes.md). 

**What it did and what we did:** it explained the brief, drafted plans, wrote tests and code, and reviewed commits. We split the work, chose the design, and reviewed and merged the pull requests.

**How we checked its work:**

- We mostly committed a failing test before the code that makes it pass.
- While we were building, GitHub ran the types, lint, unit tests, all 22 worked examples and the end-to-end tests on our pull requests.
- The 1,000,000-order run checks the speed.
- A second data set with changed values shows nothing is hard-coded.
- A separate review pass over the commits.

**One mistake it made, and how we found it:** it added road lengths without rounding, so 1.1 km + 2.2 km went over a 3.3 km motorbike limit. Its own tests passed. A separate review of the commits found it. More in [docs/ai-log.md](docs/ai-log.md).

## Extra: Orders From Chat Messages

An optional add-on turns a messy Vietnamese chat message into an order for this engine, using a small language model. The engine does not depend on it. See [`llm-address-parser/`](llm-address-parser/README.md).
