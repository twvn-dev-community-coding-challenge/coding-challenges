# Messy Vietnamese addresses in, clean orders out

A shop types this:

> 2 ký từ **hàn bạc hoàng kím hà lội** giao **thạch than hải châo đà nẳng**

The quote engine needs this:

> 2,000 g, from **Hàng Bạc, Hoàn Kiếm, Hà Nội** to **Thạch Thang, Hải Châu, Đà Nẵng**

We use a small language model, Claude Haiku 5.5, to get from one to the other. On 50 made-up test messages,
the right results went **from 29 without AI to 46, and no wrong order got through without a warning.**

## The idea: the model understands, the code checks, the shop decides

```text
message ─► Haiku reads it ─► code checks mapping.csv ─► shop says "ok" ─► engine prices it
                                      │
                                      └─► not sure? ask the shop
```

A language model can make things up, so it never has the last word:

- **A place that does not exist** is dropped by the code.
- **A name it corrected** is shown to the shop: *Em hiểu "hàn bạc" là Hàng Bạc, đúng không ạ?*
- **A missing ward** is always asked for, never guessed.
- **Prices and dates** come only from the engine, which did not change.

## What we found

| Version | Right, of 50 | Wrong without a warning |
| --- | ---: | ---: |
| A. No AI: name search and letter distance | 29 | 2 |
| B. Haiku alone | 33 | 1 |
| C. Haiku + the list of valid places | 45 | 2 |
| **D. C + tips on slang, typing slips and weights** | **46** | **0** |

"Right" is the correct order, sometimes after one "did you mean?", or the correct question when something is missing.

### 1. Our data helped more than better instructions

Haiku knows Vietnamese, but not which wards we serve. Showing it the list took it from 33 to 45. The longer
instructions added only one more.

### 2. Haiku weighed parcels in the wrong units

| The shop wrote | Without tips | With tips |
| --- | ---: | ---: |
| `5 cân` | 2,500 g ❌ | 5,000 g ✅ |
| `7 lạng` | 350 g ❌ | 700 g ✅ |

Exactly half, both times. Our best guess is that it used the Chinese units of the same name. The code could not notice,
because 2,500 g is a normal weight. The tips state the right units, and that alone makes them worth keeping.

### 3. Slang is not the hard part. The merger is.

Of the 17 messiest messages, D got 16 right. All four of its misses were questions that were not needed or not complete. Two came
from **new wards named after an old place**: is "Hoàn Kiếm" the old district or the new ward?

## Try it

Run these in `coding-challenge-4/whatever`, with `ANTHROPIC_API_KEY` set:

```bash
npm run -s web -- --date 2026-01-01   # the chat page
npm run -s measure                    # the test above: 150 calls to Haiku
```

| To see | Open |
| --- | --- |
| What we tell Haiku | [`read-message.ts`](read-message.ts) |
| Sure, suggest or ask | [`to-order.ts`](to-order.ts) |
| The 50 messages and every answer | [`eval/messages.json`](eval/messages.json), [`eval/results.jsonl`](eval/results.jsonl) |
