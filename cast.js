'use strict';
// FishCast v2: Deep-Sea Submarine Expedition (Push-Your-Luck!)
// Steer the submarine with mouse/touch, illuminate the dark abyss with your headlight cone,
// capture rare/mutant fish & sunken chests into your cargo bay, dodge mines/jellyfish,
// and surface before O2 runs out to keep your haul! Upgrade Submarine Lv.0->3 for O2, cargo, radar & depth!
(() => {
  const CAST_COST = 45;
  const CAST_COOLDOWN = 75;
  const W = 520, H = 280;
  const SURFACE_Y = 38;
  const ZONE_Y = [40, 118, 196, H - 10]; // 0: Sunlight, 1: Twilight (Sub Lv.1), 2: Abyss (Sub Lv.2)

  const BAITS = {
    basic: { id: 'basic', name: 'Mồi thường', cost: 0,  desc: 'Chuyến lặn tiêu chuẩn' },
    meat:  { id: 'meat',  name: 'Mồi thịt',   cost: 25, desc: '+Nhiều Chiến binh & Săn mồi' },
    glow:  { id: 'glow',  name: 'Đèn siêu âm', cost: 55, desc: '+Cá Đột biến màu, Rương báu & Đèn sáng hơn' },
  };

  const RARE_COLORS = [
    { label: 'Hoàng Kim', tint: [1.35, 1.18, 0.58] },
    { label: 'Bạch Tạng', tint: [1.35, 1.32, 1.32] },
    { label: 'Tím Vực Sâu', tint: [1.18, 0.72, 1.38] },
    { label: 'Ngọc Bích', tint: [0.68, 1.32, 1.18] },
  ];

  // Submarine upgrade tiers (uses existing 'net' upgrade slot in FishEconomy for 100% save compatibility!)
  const SUB_TIERS = [
    { lv: 0, o2: 16, cargo: 1, light: 112, speed: 145, hull: 1, maxDepth: 0, label: 'Tàu Sơ Cấp' },
    { lv: 1, o2: 22, cargo: 2, light: 142, speed: 170, hull: 1, maxDepth: 1, label: 'Tàu Chạng Vạng' },
    { lv: 2, o2: 29, cargo: 3, light: 175, speed: 195, hull: 2, maxDepth: 2, label: 'Tàu Vực Sâu' },
    { lv: 3, o2: 38, cargo: 4, light: 215, speed: 225, hull: 3, maxDepth: 2, label: 'Tàu Thần Thoại' },
  ];
  const SUB_UPG_COSTS = [600, 1800, 4500];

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

  const el = id => document.getElementById(id);
  const active = () => !!window.FishEconomy?.active();
  const isEmergencyFree = () => world.fishes.length === 0;
  const subLevel = () => clamp(window.FishEconomy?.upgradeLevel?.('net') || 0, 0, 3);
  const subSpec = () => SUB_TIERS[subLevel()];
  const dailyMax = () => (subLevel() >= 3 ? 3 : 2);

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
    return CAST_COST + (BAITS[selectedBait]?.cost || 0);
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
      pool = r < 0.62 ? byGroup(['prey']) : (r < 0.88 ? byGroup(['support', 'bottom']) : byGroup(['fighter']));
    } else if (depth === 1) {
      pool = baitId === 'meat'
        ? (r < 0.25 ? byGroup(['bottom']) : (r < 0.78 ? byGroup(['fighter']) : byGroup(['predator'])))
        : (r < 0.32 ? byGroup(['support', 'bottom']) : (r < 0.80 ? byGroup(['fighter']) : byGroup(['predator'])));
    } else {
      // Abyss (Depth 2): ZERO trash prey fish! Only Fighters, Predators & rare bottom elites!
      pool = baitId === 'meat'
        ? (r < 0.42 ? byGroup(['fighter']) : byGroup(['predator']))
        : (r < 0.22 ? byGroup(['bottom']) : (r < 0.65 ? byGroup(['fighter']) : byGroup(['predator'])));
    }
    const use = pool.length ? pool : all;
    return use[Math.floor(Math.random() * use.length)];
  }

  function spawnEntities(baitId) {
    const entities = [];
    const hazards = [];
    const maxD = subSpec().maxDepth;
    const lv = subLevel();

    for (let d = 0; d < 3; d++) {
      const yMin = ZONE_Y[d] + 16, yMax = ZONE_Y[d + 1] - 14;
      const fishN = d === 0 ? 4 : (d === 1 ? 4 : 3);
      for (let i = 0; i < fishN; i++) {
        const id = pickSpecies(d, baitId);
        const sp = SPECIES[id];
        const g = sp?.profile?.group || 'prey';
        const mutChance = (baitId === 'glow' ? 0.26 : 0.08) + d * 0.14 + lv * 0.05;
        const mutant = Math.random() < mutChance;
        const dir = Math.random() < 0.5 ? 1 : -1;
        const spd = (d === 2 ? 78 : d === 1 ? 58 : 42) * (0.85 + Math.random() * 0.35);
        entities.push({
          kind: 'fish', id, depth: d, group: g, mutant,
          x: 50 + Math.random() * (W - 100),
          y: yMin + Math.random() * Math.max(8, yMax - yMin),
          vx: dir * spd, dir, bob: Math.random() * 6.28,
          size: d === 2 ? 36 : (d === 1 ? 31 : 25),
          locked: d > maxD,
          captureT: 0,
        });
      }
      // Sunken Treasure Chests in Twilight & Abyss!
      if (d >= 1) {
        const chestProb = d === 2 ? (baitId === 'glow' ? 0.95 : 0.72) : (baitId === 'glow' ? 0.65 : 0.38);
        if (Math.random() < chestProb) {
          entities.push({
            kind: 'chest', depth: d, gold: d === 2,
            x: 65 + Math.random() * (W - 130),
            y: yMax - 4,
            vx: 0, dir: 1, bob: Math.random() * 6.28,
            size: 28, locked: d > maxD, captureT: 0,
          });
        }
      }
      // Hazards: Jellyfish in Twilight, Sea Mines & Jellyfish in Abyss!
      if (d === 1) {
        hazards.push({ kind: 'jelly', depth: 1, x: 90 + Math.random() * (W - 180), y: (yMin + yMax) * 0.5, vx: 38, vy: 18, r: 16, p: Math.random() * 6 });
      } else if (d === 2) {
        hazards.push({ kind: 'mine', depth: 2, x: 110 + Math.random() * 140, y: yMin + 24, vx: 22, vy: 0, r: 17, p: 0 });
        hazards.push({ kind: 'mine', depth: 2, x: W - 110 - Math.random() * 140, y: yMax - 18, vx: -28, vy: 0, r: 17, p: 2 });
        hazards.push({ kind: 'jelly', depth: 2, x: W * 0.5, y: (yMin + yMax) * 0.5, vx: 46, vy: 22, r: 16, p: 4 });
      }
    }
    return { entities, hazards };
  }

  function resetState(msg = '') {
    const spec = subSpec();
    const { entities, hazards } = spawnEntities(selectedBait);
    st = {
      phase: 'idle', // idle | dive | result
      sub: { x: W * 0.5, y: 24, vx: 0, vy: 0, dir: 1, propT: 0, hull: spec.hull, maxHull: spec.hull, invulnT: 0 },
      ptrX: W * 0.5,
      ptrY: 85,
      o2: spec.o2,
      maxO2: spec.o2,
      cargo: [],
      maxCargo: spec.cargo,
      entities,
      hazards,
      bubbles: [],
      pops: [],
      shake: 0,
      t: 0,
      status: msg || `Lặn tàu ngầm (${spec.label}) soi đèn săn cá & rương, nhớ trồi lên mặt nước trước khi cạn O₂!`,
    };
  }

  function addPop(x, y, text, color = '#fde047') {
    if (!st) return;
    st.pops.push({ x, y, text, color, life: 1.25, maxLife: 1.25 });
  }

  function setBait(id) {
    if (!BAITS[id] || (st && st.phase === 'dive')) return;
    selectedBait = id;
    if (st) {
      const { entities, hazards } = spawnEntities(selectedBait);
      st.entities = entities; st.hazards = hazards;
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
      // Clicking main button during dive triggers emergency surface if carrying cargo!
      if (st.cargo.length > 0) finishDive(true);
      return;
    }
    const free = isEmergencyFree();
    if (!free && castsLeftToday() <= 0) { FishEconomy.notice('Hôm nay đã hết chuyến lặn — chờ ngày mới!'); return; }
    const cd = cooldownLeft();
    if (cd > 0) { FishEconomy.notice(`Tàu đang nạp O₂ (${cd}s)`); return; }
    const cost = totalCost();
    if (!free && !FishEconomy.spend(cost, 'Lặn tàu ngầm ra khơi (' + BAITS[selectedBait].name + ')')) return;
    FishEconomy.markCast?.(!free);

    // Keep the exact entities visible on screen so what you see is what you hunt!
    const spec = subSpec();
    st.phase = 'dive';
    st.o2 = spec.o2;
    st.maxO2 = spec.o2;
    st.maxCargo = spec.cargo;
    st.cargo = [];
    st.sub = { x: W * 0.5, y: 48, vx: 0, vy: 20, dir: 1, propT: 0, hull: spec.hull, maxHull: spec.hull, invulnT: 0.8 };
    st.ptrX = W * 0.5;
    st.ptrY = 92;
    st.status = 'Rê chuột / chạm tay lái tàu soi đèn thu cá & rương · Trồi lên mặt nước (y < 40) để chốt lời!';
    soundEffect('splash');
    updateUI();
  }

  function finishDive(success, reason = '') {
    if (!st || st.phase !== 'dive') return;
    st.phase = 'result';
    if (!success) {
      const lostN = st.cargo.length;
      st.cargo = [];
      st.status = `💥 ${reason || 'Cạn O₂ giữa biển sâu!'} Tàu cứu hộ kéo về — mất ${lostN} chiến lợi phẩm chuyến này!`;
      addLog(`💥 <b>Chuyến lặn thất bại:</b> ${reason || 'Cạn O₂'} — mất toàn bộ khoang đồ.`, 'env');
      soundEffect('alert');
      updateUI();
      return;
    }

    if (!st.cargo.length) {
      st.status = '⚓ Tàu đã trồi lên an toàn nhưng khoang đang trống.';
      updateUI();
      return;
    }

    const summary = [];
    let fishesAdded = 0, chestsAdded = 0;
    for (const item of st.cargo) {
      if (item.kind === 'chest') {
        const treasureId = item.gold ? 'chest' : 'pearl';
        FishEconomy.addTreasure?.(treasureId, 1);
        const bonusCoins = item.gold ? 140 : 65;
        FishEconomy.credit?.(bonusCoins, item.gold ? 'Rương Vực Sâu' : 'Ngọc Chạng Vạng');
        chestsAdded++;
        summary.push(item.gold ? '📦 Rương Hoàng Kim (+140 xu)' : '🦪 Ngọc Chạng Vạng (+65 xu)');
      } else {
        if (!FishEconomy.canAdd(item.id)) {
          const comp = Math.round(FishEconomy.price(item.id) * 0.65);
          FishEconomy.credit?.(comp, 'Bán nhanh cá lặn (bể đầy)');
          summary.push(`${SPECIES[item.id]?.profile?.vi || 'Cá'} (bể đầy → +${comp} xu)`);
        } else {
          const f = spawnFish(item.id, undefined, undefined, 0.92, false, null, null, true);
          if (f) {
            if (item.mutant) {
              const rc = RARE_COLORS[Math.floor(Math.random() * RARE_COLORS.length)];
              f.genes.colorLabel = rc.label;
              f.genes.tint = [...rc.tint];
              f.genes.mutations = [...new Set([...(f.genes.mutations || []), 'Vực Sâu · ' + rc.label])];
            }
            if (item.depth >= 2) {
              f.genes.sizeGene = Math.max(f.genes.sizeGene || 1, 1.12);
              f.genes.speedGene = Math.max(f.genes.speedGene || 1, 1.12);
              window.grantFishExp?.(f, 75, true);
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
    st.status = `🎉 Chốt chuyến thành công! Thu về: ${summary.join(' · ')}`;
    addLog(`🚢 <b>Tàu Ngầm cập bến!</b> Mang về ${fishesAdded} cá${chestsAdded ? ` &amp; ${chestsAdded} kho báu` : ''}: <b>${summary.join(', ')}</b>!`, 'birth');
    soundEffect('victory');
    updateUI();
  }

  function updateUI() {
    const dlg = el('ecoCastModal');
    if (!dlg?.open || !st) return;
    const btn = el('castActionBtn');
    const stEl = el('castStatusText');
    const baitRow = el('castBaitRow');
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
          ? `<button type="button" class="hf-chip cast-upg-chip" ${!canEdit ? 'disabled' : ''} onclick="FishCast.upgradeNet()" title="Tăng O₂, đèn pha, khoang chứa & mở tầng sâu">⬆️ Tàu Lv.${lv}→${lv + 1} (${upgCost.toLocaleString('vi-VN')} xu)</button>`
          : `<span class="hf-chip active">🚢 ${spec.label} (MAX)</span>`;
        const row = Object.values(BAITS).map(b =>
          `<button type="button" class="hf-chip ${selectedBait === b.id ? 'active' : ''}" ${!canEdit || free ? 'disabled' : ''} onclick="FishCast.setBait('${b.id}')" title="${b.desc}">${b.name}${b.cost ? ` +${b.cost}` : ''}</button>`
        ).join('');
        baitRow.innerHTML = row + upgBtn;
      }
    }

    if (stEl) stEl.textContent = st.status;
    if (!btn) return;
    if (st.phase === 'dive') {
      btn.disabled = st.cargo.length === 0;
      btn.textContent = st.cargo.length > 0
        ? `⚓ Trồi lên chốt lời ngay! (${st.cargo.length}/${st.maxCargo} khoang)`
        : `🚢 Đang lặn · Rê chuột lái tàu tìm cá/rương (O₂ ${Math.ceil(st.o2)}s)`;
    } else {
      const noCash = !canAfford();
      btn.disabled = (!free && left <= 0) || cd > 0 || noCash;
      btn.textContent = free
        ? '🚢 Lặn cứu trợ miễn phí (Bể = 0)'
        : noCash
          ? `Không đủ ${cost} xu`
          : left <= 0
            ? `Hết chuyến hôm nay (0/${maxD})`
            : cd > 0
              ? `Nạp O₂ tàu · ${cd}s (${left}/${maxD})`
              : `🚢 Lặn thám hiểm · ${cost} xu (${left}/${maxD})`;
    }
  }

  function step(dt) {
    if (!st) return;
    st.t += dt;
    if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 20);
    const spec = subSpec();

    // Swim entities
    for (const e of st.entities) {
      e.bob += dt * 2.8;
      if (e.kind === 'fish') {
        e.x += e.vx * dt;
        if (e.x < 30) { e.x = 30; e.vx = Math.abs(e.vx); e.dir = 1; }
        if (e.x > W - 30) { e.x = W - 30; e.vx = -Math.abs(e.vx); e.dir = -1; }
      }
    }
    // Move hazards
    for (const h of st.hazards) {
      h.p += dt * 3;
      h.x += h.vx * dt;
      if (h.x < 36 || h.x > W - 36) h.vx *= -1;
      if (h.kind === 'jelly') {
        h.y += Math.sin(h.p) * 18 * dt;
      }
    }

    if (st.phase === 'dive') {
      const sub = st.sub;
      sub.propT += dt * 16;
      if (sub.invulnT > 0) sub.invulnT = Math.max(0, sub.invulnT - dt);

      // O2 drain (faster in deeper high-pressure zones!)
      const depthIdx = sub.y >= ZONE_Y[2] ? 2 : (sub.y >= ZONE_Y[1] ? 1 : 0);
      const o2Rate = depthIdx === 2 ? 1.35 : (depthIdx === 1 ? 1.12 : 0.92);
      st.o2 = Math.max(0, st.o2 - o2Rate * dt);
      if (st.o2 <= 0) {
        finishDive(false, 'Hết sạch O₂ dưới biển sâu!');
        return;
      }

      // Steer submarine smoothly toward pointer (clamped to unlocked depth!)
      const maxY = ZONE_Y[spec.maxDepth + 1] - 12;
      const ty = clamp(st.ptrY, 24, maxY);
      const tx = clamp(st.ptrX, 32, W - 32);
      const dx = tx - sub.x, dy = ty - sub.y, d = Math.hypot(dx, dy);
      if (d > 6) {
        const spd = Math.min(spec.speed, d * 3.8);
        sub.vx += ((dx / d) * spd - sub.vx) * Math.min(1, 7 * dt);
        sub.vy += ((dy / d) * spd - sub.vy) * Math.min(1, 7 * dt);
      } else {
        sub.vx *= 0.85; sub.vy *= 0.85;
      }
      sub.x = clamp(sub.x + sub.vx * dt, 30, W - 30);
      sub.y = clamp(sub.y + sub.vy * dt, 22, maxY);
      if (Math.abs(sub.vx) > 8) sub.dir = sub.vx >= 0 ? 1 : -1;

      if (Math.random() < 0.25) {
        st.bubbles.push({ x: sub.x - sub.dir * 26, y: sub.y + 3, r: 1.8 + Math.random() * 2, vy: -28 - Math.random() * 18, life: 0.9 });
      }

      // Surface with cargo -> WIN!
      if (sub.y <= SURFACE_Y && st.cargo.length > 0) {
        finishDive(true);
        return;
      }

      // Tractor-beam capture nearby unlocked fish/chests if cargo has space
      if (st.cargo.length < st.maxCargo) {
        for (let i = st.entities.length - 1; i >= 0; i--) {
          const e = st.entities[i];
          if (e.locked) continue;
          const dist = Math.hypot(e.x - sub.x, e.y - sub.y);
          if (dist < 42) {
            e.captureT += dt;
            const needT = e.kind === 'chest' ? 0.35 : (e.depth === 2 ? 0.45 : 0.28);
            if (e.captureT >= needT) {
              st.entities.splice(i, 1);
              st.cargo.push(e);
              const label = e.kind === 'chest' ? (e.gold ? '📦 Rương Hoàng Kim!' : '🦪 Ngọc Chạng Vạng!') : `🐟 Bắt ${SPECIES[e.id]?.profile?.vi || 'Cá'}${e.mutant ? ' 🎨' : ''}!`;
              addPop(sub.x, sub.y - 24, label, '#6ee7b7');
              soundEffect('coin');
              updateUI();
              if (st.cargo.length >= st.maxCargo) {
                st.status = '✅ Khoang đã đầy! Hãy lái tàu trồi lên mặt nước (hoặc bấm nút) để chốt lời!';
                updateUI();
              }
              break;
            }
          } else {
            e.captureT = Math.max(0, e.captureT - dt * 2);
          }
        }
      }

      // Hazard collision (Jellyfish / Sea Mines)
      if (sub.invulnT <= 0) {
        for (const h of st.hazards) {
          if (h.depth > spec.maxDepth) continue;
          if (Math.hypot(h.x - sub.x, h.y - sub.y) < h.r + 18) {
            sub.hull--;
            sub.invulnT = 1.3;
            st.o2 = Math.max(0, st.o2 - 3.5);
            st.shake = 8;
            sub.vx = (sub.x >= h.x ? 1 : -1) * 160;
            sub.vy = -90;
            addPop(sub.x, sub.y - 24, h.kind === 'mine' ? '💣 NỔ THỦY LÔI! -1 Giáp' : '🪼 SỨA CHÍCH! -1 Giáp', '#fb7185');
            soundEffect('alert');
            if (sub.hull <= 0) {
              finishDive(false, h.kind === 'mine' ? 'Tàu nổ tung vì Thủy Lôi!' : 'Tàu chập điện vì Sứa Độc!');
              return;
            }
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
      const p = st.pops[i]; p.y -= 24 * dt; p.life -= dt;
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

    ctx.save();
    if (st.shake > 0.2) ctx.translate((Math.random() - 0.5) * st.shake, (Math.random() - 0.5) * st.shake);

    // 3-depth ocean gradient (gets very dark in Abyss!)
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0ea5e9');
    bg.addColorStop(0.16, '#0369a1');
    bg.addColorStop(0.45, '#0c2a4d');
    bg.addColorStop(0.75, '#061326');
    bg.addColorStop(1, '#020612');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Surface line (Safe Extract Zone)
    ctx.fillStyle = st.cargo.length > 0 && st.phase === 'dive' ? 'rgba(74, 222, 128, 0.25)' : 'rgba(186, 230, 253, 0.16)';
    ctx.fillRect(0, 0, W, SURFACE_Y);
    ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, SURFACE_Y); ctx.lineTo(W, SURFACE_Y); ctx.stroke();

    // Depth dividers & labels
    const zLabels = ['Tầng Sáng (Lv.0)', 'Chạng Vạng (Tàu Lv.1)', 'Đáy Vực Tối · Cá Hiếm & Rương (Tàu Lv.2)'];
    for (let d = 0; d < 3; d++) {
      if (d > 0) {
        ctx.strokeStyle = 'rgba(148,163,184,0.28)'; ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.moveTo(0, ZONE_Y[d]); ctx.lineTo(W, ZONE_Y[d]); ctx.stroke();
        ctx.setLineDash([]);
      }
      if (d > spec.maxDepth) {
        ctx.fillStyle = 'rgba(2,6,23,0.58)';
        ctx.fillRect(0, ZONE_Y[d], W, ZONE_Y[d + 1] - ZONE_Y[d]);
      }
      ctx.fillStyle = d > spec.maxDepth ? '#94a3b8' : 'rgba(224,242,254,0.72)';
      ctx.font = 'bold 10px system-ui,sans-serif'; ctx.textAlign = 'left';
      ctx.fillText((d > spec.maxDepth ? '🔒 ' : '') + zLabels[d], 8, ZONE_Y[d] + 13);
    }

    // Entities (in Abyss during dive, only clearly visible inside headlight radius!)
    for (const e of st.entities) {
      const distSub = Math.hypot(e.x - st.sub.x, e.y - st.sub.y);
      const inDark = st.phase === 'dive' && e.depth === 2 && distSub > lightR;
      const alpha = e.locked ? 0.25 : (inDark ? 0.10 : 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      const y = e.y + Math.sin(e.bob) * 3;
      if (e.kind === 'chest') {
        ctx.fillStyle = e.gold ? 'rgba(250,204,21,0.32)' : 'rgba(56,189,248,0.28)';
        ctx.beginPath(); ctx.arc(e.x, y, 16, 0, Math.PI * 2); ctx.fill();
        ctx.font = '20px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(e.gold ? '📦' : '🦪', e.x, y + 7);
      } else {
        if (e.mutant) {
          ctx.fillStyle = 'rgba(250,204,21,0.30)';
          ctx.beginPath(); ctx.arc(e.x, y, e.size * 0.56, 0, Math.PI * 2); ctx.fill();
        }
        const im = getIcon(SPECIES[e.id]?.iconUrl);
        ctx.translate(e.x, y);
        ctx.scale(e.dir >= 0 ? 1 : -1, 1);
        if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, -e.size * 0.5, -e.size * 0.42, e.size, e.size * 0.84);
      }
      ctx.restore();
      if (e.captureT > 0) {
        ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(e.x, y, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, e.captureT / 0.35)); ctx.stroke();
      }
    }

    // Hazards (Mines & Jellyfish)
    for (const h of st.hazards) {
      if (h.depth > spec.maxDepth) continue;
      const distSub = Math.hypot(h.x - st.sub.x, h.y - st.sub.y);
      const inDark = st.phase === 'dive' && h.depth === 2 && distSub > lightR * 1.05;
      ctx.save();
      ctx.globalAlpha = inDark ? 0.14 : 0.95;
      ctx.fillStyle = 'rgba(244,63,94,0.24)';
      ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); ctx.fill();
      ctx.font = '19px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(h.kind === 'mine' ? '💣' : '🪼', h.x, h.y + 6);
      ctx.restore();
    }

    // Submarine & Headlight Cone!
    const sub = st.sub;
    if (st.phase === 'dive') {
      ctx.save();
      const lg = ctx.createRadialGradient(sub.x + sub.dir * 26, sub.y + 4, 8, sub.x + sub.dir * 26, sub.y + 4, lightR);
      lg.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
      lg.addColorStop(0.65, 'rgba(125, 211, 252, 0.14)');
      lg.addColorStop(1, 'rgba(125, 211, 252, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(sub.x + sub.dir * 26, sub.y + 4, lightR, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    const blink = sub.invulnT > 0 && Math.floor(st.t * 16) % 2 === 0;
    if (!blink) {
      ctx.save();
      ctx.translate(sub.x, sub.y);
      ctx.scale(sub.dir, 1);
      const hull = subImgs.hull;
      const prop = subImgs.props[Math.floor(sub.propT) % 4];
      if (prop && prop.complete && prop.naturalWidth > 0) ctx.drawImage(prop, -36, -6, 16, 16);
      if (hull && hull.complete && hull.naturalWidth > 0) ctx.drawImage(hull, -26, -22, 52, 44);
      else { ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.ellipse(0, 0, 22, 13, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }

    // Bubbles
    ctx.fillStyle = 'rgba(224,242,254,0.5)';
    for (const b of st.bubbles) {
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    }

    // Dive HUD bar at top
    if (st.phase === 'dive') {
      const o2Pct = clamp(st.o2 / Math.max(1, st.maxO2), 0, 1);
      ctx.fillStyle = 'rgba(15,23,42,0.78)'; ctx.fillRect(8, 6, 170, 18);
      ctx.fillStyle = o2Pct < 0.25 ? '#f43f5e' : '#38bdf8'; ctx.fillRect(8, 6, 170 * o2Pct, 18);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui,sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(`🫧 O₂: ${Math.ceil(st.o2)}s`, 14, 19);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fde047';
      ctx.fillText(`🛡️ Giáp: ${'❤️'.repeat(Math.max(0, sub.hull))} · 🎒 Khoang: ${st.cargo.length}/${st.maxCargo}`, W - 10, 19);
      if (st.cargo.length > 0) {
        ctx.textAlign = 'center'; ctx.fillStyle = '#4ade80';
        ctx.fillText('▲ LÊN MẶT NƯỚC ĐỂ CHỐT LỜI ▲', W * 0.5, 33);
      }
    }

    // Popups
    for (const p of st.pops) {
      ctx.save();
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.font = 'bold 12px system-ui,sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#0f172a'; ctx.fillText(p.text, p.x + 1, p.y + 1);
      ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }
    ctx.restore();
  }

  function loop(ts) {
    const dlg = el('ecoCastModal');
    if (!dlg?.open) { raf = 0; return; }
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    step(dt);
    render();
    raf = requestAnimationFrame(loop);
  }

  function bindInputs() {
    if (bound) return;
    const cv = el('castCanvas');
    const btn = el('castActionBtn');
    if (!cv || !btn) return;
    bound = true;
    const toLocal = (e) => {
      const r = cv.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / Math.max(1, r.width)) * W, y: ((e.clientY - r.top) / Math.max(1, r.height)) * H };
    };
    cv.addEventListener('pointermove', (e) => {
      if (!st || st.phase !== 'dive') return;
      const p = toLocal(e); st.ptrX = p.x; st.ptrY = p.y;
    });
    cv.addEventListener('pointerdown', (e) => {
      if (!st) return;
      const p = toLocal(e); st.ptrX = p.x; st.ptrY = p.y;
      if (st.phase !== 'dive') startDive();
    });
    btn.addEventListener('click', () => startDive());
  }

  function open() {
    const dlg = el('ecoCastModal');
    if (!dlg) return;
    bindInputs();
    ensureSubImgs();
    lastBaitKey = '';
    resetState();
    if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
    updateUI();
    lastTs = performance.now();
    if (!raf) raf = requestAnimationFrame(loop);
  }

  function close() {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    const dlg = el('ecoCastModal');
    if (dlg?.open) dlg.close();
  }

  window.FishCast = { open, close, setBait, upgradeNet: upgradeSubFromModal, castsLeftToday, dailyMax };
})();
