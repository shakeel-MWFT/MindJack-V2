# Mindjack — Step 3: Isolated 2.5D scene

## Start on Windows (PowerShell)
1. Back up the Mindjack folder.
2. Extract this patch directly into the project root (the folder containing package.json). It only adds files. No existing files need replacement.
3. From that folder: `pnpm install --frozen-lockfile` if dependencies are not installed, then `pnpm dev`.
4. Open the address printed by the dev server, adding `/prototype-25d` (e.g. http://localhost:3000/prototype-25d).
5. Select **START DUEL**, select/change cups, confirm, and advance with Next Round. The next round alternates roles. Use Strategy to inspect completed hides while the timer continues. The reset arrow resets only this local scene. The back arrow returns to the original home.
6. Test on desktop and mobile with your browser's responsive tools. No Firebase configuration is necessary.

## Code map (Unity analogy)
- app/prototype-25d/page.tsx: scene renderer (Canvas + view controller).
- app/prototype-25d/scene.ts: pure local finite-state reducer (GameManager), isolated from the live gameplay engine.
- app/prototype-25d/prototype.css: transforms, scale, sorting order (SpriteRenderer/RectTransform).
- public/mindjack-art/: reused art sprites.
- scripts/prototype-25d.test.ts: deterministic rule checks.
- Hand sprite included for Step 4 (not rendered yet).

## Scope
Standalone Level 1 mock duel, maximum 14 rounds. Player hider starts, alternating roles thereafter. Five lives and one point per round. Player gets 15 seconds per turn; the random local rival acts after a short 1.5-second presentation beat for this prototype only. No production AI, online synchronization, saved stats, coin toss, or full three-level game. Current strategy panel is a history list, to be replaced later by the planned pattern chart. No current hidden ball is shown during guessing. This is not anti-cheat authorization; data remains on the local device in the prototype.
Stage uses artwork's 2:3 aspect ratio, fit to window, intentionally not stretched to taller smartphone displays. Visual validation and hand animation are the next steps.

## Checks
- `node --experimental-strip-types scripts/prototype-25d.test.ts`: PASS.
- 13 original standalone test scripts: PASS.
- `pnpm typecheck`: PASS.
- Scoped ESLint: PASS.
- `pnpm build`: PASS (existing framework chunking warnings).
- Built server: HTTP 200 for new route, original home, multiplayer route, tested art files; new scene SSR HTML verified.
- No existing source files intentionally modified. Archive byte comparison passed before dependency install and verified again at packaging.
- Browser interaction/visual inspection could not be completed: local Chromium binary unavailable. Android device build not executed. Please complete visual acceptance before Step 4.

## Manual acceptance
- All five cups visible at 390x844 and short/narrow phone sizes; no clipped HUD or controls.
- Select / change hiding position before confirm. Reveal follows rival guess.
- Guess phase does not show ball before reveal, even on selecting a cup.
- Countdown expires properly and selection locks.
- Strategy opens/closes while timer runs; only completed positions shown.
- Original home and multiplayer pages remain intact.
