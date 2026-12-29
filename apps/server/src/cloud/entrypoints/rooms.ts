import type {IncomingMessage,ServerResponse} from "node:http";
import {createRoomHttpHandler} from "../http.ts";
import {RedisRoomStore} from "../store.ts";
export default async function handler(req:IncomingMessage,res:ServerResponse){
 try{await createRoomHttpHandler(new RedisRoomStore())(req,res);}
 catch{if(!res.headersSent){res.statusCode=503;res.setHeader("Content-Type","application/json");res.setHeader("Cache-Control","no-store");res.end(JSON.stringify({reply:{ok:false,code:"STORAGE_UNAVAILABLE",message:"Room service unavailable."},snapshot:null,serverNow:Date.now()}));}}
}
