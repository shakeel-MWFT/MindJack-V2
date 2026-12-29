# Mindjack V2-01A — Turn clarity & neutral dealer

## Installation

Apply the changed/new-files ZIP to the root of an accepted V2-01 project (the folder containing package.json). Overwrite the matching files. Close the running dev server first if needed, then run `npm.cmd run dev`. No new dependencies or environment variables. Keep a backup of your V2-01 project.

## Changes

- Amber HIDE feedback and cool blue GUESS feedback: active HUD role chip, role-specific table label, selected cup and confirmation button. A non-blocking one-second turn introduction runs while the existing 15-second turn timer continues.
- A neutral dealer, with independently addressed left and right hands. Both are derived from one original generated white cotton glove sprite (warm saloon illumination). The left hand is a mirror of the right. A matching CSS sleeve extension reaches the frame edge. This is sprite-based 2.5D animation, not a fully articulated or rigged hand.
- Hide selection lifts the chosen cup. Confirm lowers the cup and withdraws the dealer. The opponent hiding sweep is independent of the secret cup. Guess selection only highlights the chosen cup; hands do not touch a cup until the guess is confirmed.
- Wrong guess: the chosen cup is opened first; the other hand opens the true cup. Assignment is spatial (left cup, left hand; right cup, right hand) and works for all twenty distinct pairs. Correct guess (or timeout without a selection): only one cup is opened. The score display and outcome text are masked until the corresponding lift has completed; the authoritative local prototype result is unchanged.
- Both lifted cups lower and both hands leave within the existing 3-second transition, without changing the game engine. With reduced motion enabled the reveal is static and the dealer layers are hidden.
- The approved main menu, existing art, game stage geometry and Level 1 rules are preserved. Only the phase/status badge shifts upward during gameplay to leave room for the dealer.

## Timeline (relative to result phase)

| Time | First hand/cup | Second hand/cup (wrong guess only) |
|---|---|---|
| 0–200ms | Reach | Outside frame |
| 200–460ms | Lift guessed cup (correct cup if no guess) | Outside frame |
| 650–850ms | Hold | Reach true cup |
| 850–1110ms | Hold | Lift true cup |
| 1110–2300ms | Hold | Hold |
| 2300–2560ms | Lower cup | Lower cup |
| 2560–2900ms | Retreat | Retreat |
| 3000ms | Existing round transition | Existing round transition |

No opponent secret is used in any presentation cue before the reveal is committed. The shared prototype reducer is byte-identical to V2-01. The strategy panel still reads completed results as before.

## Developer map (Unity analogy)
- `presentation.ts`: pure visual projections, like Animator parameters / visual state adapter. `revealPlan` maps outcomes to ordered spatial hand cues.
- `AnimatedHand.tsx`: independent neutral dealer sprites, equivalent to two SpriteRenderer objects.
- `dealer.css`: animation clips, shared keyframes and role themes.
- `Prototype25D.tsx`: binds current game state to presentation, including visual score timing.
- `tests/dealer.spec.ts`: all 50 guess/hidden/player combinations, no-selection timeout, concealment, role and scoreboard projection.
- `tests/browser-smoke.mjs`: menu, viewports, actual two-hand timeline and single-hand/reduced-motion regression.

## Manual acceptance
1. Start with Hide, then Guess; observe role color, banner, HUD and continuous countdown.
2. Select a cup to hide; the glove grips it, then cup closes at confirmation. Guess selection should show no glove until confirmation.
3. Guess wrongly: first hand lifts guessed cup, second lifts true cup; both hold, lower, and withdraw. Guess correctly: only one cup and hand.
4. Open Strategy during a turn; timer continues. Reset during reveal; both hands and effects clear.
5. Verify on phone and desktop. Physical mobile verification remains pending.

This remains local prototype practice. No changes to game rules, backend, adaptive AI, leaderboard or other planned modes.

## Verified checks
- TypeScript check, 8/8 Vitest tests, 10/10 preserved prototype regression groups, Vite production build: passed.
- 7/7 Chromium menu/scene viewport checks: passed (440×956, 390×844, 320×568, 360×640, 768×1024, 1440×900, 844×390).
- Browser timeline verified first cup raised while second still closed and ball invisible; both cups raised and hands held; both lowered before next round. Strategy timer continued; reset and correct single-hand reveal passed (normal and reduced motion).
- Visual inspection in 440×956 and 320×568 portrait confirmed role labels and gloved hand placement without status-label occlusion. The sleeve extension is a stylized CSS continuation of the sprite; the hands are not individually rigged.
