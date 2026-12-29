// Keep npm run dev as the single-command local workflow.
import {spawn} from "node:child_process";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
const root=fileURLToPath(new URL("../",import.meta.url));
const lan=process.argv.includes("--lan");
const children=[
 spawn(process.execPath,["--watch","--experimental-strip-types",resolve(root,"apps/server/src/index.ts")],{cwd:root,stdio:"inherit",env:{...process.env,HOST:"127.0.0.1",PORT:"3001"}}),
 spawn(process.execPath,[resolve(root,"node_modules/vite/bin/vite.js"),"--host",lan?"0.0.0.0":"127.0.0.1","--port","3000","--strictPort"],{cwd:resolve(root,"apps/client"),stdio:"inherit"}),
];
let stopping=false;
function stop(code=0){if(stopping)return;stopping=true;for(const child of children)if(!child.killed)child.kill();process.exitCode=code;}
for(const child of children){child.on("error",error=>{console.error(error.message);stop(1);});child.on("exit",(code,signal)=>{if(!stopping)stop(code??(signal?1:0));});}
process.on("SIGINT",()=>stop());process.on("SIGTERM",()=>stop());
