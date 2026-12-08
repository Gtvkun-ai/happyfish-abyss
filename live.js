'use strict';

// ============================================================================
// HappyFish Abyss — TikTok LIVE Fullscreen Engine, Auto-Director & Gift Bridge
// Clean viewer-only fullscreen mode (?live=1 or L key), hidden Host Panel (H),
// TikFinity WebSocket (ws://localhost:21213/), and dual-window BroadcastChannel.
// ============================================================================

const LIVE_GROUPS = {
  prey:     [1014613, 1014178, 1013852, 1014565, 1014278, 1013918, 1013626],          // 7 Cá đàn (1 xu Rose)
  support:  [1013405, 1013895, 1013788, 1014343, 1013409, 1014540, 1013064, 1013824], // 8 Dọn bể & Cộng sinh (1 xu TikTok)
  bottom:   [1013174, 1014112, 1014078, 1013617, 1013498, 1014184, 1014690],          // 7 Tầng đáy (5 xu Finger Heart)
  fighter:  [1013546, 1014681, 1013427, 1013648, 1013877, 1013423, 1013129],          // 7 Chiến binh (10 xu Boxing/Rosa)
  predator: [1013504, 1014144, 1014243, 1013375, 1014405, 1014595, 1014252],          // 7 Săn mồi đỉnh (20 xu Perfume)
};

const LIVE_MAP_ORDER = ['601051', '601120', '201014', '601001'];

const liveState = {
  active: false,
  director: true,
  showLegend: false,      // Static demo bar hidden by default (press D)
  showTicker: true,       // Ultra-slim 42px auto-scrolling official TikTok 3D gift ticker (press M to toggle)
  cleanHud: false,        // Ultra-clean mode (?clean=1): hides all HUD for custom TikTok overlays.
  voiceOn: true,          // Vietnamese AI Voice MC (donate thank-you + live ecosystem commentary)
  portraitPreview: false,
  wsUrl: 'ws://localhost:21213/',
  ws: null,
  wsConnected: false,
  wsAutoReconnect: false,
  wsRetryTimer: null,
  likeBuffer: 0,
  totalLikes: 0,
  totalGifts: 0,
  totalCoins: 0,
  queue: [],
  queueCd: 0,
  giftStreaks: new Map(), // key -> last repeatCount handled
  graveyard: new Map(),   // ownerLower -> fallen viewer champion for Revive!
  chatCd: new Map(),      // ownerLower -> timestamp (sec) of last free chat command
  lastLikeBeamAt: 0,      // throttle Like-to-Boss energy beams cleanly
  // Auto-Director camera state
  dir: {
    targetUid: null,
    targetX: 1300,
    targetY: 780,
    targetZoom: 0.78,
    priority: 0,      // 0=scenic, 1=action/king, 2=kill/frenzy, 3=VIP gift
    holdLeft: 0,
    pauseLeft: 0,     // pauses briefly if host drags camera manually
    scenicPhase: 0,
    scanCd: 0,
  },
  hudTick: 0,
  commentCd: 6,
  envWarnCd: 0,
  rrIndex: { prey: 0, support: 0, bottom: 0, fighter: 0, predator: 0 },
};
window.liveState = liveState;

// ============================================================================
// Vietnamese AI Voice MC (Donate Thank-You + Live Ecosystem Commentary)
// Strictly Vietnamese only — NEVER falls back to English Hazel/Zira!
// Tier 1: Browser Vietnamese Neural Voice (Edge HoaiMy / NamMinh, Google vi-VN)
// Tier 2: Optional local Neural TTS server (http://localhost:21214/tts)
// Tier 3: Instant Vietnamese <audio> TTS fallback (works in Chrome & OBS!)
// ============================================================================
const LiveVoice = (() => {
  const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
  let userPickedUri = '';
  let speaking = false;
  let activeAudio = null;
  let q = []; // { text, priority }

  function listViVoices() {
    if (!synth || !synth.getVoices) return [];
    const all = synth.getVoices() || [];
    const vi = all.filter(v => /^vi\b|^vi[-_]/i.test(v.lang || '') || /vietnam|hoaimy|namminh/i.test(v.name || ''));
    return vi.sort((a, b) => {
      const score = v => (/natural|online|neural|hoaimy|namminh/i.test(v.name) ? 3 : /google/i.test(v.name) ? 2 : 1);
      return score(b) - score(a);
    });
  }

  function pickViVoice() {
    const vi = listViVoices();
    if (!vi.length) return null;
    if (userPickedUri) {
      const found = vi.find(v => v.voiceURI === userPickedUri);
      if (found) return found;
    }
    return vi[0];
  }

  function populateSelect() {
    const sel = document.getElementById('liveVoiceSelect');
    if (!sel) return;
    const vi = listViVoices();
    const opts = [];
    for (const v of vi) opts.push(`<option value="web:${v.voiceURI}">🇻🇳 ${v.name}</option>`);
    opts.push('<option value="gtts">🇻🇳 Giọng Tiếng Việt Online (Chị Google)</option>');
    opts.push('<option value="local">🎙️ Local AI Server (localhost:21214)</option>');
    sel.innerHTML = opts.join('');
    if (userPickedUri === '__gtts__') sel.value = 'gtts';
    else if (userPickedUri === '__local__') sel.value = 'local';
    else if (vi.length) {
      const chosen = pickViVoice();
      sel.value = 'web:' + chosen.voiceURI;
    } else {
      // Chrome on Windows has no local vi-VN SAPI voice -> auto-select Vietnamese online voice (NEVER English Hazel/Zira!)
      sel.value = 'gtts';
    }
  }

  function setVoiceUri(val) {
    if (val === 'gtts') userPickedUri = '__gtts__';
    else if (val === 'local') userPickedUri = '__local__';
    else if (String(val).startsWith('web:')) userPickedUri = val.slice(4);
    else userPickedUri = '';
    speak('Xin chào cả nhà, MC bể cá đại dương đã sẵn sàng!', 3, true);
  }

  function playAudioUrl(url, onDone) {
    if (typeof Audio === 'undefined') { onDone(false); return; }
    try {
      const a = new Audio();
      a.crossOrigin = null;
      a.preload = 'auto';
      a.volume = 0.95;
      activeAudio = a;
      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        if (activeAudio === a) activeAudio = null;
        onDone(ok);
      };
      a.onended = () => done(true);
      a.onerror = () => done(false);
      a.src = url;
      const p = a.play();
      if (p && typeof p.catch === 'function') p.catch(() => done(false));
    } catch (_) {
      onDone(false);
    }
  }

  function speakViaGtts(text, done) {
    // Split gently at <=175 chars for reliable Vietnamese audio playback
    const chunks = [];
    let rest = text;
    while (rest.length > 175) {
      let cut = rest.lastIndexOf(' ', 175);
      if (cut < 60) cut = 175;
      chunks.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    if (rest) chunks.push(rest);
    let idx = 0;
    const nextChunk = () => {
      if (!liveState.voiceOn || idx >= chunks.length) { done(); return; }
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=vi&q=${encodeURIComponent(chunks[idx++])}`;
      playAudioUrl(url, (ok) => { if (ok) nextChunk(); else done(); });
    };
    nextChunk();
  }

  function flushNext() {
    if (!liveState.voiceOn || !q.length) { speaking = false; return; }
    q.sort((a, b) => b.priority - a.priority);
    const item = q.shift();
    const finish = () => { speaking = false; setTimeout(flushNext, 160); };
    speaking = true;

    // Mode 1: Local Neural TTS server (explicitly chosen by host)
    if (userPickedUri === '__local__') {
      const url = `http://localhost:21214/tts?text=${encodeURIComponent(item.text)}`;
      playAudioUrl(url, (ok) => { if (ok) finish(); else speakViaGtts(item.text, finish); });
      return;
    }

    // Mode 2: Native browser Vietnamese voice (e.g. Microsoft HoaiMy / NamMinh on Edge, Google vi-VN)
    const viVoice = userPickedUri === '__gtts__' ? null : pickViVoice();
    if (viVoice && synth) {
      try {
        const u = new SpeechSynthesisUtterance(item.text);
        u.voice = viVoice;
        u.lang = viVoice.lang || 'vi-VN';
        u.rate = 1.08;
        u.pitch = 1.02;
        u.volume = 0.95;
        u.onend = u.onerror = finish;
        synth.speak(u);
        return;
      } catch (_) {}
    }

    // Mode 3: Vietnamese Online TTS fallback (works in Chrome/OBS even when Windows lacks vi-VN voices!)
    speakViaGtts(item.text, finish);
  }

  function speak(text, priority = 2, interrupt = false) {
    if (!liveState.voiceOn || !text) return false;
    const cleanText = String(text).replace(/@/g, '').replace(/\s+/g, ' ').trim();
    if (!cleanText) return false;
    if (interrupt && speaking) {
      try { synth?.cancel(); } catch (_) {}
      if (activeAudio) { try { activeAudio.pause(); } catch (_) {} activeAudio = null; }
      speaking = false;
      q = [];
    }
    if (q.length >= 2) {
      if (priority <= q[q.length - 1].priority) return false;
      q.pop();
    }
    q.push({ text: cleanText, priority });
    if (!speaking) flushNext();
    return true;
  }

  function stop() {
    q = [];
    speaking = false;
    try { synth?.cancel(); } catch (_) {}
    if (activeAudio) { try { activeAudio.pause(); } catch (_) {} activeAudio = null; }
  }

  if (synth && typeof synth.addEventListener === 'function') {
    synth.addEventListener('voiceschanged', populateSelect);
  }
  return { speak, stop, populateSelect, setVoiceUri, listViVoices, pickViVoice };
})();

window.setLiveVoiceUri = (uri) => LiveVoice.setVoiceUri(uri);
window.liveSpeak = (text, priority = 2) => LiveVoice.speak(text, priority);

// Expose cleanly on world so render.js / main.js can inspect live state
if (typeof world !== 'undefined') world.live = liveState;

// Dual-window sync: Host can open a second tab to trigger gifts/settings without touching the OBS Live tab!
const liveChannel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('happyfish-live') : null;
if (liveChannel) {
  liveChannel.onmessage = (ev) => {
    const msg = ev.data;
    if (!msg || !msg.type) return;
    if (msg.type === 'tiktokEvent' && liveState.active) handleTikTokEvent(msg.payload, false);
    else if (msg.type === 'triggerEvent' && liveState.active) window.triggerEvent?.(msg.key, msg.caller || null);
    else if (msg.type === 'stopEvent' && liveState.active) window.stopActiveEvent?.();
    else if (msg.type === 'startDuel' && liveState.active) window.startArenaDuel?.(msg.caller || null);
    else if (msg.type === 'resetLive' && liveState.active) loadLiveStarterPreset(false);
    else if (msg.type === 'setOption' && liveState.active) {
      if (msg.key === 'director') setLiveDirector(msg.val, false);
      if (msg.key === 'legend') setLiveLegend(msg.val, false);
      if (msg.key === 'ticker') setLiveTicker(msg.val, false);
      if (msg.key === 'cleanHud') setLiveCleanHud(msg.val, false);
      if (msg.key === 'voice') setLiveVoice(msg.val, false);
      if (msg.key === 'portrait') setLivePortrait(msg.val, false);
      if (msg.key === 'bgId') setBgTheme(msg.val);
    }
  };
}

function cleanUser(raw) {
  const s = String(raw || 'Viewer').trim().replace(/^@+/, '');
  return s ? '@' + s.slice(0, 16) : '@Viewer';
}

function pickNextSpecies(groupKey) {
  const arr = LIVE_GROUPS[groupKey] || LIVE_GROUPS.prey;
  const idx = (liveState.rrIndex[groupKey] || 0) % arr.length;
  liveState.rrIndex[groupKey] = idx + 1;
  return arr[idx];
}

function makeRoomForViewerFish() {
  const totalSlots = world.fishes.length + (world.eggs ? world.eggs.length : 0);
  if (totalSlots < 65) return true;
  // Evict weakest/oldest unowned wild fish (never evict the 2 seabed keepers!)
  const wild = world.fishes
    .filter(f => !f.ownerName && !f.isBoss && !f.isKeeper)
    .sort((a, b) => (a.kills - b.kills) || (a.hp / a.maxHp - b.hp / b.maxHp) || (b.age - a.age));
  if (!wild.length) return false;
  const idx = world.fishes.indexOf(wild[0]);
  if (idx >= 0) world.fishes.splice(idx, 1);
  return true;
}

function buffViewerOwnedFish(owner, bonusExp = 28, healPct = 0.40, buffSec = 8.0) {
  if (!owner) return null;
  const key = owner.toLowerCase();
  const mine = world.fishes
    .filter(f => f.ownerName && f.ownerName.toLowerCase() === key)
    .sort((a, b) => ((b.level || 1) - (a.level || 1)) || (b.kills - a.kills) || (b.maxHp - a.maxHp));
  if (!mine.length) return null;
  const f = mine[0];
  f.hp = Math.min(f.maxHp, f.hp + f.maxHp * healPct);
  f.hunger = Math.min(100, f.hunger + 28);
  f.ichTimer = 0;
  f.buffTimer = Math.max(f.buffTimer || 0, buffSec);
  window.grantFishExp?.(f, bonusExp);
  world.shockwaves.push({ x: f.x, y: f.y, r: 10, maxR: 72, life: 0.45, maxLife: 0.45, color: '#38bdf8' });
  addPopup(f.x, f.y - 30, `⚡ BUFF +${bonusExp} EXP!`, '#7dd3fc');
  return f;
}

function spawnViewerFish(groupKey, owner, opts = {}) {
  if (!makeRoomForViewerFish()) return null;
  const ownerKey = (owner || '').toLowerCase();
  const fallen = !opts.speciesId ? liveState.graveyard.get(ownerKey) : null;
  const isRevive = !!fallen;
  // Also buff viewer's strongest living fish if they already own one!
  if (!isRevive) buffViewerOwnedFish(owner, opts.isBoss ? 65 : 22, 0.30, 6.5);

  const spId = isRevive ? fallen.speciesId : (opts.speciesId || pickNextSpecies(groupKey));
  const spanX = Math.min(460, (world.vw / Math.max(0.4, world.cam.zoom)) * 0.55);
  const x = clamp(opts.x ?? (world.cam.x + (Math.random() - 0.5) * spanX), 130, world.w - 130);
  const y = opts.y; // let spawnFish choose proper depth layer (crawlers on floor, surface on top, etc.)
  const growth = opts.growth ?? (opts.isBoss || fallen?.isBoss ? 1.15 : 0.96);
  const fish = spawnFish(spId, x, y, growth, false, null, null, !!(opts.isBoss || fallen?.isBoss));
  if (!fish) return null;

  fish.ownerName = owner;
  fish.name = `${owner} · ${fish.p.vi.split(' ').slice(0, 3).join(' ')}`;
  if (opts.gender) fish.gender = opts.gender;

  if (isRevive) {
    liveState.graveyard.delete(ownerKey);
    fish.kills = fallen.kills || 0;
    fish.exp = Math.round((fallen.exp || 0) * 0.85);
    fish.level = Math.max(1, fallen.level || 1);
    const tier = window.getEvoTier ? window.getEvoTier(fish.level) : { hpMul: 1 };
    fish.maxHp = fish.p.hp * fish.growth * fish.genes.sizeGene * tier.hpMul * ((opts.isBoss || fallen.isBoss) ? 1.25 : 1);
    fish.hp = fish.maxHp;
    fish.buffTimer = 8.0;
    if (fallen.isBoss) opts = { ...opts, isBoss: true };
    world.shockwaves.push({ x: fish.x, y: fish.y, r: 14, maxR: 130, life: 0.65, maxLife: 0.65, color: '#34d399' });
    addPopup(fish.x, fish.y - 46, `♻️ HỒI SINH Lv.${fish.level}!`, '#6ee7b7');
    pushLiveToast('♻️', `<b>${owner}</b> vừa <b>HỒI SINH ${fish.p.vi} Lv.${fish.level}</b> giữ nguyên cấp!`, 'boss');
    LiveVoice.speak(`Huyền thoại trở lại! Cá cấp ${fish.level} của ${owner.replace(/^@/, '')} đã chính thức hồi sinh!`, 3, true);
  }

  if (opts.isBoss) {
    fish.isBoss = true;
    fish.genes.sizeGene = 1.34;
    fish.genes.speedGene = 1.28;
    fish.genes.immuneGene = 1.75;
    fish.genes.aggressionOffset = clamp(fish.genes.aggressionOffset + 25, 15, 65);
    const palette = opts.tint || [[1.26, 1.12, 0.50], [1.26, 0.64, 0.70], [0.90, 0.72, 1.26]][Math.floor(Math.random() * 3)];
    fish.genes.tint = [...palette];
    fish.genes.colorLabel = 'Hoàng Kim Boss';
    fish.genes.mutations = ['Boss Hoàng Kim'];
    const tier = window.getEvoTier ? window.getEvoTier(fish.level) : { hpMul: 1 };
    fish.maxHp = fish.p.hp * fish.growth * fish.genes.sizeGene * tier.hpMul * 1.25;
    fish.hp = fish.maxHp;
    fish.speedMul = fish.genes.speedGene;
    fish.kills = Math.max(fish.kills, 2); // wears golden crown!
    window.grantFishExp?.(fish, 90, true);
    world.shockwaves.push({ x: fish.x, y: fish.y, r: 14, maxR: 120, life: 0.6, maxLife: 0.6, color: 'rgba(251, 191, 36, 0.95)' });
    world.shake = Math.min(8, world.shake + 5);
  } else if (!isRevive) {
    if (world.eventState?.active === 'golden_rush') {
      window.grantFishExp?.(fish, 26, true); // x3 during golden_rush => 78 EXP -> instant Lv.2!
      addPopup(fish.x, fish.y - 48, '🐉 GIỜ VÀNG Lv.2!', '#fde047');
    }
    world.shockwaves.push({ x: fish.x, y: fish.y, r: 10, maxR: 62, life: 0.42, maxLife: 0.42, color: 'rgba(56, 189, 248, 0.85)' });
  }

  addPopup(fish.x, fish.y - 32, opts.isBoss ? `👑 BOSS ${owner}!` : `${opts.icon || '🐟'} ${owner}`, opts.isBoss ? '#fbbf24' : '#7dd3fc');
  soundEffect(opts.isBoss ? 'mutation' : 'spawn', fish.x, fish.y, fishSize(fish) / 100);
  if (opts.spotlightSec && liveState.director) {
    setDirectorSpotlight(fish, opts.spotlightSec, opts.isBoss ? 4 : (opts.priority || 3), opts.zoom || 1.0);
  }
  return fish;
}

function setDirectorSpotlight(fish, sec = 5, priority = 3, zoomMul = 1.18) {
  const d = liveState.dir;
  if (!fish || (d.holdLeft > 0 && d.priority > priority)) return;
  const base = typeof coverCamZoom === 'function' ? coverCamZoom() : 1;
  d.targetUid = fish.uid;
  d.targetX = fish.x;
  d.targetY = fish.y;
  d.targetZoom = Math.max(base, base * (zoomMul > 1.5 ? 1.25 : Math.max(1.02, zoomMul)));
  d.priority = priority;
  d.holdLeft = sec;
}

// Hook called from main.js killFish() to remember fallen viewer champions for Revive!
window.onLiveFishDied = (victim, killer, reason) => {
  if (!victim || !victim.ownerName) return;
  if ((victim.level || 1) >= 2 || victim.kills >= 1 || victim.isBoss) {
    liveState.graveyard.set(victim.ownerName.toLowerCase(), {
      speciesId: victim.id,
      level: victim.level || 1,
      exp: victim.exp || 0,
      kills: victim.kills || 0,
      isBoss: !!victim.isBoss,
      diedAt: world.timeSec,
      vi: victim.p.vi,
    });
    window.saveLivePersistence?.(liveState.graveyard, true);
    if (liveState.active) {
      pushLiveToast('🪦', `<b>${victim.ownerName}</b> (Lv.${victim.level || 1}) đã ngã xuống — thả lại quà để <b>HỒI SINH</b> giữ cấp!`, 'warn');
    }
  }
};

// Hook called from main.js grantFishExp() on Level Up!
window.onLiveEvolution = (fish, tier) => {
  if (!fish) return;
  if (fish.ownerName) {
    window.recordHallOfFame?.(fish.ownerName, { level: tier.lv });
    pushLiveToast('✨', `<b>${fish.ownerName}</b> tiến hoá <b>Lv.${tier.lv} ${tier.title}</b>!`, tier.lv >= 4 ? 'boss' : 'good');
    if (liveState.active && liveState.director && tier.lv >= 3) {
      setDirectorSpotlight(fish, 5.0, tier.lv >= 5 ? 4 : 3, 1.06);
    }
    if (liveState.active && (tier.lv >= 3 || liveState.commentCd <= 0)) {
      liveState.commentCd = 8;
      LiveVoice.speak(`Quá đỉnh! Cá của ${fish.ownerName.replace(/^@/, '')} vừa tiến hoá lên cấp ${tier.lv} ${tier.title}!`, tier.lv >= 5 ? 4 : 2, tier.lv >= 5);
    }
  }
};

// Hook called from main.js killFish() so Auto-Director + AI MC immediately report dramatic kills!
window.onLiveKill = (killer, victim) => {
  if (killer?.ownerName) window.recordHallOfFame?.(killer.ownerName, { kills: 1, level: killer.level || 1 });
  if (!liveState.active) return;
  if (liveState.director && killer) setDirectorSpotlight(killer, 5.2, 2, 1.02);
  if (!killer) return;
  const kLbl = killer.ownerName ? `${killer.ownerName} (${killer.p.vi})` : killer.p.vi;
  const vLbl = victim?.ownerName ? `${victim.ownerName}` : (victim?.p.vi || 'con mồi');
  if (killer.ownerName || victim?.ownerName) {
    pushLiveToast('⚔️', `<b>${kLbl}</b> vừa hạ <b>${vLbl}</b>!`, 'kill');
    if (liveState.commentCd <= 0) {
      liveState.commentCd = 11;
      const crownNote = killer.kills === 2 ? ' và chính thức lên ngôi Vua Bể!' : '!';
      LiveVoice.speak(`Gay cấn quá! Cá của ${killer.ownerName || killer.p.vi} vừa hạ gục ${victim?.ownerName ? 'cá của ' + victim.ownerName : victim?.p.vi || 'con mồi'}${crownNote}`, 1);
    }
  } else if (liveState.commentCd <= 0 && killer.kills >= 2) {
    liveState.commentCd = 15;
    LiveVoice.speak(`${killer.p.vi} vừa săn thêm một con mồi, nâng tổng số hạ gục lên ${killer.kills}!`, 1);
  }
};

// Hook called from life.js / main.js for natural ecosystem commentary (hatching, disasters, mutations)
window.onLiveEcoEvent = (kind, info = '') => {
  if (!liveState.active || liveState.commentCd > 0) return;
  if (kind === 'hatch') {
    liveState.commentCd = 14;
    LiveVoice.speak(`Tin vui! Một quả trứng dưới đáy bể vừa nở ra ${info}!`, 1);
  } else if (kind === 'disaster') {
    liveState.commentCd = 10;
    LiveVoice.speak(`Báo động! Bể cá vừa gặp biến cố ${info}! Cả nhà mau hỗ trợ cứu bể nhé!`, 2);
  } else if (kind === 'mutation') {
    liveState.commentCd = 12;
    LiveVoice.speak(`Quá hiếm! Một cá con vừa đột biến ${info}!`, 1);
  }
};

function pushLiveToast(icon, html, tone = 'info') {
  const box = document.getElementById('liveToasts');
  if (!box) return;
  const el = document.createElement('div');
  el.className = `live-toast toast-${tone}`;
  el.innerHTML = `<span class="lt-ico">${icon}</span><span class="lt-txt">${html}</span>`;
  box.prepend(el);
  while (box.children.length > 3) box.removeChild(box.lastChild);
  setTimeout(() => { el.classList.add('fade-out'); setTimeout(() => el.remove(), 320); }, 4200);
}

function dropFoodAtCamera(type, count) {
  const dropX = clamp(world.cam.x, 120, world.w - 120);
  const dropY = clamp(world.cam.y - 80, WATER_TOP + 12, world.h - SAND_H - 120);
  soundEffect(type === 'meat' ? 'meat' : 'feed', dropX, dropY);
  for (let k = 0; k < count; k++) {
    const px = dropX + (Math.random() - 0.5) * 180;
    const py = dropY + (Math.random() - 0.5) * 40;
    if (window.spawnFoodPellet) window.spawnFoodPellet(px, py, type);
    else world.pellets.push({ ...nearestFree(px, py, 3), type, onFloor: false, age: 0 });
  }
}

function quickFilterBoost(owner) {
  soundEffect('water', world.cam.x, world.cam.y);
  world.nh3 = Math.max(0, world.nh3 - 12);
  world.o2 = Math.min(100, world.o2 + 15);
  world.biofilter = Math.min(100, world.biofilter + 10);
  if (world.disaster.active === 'bubblerJam') world.disaster.timer = Math.max(1, world.disaster.timer - 6);
  for (let i = 0; i < 16; i++) {
    world.bubbles.push({
      x: clamp(world.cam.x + (Math.random() - 0.5) * 380, 60, world.w - 60),
      y: world.h - SAND_H - 14 - Math.random() * 140,
      r: 2.5 + Math.random() * 4,
      vy: -95 - Math.random() * 65,
    });
  }
  addPopup(world.cam.x, world.cam.y - 40, `🫧 ${owner} Lọc nước!`, '#67e8f9');
  pushLiveToast('🍦', `<b>${owner}</b> lọc nhanh hồ cá (-12% NH₃, +15% O₂)!`, 'good');
}

function grandTankRescue(owner) {
  soundEffect('heal', world.cam.x, world.cam.y);
  world.nh3 = Math.max(0, world.nh3 * 0.4);
  world.o2 = 100;
  world.biofilter = 100;
  world.temp = world.userTemp;
  world.bubbler = true;
  if (world.disaster.active) world.disaster.timer = Math.min(world.disaster.timer, 1);
  for (const f of world.fishes) {
    f.ichTimer = 0;
    f.venomTimer = 0;
    f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.35);
  }
  for (let i = 0; i < 3; i++) addKelp();
  const doc = spawnViewerFish('support', owner, { speciesId: 1014343, icon: '🩺', spotlightSec: 4.5, priority: 3, zoom: 0.92 });
  addPopup(world.cam.x, world.cam.y - 50, `💐 ${owner} ĐẠI TÁI TẠO BỂ!`, '#6ee7b7');
  pushLiveToast('💐', `<b>${owner}</b> cứu sạch bể (+100% O₂, trị nấm, +3 rong, +1 Cá Bác Sĩ)!`, 'good');
  return doc;
}

// ============================================================================
// Full 26-Species + Water-Care + Disaster TikTok Gift Router
// Checks high-tier / compound gifts & official giftIds FIRST so high-value gifts
// like "TikTok Universe" (44,999 xu) or "Rose Bouquet" (30 xu) NEVER misroute to 1 xu!
// ============================================================================
function resolveGiftAction(giftNameRaw, coins, giftIdRaw) {
  const name = String(giftNameRaw || '').trim().toLowerCase();
  const c = Number(coins) || 1;
  const gid = String(giftIdRaw || '');

  // 1. Official high-frequency TikTok gift IDs (language-independent!)
  if (gid === '5655') return 'rose_1';       // Rose (1)
  if (gid === '5269') return 'tiktok_1';     // TikTok (1)
  if (gid === '5827') return 'filter_1';     // Ice Cream Cone (1)
  if (gid === '7934') return 'insects_1';    // Heart Me (1)
  if (gid === '5487') return 'bottom_5';     // Finger Heart (5)
  if (gid === '5658') return 'predator_20';  // Perfume (20)
  if (gid === '5879') return 'disaster_30';  // Doughnut (30)
  if (gid === '5660') return 'boss_99';      // Hand Heart (100)

  // 2. High-tier gifts FIRST (prevents "TikTok Universe" / "Rose Bouquet" / "TikTok Cap" matching 1 xu!)
  if (c >= 199 || name.includes('sunglass') || name.includes('kính râm') || name.includes('kinh ram') || name.includes('love you')) return 'world_199';
  if (c >= 99 || name.includes('cap') || name.includes('hat') || /\bmũ\b|\bnón\b/.test(name) || name.includes('crane') || name.includes('hạc') || name.includes('hand heart') || name.includes('tay trái tim') || name.includes('confetti') || name.includes('pháo giấy')) return 'boss_99';

  // 3. 30-coin tier (check Bouquet BEFORE Rose!)
  if (name.includes('bouquet') || name.includes('bó hoa') || name.includes('bo hoa')) return 'rescue_30';
  if (name.includes('doughnut') || name.includes('donut') || name.includes('bánh vòng') || name.includes('bánh rán') || name.includes('bánh donut')) return 'disaster_30';

  // 4. 20-coin & 10-coin tiers
  if (name.includes('perfume') || name.includes('nước hoa') || name.includes('nuoc hoa')) return 'predator_20';
  if (name.includes('boxing') || name.includes('găng') || name.includes('gang') || name === 'rosa' || name.includes('dolphin') || name.includes('cá heo') || name.includes('necklace') || name.includes('vòng cổ')) return 'fighter_10';

  // 5. 5-coin tier
  if (name.includes('panda') || name.includes('gấu trúc') || name.includes('gau truc') || name.includes('speaker') || name.includes('loa')) return 'clean_5';
  if (name.includes('finger heart') || name.includes('bắn tim') || name.includes('ban tim') || name.includes('ngón tay')) return 'bottom_5';

  // 6. 1-coin tier (guarded by c <= 5 so big gifts with "rose"/"tiktok" in name never misroute!)
  if (c <= 5) {
    if (name.includes('rose') || name.includes('hoa hồng') || name.includes('hoa hong')) return 'rose_1';
    if (name === 'tiktok' || name.includes('tiktok')) return 'tiktok_1';
    if (name.includes('ice cream') || name.includes('kem') || name === 'gg') return 'filter_1';
    if (name.includes('heart me') || name.includes('yêu tôi')) return 'insects_1';
  }

  // 7. Guaranteed fallback by coin value so NO TikTok gift is ever missed!
  if (c >= 30)  return 'disaster_30';
  if (c >= 20)  return 'predator_20';
  if (c >= 10)  return 'fighter_10';
  if (c >= 5)   return 'bottom_5';
  return Math.random() < 0.55 ? 'rose_1' : 'tiktok_1';
}

function executeGiftAction(item) {
  const { action, owner, giftLabel } = item;
  const spName = owner.replace(/^@/, '');
  switch (action) {
    case 'rose_1': {
      const f = spawnViewerFish('prey', owner, { icon: '🌹', spotlightSec: 3.5, priority: 1, zoom: 0.90 });
      if (f) {
        pushLiveToast('🌹', `<b>${owner}</b> thả <b>${f.p.vi}</b> (Cá đàn)!`, 'info');
        LiveVoice.speak(`Cảm ơn ${spName} tặng hoa hồng, thả ngay ${f.p.vi} mang tên bạn!`, 2);
      }
      break;
    }
    case 'tiktok_1': {
      const f = spawnViewerFish('support', owner, { icon: '🎵', spotlightSec: 3.5, priority: 1, zoom: 0.90 });
      if (f) {
        pushLiveToast('🎵', `<b>${owner}</b> thả <b>${f.p.vi}</b> (Đội dọn bể)!`, 'good');
        LiveVoice.speak(`Cảm ơn ${spName} đã gửi đội dọn bể ${f.p.vi} giúp hồ luôn sạch đẹp!`, 2);
      }
      break;
    }
    case 'filter_1':
      quickFilterBoost(owner);
      buffViewerOwnedFish(owner, 20, 0.25, 6);
      LiveVoice.speak(`Cảm ơn ${spName} đã lọc nhanh hồ cá, nước trong và thêm oxy ngay!`, 2);
      break;
    case 'insects_1':
      world.rainTimer = Math.max(world.rainTimer, 4.5);
      addPopup(world.cam.x, WATER_TOP + 45, `🌧️ ${owner} gọi Mưa Bọ!`, '#bef264');
      pushLiveToast('🤍', `<b>${owner}</b> gọi <b>Mưa Côn Trùng</b> xuống mặt hồ!`, 'info');
      LiveVoice.speak(`Cảm ơn ${spName} đã gọi cơn mưa côn trùng cho đàn cá đớp mồi!`, 2);
      break;
    case 'bottom_5': {
      const f = spawnViewerFish('bottom', owner, { icon: '🫰', spotlightSec: 4.0, priority: 2, zoom: 0.92 });
      if (f) {
        pushLiveToast('🫰', `<b>${owner}</b> thả <b>${f.p.vi}</b> (Tầng đáy)!`, 'info');
        LiveVoice.speak(`Cảm ơn ${spName} bắn tim, thả ngay ${f.p.vi} xuống tầng đáy!`, 2);
      }
      break;
    }
    case 'clean_5':
      waterChange();
      treatIch();
      buffViewerOwnedFish(owner, 35, 0.55, 9);
      addPopup(world.cam.x, world.cam.y - 45, `💧 ${owner} Thay nước + Trị nấm!`, '#6ee7b7');
      pushLiveToast('🐼', `<b>${owner}</b> vừa <b>Thay 40% Nước + Trị Nấm</b> toàn bể!`, 'good');
      LiveVoice.speak(`Tuyệt vời! Cảm ơn ${spName} đã thay nước sạch và trị nấm cho cả bể cá!`, 2);
      break;
    case 'fighter_10': {
      const f = spawnViewerFish('fighter', owner, { icon: '🥊', spotlightSec: 4.5, priority: 3, zoom: 0.98 });
      if (f) {
        pushLiveToast('🥊', `<b>${owner}</b> thả Chiến Binh <b>${f.p.vi}</b>!`, 'warn');
        LiveVoice.speak(`Cảm ơn ${spName}! Chiến binh ${f.p.vi} đã sẵn sàng vào sân tranh top!`, 3);
      }
      break;
    }
    case 'predator_20': {
      const f = spawnViewerFish('predator', owner, { icon: '🧴', spotlightSec: 5.5, priority: 3, zoom: 1.02 });
      if (f) {
        pushLiveToast('🧴', `<b>${owner}</b> thả Săn Mồi Đỉnh <b>${f.p.vi}</b>!`, 'kill');
        LiveVoice.speak(`Trời ơi! Cảm ơn ${spName} vừa thả sát thủ săn mồi ${f.p.vi} vào đại dương!`, 3);
      }
      break;
    }
    case 'disaster_30': {
      const pool = window.DRAMATIC_DISASTER_KEYS || [];
      if (window.triggerEvent && pool.length) {
        const pick = pool[Math.floor(Math.random() * pool.length)];
        window.triggerEvent(pick, owner);
      } else {
        startDisaster();
        const title = DISASTER_DEFS[world.disaster.active]?.title || 'Thảm Họa';
        pushLiveToast('🍩', `<b>${owner}</b> triệu hồi <b>${title}</b>! Mau cứu cá!`, 'kill');
        LiveVoice.speak(`Cảnh báo khẩn cấp! ${spName} vừa triệu hồi thảm họa ${title.replace(/^[^\s]+\s/, '')}! Cả nhà mau cứu cá của mình đi!`, 3, true);
      }
      break;
    }
    case 'rescue_30':
      grandTankRescue(owner);
      LiveVoice.speak(`Đỉnh quá! Cảm ơn ${spName} đã đại tái tạo và giải cứu toàn bộ bể cá!`, 3, true);
      break;
    case 'boss_99': {
      const f = spawnViewerFish('predator', owner, { icon: '👑', isBoss: true, spotlightSec: 7.0, priority: 4, zoom: 1.06 });
      if (f) {
        pushLiveToast('🎩', `<b>👑 ${owner}</b> triệu hồi <b>BOSS ${f.p.vi} HOÀNG KIM</b>!`, 'boss');
        LiveVoice.speak(`Siêu phẩm xuất hiện! Cảm ơn đại gia ${spName} đã triệu hồi Boss Hoàng Kim ${f.p.vi} thống trị đại dương!`, 4, true);
      }
      break;
    }
    case 'world_199': {
      const curIdx = LIVE_MAP_ORDER.indexOf(world.bgId);
      const nextMap = LIVE_MAP_ORDER[(curIdx + 1) % LIVE_MAP_ORDER.length];
      setBgTheme(nextMap);
      const m = spawnViewerFish('predator', owner, { speciesId: 1014405, gender: 'M', isBoss: true, x: world.w * 0.48, spotlightSec: 7.5, priority: 4, zoom: 0.92 });
      spawnViewerFish('predator', owner, { speciesId: 1014405, gender: 'F', isBoss: true, x: world.w * 0.52 });
      pushLiveToast('🕶️', `<b>🌍 ${owner}</b> đổi sang <b>${MAPS[nextMap]?.name}</b> + thả cặp <b>Cá Hồi Hoàng Kim</b>!`, 'boss');
      LiveVoice.speak(`Quá chấn động! Cảm ơn ${spName} đã mở khóa bản đồ ${MAPS[nextMap]?.name} cùng cặp Cá Hồi Hoàng Kim!`, 4, true);
      if (m) setDirectorSpotlight(m, 7.5, 4, 0.92);
      break;
    }
    default: {
      const f = spawnViewerFish('prey', owner, { icon: '🎁', spotlightSec: 3.5, priority: 1, zoom: 0.90 });
      if (f) {
        pushLiveToast('🎁', `<b>${owner}</b> (${giftLabel || 'Quà'}) thả <b>${f.p.vi}</b>!`, 'info');
        LiveVoice.speak(`Cảm ơn ${spName} đã tặng quà, thả ngay ${f.p.vi} vào bể!`, 2);
      }
    }
  }
}

function handleTikTokEvent(msg, allowBroadcast = false) {
  if(window.FishEconomy?.active())return;
  if (!msg || !msg.event) return;
  if (allowBroadcast && liveChannel && !liveState.active) {
    // Host clicked simulator in Tab 2 while OBS Live runs in Tab 1 -> forward it!
    liveChannel.postMessage({ type: 'tiktokEvent', payload: msg });
  }
  const ev = msg.event;
  const d = msg.data || {};
  const owner = cleanUser(d.nickname || d.uniqueId || 'Viewer');

  if (ev === 'like') {
    const inc = Math.max(1, Number(d.likeCount) || 1);
    liveState.totalLikes += inc;
    liveState.likeBuffer += inc;

    // During any Raid Boss or Treasure Mimic event, every Like burst fires a pink-gold Heart Energy Beam!
    if (window.isRaidEvent?.() && window.fireViewerBossAttack) {
      const now = performance.now() / 1000;
      if (now - liveState.lastLikeBeamAt >= 0.22) {
        liveState.lastLikeBeamAt = now;
        const dmg = clamp(Math.round(inc * 1.4), 4, 28);
        window.fireViewerBossAttack(owner, dmg, 'like');
      }
    } else if (world.duelState?.active && window.cheerDuelSide) {
      const now = performance.now() / 1000;
      if (now - liveState.lastLikeBeamAt >= 0.65) {
        liveState.lastLikeBeamAt = now;
        const r = world.fishes.find(f => f.uid === world.duelState.redUid);
        const b = world.fishes.find(f => f.uid === world.duelState.blueUid);
        const side = (r && b && (r.hp / r.maxHp) <= (b.hp / b.maxHp)) ? 'red' : 'blue';
        window.cheerDuelSide(side, owner);
      }
    }

    while (liveState.likeBuffer >= 100) {
      liveState.likeBuffer -= 100;
      dropFoodAtCamera('pellet', 5);
      addPopup(world.cam.x, WATER_TOP + 52, `❤️ 100 Tym! Rải Cám (${owner})`, '#fbbf24');
      pushLiveToast('❤️', `Đủ <b>100 Tym</b>! Rải cám nuôi bể từ <b>${owner}</b>`, 'info');
      LiveVoice.speak(`Cảm ơn cả nhà và ${owner.replace(/^@/, '')} đã thả đủ 100 tim! Rải ngay một đợt cám cho cá ăn!`, 2);
    }
    return;
  }

  if (ev === 'chat') {
    const rawText = String(d.comment || d.text || '').trim().toLowerCase();
    if (!rawText) return;
    const ownerKey = owner.toLowerCase();
    const nowSec = world.timeSec || (performance.now() / 1000);
    const lastUse = liveState.chatCd.get(ownerKey) || -999;

    // During 1v1 Arena Duel, free audience cheering via "1" / "2" (6s cooldown)
    if (world.duelState?.active && window.cheerDuelSide) {
      const cheerRed = /^(!?1|đỏ|do|red)\b/.test(rawText);
      const cheerBlue = /^(!?2|xanh|blue)\b/.test(rawText);
      if ((cheerRed || cheerBlue) && nowSec - lastUse >= 6) {
        liveState.chatCd.set(ownerKey, nowSec);
        window.cheerDuelSide(cheerRed ? 'red' : 'blue', owner);
        return;
      }
    }

    if (nowSec - lastUse < 12) return; // 12s anti-spam cooldown per viewer
    const terrainResult=window.LivingTerrain?.liveCommand(rawText);
    if(terrainResult!=null){if(terrainResult){liveState.chatCd.set(ownerKey,nowSec);pushLiveToast('🪨','Khán giả vừa hỗ trợ địa hình!','good');}return;}
    const reefResult=window.Reef?.liveCommand(rawText);
    if(reefResult!=null){if(reefResult){liveState.chatCd.set(ownerKey,nowSec);pushLiveToast('🌱','Khán giả vừa trồng sinh vật nền!','good');}return;}

    const isSolo = /^(!?solo|!thachdau|thách đấu)\b/.test(rawText);
    if (isSolo && window.startArenaDuel) {
      if (!world.duelState?.active && (nowSec - (world.duelState?.lastEndAt ?? -999)) >= 40) {
        liveState.chatCd.set(ownerKey, nowSec);
        window.startArenaDuel(owner);
      }
      return;
    }

    const isBuff = /^(!?buff|!tangtoc|cố lên|co len)\b/.test(rawText);
    const isAtk  = /^(!?danh|!?đánh|!tancong|!boss)\b/.test(rawText);
    const isHeal = /^(!?cuu|!?cứu|!hoi)\b/.test(rawText);
    if (!isBuff && !isAtk && !isHeal) return;
    liveState.chatCd.set(ownerKey, nowSec);

    if (isAtk && window.isRaidEvent?.() && window.fireViewerBossAttack) {
      window.fireViewerBossAttack(owner, 15, 'chat');
      const own = buffViewerOwnedFish(owner, 14, 0.15, 7);
      pushLiveToast('⚡', `<b>${owner}</b> chat <b>!danh</b> bắn tia năng lượng vào mục tiêu Raid!`, 'warn');
      if (own && liveState.director) setDirectorSpotlight(own, 3.0, 2, 1.02);
    } else if (isBuff || isAtk) {
      const own = buffViewerOwnedFish(owner, 15, 0.22, 8);
      if (own) {
        pushLiveToast('⚡', `<b>${owner}</b> chat <b>!buff</b> tăng tốc +35% cho <b>${own.p.vi}</b>!`, 'info');
      } else {
        dropFoodAtCamera('pellet', 1);
        addPopup(world.cam.x, WATER_TOP + 58, `💬 ${owner} cổ vũ bể! (+1 Cám)`, '#7dd3fc');
      }
    } else if (isHeal) {
      const own = buffViewerOwnedFish(owner, 10, 0.35, 5);
      if (own) {
        pushLiveToast('💚', `<b>${owner}</b> chat <b>!cuu</b> hồi 35% máu cho <b>${own.p.vi}</b>!`, 'good');
      }
    }
    return;
  }

  const socialType = ev === 'social' ? String(d.displayType || d.label || '').toLowerCase() : '';
  if (ev === 'follow' || (ev === 'social' && socialType.includes('follow'))) {
    dropFoodAtCamera('meat', 3);
    addPopup(world.cam.x, WATER_TOP + 52, `➕ ${owner} Follow → Thả Thịt!`, '#fb7185');
    pushLiveToast('➕', `Cảm ơn <b>${owner}</b> vừa Follow → <b>Thả 1 nắm Thịt tươi</b>!`, 'warn');
    LiveVoice.speak(`Cảm ơn ${owner.replace(/^@/, '')} đã follow kênh nhé! Thả ngay một nắm thịt tươi xuống bể!`, 2);
    return;
  }

  if (ev === 'share' || (ev === 'social' && socialType.includes('share'))) {
    addKelp();
    world.o2 = Math.min(100, world.o2 + 8);
    addPopup(world.cam.x, WATER_TOP + 52, `↗️ ${owner} Share → +Rong!`, '#6ee7b7');
    pushLiveToast('↗️', `<b>${owner}</b> vừa Share Live → <b>+1 bụi Rong & +8% O₂</b>!`, 'good');
    LiveVoice.speak(`Cảm ơn ${owner.replace(/^@/, '')} đã chia sẻ phiên lai! Trồng thêm rong và tăng oxy cho hồ!`, 2);
    return;
  }

  if (ev === 'gift') {
    // Handle TikFinity streak repeatCount cleanly (avoid duplicate triggers while streak is ongoing)
    const repeat = Math.max(1, Number(d.repeatCount) || 1);
    const key = `${d.userId || owner}:${d.giftId || d.giftName}`;
    let delta = repeat;
    if (d.giftType === 1 && d.repeatEnd === false) {
      const prev = liveState.giftStreaks.get(key) || 0;
      delta = Math.max(0, repeat - prev);
      liveState.giftStreaks.set(key, repeat);
    } else if (d.repeatEnd === true) {
      const prev = liveState.giftStreaks.get(key) || 0;
      delta = Math.max(0, repeat - prev);
      liveState.giftStreaks.delete(key);
    }
    if (delta <= 0) return;

    const coins = Number(d.diamondCount ?? d.coins ?? 1) || 1;
    liveState.totalGifts += delta;
    liveState.totalCoins += coins * delta;
    window.recordHallOfFame?.(owner, { coins: coins * delta });
    const action = resolveGiftAction(d.giftName, coins, d.giftId);
    // Cap burst queue per streak to 8 items to keep gift storms fluid and snappy
    const queuedCount = Math.min(delta, 8);
    for (let i = 0; i < queuedCount; i++) {
      liveState.queue.push({ action, owner, coins, giftLabel: d.giftName });
    }
  }
}

// ============================================================================
// AI Auto-Director Camera (Smooth, anti-whiplash, drama-driven)
// ============================================================================
function updateLiveDirector(rawDt) {
  if (!liveState.active || !liveState.director) return;
  const d = liveState.dir;
  const baseZoom = typeof coverCamZoom === 'function' ? coverCamZoom() : 1;
  if (d.pauseLeft > 0) { d.pauseLeft = Math.max(0, d.pauseLeft - rawDt); return; }

  d.holdLeft = Math.max(0, d.holdLeft - rawDt);
  d.scanCd -= rawDt;

  // Release dead tracked fish early
  if (d.targetUid != null) {
    const tf = world.fishes.find(f => f.uid === d.targetUid);
    if (!tf) {
      d.targetUid = null;
      d.holdLeft = Math.min(d.holdLeft, 0.6);
      d.priority = 0;
    } else {
      d.targetX = tf.x;
      d.targetY = tf.y;
    }
  }

  // Scan for new highlight when hold expires (or every 0.6s for higher-priority combat!)
  if (d.scanCd <= 0) {
    d.scanCd = 0.55;
    if (d.holdLeft <= 0 || d.priority < 2) {
      // Priority 2: Active dash / mob / spawning frenzy / bite drama
      const dramatic = world.fishes.find(f =>
        f.intent === 'dash' || f.intent === 'mob' || f.isFrenzy || (f.hitFlash > 0 && f.p.group !== 'prey')
      );
      if (dramatic && (d.holdLeft <= 0 || d.priority < 2)) {
        setDirectorSpotlight(dramatic, 5.2, 2, 1.20);
      } else if (d.holdLeft <= 0 && world.everyday?.enabled && world.fishes.some(f=>['play','guard','surf','eggRaid'].includes(f.intent)) && Math.random()<.55) {
        const moment = world.fishes.find(f=>['guard','eggRaid'].includes(f.intent)) || world.fishes.find(f=>['play','surf'].includes(f.intent));
        setDirectorSpotlight(moment, 5.0, 1, 1.09);
      } else if (d.holdLeft <= 0) {
        // Priority 1 / 0: Alternate between Top King / Viewer fish, densest cluster, and full-height ocean panorama!
        d.scenicPhase = (d.scenicPhase + 1) % 4;
        if (d.scenicPhase === 0) {
          // Follow #1 Vua Bể (prefer viewer-owned fish or highest kills)
          const top = [...world.fishes].sort((a, b) =>
            ((b.isBoss ? 500 : 0) + b.kills * 120 + (b.ownerName ? 60 : 0) + b.age * 0.4) -
            ((a.isBoss ? 500 : 0) + a.kills * 120 + (a.ownerName ? 60 : 0) + a.age * 0.4)
          )[0];
          if (top) {
            d.targetUid = top.uid;
            d.targetX = top.x; d.targetY = top.y;
            d.targetZoom = baseZoom * 1.14; d.priority = 1; d.holdLeft = 7.5;
          }
        } else if (d.scenicPhase === 2) {
          // Full-height scenic establishing shot across reef (ZERO black bars!)
          d.targetUid = null;
          d.targetX = world.w * (0.35 + Math.random() * 0.30);
          d.targetY = world.h * 0.52;
          d.targetZoom = baseZoom;
          d.priority = 0; d.holdLeft = 5.5;
        } else {
          // Densest cluster of living fish
          let bestF = null, bestN = -1;
          for (const f of world.fishes) {
            let n = 0;
            for (const o of world.fishes) if (Math.hypot(f.x - o.x, f.y - o.y) < 340) n++;
            if (n > bestN) { bestN = n; bestF = f; }
          }
          if (bestF) {
            d.targetUid = bestF.uid;
            d.targetX = bestF.x; d.targetY = bestF.y;
            d.targetZoom = baseZoom * 1.08; d.priority = 0; d.holdLeft = 6.5;
          }
        }
      }
    }
  }

  // Priority 3.6: Spotlight active 1v1 Arena Duel Ring!
  if (world.duelState?.active && d.priority < 4) {
    d.targetUid = null;
    d.targetX = world.duelState.x;
    d.targetY = world.duelState.y;
    d.targetZoom = Math.max(baseZoom, baseZoom * 1.12);
  }

  // Priority 3.5: Spotlight active dramatic Boss / Dragon / Whale / Whirlpool event!
  const evSt = world.eventState;
  if (evSt?.active && d.priority < 4) {
    const focusActor = evSt.actors?.[0];
    if (focusActor) {
      d.targetUid = null;
      d.targetX = focusActor.x;
      d.targetY = focusActor.y;
      d.targetZoom = baseZoom * (evSt.active === 'boss_kraken' ? 1.08 : 1.0);
    } else if (evSt.whirlpool) {
      d.targetUid = null;
      d.targetX = evSt.whirlpool.x;
      d.targetY = evSt.whirlpool.y;
      d.targetZoom = baseZoom * 1.0;
    }
  }

  // Critically-damped silky camera motion (zero jitter!)
  const panAlpha = 1 - Math.exp(-rawDt * 2.6);
  const zoomAlpha = 1 - Math.exp(-rawDt * 1.9);
  world.cam.followUid = null; // Director owns camera cleanly
  world.cam.x += (d.targetX - world.cam.x) * panAlpha;
  world.cam.y += (d.targetY - world.cam.y) * panAlpha;
  world.cam.zoom += (d.targetZoom - world.cam.zoom) * zoomAlpha;
  clampCamera();
}

// Called every animation frame from main.js
window.updateLiveSystem = (rawDt) => {
  // Drain gift queue smoothly (0.35s spacing prevents FPS spikes during gift storms)
  if (liveState.queue.length) {
    liveState.queueCd -= rawDt;
    if (liveState.queueCd <= 0) {
      liveState.queueCd = 0.35;
      executeGiftAction(liveState.queue.shift());
    }
  }

  updateLiveDirector(rawDt);

  // Ambient live environmental commentary (low O2 / high NH3 alerts)
  if (liveState.active) {
    liveState.commentCd = Math.max(0, liveState.commentCd - rawDt);
    liveState.envWarnCd = Math.max(0, liveState.envWarnCd - rawDt);
    if (liveState.envWarnCd <= 0 && liveState.commentCd <= 0) {
      if (world.nh3 >= 55) {
        liveState.envWarnCd = 38; liveState.commentCd = 12;
        LiveVoice.speak(`Cảnh báo! Nước bể đang đục, nồng độ N H 3 đạt ${Math.round(world.nh3)} phần trăm, cần lọc nước hoặc thay nước gấp!`, 1);
      } else if (world.o2 <= 32) {
        liveState.envWarnCd = 38; liveState.commentCd = 12;
        LiveVoice.speak(`Nguy hiểm! Oxy trong bể chỉ còn ${Math.round(world.o2)} phần trăm, đàn cá đang thiếu khí!`, 1);
      }
    }
  }

  liveState.hudTick += rawDt;
  if (liveState.hudTick >= 0.30) {
    liveState.hudTick = 0;
    updateLiveHud();
  }
};

// Drawn inside renderOverlayFX (world-space) for Evolution Auras, Buff trails, EXP bars & viewer nameplates
window.renderLiveOverlay = () => {
  const anyEvo = world.fishes.some(f => f.ownerName || (f.level || 1) >= 2 || (f.buffTimer || 0) > 0);
  if (!liveState.active && !anyEvo) return;
  fx.save();
  fx.textAlign = 'center';
  fx.textBaseline = 'middle';
  for (const f of world.fishes) {
    const lv = f.level || 1;
    const tier = window.getEvoTier ? window.getEvoTier(lv) : { lv: 1, exp: 0, title: '', color: null };
    const isBuffed = (f.buffTimer || 0) > 0;
    const isSpot = liveState.active && liveState.dir.targetUid === f.uid && liveState.dir.priority >= 3;

    // 1. Evolution Aura (Lv.2 -> Lv.5) + Chat/Gift Buff Electric Ring
    if (tier.color || f.isBoss || isBuffed || isSpot) {
      const baseR = fishSize(f) * 0.50 + Math.sin(world.timeSec * 5 + f.uid) * 3;
      const auraCol = f.isBoss ? '#fbbf24' : (tier.color || (isBuffed ? '#38bdf8' : '#7dd3fc'));
      fx.save();
      fx.strokeStyle = auraCol;
      fx.globalAlpha = lv >= 4 || f.isBoss ? 0.85 : 0.62;
      fx.lineWidth = lv >= 5 || f.isBoss ? 2.8 : (lv >= 3 ? 2.1 : 1.5);
      fx.beginPath();
      fx.arc(f.x, f.y, baseR, 0, Math.PI * 2);
      fx.stroke();
      if (lv >= 5) {
        fx.setLineDash([7, 5]);
        fx.lineWidth = 1.6;
        fx.beginPath();
        fx.arc(f.x, f.y, baseR + 7, world.timeSec * 1.5, world.timeSec * 1.5 + Math.PI * 2);
        fx.stroke();
        fx.setLineDash([]);
      }
      if (isBuffed) {
        fx.strokeStyle = '#38bdf8';
        fx.lineWidth = 2;
        fx.beginPath();
        fx.arc(f.x, f.y, baseR + 4, -world.timeSec * 4, -world.timeSec * 4 + Math.PI * 1.2);
        fx.stroke();
      }
      fx.restore();
    }

    if (!f.ownerName) continue;
    const headY = f.y - Math.max(24, f.sp.spineJson.skeleton.height * fishScale(f) * 0.56);
    const lvTag = lv >= 5 ? '👑Lv.5 ' : `Lv.${lv} `;
    const label = (f.isBoss && lv < 5 ? '👑 ' : '') + lvTag + f.ownerName + (isBuffed ? ' ⚡' : '');
    fx.font = (f.isBoss || lv >= 4) ? 'bold 12.5px system-ui, sans-serif' : '600 11px system-ui, sans-serif';
    const tw = fx.measureText(label).width + 14;
    const ny = Math.max(WATER_TOP + 16, headY - 14);
    fx.fillStyle = (f.isBoss || lv >= 5) ? 'rgba(66, 32, 6, 0.86)' : 'rgba(6, 20, 34, 0.78)';
    fx.strokeStyle = tier.color || (f.isBoss ? 'rgba(251, 191, 36, 0.85)' : 'rgba(125, 211, 252, 0.50)');
    fx.lineWidth = 1.2;
    fx.beginPath();
    if (fx.roundRect) fx.roundRect(f.x - tw / 2, ny - 9, tw, 18, 9);
    else fx.rect(f.x - tw / 2, ny - 9, tw, 18);
    fx.fill();
    fx.stroke();
    fx.fillStyle = (f.isBoss || lv >= 5) ? '#fde047' : (tier.color || '#e0f2fe');
    fx.fillText(label, f.x, ny);

    // 2. Sleek 3px EXP progress bar right below viewer nameplate
    const nextTier = window.EVO_TIERS?.[lv];
    const barW = Math.min(72, tw - 10);
    const curBase = tier.exp || 0;
    const expPct = nextTier ? clamp(((f.exp || 0) - curBase) / Math.max(1, nextTier.exp - curBase), 0, 1) : 1;
    fx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    fx.fillRect(f.x - barW / 2, ny + 11, barW, 3);
    fx.fillStyle = tier.color || '#38bdf8';
    fx.fillRect(f.x - barW / 2, ny + 11, barW * expPct, 3);
  }
  fx.restore();
};

function updateLiveHud() {
  if (!liveState.active) return;
  const statsEl = document.getElementById('liveStatsPill');
  if (statsEl) {
    const evSt = world.eventState;
    const evDef = evSt?.active ? window.WORLD_EVENT_DEFS?.[evSt.active] : null;
    const dis = evDef
      ? ` · <span style="color:${evDef.accent}">${evDef.title} (${Math.ceil(evSt.timer)}s)</span>`
      : (world.disaster.active ? ` · <span style="color:#fda4af">🚨 ${DISASTER_DEFS[world.disaster.active]?.title} (${Math.ceil(world.disaster.timer)}s)</span>` : '');
    statsEl.innerHTML =
      `<span>🫧 O₂ <b>${Math.round(world.o2)}%</b></span>` +
      `<span>☠️ NH₃ <b style="color:${world.nh3 > 50 ? '#fb7185' : '#6ee7b7'}">${Math.round(world.nh3)}%</b></span>` +
      `<span>🌡️ <b>${Math.round(world.temp)}°C</b></span>` +
      `<span>🐟 <b>${world.fishes.length}</b></span>` +
      `<span>❤️ <b>${liveState.likeBuffer}/100</b></span>` + dis;
  }
  const topEl = document.getElementById('liveTopKings');
  if (topEl) {
    const viewerFish = world.fishes.filter(f => f.ownerName);
    if (!viewerFish.length) {
      const hof = window.getTopHallOfFame ? window.getTopHallOfFame(3) : [];
      if (hof.length) {
        const medals = ['🥇', '🥈', '🥉'];
        topEl.innerHTML = `<div class="live-king-row" style="color:#fde047"><span>🏆 Bảng Vàng Mùa</span><span>Thả 🌹1xu Hồi Sinh!</span></div>` +
          hof.map((r, i) => `<div class="live-king-row"><span>${medals[i]} <b>${r.owner}</b> <small style="color:#7dd3fc">Lv.${r.bestLevel}</small></span><span>🏆${r.duelWins} · 💀${r.totalKills}</span></div>`).join('');
      } else {
        topEl.innerHTML = `<div class="live-king-row" style="color:#7dd3fc"><span>🏆 Chưa có Vua Bể</span><span>Thả 🌹1xu lên Top 1!</span></div>`;
      }
    } else {
      const top3 = [...viewerFish]
        .sort((a, b) => ((b.level || 1) * 140 + b.kills * 120 + (b.isBoss ? 80 : 0) + b.age) - ((a.level || 1) * 140 + a.kills * 120 + (a.isBoss ? 80 : 0) + a.age))
        .slice(0, 3);
      const medals = ['🥇', '🥈', '🥉'];
      topEl.innerHTML = top3.map((f, i) =>
        `<div class="live-king-row"><span>${medals[i]} <b>${f.ownerName}</b> <small style="color:#7dd3fc">Lv.${f.level || 1}</small></span><span>💀${f.kills} · ${Math.floor(f.age)}s</span></div>`
      ).join('');
    }
  }
  const st = document.getElementById('liveWsStatus');
  if (st) {
    st.textContent = liveState.wsConnected ? '🟢 Đã nối TikFinity (21213)' : '⚪ Chưa nối TikFinity';
  }
}

// ============================================================================
// TikFinity WebSocket Client (ws://localhost:21213/)
// Detaches old socket handlers before closing to prevent 4s reconnect loops!
// ============================================================================
window.connectTikFinity = (urlInput) => {
  const url = (urlInput || document.getElementById('liveWsInput')?.value || liveState.wsUrl).trim();
  if (liveState.ws && (liveState.ws.readyState === 0 || liveState.ws.readyState === 1) && liveState.wsUrl === url) {
    return;
  }
  liveState.wsUrl = url;
  liveState.wsAutoReconnect = true;
  if (liveState.wsRetryTimer) { clearTimeout(liveState.wsRetryTimer); liveState.wsRetryTimer = null; }
  if (liveState.ws) {
    const old = liveState.ws;
    liveState.ws = null;
    old.onopen = old.onmessage = old.onclose = old.onerror = null;
    try { old.close(); } catch (_) {}
  }
  try {
    const ws = new WebSocket(url);
    liveState.ws = ws;
    ws.onopen = () => {
      if (liveState.ws !== ws) return;
      liveState.wsConnected = true;
      updateLiveHud();
      if (!liveState.wsToastShown) {
        liveState.wsToastShown = true;
        pushLiveToast('📡', 'Đã kết nối <b>TikFinity Live</b>!', 'good');
      }
    };
    ws.onmessage = (e) => {
      if (liveState.ws !== ws) return;
      try { handleTikTokEvent(JSON.parse(e.data), false); } catch (_) {}
    };
    ws.onclose = () => {
      if (liveState.ws !== ws) return;
      liveState.ws = null;
      liveState.wsConnected = false;
      updateLiveHud();
      if (liveState.wsAutoReconnect && !liveState.wsRetryTimer) {
        liveState.wsRetryTimer = setTimeout(() => {
          liveState.wsRetryTimer = null;
          window.connectTikFinity(liveState.wsUrl);
        }, 5000);
      }
    };
    ws.onerror = () => {
      if (liveState.ws !== ws) return;
      liveState.wsConnected = false;
      updateLiveHud();
    };
  } catch (_) {
    liveState.wsConnected = false;
    updateLiveHud();
  }
};

window.disconnectTikFinity = () => {
  liveState.wsAutoReconnect = false;
  liveState.wsToastShown = false;
  if (liveState.wsRetryTimer) { clearTimeout(liveState.wsRetryTimer); liveState.wsRetryTimer = null; }
  if (liveState.ws) {
    const old = liveState.ws;
    liveState.ws = null;
    old.onopen = old.onmessage = old.onclose = old.onerror = null;
    try { old.close(); } catch (_) {}
  }
  liveState.wsConnected = false;
  updateLiveHud();
};

// Clean Live Starter Tank: empty open ocean + ONLY 2 hardy armored seabed keepers (Ốc Kẹo + Cua Nâu)
// Keeps water crystal-clean 24/7 while giving viewers 100% ownership of the tank & Top 1 spot!
window.loadLiveStarterPreset = (broadcast = true) => {
  if(window.FishEconomy?.active())return;
  if (broadcast && liveChannel && !liveState.active) {
    liveChannel.postMessage({ type: 'resetLive' });
  }
  clearTank();
  const snail = spawnFish(1013409, world.w * 0.45, world.h - SAND_H - 20, 1.0, false);
  const crab  = spawnFish(1014540, world.w * 0.55, world.h - SAND_H - 20, 1.0, false);
  if (snail) { snail.isKeeper = true; snail.name = '🐚 Ốc Giữ Bể'; }
  if (crab)  { crab.isKeeper  = true; crab.name  = '🦀 Cua Giữ Bể'; }
  liveState.likeBuffer = 0;
  liveState.dir.targetUid = null;
  liveState.dir.holdLeft = 0;
  liveState.dir.priority = 0;
  resetCameraView();
  updateLiveHud();
  addLog('📡 Khởi tạo <b>Bể Live Trống</b> (chỉ giữ 1 Ốc Kẹo + 1 Cua Nâu dọn nền) — Sẵn sàng đón cá người xem!', 'birth');
  pushLiveToast('🌊', '<b>Bể Live mới</b> sẵn sàng! Thả cá để giành ngôi <b>🥇 Top 1</b>!', 'good');
};

// ============================================================================
// Mode Toggles (Pure Fullscreen Viewer Screen + Hidden Host Panel)
// ============================================================================
window.toggleLiveMode = (force) => {
  const app = document.querySelector('.app');
  const on = typeof force === 'boolean' ? force : !liveState.active;
  if(window.FishEconomy?.active()){if(on){FishEconomy.save();window.open(location.href.split('?')[0]+'?live=1','_blank');}return;}
  liveState.active = on;
  app.classList.toggle('live', on);
  if (on) {
    app.classList.remove('zen');
    world.zenMode = false;
    const m = document.getElementById('moreTools'); if (m) m.open = false;
    document.getElementById('liveLegend')?.classList.toggle('hidden', !liveState.showLegend);
    document.getElementById('liveTicker')?.classList.toggle('hidden', !liveState.showTicker);
    app.classList.toggle('clean-hud', liveState.cleanHud);
    buildLiveTicker();
    LiveVoice.populateSelect();
    // If tank only has wild fish (no viewer fish yet), auto-clear to clean 2-keeper Live starter tank!
    const hasViewerFish = world.fishes.some(f => f.ownerName);
    if (!hasViewerFish && Object.keys(SPECIES).length > 0) {
      loadLiveStarterPreset();
    }
    liveState.dir.holdLeft = 0;
    liveState.dir.pauseLeft = 0;
    updateLiveHud();
  } else {
    app.classList.remove('portrait-preview');
    liveState.portraitPreview = false;
  }
  resizeCanvases();
};

window.toggleLiveHostPanel = (force) => {
  if(window.FishEconomy?.active())return;
  const p = document.getElementById('liveHostPanel');
  if (!p) return;
  const open = typeof force === 'boolean' ? force : !p.classList.contains('open');
  p.classList.toggle('open', open);
};

window.setLiveDirector = (on, broadcast = true) => {
  liveState.director = !!on;
  const b = document.getElementById('btnLiveDirector');
  if (b) { b.classList.toggle('active', liveState.director); b.textContent = `🎬 Đạo diễn Auto: ${liveState.director ? 'BẬT' : 'TẮT'}`; }
  if (broadcast && liveChannel) liveChannel.postMessage({ type: 'setOption', key: 'director', val: liveState.director });
};

function buildLiveTicker() {
  const track = document.getElementById('liveTickerTrack');
  if (!track || track.children.length) return;
  const items = [
    { k: 'like100',  txt: '❤️ <b>100 Tym</b> ➜ Rải Cám' },
    { k: 'follow',   txt: '➕ <b>Follow</b> ➜ Thả Thịt' },
    { k: 'share',    txt: '↗️ <b>Share</b> ➜ +Rong & O₂' },
    { k: 'rose',     gi: 'rose',     fi: '1014613', txt: '<b>1xu</b> Cá Đàn' },
    { k: 'tiktok',   gi: 'tiktok',   fi: '1013409', txt: '<b>1xu</b> Dọn Bể' },
    { k: 'icecream', gi: 'icecream',                txt: '<b>1xu</b> Lọc Nước +O₂' },
    { k: 'finger',   gi: 'finger',   fi: '1013617', txt: '<b>5xu</b> Tầng Đáy' },
    { k: 'panda',    gi: 'panda',                   txt: '<b>5xu</b> Thay Nước · Trị Nấm' },
    { k: 'boxing',   gi: 'boxing',   fi: '1014681', txt: '<b>10xu</b> Chiến Binh' },
    { k: 'perfume',  gi: 'perfume',  fi: '1014405', txt: '<b>20xu</b> Săn Mồi Đỉnh' },
    { k: 'donut',    gi: 'doughnut',                txt: '<b>30xu</b> ⚡ Gọi Thảm Họa!', cls: 'danger' },
    { k: 'bouquet',  gi: 'bouquet',  fi: '1014343', txt: '<b>30xu</b> Đại Cứu Bể' },
    { k: 'boss',     gi: 'cap',      fi: '1014405', txt: '<b>99xu</b> 👑 BOSS HOÀNG KIM', cls: 'boss' },
  ];
  const renderOnce = () => items.map(it =>
    `<span class="lt-chip ${it.cls || ''}" onclick="simulateTikTok('${it.k}')">` +
    (it.gi ? `<img class="gi" src="icons/gifts/${it.gi}.png" alt="">` : '') +
    `<span>${it.txt}</span>` +
    (it.fi ? `<img class="fi" src="icons/${it.fi}.png" alt="">` : '') +
    `</span>`
  ).join('');
  // Duplicate once for seamless infinite CSS marquee loop
  track.innerHTML = renderOnce() + renderOnce();
}

window.setLiveTicker = (on, broadcast = true) => {
  liveState.showTicker = !!on;
  document.getElementById('liveTicker')?.classList.toggle('hidden', !liveState.showTicker);
  const b = document.getElementById('btnLiveTicker');
  if (b) { b.classList.toggle('active', liveState.showTicker); b.textContent = `🎞️ Băng Chạy (M): ${liveState.showTicker ? 'HIỆN' : 'ẨN'}`; }
  if (broadcast && liveChannel) liveChannel.postMessage({ type: 'setOption', key: 'ticker', val: liveState.showTicker });
};

window.setLiveLegend = (on, broadcast = true) => {
  liveState.showLegend = !!on;
  document.getElementById('liveLegend')?.classList.toggle('hidden', !liveState.showLegend);
  const b = document.getElementById('btnLiveLegend');
  if (b) { b.classList.toggle('active', liveState.showLegend); b.textContent = `🧪 Thanh Test (D): ${liveState.showLegend ? 'HIỆN' : 'ẨN'}`; }
  if (broadcast && liveChannel) liveChannel.postMessage({ type: 'setOption', key: 'legend', val: liveState.showLegend });
};

window.setLiveCleanHud = (on, broadcast = true) => {
  liveState.cleanHud = !!on;
  document.querySelector('.app')?.classList.toggle('clean-hud', liveState.cleanHud && liveState.active);
  const b = document.getElementById('btnLiveCleanHud');
  if (b) { b.classList.toggle('active', liveState.cleanHud); b.textContent = `🧼 Ẩn HUD trên: ${liveState.cleanHud ? 'BẬT' : 'TẮT'}`; }
  if (broadcast && liveChannel) liveChannel.postMessage({ type: 'setOption', key: 'cleanHud', val: liveState.cleanHud });
};

window.setLiveVoice = (on, broadcast = true) => {
  liveState.voiceOn = !!on;
  if (!liveState.voiceOn) LiveVoice.stop();
  else LiveVoice.speak('Đã bật giọng MC AI cho phiên live!', 3, true);
  const b = document.getElementById('btnLiveVoice');
  if (b) { b.classList.toggle('active', liveState.voiceOn); b.textContent = `🎙️ MC AI (V): ${liveState.voiceOn ? 'BẬT' : 'TẮT'}`; }
  if (broadcast && liveChannel) liveChannel.postMessage({ type: 'setOption', key: 'voice', val: liveState.voiceOn });
};

window.setLivePortrait = (on, broadcast = true) => {
  liveState.portraitPreview = !!on;
  document.querySelector('.app')?.classList.toggle('portrait-preview', liveState.portraitPreview && liveState.active);
  const b = document.getElementById('btnLivePortrait');
  if (b) { b.classList.toggle('active', liveState.portraitPreview); b.textContent = `📱 Khung 9:16: ${liveState.portraitPreview ? 'BẬT' : 'TẮT'}`; }
  resizeCanvases();
  if (broadcast && liveChannel) liveChannel.postMessage({ type: 'setOption', key: 'portrait', val: liveState.portraitPreview });
};

window.toggleBrowserFullscreen = () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.().catch(() => {});
};

// Host Simulator helper (works in-tab AND forwards via BroadcastChannel to a separate OBS ?live=1 window!)
const DEMO_USERS = ['MinhKoi', 'LinhBoi', 'TuanCa', 'VySanHo', 'KhangTroll', 'NgocDaiGia', 'HaiBien'];
window.simulateTikTok = (kind) => {
  const owned = world.fishes.filter(f => f.ownerName);
  const pickedOwned = owned.length ? owned[Math.floor(Math.random() * owned.length)].ownerName.replace(/^@/, '') : null;
  const user = (['chatbuff', 'chatatk', 'chatheal'].includes(kind) && pickedOwned)
    ? pickedOwned
    : DEMO_USERS[Math.floor(Math.random() * DEMO_USERS.length)];
  if (['chatbuff', 'chatatk', 'chatheal', 'cheer1', 'cheer2'].includes(kind)) {
    liveState.chatCd.delete('@' + user.toLowerCase());
  }
  const map = {
    like100:    { event: 'like',   data: { nickname: user, likeCount: 100 } },
    likeboss:   { event: 'like',   data: { nickname: user, likeCount: 15 } },
    chatbuff:   { event: 'chat',   data: { nickname: user, comment: '!buff' } },
    chatatk:    { event: 'chat',   data: { nickname: user, comment: '!danh' } },
    chatheal:   { event: 'chat',   data: { nickname: user, comment: '!cuu' } },
    terraincave:{event:'chat',data:{nickname:user,comment:'!hang'}},
    terrainstone:{event:'chat',data:{nickname:user,comment:'!da'}},
    terrainrepair:{event:'chat',data:{nickname:user,comment:'!suahang'}},
    reefkelp: {event:'chat',data:{nickname:user,comment:'!rong'}},
    reefcoral: {event:'chat',data:{nickname:user,comment:'!sanho'}},
    reefanemone: {event:'chat',data:{nickname:user,comment:'!haiquy'}},
    cheer1:     { event: 'chat',   data: { nickname: user, comment: '1' } },
    cheer2:     { event: 'chat',   data: { nickname: user, comment: '2' } },
    follow:     { event: 'follow', data: { nickname: user } },
    share:      { event: 'share',  data: { nickname: user } },
    rose:       { event: 'gift',   data: { nickname: user, giftName: 'Rose', diamondCount: 1, repeatCount: 1, repeatEnd: true } },
    tiktok:     { event: 'gift',   data: { nickname: user, giftName: 'TikTok', diamondCount: 1, repeatCount: 1, repeatEnd: true } },
    icecream:   { event: 'gift',   data: { nickname: user, giftName: 'Ice Cream Cone', diamondCount: 1, repeatCount: 1, repeatEnd: true } },
    heartme:    { event: 'gift',   data: { nickname: user, giftName: 'Heart Me', diamondCount: 1, repeatCount: 1, repeatEnd: true } },
    finger:     { event: 'gift',   data: { nickname: user, giftName: 'Finger Heart', diamondCount: 5, repeatCount: 1, repeatEnd: true } },
    panda:      { event: 'gift',   data: { nickname: user, giftName: 'Panda', diamondCount: 5, repeatCount: 1, repeatEnd: true } },
    boxing:     { event: 'gift',   data: { nickname: user, giftName: 'Gold Boxing Gloves', diamondCount: 10, repeatCount: 1, repeatEnd: true } },
    perfume:    { event: 'gift',   data: { nickname: user, giftName: 'Perfume', diamondCount: 20, repeatCount: 1, repeatEnd: true } },
    donut:      { event: 'gift',   data: { nickname: user, giftName: 'Doughnut', diamondCount: 30, repeatCount: 1, repeatEnd: true } },
    bouquet:    { event: 'gift',   data: { nickname: user, giftName: 'Bouquet Flower', diamondCount: 30, repeatCount: 1, repeatEnd: true } },
    boss:       { event: 'gift',   data: { nickname: user, giftName: 'Cap', diamondCount: 99, repeatCount: 1, repeatEnd: true } },
    world:      { event: 'gift',   data: { nickname: user, giftName: 'Sunglasses', diamondCount: 199, repeatCount: 1, repeatEnd: true } },
  };
  const payload = map[kind];
  if (payload) handleTikTokEvent(payload, true);
};

// Hidden keyboard shortcuts for Host (never clutters Viewer screen!)
document.addEventListener('keydown', (e) => {
  if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (k === 'l') {
    toggleLiveMode();
  } else if (k === 'h') {
    toggleLiveHostPanel();
  } else if (k === 'd' && liveState.active) {
    setLiveLegend(!liveState.showLegend);
  } else if (k === 'm' && liveState.active) {
    setLiveTicker(!liveState.showTicker);
  } else if (k === 'v') {
    setLiveVoice(!liveState.voiceOn);
  } else if (k === 'f' && liveState.active) {
    toggleBrowserFullscreen();
  } else if (e.key === 'Escape' && liveState.active) {
    const hp = document.getElementById('liveHostPanel');
    if (hp && hp.classList.contains('open')) hp.classList.remove('open');
    else toggleLiveMode(false);
  }
});

// Pause Auto-Director briefly when host manually drags in Live Mode (ignore gift bar/ticker clicks!)
stageWrap?.addEventListener('pointerdown', (e) => {
  if (e.target.closest?.('.live-legend') || e.target.closest?.('.live-ticker')) return;
  if (liveState.active && liveState.director) liveState.dir.pauseLeft = 6.0;
});

window.onLiveWorldEvent = (key, def, caller) => {
  const spCaller = caller ? `${caller.replace(/^@/, '')} vừa triệu hồi ` : '';
  const toastKind = def.kind === 'boss' ? 'boss' : (def.kind === 'blessing' ? 'good' : 'kill');
  pushLiveToast(def.title.split(' ')[0], `${caller ? `<b>${caller}</b> triệu hồi ` : ''}<b>${def.title}</b>!`, toastKind);
  if (key === 'boss_kraken') {
    LiveVoice.speak(`Báo động đỏ! ${spCaller}Quái vật Boss Kraken Vực Sâu đã xuất hiện! Cả nhà thả tim và chat đánh để hạ Boss nhận kho báu!`, 4, true);
  } else if (key === 'boss_angler') {
    LiveVoice.speak(`Tắt đèn rồi cả nhà ơi! ${spCaller}Boss Cá Đèn Lồng Vực Sâu đã xuất hiện trong bóng đêm! Mau thả tim bắn hạ nó đi!`, 4, true);
  } else if (key === 'boss_shark') {
    LiveVoice.speak(`Khẩn cấp! ${spCaller}Boss Cá Mập Hổ Vực Sâu đang lao xé nước cực nhanh! Toàn bể hợp lực cản đầu và thả tim ngay!`, 4, true);
  } else if (key === 'boss_judge') {
    LiveVoice.speak(`Án tử giáng xuống! ${spCaller}Phán Quan Âm Ti vừa mở Sổ Sinh Tử! Cá bị điểm danh phải chạy vô hang gấp hoặc thả tim ngắt chiêu ngay!`, 4, true);
  } else if (key === 'boss_naga') {
    LiveVoice.speak(`Khẩn cấp! ${spCaller}Thần Rắn Naga đang phun sương nọc độc khắp bể! Cá Bác Sĩ và cả nhà mau hợp lực tiêu diệt ngay!`, 4, true);
  } else if (key === 'boss_witch') {
    LiveVoice.speak(`Nguy rồi! ${spCaller}Phù Thủy Bóng Đêm đang gieo lời nguyền hút máu toàn bể! Dồn sát thương hạ gấp không nó hồi đầy máu mất!`, 4, true);
  } else if (key === 'boss_dragon_rider') {
    LiveVoice.speak(`Báo động lửa! ${spCaller}Kỵ Sĩ Hắc Long đang rải mưa cầu lửa đốt nóng đại dương!`, 4, true);
  } else if (key === 'mushroom_plague') {
    LiveVoice.speak(`Dịch nấm bùng phát! ${spCaller}Ba cụm Nấm Độc Bào Tử trồi lên từ đáy cát phát tán độc tố! Mau gặm và bắn tim dọn sạch cả ba cụm!`, 4, true);
  } else if (key === 'treasure_mimic') {
    LiveVoice.speak(`Rương Kho Báu Hoàng Kim vừa trồi lên đáy biển! Cả nhà mau thả tim đập rương xem là kho báu thật hay quái rương Mimic nhé!`, 4, true);
  } else if (key === 'blood_moon') {
    LiveVoice.speak(`Đêm Trăng Máu đã giáng xuống! Toàn bộ cá bật cuồng chiến hút máu quyết đấu giành ngôi Vua Bể!`, 4, true);
  } else if (key === 'siren_song') {
    LiveVoice.speak(`Hải Yêu Siren vừa cất tiếng hát mê hoặc! Toàn bể ngừng đánh nhau, chữa sạch bệnh và sinh sản hàng loạt!`, 3, true);
  } else if (key === 'golden_rush') {
    LiveVoice.speak(`Giờ Vàng Rồng Phú Quý đến rồi! Nhân ba kinh nghiệm toàn bể, ai thả quà lúc này cá lên thẳng cấp hai ngay lập tức!`, 4, true);
  } else if (key === 'lightning_storm') {
    LiveVoice.speak(`Cẩn thận! ${spCaller}Bão sét Lôi Đình! Rồng Lôi đang giáng sấm chớp xuống bể!`, 3, true);
  } else if (key === 'deep_freeze') {
    LiveVoice.speak(`Lạnh buốt rồi! ${spCaller}Kỷ Băng Hà! Rồng Băng đang đóng băng toàn bộ mặt hồ!`, 3, true);
  } else if (key === 'volcano_eruption') {
    LiveVoice.speak(`Cảnh báo! ${spCaller}Mạch ngầm Núi Lửa bùng phát! Rồng Lửa đang đốt nóng đáy đại dương!`, 3, true);
  } else if (key === 'whirlpool') {
    LiveVoice.speak(`Nguy hiểm! ${spCaller}Xoáy nước đại dương khổng lồ đang cuốn phăng đàn cá!`, 3, true);
  } else if (key === 'biolum_night') {
    LiveVoice.speak(`Đẹp quá cả nhà ơi! Đêm Phát Quang xuất hiện, đàn Sứa Lược đang hồi máu và nhân đôi tốc độ ấp trứng toàn bể!`, 3, true);
  } else if (key === 'whale_fall') {
    LiveVoice.speak(`Đại tiệc đến rồi! Cá Voi Gai Vực Sâu khổng lồ đang băng qua bể rải cơn mưa thịt kho báu!`, 3, true);
  }
};

window.onLiveBossVictory = (mvpName, dmg, title = 'Boss Vực Sâu') => {
  if (mvpName && String(mvpName).startsWith('@')) window.recordHallOfFame?.(mvpName, { bossMvps: 1 });
  pushLiveToast('🏆', `<b>HOÀN THÀNH ${title.toUpperCase()}!</b> MVP: <b>${mvpName}</b> (${dmg} sát thương)!`, 'boss');
  LiveVoice.speak(`Chúc mừng cả nhà đã chinh phục ${title}! Vinh danh M V P ${String(mvpName).replace(/^@/, '')} dẫn đầu sát thương! Toàn bể nhận mưa thịt kho báu!`, 4, true);
};

window.onLiveDuelStart = (red, blue) => {
  const rLbl = (red.ownerName || red.p.vi).replace(/^@/, '');
  const bLbl = (blue.ownerName || blue.p.vi).replace(/^@/, '');
  pushLiveToast('⚔️', `<b>SOLO 1v1:</b> 🔴 <b>${red.ownerName || red.p.vi}</b> vs 🔵 <b>${blue.ownerName || blue.p.vi}</b>! Gõ <b>1</b> hoặc <b>2</b> cổ vũ!`, 'boss');
  LiveVoice.speak(`Kèo solo một đấu một bùng nổ! Phe đỏ ${rLbl} đối đầu phe xanh ${bLbl}! Cả nhà gõ phím một hoặc hai trên chat để buff máu cổ vũ nhé!`, 4, true);
};

window.onLiveDuelEnd = (winner, loser, reason) => {
  const wLbl = winner ? (winner.ownerName || winner.p.vi) : 'Hoà';
  pushLiveToast('🏆', `<b>THẮNG SOLO (${reason}):</b> <b>${wLbl}</b> (+120 EXP)!`, 'boss');
  if (winner) LiveVoice.speak(`Kết thúc kèo solo! Chiến thắng gọi tên ${wLbl.replace(/^@/, '')} nhận ngay một trăm hai mươi kinh nghiệm!`, 3, true);
};

// Support clean OBS Browser Source launch via ?live=1 (pure clean feed, auto-connect TikFinity!)
window.addEventListener('DOMContentLoaded', () => {
  window.loadLivePersistence?.(liveState.graveyard);
  window.addEventListener('beforeunload', () => window.saveLivePersistence?.(liveState.graveyard, true));
  buildLiveTicker();
  LiveVoice.populateSelect();
  const params = new URLSearchParams(window.location.search || '');
  if (params.get('live') === '1') {
    liveState.showLegend = params.get('demo') === '1';
    if (params.get('ticker') === '0') liveState.showTicker = false;
    liveState.cleanHud = params.get('clean') === '1';
    if (params.get('voice') === '0') liveState.voiceOn = false;
    toggleLiveMode(true);
    connectTikFinity(params.get('ws') || liveState.wsUrl);
  }
});
