import type {Seat} from "@mindjack/game-engine";

export type EndReason = "normal" | "forfeit" | "abandoned";
export type ResultTone = "victory" | "defeat" | "draw" | "abandoned";

/** Project the already-authoritative winner, never recalculate it from points. */
export function matchResult(winner:Seat|null,mode:"ai"|"online"|"pass",reason:EndReason="normal"){
  if(reason==="abandoned")return {tone:"abandoned" as ResultTone,title:"Duel abandoned",detail:"The match ended without a winner."};
  if(winner===null)return {tone:"draw" as ResultTone,title:"Draw",detail:"Neither player takes the duel."};
  if(mode==="pass")return {tone:"victory" as ResultTone,title:`Player ${winner+1} wins`,detail:"A duel well played."};
  if(winner===0)return {tone:"victory" as ResultTone,title:reason==="forfeit"?"You win by forfeit":"You win",detail:reason==="forfeit"?"Your rival left the duel.":"The saloon is yours tonight."};
  return {tone:"defeat" as ResultTone,title:"You lose",detail:reason==="forfeit"?"Rival wins by forfeit":"Rival wins"};
}
