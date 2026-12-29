import {actingSeat,cupCount,createMatch,matchWinner,projectForSeat,reduceMatch,roundsInLevel,willAdvanceLevel,willEndMatch,
 type MatchState,type Role,type Seat} from "@mindjack/game-engine";
import {TOSS_MS,type Scene} from "./localMatch.ts";

/**
 * Local two-player adapter. The engine's logical clock excludes only the
 * privacy handover; it continues normally through gameplay, strategy and reveal.
 * No changes to engine rules or authoritative state are necessary.
 */
type Handoff=Readonly<{seat:Seat;role:Role;since:number}>;
export type PassMatch=Readonly<{
 match:MatchState;handoff:Handoff|null;tossUntil:number|null;clockOffset:number;
 lastRealTime:number;version:number;
}>;
type Timed={now:number;version:number};
export type PassAction=
 | (Timed&{type:"start";tossWinner:Seat})
 | (Timed&{type:"choose-role";seat:Seat;role:Role})
 | (Timed&{type:"ready";seat:Seat})
 | (Timed&{type:"select";seat:Seat;cup:number})
 | (Timed&{type:"confirm";seat:Seat})
 | (Timed&{type:"elapsed";randomCup:number})
 | {type:"reset"};
export type PassScene=Scene&Readonly<{turnSeat:Seat|null;handoff:Readonly<{seat:Seat;role:Role}>|null}>;
export function initialPass():PassMatch{
 return {match:createMatch(),handoff:null,tossUntil:null,clockOffset:0,lastRealTime:0,version:0};
}
export function passDeadline(s:PassMatch):number|null{
 if(s.handoff)return null;
 return s.tossUntil??(s.match.deadline===null?null:s.match.deadline+s.clockOffset);
}
function accept(s:PassMatch,m:MatchState,now:number):PassMatch{
 if(m===s.match)return s;
 const changed=m.phaseId!==s.match.phaseId;
 const actor=actingSeat(m);
 const handoff=changed&&(m.phase==="hide"||m.phase==="guess")&&actor!==null?
  {seat:actor,role:m.phase,since:now}:null;
 return {...s,match:m,handoff,lastRealTime:now,version:s.version+Number(changed)};
}
export function reducePass(s:PassMatch,a:PassAction):PassMatch{
 if(a.type==="reset")return {...initialPass(),version:s.version+1};
 if(a.version!==s.version||!Number.isFinite(a.now)||a.now<s.lastRealTime)return s;
 const m=s.match,stamp={phaseId:m.phaseId,now:a.now-s.clockOffset};
 if(s.handoff){
  if(a.type!=="ready"||a.seat!==s.handoff.seat)return s;
  // The engine entered this private turn at gate creation. Removing the
  // transfer time from its clock preserves the complete 15-second deadline.
  const offset=s.clockOffset+a.now-s.handoff.since;
  if(!Number.isFinite(offset))return s;
  return {...s,handoff:null,clockOffset:offset,lastRealTime:a.now,version:s.version+1};
 }
 if(s.tossUntil!==null){
  if(a.type!=="elapsed"||a.now<s.tossUntil)return s;
  return {...s,tossUntil:null,lastRealTime:a.now,version:s.version+1};
 }
 if(a.type==="start"){
  const next=reduceMatch(m,{type:"start",tossWinner:a.tossWinner,...stamp});
  return next===m?s:{...accept(s,next,a.now),tossUntil:a.now+TOSS_MS};
 }
 if(a.type==="choose-role")return accept(s,reduceMatch(m,{type:"choose-role",role:a.role,seat:a.seat,...stamp}),a.now);
 if(a.type==="elapsed"){
  const deadline=passDeadline(s);
  if(deadline===null||a.now<deadline)return s;
  const next=m.phase==="reveal"?reduceMatch(m,{type:"advance",...stamp}):
   reduceMatch(m,{type:"timeout",randomCup:a.randomCup,...stamp});
  return accept(s,next,a.now);
 }
 if(a.type==="select")return accept(s,reduceMatch(m,{type:"select",seat:a.seat,cup:a.cup,...stamp}),a.now);
 if(a.type==="confirm")return accept(s,reduceMatch(m,{type:"confirm",seat:a.seat,...stamp}),a.now);
 return s;
}
export function passScene(s:PassMatch):PassScene{
 const m=s.match,actor=actingSeat(m),v=projectForSeat(m,actor??0);
 const phase=s.tossUntil!==null?"toss":s.handoff?"handoff":m.phase;
 // Do not pass a live committed secret to the UI, even during handover.
 // After guessing, completed results (shared with both players) are public.
 return {phase,turnSeat:actor,handoff:s.handoff?{seat:s.handoff.seat,role:s.handoff.role}:null,
  level:m.levelIndex+1,round:m.round,roundsInLevel:roundsInLevel(m.levelIndex),matchRound:m.matchRound,
  cupCount:cupCount(m),selected:s.handoff?null:v.selected,secret:null,deadline:passDeadline(s),
  lives:v.lives,points:v.points,history:v.history,tossWinner:v.tossWinner,firstHider:v.firstHider,
  endsMatch:willEndMatch(m),nextLevel:willAdvanceLevel(m),winner:matchWinner(m)};
}
