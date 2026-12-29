import {describe,it,expect} from "vitest";
import {createServer} from "node:http";
import {createRoomHttpHandler} from "../apps/server/src/cloud/http.ts";
import type {RoomStore} from "../apps/server/src/cloud/store.ts";
import type {RoomSnapshot,Reply,Session} from "@mindjack/shared";
type Packet={reply:Reply<Session>;snapshot:RoomSnapshot|null;binding?:string};
class TestStore implements RoomStore{
 readonly data=new Map<string,string>();
 permit=true;
 async read(c:string){return this.data.get(c)??null;}
 async compareAndSet(c:string,p:string|null,n:string|null){if((this.data.get(c)??null)!==p)return false;if(n===null)this.data.delete(c);else this.data.set(c,n);return true;}
 async health(){return true;}
 async allowHttp(){return this.permit;}
}
describe("HTTPS room function",()=>{
 it("enforces method, origin, payload and shared rate budget",async()=>{
  const store=new TestStore(),server=createServer(createRoomHttpHandler(store));
  try{
   await new Promise<void>(r=>server.listen(0,"127.0.0.1",r));
   const url="http://127.0.0.1:"+(server.address() as {port:number}).port;
   expect((await fetch(url)).status).toBe(405);
   expect((await fetch(url,{method:"POST",body:"x"})).status).toBe(415);
   expect((await fetch(url,{method:"POST",headers:{"Content-Type":"application/json",Origin:"https://example.invalid"},body:'{"action":"create"}'})).status).toBe(403);
   expect((await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:"x"})).status).toBe(400);
   const over=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"create",value:"x".repeat(9000)})});expect(over.status).toBe(400);
   store.permit=false;
   expect((await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:'{"action":"create"}'})).status).toBe(429);
  }finally{await new Promise<void>(r=>server.close(()=>r()));}
 });
 it("keeps the hidden cup private, prevents seat spoofing and resolves through two HTTP instances",async()=>{
  const store=new TestStore(),servers=[createServer(createRoomHttpHandler(store)),createServer(createRoomHttpHandler(store))];
  try{
   for(const server of servers)await new Promise<void>(r=>server.listen(0,"127.0.0.1",r));
   const send=async(i:number,action:string,auth:Record<string,unknown>={},value?:unknown)=>{
    const url="http://127.0.0.1:"+(servers[i].address() as {port:number}).port;
    const res=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,...auth,value})});
    expect(res.headers.get("cache-control")).toBe("no-store");return await res.json() as Packet;
   };
   const a=await send(0,"create");if(!a.reply.ok)throw Error(a.reply.code);
   const b=await send(1,"join",{},a.reply.data.room.code);if(!b.reply.ok)throw Error(b.reply.code);
   const auth=[{token:a.reply.data.token,binding:a.binding},{token:b.reply.data.token,binding:b.binding}];
   expect((await send(0,"poll",{token:auth[0].token,binding:auth[1].binding})).reply.ok).toBe(false);
   await Promise.all(auth.map((v,i)=>send(i,"ready",v,0)));
   await new Promise(r=>setTimeout(r,1850));
   const role=(await send(0,"poll",auth[0])).snapshot!;
   const h=role.game!.activeSeat!,g=h===0?1:0;
   const command=(phaseId:number,type:string,extra={})=>({type,phaseId,matchNumber:1,...extra});
   expect((await send(h,"command",auth[h],command(role.game!.phaseId,"choose-role",{role:"hide"}))).reply.ok).toBe(true);
   const hiding=(await send(h,"poll",auth[h])).snapshot!;
   await send(h,"command",auth[h],command(hiding.game!.phaseId,"select",{cup:3}));
   const other=(await send(g,"poll",auth[g])).snapshot!;
   expect(other.game!.selected).toBeNull();expect(other.game).not.toHaveProperty("secret");expect(other.revision).toBe(0);
   await send(h,"command",auth[h],command(hiding.game!.phaseId,"confirm"));
   const guessing=(await send(g,"poll",auth[g])).snapshot!;
   expect(guessing.game!.history).toEqual([]);
   const resumed=await send(h,"resume",{token:auth[g].token});
   if(!resumed.reply.ok)throw Error(resumed.reply.code);
   expect(resumed.snapshot!.game!.deadline).toBe(guessing.game!.deadline);
   expect((await send(g,"poll",auth[g])).reply).toMatchObject({code:"SESSION_REPLACED"});
   const newAuth={token:auth[g].token,binding:resumed.binding};
   await send(g,"command",newAuth,command(guessing.game!.phaseId,"select",{cup:3}));
   await send(g,"command",newAuth,command(guessing.game!.phaseId,"confirm"));
   const reveal=(await send(h,"poll",auth[h])).snapshot!;
   expect(reveal.game!.history[0]).toMatchObject({found:true,hidden:3,guessed:3});
   expect(reveal.game!.lives.reduce((x,y)=>x+y)).toBe(9);
  }finally{await Promise.all(servers.map(s=>new Promise<void>(r=>s.close(()=>r()))));}
 },10000);
});
