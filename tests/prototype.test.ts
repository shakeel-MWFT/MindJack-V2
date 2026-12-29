import assert from "node:assert/strict";
import { MVP_RULES, actingSeat, type Role, type Seat } from "../packages/game-engine/src/index.ts";
import { initialLocal, localScene, reduceLocal, TOSS_MS, RIVAL_MS, HIDE_SEAL_MS,
 type LocalMatch } from "../apps/client/src/game/localMatch.ts";
import { cupVisual, dealerCues } from "../apps/client/src/game/presentation.ts";
let checks=0;
function check(name:string,f:()=>void){f();checks++;console.log("PASS",name);}
const start=(seat:Seat)=>reduceLocal(initialLocal(),{type:"start",tossWinner:seat,now:100,version:0});
function wake(s:LocalMatch,cup=0,role:Role="hide",now=localScene(s).deadline!,botRoll=0.1){return reduceLocal(s,{type:"elapsed",now,randomCup:cup,botRoll,rivalRole:role,version:s.version});}
function open(seat:Seat,role:Role){
 let s=wake(start(seat));
 return seat===0?reduceLocal(s,{type:"choose-role",role,now:100+TOSS_MS,version:s.version}):wake(s,0,role);
}
function pick(s:LocalMatch,cup:number,now=s.match.phaseStartedAt+1){return reduceLocal(s,{type:"select",cup,now,version:s.version});}
function confirm(s:LocalMatch,now=s.match.phaseStartedAt+2){return reduceLocal(s,{type:"confirm",now,version:s.version});}
check("toss remains locked until presentation ends",()=>{
 let s=start(0);assert.equal(localScene(s).phase,"toss");
 assert.equal(wake(s,0,"hide",100+TOSS_MS-1),s);
 assert.equal(reduceLocal(s,{type:"choose-role",role:"guess",now:101,version:s.version}),s);
 s=wake(s);assert.equal(localScene(s).phase,"choose-role");assert.equal(localScene(s).deadline,null);
});
check("all four opening roles map to correct local phase",()=>{
 for(const seat of [0,1] as const)for(const role of ["hide","guess"] as const){
  const s=open(seat,role),hider=role==="hide"?seat:1-seat;
  assert.equal(localScene(s).phase,hider===0?"hide":"rival-hide");
  assert.equal(actingSeat(s.match),hider);assert.equal(s.match.deadline!-s.match.phaseStartedAt,MVP_RULES.turnMs);
 }
});
check("rival role cannot be selected by user",()=>{
 const s=wake(start(1));
 assert.equal(localScene(s).phase,"rival-role");
 assert.equal(reduceLocal(s,{type:"choose-role",role:"hide",now:2000,version:s.version}),s);
});
check("human hide, seal, rival guess, three-second reveal",()=>{
 let s=open(0,"hide");s=pick(s,3);s=confirm(s);
 assert.equal(localScene(s).phase,"hide-seal");assert.equal(s.match.deadline!-s.match.phaseStartedAt,15000);
 assert.equal(localScene(s).deadline!-s.match.phaseStartedAt,HIDE_SEAL_MS);
 s=wake(s);assert.equal(localScene(s).phase,"rival-guess");
 s=wake(s,3);assert.equal(localScene(s).phase,"reveal");assert.deepEqual(s.match.lives,[4,5]);assert.deepEqual(s.match.points,[0,1]);
 assert.equal(localScene(s).deadline!-s.match.phaseStartedAt,3000);
 s=wake(s);assert.equal(localScene(s).phase,"rival-hide");assert.equal(s.match.round,2);
});
check("guess-first alternates correctly and retains full human clock",()=>{
 let s=open(0,"guess");s=wake(s,2);
 assert.equal(localScene(s).phase,"guess");assert.equal(s.match.deadline!-s.match.phaseStartedAt,15000);
 s=confirm(pick(s,2));assert.equal(s.match.history[0].found,true);s=wake(s);
 assert.equal(localScene(s).phase,"hide");
});
check("reset clears old callbacks and presentation from every active phase",()=>{
 for(const s of [start(0),wake(start(1)),open(0,"hide"),confirm(pick(open(0,"hide"),1)),wake(open(0,"guess"),1)]){
  const reset=reduceLocal(s,{type:"reset"});
  assert.equal(localScene(reset).phase,"ready");assert.equal(reset.match.history.length,0);
  assert.equal(reduceLocal(reset,{type:"elapsed",now:100000,randomCup:0,botRoll:0.1,rivalRole:"hide",version:s.version}),reset);
 }
});
check("rival concealment and guess views never expose its secret",()=>{
 const s=open(0,"guess");assert.equal(localScene(s).secret,null);
 for(let i=0;i<5;i++){
  const g=wake(s,i),v=localScene(g);assert.equal(v.secret,null);
  assert.deepEqual(dealerCues(v),[]);assert.ok(Array.from({length:5},(_,n)=>cupVisual(v,n)).every(c=>!c.ball&&!c.raised));
 }
});
check("hide previews use only own selection and seal committed cup",()=>{
 let s=pick(open(0,"hide"),1);assert.deepEqual(dealerCues(localScene(s)),[{side:"left",mode:"hide-preview",cup:1}]);
 assert.equal(cupVisual(localScene(s),1).ball,true);s=pick(s,4);assert.equal(cupVisual(localScene(s),1).ball,false);
 s=confirm(s);assert.deepEqual(dealerCues(localScene(s)),[{side:"right",mode:"seal",cup:4}]);assert.equal(cupVisual(localScene(s),4).sealBall,true);
});
check("wrong guess reveals chosen cup first and true cup second",()=>{
 let s=wake(open(0,"guess"),3);
 s=pick(s,1);assert.deepEqual(dealerCues(localScene(s)),[]);
 s=confirm(s);const v=localScene(s);
 assert.deepEqual(dealerCues(v),[{side:"left",mode:"reveal",cup:1,order:1},{side:"right",mode:"reveal",cup:3,order:2}]);
 assert.equal(cupVisual(v,1).revealOrder,1);assert.equal(cupVisual(v,3).revealOrder,2);
});
check("bot obeys same expiry if scheduling delayed",()=>{
 let s=open(0,"guess");
 assert.equal(localScene(s).deadline!-s.match.phaseStartedAt,RIVAL_MS);
 s=wake(s,4,"hide",s.match.deadline!+100);
 assert.equal(s.match.hideTimedOut,true);assert.equal(localScene(s).phase,"guess");
 assert.equal(s.match.deadline!-s.match.phaseStartedAt,15000);
});
check("adaptive decisions are wired into both roles and independent of the live secret",()=>{
 let s=open(0,"hide");
 // The two preceding intentional hides and guesses use consistent positions.
 for(let i=0;i<2;i++){
  s=confirm(pick(s,3));s=wake(s);s=wake(s,0);assert.equal(s.match.history.at(-1)!.guessed,0);
  s=wake(s);s=wake(s,0);s=confirm(pick(s,2));s=wake(s);
 }
 const before=s;
 for(const actualSecret of [0,1,2,3,4]){
  let branch=confirm(pick(before,actualSecret));branch=wake(branch);
  const early=branch;
  branch=wake(branch,0,"hide",localScene(branch).deadline!,.99);
  assert.equal(branch.match.history.at(-1)!.guessed,3);
  assert.equal(branch.match.history.at(-1)!.found,actualSecret===3);
  assert.equal(wake(early,0,"hide",localScene(early).deadline!-1,.99),early);
 }
 s=confirm(pick(before,3));s=wake(s);s=wake(s,0,"hide",localScene(s).deadline!,.99);s=wake(s);
 const next=wake(s,2,"hide",localScene(s).deadline!,.99);
 assert.notEqual(next.match.secret,2);assert.equal(localScene(next).secret,null);
 assert.equal(next.match.deadline!-next.match.phaseStartedAt,15000);
 const reset=reduceLocal(next,{type:"reset"});
 assert.equal(reset.match.history.length,0);
 assert.equal(reduceLocal(reset,{type:"elapsed",now:100000,randomCup:0,botRoll:.99,rivalRole:"hide",version:s.version}),reset);
});
check("all 30 adapter rounds preserve the 5–3–2 configuration, roles, lives and final draw",()=>{
 let s=open(0,"hide");
 const counts=[0,0,0];
 for(let r=1;r<=30;r++){
  const level=s.match.levelIndex, cup=localScene(s).cupCount-1;
  counts[level]++;
  assert.equal(s.match.matchRound,r);
  assert.equal(s.match.deadline!-s.match.phaseStartedAt,MVP_RULES.turnMs);
  if(r%2){
   assert.equal(localScene(s).phase,"hide");
   s=confirm(pick(s,cup));s=wake(s);s=wake(s,0);
  }else{
   assert.equal(localScene(s).phase,"rival-hide");
   s=wake(s,0);assert.equal(localScene(s).secret,null);
   s=confirm(pick(s,cup));
  }
  assert.equal(localScene(s).phase,"reveal");
  assert.deepEqual(s.match.lives,[5,5]);
  assert.equal(s.match.deadline!-s.match.phaseStartedAt,MVP_RULES.revealMs);
  assert.equal(s.match.history.length,r);
  s=wake(s);
 }
 assert.deepEqual(counts,[14,10,6]);
 assert.equal(localScene(s).phase,"complete");
 assert.equal(localScene(s).winner,null);assert.deepEqual(s.match.points,[15,15]);
});
console.log(checks+" local adapter regression groups passed.");
