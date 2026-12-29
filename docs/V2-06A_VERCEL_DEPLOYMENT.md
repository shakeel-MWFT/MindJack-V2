# V2-06A — Vercel deployment compatibility

## Recommended deployment: one Vercel project

No separate Node server project or Services beta is required. Import the
**repository root** as a single project with the Other framework preset.
The static React/Vite build and Node WebSocket Functions share one origin.

This avoids the failing `npm install --prefix=../..` from a nested root.
Keep the root `package-lock.json` committed. The root `vercel.json` configures
`npm ci`, `npm run build:vercel`, output `apps/client/dist`, Fluid compute,
Node.js Functions and the SPA routes. Node is pinned to 24.x (the development
baseline), rather than an open-ended major version.

### 1. Set up Redis

Create an Upstash Redis database (single region for this MVP, preferably near
your Vercel Function region). Copy the REST URL and REST token from the
database console, or connect an Upstash integration to this Vercel project.
These values are backend-only environment variables:

- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`

Set them under Vercel Project Settings > Environment Variables for Production
(and Preview if that environment will be tested). Do not prefix them with
VITE_, include them in source control or paste them into chat. An optional
`MINDJACK_ROOM_NAMESPACE` isolates different projects using the same database.
Default namespaces are production and preview. Give separate projects distinct
namespaces or databases. Ensure the Redis plan has adequate command quota.

### 2. Apply patch and push

Apply the ZIP on top of V2-06. From the repository root:

```powershell
npm.cmd ci
npm.cmd run check
npm.cmd run build:vercel
git status
git add .
git commit -m "V2-06A Vercel deployment compatibility"
git push origin main
```

Check git status before committing: never commit `.env`, `.vercel`, credentials,
node_modules or dist. The local `npm.cmd run dev` continues to use the old
in-memory Node server and ordinary /socket.io path, without Redis.

### 3. Configure Vercel

Reuse the successfully deployed frontend project if desired. Under Settings >
Build and Deployment, update:

| Setting | Value |
| --- | --- |
| Root Directory | repository root (blank or ./) |
| Framework Preset | Other |
| Install Command | npm ci |
| Build Command | npm run build:vercel |
| Output Directory | apps/client/dist |
| Node.js Version | 24.x |
| Fluid compute | Enabled |

Turn off old nested-directory build/install overrides (or set exactly the
values above), and ensure the selected commit contains the patch. If importing
again, don't choose Client or Server individually and don't use Services
preset. Select Other and root. No separate backend URL is needed. Do not delete
your old project until the new deployment passes.

Add the environment variables before redeploying. Redeploy without previous
build cache once. Select an appropriate Function region near your Redis
database if available in your plan. The configuration uses WebSocket Functions
with a 300-second maximum duration, so clients must reconnect. See Vercel plan
limits and quotas; do not assume unlimited free hosting.

### 4. Test on the live domain

1. Visit `https://YOUR_DOMAIN/api/health`. Expected HTTP 200:
   `{"status":"ok","service":"mindjack","storage":"redis"}`.
   HTTP 503 means verify server environment variables and Redis access.
2. Visit the root; reload /play/private, /play/pass and /prototype-25d directly.
3. Open two independent browsers/devices, create a room and join with the code.
   Confirm both ready, toss, hide/guess, score and reveal match.
4. Play with Strategy open and confirm the timer continues.
5. Reload one browser and confirm the same seat and deadline, not a new match.
6. Test network interruption and reconnect; both players should see the
   opponent's status. Test one live match extending past five minutes.
7. Test Pass & Play and AI. Check Vercel Function logs for storage errors and
   failed socket upgrade requests. In browser DevTools Network > WS the
   public path should be /api/socket-io/socket.io (HTTP 101 on upgrade).

If the frontend loads but online fails, check health first, then verify the
deployed build command is build:vercel and inspect the WebSocket upgrade
request. No direct cross-origin backend URL or client Redis keys should be set.

## Architecture / implementation decisions

- Vercel's documented WebSocket Function uses a default-exported HTTP server
  with Socket.IO on /socket.io internally. The cloud client uses the public
  /api/socket-io/socket.io path and WebSocket transport only (no long-polling).
- `api/socket-io.ts` attaches the cloud adapter. `api/health.ts` checks Redis
  via a non-cached PING; responses contain no connection details.
- `CloudRooms` rehydrates just one room from an external Redis record and uses
  the existing RoomService and shared game engine. Changes use a single-key
  atomic compare-and-set (Lua EVAL); conflicting operations are retried against
  the committed room. Private room tokens contain a room-code prefix plus a
  cryptographically random 256-bit secret. Tokens and raw MatchState are never
  returned to the opponent; seat binding is assigned from the authenticated
  socket session, not from user input.
- Each connected socket reads shared room state every 500 ms and receives
  changes to its own seat-specific public view; private draft updates do not
  notify the rival. No cross-instance Pub/Sub infrastructure is required for
  this MVP. The polling interval and database latency can delay visual updates.
  Per active pair this is roughly 4 reads per second plus occasional writes;
  significant usage will require optimization (Pub/Sub, lower idle rates).
- State includes server-owned deadlines. Before each operation expired phases
  are replayed using original deadline timestamps, not the new instance's clock.
  The shared engine remains unchanged. With no active sockets, advancement is
  calculated on the next request instead of requiring a continuously alive
  process. Waiting/finished rooms expire; keys have a 20-minute storage TTL.
- A 5-second presence heartbeat and 15-second lease detect abruptly lost
  instances when the disconnect callback cannot run. The existing 30-second
  reconnect grace starts upon detected loss (which can be delayed by the lease).
  WebSocket function duration limits can cause reconnects mid-match. The client
  attempts resume and retains the token on transient storage failure.
- Cloud rooms and local in-memory rooms are separate. No ranking, accounts,
  public matchmaking, gameplay, UI, artwork or core rules were changed.
- Existing local in-memory cap is not a global cloud room cap. Cloud limits
  include per-socket request limits, bounded queued actions and key TTL.
  Public launch needs durable rate limiting, quota/abuse monitoring, load and
  fault testing. This is a private-room MVP, not a production scaling claim.
- Redis is required; storage errors fail closed instead of falling back to
  divergent in-memory state. Live Redis, Vercel Function routing and function
  recycling must still be verified on the actual deployment.

## Verification

`npm run check` runs existing and new tests, including shared CAS concurrency,
seat privacy, expiry/reconnect, timeout replay, mock Redis REST contract and
two real Socket.IO clients connected to independent instances against a shared
in-memory CAS test double. `npm run build:vercel` builds the browser client
with the cloud WebSocket path. For a local browser harness use
`node --experimental-strip-types tests/cloud-browser-server.ts` after that
build, and `npm run test:online` in a second terminal. The harness emulates
the public WebSocket route, does not run on Vercel or use real Redis.
Restore the default local build via `npm run build`.

## Official documentation

- https://vercel.com/docs/functions/websockets
- https://vercel.com/docs/monorepos
- https://vercel.com/docs/project-configuration/vercel-json
- https://upstash.com/docs/redis/features/restapi
