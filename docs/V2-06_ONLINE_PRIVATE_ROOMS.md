# V2-06 — Authoritative online multiplayer and private rooms

## Start and play
Apply over V2-05 (including V2-03A and V2-04). Run `npm.cmd ci` to install the
new server and client Socket.IO dependencies pinned in the updated lockfile.
Then `npm.cmd run dev`. This single command starts both the backend on port
3001 and the frontend on port 3000. Visit http://localhost:3000.

1. Player A chooses With friends, creates a room and shares its six-character code.
2. Player B opens an independent browser context (another tab, incognito,
   or another device on the same network), chooses Join room and enters the code.
3. Once both are connected, each presses Ready. The server starts the coin toss.
4. The winner chooses Hide or Guess. To prevent an online room stalling, the
   server selects a random opening role if no choice is made in 15 seconds.
5. Both see the same phase and countdown. Active-player cup selection, reveal,
   alternating roles, 5–3–2 cups, five lives, 14/10/6 rounds, three-second
   automatic reveal, scoring and ties use the existing engine.
6. After a normal match, both can request Play Again in the same room; a new
   match number protects against delayed commands from the previous match.
7. Connection loss retains the seat for 30 seconds after server detection.
   The game clock continues. Reloading the tab resumes the same seat using a
   per-tab session token. Expired disconnections and deliberate leaves produce
   a private-room forfeit (or abandoned match if both are gone). No ranked
   stats or rewards are changed.

A LAN test uses `npm.cmd run dev:lan`. Open http://HOST_LAN_IP:3000 on each
device connected to the same Wi-Fi. The backend is loopback-only and Vite
proxies its Socket.IO traffic. Use only a trusted private network while testing.
The server can also serve the built app and sockets on the same origin:
`npm.cmd run build`, `npm.cmd start` (default http://127.0.0.1:3001).
For a production deployment set HOST=0.0.0.0 and PORT supplied by the host,
and use HTTPS and a WebSocket-capable reverse proxy. No deployment was made.

## Architecture
- Server: Node.js HTTP + Socket.IO 4.8.4. `rooms.ts` owns the room lifecycle,
  seat bindings, cryptographic room codes and 256-bit reconnect tokens,
  trusted server time, random choices and all shared reducer commands.
- Shared: `packages/shared/src/online.ts` defines wire DTOs and event types.
- Client: Socket.IO client in `useOnlineRoom.ts` handles session recovery,
  request acknowledgements, connection state and clock synchronization.
  `onlineScene.ts` remaps immutable server seats so each local HUD is
  You/Rival; `DuelScene` remains shared across all three implemented modes.
- Transport: same-origin /socket.io with WebSocket and polling fallback; Vite
  proxies in development. The server and client never require a Firebase account.

## Trust boundary
Commands carry only type, match number, phase ID and relevant cup/role.
The server obtains seat identity from the socket's bound guest session, never
from a caller-supplied seat or timestamp. It verifies the role, phase, deadline,
legal cup and stale match/phase IDs using the shared engine. Each client
receives its own allowlisted DTO rather than full MatchState. A private draft
selection emits only to its owner. Hidden and guessed positions enter public
history only after resolution. Presentation reveal timing is handled by the
existing shared scene. The server controls timeout and level advancement, even
when clients disconnect or open Strategy. Client-side time is only a display.

Guest reconnect tokens are random and scoped to one room/seat; they are not
included in public snapshots or URLs. Session storage survives a reload but
is not a persistent authenticated identity. Old sockets are revoked on resume.
The server uses bounded room capacity, payload limits, message rate limits,
same-origin browser checks, waiting and finished room cleanup.
Room state lives in process memory; restarting the server loses rooms.

## Scope
Random matchmaking, skill rating, persistence, accounts, leaderboard, public
deployment, TLS termination, distributed scaling, production per-IP rate
limits/observability and security load testing are later milestones. Private
rooms are unranked; the server is a single-process MVP, not production hardened.
The accepted game engine/rules, art, saloon menu styling and local AI/Pass &
Play logic are preserved. Online hider selection previews the glove, while
commitment switches directly to the opponent's turn; the public reveal
uses the same dealer animations. [CP543] remains deferred.

## Verification
`npm.cmd run check` includes unit, deterministic full-match, privacy,
connection recovery and actual dual Socket.IO clients on an ephemeral server.
For browser tests start `npm.cmd run dev` (or built server with PORT=3000).
Run `npm.cmd run test:online`, `npm.cmd run test:e2e`,
`npm.cmd run test:survival` and `npm.cmd run test:pass`.
`test:online` opens independent browser contexts, creates/joins/readies,
checks draft privacy, timer, reload/resume, mirrored scoring, role rotation
and forfeit. Physical LAN and remote-network deployment require separate
acceptance.
