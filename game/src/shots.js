// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (the controlled striker chases the ball
// and shoots at the goal when close), so the frame is what a short game
// really looks like and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_GOAL_AWAY, EVENT_GOAL_HOME, PHASE_END, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE } from './world.js';
import { SCREEN_END, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 34;
const GOAL_LIMIT_SECONDS = 120;
const END_LIMIT_SECONDS = 240;
const SAMPLE = STEP;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Autopilot for the controlled striker: chase the ball and shoot at the
 *  far corner away from the keeper when close. The 0.45s shoot cooldown
 *  in the world keeps strikes discrete; the striker shoots whenever he is
 *  on the ball, which is what keeps the game flowing. */
export function autopilot(world) {
  const p = world.controlled;
  const b = world.ball;
  const dx = b.x - p.x;
  const dy = b.y - p.y;
  const d = Math.hypot(dx, dy) || 1;
  const close = d < 60;
  const keeper = world.keeperOf(world.away);
  const goalY = keeper && keeper.y < FIELD.height / 2 ? FIELD.height / 2 + 52 : FIELD.height / 2 - 52;
  return {
    x: dx / d,
    y: dy / d,
    sprint: d > 160,
    shoot: close,
    shootX: FIELD.width,
    shootY: goalY,
  };
}

/**
 * Set `world` to the named scene (start, play, goal or end) and return the
 * screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / SAMPLE; i += 1) world.step(SAMPLE, null, autopilot);
    world.phase = PHASE_TITLE;
    return SCREEN_TITLE;
  }
  // Start the match properly (kick-off delay included) so the staged game
  // plays exactly like a real one — same trajectory as a live match.
  world.startMatch();
  const limit = name === 'play' ? PLAY_SECONDS : name === 'goal' ? GOAL_LIMIT_SECONDS : END_LIMIT_SECONDS;
  let events = 0;
  for (let i = 0; i < limit / SAMPLE; i += 1) {
    events = world.step(SAMPLE, null, autopilot);
    if (name === 'goal' && (events & (EVENT_GOAL_HOME | EVENT_GOAL_AWAY))) break;
    if (name === 'end' && world.phase === PHASE_END) break;
    if (world.phase === PHASE_END) break;
  }
  if (name === 'goal') {
    if (world.phase === PHASE_GOAL) {
      // Let the celebration run a beat so the GOAL banner has popped in
      // (it scales from 0 at the whistle) and the confetti has spread.
      for (let i = 0; i < 0.5 / SAMPLE; i += 1) world.step(SAMPLE, null, autopilot);
      return SCREEN_GOAL;
    }
    // No goal happened in the window: nudge the ball into the net for the
    // celebration frame, then it is a real goal state.
    world.ball.x = FIELD.width - 12;
    world.ball.y = FIELD.height / 2;
    world.ball.vx = 120;
    world.ball.vy = 0;
    world.goal('home');
    return SCREEN_GOAL;
  }
  if (world.phase === PHASE_END) return SCREEN_END;
  return SCREEN_PLAY;
}
