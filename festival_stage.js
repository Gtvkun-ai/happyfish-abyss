'use strict';
// FestivalStage v3: 3 Distinct Interactive Mini-Games for Tides of Civilization!
// 1. Beauty / Rare (beauty, rare)  -> Solo Catwalk Photo-Snap (catch the glowing pose flash!)
// 2. Abyss Racing  (speed)         -> Live 6-Lane Turbo Sprint with Stamina bar!
// 3. Titan / Line / Gene / Team    -> Head-to-Head Power Clash Tug-of-War!
(() => {
  const W = 760, H = 415;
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

  function hashNum(seed) {
    const v = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return v - Math.floor(v);
  }

  function modeOf(contestId) {
    if (contestId === 'speed') return 'race';
    if (contestId === 'beauty' || contestId === 'rare') return 'catwalk';
    return 'clash';
  }

  function buildContestants(contest, playerFish, basePlayerScore, rivalsList) {
    const allIds = Object.keys(SPECIES).map(Number).sort((a, b) => a - b);
    const playerSpeciesId = playerFish?.id || world.fishes.find(f => !f.isBoss)?.id || allIds[0];
    const seedBase = (world.dayCount || 1) * 31 + contest.id.length * 17;
    const raw = [
      { name: 'Bạn', score: basePlayerScore, player: true },
      ...rivalsList.map(r => ({ name: r.name, score: r.score, player: false })),
    ];
    return raw.map((r, idx) => {
      const spId = r.player ? playerSpeciesId : allIds[Math.floor(hashNum(seedBase + idx * 13) * allIds.length)];
      return {
        name: r.name,
        fishLabel: r.player ? (playerFish ? playerFish.name : 'Đội hình Bể') : (SPECIES[spId]?.profile?.vi || 'Cá Đại Dương'),
        speciesId: spId,
        player: !!r.player,
        baseScore: r.score,
        roundScore: r.score,
        racePos: 0,
        eliminated: false,
        eliminatedRound: 0,
        phase: idx * 1.1,
      };
    });
  }

  function spawnFireworks(n = 30, cx = null, cy = null) {
    if (!st) return;
    const cols = ['#fde047', '#f472b6', '#38bdf8', '#4ade80', '#fb923c', '#c084fc'];
    for (let i = 0; i < n; i++) {
      st.confetti.push({
        x: cx != null ? cx + (Math.random() - 0.5) * 60 : (120 + Math.random() * (W - 240)),
        y: cy != null ? cy + (Math.random() - 0.5) * 40 : (40 + Math.random() * 110),
        vx: (Math.random() - 0.5) * 180,
        vy: -70 - Math.random() * 130,
        col: cols[i % cols.length],
        r: 3.5 + Math.random() * 3.5,
        life: 1.8 + Math.random() * 1.2,
      });
    }
  }

  function initRoundState() {
    st.stage = 'play';
    st.roundT = 0;
    st.revealT = 0;
    st.flashAlpha = 0;
    // Catwalk Photo-Snap state
    st.poseOpen = false;
    st.poseWindow = 0;
    st.poseNext = 1.0 + Math.random() * 0.9;
    // Racing state
    st.raceStamina = 100;
    st.raceTired = 0;
    for (const c of st.contestants) c.racePos = 0;
    // Power Clash state
    st.clashPos = 0.48; // 0 = NPC pushes you out, 1 = You push NPC out!
    st.clashPresses = 0;
  }

  function updateControls() {
    if (!st) return;
    const phaseBar = document.getElementById('festStagePhase');
    const status = document.getElementById('festStageStatus');
    const moveRow = document.getElementById('festMoveRow');
    const actBtn = document.getElementById('festRhythmBtn');
    const skipBtn = document.getElementById('festSkipBtn');
    const closeBtn = document.getElementById('festCloseBtn');
    if (moveRow) moveRow.hidden = true;

    if (st.stage === 'podium') {
      const medal = st.result.rank === 1 ? '🥇 VÔ ĐỊCH!' : (st.result.rank === 2 ? '🥈 Á QUÂN!' : (st.result.rank === 3 ? '🥉 HẠNG 3!' : `Hạng ${st.result.rank}/6`));
      if (phaseBar) phaseBar.textContent = `🏆 TRAO GIẢI: ${medal} · ${st.contest.name}`;
      const perkTxt = st.result.perkLabel ? ` · 🎁 ${st.result.perkLabel}` : '';
      if (status) status.textContent = `Điểm chung cuộc: ${st.result.score}/100 (Kỹ năng: +${st.totalBonus}đ) · Thưởng: ${FishEconomy.fmt(st.result.prize)}${perkTxt}`;
      if (actBtn) actBtn.hidden = true;
      if (skipBtn) skipBtn.hidden = true;
      if (closeBtn) { closeBtn.hidden = false; closeBtn.textContent = '🎉 Nhận giải & Đóng'; }
      return;
    }

    const rNames = ['', 'VÒNG 1: VÒNG LOẠI (6 → 4)', 'VÒNG 2: BÁN KẾT (4 → 2)', 'VÒNG 3: CHUNG KẾT 1v1'];
    const mNames = { catwalk: '📸 SOLO CATWALK CHỤP ẢNH', race: '🏁 ĐUA BỨT TỐC THỂ LỰC', clash: '🔥 ĐỌ KHÍ THẾ KÉO CO' };
    if (phaseBar) phaseBar.textContent = `🎪 ${rNames[st.round]} · ${mNames[st.gameMode]}`;
    if (closeBtn) closeBtn.hidden = true;
    if (skipBtn) skipBtn.hidden = false;

    if (st.stage === 'play') {
      if (actBtn) {
        actBtn.hidden = false;
        actBtn.disabled = false;
        actBtn.textContent = st.gameMode === 'catwalk'
          ? '📸 CHỤP ẢNH KHOE DÁNG! (Space)'
          : st.gameMode === 'race'
            ? '⚡ ĐẠP VÂY BỨT TỐC! (Space)'
            : '🔥 ĐẨY KHÍ THẾ! (Space)';
        actBtn.className = 'hf-btn ' + (st.gameMode === 'catwalk' ? 'hf-btn-yellow' : (st.gameMode === 'race' ? 'hf-btn-blue' : 'hf-btn-red'));
      }
      if (status) {
        status.textContent = st.gameMode === 'catwalk'
          ? 'Chờ cá của bạn lượn ra giữa thảm đỏ và PHÁT SÁNG TUNG DÁNG rồi bấm chụp đúng khoảnh khắc!'
          : st.gameMode === 'race'
            ? 'Nhấp nhịp nút (hoặc Space) để đạp vây vượt NPC — coi chừng cạn thanh Thể lực sẽ bị hụt hơi!'
            : 'Nhấp nhanh liên tục (hoặc Space) để đẩy vạch khí thế ép đối thủ NPC lùi khỏi sàn!';
      }
    } else if (st.stage === 'reveal') {
      if (actBtn) actBtn.hidden = true;
      if (status) status.textContent = st.lastFeedback || 'Giám khảo đang công bố bảng điểm...';
    }
  }

  function resolveRound(roundGain, feedbackText) {
    if (!st || st.stage !== 'play') return;
    st.totalBonus += roundGain;
    const active = st.contestants.filter(c => !c.eliminated);
    for (const c of active) {
      if (c.player) {
        c.roundScore = Math.min(100, Math.round(c.baseScore * (0.86 + st.round * 0.04) + st.totalBonus));
      } else {
        const jitter = (hashNum((world.dayCount || 1) * 23 + st.round * 17 + c.phase * 13) - 0.5) * 6;
        c.roundScore = clamp(Math.round(c.baseScore * (0.88 + st.round * 0.04) + jitter), 28, 99);
      }
    }
    active.sort((a, b) => b.roundScore - a.roundScore || Number(!!b.player) - Number(!!a.player));
    const keepCount = st.round === 1 ? 4 : (st.round === 2 ? 2 : 1);
    if (st.round < 3) {
      for (let i = keepCount; i < active.length; i++) {
        active[i].eliminated = true;
        active[i].eliminatedRound = st.round;
      }
    }
    st.lastFeedback = feedbackText;
    st.stage = 'reveal';
    st.revealT = 0;
    updateControls();
  }

  function handleAction() {
    if (!st || st.stage !== 'play') return;
    if (st.gameMode === 'catwalk') {
      st.flashAlpha = 0.85;
      if (st.poseOpen) {
        soundEffect?.('birth');
        spawnFireworks(32, W * 0.5, 165);
        resolveRound(10, '📸 ẢNH BÌA HOÀN HẢO! Đúng khoảnh khắc tung dáng (+10đ)!');
      } else {
        soundEffect?.('ui');
        resolveRound(2, '📷 Chụp hơi sớm/trễ nhịp tung dáng (+2đ).');
      }
      return;
    }
    if (st.gameMode === 'race') {
      if (st.raceTired > 0) return;
      const p = st.contestants.find(c => c.player);
      if (!p) return;
      st.raceStamina = Math.max(0, st.raceStamina - 17);
      p.racePos = Math.min(1, p.racePos + 0.088);
      soundEffect?.('splash');
      if (st.raceStamina <= 2) {
        st.raceTired = 0.75; // over-spammed! brief gasp
      }
      return;
    }
    if (st.gameMode === 'clash') {
      st.clashPresses++;
      st.clashPos = clamp(st.clashPos + 0.062, 0.05, 0.96);
      soundEffect?.('hit');
      spawnFireworks(4, 150 + st.clashPos * (W - 300), 170);
    }
  }

  function finishTournament() {
    if (!st || st.committed) return;
    st.committed = true;
    const ordered = [...st.contestants].sort((a, b) => {
      const aAlive = a.eliminated ? a.eliminatedRound : 99;
      const bAlive = b.eliminated ? b.eliminatedRound : 99;
      return bAlive - aAlive || b.roundScore - a.roundScore || Number(!!b.player) - Number(!!a.player);
    });
    const ranking = ordered.map(c => ({ name: c.name, score: c.roundScore, player: c.player }));
    const res = st.onComplete ? st.onComplete(ranking) : { rank: 1, score: ordered[0].roundScore, prize: 340 };
    st.result = res;
    st.ordered = ordered;
    st.stage = 'podium';
    soundEffect?.(res.rank <= 3 ? 'birth' : 'ui');
    spawnFireworks(55);
    updateControls();
  }

  function skipToPodium() {
    if (!st || st.stage === 'podium') return;
    while (st.round <= 3 && !st.committed) {
      const active = st.contestants.filter(c => !c.eliminated);
      for (const c of active) {
        c.roundScore = c.player ? Math.min(100, Math.round(c.baseScore + st.totalBonus)) : clamp(Math.round(c.baseScore), 28, 99);
      }
      active.sort((a, b) => b.roundScore - a.roundScore || Number(!!b.player) - Number(!!a.player));
      const keepCount = st.round === 1 ? 4 : (st.round === 2 ? 2 : 1);
      if (st.round < 3) {
        for (let i = keepCount; i < active.length; i++) {
          active[i].eliminated = true;
          active[i].eliminatedRound = st.round;
        }
      }
      st.round++;
    }
    finishTournament();
  }

  function close() {
    if (st && !st.committed) skipToPodium();
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    stopMusic();
    st = null;
    const dlg = document.getElementById('festivalStageModal');
    if (dlg?.open) dlg.close();
  }

  function drawStage(dt) {
    if (!st) return;
    const cv = document.getElementById('festivalCanvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    st.t += dt;
    if (st.flashAlpha > 0) st.flashAlpha = Math.max(0, st.flashAlpha - dt * 2.4);

    // Update active mini-game physics
    if (st.stage === 'play') {
      st.roundT += dt;
      if (st.gameMode === 'catwalk') {
        if (!st.poseOpen) {
          st.poseNext -= dt;
          if (st.poseNext <= 0) {
            st.poseOpen = true;
            st.poseWindow = Math.max(0.45, 0.78 - st.round * 0.11); // tighter in finals!
          }
        } else {
          st.poseWindow -= dt;
          if (st.poseWindow <= 0) {
            st.poseOpen = false;
            st.poseNext = 1.0 + Math.random() * 0.9;
          }
        }
        if (st.roundT >= 7.5) resolveRound(1, '⏳ Hết giờ chụp ảnh catwalk (+1đ).');
      } else if (st.gameMode === 'race') {
        if (st.raceTired > 0) st.raceTired = Math.max(0, st.raceTired - dt);
        st.raceStamina = Math.min(100, st.raceStamina + (st.raceTired > 0 ? 18 : 30) * dt);
        const active = st.contestants.filter(c => !c.eliminated);
        let playerFinished = false;
        for (const c of active) {
          if (c.player) {
            c.racePos = Math.min(1, c.racePos + 0.045 * dt);
            if (c.racePos >= 1) playerFinished = true;
          } else {
            const npcSpd = 0.12 + (c.baseScore / 100) * 0.095 + Math.sin(st.t * 4 + c.phase) * 0.02;
            c.racePos = Math.min(1, c.racePos + npcSpd * dt);
          }
        }
        if (playerFinished || st.roundT >= 5.0) {
          const p = st.contestants.find(c => c.player);
          const beaten = active.filter(c => !c.player && p && p.racePos >= c.racePos).length;
          const gain = Math.min(10, 2 + beaten * 2 + (playerFinished ? 2 : 0));
          resolveRound(gain, playerFinished ? `🏁 VỀ ĐÍCH BỨT TỐC! (+${gain}đ tốc độ!)` : `🏁 Hết chặng đua — vượt ${beaten} đối thủ (+${gain}đ)!`);
        }
      } else if (st.gameMode === 'clash') {
        const npcPush = 0.15 + st.round * 0.045;
        st.clashPos = clamp(st.clashPos - npcPush * dt, 0.04, 0.96);
        if (st.clashPos >= 0.92 || st.roundT >= 4.2) {
          const gain = st.clashPos >= 0.72 ? 10 : (st.clashPos >= 0.50 ? 6 : 2);
          resolveRound(gain, st.clashPos >= 0.72 ? `🔥 ÁP ĐẢO KHÍ THẾ HOÀN TOÀN! (+${gain}đ)` : (st.clashPos >= 0.50 ? `✨ Thắng thế kéo co (+${gain}đ)` : `💧 Bị đối thủ ép ngược (+${gain}đ)`));
        }
      }
    } else if (st.stage === 'reveal') {
      st.revealT += dt;
      if (st.revealT >= 2.2) {
        const player = st.contestants.find(c => c.player);
        if (st.round >= 3 || player?.eliminated) finishTournament();
        else { st.round++; initRoundState(); soundEffect?.('ui'); updateControls(); }
      }
    }

    // 1. Arena Backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, st.gameMode === 'catwalk' ? '#230b36' : (st.gameMode === 'clash' ? '#2a0f18' : '#071b36'));
    bg.addColorStop(0.6, st.gameMode === 'catwalk' ? '#3b1557' : (st.gameMode === 'clash' ? '#451a24' : '#0c2f59'));
    bg.addColorStop(1, '#081b30');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    const beat = Math.abs(Math.sin(st.t * 6.4));

    // Spotlights
    const spotCols = ['rgba(253, 224, 71, 0.13)', 'rgba(244, 114, 182, 0.14)', 'rgba(56, 189, 248, 0.14)'];
    for (let i = 0; i < 3; i++) {
      const sx = W * (0.2 + i * 0.3), sway = Math.sin(st.t * (1.1 + i * 0.3) + i * 2) * 105;
      ctx.fillStyle = spotCols[i];
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx + sway - 95, H); ctx.lineTo(sx + sway + 95, H); ctx.closePath(); ctx.fill();
    }

    // Stage floor
    ctx.fillStyle = '#142f4f';
    ctx.beginPath(); ctx.ellipse(W * 0.5, H - 36, W * 0.48, 54, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)'; ctx.lineWidth = 3; ctx.stroke();

    // 2. Render Mode-Specific Stage!
    if (st.stage === 'podium') {
      const top3 = (st.ordered || st.contestants).slice(0, 3);
      const slots = [
        { idx: 1, x: W * 0.25, h: 74, medal: '🥈 HẠNG 2', col: '#cbd5e1' },
        { idx: 0, x: W * 0.50, h: 102, medal: '🥇 VÔ ĐỊCH', col: '#fde047' },
        { idx: 2, x: W * 0.75, h: 56, medal: '🥉 HẠNG 3', col: '#fb923c' },
      ];
      for (const sl of slots) {
        const c = top3[sl.idx]; if (!c) continue;
        const py = H - 86 - sl.h;
        ctx.fillStyle = c.player ? 'rgba(16, 185, 129, 0.35)' : 'rgba(30, 58, 95, 0.78)';
        ctx.strokeStyle = sl.col; ctx.lineWidth = 2.5;
        ctx.fillRect(sl.x - 70, py, 140, sl.h); ctx.strokeRect(sl.x - 70, py, 140, sl.h);
        const im = getFishImg(c.speciesId);
        if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, sl.x - 44, py - 74 + Math.sin(st.t * 4 + sl.idx) * 6, 88, 68);
        ctx.fillStyle = sl.col; ctx.font = 'bold 13px system-ui,sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(sl.medal, sl.x, py + 22);
        ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 12px system-ui,sans-serif';
        ctx.fillText(c.player ? `⭐ ${c.name} (${c.fishLabel})` : c.name, sl.x, py + 40);
        ctx.fillStyle = '#bae6fd'; ctx.font = '11px system-ui,sans-serif';
        ctx.fillText(`${c.roundScore} điểm`, sl.x, py + 55);
      }
    } else if (st.stage === 'reveal') {
      // Scoreboard reveal between rounds
      const visible = st.contestants.filter(c => !c.eliminated || c.eliminatedRound === st.round);
      const cols = visible.length > 4 ? 3 : 2;
      visible.forEach((c, i) => {
        const col = i % cols, row = Math.floor(i / cols);
        const spacingX = cols === 3 ? 225 : 280;
        const cx = W * 0.5 - ((cols - 1) * spacingX) * 0.5 + col * spacingX;
        const cy = visible.length === 2 ? 158 : (104 + row * 98);
        ctx.save();
        if (c.eliminated) ctx.globalAlpha = 0.4;
        const im = getFishImg(c.speciesId);
        if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, cx - 38, cy - 28, 76, 56);
        ctx.fillStyle = c.eliminated ? '#991b1b' : (c.player ? '#15803d' : '#1e3a8a');
        ctx.strokeStyle = c.eliminated ? '#fca5a5' : '#fde047'; ctx.lineWidth = 1.5;
        ctx.fillRect(cx - 38, cy - 50, 76, 22); ctx.strokeRect(cx - 38, cy - 50, 76, 22);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 12px system-ui,sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(c.eliminated ? `❌ ${c.roundScore}đ` : `✨ ${c.roundScore}đ`, cx, cy - 35);
        ctx.fillStyle = c.player ? '#fde047' : '#e2e8f0'; ctx.font = 'bold 11.5px system-ui,sans-serif';
        ctx.fillText(c.player ? `⭐ BẠN · ${c.fishLabel}` : c.name, cx, cy + 40);
        ctx.restore();
      });
    } else if (st.gameMode === 'catwalk') {
      // 📸 SOLO CATWALK RUNWAY!
      const p = st.contestants.find(c => c.player);
      // Red carpet runway
      ctx.save();
      const rg = ctx.createLinearGradient(90, 0, W - 90, 0);
      rg.addColorStop(0, 'rgba(225, 29, 72, 0.15)');
      rg.addColorStop(0.5, 'rgba(244, 63, 94, 0.55)');
      rg.addColorStop(1, 'rgba(225, 29, 72, 0.15)');
      ctx.fillStyle = rg;
      ctx.fillRect(90, 145, W - 180, 95);
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2;
      ctx.strokeRect(90, 145, W - 180, 95);
      // Solo fish gliding gracefully across runway
      if (p) {
        const glide = Math.sin(st.t * 2.1) * 190;
        const dir = Math.cos(st.t * 2.1) >= 0 ? 1 : -1;
        const fx = W * 0.5 + glide, fy = 186 + Math.sin(st.t * 4.2) * 12;
        if (st.poseOpen) {
          ctx.fillStyle = 'rgba(253, 224, 71, 0.38)';
          ctx.beginPath(); ctx.arc(fx, fy, 74 + beat * 12, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(fx, fy, 68, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#fef08a'; ctx.font = 'bold 16px system-ui,sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('🌟 TUNG DÁNG! CHỤP NGAY! 📸', fx, fy - 76);
        }
        const im = getFishImg(p.speciesId);
        ctx.save();
        ctx.translate(fx, fy);
        ctx.scale(dir * (st.poseOpen ? 1.25 : 1), st.poseOpen ? 1.25 : 1);
        if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, -58, -44, 116, 88);
        ctx.restore();
      }
      ctx.restore();
    } else if (st.gameMode === 'race') {
      // 🏁 LIVE 6-LANE TURBO RACING!
      const active = st.contestants.filter(c => !c.eliminated);
      const laneTop = 36, laneH = Math.min(44, Math.floor(225 / Math.max(2, active.length)));
      const startX = 95, finishX = W - 80;
      ctx.save();
      for (let sq = 0; sq < Math.ceil((active.length * laneH) / 10); sq++) {
        ctx.fillStyle = sq % 2 === 0 ? '#f8fafc' : '#0f172a'; ctx.fillRect(finishX, laneTop + sq * 10, 10, 10);
        ctx.fillStyle = sq % 2 === 0 ? '#0f172a' : '#f8fafc'; ctx.fillRect(finishX + 10, laneTop + sq * 10, 10, 10);
      }
      active.forEach((c, i) => {
        const ly = laneTop + i * laneH;
        ctx.fillStyle = c.player ? 'rgba(253, 224, 71, 0.16)' : (i % 2 ? 'rgba(15, 35, 62, 0.55)' : 'rgba(22, 48, 82, 0.45)');
        ctx.fillRect(46, ly, W - 92, laneH - 4);
        const cx = startX + c.racePos * (finishX - startX - 24);
        const cy = ly + (laneH - 4) * 0.5;
        ctx.strokeStyle = c.player ? '#fde047' : '#38bdf8'; ctx.lineWidth = c.player ? 2.5 : 1.5;
        for (let s = 0; s < 3; s++) { ctx.beginPath(); ctx.moveTo(cx - 28, cy + (s - 1) * 6); ctx.lineTo(cx - 54 - s * 8, cy + (s - 1) * 6); ctx.stroke(); }
        const im = getFishImg(c.speciesId);
        if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, cx - 26, cy - 19, 52, 38);
        ctx.font = 'bold 11px system-ui,sans-serif'; ctx.textAlign = 'left';
        ctx.fillStyle = c.player ? '#fde047' : '#e2e8f0';
        ctx.fillText(c.player ? '⭐ BẠN' : c.name, 52, cy + 4);
      });
      // Stamina bar at bottom of track
      const sbX = 160, sbY = H - 118, sbW = W - 320;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'; ctx.fillRect(sbX, sbY, sbW, 18);
      ctx.fillStyle = st.raceTired > 0 ? '#ef4444' : (st.raceStamina < 30 ? '#f59e0b' : '#38bdf8');
      ctx.fillRect(sbX + 2, sbY + 2, (sbW - 4) * clamp(st.raceStamina / 100, 0, 1), 14);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui,sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(st.raceTired > 0 ? '💨 HỤT HƠI! CHỜ HỒI LỰC!' : `⚡ Thể lực: ${Math.round(st.raceStamina)}%`, W * 0.5, sbY + 13);
      ctx.restore();
    } else if (st.gameMode === 'clash') {
      // 🔥 HEAD-TO-HEAD POWER CLASH TUG-OF-WAR!
      const p = st.contestants.find(c => c.player);
      const rival = st.contestants.filter(c => !c.player && !c.eliminated).sort((a, b) => b.baseScore - a.baseScore)[0];
      const clashX = 160 + st.clashPos * (W - 320);
      const cy = 172;
      ctx.save();
      // Left golden beam (Player) vs Right crimson beam (NPC)
      ctx.fillStyle = 'rgba(250, 204, 21, 0.55)'; ctx.fillRect(130, cy - 18, Math.max(10, clashX - 130), 36);
      ctx.fillStyle = 'rgba(244, 63, 94, 0.55)'; ctx.fillRect(clashX, cy - 18, Math.max(10, (W - 130) - clashX), 36);
      // Energy clash orb
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(clashX, cy, 24 + beat * 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4; ctx.stroke();
      // Player fish left, NPC fish right
      if (p) {
        const im = getFishImg(p.speciesId);
        if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, 64, cy - 46, 112, 86);
        ctx.fillStyle = '#fde047'; ctx.font = 'bold 12px system-ui,sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(`⭐ BẠN · ${p.fishLabel}`, 120, cy + 60);
      }
      if (rival) {
        const im = getFishImg(rival.speciesId);
        ctx.save(); ctx.translate(W - 120, cy); ctx.scale(-1, 1);
        if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, -56, -46, 112, 86);
        ctx.restore();
        ctx.fillStyle = '#fda4af'; ctx.font = 'bold 12px system-ui,sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(`${rival.name} (${rival.fishLabel})`, W - 120, cy + 60);
      }
      ctx.fillStyle = '#fef08a'; ctx.font = 'bold 14px system-ui,sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`🔥 ĐẨY KHÍ THẾ! (${Math.max(0, (4.2 - st.roundT)).toFixed(1)}s)`, W * 0.5, 58);
      ctx.restore();
    }

    // 3. 5-Member Ocean Band dancing at bottom stage
    ensureBandSprites();
    for (let b = 0; b < 5; b++) {
      const frames = BAND_SPR[b];
      const im = frames[Math.floor(st.t * 7 + b) % 4];
      const bx = W * 0.5 + (b - 2) * 118, by = H - 44 - beat * 10;
      ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.sin(st.t * 6.4 + b * 0.9) * 0.08);
      if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, -34, -30, 68, 60);
      ctx.restore();
    }

    // Camera flash overlay for Catwalk Photo-Snap!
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
  }

  let lastTs = 0;
  function loop(ts) {
    if (!st) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    drawStage(dt);
    rafId = requestAnimationFrame(loop);
  }

  function playInteractive(contest, playerFish, basePlayerScore, rivalsList, onComplete) {
    if (typeof document === 'undefined' || typeof requestAnimationFrame !== 'function') return false;
    const dlg = document.getElementById('festivalStageModal');
    const cv = document.getElementById('festivalCanvas');
    if (!dlg || !cv) return false;

    ensureBandSprites();
    st = {
      contest,
      gameMode: modeOf(contest.id),
      contestants: buildContestants(contest, playerFish, basePlayerScore, rivalsList),
      round: 1,
      stage: 'play',
      totalBonus: 0,
      lastFeedback: '',
      committed: false,
      onComplete,
      result: null,
      ordered: null,
      t: 0,
      confetti: [],
    };
    initRoundState();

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
      if (st && st.stage === 'play' && e.code === 'Space') {
        e.preventDefault();
        handleAction();
      }
    });
  }

  window.FestivalStage = { playInteractive, hitRhythm: handleAction, chooseMove: handleAction, skip: skipToPodium, close };
})();
