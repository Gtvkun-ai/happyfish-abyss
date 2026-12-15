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
    dur: 46,
    accent: '#f43f5e',
    msg: 'Kraken Vực Sâu trỗi dậy! Nó phóng Xúc Tu Trói Bắt siết cá (dồn sát thương hoặc trốn hang để cắt đứt!) và phun Sóng Mực Độc giảm O₂!'
  },
  boss_angler: {
    title: '🏮 BOSS RAID: ĐÈN LỒNG BÓNG ĐÊM',
    short: 'Boss Đèn Lồng',
    kind: 'boss',
    dur: 46,
    accent: '#a3e635',
    msg: 'Quái Ngư Đèn Lồng xuất hiện! Nó hút cá vào hàm và NUỐT CHỬNG cá dưới 30% máu — trốn hang hoặc dồn sát thương!'
  },
  boss_shark: {
    title: '🦈 BOSS RAID: CÁ MẬP HỔ VỰC SÂU',
    short: 'Boss Cá Mập Hổ',
    kind: 'boss',
    dur: 44,
    accent: '#38bdf8',
    msg: 'Cá Mập Hổ khóa mục tiêu và lao xé xác gây chảy máu! Không hạ kịp sẽ tàn sát đàn cá khi rút lui!'
  },
  treasure_mimic: {
    title: '📦 RƯƠNG KHO BÁU HÊN XUI',
    short: 'Rương Kho Báu',
    kind: 'boss',
    dur: 38,
    accent: '#fbbf24',
    msg: 'Rương Kho Báu Hoàng Kim trồi lên! Đập nát trước khi hết giờ — coi chừng Quái Rương Mimic thức tỉnh cắn chết cá!'
  },
  blood_moon: {
    title: '🩸 ĐÊM TRĂNG MÁU (LOẠN CHIẾN HUYẾT NGUYỆT)',
    short: 'Đêm Trăng Máu',
    kind: 'disaster',
    dur: 28,
    accent: '#ef4444',
    msg: 'Huyết Nguyệt làm bể điên loạn! Cá săn mồi & chiến binh hóa cuồng (+40% sát thương, cuồng hóa từng đợt, cắn cả đồng loại, hút 28% máu); Ma Cà Rồng lao săn & rút cạn sinh lực toàn bể — mau núp hang!'
  },
  lightning_storm: {
    title: '⚡ BÃO SÉT LÔI ĐÌNH',
    short: 'Bão Sét',
    kind: 'disaster',
    dur: 24,
    accent: '#facc15',
    msg: 'Rồng Lôi Bão Đêm giáng sét có thể lệch mục tiêu. Né cột sáng, trú hang hoặc xuống sâu; sét trúng vẫn gây tê liệt và giảm O₂!'
  },
  deep_freeze: {
    title: '❄️ KỶ BĂNG HÀ',
    short: 'Kỷ Băng Hà',
    kind: 'disaster',
    dur: 22,
    accent: '#38bdf8',
    msg: 'Rồng Băng hạ nhiệt xuống 10°C làm cá bơi chậm và tê cóng gần mặt băng — cho cá xuống sâu hoặc trú hang!'
  },
  volcano_eruption: {
    title: '🌋 MẠCH NGẦM NÚI LỬA',
    short: 'Núi Lửa Đáy Biển',
    kind: 'disaster',
    dur: 24,
    accent: '#fb923c',
    msg: 'Rồng Lửa phun dung nham 35°C, đốt cháy O₂ và thả mưa bom nham thạch chí mạng!'
  },
  whirlpool: {
    title: '🌀 XOÁY NƯỚC ĐẠI DƯƠNG',
    short: 'Xoáy Nước',
    kind: 'disaster',
    dur: 22,
    accent: '#22d3ee',
    msg: 'Mắt xoáy nghiền nát thể lực và xé máu cá bị cuốn vào tâm! Hãy núp hang đá tránh lực hút!'
  },
  boss_dragon_rider: {
    title: '🔥 BOSS RAID: KỴ SĨ HẮC LONG',
    short: 'Kỵ Sĩ Hắc Long',
    kind: 'boss',
    dur: 46,
    accent: '#fb923c',
    msg: 'Kỵ Sĩ Hắc Long càn quét mặt bể, thả mưa cầu lửa nung sôi nước! Không hạ kịp sẽ thiêu rụi cả bể!'
  },
  boss_judge: {
    title: '⚖️ BOSS RAID: PHÁN QUAN ÂM TI',
    short: 'Phán Quan Âm Ti',
    kind: 'boss',
    dur: 48,
    accent: '#c084fc',
    msg: 'Phán Quan Âm Ti mở Sổ Sinh Tử điểm danh! Cá bị khóa phải trốn hang hoặc dồn 55 sát thương ngắt chiêu trong 4s!'
  },
  boss_naga: {
    title: '🐍 BOSS RAID: THẦN RẮN NAGA',
    short: 'Thần Rắn Naga',
    kind: 'boss',
    dur: 46,
    accent: '#34d399',
    msg: 'Thần Rắn Naga phun sương nọc độc & siết cuộn! Rất cần Cá Bác Sĩ giải độc hoặc dồn sát thương hạ gấp!'
  },
  boss_witch: {
    title: '🧙 BOSS RAID: PHÙ THỦY NGUYỀN RỦA',
    short: 'Phù Thủy Bóng Đêm',
    kind: 'boss',
    dur: 44,
    accent: '#a855f7',
    msg: 'Phù Thủy Bóng Đêm gieo bùa hút máu hồi sinh chính nó! Phải dồn burst nhanh trước khi cả bể kiệt quệ!'
  },
  mushroom_plague: {
    title: '🍄 ĐẠI DỊCH NẤM ĐỘC BÀO TỬ',
    short: 'Nấm Độc Bào Tử',
    kind: 'boss',
    dur: 42,
    accent: '#a3e635',
    msg: '3 cụm Nấm Độc mọc lên từ đáy cát phát tán nấm da & nọc độc! Phá sạch toàn bộ trước khi bùng dịch toàn bể!'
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
  },
  rescue_drifter: {
    title: '🆘 CÁ LẠC BẦY TRÔI DẠT',
    short: 'Cá Lạc Bầy',
    kind: 'blessing',
    dur: 28,
    accent: '#38bdf8',
    msg: 'Một sinh vật kiệt sức vừa trôi dạt vào bể! Hãy rải thức ăn gần nó hoặc bấm Trị Nấm / Cấp cứu để thu nhận vào đàn!'
  },
  submarine_tour: {
    title: '🚢 TÀU NGẦM THÁM HIỂM & DU LỊCH',
    short: 'Tàu Ngầm Du Lịch',
    kind: 'blessing',
    dur: 28,
    accent: '#fbbf24',
    msg: 'Tàu ngầm tham quan vừa lặn xuống bể! Bể càng đa loài, nhiều rạn sống, hang đẹp & nước trong thì khách trả vé tip càng hậu hĩnh và thả kho báu kỷ niệm!'
  }
};

// Qualitative baseline danger for the current event rules, not a casualty forecast.
const DISASTER_THREATS = Object.freeze({
  reef_crab: {level: 3, label: 'Vừa', tip: 'Tìm cua gần đáy, chạm 4 lần để bảo vệ rạn.'},
  deep_freeze: {level: 3, label: 'Vừa', tip: 'Xuống sâu hoặc trú hang, theo dõi nhiệt độ sau bão.'},
  diver_thief: {level: 3, label: 'Vừa', tip: 'Chạm đánh choáng hải cẩu, cứu cá con và nhặt đồ bị lấy.'},
  lightning_storm: {level: 3, label: 'Vừa', tip: 'Né vùng sáng, xuống sâu hoặc trú hang. Có tia sét đánh hụt.'},
  ink_octopus: {level: 3, label: 'Vừa', tip: 'Vuốt sạch mực, đánh đuổi bạch tuộc, giữ O₂.'},
  whirlpool: {level: 4, label: 'Cao', tip: 'Trú hang, tránh tâm xoáy, giữ rạn và O₂.'},
  volcano_eruption: {level: 4, label: 'Cao', tip: 'Tránh mạch nóng đáy bể, theo dõi nhiệt độ và O₂.'},
  blood_moon: {level: 5, label: 'Rất cao', tip: 'Gọi trú hang sớm; cá săn mồi có thể tấn công đồng loại.'}
});
window.DISASTER_THREATS = DISASTER_THREATS;

const RAID_BOSS_KEYS = ['boss_kraken', 'boss_angler', 'boss_shark', 'boss_judge', 'boss_naga', 'boss_witch', 'boss_dragon_rider', 'mushroom_plague'];
const DRAMATIC_DISASTER_KEYS = [
  'boss_kraken', 'boss_angler', 'boss_shark', 'boss_judge', 'boss_naga', 'boss_witch', 'boss_dragon_rider', 'mushroom_plague', 'treasure_mimic',
  'blood_moon', 'lightning_storm', 'deep_freeze', 'volcano_eruption', 'whirlpool'
];
const BLESSING_EVENT_KEYS = ['siren_song', 'golden_rush', 'biolum_night', 'whale_fall', 'submarine_tour'];

const SUB_SPRITES = { hull: null, props: [null, null, null, null], started: false };
function ensureSubSprites() {
  if (SUB_SPRITES.started || typeof Image === 'undefined') return;
  SUB_SPRITES.started = true;
  const loadImg = (src) => {
    const im = new Image();
    im.src = src;
    return im;
  };
  SUB_SPRITES.hull = loadImg('ui/sub/hull.png');
  for (let i = 0; i < 4; i++) SUB_SPRITES.props[i] = loadImg(`ui/sub/prop${i + 1}.png`);
}

function calcAquariumAppeal() {
  const alive = world.fishes.filter(f => !f.isBoss);
  const uniqueSpecies = new Set(alive.map(f => f.id)).size;
  const starFish = alive.filter(f => f.favorite || (f.level || 1) >= 3 || !!f.genes?.colorLabel).length;
  const healthyReefs = (world.kelps || []).filter(k => (k.hp ?? 100) > 40).length;
  const intactTerrain = (world.terrainSites || []).filter(s => (s.hp ?? 1) > 0).length;
  const nh3 = Number(world.nh3) || 0;
  const clarityMul = nh3 < 25 ? 1.35 : (nh3 > 55 ? 0.55 : 1.0);
  const base = uniqueSpecies * 12 + Math.min(8, starFish) * 14 + Math.min(12, healthyReefs) * 10 + Math.min(6, intactTerrain) * 10;
  return Math.max(10, Math.round(base * clarityMul));
}
window.calcAquariumAppeal = calcAquariumAppeal;

function createSubState(floorY) {
  const dir = Math.random() < 0.5 ? 1 : -1;
  const baseY = clamp(WATER_TOP + 210 + Math.random() * 140, WATER_TOP + 150, floorY - 220);
  return {
    x: dir > 0 ? 185 : world.w - 185,
    y: baseY,
    baseY,
    dir,
    speed: 92,
    propT: 0,
    bubbleCd: 0.12,
    scanCd: 2.4,
    flashT: 0,
    scans: 0,
    totalEarned: 0,
    appeal: calcAquariumAppeal(),
    dropped: false,
  };
}

const eventState = {
  active: null,
  timer: 0,
  maxTimer: 1,
  elapsed: 0,
  actors: [],
  bolts: [],
  boltWarnings: [],
  chainArcs: [],
  beams: [],
  flashAlpha: 0,
  snow: [],
  vents: [],
  whirlpool: null,
  sub: null,
  bossDmgByOwner: new Map(),
  lastAttacker: null,
  lastBossIdx: -1,
  casualties: 0,
  shelterOrder: false,
  rescueUid: null,
  rescueSaved: false,
  bundleReady: false,
};
world.eventState = eventState;

function isRaidEvent(key = eventState.active) {
  return key === 'boss_kraken' || key === 'boss_angler' || key === 'boss_shark' || key === 'treasure_mimic'
    || key === 'boss_judge' || key === 'boss_naga' || key === 'boss_witch' || key === 'boss_dragon_rider' || key === 'mushroom_plague';
}
function isMajorDangerEvent(key = eventState.active) {
  return ['boss_kraken', 'boss_angler', 'boss_shark', 'boss_judge', 'boss_naga', 'boss_witch', 'boss_dragon_rider', 'mushroom_plague', 'blood_moon', 'lightning_storm', 'deep_freeze', 'volcano_eruption', 'whirlpool'].includes(key);
}
function isBloodMoonActive() { return eventState.active === 'blood_moon'; }
function isSirenPeaceActive() { return eventState.active === 'siren_song' || !!window.FunEvents?.isPeaceActive?.(); }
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
    img.onerror=()=>{console.warn('[Events] Missing image',entry.id);if(--left===0)eventState.bundleReady=true;};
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
    chargeWindup: 0,
    lockTargetUid: null,
    judgeTargetUid: null,
    judgeTimer: 0,
    judgeDmgTaken: 0,
    attackCd: opts.attackCd ?? 1.6,
    enraged: false,
    chestPhase: opts.chestPhase || '',
    willBeMimic: !!opts.willBeMimic,
    homeX: opts.x ?? world.w * 0.5,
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
  eventState.boltWarnings = [];
  eventState.chainArcs = [];
  eventState.beams = [];
  eventState.snow = [];
  eventState.vents = [];
  eventState.whirlpool = null;
  eventState.sub = null;
  eventState.flashAlpha = 0;
  eventState.bossDmgByOwner.clear();
  eventState.lastAttacker = null;
  eventState.casualties = 0;
  eventState.shelterOrder = false;
  eventState.rescueUid = null;
  eventState.rescueSaved = false;
  window.FunEvents?.onStop?.();
  if (!silent && ended) {
    addLog(`✅ Kết thúc sự kiện <b>${ended.title}</b>.`, 'env');
  }
}
window.stopActiveEvent = stopActiveEvent;

function toggleRaidShelter() {
  if (!eventState.active || (!isRaidEvent() && !isMajorDangerEvent())) return false;
  eventState.shelterOrder = !eventState.shelterOrder;
  if (eventState.shelterOrder) {
    addPopup(world.cam.x || world.w * 0.5, WATER_TOP + 88, '🛡️ LỆNH TRÚ HANG: RÚT LUI!', '#38bdf8');
    addLog('🛡️ <b>Lệnh trú hang bật:</b> Đàn cá ưu tiên rút vào hang & bụi rong tránh đòn.', 'env');
    soundEffect('alert');
  } else {
    addPopup(world.cam.x || world.w * 0.5, WATER_TOP + 88, '⚔️ HỦY TRÚ HANG: TIẾP CHIẾN!', '#fde047');
    addLog('⚔️ <b>Lệnh trú hang tắt:</b> Cá chiến đấu quay lại đội hình Raid.', 'env');
  }
  window.FishEconomy?.refresh?.();
  return eventState.shelterOrder;
}
window.toggleRaidShelter = toggleRaidShelter;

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
    // Do not overwrite the aerator power setting when a jam ends.
    world.disaster.active = null;
    world.disaster.timer = 0;
  }
  world.disaster.cooldown = 115 + Math.random() * 45;

  eventState.active = key;
  eventState.timer = def.dur;
  eventState.maxTimer = def.dur;
  eventState.elapsed = 0;
  eventState.actors = [];
  eventState.bolts = [];
  eventState.boltWarnings = [];
  eventState.chainArcs = [];
  eventState.beams = [];
  eventState.snow = [];
  eventState.vents = [];
  eventState.whirlpool = null;
  eventState.sub = null;
  eventState.flashAlpha = 0;
  eventState.bossDmgByOwner.clear();
  eventState.lastAttacker = null;
  eventState.casualties = 0;
  eventState.shelterOrder = false;
  eventState.rescueUid = null;
  eventState.rescueSaved = false;
  window.FunEvents?.onStop?.();

  const camX = clamp(world.cam.x || world.w * 0.5, 420, world.w - 420);
  const floorY = world.h - SAND_H - 22;
  // Wealth + Tank Power Boss Scaling: rich & stacked tanks face genuinely tougher Raids!
  let bossHpMul = 1, bossDmgMul = 1, threatLabel = '';
  if (window.FishEconomy?.active?.()) {
    const acc = FishEconomy.account?.() || {};
    const cash = Math.max(0, Number(acc.cash) || 0);
    let gemVal = 0;
    for (const [gid, gqty] of Object.entries(acc.treasures || {})) {
      gemVal += Math.max(0, Number(gqty) || 0) * (window.getTreasureDef?.(gid)?.price || 25);
    }
    const wealth = cash + gemVal * 0.85;
    const wealthBonus = Math.min(0.35, Math.sqrt(Math.max(0, wealth - 1500) / 85000));
    const eliteCnt = world.fishes.filter(f => !f.isBoss && ((f.level || 1) >= 3 || f.p.group === 'predator')).length;
    const dayBonus = Math.min(0.14, Math.max(0, (world.dayCount || 1) - 2) * 0.02);
    const powerBonus = Math.min(0.20, eliteCnt * 0.025) + dayBonus;
    bossHpMul = +clamp(1 + wealthBonus + powerBonus, 1, 1.55).toFixed(2);
    bossDmgMul = +clamp(1 + (bossHpMul - 1) * 0.62, 1, 1.35).toFixed(2);
    if (isRaidEvent(key) && bossHpMul > 1.06) threatLabel = ` · ☠️ Đe dọa x${bossHpMul.toFixed(2)}`;
  }
  eventState.bossDmgMul = isRaidEvent(key) ? bossDmgMul : 1;
  const baseRaidHp = window.FishEconomy?.active() ? Math.round(280 + Math.min(36, FishEconomy.load()) * 9.5) : Math.round(330 + Math.min(28, world.fishes.length) * 20);
  const earlyDay = world.dayCount || 1;
  const earlyBossHpMul = window.FishEconomy?.active() ? (earlyDay <= 3 ? 0.80 : (earlyDay === 4 ? 0.90 : 1.0)) : 1.0;
  const raidHp = Math.round(baseRaidHp * bossHpMul * earlyBossHpMul);

  if (key === 'boss_kraken') {
    const a = createEventActor(1014598, {
      kind: 'boss', subKind: 'kraken', name: 'Kraken Ma Cà Rồng',
      bodyLength: 350, x: camX, y: world.h * 0.44, hp: raidHp, skillCd: 3.4,
    });
    if (a) eventState.actors.push(a);
    world.shake = 10; soundEffect('boss');
  } else if (key === 'boss_angler') {
    const a = createEventActor(101184, {
      kind: 'boss', subKind: 'angler', name: 'Cá Đèn Lồng Vực Sâu',
      bodyLength: 360, x: camX, y: world.h * 0.50, hp: Math.round(raidHp * 0.94), skillCd: 3.0,
    });
    if (a) eventState.actors.push(a);
    world.shake = 9; soundEffect('boss');
  } else if (key === 'boss_shark') {
    const a = createEventActor(1013227, {
      kind: 'boss', subKind: 'shark', name: 'Cá Mập Hổ Vực Sâu',
      bodyLength: 360, x: camX, y: world.h * 0.42, hp: Math.round(raidHp * 0.90), skillCd: 2.8,
    });
    if (a) eventState.actors.push(a);
    world.shake = 10; soundEffect('boss');
  } else if (key === 'treasure_mimic') {
    const mimicHp = Math.round(220 + Math.min(24, world.fishes.length) * 11);
    const a = createEventActor(1013757, {
      kind: 'mimic', name: 'Rương Kho Báu Hoàng Kim',
      bodyLength: 230, x: camX, y: floorY - 75, hp: mimicHp,
      chestPhase: 'sealed', willBeMimic: Math.random() < 0.60, skillCd: 2.0, attackCd: 1.4,
    });
    if (a) eventState.actors.push(a);
    for (let i = 0; i < 45; i++) {
      eventState.snow.push({ x: camX + (Math.random() - 0.5) * 420, y: floorY - Math.random() * 240, vx: (Math.random() - 0.5) * 24, vy: -30 - Math.random() * 45, r: 2.2 + Math.random() * 2.8, p: Math.random() * 6.28, kind: 'gold' });
    }
    soundEffect('chest');
  } else if (key === 'boss_judge') {
    const a = createEventActor(1013331, {
      kind: 'boss', subKind: 'judge', name: 'Phán Quan Âm Ti',
      bodyLength: 330, x: camX, y: world.h * 0.43, hp: Math.round(raidHp * 0.94), skillCd: 3.0,
    });
    if (a) eventState.actors.push(a);
    world.shake = 10; soundEffect('boss');
  } else if (key === 'boss_naga') {
    const a = createEventActor(1013720, {
      kind: 'boss', subKind: 'naga', name: 'Thần Rắn Naga',
      bodyLength: 350, x: camX, y: world.h * 0.46, hp: Math.round(raidHp * 0.98), skillCd: 3.1,
    });
    if (a) eventState.actors.push(a);
    for (let i = 0; i < 60; i++) {
      eventState.snow.push({ x: Math.random() * world.w, y: WATER_TOP + Math.random() * (floorY - WATER_TOP), vx: (Math.random() - 0.5) * 24, vy: -18 - Math.random() * 28, r: 2.5 + Math.random() * 3.5, p: Math.random() * 6.28, kind: 'spore', hue: 148 });
    }
    world.shake = 10; soundEffect('boss');
  } else if (key === 'boss_witch') {
    const a = createEventActor(1012972, {
      kind: 'boss', subKind: 'witch', name: 'Phù Thủy Bóng Đêm',
      bodyLength: 325, x: camX, y: world.h * 0.42, hp: Math.round(raidHp * 0.90), skillCd: 3.0,
    });
    if (a) eventState.actors.push(a);
    for (let i = 0; i < 60; i++) {
      eventState.snow.push({ x: Math.random() * world.w, y: WATER_TOP + Math.random() * (floorY - WATER_TOP), vx: (Math.random() - 0.5) * 26, vy: -20 - Math.random() * 28, r: 2.2 + Math.random() * 3.4, p: Math.random() * 6.28, kind: 'spore', hue: 278 });
    }
    world.shake = 9; soundEffect('boss');
  } else if (key === 'boss_dragon_rider') {
    const a = createEventActor(1013638, {
      kind: 'boss', subKind: 'dragon_rider', name: 'Kỵ Sĩ Hắc Long',
      bodyLength: 355, x: camX, y: WATER_TOP + 220, hp: Math.round(raidHp * 0.96), skillCd: 2.8,
    });
    if (a) eventState.actors.push(a);
    world.shake = 11; soundEffect('boss');
  } else if (key === 'mushroom_plague') {
    const mushIds = [
      { id: 1012601, name: 'Nấm Độc Amanita', x: world.w * 0.34, len: 260 },
      { id: 1012602, name: 'Nấm Mào Gà Độc', x: world.w * 0.66, len: 255 },
    ];
    const clusterHp = Math.round(raidHp * 0.55);
    for (let i = 0; i < mushIds.length; i++) {
      const m = mushIds[i];
      const a = createEventActor(m.id, {
        kind: 'mushroom', name: m.name,
        bodyLength: m.len, x: m.x, y: floorY - 65, hp: clusterHp,
        facing: i === 1 ? -1 : 1, skillCd: 2.6 + i * 2.2,
      });
      if (a) eventState.actors.push(a);
    }
    for (let i = 0; i < 36; i++) {
      eventState.snow.push({ x: Math.random() * world.w, y: WATER_TOP + Math.random() * (floorY - WATER_TOP), vx: (Math.random() - 0.5) * 26, vy: -22 - Math.random() * 28, r: 2.6 + Math.random() * 3.4, p: Math.random() * 6.28, kind: 'spore', col: i % 2 === 0 ? '#a3e635' : '#4ade80' });
    }
    world.shake = 9; soundEffect('poison');
  } else if (key === 'blood_moon') {
    const a = createEventActor(1013786, {
      kind: 'vampire', name: 'Huyết Nguyệt Ma Cà Rồng',
      bodyLength: 325, x: camX, y: WATER_TOP + 220, tx: camX + 320, ty: WATER_TOP + 280, skillCd: 2.2, biteCd: 1.0,
    });
    if (a) eventState.actors.push(a);
    for (let i = 0; i < 110; i++) {
      eventState.snow.push({ x: Math.random() * world.w, y: WATER_TOP + Math.random() * (floorY - WATER_TOP), vx: (Math.random() - 0.5) * 42, vy: -32 - Math.random() * 44, r: 2.2 + Math.random() * 4.0, p: Math.random() * 6.28, kind: 'blood' });
    }
    world.shake = 10; eventState.flashAlpha = 0.35; soundEffect('alert');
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
    for (const v of eventState.vents) {
      const va = createEventActor(1013525, {
        kind: 'volcano_vent', name: 'Miệng Núi Lửa',
        bodyLength: 235, x: v.x, y: floorY - 48, skillCd: 2.2 + Math.random() * 1.4,
      });
      if (va) eventState.actors.push(va);
    }
    for (let i = 0; i < 95; i++) {
      const v = eventState.vents[i % eventState.vents.length];
      eventState.snow.push({ x: v.x + (Math.random() - 0.5) * 90, y: floorY - Math.random() * 900, vx: (Math.random() - 0.5) * 35, vy: -140 - Math.random() * 140, r: 2.5 + Math.random() * 4.5, p: Math.random() * 6.28, kind: 'ember' });
    }
    world.shake = 8; soundEffect('volcano');
  } else if (key === 'whirlpool') {
    eventState.whirlpool = {
      x: camX, y: WATER_TOP + (floorY - WATER_TOP) * 0.48, radius: 560, angle: 0, dir: Math.random() < 0.5 ? 1 : -1,
    };
    const wd = createEventActor(1014247, {
      kind: 'whirlpool_dragon', name: 'Rồng Lốc Xoáy',
      bodyLength: 310, x: camX, y: eventState.whirlpool.y - 130, skillCd: 2.4,
    });
    if (wd) eventState.actors.push(wd);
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
  } else if (key === 'rescue_drifter') {
    const allIds = Object.keys(SPECIES).map(Number);
    const canPred = (world.dayCount || 1) >= 2;
    const pool = allIds.filter(id => {
      const g = SPECIES[id]?.profile?.group;
      return canPred || g !== 'predator';
    });
    const lacksDoc = !world.fishes.some(f => hasTrait(f, 'doctorFish'));
    const preferred = lacksDoc ? pool.filter(id => SPECIES[id].profile.traits.includes('doctorFish')) : [];
    const pickPool = preferred.length ? preferred : (pool.length ? pool : allIds);
    const pickId = pickPool[Math.floor(Math.random() * pickPool.length)];
    const canSpawn = (world.fishes.length + world.eggs.length < 95);
    const rx = clamp(camX + (Math.random() < 0.5 ? -380 : 380), 160, world.w - 160);
    const ry = clamp(WATER_TOP + 220 + Math.random() * 240, WATER_TOP + 90, floorY - 120);
    const rf = (canSpawn && pickId && typeof spawnFish === 'function')
      ? spawnFish(pickId, rx, ry, 0.92, false, null, null, false, true)
      : null;
    if (rf) {
      rf.hp = Math.max(8, rf.maxHp * 0.34);
      rf.hunger = 16;
      rf.ichTimer = 18;
      rf.rescueProtectUntil = world.timeSec + 32;
      eventState.rescueUid = rf.uid;
      eventState.rescueSaved = false;
      addPopup(rf.x, rf.y - 36, `🆘 ${rf.p.vi} lạc bầy!`, '#38bdf8');
    }
    soundEffect('splash');
  } else if (key === 'submarine_tour') {
    ensureSubSprites();
    eventState.sub = createSubState(floorY);
    soundEffect('splash');
  } else {
    window.FunEvents?.onTrigger?.(key, camX, floorY);
  }

  eventState.raidInitialMaxHp = eventState.actors.reduce((sum, a) => sum + Math.max(0, a.maxHp || 0), 0);
  const danger = DISASTER_THREATS[key];
  if (danger) threatLabel = ` · ${danger.label} ${danger.level}/5`;
  const callerTag = customCaller ? ` (${customCaller})` : '';
  addLog(`🌟 <b>SỰ KIỆN: ${def.title}${callerTag}${threatLabel}</b> — ${def.msg}`, def.kind === 'blessing' ? 'birth' : 'kill');
  if (isRaidEvent(key) || isMajorDangerEvent(key)) {
    const intactCaves = (world.terrainSites || []).filter(s => s.hp > 0 && (window.LivingTerrain?.defs?.[s.type]?.capacity || 0) > 0).length;
    const healthyReefs = (world.kelps || []).filter(k => (k.hp ?? 0) > 35).length;
    if (intactCaves === 0 || healthyReefs < 2) {
      addLog(`⚠️ <b>Căn cứ quá trống!</b> (Hang còn nguyên: ${intactCaves} · Rạn khỏe: ${healthyReefs}) — cá lộ thiên bị thời tiết & Boss vả nặng thêm tới <b>+60% sát thương</b>!`, 'kill');
    } else if (intactCaves >= 2 && healthyReefs >= 3) {
      addLog(`🛡️ <b>Căn cứ vững chãi!</b> (${intactCaves} hang · ${healthyReefs} rạn khỏe) — cá vào chỗ trú giảm thêm 15% sát thương.`, 'birth');
    }
  }
  addPopup(camX, WATER_TOP + 54, `${def.title}!${threatLabel}`, def.accent);
  const mt = document.getElementById('moreTools');
  if (mt && mt.open) mt.open = false;
  window.onLiveWorldEvent?.(key, def, customCaller);
  return true;
}
window.triggerEvent = triggerEvent;

function damageFishFromEvent(f, rawDmg, opts = {}) {
  if (!f || !world.fishes.includes(f) || f.isBoss || rawDmg <= 0) return 0;
  if (f.onDryRock && !opts.hitsDryRock) return 0;
  if (hasTrait(f, 'cloakDazzle') && !opts.allowWipe && !opts.silentFlash && Math.random() < 0.25) {
    addPopup(f.x, f.y - 22, '✨ Né Chiêu!', '#67e8f9');
    return 0;
  }
  rawDmg=window.LivingWorld?.counter(f,rawDmg,opts)??rawDmg;
  if (isRaidEvent() && (eventState.bossDmgMul || 1) > 1) rawDmg *= eventState.bossDmgMul;
  let mult = 1;
  const caveProtected = !window.LivingTerrain && !!(f.hiddenInCave && !opts.bypassCave && !opts.allowWipe);
  const caveLv = window.FishEconomy?.upgradeLevel?.('cave') || 0;
  if (f.hiddenInCave) {if(window.LivingTerrain){if(!opts.bypassCave)mult*=Math.max(opts.caveMult??0,LivingTerrain.cover(f))*(1-caveLv*.07);}else mult *= (opts.caveMult ?? 0.16) * (isRaidEvent() && !opts.allowWipe ? 0.45 : 1) * (1 - caveLv * 0.12);}
  if (f.intent === 'shell') mult *= 0.32;
  const reefCover = (isRaidEvent() || isMajorDangerEvent()) && !opts.allowWipe && (f.hiddenInKelp || f.hiddenInCave) ? (window.Reef?.shelter?.(f) || 0) : 0;
  if (reefCover > 0) mult *= (1 - reefCover);
  // Base-building justice: well-built tanks (caves + reefs) protect fish; barren/exposed or overcrowded-cover fish get punished from Day 3+!
  if ((isRaidEvent() || isMajorDangerEvent()) && !opts.allowWipe) {
    const dayNow = world.dayCount || 1;
    if (window.FishEconomy?.active?.()) {
      if (dayNow <= 2) mult *= 0.75;
      else if (dayNow === 3) mult *= 0.88;
    }
    const intactCaves = (world.terrainSites || []).filter(s => s.hp > 0 && (window.LivingTerrain?.defs?.[s.type]?.capacity || 0) > 0).length;
    const healthyReefs = (world.kelps || []).filter(k => (k.hp ?? 0) > 35).length;
    const exposed = !f.hiddenInCave && reefCover < 0.05 && f.intent !== 'shell';
    if (exposed && (!window.FishEconomy?.active?.() || dayNow >= 3)) {
      const barrenPenalty = (intactCaves === 0 ? 0.15 : 0) + (healthyReefs < 2 ? 0.10 : 0);
      const latePenalty = f.coverDenied ? 0.20 : 0;
      mult *= (1.35 + barrenPenalty + latePenalty); // +35% to +80% extra damage when exposed or locked out of full cover!
      if (f.coverDenied && !opts.silentFlash && Math.random() < 0.22) {
        addPopup(f.x, f.y - 26, '⚠️ Kín chỗ trốn!', '#fca5a5');
      }
    } else if (!exposed && intactCaves >= 2 && healthyReefs >= 3) {
      mult *= 0.85; // Reward well-built base: extra -15% damage while taking cover!
    }
  }
  if (hasTrait(f, 'armored')) mult *= 0.65;
  if (!hasTrait(f, 'bossTaunt') && world.fishes.some(t => t !== f && hasTrait(t, 'bossTaunt') && Math.hypot(t.x - f.x, t.y - f.y) < 170)) {
    mult *= 0.72;
  }
  if (f.onDryRock && opts.hitsDryRock) mult *= 0.35;
  // Continuous damage is already scaled by dt. A per-tick minimum would
  // multiply damage at high FPS and override mitigation / safe HP floors.
  let dmg = opts.continuous ? rawDmg * mult : Math.max(0.25, rawDmg * mult);
  if (Number.isFinite(opts.hpFloor)) dmg = Math.min(dmg, Math.max(0, f.hp - opts.hpFloor));
  if (dmg <= 0) return 0;
  if (caveProtected) {
    const safeFloor = Math.max(1, f.maxHp * 0.14);
    dmg = f.hp > safeFloor ? Math.min(dmg, f.hp - safeFloor) : 0;
    if (dmg <= 0.01) return 0;
  }
  f.hp -= dmg;
  if (!opts.silentFlash) f.hitFlash = Math.max(f.hitFlash || 0, opts.flash ?? 0.35);
  if (opts.bleed && !f.hiddenInCave && f.intent !== 'shell') {
    f.eventBleed = Math.max(f.eventBleed || 0, opts.bleed);
  }
  if (opts.blind && !f.hiddenInCave && !hasTrait(f, 'clearSight')) {
    f.inkBlind = Math.max(f.inkBlind || 0, opts.blind);
  }
  if (f.hp <= 0) {
    f.hp = 0;
    eventState.casualties = (eventState.casualties || 0) + 1;
    addPopup(f.x, f.y - 26, opts.killPopup || '💀 TỬ NẠN!', '#ef4444');
    killFish(f, opts.cause || 'Thảm họa vực sâu', null);
  }
  // Spiky / Venom / Stinging fish retaliate against close melee/contact Boss hits!
  if (!opts.noReflect && !opts.silentFlash && !opts.allowWipe && !f.hiddenInCave && dmg > 0 && isRaidEvent() && (f.thornBossCd || 0) <= world.timeSec) {
    if (hasTrait(f, 'puffGuard') || hasTrait(f, 'venomThorns') || hasTrait(f, 'stingAura')) {
      const boss = eventState.actors.find(b => b && b.hp > 0 && Math.hypot(b.x - f.x, b.y - f.y) < 175);
      if (boss && (boss.kind === 'boss' || boss.chestPhase === 'mimic')) {
        f.thornBossCd = world.timeSec + 2.4;
        const rDmg = hasTrait(f, 'stingAura') ? 14 : (hasTrait(f, 'venomThorns') ? 13 : 11);
        const tag = hasTrait(f, 'stingAura') ? `🪼 Chích Boss -${rDmg}` : (hasTrait(f, 'venomThorns') ? `☠️ Độc Phản -${rDmg}` : `🐡 Gai Phản -${rDmg}`);
        addPopup(boss.x + (Math.random() - 0.5) * 60, boss.y - 30, tag, '#bef264');
        applyRaidHitToActor(boss, rDmg, f.ownerName || f.p.vi, world.fishes.includes(f) ? f : null, true);
      }
    }
  }
  return dmg;
}

function applyBossEscapeConsequence(key, actor) {
  const name = actor?.name || WORLD_EVENT_DEFS[key]?.short || 'Quái Vật';
  const survival = !!window.FishEconomy?.active();
  const starterRetreat = survival && (world.dayCount || 1) <= 2;
  // Sealed treasure chest wasn't cracked in time -> sinks with half the food!
  if (key === 'treasure_mimic' && actor?.chestPhase === 'sealed') {
    const lostPellets = Math.floor(world.pellets.length * 0.5);
    if (lostPellets > 0) world.pellets.splice(0, lostPellets);
    const beforeO2 = world.o2;
    world.o2 = Math.max(Math.min(beforeO2, 10), beforeO2 - 12);
    world.shake = Math.max(world.shake, 8);
    addPopup(actor.x, actor.y - 60, '💸 RƯƠNG CHÌM MẤT CƠ HỘI!', '#fbbf24');
    addLog(`💸 <b>${name}</b> lặn mất vì không đập vỡ kịp (${lostPellets} thức ăn bị cuốn trôi, O₂ -${Number((beforeO2 - world.o2).toFixed(1))}%).`, 'env');
    soundEffect('splash');
    return;
  }

  const bosses = eventState.actors.filter(a => a.maxHp > 0);
  const totalHp = bosses.reduce((sum, a) => sum + Math.max(0, a.hp), 0);
  const totalMax = Math.max(eventState.raidInitialMaxHp || 0, bosses.reduce((sum, a) => sum + a.maxHp, 0));
  const remainingRatio = clamp(totalMax > 0 ? totalHp / totalMax : actor?.maxHp > 0 ? actor.hp / actor.maxHp : 1, 0, 1);
  const severity = survival ? 0.25 + 0.75 * remainingRatio : 1;
  const retreatRate = 0.08 + 0.72 * remainingRatio;
  const dropO2 = n => { world.o2 = Math.max(Math.min(world.o2, 8), world.o2 - n * severity); };
  const addNh3 = n => { world.nh3 = Math.min(100, world.nh3 + n * severity); };
  // Give new Survival tanks a chance to recover from a failed raid without
  // removing the environmental, structure, or economy consequences.
  const retreatDamage = (f, raw, opts) => damageFishFromEvent(f, raw * severity, {
    ...opts,
    ...(opts.bleed ? { bleed: starterRetreat ? 0 : opts.bleed * severity } : {}),
    ...(opts.blind ? { blind: opts.blind * severity } : {}),
    ...(starterRetreat ? { hpFloor: Math.max(1, f.maxHp * 0.20) } : {}),
  });
  window.FishEconomy?.defeat();
  window.LivingTerrain?.raidDamage(severity);
  // Undefeated Boss or Awakened Mimic exacts a brutal price!
  world.shake = 18;
  eventState.flashAlpha = 0.58;
  soundEffect('death');
  const snapshot = world.fishes.filter(f => !f.isBoss);
  // Prioritize exposed & weak fish (sheltered fish in caves or on dry rock are safer)
  const victims = [...snapshot].sort((a, b) => {
    const covA = (a.hiddenInCave ? 2 : 0) + (a.onDryRock ? 2 : 0) + (a.intent === 'shell' ? 1 : 0);
    const covB = (b.hiddenInCave ? 2 : 0) + (b.onDryRock ? 2 : 0) + (b.intent === 'shell' ? 1 : 0);
    if (covA !== covB) return covA - covB;
    return (a.hp / Math.max(1, a.maxHp)) - (b.hp / Math.max(1, b.maxHp));
  });

  const executedNames = [];
  const exposedVictims = victims.filter(f => !f.hiddenInCave && !f.onDryRock);
  // Execute exposed fish on Boss escape failure; sheltered fish inside caves/dry rock stay safe
  const maxExec = starterRetreat ? 0 : survival ? Math.floor(exposedVictims.length * retreatRate + 1e-9) : exposedVictims.length >= 7 ? (key === 'treasure_mimic' ? 1 : 2) : (exposedVictims.length >= 1 ? 1 : 0);
  const execPool = exposedVictims;
  for (let i = 0; i < Math.min(maxExec, execPool.length); i++) {
    const v = execPool[i];
    if (!world.fishes.includes(v)) continue;
    executedNames.push(v.p.vi);
    damageFishFromEvent(v, Math.max(v.hp + 999, v.maxHp * 100), {
      caveMult: 1,
      hitsDryRock: true,
      noReflect: true, allowWipe: true,
      cause: `Bị ${name} hành quyết khi rút lui`,
      killPopup: `💀 ${name} NUỐT XÁC!`,
    });
  }

  // Parting trauma + ecological catastrophe by Boss type (cave & dry rock shelter fish safely)
  const remain = [...world.fishes];
  const shelteredCount = remain.filter(f => f.hiddenInCave || f.onDryRock).length;
  for (const f of remain) {
    if (f.hiddenInCave || f.onDryRock) continue;
    if(window.FishEconomy?.active()&&!f.hiddenInCave&&!f.onDryRock){const resistance=clamp((f.maxHp||100)/150,.65,1.75);retreatDamage(f,f.maxHp*.33/resistance,{caveMult:.15,noReflect:true,allowWipe:true,cause:'Boss trả thù',killPopup:'💀 BOSS TRẢ THÙ!'});if(!world.fishes.includes(f))continue;}
    if (key === 'boss_shark') {
      retreatDamage(f, f.maxHp * 0.24, { noReflect: true, caveMult: 0.2, bleed: 3.5, cause: `Chảy máu khi ${name} tàn sát`, killPopup: '🦈 RÁCH XÁC!' });
    } else if (key === 'boss_angler') {
      retreatDamage(f, f.maxHp * 0.22, { noReflect: true, caveMult: 0.2, blind: 4.5, cause: `Sốc lạnh & hàm ${name}`, killPopup: '🏮 TẮT THỞ!' });
    } else if (key === 'boss_kraken') {
      retreatDamage(f, f.maxHp * 0.26, { noReflect: true, caveMult: 0.22, blind: 4.0, cause: `Bị ${name} nghiền nát`, killPopup: '🐙 NGHIỀN NÁT!' });
    } else if (key === 'mushroom_plague') {
      if (!starterRetreat) {
        f.ichTimer = Math.max(f.ichTimer || 0, 14 * severity);
        f.venomTimer = Math.max(f.venomTimer || 0, 7.5 * severity);
      }
      retreatDamage(f, f.maxHp * 0.24, { noReflect: true, caveMult: 0.18, cause: 'Bùng dịch bào tử nấm độc', killPopup: '🍄 NHIỄM NẤM CHẾT!' });
    } else if (key === 'boss_naga') {
      if (!starterRetreat) f.venomTimer = Math.max(f.venomTimer || 0, 9.0 * severity);
      retreatDamage(f, f.maxHp * 0.25, { noReflect: true, caveMult: 0.2, cause: `Nọc độc ${name}`, killPopup: '🐍 TRÚNG ĐỘC CHẾT!' });
    } else if (key === 'boss_witch') {
      f.stamina = Math.max(0, (f.stamina ?? 100) - 65 * severity);
      retreatDamage(f, f.maxHp * 0.25, { noReflect: true, caveMult: 0.22, blind: 4.5, cause: `Lời nguyền ${name}`, killPopup: '🧙 NGUYỀN HỒN!' });
    } else if (key === 'boss_judge') {
      retreatDamage(f, f.maxHp * 0.24, { noReflect: true, caveMult: 0.2, cause: `Án trảm ${name}`, killPopup: '⚖️ ÁN TRẢM!' });
    } else if (key === 'boss_dragon_rider') {
      retreatDamage(f, f.maxHp * 0.26, { noReflect: true, caveMult: 0.2, cause: `Thiêu cháy bởi ${name}`, killPopup: '🔥 THIÊU CHẾT!' });
    } else {
      retreatDamage(f, f.maxHp * 0.20, { noReflect: true, caveMult: 0.2, cause: `Lời nguyền ${name}`, killPopup: '😈 NGUYỀN CHẾT!' });
    }
  }

  window.Reef?.raidDamage(key, severity);
  const beforeEco = {nh3: world.nh3, o2: world.o2, temp: world.temp};
  let ecoNote = '';
  if (key === 'boss_kraken') {
    addNh3(24);
    dropO2(22);
    if (!window.Reef && Array.isArray(world.kelps)) {
      let cut = 0;
      for (const k of world.kelps) {
        if (k.growth > 0.25 && cut < 3) { k.growth = Math.max(0.22, k.growth - 0.35 * severity); cut++; }
      }
    }
  } else if (key === 'boss_angler') {
    dropO2(26);
    world.temp = Math.max(10, world.temp - 3.5 * severity);
  } else if (key === 'boss_shark') {
    addNh3(18);
    dropO2(16);
  } else if (key === 'mushroom_plague') {
    addNh3(26);
    dropO2(20);
  } else if (key === 'boss_naga') {
    addNh3(28);
    dropO2(20);
  } else if (key === 'boss_witch') {
    addNh3(22);
    dropO2(16);
  } else if (key === 'boss_judge') {
    world.temp = Math.max(10, world.temp - 4.0 * severity);
    dropO2(20);
  } else if (key === 'boss_dragon_rider') {
    world.temp = Math.min(38, world.temp + 6.5 * severity);
    dropO2(26);
  } else {
    const stolen = Math.ceil(world.pellets.length * 0.6 * severity);
    if (stolen > 0) world.pellets.splice(0, stolen);
    addNh3(20);
    dropO2(15);
    ecoNote = `Cướp ${stolen} thức ăn, môi trường suy yếu`;
  }

  const delta = (n) => `${n >= 0 ? '+' : ''}${Number(n.toFixed(1))}`;
  ecoNote += `${ecoNote ? ' · ' : ''}NH₃ ${delta(world.nh3 - beforeEco.nh3)}, O₂ ${delta(world.o2 - beforeEco.o2)}%, nhiệt độ ${delta(world.temp - beforeEco.temp)}°C`;
  window.LivingWorld?.survived(); // survivors learn even after a failed raid
  const shelterNote = shelteredCount > 0 ? ` (${shelteredCount} cá núp hang an toàn)` : '';
  const deadText = (executedNames.length ? `Nuốt chửng <b>${executedNames.join(', ')}</b>` : (exposedVictims.length ? 'Đánh trọng thương cá lộ thiên' : 'Không hạ kịp Boss')) + shelterNote + (starterRetreat ? ' · Hai ngày đầu: không bị hành quyết khi Boss rút lui' : '');
  addPopup(actor?.x || world.w * 0.5, (actor?.y || world.h * 0.45) - 70, exposedVictims.length ? `💀 THẤT BẠI! ${name.toUpperCase()} TRẢ THÙ!` : `🛡️ ĐÃ THỦ HANG! ${name.toUpperCase()} RÚT LUI`, exposedVictims.length ? '#ef4444' : '#38bdf8');
  addLog(`${exposedVictims.length ? '💀 <b>CÁI GIÁ PHẢI TRẢ!</b>' : '🛡️ <b>THỦ HANG AN TOÀN!</b>'} Không hạ kịp <b>${name}</b> — ${deadText}; ${ecoNote} (mức trả thù ${Math.round(severity * 100)}%)!`, exposedVictims.length ? 'kill' : 'env');
}

// Balance: a warning fixes a location, never follows a fish. Scatter bolts can
// hit bystanders, while atmospheric bolts discharge above water harmlessly.
const LIGHTNING_BALANCE = Object.freeze({ aimed: 0.55, scatter: 0.25, radius: 85,
  warning: 1.35, secondary: 0.28, chainRadius: 125, chainChance: 0.40 });
function queueLightningStrike(tx, targetY, floorY, delay = LIGHTNING_BALANCE.warning, isTargeted = true, atmospheric = false) {
  const x = clamp(tx, 100, world.w - 100);
  const yEnd = atmospheric ? Math.max(1, WATER_TOP - 12) : clamp(targetY, WATER_TOP + 100, floorY - 20);
  eventState.boltWarnings.push({ x, yEnd, timer: delay, maxTimer: delay, isTargeted, atmospheric });
}

function pickLightningTargets(actor, floorY) {
  const exposed = world.fishes.filter(f => !f.isBoss && !f.hiddenInCave && f.hp > 0);
  function strike() {
    const roll = Math.random();
    if (roll < LIGHTNING_BALANCE.aimed && exposed.length) {
      // Weighted random: surface swimmers are vulnerable but the densest school
      // is no longer selected every time. Recently stunned fish are less likely.
      const weights = exposed.map(f => (f.onDryRock || f.y < WATER_TOP + 240 ? 2.2 : 1) * (f.shockStun > 0 ? 0.35 : 1));
      let r = Math.random() * weights.reduce((a,b) => a+b, 0), index = 0;
      while (index < weights.length - 1 && (r -= weights[index]) >= 0) index++;
      const f = exposed[index];
      queueLightningStrike(f.x + (Math.random() - 0.5) * 150, Math.min(floorY - 20, f.y + 45), floorY);
    } else if (roll >= LIGHTNING_BALANCE.aimed + LIGHTNING_BALANCE.scatter) {
      queueLightningStrike(100 + Math.random() * (world.w - 200), WATER_TOP - 12, floorY, 1.05, false, true);
    } else {
      queueLightningStrike(100 + Math.random() * (world.w - 200), WATER_TOP + 100 + Math.random() * Math.max(0, floorY - WATER_TOP - 120), floorY, 1.35, false);
    }
  }
  strike();
  if (Math.random() < LIGHTNING_BALANCE.secondary) strike();
}

function spawnChainArc(x0, y0, x1, y1) {
  const pts = [{ x: x0, y: y0 }];
  const segs = 6;
  const dx = x1 - x0, dy = y1 - y0;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist, ny = dx / dist;
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const jitter = (Math.random() - 0.5) * 28;
    pts.push({ x: x0 + dx * t + nx * jitter, y: y0 + dy * t + ny * jitter });
  }
  pts.push({ x: x1, y: y1 });
  eventState.chainArcs.push({ pts, life: 0.38, maxLife: 0.38 });
}

function spawnLightningBolt(tx, floorY, customYEnd = null, atmospheric = false) {
  const pts = [{ x: tx, y: 0 }];
  let x = tx, y = 0;
  const yEnd = atmospheric ? Math.max(1, WATER_TOP - 12) : clamp(customYEnd ?? (WATER_TOP + 480 + Math.random() * 520), WATER_TOP + 100, floorY - 20);
  const segs = 12;
  for (let i = 1; i <= segs; i++) {
    y = (yEnd * i) / segs;
    x = tx + (Math.random() - 0.5) * 52;
    pts.push({ x, y });
  }
  eventState.bolts.push({ x: tx, yEnd, pts, life: 0.48, maxLife: 0.48 });
  eventState.flashAlpha = Math.max(eventState.flashAlpha, 0.56);
  world.shake = Math.max(world.shake, 11);
  soundEffect('thunder', tx, yEnd);
  if (atmospheric) return 0;
  world.shockwaves.push({ x: tx, y: yEnd, r: 14, maxR: 100, life: 0.58, maxLife: 0.58, color: '#fef08a' });
  world.o2 = Math.max(Math.min(world.o2, 10), world.o2 - 0.8);

  const hitSet = new Set();
  const directHits = [];
  for (const f of [...world.fishes]) {
    if (!world.fishes.includes(f) || f.hiddenInCave || f.isBoss) continue;
    const dCol = Math.hypot(f.x - tx, Math.max(0, f.y - yEnd));
    if (dCol < LIGHTNING_BALANCE.radius) {
      const surfaceMult = f.y < WATER_TOP + 210 ? 1.18 : 1.0;
      const dmg = f.maxHp * (0.065 + 0.085 * (1 - dCol / LIGHTNING_BALANCE.radius)) * surfaceMult;
      const dealt = damageFishFromEvent(f, dmg, {
        hitsDryRock: true,
        flash: 0.45,
        cause: 'Bị sét lôi đình đánh chết',
        killPopup: '⚡ SÉT ĐÁNH CHẾT!',
      });
      if (dealt <= 0) continue;
      hitSet.add(f);
      directHits.push({ fish: f, x: f.x, y: f.y, dmg: dealt });
      if (world.fishes.includes(f)) {
        f.vx += (f.x >= tx ? 1 : -1) * 155;
        f.vy += 110;
        f.shockStun = Math.max(f.shockStun || 0, 0.45);
        f.stamina = Math.max(0, (f.stamina ?? 100) - 9);
        addPopup(f.x, f.y - 24, '⚡ Tê Liệt!', '#fde047');
      }
    }
  }

  // Chain Lightning: at most one nearby exposed fish, with a chance to arc
  let chainBudget = Math.random() < LIGHTNING_BALANCE.chainChance ? 1 : 0;
  for (const src of directHits.slice(0, 2)) {
    if (chainBudget <= 0) break;
    let curX = src.x, curY = src.y;
    for (let hop = 0; hop < 1 && chainBudget > 0; hop++) {
      let best = null, bestD = LIGHTNING_BALANCE.chainRadius;
      for (const cand of world.fishes) {
        if (hitSet.has(cand) || cand.hiddenInCave || cand.isBoss) continue;
        const d = Math.hypot(cand.x - curX, cand.y - curY);
        if (d < bestD) { bestD = d; best = cand; }
      }
      if (!best) break;
      chainBudget--;
      spawnChainArc(curX, curY, best.x, best.y);
      const chainDmg = best.maxHp * 0.045;
      const dealt = damageFishFromEvent(best, chainDmg, {
        hitsDryRock: true,
        flash: 0.36,
        cause: 'Bị điện lan dưới nước giật chết',
        killPopup: '⚡ ĐIỆN LAN GIẬT CHẾT!',
      });
      if (dealt <= 0) continue;
      hitSet.add(best);
      if (world.fishes.includes(best)) {
        best.shockStun = Math.max(best.shockStun || 0, 0.25);
        best.stamina = Math.max(0, (best.stamina ?? 100) - 5);
        best.vx += (best.x >= curX ? 1 : -1) * 120;
        addPopup(best.x, best.y - 22, '⚡ Lan Điện!', '#38bdf8');
      }
    }
  }
  return hitSet.size;
}

function handleBossVictory(boss, isTreasureJackpot = false) {
  window.LivingWorld?.survived();
  window.FishEconomy?.victory(boss,isTreasureJackpot);
  if (boss?.subKind === 'judge') window.FishEconomy?.grantSoulPearl?.(1);
  const bx = boss.x, by = boss.y;
  const bossTitle = boss.name || 'Boss Vực Sâu';
  // Boss-Parent Offspring Drop: defeating Kraken drops Baby Blue Vampire Squid (1014599);
  // defeating Shark or Angler drops Baby Deep Sea Blue Thorn Whale (1013246)!
  const bossChildMap = {
    kraken: { id: 1014599, tag: '🩸 Huyết Thống Kraken', label: 'Mực Ma Cà Rồng Lam' },
    shark:  { id: 1013246, tag: '🌊 Huyết Thống Vực Sâu', label: 'Cá Voi Gai Xanh Vực Sâu' },
    angler: { id: 1013246, tag: '🌊 Huyết Thống Vực Sâu', label: 'Cá Voi Gai Xanh Vực Sâu' },
  };
  const childDrop = boss?.subKind ? bossChildMap[boss.subKind] : null;
  if (childDrop && SPECIES[childDrop.id] && Math.random() < 0.60) {
    const canFit = !window.FishEconomy?.active?.() || FishEconomy.canAdd(childDrop.id);
    if (canFit) {
      const baby = spawnFish(childDrop.id, clamp(bx, 120, world.w - 120), clamp(by, WATER_TOP + 80, world.h - SAND_H - 80), 0.72, false, null, null, true);
      if (baby) {
        baby.genes.sizeGene = Math.max(baby.genes.sizeGene || 1, 1.15);
        baby.genes.courageGene = Math.max(baby.genes.courageGene || 0.5, 0.78);
        baby.genes.mutations = [...new Set([...(baby.genes.mutations || []), childDrop.tag])];
        window.dexEncounter?.(baby);
        addPopup(bx, by - 64, `🥚 THU PHỤC CON BOSS: ${childDrop.label}!`, '#c084fc');
        addLog(`🥚 <b>CHIẾN LỢI PHẨM HUYẾT THỐNG BOSS!</b> Hạ gục <b>${boss.name}</b> rơi ra cá con <b>${childDrop.label}</b> (${childDrop.tag}) gia nhập bể!`, 'birth');
      }
    } else if (window.FishEconomy?.active?.()) {
      FishEconomy.addTreasure?.('chest', 1);
      FishEconomy.credit?.(180, `Bù Rương con Boss ${childDrop.label}`);
      addLog(`📦 <b>Bể đã đầy sức chứa!</b> Phần thưởng cá con <b>${childDrop.label}</b> được quy đổi thành <b>1 Rương Kho Báu + 180 xu</b>!`, 'birth');
    }
  }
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
    f.stamina = 100;
    f.exhausted = false;
    f.eventBleed = 0;
    f.inkBlind = 0;
    f.ichTimer = 0;
    f.venomTimer = 0;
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
  const lossNote = eventState.casualties > 0 ? ` (${eventState.casualties} cá đã hy sinh)` : '';
  const banner = isTreasureJackpot ? `💎 KHO BÁU THẬT! MVP: ${mvpName}` : `🏆 HẠ ${bossTitle}! MVP: ${mvpName}`;
  addPopup(bx, by - 46, banner, '#fde047');
  addLog(`🏆 <b>${isTreasureJackpot ? 'MỞ TRÚNG KHO BÁU HOÀNG KIM' : 'ĐÃ HẠ GỤC ' + bossTitle.toUpperCase()}!</b> MVP: <b>${mvpName}</b> (${Math.round(bestDmg)} sát thương)${lossNote}. Toàn bể hồi 100% HP + Mưa Thịt!`, 'birth');
  window.onLiveBossVictory?.(mvpName, Math.round(bestDmg), isTreasureJackpot ? 'Kho Báu Hoàng Kim' : bossTitle);
  stopActiveEvent(true);
}

function applyRaidHitToActor(a, dmg, credit, attackerFish = null, isReflect = false) {
  dmg=window.LivingWorld?.attack(a,dmg,attackerFish)??dmg;
  if (window.Civilization?.activePerk?.()?.kind === 'raidAtk') dmg *= 1.18;
  a.hp = Math.max(0, a.hp - dmg);
  a.hitFlash = 0.22;
  if (attackerFish) eventState.lastAttacker = attackerFish;
  eventState.bossDmgByOwner.set(credit, (eventState.bossDmgByOwner.get(credit) || 0) + dmg);

  // Phán Quan Âm Ti: taking 55 active attack/beam damage while judging interrupts the Death Sentence!
  if (!isReflect && a.kind === 'boss' && a.subKind === 'judge' && a.judgeTargetUid) {
    a.judgeDmgTaken = (a.judgeDmgTaken || 0) + dmg;
    if (a.judgeDmgTaken >= 55) {
      a.judgeTargetUid = null;
      a.judgeTimer = 0;
      a.judgeDmgTaken = 0;
      addPopup(a.x, a.y - 88, '💥 NGẮT CHIÊU SỔ SINH TỬ!', '#fde047');
      world.shockwaves.push({ x: a.x, y: a.y, r: 16, maxR: 200, life: 0.5, maxLife: 0.5, color: '#fde047' });
    }
  }

  // Kraken Vực Sâu: dealing 48 active damage snaps its constricting tentacles free!
  if (!isReflect && a.kind === 'boss' && a.subKind === 'kraken' && Array.isArray(a.grabTargetUids) && a.grabTargetUids.length) {
    a.grabDmgTaken = (a.grabDmgTaken || 0) + dmg;
    if (a.grabDmgTaken >= 48) {
      a.grabTargetUids = [];
      a.grabTimer = 0;
      a.grabDmgTaken = 0;
      a.skillCd = Math.max(a.skillCd || 0, 2.2);
      addPopup(a.x, a.y - 88, '💥 CẮT ĐỨT XÚC TU GIẢI CỨU!', '#6ee7b7');
      world.shockwaves.push({ x: a.x, y: a.y, r: 16, maxR: 220, life: 0.5, maxLife: 0.5, color: '#6ee7b7' });
    }
  }

  // Enrage Boss / Awakened Mimic below 45% HP!
  if ((a.kind === 'boss' || a.chestPhase === 'mimic') && !a.enraged && a.hp > 0 && a.hp <= a.maxHp * 0.45) {
    a.enraged = true;
    a.skillCd = Math.min(a.skillCd, 1.0);
    world.shake = Math.max(world.shake, 11);
    world.shockwaves.push({ x: a.x, y: a.y, r: 20, maxR: 290, life: 0.7, maxLife: 0.7, color: '#ef4444' });
    addPopup(a.x, a.y - 102, '💢 BOSS CUỒNG NỘ (+35% SÁT THƯƠNG)!', '#ef4444');
    addLog(`💢 <b>${a.name}</b> hóa <b>CUỒNG NỘ</b> dưới 45% máu — tốc độ & đòn đánh tăng vọt!`, 'kill');
    soundEffect('boss', a.x, a.y);
  }

  // Treasure Chest 50% HP reveal: Real Jackpot vs Mimic Monster!
  if (a.kind === 'mimic' && a.chestPhase === 'sealed' && a.hp <= a.maxHp * 0.50) {
    if (!a.willBeMimic) {
      handleBossVictory(a, true);
      return true;
    } else {
      a.chestPhase = 'mimic';
      a.name = 'Quái Rương Mimic';
      a.attackCd = 0.8;
      playActorAnim(a, a.sp.hasExt ? 'ext' : 'eat', false);
      world.shake = Math.max(world.shake, 12);
      world.shockwaves.push({ x: a.x, y: a.y, r: 20, maxR: 260, life: 0.7, maxLife: 0.7, color: '#f43f5e' });
      addPopup(a.x, a.y - 80, '😈 QUÁI RƯƠNG MIMIC THỨC TỈNH!', '#f43f5e');
      addLog('😈 <b>Rương Kho Báu là QUÁI MIMIC!</b> Nó lao vào săn & cắn chết cá — mau kết liễu trước khi hết giờ!', 'kill');
      soundEffect('alert');
    }
  }

  // Hits on an awakened Mimic still pop out occasional loot scraps!
  if (a.kind === 'mimic' && a.chestPhase === 'mimic' && Math.random() < 0.42) {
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
    // Multi-cluster Mushroom Plague: clearing one cluster leaves others until all are destroyed!
    if (a.kind === 'mushroom') {
      const idx = eventState.actors.indexOf(a);
      const survivors = eventState.actors.filter(o => o !== a && o.hp > 0);
      if (survivors.length > 0) {
        if (idx >= 0) eventState.actors.splice(idx, 1);
        world.shake = Math.max(world.shake, 9);
        world.shockwaves.push({ x: a.x, y: a.y, r: 16, maxR: 220, life: 0.6, maxLife: 0.6, color: '#a3e635' });
        addPopup(a.x, a.y - 75, `🍄 DIỆT CỤM ${a.name.toUpperCase()}! Còn ${survivors.length}`, '#bef264');
        soundEffect('heal', a.x, a.y);
        for (let k = 0; k < 5; k++) {
          world.pellets.push({ x: clamp(a.x + (Math.random() - 0.5) * 140, 40, world.w - 40), y: clamp(a.y - 20, WATER_TOP + 20, world.h - SAND_H - 25), vy: 12 + Math.random() * 16, type: k < 2 ? 'meat' : 'pellet', onFloor: false, age: 0 });
        }
        return true;
      }
    }
    handleBossVictory(a, false);
    return true;
  }
  return false;
}

function fireViewerBossAttack(owner, power = 12, kind = 'like') {
  if (!isRaidEvent()) return false;
  const boss = eventState.actors.find(o => o && o.hp > 0);
  if (!boss) return false;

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

  if (kind === 'eco_support') {
    let healed = 0;
    for (const f of world.fishes) {
      if (f.isBoss || f.onDryRock) continue;
      if (f.hp < f.maxHp || f.eventBleed > 0 || f.inkBlind > 0) {
        f.hp = Math.min(f.maxHp, f.hp + Math.max(8, f.maxHp * 0.14));
        f.eventBleed = 0;
        f.inkBlind *= 0.4;
        healed++;
      }
    }
    if (healed > 0) addPopup(boss.x, boss.y + 42, `💚 Hồi +14% HP (${healed} cá)`, '#6ee7b7');
  }

  applyRaidHitToActor(boss, dmg, credit, ownFish || null);
  return true;
}
window.fireViewerBossAttack = fireViewerBossAttack;

function triggerSirenMassBreeding() {
  if (typeof layEgg !== 'function' || (!window.FishEconomy?.active()&&world.fishes.length + world.eggs.length >= 62)) return;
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
  for (let i = eventState.chainArcs.length - 1; i >= 0; i--) {
    eventState.chainArcs[i].life -= dt;
    if (eventState.chainArcs[i].life <= 0) eventState.chainArcs.splice(i, 1);
  }
  for (let i = eventState.beams.length - 1; i >= 0; i--) {
    eventState.beams[i].life -= dt;
    if (eventState.beams[i].life <= 0) eventState.beams.splice(i, 1);
  }
  // Tick lingering event debuffs (Shark bleeding + Kraken ink blindness)
  for (const f of [...world.fishes]) {
    if (!world.fishes.includes(f)) continue;
    if (f.eventBleed > 0) {
      const bleedRemaining = f.eventBleed;
      f.eventBleed = Math.max(0, f.eventBleed - dt);
      if (Math.random() < 0.16) {
        world.particles.push({ x: f.x + (Math.random() - 0.5) * 16, y: f.y + (Math.random() - 0.5) * 12, vx: (Math.random() - 0.5) * 24, vy: 18 + Math.random() * 22, r: 2.8, kind: 'blood', life: 0.45 });
      }
      damageFishFromEvent(f, f.maxHp * 0.028 * Math.min(dt, bleedRemaining), { continuous: true,
        caveMult: 0.35,
        silentFlash: true,
        cause: 'Mất máu do vết cắn Boss',
        killPopup: '🩸 MẤT MÁU CHẾT!',
      });
      if (!world.fishes.includes(f)) continue;
    }
    if (f.inkBlind > 0) {
      f.inkBlind = Math.max(0, f.inkBlind - dt);
      const damp = Math.max(0.45, 1 - 1.45 * dt);
      f.vx *= damp;
      f.vy *= damp;
    }
    if (f.shockStun > 0) {
      f.shockStun = Math.max(0, f.shockStun - dt);
      const damp = Math.max(0.18, 1 - 4.8 * dt);
      f.vx *= damp;
      f.vy *= damp;
      f.x += (Math.random() - 0.5) * 3.2;
      f.y += (Math.random() - 0.5) * 2.4;
    }
  }
  if (!eventState.active) return;

  const key = eventState.active;
  const floorY = world.h - SAND_H - 22;
  eventState.elapsed += dt;
  eventState.timer -= dt;
  window.LivingWorld?.raidTick();

  // Environmental impacts per event (genuinely lethal outside shelters, counterable with Burst Sprint & Caves)
  if (key === 'lightning_storm') {
    const healthyReefs = (world.kelps || []).filter(k => (k.hp ?? 0) > 35).length;
    // Electrical interference shorts out aerators -> steady O2 drain (mitigated by >=3 healthy reefs)
    const o2Drain = healthyReefs >= 3 ? 0.35 : 0.65;
    world.o2 = Math.max(Math.min(world.o2, 12), world.o2 - o2Drain * dt);
    // Surface static shock: exposed fish near the surface lose stamina & take mild chip shock damage
    for (const f of [...world.fishes]) {
      if (!world.fishes.includes(f) || f.hiddenInCave || f.isBoss) continue;
      if (f.y < WATER_TOP + 185 || f.onDryRock) {
        f.stamina = Math.max(0, (f.stamina ?? 100) - 5 * dt);
        damageFishFromEvent(f, Math.max(0.35, f.maxHp * 0.005) * dt, { continuous: true,
          hitsDryRock: true,
          caveMult: 0.15,
          silentFlash: true,
          cause: 'Bị tĩnh điện mặt nước giật',
          killPopup: '⚡ TĨNH ĐIỆN GIẬT CHẾT!',
        });
      }
    }
    // Tick telegraphed lightning warnings -> strike exact locked column
    for (let i = eventState.boltWarnings.length - 1; i >= 0; i--) {
      const w = eventState.boltWarnings[i];
      w.timer -= dt;
      if (w.timer <= 0) {
        eventState.boltWarnings.splice(i, 1);
        spawnLightningBolt(w.x, floorY, w.yEnd, w.atmospheric === true);
      }
    }
  } else if (key === 'deep_freeze') {
    world.temp = Math.max(10, world.temp - 4.5 * dt);
    for (const f of [...world.fishes]) {
      if (!world.fishes.includes(f) || hasTrait(f, 'coldLover')) continue;
      if (!(f.burstTimer > 0 && f.stamina > 8)) {
        f.vx *= Math.max(0.78, 1 - 0.35 * dt);
        f.vy *= Math.max(0.78, 1 - 0.35 * dt);
      }
      if (!f.hiddenInCave && !f.onDryRock) {
        f.stamina = Math.max(0, (f.stamina ?? 100) - (f.y < WATER_TOP + 200 ? 5 : 2) * dt);
        const chillFloor = f.maxHp * 0.24;
        if (f.y < WATER_TOP + 200) {
          f.vy += 36 * dt;
          if (f.hp > chillFloor) {
            const raw = Math.min(f.hp - chillFloor, Math.max(0.8, f.maxHp * 0.020) * dt);
            if (raw > 0) damageFishFromEvent(f, raw, { continuous: true, hpFloor: chillFloor, caveMult: 0.15, flash: 0.12, cause: 'Cóng lạnh gần mặt băng' });
          }
        } else if (world.temp < 14 && f.hp > f.maxHp * 0.32) {
          const raw = Math.min(f.hp - f.maxHp * 0.32, Math.max(0.25, f.maxHp * 0.0065) * dt);
          if (raw > 0) damageFishFromEvent(f, raw, { continuous: true, hpFloor: f.maxHp * 0.32, caveMult: 0.15, silentFlash: true, cause: 'Tê cóng Kỷ Băng Hà' });
        }
      }
    }
  } else if (key === 'volcano_eruption') {
    world.temp = Math.min(35, world.temp + 5.0 * dt);
    const ventDrain = (world.kelps || []).filter(k => (k.hp ?? 0) > 35).length >= 3 ? 0.75 : 1.05;
    world.o2 = Math.max(Math.min(world.o2, 12), world.o2 - ventDrain * dt);
    world.nh3 = Math.min(100, world.nh3 + 0.5 * dt);
    for (const v of eventState.vents) {
      for (const f of [...world.fishes]) {
        if (!world.fishes.includes(f)) continue;
        const dx = Math.abs(f.x - v.x);
        if (dx < 105 && f.y > WATER_TOP + 100) {
          const strength = (1 - dx / 105);
          f.vy -= 210 * strength * dt;
          f.vx += (f.x >= v.x ? 1 : -1) * 115 * strength * dt;
          if (f.y > floorY - 430) {
            damageFishFromEvent(f, Math.max(3.0, f.maxHp * 0.05) * strength * dt, { continuous: true,
              caveMult: 0.15,
              flash: 0.18,
              cause: 'Bị mạch núi lửa thiêu chín',
              killPopup: '🌋 BỊ THIÊU CHÍN!',
            });
          }
        }
      }
    }
  } else if (key === 'whirlpool' && eventState.whirlpool) {
    const wp = eventState.whirlpool;
    wp.angle += wp.dir * dt * 3.1;
    wp.x = clamp(wp.x + Math.sin(eventState.elapsed * 0.45) * 48 * dt, 480, world.w - 480);
    world.o2 = Math.max(Math.min(world.o2, 10), world.o2 - 2.1 * dt);
    world.nh3 = Math.min(100, world.nh3 + 0.16 * dt);
    for (const f of [...world.fishes]) {
      if (!world.fishes.includes(f) || f.hiddenInCave || f.onDryRock) continue;
      const anchor = 1 - Math.max(window.Reef?.anchorAt?.(f.x, f.y) || 0, window.LivingTerrain?.windbreakAt?.(f.x, f.y) || 0);
      const dx = wp.x - f.x, dy = wp.y - f.y;
      const d = Math.hypot(dx, dy);
      if (d < wp.radius && d > 16) {
        const factor = Math.pow(1 - d / wp.radius, 1.10);
        const resist = clamp(fishSize(f) / 145, 0.32, 1.0);
        const curShield = hasTrait(f, 'currentShield') || world.fishes.some(b => b !== f && hasTrait(b, 'currentShield') && Math.hypot(b.x - f.x, b.y - f.y) < 150) ? 0.45 : 1.0;
        const pull = (1 - resist * 0.44) * factor * curShield * anchor;
        const nx = dx / d, ny = dy / d;
        const tx = -ny * wp.dir, ty = nx * wp.dir;
        f.vx += (nx * 235 + tx * 365) * pull * dt;
        f.vy += (ny * 175 + ty * 265) * pull * dt;
      }
      if (d < 148) {
        const coreStrength = 1 - d / 148;
        f.stamina = Math.max(0, (f.stamina ?? 100) - 34 * coreStrength * anchor * dt);
        damageFishFromEvent(f, Math.max(4.2, f.maxHp * 0.10) * coreStrength * (0.55 + 0.45 * anchor) * dt, { continuous: true,
          caveMult: 0.2,
          flash: 0.16,
          cause: 'Bị mắt xoáy nước nghiền nát',
          killPopup: '🌀 XOÁY NGHIỀN NÁT!',
        });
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
  } else if (key === 'rescue_drifter' && !eventState.rescueSaved) {
    const rf = world.fishes.find(f => f.uid === eventState.rescueUid);
    if (!rf) {
      addLog('💔 Sinh vật lạc bầy không qua khỏi giữa đại dương.', 'env');
      stopActiveEvent(true);
      return;
    }
    rf.rescueProtectUntil = world.timeSec + 2;
    if (rf.hunger >= 44 || (rf.hp >= rf.maxHp * 0.62 && rf.ichTimer <= 0)) {
      eventState.rescueSaved = true;
      rf.ichTimer = 0;
      rf.hp = Math.max(rf.hp, rf.maxHp * 0.80);
      rf.hunger = Math.max(rf.hunger, 65);
      rf.rescueProtectUntil = 0;
      if (window.FishEconomy?.active()) FishEconomy.credit(100, 'Cứu cá lạc bầy');
      addPopup(rf.x, rf.y - 38, `🤝 CỨU THÀNH CÔNG: ${rf.p.vi}!`, '#6ee7b7');
      addLog(`🤝 <b>Cứu hộ thành công!</b> <b>${rf.p.vi}</b> đã hồi sức và chính thức nhập đàn (+100 xu)!`, 'birth');
      soundEffect('birth', rf.x, rf.y);
      stopActiveEvent(true);
      return;
    }
  } else if (key === 'submarine_tour') {
    if (!eventState.sub) eventState.sub = createSubState(floorY);
    const sub = eventState.sub;
    ensureSubSprites();
    sub.x += sub.dir * sub.speed * dt;
    if (sub.x > world.w - 180) { sub.x = world.w - 180; sub.dir = -1; }
    else if (sub.x < 180) { sub.x = 180; sub.dir = 1; }
    sub.y = clamp(sub.baseY + Math.sin(eventState.elapsed * 1.45) * 34, WATER_TOP + 120, floorY - 170);
    sub.propT += dt * 16;
    if (sub.flashT > 0) sub.flashT = Math.max(0, sub.flashT - dt);
    sub.bubbleCd -= dt;
    if (sub.bubbleCd <= 0) {
      sub.bubbleCd = 0.14 + Math.random() * 0.10;
      if (Array.isArray(world.bubbles) && world.bubbles.length < 180) {
        world.bubbles.push({
          x: sub.x - sub.dir * 88 + (Math.random() - 0.5) * 14,
          y: sub.y + 12 + (Math.random() - 0.5) * 14,
          r: 2.2 + Math.random() * 3.8,
          vy: -38 - Math.random() * 28,
          wobble: Math.random() * 6.28,
        });
      }
    }
    sub.scanCd -= dt;
    if (sub.scanCd <= 0) {
      sub.scanCd = 4.6;
      sub.appeal = calcAquariumAppeal();
      const tip = clamp(Math.round(14 + sub.appeal * 0.22), 15, 95);
      sub.scans += 1;
      sub.totalEarned += tip;
      sub.flashT = 0.45;
      if (window.FishEconomy?.active?.()) FishEconomy.credit(tip, 'Vé & tip Tàu Ngầm Du Lịch');
      const nh3 = Number(world.nh3) || 0;
      const msg = nh3 > 55
        ? `📸 Nước hơi đục... +${tip} xu`
        : sub.appeal >= 120
          ? `📸 Bể đẳng cấp! +${tip} xu`
          : sub.appeal >= 70
            ? `📸 Đàn cá & rạn quá đẹp! +${tip} xu`
            : `📸 Khách tham quan +${tip} xu`;
      addPopup(sub.x, sub.y - 68, msg, '#fde047');
      if (typeof addShockwave === 'function') addShockwave(sub.x + sub.dir * 45, sub.y + 24, '#fef08a', 110);
      soundEffect('coin', sub.x, sub.y);
      for (const f of world.fishes) {
        if (!f.isBoss && Math.hypot(f.x - sub.x, f.y - sub.y) < 320) {
          f.stamina = Math.min(100, (f.stamina || 60) + 12);
        }
      }
    }
    if (eventState.timer <= 1.2 && !sub.dropped) {
      sub.dropped = true;
      sub.appeal = calcAquariumAppeal();
      const sampleFish = world.fishes.find(f => !f.isBoss);
      const dropId = sub.appeal >= 80 ? 'chest' : (window.pickFishTreasure?.(sampleFish) || 'shell');
      window.spawnTreasureDrop?.(sub.x, sub.y + 54, dropId, 'Tàu Ngầm');
      if (sub.appeal >= 90) {
        for (const k of (world.kelps || [])) {
          if ((k.hp ?? 0) > 0) k.hp = Math.min(k.maxHp || 100, (k.hp || 0) + 18);
        }
        for (const f of world.fishes) {
          if (!f.isBoss) window.grantFishExp?.(f, 18);
        }
        addLog(`🚢 <b>Tàu Ngầm Du Lịch hoàn tất!</b> Điểm bể <b>${sub.appeal}</b> · Thu <b>+${sub.totalEarned} xu</b>, thả <b>Rương Kho Báu</b> & tài trợ hồi phục rạn + EXP toàn bể!`, 'birth');
      } else {
        addLog(`🚢 <b>Tàu Ngầm Du Lịch rời bể!</b> Điểm bể <b>${sub.appeal}</b> · Thu <b>+${sub.totalEarned} xu</b> và để lại quà kỷ niệm dưới đáy.`, 'birth');
      }
    }
  } else {
    window.FunEvents?.update?.(dt, floorY);
  }

  // Barren-seabed storm punishment: without enough healthy reefs to anchor sediment, storms & whirlpools churn NH3 & drain O2!
  if (key === 'lightning_storm' || key === 'whirlpool' || key === 'deep_freeze' || key === 'volcano_eruption') {
    const healthyReefs = (world.kelps || []).filter(k => (k.hp ?? 0) > 35).length;
    if (healthyReefs < 2) {
      world.nh3 = Math.min(100, world.nh3 + 0.32 * dt);
      world.o2 = Math.max(Math.min(world.o2, 10), world.o2 - 0.35 * dt);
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
      } else if ((pt.kind === 'glow' || pt.kind === 'blood' || pt.kind === 'spore') && pt.y < WATER_TOP) {
        pt.y = floorY; pt.x = Math.random() * world.w;
      }
    }
  }

  // Update Spine Event Actors
  for (const a of [...eventState.actors]) {
    if (!eventState.actors.includes(a)) continue;
    a.alpha = Math.min(1, a.alpha + dt * 1.4);
    if (a.hitFlash > 0) a.hitFlash = Math.max(0, a.hitFlash - dt);

    if (a.kind === 'boss' || a.kind === 'mimic' || a.kind === 'mushroom') {
      if (a.hp <= 0) {
        if (a.kind !== 'mushroom' || eventState.actors.every(o => !o || o.hp <= 0)) {
          handleBossVictory(a, false);
          return;
        }
        continue;
      }
      const enrageMul = a.enraged ? 1.28 : 1.0;
      const cdScale = a.enraged ? 0.68 : 1.0;

      if (a.kind === 'mushroom') {
        a.phase += dt * 1.8;
        a.y = floorY - 62 + Math.sin(a.phase) * 6;
        a.x = a.homeX + Math.sin(a.phase * 0.5) * 8;
        world.nh3 = Math.min(100, world.nh3 + 0.55 * dt);
        a.skillCd -= dt;
        if (a.skillCd <= 0) {
          a.skillCd = 6.8;
          playActorAnim(a, a.sp.hasExt ? 'ext' : 'eat', false);
          world.shockwaves.push({ x: a.x, y: a.y - 25, r: 16, maxR: 310, life: 0.75, maxLife: 0.75, color: '#a3e635' });
          addPopup(a.x, a.y - 80, '🍄 PHÁT TÁN BÀO TỬ ĐỘC!', '#bef264');
          soundEffect('poison', a.x, a.y);
          for (const f of [...world.fishes]) {
            if (!world.fishes.includes(f) || f.onDryRock) continue;
            const dM = Math.hypot(f.x - a.x, f.y - a.y);
            if (dM < 310) {
              if (!f.hiddenInCave && f.intent !== 'shell') {
                f.ichTimer = Math.max(f.ichTimer || 0, 10.5);
                f.venomTimer = Math.max(f.venomTimer || 0, 5.0);
              }
              damageFishFromEvent(f, Math.max(9, f.maxHp * 0.11), {
                caveMult: 0.18,
                flash: 0.35,
                cause: `Nhiễm bào tử ${a.name}`,
                killPopup: '🍄 BÀO TỬ ĐỘC!',
              });
            }
          }
        }
      } else if (a.kind === 'mimic') {
        if (a.chestPhase === 'sealed') {
          // Bobs ominously near seabed; emits dark trap pulse if it's a Mimic
          a.y = floorY - 75 + Math.sin(eventState.elapsed * 2.4) * 10;
          a.vx = 0; a.vy = 0;
        } else {
          // Awakened Mimic aggressively hunts & chomps exposed fish!
          const exposed = world.fishes.filter(f => !f.hiddenInCave && !f.onDryRock && !f.isBoss);
          let prey = null, bestD = 680;
          for (const f of exposed) {
            const dP = Math.hypot(f.x - a.x, f.y - a.y);
            if (dP < bestD) { bestD = dP; prey = f; }
          }
          if (prey) {
            a.tx = prey.x; a.ty = prey.y;
          } else {
            const dW = Math.hypot(a.tx - a.x, a.ty - a.y);
            if (dW < 95) {
              a.tx = 220 + Math.random() * (world.w - 440);
              a.ty = WATER_TOP + 180 + Math.random() * (floorY - WATER_TOP - 320);
            }
          }
          const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy) || 1;
          const mSpd = prey ? 310 * enrageMul : 235;
          a.vx += ((dx / d) * mSpd - a.vx) * Math.min(1, 3.6 * dt);
          a.vy += ((dy / d) * mSpd * 0.85 - a.vy) * Math.min(1, 3.6 * dt);
          a.x = clamp(a.x + a.vx * dt, 180, world.w - 180);
          a.y = clamp(a.y + a.vy * dt, WATER_TOP + 130, floorY - 100);
          if (Math.abs(a.vx) > 15) {
            const want = a.vx >= 0 ? 1 : -1;
            if (want !== a.facing) { a.facing = want; playActorAnim(a, 'turn', false); }
          }
          a.attackCd -= dt;
          if (a.attackCd <= 0) {
            const snapRange = 145;
            const targets = world.fishes.filter(f => !f.hiddenInCave && !f.onDryRock && !f.isBoss && Math.hypot(f.x - a.x, f.y - a.y) < snapRange);
            if (targets.length) {
              a.attackCd = 2.0 * cdScale;
              playActorAnim(a, 'eat', false);
              world.shake = Math.max(world.shake, 7);
              soundEffect('bite', a.x, a.y);
              for (const f of [...targets]) {
                if (!world.fishes.includes(f)) continue;
                const dmg = Math.max(12, f.maxHp * 0.19) * enrageMul;
                f.vx += (f.x >= a.x ? 1 : -1) * 190;
                damageFishFromEvent(f, dmg, {
                  caveMult: 0.25,
                  bleed: 2.8,
                  flash: 0.45,
                  cause: 'Bị Quái Rương Mimic cắn chết',
                  killPopup: '😈 MIMIC XÉ XÁC!',
                });
                if (world.fishes.includes(f)) addPopup(f.x, f.y - 24, '😈 Mimic Ngoạm!', '#f43f5e');
              }
            }
          }
        }
      } else if (a.subKind === 'shark') {
        // Boss Tiger Shark: Homing Lock-On Telegraph -> Blood-Frenzy Lethal Charge!
        if (a.chargeWindup > 0) {
          a.chargeWindup -= dt;
          const locked = world.fishes.find(f => f.uid === a.lockTargetUid && !f.hiddenInCave);
          if (locked) {
            a.facing = locked.x >= a.x ? 1 : -1;
            a.vx *= 0.88; a.vy *= 0.88;
          }
          if (a.chargeWindup <= 0) {
            a.chargeTimer = 0.96;
            a.chargeHitUids = new Set();
            const aim = locked || world.fishes.find(f => !f.hiddenInCave && !f.onDryRock) || { x: a.x + a.facing * 400, y: a.y };
            const dx = aim.x - a.x, dy = aim.y - a.y, len = Math.hypot(dx, dy) || 1;
            const chSpd = 610 * (a.enraged ? 1.18 : 1.0);
            a.facing = dx >= 0 ? 1 : -1;
            a.vx = (dx / len) * chSpd;
            a.vy = (dy / len) * chSpd;
            playActorAnim(a, 'eat', false);
            world.shake = Math.max(world.shake, 10);
            world.shockwaves.push({ x: a.x, y: a.y, r: 22, maxR: 250, life: 0.55, maxLife: 0.55, color: '#38bdf8' });
            addPopup(a.x, a.y - 90, a.enraged ? '🦈 LAO CUỒNG HUYẾT!' : '🦈 LAO XÉ NƯỚC!', '#38bdf8');
            soundEffect('alert');
          }
        } else if (a.chargeTimer > 0) {
          a.chargeTimer -= dt;
          a.x = clamp(a.x + a.vx * dt, 180, world.w - 180);
          a.y = clamp(a.y + a.vy * dt, WATER_TOP + 130, floorY - 130);
          if (Math.random() < 0.65) {
            world.particles.push({ x: a.x - a.facing * 95, y: a.y + (Math.random() - 0.5) * 40, vx: -a.vx * 0.2, vy: -20, r: 3.5, kind: a.enraged ? 'blood' : 'bubble', life: 0.45 });
          }
          for (const f of [...world.fishes]) {
            if (!world.fishes.includes(f) || f.onDryRock) continue;
            if (Math.hypot(f.x - a.x, f.y - a.y) < 132 && f.hitFlash <= 0 && !a.chargeHitUids?.has(f.uid)) {
              (a.chargeHitUids ||= new Set()).add(f.uid);
              const dmg = Math.max(15, f.maxHp * 0.22) * enrageMul;
              f.vx += a.facing * 280;
              f.vy += (f.y >= a.y ? 1 : -1) * 150;
              damageFishFromEvent(f, dmg, {
                caveMult: 0.24,
                bleed: 3.5,
                flash: 0.55,
                cause: 'Bị Boss Cá Mập Hổ xé xác',
                killPopup: '🦈 CÁ MẬP XÉ XÁC!',
              });
              if (world.fishes.includes(f)) addPopup(f.x, f.y - 24, '🦈 Rách Da (-Máu)!', '#fca5a5');
              soundEffect('bite', f.x, f.y);
            }
          }
        } else {
          const targetX = world.w * 0.5 + Math.sin(eventState.elapsed * 0.58) * 760;
          const targetY = world.h * 0.44 + Math.cos(eventState.elapsed * 0.78) * 230;
          a.vx += ((targetX - a.x) * 1.2 - a.vx) * Math.min(1, 3.0 * dt);
          a.vy += ((targetY - a.y) * 1.2 - a.vy) * Math.min(1, 3.0 * dt);
          a.x = clamp(a.x + a.vx * dt, 200, world.w - 200);
          a.y = clamp(a.y + a.vy * dt, WATER_TOP + 140, floorY - 140);
          if (Math.abs(a.vx) > 14) {
            const want = a.vx >= 0 ? 1 : -1;
            if (want !== a.facing) { a.facing = want; playActorAnim(a, 'turn', false); }
          }
          a.skillCd -= dt;
          if (a.skillCd <= 0) {
            a.skillCd = 4.1 * cdScale;
            a.chargeWindup = 0.85;
            const candidates = world.fishes.filter(f => !f.hiddenInCave && !f.onDryRock && !f.isBoss);
            const taunter = candidates.find(f => hasTrait(f, 'bossTaunt') && f.hp > f.maxHp * 0.45 && Math.hypot(f.x - a.x, f.y - a.y) < 340);
            candidates.sort((u, v) => (u.hp / Math.max(1, u.maxHp)) - (v.hp / Math.max(1, v.maxHp)));
            a.lockTargetUid = (taunter && Math.random() < 0.65) ? taunter.uid : (candidates[0]?.uid || null);
            addPopup(a.x, a.y - 95, '🎯 KHÓA MỤC TIÊU!', '#f43f5e');
            soundEffect('alert');
          }
        }
      } else {
        // Kraken, Angler, Phán Quan, Naga, Phù Thủy & Kỵ Sĩ Hắc Long patrol + lethal skills
        const patrolMult = a.subKind === 'dragon_rider' ? 1.55 : (a.subKind === 'witch' ? 1.15 : 1.0);
        const spdPatrol = (a.enraged ? 0.46 : 0.36) * patrolMult;
        const targetX = world.w * 0.5 + Math.sin(eventState.elapsed * spdPatrol) * (a.subKind === 'dragon_rider' ? 720 : 580);
        const targetY = world.h * (a.subKind === 'dragon_rider' ? 0.34 : 0.46) + Math.cos(eventState.elapsed * 0.58 * patrolMult) * 190;
        a.vx += ((targetX - a.x) * 0.85 - a.vx) * Math.min(1, 2.4 * dt);
        a.vy += ((targetY - a.y) * 0.85 - a.vy) * Math.min(1, 2.4 * dt);
        a.x = clamp(a.x + a.vx * dt, 220, world.w - 220);
        a.y = clamp(a.y + a.vy * dt, WATER_TOP + 140, floorY - 140);
        if (Math.abs(a.vx) > 12) {
          const want = a.vx >= 0 ? 1 : -1;
          if (want !== a.facing) { a.facing = want; playActorAnim(a, 'turn', false); }
        }

        // Phán Quan Âm Ti Death Sentence countdown resolution!
        if (a.subKind === 'judge' && a.judgeTargetUid) {
          const mark = world.fishes.find(f => f.uid === a.judgeTargetUid);
          if (!mark) {
            a.judgeTargetUid = null; a.judgeTimer = 0;
          } else if (mark.hiddenInCave || mark.intent === 'shell') {
            a.judgeTargetUid = null; a.judgeTimer = 0;
            addPopup(mark.x, mark.y - 26, '⚖️ TRỐN HANG THOÁT ÁN!', '#93c5fd');
          } else {
            a.judgeTimer -= dt;
            if (a.judgeTimer <= 0) {
              a.judgeTargetUid = null; a.judgeTimer = 0; a.judgeDmgTaken = 0;
              playActorAnim(a, 'eat', false);
              world.shake = Math.max(world.shake, 13);
              world.shockwaves.push({ x: mark.x, y: mark.y, r: 16, maxR: 210, life: 0.65, maxLife: 0.65, color: '#c084fc' });
              soundEffect('kill', mark.x, mark.y);
              damageFishFromEvent(mark, mark.hp + 999, {
                caveMult: 1,
                cause: 'Bị Phán Quan Âm Ti gạch tên Sổ Sinh Tử',
                killPopup: '⚖️ TRẢM SỔ SINH TỬ!',
              });
            }
          }
        }

        // Kraken Tentacle Grab & Constriction resolution!
        if (a.subKind === 'kraken' && Array.isArray(a.grabTargetUids) && a.grabTargetUids.length) {
          const stillHeld = [];
          for (let gi = 0; gi < a.grabTargetUids.length; gi++) {
            const gf = world.fishes.find(f => f.uid === a.grabTargetUids[gi]);
            if (!gf || gf.onDryRock || gf.hiddenInCave || gf.intent === 'shell' || (gf.dazzleTimer || 0) > 0) continue;
            stillHeld.push(gf);
          }
          a.grabTargetUids = stillHeld.map(f => f.uid);
          if (stillHeld.length) {
            for (let gi = 0; gi < stillHeld.length; gi++) {
              const gf = stillHeld[gi];
              const holdX = a.x + (gi === 0 ? -62 : 62), holdY = a.y + 34;
              gf.vx += (holdX - gf.x) * 2.4 * dt;
              gf.vy += (holdY - gf.y) * 2.4 * dt;
              gf.stamina = Math.max(0, (gf.stamina ?? 100) - 18 * dt);
              damageFishFromEvent(gf, Math.max(2, gf.maxHp * 0.04) * dt, { continuous: true,
                caveMult: 0.2,
                silentFlash: true,
                cause: 'Bị xúc tu Kraken siết chặt',
              });
            }
            a.grabTimer -= dt;
            if (a.grabTimer <= 0) {
              playActorAnim(a, 'eat', false);
              world.shake = Math.max(world.shake, 11);
              soundEffect('bite', a.x, a.y);
              for (const gf of stillHeld) {
                if (!world.fishes.includes(gf)) continue;
                world.shockwaves.push({ x: gf.x, y: gf.y, r: 12, maxR: 150, life: 0.45, maxLife: 0.45, color: '#f43f5e' });
                damageFishFromEvent(gf, Math.max(18, gf.maxHp * 0.34) * enrageMul, {
                  caveMult: 0.2,
                  blind: 4.0,
                  flash: 0.5,
                  cause: 'Bị xúc tu Kraken siết nát',
                  killPopup: '🐙 XÚC TU SIẾT NÁT!',
                });
              }
              a.grabTargetUids = [];
              a.grabTimer = 0;
              a.grabDmgTaken = 0;
            }
          } else {
            a.grabTimer = 0;
            a.grabDmgTaken = 0;
          }
        }

        // Subtle passive hypnotic pull for Angler even between bursts
        if (a.subKind === 'angler') {
          const lx = a.x + a.facing * 75, ly = a.y - 28;
          for (const f of world.fishes) {
            if (f.hiddenInCave || f.onDryRock || f.intent === 'shell') continue;
            const dx = lx - f.x, dy = ly - f.y, d = Math.hypot(dx, dy) || 1;
            if (d < 340 && d > 55) {
              const p = (1 - d / 340) * (a.enraged ? 115 : 80) * dt;
              f.vx += (dx / d) * p;
              f.vy += (dy / d) * p;
            }
          }
        }
        a.skillCd -= dt;
        if (a.skillCd <= 0) {
          const baseCd = a.subKind === 'angler' ? 4.6 : (a.subKind === 'dragon_rider' ? 4.4 : (a.subKind === 'judge' ? 5.4 : (a.subKind === 'witch' ? 4.8 : (a.subKind === 'naga' ? 4.8 : 5.0))));
          a.skillCd = baseCd * cdScale;
          playActorAnim(a, 'eat', false);
          world.shake = Math.max(world.shake, 10);
          if (a.subKind === 'angler') {
            // Lantern Lure: reels fish IN and SWALLOWS WHOLE if HP <= 30%!
            const jawX = a.x + a.facing * 72, jawY = a.y - 20;
            world.shockwaves.push({ x: jawX, y: jawY, r: 24, maxR: 380, life: 0.75, maxLife: 0.75, color: '#a3e635' });
            addPopup(a.x, a.y - 95, '🏮 ÁNH SÁNG NUỐT CHỬNG!', '#bef264');
            soundEffect('alert');
            for (const f of [...world.fishes]) {
              if (!world.fishes.includes(f) || f.onDryRock) continue;
              const dx = jawX - f.x, dy = jawY - f.y, d = Math.hypot(dx, dy) || 1;
              if (d < 460) {
                if (!f.hiddenInCave) {
                  f.vx += (dx / d) * 290;
                  f.vy += (dy / d) * 220;
                }
                if (d < 180) {
                  const canSwallow = !f.hiddenInCave && f.intent !== 'shell' && (f.hp <= f.maxHp * 0.30 || (fishSize(f) < 58 && f.hp <= f.maxHp * 0.45));
                  if (canSwallow) {
                    a.hp = Math.min(a.maxHp, a.hp + Math.round(a.maxHp * 0.06));
                    damageFishFromEvent(f, f.hp + 999, {
                      caveMult: 1,
                      cause: 'Bị Boss Đèn Lồng nuốt chửng',
                      killPopup: '🦴 NUỐT CHỬNG!',
                    });
                    soundEffect('kill', jawX, jawY);
                  } else {
                    const dmg = Math.max(12, f.maxHp * 0.18) * enrageMul;
                    damageFishFromEvent(f, dmg, {
                      caveMult: 0.22,
                      flash: 0.45,
                      cause: 'Bị Boss Đèn Lồng cắn nát',
                      killPopup: '🏮 HÀM QUÁI NGƯ!',
                    });
                  }
                }
              }
            }
          } else if (a.subKind === 'judge') {
            // Marks 1 exposed fish on Death Ledger + Soul Shockwave!
            world.shockwaves.push({ x: a.x, y: a.y, r: 24, maxR: 330, life: 0.75, maxLife: 0.75, color: '#c084fc' });
            const exposed = world.fishes.filter(f => !f.hiddenInCave && !f.onDryRock && !f.isBoss && f.intent !== 'shell');
            if (exposed.length) {
              const taunter = exposed.find(f => hasTrait(f, 'bossTaunt') && f.hp > f.maxHp * 0.45 && Math.hypot(f.x - a.x, f.y - a.y) < 340);
              exposed.sort((u, v) => (u.hp / Math.max(1, u.maxHp)) - (v.hp / Math.max(1, v.maxHp)));
              const pick = (taunter && Math.random() < 0.65) ? taunter : exposed[0];
              a.judgeTargetUid = pick.uid;
              a.judgeTimer = a.enraged ? 3.2 : 4.2;
              a.judgeDmgTaken = 0;
              addPopup(a.x, a.y - 95, `⚖️ ĐIỂM DANH SỔ SINH TỬ: ${pick.p.vi}!`, '#e879f9');
              addPopup(pick.x, pick.y - 30, '⚖️ TRỐN HANG GẤP!', '#f43f5e');
            } else {
              addPopup(a.x, a.y - 95, '⚖️ SÓNG ÂM TI!', '#c084fc');
            }
            soundEffect('alert');
            for (const f of [...world.fishes]) {
              if (!world.fishes.includes(f) || f.onDryRock) continue;
              const d = Math.hypot(f.x - a.x, f.y - a.y);
              if (d < 290) {
                damageFishFromEvent(f, Math.max(10, f.maxHp * 0.13) * enrageMul, {
                  caveMult: 0.2,
                  flash: 0.4,
                  noReflect: true,
                  cause: 'Bị sóng âm ti của Phán Quan',
                  killPopup: '⚖️ ÂM KHÍ!',
                });
              }
            }
          } else if (a.subKind === 'naga') {
            // Venom Mist + Serpent Constriction!
            world.shockwaves.push({ x: a.x, y: a.y, r: 24, maxR: 360, life: 0.75, maxLife: 0.75, color: '#34d399' });
            world.nh3 = Math.min(100, world.nh3 + 4.0);
            addPopup(a.x, a.y - 95, '🐍 NỌC ĐỘC NAGA & SIẾT CUỘN!', '#6ee7b7');
            soundEffect('poison', a.x, a.y);
            for (const f of [...world.fishes]) {
              if (!world.fishes.includes(f) || f.onDryRock) continue;
              const d = Math.hypot(f.x - a.x, f.y - a.y);
              if (d < 360) {
                const stingGuard = world.fishes.some(j => hasTrait(j, 'stingAura') && Math.hypot(j.x - f.x, j.y - f.y) < 185) ? 0.5 : 1.0;
                if (!f.hiddenInCave && f.intent !== 'shell') f.venomTimer = Math.max(f.venomTimer || 0, 6.5 * stingGuard);
                const dmg = Math.max(12, f.maxHp * (d < 160 ? 0.19 : 0.12)) * enrageMul;
                damageFishFromEvent(f, dmg, {
                  caveMult: 0.2,
                  flash: 0.45,
                  cause: 'Bị Thần Rắn Naga siết độc',
                  killPopup: '🐍 TRÚNG NỌC NAGA!',
                });
              }
            }
          } else if (a.subKind === 'witch') {
            // Soul-Drain Curse: damages exposed fish & heals the Witch!
            world.shockwaves.push({ x: a.x, y: a.y, r: 24, maxR: 380, life: 0.75, maxLife: 0.75, color: '#a855f7' });
            world.nh3 = Math.min(100, world.nh3 + 3.0);
            addPopup(a.x, a.y - 95, '🧙 LỜI NGUYỀN HÚT HỒN!', '#d8b4fe');
            soundEffect('alert');
            let drained = 0;
            for (const f of [...world.fishes]) {
              if (!world.fishes.includes(f) || f.onDryRock) continue;
              const d = Math.hypot(f.x - a.x, f.y - a.y);
              if (d < 380) {
                const hit = damageFishFromEvent(f, Math.max(10, f.maxHp * 0.13) * enrageMul, {
                  caveMult: 0.2,
                  blind: 3.0,
                  flash: 0.45,
                  noReflect: true,
                  cause: 'Bị Phù Thủy hút cạn sinh lực',
                  killPopup: '🧙 HÚT HỒN!',
                });
                if (hit > 0 && !f.hiddenInCave) drained += Math.round(a.maxHp * 0.022);
              }
            }
            if (drained > 0) {
              a.hp = Math.min(a.maxHp, a.hp + Math.min(Math.round(a.maxHp * 0.10), drained));
              addPopup(a.x, a.y - 60, `🧙 HỒI +${Math.min(Math.round(a.maxHp * 0.10), drained)} HP`, '#c084fc');
            }
          } else if (a.subKind === 'dragon_rider') {
            // Hellfire Meteor Rain: 3 fireballs across the tank!
            world.temp = Math.min(38, world.temp + 2.2);
            world.o2 = Math.max(10, world.o2 - 5);
            addPopup(a.x, a.y - 95, '🔥 MƯA CẦU LỬA HẮC LONG!', '#fdba74');
            soundEffect('volcano', a.x, a.y);
            for (let m = 0; m < 3; m++) {
              const fx = clamp(a.x + (m - 1) * 260 + (Math.random() - 0.5) * 90, 140, world.w - 140);
              const fy = WATER_TOP + 220 + Math.random() * (floorY - WATER_TOP - 320);
              world.shockwaves.push({ x: fx, y: fy, r: 16, maxR: 210, life: 0.65, maxLife: 0.65, color: '#fb923c' });
              for (const f of [...world.fishes]) {
                if (!world.fishes.includes(f) || f.onDryRock) continue;
                const dM = Math.hypot(f.x - fx, f.y - fy);
                if (dM < 195) {
                  damageFishFromEvent(f, Math.max(12, f.maxHp * 0.18) * (1 - dM / 250) * enrageMul, {
                    caveMult: 0.18,
                    flash: 0.45,
                    noReflect: true,
                    cause: 'Bị cầu lửa Kỵ Sĩ Hắc Long thiêu đốt',
                    killPopup: '🔥 CẦU LỬA THIÊU!',
                  });
                }
              }
            }
          } else {
            // Kraken alternates: (1) Tentacle Grab & Constriction vs (2) Abyssal Ink Wave + Slam!
            a.skillPhase = ((a.skillPhase || 0) + 1) % 2;
            const exposed = world.fishes.filter(f => !f.hiddenInCave && !f.onDryRock && !f.isBoss && f.intent !== 'shell' && Math.hypot(f.x - a.x, f.y - a.y) < 480);
            if (a.skillPhase === 1 && exposed.length && !(a.grabTargetUids && a.grabTargetUids.length)) {
              const taunters = exposed.filter(f => hasTrait(f, 'bossTaunt'));
              const pool = [...taunters, ...exposed.filter(f => !taunters.includes(f))];
              const picked = pool.slice(0, Math.min(2, pool.length));
              a.grabTargetUids = picked.map(f => f.uid);
              a.grabTimer = a.enraged ? 3.2 : 4.0;
              a.grabDmgTaken = 0;
              world.shockwaves.push({ x: a.x, y: a.y, r: 20, maxR: 280, life: 0.55, maxLife: 0.55, color: '#a855f7' });
              addPopup(a.x, a.y - 95, '🐙 XÚC TU TRÓI BẮT! DỒN SÁT THƯƠNG CẮT ĐỨT!', '#e879f9');
              for (const gf of picked) addPopup(gf.x, gf.y - 28, '🐙 BỊ TRÓI!', '#fb7185');
              soundEffect('alert');
            } else {
              world.shockwaves.push({ x: a.x, y: a.y, r: 28, maxR: 365, life: 0.75, maxLife: 0.75, color: '#f43f5e' });
              world.nh3 = Math.min(100, world.nh3 + 4.5);
              world.o2 = Math.max(8, world.o2 - 9);
              addPopup(a.x, a.y - 95, '🖤 SÓNG MỰC VỰC THẲM & XÚC TU NGHIỀN!', '#fb7185');
              soundEffect('alert');
              for (let p = 0; p < 14; p++) {
                const ang = Math.random() * Math.PI * 2, spd = 65 + Math.random() * 140;
                world.particles.push({ x: a.x, y: a.y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: 4 + Math.random() * 4, kind: 'spore', life: 0.65 });
              }
              for (const f of [...world.fishes]) {
                if (!world.fishes.includes(f) || f.onDryRock) continue;
                const d = Math.hypot(f.x - a.x, f.y - a.y);
                if (d < 360) {
                  const k = 0.45 + 0.55 * (1 - d / 360);
                  f.vx += ((f.x - a.x) / (d || 1)) * 270 * k;
                  f.vy += ((f.y - a.y) / (d || 1)) * 210 * k;
                  const dmg = Math.max(13, f.maxHp * 0.19) * k * enrageMul;
                  damageFishFromEvent(f, dmg, {
                    caveMult: 0.22,
                    blind: 4.0,
                    flash: 0.45,
                    cause: 'Bị sóng mực & xúc tu Kraken nghiền nát',
                    killPopup: '🐙 XÚC TU NGHIỀN!',
                  });
                }
              }
            }
          }
        }
      }

      // ALLIED RAID: ai.js handles smooth 'raid' steering & dashes; events.js handles strike hit detection cleanly!
      for (const f of world.fishes) {
        const allowSupportMushroom = a.kind === 'mushroom' && (hasTrait(f, 'stingAura') || hasTrait(f, 'plantGrazer'));
        if (f.onDryRock || (!allowSupportMushroom && a.kind === 'boss' && (f.p.group === 'support' || f.p.group === 'bottom'))) continue;
        const dxF = a.x - f.x, dyF = a.y - f.y, dF = Math.hypot(dxF, dyF) || 1;
        if (dF < 168 && f.biteCd <= 0) {
          const evoMul = window.getEvoTier ? window.getEvoTier(f.level).dmgMul : 1;
          const execMul = hasTrait(f, 'executioner') && a.hp <= a.maxHp * 0.45 ? 1.35 : 1.0;
          const gulpMul = hasTrait(f, 'abyssalGulper') && (a.kind === 'mushroom' || a.kind === 'mimic' || a.hp <= a.maxHp * 0.40) ? 1.20 : 1.0;
          const dmg = (f.p.group === 'predator' ? 16 : (f.p.group === 'fighter' ? 11 : 7)) * evoMul * execMul * gulpMul * (f.isBoss ? 1.7 : 1) * (f.buffTimer > 0 ? 1.35 : 1) * (0.85 + Math.random() * 0.3);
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
          if (applyRaidHitToActor(a, dmg, credit, f)) {
            if (!eventState.active) return;
            break;
          }
        }
      }
    } else if (a.kind === 'vampire') {
      // Huyết Nguyệt Ma Cà Rồng actively hunts exposed fish across the tank, bites & blasts crimson tank-wide drain!
      let hunt = null, bestD = 1e9;
      for (const f of world.fishes) {
        if (!f || f.isBoss || f.onDryRock || f.hiddenInCave) continue;
        const df = Math.hypot(f.x - a.x, f.y - a.y) + ((f.p.group === 'predator' || f.p.group === 'fighter') ? 220 : 0);
        if (df < bestD) { bestD = df; hunt = f; }
      }
      if (hunt) {
        a.tx = hunt.x;
        a.ty = clamp(hunt.y, WATER_TOP + 95, floorY - 105);
      } else if (Math.hypot(a.tx - a.x, a.ty - a.y) < 95) {
        a.tx = 200 + Math.random() * (world.w - 400);
        a.ty = WATER_TOP + 130 + Math.random() * Math.max(180, floorY - WATER_TOP - 280);
      }
      const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy) || 1;
      const spd = hunt && d < 340 ? 410 : 265;
      a.vx += ((dx / d) * spd - a.vx) * Math.min(1, 3.2 * dt);
      a.vy += ((dy / d) * spd * 0.85 - a.vy) * Math.min(1, 3.2 * dt);
      a.x = clamp(a.x + a.vx * dt, 130, world.w - 130);
      a.y = clamp(a.y + a.vy * dt, WATER_TOP + 90, floorY - 95);
      if (Math.abs(a.vx) > 18) {
        const want = a.vx >= 0 ? 1 : -1;
        if (want !== a.facing) { a.facing = want; playActorAnim(a, 'turn', false); }
      }
      a.biteCd = (a.biteCd || 0) - dt;
      if (a.biteCd <= 0 && hunt && Math.hypot(hunt.x - a.x, hunt.y - a.y) < 145) {
        a.biteCd = 2.2;
        playActorAnim(a, 'eat', false);
        soundEffect('bite', a.x, a.y);
        world.shockwaves.push({ x: hunt.x, y: hunt.y, r: 12, maxR: 135, life: 0.45, maxLife: 0.45, color: '#dc2626' });
        eventState.beams.push({ x0: a.x, y0: a.y, x1: hunt.x, y1: hunt.y, color: '#ef4444', life: 0.35, maxLife: 0.35 });
        addPopup(hunt.x, hunt.y - 30, '🧛 HÚT HUYẾT!', '#f87171');
        damageFishFromEvent(hunt, Math.max(8, hunt.maxHp * 0.15) * (hunt.hiddenInKelp ? 0.5 : 1), {
          caveMult: 0.12,
          bleed: 1.5,
          flash: 0.45,
          cause: 'Bị Ma Cà Rồng Huyết Nguyệt cắn hút máu',
          killPopup: '🩸 CẠN MÁU!',
        });
      }
      a.skillCd -= dt;
      if (a.skillCd <= 0) {
        a.skillCd = 3.5;
        playActorAnim(a, a.sp.hasExt ? 'ext' : 'eat', false);
        world.shockwaves.push({ x: a.x, y: a.y, r: 24, maxR: 680, life: 0.95, maxLife: 0.95, color: '#ef4444' });
        world.shake = Math.max(world.shake || 0, 7);
        eventState.flashAlpha = Math.max(eventState.flashAlpha || 0, 0.18);
        addPopup(a.x, a.y - 72, '🩸 HIẾN TẾ TRĂNG MÁU!', '#fca5a5');
        world.o2 = Math.max(Math.min(world.o2 ?? 80, 20), (world.o2 ?? 80) - 1.5);
        let beamSlots = 6;
        for (const f of [...world.fishes]) {
          if (!world.fishes.includes(f) || f.isBoss) continue;
          if (f.p.group === 'predator' || f.p.group === 'fighter') {
            f.hunger = Math.max(0, f.hunger - 7);
            f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.03);
            // No extra generic damage buff: Blood Moon already grants its own multiplier.
            f.panicTimer = 0;
            continue;
          }
          if (f.hiddenInCave) continue;
          const dWave = Math.hypot(f.x - a.x, f.y - a.y);
          const kelpMult = f.hiddenInKelp ? 0.45 : 1.0;
          if (dWave < 680) {
            if (beamSlots-- > 0) {
              eventState.beams.push({ x0: a.x, y0: a.y, x1: f.x, y1: f.y, color: '#ef4444', life: 0.45, maxLife: 0.45 });
            }
            const raw = Math.max(4, f.maxHp * 0.08) * kelpMult;
            damageFishFromEvent(f, raw, {
              caveMult: 0.12,
              bleed: f.hiddenInKelp ? 0 : 1.0,
              cause: 'Bị Trăng Máu hút sinh lực',
              killPopup: '🩸 CẠN MÁU!',
            });
          } else {
            const outerFloor = f.maxHp * 0.15;
            if (f.hp > outerFloor) {
              const raw = Math.min(f.hp - outerFloor, Math.max(2, f.maxHp * 0.025) * (f.hiddenInKelp ? 0.35 : 1));
              if (raw > 0) {
                damageFishFromEvent(f, raw, {
                  hpFloor: outerFloor, caveMult: 0.12,
                  bleed: 0,
                  cause: 'Bị Trăng Máu hút sinh lực',
                  killPopup: '🩸 CẠN MÁU!',
                });
              }
            }
          }
        }
      }
    } else if (a.kind === 'dragon' || a.kind === 'golden_dragon') {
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
          a.skillCd = 2.8 + Math.random() * 0.9;
          pickLightningTargets(a, floorY);
        } else if (key === 'deep_freeze') {
          a.skillCd = 5.4;
          world.shockwaves.push({ x: a.x, y: a.y, r: 18, maxR: 240, life: 0.8, maxLife: 0.8, color: '#7dd3fc' });
          addPopup(a.x, a.y - 65, '❄️ HÀN KHÍ LẠNH BUỐT!', '#bae6fd');
          for (const f of [...world.fishes]) {
            if (!world.fishes.includes(f) || hasTrait(f, 'coldLover')) continue;
            if (Math.hypot(f.x - a.x, f.y - a.y) < 240) {
              const safeFloor = f.maxHp * 0.18;
              const dmg = Math.max(3, f.maxHp * 0.09);
              const capped = f.hp > safeFloor ? Math.min(dmg, Math.max(0, f.hp - safeFloor)) : 0;
              if (capped > 0) {
                damageFishFromEvent(f, capped, { hpFloor: safeFloor,
                  caveMult: 0.15,
                  flash: 0.28,
                  cause: 'Bị Rồng Băng thổi tê cóng',
                });
              }
            }
          }
        } else if (key === 'volcano_eruption') {
          a.skillCd = 4.5;
          const bx = clamp(a.x + (Math.random() - 0.5) * 300, 140, world.w - 140);
          const by = WATER_TOP + 220 + Math.random() * (floorY - WATER_TOP - 320);
          world.shockwaves.push({ x: bx, y: by, r: 18, maxR: 250, life: 0.75, maxLife: 0.75, color: '#fb923c' });
          addPopup(bx, by - 55, '☄️ BOM NHAM THẠCH!', '#fdba74');
          world.shake = Math.max(world.shake, 7);
          soundEffect('volcano', bx, by);
          for (const f of [...world.fishes]) {
            if (!world.fishes.includes(f)) continue;
            const dB = Math.hypot(f.x - bx, f.y - by);
            if (dB < 230) {
              damageFishFromEvent(f, Math.max(11, f.maxHp * 0.18) * (1 - dB / 270), {
                caveMult: 0.15,
                flash: 0.45,
                cause: 'Trúng bom nham thạch núi lửa',
                killPopup: '☄️ NỔ XÁC!',
              });
            }
          }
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
    } else if (a.kind === 'whirlpool_dragon' && eventState.whirlpool) {
      const wp = eventState.whirlpool;
      a.phase += dt * 2.4;
      const nx = wp.x + Math.cos(a.phase) * 95;
      const ny = wp.y - 125 + Math.sin(a.phase * 1.5) * 35;
      a.facing = nx >= a.x ? 1 : -1;
      a.x = nx; a.y = ny;
      a.skillCd -= dt;
      if (a.skillCd <= 0) {
        a.skillCd = 3.2;
        playActorAnim(a, a.sp.hasExt ? 'ext' : 'eat', false);
        addPopup(a.x, a.y - 60, '🌀 RỒNG CUỐN BÃO XOÁY!', '#67e8f9');
      }
    } else if (a.kind === 'volcano_vent') {
      a.y = floorY - 48;
      a.skillCd -= dt;
      if (a.skillCd <= 0) {
        a.skillCd = 2.6 + Math.random() * 1.4;
        playActorAnim(a, 'eat', false);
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
    const secLeft = Math.max(0, Math.ceil(eventState.timer));
    const urgent = isRaidEvent(key) && secLeft <= 10;
    const cas = eventState.casualties > 0 ? ` · 💀 ${eventState.casualties}` : '';
    const threat = DISASTER_THREATS[key];
    const threatText = threat ? ` · ${threat.label} ${threat.level}/5` : '';
    dPill.style.borderColor = urgent ? '#ef4444' : def.accent;
    dPill.style.background = def.kind === 'blessing' ? 'rgba(20, 40, 56, 0.90)' : (urgent ? 'rgba(127, 29, 29, 0.95)' : 'rgba(62, 18, 30, 0.90)');
    dLbl.innerHTML = urgent
      ? `<span style="color:#fecaca">⚠️ ${def.short.toUpperCase()} (${secLeft}s - SẮP TRẢ GIÁ!)${cas}</span>`
      : `<span style="color:${def.accent}">${def.title} (${secLeft}s)${threatText}${cas}</span>`;
  }

  if (eventState.timer <= 0) {
    if (window.FunEvents?.onExpire?.(key)) {
      stopActiveEvent(true);
      return;
    }
    if (key === 'rescue_drifter' && !eventState.rescueSaved) {
      const rf = world.fishes.find(f => f.uid === eventState.rescueUid);
      if (rf) {
        const idx = world.fishes.indexOf(rf);
        if (idx >= 0) world.fishes.splice(idx, 1);
        for (const c of world.caves) if (c.ownerUid === rf.uid) c.ownerUid = null;
        if (world.selectedUid === rf.uid) world.selectedUid = null;
        if (world.cam.followUid === rf.uid) world.cam.followUid = null;
        addLog(`🌊 <b>${rf.p.vi}</b> lạc bầy đã trôi dạt đi mất vì chưa kịp hồi sức.`, 'env');
      }
    } else if (isRaidEvent(key) && eventState.actors[0]) {
      applyBossEscapeConsequence(key, eventState.actors[0]);
    } else if (WORLD_EVENT_DEFS[key]?.kind === 'disaster') {
      const casMsg = eventState.casualties > 0 ? ` (${eventState.casualties} cá tử nạn)` : '';
      addLog(`🌪️ Thảm họa <b>${WORLD_EVENT_DEFS[key].short}</b> đã tan biến${casMsg}.`, 'env');
    }
    stopActiveEvent(true);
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
    const isToxic = key === 'mushroom_plague' || key === 'boss_naga';
    const isMystic = key === 'boss_judge' || key === 'boss_witch';
    ctx.fillStyle = key === 'treasure_mimic' ? 'rgba(28, 20, 6, 0.22)' : (isToxic ? 'rgba(8, 28, 16, 0.32)' : (isMystic ? 'rgba(20, 8, 34, 0.36)' : 'rgba(22, 6, 18, 0.34)'));
    ctx.fillRect(0, 0, w, h);
    for (const b of eventState.actors) {
      if (!b || b.hp <= 0) continue;
      const col = key === 'treasure_mimic' ? 'rgba(251, 191, 36, 0.38)'
        : (key === 'boss_shark' ? 'rgba(56, 189, 248, 0.36)'
        : (isToxic ? 'rgba(74, 222, 128, 0.34)'
        : (isMystic ? 'rgba(192, 132, 252, 0.36)'
        : (key === 'boss_dragon_rider' ? 'rgba(251, 146, 60, 0.38)' : 'rgba(244, 63, 94, 0.36)'))));
      cachedGlow(ctx,'raid:'+col,b.x,b.y,260,[[0,col],[1,'rgba(0,0,0,0)']],18/260);
    }
  }
}

function renderEventsSpine() {
  const cam = world.cam;
  const hw = (world.vw || 1280) / (2 * (cam?.zoom || 1)) + 380;
  for (const a of eventState.actors) {
    if (cam && Math.abs(a.x - cam.x) > hw) continue;
    renderer.drawSkeleton(a.skel, false);
  }
}

function renderEventsFront(ctx) {
  if (!eventState.active && eventState.flashAlpha <= 0 && !eventState.bolts.length && !eventState.boltWarnings.length && !eventState.chainArcs.length && !eventState.beams.length) return;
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
    } else if (pt.kind === 'glow' || pt.kind === 'spore') {
      if (world.cam && Math.abs(pt.x - world.cam.x) > (world.vw || 1280) / (2 * (world.cam.zoom || 1)) + 60) continue;
      const tw = 0.45 + 0.55 * Math.sin(eventState.elapsed * 3.5 + pt.p);
      ctx.globalAlpha = tw;
      ctx.fillStyle = pt.col || (pt.kind === 'spore' ? '#a3e635' : '#5eead4');
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r * (0.8 + tw * 0.45), 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    } else if (pt.kind === 'vortex' && eventState.whirlpool) {
      const wp = eventState.whirlpool;
      const vx = wp.x + Math.cos(pt.ang) * pt.dist;
      const vy = wp.y + Math.sin(pt.ang) * pt.dist * 0.78;
      ctx.fillStyle = 'rgba(224, 242, 254, 0.65)';
      ctx.beginPath(); ctx.arc(vx, vy, pt.r, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();

  // 3a. Telegraphed lightning warning columns (charge-up before bolt strikes)
  for (const w of eventState.boltWarnings) {
    const p = 1 - clamp(w.timer / Math.max(0.05, w.maxTimer), 0, 1);
    const pulse = 0.45 + 0.55 * Math.abs(Math.sin(p * Math.PI * 6));
    ctx.save();
    const grad = ctx.createLinearGradient(w.x, 0, w.x, w.yEnd);
    grad.addColorStop(0, `rgba(250, 204, 21, ${(0.08 + 0.24 * p * pulse).toFixed(3)})`);
    grad.addColorStop(0.55, `rgba(56, 189, 248, ${(0.12 + 0.28 * p * pulse).toFixed(3)})`);
    grad.addColorStop(1, `rgba(250, 204, 21, ${(0.04 + 0.14 * p).toFixed(3)})`);
    ctx.fillStyle = grad;
    const colW = w.atmospheric ? 50 : LIGHTNING_BALANCE.radius * 2;
    ctx.fillRect(w.x - colW * 0.5, 0, colW, w.yEnd);
    // Dashed center lock line
    ctx.strokeStyle = `rgba(254, 240, 138, ${(0.45 + 0.5 * p).toFixed(3)})`;
    ctx.lineWidth = 1.8 + p * 2.2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.moveTo(w.x, 0); ctx.lineTo(w.x, w.yEnd); ctx.stroke();
    ctx.setLineDash([]);
    // Shrinking target ring at strike depth
    const ringR = w.atmospheric ? 25 : LIGHTNING_BALANCE.radius;
    ctx.strokeStyle = p > 0.7 ? '#facc15' : '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(w.x, w.yEnd, ringR, 0, Math.PI * 2); ctx.stroke();
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(w.atmospheric ? '⚡' : '⚠', w.x, Math.max(16, w.yEnd - ringR - 6));
    ctx.restore();
  }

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

  // 3a2. Chain lightning arcs leaping between shocked fish
  for (const arc of eventState.chainArcs) {
    const a = clamp(arc.life / arc.maxLife, 0, 1);
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    arc.pts.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.globalAlpha = a * 0.35; ctx.strokeStyle = '#0ea5e9'; ctx.lineWidth = 14 * a; ctx.stroke();
    ctx.globalAlpha = a * 0.85; ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 5.5 * a; ctx.stroke();
    ctx.globalAlpha = a;        ctx.strokeStyle = '#fef9c3'; ctx.lineWidth = 2.2 * a; ctx.stroke();
    ctx.restore();
  }

  // 3a3. Shocked-fish static sparks
  for (const f of world.fishes) {
    if (!(f.shockStun > 0)) continue;
    ctx.save();
    ctx.strokeStyle = Math.random() < 0.5 ? '#fde047' : '#38bdf8';
    ctx.lineWidth = 2;
    const rad = Math.max(18, (f.p?.size || 24) * 0.75);
    for (let s = 0; s < 2; s++) {
      const ang = Math.random() * Math.PI * 2;
      const sx = f.x + Math.cos(ang) * (rad * 0.45);
      const sy = f.y + Math.sin(ang) * (rad * 0.45);
      const ex = f.x + Math.cos(ang + 0.5) * rad;
      const ey = f.y + Math.sin(ang + 0.5) * rad;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo((sx + ex) * 0.5 + (Math.random() - 0.5) * 10, (sy + ey) * 0.5 + (Math.random() - 0.5) * 10);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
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

  // 3c. Submarine Tour (original Happy Fish submarine sprite + spinning propeller + spotlight cone)
  if (key === 'submarine_tour' && eventState.sub) {
    const sub = eventState.sub;
    ensureSubSprites();
    const hull = SUB_SPRITES.hull;
    const prop = SUB_SPRITES.props[Math.floor(sub.propT) % 4];
    const hullW = 166;
    const hullH = 140;
    const tilt = Math.cos(eventState.elapsed * 1.45) * 0.045;
    ctx.save();
    ctx.translate(sub.x, sub.y);
    ctx.scale(sub.dir, 1);
    ctx.rotate(tilt);

    // Underwater spotlight cone projecting forward-downward
    const lx = hullW * 0.24, ly = hullH * 0.26;
    const coneLen = 285;
    const grad = ctx.createLinearGradient(lx, ly, lx + coneLen * 0.92, ly + coneLen * 0.68);
    const pulse = sub.flashT > 0 ? 0.42 : 0.24;
    grad.addColorStop(0, `rgba(254, 240, 138, ${pulse})`);
    grad.addColorStop(0.55, `rgba(125, 211, 252, ${pulse * 0.52})`);
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx + coneLen, ly + 42);
    ctx.lineTo(lx + coneLen * 0.72, ly + coneLen * 0.78);
    ctx.closePath();
    ctx.fill();

    // Spinning propeller behind hull
    if (prop && prop.complete && prop.naturalWidth > 0) {
      const pw = Math.round(prop.naturalWidth * 0.62);
      const ph = Math.round(prop.naturalHeight * 0.62);
      ctx.drawImage(prop, -hullW * 0.50 - pw * 0.45, hullH * 0.08 - ph * 0.5, pw, ph);
    }

    // Submarine hull
    if (hull && hull.complete && hull.naturalWidth > 0) {
      ctx.drawImage(hull, -hullW * 0.5, -hullH * 0.5, hullW, hullH);
    } else {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.ellipse(0, 0, 62, 36, 0, 0, Math.PI * 2); ctx.fill();
    }

    // Camera-flash shimmer on tourist scan
    if (sub.flashT > 0) {
      const fa = clamp(sub.flashT / 0.45, 0, 1);
      ctx.fillStyle = `rgba(255, 251, 235, ${(fa * 0.72).toFixed(2)})`;
      ctx.beginPath(); ctx.arc(hullW * 0.08, -hullH * 0.04, 24 + (1 - fa) * 32, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // Clean floating status pill above submarine
    ctx.save();
    const isEco = !!window.FishEconomy?.active?.();
    const pillText = isEco
      ? `🚢 Điểm bể: ${sub.appeal} · +${sub.totalEarned} xu`
      : `🚢 Tàu Ngầm · Điểm bể: ${sub.appeal}`;
    ctx.font = 'bold 12px system-ui, sans-serif';
    const tw = Math.ceil(ctx.measureText(pillText).width) + 22;
    const px = sub.x - tw * 0.5, py = sub.y - hullH * 0.5 - 28;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(px, py, tw, 24, 12);
    else ctx.rect(px, py, tw, 24);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillText, sub.x, py + 12);
    ctx.restore();
  }
  window.FunEvents?.renderWorld?.(ctx);

  // 4. Unified Raid HP Bar + Enrage / Shark Lock-On Reticle + Bleed/Ink markers
  for (const f of world.fishes) {
    if (f.eventBleed > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(f.x, f.y, 26, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if (f.inkBlind > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.beginPath(); ctx.arc(f.x, f.y - 16, 12, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (key === 'rescue_drifter' && f.uid === eventState.rescueUid) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.arc(f.x, f.y, 32 + Math.sin(eventState.elapsed * 7) * 4, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#bae6fd';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`🆘 CỨU CÁ LẠC! (${Math.max(0, Math.ceil(eventState.timer))}s)`, f.x, f.y - 38);
      ctx.restore();
    }
  }
  if (isRaidEvent(key) && eventState.actors.length) {
    const iconMap = {
      boss_kraken: '🐙', boss_angler: '🏮', boss_shark: '🦈',
      boss_judge: '⚖️', boss_naga: '🐍', boss_witch: '🧙',
      boss_dragon_rider: '🔥', mushroom_plague: '🍄'
    };
    const secLeft = Math.max(0, Math.ceil(eventState.timer));
    const urgent = secLeft <= 10;
    for (const b of eventState.actors) {
      if (!b || b.hp <= 0) continue;
      if (b.enraged) {
        ctx.save();
        ctx.strokeStyle = `rgba(239, 68, 68, ${(0.35 + 0.25 * Math.sin(eventState.elapsed * 9)).toFixed(2)})`;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(b.x, b.y, 125 + Math.sin(eventState.elapsed * 8) * 10, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      if (b.subKind === 'shark' && b.chargeWindup > 0) {
        const target = world.fishes.find(f => f.uid === b.lockTargetUid) || null;
        if (target) {
          ctx.save();
          ctx.setLineDash([10, 8]);
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
          ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(target.x, target.y); ctx.stroke();
          ctx.setLineDash([]);
          ctx.beginPath(); ctx.arc(target.x, target.y, 28, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
      }
      if (b.subKind === 'kraken' && Array.isArray(b.grabTargetUids) && b.grabTargetUids.length) {
        for (const gid of b.grabTargetUids) {
          const target = world.fishes.find(f => f.uid === gid) || null;
          if (!target) continue;
          const mx = (b.x + target.x) * 0.5 + Math.sin(eventState.elapsed * 9 + gid) * 24;
          const my = (b.y + target.y) * 0.5 + Math.cos(eventState.elapsed * 8 + gid) * 20;
          ctx.save();
          ctx.strokeStyle = 'rgba(217, 70, 239, 0.85)';
          ctx.lineWidth = 6;
          ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.quadraticCurveTo(mx, my, target.x, target.y); ctx.stroke();
          ctx.strokeStyle = '#f43f5e';
          ctx.lineWidth = 2.8;
          ctx.beginPath(); ctx.arc(target.x, target.y, 26 + Math.sin(eventState.elapsed * 12) * 3, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#fbcfe8';
          ctx.font = 'bold 12px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`🐙 SIẾT ${Math.max(0, b.grabTimer).toFixed(1)}s`, target.x, target.y - 34);
          ctx.restore();
        }
      }
      if (b.subKind === 'judge' && b.judgeTargetUid) {
        const target = world.fishes.find(f => f.uid === b.judgeTargetUid) || null;
        if (target) {
          ctx.save();
          ctx.setLineDash([8, 6]);
          ctx.strokeStyle = 'rgba(192, 132, 252, 0.88)';
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(target.x, target.y); ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(target.x, target.y, 32 + Math.sin(eventState.elapsed * 12) * 4, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#fca5a5';
          ctx.font = 'bold 13px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`⚖️ TRẢM ${Math.max(0, b.judgeTimer).toFixed(1)}s`, target.x, target.y - 38);
          ctx.restore();
        }
      }
      const isMush = b.kind === 'mushroom';
      const bw = isMush ? 190 : 266, bh = isMush ? 13 : 16;
      const bx = b.x - bw / 2, by = b.y - (b.kind === 'mimic' || isMush ? 132 : 172);
      const ratio = clamp(b.hp / Math.max(1, b.maxHp), 0, 1);
      const icon = key === 'treasure_mimic' ? (b.chestPhase === 'mimic' ? '😈' : '📦') : (iconMap[key] || '👹');
      ctx.save();
      ctx.fillStyle = urgent ? 'rgba(48, 10, 18, 0.92)' : 'rgba(8, 12, 24, 0.88)';
      ctx.strokeStyle = b.enraged || urgent ? '#ef4444' : (isMush ? '#a3e635' : '#fbbf24');
      ctx.lineWidth = b.enraged || urgent ? 2.5 : 2;
      ctx.beginPath();
      ctx.roundRect(bx - 6, by - 28, bw + 12, bh + 34, 10);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = b.enraged ? '#fca5a5' : (isMush ? '#bef264' : '#fde047');
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const tag = b.enraged ? '💢 ' : '';
      const casTag = !isMush && eventState.casualties > 0 ? ` · 💀${eventState.casualties}` : '';
      ctx.fillText(`${tag}${icon} ${b.name.toUpperCase()} · ${Math.ceil(b.hp)}/${b.maxHp} · ⏳${secLeft}s${casTag}`, b.x, by - 10);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(bx, by, bw, bh);
      const hpG = ctx.createLinearGradient(bx, by, bx + bw, by);
      hpG.addColorStop(0, key === 'treasure_mimic' && b.chestPhase !== 'mimic' ? '#f59e0b' : (isMush ? '#65a30d' : '#e11d48'));
      hpG.addColorStop(1, b.enraged ? '#ef4444' : (key === 'treasure_mimic' && b.chestPhase !== 'mimic' ? '#fde047' : (isMush ? '#a3e635' : '#f97316')));
      ctx.fillStyle = hpG;
      ctx.fillRect(bx, by, bw * ratio, bh);
      ctx.restore();
    }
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
window.applyRaidHitToActor = applyRaidHitToActor;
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
