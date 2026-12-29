// Vercel transpiles api/*.ts to JS. Bundle every first-party dependency
// beforehand, so no .ts source or TS-only workspace package is needed at runtime.
import {build} from "esbuild";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../",import.meta.url));
const result=await build({
 absWorkingDir:root,
 entryPoints:{rooms:"apps/server/src/cloud/entrypoints/rooms.ts",health:"apps/server/src/cloud/entrypoints/health.ts","socket-io":"apps/server/src/cloud/entrypoints/socket-io.ts"},
 outdir:"apps/server/generated",
 outExtension:{".js":".mjs"},
 bundle:true,platform:"node",format:"esm",target:"node24",
 // Keep Socket.IO's own package layout (including its optional client assets).
 // All Mindjack code and workspace packages must be embedded.
 external:["socket.io"],
 metafile:true,logLevel:"info"
});
for(const [file,output] of Object.entries(result.metafile.outputs)){
 for(const dependency of output.imports){
  if(!dependency.external||(!dependency.path.startsWith("node:")&&dependency.path!=="socket.io"))
   throw Error("Unexpected runtime import in "+file+": "+dependency.path);
 }
}
console.log("Vercel function bundles ready; no first-party TypeScript runtime imports.");
