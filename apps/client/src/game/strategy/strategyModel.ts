import { MVP_RULES, roundsInLevel, type Result, type Seat } from "@mindjack/game-engine";

export type StrategyFilter = "both" | Seat;
export type PatternPoint = Readonly<{hider:Seat;round:number;cup:number;matchRound:number;found:boolean}>;
export type PatternSeries = Readonly<{seat:Seat;points:readonly PatternPoint[]}>;

export function strategyBoard(history:readonly Result[],level:number,filter:StrategyFilter="both"){
  const config=MVP_RULES.levels[level-1];
  if(!config)throw new RangeError("Unknown strategy level");
  const total=roundsInLevel(level-1), cups=config.cups;
  // Only completed result records are accepted by this projection. No live
  // match state, selection, secret, AI inference or suggested move is needed.
  const records=[...history].filter(r=>r.level===level&&r.cupCount===cups&&Number.isInteger(r.round)&&r.round>=1&&r.round<=total&&
    (r.hider===0||r.hider===1)&&Number.isInteger(r.hidden)&&r.hidden>=0&&r.hidden<cups)
    .sort((a,b)=>a.round-b.round||a.matchRound-b.matchRound);
  const unique=records.filter((r,i)=>i===0||records[i-1].round!==r.round);
  const points:PatternPoint[]=unique.map(r=>({hider:r.hider,round:r.round,cup:r.hidden+1,matchRound:r.matchRound,found:r.found}));
  const series:PatternSeries[]=(filter==="both"?[0,1] as const:[filter]).map(seat=>({seat,points:points.filter(p=>p.hider===seat)}));
  return {level,cups,total,completed:points.length,lastRound:points.at(-1)?.round??0,series,points};
}

// Shared chart dimensions keep the sticky header grid aligned with path dots.
export const CHART_WIDTH=320;
export const AXIS_LEFT=40;
export const AXIS_RIGHT=14;
export const ROW_HEIGHT=30;
export const TOP_PADDING=16;
export const BOTTOM_PADDING=16;
export function xForCup(cup:number,count:number):number{
  return AXIS_LEFT+(cup-.5)*(CHART_WIDTH-AXIS_LEFT-AXIS_RIGHT)/count;
}
export function yForRound(round:number):number{return TOP_PADDING+(round-1)*ROW_HEIGHT;}
export function pathFor(points:readonly PatternPoint[],cups:number):string{
  return points.map((p,i)=>`${i===0?"M":"L"}${xForCup(p.cup,cups)} ${yForRound(p.round)}`).join(" ");
}
