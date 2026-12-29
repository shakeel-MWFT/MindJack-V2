import {useEffect,useRef,useState} from "react";
import type {Scene} from "./localMatch";
import {CONCEAL_MS,GESTURE_MS,turnAnimation,type TurnObservation} from "./presentation";

type Pulse = {phase:Scene["phase"];round:number;conceal:boolean;gesture:boolean};

/** A presentation-only observer. Never changes match state or clock. */
export function useTurnAnimation(s:Scene,live:boolean) {
  const previous = useRef<TurnObservation|null>(null);
  const [pulse,setPulse] = useState<Pulse|null>(null);
  const {phase,matchRound}=s;
  useEffect(()=>{
    const next={phase,matchRound,live};
    const cue=turnAnimation(previous.current,next);
    previous.current=next;
    if(!cue.gesture&&!cue.conceal){
      setPulse(null);
      return;
    }
    setPulse({phase,round:matchRound,...cue});
    const concealTimer=cue.conceal?window.setTimeout(()=>{
      setPulse(p=>p?{...p,conceal:false}:null);
    },CONCEAL_MS):undefined;
    const gestureTimer=window.setTimeout(()=>setPulse(null),GESTURE_MS);
    return ()=>{
      window.clearTimeout(concealTimer);
      window.clearTimeout(gestureTimer);
    };
  },[phase,matchRound,live]);
  const current = live&&pulse?.phase===phase&&pulse.round===matchRound;
  return {conceal:!!(current&&pulse.conceal),gesture:!!(current&&pulse.gesture)};
}
