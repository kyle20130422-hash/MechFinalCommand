import { game, boss, player, world, screenShake } from './state.js';
import { GAME_WIDTH, GAME_HEIGHT } from './config.js';
import { sfxShockwave } from './audio.js';
import { playerHit } from './combat.js';

export function spawnParticles(x, y, color, count, speedMax = 4) {
  for (let i = 0; i < count; i++) {
    if (world.particles.length > 450) world.particles.shift();
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * speedMax + 1;
    world.particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      radius: Math.random() * 3 + 1, color, alpha: 1, decay: Math.random() * 0.03 + 0.02
    });
  }
}

export function createEnemyBullet(x, y, angle, speed, color, radius, extra = {}) {
  const radians = angle * Math.PI / 180;
  world.enemyBullets.push({
    x, y, vx: Math.cos(radians) * speed, vy: Math.sin(radians) * speed,
    radius, color, age: 0, ...extra
  });
}

export function createShockwave(x, y, options = {}) {
  const wave = {
    x, y, radius: options.startRadius ?? 5,
    maxRadius: options.maxRadius ?? 240,
    speed: options.speed ?? 5,
    width: options.width ?? 10,
    color: options.color ?? '#80eaff',
    damage: options.damage ?? 1,
    hit: false,
    alpha: 0.95
  };
  world.shockwaves.push(wave);
  sfxShockwave();
  return wave;
}


export function createSniperBeam(x1, y1, x2, y2, options = {}) {
  const beam = {
    x1, y1, x2, y2,
    warningFrames: options.warningFrames ?? 52,
    activeFrames: options.activeFrames ?? 7,
    width: options.width ?? 11,
    color: options.color ?? '#ffd76a',
    hit: false,
    active: false
  };
  world.sniperBeams.push(beam);
  return beam;
}

// 主教以橫向或縱向能量牆切割戰場，牆面會留出一段安全缺口。
export function createEnergyBarrier(axis, gapCenter, options = {}) {
  const thickness = options.thickness ?? 34;
  const gapSize = options.gapSize ?? 170;
  const warningFrames = options.warningFrames ?? 48;
  const activeFrames = options.activeFrames ?? 92;
  const color = options.color ?? '#f0d17b';
  if (axis === 'horizontal') {
    const y = options.position ?? 350;
    const gapStart = Math.max(0, Math.min(GAME_WIDTH - gapSize, gapCenter - gapSize / 2));
    const gapEnd = gapStart + gapSize;
    world.energyWalls.push(
      { x: 0, y: y - thickness / 2, width: gapStart, height: thickness, warningFrames, activeFrames, color },
      { x: gapEnd, y: y - thickness / 2, width: GAME_WIDTH - gapEnd, height: thickness, warningFrames, activeFrames, color }
    );
  } else {
    const x = options.position ?? 350;
    const gapStart = Math.max(0, Math.min(GAME_HEIGHT - gapSize, gapCenter - gapSize / 2));
    const gapEnd = gapStart + gapSize;
    world.energyWalls.push(
      { x: x - thickness / 2, y: 0, width: thickness, height: gapStart, warningFrames, activeFrames, color },
      { x: x - thickness / 2, y: gapEnd, width: thickness, height: GAME_HEIGHT - gapEnd, warningFrames, activeFrames, color }
    );
  }
}

export function createWarningExplosion(x, y, options = {}) {
  world.bombs.push({
    x, y,
    timer: options.warningFrames ?? 24,
    radius: 0,
    maxRadius: options.maxRadius ?? 90,
    state: 'WARN',
    damage: options.damage ?? 1,
    color: options.color ?? '#ff5500',
    source: options.source ?? 'boss'
  });
}

export function showMessage(message, durationFrames = 90) {
  game.message = message;
  game.messageFrames = durationFrames;
}

export function addScreenShake(intensity, duration) {
  screenShake.intensity = Math.max(screenShake.intensity, intensity);
  screenShake.duration = Math.max(screenShake.duration, duration);
}

export function updateEffects() {
  if (game.messageFrames > 0) {
    game.messageFrames--;
    if (game.messageFrames === 0) game.message = '';
  }

  for (let i = world.shockwaves.length - 1; i >= 0; i--) {
    const wave = world.shockwaves[i];
    const previousRadius = wave.radius;
    wave.radius += wave.speed;
    wave.alpha = Math.max(0, 1 - wave.radius / wave.maxRadius);
    const distance = Math.hypot(player.x - wave.x, player.y - wave.y);
    const crossedRing = distance + player.radius >= previousRadius - wave.width && distance - player.radius <= wave.radius + wave.width;
    if (!wave.hit && crossedRing && !player.isDashing && player.invincibleTimer <= 0) {
      wave.hit = true;
      playerHit(wave.damage);
    }
    if (wave.radius >= wave.maxRadius) world.shockwaves.splice(i, 1);
  }

  for (let i = world.particles.length - 1; i >= 0; i--) {
    const particle = world.particles[i];
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.alpha -= particle.decay;
    if (particle.alpha <= 0) world.particles.splice(i, 1);
  }

  for (let i = world.playerTrails.length - 1; i >= 0; i--) {
    world.playerTrails[i].alpha -= 0.05;
    if (world.playerTrails[i].alpha <= 0) world.playerTrails.splice(i, 1);
  }

  for (let i = world.bossDecoys.length - 1; i >= 0; i--) {
    world.bossDecoys[i].life--;
    if (world.bossDecoys[i].life <= 0) world.bossDecoys.splice(i, 1);
  }

  for (let i = world.gravityWells.length - 1; i >= 0; i--) {
    const well = world.gravityWells[i];
    well.life--;
    well.radius = Math.min(well.maxRadius, well.radius + 1.2);
    const distance = Math.hypot(player.x - well.x, player.y - well.y);
    if (!well.hitPlayer && distance < 20 && !player.isDashing && player.invincibleTimer <= 0) {
      well.hitPlayer = true;
      playerHit(well.damage ?? 1);
    }
    if (well.life <= 0) world.gravityWells.splice(i, 1);
  }
}
