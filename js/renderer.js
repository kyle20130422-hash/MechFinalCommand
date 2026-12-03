import { GAME_WIDTH, GAME_HEIGHT, LEVELS } from './config.js';
import { game, boss, player, world, screenShake, input } from './state.js';

function drawMinion(ctx, minion, frame) {
  ctx.save();
  ctx.translate(minion.x, minion.y);
  ctx.rotate(frame * 0.025);
  ctx.fillStyle = minion.color ?? '#3a3';
  ctx.strokeStyle = minion.explosive ? '#ffb36b' : '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.rect(-minion.radius * 0.72, -minion.radius * 0.72, minion.radius * 1.44, minion.radius * 1.44);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-minion.radius * 0.45, 0);
  ctx.lineTo(minion.radius * 0.45, 0);
  ctx.moveTo(0, -minion.radius * 0.45);
  ctx.lineTo(0, minion.radius * 0.45);
  ctx.stroke();
  if (minion.explosive) {
    ctx.beginPath();
    ctx.arc(0, 0, minion.radius + 5 + Math.sin(frame * 0.15) * 2, 0, Math.PI * 2);
    ctx.strokeStyle = '#ff8a24';
    ctx.globalAlpha = 0.65;
    ctx.stroke();
  }
  ctx.restore();
}

function drawSurvivalEnemy(ctx, enemy, frame) {
  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  ctx.rotate(enemy.type === 'runner' ? frame * 0.06 : frame * 0.018);
  ctx.fillStyle = enemy.color;
  ctx.strokeStyle = '#f7f4ee';
  ctx.lineWidth = enemy.type === 'heavy' ? 2.5 : 1.7;
  ctx.beginPath();
  if (enemy.type === 'heavy') {
    ctx.rect(-enemy.radius, -enemy.radius, enemy.radius * 2, enemy.radius * 2);
  } else if (enemy.type === 'runner') {
    ctx.moveTo(0, -enemy.radius);
    ctx.lineTo(enemy.radius, 0);
    ctx.lineTo(0, enemy.radius);
    ctx.lineTo(-enemy.radius, 0);
    ctx.closePath();
  } else {
    ctx.arc(0, 0, enemy.radius, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-enemy.radius * 0.48, 0);
  ctx.lineTo(enemy.radius * 0.48, 0);
  if (enemy.ranged) {
    ctx.moveTo(0, -enemy.radius * 0.48);
    ctx.lineTo(0, enemy.radius * 0.48);
  }
  ctx.strokeStyle = 'rgba(10,15,22,.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // 血條獨立使用世界座標繪製，不會繼承敵人的旋轉角度。
  if (enemy.type === 'heavy' || enemy.hp < enemy.maxHp) {
    const width = enemy.radius * 2.2;
    const barX = enemy.x - width / 2;
    const barY = enemy.y - enemy.radius - 8;
    ctx.fillStyle = 'rgba(0,0,0,.72)';
    ctx.fillRect(barX, barY, width, 3);
    ctx.fillStyle = '#8bffb5';
    ctx.fillRect(barX, barY, width * Math.max(0, enemy.hp / enemy.maxHp), 3);
  }
}

function drawBoss(ctx, frame) {
  if (!(boss.hp > 0) || (game.state !== 'PLAYING' && game.state !== 'TRANSITION') || boss.isHidden) return;
  ctx.save();
  if (boss.isShielded) {
    ctx.beginPath();
    ctx.arc(boss.x, boss.y, boss.radius + 17, 0, Math.PI * 2);
    ctx.strokeStyle = boss.kind === 'cultLeader' ? '#c77aff' : (boss.kind === 'core' ? '#fff0b8' : '#3a3');
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  if (boss.repairing) {
    ctx.beginPath();
    ctx.arc(boss.x, boss.y, boss.radius + 23 + Math.sin(frame * 0.3) * 4, 0, Math.PI * 2);
    ctx.strokeStyle = '#aaffd0';
    ctx.lineWidth = 5;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (boss.gravityActive) {
    ctx.beginPath();
    ctx.arc(boss.x, boss.y, boss.radius + 25 + Math.sin(frame * 0.12) * 8, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(165,120,220,0.8)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(boss.x, boss.y, boss.radius, 0, Math.PI * 2);
  ctx.fillStyle = boss.hitFlash > 0 ? '#ffffff' : (boss.phase === 1 ? '#ffaaaa' : boss.color);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (boss.kind === 'core') {
    // 神體以多層核心環與放射刻線呈現；進入終焉階段時增加金白色光暈。
    ctx.save();
    ctx.shadowColor = boss.phase >= 2 ? '#fff0a6' : '#cbb6ff';
    ctx.shadowBlur = boss.phase >= 2 ? 30 : 16;
    for (let ring = 0; ring < 3; ring++) {
      ctx.beginPath();
      ctx.arc(boss.x, boss.y, boss.radius * (0.34 + ring * 0.2) + Math.sin(frame * 0.06 + ring) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = ring === 2 ? '#fff0b8' : '#d9caff';
      ctx.lineWidth = ring === 2 ? 3 : 2;
      ctx.stroke();
    }
    for (let ray = 0; ray < 8; ray++) {
      const angle = frame * 0.012 + ray * Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(boss.x + Math.cos(angle) * boss.radius * 0.66, boss.y + Math.sin(angle) * boss.radius * 0.66);
      ctx.lineTo(boss.x + Math.cos(angle) * boss.radius * 0.9, boss.y + Math.sin(angle) * boss.radius * 0.9);
      ctx.strokeStyle = '#fff7dc';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 內部符號依 Boss 類型改變，讓同樣的圓形碰撞體也能快速辨識。
  ctx.strokeStyle = 'rgba(15,15,25,0.8)';
  ctx.lineWidth = Math.max(2, boss.radius * 0.1);
  if (boss.kind === 'nun' || boss.kind === 'pope' || boss.kind === 'cultLeader' || boss.kind === 'bishop') {
    ctx.beginPath();
    ctx.moveTo(boss.x - boss.radius * 0.55, boss.y);
    ctx.lineTo(boss.x + boss.radius * 0.55, boss.y);
    ctx.moveTo(boss.x, boss.y - boss.radius * 0.55);
    ctx.lineTo(boss.x, boss.y + boss.radius * 0.55);
    ctx.stroke();
  } else if (boss.kind === 'sniper' || boss.kind === 'watcher') {
    ctx.beginPath();
    ctx.arc(boss.x, boss.y, boss.radius * 0.58, 0, Math.PI * 2);
    ctx.moveTo(boss.x - boss.radius * 0.82, boss.y);
    ctx.lineTo(boss.x + boss.radius * 0.82, boss.y);
    ctx.moveTo(boss.x, boss.y - boss.radius * 0.82);
    ctx.lineTo(boss.x, boss.y + boss.radius * 0.82);
    ctx.stroke();
  } else if (boss.kind === 'observer') {
    ctx.beginPath();
    ctx.ellipse(boss.x, boss.y, boss.radius * 0.62, boss.radius * 0.28, game.frame * 0.035, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(boss.x, boss.y, boss.radius * 0.18, 0, Math.PI * 2);
    ctx.fillStyle = '#d9fbff';
    ctx.fill();
  } else if (boss.kind === 'prototype') {
    ctx.beginPath();
    ctx.moveTo(boss.x - boss.radius * 0.55, boss.y - boss.radius * 0.35);
    ctx.lineTo(boss.x - boss.radius * 0.12, boss.y + boss.radius * 0.18);
    ctx.lineTo(boss.x + boss.radius * 0.2, boss.y - boss.radius * 0.28);
    ctx.lineTo(boss.x + boss.radius * 0.55, boss.y + boss.radius * 0.38);
    ctx.strokeStyle = '#532d66';
    ctx.stroke();
  } else if (boss.kind === 'singularity') {
    ctx.beginPath();
    ctx.arc(boss.x, boss.y, boss.radius * 0.48, 0, Math.PI * 2);
    ctx.strokeStyle = '#b89add';
    ctx.lineWidth = 4;
    ctx.stroke();
  } else if (boss.kind === 'ghost') {
    ctx.beginPath();
    ctx.arc(boss.x, boss.y, boss.radius * 0.45, Math.PI, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(boss.x, boss.y, boss.radius * 0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (boss.phase === 1) {
    ctx.beginPath();
    ctx.arc(boss.x, boss.y, boss.radius + 12 + Math.sin(frame * 0.3) * 3, 0, Math.PI * 2);
    ctx.strokeStyle = '#ff0000';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

export function draw(canvas, ctx) {
  if (canvas.style.display === 'none') return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  let shakeX = 0;
  let shakeY = 0;
  if (screenShake.duration > 0) {
    shakeX = (Math.random() - 0.5) * screenShake.intensity * 2;
    shakeY = (Math.random() - 0.5) * screenShake.intensity * 2;
    screenShake.duration--;
    if (screenShake.duration <= 0) screenShake.intensity = 0;
  }

  ctx.save();
  ctx.translate(shakeX, shakeY);
  ctx.fillStyle = '#121013';
  ctx.fillRect(-20, -20, GAME_WIDTH + 40, GAME_HEIGHT + 40);

  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= GAME_WIDTH; x += 50) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, GAME_HEIGHT); ctx.stroke();
  }
  for (let y = 0; y <= GAME_HEIGHT; y += 50) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(GAME_WIDTH, y); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,60,60,0.13)';
  ctx.strokeRect(1, 1, GAME_WIDTH - 2, GAME_HEIGHT - 2);

  // 引力井
  for (const well of world.gravityWells) {
    ctx.save();
    ctx.translate(well.x, well.y);
    ctx.beginPath();
    ctx.arc(0, 0, well.radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(30,10,45,0.3)';
    ctx.fill();
    for (let ring = 0; ring < 3; ring++) {
      ctx.beginPath();
      ctx.ellipse(0, 0, well.radius * (0.6 + ring * 0.18), well.radius * (0.32 + ring * 0.1), game.frame * 0.012 + ring, 0, Math.PI * 2);
      ctx.strokeStyle = well.color ?? '#9c73c7';
      ctx.globalAlpha = 0.6 - ring * 0.12;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 玩家衝刺殘影
  for (const trail of world.playerTrails) {
    ctx.beginPath();
    ctx.arc(trail.x, trail.y, player.visualRadius, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(0,255,204,${trail.alpha})`;
    ctx.fill();
  }

  // 預警區與爆炸區
  for (const bomb of world.bombs) {
    ctx.beginPath();
    ctx.arc(bomb.x, bomb.y, bomb.state === 'WARN' ? bomb.maxRadius : bomb.radius, 0, Math.PI * 2);
    if (bomb.state === 'WARN') {
      ctx.fillStyle = `rgba(255,40,20,${0.08 + (1 - bomb.timer / 60) * 0.14})`;
      ctx.strokeStyle = bomb.color ?? '#f00';
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(255,100,0,0.72)';
      ctx.fill();
    }
  }

  // 向外擴散的光圈衝擊波
  for (const wave of world.shockwaves) {
    ctx.beginPath();
    ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2);
    ctx.strokeStyle = wave.color;
    ctx.globalAlpha = wave.alpha;
    ctx.lineWidth = wave.width;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // 機械主教的封鎖牆：先以虛線警告，再轉為實體能量屏障。
  for (const wall of world.energyWalls) {
    ctx.save();
    if (wall.warningFrames > 0) {
      ctx.globalAlpha = 0.35 + Math.sin(game.frame * 0.28) * 0.18;
      ctx.strokeStyle = wall.color;
      ctx.lineWidth = 3;
      ctx.setLineDash([9, 7]);
      ctx.strokeRect(wall.x, wall.y, wall.width, wall.height);
    } else {
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = wall.color;
      ctx.fillRect(wall.x, wall.y, wall.width, wall.height);
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#fff2c5';
      ctx.lineWidth = 2;
      ctx.strokeRect(wall.x, wall.y, wall.width, wall.height);
    }
    ctx.restore();
  }

  // 機械狙擊手與觀測者的預判瞄準線；紅線代表即將發射的實體雷射。
  for (const beam of world.sniperBeams) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(beam.x1, beam.y1);
    ctx.lineTo(beam.x2, beam.y2);
    if (beam.warningFrames > 0) {
      ctx.strokeStyle = beam.color;
      ctx.globalAlpha = 0.3 + Math.sin(game.frame * 0.35) * 0.22;
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
    } else {
      ctx.strokeStyle = '#ff3939';
      ctx.globalAlpha = 0.95;
      ctx.lineWidth = beam.width;
      ctx.shadowColor = '#ff2222';
      ctx.shadowBlur = 18;
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(beam.x2, beam.y2, beam.warningFrames > 0 ? 13 : 8, 0, Math.PI * 2);
    ctx.strokeStyle = beam.warningFrames > 0 ? beam.color : '#ff3939';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  for (const minion of world.minions) drawMinion(ctx, minion, game.frame);
  for (const enemy of world.enemies) drawSurvivalEnemy(ctx, enemy, game.frame);

  for (const decoy of world.bossDecoys) {
    ctx.beginPath();
    ctx.arc(decoy.x, decoy.y, decoy.radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(140,157,255,0.24)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(190,205,255,0.75)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // 玩家子彈、飛斧、斬擊與爆炸
  for (const bullet of world.playerBullets) {
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
    ctx.fillStyle = game.currentPlayerClass.color;
    ctx.fill();
  }
  ctx.strokeStyle = '#00aaff';
  ctx.lineWidth = 4;
  for (const axe of world.playerAxes) {
    ctx.save();
    ctx.translate(axe.x, axe.y);
    ctx.rotate(game.frame * 0.4);
    ctx.beginPath(); ctx.moveTo(-axe.radius, 0); ctx.lineTo(axe.radius, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -axe.radius); ctx.lineTo(0, axe.radius); ctx.stroke();
    ctx.restore();
  }
  for (const slash of world.playerSlashes) {
    ctx.beginPath();
    ctx.arc(slash.x, slash.y, slash.radius, slash.angle - 1, slash.angle + 1);
    ctx.strokeStyle = `rgba(255,51,51,${slash.life / 10})`;
    ctx.lineWidth = 10;
    ctx.stroke();
  }
  for (const explosion of world.playerExplosions) {
    ctx.beginPath();
    ctx.arc(explosion.x, explosion.y, explosion.radius, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${explosion.life / 18})`;
    ctx.fill();
  }

  drawBoss(ctx, game.frame);

  // 敵方子彈：隱形彈仍參與碰撞，但不繪製。
  for (const bullet of world.enemyBullets) {
    if (bullet.hidden) continue;
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
    ctx.fillStyle = bullet.color ?? '#f33';
    ctx.fill();
    if (bullet.blackHole) {
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, bullet.radius + 6, 0, Math.PI * 2);
      ctx.strokeStyle = '#a77bd2';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.strokeStyle = '#ff3333';
  ctx.lineWidth = 6;
  for (const axe of world.axes) {
    ctx.save();
    ctx.translate(axe.x, axe.y);
    ctx.rotate(game.frame * 0.3);
    ctx.beginPath(); ctx.moveTo(-axe.radius, 0); ctx.lineTo(axe.radius, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -axe.radius); ctx.lineTo(0, axe.radius); ctx.stroke();
    ctx.restore();
  }

  // 補給品
  for (const pickup of world.pickups) {
    ctx.fillStyle = '#00ff44';
    ctx.beginPath(); ctx.arc(pickup.x, pickup.y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('+', pickup.x - 4, pickup.y + 5);
  }

  // 玩家機體
  if (game.state === 'PLAYING' || game.state === 'TRANSITION') {
    ctx.save();
    if (player.invincibleTimer > 0 && game.frame % 6 < 3) ctx.globalAlpha = 0.5;
    ctx.fillStyle = player.isDashing ? '#ffffff' : game.currentPlayerClass.color;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.visualRadius, 0, Math.PI * 2);
    ctx.fill();
    const angle = Math.atan2(input.mouseY - player.y, input.mouseX - player.x);
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(player.x + Math.cos(angle) * 20, player.y + Math.sin(angle) * 20);
    ctx.strokeStyle = player.isDashing ? '#ffffff' : game.currentPlayerClass.color;
    ctx.lineWidth = 4;
    ctx.stroke();
    if (!player.isDashing) {
      ctx.beginPath(); ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#ff2222'; ctx.fill();
    }
    if (game.currentPlayerClass.id === 'saint' && player.healTimer > 0) {
      ctx.fillStyle = '#333'; ctx.fillRect(player.x - 20, player.y - 30, 40, 6);
      ctx.fillStyle = '#00ff44'; ctx.fillRect(player.x - 20, player.y - 30, 40 * (player.healTimer / 180), 6);
    }
    if (game.currentPlayerClass.id === 'saint' && player.chargeTime > 30) {
      ctx.beginPath(); ctx.arc(player.x, player.y, player.visualRadius + 5 + Math.sin(game.frame * 0.5) * 3, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffcc00'; ctx.lineWidth = 2; ctx.stroke();
    }
    if (game.currentPlayerClass.id === 'mercenary' && player.shieldActive) {
      ctx.beginPath(); ctx.arc(player.x, player.y, player.visualRadius + 8, 0, Math.PI * 2);
      ctx.strokeStyle = '#00aaff'; ctx.lineWidth = 3; ctx.stroke();
    }
    if (game.currentPlayerClass.id === 'reviver' && !player.hasRevived) {
      ctx.beginPath(); ctx.arc(player.x, player.y, player.visualRadius + 15, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(153,0,255,${0.3 + Math.sin(game.frame * 0.1) * 0.2})`;
      ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.restore();
  }

  for (const particle of world.particles) {
    ctx.globalAlpha = particle.alpha;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
    ctx.fillStyle = particle.color;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // 準心固定於畫布座標，不受螢幕震動影響。
  ctx.strokeStyle = 'rgba(255,0,0,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(input.mouseX, input.mouseY, 8, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(input.mouseX - 14, input.mouseY); ctx.lineTo(input.mouseX - 4, input.mouseY);
  ctx.moveTo(input.mouseX + 4, input.mouseY); ctx.lineTo(input.mouseX + 14, input.mouseY);
  ctx.moveTo(input.mouseX, input.mouseY - 14); ctx.lineTo(input.mouseX, input.mouseY - 4);
  ctx.moveTo(input.mouseX, input.mouseY + 4); ctx.lineTo(input.mouseX, input.mouseY + 14);
  ctx.stroke();

  const level = LEVELS[game.selectedLevelIndex];
  const survivalState = game.survival ?? { wave: 1, elapsedFrames: 0, kills: 0 };
  const stageLabel = document.getElementById('stage-display');
  const livesLabel = document.getElementById('lives-display');
  const bossName = document.getElementById('boss-name');
  const bossBar = document.getElementById('boss-hp-bar');
  const dashBar = document.getElementById('dash-cooldown-bar');
  if (stageLabel) stageLabel.textContent = game.mode === 'survival'
    ? `肉鴿生存 · 第 ${survivalState.wave} 波`
    : `${level.name.split('：')[0]} · ${'★'.repeat(Math.max(1, Math.min(3, game.difficulty)))} · BOSS ${game.currentBossIndex + 1}/${level.bosses.length}`;
  if (livesLabel) livesLabel.textContent = `LIVES: ${'❤️'.repeat(Math.max(0, game.lives))}`;
  const survivalUi = document.getElementById('survival-ui');
  if (survivalUi) survivalUi.style.display = game.mode === 'survival' ? 'flex' : 'none';
  const survivalWave = document.getElementById('survival-wave');
  const survivalTime = document.getElementById('survival-time');
  const survivalKills = document.getElementById('survival-kills');
  if (survivalWave) survivalWave.textContent = `WAVE ${survivalState.wave}`;
  if (survivalTime) {
    const totalSeconds = Math.floor(survivalState.elapsedFrames / 60);
    survivalTime.textContent = `${String(Math.floor(totalSeconds / 60)).padStart(2, '0')}:${String(totalSeconds % 60).padStart(2, '0')}`;
  }
  if (survivalKills) survivalKills.textContent = `KILLS ${survivalState.kills}`;
  if (bossName) bossName.textContent = boss.name || 'BOSS';
  if (bossBar) bossBar.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
  if (dashBar) {
    const ratio = 1 - player.dashCooldown / player.dashMaxCooldown;
    dashBar.style.width = `${Math.max(0, Math.min(1, ratio)) * 100}%`;
    dashBar.style.background = ratio >= 1 ? '#00ffcc' : '#888';
  }
  const message = document.getElementById('center-message');
  if (message) {
    message.textContent = game.message;
    message.style.opacity = game.message ? '1' : '0';
  }
}
