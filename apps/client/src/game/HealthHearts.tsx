import {useEffect,useRef,useState} from "react";
import {MVP_RULES} from "@mindjack/game-engine";
import "./healthHearts.css";
export const HEART_IMPACT_MS=560;

/** Animation is based only on the already-displayed count. No deduction
 * before reveal, no replay on reconnect/mount, no pulse on a reset. */
export function lostHeartIndex(previous:number,count:number,lossRound:number|null):number|null{
 return lossRound!==null&&count<previous&&count>=0&&count<MVP_RULES.startingLives?count:null;
}

export default function HealthHearts({count,lossRound}:{count:number;lossRound:number|null}){
 const previous=useRef(count);
 const [impact,setImpact]=useState<number|null>(null);
 useEffect(()=>{
  const index=lostHeartIndex(previous.current,count,lossRound);
  previous.current=count;
  setImpact(index);
  if(index===null)return;
  const timeout=window.setTimeout(()=>setImpact(null),HEART_IMPACT_MS+20);
  return()=>window.clearTimeout(timeout);
 },[count,lossRound]);
 return <span className="mj25-hearts" aria-label={`${count} lives remaining`}>
  {Array.from({length:MVP_RULES.startingLives},(_,i)=><span key={i}
   className={`${i<count?"mj25-live":"mj25-lost"}${i===impact?" mj25-heart-impact":""}`}
   aria-hidden="true">♥</span>)}
 </span>;
}
