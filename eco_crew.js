'use strict';
// EcoCrew: Organic bottom waste cycle, 6 specialized ecosystem species roles, and 3 OBB Helper Pets.
(() => {
  const PET_DEFS = {
    starfish: {
      id: 'starfish',
      name: 'Sao Biển Hồng',
      icon: 'ui/pets/starfish_2.png',
      price: 1200,
      maxHp: 160,
      atk: 8,
      role: 'Bám đáy dọn chất thải & xác cá trong tầm 650px, bón phân Rạn sống (chết tự hồi sinh sau 2 ngày)'
    },
    seahorse: {
      id: 'seahorse',
      name: 'Cá Ngựa Lam Gom Ngọc',
      icon: 'ui/pets/seahorse_0.png',
      price: 1600,
      maxHp: 150,
      atk: 9,
      role: 'Gom Ngọc & Rương rơi, bảo vệ tổ trứng/cá con khi có Boss (chết tự hồi sinh sau 2 ngày)'
    },
    dolphin: {
      id: 'dolphin',
      name: 'Cá Heo Vàng Sục O₂',
      icon: 'ui/pets/dolphin_0.png',
      price: 2200,
      maxHp: 210,
      atk: 13,
      role: 'Sục +0.35 O₂/giây & hỗ trợ húc Boss Raid bảo vệ tổ (chết tự hồi sinh sau 2 ngày)'
    },
    maid_meat: {
      id: 'maid_meat',
      name: 'Mèo Hầu Gái Nâu (Rải Thịt)',
      icon: 'ui/pets/maid_brown.png',
      price: 1950,
      maxHp: 165,
      atk: 8,
      role: 'Thấy cá ăn thịt dưới 70% độ đói là bơi lại gần rải 1 nắm thịt như thường rồi nghỉ vài giây (tốn 12 xu/lần · hết xu tự nghỉ, hồi sinh sau 2 ngày)'
    },
    maid_pellet: {
      id: 'maid_pellet',
      name: 'Mèo Hầu Gái Hồng (Rải Cám)',
      icon: 'ui/pets/maid_pink.png',
      price: 1650,
      maxHp: 165,
      atk: 8,
      role: 'Thấy cá ăn cám dưới 70% độ đói là bơi lại gần rải 1 nắm cám như thường rồi nghỉ vài giây (tốn 5 xu/lần · hết xu tự nghỉ, hồi sinh sau 2 ngày)'
    },
    reindeer: {
      id: 'reindeer',
      name: 'Tuần Lộc Tặng Quà',
      icon: 'ui/pets/reindeer_0.png',
      price: 0,
      free: true,
      maxHp: 175,
      atk: 0,
      role: 'Pet mặc định miễn phí · Bơi mang túi quà sẵn trong bể · BẤM VÀO NAI để mở bảng Tặng Cá hoặc Tặng Xu cho Bạn Bè Online!'
    }
  };
  const PET_IDS = Object.keys(PET_DEFS);

  const SPR = { loaded: false, starfish: [], seahorse: [], dolphin: [], maid_meat: [], maid_pellet: [], reindeer: [] };
  function ensureSprites() {
    if (SPR.loaded || typeof Image === 'undefined') return;
    SPR.loaded = true;
    const mk = (src) => { const im = new Image(); im.src = src; return im; };
    for (let i = 0; i < 6; i++) {
      SPR.starfish.push(mk(`ui/pets/starfish_${i}.png`));
      SPR.seahorse.push(mk(`ui/pets/seahorse_${i}.png`));
      SPR.dolphin.push(mk(`ui/pets/dolphin_${i}.png`));
    }
    SPR.maid_meat.push(mk('ui/pets/maid_brown.png'));
    SPR.maid_pellet.push(mk('ui/pets/maid_pink.png'));
    for (let i = 0; i < 8; i++) {
      SPR.reindeer.push(mk(`ui/pets/reindeer_${i}.png`));
    }
  }

  const sandboxOwned = new Set();
  const sandboxRevive = {};
  const petActors = new Map(); // id -> { id, x, y, dir, frameT, cd, atkCd, phase, hp, maxHp, hunger, stamina, resting, guardDmg, workCount }
  let selectedPetId = null;
  let fxPuffs = [];
  let lastWasteWarnAt = -999;

  const PET_UPG_COSTS = [0, 1800, 5200]; // Lv.1->2: 1.800 xu, Lv.2->3: 5.200 xu
  const PET_REVIVE_DAYS = [2.0, 1.3, 0.7]; // Lv.1: 2.0d, Lv.2: 1.3d (-35%), Lv.3: 0.7d (-65%)
  const PET_SKILLS = {
    starfish: ['Bón rạn gấp đôi (+8 HP rạn)', 'Hút phân siêu tốc & khử NH₃ gấp đôi'],
    seahorse: ['+15% xu thưởng khi nhặt ngọc', '+30% xu thưởng & tốc độ bay +38%'],
    dolphin: ['Bơm O₂ 1.6× & giảm Stress đàn cá', 'Bơm O₂ 2.2×, giảm Stress mạnh & húc chậm Hải Cẩu Trộm'],
    maid_meat: ['Giảm 20% tiền rải thịt & rải nhanh hơn', 'Giảm 35% tiền rải thịt & làm dịu Stress cá ăn'],
    maid_pellet: ['Giảm 20% tiền rải cám & rải nhanh hơn', 'Giảm 35% tiền rải cám & làm dịu Stress cá ăn'],
    reindeer: ['Mỗi ngày bể sạch tặng +120 xu', 'Mỗi ngày tặng +260 xu & hồi thể lực/Stress đàn cá'],
  };
  let sandboxLevels = {};
  let lastReindeerGiftDay = 0;

  function levelMap() {
    if (isSurvival()) {
      const acc = window.FishEconomy?._rawAccount?.();
      if (!acc) return {};
      if (!acc.ecoPetLevels || typeof acc.ecoPetLevels !== 'object' || Array.isArray(acc.ecoPetLevels)) acc.ecoPetLevels = {};
      return acc.ecoPetLevels;
    }
    return sandboxLevels;
  }
  function petLevel(id) {
    const lv = Number(levelMap()[id]);
    return Number.isInteger(lv) && lv >= 1 && lv <= 3 ? lv : 1;
  }
  function petMaxHp(id) {
    const lv = petLevel(id);
    return Math.round(PET_DEFS[id].maxHp * (lv === 3 ? 1.55 : lv === 2 ? 1.25 : 1));
  }
  function petAtk(id) {
    const lv = petLevel(id);
    return Math.round(PET_DEFS[id].atk * (lv === 3 ? 1.70 : lv === 2 ? 1.30 : 1));
  }
  function petSpdMul(id) {
    const lv = petLevel(id);
    return lv === 3 ? 1.38 : lv === 2 ? 1.18 : 1;
  }
  function petReviveDays(id) { return PET_REVIVE_DAYS[petLevel(id) - 1] ?? 2.0; }
  function instantReviveCost(id) { return 2500 + petLevel(id) * 1000; }
  function validLevels(obj) {
    if (obj == null) return true;
    return typeof obj === 'object' && !Array.isArray(obj) && Object.entries(obj).every(([k, v]) => PET_IDS.includes(k) && Number.isInteger(v) && v >= 1 && v <= 3);
  }
  function upgradePet(id) {
    if (!PET_DEFS[id] || !hasPet(id)) return false;
    const lv = petLevel(id);
    if (lv >= 3) return false;
    const cost = PET_UPG_COSTS[lv];
    if (isSurvival()) {
      if (!window.FishEconomy?.spend?.(cost, `Nâng cấp ${PET_DEFS[id].name} Lv.${lv + 1}`)) return false;
    }
    levelMap()[id] = lv + 1;
    const actor = petActors.get(id);
    if (actor) {
      actor.maxHp = petMaxHp(id);
      actor.hp = actor.maxHp;
      actor.stamina = 100;
      addPopup(actor.x, actor.y - 42, `⭐ ${PET_DEFS[id].name} Lv.${lv + 1}!`, '#fde047');
    }
    window.addLog?.(`⭐ Đã nâng cấp <b>${PET_DEFS[id].name}</b> lên <b>Lv.${lv + 1}</b> · Mở năng lực: ${PET_SKILLS[id][lv - 1]}!`, 'birth');
    window.FishEconomy?.notice?.(`⭐ ${PET_DEFS[id].name} lên Lv.${lv + 1}!`);
    window.FishEconomy?.save?.();
    window.FishEconomy?.refresh?.();
    window.updateSidebarUI?.();
    return true;
  }
  function instantRevivePet(id) {
    if (!PET_DEFS[id] || !hasPet(id) || !isReviving(id)) return false;
    const cost = instantReviveCost(id);
    if (isSurvival()) {
      if (!window.FishEconomy?.spend?.(cost, `Hồi sinh khẩn cấp ${PET_DEFS[id].name}`)) return false;
    }
    delete reviveMap()[id];
    const actor = spawnPetActor(id);
    addPopup(actor.x, actor.y - 40, `⚡ Hồi sinh khẩn cấp!`, '#fde047');
    window.addLog?.(`⚡ Đã chi <b>${window.FishEconomy?.fmt?.(cost) || cost + ' xu'}</b> hồi sinh khẩn cấp <b>${PET_DEFS[id].name}</b>!`, 'birth');
    window.FishEconomy?.notice?.(`⚡ ${PET_DEFS[id].name} đã hồi sinh ngay lập tức!`);
    window.FishEconomy?.save?.();
    window.FishEconomy?.refresh?.();
    window.updateSidebarUI?.();
    return true;
  }

  function nowDayFloat() { return (world.dayCount || 1) + (world.dayFloat || 0); }
  function reviveMap() {
    if (isSurvival()) {
      const acc = window.FishEconomy?._rawAccount?.();
      if (!acc) return {};
      if (!acc.ecoPetRevive || typeof acc.ecoPetRevive !== 'object' || Array.isArray(acc.ecoPetRevive)) acc.ecoPetRevive = {};
      return acc.ecoPetRevive;
    }
    return sandboxRevive;
  }
  function isReviving(id) {
    const t = Number(reviveMap()[id]);
    return Number.isFinite(t) && t > nowDayFloat();
  }
  function reviveLeftPct(id) {
    const t = Number(reviveMap()[id]);
    if (!Number.isFinite(t)) return 0;
    return Math.max(0, Math.min(100, Math.round((t - nowDayFloat()) * 100)));
  }
  function validRevive(obj) {
    if (obj == null) return true;
    return typeof obj === 'object' && !Array.isArray(obj) && Object.entries(obj).every(([k, v]) => PET_IDS.includes(k) && Number.isFinite(v) && v >= 0);
  }

  function isSurvival() { return !!window.FishEconomy?.active?.(); }
  function ownedList() {
    if (isSurvival()) {
      const acc = window.FishEconomy?._rawAccount?.();
      if (!acc) return ['reindeer'];
      if (!Array.isArray(acc.ecoPets)) acc.ecoPets = [];
      return acc.ecoPets.includes('reindeer') ? acc.ecoPets : ['reindeer', ...acc.ecoPets];
    }
    const list = [...sandboxOwned];
    if (!list.includes('reindeer')) list.unshift('reindeer');
    return list;
  }
  function hasPet(id) { return ownedList().includes(id); }
  function validPets(arr) {
    if (arr == null) return true;
    return Array.isArray(arr) && arr.length <= PET_IDS.length && new Set(arr).size === arr.length && arr.every(id => PET_IDS.includes(id));
  }

  function spawnPetActor(id) {
    const def = PET_DEFS[id];
    const floorY = world.h - SAND_H - 18;
    const cx = clamp(world.cam.x || world.w * 0.5, 220, world.w - 220);
    const y = id === 'starfish'
      ? floorY - 12
      : (id === 'dolphin'
        ? clamp(WATER_TOP + 220, WATER_TOP + 120, floorY - 220)
        : clamp(world.h * (id.startsWith('maid_') || id === 'reindeer' ? 0.48 : 0.55), WATER_TOP + 140, floorY - 120));
    const mHp = petMaxHp(id);
    const actor = {
      id, x: cx + (Math.random() - 0.5) * 260, y, vx: 0, vy: 0, dir: Math.random() < 0.5 ? 1 : -1,
      frameT: 0, cd: 0.4, atkCd: 0.8, grazeCd: 0, phase: Math.random() * 6.28,
      hp: mHp, maxHp: mHp, hunger: 85, stamina: 95, resting: false,
      order: 'auto', sheltered: false,
      hitFlash: 0, guardDmg: 0, workCount: 0,
      patrolGoal: null, foodTarget: null, gemTarget: null, cleanTarget: null, maidTargetUid: null
    };
    petActors.set(id, actor);
    return actor;
  }

  function syncActors() {
    const owned = new Set(ownedList());
    const rmap = reviveMap();
    const now = nowDayFloat();
    for (const id of [...petActors.keys()]) {
      if (!owned.has(id) || isReviving(id)) petActors.delete(id);
    }
    for (const id of owned) {
      if (Number.isFinite(Number(rmap[id])) && Number(rmap[id]) <= now) {
        delete rmap[id];
        const a = spawnPetActor(id);
        addLog(`✨ <b>${PET_DEFS[id].name}</b> đã hồi sinh trở lại bảo vệ bể!`, 'birth');
        addPopup(a.x, a.y - 36, `✨ ${PET_DEFS[id].name} hồi sinh!`, '#6ee7b7');
        soundEffect('birth', a.x, a.y);
        if (isSurvival()) { FishEconomy.save(); window.Tides?.reset?.(); }
      } else if (!isReviving(id) && !petActors.has(id)) {
        spawnPetActor(id);
      }
    }
  }

  function damagePet(pet, dmg) {
    if (!pet || dmg <= 0 || PET_DEFS[pet.id]?.free) return;
    pet.hp = Math.max(0, pet.hp - dmg);
    pet.hitFlash = 0.25;
    if (pet.hp <= 0) {
      const def = PET_DEFS[pet.id];
      const rmap = reviveMap();
      const waitDays = petReviveDays(pet.id);
      rmap[pet.id] = +(nowDayFloat() + waitDays).toFixed(4); // Shorter revive time at higher Pet levels!
      petActors.delete(pet.id);
      addPopup(pet.x, pet.y - 30, `💔 ${def.name} hy sinh! (Hồi sinh sau 2 ngày)`, '#fca5a5');
      addLog(`💔 <b>${def.name}</b> đã hy sinh khi bảo vệ tổ! Sẽ tự động hồi sinh sau <b>2 ngày</b>.`, 'kill');
      if (isSurvival()) { FishEconomy.save(); window.Tides?.reset?.(); }
    }
  }

  function buyPet(id) {
    const def = PET_DEFS[id];
    if (!def) return false;
    if (hasPet(id)) {
      if (isSurvival()) FishEconomy.notice(`Bạn đã sở hữu ${def.name} rồi!`);
      return false;
    }
    if (isSurvival()) {
      if (!FishEconomy.ready() || !FishEconomy.spend(def.price, `Mua Pet ${def.name}`)) return false;
      const acc = FishEconomy._rawAccount?.();
      if (acc) {
        if (!Array.isArray(acc.ecoPets)) acc.ecoPets = [];
        acc.ecoPets.push(id);
      }
      FishEconomy.notice(`🐾 Đã thả ${def.name} vào bể!`);
      FishEconomy.save();
      window.Tides?.reset?.();
      FishEconomy.refresh();
    } else {
      sandboxOwned.add(id);
    }
    ensureSprites();
    const a = spawnPetActor(id);
    addLog(`🐾 <b>Pet Hệ Sinh Thái mới:</b> <b>${def.name}</b> đã gia nhập bể — ${def.role}.`, 'birth');
    addPopup(a.x, a.y - 36, `🐾 +${def.name}!`, '#6ee7b7');
    soundEffect('birth', a.x, a.y);
    return true;
  }

  function toggleSandboxPet(id) {
    if (isSurvival() || !PET_DEFS[id]) return false;
    if (sandboxOwned.has(id)) {
      sandboxOwned.delete(id);
      petActors.delete(id);
      addLog(`🐾 Đã cất Pet ${PET_DEFS[id].name}.`, 'env');
      return false;
    }
    return buyPet(id);
  }

  function reset() {
    if (!Array.isArray(world.wastes)) world.wastes = [];
    else world.wastes.length = 0;
    fxPuffs = [];
    lastWasteWarnAt = -999;
    petActors.clear();
    selectedPetId = null;
    for (const k of Object.keys(sandboxRevive)) delete sandboxRevive[k];
  }

  function handleClick(wx, wy) {
    for (const pet of petActors.values()) {
      const hitR = pet.id === 'dolphin' ? 62 : (pet.id === 'reindeer' || pet.id.startsWith('maid_') ? 54 : 48);
      if (Math.hypot(wx - pet.x, wy - pet.y) <= hitR) {
        selectedPetId = pet.id;
        world.selectedUid = null;
        soundEffect('ui');
        window.updateSidebarUI?.();
        if (pet.id === 'reindeer') {
          window.HappyOnline?.openFriendGiftModal?.();
          return true;
        }
        const app = document.querySelector?.('.app');
        if (app && app.classList.contains('sidebar-hidden') && !app.classList.contains('zen') && !app.classList.contains('live')) {
          window.toggleSidebar?.();
        }
        return true;
      }
    }
    return false;
  }

  function clearSelection() { selectedPetId = null; }

  function setPetOrder(id, order) {
    const pet = petActors.get(id);
    if (!pet || !['auto', 'shelter', 'come'].includes(order)) return false;
    pet.order = order;
    if (order === 'come') pet.resting = false;
    const msg = order === 'shelter' ? '🛡️ Lệnh trú hang!' : (order === 'come' ? '📍 Đang bơi lại!' : '✨ Chế độ Tự động');
    addPopup(pet.x, pet.y - 34, msg, '#67e8f9');
    soundEffect('ui');
    window.updateSidebarUI?.();
    return true;
  }

  function renderInspector(body) {
    if (!selectedPetId || !PET_DEFS[selectedPetId]) return false;
    const def = PET_DEFS[selectedPetId];
    const pet = petActors.get(selectedPetId);
    const hint = document.getElementById('inspHint');
    if (hint) hint.textContent = '🐾 Pet Hộ Vệ';
    body.className = 'inspector-card';
    const lv = petLevel(selectedPetId);
    const nextCost = lv < 3 ? PET_UPG_COSTS[lv] : 0;
    const cash = isSurvival() ? (window.FishEconomy?.account?.().cash || 0) : Infinity;
    const revCost = instantReviveCost(selectedPetId);
    if (!pet) {
      const rev = isReviving(selectedPetId);
      const html = `<div class="insp-head"><img src="${def.icon}" alt="" style="width:48px;height:48px;object-fit:contain"><div><b>${def.name} · Lv.${lv}</b><small style="color:#fca5a5">${rev ? `⏳ Đang hồi sinh (còn ~${reviveLeftPct(selectedPetId)}% ngày)` : 'Chưa có trong bể'}</small></div></div>${rev ? `<button type="button" class="hf-btn hf-btn-yellow hf-btn-sm" style="width:100%;margin-top:8px" onclick="EcoCrew.instantRevivePet('${selectedPetId}')" ${cash < revCost ? 'disabled' : ''}>⚡ Hồi sinh ngay (${window.FishEconomy?.fmt?.(revCost) || revCost + ' xu'})</button>` : ''}<p style="font-size:12px;color:#cbd5e1;margin:8px 0 0">${def.role}</p>`;
      if (body._lastPetHtml !== html) { body._lastPetHtml = html; body.innerHTML = html; }
      return true;
    }
    const hpPct = Math.round(clamp((pet.hp / pet.maxHp) * 100, 0, 100));
    const hunPct = Math.round(clamp(pet.hunger, 0, 100));
    const staPct = Math.round(clamp(pet.stamina, 0, 100));
    const statusTxt = pet.sheltered || pet.order === 'shelter'
      ? '🛡️ Đang trú ẩn an toàn theo lệnh'
      : pet.order === 'come'
        ? '📍 Đang bơi lại chỗ bạn / tìm thức ăn'
        : pet.resting
          ? (pet.hunger < 25 ? '🍽️ Đang đi tìm cỏ/thức ăn!' : '💤 Đang nghỉ hồi thể lực')
          : (typeof isRaidEvent === 'function' && isRaidEvent() ? '⚔️ Đang bảo vệ tổ & chiến đấu!' : '✨ Đang tuần tra & làm việc');
    const ord = pet.order || 'auto';
    const skills = PET_SKILLS[pet.id] || [];
    const upgBtn = lv < 3
      ? `<button type="button" class="hf-btn hf-btn-yellow hf-btn-sm" style="width:100%;margin-top:6px" onclick="EcoCrew.upgradePet('${pet.id}')" ${cash < nextCost ? 'disabled' : ''}>⭐ Nâng cấp Lv.${lv + 1} (${window.FishEconomy?.fmt?.(nextCost) || nextCost + ' xu'}) · ${skills[lv - 1]}</button>`
      : `<div style="margin-top:6px;padding:5px 8px;border-radius:8px;background:rgba(250,204,21,.12);color:#fde047;font-size:11.5px;font-weight:700">👑 Đã đạt cấp Tối Thượng (Lv.3) · Hồi sinh chỉ ${petReviveDays(pet.id)} ngày</div>`;
    const html = `
      <div class="insp-head">
        <img src="${def.icon}" alt="" style="width:52px;height:52px;object-fit:contain">
        <div>
          <b>${def.name} · Lv.${lv}</b>
          <span class="role-badge role-support">🐾 Pet Hộ Vệ</span>
          <small style="display:block;color:#bae6fd;margin-top:2px">${statusTxt}</small>
        </div>
      </div>
      <div class="insp-bars" style="margin-top:8px;display:grid;gap:6px">
        <div class="insp-bar"><span>HP</span><div class="bar-wrap"><div class="bar-fill" style="width:${hpPct}%;background:${hpPct > 45 ? '#10b981' : '#f43f5e'}"></div></div><b>${Math.ceil(pet.hp)}/${pet.maxHp}</b></div>
        <div class="insp-bar"><span>No</span><div class="bar-wrap"><div class="bar-fill" style="width:${hunPct}%;background:#f59e0b"></div></div><b>${hunPct}%</b></div>
        <div class="insp-bar"><span>Lực</span><div class="bar-wrap"><div class="bar-fill" style="width:${staPct}%;background:#38bdf8"></div></div><b>${staPct}%</b></div>
      </div>
      <div style="margin-top:8px;display:flex;gap:5px;flex-wrap:wrap">
        ${pet.id === 'reindeer' ? `<button type="button" class="hf-btn hf-btn-green hf-btn-sm" style="width:100%;margin-bottom:4px" onclick="HappyOnline.openFriendGiftModal()">🎁 Mở Bảng Tặng Quà Bạn Bè (Cá / Xu)</button>` : ''}
        <button type="button" class="hf-chip ${ord === 'auto' ? 'active' : ''}" onclick="EcoCrew.setPetOrder('${pet.id}','auto')">✨ Tự động</button>
        <button type="button" class="hf-chip ${ord === 'come' ? 'active' : ''}" onclick="EcoCrew.setPetOrder('${pet.id}','come')">📍 Gọi lại ăn</button>
        <button type="button" class="hf-chip ${ord === 'shelter' ? 'active' : ''}" onclick="EcoCrew.setPetOrder('${pet.id}','shelter')">🛡️ Trú hang</button>
      </div>
      ${upgBtn}
      <div style="margin-top:8px;font-size:11.5px;color:#cbd5e1;display:grid;gap:3px">
        <div>⚔️ Sức hộ vệ: <b>${petAtk(pet.id)} ATK</b> · Đã gây <b>${Math.round(pet.guardDmg)}</b> sát thương bảo vệ bể</div>
        <div>📋 Thành tích: <b>${pet.workCount}</b> lần dọn/gom · Hồi sinh tự động sau <b>${petReviveDays(pet.id)} ngày</b></div>
        ${lv >= 2 ? `<div style="color:#86efac">✨ Lv.2: ${skills[0]}</div>` : ''}
        ${lv >= 3 ? `<div style="color:#fde047">👑 Lv.3: ${skills[1]}</div>` : ''}
        <div style="color:#94a3b8">${def.role}</div>
      </div>`;
    if (body._lastPetHtml !== html) { body._lastPetHtml = html; body.innerHTML = html; }
    return true;
  }

  function fertilizeNearestReef(x, hpGain = 4, growGain = 0.025) {
    let best = null, bestD = 320;
    for (const k of (world.kelps || [])) {
      if ((k.hp ?? 0) <= 0) continue;
      const d = Math.abs(k.x - x);
      if (d < bestD) { bestD = d; best = k; }
    }
    if (best) {
      best.hp = Math.min(best.maxHp || 100, (best.hp || 0) + hpGain);
      if (typeof best.growth === 'number') best.growth = Math.min(1, best.growth + growGain);
      fxPuffs.push({ x: best.x, y: (best.y || world.h - SAND_H) - 24, col: '#6ee7b7', r: 4.5, life: 0.7, max: 0.7 });
    }
  }

  function steerPet(pet, tx, ty, maxSpd, dt, accel = 5.2) {
    const floorY = world.h - SAND_H - 18;
    const dx = tx - pet.x, dy = ty - pet.y;
    const d = Math.hypot(dx, dy);
    let tvx = 0, tvy = 0;
    if (d > 1) {
      const slow = d < 32 ? (d / 32) : 1;
      tvx = (dx / d) * maxSpd * slow;
      tvy = (dy / d) * maxSpd * slow;
    }
    const k = Math.min(1, accel * dt);
    pet.vx = (pet.vx || 0) + (tvx - (pet.vx || 0)) * k;
    pet.vy = (pet.vy || 0) + (tvy - (pet.vy || 0)) * k;
    pet.x = clamp(pet.x + pet.vx * dt, 45, world.w - 45);
    pet.y = clamp(pet.y + pet.vy * dt, WATER_TOP + 52, floorY - 12);
    if (Math.abs(pet.vx) > 14) pet.dir = pet.vx >= 0 ? 1 : -1;
    return d;
  }

  function patrolPet(pet, spd, yMin, yMax, dt, stepMin = 240, stepMax = 520) {
    const padX = 130;
    const g = pet.patrolGoal;
    if (!g || Math.hypot(g.x - pet.x, g.y - pet.y) < 55 || world.timeSec >= g.until || g.y < yMin - 20 || g.y > yMax + 20) {
      const dir = pet.x < padX + 80 ? 1 : (pet.x > world.w - padX - 80 ? -1 : (Math.random() < 0.78 ? (pet.dir || 1) : -(pet.dir || 1)));
      const gx = clamp(pet.x + dir * (stepMin + Math.random() * (stepMax - stepMin)), padX, world.w - padX);
      const gy = clamp(yMin + Math.random() * Math.max(20, yMax - yMin), yMin, yMax);
      pet.patrolGoal = { x: gx, y: gy, until: world.timeSec + 4.5 + Math.random() * 4.5 };
    }
    steerPet(pet, pet.patrolGoal.x, pet.patrolGoal.y, spd, dt, 3.0);
  }

  function tick(dt) {
    if (window.Civilization?.activePerk?.()?.kind === 'cleanWater') {
      world.nh3 = Math.max(0, world.nh3 - 0.25 * dt);
      for (const k of (world.kelps || [])) if ((k.hp ?? 0) > 0) k.hp = Math.min(k.maxHp || 100, k.hp + 0.35 * dt);
    }
    if (!Array.isArray(world.wastes)) world.wastes = [];
    const floorY = world.h - SAND_H - 12;
    const isNight = world.dayFloat < 0.24 || world.dayFloat > 0.78;

    // 1. Fish organic waste generation (capped at 45 specks; manageable unless cleaners are completely missing)
    if (world.wastes.length < 45) {
      for (const f of world.fishes) {
        if (f.isBoss || f.isKeeper || f.hiddenInCave || f.onDryRock) continue;
        if (typeof f.wasteCd !== 'number') f.wasteCd = 28 + Math.random() * 28;
        if (f.hunger >= 50) {
          f.wasteCd -= dt;
          if (f.wasteCd <= 0) {
            f.wasteCd = 42 + Math.random() * 28;
            const big = f.p.group === 'predator' || f.p.group === 'fighter' || (f.growth || 1) >= 1.15;
            world.wastes.push({
              kind: big ? 'large' : 'small',
              x: clamp(f.x + (Math.random() - 0.5) * 16, 40, world.w - 40),
              y: clamp(f.y + 8, WATER_TOP + 20, floorY),
              vy: big ? 28 : 19,
              age: 0,
              rotting: false,
              r: big ? 4.2 : 2.6,
            });
            if (world.wastes.length >= 45) break;
          }
        }
      }
    }

    // Update waste particles: rots after 50s -> mild NH3/O2 pressure; healthy biofilter/grass/fan neutralizes most of it
    let settledCount = 0;
    let rottingCount = 0;
    const rotMul = window.LivingSeasons?.factors().rot ?? 1;
    for (const w of world.wastes) {
      if (w.y >= floorY - 2) {
        settledCount++;
        if (w.age >= 50 / rotMul) rottingCount++;
      }
    }
    const overload = settledCount >= 32 ? 1.65 : (settledCount >= 22 ? 1.25 : 1.0);
    // Seagrass ('grass') & Sea Fan ('fan') filter bottom waste NH3 and absorb nearby waste cleanly!
    const wasteFilters = (world.kelps || []).filter(k => k.hp > 25 && (k.reefType === 'grass' || k.reefType === 'fan'));
    const bioMitigation = Math.max(0.45, 1 - Math.max(0, (world.biofilter || 0) - 25) * 0.007);
    const globalFilterMul = bioMitigation * Math.max(0.40, 1 - wasteFilters.reduce((s, k) => s + (k.reefType === 'grass' ? 0.10 : 0.08) * (k.hp / 100), 0));
    for (let i = world.wastes.length - 1; i >= 0; i--) {
      const w = world.wastes[i];
      w.age += dt;
      window.Aeration?.moveWaste(w,dt);
      if (w.y < floorY) {
        w.y = Math.min(floorY, w.y + w.vy * dt);
        w.x = clamp(w.x + Math.sin(w.age * 2.1 + i) * 6 * dt, 36, world.w - 36);
      } else {
        const rot = rotMul;
        const nearFilter = wasteFilters.find(k => Math.abs(k.x - w.x) < (k.reefType === 'grass' ? 165 : 175));
        const localMul = nearFilter ? (nearFilter.reefType === 'grass' ? 0.30 : 0.45) : globalFilterMul;
        if (nearFilter && w.age >= 18) {
          // Roots absorb bottom waste cleanly as fertilizer (no toxic NH3 burst!)
          nearFilter.hp = Math.min(100, nearFilter.hp + 0.65);
          fxPuffs.push({ x: w.x, y: w.y - 4, col: 'rgba(52, 211, 153, 0.85)', r: 4.5, life: 0.7, max: 0.7 });
          world.wastes.splice(i, 1);
          continue;
        }
        w.rotting = w.age >= 50 / rot;
        if (w.age > 165 / rot) {
          // Natural decomposition (healthy biofilter keeps burst tiny!)
          world.nh3 = Math.min(100, world.nh3 + (w.kind === 'large' ? 0.55 : 0.30) * localMul);
          world.o2 = Math.max(12, world.o2 - (w.kind === 'large' ? 0.40 : 0.22) * localMul);
          fxPuffs.push({ x: w.x, y: w.y - 4, col: '#84cc16', r: 5.5, life: 0.75, max: 0.75 });
          world.wastes.splice(i, 1);
          continue;
        }
        if (w.rotting) {
          world.nh3 = Math.min(100, world.nh3 + (w.kind === 'large' ? 0.014 : 0.008) * overload * localMul * dt * rot);
          world.o2 = Math.max(12, world.o2 - (w.kind === 'large' ? 0.011 : 0.006) * overload * localMul * dt * rot);
          if (Math.random() < 0.012 * dt * 60) {
            fxPuffs.push({ x: w.x + (Math.random() - 0.5) * 8, y: w.y - 4, col: 'rgba(132, 204, 22, 0.75)', r: 2.8, life: 0.65, max: 0.65 });
          }
        } else {
          world.nh3 = Math.min(100, world.nh3 + (w.kind === 'large' ? 0.003 : 0.0015) * localMul * dt);
        }
      }
    }

    // Ecological punishment only when seabed is truly neglected (lacking cleanup crew!)
    if (rottingCount >= 18 || settledCount >= 30) {
      const nowSec = world.timeSec || 0;
      if (nowSec - lastWasteWarnAt > 55) {
        lastWasteWarnAt = nowSec;
        addLog(`☣️ <b>Đáy bể tích tụ nhiều chất thải (${settledCount} cục, ${rottingCount} thối rữa)!</b> Thay nước bớt hoặc thả thêm Cua Nâu / Tép Xanh / Cỏ Biển để xử lý sạch.`, 'env');
      }
      for (const k of (world.kelps || [])) {
        if ((k.hp ?? 0) <= 5 || k.reefType === 'grass' || k.reefType === 'fan') continue;
        let nearRot = 0;
        for (const w of world.wastes) {
          if (w.rotting && Math.abs(w.x - k.x) < 110) nearRot++;
        }
        if (nearRot >= 4) {
          k.hp = Math.max(10, k.hp - Math.min(0.65, nearRot * 0.12) * dt);
        }
      }
      // Mild bottom Ich risk ONLY when huge tank water is actually heavily polluted (NH3 >= 52% & many rotting piles)
      if ((world.nh3 || 0) >= 52 && rottingCount >= 22) {
        const CLEANER_IDS = new Set([1013895, 1014540, 1013498, 1013409, 1014112, 1013064, 1014343, 1014184, 1014185]);
        const ichProb = clamp((rottingCount - 20) * 0.0012, 0.001, 0.008) * dt;
        for (const f of world.fishes) {
          if (f.isBoss || f.isKeeper || f.hiddenInCave || f.onDryRock || CLEANER_IDS.has(f.id)) continue;
          if (f.y > floorY - 120) {
            f.stamina = Math.max(0, (f.stamina ?? 100) - 1.2 * dt);
            if ((f.ichTimer || 0) <= 0 && Math.random() < ichProb) {
              f.ichTimer = 12 + Math.random() * 6;
              addPopup(f.x, f.y - 24, '☣️ Nhiễm Nấm từ đáy bẩn!', '#a3e635');
            }
          }
        }
      }
    }

    const consumeWaste = (idx, nh3Cut, o2Gain, puffCol, doFertilize) => {
      const w = world.wastes[idx];
      if (!w) return;
      const rotBonus = w.rotting ? 1.4 : 1.0;
      world.wastes.splice(idx, 1);
      world.nh3 = Math.max(0, world.nh3 - nh3Cut * rotBonus);
      world.o2 = Math.min(100, world.o2 + o2Gain * rotBonus);
      fxPuffs.push({ x: w.x, y: w.y, col: puffCol, r: w.rotting ? 5.2 : 3.8, life: 0.6, max: 0.6 });
      if (doFertilize) fertilizeNearestReef(w.x, w.rotting ? 7 : 5, w.rotting ? 0.04 : 0.03);
    };

    // 2. 6 Specialized Ecosystem Roles for Existing Species
    for (const f of world.fishes) {
      if (f.isBoss || f.isKeeper || f.hiddenInCave || f.onDryRock) continue;

      // Role A: Tép Xanh Dọn Đáy (1013895) — eats any nearby waste specks efficiently
      if (f.id === 1013895 && world.wastes.length) {
        let bestIdx = -1, bestD = 420;
        for (let i = 0; i < world.wastes.length; i++) {
          const w = world.wastes[i];
          const d = Math.hypot(w.x - f.x, w.y - f.y) + (w.kind === 'small' ? 0 : 60);
          if (d < bestD) { bestD = d; bestIdx = i; }
        }
        if (bestIdx >= 0) {
          const w = world.wastes[bestIdx];
          const realD = Math.hypot(w.x - f.x, w.y - f.y);
          if (realD < 48) {
            consumeWaste(bestIdx, 0.95, 0.55, '#a7f3d0', false);
            f.hunger = Math.min(100, f.hunger + 11);
          } else {
            f.vx += ((w.x - f.x) / (realD || 1)) * 76 * dt;
            f.vy += ((w.y - f.y) / (realD || 1)) * 68 * dt;
          }
        }
      }

      // Role B: Cua Nâu Dọn Cát (1014540) — eats corpses & large waste, fertilizes nearest Living Reef
      if (f.id === 1014540) {
        let ateCorpse = false;
        if (Array.isArray(world.corpses) && world.corpses.length) {
          let bestC = null, bestCD = 360;
          for (const c of world.corpses) {
            if (c.mass <= 0) continue;
            const d = Math.hypot(c.x - f.x, c.y - f.y);
            if (d < bestCD) { bestCD = d; bestC = c; }
          }
          if (bestC) {
            ateCorpse = true;
            if (bestCD < 54) {
              bestC.mass = Math.max(0, bestC.mass - 18 * dt);
              world.nh3 = Math.max(0, world.nh3 - 0.55 * dt);
              f.hunger = Math.min(100, f.hunger + 12 * dt);
              if (bestC.mass <= 0) {
                fertilizeNearestReef(bestC.x, 8, 0.045);
                fxPuffs.push({ x: bestC.x, y: bestC.y, col: '#86efac', r: 5.5, life: 0.65, max: 0.65 });
              }
            } else {
              f.vx += ((bestC.x - f.x) / bestCD) * 62 * dt;
              f.vy += ((bestC.y - f.y) / bestCD) * 52 * dt;
            }
          }
        }
        if (!ateCorpse && world.wastes.length) {
          let bestIdx = -1, bestD = 320;
          for (let i = 0; i < world.wastes.length; i++) {
            const w = world.wastes[i];
            if (w.kind !== 'large') continue;
            const d = Math.hypot(w.x - f.x, w.y - f.y);
            if (d < bestD) { bestD = d; bestIdx = i; }
          }
          if (bestIdx >= 0) {
            const w = world.wastes[bestIdx];
            if (bestD < 52) {
              consumeWaste(bestIdx, 1.25, 0.75, '#86efac', true);
              f.hunger = Math.min(100, f.hunger + 15);
            } else {
              f.vx += ((w.x - f.x) / bestD) * 58 * dt;
              f.vy += ((w.y - f.y) / bestD) * 48 * dt;
            }
          }
        }
      }

      // Role C: Cá Trê Hồng Dọn Đáy (1013498) — Night-shift waste & NH3 scrubber
      if (f.id === 1013498) {
        const range = isNight ? 420 : 220;
        if (isNight && world.nh3 > 4) world.nh3 = Math.max(0, world.nh3 - 0.18 * dt);
        if (world.wastes.length) {
          let bestIdx = -1, bestD = range;
          for (let i = 0; i < world.wastes.length; i++) {
            const d = Math.hypot(world.wastes[i].x - f.x, world.wastes[i].y - f.y);
            if (d < bestD) { bestD = d; bestIdx = i; }
          }
          if (bestIdx >= 0) {
            const w = world.wastes[bestIdx];
            if (bestD < 54) {
              consumeWaste(bestIdx, isNight ? 1.45 : 0.9, isNight ? 0.85 : 0.45, '#f9a8d4', isNight);
              f.hunger = Math.min(100, f.hunger + 13);
            } else {
              const pull = isNight ? 88 : 48;
              f.vx += ((w.x - f.x) / bestD) * pull * dt;
              f.vy += ((w.y - f.y) / bestD) * pull * dt;
            }
          }
        }
      }

      // Role D: Ốc Kẹo Dọn Rêu (1013409) — cleans & gently restores Living Terrain stone caves
      if (f.id === 1013409 && Array.isArray(world.terrainSites)) {
        for (const s of world.terrainSites) {
          if (s.hp <= 0) continue;
          const sx = s.nx * world.w;
          if (Math.abs(f.x - sx) < 165 && f.y > floorY - 200) {
            const mh = window.LivingTerrain?.maxHp?.(s) || 200;
            if (s.hp < mh) s.hp = Math.min(mh, s.hp + 0.65 * dt);
            s.growth = Math.min(1, (s.growth || 0) + 0.004 * dt);
            break;
          }
        }
      }

      // Role E: Cá Bống Ngựa Tím (1014112) — sand sifter that boosts biofilter microbes
      if (f.id === 1014112 && f.y > floorY - 120) {
        f.digCd = (f.digCd ?? 4.5) - dt;
        if (f.digCd <= 0) {
          f.digCd = 6.5 + Math.random() * 3.5;
          world.biofilter = Math.min(100, (world.biofilter || 50) + 1.4);
          fxPuffs.push({ x: f.x, y: floorY - 4, col: '#fde68a', r: 5.5, life: 0.65, max: 0.65 });
          if (Array.isArray(world.bubbles) && world.bubbles.length < 180) {
            world.bubbles.push({ x: f.x, y: floorY - 6, r: 2.2, vy: -42, wobble: Math.random() * 6 });
          }
        }
      }

      // Role F: Sứa Buồm Xanh (1013064) — bio-slime toxin absorber (converts NH3 into glow & faster gem drops)
      if (f.id === 1013064 && world.nh3 > 6) {
        world.nh3 = Math.max(0, world.nh3 - 0.18 * dt);
        f.slimeGlow = Math.min(1, (f.slimeGlow || 0) + dt * 1.4);
        if (typeof f.treasureCd === 'number') f.treasureCd -= dt * 0.45;
      } else if (f.slimeGlow > 0) {
        f.slimeGlow = Math.max(0, f.slimeGlow - dt * 0.8);
      }
    }

    // 3. Update Owned Ecosystem Helper Pets (obey commands, whole-tank foraging, reef grazing, nest/boss defense & 1-day auto-revive!)
    syncActors();
    const shelterCmd = !!world.eventState?.shelterOrder;
    const raidActive = typeof isRaidEvent === 'function' && isRaidEvent() && Array.isArray(world.eventState?.actors) && world.eventState.actors.some(a => (a.hp || 0) > 0);
    const activeBoss = raidActive ? world.eventState.actors.find(a => (a.hp || 0) > 0) : null;
    for (const pet of [...petActors.values()]) {
      if (!petActors.has(pet.id)) continue;
      const def = PET_DEFS[pet.id];
      ensureSprites();
      if (typeof pet.hunger !== 'number') pet.hunger = 85;
      if (typeof pet.stamina !== 'number') pet.stamina = 95;
      if (typeof pet.hp !== 'number') { pet.hp = def.maxHp; pet.maxHp = def.maxHp; }
      pet.frameT += dt * (pet.resting ? 2.5 : 5.5);
      pet.cd -= dt;
      pet.atkCd = Math.max(0, (pet.atkCd || 0) - dt);
      pet.grazeCd = Math.max(0, (pet.grazeCd || 0) - dt);
      if (pet.hitFlash > 0) pet.hitFlash = Math.max(0, pet.hitFlash - dt);
      pet.sheltered = false;

      // Gentle HP regen when well-fed & out of combat
      if ((!raidActive || shelterCmd || pet.order === 'shelter') && pet.hunger >= 45 && pet.hp < pet.maxHp) {
        pet.hp = Math.min(pet.maxHp, pet.hp + 4.0 * dt);
      }

      // Passive metabolism
      pet.hunger = Math.max(0, pet.hunger - (pet.resting ? 0.22 : 0.52) * dt);
      if (pet.hunger < 18 || pet.stamina < 12) pet.resting = true;
      else if (pet.resting && pet.hunger >= 32 && pet.stamina >= 45) pet.resting = false;

      // Priority 1: OBEY TANK-WIDE SHELTER ORDER or INDIVIDUAL SHELTER ORDER!
      if (shelterCmd || pet.order === 'shelter') {
        let sx = null, sy = null, bestD = Infinity;
        for (const c of (world.caves || [])) {
          const d = Math.hypot(c.x - pet.x, c.y - pet.y);
          if (d < bestD) { bestD = d; sx = c.x; sy = c.y; }
        }
        if (sx === null) {
          for (const k of (world.kelps || [])) {
            if ((k.hp ?? 0) > 25) {
              const d = Math.abs(k.x - pet.x);
              if (d < bestD) { bestD = d; sx = k.x; sy = floorY - 28; }
            }
          }
        }
        if (sx !== null) {
          const d = steerPet(pet, sx, pet.id === 'starfish' ? floorY - 12 : sy, pet.id === 'starfish' ? 115 : 225, dt, 5.5);
          if (d <= 32) {
            pet.sheltered = true;
            pet.stamina = Math.min(100, pet.stamina + 9 * dt);
          }
        }
        continue;
      }

      // Priority 2: WHOLE-TANK SMART FOOD SEEKING (maids only eat stale leftover food so they never steal fresh food from hungry fish!)
      const isMaid = pet.id === 'maid_meat' || pet.id === 'maid_pellet';
      const wantsFood = isMaid ? (pet.hunger < 48 || pet.order === 'come') : (pet.hunger < 76 || pet.order === 'come');
      if (wantsFood && Array.isArray(world.pellets) && world.pellets.length) {
        let bestP = pet.foodTarget && world.pellets.includes(pet.foodTarget) && (!isMaid || (pet.foodTarget.age || 0) >= 12) ? pet.foodTarget : null;
        if (!bestP) {
          let bestPD = Infinity;
          for (const p of world.pellets) {
            if (isMaid && (p.age || 0) < 12) continue;
            const d = Math.hypot(p.x - pet.x, p.y - pet.y);
            if (d < bestPD) { bestPD = d; bestP = p; }
          }
        }
        pet.foodTarget = bestP;
        if (bestP) {
          const fSpd = pet.id === 'starfish' ? 125 : 220;
          const d = steerPet(pet, bestP.x, bestP.y, fSpd, dt, 6.0);
          if (d < 46) {
            const idx = world.pellets.indexOf(bestP);
            if (idx >= 0) world.pellets.splice(idx, 1);
            pet.foodTarget = null;
            pet.hunger = Math.min(100, pet.hunger + (bestP.kind === 'meat' ? 42 : 34));
            pet.stamina = Math.min(100, pet.stamina + 28);
            pet.resting = false;
            if (pet.order === 'come' && pet.hunger >= 75) pet.order = 'auto';
            fxPuffs.push({ x: pet.x, y: pet.y - 14, col: '#fde047', r: 4.5, life: 0.55, max: 0.55 });
            soundEffect('eat', pet.x, pet.y);
          }
          continue;
        }
      } else {
        pet.foodTarget = null;
      }

      // Priority 3: OBEY "GỌI LẠI ĂN" (come to camera center if no pellets yet)
      if (pet.order === 'come') {
        const tx = clamp(world.cam.x || world.w * 0.5, 100, world.w - 100);
        const ty = pet.id === 'starfish' ? floorY - 12 : clamp(world.cam.y || world.h * 0.55, WATER_TOP + 90, floorY - 60);
        const d = steerPet(pet, tx, ty, pet.id === 'starfish' ? 120 : 210, dt, 5.2);
        if (d <= 45) pet.order = 'auto';
        continue;
      }

      // Priority 4: SELF-SUFFICIENT FORAGING ON LIVING REEFS / GRASS / WASTE when hungry (< 52) & no pellets dropped!
      if (pet.hunger < 52 && pet.grazeCd <= 0) {
        // First check bottom waste for Starfish
        if (pet.id === 'starfish' && world.wastes.length) {
          let bestW = world.wastes[0], bestWD = Math.hypot(bestW.x - pet.x, bestW.y - pet.y);
          for (const w of world.wastes) {
            const d = Math.hypot(w.x - pet.x, w.y - pet.y);
            if (d < bestWD) { bestWD = d; bestW = w; }
          }
          const d = steerPet(pet, bestW.x, floorY - 12, 105, dt, 4.8);
          if (d < 52) {
            const idx = world.wastes.indexOf(bestW);
            if (idx >= 0) world.wastes.splice(idx, 1);
            world.nh3 = Math.max(0, world.nh3 - 0.9);
            pet.hunger = Math.min(100, pet.hunger + 24);
            pet.stamina = Math.min(100, pet.stamina + 18);
            pet.workCount++;
            fertilizeNearestReef(pet.x, 4, 0.025);
          }
          continue;
        }
        // Otherwise graze gently on any healthy Living Reef / kelp grass!
        let bestK = null, bestKD = Infinity;
        for (const k of (world.kelps || [])) {
          if ((k.hp ?? 0) > 28) {
            const d = Math.abs(k.x - pet.x);
            if (d < bestKD) { bestKD = d; bestK = k; }
          }
        }
        if (bestK) {
          const ty = pet.id === 'starfish' ? floorY - 12 : floorY - 56;
          const d = steerPet(pet, bestK.x, ty, pet.id === 'starfish' ? 105 : 185, dt, 4.8);
          if (d < 52) {
            bestK.hp = Math.max(15, bestK.hp - 2.5);
            pet.hunger = Math.min(100, pet.hunger + 26);
            pet.stamina = Math.min(100, pet.stamina + 22);
            pet.grazeCd = 2.5;
            pet.resting = false;
            fxPuffs.push({ x: pet.x, y: pet.y - 12, col: '#6ee7b7', r: 4.5, life: 0.6, max: 0.6 });
          }
          continue;
        }
      }

      // Priority 5: Nest & Tank Defense during Boss Raids! (Combat guardian pets only; maids & free reindeer stay safe!)
      if (activeBoss && !pet.resting && pet.id !== 'reindeer' && pet.id !== 'maid_meat' && pet.id !== 'maid_pellet') {
        const anchorEgg = pet.id === 'seahorse' && Array.isArray(world.eggs) && world.eggs.length ? world.eggs[0] : null;
        const tx = anchorEgg && Math.hypot(activeBoss.x - anchorEgg.x, activeBoss.y - anchorEgg.y) > 260 ? anchorEgg.x : activeBoss.x;
        const ty = pet.id === 'starfish' ? floorY - 12 : (anchorEgg && tx === anchorEgg.x ? anchorEgg.y - 24 : activeBoss.y);
        const gSpd = pet.id === 'dolphin' ? 190 : (pet.id === 'seahorse' ? 165 : 68);
        steerPet(pet, tx, ty, gSpd, dt, 5.2);
        pet.stamina = Math.max(0, pet.stamina - 2.2 * dt);
        const distBoss = Math.hypot(activeBoss.x - pet.x, activeBoss.y - pet.y);
        if (distBoss < 135 && pet.atkCd <= 0) {
          pet.atkCd = pet.id === 'dolphin' ? 1.9 : 2.5;
          const atk = petAtk(pet.id);
          pet.guardDmg += atk;
          soundEffect('hit', activeBoss.x, activeBoss.y);
          if (typeof addShockwave === 'function') addShockwave(pet.x, pet.y, '#38bdf8', 58);
          addPopup(activeBoss.x, activeBoss.y - 42, `🛡️ ${def.name} -${atk}`, '#67e8f9');
          const bossSlain = typeof window.applyRaidHitToActor === 'function'
            ? window.applyRaidHitToActor(activeBoss, atk, def.name, null, false)
            : ((activeBoss.hp = Math.max(0, activeBoss.hp - atk)) <= 0);
          if (bossSlain) continue;
          // Boss retaliates! Pet can fall in battle and revive later
          const retal = Math.round((16 + Math.random() * 14) * (world.eventState?.bossDmgMul || 1));
          damagePet(pet, retal);
        }
        continue;
      }

      if (pet.resting) {
        // Resting & slowly recovering stamina smoothly (faster when not starving)
        pet.stamina = Math.min(100, pet.stamina + (pet.hunger >= 25 ? 7.5 : 3.0) * dt);
        const rx = clamp(pet.x + pet.dir * 40, 90, world.w - 90);
        steerPet(pet, rx, pet.id === 'starfish' ? floorY - 12 : pet.y, 18, dt, 2.5);
        continue;
      }

      if (pet.id === 'starfish') {
        // Lock bottom cleanup target smoothly across the seabed (glide gently back to floor instead of teleporting!)
        const corpses = world.corpses || [];
        let targetCorpse = pet.cleanTarget?.kind === 'corpse' && corpses.includes(pet.cleanTarget.ref) && pet.cleanTarget.ref.mass > 0 ? pet.cleanTarget.ref : null;
        if (!targetCorpse) {
          let bestCD = 1400;
          for (const c of corpses) {
            if (c.mass <= 0) continue;
            const d = Math.abs(c.x - pet.x);
            if (d < bestCD) { bestCD = d; targetCorpse = c; }
          }
          if (targetCorpse) pet.cleanTarget = { kind: 'corpse', ref: targetCorpse };
        }
        if (targetCorpse) {
          const d = steerPet(pet, targetCorpse.x, floorY - 12, 82, dt, 4.5);
          if (d <= 30) {
            targetCorpse.mass = Math.max(0, targetCorpse.mass - 12 * dt);
            world.nh3 = Math.max(0, world.nh3 - 0.55 * dt);
            pet.hunger = Math.min(100, pet.hunger + 10 * dt);
            if (targetCorpse.mass <= 0) {
              pet.cleanTarget = null;
              pet.workCount++;
              fertilizeNearestReef(targetCorpse.x, 6, 0.035);
              fxPuffs.push({ x: targetCorpse.x, y: floorY - 12, col: '#f472b6', r: 6, life: 0.7, max: 0.7 });
              addPopup(pet.x, pet.y - 30, '⭐ Dọn sạch xác cá!', '#f9a8d4');
            }
          }
          continue;
        }
        let targetW = pet.cleanTarget?.kind === 'waste' && world.wastes.includes(pet.cleanTarget.ref) ? pet.cleanTarget.ref : null;
        if (!targetW) {
          let bestD = 1400;
          for (const w of world.wastes) {
            const d = Math.abs(w.x - pet.x);
            if (d < bestD) { bestD = d; targetW = w; }
          }
          pet.cleanTarget = targetW ? { kind: 'waste', ref: targetW } : null;
        }
        if (targetW) {
          const d = steerPet(pet, targetW.x, floorY - 12, 62, dt, 4.5);
          pet.stamina = Math.max(0, pet.stamina - 1.5 * dt);
          if (d < 44) {
            const idx = world.wastes.indexOf(targetW);
            const lv = petLevel(pet.id);
            if (idx >= 0) world.wastes.splice(idx, 1);
            pet.cleanTarget = null;
            world.nh3 = Math.max(0, world.nh3 - (lv >= 3 ? 1.8 : 0.9));
            pet.hunger = Math.min(100, pet.hunger + 14);
            pet.workCount++;
            fertilizeNearestReef(pet.x, lv >= 2 ? 8 : 4, lv >= 2 ? 0.05 : 0.025);
          }
        } else {
          pet.stamina = Math.min(100, pet.stamina + 2.5 * dt);
          patrolPet(pet, 32 * petSpdMul(pet.id), floorY - 16, floorY - 12, dt, 180, 380);
        }
      } else if (pet.id === 'seahorse') {
        const lv = petLevel(pet.id);
        const trList = Array.isArray(world.treasures) ? world.treasures : [];
        let target = pet.gemTarget && trList.includes(pet.gemTarget) ? pet.gemTarget : null;
        if (!target) {
          let bestD = Infinity;
          for (const tr of trList) {
            if (tr.age < 0.7) continue;
            const d = Math.hypot(tr.x - pet.x, tr.y - pet.y);
            if (d < bestD) { bestD = d; target = tr; }
          }
          pet.gemTarget = target;
        }
        if (target) {
          const len = steerPet(pet, target.x, target.y, 188 * petSpdMul(pet.id), dt, 5.5);
          pet.stamina = Math.max(0, pet.stamina - 2.6 * dt);
          pet.hunger = Math.max(0, pet.hunger - 0.55 * dt);
          if (len < 42) {
            const idx = world.treasures.indexOf(target);
            if (idx >= 0) {
              const bonusPct = lv >= 3 ? 0.30 : lv >= 2 ? 0.15 : 0;
              const trVal = target.value || 40;
              window.collectTreasure?.(idx, 'Cá Ngựa Lam');
              if (bonusPct > 0 && isSurvival()) {
                const extra = Math.max(5, Math.round(trVal * bonusPct));
                window.FishEconomy?.credit?.(extra, 'Thưởng Cá Ngựa Lv.' + lv);
                addPopup(pet.x, pet.y - 26, `+${extra} xu!`, '#fde047');
              }
              pet.workCount++;
            }
            pet.gemTarget = null;
          }
        } else {
          pet.stamina = Math.min(100, pet.stamina + 3.2 * dt);
          patrolPet(pet, 68 * petSpdMul(pet.id), WATER_TOP + 120, floorY - 100, dt);
        }
      } else if (pet.id === 'dolphin') {
        const lv = petLevel(pet.id);
        patrolPet(pet, 138 * petSpdMul(pet.id), WATER_TOP + 120, Math.max(WATER_TOP + 220, floorY - 220), dt, 320, 620);
        world.o2 = Math.min(100, world.o2 + (lv >= 3 ? 0.78 : lv >= 2 ? 0.56 : 0.35) * dt);
        if (lv >= 2) {
          const calmRate = (lv >= 3 ? 6.0 : 3.5) * dt;
          for (const f of world.fishes) {
            if (f.dynamics && f.dynamics.stress > 0 && Math.abs(f.x - pet.x) < 230 && Math.abs(f.y - pet.y) < 180) {
              f.dynamics.stress = Math.max(0, f.dynamics.stress - calmRate);
            }
          }
          if (lv >= 3 && world.eventState?.active === 'diver_thief' && Array.isArray(world.eventState.actors)) {
            for (const a of world.eventState.actors) {
              if (a && a.hp > 0 && Math.hypot(a.x - pet.x, a.y - pet.y) < 220) {
                a.vx = (a.vx || 0) * 0.72; a.vy = (a.vy || 0) * 0.72;
              }
            }
          }
        }
        pet.stamina = Math.max(0, pet.stamina - 1.9 * dt);
        pet.hunger = Math.max(0, pet.hunger - 0.45 * dt);
        if (pet.cd <= 0) {
          pet.cd = 0.24;
          if (Array.isArray(world.bubbles) && world.bubbles.length < 180) {
            world.bubbles.push({ x: pet.x - pet.dir * 38, y: pet.y + 8, r: 2.6 + Math.random() * 2.4, vy: -46 - Math.random() * 24, wobble: Math.random() * 6 });
          }
        }
      } else if (pet.id === 'maid_meat' || pet.id === 'maid_pellet') {
        if ((pet.pauseUntil || 0) > world.timeSec) {
          pet.stamina = Math.min(100, pet.stamina + 3.0 * dt);
          const drag = Math.exp(-3.5 * dt);
          pet.vx = (pet.vx || 0) * drag;
          pet.vy = (pet.vy || 0) * drag;
          pet.x = clamp(pet.x + pet.vx * dt, 48, world.w - 48);
          pet.y = clamp(pet.y + pet.vy * dt + Math.sin(world.timeSec * 2.2 + pet.phase) * 6 * dt, WATER_TOP + 58, floorY - 28);
          continue;
        }
        const lv = petLevel(pet.id);
        const foodType = pet.id === 'maid_meat' ? 'meat' : 'pellet';
        const isMeat = foodType === 'meat';
        const rawCost = isMeat ? (window.FishEconomy?.COST?.meat || 12) : (window.FishEconomy?.COST?.feed || 5);
        const cost = Math.max(1, Math.round(rawCost * (lv >= 3 ? 0.65 : lv >= 2 ? 0.80 : 1)));
        const allowFighterMeat = pet.id === 'maid_meat' && !hasPet('maid_pellet');
        const maidEligible = f => {
          if (!f || f.isBoss || f.isArenaNpc || f.isKeeper || f.onDryRock || f.hiddenInCave || f.hp <= 0) return false;
          if ((f.hunger ?? 100) >= 70) return false;
          if ((world.timeSec - (f._maidFedAt || -999)) < 8.0) return false;
          const isCarn = f.p?.group === 'predator' || f.p?.diet === 'carnivore';
          if (pet.id === 'maid_meat') {
            if (!isCarn && !(allowFighterMeat && f.p?.group === 'fighter' && f.p?.diet !== 'herbivore')) return false;
          } else if (isCarn) return false;
          return !(Array.isArray(world.pellets) && world.pellets.some(p => p.type === foodType && Math.abs(p.x - f.x) < 165 && p.y <= f.y + 90));
        };
        let target = pet.maidTargetUid ? world.fishes.find(f => f.uid === pet.maidTargetUid && maidEligible(f)) : null;
        if (!target) {
          let bestScore = Infinity;
          for (const f of world.fishes) {
            if (!maidEligible(f)) continue;
            const sc = (f.hunger || 0) * 8 + Math.hypot(f.x - pet.x, f.y - pet.y) * 0.15;
            if (sc < bestScore) { bestScore = sc; target = f; }
          }
          pet.maidTargetUid = target ? target.uid : null;
        }
        if (target) {
          const isBottomCrawler = typeof isCrawler === 'function' ? isCrawler(target) : (target.p?.group === 'bottom');
          const frontX = clamp(target.x + (target.facing || 1) * 32, 60, world.w - 60);
          const highBandY = isBottomCrawler
            ? clamp(world.h * 0.44, WATER_TOP + 260, floorY - 320)
            : clamp(WATER_TOP + 135 + ((pet.uid || 1) % 3) * 48 + Math.sin(world.timeSec * 0.9 + pet.phase) * 35, WATER_TOP + 92, WATER_TOP + 320);
          const len = steerPet(pet, frontX, highBandY, 215, dt, 6.2);
          pet.stamina = Math.max(0, pet.stamina - 1.5 * dt);
          pet.hunger = Math.max(0, pet.hunger - 0.35 * dt);
          if (len < 42 && pet.cd <= 0) {
            pet.dir = target.x >= pet.x ? 1 : -1;
            const canPay = !isSurvival() || (window.FishEconomy?.account?.().cash >= cost && window.FishEconomy.spend(cost, isMeat ? 'Mèo Hầu Gái rải thịt' : 'Mèo Hầu Gái rải cám'));
            if (canPay) {
              const dropX = clamp(pet.x + pet.dir * 18, 40, world.w - 40);
              const dropY = clamp(pet.y + 16, WATER_TOP + 42, floorY - 120);
              const count = isMeat ? 6 : 14;
              if (typeof window.spawnFoodPellet === 'function') {
                for (let k = 0; k < count; k++) {
                  const spread = (k / Math.max(1, count - 1) - 0.5) * (isMeat ? 130 : 165) + (Math.random() - 0.5) * 28;
                  window.spawnFoodPellet(
                    clamp(dropX + spread * 0.55, 24, world.w - 24),
                    clamp(dropY + (Math.random() - 0.5) * 20, WATER_TOP + 16, floorY - 60),
                    foodType,
                    { vx: spread * 0.72 + (Math.random() - 0.5) * 30, vy: 8 + Math.random() * 34 }
                  );
                }
              }
              target._maidFedAt = world.timeSec;
              if (lv >= 3 && target.dynamics) target.dynamics.stress = Math.max(0, target.dynamics.stress - 10);
              pet.maidTargetUid = null;
              pet.workCount++;
              pet.pauseUntil = world.timeSec + (lv >= 3 ? 2.4 : lv >= 2 ? 3.2 : 4.0);
              pet.cd = lv >= 3 ? 2.6 : lv >= 2 ? 3.5 : 4.5;
              fxPuffs.push({ x: dropX, y: dropY, col: isMeat ? '#fca5a5' : '#fde047', r: 6.5, life: 0.7, max: 0.7 });
              addPopup(pet.x, pet.y - 36, isMeat ? '🍖 Rải thịt từ trên cao!' : '🥣 Rải cám từ trên cao!', isMeat ? '#fda4af' : '#fde047');
              soundEffect(isMeat ? 'meat' : 'feed', dropX, dropY);
            } else {
              pet.maidTargetUid = null;
              pet.pauseUntil = world.timeSec + 4.0;
              pet.cd = 6.5;
            }
          }
        } else {
          pet.stamina = Math.min(100, pet.stamina + 3.5 * dt);
          patrolPet(pet, 74, WATER_TOP + 95, Math.min(floorY - 260, WATER_TOP + 360), dt);
        }
      } else if (pet.id === 'reindeer') {
        const lv = petLevel(pet.id);
        pet.stamina = Math.min(100, pet.stamina + 3.2 * dt);
        patrolPet(pet, 94 * petSpdMul(pet.id), WATER_TOP + 115, floorY - 115, dt);
        if (lv >= 2 && isSurvival() && world.nh3 < 35 && (world.dayCount || 1) > lastReindeerGiftDay && world.dayFloat > 0.35) {
          lastReindeerGiftDay = world.dayCount || 1;
          const gift = lv >= 3 ? 260 : 120;
          window.FishEconomy?.credit?.(gift, 'Quà hàng ngày Tuần Lộc Lv.' + lv);
          addPopup(pet.x, pet.y - 34, `🎁 +${gift} xu!`, '#fde047');
          window.addLog?.(`🦌 Tuần Lộc Lv.${lv} tặng quà bể sạch <b>+${gift} xu</b>!`, 'birth');
        }
        if (lv >= 3) {
          for (const f of world.fishes) {
            if (Math.abs(f.x - pet.x) < 220 && Math.abs(f.y - pet.y) < 180) {
              f.stamina = Math.min(100, (f.stamina ?? 100) + 4 * dt);
              if (f.dynamics && f.dynamics.stress > 0) f.dynamics.stress = Math.max(0, f.dynamics.stress - 3 * dt);
            }
          }
        }
        if (pet.cd <= 0) {
          pet.cd = 0.85;
          fxPuffs.push({ x: pet.x - pet.dir * 26, y: pet.y - 6, col: '#fde047', r: 3.4, life: 0.55, max: 0.55 });
        }
      }
    }

    for (let i = fxPuffs.length - 1; i >= 0; i--) {
      const p = fxPuffs[i];
      p.life -= dt;
      p.y -= 18 * dt;
      if (p.life <= 0) fxPuffs.splice(i, 1);
    }
  }

  function render(ctx) {
    ensureSprites();
    // 1. Render organic bottom waste specks + toxic seabed haze when rotting accumulates
    if (Array.isArray(world.wastes) && world.wastes.length) {
      ctx.save();
      let rotN = 0;
      for (const w of world.wastes) {
        if (w.rotting) {
          rotN++;
          ctx.fillStyle = 'rgba(132, 204, 22, 0.24)';
          ctx.beginPath();
          ctx.arc(w.x, w.y - 2, w.r * 3.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = w.rotting
          ? 'rgba(101, 133, 46, 0.92)'
          : (w.kind === 'large' ? 'rgba(120, 86, 54, 0.85)' : 'rgba(148, 120, 84, 0.75)');
        ctx.beginPath();
        ctx.ellipse(w.x, w.y, w.r * 1.2, w.r * 0.8, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      if (rotN >= 8) {
        const floorY = world.h - SAND_H;
        const hazeA = Math.min(0.32, (rotN - 7) * 0.016);
        const hg = ctx.createLinearGradient(0, floorY - 120, 0, floorY + 12);
        hg.addColorStop(0, 'rgba(132, 204, 22, 0)');
        hg.addColorStop(1, `rgba(101, 163, 13, ${hazeA.toFixed(3)})`);
        ctx.fillStyle = hg;
        ctx.fillRect(0, floorY - 120, world.w, 132);
      }
      ctx.restore();
    }

    // 2. Render bio-slime detox glow on Sứa Buồm Xanh (1013064)
    for (const f of world.fishes) {
      if (f.id === 1013064 && (f.slimeGlow || 0) > 0.05) {
        ctx.save();
        ctx.globalAlpha = f.slimeGlow * 0.34;
        ctx.fillStyle = '#34d399';
        ctx.beginPath(); ctx.arc(f.x, f.y, 34, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    // 3. Render Owned Ecosystem Helper Pets
    for (const pet of petActors.values()) {
      const frames = SPR[pet.id];
      const im = frames && frames[Math.floor(pet.frameT) % frames.length];
      const isMaid = pet.id === 'maid_meat' || pet.id === 'maid_pellet';
      const bobY = isMaid ? Math.sin(world.timeSec * 4.8 + pet.phase) * 3.5 : 0;
      ctx.save();
      ctx.translate(pet.x, pet.y + bobY);
      const flip = (pet.id === 'dolphin' || isMaid || pet.id === 'reindeer') ? (pet.dir < 0 ? -1 : 1) : (pet.id === 'seahorse' ? (pet.dir > 0 ? -1 : 1) : 1);
      ctx.scale(flip, 1);
      if (isMaid) ctx.rotate(Math.sin(world.timeSec * 4.2 + pet.phase) * 0.06);
      if (pet.resting) ctx.globalAlpha = 0.72;
      if (pet.hitFlash > 0) ctx.globalAlpha = 0.55;
      const w = pet.id === 'dolphin' ? 114 : (pet.id === 'seahorse' ? 56 : (isMaid ? 66 : (pet.id === 'reindeer' ? 76 : 62)));
      const h = pet.id === 'dolphin' ? 72 : (pet.id === 'seahorse' ? 78 : (isMaid ? 71 : (pet.id === 'reindeer' ? 63 : 61)));
      if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, -w * 0.5, -h * 0.5, w, h);
      else { ctx.fillStyle = '#34d399'; ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      if (pet.id === 'reindeer') {
        ctx.save();
        ctx.font = '13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🎁', pet.x, pet.y - 36);
        ctx.restore();
      } else if (isMaid) {
        ctx.save();
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(pet.id === 'maid_meat' ? '🍖' : '🥣', pet.x, pet.y - 38 + bobY);
        ctx.restore();
      }
      if (selectedPetId === pet.id) {
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.arc(pet.x, pet.y, pet.id === 'dolphin' ? 54 : 40, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      if (pet.hp < pet.maxHp * 0.98) {
        const bw = 44, bx = pet.x - bw * 0.5, by = pet.y - (pet.id === 'seahorse' ? 46 : 40);
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(bx, by, bw, 4);
        ctx.fillStyle = pet.hp / pet.maxHp > 0.45 ? '#10b981' : '#f43f5e';
        ctx.fillRect(bx, by, bw * clamp(pet.hp / pet.maxHp, 0, 1), 4);
        ctx.restore();
      }
      if (pet.resting || (pet.hunger ?? 100) < 42 || (pet.stamina ?? 100) < 30) {
        ctx.save();
        ctx.font = 'bold 11px system-ui,sans-serif';
        ctx.textAlign = 'center';
        const tag = (pet.hunger ?? 100) < 25 ? '🍽️ Đói!' : (pet.resting ? '💤 Nghỉ hồi sức' : `⚡ ${Math.round(pet.stamina || 0)}%`);
        ctx.fillStyle = (pet.hunger ?? 100) < 25 ? '#fca5a5' : '#fde68a';
        ctx.fillText(tag, pet.x, pet.y - (pet.id === 'seahorse' ? 44 : 38));
        ctx.restore();
      }
    }

    // 4. Cleaning / sifting sparkles
    if (fxPuffs.length) {
      ctx.save();
      for (const p of fxPuffs) {
        ctx.globalAlpha = clamp(p.life / p.max, 0, 1) * 0.85;
        ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  function shopHtml(cash) {
    const owned = new Set(ownedList());
    return `<div class="tide-bm-head" style="margin-top:12px"><h3>🐾 Pet Hệ Sinh Thái (Vĩnh Viễn · Nâng cấp tới Lv.3)</h3><small>Tự dọn đáy, rải cám/thịt từ trên cao, gom ngọc, sục O₂, Tuần Lộc tặng quà &amp; mở khóa kỹ năng mới bằng xu</small></div><div class="tide-stock">${PET_IDS.map(id => {
      const d = PET_DEFS[id];
      const has = owned.has(id);
      const rev = has && isReviving(id);
      const lv = petLevel(id);
      const nextCost = lv < 3 ? PET_UPG_COSTS[lv] : 0;
      const revCost = instantReviveCost(id);
      const skills = PET_SKILLS[id] || [];
      let actionBtn = '';
      if (!has) {
        actionBtn = `<button class="hf-btn hf-btn-green" onclick="EcoCrew.buyPet('${id}')" ${isSurvival() && cash < d.price ? 'disabled' : ''}><img src="ui/hf/coin.png" alt="">${window.FishEconomy?.fmt?.(d.price) || d.price + ' xu'} · Mua</button>`;
      } else if (rev) {
        actionBtn = `<button class="hf-btn hf-btn-yellow" onclick="EcoCrew.instantRevivePet('${id}')" ${isSurvival() && cash < revCost ? 'disabled' : ''}>⚡ Hồi sinh ngay (${window.FishEconomy?.fmt?.(revCost) || revCost + ' xu'})</button>`;
      } else if (lv < 3) {
        actionBtn = `<button class="hf-btn hf-btn-yellow" onclick="EcoCrew.upgradePet('${id}')" ${isSurvival() && cash < nextCost ? 'disabled' : ''}>⭐ Lên Lv.${lv + 1} · ${window.FishEconomy?.fmt?.(nextCost) || nextCost + ' xu'}</button>`;
      } else {
        actionBtn = `<button class="hf-btn hf-btn-blue" disabled>👑 Tối thượng (Lv.3)</button>`;
      }
      const extraHint = has && lv < 3 ? `<small style="color:#fde047">⭐ Lv.${lv + 1}: ${skills[lv - 1]}</small>` : (has && lv >= 3 ? `<small style="color:#86efac">👑 ${skills[1]}</small>` : '');
      return `<article><img src="${d.icon}" alt="${d.name}"><div><b>${d.name}${has ? ' · Lv.' + lv : ''}</b><small>${d.role}</small>${extraHint}${actionBtn}</div></article>`;
    }).join('')}</div>`;
  }

  window.EcoCrew = {
    PET_DEFS,
    PET_IDS,
    hasPet,
    ownedList,
    petLevel,
    validPets,
    validRevive,
    validLevels,
    isReviving,
    buyPet,
    upgradePet,
    instantRevivePet,
    toggleSandboxPet,
    setPetOrder,
    damagePet,
    handleClick,
    clearSelection,
    renderInspector,
    tick,
    render,
    shopHtml,
    reset,
    _actors: () => petActors,
  };
})();
