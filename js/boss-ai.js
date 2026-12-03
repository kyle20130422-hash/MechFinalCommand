import { GAME_WIDTH, GAME_HEIGHT } from './config.js';
import { game, boss, player, world } from './state.js';
import { createEnemyBullet, createShockwave, createWarningExplosion, createSniperBeam, createEnergyBarrier, spawnParticles, addScreenShake, showMessage } from './effects.js';
import { sfxHeal } from './audio.js';
import { playerHit } from './combat.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const angleToPlayer = (x = boss.x, y = boss.y) => Math.atan2(player.y - y, player.x - x) * 180 / Math.PI;

function addAimedBullet(speed, color, radius, extra = {}, angleOffset = 0) {
  createEnemyBullet(boss.x, boss.y, angleToPlayer() + angleOffset, speed, color, radius, extra);
}

function fireRadial(count, speed, color, radius, offset = 0, extra = {}) {
  for (let i = 0; i < count; i++) {
    createEnemyBullet(boss.x, boss.y, offset + i * (360 / count), speed, color, radius, extra);
  }
}

function summonMinion(options = {}) {
  if (world.minions.length >= (options.limit ?? 4)) return;
  const angle = Math.random() * Math.PI * 2;
  const distance = 80 + Math.random() * 100;
  const x = clamp(boss.x + Math.cos(angle) * distance, 35, GAME_WIDTH - 35);
  const y = clamp(boss.y + Math.sin(angle) * distance, 35, GAME_HEIGHT - 35);
  world.minions.push({
    x, y,
    hp: options.hp ?? 30,
    radius: options.radius ?? 14,
    color: options.color ?? '#3a3',
    explosive: Boolean(options.explosive),
    moveSpeed: options.moveSpeed ?? 0,
    fuse: options.fuse ?? 0,
    attackTimer: options.attackTimer ?? 70,
    type: options.type ?? 'soldier'
  });
  spawnParticles(x, y, options.color ?? '#3a3', 20);
}

export function updateBossAI() {
  if (game.paused || game.state === 'GAMEOVER' || game.state === 'VICTORY') return;
  if (!boss.active) {
    boss.x += (boss.targetX - boss.x) * 0.05;
    boss.y += (boss.targetY - boss.y) * 0.05;
    return;
  }

  boss.timer1++;
  if (boss.hitFlash > 0) boss.hitFlash--;
  if (boss.kind !== 'core' && boss.phase === 0 && boss.hp < boss.maxHp * 0.5) {
    boss.phase = 1;
    showMessage('DANGER: BOSS POWER UP!', 70);
    spawnParticles(boss.x, boss.y, '#ffffff', 45);
    addScreenShake(10, 20);
  }

  const baseSpeedMultiplier = boss.kind === 'core'
    ? (boss.phase >= 2 ? 1.5 : boss.phase === 1 ? 1.25 : 1)
    : (boss.phase === 1 ? 1.28 : 1);
  const speedMultiplier = baseSpeedMultiplier * (game.difficulty === 2 ? 1.12 : 1);
  trackPlayerMovement();
  switch (boss.kind) {
    case 'rifle': updateRifleBoss(speedMultiplier); break;
    case 'butcher': updateButcherBoss(speedMultiplier); break;
    case 'charger': updateChargerBoss(speedMultiplier); break;
    case 'bomber': updateBomberBoss(speedMultiplier); break;
    case 'general': updateGeneralBoss(speedMultiplier); break;
    case 'core': updateCoreBoss(speedMultiplier); break;
    case 'nun': updateNunBoss(speedMultiplier); break;
    case 'pope': updatePopeBoss(speedMultiplier); break;
    case 'vampire': updateVampireBoss(speedMultiplier); break;
    case 'cultLeader': updateCultLeader(speedMultiplier); break;
    case 'bulletStorm': updateBulletStorm(speedMultiplier); break;
    case 'ghost': updateGhostBoss(speedMultiplier); break;
    case 'mother': updateMotherBoss(speedMultiplier); break;
    case 'singularity': updateSingularityBoss(speedMultiplier); break;
    case 'mimic': updateMimicBoss(speedMultiplier); break;
    case 'sniper': updateSniperBoss(speedMultiplier); break;
    case 'bishop': updateBishopBoss(speedMultiplier); break;
    case 'observer': updateObserverBoss(speedMultiplier); break;
    case 'watcher': updateWatcherBoss(speedMultiplier); break;
    case 'prototype': updatePrototypeBoss(speedMultiplier); break;
    default: break;
  }
  if (game.difficulty === 2 && boss.active) updateTwoStarBossAttack(speedMultiplier);
}

function updateRifleBoss(multiplier) {
  if (boss.timer1 % 120 === 0) boss.targetX = Math.random() * 500 + 100;
  boss.x += (boss.targetX - boss.x) * 0.02;
  const interval = boss.phase ? 70 : 100;
  if (boss.timer1 % interval === 0) boss.timer2 = boss.phase ? 6 : 3;
  if (boss.timer2 > 0 && boss.timer1 % 8 === 0) {
    addAimedBullet(6 * multiplier, '#ffaa00', 6);
    boss.timer2--;
  }
}

function updateButcherBoss(multiplier) {
  boss.y += (player.y - 300 - boss.y) * 0.005;
  boss.x += (player.x - boss.x) * 0.005;
  if (boss.timer1 % (boss.phase ? 90 : 150) === 0) {
    const angle = angleToPlayer() * Math.PI / 180;
    world.axes.push({ x: boss.x, y: boss.y, vx: Math.cos(angle) * 7 * multiplier, vy: Math.sin(angle) * 7 * multiplier, returnTimer: 45, radius: 20 });
  }
}

function updateChargerBoss(multiplier) {
  if (boss.timer1 % 180 === 0) boss.targetX = boss.x < 350 ? 550 : 150;
  boss.x += (boss.targetX - boss.x) * 0.02;
  boss.y += (150 - boss.y) * 0.05;
  const activeFrames = boss.phase ? 95 : 62;
  if (boss.timer1 % 120 < activeFrames && game.frame % 4 === 0) {
    const sweep = Math.sin(game.frame * 0.1) * 30;
    createEnemyBullet(boss.x, boss.y, 90 + sweep, 8 * multiplier, '#00ffff', 5);
  }
}

function updateBomberBoss(multiplier) {
  if (boss.timer1 % 150 === 0) boss.targetX = boss.x > 350 ? 100 : 600;
  boss.x += (boss.targetX - boss.x) * 0.03;
  if (boss.timer1 % (boss.phase ? 62 : 90) === 0) {
    createWarningExplosion(player.x, player.y, { warningFrames: 60, maxRadius: 105, color: '#ff5500' });
  }
  if (boss.phase && boss.timer1 % 120 === 0) addAimedBullet(5.5 * multiplier, '#ffcc33', 7);
}

function updateGeneralBoss(multiplier) {
  boss.isShielded = world.minions.length > 0;
  const summonInterval = boss.phase ? 160 : 250;
  if (boss.timer1 % summonInterval === 0) summonMinion({ hp: 25, radius: 15, color: '#33aa33', limit: 3 });
  if (game.frame % 120 === 0) {
    for (const minion of world.minions) {
      const angle = Math.atan2(player.y - minion.y, player.x - minion.x) * 180 / Math.PI;
      const radians = angle * Math.PI / 180;
      createEnemyBullet(minion.x, minion.y, angle, 4 * multiplier, '#55dd55', 5);
    }
  }
}

function fireCoreRing(count, speed, color, radius, offset = 0, gapCount = 0, gapWidth = 0) {
  // 神體的高階環形彈幕會留下旋轉安全缺口，讓玩家仍能靠走位破解。
  const gapOffset = boss.timer1 * 0.72;
  for (let i = 0; i < count; i++) {
    const angle = offset + i * (360 / count);
    let blocked = false;
    for (let gap = 0; gap < gapCount; gap++) {
      const center = gapOffset + gap * (360 / gapCount);
      const delta = ((angle - center + 540) % 360) - 180;
      if (Math.abs(delta) < gapWidth / 2) { blocked = true; break; }
    }
    if (!blocked) createEnemyBullet(boss.x, boss.y, angle, speed, color, radius, { coreJudgement: true });
  }
}

function fireCoreBeam(angle, options = {}) {
  const radians = angle * Math.PI / 180;
  const reach = GAME_WIDTH + GAME_HEIGHT;
  createSniperBeam(
    boss.x - Math.cos(radians) * reach,
    boss.y - Math.sin(radians) * reach,
    boss.x + Math.cos(radians) * reach,
    boss.y + Math.sin(radians) * reach,
    { warningFrames: options.warningFrames ?? 48, activeFrames: options.activeFrames ?? 11,
      width: options.width ?? 16, color: options.color ?? '#fff0b8' }
  );
}

function updateCoreBoss(multiplier) {
  // 三階段神體：普通裁決、神體解放、終焉神罰。
  if (boss.phase === 0 && boss.hp <= boss.maxHp * 0.58) {
    boss.phase = 1;
    showMessage('DIVINE CORE AWAKENED', 95);
    spawnParticles(boss.x, boss.y, '#e8dcff', 85, 9);
    addScreenShake(12, 26);
  } else if (boss.phase === 1 && boss.hp <= boss.maxHp * 0.27) {
    boss.phase = 2;
    showMessage('FINAL JUDGEMENT: GOD CORE UNSEALED', 120);
    spawnParticles(boss.x, boss.y, '#fff2ba', 150, 12);
    addScreenShake(18, 36);
  }

  // 神體在場中央浮游，後兩階段移動更頻繁，避免玩家固定站位輸出。
  const drift = boss.phase >= 2 ? 145 : boss.phase === 1 ? 115 : 75;
  boss.targetX = 350 + Math.sin(boss.timer1 * (boss.phase >= 2 ? 0.027 : 0.018)) * drift;
  boss.targetY = (boss.phase >= 2 ? 205 : 175) + Math.cos(boss.timer1 * 0.014) * (boss.phase >= 2 ? 62 : 35);
  boss.x += (boss.targetX - boss.x) * (boss.phase >= 2 ? 0.055 : 0.035);
  boss.y += (boss.targetY - boss.y) * 0.035;

  const cycleLength = boss.phase >= 2 ? 190 : boss.phase === 1 ? 220 : 245;
  const cycle = boss.timer1 % cycleLength;
  const aimX = clamp(player.x + game.behavior.velocityX * (boss.phase >= 2 ? 30 : 20), 12, GAME_WIDTH - 12);
  const aimY = clamp(player.y + game.behavior.velocityY * (boss.phase >= 2 ? 30 : 20), 12, GAME_HEIGHT - 12);
  const aimedAngle = Math.atan2(aimY - boss.y, aimX - boss.x) * 180 / Math.PI;

  if (boss.phase < 2) boss.isShielded = false;
  else {
    // 終焉階段每輪開場短暫展開無敵神環，並顯示可辨識的開盾／破盾節奏。
    boss.isShielded = cycle < 42;
    if (cycle === 1) {
      showMessage('DIVINE AEGIS: WAIT FOR THE OPENING', 58);
      spawnParticles(boss.x, boss.y, '#fff0b8', 34, 6);
    }
    if (cycle === 42) showMessage('DIVINE AEGIS DOWN: ATTACK NOW', 55);
  }

  if (boss.phase === 0) {
    if (cycle === 35) fireRadial(24, 4.4 * multiplier, '#ffffff', 7, 0);
    if (cycle === 112) {
      for (const offset of [-18, -9, 0, 9, 18]) addAimedBullet(5.1 * multiplier, '#f1dcff', 6, {}, offset);
    }
    if (cycle === 178) createShockwave(boss.x, boss.y, { maxRadius: 590, speed: 5.2, width: 16, color: '#e7dcff' });
  } else if (boss.phase === 1) {
    if (cycle === 28) {
      fireCoreRing(34, 5.1 * multiplier, '#fff0b8', 7, boss.attackAngle, 3, 28);
      boss.attackAngle += 13;
    }
    if (cycle === 82) {
      fireCoreRing(34, 5.5 * multiplier, '#d9c5ff', 6, boss.attackAngle + 5, 3, 28);
      boss.attackAngle += 19;
    }
    if (cycle === 132) {
      fireCoreBeam(aimedAngle, { warningFrames: 46, activeFrames: 12, width: 17, color: '#fff0b8' });
      showMessage('DIVINE JUDGEMENT BEAM', 50);
    }
    if (cycle === 184) {
      createShockwave(boss.x, boss.y, { maxRadius: 620, speed: 6.4, width: 18, color: '#e7dcff' });
      for (const offset of [-14, 0, 14]) addAimedBullet(5.8 * multiplier, '#ffb5e8', 7, {}, offset);
    }
  } else {
    if (cycle === 47) {
      // 開盾結束後的第一輪是四向旋轉彈幕，安全缺口也隨時間旋轉。
      fireCoreRing(48, 6.0 * multiplier, '#fff4c9', 8, boss.attackAngle, 4, 24);
      fireCoreRing(32, 5.0 * multiplier, '#cbb6ff', 6, boss.attackAngle + 5.625, 4, 24);
      boss.attackAngle += 23;
    }
    if (cycle === 88) {
      fireCoreBeam(aimedAngle, { warningFrames: 40, activeFrames: 14, width: 21, color: '#fff0a6' });
      fireCoreBeam(aimedAngle + 90, { warningFrames: 52, activeFrames: 12, width: 16, color: '#d4c5ff' });
      showMessage('CROSS JUDGEMENT', 48);
    }
    if (cycle === 137) {
      createShockwave(boss.x, boss.y, { maxRadius: 650, speed: 7.2, width: 21, color: '#fff0b8' });
      createShockwave(boss.x, boss.y, { startRadius: 28, maxRadius: 560, speed: 5.8, width: 13, color: '#bda7ff' });
    }
    if (cycle === 164) {
      for (let offset = -30; offset <= 30; offset += 10) addAimedBullet(6.2 * multiplier, '#ff7777', 7, {}, offset);
    }
  }
}

// 第二關 1：修女的子彈碰到畫面邊界後，會在撞擊點產生向外擴散的衝擊波。
function updateNunBoss(multiplier) {
  if (boss.timer1 % 115 === 0) boss.targetX = 80 + Math.random() * 540;
  boss.x += (boss.targetX - boss.x) * 0.035;
  boss.y += (150 - boss.y) * 0.035;
  const interval = boss.phase ? 58 : 82;
  if (boss.timer1 % interval === 0) {
    const base = angleToPlayer();
    const spread = boss.phase ? [-20, -10, 0, 10, 20] : [-12, 0, 12];
    for (const offset of spread) {
      addAimedBullet(5.2 * multiplier, '#f3dfff', 7, { wallWave: true, waveColor: '#e8caff' }, offset);
    }
  }
}

// 第二關 2：教皇的環形衝擊波從自身向外擴散；隱形彈完全不繪製。
function updatePopeBoss(multiplier) {
  boss.x += (350 - boss.x) * 0.025;
  boss.y += (155 - boss.y) * 0.025;
  if (boss.timer1 % (boss.phase ? 115 : 155) === 0) {
    createShockwave(boss.x, boss.y, { maxRadius: 620, speed: 5.2, width: 13, color: '#ffe6a1' });
  }
  if (boss.timer1 % (boss.phase ? 54 : 76) === 0) {
    const spread = boss.phase ? [-8, 0, 8] : [0];
    for (const offset of spread) addAimedBullet(7.4 * multiplier, '#ffffff', 6, { hidden: true }, offset);
  }
}

// 第二關 3：一般攻擊命中後吸血；血彈有機率一擊斃命，但會扣除 Boss 自身生命。
function updateVampireBoss(multiplier) {
  boss.x += (player.x - boss.x) * 0.003;
  boss.y += (145 - boss.y) * 0.018;
  const interval = boss.phase ? 48 : 66;
  if (boss.timer1 % interval === 0) {
    const base = angleToPlayer();
    for (const offset of [-13, 0, 13]) {
      addAimedBullet(5.8 * multiplier, '#e34870', 7, { lifeSteal: 28 }, offset);
    }
    if (Math.random() < (boss.phase ? 0.2 : 0.13) && boss.hp > boss.maxHp * 0.18) {
      const healthCost = Math.min(boss.hp - 1, Math.ceil(boss.maxHp * 0.09));
      boss.hp -= healthCost;
      createEnemyBullet(boss.x, boss.y, base, 6.2 * multiplier, '#24000d', 9, { oneShot: true, color: '#24000d' });
      showMessage('WARNING: LETHAL BLOOD ROUND', 55);
      spawnParticles(boss.x, boss.y, '#a50036', 20, 7);
    }
  }
}

// 第二關 4：邪教主召喚會追逐玩家並自爆的傀儡；傀儡存活時替 Boss 提供護盾。
function updateCultLeader(multiplier) {
  boss.isShielded = world.minions.some(minion => minion.explosive);
  const interval = boss.phase ? 115 : 165;
  if (boss.timer1 % interval === 0) {
    summonMinion({ hp: 34, radius: 16, color: '#be65df', explosive: true, moveSpeed: boss.phase ? 1.65 : 1.25, fuse: 190, limit: 4 });
  }
  if (boss.timer1 % (boss.phase ? 66 : 95) === 0) addAimedBullet(5.2 * multiplier, '#c77aff', 7, {}, -10);
  if (boss.timer1 % (boss.phase ? 66 : 95) === 0) addAimedBullet(5.2 * multiplier, '#c77aff', 7, {}, 10);
}

// 第三關 1：密集環形彈幕，第二階段進一步縮短射擊間隔。
function updateBulletStorm(multiplier) {
  if (boss.timer1 % 140 === 0) boss.targetX = 100 + Math.random() * 500;
  boss.x += (boss.targetX - boss.x) * 0.025;
  const interval = boss.phase ? 72 : 105;
  if (boss.timer1 % interval === 0) {
    boss.attackAngle += boss.phase ? 17 : 11;
    fireRadial(boss.phase ? 54 : 42, 4.5 * multiplier, '#55e6e6', 5, boss.attackAngle);
    if (boss.phase) {
      const base = angleToPlayer();
      for (let offset = -25; offset <= 25; offset += 10) addAimedBullet(5.8, '#ffffff', 4, {}, offset);
    }
  }
}

// 第三關 2：消失、瞬移、分身與重新現身時的環形突襲。
function updateGhostBoss(multiplier) {
  if (boss.hiddenTimer > 0) {
    boss.hiddenTimer--;
    boss.isHidden = true;
    if (boss.hiddenTimer === 0) {
      boss.isHidden = false;
      const side = Math.random() < 0.5 ? -1 : 1;
      boss.x = clamp(player.x + side * (150 + Math.random() * 70), 55, GAME_WIDTH - 55);
      boss.y = clamp(player.y - 150 + (Math.random() - 0.5) * 100, 55, 390);
      createShockwave(boss.x, boss.y, { maxRadius: 210, speed: 7, width: 12, color: '#9ba8ff' });
      for (let i = 0; i < 3; i++) {
        const angle = i * Math.PI * 2 / 3;
        world.bossDecoys.push({ x: boss.x + Math.cos(angle) * 58, y: boss.y + Math.sin(angle) * 58, radius: boss.radius * 0.72, color: '#8c9dff', life: 100 });
      }
      spawnParticles(boss.x, boss.y, '#aab5ff', 35, 7);
    }
    return;
  }
  boss.isHidden = false;
  if (boss.timer1 % 250 === 1) {
    boss.hiddenTimer = boss.phase ? 58 : 45;
    boss.isHidden = true;
    showMessage('PHASE SHIFT', 50);
    spawnParticles(boss.x, boss.y, '#9ba8ff', 45, 6);
    return;
  }
  if (boss.timer1 % (boss.phase ? 60 : 86) === 0) {
    addAimedBullet(6.4 * multiplier, '#aab5ff', 6, {}, -8);
    addAimedBullet(6.4 * multiplier, '#aab5ff', 6, {}, 8);
  }
  boss.x += (player.x + Math.sin(boss.timer1 * 0.035) * 90 - boss.x) * 0.012;
}

// 第三關 3：召喚護衛無人機，低血量時啟動修復；修復期間受到攻擊便會中斷。
function updateMotherBoss(multiplier) {
  boss.x += (350 + Math.sin(boss.timer1 * 0.012) * 125 - boss.x) * 0.018;
  boss.y += (150 - boss.y) * 0.025;
  if (boss.timer1 % (boss.phase ? 115 : 155) === 0) {
    summonMinion({ hp: 55, radius: 13, color: '#d18aff', moveSpeed: 0.65, type: 'motherDrone', attackTimer: 85, limit: 3 });
  }
  if (!boss.repairing && boss.hp < boss.maxHp * 0.68 && boss.timer1 % 250 === 0) {
    boss.repairing = true;
    boss.repairTimer = boss.phase ? 65 : 85;
    showMessage('MOTHER CORE REPAIRING', 70);
  }
  if (boss.repairing) {
    boss.repairTimer--;
    if (boss.repairTimer <= 0) {
      boss.repairing = false;
      const recovered = Math.ceil(boss.maxHp * 0.12);
      boss.hp = Math.min(boss.maxHp, boss.hp + recovered);
      spawnParticles(boss.x, boss.y, '#e3aaff', 60, 8);
      sfxHeal();
      showMessage('CORE RESTORED', 50);
    }
  }
  if (boss.timer1 % (boss.phase ? 65 : 90) === 0) addAimedBullet(5.3 * multiplier, '#d18aff', 7);
}

// 第三關 4：重力場吸引玩家，黑洞彈命中地面後留下持續引力井。
function updateSingularityBoss(multiplier) {
  const cycle = boss.timer1 % 240;
  boss.gravityActive = cycle < (boss.phase ? 150 : 110);
  if (cycle === 1 && boss.gravityActive) showMessage('GRAVITY COLLAPSE', 65);
  boss.x += (350 + Math.sin(boss.timer1 * 0.01) * 85 - boss.x) * 0.02;
  boss.y += (230 + Math.cos(boss.timer1 * 0.014) * 45 - boss.y) * 0.02;
  if (boss.timer1 % (boss.phase ? 125 : 175) === 0) {
    addAimedBullet(3.3 * multiplier, '#17121f', 13, { blackHole: true, color: '#17121f', maxAge: 115 });
  }
  if (boss.phase && boss.timer1 % 90 === 0) fireRadial(12, 4.2, '#7b5c9e', 5, boss.timer1 * 2);
}


function fireTwoStarFan(speed, color, radius, offsets, extra = {}) {
  for (const offset of offsets) addAimedBullet(speed, color, radius, { ...extra, twoStar: true }, offset);
}

function fireTwoStarRing(count, speed, color, radius, offset = 0, extra = {}) {
  for (let i = 0; i < count; i++) {
    createEnemyBullet(boss.x, boss.y, offset + i * (360 / count), speed, color, radius, { ...extra, twoStar: true });
  }
}

// 每隻 Boss 的副攻擊與原本 AI 計時器分開運作，能和主招式形成複合彈幕。
function updateTwoStarBossAttack(multiplier) {
  const empowered = boss.phase >= 1;
  const speed = multiplier * (empowered ? 1.08 : 1);
  const interval = empowered ? 84 : 108;
  if (boss.timer1 % interval !== 0) return;

  switch (boss.kind) {
    case 'rifle':
      // 步槍兵：點射之外加入五方向交叉壓制射擊。
      fireTwoStarFan(5.4 * speed, '#ffca70', 5, [-26, -13, 0, 13, 26]); break;
    case 'butcher':
      // 屠夫：重斧揮擊後追加近身屠戮震波與碎刃。
      createShockwave(boss.x, boss.y, { maxRadius: 330, speed: 7.2, width: 15, color: '#d94d4d' });
      fireTwoStarFan(4.8 * speed, '#ff7770', 6, [-20, 0, 20]); break;
    case 'charger': {
      // 衝鋒兵：標記玩家預判位置，配合直線掃射形成衝撞區。
      const tx = clamp(player.x + game.behavior.velocityX * 18, 65, GAME_WIDTH - 65);
      const ty = clamp(player.y + game.behavior.velocityY * 18, 90, GAME_HEIGHT - 65);
      createWarningExplosion(tx, ty, { warningFrames: 42, maxRadius: 86, color: '#4de8f0', source: 'twoStar-charger' });
      fireTwoStarFan(6.2 * speed, '#7af8ff', 5, [-12, 0, 12]); break;
    }
    case 'bomber': {
      // 爆破兵：原本單點轟炸擴展為三點交錯轟炸，保留預警時間。
      const dx = clamp(game.behavior.velocityX * 14, -52, 52);
      const dy = clamp(game.behavior.velocityY * 14, -42, 42);
      createWarningExplosion(clamp(player.x - 74 + dx, 55, GAME_WIDTH - 55), clamp(player.y + dy, 55, GAME_HEIGHT - 55), { warningFrames: 48, maxRadius: 82, color: '#ff823f', source: 'twoStar-bomber' });
      createWarningExplosion(clamp(player.x + 74 + dx, 55, GAME_WIDTH - 55), clamp(player.y - dy, 55, GAME_HEIGHT - 55), { warningFrames: 48, maxRadius: 82, color: '#ffbd45', source: 'twoStar-bomber' });
      fireTwoStarFan(5.3 * speed, '#ffd46a', 6, [-10, 10]); break;
    }
    case 'general':
      // 將軍：本體發出集結號令，多方向軍令彈幕掩護部屬。
      fireTwoStarRing(12, 3.8 * speed, '#83e18a', 6, boss.timer1 * 1.7, { commandVolley: true });
      fireTwoStarFan(5.0 * speed, '#a9ff9e', 5, [-8, 8], { commandVolley: true }); break;
    case 'sniper':
      // 狙擊手：雷射鎖定期間加入精準散射，逼迫玩家改變路線。
      fireTwoStarFan(6.4 * speed, '#ffe39a', 5, [-9, 0, 9], { precisionRound: true }); break;
    case 'nun':
      // 修女：祈禱波彈以外，再敲出大範圍聖音衝擊環。
      createShockwave(boss.x, boss.y, { maxRadius: 400, speed: 6.2, width: 13, color: '#e8caff' });
      fireTwoStarFan(5.6 * speed, '#f7eaff', 6, [-16, 0, 16], { wallWave: true, waveColor: '#e8caff' }); break;
    case 'pope':
      // 教皇：衝擊波與隱形裁決彈之外，再展開可見聖徽彈環。
      fireTwoStarRing(16, 3.9 * speed, '#fff0b8', 6, boss.timer1 * 1.25, { holySigil: true }); break;
    case 'vampire':
      // 吸血鬼：血刃彈附加吸血效果，形成寬幅扇形追擊。
      fireTwoStarFan(5.7 * speed, '#ff527c', 7, [-30, -15, 0, 15, 30], { lifeSteal: 22, bloodBlade: true }); break;
    case 'cultLeader':
      // 邪教主：召喚爆炸傀儡的同時，追加獻祭符文環。
      fireTwoStarRing(10, 4.1 * speed, '#c77aff', 6, boss.timer1 * -1.4, { ritualRune: true });
      fireTwoStarFan(5.0 * speed, '#e0a2ff', 5, [-12, 12], { ritualRune: true }); break;
    case 'bishop':
      // 主教：能量牆切割空間時，金色審判彈從本體擴散。
      fireTwoStarRing(14, 4.0 * speed, '#ffe4a0', 7, boss.timer1 * 1.8, { judgmentShard: true }); break;
    case 'core':
      // 神體：複合神諭彈幕保留旋轉安全缺口，避免全屏封鎖。
      for (let i = 0; i < 32; i++) {
        const angle = boss.attackAngle + i * (360 / 32);
        const gapAngle = boss.timer1 * 0.82;
        const delta = ((angle - gapAngle + 540) % 360) - 180;
        if (Math.abs(delta) < 18 || Math.abs(Math.abs(delta) - 180) < 18) continue;
        createEnemyBullet(boss.x, boss.y, angle, 4.8 * speed, '#fff0bd', 7, { twoStar: true, coreJudgement: true });
      }
      boss.attackAngle += 9; break;
    case 'bulletStorm':
      // 積光兵：主環形彈幕之外，再加一層反向旋轉的內圈彈。
      fireTwoStarRing(24, 3.4 * speed, '#9afff4', 4, -boss.timer1 * 2.1, { innerSpiral: true }); break;
    case 'ghost':
      // 幽靈：以分身殘影為中心布下延遲爆點，並以幻影彈掩護瞬移。
      for (let i = 0; i < 3; i++) {
        const angle = (boss.timer1 * 2 + i * 120) * Math.PI / 180;
        const x = clamp(boss.x + Math.cos(angle) * 92, 45, GAME_WIDTH - 45);
        const y = clamp(boss.y + Math.sin(angle) * 92, 45, GAME_HEIGHT - 45);
        createWarningExplosion(x, y, { warningFrames: 50, maxRadius: 76, color: '#9ba8ff', source: 'twoStar-ghost' });
      }
      fireTwoStarFan(5.2 * speed, '#c7ceff', 5, [-14, 0, 14], { phantomRound: true }); break;
    case 'mother':
      // 母體：護衛無人機同步鎖定玩家，與本體修復／召喚循環形成夾擊。
      if (world.minions.length) for (const minion of world.minions.slice(0, 3)) {
        const angle = Math.atan2(player.y - minion.y, player.x - minion.x) * 180 / Math.PI;
        createEnemyBullet(minion.x, minion.y, angle, 4.6 * speed, '#efb4ff', 5, { twoStar: true, droneVolley: true });
      }
      fireTwoStarFan(5.3 * speed, '#e5a8ff', 6, [-18, 0, 18], { droneVolley: true }); break;
    case 'singularity':
      // 奇點：黑洞彈與重力井運作時，外圈也會釋放緩速引力碎片。
      fireTwoStarRing(12, 3.1 * speed, '#8c73b8', 7, boss.timer1 * 1.6, { gravityShard: true }); break;
    case 'observer':
      // 監視者：反射玩家彈幕之餘，發射帶反射標記的數據截擊彈。
      fireTwoStarFan(5.4 * speed, '#7ff2ff', 6, [-24, -12, 0, 12, 24], { reflected: true, dataIntercept: true }); break;
    case 'watcher': {
      // 觀測者：預判彈幕之外，再轟炸玩家速度向量前方的兩個逃生點。
      const lx = clamp(player.x + game.behavior.velocityX * 34, 65, GAME_WIDTH - 65);
      const ly = clamp(player.y + game.behavior.velocityY * 34, 65, GAME_HEIGHT - 65);
      createWarningExplosion(clamp(lx - 58, 50, GAME_WIDTH - 50), ly, { warningFrames: 58, maxRadius: 92, color: '#76d9ff', source: 'twoStar-watcher' });
      createWarningExplosion(clamp(lx + 58, 50, GAME_WIDTH - 50), ly, { warningFrames: 58, maxRadius: 92, color: '#76d9ff', source: 'twoStar-watcher' });
      fireTwoStarFan(5.8 * speed, '#a5e9ff', 5, [-10, 10], { homing: true, adaptive: true }); break;
    }
    case 'prototype': {
      // 原型仿生體：依目前模仿的機體風格改變第二波攻擊色彩。
      const styleColor = { rifleman:'#e1efff', saint:'#ffe28a', mercenary:'#ffac58', assassin:'#ff7777', reviver:'#c9a5ff' }[boss.prototypeStyle] ?? '#d9e6f5';
      fireTwoStarFan(5.5 * speed, styleColor, 6, [-20, -10, 0, 10, 20], { prototypeCopy: true }); break;
    }
    case 'mimic': {
      // 仿生人：依玩家機體調整副攻擊，保留角色模仿主招式。
      const classId = game.currentPlayerClass.id;
      const color = { rifleman:'#56dfff', saint:'#ffe16b', mercenary:'#ffac58', assassin:'#ff6464', reviver:'#bd72ff' }[classId] ?? '#e7edf5';
      const spread = classId === 'assassin' ? [-34,-17,0,17,34] : classId === 'reviver' ? [-22,-11,0,11,22] : [-26,-13,0,13,26];
      fireTwoStarFan(5.8 * speed, color, 6, spread, { mimicCopy: classId }); break;
    }
    default: break;
  }
}

// 通用戰術分析：連續衝刺、長時間遠距離或黏著近戰，都會引來不同反制。
// 共用的只有玩家移動軌跡取樣，不在這裡替所有 Boss 發射相同的三連射或追蹤彈。
function trackPlayerMovement() {
  if (game.state !== 'PLAYING') return;
  const behavior = game.behavior;
  const dx = player.x - behavior.lastX;
  const dy = player.y - behavior.lastY;
  behavior.velocityX = behavior.velocityX * 0.68 + dx * 0.32;
  behavior.velocityY = behavior.velocityY * 0.68 + dy * 0.32;
  behavior.wasDashing = player.isDashing;
  behavior.lastX = player.x;
  behavior.lastY = player.y;
}

// 第一關追加 Boss：先以雷射線預告玩家預測位置，再沿整條射線狙擊。
function updateSniperBoss(multiplier) {
  boss.x += (player.x > boss.x ? 1 : -1) * 0.45;
  boss.x = clamp(boss.x, 75, GAME_WIDTH - 75);
  boss.y += (135 - boss.y) * 0.025;
  const interval = boss.phase ? 128 : 172;
  if (boss.timer1 % interval === 0) {
    const leadX = clamp(player.x + game.behavior.velocityX * 28, 15, GAME_WIDTH - 15);
    const leadY = clamp(player.y + game.behavior.velocityY * 28, 15, GAME_HEIGHT - 15);
    createSniperBeam(boss.x, boss.y, leadX, leadY, { warningFrames: boss.phase ? 40 : 52, activeFrames: 8, width: 13, color: '#ffd76a' });
    showMessage('SNIPER LOCK: MOVE NOW', 45);
    spawnParticles(boss.x, boss.y, '#ffd76a', 14, 4);
  }
  if (boss.phase && boss.timer1 % 95 === 0) addAimedBullet(5.7 * multiplier, '#ffe8a5', 6);
}

// 第二關追加 Boss：交替放下橫向／縱向能量牆，並留下明確的安全缺口。
function updateBishopBoss(multiplier) {
  boss.x += (350 + Math.sin(boss.timer1 * 0.012) * 125 - boss.x) * 0.025;
  boss.y += (150 - boss.y) * 0.025;
  const interval = boss.phase ? 165 : 215;
  if (boss.timer1 % interval === 1) {
    boss.barrierAxis = boss.barrierAxis === 'horizontal' ? 'vertical' : 'horizontal';
    const playerAxis = boss.barrierAxis === 'horizontal' ? player.x : player.y;
    const safeCenter = clamp(playerAxis + (Math.random() - 0.5) * 180, 100, 600);
    createEnergyBarrier(boss.barrierAxis, safeCenter, {
      position: boss.barrierAxis === 'horizontal' ? 320 + Math.random() * 90 : 320 + Math.random() * 90,
      gapSize: boss.phase ? 138 : 172,
      warningFrames: boss.phase ? 38 : 50,
      activeFrames: boss.phase ? 110 : 92,
      thickness: 38,
      color: '#f0d17b'
    });
    showMessage('BISHOP: SANCTUARY SEALED', 45);
    addScreenShake(3, 8);
  }
  if (boss.timer1 % (boss.phase ? 62 : 86) === 0) {
    addAimedBullet(5.3 * multiplier, '#e9d99e', 7, {}, -9);
    addAimedBullet(5.3 * multiplier, '#e9d99e', 7, {}, 9);
  }
}

// 第三關追加 Boss：鎖定靠近本體的玩家彈幕，轉向後反射回玩家。
function updateObserverBoss(multiplier) {
  boss.x += (350 + Math.sin(boss.timer1 * 0.016) * 150 - boss.x) * 0.02;
  boss.y += (155 + Math.cos(boss.timer1 * 0.013) * 55 - boss.y) * 0.02;
  if (boss.reflectCooldown > 0) boss.reflectCooldown--;
  if (boss.reflectCooldown <= 0) {
    const candidates = [];
    for (let i = world.playerBullets.length - 1; i >= 0; i--) {
      const bullet = world.playerBullets[i];
      const dx = boss.x - bullet.x;
      const dy = boss.y - bullet.y;
      const distance = Math.hypot(dx, dy);
      const approaching = bullet.vx * dx + bullet.vy * dy > 0;
      if (distance < 235 && approaching) candidates.push({ index: i, bullet });
    }
    const limit = boss.phase ? 8 : 5;
    if (candidates.length) {
      for (const candidate of candidates.slice(0, limit)) {
        const bullet = candidate.bullet;
        const angle = Math.atan2(player.y - bullet.y, player.x - bullet.x) * 180 / Math.PI;
        const speed = Math.max(4.4, Math.min(9, Math.hypot(bullet.vx, bullet.vy) * 0.92));
        createEnemyBullet(bullet.x, bullet.y, angle, speed * multiplier, '#9cf4ff', Math.max(5, bullet.radius), { reflected: true });
        world.playerBullets.splice(candidate.index, 1);
      }
      // 刪除索引由大至小可避免陣列位移；候選陣列已按倒序建立。
      boss.reflectCooldown = boss.phase ? 105 : 138;
      showMessage('PROJECTILE REFLECTION', 48);
      spawnParticles(boss.x, boss.y, '#74e8ff', 25, 5);
    } else if (boss.timer1 % 185 === 0) {
      const angle = angleToPlayer();
      for (const offset of [-18, -9, 0, 9, 18]) addAimedBullet(5.7 * multiplier, '#9cf4ff', 6, { reflected: true }, offset);
      boss.reflectCooldown = 70;
    }
  }
  if (boss.timer1 % (boss.phase ? 72 : 105) === 0) {
    const base = angleToPlayer();
    addAimedBullet(4.8 * multiplier, '#4ab9d0', 7, {}, -24);
    addAimedBullet(4.8 * multiplier, '#4ab9d0', 7, {}, 24);
  }
}

// 第四關追加 Boss：觀測玩家移動方向，預判射擊並延遲轟炸玩家站位。
function updateWatcherBoss(multiplier) {
  boss.x += (350 + Math.sin(boss.timer1 * 0.01) * 115 - boss.x) * 0.018;
  boss.y += (145 - boss.y) * 0.025;
  if (boss.timer1 % (boss.phase ? 76 : 105) === 0) {
    const leadX = clamp(player.x + game.behavior.velocityX * 24, 25, GAME_WIDTH - 25);
    const leadY = clamp(player.y + game.behavior.velocityY * 24, 25, GAME_HEIGHT - 25);
    const aim = Math.atan2(leadY - boss.y, leadX - boss.x) * 180 / Math.PI;
    for (const offset of [-7, 0, 7]) createEnemyBullet(boss.x, boss.y, aim + offset, 6.2 * multiplier, '#77d4ff', 6, { homing: boss.phase === 1, adaptive: true });
  }
  if (boss.timer1 % (boss.phase ? 155 : 205) === 0) {
    const targetX = clamp(player.x + game.behavior.velocityX * 30, 70, GAME_WIDTH - 70);
    const targetY = clamp(player.y + game.behavior.velocityY * 30, 70, GAME_HEIGHT - 70);
    createWarningExplosion(targetX, targetY, { warningFrames: 55, maxRadius: 128, color: '#75cfff', source: 'watcher' });
    showMessage('OBSERVATION LOCK: BREAK PATTERN', 48);
  }
}

function firePrototypeStyle(style, multiplier) {
  if (style === 'rifleman') {
    const aim = angleToPlayer();
    for (const offset of [-16, -8, 0, 8, 16]) addAimedBullet(6.6 * multiplier, '#e1efff', 6, {}, offset);
  } else if (style === 'saint') {
    for (const offset of [-5, 0, 5]) addAimedBullet(8.6 * multiplier, '#ffe28a', 9, {}, offset);
    spawnParticles(boss.x, boss.y, '#ffe28a', 18, 5);
  } else if (style === 'mercenary') {
    const angle = angleToPlayer() * Math.PI / 180;
    for (const offset of [-0.2, 0.2]) world.axes.push({ x: boss.x, y: boss.y, vx: Math.cos(angle + offset) * 7.2 * multiplier, vy: Math.sin(angle + offset) * 7.2 * multiplier, returnTimer: 42, radius: 18 });
  } else if (style === 'assassin') {
    boss.prototypeDashTimer = boss.phase ? 24 : 18;
    boss.prototypeDashHit = false;
    showMessage('PROTOTYPE: ASSAULT MODE', 40);
  } else if (style === 'reviver') {
    addAimedBullet(5.2 * multiplier, '#c9a5ff', 7, { homing: true }, -6);
    addAimedBullet(5.2 * multiplier, '#c9a5ff', 7, { homing: true }, 6);
  }
}

// 第四關追加 Boss：隨機切換五種機體的攻擊原型，低血量後以自損換取大範圍爆發。
function updatePrototypeBoss(multiplier) {
  boss.x += (350 + Math.sin(boss.timer1 * 0.017) * 138 - boss.x) * 0.02;
  boss.y += (140 + Math.cos(boss.timer1 * 0.012) * 42 - boss.y) * 0.02;
  const styles = ['rifleman', 'saint', 'mercenary', 'assassin', 'reviver'];
  if (!boss.prototypeStyle || boss.timer1 % 205 === 1) {
    boss.prototypeStyle = styles[Math.floor(Math.random() * styles.length)];
    const names = { rifleman: '步槍兵', saint: '聖徒', mercenary: '傭兵', assassin: '刺客', reviver: '復活師' };
    showMessage(`PROTOTYPE ADAPTATION: ${names[boss.prototypeStyle]}`, 55);
  }

  if (boss.prototypeDashTimer > 0) {
    boss.prototypeDashTimer--;
    const dx = player.x - boss.x;
    const dy = player.y - boss.y;
    const distance = Math.max(1, Math.hypot(dx, dy));
    boss.x = clamp(boss.x + dx / distance * 11.5, 32, GAME_WIDTH - 32);
    boss.y = clamp(boss.y + dy / distance * 11.5, 32, GAME_HEIGHT - 32);
    if (!boss.prototypeDashHit && distance < boss.radius + player.visualRadius + 8) {
      boss.prototypeDashHit = true;
      playerHit();
    }
    if (boss.prototypeDashTimer === 0) createShockwave(boss.x, boss.y, { maxRadius: 160, speed: 8, width: 13, color: '#e8a2ff' });
  } else if (boss.timer1 % (boss.phase ? 52 : 72) === 0) {
    firePrototypeStyle(boss.prototypeStyle, multiplier);
  }

  // 失控原型機會燃燒自身核心生命，換取可預警的全向衝擊波。
  if (boss.phase && boss.timer1 % 185 === 0) {
    const selfCost = Math.ceil(boss.maxHp * 0.035);
    boss.hp = Math.max(1, boss.hp - selfCost);
    createShockwave(boss.x, boss.y, { maxRadius: 230, speed: 7, width: 15, color: '#ff8b76' });
    spawnParticles(boss.x, boss.y, '#ff8b76', 55, 8);
    addScreenShake(7, 13);
    showMessage('UNSTABLE CORE: SELF-OVERLOAD', 55);
  }
}

// 第四關：仿生人依照玩家選定的機體，使用對應的招牌攻擊與生存技能。
function updateMimicBoss(multiplier) {
  const classId = game.currentPlayerClass.id;
  boss.x += (350 + Math.sin(boss.timer1 * 0.018) * 150 - boss.x) * 0.018;
  boss.y += (135 + Math.cos(boss.timer1 * 0.014) * 35 - boss.y) * 0.018;
  const interval = boss.phase ? 45 : 65;

  if (classId === 'rifleman') {
    if (boss.timer1 % (boss.phase ? 38 : 55) === 0) {
      const base = angleToPlayer();
      const spread = boss.phase ? [-18, -9, 0, 9, 18] : [-10, 0, 10];
      for (const offset of spread) addAimedBullet(7.1 * multiplier, '#56dfff', 6, {}, offset);
    }
  } else if (classId === 'saint') {
    boss.mimicChargeTimer++;
    if (boss.mimicChargeTimer >= (boss.phase ? 65 : 85)) {
      const base = angleToPlayer();
      for (const offset of [-7, 0, 7]) addAimedBullet(8.8 * multiplier, '#ffe16b', 10, { damage: 1 }, offset);
      boss.mimicChargeTimer = 0;
      spawnParticles(boss.x, boss.y, '#ffe16b', 24, 6);
    }
    if (boss.hp < boss.maxHp * 0.65 && boss.timer1 % 260 === 0) {
      boss.hp = Math.min(boss.maxHp, boss.hp + Math.ceil(boss.maxHp * 0.055));
      spawnParticles(boss.x, boss.y, '#8effa3', 30, 5);
    }
  } else if (classId === 'mercenary') {
    if (boss.timer1 % interval === 0 && world.axes.length < 5) {
      const base = angleToPlayer() * Math.PI / 180;
      for (const offset of [-0.18, 0.18]) {
        world.axes.push({ x: boss.x, y: boss.y, vx: Math.cos(base + offset) * 7.5 * multiplier, vy: Math.sin(base + offset) * 7.5 * multiplier, returnTimer: 42, radius: 19 });
      }
      if (boss.phase) fireRadial(10, 3.8, '#ffac58', 5, boss.timer1 * 2);
    }
  } else if (classId === 'assassin') {
    if (boss.mimicDashTimer > 0) {
      boss.mimicDashTimer--;
      const dx = player.x - boss.x;
      const dy = player.y - boss.y;
      const distance = Math.max(1, Math.hypot(dx, dy));
      boss.x = clamp(boss.x + dx / distance * 13, 35, GAME_WIDTH - 35);
      boss.y = clamp(boss.y + dy / distance * 13, 35, GAME_HEIGHT - 35);
      if (!boss.mimicDashHit && distance < boss.radius + player.visualRadius + 9) {
        boss.mimicDashHit = true;
        playerHit();
      }
      if (game.frame % 2 === 0) spawnParticles(boss.x, boss.y, '#ff7777', 2, 2);
      if (boss.mimicDashTimer === 0) createShockwave(boss.x, boss.y, { maxRadius: 150, speed: 8, width: 14, color: '#ff5e65' });
    } else if (boss.timer1 % (boss.phase ? 145 : 185) === 0) {
      boss.mimicDashTimer = 20;
      boss.mimicDashHit = false;
      showMessage('MIMIC: ASSAULT DASH', 40);
    }
    if (boss.timer1 % 90 === 0) addAimedBullet(4.8, '#ff6464', 6, {}, -10);
  } else if (classId === 'reviver') {
    if (boss.timer1 % (boss.phase ? 42 : 58) === 0) addAimedBullet(5.1 * multiplier, '#bd72ff', 7, { homing: true }, 0);
    if (!boss.mimicRevived && boss.hp < boss.maxHp * 0.28) {
      boss.mimicRevived = true;
      boss.hp = Math.min(boss.maxHp, boss.hp + Math.ceil(boss.maxHp * 0.2));
      spawnParticles(boss.x, boss.y, '#bd72ff', 90, 9);
      showMessage('MIMIC REBOOT', 70);
    }
  }

  if (boss.timer1 % 210 === 0) {
    const base = angleToPlayer();
    addAimedBullet(5.2 * multiplier, '#e7edf5', 6, {}, classId === 'assassin' ? 24 : -22);
    addAimedBullet(5.2 * multiplier, '#e7edf5', 6, {}, classId === 'assassin' ? -24 : 22);
  }
}
