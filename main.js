'use strict';

  const bgCanvas = document.getElementById('bgCanvas');
  const glCanvas = document.getElementById('glCanvas');
  const fxCanvas = document.getElementById('fxCanvas');
  const stageWrap = document.getElementById('stageWrap');
  const bg = bgCanvas.getContext('2d');
  const fx = fxCanvas.getContext('2d');

  // Initialize Spine WebGL SceneRenderer
  const glCtx = new spine.webgl.ManagedWebGLRenderingContext(glCanvas, {
    alpha: true,
    premultipliedAlpha: false,
    antialias: true
  });
  const gl = glCtx.gl;
  const renderer = new spine.webgl.SceneRenderer(glCanvas, glCtx, false);

  const SPECIES = {}; // id -> compiled spine & metadata
  const WATER_TOP = 92;
  const SAND_H = 22;

  // World State (wide & deep 16:9 2600x1460 ecosystem with synchronized 2D + WebGL camera)
  const world = {
    w: 2600,
    h: 1460,
    vw: 1000,
    vh: 600,
    cam: { x: 1300, y: 800, zoom: 0.72, followUid: null },
    timeSec: 0,
    dayFloat: 8 / 24, // starts at 08:00 morning
    dayCount: 1,
    speed: 1,
    tool: 'inspect',
    o2: 86,
    nh3: 8,
    biofilter: 78,
    temp: 23,
    userTemp: 23,
    bubbler: true,
    rainTimer: 0,
    nextFishUid: 1,
    selectedUid: null,
    showIntent: true,
    showAtmosphere: true, zenMode: false, eggs: [], plankton: [], hatchRipples: [],
    lineages: new Map(),
    totalDeaths: 0,
    fishes: [],
    pellets: [],
    corpses: [],
    treasures: [],
    bubbles: [],
    popups: [],
    biteEffects: [],
    particles: [],
    shockwaves: [],
    shake: 0,
    kelps: [],
    caves: [],
    dryRocks: [],
    terrain: [], colliders: [], zones: [], terrainMap: null, terrainDebug: false,
    bgId: '201014',
    bgImages: {},
    disaster: {
      active: null,   // 'heatwave' | 'algalBloom' | 'ichOutbreak' | 'bubblerJam'
      timer: 0,
      cooldown: 105,
      nextType: 'heatwave',
    },
  };

  const ROLE_LABELS = {
    predator: ['Săn mồi', 'b-predator'],
    fighter: ['Chiến binh', 'b-fighter'],
    prey: ['Cá đàn', 'b-prey'],
    bottom: ['Tầng đáy', 'b-bottom'],
    support: ['Dọn bể', 'b-support'],
  };

  function minCamZoom() {
    return Math.max(0.25, Math.min(world.vw / world.w, world.vh / world.h));
  }
  function coverCamZoom() {
    return Math.max(0.25, Math.max(world.vw / world.w, world.vh / world.h));
  }
  function maxCamZoom() {
    return Math.max(2.1, coverCamZoom() * 1.9);
  }
  function clampCamera() {
    const cam = world.cam;
    const minZ = world.live?.active ? coverCamZoom() : minCamZoom();
    cam.zoom = clamp(cam.zoom, minZ, maxCamZoom());
    const halfW = (world.vw * 0.5) / cam.zoom;
    const halfH = (world.vh * 0.5) / cam.zoom;
    cam.x = halfW * 2 >= world.w ? world.w * 0.5 : clamp(cam.x, halfW, world.w - halfW);
    cam.y = halfH * 2 >= world.h ? world.h * 0.5 : clamp(cam.y, halfH, world.h - halfH);
  }
  function screenToWorld(sx, sy) {
    const cam = world.cam;
    return {
      x: cam.x + (sx - world.vw * 0.5) / cam.zoom,
      y: cam.y + (sy - world.vh * 0.5) / cam.zoom,
    };
  }
  function resetCameraView() {
    world.cam.followUid = null;
    const isPortrait = world.vw < world.vh;
    const baseZoom = isPortrait ? coverCamZoom() : Math.max(coverCamZoom() * 1.03, 0.70);
    world.cam.zoom = clamp(baseZoom, minCamZoom(), maxCamZoom());
    world.cam.x = world.w * 0.5;
    world.cam.y = isPortrait ? world.h * 0.5 : world.h * 0.54;
    clampCamera();
  }
  window.viewSurface = () => {
    world.cam.followUid=null;
    world.cam.zoom=clamp(Math.max(coverCamZoom(),.9),world.live?.active?coverCamZoom():minCamZoom(),maxCamZoom());
    world.cam.y=world.vh/(2*world.cam.zoom);clampCamera();
  };
  window.zoomCamera = (factor, sx = world.vw * 0.5, sy = world.vh * 0.5) => {
    const before = screenToWorld(sx, sy);
    const minZ = world.live?.active ? coverCamZoom() : minCamZoom();
    world.cam.zoom = clamp(world.cam.zoom * factor, minZ, maxCamZoom());
    const after = screenToWorld(sx, sy);
    world.cam.x += before.x - after.x;
    world.cam.y += before.y - after.y;
    clampCamera();
  };
  window.fitWholeMap = () => {
    world.cam.followUid = null;
    world.cam.zoom = minCamZoom();
    world.cam.x = world.w * 0.5;
    world.cam.y = world.h * 0.5;
    clampCamera();
  };
  window.toggleFollowFish = (uid = world.selectedUid) => {
    if (!uid) return;
    world.cam.followUid = world.cam.followUid === uid ? null : uid;
    if (world.cam.followUid) {
      const f = world.fishes.find(x => x.uid === uid);
      if (f) {
        world.selectedUid = uid;
        world.cam.zoom = Math.max(world.cam.zoom, 0.95);
        world.cam.x = f.x;
        world.cam.y = f.y;
        clampCamera();
      }
    }
    updateSidebarUI();
  };

  const keysHeld = new Set();
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      keysHeld.add(k);
      world.cam.followUid = null;
    } else if (k === '=' || k === '+') {
      window.zoomCamera(1.15);
    } else if (k === '-') {
      window.zoomCamera(0.87);
    } else if (k === '0') {
      window.fitWholeMap();
    }
  });
  window.addEventListener('keyup', (e) => { keysHeld.delete(e.key.toLowerCase()); });
  window.addEventListener('blur', () => keysHeld.clear());

  function updateCamera(rawDt) {
    const panSpd = (620 / Math.max(0.35, world.cam.zoom)) * rawDt;
    let dx = 0, dy = 0;
    if (keysHeld.has('a') || keysHeld.has('arrowleft')) dx -= 1;
    if (keysHeld.has('d') || keysHeld.has('arrowright')) dx += 1;
    if (keysHeld.has('w') || keysHeld.has('arrowup')) dy -= 1;
    if (keysHeld.has('s') || keysHeld.has('arrowdown')) dy += 1;
    if (dx || dy) {
      world.cam.x += dx * panSpd;
      world.cam.y += dy * panSpd;
      clampCamera();
      return;
    }
    if (world.cam.followUid != null) {
      const f = world.fishes.find(x => x.uid === world.cam.followUid);
      if (!f) {
        world.cam.followUid = null;
      } else {
        const t = 1 - Math.exp(-rawDt * 6.5);
        world.cam.x += (f.x - world.cam.x) * t;
        world.cam.y += (f.y - world.cam.y) * t;
        clampCamera();
      }
    }
  }

  function setLoadingProgress(pct, text) {
    const fill = document.getElementById('loadBarFill');
    const st = document.getElementById('loadStatus');
    if (fill) fill.style.width = clamp(pct, 5, 100) + '%';
    if (st && text) st.textContent = text;
  }
  function hideLoadingOverlay() {
    const ov = document.getElementById('loadingOverlay');
    if (!ov || ov.dataset?.hidden) return;
    if (ov.dataset) ov.dataset.hidden = '1';
    ov.classList?.add('done');
    setTimeout(() => { if (ov.style) ov.style.display = 'none'; }, 380);
  }
  setLoadingProgress(38, 'Đang khởi tạo đồ họa WebGL...');

  // Optional Eco graphics: cap backing pixels, not CSS dimensions,
  // camera bounds, simulation speed or input coordinates.
  const ecoGraphics = /(?:^|[?&])gfx=eco(?:&|$)/.test(window.location?.search || '');
  let lastPortrait = null;
  function resizeCanvases() {
    const rect = stageWrap.getBoundingClientRect();
    const vw = Math.max(240, Math.floor(rect.width));
    const vh = Math.max(200, Math.floor(rect.height));
    const isCoarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    const rawDpr = Math.max(1, window.devicePixelRatio || 1);
    const dpr = ecoGraphics ? (isCoarse ? 0.85 : 1) : Math.min(isCoarse ? 1.35 : 1.5, rawDpr);
    const dpr2d = ecoGraphics ? 0.85 : Math.min(isCoarse ? 1.0 : 1.25, rawDpr);
    world.vw = vw; world.vh = vh; world.dpr = dpr; world.dpr2d = dpr2d;
    const nowPortrait = vw < vh;
    const orientedChanged = lastPortrait !== null && lastPortrait !== nowPortrait;
    lastPortrait = nowPortrait;
    stageWrap.style.setProperty('--stage-height', rect.height+'px');
    const pw = Math.round(vw * dpr), ph = Math.round(vh * dpr);
    const pw2 = Math.round(vw * dpr2d), ph2 = Math.round(vh * dpr2d);
    if (glCanvas.width !== pw || glCanvas.height !== ph) { glCanvas.width = pw; glCanvas.height = ph; }
    for (const c of [bgCanvas, fxCanvas]) {
      if (c.width !== pw2 || c.height !== ph2) { c.width = pw2; c.height = ph2; }
    }
    // Keep glCanvas at full HiDPI backing size (Spine SceneRenderer.resize resets it to clientWidth)
    gl.viewport(0, 0, pw, ph);
    renderer.camera.setViewport(pw, ph);
    renderer.camera.update();
    if (!world.terrainMap) {
      buildEnvironmentGeometry();
      resetCameraView();
    } else if (orientedChanged) {
      resetCameraView();
    } else {
      clampCamera();
    }
  }
  window.addEventListener('resize', resizeCanvases);
  window.addEventListener('orientationchange', () => { setTimeout(resizeCanvases, 140); });
  window.visualViewport?.addEventListener('resize', resizeCanvases);

  // Load bundled 20 fishes & 4 HD backgrounds (100% offline safe)
  function initBundle(onReady) {
    const bgs = window.BG_BUNDLE || [];
    const bgSel = document.getElementById('bgSelect');
    if (bgSel && bgs.length) {
      bgSel.innerHTML = bgs.map(b => `<option value="${b.id}">🖼️ ${MAPS[b.id]?.name||b.name}</option>`).join('');
      bgSel.value = bgs.some(b => b.id === world.bgId) ? world.bgId : bgs[0].id;
      bgSel.style.display = bgs.length <= 1 ? 'none' : '';
    }
    for (const b of bgs) {
      const bi = new Image();
      bi.src = b.url;
      world.bgImages[b.id] = bi;
    }

    const items = window.FISH_BUNDLE || [];
    const total = items.length;
    let remaining = total;
    if (!remaining) {
      setLoadingProgress(100, 'Không tìm thấy dữ liệu cá!');
      hideLoadingOverlay();
      return;
    }
    setLoadingProgress(44, `Đang giải mã 0/${total} loài cá Spine HD...`);

    const finishOne = () => {
      const done = total - remaining + 1;
      setLoadingProgress(44 + Math.round((done / total) * 54), `Đang nạp sinh vật (${done}/${total})...`);
      if (--remaining === 0) {
        setLoadingProgress(100, 'Đại dương đã sẵn sàng!');
        onReady();
        hideLoadingOverlay();
      }
    };

    for (const entry of items) {
      const img = new Image();
      img.onload = () => {
        try {
        const glTex = new spine.webgl.GLTexture(glCtx, img, false);
        const atlas = new spine.TextureAtlas(entry.atlasText, () => glTex);
        const loader = new spine.AtlasAttachmentLoader(atlas);
        const jsonParser = new spine.SkeletonJson(loader);
        const skelData = jsonParser.readSkeletonData(entry.spineJson);
        const animData = new spine.AnimationStateData(skelData);
        animData.defaultMix = 0.14;

        // Find default crown attachment name so we can toggle it dynamically
        let crownAtt = null;
        for (const sl of skelData.slots) {
          if (sl.name === 'a_crown') crownAtt = sl.attachmentName;
        }

        SPECIES[entry.id] = {
          ...entry,
          // Normalize visible body length for spacious wide-map proportions.
          profile: { ...entry.profile, bodyLength: ({prey: 52, fighter: 84, bottom: 76, predator: 132, support: 56})[entry.profile.group] * (entry.profile.scale / ({prey:.36,fighter:.44,bottom:.39,predator:.48,support:.34})[entry.profile.group]),
            scale: ({prey:52,fighter:84,bottom:76,predator:132,support:56})[entry.profile.group] * (entry.profile.scale / ({prey:.36,fighter:.44,bottom:.39,predator:.48,support:.34})[entry.profile.group]) / Math.max(1, entry.spineJson.skeleton.width) },
          skelData,
          animData,
          crownAtt,
        };
        } catch (e) { console.warn("Fish asset failed", entry.id, e); } finally { finishOne(); }
      };
      img.onerror = finishOne;
      img.src = entry.sheetUrl;
    }
  }

  let dockGroup = 'all';
  let spawnCount = 1;
  const GROUP_ORDER = { predator: 1, fighter: 2, prey: 3, bottom: 4, support: 5 };

  window.setDockGroup = (g) => {
    dockGroup = g;
    document.querySelectorAll('#dockTabs .tab-btn').forEach(b => b.classList.toggle('active', b.dataset.g === g));
    buildDock();
  };
  window.setSpawnCount = (n) => {
    spawnCount = n;
    for (const v of [1, 3, 5]) document.getElementById('cnt' + v).classList.toggle('active', v === n);
  };
  window.spawnWholeGroup = () => {
    if (window.FishEconomy?.active()) return;
    const list = (window.FISH_BUNDLE || []).filter(e => dockGroup === 'all' || e.profile.group === dockGroup);
    const picks = dockGroup === 'all' ? list.sort(() => Math.random() - 0.5).slice(0, 6) : list;
    let spawned = 0;
    for (const e of picks) {
      for (let k = 0; k < spawnCount; k++) {
        const x = 100 + Math.random() * (world.w - 200);
        const y = WATER_TOP + 50 + Math.random() * (world.h - WATER_TOP - SAND_H - 90);
        if ((window.FishEconomy?.active() ? FishEconomy.buy(e.id, x, y, 0.92 + Math.random() * 0.16, false) : spawnFish(e.id, x, y, 0.92 + Math.random() * 0.16, false))) spawned++;
      }
    }
    if (spawned > 0) addLog(`Thả nhóm <b>${dockGroup === 'all' ? 'Ngẫu nhiên' : 'Nhóm ' + GROUP_ORDER[dockGroup]}</b> (+${spawned} con).`);
  };

  function buildDock() {
    const dock = document.getElementById('fishDock');
    const tip = document.getElementById('tooltip');
    const allItems = window.FISH_BUNDLE || [];
    const tabNames = { all: 'Tất cả', predator: 'Săn mồi', fighter: 'Chiến binh', prey: 'Cá đàn', bottom: 'Tầng đáy', support: 'Cộng sinh' };
    document.querySelectorAll('#dockTabs .tab-btn[data-g]').forEach((b) => {
      const g = b.dataset.g;
      const count = g === 'all' ? allItems.length : allItems.filter(e => e.profile.group === g).length;
      if (tabNames[g]) b.textContent = `${tabNames[g]} (${count})`;
    });
    dock.innerHTML = '';
    tip.style.display='none';
    const items = [...allItems]
      .filter(e => dockGroup === 'all' || e.profile.group === dockGroup)
      .sort((a, b) => (GROUP_ORDER[a.profile.group] - GROUP_ORDER[b.profile.group]) || (b.version - a.version));
    for (const entry of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fish-btn';
      const ecoOn = !!window.FishEconomy?.active();
      const cost = ecoOn ? FishEconomy.market(entry.id) : 0;
      const mult = (ecoOn && window.FishMarket) ? FishMarket.multiplier(FishEconomy.account(), entry.id) : 1;
      const cash = ecoOn ? (FishEconomy.account?.()?.cash ?? Infinity) : Infinity;
      const canAdd = !ecoOn || FishEconomy.canAdd(entry.id);
      if (ecoOn && (!canAdd || cash < cost)) btn.classList.add(!canAdd ? 'is-full' : 'is-poor');
      btn.innerHTML = `
        <span class="role-dot d-${entry.profile.group}"></span>
        ${ecoOn && mult <= 0.92 ? `<span class="hf-sale-tag">-${Math.round((1 - mult) * 100)}%</span>` : ''}
        <img src="${entry.iconUrl}" alt="${entry.profile.vi}">
        <div class="fname">${entry.profile.vi}</div>
        <div class="frole">N${GROUP_ORDER[entry.profile.group]} · ${entry.profile.role}</div>
        ${ecoOn ? `<div class="eco-price"><img src="ui/hf/coin.png" alt="">${FishEconomy.fmt(cost)}</div>` : ''}
      `;
      btn.addEventListener('click', () => {
        const spanX = Math.min(480, (world.vw / Math.max(0.35, world.cam.zoom)) * 0.65);
        const spanY = Math.min(280, (world.vh / Math.max(0.35, world.cam.zoom)) * 0.55);
        for (let k = 0; k < spawnCount; k++) {
          const x = clamp(world.cam.x + (Math.random() - 0.5) * spanX, 110, world.w - 110);
          const y = clamp(world.cam.y + (Math.random() - 0.5) * spanY, WATER_TOP + 55, world.h - SAND_H - 45);
          const buy = window.FishEconomy?.active() ? FishEconomy.buy : spawnFish;
          if (!buy(entry.id, x, y, 0.92 + Math.random() * 0.18, k === 0)) break;
        }
      });
      btn.addEventListener('mousemove', (e) => {
        if (window.matchMedia?.('(pointer: coarse)').matches) return;
        tip.style.display = 'block';
        tip.style.left = Math.min(window.innerWidth - 275, e.clientX + 12) + 'px';
        tip.style.top = Math.max(10, e.clientY - 125) + 'px';
        tip.innerHTML = `
          <b style="color:#7dd3fc">${entry.profile.vi}</b> <span style="color:#94a3b8">(Nhóm ${GROUP_ORDER[entry.profile.group]})</span><br>
          <span>Vai trò: <b>${entry.profile.role}</b> · HP ${entry.profile.hp} · ATK ${entry.profile.atk}</span><br>
          <span style="color:#cbd5e1">${entry.profile.summary}</span><br>
          <em style="color:#38bdf8">${window.FishEconomy?.active()?`Mua ×${spawnCount} · khoảng ${FishEconomy.fmt(FishEconomy.market(entry.id)*spawnCount)}`:`Click để thả ×${spawnCount} con vào bể`}</em>
        `;
      });
      btn.addEventListener('mouseleave', () => { tip.style.display = 'none'; });
      dock.appendChild(btn);
    }
  }

  function safeLogMarkup(text) {
    return String(text ?? '').replace(/<[^>]*>|[<>]/g, tag => /^(?:<\/?(?:b|strong|i|em|small|span)>|<br\s*\/?>|<span style="color:#[0-9a-fA-F]{3,8}">)$/.test(tag) ? tag : tag.replace(/</g,'&lt;').replace(/>/g,'&gt;'));
  }
  function addLog(text, type = '') {
    const box = document.getElementById('logBox');
    const div = document.createElement('div');
    div.className = 'log-entry ' + (type ? 'log-' + type : '');
    const hrs = Math.floor(world.dayFloat * 24);
    const mins = Math.floor((world.dayFloat * 24 - hrs) * 60);
    const stamp = `N${world.dayCount} ${String(hrs).padStart(2,'0')}:${String(mins).padStart(2,'0')}`;
    div.innerHTML = `<span style="color:#64748b">[${stamp}]</span> ${safeLogMarkup(text)}`;
    box.prepend(div);
    while (box.children.length > 55) box.removeChild(box.lastChild);
  }

  function spawnBiteVfx(attacker, victim, dmg, isKill, isNip = false) {
    soundEffect(isKill?'kill':(isNip?'nip':'bite'),victim.x,victim.y,fishSize(attacker)/100);
    const ang = Math.atan2(victim.y - attacker.y, victim.x - attacker.x);
    const ix = attacker.x + Math.cos(ang) * 18 * attacker.growth;
    const iy = attacker.y + Math.sin(ang) * 18 * attacker.growth;

    // 1. Jaw-snap / fang crescent
    world.biteEffects.push({
      x: (ix + victim.x) * 0.5,
      y: (iy + victim.y) * 0.5,
      ang,
      scale: Math.max(0.85, attacker.growth * (isKill ? 1.45 : 1.05)),
      life: 0.24,
      maxLife: 0.24,
      isKill,
    });

    // 2. Expanding water shockwave ring
    world.shockwaves.push({
      x: victim.x,
      y: victim.y,
      r: 8,
      maxR: isKill ? 56 : 36,
      life: 0.28,
      maxLife: 0.28,
      color: isKill ? 'rgba(251, 113, 133, 0.9)' : 'rgba(255, 255, 255, 0.78)',
    });

    // 3. Burst of blood droplets, shiny scale flakes, and impact bubbles
    const count = isKill ? 20 : 11;
    for (let i = 0; i < count; i++) {
      const a = ang + (Math.random() - 0.5) * 2.2;
      const spd = (65 + Math.random() * 145) * (isKill ? 1.25 : 1.0);
      const kind = i % 4 === 0 ? 'bubble' : (i % 3 === 0 ? 'scale' : 'blood');
      world.particles.push({
        x: victim.x + (Math.random() - 0.5) * 10,
        y: victim.y + (Math.random() - 0.5) * 10,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 20,
        r: kind === 'blood' ? (2.2 + Math.random() * 2.5) : (2 + Math.random() * 2),
        kind,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
      });
    }

    // 4. Camera impact shake on heavy hit / kill
    if (isKill || dmg >= 16) {
      world.shake = Math.min(8, world.shake + (isKill ? 5.5 : 2.8));
    }
  }

  function addPopup(x, y, text, color = '#fff') {
    world.popups.push({ x, y, text, color, life: 1.25 });
  }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  const EVO_TIERS = [
    { lv: 1, exp: 0,   title: 'Tân Binh',    sizeMul: 1.00, hpMul: 1.00, dmgMul: 1.00, color: null },
    { lv: 2, exp: 70,  title: 'Chiến Ngư',   sizeMul: 1.10, hpMul: 1.18, dmgMul: 1.16, color: '#38bdf8' },
    { lv: 3, exp: 180, title: 'Thủ Lĩnh',    sizeMul: 1.20, hpMul: 1.38, dmgMul: 1.34, color: '#34d399' },
    { lv: 4, exp: 340, title: 'Bá Chủ',      sizeMul: 1.30, hpMul: 1.62, dmgMul: 1.54, color: '#c084fc' },
    { lv: 5, exp: 580, title: 'Huyền Thoại', sizeMul: 1.40, hpMul: 1.92, dmgMul: 1.78, color: '#fde047' },
  ];
  function getEvoTier(lv) { return EVO_TIERS[clamp((lv || 1) - 1, 0, EVO_TIERS.length - 1)]; }
  function nativeHpMul(gen) { return 1 + Math.min(4, Math.max(0, gen || 0)) * 0.08; }
  window.nativeHpMul = nativeHpMul;
  function grantFishExp(f, amount, silent = false) {
    if (!f || !amount || amount <= 0) return;
    const mult = window.getEventExpMultiplier ? window.getEventExpMultiplier() : 1;
    f.exp = (f.exp || 0) + amount * mult;
    let lv = f.level || 1;
    while (lv < EVO_TIERS.length && f.exp >= EVO_TIERS[lv].exp) {
      lv++;
    }
    if (lv > (f.level || 1)) {
      const prevMax = f.maxHp;
      f.level = lv;
      const tier = getEvoTier(lv);
      f.maxHp = f.p.hp * f.growth * f.genes.sizeGene * tier.hpMul * nativeHpMul(f.generation) * (f.isBoss ? 1.85 : 1);
      f.hp = Math.min(f.maxHp, f.hp + Math.max(0, f.maxHp - prevMax) + f.maxHp * 0.35);
      if (!silent) {
        soundEffect('birth', f.x, f.y);
        world.shockwaves.push({ x: f.x, y: f.y, r: 12, maxR: 85 + lv * 22, life: 0.65, maxLife: 0.65, color: tier.color || '#fde047' });
        for (let i = 0; i < 14; i++) {
          const a = Math.random() * Math.PI * 2, s = 50 + Math.random() * 110;
          world.particles.push({ x: f.x, y: f.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 2.5 + Math.random() * 2.5, kind: 'scale', life: 0.65 });
        }
        addPopup(f.x, f.y - 38, `⬆️ Lv.${lv} ${tier.title}!`, tier.color || '#fde047');
        const label = f.ownerName ? `${f.ownerName} (${f.p.vi})` : f.p.vi;
        addLog(`✨ <b>${label}</b> tiến hoá lên <b>Lv.${lv} ${tier.title}</b>!`, 'birth');
        window.onLiveEvolution?.(f, tier);
      }
    }
  }
  window.EVO_TIERS = EVO_TIERS;
  window.getEvoTier = getEvoTier;
  window.grantFishExp = grantFishExp;

  const RARE_TINTS = [
    { label: 'Bạch Tạng', rgb: [1.22, 1.22, 1.26] },
    { label: 'Huyết Đỏ', rgb: [1.22, 0.66, 0.72] },
    { label: 'Hoàng Kim', rgb: [1.24, 1.12, 0.54] },
    { label: 'Tím Dị', rgb: [0.88, 0.70, 1.24] },
  ];

  function createFishGenes(parent = null, mate = null, profile = null) {
    let aggr, sizeG, spdG, immG, tint = [1, 1, 1], colorLabel = null;
    const mutations = [];

    if (parent) {
      mate = mate || parent;
      aggr = clamp(Math.round((parent.genes.aggressionOffset + mate.genes.aggressionOffset) * 0.5 + (Math.random() - 0.5) * 20), -60, 85);
      sizeG = clamp((parent.genes.sizeGene + mate.genes.sizeGene) * 0.5 + (Math.random() - 0.5) * 0.08, 0.82, 1.38);
      spdG = clamp((parent.genes.speedGene + mate.genes.speedGene) * 0.5 + (Math.random() - 0.5) * 0.08, 0.82, 1.40);
      immG = clamp((parent.genes.immuneGene + mate.genes.immuneGene) * 0.5 + (Math.random() - 0.5) * 0.12, 0.75, 1.9);
      if (parent.genes.colorLabel && Math.random() < 0.35) {
        tint = [...parent.genes.tint];
        colorLabel = parent.genes.colorLabel;
      }

      // 25% chance of distinct birth mutation!
      if (Math.random() < 0.25*(window.LivingSeasons?.factors().mutation??1)) {
        const roll = Math.random();
        if (roll < 0.24) {
          sizeG = clamp(sizeG + 0.24, 1.18, 1.38);
          mutations.push('Khổng Lồ');
        } else if (roll < 0.46) {
          spdG = clamp(spdG + 0.25, 1.18, 1.40);
          mutations.push('Thần Tốc');
        } else if (roll < 0.68) {
          aggr = clamp(aggr + 45, 30, 85);
          mutations.push('Hung Ác');
        } else if (roll < 0.82) {
          aggr = clamp(aggr - 40, -60, -25);
          immG = clamp(immG + 0.35, 1.1, 1.9);
          mutations.push('Hiền Lành');
        } else {
          const picked = RARE_TINTS[Math.floor(Math.random() * RARE_TINTS.length)];
          tint = [...picked.rgb];
          colorLabel = picked.label;
          mutations.push('Màu ' + picked.label);
        }
      }
    } else {
      // Initial spawned fish: natural bell-curve variation around species baseline
      aggr = Math.round((Math.random() + Math.random() - 1) * 32); // -32..+32%
      sizeG = Number((0.91 + Math.random() * 0.18).toFixed(2));
      spdG = Number((0.91 + Math.random() * 0.18).toFixed(2));
      immG = Number((0.88 + Math.random() * 0.28).toFixed(2));
      // Small 8% chance of natural standout on spawn
      if (Math.random() < 0.08) {
        aggr = Math.random() < 0.5 ? 36 : -32;
      }
    }

    const inheritMind = key => parent ? clamp(((parent.genes[key]??.5)+(mate.genes[key]??.5))*.5+(Math.random()-.5)*.18,0,1) : Math.random();
    return { ...window.Ecosystem?.inherited(parent,mate), instincts: window.EcoDynamics?.inherited(parent,mate,profile)||[], aggressionOffset: aggr, sizeGene: sizeG, speedGene: spdG, immuneGene: immG, curiosityGene: inheritMind('curiosityGene'), socialGene: inheritMind('socialGene'), courageGene: inheritMind('courageGene'), tint, colorLabel, mutations };
  }

  function describeTemperament(aggr) {
    if (aggr >= 45) return `😡 Đột biến Hung Ác (+${aggr}%)`;
    if (aggr >= 15) return `🔥 Hiếu chiến hơn loài +${aggr}%`;
    if (aggr <= -35) return `🕊️ Hiền lành cực độ (${aggr}%)`;
    if (aggr <= -12) return `🌿 Hiền hơn loài ${aggr}%`;
    return `⚖️ Chuẩn loài (${aggr >= 0 ? '+' : ''}${aggr}%)`;
  }

  function spawnFish(speciesId, x, y, growth = 1.0, logSpawn = false, parent = null, mate = null, skipDex = false, reservedEgg = false) {
    const sp = SPECIES[speciesId];
    if (!sp) return null;
    if (window.FishEconomy?.active() ? (!reservedEgg && !FishEconomy.canAdd(speciesId,growth)) : world.fishes.length + world.eggs.length >= 65) {
      addPopup(world.cam.x, WATER_TOP + 40, window.FishEconomy?.active()?'Bể quá tải sinh học!':'Bể quá chật (tối đa 65 con)!', '#fbbf24');
      return null;
    }
    const skel = new spine.Skeleton(sp.skelData);
    const state = new spine.AnimationState(sp.animData);
    skel.setToSetupPose();
    state.setAnimation(0, 'swim', true);
    state.update(Math.random() * 1.0); // desync swimming phase

    const uid = world.nextFishUid++;
    const p = sp.profile;
    const facing = Math.random() < 0.5 ? 1 : -1;
    const genes = createFishGenes(parent, mate, p);

    const waterSpan = world.h - WATER_TOP - SAND_H - 90;
    const isBottomCrawler = p.traits.includes('snailGrazer') || p.traits.includes('sandSifter');
    const defaultY = isBottomCrawler
      ? (world.h - SAND_H - 20)
      : p.zone === 'surface'
        ? WATER_TOP + 45 + Math.random() * (waterSpan * 0.22)
        : (p.zone === 'bottom' || p.group === 'bottom')
          ? (world.h - SAND_H - 34) - Math.random() * 140
          : WATER_TOP + 70 + Math.random() * (waterSpan * 0.85);
    const spawnX = x ?? (120 + Math.random() * (world.w - 240));
    const spawnY = y ?? defaultY;
    const fish = {
      uid,
      id: speciesId,
      sp,
      p,
      skel,
      state,
      genes,
      x: spawnX,
      y: spawnY,
      vx: facing * (isBottomCrawler ? 14 : 35),
      vy: 0,
      tx: spawnX,
      ty: spawnY,
      facing,
      pendingTurnFlip: false,
      turnCooldown: 0,
      growth,
      maxGrowth: p.group === 'predator' ? 1.38 : 1.20,
      hp: p.hp * growth * genes.sizeGene * nativeHpMul(parent ? Math.max(parent.generation, mate?.generation ?? 0) + 1 : 0),
      maxHp: p.hp * growth * genes.sizeGene * nativeHpMul(parent ? Math.max(parent.generation, mate?.generation ?? 0) + 1 : 0),
      hunger: 75 + Math.random() * 20, // 100 = full, 0 = starving
      stamina: 100,
      intent: 'wander', huntTarget: null, dashLeft: 0, exhausted: false,
      memory: { poison: new Map(), grudge: null, alarm: null },
      nipRetreat: 0, nipVictim: null, split: null, wounded: false,
      generation: parent ? Math.max(parent.generation, mate?.generation ?? 0) + 1 : 0,
      lineage: parent ? parent.lineage : uid,
      motherUid: null, nurseryUntil: 0,
      name: `${['Lam','Mây','Sương','Ngọc','Sao','Hổ','Bạc','Lưu','Chớp','Đá','San','Vân'][Math.floor(Math.random()*12)]}${['',' Vảy',' Đốm',' Sóng',' Mắt',' Lửa'][Math.floor(Math.random()*6)]} #${uid}`,
      age: 0,
      kills: 0,
      level: 1,
      exp: 0,
      buffTimer: 0,
      gender: Math.random() < 0.5 ? 'M' : 'F',
      speedMul: genes.speedGene,
      biteCd: 0.4,
      annoyCd: 0,
      breedCd: window.FishEconomy?.active?.()
        ? (p.traits.includes('fastBreed') ? 45 + Math.random() * 20 : (p.group === 'predator' ? 140 + Math.random() * 40 : 80 + Math.random() * 30))
        : (p.traits.includes('fastBreed') ? 12 + Math.random() * 6 : (p.group === 'predator' ? 42 + Math.random() * 18 : 24 + Math.random() * 15)),
      frenzyTimer: 0,
      isFrenzy: false,
      postSpawn: false,
      venomTimer: 0,
      ichTimer: 0,
      hitFlash: 0,
      hiddenInKelp: false,
      onDryRock: false,
      panicTimer: 0,
      wanderTimer: 0.2,
      homeCaveIdx: -1,
    };

    if ((window.EcoDynamics?.caveNeed(fish) ?? (p.traits.includes('territorial') || p.traits.includes('caveAmbush') || p.traits.includes('blindSonar'))) && world.caves.length) {
      const r = fishRadius(fish);
      const validIdx = world.caves.map((c, idx) => ({ c, idx })).filter(({ c }) => r <= c.maxRadius);
      if (validIdx.length) fish.homeCaveIdx = validIdx[uid % validIdx.length].idx;
    }

    if (fish.homeCaveIdx >= 0 && p.traits.includes('territorial') && world.caves[fish.homeCaveIdx].ownerUid == null) {
      world.caves[fish.homeCaveIdx].ownerUid = uid;
    }

    relocateFish(fish);
    const sc = fishScale(fish);
    fish.skel.scaleX = sc * (fish.facing < 0 ? 1 : -1);
    fish.skel.scaleY = sc;
    fish.skel.x = fish.x;
    fish.skel.y = -fish.y;
    fish.state.apply(fish.skel);
    fish.skel.updateWorldTransform();
    world.fishes.push(fish);
    if(!skipDex)window.dexEncounter?.(fish,parent,mate);
    if(!parent && logSpawn) soundEffect('spawn',fish.x,fish.y,fishSize(fish)/100);
    if(parent && genes.mutations.length) soundEffect('mutation',fish.x,fish.y);
    if (!world.lineages.has(fish.lineage)) world.lineages.set(fish.lineage, {name: fish.name, started: world.timeSec});
    else delete world.lineages.get(fish.lineage).ended;
    if (genes.instincts?.length) {addLog(`🧬 ${fish.name} · bản năng: ${window.EcoDynamics.labels(fish).join(', ')}.`,'birth');}
    if (genes.mutations.length) {
      addPopup(fish.x, fish.y - 24, `🧬 ${genes.mutations.join(', ')}!`, '#e879f9');
      addLog(`🧬 Cá con <b>${fish.name} · F${fish.generation} · ${p.vi}</b> đột biến: <b>${genes.mutations.join(', ')}</b> (${describeTemperament(genes.aggressionOffset)})!`, 'birth');
      window.onLiveEcoEvent?.('mutation', `${genes.mutations.join(', ')}`);
    } else if (logSpawn) {
      addLog(`Thả <b>${p.vi}</b> (${describeTemperament(genes.aggressionOffset)}).`);
    }
    return fish;
  }

  function hasTrait(fish, t) {
    if ((t === 'territorial' || t === 'caveAmbush') && fish.genes?.instincts?.length && fish.genes.instincts.includes('open')) return false;
    let m = fish.p._trMap;
    if (!m) { m = Object.create(null); for (const x of fish.p.traits) m[x] = true; fish.p._trMap = m; }
    return !!m[t];
  }

  function playTurn(fish, newFacing) {
    if (fish.turnCooldown > 0 || fish.pendingTurnFlip || fish.facing === newFacing) return;
    fish.pendingTurnFlip = true;
    fish.turnCooldown = 0.55;
    const entry = fish.state.setAnimation(0, 'turn', false);
    entry.listener = {
      complete: () => {
        if (fish.pendingTurnFlip) {
          fish.facing = -fish.facing;
          fish.pendingTurnFlip = false;
        }
      }
    };
    fish.state.addAnimation(0, 'swim', true, 0);
  }

  function playEat(fish) {
    const cur = fish.state.getCurrent(0);
    if (cur && cur.animation && cur.animation.name === 'turn') return;
    fish.state.setAnimation(0, 'eat', false);
    fish.state.addAnimation(0, 'swim', true, 0);
  }

  function killFish(victim, reason, killer = null) {
    const idx = world.fishes.indexOf(victim);
    if (idx < 0) return;
    if (victim.favorite) window.FishEconomy?.recordFallenFav?.(victim, reason);
    window.LivingWorld?.lost(victim,killer);
    window.Ecosystem?.lost(victim,killer,reason);
    world.fishes.splice(idx, 1);
    window.dexDeath?.(victim);
    if (!world.fishes.some(o => o.lineage === victim.lineage) && !world.eggs.some(e => e.parent.lineage === victim.lineage)) {
      const line = world.lineages.get(victim.lineage); if (line) line.ended = world.timeSec;
    }
    world.totalDeaths++;
    if(!killer) soundEffect('death',victim.x,victim.y,fishSize(victim)/100);

    for (const c of world.caves) {
      if (c.ownerUid === victim.uid) c.ownerUid = null;
    }
    if (world.selectedUid === victim.uid) world.selectedUid = null;
    if (world.cam.followUid === victim.uid) world.cam.followUid = null;

    // Leave corpse for scavengers; small prey swallowed by a large predator leaves only minor scraps
    const swallowedWhole = killer && fishSize(victim) < fishSize(killer) * 0.56;
    if (!swallowedWhole || fishSize(victim) >= 60) {
      const mFactor = swallowedWhole ? 0.28 : 1.0;
      const mass = Math.max(10, Math.round(38 * (fishSize(victim) / 100) * mFactor));
      world.corpses.push({
        x: victim.x,
        y: Math.min(world.h - SAND_H - 12, victim.y),
        name: victim.p.vi,
        mass,
        maxMass: mass,
        age: 0,
        color: '#fca5a5'
      });
    }

    window.onLiveFishDied?.(victim, killer, reason);

    if (killer) {
      killer.kills++;
      grantFishExp(killer, 48);
      addLog(`<b>${killer.p.vi}</b> đã hạ <b>${victim.p.vi}</b>${killer.kills === 2 ? ' ⚔️ (Chiến tích 2 mạng!)' : ''}`, 'kill');
      if (killer.kills === 2) addPopup(killer.x, killer.y - 34, '👑 VUA BỂ!', '#fbbf24');
      window.onLiveKill?.(killer, victim);
    } else {
      addLog(`<b>${victim.p.vi}</b> chết do <i>${reason}</i>.`, 'env');
    }
  }

  const DISASTER_DEFS = {
    heatwave:    { title: '☀️ Nắng Nóng 31°C', dur: 22, msg: 'Nhiệt độ tăng vọt 31°C, O₂ giảm nhanh, cá nước lạnh gặp nguy!' },
    algalBloom:  { title: '🟢 Tảo Nở Hoa', dur: 24, msg: 'Tảo xanh bùng phát! Ban đêm sẽ rút cạn O₂ cực nhanh!' },
    ichOutbreak: { title: '🍄 Dịch Nấm Trắng', dur: 28, msg: 'Dịch nấm trắng bùng phát — lây lan khi cá bơi sát nhau!' },
    bubblerJam:  { title: '🔧 Kẹt Máy Sục Oxy', dur: 20, msg: 'Máy sục Oxy bị kẹt hỏng tạm thời!' },
  };
  const DISASTER_KEYS = Object.keys(DISASTER_DEFS);

  function startDisaster(typeKey = null) {
    // When triggered automatically or via "Thảm Họa" button/30xu Donut without a legacy key,
    // cycle through our dramatic Spine Boss / Dragon / Whirlpool / Blessing events!
    if (!typeKey && window.FishEconomy?.active() && window.triggerEvent) {
      if (!world.eventState?.bundleReady) {world.disaster.cooldown=3;return;}
      const pick = world.fishes.length ? FishEconomy.nextEvent() : 'rescue_drifter';
      if(window.triggerEvent(pick))return;
    }
    if (!typeKey && window.triggerEvent && window.DRAMATIC_DISASTER_KEYS) {
      const pool = Math.random() < 0.35 && window.BLESSING_EVENT_KEYS
        ? window.BLESSING_EVENT_KEYS
        : window.DRAMATIC_DISASTER_KEYS;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (window.triggerEvent(pick)) return;
    }
    const d = world.disaster;
    const key = typeKey || d.nextType || DISASTER_KEYS[Math.floor(Math.random() * DISASTER_KEYS.length)];
    const def = DISASTER_DEFS[key];
    d.active = key;
    d.timer = def.dur;
    soundEffect('alert');
    const others = DISASTER_KEYS.filter(k => k !== key);
    d.nextType = others[Math.floor(Math.random() * others.length)];

    addLog(`🚨 <b>THẢM HỌA: ${def.title}</b> — ${def.msg}`, 'kill');
    addPopup(world.cam.x, WATER_TOP + 45, `🚨 ${def.title}!`, '#fbbf24');
    window.onLiveEcoEvent?.('disaster', def.title.replace(/^[^\s]+\s/, ''));

    if (key === 'ichOutbreak' && world.fishes.length > 0) {
      const infectN = Math.min(2, world.fishes.length);
      for (let k = 0; k < infectN; k++) {
        const host = world.fishes[Math.floor(Math.random() * world.fishes.length)];
        if (host && host.ichTimer <= 0) {
          host.ichTimer = 26;
          addPopup(host.x, host.y - 24, '🍄 Nhiễm Nấm!', '#f8fafc');
        }
      }
    }
  }

  let uiTick = 0;
  const escHtml = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  window.renameFish = (uid, newName) => {
    const f = world.fishes.find(x => x.uid === uid);
    if (!f) return false;
    if (newName === undefined) {
      const dlg = document.getElementById('fishRenameModal');
      const inp = document.getElementById('fishRenameInput');
      const uidEl = document.getElementById('fishRenameUid');
      const spEl = document.getElementById('fishRenameSpecies');
      if (!dlg || !inp || !uidEl) return false;
      uidEl.value = String(uid);
      inp.value = f.name || '';
      if (spEl) spEl.textContent = `${f.p.vi} · F${f.generation}`;
      if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
      inp.focus();
      inp.select?.();
      return true;
    }
    const cleaned = String(newName).replace(/[<>]/g, '').trim().slice(0, 24);
    if (!cleaned) {
      window.FishEconomy?.notice?.('Tên cá không được để trống');
      return false;
    }
    f.name = cleaned;
    f.customNamed = true;
    if (f.uid === f.lineage && world.lineages.has(f.lineage)) {
      world.lineages.get(f.lineage).name = cleaned;
    }
    addPopup(f.x, f.y - 26, `🏷️ ${cleaned}`, '#bae6fd');
    updateSidebarUI();
    window.FishEconomy?.renderSellModal?.(true);
    window.FishEconomy?.save?.();
    return true;
  };
  window.toggleFavoriteFish = (uid) => {
    const f = world.fishes.find(x => x.uid === uid);
    if (!f || f.isBoss || f.isKeeper) return false;
    if (!f.favorite && window.FishEconomy?.active() && world.fishes.filter(x => x.favorite).length >= 3) {
      FishEconomy.notice('Tối đa 3 cá ưa thích cùng lúc! Bỏ ⭐ bớt 1 con trước.');
      return false;
    }
    f.favorite = !f.favorite;
    addPopup(f.x, f.y - 26, f.favorite ? '⭐ Cá ưa thích!' : 'Đã bỏ ⭐', f.favorite ? '#fde047' : '#cbd5e1');
    updateSidebarUI();
    window.FishEconomy?.renderSellModal?.(true);
    window.FishEconomy?.save?.();
    return f.favorite;
  };
  let inspTab = 'overview';
  window.setToolMenuTab = (tab) => {
    const key = ['care', 'view', 'audio', 'events'].includes(tab) ? tab : 'care';
    document.querySelectorAll('.tool-tab[data-tool-tab]').forEach(b => {
      const on = b.dataset.toolTab === key;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', String(on));
    });
    document.querySelectorAll('.tool-pane[data-tool-pane]').forEach(p => {
      p.classList.toggle('active', p.dataset.toolPane === key);
    });
  };
  window.setInspectorTab = (t) => {
    inspTab = t === 'details' ? 'details' : 'overview';
    const b = document.getElementById('inspectorBody');
    if (b) delete b._lastInspHtml;
    updateSidebarUI();
  };
  function updateSidebarUI() {
    const appEl = document.querySelector('.app');
    if (appEl?.classList?.contains?.('sidebar-hidden')) {
      const ec = document.getElementById('eggCount');
      if (ec) ec.textContent = world.eggs.length;
      return;
    }
    // Leaderboard
    const apex=world.dynamics?.apex;
    const sorted = [...world.fishes].sort((a, b) => Number(b.uid===apex)-Number(a.uid===apex)||(b.kills * 100 + b.age) - (a.kills * 100 + a.age)).slice(0, 5);
    const lb = document.getElementById('leaderList');
    const ecoSummary=document.getElementById('dynamicsOverview');
    if(ecoSummary){const oh=window.EcoDynamics?.overview()||'';if(ecoSummary._lastHtml!==oh){ecoSummary._lastHtml=oh;ecoSummary.innerHTML=oh;}}
    const lbHtml = sorted.length ? sorted.map(f =>
      `<div class="leader-item" onclick="selectFish(${f.uid})">
        <span>${f.uid===apex ? '👑 ' : ''}${escHtml(f.name)} · F${f.generation}</span>
        <span style="color:#94a3b8">💀${f.kills} · ${Math.floor(f.age)}s</span>
      </div>`
    ).join('') : '<div style="color:var(--muted)">Chưa có cá nào trong bể</div>';
    if (lb._lastHtml !== lbHtml) { lb._lastHtml = lbHtml; lb.innerHTML = lbHtml; }

    const livingLines=[...world.lineages.entries()].filter(([id,line])=>line.ended===undefined).sort((a,b)=>a[1].started-b[1].started);
    const best=livingLines[0];
    const descendants=best?world.fishes.filter(f=>f.lineage===best[0]):[];
    document.getElementById("eggCount").textContent=world.eggs.length;
    const deepest=world.fishes.reduce((m,f)=>Math.max(m,f.generation),0);
    document.getElementById('lineageLabel').textContent=best?`Dòng sống lâu: ${best[1].name} · ${Math.floor(world.timeSec-best[1].started)}s · ${descendants.length} cá · F${Math.max(0,...descendants.map(f=>f.generation))} | Bể: F${deepest}`:'Chưa có dòng giống';
    // Inspector
    const body = document.getElementById('inspectorBody');
    const f = world.fishes.find(x => x.uid === world.selectedUid);
    if (!f) {
      delete body._lastInspHtml;
      if (window.EcoCrew?.renderInspector?.(body)) return;
      document.getElementById('inspHint').textContent = '';
      body.className = 'inspector-empty';
      body.innerHTML = 'Click trực tiếp vào bất kỳ con cá nào trong bể để xem HP, độ đói, đặc tính sinh tồn và số mạng hạ gục.';
      return;
    }
    document.getElementById('inspHint').textContent = `#${f.uid}`;
    const [rTxt, rCls] = ROLE_LABELS[f.p.group];
    const tempTxt = describeTemperament(f.genes.aggressionOffset);
    const tempCls = f.genes.aggressionOffset >= 20 ? 'is-fierce' : (f.genes.aggressionOffset <= -15 ? 'is-calm' : '');
    const local = sampleEnv(f.x, f.y);
    const statePills = [
      `<span class="insp-pill is-intent">${INTENT[f.intent] || '🐟'} ${INTENT_LABEL[f.intent] || f.intent}</span>`,
      `<span class="insp-pill ${tempCls}">${tempTxt}</span>`,
      `<span class="insp-pill">📍 ${local.zone} · ${local.temp.toFixed(1)}°C · O₂ ${Math.round(local.o2)}%</span>`,
      `<span class="insp-pill">⚔️ Hạ ${f.kills} · ⏳ ${Math.floor(f.age)}s</span>`,
      f.uid===apex ? '<span class="insp-pill is-gold">👑 Bá Chủ</span>' : f.kills>=2 ? '<span class="insp-pill">⚔️ Chiến tích</span>' : '',
      (window.EcoDynamics?.stress(f)||0)>=65?'<span class="insp-pill is-warn">Stress cao</span>':'',
      window.EcoDynamics?.labels(f).length?`<span class="insp-pill is-gold">🧬 ${escHtml(EcoDynamics.labels(f).join(' · '))}</span>`:'',
      f.generation > 0 ? `<span class="insp-pill is-calm">🏡 Bản địa +${Math.round((nativeHpMul(f.generation) - 1) * 100)}% HP</span>` : '',
      f.genes.mutations.length ? `<span class="insp-pill is-gold">🧬 ${escHtml(f.genes.mutations.join(', '))}</span>` : '',
      f.motherUid && world.timeSec < f.nurseryUntil && world.fishes.some(o => o.uid === f.motherUid) ? `<span class="insp-pill">🍼 Theo mẹ #${f.motherUid}</span>` : '',
      f.hiddenInCave ? '<span class="insp-pill">🪨 Nấp hang</span>' : '',
      f.hiddenInKelp ? '<span class="insp-pill is-calm">🌿 Nấp rong</span>' : '',
      f.onDryRock ? '<span class="insp-pill">🪨 Lên cạn</span>' : '',
      f.isFrenzy ? '<span class="insp-pill is-fierce">🔥 Mùa sinh sản</span>' : '',
      f.postSpawn ? '<span class="insp-pill is-warn">🥀 Hậu sinh sản</span>' : '',
      f.hunger < 20 ? '<span class="insp-pill is-warn">⚠️ Rất đói</span>' : '',
      f.ichTimer > 0 ? '<span class="insp-pill is-warn">🍄 Nấm trắng</span>' : '',
      f.venomTimer > 0 ? '<span class="insp-pill is-warn">☠️ Trúng độc</span>' : '',
      f.memory.grudge ? `<span class="insp-pill is-fierce">💢 Ghim #${f.memory.grudge.uid}</span>` : '',
    ].filter(Boolean).join('');

    const td = window.getTreasureDef?.('fish_' + f.id);
    const lootHtml = td
      ? `<div class="insp-loot"><div class="insp-loot-left"><img src="${td.icon}" alt=""><div><small>Báu vật nhả</small><b>${escHtml(td.name)}</b></div></div><span class="insp-loot-val">+${td.price} xu</span></div>`
      : '';
    const t = getEvoTier(f.level), nt = EVO_TIERS[f.level || 1];
    const expPct = nt ? clamp(((f.exp || 0) - t.exp) / Math.max(1, nt.exp - t.exp) * 100, 0, 100) : 100;
    const evoBar = `<div class="stat-row"><span>Lv.${f.level || 1}</span><div class="stat-bar"><div style="width:${expPct}%;background:${t.color || '#38bdf8'}"></div></div><span>${nt ? `${Math.floor(f.exp || 0)}/${nt.exp}` : 'MAX'}</span></div>`;

    const overviewHtml = `
      <div class="insp-pills">${statePills}</div>
      ${lootHtml}
      <div class="insp-quote">${f.p.summary}</div>
      ${window.FishEconomy?.active() ? (window.Civilization?.titleHTML(f) || '') : ''}
      ${window.FishEconomy?.active() ? `<div class="eco-sale"><div class="eco-sale-head"><span>ATK thực: <b>${Math.round(f.p.atk * f.growth * f.genes.sizeGene * t.dmgMul)}</b></span><span class="hf-price-chip"><img src="ui/hf/coin.png" alt=""><b>${FishEconomy.fmt(FishEconomy.sellPrice(f))}</b></span></div><div class="eco-sale-btns"><button class="hf-btn hf-btn-green hf-btn-sm" ${window.isRaidEvent?.() ? 'disabled' : ''} onclick="FishEconomy.sell(${f.uid})">Bán cá này</button><button class="hf-btn hf-btn-blue hf-btn-sm" onclick="FishEconomy.openSell()">Chợ bán</button></div></div>` : ''}
      <button type="button" class="insp-dex-btn" onclick="openAbyssDex(${f.id},${f.uid})">📖 AbyssDex · Hồ sơ cá thể</button>
    `;

    const dailyTxt = everydayInfo(f);
    const socialTxt = window.LivingWorld?.info(f);
    const spTxt = speciesInfo(f);
    const ecoHtml = (window.Ecosystem?.info(f) || '')+(window.EcoDynamics?.info(f)||'');
    const detailsHtml = `
      <div class="insp-gene-grid">
        <div class="insp-stat-cell"><small>Gen Cỡ</small><b>${Math.round(f.genes.sizeGene * 100)}%</b></div>
        <div class="insp-stat-cell"><small>Gen Tốc</small><b>${Math.round(f.genes.speedGene * 100)}%</b></div>
        <div class="insp-stat-cell"><small>Gen Kháng</small><b>${Math.round(f.genes.immuneGene * 100)}%</b></div>
      </div>
      ${spTxt ? `<div class="insp-subcard"><b>🧠 Trí nhớ &amp; Bản năng</b><span>${spTxt}</span></div>` : ''}
      ${dailyTxt ? `<div class="insp-subcard"><b>🗓️ Đời sống thường ngày</b><span>${dailyTxt}</span></div>` : ''}
      ${socialTxt ? `<div class="insp-subcard"><b>🤝 Quan hệ bầy đàn</b><span>${socialTxt}</span></div>` : ''}
      ${ecoHtml}
    `;

    const fullHtml = `
      <div class="insp-head">
        <img src="${f.sp.iconUrl}">
        <div style="flex:1;min-width:0">
          <div class="insp-name" style="display:flex;align-items:center;justify-content:space-between;gap:4px">
            <span>${f.favorite ? '⭐ ' : ''}${escHtml(f.name)} · F${f.generation} <span class="badge ${rCls}">${rTxt}</span></span>
            <span style="display:inline-flex;gap:3px;flex-shrink:0"><button onclick="toggleFavoriteFish(${f.uid})" title="${f.favorite ? 'Bỏ cá ưa thích (đang khóa bán & lưu hồn)' : 'Đánh dấu cá ưa thích (tối đa 3 con · có thể hồi sinh)'}" style="padding:2px 5px;border-radius:6px;display:inline-flex;align-items:center"><img src="ui/hf/${f.favorite ? 'star_on' : 'star_off'}.png" alt="★" style="width:14px;height:14px;object-fit:contain"></button><button onclick="renameFish(${f.uid})" title="Đặt tên cá" style="padding:2px 6px;font-size:10px;border-radius:6px">✏️</button><button onclick="toggleFollowFish(${f.uid})" style="padding:2px 6px;font-size:10px;border-radius:6px;${world.cam.followUid === f.uid ? 'background:#0284c7;border-color:#7dd3fc;color:#fff' : ''}">${world.cam.followUid === f.uid ? '🎥 Đang theo' : '🎥 Theo dõi'}</button></span>
          </div>
          <div style="color:var(--muted);font-size:11px">${f.p.vi} · Giới: ${f.gender} · ${Math.round(fishSize(f))} px · Dòng #${f.lineage}</div>
        </div>
      </div>
      <div class="stat-row"><span>Máu</span><div class="stat-bar"><div style="width:${Math.max(0, f.hp / f.maxHp * 100)}%;background:#10b981"></div></div><span>${Math.round(f.hp)}/${Math.round(f.maxHp)}</span></div>
      <div class="stat-row"><span>Độ no</span><div class="stat-bar"><div style="width:${Math.round(f.hunger)}%;background:#f59e0b"></div></div><span>${Math.round(f.hunger)}%</span></div>
      <div class="stat-row"><span>Thể lực</span><div class="stat-bar"><div style="width:${f.stamina}%;background:#38bdf8"></div></div><span>${Math.round(f.stamina)}%</span></div>
      ${evoBar}
      <div class="insp-tabs">
        <button type="button" class="insp-tab ${inspTab === 'overview' ? 'active' : ''}" onclick="setInspectorTab('overview')">📋 Tổng quan</button>
        <button type="button" class="insp-tab ${inspTab === 'details' ? 'active' : ''}" onclick="setInspectorTab('details')">🧬 Gen &amp; Đời sống</button>
      </div>
      ${inspTab === 'details' ? detailsHtml : overviewHtml}
    `;
    body.className = 'insp-card';
    if (body._lastInspHtml !== fullHtml) {
      body._lastInspHtml = fullHtml;
      body.innerHTML = fullHtml;
    }
  }

  // Tank pointer interactions: drag to pan, wheel to zoom, click to select/feed/poke, dblclick to follow
  function findFishAtWorld(wx, wy) {
    let hit = null, bd = Infinity;
    for (const f of world.fishes) {
      const d = dist(wx, wy, f.x, f.y);
      if (d < Math.max(19, fishSize(f) * 0.48) && d < bd) { bd = d; hit = f; }
    }
    return hit;
  }

  const MAX_PELLETS = 260;
  window.spawnFoodPellet = (x, y, type = 'pellet', opts = {}) => {
    const r = type === 'meat' ? 9.5 : (type === 'insect' ? 6.5 : 5.5);
    const free = typeof nearestFree === 'function' ? nearestFree(x, y, r) : { x, y };
    const varCounts = { pellet: 4, meat: 2, insect: 3 };
    const p = {
      x: clamp(free.x, 12, world.w - 12),
      y: clamp(free.y, WATER_TOP + 4, world.h - SAND_H - r),
      vx: opts.vx ?? (Math.random() - 0.5) * (type === 'meat' ? 56 : 80),
      vy: opts.vy ?? (type === 'meat' ? 14 + Math.random() * 26 : -14 + Math.random() * 44),
      r,
      rot: opts.rot ?? (Math.random() * Math.PI * 2),
      vr: opts.vr ?? ((Math.random() - 0.5) * 4.5),
      phase: Math.random() * Math.PI * 2,
      variant: opts.variant ?? Math.floor(Math.random() * (varCounts[type] || 1)),
      type,
      onFloor: false,
      age: 0,
    };
    world.pellets.push(p);
    while (world.pellets.length > MAX_PELLETS) {
      const floorIdx = world.pellets.findIndex(q => q.onFloor);
      world.pellets.splice(floorIdx >= 0 ? floorIdx : 0, 1);
    }
    return p;
  };
  window.wakeFoodNear = (wx, wy, rad = 36) => {
    const r2 = rad * rad;
    for (const p of world.pellets) {
      if (!p.onFloor) continue;
      const dx = p.x - wx, dy = p.y - wy;
      if (dy <= 8 && (dx * dx + dy * dy) < r2) {
        p.onFloor = false;
        p.vy = -8 + Math.random() * 14;
        p.vx += (Math.random() - 0.5) * 20;
      }
    }
  };

  window.TREASURE_DEFS = {
    shell:   { id: 'shell',   name: 'Sò Ngọc Hoàng Kim',  price: 18,  icon: 'ui/hf/gem_shell.png',   glow: '#fde047' },
    crystal: { id: 'crystal', name: 'Tinh Thể San Hô',    price: 32,  icon: 'ui/hf/gem_crystal.png', glow: '#38bdf8' },
    sapphire:{ id: 'sapphire',name: 'Lam Ngọc Đại Dương', price: 52,  icon: 'ui/hf/gem_common.png',  glow: '#60a5fa' },
    star:    { id: 'star',    name: 'Mảnh Sao Vực Sâu',   price: 78,  icon: 'ui/hf/gem_star.png',    glow: '#c084fc' },
    ruby:    { id: 'ruby',    name: 'Hồng Ngọc Hoàng Gia',price: 120, icon: 'ui/hf/gem_rare.png',    glow: '#f472b6' },
    chest:   { id: 'chest',   name: 'Rương Kho Báu Biển', price: 195, icon: 'ui/hf/gem_chest.png',   glow: '#fbbf24' },
  };
  const GEM_GROUP_BASE = { prey: 16, support: 22, bottom: 36, fighter: 58, predator: 88 };
  const GEM_GROUP_GLOW = { prey: '#34d399', support: '#a78bfa', bottom: '#38bdf8', fighter: '#fbbf24', predator: '#f472b6' };
  window.getTreasureDef = (typeId) => {
    const key = String(typeId || '');
    if (key.startsWith('fish_')) {
      const sid = Number(key.slice(5));
      const p = SPECIES[sid]?.profile || window.FISH_BUNDLE?.find(e => Number(e.id) === sid)?.profile;
      if (p) {
        const base = GEM_GROUP_BASE[p.group] || 20;
        const price = Math.max(14, Math.round((base + (p.hp || 50) * 0.08 + (p.atk || 5) * 0.45) / 2) * 2);
        return {
          id: 'fish_' + sid,
          speciesId: sid,
          name: 'Ngọc ' + p.vi,
          price,
          icon: `ui/gems/gem_${sid}.png`,
          glow: GEM_GROUP_GLOW[p.group] || '#fde047',
        };
      }
    }
    return window.TREASURE_DEFS[key] || null;
  };
  window.pickFishTreasure = (f) => {
    if (!f || !f.id) return 'shell';
    return 'fish_' + f.id;
  };
  window.spawnTreasureDrop = (x, y, typeId = 'shell', fromName = '') => {
    const def = window.getTreasureDef(typeId) || window.TREASURE_DEFS.shell;
    if (!Array.isArray(world.treasures)) world.treasures = [];
    if (world.treasures.length >= 18) world.treasures.shift();
    const drop = {
      id: def.id,
      x: clamp(x, 40, world.w - 40),
      y: clamp(y, WATER_TOP + 24, world.h - SAND_H - 22),
      vx: (Math.random() - 0.5) * 18,
      vy: 14 + Math.random() * 12,
      age: 0,
      life: 95,
      phase: Math.random() * 6.28,
      fromName: String(fromName || '').slice(0, 24),
    };
    world.treasures.push(drop);
    world.particles.push({ x: drop.x, y: drop.y, vx: (Math.random() - 0.5) * 40, vy: -30 - Math.random() * 25, r: 2.8, life: 0.45, kind: 'spark' });
    return drop;
  };
  window.collectTreasure = (idx, collectorName = '') => {
    if (!Array.isArray(world.treasures) || idx < 0 || idx >= world.treasures.length) return false;
    const tr = world.treasures.splice(idx, 1)[0];
    const def = window.getTreasureDef(tr.id) || window.TREASURE_DEFS.shell;
    window.FishEconomy?.addTreasure?.(def.id, 1);
    soundEffect('ui');
    for (let k = 0; k < 6; k++) {
      world.particles.push({ x: tr.x, y: tr.y, vx: (Math.random() - 0.5) * 90, vy: -35 - Math.random() * 55, r: 2.5 + Math.random() * 1.5, life: 0.42, kind: 'spark' });
    }
    addPopup(tr.x, tr.y - 18, collectorName ? `✨ ${collectorName} nhặt ${def.name}` : `💎 +1 ${def.name} (${def.price} xu)`, def.glow);
    return true;
  };
  window.updateTreasures = (dt) => {
    if (!Array.isArray(world.treasures)) world.treasures = [];
    // Happy well-fed mature adult fish periodically drop Happy Fish gems/treasures
    const surv = !!window.FishEconomy?.active?.();
    for (const f of world.fishes) {
      if (f.isBoss || f.isKeeper || f.isArenaNpc || f.growth < (surv ? 0.90 : 0.72) || f.hiddenInCave || f.onDryRock || f.ichTimer > 0) continue;
      if (typeof f.treasureCd !== 'number') {
        f.treasureCd = surv
          ? ((f.favorite ? 120 : 170) + Math.random() * 70)
          : ((f.favorite ? 28 : 42) + Math.random() * 38);
      }
      if (f.hunger >= 60 && f.hp >= f.maxHp * 0.65) {
        f.treasureCd -= dt;
        if (f.treasureCd <= 0) {
          f.treasureCd = surv
            ? ((f.favorite ? 180 : 240) + Math.random() * 100)
            : ((f.favorite ? 46 : 64) + Math.random() * 34);
          const tid = window.pickFishTreasure(f);
          window.spawnTreasureDrop(f.x, f.y + 10, tid, f.name);
        }
      }
    }
    const floorY = world.h - SAND_H - 22;
    for (let i = world.treasures.length - 1; i >= 0; i--) {
      const tr = world.treasures[i];
      tr.age += dt;
      tr.life -= dt;
      if (tr.life <= 0) { world.treasures.splice(i, 1); continue; }
      if (tr.y < floorY) {
        tr.x = clamp(tr.x + (tr.vx + Math.sin(tr.age * 2.4 + tr.phase) * 14) * dt, 36, world.w - 36);
        tr.y = Math.min(floorY, tr.y + tr.vy * dt);
        tr.vx *= Math.max(0, 1 - dt * 1.6);
      }
      // Support/bottom helper fish auto-collect drops older than 2.5s when swimming nearby
      if (tr.age >= 2.5) {
        const helper = world.fishes.find(f => !f.isBoss && !f.isKeeper && (f.p.group === 'support' || f.p.group === 'bottom') && Math.hypot(f.x - tr.x, f.y - tr.y) < 52);
        if (helper) { window.collectTreasure(i, helper.p.vi); continue; }
      }
    }
  };

  function handleTankClick(sx, sy) {
    const { x, y } = screenToWorld(sx, sy);
    if(window.LivingTerrain?.click(x))return;
    if (window.handleEventClick?.(x, y, sx, sy)) return;
    if (window.EcoCrew?.handleClick?.(x, y)) return;
    if (world.live?.active) return;
    // Tap any floating Happy Fish gem/treasure drop to collect immediately
    if (Array.isArray(world.treasures) && world.treasures.length) {
      const tapR = clamp(36 / Math.max(0.45, world.cam.zoom), 30, 68);
      for (let i = world.treasures.length - 1; i >= 0; i--) {
        if (Math.hypot(world.treasures[i].x - x, world.treasures[i].y - y) <= tapR) {
          window.collectTreasure(i);
          return;
        }
      }
    }
    const hit = findFishAtWorld(x, y);

    if (hit && world.tool === 'poke') {
      hit.panicTimer = 2.0;
      hit.vx = (hit.x >= x ? 1 : -1) * 190;
      hit.vy = (Math.random() - 0.5) * 100;
      soundEffect('splash',hit.x,hit.y,fishSize(hit)/100);
      addPopup(hit.x, hit.y - 20, '⚡ Giật mình!', '#fde047');
      return;
    }

    if (hit) {
      window.EcoCrew?.clearSelection?.();
      if(world.selectedUid!==hit.uid) soundEffect('ui');
      world.selectedUid = hit.uid;
      updateSidebarUI();
      if (world.tool === 'inspect') {
        const app=document.querySelector('.app');
        if(app.classList.contains('sidebar-hidden')&&!app.classList.contains('zen')&&!app.classList.contains('live')) toggleSidebar();
        return;
      }
    }

    if (world.tool === 'feed' || world.tool === 'meat') {
      const isMeat = world.tool === 'meat';
      if(window.FishEconomy?.active()&&!FishEconomy.spend(FishEconomy.COST[world.tool],isMeat?'Thả thịt':'Rải cám'))return;
      const dropX = clamp(x, 24, world.w - 24);
      const dropY = clamp(y, WATER_TOP + 8, world.h - SAND_H - 14);
      const count = isMeat ? 6 : 14;
      soundEffect(isMeat ? 'meat' : 'feed', dropX, dropY);
      for (let k = 0; k < count; k++) {
        const spread = (k / Math.max(1, count - 1) - 0.5) * (isMeat ? 96 : 120) + (Math.random() - 0.5) * 26;
        window.spawnFoodPellet(
          dropX + spread * 0.45,
          dropY + (Math.random() - 0.5) * 24,
          isMeat ? 'meat' : 'pellet',
          {
            vx: spread * 0.85 + (Math.random() - 0.5) * 35,
            vy: -18 + Math.random() * 48,
          }
        );
      }
      window.FishEconomy?.save();
      // Subtle splash bubbles & ripple on feed drop
      for (let b = 0; b < (isMeat ? 4 : 3); b++) {
        world.bubbles.push({
          x: dropX + (Math.random() - 0.5) * 56,
          y: dropY + (Math.random() - 0.5) * 16,
          r: 1.8 + Math.random() * 2.8,
          vy: -45 - Math.random() * 40,
        });
      }
    }
  }

  let dragState = null;
  let pinchState = null;
  let pointerGestureDirty = false;
  const activePointers = new Map();

  function getPinchMetrics() {
    const pts = [...activePointers.values()];
    if (pts.length < 2) return null;
    const a = pts[0], b = pts[1];
    return {
      dist: Math.max(12, Math.hypot(a.x - b.x, a.y - b.y)),
      midX: (a.x + b.x) * 0.5,
      midY: (a.y + b.y) * 0.5,
    };
  }

  stageWrap.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest?.('.eco-status') || e.target.closest?.('.floating-tools') || e.target.closest?.('.minimap-wrap') || e.target.closest?.('.hint-pill') || e.target.closest?.('.live-legend') || e.target.closest?.('.live-ticker') || e.target.closest?.('.rotate-hint')) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    stageWrap.setPointerCapture?.(e.pointerId);

    if (activePointers.size === 1) {
      pointerGestureDirty = false;
      pinchState = null;
      dragState = {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        dragged: false,
        threshold: e.pointerType === 'touch' ? 10 : 6,
      };
    } else if (activePointers.size >= 2) {
      pointerGestureDirty = true;
      dragState = null;
      world.cam.followUid = null;
      pinchState = getPinchMetrics();
      stageWrap.style.cursor = 'grabbing';
    }
  });

  stageWrap.addEventListener('pointermove', (e) => {
    if(window.LivingTerrain){const rect=stageWrap.getBoundingClientRect();LivingTerrain.pointer(screenToWorld(e.clientX-rect.left,e.clientY-rect.top).x);}
    if (!activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size >= 2) {
      const next = getPinchMetrics();
      if (next && pinchState) {
        const rect = stageWrap.getBoundingClientRect();
        const factor = clamp(next.dist / Math.max(12, pinchState.dist), 0.72, 1.38);
        world.cam.x -= (next.midX - pinchState.midX) / world.cam.zoom;
        world.cam.y -= (next.midY - pinchState.midY) / world.cam.zoom;
        window.zoomCamera(factor, next.midX - rect.left, next.midY - rect.top);
      }
      pinchState = next;
      return;
    }

    if (!dragState || e.pointerId !== dragState.id) return;
    const dx = e.clientX - dragState.lastX;
    const dy = e.clientY - dragState.lastY;
    dragState.lastX = e.clientX;
    dragState.lastY = e.clientY;
    const stepDist = Math.hypot(dx, dy);
    if (stepDist > 1 && window.handleEventScrub) {
      const rect = stageWrap.getBoundingClientRect();
      if (window.handleEventScrub(e.clientX - rect.left, e.clientY - rect.top, stepDist)) {
        dragState.dragged = true;
        return;
      }
    }
    if (!dragState.dragged && Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY) > (dragState.threshold || 6)) {
      dragState.dragged = true;
      world.cam.followUid = null;
      stageWrap.style.cursor = 'grabbing';
    }
    if (dragState.dragged) {
      world.cam.x -= dx / world.cam.zoom;
      world.cam.y -= dy / world.cam.zoom;
      clampCamera();
    }
  });

  function endStagePointer(e, isCancel = false) {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.delete(e.pointerId);

    if (activePointers.size >= 2) {
      pinchState = getPinchMetrics();
      return;
    }
    pinchState = null;

    if (activePointers.size === 1) {
      const [remId, pt] = activePointers.entries().next().value;
      dragState = {
        id: remId,
        startX: pt.x,
        startY: pt.y,
        lastX: pt.x,
        lastY: pt.y,
        dragged: true,
        threshold: 10,
      };
      return;
    }

    const wasDragged = !dragState || dragState.dragged || pointerGestureDirty;
    dragState = null;
    pointerGestureDirty = false;
    stageWrap.style.cursor = '';
    if (!isCancel && !wasDragged) {
      const rect = stageWrap.getBoundingClientRect();
      handleTankClick(e.clientX - rect.left, e.clientY - rect.top);
    }
  }
  stageWrap.addEventListener('pointerup', (e) => endStagePointer(e, false));
  stageWrap.addEventListener('pointercancel', (e) => endStagePointer(e, true));

  stageWrap.addEventListener('dblclick', (e) => {
    if (e.target.closest('.floating-tools') || e.target.closest('.minimap-wrap') || e.target.closest('.hint-pill')) return;
    const rect = stageWrap.getBoundingClientRect();
    const { x, y } = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
    const hit = findFishAtWorld(x, y);
    if (hit) window.toggleFollowFish(hit.uid);
  });

  stageWrap.addEventListener('wheel', (e) => {
    if (e.target.closest('.floating-tools') || e.target.closest('.minimap-wrap')) return;
    e.preventDefault();
    const rect = stageWrap.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    window.zoomCamera(e.deltaY < 0 ? 1.12 : 0.89, sx, sy);
  }, { passive: false });

  // Interactive Minimap click/drag
  const minimapCanvas = document.getElementById('minimapCanvas');
  if (minimapCanvas) {
    let miniDragging = false;
    const jumpFromMinimap = (e) => {
      const rect = minimapCanvas.getBoundingClientRect();
      const nx = clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
      const ny = clamp((e.clientY - rect.top) / Math.max(1, rect.height), 0, 1);
      world.cam.followUid = null;
      world.cam.x = nx * world.w;
      world.cam.y = ny * world.h;
      clampCamera();
    };
    minimapCanvas.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      miniDragging = true;
      minimapCanvas.setPointerCapture?.(e.pointerId);
      jumpFromMinimap(e);
    });
    minimapCanvas.addEventListener('pointermove', (e) => {
      if (!miniDragging) return;
      e.stopPropagation();
      jumpFromMinimap(e);
    });
    minimapCanvas.addEventListener('pointerup', () => { miniDragging = false; });
    minimapCanvas.addEventListener('pointercancel', () => { miniDragging = false; });
  }

  // Audio is handled by audio.js (FishAudio + 78 embedded WAV assets in audio_bundle.js).
  window.toggleTerrain=()=>{world.terrainDebug=!world.terrainDebug;const b=document.getElementById('btnTerrain');b.classList.toggle('active',world.terrainDebug);b.textContent=`🗺️ Địa hình: ${world.terrainDebug?'BẬT':'TẮT'}`;};
  window.toggleIntent=()=>{world.showIntent=!world.showIntent;const b=document.getElementById('btnIntent');b.classList.toggle('active',world.showIntent);b.setAttribute('aria-pressed',String(world.showIntent));b.textContent=`🎯 Ý định: ${world.showIntent?'BẬT':'TẮT'}`;};
  window.toggleSidebar=()=>{const hidden=document.querySelector('.app').classList.toggle('sidebar-hidden');const b=document.getElementById('btnSidebar');b.textContent='Nhật ký';b.title=hidden?'Mở nhật ký và cá thể':'Đóng nhật ký và cá thể';b.setAttribute('aria-expanded',String(!hidden));resizeCanvases();updateSidebarUI();};
  // Expose controls
  window.selectFish = (uid) => {
    if(world.selectedUid!==uid) soundEffect('ui');
    world.selectedUid = uid;
    const f = world.fishes.find(x => x.uid === uid);
    if (f) {
      world.cam.x = f.x;
      world.cam.y = f.y;
      clampCamera();
    }
    updateSidebarUI();
  };
  window.setSpeed = (s) => {
    if(world.speed!==s) soundEffect('ui');
    world.speed = s;
    for (const v of [0, 1, 2, 5]) document.getElementById('spd' + v).classList.toggle('active', v === s);
  };
  window.setTool = (t) => {
    if(world.tool!==t) soundEffect('ui');
    world.tool = t;
    const m=document.getElementById('moreTools');m.querySelector('summary').firstChild.textContent=t==='poke'?'Đang chọc cá ':'Công cụ ';if(t==='poke')m.open=false;
    for (const k of ['feed', 'meat', 'inspect', 'poke']) document.getElementById('tool-' + k).classList.toggle('active', k === t);
  };
  window.toggleBubbler = () => {
    if (world.disaster.active === 'bubblerJam' && !window.Aeration?.device().natural) {
      addPopup(world.cam.x, WATER_TOP + 45, '🔧 Máy sục đang kẹt, chưa bật lại được!', '#fbbf24');
      return;
    }
    world.bubbler = !world.bubbler; soundEffect('ui');
    const btn = document.getElementById('btnBubbler');
    btn.classList.toggle('active', world.bubbler);
    btn.textContent = world.bubbler ? '🫧 Sục Oxy: BẬT' : '🫧 Sục Oxy: TẮT';
  };
  window.treatIch = () => {
    if(window.FishEconomy?.active()&&!FishEconomy.spend(FishEconomy.COST.medicine,'Trị nấm'))return;
    soundEffect('heal');
    let cured = 0;
    for (const f of world.fishes) {
      if (f.ichTimer > 0) {
        f.ichTimer = 0;
        f.hp = Math.min(f.maxHp, f.hp + 15);
        addPopup(f.x, f.y - 20, '💊 Khỏi nấm!', '#6ee7b7');
        cured++;
      }
    }
    if (world.disaster.active === 'ichOutbreak') world.disaster.timer = Math.min(world.disaster.timer, 3);
    addLog(cured > 0 ? `💊 Đã rải thuốc chữa khỏi nấm cho <b>${cured}</b> con cá!` : '💊 Đã sát khuẩn bể phòng nấm trắng.', 'birth');
    window.FishEconomy?.save();
  };
  window.triggerNextDisaster = () => {
    if(window.FishEconomy?.active())return;
    startDisaster();
  };
  window.waterChange = () => {
    if(window.FishEconomy?.active()&&!FishEconomy.spend(FishEconomy.COST.water,'Thay nước'))return;
    soundEffect('water');
    world.nh3 = Math.max(0, world.nh3 * 0.55);
    world.o2 = Math.min(100, world.o2 + 18);
    world.temp = Math.max(world.userTemp, world.temp - 2);
    // Water change refreshes water column & siphons ~45% of loose bottom waste (corpses/skeletons stay for scavengers!)
    if (Array.isArray(world.wastes)) {
      world.wastes = world.wastes.filter(() => Math.random() < 0.55);
    }
    for (const f of world.fishes) if (f.ichTimer > 0) f.ichTimer *= 0.65;
    const hasBottomMess = world.corpses.length > 0 || (Array.isArray(world.wastes) && world.wastes.length >= 10);
    addLog(hasBottomMess
      ? '💧 Đã thay 40% nước sạch, hạ NH₃ tạm thời — xác cá & chất thải đáy vẫn nằm lại, cần Cua/Tép/Trê/Sao Biển dọn!'
      : '💧 Đã thay 40% nước sạch mát, hạ NH₃!', 'env');
    window.FishEconomy?.save();
  };
  window.deepCleanTank = () => {
    if (window.FishEconomy?.active() && !FishEconomy.spend(FishEconomy.COST.deepClean, 'Tổng vệ sinh hồ')) return;
    soundEffect('heal');
    soundEffect('water');
    const corpseCount = world.corpses.length;
    const wasteCount = Array.isArray(world.wastes) ? world.wastes.length : 0;
    const pelletCount = world.pellets.length;
    world.corpses.length = 0;
    if (Array.isArray(world.wastes)) world.wastes.length = 0;
    world.pellets.length = 0;
    world.nh3 = 0;
    world.o2 = Math.max(world.o2, 92);
    world.biofilter = Math.max(world.biofilter ?? 78, 90);
    world.temp = world.userTemp;
    let cured = 0;
    for (const f of world.fishes) {
      if (f.ichTimer > 0) { f.ichTimer = 0; cured++; }
      if (f.venomTimer > 0) f.venomTimer = 0;
    }
    if (world.disaster && (world.disaster.active === 'ichOutbreak' || world.disaster.active === 'algalBloom')) {
      world.disaster.active = null;
      world.disaster.timer = 0;
    }
    window.LivingSeasons?.update?.(0);
    addPopup(world.cam.x, WATER_TOP + 90, '🧽 Dọn sạch toàn bộ hồ! NH₃ → 0%', '#6ee7b7');
    addLog(`🧽 <b>Tổng vệ sinh hồ (500 xu)</b>: Xóa sạch ${corpseCount} xác cá, ${wasteCount} chất thải đáy, ${pelletCount} mồi thừa${cured ? `, diệt ${cured} ca nấm/độc` : ''} — nước trong vắt NH₃ về 0%!`, 'birth');
    window.FishEconomy?.save();
  };
  window.addKelp = () => {
    if(window.Reef)return Reef.plant('kelp');
    if(window.FishEconomy?.active()&&!FishEconomy.spend(FishEconomy.COST.kelp,'Trồng rong'))return;
    // Pick an open sand spot near camera without planting inside a cave or low reef rock
    let kx = clamp(world.cam.x + (Math.random() - 0.5) * 420, 90, world.w - 90);
    const floor = world.h - SAND_H - 18;
    for (let tries = 0; tries < 14; tries++) {
      const cand = clamp(world.cam.x + (Math.random() - 0.5) * 620, 90, world.w - 90);
      const hitsRock = world.terrain.some(o => (o.type === 'cave' || (o.type === 'ledge' && o.y > floor - 240)) && cand > o.x - 16 && cand < o.x + o.w + 16);
      if (!hitsRock) { kx = cand; break; }
    }
    soundEffect('plant',kx,world.h-SAND_H);
    world.kelps.push({
      x: kx,
      blades: 3 + Math.floor(Math.random() * 3),
      height: 190 + Math.random() * 80,
      hp: 100,
      phase: Math.random() * 6
    });
    const k=world.kelps.at(-1); k.key=`extra-${world.timeSec}-${Math.random()}`;k.nx=k.x/world.w; k.y=world.h-2; k.width=120;
    addLog('Đã trồng thêm bụi rong (tăng O2 & chỗ trốn).', 'birth');
    window.FishEconomy?.save();
  };
  window.rainInsects = () => {
    if(window.FishEconomy?.active()&&!FishEconomy.spend(FishEconomy.COST.insects,'Mưa bọ'))return;
    world.rainTimer = 6.0; soundEffect('splash');
    addLog('Trời đổ mưa côn trùng xuống mặt hồ!', 'env');
    window.FishEconomy?.save();
  };
  window.setBgTheme = (id) => {
    if(!MAPS[id] || world.bgId===id) return;
    if(window.FishEconomy?.active()){if(world.eventState?.active){document.getElementById('bgSelect').value=world.bgId;FishEconomy.notice('Không đổi bản đồ trong sự kiện');return;}if(!FishEconomy.spend(100,'Đổi bản đồ')){document.getElementById('bgSelect').value=world.bgId;return;}}
    window.LivingSurface?.reset(); soundEffect('map'); world.bgId = id;document.getElementById('bgSelect').value=id;
    if(!window.Reef)world.kelps=[]; buildEnvironmentGeometry(); resetEveryday(true);
    for(const e of world.eggs){const k=e.reefAnchor&&world.kelps.find(k=>k.key===e.reefAnchor&&k.surface&&k.hp>25);if(k){const q=nearestFree(k.x+(Number(e.reefOffset)||0),Math.max(WATER_TOP+22,k.y-k.height*k.hp/100*.32),8);e.x=q.x;e.y=q.y;}else{delete e.reefAnchor;delete e.reefOffset;Object.assign(e,nurserySpot(e.x));}}
    world.plankton=[]; world.hatchRipples=[];
    for(const f of world.fishes){f.onDryRock=false;f.nav=null;f.homeCaveIdx=-1;relocateFish(f);f.tx=f.x;f.ty=f.y;f.skel.x=f.x;f.skel.y=-f.y;f.skel.updateWorldTransform();}
    for(const p of [...world.pellets,...world.corpses]){const q=nearestFree(p.x,p.y,3);p.x=q.x;p.y=q.y;p.onFloor=false;}
    const found = (window.BG_BUNDLE || []).find(b => b.id === id);
    if (found) addLog(`🖼️ Đổi nền bể: <b>${found.name}</b>.`, 'env');
  };
  window.clearTank = () => {
    if(window.FishEconomy?.active()&&FishEconomy.ready()&&!FishEconomy.restoring())return;
    soundEffect('ui');
    world.fishes = []; delete world.dynamics; window.EcoDynamics?.reset(); window.LivingSurface?.reset(); window.Ecosystem?.reset(true); resetEveryday();
    world.eggs = []; world.hatchRipples = [];
    world.pellets = [];
    world.corpses = [];
    world.treasures = [];
    world.biteEffects = [];
    world.particles = [];
    world.shockwaves = [];
    world.selectedUid = null;
    world.cam.followUid = null;
    world.totalDeaths = 0;
    world.lineages.clear();
    world.popups = [];
    world.kelps = [];
    window.LivingTerrain?.reset();
    if(window.Reef){world.terrainMap=null;Reef.reset();}
    buildEnvironmentGeometry();
    world.o2 = 88;
    world.nh3 = 6;
    world.biofilter = 78;
    world.temp = world.userTemp;
    world.bubbler = true;
    world.bubbles=[];window.Aeration?.reset();
    document.getElementById('btnBubbler').classList.add('active');
    document.getElementById('btnBubbler').textContent='🫧 Sục Oxy: BẬT';
    world.disaster.active = null;
    world.disaster.timer = 0;
    world.disaster.cooldown = 105;
    world.caves.forEach(c => c.ownerUid = null);
    document.getElementById('logBox').innerHTML = '';
    updateSidebarUI();
    addLog('Đã dọn sạch bể cá.', 'env');
  };
  window.loadBalancedPreset = () => {
    if(window.FishEconomy?.active())return;
    clearTank();
    const cohort = [
      // Nhóm 5: Nền sinh thái & cộng sinh (Ốc, Tép, Cua, Cá Bác Sĩ, Cá Thia Rêu, Cá Tuế)
      1013409, 1013409, 1013895, 1013895, 1013895, 1014540, 1014343, 1013788, 1013405, 1013405, 1013405,
      // Nhóm 3: Cá đàn
      1014613, 1014613, 1014565, 1014565, 1014178, 1013852,
      // Nhóm 4: Tầng đáy
      1013498, 1014112, 1013617,
      // Nhóm 2: Chiến binh
      1014681, 1013546,
      // Nhóm 1: Săn mồi đỉnh
      1014405, 1013375
    ];
    cohort.forEach(id => spawnFish(id));
    resetCameraView();
    addLog('🌿 Khởi tạo <b>Hệ Sinh Thái 5 Tầng Đầy Đủ (24 sinh vật)</b> trên bể rộng sâu 2600×1460!', 'birth');
    updateSidebarUI();
  };
  window.loadChaosPreset = () => {
    if(window.FishEconomy?.active())return;
    clearTank();
    const hunters = [
      1013375, 1013375, 1014405, 1014405, 1014144, 1014243, 1013504, 1013504,
      1014681, 1013648, 1013427, 1013427, 1013877, 1013174, 1013498,
      1014613, 1014613, 1014565, 1013852
    ];
    hunters.forEach(id => spawnFish(id));
    resetCameraView();
    addLog('⚔️ Khởi tạo <b>Đấu Trường Hỗn Chiến</b> — Cá dữ tràn bể!', 'kill');
    updateSidebarUI();
  };

  document.getElementById('tempSlider').addEventListener('input', (e) => {
    if (window.FishEconomy?.active?.()) {
      e.target.value = Math.round(world.temp);
      return;
    }
    world.userTemp = Number(e.target.value);
    world.temp = world.userTemp;
    document.getElementById('tempVal').textContent = world.temp + '°C';
  });

  // Main Loop
  let _uiDown = false, _uiBusyUntil = 0;
  document.addEventListener('pointerdown', e => { if (e.target?.closest?.('button,a,input,select,dialog,.sidebar,.dock')) { _uiDown = true; _uiBusyUntil = performance.now() + 500; } }, true);
  document.addEventListener('pointerup', () => { _uiDown = false; _uiBusyUntil = performance.now() + 180; }, true);
  document.addEventListener('pointercancel', () => { _uiDown = false; }, true);
  window._hfUiBusy = () => _uiDown || performance.now() < _uiBusyUntil;

  let lastTs = performance.now();
  function frame(ts) {
    requestAnimationFrame(frame);
    const rawDt = Math.max(0, Math.min(0.05, (ts - lastTs) / 1000));
    lastTs = ts;
    const dt = rawDt * world.speed;

    if (dt > 0) {
      // Avoid 1x substep death spiral (1 step at 1x/2x, max 2 steps at 5x).
      const steps=Math.min(2,Math.max(1,Math.round(dt/.045))), step=dt/steps;
      for(let i=0;i<steps;i++){world.timeSec+=step;updateEnvironment(step);window.LivingSurface?.tick(step);updateFishAI(step);updateNursery(step);window.updateTreasures?.(step);window.EcoCrew?.tick?.(step);window.updateEvents?.(step);window.updateArenaDuel?.(step);window.FishEconomy?.tick();}
      uiTick += rawDt;
      if (uiTick > 0.65 && !window._hfUiBusy()) { uiTick = 0; updateSidebarUI(); }
    }

    if (!window._hfUiBusy()) {
      window.FishEconomy?.frame();
      if(!window.FishEconomy?.active?.()&&document.getElementById("aerationPanel")?.open)window.Aeration?.refresh();
      window.Reef?.frame();
      window.LivingTerrain?.frame();
      window.dexFrame?.();
    }
    window.updateLiveSystem?.(rawDt);
    updateCamera(rawDt);
    updatePlankton(Math.max(0,rawDt));
    updateAmbient();
    renderBackground();
    renderSpineWebGL();
    renderOverlayFX();
  }

  window.toggleMobileFullscreen = async () => {
    const doc = document;
    const root = doc.documentElement;
    const fsEl = doc.fullscreenElement || doc.webkitFullscreenElement;
    try {
      if (!fsEl) {
        if (root.requestFullscreen) await root.requestFullscreen();
        else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
        if (!world.live?.active && screen.orientation?.lock) {
          screen.orientation.lock('landscape').catch(() => {});
        }
      } else {
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
      }
    } catch {}
    setTimeout(resizeCanvases, 120);
  };
  document.addEventListener('keydown',e=>{if(e.key==='Escape')window.LivingTerrain?.cancel();});
  document.addEventListener('fullscreenchange', () => {
    const on = !!(document.fullscreenElement || document.webkitFullscreenElement);
    const b = document.getElementById('btnFullscreen');
    if (b) {
      b.classList.toggle('active', on);
      b.textContent = on ? '🗗' : '⛶';
      b.title = on ? 'Thoát toàn màn hình' : 'Toàn màn hình & xoay ngang';
    }
    setTimeout(resizeCanvases, 120);
  });

  function applyMobileStartupLayout() {
    const params = new URLSearchParams(window.location.search || '');
    if (params.get('live') === '1') return;
    const isMobileLike = !!(window.matchMedia?.('(pointer: coarse)').matches) || window.innerWidth <= 960 || window.innerHeight <= 540;
    if (!isMobileLike) return;
    const app = document.querySelector('.app');
    if (!app) return;
    app.classList.add('sidebar-hidden', 'dock-hidden');
    const bs = document.getElementById('btnSidebar');
    if (bs) { bs.textContent = 'Nhật ký'; bs.setAttribute('aria-expanded', 'false'); }
    const bd = document.getElementById('btnDock');
    if (bd) { bd.textContent = 'Thả cá'; bd.setAttribute('aria-expanded', 'false'); }
  }

  window.addEventListener("DOMContentLoaded",()=>{
    applyMobileStartupLayout();
    document.getElementById('btnDock').textContent='Thả cá';
    resizeCanvases();
    window.initEventBundle?.();
    initBundle(async()=>{buildDock();if(world.live?.active && window.loadLiveStarterPreset)loadLiveStarterPreset();else if(window.FishEconomy?.active()){await FishEconomy.start();window.HappyOnline?.init?.().catch(e=>console.warn("Online unavailable",e));}else loadBalancedPreset();lastTs=performance.now();requestAnimationFrame(frame);});
  });

// Compact controls: menus use native details, with keyboard and outside-click dismissal.
window.toggleAtmosphere=()=>{world.showAtmosphere=!world.showAtmosphere;const b=document.getElementById('btnAtmosphere');b.setAttribute('aria-pressed',String(world.showAtmosphere));b.classList.toggle('active',world.showAtmosphere);b.textContent='Hiệu ứng nước: '+(world.showAtmosphere?'BẬT':'TẮT');};
let previousTool='feed';
window.toggleZen=()=>{const app=document.querySelector('.app'), on=app.classList.toggle('zen');world.zenMode=on;const b=document.getElementById('btnZen');b.textContent=on?'Thoát ngắm · Esc':'Ngắm bể';b.setAttribute('aria-pressed',String(on));if(on){previousTool=world.tool;setTool('inspect');}else setTool(previousTool);document.getElementById('moreTools').open=false;resizeCanvases();};
window.toggleDock=()=>{if(window.FishEconomy?.active())return;const on=document.querySelector('.app').classList.toggle('dock-hidden');const b=document.getElementById('btnDock');b.textContent='Thả cá';b.title=on?'Mở giỏ sinh vật':'Đóng giỏ sinh vật';b.setAttribute('aria-expanded',String(!on));resizeCanvases();};
document.addEventListener('pointerdown',e=>{const m=document.getElementById('moreTools');if(m.open&&!m.contains(e.target))m.open=false;});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){const m=document.getElementById('moreTools');if(m.open){m.open=false;m.querySelector('summary').focus();}else if(document.querySelector('.app').classList.contains('zen'))toggleZen();}});
