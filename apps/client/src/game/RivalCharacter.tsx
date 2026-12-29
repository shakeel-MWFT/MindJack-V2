import {GESTURE_MS} from "./presentation";
import type {CSSProperties} from "react";
import "./rival.css";

/** Independent sprite poses, analogous to a two-state Unity Animator.
 * Both are decorative; transitions never depend on hidden cup positions. */
export default function RivalCharacter({gesture,active}:{gesture:boolean;active:boolean}){
  return <div className="mj25-rival" aria-hidden="true" data-gesture={gesture?"true":undefined}
    data-rival-active={active?"true":undefined} style={{"--mj25-gesture-ms":`${GESTURE_MS}ms`} as CSSProperties}>
    <div className="mj25-rival-motion">
      <img className="mj25-rival-idle" src="/mindjack-art/rival-idle.png" alt="" draggable={false}/>
      <img className="mj25-rival-gesture" src="/mindjack-art/rival-gesture.png" alt="" draggable={false}/>
    </div>
  </div>;
}
