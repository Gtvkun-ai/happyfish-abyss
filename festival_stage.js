'use strict';
// FestivalStage v4: 4 Direct-Control Arcade Mini-Games on Canvas (Mouse / Touch / Keyboard)!
// 1. sumo      (size, line)          -> Ring-Out Sumo Arena: steer fish, eat Power Pearls, dash-ram rivals out!
// 2. swarm     (breeder, gene)       -> Golden Egg Swarm Escort: steer fish, grow baby tail chain, dodge jellyfish!
// 3. race      (speed)               -> 4-Lane Obstacle Race: switch lanes to catch Boost Currents & dodge Rocks!
// 4. spotlight (beauty, rare, reef)  -> Spotlight Catwalk: steer fish inside sweeping golden beam & hit Pose Rings!
(() => {
  const W = 760, H = 415;
  const PLAY_DUR = 18.0;
  const BAND_SPR = [[], [], [], [], []];
  let bandLoaded = false;
  let bandAudio = null;
  let trackIdx = 0;

  function ensureBandSprites() {
    if (bandLoaded || typeof Image === 'undefined') return;
    bandLoaded = true;
    for (let b = 0; b < 5; b++) {
      for (let i = 0; i < 4; i++) {
        const im = new Image();
        im.src = `ui/events/band${b + 1}_${i}.png`;
        BAND_SPR[b].push(im);
      }
    }
  }

  const iconCache = new Map();
  function getFishImg(id) {
    const url = SPECIES[id]?.iconUrl;
    if (!url || typeof Image === 'undefined') return null;
    if (iconCache.has(url)) return iconCache.get(url);
    const im = new Image();
    im.src = url;
    iconCache.set(url, im);
    return im;
  }

  function startMusic() {
    stopMusic();
    if (typeof Audio === 'undefined' || world.musicOn === false || world.soundOn === false) return;
    trackIdx = (trackIdx % 3) + 1;
    try {
      const a = new Audio(`audio/band${trackIdx}.mp3`);
      a.loop = true;
      a.volume = 0.42;
      a.play?.().catch?.(() => {});
      bandAudio = a;
    } catch {}
  }
  function stopMusic() {
    if (!bandAudio) return;
    try { bandAudio.pause(); bandAudio.currentTime = 0; } catch {}
    bandAudio = null;
  }

  let st = null;
  let rafId = 0;
  let canvasBound = false;

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function hashNum(seed) {
    const v = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return v - Math.floor(v);
  }

  function modeOf(contestId) {
    if (contestId === 'size' || contestId === 'line') return 'sumo';
    if (contestId === 'breeder' || contestId === 'gene') return 'swarm';
    if (contestId === 'speed') return 'race';
    return 'spotlight';
  }

  function buildContestants(contest, playerFish, basePlayerScore, rivalsList) {
    const allIds = Object.keys(SPECIES).map(Number).sort((a, b) => a - b);
    const playerSpeciesId = playerFish?.id || world.fishes.find(f => !f.isBoss)?.id || allIds[0];
    const seedBase = (world.dayCount || 1) * 31 + contest.id.length * 17;
    const raw = [
      { name: 'Bạn', score: basePlayerScore, player: true },
      ...rivalsList.map(r => ({
        name: r.name, score: r.score, player: false,
        npcId: r.npcId || null,
        diff: clamp(Number(r.diff) || 1, 0.76, 1.30),
        aggro: clamp(Number(r.aggro) || 0.5, 0.14, 0.95),
        tierIcon: r.tierIcon || '⚖️',
        tierLabel: r.tierLabel || 'Ngang cơ',
        speciesId: r.speciesId || null,
        mood: r.mood || null,
      })),
    ];
    return raw.map((r, idx) => {
      const spId = r.player ? playerSpeciesId : (r.speciesId && SPECIES[r.speciesId] ? r.speciesId : allIds[Math.floor(hashNum(seedBase + idx * 13) * allIds.length)]);
      return {
        name: r.name,
        npcId: r.npcId || null,
        fishLabel: r.player ? (playerFish ? playerFish.name : 'Đội hình Bể') : (SPECIES[spId]?.profile?.vi || 'Cá Đại Dương'),
        speciesId: spId,
        player: !!r.player,
        baseScore: r.score,
        roundScore: r.score,
        liveDelta: 0,
        diff: r.diff || 1,
        aggro: r.aggro || 0.5,
        tierIcon: r.tierIcon || '⚖️',
        tierLabel: r.tierLabel || 'Ngang cơ',
        mood: r.mood || null,
        phase: idx * 1.1,
      };
    });
  }

  function addPop(x, y, text, color = '#fef08a') {
    if (!st) return;
    st.pops.push({ x, y, text, color, life: 1.05, maxLife: 1.05 });
  }

  function spawnFireworks(n = 28, cx = null, cy = null) {
    if (!st) return;
    const cols = ['#fde047', '#f472b6', '#38bdf8', '#4ade80', '#fb923c', '#c084fc'];
    for (let i = 0; i < n; i++) {
      st.confetti.push({
        x: cx != null ? cx + (Math.random() - 0.5) * 50 : (120 + Math.random() * (W - 240)),
        y: cy != null ? cy + (Math.random() - 0.5) * 35 : (40 + Math.random() * 110),
        vx: (Math.random() - 0.5) * 190,
        vy: -70 - Math.random() * 135,
        col: cols[i % cols.length],
        r: 3.5 + Math.random() * 3.5,
        life: 1.6 + Math.random() * 1.1,
      });
    }
  }

  function drawFishSprite(ctx, speciesId, x, y, size, facing = 1, rot = 0, glow = null) {
    const im = getFishImg(speciesId);
    ctx.save();
    ctx.translate(x, y);
    if (glow) {
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.62, 0, Math.PI * 2);
      ctx.fillStyle = glow;
      ctx.fill();
    }
    ctx.scale(facing >= 0 ? 1 : -1, 1);
    ctx.rotate(rot);
    if (im && im.complete && im.naturalWidth > 0) {
      ctx.drawImage(im, -size * 0.5, -size * 0.42, size, size * 0.84);
    } else {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.42, size * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ==================== INIT MINI-GAME ====================
  function initGame() {
    const mode = st.gameMode;
    const pC = st.contestants.find(c => c.player);
    const rivals = st.contestants.filter(c => !c.player);
    st.stage = 'play';
    st.t = 0;
    st.playT = 0;
    st.bonus = 0;
    st.flashAlpha = 0;
    st.shake = 0;
    st.ptrX = W * 0.5;
    st.ptrY = H * 0.5;
    st.pops = [];
    st.confetti = [];

    if (mode === 'sumo') {
      const cx = W * 0.5, cy = H * 0.52;
      const fighters = [
        {
          c: pC, player: true, x: cx - 70, y: cy, vx: 0, vy: 0, facing: 1,
          r: 28, mass: 1.0 + (pC.baseScore / 220), dashCd: 0, dashT: 0, stunT: 0, invulnT: 0.8, out: false, respawnT: 0, power: 1.0,
        },
        ...rivals.slice(0, 3).map((r, i) => {
          const ang = (i * 2.1) + 0.5;
          const diff = r.diff || 1;
          const massMul = clamp(0.74 + (diff - 0.76) * 1.0, 0.74, 1.28);
          return {
            c: r, player: false, x: cx + Math.cos(ang) * 95, y: cy + Math.sin(ang) * 70, vx: 0, vy: 0, facing: -1,
            r: Math.round(23 + (diff - 0.76) * 12), mass: (0.92 + (r.baseScore / 250)) * massMul,
            dashCd: 1.4 + i * 0.65, dashT: 0, stunT: 0, invulnT: 0.5, out: false, respawnT: 0,
            power: clamp(0.84 + (diff - 0.76) * 0.68, 0.84, 1.24),
          };
        }),
      ];
      st.sumo = { cx, cy, ringR: 168, fighters, pearls: [], pearlCd: 1.2, koCount: 0, ringOuts: 0 };
    } else if (mode === 'swarm') {
      const eggs = [];
      for (let i = 0; i < 6; i++) {
        eggs.push({ x: 90 + Math.random() * (W - 180), y: 74 + Math.random() * (H - 160), gold: i < 2, p: Math.random() * 6.28 });
      }
      const swarmRivals = rivals.slice(0, 3).map((r, i) => {
        const diff = r.diff || 1;
        return {
          c: r,
          x: i === 0 ? 110 : (i === 1 ? W - 110 : W * 0.5),
          y: i === 2 ? 95 : H * 0.52,
          vx: (i === 0 ? 1 : -1) * 140,
          vy: 0,
          facing: i === 0 ? 1 : -1,
          babies: diff >= 1.12 ? 4 : diff <= 0.88 ? 2 : 3,
          trail: [],
          invulnT: 0.6,
          spd: 148 + (diff - 0.76) * 175,
        };
      });
      const moodTier = st.mood?.tier || 'normal';
      const hazards = [{ x: W * 0.25, y: 120, vx: moodTier === 'easy' ? 78 : 102, vy: moodTier === 'easy' ? 68 : 88, r: 19, p: 0.5 }];
      if (moodTier === 'hard') hazards.push({ x: W * 0.75, y: H - 130, vx: -108, vy: -90, r: 19, p: 2.1 });
      st.swarm = {
        x: W * 0.5, y: H * 0.62, vx: 0, vy: 0, facing: 1, invulnT: 0.8,
        trail: [], babies: 2, maxBabies: 2, cuts: 0, eggs, rivals: swarmRivals, hazards, collected: 0,
      };
    } else if (mode === 'race') {
      const laneY = [108, 174, 240, 306];
      const racers = st.contestants.map((c, idx) => ({
        c, player: c.player,
        lane: c.player ? 1 : (idx % 4),
        y: laneY[c.player ? 1 : (idx % 4)],
        dist: 0,
        speed: 130 + (c.baseScore * 0.50) + (c.player ? 0 : ((c.diff || 1) - 1) * 20),
        boostT: 0,
        stunT: 0,
      }));
      st.race = {
        laneY, racers, finishDist: 2700, obstacles: [], spawnCd: 0.45, finishedRank: 0,
      };
    } else {
      // spotlight: competitive Spotlight Showdown against 3 rival NPCs with varied real personalities!
      const spotRivals = rivals.slice(0, 3).map((r, i) => {
        const diff = r.diff || 1;
        return {
          c: r,
          x: 140 + i * 220,
          y: 120 + (i % 2) * 130,
          vx: 0, vy: 0, facing: 1, stunT: 0,
          spd: 148 + (diff - 0.76) * 185,
          massMul: clamp(0.72 + (diff - 0.76) * 1.05, 0.72, 1.30),
          shoveCd: 1.8 + Math.random() * 1.6,
        };
      });
      st.spot = {
        x: W * 0.5, y: H * 0.52, vx: 0, vy: 0, facing: 1, shoveCd: 0, wobbleT: 0,
        sx: W * 0.5, sy: H * 0.48, sr: 76,
        combo: 0, inLightSec: 0, hearts: [], heartCd: 0.2,
        poseOpen: false, poseT: 0, poseNext: 2.0, poseHits: 0, shoves: 0,
        rivals: spotRivals,
      };
    }
  }

  // ==================== CONTROLS & UI ====================
  function updateControls() {
    if (!st) return;
    const titleEl = document.getElementById('festTitle');
    const subEl = document.getElementById('festSub');
    const actBtn = document.getElementById('festActionBtn');
    const skipBtn = document.getElementById('festSkipBtn');
    const closeBtn = document.getElementById('festCloseBtn');
    const statusEl = document.getElementById('festStatus');

    const names = {
      sumo: '🤼 ĐẤU TRƯỜNG SUMO VÒNG TRÒN',
      swarm: '🐍 TRANH TRỨNG & CẮN ĐUÔI ĐỐI THỦ',
      race: '🏁 ĐUA 4 LÀN NÉ ĐÁ NGẦM',
      spotlight: '👑 TRANH ĐÈN SPOTLIGHT SHOW DIỄN',
    };
    const hints = {
      sumo: 'Rê chuột / chạm lái cá · Click / Space để LAO HÚC đẩy đối thủ văng khỏi vòng!',
      swarm: 'Lái cá tranh Trứng Vàng kéo đàn con dài · Đâm cắt ngang ĐUÔI đối thủ để cướp trứng!',
      race: 'Chạm làn hoặc nhấn ↑ / ↓ (W / S) để đổi làn ăn Dòng Chảy Xanh & né Đá Ngầm!',
      spotlight: 'Lái cá tranh vùng đèn vàng với đối thủ NPC · Click / Space hất văng đối thủ chiếm trọn Show!',
    };

    if (titleEl) titleEl.textContent = `${st.contest.icon} ${st.contest.name} — ${names[st.gameMode]}`;
    const moodTag = st.mood?.label ? `${st.mood.label} · ` : '';
    if (subEl) subEl.textContent = st.stage === 'podium'
      ? '🏆 LỄ TRAO GIẢI & PHÁO HOA ĐẠI DƯƠNG'
      : moodTag + hints[st.gameMode];

    if (actBtn) {
      if (st.stage === 'play' && st.gameMode === 'sumo') {
        actBtn.style.display = '';
        actBtn.disabled = false;
        actBtn.className = 'hf-btn hf-btn-red';
        actBtn.textContent = '💥 LAO HÚC SUMO! (Click / Space)';
      } else if (st.stage === 'play' && st.gameMode === 'race') {
        actBtn.style.display = '';
        actBtn.disabled = false;
        actBtn.className = 'hf-btn hf-btn-blue';
        actBtn.textContent = '↕️ ĐỔI LÀN NHANH (↑ / ↓ hoặc Chạm làn)';
      } else {
        actBtn.style.display = 'none';
      }
    }
    if (skipBtn) skipBtn.style.display = st.stage === 'play' ? '' : 'none';
    if (closeBtn) closeBtn.style.display = st.stage === 'podium' ? '' : 'none';
    if (statusEl) {
      if (st.stage === 'play') {
        const left = Math.max(0, PLAY_DUR - st.playT).toFixed(1);
        const sign = st.bonus >= 0 ? '+' : '';
        statusEl.textContent = `⏱️ ${left}s · Điểm kỹ năng: ${sign}${Math.round(st.bonus)}đ`;
      } else if (st.result) {
        statusEl.textContent = `🏅 Hạng #${st.result.rank}/6 · +${st.result.prize} xu` + (st.result.perkLabel ? ` · ${st.result.perkLabel}` : '');
      }
    }
  }

  function triggerSumoDash() {
    if (!st || st.stage !== 'play' || st.gameMode !== 'sumo') return;
    const p = st.sumo.fighters[0];
    if (!p || p.out || p.stunT > 0 || p.dashCd > 0) return;
    const dx = st.ptrX - p.x, dy = st.ptrY - p.y;
    const d = Math.hypot(dx, dy) || 1;
    const spd = 430 * p.power;
    p.vx = (dx / d) * spd;
    p.vy = (dy / d) * spd;
    p.dashT = 0.28;
    p.dashCd = 1.1;
    p.facing = p.vx >= 0 ? 1 : -1;
    if (typeof soundEffect === 'function') soundEffect('splash');
    addPop(p.x, p.y - 26, '💥 HÚC!', '#fde047');
  }

  function shiftRaceLane(delta) {
    if (!st || st.stage !== 'play' || st.gameMode !== 'race') return;
    const p = st.race.racers.find(r => r.player);
    if (!p) return;
    p.lane = clamp(p.lane + delta, 0, 3);
    if (typeof soundEffect === 'function') soundEffect('ui');
  }

  function handleAction() {
    if (!st || st.stage !== 'play') return;
    if (st.gameMode === 'sumo') triggerSumoDash();
    else if (st.gameMode === 'race') {
      const p = st.race.racers.find(r => r.player);
      if (p) p.lane = (p.lane + 1) % 4;
    } else if (st.gameMode === 'spotlight' && st.spot && st.spot.shoveCd <= 0) {
      const sp = st.spot;
      sp.shoveCd = 1.0;
      let hitAny = false;
      for (const r of sp.rivals) {
        const dx = r.x - sp.x, dy = r.y - sp.y, d = Math.hypot(dx, dy) || 1;
        if (d < 135) {
          const pushScale = 1 / Math.max(0.72, r.massMul || 1);
          r.vx = (dx / d) * 360 * pushScale; r.vy = (dy / d) * 320 * pushScale;
          r.stunT = clamp(0.78 * pushScale, 0.52, 1.05);
          r.c.liveDelta = (r.c.liveDelta || 0) - 0.8;
          hitAny = true; sp.shoves++; st.bonus += 2.0;
          addPop(r.x, r.y - 24, `💥 HẤT VĂNG ${r.c.name}! (+2đ)`, '#fde047');
        }
      }
      if (hitAny) { st.shake = 5; if (typeof soundEffect === 'function') soundEffect('splash'); }
    }
  }

  function bindCanvasInputs(cv) {
    if (canvasBound || !cv) return;
    canvasBound = true;
    const toLocal = (e) => {
      const rect = cv.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * W,
        y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * H,
      };
    };
    cv.addEventListener('pointermove', (e) => {
      if (!st || st.stage !== 'play') return;
      const pt = toLocal(e);
      st.ptrX = clamp(pt.x, 12, W - 12);
      st.ptrY = clamp(pt.y, 12, H - 12);
    });
    cv.addEventListener('pointerdown', (e) => {
      if (!st || st.stage !== 'play') return;
      try { cv.setPointerCapture?.(e.pointerId); } catch {}
      const pt = toLocal(e);
      st.ptrX = clamp(pt.x, 12, W - 12);
      st.ptrY = clamp(pt.y, 12, H - 12);
      if (st.gameMode === 'sumo') {
        triggerSumoDash();
      } else if (st.gameMode === 'spotlight') {
        handleAction();
      } else if (st.gameMode === 'race') {
        // Click/tap directly picks the closest lane
        let bestL = 0, bestD = 9999;
        st.race.laneY.forEach((ly, idx) => {
          const d = Math.abs(pt.y - ly);
          if (d < bestD) { bestD = d; bestL = idx; }
        });
        const p = st.race.racers.find(r => r.player);
        if (p) p.lane = bestL;
      }
    });
  }

  // ==================== SETTLE & PODIUM ====================
  function finishMatch(skipped = false) {
    if (!st || st.committed) return;
    st.committed = true;
    st.stage = 'podium';

    const pC = st.contestants.find(c => c.player);
    let finalBonus = skipped && st.gameMode === 'race' ? 0 : clamp(Math.round(st.bonus), -10, 26);

    if (!skipped && st.gameMode === 'race' && st.race) {
      const sorted = [...st.race.racers].sort((a, b) => b.dist - a.dist);
      const rIdx = sorted.findIndex(r => r.player);
      // Race finish position directly adds major bonus
      finalBonus = clamp(finalBonus + ([18, 10, 4, -2, -6, -10][rIdx] ?? 0), -12, 26);
    }

    if (pC) pC.roundScore = clamp(Math.round(pC.baseScore + finalBonus), 1, 100);
    for (const c of st.contestants) {
      if (!c.player) {
        const live = clamp(Math.round(c.liveDelta || 0), -8, 12);
        c.roundScore = clamp(Math.round(c.baseScore + live + (Math.random() - 0.5) * 4), 1, 95);
      }
    }
    st.ordered = [...st.contestants].sort((a, b) => b.roundScore - a.roundScore);
    const rank = st.ordered.findIndex(c => c.player) + 1;
    const finalRanking = st.ordered.map(c => ({ name: c.name, score: c.roundScore, player: !!c.player }));
    try {
      st.result = st.onComplete ? st.onComplete(finalRanking) : { rank, prize: 0 };
    } catch (err) {
      console.error('Festival settle error:', err);
      st.result = { rank, prize: 0 };
    }
    spawnFireworks(rank === 1 ? 65 : 32);
    if (typeof soundEffect === 'function') soundEffect(rank === 1 ? 'victory' : 'coin');
    updateControls();
  }

  function skipToPodium() {
    if (!st || st.stage === 'podium') return;
    finishMatch(true);
  }

  function close(confirmed = false) {
    if (st?.stage === 'play' && !confirmed) {
      const current = st;
      const leave = () => { if (st === current) close(true); };
      const msg = 'Thoát bây giờ sẽ mất phí đăng ký và lượt thi hôm nay, không có kết quả.';
      if (typeof window.hfConfirm === 'function') window.hfConfirm(msg, leave, {title:'Rời lễ hội?', okText:'Thoát và mất lượt', cancelText:'Chơi tiếp', danger:true});
      else if (window.confirm(msg)) leave();
      return;
    }
    stopMusic();
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    const afterClose = st?.onClose || null;
    st = null;
    const dlg = document.getElementById('festivalStageModal');
    if (dlg && dlg.open) dlg.close();
    if (typeof afterClose === 'function') { try { afterClose(); } catch {} }
  }

  // ==================== UPDATE PER MODE ====================
  function updateSumo(dt) {
    const s = st.sumo;
    // Arena shrinks gradually over time
    s.ringR = Math.max(108, 168 - st.playT * 2.8);
    s.pearlCd -= dt;
    if (s.pearlCd <= 0 && s.pearls.length < 3) {
      s.pearlCd = 2.6;
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.random() * (s.ringR - 36);
      s.pearls.push({ x: s.cx + Math.cos(ang) * rad, y: s.cy + Math.sin(ang) * rad, p: Math.random() * 6.28 });
    }

    for (const f of s.fighters) {
      if (f.out) {
        f.respawnT -= dt;
        if (f.respawnT <= 0) {
          f.out = false;
          f.x = s.cx + (Math.random() - 0.5) * 50;
          f.y = s.cy + (Math.random() - 0.5) * 50;
          f.vx = 0; f.vy = 0; f.stunT = 0; f.invulnT = 1.2;
        }
        continue;
      }
      if (f.dashCd > 0) f.dashCd = Math.max(0, f.dashCd - dt);
      if (f.dashT > 0) f.dashT = Math.max(0, f.dashT - dt);
      if (f.stunT > 0) f.stunT = Math.max(0, f.stunT - dt);
      if (f.invulnT > 0) f.invulnT = Math.max(0, f.invulnT - dt);

      if (f.stunT <= 0 && f.dashT <= 0) {
        if (f.player) {
          const dx = st.ptrX - f.x, dy = st.ptrY - f.y;
          const d = Math.hypot(dx, dy);
          if (d > 8) {
            const spd = Math.min(230, d * 3.4);
            f.vx += ((dx / d) * spd - f.vx) * Math.min(1, 7.5 * dt);
            f.vy += ((dy / d) * spd - f.vy) * Math.min(1, 7.5 * dt);
          } else {
            f.vx *= 0.88; f.vy *= 0.88;
          }
        } else {
          // NPC AI: stay inside ring, chase pearls or ram nearest opponent
          const toCenterD = Math.hypot(s.cx - f.x, s.cy - f.y);
          let tx = s.cx, ty = s.cy;
          if (toCenterD > s.ringR * 0.72) {
            tx = s.cx; ty = s.cy;
          } else {
            let target = s.fighters.find(o => o !== f && !o.out);
            let bestD = 9999;
            for (const o of s.fighters) {
              if (o === f || o.out) continue;
              const d = Math.hypot(o.x - f.x, o.y - f.y);
              if (d < bestD) { bestD = d; target = o; }
            }
            if (target) {
              tx = target.x; ty = target.y;
              const diff = f.c.diff || 1, aggro = f.c.aggro || 0.5;
              const dashChance = 0.015 + aggro * 0.055;
              if (bestD < 135 && f.dashCd <= 0 && Math.random() < dashChance) {
                const dx = tx - f.x, dy = ty - f.y, dd = Math.hypot(dx, dy) || 1;
                const dSpd = 325 * clamp(0.84 + (diff - 0.76) * 0.6, 0.84, 1.22);
                f.vx = (dx / dd) * dSpd; f.vy = (dy / dd) * dSpd;
                f.dashT = 0.24; f.dashCd = clamp(2.8 - aggro * 1.1 + Math.random() * 0.9, 1.5, 3.6);
              }
            }
          }
          const dx = tx - f.x, dy = ty - f.y, dd = Math.hypot(dx, dy) || 1;
          const moveSpd = 128 + ((f.c.diff || 1) - 0.76) * 95;
          f.vx += ((dx / dd) * moveSpd - f.vx) * Math.min(1, 3.6 * dt);
          f.vy += ((dy / dd) * moveSpd - f.vy) * Math.min(1, 3.6 * dt);
        }
      } else {
        // Friction during stun / dash
        const fric = f.dashT > 0 ? 0.965 : 0.93;
        f.vx *= Math.pow(fric, dt * 60);
        f.vy *= Math.pow(fric, dt * 60);
      }

      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (Math.abs(f.vx) > 12) f.facing = f.vx >= 0 ? 1 : -1;

      // Collect Power Pearls
      for (let i = s.pearls.length - 1; i >= 0; i--) {
        const pr = s.pearls[i];
        if (Math.hypot(f.x - pr.x, f.y - pr.y) < f.r + 14) {
          s.pearls.splice(i, 1);
          f.power = Math.min(1.45, f.power + 0.14);
          f.r = Math.min(36, f.r + 2.2);
          if (f.player) {
            st.bonus += 2.5;
            addPop(f.x, f.y - 26, '⚡ +LỰC HÚC! (+2.5đ)', '#fde047');
            if (typeof soundEffect === 'function') soundEffect('coin');
          }
        }
      }

      // Check Ring-Out
      const distOut = Math.hypot(f.x - s.cx, f.y - s.cy);
      if (distOut > s.ringR + 8) {
        f.out = true;
        f.respawnT = f.player ? 1.5 : 2.6;
        if (f.player) {
          s.ringOuts++;
          st.bonus -= 4;
          st.shake = 7;
          addPop(f.x, f.y - 20, '💦 RƠI VÒNG! (-4đ)', '#f87171');
          if (typeof soundEffect === 'function') soundEffect('alert');
        } else {
          s.koCount++;
          st.bonus += 7.5;
          st.shake = 8;
          spawnFireworks(20, f.x, f.y);
          addPop(f.x, f.y - 20, `🏆 HÚC VĂNG ${f.c.name}! (+7.5đ)`, '#4ade80');
          if (typeof soundEffect === 'function') soundEffect('victory');
        }
      }
    }

    // Fighter-vs-Fighter collisions (Knockback & Stun!)
    for (let i = 0; i < s.fighters.length; i++) {
      const a = s.fighters[i];
      if (a.out) continue;
      for (let j = i + 1; j < s.fighters.length; j++) {
        const b = s.fighters[j];
        if (b.out) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1;
        const minD = a.r + b.r - 4;
        if (d < minD) {
          const nx = dx / d, ny = dy / d;
          const overlap = (minD - d) * 0.55;
          a.x -= nx * overlap; a.y -= ny * overlap;
          b.x += nx * overlap; b.y += ny * overlap;

          const aDash = a.dashT > 0 ? 1.85 : 1.0;
          const bDash = b.dashT > 0 ? 1.85 : 1.0;
          const kbToB = 220 * aDash * a.power / Math.max(0.8, b.mass);
          const kbToA = 220 * bDash * b.power / Math.max(0.8, a.mass);

          if (b.invulnT <= 0) {
            b.vx += nx * kbToB; b.vy += ny * kbToB;
            if (a.dashT > 0) {
              b.stunT = Math.max(b.stunT, 0.72);
              st.shake = 6;
              if (a.player) { st.bonus += 1.5; addPop(b.x, b.y - 28, '⚡ CHOÁNG!', '#facc15'); }
            }
          }
          if (a.invulnT <= 0) {
            a.vx -= nx * kbToA; a.vy -= ny * kbToA;
            if (b.dashT > 0) {
              a.stunT = Math.max(a.stunT, 0.6);
              st.shake = 5;
            }
          }
          if (typeof soundEffect === 'function') soundEffect('splash');
        }
      }
    }
  }

  function updateSwarm(dt) {
    const sw = st.swarm;
    if (sw.invulnT > 0) sw.invulnT = Math.max(0, sw.invulnT - dt);

    // Steer player fish toward pointer
    const dx = st.ptrX - sw.x, dy = st.ptrY - sw.y;
    const d = Math.hypot(dx, dy);
    if (d > 6) {
      const spd = Math.min(275, d * 4.2);
      sw.vx += ((dx / d) * spd - sw.vx) * Math.min(1, 9.5 * dt);
      sw.vy += ((dy / d) * spd - sw.vy) * Math.min(1, 9.5 * dt);
    } else {
      sw.vx *= 0.86; sw.vy *= 0.86;
    }
    sw.x = clamp(sw.x + sw.vx * dt, 36, W - 36);
    sw.y = clamp(sw.y + sw.vy * dt, 58, H - 84);
    if (Math.abs(sw.vx) > 10) sw.facing = sw.vx >= 0 ? 1 : -1;

    sw.trail.unshift({ x: sw.x, y: sw.y, facing: sw.facing });
    const maxTrail = Math.max(20, (sw.babies + 2) * 10);
    if (sw.trail.length > maxTrail) sw.trail.length = maxTrail;

    // Rival NPC snakes competing for eggs & hunting tails!
    for (const r of sw.rivals) {
      if (r.invulnT > 0) r.invulnT = Math.max(0, r.invulnT - dt);
      const aggro = r.c.aggro || 0.5, diff = r.c.diff || 1;
      // Pick closest egg or ambush player's tail based on rival aggression!
      let tx = W * 0.5, ty = H * 0.5, bestD = 9999;
      for (const e of sw.eggs) {
        const de = Math.hypot(e.x - r.x, e.y - r.y) * (e.gold ? 0.78 : 1.0);
        if (de < bestD) { bestD = de; tx = e.x; ty = e.y; }
      }
      if (sw.babies >= 2 && sw.trail.length > 20 && Math.random() < (0.14 + aggro * 0.52)) {
        const tp = sw.trail[Math.min(sw.trail.length - 1, Math.max(8, sw.babies * 6))];
        if (tp && Math.hypot(tp.x - r.x, tp.y - r.y) < bestD * (1.05 + aggro * 0.45)) { tx = tp.x; ty = tp.y; }
      }
      const rdx = tx - r.x, rdy = ty - r.y, rd = Math.hypot(rdx, rdy) || 1;
      const rSpd = r.spd || 180;
      r.vx += ((rdx / rd) * rSpd - r.vx) * Math.min(1, (3.4 + aggro * 1.6) * dt);
      r.vy += ((rdy / rd) * rSpd - r.vy) * Math.min(1, (3.4 + aggro * 1.6) * dt);
      r.x = clamp(r.x + r.vx * dt, 38, W - 38);
      r.y = clamp(r.y + r.vy * dt, 58, H - 84);
      if (Math.abs(r.vx) > 10) r.facing = r.vx >= 0 ? 1 : -1;

      r.trail.unshift({ x: r.x, y: r.y, facing: r.facing });
      const rMaxT = Math.max(16, (r.babies + 2) * 10);
      if (r.trail.length > rMaxT) r.trail.length = rMaxT;

      // Player head cuts Rival's baby tail -> turns their babies into Golden Eggs!
      if (r.invulnT <= 0 && r.babies > 0) {
        for (let b = 1; b <= r.babies; b++) {
          const pt = r.trail[Math.min(r.trail.length - 1, b * 8)];
          if (pt && Math.hypot(sw.x - pt.x, sw.y - pt.y) < 30) {
            const cut = Math.min(r.babies, 3);
            r.babies -= cut;
            r.invulnT = diff < 0.92 ? 1.0 : 1.5;
            sw.cuts++;
            st.bonus += 4.5;
            r.c.liveDelta = (r.c.liveDelta || 0) - 2.5;
            st.shake = 6;
            for (let k = 0; k < cut; k++) {
              sw.eggs.push({ x: clamp(pt.x + (Math.random() - 0.5) * 48, 60, W - 60), y: clamp(pt.y + (Math.random() - 0.5) * 42, 70, H - 90), gold: true, p: Math.random() * 6 });
            }
            addPop(pt.x, pt.y - 24, `✂️ CẮT ĐUÔI ${r.c.name}! (+4.5đ)`, '#fde047');
            if (typeof soundEffect === 'function') soundEffect('victory');
            break;
          }
        }
      }

      // Rival head bites Player's tail!
      if (sw.invulnT <= 0 && sw.babies > 0) {
        for (let b = 1; b <= sw.babies; b++) {
          const pt = sw.trail[Math.min(sw.trail.length - 1, b * 8)];
          if (pt && Math.hypot(r.x - pt.x, r.y - pt.y) < (diff >= 1.12 ? 30 : 25)) {
            const biteMax = diff >= 1.12 ? 3 : 2;
            const lost = Math.min(sw.babies, biteMax);
            sw.babies -= lost;
            sw.invulnT = 1.3;
            st.bonus -= diff >= 1.12 ? 3.2 : 2.2;
            r.c.liveDelta = (r.c.liveDelta || 0) + 2.8;
            st.shake = 6;
            addPop(pt.x, pt.y - 22, `💥 ${r.c.name} CẮN ĐUÔI! -${lost} con`, '#fb7185');
            if (typeof soundEffect === 'function') soundEffect('alert');
            break;
          }
        }
      }
    }

    // Collect Golden Eggs (Player & Rivals compete!)
    for (let i = sw.eggs.length - 1; i >= 0; i--) {
      const e = sw.eggs[i];
      e.p += dt * 4;
      let eaten = false;
      if (Math.hypot(sw.x - e.x, sw.y - e.y) < 34) {
        eaten = true;
        sw.collected++;
        sw.babies = Math.min(16, sw.babies + (e.gold ? 2 : 1));
        sw.maxBabies = Math.max(sw.maxBabies, sw.babies);
        const pts = e.gold ? 3.0 : 1.6;
        st.bonus += pts;
        addPop(e.x, e.y - 20, e.gold ? `🌟 TRỨNG VÀNG! (+${pts}đ)` : `+1 Cá Con (+${pts}đ)`, e.gold ? '#fde047' : '#6ee7b7');
        if (typeof soundEffect === 'function') soundEffect('coin');
      } else {
        for (const r of sw.rivals) {
          if (Math.hypot(r.x - e.x, r.y - e.y) < 30) {
            eaten = true;
            r.babies = Math.min(11, r.babies + (e.gold ? 2 : 1));
            r.c.liveDelta = (r.c.liveDelta || 0) + (e.gold ? 2.0 : 1.0);
            break;
          }
        }
      }
      if (eaten) {
        sw.eggs.splice(i, 1);
        if (sw.eggs.length < 6) {
          let nx = 80 + Math.random() * (W - 160), ny = 75 + Math.random() * (H - 165);
          if (Math.hypot(nx - sw.x, ny - sw.y) < 120) nx = W - nx;
          sw.eggs.push({ x: nx, y: ny, gold: Math.random() < 0.30, p: Math.random() * 6.28 });
        }
      }
    }

    // Move Jellyfish hazard
    for (const h of sw.hazards) {
      h.p += dt * 3.8;
      h.x += h.vx * dt; h.y += h.vy * dt;
      if (h.x < 40 || h.x > W - 40) h.vx *= -1;
      if (h.y < 64 || h.y > H - 90) h.vy *= -1;
      if (sw.invulnT <= 0 && Math.hypot(sw.x - h.x, sw.y - h.y) < 34) {
        sw.invulnT = 1.2; st.shake = 6;
        const lost = Math.min(sw.babies, 2); sw.babies -= lost; st.bonus -= 2.5;
        addPop(sw.x, sw.y - 24, `🪼 SỨA CHÍCH! (-2.5đ)`, '#fb7185');
        if (typeof soundEffect === 'function') soundEffect('alert');
      }
    }
  }

  function updateRace(dt) {
    const rc = st.race;
    const p = rc.racers.find(r => r.player);

    rc.spawnCd -= dt;
    if (rc.spawnCd <= 0) {
      rc.spawnCd = 0.62 + Math.random() * 0.35;
      const lane = Math.floor(Math.random() * 4);
      const isBoost = Math.random() < 0.45;
      rc.obstacles.push({
        lane,
        dist: p.dist + 560 + Math.random() * 140,
        kind: isBoost ? 'boost' : 'rock',
        hit: false,
      });
    }

    for (const r of rc.racers) {
      const targetY = rc.laneY[r.lane];
      r.y += (targetY - r.y) * Math.min(1, 14 * dt);
      if (r.boostT > 0) r.boostT = Math.max(0, r.boostT - dt);
      if (r.stunT > 0) r.stunT = Math.max(0, r.stunT - dt);

      if (!r.player && Math.random() < 0.015) {
        r.lane = clamp(r.lane + (Math.random() < 0.5 ? -1 : 1), 0, 3);
      }

      const mult = r.stunT > 0 ? 0.38 : (r.boostT > 0 ? 1.52 : 1.0);
      r.dist += r.speed * mult * dt;
    }

    // Check player obstacle interactions
    for (let i = rc.obstacles.length - 1; i >= 0; i--) {
      const ob = rc.obstacles[i];
      const relX = 165 + (ob.dist - p.dist);
      if (relX < -80) { rc.obstacles.splice(i, 1); continue; }
      if (!ob.hit && ob.lane === p.lane && Math.abs(ob.dist - p.dist) < 34) {
        ob.hit = true;
        if (ob.kind === 'boost') {
          p.boostT = 1.35;
          st.bonus += 2.5;
          addPop(185, p.y - 26, '🌊 BỨT TỐC! (+2.5đ)', '#38bdf8');
          if (typeof soundEffect === 'function') soundEffect('coin');
        } else {
          p.stunT = 0.75;
          st.bonus -= 2.5;
          st.shake = 6;
          addPop(185, p.y - 26, '🪨 VẤP ĐÁ! (-2.5đ)', '#fb7185');
          if (typeof soundEffect === 'function') soundEffect('alert');
        }
      }
    }

    if (p.dist >= rc.finishDist) {
      finishMatch();
    }
  }

  function updateSpotlight(dt) {
    const sp = st.spot;
    if (sp.shoveCd > 0) sp.shoveCd = Math.max(0, sp.shoveCd - dt);
    if (sp.wobbleT > 0) sp.wobbleT = Math.max(0, sp.wobbleT - dt);
    const t = st.playT;
    sp.sx = W * 0.5 + Math.sin(t * 0.85) * 235 + Math.cos(t * 1.45) * 45;
    sp.sy = H * 0.45 + Math.sin(t * 1.7) * 86;

    // Steer player fish toward pointer (briefly reduced control if knocked by a tough rival)
    if (sp.wobbleT <= 0) {
      const dx = st.ptrX - sp.x, dy = st.ptrY - sp.y;
      const d = Math.hypot(dx, dy);
      if (d > 5) {
        const spd = Math.min(285, d * 4.3);
        sp.vx += ((dx / d) * spd - sp.vx) * Math.min(1, 9.5 * dt);
        sp.vy += ((dy / d) * spd - sp.vy) * Math.min(1, 9.5 * dt);
      } else {
        sp.vx *= 0.86; sp.vy *= 0.86;
      }
    } else {
      sp.vx *= Math.pow(0.92, dt * 60); sp.vy *= Math.pow(0.92, dt * 60);
    }
    sp.x = clamp(sp.x + sp.vx * dt, 40, W - 40);
    sp.y = clamp(sp.y + sp.vy * dt, 62, H - 84);
    if (Math.abs(sp.vx) > 10) sp.facing = sp.vx >= 0 ? 1 : -1;

    // 3 Rival NPCs actively competing for the Spotlight — weak push easily, strong counter-shove!
    let rivalInLight = 0;
    for (const r of sp.rivals) {
      if (r.shoveCd > 0) r.shoveCd = Math.max(0, r.shoveCd - dt);
      const rSpd = r.spd || 180, mMul = r.massMul || 1, aggro = r.c.aggro || 0.5, diff = r.c.diff || 1;
      if (r.stunT > 0) {
        r.stunT = Math.max(0, r.stunT - dt);
        r.vx *= Math.pow(0.92, dt * 60); r.vy *= Math.pow(0.92, dt * 60);
      } else {
        const rdx = sp.sx - r.x, rdy = sp.sy - r.y, rd = Math.hypot(rdx, rdy) || 1;
        r.vx += ((rdx / rd) * rSpd - r.vx) * Math.min(1, (3.2 + aggro * 1.4) * dt);
        r.vy += ((rdy / rd) * rSpd - r.vy) * Math.min(1, (3.2 + aggro * 1.4) * dt);
      }
      r.x = clamp(r.x + r.vx * dt, 40, W - 40);
      r.y = clamp(r.y + r.vy * dt, 62, H - 84);
      if (Math.abs(r.vx) > 10) r.facing = r.vx >= 0 ? 1 : -1;

      // Body bump between player & rival scaled by rival mass/strength
      const bdx = r.x - sp.x, bdy = r.y - sp.y, bd = Math.hypot(bdx, bdy) || 1;
      if (bd < 46) {
        const nx = bdx / bd, ny = bdy / bd;
        const rBounce = 180 / mMul, pBounce = 62 * mMul;
        r.vx += nx * rBounce; r.vy += ny * rBounce;
        sp.vx -= nx * pBounce; sp.vy -= ny * pBounce;
      }

      // Strong/aggressive NPC counter-shoves player out of the Spotlight!
      if (r.stunT <= 0 && r.shoveCd <= 0 && aggro >= 0.45 && bd < 105 && Math.hypot(r.x - sp.sx, r.y - sp.sy) < sp.sr + 45) {
        r.shoveCd = clamp(3.6 - aggro * 1.4 + Math.random() * 1.1, 2.0, 4.2);
        const nx = -bdx / bd, ny = -bdy / bd;
        sp.vx += nx * 245 * diff;
        sp.vy += ny * 225 * diff;
        sp.wobbleT = diff >= 1.12 ? 0.34 : 0.22;
        r.c.liveDelta = (r.c.liveDelta || 0) + 1.0;
        st.shake = 5;
        addPop(sp.x, sp.y - 26, `💢 ${r.c.name} HÚC BẬT!`, '#fb7185');
        if (typeof soundEffect === 'function') soundEffect('splash');
      }

      if (Math.hypot(r.x - sp.sx, r.y - sp.sy) <= sp.sr) {
        rivalInLight++;
        r.c.liveDelta = (r.c.liveDelta || 0) + 0.35 * diff * dt;
      }
    }

    const inLight = Math.hypot(sp.x - sp.sx, sp.y - sp.sy) <= sp.sr;
    if (inLight) {
      // Solo Spotlight gives full 1.35x glory; sharing with rivals splits attention!
      const shareMul = rivalInLight === 0 ? 1.35 : (1 / (1 + rivalInLight * 0.45));
      sp.inLightSec += dt;
      sp.combo = Math.min(100, sp.combo + 24 * shareMul * dt);
      st.bonus += 1.15 * shareMul * dt;
      sp.heartCd -= dt;
      if (sp.heartCd <= 0) {
        sp.heartCd = 0.24;
        sp.hearts.push({
          x: sp.x + (Math.random() - 0.5) * 34,
          y: sp.y - 14,
          vy: -45 - Math.random() * 35,
          glyph: rivalInLight === 0 ? '👑' : (Math.random() < 0.5 ? '❤️' : '⭐'),
          life: 1.0,
        });
      }
    } else {
      sp.combo = Math.max(0, sp.combo - 30 * dt);
    }

    // Pose Flash window inside Spotlight center — rivals can steal it if closer!
    sp.poseNext -= dt;
    if (!sp.poseOpen && sp.poseNext <= 0) {
      sp.poseOpen = true;
      sp.poseT = 1.35;
    }
    if (sp.poseOpen) {
      sp.poseT -= dt;
      if (Math.hypot(sp.x - sp.sx, sp.y - sp.sy) < 36) {
        sp.poseOpen = false;
        sp.poseNext = 2.4 + Math.random() * 0.9;
        sp.poseHits++;
        st.bonus += 4.5;
        st.flashAlpha = 0.55;
        spawnFireworks(20, sp.x, sp.y);
        addPop(sp.x, sp.y - 30, '📸 CHIẾM SPOTLIGHT! (+4.5đ)', '#fde047');
        if (typeof soundEffect === 'function') soundEffect('victory');
      } else {
        const thief = sp.rivals.find(r => r.stunT <= 0 && Math.hypot(r.x - sp.sx, r.y - sp.sy) < 28);
        if (thief) {
          sp.poseOpen = false;
          sp.poseNext = 2.2 + Math.random() * 0.8;
          st.flashAlpha = 0.25;
          st.bonus -= 1.2;
          thief.c.liveDelta = (thief.c.liveDelta || 0) + 3.2;
          addPop(thief.x, thief.y - 28, `📸 ${thief.c.name} CƯỚP POSE! (+3.2đ)`, '#fb7185');
        } else if (sp.poseT <= 0) {
          sp.poseOpen = false;
          sp.poseNext = 2.0 + Math.random() * 0.8;
        }
      }
    }

    for (let i = sp.hearts.length - 1; i >= 0; i--) {
      const h = sp.hearts[i];
      h.y += h.vy * dt;
      h.life -= dt;
      if (h.life <= 0) sp.hearts.splice(i, 1);
    }
  }

  // ==================== RENDER ====================
  function drawStage(dt) {
    const cv = document.getElementById('festivalCanvas');
    if (!cv || !st) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    st.t += dt;
    if (st.flashAlpha > 0) st.flashAlpha = Math.max(0, st.flashAlpha - dt * 2.4);
    if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 22);

    if (st.stage === 'play') {
      st.playT += dt;
      if (st.gameMode === 'sumo') updateSumo(dt);
      else if (st.gameMode === 'swarm') updateSwarm(dt);
      else if (st.gameMode === 'race') updateRace(dt);
      else updateSpotlight(dt);

      updateControls();
      if (st.playT >= PLAY_DUR) {
        finishMatch();
      }
    }

    ctx.save();
    if (st.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * st.shake * 1.4, (Math.random() - 0.5) * st.shake * 1.4);
    }

    // Ocean backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#072a4f');
    bg.addColorStop(0.55, '#0b3d6d');
    bg.addColorStop(1, '#071b33');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle rising bubbles
    ctx.fillStyle = 'rgba(186,230,253,0.14)';
    for (let i = 0; i < 14; i++) {
      const bx = (i * 61 + st.t * 14) % W;
      const by = H - ((st.t * 32 + i * 37) % H);
      ctx.beginPath(); ctx.arc(bx, by, 2 + (i % 3), 0, Math.PI * 2); ctx.fill();
    }

    const beat = Math.abs(Math.sin(st.t * 6.4));

    if (st.stage === 'podium') {
      // PODIUM VIEW
      const top3 = (st.ordered || []).slice(0, 3);
      const pX = [W * 0.5, W * 0.24, W * 0.76];
      const pH = [110, 80, 62];
      const cols = ['#f59e0b', '#94a3b8', '#b45309'];
      const medals = ['🥇 #1', '🥈 #2', '🥉 #3'];
      top3.forEach((c, idx) => {
        const px = pX[idx], ph = pH[idx], py = H - 72 - ph;
        ctx.fillStyle = cols[idx];
        ctx.fillRect(px - 62, py, 124, ph);
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 2;
        ctx.strokeRect(px - 62, py, 124, ph);
        drawFishSprite(ctx, c.speciesId, px, py - 34 - beat * 8, idx === 0 ? 74 : 60, 1, 0, c.player ? 'rgba(250,204,21,0.28)' : null);
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 14px system-ui,sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(medals[idx], px, py + 24);
        ctx.fillText(`${c.name} (${c.roundScore}đ)`, px, py + 45);
      });
    } else if (st.gameMode === 'sumo') {
      const s = st.sumo;
      // Outer abyss ring warning
      ctx.save();
      ctx.beginPath(); ctx.arc(s.cx, s.cy, s.ringR + 12, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(248,113,113,0.45)'; ctx.lineWidth = 6; ctx.setLineDash([12, 8]); ctx.stroke();
      ctx.setLineDash([]);
      // Main Sumo Arena floor
      const rg = ctx.createRadialGradient(s.cx, s.cy, 20, s.cx, s.cy, s.ringR);
      rg.addColorStop(0, 'rgba(56,189,248,0.26)');
      rg.addColorStop(0.75, 'rgba(14,116,144,0.34)');
      rg.addColorStop(1, 'rgba(239,68,68,0.35)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(s.cx, s.cy, s.ringR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4; ctx.stroke();

      // Power Pearls
      for (const pr of s.pearls) {
        pr.p += dt * 5;
        ctx.fillStyle = 'rgba(250,204,21,0.32)';
        ctx.beginPath(); ctx.arc(pr.x, pr.y, 16 + Math.sin(pr.p) * 3, 0, Math.PI * 2); ctx.fill();
        ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('⚡', pr.x, pr.y + 6);
      }

      // Fighters
      for (const f of s.fighters) {
        if (f.out) continue;
        const glow = f.player ? (f.dashT > 0 ? 'rgba(250,204,21,0.55)' : 'rgba(56,189,248,0.32)') : 'rgba(248,113,113,0.24)';
        drawFishSprite(ctx, f.c.speciesId, f.x, f.y, f.r * 2.05, f.facing, f.stunT > 0 ? Math.sin(st.t * 32) * 0.28 : 0, glow);
        if (f.stunT > 0) {
          ctx.fillStyle = '#fde047'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('✦ ⚡ ✦', f.x, f.y - f.r - 8);
        }
        ctx.fillStyle = f.player ? '#fde047' : ((f.c.diff || 1) >= 1.12 ? '#fca5a5' : (f.c.diff || 1) <= 0.88 ? '#86efac' : '#e2e8f0');
        ctx.font = 'bold 11px system-ui,sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(f.player ? f.c.name : `${f.c.tierIcon || ''} ${f.c.name}`, f.x, f.y + f.r + 14);
      }

      // Dash cooldown HUD
      const p = s.fighters[0];
      ctx.fillStyle = 'rgba(15,23,42,0.7)';
      ctx.fillRect(16, 14, 175, 28);
      ctx.fillStyle = p.dashCd <= 0 ? '#4ade80' : '#facc15';
      ctx.font = 'bold 12px system-ui,sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(p.dashCd <= 0 ? '💥 HÚC SẴN SÀNG! (Click)' : `⏳ Hồi Húc: ${p.dashCd.toFixed(1)}s`, 24, 33);
      ctx.fillStyle = '#fef08a'; ctx.textAlign = 'right';
      ctx.fillText(`🏆 Húc văng: ${s.koCount}`, W - 18, 32);
      ctx.restore();
    } else if (st.gameMode === 'swarm') {
      const sw = st.swarm;
      const pC = st.contestants.find(c => c.player);

      // Eggs
      for (const e of sw.eggs) {
        const bob = Math.sin(e.p) * 4;
        ctx.fillStyle = e.gold ? 'rgba(250,204,21,0.32)' : 'rgba(110,231,183,0.26)';
        ctx.beginPath(); ctx.arc(e.x, e.y + bob, e.gold ? 18 : 14, 0, Math.PI * 2); ctx.fill();
        ctx.font = e.gold ? '20px sans-serif' : '16px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(st.contest.id === 'gene' ? '🧬' : '🥚', e.x, e.y + bob + 6);
      }

      // Rival NPC snakes & their baby tails
      for (const r of sw.rivals) {
        for (let b = r.babies; b >= 1; b--) {
          const pt = r.trail[Math.min(r.trail.length - 1, b * 8)];
          if (pt) drawFishSprite(ctx, r.c.speciesId, pt.x, pt.y, 24, pt.facing, 0, 'rgba(248,113,113,0.22)');
        }
        drawFishSprite(ctx, r.c.speciesId, r.x, r.y, 46, r.facing, 0, 'rgba(244,63,94,0.28)');
        ctx.fillStyle = (r.c.diff || 1) >= 1.12 ? '#fca5a5' : (r.c.diff || 1) <= 0.88 ? '#86efac' : '#fda4af';
        ctx.font = 'bold 10px system-ui,sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(`${r.c.tierIcon || ''} ${r.c.name}`, r.x, r.y - 24);
      }

      // Baby fish chain following trail
      for (let b = sw.babies; b >= 1; b--) {
        const idx = Math.min(sw.trail.length - 1, b * 8);
        const pt = sw.trail[idx];
        if (!pt) continue;
        drawFishSprite(ctx, pC.speciesId, pt.x, pt.y, 26, pt.facing, 0, 'rgba(110,231,183,0.22)');
      }

      // Mother fish
      const blink = sw.invulnT > 0 && Math.floor(st.t * 16) % 2 === 0;
      if (!blink) drawFishSprite(ctx, pC.speciesId, sw.x, sw.y, 54, sw.facing, 0, 'rgba(250,204,21,0.30)');

      // Jellyfish hazards
      for (const h of sw.hazards) {
        ctx.fillStyle = 'rgba(244,63,94,0.26)';
        ctx.beginPath(); ctx.arc(h.x, h.y, h.r + 4 + Math.sin(h.p) * 2, 0, Math.PI * 2); ctx.fill();
        ctx.font = '24px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('🪼', h.x, h.y + 8);
      }

      ctx.fillStyle = '#fef08a'; ctx.font = 'bold 13px system-ui,sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(`🐍 Đàn con: ${sw.babies} · ✂️ Cắt đuôi NPC: ${sw.cuts}`, 18, 30);
    } else if (st.gameMode === 'race') {
      const rc = st.race;
      const p = rc.racers.find(r => r.player);

      // Draw 4 water lanes
      rc.laneY.forEach((ly, idx) => {
        ctx.fillStyle = idx % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.02)';
        ctx.fillRect(0, ly - 32, W, 64);
        ctx.strokeStyle = 'rgba(148,163,184,0.25)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, ly + 32); ctx.lineTo(W, ly + 32); ctx.stroke();
      });

      // Scrolling water speed lines
      const off = (p.dist * 0.9) % 90;
      ctx.strokeStyle = 'rgba(186,230,253,0.18)'; ctx.lineWidth = 2;
      for (let x = -off; x < W; x += 90) {
        ctx.beginPath(); ctx.moveTo(x, 76); ctx.lineTo(x + 26, 76); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + 30, 338); ctx.lineTo(x + 56, 338); ctx.stroke();
      }

      // Finish line if within view
      const finX = 165 + (rc.finishDist - p.dist);
      if (finX < W + 40) {
        for (let r = 0; r < 14; r++) {
          ctx.fillStyle = r % 2 === 0 ? '#ffffff' : '#0f172a';
          ctx.fillRect(finX, 76 + r * 19, 12, 19);
        }
      }

      // Obstacles & Boosts
      for (const ob of rc.obstacles) {
        if (ob.hit) continue;
        const ox = 165 + (ob.dist - p.dist);
        if (ox < -30 || ox > W + 30) continue;
        const oy = rc.laneY[ob.lane];
        if (ob.kind === 'boost') {
          ctx.fillStyle = 'rgba(56,189,248,0.34)';
          ctx.fillRect(ox - 24, oy - 16, 48, 32);
          ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#7dd3fc';
          ctx.fillText('🌊»', ox, oy + 6);
        } else {
          ctx.fillStyle = 'rgba(244,63,94,0.28)';
          ctx.beginPath(); ctx.arc(ox, oy, 20, 0, Math.PI * 2); ctx.fill();
          ctx.font = '22px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('🪨', ox, oy + 7);
        }
      }

      // Racers
      for (const r of rc.racers) {
        const rx = r.player ? 165 : clamp(165 + (r.dist - p.dist) * 0.65, 36, W - 44);
        const glow = r.player ? (r.boostT > 0 ? 'rgba(56,189,248,0.55)' : 'rgba(250,204,21,0.35)') : null;
        drawFishSprite(ctx, r.c.speciesId, rx, r.y, r.player ? 54 : 44, 1, r.stunT > 0 ? Math.sin(st.t * 30) * 0.3 : 0, glow);
        if (r.player) {
          ctx.fillStyle = '#fde047'; ctx.font = 'bold 11px system-ui,sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('BẠN', rx, r.y - 26);
        }
      }

      // Progress bar at top
      const pct = clamp(p.dist / rc.finishDist, 0, 1);
      ctx.fillStyle = 'rgba(15,23,42,0.75)'; ctx.fillRect(16, 14, W - 32, 16);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(16, 14, (W - 32) * pct, 16);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 11px system-ui,sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`🏁 Tiến độ đường đua: ${Math.round(pct * 100)}%`, W * 0.5, 26);
    } else {
      // SPOTLIGHT CATWALK
      const sp = st.spot;
      const pC = st.contestants.find(c => c.player);

      // Dim stage except spotlight
      ctx.fillStyle = 'rgba(2,6,23,0.48)';
      ctx.fillRect(0, 0, W, H);

      // Sweeping golden spotlight cone from top
      ctx.save();
      const lg = ctx.createRadialGradient(sp.sx, sp.sy, 10, sp.sx, sp.sy, sp.sr * 1.25);
      lg.addColorStop(0, 'rgba(254,240,138,0.52)');
      lg.addColorStop(0.65, 'rgba(250,204,21,0.22)');
      lg.addColorStop(1, 'rgba(250,204,21,0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(sp.sx, sp.sy, sp.sr * 1.25, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(254,240,138,0.72)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(sp.sx, sp.sy, sp.sr, 0, Math.PI * 2); ctx.stroke();

      // Pose Target Ring inside Spotlight
      if (sp.poseOpen) {
        const ringR = 20 + sp.poseT * 20;
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(sp.sx, sp.sy, ringR, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#fef08a'; ctx.font = 'bold 13px system-ui,sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('📸 VÀO TÂM POSE!', sp.sx, sp.sy - ringR - 8);
      }
      ctx.restore();

      // Rival NPC show-stealers
      for (const r of sp.rivals) {
        const strongR = (r.c.diff || 1) >= 1.12, weakR = (r.c.diff || 1) <= 0.88;
        drawFishSprite(ctx, r.c.speciesId, r.x, r.y, strongR ? 56 : weakR ? 46 : 52, r.facing, r.stunT > 0 ? Math.sin(st.t * 32) * 0.3 : 0, strongR ? 'rgba(244,63,94,0.34)' : weakR ? 'rgba(74,222,128,0.22)' : 'rgba(248,113,113,0.26)');
        ctx.fillStyle = strongR ? '#fca5a5' : weakR ? '#86efac' : '#fda4af';
        ctx.font = 'bold 10px system-ui,sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(`${r.c.tierIcon || ''} ${r.c.name}`, r.x, r.y - 26);
      }

      // Player fish
      drawFishSprite(ctx, pC.speciesId, sp.x, sp.y, 64, sp.facing, Math.sin(st.t * 4) * 0.06, sp.combo > 30 ? 'rgba(250,204,21,0.34)' : null);

      // Audience hearts & stars
      ctx.font = '18px sans-serif'; ctx.textAlign = 'center';
      for (const h of sp.hearts) {
        ctx.globalAlpha = clamp(h.life, 0, 1);
        ctx.fillText(h.glyph, h.x, h.y);
      }
      ctx.globalAlpha = 1;

      // Spotlight meter
      ctx.fillStyle = 'rgba(15,23,42,0.72)'; ctx.fillRect(16, 14, 210, 18);
      ctx.fillStyle = '#facc15'; ctx.fillRect(16, 14, 210 * (sp.combo / 100), 18);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 11px system-ui,sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(`✨ Hào quang: ${Math.round(sp.combo)}% · 📸 Pose: ${sp.poseHits}`, 22, 27);
    }

    // 5-Member Ocean Band dancing at bottom stage (hidden during race lanes so lanes stay clean)
    if (st.gameMode !== 'race' || st.stage === 'podium') {
      ensureBandSprites();
      for (let b = 0; b < 5; b++) {
        const frames = BAND_SPR[b];
        const im = frames[Math.floor(st.t * 7 + b) % 4];
        const bx = W * 0.5 + (b - 2) * 118, by = H - 36 - beat * 9;
        ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.sin(st.t * 6.4 + b * 0.9) * 0.08);
        if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, -30, -26, 60, 52);
        ctx.restore();
      }
    }

    // Floating popups
    for (let i = st.pops.length - 1; i >= 0; i--) {
      const pop = st.pops[i];
      pop.life -= dt;
      pop.y -= 34 * dt;
      if (pop.life <= 0) { st.pops.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = clamp(pop.life / pop.maxLife, 0, 1);
      ctx.font = 'bold 14px system-ui,sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#0f172a'; ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
      ctx.fillStyle = pop.color; ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    // Camera flash
    if (st.flashAlpha > 0) {
      ctx.save(); ctx.globalAlpha = st.flashAlpha; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H); ctx.restore();
    }

    // Confetti
    ctx.save();
    for (let i = st.confetti.length - 1; i >= 0; i--) {
      const p = st.confetti[i]; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt;
      if (p.life <= 0) { st.confetti.splice(i, 1); continue; }
      ctx.globalAlpha = clamp(p.life, 0, 1); ctx.fillStyle = p.col; ctx.fillRect(p.x, p.y, p.r, p.r * 1.4);
    }
    ctx.restore();

    ctx.restore();
  }

  let lastTs = 0;
  function loop(ts) {
    if (!st) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    if (!document.getElementById('hfConfirmModal')?.open) drawStage(dt);
    rafId = requestAnimationFrame(loop);
  }

  function playInteractive(contest, playerFish, basePlayerScore, rivalsList, onComplete, onClose = null) {
    if (typeof document === 'undefined' || typeof requestAnimationFrame !== 'function') return false;
    const dlg = document.getElementById('festivalStageModal');
    const cv = document.getElementById('festivalCanvas');
    if (!dlg || !cv) return false;

    ensureBandSprites();
    bindCanvasInputs(cv);
    st = {
      contest,
      mood: rivalsList?.[0]?.mood || null,
      gameMode: modeOf(contest.id),
      contestants: buildContestants(contest, playerFish, basePlayerScore, rivalsList),
      stage: 'play',
      bonus: 0,
      committed: false,
      onComplete,
      onClose,
      result: null,
      ordered: null,
      t: 0,
      playT: 0,
      pops: [],
      confetti: [],
    };
    initGame();

    if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
    updateControls();
    startMusic();
    lastTs = performance.now();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
    return true;
  }

  if (typeof window !== 'undefined') {
    window.addEventListener?.('keydown', (e) => {
      if (!st || st.stage !== 'play' || document.getElementById('hfConfirmModal')?.open) return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleAction();
      } else if (st.gameMode === 'race' && (e.code === 'ArrowUp' || e.code === 'KeyW')) {
        e.preventDefault();
        shiftRaceLane(-1);
      } else if (st.gameMode === 'race' && (e.code === 'ArrowDown' || e.code === 'KeyS')) {
        e.preventDefault();
        shiftRaceLane(1);
      }
    });
  }

  window.FestivalStage = { playInteractive, hitRhythm: handleAction, chooseMove: handleAction, skip: skipToPodium, close };
})();
