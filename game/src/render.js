// Aurora Strikers — canvas renderer. Paints the pitch, the crowd, the
// players, the ball and every screen (title, play, goal, full time) from
// the world state, nothing else.
import { BALL, FIELD, MATCH, PLAYER, TEAMS } from './config.js';
import { PHASE_END, PHASE_GOAL, PHASE_TITLE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_END = 'end';

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.crowd = [];
    // Seeded-looking but fixed crowd: same dots every load.
    let s = 1234567;
    const rnd = () => {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      return s / 0x7fffffff;
    };
    const palette = ['#ffd23f', '#ff7a3c', '#19c2b8', '#f4f1e6', '#7c5cff', '#ff5c7a'];
    for (let i = 0; i < 520; i += 1) {
      this.crowd.push({
        x: rnd(),
        y: rnd(),
        c: palette[Math.floor(rnd() * palette.length)],
        r: 2 + rnd() * 2.4,
        ph: rnd() * Math.PI * 2,
      });
    }
  }

  resize(cssW, cssH, dpr) {
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.viewW = cssW;
    this.viewH = cssH;
  }

  draw(world, screen, time) {
    const ctx = this.ctx;
    const W = this.viewW;
    const H = this.viewH;
    const scale = Math.min(W / (FIELD.width + FIELD.margin * 2), (H - 96) / (FIELD.height + FIELD.margin * 2));
    const ox = (W - FIELD.width * scale) / 2;
    const oy = 64 + (H - 96 - FIELD.height * scale) / 2;
    const shakeX = world.shake > 0 ? (Math.random() - 0.5) * world.shake * 7 : 0;
    const shakeY = world.shake > 0 ? (Math.random() - 0.5) * world.shake * 7 : 0;

    ctx.save();
    ctx.clearRect(0, 0, W, H);
    // Night stadium backdrop.
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0b1026');
    bg.addColorStop(1, '#131a3a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    this.drawCrowd(ctx, W, H, time, ox, oy, scale);
    ctx.translate(shakeX, shakeY);
    this.drawPitch(ctx, ox, oy, scale);
    this.drawGoals(ctx, ox, oy, scale);
    this.drawPlayers(ctx, world, ox, oy, scale, time);
    this.drawBall(ctx, world, ox, oy, scale);
    this.drawParticles(ctx, world, ox, oy, scale);
    ctx.restore();

    this.drawScoreboard(ctx, world, W);
    if (screen === SCREEN_TITLE) this.drawTitle(ctx, W, H, time);
    if (screen === SCREEN_GOAL) this.drawGoalBanner(ctx, world, W, H, time);
    if (screen === SCREEN_END) this.drawFullTime(ctx, world, W, H);
    if (world.phase === 'play' && world.kickoffTimer > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = '700 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('KICK-OFF', W / 2, 108);
    }
  }

  drawCrowd(ctx, W, H, time, ox, oy, scale) {
    // Stands ring the pitch: a dark band with hundreds of tiny fans.
    ctx.fillStyle = '#1b2247';
    ctx.fillRect(0, 52, W, H - 52);
    const top = 56;
    const bottom = H - 8;
    const left = Math.max(6, ox - FIELD.margin * scale - 8);
    const right = Math.min(W - 6, ox + (FIELD.width + FIELD.margin * scale) + 8);
    for (const fan of this.crowd) {
      const bounce = Math.sin(time * 3 + fan.ph) * 1.4;
      let x;
      let y;
      if (fan.y < 0.5) {
        x = left + fan.x * (right - left);
        y = top + fan.y * 26 + bounce;
      } else {
        x = left + fan.x * (right - left);
        y = bottom - (fan.y - 0.5) * 44 + bounce;
      }
      ctx.fillStyle = fan.c;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(x, y, fan.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawPitch(ctx, ox, oy, scale) {
    const s = scale;
    // Mowing stripes.
    for (let i = 0; i < 10; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#2f9e4f' : '#2a8f47';
      ctx.fillRect(ox + (i * FIELD.width * s) / 10, oy, (FIELD.width * s) / 10 + 1, FIELD.height * s);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = FIELD.lineWidth;
    ctx.strokeRect(ox, oy, FIELD.width * s, FIELD.height * s);
    // Halfway line + centre circle + spot.
    ctx.beginPath();
    ctx.moveTo(ox + (FIELD.width / 2) * s, oy);
    ctx.lineTo(ox + (FIELD.width / 2) * s, oy + FIELD.height * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ox + (FIELD.width / 2) * s, oy + (FIELD.height / 2) * s, 62 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ox + (FIELD.width / 2) * s, oy + (FIELD.height / 2) * s, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes + arcs.
    for (const left of [true, false]) {
      const bx = left ? ox : ox + FIELD.width * s - 96 * s;
      ctx.strokeRect(bx, oy + (FIELD.height / 2 - 110) * s, 96 * s, 220 * s);
      const gx = left ? ox : ox + FIELD.width * s;
      ctx.strokeRect(left ? gx : gx - 42 * s, oy + (FIELD.height / 2 - 62) * s, 42 * s, 124 * s);
    }
    // Corner arcs.
    for (const [cx, cy, a0] of [
      [ox, oy, 0],
      [ox + FIELD.width * s, oy, Math.PI / 2],
      [ox + FIELD.width * s, oy + FIELD.height * s, Math.PI],
      [ox, oy + FIELD.height * s, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 12 * s, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }

  drawGoals(ctx, ox, oy, scale) {
    const s = scale;
    const cy = oy + (FIELD.height / 2) * s;
    const gh = FIELD.goalHalf * s;
    for (const left of [true, false]) {
      const gx = left ? ox - FIELD.goalDepth * s : ox + FIELD.width * s;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillRect(gx, cy - gh, FIELD.goalDepth * s, gh * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(gx, cy - gh, FIELD.goalDepth * s, gh * 2);
      // Net mesh.
      ctx.strokeStyle = 'rgba(20,30,60,0.5)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(gx + (i * FIELD.goalDepth * s) / 4, cy - gh);
        ctx.lineTo(gx + (i * FIELD.goalDepth * s) / 4, cy + gh);
        ctx.stroke();
      }
      for (let i = 1; i < 6; i += 1) {
        ctx.beginPath();
        ctx.moveTo(gx, cy - gh + (i * 2 * gh) / 6);
        ctx.lineTo(gx + FIELD.goalDepth * s, cy - gh + (i * 2 * gh) / 6);
        ctx.stroke();
      }
    }
  }

  drawPlayers(ctx, world, ox, oy, scale, time) {
    const s = scale;
    for (const side of [world.away, world.home]) {
      const team = TEAMS[side === world.home ? 'home' : 'away'];
      for (const p of side) {
        const x = ox + p.x * s;
        const y = oy + p.y * s;
        const r = PLAYER.radius * s;
        // Shadow.
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(x + 2, y + r * 0.7, r * 0.95, r * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
        // Body.
        ctx.fillStyle = p.role === 'keeper' ? team.keeper : team.color;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = p === world.controlled ? '#ffffff' : team.dark;
        ctx.stroke();
        // Number.
        ctx.fillStyle = p.role === 'keeper' ? '#1a1a2e' : '#ffffff';
        ctx.font = `700 ${Math.max(9, 12 * s)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(p.number), x, y + 0.5);
        // Controlled-player ring + name.
        if (p === world.controlled) {
          const pulse = 1 + Math.sin(time * 5) * 0.12;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x, y, r * 1.45 * pulse, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.font = `700 ${Math.max(10, 13 * s)}px system-ui, sans-serif`;
          ctx.fillText(p.name, x, y - r - 12);
          ctx.beginPath();
          ctx.moveTo(x, y - r - 4);
          ctx.lineTo(x - 5, y - r - 11);
          ctx.lineTo(x + 5, y - r - 11);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  }

  drawBall(ctx, world, ox, oy, scale) {
    const s = scale;
    const b = world.ball;
    const x = ox + b.x * s;
    const y = oy + b.y * s;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x + 3, y + BALL.radius * s * 0.8, BALL.radius * s, BALL.radius * s * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8f8f8';
    ctx.beginPath();
    ctx.arc(x, y, BALL.radius * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(x - 2.5 * s, y - 2 * s, 2.2 * s, 0, Math.PI * 2);
    ctx.arc(x + 3 * s, y + 1.5 * s, 2.2 * s, 0, Math.PI * 2);
    ctx.arc(x + 0.5 * s, y - 4 * s, 1.8 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  drawParticles(ctx, world, ox, oy, scale) {
    const s = scale;
    for (const pt of world.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(ox + pt.x * s, oy + pt.y * s, 3.4 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawScoreboard(ctx, world, W) {
    const ctx2 = ctx;
    const bw = 420;
    const bh = 46;
    const bx = (W - bw) / 2;
    ctx2.fillStyle = 'rgba(8,12,28,0.92)';
    roundRect(ctx2, bx, 8, bw, bh, 10);
    ctx2.fill();
    ctx2.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx2.lineWidth = 1;
    roundRect(ctx2, bx, 8, bw, bh, 10);
    ctx2.stroke();
    ctx2.textAlign = 'center';
    ctx2.textBaseline = 'middle';
    ctx2.font = '700 19px system-ui, sans-serif';
    ctx2.fillStyle = TEAMS.home.color;
    ctx2.fillText('AURORA', bx + 62, 31);
    ctx2.fillStyle = '#ffffff';
    ctx2.font = '800 24px system-ui, sans-serif';
    ctx2.fillText(`${world.scoreHome}  :  ${world.scoreAway}`, bx + bw / 2, 31);
    ctx2.fillStyle = TEAMS.away.color;
    ctx2.font = '700 19px system-ui, sans-serif';
    ctx2.fillText('EMBER', bx + bw - 62, 31);
    // Clock chip to the right of the board.
    ctx2.fillStyle = 'rgba(8,12,28,0.92)';
    roundRect(ctx2, bx + bw + 10, 8, 76, bh, 10);
    ctx2.fill();
    ctx2.fillStyle = '#ffd23f';
    ctx2.font = '800 20px system-ui, sans-serif';
    ctx2.fillText(fmtClock(world.clock), bx + bw + 48, 32);
    // Stamina bar under the board (left).
    const st = world.controlled ? world.controlled.stamina : 100;
    ctx2.fillStyle = 'rgba(8,12,28,0.8)';
    roundRect(ctx2, 12, 12, 150, 14, 7);
    ctx2.fill();
    ctx2.fillStyle = st > 30 ? '#19c2b8' : '#ff5c5c';
    roundRect(ctx2, 12, 12, 150 * (st / 100), 14, 7);
    ctx2.fill();
    ctx2.fillStyle = '#ffffff';
    ctx2.font = '600 11px system-ui, sans-serif';
    ctx2.textAlign = 'left';
    ctx2.fillText('SPRINT  (Shift)', 12, 40);
  }

  drawTitle(ctx, W, H, time) {
    ctx.fillStyle = 'rgba(6,9,22,0.72)';
    ctx.fillRect(0, 0, W, H);
    const bob = Math.sin(time * 1.6) * 6;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText('MAKE.FUN  •  BEST SOCCER GAME', W / 2, H * 0.3 - 52 + bob);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.fillText('AURORA STRIKERS', W / 2, H * 0.3 + bob);
    ctx.fillStyle = TEAMS.home.color;
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText('Aurora FC  vs  Ember United  •  5-a-side  •  2:00 on the clock', W / 2, H * 0.3 + 44 + bob);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '400 17px system-ui, sans-serif';
    ctx.fillText('You are KAI #9 — dribble, pass and shoot. First to lead at full time wins.', W / 2, H * 0.3 + 76 + bob);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText('WASD / Arrows — move      SPACE or Click — shoot      SHIFT — sprint', W / 2, H * 0.62);
    ctx.fillText('P — pause      R — restart', W / 2, H * 0.62 + 28);
    const pulse = 0.65 + Math.sin(time * 4) * 0.35;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#19c2b8';
    roundRect(ctx, W / 2 - 150, H * 0.72, 300, 52, 12);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#06231f';
    ctx.font = '800 21px system-ui, sans-serif';
    ctx.fillText('▶  KICK OFF  (Enter)', W / 2, H * 0.72 + 27);
  }

  drawGoalBanner(ctx, world, W, H, time) {
    const scorer = world.lastScorer ?? '';
    const who = world.scoreHome > world.scoreAway ? 'AURORA' : 'EMBER';
    ctx.textAlign = 'center';
    const pop = Math.min(1, (MATCH.goalCelebrateSeconds - world.goalTimer) * 4);
    ctx.save();
    ctx.translate(W / 2, H * 0.34);
    ctx.scale(pop, pop);
    ctx.fillStyle = 'rgba(8,12,28,0.85)';
    roundRect(ctx, -260, -46, 520, 108, 16);
    ctx.fill();
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    roundRect(ctx, -260, -46, 520, 108, 16);
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.font = '900 52px system-ui, sans-serif';
    ctx.fillText('GOAL!', 0, 8);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText(`${who} scores — ${scorer} finds the net`, 0, 44);
    ctx.restore();
  }

  drawFullTime(ctx, world, W, H) {
    ctx.fillStyle = 'rgba(6,9,22,0.78)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    const home = world.scoreHome;
    const away = world.scoreAway;
    const result = home > away ? 'AURORA WIN!' : away > home ? 'EMBER WIN!' : 'DRAW!';
    const color = home > away ? TEAMS.home.color : away > home ? TEAMS.away.color : '#ffd23f';
    ctx.fillStyle = color;
    ctx.font = '900 56px system-ui, sans-serif';
    ctx.fillText('FULL TIME', W / 2, H * 0.32);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.fillText(`${home}  —  ${away}`, W / 2, H * 0.32 + 64);
    ctx.fillStyle = color;
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.fillText(result, W / 2, H * 0.32 + 116);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '400 17px system-ui, sans-serif';
    ctx.fillText('Aurora FC  •  Ember United  •  2:00  •  5-a-side', W / 2, H * 0.32 + 152);
    ctx.fillStyle = '#19c2b8';
    roundRect(ctx, W / 2 - 150, H * 0.66, 300, 52, 12);
    ctx.fill();
    ctx.fillStyle = '#06231f';
    ctx.font = '800 21px system-ui, sans-serif';
    ctx.fillText('↻  PLAY AGAIN  (R)', W / 2, H * 0.66 + 27);
  }
}
