'use strict';
// FishCast: Interactive 2-phase net-casting & tension-reeling minigame for Survival mode.
(() => {
  const CAST_COST = 45;
  const CAST_COOLDOWN = 90;
  const CAST_DAILY_MAX = 2;
  const W = 520, H = 246;
  const iconCache = new Map();

  let raf = 0, lastTs = 0, justFinishedAt = -1000;
  let state = null;
  let holding = false;

  const el = id => document.getElementById(id);
  const active = () => !!window.FishEconomy?.active();
  const isEmergencyFree = () => world.fishes.length === 0;

  function getIcon(url) {
    if (!url) return null;
    if (iconCache.has(url)) return iconCache.get(url);
    const img = new Image();
    img.src = url;
    iconCache.set(url, img);
    return img;
  }

  function pickPool() {
    const all = Object.keys(SPECIES).map(Number).filter(id => !SPECIES[id]?.profile?.traits?.includes('spawningFrenzy'));
    const byGroup = g => all.filter(id => SPECIES[id]?.profile?.group === g);
    const r = Math.random();
    let group = 'prey';
    if (r < 0.72) group = 'prey';
    else if (r < 0.90) group = 'support';
    else if (r < 0.97) group = 'bottom';
    else if (r < 0.997 || (world.dayCount || 1) < 2) group = 'fighter';
    else group = 'predator';
    const list = byGroup(group);
    const pool = list.length ? list : all;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function spawnPreviewFish(count = 9) {
    const out = [];
    for (let i = 0; i < count; i++) {
      const depthRatio = clamp(0.18 + (i / count) * 0.72 + (Math.random() - 0.5) * 0.14, 0.14, 0.92);
      const id = pickPool();
      const sp = SPECIES[id];
      const dir = Math.random() < 0.5 ? 1 : -1;
      const g = sp?.profile?.group || 'prey';
      const spd = (g === 'fighter' || g === 'predator' ? 78 : g === 'bottom' ? 42 : 58) * (0.85 + Math.random() * 0.35);
      out.push({
        id,
        group: g,
        x: 40 + Math.random() * (W - 80),
        y: 52 + depthRatio * (H - 76),
        vx: dir * spd,
        dir,
        bob: Math.random() * 6.28,
        size: g === 'predator' ? 38 : (g === 'fighter' || g === 'bottom' ? 32 : 26),
      });
    }
    return out;
  }

  function resetState(msg = '') {
    holding = false;
    justFinishedAt = -1000;
    state = {
      phase: 'idle',
      swimmers: spawnPreviewFish(9),
      aimX: W * 0.5,
      aimY: H * 0.54,
      aimT: 0,
      pointerAim: false,
      castStart: { x: W * 0.5, y: 24 },
      castTarget: { x: W * 0.5, y: H * 0.54 },
      castProg: 0,
      hookedId: null,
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
      status: msg || 'Ngắm vùng có nhiều cá bơi qua rồi quăng lưới!',
    };
  }

  function castsLeftToday() {
    if (isEmergencyFree()) return Infinity;
    const acc = window.FishEconomy?.account?.();
    const day = Math.max(1, world.dayCount || 1);
    const used = acc && acc.castDay === day ? (acc.castsToday || 0) : 0;
    return Math.max(0, CAST_DAILY_MAX - used);
  }

  function cooldownLeft() {
    if (isEmergencyFree()) return 0;
    const acc = window.FishEconomy?.account?.();
    const last = acc?.lastCast ?? -999;
    return Math.max(0, Math.ceil(CAST_COOLDOWN - (world.timeSec - last)));
  }

  function canAffordCast() {
    if (isEmergencyFree()) return true;
    const cash = window.FishEconomy?.account?.()?.cash ?? 0;
    return cash >= CAST_COST;
  }

  function updateUI() {
    const dlg = el('ecoCastModal');
    if (!dlg?.open || !state) return;
    const btn = el('castActionBtn');
    const st = el('castStatusText');
    const cd = cooldownLeft();
    const free = isEmergencyFree();
    const left = castsLeftToday();
    if (st) st.textContent = state.status;
    if (!btn) return;
    if (state.phase === 'idle' || state.phase === 'result') {
      btn.disabled = (!free && left <= 0) || cd > 0 || !canAffordCast() || world.speed === 0;
      btn.textContent = world.speed === 0
        ? 'Tiếp tục mô phỏng để quăng lưới'
        : free
          ? '🕸️ Vớt cá miễn phí (Bể = 0 · Spam thoải mái)'
          : left <= 0
            ? 'Hết lượt hôm nay (0/2 · Chờ mai hoặc bể = 0)'
            : cd > 0
              ? `Chờ gió biển · ${cd}s (${left}/${CAST_DAILY_MAX})`
              : `🕸️ Quăng lưới · ${CAST_COST} xu (${left}/${CAST_DAILY_MAX})`;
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
    if (performance.now() - justFinishedAt < 450) return;
    if (world.speed === 0) {
      FishEconomy.notice('Tiếp tục mô phỏng trước khi quăng lưới');
      return;
    }
    const free = isEmergencyFree();
    if (!free && castsLeftToday() <= 0) {
      FishEconomy.notice('Hôm nay đã hết lượt quăng lưới (bể 0 cá mới được vớt tự do)');
      return;
    }
    const cd = cooldownLeft();
    if (cd > 0) {
      FishEconomy.notice(`Chờ hồi chiêu quăng lưới (${cd}s)`);
      return;
    }
    if (!free && !FishEconomy.spend(CAST_COST, 'Quăng lưới ra khơi')) return;
    if (window.FishEconomy) {
      FishEconomy.markCast?.(!free);
    }
    state.phase = 'aim';
    state.result = null;
    state.pointerAim = false;
    state.status = 'Di chuột (hoặc chờ tâm ngắm) tới bóng cá rồi bấm Quăng lưới!';
    updateUI();
  }

  function throwNet(tx, ty) {
    if (!state || state.phase !== 'aim') return;
    state.castTarget = {
      x: clamp(tx ?? state.aimX, 42, W - 76),
      y: clamp(ty ?? state.aimY, 54, H - 24),
    };
    state.castProg = 0;
    state.phase = 'sink';
    state.status = 'Lưới đang bung xuống...';
    soundEffect('splash');
    updateUI();
  }

  function beginReel() {
    const tx = state.castTarget.x, ty = state.castTarget.y;
    let hitSwimmer = false;
    for (const s of state.swimmers) {
      if (Math.hypot(s.x - tx, s.y - ty) < 76) { hitSwimmer = true; break; }
    }
    const caughtId = pickPool();
    const sp = SPECIES[caughtId];
    const g = sp?.profile?.group || 'prey';
    state.hookedId = caughtId;
    state.phase = 'reel';
    state.fishPos = 0.52;
    state.fishTarget = 0.35 + Math.random() * 0.3;
    state.fishTimer = 0.45;
    state.barPos = 0.5;
    state.barVel = 0;
    state.barHalf = g === 'fighter' || g === 'predator' ? 0.145 : (g === 'bottom' ? 0.165 : 0.19);
    state.progress = hitSwimmer ? 0.40 : 0.28;
    state.perfectTime = 0;
    state.reelElapsed = 0;
    holding = false;
    state.status = 'Có cá mắc lưới! Giữ thanh xanh khớp với cá để kéo lên!';
    updateUI();
  }

  function finishCatch(success) {
    holding = false;
    justFinishedAt = performance.now();
    const id = state.hookedId;
    const sp = SPECIES[id];
    const vi = sp?.profile?.vi || 'Cá biển';

    if (!success && isEmergencyFree()) {
      // Never lock an empty tank: emergency rescue fry still lands safely!
      success = true;
    }

    if (!success) {
      state.phase = 'result';
      state.result = { ok: false, title: `💨 ${vi} đã vùng thoát khỏi lưới!` };
      state.status = state.result.title;
      addLog(`🕸️ Quăng lưới sổng mất <b>${vi}</b>.`, 'env');
      updateUI();
      return;
    }

    const wildGrowth = 0.78 + Math.random() * 0.14;
    const canFit = FishEconomy.canAdd(id, wildGrowth);
    if (canFit && typeof spawnFish === 'function') {
      const fish = spawnFish(id, undefined, undefined, wildGrowth, false, null, null, false, false);
      if (fish) {
        fish.hunger = 68;
        const cleanCatch = state.perfectTime >= 1.4;
        const bonusCoins = cleanCatch ? 15 + Math.floor(Math.random() * 16) : 0;
        if (bonusCoins > 0) FishEconomy.credit(bonusCoins, 'Ngọc trai vướng lưới');
        state.phase = 'result';
        state.result = {
          ok: true,
          id,
          title: `🎣 Bắt được ${vi}!` + (bonusCoins > 0 ? ` (+${bonusCoins} xu ngọc trai)` : ''),
          sub: `Đã thả vào bể (${sp.profile.role}).`,
        };
        state.status = state.result.title + ' ' + state.result.sub;
        addPopup(fish.x, fish.y - 28, `🕸️ +${vi}!`, '#6ee7b7');
        addLog(`🕸️ Quăng lưới bắt được <b>${vi}</b> đưa vào bể!`, 'birth');
        soundEffect('birth');
        FishEconomy.save();
        FishEconomy.refresh?.();
        updateUI();
        return;
      }
    }

    // Tank full -> sell fresh catch directly at the dock!
    const dockPay = Math.max(25, Math.round(FishEconomy.price(id) * 0.65));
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
    // Animate swimmers in preview & aim
    for (const s of state.swimmers) {
      s.bob += dt * 2.8;
      s.x += s.vx * dt;
      if (s.x < 28) { s.x = 28; s.vx = Math.abs(s.vx); s.dir = 1; }
      if (s.x > W - 82) { s.x = W - 82; s.vx = -Math.abs(s.vx); s.dir = -1; }
    }

    if (state.phase === 'aim') {
      state.aimT += dt;
      if (!state.pointerAim) {
        state.aimX = W * 0.45 + Math.sin(state.aimT * 1.6) * (W * 0.34);
        state.aimY = H * 0.55 + Math.cos(state.aimT * 2.1) * (H * 0.28);
      }
    } else if (state.phase === 'sink') {
      state.castProg = Math.min(1, state.castProg + dt * 2.2);
      if (state.castProg >= 1) beginReel();
    } else if (state.phase === 'reel') {
      state.reelElapsed += dt;
      const sp = SPECIES[state.hookedId];
      const g = sp?.profile?.group || 'prey';
      const aggr = g === 'fighter' || g === 'predator' ? 1.45 : (g === 'bottom' ? 1.1 : 0.8);
      state.fishTimer -= dt;
      if (state.fishTimer <= 0) {
        state.fishTimer = (0.35 + Math.random() * 0.55) / aggr;
        state.fishTarget = clamp(state.fishPos + (Math.random() - 0.5) * 0.52 * aggr, 0.08, 0.92);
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
    const ctx = cvs.getContext('2d');
    ctx.clearRect(0, 0, W, H);

    // Ocean backdrop gradient
    const skyG = ctx.createLinearGradient(0, 0, 0, H);
    skyG.addColorStop(0, '#0f3952');
    skyG.addColorStop(0.16, '#155574');
    skyG.addColorStop(0.55, '#0e364f');
    skyG.addColorStop(1, '#071c2b');
    ctx.fillStyle = skyG;
    ctx.fillRect(0, 0, W, H);

    // Surface ripple
    ctx.strokeStyle = 'rgba(147, 226, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 14) {
      const y = 34 + Math.sin(x * 0.04 + performance.now() * 0.003) * 3;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Sand floor
    ctx.fillStyle = '#253944';
    ctx.fillRect(0, H - 18, W, 18);

    // Swimming fish targets
    for (const s of state.swimmers) {
      const sp = SPECIES[s.id];
      const img = getIcon(sp?.iconUrl);
      const y = s.y + Math.sin(s.bob) * 3;
      ctx.save();
      ctx.translate(s.x, y);
      ctx.scale(s.dir, 1);
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.globalAlpha = state.phase === 'reel' ? 0.38 : 0.92;
        ctx.drawImage(img, -s.size * 0.65, -s.size * 0.45, s.size * 1.3, s.size * 0.9);
      } else {
        ctx.fillStyle = '#7dd3fc';
        ctx.beginPath();
        ctx.ellipse(0, 0, s.size * 0.5, s.size * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Aim reticle
    if (state.phase === 'aim') {
      ctx.save();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(state.aimX, state.aimY, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(253, 224, 71, 0.14)';
      ctx.fill();
      ctx.restore();
    }

    // Sinking net animation
    if (state.phase === 'sink') {
      const p = state.castProg;
      const nx = state.castStart.x + (state.castTarget.x - state.castStart.x) * p;
      const ny = state.castStart.y + (state.castTarget.y - state.castStart.y) * p;
      ctx.save();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(state.castStart.x, state.castStart.y);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(nx, ny, 14 + p * 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Reel tension gauge on right side
    if (state.phase === 'reel') {
      const gx = W - 56, gy = 22, gw = 22, gh = H - 44;
      // Hooked fish inside water net
      const sp = SPECIES[state.hookedId];
      const fImg = getIcon(sp?.iconUrl);
      const nx = state.castTarget.x + Math.sin(state.reelElapsed * 16) * 4;
      const ny = state.castTarget.y + Math.cos(state.reelElapsed * 12) * 3;
      ctx.save();
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(nx, ny, 32, 0, Math.PI * 2);
      ctx.stroke();
      if (fImg && fImg.complete && fImg.naturalWidth > 0) {
        ctx.drawImage(fImg, nx - 20, ny - 15, 40, 30);
      }

      // Column track
      ctx.fillStyle = 'rgba(8, 22, 34, 0.86)';
      ctx.strokeStyle = '#68b0c4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(gx, gy, gw, gh, 8);
      ctx.fill();
      ctx.stroke();

      // Player green catch zone
      const zoneTop = gy + (state.barPos - state.barHalf) * gh;
      const zoneH = state.barHalf * 2 * gh;
      const inZone = Math.abs(state.fishPos - state.barPos) <= state.barHalf + 0.035;
      ctx.fillStyle = inZone ? '#34d399' : '#10b981cc';
      ctx.beginPath();
      ctx.roundRect(gx + 2, zoneTop, gw - 4, zoneH, 6);
      ctx.fill();

      // Fish marker inside column
      const fy = gy + state.fishPos * gh;
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(gx + gw * 0.5, fy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Progress bar next to column
      const px = gx + gw + 8;
      ctx.fillStyle = '#0f2534';
      ctx.fillRect(px, gy, 10, gh);
      const fillH = state.progress * gh;
      ctx.fillStyle = state.progress > 0.7 ? '#fde047' : (state.progress < 0.25 ? '#f43f5e' : '#38bdf8');
      ctx.fillRect(px, gy + gh - fillH, 10, fillH);
      ctx.restore();
    }

    // Caught / escaped banner overlay
    if (state.phase === 'result' && state.result) {
      ctx.save();
      ctx.fillStyle = 'rgba(7, 22, 34, 0.72)';
      ctx.fillRect(0, 0, W, H);
      if (state.result.ok && state.result.id) {
        const img = getIcon(SPECIES[state.result.id]?.iconUrl);
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, W * 0.5 - 44, H * 0.5 - 56, 88, 66);
        }
      }
      ctx.fillStyle = state.result.ok ? '#86efac' : '#fda4af';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.result.title, W * 0.5, H * 0.5 + 34);
      if (state.result.sub) {
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '12px system-ui, sans-serif';
        ctx.fillText(state.result.sub, W * 0.5, H * 0.5 + 56);
      }
      ctx.restore();
    }
  }

  function loop(ts) {
    const dlg = el('ecoCastModal');
    if (!dlg?.open) { raf = 0; holding = false; return; }
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    step(dt);
    draw();
    if (state.phase === 'idle' || state.phase === 'result') updateUI();
    raf = requestAnimationFrame(loop);
  }

  function bindEvents() {
    const cvs = el('castCanvas');
    if (!cvs || cvs.dataset.bound) return;
    cvs.dataset.bound = '1';

    const toCanvasPt = e => {
      const r = cvs.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / Math.max(1, r.width)) * W,
        y: ((e.clientY - r.top) / Math.max(1, r.height)) * H,
      };
    };

    cvs.addEventListener('pointermove', e => {
      if (!state || state.phase !== 'aim') return;
      const p = toCanvasPt(e);
      state.pointerAim = true;
      state.aimX = clamp(p.x, 42, W - 76);
      state.aimY = clamp(p.y, 54, H - 24);
    });

    cvs.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (!state) return;
      if (state.phase === 'aim') {
        const p = toCanvasPt(e);
        throwNet(p.x, p.y);
      } else if (state.phase === 'reel') {
        holding = true;
      }
    });

    const release = () => { holding = false; };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);

    const btn = el('castActionBtn');
    if (btn && !btn.dataset.bound) {
      btn.dataset.bound = '1';
      btn.addEventListener('pointerdown', e => {
        if (!state) return;
        if (state.phase === 'reel') {
          e.preventDefault();
          holding = true;
        }
      });
      btn.addEventListener('click', () => {
        if (!state) return;
        if (state.phase === 'idle' || state.phase === 'result') startAim();
        else if (state.phase === 'aim') throwNet(state.aimX, state.aimY);
      });
    }

    document.addEventListener('keydown', e => {
      if (!el('ecoCastModal')?.open || !state) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (state.phase === 'idle' || state.phase === 'result') startAim();
        else if (state.phase === 'aim') throwNet(state.aimX, state.aimY);
        else if (state.phase === 'reel') holding = true;
      }
    });
    document.addEventListener('keyup', e => {
      if (e.code === 'Space') holding = false;
    });
  }

  function open() {
    if (!active() || !FishEconomy.ready()) return;
    const dlg = el('ecoCastModal');
    if (!dlg) return;
    resetState();
    bindEvents();
    if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
    updateUI();
    lastTs = performance.now();
    if (!raf) raf = requestAnimationFrame(loop);
  }

  window.FishCast = {
    open,
    startAim,
    throwNet,
    step,
    beginReel,
    finishCatch,
    cooldownLeft,
    castsLeftToday,
    pickPool,
    COST: CAST_COST,
    COOLDOWN: CAST_COOLDOWN,
    DAILY_MAX: CAST_DAILY_MAX,
    _state: () => state,
    _setHold: v => { holding = !!v; },
  };
})();
