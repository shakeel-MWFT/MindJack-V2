// Vercel WebSocket Function. The platform removes the function path prefix
// before dispatching to Socket.IO, which listens on /socket.io.
import {createCloudSocketServer} from "../apps/server/src/cloud/server.ts";
import {RedisRoomStore} from "../apps/server/src/cloud/store.ts";
export default createCloudSocketServer(new RedisRoomStore()).http;
