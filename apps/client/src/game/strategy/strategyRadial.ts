import {MVP_RULES} from "@mindjack/game-engine";
import type {Scene} from "../localMatch.ts";
import {STRATEGY_LOCK_MS,strategyWindow,type StrategyMode} from "./strategyAccess.ts";

type RadialScene=Pick<Scene,"phase"|"deadline"|"matchRound">;
type RGB=readonly [number,number,number];
const green:RGB=[102,203,132],amber:RGB=[221,175,82],red:RGB=[228,100,91];
const mix=(a:RGB,b:RGB,t:number)=>`rgb(${a.map((v,i)=>Math.round(v+(b[i]-v)*t)).join(", ")})`;
const clamp=(n:number)=>Math.max(0,Math.min(1,n));

/** Same deadline as the lock gate. No animation clock or game-state changes. */
export function strategyRadial(s:RadialScene,now:number,mode:StrategyMode,connected:boolean){
 const timed=s.phase==="hide"||s.phase==="guess"||
  (mode==="online"&&(s.phase==="rival-hide"||s.phase==="rival-guess"));
 if(!timed||!connected||s.deadline===null||!Number.isFinite(s.deadline)||!Number.isFinite(now)){
  return {state:"idle" as const,progress:0,color:"rgb(128, 102, 71)"};
 }
 const remaining=Math.max(0,Math.min(MVP_RULES.turnMs,s.deadline-now));
 if(strategyWindow(s,now,mode,connected)){
  const progress=clamp((remaining-STRATEGY_LOCK_MS)/(MVP_RULES.turnMs-STRATEGY_LOCK_MS));
  const spent=1-progress;
  return {state:"available" as const,progress,color:spent<=.5?mix(green,amber,spent*2):mix(amber,red,(spent-.5)*2)};
 }
 const progress=clamp(1-remaining/STRATEGY_LOCK_MS);
 return {state:"locked" as const,progress,color:progress<=.5?mix(red,amber,progress*2):mix(amber,green,(progress-.5)*2)};
}
