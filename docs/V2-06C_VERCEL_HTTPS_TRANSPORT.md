# V2-06C — Reliable Vercel private-room HTTPS transport

## Observed deployment issue

The production private-room page loaded but repeated WebSocket upgrades did
not establish a connection. The deployed /api/socket-io HTTP entry point
responded, while the nested /api/socket-io/socket.io path returned Vercel's
404 on an ordinary HTTP request. The exact upgrade failure is not proven by
an ordinary HTTP request. The previous health endpoint already passed.

## Decision

For the Vercel MVP, use a normal same-origin POST Function at /api/rooms.
The cloud browser uses HTTPS as its default transport rather than depending
on the WebSocket upgrade route. The original local Socket.IO server, cloud
Socket.IO Function, shared engine, common UI, and Redis room schema remain.
Do not set `VITE_VERCEL_ONLINE_TRANSPORT=websocket` unless deliberately
testing the original (not yet accepted) WebSocket route.

### How it works

- The HTTP client checks server-backed storage readiness before enabling the
  lobby. It sends create, join, resume, ready, command, leave, and poll requests
  via JSON POST. Idle lobby health pings run every 5 seconds; active room
  polling targets 500 ms with at most one request in flight.
- Both HTTP and Socket.IO use the exact same CloudRooms CAS transactions,
  Redis-backed server deadlines, room code, token and seat rules. The HTTP
  server additionally issues a random per-connection binding and validates
  it together with the room token inside the atomic room operation. Resume
  replaces the old binding; stale tabs cannot mutate the match.
- Snapshots are seat-specific and suppress internal draft revision increments
  in the HTTP transport. Live choices are not included in the rival's view.
  Commands preserve match and phase IDs. Tokens stay in POST bodies, never
  in URLs. Responses are no-store. Cross-origin JSON requests are rejected.
- The Redis-backed per-IP short-window request budget covers lobby creation,
  joins, resume, commands and polling. It is a basic testing safeguard,
  not DDoS protection or scalable account-level throttling.
- Presence leases detect vanished tabs after up to 15 seconds; the existing
  30-second reconnect grace begins at detection. Normal reload resumes the
  original seat and deadline. No cloud Function must stay online between
  requests. Replaying elapsed deadlines is handled by the shared CloudRooms
  implementation. This does not change the 15-second gameplay timer.
- This is a deliberate trade-off: updates can arrive around 500 ms plus
  network/Redis delay rather than instant pushes, and active pairs generate
  roughly 4 HTTP requests/sec with corresponding Redis reads/rate-limit
  writes. Monitor Vercel and Upstash quotas. Use this for early acceptance;
  revisit socket routing and scalable fan-out before public ranked launch.

## Apply and deploy

Overlay the V2-06C patch on V2-06B. Keep the existing environment variables,
Mumbai region and deployment settings. No new dependencies or credentials.

```powershell
npm.cmd ci
npm.cmd run check
npm.cmd run build:vercel
git status
git add .
git commit -m "V2-06C reliable Vercel HTTPS room transport"
git push origin main
```

Deploy the latest commit (without old build cache), use the public production
domain, verify /api/health still returns 200, then open /play/private.
The new API function is /api/rooms (POST only; opening it in the address bar
should respond 405). DevTools Network > Fetch/XHR should show /api/rooms
requests, HTTP 200 with a successful reply; no WebSocket upgrade is required.
Credentials must not be shared from DevTools request payloads.

Create/join from independent windows or devices, ready, toss, choose role,
play through several rounds, open Strategy, refresh one browser, disconnect
and reconnect, then finish/rematch. Monitor runtime logs for 429/503 errors
and Redis quota. A 429 means request budget exceeded; a 503 means storage
unavailable. Actual hosted API connectivity is still pending verification.

## Verification

Run `npm run check` (61 automated tests, 12 local adapter groups, compiled
API packaging tests). HTTP endpoint checks cover method/content type/origin,
oversize payload, rate limit, cross-instance room state, token/binding
mismatch, hidden-cup privacy, resumed deadline and authoritative result.

For local cloud browser testing, run `npm run build:vercel` then
`node --experimental-strip-types tests/cloud-browser-server.ts` in one
terminal; in another PowerShell terminal:
```powershell
$env:MINDJACK_EXPECT_HTTP="1"
npm.cmd run test:online
```
The harness uses a shared in-memory CAS mock, not live Redis or Vercel.
It verifies that actual browser requests use the HTTPS adapter with zero
WebSocket attempts. The existing menu, AI, survival, strategy and Pass &
Play tests can also be run on this harness.
