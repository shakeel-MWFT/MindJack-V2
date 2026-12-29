import { useEffect, useReducer, useRef, useState, type CSSProperties } from "react";
import { MAX_CUPS, MVP_RULES, type Role, type Seat } from "@mindjack/game-engine";
import { initialLocal, localScene, reduceLocal, secondsRemaining, type Scene } from "./localMatch";
import {initialPass,passScene,reducePass} from "./passMatch";
import DealerHands from "./AnimatedHand";
import RivalCharacter from "./RivalCharacter";
import MatchResult from "./MatchResult.tsx";
import type {EndReason} from "./matchResult.ts";
import {useTurnAnimation} from "./useTurnAnimation";
import StrategyPanel from "./strategy/StrategyPanel";
import StrategyRadialButton from "./strategy/StrategyRadialButton.tsx";
import HealthHearts from "./HealthHearts.tsx";
import {strategyWindow,strategyTurnKey} from "./strategy/strategyAccess.ts";
import { cupVisual, dealerCues, turnVisual, revealOutcomeVisible, displayedScore } from "./presentation";
import "./prototype.css";
import "./dealer.css";
import "./pass.css";

const ART = "/mindjack-art";
const randomCup = (count:number) => Math.floor(Math.random() * count);
const randomSeat = (): Seat => Math.random() < 0.5 ? 0 : 1;
const randomRole = (): Role => Math.random() < 0.5 ? "hide" : "guess";
const messages: Record<Scene["phase"], string> = {
  ready: "Take your seat", handoff:"Pass the device", toss: "Coin toss", "choose-role": "You won the toss",
  "rival-role": "Rival won the toss", hide: "Hide the ball", "hide-seal": "Ball concealed", "rival-guess": "Rival is guessing",
  "rival-hide": "Rival is hiding", guess: "Find the ball", reveal: "Round complete", complete: "Duel complete",
};
export default function Prototype25D() {
  const [controller, dispatch] = useReducer(reduceLocal, undefined, initialLocal);
  const s = localScene(controller);
  const version = controller.version;
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (s.deadline === null) return;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      if (s.deadline !== null && time >= s.deadline) dispatch({type:"elapsed",now:time,randomCup:randomCup(s.cupCount),botRoll:Math.random(),rivalRole:randomRole(),version});
    };
    tick();
    const timer = window.setInterval(tick,100);
    return () => window.clearInterval(timer);
  },[s.deadline,s.cupCount,version]);
  const start = () => { const time = Date.now(); setNow(time); dispatch({type:"start",now:time,tossWinner:randomSeat(),version}); };
  const choose = (role: Role) => { const time = Date.now(); setNow(time); dispatch({type:"choose-role",now:time,role,version}); };
  const confirm = () => { const time = Date.now(); setNow(time); dispatch({type:"confirm",now:time,version}); };
  return <DuelScene s={s} now={now} mode="ai" onStart={start} onChoose={choose} onConfirm={confirm}
    onSelect={cup=>dispatch({type:"select",cup,now:Date.now(),version})} onReset={()=>dispatch({type:"reset"})}/>;
}

export function PassAndPlay(){
  const [controller,dispatch]=useReducer(reducePass,undefined,initialPass);
  const s=passScene(controller),version=controller.version;
  const [now,setNow]=useState(0);
  useEffect(()=>{
    if(s.deadline===null)return;
    const tick=()=>{
      const time=Date.now();setNow(time);
      if(s.deadline!==null&&time>=s.deadline)dispatch({type:"elapsed",now:time,randomCup:randomCup(s.cupCount),version});
    };
    tick();
    const timer=window.setInterval(tick,100);
    return ()=>window.clearInterval(timer);
  },[s.deadline,s.cupCount,version]);
  const stamp=()=>{const time=Date.now();setNow(time);return {now:time,version};};
  return <DuelScene s={s} now={now} mode="pass" activeSeat={s.turnSeat} handoff={s.handoff}
    onStart={()=>dispatch({type:"start",tossWinner:randomSeat(),...stamp()})}
    onChoose={role=>{if(s.turnSeat!==null)dispatch({type:"choose-role",role,seat:s.turnSeat,...stamp()});}}
    onSelect={cup=>{if(s.turnSeat!==null)dispatch({type:"select",cup,seat:s.turnSeat,...stamp()});}}
    onConfirm={()=>{if(s.turnSeat!==null)dispatch({type:"confirm",seat:s.turnSeat,...stamp()});}}
    onReady={()=>{if(s.handoff)dispatch({type:"ready",seat:s.handoff.seat,...stamp()});}}
    onReset={()=>dispatch({type:"reset"})}/>;
}

type DuelProps={
  s:Scene;now:number;mode:"ai"|"pass"|"online";activeSeat?:Seat|null;
  handoff?:Readonly<{seat:Seat;role:Role}>|null;
  onStart:()=>void;onChoose:(role:Role)=>void;onSelect:(cup:number)=>void;
  onConfirm:()=>void;onReset:()=>void;onReady?:()=>void;
  online?:{code:string;connected:boolean;notice:string;onLeave:()=>void;resultReason?:EndReason;completeButton?:string;canRematch?:boolean;rematchPending?:boolean;onReconnect?:()=>void};
};

export function DuelScene({s,now,mode,activeSeat,handoff,onStart,onChoose,onSelect,onConfirm,onReset,onReady,online}:DuelProps){
  const pass=mode==="pass";
  const playable=!online||online.connected;
  const names:readonly [string,string]=pass?["Player 1","Player 2"]:["You","Rival"];
  const [strategy,setStrategy]=useState<string|null>(null);
  const strategyAllowed=strategyWindow(s,now,mode,playable);
  const strategyKey=strategyTurnKey(s);
  const gateTitle=useRef<HTMLHeadingElement>(null);
  const acting=s.phase==="hide"||s.phase==="guess";
  const current=s.history[s.history.length-1];
  const revealed=s.phase==="reveal"&&current;
  const chosen=s.selected;
  const animation=useTurnAnimation(s,playable);
  const hands=dealerCues(s,animation.conceal);
  const baseTurn=turnVisual(s.phase);
  const turn=baseTurn&&pass&&activeSeat!=null?{...baseTurn,actor:activeSeat}:baseTurn;
  const [reducedMotion,setReducedMotion]=useState(()=>typeof window!=="undefined"&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(()=>{
    const query=window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync=()=>setReducedMotion(query.matches);
    query.addEventListener("change",sync);
    return ()=>query.removeEventListener("change",sync);
  },[]);
  // Crossing a privacy gate unmounts any open top-layer strategy dialog.
  useEffect(()=>{
    if(s.phase==="complete")setStrategy(null);
    if(s.phase==="handoff"){
      setStrategy(null);
      // Do not auto-focus Ready: a held Enter from the previous turn must
      // not accidentally dismiss the privacy screen.
      gateTitle.current?.focus();
    }
  },[s.phase]);
  // The keyed dialog is unmounted immediately on lock/phase change. Clear the
  // old request, so a fresh turn or reconnect never reopens it automatically.
  useEffect(()=>{if(!strategyAllowed||strategy!==strategyKey)setStrategy(null);},[strategyAllowed,strategyKey,strategy]);
  const showOutcome=revealOutcomeVisible(s,now,reducedMotion);
  const score=displayedScore(s,showOutcome);
  const lossRound=(seat:Seat)=>revealed&&showOutcome&&current.found&&current.hider===seat?current.matchRound:null;
  const seconds=online?Math.min(s.phase==="reveal"?MVP_RULES.revealMs/1000:MVP_RULES.turnMs/1000,secondsRemaining(s,now)):secondsRemaining(s,now);
  const pregame=s.phase==="toss"||s.phase==="choose-role"||s.phase==="rival-role";
  const transitionLabel=s.endsMatch?"Duel result in":s.nextLevel?`Level ${s.level+1} in`:"Next round in";
  const turnPrefix=pass&&turn?`${names[turn.actor].toUpperCase()}'S TURN`:"YOUR TURN";

  // No gameplay cup, hand, strategy dialog, or private value is mounted
  // while the device changes hands. The only way forward is Ready.
  if(pass&&handoff&&s.phase==="handoff")return <main className="mj25-shell">
    <section className="mj25-stage mj25-pass-gate" data-mode="pass" data-handoff-seat={handoff.seat} aria-label="Private handover">
      <div className="mj25-background" aria-hidden="true"/>
      <header className="mj25-pass-top"><a href="/" aria-label="Back to home">‹</a><h1>MINDJACK</h1><button type="button" aria-label="Reset prototype" onClick={()=>{setStrategy(null);onReset();}}>↻</button></header>
      <div className="mj25-pass-cover">
        <div className="mj25-pass-panel">
          <small>LEVEL {s.level} · ROUND {s.round}/{s.roundsInLevel}</small>
          <h2 ref={gateTitle} tabIndex={-1}>Pass to {names[handoff.seat]}</h2>
          <strong className="mj25-pass-role">{handoff.role==="hide"?"HIDE THE BALL":"FIND THE BALL"}</strong>
          <p>Hand over the device. Only {names[handoff.seat]} should look at the screen.</p>
          <button type="button" onClick={()=>{setStrategy(null);onReady?.();}}>I'M READY</button>
          <small>Your {MVP_RULES.turnMs/1000}-second timer starts when you are ready.</small>
        </div>
      </div>
    </section>
  </main>;
  const resultText = revealed ? (pass ? (current.found?`${names[current.hider===0?1:0]} found the ball`:`${names[current.hider]}'s ball stayed hidden`) :
    (current.found ? (current.hider === 0 ? "Rival found your ball" : "You found the ball") : (current.hider === 0 ? "Your ball stayed hidden" : "The rival fooled you"))) : "";
  return <main className="mj25-shell">
    <section className={`mj25-stage mj25-phase-${s.phase}`} style={{"--mj25-cup-count":s.cupCount,"--mj25-max-cups":MAX_CUPS,"--mj25-reveal-duration":`${MVP_RULES.revealMs}ms`} as CSSProperties} data-turn={turn?.role} data-mode={mode} data-seat={pass?turn?.actor:undefined} data-actor={pass?turn?names[turn.actor].toLowerCase().replace(" ","-"):undefined:turn?.actor===0?"you":turn?"rival":undefined} aria-label="Mindjack 2.5D prototype">
      {/* Each image behaves like an independently placed SpriteRenderer. */}
      <div className="mj25-background" aria-hidden="true"/>
      <RivalCharacter gesture={animation.gesture} active={!pass&&playable&&(s.phase==="rival-hide"||s.phase==="rival-guess")}/>
      <header className="mj25-hud">
        <div className="mj25-brand">{online?<button type="button" aria-label="Leave room" onClick={online.onLeave}>‹</button>:<a href="/" aria-label="Back to home">‹</a>}<h1>MINDJACK</h1>{online?(online.onReconnect?<button type="button" aria-label="Reconnect to room" onClick={online.onReconnect}>↻</button>:<span className="mj-online-live-dot" data-connected={online.connected} aria-label={online.connected?"Connected":"Disconnected"}/>):<button type="button" onClick={()=>{setStrategy(null);onReset();}} aria-label="Reset prototype">↻</button>}</div>
        <div className="mj25-stats">
          <div className="mj25-stat" data-active={turn?.actor===0 || undefined}><b>{names[0].toUpperCase()}{turn?.actor===0 && <span className="mj25-role-chip"> · {turn.role.toUpperCase()}</span>}</b><HealthHearts count={score.lives[0]} lossRound={lossRound(0)}/><small>{score.points[0]} pts</small></div>
          <div className="mj25-clock"><small className="mj25-round-meta"><span>LEVEL {s.level}</span><span>ROUND {s.round}/{s.roundsInLevel}</span></small><strong className={(acting || s.phase === "reveal" || (online&&turn)) && seconds <= 3 ? "mj25-urgent" : ""}>{acting || s.phase === "reveal" || (online&&turn) ? `${seconds}s` : "—"}</strong></div>
          <div className="mj25-stat" data-active={turn?.actor===1 || undefined}><b>{names[1].toUpperCase()}{turn?.actor===1 && <span className="mj25-role-chip"> · {turn.role.toUpperCase()}</span>}</b><HealthHearts count={score.lives[1]} lossRound={lossRound(1)}/><small>{score.points[1]} pts</small></div>
        </div>
      </header>
      {s.phase!=="complete"&&<div className="mj25-turn" role="status" aria-live="polite">
        {acting && <span className="mj25-turn-prefix">{turnPrefix}</span>}
        <span>{pass&&s.phase==="choose-role"?"Choose the opening role":messages[s.phase]}</span>
      </div>}
      {acting && <div key={`announce-${s.matchRound}-${s.phase}`} className="mj25-turn-announcement" aria-hidden="true">
        <span>{turnPrefix}</span><strong>{s.phase === "hide" ? "HIDE" : "GUESS"}</strong>
      </div>}
      {s.phase!=="complete"&&<div className="mj25-cups" role="group" aria-label="Choose a cup">
        {Array.from({length:s.cupCount},(_,i)=>{
          const visual = cupVisual(s,i);
          return <button key={i} type="button" aria-label={`Cup ${i+1}`} aria-pressed={visual.selected}
            disabled={!acting||!playable} data-reveal-order={visual.revealOrder??undefined} className={`mj25-cup ${visual.selected?"mj25-selected":""} ${visual.raised?"mj25-raised":""} ${visual.guessed?"mj25-guessed":""} ${visual.sealBall?"mj25-seal-ball":""}`}
            onClick={()=>onSelect(i)}>
            <span className="mj25-shadow"/>
            {visual.ball && <img className="mj25-ball" src={`${ART}/red-ball.png`} alt="Ball" draggable={false}/>}
            <img className="mj25-cup-art" src={`${ART}/brass-cup.png`} alt="" draggable={false}/>
            <span className="mj25-cup-number">{i+1}</span>
          </button>;
        })}
      </div>}
      {s.phase==="complete"&&<MatchResult winner={s.winner} mode={mode} reason={online?.resultReason} rounds={s.history.length}/>}
      <DealerHands cues={hands} cupCount={s.cupCount}/>
      <div className="mj25-dock">
        <p aria-live="polite">{s.phase==="complete"?"":online?.notice|| (s.phase==="ready"?"A three-level survival duel":acting?(s.phase === "hide" ? "Choose where to hide the ball" : "Select a cup, then confirm"):revealed?(showOutcome?resultText:"Dealer is revealing the cups…"):pregame?"Determining the opening role":s.phase==="hide-seal"?"Locking your choice…":"Waiting for rival…")}</p>
        {s.phase==="complete"?<div className="mj25-actions mj25-result-actions">
          <button disabled={!!online&&(!online.canRematch||!!online.rematchPending||!playable)} onClick={()=>{setStrategy(null);onReset();}}>{online?.completeButton??"PLAY AGAIN"}</button>
          <button className="mj25-secondary" onClick={()=>setStrategy(strategyKey)}>STRATEGY</button>
          <button className="mj25-secondary" onClick={()=>{setStrategy(null);if(online)online.onLeave();else window.location.assign("/");}}>MAIN MENU</button>
        </div>:<div className="mj25-actions">
          <StrategyRadialButton scene={s} now={now} mode={mode} connected={playable} allowed={strategyAllowed}
            onOpen={()=>setStrategy(strategyKey)}/>
          {s.phase==="ready"?<button onClick={onStart}>START DUEL</button>:
            s.phase==="reveal"?<div className="mj25-round-countdown" role="status">{transitionLabel} <strong>{seconds}</strong></div>:
            pregame?<div className="mj25-round-countdown">MATCH SETUP</div>:
            <button disabled={!acting||chosen===null||!playable} onClick={onConfirm}>{s.phase === "hide" ? "HIDE BALL" : s.phase === "guess" ? "CONFIRM GUESS" : "WAIT"}</button>}
        </div>}
        <small className="mj25-note">{online?`PRIVATE ROOM · ${online.code}`:pass?"PASS & PLAY":"LOCAL PRACTICE"} · LEVEL {s.level}</small>
      </div>
      {pregame && <div className="mj25-toss-overlay">
        <section className="mj25-toss-panel" aria-label="Coin toss and starting role">
          {s.phase === "toss" ? <>
            <div className="mj25-coin mj25-coin-flip" aria-hidden="true"><span>{names[0].toUpperCase()}</span><span>{names[1].toUpperCase()}</span></div>
            <h2 role="status">Tossing the coin…</h2>
          </> : <>
            <div className="mj25-coin-result" aria-hidden="true">{s.tossWinner===null?"":names[s.tossWinner].toUpperCase()}</div>
            <h2 role="status">{pass&&s.tossWinner!==null?`${names[s.tossWinner]} won the toss`:s.tossWinner === 0 ? "You won the toss" : "Rival won the toss"}</h2>
            {s.phase === "choose-role" ? <>
              <p>Choose your starting role.</p>
              <div className="mj25-role-buttons">
                <button type="button" disabled={!playable} onClick={()=>onChoose("hide")}>HIDE</button>
                <button type="button" disabled={!playable} onClick={()=>onChoose("guess")}>GUESS</button>
              </div>
            </> : <p>Rival is choosing a role…</p>}
            {online&&<p className="mj-online-role-clock">Role selection · {seconds}s</p>}
          </>}
        </section>
      </div>}
      {strategyAllowed&&strategy===strategyKey&&<StrategyPanel playerNames={names} history={revealed&&!showOutcome?s.history.slice(0,-1):s.history} currentLevel={s.level}
        phaseLabel={acting?`${turnPrefix} · ${s.phase.toUpperCase()}`:s.phase==="reveal"?transitionLabel:messages[s.phase]}
        countdown={acting||s.phase==="reveal"||(online&&turn)?seconds:null} onClose={()=>setStrategy(null)}/>}
    </section>
  </main>;
}
