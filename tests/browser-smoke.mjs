import { chromium } from "playwright";
import assert from "node:assert/strict";
const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
const browser=await chromium.launch({headless:true,...(executablePath?{executablePath,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]}:{})});
const base=process.env.MINDJACK_URL||"http://127.0.0.1:3000";
try {
 for(const [width,height] of [[440,956],[390,844],[320,568],[360,640],[768,1024],[1440,900],[844,390]]){
  const p=await browser.newPage({viewport:{width,height}});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("response",r=>{if(r.status()>=400)errors.push(r.url()+" "+r.status())});
  await p.goto(base);
  await p.getByRole("button",{name:"Play vs computer"}).waitFor();
  await p.locator(".mj-menu-logo").evaluate(img=>img.decode());
  const menu=await p.evaluate(()=>{
   const stage=document.querySelector(".mj-menu-stage").getBoundingClientRect();
   const crest=document.querySelector(".mj-menu-crest").getBoundingClientRect();
   const buttons=[...document.querySelectorAll(".mj-menu-stage button")].map(b=>b.getBoundingClientRect());
   return {inside:stage.top>=-1&&stage.left>=-1&&stage.bottom<=innerHeight+1&&stage.right<=innerWidth+1,
    logo:Math.abs(crest.width-crest.height)<1&&crest.width>65,
    controls:buttons.length===10&&buttons.every(b=>b.width>0&&b.height>=44&&b.left>=stage.left&&b.right<=stage.right+1&&b.top>=stage.top&&b.bottom<=stage.bottom+1),
    overlap:buttons.some((b,i)=>buttons.slice(i+1).some(c=>b.left<c.right-.5&&b.right>c.left+.5&&b.top<c.bottom-.5&&b.bottom>c.top+.5)),
    scroll:document.querySelector(".mj-menu-stage").scrollHeight>document.querySelector(".mj-menu-stage").clientHeight+1};
  });
  assert.ok(menu.inside&&menu.logo&&menu.controls&&!menu.overlap&&!menu.scroll,JSON.stringify(menu));
  assert.equal(await p.locator(".mj-menu-logo").getAttribute("src"),"/screens/reference/menu.webp");
  if(width===440){
   for(const name of ["Your account","Settings","Play online","Leaderboard","How to play"]){
    await p.getByRole("button",{name,exact:true}).click();
    await p.getByRole("dialog").waitFor();
    await p.getByRole("button",{name:"BACK TO MENU"}).click();
    await p.getByRole("dialog").waitFor({state:"hidden"});
   }
   assert.equal(await p.getByRole("button",{name:"Tournament (coming soon)"}).isDisabled(),true);
   for(const label of ["With friends","Join room"]){
    await p.getByRole("button",{name:label,exact:true}).click();
    await p.getByRole("button",{name:"CREATE ROOM"}).waitFor();
    await p.getByRole("button",{name:"Back to home"}).click();
    await p.getByRole("button",{name:"Play vs computer"}).waitFor();
   }
   await p.getByRole("button",{name:"Pass & play",exact:true}).click();
   await p.getByRole("button",{name:"START DUEL"}).waitFor();
   assert.match(p.url(),/\/play\/pass$/);
   await p.getByRole("link",{name:"Back to home"}).click();
   await p.getByRole("button",{name:"Play vs computer"}).waitFor();
  }
  await p.getByRole("button",{name:"Play vs computer"}).click();
  await p.getByRole("button",{name:"START DUEL"}).waitFor();
  const game=await p.evaluate(()=>{
   const r=s=>document.querySelector(s).getBoundingClientRect(); const stage=r(".mj25-stage"),hud=r(".mj25-hud"),cups=r(".mj25-cups"),dock=r(".mj25-dock"),turn=r(".mj25-turn");
   return {width:stage.width,height:stage.height,overlap:cups.bottom>dock.top+1||hud.bottom>turn.top||dock.bottom>innerHeight+1,scroll:document.documentElement.scrollHeight>innerHeight||document.documentElement.scrollWidth>innerWidth,stats:[...document.querySelectorAll(".mj25-stats>div")].map(e=>e.getBoundingClientRect().height)};
  });
  assert.ok(Math.abs(game.height-height)<=1&&!game.overlap&&!game.scroll,JSON.stringify(game));
  assert.ok(game.stats.every(n=>Math.abs(n-game.stats[0])<1));
  if(width<=600&&height>width)assert.ok(Math.abs(game.width-width)<=1);
  assert.deepEqual(errors,[]);
  await p.getByRole("link",{name:"Back to home"}).click();
  await p.getByRole("button",{name:"Play vs computer"}).waitFor();
  await p.close();
  console.log("PASS menu, scene, back and viewport",width,height);
 }
 const p=await browser.newPage({viewport:{width:440,height:956}});
 await p.addInitScript(()=>{Math.random=()=>0.1});
 await p.goto(base+"/prototype-25d");
 await p.getByRole("button",{name:"START DUEL"}).click();
 await p.getByRole("button",{name:"HIDE",exact:true}).click();
 assert.equal(await p.locator(".mj25-stage").getAttribute("data-turn"),"hide");
 assert.match(await p.locator(".mj25-turn").innerText(),/YOUR TURN.*HIDE THE BALL/is);
 await p.getByRole("button",{name:"Cup 3",exact:true}).click();
 await p.waitForTimeout(350);
 const pos=await p.evaluate(()=>{const hand=document.querySelector(".mj25-hand-anchor").getBoundingClientRect(),cup=document.querySelectorAll(".mj25-cup")[2].getBoundingClientRect();return Math.abs(hand.x-(cup.x+cup.width/2));});
 assert.ok(pos<3);
 const geometry=await p.evaluate(()=>{const h=document.querySelector(".mj25-hud").getBoundingClientRect(),t=document.querySelector(".mj25-turn").getBoundingClientRect(),g=document.querySelector(".mj25-dealer-art").getBoundingClientRect();return h.bottom<t.top&&t.bottom<=g.top+6;});
 assert.ok(geometry,"turn label overlaps HUD or dealer glove");
 const sprite=p.locator(".mj25-dealer-art");
 await sprite.evaluate(img=>img.decode());
 await p.getByRole("button",{name:"HIDE BALL"}).click();
 await p.getByText("Round complete",{exact:true}).waitFor();
 // First reveal: rival guessed cup 1, our hidden cup was 3. Next round's
 // rival hide will select cup 4, so the second reveal has known outcomes.
 await p.evaluate(()=>{Math.random=()=>0.7});
 await p.locator(".mj25-phase-rival-hide").waitFor({timeout:7000});
 assert.equal(await p.locator(".mj25-dealer-conceal").count(),0);
 await p.getByText("Find the ball",{exact:true}).waitFor({timeout:7000});
 await p.locator(".mj25-dealer-conceal").waitFor({state:"attached"});
 assert.equal(await p.locator(".mj25-dealer-conceal[data-cup]").count(),0);
 await p.locator(".mj25-rival[data-gesture=true]").waitFor();
 await p.locator(".mj25-rival-gesture").evaluate(img=>img.decode());
 assert.equal(await p.locator(".mj25-stage").getAttribute("data-turn"),"guess");
 assert.match(await p.locator(".mj25-turn").innerText(),/YOUR TURN.*FIND THE BALL/is);
 assert.equal(await p.getByRole("img",{name:"Ball",exact:true}).count(),0);
 await p.getByRole("button",{name:"STRATEGY"}).click();
 await p.getByRole("dialog",{name:"Strategy history"}).waitFor();
 assert.equal(await p.locator(".mj-strategy-point[data-seat='0'][data-round='1'][data-cup='3']").count(),1);
 assert.equal(await p.locator(".mj-strategy-point").count(),1);
 assert.equal(await p.getByRole("button",{name:"Level 2 3 cups"}).isDisabled(),true);
 await p.getByRole("button",{name:"Rival",exact:true}).click();
 assert.equal(await p.locator(".mj-strategy-point").count(),0);
 assert.ok(await p.getByText("No hides recorded for this player yet.").isVisible());
 await p.getByRole("button",{name:"Both",exact:true}).click();
 await p.getByText("Round details",{exact:true}).click();
 assert.ok(await p.getByText("You · Cup 3",{exact:true}).isVisible());
 const before=parseInt(await p.locator(".mj-strategy-timer").innerText(),10);
 await p.waitForTimeout(1100);
 assert.ok(parseInt(await p.locator(".mj-strategy-timer").innerText(),10)<before);
 await p.keyboard.press("Escape");
 await p.getByRole("dialog",{name:"Strategy history"}).waitFor({state:"hidden"});
 assert.ok(await p.getByRole("button",{name:"STRATEGY"}).evaluate(el=>el===document.activeElement));
 await p.getByRole("button",{name:"Cup 2",exact:true}).click();
 assert.equal(await p.getByRole("img",{name:"Ball",exact:true}).count(),0);
 await p.locator(".mj25-dealer-conceal").waitFor({state:"detached"});
 assert.equal(await p.locator(".mj25-hand-anchor").count(),0);
 const rest=await p.locator(".mj25-cup-art").evaluateAll(els=>els.map(el=>el.getBoundingClientRect().top));
 const started=Date.now();
 await p.getByRole("button",{name:"CONFIRM GUESS"}).click();
 await p.getByText("Round complete",{exact:true}).waitFor();
 assert.equal(await p.locator(".mj25-hand-anchor[data-order='1'][data-cup='2'][data-hand='left']").count(),1);
 assert.equal(await p.locator(".mj25-hand-anchor[data-order='2'][data-cup='4'][data-hand='right']").count(),1);
 // Sample in the gap between first and second lifts.
 await p.waitForFunction(()=>{const first=document.querySelector(".mj25-cup[data-reveal-order='1'] .mj25-cup-art");return first.getAnimations()[0]?.currentTime>=480;});
 const first=await p.evaluate(()=>{const a=document.querySelectorAll(".mj25-cup-art");return {tops:[a[1].getBoundingClientRect().top,a[3].getBoundingClientRect().top],ball:+getComputedStyle(document.querySelector(".mj25-ball")).opacity,secondOpacity:+getComputedStyle(document.querySelector(".mj25-dealer-reveal[data-order='2'] .mj25-dealer-grip")).opacity};});
 assert.ok(first.tops[0]<rest[1]-20&&Math.abs(first.tops[1]-rest[3])<2&&first.ball===0&&first.secondOpacity===0,JSON.stringify(first));
 await p.waitForFunction(()=>document.querySelector(".mj25-cup[data-reveal-order='2'] .mj25-cup-art").getAnimations()[0]?.currentTime>=1200);
 const held=await p.evaluate(()=>{const a=document.querySelectorAll(".mj25-cup-art");return {tops:[a[1].getBoundingClientRect().top,a[3].getBoundingClientRect().top],ball:+getComputedStyle(document.querySelector(".mj25-ball")).opacity,hands:[...document.querySelectorAll(".mj25-dealer-grip")].map(e=>+getComputedStyle(e).opacity)};});
 assert.ok(held.tops[0]<rest[1]-20&&held.tops[1]<rest[3]-20&&held.ball===1&&held.hands.every(o=>o===1),JSON.stringify(held));
 await p.waitForFunction(()=>document.querySelector(".mj25-cup[data-reveal-order='2'] .mj25-cup-art")?.getAnimations()[0]?.currentTime>=2650);
 const lowered=await p.locator(".mj25-cup-art").evaluateAll(els=>els.map(el=>el.getBoundingClientRect().top));
 assert.ok(Math.abs(lowered[1]-rest[1])<4&&Math.abs(lowered[3]-rest[3])<4);
 await p.locator(".mj25-stage[data-turn='hide'][data-actor='you']").waitFor({timeout:2000});
 assert.ok(Date.now()-started>=2900&&Date.now()-started<4300,"reveal duration");
 assert.equal(await p.locator(".mj25-hand-anchor").count(),0);
 await p.getByRole("button",{name:"Reset prototype"}).click();
 await p.getByRole("button",{name:"START DUEL"}).waitFor();
 console.log("PASS role feedback, continuous timer, hide, private concealment, ordered dual reveal, hold, lower and reset");
 await p.close();

 // Correct guesses and reduced-motion paths remain playable. The correct
 // position is cup 1 when the random source is fixed at 0.1.
 for(const motion of ["no-preference","reduce"]){
  const q=await browser.newPage({viewport:{width:320,height:568},reducedMotion:motion});
  await q.addInitScript(()=>{Math.random=()=>0.1});
  await q.goto(base+"/prototype-25d");
  await q.getByRole("button",{name:"START DUEL"}).click();
  await q.getByRole("button",{name:"GUESS",exact:true}).click();
  await q.getByText("Find the ball",{exact:true}).waitFor();
  await q.locator(".mj25-dealer-conceal").waitFor({state:"attached"});
  assert.equal(await q.locator(".mj25-dealer-conceal[data-cup]").count(),0);
  if(motion==="reduce")assert.equal(await q.locator(".mj25-rival-gesture").evaluate(el=>getComputedStyle(el).opacity),"0");
  else {
   await q.waitForFunction(()=>+getComputedStyle(document.querySelector(".mj25-rival-gesture")).opacity>.99);
   assert.ok(await q.evaluate(()=>{
    const pose=document.querySelector(".mj25-rival-gesture").getBoundingClientRect();
    const status=document.querySelector(".mj25-turn").getBoundingClientRect();
    // The palm in the generated sprite is at ~83% of its vertical extent.
    return status.bottom<pose.top+pose.height*.83;
   }),"compact status label must leave the handover palm visible");
  }
  await q.getByRole("button",{name:"Cup 1",exact:true}).click();
  assert.ok(await q.evaluate(()=>{
   const cup=document.querySelector(".mj25-cup.mj25-selected"),art=cup.querySelector(".mj25-cup-art");
   return getComputedStyle(cup).webkitTapHighlightColor==="rgba(0, 0, 0, 0)" &&
    getComputedStyle(cup).outlineStyle==="none" && getComputedStyle(art).filter==="none";
  }),"cup selection should not paint a rectangular tap or filter highlight");
  await q.keyboard.press("Tab");await q.keyboard.press("Shift+Tab");
  assert.ok(await q.evaluate(()=>getComputedStyle(document.querySelector(".mj25-cup:focus-visible .mj25-cup-number")).outlineStyle==="solid"),"keyboard focus indicated by cup number ring");
  await q.getByRole("button",{name:"CONFIRM GUESS"}).click();
  await q.getByText("Round complete",{exact:true}).waitFor();
  assert.equal(await q.locator(".mj25-hand-anchor[data-order='1'][data-cup='1']").count(),1);
  assert.equal(await q.locator(".mj25-hand-anchor[data-order='2']").count(),0);
  await q.getByText("You found the ball",{exact:true}).waitFor();
  const impact=q.locator(".mj25-stat").last().locator(".mj25-heart-impact");
  await impact.waitFor({state:"attached"});
  assert.equal(await q.locator(".mj25-heart-impact").count(),1);
  assert.equal(await q.locator(".mj25-stat").last().locator(".mj25-live").count(),4);
  assert.equal(await impact.evaluate(el=>getComputedStyle(el).animationName),motion==="reduce"?"none":"mj25-heart-impact");
  await impact.waitFor({state:"detached"});
  assert.equal(await q.locator(".mj25-stage").evaluate(el=>el.getBoundingClientRect().height),568);
  assert.ok(await q.evaluate(()=>{const h=document.querySelector(".mj25-hud").getBoundingClientRect(),t=document.querySelector(".mj25-turn").getBoundingClientRect(),g=document.querySelector(".mj25-cups").getBoundingClientRect();return h.bottom<t.top&&t.bottom<g.top;}));
  await q.getByRole("button",{name:"Reset prototype"}).click();
  assert.equal(await q.locator(".mj25-hand-anchor").count(),0);
  await q.close();
  console.log("PASS correct single-hand reveal and reset",motion);
 }
 const touch=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:"reduce"});
 await touch.clock.install({time:new Date("2026-01-01T00:00:00Z")});
 await touch.addInitScript(()=>{Math.random=()=>0.1;});
 await touch.goto(base+"/prototype-25d");
 await touch.getByRole("button",{name:"START DUEL"}).tap();await touch.clock.fastForward(1900);
 await touch.getByRole("button",{name:"HIDE",exact:true}).tap();
 await touch.getByRole("button",{name:"Cup 2",exact:true}).tap();
 assert.equal(await touch.getByRole("button",{name:"Cup 2",exact:true}).getAttribute("aria-pressed"),"true");
 await touch.getByRole("button",{name:"Cup 4",exact:true}).tap();
 assert.equal(await touch.getByRole("button",{name:"Cup 2",exact:true}).getAttribute("aria-pressed"),"false");
 assert.ok(await touch.evaluate(()=>{
  const cup=document.querySelector(".mj25-cup.mj25-selected");
  return cup.getAttribute("aria-label")==="Cup 4"&&getComputedStyle(cup).webkitTapHighlightColor==="rgba(0, 0, 0, 0)"&&
   getComputedStyle(cup.querySelector(".mj25-cup-art")).filter==="none"&&getComputedStyle(cup).outlineStyle==="none";
 }));
 await touch.close();
 console.log("PASS mobile touch selection and reselection without native tap rectangle");
} finally {await browser.close();}
