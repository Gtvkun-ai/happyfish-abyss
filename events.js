'use strict';

// ============================================================================
// HappyFish Abyss — Dramatic World Events & 3-Boss Raid Engine (Spine 3.8.99)
// 13 distinct events backed by 12 embedded HD Happy Fish Spine 3.8.99 actors.
// 100% offline-safe (event_bundle.js).
// ============================================================================

const EVENT_SPECIES = {}; // id -> { id, vi, eventKey, skelData, animData, hasExt, iconUrl }

const WORLD_EVENT_DEFS = {
  boss_kraken: {
    title: '🐙 BOSS RAID: KRAKEN VỰC SÂU',
    short: 'Boss Kraken',
    kind: 'boss',
    dur: 38,
    accent: '#f43f5e',
    msg: 'Quái vật Kraken Vực Sâu xuất hiện! Cả bể + thả Tim/chat !danh hợp lực đánh Boss!'
  },
  boss_angler: {
    title: '🏮 BOSS RAID: ĐÈN LỒNG BÓNG ĐÊM',
    short: 'Boss Đèn Lồng',
    kind: 'boss',
    dur: 38,
    accent: '#a3e635',
    msg: 'Bể chìm vào bóng đêm! Boss Cá Đèn Lồng dùng ánh sáng thôi miên dụ cá lại gần!'
  },
  boss_shark: {
    title: '🦈 BOSS RAID: CÁ MẬP HỔ VỰC SÂU',
    short: 'Boss Cá Mập Hổ',
    kind: 'boss',
    dur: 36,
    accent: '#38bdf8',
    msg: 'Boss Cá Mập Hổ lao xé nước cực nhanh! Cả đàn hợp lực cản đầu và thả Tim bắn hạ!'
  },
  treasure_mimic: {
    title: '📦 RƯƠNG KHO BÁU HÊN XUI',
    short: 'Rương Kho Báu',
    kind: 'boss',
    dur: 32,
    accent: '#fbbf24',
    msg: 'Rương Kho Báu Hoàng Kim trồi lên đáy biển! Đập vỡ để mở thưởng — coi chừng Quái Mimic!'
  },
  blood_moon: {
    title: '🩸 ĐÊM TRĂNG MÁU (PvP HÚT MÁU)',
    short: 'Đêm Trăng Máu',
    kind: 'disaster',
    dur: 24,
    accent: '#ef4444',
    msg: 'Huyết Nguyệt Ma Cà Rồng trỗi dậy! Toàn bể cuồng chiến PvP +45% sát thương và hút 40% máu!'
  },
  lightning_storm: {
    title: '⚡ BÃO SÉT LÔI ĐÌNH',
    short: 'Bão Sét',
    kind: 'disaster',
    dur: 24,
    accent: '#facc15',
    msg: 'Rồng Lôi Bão Đêm giáng sấm sét xuyên mặt nước! Cá phải lặn sâu tránh điện giật!'
  },
  deep_freeze: {
    title: '❄️ KỶ BĂNG HÀ',
    short: 'Kỷ Băng Hà',
    kind: 'disaster',
    dur: 24,
    accent: '#38bdf8',
    msg: 'Rồng Băng đóng băng mặt hồ xuống 8°C! Toàn bể bơi chậm vì cóng lạnh!'
  },
  volcano_eruption: {
    title: '🌋 MẠCH NGẦM NÚI LỬA',
    short: 'Núi Lửa Đáy Biển',
    kind: 'disaster',
    dur: 24,
    accent: '#fb923c',
    msg: 'Rồng Lửa đánh thức 3 miệng núi lửa đáy biển! Nhiệt độ vọt 35°C, dung nham phun trào!'
  },
  whirlpool: {
    title: '🌀 XOÁY NƯỚC ĐẠI DƯƠNG',
    short: 'Xoáy Nước',
    kind: 'disaster',
    dur: 22,
    accent: '#22d3ee',
    msg: 'Lốc xoáy khổng lồ cuốn phăng đàn cá và thức ăn giữa đại dương!'
  },
  siren_song: {
    title: '🧜‍♀️ KHÚC HÁT HẢI YÊU SIREN',
    short: 'Khúc Hát Siren',
    kind: 'blessing',
    dur: 24,
    accent: '#2dd4bf',
    msg: 'Hải Yêu Siren ngân vang khúc hát thôi miên: ngừng chiến đấu, chữa sạch bệnh & đẻ trứng hàng loạt!'
  },
  golden_rush: {
    title: '🐉 GIỜ VÀNG RỒNG PHÚ QUÝ (x3 EXP)',
    short: 'Giờ Vàng x3 EXP',
    kind: 'blessing',
    dur: 24,
    accent: '#fde047',
    msg: 'Rồng Vàng Phú Quý ban phúc! x3 EXP toàn bể & thả quà lúc này cá lên thẳng Lv.2!'
  },
  biolum_night: {
    title: '✨ ĐÊM PHÁT QUANG',
    short: 'Đêm Phát Quang',
    kind: 'blessing',
    dur: 26,
    accent: '#a855f7',
    msg: 'Đàn Sứa Lược Phát Quang ghé thăm! Toàn bể hồi máu, tăng O₂ và x2 tốc độ ấp trứng!'
  },
  whale_fall: {
    title: '🐋 ĐẠI TIỆC CÁ VOI',
    short: 'Đại Tiệc Cá Voi',
    kind: 'blessing',
    dur: 24,
    accent: '#34d399',
    msg: 'Cá Voi Gai Vực Sâu băng qua bể rải cơn mưa thịt và kho báu dinh dưỡng!'
  }
};

const RAID_BOSS_KEYS = ['boss_kraken', 'boss_angler', 'boss_shark'];
const DRAMATIC_DISASTER_KEYS = [
  'boss_kraken', 'boss_angler', 'boss_shark', 'treasure_mimic',
  'blood_moon', 'lightning_storm', 'deep_freeze', 'volcano_eruption', 'whirlpool'
];
const BLESSING_EVENT_KEYS = ['siren_song', 'golden_rush', 'biolum_night', 'whale_fall'];

const eventState = {
  active: null,
  timer: 0,
  maxTimer: 1,
  elapsed: 0,
  actors: [],
  bolts: [],
  beams: [],
  flashAlpha: 0,
  snow: [],
  vents: [],
  whirlpool: null,
  bossDmgByOwner: new Map(),
  lastAttacker: null,
  lastBossIdx: -1,
  bundleReady: false,
};
world.eventState = eventState;

function isRaidEvent(key = eventState.active) {
  return key === 'boss_kraken' || key === 'boss_angler' || key === 'boss_shark' || key === 'treasure_mimic';
}
function isMajorDangerEvent(key = eventState.active) {
  return ['boss_kraken', 'boss_angler', 'boss_shark', 'blood_moon', 'lightning_storm', 'volcano_eruption', 'whirlpool'].includes(key);
}
function isBloodMoonActive() { return eventState.active === 'blood_moon'; }
function isSirenPeaceActive() { return eventState.active === 'siren_song'; }
function getEventExpMultiplier() { return eventState.active === 'golden_rush' ? 3 : 1; }

function initEventBundle() {
  const list = window.EVENT_SPINE_BUNDLE || [];
  if (!list.length) return;
  let left = list.length;
  for (const entry of list) {
    const img = new Image();
    img.onload = () => {
      try {
        const glTex = new spine.webgl.GLTexture(glCtx, img, false);
        const atlas = new spine.TextureAtlas(entry.atlasText, () => glTex);
        const loader = new spine.AtlasAttachmentLoader(atlas);
        const jsonParser = new spine.SkeletonJson(loader);
        const skelData = jsonParser.readSkeletonData(entry.spineJson);
        const animData = new spine.AnimationStateData(skelData);
        animData.defaultMix = 0.18;
        EVENT_SPECIES[entry.id] = {
          ...entry,
          skelData,
          animData,
          hasExt: !!skelData.findAnimation('ext'),
        };
      } catch (err) {
        console.warn('[Events] Failed compiling Spine actor', entry.id, err);
      }
      if (--left === 0) eventState.bundleReady = true;
    };
    img.src = entry.sheetUrl;
  }
}

function createEventActor(speciesId, opts = {}) {
  const sp = EVENT_SPECIES[speciesId];
  if (!sp) return null;
  const skel = new spine.Skeleton(sp.skelData);
  skel.setToSetupPose();
  const state = new spine.AnimationState(sp.animData);
  state.setAnimation(0, 'swim', true);
  const w = sp.spineJson.skeleton.width || 240;
  const targetLen = opts.bodyLength || 260;
  const scale = targetLen / Math.max(80, w);
  const actor = {
    id: speciesId,
    sp,
    kind: opts.kind || 'boss',
    subKind: opts.subKind || '',
    name: opts.name || sp.vi,
    x: opts.x ?? world.w * 0.5,
    y: opts.y ?? world.h * 0.45,
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
    tx: opts.tx ?? world.w * 0.5,
    ty: opts.ty ?? world.h * 0.45,
    facing: opts.facing ?? 1,
    scale,
    skel,
    state,
    hp: opts.hp || 0,
    maxHp: opts.hp || 0,
    hitFlash: 0,
    skillCd: opts.skillCd ?? 3.5,
    chargeTimer: 0,
    chestPhase: opts.chestPhase || '',
    willBeMimic: !!opts.willBeMimic,
    phase: Math.random() * Math.PI * 2,
    alpha: 0,
  };
  skel.x = actor.x;
  skel.y = -actor.y;
  skel.scaleX = actor.facing * scale;
  skel.scaleY = scale;
  skel.updateWorldTransform();
  return actor;
}

function playActorAnim(a, name, loop = false) {
  if (!a || !a.sp.skelData.findAnimation(name)) return;
  a.state.setAnimation(0, name, loop);
  if (!loop) a.state.addAnimation(0, 'swim', true, 0);
}

function stopActiveEvent(silent = false) {
  if (!eventState.active) return;
  const ended = WORLD_EVENT_DEFS[eventState.active];
  eventState.active = null;
  eventState.timer = 0;
  eventState.actors = [];
  eventState.bolts = [];
  eventState.beams = [];
  eventState.snow = [];
  eventState.vents = [];
  eventState.whirlpool = null;
  eventState.flashAlpha = 0;
  eventState.bossDmgByOwner.clear();
  eventState.lastAttacker = null;
  if (!silent && ended) {
    addLog(`✅ Kết thúc sự kiện <b>${ended.title}</b>.`, 'env');
  }
}
window.stopActiveEvent = stopActiveEvent;

function triggerRandomBossRaid(caller = null) {
  eventState.lastBossIdx = (eventState.lastBossIdx + 1) % RAID_BOSS_KEYS.length;
  return triggerEvent(RAID_BOSS_KEYS[eventState.lastBossIdx], caller);
}
window.triggerRandomBossRaid = triggerRandomBossRaid;

function triggerEvent(key, customCaller = null) {
  const def = WORLD_EVENT_DEFS[key];
  if (!def) return false;

  stopActiveEvent(true);
  if (world.disaster.active) {
    if (world.disaster.active === 'bubblerJam') world.bubbler = true;
    world.disaster.active = null;
    world.disaster.timer = 0;
  }
  world.disaster.cooldown = 52 + Math.random() * 18;

  eventState.active = key;
  eventState.timer = def.dur;
  eventState.maxTimer = def.dur;
  eventState.elapsed = 0;
  eventState.actors = [];
  eventState.bolts = [];
  eventState.beams = [];
  eventState.snow = [];
  eventState.vents = [];
  eventState.whirlpool = null;
  eventState.flashAlpha = 0;
  eventState.bossDmgByOwner.clear();
  eventState.lastAttacker = null;

  const camX = clamp(world.cam.x || world.w * 0.5, 420, world.w - 420);
  const floorY = world.h - SAND_H - 22;
  const raidHp = Math.round(350 + Math.min(28, world.fishes.length) * 24);

  if (key === 'boss_kraken') {
    const a = createEventActor(1014598, {
      kind: 'boss', subKind: 'kraken', name: 'Kraken Ma Cà Rồng',
      bodyLength: 350, x: camX, y: world.h * 0.44, hp: raidHp, skillCd: 5.5,
    });
    if (a) eventState.actors.push(a);
    world.shake = 10; soundEffect('boss');
  } else if (key === 'boss_angler') {
    const a = createEventActor(101184, {
      kind: 'boss', subKind: 'angler', name: 'Cá Đèn Lồng Vực Sâu',
      bodyLength: 360, x: camX, y: world.h * 0.50, hp: raidHp, skillCd: 4.8,
    });
    if (a) eventState.actors.push(a);
    world.shake = 9; soundEffect('boss');
  } else if (key === 'boss_shark') {
    const a = createEventActor(1013227, {
      kind: 'boss', subKind: 'shark', name: 'Cá Mập Hổ Vực Sâu',
      bodyLength: 360, x: camX, y: world.h * 0.42, hp: Math.round(raidHp * 0.92), skillCd: 4.2,
    });
    if (a) eventState.actors.push(a);
    world.shake = 10; soundEffect('boss');
  } else if (key === 'treasure_mimic') {
    const a = createEventActor(1013757, {
      kind: 'mimic', name: 'Rương Kho Báu Hoàng Kim',
      bodyLength: 230, x: camX, y: floorY - 75, hp: 240,
      chestPhase: 'sealed', willBeMimic: Math.random() < 0.55, skillCd: 3.0,
    });
    if (a) eventState.actors.push(a);
    for (let i = 0; i < 45; i++) {
      eventState.snow.push({ x: camX + (Math.random() - 0.5) * 420, y: floorY - Math.random() * 240, vx: (Math.random() - 0.5) * 24, vy: -30 - Math.random() * 45, r: 2.2 + Math.random() * 2.8, p: Math.random() * 6.28, kind: 'gold' });
    }
    soundEffect('chest');
  } else if (key === 'blood_moon') {
    const a = createEventActor(1013786, {
      kind: 'vampire', name: 'Huyết Nguyệt Ma Cà Rồng',
      bodyLength: 290, x: camX, y: WATER_TOP + 210, tx: camX + 360, ty: WATER_TOP + 240, skillCd: 4.5,
    });
    if (a) eventState.actors.push(a);
    for (let i = 0; i < 75; i++) {
      eventState.snow.push({ x: Math.random() * world.w, y: WATER_TOP + Math.random() * (floorY - WATER_TOP), vx: (Math.random() - 0.5) * 26, vy: -22 - Math.random() * 34, r: 2 + Math.random() * 3.5, p: Math.random() * 6.28, kind: 'blood' });
    }
    world.shake = 7; soundEffect('alert');
  } else if (key === 'lightning_storm') {
    const a = createEventActor(1014048, {
      kind: 'dragon', name: 'Rồng Lôi Bão Đêm', bodyLength: 310,
      x: Math.max(200, camX - 420), y: WATER_TOP + 180, tx: Math.min(world.w - 200, camX + 420), ty: WATER_TOP + 210, skillCd: 1.8,
    });
    if (a) eventState.actors.push(a);
    for (let i = 0; i < 85; i++) {
      eventState.snow.push({ x: Math.random() * world.w, y: Math.random() * world.h, vx: -120 - Math.random() * 60, vy: 580 + Math.random() * 220, r: 1.4, kind: 'rain' });
    }
    world.shake = 6; soundEffect('thunder');
  } else if (key === 'deep_freeze') {
    const a = createEventActor(1014116, {
      kind: 'dragon', name: 'Rồng Băng Hàn Phách', bodyLength: 300,
      x: Math.min(world.w - 200, camX + 420), y: WATER_TOP + 230, tx: Math.max(200, camX - 420), ty: WATER_TOP + 260, facing: -1, skillCd: 2.2,
    });
    if (a) eventState.actors.push(a);
    for (let i = 0; i < 110; i++) {
      eventState.snow.push({ x: Math.random() * world.w, y: WATER_TOP + Math.random() * (world.h - WATER_TOP), vx: (Math.random() - 0.5) * 28, vy: 34 + Math.random() * 44, r: 2 + Math.random() * 3.2, p: Math.random() * 6.28, kind: 'ice' });
    }
    soundEffect('freeze');
  } else if (key === 'volcano_eruption') {
    const a = createEventActor(1014006, {
      kind: 'dragon', name: 'Rồng Lửa Bình Minh', bodyLength: 300,
      x: camX, y: world.h * 0.58, tx: camX + 340, ty: world.h * 0.45, skillCd: 2.0,
    });
    if (a) eventState.actors.push(a);
    eventState.vents = [
      { x: world.w * 0.24, power: 1.0 },
      { x: world.w * 0.50, power: 1.15 },
      { x: world.w * 0.76, power: 1.0 },
    ];
    for (let i = 0; i < 95; i++) {
      const v = eventState.vents[i % eventState.vents.length];
      eventState.snow.push({ x: v.x + (Math.random() - 0.5) * 90, y: floorY - Math.random() * 900, vx: (Math.random() - 0.5) * 35, vy: -140 - Math.random() * 140, r: 2.5 + Math.random() * 4.5, p: Math.random() * 6.28, kind: 'ember' });
    }
    world.shake = 8; soundEffect('volcano');
  } else if (key === 'whirlpool') {
    eventState.whirlpool = {
      x: camX, y: WATER_TOP + (floorY - WATER_TOP) * 0.48, radius: 560, angle: 0, dir: Math.random() < 0.5 ? 1 : -1,
    };
    for (let i = 0; i < 90; i++) {
      eventState.snow.push({ ang: Math.random() * Math.PI * 2, dist: 30 + Math.random() * 520, spd: 1.8 + Math.random() * 2.8, r: 2 + Math.random() * 3.5, kind: 'vortex' });
    }
    world.shake = 5; soundEffect('splash');
  } else if (key === 'siren_song') {
    const a = createEventActor(1013621, {
      kind: 'siren', name: 'Hải Yêu Siren', bodyLength: 290,
      x: camX, y: world.h * 0.46, skillCd: 2.4,
    });
    if (a) eventState.actors.push(a);
    for (let i = 0; i < 85; i++) {
      eventState.snow.push({ x: Math.random() * world.w, y: WATER_TOP + Math.random() * (floorY - WATER_TOP), vx: (Math.random() - 0.5) * 20, vy: -18 - Math.random() * 26, r: 2 + Math.random() * 2.8, p: Math.random() * 6.28, hue: 162 + Math.random() * 42, kind: 'glow' });
    }
    soundEffect('heal');
  } else if (key === 'golden_rush') {
    const a = createEventActor(1013479, {
      kind: 'golden_dragon', name: 'Rồng Vàng Phú Quý', bodyLength: 350,
      x: Math.max(220, camX - 380), y: WATER_TOP + 260, tx: Math.min(world.w - 220, camX + 420), ty: WATER_TOP + 280, skillCd: 1.4,
    });
    if (a) eventState.actors.push(a);
    for (let i = 0; i < 115; i++) {
      eventState.snow.push({ x: Math.random() * world.w, y: WATER_TOP + Math.random() * (floorY - WATER_TOP), vx: (Math.random() - 0.5) * 25, vy: 28 + Math.random() * 45, r: 2.4 + Math.random() * 3.4, p: Math.random() * 6.28, kind: 'gold' });
    }
    soundEffect('birth');
  } else if (key === 'biolum_night') {
    for (let i = 0; i < 5; i++) {
      const a = createEventActor(1013132, {
        kind: 'jelly', name: 'Sứa Lược Phát Quang', bodyLength: 145 + (i % 3) * 28,
        x: clamp(camX + (i - 2) * 240 + (Math.random() - 0.5) * 90, 140, world.w - 140),
        y: WATER_TOP + 180 + Math.random() * (floorY - WATER_TOP - 340),
      });
      if (a) eventState.actors.push(a);
    }
    for (let i = 0; i < 120; i++) {
      eventState.snow.push({ x: Math.random() * world.w, y: WATER_TOP + Math.random() * (floorY - WATER_TOP), vx: (Math.random() - 0.5) * 18, vy: -12 - Math.random() * 24, r: 1.8 + Math.random() * 3.0, p: Math.random() * 6.28, hue: 175 + Math.random() * 115, kind: 'glow' });
    }
    soundEffect('birth');
  } else if (key === 'whale_fall') {
    const fromLeft = Math.random() < 0.5;
    const a = createEventActor(1013245, {
      kind: 'whale', name: 'Cá Voi Gai Vực Sâu', bodyLength: 420,
      x: fromLeft ? -160 : world.w + 160, y: WATER_TOP + 340,
      tx: fromLeft ? world.w + 220 : -220, ty: WATER_TOP + 380,
      facing: fromLeft ? 1 : -1, skillCd: 0.9,
    });
    if (a) eventState.actors.push(a);
    soundEffect('birth');
  }

  const callerTag = customCaller ? ` (${customCaller})` : '';
  addLog(`🌟 <b>SỰ KIỆN: ${def.title}${callerTag}</b> — ${def.msg}`, def.kind === 'blessing' ? 'birth' : 'kill');
  addPopup(camX, WATER_TOP + 54, `${def.title}!`, def.accent);
  const mt = document.getElementById('moreTools');
  if (mt && mt.open) mt.open = false;
  window.onLiveWorldEvent?.(key, def, customCaller);
  return true;
}
window.triggerEvent = triggerEvent;

function spawnLightningBolt(tx, floorY) {
  const pts = [{ x: tx, y: 0 }];
  let x = tx, y = 0;
  const yEnd = Math.min(floorY - 30, WATER_TOP + 380 + Math.random() * 520);
  const segs = 12;
  for (let i = 1; i <= segs; i++) {
    y = (yEnd * i) / segs;
    x += (Math.random() - 0.5) * 68;
    pts.push({ x, y });
  }
  eventState.bolts.push({ x: tx, yEnd, pts, life: 0.42, maxLife: 0.42 });
  eventState.flashAlpha = 0.58;
  world.shake = Math.max(world.shake, 9);
  world.shockwaves.push({ x, y: yEnd, r: 12, maxR: 175, life: 0.55, maxLife: 0.55, color: '#fef08a' });
  soundEffect('thunder', tx, yEnd);

  for (const f of world.fishes) {
    if (f.hiddenInCave) continue;
    const d = Math.hypot(f.x - tx, f.y - (WATER_TOP + (yEnd - WATER_TOP) * 0.65));
    if (d < 210) {
      const dmg = (1 - d / 210) * f.maxHp * 0.14;
      f.hp = Math.max(4, f.hp - dmg);
      f.hitFlash = 0.45;
      f.vx += (f.x >= tx ? 1 : -1) * 140;
      f.vy += 110;
      addPopup(f.x, f.y - 22, '⚡ Choáng!', '#fde047');
    }
  }
}

function handleBossVictory(boss, isTreasureJackpot = false) {
  const bx = boss.x, by = boss.y;
  const bossTitle = boss.name || 'Boss Vực Sâu';
  world.shake = 16;
  eventState.flashAlpha = 0.72;
  soundEffect(isTreasureJackpot ? 'chest' : 'victory', bx, by);
  for (let i = 0; i < 3; i++) {
    const dur = 0.75 + i * 0.15;
    world.shockwaves.push({ x: bx, y: by, r: 16, maxR: 260 + i * 95, life: dur, maxLife: dur, color: i === 0 ? '#fde047' : '#f43f5e' });
  }
  for (let i = 0; i < 38; i++) {
    const a = Math.random() * Math.PI * 2, s = 80 + Math.random() * 240;
    world.particles.push({ x: bx, y: by, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.8 + Math.random() * 0.5, r: 3 + Math.random() * 4, kind: i % 2 ? 'scale' : 'blood' });
  }
  const lootCount = isTreasureJackpot ? 26 : 22;
  for (let i = 0; i < lootCount; i++) {
    world.pellets.push({
      x: clamp(bx + (Math.random() - 0.5) * 440, 40, world.w - 40),
      y: clamp(by + (Math.random() - 0.5) * 180, WATER_TOP + 20, world.h - SAND_H - 30),
      vy: 18 + Math.random() * 26,
      type: i < 15 ? 'meat' : 'pellet',
      onFloor: false,
      age: 0,
    });
  }
  for (const f of world.fishes) {
    f.hp = f.maxHp;
    f.hunger = Math.min(100, f.hunger + 45);
    f.energy = 100;
    if (f.ownerName) window.grantFishExp?.(f, isTreasureJackpot ? 65 : 55);
  }
  let mvpName = 'Đàn Cá Bể';
  let bestDmg = 0;
  for (const [k, v] of eventState.bossDmgByOwner.entries()) {
    if (v > bestDmg) { bestDmg = v; mvpName = k; }
  }
  const finisher = eventState.lastAttacker;
  if (finisher && world.fishes.includes(finisher)) {
    finisher.kills += isTreasureJackpot ? 1 : 2;
    finisher.hp = finisher.maxHp;
    window.grantFishExp?.(finisher, isTreasureJackpot ? 180 : 100);
    addPopup(finisher.x, finisher.y - 40, isTreasureJackpot ? '💎 NỔ KHO BÁU +180 EXP!' : `👑 HẠ ${bossTitle.toUpperCase()}!`, '#fde047');
  }
  const banner = isTreasureJackpot ? `💎 KHO BÁU THẬT! MVP: ${mvpName}` : `🏆 HẠ ${bossTitle}! MVP: ${mvpName}`;
  addPopup(bx, by - 46, banner, '#fde047');
  addLog(`🏆 <b>${isTreasureJackpot ? 'MỞ TRÚNG KHO BÁU HOÀNG KIM' : 'ĐÃ HẠ GỤC ' + bossTitle.toUpperCase()}!</b> MVP: <b>${mvpName}</b> (${Math.round(bestDmg)} sát thương). Toàn bể hồi 100% HP + Mưa Thịt!`, 'birth');
  window.onLiveBossVictory?.(mvpName, Math.round(bestDmg), isTreasureJackpot ? 'Kho Báu Hoàng Kim' : bossTitle);
  stopActiveEvent(true);
}

function applyRaidHitToActor(a, dmg, credit, attackerFish = null) {
  a.hp = Math.max(0, a.hp - dmg);
  a.hitFlash = 0.22;
  if (attackerFish) eventState.lastAttacker = attackerFish;
  eventState.bossDmgByOwner.set(credit, (eventState.bossDmgByOwner.get(credit) || 0) + dmg);

  // Treasure Chest 50% HP reveal: Real Jackpot vs Mimic Monster!
  if (a.kind === 'mimic' && a.chestPhase === 'sealed' && a.hp <= a.maxHp * 0.50) {
    if (!a.willBeMimic) {
      handleBossVictory(a, true);
      return true;
    } else {
      a.chestPhase = 'mimic';
      a.name = 'Quái Rương Mimic';
      playActorAnim(a, a.sp.hasExt ? 'ext' : 'eat', false);
      world.shake = Math.max(world.shake, 11);
      world.shockwaves.push({ x: a.x, y: a.y, r: 20, maxR: 260, life: 0.7, maxLife: 0.7, color: '#fbbf24' });
      addPopup(a.x, a.y - 80, '😈 QUÁI RƯƠNG MIMIC THỨC TỈNH!', '#fbbf24');
      addLog('😈 <b>Rương Kho Báu là QUÁI MIMIC!</b> Đuổi theo cắn & bắn Tim để rơi cám vàng!', 'kill');
      soundEffect('alert');
    }
  }

  // Every hit on an awakened Mimic pops out golden loot!
  if (a.kind === 'mimic' && a.chestPhase === 'mimic' && Math.random() < 0.65) {
    world.pellets.push({
      x: clamp(a.x + (Math.random() - 0.5) * 90, 40, world.w - 40),
      y: clamp(a.y + (Math.random() - 0.5) * 50, WATER_TOP + 20, world.h - SAND_H - 25),
      vy: 14 + Math.random() * 16,
      type: Math.random() < 0.5 ? 'meat' : 'pellet',
      onFloor: false,
      age: 0,
    });
  }

  if (a.hp <= 0) {
    handleBossVictory(a, false);
    return true;
  }
  return false;
}

function fireViewerBossAttack(owner, power = 12, kind = 'like') {
  if (!isRaidEvent()) return false;
  const boss = eventState.actors[0];
  if (!boss || boss.hp <= 0) return false;

  const dmg = clamp(Math.round(power), 3, 40);
  const spreadX = (Math.random() - 0.5) * 680;
  const x0 = clamp((world.cam.x || boss.x) + spreadX, 80, world.w - 80);
  const y0 = world.h - 24;
  const color = kind === 'like' ? '#f472b6' : '#38bdf8';
  eventState.beams.push({ x0, y0, x1: boss.x, y1: boss.y, color, life: 0.42, maxLife: 0.42, kind });
  const credit = owner || '@Viewer';
  const ownFish = world.fishes.find(f => f.ownerName && f.ownerName.toLowerCase() === credit.toLowerCase());
  if (ownFish) window.grantFishExp?.(ownFish, Math.round(dmg * 0.8));

  world.shockwaves.push({ x: boss.x + (Math.random() - 0.5) * 50, y: boss.y + (Math.random() - 0.5) * 50, r: 8, maxR: 68, life: 0.35, maxLife: 0.35, color });
  for (let i = 0; i < 6; i++) {
    const a = Math.random() * Math.PI * 2, s = 55 + Math.random() * 110;
    world.particles.push({ x: boss.x, y: boss.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 2.8, kind: 'scale', life: 0.45 });
  }
  addPopup(boss.x + (Math.random() - 0.5) * 110, boss.y - 55, `${kind === 'like' ? '❤️' : '⚡'} -${dmg} ${credit}`, color);
  if (Math.random() < 0.45) soundEffect('bite', boss.x, boss.y);

  applyRaidHitToActor(boss, dmg, credit, ownFish || null);
  return true;
}
window.fireViewerBossAttack = fireViewerBossAttack;

function triggerSirenMassBreeding() {
  if (typeof layEgg !== 'function' || world.fishes.length + world.eggs.length >= 62) return;
  let laid = 0;
  const used = new Set();
  for (const f of world.fishes) {
    if (laid >= 2 || used.has(f.uid) || f.onDryRock || f.postSpawn || f.hp < f.maxHp * 0.5) continue;
    const mate = world.fishes.find(o => o !== f && !used.has(o.uid) && o.id === f.id && o.gender !== f.gender && !o.onDryRock && !o.postSpawn);
    if (mate) {
      used.add(f.uid); used.add(mate.uid);
      const egg = layEgg(f, mate, 0.55, 62);
      if (egg) {
        laid++;
        addPopup(egg.x, egg.y - 20, '🧜‍♀️ Trứng Phúc Lành!', '#5eead4');
      }
    }
  }
}

function updateEvents(dt) {
  if (eventState.flashAlpha > 0) eventState.flashAlpha = Math.max(0, eventState.flashAlpha - dt * 1.6);
  for (let i = eventState.bolts.length - 1; i >= 0; i--) {
    eventState.bolts[i].life -= dt;
    if (eventState.bolts[i].life <= 0) eventState.bolts.splice(i, 1);
  }
  for (let i = eventState.beams.length - 1; i >= 0; i--) {
    eventState.beams[i].life -= dt;
    if (eventState.beams[i].life <= 0) eventState.beams.splice(i, 1);
  }
  if (!eventState.active) return;

  const key = eventState.active;
  const floorY = world.h - SAND_H - 22;
  eventState.elapsed += dt;
  eventState.timer -= dt;

  // Environmental impacts per event
  if (key === 'deep_freeze') {
    world.temp = Math.max(8, world.temp - 8.5 * dt);
    for (const f of world.fishes) {
      if (hasTrait(f, 'coldLover')) continue;
      f.vx *= Math.max(0.55, 1 - 1.15 * dt);
      f.vy *= Math.max(0.55, 1 - 1.15 * dt);
      if (f.y < WATER_TOP + 210 && !f.hiddenInCave) {
        f.hp = Math.max(6, f.hp - 1.8 * dt);
        f.vy += 26 * dt;
      }
    }
  } else if (key === 'volcano_eruption') {
    world.temp = Math.min(35, world.temp + 6.5 * dt);
    world.o2 = Math.max(22, world.o2 - 1.6 * dt);
    for (const v of eventState.vents) {
      for (const f of world.fishes) {
        const dx = Math.abs(f.x - v.x);
        if (dx < 85 && f.y > WATER_TOP + 120) {
          const strength = (1 - dx / 85);
          f.vy -= 180 * strength * dt;
          f.vx += (f.x >= v.x ? 1 : -1) * 90 * strength * dt;
          if (f.y > floorY - 380) {
            f.hp = Math.max(6, f.hp - 3.6 * strength * dt);
            f.hitFlash = Math.max(f.hitFlash, 0.12);
          }
        }
      }
    }
  } else if (key === 'whirlpool' && eventState.whirlpool) {
    const wp = eventState.whirlpool;
    wp.angle += wp.dir * dt * 2.9;
    wp.x = clamp(wp.x + Math.sin(eventState.elapsed * 0.45) * 48 * dt, 480, world.w - 480);
    for (const f of world.fishes) {
      if (f.hiddenInCave) continue;
      const dx = wp.x - f.x, dy = wp.y - f.y;
      const d = Math.hypot(dx, dy);
      if (d < wp.radius && d > 18) {
        const factor = Math.pow(1 - d / wp.radius, 1.15);
        const resist = clamp(fishSize(f) / 145, 0.35, 1.0);
        const pull = (1 - resist * 0.48) * factor;
        const nx = dx / d, ny = dy / d;
        const tx = -ny * wp.dir, ty = nx * wp.dir;
        f.vx += (nx * 165 + tx * 290) * pull * dt;
        f.vy += (ny * 125 + ty * 210) * pull * dt;
      }
    }
    for (const p of world.pellets) {
      const dx = wp.x - p.x, dy = wp.y - p.y, d = Math.hypot(dx, dy);
      if (d < wp.radius && d > 16) {
        const factor = 1 - d / wp.radius;
        p.onFloor = false;
        const sx = ((dx / d) * 65 - (dy / d) * wp.dir * 195) * factor;
        const sy = ((dy / d) * 55 + (dx / d) * wp.dir * 145) * factor;
        p.x += sx * dt;
        p.y = clamp(p.y + sy * dt, WATER_TOP + 12, floorY);
        p.vx = (p.vx || 0) * 0.6 + sx * 0.4;
        p.vy = (p.vy || 0) * 0.6 + sy * 0.4;
        p.vr = (p.vr || 0) + wp.dir * 6 * factor * dt;
      }
    }
  } else if (key === 'biolum_night') {
    world.o2 = Math.min(100, world.o2 + 4.5 * dt);
    world.nh3 = Math.max(0, world.nh3 - 1.2 * dt);
    for (const f of world.fishes) {
      f.hp = Math.min(f.maxHp, f.hp + 2.4 * dt);
      f.hunger = Math.min(100, f.hunger + 1.8 * dt);
      f.energy = Math.min(100, f.energy + 3.0 * dt);
    }
    for (const e of world.eggs) e.progress += dt * 1.1;
  } else if (key === 'siren_song') {
    const siren = eventState.actors[0];
    for (const f of world.fishes) {
      f.ichTimer = 0;
      f.venomTimer = 0;
      f.hp = Math.min(f.maxHp, f.hp + 2.0 * dt);
      if (siren && !f.onDryRock && !isCrawler(f)) {
        const dx = siren.x - f.x, dy = siren.y - f.y, d = Math.hypot(dx, dy) || 1;
        if (d > 140 && d < 620) {
          // Gentle mesmerizing spiral orbit around the Siren
          const nx = dx / d, ny = dy / d;
          f.vx += (nx * 65 - ny * 85) * dt;
          f.vy += (ny * 55 + nx * 65) * dt;
        }
      }
    }
  } else if (key === 'golden_rush') {
    for (const f of world.fishes) {
      if (f.ownerName) window.grantFishExp?.(f, 2.2 * dt);
    }
  }

  // Update weather & ambient particles
  for (const pt of eventState.snow) {
    if (pt.kind === 'vortex' && eventState.whirlpool) {
      pt.ang += eventState.whirlpool.dir * pt.spd * dt;
      pt.dist -= 58 * dt;
      if (pt.dist < 24) pt.dist = 320 + Math.random() * 240;
    } else {
      pt.x += pt.vx * dt + ((pt.kind === 'ice' || pt.kind === 'gold') ? Math.sin(eventState.elapsed * 2 + pt.p) * 18 * dt : 0);
      pt.y += pt.vy * dt;
      if (pt.kind === 'rain' && pt.y > world.h) { pt.y = -20; pt.x = Math.random() * world.w; }
      else if ((pt.kind === 'ice' || pt.kind === 'gold') && pt.y > world.h) { pt.y = WATER_TOP; pt.x = Math.random() * world.w; }
      else if (pt.kind === 'gold' && pt.y < WATER_TOP) { pt.y = floorY; pt.x = Math.random() * world.w; }
      else if (pt.kind === 'ember' && pt.y < WATER_TOP) {
        const v = eventState.vents[Math.floor(Math.random() * eventState.vents.length)];
        pt.y = floorY; pt.x = v.x + (Math.random() - 0.5) * 85;
      } else if ((pt.kind === 'glow' || pt.kind === 'blood') && pt.y < WATER_TOP) {
        pt.y = floorY; pt.x = Math.random() * world.w;
      }
    }
  }

  // Update Spine Event Actors
  for (const a of eventState.actors) {
    a.alpha = Math.min(1, a.alpha + dt * 1.4);
    if (a.hitFlash > 0) a.hitFlash = Math.max(0, a.hitFlash - dt);

    if (a.kind === 'boss' || a.kind === 'mimic') {
      if (a.kind === 'mimic') {
        if (a.chestPhase === 'sealed') {
          // Bobs gently near seabed waiting to be cracked open
          a.y = floorY - 75 + Math.sin(eventState.elapsed * 2.4) * 10;
          a.vx = 0; a.vy = 0;
        } else {
          // Awakened Mimic flees fast across the tank!
          const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy) || 1;
          if (d < 95) {
            a.tx = 220 + Math.random() * (world.w - 440);
            a.ty = WATER_TOP + 180 + Math.random() * (floorY - WATER_TOP - 320);
          }
          a.vx += ((dx / d) * 240 - a.vx) * Math.min(1, 3.0 * dt);
          a.vy += ((dy / d) * 180 - a.vy) * Math.min(1, 3.0 * dt);
          a.x = clamp(a.x + a.vx * dt, 180, world.w - 180);
          a.y = clamp(a.y + a.vy * dt, WATER_TOP + 130, floorY - 100);
          if (Math.abs(a.vx) > 15) {
            const want = a.vx >= 0 ? 1 : -1;
            if (want !== a.facing) { a.facing = want; playActorAnim(a, 'turn', false); }
          }
        }
      } else if (a.subKind === 'shark') {
        // Boss Tiger Shark: high-speed bursts + Shark Charge!
        if (a.chargeTimer > 0) {
          a.chargeTimer -= dt;
          a.x = clamp(a.x + a.vx * dt, 180, world.w - 180);
          a.y = clamp(a.y + a.vy * dt, WATER_TOP + 130, floorY - 130);
          if (Math.random() < 0.55) {
            world.particles.push({ x: a.x - a.facing * 95, y: a.y + (Math.random() - 0.5) * 40, vx: -a.vx * 0.2, vy: -20, r: 3.5, kind: 'bubble', life: 0.45 });
          }
          for (const f of world.fishes) {
            if (!f.hiddenInCave && Math.hypot(f.x - a.x, f.y - a.y) < 120 && f.hitFlash <= 0) {
              f.hp = Math.max(8, f.hp - f.maxHp * 0.11);
              f.hitFlash = 0.45;
              f.vx += a.facing * 260;
              f.vy += (f.y >= a.y ? 1 : -1) * 140;
              addPopup(f.x, f.y - 24, '🦈 Bị Húc!', '#7dd3fc');
            }
          }
        } else {
          const targetX = world.w * 0.5 + Math.sin(eventState.elapsed * 0.52) * 760;
          const targetY = world.h * 0.44 + Math.cos(eventState.elapsed * 0.72) * 230;
          a.vx += ((targetX - a.x) * 1.15 - a.vx) * Math.min(1, 2.8 * dt);
          a.vy += ((targetY - a.y) * 1.15 - a.vy) * Math.min(1, 2.8 * dt);
          a.x = clamp(a.x + a.vx * dt, 200, world.w - 200);
          a.y = clamp(a.y + a.vy * dt, WATER_TOP + 140, floorY - 140);
          if (Math.abs(a.vx) > 14) {
            const want = a.vx >= 0 ? 1 : -1;
            if (want !== a.facing) { a.facing = want; playActorAnim(a, 'turn', false); }
          }
          a.skillCd -= dt;
          if (a.skillCd <= 0) {
            a.skillCd = 4.6;
            a.chargeTimer = 1.05;
            const dir = a.x > world.w * 0.5 ? -1 : 1;
            a.facing = dir;
            a.vx = dir * 520;
            a.vy = (Math.random() - 0.5) * 120;
            playActorAnim(a, 'eat', false);
            world.shake = Math.max(world.shake, 8);
            world.shockwaves.push({ x: a.x, y: a.y, r: 22, maxR: 220, life: 0.55, maxLife: 0.55, color: '#38bdf8' });
            addPopup(a.x, a.y - 90, '🦈 LAO XÉ NƯỚC!', '#7dd3fc');
            soundEffect('alert');
          }
        }
      } else {
        // Kraken & Deep-Sea Anglerfish patrol
        const targetX = world.w * 0.5 + Math.sin(eventState.elapsed * 0.34) * 580;
        const targetY = world.h * 0.46 + Math.cos(eventState.elapsed * 0.55) * 190;
        a.vx += ((targetX - a.x) * 0.75 - a.vx) * Math.min(1, 2.2 * dt);
        a.vy += ((targetY - a.y) * 0.75 - a.vy) * Math.min(1, 2.2 * dt);
        a.x = clamp(a.x + a.vx * dt, 220, world.w - 220);
        a.y = clamp(a.y + a.vy * dt, WATER_TOP + 160, floorY - 140);
        if (Math.abs(a.vx) > 12) {
          const want = a.vx >= 0 ? 1 : -1;
          if (want !== a.facing) { a.facing = want; playActorAnim(a, 'turn', false); }
        }
        a.skillCd -= dt;
        if (a.skillCd <= 0) {
          a.skillCd = a.subKind === 'angler' ? 5.4 : 6.2;
          playActorAnim(a, 'eat', false);
          world.shake = Math.max(world.shake, 8);
          if (a.subKind === 'angler') {
            // Lantern Lure: pulls fish INWARD toward the lantern & chomps close ones!
            world.shockwaves.push({ x: a.x + a.facing * 80, y: a.y - 50, r: 24, maxR: 340, life: 0.75, maxLife: 0.75, color: '#a3e635' });
            addPopup(a.x, a.y - 95, '🏮 ÁNH SÁNG THÔI MIÊN!', '#bef264');
            soundEffect('alert');
            for (const f of world.fishes) {
              if (f.hiddenInCave) continue;
              const dx = a.x - f.x, dy = a.y - f.y, d = Math.hypot(dx, dy) || 1;
              if (d < 420) {
                f.vx += (dx / d) * 230;
                f.vy += (dy / d) * 180;
                if (d < 170) { f.hp = Math.max(8, f.hp - f.maxHp * 0.09); f.hitFlash = 0.35; }
              }
            }
          } else {
            // Kraken Ink Shockwave pushback
            world.shockwaves.push({ x: a.x, y: a.y, r: 28, maxR: 320, life: 0.7, maxLife: 0.7, color: '#f43f5e' });
            addPopup(a.x, a.y - 95, '🐙 SÓNG MỰC VỰC SÂU!', '#fb7185');
            soundEffect('alert');
            for (const f of world.fishes) {
              const d = Math.hypot(f.x - a.x, f.y - a.y);
              if (d < 320) {
                const k = (1 - d / 320);
                f.vx += ((f.x - a.x) / (d || 1)) * 280 * k;
                f.vy += ((f.y - a.y) / (d || 1)) * 220 * k;
                f.hp = Math.max(8, f.hp - f.maxHp * 0.08 * k);
                f.hitFlash = 0.35;
              }
            }
          }
        }
      }

      // ALLIED RAID: ai.js handles smooth 'raid' steering & dashes; events.js handles strike hit detection cleanly!
      for (const f of world.fishes) {
        if (f.onDryRock || (a.kind === 'boss' && (f.p.group === 'support' || f.p.group === 'bottom'))) continue;
        const dxF = a.x - f.x, dyF = a.y - f.y, dF = Math.hypot(dxF, dyF) || 1;
        if (dF < 168 && f.biteCd <= 0) {
          const evoMul = window.getEvoTier ? window.getEvoTier(f.level).dmgMul : 1;
          const dmg = (f.p.group === 'predator' ? 16 : (f.p.group === 'fighter' ? 11 : 7)) * evoMul * (f.isBoss ? 1.7 : 1) * (f.buffTimer > 0 ? 1.35 : 1) * (0.85 + Math.random() * 0.3);
          f.biteCd = 0.85 + Math.random() * 0.45;
          playEat(f);
          // Natural recoil bounce after striking Boss so allied fish swoop in & out dynamically!
          f.vx -= (dxF / dF) * 145;
          f.vy -= (dyF / dF) * 95;
          const credit = f.ownerName || f.p.vi;
          window.grantFishExp?.(f, Math.round(dmg * 1.15));
          world.biteEffects.push({ x: a.x + (f.x - a.x) * 0.45, y: a.y + (f.y - a.y) * 0.45, ang: Math.atan2(dyF, dxF), scale: 0.9, life: 0.28, maxLife: 0.28, isKill: false });
          if (Math.random() < 0.35) addPopup(a.x + (Math.random() - 0.5) * 90, a.y - 45, `-${Math.round(dmg)}`, '#fde047');
          if (Math.random() < 0.3) soundEffect('bite', a.x, a.y);
          if (applyRaidHitToActor(a, dmg, credit, f)) return;
        }
      }
    } else if (a.kind === 'dragon' || a.kind === 'golden_dragon' || a.kind === 'vampire') {
      const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy) || 1;
      if (d < 90) {
        a.tx = 240 + Math.random() * (world.w - 480);
        a.ty = WATER_TOP + 150 + Math.random() * 340;
      }
      const spd = a.kind === 'golden_dragon' ? 190 : 175;
      a.vx += ((dx / d) * spd - a.vx) * Math.min(1, 2.2 * dt);
      a.vy += ((dy / d) * spd * 0.6 - a.vy) * Math.min(1, 2.2 * dt);
      a.x = clamp(a.x + a.vx * dt, 160, world.w - 160);
      a.y = clamp(a.y + a.vy * dt, WATER_TOP + 110, floorY - 220);
      if (Math.abs(a.vx) > 15) {
        const want = a.vx >= 0 ? 1 : -1;
        if (want !== a.facing) { a.facing = want; playActorAnim(a, 'turn', false); }
      }
      a.skillCd -= dt;
      if (a.skillCd <= 0) {
        playActorAnim(a, a.sp.hasExt ? 'ext' : 'eat', false);
        if (key === 'lightning_storm') {
          a.skillCd = 3.1 + Math.random() * 1.0;
          spawnLightningBolt(clamp(a.x + (Math.random() - 0.5) * 260, 120, world.w - 120), floorY);
          if (Math.random() < 0.45) spawnLightningBolt(clamp(world.cam.x + (Math.random() - 0.5) * 650, 120, world.w - 120), floorY);
        } else if (key === 'deep_freeze') {
          a.skillCd = 4.2;
          world.shockwaves.push({ x: a.x, y: a.y, r: 18, maxR: 280, life: 0.8, maxLife: 0.8, color: '#7dd3fc' });
          addPopup(a.x, a.y - 65, '❄️ HÀN KHÍ ĐÓNG BĂNG!', '#bae6fd');
        } else if (key === 'volcano_eruption') {
          a.skillCd = 4.0;
          world.shockwaves.push({ x: a.x, y: a.y, r: 18, maxR: 260, life: 0.75, maxLife: 0.75, color: '#fb923c' });
          addPopup(a.x, a.y - 65, '🔥 LÒ LỬA VỰC SÂU!', '#fdba74');
          world.shake = Math.max(world.shake, 5);
        } else if (key === 'golden_rush') {
          a.skillCd = 2.6;
          world.shockwaves.push({ x: a.x, y: a.y, r: 18, maxR: 250, life: 0.7, maxLife: 0.7, color: '#fde047' });
          addPopup(a.x, a.y - 65, '🐉 MƯA VÀNG x3 EXP!', '#fde047');
          for (let k = 0; k < 4; k++) {
            const gx = clamp(a.x + (Math.random() - 0.5) * 240, 40, world.w - 40);
            const gy = clamp(a.y + 30, WATER_TOP + 20, floorY - 40);
            const gt = k === 0 ? 'meat' : 'pellet';
            if (window.spawnFoodPellet) window.spawnFoodPellet(gx, gy, gt, { vy: 20 + Math.random() * 18 });
            else world.pellets.push({ x: gx, y: gy, vy: 20 + Math.random() * 18, type: gt, onFloor: false, age: 0 });
          }
        } else if (key === 'blood_moon') {
          a.skillCd = 4.6;
          world.shockwaves.push({ x: a.x, y: a.y, r: 20, maxR: 320, life: 0.75, maxLife: 0.75, color: '#ef4444' });
          addPopup(a.x, a.y - 70, '🩸 CUỒNG CHIẾN HÚT MÁU!', '#fca5a5');
        }
      }
    } else if (a.kind === 'siren') {
      a.phase += dt * 1.1;
      a.x = clamp(a.x + Math.cos(a.phase * 0.4) * 38 * dt, 320, world.w - 320);
      a.y = clamp(world.h * 0.46 + Math.sin(a.phase) * 55, WATER_TOP + 180, floorY - 220);
      a.skillCd -= dt;
      if (a.skillCd <= 0) {
        a.skillCd = 4.8;
        playActorAnim(a, a.sp.hasExt ? 'ext' : 'eat', false);
        world.shockwaves.push({ x: a.x, y: a.y, r: 22, maxR: 420, life: 1.1, maxLife: 1.1, color: '#2dd4bf' });
        addPopup(a.x, a.y - 80, '🧜‍♀️ KHÚC HÁT HÒA BÌNH & SINH SẢN!', '#5eead4');
        soundEffect('heal', a.x, a.y);
        triggerSirenMassBreeding();
      }
    } else if (a.kind === 'jelly') {
      a.phase += dt * 1.4;
      a.vx = Math.cos(a.phase * 0.45) * 32;
      a.vy = Math.sin(a.phase) * 26;
      a.x = clamp(a.x + a.vx * dt, 100, world.w - 100);
      a.y = clamp(a.y + a.vy * dt, WATER_TOP + 120, floorY - 140);
      a.facing = a.vx >= 0 ? 1 : -1;
    } else if (a.kind === 'whale') {
      const dir = a.tx > a.x ? 1 : -1;
      a.facing = dir;
      a.vx = dir * 130;
      a.vy = Math.sin(eventState.elapsed * 1.2) * 24;
      a.x += a.vx * dt;
      a.y = clamp(a.y + a.vy * dt, WATER_TOP + 220, floorY - 280);
      a.skillCd -= dt;
      if (a.skillCd <= 0 && a.x > 120 && a.x < world.w - 120) {
        a.skillCd = 0.72;
        playActorAnim(a, 'eat', false);
        for (let k = 0; k < 3; k++) {
          const wx = clamp(a.x - dir * 70 + (Math.random() - 0.5) * 90, 40, world.w - 40);
          const wy = clamp(a.y + 30 + (Math.random() - 0.5) * 40, WATER_TOP + 20, floorY - 20);
          const wt = k === 0 ? 'meat' : 'pellet';
          if (window.spawnFoodPellet) window.spawnFoodPellet(wx, wy, wt, { vx: -dir * 45 + (Math.random() - 0.5) * 40, vy: 16 + Math.random() * 20 });
          else world.pellets.push({ x: wx, y: wy, vy: 16 + Math.random() * 20, type: wt, onFloor: false, age: 0 });
        }
        world.particles.push({ x: a.x - dir * 80, y: a.y + 10, vx: -dir * 30, vy: -20, life: 0.7, r: 5, kind: 'scale' });
      }
    }

    a.state.update(dt);
    a.state.apply(a.skel);
    // Hide unused crowns on non-bosses & hide Screen-blend glow overlays (blow out to white under non-PMA WebGL)
    for (const sl of a.skel.slots || []) {
      if (sl.data.name === 'a_crown' && a.kind !== 'boss') sl.setAttachment(null);
      if (sl.data.blendMode === spine.BlendMode.Screen || sl.data.name === 'a_lvjing') sl.setAttachment(null);
    }
    if (a.hitFlash > 0) a.skel.color.set(1.0, 0.45, 0.45, a.alpha);
    else a.skel.color.set(1, 1, 1, a.alpha);
    a.skel.x = a.x;
    a.skel.y = -a.y;
    a.skel.scaleX = a.facing * a.scale;
    a.skel.scaleY = a.scale;
    a.skel.updateWorldTransform();
  }

  const dPill = document.getElementById('disasterPill');
  const dLbl = document.getElementById('disasterLabel');
  if (dPill && dLbl) {
    const def = WORLD_EVENT_DEFS[key];
    dPill.style.borderColor = def.accent;
    dPill.style.background = def.kind === 'blessing' ? 'rgba(20, 40, 56, 0.90)' : 'rgba(62, 18, 30, 0.90)';
    dLbl.innerHTML = `<span style="color:${def.accent}">${def.title} (${Math.ceil(eventState.timer)}s)</span>`;
  }

  if (eventState.timer <= 0) {
    if (isRaidEvent(key) && eventState.actors[0]) {
      addLog(`🌊 <b>${eventState.actors[0].name}</b> đã rút lui xuống đáy sâu!`, 'env');
    }
    stopActiveEvent(false);
  }
}

function renderEventsBack(ctx) {
  if (!eventState.active) return;
  const key = eventState.active;
  const w = world.w, h = world.h, floorY = h - SAND_H;

  if (key === 'lightning_storm') {
    ctx.fillStyle = 'rgba(8, 14, 34, 0.42)';
    ctx.fillRect(0, 0, w, h);
  } else if (key === 'blood_moon') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(127, 29, 29, 0.52)');
    g.addColorStop(0.5, 'rgba(69, 10, 10, 0.36)');
    g.addColorStop(1, 'rgba(24, 6, 14, 0.42)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Giant glowing Crimson Blood Moon near surface!
    const mx = world.cam.x || w * 0.5, my = WATER_TOP + 150;
    const mg = ctx.createRadialGradient(mx, my, 45, mx, my, 320);
    mg.addColorStop(0, 'rgba(248, 113, 113, 0.72)');
    mg.addColorStop(0.35, 'rgba(220, 38, 38, 0.38)');
    mg.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath(); ctx.arc(mx, my, 320, 0, Math.PI * 2); ctx.fill();
  } else if (key === 'siren_song') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(13, 148, 136, 0.24)');
    g.addColorStop(1, 'rgba(15, 23, 42, 0.22)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const s = eventState.actors[0];
    if (s) {
      const sg = ctx.createRadialGradient(s.x, s.y, 18, s.x, s.y, 340);
      sg.addColorStop(0, 'rgba(94, 234, 212, 0.42)');
      sg.addColorStop(0.5, 'rgba(45, 212, 191, 0.16)');
      sg.addColorStop(1, 'rgba(45, 212, 191, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(s.x, s.y, 340, 0, Math.PI * 2); ctx.fill();
    }
  } else if (key === 'golden_rush') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(250, 204, 21, 0.24)');
    g.addColorStop(0.6, 'rgba(202, 138, 4, 0.12)');
    g.addColorStop(1, 'rgba(66, 32, 6, 0.10)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else if (key === 'deep_freeze') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(125, 211, 252, 0.28)');
    g.addColorStop(0.5, 'rgba(14, 74, 118, 0.22)');
    g.addColorStop(1, 'rgba(6, 26, 52, 0.16)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else if (key === 'volcano_eruption') {
    const g = ctx.createLinearGradient(0, h, 0, WATER_TOP);
    g.addColorStop(0, 'rgba(220, 38, 38, 0.34)');
    g.addColorStop(0.55, 'rgba(234, 88, 12, 0.14)');
    g.addColorStop(1, 'rgba(124, 45, 18, 0.04)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (const v of eventState.vents) {
      const vg = ctx.createRadialGradient(v.x, floorY + 12, 8, v.x, floorY - 90, 210);
      vg.addColorStop(0, 'rgba(255, 190, 60, 0.85)');
      vg.addColorStop(0.35, 'rgba(239, 68, 68, 0.48)');
      vg.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = vg;
      ctx.fillRect(v.x - 220, floorY - 300, 440, 320);
    }
  } else if (key === 'biolum_night') {
    ctx.fillStyle = 'rgba(5, 8, 30, 0.52)';
    ctx.fillRect(0, 0, w, h);
    const ag = ctx.createLinearGradient(0, WATER_TOP, w, WATER_TOP + 380);
    ag.addColorStop(0, 'rgba(45, 212, 191, 0.18)');
    ag.addColorStop(0.5, 'rgba(168, 85, 247, 0.22)');
    ag.addColorStop(1, 'rgba(56, 189, 248, 0.16)');
    ctx.fillStyle = ag;
    ctx.fillRect(0, WATER_TOP, w, 420);
    for (const a of eventState.actors) {
      const jg = ctx.createRadialGradient(a.x, a.y, 12, a.x, a.y, 170);
      jg.addColorStop(0, 'rgba(103, 232, 249, 0.45)');
      jg.addColorStop(0.5, 'rgba(168, 85, 247, 0.22)');
      jg.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = jg;
      ctx.beginPath(); ctx.arc(a.x, a.y, 170, 0, Math.PI * 2); ctx.fill();
    }
  } else if (key === 'whirlpool' && eventState.whirlpool) {
    const wp = eventState.whirlpool;
    ctx.save();
    ctx.translate(wp.x, wp.y);
    const rg = ctx.createRadialGradient(0, 0, 12, 0, 0, wp.radius);
    rg.addColorStop(0, 'rgba(2, 12, 28, 0.78)');
    rg.addColorStop(0.45, 'rgba(14, 116, 144, 0.34)');
    rg.addColorStop(1, 'rgba(14, 116, 144, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(0, 0, wp.radius, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(wp.angle);
    for (let arm = 0; arm < 5; arm++) {
      ctx.save();
      ctx.rotate((arm * Math.PI * 2) / 5);
      ctx.strokeStyle = arm % 2 === 0 ? 'rgba(186, 230, 253, 0.42)' : 'rgba(56, 189, 248, 0.28)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let t = 0; t < 1; t += 0.03) {
        const ang = t * Math.PI * 2.4 * wp.dir;
        const rad = 24 + t * (wp.radius * 0.92);
        const sx = Math.cos(ang) * rad, sy = Math.sin(ang) * rad * 0.78;
        if (t === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  } else if (isRaidEvent(key)) {
    ctx.fillStyle = key === 'treasure_mimic' ? 'rgba(28, 20, 6, 0.22)' : 'rgba(22, 6, 18, 0.34)';
    ctx.fillRect(0, 0, w, h);
    const b = eventState.actors[0];
    if (b) {
      const col = key === 'treasure_mimic' ? 'rgba(251, 191, 36, 0.38)' : (key === 'boss_shark' ? 'rgba(56, 189, 248, 0.36)' : 'rgba(244, 63, 94, 0.36)');
      const bgGlow = ctx.createRadialGradient(b.x, b.y, 20, b.x, b.y, 280);
      bgGlow.addColorStop(0, col);
      bgGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bgGlow;
      ctx.beginPath(); ctx.arc(b.x, b.y, 280, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function renderEventsSpine() {
  for (const a of eventState.actors) {
    renderer.drawSkeleton(a.skel, false);
  }
}

function renderEventsFront(ctx) {
  if (!eventState.active && eventState.flashAlpha <= 0 && !eventState.bolts.length && !eventState.beams.length) return;
  const key = eventState.active;

  // 0. Pitch-black Abyssal Darkness with glowing Lantern Spotlight during Boss Anglerfish!
  if (key === 'boss_angler' && eventState.actors[0]) {
    const b = eventState.actors[0];
    const lx = b.x + b.facing * 95, ly = b.y - 55;
    ctx.save();
    const darkG = ctx.createRadialGradient(lx, ly, 150, lx, ly, 620);
    darkG.addColorStop(0, 'rgba(163, 230, 53, 0.14)');
    darkG.addColorStop(0.38, 'rgba(2, 8, 22, 0.56)');
    darkG.addColorStop(1, 'rgba(1, 5, 16, 0.86)');
    ctx.fillStyle = darkG;
    ctx.fillRect(0, 0, world.w, world.h);
    // Glowing bulb core
    const bulb = ctx.createRadialGradient(lx, ly, 4, lx, ly, 72);
    bulb.addColorStop(0, 'rgba(236, 252, 203, 0.92)');
    bulb.addColorStop(0.45, 'rgba(163, 230, 53, 0.45)');
    bulb.addColorStop(1, 'rgba(163, 230, 53, 0)');
    ctx.fillStyle = bulb;
    ctx.beginPath(); ctx.arc(lx, ly, 72, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 1. Ice crust along water surface during Deep Freeze
  if (key === 'deep_freeze') {
    ctx.save();
    const iceG = ctx.createLinearGradient(0, WATER_TOP - 18, 0, WATER_TOP + 54);
    iceG.addColorStop(0, 'rgba(224, 242, 254, 0.92)');
    iceG.addColorStop(0.55, 'rgba(125, 211, 252, 0.72)');
    iceG.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = iceG;
    ctx.beginPath();
    ctx.moveTo(0, WATER_TOP - 16);
    for (let x = 0; x <= world.w; x += 65) {
      const icicle = WATER_TOP + 22 + ((x * 37) % 34);
      ctx.lineTo(x, icicle);
    }
    ctx.lineTo(world.w, WATER_TOP - 16);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 2. Weather & Event particles
  ctx.save();
  for (const pt of eventState.snow) {
    if (pt.kind === 'rain') {
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(pt.x, pt.y); ctx.lineTo(pt.x - 10, pt.y + 36); ctx.stroke();
    } else if (pt.kind === 'ice') {
      ctx.fillStyle = 'rgba(224, 242, 254, 0.82)';
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
    } else if (pt.kind === 'ember') {
      ctx.fillStyle = pt.r > 4.5 ? 'rgba(253, 224, 71, 0.85)' : 'rgba(251, 113, 133, 0.78)';
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
    } else if (pt.kind === 'gold') {
      const tw = 0.55 + 0.45 * Math.sin(eventState.elapsed * 4.5 + pt.p);
      ctx.fillStyle = `rgba(253, 224, 71, ${tw.toFixed(2)})`;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
    } else if (pt.kind === 'blood') {
      ctx.fillStyle = 'rgba(248, 113, 113, 0.62)';
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
    } else if (pt.kind === 'glow') {
      const tw = 0.45 + 0.55 * Math.sin(eventState.elapsed * 3.5 + pt.p);
      ctx.fillStyle = `hsla(${pt.hue}, 95%, 72%, ${tw.toFixed(2)})`;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r * (0.8 + tw * 0.5), 0, Math.PI * 2); ctx.fill();
    } else if (pt.kind === 'vortex' && eventState.whirlpool) {
      const wp = eventState.whirlpool;
      const vx = wp.x + Math.cos(pt.ang) * pt.dist;
      const vy = wp.y + Math.sin(pt.ang) * pt.dist * 0.78;
      ctx.fillStyle = 'rgba(224, 242, 254, 0.65)';
      ctx.beginPath(); ctx.arc(vx, vy, pt.r, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();

  // 3. Lightning bolts (fast multi-stroke glow — ZERO shadowBlur software stalls!)
  for (const b of eventState.bolts) {
    const a = clamp(b.life / b.maxLife, 0, 1);
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    b.pts.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.globalAlpha = a * 0.28; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 22 * a; ctx.stroke();
    ctx.globalAlpha = a * 0.78; ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 9 * a; ctx.stroke();
    ctx.globalAlpha = a;        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.2 * a; ctx.stroke();
    ctx.restore();
  }

  // 3b. Viewer Like / Chat Raid energy beams (fast multi-stroke glow — ZERO shadowBlur!)
  for (const bm of eventState.beams) {
    const a = clamp(bm.life / bm.maxLife, 0, 1);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bm.x0, bm.y0); ctx.lineTo(bm.x1, bm.y1);
    ctx.globalAlpha = a * 0.28; ctx.strokeStyle = bm.color; ctx.lineWidth = 20 * a; ctx.stroke();
    ctx.globalAlpha = a * 0.85; ctx.strokeStyle = bm.color; ctx.lineWidth = 9 * a; ctx.stroke();
    ctx.globalAlpha = a;        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3 * a; ctx.stroke();
    ctx.restore();
  }

  // 4. Unified Raid HP Bar above Kraken / Anglerfish / Tiger Shark / Treasure Chest / Mimic
  if (isRaidEvent(key) && eventState.actors[0]) {
    const b = eventState.actors[0];
    const bw = 250, bh = 16;
    const bx = b.x - bw / 2, by = b.y - (b.kind === 'mimic' ? 130 : 168);
    const ratio = clamp(b.hp / Math.max(1, b.maxHp), 0, 1);
    const icon = key === 'boss_kraken' ? '🐙' : (key === 'boss_angler' ? '🏮' : (key === 'boss_shark' ? '🦈' : (b.chestPhase === 'mimic' ? '😈' : '📦')));
    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 24, 0.88)';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx - 4, by - 26, bw + 8, bh + 32, 10);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${icon} ${b.name.toUpperCase()} · ${Math.ceil(b.hp)}/${b.maxHp}`, b.x, by - 9);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx, by, bw, bh);
    const hpG = ctx.createLinearGradient(bx, by, bx + bw, by);
    hpG.addColorStop(0, key === 'treasure_mimic' ? '#f59e0b' : '#e11d48');
    hpG.addColorStop(1, key === 'treasure_mimic' ? '#fde047' : '#f97316');
    ctx.fillStyle = hpG;
    ctx.fillRect(bx, by, bw * ratio, bh);
    ctx.restore();
  }

  // 5. Screen flash
  if (eventState.flashAlpha > 0.01) {
    ctx.save();
    ctx.fillStyle = `rgba(224, 242, 254, ${eventState.flashAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, world.w, world.h);
    ctx.restore();
  }
}

window.initEventBundle = initEventBundle;
window.updateEvents = updateEvents;
window.renderEventsBack = renderEventsBack;
window.renderEventsSpine = renderEventsSpine;
window.renderEventsFront = renderEventsFront;
window.WORLD_EVENT_DEFS = WORLD_EVENT_DEFS;
window.RAID_BOSS_KEYS = RAID_BOSS_KEYS;
window.DRAMATIC_DISASTER_KEYS = DRAMATIC_DISASTER_KEYS;
window.BLESSING_EVENT_KEYS = BLESSING_EVENT_KEYS;
window.isRaidEvent = isRaidEvent;
window.isMajorDangerEvent = isMajorDangerEvent;
window.isBloodMoonActive = isBloodMoonActive;
window.isSirenPeaceActive = isSirenPeaceActive;
window.getEventExpMultiplier = getEventExpMultiplier;
