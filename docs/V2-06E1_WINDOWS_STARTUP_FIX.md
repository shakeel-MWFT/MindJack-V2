# V2-06E1 — Windows startup fix

V2-06E introduced `MatchResult.tsx` (React component) and
`matchResult.ts` (result projection). An extensionless import
`./MatchResult` can resolve to the model `matchResult.ts` on a
case-insensitive Windows filesystem. The model does not have the component's
default export, so the frontend module graph can fail before displaying the menu.

This hotfix makes imports explicit for both files, and adds a case-insensitive
module resolution regression test. No gameplay, UI, or deployment behavior changes.

Apply after V2-06E at the project root; stop the currently running dev server first.

```powershell
npm.cmd run check
npm.cmd run dev
```

Reload http://localhost:3000 with Ctrl+F5. If the white screen remains, share the
first red error in the browser DevTools Console (F12) and the terminal's dev server
output. The owner's actual browser diagnostic has not been collected, so this fix
targets the reproduced Windows resolution issue.
