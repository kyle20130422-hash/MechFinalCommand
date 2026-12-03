import { GAME_WIDTH, GAME_HEIGHT } from './config.js';
import { game, player, boss, world, input } from './state.js';
import { spawnParticles, createWarningExplosion } from './effects.js';
import { damageBoss, playerHit } from './combat.js';
import { sfxShoot, sfxDash, sfxHeal } from './audio.js';

function damageSurvivalEnemy(enemy, amount, hitX = enemy.x, hitY = enemy.y) {
  enemy.hp -= amount;
  spawnParticles(hitX, hitY, enemy.color ?? '#fff', 5, 3);
  if (enemy.hp > 0) return false;
  const index = world.enemies.indexOf(enemy);
  if (index >= 0) world.enemies.splice(index, 1);
  game.score += enemy.score ?? 10;
  if (game.survival) game.survival.kills++;
  spawnParticles(enemy.x, enemy.y, enemy.color ?? '#fff', 18, 5);
  if (Math.random() < 0.055) world.pickups.push({ x: enemy.x, y: enemy.y, type: 'heal' });
  return true;
}

function usesMobCombatTargets() {
  return game.mode === 'survival' || (game.mode === 'boss' && game.difficulty >= 3);
}

function applyGravityPull() {
  let pullX = 0;
  let pullY = 0;
  const addPull = (x, y, radius, strength) => {
    const dx = x - player.x;
    const dy = y - player.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 1 && distance < radius) {
      const factor = (1 - distance / radius) * strength;
      pullX += (dx / distance) * factor;
      pullY += (dy / distance) * factor;
    }
  };

  if (boss.active && boss.gravityActive && !boss.isHidden) addPull(boss.x, boss.y, 280, 1.15);
  for (const well of world.gravityWells) addPull(well.x, well.y, well.radius, well.strength ?? 1.4);
  return { x: pullX, y: pullY };
}

export function updatePlayer() {
  if (game.paused || (game.state !== 'PLAYING' && game.state !== 'TRANSITION')) return;

  const characterId = game.currentPlayerClass.id;
  let speedMultiplier = 1;

  if (characterId === 'saint') {
    if (input.isRightClicking && game.lives < game.currentPlayerClass.maxLives) {
      speedMultiplier = 0.2;
      player.healTimer++;
      if (player.healTimer >= 180) {
        game.lives++;
        player.healTimer = 0;
        spawnParticles(player.x, player.y, '#00ff44', 30);
        sfxHeal();
      }
    } else {
      player.healTimer = 0;
      if (input.isShooting) {
        speedMultiplier = 0.5;
        player.chargeTime++;
      }
    }
  }

  if (characterId === 'mercenary' && !player.shieldActive) {
    player.shieldCooldown--;
    if (player.shieldCooldown <= 0) {
      player.shieldActive = true;
      spawnParticles(player.x, player.y, '#00aaff', 20);
    }
  }

  let dx = 0;
  let dy = 0;
  if (input.keys.w) dy -= 1;
  if (input.keys.s) dy += 1;
  if (input.keys.a) dx -= 1;
  if (input.keys.d) dx += 1;
  if (dx !== 0 && dy !== 0) {
    const length = Math.hypot(dx, dy);
    dx /= length;
    dy /= length;
  }

  const pressedDash = Boolean(input.keys[' ']) && !player.dashKeyWasDown;
  player.dashKeyWasDown = Boolean(input.keys[' ']);
  let currentSpeed = player.speed * speedMultiplier;

  if (pressedDash && player.dashCooldown <= 0 && !player.isDashing && !(characterId === 'saint' && input.isRightClicking)) {
    player.isDashing = true;
    player.dashTimer = player.dashDuration;
    player.dashCooldown = player.dashMaxCooldown;
    if (dx === 0 && dy === 0) {
      const angle = Math.atan2(input.mouseY - player.y, input.mouseX - player.x);
      player.dashDirX = Math.cos(angle);
      player.dashDirY = Math.sin(angle);
    } else {
      player.dashDirX = dx;
      player.dashDirY = dy;
    }
    spawnParticles(player.x, player.y, '#00ffcc', 10);
    sfxDash();
  }

  if (player.isDashing) {
    currentSpeed = player.dashSpeed;
    dx = player.dashDirX;
    dy = player.dashDirY;
    player.dashTimer--;
    if (game.frame % 2 === 0) world.playerTrails.push({ x: player.x, y: player.y, alpha: 0.6 });
    if (player.dashTimer <= 0) {
      player.isDashing = false;
      if (characterId === 'assassin') {
        world.playerExplosions.push({ x: player.x, y: player.y, radius: 0, maxRadius: 80, life: 18, hitBoss: false });
        world.enemyBullets.length = 0;
        world.bombs.length = 0;
        world.axes.length = 0;
      }
    }
  }

  if (player.dashCooldown > 0) player.dashCooldown--;
  const gravity = player.isDashing ? { x: 0, y: 0 } : applyGravityPull();
  player.x += dx * currentSpeed + gravity.x;
  player.y += dy * currentSpeed + gravity.y;
  player.x = Math.max(player.visualRadius, Math.min(GAME_WIDTH - player.visualRadius, player.x));
  player.y = Math.max(player.visualRadius, Math.min(GAME_HEIGHT - player.visualRadius, player.y));

  if (game.state === 'PLAYING' && !player.isDashing) {
    const angle = Math.atan2(input.mouseY - player.y, input.mouseX - player.x);

    if (characterId === 'rifleman' && input.isShooting && game.frame - player.lastShot > 6) {
      world.playerBullets.push({ x: player.x, y: player.y, vx: Math.cos(angle) * 16, vy: Math.sin(angle) * 16, radius: 4, damage: 2 });
      player.lastShot = game.frame;
      sfxShoot();
    } else if (characterId === 'saint' && !input.isShooting && player.chargeTime > 0) {
      const damage = player.chargeTime > 30 ? 7 : 2;
      const radius = player.chargeTime > 30 ? 10 : 4;
      world.playerBullets.push({ x: player.x, y: player.y, vx: Math.cos(angle) * 18, vy: Math.sin(angle) * 18, radius, damage });
      player.chargeTime = 0;
      spawnParticles(player.x, player.y, '#ffcc00', 10);
      sfxShoot();
    } else if (characterId === 'mercenary' && input.isShooting && game.frame - player.lastShot > 30 && world.playerAxes.length < 2) {
      world.playerAxes.push({ x: player.x, y: player.y, vx: Math.cos(angle) * 10, vy: Math.sin(angle) * 10, returnTimer: 30, radius: 25, hitCooldown: 0 });
      player.lastShot = game.frame;
      sfxShoot();
    } else if (characterId === 'assassin' && input.isShooting && game.frame - player.lastShot > 15) {
      world.playerSlashes.push({ x: player.x, y: player.y, angle, life: 10, radius: 52, damage: 9, hitBoss: false, hitEnemies: [] });
      player.lastShot = game.frame;
      sfxShoot();
    } else if (characterId === 'reviver' && input.isShooting && game.frame - player.lastShot > 12) {
      world.playerBullets.push({ x: player.x, y: player.y, vx: Math.cos(angle) * 8, vy: Math.sin(angle) * 8, radius: 5, damage: 1.8, type: 'homing' });
      player.lastShot = game.frame;
      sfxShoot();
    }
  }

  if (player.invincibleTimer > 0) player.invincibleTimer--;
  updatePlayerWeapons();
}

function updatePlayerWeapons() {
  for (let i = world.playerBullets.length - 1; i >= 0; i--) {
    const bullet = world.playerBullets[i];
    if (bullet.type === 'homing') {
      let target = null;
      if (boss.active && !boss.isShielded && !boss.isHidden) target = boss;
      else if (usesMobCombatTargets() && world.enemies.length) {
        target = world.enemies.reduce((nearest, enemy) =>
          !nearest || Math.hypot(enemy.x - bullet.x, enemy.y - bullet.y) < Math.hypot(nearest.x - bullet.x, nearest.y - bullet.y) ? enemy : nearest, null);
      }
      if (target) {
        const angle = Math.atan2(target.y - bullet.y, target.x - bullet.x);
        bullet.vx += Math.cos(angle) * 0.6;
        bullet.vy += Math.sin(angle) * 0.6;
        const speed = Math.hypot(bullet.vx, bullet.vy);
        if (speed > 12) {
          bullet.vx = (bullet.vx / speed) * 12;
          bullet.vy = (bullet.vy / speed) * 12;
        }
      }
    }
    bullet.x += bullet.vx;
    bullet.y += bullet.vy;

    if (boss.active && !boss.isShielded && !boss.isHidden && Math.hypot(bullet.x - boss.x, bullet.y - boss.y) < boss.radius + bullet.radius) {
      damageBoss(bullet.damage, bullet.x, bullet.y);
      world.playerBullets.splice(i, 1);
      continue;
    }

    if (usesMobCombatTargets()) {
      let hitEnemy = false;
      for (let e = world.enemies.length - 1; e >= 0; e--) {
        const enemy = world.enemies[e];
        if (Math.hypot(bullet.x - enemy.x, bullet.y - enemy.y) < enemy.radius + bullet.radius) {
          damageSurvivalEnemy(enemy, bullet.damage, bullet.x, bullet.y);
          world.playerBullets.splice(i, 1);
          hitEnemy = true;
          break;
        }
      }
      if (hitEnemy) continue;
    }

    let hitMinion = false;
    for (let m = world.minions.length - 1; m >= 0; m--) {
      const minion = world.minions[m];
      if (Math.hypot(bullet.x - minion.x, bullet.y - minion.y) < minion.radius) {
        minion.hp -= bullet.damage;
        spawnParticles(bullet.x, bullet.y, minion.color ?? '#3a3', 4);
        world.playerBullets.splice(i, 1);
        hitMinion = true;
        if (minion.hp <= 0) {
          if (minion.explosive) createWarningExplosion(minion.x, minion.y, { warningFrames: 22, maxRadius: 95, color: '#ff8a24', source: 'minion' });
          spawnParticles(minion.x, minion.y, minion.color ?? '#3a3', 18);
          world.minions.splice(m, 1);
        }
        break;
      }
    }
    if (!hitMinion && (bullet.x < -20 || bullet.x > GAME_WIDTH + 20 || bullet.y < -20 || bullet.y > GAME_HEIGHT + 20)) {
      world.playerBullets.splice(i, 1);
    }
  }

  for (let i = world.playerAxes.length - 1; i >= 0; i--) {
    const axe = world.playerAxes[i];
    axe.x += axe.vx;
    axe.y += axe.vy;
    axe.hitCooldown = Math.max(0, (axe.hitCooldown ?? 0) - 1);
    if (axe.returnTimer > 0) axe.returnTimer--;
    else {
      const angle = Math.atan2(player.y - axe.y, player.x - axe.x);
      axe.vx = Math.cos(angle) * 15;
      axe.vy = Math.sin(angle) * 15;
    }
    if (boss.active && !boss.isShielded && !boss.isHidden && axe.hitCooldown <= 0 && Math.hypot(axe.x - boss.x, axe.y - boss.y) < boss.radius + axe.radius) {
      damageBoss(3, axe.x, axe.y, '#ff8800');
      axe.hitCooldown = 8;
    }
    if (usesMobCombatTargets() && axe.hitCooldown <= 0) {
      const target = world.enemies.find(enemy => Math.hypot(axe.x - enemy.x, axe.y - enemy.y) < enemy.radius + axe.radius);
      if (target) {
        damageSurvivalEnemy(target, 4, axe.x, axe.y);
        axe.hitCooldown = 8;
      }
    }
    const returned = axe.returnTimer <= 0 && Math.hypot(axe.x - player.x, axe.y - player.y) < axe.radius + player.visualRadius;
    const out = axe.x < -200 || axe.x > GAME_WIDTH + 200 || axe.y < -200 || axe.y > GAME_HEIGHT + 200;
    if (returned || out) world.playerAxes.splice(i, 1);
  }

  for (let i = world.playerSlashes.length - 1; i >= 0; i--) {
    const slash = world.playerSlashes[i];
    slash.life--;
    slash.x = player.x + Math.cos(slash.angle) * 30;
    slash.y = player.y + Math.sin(slash.angle) * 30;
    if (!slash.hitBoss && slash.life <= 8 && boss.active && !boss.isShielded && !boss.isHidden && Math.hypot(slash.x - boss.x, slash.y - boss.y) < boss.radius + slash.radius) {
      slash.hitBoss = true;
      damageBoss(slash.damage, slash.x, slash.y, '#ff3333');
    }
    if (slash.life <= 8 && usesMobCombatTargets()) {
      for (const enemy of [...world.enemies]) {
        if (!slash.hitEnemies.includes(enemy) &&
            Math.hypot(slash.x - enemy.x, slash.y - enemy.y) < enemy.radius + slash.radius) {
          slash.hitEnemies.push(enemy);
          damageSurvivalEnemy(enemy, slash.damage, slash.x, slash.y);
        }
      }
    }
    if (slash.life === 8) {
      for (let m = world.minions.length - 1; m >= 0; m--) {
        const minion = world.minions[m];
        if (Math.hypot(slash.x - minion.x, slash.y - minion.y) < minion.radius + slash.radius) {
          if (minion.explosive) createWarningExplosion(minion.x, minion.y, { warningFrames: 18, maxRadius: 95, color: '#ff8a24', source: 'minion' });
          spawnParticles(minion.x, minion.y, minion.color ?? '#3a3', 12);
          world.minions.splice(m, 1);
        }
      }
    }
    if (slash.life <= 0) world.playerSlashes.splice(i, 1);
  }

  for (let i = world.playerExplosions.length - 1; i >= 0; i--) {
    const explosion = world.playerExplosions[i];
    explosion.radius += (explosion.maxRadius - explosion.radius) * 0.22;
    explosion.life--;
    if (!explosion.hitBoss && boss.active && !boss.isShielded && !boss.isHidden && Math.hypot(boss.x - explosion.x, boss.y - explosion.y) < explosion.radius + boss.radius) {
      explosion.hitBoss = true;
      damageBoss(18, explosion.x, explosion.y, '#ffffff');
    }
    if (usesMobCombatTargets()) {
      explosion.hitEnemies ??= [];
      for (const enemy of [...world.enemies]) {
        if (!explosion.hitEnemies.includes(enemy) &&
            Math.hypot(enemy.x - explosion.x, enemy.y - explosion.y) < explosion.radius + enemy.radius) {
          explosion.hitEnemies.push(enemy);
          damageSurvivalEnemy(enemy, 18, enemy.x, enemy.y);
        }
      }
    }
    for (let j = world.enemyBullets.length - 1; j >= 0; j--) {
      if (Math.hypot(world.enemyBullets[j].x - explosion.x, world.enemyBullets[j].y - explosion.y) < explosion.radius) {
        spawnParticles(world.enemyBullets[j].x, world.enemyBullets[j].y, '#ffffff', 3);
        world.enemyBullets.splice(j, 1);
      }
    }
    if (explosion.life <= 0) world.playerExplosions.splice(i, 1);
  }
}
