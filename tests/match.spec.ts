import { describe, expect, it } from "vitest";
import { actingSeat, compareScore, createMatch, cupCount, hiderFor, matchWinner, MVP_RULES, projectForSeat,
 reduceMatch, roundsInLevel, TOTAL_ROUNDS, willAdvanceLevel, willEndMatch, type MatchAction, type MatchState, type Seat, type Role } from "@mindjack/game-engine";

type Command=MatchAction extends infer A ? A extends MatchAction ? Omit<A,"phaseId"|"now"> : never : never;
function send(s:MatchState,a:Command,now=s.phaseStartedAt):MatchState {
 return reduceMatch(s,{...a,phaseId:s.phaseId,now} as MatchAction);
}
function open(seat:Seat=0,role:Role="hide"){
 const s=send(createMatch(),{type:"start",tossWinner:seat},100);
 return send(s,{type:"choose-role",seat,role},101);
}
function selectConfirm(s:MatchState,cup:number){
 const seat=actingSeat(s)!;
 const selected=send(s,{type:"select",seat,cup},s.phaseStartedAt+1);
 return send(selected,{type:"confirm",seat},s.phaseStartedAt+2);
}
function play(s:MatchState,hidden:number,guess:number|null){
 s=selectConfirm(s,hidden);
 return guess===null?send(s,{type:"timeout"},s.deadline!):selectConfirm(s,guess);
}
function advance(s:MatchState){return send(s,{type:"advance"},s.deadline!);}
describe("Mindjack MVP engine",()=>{
 it("locks configuration and opening role for all four choices",()=>{
  expect(MVP_RULES.levels.map(l=>l.cups)).toEqual([5,3,2]);
  expect(MVP_RULES.levels.map((_,i)=>roundsInLevel(i))).toEqual([14,10,6]);
  expect(TOTAL_ROUNDS).toBe(30);
  for(const seat of [0,1] as const)for(const role of ["hide","guess"] as const){
   const s=open(seat,role),hider=role==="hide"?seat:1-seat;
   expect(s.phase).toBe("hide");expect(actingSeat(s)).toBe(hider);
   expect(s.deadline! - s.phaseStartedAt).toBe(15000);
   expect(s.lives).toEqual([5,5]);
  }
 });
 it("rejects wrong seat, invalid cup, early timeout, stale or invalid timestamps",()=>{
  const s=open();
  for(const a of [
   {type:"select",seat:1,cup:2},{type:"select",seat:0,cup:5},{type:"select",seat:0,cup:-1},
   {type:"select",seat:0,cup:1.2},{type:"confirm",seat:0},{type:"timeout",randomCup:0},{type:"advance"}
  ] as Command[])expect(send(s,a)).toBe(s);
  expect(send(s,{type:"select",seat:0,cup:0},s.deadline!)).toBe(s);
  expect(send(s,{type:"select",seat:0,cup:0},NaN)).toBe(s);
  expect(send(s,{type:"select",seat:0,cup:0},s.phaseStartedAt-1)).toBe(s);
  expect(reduceMatch(s,{type:"select",seat:0,cup:0,phaseId:s.phaseId-1,now:s.phaseStartedAt})).toBe(s);
  const choose=send(createMatch(),{type:"start",tossWinner:1});
  expect(send(choose,{type:"choose-role",seat:0,role:"hide"})).toBe(choose);
  expect(send(choose,{type:"choose-role",seat:1,role:"bad" as Role})).toBe(choose);
 });
 it("allows replacement until confirmation and gives each seat a full clock",()=>{
  let s=open(1);
  s=send(s,{type:"select",seat:1,cup:0},103);
  s=send(s,{type:"select",seat:1,cup:4},104);
  s=send(s,{type:"confirm",seat:1},105);
  expect(s.secret).toBe(4);expect(s.selected).toBeNull();expect(actingSeat(s)).toBe(0);
  expect(s.deadline).toBe(15105);
  const before=s;
  expect(send(s,{type:"select",seat:1,cup:2},106)).toBe(before);
  s=selectConfirm(s,4);
  expect(s.lives).toEqual([5,4]);expect(s.points).toEqual([1,0]);
  expect(s.history[0]).toMatchObject({hider:1,hidden:4,guessed:4,found:true,level:1,round:1,matchRound:1,cupCount:5});
  expect(s.deadline!-s.phaseStartedAt).toBe(3000);
  expect(send(s,{type:"advance"},s.deadline!-1)).toBe(s);
  expect(matchWinner(s)).toBeNull();
 });
 it("handles all four timeout paths and does not infer an unselected guess",()=>{
  let s=open(),end=s.deadline!;
  expect(send(s,{type:"timeout",randomCup:5},end)).toBe(s);
  expect(send(s,{type:"timeout"},end)).toBe(s);
  s=send(s,{type:"timeout",randomCup:4},end);
  expect(s.secret).toBe(4);expect(s.hideTimedOut).toBe(true);
  s=send(s,{type:"timeout"},s.deadline!);
  expect(s.history[0]).toMatchObject({hidden:4,guessed:null,found:false,hideTimedOut:true,guessTimedOut:true});
  expect(s.lives).toEqual([5,5]);expect(s.points).toEqual([1,0]);
  s=advance(s);
  s=send(s,{type:"select",seat:1,cup:2},s.phaseStartedAt+1);
  s=send(s,{type:"timeout",randomCup:0},s.deadline!);
  expect(s.secret).toBe(2);
  s=send(s,{type:"select",seat:0,cup:2},s.phaseStartedAt+1);
  s=send(s,{type:"timeout"},s.deadline!);
  expect(s.history[1]).toMatchObject({hidden:2,guessed:2,found:true,hideTimedOut:true,guessTimedOut:true});
  expect(s.lives).toEqual([5,4]);expect(s.points).toEqual([2,0]);
 });
 it("runs all 30 rounds across 14/10/6, rotates seats, and carries history/lives/points",()=>{
  let s=open(1,"guess");
  const counts=[0,0,0],hides=[[0,0],[0,0],[0,0]];
  for(let i=1;i<=TOTAL_ROUNDS;i++){
   const index=s.levelIndex,n=cupCount(s),hider=hiderFor(s)!;
   expect(s.matchRound).toBe(i);expect(hider).toBe(i%2?0:1);
   counts[index]++;hides[index][hider]++;
   s=play(s,n-1,0); // always a miss; nobody eliminated.
   expect(s.history.at(-1)).toMatchObject({level:index+1,matchRound:i,cupCount:n});
   expect(s.history.length).toBe(i);expect(s.lives).toEqual([5,5]);expect(s.points[0]+s.points[1]).toBe(i);
   expect(willEndMatch(s)).toBe(i===30);
   expect(willAdvanceLevel(s)).toBe(i===14||i===24);
   const prior=s;s=advance(s);
   if(i===14||i===24){expect(s.levelIndex).toBe(prior.levelIndex+1);expect(s.round).toBe(1);}
  }
  expect(counts).toEqual([14,10,6]);expect(hides).toEqual([[7,7],[5,5],[3,3]]);
  expect(s.phase).toBe("complete");expect(s.points).toEqual([15,15]);expect(matchWinner(s)).toBeNull();
  expect(send(s,{type:"advance"},s.phaseStartedAt+5000)).toBe(s);
 });
 it("preserves life losses across level boundaries and validates smaller cup ranges",()=>{
  let s=open();
  for(let i=1;i<=14;i++){const hidden=4;s=play(s,hidden,i===1?hidden:0);s=advance(s);}
  expect(s.levelIndex).toBe(1);expect(s.lives).toEqual([4,5]);expect(s.points.reduce((a,b)=>a+b)).toBe(14);
  expect(send(s,{type:"select",seat:0,cup:3})).toBe(s);
  for(let i=15;i<=24;i++){s=play(s,2,0);s=advance(s);}
  expect(s.levelIndex).toBe(2);expect(s.lives).toEqual([4,5]);
  expect(send(s,{type:"select",seat:0,cup:2})).toBe(s);
  expect(send(s,{type:"select",seat:0,cup:1}).selected).toBe(1);
 });
 it("ends on the fifth lost life after the final reveal, irrespective of points",()=>{
  let s=open();
  for(let round=1;round<=9;round++){
   s=play(s,1,round%2?1:0);
   if(round<9){expect(willEndMatch(s)).toBe(false);s=advance(s);}
  }
  expect(s.phase).toBe("reveal");expect(s.lives).toEqual([0,5]);expect(willEndMatch(s)).toBe(true);
  expect(matchWinner(s)).toBeNull();
  const finished=advance(s);expect(finished.phase).toBe("complete");expect(matchWinner(finished)).toBe(1);expect(finished.matchRound).toBe(9);
 });
 it("uses lives then points then draw at the final result",()=>{
  expect(compareScore({lives:[1,2],points:[20,0]})).toBe(1);
  expect(compareScore({lives:[2,2],points:[16,14]})).toBe(0);
  expect(compareScore({lives:[2,2],points:[15,15]})).toBeNull();
  let s=open();
  for(let i=1;i<=30;i++){s=play(s,1,i===1?1:0);s=advance(s);}
  expect(s.phase).toBe("complete");expect(matchWinner(s)).toBe(1);
 });
 it("keeps current choices private in seat views, but reveals completed results",()=>{
  let s=open(1);s=send(s,{type:"select",seat:1,cup:3});
  expect(projectForSeat(s,0).selected).toBeNull();expect(projectForSeat(s,1).selected).toBe(3);
  s=send(s,{type:"confirm",seat:1});
  expect(projectForSeat(s,0).secret).toBeNull();expect(projectForSeat(s,1).secret).toBe(3);
  s=send(s,{type:"select",seat:0,cup:2});
  expect(projectForSeat(s,1).selected).toBeNull();
  s=send(s,{type:"confirm",seat:0});
  expect(projectForSeat(s,0).history[0].hidden).toBe(3);
  expect(projectForSeat(s,1).history[0].hidden).toBe(3);
 });
 it("prevents duplicate timeout, confirm, advance and score settlement",()=>{
  const s=open(),a:MatchAction={type:"timeout",phaseId:s.phaseId,now:s.deadline!,randomCup:0};
  const next=reduceMatch(s,a);expect(reduceMatch(next,a)).toBe(next);
  const g=send(next,{type:"select",seat:1,cup:0});
  const c:MatchAction={type:"confirm",seat:1,phaseId:g.phaseId,now:g.phaseStartedAt};
  const reveal=reduceMatch(g,c);expect(reduceMatch(reveal,c)).toBe(reveal);
  const adv:MatchAction={type:"advance",phaseId:reveal.phaseId,now:reveal.deadline!};
  const round2=reduceMatch(reveal,adv);expect(reduceMatch(round2,adv)).toBe(round2);
  expect(round2.points).toEqual([0,1]);expect(round2.history).toHaveLength(1);
 });
});
