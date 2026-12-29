import {describe,it,expect} from "vitest";
import {CloudRooms,LEASE_MS} from "../apps/server/src/cloud/rooms.ts";
import {RedisRoomStore,type RoomStore} from "../apps/server/src/cloud/store.ts";
import {createCloudSocketServer} from "../apps/server/src/cloud/server.ts";
import type {Reply,Session,RoomSnapshot,ClientEvents,ServerEvents} from "@mindjack/shared";
import {io,type Socket} from "socket.io-client";
class MemoryCAS implements RoomStore{
 readonly data=new Map<string,string>();
 async read(code:string){return this.data.get(code)??null;}
 async compareAndSet(code:string,before:string|null,next:string|null){
  if((this.data.get(code)??null)!==before)return false;
  if(next===null)this.data.delete(code);else this.data.set(code,next);return true;
 }
}
const value=<T>(r:Reply<T>)=>{if(!r.ok)throw Error(r.code);return r.data;};
const active=(s:RoomSnapshot)=>s.game!.activeSeat===0?"a":"b";
async function fixture(){
 let now=1_000_000;const store=new MemoryCAS(),a=new CloudRooms(store,()=>now),b=new CloudRooms(store,()=>now);
 const host=value((await a.create("a")).reply),code=host.room.code,guest=value((await b.join("b",code)).reply);
 await Promise.all([a.ready(code,"a",0),b.ready(code,"b",0)]);
 now+=1800;
 const role=(await a.poll(code,"a")).snapshot!,hider=active(role),guesser=hider==="a"?"b":"a";
 const owner=hider==="a"?a:b;
 value((await owner.command(code,hider,{type:"choose-role",role:"hide",matchNumber:1,phaseId:role.game!.phaseId})).reply);
 return {a,b,store,code,host,guest,hider,guesser,clock:()=>now,advance:(ms:number)=>{now+=ms;},newInstance:()=>new CloudRooms(store,()=>now)};
}
describe("durable Vercel rooms",()=>{
 it("atomically admits one guest across independent instances",async()=>{
  const store=new MemoryCAS(),a=new CloudRooms(store),b=new CloudRooms(store);
  const code=value((await a.create("a")).reply).room.code;
  const joins=await Promise.all([a.join("b",code),b.join("c",code)]);
  expect(joins.filter(x=>x.reply.ok)).toHaveLength(1);
  expect(joins.find(x=>!x.reply.ok)?.reply).toMatchObject({code:"ROOM_FULL"});
 });
 it("preserves secret, shared state, turn identity, and one score under concurrent actions",async()=>{
  const f=await fixture(),{a,b,store,code,hider,guesser}=f;
  const hide=(await a.poll(code,hider)).snapshot!;
  const cmd={matchNumber:1,phaseId:hide.game!.phaseId};
  expect((await b.command(code,guesser,{...cmd,type:"select",cup:3})).reply).toMatchObject({code:"NOT_YOUR_TURN"});
  value((await a.command(code,hider,{...cmd,type:"select",cup:3})).reply);
  const privateView=(await b.poll(code,guesser)).snapshot!;
  expect(privateView.game!.selected).toBeNull();expect(privateView.game).not.toHaveProperty("secret");
  const committed=await Promise.all([a.command(code,hider,{...cmd,type:"confirm"}),b.command(code,hider,{...cmd,type:"confirm"})]);
  expect(committed.filter(x=>x.reply.ok)).toHaveLength(1);
  const resumed=f.newInstance(),token=guesser==="a"?f.host.token:f.guest.token;
  const recovering=value((await resumed.resume("new",token)).reply);
  expect(recovering.room.game!.phase).toBe("guess");expect(recovering.room.game).not.toHaveProperty("secret");
  expect(recovering.room.game!.history).toEqual([]);
  expect((await a.poll(code,guesser)).reply).toMatchObject({code:"INVALID_SESSION"});
  const guess={matchNumber:1,phaseId:recovering.room.game!.phaseId};
  value((await resumed.command(code,"new",{...guess,type:"select",cup:3})).reply);
  const guesses=await Promise.all([resumed.command(code,"new",{...guess,type:"confirm"}),a.command(code,"new",{...guess,type:"confirm"})]);
  expect(guesses.filter(x=>x.reply.ok)).toHaveLength(1);
  const reveal=(await b.poll(code,hider)).snapshot!;
  expect(reveal.game!.history).toHaveLength(1);expect(reveal.game!.history[0]).toMatchObject({found:true,hidden:3,guessed:3});
  expect(reveal.game!.lives.reduce((x,y)=>x+y)).toBe(9);
  expect(store.data.size).toBe(1);
 });
 it("catches up expired turns at original deadlines, without restarting clocks",async()=>{
  const f=await fixture(),initial=(await f.a.poll(f.code,f.hider)).snapshot!;
  // Keep each seat alive up to the point a server disappears.
  f.advance(10_000);await f.a.poll(f.code,"a");await f.b.poll(f.code,"b");
  f.advance(7_000);
  const recovered=f.newInstance(),state=(await recovered.poll(f.code,f.guesser)).snapshot!;
  expect(state.game!.phase).toBe("guess");
  expect(state.game!.deadline).toBe(initial.game!.deadline!+15_000);
  expect(state.game!.selected).toBeNull();
 });
 it("recovers a vanished instance via lease and preserves grace; later forfeits",async()=>{
  const f=await fixture(),{code}=f;
  f.advance(10_000);await f.b.poll(code,"b");
  f.advance(5_000);const missing=(await f.b.poll(code,"b")).snapshot!;
  expect(missing.players[0]?.connected).toBe(false);
  expect(missing.players[0]?.disconnectDeadline).toBe(1_000_000+LEASE_MS+30_000);
  const restored=value((await f.newInstance().resume("a2",f.host.token)).reply);
  expect(restored.room.players[0]?.connected).toBe(true);
  // Explicitly drop the first seat; keep the second alive for the grace period.
  await f.a.disconnect(code,"a2");
  for(let i=0;i<3;i++){f.advance(10_000);await f.b.poll(code,"b");}
  const finished=(await f.b.poll(code,"b")).snapshot!;
  expect(finished.outcome).toEqual({reason:"forfeit",winner:1});
 });
 it("rejects malformed tokens, stale bindings and expired rooms",async()=>{
  const store=new MemoryCAS();let now=1000;const a=new CloudRooms(store,()=>now);
  const host=value((await a.create("a")).reply);
  expect((await a.resume("b","bogus")).reply).toMatchObject({code:"INVALID_SESSION"});
  expect((await a.command(host.room.code,"attacker",{})).reply).toMatchObject({code:"INVALID_SESSION"});
  now+=46_000;expect((await a.resume("new",host.token)).reply).toMatchObject({code:"INVALID_SESSION"});
  expect(store.data.size).toBe(0);
 });
 it("uses authenticated Redis REST and atomic compare-and-set script, fails closed",async()=>{
  const commands:unknown[][]=[];
  const request:typeof fetch=async(_url,options)=>{
   expect((options!.headers as Record<string,string>).Authorization).toBe("Bearer test-secret");
   const command=JSON.parse(String(options!.body));commands.push(command);
   return Response.json({result:command[0]==="GET"?null:command[0]==="PING"?"PONG":1});
  };
  const s=new RedisRoomStore({UPSTASH_REDIS_REST_URL:"https://test.invalid",UPSTASH_REDIS_REST_TOKEN:"test-secret",VERCEL_ENV:"production"},request);
  expect(await s.health()).toBe(true);expect(await s.read("ABC234")).toBeNull();
  expect(await s.compareAndSet("ABC234",null,"data")).toBe(true);
  expect(commands[2]).toEqual(["EVAL",expect.stringContaining("redis.call('GET'"),1,"mindjack:v206a:production:ABC234","0","","1","data"]);
  expect(()=>new RedisRoomStore({})).toThrow("configuration");
  const offline=new RedisRoomStore({UPSTASH_REDIS_REST_URL:"https://test.invalid",UPSTASH_REDIS_REST_TOKEN:"x"},async()=>Response.json({error:"bad"}));
  await expect(offline.read("ABC234")).rejects.toThrow();
 });
 it("two actual WebSocket clients on separate instances, reconnect across instances",async()=>{
  const store=new MemoryCAS(),servers=[createCloudSocketServer(store,{pollMs:30}),createCloudSocketServer(store,{pollMs:30})];
  const sockets:Socket<ServerEvents,ClientEvents>[]=[];
  const wait=async(check:()=>boolean)=>{for(let i=0;i<300;i++){if(check())return;await new Promise(r=>setTimeout(r,15));}throw Error("snapshot timed out");};
  try{
   for(const s of servers)await new Promise<void>(r=>s.http.listen(0,"127.0.0.1",r));
   const connect=async(n:number)=>{const address=servers[n].http.address() as {port:number};const s:Socket<ServerEvents,ClientEvents>=io("http://127.0.0.1:"+address.port,{transports:["websocket"],forceNew:true,reconnection:false});sockets.push(s);await new Promise<void>((r,j)=>{s.once("connect",r);s.once("connect_error",j);});return s;};
   const a=await connect(0),b=await connect(1);
   let as:RoomSnapshot|undefined,bs:RoomSnapshot|undefined;
   a.on("room:state",s=>as=s);b.on("room:state",s=>bs=s);
   const host=value<Session>(await a.timeout(5000).emitWithAck("room:create")),guest=value<Session>(await b.timeout(5000).emitWithAck("room:join",host.room.code));
   value(await a.timeout(5000).emitWithAck("room:ready",0));value(await b.timeout(5000).emitWithAck("room:ready",0));
   await wait(()=>as?.game?.phase==="choose-role"&&bs?.game?.phase==="choose-role");
   b.disconnect();const recovered=await connect(0);const resumed=value<Session>(await recovered.timeout(5000).emitWithAck("room:resume",guest.token));
   expect(resumed.room.seat).toBe(1);expect(resumed.room.game?.phase).toBe("choose-role");
   value(await recovered.timeout(5000).emitWithAck("room:leave"));
   await wait(()=>as?.outcome?.reason==="forfeit");expect(as?.outcome?.winner).toBe(0);
  }finally{sockets.forEach(s=>s.disconnect());await Promise.all(servers.map(s=>s.close()));}
 },15000);
});
