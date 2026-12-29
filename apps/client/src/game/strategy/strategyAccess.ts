import type {Scene} from "../localMatch.ts";

export const STRATEGY_LOCK_MS=5000;
type StrategyScene=Pick<Scene,"phase"|"deadline"|"matchRound">;
export type StrategyMode="ai"|"pass"|"online";

/** UI policy only: use the existing authoritative/adjusted deadline, never
 * start another timer or pause the game. The final five seconds are closed. */
export function strategyWindow(s:StrategyScene,now:number,mode:StrategyMode,connected:boolean):boolean{
 if(s.phase==="complete")return true;
 if(!connected||s.deadline===null||!Number.isFinite(now)||!Number.isFinite(s.deadline))return false;
 const active=s.phase==="hide"||s.phase==="guess"||
  (mode==="online"&&(s.phase==="rival-hide"||s.phase==="rival-guess"));
 return active&&s.deadline-now>STRATEGY_LOCK_MS;
}
export function strategyTurnKey(s:StrategyScene):string{
 return `${s.matchRound}:${s.phase}:${s.deadline??"none"}`;
}
