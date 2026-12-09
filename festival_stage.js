'use strict';
// FestivalStage: Dedicated underwater concert arena for Tides of Civilization contests.
// Features: 5-member Ocean Band + original Happy Fish music, 5 NPC rivals with real fish sprites,
// 3-round tournament (Vòng Loại 6->4 -> Bán Kết 4->2 -> Chung Kết 1v1 & Trao Cúp), judge scorecards & confetti!
(() => {
  const W = 760, H = 410;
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

  function buildContestants(contest, playerFish, ranking) {
    const allIds = Object.keys(SPECIES).map(Number).sort((a, b) => a - b);
    const playerSpeciesId = playerFish?.id || world.fishes.find(f => !f.isBoss)?.id || allIds[0];
    const seedBase = (world.dayCount || 1) * 31 + contest.id.length * 17;
    return ranking.map((r, rankIdx) => {
      const spId = r.player
        ? playerSpeciesId
        : allIds[Math.floor(hashNum(seedBase + rankIdx * 13) * allIds.length)];
      const spName = SPECIES[spId]?.profile?.vi || 'Cá Đại Dương';
      return {
        name: r.name,
        fishLabel: r.player ? (playerFish ? playerFish.name : 'Đội hình Bể') : spName,
        speciesId: spId,
        player: !!r.player,
        finalScore: r.score,
        finalRank: rankIdx + 1, // 1..6
        // Progressive round scores (build tension across rounds!)
        r1: Math.max(30, Math.min(99, Math.round(r.score * (0.86 + hashNum(seedBase + rankIdx * 7) * 0.14)))),
        r2: Math.max(35, Math.min(99, Math.round(r.score * (0.93 + hashNum(seedBase + rankIdx * 11) * 0.08)))),
        r3: r.score,
        eliminatedRound: rankIdx >= 4 ? 1 : (rankIdx >= 2 ? 2 : 0),
        x: 110 + (rankIdx % 3) * 260,
        y: 120 + Math.floor(rankIdx / 3) * 95,
        phase: rankIdx * 1.1,
      };
    });
  }

  function close() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    stopMusic();
    st = null;
    const dlg = document.getElementById('festivalStageModal');
    if (dlg?.open) dlg.close();
  }

  function cheer() {
    if (!st || st.phase === 'podium') return;
    st.cheers++;
    soundEffect?.('ui');
    for (let i = 0; i < 10; i++) {
      st.confetti.push({
        x: W * 0.5 + (Math.random() - 0.5) * 360,
        y: H - 70,
        vx: (Math.random() - 0.5) * 140,
        vy: -160 - Math.random() * 140,
        col: ['#fde047', '#f472b6', '#38bdf8', '#4ade80', '#c084fc'][i % 5],
        r: 4 + Math.random() * 3,
        life: 1.6,
      });
    }
    const status = document.getElementById('festStageStatus');
    if (status) status.textContent = `👏 Khán giả cổ vũ cuồng nhiệt! (×${st.cheers}) — Dàn nhạc chơi sung hơn!`;
  }

  function skipToPodium() {
    if (!st) return;
    st.phase = 'podium';
    st.phaseT = 0;
    spawnFireworks(48);
    updateBanner();
  }

  function spawnFireworks(n = 36) {
    if (!st) return;
    const cols = ['#fde047', '#f472b6', '#38bdf8', '#4ade80', '#fb923c', '#c084fc'];
    for (let i = 0; i < n; i++) {
      st.confetti.push({
        x: 120 + Math.random() * (W - 240),
        y: 40 + Math.random() * 110,
        vx: (Math.random() - 0.5) * 160,
        vy: -40 + Math.random() * 120,
        col: cols[i % cols.length],
        r: 3.5 + Math.random() * 3.5,
        life: 2.2 + Math.random() * 1.4,
      });
    }
  }

  function updateBanner() {
    const title = document.getElementById('festStagePhase');
    const status = document.getElementById('festStageStatus');
    const skipBtn = document.getElementById('festSkipBtn');
    const closeBtn = document.getElementById('festCloseBtn');
    if (!st) return;
    if (st.phase === 'r1') {
      if (title) title.textContent = `🎪 VÒNG 1: VÒNG LOẠI (6 → 4) · ${st.contest.icon} ${st.contest.name}`;
      if (status) status.textContent = '6 thí sinh tiến vào sân khấu đại dương! Ban giám khảo đang chấm điểm chọn Top 4...';
    } else if (st.phase === 'r2') {
      if (title) title.textContent = `🔥 VÒNG 2: BÁN KẾT (4 → 2) · ${st.contest.icon} ${st.contest.name}`;
      if (status) status.textContent = 'Top 4 trình diễn kỹ năng đặc trưng dưới ánh đèn sân khấu! Chọn 2 cái tên vào Chung Kết...';
    } else if (st.phase === 'r3') {
      if (title) title.textContent = `👑 VÒNG 3: CHUNG KẾT 1v1 · ${st.contest.icon} ${st.contest.name}`;
      if (status) status.textContent = '2 ứng viên xuất sắc nhất so tài trực tiếp giữa sân khấu! Dàn nhạc cao trào...';
    } else {
      const medal = st.rank === 1 ? '🥇 VÔ ĐỊCH!' : (st.rank === 2 ? '🥈 Á QUÂN!' : (st.rank === 3 ? '🥉 HẠNG 3!' : `Hạng ${st.rank}/6`));
      if (title) title.textContent = `🏆 TRAO GIẢI: ${medal} · ${st.contest.name}`;
      if (status) status.textContent = `Điểm chung cuộc: ${st.score}/100 · Giải thưởng: ${FishEconomy.fmt(st.prize)}${st.rank === 1 ? ' + Danh hiệu Vô địch!' : ''}`;
      if (skipBtn) skipBtn.hidden = true;
      if (closeBtn) closeBtn.textContent = '🎉 Nhận giải & Đóng';
    }
  }

  function drawStage(dt) {
    if (!st) return;
    const cv = document.getElementById('festivalCanvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    st.t += dt;
    st.phaseT += dt;

    // Auto-advance tournament rounds cleanly
    if (st.phase === 'r1' && st.phaseT >= 4.2) {
      st.phase = 'r2'; st.phaseT = 0;
      soundEffect?.('ui');
      spawnFireworks(18);
      updateBanner();
    } else if (st.phase === 'r2' && st.phaseT >= 4.2) {
      st.phase = 'r3'; st.phaseT = 0;
      soundEffect?.('ui');
      spawnFireworks(24);
      updateBanner();
    } else if (st.phase === 'r3' && st.phaseT >= 4.2) {
      st.phase = 'podium'; st.phaseT = 0;
      soundEffect?.(st.rank <= 3 ? 'birth' : 'ui');
      spawnFireworks(55);
      updateBanner();
    }

    // 1. Dedicated Royal Underwater Concert Arena Map
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#071b36');
    bg.addColorStop(0.58, '#0c2f59');
    bg.addColorStop(1, '#081b30');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Sweeping concert spotlights from top
    const spotCols = ['rgba(253, 224, 71, 0.14)', 'rgba(244, 114, 182, 0.14)', 'rgba(56, 189, 248, 0.15)'];
    for (let i = 0; i < 3; i++) {
      const sx = W * (0.2 + i * 0.3);
      const sway = Math.sin(st.t * (1.1 + i * 0.3) + i * 2) * 110;
      ctx.fillStyle = spotCols[i];
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + sway - 95, H);
      ctx.lineTo(sx + sway + 95, H);
      ctx.closePath();
      ctx.fill();
    }

    // Royal underwater amphitheater stage floor + red carpet
    ctx.fillStyle = '#142f4f';
    ctx.beginPath();
    ctx.ellipse(W * 0.5, H - 36, W * 0.48, 54, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Decorative stage pillars on left/right
    ctx.fillStyle = 'rgba(125, 211, 252, 0.12)';
    ctx.fillRect(16, 40, 26, H - 90);
    ctx.fillRect(W - 42, 40, 26, H - 90);

    // 2. Judges Booth at top-center
    ctx.save();
    ctx.fillStyle = 'rgba(10, 25, 47, 0.78)';
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 1.5;
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(W * 0.5 - 175, 10, 350, 32, 16); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 12px system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('👑 Giám khảo: Lady Pearl · 🔬 Prof. Neris · 🧜‍♀️ Mira', W * 0.5, 30);
    ctx.restore();

    // 3. Draw Contestants according to current round
    const beat = Math.abs(Math.sin(st.t * 6.4));
    const revealScores = st.phaseT >= 1.7 || st.phase === 'podium';

    if (st.phase === 'podium') {
      // Draw Top 3 Podium!
      const top3 = st.contestants.slice(0, 3);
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
        ctx.strokeStyle = sl.col;
        ctx.lineWidth = 2.5;
        ctx.fillRect(sl.x - 68, py, 136, sl.h);
        ctx.strokeRect(sl.x - 68, py, 136, sl.h);
        const im = getFishImg(c.speciesId);
        const bob = Math.sin(st.t * 4 + sl.idx) * 6;
        if (im && im.complete && im.naturalWidth > 0) {
          ctx.drawImage(im, sl.x - 44, py - 74 + bob, 88, 68);
        }
        ctx.fillStyle = sl.col;
        ctx.font = 'bold 13px system-ui,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(sl.medal, sl.x, py + 22);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 12px system-ui,sans-serif';
        ctx.fillText(c.player ? `⭐ ${c.name} (${c.fishLabel})` : c.name, sl.x, py + 40);
        ctx.fillStyle = '#bae6fd';
        ctx.font = '11px system-ui,sans-serif';
        ctx.fillText(`${c.finalScore} điểm`, sl.x, py + 55);
      }
    } else {
      const activeList = st.phase === 'r1'
        ? st.contestants
        : st.phase === 'r2'
          ? st.contestants.filter(c => c.eliminatedRound !== 1)
          : st.contestants.filter(c => c.eliminatedRound === 0);
      const cols = activeList.length === 6 ? 3 : (activeList.length === 4 ? 2 : 2);
      activeList.forEach((c, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const spacingX = cols === 3 ? 220 : 280;
        const startX = W * 0.5 - ((cols - 1) * spacingX) * 0.5;
        const baseY = activeList.length === 2 ? 170 : (115 + row * 102);
        const raceX = st.contest.id === 'speed' ? Math.sin(st.t * 3.8 + c.phase) * 34 : Math.sin(st.t * 2.2 + c.phase) * 14;
        const cx = startX + col * spacingX + raceX;
        const cy = baseY + Math.sin(st.t * 3.1 + c.phase) * 7;
        const isOut = revealScores && ((st.phase === 'r1' && c.eliminatedRound === 1) || (st.phase === 'r2' && c.eliminatedRound === 2));
        const sc = st.phase === 'r1' ? c.r1 : (st.phase === 'r2' ? c.r2 : c.r3);

        ctx.save();
        if (isOut) ctx.globalAlpha = 0.42;
        // Player golden spotlight halo
        if (c.player) {
          ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
          ctx.beginPath(); ctx.arc(cx, cy, 48 + beat * 5, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(cx, cy, 46, 0, Math.PI * 2); ctx.stroke();
        }
        const im = getFishImg(c.speciesId);
        const sz = activeList.length === 2 ? 1.22 : 1.0;
        if (im && im.complete && im.naturalWidth > 0) {
          ctx.drawImage(im, cx - 42 * sz, cy - 32 * sz, 84 * sz, 64 * sz);
        } else {
          ctx.fillStyle = c.player ? '#fde047' : '#38bdf8';
          ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.fill();
        }
        // Nameplate
        ctx.font = 'bold 11.5px system-ui,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = c.player ? '#fde047' : '#e2e8f0';
        ctx.fillText(c.player ? `⭐ BẠN · ${c.fishLabel}` : `${c.name} (${c.fishLabel})`, cx, cy + 44 * sz);

        // Judge scorecard flip!
        if (revealScores) {
          ctx.fillStyle = isOut ? '#991b1b' : (c.player ? '#15803d' : '#1e3a8a');
          ctx.strokeStyle = isOut ? '#fca5a5' : '#fde047';
          ctx.lineWidth = 1.5;
          ctx.fillRect(cx - 38, cy - 52 * sz, 76, 22);
          ctx.strokeRect(cx - 38, cy - 52 * sz, 76, 22);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 12px system-ui,sans-serif';
          ctx.fillText(isOut ? `❌ ${sc}đ` : `✨ ${sc}đ`, cx, cy - 37 * sz);
        }
        ctx.restore();
      });
    }

    // 4. 5-Member Ocean Band dancing at the bottom stage!
    ensureBandSprites();
    for (let b = 0; b < 5; b++) {
      const frames = BAND_SPR[b];
      const im = frames[Math.floor(st.t * 7 + b) % 4];
      const bx = W * 0.5 + (b - 2) * 118;
      const by = H - 46 - beat * 10;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(Math.sin(st.t * 6.4 + b * 0.9) * 0.08);
      if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, -36, -32, 72, 64);
      ctx.restore();
    }

    // Floating musical notes
    if (Math.random() < dt * 7) {
      const b = Math.floor(Math.random() * 5);
      st.notes.push({
        x: W * 0.5 + (b - 2) * 118 + (Math.random() - 0.5) * 24,
        y: H - 72,
        vy: -38 - Math.random() * 20,
        sym: ['♪', '♫', '♬'][Math.floor(Math.random() * 3)],
        col: ['#f472b6', '#fde047', '#38bdf8', '#a78bfa'][Math.floor(Math.random() * 4)],
        life: 1.5,
      });
    }
    ctx.save();
    ctx.font = 'bold 17px system-ui,sans-serif';
    ctx.textAlign = 'center';
    for (let i = st.notes.length - 1; i >= 0; i--) {
      const n = st.notes[i];
      n.life -= dt; n.y += n.vy * dt;
      if (n.life <= 0) { st.notes.splice(i, 1); continue; }
      ctx.globalAlpha = clamp(n.life / 1.5, 0, 1);
      ctx.fillStyle = n.col;
      ctx.fillText(n.sym, n.x, n.y);
    }
    ctx.restore();

    // 5. Confetti & cheer particles
    ctx.save();
    for (let i = st.confetti.length - 1; i >= 0; i--) {
      const p = st.confetti[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 120 * dt;
      if (p.life <= 0) { st.confetti.splice(i, 1); continue; }
      ctx.globalAlpha = clamp(p.life, 0, 1);
      ctx.fillStyle = p.col;
      ctx.fillRect(p.x, p.y, p.r, p.r * 1.4);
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

  function show(contest, playerFish, result) {
    if (typeof document === 'undefined' || typeof requestAnimationFrame !== 'function') return false;
    const dlg = document.getElementById('festivalStageModal');
    const cv = document.getElementById('festivalCanvas');
    if (!dlg || !cv) return false;

    ensureBandSprites();
    st = {
      contest,
      rank: result.rank,
      score: result.score,
      prize: result.prize,
      contestants: buildContestants(contest, playerFish, result.ranking || []),
      phase: 'r1',
      phaseT: 0,
      t: 0,
      cheers: 0,
      notes: [],
      confetti: [],
    };
    const skipBtn = document.getElementById('festSkipBtn');
    const closeBtn = document.getElementById('festCloseBtn');
    if (skipBtn) skipBtn.hidden = false;
    if (closeBtn) closeBtn.textContent = 'Đóng';

    if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
    updateBanner();
    startMusic();
    lastTs = performance.now();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
    return true;
  }

  window.FestivalStage = { show, close, cheer, skip: skipToPodium };
})();
