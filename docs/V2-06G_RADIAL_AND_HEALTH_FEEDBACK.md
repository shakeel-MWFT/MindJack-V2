# V2-06G — Radial strategy indicator and health feedback

Incremental patch on the accepted V2-06F baseline. Extract into the existing
Mindjack-V2 repository root, replacing matching files. No dependency, asset,
server, transport or Vercel configuration changes.

## Strategy indicator

- Circular strategy/chart icon stays on the left of the gameplay action dock.
- During active turn: drain from full green through amber to red over the first
  ten seconds. Lock at exactly five seconds remaining and auto-close any open
  strategy panel, as in V2-06F.
- During the final five seconds: refill red through amber to green, but remain
  disabled until the next eligible turn. Idle/non-turn phases show an inactive
  bronze track. A fresh eligible turn resets to the full green ring.
- The shared turn deadline drives both the central timer and the ring; there
  is no extra game timer or pause. Online rival turns retain their existing
  eligibility. Privacy handoff continues to hide the gameplay HUD.
- The completed match retains the three labeled actions: Play Again, Strategy,
  Main Menu. Completed-match strategy stays available.
- Responsive minimum target: 44 CSS pixels. Reduced-motion preference removes
  the ring's interpolation but preserves its state and color.

## Health feedback

The shared HUD applies a 560 ms flash, small scale/shift and fade to exactly the
newly depleted heart when the already-existing result reveal updates the visible
life count. No movement of the entire HUD; no pulse for unchanged counts,
missed guesses, reset or a newly mounted HUD. The health deduction and scoring
still come from the existing engine/server. Reduced-motion skips the CSS pulse
without changing scores, timing or visibility.

## Windows verification

Stop the existing dev process, extract the patch at the project root, and run:

```powershell
npm.cmd run dev
```

Open http://localhost:3000 and try AI, Pass & Play and With Friends. Confirm the
ring drains/locks/refills and opens again next turn. Correct guesses pulse only
the hider's deducted heart; incorrect guesses do not deduct a life. Check the
match-end actions, and use the compact portrait and landscape viewport presets.

## Automated checks

- 76 Vitest tests across 16 files; 12 prototype adapter checks; client build,
  function packaging, health and both function transport checks.
- Vercel-mode build and local cloud transport harness: browser smoke, 30-round
  survival/strategy regression, Pass & Play (normal and reduced motion),
  two-client private rooms (including lock and mirrored heart feedback).
- Two-client local Socket.IO browser regression also passed, including reconnection and mirrored health feedback.
- Browser layout geometry checked at 440x956, 320x568 and 844x390. Screenshots
  inspected on compact portrait and landscape.
- Real devices and a fresh hosted Vercel deployment require owner's acceptance.
