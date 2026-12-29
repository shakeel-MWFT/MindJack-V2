import type { CSSProperties } from "react";
import { MAX_CUPS } from "@mindjack/game-engine";
import type { DealerCue } from "./presentation";

// The neutral dealer's two independently addressable SpriteRenderer-like
// layers share one wrist-length glove asset. The left sprite is mirrored.
export default function DealerHands({ cues, cupCount }: { cues: readonly DealerCue[]; cupCount:number }) {
  return <div className="mj25-dealer-layer" aria-hidden="true">
    {cues.map(cue => {
      const x = cue.cup === null ? 50 : 50 + (cue.cup-(cupCount-1)/2) * 96/MAX_CUPS;
      const style = {"--mj25-hand-x": `${x}%`} as CSSProperties;
      return <div key={cue.side} className={`mj25-hand-anchor mj25-dealer-${cue.side} mj25-dealer-${cue.mode}`}
        data-hand={cue.side} data-cup={cue.cup===null?undefined:cue.cup+1} data-order={cue.order}
        style={style}>
        <div className="mj25-dealer-grip" key={`${cue.mode}-${cue.order??0}`}>
          <img className="mj25-dealer-art" src="/mindjack-art/dealer-glove-only.png" alt="" draggable={false}/>
        </div>
      </div>;
    })}
  </div>;
}
