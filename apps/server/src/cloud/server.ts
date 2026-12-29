import {createServer,type RequestListener} from "node:http";
import {Server} from "socket.io";
import type {ClientEvents,ServerEvents,Reply,RoomSnapshot,Session} from "@mindjack/shared";
import {CloudRooms} from "./rooms.ts";
import type {RoomStore} from "./store.ts";
type Outcome<T>={reply:Reply<T>;snapshot:RoomSnapshot|null};
const fail=(code:string,message:string):Reply<never>=>({ok:false,code,message});
const viewKey=(s:RoomSnapshot)=>JSON.stringify({...s,revision:0,serverNow:0});
export function createCloudSocketServer(store:RoomStore,options:{path?:string;pollMs?:number;requestHandler?:RequestListener}={}){
 const http=createServer(options.requestHandler??((_req,res)=>{res.writeHead(404,{"Content-Type":"application/json"});res.end('{"error":"Not found"}');}));
 const io=new Server<ClientEvents,ServerEvents>(http,{
  path:options.path??"/socket.io",transports:["websocket"],maxHttpBufferSize:8192,pingInterval:10_000,pingTimeout:10_000,
  allowRequest:(req,callback)=>{
   const origin=req.headers.origin;if(!origin){callback(null,true);return;}
   try{const u=new URL(origin);callback(null,(u.protocol==="https:"||u.protocol==="http:")&&u.host===req.headers.host);}
   catch{callback(null,false);}
  }
 });
 const rooms=new CloudRooms(store);
 io.on("connection",socket=>{
  let code:string|null=null,lastView="",queue=Promise.resolve(),polling=false,failures=0,pending=0;
  let windowStart=Date.now(),count=0,lobbyStart=Date.now(),lobbyCount=0;
  const emit=(s:RoomSnapshot|null)=>{if(!s||!socket.connected)return;const key=viewKey(s);if(key!==lastView){lastView=key;socket.emit("room:state",s);}};
  const serial=(work:()=>Promise<void>)=>{queue=queue.then(work,work).catch(()=>{});};
  const guarded=<T>(ack:unknown,work:()=>Promise<Outcome<T>>,lobby=false,session=false)=>{
   if(typeof ack!=="function")return;
   const respond=ack as (reply:Reply<T>)=>void,now=Date.now();
   if(now-windowStart>=1000){windowStart=now;count=0;}
   if(now-lobbyStart>=10000){lobbyStart=now;lobbyCount=0;}
   if(pending>=12||++count>40||(lobby&&++lobbyCount>8)){respond(fail("RATE_LIMIT","Too many requests. Please wait."));return;}
   pending++;serial(async()=>{
    try{
     if(!socket.connected)return;
     if(session&&code){respond(fail("ALREADY_IN_ROOM","Leave your current room first."));return;}
     const output=await work();
     if(session&&output.reply.ok){code=(output.reply.data as Session).room.code;lastView="";}
     emit(output.snapshot);
     respond(output.reply);
    }catch{respond(fail("STORAGE_UNAVAILABLE","Room service temporarily unavailable. Try again."));}
    finally{pending--;}
   });
  };
  const bound=<T>(operation:(c:string)=>Promise<Outcome<T>>):Promise<Outcome<T>>=>code?operation(code):Promise.resolve({reply:fail("NO_ROOM","Join a room first."),snapshot:null});
  socket.on("room:create",ack=>guarded(ack,()=>rooms.create(socket.id),true,true));
  socket.on("room:join",(value,ack)=>guarded(ack,()=>rooms.join(socket.id,value),true,true));
  socket.on("room:resume",(token,ack)=>guarded(ack,()=>rooms.resume(socket.id,token),true,true));
  socket.on("room:ready",(number,ack)=>guarded(ack,()=>bound(c=>rooms.ready(c,socket.id,number))));
  socket.on("room:command",(command,ack)=>guarded(ack,()=>bound(c=>rooms.command(c,socket.id,command))));
  socket.on("room:leave",ack=>guarded(ack,async()=>{const output=await bound(c=>rooms.leave(c,socket.id));if(output.reply.ok){code=null;lastView="";}return output;}));
  socket.on("room:sync",ack=>{if(typeof ack==="function")ack({ok:true,data:Date.now()});});
  const timer=setInterval(()=>{
   if(!code||polling||!socket.connected)return;polling=true;
   serial(async()=>{
    try{
     if(!code||!socket.connected)return;
     const output=await rooms.poll(code,socket.id);
     if(output.reply.ok){failures=0;emit(output.snapshot);}
     else if(output.reply.code==="INVALID_SESSION"){emit(output.snapshot);socket.disconnect(true);}
    }catch{
     if(++failures>=3)socket.conn.close(); // transport-close triggers automatic resume
    }finally{polling=false;}
   });
  },options.pollMs??500);timer.unref();
  socket.on("disconnect",()=>{clearInterval(timer);serial(async()=>{if(code)await rooms.disconnect(code,socket.id);});});
 });
 const close=()=>new Promise<void>(resolve=>io.close(()=>resolve()));
 return {http,io,close};
}
