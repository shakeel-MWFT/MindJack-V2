// Local acceptance harness: serves the Vercel-mode build and emulates the
// public WebSocket path. Memory CAS is intentionally NOT a production store.
import {resolve} from "node:path";
import {createCloudSocketServer} from "../apps/server/src/cloud/server.ts";
import {staticHandler} from "../apps/server/src/server.ts";
import type {RoomStore} from "../apps/server/src/cloud/store.ts";
const map=new Map<string,string>();
const store:RoomStore={
 async read(code){return map.get(code)??null;},
 async compareAndSet(code,previous,next){if((map.get(code)??null)!==previous)return false;if(next===null)map.delete(code);else map.set(code,next);return true;}
};
const server=createCloudSocketServer(store,{path:"/api/socket-io/socket.io",requestHandler:(req,res)=>staticHandler(req,res,resolve("apps/client/dist"))});
server.http.listen(3000,"127.0.0.1",()=>console.log("Cloud transport browser harness: http://127.0.0.1:3000"));
for(const signal of ["SIGINT","SIGTERM"] as const)process.once(signal,()=>{void server.close().then(()=>process.exit(0));});
