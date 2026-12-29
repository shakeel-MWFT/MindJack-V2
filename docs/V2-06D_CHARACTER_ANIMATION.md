# V2-06D — Character animation and turn interaction polish

Baseline: V2-06C, HTTPS room transport (hosted acceptance confirmed by project owner).

## Changes
- When the rival is hiding, the dealer is idle. After a live, same-round transition from rival-hide to guess caused by a committed hide (including engine timeout), a fixed 1.5-second neutral sweep runs. This animation reads no secret and has no cup-specific marker.
- A separate rival sprite component uses the original idle artwork and a generated matching open-palm pose. A grounded breathing loop and slight lean during the rival's active turn add life. When control passes to the player, a brief crossfade into the neutral handover pose occurs after the initial turn announcement. The same pose is used for hide and guess regardless of cup or outcome.
- The pose pulse and dealer sweep are client-only, keyed to the observed phase transition. They do not restart when a selection, strategy panel or timer tick updates the view. Quick confirmation, reset, privacy handoff, or disconnect cancel the pulse; joining/reloading mid-turn does not replay it. Reduced-motion preferences suppress the motion.
- Pass & Play retains the existing privacy gate. No virtual opponent handover or concealment is introduced for the private device exchange; idle breathing remains decorative.
- No change to survival rules, 5–3–2 cups, turn deadlines, networking configuration, Redis, server authority, score or dual-hand reveal.

## Apply on Windows
Extract the patch over the V2-06C project root (where package.json lives). Overwrite the listed files. No package installation is needed if V2-06C dependencies already exist.

```powershell
npm.cmd run check
npm.cmd run dev
```

For deployment, commit/push your repository as usual. Vercel config and environment variables are unchanged.

## Acceptance
- Play vs computer: start as guesser. Before the rival finishes hiding, no dealer glove sweeps. After rival hide completes, the sweep starts, no ball is visible and the guess timer continues.
- Private rooms: wait while the other player changes their selection; no concealment sweep until the hide is confirmed. The guesser's timer remains authoritative. On reload mid-guess no animation is replayed.
- When your turn begins, see the rival gesture and return to neutral. The gesture never indicates a particular cup. Fast inputs remain allowed even during animations.
- On narrow, short portrait screens the status label is raised slightly so it does not cover the gesture. The remaining HUD, cups and dock stay in place.
- Check 440×956 / 320×568, desktop and landscape; check reduced-motion, reveal, privacy handoff, match reset and strategy timer.
- This is two-pose 2.5D animation, not a rigged character. A brief sprite blend is expected; a later skeletal/sprite sequence art pass can improve realism if desired.
