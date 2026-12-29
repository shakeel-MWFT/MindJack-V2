import type {IncomingMessage,ServerResponse} from "node:http";
import {RedisRoomStore} from "../apps/server/src/cloud/store.ts";
export default async function handler(req:IncomingMessage,res:ServerResponse){
 res.setHeader("Content-Type","application/json");res.setHeader("Cache-Control","no-store");
 if(req.method!=="GET"){res.statusCode=405;res.end(JSON.stringify({status:"method_not_allowed"}));return;}
 try{if(!await new RedisRoomStore().health())throw new Error("not ready");res.statusCode=200;res.end(JSON.stringify({status:"ok",service:"mindjack",storage:"redis"}));}
 catch{res.statusCode=503;res.end(JSON.stringify({status:"unavailable",service:"mindjack",storage:"redis"}));}
}
