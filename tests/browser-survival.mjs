// Full 30-round UI flow using Playwright's virtual clock (no game test hooks).
import { chromium } from "playwright";
import assert from "node:assert/strict";
const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
const browser=await chromium.launch({headless:true,...(executablePath?{executablePath,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]}:{})});
const base=process.env.MINDJACK_URL||"http://127.0.0.1:3000";
try{
 const p=await browser.newPage({viewport:{width:440,height:956},reducedMotion:"reduce"});
 const errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.clock.install({time:new Date("2026-01-01T00:00:00Z")});
 await p.addInitScript(()=>{Math.random=()=>0.1;});
 await p.goto(base+"/prototype-25d");
 const stage=p.locator(".mj25-stage");
 const waitPhase=phase=>p.locator(".mj25-phase-"+phase).waitFor({timeout:5000});
 const advance=async(ms,phase)=>{await p.clock.fastForward(ms);await waitPhase(phase);};
 assert.ok(await p.getByRole("button",{name:"STRATEGY"}).isDisabled());
 assert.equal(await p.locator(".mj25-strategy-radial").getAttribute("data-strategy-state"),"idle");
 await p.getByRole("button",{name:"START DUEL"}).click();
 await advance(1900,"choose-role");await p.getByRole("button",{name:"HIDE",exact:true}).click();
 const all=[{level:1,cups:5,total:14},{level:2,cups:3,total:10},{level:3,cups:2,total:6}];
 let overall=0;
 for(const {level,cups,total} of all){
  if(level===2)await p.setViewportSize({width:320,height:568});
  if(level===3)await p.setViewportSize({width:390,height:844});
  for(let round=1;round<=total;round++){
   overall++;
   const humanHider=overall%2===1;
   if(!humanHider)await advance(1600,"guess");else await waitPhase("hide");
   assert.equal(await p.locator(".mj25-cup").count(),cups);
   if(overall===1){
    const radial=p.locator(".mj25-strategy-radial"),ring=p.locator(".mj25-ring-progress");
    assert.equal(await radial.getAttribute("data-strategy-state"),"available");
    assert.ok(parseFloat(await ring.getAttribute("stroke-dasharray"))>90);
    await p.getByRole("button",{name:"STRATEGY"}).click();
    assert.ok(await p.getByText("No completed rounds yet.").isVisible());
    await p.clock.fastForward(10100);
    await p.getByRole("dialog",{name:"Strategy history"}).waitFor({state:"detached"});
    assert.ok(await p.getByRole("button",{name:"STRATEGY"}).isDisabled());
    assert.ok(parseInt(await p.locator(".mj25-clock strong").innerText(),10)<=5);
    assert.equal(await radial.getAttribute("data-strategy-state"),"locked");
    const empty=parseFloat(await ring.getAttribute("stroke-dasharray"));
    assert.ok(empty>=0&&empty<100);
    // Virtual clock also advances with wall time; leave enough time to commit.
    if(empty<65){
     await p.clock.fastForward(600);
     assert.ok(parseFloat(await ring.getAttribute("stroke-dasharray"))>empty);
    }
    assert.ok(await radial.isDisabled());
    console.log("PASS AI hide radial drains, locks, refills without unlocking");
   }
   if(overall===15){
    await p.getByRole("button",{name:"STRATEGY"}).click();
    assert.equal(await p.getByRole("button",{name:"Level 2 3 cups"}).getAttribute("aria-pressed"),"true");
    assert.equal(await p.locator(".mj-strategy-count").innerText(),"0/10 rounds");
    await p.getByRole("button",{name:"Level 1 5 cups"}).click();
    assert.equal(await p.locator(".mj-strategy-point").count(),14);
    await p.getByRole("button",{name:"Close strategy"}).click();
    console.log("PASS strategy follows level progression with previous level retained");
   }
   assert.match(await p.locator(".mj25-round-meta").innerText(),new RegExp("LEVEL "+level+".*ROUND "+round+"/"+total,"s"));
   if(round===1){
    const geometry=await p.evaluate(()=>{
     const stage=document.querySelector(".mj25-stage").getBoundingClientRect(),slots=[...document.querySelectorAll(".mj25-cup")].map(e=>e.getBoundingClientRect());
     const top=document.querySelector(".mj25-turn").getBoundingClientRect(),hud=document.querySelector(".mj25-hud").getBoundingClientRect();
     return {center:Math.abs((slots[0].left+slots.at(-1).right)/2-(stage.left+stage.width/2)),widths:slots.map(s=>s.width),expected:stage.width*.192,hudClear:top.top>hud.bottom,noScroll:document.documentElement.scrollHeight<=innerHeight&&document.documentElement.scrollWidth<=innerWidth};
    });
    assert.ok(geometry.center<1&&geometry.hudClear&&geometry.noScroll&&geometry.widths.every(w=>Math.abs(w-geometry.expected)<1),JSON.stringify(geometry));
   }
   // Fixed exploration roll .1 and fallback cup 1 preserve deterministic survival coverage.
   // Human chooses the last cup, so no lives are lost.
   await p.getByRole("button",{name:"Cup "+cups,exact:true}).click();
   if(humanHider){
    if(round===1&&level>1){
     await p.emulateMedia({reducedMotion:"no-preference"});
     const hand=p.locator(".mj25-hand-anchor");
     await hand.waitFor({state:"attached"});
     // CSS anchor is an invariant of the centered slot layout.
     assert.ok(await p.evaluate((n)=>{const r=document.querySelectorAll(".mj25-cup")[n-1].getBoundingClientRect();const h=document.querySelector(".mj25-hand-anchor").getBoundingClientRect();return Math.abs(h.x-(r.left+r.width/2))<2;},cups));
     await p.emulateMedia({reducedMotion:"reduce"});
    }
    await p.getByRole("button",{name:"HIDE BALL"}).click();
    await advance(700,"rival-guess");await advance(1600,"reveal");
   }else{
    assert.equal(await p.getByRole("img",{name:"Ball",exact:true}).count(),0);
    if(overall===2){
     assert.equal(await p.locator(".mj25-strategy-radial").getAttribute("data-strategy-state"),"available");
     await p.getByRole("button",{name:"STRATEGY"}).click();
     assert.equal(await p.locator(".mj-strategy-point").count(),1,"no result before dealer reveal");
     await p.clock.fastForward(10100);
     await p.getByRole("dialog",{name:"Strategy history"}).waitFor({state:"detached"});
     assert.ok(await p.getByRole("button",{name:"STRATEGY"}).isDisabled());
     console.log("PASS AI guess strategy auto-closes at the final five seconds");
    }
    await p.getByRole("button",{name:"CONFIRM GUESS"}).click();await waitPhase("reveal");
    assert.ok(await p.getByRole("button",{name:"STRATEGY"}).isDisabled());
   }
   if(round===total && level<3)assert.match(await p.locator(".mj25-round-countdown").innerText(),new RegExp("Level "+(level+1)+" in","i"));
   if(overall===30)assert.match(await p.locator(".mj25-round-countdown").innerText(),/Duel result in/i);
   await advance(3100,overall===30?"complete":humanHider?"rival-hide":"hide");
  }
  console.log("PASS full level",level,cups,"cups",total,"rounds");
 }
 assert.ok(await p.getByText("Draw",{exact:true}).isVisible());
 assert.equal(await p.locator(".mj25-finale").getAttribute("data-outcome"),"draw");
 assert.equal(await p.locator(".mj25-finale-coins i").count(),0);
 if(process.env.MINDJACK_RESULT_SCREENSHOT_DIR)await p.screenshot({path:`${process.env.MINDJACK_RESULT_SCREENSHOT_DIR}/draw.png`});
 assert.deepEqual(await p.locator(".mj25-stat small").allTextContents(),["15 pts","15 pts"]);
 assert.equal(await p.locator(".mj25-live").count(),10);
 await p.getByRole("button",{name:"STRATEGY"}).click();
 for(const {level,cups,total} of all.slice().reverse()){
  await p.getByRole("button",{name:`Level ${level} ${cups} cups`}).click();
  assert.equal(await p.locator(".mj-strategy-point").count(),total);
  assert.equal(await p.locator(".mj-strategy-path").count(),2);
  assert.equal(await p.locator(".mj-strategy-cup-index").count(),cups);
  assert.equal(await p.locator(".mj-strategy-count").innerText(),`${total}/${total} rounds`);
  for(const [label,seat] of [["You",0],["Rival",1]]){
   await p.getByRole("button",{name:label,exact:true}).click();
   assert.equal(await p.locator(".mj-strategy-point").count(),total/2);
   assert.equal(await p.locator(`.mj-strategy-point[data-seat='${seat}']`).count(),total/2);
  }
  await p.getByRole("button",{name:"Both",exact:true}).click();
 }
 for(const [width,height] of [[440,956],[320,568],[844,390]]){
  await p.setViewportSize({width,height});
  assert.ok(await p.evaluate(()=>{
   const r=s=>document.querySelector(s).getBoundingClientRect();
   const modal=r(".mj-strategy-dialog"),body=r(".mj-strategy-scroll"),footer=r(".mj-strategy-footer");
   return modal.left>=0&&modal.right<=innerWidth+1&&modal.top>=0&&modal.bottom<=innerHeight+1&&body.height>20&&(body.bottom<=footer.top+1||body.left>=footer.right-1)&&footer.bottom<=modal.bottom;
  }),`strategy viewport ${width}x${height}`);
  if(process.env.MINDJACK_STRATEGY_SCREENSHOT_DIR)await p.screenshot({path:`${process.env.MINDJACK_STRATEGY_SCREENSHOT_DIR}/strategy-${width}x${height}.png`});
 }
 await p.setViewportSize({width:390,height:844});
 console.log("PASS strategy level history, filters, connected paths and responsive modal");
 await p.getByRole("button",{name:"Close strategy"}).click();
 await p.getByRole("button",{name:"PLAY AGAIN"}).click();
 await waitPhase("ready");assert.equal(await p.locator(".mj25-cup").count(),5);
 assert.equal(await stage.getAttribute("data-turn"),null);assert.deepEqual(errors,[]);
 console.log("PASS full 30-round match, draw, retained history, reset");

 // Lose all five lives: human hides where the bot always guesses, while
 // human guesses a different cup than the bot hides. Stop after round 9.
 await p.getByRole("button",{name:"START DUEL"}).click();
 await advance(1900,"choose-role");await p.getByRole("button",{name:"HIDE",exact:true}).click();
 for(let r=1;r<=9;r++){
  const hides=r%2===1;
  if(hides){
   await waitPhase("hide");await p.getByRole("button",{name:"Cup 1",exact:true}).click();
   await p.getByRole("button",{name:"HIDE BALL"}).click();await advance(700,"rival-guess");await advance(1600,"reveal");
  }else{
   await advance(1600,"guess");await p.getByRole("button",{name:"Cup 2",exact:true}).click();
   await p.getByRole("button",{name:"CONFIRM GUESS"}).click();await waitPhase("reveal");
  }
  await advance(3100,r===9?"complete":hides?"rival-hide":"hide");
 }
 assert.ok(await p.getByText("Rival wins",{exact:true}).isVisible());
 assert.ok(await p.getByRole("heading",{name:"You lose",exact:true}).isVisible());
 assert.equal(await p.locator(".mj25-finale").getAttribute("data-outcome"),"defeat");
 assert.equal(await p.locator(".mj25-finale-coins i").count(),0);
 if(process.env.MINDJACK_RESULT_SCREENSHOT_DIR)await p.screenshot({path:`${process.env.MINDJACK_RESULT_SCREENSHOT_DIR}/defeat.png`});
 assert.equal(await p.locator(".mj25-stat").first().locator(".mj25-live").count(),0);
 assert.match(await p.locator(".mj25-round-meta").innerText(),/ROUND 9\/14/);
 assert.deepEqual(errors,[]);
 console.log("PASS survival elimination after nine rounds, no further round");
 // Win five correct guesses while hiding away from the deterministic bot.
 await p.getByRole("button",{name:"PLAY AGAIN"}).click();await waitPhase("ready");
 await p.getByRole("button",{name:"START DUEL"}).click();await advance(1900,"choose-role");
 await p.getByRole("button",{name:"HIDE",exact:true}).click();
 for(let r=1;r<=10;r++){
  const hides=r%2===1;
  if(hides){
   await waitPhase("hide");await p.getByRole("button",{name:"Cup 5",exact:true}).click();
   await p.getByRole("button",{name:"HIDE BALL"}).click();await advance(700,"rival-guess");await advance(1600,"reveal");
  }else{
   await advance(1600,"guess");await p.getByRole("button",{name:"Cup 1",exact:true}).click();
   await p.getByRole("button",{name:"CONFIRM GUESS"}).click();await waitPhase("reveal");
  }
  if(r===10)assert.ok(await p.getByRole("button",{name:"STRATEGY"}).isDisabled());
  await advance(3100,r===10?"complete":hides?"rival-hide":"hide");
 }
 await p.getByRole("heading",{name:"You win",exact:true}).waitFor();
 assert.equal(await p.locator(".mj-strategy-dialog").count(),0);
 assert.equal(await p.locator(".mj25-finale").getAttribute("data-outcome"),"victory");
 assert.equal(await p.locator(".mj25-finale-coins i").count(),18);
 assert.equal(await p.locator(".mj25-finale-coins").evaluate(el=>getComputedStyle(el).display),"none");
 assert.equal(await p.locator(".mj25-cup").count(),0);
 await p.emulateMedia({reducedMotion:"no-preference"});
 for(const [width,height] of [[440,956],[320,568],[844,390],[1440,900]]){
  await p.setViewportSize({width,height});
  // Let the cinematic sign settle before verifying its final geometry.
  await p.clock.fastForward(1100);
  assert.ok(await p.evaluate(()=>{
   const r=s=>document.querySelector(s).getBoundingClientRect();
   const sign=r(".mj25-finale-sign"),stage=r(".mj25-stage"),hud=r(".mj25-hud"),dock=r(".mj25-dock");
   return sign.left>=stage.left&&sign.right<=stage.right&&sign.top>=hud.bottom&&sign.bottom<=dock.top&&dock.bottom<=stage.bottom+1;
  }),"result sign must fit "+width+"x"+height);
  if(process.env.MINDJACK_RESULT_SCREENSHOT_DIR)await p.screenshot({path:`${process.env.MINDJACK_RESULT_SCREENSHOT_DIR}/victory-${width}x${height}.png`});
 }
 await p.emulateMedia({reducedMotion:"reduce"});await p.setViewportSize({width:390,height:844});
 console.log("PASS victory, final review, reduced motion and responsive settlement");
 // Main Menu is independent of replay. Navigate after the victory, then return to AI.
 for(const name of ["PLAY AGAIN","STRATEGY","MAIN MENU"])assert.ok(await p.getByRole("button",{name,exact:true}).isVisible());
 await p.getByRole("button",{name:"MAIN MENU"}).click();
 await p.getByRole("button",{name:"Play vs computer",exact:true}).waitFor();
 await p.getByRole("button",{name:"Play vs computer",exact:true}).click();await waitPhase("ready");
 // Explicit exploitation roll: the bot must learn two previous repeated
 // decisions. No debug or model state is exposed to the browser.
 await p.getByRole("button",{name:"START DUEL"}).click();await advance(1900,"choose-role");
 await p.getByRole("button",{name:"HIDE",exact:true}).click();
 await p.evaluate(()=>{Math.random=()=>0.99;});
 for(let r=1;r<=6;r++){
  const hides=r%2===1;
  if(hides){
   await waitPhase("hide");
   await p.getByRole("button",{name:"Cup 3",exact:true}).click();
   await p.getByRole("button",{name:"HIDE BALL"}).click();
   await advance(700,"rival-guess");await advance(1600,"reveal");
   assert.ok(await p.getByText(r===5?"Rival found your ball":"Your ball stayed hidden",{exact:true}).isVisible());
  }else{
   await advance(1600,"guess");
   assert.equal(await p.getByRole("img",{name:"Ball",exact:true}).count(),0);
   if(r===6){
    await p.getByRole("button",{name:"STRATEGY"}).click();
    assert.equal(await p.locator(".mj-strategy-point").count(),5);
    await p.getByRole("button",{name:"Close strategy"}).click();
   }
   await p.getByRole("button",{name:"Cup 2",exact:true}).click();
   await p.getByRole("button",{name:"CONFIRM GUESS"}).click();await waitPhase("reveal");
   assert.ok(await p.getByText("The rival fooled you",{exact:true}).isVisible());
  }
  if(r===5)await p.evaluate(()=>{
   // A uniform fallback would be cup 2; the high exploitation roll must
   // instead choose a less frequently guessed cup.
   let i=0;Math.random=()=>[0.21,0.99,0.99][i++%3];
  });
  await advance(3100,hides?"rival-hide":"hide");
 }
 assert.equal(await p.locator(".mj25-stat").first().locator(".mj25-live").count(),4);
 assert.deepEqual(errors,[]);
 console.log("PASS adaptive rival learns repeated hides, avoids repeated guesses and preserves private reveal");

}finally{await browser.close();}
