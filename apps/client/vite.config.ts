import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// Both transports remain same-origin from the browser's perspective.
const proxy={"/socket.io":{target:"http://127.0.0.1:3001",ws:true,changeOrigin:false},
 "/health":{target:"http://127.0.0.1:3001",changeOrigin:false}};
export default defineConfig({plugins:[react()],server:{proxy},preview:{proxy}});
