# Mindjack — Step 3A

Requires the Step 3 prototype patch already installed. Extract this patch directly into the Mindjack project root and replace matching prototype files. No asset changes or dependency installation are required.

Run `npm.cmd run dev` in Windows PowerShell, and open http://localhost:3000/prototype-25d (adjust to the port printed by the dev server).

## Changes
- A 1.8-second animated coin toss; randomly chooses the player or local rival with equal probability.
- Toss winner chooses the opening role. Player chooses Hide or Guess explicitly; the random local rival chooses automatically. No hiding/guessing timer before the role is decided.
- The chosen first hider and round number determine alternating roles.
- Completed rounds retain the reveal and final score for exactly three seconds according to the local deadline; the UI shows a countdown, then automatically advances. On the final round (or elimination), the same reveal beat leads to the result screen.
- Strategy button is on the bottom left. Existing history panel remains; while it is open, round transitions continue and the reveal countdown is displayed in the panel.
- No Next Round button. No changes to the original game/menu/multiplayer or art.

## Scope
This is still an isolated Level 1 prototype with a random rival (short 1.5s rival turn), not production adaptive AI or server-authoritative multiplayer. No new hand animations. The user-facing turn rules remain unchanged. Local absolute deadlines are checked every 100ms while the component is running, so actual UI transition can be delayed slightly by browser scheduling, especially when the tab is backgrounded.

## Verification
- 7 prototype test groups pass (toss locked until animation ends, all four toss/role combinations, rival-only choice, 3-second reveal and turn rotation, guess-first, end-match handling, reset).
- 13 pre-existing standalone test suites pass.
- TypeScript, scoped ESLint and production build pass.
- Built preview server returns 200 for /, /multiplayer, /prototype-25d and tested cup asset. Initial SSR markup verified; Strategy precedes Start Duel.
- Original project archive files byte-identical. The patch contains four modified prototype files and this new guide.
- Browser visual/animation and Android device acceptance pending; local Chromium executable is unavailable.

## Manual acceptance
1. Start Duel: coin spins and announces winner; if you win, choose Hide or Guess.
2. Repeat starting the prototype to see both toss winners. Confirm selected starting role and subsequent alternating roles.
3. Finish a round: result stays visible with 3, 2, 1 countdown and proceeds automatically, no Next Round button.
4. Strategy is on left; open it during a round or reveal and confirm the countdown continues.
5. Complete by elimination or round limit; after final reveal, result appears, not another round.
6. Reset and start a new toss.
