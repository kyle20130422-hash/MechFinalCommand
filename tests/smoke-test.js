import assert from 'node:assert/strict';
import { LEVELS, CHARACTERS } from '../js/config.js';
import { game, boss, player, world } from '../js/state.js';
import { updateBossAI } from '../js/boss-ai.js';
import { updateEnvironment } from '../js/environment.js';
import { startSurvivalRun, updateSurvivalMode, updateBossSupportMobs } from '../js/survival.js';
import { updatePlayer } from '../js/player.js';

function reset(kind, levelIndex) {
  game.state = 'PLAYING';
  game.paused = false;
  game.selectedLevelIndex = levelIndex;
  game.currentBossIndex = 0;
  game.mode = 'boss';
  game.difficulty = 1;
  game.currentPlayerClass = CHARACTERS[0];
  game.pendingBossDefeat = false;
  boss.active = true;
  boss.kind = kind;
  boss.hp = 1000;
  boss.maxHp = 1000;
  boss.x = 350;
  boss.y = 150;
  boss.timer1 = 0;
  boss.timer2 = 0;
  boss.phase = 0;
  boss.isHidden = false;
  boss.hiddenTimer = 0;
  boss.isShielded = false;
  boss.repairing = false;
  boss.repairTimer = 0;
  boss.mimicChargeTimer = 0;
  boss.mimicDashTimer = 0;
  boss.mimicRevived = false;
  boss.gravityActive = false;
  boss.reflectCooldown = 0;
  boss.prototypeStyle = '';
  boss.prototypeDashTimer = 0;
  boss.barrierAxis = '';
  boss.adaptiveAttackTimer = 0;
  for (const array of Object.values(world)) array.length = 0;
  player.x = 350;
  player.y = 620;
  player.isDashing = false;
  player.invincibleTimer = 0;
  game.behavior = { lastX: player.x, lastY: player.y, velocityX: 0, velocityY: 0, wasDashing: false, dashPressure: 0, farPressure: 0, closePressure: 0, adaptiveCooldown: 0 };
}

assert.equal(LEVELS.length, 4, '應有四個可選關卡');
assert.deepEqual(LEVELS.map(level => level.bosses.length), [6, 6, 5, 3], '各關 Boss 數量應為 6、6、5、3');
assert.equal(LEVELS.reduce((sum, level) => sum + level.bosses.length, 0), 20, '總 Boss 數量應為 20');
assert.ok(!LEVELS[0].bosses.some(item => item.kind === 'core'), '機械神體不應再出現在第一關');
assert.equal(LEVELS[1].bosses.at(-1).kind, 'core', '機械神體必須是第二關最後一隻 Boss');
assert.equal(LEVELS[1].bosses.at(-1).hp, 6200, '機械神體必須使用強化後生命值');
assert.equal(game.difficulty, 1, '預設難度應為一星');
assert.equal(game.mode, 'boss', '預設模式應為 Boss 挑戰');

const twoStarBosses = [
  ['rifle', 0], ['butcher', 0], ['charger', 0], ['bomber', 0], ['general', 0], ['sniper', 0],
  ['nun', 1], ['pope', 1], ['vampire', 1], ['cultLeader', 1], ['bishop', 1], ['core', 1],
  ['bulletStorm', 2], ['ghost', 2], ['mother', 2], ['singularity', 2], ['observer', 2],
  ['watcher', 3], ['prototype', 3], ['mimic', 3]
];
for (const [kind, levelIndex] of twoStarBosses) {
  reset(kind, levelIndex);
  game.difficulty = 2;
  boss.timer1 = 107;
  updateBossAI();
  assert.ok(world.enemyBullets.some(bullet => bullet.twoStar), `${kind} 在二星難度應施放專屬副攻擊`);
}
reset('rifle', 0);
game.difficulty = 3;
boss.timer1 = 107;
updateBossAI();
assert.ok(world.enemyBullets.some(bullet => bullet.twoStar), '三星必須保留二星複合攻擊');
const savedRandom = Math.random;
Math.random = () => 0.05;
game.frame = 150;
game.survival = { wave: 1, elapsedFrames: 0, kills: 0, spawnTimer: 0, bossSpawnTimer: 1 };
updateBossSupportMobs();
assert.equal(world.enemies.length, 1, '三星 Boss 戰可依低機率生成增援');

// 三星 Boss 戰中的小怪必須能被玩家武器正常擊殺。
const bossSupportMob = world.enemies[0];
bossSupportMob.x = player.x;
bossSupportMob.y = player.y;
bossSupportMob.hp = 1;
game.survival.kills = 0;
world.playerBullets.push({ x: player.x, y: player.y, vx: 0, vy: 0, radius: 5, damage: 2 });
updatePlayer();
assert.equal(world.enemies.includes(bossSupportMob), false, '三星增援必須能被玩家子彈擊殺');
assert.equal(game.survival.kills, 1, '擊殺三星增援應計入擊殺數');

Math.random = savedRandom;
reset('rifle', 0);
game.difficulty = 2;
game.survival = { wave: 1, elapsedFrames: 0, kills: 0, spawnTimer: 0, bossSpawnTimer: 1 };
game.frame = 150;
updateBossSupportMobs();
assert.equal(world.enemies.length, 0, '二星 Boss 戰不應生成三星增援');

reset('nun', 1);
boss.timer1 = 81;
updateBossAI();
assert.ok(world.enemyBullets.length >= 3 && world.enemyBullets.every(bullet => bullet.wallWave), '機械修女應發射撞牆衝擊波子彈');

reset('pope', 1);
boss.timer1 = 154;
updateBossAI();
assert.ok(world.shockwaves.length > 0, '機械教皇應以自身為中心產生衝擊波');
reset('pope', 1);
boss.timer1 = 75;
updateBossAI();
assert.ok(world.enemyBullets.length > 0 && world.enemyBullets.every(bullet => bullet.hidden), '機械教皇應發射隱形子彈');

reset('vampire', 1);
const oldRandom = Math.random;
Math.random = () => 0.99;
boss.timer1 = 65;
updateBossAI();
assert.ok(world.enemyBullets.length >= 3 && world.enemyBullets.every(bullet => bullet.lifeSteal), '機械吸血鬼一般攻擊應帶吸血效果');
reset('vampire', 1);
Math.random = () => 0.01;
boss.timer1 = 65;
const vampireHP = boss.hp;
updateBossAI();
assert.ok(world.enemyBullets.some(bullet => bullet.oneShot), '機械吸血鬼應有機率發射一擊斃命血彈');
assert.ok(boss.hp < vampireHP, '發射血彈時應扣除 Boss 自身生命');
Math.random = oldRandom;

reset('cultLeader', 1);
boss.timer1 = 164;
updateBossAI();
assert.ok(world.minions.length === 1 && world.minions[0].explosive, '機械邪教主應召喚爆炸傀儡');

reset('bulletStorm', 2);
boss.timer1 = 104;
updateBossAI();
assert.ok(world.enemyBullets.length >= 42, '機械積光兵應發射高密度環形彈幕');

reset('ghost', 2);
updateBossAI();
assert.ok(boss.isHidden && boss.hiddenTimer > 0, '機械幽靈應能消失並準備瞬移');

reset('mother', 2);
boss.timer1 = 154;
updateBossAI();
assert.ok(world.minions.some(minion => minion.type === 'motherDrone'), '機械母體應召喚無人機');

reset('singularity', 2);
boss.timer1 = 174;
updateBossAI();
assert.ok(world.enemyBullets.some(bullet => bullet.blackHole), '機械奇點應發射黑洞彈');

reset('mimic', 3);
game.currentPlayerClass = CHARACTERS.find(character => character.id === 'rifleman');
boss.timer1 = 54;
updateBossAI();
assert.ok(world.enemyBullets.length > 0, '仿生人應模仿步槍兵射擊');
reset('mimic', 3);
game.currentPlayerClass = CHARACTERS.find(character => character.id === 'mercenary');
boss.timer1 = 64;
updateBossAI();
assert.ok(world.axes.length > 0, '仿生人應模仿傭兵飛斧');
reset('mimic', 3);
game.currentPlayerClass = CHARACTERS.find(character => character.id === 'assassin');
boss.timer1 = 184;
updateBossAI();
assert.ok(boss.mimicDashTimer > 0, '仿生人應模仿刺客衝刺');
reset('mimic', 3);
game.currentPlayerClass = CHARACTERS.find(character => character.id === 'reviver');
boss.timer1 = 57;
updateBossAI();
assert.ok(world.enemyBullets.some(bullet => bullet.homing), '仿生人應模仿復活師追蹤彈');


reset('core', 1);
boss.maxHp = 6200;
boss.hp = 3500;
boss.timer1 = 27;
updateBossAI();
assert.equal(boss.phase, 1, '機械神體低於 58% 生命時應進入第二階段');
assert.ok(world.enemyBullets.length > 0, '機械神體第二階段應發射帶安全缺口的神諭彈幕');

reset('core', 1);
boss.maxHp = 6200;
boss.hp = 1500;
boss.phase = 1;
boss.timer1 = 0;
updateBossAI();
assert.equal(boss.phase, 2, '機械神體低於 27% 生命時應進入終焉階段');
assert.equal(boss.isShielded, true, '機械神體終焉階段應週期性展開神環護盾');
reset('core', 1);
boss.maxHp = 6200;
boss.hp = 1500;
boss.phase = 2;
boss.timer1 = 87;
updateBossAI();
assert.ok(world.sniperBeams.length >= 2, '機械神體終焉階段應施放交叉神罰光束');

// 肉鴿生存模式：不啟動 Boss，持續從戰場邊緣生成小怪。
reset('rifle', 0);
game.mode = 'survival';
game.difficulty = 1;
boss.active = false;
game.state = 'PLAYING';
startSurvivalRun();
assert.equal(game.survival.wave, 1, '生存模式應從第一波開始');
assert.equal(boss.active, false, '生存模式不應啟動 Boss');
for (let i = 0; i < 30; i++) {
  game.frame++;
  updateSurvivalMode();
}
assert.ok(world.enemies.length > 0, '生存模式應持續生成小怪');
assert.ok(world.enemies.every(enemy => enemy.hp > 0 && enemy.maxHp >= enemy.hp), '小怪應有有效生命值');

const targetMob = world.enemies[0];
targetMob.hp = 1;
world.playerBullets.push({ x: targetMob.x, y: targetMob.y, vx: 0, vy: 0, radius: 5, damage: 2 });
updatePlayer();
assert.equal(world.enemies.includes(targetMob), false, '玩家子彈應能消滅小怪');
assert.equal(game.survival.kills, 1, '消滅小怪應增加擊殺數');

game.survival.elapsedFrames = 60 * 30 - 1;
updateSurvivalMode();
assert.equal(game.survival.wave, 2, '存活 30 秒後應進入第二波');

game.mode = 'boss';
reset('nun', 1);
world.enemyBullets.push({ x: 699, y: 300, vx: 3, vy: 0, radius: 6, wallWave: true, waveColor: '#e8caff' });
updateEnvironment();
assert.ok(world.shockwaves.length > 0, '修女子彈撞到畫面邊界時應生成擴散光圈');

reset('sniper', 0);
boss.timer1 = 171;
updateBossAI();
assert.equal(world.sniperBeams.length, 1, '機械狙擊手應生成有預警時間的雷射瞄準線');
assert.ok(world.sniperBeams[0].warningFrames > 0, '狙擊雷射必須先預警');

reset('bishop', 1);
updateBossAI();
assert.equal(world.energyWalls.length, 2, '機械主教應建立留有安全缺口的雙段能量牆');
assert.ok(world.energyWalls.every(wall => wall.warningFrames > 0), '能量牆必須先顯示警告');

reset('observer', 2);
world.playerBullets.push({ x: 320, y: 150, vx: 8, vy: 0, radius: 4, damage: 2 });
updateBossAI();
assert.equal(world.playerBullets.length, 0, '機械監視者應消耗被反射的玩家子彈');
assert.ok(world.enemyBullets.some(bullet => bullet.reflected), '機械監視者應把玩家子彈反射為敵方彈幕');

reset('watcher', 3);
boss.timer1 = 104;
updateBossAI();
assert.ok(world.enemyBullets.some(bullet => bullet.adaptive), '機械觀測者應發射預判玩家移動的攻擊');
boss.timer1 = 204;
updateBossAI();
assert.ok(world.bombs.length > 0, '機械觀測者應延遲轟炸預測位置');

reset('prototype', 3);
boss.prototypeStyle = 'rifleman';
boss.timer1 = 71;
updateBossAI();
assert.ok(world.enemyBullets.length >= 5, '原型仿生體應能複製步槍兵彈幕');
reset('prototype', 3);
boss.phase = 1;
boss.timer1 = 184;
const prototypeHP = boss.hp;
updateBossAI();
assert.ok(boss.hp < prototypeHP && world.shockwaves.length > 0, '原型仿生體失控後應自損並釋放大範圍衝擊波');

reset('rifle', 0);
game.behavior.farPressure = 0.65;
updateBossAI();
assert.ok(world.enemyBullets.some(bullet => bullet.adaptive && bullet.homing), 'Boss 應反制長時間遠距離站位');
reset('rifle', 0);
game.behavior.closePressure = 0.7;
updateBossAI();
assert.ok(world.bombs.some(bomb => bomb.source === 'adaptive'), 'Boss 應反制長時間近距離纏鬥');
reset('rifle', 0);
game.behavior.dashPressure = 0.7;
updateBossAI();
assert.ok(world.enemyBullets.filter(bullet => bullet.adaptive).length >= 3, 'Boss 應預判連續衝刺方向');

reset('sniper', 0);
game.lives = 3;
world.sniperBeams.push({ x1: player.x - 120, y1: player.y, x2: player.x + 120, y2: player.y, warningFrames: 0, activeFrames: 2, width: 16, hit: false });
updateEnvironment();
assert.equal(game.lives, 2, '狙擊雷射進入發射階段後應能命中玩家');

reset('bishop', 1);
game.lives = 3;
world.energyWalls.push({ x: player.x - 20, y: player.y - 20, width: 40, height: 40, warningFrames: 0, activeFrames: 3 });
updateEnvironment();
assert.equal(game.lives, 2, '能量牆啟動後應具有實際碰撞傷害');

console.log('Smoke tests passed: 4 關卡、20 Boss、機械神體移至第二關關底並強化、原有技能、新增 Boss、反射彈、雷射、能量牆與玩家行為自適應。');
