import { describe, expect, it } from "vitest";
import type { Result } from "@mindjack/game-engine";
import { strategyBoard, pathFor, xForCup, yForRound } from "../apps/client/src/game/strategy/strategyModel";
function result(level:number,round:number,hider:0|1,hidden:number,found=false):Result{
 return Object.freeze({level,round,hider,hidden,found,cupCount:[5,3,2][level-1],matchRound:[0,14,24][level-1]+round,guessed:found?hidden:null,hideTimedOut:false,guessTimedOut:false});
}
describe("strategy history projection",()=>{
 it("uses central rules for every level and has an empty initial board",()=>{
  for(const [level,cups,total] of [[1,5,14],[2,3,10],[3,2,6]]){
   expect(strategyBoard([],level)).toMatchObject({level,cups,total,completed:0,lastRound:0,points:[]});
  }
  expect(()=>strategyBoard([],4)).toThrow(RangeError);
 });
 it("sorts without mutating history and connects each player's own hides",()=>{
  const history=Object.freeze([result(1,4,1,0),result(1,2,1,2,true),result(1,3,0,4),result(1,1,0,0),result(2,1,0,2)]);
  const board=strategyBoard(history,1);
  expect(board.series.map(s=>s.points.map(p=>[p.round,p.cup]))).toEqual([[[1,1],[3,5]],[[2,3],[4,1]]]);
  expect(board.completed).toBe(4);expect(board.lastRound).toBe(4);expect(history[0].round).toBe(4);
  expect(pathFor(board.series[0].points,5)).toBe(`M${xForCup(1,5)} ${yForRound(1)} L${xForCup(5,5)} ${yForRound(3)}`);
  expect(strategyBoard(history,2).points).toEqual([{hider:0,round:1,cup:3,matchRound:15,found:false}]);
 });
 it("filters only displayed series, not the level's completed round count",()=>{
  const history=[result(1,1,1,4,true),result(1,2,0,1)];
  const board=strategyBoard(history,1,0);
  expect(board.completed).toBe(2);expect(board.series).toHaveLength(1);
  expect(board.series[0].points[0]).toMatchObject({hider:0,cup:2,round:2});
  expect(pathFor([],5)).toBe("");
 });
 it("supports repeated cups, ignores malformed/duplicate records and keeps axes in bounds",()=>{
  const history=[result(3,1,0,1),result(3,2,1,0),result(3,3,0,1),result(3,3,0,1),result(3,4,1,2),result(3,7,1,0),result(3,0,1,0)];
  const board=strategyBoard(history,3);
  expect(board.completed).toBe(3);
  expect(board.series[0].points.map(p=>p.cup)).toEqual([2,2]);
  expect(pathFor(board.series[0].points,2)).toBe(`M${xForCup(2,2)} 16 L${xForCup(2,2)} 76`);
  expect(xForCup(1,2)).toBeLessThan(xForCup(2,2));
 });
});
