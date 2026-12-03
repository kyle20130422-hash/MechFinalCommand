import { LEVELS, CHARACTERS } from './config.js';
import { game, boss, player, world, resetPlayer, resetBossRuntime, resetBehaviorProfile } from './state.js';
import { attachInput } from './input.js';
import { updatePlayer } from './player.js';
import { updateBossAI } from './boss-ai.js';
import { startSurvivalRun, updateSurvivalMode, updateBossSupportMobs } from './survival.js';
import { updateEnvironment } from './environment.js';
import { draw } from './renderer.js';
import { spawnParticles, showMessage, updateEffects } from './effects.js';
import { endGame } from './combat.js';
import { initAudio, sfxBossDefeat } from './audio.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const screens = {
  start: document.getElementById('start-screen'),
  modes: document.getElementById('mode-select-screen'),
  levels: document.getElementById('level-select-screen'),
  characters: document.getElementById('char-select-screen'),
  difficulty: document.getElementById('difficulty-select-screen'),
  gameOver: document.getElementById('game-over-screen')
};

function hideAllMenus() {
  for (const screen of Object.values(screens)) screen.style.display = 'none';
}

function updateCharacterUI() {
  const character = CHARACTERS[game.selectedCharIndex];
  document.getElementById('ui-char-name').textContent = character.name;
  document.getElementById('ui-char-name').style.color = character.color;
  document.getElementById('ui-char-type').textContent = character.type;
  document.getElementById('ui-char-type').style.color = character.color;
  document.getElementById('ui-char-desc').textContent = character.desc;
  document.getElementById('ui-stat-spd').textContent = character.stats.spd;
  document.getElementById('ui-stat-atk').textContent = character.stats.atk;
  document.getElementById('ui-stat-dif').textContent = character.stats.dif;
  document.getElementById('ui-stat-spd').style.color = '#00ffcc';
  document.getElementById('ui-stat-atk').style.color = '#ff5555';
  document.getElementById('ui-stat-dif').style.color = '#ffcc00';
  const confirmButton = document.getElementById('confirm-character-button');
  confirmButton.innerHTML = game.mode === 'survival'
    ? '開始生存 <span>SURVIVE</span>'
    : '選擇星級 <span>NEXT</span>';
}

function showStartScreen() {
  cancelAnimationFrame(game.loopId);
  game.state = 'MENU';
  game.paused = false;
  canvas.style.display = 'none';
  document.getElementById('boss-ui').style.display = 'none';
  document.getElementById('survival-ui').style.display = 'none';
  document.getElementById('dash-cooldown-container').style.display = 'none';
  document.getElementById('controls-info').style.display = 'none';
  hideAllMenus();
  screens.start.style.display = 'flex';
}

function showModeSelect() {
  cancelAnimationFrame(game.loopId);
  game.state = 'MENU';
  game.paused = false;
  canvas.style.display = 'none';
  hideAllMenus();
  document.getElementById('boss-ui').style.display = 'none';
  document.getElementById('survival-ui').style.display = 'none';
  document.getElementById('dash-cooldown-container').style.display = 'none';
  document.getElementById('controls-info').style.display = 'none';
  screens.modes.style.display = 'flex';
}

function showLevelSelect() {
  cancelAnimationFrame(game.loopId);
  game.state = 'MENU';
  game.paused = false;
  canvas.style.display = 'none';
  hideAllMenus();
  document.getElementById('boss-ui').style.display = 'none';
  document.getElementById('survival-ui').style.display = 'none';
  document.getElementById('dash-cooldown-container').style.display = 'none';
  document.getElementById('controls-info').style.display = 'none';
  const list = document.getElementById('level-list');
  list.replaceChildren();
  LEVELS.forEach((level, index) => {
    const button = document.createElement('button');
    button.className = `level-option${index === game.selectedLevelIndex ? ' selected' : ''}`;
    button.type = 'button';
    button.innerHTML = `<span class="level-number">${String(index + 1).padStart(2, '0')}</span><span class="level-copy"><strong>${level.name}</strong><small>${level.subtitle} · ${level.bosses.length} 名 BOSS</small><em>${level.description}</em></span><span class="level-arrow">›</span>`;
    button.addEventListener('click', () => {
      game.selectedLevelIndex = index;
      showCharacterSelect();
    });
    list.append(button);
  });
  screens.levels.style.display = 'flex';
}

function showCharacterSelect() {
  hideAllMenus();
  document.getElementById('boss-ui').style.display = 'none';
  document.getElementById('survival-ui').style.display = 'none';
  screens.characters.style.display = 'flex';
  document.getElementById('selected-level-label').textContent = game.mode === 'survival'
    ? '肉鴿模式：無盡小怪生存'
    : LEVELS[game.selectedLevelIndex].name;
  document.getElementById('char-back-button').textContent = game.mode === 'survival' ? '← 返回模式選擇' : '← 更換關卡';
  updateCharacterUI();
}

function changeCharacter(direction) {
  game.selectedCharIndex = (game.selectedCharIndex + direction + CHARACTERS.length) % CHARACTERS.length;
  updateCharacterUI();
}

function updateDifficultyUI() {
  const level = LEVELS[game.selectedLevelIndex];
  const character = CHARACTERS[game.selectedCharIndex];
  document.getElementById('difficulty-summary').textContent = `${level.name} · ${character.name}`;
  document.getElementById('difficulty-description').textContent = game.difficulty === 3
    ? '三星增援戰術：完整保留二星複合攻擊，並以低機率召喚小怪；場上最多同時存在兩隻增援。'
    : game.difficulty === 2
      ? '二星複合戰術：Boss 生命提高 22%、彈幕速度提高 12%，並新增符合各 Boss 戰鬥定位的第二套攻擊。'
      : '一星標準作戰：使用原本的 Boss 生命、速度與攻擊配置。';
  document.querySelectorAll('.difficulty-option').forEach(button => {
    const selected = Number(button.dataset.difficulty) === game.difficulty;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
}

function showDifficultySelect() {
  hideAllMenus();
  screens.difficulty.style.display = 'flex';
  updateDifficultyUI();
}

function selectDifficulty(value) {
  game.difficulty = Math.max(1, Math.min(3, Number(value) || 1));
  updateDifficultyUI();
}

function clearCombatObjects() {
  world.playerBullets.length = 0;
  world.enemyBullets.length = 0;
  world.axes.length = 0;
  world.bombs.length = 0;
  world.minions.length = 0;
  world.enemies.length = 0;
  world.playerTrails.length = 0;
  world.playerAxes.length = 0;
  world.playerSlashes.length = 0;
  world.playerExplosions.length = 0;
  world.shockwaves.length = 0;
  world.bossDecoys.length = 0;
  world.gravityWells.length = 0;
  world.sniperBeams.length = 0;
  world.energyWalls.length = 0;
}

function resetPlayerBehaviorForBoss() {
  resetBehaviorProfile();
}

function loadBoss(index) {
  const level = LEVELS[game.selectedLevelIndex];
  if (index >= level.bosses.length) {
    endGame(true);
    return;
  }
  clearCombatObjects();
  resetBossRuntime();
  const data = level.bosses[index];
  boss.kind = data.kind;
  boss.name = data.name;
  const bossHealthScale = game.difficulty >= 2 ? 1.22 : 1;
  boss.maxHp = Math.round(data.hp * bossHealthScale);
  boss.hp = boss.maxHp;
  boss.color = data.color;
  boss.radius = data.radius;
  boss.x = canvas.width / 2;
  boss.y = -100;
  boss.targetX = canvas.width / 2;
  boss.targetY = 150;
  game.currentBossIndex = index;
  resetPlayerBehaviorForBoss();
  game.state = 'TRANSITION';
  game.transitionFrames = 120;
  game.advanceBossAfterTransition = false;
  showMessage(`WARNING: ${data.name} 接近中`, 120);
  document.getElementById('boss-name').textContent = data.name;
  document.getElementById('boss-hp-bar').style.width = '100%';
  const difficultyMark = '★'.repeat(Math.max(1, Math.min(3, game.difficulty)));
  document.getElementById('stage-display').textContent = `${level.name.split('：')[0]} · ${difficultyMark} · BOSS ${index + 1}/${level.bosses.length}`;
}

function handleBossDefeated() {
  game.pendingBossDefeat = false;
  boss.active = false;
  game.score += boss.maxHp * 2;
  spawnParticles(boss.x, boss.y, '#ff3300', 100, 10);
  showMessage('BOSS DEFEATED', 90);
  sfxBossDefeat();
  if (Math.random() < 0.5) world.pickups.push({ x: boss.x, y: boss.y, type: 'heal' });
  game.state = 'TRANSITION';
  game.transitionFrames = 150;
  game.advanceBossAfterTransition = true;
}

function togglePause() {
  if (game.state !== 'PLAYING' && game.state !== 'TRANSITION') return;
  game.paused = !game.paused;
  showMessage(game.paused ? 'PAUSED' : '', 0);
}

function loop() {
  if (game.state === 'GAMEOVER' || game.state === 'VICTORY' || game.state === 'MENU') return;
  if (!game.paused) {
    game.frame++;
    updatePlayer();
    if (game.mode === 'survival') updateSurvivalMode();
    else {
      updateBossAI();
      updateBossSupportMobs();
    }
    updateEnvironment();
    updateEffects();

    if (game.pendingBossDefeat && game.state !== 'GAMEOVER') handleBossDefeated();

    if (game.state === 'TRANSITION' && game.transitionFrames > 0) {
      game.transitionFrames--;
      if (game.transitionFrames <= 0) {
        if (game.advanceBossAfterTransition) {
          game.advanceBossAfterTransition = false;
          loadBoss(game.currentBossIndex + 1);
        } else {
          boss.active = true;
          game.state = 'PLAYING';
        }
      }
    }
  }
  draw(canvas, ctx);
  game.loopId = requestAnimationFrame(loop);
}

function startGame() {
  cancelAnimationFrame(game.loopId);
  initAudio();
  hideAllMenus();
  game.currentPlayerClass = CHARACTERS[game.selectedCharIndex];
  game.state = 'PLAYING';
  game.paused = false;
  game.frame = 0;
  game.score = 0;
  game.startFrame = 0;
  game.lives = game.currentPlayerClass.maxLives;
  game.pendingBossDefeat = false;
  game.pendingVictory = false;
  game.pendingGameOver = false;
  game.advanceBossAfterTransition = false;
  player.speed = game.currentPlayerClass.baseSpeed;
  resetPlayer();
  resetBossRuntime();
  document.getElementById('dash-cooldown-container').style.display = 'block';
  document.getElementById('controls-info').style.display = 'block';
  canvas.style.display = 'block';
  screens.gameOver.style.display = 'none';
  if (game.mode === 'survival') {
    document.getElementById('boss-ui').style.display = 'none';
    document.getElementById('survival-ui').style.display = 'flex';
    startSurvivalRun();
    showMessage('ENDLESS HOSTILES INBOUND', 100);
  } else {
    game.survival = { wave: 1, elapsedFrames: 0, kills: 0, spawnTimer: 0, bossSpawnTimer: 150 };
    document.getElementById('boss-ui').style.display = 'block';
    document.getElementById('survival-ui').style.display = 'none';
    loadBoss(0);
  }
  game.startFrame = game.frame;
  loop();
}

function init() {
  attachInput(canvas, togglePause);
  document.getElementById('start-button').addEventListener('click', showModeSelect);
  document.getElementById('mode-back-button').addEventListener('click', showStartScreen);
  document.getElementById('mode-boss-button').addEventListener('click', () => {
    game.mode = 'boss';
    showLevelSelect();
  });
  document.getElementById('mode-survival-button').addEventListener('click', () => {
    game.mode = 'survival';
    game.difficulty = 1;
    showCharacterSelect();
  });
  document.getElementById('level-back-button').addEventListener('click', showModeSelect);
  document.getElementById('char-back-button').addEventListener('click', () => {
    if (game.mode === 'survival') showModeSelect();
    else showLevelSelect();
  });
  document.getElementById('char-prev-button').addEventListener('click', () => changeCharacter(-1));
  document.getElementById('char-next-button').addEventListener('click', () => changeCharacter(1));
  document.getElementById('confirm-character-button').addEventListener('click', () => {
    if (game.mode === 'survival') {
      game.difficulty = 1;
      startGame();
    } else {
      showDifficultySelect();
    }
  });
  document.getElementById('difficulty-back-button').addEventListener('click', showCharacterSelect);
  document.querySelectorAll('.difficulty-option').forEach(button => {
    button.addEventListener('click', () => selectDifficulty(Number(button.dataset.difficulty)));
  });
  document.getElementById('confirm-difficulty-button').addEventListener('click', startGame);
  document.getElementById('change-mech-button').addEventListener('click', () => {
    cancelAnimationFrame(game.loopId);
    showCharacterSelect();
    document.getElementById('boss-ui').style.display = 'none';
    document.getElementById('dash-cooldown-container').style.display = 'none';
    document.getElementById('controls-info').style.display = 'none';
    canvas.style.display = 'none';
  });
  document.getElementById('change-level-button').addEventListener('click', () => {
    if (game.mode === 'survival') showModeSelect();
    else showLevelSelect();
  });
  document.getElementById('restart-button').addEventListener('click', startGame);
  showStartScreen();
}

init();
