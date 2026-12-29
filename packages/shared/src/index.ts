// Transport-neutral types. No Firebase or socket dependencies in the foundation.
export type GameMode = "ranked" | "private-room" | "pass-and-play" | "versus-ai";
export type MenuDestination = GameMode | "leaderboard" | "profile" | "settings";
export * from "./online.ts";
