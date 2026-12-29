import type { Seat,Score } from "@mindjack/game-engine";
import type { RoomSnapshot } from "@mindjack/shared";
import type { Scene } from "../game/localMatch";

const relative=(seat:Seat|null,viewer:Seat):Seat|null=>seat===null?null:seat===viewer?0:1;
const score=(values:Score,viewer:Seat):Score=>viewer===0?values:[values[1],values[0]];
/** Local presentation is always You/Rival; server seats stay immutable. */
export function onlineScene(room:RoomSnapshot):Scene|null{
 const g=room.game;if(!g)return null;
 const own=g.activeSeat===room.seat;
 const phase=g.phase==="choose-role"&&!own?"rival-role":
  g.phase==="hide"&&!own?"rival-hide":g.phase==="guess"&&!own?"rival-guess":g.phase;
 return {phase,level:g.level,round:g.round,roundsInLevel:g.roundsInLevel,matchRound:g.matchRound,cupCount:g.cupCount,
  selected:own?g.selected:null,secret:null,deadline:g.deadline,
  lives:score(g.lives,room.seat),points:score(g.points,room.seat),
  history:g.history.map(r=>({...r,hider:relative(r.hider,room.seat)!})),
  tossWinner:relative(g.tossWinner,room.seat),firstHider:relative(g.firstHider,room.seat),
  endsMatch:g.endsMatch,nextLevel:g.nextLevel,winner:relative(room.outcome?.winner??null,room.seat)};
}
