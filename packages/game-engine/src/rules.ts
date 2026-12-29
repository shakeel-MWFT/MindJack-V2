/** Mindjack MVP rules — single source of truth across all modes. */
export const MVP_RULES = Object.freeze({
  startingLives: 5,
  turnMs: 15_000,
  revealMs: 3_000,
  pointsPerRound: 1,
  levels: Object.freeze([
    Object.freeze({ cups: 5, hidesPerPlayer: 7 }),
    Object.freeze({ cups: 3, hidesPerPlayer: 5 }),
    Object.freeze({ cups: 2, hidesPerPlayer: 3 }),
  ]),
});
export const TOTAL_ROUNDS = MVP_RULES.levels.reduce((sum,level)=>sum+2*level.hidesPerPlayer,0);
export const MAX_CUPS = Math.max(...MVP_RULES.levels.map(level=>level.cups));
export function levelConfig(levelIndex:number) {
  const config=MVP_RULES.levels[levelIndex];
  if (!config) throw new RangeError("Unknown level");
  return config;
}
export function roundsInLevel(levelIndex:number) {return levelConfig(levelIndex).hidesPerPlayer*2;}
