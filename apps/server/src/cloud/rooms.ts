import {randomBytes,randomInt} from "node:crypto";
import {RoomService,ROOM_TTL,FINISHED_TTL,type RoomRecord} from "../rooms.ts";
import {RECONNECT_GRACE_MS,type Reply,type RoomSnapshot,type Session} from "@mindjack/shared";
import type {RoomStore} from "./store.ts";
export const LEASE_MS=15_000,HEARTBEAT_MS=5_000;
const alphabet="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const validCode=(v:unknown):v is string=>typeof v==="string"&&/^[A-HJ-NP-Z2-9]{6}$/.test(v);
const validToken=(v:unknown):v is string=>typeof v==="string"&&/^[A-HJ-NP-Z2-9]{6}\.[A-Za-z0-9_-]{43}$/.test(v);
const seats=[0,1] as const;
type Stored={room:RoomRecord;seen:[number|null,number|null]};
type Result<T>={reply:Reply<T>;snapshot:RoomSnapshot|null};
const result=<T>(reply:Reply<T>,snapshot:RoomSnapshot|null=null):Result<T>=>({reply,snapshot});
const fail=(code:string,message:string):Reply<never>=>({ok:false,code,message});
const ok:Reply={ok:true,data:undefined};
const missing=()=>fail("INVALID_SESSION","Room session expired. Create or join another room.");
export class CloudRooms{
 private readonly store:RoomStore;private readonly now:()=>number;
 constructor(store:RoomStore,now:()=>number=Date.now){this.store=store;this.now=now;}
 private service(code:string,clock:()=>number,send?:(id:string,s:RoomSnapshot)=>void){
  return new RoomService({code:()=>code,token:()=>code+"."+randomBytes(32).toString("base64url"),now:clock,send});
 }
 async create(id:string):Promise<Result<Session>>{
  for(let attempt=0;attempt<8;attempt++){
   const code=Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join("");
   const now=this.now(),service=this.service(code,()=>now),reply=service.create(id);
   if(!reply.ok)return result(reply);
   const next:Stored={room:service.exportRoom(code)!,seen:[now,null]};
   if(await this.store.compareAndSet(code,null,JSON.stringify(next)))return result(reply,reply.data.room);
  }
  return result(fail("CAPACITY","Could not allocate a room. Try again."));
 }
 async join(id:string,input:unknown):Promise<Result<Session>>{
  const code=typeof input==="string"?input.trim().toUpperCase():null;
  if(!validCode(code))return result(fail("BAD_CODE","Enter a valid six-character room code."));
  return this.mutate(code,id,(service)=>service.join(id,code),true);
 }
 async resume(id:string,token:unknown):Promise<Result<Session>>{
  if(!validToken(token))return result(missing());
  return this.mutate(token.slice(0,6),id,service=>service.resume(id,token),true);
 }
 async ready(code:string,id:string,number:unknown){return this.mutate(code,id,s=>s.ready(id,number));}
 async command(code:string,id:string,command:unknown){return this.mutate(code,id,s=>s.command(id,command));}
 async poll(code:string,id:string){return this.mutate(code,id,s=>s.getSnapshot(id)?ok:missing());}
 async leave(code:string,id:string){return this.mutate(code,id,s=>s.leave(id));}
 async disconnect(code:string,id:string){return this.mutate(code,id,s=>{s.disconnect(id);return ok;});}
 /** HTTP requests carry both the issued session token and a generation-specific
  * binding. Validate both inside the same CAS transaction (not in the client). */
 async httpAction(token:unknown,id:unknown,action:unknown,value:unknown):Promise<Result<undefined>>{
  if(!validToken(token)||typeof id!=="string"||!/^http:[A-Za-z0-9_-]{43}$/.test(id))return result(missing());
  const code=token.slice(0,6);
  return this.mutate(code,id,s=>{
   switch(action){
    case "poll":return s.getSnapshot(id)?ok:missing();
    case "ready":return s.ready(id,value);
    case "command":return s.command(id,value);
    case "leave":return s.leave(id);
    default:return fail("BAD_COMMAND","Invalid room action.");
   }
  },false,token);
 }
 /** Rehydrate and replay elapsed server deadlines at their original time, never
  * at the reconnect time. No timer depends on a function instance surviving. */
 private async mutate<T>(code:string,id:string,action:(s:RoomService)=>Reply<T>,lobby=false,credential?:string):Promise<Result<T>>{
  if(!validCode(code))return result(missing());
  for(let attempt=0;attempt<12;attempt++){
   const raw=await this.store.read(code);if(raw===null)return result(missing());
   const stored=JSON.parse(raw) as Stored;
   let clock=this.now(),emitted:RoomSnapshot|null=null;
   const now=clock,service=this.service(code,()=>clock,(socket,state)=>{if(socket===id)emitted=state;});
   service.restoreRoom(stored.room);
   const seen=stored.seen;
   // Unauthorized polling/actions cannot alter a room. Resumes and joins are
   // validated by the room service; stale sockets cannot reclaim a seat.
   if(!lobby&&!stored.room.players.some(p=>p?.socketId===id&&(credential===undefined||p.token===credential))){
    const owner=credential?stored.room.players.find(p=>p?.token===credential):null;
    if(owner)return result(owner.socketId?fail("SESSION_REPLACED","This room was opened in another session."):fail("RECONNECT_REQUIRED","Connection expired. Reconnect to resume."));
    return result(missing());
   }
   for(let step=0;step<128;step++){
    const room=service.exportRoom(code);if(!room)break;
    const deadlines:number[]=[];
    for(const seat of seats){const p=room.players[seat];if(!p)continue;
     if(p.socketId&&seen[seat]!==null)deadlines.push(seen[seat]!+LEASE_MS);
     if(p.disconnectedAt!==null&&room.status!=="finished")deadlines.push(p.disconnectedAt+RECONNECT_GRACE_MS);
    }
    if(room.status==="waiting")deadlines.push(room.touchedAt+ROOM_TTL);
    if(room.status==="finished")deadlines.push(room.touchedAt+FINISHED_TTL);
    if(room.status==="playing"){const deadline=room.tossUntil??room.roleUntil??room.match.deadline;if(deadline!==null)deadlines.push(deadline);}
    const due=Math.min(...deadlines);if(due>now)break;
    clock=due;
    for(const seat of seats){const p=room.players[seat];if(p?.socketId&&seen[seat]!==null&&seen[seat]!+LEASE_MS<=due){service.disconnect(p.socketId);seen[seat]=null;}}
    service.tick();
   }
   clock=now;
   const before=service.exportRoom(code);
   let reply=before?action(service):missing();
   const after=service.exportRoom(code);
   if(credential&&!reply.ok&&reply.code==="INVALID_SESSION"&&after?.players.some(p=>p?.token===credential&&p.socketId===null))
    reply=fail("RECONNECT_REQUIRED","Connection expired. Reconnect to resume.");
   if(after){
    for(const seat of seats){
     const p=after.players[seat],previous=before?.players[seat];
     if(!p?.socketId){seen[seat]=null;continue;}
     if(p.socketId!==previous?.socketId||seen[seat]===null||(p.socketId===id&&now-seen[seat]!>=HEARTBEAT_MS))seen[seat]=now;
    }
   }
   const next=after?JSON.stringify({room:after,seen} satisfies Stored):null;
   const snapshot=service.getSnapshot(id)??emitted;
   if(next===raw||await this.store.compareAndSet(code,raw,next))return result(reply,snapshot);
   // Another socket updated the same room; recompute against committed state.
   await new Promise(r=>setTimeout(r,5+randomInt(15)));
  }
  return result(fail("BUSY","Room is busy. Try again."));
 }
}
