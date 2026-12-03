import { GAME_WIDTH, GAME_HEIGHT } from './config.js';
import { game, player, world } from './state.js';
import { playerHit } from './combat.js';
import { spawnParticles, showMessage } from './effects.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function startSurvivalRun() {
  game.survival = { wave: 1, elapsedFrames: 0, kills: 0, spawnTimer: 22 };
  world.enemies.length = 0;
  world.enemyBullets.length = 0;
  showMessage('WAVE 1: HOSTILES APPROACHING', 75);
}

function chooseEnemyType(wave) {
  const roll = Math.random();
  if (wave >= 4 && roll < 0.13) return 'heavy';
  if (wave >= 2 && roll < 0.37) return 'gunner';
  if (wave >= 3 && roll < 0.56) return 'runner';
  return 'grunt';
}

function spawnEnemy(waveOverride = null) {
  const survivalState = game.survival;
  const wave = waveOverride ?? survivalState.wave ?? 1;
  const type = chooseEnemyType(wave);
  const side = Math.floor(Math.random() * 4);
  const padding = 28;
  let x, y;
  if (side === 0) { x = -padding; y = Math.random() * GAME_HEIGHT; }
  else if (side === 1) { x = GAME_WIDTH + padding; y = Math.random() * GAME_HEIGHT; }
  else if (side === 2) { x = Math.random() * GAME_WIDTH; y = -padding; }
  else { x = Math.random() * GAME_WIDTH; y = GAME_HEIGHT + padding; }

  const hpMultiplier = game.mode === 'survival' && game.difficulty === 2 ? 1.25 : 1;
  const speedMultiplier = game.mode === 'survival' && game.difficulty === 2 ? 1.12 : 1;
  const scale = 1 + Math.max(0, wave - 1) * 0.105;
  const stats = {
    grunt: { hp: 26, radius: 11, speed: 1.0, damage: 1, color: '#d85c4d', score: 12 },
    runner: { hp: 17, radius: 8, speed: 1.85, damage: 1, color: '#e4b34e', score: 16 },
    gunner: { hp: 24, radius: 10, speed: 0.72, damage: 1, color: '#5b9ed0', score: 20, ranged: true },
    heavy: { hp: 92, radius: 17, speed: 0.55, damage: 1, color: '#a16f9e', score: 35 }
  }[type];
  const hp = Math.round(stats.hp * scale * hpMultiplier);
  world.enemies.push({
    id: `mob-${game.frame}-${Math.random().toString(36).slice(2, 8)}`,
    type, x, y, hp, maxHp: hp,
    radius: stats.radius,
    speed: Math.min(2.65, stats.speed * (1 + (wave - 1) * 0.035) * speedMultiplier),
    damage: stats.damage,
    color: stats.color,
    score: stats.score,
    ranged: Boolean(stats.ranged),
    attackTimer: 65 + Math.floor(Math.random() * 45),
    contactCooldown: 0,
    phase: Math.random() * Math.PI * 2
  });
}

function fireMobBullet(enemy) {
  const angle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
  const speed = Math.min(6.2, 3.7 + (game.survival.wave - 1) * 0.07) * (game.difficulty === 2 ? 1.12 : 1);
  world.enemyBullets.push({
    x: enemy.x, y: enemy.y,
    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    radius: 4, color: '#f08b63', age: 0, survivalShot: true
  });
  spawnParticles(enemy.x, enemy.y, '#f08b63', 4, 2);
}

export function updateSurvivalMode() {
  if (game.mode !== 'survival' || game.state !== 'PLAYING' || game.paused) return;
  const survival = game.survival;
  survival.elapsedFrames++;

  const nextWave = Math.floor(survival.elapsedFrames / (60 * 30)) + 1;
  if (nextWave > survival.wave) {
    survival.wave = nextWave;
    game.score += survival.wave * 100;
    showMessage(`WAVE ${survival.wave}: THREAT INCREASED`, 85);
    spawnParticles(GAME_WIDTH / 2, GAME_HEIGHT / 2, '#69dfc1', 48, 7);
  }

  const maxEnemies = Math.min(42, 14 + survival.wave * 2);
  const baseInterval = Math.max(10, 52 - survival.wave * 2.1);
  const spawnInterval = Math.max(8, Math.round(baseInterval / (game.difficulty === 2 ? 1.16 : 1)));
  survival.spawnTimer--;
  if (survival.spawnTimer <= 0) {
    const spawnCount = survival.wave >= 7 ? 2 : 1;
    for (let i = 0; i < spawnCount && world.enemies.length < maxEnemies; i++) spawnEnemy();
    survival.spawnTimer = spawnInterval;
  }

  updateEnemyActors();
}


function updateEnemyActors() {
  for (const enemy of world.enemies) {
    enemy.phase += 0.035;
    if (enemy.contactCooldown > 0) enemy.contactCooldown--;
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const distance = Math.max(1, Math.hypot(dx, dy));
    const nx = dx / distance;
    const ny = dy / distance;

    if (enemy.ranged) {
      if (distance > 260) {
        enemy.x += nx * enemy.speed;
        enemy.y += ny * enemy.speed;
      } else if (distance < 165) {
        enemy.x -= nx * enemy.speed * 0.8;
        enemy.y -= ny * enemy.speed * 0.8;
      } else {
        const strafe = Math.sin(enemy.phase) * 0.28;
        enemy.x += -ny * strafe;
        enemy.y += nx * strafe;
      }
      enemy.attackTimer--;
      if (enemy.attackTimer <= 0 && distance < 480) {
        fireMobBullet(enemy);
        enemy.attackTimer = Math.max(34, 92 - game.survival.wave * 3);
      }
    } else {
      enemy.x += nx * enemy.speed;
      enemy.y += ny * enemy.speed;
    }

    enemy.x = clamp(enemy.x, -24, GAME_WIDTH + 24);
    enemy.y = clamp(enemy.y, -24, GAME_HEIGHT + 24);

    if (enemy.contactCooldown <= 0 && !player.isDashing && player.invincibleTimer <= 0 &&
        Math.hypot(enemy.x - player.x, enemy.y - player.y) < enemy.radius + player.radius + 3) {
      playerHit(enemy.damage);
      enemy.contactCooldown = 42;
      enemy.x -= nx * 24;
      enemy.y -= ny * 24;
      if (game.state === 'GAMEOVER') return;
    }
  }
}

// 三星 Boss 戰：每 150 幀進行一次 12% 機率判定，最多同時存在兩隻增援。
export function updateBossSupportMobs() {
  if (game.mode !== 'boss' || game.difficulty < 3 || game.state !== 'PLAYING' || game.paused) return;
  game.survival ??= { wave: 1, elapsedFrames: 0, kills: 0, spawnTimer: 0 };
  game.survival.bossSpawnTimer = (game.survival.bossSpawnTimer ?? 150) - 1;
  if (game.survival.bossSpawnTimer <= 0) {
    if (world.enemies.length < 2 && Math.random() < 0.12) {
      const tier = Math.min(4, 1 + Math.floor(game.currentBossIndex / 2));
      game.survival.wave = tier;
      spawnEnemy(tier);
      showMessage('HOSTILE REINFORCEMENTS', 45);
    }
    game.survival.bossSpawnTimer = 150;
  }
  updateEnemyActors();
}
