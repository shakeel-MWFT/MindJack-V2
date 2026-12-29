import {describe,expect,it} from "vitest";
import {matchResult} from "../apps/client/src/game/matchResult.ts";
describe("settled match presentation",()=>{
 it("mirrors the authoritative winner for local and online perspectives",()=>{
  for(const mode of ["ai","online"] as const){
   expect(matchResult(0,mode)).toMatchObject({tone:"victory",title:"You win"});
   expect(matchResult(1,mode)).toMatchObject({tone:"defeat",title:"You lose",detail:"Rival wins"});
   expect(matchResult(null,mode)).toMatchObject({tone:"draw",title:"Draw"});
  }
 });
 it("keeps pass-and-play seat labels fair",()=>{
  expect(matchResult(0,"pass")).toMatchObject({tone:"victory",title:"Player 1 wins"});
  expect(matchResult(1,"pass")).toMatchObject({tone:"victory",title:"Player 2 wins"});
  expect(matchResult(null,"pass")).toMatchObject({tone:"draw",title:"Draw"});
 });
 it("distinguishes forfeit and abandoned matches from normal outcomes",()=>{
  expect(matchResult(0,"online","forfeit")).toMatchObject({tone:"victory",title:"You win by forfeit"});
  expect(matchResult(1,"online","forfeit")).toMatchObject({tone:"defeat",detail:"Rival wins by forfeit"});
  expect(matchResult(null,"online","abandoned")).toMatchObject({tone:"abandoned",title:"Duel abandoned"});
 });
});
