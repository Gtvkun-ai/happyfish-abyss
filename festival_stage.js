'use strict';
// FestivalStage v2: Interactive 3-Round Ocean Festival Tournament!
// Players pick a tactical move matching each round's judge theme, hit the Ocean Band rhythm timing bar
// to earn real score bonuses (+0 to +11/round) that can genuinely upset stronger NPC rivals,
// advance Vòng Loại (6->4) -> Bán Kết (4->2) -> Chung Kết (1v1) -> Podium & Champion Perk!
(() => {
  const W = 760, H = 415;
  const BAND_SPR = [[], [], [], [], []];
  let bandLoaded = false;
  let bandAudio = null;
  let trackIdx = 0;

  const THEMES = [
    { id: 'pose',  label: '🎨 Đọ Sắc Màu & Thần Thái', counter: 'pose',  hint: 'Khắc chế: ✨ Tạo Dáng' },
    { id: 'dash',  label: '⚡ Thử Thách Bứt Tốc',      counter: 'dash',  hint: 'Khắc chế: ⚡ Bứt Tốc' },
    { id: 'aura',  label: '🔥 Đọ Khí Chất Áp Đảo',     counter: 'aura',  hint: 'Khắc chế: 🔥 Áp Đảo' },
  ];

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

  function buildContestants(contest, playerFish, basePlayerScore, rivalsList) {
    const allIds = Object.keys(SPECIES).map(Number).sort((a, b) => a - b);
    const playerSpeciesId = playerFish?.id || world.fishes.find(f => !f.isBoss)?.id || allIds[0];
    const seedBase = (world.dayCount || 1) * 31 + contest.id.length * 17;
    const raw = [
      { name: 'Bạn', score: basePlayerScore, player: true },
      ...rivalsList.map(r => ({ name: r.name, score: r.score, player: false })),
    ];
    return raw.map((r, idx) => {
      const spId = r.player
        ? playerSpeciesId
        : allIds[Math.floor(hashNum(seedBase + idx * 13) * allIds.length)];
      return {
        name: r.name,
        fishLabel: r.player ? (playerFish ? playerFish.name : 'Đội hình Bể') : (SPECIES[spId]?.profile?.vi || 'Cá Đại Dương'),
        speciesId: spId,
        player: !!r.player,
        baseScore: r.score,
        roundScore: r.score,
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

  function pickRoundTheme(roundNum) {
    const seed = (world.dayCount || 1) * 19 + st.contest.id.length * 7 + roundNum * 11;
    return THEMES[Math.floor(hashNum(seed) * THEMES.length)];
  }

  function updateControls() {
    if (!st) return;
    const phaseBar = document.getElementById('festStagePhase');
    const status = document.getElementById('festStageStatus');
    const moveRow = document.getElementById('festMoveRow');
    const rhythmBtn = document.getElementById('festRhythmBtn');
    const skipBtn = document.getElementById('festSkipBtn');
    const closeBtn = document.getElementById('festCloseBtn');

    if (st.stage === 'podium') {
      const medal = st.result.rank === 1 ? '🥇 VÔ ĐỊCH!' : (st.result.rank === 2 ? '🥈 Á QUÂN!' : (st.result.rank === 3 ? '🥉 HẠNG 3!' : `Hạng ${st.result.rank}/6`));
      if (phaseBar) phaseBar.textContent = `🏆 TRAO GIẢI: ${medal} · ${st.contest.name}`;
      const perkTxt = st.result.perkLabel ? ` · 🎁 Đặc quyền: ${st.result.perkLabel}` : '';
      if (status) status.textContent = `Điểm chung cuộc: ${st.result.score}/100 (Bonus kỹ năng: +${st.totalBonus}) · Thưởng: ${FishEconomy.fmt(st.result.prize)}${perkTxt}`;
      if (moveRow) moveRow.hidden = true;
      if (rhythmBtn) rhythmBtn.hidden = true;
      if (skipBtn) skipBtn.hidden = true;
      if (closeBtn) { closeBtn.hidden = false; closeBtn.textContent = '🎉 Nhận giải & Đóng'; }
      return;
    }

    const rNames = ['', 'VÒNG 1: VÒNG LOẠI (6 → 4)', 'VÒNG 2: BÁN KẾT (4 → 2)', 'VÒNG 3: CHUNG KẾT 1v1'];
    if (phaseBar) phaseBar.textContent = `🎪 ${rNames[st.round]} · Chủ đề: ${st.theme.label}`;
    if (closeBtn) closeBtn.hidden = true;
    if (skipBtn) skipBtn.hidden = false;

    if (st.stage === 'pick') {
      if (moveRow) moveRow.hidden = false;
      if (rhythmBtn) rhythmBtn.hidden = true;
      if (status) status.textContent = `Giám khảo hô "${st.theme.label}" — chọn chiêu khắc chế cho cá của bạn!`;
    } else if (st.stage === 'rhythm') {
      if (moveRow) moveRow.hidden = true;
      if (rhythmBtn) { rhythmBtn.hidden = false; rhythmBtn.disabled = false; }
      if (status) status.textContent = `🎵 Canh thanh nhịp vào vùng VÀNG rồi bấm nút (hoặc Space) để tung chiêu!`;
    } else if (st.stage === 'reveal') {
      if (moveRow) moveRow.hidden = true;
      if (rhythmBtn) rhythmBtn.hidden = true;
      if (status) status.textContent = st.lastFeedback || 'Ban giám khảo đang công bố bảng điểm vòng này...';
    }
  }

  function chooseMove(moveId) {
    if (!st || st.stage !== 'pick') return;
    st.pickedMove = moveId;
    st.stage = 'rhythm';
    st.rhythmPos = 0.05;
    st.rhythmDir = 1;
    st.rhythmSpeed = 1.15 + st.round * 0.25; // gets faster each round!
    soundEffect?.('ui');
    updateControls();
  }

  function hitRhythm() {
    if (!st || st.stage !== 'rhythm') return;
    const distFromCenter = Math.abs(st.rhythmPos - 0.5);
    let rBonus = 0, rText = '💧 Hụt nhịp (+0đ)';
    if (distFromCenter <= 0.085) {
      rBonus = 6; rText = '🌟 PERFECT! (+6đ)';
      spawnFireworks(26, W * 0.5, 190);
      soundEffect?.('birth');
    } else if (distFromCenter <= 0.19) {
      rBonus = 3; rText = '✨ GOOD! (+3đ)';
      spawnFireworks(12, W * 0.5, 190);
      soundEffect?.('ui');
    } else {
      soundEffect?.('hit');
    }

    const matched = st.pickedMove === st.theme.counter;
    const mBonus = matched ? 5 : 1;
    const mText = matched ? '🎯 Khắc chế chuẩn (+5đ)' : '👍 Chiêu cơ bản (+1đ)';
    const roundGain = mBonus + rBonus;
    st.totalBonus += roundGain;

    // Aura move intimidates top NPC rival by -3 pts!
    if (st.pickedMove === 'aura' && matched) {
      const topNpc = st.contestants.filter(c => !c.player && !c.eliminated).sort((a, b) => b.baseScore - a.baseScore)[0];
      if (topNpc) topNpc.baseScore = Math.max(25, topNpc.baseScore - 3);
    }

    // Score all active contestants for this round!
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

    st.lastFeedback = `${mText} · ${rText} → Tổng thưởng kỹ năng +${st.totalBonus}đ!`;
    st.stage = 'reveal';
    st.revealT = 0;
    updateControls();
  }

  function finishTournament() {
    if (!st || st.committed) return;
    st.committed = true;
    // Build final ranking ordered by elimination round (survivors first) then final roundScore!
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
    // Auto-resolve remaining rounds cleanly with base scores
    while (st.round <= 3 && !st.committed) {
      const active = st.contestants.filter(c => !c.eliminated);
      for (const c of active) {
        c.roundScore = c.player
          ? Math.min(100, Math.round(c.baseScore + st.totalBonus))
          : clamp(Math.round(c.baseScore), 28, 99);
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

    if (st.stage === 'rhythm') {
      st.rhythmPos += st.rhythmDir * st.rhythmSpeed * dt;
      if (st.rhythmPos >= 0.96) { st.rhythmPos = 0.96; st.rhythmDir = -1; }
      else if (st.rhythmPos <= 0.04) { st.rhythmPos = 0.04; st.rhythmDir = 1; }
    } else if (st.stage === 'reveal') {
      st.revealT += dt;
      if (st.revealT >= 2.2) {
        const player = st.contestants.find(c => c.player);
        if (st.round >= 3 || player?.eliminated) {
          finishTournament();
        } else {
          st.round++;
          st.theme = pickRoundTheme(st.round);
          st.stage = 'pick';
          soundEffect?.('ui');
          updateControls();
        }
      }
    }

    // 1. Royal Underwater Arena Backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#071b36');
    bg.addColorStop(0.58, '#0c2f59');
    bg.addColorStop(1, '#081b30');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Sweeping spotlights
    const spotCols = ['rgba(253, 224, 71, 0.14)', 'rgba(244, 114, 182, 0.14)', 'rgba(56, 189, 248, 0.15)'];
    for (let i = 0; i < 3; i++) {
      const sx = W * (0.2 + i * 0.3);
      const sway = Math.sin(st.t * (1.1 + i * 0.3) + i * 2) * 110;
      ctx.fillStyle = spotCols[i];
      ctx.beginPath();
      ctx.moveTo(sx, 0); ctx.lineTo(sx + sway - 95, H); ctx.lineTo(sx + sway + 95, H); ctx.closePath();
      ctx.fill();
    }

    // Stage floor
    ctx.fillStyle = '#142f4f';
    ctx.beginPath(); ctx.ellipse(W * 0.5, H - 36, W * 0.48, 54, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)'; ctx.lineWidth = 3; ctx.stroke();

    // Judges booth
    ctx.save();
    ctx.fillStyle = 'rgba(10, 25, 47, 0.80)';
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.6)';
    ctx.lineWidth = 1.5;
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(W * 0.5 - 190, 8, 380, 30, 15); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 12px system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('👑 Giám khảo: Lady Pearl · 🔬 Prof. Neris · 🧜‍♀️ Mira', W * 0.5, 27);
    ctx.restore();

    const beat = Math.abs(Math.sin(st.t * 6.4));

    // 2. Contestants or Podium
    if (st.stage === 'podium') {
      const top3 = (st.ordered || st.contestants).slice(0, 3);
      const slots = [
        { idx: 1, x: W * 0.25, h: 74, medal: '🥈 HẠNG 2', col: '#cbd5e1' },
        { idx: 0, x: W * 0.50, h: 102, medal: '🥇 VÔ ĐỊCH', col: '#fde047' },
        { idx: 2, x: W * 0.75, h: 56, medal: '🥉 HẠNG 3', col: '#fb923c' },
      ];
      for (const sl of slots) {
        const c = top3[sl.idx];
        if (!c) continue;
        const py = H - 86 - sl.h;
        ctx.fillStyle = c.player ? 'rgba(16, 185, 129, 0.35)' : 'rgba(30, 58, 95, 0.78)';
        ctx.strokeStyle = sl.col; ctx.lineWidth = 2.5;
        ctx.fillRect(sl.x - 70, py, 140, sl.h); ctx.strokeRect(sl.x - 70, py, 140, sl.h);
        const im = getFishImg(c.speciesId);
        const bob = Math.sin(st.t * 4 + sl.idx) * 6;
        if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, sl.x - 44, py - 74 + bob, 88, 68);
        ctx.fillStyle = sl.col; ctx.font = 'bold 13px system-ui,sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(sl.medal, sl.x, py + 22);
        ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 12px system-ui,sans-serif';
        ctx.fillText(c.player ? `⭐ ${c.name} (${c.fishLabel})` : c.name, sl.x, py + 40);
        ctx.fillStyle = '#bae6fd'; ctx.font = '11px system-ui,sans-serif';
        ctx.fillText(`${c.roundScore} điểm`, sl.x, py + 55);
      }
    } else {
      const visible = st.contestants.filter(c => !c.eliminated || (st.stage === 'reveal' && c.eliminatedRound === st.round));
      const isRace = st.contest.id === 'speed';
      const isBeauty = st.contest.id === 'beauty' || st.contest.id === 'rare';
      const isFlex = !isRace && !isBeauty;

      if (isRace) {
        // 🏁 ABYSS RACING: Horizontal swim lanes + checkered finish line + turbo speed burst!
        const laneTop = 54, laneH = Math.min(44, Math.floor(210 / Math.max(2, visible.length)));
        const startX = 92, finishX = W - 82;
        ctx.save();
        // Checkered finish strip
        for (let sq = 0; sq < Math.ceil((visible.length * laneH) / 10); sq++) {
          ctx.fillStyle = sq % 2 === 0 ? '#f8fafc' : '#0f172a';
          ctx.fillRect(finishX, laneTop + sq * 10, 10, 10);
          ctx.fillStyle = sq % 2 === 0 ? '#0f172a' : '#f8fafc';
          ctx.fillRect(finishX + 10, laneTop + sq * 10, 10, 10);
        }
        visible.forEach((c, i) => {
          const ly = laneTop + i * laneH;
          ctx.fillStyle = c.player ? 'rgba(253, 224, 71, 0.14)' : (i % 2 ? 'rgba(15, 35, 62, 0.55)' : 'rgba(22, 48, 82, 0.45)');
          ctx.fillRect(46, ly, W - 92, laneH - 4);
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.25)';
          ctx.strokeRect(46, ly, W - 92, laneH - 4);

          const scoreNorm = clamp((c.roundScore || c.baseScore) / 100, 0.25, 1.0);
          const sprint = st.stage === 'reveal'
            ? clamp(st.revealT / 1.4, 0, 1) * scoreNorm
            : (0.18 + ((st.t * (0.28 + scoreNorm * 0.25) + c.phase * 0.17) % 0.65));
          const cx = startX + sprint * (finishX - startX - 24);
          const cy = ly + (laneH - 4) * 0.5;
          const isOut = st.stage === 'reveal' && c.eliminated;

          ctx.save();
          if (isOut) ctx.globalAlpha = 0.4;
          // Turbo speed lines behind racing fish!
          ctx.strokeStyle = c.player ? '#fde047' : '#38bdf8';
          ctx.lineWidth = c.player ? 2.5 : 1.6;
          for (let s = 0; s < 3; s++) {
            const sy = cy + (s - 1) * 7;
            ctx.beginPath(); ctx.moveTo(cx - 30, sy); ctx.lineTo(cx - 56 - s * 8, sy); ctx.stroke();
          }
          const im = getFishImg(c.speciesId);
          if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, cx - 28, cy - 20, 56, 40);
          ctx.font = 'bold 11px system-ui,sans-serif'; ctx.textAlign = 'left';
          ctx.fillStyle = c.player ? '#fde047' : '#e2e8f0';
          ctx.fillText(c.player ? `⭐ BẠN` : c.name, 54, cy + 4);
          if (st.stage === 'reveal') {
            ctx.textAlign = 'right';
            ctx.fillStyle = isOut ? '#fca5a5' : '#6ee7b7';
            ctx.fillText(isOut ? `❌ ${c.roundScore}đ` : `🏁 ${c.roundScore}đ`, finishX - 8, cy + 4);
          }
          ctx.restore();
        });
        ctx.restore();
      } else {
        // 👑 BEAUTY CATWALK (gliding back-and-forth runway + sparkles/flashes) OR 🐋 TITAN/BLOODLINE AURA FLEX!
        if (isBeauty) {
          ctx.save();
          const rGrad = ctx.createLinearGradient(80, 0, W - 80, 0);
          rGrad.addColorStop(0, 'rgba(244, 114, 182, 0.05)');
          rGrad.addColorStop(0.5, 'rgba(244, 114, 182, 0.28)');
          rGrad.addColorStop(1, 'rgba(244, 114, 182, 0.05)');
          ctx.fillStyle = rGrad;
          ctx.fillRect(60, 74, W - 120, 190);
          ctx.restore();
        }
        const cols = visible.length > 4 ? 3 : 2;
        visible.forEach((c, i) => {
          const col = i % cols, row = Math.floor(i / cols);
          const spacingX = cols === 3 ? 225 : 280;
          const startX = W * 0.5 - ((cols - 1) * spacingX) * 0.5;
          const baseY = visible.length === 2 ? 158 : (108 + row * 96);
          // Beauty fish glide gracefully back & forth flipping direction; Flex fish pulse size & golden aura!
          const glide = isBeauty ? Math.sin(st.t * 1.9 + c.phase) * 58 : Math.sin(st.t * 2.2 + c.phase) * 12;
          const glideDir = isBeauty ? (Math.cos(st.t * 1.9 + c.phase) >= 0 ? 1 : -1) : 1;
          const cx = startX + col * spacingX + glide;
          const cy = baseY + Math.sin(st.t * 3.1 + c.phase) * (isBeauty ? 10 : 5);
          const isOut = st.stage === 'reveal' && c.eliminated;
          const sz = (visible.length === 2 ? 1.2 : 1.0) * (isFlex ? (1 + beat * 0.08) : 1);

          ctx.save();
          if (isOut) ctx.globalAlpha = 0.42;
          if (c.player) {
            ctx.fillStyle = isBeauty ? 'rgba(244, 114, 182, 0.24)' : 'rgba(253, 224, 71, 0.22)';
            ctx.beginPath(); ctx.arc(cx, cy, 46 + beat * 6, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = isBeauty ? '#f472b6' : '#fde047'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(cx, cy, 44, 0, Math.PI * 2); ctx.stroke();
          }
          // Beauty sparkles or Flex royal aura ring
          if (isBeauty && Math.sin(st.t * 5 + c.phase) > 0.5) {
            ctx.fillStyle = '#fef08a';
            ctx.font = '14px system-ui'; ctx.textAlign = 'center';
            ctx.fillText('✨', cx + Math.cos(st.t * 3 + i) * 34, cy - 22);
          } else if (isFlex) {
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
            ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.arc(cx, cy, 36 + beat * 12, 0, Math.PI * 2); ctx.stroke();
          }
          const im = getFishImg(c.speciesId);
          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(glideDir, 1);
          if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, -40 * sz, -30 * sz, 80 * sz, 60 * sz);
          else { ctx.fillStyle = c.player ? '#fde047' : '#38bdf8'; ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fill(); }
          ctx.restore();

          ctx.font = 'bold 11.5px system-ui,sans-serif'; ctx.textAlign = 'center';
          ctx.fillStyle = c.player ? '#fde047' : '#e2e8f0';
          ctx.fillText(c.player ? `⭐ BẠN · ${c.fishLabel}` : `${c.name} (${c.fishLabel})`, cx, cy + 42 * sz);

          if (st.stage === 'reveal') {
            ctx.fillStyle = isOut ? '#991b1b' : (c.player ? '#15803d' : '#1e3a8a');
            ctx.strokeStyle = isOut ? '#fca5a5' : '#fde047'; ctx.lineWidth = 1.5;
            ctx.fillRect(cx - 38, cy - 50 * sz, 76, 22); ctx.strokeRect(cx - 38, cy - 50 * sz, 76, 22);
            ctx.fillStyle = '#ffffff'; ctx.font = 'bold 12px system-ui,sans-serif';
            ctx.fillText(isOut ? `❌ ${c.roundScore}đ` : `✨ ${c.roundScore}đ`, cx, cy - 35 * sz);
          }
          ctx.restore();
        });
      }
    }

    // 3. Rhythm Timing Bar (during 'rhythm' stage!)
    if (st.stage === 'rhythm') {
      const bx = 130, by = H - 118, bw = W - 260, bh = 22;
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
      ctx.fillRect(bx, by, bw, bh); ctx.strokeRect(bx, by, bw, bh);
      // Good zone (green) & Perfect zone (gold)
      ctx.fillStyle = 'rgba(34, 197, 94, 0.55)';
      ctx.fillRect(bx + bw * 0.31, by + 2, bw * 0.38, bh - 4);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.92)';
      ctx.fillRect(bx + bw * 0.415, by + 2, bw * 0.17, bh - 4);
      // Moving beat cursor
      const curX = bx + st.rhythmPos * bw;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(curX - 4, by - 5, 8, bh + 10);
      ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 2;
      ctx.strokeRect(curX - 4, by - 5, 8, bh + 10);
      ctx.restore();
    }

    // 4. 5-Member Ocean Band dancing at the bottom stage
    ensureBandSprites();
    for (let b = 0; b < 5; b++) {
      const frames = BAND_SPR[b];
      const im = frames[Math.floor(st.t * 7 + b) % 4];
      const bx = W * 0.5 + (b - 2) * 118;
      const by = H - 44 - beat * 10;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(Math.sin(st.t * 6.4 + b * 0.9) * 0.08);
      if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, -34, -30, 68, 60);
      ctx.restore();
    }

    // Musical notes
    if (Math.random() < dt * 7) {
      const b = Math.floor(Math.random() * 5);
      st.notes.push({
        x: W * 0.5 + (b - 2) * 118 + (Math.random() - 0.5) * 24, y: H - 70, vy: -38 - Math.random() * 20,
        sym: ['♪', '♫', '♬'][Math.floor(Math.random() * 3)],
        col: ['#f472b6', '#fde047', '#38bdf8', '#a78bfa'][Math.floor(Math.random() * 4)], life: 1.5,
      });
    }
    ctx.save();
    ctx.font = 'bold 16px system-ui,sans-serif'; ctx.textAlign = 'center';
    for (let i = st.notes.length - 1; i >= 0; i--) {
      const n = st.notes[i]; n.life -= dt; n.y += n.vy * dt;
      if (n.life <= 0) { st.notes.splice(i, 1); continue; }
      ctx.globalAlpha = clamp(n.life / 1.5, 0, 1); ctx.fillStyle = n.col; ctx.fillText(n.sym, n.x, n.y);
    }
    ctx.restore();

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
      contestants: buildContestants(contest, playerFish, basePlayerScore, rivalsList),
      round: 1,
      stage: 'pick',
      theme: null,
      pickedMove: null,
      rhythmPos: 0.1,
      rhythmDir: 1,
      rhythmSpeed: 1.4,
      revealT: 0,
      totalBonus: 0,
      lastFeedback: '',
      committed: false,
      onComplete,
      result: null,
      ordered: null,
      t: 0,
      notes: [],
      confetti: [],
    };
    st.theme = pickRoundTheme(1);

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
      if (st && st.stage === 'rhythm' && e.code === 'Space') {
        e.preventDefault();
        hitRhythm();
      }
    });
  }

  window.FestivalStage = { playInteractive, chooseMove, hitRhythm, skip: skipToPodium, close };
})();
