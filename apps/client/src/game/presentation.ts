import { MVP_RULES, type Result, type Score, type Seat } from "@mindjack/game-engine";
import type { Phase, Scene } from "./localMatch";

// Presentation only. No opponent secret can affect pre-reveal graphics.
export type DealerSide = "left" | "right";
export type RevealOrder = 1 | 2;
export type RevealLift = { side: DealerSide; cup: number; order: RevealOrder; ball: boolean };
export type DealerCue = { side: DealerSide; mode: "hide-preview" | "seal" | "conceal" | "reveal"; cup: number | null; order?: RevealOrder };
export type CupVisual = { selected: boolean; raised: boolean; ball: boolean; guessed: boolean; revealOrder: RevealOrder | null; sealBall: boolean };

const nearestSide = (cup: number, count:number): DealerSide => cup < count / 2 ? "left" : "right";

/** Assign hands by table position, not player identity. On a miss, both
 * arms approach from the nearest outward side, even when guess > secret. */
export function revealPlan(result: Result): RevealLift[] {
  const first = result.guessed ?? result.hidden;
  if (first === result.hidden) {
    return [{side:nearestSide(first,result.cupCount),cup:first,order:1,ball:true}];
  }
  const side: DealerSide = first < result.hidden ? "left" : "right";
  return [
    {side,cup:first,order:1,ball:false},
    {side:side === "left" ? "right" : "left",cup:result.hidden,order:2,ball:true},
  ];
}
function completedReveal(s: Scene): Result | undefined {
  return s.phase === "reveal" ? s.history[s.history.length - 1] : undefined;
}
export function cupVisual(s: Scene, cup: number): CupVisual {
  const result = completedReveal(s);
  const lift = result && revealPlan(result).find(item => item.cup === cup);
  const selected = (s.phase === "hide" || s.phase === "guess") && s.selected === cup;
  const sealBall = s.phase === "hide-seal" && s.secret === cup;
  return {
    selected,
    raised: s.phase === "hide" && selected,
    ball: (s.phase === "hide" && selected) || sealBall || !!lift?.ball,
    guessed: result?.guessed === cup,
    revealOrder: lift?.order ?? null,
    sealBall,
  };
}

/** Pure pose projection. Guessing only highlights the selected cup; no hand
 * touches it until confirmation. Concealment is the same sweep for every cup. */
export function dealerCues(s: Scene, concealCommitted = false): DealerCue[] {
  switch (s.phase) {
    case "hide":
      return s.selected === null ? [] : [{side:nearestSide(s.selected,s.cupCount),mode:"hide-preview",cup:s.selected}];
    case "hide-seal":
      return s.secret === null ? [] : [{side:nearestSide(s.secret,s.cupCount),mode:"seal",cup:s.secret}];
    case "guess":
      return concealCommitted ? [{side:"right",mode:"conceal",cup:null}] : [];
    case "reveal": {
      const result=completedReveal(s);
      return result ? revealPlan(result).map(({side,cup,order}) => ({side,mode:"reveal",cup,order})) : [];
    }
    default: return [];
  }
}

// Only observed, consecutive public phases can start visual pulses. A snapshot
// on entry/reconnect is not a new move; no secret or selected cup is read.
// Pass & Play handoff -> guess means the prior hide is already committed.
// The sweep is neutral and only runs after the new player acknowledges Ready.
export type TurnObservation = Pick<Scene, "phase" | "matchRound"> & { live: boolean };
export function turnAnimation(previous: TurnObservation | null, next: TurnObservation) {
  if (!previous?.live || !next.live || previous.phase === next.phase ||
      (next.phase !== "hide" && next.phase !== "guess")) return { gesture:false, conceal:false };
  return {
    gesture: true,
    conceal: (previous.phase === "rival-hide" || previous.phase === "handoff") && next.phase === "guess" &&
      previous.matchRound === next.matchRound,
  };
}

export const CONCEAL_MS = 1500;
export const GESTURE_MS = 2400;

type TurnVisual = { actor: Seat; role: "hide" | "guess" };
const turnByPhase: Partial<Record<Phase,TurnVisual>> = {
  hide:{actor:0,role:"hide"},
  guess:{actor:0,role:"guess"},
  "rival-hide":{actor:1,role:"hide"},
  "rival-guess":{actor:1,role:"guess"},
};
export function turnVisual(phase:Phase): TurnVisual | undefined { return turnByPhase[phase]; }

/** Wait until the relevant lift has finished before displaying its outcome.
 * This only masks the visual scoreboard; the engine result is already final. */
export function revealOutcomeVisible(s:Scene, now:number, reducedMotion=false): boolean {
  const result=completedReveal(s);
  if (!result || s.deadline===null || reducedMotion) return true;
  const delay=MVP_RULES.revealMs*(revealPlan(result).length===2 ? 1110/3000 : 460/3000);
  return now >= s.deadline - MVP_RULES.revealMs + delay;
}
export function displayedScore(s:Scene, showOutcome:boolean): { lives:Score; points:Score } {
  const result=completedReveal(s);
  if(!result || showOutcome) return {lives:s.lives,points:s.points};
  const lives:[number,number]=[...s.lives],points:[number,number]=[...s.points];
  if(result.found) lives[result.hider]++;
  points[result.found ? 1-result.hider : result.hider]-=MVP_RULES.pointsPerRound;
  return {lives,points};
}
