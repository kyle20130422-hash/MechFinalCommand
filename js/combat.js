import { game, boss, player, world } from './state.js';
import { spawnParticles, addScreenShake, showMessage } from './effects.js';
import { sfxHit, sfxBossHit, sfxHeal } from './audio.js';

export function endGame(victory = false) {
  if (game.state === 'GAMEOVER' || game.state === 'VICTORY') return;
  game.paused = false;
  game.state = victory ? 'VICTORY' : 'GAMEOVER';
  const elapsed = game.frame - game.startFrame;
  const timeBonus = Math.max(0, (victory ? 10000 : 5000) - elapsed * (victory ? 10 : 5));
  game.score += timeBonus + (victory ? game.lives * 2000 : 0);

  const screen = document.getElementById('game-over-screen');
  const title = document.getElementById('over-title');
  const score = document.getElementById('score-display');
  if (title) {
    title.textContent = game.mode === 'survival'
      ? 'SURVIVAL ENDED'
      : (victory ? 'MISSION ACCOMPLISHED!' : 'YOU DIED');
    title.style.color = victory ? '#00ffcc' : '#ff3333';
  }
  if (score) score.textContent = game.mode === 'survival'
    ? `SCORE: ${game.score} · KILLS: ${game.survival?.kills ?? 0} · WAVE: ${game.survival?.wave ?? 1}`
    : `SCORE: ${game.score}`;
  if (screen) screen.style.display = 'flex';
  showMessage(victory ? 'MISSION ACCOMPLISHED' : 'SYSTEM FAILURE', 120);
}

export function playerHit(damage = 1) {
  if (player.invincibleTimer > 0 || player.isDashing || game.state === 'GAMEOVER' || game.state === 'VICTORY') return;
  player.healTimer = 0;

  if (game.currentPlayerClass.id === 'mercenary' && player.shieldActive) {
    player.shieldActive = false;
    player.shieldCooldown = 300;
    spawnParticles(player.x, player.y, '#00aaff', 45, 6);
    world.enemyBullets.length = 0;
    world.axes.length = 0;
    world.bombs.length = 0;
    sfxHit();
    addScreenShake(5, 10);
    return;
  }

  game.lives = Math.max(0, game.lives - Math.max(1, Math.floor(damage)));
  player.invincibleTimer = 90;
  spawnParticles(player.x, player.y, '#ffffff', 40);
  sfxHit();
  addScreenShake(8, 15);

  if (game.lives <= 0 && game.currentPlayerClass.id === 'reviver' && !player.hasRevived) {
    player.hasRevived = true;
    game.lives = game.currentPlayerClass.maxLives;
    spawnParticles(player.x, player.y, '#9900ff', 150, 12);
    showMessage('PHOENIX PROTOCOL ACTIVATED', 120);
    world.enemyBullets.length = 0;
    world.axes.length = 0;
    world.bombs.length = 0;
    world.shockwaves.length = 0;
    player.invincibleTimer = 90;
    sfxHeal();
    return;
  }

  if (game.lives <= 0) {
    endGame(false);
  } else {
    world.enemyBullets.length = 0;
    world.axes.length = 0;
    world.bombs.length = 0;
    player.dashCooldown = 0;
  }
}

// 流血彈屬於明確的一擊斃殺效果，不扣一般生命數，而是直接結束本次挑戰。
export function instantKill() {
  if (player.isDashing || player.invincibleTimer > 0 || game.state === 'GAMEOVER' || game.state === 'VICTORY') return;
  game.lives = 0;
  player.invincibleTimer = 0;
  spawnParticles(player.x, player.y, '#8b102e', 90, 10);
  addScreenShake(12, 24);
  endGame(false);
}

export function damageBoss(amount, x = boss.x, y = boss.y, color = '#ffcc00') {
  if (!boss.active || boss.isHidden || boss.isShielded || game.state !== 'PLAYING') return false;
  // 母體遭到攻擊便會中斷修復蓄力。
  if (boss.repairing) {
    boss.repairing = false;
    boss.repairTimer = 0;
    showMessage('REPAIR INTERRUPTED', 35);
    spawnParticles(boss.x, boss.y, '#ffffff', 14, 5);
  }
  boss.hp -= amount;
  boss.hitFlash = 5;
  spawnParticles(x, y, color, Math.min(12, Math.max(2, Math.ceil(amount * 1.4))));
  sfxBossHit();
  addScreenShake(2, 5);
  game.score += Math.max(1, Math.floor(amount));
  if (boss.hp <= 0 && !game.pendingBossDefeat) {
    boss.hp = 0;
    boss.active = false;
    game.pendingBossDefeat = true;
  }
  return true;
}

export function collectPickup(pickup) {
  if (pickup.type === 'heal' && game.lives < game.currentPlayerClass.maxLives) {
    game.lives++;
    sfxHeal();
    spawnParticles(pickup.x, pickup.y, '#00ff55', 20);
    return true;
  }
  return false;
}
