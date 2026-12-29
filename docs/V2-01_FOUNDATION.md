# V2-01 — Project Foundation & Prototype Migration

## Source provenance
The original menu art and normalized hotspot geometry come from the user-provided Mindjack(4).zip, specifically public/screens/reference/menu.webp and app/page.tsx HomeScreen. The 2.5D scene is the cumulative Step 3, Step 3A, Step 4 and accepted Step 4A patches. All five 2.5D art files are byte-identical. No original app code, legacy game rules, credentials, audio, Android project, or external dependencies specific to the old application are carried over.

Changes to the approved prototype:
- Remove Next/Vinext directives and imports; standard anchor and Vite entry point.
- Move the existing reducer into its own dependency-free package; no rules changes.
- Keep visual projection and hand mapping on client.
- Keep existing CSS; minimal base styles reproduce the previous reset. Preserve responsive layout and system reduced-motion behavior.
- Use the exact original main menu image and percentage hitboxes. The original buttons are visible; only computer practice is connected to gameplay. Unavailable functions provide accurate status dialogs instead of simulating service responses.

## Layer boundaries

| Layer | Location | Unity analogy |
|---|---|---|
| Bootstrap | apps/client/src/main.tsx | Scene loader |
| Menu | apps/client/src/menu | Menu scene/canvas |
| Presentation | apps/client/src/game/Prototype25D.tsx | Match screen / UI controller |
| Visual state projection | apps/client/src/game/presentation.ts | Animator parameter adapter |
| Animation | apps/client/src/game/AnimatedHand.tsx and prototype.css | Sprite renderer and animation controller |
| Prototype rules | packages/game-engine/src/prototype.ts | Pure C# match-state reducer |
| Shared contracts | packages/shared/src/index.ts | Common enums/contracts |
| Server | apps/server/README.md | Future dedicated authoritative server |

V2-01 deliberately does not split the local prototype into a final production game engine. The state reducer currently mixes prototype phase pacing with local rival decisions supplied by the UI. It stores the hidden cup locally, which is fine for practice but must never be sent in an online opponent's view. V2-02 will establish a real mode-independent rules state machine, and V2-06 will enforce authoritative state and filtered client snapshots.

## Acceptance
- Run with clean npm install and no original repository or cloud config.
- Original main menu renders and its hotspots are accessible.
- Play vs Computer opens the approved scene.
- Toss and role choice, cup selection, hide/guess, hand cues, three-second countdown, strategy and reset work.
- Approved responsive geometry is preserved across the tested viewports.
- Confirm non-computer buttons report milestone status, not fake functionality.
- Compare locally against the approved visuals.

## Next milestone
V2-02: agree and freeze the exact production rules (7/5/3 rounds per player or per level, alternating roles, cup counts, timing and timeout penalties, lives across levels, scoring, tie-break and progression). No rule changes were made here.

Historical documentation in docs/history describes the original patch process; its installation steps are archival and should not be used for V2.
