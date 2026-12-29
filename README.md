# Mindjack V2 — V2-06 (Private Rooms)

An independent React/TypeScript/Vite project using npm workspaces. The approved 2.5D scene now runs the complete three-level survival match using a pure seat-neutral game engine. Private rooms now run through the authoritative Socket.IO server. Random matchmaking and ranked persistence remain future milestones.

## Windows quick start

Extract the ZIP into a **new** folder. Do not overwrite the original Mindjack project.

Node.js 22.13+ is required; Node 24 is recommended (your current Node 24.24.0 works).

Open PowerShell in the extracted `Mindjack-V2` folder:

```powershell
npm.cmd ci
npm.cmd run dev
```

Open http://localhost:3000. Choose **Play vs Computer** to open the three-level survival match. Direct URL: http://localhost:3000/prototype-25d. Browser back and the top-left arrow return to the main menu. Stop the old development server first if it uses port 3000.

The same dev command now starts Vite on port 3000 and the private-room server on port 3001. No Firebase configuration or account sign-in is required. AI and Pass & Play continue to run locally.

## Verification

```powershell
npm.cmd run check
```

This type-checks, executes workspace tests plus the local adapter regression groups and mode-independent rules tests, and builds a production bundle. Output is in `apps/client/dist`.

To run the optional browser smoke tests, in one terminal start `npm.cmd start` after the build, with `$env:PORT="3000"` set for the browser tests; in another terminal run:

```powershell
npx.cmd playwright install chromium
npm.cmd run test:e2e
npm.cmd run test:survival
npm.cmd run test:pass
npm.cmd run test:online
```

The smoke tests expect port 3000. They may be run with `MINDJACK_URL` set to another explicitly configured server URL, and `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` set to an alternative compatible Chromium executable.

## Project map

- `apps/client/src/menu/`: the original menu image and normalized interactive hitboxes; unavailable feature dialogs.
- `apps/client/src/game/`: approved 2.5D presentation, neutral dealer, HUD and local mode adapter.
- `packages/game-engine/src/prototype.ts`: compatibility re-export of the new engine; see match.ts and rules.ts.
- `packages/shared/`: transport-neutral menu/mode types.
- `apps/server/`: authoritative Node.js/Socket.IO private-room server.
- `apps/client/public/`: original menu artwork and five approved 2.5D assets.
- `tests/`: foundation, preserved prototype regression, and browser smoke checks.
- `docs/`: roadmap, milestone status, architecture, and historical prototype notes.

The saloon main menu and gameplay are full-height on phones. Short landscape menus use two panes; the gameplay fallback remains portrait.

## Scope

Play vs Computer now uses the shared survival engine. Each match starts with five lives and uses 5/3/2 cups across 14/10/6 rounds. The single adaptive practice rival studies completed hiding and guessing patterns and adjusts its pressure to the player’s recent results. It acts after the same visual delay within its 15-second engine turn. Pass & Play now supports two local players. Private rooms use the server. Random matchmaking, accounts, leaderboard and native mobile builds remain future milestones. No bluff logic or legacy Firebase setup is included.

## Strategy board

Open **STRATEGY** during or after a duel to study completed hiding positions.
Choose a level and show both players or one player's path. The active timer
keeps running; the board never displays a round's secret before its reveal.
See `docs/V2-03_STRATEGY_PATTERN_BOARD.md`.

## Adaptive rival

The policy learns only from completed rounds, retains deliberate random exploration, and resets at the start of a new match. No AI service, credentials, or difficulty selector is needed. See `docs/V2-04_ADAPTIVE_AI.md`.

## Pass & Play

Select **Pass & play** from the saloon menu, or open http://localhost:3000/play/pass. The same duel engine and scene are used for two local players. The privacy gate blocks all private gameplay and gives the receiving player a fresh full turn timer upon Ready. See `docs/V2-05_PASS_AND_PLAY.md`.

## Private rooms

Use **With friends** to create a six-character room code; the other player selects **Join room**. Both press Ready; the server owns the toss and all turn rules. Test in separate browser windows or contexts. On the same Wi-Fi, use `npm.cmd run dev:lan` and open the host PC’s local IPv4 address at port 3000 on each device. Windows Firewall may need a private-network rule. Internet access requires deploying the server; this patch does not publish it. See `docs/V2-06_ONLINE_PRIVATE_ROOMS.md`.

## Vercel deployment (V2-06A)

Import the repository root as **Other**, not two separate Vercel projects. The root `vercel.json` builds the client and exposes the Redis-backed WebSocket and health Functions. Configure backend-only Upstash REST credentials first; see [the cloud deployment guide](docs/V2-06A_VERCEL_DEPLOYMENT.md). Normal local workflows still use the original Node/Socket.IO server.

V2-06B adds prebuilt JavaScript function bundles generated automatically by npm ci and build:vercel. See [the packaging hotfix](docs/V2-06B_VERCEL_FUNCTION_PACKAGING.md).

V2-06C makes same-origin HTTPS /api/rooms the default Vercel transport after the hosted WebSocket upgrade issue. Local Socket.IO is unchanged; see [the HTTPS deployment hotfix](docs/V2-06C_VERCEL_HTTPS_TRANSPORT.md).

V2-06D adds presentation-only opponent poses and moves neutral dealer concealment to the confirmed opponent-hide transition. See [character animation and turn polish](docs/V2-06D_CHARACTER_ANIMATION.md). No new dependencies or hosting configuration.

V2-06E polishes touch/keyboard cup selection and rival pose motion, and adds a shared animated finale for win, defeat, draw, forfeit and abandonment. See [visual finale and interaction polish](docs/V2-06E_MATCH_FINALE.md). No new packages or deployment changes.

V2-06F restricts strategy review to the first 10 seconds of each live 15-second turn, restores unrestricted review after completion, provides three match-end actions, and enables privacy-safe Pass & Play character cues. See [strategy timing and match navigation](docs/V2-06F_STRATEGY_AND_NAVIGATION.md).

V2-06G replaces the in-game strategy button with a circular, deadline-driven indicator and animates only the heart that is lost after the dealer's reveal. Gameplay rules, strategy lock, match-end actions and transport remain unchanged. See [radial strategy and health feedback](docs/V2-06G_RADIAL_AND_HEALTH_FEEDBACK.md).
