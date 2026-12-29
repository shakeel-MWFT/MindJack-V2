import {useEffect,useRef,useState} from "react";
import {useHttpOnlineRoom} from "./useHttpOnlineRoom";
import {io,type Socket} from "socket.io-client";
import type {ClientEvents,ServerEvents,RoomSnapshot,Reply,Session,OnlineCommand} from "@mindjack/shared";

type Connection="connecting"|"online"|"reconnecting"|"offline";
type ConnectionSocket=Socket<ServerEvents,ClientEvents>;
const KEY="mindjack-private-session-v1";
function readToken(){try{return sessionStorage.getItem(KEY);}catch{return null;}}
function saveToken(token:string|null){try{if(token)sessionStorage.setItem(KEY,token);else sessionStorage.removeItem(KEY);}catch{/* tab can still play */}}

function useSocketOnlineRoom(){
 const socketRef=useRef<ConnectionSocket|null>(null),token=useRef<string|null>(null);
 const [room,setRoom]=useState<RoomSnapshot|null>(null);
 const [connection,setConnection]=useState<Connection>("connecting");
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const [offset,setOffset]=useState(0);
 const [clock,setClock]=useState(Date.now);
 const accept=(snapshot:RoomSnapshot)=>{
  setClock(Date.now());
  setRoom(prior=>prior&&prior.code===snapshot.code&&prior.seat===snapshot.seat&&prior.revision>snapshot.revision?prior:snapshot);
  if(snapshot.status==="closed"){token.current=null;saveToken(null);}
 };
 const remember=(session:Session)=>{
  token.current=session.token;saveToken(session.token);
  setOffset(session.room.serverNow-Date.now());accept(session.room);
 };
 useEffect(()=>{
  let live=true;
  token.current=readToken();
  const socket:ConnectionSocket=io({...(import.meta.env.MODE==="vercel"?{path:"/api/socket-io/socket.io",transports:["websocket"]}:{}),autoConnect:false,reconnection:true,reconnectionDelay:500,reconnectionDelayMax:2500,timeout:5000});
  socketRef.current=socket;
  const sync=async()=>{
   if(!socket.connected)return;
   const start=Date.now();
   try{
    const reply=await socket.timeout(3000).emitWithAck("room:sync");
    if(live&&reply.ok)setOffset(reply.data-(start+Date.now())/2);
   }catch{/* keep last known offset */}
  };
  socket.on("room:state",snapshot=>{if(live)accept(snapshot);});
  socket.on("connect",async()=>{
   if(!live)return;setError("");
   if(token.current){
    setConnection("reconnecting");
    try{
     const reply=await socket.timeout(5000).emitWithAck("room:resume",token.current);
     if(!live||!socket.connected)return;
     if(reply.ok)remember(reply.data);
     else if(reply.code==="INVALID_SESSION"){token.current=null;saveToken(null);setRoom(null);setError(reply.message);}
     else{setConnection("offline");setError(reply.message+" Tap reconnect.");return;}
    }catch{if(live&&socket.connected){setConnection("offline");setError("Could not restore the session. Tap reconnect.");}return;}
   }
   if(live&&socket.connected){setConnection("online");void sync();}
  });
  socket.on("disconnect",reason=>{
   if(!live)return;setBusy(false);setConnection(reason==="io server disconnect"?"offline":"reconnecting");
   if(reason==="io server disconnect")setError("This connection was replaced or closed. Reconnect to resume.");
  });
  socket.on("connect_error",()=>{if(live){setConnection("reconnecting");setError("Cannot reach the multiplayer server. Check that it is running.");}});
  socket.connect();
  const syncTimer=window.setInterval(()=>void sync(),5000),clockTimer=window.setInterval(()=>setClock(Date.now()),100);
  return ()=>{live=false;window.clearInterval(syncTimer);window.clearInterval(clockTimer);socket.removeAllListeners();socket.disconnect();socketRef.current=null;};
 },[]);
 async function run<T>(send:(s:ConnectionSocket)=>Promise<Reply<T>>,lobby=false):Promise<T|null>{
  const socket=socketRef.current;
  if(!socket?.connected||connection!=="online"){setError("Connection lost. Please wait for reconnection.");return null;}
  if(lobby)setBusy(true);
  try{
   const reply=await send(socket);
   if(!reply.ok){setError(reply.message);return null;}
   setError("");return reply.data;
  }catch{setError("No response from server. Check your connection.");return null;}
  finally{if(lobby)setBusy(false);}
 }
 const create=async()=>{const session=await run<Session>(s=>s.timeout(5000).emitWithAck("room:create"),true);if(session)remember(session);};
 const join=async(code:string)=>{const session=await run<Session>(s=>s.timeout(5000).emitWithAck("room:join",code),true);if(session)remember(session);};
 const ready=async()=>{if(room)await run(s=>s.timeout(5000).emitWithAck("room:ready",room.matchNumber),true);};
 const command=async(action:OnlineCommand)=>{await run(s=>s.timeout(5000).emitWithAck("room:command",action));};
 const leave=async()=>{
  const socket=socketRef.current;
  if(socket?.connected){try{await socket.timeout(1500).emitWithAck("room:leave");}catch{/* disconnect grace applies */}}
  token.current=null;saveToken(null);setRoom(null);setError("");
 };
 const reconnect=()=>{setError("");setConnection("connecting");const socket=socketRef.current;if(socket){socket.disconnect();socket.connect();}};
 return {room,connection,error,busy,now:clock+offset,create,join,ready,command,leave,reconnect};
}

// Direct HTTPS requests are the Vercel default while the hosted WebSocket
// upgrade route is being validated. Local development retains Socket.IO.
export const useOnlineRoom=import.meta.env.MODE==="vercel"&&import.meta.env.VITE_VERCEL_ONLINE_TRANSPORT!=="websocket"?useHttpOnlineRoom:useSocketOnlineRoom;
