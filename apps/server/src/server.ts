import {createServer,type IncomingMessage,type ServerResponse} from "node:http";
import {createReadStream,statSync} from "node:fs";
import {resolve,sep,extname} from "node:path";
import {fileURLToPath} from "node:url";
import {Server} from "socket.io";
import type {ClientEvents,ServerEvents,Reply} from "@mindjack/shared";
import {RoomService} from "./rooms.ts";

const defaultDist=fileURLToPath(new URL("../../client/dist/",import.meta.url));
const MIME:Record<string,string>={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".png":"image/png",".webp":"image/webp",".jpg":"image/jpeg",".svg":"image/svg+xml",".json":"application/json; charset=utf-8",".ico":"image/x-icon"};

export function staticHandler(req:IncomingMessage,res:ServerResponse,dist:string){
 res.setHeader("X-Content-Type-Options","nosniff");
 if(req.url==="/health"){
  res.writeHead(200,{"Content-Type":"application/json","Cache-Control":"no-store"});
  res.end(JSON.stringify({status:"ok",service:"mindjack"}));return;
 }
 if(req.method!=="GET"&&req.method!=="HEAD"){res.writeHead(405);res.end();return;}
 let pathname:string;
 try{pathname=decodeURIComponent(new URL(req.url??"/","http://localhost").pathname);}catch{res.writeHead(400);res.end();return;}
 if(pathname.includes("\0")||pathname.includes("\\")){res.writeHead(400);res.end();return;}
 let file=resolve(dist,"."+pathname);
 if(file!==dist&&!file.startsWith(dist+sep)){res.writeHead(403);res.end();return;}
 const exists=(p:string)=>{try{return statSync(p).isFile();}catch{return false;}};
 // SPA routes only; nonexistent assets and unknown API paths return 404.
 if(!exists(file)){
  if(extname(pathname)||pathname.startsWith("/api/")){res.writeHead(404);res.end();return;}
  file=resolve(dist,"index.html");
 }
 if(!exists(file)){res.writeHead(503,{"Content-Type":"text/plain"});res.end("Build the client with npm run build, or use the Vite development server.");return;}
 res.writeHead(200,{"Content-Type":MIME[extname(file)]??"application/octet-stream",
  "Cache-Control":file.includes(sep+"assets"+sep)?"public, max-age=31536000, immutable":"no-cache"});
 if(req.method==="HEAD"){res.end();return;}
 const stream=createReadStream(file);stream.on("error",()=>res.destroy());stream.pipe(res);
}

export function createMindjackServer(options:{distDir?:string;tickMs?:number}={}){
 const dist=resolve(options.distDir??defaultDist);
 const http=createServer((req,res)=>staticHandler(req,res,dist));
 const io=new Server<ClientEvents,ServerEvents>(http,{
  maxHttpBufferSize:8192,pingInterval:10_000,pingTimeout:10_000,
  // Match browser origin to the HTTP host; same-origin Vite proxy / production.
  // Non-browser clients may omit Origin but still need an issued seat token.
  allowRequest:(req,callback)=>{
   const origin=req.headers.origin;
   if(!origin){callback(null,true);return;}
   try{const u=new URL(origin);callback(null,(u.protocol==="http:"||u.protocol==="https:")&&u.host===req.headers.host);}
   catch{callback(null,false);}
  },
 });
 const rooms=new RoomService({send:(id,state)=>io.to(id).emit("room:state",state),
  disconnect:id=>io.sockets.sockets.get(id)?.disconnect(true)});
 io.on("connection",socket=>{
  let windowStart=Date.now(),count=0,lobbyStart=Date.now(),lobbyCount=0;
  const guard=<T>(ack:unknown,work:()=>Reply<T>,lobby=false)=>{
   if(typeof ack!=="function")return;
   const respond=ack as (r:Reply<T>)=>void,now=Date.now();
   if(now-windowStart>=1000){windowStart=now;count=0;}
   if(now-lobbyStart>=10000){lobbyStart=now;lobbyCount=0;}
   if(++count>40||(lobby&&++lobbyCount>8)){respond({ok:false,code:"RATE_LIMIT",message:"Too many requests. Please wait."});return;}
   respond(work());
  };
  socket.on("room:create",ack=>guard(ack,()=>rooms.create(socket.id),true));
  socket.on("room:join",(code,ack)=>guard(ack,()=>rooms.join(socket.id,code),true));
  socket.on("room:resume",(token,ack)=>guard(ack,()=>rooms.resume(socket.id,token),true));
  socket.on("room:ready",(number,ack)=>guard(ack,()=>rooms.ready(socket.id,number)));
  socket.on("room:command",(command,ack)=>guard(ack,()=>rooms.command(socket.id,command)));
  socket.on("room:leave",ack=>guard(ack,()=>rooms.leave(socket.id)));
  socket.on("room:sync",ack=>guard(ack,()=>({ok:true,data:Date.now()})));
  socket.on("disconnect",()=>rooms.disconnect(socket.id));
 });
 const ticker=setInterval(()=>rooms.tick(),options.tickMs??100);ticker.unref();
 const close=()=>new Promise<void>(resolve=>{clearInterval(ticker);io.close(()=>resolve());});
 return {http,io,rooms,close};
}
