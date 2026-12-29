import { chromium } from "playwright";
import assert from "node:assert/strict";
const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
const browser=await chromium.launch({headless:true,...(executablePath?{executablePath,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]}:{})});
const base=process.env.MINDJACK_URL||"http://127.0.0.1:3000";
try{
 for(const [width,height] of [[440,956],[320,568],[844,390]]){
  const p=await browser.newPage({viewport:{width,height},reducedMotion:"reduce"});
  const errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.clock.install({time:new Date("2026-01-01T00:00:00Z")});
  await p.addInitScript(()=>{Math.random=()=>0.1;});
  await p.goto(base);await p.getByRole("button",{name:"Pass & play",exact:true}).click();
  await p.getByRole("button",{name:"START DUEL"}).click();
  await p.clock.fastForward(1900);
  await p.getByRole("button",{name:"HIDE",exact:true}).click();
  const gate=p.locator(".mj25-pass-gate"),scene=p.locator(".mj25-stage");
  await gate.waitFor();
  assert.equal(await gate.getAttribute("data-handoff-seat"),"0");
  assert.ok(await p.evaluate(()=>{
   const panel=document.querySelector(".mj25-pass-panel").getBoundingClientRect(),
    stage=document.querySelector(".mj25-pass-gate").getBoundingClientRect(),
    top=document.querySelector(".mj25-pass-top").getBoundingClientRect();
   return panel.left>=stage.left&&panel.right<=stage.right+1&&panel.top>=top.bottom-1&&panel.bottom<=stage.bottom+1;
  }));
  await p.clock.fastForward(45000);
  assert.equal(await p.locator(".mj25-cup").count(),0);
  await p.getByRole("button",{name:"I'M READY"}).click();
  await p.locator(".mj25-phase-hide").waitFor();
  assert.equal(await scene.getAttribute("data-seat"),"0");
  assert.equal(await p.locator(".mj25-clock strong").innerText(),"15s");
  await p.getByRole("button",{name:"Cup 3",exact:true}).click();
  assert.equal(await p.getByRole("img",{name:"Ball",exact:true}).count(),1);
  await p.getByRole("button",{name:"HIDE BALL"}).click();
  await gate.waitFor();
  assert.equal(await gate.getAttribute("data-handoff-seat"),"1");
  assert.equal(await p.locator(".mj25-cup,.mj25-hand-anchor,.mj-strategy-dialog").count(),0);
  await p.clock.fastForward(60000);
  await p.getByRole("button",{name:"I'M READY"}).click();
  await p.locator(".mj25-phase-guess").waitFor();
  assert.equal(await scene.getAttribute("data-seat"),"1");
  assert.equal(await p.locator(".mj25-clock strong").innerText(),"15s");
  assert.equal(await p.getByRole("img",{name:"Ball",exact:true}).count(),0);
  assert.equal(await p.locator(".mj25-cup[aria-pressed='true']").count(),0);
  await p.getByRole("button",{name:"STRATEGY"}).click();
  assert.ok(await p.getByRole("button",{name:"Player 1",exact:true}).isVisible());
  assert.ok(await p.getByRole("button",{name:"Player 2",exact:true}).isVisible());
  assert.equal(await p.locator(".mj-strategy-point").count(),0);
  const before=parseInt(await p.locator(".mj-strategy-timer").innerText(),10);
  await p.clock.fastForward(2100);
  assert.ok(parseInt(await p.locator(".mj-strategy-timer").innerText(),10)<before);
  await p.getByRole("button",{name:"Close strategy"}).click();
  await p.getByRole("button",{name:"Cup 3",exact:true}).click();
  await p.getByRole("button",{name:"CONFIRM GUESS"}).click();
  await p.locator(".mj25-phase-reveal").waitFor();
  assert.ok(await p.getByText("Player 2 found the ball",{exact:true}).isVisible());
  assert.equal(await p.locator(".mj25-stat").first().locator(".mj25-live").count(),4);
  await p.getByRole("button",{name:"STRATEGY"}).click();
  assert.equal(await p.locator(".mj-strategy-point[data-seat='0'][data-cup='3']").count(),1);
  // Reveal continues automatically even while the strategy panel is open;
  // the next privacy gate closes it and is independently acknowledged.
  await p.clock.fastForward(3200);
  await gate.waitFor();
  assert.equal(await gate.getAttribute("data-handoff-seat"),"1");
  assert.equal(await p.locator(".mj-strategy-dialog").count(),0);
  await p.getByRole("button",{name:"I'M READY"}).click();
  await p.locator(".mj25-phase-hide").waitFor();
  assert.equal(await scene.getAttribute("data-seat"),"1");
  // Timer expiry from within strategy covers the device immediately.
  await p.getByRole("button",{name:"STRATEGY"}).click();
  await p.clock.fastForward(15100);
  await gate.waitFor();
  assert.equal(await gate.getAttribute("data-handoff-seat"),"0");
  assert.equal(await p.locator(".mj-strategy-dialog,.mj25-cup,.mj25-hand-anchor").count(),0);
  await p.getByRole("button",{name:"I'M READY"}).click();
  await p.locator(".mj25-phase-guess").waitFor();
  assert.equal(await p.getByRole("img",{name:"Ball",exact:true}).count(),0);
  await p.getByRole("button",{name:"Cup 5",exact:true}).click();
  await p.getByRole("button",{name:"CONFIRM GUESS"}).click();
  await p.locator(".mj25-phase-reveal").waitFor();
  assert.ok(await p.getByText("Player 2's ball stayed hidden",{exact:true}).isVisible());
  assert.equal(await p.locator(".mj25-hand-anchor").count(),2);
  await p.clock.fastForward(3100);await gate.waitFor();
  assert.equal(await gate.getAttribute("data-handoff-seat"),"0");
  await p.getByRole("button",{name:"Reset prototype"}).click();
  await p.getByRole("button",{name:"START DUEL"}).waitFor();
  assert.deepEqual(errors,[]);
  await p.getByRole("link",{name:"Back to home"}).click();
  await p.getByRole("button",{name:"Play vs computer"}).waitFor();
  await p.close();
  console.log("PASS privacy gate, countdown, strategy, both outcomes, alternating roles, timeout, reset and menu",width,height);
 }
}finally{await browser.close();}
