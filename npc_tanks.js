'use strict';
// NpcTanks: Companion NPC aquariums that evolve alongside the player!
// Lightweight visual-only showcase tanks (fish swim peacefully without hunger/death overhead),
// tailored to each NPC's personality, with Orion starting as an ultra-strong endgame benchmark!
(() => {
  const W = 740, H = 370;

  const PROFILES = {
    orion:   { style: 'Đại gia Vực Sâu (Trùm mạnh sẵn)',    water: ['#061936', '#0c2d5c', '#051024'], groups: ['predator', 'fighter'], caves: ['abyss', 'abyss', 'coral'], reefs: ['glow', 'hard', 'blue', 'hard', 'glow'], shiny: 0.9, growth: 1.55, isTitan: true, duelChance: 0.92, minRep: 3, accept: 'Hừm, ngươi có bản lĩnh đấy. Lên Võ Đài cho ta xem thực lực!', decline: 'Ngươi chưa đủ danh tiếng với ta đâu (cần ≥ 3 Danh tiếng)!' },
    maris:   { style: 'Bể Y Tế · Toàn cá chăm & nước sạch', water: ['#083b54', '#0e607a', '#072a3d'], groups: ['support', 'bottom', 'prey'], caves: ['coral', 'natural'], reefs: ['fan', 'rose', 'blue', 'soft', 'kelp', 'fan'], shiny: 0.35, growth: 0.88, duelChance: 0.12, accept: 'Thôi được, chỉ giao hữu nhẹ tay thôi nhé!', decline: 'Tôi là bác sĩ cá, không muốn các bé bị thương đâu! Phụ tôi cho ăn nhé?' },
    atlas:   { style: 'Trại Võ Sĩ · Tốc độ & Chiến thần',   water: ['#082c4e', '#104472', '#071b33'], groups: ['fighter', 'predator'], caves: ['abyss', 'natural'], reefs: ['hard', 'kelp', 'hard'], shiny: 0.45, growth: 1.24, duelChance: 0.95, accept: 'Haha, đúng ý ta! Đem chiến thần lên Võ Đài đọ tốc độ ngay!', decline: 'Cá của ta vừa tập xong, hẹn mai ta tiếp chiêu!' },
    finn:    { style: 'Hạm Đội Viễn Dương · Cá Săn Mồi',    water: ['#072642', '#0c3f68', '#06192c'], groups: ['predator', 'fighter'], caves: ['coral', 'natural'], reefs: ['kelp', 'hard', 'kelp'], shiny: 0.35, growth: 1.18, duelChance: 0.88, accept: 'Thuyền trưởng không bao giờ né kèo! Lên sàn thôi!', decline: 'Hôm nay gió lớn, ta đang bận xếp hàng hóa, hẹn hôm khác nhé!' },
    pearl:   { style: 'Cung Điện Sắc Đẹp · Cá Đột Biến',    water: ['#162452', '#263a78', '#0d1536'], groups: ['prey', 'support', 'fighter'], caves: ['coral'], reefs: ['rose', 'glow', 'blue', 'rose', 'glow'], shiny: 0.85, growth: 1.08, duelChance: 0.42, accept: 'Được thôi, nhưng đừng làm xước vây đẹp của cá ta đấy!', decline: 'Cá của ta vừa dưỡng sắc xong, không đánh nhau hôm nay đâu!' },
    iris:    { style: 'Phòng Triển Lãm Quý Hiếm',           water: ['#12284e', '#1c4272', '#0a1933'], groups: ['prey', 'support', 'bottom'], caves: ['coral', 'crevice'], reefs: ['glow', 'blue', 'glow', 'rose'], shiny: 0.80, growth: 1.05, duelChance: 0.40, accept: 'Một trận biểu diễn nghệ thuật sao? Ta nhận lời!', decline: 'Cá triển lãm chỉ để ngắm thôi, hẹn bạn dịp lễ hội nhé!' },
    sylva:   { style: 'Khu Bảo Tồn Rạn San Hô',             water: ['#063c46', '#0b6067', '#05272e'], groups: ['prey', 'support', 'bottom'], caves: ['coral', 'crevice'], reefs: ['hard', 'kelp', 'grass', 'fan', 'rose', 'blue', 'hard'], shiny: 0.40, growth: 0.96, duelChance: 0.15, accept: 'Chỉ giao lưu tự nhiên thôi nhé, không làm hỏng rạn!', decline: 'Tôi thích sự yên bình cho khu bảo tồn, xin phép từ chối nhé!' },
    barnaby: { style: 'Trại San Hô & Đội Dọn Đáy',          water: ['#083847', '#0e5766', '#06242f'], groups: ['bottom', 'support'], caves: ['natural', 'crevice'], reefs: ['hard', 'soft', 'kelp', 'grass', 'fan', 'hard'], shiny: 0.25, growth: 0.90, duelChance: 0.20, accept: 'Đội dọn đáy của ta cũng cứng lắm đấy, thử xem sao!', decline: 'Mấy đứa nhà ta chỉ giỏi dọn cát thôi, không mê đấm đá đâu!' },
    coral:   { style: 'Vườn Ươm Lai Tạo Thế Hệ Cao',        water: ['#093b5c', '#12638c', '#06263d'], groups: ['prey', 'support'], caves: ['natural', 'crevice'], reefs: ['grass', 'rose', 'grass', 'soft', 'blue'], shiny: 0.55, growth: 0.94, duelChance: 0.18, accept: 'Để xem đời F nhà mình có khỏe không nào!', decline: 'Bể đang có nhiều cá con và trứng lắm, tôi không nhận thách đấu đâu!' },
    lumen:   { style: 'Thư Viện Phả Hệ Cổ Đại',             water: ['#0c254a', '#183f73', '#071730'], groups: ['prey', 'fighter', 'bottom'], caves: ['abyss', 'crevice'], reefs: ['glow', 'grass', 'hard', 'glow'], shiny: 0.60, growth: 1.02, duelChance: 0.50, accept: 'Hãy để huyết thống cổ đại phân cao thấp trên Võ Đài!', decline: 'Hôm nay ta bận ghi chép phả hệ, để dịp khác nhé!' },
    mira:    { style: 'Tiệm Giống Sắc Màu Của Mira',        water: ['#08385c', '#126291', '#06253f'], groups: ['prey', 'support', 'bottom'], caves: ['natural', 'crevice'], reefs: ['soft', 'kelp', 'rose', 'grass', 'fan'], shiny: 0.55, growth: 0.92, duelChance: 0.52, accept: 'Chơi luôn! Giao hữu vui vẻ với cậu nhé!', decline: 'Chị đang bận mở tiệm tiếp khách, hẹn cậu hôm khác nha!' },
    neris:   { style: 'Phòng Thí Nghiệm Gene Vực Sâu',      water: ['#082c49', '#0e4d70', '#051a2e'], groups: ['support', 'bottom', 'fighter'], caves: ['coral', 'natural'], reefs: ['glow', 'fan', 'kelp', 'glow'], shiny: 0.65, growth: 1.06, duelChance: 0.58, accept: 'Tuyệt! Ta cần thêm dữ liệu thực chiến cho nghiên cứu gene!', decline: 'Mẫu thí nghiệm hôm nay chưa ổn định, ta từ chối nhé!' },
    nyx:     { style: 'Hồ Đêm Huyền Ảo Của Nyx',            water: ['#090f2b', '#141d4a', '#050817'], groups: ['predator', 'bottom', 'support'], caves: ['abyss', 'crevice'], reefs: ['glow', 'blue', 'glow', 'hard'], shiny: 0.75, growth: 1.12, duelChance: 0.82, accept: 'Thú vị đấy... để xem cá của ngươi trụ được mấy hiệp!', decline: 'Đêm nay ta không có hứng, đi chỗ khác chơi đi.' },
    brine:   { style: 'Bể Nuôi Thương Phẩm Hoàng Gia',      water: ['#09364f', '#125673', '#062233'], groups: ['prey', 'bottom', 'predator'], caves: ['natural'], reefs: ['soft', 'kelp', 'soft', 'kelp'], shiny: 0.20, growth: 0.84, duelChance: 0.48, accept: 'Đấu xong nếu thắng nhớ đãi ta bữa tiệc cá nhé!', decline: 'Bếp hoàng gia đang bận rộn lắm, không rảnh đánh đấm đâu!' },
  };

  function portrait(npcId) {
    return npcId === 'iris' ? 'npc/iris.jpg' : `npc/${npcId}.png`;
  }

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return ((h >>> 0) % 100000) / 100000;
  }

  function curDay() { return Math.max(1, Math.floor(world.dayCount || 1)); }

  function playerPower() {
    const fs = (world.fishes || []).filter(f => !f.isBoss && !f.isArenaNpc);
    const fishScore = fs.reduce((s, f) => s + 26 + (f.level || 1) * 28 + (f.generation || 0) * 8 + (f.genes?.colorLabel ? 22 : 0), 0);
    const caveScore = (world.terrainSites || []).reduce((s, c) => s + (c.hp > 0 ? 70 + (c.level || 0) * 55 : 0), 0);
    const reefScore = (world.kelps || []).filter(k => (k.hp ?? 0) > 25).length * 28;
    return Math.max(220, Math.round(fishScore + caveScore + reefScore));
  }

  function buildTankSpec(npcId, baseOnly = false) {
    const prof = PROFILES[npcId] || PROFILES.mira;
    const d = curDay();
    const pPow = playerPower();
    const npcObj = (window.Civilization?.NPCS || []).find(n => n.id === npcId) || { id: npcId, name: npcId, icon: '🐟', role: 'Cư dân đại dương' };

    // Companion progression: scales with player & day + personality variance (Orion starts ultra-strong!)
    const swing = 0.86 + hash(`${npcId}:swing:${Math.floor((d - 1) / 2)}`) * 0.28;
    let rawPow = prof.isTitan
      ? Math.max(2600 + d * 140, Math.round(pPow * 1.48 * swing))
      : Math.max(180 + d * 55, Math.round(pPow * prof.growth * swing));

    const tier = rawPow >= 2400 ? 4 : rawPow >= 1400 ? 3 : rawPow >= 700 ? 2 : 1;
    const fishCount = prof.isTitan ? 13 : Math.min(14, Math.max(5, Math.round(4 + tier * 2 + hash(`${npcId}:cnt:${d}`) * 3)));

    const allIds = Object.keys(SPECIES).map(Number).sort((a, b) => a - b);
    const pool = allIds.filter(id => prof.groups.includes(SPECIES[id]?.profile?.group));
    const usePool = pool.length ? pool : allIds;

    let fishes = [];
    for (let i = 0; i < fishCount; i++) {
      const spId = usePool[Math.floor(hash(`${npcId}:sp:${i}:${Math.floor(d / 3)}`) * usePool.length)];
      const sp = SPECIES[spId];
      const lv = prof.isTitan
        ? (i < 4 ? 5 : 4)
        : Math.min(5, Math.max(1, tier + (i < 2 ? 1 : 0) - (hash(`${npcId}:lv:${i}`) > 0.6 ? 1 : 0)));
      const gen = prof.isTitan ? 4 + (i % 4) : Math.max(0, Math.floor((d - 1) / 2) + (i % 3));
      const isShiny = hash(`${npcId}:sh:${i}`) < prof.shiny;
      const tint = isShiny && typeof RARE_TINTS !== 'undefined' && RARE_TINTS.length
        ? RARE_TINTS[Math.floor(hash(`${npcId}:ti:${i}`) * RARE_TINTS.length)]
        : null;
      const baseHp = (sp?.profile?.hp || 100) * (1 + (lv - 1) * 0.24) * (1 + Math.min(4, gen) * 0.08);
      const baseAtk = (sp?.profile?.atk || 12) * (1 + (lv - 1) * 0.20);
      fishes.push({
        speciesId: spId,
        speciesName: sp?.profile?.vi || 'Cá Đại Dương',
        group: sp?.profile?.group || 'prey',
        lv, gen, tint,
        hp: Math.round(baseHp),
        atk: Math.round(baseAtk),
        kingCrown: prof.isTitan && i === 0,
        x: 80 + hash(`${npcId}:fx:${i}`) * (W - 160),
        y: 74 + hash(`${npcId}:fy:${i}`) * (H - 165),
        vx: (hash(`${npcId}:vx:${i}`) < 0.5 ? -1 : 1) * (32 + hash(`${npcId}:vs:${i}`) * 46),
        vy: (hash(`${npcId}:vy:${i}`) - 0.5) * 18,
        size: 40 + lv * 5 + (sp?.profile?.group === 'predator' ? 10 : 0),
        phase: i * 1.3,
      });
    }
    fishes.sort((a, b) => (b.lv * 100 + b.hp + b.atk * 4) - (a.lv * 100 + a.hp + a.atk * 4));

    const caves = prof.caves.slice(0, prof.isTitan ? 3 : Math.min(prof.caves.length, Math.max(1, tier))).map((type, idx, arr) => ({
      type,
      x: (W / (arr.length + 1)) * (idx + 1),
    }));
    const reefs = prof.reefs.slice(0, prof.isTitan ? prof.reefs.length : Math.min(prof.reefs.length, 2 + tier)).map((type, idx, arr) => ({
      type,
      x: 55 + ((W - 110) / Math.max(1, arr.length - 1 || 1)) * idx,
      phase: idx * 1.1,
    }));

    // Use the persisted roster, including losses and player gifts, when visiting.
    const savedRoster = !baseOnly && window.NpcSociety?.roster(npcId);
    if (savedRoster?.length && fishes.length) {
      rawPow = NpcSociety.power(npcId, {power:rawPow,fishes});
      const templates=fishes;
      fishes=savedRoster.map((f,i)=>{
        const t=templates[i%templates.length],sp=SPECIES[f.speciesId]?.profile;
        return {...t,speciesId:f.speciesId,speciesName:sp?.vi||'Cá Đại Dương',group:sp?.group||'prey',lv:f.lv,gen:f.gen,tint:f.tint,
          hp:Math.round((sp?.hp||100)*(1+(f.lv-1)*.24)*(1+Math.min(4,f.gen)*.08)),atk:Math.round((sp?.atk||12)*(1+(f.lv-1)*.20)),
          x:80+hash(`${npcId}:savedx:${f.key}`)*(W-160),y:74+hash(`${npcId}:savedy:${f.key}`)*(H-165),
          size:40+f.lv*5+(sp?.group==='predator'?10:0),phase:i*1.3,kingCrown:false};
      }).sort((a,b)=>(b.lv*100+b.hp+b.atk*4)-(a.lv*100+a.hp+a.atk*4));
      if(prof.isTitan)fishes[0].kingCrown=true;
    }
    const ratio = rawPow / Math.max(1, pPow);
    const compareLabel = prof.isTitan
      ? (ratio > 1.05 ? '👑 Trùm Vô Địch' : '🔥 Bạn đã vượt Trùm!')
      : ratio >= 1.15 ? '🔥 Mạnh hơn bạn' : ratio >= 0.85 ? '⚖️ Ngang cơ bạn' : '🌱 Yếu hơn bạn';

    return {
      npc: npcObj, prof, power: rawPow, playerPower: pPow, ratio, compareLabel, tier,
      fishes, champion: fishes[0], caves, reefs,
    };
  }

  // Image cache for showcase canvas
  const imgCache = new Map();
  function getImg(src) {
    if (!src || typeof Image === 'undefined') return null;
    if (imgCache.has(src)) return imgCache.get(src);
    const im = new Image();
    im.src = src;
    imgCache.set(src, im);
    return im;
  }

  let view = null;
  let rafId = 0;
  let lastTs = 0;

  function visitKey(npcId) { return `visit:${curDay()}:${npcId}`; }
  function inviteKey(npcId) { return `invite:${curDay()}:${npcId}`; }
  function hasHelpedToday(npcId) {
    const s = window.Civilization?.state?.();
    return !!s?.claimed?.[visitKey(npcId)];
  }
  function inviteStatus(npcId) {
    const s = window.Civilization?.state?.();
    return s?.claimed?.[inviteKey(npcId)] || null; // 'accepted' | 'declined' | null
  }

  function feedNpcTank() {
    if (!view) return;
    const id = view.spec.npc.id;
    if (hasHelpedToday(id) || FishEconomy.isVisiting?.() || window.isRaidEvent?.()) return;
    const cost = 35;
    if (window.FishEconomy?.active?.() && !FishEconomy.spend(cost, `Mua cám tặng bể ${view.spec.npc.name}`)) {
      return;
    }
    const s = window.Civilization?.state?.();
    if (s) {
      s.claimed[visitKey(id)] = true;
      s.rep[id] = Math.min(100, (s.rep[id] || 0) + 4);
      window.NpcSociety?.feed(id);
    }
    // 35% chance NPC gifts a small treasure back in appreciation (instead of free cash printing!)
    let bonusTxt = '';
    if (window.FishEconomy?.active?.() && Math.random() < 0.35) {
      FishEconomy.addTreasure?.('shell', 1);
      bonusTxt = ' · 🐚 Tặng 1 Vỏ Ốc Ngọc!';
    }
    if (window.FishEconomy?.active?.()) FishEconomy.save?.();
    // Drop visual pellets into NPC tank so fish swim up playfully!
    for (let i = 0; i < 10; i++) {
      view.pellets.push({ x: 140 + Math.random() * (W - 280), y: 24 + Math.random() * 24, vy: 42 + Math.random() * 24 });
    }
    view.pops.push({ x: W * 0.5, y: 90, text: `🍽️ -${cost} xu · +4 Danh tiếng${bonusTxt}`, life: 1.9 });
    if (typeof soundEffect === 'function') soundEffect('coin');
    renderModalUI();
    window.Civilization?.render?.(true);
  }

  function challengeNpcChampion() {
    if (!view) return;
    const spec = view.spec;
    const id = spec.npc.id;
    const prof = spec.prof;
    if (inviteStatus(id) || FishEconomy.isVisiting?.() || window.isRaidEvent?.()) return;
    const s = window.Civilization?.state?.();
    const myRep = s?.rep?.[id] || 0;
    const repBlocked = prof.minRep && myRep < prof.minRep;
    const prob = repBlocked ? 0 : Math.min(0.98, (prof.duelChance ?? 0.5) + (myRep >= 6 ? 0.14 : 0));
    const accepted = !repBlocked && Math.random() < prob;
    if (s) s.claimed[inviteKey(id)] = accepted ? 'accepted' : 'declined';

    if (!accepted) {
      view.reply = `💬 ${spec.npc.name}: "${prof.decline}"`;
      view.pops.push({ x: W * 0.5, y: 88, text: `🙅 ${spec.npc.name} từ chối lời mời!`, life: 1.9 });
      if (typeof soundEffect === 'function') soundEffect('ui');
      renderModalUI();
      return;
    }

    // Accepted! Show NPC's reply in log & launch the 1v1 duel!
    addLog(`💌 <b>${spec.npc.name} chấp nhận lời mời thách đấu:</b> "${prof.accept}"`, 'birth');
    close();
    document.getElementById('civilizationPanel')?.close?.();
    if (typeof window.startNpcTankDuel === 'function') {
      window.startNpcTankDuel(spec.npc, spec.champion);
    }
  }

  function renderModalUI() {
    if (!view) return;
    const spec = view.spec;
    const titleEl = document.getElementById('npcTankTitle');
    const metaEl = document.getElementById('npcTankMeta');
    const feedBtn = document.getElementById('npcTankFeedBtn');
    const duelBtn = document.getElementById('npcTankDuelBtn');
    const helped = hasHelpedToday(spec.npc.id);
    const inv = inviteStatus(spec.npc.id);

    if (titleEl) titleEl.textContent = `${spec.npc.icon} Bể Cá Của ${spec.npc.name}`;
    if (metaEl) {
      metaEl.innerHTML = `
        <div style="display:flex;gap:12px;align-items:center">
          <img src="${portrait(spec.npc.id)}" alt="${spec.npc.name}" onerror="this.style.display='none'" style="width:62px;height:62px;border-radius:12px;object-fit:cover;object-position:top;border:2px solid #7dd3fc;flex-shrink:0">
          <div style="flex:1;min-width:0">
            <div class="civ-row" style="border:none;padding:0;gap:8px;flex-wrap:wrap">
              <span><b>${spec.prof.style}</b> · ${spec.fishes.length} cá · ${spec.caves.length} hang · ${spec.reefs.length} rạn</span>
              <span class="civ-pill ${spec.prof.isTitan || spec.ratio >= 1.15 ? 'civ-hot' : 'civ-positive'}">${spec.compareLabel} (⚡ ${spec.power.toLocaleString('vi-VN')} vs Bạn ${spec.playerPower.toLocaleString('vi-VN')})</span>
            </div>
            <small style="color:#475569;display:block;margin-top:3px">🏆 Võ sĩ mạnh nhất bể: <b>${spec.champion.speciesName}</b> (Lv.${spec.champion.lv} · F${spec.champion.gen}${spec.champion.tint ? ' · 🎨 ' + spec.champion.tint.label : ''} · HP ${spec.champion.hp} · ATK ${spec.champion.atk})</small>
            ${view.reply ? `<div style="margin-top:5px;padding:6px 10px;border-radius:8px;background:#fef3c7;color:#92400e;font-size:12px;font-weight:700">${view.reply}</div>` : ''}
          </div>
        </div>`;
    }
    const socialEl=document.getElementById("npcTankSocial");
    if(socialEl) socialEl.innerHTML=window.NpcSociety?.panel(spec.npc.id)||"";
    if (feedBtn) {
      const cash = window.FishEconomy?.active?.() ? (FishEconomy.account?.().cash || 0) : Infinity;
      feedBtn.disabled = helped || cash < 35 || FishEconomy.isVisiting?.() || !!window.isRaidEvent?.();
      feedBtn.textContent = helped ? '✅ Đã tặng cám hôm nay' : '🍽️ Tặng cám cho ăn · 35 xu (+4 Danh tiếng)';
    }
    if (duelBtn) {
      duelBtn.disabled = !!window.isRaidEvent?.() || !!inv;
      duelBtn.textContent = inv === 'declined'
        ? `🙅 ${spec.npc.name} đã từ chối hôm nay`
        : inv === 'accepted'
          ? '✅ Đã giao đấu hôm nay'
          : `💌 Gửi lời mời thách đấu (120 xu)`;
    }
  }

  function drawTank(dt) {
    if (!view) return;
    const cv = document.getElementById('npcTankCanvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    view.t += dt;
    const spec = view.spec;

    // 1. Water gradient
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, spec.prof.water[0]);
    bg.addColorStop(0.55, spec.prof.water[1]);
    bg.addColorStop(1, spec.prof.water[2]);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle sunlit shafts
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    for (let i = 0; i < 4; i++) {
      const rx = 110 + i * 175 + Math.sin(view.t * 0.4 + i) * 18;
      ctx.beginPath();
      ctx.moveTo(rx - 28, 0); ctx.lineTo(rx + 28, 0);
      ctx.lineTo(rx + 75, H); ctx.lineTo(rx - 15, H);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    // Sand floor
    const floorY = H - 36;
    const sg = ctx.createLinearGradient(0, floorY - 6, 0, H);
    sg.addColorStop(0, '#c7a46c');
    sg.addColorStop(1, '#8c693b');
    ctx.fillStyle = sg;
    ctx.fillRect(0, floorY, W, 40);

    // 2. NPC Reefs (using real game sprites!)
    for (const r of spec.reefs) {
      const im = getImg(`terrain/reef/${r.type}_adult.png`);
      if (im && im.complete && im.naturalWidth > 0) {
        const sway = Math.sin(view.t * 1.4 + r.phase) * 0.05;
        ctx.save();
        ctx.translate(r.x, floorY + 4);
        ctx.transform(1, 0, sway, 1, 0, 0);
        ctx.drawImage(im, -46, -86, 92, 86);
        ctx.restore();
      }
    }

    // 3. NPC Caves (using real game sprites!)
    for (const c of spec.caves) {
      const im = getImg(`terrain/living/${c.type}_mature.png`);
      if (im && im.complete && im.naturalWidth > 0) {
        const cw = c.type === 'abyss' ? 168 : (c.type === 'coral' ? 148 : 126);
        const ch = Math.round(cw * 0.62);
        ctx.drawImage(im, c.x - cw * 0.5, floorY - ch + 8, cw, ch);
      }
    }

    // 4. Decorative pellets
    for (let i = view.pellets.length - 1; i >= 0; i--) {
      const p = view.pellets[i];
      p.y += p.vy * dt;
      if (p.y > floorY) { view.pellets.splice(i, 1); continue; }
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2); ctx.fill();
    }

    // 5. Peaceful showcase fish swimming smoothly (no hunger/death!)
    for (const f of spec.fishes) {
      f.phase += dt * 2.2;
      if (view.pellets.length) {
        const p = view.pellets[0];
        const dx = p.x - f.x, dy = p.y - f.y, d = Math.hypot(dx, dy) || 1;
        f.vx += ((dx / d) * 95 - f.vx) * Math.min(1, 2.2 * dt);
        f.vy += ((dy / d) * 75 - f.vy) * Math.min(1, 2.2 * dt);
        if (d < 22) view.pellets.splice(0, 1);
      } else {
        f.vy += Math.sin(f.phase) * 14 * dt;
        f.vy *= 0.97;
      }
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.x < 44) { f.x = 44; f.vx = Math.abs(f.vx); }
      if (f.x > W - 44) { f.x = W - 44; f.vx = -Math.abs(f.vx); }
      if (f.y < 44) { f.y = 44; f.vy = Math.abs(f.vy); }
      if (f.y > floorY - 36) { f.y = floorY - 36; f.vy = -Math.abs(f.vy); }

      const url = SPECIES[f.speciesId]?.iconUrl;
      const im = getImg(url);
      ctx.save();
      ctx.translate(f.x, f.y);
      if (f.tint) {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.20)';
        ctx.beginPath(); ctx.arc(0, 0, f.size * 0.56, 0, Math.PI * 2); ctx.fill();
      }
      ctx.scale(f.vx >= 0 ? 1 : -1, 1);
      if (im && im.complete && im.naturalWidth > 0) {
        ctx.drawImage(im, -f.size * 0.5, -f.size * 0.42, f.size, f.size * 0.84);
      }
      ctx.restore();

      if (f.kingCrown) {
        ctx.font = '16px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('👑', f.x, f.y - f.size * 0.48);
      }
    }

    // Bubbles
    ctx.fillStyle = 'rgba(224,242,254,0.22)';
    for (let i = 0; i < 12; i++) {
      const bx = (i * 67 + view.t * 10) % W;
      const by = floorY - ((view.t * 28 + i * 31) % floorY);
      ctx.beginPath(); ctx.arc(bx, by, 2 + (i % 3), 0, Math.PI * 2); ctx.fill();
    }

    // Popups
    for (let i = view.pops.length - 1; i >= 0; i--) {
      const p = view.pops[i];
      p.life -= dt; p.y -= 24 * dt;
      if (p.life <= 0) { view.pops.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life);
      ctx.font = 'bold 14px system-ui,sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#0f172a'; ctx.fillText(p.text, p.x + 1, p.y + 1);
      ctx.fillStyle = '#fde047'; ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }
  }

  function loop(ts) {
    if (!view) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    drawTank(dt);
    rafId = requestAnimationFrame(loop);
  }

  function open(npcId) {
    const dlg = document.getElementById('npcTankModal');
    if (!dlg) return false;
    window.NpcSociety?.tick();
    socialReply('');
    view = { spec: buildTankSpec(npcId), t: 0, pellets: [], pops: [] };
    renderModalUI();
    if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
    lastTs = performance.now();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
    return true;
  }

  function close() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    view = null;
    const dlg = document.getElementById('npcTankModal');
    if (dlg && dlg.open) dlg.close();
  }

  function summary(npcId) {
    const s = buildTankSpec(npcId);
    return { power: s.power, compareLabel: s.compareLabel, style: s.prof.style, isTitan: !!s.prof.isTitan, helped: hasHelpedToday(npcId) };
  }

  function refreshSociety(){if(view){view.spec=buildTankSpec(view.spec.npc.id);renderModalUI();}}
  function socialReply(msg){const el=document.getElementById('npcSocialReply');if(el)el.textContent=msg;}
  window.NpcTanks = { open, close, feedNpcTank, challengeNpcChampion, summary, buildTankSpec, portrait, refreshSociety, socialReply };
})();
