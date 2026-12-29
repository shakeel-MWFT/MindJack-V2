import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./base.css";
import Prototype25D, { PassAndPlay } from "./game/Prototype25D";
import MainMenu from "./menu/MainMenu";
import OnlineRoom from "./online/OnlineRoom";

function App() {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  if(path === "/play/private")return <OnlineRoom/>;
  if(path === "/play/pass")return <PassAndPlay/>;
  return path === "/prototype-25d" || path === "/play/ai" ? <Prototype25D/> : <MainMenu/>;
}

createRoot(document.getElementById("root")!).render(<StrictMode><App/></StrictMode>);
