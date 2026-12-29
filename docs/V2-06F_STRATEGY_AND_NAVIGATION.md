# V2-06F — Strategy timing, match end navigation, and animation parity

Baseline: V2-06E plus V2-06E1 Windows startup hotfix. Apply to the project root.
No npm dependencies, rules, network transport, or Redis configuration changes.

## Strategy policy
- First 10 seconds of each 15-second hide or guess turn: strategy is available.
- At 5 seconds remaining: disable the button and unmount any open strategy dialog.
  Use the existing turn deadline and existing 100ms presentation-clock sampling.
- In private online rooms both clients can review in the same first-10-second
  window, regardless of who is acting. AI's short automated rival phases do not
  expose strategy. Pass & Play uses the real deadline after acknowledging Ready.
- Ready, toss, role selection, handover, concealment transition and reveal:
  strategy is unavailable. A change of phase/round closes old review, so the
  next turn never automatically reopens a window.
- Match complete: unrestricted completed-history review.
- This is a presentation gate, not an anti-cheat protection or a server rules change.
  Online deadlines remain authoritative and client clock estimates may vary slightly.

## Match end actions
PLAY AGAIN (local reset or online rematch request), STRATEGY (completed match
review), MAIN MENU (local navigation or online room leave/session cleanup).
If online rematch is unavailable, PLAY AGAIN is disabled. When one participant
requests a rematch, it shows WAITING FOR RIVAL. A separate Main Menu remains
available.

## Animation parity
Pass & Play previously suppressed the gesture/conceal observer to avoid exposing
information during privacy handover. Now the observer runs but only produces a
public gesture when a player acknowledges a new turn, and a neutral, cup-independent
glove sweep when the guesser acknowledges a committed hide. No actual cup or ball
is exposed before the guess; no character, cup or dealer elements mount on the
handover screen. Normal hide preview and ordered reveal remain shared with other
modes. Compact portrait turn labels leave room for the palm. Reduced-motion
preferences continue to suppress decorative motion.

## Verification
- Unit tests cover the 5-second boundary, non-turn phases, online rival turns,
  post-match review and neutral handover cue.
- Browser tests exercise AI, pass-and-play and two-client online rooms; prior
  reveal and strategy history assertions now respect the new time policy.
- Win, defeat and draw retain scores and result animations, with three result
  actions. Main Menu returns home and online room state is cleared.
- Pass & Play gesture inspected at 440x956, 320x568 and 844x390.
- Windows module-name hotfix stays in place.
