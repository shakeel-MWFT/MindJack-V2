import {randomBytes,createHash} from "node:crypto";
import type {IncomingMessage,ServerResponse} from "node:http";
import type {Reply,RoomSnapshot,Session} from "@mindjack/shared";
import {CloudRooms} from "./rooms.ts";
import type {RoomStore} from "./store.ts";
type Request=IncomingMessage&{body?:unknown};
type Store=RoomStore&{health():Promise<boolean>;allowHttp(key:string,limit:number):Promise<boolean>};
const fail=(code:string,message:string):Reply<never>=>({ok:false,code,message});
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const MAX_BODY=8192;
// HTTP requests are serialized per client. Do not expose internal revision
// increments, which could reveal the rival's uncommitted selection activity.
const publicView=(s:RoomSnapshot|null):RoomSnapshot|null=>s?{...s,revision:0}:null;
async function body(req:Request):Promise<unknown>{
 if(req.body!==undefined){
  if(typeof req.body==="string"){if(Buffer.byteLength(req.body)>MAX_BODY)throw Error("body");return JSON.parse(req.body);}
  if(Buffer.isBuffer(req.body)){if(req.body.length>MAX_BODY)throw Error("body");return JSON.parse(req.body.toString());}
  if(Buffer.byteLength(JSON.stringify(req.body))>MAX_BODY)throw Error("body");return req.body;
 }
 const length=Number(req.headers["content-length"]??0);if(length>MAX_BODY)throw Error("body");
 const chunks:Buffer[]=[];let size=0;
 for await(const chunk of req){const b=Buffer.from(chunk);size+=b.length;if(size>MAX_BODY)throw Error("body");chunks.push(b);}
 return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
export function createRoomHttpHandler(store:Store){
 const rooms=new CloudRooms(store);
 return async function handler(req:Request,res:ServerResponse){
  const send=(status:number,reply:Reply<unknown>,snapshot:RoomSnapshot|null=null,binding?:string)=>{
   res.statusCode=status;const safeReply=binding&&reply.ok?{ok:true,data:{...(reply.data as Session),room:publicView((reply.data as Session).room)}}:reply;
   res.end(JSON.stringify({reply:safeReply,snapshot:publicView(snapshot),serverNow:Date.now(),...(binding?{binding}:{})}));
  };
  res.setHeader("Content-Type","application/json");res.setHeader("Cache-Control","no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  if(req.method!=="POST"){send(405,fail("METHOD","Use POST."));return;}
  if(!String(req.headers["content-type"]??"").toLowerCase().startsWith("application/json")){send(415,fail("BAD_REQUEST","Use JSON."));return;}
  const origin=req.headers.origin;
  if(origin){try{const u=new URL(origin);if(!["https:","http:"].includes(u.protocol)||u.host!==req.headers.host)throw Error("origin");}
   catch{send(403,fail("ORIGIN","Request origin is not allowed."));return;}}
  if(req.headers["sec-fetch-site"]==="cross-site"){send(403,fail("ORIGIN","Request origin is not allowed."));return;}
  let input:unknown;
  try{input=await body(req);}catch{send(400,fail("BAD_REQUEST","Invalid or oversized request."));return;}
  if(!object(input)||typeof input.action!=="string"){send(400,fail("BAD_REQUEST","Invalid room request."));return;}
  try{
   const action=input.action;
   const lobby=action==="create"||action==="join"||action==="resume";
   // Vercel supplies the forwarded client IP. A shared short-lived budget
   // prevents anonymous room creation or polling from exhausting Redis.
   const address=String(req.headers["x-vercel-forwarded-for"]??req.socket?.remoteAddress??"unknown").split(",")[0].trim();
   const key=createHash("sha256").update(address).digest("hex").slice(0,32);
   if(!await store.allowHttp(key+":all",180)||(lobby&&!await store.allowHttp(key+":lobby",12))){
    send(429,fail("RATE_LIMIT","Too many requests. Please wait."));return;
   }
   if(action==="sync"){if(!await store.health())throw Error("storage");send(200,{ok:true,data:Date.now()});return;}
   if(lobby){
    const binding="http:"+randomBytes(32).toString("base64url");
    const outcome=action==="create"?await rooms.create(binding):action==="join"?await rooms.join(binding,input.value):await rooms.resume(binding,input.token);
    send(200,outcome.reply,outcome.snapshot,outcome.reply.ok?binding:undefined);return;
   }
   if(!["poll","ready","command","leave"].includes(action)){send(400,fail("BAD_COMMAND","Invalid room action."));return;}
   const result=await rooms.httpAction(input.token,input.binding,action,input.value);
   send(200,result.reply,result.snapshot);
  }catch{send(503,fail("STORAGE_UNAVAILABLE","Room service temporarily unavailable. Try again."));}
 };
}
