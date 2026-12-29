# Mindjack — Step 4: Hand animations and interaction polish

Requires Step 3A installed. Extract this patch into the Mindjack project root, replacing matching files. No dependencies or assets need installation. Start with `npm.cmd run dev` and open the usual /prototype-25d route.

## Changes
- Existing transparent grasping-hand sprite is animated from player and rival angles with CSS position, rotation, and opacity (one pose; no new rig or artwork).
- During hide selection, the hand reaches toward the selected cup, the cup lifts, and the ball slides underneath. Changing the selection moves the hand and ball; only your own selected ball is visible.
- Confirming (or expiring) a hide locks the position and runs a 600ms lowering/retreat beat before the rival guesses. No player timer runs during that presentation beat.
- When the rival hides, the hand makes a fixed sweep over the cups; it never indicates the actual hidden cup.
- During guess selection, cups are highlighted and the hand moves toward them, but the ball is not revealed before confirmation or timeout.
- Reveal lifts the guessed cup, then the correct cup if missed, with ball visibility delayed to accompany the lift. The reveal remains the agreed 3 seconds; no manual Next button.
- Existing strategy panel, artwork and score/role rules stay intact. The reduced-motion browser preference disables movement effects while retaining rules.

## Code map
- AnimatedHand.tsx: reusable animated sprite renderer (Unity SpriteRenderer + presentation controller).
- presentation.ts: pure visual projection from scene state; avoids leaking secret through rendering.
- scene.ts: new short `hide-seal` presentation phase; gameplay logic otherwise retained.
- page.tsx and prototype.css: scene/HUD interaction and keyframe styles.

## Verification
10 prototype test groups (including 3 presentation/privacy groups) and 13 previous standalone suites pass. TypeScript, scoped ESLint and production build pass. Production server returns 200 for home, multiplayer, prototype, and hand sprite. Original project files match uploaded ZIP byte-for-byte. Browser visual/animation acceptance and Android device testing remain pending because the local Chromium executable is unavailable. The build still uses the local random rival, not adaptive or online AI. The single hand pose is a proof of concept; visual alignment/anatomy and additional poses may need refinement on a real screen.

## Acceptance
1. Start duel and choose Hide if you win the toss. Tap different cups: hand follows selection and ball appears only under your own selected cup. Confirm: cup lowers and hand retreats.
2. When rival hides, observe sweep: no visible ball or cup-specific secret cue.
3. Choose a guess: cup highlights but stays closed; confirm: result shows, then automatic 3-second transition. Check a wrong guess and a right guess.
4. Open strategy while timer is running, change or reset after rounds, and check layout on mobile/desktop.
