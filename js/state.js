import { CHARACTERS } from './config.js';

export const game = {
  state: 'MENU',
  paused: false,
  frame: 0,
  selectedLevelIndex: 0,
  selectedCharIndex: 0,
  mode: 'boss',
  difficulty: 1,
  survival: { wave: 1, elapsedFrames: 0, kills: 0, spawnTimer: 0 },
  currentPlayerClass: CHARACTERS[0],
  currentBossIndex: 0,
  lives: 3,
  score: 0,
  startFrame: 0,
  transitionFrames: 0,
  message: '',
  messageFrames: 0,
  loopId: 0,
  pendingBossDefeat: false,
  pendingVictory: false,
  pendingGameOver: false,
  advanceBossAfterTransition: false,
  behavior: {
    lastX: 350, lastY: 600, velocityX: 0, velocityY: 0, wasDashing: false,
    dashPressure: 0, farPressure: 0, closePressure: 0, adaptiveCooldown: 0
  }
};

export const player = {
  x: 350, y: 600, speed: 4.5, radius: 5, visualRadius: 12,
  isDashing: false, dashSpeed: 16, dashTimer: 0, dashDuration: 12,
  dashCooldown: 0, dashMaxCooldown: 60, dashDirX: 0, dashDirY: -1, dashKeyWasDown: false,
  lastShot: 0, chargeTime: 0, healTimer: 0,
  shieldActive: true, shieldCooldown: 0, hasRevived: false,
  invincibleTimer: 0
};

export const boss = {
  active: false, x: 350, y: -100, targetX: 350, targetY: 150,
  hp: 0, maxHp: 1, color: '#fff', radius: 30, kind: '', name: '',
  timer1: 0, timer2: 0, phase: 0, isShielded: false,
  hitFlash: 0, isHidden: false, hiddenTimer: 0,
  repairing: false, repairTimer: 0, ghostTeleporting: false,
  mimicRevived: false, mimicDashTimer: 0, mimicChargeTimer: 0, mimicDashHit: false,
  gravityActive: false, attackAngle: 0, reflectCooldown: 0, prototypeStyle: '', prototypeDashTimer: 0, prototypeDashHit: false, barrierAxis: '',
  adaptiveAttackTimer: 0
};

export const world = {
  playerBullets: [],
  enemyBullets: [],
  axes: [],
  bombs: [],
  minions: [],
  enemies: [],
  particles: [],
  playerTrails: [],
  playerAxes: [],
  playerSlashes: [],
  playerExplosions: [],
  pickups: [],
  shockwaves: [],
  bossDecoys: [],
  gravityWells: [],
  sniperBeams: [],
  energyWalls: []
};

export const screenShake = { intensity: 0, duration: 0 };
export const input = { keys: {}, mouseX: 350, mouseY: 230, isShooting: false, isRightClicking: false };

export function resetWorld() {
  for (const value of Object.values(world)) value.length = 0;
}

export function resetBossRuntime() {
  boss.active = false;
  boss.x = 350;
  boss.y = -100;
  boss.targetX = 350;
  boss.targetY = 150;
  boss.hp = 0;
  boss.maxHp = 1;
  boss.color = '#fff';
  boss.radius = 30;
  boss.kind = '';
  boss.name = '';
  boss.timer1 = 0;
  boss.timer2 = 0;
  boss.phase = 0;
  boss.isShielded = false;
  boss.hitFlash = 0;
  boss.isHidden = false;
  boss.hiddenTimer = 0;
  boss.repairing = false;
  boss.repairTimer = 0;
  boss.ghostTeleporting = false;
  boss.mimicRevived = false;
  boss.mimicDashTimer = 0;
  boss.mimicChargeTimer = 0;
  boss.mimicDashHit = false;
  boss.gravityActive = false;
  boss.attackAngle = 0;
  boss.reflectCooldown = 0;
  boss.prototypeStyle = '';
  boss.prototypeDashTimer = 0;
  boss.prototypeDashHit = false;
  boss.barrierAxis = '';
  boss.adaptiveAttackTimer = 0;
}

export function resetBehaviorProfile() {
  game.behavior = {
    lastX: player.x, lastY: player.y, velocityX: 0, velocityY: 0, wasDashing: false,
    dashPressure: 0, farPressure: 0, closePressure: 0, adaptiveCooldown: 0
  };
}

export function resetPlayer() {
  player.x = 350;
  player.y = 600;
  player.isDashing = false;
  player.dashTimer = 0;
  player.dashCooldown = 0;
  player.dashKeyWasDown = false;
  player.chargeTime = 0;
  player.healTimer = 0;
  player.shieldActive = true;
  player.shieldCooldown = 0;
  player.hasRevived = false;
  player.invincibleTimer = 0;
  player.lastShot = 0;
  resetBehaviorProfile();
  resetWorld();
  screenShake.intensity = 0;
  screenShake.duration = 0;
}
