import {describe,it,expect} from "vitest";
import {strategyRadial} from "../apps/client/src/game/strategy/strategyRadial.ts";
import {strategyWindow} from "../apps/client/src/game/strategy/strategyAccess.ts";
import {lostHeartIndex} from "../apps/client/src/game/HealthHearts.tsx";

describe("radial strategy feedback",()=>{
 const s={phase:"hide",deadline:15000,matchRound:1} as const;
 it("drains green to amber to red, then refills without unlocking",()=>{
  const expected=[
   [0,"available",1,"rgb(102, 203, 132)"],
   [5000,"available",.5,"rgb(221, 175, 82)"],
   [10000,"locked",0,"rgb(228, 100, 91)"],
   [12500,"locked",.5,"rgb(221, 175, 82)"],
   [15000,"locked",1,"rgb(102, 203, 132)"]
  ] as const;
  for(const [now,state,progress,color] of expected){
   expect(strategyRadial(s,now,"ai",true)).toEqual({state,progress,color});
   expect(strategyWindow(s,now,"ai",true)).toBe(state==="available");
  }
 });
 it("matches the lock gate exactly and clamps clock jitter",()=>{
  for(const mode of ["ai","pass","online"] as const)
   for(const phase of ["hide","guess","rival-hide","rival-guess"] as const){
    const scene={...s,phase};
    for(const now of [-500,9999,10000,16000]){
     const ring=strategyRadial(scene,now,mode,true);
     expect(ring.progress).toBeGreaterThanOrEqual(0);
     expect(ring.progress).toBeLessThanOrEqual(1);
     expect(ring.state==="available").toBe(strategyWindow(scene,now,mode,true));
    }
   }
 });
 it("is idle outside live public turns and on disconnect",()=>{
  for(const phase of ["ready","toss","choose-role","rival-role","handoff","hide-seal","reveal","complete"] as const)
   expect(strategyRadial({...s,phase},0,"pass",true).state).toBe("idle");
  expect(strategyRadial(s,0,"online",false).state).toBe("idle");
  expect(strategyRadial({...s,deadline:null},0,"ai",true).state).toBe("idle");
 });
});
describe("life-loss feedback",()=>{
 it("targets exactly the newly depleted slot, including the last heart",()=>{
  expect(lostHeartIndex(5,4,1)).toBe(4);
  expect(lostHeartIndex(3,2,3)).toBe(2);
  expect(lostHeartIndex(1,0,5)).toBe(0);
 });
 it("does not animate unchanged counts, reset, or deductions outside reveal",()=>{
  expect(lostHeartIndex(4,4,1)).toBeNull();
  expect(lostHeartIndex(0,5,null)).toBeNull();
  expect(lostHeartIndex(5,4,null)).toBeNull();
  expect(lostHeartIndex(4,5,3)).toBeNull();
 });
});
