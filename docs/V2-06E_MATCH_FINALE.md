# V2-06E — Match finale and interaction polish

Apply this changed/new-files patch over V2-06D (project root containing package.json).
No new dependencies or environment settings; use `npm.cmd run check` and
`npm.cmd run dev`. The existing Vercel GitHub deployment process still applies.

## Changes
- Cup controls suppress only the native touch highlight and rectangular image filter.
  Selection uses the existing circular role-colored number plus a warm table shadow.
  Keyboard navigation retains a visible circular focus outline.
- Rival idle breathing and active lean are more restrained. Shorter sprite blend
  transitions reduce double-image effects while retaining the V2-06D neutral handover.
- Match finale is a shared presentation component for all gameplay modes. It displays
  a persistent result, the final existing HUD, rounds completed, and the existing
  Strategy and Play Again/Back to Menu actions. Win: brass star, swinging saloon sign,
  warm light and finite gold-token shower. Lose: muted copper sign and subdued slow
  entrance. Draw: balanced neutral medallion. Forfeit and abandonment are distinct.
- Pass & Play correctly names the winning player. Private rooms retain server-relative
  outcome, rematch readiness and leave actions. An already-open Strategy panel closes
  when the match settles so the finale is visible; the player can reopen it.
- Reduced-motion preferences disable decorative animations. CSS token art consumes
  no random numbers and never affects the rules, secrets, results or timers.
- No new artwork, audio, backend, rules or deployment settings are required. The existing
  two-pose sprite remains a 2.5D animation, not a full character rig.

## Verification and manual acceptance
1. Choose/change cups while hiding or guessing. No blue rectangular tap or filter
   highlight; circle and table shadow indicate selection. Keyboard focus remains visible.
2. Play a victory, defeat and draw. The result sign appears after the normal final
   dealer reveal, final scores remain visible, and controls remain accessible.
3. Verify player 1/player 2 names in pass-and-play; verify private rooms and forfeit,
   reconnect and rematch controls. Check touch on a real phone after deployment.
4. Check 440×956, 320×568, 844×390 and desktop; reduced motion should remain playable.
