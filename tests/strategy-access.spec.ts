import {describe,it,expect} from "vitest";
import {strategyWindow,strategyTurnKey} from "../apps/client/src/game/strategy/strategyAccess.ts";
import {turnAnimation} from "../apps/client/src/game/presentation.ts";
describe("strategy time window",()=>{
 it("allows the first ten seconds of every live human turn, locks exactly at 5 seconds left",()=>{
  for(const mode of ["ai","pass","online"] as const)for(const phase of ["hide","guess"] as const){
   const s={phase,deadline:15000,matchRound:1};
   expect(strategyWindow(s,0,mode,true)).toBe(true);
   expect(strategyWindow(s,9999,mode,true)).toBe(true);
   expect(strategyWindow(s,10000,mode,true)).toBe(false);
   expect(strategyWindow(s,15000,mode,true)).toBe(false);
   expect(strategyWindow(s,1000,mode,false)).toBe(false);
  }
 });
 it("allows online rival turns with the same public clock, not AI pacing overlays",()=>{
  for(const phase of ["rival-hide","rival-guess"] as const){
   const s={phase,deadline:15000,matchRound:1};
   expect(strategyWindow(s,0,"online",true)).toBe(true);
   expect(strategyWindow(s,10000,"online",true)).toBe(false);
   expect(strategyWindow(s,0,"ai",true)).toBe(false);
  }
 });
 it("locks non-turn phases and permits final public review",()=>{
  for(const phase of ["ready","toss","choose-role","rival-role","handoff","hide-seal","reveal"] as const)
   expect(strategyWindow({phase,deadline:15000,matchRound:1},0,"pass",true)).toBe(false);
  expect(strategyWindow({phase:"complete",deadline:null,matchRound:1},0,"online",false)).toBe(true);
  expect(strategyTurnKey({phase:"hide",deadline:15000,matchRound:1})).not.toBe(strategyTurnKey({phase:"guess",deadline:15000,matchRound:1}));
 });
 it("plays neutral Pass & Play animations only after handover acknowledgement",()=>{
  const prior={phase:"handoff",matchRound:1,live:true} as const;
  expect(turnAnimation(prior,{phase:"hide",matchRound:1,live:true})).toEqual({gesture:true,conceal:false});
  expect(turnAnimation(prior,{phase:"guess",matchRound:1,live:true})).toEqual({gesture:true,conceal:true});
  expect(turnAnimation({phase:"hide",matchRound:1,live:true},prior)).toEqual({gesture:false,conceal:false});
  expect(turnAnimation(null,{phase:"guess",matchRound:1,live:true})).toEqual({gesture:false,conceal:false});
 });
});
