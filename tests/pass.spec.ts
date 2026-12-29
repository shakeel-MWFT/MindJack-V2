import { describe,expect,it } from "vitest";
import { MVP_RULES, actingSeat, type Role, type Seat } from "@mindjack/game-engine";
import { initialPass,passScene,reducePass,passDeadline,type PassMatch,type PassAction } from "../apps/client/src/game/passMatch";
import { TOSS_MS,secondsRemaining } from "../apps/client/src/game/localMatch";
import { cupVisual,dealerCues } from "../apps/client/src/game/presentation";

type Command=PassAction extends infer A?A extends PassAction?Omit<A,"now"|"version">:never:never;
function send(s:PassMatch,a:Command,now=s.lastRealTime+1):PassMatch{
 return reducePass(s,{...a,now,version:s.version} as PassAction);
}
function start(winner:Seat,role:Role){
 let s=send(initialPass(),{type:"start",tossWinner:winner},100);
 s=send(s,{type:"elapsed",randomCup:0},100+TOSS_MS);
 return send(s,{type:"choose-role",seat:winner,role});
}
function ready(s:PassMatch,delay=2500){
 return send(s,{type:"ready",seat:s.handoff!.seat},s.handoff!.since+delay);
}
function commit(s:PassMatch,cup:number){
 const seat=actingSeat(s.match)!;
 s=send(s,{type:"select",seat,cup});
 return send(s,{type:"confirm",seat});
}
function elapsed(s:PassMatch,randomCup=0,delay=0){
 return send(s,{type:"elapsed",randomCup},passDeadline(s)!+delay);
}
describe("Pass & Play adapter",()=>{
 it("retains toss presentation and covers all four winner/role combinations",()=>{
  for(const seat of [0,1] as const)for(const role of ["hide","guess"] as const){
   let s=send(initialPass(),{type:"start",tossWinner:seat},100);
   expect(passScene(s).phase).toBe("toss");
   expect(send(s,{type:"choose-role",seat,role},101)).toBe(s);
   expect(send(s,{type:"elapsed",randomCup:0},100+TOSS_MS-1)).toBe(s);
   s=elapsed(s);expect(passScene(s).phase).toBe("choose-role");
   expect(send(s,{type:"choose-role",seat:seat===0?1:0,role})).toBe(s);
   s=send(s,{type:"choose-role",seat,role});
   const hider=role==="hide"?seat:seat===0?1:0;
   expect(passScene(s)).toMatchObject({phase:"handoff",handoff:{seat:hider,role:"hide"},turnSeat:hider,deadline:null,selected:null,secret:null});
   expect(s.match.lives).toEqual([5,5]);
  }
 });
 it("rejects gameplay actions and invalid acknowledgments while the device is covered",()=>{
  const s=start(0,"hide");
  for(const a of [{type:"select",seat:0,cup:3},{type:"confirm",seat:0},{type:"elapsed",randomCup:4},{type:"ready",seat:1},{type:"choose-role",seat:0,role:"guess"}] as Command[])
   expect(send(s,a,s.lastRealTime+60000)).toBe(s);
  expect(send(s,{type:"ready",seat:0},s.lastRealTime-1)).toBe(s);
  expect(send(s,{type:"ready",seat:0},NaN)).toBe(s);
  const a=ready(s,60000);
  expect(passScene(a).phase).toBe("hide");
  expect(passDeadline(a)!-a.lastRealTime).toBe(MVP_RULES.turnMs);
  expect(a.match).toBe(s.match); // only local clock offset and gate changed
  expect(send(a,{type:"ready",seat:0})).toBe(a);
  expect(send(a,{type:"select",seat:1,cup:1})).toBe(a);
  expect(reducePass(a,{type:"elapsed",randomCup:0,now:passDeadline(a)!,version:s.version})).toBe(a);
 });
 it("never exposes a committed private cup in either handover or the guessing view",()=>{
  const active=ready(start(1,"hide"),2500);
  for(let cup=0;cup<5;cup++){
   const chosen=send(active,{type:"select",seat:1,cup});
   expect(cupVisual(passScene(chosen),cup).ball).toBe(true);
   const hidden=send(chosen,{type:"confirm",seat:1});
   expect(hidden.match.secret).toBe(cup);
   const gate=passScene(hidden);
   expect(gate).toMatchObject({phase:"handoff",selected:null,secret:null,deadline:null,history:[]});
   expect(dealerCues(gate)).toEqual([]);
   const guess=ready(hidden,48000), view=passScene(guess);
   expect(view).toMatchObject({phase:"guess",turnSeat:0,selected:null,secret:null,history:[]});
   expect(passDeadline(guess)!-guess.lastRealTime).toBe(MVP_RULES.turnMs);
   expect(dealerCues(view)).toEqual([]);
   expect(Array.from({length:5},(_,i)=>cupVisual(view,i)).every(v=>!v.ball&&!v.raised&&!v.selected&&!v.guessed)).toBe(true);
  }
 });
 it("uses the full shared timer, permits changing choices, and rejects late input",()=>{
  let s=ready(start(0,"hide"),5000),d=passDeadline(s)!;
  s=send(s,{type:"select",seat:0,cup:0},d-3000);
  s=send(s,{type:"select",seat:0,cup:4},d-1000);
  expect(passDeadline(s)).toBe(d);
  expect(secondsRemaining(passScene(s),d-1000)).toBe(1);
  expect(send(s,{type:"select",seat:0,cup:2},d-2000)).toBe(s);
  expect(send(s,{type:"confirm",seat:0},d)).toBe(s);
  s=elapsed(s,1);expect(s.match.secret).toBe(4);expect(s.match.hideTimedOut).toBe(true);
  s=ready(s,10000);
  expect(passDeadline(s)!-s.lastRealTime).toBe(15000);
  s=send(s,{type:"select",seat:1,cup:4},passDeadline(s)!-1);
  s=elapsed(s);
  expect(s.match.history[0]).toMatchObject({hidden:4,guessed:4,found:true,hideTimedOut:true,guessTimedOut:true});
  expect(s.match.lives).toEqual([4,5]);
 });
 it("uses random fallback on empty hide timeout and records a miss for empty guess timeout",()=>{
  let s=ready(start(1,"guess"));
  s=elapsed(s,3);
  expect(s.match.secret).toBe(3);
  s=ready(s);s=elapsed(s);
  expect(s.match.history[0]).toMatchObject({hider:0,hidden:3,guessed:null,found:false,hideTimedOut:true,guessTimedOut:true});
  expect(s.match.lives).toEqual([5,5]);expect(s.match.points).toEqual([1,0]);
 });
 it("reveals for three seconds, alternates roles automatically, and retains history only when completed",()=>{
  let s=ready(start(0,"hide"));
  s=commit(s,2);expect(passScene(s).history).toEqual([]);
  s=ready(s);s=commit(s,1);
  expect(passScene(s)).toMatchObject({phase:"reveal",round:1,history:[{hider:0,hidden:2,guessed:1,found:false}]});
  expect(passDeadline(s)!-s.lastRealTime).toBe(MVP_RULES.revealMs);
  expect(send(s,{type:"elapsed",randomCup:0},passDeadline(s)!-1)).toBe(s);
  s=elapsed(s);
  expect(passScene(s)).toMatchObject({phase:"handoff",round:2,handoff:{seat:1,role:"hide"}});
 });
 it("runs the complete 30-round match across 5–3–2 cups with unchanged scoring",()=>{
  let s=start(1,"hide"),counts=[0,0,0];
  for(let i=1;i<=30;i++){
   const hider=(i%2?1:0) as Seat;
   expect(s.handoff).toMatchObject({seat:hider,role:"hide"});
   s=ready(s,i*100);
   const view=passScene(s);
   counts[view.level-1]++;
   expect(view.cupCount).toBe([5,3,2][view.level-1]);
   expect(view.matchRound).toBe(i);expect(view.history.length).toBe(i-1);
   s=commit(s,view.cupCount-1);expect(s.handoff).toMatchObject({seat:hider===0?1:0,role:"guess"});
   s=ready(s,1000*i);s=commit(s,0);
   expect(s.match.history.length).toBe(i);expect(s.match.lives).toEqual([5,5]);
   s=elapsed(s);
  }
  expect(counts).toEqual([14,10,6]);expect(passScene(s)).toMatchObject({phase:"complete",winner:null,points:[15,15]});
  expect(passDeadline(s)).toBeNull();expect(s.handoff).toBeNull();
 });
 it("stops at five lost lives and resets all private/clock state",()=>{
  let s=start(0,"hide");
  for(let i=1;i<=9;i++){
   s=ready(s);s=commit(s,1);s=ready(s);s=commit(s,i%2?1:0);s=elapsed(s);
  }
  expect(passScene(s)).toMatchObject({phase:"complete",winner:1,lives:[0,5],round:9});
  let fresh=reducePass(s,{type:"reset"});
  expect(fresh.match.history).toEqual([]);expect(fresh.clockOffset).toBe(0);expect(fresh.handoff).toBeNull();
  expect(reducePass(fresh,{type:"elapsed",now:999999,randomCup:0,version:s.version})).toBe(fresh);
  expect(passScene(fresh).phase).toBe("ready");
 });
});
