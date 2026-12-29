import { useEffect, useRef, useState } from "react";
import { MVP_RULES } from "@mindjack/game-engine";
import type { MenuDestination } from "@mindjack/shared";
import "./menu.css";

type Panel = Exclude<MenuDestination, "versus-ai" | "pass-and-play" | "private-room"> | "rules";
type MenuControl = { label: string; action?: Panel | "versus-ai" | "pass-and-play" | "private-room" | "join-room"; disabled?: boolean };
const modes: MenuControl[] = [
  {label:"Play online",action:"ranked"},
  {label:"With friends",action:"private-room"},
  {label:"Pass & play",action:"pass-and-play"},
  {label:"Play vs computer",action:"versus-ai"},
  {label:"Tournament (coming soon)",disabled:true},
  {label:"Leaderboard",action:"leaderboard"},
];
const bottom: MenuControl[] = [
  {label:"Join room",action:"join-room"},
  {label:"How to play",action:"rules"},
];

const panels: Record<Panel,{ title:string; description:string }> = {
  ranked:{title:"Play online",description:"Ranked matchmaking will be connected after the shared game engine and multiplayer service are ready."},
  leaderboard:{title:"Leaderboard",description:"Ranking and persistent player statistics are not connected in this foundation build."},
  profile:{title:"Your account",description:"You are playing the local prototype as a guest. Account authentication will be connected in a later milestone."},
  settings:{title:"Settings",description:"The foundation build follows your device's reduced-motion preference. Game audio and additional settings will be introduced during visual polish."},
  rules:{title:"How to play",description:`Win the toss and choose Hide or Guess. Select a cup and confirm before the ${MVP_RULES.turnMs/1000}-second timer ends. Finding the ball costs the hider one life and awards the guesser ${MVP_RULES.pointsPerRound} point; a miss awards the hider ${MVP_RULES.pointsPerRound} point. Roles alternate after each round, with a ${MVP_RULES.revealMs/1000}-second reveal countdown. Each player starts with ${MVP_RULES.startingLives} lives. The three levels use ${MVP_RULES.levels.map(l=>l.cups).join(" / ")} cups and ${MVP_RULES.levels.map(l=>l.hidesPerPlayer*2).join(" / ")} rounds. Lives and points carry forward: most remaining lives wins, then points if tied. If both are equal, the match is a draw. Open Strategy to see completed hiding positions; the timer keeps running.`},
};

function MenuButton({control,onActivate,compact=false}:{control:MenuControl;onActivate:(action:NonNullable<MenuControl["action"]>)=>void;compact?:boolean}) {
  return <button type="button" className={compact?"mj-menu-link":"mj-menu-mode"}
    data-primary={control.action==="versus-ai"||undefined} aria-label={control.label}
    disabled={control.disabled} onClick={()=>control.action&&onActivate(control.action)}>
    {control.disabled?<><span>Tournament</span><small>Coming soon</small></>:<span>{control.label}</span>}
  </button>;
}

function MenuDialog({panel,onClose}:{panel:Panel;onClose:()=>void}) {
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog=ref.current;
    if(dialog&&!dialog.open) dialog.showModal();
    return ()=>{if(dialog?.open) dialog.close();};
  },[]);
  return <dialog ref={ref} className="mj-menu-dialog" aria-labelledby="menu-dialog-title" onCancel={event=>{event.preventDefault();onClose();}} onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
    <section>
      <h2 id="menu-dialog-title">{panels[panel].title}</h2>
      <p>{panels[panel].description}</p>
      <button type="button" onClick={onClose} autoFocus>BACK TO MENU</button>
    </section>
  </dialog>;
}

export default function MainMenu() {
  const [panel,setPanel]=useState<Panel|null>(null);
  const opener=useRef<HTMLElement|null>(null);
  const activate=(action:NonNullable<MenuControl["action"]>)=>{
    if(action==="versus-ai"){window.location.assign("/prototype-25d");return;}
    if(action==="pass-and-play"){window.location.assign("/play/pass");return;}
    if(action==="private-room"||action==="join-room"){window.location.assign("/play/private"+(action==="join-room"?"?join=1":""));return;}
    opener.current=document.activeElement as HTMLElement|null;
    setPanel(action);
  };
  const close=()=>{setPanel(null);requestAnimationFrame(()=>opener.current?.focus());};
  return <main className="mj-menu-shell">
    <section className="mj-menu-stage" aria-label="Mindjack home">
      <div className="mj-menu-background" aria-hidden="true"/>
      <div className="mj-menu-content">
        <header className="mj-menu-top">
          <button type="button" className="mj-menu-top-button" aria-label="Your account" onClick={()=>activate("profile")}>
            <span className="mj-menu-person" aria-hidden="true"/><span>Guest</span>
          </button>
          <button type="button" className="mj-menu-top-button mj-menu-settings" aria-label="Settings" onClick={()=>activate("settings")}>
            <span className="mj-menu-gear" aria-hidden="true">⚙</span><span>Settings</span>
          </button>
        </header>
        <div className="mj-menu-hero">
          <div className="mj-menu-crest">
            {/* The exact original logo is visible through a circular crop. No
                regeneration, recoloring or logo artwork changes. */}
            <img className="mj-menu-logo" src="/screens/reference/menu.webp" alt="Mindjack logo" draggable={false}/>
          </div>
          <h1>MINDJACK</h1>
        </div>
        <nav className="mj-menu-modes" aria-label="Main menu">
          {modes.map(control=><MenuButton key={control.label} control={control} onActivate={activate}/>)}
        </nav>
        <footer className="mj-menu-footer">
          {bottom.map(control=><MenuButton key={control.label} control={control} onActivate={activate} compact/>)}
        </footer>
      </div>
    </section>
    {panel&&<MenuDialog panel={panel} onClose={close}/>}
  </main>;
}
