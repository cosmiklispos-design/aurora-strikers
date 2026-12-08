// Aurora Strikers — tuning constants. One place for every number the
// physics, AI and presentation agree on, so a balance tweak never has to
// hunt through the world or renderer.
export const FIELD = {
  width: 960,
  height: 600,
  margin: 46, // outfield border the crowd stands behind
  goalDepth: 30,
  goalHalf: 78, // half-height of the goal mouth
  lineWidth: 3,
};

export const MATCH = {
  durationSeconds: 120, // 2:00 on the clock
  kickoffDelaySeconds: 1.2,
  goalCelebrateSeconds: 2.2,
};

export const PLAYER = {
  radius: 15,
  accel: 1500,
  maxSpeed: 235,
  sprintMultiplier: 1.45,
  sprintDrain: 34, // stamina per second while sprinting
  sprintRegen: 22,
  kickPower: 680, // ball speed when the controlled player shoots
  passPower: 420,
  touchRadius: 26, // how close the ball must be to be dribbled
  aiMaxSpeed: 205,
  keeperMaxSpeed: 190,
};

export const BALL = {
  radius: 9,
  friction: 0.55, // velocity kept per second (exponential decay)
  maxSpeed: 900,
  stopSpeed: 6,
};

export const TEAMS = {
  home: { name: 'AURORA', short: 'AUR', color: '#19c2b8', dark: '#0d7d78', keeper: '#ffd23f' },
  away: { name: 'EMBER', short: 'EMB', color: '#ff7a3c', dark: '#c24e12', keeper: '#7c5cff' },
};

export const PLAYERS = {
  home: [
    { name: 'KAI', number: 9, role: 'striker', home: [0.62, 0.5] },
    { name: 'RIO', number: 7, role: 'winger', home: [0.55, 0.22] },
    { name: 'NIA', number: 8, role: 'mid', home: [0.45, 0.5] },
    { name: 'DARA', number: 4, role: 'defender', home: [0.3, 0.72] },
    { name: 'BIMA', number: 1, role: 'keeper', home: [0.08, 0.5] },
  ],
  away: [
    { name: 'VEX', number: 9, role: 'striker', home: [0.38, 0.5] },
    { name: 'ORO', number: 11, role: 'winger', home: [0.45, 0.78] },
    { name: 'KIP', number: 6, role: 'mid', home: [0.55, 0.5] },
    { name: 'ZANE', number: 3, role: 'defender', home: [0.7, 0.28] },
    { name: 'ROOK', number: 1, role: 'keeper', home: [0.92, 0.5] },
  ],
};

export const STEP = 1 / 60;
