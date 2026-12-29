import { MVP_RULES, TOTAL_ROUNDS, levelConfig, roundsInLevel } from "./rules.ts";

export type Seat = 0 | 1;
export type Role = "hide" | "guess";
export type Phase = "ready" | "choose-role" | "hide" | "guess" | "reveal" | "complete";
export type Score = readonly [number,number];
export type Result = Readonly<{
  level:number; round:number; matchRound:number; cupCount:number;
  hider:Seat; hidden:number; guessed:number|null; found:boolean;
  hideTimedOut:boolean; guessTimedOut:boolean;
}>;
/** Authoritative state, never send this directly to an opposing client. */
export type MatchState = Readonly<{
  phase:Phase; phaseId:number; phaseStartedAt:number;
  levelIndex:number; round:number; matchRound:number;
  tossWinner:Seat|null; firstHider:Seat|null;
  deadline:number|null; selected:number|null; secret:number|null; hideTimedOut:boolean;
  lives:Score; points:Score; history:readonly Result[];
}>;
type Timed = {now:number; phaseId:number};
export type MatchAction =
  | (Timed & {type:"start"; tossWinner:Seat})
  | (Timed & {type:"choose-role"; seat:Seat; role:Role})
  | (Timed & {type:"select"; seat:Seat; cup:number})
  | (Timed & {type:"confirm"; seat:Seat})
  | (Timed & {type:"timeout"; randomCup?:number})
  | (Timed & {type:"advance"});
export const otherSeat = (seat:Seat):Seat => seat===0?1:0;
const validSeat = (seat:unknown):seat is Seat => seat===0||seat===1;
export const cupCount = (s:MatchState) => levelConfig(s.levelIndex).cups;
export const validCup = (s:MatchState,cup:unknown):cup is number => typeof cup==="number"&&Number.isInteger(cup)&&cup>=0&&cup<cupCount(s);
export function createMatch():MatchState {
  return {phase:"ready",phaseId:0,phaseStartedAt:0,levelIndex:0,round:1,matchRound:1,
    tossWinner:null,firstHider:null,deadline:null,selected:null,secret:null,hideTimedOut:false,
    lives:[MVP_RULES.startingLives,MVP_RULES.startingLives],points:[0,0],history:[]};
}
export function hiderFor(s:MatchState):Seat|null {
  if(s.firstHider===null)return null;
  return s.matchRound%2===1?s.firstHider:otherSeat(s.firstHider);
}
export function actingSeat(s:MatchState):Seat|null{
  if(s.phase==="choose-role")return s.tossWinner;
  const hider=hiderFor(s);
  return hider===null?null:s.phase==="hide"?hider:s.phase==="guess"?otherSeat(hider):null;
}
function transition(s:MatchState,phase:Phase,now:number,deadline:number|null):MatchState{
  return {...s,phase,phaseId:s.phaseId+1,phaseStartedAt:now,deadline};
}
function beginRound(s:MatchState,now:number):MatchState{
  return transition({...s,selected:null,secret:null,hideTimedOut:false},"hide",now,now+MVP_RULES.turnMs);
}
export function willEndMatch(s:MatchState):boolean{
  return s.phase==="complete" || (s.phase==="reveal" && (s.lives.some(n=>n<=0)||s.matchRound===TOTAL_ROUNDS));
}
export function willAdvanceLevel(s:MatchState):boolean{
  return s.phase==="reveal"&&!willEndMatch(s)&&s.round===roundsInLevel(s.levelIndex);
}
export function compareScore(s:Pick<MatchState,"lives"|"points">):Seat|null{
  if(s.lives[0]!==s.lives[1])return s.lives[0]>s.lives[1]?0:1;
  if(s.points[0]!==s.points[1])return s.points[0]>s.points[1]?0:1;
  return null;
}
/** Winner is meaningful only once the final 3-second reveal has finished. */
export function matchWinner(s:MatchState):Seat|null{return s.phase==="complete"?compareScore(s):null;}
function commitHide(s:MatchState,cup:number,now:number,timedOut:boolean):MatchState {
  return transition({...s,secret:cup,selected:null,hideTimedOut:timedOut},"guess",now,now+MVP_RULES.turnMs);
}
function resolveGuess(s:MatchState,guess:number|null,now:number,timedOut:boolean):MatchState{
  const hider=hiderFor(s);
  if(hider===null||s.secret===null)return s;
  const found=guess===s.secret, winner=found?otherSeat(hider):hider;
  const lives:[number,number]=[...s.lives],points:[number,number]=[...s.points];
  if(found)lives[hider]=Math.max(0,lives[hider]-1);
  points[winner]+=MVP_RULES.pointsPerRound;
  const result:Result={level:s.levelIndex+1,round:s.round,matchRound:s.matchRound,cupCount:cupCount(s),
    hider,hidden:s.secret,guessed:guess,found,hideTimedOut:s.hideTimedOut,guessTimedOut:timedOut};
  return transition({...s,selected:null,secret:null,lives,points,history:[...s.history,result]},"reveal",now,now+MVP_RULES.revealMs);
}
/**
 * Pure, deterministic, seat-neutral reducer. Caller supplies a trusted timestamp,
 * toss result and fallback random cup. No UI, AI, timers, network or random calls.
 * phaseId rejects duplicate/delayed commands from an earlier phase.
 */
export function reduceMatch(s:MatchState,a:MatchAction):MatchState{
  if(a.phaseId!==s.phaseId||!Number.isFinite(a.now)||a.now<s.phaseStartedAt)return s;
  if(a.type==="start"){
    if(s.phase!=="ready"||!validSeat(a.tossWinner))return s;
    return transition({...s,tossWinner:a.tossWinner},"choose-role",a.now,null);
  }
  if(a.type==="choose-role"){
    if(s.phase!=="choose-role"||!validSeat(a.seat)||a.seat!==s.tossWinner||(a.role!=="hide"&&a.role!=="guess"))return s;
    return beginRound({...s,firstHider:a.role==="hide"?a.seat:otherSeat(a.seat)},a.now);
  }
  if(a.type==="advance"){
    if(s.phase!=="reveal"||s.deadline===null||a.now<s.deadline)return s;
    if(willEndMatch(s))return transition(s,"complete",a.now,null);
    const nextLevel=willAdvanceLevel(s);
    return beginRound({...s,levelIndex:s.levelIndex+(nextLevel?1:0),round:nextLevel?1:s.round+1,matchRound:s.matchRound+1},a.now);
  }
  if((s.phase!=="hide"&&s.phase!=="guess")||s.deadline===null)return s;
  if(a.type==="timeout"){
    if(a.now<s.deadline)return s;
    if(s.phase==="hide"){
      const cup=s.selected??a.randomCup;
      return validCup(s,cup)?commitHide(s,cup,a.now,true):s;
    }
    return resolveGuess(s,s.selected,a.now,true);
  }
  if(!validSeat(a.seat)||a.seat!==actingSeat(s)||a.now>=s.deadline)return s;
  if(a.type==="select")return validCup(s,a.cup)?{...s,selected:a.cup}:s;
  if(a.type==="confirm"&&s.selected!==null)
    return s.phase==="hide"?commitHide(s,s.selected,a.now,false):resolveGuess(s,s.selected,a.now,false);
  return s;
}
export function secondsRemaining(s:MatchState,now:number):number{
  return s.deadline===null?0:Math.max(0,Math.ceil((s.deadline-now)/1000));
}
/** Explicit seat-scoped view for future transport adapters. Hider can see own
 * committed secret while guessing is underway, but the guesser cannot. */
export type PlayerView = Omit<MatchState,"secret"|"selected"> & { readonly secret:number|null; readonly selected:number|null };
export function projectForSeat(s:MatchState,seat:Seat):PlayerView{
  if(!validSeat(seat))throw new RangeError("Invalid seat");
  return {...s,secret:s.phase==="guess"&&hiderFor(s)===seat?s.secret:null,
    selected:actingSeat(s)===seat?s.selected:null};
}
