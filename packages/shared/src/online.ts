import type { Phase,Role,Seat,Score,Result } from "@mindjack/game-engine";

export const ROOM_CODE_LENGTH=6;
export const RECONNECT_GRACE_MS=30_000;
export const ONLINE_ROLE_MS=15_000;
export const ONLINE_TOSS_MS=1_800;
export type RoomStatus="waiting"|"playing"|"finished"|"closed";
export type RoomOutcome=Readonly<{reason:"normal"|"forfeit"|"abandoned";winner:Seat|null}>;
export type RoomPlayer=Readonly<{seat:Seat;connected:boolean;ready:boolean;disconnectDeadline:number|null}>;
/** Explicit allowlist. Never serialize MatchState, session tokens, or live secrets. */
export type OnlineGame=Readonly<{
 phase:Phase|"toss";phaseId:number;activeSeat:Seat|null;
 level:number;round:number;roundsInLevel:number;matchRound:number;cupCount:number;
 tossWinner:Seat|null;firstHider:Seat|null;deadline:number|null;
 selected:number|null;lives:Score;points:Score;history:readonly Result[];
 endsMatch:boolean;nextLevel:boolean;
}>;
export type RoomSnapshot=Readonly<{
 code:string;seat:Seat;revision:number;matchNumber:number;serverNow:number;status:RoomStatus;
 players:readonly [RoomPlayer|null,RoomPlayer|null];game:OnlineGame|null;
 outcome:RoomOutcome|null;message:string|null;
}>;
export type Session=Readonly<{token:string;room:RoomSnapshot}>;
export type Reply<T=undefined>={ok:true;data:T}|{ok:false;code:string;message:string};
export type OnlineCommand=Readonly<{matchNumber:number;phaseId:number}&(
 {type:"choose-role";role:Role}|{type:"select";cup:number}|{type:"confirm"})>;
export interface ClientEvents{
 "room:create":(ack:(reply:Reply<Session>)=>void)=>void;
 "room:join":(code:string,ack:(reply:Reply<Session>)=>void)=>void;
 "room:resume":(token:string,ack:(reply:Reply<Session>)=>void)=>void;
 "room:ready":(matchNumber:number,ack:(reply:Reply)=>void)=>void;
 "room:command":(command:OnlineCommand,ack:(reply:Reply)=>void)=>void;
 "room:leave":(ack:(reply:Reply)=>void)=>void;
 "room:sync":(ack:(reply:Reply<number>)=>void)=>void;
}
export interface ServerEvents{"room:state":(state:RoomSnapshot)=>void}
