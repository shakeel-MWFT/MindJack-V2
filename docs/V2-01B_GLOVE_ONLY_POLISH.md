# V2-01B — compact neutral dealer gloves

Apply this patch over V2-01A at the existing Mindjack-V2 project root. No new dependencies or configuration. Restart with `npm.cmd run dev`.

- New original wrist-length white cotton glove sprite; no coat sleeve or arm.
- Deleted the CSS pseudo-element that previously extended the sleeve to the screen edge.
- Calibrated the new sprite's fixed responsive size and mirrored grip anchor so it grips the same cup position. Both hands remain independent; reaching farther across the table changes position, not proportions.
- Existing turn cues, concealment, cup lift/hold/lower timing, three-second transition, responsive HUD, main menu and prototype engine remain unchanged.
- Old glove asset remains in the project for reference; it is not used by the scene.

Manual check: choose cups 1 through 5 in a hiding turn, then confirm a wrong guess. Both gloves should keep their own proportions, with no arms or sleeves. The dealer intentionally appears as floating gloves for the MVP.
