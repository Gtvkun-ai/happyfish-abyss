'use strict';
// 5 Interactive & Leisure World Events using original Happy Fish assets:
// 1. diver_thief  — Hải Cẩu Thợ Lặn trộm ngọc & móc túi (chạm đập để rớt cả bao)
// 2. ink_octopus  — Bạch Tuộc phun mực đen lên kính (vuốt/quẹt lau sạch kính)
// 3. reef_crab    — Cua Vua bò âm thầm cắt rạn sống (chạm lật ngửa cứu rạn)
// 4. ocean_band   — Ban Nhạc Đại Dương 5 thành viên nhảy múa + nhạc game gốc
// 5. bottle_drift — 7 Chai Thủy Tinh trôi dạt (chạm mở quà & buff giải trí)
(() => {
  const FUN_DEFS = {
    diver_thief: {
      title: '🤿 HẢI CẨU THỢ LẶN TRỘM ĐỒ',
      short: 'Hải Cẩu Trộm Đồ',
      kind: 'disaster',
      dur: 26,
      accent: '#f59e0b',
      msg: 'Hải Cẩu Thợ Lặn lẻn vào chôm ngọc & xu! Chạm đập liên tục vào nó trước khi tẩu thoát để lấy lại cả bao kho báu!'
    },
    ink_octopus: {
      title: '🐙 BẠCH TUỘC PHUN MỰC ĐEN',
      short: 'Lau Kính Mực Đen',
      kind: 'disaster',
      dur: 28,
      accent: '#a855f7',
      msg: 'Bạch Tuộc phun mực đen bết lên kính bể! Hãy dùng chuột hoặc ngón tay vuốt qua lại để lau sạch toàn bộ vết mực!'
    },
    reef_crab: {
      title: '🦀 CUA VUA PHÁ SAN HÔ',
      short: 'Cua Phá San Hô',
      kind: 'disaster',
      dur: 28,
      accent: '#ef4444',
      msg: 'Một con Cua Vua đang bò âm thầm dưới đáy cắt rạn sống! Hãy tìm và chạm liên tục để lật ngửa nó bảo vệ san hô!'
    },
    ocean_band: {
      title: '🎵 ĐÊM NHẠC HỘI ĐẠI DƯƠNG',
      short: 'Ban Nhạc Đại Dương',
      kind: 'blessing',
      dur: 28,
      accent: '#f472b6',
      msg: 'Ban Nhạc Đại Dương 5 thành viên đang biểu diễn! Cả bể hòa bình, x2 tốc độ đẻ trứng & rơi ngọc và hồi thể lực!'
    },
    bottle_drift: {
      title: '🍾 CHAI THỦY TINH TRÔI DẠT',
      short: '7 Chai Thủy Tinh',
      kind: 'blessing',
      dur: 28,
      accent: '#38bdf8',
      msg: 'Những chiếc chai thủy tinh phép thuật đang trôi xuống bể! Chạm mở từng chai để nhận quà và bùa buff giải trí!'
    }
  };

  if (typeof WORLD_EVENT_DEFS === 'object' && WORLD_EVENT_DEFS) {
    Object.assign(WORLD_EVENT_DEFS, FUN_DEFS);
  }
  if (typeof BLESSING_EVENT_KEYS !== 'undefined' && Array.isArray(BLESSING_EVENT_KEYS)) {
    for (const k of ['ocean_band', 'bottle_drift']) {
      if (!BLESSING_EVENT_KEYS.includes(k)) BLESSING_EVENT_KEYS.push(k);
    }
  }

  const SPR = { loaded: false, diver: [], octo: [], crab: [], band: [[], [], [], [], []], bottles: [] };
  function ensureSprites() {
    if (SPR.loaded || typeof Image === 'undefined') return;
    SPR.loaded = true;
    const mk = (src) => { const im = new Image(); im.src = src; return im; };
    for (let i = 0; i < 4; i++) {
      SPR.diver.push(mk(`ui/events/diver_${i}.png`));
      SPR.octo.push(mk(`ui/events/octo_${i}.png`));
      SPR.crab.push(mk(`ui/events/crab_${i}.png`));
      for (let b = 0; b < 5; b++) SPR.band[b].push(mk(`ui/events/band${b + 1}_${i}.png`));
    }
    for (let i = 0; i < 7; i++) SPR.bottles.push(mk(`ui/events/bottle_${i}.png`));
  }

  // Original Happy Fish bandfish concert audio player
  let bandAudio = null;
  let bandTrackIdx = 0;
  function stopBandMusic() {
    if (!bandAudio) return;
    try { bandAudio.pause(); bandAudio.currentTime = 0; } catch {}
    bandAudio = null;
  }
  function startBandMusic() {
    stopBandMusic();
    if (typeof Audio === 'undefined') return;
    if (world.musicOn === false || world.soundOn === false) return;
    bandTrackIdx = (bandTrackIdx % 3) + 1;
    try {
      const a = new Audio(`audio/band${bandTrackIdx}.mp3`);
      a.loop = true;
      a.volume = 0.45;
      a.play?.().catch?.(() => {});
      bandAudio = a;
    } catch {}
  }

  const BOTTLE_THEMES = [
    { name: 'Chai Băng Giá', color: '#7dd3fc', icon: '❄️', apply(x, y) { world.nh3 = Math.max(0, world.nh3 - 10); if (window.FishEconomy?.active?.()) FishEconomy.credit(30, 'Chai Băng Giá'); addPopup(x, y - 24, '❄️ -10 NH₃ & +30 xu!', '#7dd3fc'); } },
    { name: 'Chai Ấm Áp', color: '#fda4af', icon: '❤️', apply(x, y) { for (const f of world.fishes) if (!f.isBoss) { f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.35); f.stamina = 100; } addPopup(x, y - 24, '❤️ Hồi máu & thể lực toàn bể!', '#fda4af'); } },
    { name: 'Chai Hoa Hồng', color: '#f472b6', icon: '🌹', apply(x, y) { for (const k of (world.kelps || [])) if ((k.hp ?? 0) > 0) k.hp = Math.min(k.maxHp || 100, k.hp + 25); addPopup(x, y - 24, '🌹 Hồi +25 HP toàn bộ Rạn sống!', '#f472b6'); } },
    { name: 'Chai Táo Đỏ', color: '#fb7185', icon: '🍎', apply(x, y) { for (let i = 0; i < 8; i++) window.spawnFoodPellet?.(clamp(x + (Math.random() - 0.5) * 260, 40, world.w - 40), clamp(y - 20 + Math.random() * 40, WATER_TOP + 20, world.h - SAND_H - 30), 'pellet', { vx: (Math.random() - 0.5) * 40, vy: 22 }); addPopup(x, y - 24, '🍎 Mưa thức ăn miễn phí!', '#fb7185'); } },
    { name: 'Chai Giày Thủy Tinh', color: '#fde047', icon: '💎', apply(x, y) { if (window.FishEconomy?.active?.()) FishEconomy.credit(65, 'Chai Giày Thủy Tinh'); const sf = world.fishes.find(f => !f.isBoss); window.spawnTreasureDrop?.(x, y, window.pickFishTreasure?.(sf) || 'pearl', 'Chai Phép'); addPopup(x, y - 24, '💎 +65 xu & Ngọc hiếm!', '#fde047'); } },
    { name: 'Chai Thỏ Trắng', color: '#c4b5fd', icon: '🐇', apply(x, y) { for (const f of world.fishes) if (!f.isBoss) window.grantFishExp?.(f, 28); addPopup(x, y - 24, '🐇 +28 EXP toàn đàn cá!', '#c4b5fd'); } },
    { name: 'Chai Tóc Vàng', color: '#fcd34d', icon: '✨', apply(x, y) { for (const e of (world.eggs || [])) e.progress = Math.min(e.duration, e.progress + e.duration * 0.35); if (window.FishEconomy?.active?.()) FishEconomy.credit(45, 'Chai Tóc Vàng'); addPopup(x, y - 24, '✨ Ấp nhanh trứng & +45 xu!', '#fcd34d'); } },
  ];

  const st = {
    diver: null,
    octo: null,
    crab: null,
    band: null,
    bottles: null,
  };

  function clearState() {
    st.diver = null;
    st.octo = null;
    st.crab = null;
    st.band = null;
    st.bottles = null;
    stopBandMusic();
  }

  function makeSplat(idx, total) {
    // Spread splats nicely across visible glass area, avoiding top/bottom HUD edges
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const nx = clamp(0.22 + col * 0.28 + (Math.random() - 0.5) * 0.14, 0.14, 0.86);
    const ny = clamp(0.32 + row * 0.30 + (Math.random() - 0.5) * 0.14, 0.22, 0.76);
    const blobs = [];
    for (let b = 0; b < 7; b++) {
      const ang = (b / 7) * Math.PI * 2 + Math.random() * 0.4;
      const dist = b === 0 ? 0 : (18 + Math.random() * 34);
      blobs.push({ ox: Math.cos(ang) * dist, oy: Math.sin(ang) * dist, r: b === 0 ? 44 : (16 + Math.random() * 22) });
    }
    return { nx, ny, r: 74, dirty: 1.0, blobs, seed: Math.random() * 6.28 };
  }

  function onTrigger(key, camX, floorY) {
    clearState();
    ensureSprites();
    if (key === 'diver_thief') {
      const dir = Math.random() < 0.5 ? 1 : -1;
      st.diver = {
        x: dir > 0 ? 110 : world.w - 110,
        y: clamp(WATER_TOP + 220 + Math.random() * 200, WATER_TOP + 120, floorY - 120),
        dir, speed: 128, hp: 6, maxHp: 6, hitFlash: 0, frameT: 0,
        stolen: [], stolenCash: 0, stealCd: 2.6, fishHitCd: 0, fleeing: false
      };
      soundEffect('splash');
      return true;
    }
    if (key === 'ink_octopus') {
      const count = 4 + (Math.random() < 0.5 ? 1 : 0);
      const splats = [];
      for (let i = 0; i < count; i++) splats.push(makeSplat(i, count));
      st.octo = {
        x: camX, y: clamp(WATER_TOP + 260, WATER_TOP + 140, floorY - 180),
        baseY: clamp(WATER_TOP + 260, WATER_TOP + 140, floorY - 180),
        frameT: 0, splats, soap: [], totalSplats: count
      };
      soundEffect('splash');
      return true;
    }
    if (key === 'reef_crab') {
      const dir = Math.random() < 0.5 ? 1 : -1;
      st.crab = {
        x: dir > 0 ? 120 : world.w - 120,
        y: floorY - 26,
        dir, speed: 74, hp: 4, maxHp: 4, hitFlash: 0, frameT: 0,
        snipCd: 1.1, fishHitCd: 0, snips: 0
      };
      // Quiet stealth entry — no loud boss shake!
      return true;
    }
    if (key === 'ocean_band') {
      const cx = clamp(camX, 460, world.w - 460);
      const by = clamp(floorY - 135, WATER_TOP + 220, floorY - 90);
      const members = [];
      for (let i = 0; i < 5; i++) {
        const off = (i - 2) * 145;
        members.push({ idx: i, x: cx + off, y: by - Math.abs(i - 2) * 18, phase: i * 0.9 });
      }
      st.band = { members, notes: [], noteCd: 0.25, frameT: 0 };
      startBandMusic();
      return true;
    }
    if (key === 'bottle_drift') {
      const items = [];
      const order = [0, 1, 2, 3, 4, 5, 6].sort(() => Math.random() - 0.5).slice(0, 6);
      order.forEach((themeIdx, i) => {
        const bx = clamp(camX + (i - 2.5) * 210 + (Math.random() - 0.5) * 90, 130, world.w - 130);
        items.push({
          themeIdx,
          x: bx,
          y: WATER_TOP + 24 + Math.random() * 90,
          vy: 24 + Math.random() * 14,
          phase: Math.random() * 6.28,
          opened: false,
        });
      });
      st.bottles = { items, openedCount: 0 };
      soundEffect('splash');
      return true;
    }
    return false;
  }

  function hitDiver(byFish = false) {
    const d = st.diver;
    if (!d || d.hp <= 0) return false;
    d.hp = Math.max(0, d.hp - 1);
    d.hitFlash = 0.25;
    d.dir = -d.dir;
    soundEffect('hit', d.x, d.y);
    if (typeof addShockwave === 'function') addShockwave(d.x, d.y, '#fbbf24', 76);
    if (d.hp > 0) {
      addPopup(d.x, d.y - 46, byFish ? `🐟 Cá húc trộm! (${d.hp}/${d.maxHp})` : `💥 Đập trộm! (${d.hp}/${d.maxHp})`, '#fde047');
      return true;
    }
    // Victory! Drop entire stolen bag + bonus!
    for (const tid of d.stolen) {
      window.spawnTreasureDrop?.(d.x + (Math.random() - 0.5) * 90, d.y + (Math.random() - 0.5) * 40, tid, 'Bao đồ Hải Cẩu');
    }
    const sampleFish = world.fishes.find(f => !f.isBoss);
    const bonusDrop = d.stolen.length > 0 ? 'chest' : (window.pickFishTreasure?.(sampleFish) || 'pearl');
    window.spawnTreasureDrop?.(d.x, d.y, bonusDrop, 'Thưởng bắt trộm');
    const refund = d.stolenCash + 65;
    if (window.FishEconomy?.active?.()) FishEconomy.credit(refund, 'Bắt gọn Hải Cẩu Trộm Đồ');
    addPopup(d.x, d.y - 54, `🎉 ĐÁNH RƠI BAO ĐỒ! +${refund} xu`, '#6ee7b7');
    addLog(`🤿 <b>Bắt gọn Hải Cẩu Thợ Lặn!</b> Thu hồi ${d.stolen.length} báu vật, nhận <b>+${refund} xu</b> & quà thưởng!`, 'birth');
    soundEffect('birth', d.x, d.y);
    stopActiveEvent(true);
    return true;
  }

  function hitCrab(byFish = false) {
    const c = st.crab;
    if (!c || c.hp <= 0) return false;
    c.hp = Math.max(0, c.hp - 1);
    c.hitFlash = 0.25;
    c.dir = -c.dir;
    soundEffect('hit', c.x, c.y);
    if (typeof addShockwave === 'function') addShockwave(c.x, c.y, '#fb7185', 70);
    if (c.hp > 0) {
      addPopup(c.x, c.y - 44, byFish ? `🐟 Húc Cua! (${c.hp}/${c.maxHp})` : `💥 Lật Cua! (${c.hp}/${c.maxHp})`, '#fca5a5');
      return true;
    }
    // Flipped crab! Reward meat + gem + reef heal
    if (window.FishEconomy?.active?.()) FishEconomy.credit(75, 'Lật ngửa Cua Vua Phá San Hô');
    for (let i = 0; i < 4; i++) {
      window.spawnFoodPellet?.(clamp(c.x + (Math.random() - 0.5) * 70, 40, world.w - 40), c.y - 12, 'meat', { vx: (Math.random() - 0.5) * 45, vy: -32 });
    }
    const sf = world.fishes.find(f => !f.isBoss);
    window.spawnTreasureDrop?.(c.x, c.y - 14, window.pickFishTreasure?.(sf) || 'shell', 'Cua Vua');
    for (const k of (world.kelps || [])) if ((k.hp ?? 0) > 0) k.hp = Math.min(k.maxHp || 100, k.hp + 12);
    addPopup(c.x, c.y - 52, '🦀 LẬT NGỬA CUA VUA! +75 xu & Thịt Cua', '#6ee7b7');
    addLog('🦀 <b>Đã lật ngửa Cua Vua Phá San Hô!</b> Rạn sống an toàn, nhận <b>+75 xu</b>, thịt cua & ngọc!', 'birth');
    soundEffect('birth', c.x, c.y);
    stopActiveEvent(true);
    return true;
  }

  function scrubInk(sx, sy, amount = 0.24) {
    if (eventState.active !== 'ink_octopus' || !st.octo) return false;
    const vw = Math.max(1, world.vw || 1100);
    const vh = Math.max(1, world.vh || 720);
    let touched = false;
    for (let i = st.octo.splats.length - 1; i >= 0; i--) {
      const sp = st.octo.splats[i];
      const cx = sp.nx * vw, cy = sp.ny * vh;
      if (Math.hypot(sx - cx, sy - cy) <= sp.r * 1.18) {
        touched = true;
        sp.dirty = Math.max(0, sp.dirty - amount);
        if (st.octo.soap.length < 70) {
          st.octo.soap.push({ x: sx + (Math.random() - 0.5) * 20, y: sy + (Math.random() - 0.5) * 20, r: 5 + Math.random() * 8, life: 0.55, max: 0.55 });
        }
        if (sp.dirty <= 0.08) {
          st.octo.splats.splice(i, 1);
          soundEffect('ui');
          const wp = typeof screenToWorld === 'function' ? screenToWorld(cx, cy) : { x: world.cam.x, y: world.cam.y };
          addPopup(wp.x, wp.y, '✨ Lau sạch vết mực!', '#67e8f9');
        }
      }
    }
    if (touched && st.octo.splats.length === 0) {
      world.nh3 = Math.max(0, world.nh3 - 8);
      if (window.FishEconomy?.active?.()) FishEconomy.credit(85, 'Lau sạch mực Bạch Tuộc');
      const sf = world.fishes.find(f => !f.isBoss);
      window.spawnTreasureDrop?.(st.octo.x, st.octo.y + 30, window.pickFishTreasure?.(sf) || 'pearl', 'Bạch Tuộc Mực');
      addPopup(st.octo.x, st.octo.y - 48, '✨ KÍNH SẠCH BÓNG! +85 xu & Ngọc!', '#6ee7b7');
      addLog('🐙 <b>Lau sạch toàn bộ mực đen!</b> Bạch Tuộc bỏ chạy, giảm -8 NH₃ và thưởng <b>+85 xu</b> + Ngọc!', 'birth');
      soundEffect('birth', st.octo.x, st.octo.y);
      stopActiveEvent(true);
    }
    return touched;
  }

  function handleClick(wx, wy, sx, sy) {
    const key = eventState.active;
    if (!key) return false;
    if (key === 'diver_thief' && st.diver) {
      if (Math.hypot(wx - st.diver.x, wy - st.diver.y) <= 78) return hitDiver(false);
    }
    if (key === 'reef_crab' && st.crab) {
      if (Math.hypot(wx - st.crab.x, wy - st.crab.y) <= 78) return hitCrab(false);
    }
    if (key === 'ink_octopus' && st.octo) {
      if (scrubInk(sx, sy, 0.34)) return true;
    }
    if (key === 'bottle_drift' && st.bottles) {
      for (const b of st.bottles.items) {
        if (!b.opened && Math.hypot(wx - b.x, wy - b.y) <= 68) {
          b.opened = true;
          st.bottles.openedCount++;
          const theme = BOTTLE_THEMES[b.themeIdx % BOTTLE_THEMES.length];
          theme.apply(b.x, b.y);
          soundEffect('ui');
          if (typeof addShockwave === 'function') addShockwave(b.x, b.y, theme.color, 72);
          if (st.bottles.openedCount >= st.bottles.items.length) {
            addLog(`🍾 <b>Đã mở trọn bộ ${st.bottles.openedCount} Chai Thủy Tinh trôi dạt!</b>`, 'birth');
            stopActiveEvent(true);
          }
          return true;
        }
      }
    }
    return false;
  }

  function handleScrub(sx, sy, dist) {
    if (eventState.active !== 'ink_octopus' || !st.octo) return false;
    return scrubInk(sx, sy, clamp(dist / 240, 0.04, 0.22));
  }

  function update(dt, floorY) {
    const key = eventState.active;
    if (!key || !FUN_DEFS[key]) return;
    ensureSprites();

    if (key === 'diver_thief') {
      if (!st.diver) onTrigger(key, world.cam.x || world.w * 0.5, floorY);
      const d = st.diver;
      d.frameT += dt * 7;
      if (d.hitFlash > 0) d.hitFlash = Math.max(0, d.hitFlash - dt);
      if (d.fishHitCd > 0) d.fishHitCd = Math.max(0, d.fishHitCd - dt);
      if (d.stolen.length >= 3 || eventState.timer <= 5.5) d.fleeing = true;

      let tx = d.fleeing ? (d.x < world.w * 0.5 ? 40 : world.w - 40) : null;
      let ty = d.y;
      if (!d.fleeing && Array.isArray(world.treasures) && world.treasures.length) {
        let best = null, bestDist = Infinity;
        for (const tr of world.treasures) {
          const dist = Math.hypot(tr.x - d.x, tr.y - d.y);
          if (dist < bestDist) { bestDist = dist; best = tr; }
        }
        if (best) {
          tx = best.x; ty = best.y;
          if (bestDist < 48) {
            const idx = world.treasures.indexOf(best);
            if (idx >= 0) {
              world.treasures.splice(idx, 1);
              d.stolen.push(best.id);
              const def = window.getTreasureDef?.(best.id);
              addPopup(d.x, d.y - 40, `🎒 Chôm ${def?.name || 'Ngọc'}!`, '#fb923c');
              soundEffect('ui');
            }
          }
        }
      }
      if (tx !== null) {
        const dx = tx - d.x, dy = ty - d.y, len = Math.max(1, Math.hypot(dx, dy));
        const spd = d.fleeing ? d.speed * 1.45 : d.speed;
        d.dir = dx >= 0 ? 1 : -1;
        d.x += (dx / len) * spd * dt;
        d.y = clamp(d.y + (dy / len) * spd * dt, WATER_TOP + 90, floorY - 40);
      } else {
        d.x += d.dir * d.speed * dt;
        if (d.x < 130) { d.x = 130; d.dir = 1; }
        else if (d.x > world.w - 130) { d.x = world.w - 130; d.dir = -1; }
        d.y = clamp(d.y + Math.sin(eventState.elapsed * 2.2) * 32 * dt, WATER_TOP + 110, floorY - 70);
      }
      // Pickpocket coins periodically if no treasure stolen recently
      d.stealCd -= dt;
      if (!d.fleeing && d.stealCd <= 0) {
        d.stealCd = 4.2;
        if (window.FishEconomy?.active?.() && FishEconomy.account().cash >= 18) {
          const amt = 16;
          if (FishEconomy.spend(amt, 'Bị Hải Cẩu móc túi')) {
            d.stolenCash += amt;
            addPopup(d.x, d.y - 36, `💰 Móc túi -${amt} xu!`, '#f87171');
          }
        }
      }
      // Fighter / predator fish help bump the thief
      if (d.fishHitCd <= 0) {
        const guard = world.fishes.find(f => !f.isBoss && (f.p.group === 'fighter' || f.p.group === 'predator') && Math.hypot(f.x - d.x, f.y - d.y) < 74);
        if (guard) { d.fishHitCd = 2.0; hitDiver(true); return; }
      }
      if (d.fleeing && (d.x <= 55 || d.x >= world.w - 55)) {
        addLog(`🤿 Hải Cẩu Thợ Lặn đã tẩu thoát cùng ${d.stolen.length} báu vật${d.stolenCash ? ` và ${d.stolenCash} xu` : ''}!`, 'env');
        stopActiveEvent(true);
      }
      return;
    }

    if (key === 'ink_octopus') {
      if (!st.octo) onTrigger(key, world.cam.x || world.w * 0.5, floorY);
      const o = st.octo;
      o.frameT += dt * 6;
      o.y = o.baseY + Math.sin(eventState.elapsed * 1.9) * 28;
      if (o.splats.length > 0) {
        world.nh3 = Math.min(100, world.nh3 + 0.18 * o.splats.length * dt);
      }
      for (let i = o.soap.length - 1; i >= 0; i--) {
        const sb = o.soap[i];
        sb.life -= dt;
        sb.y -= 28 * dt;
        if (sb.life <= 0) o.soap.splice(i, 1);
      }
      return;
    }

    if (key === 'reef_crab') {
      if (!st.crab) onTrigger(key, world.cam.x || world.w * 0.5, floorY);
      const c = st.crab;
      c.frameT += dt * 7;
      if (c.hitFlash > 0) c.hitFlash = Math.max(0, c.hitFlash - dt);
      if (c.fishHitCd > 0) c.fishHitCd = Math.max(0, c.fishHitCd - dt);
      c.y = floorY - 26;
      // Target nearest living reef (silently!)
      let target = null, bestD = Infinity;
      for (const k of (world.kelps || [])) {
        if ((k.hp ?? 0) > 6) {
          const dist = Math.abs(k.x - c.x);
          if (dist < bestD) { bestD = dist; target = k; }
        }
      }
      if (target) {
        if (bestD > 38) {
          c.dir = target.x >= c.x ? 1 : -1;
          c.x = clamp(c.x + c.dir * c.speed * dt, 70, world.w - 70);
        } else {
          c.snipCd -= dt;
          if (c.snipCd <= 0) {
            c.snipCd = 1.65;
            target.hp = Math.max(4, target.hp - 10);
            c.snips++;
            addPopup(c.x, c.y - 38, '✂️ Cua cắt rạn!', '#fca5a5');
          }
        }
      } else {
        c.x += c.dir * c.speed * dt;
        if (c.x < 90) { c.x = 90; c.dir = 1; }
        else if (c.x > world.w - 90) { c.x = world.w - 90; c.dir = -1; }
      }
      if (c.fishHitCd <= 0) {
        const guard = world.fishes.find(f => !f.isBoss && (f.p.group === 'bottom' || f.p.group === 'fighter') && Math.hypot(f.x - c.x, f.y - c.y) < 70);
        if (guard) { c.fishHitCd = 2.4; hitCrab(true); return; }
      }
      return;
    }

    if (key === 'ocean_band') {
      if (!st.band) onTrigger(key, world.cam.x || world.w * 0.5, floorY);
      const b = st.band;
      b.frameT += dt * 7.5;
      // Keep music synced with mute toggle
      if (bandAudio && (world.musicOn === false || world.soundOn === false)) stopBandMusic();
      b.noteCd -= dt;
      if (b.noteCd <= 0) {
        b.noteCd = 0.28;
        const m = b.members[Math.floor(Math.random() * b.members.length)];
        const syms = ['♪', '♫', '♬', '🎵'];
        const cols = ['#f472b6', '#fde047', '#38bdf8', '#a78bfa', '#6ee7b7'];
        b.notes.push({
          x: m.x + (Math.random() - 0.5) * 40,
          y: m.y - 42,
          vy: -42 - Math.random() * 24,
          vx: (Math.random() - 0.5) * 28,
          sym: syms[Math.floor(Math.random() * syms.length)],
          col: cols[Math.floor(Math.random() * cols.length)],
          life: 1.8, max: 1.8
        });
      }
      for (let i = b.notes.length - 1; i >= 0; i--) {
        const n = b.notes[i];
        n.life -= dt; n.x += n.vx * dt; n.y += n.vy * dt;
        if (n.life <= 0) b.notes.splice(i, 1);
      }
      // Concert buffs: calm tank, x2 egg & gem drop rate, restore stamina & gentle HP
      for (const f of world.fishes) {
        if (f.isBoss) continue;
        f.panicTimer = 0;
        f.stamina = Math.min(100, (f.stamina || 60) + 12 * dt);
        f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.012 * dt);
        if (typeof f.treasureCd === 'number' && f.hunger >= 60) f.treasureCd -= dt;
      }
      for (const e of (world.eggs || [])) e.progress = Math.min(e.duration, e.progress + dt);
      return;
    }

    if (key === 'bottle_drift') {
      if (!st.bottles) onTrigger(key, world.cam.x || world.w * 0.5, floorY);
      for (const b of st.bottles.items) {
        if (b.opened) continue;
        b.y = Math.min(floorY - 36, b.y + b.vy * dt);
        b.x = clamp(b.x + Math.sin(eventState.elapsed * 1.4 + b.phase) * 18 * dt, 90, world.w - 90);
      }
    }
  }

  function renderWorld(ctx) {
    const key = eventState.active;
    if (!key || !FUN_DEFS[key]) return;
    ensureSprites();

    if (key === 'diver_thief' && st.diver) {
      const d = st.diver;
      const im = SPR.diver[Math.floor(d.frameT) % 4];
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.scale(d.dir > 0 ? -1 : 1, 1); // original sprite faces left
      if (d.hitFlash > 0) ctx.globalAlpha = 0.65;
      if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, -58, -52, 116, 104);
      else { ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      // Target ring & HP pill
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.arc(d.x, d.y, 52, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = 'bold 12px system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fef08a';
      ctx.fillText(`🤿 Chạm đập trộm! (${d.hp}/${d.maxHp})${d.stolen.length ? ` · 🎒${d.stolen.length}` : ''}`, d.x, d.y - 58);
      ctx.restore();
      return;
    }

    if (key === 'ink_octopus' && st.octo) {
      const o = st.octo;
      const im = SPR.octo[Math.floor(o.frameT) % 4];
      ctx.save();
      ctx.translate(o.x, o.y);
      if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, -74, -78, 148, 156);
      else { ctx.fillStyle = '#a855f7'; ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      return;
    }

    if (key === 'reef_crab' && st.crab) {
      const c = st.crab;
      const im = SPR.crab[Math.floor(c.frameT) % 4];
      ctx.save();
      ctx.translate(c.x, c.y);
      if (c.hitFlash > 0) ctx.globalAlpha = 0.65;
      if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, -56, -52, 112, 104);
      else { ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      ctx.save();
      ctx.font = 'bold 11px system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fecaca';
      ctx.fillText(`🦀 Chạm lật cua (${c.hp}/${c.maxHp})`, c.x, c.y - 54);
      ctx.restore();
      return;
    }

    if (key === 'ocean_band' && st.band) {
      const b = st.band;
      const beat = Math.abs(Math.sin(eventState.elapsed * 6.4));
      for (const m of b.members) {
        const frames = SPR.band[m.idx];
        const im = frames[Math.floor(b.frameT + m.phase) % 4];
        const bounce = -beat * 14;
        const tilt = Math.sin(eventState.elapsed * 6.4 + m.phase) * 0.08;
        ctx.save();
        ctx.translate(m.x, m.y + bounce);
        ctx.rotate(tilt);
        // Spotlight halo behind each musician
        ctx.fillStyle = 'rgba(244, 114, 182, 0.16)';
        ctx.beginPath(); ctx.arc(0, 0, 58 + beat * 8, 0, Math.PI * 2); ctx.fill();
        if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, -56, -50, 112, 100);
        ctx.restore();
      }
      ctx.save();
      ctx.font = 'bold 20px system-ui,sans-serif';
      ctx.textAlign = 'center';
      for (const n of b.notes) {
        ctx.globalAlpha = clamp(n.life / n.max, 0, 1);
        ctx.fillStyle = n.col;
        ctx.fillText(n.sym, n.x, n.y);
      }
      ctx.restore();
      return;
    }

    if (key === 'bottle_drift' && st.bottles) {
      for (const b of st.bottles.items) {
        if (b.opened) continue;
        const im = SPR.bottles[b.themeIdx % 7];
        const theme = BOTTLE_THEMES[b.themeIdx % BOTTLE_THEMES.length];
        const bob = Math.sin(eventState.elapsed * 2.8 + b.phase) * 7;
        ctx.save();
        ctx.translate(b.x, b.y + bob);
        ctx.rotate(Math.sin(eventState.elapsed * 1.9 + b.phase) * 0.14);
        ctx.fillStyle = theme.color + '33';
        ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill();
        if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, -48, -32, 96, 64);
        ctx.restore();
        ctx.save();
        ctx.font = 'bold 11px system-ui,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = theme.color;
        ctx.fillText(`${theme.icon} Chạm mở`, b.x, b.y + bob - 38);
        ctx.restore();
      }
    }
  }

  function renderScreen(ctx) {
    if (eventState.active !== 'ink_octopus' || !st.octo) return;
    const vw = Math.max(1, world.vw || 1100);
    const vh = Math.max(1, world.vh || 720);
    ctx.save();
    for (const sp of st.octo.splats) {
      const cx = sp.nx * vw, cy = sp.ny * vh;
      ctx.globalAlpha = clamp(0.18 + sp.dirty * 0.78, 0.15, 0.94);
      ctx.fillStyle = '#090414';
      for (const bl of sp.blobs) {
        ctx.beginPath();
        ctx.arc(cx + bl.ox, cy + bl.oy, bl.r * (0.65 + sp.dirty * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle glossy highlight + scrub hint
      ctx.globalAlpha = clamp(sp.dirty * 0.85, 0.2, 0.9);
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.arc(cx, cy, sp.r * 0.82, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#e9d5ff';
      ctx.font = 'bold 12px system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`🧽 Vuốt lau (${Math.round((1 - sp.dirty) * 100)}%)`, cx, cy + 4);
    }
    // Soap bubbles from scrubbing
    for (const sb of st.octo.soap) {
      ctx.globalAlpha = clamp(sb.life / sb.max, 0, 1) * 0.85;
      ctx.fillStyle = 'rgba(224, 242, 254, 0.75)';
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(sb.x, sb.y, sb.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  window.FunEvents = {
    KEYS: Object.keys(FUN_DEFS),
    isPeaceActive: () => eventState.active === 'ocean_band',
    onTrigger,
    onStop: clearState,
    update,
    renderWorld,
    renderScreen,
    handleClick,
    handleScrub,
    _state: () => st,
  };
  window.handleEventClick = handleClick;
  window.handleEventScrub = handleScrub;
  window.renderEventsScreen = renderScreen;
})();
