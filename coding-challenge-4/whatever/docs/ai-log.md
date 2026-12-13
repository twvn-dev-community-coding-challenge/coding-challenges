# AI log

How the team used AI assistants. This log was put together on 13 Dec from commit history, pull requests and saved sessions. The team planned to record prompts automatically with hooks, but did not set them up.

## Who used what

| Member | Slice | Evidence of AI use |
| --- | --- | --- |
| Quy Thai | Plan, foundation, B: merger and distance | Claude Code. Commits carry a `Co-Authored-By: Claude` line |
| Jessica | A: pricing | Claude Code. Most commits carry the same line |
| Aden | C: dispatch and service | No such line on the commits |

## Planning (Quy)

| Step | Given to the assistant | It produced | Check |
| --- | --- | --- | --- |
| Understand the brief | The challenge README and example data, asking for an interactive explanation | An explainer page | Questions and corrections as comments on the page |
| Team plan | The brief and the team's make-up | Work split, shared contracts, timeline | Comments on the plan |
| Slice B plan | The brief and the team plan | [plans/slice-b-plan.html](plans/slice-b-plan.html): decisions ranked by how likely we were to change them | Asked whether it used TDD; a test-first order was added |

## Building slice B (Quy)

| Prompt | It did | Check |
| --- | --- | --- |
| "to implement slice B plan using the TDD. Just commit for each cycles, don't push now. I need to review the changes" | Red and green commits for each cycle, with deviations logged in [implementation-notes.md](../implementation-notes.md) | Commits held locally for review |
| A change report with a quiz on the slice B commits | A report to learn the code from | Used to check our own understanding |
| `code-review high` on the slice B commits | 6 findings: 2 important, 4 minor | See the mistake below |
| Fix the two important findings with TDD | One `test:` then one `feat:` commit for each | `npm run check` |

### One mistake it made, and how we found it

The assistant added road lengths as floating-point numbers without rounding the total. With roads of 1.1 km and 2.2 km and a motorbike limit of 3.3 km, the sum was 3.3000000000000003, so the order went by truck. All the tests it had written passed, because the example roads are whole numbers.

- **How we found it:** a separate review pass over the commits (`code-review high`), run before the pull request.
- **Fix:** round route lengths to a millionth of a km. Test `3849a27`, fix `31faab2`.

The same review found a second one: a province name missing from the data could stop the whole run. It now rejects only that order (`31eca03`, `58b8ca2`).

## Slices A and C

From their pull requests:

- [Pricing](https://github.com/thaiquangquy/coding-challenges-whatever/pull/11): checked against the pricing columns of the worked examples, with post-merger addresses typed in by hand until slice B was merged.
- [Dispatch and service](https://github.com/thaiquangquy/coding-challenges-whatever/pull/13): review fixes for a float error in the kilogram to gram conversion (`d544e8e`, `9ff4173`).
- [Hardening](https://github.com/thaiquangquy/coding-challenges-whatever/pull/17): a later review found that a hub missing from the capacity board could stop or hang the run.

- [Address parser](../llm-address-parser/README.md) (optional add-on): built test-first with Claude. It was measured on 50 labelled messages, and code checks every place the model returns against `mapping.csv`.

## How AI output was checked

- A failing test before the code, visible in the commit history.
- The 22 worked examples through `run.sh`, compared line by line.
- A second data set with changed values, to show nothing is hard-coded.
- CI on pull requests in our fork while building.
- A review pass before merging.
