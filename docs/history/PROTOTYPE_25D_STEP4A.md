# Mindjack — Step 4A: Responsive HUD and scene

## Install on top of Step 4

Back up the local project. Extract this patch into the Mindjack project root and overwrite the two prototype files. No dependencies, art assets, rules, network code, or existing game routes are changed.

In Windows PowerShell:

```powershell
npm.cmd run dev
```

Open http://localhost:3000/prototype-25d (or use the port printed by the development server). Hard refresh if the old CSS is cached.

## Layout

- Mobile portrait: stage uses the full viewport width and dynamic viewport height (`100dvh`), rather than the fixed 2:3 aspect ratio.
- Desktop/tablet: centered portrait scene, capped at 580px and scaled to the available height; short landscape uses a compact portrait fallback, not a separate widescreen scene.
- Header: equal-height player, clock, and rival panels. Level and round can wrap on narrow screens. Top and bottom controls account for device safe-area insets.
- Art: saloon background crops without stretching; rival is anchored to the table edge. The rival's scale is bounded so the HUD doesn't obscure the face.
- Cup row: all five slots use a shared grid. Their placement, raised cup height, and hand anchor use stage-relative container units.
- Bottom controls: strategy remains left, primary action right; mobile action targets are at least 46px tall. No vertical page scroll for the tested dimensions.
- Short portrait layout reserves additional space for the rival's face and the lifted cup.
- Existing timer, coin toss, role choice, three-second transition, strategy content, hand animations, and local gameplay rules are unchanged.

## Local acceptance checklist

Use DevTools responsive mode at 440×956, 390×844, 320×568, 360×640, 768×1024, 1440×900, and 844×390.

1. Portrait handset covers the full viewport width and height without empty black bars.
2. Header panels line up; the rival's eyes remain visible.
3. Five cups are evenly spaced and the lower controls remain visible.
4. Start a duel, choose a role after the coin toss, move the selected cup, confirm, and watch the reveal and automatic countdown.
5. Confirm the hand travels with the selected cup, the hidden ball is not revealed early, and the Strategy button opens and closes the existing panel.
6. On an actual notched phone, check safe areas and browser-toolbar transitions.

Browser emulation is not the same as a physical iOS/Android device test. This patch only affects the local 2.5D prototype.
