# Instructions for AI assistants

Team "Whatever", Coding Challenge 4. The challenge is specified in [`../README.md`](../README.md). Read it before changing any rule.

## Working rules

- TypeScript on Node 24. The engine has no runtime dependencies. Only `llm-address-parser/` uses the Anthropic SDK, and the engine does not depend on it.
- Test first: commit the failing test (`test:`), then the code that makes it pass (`feat:`). A test must fail on behaviour, not because a module is missing. The `feat:` commit touches no test file.
- No fee, date, block size, road or other value from the data folder is written in code. Prove it with a changed copy of the data.
- Nothing reads the system clock. The order date picks the rules. ESLint bans `Date` for this.
- Every name is compared through `normalise()` in `src/core/normalise.ts`.
- Money and weight stay whole numbers. Round only where the brief says.
- One bad order or data gap rejects that order and the run continues.
- `src/types.ts` and `src/engine.ts` are shared contracts. A change to them needs a PR the other two approve.
- All team code stays in this folder. `../data`, `../examples` and `../load` are not edited.
- When the plan does not cover a case, take the conservative option and record it in `implementation-notes.md`.

## Before calling a change done

```bash
npm run check
npm run examples
npm run test:integration
```
