import { levelConfig, type Result, type Role, type Seat } from "@mindjack/game-engine";

/**
 * A local, history-only policy. No current secret, current selection, UI,
 * clocks, persistent profile or external AI service can enter this interface.
 * All random values are supplied by the caller for deterministic replay.
 */
export type RivalContext = Readonly<{
  history: readonly Result[];
  seat: Seat;
  role: Role;
  levelIndex: number;
  matchRound: number;
}>;
export const RIVAL_POLICY = Object.freeze({
  performanceWindow: 12,
  performanceDecay: 0.88,
  performancePrior: 3,
  baseIntensity: 0.60,
  minIntensity: 0.25,
  maxIntensity: 0.85,
  patternDecay: 0.82,
  patternPrior: 0.5,
  transitionPrior: 0.25,
  minObservations: 2,
  confidencePrior: 2,
  maxExploit: 0.70,
});
type Observation = Readonly<{ cup:number; matchRound:number }>;
const clamp = (n:number,min:number,max:number) => Math.min(max,Math.max(min,n));
const normalize = (values:readonly number[]) => {
  const sum=values.reduce((a,b)=>a+b,0);
  return values.map(value=>value/sum);
};
const validCup = (cup:number|null,count:number):cup is number =>
  cup!==null&&Number.isInteger(cup)&&cup>=0&&cup<count;

/** The chance-adjusted performance signal prevents early turns with different
 * roles/cup counts from being mistaken for a major change in skill. */
function playerIntensity(history:readonly Result[],opponent:Seat):number {
  const recent=history.filter(r=>!r.hideTimedOut&&!r.guessTimedOut&&
    Number.isInteger(r.cupCount)&&r.cupCount>=2).slice(-RIVAL_POLICY.performanceWindow);
  let residual=0,weightSum=0;
  recent.forEach((result,i)=>{
    const weight=RIVAL_POLICY.performanceDecay**(recent.length-1-i);
    const opponentHid=result.hider===opponent;
    const success=Number(opponentHid?!result.found:result.found);
    const expected=opponentHid?1-1/result.cupCount:1/result.cupCount;
    residual+=weight*(success-expected);
    weightSum+=weight;
  });
  const signal=residual/(weightSum+RIVAL_POLICY.performancePrior);
  return clamp(RIVAL_POLICY.baseIntensity+0.8*signal,RIVAL_POLICY.minIntensity,RIVAL_POLICY.maxIntensity);
}

export function analyzeRival(context:RivalContext) {
  const cups=levelConfig(context.levelIndex).cups;
  const opponent:Seat=context.seat===0?1:0;
  // Even if the caller accidentally includes a result from the current or a
  // future round, the policy cannot use it. Engine history is already unique.
  const history=context.history.filter(r=>r.matchRound<context.matchRound)
    .slice().sort((a,b)=>a.matchRound-b.matchRound);
  const intensity=playerIntensity(history,opponent);
  const observations:Observation[]=[];
  for(const result of history){
    if(result.level!==context.levelIndex+1||result.cupCount!==cups)continue;
    // As guesser, study the opponent's hides. As hider, study their guesses.
    // Timeout choices (including randomly selected hides) do not express intent.
    if(context.role==="guess"?(result.hider!==opponent||result.hideTimedOut):
      (result.hider!==context.seat||result.guessTimedOut))continue;
    const cup=context.role==="guess"?result.hidden:result.guessed;
    if(validCup(cup,cups))observations.push({cup,matchRound:result.matchRound});
  }
  const counts=Array<number>(cups).fill(RIVAL_POLICY.patternPrior);
  observations.forEach((o,i)=>{counts[o.cup]+=RIVAL_POLICY.patternDecay**(observations.length-1-i);});
  let likelihood=normalize(counts);
  const last=observations.at(-1);
  // Learn transitions (e.g. alternating edge cups) only when the last
  // intentional choice was the opponent's immediately previous same-role turn.
  if(last&&last.matchRound===context.matchRound-2){
    const transitions=Array<number>(cups).fill(RIVAL_POLICY.transitionPrior);
    let support=0;
    for(let i=1;i<observations.length;i++){
      const previous=observations[i-1],next=observations[i];
      if(previous.cup!==last.cup||next.matchRound!==previous.matchRound+2)continue;
      const weight=RIVAL_POLICY.patternDecay**(observations.length-1-i);
      transitions[next.cup]+=weight;
      support+=weight;
    }
    if(support>0){
      const conditional=normalize(transitions);
      const mix=support/(support+0.75);
      likelihood=likelihood.map((p,i)=>(1-mix)*p+mix*conditional[i]);
    }
  }
  const n=observations.length;
  const confidence=n<RIVAL_POLICY.minObservations?0:n/(n+RIVAL_POLICY.confidencePrior);
  const exploit=Math.min(RIVAL_POLICY.maxExploit,intensity*confidence);
  return {cups,observations:n,intensity,exploit,likelihood};
}

/** A fair bounded exploration/exploitation policy. Random branch is uniform
 * provided the caller supplies a uniformly sampled, legal randomCup. */
export function chooseRivalCup(context:RivalContext,randomCup:number,roll:number):number {
  const {cups,exploit,likelihood}=analyzeRival(context);
  if(!validCup(randomCup,cups)||!Number.isFinite(roll)||roll<0||roll>=1)
    throw new RangeError("Invalid rival random input");
  if(roll<1-exploit||exploit===0)return randomCup;
  const best=context.role==="guess"?Math.max(...likelihood):Math.min(...likelihood);
  const tied=likelihood.flatMap((p,i)=>Math.abs(p-best)<1e-10?[i]:[]);
  // The conditional fraction remains uniform within the exploitation branch,
  // so ties have no left-most-cup bias.
  const fraction=(roll-(1-exploit))/exploit;
  return tied[Math.min(tied.length-1,Math.floor(fraction*tied.length))];
}
