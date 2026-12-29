import { describe,expect,it } from "vitest";
import { createMatch,reduceMatch,MVP_RULES } from "@mindjack/game-engine";
import { initialLocal,localScene } from "../apps/client/src/game/localMatch";
import { dealerCues,cupVisual } from "../apps/client/src/game/presentation";
describe("V2 workspace integration",()=>{
 it("starts with five lives and no hidden ball",()=>{
  const m=createMatch(),scene=localScene(initialLocal());
  expect(m.lives).toEqual([5,5]);expect(m.secret).toBeNull();expect(scene.cupCount).toBe(MVP_RULES.levels[0].cups);
  expect(dealerCues(scene)).toEqual([]);expect(cupVisual(scene,0).ball).toBe(false);
 });
 it("exposes mode-neutral engine via workspace package",()=>{
  const s=createMatch();
  expect(reduceMatch(s,{type:"start",now:0,phaseId:s.phaseId,tossWinner:1}).phase).toBe("choose-role");
 });
});
