import { describe,expect,it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DuelScene } from "../apps/client/src/game/Prototype25D";
import { initialPass,reducePass,passScene } from "../apps/client/src/game/passMatch";
import { initialLocal,localScene } from "../apps/client/src/game/localMatch";

const noop=()=>{};
const callbacks={onStart:noop,onChoose:noop,onSelect:noop,onConfirm:noop,onReset:noop,onReady:noop};
function renderPass(s:ReturnType<typeof passScene>,now:number){
 return renderToStaticMarkup(createElement(DuelScene,{...callbacks,s,now,mode:"pass",activeSeat:s.turnSeat,handoff:s.handoff}));
}
describe("shared duel presentation",()=>{
 it("preserves the computer HUD and labels",()=>{
  const html=renderToStaticMarkup(createElement(DuelScene,{...callbacks,s:localScene(initialLocal()),now:0,mode:"ai"}));
  expect(html).toContain("<b>YOU</b>");expect(html).toContain("<b>RIVAL</b>");
  expect(html).toContain("LOCAL PRACTICE");expect(html).toContain("START DUEL");
 });
 it("unmounts the entire private game surface during handover, and renders safe guess view",()=>{
  let s=initialPass();
  s=reducePass(s,{type:"start",tossWinner:0,now:100,version:s.version});
  s=reducePass(s,{type:"elapsed",randomCup:0,now:1900,version:s.version});
  s=reducePass(s,{type:"choose-role",seat:0,role:"hide",now:2000,version:s.version});
  s=reducePass(s,{type:"ready",seat:0,now:3000,version:s.version});
  s=reducePass(s,{type:"select",seat:0,cup:4,now:3100,version:s.version});
  expect(renderPass(passScene(s),3100)).toContain('alt="Ball"');
  s=reducePass(s,{type:"confirm",seat:0,now:3200,version:s.version});
  const gate=renderPass(passScene(s),3200);
  expect(gate).toContain("Pass to Player 2");expect(gate).not.toContain("autofocus");expect(gate).toContain("FIND THE BALL");
  expect(gate).not.toContain("mj25-cup");expect(gate).not.toContain("mj25-hand");
  expect(gate).not.toContain("STRATEGY");expect(gate).not.toContain('alt="Ball"');
  s=reducePass(s,{type:"ready",seat:1,now:65000,version:s.version});
  const guess=renderPass(passScene(s),65000);
  expect(guess).toContain("PLAYER 2&#x27;S TURN");
  expect(guess).toContain("15s");expect(guess).toContain("CONFIRM GUESS");
  expect(guess).not.toContain('alt="Ball"');expect(guess).not.toContain("mj25-hand-anchor");
  expect(guess.match(/aria-pressed="false"/g)).toHaveLength(5);
 });
});
