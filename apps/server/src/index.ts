import {createMindjackServer} from "./server.ts";
const port=Number(process.env.PORT??3001),host=process.env.HOST??"127.0.0.1";
if(!Number.isInteger(port)||port<1||port>65535)throw new Error("PORT must be a valid port number");
const server=createMindjackServer();
server.http.listen(port,host,()=>console.log(`Mindjack server listening on http://${host}:${port}`));
server.http.on("error",error=>{console.error("Unable to start Mindjack server:",error.message);process.exitCode=1;void server.close();});
for(const signal of ["SIGINT","SIGTERM"] as const)process.once(signal,()=>{void server.close().then(()=>process.exit(0));});
