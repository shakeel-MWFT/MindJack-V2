import { describe,expect,it } from "vitest";
import { MVP_RULES,type Result,type Score } from "@mindjack/game-engine";
import { localScene,initialLocal,type Scene } from "../apps/client/src/game/localMatch";
import { cupVisual,dealerCues,revealPlan,turnVisual,revealOutcomeVisible,displayedScore,turnAnimation } from "../apps/client/src/game/presentation";
function result(hidden:number,guessed:number|null,count:number,hider:0|1=1):Result{
 return {level:1,round:1,matchRound:1,cupCount:count,hider,hidden,guessed,found:hidden===guessed,hideTimedOut:false,guessTimedOut:false};
}
function reveal(r:Result):Scene{
 const lives:Score=r.found?(r.hider===0?[4,5]:[5,4]):[5,5];
 const points:Score=r.found?(r.hider===0?[0,1]:[1,0]):(r.hider===0?[1,0]:[0,1]);
 return {...localScene(initialLocal()),phase:"reveal",cupCount:r.cupCount,deadline:5000,history:[r],lives,points};
}
describe("neutral dealer for every configured cup count",()=>{
 it("covers all guessed/hidden pairs for either seat at every level",()=>{
  for(const {cups:n} of MVP_RULES.levels)for(const player of [0,1] as const)for(let hidden=0;hidden<n;hidden++)for(let guessed=0;guessed<n;guessed++){
   const r=result(hidden,guessed,n,player),plan=revealPlan(r),s=reveal(r);
   expect(plan).toHaveLength(hidden===guessed?1:2);
   expect(plan[0].cup).toBe(guessed);expect(plan[0].order).toBe(1);
   expect(plan.filter(x=>x.ball).map(x=>x.cup)).toEqual([hidden]);
   if(hidden!==guessed){expect(plan[1].cup).toBe(hidden);expect(plan[1].order).toBe(2);expect(plan[0].side).toBe(guessed<hidden?"left":"right");expect(plan[1].side).not.toBe(plan[0].side);}
   expect(dealerCues(s)).toHaveLength(plan.length);
   for(let cup=0;cup<n;cup++){const v=cupVisual(s,cup);expect(v.revealOrder).toBe(plan.find(x=>x.cup===cup)?.order??null);expect(v.ball).toBe(cup===hidden);}
  }
 });
 it("reveals only hidden cup when no guess was made",()=>{
  for(const {cups:n} of MVP_RULES.levels)for(let h=0;h<n;h++){const plan=revealPlan(result(h,null,n));expect(plan).toHaveLength(1);expect(plan[0]).toMatchObject({cup:h,order:1,ball:true});}
 });
 it("keeps all uncommitted opponent animations secret-independent",()=>{
  for(const {cups:n} of MVP_RULES.levels)for(const phase of ["rival-hide","guess","rival-guess"] as const){
   const base:Scene={...localScene(initialLocal()),phase,cupCount:n,secret:null,selected:phase==="guess"?0:null};
   for(let secret=0;secret<n;secret++){
    const s={...base,secret};expect(dealerCues(s)).toEqual(dealerCues(base));
    expect(Array.from({length:n},(_,i)=>cupVisual(s,i))).toEqual(Array.from({length:n},(_,i)=>cupVisual(base,i)));
   }
  }
 });
 it("starts conceal only on a committed opponent hide in the same round",()=>{
  const rival={phase:"rival-hide",matchRound:1,live:true} as const;
  const guess={phase:"guess",matchRound:1,live:true} as const;
  expect(turnAnimation(rival,guess)).toEqual({gesture:true,conceal:true});
  expect(turnAnimation(null,guess)).toEqual({gesture:false,conceal:false});
  expect(turnAnimation(guess,guess)).toEqual({gesture:false,conceal:false});
  expect(turnAnimation({...rival,live:false},guess)).toEqual({gesture:false,conceal:false});
  expect(turnAnimation(rival,{...guess,live:false})).toEqual({gesture:false,conceal:false});
  expect(turnAnimation(rival,{...guess,matchRound:2}).conceal).toBe(false);
  expect(turnAnimation({...rival,phase:"reveal"},{...guess,phase:"hide",matchRound:2})).toEqual({gesture:true,conceal:false});
  for(const {cups:n} of MVP_RULES.levels)for(let secret=0;secret<n;secret++){
   const s={...localScene(initialLocal()),phase:"rival-hide" as const,cupCount:n,secret};
   expect(dealerCues(s,true)).toEqual([]);
   const g={...s,phase:"guess" as const};
   expect(dealerCues(g)).toEqual([]);
   expect(dealerCues(g,true)).toEqual([{side:"right",mode:"conceal",cup:null}]);
  }
 });
 it("seals own fallback timeout cup",()=>{
  const s:Scene={...localScene(initialLocal()),phase:"hide-seal",secret:4,selected:null};
  expect(dealerCues(s)).toEqual([{side:"right",mode:"seal",cup:4}]);expect(cupVisual(s,4).sealBall).toBe(true);
 });
 it("projects roles and masks score until relevant reveal",()=>{
  expect(turnVisual("hide")).toEqual({actor:0,role:"hide"});expect(turnVisual("guess")).toEqual({actor:0,role:"guess"});
  expect(turnVisual("rival-hide")).toEqual({actor:1,role:"hide"});expect(turnVisual("rival-guess")).toEqual({actor:1,role:"guess"});
  expect(turnVisual("reveal")).toBeUndefined();
  for(const guessed of [1,3,null]){
   const s=reveal(result(3,guessed,5)),start=s.deadline!-MVP_RULES.revealMs,threshold=guessed===1?1110:460;
   expect(revealOutcomeVisible(s,start+threshold-1)).toBe(false);expect(revealOutcomeVisible(s,start+threshold)).toBe(true);
   expect(revealOutcomeVisible(s,start,true)).toBe(true);expect(displayedScore(s,false)).toEqual({lives:[5,5],points:[0,0]});
   expect(displayedScore(s,true)).toEqual({lives:s.lives,points:s.points});
  }
 });
});
