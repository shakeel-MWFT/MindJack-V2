# Mindjack V2 roadmap

- V2-01/01A/01B: Foundation and 2.5D prototype, role feedback, dual glove-only dealer — accepted baseline.
- V2-02: Common rules engine and survival gameplay — implemented, accepted baseline.
- V2-03: Strategy and behavioral pattern visualization — accepted baseline.
- V2-03A: Saloon main menu redesign — implemented, independent visual milestone.
- V2-04: Single adaptive AI — implemented.
- V2-05: Pass and Play (privacy handoff) — implemented.
- V2-06: Authoritative Node.js multiplayer and private rooms (Socket.IO) — implemented, awaiting local acceptance.
- V2-06A: Vercel-compatible WebSocket Functions and Redis-backed room state — implemented, pending hosted acceptance.
- V2-06B: Vercel function packaging hotfix — implemented; hosted acceptance pending.
- V2-06C: Vercel HTTPS room transport — implemented; hosted acceptance confirmed by project owner.
- V2-06D: Confirmed-hide dealer timing and neutral rival character animation — implemented; accepted by project owner.
- V2-06E: Cup selection and character motion polish, expressive match finale — accepted by project owner (including E1 Windows startup fix).
- V2-06F: Strategy timing gate, result navigation, and Pass & Play animation parity — accepted by project owner.
- V2-06G: Radial strategy indicator and heart-loss feedback — implemented; visual acceptance pending.
- V2-07: Guest-friendly online matchmaking and skill-based ranking.
- V2-08: Profiles, persistent statistics and leaderboard (Firebase integration to be evaluated).
- V2-09: Visual polish, animations, sound and UX.
- V2-10: Mobile builds (planned Capacitor), security, performance and release testing.

V2-01 installs only the dependencies required by local frontend and checks. The server and Socket.IO are introduced in V2-06; Firebase and Capacitor remain deferred until their relevant milestones. This keeps the clean project easy to run and avoids inheriting unused code.
