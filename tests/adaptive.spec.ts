import { describe, expect, it } from "vitest";
import type { Result, Seat } from "@mindjack/game-engine";
import { analyzeRival, chooseRivalCup, RIVAL_POLICY, type RivalContext } from "../apps/client/src/game/ai/adaptiveRival";

const cupsOf=(level:number)=>[5,3,2][level-1];
function result(matchRound:number,hider:Seat,hidden:number,guessed:number|null,opts:Partial<Result>={}):Result{
 const level=matchRound<=14?1:matchRound<=24?2:3;
 const round=matchRound-[0,14,24][level-1];
 return Object.freeze({level,round,matchRound,hider,hidden,guessed,found:guessed===hidden,cupCount:cupsOf(level),hideTimedOut:false,guessTimedOut:false,...opts});
}
function context(history:readonly Result[],overrides:Partial<RivalContext>={}):RivalContext{
 return {history,seat:1,role:"guess",levelIndex:0,matchRound:13,...overrides};
}
const repeated=Object.freeze([result(1,0,3,1),result(3,0,3,2),result(5,0,3,0),result(7,0,3,1)]);
describe("adaptive rival",()=>{
 it("starts uniformly and does not exploit a single observation",()=>{
  for(const history of [[],[result(1,0,1,4)]]){
   const c=context(history);
   expect(analyzeRival(c).exploit).toBe(0);
   for(let cup=0;cup<5;cup++)expect(chooseRivalCup(c,cup,0.999)).toBe(cup);
  }
  expect(analyzeRival(context([])).likelihood).toEqual(Array(5).fill(.2));
 });
 it("predicts a repeated opponent hide, with a real exploration branch",()=>{
  const c=context(repeated,{matchRound:9}),model=analyzeRival(c);
  expect(model.observations).toBe(4);
  expect(model.likelihood[3]).toBe(Math.max(...model.likelihood));
  expect(model.exploit).toBeGreaterThan(.25);
  expect(chooseRivalCup(c,0,.99)).toBe(3);
  expect(chooseRivalCup(c,0,.01)).toBe(0);
  expect(model.exploit).toBeLessThanOrEqual(RIVAL_POLICY.maxExploit);
 });
 it("learns an alternating sequence, not merely the latest cup",()=>{
  const history=[result(1,0,0,2),result(3,0,4,2),result(5,0,0,2),result(7,0,4,2)];
  const c=context(history,{matchRound:9});
  expect(chooseRivalCup(c,4,.99)).toBe(0);
 });
 it("adapts to a recently changed pattern instead of treating observations equally",()=>{
  const c=context([result(1,0,0,2),result(3,0,0,2),result(5,0,4,2),result(7,0,4,2)],{matchRound:9});
  expect(analyzeRival(c).likelihood[4]).toBeGreaterThan(analyzeRival(c).likelihood[0]);
  expect(chooseRivalCup(c,0,.99)).toBe(4);
 });
 it("avoids predictable opponent guesses when hiding, rather than their hiding positions",()=>{
  const c=context([result(1,1,0,3),result(2,0,4,0),result(3,1,2,3),result(4,0,4,0),result(5,1,1,3)],{role:"hide",matchRound:7});
  const a=analyzeRival(c);
  expect(a.observations).toBe(3);
  expect(a.likelihood[3]).toBe(Math.max(...a.likelihood));
  expect(chooseRivalCup(c,3,.99)).not.toBe(3);
  expect(chooseRivalCup(c,3,.01)).toBe(3);
 });
 it("ramps pressure up against strong players and down against struggling players, within limits",()=>{
  const good:Result[]=[],bad:Result[]=[];
  for(let i=1;i<=12;i++){
   const humanHides=i%2===1;
   good.push(result(i,humanHides?0:1,2,humanHides?0:2));
   bad.push(result(i,humanHides?0:1,2,humanHides?2:0));
  }
  const stronger=analyzeRival(context(good)),weaker=analyzeRival(context(bad));
  expect(stronger.intensity).toBeGreaterThan(RIVAL_POLICY.baseIntensity);
  expect(weaker.intensity).toBeLessThan(RIVAL_POLICY.baseIntensity);
  expect(stronger.exploit).toBeGreaterThan(weaker.exploit);
  expect(stronger.intensity).toBeLessThanOrEqual(RIVAL_POLICY.maxIntensity);
  expect(weaker.intensity).toBeGreaterThanOrEqual(RIVAL_POLICY.minIntensity);
 });
 it("isolates cup patterns by level but carries performance forward",()=>{
  const level2=context(repeated,{levelIndex:1,matchRound:15});
  expect(analyzeRival(level2).observations).toBe(0);
  expect(analyzeRival(level2).likelihood).toEqual(Array(3).fill(1/3));
  expect(analyzeRival(level2).intensity).toBeGreaterThan(RIVAL_POLICY.baseIntensity);
  const level3=context([...repeated,result(25,0,1,0),result(27,0,1,0)],{levelIndex:2,matchRound:29});
  expect(analyzeRival(level3).cups).toBe(2);
  expect(chooseRivalCup(level3,0,.99)).toBe(1);
 });
 it("ignores unintentional timeouts, null guesses, other-role and current/future records",()=>{
  const history=[result(1,0,2,0,{hideTimedOut:true}),result(3,1,1,null,{guessTimedOut:true}),
    result(5,0,1,0),result(7,0,4,0),result(9,0,4,0)];
  const c=context(history,{matchRound:7});
  expect(analyzeRival(c)).toEqual(analyzeRival(context([history[2]],{matchRound:7})));
  const hide=context(history,{role:"hide",matchRound:7});
  expect(analyzeRival(hide).observations).toBe(0);
 });
 it("is seat-neutral, deterministic, does not mutate history and rejects invalid random inputs",()=>{
  const original=context(repeated,{matchRound:9});
  const reflected=context(repeated.map(r=>({...r,hider:1 as Seat})),{seat:0,matchRound:9});
  expect(analyzeRival(original)).toEqual(analyzeRival(reflected));
  expect(chooseRivalCup(original,0,.99)).toBe(chooseRivalCup(reflected,0,.99));
  expect(repeated[0].hidden).toBe(3);
  for(const [cup,roll] of [[5,.5],[-1,.5],[0,1],[0,NaN],[0,-.1]])expect(()=>chooseRivalCup(original,cup,roll)).toThrow(RangeError);
 });
 it("outperforms uniform choices against repeated intentional behavior without becoming deterministic",()=>{
  const guess=context(repeated,{matchRound:9});
  const hide=context([result(1,1,1,3),result(3,1,0,3),result(5,1,2,3),result(7,1,4,3)],{role:"hide",matchRound:9});
  let found=0,caught=0,uniform=0;const picks=new Set<number>();
  // Exhaustive evenly-spaced random pairs eliminate flaky statistical tests.
  for(let i=0;i<5;i++)for(let j=0;j<100;j++){
   const roll=(j+.5)/100;
   const predicted=chooseRivalCup(guess,i,roll);
   if(predicted===3)found++;
   if(chooseRivalCup(hide,i,roll)===3)caught++;
   if(i===3)uniform++;
   picks.add(predicted);
  }
  expect(found).toBeGreaterThan(uniform*1.8);
  expect(caught).toBeLessThan(uniform);
  expect(picks.size).toBe(5);
 });
});
