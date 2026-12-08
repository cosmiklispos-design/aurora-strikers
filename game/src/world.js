// Aurora Strikers — the match simulation. Pure state + step: no DOM, no
// canvas, so the headless sim, the screenshot autopilot and the live game
// all run the exact same rules.
import { BALL, FIELD, MATCH, PLAYER, PLAYERS, STEP, TEAMS } from './config.js';
import { makeRng } from './random.js';

export const EVENT_GOAL_HOME = 1;
export const EVENT_GOAL_AWAY = 2;
export const EVENT_FULL_TIME = 4;
export const EVENT_KICK = 8;
export const EVENT_WHISTLE = 16;

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_END = 'end';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function makeSide(teamKey, defs, attackRight) {
  return defs.map((d) => ({
    name: d.name,
    number: d.number,
    role: d.role,
    team: teamKey,
    x: d.home[0] * FIELD.width,
    y: d.home[1] * FIELD.height,
    homeX: d.home[0] * FIELD.width,
    homeY: d.home[1] * FIELD.height,
    vx: 0,
    vy: 0,
    stamina: 100,
    attackRight,
    hasBall: false,
  }));
}

export class World {
  constructor(seed = 1) {
    this.rng = makeRng(seed);
    this.seed = seed;
    this.reset();
  }

  reset() {
    this.phase = PHASE_TITLE;
    this.clock = MATCH.durationSeconds;
    this.scoreHome = 0;
    this.scoreAway = 0;
    this.kickoffTimer = 0;
    this.goalTimer = 0;
    this.lastScorer = null;
    this.shotsHome = 0;
    this.shotsAway = 0;
    this.ball = { x: FIELD.width / 2, y: FIELD.height / 2, vx: 0, vy: 0, lastTouch: null };
    this.home = makeSide('home', PLAYERS.home, true);
    this.away = makeSide('away', PLAYERS.away, false);
    this.controlled = this.home[0]; // Kai, the #9 striker
    this.particles = [];
    this.shake = 0;
    this.shootCooldown = 0;
    this.formations();
  }

  formations() {
    for (const p of [...this.home, ...this.away]) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.vx = 0;
      p.vy = 0;
    }
    this.ball.x = FIELD.width / 2;
    this.ball.y = FIELD.height / 2;
    this.ball.vx = 0;
    this.ball.vy = 0;
  }

  kickoff() {
    this.formations();
    this.phase = PHASE_PLAY;
    this.kickoffTimer = 0;
  }

  startMatch() {
    this.reset();
    this.phase = PHASE_PLAY;
    this.kickoffTimer = MATCH.kickoffDelaySeconds;
  }

  get state() {
    return this;
  }

  nearestToBall(side) {
    let best = null;
    let bestD = Infinity;
    for (const p of side) {
      if (p.role === 'keeper') continue;
      const d = dist2(p.x, p.y, this.ball.x, this.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  keeperOf(side) {
    return side.find((p) => p.role === 'keeper');
  }

  // Move one AI player toward a target point, capped at its top speed.
  chase(p, tx, ty, dt, maxSpeed) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) {
      p.vx *= 0.8;
      p.vy *= 0.8;
      return;
    }
    const want = Math.min(maxSpeed, d * 6);
    p.vx += (dx / d) * PLAYER.accel * dt;
    p.vy += (dy / d) * PLAYER.accel * dt;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > want) {
      p.vx = (p.vx / sp) * want;
      p.vy = (p.vy / sp) * want;
    }
  }

  // Simple, believable team AI: the closest outfielder chases the ball,
  // the keeper guards the line, everyone else holds a shifted home spot.
  runAi(dt) {
    const ballGoingRight = this.ball.vx > 40;
    for (const side of [this.home, this.away]) {
      const attackRight = side === this.home;
      const chaser = this.nearestToBall(side);
      const keeper = this.keeperOf(side);
      const goalX = attackRight ? FIELD.width : 0;
      for (const p of side) {
        if (p === this.controlled && this.phase === PHASE_PLAY) continue;
        if (p.role === 'keeper') {
          const guardX = attackRight ? 46 : FIELD.width - 46;
          const ty = clamp(this.ball.y, FIELD.height / 2 - 90, FIELD.height / 2 + 90);
          const ballNear = dist2(p.x, p.y, this.ball.x, this.ball.y) < 190 * 190;
          // A keeper commits to a loose ball, but a shot in flight (fast ball)
          // is already past him — he holds his line instead of chasing it.
          const ballSpeed = Math.hypot(this.ball.vx, this.ball.vy);
          if (ballNear && ballSpeed < 320) this.chase(p, this.ball.x, this.ball.y, dt, PLAYER.keeperMaxSpeed);
          else this.chase(p, guardX, ty, dt, PLAYER.keeperMaxSpeed * 0.7);
          continue;
        }
        if (p === chaser) {
          // Intercept a step ahead of the ball.
          this.chase(p, this.ball.x + this.ball.vx * 0.18, this.ball.y + this.ball.vy * 0.18, dt, PLAYER.aiMaxSpeed);
        } else {
          // Shift home spot toward the ball a little, like a real shape.
          const shift = attackRight === ballGoingRight ? 46 : -30;
          const hx = clamp(p.homeX + (attackRight ? shift : -shift), 30, FIELD.width - 30);
          const hy = clamp(p.homeY + (this.ball.y - FIELD.height / 2) * 0.22, 30, FIELD.height - 30);
          this.chase(p, hx, hy, dt, PLAYER.aiMaxSpeed * 0.62);
        }
      }
      // Keeper never leaves the box by more than a step.
      void goalX;
    }
  }

  // The controlled player's input: {x, y} move vector (-1..1), sprint bool,
  // shoot bool, shootX/shootY aim point (defaults to the opponent goal).
  applyInput(input, dt) {
    const p = this.controlled;
    if (!p || this.phase !== PHASE_PLAY) return 0;
    let events = 0;
    const sprinting = input.sprint && p.stamina > 1 && (input.x !== 0 || input.y !== 0);
    if (sprinting) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
    else p.stamina = Math.min(100, p.stamina + PLAYER.sprintRegen * dt);
    const top = PLAYER.maxSpeed * (sprinting ? PLAYER.sprintMultiplier : 1);
    p.vx += input.x * PLAYER.accel * dt;
    p.vy += input.y * PLAYER.accel * dt;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > top) {
      p.vx = (p.vx / sp) * top;
      p.vy = (p.vy / sp) * top;
    }
    if (input.shoot && this.shootCooldown <= 0) {
      const d = dist2(p.x, p.y, this.ball.x, this.ball.y);
      // Kick range is generous on purpose: a striker standing on the ball's
      // home side (about one body behind it) must be able to strike it.
      if (d < PLAYER.touchRadius * PLAYER.touchRadius * 3) {
        const ax = input.shootX ?? (p.team === 'home' ? FIELD.width : 0);
        const ay = input.shootY ?? FIELD.height / 2;
        const dx = ax - this.ball.x;
        const dy = ay - this.ball.y;
        const len = Math.hypot(dx, dy) || 1;
        const power = PLAYER.kickPower * (sprinting ? 1.12 : 1);
        this.ball.vx = (dx / len) * power;
        this.ball.vy = (dy / len) * power;
        this.ball.lastTouch = p;
        this.shootCooldown = 0.45; // one clean strike, then the foot must reset
        if (p.team === 'home') this.shotsHome += 1;
        else this.shotsAway += 1;
        this.burst(this.ball.x, this.ball.y, 8, '#ffffff');
        events |= EVENT_KICK;
      }
    }
    return events;
  }

  burst(x, y, n, color) {
    for (let i = 0; i < n; i += 1) {
      const a = this.rng() * Math.PI * 2;
      const s = 60 + this.rng() * 160;
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5, max: 0.5, color });
    }
  }

  step(dt, input, autopilot) {
    let events = 0;
    if (this.phase === PHASE_GOAL) {
      this.goalTimer -= dt;
      this.updateParticles(dt);
      if (this.goalTimer <= 0) {
        if (this.clock <= 0) {
          this.phase = PHASE_END;
          events |= EVENT_WHISTLE;
        } else {
          this.kickoff();
        }
      }
      return events;
    }
    if (this.phase === PHASE_END || this.phase === PHASE_TITLE) {
      this.updateParticles(dt);
      return events;
    }
    if (this.kickoffTimer > 0) {
      this.kickoffTimer -= dt;
      this.runAi(dt);
      this.movePlayers(dt);
      return events;
    }

    // Clock.
    this.clock -= dt;
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
    if (this.clock <= 0) {
      this.clock = 0;
      // A goal scored on the whistle still counts; otherwise full time.
      if (this.phase === PHASE_PLAY) {
        this.phase = PHASE_END;
        events |= EVENT_WHISTLE;
        this.updateParticles(dt);
        return events;
      }
    }

    const ctl = autopilot ? autopilot(this) : input;
    if (autopilot) events |= this.applyInput(ctl, dt);
    else events |= this.applyInput(input ?? { x: 0, y: 0, sprint: false, shoot: false }, dt);
    this.runAi(dt);
    this.movePlayers(dt);
    events |= this.moveBall(dt);
    this.updateParticles(dt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 3);
    return events;
  }

  // Cap the ball speed: kicks and dribble pushes must never stack past it.
  capBall() {
    const b = this.ball;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > BALL.maxSpeed) {
      b.vx = (b.vx / sp) * BALL.maxSpeed;
      b.vy = (b.vy / sp) * BALL.maxSpeed;
    }
  }

  movePlayers(dt) {
    for (const p of [...this.home, ...this.away]) {
      p.x = clamp(p.x + p.vx * dt, PLAYER.radius, FIELD.width - PLAYER.radius);
      p.y = clamp(p.y + p.vy * dt, PLAYER.radius, FIELD.height - PLAYER.radius);
      p.vx *= 0.82;
      p.vy *= 0.82;
      // Players push the ball when they run into it (dribbling).
      const d2 = dist2(p.x, p.y, this.ball.x, this.ball.y);
      const min = PLAYER.radius + BALL.radius;
      if (d2 < min * min && d2 > 0.01) {
        const d = Math.sqrt(d2);
        const nx = (this.ball.x - p.x) / d;
        const ny = (this.ball.y - p.y) / d;
        this.ball.x = p.x + nx * min;
        this.ball.y = p.y + ny * min;
        // A body push never carries the ball across the line on its own:
        // a walk-in (keeper included) cannot become a goal. Only a shot's
        // momentum, resolved in moveBall, can cross it.
        this.ball.x = clamp(this.ball.x, BALL.radius, FIELD.width - BALL.radius);
        this.ball.y = clamp(this.ball.y, BALL.radius, FIELD.height - BALL.radius);
        // A push into a wall reflects off it: a ball pinned in a corner
        // squirts back out along the wall instead of deadlocking there.
        let px = nx;
        let py = ny;
        if (this.ball.x <= BALL.radius + 1 && px < 0) px = -px;
        if (this.ball.x >= FIELD.width - BALL.radius - 1 && px > 0) px = -px;
        if (this.ball.y <= BALL.radius + 1 && py < 0) py = -py;
        if (this.ball.y >= FIELD.height - BALL.radius - 1 && py > 0) py = -py;
        const push = Math.hypot(p.vx, p.vy) * 0.9 + 40;
        this.ball.vx += px * push * 0.4;
        this.ball.vy += py * push * 0.4;
        this.ball.lastTouch = p;
      }
    }
    this.capBall();
  }

  moveBall(dt) {
    const b = this.ball;
    this.capBall();
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const decay = Math.exp(-BALL.friction * dt * 2.2);
    b.vx *= decay;
    b.vy *= decay;
    if (Math.hypot(b.vx, b.vy) < BALL.stopSpeed) {
      b.vx = 0;
      b.vy = 0;
    }
    let events = 0;
    const inMouth = Math.abs(b.y - FIELD.height / 2) < FIELD.goalHalf - BALL.radius;
    // Left / right walls: goal mouth lets the ball through, posts bounce it.
    if (b.x < BALL.radius) {
      if (inMouth && b.vx < 0) return this.goal('away');
      b.x = BALL.radius;
      b.vx = Math.abs(b.vx) * 0.72;
    } else if (b.x > FIELD.width - BALL.radius) {
      if (inMouth && b.vx > 0) return this.goal('home');
      b.x = FIELD.width - BALL.radius;
      b.vx = -Math.abs(b.vx) * 0.72;
    }
    if (b.y < BALL.radius) {
      b.y = BALL.radius;
      b.vy = Math.abs(b.vy) * 0.72;
    } else if (b.y > FIELD.height - BALL.radius) {
      b.y = FIELD.height - BALL.radius;
      b.vy = -Math.abs(b.vy) * 0.72;
    }
    // Goal posts: small circles at the mouth corners bounce the ball.
    for (const py of [FIELD.height / 2 - FIELD.goalHalf, FIELD.height / 2 + FIELD.goalHalf]) {
      for (const px of [0, FIELD.width]) {
        const d2 = dist2(b.x, b.y, px, py);
        const min = BALL.radius + 5;
        if (d2 < min * min && d2 > 0.01) {
          const d = Math.sqrt(d2);
          const nx = (b.x - px) / d;
          const ny = (b.y - py) / d;
          b.x = px + nx * min;
          b.y = py + ny * min;
          const dot = b.vx * nx + b.vy * ny;
          if (dot < 0) {
            b.vx -= 2 * dot * nx;
            b.vy -= 2 * dot * ny;
            b.vx *= 0.8;
            b.vy *= 0.8;
          }
        }
      }
    }
    return events;
  }

  goal(team) {
    if (team === 'home') {
      this.scoreHome += 1;
      this.lastScorer = this.ball.lastTouch?.name ?? 'KAI';
    } else {
      this.scoreAway += 1;
      this.lastScorer = this.ball.lastTouch?.name ?? 'VEX';
    }
    this.phase = PHASE_GOAL;
    this.goalTimer = MATCH.goalCelebrateSeconds;
    this.shake = 1;
    const gx = team === 'home' ? FIELD.width - 30 : 30;
    this.burst(gx, FIELD.height / 2, 46, team === 'home' ? '#19c2b8' : '#ff7a3c');
    this.burst(gx, FIELD.height / 2, 26, '#ffd23f');
    return team === 'home' ? EVENT_GOAL_HOME : EVENT_GOAL_AWAY;
  }

  updateParticles(dt) {
    for (const pt of this.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.92;
      pt.vy *= 0.92;
      pt.life -= dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
  }
}
