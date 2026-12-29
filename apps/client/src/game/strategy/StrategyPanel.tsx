import { useEffect, useRef, useState } from "react";
import { MVP_RULES, type Result, type Seat } from "@mindjack/game-engine";
import { strategyBoard, pathFor, xForCup, yForRound, CHART_WIDTH, AXIS_LEFT, AXIS_RIGHT, TOP_PADDING, BOTTOM_PADDING, type StrategyFilter } from "./strategyModel";
import "./strategy.css";

type Props = {
  history:readonly Result[];
  playerNames?:readonly [string,string];
  currentLevel:number;
  phaseLabel:string;
  countdown:number|null;
  onClose:()=>void;
};
const defaultNames:readonly [string,string]=["You","Rival"];
const seatClass=(seat:Seat)=>seat===0?"mj-strategy-you":"mj-strategy-rival";

function PatternChart({board,names}:{board:ReturnType<typeof strategyBoard>;names:readonly [string,string]}){
  const height=yForRound(board.lastRound)+BOTTOM_PADDING;
  return <figure className="mj-strategy-chart" aria-label={`Level ${board.level} hiding pattern`}>
    <div className="mj-strategy-axis">
      <svg viewBox={`0 0 ${CHART_WIDTH} 34`} aria-hidden="true">
        <text x="6" y="20" className="mj-strategy-axis-label">ROUND</text>
        {Array.from({length:board.cups},(_,i)=><g key={i}>
          <text x={xForCup(i+1,board.cups)} y="12" className="mj-strategy-cup-caption" textAnchor="middle">CUP</text>
          <text x={xForCup(i+1,board.cups)} y="28" className="mj-strategy-cup-index" textAnchor="middle">{i+1}</text>
        </g>)}
      </svg>
    </div>
    <svg className="mj-strategy-plot" viewBox={`0 0 ${CHART_WIDTH} ${height}`} role="img" aria-label={`Completed hiding positions: ${board.completed} rounds. Each path connects one player's hides in round order.`}>
      <g aria-hidden="true">
        {Array.from({length:board.lastRound},(_,i)=>{
          const y=yForRound(i+1);
          return <g key={i}><rect x={AXIS_LEFT} y={y-14} width={CHART_WIDTH-AXIS_LEFT-AXIS_RIGHT} height="28" rx="3" fill={i%2===0?"#ffffff04":"transparent"}/>
            <line x1={AXIS_LEFT} x2={CHART_WIDTH-AXIS_RIGHT} y1={y} y2={y} className="mj-strategy-grid-row"/>
            <text x="21" y={y+4} textAnchor="middle" className="mj-strategy-round-index">{String(i+1).padStart(2,"0")}</text>
          </g>;
        })}
        {Array.from({length:board.cups},(_,i)=><line key={i} x1={xForCup(i+1,board.cups)} x2={xForCup(i+1,board.cups)} y1={TOP_PADDING-14} y2={height-2} className="mj-strategy-grid-column"/>)}
        {board.series.map(series=><g key={series.seat} className={seatClass(series.seat)}>
          {series.points.length>1&&<path className="mj-strategy-path" data-seat={series.seat} d={pathFor(series.points,board.cups)}/>}
          {series.points.map(point=><g className="mj-strategy-point" key={point.matchRound} data-seat={series.seat} data-round={point.round} data-cup={point.cup} transform={`translate(${xForCup(point.cup,board.cups)} ${yForRound(point.round)})`}>
            <title>{names[series.seat]}, round {point.round}, cup {point.cup}: {point.found?"found":"stayed hidden"}</title>
            {series.seat===0?<circle r="5.5" className="mj-strategy-marker"/>:<path d="M0 -7 L7 0 L0 7 L-7 0 Z" className="mj-strategy-marker"/>}
          </g>)}
        </g>)}
      </g>
    </svg>
  </figure>;
}

export default function StrategyPanel({history,playerNames:names=defaultNames,currentLevel,phaseLabel,countdown,onClose}:Props){
  // Null follows the current level until the player explicitly browses an older one.
  const [browseLevel,setBrowseLevel]=useState<number|null>(null);
  const [filter,setFilter]=useState<StrategyFilter>("both");
  const ref=useRef<HTMLDialogElement>(null);
  const closeRef=useRef<HTMLButtonElement>(null);
  const scrollRef=useRef<HTMLDivElement>(null);
  const level=browseLevel===null?currentLevel:Math.min(browseLevel,currentLevel);
  const board=strategyBoard(history,level,filter);
  const filteredPoints=filter==="both"?board.points:board.points.filter(point=>point.hider===filter);
  useEffect(()=>{
    const dialog=ref.current;
    const opener=document.activeElement instanceof HTMLElement?document.activeElement:null;
    if(dialog&&!dialog.open)dialog.showModal();
    closeRef.current?.focus();
    return ()=>{if(dialog?.open)dialog.close();opener?.focus();};
  },[]);
  useEffect(()=>{scrollRef.current?.scrollTo({top:0});},[level,filter]);
  return <dialog ref={ref} className="mj-strategy-dialog" aria-label="Strategy history" onCancel={event=>{event.preventDefault();onClose();}}>
    <div className="mj-strategy-heading">
      <div><h2>Strategy</h2><p>Completed hiding positions</p></div>
      <button ref={closeRef} className="mj-strategy-close" type="button" aria-label="Close strategy" onClick={onClose}>×</button>
    </div>
    <div className="mj-strategy-live">
      <span role="status">{phaseLabel}</span>
      {countdown!==null&&<strong data-urgent={countdown<=3||undefined} aria-label="Time remaining" className="mj-strategy-timer">{countdown}s</strong>}
    </div>
    <nav className="mj-strategy-levels" aria-label="Strategy levels">
      {MVP_RULES.levels.map((config,i)=><button key={i} type="button" disabled={i+1>currentLevel} aria-pressed={level===i+1}
        onClick={()=>setBrowseLevel(i+1===currentLevel?null:i+1)}>
        <span>Level {i+1}</span><small>{config.cups} cups</small>
      </button>)}
    </nav>
    <div className="mj-strategy-controls">
      <div className="mj-strategy-filters" role="group" aria-label="Filter hiding patterns">
        {([{value:"both",label:"Both"},{value:0,label:names[0]},{value:1,label:names[1]}] as const).map(({value,label})=><button key={value} type="button" aria-pressed={filter===value} onClick={()=>setFilter(value)}>{label}</button>)}
      </div>
      <span className="mj-strategy-count">{board.completed}/{board.total} rounds</span>
    </div>
    <div className="mj-strategy-scroll" ref={scrollRef}>
      <div className="mj-strategy-legend">
        {(filter==="both"?[0,1] as const:[filter]).map(seat=><span key={seat} className={seatClass(seat)}><i aria-hidden="true"/>{names[seat]} <small>{board.series.find(s=>s.seat===seat)?.points.length??0} hides</small></span>)}
      </div>
      {board.completed===0?<div className="mj-strategy-empty">
        <div className="mj-strategy-empty-axis" aria-hidden="true">{Array.from({length:board.cups},(_,i)=><span key={i}>{i+1}</span>)}</div>
        <p>No completed rounds yet.</p><small>Hiding patterns appear after each reveal.</small>
      </div>:<>
        <PatternChart board={board} names={names}/>
        {filteredPoints.length===0?<p className="mj-strategy-empty-filter">No hides recorded for this player yet.</p>:<details className="mj-strategy-details">
          <summary>Round details</summary>
          <ol aria-label="Completed hiding positions">
            {filteredPoints.map(point=><li key={point.matchRound}>
              <span className="mj-strategy-detail-round">Round {point.round}</span>
              <span className={seatClass(point.hider)}>{names[point.hider]} · Cup {point.cup}</span>
              <small>{point.found?"Found":"Hidden"}</small>
            </li>)}
          </ol>
        </details>}
      </>}
    </div>
    <footer className="mj-strategy-footer">
      <button type="button" onClick={onClose}>BACK TO DUEL</button>
    </footer>
  </dialog>;
}
