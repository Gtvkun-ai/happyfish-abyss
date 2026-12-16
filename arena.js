'use strict';

// ============================================================================
// HappyFish Abyss — 1v1 PvP Arena Duel & Persistent Hall of Fame / Graveyard
// Saves Hall of Fame & fallen viewer champions across sessions via localStorage
// and runs dramatic spectator 1v1 duels with free audience cheering (chat 1 / 2)!
// ============================================================================

const LIVE_STORE_KEY = 'happyfish_abyss_live_v1';

const hallOfFame = new Map(); // ownerLower -> { owner, bestLevel, totalKills, bossMvps, duelWins, coins, updatedAt }

const duelState = {
  active: false,
  timer: 0,
  maxTimer: 18,
  x: 1300,
  y: 720,
  radius: 270,
  redUid: null,
  blueUid: null,
  redCheers: 0,
  blueCheers: 0,
  lastEndAt: -999,
  sparks: [], // { x0, y0, x1, y1, color, life, maxLife }
  tourney: null, // { playerUid, round (1..3), nextRoundDelay, earnedCoins, cx, cy }
};
world.duelState = duelState;

const KING_ROUNDS = [
  { round: 1, title: 'VÒNG 1/3 · KHIÊU CHIẾN', npcTitle: '⚓ Võ sĩ của Captain Finn', powerMul: 0.86, reward: 120, exp: 80, lvMin: 2 },
  { round: 2, title: 'VÒNG 2/3 · BÁN KẾT',     npcTitle: '🏁 Chiến thần của Atlas',    powerMul: 1.00, reward: 250, exp: 120, lvMin: 3 },
  { round: 3, title: '👑 CHUNG KẾT NGÔI VƯƠNG', npcTitle: '👑 Đương Kim Vua Cá Orion',  powerMul: 1.13, reward: 600, exp: 250, lvMin: 4 },
];

function cleanupArenaNpcs() {
  for (let i = world.fishes.length - 1; i >= 0; i--) {
    if (world.fishes[i]?.isArenaNpc) world.fishes.splice(i, 1);
  }
}

function spawnKingNpcChallenger(playerFish, roundDef) {
  cleanupArenaNpcs();
  const fighterIds = Object.keys(SPECIES).map(Number).filter(id => ['predator', 'fighter'].includes(SPECIES[id]?.profile?.group));
  const pool = fighterIds.length ? fighterIds : Object.keys(SPECIES).map(Number);
  const eligible = pool.filter(id => !window.FishEconomy?.active?.() || FishEconomy.canAdd(id));
  if (!eligible.length) return null;
  const pickId = eligible[Math.floor(Math.random() * eligible.length)];
  const npc = spawnFish(pickId, undefined, undefined, 1, false, null, null, true);
  if (!npc) return null;
  npc.isArenaNpc = true;
  npc.ownerName = roundDef.npcTitle;
  npc.name = roundDef.npcTitle;
  npc.level = Math.max(roundDef.lvMin, Math.min(5, (playerFish.level || 1) + (roundDef.round === 3 ? 1 : 0)));
  const pHp = Math.max(85, playerFish.maxHp || 120);
  const pAtk = (playerFish.p?.atk || 14) * (playerFish.growth || 1) * (playerFish.genes?.sizeGene || 1) * (window.getEvoTier ? getEvoTier(playerFish.level || 1).dmgMul : 1);
  npc.maxHp = Math.round(pHp * roundDef.powerMul * (0.94 + Math.random() * 0.12));
  npc.hp = npc.maxHp;
  npc.growth = clamp((playerFish.growth || 1) * (0.95 + roundDef.round * 0.05), 0.9, 1.35);
  npc.genes.sizeGene = clamp((playerFish.genes?.sizeGene || 1) * (0.96 + roundDef.round * 0.04), 0.9, 1.3);
  npc.genes.speedGene = clamp(1.0 + roundDef.round * 0.08, 1.0, 1.3);
  npc.p = { ...npc.p, atk: Math.max(8, Math.round((pAtk * roundDef.powerMul) / Math.max(0.8, npc.growth * npc.genes.sizeGene * (window.getEvoTier ? getEvoTier(npc.level).dmgMul : 1)))) };
  npc.stamina = 100;
  npc.exhausted = false;
  npc.wounded = false;
  if (roundDef.round === 3) npc.kingCrown = true;
  return npc;
}

function launchKingRound(tourney, entryFee = 0) {
  const playerFish = world.fishes.find(f => f.uid === tourney.playerUid);
  if (!playerFish || playerFish.onDryRock || window.isRaidEvent?.()) {
    cleanupArenaNpcs();
    duelState.tourney = null;
    return false;
  }
  const roundDef = KING_ROUNDS[tourney.round - 1];
  const npc = spawnKingNpcChallenger(playerFish, roundDef);
  if (!npc) {
    addPopup(world.cam.x, WATER_TOP + 52, '⚠️ Bể không đủ chỗ cho đối thủ Ngôi Vương!', '#fbbf24');
    duelState.tourney = null;
    return false;
  }
  if (entryFee && !FishEconomy.spend(entryFee, 'Đăng ký Giải Ngôi Vương Vua Cá')) {
    cleanupArenaNpcs();
    duelState.tourney = null;
    return false;
  }
  const cx = tourney.cx, cy = tourney.cy;
  duelState.active = true;
  duelState.timer = 22;
  duelState.x = cx;
  duelState.y = cy;
  duelState.redUid = playerFish.uid;
  duelState.blueUid = npc.uid;
  duelState.redCheers = 0;
  duelState.blueCheers = 0;
  duelState.sparks = [];

  // Round 1 full HP; subsequent rounds recover 40% maxHp so endurance matters!
  playerFish.hp = tourney.round === 1 ? playerFish.maxHp : Math.min(playerFish.maxHp, Math.max(playerFish.hp, playerFish.maxHp * 0.45) + playerFish.maxHp * 0.40);
  playerFish.stamina = 100; playerFish.exhausted = false; playerFish.wounded = false; playerFish.ichTimer = 0; playerFish.venomTimer = 0; playerFish.duelStun = 0;
  const rp = nearestFree(cx - 145, cy, fishRadius(playerFish));
  const bp = nearestFree(cx + 145, cy, fishRadius(npc));
  playerFish.x = rp.x; playerFish.y = rp.y; playerFish.vx = 45; playerFish.vy = 0; playerFish.facing = 1;
  npc.x = bp.x; npc.y = bp.y; npc.vx = -45; npc.vy = 0; npc.facing = -1;

  world.cam.x = cx; world.cam.y = cy;
  if (typeof clampCamera === 'function') clampCamera();
  world.shake = 8;
  world.shockwaves.push({ x: cx, y: cy, r: 24, maxR: duelState.radius, life: 0.85, maxLife: 0.85, color: '#fde047' });
  soundEffect('alert');
  addPopup(cx, cy - 165, `${roundDef.title}: ${playerFish.name} VS ${roundDef.npcTitle}!`, '#fde047');
  addLog(`👑 <b>${roundDef.title}:</b> <b>${playerFish.name}</b> (Lv.${playerFish.level || 1}) đối đầu <b>${roundDef.npcTitle}</b>!`, 'kill');
  return true;
}

function startKingTournament(playerUid = null) {
  if (duelState.active || duelState.tourney) {
    addPopup(world.cam.x, WATER_TOP + 52, '⚠️ Võ đài đang diễn ra trận đấu!', '#fbbf24');
    return false;
  }
  if (window.isRaidEvent?.() || window.isMajorDangerEvent?.()) {
    addPopup(world.cam.x, WATER_TOP + 52, '⚠️ Đang có biến cố lớn, hãy thử lại sau!', '#fbbf24');
    return false;
  }
  const pool = world.fishes.filter(f => !f.isBoss && !f.isArenaNpc && !f.onDryRock && !f.postSpawn && !isCrawler(f));
  const chosen = (playerUid ? pool.find(f => f.uid === Number(playerUid)) : null)
    || pool.sort((a, b) => ((b.level || 1) * 100 + b.maxHp) - ((a.level || 1) * 100 + a.maxHp))[0];
  if (!chosen) {
    addPopup(world.cam.x, WATER_TOP + 52, '⚠️ Không tìm thấy cá võ sĩ hợp lệ trong bể!', '#fbbf24');
    return false;
  }
  const entryFee = window.FishEconomy?.active?.() ? 150 : 0;
  if (entryFee && (!FishEconomy.ready() || FishEconomy.isVisiting?.() || FishEconomy.account().cash < entryFee)) {
    addPopup(world.cam.x, WATER_TOP + 52, '⚠️ Không thể đăng ký Ngôi Vương lúc này (phí 150 xu).', '#fbbf24');
    return false;
  }
  const cx = clamp(world.cam.x || world.w * 0.5, 420, world.w - 420);
  const cy = clamp(world.h * 0.48, WATER_TOP + 260, world.h - SAND_H - 290);
  duelState.tourney = { playerUid: chosen.uid, round: 1, nextRoundDelay: 0, earnedCoins: 0, cx, cy };
  return launchKingRound(duelState.tourney, entryFee);
}

// ----------------------------------------------------------------------------
// 1. Persistent Storage (localStorage: Hall of Fame + Revive Graveyard)
// ----------------------------------------------------------------------------
function loadLivePersistence(graveyardMap) {
  try {
    if (typeof localStorage === 'undefined') return;
    const raw = localStorage.getItem(LIVE_STORE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (Array.isArray(data.hall)) {
      hallOfFame.clear();
      for (const row of data.hall) {
        if (row && row.owner) hallOfFame.set(row.owner.toLowerCase(), row);
      }
    }
    if (graveyardMap && Array.isArray(data.graveyard)) {
      graveyardMap.clear();
      for (const [k, v] of data.graveyard) {
        if (k && v && v.speciesId) graveyardMap.set(k, v);
      }
    }
  } catch (_) {}
}

let lastSaveTs = 0;
function saveLivePersistence(graveyardMap, force = false) {
  try {
    if (typeof localStorage === 'undefined') return;
    const now = Date.now();
    if (!force && now - lastSaveTs < 4000) return;
    lastSaveTs = now;
    const hallArr = [...hallOfFame.values()]
      .sort((a, b) => (b.duelWins * 160 + b.bossMvps * 220 + b.totalKills * 80 + b.bestLevel * 90 + b.coins) - (a.duelWins * 160 + a.bossMvps * 220 + a.totalKills * 80 + a.bestLevel * 90 + a.coins))
      .slice(0, 35);
    const graveArr = graveyardMap ? [...graveyardMap.entries()].slice(-40) : [];
    localStorage.setItem(LIVE_STORE_KEY, JSON.stringify({ v: 1, hall: hallArr, graveyard: graveArr, savedAt: now }));
  } catch (_) {}
}

function recordHallOfFame(owner, delta = {}) {
  if (!owner) return;
  const key = owner.toLowerCase();
  const cur = hallOfFame.get(key) || { owner, bestLevel: 1, totalKills: 0, bossMvps: 0, duelWins: 0, coins: 0, updatedAt: Date.now() };
  cur.owner = owner;
  if (delta.level && delta.level > cur.bestLevel) cur.bestLevel = delta.level;
  if (delta.kills) cur.totalKills += delta.kills;
  if (delta.bossMvps) cur.bossMvps += delta.bossMvps;
  if (delta.duelWins) cur.duelWins += delta.duelWins;
  if (delta.coins) cur.coins += delta.coins;
  cur.updatedAt = Date.now();
  hallOfFame.set(key, cur);
  saveLivePersistence(window.liveState?.graveyard || null, false);
}

function getTopHallOfFame(limit = 3) {
  return [...hallOfFame.values()]
    .sort((a, b) => (b.duelWins * 160 + b.bossMvps * 220 + b.totalKills * 80 + b.bestLevel * 90 + b.coins) - (a.duelWins * 160 + a.bossMvps * 220 + a.totalKills * 80 + a.bestLevel * 90 + a.coins))
    .slice(0, limit);
}

function clearLivePersistence() {
  hallOfFame.clear();
  window.liveState?.graveyard?.clear();
  try { localStorage.removeItem(LIVE_STORE_KEY); } catch (_) {}
  addLog('🗑️ Đã xoá Bảng Vàng lưu trữ và Nghĩa trang Hồi Sinh mùa cũ.', 'env');
}

// ----------------------------------------------------------------------------
// 2. 1v1 PvP Colosseum Arena Duel
// ----------------------------------------------------------------------------
function pickDuelFighters(challengerOwner = null) {
  const pool = world.fishes.filter(f => !f.onDryRock && !f.postSpawn && !isCrawler(f));
  if (pool.length < 2) return null;

  const rankScore = f => (f.ownerName ? 500 : 0) + (f.isBoss ? 250 : 0) + (f.level || 1) * 90 + f.kills * 70 + (f.p.group === 'predator' ? 140 : (f.p.group === 'fighter' ? 100 : 20));
  const sorted = [...pool].sort((a, b) => rankScore(b) - rankScore(a));

  let red = null;
  if (challengerOwner) {
    const key = challengerOwner.toLowerCase();
    red = sorted.find(f => f.ownerName && f.ownerName.toLowerCase() === key) || null;
  }
  if (!red) red = sorted[0];

  // Prefer an opponent with a different owner (or the 2nd strongest fish)
  const blue = sorted.find(f => f.uid !== red.uid && (!red.ownerName || !f.ownerName || f.ownerName.toLowerCase() !== red.ownerName.toLowerCase()))
    || sorted.find(f => f.uid !== red.uid);
  if (!blue) return null;
  return [red, blue];
}

function startArenaDuel(challengerOwner = null) {
  if (duelState.active) return false;
  if (window.isRaidEvent?.()) {
    addPopup(world.cam.x, WATER_TOP + 52, '⚠️ Đang đánh Boss Raid, thử lại sau!', '#fbbf24');
    return false;
  }
  const pair = pickDuelFighters(challengerOwner);
  if (!pair) {
    addPopup(world.cam.x, WATER_TOP + 52, '⚠️ Cần ít nhất 2 con cá để mở Kèo Solo 1v1!', '#fbbf24');
    return false;
  }
  const [red, blue] = pair;
  const cx = clamp(world.cam.x || world.w * 0.5, 420, world.w - 420);
  const cy = clamp(world.h * 0.48, WATER_TOP + 260, world.h - SAND_H - 290);

  duelState.active = true;
  duelState.timer = duelState.maxTimer;
  duelState.x = cx;
  duelState.y = cy;
  duelState.redUid = red.uid;
  duelState.blueUid = blue.uid;
  duelState.redCheers = 0;
  duelState.blueCheers = 0;
  duelState.sparks = [];

  // Fair full-HP start + bring both fighters to opposite sides of the Colosseum Ring!
  red.hp = red.maxHp; red.stamina = 100; red.exhausted = false; red.wounded = false; red.ichTimer = 0; red.venomTimer = 0;
  blue.hp = blue.maxHp; blue.stamina = 100; blue.exhausted = false; blue.wounded = false; blue.ichTimer = 0; blue.venomTimer = 0;
  const rp = nearestFree(cx - 145, cy, fishRadius(red));
  const bp = nearestFree(cx + 145, cy, fishRadius(blue));
  red.x = rp.x; red.y = rp.y; red.vx = 40; red.vy = 0; red.facing = 1;
  blue.x = bp.x; blue.y = bp.y; blue.vx = -40; blue.vy = 0; blue.facing = -1;

  world.shake = 7;
  world.shockwaves.push({ x: cx, y: cy, r: 24, maxR: duelState.radius, life: 0.75, maxLife: 0.75, color: '#fbbf24' });
  soundEffect('alert');

  const rName = red.ownerName || red.p.vi;
  const bName = blue.ownerName || blue.p.vi;
  addPopup(cx, cy - 160, `⚔️ SOLO 1v1: ${rName} VS ${bName}!`, '#fde047');
  addLog(`⚔️ <b>ĐẤU TRƯỜNG SOLO 1v1:</b> 🔴 <b>${rName}</b> (Lv.${red.level || 1}) vs 🔵 <b>${bName}</b> (Lv.${blue.level || 1})! Gõ <b>1</b> hoặc <b>2</b> cổ vũ!`, 'kill');
  const mt = document.getElementById('moreTools');
  if (mt && mt.open) mt.open = false;
  window.onLiveDuelStart?.(red, blue);
  return true;
}

function getDuelOpponent(f) {
  if (!duelState.active || !f) return null;
  if (f.uid === duelState.redUid) return world.fishes.find(o => o.uid === duelState.blueUid) || null;
  if (f.uid === duelState.blueUid) return world.fishes.find(o => o.uid === duelState.redUid) || null;
  return null;
}

function finishArenaDuel(winner, loser, reason = 'KO') {
  if (!duelState.active) return;
  duelState.active = false;
  duelState.redUid = null;
  duelState.blueUid = null;
  duelState.lastEndAt = world.timeSec;

  // King of the Ocean 3-round NPC tournament settlement!
  if (duelState.tourney) {
    const tr = duelState.tourney;
    const roundDef = KING_ROUNDS[tr.round - 1];
    const playerWon = winner && winner.uid === tr.playerUid;
    cleanupArenaNpcs();
    const playerFish = world.fishes.find(f => f.uid === tr.playerUid);

    if (playerWon && playerFish) {
      tr.earnedCoins += roundDef.reward;
      playerFish.duelWins = (playerFish.duelWins || 0) + 1;
      playerFish.kills = (playerFish.kills || 0) + 1;
      window.grantFishExp?.(playerFish, roundDef.exp);
      if (window.FishEconomy?.active?.()) FishEconomy.credit(roundDef.reward, `Thắng ${roundDef.title}`);
      world.shockwaves.push({ x: playerFish.x, y: playerFish.y, r: 18, maxR: 210, life: 0.85, maxLife: 0.85, color: '#fde047' });

      if (tr.round < 3) {
        tr.round++;
        tr.nextRoundDelay = 2.4;
        addPopup(playerFish.x, playerFish.y - 46, `🏆 THẮNG VÒNG ${tr.round - 1}/3! +${roundDef.reward} xu`, '#fde047');
        addLog(`🏆 <b>${playerFish.name}</b> hạ gục <b>${roundDef.npcTitle}</b> (+${roundDef.reward} xu · +${roundDef.exp} EXP)! Chuẩn bị vào <b>${KING_ROUNDS[tr.round - 1].title}</b>...`, 'birth');
        soundEffect('victory', playerFish.x, playerFish.y);
      } else {
        // CROWNED KING OF THE OCEAN!
        for (const f of world.fishes) if (f.kingCrown) f.kingCrown = false;
        playerFish.kingCrown = true;
        playerFish.hp = playerFish.maxHp;
        if (window.FishEconomy?.active?.()) {
          FishEconomy.addTreasure?.('chest', 1);
          FishEconomy.save?.();
        }
        addPopup(playerFish.x, playerFish.y - 54, `👑 ĐĂNG QUANG VUA CÁ! +${roundDef.reward} xu + Rương`, '#fde047');
        addLog(`👑 <b>TÂN VUA CÁ ĐẠI DƯƠNG!</b> <b>${playerFish.name}</b> toàn thắng 3 vòng Giải Ngôi Vương — thưởng tổng <b>${tr.earnedCoins} xu</b> + <b>📦 1 Rương Kho Báu</b> &amp; Vương Miện Vàng!`, 'birth');
        soundEffect('victory', playerFish.x, playerFish.y);
        duelState.tourney = null;
      }
    } else {
      if (playerFish) {
        playerFish.hp = Math.max(playerFish.maxHp * 0.35, playerFish.hp);
        addPopup(playerFish.x, playerFish.y - 38, `💫 DỪNG BƯỚC TẠI VÒNG ${tr.round}/3`, '#fda4af');
      }
      addLog(`⚔️ <b>Giải Ngôi Vương kết thúc:</b> Chiến thần của bạn dừng bước trước <b>${roundDef.npcTitle}</b> (${reason}). Tổng thưởng đã nhận: <b>${tr.earnedCoins} xu</b>.`, 'env');
      soundEffect('alert');
      duelState.tourney = null;
    }
    return;
  }

  if (duelState.npcDuel) {
    const nd = duelState.npcDuel;
    duelState.npcDuel = null;
    const playerWon = winner && winner.uid === nd.playerUid;
    cleanupArenaNpcs();
    const playerFish = world.fishes.find(f => f.uid === nd.playerUid);
    if (playerWon && playerFish) {
      playerFish.hp = playerFish.maxHp;
      playerFish.duelWins = (playerFish.duelWins || 0) + 1;
      if (nd.friendly) {
        window.grantFishExp?.(playerFish, 30);
        addPopup(playerFish.x, playerFish.y - 44, `🎉 THẮNG GIAO HỮU ${nd.npcName.toUpperCase()}!`, '#6ee7b7');
        addLog(`🎉 <b>Thắng giao hữu PvP với ${nd.npcName}!</b> <b>${playerFish.name}</b> đã hạ đẹp <b>${nd.champLabel || 'đối thủ'}</b> (+30 EXP tập luyện)!`, 'birth');
      } else {
        window.grantFishExp?.(playerFish, 120);
        if (window.FishEconomy?.active?.()) FishEconomy.credit(nd.reward, `Thắng thách đấu ${nd.npcName}`);
        const s = window.Civilization?.state?.();
        if (s && nd.npcId) s.rep[nd.npcId] = Math.min(100, (s.rep[nd.npcId] || 0) + 4);
        addPopup(playerFish.x, playerFish.y - 44, `🏆 THẮNG ${nd.npcName.toUpperCase()}! +${nd.reward} xu`, '#fde047');
        addLog(`🏆 <b>Thắng thách đấu ${nd.npcName}!</b> <b>${playerFish.name}</b> nhận <b>+${nd.reward} xu</b>, <b>+120 EXP</b> &amp; <b>+4 Danh tiếng</b>!`, 'birth');
      }
      soundEffect('victory', playerFish.x, playerFish.y);
      window.FishEconomy?.save?.();
    } else {
      if (playerFish) {
        playerFish.hp = nd.friendly ? playerFish.maxHp : Math.max(playerFish.maxHp * 0.35, playerFish.hp);
        addPopup(playerFish.x, playerFish.y - 36, nd.friendly ? `🤝 GIAO HỮU THUA ${nd.npcName}!` : `💫 THUA ${nd.npcName}!`, '#fda4af');
      }
      addLog(nd.friendly ? `🤝 <b>Giao hữu PvP với ${nd.npcName}:</b> thua sát nút (${reason}) — cả hai cá đều nguyên vẹn!` : `⚔️ <b>Thua kèo thách đấu ${nd.npcName}</b> (${reason}). Cá của bạn vẫn an toàn!`, 'env');
      soundEffect('alert');
    }
    return;
  }

  if (winner) {
    winner.hp = winner.maxHp;
    winner.kills++;
    winner.duelWins = (winner.duelWins || 0) + 1;
    window.grantFishExp?.(winner, 120);
    if (winner.ownerName) recordHallOfFame(winner.ownerName, { duelWins: 1, kills: 1, level: winner.level || 1 });
    world.shockwaves.push({ x: winner.x, y: winner.y, r: 16, maxR: 190, life: 0.75, maxLife: 0.75, color: '#fde047' });
    addPopup(winner.x, winner.y - 44, `🏆 THẮNG SOLO! +120 EXP`, '#fde047');
  }
  if (loser) {
    // Non-lethal KO so viewers don't permanently lose their champion in a friendly Arena Duel!
    loser.hp = Math.max(loser.maxHp * 0.32, loser.hp);
    loser.vx = (loser.x >= duelState.x ? 1 : -1) * 180;
    addPopup(loser.x, loser.y - 34, '💫 K.O!', '#fda4af');
  }
  soundEffect('victory', winner ? winner.x : duelState.x, winner ? winner.y : duelState.y);
  const wLbl = winner ? (winner.ownerName || winner.p.vi) : 'Hoà';
  const lLbl = loser ? (loser.ownerName || loser.p.vi) : '';
  addLog(`🏆 <b>KẾT QUẢ SOLO 1v1 (${reason}):</b> <b>${wLbl}</b> đánh bại <b>${lLbl}</b> (+120 EXP)!`, 'birth');
  window.onLiveDuelEnd?.(winner, loser, reason);
  saveLivePersistence(window.liveState?.graveyard || null, true);
}

// Called from ai.js combat bite when mode === 'duel'; returns true to intercept lethal damage cleanly
function handleDuelHit(attacker, target, dmg) {
  if (!duelState.active) return false;
  const isPair = (attacker.uid === duelState.redUid && target.uid === duelState.blueUid) ||
                 (attacker.uid === duelState.blueUid && target.uid === duelState.redUid);
  if (!isPair) return false;

  // 1. Dodge check (scaled by speedGene + agileDodge trait!)
  const spdBonus = Math.max(0, ((target.genes?.speedGene || 1) - 0.9) * 0.25);
  const dodgeChance = clamp(0.14 + spdBonus + (hasTrait(target, 'agileDodge') ? 0.14 : 0), 0.12, 0.36);
  if ((target.duelStun || 0) <= 0 && Math.random() < dodgeChance) {
    const side = Math.random() < 0.5 ? 1 : -1;
    target.vx = (target.x >= attacker.x ? 1 : -1) * 190;
    target.vy = side * 145;
    addPopup(target.x, target.y - 26, '💨 NÉ ĐÒN!', '#67e8f9');
    soundEffect('splash', target.x, target.y);
    // 35% Counter-strike chance right after a clean dodge!
    if (Math.random() < 0.35) {
      const cDmg = Math.max(4, Math.round(dmg * 0.65));
      attacker.hp = Math.max(attacker.maxHp * 0.17, attacker.hp - cDmg);
      attacker.vx = (attacker.x >= target.x ? 1 : -1) * 180;
      addPopup(attacker.x, attacker.y - 32, `⚡ PHẢN ĐÒN -${cDmg}!`, '#38bdf8');
      world.shockwaves.push({ x: attacker.x, y: attacker.y, r: 10, maxR: 62, life: 0.32, maxLife: 0.32, color: '#38bdf8' });
    }
    return true;
  }

  // 2. Crit & Stun & Knockback!
  const critChance = clamp(0.18 + ((attacker.level || 1) - 1) * 0.04, 0.18, 0.34);
  const isCrit = Math.random() < critChance;
  const finalDmg = isCrit ? dmg * 1.6 : dmg;
  const dx = target.x - attacker.x, dy = target.y - attacker.y, len = Math.max(1, Math.hypot(dx, dy));
  const kb = isCrit ? 290 : 195;
  target.vx = (dx / len) * kb;
  target.vy = (dy / len) * kb * 0.55 - 24;
  target.hitFlash = 0.25;

  const stunChance = isCrit ? 0.48 : 0.20;
  let stunned = false;
  if ((target.duelStun || 0) <= 0 && Math.random() < stunChance) {
    target.duelStun = isCrit ? 1.35 : 0.95;
    stunned = true;
  }

  target.hp -= finalDmg;
  if (isCrit) {
    world.shake = Math.max(world.shake || 0, 5.5);
    world.shockwaves.push({ x: target.x, y: target.y, r: 12, maxR: 88, life: 0.38, maxLife: 0.38, color: '#f43f5e' });
    addPopup(target.x, target.y - 30, stunned ? `🔥 CHÍ MẠNG -${Math.round(finalDmg)} · ⚡ CHOÁNG!` : `🔥 CHÍ MẠNG -${Math.round(finalDmg)}!`, '#fb7185');
  } else if (stunned) {
    world.shockwaves.push({ x: target.x, y: target.y, r: 10, maxR: 68, life: 0.34, maxLife: 0.34, color: '#facc15' });
    addPopup(target.x, target.y - 26, `⚡ CHOÁNG! -${Math.round(finalDmg)}`, '#facc15');
  } else {
    addPopup(target.x, target.y - 22, `💥 -${Math.round(finalDmg)}`, '#fde047');
  }

  if (target.hp <= target.maxHp * 0.16) {
    target.duelStun = 0;
    finishArenaDuel(attacker, target, 'K.O');
  }
  return true;
}

function cheerDuelSide(side, owner = '@Viewer') {
  if (!duelState.active) return false;
  const uid = side === 'red' ? duelState.redUid : duelState.blueUid;
  const f = world.fishes.find(x => x.uid === uid);
  if (!f) return false;
  if (side === 'red') duelState.redCheers++;
  else duelState.blueCheers++;

  f.hp = Math.min(f.maxHp, f.hp + Math.max(6, f.maxHp * 0.06));
  f.buffTimer = Math.max(f.buffTimer || 0, 3.5);
  const col = side === 'red' ? '#f43f5e' : '#38bdf8';
  const x0 = clamp(duelState.x + (side === 'red' ? -360 : 360), 60, world.w - 60);
  const y0 = world.h - 24;
  duelState.sparks.push({ x0, y0, x1: f.x, y1: f.y, color: col, life: 0.42, maxLife: 0.42 });
  addPopup(f.x, f.y - 34, `${side === 'red' ? '🔴' : '🔵'} +6% HP (${owner})`, col);
  return true;
}

function updateArenaDuel(dt) {
  for (let i = duelState.sparks.length - 1; i >= 0; i--) {
    duelState.sparks[i].life -= dt;
    if (duelState.sparks[i].life <= 0) duelState.sparks.splice(i, 1);
  }
  if (!duelState.active) {
    if (duelState.tourney && duelState.tourney.nextRoundDelay > 0) {
      if (window.isRaidEvent?.()) {
        cleanupArenaNpcs();
        duelState.tourney = null;
        return;
      }
      duelState.tourney.nextRoundDelay -= dt;
      if (duelState.tourney.nextRoundDelay <= 0) {
        launchKingRound(duelState.tourney);
      }
    }
    return;
  }
  if (window.isRaidEvent?.()) {
    duelState.active = false;
    duelState.redUid = duelState.blueUid = null;
    cleanupArenaNpcs();
    duelState.tourney = null;
    return;
  }
  const red = world.fishes.find(f => f.uid === duelState.redUid);
  const blue = world.fishes.find(f => f.uid === duelState.blueUid);
  if (!red || !blue) {
    finishArenaDuel(red || blue, null, 'Rời sân');
    return;
  }

  duelState.timer -= dt;
  // Softly keep both duelists inside the Arena Ring (without rubber-banding) and nudge spectators outward!
  for (const f of world.fishes) {
    const dx = f.x - duelState.x, dy = f.y - duelState.y, d = Math.hypot(dx, dy) || 1;
    if (f.uid === duelState.redUid || f.uid === duelState.blueUid) {
      if ((f.duelStun || 0) > 0) {
        f.duelStun = Math.max(0, f.duelStun - dt);
        f.vx *= Math.max(0, 1 - dt * 3.5);
        f.vy *= Math.max(0, 1 - dt * 3.5);
        f.biteCd = Math.max(f.biteCd || 0, 0.25);
      }
      if (d > duelState.radius - 26) {
        const pull = Math.min(1, (d - (duelState.radius - 26)) / 60);
        f.x -= (dx / d) * pull * 80 * dt;
        f.y -= (dy / d) * pull * 80 * dt;
      }
    } else if (!f.onDryRock && d < duelState.radius + 32) {
      f.vx += (dx / d) * 120 * dt;
      f.vy += (dy / d) * 120 * dt;
    }
  }

  if (duelState.timer <= 0) {
    const rPct = red.hp / Math.max(1, red.maxHp);
    const bPct = blue.hp / Math.max(1, blue.maxHp);
    if (rPct >= bPct) finishArenaDuel(red, blue, 'Hết giờ');
    else finishArenaDuel(blue, red, 'Hết giờ');
  }
}

function renderArenaDuel(ctx) {
  // Cheer sparks
  for (const sp of duelState.sparks) {
    const a = clamp(sp.life / sp.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = sp.color;
    ctx.lineWidth = 6 * a;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sp.x0, sp.y0); ctx.lineTo(sp.x1, sp.y1); ctx.stroke();
    ctx.restore();
  }
  // Persistent Golden Crown floating over the crowned King Fish!
  for (const f of world.fishes) {
    if (f.kingCrown && !f.onDryRock) {
      ctx.save();
      ctx.font = 'bold 18px system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('👑', f.x, f.y - Math.max(24, fishSize(f) * 0.48) - Math.sin(world.timeSec * 4) * 3);
      ctx.restore();
    }
  }
  if (!duelState.active) return;

  const red = world.fishes.find(f => f.uid === duelState.redUid);
  const blue = world.fishes.find(f => f.uid === duelState.blueUid);
  const cx = duelState.x, cy = duelState.y, r = duelState.radius;

  // 1b. Spinning Stun Stars over stunned duelists!
  for (const df of [red, blue]) {
    if (df && (df.duelStun || 0) > 0) {
      ctx.save();
      ctx.font = 'bold 14px system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      const spin = world.timeSec * 8;
      for (let k = 0; k < 3; k++) {
        const a = spin + k * (Math.PI * 2 / 3);
        ctx.fillText('✦', df.x + Math.cos(a) * 22, df.y - 26 + Math.sin(a) * 7);
      }
      ctx.restore();
    }
  }

  // 1. Glowing Colosseum Duel Ring
  ctx.save();
  const rg = ctx.createRadialGradient(cx, cy, r * 0.55, cx, cy, r * 1.08);
  rg.addColorStop(0, 'rgba(251, 191, 36, 0)');
  rg.addColorStop(0.85, 'rgba(251, 191, 36, 0.14)');
  rg.addColorStop(1, 'rgba(244, 63, 94, 0.28)');
  ctx.fillStyle = rg;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();

  ctx.setLineDash([14, 10]);
  ctx.strokeStyle = 'rgba(244, 63, 94, 0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r + 10, world.timeSec * 0.8, world.timeSec * 0.8 + Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);

  // Corner glow rings under Red & Blue fighters
  if (red) {
    ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(red.x, red.y, Math.max(26, fishSize(red) * 0.54), 0, Math.PI * 2); ctx.stroke();
  }
  if (blue) {
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(blue.x, blue.y, Math.max(26, fishSize(blue) * 0.54), 0, Math.PI * 2); ctx.stroke();
  }

  // 2. Dual Versus HP Header above the Duel Ring
  if (red && blue) {
    const bw = 460, bh = 54, bx = cx - bw / 2, by = cy - r - 66;
    ctx.fillStyle = 'rgba(6, 14, 28, 0.90)';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 12);
    else ctx.rect(bx, by, bw, bh);
    ctx.fill(); ctx.stroke();

    const rPct = clamp(red.hp / Math.max(1, red.maxHp), 0, 1);
    const bPct = clamp(blue.hp / Math.max(1, blue.maxHp), 0, 1);
    const rName = (red.ownerName || red.p.vi).slice(0, 14);
    const bName = (blue.ownerName || blue.p.vi).slice(0, 14);

    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.fillStyle = '#fda4af';
    ctx.fillText(`🔴 [1] ${rName} Lv.${red.level || 1} (🔥${duelState.redCheers})`, bx + 12, by + 18);
    ctx.textAlign = 'right'; ctx.fillStyle = '#7dd3fc';
    ctx.fillText(`(🔥${duelState.blueCheers}) Lv.${blue.level || 1} ${bName} [2] 🔵`, bx + bw - 12, by + 18);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fde047';
    const midTitle = duelState.tourney ? `${KING_ROUNDS[duelState.tourney.round - 1].title} · ${Math.ceil(duelState.timer)}s` : `⚔️ ${Math.ceil(duelState.timer)}s`;
    ctx.fillText(midTitle, cx, by + 18);

    const barW = 190, barH = 14, barY = by + 30;
    // Left (Red) HP fills right-to-left from center
    ctx.fillStyle = '#1e293b'; ctx.fillRect(cx - 24 - barW, barY, barW, barH);
    ctx.fillStyle = '#f43f5e'; ctx.fillRect(cx - 24 - barW * rPct, barY, barW * rPct, barH);
    // Right (Blue) HP fills left-to-right from center
    ctx.fillStyle = '#1e293b'; ctx.fillRect(cx + 24, barY, barW, barH);
    ctx.fillStyle = '#38bdf8'; ctx.fillRect(cx + 24, barY, barW * bPct, barH);

    ctx.font = 'bold 11px system-ui, sans-serif'; ctx.fillStyle = '#fde047';
    ctx.fillText('VS', cx, barY + 11);
  }
  ctx.restore();
}

window.loadLivePersistence = loadLivePersistence;
window.saveLivePersistence = saveLivePersistence;
window.recordHallOfFame = recordHallOfFame;
window.getTopHallOfFame = getTopHallOfFame;
window.clearLivePersistence = clearLivePersistence;
function startNpcTankDuel(npcObj, champSpec) {
  if (duelState.active || duelState.tourney) {
    addPopup(world.cam.x, WATER_TOP + 52, '⚠️ Võ đài đang có trận đấu!', '#fbbf24');
    return false;
  }
  if (window.isRaidEvent?.() || window.isMajorDangerEvent?.()) {
    addPopup(world.cam.x, WATER_TOP + 52, '⚠️ Đang có biến cố lớn, thử lại sau!', '#fbbf24');
    return false;
  }
  const pool = world.fishes.filter(f => !f.isBoss && !f.isArenaNpc && !f.onDryRock && !f.postSpawn && !isCrawler(f));
  const playerFish = pool.sort((a, b) => ((b.kingCrown ? 200 : 0) + (b.level || 1) * 100 + b.maxHp) - ((a.kingCrown ? 200 : 0) + (a.level || 1) * 100 + a.maxHp))[0];
  if (!playerFish) {
    addPopup(world.cam.x, WATER_TOP + 52, '⚠️ Cần ít nhất 1 cá chiến đấu trong bể!', '#fbbf24');
    return false;
  }
  const economy = window.FishEconomy?.active?.();
  if (economy && (!FishEconomy.ready() || FishEconomy.isVisiting?.() || FishEconomy.account().cash < 120)) return false;
  cleanupArenaNpcs();
  const npc = spawnFish(champSpec.speciesId, undefined, undefined, 1, false, null, null, true);
  if (!npc) return false;
  npc.isArenaNpc = true;
  if (economy && !FishEconomy.spend(120, `Cược thách đấu ${npcObj.name}`)) {
    cleanupArenaNpcs();
    return false;
  }
  npc.ownerName = `${npcObj.icon} ${npcObj.name}`;
  npc.name = `${npcObj.name} · ${champSpec.speciesName}`;
  npc.level = clamp(champSpec.lv || 2, 1, 5);
  npc.maxHp = Math.max(90, Math.round(champSpec.hp || 140));
  npc.hp = npc.maxHp;
  npc.p = { ...npc.p, atk: Math.max(8, Math.round(champSpec.atk || 14)) };
  npc.stamina = 100; npc.exhausted = false; npc.wounded = false;
  if (champSpec.kingCrown) npc.kingCrown = true;

  const cx = clamp(world.cam.x || world.w * 0.5, 420, world.w - 420);
  const cy = clamp(world.h * 0.48, WATER_TOP + 260, world.h - SAND_H - 290);
  duelState.active = true;
  duelState.timer = 20;
  duelState.x = cx; duelState.y = cy;
  duelState.redUid = playerFish.uid;
  duelState.blueUid = npc.uid;
  duelState.redCheers = 0; duelState.blueCheers = 0;
  duelState.sparks = [];
  duelState.npcDuel = { npcId: npcObj.id, npcName: npcObj.name, playerUid: playerFish.uid, reward: 260 };

  playerFish.hp = playerFish.maxHp; playerFish.stamina = 100; playerFish.exhausted = false; playerFish.wounded = false; playerFish.duelStun = 0;
  const rp = nearestFree(cx - 145, cy, fishRadius(playerFish));
  const bp = nearestFree(cx + 145, cy, fishRadius(npc));
  playerFish.x = rp.x; playerFish.y = rp.y; playerFish.vx = 45; playerFish.vy = 0; playerFish.facing = 1;
  npc.x = bp.x; npc.y = bp.y; npc.vx = -45; npc.vy = 0; npc.facing = -1;

  world.cam.x = cx; world.cam.y = cy;
  if (typeof clampCamera === 'function') clampCamera();
  world.shake = 7;
  world.shockwaves.push({ x: cx, y: cy, r: 24, maxR: duelState.radius, life: 0.75, maxLife: 0.75, color: '#38bdf8' });
  soundEffect('alert');
  addPopup(cx, cy - 160, `⚔️ THÁCH ĐẤU ${npcObj.name.toUpperCase()}!`, '#38bdf8');
  addLog(`⚔️ <b>Thách đấu bể hàng xóm:</b> <b>${playerFish.name}</b> đối đầu <b>${npc.name}</b> (Lv.${npc.level}) — cược 120 xu!`, 'kill');
  return true;
}

function startFriendFriendlyDuel(friendName, champSpec) {
  if (duelState.active || duelState.tourney) {
    addPopup(world.cam.x, WATER_TOP + 52, '⚠️ Võ đài đang có trận đấu!', '#fbbf24');
    return false;
  }
  if (window.isRaidEvent?.() || window.isMajorDangerEvent?.()) {
    addPopup(world.cam.x, WATER_TOP + 52, '⚠️ Đang có biến cố lớn, thử lại sau!', '#fbbf24');
    return false;
  }
  const pool = world.fishes.filter(f => !f.isBoss && !f.isArenaNpc && !f.onDryRock && !f.postSpawn && !isCrawler(f));
  const playerFish = pool.sort((a, b) => ((b.kingCrown ? 200 : 0) + (b.level || 1) * 100 + b.maxHp) - ((a.kingCrown ? 200 : 0) + (a.level || 1) * 100 + a.maxHp))[0];
  if (!playerFish) {
    addPopup(world.cam.x, WATER_TOP + 52, '⚠️ Cần ít nhất 1 cá chiến đấu trong bể!', '#fbbf24');
    return false;
  }
  if (!champSpec || !SPECIES[champSpec.speciesId]) {
    addPopup(world.cam.x, WATER_TOP + 52, '⚠️ Bể bạn bè chưa có cá đủ chuẩn để giao hữu!', '#fbbf24');
    return false;
  }
  cleanupArenaNpcs();
  const opp = spawnFish(champSpec.speciesId);
  if (!opp) return false;
  const lv = clamp(Number(champSpec.lv) || 1, 1, 5);
  const tier = window.getEvoTier ? getEvoTier(lv) : { hpMul: 1 + (lv - 1) * 0.25, dmgMul: 1 + (lv - 1) * 0.2 };
  const growth = clamp(Number(champSpec.growth) || 1, 0.7, 1.35);
  const natMul = window.nativeHpMul ? nativeHpMul(Number(champSpec.generation) || 0) : 1;
  opp.isArenaNpc = true;
  opp.ownerName = `👤 ${friendName}`;
  opp.name = `${friendName} · ${champSpec.fishName || SPECIES[champSpec.speciesId].profile.vi}`;
  opp.level = lv;
  opp.growth = growth;
  opp.maxHp = Math.max(85, Math.round(opp.p.hp * growth * tier.hpMul * natMul));
  opp.hp = opp.maxHp;
  opp.p = { ...opp.p, atk: Math.max(8, Math.round(opp.p.atk * growth * tier.dmgMul)) };
  opp.stamina = 100; opp.exhausted = false; opp.wounded = false;
  if (champSpec.kingCrown) opp.kingCrown = true;

  const cx = clamp(world.cam.x || world.w * 0.5, 420, world.w - 420);
  const cy = clamp(world.h * 0.48, WATER_TOP + 260, world.h - SAND_H - 290);
  duelState.active = true;
  duelState.timer = 20;
  duelState.x = cx; duelState.y = cy;
  duelState.redUid = playerFish.uid;
  duelState.blueUid = opp.uid;
  duelState.redCheers = 0; duelState.blueCheers = 0;
  duelState.sparks = [];
  duelState.npcDuel = { friendly: true, npcName: friendName, champLabel: opp.name, playerUid: playerFish.uid, reward: 0 };

  playerFish.hp = playerFish.maxHp; playerFish.stamina = 100; playerFish.exhausted = false; playerFish.wounded = false; playerFish.duelStun = 0;
  const rp = nearestFree(cx - 145, cy, fishRadius(playerFish));
  const bp = nearestFree(cx + 145, cy, fishRadius(opp));
  playerFish.x = rp.x; playerFish.y = rp.y; playerFish.vx = 45; playerFish.vy = 0; playerFish.facing = 1;
  opp.x = bp.x; opp.y = bp.y; opp.vx = -45; opp.vy = 0; opp.facing = -1;

  world.cam.x = cx; world.cam.y = cy;
  if (typeof clampCamera === 'function') clampCamera();
  if (world.speed === 0 && typeof setSpeed === 'function') setSpeed(1);
  world.shake = 7;
  world.shockwaves.push({ x: cx, y: cy, r: 24, maxR: duelState.radius, life: 0.75, maxLife: 0.75, color: '#38bdf8' });
  soundEffect('alert');
  addPopup(cx, cy - 160, `⚔️ GIAO HỮU PvP · ${friendName.toUpperCase()}!`, '#38bdf8');
  addLog(`⚔️ <b>Giao hữu PvP (0 xu):</b> <b>${playerFish.name}</b> đọ sức cùng <b>${opp.name}</b> (Lv.${opp.level})!`, 'kill');
  return true;
}

window.startArenaDuel = startArenaDuel;
window.startKingTournament = startKingTournament;
window.startNpcTankDuel = startNpcTankDuel;
window.startFriendFriendlyDuel = startFriendFriendlyDuel;
window.getDuelOpponent = getDuelOpponent;
window.handleDuelHit = handleDuelHit;
window.cheerDuelSide = cheerDuelSide;
window.updateArenaDuel = updateArenaDuel;
window.renderArenaDuel = renderArenaDuel;
