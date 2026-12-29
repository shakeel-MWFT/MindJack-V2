import {chromium} from "playwright";
import assert from "node:assert/strict";
const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
const browser=await chromium.launch({headless:true,...(executablePath?{executablePath,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]}:{})});
const base=process.env.MINDJACK_URL||"http://127.0.0.1:3000";
try{
 const a=await browser.newPage({viewport:{width:440,height:956},reducedMotion:"no-preference"});
 const b=await browser.newPage({viewport:{width:320,height:568},reducedMotion:"no-preference"});
 const errors=[];let httpCalls=0,socketCalls=0;
 for(const p of [a,b]){
  p.on("pageerror",e=>errors.push(e.message));
  p.on("request",r=>{if(new URL(r.url()).pathname==="/api/rooms")httpCalls++;});
  p.on("websocket",()=>socketCalls++);
 }
 await Promise.all([a.goto(base),b.goto(base)]);
 await a.getByRole("button",{name:"With friends",exact:true}).click();
 await b.getByRole("button",{name:"Join room",exact:true}).click();
 await a.getByRole("button",{name:"CREATE ROOM"}).click();
 const code=await a.getByTestId("room-code").innerText();
 assert.match(code,/^[A-HJ-NP-Z2-9]{6}$/);
 await b.getByLabel("Join with a room code").fill(code);
 await b.getByRole("button",{name:"JOIN ROOM",exact:true}).click();
 assert.equal(await b.getByTestId("room-code").innerText(),code);
 for(const p of [a,b]){
  assert.ok(await p.evaluate(()=>{const r=document.querySelector(".mj-online-panel").getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1;}),"lobby fits viewport");
 }
 await a.getByRole("button",{name:"READY",exact:true}).click();
 await b.getByRole("button",{name:"READY",exact:true}).click();
 await Promise.all([a.locator(".mj25-phase-toss").waitFor(),b.locator(".mj25-phase-toss").waitFor()]);
 await Promise.race([a.getByRole("button",{name:"HIDE",exact:true}).waitFor(),b.getByRole("button",{name:"HIDE",exact:true}).waitFor()]);
 const hider=await a.getByRole("button",{name:"HIDE",exact:true}).isVisible()?a:b,guesser=hider===a?b:a;
 await hider.getByRole("button",{name:"HIDE",exact:true}).click();
 await Promise.all([hider.locator(".mj25-phase-hide").waitFor(),guesser.locator(".mj25-phase-rival-hide").waitFor()]);
 assert.equal(await guesser.locator(".mj25-dealer-conceal").count(),0);
 await hider.getByRole("button",{name:"Cup 3",exact:true}).click();
 await hider.getByRole("img",{name:"Ball",exact:true}).waitFor();
 assert.equal(await guesser.getByRole("img",{name:"Ball",exact:true}).count(),0);
 assert.equal(await guesser.locator(".mj25-cup[aria-pressed='true']").count(),0);
 assert.equal(await guesser.locator(".mj25-dealer-conceal").count(),0);
 await hider.getByRole("button",{name:"HIDE BALL"}).click();
 await guesser.locator(".mj25-phase-guess").waitFor();
 await guesser.locator(".mj25-dealer-conceal").waitFor({state:"attached"});
 assert.equal(await guesser.locator(".mj25-dealer-conceal[data-cup]").count(),0);
 await guesser.locator(".mj25-rival[data-gesture=true]").waitFor();
 await guesser.locator(".mj25-rival-gesture").evaluate(img=>img.decode());
 await guesser.waitForFunction(()=>+getComputedStyle(document.querySelector(".mj25-rival-gesture")).opacity>.95);
 await guesser.getByRole("button",{name:"STRATEGY"}).click();
 assert.equal(await guesser.locator(".mj-strategy-point").count(),0);
 const before=parseInt(await guesser.locator(".mj-strategy-timer").innerText(),10);
 await guesser.waitForTimeout(1250);
 assert.ok(parseInt(await guesser.locator(".mj-strategy-timer").innerText(),10)<before);
 await guesser.getByRole("dialog",{name:"Strategy history"}).waitFor({state:"detached",timeout:12000});
 assert.ok(await guesser.getByRole("button",{name:"STRATEGY"}).isDisabled());
 assert.ok(await hider.getByRole("button",{name:"STRATEGY"}).isDisabled());
 for(const page of [hider,guesser])assert.equal(await page.locator(".mj25-strategy-radial").getAttribute("data-strategy-state"),"locked");
 console.log("PASS online radial strategy cutoff on both clients");
 // Reload recreates the socket, then resumes the same seat using sessionStorage.
 const timeBefore=parseInt(await guesser.locator(".mj25-clock strong").innerText(),10);
 await guesser.reload();await guesser.locator(".mj25-phase-guess").waitFor();
 assert.equal(await guesser.locator(".mj25-dealer-conceal,.mj25-rival[data-gesture=true]").count(),0);
 const after=parseInt(await guesser.locator(".mj25-clock strong").innerText(),10);
 assert.ok(after<=timeBefore&&after>0,"server deadline is not reset by reconnect");
 assert.equal(await guesser.getByRole("img",{name:"Ball",exact:true}).count(),0);
 await guesser.getByRole("button",{name:"Cup 3",exact:true}).click();
 // Observe the short-lived pulse before sending the guess, since the
 // two clients may receive authoritative state at different times.
 await Promise.all([
  guesser.getByRole("button",{name:"CONFIRM GUESS"}).click(),
  hider.locator(".mj25-stat").first().locator(".mj25-heart-impact").waitFor({state:"attached",timeout:5000}),
  guesser.locator(".mj25-stat").last().locator(".mj25-heart-impact").waitFor({state:"attached",timeout:5000}),
  hider.getByText("Rival found your ball",{exact:true}).waitFor(),
  guesser.getByText("You found the ball",{exact:true}).waitFor()
 ]);
 assert.equal(await hider.locator(".mj25-stat").first().locator(".mj25-live").count(),4);
 assert.equal(await guesser.locator(".mj25-stat").last().locator(".mj25-live").count(),4);
 await Promise.all([hider.locator(".mj25-phase-rival-hide").waitFor({timeout:7000}),guesser.locator(".mj25-phase-hide").waitFor({timeout:7000})]);
 await guesser.getByRole("button",{name:"STRATEGY"}).click();
 assert.equal(await guesser.locator(".mj-strategy-point[data-seat='1'][data-round='1'][data-cup='3']").count(),1);
 await guesser.getByRole("button",{name:"Close strategy"}).click();
 // Prior guesser now hides. Explicit leave is a server-authoritative forfeit.
 guesser.once("dialog",d=>d.accept());
 await guesser.getByRole("button",{name:"Leave room"}).click();
 await hider.getByText("You win by forfeit",{exact:true}).waitFor({timeout:5000});
 assert.equal(await hider.locator(".mj25-finale").getAttribute("data-outcome"),"victory");
 assert.ok(await hider.getByRole("button",{name:"MAIN MENU"}).isVisible());
 assert.ok(await hider.getByRole("button",{name:"PLAY AGAIN"}).isDisabled());
 await hider.getByRole("button",{name:"STRATEGY"}).click();
 await hider.getByRole("button",{name:"Close strategy"}).click();
 await hider.getByRole("button",{name:"MAIN MENU"}).click();
 await hider.getByRole("button",{name:"Play vs computer"}).waitFor();
 await guesser.getByRole("button",{name:"Play vs computer"}).waitFor();
 assert.deepEqual(errors,[]);
 if(process.env.MINDJACK_EXPECT_HTTP==="1"){
  assert.ok(httpCalls>=10,"expected HTTPS room requests");
  assert.equal(socketCalls,0,"Vercel default must not depend on WebSocket upgrades");
  console.log("PASS browser used HTTPS /api/rooms, no WebSocket attempts");
 }
 console.log("PASS two browsers create/join/ready, seat-private selection, continuous strategy timer, reconnect, score mirroring, role rotation and forfeit");
 await a.close();await b.close();
}finally{await browser.close();}
