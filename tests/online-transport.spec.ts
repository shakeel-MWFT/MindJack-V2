import {describe,expect,it} from "vitest";
import {io,type Socket} from "socket.io-client";
import type {ClientEvents,ServerEvents,Reply,RoomSnapshot,Session} from "@mindjack/shared";
import {createMindjackServer} from "../apps/server/src/server";
type Client=Socket<ServerEvents,ClientEvents>;
function data<T>(r:Reply<T>):T{if(!r.ok)throw new Error(r.code);return r.data;}
const wait=(check:()=>boolean,ms=5000)=>new Promise<void>((resolve,reject)=>{
 const start=Date.now();const timer=setInterval(()=>{if(check()){clearInterval(timer);resolve();}
 else if(Date.now()-start>ms){clearInterval(timer);reject(new Error("state deadline"));}},10);
});
describe("real Socket.IO transport",()=>{
 it("connects two independent clients, emits seat-specific state, resumes and rejects unauthorized actions",async()=>{
  const server=createMindjackServer({tickMs:25});
  const clients:Client[]=[];
  try{
   await new Promise<void>(resolve=>server.http.listen(0,"127.0.0.1",resolve));
   const address=server.http.address();if(!address||typeof address==="string")throw Error("no bound port");
   const url=`http://127.0.0.1:${address.port}`;
   async function connect(){
    const s:Client=io(url,{transports:["websocket"],forceNew:true,reconnection:false});clients.push(s);
    await new Promise<void>((resolve,reject)=>{s.once("connect",resolve);s.once("connect_error",reject);});return s;
   }
   const a=await connect(),b=await connect(),intruder=await connect();
   let as:RoomSnapshot|undefined,bs:RoomSnapshot|undefined;
   a.on("room:state",s=>as=s);b.on("room:state",s=>bs=s);
   const host=data<Session>(await a.timeout(2000).emitWithAck("room:create"));
   const guest=data<Session>(await b.timeout(2000).emitWithAck("room:join",host.room.code));
   expect(guest.room.seat).toBe(1);expect(guest.token).not.toBe(host.token);
   expect(await intruder.timeout(2000).emitWithAck("room:command",{type:"confirm",matchNumber:0,phaseId:0})).toMatchObject({ok:false,code:"NO_ROOM"});
   data(await a.timeout(2000).emitWithAck("room:ready",0));data(await b.timeout(2000).emitWithAck("room:ready",0));
   await wait(()=>as?.game?.phase==="choose-role"&&bs?.game?.phase==="choose-role");
   const winner=as!.game!.tossWinner!,hider=winner===0?a:b,guesser=winner===0?b:a;
   const game=()=>as!.game!;
   data(await hider.timeout(2000).emitWithAck("room:command",{type:"choose-role",role:"hide",matchNumber:1,phaseId:game().phaseId}));
   await wait(()=>as?.game?.phase==="hide"&&bs?.game?.phase==="hide");
   const getGuess=()=>winner===0?bs!:as!,getHide=()=>winner===0?as!:bs!;
   const previous=getGuess().revision;
   data(await hider.timeout(2000).emitWithAck("room:command",{type:"select",cup:4,matchNumber:1,phaseId:game().phaseId}));
   await wait(()=>getHide().game?.selected===4);expect(getGuess().revision).toBe(previous);
   data(await hider.timeout(2000).emitWithAck("room:command",{type:"confirm",matchNumber:1,phaseId:game().phaseId}));
   await wait(()=>as?.game?.phase==="guess"&&bs?.game?.phase==="guess");
   expect(getGuess().game).not.toHaveProperty("secret");expect(getGuess().game?.selected).toBeNull();expect(getGuess().game?.history).toEqual([]);
   const resumeToken=winner===0?guest.token:host.token;
   guesser.disconnect();await wait(()=>getHide().players[winner===0?1:0]?.connected===false);
   const recovered=await connect();
   const resumed=data<Session>(await recovered.timeout(2000).emitWithAck("room:resume",resumeToken));
   expect(resumed.room.game?.phase).toBe("guess");expect(resumed.room.game).not.toHaveProperty("secret");
   data(await recovered.timeout(2000).emitWithAck("room:command",{type:"select",cup:4,matchNumber:1,phaseId:resumed.room.game!.phaseId}));
   data(await recovered.timeout(2000).emitWithAck("room:command",{type:"confirm",matchNumber:1,phaseId:resumed.room.game!.phaseId}));
   await wait(()=>getHide().game?.phase==="reveal");
   expect(getHide().game?.history[0]).toMatchObject({hidden:4,guessed:4,found:true});
   expect((await fetch(url+"/health")).status).toBe(200);
  }finally{clients.forEach(s=>s.disconnect());await server.close();}
 },12000);
});
