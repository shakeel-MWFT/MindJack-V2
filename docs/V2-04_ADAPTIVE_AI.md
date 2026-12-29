# V2-04 — Single adaptive AI

## Design

The opponent is one local, rule-based adaptive agent, not an LLM. There is no
difficulty selector and no network service. It studies only completed rounds:

- **Guessing:** predicts the player's hidden cup from the player's intentional
  hiding choices. It favors recent choices and repeated/consecutive sequences.
- **Hiding:** forecasts the player's intentional guesses, then favors cups the
  player is least likely to choose.
- **Adaptive pressure:** recent player outcomes are compared to the expected
  success rate of a random choice for that role and cup count. Better-than-chance
  performance gradually increases exploitation; struggling decreases it.
  A neutral prior and a bounded intensity prevent abrupt changes.
- At least two intentional, same-level observations are required for exploitation.
  The model mixes recency-weighted frequencies with observed one-step transitions.
  It never treats a skipped or timeout choice as an intentional pattern.
- The AI always retains a random component (at least 30% of decisions). Ties
  are randomly resolved. A strong pattern improves the AI's chance of guessing
  correctly, but does not guarantee it.
- At a new level, positional learning starts fresh because cup counts differ.
  Performance adjustment carries through the match. A new duel clears history
  and therefore all learning. There is no cross-match profile or ranking effect.

## Engineering

`apps/client/src/game/ai/adaptiveRival.ts` contains the pure policy and its
tuning constants. The policy takes only a seat, role, level, round number and
completed public history; the injected exploration and selection random values
make it deterministic for regression tests. It has no access to the live
opponent secret or selection. Timeout records are excluded from the relevant
behavioral sample; both sides' timeout rounds are excluded from the skill signal.

Think of this as a C# strategy class with a readonly context/DTO and injected
random source. `localMatch.ts` remains the local mode controller: at the
scheduled bot turn it selects a legal cup through the policy, then sends the
same select/confirm commands available to the person. No AI logic is embedded in
the shared survival engine; the engine's timeout behavior is unchanged.

Local browser privacy is a presentation and code-boundary guarantee, not an
anti-cheat guarantee against developer tools. The eventual online server must
enforce authoritative state and seat-specific projections.

## Scope and tuning

5–3–2 cups, five starting lives, 14/10/6 rounds, alternating roles, 15-second
turns, three-second reveal, coin toss, HUD, gloves, strategy panel and menus
are unchanged. [CP543] remains deferred.

The initial frequency, transition, and difficulty weights are engineering
defaults; tune with actual player feedback rather than assuming the algorithm
is already balanced. This milestone has no new dependencies.

## Verification

Run `npm.cmd run check` then `npm.cmd run test:e2e` and
`npm.cmd run test:survival` against the production preview. Tests verify
cold start, repetition, transitions, recency, avoidance, pressure, timeouts,
level/reset isolation, legal choices, deterministic replay, seat symmetry,
live-secret independence, browser animation/timer/privacy, full survival
progression, and scripted adaptive play. The controlled random-pair test
compares performance with uniform decisions against artificial repeated
patterns, not a claim about actual human win rates.
