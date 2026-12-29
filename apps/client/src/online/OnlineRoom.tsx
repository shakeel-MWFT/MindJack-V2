import {useState,type FormEvent} from "react";
import {ROOM_CODE_LENGTH,type OnlineCommand} from "@mindjack/shared";
import {DuelScene} from "../game/Prototype25D";
import {useOnlineRoom} from "./useOnlineRoom";
import {onlineScene} from "./onlineScene";
import "./online.css";

export default function OnlineRoom(){
 const controller=useOnlineRoom();
 const {room,connection,error,busy,now}=controller;
 const [code,setCode]=useState(()=>new URLSearchParams(window.location.search).get("code")?.toUpperCase().slice(0,ROOM_CODE_LENGTH)??"");
 const [copied,setCopied]=useState(false);
 const connected=connection==="online";
 const submit=(e:FormEvent)=>{e.preventDefault();void controller.join(code);};
 const exit=async()=>{
  if(room?.status==="playing"&&!window.confirm("Leaving now will forfeit this duel. Leave room?"))return;
  await controller.leave();window.location.assign("/");
 };
 const copy=async()=>{
  if(room){try{await navigator.clipboard.writeText(room.code);setCopied(true);}catch{setCopied(false);}}
 };
 const view=room?onlineScene(room):null;
 if(room&&view&&(room.status==="playing"||room.status==="finished")){
  const g=room.game!,own=room.players[room.seat],rival=room.players[room.seat===0?1:0];
  const request=(action:Omit<Extract<OnlineCommand,{type:"select"}>,"matchNumber"|"phaseId">|Omit<Extract<OnlineCommand,{type:"choose-role"}>,"matchNumber"|"phaseId">|{type:"confirm"})=>{
   void controller.command({...action,matchNumber:room.matchNumber,phaseId:g.phaseId});
  };
  const disconnected=!connected?"Reconnecting to room…":rival&&!rival.connected&&room.status==="playing"?
   `Rival reconnecting · ${Math.max(0,Math.ceil(((rival.disconnectDeadline??now)-now)/1000))}s`:"";
  const resultLabel=room.outcome?.reason==="forfeit"?(view.winner===0?"You win by forfeit":"Rival wins by forfeit"):
   room.outcome?.reason==="abandoned"?"Duel abandoned":undefined;
  const canRematch=room.outcome?.reason==="normal"&&!!rival?.connected;
  const completeButton=room.status==="finished"?(canRematch?(own?.ready?"WAITING FOR RIVAL":"PLAY AGAIN"):"BACK TO MENU"):undefined;
  const rematchPending=room.status==="finished"&&canRematch&&(!!own?.ready||busy);
  return <DuelScene key={`${room.code}-${room.matchNumber}`} s={view} now={now} mode="online"
   onStart={()=>{}} onChoose={role=>request({type:"choose-role",role})}
   onSelect={cup=>request({type:"select",cup})} onConfirm={()=>request({type:"confirm"})}
   onReset={()=>{if(canRematch)void controller.ready();else void exit();}}
   online={{code:room.code,connected,notice:disconnected||error,onLeave:()=>void exit(),resultLabel,completeButton,rematchPending,onReconnect:connection==="offline"?controller.reconnect:undefined}}/>;
 }
 const waiting=room?.status==="waiting";
 const rival=waiting?room.players[room.seat===0?1:0]:null;
 const own=waiting?room.players[room.seat]:null;
 return <main className="mj-online-shell">
  <section className="mj-online-stage" aria-label="Private rooms">
   <header className="mj-online-header"><button type="button" aria-label="Back to home" onClick={()=>void exit()}>‹</button><h1>MINDJACK</h1><span className="mj-online-live-dot" data-connected={connected} aria-label={connected?"Connected":"Disconnected"}/></header>
   <div className="mj-online-panel">
    <h2>{waiting?"Private room":"Play with friends"}</h2>
    <p className="mj-online-connection" role="status">{connected?"Connected":connection==="offline"?"Disconnected":"Connecting to server…"}</p>
    {connection==="offline"&&<button type="button" className="mj-online-secondary" onClick={controller.reconnect}>RECONNECT</button>}
    {(error||room?.message)&&<p className="mj-online-error" role="alert">{error||room?.message}</p>}
    {waiting?<div className="mj-online-lobby">
     <div className="mj-online-code"><small>ROOM CODE</small><strong data-testid="room-code">{room.code}</strong><button className="mj-online-secondary" type="button" onClick={()=>void copy()}>{copied?"COPIED":"COPY CODE"}</button></div>
     <p>Share this code with your friend.</p>
     <div className="mj-online-players">
      <div><b>You</b><small>{own?.ready?"Ready":connected?"Connected":"Reconnecting"}</small></div>
      <div><b>Rival</b><small>{rival?.ready?"Ready":rival?.connected?"Connected":rival?"Reconnecting":"Waiting to join"}</small></div>
     </div>
     <button type="button" disabled={!connected||busy||!rival?.connected||!!own?.ready} onClick={()=>void controller.ready()}>{own?.ready?"WAITING FOR RIVAL":"READY"}</button>
     <button type="button" className="mj-online-secondary" onClick={()=>{void controller.leave();setCopied(false);}}>LEAVE ROOM</button>
    </div>:<div className="mj-online-entry">
     <button type="button" disabled={!connected||busy} onClick={()=>void controller.create()}>CREATE ROOM</button>
     <div className="mj-online-divider">or</div>
     <form onSubmit={submit}>
      <label htmlFor="mj-room-code">Join with a room code</label>
      <input id="mj-room-code" autoFocus={new URLSearchParams(window.location.search).get("join")==="1"} value={code} onChange={e=>setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,ROOM_CODE_LENGTH))} placeholder="ABC234" maxLength={ROOM_CODE_LENGTH} autoComplete="off" spellCheck={false} />
      <button type="submit" disabled={!connected||busy||code.length!==ROOM_CODE_LENGTH}>JOIN ROOM</button>
     </form>
    </div>}
   </div>
  </section>
 </main>;
}
