# Known data gap: the example capacity boards are incomplete

`coding-challenge-4/data/capacity.json` lists only six motorbike hubs (four after the merger),
while the brief promises complete boards. A valid motorbike order from a province that is not in
the file (for example Kiên Giang / An Giang or Bình Phước) cannot be dispatched: `dispatch` rejects
that one order with `TOO_HEAVY` (no capacity means it cannot fit) and the stream continues. This
matches the engine's rule that one bad order is visible in the output, not fatal.

The judge's folder is expected to be complete. The AC-07 compat test synthesises complete boards
from `provinces.json` / `regions.json`. For a live demo, run against a completed data folder (or a
demo copy with the missing hubs); the base `data/` folder is untouched. The 1M fixture in
`load/data/` has large boards and does not hit this gap.
