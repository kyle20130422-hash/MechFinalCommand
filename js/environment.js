import { GAME_WIDTH, GAME_HEIGHT } from './config.js';
import { game, boss, player, world } from './state.js';
import { createShockwave, createWarningExplosion, spawnParticles } from './effects.js';
import { playerHit, instantKill, collectPickup } from './combat.js';

function createGravityWell(x, y, color = '#9c73c7') {
  world.gravityWells.push({ x, y, radius: 18, maxRadius: 125, life: 180, strength: 1.7, damage: 1, hitPlayer: false, color });
  spawnParticles(x, y, color, 34, 6);
}


function distanceToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq <= 0.0001) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lengthSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function updateSniperBeams() {
  for (let i = world.sniperBeams.length - 1; i >= 0; i--) {
    const beam = world.sniperBeams[i];
    if (beam.warningFrames > 0) {
      beam.warningFrames--;
      continue;
    }
    beam.active = true;
    if (!beam.hit && !player.isDashing && player.invincibleTimer <= 0 && distanceToSegment(player.x, player.y, beam.x1, beam.y1, beam.x2, beam.y2) <= beam.width / 2 + player.radius) {
      beam.hit = true;
      playerHit();
      if (game.state === 'GAMEOVER') return;
    }
    beam.activeFrames--;
    if (beam.activeFrames <= 0) world.sniperBeams.splice(i, 1);
  }
}

function updateEnergyWalls() {
  for (let i = world.energyWalls.length - 1; i >= 0; i--) {
    const wall = world.energyWalls[i];
    if (wall.warningFrames > 0) {
      wall.warningFrames--;
      continue;
    }
    wall.activeFrames--;
    const overlaps = player.x + player.radius > wall.x && player.x - player.radius < wall.x + wall.width &&
      player.y + player.radius > wall.y && player.y - player.radius < wall.y + wall.height;
    if (overlaps && !wall.hitPlayer && !player.isDashing && player.invincibleTimer <= 0) {
      wall.hitPlayer = true;
      playerHit();
      if (game.state === 'GAMEOVER') return;
    }
    if (wall.activeFrames <= 0) world.energyWalls.splice(i, 1);
  }
}

function updateEnemyBullets() {
  for (let i = world.enemyBullets.length - 1; i >= 0; i--) {
    const bullet = world.enemyBullets[i];
    bullet.age = (bullet.age ?? 0) + 1;

    if (bullet.homing) {
      const angle = Math.atan2(player.y - bullet.y, player.x - bullet.x);
      bullet.vx += Math.cos(angle) * 0.12;
      bullet.vy += Math.sin(angle) * 0.12;
      const speed = Math.hypot(bullet.vx, bullet.vy);
      if (speed > 7) {
        bullet.vx = bullet.vx / speed * 7;
        bullet.vy = bullet.vy / speed * 7;
      }
    }

    bullet.x += bullet.vx;
    bullet.y += bullet.vy;

    const outOfBounds = bullet.x < 0 || bullet.x > GAME_WIDTH || bullet.y < 0 || bullet.y > GAME_HEIGHT;
    const expiredBlackHole = bullet.blackHole && bullet.age >= (bullet.maxAge ?? 115);
    if (outOfBounds || expiredBlackHole) {
      if (bullet.wallWave && outOfBounds) {
        const x = Math.max(0, Math.min(GAME_WIDTH, bullet.x));
        const y = Math.max(0, Math.min(GAME_HEIGHT, bullet.y));
        createShockwave(x, y, { maxRadius: 285, speed: 5.4, width: 12, color: bullet.waveColor ?? '#e8caff' });
        spawnParticles(x, y, bullet.waveColor ?? '#e8caff', 12, 4);
      }
      if (bullet.blackHole) createGravityWell(Math.max(0, Math.min(GAME_WIDTH, bullet.x)), Math.max(0, Math.min(GAME_HEIGHT, bullet.y)), '#9c73c7');
      world.enemyBullets.splice(i, 1);
      continue;
    }

    const collisionDistance = bullet.radius + player.radius;
    if (!player.isDashing && player.invincibleTimer <= 0 && Math.hypot(bullet.x - player.x, bullet.y - player.y) < collisionDistance) {
      world.enemyBullets.splice(i, 1);
      if (bullet.oneShot) {
        instantKill();
      } else {
        if (bullet.lifeSteal && boss.active) {
          boss.hp = Math.min(boss.maxHp, boss.hp + bullet.lifeSteal);
          spawnParticles(boss.x, boss.y, '#e34870', 12, 4);
        }
        if (bullet.blackHole) createGravityWell(bullet.x, bullet.y, '#9c73c7');
        playerHit();
      }
      if (game.state === 'GAMEOVER') return;
      break; // playerHit 可能清空整批敵方子彈，避免下一輪讀取已刪除的項目。
    }
  }
}

function updateEnemyAxes() {
  for (let i = world.axes.length - 1; i >= 0; i--) {
    const axe = world.axes[i];
    axe.x += axe.vx;
    axe.y += axe.vy;
    if (axe.returnTimer > 0) {
      axe.returnTimer--;
      if (axe.returnTimer <= 0) {
        const angle = Math.atan2(boss.y - axe.y, boss.x - axe.x);
        axe.vx = Math.cos(angle) * 9;
        axe.vy = Math.sin(angle) * 9;
      }
    }
    if (!player.isDashing && player.invincibleTimer <= 0 && Math.hypot(axe.x - player.x, axe.y - player.y) < axe.radius + player.radius) {
      playerHit();
      if (game.state === 'GAMEOVER') return;
      break; // playerHit 可能清空飛斧陣列。
    }
    if (axe.returnTimer <= 0 && Math.hypot(axe.x - boss.x, axe.y - boss.y) < boss.radius + 10) world.axes.splice(i, 1);
  }
}

function updateMinions() {
  for (let i = world.minions.length - 1; i >= 0; i--) {
    const minion = world.minions[i];
    if (minion.moveSpeed > 0) {
      const angle = Math.atan2(player.y - minion.y, player.x - minion.x);
      minion.x += Math.cos(angle) * minion.moveSpeed;
      minion.y += Math.sin(angle) * minion.moveSpeed;
    }

    if (minion.explosive) {
      minion.fuse--;
      if (Math.hypot(minion.x - player.x, minion.y - player.y) < minion.radius + player.visualRadius + 6 || minion.fuse <= 0) {
        createWarningExplosion(minion.x, minion.y, { warningFrames: 18, maxRadius: 100, color: '#ff8a24', source: 'minion' });
        spawnParticles(minion.x, minion.y, '#ff8a24', 16, 5);
        world.minions.splice(i, 1);
        continue;
      }
    } else if (minion.type === 'motherDrone') {
      minion.attackTimer--;
      if (minion.attackTimer <= 0) {
        const angle = Math.atan2(player.y - minion.y, player.x - minion.x) * 180 / Math.PI;
        const radians = angle * Math.PI / 180;
        world.enemyBullets.push({ x: minion.x, y: minion.y, vx: Math.cos(radians) * 4.2, vy: Math.sin(radians) * 4.2, radius: 5, color: '#d18aff', age: 0 });
        minion.attackTimer = 100;
      }
    }

    if ((minion.explosive || minion.type === 'motherDrone') && Math.hypot(minion.x - player.x, minion.y - player.y) < minion.radius + player.radius && !player.isDashing && player.invincibleTimer <= 0) {
      if (minion.explosive) {
        createWarningExplosion(minion.x, minion.y, { warningFrames: 12, maxRadius: 100, color: '#ff8a24', source: 'minion' });
      } else {
        playerHit();
      }
      spawnParticles(minion.x, minion.y, minion.color ?? '#3a3', 12);
      world.minions.splice(i, 1);
      if (game.state === 'GAMEOVER') return;
    }
  }
}

function updateBombs() {
  for (let i = world.bombs.length - 1; i >= 0; i--) {
    const bomb = world.bombs[i];
    if (bomb.state === 'WARN') {
      bomb.timer--;
      if (bomb.timer <= 0) {
        bomb.state = 'EXPLODE';
        bomb.timer = 16;
        spawnParticles(bomb.x, bomb.y, bomb.color ?? '#ff5500', 32, 7);
      }
    } else {
      bomb.radius += (bomb.maxRadius - bomb.radius) * 0.3;
      bomb.timer--;
      if (!bomb.hitPlayer && !player.isDashing && player.invincibleTimer <= 0 && Math.hypot(bomb.x - player.x, bomb.y - player.y) < bomb.radius + player.radius) {
        bomb.hitPlayer = true;
        playerHit(bomb.damage ?? 1);
        if (game.state === 'GAMEOVER') return;
        return; // playerHit 可能清空整個炸彈陣列。
      }
      if (bomb.timer <= 0) world.bombs.splice(i, 1);
    }
  }
}

export function updateEnvironment() {
  if (game.paused) return;
  updateEnemyBullets();
  if (game.state === 'GAMEOVER') return;
  updateSniperBeams();
  if (game.state === 'GAMEOVER') return;
  updateEnergyWalls();
  if (game.state === 'GAMEOVER') return;
  updateEnemyAxes();
  if (game.state === 'GAMEOVER') return;
  updateMinions();
  if (game.state === 'GAMEOVER') return;
  updateBombs();
  if (game.state === 'GAMEOVER') return;

  for (let i = world.pickups.length - 1; i >= 0; i--) {
    const pickup = world.pickups[i];
    if (Math.hypot(pickup.x - player.x, pickup.y - player.y) < player.visualRadius + 20) {
      if (collectPickup(pickup)) world.pickups.splice(i, 1);
    }
  }
}
