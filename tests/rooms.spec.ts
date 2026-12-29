import {describe,expect,it} from "vitest";
import {RoomService} from "../apps/server/src/rooms";
import {ONLINE_TOSS_MS,ONLINE_ROLE_MS,RECONNECT_GRACE_MS,type RoomSnapshot,type Reply} from "@mindjack/shared";
import {onlineScene} from "../apps/client/src/online/onlineScene";

function data<T>(reply:Reply<T>):T{if(!reply.ok)throw new Error(reply.code+": "+reply.message);return reply.data;}
function fixture(){
 let now=1000,token=0;
 const pushed=new Map<string,RoomSnapshot[]>();
 const service=new RoomService({now:()=>now,random:()=>0,token:()=>`token-${++token}`,send:(id,state)=>{
  const list=pushed.get(id)??[];list.push(state);pushed.set(id,list);
 }});
 const advance=(ms:number)=>{now+=ms;service.tick();};
 const create=()=>data(service.create("a"));
 const open=()=>{
  const a=create(),b=data(service.join("b",a.room.code));
  data(service.ready("a",0));data(service.ready("b",0));advance(ONLINE_TOSS_MS);
  return {a,b};
 };
 const state=(id:string)=>service.getSnapshot(id)!;
 const command=(id:string,type:"choose-role"|"select"|"confirm",extra:Record<string,unknown>={})=>{
  const r=state(id);
  return service.command(id,{matchNumber:r.matchNumber,phaseId:r.game!.phaseId,type,...extra});
 };
 const pick=(id:string,cup:number)=>{data(command(id,"select",{cup}));data(command(id,"confirm"));};
 return {service,advance,create,open,state,command,pick,pushed};
}
describe("authoritative private rooms",()=>{
 it("creates a code, reserves two seats and rejects malformed/full/duplicate room membership",()=>{
  const {service,create,state}=fixture(),a=create();
  expect(a.room.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);expect(a.room.seat).toBe(0);
  expect(service.join("b","wrong")).toMatchObject({ok:false,code:"BAD_CODE"});
  expect(service.join("b","BBBBBB")).toMatchObject({ok:false,code:"ROOM_NOT_FOUND"});
  const b=data(service.join("b",a.room.code.toLowerCase()));
  expect(b.room.seat).toBe(1);expect(b.token).not.toBe(a.token);
  expect(service.join("c",a.room.code)).toMatchObject({ok:false,code:"ROOM_FULL"});
  expect(service.create("a")).toMatchObject({ok:false,code:"ALREADY_IN_ROOM"});
  expect(state("a").players.every(p=>p?.connected)).toBe(true);
  expect(JSON.stringify(state("a"))).not.toContain(b.token);
 });
 it("starts only after both ready, prevents premature role choice, and rejects wrong-seat commands",()=>{
  const {service,create,advance,state,command}=fixture(),a=create();
  expect(service.ready("a",0)).toMatchObject({ok:false,code:"WAITING_PLAYER"});
  data(service.join("b",a.room.code));
  data(service.ready("a",0));expect(state("a").status).toBe("waiting");
  data(service.ready("b",0));expect(state("b").game?.phase).toBe("toss");
  expect(command("a","choose-role",{role:"hide"})).toMatchObject({ok:false,code:"NOT_YOUR_TURN"});
  advance(ONLINE_TOSS_MS);expect(state("a").game?.phase).toBe("choose-role");
  expect(command("b","choose-role",{role:"hide",seat:0,now:0})).toMatchObject({ok:false,code:"NOT_YOUR_TURN"});
  data(command("a","choose-role",{role:"hide"}));
  expect(state("a").game?.activeSeat).toBe(0);
  expect(command("b","select",{cup:2,seat:0})).toMatchObject({ok:false,code:"NOT_YOUR_TURN"});
  expect(command("a","select",{cup:5})).toMatchObject({ok:false,code:"INVALID_ACTION"});
  expect(command("a","confirm")).toMatchObject({ok:false,code:"INVALID_ACTION"});
  expect(service.command("intruder",{type:"confirm"})).toMatchObject({ok:false,code:"NO_ROOM"});
 });
 it("sends draft selections only to their owner, excludes secrets from every wire state, and resolves publicly",()=>{
  const {open,state,command,pushed,pick}=fixture();open();data(command("a","choose-role",{role:"hide"}));
  const before=pushed.get("b")!.length;
  data(command("a","select",{cup:3}));expect(state("a").game?.selected).toBe(3);
  expect(pushed.get("b")!.length).toBe(before);expect(state("b").game?.selected).toBeNull();
  const previous=state("a").game!.phaseId;data(command("a","confirm"));
  for(const id of ["a","b"]){const g=state(id).game!;expect(g).not.toHaveProperty("secret");expect(g.selected).toBeNull();expect(g.history).toEqual([]);}
  expect(command("a","confirm",{phaseId:previous})).toMatchObject({ok:false,code:"STALE_TURN"});
  pick("b",3);
  expect(state("a").game?.history[0]).toMatchObject({hider:0,hidden:3,guessed:3,found:true});
  expect(state("b").game?.lives).toEqual([4,5]);
  const v=onlineScene(state("b"))!;
  expect(v.lives).toEqual([5,4]);expect(v.history[0].hider).toBe(1);expect(v.secret).toBeNull();
 });
 it("uses server time for role fallback, hide timeout, guess timeout and automatic reveal",()=>{
  const {open,advance,state,command}=fixture();open();
  advance(ONLINE_ROLE_MS);expect(state("a").game?.phase).toBe("hide");
  advance(15000);expect(state("b").game?.phase).toBe("guess");
  expect(command("a","confirm",{now:0})).toMatchObject({ok:false,code:"NOT_YOUR_TURN"});
  advance(15000);
  expect(state("a").game?.history[0]).toMatchObject({hidden:0,guessed:null,found:false,hideTimedOut:true,guessTimedOut:true});
  advance(2999);expect(state("a").game?.phase).toBe("reveal");
  advance(1);expect(state("b").game).toMatchObject({phase:"hide",round:2,activeSeat:1});
 });
 it("runs all 30 rounds, mirrors seat-relative history, and gates rematches by match number",()=>{
  const {open,state,command,pick,advance,service}=fixture();open();data(command("a","choose-role",{role:"hide"}));
  const counts=[0,0,0];
  for(let n=1;n<=30;n++){
   const g=state("a").game!,hider=n%2?"a":"b",guesser=n%2?"b":"a";
   counts[g.level-1]++;expect(g.cupCount).toBe([5,3,2][g.level-1]);
   pick(hider,g.cupCount-1);pick(guesser,0);advance(3000);
  }
  expect(counts).toEqual([14,10,6]);expect(state("a")).toMatchObject({status:"finished",outcome:{reason:"normal",winner:null}});
  expect(state("b").game?.points).toEqual([15,15]);expect(state("a").game?.lives).toEqual([5,5]);
  const stale=state("a").game!.phaseId;
  data(service.ready("a",1));data(service.ready("b",1));
  expect(state("a")).toMatchObject({matchNumber:2,status:"playing"});
  expect(service.command("a",{matchNumber:1,phaseId:stale,type:"confirm"})).toMatchObject({ok:false,code:"STALE_TURN"});
  expect(state("b").game?.history).toEqual([]);
 });
 it("reconnects a reserved seat with the original token but not an invalid token or old socket",()=>{
  const {open,state,command,service,advance}=fixture(),{b}=open();
  data(command("a","choose-role",{role:"hide"}));
  service.disconnect("b");expect(state("a").players[1]?.connected).toBe(false);
  advance(4000);
  expect(service.resume("c","wrong")).toMatchObject({ok:false,code:"INVALID_SESSION"});
  const resume=data(service.resume("b2",b.token));
  expect(resume.room.seat).toBe(1);expect(resume.room.game?.deadline).toBe(state("a").game?.deadline);
  expect(state("b")).toBeNull();expect(state("a").players[1]?.connected).toBe(true);
  expect(service.command("b",{type:"confirm"})).toMatchObject({ok:false,code:"NO_ROOM"});
  data(service.resume("b3",b.token));expect(state("b2")).toBeNull();
 });
 it("continues clocks while disconnected and forfeits after grace, without modifying persistent stats",()=>{
  const {open,state,command,service,advance}=fixture();open();data(command("a","choose-role",{role:"hide"}));
  service.disconnect("b");advance(15000);
  expect(state("a").game?.phase).toBe("guess");advance(RECONNECT_GRACE_MS-15000);
  expect(state("a")).toMatchObject({status:"finished",outcome:{reason:"forfeit",winner:0}});
  expect(state("a").game?.selected).toBeNull();
  expect(service.ready("a",1)).toMatchObject({ok:false,code:"NOT_READY"});
 });
 it("releases an unready guest after expiry and preserves result when an opponent voluntarily leaves",()=>{
  const {create,service,state,advance,command}=fixture(),a=create();
  data(service.join("b",a.room.code));service.disconnect("b");advance(RECONNECT_GRACE_MS);
  expect(state("a").players[1]).toBeNull();
  data(service.join("c",a.room.code));data(service.ready("a",0));data(service.ready("c",0));
  advance(ONLINE_TOSS_MS);data(command("a","choose-role",{role:"hide"}));data(service.leave("c"));
  expect(state("a")).toMatchObject({status:"finished",outcome:{reason:"forfeit",winner:0}});
  expect(state("c")).toBeNull();
 });
});
