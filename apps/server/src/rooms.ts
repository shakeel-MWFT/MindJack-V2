import { randomBytes,randomInt } from "node:crypto";
import {actingSeat,cupCount,createMatch,matchWinner,otherSeat,projectForSeat,reduceMatch,roundsInLevel,willAdvanceLevel,willEndMatch,
 type MatchAction,type MatchState,type Seat,type Role} from "@mindjack/game-engine";
import {ROOM_CODE_LENGTH,RECONNECT_GRACE_MS,ONLINE_ROLE_MS,ONLINE_TOSS_MS,
 type RoomSnapshot,type RoomStatus,type RoomOutcome,type Reply,type Session,type OnlineGame} from "@mindjack/shared";

const CODE_ALPHABET="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const ROOM_TTL=10*60_000,FINISHED_TTL=5*60_000,MAX_ROOMS=256;
type Member={token:string;socketId:string|null;ready:boolean;disconnectedAt:number|null};
export type RoomRecord={code:string;players:[Member|null,Member|null];status:RoomStatus;match:MatchState;matchNumber:number;
 revision:number;tossUntil:number|null;roleUntil:number|null;outcome:RoomOutcome|null;message:string|null;touchedAt:number};
type Room=RoomRecord;
type Binding={room:Room;seat:Seat};
type Options={code?:()=>string;now?:()=>number;random?: (max:number)=>number;token?:()=>string;send?:(socketId:string,state:RoomSnapshot)=>void;disconnect?: (socketId:string)=>void};
const ok=<T=undefined>(data:T=undefined as T):Reply<T>=>({ok:true,data});
const fail=(code:string,message:string):Reply<never>=>({ok:false,code,message});
const isObject=(v:unknown):v is Record<string,unknown>=>typeof v==="object"&&v!==null&&!Array.isArray(v);
const integer=(value:unknown):value is number=>typeof value==="number"&&Number.isSafeInteger(value);
const seats=[0,1] as const;

export class RoomService{
 private readonly rooms=new Map<string,Room>();
 private readonly sockets=new Map<string,Binding>();
 private readonly tokens=new Map<string,Binding>();
 private readonly codeFactory?:()=>string;
 private readonly now:()=>number;
 private readonly random:(max:number)=>number;
 private readonly token:()=>string;
 private readonly send:(socketId:string,state:RoomSnapshot)=>void;
 private readonly disconnectSocket:(socketId:string)=>void;
 constructor(options:Options={}){
  this.codeFactory=options.code;this.now=options.now??Date.now;this.random=options.random??randomInt;
  this.token=options.token??(()=>randomBytes(32).toString("base64url"));
  this.send=options.send??(()=>{});this.disconnectSocket=options.disconnect??(()=>{});
 }
 private snapshot(room:Room,seat:Seat,now:number):RoomSnapshot{
  const m=room.match,projected=projectForSeat(m,seat);
  const phase=room.status==="finished"?"complete":room.tossUntil!==null?"toss":m.phase;
  const game:OnlineGame|null=room.status==="waiting"||room.status==="closed"?null:{
   phase,phaseId:m.phaseId,activeSeat:phase==="toss"||phase==="complete"?null:actingSeat(m),
   level:m.levelIndex+1,round:m.round,roundsInLevel:roundsInLevel(m.levelIndex),matchRound:m.matchRound,cupCount:cupCount(m),
   tossWinner:m.tossWinner,firstHider:m.firstHider,
   deadline:room.status==="finished"?null:room.tossUntil??room.roleUntil??m.deadline,
   selected:room.status==="playing"&&(phase==="hide"||phase==="guess")?projected.selected:null,
   lives:m.lives,points:m.points,history:m.history,
   endsMatch:willEndMatch(m),nextLevel:willAdvanceLevel(m)
  };
  const players=seats.map(s=>{
   const p=room.players[s];return p?{seat:s,connected:p.socketId!==null,ready:p.ready,
    disconnectDeadline:p.disconnectedAt===null?null:p.disconnectedAt+RECONNECT_GRACE_MS}:null;
  }) as [RoomSnapshot["players"][0],RoomSnapshot["players"][1]];
  return {code:room.code,seat,revision:room.revision,matchNumber:room.matchNumber,serverNow:now,status:room.status,
   players,game,outcome:room.outcome,message:room.message};
 }
 private publish(room:Room,now:number){
  room.revision++;room.touchedAt=now;
  for(const seat of seats){
   const id=room.players[seat]?.socketId;
   if(id)this.send(id,this.snapshot(room,seat,now)); // never broadcast common raw state
  }
 }
 private removeMember(room:Room,seat:Seat){
  const p=room.players[seat];if(!p)return;
  this.tokens.delete(p.token);
  if(p.socketId)this.sockets.delete(p.socketId);
  room.players[seat]=null;
 }
 private close(room:Room,message:string,now:number){
  room.status="closed";room.message=message;this.publish(room,now);
  for(const seat of seats)this.removeMember(room,seat);
  this.rooms.delete(room.code);
 }
 private addMember(room:Room,seat:Seat,socketId:string):Member{
  let token=this.token();while(this.tokens.has(token))token=this.token();
  const p:Member={token,socketId,ready:false,disconnectedAt:null};room.players[seat]=p;
  const binding={room,seat};this.sockets.set(socketId,binding);this.tokens.set(token,binding);
  return p;
 }
 private session(binding:Binding,now:number):Session{
  return {token:binding.room.players[binding.seat]!.token,room:this.snapshot(binding.room,binding.seat,now)};
 }
 create(socketId:string):Reply<Session>{
  if(this.sockets.has(socketId))return fail("ALREADY_IN_ROOM","Leave your current room first.");
  this.tick();
  if(this.rooms.size>=MAX_ROOMS)return fail("CAPACITY","The server is full. Try again shortly.");
  let code="";for(let i=0;i<64;i++){
   code=this.codeFactory?.()??Array.from({length:ROOM_CODE_LENGTH},()=>CODE_ALPHABET[this.random(CODE_ALPHABET.length)]).join("");
   if(!this.rooms.has(code))break;
  }
  if(this.rooms.has(code))return fail("CAPACITY","Could not allocate a room. Try again.");
  const now=this.now(),room:Room={code,players:[null,null],status:"waiting",match:createMatch(),matchNumber:0,
   revision:0,tossUntil:null,roleUntil:null,outcome:null,message:null,touchedAt:now};
  this.rooms.set(code,room);this.addMember(room,0,socketId);this.publish(room,now);
  return ok(this.session({room,seat:0},now));
 }
 join(socketId:string,value:unknown):Reply<Session>{
  if(this.sockets.has(socketId))return fail("ALREADY_IN_ROOM","Leave your current room first.");
  if(typeof value!=="string"||!new RegExp(`^[${CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`).test(value.trim().toUpperCase()))return fail("BAD_CODE","Enter a valid six-character room code.");
  this.tick();const room=this.rooms.get(value.trim().toUpperCase());
  if(!room||room.status!=="waiting")return fail("ROOM_NOT_FOUND","This room is unavailable or its match has started.");
  if(room.players[1])return fail("ROOM_FULL","This room already has two players.");
  if(!room.players[0]?.socketId)return fail("HOST_OFFLINE","The host is reconnecting. Try again shortly.");
  const now=this.now();this.addMember(room,1,socketId);this.publish(room,now);
  return ok(this.session({room,seat:1},now));
 }
 resume(socketId:string,token:unknown):Reply<Session>{
  if(typeof token!=="string"||token.length>100)return fail("INVALID_SESSION","Room session expired.");
  this.tick();const binding=this.tokens.get(token);
  if(!binding)return fail("INVALID_SESSION","Room session expired.");
  const existing=this.sockets.get(socketId);
  if(existing&&existing!==binding)return fail("ALREADY_IN_ROOM","Leave your current room first.");
  const {room,seat}=binding,p=room.players[seat]!;
  const oldSocket=p.socketId;
  if(oldSocket&&oldSocket!==socketId)this.sockets.delete(oldSocket);
  p.socketId=socketId;p.disconnectedAt=null;this.sockets.set(socketId,binding);
  if(oldSocket&&oldSocket!==socketId)this.disconnectSocket(oldSocket);
  this.publish(room,this.now());return ok(this.session(binding,this.now()));
 }
 ready(socketId:string,matchNumber:unknown):Reply{
  const binding=this.sockets.get(socketId);if(!binding)return fail("NO_ROOM","Join a room first.");
  const {room,seat}=binding,now=this.now();this.tickRoom(room,now);
  if(room.status!=="waiting"&&!(room.status==="finished"&&room.outcome?.reason==="normal"))return fail("NOT_READY","A new duel cannot start yet.");
  if(!integer(matchNumber)||matchNumber!==room.matchNumber)return fail("STALE_MATCH","The room has changed.");
  const member=room.players[seat];
  if(!member||member.socketId!==socketId)return fail("NO_ROOM","Room session expired.");
  if(!room.players.every(p=>p?.socketId))return fail("WAITING_PLAYER","Wait until both players are connected.");
  member.ready=true;
  if(room.players.every(p=>p?.ready)){
   room.matchNumber++;room.match=reduceMatch(createMatch(),{type:"start",tossWinner:this.random(2) as Seat,phaseId:0,now});
   room.status="playing";room.outcome=null;room.message=null;
   room.tossUntil=now+ONLINE_TOSS_MS;room.roleUntil=null;
   room.players.forEach(p=>{if(p)p.ready=false;});
  }
  this.publish(room,now);return ok();
 }
 command(socketId:string,input:unknown):Reply{
  const binding=this.sockets.get(socketId);if(!binding)return fail("NO_ROOM","Join a room first.");
  const {room,seat}=binding,now=this.now();this.tickRoom(room,now);
  if(room.status!=="playing"||!isObject(input)||!integer(input.matchNumber)||!integer(input.phaseId)||
    input.matchNumber!==room.matchNumber||input.phaseId!==room.match.phaseId)return fail("STALE_TURN","The turn has changed.");
  const m=room.match;
  if(room.tossUntil!==null||actingSeat(m)!==seat)return fail("NOT_YOUR_TURN","Wait for your turn.");
  const stamp={now,phaseId:m.phaseId,seat};
  let action:MatchAction;
  if(input.type==="choose-role"&&(input.role==="hide"||input.role==="guess"))action={type:"choose-role",role:input.role,...stamp};
  else if(input.type==="select"&&integer(input.cup))action={type:"select",cup:input.cup,...stamp};
  else if(input.type==="confirm")action={type:"confirm",...stamp};
  else return fail("BAD_COMMAND","Invalid game action.");
  const next=reduceMatch(m,action);
  if(next===m)return fail("INVALID_ACTION","This action is not valid in the current turn.");
  room.match=next;if(m.phase==="choose-role")room.roleUntil=null;
  // Draft selections are sent only back to their owner. The opponent gets
  // a new snapshot only when a public phase or connection state changes.
  if(action.type==="select"){
   if(m.selected!==next.selected){room.revision++;room.touchedAt=now;this.send(socketId,this.snapshot(room,seat,now));}
  }else this.publish(room,now);
  return ok();
 }
 disconnect(socketId:string){
  const binding=this.sockets.get(socketId);if(!binding)return;
  this.sockets.delete(socketId);const {room,seat}=binding,p=room.players[seat];
  if(!p||p.socketId!==socketId)return;
  p.socketId=null;p.disconnectedAt=this.now();p.ready=false;
  this.publish(room,this.now());
 }
 private finish(room:Room,outcome:RoomOutcome,now:number){
  room.status="finished";room.outcome=outcome;room.tossUntil=null;room.roleUntil=null;
  room.players.forEach(p=>{if(p)p.ready=false;});this.publish(room,now);
 }
 leave(socketId:string):Reply{
  const binding=this.sockets.get(socketId);if(!binding)return ok();
  const {room,seat}=binding,now=this.now();this.tickRoom(room,now);
  if(room.status==="closed")return ok();
  this.removeMember(room,seat);
  if(room.status==="playing"){
   const other=otherSeat(seat);
   this.finish(room,{reason:room.players[other]?.socketId?"forfeit":"abandoned",winner:room.players[other]?.socketId?other:null},now);
  }else if(room.status==="waiting"&&seat===1){
   if(room.players[0])room.players[0].ready=false;
   this.publish(room,now);
  }else if(room.status==="finished"&&room.players.some(Boolean)){
   room.message="The other player left the room.";this.publish(room,now);
  }else this.close(room,"The other player left the room.",now);
  return ok();
 }
 private tickRoom(room:Room,now:number){
  if(room.status==="closed")return;
  if(room.status==="waiting"){
   if(now-room.touchedAt>=ROOM_TTL){this.close(room,"Room expired.",now);return;}
   const expired=seats.find(s=>{const p=room.players[s];return p?.disconnectedAt!=null&&now-p.disconnectedAt>=RECONNECT_GRACE_MS;});
   if(expired===0){this.close(room,"Host did not reconnect.",now);return;}
   if(expired===1){this.removeMember(room,1);if(room.players[0])room.players[0].ready=false;this.publish(room,now);}
   return;
  }
  if(room.status==="finished"){
   if(now-room.touchedAt>=FINISHED_TTL)this.close(room,"Room expired.",now);
   return;
  }
  // Disconnected players have a bounded chance to resume. Active game clocks
  // continue; expiry is an online session outcome, not new core rules.
  const expired=seats.find(s=>{const p=room.players[s];return p?.disconnectedAt!=null&&now-p.disconnectedAt>=RECONNECT_GRACE_MS;});
  if(expired!==undefined){
   const other=otherSeat(expired),winner=room.players[other]?.socketId?other:null;
   this.finish(room,{reason:winner===null?"abandoned":"forfeit",winner},now);return;
  }
  if(room.tossUntil!==null){
   if(now>=room.tossUntil){room.tossUntil=null;room.roleUntil=now+ONLINE_ROLE_MS;this.publish(room,now);}
   return;
  }
  const m=room.match,stamp={now,phaseId:m.phaseId};
  if(room.roleUntil!==null&&now>=room.roleUntil&&m.tossWinner!==null){
   const role:Role=this.random(2)===0?"hide":"guess";
   room.match=reduceMatch(m,{type:"choose-role",seat:m.tossWinner,role,...stamp});
   room.roleUntil=null;this.publish(room,now);return;
  }
  if(m.deadline===null||now<m.deadline)return;
  room.match=reduceMatch(m,m.phase==="reveal"?{type:"advance",...stamp}:{type:"timeout",randomCup:this.random(cupCount(m)),...stamp});
  if(room.match.phase==="complete")this.finish(room,{reason:"normal",winner:matchWinner(room.match)},now);
  else if(room.match!==m)this.publish(room,now);
 }
 tick(){const now=this.now();for(const room of this.rooms.values())this.tickRoom(room,now);}
 getSnapshot(socketId:string):RoomSnapshot|null{
  const b=this.sockets.get(socketId);return b?this.snapshot(b.room,b.seat,this.now()):null;
 }
 /** Internal persistence boundary; never use this record as a client DTO. */
 restoreRoom(record:RoomRecord){
  if(this.rooms.size)throw new Error("Restore requires an empty room service");
  const room=structuredClone(record);this.rooms.set(room.code,room);
  for(const seat of seats){const member=room.players[seat];if(!member)continue;
   const binding={room,seat};this.tokens.set(member.token,binding);
   if(member.socketId)this.sockets.set(member.socketId,binding);
  }
 }
 exportRoom(code:string):RoomRecord|null{
  const room=this.rooms.get(code);return room?structuredClone(room):null;
 }
 get roomCount(){return this.rooms.size;}
}
