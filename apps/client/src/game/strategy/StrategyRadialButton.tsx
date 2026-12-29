import type {Scene} from "../localMatch.ts";
import {strategyRadial} from "./strategyRadial.ts";
import {strategyTurnKey,type StrategyMode} from "./strategyAccess.ts";
import "./strategyRadial.css";

type Props={scene:Scene;now:number;mode:StrategyMode;connected:boolean;allowed:boolean;onOpen:()=>void};
export default function StrategyRadialButton({scene,now,mode,connected,allowed,onOpen}:Props){
 const ring=strategyRadial(scene,now,mode,connected);
 return <button type="button" className="mj25-secondary mj25-strategy-radial"
  aria-label="STRATEGY" data-strategy-state={ring.state} disabled={!allowed}
  title={allowed?"Strategy · available until 5 seconds remain":ring.state==="locked"?"Strategy locked until next turn":"Strategy unavailable"}
  onClick={()=>{if(allowed)onOpen();}}>
  <svg viewBox="0 0 64 64" aria-hidden="true" className="mj25-strategy-ring" key={strategyTurnKey(scene)}>
   <circle className="mj25-ring-track" cx="32" cy="32" r="29" fill="none" strokeWidth="3.2"/>
   <circle className="mj25-ring-progress" cx="32" cy="32" r="29" fill="none" strokeWidth="3.2"
    stroke={ring.color} pathLength="100" strokeDasharray={`${(ring.progress*100).toFixed(3)} 100`}
    transform="rotate(-90 32 32)"/>
  </svg>
  <svg viewBox="0 0 32 32" aria-hidden="true" className="mj25-strategy-icon" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
   <path d="M6 7v20h21M10 21l6-7 5 4 6-9"/>
   <circle cx="16" cy="14" r="1.65" fill="#342417"/>
   <circle cx="21" cy="18" r="1.65" fill="#342417"/>
  </svg>
 </button>;
}
