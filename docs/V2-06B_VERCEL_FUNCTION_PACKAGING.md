# V2-06B — Vercel function packaging hotfix

## Symptom

Production /api/health returned 500 FUNCTION_INVOCATION_FAILED.
The runtime log confirmed ERR_MODULE_NOT_FOUND:
`/var/task/api/health.js` imported `/var/task/apps/server/src/cloud/store.ts`,
which did not exist in Vercel's function output.

## Resolution

- API entry points remain at their original paths, but now import generated
  JavaScript bundles (`.mjs`) rather than TypeScript runtime imports.
- TypeScript endpoint implementations live under
  `apps/server/src/cloud/entrypoints/`.
- esbuild bundles all first-party backend and workspace code for Node 24.
  Socket.IO remains an external installed dependency to retain its package
  layout. The build rejects unexpected runtime imports.
- `npm ci` runs `postinstall` to generate the bundles before Vercel traces
  functions. `npm run build:vercel` regenerates them as a second safeguard.
- `vercel.json` explicitly includes each generated bundle in its function.
  Generated `.mjs` files are not checked into source control.
- Type declaration files next to the generated artifacts keep the API wrapper
  type checks valid. No gameplay, Redis schema, transport or rules changed.

## Apply

Extract this patch into V2-06A and replace files. No removals are necessary.

```powershell
npm.cmd ci
npm.cmd run check
npm.cmd run build:vercel
git status
git add .
git commit -m "V2-06B fix Vercel function packaging"
git push origin main
```

Use the same Vercel project settings as V2-06A: repository root, Other,
install `npm ci`, build `npm run build:vercel`, output `apps/client/dist`,
Node 24.x, Fluid compute, Mumbai Function region and both server Redis
environment variables. Do not use `npm ci --ignore-scripts` on Vercel.

Redeploy the **new commit**, without the previous build cache. The install
and build logs should show "Vercel function bundles ready".

Verify /api/health returns 200 and
`{"status":"ok","service":"mindjack","storage":"redis"}`.
A 503 now indicates storage configuration/connectivity rather than a
module-loading failure. If there is a 500, capture the new runtime stack.
After health passes, test the public WebSocket route and private match flow.

## Verification

`npm run test:functions` compiles the actual API wrappers into JS and stages
them with only the generated server bundles and third-party dependencies,
without first-party source files in the function folder. It checks health 503
without credentials, health 200 with mock Redis REST and actual Socket.IO
connections, room creation, join and ready via the compiled bundle. The
regular gameplay/unit checks and Vercel frontend build also remain in place.
Hosted Vercel runtime tracing and actual Upstash connectivity require a live
deployment check.
