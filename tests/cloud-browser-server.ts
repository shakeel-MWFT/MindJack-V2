// Local acceptance harness: serves the Vercel-mode build and emulates the
// public HTTPS room and WebSocket paths. Memory CAS is NOT a production store.
import {createRoomHttpHandler} from "../apps/server/src/cloud/http.ts";
import {resolve} from "node:path";
import {createCloudSocketServer} from "../apps/server/src/cloud/server.ts";
import {staticHandler} from "../apps/server/src/server.ts";
import type {RoomStore} from "../apps/server/src/cloud/store.ts";
const map=new Map<string,string>();
const store:RoomStore&{health():Promise<boolean>;allowHttp(key:string,limit:number):Promise<boolean>}={
 async health(){return true;},async allowHttp(){return true;},
 async read(code){return map.get(code)??null;},
 async compareAndSet(code,previous,next){if((map.get(code)??null)!==previous)return false;if(next===null)map.delete(code);else map.set(code,next);return true;}
};
const handler=createRoomHttpHandler(store);
const server=createCloudSocketServer(store,{path:"/api/socket-io/socket.io",requestHandler:(req,res)=>req.url==="/api/rooms"?void handler(req,res):staticHandler(req,res,resolve("apps/client/dist"))});
server.http.listen(3000,"127.0.0.1",()=>console.log("Cloud transport browser harness: http://127.0.0.1:3000"));
for(const signal of ["SIGINT","SIGTERM"] as const)process.once(signal,()=>{void server.close().then(()=>process.exit(0));});
