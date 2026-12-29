# V2-03 — Strategy pattern board

## Player experience

- The cup positions are columns; completed rounds are rows in chronological order.
- Gold circles and a solid line represent your hides. Blue diamonds and a dashed line represent the rival's hides. Each line connects only that player's own hiding positions.
- Level buttons follow the current level by default. Past levels remain browsable; future levels remain disabled. The current level continues updating while the panel is open.
- Both/You/Rival filters isolate patterns. The round counter remains the total for the displayed level.
- Round details provide a textual alternative with hiding position and found/hidden result.
- The modal shows the live phase and countdown and does not pause the duel. Close using the cross, Back to Duel, or Escape.

## Implementation

`apps/client/src/game/strategy/strategyModel.ts` is a pure projection of completed engine results and central rules. Zero-based engine cup indices become one-based labels; the engine remains unchanged. The board is rendered by `StrategyPanel.tsx` and isolated styles in `strategy.css`. During an animated reveal, the latest result is withheld until the ball reveal becomes visible. This is a presentation rule, not security for remote multiplayer; a future server must project only authorized data.

The 5–3–2 configuration, survival rules, timer, dealer animations, menus, and AI behavior are unchanged. [CP543] remains deferred. No suggestions, predictions, or adaptive AI are introduced here.

## Verification

Run `npm.cmd run check` and, against the production preview, `npm.cmd run test:e2e` and `npm.cmd run test:survival`. Strategy tests cover ordering, distinct paths, level isolation, filters, malformed records, empty state, privacy, timer continuity, and responsive layouts. Physical-device acceptance remains a manual check.
