## How we handle the merger date and why

**TL;DR.** The order date picks the rules, and the two dates that change the rules come from the
data: the merger date is the `effective_from` of `mapping.csv`, the distance date is the
`effective_from` of `roads.json`. Before the merger an order is priced as if the mapping did not
exist. From the merger date both addresses are converted before anything else looks at them.

```
order ─► created_at < mergerDate ? ──yes──► keep the address as given
                │                            locality = district, depot = province
                no                           (mapping.csv is never read)
                ▼
         has a district? ──yes──► old-format row lookup ──miss──► UNKNOWN_WARD
                │ no
                ▼
         new-format lookup (province, ward) ──miss──► UNKNOWN_NEW_ADDRESS
                │ hit
                ▼
         new province, locality = new ward, depot = old province of the ward
                │
                ▼
         created_at < distanceDate ? ──yes──► lane's vehicle, distance_km null
                │ no
                ▼
         shortest route depot→depot ──none──► NO_ROUTE
         ≤ motorbike_max_km → motorbike, else truck; +1 day per full extra_day_km
```

| Choice | Why |
| --- | --- |
| Read both dates from the data folder | The judges use their own folder; no date is written in code. |
| One `ResolvedAddress` shape for both eras | Lane, distance and dispatch never ask which era they are in: `localityKey` already holds the district (before) or the ward (after). |
| Pre-merger orders never touch the mapping | AC-07 rule 1 says "exactly as if there were no mapping". A test prices the same order with the merger date moved to 9999-12-31 and gets the same result. |
| The order date decides, not the pickup day | A slipping order keeps its price. Only dispatch looks at the pickup day, to find the hub (`newProvinceOf`). |
| Old and new address of a place resolve to the same value | AC-07 rule 2 is tested over every row of `mapping.csv`, not one example. |
| Mapping index and distance cache built once per data set | Each is built on first use and kept for the run, so 1M orders do one lookup each and one route search per depot pair. |

Code: `src/merger/mapping.ts`, `src/merger/convert.ts`, `src/distance/shortestPath.ts`, `src/distance/vehicle.ts`.
