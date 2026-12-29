# V2-03A — Saloon main menu

A standalone visual patch applicable over V2-03 or V2-04. It changes only the
home menu and its tests; no match engine, adaptive policy, artwork file,
gameplay scene, strategy panel, mode route, or feature availability is changed.

## Design
- Reuse the existing 2.5D saloon scene background, cream typography, warm
  wood-colored panels and brass rims for visual continuity.
- Preserve the original gold emblem exactly from the supplied menu plate.
  A CSS crop frames it as a crest; the original bitmap is still unmodified.
- Replace baked label hotspots with native, visible HTML buttons; keep the
  original menu order, labels, destinations, account/settings and footer.
  The existing playable computer duel uses the same primary button style
  as the game. Other menu actions behave exactly as before; Tournament is
  still disabled.
- Portrait follows the game's full-height framing. Short landscape uses a
  two-pane layout to keep the controls readable. Extremely short heights
  allow scroll instead of clipping the controls.

## Verify
Run `npm.cmd run check`. In the preview, run
`npm.cmd run test:e2e` to check the seven supported viewports, exact logo
source, all ten controls, dialogs, play route and gameplay regression.
The original logo source and backgrounds are already in the project;
no new images or libraries are required.
