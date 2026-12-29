import type {CSSProperties} from "react";
import type {Seat} from "@mindjack/game-engine";
import {matchResult,type EndReason} from "./matchResult.ts";
import "./matchResult.css";

// Deterministic decorative particles. Never consume gameplay randomness.
const tokens=Array.from({length:18},(_,i)=>({
  x:(i*37+11)%100, delay:(i%7)*95, drift:(i%2?1:-1)*(16+i%5*8), rotation:(i*127)%540-270,
  size:7+i%4*3,
}));

export default function MatchResult({winner,mode,reason,rounds}:{winner:Seat|null;mode:"ai"|"online"|"pass";reason?:EndReason;rounds:number}){
  const result=matchResult(winner,mode,reason);
  const celebratory=result.tone==="victory";
  return <section className="mj25-finale" data-outcome={result.tone} aria-label="Match result">
    <div className="mj25-finale-light" aria-hidden="true"/>
    {celebratory&&<div className="mj25-finale-coins" aria-hidden="true">{tokens.map((token,i)=>
      <i key={i} style={{"--coin-x":`${token.x}%`,"--coin-delay":`${token.delay}ms`,"--coin-drift":`${token.drift}px`,"--coin-rotation":`${token.rotation}deg`,"--coin-size":`${token.size}px`} as CSSProperties}/>)}</div>}
    <div className="mj25-finale-content">
      <div className="mj25-finale-sign" role="status" aria-live="polite" aria-atomic="true">
        <div className="mj25-finale-medal" aria-hidden="true"><span>{result.tone==="victory"?"★":result.tone==="defeat"?"◆":result.tone==="draw"?"═":"–"}</span></div>
        <div className="mj25-finale-rule" aria-hidden="true"><i/><span>✦</span><i/></div>
        <h2>{result.title}</h2>
        <p>{result.detail}</p>
        <div className="mj25-finale-rule" aria-hidden="true"><i/><span>✦</span><i/></div>
        <small>{rounds} {rounds===1?"round":"rounds"} completed</small>
      </div>
    </div>
  </section>;
}
