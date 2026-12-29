// Exercise deployed layout: compiled API .js files plus prebuilt .mjs bundles,
// no apps/server/src or packages source trees in the staged function folder.
import {mkdtemp, mkdir, readFile, writeFile, copyFile, symlink, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {createServer} from "node:http";
import assert from "node:assert/strict";
import {transform} from "esbuild";
import {io} from "socket.io-client";
const root=resolve(".");
const dir=await mkdtemp(join(tmpdir(),"mindjack-function-"));
const originalFetch=globalThis.fetch,originalEnv={...process.env};
const sockets=[],servers=[];
const mock=new Map();
const listen=async server=>{servers.push(server);await new Promise((r,j)=>{server.once("error",j);server.listen(0,"127.0.0.1",r);});return "http://127.0.0.1:"+server.address().port;};
try{
 await mkdir(join(dir,"api"),{recursive:true});
 await mkdir(join(dir,"apps/server/generated"),{recursive:true});
 await writeFile(join(dir,"package.json"),'{"type":"module"}');
 // Only the external third-party packages are needed. The build's metafile
 // guard rejects imports of any workspace package or first-party source.
 await symlink(join(root,"node_modules"),join(dir,"node_modules"),process.platform==="win32"?"junction":"dir");
 for(const name of ["health","socket-io"]){
  const source=await readFile(join(root,"api",name+".ts"),"utf8");
  const {code}=await transform(source,{loader:"ts",format:"esm",target:"node24"});
  await writeFile(join(dir,"api",name+".js"),code);
  await copyFile(join(root,"apps/server/generated",name+".mjs"),join(dir,"apps/server/generated",name+".mjs"));
 }
 const load=name=>import(pathToFileURL(join(dir,"api",name+".js")).href);
 globalThis.fetch=async(url,options)=>{
  if(String(url)!=="https://mock-redis.invalid")return originalFetch(url,options);
  assert.equal(options.headers.Authorization,"Bearer package-test");
  const [command,...args]=JSON.parse(options.body);
  if(command==="PING")return Response.json({result:"PONG"});
  if(command==="GET")return Response.json({result:mock.get(args[0])??null});
  if(command==="EVAL"){
   const [,count,key,hasBefore,before,hasNext,next]=args;assert.equal(count,1);
   if((mock.get(key)??null)!==(hasBefore==="0"?null:before))return Response.json({result:0});
   if(hasNext==="0")mock.delete(key);else mock.set(key,next);
   return Response.json({result:1});
  }
  throw Error("Unexpected command");
 };
 delete process.env.UPSTASH_REDIS_REST_URL;delete process.env.UPSTASH_REDIS_REST_TOKEN;
 const health=(await load("health")).default;
 const healthURL=await listen(createServer(health));
 let response=await fetch(healthURL);assert.equal(response.status,503);
 process.env.UPSTASH_REDIS_REST_URL="https://mock-redis.invalid";process.env.UPSTASH_REDIS_REST_TOKEN="package-test";
 response=await fetch(healthURL);assert.equal(response.status,200);assert.deepEqual(await response.json(),{status:"ok",service:"mindjack",storage:"redis"});
 console.log("PASS compiled health wrapper: missing config 503, configured mock Redis 200");
 const ws=(await load("socket-io")).default;
 const url=await listen(ws);
 const connect=async()=>{const socket=io(url,{transports:["websocket"],forceNew:true,reconnection:false,timeout:3000});sockets.push(socket);await new Promise((r,j)=>{socket.once("connect",r);socket.once("connect_error",j);});return socket;};
 const a=await connect(),b=await connect();
 const host=await a.timeout(3000).emitWithAck("room:create");assert.equal(host.ok,true);
 const guest=await b.timeout(3000).emitWithAck("room:join",host.data.room.code);assert.equal(guest.ok,true);
 assert.equal(guest.data.room.seat,1);
 const ready=await Promise.all([a.timeout(3000).emitWithAck("room:ready",0),b.timeout(3000).emitWithAck("room:ready",0)]);
 assert.ok(ready.every(r=>r.ok));
 console.log("PASS compiled Socket.IO wrapper: actual two-client create, join, ready via mock Redis");
}finally{
 for(const s of sockets)s.disconnect();
 await Promise.all(servers.map(s=>new Promise(r=>s.close(r))));
 globalThis.fetch=originalFetch;
 for(const key of ["UPSTASH_REDIS_REST_URL","UPSTASH_REDIS_REST_TOKEN"]){if(originalEnv[key]===undefined)delete process.env[key];else process.env[key]=originalEnv[key];}
 await rm(dir,{recursive:true,force:true});
}
