// Vercel WebSocket Function. The platform removes the function path prefix
// before dispatching to Socket.IO, which listens on /socket.io.
import {createCloudSocketServer} from "../server.ts";
import {RedisRoomStore} from "../store.ts";
export default createCloudSocketServer(new RedisRoomStore()).http;
