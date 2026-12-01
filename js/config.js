export const GAME_WIDTH = 700;
export const GAME_HEIGHT = 700;

export const CHARACTERS = [
  {
    id: 'rifleman', name: '步槍兵', type: '[ 全能平衡型 ]', color: '#00aaff',
    desc: '經典機體。長按左鍵可連續發射標準子彈，適合所有戰況。',
    stats: { spd: '★★★☆☆', atk: '★★★☆☆', dif: '★★☆☆☆' }, baseSpeed: 4.5, maxLives: 3
  },
  {
    id: 'saint', name: '聖徒', type: '[ 高風險技術型 ]', color: '#ffcc00',
    desc: '長按左鍵減速蓄力，放開後發射重擊。長按右鍵原地引導 3 秒可恢復生命。',
    stats: { spd: '★★★☆☆', atk: '★★★★☆', dif: '★★★★☆' }, baseSpeed: 4.5, maxLives: 3
  },
  {
    id: 'mercenary', name: '傭兵', type: '[ 緩步重裝型 ]', color: '#ff8800',
    desc: '發射迴旋飛斧造成多次判定。護盾破裂後，每 5 秒自動重新生成。',
    stats: { spd: '★☆☆☆☆', atk: '★★★★☆', dif: '★★★☆☆' }, baseSpeed: 3.0, maxLives: 3
  },
  {
    id: 'assassin', name: '刺客', type: '[ 極速近戰型 ]', color: '#ff3333',
    desc: '純近戰機體，傷害極高且具穿透力。衝刺結束時引發爆炸並消除敵方子彈。',
    stats: { spd: '★★★★★', atk: '★★★★★', dif: '★★★★★' }, baseSpeed: 6.5, maxLives: 3
  },
  {
    id: 'reviver', name: '復活師', type: '[ 絕對生存型 ]', color: '#9900ff',
    desc: '發射自動追蹤的幽冥彈。生命歸零時會清除全螢幕彈幕並滿血復活一次。',
    stats: { spd: '★☆☆☆☆', atk: '★★☆☆☆', dif: '★☆☆☆☆' }, baseSpeed: 2.2, maxLives: 3
  }
];

export const LEVELS = [
  {
    id: 'frontline', name: '第一關：機甲前線', subtitle: '原始戰線', description: '迎戰標準機械兵器與精準狙擊手，熟悉戰場節奏。',
    bosses: [
      { kind: 'rifle', name: '機械步兵', hp: 600, color: '#888888', radius: 25 },
      { kind: 'butcher', name: '機械屠夫', hp: 1000, color: '#883333', radius: 35 },
      { kind: 'charger', name: '機械衝鋒兵', hp: 1200, color: '#3388aa', radius: 20 },
      { kind: 'bomber', name: '機械爆破兵', hp: 1000, color: '#aaaa33', radius: 25 },
      { kind: 'general', name: '機械將軍', hp: 1500, color: '#33aa33', radius: 30 },
      { kind: 'sniper', name: '機械狙擊手', hp: 1850, color: '#d8a84e', radius: 29 }
    ]
  },
  {
    id: 'cult', name: '第二關：機械教團', subtitle: '信仰與獻祭', description: '衝擊波、隱形彈、自爆傀儡與封鎖戰場的能量牆。',
    bosses: [
      { kind: 'nun', name: '機械修女', hp: 1050, color: '#b7a6c9', radius: 29 },
      { kind: 'pope', name: '機械教皇', hp: 1450, color: '#e0c76c', radius: 36 },
      { kind: 'vampire', name: '機械吸血鬼', hp: 1650, color: '#8d1639', radius: 34 },
      { kind: 'cultLeader', name: '機械邪教主', hp: 2100, color: '#6b3c91', radius: 39 },
      { kind: 'bishop', name: '機械主教', hp: 2650, color: '#d6bd77', radius: 42 },
      { kind: 'core', name: '機械神體', hp: 6200, color: '#f4f0ff', radius: 48 }
    ]
  },
  {
    id: 'forbidden', name: '第三關：機械禁區', subtitle: '失控實驗場', description: '高密度彈幕、幻影、修復母體、重力奇點與彈幕反射。',
    bosses: [
      { kind: 'bulletStorm', name: '機械積光兵', hp: 1500, color: '#3cc7c7', radius: 31 },
      { kind: 'ghost', name: '機械幽靈', hp: 1750, color: '#8c9dff', radius: 30 },
      { kind: 'mother', name: '機械母體', hp: 2300, color: '#b65bd5', radius: 43 },
      { kind: 'singularity', name: '機械奇點', hp: 2800, color: '#24202f', radius: 42 },
      { kind: 'observer', name: '機械監視者', hp: 2450, color: '#56c9d8', radius: 35 }
    ]
  },
  {
    id: 'mimic', name: '第四關：仿生計畫', subtitle: '鏡像對決', description: '觀測者預判走位，原型仿生體隨機模仿機體，最後與完整仿生人決戰。',
    bosses: [
      { kind: 'watcher', name: '機械觀測者', hp: 2500, color: '#5b9fc7', radius: 34 },
      { kind: 'prototype', name: '原型仿生體', hp: 3150, color: '#a8a9b5', radius: 36 },
      { kind: 'mimic', name: '仿生人', hp: 4200, color: '#e4e8ee', radius: 40 }
    ]
  }
];

export const CONTROL_HINT = 'WASD 移動　｜　左鍵攻擊　｜　右鍵特殊技能　｜　Space 衝刺　｜　Esc 暫停';
