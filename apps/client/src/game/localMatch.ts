import { actingSeat,cupCount,createMatch,matchWinner,MVP_RULES,projectForSeat,reduceMatch,roundsInLevel,willAdvanceLevel,willEndMatch,
  type MatchState,type Result,type Role,type Score,type Seat } from "@mindjack/game-engine";
import { chooseRivalCup } from "./ai/adaptiveRival.ts";

/** Local practice adapter. These pacing constants are visuals/AI scheduling,
 * not alternate rules. Both seats get the same core 15-second deadline. */
export const RIVAL_MS=1500;
export const HIDE_SEAL_MS=600;
export const TOSS_MS=1800;
type Overlay = {kind:"toss"|"rival-role"|"hide-seal";deadline:number};
export type LocalMatch = Readonly<{match:MatchState;overlay:Overlay|null;botDue:number|null;version:number}>;
export type Phase="ready"|"handoff"|"toss"|"choose-role"|"rival-role"|"hide"|"hide-seal"|"rival-guess"|"rival-hide"|"guess"|"reveal"|"complete";
export type Scene=Readonly<{
  phase:Phase;level:number;round:number;roundsInLevel:number;matchRound:number;cupCount:number;
  selected:number|null;secret:number|null;deadline:number|null;lives:Score;points:Score;
  history:readonly Result[];tossWinner:Seat|null;firstHider:Seat|null;endsMatch:boolean;nextLevel:boolean;winner:Seat|null;
}>;
type Timed={now:number;version:number};
export type LocalAction =
 | (Timed & {type:"start";tossWinner:Seat})
 | (Timed & {type:"choose-role";role:Role})
 | (Timed & {type:"select";cup:number})
 | (Timed & {type:"confirm"})
 | (Timed & {type:"elapsed";randomCup:number;botRoll:number;rivalRole:Role})
 | {type:"reset"};

export function initialLocal():LocalMatch {return {match:createMatch(),overlay:null,botDue:null,version:0};}
function scheduled(m:MatchState,now:number):number|null {
  return (m.phase==="hide"||m.phase==="guess")&&actingSeat(m)===1&&m.deadline!==null
    ? Math.min(now+RIVAL_MS,m.deadline):null;
}
function withMatch(state:LocalMatch,match:MatchState,now:number,overlay:Overlay|null=null):LocalMatch{
  if(match===state.match)return state;
  const changedPhase=match.phaseId!==state.match.phaseId;
  return {...state,match,overlay,botDue:overlay?null:scheduled(match,now),version:state.version+(changedPhase?1:0)};
}
function commit(state:LocalMatch,match:MatchState,now:number):LocalMatch{
  // The human's concealment beat plays while the rival's core turn runs.
  const seal=state.match.phase==="hide"&&actingSeat(state.match)===0&&match.phase==="guess";
  return withMatch(state,match,now,seal?{kind:"hide-seal",deadline:now+HIDE_SEAL_MS}:null);
}
export function wakeDeadline(s:LocalMatch):number|null{
  return s.overlay?.deadline??s.botDue??s.match.deadline;
}
export function reduceLocal(s:LocalMatch,a:LocalAction):LocalMatch{
  if(a.type==="reset")return {...initialLocal(),version:s.version+1};
  if(a.version!==s.version||!Number.isFinite(a.now))return s;
  const m=s.match, stamp={now:a.now,phaseId:m.phaseId};
  if(a.type==="start"){
    if(s.overlay)return s;
    const next=reduceMatch(m,{type:"start",tossWinner:a.tossWinner,...stamp});
    return withMatch(s,next,a.now,{kind:"toss",deadline:a.now+TOSS_MS});
  }
  if(a.type==="elapsed"){
    const deadline=wakeDeadline(s);
    if(deadline===null||a.now<deadline)return s;
    if(s.overlay){
      if(s.overlay.kind==="toss"){
        return {...s,overlay:m.tossWinner===0?null:{kind:"rival-role",deadline:a.now+RIVAL_MS},version:s.version+1};
      }
      if(s.overlay.kind==="rival-role"){
        return withMatch(s,reduceMatch(m,{type:"choose-role",seat:1,role:a.rivalRole,...stamp}),a.now);
      }
      return {...s,overlay:null,botDue:scheduled(m,a.now),version:s.version+1};
    }
    if(m.phase==="reveal")return withMatch(s,reduceMatch(m,{type:"advance",...stamp}),a.now);
    if(m.deadline!==null&&a.now>=m.deadline)return commit(s,reduceMatch(m,{type:"timeout",randomCup:a.randomCup,...stamp}),a.now);
    if(s.botDue!==null&&actingSeat(m)===1&&(m.phase==="hide"||m.phase==="guess")){
      // Explicit public inputs only; never pass the authoritative MatchState,
      // as it contains the opponent's active secret and selection.
      if(!Number.isInteger(a.randomCup)||a.randomCup<0||a.randomCup>=cupCount(m)||
        !Number.isFinite(a.botRoll)||a.botRoll<0||a.botRoll>=1)return s;
      const cup=chooseRivalCup({history:m.history,seat:1,role:m.phase,
        levelIndex:m.levelIndex,matchRound:m.matchRound},a.randomCup,a.botRoll);
      const selected=reduceMatch(m,{type:"select",seat:1,cup,...stamp});
      const next=reduceMatch(selected,{type:"confirm",seat:1,...stamp});
      return commit(s,next,a.now);
    }
    return s;
  }
  if(s.overlay)return s;
  if(a.type==="choose-role")return withMatch(s,reduceMatch(m,{type:"choose-role",seat:0,role:a.role,...stamp}),a.now);
  if(a.type==="select"){
    const next=reduceMatch(m,{type:"select",seat:0,cup:a.cup,...stamp});
    return next===m?s:{...s,match:next}; // do not restart the active timer
  }
  if(a.type==="confirm")return commit(s,reduceMatch(m,{type:"confirm",seat:0,...stamp}),a.now);
  return s;
}
export function localScene(s:LocalMatch):Scene{
  const m=s.match,v=projectForSeat(m,0),actor=actingSeat(m);
  const phase:Phase=s.overlay?.kind??(m.phase==="hide"&&actor===1?"rival-hide":m.phase==="guess"&&actor===1?"rival-guess":m.phase);
  return {phase,level:m.levelIndex+1,round:m.round,roundsInLevel:roundsInLevel(m.levelIndex),matchRound:m.matchRound,
    cupCount:cupCount(m),selected:v.selected,secret:v.secret,deadline:wakeDeadline(s),lives:v.lives,points:v.points,
    history:v.history,tossWinner:v.tossWinner,firstHider:v.firstHider,endsMatch:willEndMatch(m),nextLevel:willAdvanceLevel(m),winner:matchWinner(m)};
}
export function secondsRemaining(s:Scene,now:number):number {
  return s.deadline===null?0:Math.max(0,Math.ceil((s.deadline-now)/1000));
}
