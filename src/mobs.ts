// Stompable dungeon mobs (slimes, goblins, goblin archers): AI, block physics, stomp contacts and pixel art.
import type { DrawKit } from './draw';
import type { Level } from './level';
import type { Block, Mob, MobKind, MobOptions, Player } from './types';

const DEFAULTS: Record<MobKind, { w: number; h: number; speed: number; aggro: number; hop: number; fireRate: number; drawTime: number; arrowSpeed: number }> = {
  slime: { w: 0.9, h: 0.7, speed: 2.6, aggro: 8, hop: 1.35, fireRate: 0, drawTime: 0, arrowSpeed: 0 },
  goblin: { w: 0.85, h: 0.95, speed: 3.8, aggro: 9, hop: 0, fireRate: 0, drawTime: 0, arrowSpeed: 0 },
  archer: { w: 0.85, h: 0.95, speed: 0, aggro: 14, hop: 0, fireRate: 1.3, drawTime: 0.65, arrowSpeed: 14 },
};

export function makeMob(kind: MobKind, x: number, floorY: number, o: MobOptions = {}): Mob {
  const d = DEFAULTS[kind];
  const fireRate = o.fireRate ?? d.fireRate;
  return {
    kind, x, y: floorY - d.h, w: d.w, h: d.h, vx: 0, vy: 0, face: o.dir ?? -1, grounded: false, dead: false, deadT: 0, t: 0,
    speed: o.speed ?? d.speed, minX: o.minX ?? 0.2, maxX: o.maxX ?? 31.8, aggro: o.aggro ?? d.aggro,
    hop: o.hop ?? d.hop, hopT: 0, fireRate, drawTime: o.drawTime ?? d.drawTime, arrowSpeed: o.arrowSpeed ?? d.arrowSpeed,
    fireT: Math.max(0.7, fireRate * 0.65), drawT: 0, aim: null, edge: o.edge ?? true,
  };
}

const isSolid = (b: Block): boolean => b.solid && !b.gone && !b.hidden;
const hits = (x: number, y: number, w: number, h: number, b: Block): boolean =>
  x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + h > b.y;
const pointSolid = (L: Level, x: number, y: number): boolean =>
  L.blocks.some((b) => isSolid(b) && x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h);

function hasLOS(L: Level, x0: number, y0: number, x1: number, y1: number): boolean {
  const steps = Math.max(3, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2.5));
  for (let i = 1; i < steps; i++) {
    const k = i / steps;
    if (pointSolid(L, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k)) return false;
  }
  return true;
}

function nearestPlayer(L: Level, mx: number, my: number): Player | null {
  let best: Player | null = null;
  let bestD = Infinity;
  for (const p of L.active()) {
    const d = Math.hypot(p.x + p.w / 2 - mx, p.y + p.h / 2 - my);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

export function stepMobs(L: Level, dt: number): void {
  // Step goblin arrows stored in L.hz
  for (const h of L.hz) {
    if (!h.mobArrow) continue;
    if (h.stuck !== undefined) { if ((h.stuck -= dt) <= 0) h.gone = true; continue; }
    h.x += h.vx * dt;
    h.y += h.vy * dt;
    if (h.x < -1 || h.x > 33 || h.y < -1 || h.y > 19) { h.gone = true; continue; }
    if (pointSolid(L, h.x, h.y)) { h.live = false; h.stuck = 0.5; }
  }

  for (const m of L.mobs) {
    if (m.dead) { m.deadT += dt; continue; }
    m.t += dt;
    const cx = m.x + m.w / 2, cy = m.y + m.h / 2;
    const p = nearestPlayer(L, cx, cy);
    const dx = p ? p.x + p.w / 2 - cx : 0;
    const dy = p ? p.y + p.h / 2 - cy : 0;
    const dist = p ? Math.hypot(dx, dy) : Infinity;

    if (m.kind === 'slime') {
      if (p && dist < m.aggro && Math.abs(dy) < 4.5 && m.grounded && Math.abs(dx) > 0.2) m.face = Math.sign(dx);
      m.vx = m.face * m.speed * (m.grounded ? 0.85 : 1.15);
      if (m.grounded && m.hop > 0) {
        m.hopT += dt;
        if (m.hopT >= m.hop) { m.hopT = 0; m.vy = -10.5; m.grounded = false; }
      }
    } else if (m.kind === 'goblin') {
      const chase = p && dist < m.aggro && Math.abs(dy) < 3.5;
      if (chase && Math.abs(dx) > 0.15) m.face = Math.sign(dx);
      m.vx = m.face * m.speed * (chase ? 1.45 : 1);
    } else {
      // Goblin archer: lock aim during drawTime, then loose an arrow
      if (p && dist < m.aggro && Math.abs(dx) > 0.15 && m.drawT <= 0) m.face = Math.sign(dx);
      m.vx = m.drawT > 0 ? 0 : m.face * m.speed;
      if (m.drawT > 0) {
        m.drawT += dt;
        if (m.drawT >= m.drawTime && m.aim) {
          L.hit({ mobArrow: true, cause: 'goblinArrow', x: m.aim.x, y: m.aim.y, r: 0.2, vx: m.aim.vx, vy: m.aim.vy, rot: m.aim.rot, live: true });
          L.sound('pop');
          m.drawT = 0; m.aim = null; m.fireT = m.fireRate;
        }
      } else {
        m.fireT -= dt;
        if (m.fireT <= 0 && p && dist < m.aggro) {
          const ox = cx + m.face * 0.35, oy = m.y + 0.42;
          const tx = p.x + p.w / 2, ty = p.y + p.h / 2;
          if (hasLOS(L, ox, oy, tx, ty)) {
            const adx = tx - ox, ady = ty - oy, len = Math.hypot(adx, ady) || 1;
            m.face = Math.sign(adx) || m.face;
            m.drawT = 0.001;
            m.aim = { x: ox, y: oy, vx: (adx / len) * m.arrowSpeed, vy: (ady / len) * m.arrowSpeed, rot: Math.atan2(ady, adx) };
            L.sound('click');
          } else m.fireT = 0.25;
        }
      }
    }

    // Horizontal movement & wall/bound bounce
    const prevX = m.x;
    m.x += m.vx * dt;
    if (m.x < m.minX) { m.x = m.minX; m.face = 1; }
    else if (m.x + m.w > m.maxX) { m.x = m.maxX - m.w; m.face = -1; }
    for (const b of L.blocks) {
      if (!isSolid(b) || !hits(m.x, m.y + 0.04, m.w, m.h - 0.08, b)) continue;
      if (m.vx > 0) { m.x = b.x - m.w; m.face = -1; }
      else if (m.vx < 0) { m.x = b.x + b.w; m.face = 1; }
    }

    // Gravity & floor/ceiling resolution
    m.vy = Math.min(m.vy + 48 * dt, 24);
    m.y += m.vy * dt;
    m.grounded = false;
    for (const b of L.blocks) {
      if (!isSolid(b) || !hits(m.x + 0.04, m.y, m.w - 0.08, m.h, b)) continue;
      if (m.vy >= 0) { m.y = b.y - m.h; m.vy = 0; m.grounded = true; }
      else { m.y = b.y + b.h; m.vy = 0; }
    }

    // Turn at platform edges so patrolling mobs stay on their ledge
    if (m.grounded && m.edge && m.vx !== 0) {
      const probeX = m.vx > 0 ? m.x + m.w + 0.08 : m.x - 0.08;
      if (!pointSolid(L, probeX, m.y + m.h + 0.18)) {
        m.x = prevX;
        m.face = -m.face;
      }
    }
    if (m.y > 19) { m.dead = true; m.deadT = 1; }
  }
}

export function checkMobContacts(L: Level, p: Player): boolean {
  const g = L.g;
  const ctlJump = L.env.ctl[L.swap ? 1 - p.idx : p.idx].jump;
  for (const m of L.mobs) {
    if (m.dead) continue;
    // Slight horizontal forgiveness so grazing edges feels fair
    if (!(p.x + 0.06 < m.x + m.w && p.x + p.w - 0.06 > m.x && p.y < m.y + m.h && p.y + p.h > m.y)) continue;
    const stomp = g > 0
      ? p.vy >= -1.5 && p.y + p.h <= m.y + m.h * 0.65 + Math.max(0, p.vy) * 0.025
      : p.vy <= 1.5 && p.y >= m.y + m.h * 0.35 + Math.min(0, p.vy) * 0.025;
    if (stomp) {
      m.dead = true;
      m.deadT = 0;
      m.aim = null;
      p.y = g > 0 ? Math.min(p.y, m.y - p.h) : Math.max(p.y, m.y + m.h);
      p.vy = (ctlJump ? -17.5 : -13.5) * g;
      p.grounded = false;
      p.ground = null;
      p.airJump = true;
      L.fx(m.x + m.w / 2, m.y + m.h / 2, m.kind === 'slime' ? '#5cff8f' : '#6cb82a', 18, 7);
      L.sound('pop');
      L.sound('thud');
      L.shake(0.08, 0.08);
      return true;
    }
    L.kill(p, m.kind, m);
    return true;
  }
  return false;
}

export function drawMobs(L: Level, D: DrawKit): void {
  const { r, R, sn, TILE, PX, C } = D;
  const o = '#0c080c';

  for (const m of L.mobs) {
    if (m.dead) {
      if (m.deadT >= 0.25) continue;
      D.alpha = 1 - m.deadT / 0.25;
      const sx = sn(m.x * TILE), sy = sn((m.y + m.h) * TILE) - 4;
      R(sx - 2, sy, sn(m.w * TILE) + 4, 4, m.kind === 'slime' ? '#4ed65c' : '#5e9a32');
      D.alpha = 1;
      continue;
    }

    if (m.kind === 'slime') {
      const air = !m.grounded;
      const pulse = air ? (m.vy < 0 ? 1 : -1) : Math.sin(m.t * 6) > 0.2 ? 1 : 0;
      const w = air ? 11 : 14 - pulse, h = air ? 12 : 9 + pulse;
      D.at(m.x + m.w / 2, m.y + m.h, () => {
        const l = -Math.round(w / 2), t = -h;
        // Dome outline + body
        r(l + 1, t - 1, w - 2, 1, o); r(l, t, w, 1, o); r(l - 1, t + 1, w + 2, h - 1, o); r(l, 0, w, 1, o);
        r(l, t + 1, w, h - 1, '#247a38');
        r(l + 1, t, w - 2, h - 2, '#4ed65c');
        r(l + 2, t + 1, Math.max(2, Math.round(w * 0.35)), 2, '#a8ff8a');
        r(l + 2, t + 3, 1, 2, '#a8ff8a');
        // Angry eyes looking toward face
        const ex = m.face > 0 ? 1 : -1;
        r(l + 3 + ex, t + 4, 2, 2, o); r(l + w - 5 + ex, t + 4, 2, 2, o);
        r(l + 3 + ex, t + 3, 2, 1, '#184d24'); r(l + w - 5 + ex, t + 3, 2, 1, '#184d24');
      });
      continue;
    }

    const isArcher = m.kind === 'archer';
    // Archer aim telegraph: red dotted line from bow until first solid block
    if (isArcher && m.drawT > 0 && m.aim) {
      const { x: ox, y: oy, vx, vy } = m.aim;
      const spd = Math.hypot(vx, vy) || 1, ux = vx / spd, uy = vy / spd;
      const blink = D.calm || Math.floor(L.t * 18) % 2 === 0;
      if (blink) {
        for (let d = 0.5; d < m.aggro + 2; d += 0.55) {
          const px = ox + ux * d, py = oy + uy * d;
          if (px < 0 || px > 32 || py < 0 || py > 18 || pointSolid(L, px, py)) break;
          R(sn(px * TILE) - 2, sn(py * TILE) - 2, 4, 4, C.danger);
        }
      }
    }

    // Goblin / Goblin Archer (drawn facing right; flipped when face < 0)
    const step = m.grounded && Math.abs(m.vx) > 0.5 ? Math.floor(m.t * 11) % 2 : 0;
    const bob = step ? -1 : 0;
    D.at(m.x + m.w / 2, m.y + m.h, () => {
      const l = -6, t = -14 + bob;
      // Quiver behind archer
      if (isArcher) { r(l - 2, t + 5, 3, 6, o); r(l - 1, t + 6, 2, 4, '#8a5a2b'); r(l - 1, t + 4, 2, 2, '#e8dcc0'); }
      // Pointed ears
      r(l - 3, t + 2, 3, 2, o); r(l - 2, t + 2, 2, 1, '#6cb82a');
      r(l + 11, t + 2, 3, 2, o); r(l + 11, t + 2, 2, 1, '#6cb82a');
      // Head + body outline
      r(l - 1, t, 13, 13, o);
      // Green goblin head
      r(l, t + 1, 11, 5, '#4f8a2a'); r(l + 1, t + 1, 9, 3, '#6cb82a');
      // Archer hood
      if (isArcher) { r(l - 1, t, 12, 3, '#4a1418'); r(l, t, 10, 2, '#7a242c'); r(l - 1, t + 2, 3, 4, '#4a1418'); }
      // Glowing yellow eyes
      r(l + 4, t + 3, 2, 2, '#ffe27a'); r(l + 8, t + 3, 2, 2, '#ffe27a');
      r(l + 5, t + 3, 1, 2, o); r(l + 9, t + 3, 1, 2, o);
      // Tunic & belt
      r(l, t + 6, 11, 6, isArcher ? '#5a2228' : '#5a3820');
      r(l + 1, t + 6, 9, 2, isArcher ? '#7a2e36' : '#7a4e2c');
      r(l, t + 10, 11, 1, '#2a180c');
      // Feet
      r(l + 1 + step * 2, -2, 3, 2, o); r(l + 7 - step * 2, -2, 3, 2, o);
      // Weapon: dagger for goblin, bow + arrow for archer
      if (isArcher) {
        r(l + 11, t + 4, 2, 7, '#6b4222'); r(l + 12, t + 5, 1, 5, '#9a6838');
        r(l + 10, t + 5, 1, 5, '#d8ccb0');
        if (m.drawT > 0) {
          r(l + 9, t + 7, 5, 1, '#e8dcc0');
          r(l + 14, t + 6, 2, 3, C.danger);
        }
      } else {
        r(l + 11, t + 8, 2, 2, '#6b4222');
        r(l + 12, t + 6, 3, 2, '#c8c4d0');
        r(l + 14, t + 5, 2, 1, '#ffffff');
      }
    }, m.face < 0);
  }

  // Draw goblin arrows
  for (const h of L.hz) {
    if (!h.mobArrow || h.gone) continue;
    const x = sn(h.x * TILE), y = sn(h.y * TILE), c = Math.cos(h.rot), s = Math.sin(h.rot);
    for (let i = -5; i <= 3; i++) {
      R(sn(x + c * i * PX) - 1, sn(y + s * i * PX) - 1, 4, 4, i >= 2 ? C.danger : i <= -4 ? '#e8dcc0' : '#8a5a2b');
    }
  }
}
