# Mindjack server — V2-06

Node.js + TypeScript + Socket.IO. This workspace owns in-memory private rooms,
guest reconnect sessions and authoritative match state. The shared game engine
is imported directly; the server never sends raw engine state.

From the repository root:
- `npm.cmd ci`
- `npm.cmd run dev` starts the backend on 3001 and Vite on 3000.
- `npm.cmd run dev:lan` exposes Vite to devices on your local network (backend
  remains loopback-only behind the Vite proxy).
- `npm.cmd run build`, then `npm.cmd start` serves the built app and sockets
  together on http://127.0.0.1:3001. Configure HOST and PORT when deploying.

See docs/V2-06_ONLINE_PRIVATE_ROOMS.md for protocol, scope and production gaps.
