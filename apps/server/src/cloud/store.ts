// One atomic Redis key per room. CAS covers state, presence and session bindings.
export interface RoomStore {
 read(code:string):Promise<string|null>;
 compareAndSet(code:string,previous:string|null,next:string|null):Promise<boolean>;
}
const CAS=`local current = redis.call('GET', KEYS[1])
if ARGV[1] == '0' then
 if current then return 0 end
elseif current ~= ARGV[2] then return 0 end
if ARGV[3] == '0' then redis.call('DEL', KEYS[1])
else redis.call('SET', KEYS[1], ARGV[4], 'EX', 1200) end
return 1`;
export class RedisRoomStore implements RoomStore {
 private readonly url:string;private readonly token:string;private readonly prefix:string;private readonly request:typeof fetch;
 constructor(env:NodeJS.ProcessEnv=process.env,request:typeof fetch=fetch){
  this.request=request;
  const url=env.UPSTASH_REDIS_REST_URL,token=env.UPSTASH_REDIS_REST_TOKEN;
  if(!url||!token)throw new Error("Redis configuration missing");
  const parsed=new URL(url);if(parsed.protocol!=="https:")throw new Error("Redis REST requires HTTPS");
  this.url=url.replace(/\/$/,"");this.token=token;
  const namespace=env.MINDJACK_ROOM_NAMESPACE??(env.VERCEL_ENV==="production"?"production":"preview");
  if(!/^[a-zA-Z0-9_-]{1,80}$/.test(namespace))throw new Error("Invalid room namespace");
  this.prefix="mindjack:v206a:"+namespace+":";
 }
 private async execute(command:(string|number)[]):Promise<unknown>{
  const response=await this.request(this.url,{method:"POST",headers:{Authorization:"Bearer "+this.token,"Content-Type":"application/json"},body:JSON.stringify(command),cache:"no-store",signal:AbortSignal.timeout(2500)});
  if(!response.ok)throw new Error("Room storage unavailable");
  const body=await response.json() as {result?:unknown;error?:unknown};
  if(body.error||!("result" in body))throw new Error("Room storage failed");
  return body.result;
 }
 async read(code:string){const v=await this.execute(["GET",this.prefix+code]);if(v!==null&&typeof v!=="string")throw new Error("Invalid room record");return v;}
 async compareAndSet(code:string,previous:string|null,next:string|null){
  const result=await this.execute(["EVAL",CAS,1,this.prefix+code,previous===null?"0":"1",previous??"",next===null?"0":"1",next??""]);
  return result===1;
 }
 /** Fixed-window IP budget shared across instances. The caller hashes IPs
  * before constructing a key. No raw IP is stored. */
 async allowHttp(key:string,limit:number){
  const script="local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],10) end; if n<=tonumber(ARGV[1]) then return 1 else return 0 end";
  return (await this.execute(["EVAL",script,1,this.prefix+"http-rate:"+key,limit]))===1;
 }
 async health(){return await this.execute(["PING"])==="PONG";}
}
