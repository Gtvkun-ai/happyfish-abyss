'use strict';
// FishCast v3: Open-Ocean Dark Abyss Submarine Expedition (2000x1200 scrolling world!)
// Features: camera-follow submarine, directional headlight beam, dark abyss fog,
// roaming NPC explorers (supply O2, reveal treasure, race for rare fish), Sonar ping,
// Mini-Radar, WASD/Arrows + Mouse/Touch steering + Mobile D-Pad controls!
(() => {
  const CAST_COOLDOWN = 75;
  const VW = 740, VH = 390;        // Viewport canvas size
  const MW = 2000, MH = 1150;      // Vast scrolling ocean map!
  const SURFACE_Y = 85;
  const ZONE_Y = [90, 420, 760, MH - 30]; // 0: Sunlight, 1: Twilight (Lv.1), 2: Dark Abyss (Lv.2)

  const BAITS = {
    basic: { id: 'basic', name: 'Mồi thường', cost: 0,   desc: 'Chuyến thám hiểm tiêu chuẩn' },
    meat:  { id: 'meat',  name: 'Mồi thịt',   cost: 80,  desc: '+Nhiều Chiến binh & Săn mồi' },
    glow:  { id: 'glow',  name: 'Đèn siêu âm', cost: 180, desc: '+Cá Đột biến, Rương & Đèn pha siêu sáng' },
  };

  const RARE_COLORS = [
    { label: 'Hoàng Kim', tint: [1.35, 1.18, 0.58] },
    { label: 'Bạch Tạng', tint: [1.35, 1.32, 1.32] },
    { label: 'Tím Vực Sâu', tint: [1.18, 0.72, 1.38] },
    { label: 'Ngọc Bích', tint: [0.68, 1.32, 1.18] },
  ];

  const SUB_TIERS = [
    { lv: 0, o2: 24, cargo: 1, light: 175, speed: 195, hull: 1, maxDepth: 0, tripCost: 90,  label: 'Tàu Sơ Cấp' },
    { lv: 1, o2: 32, cargo: 2, light: 215, speed: 230, hull: 2, maxDepth: 1, tripCost: 220, label: 'Tàu Chạng Vạng' },
    { lv: 2, o2: 42, cargo: 3, light: 260, speed: 265, hull: 2, maxDepth: 2, tripCost: 450, label: 'Tàu Vực Sâu' },
    { lv: 3, o2: 54, cargo: 4, light: 315, speed: 300, hull: 3, maxDepth: 2, tripCost: 750, label: 'Tàu Thần Thoại' },
  ];
  const SUB_UPG_COSTS = [600, 1800, 4500];

  const NPC_EXPLORERS = [
    { id: 'maris', name: '🩺 Maris', role: 'support', msg: 'Bác sĩ Maris tiếp tế +10s O₂ & vá +1 Giáp!' },
    { id: 'finn',  name: '⚓ Captain Finn', role: 'radar', msg: 'Captain Finn chia sẻ tọa độ Rương Báu gần nhất!' },
    { id: 'nyx',   name: '🌙 Nyx', role: 'radar', msg: 'Nyx soi lộ vị trí Cá Đột Biến trong bóng tối!' },
    { id: 'atlas', name: '🏁 Atlas', role: 'rival', msg: 'Atlas đang đua săn cá dưới vực sâu!' },
    { id: 'orion', name: '⚖️ Orion', role: 'rival', msg: 'Đại gia Orion cũng đang lặn săn kho báu!' },
  ];

  const iconCache = new Map();
  const subImgs = { loaded: false, hull: null, props: [] };
  function ensureSubImgs() {
    if (subImgs.loaded || typeof Image === 'undefined') return;
    subImgs.loaded = true;
    subImgs.hull = new Image(); subImgs.hull.src = 'ui/sub/hull.png';
    for (let i = 1; i <= 4; i++) {
      const im = new Image(); im.src = `ui/sub/prop${i}.png`;
      subImgs.props.push(im);
    }
  }
  function getIcon(url) {
    if (!url || typeof Image === 'undefined') return null;
    if (iconCache.has(url)) return iconCache.get(url);
    const img = new Image(); img.src = url;
    iconCache.set(url, img);
    return img;
  }

  let raf = 0, lastTs = 0, bound = false;
  let st = null;
  let selectedBait = 'basic';
  let lastBaitKey = '';
  let lastUiState = { status: null, pad: null, sonarShow: null, sonarDis: null, sonarTxt: null, btnDis: null, btnTxt: null };
  let canvasPtrId = null, dpadPtrId = null;
  const keys = { up: false, down: false, left: false, right: false };
  const clearAllInput = () => {
    keys.up = keys.down = keys.left = keys.right = false;
    canvasPtrId = null; dpadPtrId = null;
    if (st) st.ptrActive = false;
    syncDpadVisuals();
  };
  const syncDpadVisuals = () => {
    const grid = el('castDpadGrid');
    if (!grid) return;
    grid.querySelectorAll('.cast-dpad-btn[data-dir]').forEach(b => {
      const d = b.dataset.dir;
      b.classList.toggle('is-held', !!(d && d in keys && keys[d]));
    });
  };

  const el = id => document.getElementById(id);
  const active = () => !!window.FishEconomy?.active();
  const isEmergencyFree = () => world.fishes.length === 0;
  const subLevel = () => clamp(window.FishEconomy?.upgradeLevel?.('net') || 0, 0, 3);
  const subSpec = () => SUB_TIERS[subLevel()];
  const dailyMax = () => 1;

  function castsLeftToday() {
    if (isEmergencyFree()) return Infinity;
    const acc = window.FishEconomy?.account?.();
    const day = Math.max(1, world.dayCount || 1);
    const used = acc && acc.castDay === day ? (acc.castsToday || 0) : 0;
    return Math.max(0, dailyMax() - used);
  }
  function cooldownLeft() {
    if (isEmergencyFree()) return 0;
    const acc = window.FishEconomy?.account?.();
    const last = acc?.lastCast ?? -999;
    return Math.max(0, Math.ceil(CAST_COOLDOWN - (world.timeSec - last)));
  }
  function totalCost() {
    if (isEmergencyFree()) return 0;
    return (subSpec().tripCost || 90) + (BAITS[selectedBait]?.cost || 0);
  }
  function canAfford() {
    if (isEmergencyFree()) return true;
    return (window.FishEconomy?.account?.()?.cash ?? 0) >= totalCost();
  }

  function pickSpecies(depth, baitId) {
    const all = Object.keys(SPECIES).map(Number);
    const byGroup = gs => all.filter(id => gs.includes(SPECIES[id]?.profile?.group));
    const r = Math.random();
    let pool;
    if (depth === 0) {
      pool = r < 0.58 ? byGroup(['prey']) : (r < 0.86 ? byGroup(['support', 'bottom']) : byGroup(['fighter']));
    } else if (depth === 1) {
      pool = baitId === 'meat'
        ? (r < 0.22 ? byGroup(['bottom']) : (r < 0.76 ? byGroup(['fighter']) : byGroup(['predator'])))
        : (r < 0.30 ? byGroup(['support', 'bottom']) : (r < 0.78 ? byGroup(['fighter']) : byGroup(['predator'])));
    } else {
      // Abyss: ZERO trash fish! Only Fighters, Predators & rare bottom elites!
      pool = baitId === 'meat'
        ? (r < 0.40 ? byGroup(['fighter']) : byGroup(['predator']))
        : (r < 0.18 ? byGroup(['bottom']) : (r < 0.62 ? byGroup(['fighter']) : byGroup(['predator'])));
    }
    const use = pool.length ? pool : all;
    return use[Math.floor(Math.random() * use.length)];
  }

  function spawnOceanWorld(baitId) {
    const entities = [];
    const hazards = [];
    const npcs = [];
    const maxD = subSpec().maxDepth;
    const lv = subLevel();

    // Populate 3 vast depth layers
    for (let d = 0; d < 3; d++) {
      const yMin = ZONE_Y[d] + 35, yMax = ZONE_Y[d + 1] - 35;
      const fishN = d === 0 ? 11 : (d === 1 ? 10 : 9);
      for (let i = 0; i < fishN; i++) {
        const id = pickSpecies(d, baitId);
        const sp = SPECIES[id];
        const g = sp?.profile?.group || 'prey';
        const mutChance = (baitId === 'glow' ? 0.28 : 0.09) + d * 0.14 + lv * 0.05;
        const mutant = Math.random() < mutChance;
        const dir = Math.random() < 0.5 ? 1 : -1;
        const spd = (d === 2 ? 92 : d === 1 ? 68 : 48) * (0.85 + Math.random() * 0.35);
        entities.push({
          kind: 'fish', id, depth: d, group: g, mutant,
          x: 90 + Math.random() * (MW - 180),
          y: yMin + Math.random() * Math.max(20, yMax - yMin),
          vx: dir * spd, dir, bob: Math.random() * 6.28,
          size: d === 2 ? 42 : (d === 1 ? 36 : 30),
          locked: d > maxD, captureT: 0,
        });
      }
      // Sunken Treasure Chests
      if (d >= 1) {
        const chestN = d === 2 ? (baitId === 'glow' ? 4 : 3) : (baitId === 'glow' ? 3 : 2);
        for (let c = 0; c < chestN; c++) {
          entities.push({
            kind: 'chest', depth: d, gold: d === 2,
            x: 140 + ((MW - 280) / chestN) * (c + 0.25 + Math.random() * 0.5),
            y: yMax - 12 - Math.random() * 35,
            vx: 0, dir: 1, bob: Math.random() * 6.28,
            size: 32, locked: d > maxD, captureT: 0,
          });
        }
      }
      // Hazards (Jellyfish & Sea Mines)
      const hazN = d === 0 ? 2 : (d === 1 ? 5 : 8);
      for (let h = 0; h < hazN; h++) {
        const isMine = d === 2 && h % 2 === 0;
        hazards.push({
          kind: isMine ? 'mine' : 'jelly',
          depth: d,
          x: 120 + Math.random() * (MW - 240),
          y: yMin + Math.random() * (yMax - yMin),
          vx: (Math.random() < 0.5 ? -1 : 1) * (isMine ? 24 : 52),
          vy: isMine ? 0 : 22,
          r: isMine ? 20 : 18,
          p: Math.random() * 6.28,
        });
      }
    }

    // Spawn 3 roaming NPC Explorer Submarines across unlocked depths!
    const pickedNpcs = [...NPC_EXPLORERS].sort(() => Math.random() - 0.5).slice(0, 3);
    pickedNpcs.forEach((def, idx) => {
      const d = Math.min(maxD, idx % (maxD + 1));
      const yMin = ZONE_Y[d] + 55, yMax = ZONE_Y[d + 1] - 55;
      npcs.push({
        ...def,
        depth: d,
        x: 240 + Math.random() * (MW - 480),
        y: yMin + Math.random() * Math.max(20, yMax - yMin),
        vx: (Math.random() < 0.5 ? -1 : 1) * (62 + Math.random() * 35),
        dir: 1,
        helped: false,
        propT: idx * 2,
      });
    });

    return { entities, hazards, npcs };
  }

  function resetState(msg = '') {
    const spec = subSpec();
    const { entities, hazards, npcs } = spawnOceanWorld(selectedBait);
    st = {
      phase: 'idle',
      sub: { x: MW * 0.5, y: 58, vx: 0, vy: 0, dir: 1, propT: 0, hull: spec.hull, maxHull: spec.hull, invulnT: 0 },
      camX: MW * 0.5 - VW * 0.5,
      camY: 0,
      ptrActive: false,
      ptrScreenX: VW * 0.5,
      ptrScreenY: VH * 0.5,
      o2: spec.o2,
      maxO2: spec.o2,
      cargo: [],
      maxCargo: spec.cargo,
      sonarT: 0,
      sonarCd: 0,
      entities,
      hazards,
      npcs,
      bubbles: [],
      pops: [],
      shake: 0,
      t: 0,
      status: msg || `Thám hiểm Đại Dương Tối (${spec.label}) · Dùng WASD / Mũi tên / Chạm màn hình / D-Pad để lái tàu!`,
    };
  }

  function addPop(x, y, text, color = '#fde047') {
    if (!st) return;
    st.pops.push({ x, y, text, color, life: 1.4, maxLife: 1.4 });
  }

  function triggerSonar() {
    if (!st || st.phase !== 'dive' || st.sonarCd > 0) return;
    st.sonarT = 3.2;
    st.sonarCd = 6.5;
    st.o2 = Math.max(1, st.o2 - 1.5);
    addPop(st.sub.x, st.sub.y - 34, '📡 QUÉT SONAR! (-1.5s O₂)', '#38bdf8');
    if (typeof soundEffect === 'function') soundEffect('ui');
    updateUI();
  }

  function setDir(dir, on) {
    if (dir in keys) {
      keys[dir] = !!on;
      syncDpadVisuals();
    }
  }

  function setBait(id) {
    if (!BAITS[id] || (st && st.phase === 'dive')) return;
    selectedBait = id;
    if (st) {
      const { entities, hazards, npcs } = spawnOceanWorld(selectedBait);
      st.entities = entities; st.hazards = hazards; st.npcs = npcs;
      st.status = `Đã chọn ${BAITS[id].name} (${BAITS[id].desc}).`;
    }
    updateUI();
  }

  function upgradeSubFromModal() {
    if (window.FishEconomy?.upgrade?.('net')) {
      resetState(`🚢 Đã nâng cấp lên ${subSpec().label}! O₂ ${subSpec().o2}s · Khoang ${subSpec().cargo} món!`);
      updateUI();
    }
  }

  function startDive() {
    if (!active() || !FishEconomy.ready()) return;
    if (st && st.phase === 'dive') {
      if (st.cargo.length > 0) finishDive(true);
      return;
    }
    const free = isEmergencyFree();
    if (!free && castsLeftToday() <= 0) { FishEconomy.notice('Hôm nay đã hết chuyến lặn — chờ ngày mới!'); return; }
    const cd = cooldownLeft();
    if (cd > 0) { FishEconomy.notice(`Tàu đang nạp O₂ (${cd}s)`); return; }
    const cost = totalCost();
    if (!free && !FishEconomy.spend(cost, 'Thám hiểm Đại Dương Tối (' + BAITS[selectedBait].name + ')')) return;
    FishEconomy.markCast?.(!free);

    const spec = subSpec();
    const { entities, hazards, npcs } = spawnOceanWorld(selectedBait);
    st.entities = entities; st.hazards = hazards; st.npcs = npcs;
    st.phase = 'dive';
    st.o2 = spec.o2; st.maxO2 = spec.o2;
    st.maxCargo = spec.cargo;
    st.cargo = [];
    st.sonarT = 2.0; st.sonarCd = 0; // Free opening sonar ping!
    st.sub = { x: MW * 0.5, y: 115, vx: 0, vy: 30, dir: 1, propT: 0, hull: spec.hull, maxHull: spec.hull, invulnT: 1.0 };
    st.status = 'Soi đèn rà cá hiếm, rương & gặp NPC hỗ trợ! Trồi lên mặt nước (vùng sáng trên cùng) để chốt lời!';
    soundEffect('splash');
    updateUI();
  }

  function finishDive(success, reason = '') {
    if (!st || st.phase !== 'dive') return;
    st.phase = 'result';
    keys.up = keys.down = keys.left = keys.right = false;
    st.ptrActive = false;

    if (!success) {
      const lostN = st.cargo.length;
      st.cargo = [];
      st.status = `💥 ${reason || 'Cạn O₂ giữa đại dương tối!'} Tàu cứu hộ kéo về — mất ${lostN} chiến lợi phẩm!`;
      addLog(`💥 <b>Thám hiểm thất bại:</b> ${reason || 'Cạn O₂'} — mất toàn bộ khoang tàu.`, 'env');
      soundEffect('alert');
      updateUI();
      return;
    }
    if (!st.cargo.length) {
      st.status = '⚓ Tàu đã trồi lên an toàn (khoang trống).';
      updateUI();
      return;
    }

    const summary = [];
    let fishesAdded = 0, chestsAdded = 0;
    for (const item of st.cargo) {
      if (item.kind === 'chest') {
        FishEconomy.addTreasure?.(item.gold ? 'chest' : 'pearl', 1);
        const bonusCoins = item.gold ? 160 : 75;
        FishEconomy.credit?.(bonusCoins, item.gold ? 'Rương Vực Sâu' : 'Ngọc Chạng Vạng');
        chestsAdded++;
        summary.push(item.gold ? '📦 Rương Hoàng Kim (+160 xu)' : '🦪 Ngọc Chạng Vạng (+75 xu)');
      } else {
        if (!FishEconomy.canAdd(item.id)) {
          const comp = Math.round(FishEconomy.price(item.id) * 0.65);
          FishEconomy.credit?.(comp, 'Bán nhanh cá thám hiểm (bể đầy)');
          summary.push(`${SPECIES[item.id]?.profile?.vi || 'Cá'} (+${comp} xu)`);
        } else {
          const f = spawnFish(item.id, undefined, undefined, 0.94, false, null, null, true);
          if (f) {
            if (item.mutant) {
              const rc = RARE_COLORS[Math.floor(Math.random() * RARE_COLORS.length)];
              f.genes.colorLabel = rc.label;
              f.genes.tint = [...rc.tint];
              f.genes.mutations = [...new Set([...(f.genes.mutations || []), 'Vực Sâu · ' + rc.label])];
            }
            if (item.depth >= 2) {
              f.genes.sizeGene = Math.max(f.genes.sizeGene || 1, 1.14);
              f.genes.speedGene = Math.max(f.genes.speedGene || 1, 1.14);
              window.grantFishExp?.(f, 85, true);
            }
            window.dexEncounter?.(f);
            fishesAdded++;
            summary.push(`${f.p.vi}${item.mutant ? ' 🎨' : ''}`);
          }
        }
      }
    }
    FishEconomy.save?.();
    window.updateSidebarUI?.();
    st.status = `🎉 Cập bến an toàn! Thu về: ${summary.join(' · ')}`;
    addLog(`🚢 <b>Tàu Ngầm cập bến!</b> Thu về ${fishesAdded} cá${chestsAdded ? ` &amp; ${chestsAdded} kho báu` : ''}: <b>${summary.join(', ')}</b>!`, 'birth');
    soundEffect('victory');
    updateUI();
  }

  function updateUI() {
    const dlg = el('ecoCastModal');
    if (!dlg?.open || !st) return;
    const btn = el('castActionBtn');
    const sonarBtn = el('castSonarBtn');
    const stEl = el('castStatusText');
    const baitRow = el('castBaitRow');
    const padEl = el('castMobilePad');
    const cd = cooldownLeft();
    const free = isEmergencyFree();
    const left = castsLeftToday();
    const maxD = dailyMax();
    const lv = subLevel();
    const spec = subSpec();
    const cost = totalCost();

    if (baitRow) {
      const canEdit = st.phase !== 'dive';
      const key = `${selectedBait}|${lv}|${canEdit}|${free}`;
      if (key !== lastBaitKey) {
        lastBaitKey = key;
        const upgCost = SUB_UPG_COSTS[lv] || 0;
        const upgBtn = lv < 3
          ? `<button type="button" class="hf-chip cast-upg-chip" ${!canEdit ? 'disabled' : ''} onclick="FishCast.upgradeNet()">⬆️ Tàu Lv.${lv}→${lv + 1} (${upgCost.toLocaleString('vi-VN')} xu)</button>`
          : `<span class="hf-chip active">🚢 ${spec.label} (MAX)</span>`;
        baitRow.innerHTML = Object.values(BAITS).map(b =>
          `<button type="button" class="hf-chip ${selectedBait === b.id ? 'active' : ''}" ${!canEdit || free ? 'disabled' : ''} onclick="FishCast.setBait('${b.id}')" title="${b.desc}">${b.name}${b.cost ? ` +${b.cost}` : ''}</button>`
        ).join('') + upgBtn;
      }
    }

    if (stEl && lastUiState.status !== st.status) {
      lastUiState.status = st.status;
      stEl.textContent = st.status;
    }
    const padDisp = st.phase === 'dive' ? 'flex' : 'none';
    if (padEl && lastUiState.pad !== padDisp) {
      lastUiState.pad = padDisp;
      padEl.style.display = padDisp;
    }
    if (sonarBtn) {
      const sShow = st.phase === 'dive' ? '' : 'none';
      const sDis = st.sonarCd > 0;
      const sTxt = st.sonarCd > 0 ? `📡 Sonar (${Math.ceil(st.sonarCd)}s)` : '📡 Quét Sonar (Space)';
      if (lastUiState.sonarShow !== sShow) { lastUiState.sonarShow = sShow; sonarBtn.style.display = sShow; }
      if (lastUiState.sonarDis !== sDis) { lastUiState.sonarDis = sDis; sonarBtn.disabled = sDis; }
      if (lastUiState.sonarTxt !== sTxt) { lastUiState.sonarTxt = sTxt; sonarBtn.textContent = sTxt; }
    }
    if (!btn) return;
    let bDis = false, bTxt = '';
    if (st.phase === 'dive') {
      bDis = st.cargo.length === 0;
      bTxt = st.cargo.length > 0
        ? `⚓ Trồi lên chốt lời! (${st.cargo.length}/${st.maxCargo})`
        : `🚢 Đang thám hiểm (O₂ ${Math.ceil(st.o2)}s)`;
    } else {
      const noCash = !canAfford();
      bDis = (!free && left <= 0) || cd > 0 || noCash;
      bTxt = free
        ? '🚢 Lặn cứu trợ miễn phí (Bể = 0)'
        : noCash ? `Không đủ ${cost} xu`
        : left <= 0 ? `Hết chuyến hôm nay (0/${maxD})`
        : cd > 0 ? `Nạp O₂ tàu · ${cd}s (${left}/${maxD})`
        : `🚢 Ra khơi thám hiểm · ${cost} xu (${left}/${maxD})`;
    }
    if (lastUiState.btnDis !== bDis) { lastUiState.btnDis = bDis; btn.disabled = bDis; }
    if (lastUiState.btnTxt !== bTxt) { lastUiState.btnTxt = bTxt; btn.textContent = bTxt; }
  }

  function step(dt) {
    if (!st) return;
    st.t += dt;
    if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 20);
    if (st.sonarT > 0) st.sonarT = Math.max(0, st.sonarT - dt);
    if (st.sonarCd > 0) st.sonarCd = Math.max(0, st.sonarCd - dt);
    const spec = subSpec();

    for (const e of st.entities) {
      e.bob += dt * 2.6;
      if (e.kind === 'fish') {
        e.x += e.vx * dt;
        if (e.x < 50) { e.x = 50; e.vx = Math.abs(e.vx); e.dir = 1; }
        if (e.x > MW - 50) { e.x = MW - 50; e.vx = -Math.abs(e.vx); e.dir = -1; }
      }
    }
    for (const h of st.hazards) {
      h.p += dt * 2.8;
      h.x += h.vx * dt;
      if (h.x < 60 || h.x > MW - 60) h.vx *= -1;
      if (h.kind === 'jelly') h.y += Math.sin(h.p) * 22 * dt;
    }
    for (const n of st.npcs) {
      n.propT += dt * 14;
      n.x += n.vx * dt;
      if (n.x < 100) { n.x = 100; n.vx = Math.abs(n.vx); }
      if (n.x > MW - 100) { n.x = MW - 100; n.vx = -Math.abs(n.vx); }
      n.dir = n.vx >= 0 ? 1 : -1;
    }

    if (st.phase === 'dive') {
      const sub = st.sub;
      sub.propT += dt * 16;
      if (sub.invulnT > 0) sub.invulnT = Math.max(0, sub.invulnT - dt);

      const depthIdx = sub.y >= ZONE_Y[2] ? 2 : (sub.y >= ZONE_Y[1] ? 1 : 0);
      const o2Rate = depthIdx === 2 ? 1.35 : (depthIdx === 1 ? 1.12 : 0.90);
      st.o2 = Math.max(0, st.o2 - o2Rate * dt);
      if (st.o2 <= 0) { finishDive(false, 'Cạn sạch O₂ giữa đại dương tối!'); return; }

      // Movement: Keyboard / Mobile D-Pad takes priority, otherwise steer toward held pointer
      const maxY = ZONE_Y[spec.maxDepth + 1] - 24;
      let ax = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      let ay = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      if (ax !== 0 || ay !== 0) {
        const len = Math.hypot(ax, ay) || 1;
        sub.vx += ((ax / len) * spec.speed - sub.vx) * Math.min(1, 8 * dt);
        sub.vy += ((ay / len) * spec.speed - sub.vy) * Math.min(1, 8 * dt);
      } else if (st.ptrActive) {
        const wx = st.camX + st.ptrScreenX, wy = st.camY + st.ptrScreenY;
        const dx = wx - sub.x, dy = wy - sub.y, d = Math.hypot(dx, dy);
        if (d > 10) {
          const spd = Math.min(spec.speed, d * 3.4);
          sub.vx += ((dx / d) * spd - sub.vx) * Math.min(1, 7 * dt);
          sub.vy += ((dy / d) * spd - sub.vy) * Math.min(1, 7 * dt);
        } else { sub.vx *= 0.85; sub.vy *= 0.85; }
      } else {
        sub.vx *= Math.pow(0.90, dt * 60);
        sub.vy *= Math.pow(0.90, dt * 60);
      }

      sub.x = clamp(sub.x + sub.vx * dt, 40, MW - 40);
      sub.y = clamp(sub.y + sub.vy * dt, 42, maxY);
      if (Math.abs(sub.vx) > 10) sub.dir = sub.vx >= 0 ? 1 : -1;

      // Smooth camera follow
      const targetCamX = clamp(sub.x - VW * 0.5, 0, MW - VW);
      const targetCamY = clamp(sub.y - VH * 0.5, 0, MH - VH);
      st.camX += (targetCamX - st.camX) * Math.min(1, 7 * dt);
      st.camY += (targetCamY - st.camY) * Math.min(1, 7 * dt);

      if (Math.random() < 0.3) {
        st.bubbles.push({ x: sub.x - sub.dir * 30, y: sub.y + 4, r: 2 + Math.random() * 2.4, vy: -34, life: 1.0 });
      }

      // Surface with cargo -> Extract safely!
      if (sub.y <= SURFACE_Y && st.cargo.length > 0) {
        finishDive(true);
        return;
      }

      // Meet roaming NPC Explorers underwater!
      for (const n of st.npcs) {
        if (!n.helped && Math.hypot(n.x - sub.x, n.y - sub.y) < 72) {
          n.helped = true;
          if (n.role === 'support') {
            st.o2 = Math.min(st.maxO2, st.o2 + 10);
            sub.hull = Math.min(sub.maxHull, sub.hull + 1);
            addPop(n.x, n.y - 34, `${n.name}: +10s O₂ & +1 Giáp!`, '#6ee7b7');
          } else if (n.role === 'radar') {
            st.sonarT = Math.max(st.sonarT, 6.0);
            addPop(n.x, n.y - 34, `${n.name}: Bật Radar 6s!`, '#38bdf8');
          } else {
            addPop(n.x, n.y - 34, `${n.name}: Đừng hòng giành cá của ta!`, '#fde047');
          }
          st.status = n.msg;
          soundEffect('coin');
          updateUI();
        }
      }

      // Capture nearby fish/chests
      if (st.cargo.length < st.maxCargo) {
        for (let i = st.entities.length - 1; i >= 0; i--) {
          const e = st.entities[i];
          if (e.locked) continue;
          if (Math.hypot(e.x - sub.x, e.y - sub.y) < 52) {
            e.captureT += dt;
            const needT = e.kind === 'chest' ? 0.38 : (e.depth === 2 ? 0.48 : 0.30);
            if (e.captureT >= needT) {
              st.entities.splice(i, 1);
              st.cargo.push(e);
              const lbl = e.kind === 'chest' ? (e.gold ? '📦 Rương Hoàng Kim!' : '🦪 Ngọc Chạng Vạng!') : `🐟 ${SPECIES[e.id]?.profile?.vi || 'Cá'}${e.mutant ? ' 🎨' : ''}`;
              addPop(sub.x, sub.y - 30, lbl, '#6ee7b7');
              soundEffect('coin');
              if (st.cargo.length >= st.maxCargo) st.status = '✅ Khoang đã đầy! Lái tàu lên mặt nước (▲) để chốt lời!';
              updateUI();
              break;
            }
          } else {
            e.captureT = Math.max(0, e.captureT - dt * 2);
          }
        }
      }

      // Hazard collisions
      if (sub.invulnT <= 0) {
        for (const h of st.hazards) {
          if (h.depth > spec.maxDepth) continue;
          if (Math.hypot(h.x - sub.x, h.y - sub.y) < h.r + 22) {
            sub.hull--;
            sub.invulnT = 1.4;
            st.o2 = Math.max(0, st.o2 - 4);
            st.shake = 9;
            sub.vx = (sub.x >= h.x ? 1 : -1) * 190;
            sub.vy = -110;
            addPop(sub.x, sub.y - 28, h.kind === 'mine' ? '💣 NỔ THỦY LÔI! -1 Giáp' : '🪼 SỨA CHÍCH! -1 Giáp', '#fb7185');
            soundEffect('alert');
            if (sub.hull <= 0) { finishDive(false, h.kind === 'mine' ? 'Tàu nổ tung vì Thủy Lôi!' : 'Tàu chập điện vì Sứa Độc!'); return; }
            break;
          }
        }
      }
      updateUI();
    }

    for (let i = st.bubbles.length - 1; i >= 0; i--) {
      const b = st.bubbles[i]; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0) st.bubbles.splice(i, 1);
    }
    for (let i = st.pops.length - 1; i >= 0; i--) {
      const p = st.pops[i]; p.y -= 26 * dt; p.life -= dt;
      if (p.life <= 0) st.pops.splice(i, 1);
    }
  }

  function render() {
    const cv = el('castCanvas');
    if (!cv || !st) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ensureSubImgs();
    const spec = subSpec();
    const lightR = spec.light * (selectedBait === 'glow' ? 1.24 : 1.0);
    const cx = st.camX, cy = st.camY;
    const sub = st.sub;

    ctx.save();
    if (st.shake > 0.2) ctx.translate((Math.random() - 0.5) * st.shake, (Math.random() - 0.5) * st.shake);

    // 1. Deep dark ocean background relative to camera depth
    const depthFrac = clamp(cy / (MH - VH), 0, 1);
    const bg = ctx.createLinearGradient(0, 0, 0, VH);
    bg.addColorStop(0, depthFrac < 0.25 ? '#073b66' : '#030b1a');
    bg.addColorStop(1, '#01040b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, VW, VH);

    ctx.save();
    ctx.translate(-cx, -cy);

    // Surface extract zone
    if (cy < SURFACE_Y + 40) {
      ctx.fillStyle = st.cargo.length > 0 && st.phase === 'dive' ? 'rgba(74,222,128,0.28)' : 'rgba(56,189,248,0.22)';
      ctx.fillRect(0, 0, MW, SURFACE_Y);
      ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, SURFACE_Y); ctx.lineTo(MW, SURFACE_Y); ctx.stroke();
    }

    // Depth zone markers
    const zNames = ['TẦNG SÁNG (0–420m)', 'TẦNG CHẠNG VẠNG (Tàu Lv.1)', 'ĐÁY VỰC TỐI OM · CÁ HIẾM & RƯƠNG (Tàu Lv.2)'];
    for (let d = 1; d < 3; d++) {
      ctx.strokeStyle = 'rgba(148,163,184,0.22)'; ctx.setLineDash([8, 8]);
      ctx.beginPath(); ctx.moveTo(0, ZONE_Y[d]); ctx.lineTo(MW, ZONE_Y[d]); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = d > spec.maxDepth ? '#94a3b8' : 'rgba(186,230,253,0.55)';
      ctx.font = 'bold 12px system-ui,sans-serif'; ctx.textAlign = 'left';
      ctx.fillText((d > spec.maxDepth ? '🔒 ' : '') + zNames[d], cx + 14, ZONE_Y[d] + 18);
    }

    // Helper: visibility inside headlight or sonar!
    const visAlpha = (x, y, extraR = 0) => {
      if (st.phase !== 'dive') return 0.9;
      if (st.sonarT > 0) return 0.92;
      const d = Math.hypot(x - (sub.x + sub.dir * 38), y - sub.y);
      if (d <= lightR + extraR) return clamp(1 - (d / (lightR + extraR)) * 0.35, 0.35, 1);
      return y < ZONE_Y[1] ? 0.25 : 0.04; // Pitch black in deep ocean outside headlight!
    };

    // Draw Fish & Chests
    for (const e of st.entities) {
      if (e.x < cx - 60 || e.x > cx + VW + 60 || e.y < cy - 60 || e.y > cy + VH + 60) continue;
      const a = e.locked ? 0.12 : visAlpha(e.x, e.y, e.mutant || e.kind === 'chest' ? 35 : 0);
      if (a < 0.05) continue;
      const y = e.y + Math.sin(e.bob) * 4;
      ctx.save();
      ctx.globalAlpha = a;
      if (e.kind === 'chest') {
        ctx.fillStyle = e.gold ? 'rgba(250,204,21,0.34)' : 'rgba(56,189,248,0.28)';
        ctx.beginPath(); ctx.arc(e.x, y, 20, 0, Math.PI * 2); ctx.fill();
        ctx.font = '24px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(e.gold ? '📦' : '🦪', e.x, y + 8);
      } else {
        if (e.mutant) {
          ctx.fillStyle = 'rgba(250,204,21,0.32)';
          ctx.beginPath(); ctx.arc(e.x, y, e.size * 0.58, 0, Math.PI * 2); ctx.fill();
        }
        const im = getIcon(SPECIES[e.id]?.iconUrl);
        ctx.translate(e.x, y); ctx.scale(e.dir >= 0 ? 1 : -1, 1);
        if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, -e.size * 0.5, -e.size * 0.42, e.size, e.size * 0.84);
      }
      ctx.restore();
      if (e.captureT > 0) {
        ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(e.x, y, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, e.captureT / 0.38)); ctx.stroke();
      }
    }

    // Draw Hazards
    for (const h of st.hazards) {
      if (h.depth > spec.maxDepth) continue;
      if (h.x < cx - 50 || h.x > cx + VW + 50 || h.y < cy - 50 || h.y > cy + VH + 50) continue;
      const a = visAlpha(h.x, h.y, 20);
      if (a < 0.06) continue;
      ctx.save(); ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(244,63,94,0.26)';
      ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); ctx.fill();
      ctx.font = '22px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(h.kind === 'mine' ? '💣' : '🪼', h.x, h.y + 7);
      ctx.restore();
    }

    // Draw Roaming NPC Submarines (always visible by their own warm headlight!)
    for (const n of st.npcs) {
      if (n.x < cx - 120 || n.x > cx + VW + 120 || n.y < cy - 120 || n.y > cy + VH + 120) continue;
      ctx.save();
      const ng = ctx.createRadialGradient(n.x + n.dir * 28, n.y, 6, n.x + n.dir * 28, n.y, 110);
      ng.addColorStop(0, n.role === 'support' ? 'rgba(110,231,183,0.30)' : 'rgba(56,189,248,0.28)');
      ng.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ng; ctx.beginPath(); ctx.arc(n.x + n.dir * 28, n.y, 110, 0, Math.PI * 2); ctx.fill();

      ctx.translate(n.x, n.y); ctx.scale(n.dir, 1);
      if (subImgs.hull?.complete && subImgs.hull.naturalWidth > 0) ctx.drawImage(subImgs.hull, -26, -22, 52, 44);
      ctx.restore();
      ctx.fillStyle = n.helped ? '#94a3b8' : '#fde047';
      ctx.font = 'bold 11px system-ui,sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(n.name + (n.helped ? ' ✓' : ''), n.x, n.y - 26);
    }

    // Player Submarine Headlight Beam
    if (st.phase === 'dive') {
      ctx.save();
      const lx = sub.x + sub.dir * 42, ly = sub.y + 4;
      const lg = ctx.createRadialGradient(lx, ly, 12, lx, ly, lightR);
      lg.addColorStop(0, 'rgba(254, 240, 138, 0.36)');
      lg.addColorStop(0.55, 'rgba(125, 211, 252, 0.14)');
      lg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(lx, ly, lightR, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Player Submarine Sprite
    const blink = sub.invulnT > 0 && Math.floor(st.t * 16) % 2 === 0;
    if (!blink) {
      ctx.save();
      ctx.translate(sub.x, sub.y); ctx.scale(sub.dir, 1);
      const prop = subImgs.props[Math.floor(sub.propT) % 4];
      if (prop?.complete && prop.naturalWidth > 0) ctx.drawImage(prop, -42, -7, 18, 18);
      if (subImgs.hull?.complete && subImgs.hull.naturalWidth > 0) ctx.drawImage(subImgs.hull, -30, -25, 60, 50);
      else { ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.ellipse(0, 0, 24, 14, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }

    // Touch / Mouse steering indicator so mobile drivers always see aim target cleanly
    if (st.phase === 'dive' && st.ptrActive) {
      const wx = st.camX + st.ptrScreenX, wy = st.camY + st.ptrScreenY;
      ctx.save();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.moveTo(sub.x, sub.y); ctx.lineTo(wx, wy); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(wx, wy, 14, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // Sonar expanding wave
    if (st.sonarT > 0) {
      const p = 1 - (st.sonarT / 3.2);
      ctx.strokeStyle = `rgba(56,189,248,${(1 - p).toFixed(2)})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(sub.x, sub.y, 40 + p * 520, 0, Math.PI * 2); ctx.stroke();
    }

    // Bubbles & world popups
    ctx.fillStyle = 'rgba(224,242,254,0.45)';
    for (const b of st.bubbles) { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); }
    for (const p of st.pops) {
      ctx.save(); ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.font = 'bold 13px system-ui,sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#0f172a'; ctx.fillText(p.text, p.x + 1, p.y + 1);
      ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }
    ctx.restore(); // end world camera

    // 2. Pitch-dark vignette overlay around screen edges during dive!
    if (st.phase === 'dive') {
      const sx = sub.x - cx + sub.dir * 32, sy = sub.y - cy;
      const darkVig = ctx.createRadialGradient(sx, sy, lightR * 0.55, sx, sy, lightR * 1.45);
      const maxDark = st.sonarT > 0 ? 0.25 : clamp(0.45 + (sub.y / MH) * 0.48, 0.45, 0.90);
      darkVig.addColorStop(0, 'rgba(2, 6, 18, 0)');
      darkVig.addColorStop(1, `rgba(2, 6, 18, ${maxDark.toFixed(2)})`);
      ctx.fillStyle = darkVig;
      ctx.fillRect(0, 0, VW, VH);
    }

    // 3. HUD + Mini-Radar (top-right)
    if (st.phase === 'dive') {
      const o2Pct = clamp(st.o2 / Math.max(1, st.maxO2), 0, 1);
      ctx.fillStyle = 'rgba(15,23,42,0.82)'; ctx.fillRect(10, 10, 195, 22);
      ctx.fillStyle = o2Pct < 0.25 ? '#f43f5e' : '#38bdf8'; ctx.fillRect(10, 10, 195 * o2Pct, 22);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 12px system-ui,sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(`🫧 O₂: ${Math.ceil(st.o2)}s · Độ sâu ${Math.round(sub.y)}m`, 16, 25);

      ctx.fillStyle = 'rgba(15,23,42,0.82)'; ctx.fillRect(10, 36, 220, 20);
      ctx.fillStyle = '#fde047'; ctx.fillText(`🛡️ ${'❤️'.repeat(Math.max(0, sub.hull))} · 🎒 Khoang: ${st.cargo.length}/${st.maxCargo}`, 16, 50);

      // Mini-Radar
      const rw = 116, rh = 68, rx = VW - rw - 10, ry = 10;
      ctx.fillStyle = 'rgba(2, 12, 27, 0.85)'; ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5; ctx.strokeRect(rx, ry, rw, rh);
      ctx.fillStyle = 'rgba(74,222,128,0.35)'; ctx.fillRect(rx, ry, rw, (SURFACE_Y / MH) * rh);
      // Radar blips: NPCs (cyan), Chests & Mutants (gold when Sonar active), Player (white)
      for (const n of st.npcs) {
        ctx.fillStyle = '#38bdf8'; ctx.fillRect(rx + (n.x / MW) * rw - 2, ry + (n.y / MH) * rh - 2, 4, 4);
      }
      if (st.sonarT > 0) {
        for (const e of st.entities) {
          if (e.locked) continue;
          ctx.fillStyle = e.kind === 'chest' || e.mutant ? '#fde047' : '#6ee7b7';
          ctx.fillRect(rx + (e.x / MW) * rw - 1.5, ry + (e.y / MH) * rh - 1.5, 3, 3);
        }
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(rx + (sub.x / MW) * rw, ry + (sub.y / MH) * rh, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function loop(ts) {
    const dlg = el('ecoCastModal');
    if (!dlg?.open) { raf = 0; clearAllInput(); return; }
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    try {
      if (!el('hfConfirmModal')?.open) step(dt);
      render();
    } catch (err) {
      console.warn('FishCast frame error:', err);
    }
    if (dlg.open) raf = requestAnimationFrame(loop);
    else { raf = 0; clearAllInput(); }
  }

  function bindInputs() {
    if (bound) return;
    const cv = el('castCanvas');
    const btn = el('castActionBtn');
    const dpad = el('castDpadGrid');
    if (!cv || !btn) return;
    bound = true;
    const toLocal = (e) => {
      const r = cv.getBoundingClientRect();
      return { x: clamp(((e.clientX - r.left) / Math.max(1, r.width)) * VW, 0, VW), y: clamp(((e.clientY - r.top) / Math.max(1, r.height)) * VH, 0, VH) };
    };
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('pointerdown', (e) => {
      if (!st) return;
      if (e.cancelable) e.preventDefault();
      canvasPtrId = e.pointerId;
      try { cv.setPointerCapture?.(e.pointerId); } catch {}
      const p = toLocal(e); st.ptrScreenX = p.x; st.ptrScreenY = p.y; st.ptrActive = true;
      if (st.phase !== 'dive') startDive();
    });
    cv.addEventListener('pointermove', (e) => {
      if (!st || !st.ptrActive || (canvasPtrId != null && e.pointerId !== canvasPtrId)) return;
      if (e.cancelable) e.preventDefault();
      const p = toLocal(e); st.ptrScreenX = p.x; st.ptrScreenY = p.y;
    });
    const endCanvasPtr = (e) => {
      if (canvasPtrId != null && e?.pointerId != null && e.pointerId !== canvasPtrId) return;
      canvasPtrId = null;
      if (st) st.ptrActive = false;
    };
    cv.addEventListener('pointerup', endCanvasPtr);
    cv.addEventListener('pointercancel', endCanvasPtr);
    cv.addEventListener('lostpointercapture', () => endCanvasPtr(null));

    if (dpad) {
      const applyDpadPoint = (e) => {
        const r = dpad.getBoundingClientRect();
        const cx = r.left + r.width * 0.5, cy = r.top + r.height * 0.5;
        const dx = e.clientX - cx, dy = e.clientY - cy;
        const dead = Math.min(r.width, r.height) * 0.14;
        keys.left = dx < -dead;
        keys.right = dx > dead;
        keys.up = dy < -dead;
        keys.down = dy > dead;
        syncDpadVisuals();
      };
      const endDpadPtr = (e) => {
        if (dpadPtrId != null && e?.pointerId != null && e.pointerId !== dpadPtrId) return;
        dpadPtrId = null;
        keys.up = keys.down = keys.left = keys.right = false;
        syncDpadVisuals();
      };
      dpad.addEventListener('contextmenu', e => e.preventDefault());
      dpad.addEventListener('pointerdown', (e) => {
        if (e.cancelable) e.preventDefault();
        dpadPtrId = e.pointerId;
        try { dpad.setPointerCapture?.(e.pointerId); } catch {}
        applyDpadPoint(e);
      });
      dpad.addEventListener('pointermove', (e) => {
        if (dpadPtrId == null || e.pointerId !== dpadPtrId) return;
        if (e.cancelable) e.preventDefault();
        applyDpadPoint(e);
      });
      dpad.addEventListener('pointerup', endDpadPtr);
      dpad.addEventListener('pointercancel', endDpadPtr);
      dpad.addEventListener('lostpointercapture', () => endDpadPtr(null));
    }

    window.addEventListener('pointerup', (e) => {
      if (canvasPtrId == null || e.pointerId === canvasPtrId) { canvasPtrId = null; if (st) st.ptrActive = false; }
      if (dpadPtrId == null || e.pointerId === dpadPtrId) { dpadPtrId = null; keys.up = keys.down = keys.left = keys.right = false; syncDpadVisuals(); }
    });
    window.addEventListener('pointercancel', clearAllInput);
    window.addEventListener('blur', clearAllInput);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clearAllInput();
      else if (el('ecoCastModal')?.open) {
        lastTs = performance.now();
        if (!raf) raf = requestAnimationFrame(loop);
      }
    });
    btn.addEventListener('click', () => startDive());

    window.addEventListener('keydown', (e) => {
      if (!st || st.phase !== 'dive' || el('hfConfirmModal')?.open) return;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); keys.up = true; }
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); keys.down = true; }
      else if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); keys.left = true; }
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); keys.right = true; }
      else if (e.code === 'Space') { e.preventDefault(); triggerSonar(); }
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.up = false;
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') keys.down = false;
      else if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
    });
  }

  function open() {
    const dlg = el('ecoCastModal');
    if (!dlg) return;
    bindInputs();
    ensureSubImgs();
    lastBaitKey = '';
    lastUiState = { status: null, pad: null, sonarShow: null, sonarDis: null, sonarTxt: null, btnDis: null, btnTxt: null };
    clearAllInput();
    resetState();
    if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
    updateUI();
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    lastTs = performance.now();
    raf = requestAnimationFrame(loop);
  }

  function close(confirmed = false) {
    if (st?.phase === 'dive' && !confirmed) {
      clearAllInput();
      const current = st;
      const leave = () => { if (st === current) close(true); };
      const msg = 'Rời tàu giữa chuyến sẽ mất phí đã trả, lượt lặn đã dùng và đồ chưa cập bến.';
      if (typeof window.hfConfirm === 'function') window.hfConfirm(msg, leave, {title:'Hủy chuyến lặn?', okText:'Hủy chuyến', cancelText:'Lặn tiếp', danger:true});
      else if (window.confirm(msg)) leave();
      return;
    }
    if (st?.phase === 'dive') finishDive(false, 'Đã hủy chuyến lặn');
    clearAllInput();
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    const dlg = el('ecoCastModal');
    if (dlg?.open) dlg.close();
  }

  window.FishCast = { open, close, setBait, upgradeNet: upgradeSubFromModal, triggerSonar, setDir, castsLeftToday, dailyMax };
})();
