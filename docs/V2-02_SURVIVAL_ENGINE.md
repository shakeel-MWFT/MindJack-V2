# Mindjack V2-02 — Common Game Engine & Survival Rules

## Locked MVP rules
Agreed with the user: 5 → 3 → 2 cups. Future balance changes can edit the single level configuration; no duplicated cup-count logic. No bluff mechanics.

| Level | Cups | Hides per player | Rounds |
|---|---:|---:|---:|
| 1 | 5 | 7 | 14 |
| 2 | 3 | 5 | 10 |
| 3 | 2 | 3 | 6 |

- Five lives per seat at match start, carried across all levels with points.
- Random toss winner chooses the first role. The opening role choice remains untimed as in the approved prototype; no additional toss between levels.
- A round contains a hide turn and guess turn, each up to 15 seconds. The hider alternates after every round throughout the match; roles are never in blocks.
- Selection is changeable until confirmation or expiry. Hider timeout locks the selected cup, or uses a trusted random cup if none. Guesser timeout locks selected cup or counts as a miss if none.
- Correct guess: hider loses one life, guesser earns one point. Wrong or absent guess: hider earns one point, no life loss.
- Three-second reveal is automatic; no Next button. At level boundary, countdown shows next level, then cup count and round number change. Lives and points persist.
- Fifth life lost: finish after the reveal. Otherwise finish after round 30. More remaining lives wins; if equal, more points wins; if both equal, draw.
- Strategy remains a list of completed hiding positions, sorted by seat and marked with level/round. It never pauses the timer. The V2-03 graph is separate.

## Architecture (C# analogy)
| Module | Responsibility | Unity equivalent |
|---|---|---|
| packages/game-engine/src/rules.ts | All survival rule data | immutable game configuration / ScriptableObject |
| packages/game-engine/src/match.ts | Seat-neutral pure reducer and typed actions, result, seat view | C# rules library / match state machine |
| packages/game-engine/src/prototype.ts | Compatibility re-export only, no second engine | forwarding facade |
| apps/client/src/game/localMatch.ts | Local practice adapter, coin toss presentation and random rival pacing | local match controller / bot driver |
| apps/client/src/game/Prototype25D.tsx | React UI and continuous timer | canvas + scene controller |
| apps/client/src/game/presentation.ts, dealer.css | Visual projection, score reveal masking, animations | Animator parameters and clips |

Engine state is immutable-by-convention with readonly TypeScript types; actions return a new state or the identical old state when rejected. The reducer never calls Date.now(), Math.random(), browser APIs or networking. Caller supplies trusted time and random values. Each phase has a monotonically increasing phase ID; stale actions and duplicate resolution are rejected. The local adapter also guards timer callbacks with a version across reset/visual transitions.

The authoritative state includes the committed secret. Call projectForSeat for seat-specific views; current selections are exposed only to the acting seat, committed hiding location only to the hider until result, and completed history to both. Local practice still runs on the client; this is not online anti-cheat. Future online transport must execute the reducer on the trusted server, pair phase IDs with unique match IDs, authenticate seat identity, supply authoritative time/randomness, and never transmit raw state.

Both seats have 15-second core deadlines. The old lightweight local rival chooses randomly after a shorter 1.5-second presentation beat (plus the player's 600ms concealment animation if needed). This is an early confirmation inside the same deadline, not a separate rule set. The adaptive AI will replace the random choice at V2-04. Pass & Play, multiplayer and persistent stats are not yet wired.

## UI
The menu artwork and layout, saloon, opponent, HUD geometry, glove sprites, role themes and animation order are preserved. The central cup row now centers exactly the configured count using the original five-slot geometry, and both glove anchors use the same slot positions. Level/round HUD and countdown text are dynamic; menu help now reflects the locked rules. No strategy redesign, audio, new dependencies, or backend changes.

## Install
Extract the V2-02 changed/new-files patch over the V2-01B project root containing package.json. Restart npm.cmd run dev. No reinstall required. The core engine source previously in prototype.ts is replaced with a re-export; older unneeded engine code is not retained as a second live implementation.

## Verification
- npm.cmd run check — TypeScript validation, 17 tests, 10 local adapter regression groups, production build.
- npm.cmd run test:e2e — Chromium responsive and dual-hand regressions (seven viewport dimensions, normal/reduced motion).
- npm.cmd run test:survival — full 30-round match, smaller viewport level transitions, dynamic glove anchors, complete strategy history, draw, replay and a separate nine-round survival elimination. Uses Playwright virtual clock, not altered game timing.
- Core tests cover four opening combinations, wrong-seat/invalid/late/stale actions, changeable selection, timeout variants, all 30 rounds including equal role allocation, smaller cup bounds, life carryover, early elimination, tie-break decisions, seat-scoped visibility and duplicate settlement. Dealer tests exercise every cup pairing for each of the three levels for both seats.

Tests run in Chromium emulation and TypeScript (Node 24); no actual mobile device or online match testing. The final UX remains local practice; review match progression and pace before V2-03.
