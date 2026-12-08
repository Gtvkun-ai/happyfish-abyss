'use strict';
// FishCast: Tactical 3-depth net-casting & tension-reeling minigame with bait, net upgrades, mutant fish & sunken chests.
(() => {
  const CAST_COST = 45;
  const CHILL_COST = 15;
  const CAST_COOLDOWN = 90;
  const W = 520, H = 246;
  const ZONE_Y = [46, 114, 178, H - 10]; // 0: Shallow, 1: Mid (Net Lv.1), 2: Abyss (Net Lv.2)
  const BAITS = {
    basic: { id: 'basic', name: 'Mồi thường', cost: 0,  desc: 'Tiêu chuẩn' },
    meat:  { id: 'meat',  name: 'Mồi thịt',   cost: 25, desc: '+Tỷ lệ Chiến binh & Săn mồi' },
    glow:  { id: 'glow',  name: 'Mồi phát quang', cost: 55, desc: '+Cá Đột biến màu & Rương báu' },
  };
  const RARE_COLORS = [
    { label: 'Hoàng Kim', tint: [1.35, 1.18, 0.58] },
    { label: 'Bạch Tạng', tint: [1.35, 1.32, 1.32] },
    { label: 'Tím Vực Sâu', tint: [1.18, 0.72, 1.38] },
    { label: 'Ngọc Bích', tint: [0.68, 1.32, 1.18] },
  ];
  const iconCache = new Map();

  let raf = 0, lastTs = 0, justFinishedAt = -1000;
  let state = null;
  let holding = false;
  let selectedBait = 'basic';
  let castMode = 'pro'; // 'pro' = Đánh bắt chính | 'chill' = Spam giải trí không hồi chiêu
  let autoFish = false;
  let autoTimer = 0;

  const el = id => document.getElementById(id);
  const active = () => !!window.FishEconomy?.active();
  const isEmergencyFree = () => world.fishes.length === 0;
  const netLevel = () => window.FishEconomy?.upgradeLevel?.('net') || 0;
  const netRadius = () => 58 + netLevel() * 14;
  const maxUnlockedDepth = () => Math.min(2, netLevel()); // 0=Shallow, 1=Mid, 2=Abyss
  const dailyMax = () => (netLevel() >= 3 ? 3 : 2);

  function getIcon(url) {
    if (!url) return null;
    if (iconCache.has(url)) return iconCache.get(url);
    const img = new Image();
    img.src = url;
    iconCache.set(url, img);
    return img;
  }

  function pickPool(depth = 0, baitId = 'basic') {
    const all = Object.keys(SPECIES).map(Number).filter(id => !SPECIES[id]?.profile?.traits?.includes('spawningFrenzy'));
    const byGroup = g => all.filter(id => SPECIES[id]?.profile?.group === g);
    const r = Math.random();
    let group = 'prey';
    if (depth === 0 && baitId === 'basic') {
      // Conservative base odds for shallow basic casts
      if (r < 0.72) group = 'prey';
      else if (r < 0.90) group = 'support';
      else if (r < 0.97) group = 'bottom';
      else if (r < 0.997 || (world.dayCount || 1) < 2) group = 'fighter';
      else group = 'predator';
    } else if (depth === 1) {
      if (baitId === 'meat') {
        if (r < 0.30) group = 'prey';
        else if (r < 0.48) group = 'support';
        else if (r < 0.74) group = 'bottom';
        else if (r < 0.95) group = 'fighter';
        else group = 'predator';
      } else {
        if (r < 0.44) group = 'prey';
        else if (r < 0.64) group = 'support';
        else if (r < 0.86) group = 'bottom';
        else if (r < 0.97) group = 'fighter';
        else group = 'predator';
      }
    } else if (depth >= 2) {
      if (baitId === 'meat') {
        if (r < 0.16) group = 'support';
        else if (r < 0.44) group = 'bottom';
        else if (r < 0.80) group = 'fighter';
        else group = 'predator';
      } else {
        if (r < 0.25) group = 'prey';
        else if (r < 0.45) group = 'support';
        else if (r < 0.72) group = 'bottom';
        else if (r < 0.92) group = 'fighter';
        else group = 'predator';
      }
    } else {
      // Shallow with meat/glow bait
      if (r < 0.54) group = 'prey';
      else if (r < 0.76) group = 'support';
      else if (r < 0.91) group = 'bottom';
      else if (r < 0.985) group = 'fighter';
      else group = 'predator';
    }
    const list = byGroup(group);
    const pool = list.length ? list : all;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function spawnPreviewTargets(baitId = selectedBait) {
    const out = [];
    const maxD = maxUnlockedDepth();
    const counts = [4, 4, 3]; // 4 shallow, 4 mid, 3 abyss
    for (let d = 0; d < 3; d++) {
      const yMin = ZONE_Y[d] + 14, yMax = ZONE_Y[d + 1] - 14;
      for (let i = 0; i < counts[d]; i++) {
        const isChest = d >= 1 && i === counts[d] - 1 && Math.random() < (baitId === 'glow' ? (d === 2 ? 0.78 : 0.42) : (d === 2 ? 0.45 : 0.18));
        if (isChest) {
          out.push({
            kind: 'chest',
            depth: d,
            x: 56 + Math.random() * (W - 150),
            y: yMax - 4 - Math.random() * 10,
            vx: (Math.random() < 0.5 ? 1 : -1) * 10,
            dir: 1,
            bob: Math.random() * 6.28,
            size: 28,
            rare: true,
            mutant: false,
            locked: d > maxD,
          });
          continue;
        }
        const id = pickPool(d, baitId);
        const sp = SPECIES[id];
        const dir = Math.random() < 0.5 ? 1 : -1;
        const g = sp?.profile?.group || 'prey';
        const mutantChance = baitId === 'glow' ? (d === 2 ? 0.42 : d === 1 ? 0.28 : 0.16) : (d === 2 ? 0.16 : 0.05);
        const mutant = Math.random() < mutantChance;
        const rare = mutant || g === 'fighter' || g === 'predator';
        const spd = (rare ? 74 : g === 'bottom' ? 40 : 54) * (0.85 + Math.random() * 0.35);
        out.push({
          kind: 'fish',
          id,
          depth: d,
          group: g,
          x: 42 + Math.random() * (W - 135),
          y: yMin + Math.random() * Math.max(8, yMax - yMin),
          vx: dir * spd,
          dir,
          bob: Math.random() * 6.28,
          size: g === 'predator' ? 38 : (g === 'fighter' || g === 'bottom' ? 32 : 26),
          rare,
          mutant,
          locked: d > maxD,
        });
      }
    }
    return out;
  }

  function resetState(msg = '') {
    holding = false;
    justFinishedAt = -1000;
    const maxY = ZONE_Y[maxUnlockedDepth() + 1] - 14;
    state = {
      phase: 'idle',
      swimmers: spawnPreviewTargets(selectedBait),
      aimX: W * 0.44,
      aimY: clamp(H * 0.36, ZONE_Y[0] + 12, maxY),
      aimT: 0,
      pointerAim: false,
      castStart: { x: W * 0.44, y: 24 },
      castTarget: { x: W * 0.44, y: clamp(H * 0.36, ZONE_Y[0] + 12, maxY) },
      castProg: 0,
      hookedId: null,
      hookedKind: 'fish',
      hookedMutant: false,
      hookedDepth: 0,
      fishPos: 0.5,
      fishTarget: 0.5,
      fishTimer: 0.5,
      barPos: 0.5,
      barVel: 0,
      barHalf: 0.17,
      progress: 0.34,
      perfectTime: 0,
      reelElapsed: 0,
      result: null,
      status: msg || 'Chọn mồi rồi quăng lưới vào đúng bóng cá phát sáng hoặc Rương báu!',
    };
  }

  function castsLeftToday() {
    if (isEmergencyFree() || castMode === 'chill') return Infinity;
    const acc = window.FishEconomy?.account?.();
    const day = Math.max(1, world.dayCount || 1);
    const used = acc && acc.castDay === day ? (acc.castsToday || 0) : 0;
    return Math.max(0, dailyMax() - used);
  }

  function cooldownLeft() {
    if (isEmergencyFree() || castMode === 'chill') return 0;
    const acc = window.FishEconomy?.account?.();
    const last = acc?.lastCast ?? -999;
    return Math.max(0, Math.ceil(CAST_COOLDOWN - (world.timeSec - last)));
  }

  function totalCastCost() {
    if (isEmergencyFree()) return 0;
    if (castMode === 'chill') return CHILL_COST;
    return CAST_COST + (BAITS[selectedBait]?.cost || 0);
  }

  function canAffordCast() {
    if (isEmergencyFree()) return true;
    const cash = window.FishEconomy?.account?.()?.cash ?? 0;
    return cash >= totalCastCost();
  }

  function setMode(mode) {
    if (mode !== 'pro' && mode !== 'chill') return;
    if (state && state.phase !== 'idle' && state.phase !== 'result') return;
    castMode = mode;
    justFinishedAt = -1000;
    if (mode !== 'chill') autoFish = false;
    if (state) {
      state.swimmers = spawnPreviewTargets(mode === 'chill' ? 'basic' : selectedBait);
      state.status = mode === 'chill'
        ? '🎣 Chế độ Spam Rảnh Tay: 0s hồi chiêu, không giới hạn lượt (15 xu/lượt), có thể bật 🤖 Auto!'
        : '🕸️ Chế độ Đánh Bắt Chính: dùng mồi dụ & 3 tầng sâu săn cá hiếm + Rương báu!';
    }
    updateUI();
  }

  function toggleAuto() {
    if (castMode !== 'chill') setMode('chill');
    autoFish = !autoFish;
    autoTimer = 0.25;
    if (state) {
      state.status = autoFish
        ? '🤖 Đang bật Tự Động Câu Rảnh Tay! Ngồi ngắm hoặc bấm tắt Auto bất kỳ lúc nào.'
        : 'Đã tắt Tự Động Câu.';
    }
    updateUI();
  }

  function setBait(id) {
    if (!BAITS[id] || (state && state.phase !== 'idle' && state.phase !== 'result')) return;
    selectedBait = id;
    if (state) {
      state.swimmers = spawnPreviewTargets(selectedBait);
      state.status = `Đã chọn ${BAITS[id].name} (${BAITS[id].desc}).`;
    }
    updateUI();
  }

  function upgradeNetFromModal() {
    if (window.FishEconomy?.upgrade?.('net')) {
      if (state) state.swimmers = spawnPreviewTargets(selectedBait);
      updateUI();
    }
  }

  function updateUI() {
    const dlg = el('ecoCastModal');
    if (!dlg?.open || !state) return;
    const btn = el('castActionBtn');
    const st = el('castStatusText');
    const baitRow = el('castBaitRow');
    const cd = cooldownLeft();
    const free = isEmergencyFree();
    const left = castsLeftToday();
    const maxD = dailyMax();
    const nLv = netLevel();
    const cost = totalCastCost();

    if (baitRow) {
      const canEdit = state.phase === 'idle' || state.phase === 'result';
      const upgCost = [180, 360, 620][nLv] || 0;
      const upgBtn = nLv < 3
        ? `<button type="button" class="hf-chip cast-upg-chip" ${!canEdit ? 'disabled' : ''} onclick="FishCast.upgradeNet()" title="Mở tầng sâu hơn & lưới rộng hơn">⬆️ Lưới Lv.${nLv}→${nLv + 1} (${upgCost} xu)</button>`
        : `<span class="hf-chip active">🕸️ Lưới Lv.3</span>`;
      const modeTabs = `<button type="button" class="hf-chip ${castMode === 'pro' ? 'active' : ''}" ${!canEdit ? 'disabled' : ''} onclick="FishCast.setMode('pro')">🕸️ Đánh bắt</button><button type="button" class="hf-chip ${castMode === 'chill' ? 'active' : ''}" ${!canEdit ? 'disabled' : ''} onclick="FishCast.setMode('chill')" title="Spam không hồi chiêu · 15 xu/lượt">🎣 Spam rảnh tay</button>`;
      const extraRow = castMode === 'chill'
        ? `<button type="button" class="hf-chip ${autoFish ? 'active cast-auto-on' : ''}" onclick="FishCast.toggleAuto()" title="Tự động quăng & kéo liên tục">${autoFish ? '🤖 Auto: ĐANG CHẠY' : '🤖 Bật Auto Rảnh Tay'}</button>`
        : Object.values(BAITS).map(b =>
            `<button type="button" class="hf-chip ${selectedBait === b.id ? 'active' : ''}" ${!canEdit || free ? 'disabled' : ''} onclick="FishCast.setBait('${b.id}')" title="${b.desc}">${b.name}${b.cost ? ` +${b.cost}` : ''}</button>`
          ).join('');
      baitRow.innerHTML = modeTabs + extraRow + upgBtn;
    }

    if (st) st.textContent = state.status;
    if (!btn) return;
    if (state.phase === 'idle' || state.phase === 'result') {
      btn.disabled = (!free && castMode !== 'chill' && left <= 0) || cd > 0 || !canAffordCast() || world.speed === 0;
      btn.textContent = world.speed === 0
        ? 'Tiếp tục mô phỏng để quăng lưới'
        : free
          ? '🕸️ Vớt cá miễn phí (Bể = 0 · Spam thoải mái)'
          : castMode === 'chill'
            ? (autoFish ? '🤖 Đang Auto Spam... (Bấm để quăng ngay)' : `🎣 Spam quăng nhanh · ${cost} xu (Không hồi chiêu)`)
            : left <= 0
              ? `Hết lượt chính (0/${maxD} · Chuyển sang 🎣 Spam rảnh tay!)`
              : cd > 0
                ? `Chờ gió biển · ${cd}s (${left}/${maxD})`
                : `🕸️ Quăng lưới · ${cost} xu (${left}/${maxD})`;
    } else if (state.phase === 'aim') {
      btn.disabled = false;
      btn.textContent = '🎯 Quăng lưới tại đây! (Click nước / Space)';
    } else if (state.phase === 'sink') {
      btn.disabled = true;
      btn.textContent = '🌊 Lưới đang chìm...';
    } else if (state.phase === 'reel') {
      btn.disabled = false;
      btn.textContent = '🪢 GIỮ / NHẤP ĐỂ KÉO LÊN! (Giữ chuột / Space)';
    }
  }

  function startAim() {
    if (!active() || !FishEconomy.ready()) return;
    if (castMode !== 'chill' && performance.now() - justFinishedAt < 450) return;
    if (world.speed === 0) {
      FishEconomy.notice('Tiếp tục mô phỏng trước khi quăng lưới');
      return;
    }
    const free = isEmergencyFree();
    const isChill = castMode === 'chill';
    if (!free && !isChill && castsLeftToday() <= 0) {
      FishEconomy.notice('Hôm nay đã hết lượt chính — hãy chuyển sang chế độ 🎣 Spam rảnh tay!');
      return;
    }
    const cd = cooldownLeft();
    if (cd > 0) {
      FishEconomy.notice(`Chờ hồi chiêu quăng lưới (${cd}s)`);
      return;
    }
    const cost = totalCastCost();
    if (!free && !FishEconomy.spend(cost, isChill ? 'Spam quăng lưới giải trí' : ('Quăng lưới ra khơi (' + BAITS[selectedBait].name + ')'))) {
      if (autoFish) { autoFish = false; state.status = '🤖 Đã dừng Auto vì không đủ xu.'; updateUI(); }
      return;
    }
    if (window.FishEconomy && !isChill) {
      FishEconomy.markCast?.(!free);
    }
    state.swimmers = spawnPreviewTargets(isChill ? 'basic' : selectedBait);
    state.phase = 'aim';
    state.result = null;
    state.pointerAim = false;
    state.status = 'Ngắm đúng bóng cá phát sáng hoặc Rương báu rồi bấm Quăng lưới!';
    updateUI();
  }

  function throwNet(tx, ty) {
    if (!state || state.phase !== 'aim') return;
    const maxY = ZONE_Y[maxUnlockedDepth() + 1] - 10;
    state.castTarget = {
      x: clamp(tx ?? state.aimX, 42, W - 76),
      y: clamp(ty ?? state.aimY, ZONE_Y[0] + 8, maxY),
    };
    state.castProg = 0;
    state.phase = 'sink';
    state.status = 'Lưới đang bung xuống...';
    soundEffect('splash');
    updateUI();
  }

  function beginReel() {
    const tx = state.castTarget.x, ty = state.castTarget.y;
    const rad = netRadius();
    const depth = ty >= ZONE_Y[2] ? 2 : (ty >= ZONE_Y[1] ? 1 : 0);

    // Find best target actually inside the net radius (prioritize chest > mutant > rare > closest)
    let picked = null, bestScore = -1e9;
    for (const s of state.swimmers) {
      if (s.locked) continue;
      const dist = Math.hypot(s.x - tx, s.y - ty);
      if (dist <= rad) {
        const prio = (s.kind === 'chest' ? 140 : 0) + (s.mutant ? 110 : 0) + (s.rare ? 45 : 0) - dist;
        if (prio > bestScore) { bestScore = prio; picked = s; }
      }
    }

    const hitDirect = !!picked;
    const activeBait = castMode === 'chill' ? 'basic' : selectedBait;
    state.hookedDepth = picked ? picked.depth : depth;
    state.hookedKind = (castMode === 'chill' && picked?.kind === 'chest' && Math.random() < 0.7) ? 'fish' : (picked ? picked.kind : 'fish');
    state.hookedMutant = castMode === 'chill' ? (Math.random() < 0.04) : !!(picked && picked.mutant);
    state.hookedId = picked && state.hookedKind === 'fish' && picked.kind === 'fish' ? picked.id : pickPool(castMode === 'chill' ? Math.min(1, depth) : depth, activeBait);

    const sp = SPECIES[state.hookedId];
    const g = sp?.profile?.group || 'prey';
    const netBarBonus = netLevel() * 0.022;
    state.phase = 'reel';
    state.fishPos = 0.52;
    state.fishTarget = 0.35 + Math.random() * 0.3;
    state.fishTimer = 0.45;
    state.barPos = 0.5;
    state.barVel = 0;
    const baseHalf = state.hookedKind === 'chest' ? 0.15 : (g === 'fighter' || g === 'predator' || state.hookedMutant ? 0.145 : (g === 'bottom' ? 0.165 : 0.19));
    state.barHalf = Math.min(0.28, baseHalf + netBarBonus);
    state.progress = hitDirect ? 0.42 : 0.24;
    state.perfectTime = 0;
    state.reelElapsed = 0;
    holding = false;
    state.status = state.hookedKind === 'chest'
      ? '📦 Móc trúng RƯƠNG KHO BÁU! Giữ thanh xanh để kéo lên!'
      : state.hookedMutant
        ? '✨ Mắc CÁ ĐỘT BIẾN MÀU! Giữ chuẩn thanh xanh để nhận thưởng Perfect!'
        : hitDirect
          ? '🎯 Lưới chụp trúng mục tiêu! Giữ thanh xanh khớp với cá!'
          : '🌊 Mắc 1 con cá lạc! Giữ thanh xanh khớp với cá để kéo lên!';
    updateUI();
  }

  function finishCatch(success) {
    holding = false;
    justFinishedAt = performance.now();
    const id = state.hookedId;
    const sp = SPECIES[id];
    const vi = sp?.profile?.vi || 'Cá biển';
    const isChest = state.hookedKind === 'chest';
    const acc = state.perfectTime / Math.max(0.5, state.reelElapsed);
    const isPerfect = success && (acc >= 0.72 || state.perfectTime >= 1.5);

    if (!success && isEmergencyFree()) {
      success = true;
    }

    if (!success) {
      state.phase = 'result';
      state.result = { ok: false, title: isChest ? '💨 Rương kho báu bị tuột dây chìm lại đáy vực!' : `💨 ${vi} đã vùng thoát khỏi lưới!` };
      state.status = state.result.title;
      addLog(isChest ? '🕸️ Tuột mất Rương Kho Báu dưới đáy vực.' : `🕸️ Quăng lưới sổng mất <b>${vi}</b>.`, 'env');
      updateUI();
      return;
    }

    // Sunken Treasure Chest catch!
    if (isChest) {
      const cashBonus = (isPerfect ? 95 : 55) + Math.floor(Math.random() * 45);
      FishEconomy.credit(cashBonus, 'Rương Kho Báu dưới đáy');
      FishEconomy.addTreasure('chest', 1);
      const pearlDrop = state.hookedDepth >= 2 && isPerfect && Math.random() < 0.25;
      if (pearlDrop) FishEconomy.grantSoulPearl(1);
      state.phase = 'result';
      state.result = {
        ok: true,
        chest: true,
        title: `📦 Kéo được RƯƠNG KHO BÁU! (+1 Rương 195 xu & +${cashBonus} xu${pearlDrop ? ' & +1 Ngọc Hoàn Hồn!' : ''})`,
        sub: isPerfect ? '✨ Kéo PERFECT! Vào Bán cá để bán Rương lấy xu.' : 'Vào Bán cá → Kho Báu Vật để bán lấy xu.',
      };
      state.status = state.result.title + ' ' + state.result.sub;
      addLog(`📦 Quăng lưới kéo được <b>Rương Kho Báu Biển</b> (+${cashBonus} xu)${pearlDrop ? ' và <b>+1 Ngọc Hoàn Hồn</b>!' : '!'}`, 'birth');
      soundEffect('birth');
      FishEconomy.save();
      FishEconomy.refresh?.();
      updateUI();
      return;
    }

    const wildGrowth = 0.78 + Math.random() * 0.14;
    const canFit = FishEconomy.canAdd(id, wildGrowth);
    if (canFit && typeof spawnFish === 'function') {
      const fish = spawnFish(id, undefined, undefined, wildGrowth, false, null, null, false, false);
      if (fish) {
        fish.hunger = 68;
        let bonusTag = '';
        if (state.hookedMutant || (isPerfect && Math.random() < 0.22)) {
          const col = RARE_COLORS[Math.floor(Math.random() * RARE_COLORS.length)];
          fish.genes.tint = [...col.tint];
          fish.genes.colorLabel = col.label;
          bonusTag += ` · 🎨 ${col.label}`;
        }
        if (isPerfect) {
          fish.genes.sizeGene = Math.min(1.4, (fish.genes.sizeGene || 1) * 1.12);
          fish.genes.speedGene = Math.min(1.38, (fish.genes.speedGene || 1) * 1.10);
          fish.genes.immuneGene = Math.min(1.5, (fish.genes.immuneGene || 1) * 1.12);
          fish.speedMul = fish.genes.speedGene;
          const gemId = 'fish_' + id;
          FishEconomy.addTreasure(gemId, 1);
          const gName = window.getTreasureDef?.(gemId)?.name || 'Báu vật';
          bonusTag += ` · ✨ PERFECT (+1 ${gName})`;
        }
        state.phase = 'result';
        state.result = {
          ok: true,
          id,
          perfect: isPerfect,
          title: `🎣 Bắt được ${vi}!${bonusTag}`,
          sub: `Đã thả vào bể (${sp.profile.role}).`,
        };
        state.status = state.result.title + ' ' + state.result.sub;
        addPopup(fish.x, fish.y - 28, isPerfect ? `✨ PERFECT: ${vi}!` : `🕸️ +${vi}!`, isPerfect ? '#fde047' : '#6ee7b7');
        addLog(`🕸️ Quăng lưới bắt được <b>${vi}</b>${bonusTag} đưa vào bể!`, 'birth');
        soundEffect('birth');
        FishEconomy.save();
        FishEconomy.refresh?.();
        updateUI();
        return;
      }
    }

    // Tank full -> sell fresh catch directly at the dock!
    const dockPay = Math.max(25, Math.round(FishEconomy.price(id) * (isPerfect ? 0.8 : 0.65)));
    FishEconomy.credit(dockPay, 'Bán cá tươi tại bến');
    state.phase = 'result';
    state.result = {
      ok: true,
      id,
      title: `🧺 Bể đầy tải! Bán tươi ${vi} được +${FishEconomy.fmt(dockPay)}!`,
      sub: 'Nâng cấp Lọc hoặc bán bớt cá để giữ cá mới bắt.',
    };
    state.status = state.result.title;
    addLog(`🧺 Bể đầy nên bán tươi <b>${vi}</b> tại bến thu về <b>${FishEconomy.fmt(dockPay)}</b>.`, 'birth');
    soundEffect('birth');
    FishEconomy.save();
    FishEconomy.refresh?.();
    updateUI();
  }

  function step(dt) {
    if (!state) return;
    for (const s of state.swimmers) {
      s.bob += dt * 2.8;
      s.x += s.vx * dt;
      if (s.x < 28) { s.x = 28; s.vx = Math.abs(s.vx); s.dir = 1; }
      if (s.x > W - 82) { s.x = W - 82; s.vx = -Math.abs(s.vx); s.dir = -1; }
    }

    if (state.phase === 'idle' || state.phase === 'result') {
      if (autoFish && castMode === 'chill' && world.speed > 0) {
        autoTimer -= dt;
        if (autoTimer <= 0) {
          autoTimer = 0.65;
          startAim();
        }
      }
    } else if (state.phase === 'aim') {
      state.aimT += dt;
      if (!state.pointerAim) {
        const minY = ZONE_Y[0] + 12, maxY = ZONE_Y[maxUnlockedDepth() + 1] - 12;
        state.aimX = W * 0.44 + Math.sin(state.aimT * 1.55) * (W * 0.34);
        state.aimY = (minY + maxY) * 0.5 + Math.cos(state.aimT * 1.95) * Math.max(10, (maxY - minY) * 0.42);
      }
      if (autoFish && castMode === 'chill' && state.aimT >= 0.45) {
        // Auto-aim at a random unlocked swimmer!
        const unlocked = state.swimmers.filter(s => !s.locked);
        const pick = unlocked.length ? unlocked[Math.floor(Math.random() * unlocked.length)] : null;
        throwNet(pick ? pick.x : state.aimX, pick ? pick.y : state.aimY);
      }
    } else if (state.phase === 'sink') {
      state.castProg = Math.min(1, state.castProg + dt * 2.2);
      if (state.castProg >= 1) beginReel();
    } else if (state.phase === 'reel') {
      state.reelElapsed += dt;
      if (autoFish && castMode === 'chill') {
        holding = state.fishPos < state.barPos - 0.02;
      }
      const sp = SPECIES[state.hookedId];
      const g = sp?.profile?.group || 'prey';
      const aggr = state.hookedKind === 'chest' ? 1.15 : (g === 'fighter' || g === 'predator' || state.hookedMutant ? 1.42 : (g === 'bottom' ? 1.08 : 0.8));
      state.fishTimer -= dt;
      if (state.fishTimer <= 0) {
        state.fishTimer = (0.35 + Math.random() * 0.55) / aggr;
        state.fishTarget = clamp(state.fishPos + (Math.random() - 0.5) * 0.50 * aggr, 0.08, 0.92);
      }
      state.fishPos += (state.fishTarget - state.fishPos) * Math.min(1, dt * 3.4 * aggr);

      const accel = holding ? -2.65 : 2.15;
      state.barVel = clamp(state.barVel + accel * dt, -1.5, 1.5);
      state.barPos += state.barVel * dt;
      if (state.barPos < state.barHalf) {
        state.barPos = state.barHalf;
        state.barVel = Math.max(0, state.barVel * -0.25);
      } else if (state.barPos > 1 - state.barHalf) {
        state.barPos = 1 - state.barHalf;
        state.barVel = Math.min(0, state.barVel * -0.25);
      }

      const inZone = Math.abs(state.fishPos - state.barPos) <= state.barHalf + 0.035;
      if (inZone) {
        state.progress = Math.min(1, state.progress + 0.36 * dt);
        state.perfectTime += dt;
      } else {
        state.progress = Math.max(0, state.progress - 0.18 * dt);
      }
      if (state.progress >= 1) finishCatch(true);
      else if (state.progress <= 0) finishCatch(false);
    }
  }

  function draw() {
    const cvs = el('castCanvas');
    if (!cvs || !state) return;
    const ctx = cvs.getContext?.('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);

    // 3-depth ocean backdrop
    const skyG = ctx.createLinearGradient?.(0, 0, 0, H);
    if (!skyG) return;
    skyG.addColorStop(0, '#0f3654');
    skyG.addColorStop(0.18, '#0b4a6e');
    skyG.addColorStop(0.55, '#08314c');
    skyG.addColorStop(1, '#031320');
    ctx.fillStyle = skyG;
    ctx.fillRect(0, 0, W, H);

    // Water surface wave
    const t = performance.now() * 0.002;
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const y = 38 + Math.sin(x * 0.035 + t) * 3;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Depth zone dividers & lock tint (full width cleanly!)
    const maxD = maxUnlockedDepth();
    const zoneW = state.phase === 'reel' ? W - 54 : W;
    const zoneNames = ['Tầng Nông', maxD >= 1 ? 'Tầng Giữa' : '🔒 Tầng Giữa (Lưới Lv.1)', maxD >= 2 ? 'Đáy Vực (Rương & Cá Hiếm)' : '🔒 Đáy Vực (Lưới Lv.2)'];
    for (let d = 0; d < 3; d++) {
      const y0 = ZONE_Y[d], y1 = ZONE_Y[d + 1];
      if (d > maxD) {
        ctx.fillStyle = 'rgba(2, 10, 18, 0.46)';
        ctx.fillRect(0, y0, zoneW, y1 - y0);
      }
      if (d > 0) {
        ctx.save();
        ctx.strokeStyle = d > maxD ? 'rgba(248, 113, 113, 0.35)' : 'rgba(125, 211, 252, 0.24)';
        ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(zoneW, y0); ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = d > maxD ? 'rgba(248, 180, 180, 0.72)' : 'rgba(186, 230, 253, 0.65)';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillText(zoneNames[d], 8, y0 + 13);
    }

    // Swimmers & Sunken Chests
    for (const s of state.swimmers) {
      const sy = s.y + Math.sin(s.bob) * 3.5;
      ctx.save();
      ctx.translate(s.x, sy);
      ctx.globalAlpha = s.locked ? 0.35 : 0.94;
      if (s.kind === 'chest') {
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
        g.addColorStop(0, 'rgba(253, 224, 71, 0.78)');
        g.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
        const img = getIcon('ui/hf/gem_chest.png');
        if (img?.complete && img.naturalWidth > 0) ctx.drawImage(img, -14, -14, 28, 28);
        else { ctx.fillStyle = '#fbbf24'; ctx.fillRect(-10, -8, 20, 16); }
      } else {
        if (s.mutant || s.rare) {
          const glowCol = s.mutant ? 'rgba(253, 224, 71, 0.70)' : 'rgba(192, 132, 252, 0.55)';
          const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
          g.addColorStop(0, glowCol);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
        }
        ctx.scale(s.dir < 0 ? 1 : -1, 1);
        const img = getIcon(SPECIES[s.id]?.iconUrl);
        if (img?.complete && img.naturalWidth > 0) {
          const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
          const fh = s.size, fw = fh * aspect;
          ctx.drawImage(img, -fw * 0.5, -fh * 0.5, fw, fh);
        } else {
          ctx.fillStyle = s.mutant ? '#fde047' : '#7dd3fc';
          ctx.beginPath(); ctx.ellipse(0, 0, 14, 7, 0, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }

    // Aim reticle sized to actual netRadius!
    const rad = netRadius();
    if (state.phase === 'aim') {
      const ax = state.aimX, ay = state.aimY;
      ctx.save();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.arc(ax, ay, rad * 0.55, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.28)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(ax, ay, rad, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(ax, ay, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Sinking net arc
    if (state.phase === 'sink' || state.phase === 'reel') {
      const p = state.phase === 'reel' ? 1 : state.castProg;
      const nx = state.castStart.x + (state.castTarget.x - state.castStart.x) * p;
      const ny = state.castStart.y + (state.castTarget.y - state.castStart.y) * p - Math.sin(p * Math.PI) * 28;
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(state.castStart.x, 12); ctx.lineTo(nx, ny); ctx.stroke();

      const r = 10 + p * (rad * 0.62);
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(nx, ny, r, 0, Math.PI * 2); ctx.stroke();
      for (let a = 0; a < 6; a++) {
        const ang = (a / 6) * Math.PI * 2 + p;
        ctx.beginPath();
        ctx.moveTo(nx, ny);
        ctx.lineTo(nx + Math.cos(ang) * r, ny + Math.sin(ang) * r);
        ctx.stroke();
      }
    }

    // Tension reel gauge on the right side
    if (state.phase === 'reel') {
      const gx = W - 46, gy = 20, gw = 22, gh = H - 40;
      ctx.fillStyle = 'rgba(6, 18, 28, 0.88)';
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.fillRect(gx, gy, gw, gh);
      ctx.strokeRect(gx, gy, gw, gh);

      const barTop = gy + (state.barPos - state.barHalf) * gh;
      const barH = state.barHalf * 2 * gh;
      const inZone = Math.abs(state.fishPos - state.barPos) <= state.barHalf + 0.035;
      ctx.fillStyle = inZone ? 'rgba(52, 211, 153, 0.86)' : 'rgba(251, 191, 36, 0.62)';
      ctx.fillRect(gx + 2, barTop, gw - 4, barH);

      const fy = gy + state.fishPos * gh;
      ctx.fillStyle = state.hookedKind === 'chest' ? '#fbbf24' : '#ffffff';
      ctx.beginPath(); ctx.arc(gx + gw * 0.5, fy, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(gx + gw * 0.5 + 2.5, fy - 1.5, 1.8, 0, Math.PI * 2); ctx.fill();

      // Progress bar
      const px = W - 16, pw = 8;
      ctx.fillStyle = 'rgba(6, 18, 28, 0.88)';
      ctx.fillRect(px, gy, pw, gh);
      const fillH = clamp(state.progress, 0, 1) * gh;
      ctx.fillStyle = state.progress > 0.7 ? '#34d399' : (state.progress > 0.35 ? '#38bdf8' : '#f43f5e');
      ctx.fillRect(px + 1, gy + gh - fillH, pw - 2, fillH);
    }

    // Result banner
    if (state.phase === 'result' && state.result) {
      ctx.fillStyle = 'rgba(5, 18, 30, 0.84)';
      ctx.fillRect(16, H * 0.5 - 38, W - 32, 76);
      ctx.strokeStyle = state.result.ok ? '#34d399' : '#f43f5e';
      ctx.lineWidth = 2;
      ctx.strokeRect(16, H * 0.5 - 38, W - 32, 76);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 13.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.result.title, W * 0.5, H * 0.5 - 6);
      if (state.result.sub) {
        ctx.fillStyle = '#bae6fd';
        ctx.font = '12px system-ui, sans-serif';
        ctx.fillText(state.result.sub, W * 0.5, H * 0.5 + 18);
      }
      ctx.textAlign = 'left';
    }
  }

  function loop(ts) {
    const dlg = el('ecoCastModal');
    if (!dlg?.open) { raf = 0; return; }
    const dt = Math.min(0.05, Math.max(0.001, (ts - (lastTs || ts)) / 1000));
    lastTs = ts;
    step(dt);
    draw();
    updateUI();
    raf = requestAnimationFrame(loop);
  }

  function open() {
    if (!active() || !FishEconomy.ready()) return;
    const dlg = el('ecoCastModal');
    if (!dlg) return;
    resetState();
    if (!dlg.open) dlg.showModal();
    updateUI();
    draw();
    if (!raf) {
      lastTs = performance.now();
      raf = requestAnimationFrame(loop);
    }
  }

  function close() {
    holding = false;
    const dlg = el('ecoCastModal');
    if (dlg?.open) dlg.close();
  }

  function canvasPoint(e) {
    const cvs = el('castCanvas');
    if (!cvs) return { x: W * 0.5, y: H * 0.5 };
    const r = cvs.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / Math.max(1, r.width)) * W,
      y: ((e.clientY - r.top) / Math.max(1, r.height)) * H,
    };
  }

  function bindEvents() {
    const cvs = el('castCanvas');
    const btn = el('castActionBtn');
    const dlg = el('ecoCastModal');
    if (cvs) {
      cvs.addEventListener('pointermove', (e) => {
        if (!state || state.phase !== 'aim') return;
        const pt = canvasPoint(e);
        const maxY = ZONE_Y[maxUnlockedDepth() + 1] - 10;
        state.pointerAim = true;
        state.aimX = clamp(pt.x, 42, W - 76);
        state.aimY = clamp(pt.y, ZONE_Y[0] + 8, maxY);
      });
      cvs.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (!state) return;
        if (state.phase === 'aim') {
          const pt = canvasPoint(e);
          throwNet(pt.x, pt.y);
        } else if (state.phase === 'reel') {
          holding = true;
        }
      });
      window.addEventListener('pointerup', () => { holding = false; });
      window.addEventListener('pointercancel', () => { holding = false; });
    }
    if (btn) {
      btn.addEventListener('pointerdown', (e) => {
        if (!state) return;
        if (state.phase === 'reel') {
          e.preventDefault();
          holding = true;
        }
      });
      btn.addEventListener('click', () => {
        if (!state) return;
        if (state.phase === 'idle' || state.phase === 'result') startAim();
        else if (state.phase === 'aim') throwNet();
      });
    }
    if (dlg) {
      dlg.addEventListener('close', () => { holding = false; autoFish = false; });
    }
    window.addEventListener('keydown', (e) => {
      const d = el('ecoCastModal');
      if (!d?.open || !state) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (state.phase === 'idle' || state.phase === 'result') startAim();
        else if (state.phase === 'aim') throwNet();
        else if (state.phase === 'reel') holding = true;
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') holding = false;
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindEvents);
  else bindEvents();

  window.FishCast = {
    COST: CAST_COST,
    CHILL_COST,
    BAITS,
    open,
    close,
    setMode,
    toggleAuto,
    setBait,
    upgradeNet: upgradeNetFromModal,
    startAim,
    throwNet,
    step,
    finishCatch,
    pickPool,
    castsLeftToday,
    cooldownLeft,
    _state: () => state,
    _setHold: (v) => { holding = !!v; },
  };
})();
