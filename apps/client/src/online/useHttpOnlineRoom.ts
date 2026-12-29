import {useEffect,useRef,useState} from "react";
import type {RoomSnapshot,Reply,Session,OnlineCommand} from "@mindjack/shared";
type Connection="connecting"|"online"|"reconnecting"|"offline";
type Packet={reply:Reply<unknown>;snapshot:RoomSnapshot|null;serverNow:number;binding?:string};
const KEY="mindjack-private-session-v1";
function readToken(){try{return sessionStorage.getItem(KEY);}catch{return null;}}
function saveToken(token:string|null){try{if(token)sessionStorage.setItem(KEY,token);else sessionStorage.removeItem(KEY);}catch{/* tab can still play */}}
async function request(action:string,token:string|null,binding:string|null,value?:unknown):Promise<Packet>{
 const res=await fetch("/api/rooms",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",cache:"no-store",signal:AbortSignal.timeout(4500),body:JSON.stringify({action,token,binding,value})});
 const data=await res.json() as Packet;
 if(!data.reply||typeof data.reply.ok!=="boolean"||typeof data.serverNow!=="number")throw Error("Invalid response");
 return data;
}
/** Stateless cloud adapter: the API, not the browser, owns room state and time.
 * Polls and commands use one queue per tab, avoiding overlapping mutations. */
export function useHttpOnlineRoom(){
 const token=useRef<string|null>(null),binding=useRef<string|null>(null);
 const generation=useRef(0),running=useRef(false),pending=useRef(0),queue=useRef<Promise<void>>(Promise.resolve());
 const connectionRef=useRef<Connection>("connecting"),roomRef=useRef<RoomSnapshot|null>(null);
 const [connection,setConnectionState]=useState<Connection>("connecting"),[room,setRoom]=useState<RoomSnapshot|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[offset,setOffset]=useState(0),[clock,setClock]=useState(Date.now);
 const setConnection=(c:Connection)=>{connectionRef.current=c;setConnectionState(c);};
 const clear=()=>{token.current=null;binding.current=null;saveToken(null);roomRef.current=null;setRoom(null);};
 const accept=(p:Packet,start:number)=>{
  setClock(Date.now());setOffset(p.serverNow-(start+Date.now())/2);
  if(p.snapshot){
   const s=p.snapshot,prior=roomRef.current;
   if(!prior||prior.code!==s.code||prior.seat!==s.seat||prior.revision<=s.revision){
    roomRef.current=s;setRoom(s);
    if(s.status==="closed"){token.current=null;binding.current=null;saveToken(null);}
   }
  }
 };
 const remember=(p:Packet)=>{
  if(!p.reply.ok||!p.binding)return false;
  const session=p.reply.data as Session;
  if(!session||typeof session.token!=="string"||!session.room)return false;
  token.current=session.token;binding.current=p.binding;saveToken(session.token);
  return true;
 };
 const recover=async(g:number)=>{
  const start=Date.now();
  try{
   const p=await request(token.current?"resume":"sync",token.current,null);
   if(g!==generation.current)return;
   if(p.reply.ok){
    if(token.current&&!remember(p))throw Error("Invalid session response");
    accept(p,start);setError("");setConnection("online");
   }else if(p.reply.code==="INVALID_SESSION"){clear();setError(p.reply.message);setConnection("online");}
   else{setError(p.reply.message);setConnection("reconnecting");}
  }catch{if(g===generation.current){setConnection("reconnecting");setError("Cannot reach the multiplayer server. Retrying…");}}
 };
 const handleFailure=(p:Packet)=>{
  if(p.reply.ok)return;
  setError(p.reply.message);
  if(p.reply.code==="SESSION_REPLACED"){binding.current=null;setConnection("offline");}
  else if(p.reply.code==="RECONNECT_REQUIRED"||p.reply.code==="INVALID_SESSION"||p.reply.code==="STORAGE_UNAVAILABLE"){
   binding.current=null;setConnection("reconnecting");
  }
 };
 useEffect(()=>{
  const g=++generation.current;token.current=readToken();binding.current=null;
  let idleAt=0;
  const tick=async()=>{
   if(g!==generation.current||running.current||pending.current||connectionRef.current==="offline")return;
   running.current=true;
   try{
    if(connectionRef.current!=="online"){await recover(g);return;}
    if(!token.current||!binding.current){
     if(Date.now()-idleAt<5000)return;idleAt=Date.now();
     const start=Date.now(),p=await request("sync",null,null);
     if(g!==generation.current)return;
     if(p.reply.ok)accept(p,start);else handleFailure(p);
     return;
    }
    const start=Date.now(),p=await request("poll",token.current,binding.current);
    if(g!==generation.current)return;
    accept(p,start);
    if(!p.reply.ok)handleFailure(p);
   }catch{if(g===generation.current){setConnection("reconnecting");setError("Connection interrupted. Reconnecting…");}}
   finally{running.current=false;}
  };
  void tick();
  const poll=window.setInterval(()=>void tick(),500),display=window.setInterval(()=>setClock(Date.now()),100);
  return ()=>{generation.current++;window.clearInterval(poll);window.clearInterval(display);};
 },[]);
 async function run(action:string,value?:unknown,lobby=false){
  if(connectionRef.current!=="online"){setError("Connection lost. Please wait for reconnection.");return;}
  if(pending.current>=8){setError("Please wait for the current action.");return;}
  const g=generation.current;pending.current++;if(lobby)setBusy(true);
  const work=queue.current.then(async()=>{
   // A poll in flight must finish before a modifying request.
   while(running.current&&g===generation.current)await new Promise(r=>setTimeout(r,20));
   if(g!==generation.current||connectionRef.current!=="online")return;
   running.current=true;
   try{
    const start=Date.now(),p=await request(action,token.current,binding.current,value);
    if(g!==generation.current)return;
    if(p.reply.ok){
     if((action==="create"||action==="join")&&!remember(p))throw Error("Invalid session response");
     accept(p,start);setError("");
     if(action==="leave")clear();
    }else{accept(p,start);handleFailure(p);}
   }catch{if(g===generation.current){setError("No response from server. Reconnecting…");setConnection("reconnecting");}}
   finally{running.current=false;}
  });
  queue.current=work.catch(()=>{});
  try{await work;}finally{pending.current--;if(g===generation.current&&lobby)setBusy(false);}
 }
 const create=()=>run("create",undefined,true),join=(code:string)=>run("join",code,true);
 const ready=()=>run("ready",roomRef.current?.matchNumber,true);
 const command=(value:OnlineCommand)=>run("command",value);
 const leave=async()=>{if(token.current&&binding.current)await run("leave");clear();setError("");};
 const reconnect=()=>{setError("");binding.current=null;setConnection("reconnecting");};
 return {room,connection,error,busy,now:clock+offset,create,join,ready,command,leave,reconnect};
}
