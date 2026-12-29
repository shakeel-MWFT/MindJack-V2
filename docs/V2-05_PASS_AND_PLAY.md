# V2-05 — Pass & Play

## Local player experience
1. Select Pass & play in the main menu. The separate route is /play/pass.
2. Public coin toss selects Player 1 or Player 2. The winner chooses Hide or Guess.
3. The private handover cover identifies the next player and role. Hand the
   device to that player; press I'M READY only when the other player cannot see.
4. The active player receives the full 15-second turn. Selecting and confirming
   uses the same game controls and survival rules as computer mode.
5. Hiding confirmation or expiry removes the game surface immediately. The
   guesser sees five/three/two identical cups with no active hidden ball or glove.
6. A guess (or timeout) resolves the round. Both players may watch the public
   dealer reveal. After three seconds the next round's handover appears
   automatically, unless the match is over. Roles alternate every round.
7. The Strategy board is shared public information: Player 1 and Player 2 have
   their own history lines and filters. Its live timer continues. A handover
   automatically dismisses an open Strategy dialog.
8. The existing reset, result, Play Again and home controls remain available.

## Timer and privacy design
The handover is intentionally **outside** a timed private turn. The match engine
enters the next phase when the preceding turn ends; the local controller
suspends its logical clock until Ready, so the next player still gets the entire
15-second turn. No extra time is granted once the private gameplay is active.
No automatic timeout occurs while waiting on the transfer screen. This offline
handover is not a rule change for online play.

The cover replaces the game DOM, not merely a translucent layer over it.
The committed secret is never included in the pass-mode presentation model.
A hide preview is visible only while the hider is actively holding the device;
the animated concealment preview is cut off at commitment for privacy. Guess
reveal uses the approved shared glove animations.

Privacy is practical for a shared physical screen, not authentication or
anti-cheat: users must look away appropriately. A local developer can inspect
authoritative state in memory. No persistent or ranked player data is stored.

## Architecture
- `passMatch.ts`: pure two-human local adapter, explicit acting seat, gate,
  phase-version tokens and clock offset; all rules run through reduceMatch.
- `Prototype25D.tsx`: independent computer and pass controllers render the
  same DuelScene component. AI policy and game engine files remain unchanged.
- `StrategyPanel.tsx`: accepts mode-specific display names without any new
  pattern logic.
- `pass.css`: mode-scoped handover and display styles; previous artwork,
  dealer sprites, saloon menu design and computer-mode CSS unchanged.

5–3–2 cups, 14/10/6 rounds, starting lives, points, alternation, 15-second turns,
three-second reveal and tie-breaking all remain central rules. [CP543] is deferred.

## Verify
Apply over V2-04 + V2-03A. Run `npm.cmd run check`. With the production preview
running, execute `npm.cmd run test:e2e`, `npm.cmd run test:survival` and
`npm.cmd run test:pass`. The pass browser check covers 440×956, 320×568 and
844×390 viewports, handover privacy, full clocks, strategy timeout,
shared reveal, role rotation, reset and return to menu.
