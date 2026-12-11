'use strict';
  function updateEnvironment(dt) {
    window.LivingTerrain?.tick(dt);
    const prevDay = world.dayFloat;
    world.dayFloat += dt / (window.Tides?.dayLength() ?? 72);
    if (world.dayFloat >= 1) {
      world.dayFloat -= 1;
      world.dayCount++;
      addLog(`Bắt đầu Ngày ${world.dayCount} — Đàn cá còn sống: <b>${world.fishes.length}</b>`, 'env');
    }

    window.LivingSeasons?.tick();
    const season=window.LivingSeasons?.factors()||{temp:0,light:1,rot:1};
    const hrs = Math.floor(world.dayFloat * 24);
    const mins = Math.floor((world.dayFloat * 24 - hrs) * 60);
    const isDay = hrs >= 6 && hrs < 19;
    const sky=window.Tides?.weather()||{temp:0,light:1,o2:0};
    const baseTemp = window.FishEconomy?.active?.() ? 23 : world.userTemp;
    if (window.FishEconomy?.active?.()) world.userTemp = 23;
    const targetTemp=clamp(baseTemp+sky.temp+season.temp,10,34);
    document.getElementById('clockLabel').textContent =
      `Ngày ${world.dayCount} · ${String(hrs).padStart(2,'0')}:${String(mins).padStart(2,'0')} ${isDay ? '☀️' : '🌙'} ${window.LivingSurface ? (window.LivingSurface.weather().icon||'')+' '+window.LivingSurface.weather().name : ''}`;

    // Disaster lifecycle
    const dis = world.disaster;
    if (dis.active) {
      dis.timer -= dt;
      if (dis.active === 'heatwave') {
        world.temp = Math.min(31, world.temp + 4.5 * dt);
      } else if (dis.active === 'ichOutbreak' && Math.random() < dt * (0.10 + 0.32 * clamp((world.nh3 - 20) / 50, 0, 1)) && world.fishes.length) {
        const susceptible = world.fishes.filter(f => f.ichTimer <= 0 && !hasTrait(f,'envHardy'));
        const hFish = susceptible[Math.floor(Math.random() * susceptible.length)];
        if (hFish && hFish.ichTimer <= 0) hFish.ichTimer = 22;
      }
      if (dis.timer <= 0) {
        const ended = DISASTER_DEFS[dis.active];
        // Jam temporarily blocks mechanical aerators; keep the user power setting.
        dis.active = null;
        dis.cooldown = 115 + Math.random() * 45;
        addLog(`✅ Đã qua đợt <b>${ended.title}</b>.`, 'env');
      }
    } else {
      // Relax temperature gently back toward user's slider setting (unless a dramatic Freeze/Volcano event controls temp)
      const evAct = world.eventState?.active;
      if (evAct !== 'deep_freeze' && evAct !== 'volcano_eruption' && Math.abs(world.temp - targetTemp) > 0.1) {
        world.temp += Math.sign(targetTemp - world.temp) * 2.2 * dt;
      }
      if (!evAct) {
        dis.cooldown -= dt;
        if (dis.cooldown <= 0 && (world.fishes.length > 0 || (window.FishEconomy?.active() && !window.FishEconomy.restoring?.()))) {
          startDisaster();
        }
      }
    }

    // Update disaster pill & slider UI (yield to active dramatic event if one is running)
    const dPill = document.getElementById('disasterPill');
    const dLbl = document.getElementById('disasterLabel');
    if (world.eventState?.active) {
      // Pill is updated inside events.js
    } else if (dis.active) {
      dPill.style.borderColor = '#f43f5e';
      dPill.style.background = 'rgba(76, 29, 43, 0.85)';
      dLbl.innerHTML = `<span style="color:#fda4af">🚨 ${DISASTER_DEFS[dis.active].title} (${Math.ceil(dis.timer)}s)</span>`;
    } else {
      dPill.style.borderColor = 'rgba(245,158,11,.35)';
      dPill.style.background = 'rgba(30,22,12,.9)';
      const ecoNext = window.FishEconomy?.active() ? window.WORLD_EVENT_DEFS?.[FishEconomy.account()?.nextEvent]?.short : null;
      const nxt = ecoNext || DISASTER_DEFS[dis.nextType]?.title || 'Biến cố';
      dLbl.innerHTML = Math.ceil(dis.cooldown) > 35 && ecoNext
        ? `🌊 Biển ổn định (~${Math.ceil(dis.cooldown)}s)`
        : `⏳ Sắp tới: <b>${nxt}</b> (${Math.max(0, Math.ceil(dis.cooldown))}s)`;
    }
    const bubBtn = document.getElementById('btnBubbler');
    if (dis.active === 'bubblerJam' && !(window.Aeration?.device().natural)) {
      bubBtn.classList.remove('active');
      bubBtn.textContent = `🔧 KẸT SỤC OXY (${Math.ceil(dis.timer)}s)`;
    } else {
      bubBtn.classList.toggle('active', world.bubbler);
      bubBtn.textContent = world.bubbler ? '🫧 Sục Oxy: BẬT' : '🫧 Sục Oxy: TẮT';
    }
    const ts = document.getElementById('tempSlider');
    const isSurv = !!window.FishEconomy?.active?.();
    if (ts) {
      ts.disabled = isSurv;
      ts.title = isSurv ? 'Nhiệt độ tự nhiên theo Mùa, Thời tiết & Thiên tai (chỉ chỉnh tay ở Sandbox)' : 'Chỉnh nhiệt độ nước (Sandbox)';
      ts.value = Math.round(world.temp);
    }
    document.getElementById('tempVal').textContent = Math.round(world.temp) + '°C' + (isSurv ? ' (Tự nhiên)' : '');

    // Natural Ich trigger if NH3 stays critically dirty (> 64%)
    if (world.nh3 > 64 && Math.random() < dt * 0.18 && world.fishes.length) {
      const target = world.fishes[Math.floor(Math.random() * world.fishes.length)];
      if (target && target.ichTimer <= 0 && target.genes.immuneGene < 1.35) {
        target.ichTimer = 24;
        addPopup(target.x, target.y - 22, '🍄 Nấm do nước bẩn!', '#f8fafc');
      }
    }

    // Biofilter (Nitrogen Cycle): thrives with O2 >= 35%, crashes when O2 < 30%
    if (world.o2 >= 35) {
      world.biofilter = Math.min(100, world.biofilter + 0.55 * dt);
    } else if (world.o2 < 30) {
      world.biofilter = Math.max(8, world.biofilter - (30 - world.o2) * 0.09 * dt);
    }

    // O2 balance (Algal bloom drains O2 at night; Algae Eater damselfish suppresses bloom!)
    const algaeEaters = world.fishes.filter(x => hasTrait(x, 'algaeEater')).length;
    const bloomSuppress = Math.max(0.25, 1 - algaeEaters * 0.38);
    if(dis.active==='algalBloom' && bloomSuppress<1) for(const f of world.fishes) if(hasTrait(f,'algaeEater')&&!f.dexObserved?.has('bloom')) window.dexEvent?.(f,'bloom');
    const bioMass = world.fishes.reduce((s, f) => s + (f.onDryRock ? 0 : fishSize(f) / 100 * metabolism(f, world.temp)), 0);
    const reefTotals=window.Reef?.totals();
    const kelpTotal = reefTotals?.photo ?? world.kelps.reduce((s, k) => s + (k.hp > 25 ? k.hp / 100 : 0), 0);
    const tempPenalty = Math.max(0, world.temp - 22) * 0.10;
    const bloomNightDrain = (dis.active === 'algalBloom' && !isDay) ? 2.8 * bloomSuppress : 0;
    const heatDrain = dis.active === 'heatwave' ? 0.65 : 0;
    const filterLv = window.FishEconomy?.upgradeLevel?.('filter') || 0;
    const o2Prod = (world.bgId==='601120'?.75:0) + filterLv * 0.35 + (1.05 + (window.Aeration?.production(kelpTotal) ?? (world.bubbler ? 1.6 : 0))) + (isDay ? kelpTotal * 0.28 * sky.light * season.light + (dis.active === 'algalBloom' ? 0.6 : 0) : -kelpTotal * 0.04);
    const o2Cons = bioMass * (0.095 + tempPenalty * 0.07) + bloomNightDrain + heatDrain;
    world.o2 = Math.max(5, Math.min(100, world.o2 + (o2Prod - o2Cons + sky.o2) * dt));

    // NH3 balance: food stays clean for a long time (90s+); only old excess leftovers slowly cloud the whole tank
    const staleLoad = world.pellets.reduce((s, p) => {
      if ((p.age || 0) < 120) return s;
      const ageMul = Math.min(1.6, 0.25 + ((p.age || 0) - 120) / 180);
      const typeMul = p.type === 'meat' ? 1.45 : (p.type === 'insect' ? 1.1 : 0.85);
      return s + ageMul * typeMul;
    }, 0);
    const corpseTax = world.corpses.reduce((s, c) => {
      const decayMul = c.age < 20 ? 0.35 : (c.age < 75 ? 0.72 : 1.0);
      return s + 0.22 * decayMul * (c.mass / Math.max(1, c.maxMass));
    }, 0);
    if (world.corpses.length) {
      const rotCorpses = world.corpses.filter(c => c.age >= 20).length;
      if (rotCorpses > 0) world.o2 = Math.max(6, world.o2 - rotCorpses * 0.065 * dt);
    }
    const wasteTax = bioMass * 0.026 + (dis.active === 'algalBloom' ? 0.20 * bloomSuppress : 0);
    const snailCount = world.fishes.filter(x => hasTrait(x, 'snailGrazer')).length;
    const shrimpCount = world.fishes.filter(x => hasTrait(x, 'shrimpCleaner')).length;
    const crabCount = world.fishes.filter(x => hasTrait(x, 'sandSifter')).length;
    const gobyCount = world.fishes.filter(x => hasTrait(x, 'algaeCleaner')).length;
    const bioClean = (world.biofilter / 100) * 0.45;
    const crewClean = snailCount * 0.12 + shrimpCount * 0.08 + crabCount * 0.24 + gobyCount * 0.13 + algaeEaters * 0.08;
    const kelpClean = ((reefTotals?.clean ?? kelpTotal) + (window.LivingTerrain?.bioClean?.() || 0)) * 0.12 + bioClean + crewClean + filterLv * 0.16;
    const pelletRotLoad = Math.min(1.65, Math.max(0, staleLoad - 6) * 0.018);
    world.nh3 = Math.max(0, Math.min(100, world.nh3 + ((corpseTax + wasteTax + pelletRotLoad) * season.rot - kelpClean * (window.LivingWorld?.active()?LivingWorld.map().clean:1)) * dt));

    // Bubble emitters across wide tank (+ waterfall spray on 601120)
    if (window.Aeration) Aeration.tick(dt);
    else if (world.bubbler && Math.random() < dt * 18) {
      const ax = Math.random() < .5 ? 120 : 1320;
      world.bubbles.push({x:ax,y:world.h-SAND_H-12,r:3,vy:-110});
    }
    if (world.bgId === '601120' && Math.random() < dt * 16) {
      world.bubbles.push({
        x: 240 + (Math.random() - 0.5) * 140,
        y: WATER_TOP + 12 + Math.random() * 60,
        r: 1.8 + Math.random() * 3.2,
        vy: -25 - Math.random() * 25
      });
    }
    for (let i = world.bubbles.length - 1; i >= 0; i--) {
      const b = world.bubbles[i];
      b.y += b.vy * dt;
      b.x += ((b.vx||0)+Math.sin(world.timeSec * 4 + i) * 18) * dt;
      if (b.y <= WATER_TOP) world.bubbles.splice(i, 1);
    }

    // Rain insects event
    if (world.rainTimer > 0) {
      world.rainTimer -= dt;
      if (Math.random() < dt * 11) {
        const ix = 60 + Math.random() * (world.w - 120);
        if (window.spawnFoodPellet) {
          window.spawnFoodPellet(ix, WATER_TOP + 4, 'insect', { vx: (Math.random() - 0.5) * 75, vy: 8 + Math.random() * 18 });
        } else {
          world.pellets.push({ x: ix, y: WATER_TOP + 4, vx: 0, vy: 14, r: 6.5, rot: 0, vr: 0, phase: Math.random() * 6, variant: 0, type: 'insect', onFloor: false, age: 0 });
        }
      }
    }

    // Pellets physics: buoyancy/current flutter ("troi bay"), wake turbulence, and pile stacking ("chong len nhau")
    const floorY = world.h - SAND_H - 4;
    const fastFishes = world.fishes.filter(f => (f.vx * f.vx + f.vy * f.vy) > 7225);
    const flowDamp = 1 - Math.exp(-3.6 * dt);
    const sandFriction = Math.exp(-9 * dt);
    for (let i = world.pellets.length - 1; i >= 0; i--) {
      const p = world.pellets[i];
      p.age += dt;
      if (p.r == null) p.r = p.type === 'meat' ? 9.5 : (p.type === 'insect' ? 6.5 : 5.5);
      if (p.vx == null) p.vx = 0;
      if (p.vy == null) p.vy = 0;
      if (p.rot == null) p.rot = 0;
      if (p.vr == null) p.vr = 0;
      if (p.phase == null) p.phase = i * 1.13;
      const baseFloor = floorY - p.r + 3;

      // Bubbler stream & waterfall updrafts lift pellets dynamically
      if (window.Aeration) Aeration.movePellet(p,dt);
      else if (world.bubbler) {
        for (const ax of [120,1320]) if(Math.abs(p.x-ax)<38 && p.y>WATER_TOP+30){p.vy-=108*dt;p.onFloor=false;}
      }
      if (world.bgId === '601120' && Math.abs(p.x - 240) < 95 && p.y < WATER_TOP + 220) {
        p.vx += ((p.x >= 240 ? 1 : -1) * 35 + Math.sin(world.timeSec * 5 + p.phase) * 28) * dt;
        p.vy += 45 * dt;
        p.onFloor = false;
      }

      // Fast-swimming fishes stir settled or falling pellets in their wake
      for (let k = 0; k < fastFishes.length; k++) {
        const f = fastFishes[k];
        if (Math.abs(p.x - f.x) < 48 && Math.abs(p.y - f.y) < 36) {
          const fspd = Math.hypot(f.vx, f.vy);
          const kick = Math.min(1, (fspd - 85) / 145);
          p.vx += (f.vx * 0.45 + (p.x - f.x) * 1.6) * kick * dt * 5.5;
          p.vy = Math.min(p.vy, -14 * kick) - (135 + Math.abs(f.vy) * 0.5) * kick * dt * 4.5;
          p.vr += (f.vx >= 0 ? 5.5 : -5.5) * kick * dt * 4.5;
          p.onFloor = false;
        }
      }

      if (!p.onFloor) {
        const e = sampleEnv(p.x, p.y);
        const baseSink = p.type === 'insect' ? 11 : (p.type === 'meat' ? 56 : 31);
        const flutter = (p.type === 'meat' ? 10 : (p.type === 'insect' ? 32 : 24)) * Math.sin(world.timeSec * (p.type === 'insect' ? 4.3 : 3.2) + p.phase);
        const tvx = e.flowX * (p.type === 'meat' ? 0.45 : 0.85) + flutter;
        const tvy = baseSink + e.flowY * (p.type === 'meat' ? 0.45 : 0.72);
        p.vx += (tvx - p.vx) * flowDamp;
        p.vy += (tvy - p.vy) * flowDamp;
        p.vr += clamp(p.vx * 0.04, -3.5, 3.5) * dt;
        p.vr *= Math.exp(-1.6 * dt);
        p.rot += p.vr * dt;

        const nx = clamp(p.x + p.vx * dt, p.r + 4, world.w - p.r - 4);
        if (!blocked(nx, p.y, p.r * 0.68)) p.x = nx;
        else p.vx = -p.vx * 0.35;

        const ny = clamp(p.y + p.vy * dt, WATER_TOP + p.r, baseFloor);
        if (ny >= baseFloor) {
          p.y = baseFloor;
          if (p.vy > 48) {
            p.vy = -p.vy * 0.24;
            p.vx *= 0.72;
          } else {
            p.vy = 0;
            p.vx *= 0.55;
            p.vr *= 0.35;
            p.onFloor = true;
          }
        } else if (!blocked(p.x, ny, p.r * 0.68)) {
          p.y = ny;
        } else if (p.vy >= 0) {
          if (p.vy > 46) {
            p.vy = -p.vy * 0.22;
            p.vx *= 0.72;
          } else {
            p.vy = 0;
            p.vx *= 0.5;
            p.vr *= 0.3;
            p.onFloor = true;
          }
        } else {
          p.vy = 0;
        }
      } else {
        p.vx *= sandFriction;
        p.vr *= sandFriction;
        p.rot += p.vr * dt;
        if (Math.abs(p.vx) > 2.2) {
          const nx = clamp(p.x + p.vx * dt, p.r + 4, world.w - p.r - 4);
          if (!blocked(nx, p.y, p.r * 0.68)) p.x = nx;
          else p.vx = 0;
        } else {
          p.vx = 0;
        }
      }
    }

    // Granular stacking / pile relaxation so pellets mound up naturally instead of overlapping flat
    if (world.pellets.length > 1) {
      const sorted = [...world.pellets].sort((a, b) => a.x - b.x);
      const nP = sorted.length;
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < nP; i++) {
          const a = sorted[i];
          for (let j = i + 1; j < nP; j++) {
            const b = sorted[j];
            const dx = b.x - a.x;
            if (dx > 22) break;
            const dy = b.y - a.y;
            const minD = (a.r + b.r) * 0.90;
            if (Math.abs(dy) >= minD) continue;
            const d2 = dx * dx + dy * dy;
            if (d2 >= minD * minD) continue;
            const d = Math.sqrt(d2);
            let nx, ny;
            if (d < 0.01) {
              nx = (i & 1) ? 0.6 : -0.6;
              ny = -0.8;
            } else {
              nx = dx / d;
              ny = dy / d;
            }
            const overlap = minD - d;
            const aTop = a.y <= b.y;
            const top = aTop ? a : b;
            const bot = aTop ? b : a;
            const tx = aTop ? -nx : nx; // unit vector pointing from bot -> top
            const ty = aTop ? -ny : ny;

            if (bot.onFloor && !top.onFloor) {
              top.x = clamp(top.x + tx * overlap * 0.85, top.r + 4, world.w - top.r - 4);
              top.y = clamp(top.y + ty * overlap * 0.85, WATER_TOP + top.r, floorY - top.r + 3);
              if (pass === 1) {
                if (Math.abs(dx) < minD * 0.50 && Math.abs(top.vy) < 45 && top.y < bot.y) {
                  top.onFloor = true;
                  top.vy = 0;
                  top.vx *= 0.5;
                  top.vr *= 0.4;
                } else if (top.y < bot.y) {
                  const roll = Math.sign(top.x - bot.x || (i & 1 ? 1 : -1));
                  top.vx += roll * 48 * dt;
                  top.vr += roll * 2.5 * dt;
                }
              }
            } else {
              const push = overlap * 0.46;
              a.x = clamp(a.x - nx * push, a.r + 4, world.w - a.r - 4);
              b.x = clamp(b.x + nx * push, b.r + 4, world.w - b.r - 4);
              a.y = clamp(a.y - ny * push, WATER_TOP + a.r, floorY - a.r + 3);
              b.y = clamp(b.y + ny * push, WATER_TOP + b.r, floorY - b.r + 3);
            }
          }
        }
      }
    }

    // Corpses physics & slow persistent decay (180s if no scavengers — water change cannot remove skeletons!)
    for (let i = world.corpses.length - 1; i >= 0; i--) {
      const c = world.corpses[i];
      c.age += dt;
      if (c.y < floorY - 4 && !blocked(c.x,c.y+38*dt,3)) c.y += 38 * dt;
      if (c.mass <= 0 || c.age > 180) {
        world.corpses.splice(i, 1);
      }
    }

    // Regenerate kelp slowly when NH3 & Snails provide nutrients
    const snailFert = world.fishes.filter(x => hasTrait(x, 'snailGrazer')).length * 0.22;
    if(window.Reef)Reef.tick(dt);else for (const k of world.kelps) {
      k.hp = Math.min(100, k.hp + (0.38 + world.nh3 * 0.02 + snailFert) * dt);
    }

    // Update UI bars
    const o2El = document.getElementById('o2Bar');
    o2El.style.width = Math.round(world.o2) + '%';
    o2El.style.background = world.o2 < 30 ? '#f43f5e' : (world.o2 < 55 ? '#f59e0b' : '#38bdf8');
    document.getElementById('o2Val').textContent = Math.round(world.o2) + '%';

    const nh3El = document.getElementById('nh3Bar');
    nh3El.style.width = Math.round(world.nh3) + '%';
    nh3El.style.background = world.nh3 > 65 ? '#f43f5e' : (world.nh3 > 38 ? '#f59e0b' : '#10b981');
    document.getElementById('nh3Val').textContent = Math.round(world.nh3) + '%';

    const bioEl = document.getElementById('bioBar');
    if (bioEl) {
      bioEl.style.width = Math.round(world.biofilter) + '%';
      bioEl.style.background = world.biofilter < 35 ? '#f43f5e' : (world.biofilter < 60 ? '#f59e0b' : '#a78bfa');
      document.getElementById('bioVal').textContent = Math.round(world.biofilter) + '%';
    }

    document.getElementById('popVal').textContent = world.fishes.length;
    document.getElementById('killVal').textContent = world.totalDeaths;
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(ax - bx, ay - by);
  }

  const INTENT = {air:'💨',heal:'🩺',seekDoc:'🩺',cool:'❄️',o2:'🫧',court:'💕',ambush:'👁️',stalk:'🎯', dash:'⚡', flee:'❗', grudge:'💢', rest:'💤', mob:'💢', hide:'💤', steal:'⚡', nip:'🎯', graze:'🌿', shelter:'🪨', baitball:'🌀', bodyguard:'🛡️', duel:'⚔️', raid:'🔥'};
  const INTENT_LABEL = {nursery:'Bơi theo mẹ',nest:'Quanh ổ trứng',air:'Tìm bờ thở',heal:'Trị bệnh',seekDoc:'Tìm Cá Bác Sĩ',cool:'Lặn tránh nóng',o2:'Tìm vùng Oxy',court:'Tìm bạn đời',ambush:'Phục kích',stalk:'Rình mồi',dash:'Lao đớp',flee:'Hoảng chạy',grudge:'Trả thù',rest:'Hồi sức',mob:'Hội đồng',hide:'Trốn sáng',steal:'Cướp cám',nip:'Rỉa vây',graze:'Gặm rong',feed:'Ăn mồi',wander:'Tuần tra',shelter:'Trú bão',baitball:'Cầu bầy đàn',bodyguard:'Bảo kê cùng chủ',duel:'Solo Đấu Trường',raid:'Đánh Boss Raid'};
  let aiFrameId = 0;
  let frameHunters = [];
  let frameTruce = false;
  const fishSize = f => {
    if (f._szFrame === aiFrameId) return f._sz;
    const s = f.p.bodyLength * f.growth * f.genes.sizeGene * getEvoTier(f.level).sizeMul;
    f._sz = s; f._szFrame = aiFrameId;
    return s;
  };
  const fishScale = f => f.p.scale * f.growth * f.genes.sizeGene * getEvoTier(f.level).sizeMul;
  const isCrawler = f => hasTrait(f, 'snailGrazer') || hasTrait(f, 'sandSifter');
  const metabolism = (f, tempOverride) => {const t=(tempOverride!==undefined)?tempOverride:sampleEnv(f.x,f.y).temp;return !hasTrait(f,'coldLover') && t<19 ? clamp(1-(19-t)*.15,.45,1):1;};
  const aggressive = f => f.p.group === 'fighter' || f.isFrenzy || f.genes.aggressionOffset >= 35;
  const hunter = f => f.p.group === 'predator' || f.isFrenzy || f.p.diet === 'carnivore';
  const COMBAT_AI = Object.freeze({
    // Predators: distinct hunting instincts, ambush styles, and lethality
    1014405: { huntBase: 64, snapRangeBonus: 18, annoyCdMul: 0.85, chaseSecBonus: 1.0, dmgMul: 1.05, fedDash: true, targetPref: 'small' }, // Cá Hồi Sóng Xanh (bùng nổ mạnh khi spawningFrenzy)
    1014243: { huntBase: 70, ambushBonus: 16, snapRangeBonus: 26, annoyCdMul: 0.72, chaseSecBonus: 1.4, dmgMul: 1.12, biteCdMul: 0.88, fedDash: true, targetPref: 'small' }, // Lươn Đốm Đá (phục kích hang gắt)
    1014144: { huntBase: 74, ambushBonus: 10, snapRangeBonus: 28, annoyCdMul: 0.78, chaseSecBonus: 1.0, dmgMul: 1.10, sizeCapBonus: 0.05, targetPref: 'small' }, // Cá Kèn Mõm Ống (hút mồi tầm trung)
    1013504: { huntBase: 66, ambushBonus: 18, snapRangeBonus: 34, annoyCdMul: 0.82, dmgMul: 1.15, biteCdMul: 0.95, targetPref: 'small' }, // Cá Lá Độc Bạch (rình tán rong cắn thả độc)
    1013375: { huntBase: 78, snapRangeBonus: 36, annoyCdMul: 0.65, chaseSecBonus: 2.0, sizeCapBonus: 0.10, dmgMul: 1.08, biteCdMul: 0.86, fedDash: true, targetPref: 'small' }, // Cá Nhái Bạc Cam (sát thủ tầng mặt)
    1014595: { huntBase: 82, snapRangeBonus: 30, annoyCdMul: 0.62, chaseSecBonus: 1.5, sizeCapBonus: 0.12, dmgMul: 1.12, biteCdMul: 0.88, fedDash: true, fedLethal: true, targetPref: 'small' }, // Cá Hố Bồ Nông (háu nuốt đáy sâu)
    1014252: { huntBase: 72, ambushBonus: 14, snapRangeBonus: 26, annoyCdMul: 0.70, chaseSecBonus: 1.6, dmgMul: 1.14, biteCdMul: 0.86, fedDash: true, fedLethal: true, targetPref: 'weak' }, // Cá Mù U Đá Đỏ (đao phủ kết liễu máu yếu)
    1013246: { huntBase: 54, snapRangeBonus: 18, annoyCdMul: 0.90, braveHpBonus: 0.12, dmgMul: 1.08, biteCdMul: 1.05, targetPref: 'warden' }, // Cá Voi Gai Xanh (hộ vệ trầm ổn, lì đòn)
    1014599: { huntBase: 56, snapRangeBonus: 26, annoyCdMul: 0.58, chaseSecBonus: 2.0, sizeCapBonus: 0.12, dmgMul: 1.12, biteCdMul: 0.84, fedDash: true, nightBoost: true, targetPref: 'weak' }, // Mực Ma Cà Rồng (bùng nổ ban đêm)
    // Fighters: distinct territorial, rival-dueling, or nimble fin-nipping styles
    1014681: { huntBase: 62, snapRangeBonus: 20, annoyCdMul: 0.72, nipRangeBonus: 32, nipThreshBonus: 16, nipCdMul: 0.65, targetPref: 'rival' }, // Bàng Chài Đuôi Đỏ (cướp mồi & rỉa vây láu cá)
    1013877: { huntBase: 64, snapRangeBonus: 24, annoyCdMul: 0.80, braveHpBonus: 0.10, sizeCapBonus: 0.10, dmgMul: 1.06, targetPref: 'warden' }, // Cá Bò Da Nhám (giáp dày lì lợm)
    1013648: { huntBase: 68, snapRangeBonus: 28, annoyCdMul: 0.68, guardRadiusBonus: 36, warnCdSec: 2.4, braveHpBonus: 0.08, dmgMul: 1.08, fedDash: true, targetPref: 'warden' }, // Cá Hồng Ngắn Giữ Ổ (canh hang cực gắt)
    1013546: { huntBase: 56, snapRangeBonus: 18, annoyCdMul: 0.85, braveHpBonus: 0.05, targetPref: 'rival' }, // Cá Hồng Bourbon (đầu đàn gắt giữ thứ bậc)
    1013427: { huntBase: 68, snapRangeBonus: 28, annoyCdMul: 0.70, chaseSecBonus: 1.4, sizeCapBonus: 0.08, dmgMul: 1.06, coldBoost: true, fedDash: true, targetPref: 'rival' }, // Cá Rồng Buồm Nam Cực (tuần tra nước lạnh)
    1013423: { huntBase: 52, snapRangeBonus: 16, annoyCdMul: 0.92, braveHpBonus: 0.14, dmgMul: 1.10, targetPref: 'warden' }, // Cá Vây Tay Cổ Đại (hóa thạch lì đòn, phản kích mạnh)
    1013129: { huntBase: 66, snapRangeBonus: 24, annoyCdMul: 0.72, sizeCapBonus: 0.10, fedDash: true, targetPref: 'rival' }, // Bạch Tuộc Chăn (đấu sĩ né đòn lắt léo)
    1013092: { huntBase: 72, snapRangeBonus: 34, annoyCdMul: 0.60, chaseSecBonus: 1.6, sizeCapBonus: 0.16, dmgMul: 1.06, biteCdMul: 0.88, braveHpBonus: 0.08, fedDash: true, targetPref: 'rival' }, // Cá Rồng Song Ấn (võ sĩ thích gạ kèo)
    1013148: { huntBase: 64, snapRangeBonus: 22, annoyCdMul: 0.66, nipRangeBonus: 40, nipThreshBonus: 18, nipCdMul: 0.58, fedDash: true, targetPref: 'rival' }, // Cá Cờ Công-Gô (kiếm sĩ rỉa vây nhanh)
    1013921: { huntBase: 68, snapRangeBonus: 26, annoyCdMul: 0.68, sizeCapBonus: 0.08, nightBoost: true, fedDash: true, targetPref: 'rival' }, // Mực Nang Mào Lam (rình chớp nhoáng)
    1014533: { huntBase: 66, snapRangeBonus: 26, annoyCdMul: 0.72, guardRadiusBonus: 30, warnCdSec: 2.6, braveHpBonus: 0.08, dmgMul: 1.06, targetPref: 'warden' }, // Thần Tiên Mặt Nạ Đen (quý tộc giữ lãnh địa)
  });
  const combatCfg = f => COMBAT_AI[f.id] || null;
  const knowsPoison = (f,o) => (f.memory.poison.get(o.id) || 0) > world.timeSec;
  const inCaveMouth = (x, y, c) => dist(x, y, c.x, c.y) < Math.max(46, (c.r || 42) * 0.96);
  const sameCave = (a, b) => world.caves.some(c => inCaveMouth(a.x, a.y, c) && inCaveMouth(b.x, b.y, c));
  const fishHiddenInCave = o => !!o.hiddenInCave || (o.intent === 'ambush' && world.caves.some(c => inCaveMouth(o.x, o.y, c)));
  const canSee = (f,o) => {
    if (o.onDryRock) return false;
    if (!lineClear(f.x,f.y,o.x,o.y,0,typeof fishCaveColliderId==='function'?fishCaveColliderId(f):null)) return false;
    const oDashing = o.intent === 'dash' || (o.dashLeft || 0) > 0;
    if (fishHiddenInCave(o) && !oDashing) return sameCave(f, o);
    const oInKelp = !!(o.hiddenInKelp && world.kelps.some(k=>k.hp>25 && Math.abs(o.x-k.x)<(k.width||100)*.45 && o.y>k.y-k.height*k.hp/100*.92 && o.y<k.y+18));
    if (oInKelp && !oDashing) return dist(f.x,f.y,o.x,o.y)<(hasTrait(f,'blindSonar')?105:56);
    return true;
  };
  const kelpHeight = k => k.height * k.hp / 100;
  const isSurfaceKelp = k => !!(k && (window.Reef?.isSurface?.(k) || k.surface || k.y < WATER_TOP + 120));
  function closest(items, score) {
    let best=null, min=Infinity; for (const item of items) {const v=score(item); if(v<min){min=v;best=item;}} return best;
  }
  function ledgeSurfaces(r) {
    return world.colliders.filter(c => c.label === 'Ghềnh đá' && c.w > 48).map(c => ({
      x1: c.x + 18, x2: c.x + c.w - 18, y: c.y - r - 2
    })).filter(s => s.y > WATER_TOP + 36 && !blocked((s.x1 + s.x2) * 0.5, s.y, r));
  }
  function onCrawlerSurface(f, floorY) {
    if (f.y >= floorY - 14) return true;
    const r = fishRadius(f);
    return world.colliders.some(c => c.label === 'Ghềnh đá' && f.x >= c.x && f.x <= c.x + c.w && Math.abs(f.y - (c.y - r - 2)) < 16);
  }
  function findCoolRefuge(f) {
    const r = fishRadius(f);
    const spots = [];
    for (const c of world.caves) if (r <= c.maxRadius && !blocked(c.x, c.y, r)) spots.push({ x: c.x, y: c.y, temp: sampleEnv(c.x, c.y).temp });
    for (const z of world.zones) if (z.temp < 0) { const p = nearestFree(z.x, z.y, r); spots.push({ x: p.x, y: p.y, temp: sampleEnv(p.x, p.y).temp }); }
    for(const z of window.LivingSeasons?.candidates('cold')||[]){const p=nearestFree(z.x,z.y,r);spots.push({...p,temp:sampleEnv(p.x,p.y).temp});}
    return closest(spots, s => s.temp * 120 + dist(f.x, f.y, s.x, s.y) * 0.35);
  }
  function findO2Refuge(f, floorY) {
    const r = fishRadius(f);
    const spots = [{ x: clamp(f.x, 80, world.w - 80), y: WATER_TOP + 34 }];
    if (window.Aeration) {
      for(const spot of Aeration.refuges(f.y)) spots.push(nearestFree(spot.x,spot.y,r));
    } else if (world.bubbler) {
      spots.push(nearestFree(120, Math.min(floorY - 90, f.y), r));
      spots.push(nearestFree(1320, Math.min(floorY - 90, f.y), r));
    }
    for (const z of world.zones) if (z.o2 >= 10) spots.push(nearestFree(z.x, z.y, r));
    for(const z of window.LivingSeasons?.candidates('o2')||[])spots.push(nearestFree(z.x,z.y,r));
    return closest(spots, s => dist(f.x, f.y, s.x, s.y) - sampleEnv(s.x, s.y).o2 * 4);
  }
  function pickEscapePoint(f, threat, refuge, floorY) {
    const r = fishRadius(f);
    // Crawlers (Snails & Crabs) scuttle horizontally along seabed or dive into a cave — never fly upward!
    if (isCrawler(f)) {
      const dir = f.x >= threat.x ? 1 : -1;
      const cave = world.caves.find(c => r <= c.maxRadius && Math.abs(c.x - f.x) < 260 && Math.abs(c.x - threat.x) > Math.abs(f.x - threat.x));
      if (cave) return { x: cave.x, y: Math.min(floorY - 2, cave.y + 10) };
      return { x: clamp(f.x + dir * 180, r + 24, world.w - r - 24), y: floorY - 2 };
    }
    const baseAng = Math.atan2(f.y - threat.y, f.x - threat.x);
    let best = null, bestScore = -Infinity;
    for (const off of [0, 0.58, -0.58, 1.15, -1.15, 1.75, -1.75]) {
      const a = baseAng + off;
      const cx = clamp(f.x + Math.cos(a) * 210, r + 24, world.w - r - 24);
      const cy = clamp(f.y + Math.sin(a) * 180, WATER_TOP + 34, floorY - 12);
      const free = !blocked(cx, cy, r);
      const clear = free && lineClear(f.x, f.y, cx, cy, r);
      const wallMargin = Math.min(cx, world.w - cx, cy - WATER_TOP, floorY - cy);
      let score = dist(cx, cy, threat.x, threat.y) * 1.15 + Math.min(120, wallMargin) * 0.9 - Math.abs(off) * 38 - speciesRisk(f,cx,cy)*32;
      if (clear) score += 110;
      else if (!free) score -= 180;
      if (refuge && dist(cx, cy, refuge.x, refuge.y) < dist(f.x, f.y, refuge.x, refuge.y)) score += 45;
      if (score > bestScore) { bestScore = score; best = { x: cx, y: cy }; }
    }
    return best || { x: f.x + Math.cos(baseAng) * 150, y: f.y + Math.sin(baseAng) * 120 };
  }
  function caveCap(c) {
    if(c.site)return c.maxRadius;
    return c.maxRadius === Infinity ? Infinity : c.maxRadius + (window.FishEconomy?.upgradeLevel?.('cave') || 0) * 6;
  }
  function kelpCap(k) {
    if (!k || (k.hp ?? 0) <= 25) return 0;
    return Math.max(2, Math.min(5, Math.round(1.5 + (k.hp / 100) * 2.1 + ((k.width || 100) / 115))));
  }
  function allocateKelpCover() {
    for (const k of world.kelps) {
      k._occupants = new Set();
      k._cap = kelpCap(k);
    }
    for (const f of world.fishes) {
      f._kelpGranted = false;
      f.coverDenied = false;
    }
    for (const k of world.kelps) {
      if (k._cap <= 0) continue;
      const surf = isSurfaceKelp(k);
      const kh = kelpHeight(k);
      const kw = (k.width || 100) * 0.44 * (surf ? .48 + .52 * k.hp / 100 : 1);
      const inside = [];
      for (const f of world.fishes) {
        if (f.isBoss || f.onDryRock || f.hiddenInCave) continue;
        if (surf && isCrawler(f)) continue;
        if (fishRadius(f) > Math.max(30, kw * 1.15)) continue;
        const inY = f.y > k.y - kh * 0.92 && f.y < k.y + 18;
        if (Math.abs(f.x - k.x) < kw && inY) {
          const cy = k.y - kh * 0.45;
          inside.push({ f, score: Math.hypot(f.x - k.x, f.y - cy) + fishRadius(f) * 0.8 });
        }
      }
      inside.sort((a, b) => a.score - b.score);
      for (let i = 0; i < inside.length; i++) {
        if (i < k._cap) {
          k._occupants.add(inside[i].f.uid);
          inside[i].f._kelpGranted = true;
        } else {
          inside[i].f.coverDenied = true;
        }
      }
    }
  }
  function shelter(f, floorY, opts = false) {
    const caveOnly = opts === true || !!opts?.caveOnly;
    const preferCave = !!opts?.preferCave;
    const preferKelp = !!opts?.preferKelp;
    const fR = fishRadius(f);
    const avoidIdx = world.timeSec < (f._avoidCaveUntil || 0) ? f._avoidCaveIdx : -1;
    const caveSpots = world.caves
      .map((c, idx) => ({ c, idx }))
      .filter(({ c, idx }) => idx !== avoidIdx && fR <= caveCap(c) && (!window.LivingTerrain || LivingTerrain.available(c, f)) && !blocked(c.x, c.y, fR))
      .map(({ c, idx }) => ({ x: c.x, y: c.y, r: c.r * 0.75, kind: 'cave', owner: c.ownerUid, caveIdx: idx }));
    const kelpSpots = [];
    if (!caveOnly) {
      for (const k of world.kelps) {
        const cap = k._cap ?? kelpCap(k);
        const occ = k._occupants?.size || 0;
        const alreadyIn = !!k._occupants?.has(f.uid);
        if (cap <= 0 || (!alreadyIn && occ >= cap)) continue;
        if (fR > Math.max(30, (k.width || 100) * 0.48)) continue;
        const surf = isSurfaceKelp(k);
        if (surf && isCrawler(f)) continue;
        const ky = Math.max(WATER_TOP + fR + 4, k.y - kelpHeight(k) * 0.45);
        if (!blocked(k.x, ky, fR)) {
          kelpSpots.push({ x: k.x, y: ky, r: surf ? 44 : 35, kind: 'kelp', surface: surf, occ, cap });
        }
      }
    }
    const spots = [...caveSpots, ...kelpSpots];
    if (!spots.length) return null;
    const wastes = world.wastes || [];
    const fSz11 = fishSize(f) * 1.1;
    const hList = frameHunters.length ? frameHunters : world.fishes;
    return closest(spots, p => {
      let cost = dist(f.x, f.y, p.x, p.y);
      if (p.kind === 'cave' && p.owner && p.owner !== f.uid && !frameTruce) cost += 120;
      if (preferCave && p.kind === 'kelp') cost += 460;
      if (preferKelp && p.kind === 'kelp') cost -= 65;
      if (p.kind === 'kelp') {
        cost += (p.occ / Math.max(1, p.cap)) * 70;
        if (p.surface && (f.p.zone === 'surface' || (f.p.group === 'prey' && f.y < floorY * 0.72))) cost -= 55;
        if (!p.surface) {
          let rotNear = 0;
          for (const w of wastes) if (w.rotting && Math.abs(w.x - p.x) < 110) rotNear++;
          if (rotNear >= 2) cost += 180;
        }
      }
      const caveThr = p.kind === 'cave' ? Math.max(150, (p.r || 48) * 1.9) : 0;
      const maxChk = caveThr > 180 ? caveThr : 180;
      let risk = 0;
      for (let i = 0; i < hList.length; i++) {
        const o = hList[i];
        if (o === f || fishSize(o) <= fSz11) continue;
        if (!frameHunters.length && !hunter(o)) continue;
        const dx = p.x - o.x;
        if (dx > maxChk || dx < -maxChk) continue;
        const dy = p.y - o.y;
        if (dy > maxChk || dy < -maxChk) continue;
        const dP = Math.hypot(dx, dy);
        if (caveThr && dP < caveThr) {
          if (!frameTruce) return Infinity;
          risk += 900; continue;
        }
        if (dP < 180 && !(fishHiddenInCave(o) && o.intent !== 'dash')) risk += 220;
      }
      return cost + risk;
    });
  }
  function growFish(f, amount) {
    const prev=f.maxHp; f.growth=Math.min(f.maxGrowth,f.growth+amount);
    const nat = window.nativeHpMul ? window.nativeHpMul(f.generation) : 1;
    f.maxHp=f.p.hp*f.growth*f.genes.sizeGene*getEvoTier(f.level).hpMul*nat*(f.isBoss?1.25:1); f.hp=Math.min(f.maxHp,f.hp+Math.max(0,f.maxHp-prev));
  }
  // Boids: separation, alignment and cohesion in velocity space, plus extra personal-space aversion for solitary fish.
  function boidGrid(snapshot){
    const grid=new Map();
    for(let i=0;i<snapshot.length;i++){const o=snapshot[i],key=Math.floor(o.x/180)+','+Math.floor(o.y/180);let bucket=grid.get(key);if(!bucket)grid.set(key,bucket=[]);bucket.push(i);}
    return grid;
  }
  function boidCandidates(f,snapshot,grid){
    if(!grid)return snapshot;
    const x=Math.floor(f.x/180),y=Math.floor(f.y/180),ids=[];
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)for(const i of grid.get((x+dx)+','+(y+dy))||[])ids.push(i);
    return ids.sort((a,b)=>a-b).map(i=>snapshot[i]);
  }
  function boidForce(f, school, snapshot, splitActive, ignoreUid = null, grid=null) {
    let sx=0,sy=0,ax=0,ay=0,cx=0,cy=0,n=0;
    const fSz = fishSize(f);
    const solitary = !school && !isCrawler(f) && ((speciesProfile(f).social ?? 0) <= 0.1 || (f.genes?.socialGene ?? 0.5) < 0.25);
    const radScale = solitary ? 0.44 : 0.29;
    const pushForce = solitary ? 132 : 95;
    for (const o of boidCandidates(f,snapshot,grid)) {
      if(o.uid===f.uid || o.uid===ignoreUid || o.onDryRock) continue;
      const dx=f.x-o.x,dy=f.y-o.y;
      if(Math.abs(dx)>180 || Math.abs(dy)>180) continue;
      const d=Math.hypot(dx,dy);
      const radius=(fSz+o.size)*radScale;
      if(d<radius){const push=(1-d/radius)*pushForce; sx+=(d>0.1?dx/d:(f.uid<o.uid?-1:1))*push;sy+=(d>0.1?dy/d:0)*push;}
      if(school && o.id===f.id && d<155){ax+=o.vx;ay+=o.vy;cx+=o.x;cy+=o.y;n++;}
    }
    if(n && !splitActive){sx+=(ax/n-f.vx)*.40+(cx/n-f.x)*.55; sy+=(ay/n-f.vy)*.40+(cy/n-f.y)*.55;}
    return {x:sx,y:sy};
  }
  function updateFishAI(dt) {
    aiFrameId++;
    const w = world.w, h = world.h;
    const floorY = h - SAND_H - 18;
    const hrs = world.dayFloat * 24;
    const isNight = hrs < 6 || hrs >= 19;
    frameTruce = !!(world.eventState?.active && !window.isBloodMoonActive?.() && (window.isRaidEvent?.() || window.isMajorDangerEvent?.() || world.eventState?.shelterOrder));
    frameHunters = [];
    for (let i = 0; i < world.fishes.length; i++) {
      const o = world.fishes[i];
      fishSize(o);
      if (!o.onDryRock && hunter(o)) frameHunters.push(o);
    }

    window.LivingWorld?.scan();
    window.Ecosystem?.scan();
    window.EcoDynamics?.scan();
    window.EcoDynamics?.beginFrame?.();
    updateEveryday(dt);
    updateSpeciesAI();
    window.LivingTerrain?.allocate();
    allocateKelpCover();
    const tickFish = [...world.fishes];
    const snapshot = tickFish.map(f=>({uid:f.uid,id:f.id,x:f.x,y:f.y,vx:f.vx,vy:f.vy,size:fishSize(f),onDryRock:f.onDryRock}));
    const neighborsGrid=snapshot.length>=32?boidGrid(snapshot):null;
    for (const f of tickFish) {
      if (!world.fishes.includes(f)) continue;
      const env=sampleEnv(f.x,f.y);
      const oldIntent=f.intent;
      f.intent='wander';
      f.nipRetreat=Math.max(0,f.nipRetreat-dt);
      for (const [id,until] of f.memory.poison) if(until<=world.timeSec) f.memory.poison.delete(id);
      if(f.memory.grudge && f.memory.grudge.until<=world.timeSec) f.memory.grudge=null;
      if(f.memory.alarm && f.memory.alarm.until<=world.timeSec) f.memory.alarm=null;

      f.age += dt;
      f.buffTimer = Math.max(0, (f.buffTimer || 0) - dt);
      if (f.ownerName) grantFishExp(f, 1.0 * dt);
      f.biteCd = Math.max(0, f.biteCd - dt);
      f.annoyCd = Math.max(0, (f.annoyCd || 0) - dt);
      f.breedCd = Math.max(0, f.breedCd - dt * (window.LivingWorld?.active() && world.bgId==='201014' && f.p.group==='prey' ? 1.15 : 1));
      f.turnCooldown = Math.max(0, f.turnCooldown - dt);
      f.hitFlash = Math.max(0, f.hitFlash - dt);
      f.dazzleTimer=Math.max(0,(f.dazzleTimer||0)-dt);
      f.panicTimer = Math.max(0, f.panicTimer - dt);

      // Hunger & Starvation (ambushers waiting motionless burn half as much energy!)
      const ambushSave = (oldIntent === 'ambush'||oldIntent==='shell'||oldIntent==='snooze') && Math.hypot(f.vx, f.vy) < 28 ? 0.45 : 1;
      const hungerDrain = (f.p.group === 'predator' ? 0.38 : f.p.group === 'support' ? 0.22 : 0.28) * (f.isFrenzy ? 1.35 : 1) * metabolism(f, env.temp) * ambushSave;
      f.hunger = Math.max(0, f.hunger - hungerDrain * dt * (window.Ecosystem?.cost(f)??1) * (window.LivingWorld?.active() && ((world.bgId==='601120'&&hasTrait(f,'currentShield'))||(world.bgId==='601001'&&f.p.group==='bottom')) ? .82 : 1));
      if (f.hunger <= 0) {
        f.hp -= 5.2 * dt;
      } else if (!f.postSpawn && f.hunger > 72 && f.hp < f.maxHp) {
        f.hp = Math.min(f.maxHp, f.hp + 2.5 * dt);
      }
      // Post-spawning exhaustion: temporarily weakened & slower after spawning, recovers naturally (faster when well-fed) — does NOT kill the fish!
      if (f.postSpawn) {
        if (typeof f.postSpawnTimer !== 'number' || f.postSpawnTimer <= 0) f.postSpawnTimer = 38;
        f.postSpawnTimer -= dt * (f.hunger > 60 ? 1.8 : 1.0);
        f.stamina = Math.min(45, f.stamina + 3 * dt);
        if (f.hunger > 65 && f.hp < f.maxHp * 0.7) f.hp = Math.min(f.maxHp * 0.7, f.hp + 1.2 * dt);
        if (f.postSpawnTimer <= 0) {
          f.postSpawn = false;
          f.postSpawnTimer = 0;
          addPopup(f.x, f.y - 24, '💪 Hồi sức sau sinh sản!', '#6ee7b7');
        }
      }

      const natImmune = 1 + Math.min(0.28, (f.generation || 0) * 0.07);
      // Venom DoT
      if (f.venomTimer > 0) {
        f.venomTimer -= dt;
        f.hp -= (7.5 / (f.genes.immuneGene * natImmune)) * dt;
        if (Math.random() < dt * 3) addPopup(f.x, f.y - 22, '☠️', '#a3e635');
      }

      // Local bottom waste spore zone: unfiltered rotting waste spreads fungus; Grass & Fan Coral neutralize it
      const inWasteSpores = !f.onDryRock && world.wastes && world.wastes.length > 0 && world.wastes.some(w => w.rotting && Math.abs(f.x - w.x) < 120 && Math.abs(f.y - w.y) < 110 && !window.Reef?.isFilteredAt?.(w.x, w.y));
      if (inWasteSpores && f.ichTimer <= 0 && !hasTrait(f, 'doctorFish') && !hasTrait(f, 'envHardy') && Math.random() < (dt * 0.045) / (f.genes.immuneGene * natImmune)) {
        f.ichTimer = 18;
        addPopup(f.x, f.y - 20, '🍄 Nấm phân đáy!', '#f8fafc');
      }
      // White Spot (Ich) Disease: mild debuff in healthy water, spreads slowly ONLY when water quality is poor
      if (f.ichTimer > 0) {
        f.ichTimer -= dt * f.genes.immuneGene * natImmune * (inWasteSpores ? 0.55 : (env.nh3 < 25 ? 1.35 : 1));
        const ichFloor = (env.nh3 >= 50 || f.hunger <= 10) ? 0 : f.maxHp * 0.22;
        if (f.hp > ichFloor) {
          f.hp = Math.max(ichFloor, f.hp - ((inWasteSpores ? 1.15 : 0.75) / (f.genes.immuneGene * natImmune)) * dt);
        }
        if (env.nh3 >= 28 || env.o2 < 60 || inWasteSpores) {
          for (const other of world.fishes) {
            if (other !== f && other.ichTimer <= 0 && !other.onDryRock && !hasTrait(other, 'doctorFish') && dist(f.x, f.y, other.x, other.y) < 30) {
              if (Math.random() < (dt * 0.14) / other.genes.immuneGene) {
                other.ichTimer = 14;
                addPopup(other.x, other.y - 20, '🍄 Lây nấm!', '#f8fafc');
              }
            }
          }
        }
      }
      // Anemone sting defense: repels large predators/fighters trying to raid small prey inside anemones
      if (!f.isBoss && !f.onDryRock && fishSize(f) > 72 && (f.p.group === 'predator' || f.p.group === 'fighter') && (f._anemoneCd || 0) <= world.timeSec) {
        const anem = window.Reef?.anemoneAt?.(f.x, f.y);
        if (anem) {
          f.vx += Math.sign(f.x - anem.x || 1) * 145;
          f.vy -= 95;
          f.shockStun = Math.max(f.shockStun || 0, 0.55);
          f.huntTarget = null;
          f.dashLeft = 0;
          f._anemoneCd = world.timeSec + 3.2;
          addPopup(f.x, f.y - 24, '⚡ Hải quỳ châm!', '#f472b6');
        }
      }

      // Environmental Stress (O2, NH3, Temp)
      if (!f.onDryRock && env.o2 < 30) {
        const o2Stress = (30 - env.o2) * 0.28;
        f.hp -= o2Stress * dt / (window.Ecosystem?.tolerance(f,'oxygenGene')??1);
      }
      if (env.nh3 > 50) {
        const resist = (hasTrait(f, 'envHardy') ? 0.08 : 1.0) / f.genes.immuneGene;
        f.hp -= (env.nh3 - 50) * 0.14 * resist * dt / (window.Ecosystem?.tolerance(f,'pollutionGene')??1);
      }
      if (hasTrait(f, 'coldLover') && env.temp >= 27) {
        f.hp -= (env.temp - 26) * 1.55 * dt;
      }

      if (f.hp <= 0) {
        const cause = f.postSpawn ? 'kiệt sức sau mùa sinh sản' : (f.venomTimer > 0 ? 'trúng độc Cá Lá' : (f.ichTimer > 0 ? 'bệnh nấm trắng' : (env.o2 < 25 ? 'ngạt Oxy' : (env.nh3 > 55 ? 'ngộ độc NH3' : (hasTrait(f, 'coldLover') && env.temp >= 27 ? 'sốc nhiệt nóng' : 'đói kiệt sức')))));
        killFish(f, cause, null);
        continue;
      }

      if(window.LivingSurface?.maybe(f,dt,oldIntent))continue;

      // Mudskipper actively seeks an accessible shoreline when oxygen is low or to bask.
      let airTarget=null;
      if (hasTrait(f, 'amphibious')) {
        const rock = closest(world.dryRocks,r=>dist(f.x,f.y,r.x,r.y));
        const critAir = (f.onDryRock ? world.o2 : env.o2) < 24;
        const canHop = world.timeSec >= (f.dryRockCd || 0) || critAir;
        if (!f.onDryRock && canHop && !isNight && rock && !window.LivingSurface?.storm() && !world.eventState?.active && f.hunger>55 && dist(f.x,f.y,rock.x,rock.y)<420 && Math.random()<dt*.035) f.airUntil=world.timeSec+14;
        if (!f.onDryRock && canHop && f.panicTimer > 0) f.airUntil = Math.max(f.airUntil || 0, world.timeSec + 2.6);
        const needAir = (f.onDryRock ? world.o2 : env.o2) < 36 || (!f.onDryRock && canHop && (f.panicTimer > 0 || (f.airUntil || 0) > world.timeSec || f.hp < f.maxHp * 0.45));
        if(rock && needAir && !f.onDryRock && canHop) airTarget=nearestFree((rock.waterX??rock.x)+(rock.side??1)*(fishRadius(f)+14),WATER_TOP+Math.max(35,fishRadius(f)+15),fishRadius(f));
        if (rock && airTarget && !f.onDryRock && dist(f.x,f.y,airTarget.x,airTarget.y)<30) {
          f.onDryRock = true;window.dexEvent?.(f,'dry');window.LivingSurface?.splash(f.x,.65);
          f.airUntil = 0;
          f.dryRockMinUntil = world.timeSec + 5.0;
          addPopup(f.x, f.y - 20, '💨 Nhảy lên bờ!', '#38bdf8');
        } else if (f.onDryRock && world.timeSec >= (f.dryRockMinUntil || 0) && ((!needAir && world.o2 > 48 && Math.random() < dt * 0.35)||window.LivingSurface?.storm()&&world.o2>38)) {
          f.onDryRock = false;
          f.panicTimer = 0;
          f.airUntil = 0;
          f.dryRockCd = world.timeSec + 5.0;
          const r = fishRadius(f);
          const waterSpot = rock ? nearestFree((rock.waterX??rock.x)+(rock.side??1)*(r+18), WATER_TOP+r+30, r) : null;
          if (waterSpot && !blocked(waterSpot.x, waterSpot.y, r)) { f.x = waterSpot.x; f.y = waterSpot.y; f.nav = null; }
          else relocateFish(f);
          f.vx = (rock && rock.x < world.w * .5 ? 1 : -1) * 55;
          f.vy = 45;window.LivingSurface?.splash(f.x,.8);
        }
        if (f.onDryRock && rock) {
          f.x += (rock.x - f.x) * 3.5 * dt;
          f.y += (rock.y - 6 - f.y) * 3.5 * dt;
          f.vx *= 0.8; f.vy *= 0.8;
          f.intent='rest'; f.stamina=Math.min(100,f.stamina+22*dt);
          f.hp = Math.min(f.maxHp, f.hp + 3.0 * dt);
          f.state.update(dt * 0.45);
          f.state.apply(f.skel);
          const crownSlot = f.skel.findSlot('a_crown');
          if (crownSlot) {
            crownSlot.setAttachment(f.kills >= 2 && f.sp.crownAtt ? f.skel.getAttachment(crownSlot.data.index, f.sp.crownAtt) : null);
          }
          f.skel.x = f.x;
          f.skel.y = -f.y;
          f.skel.scaleX = f.facing * fishScale(f);
          f.skel.scaleY = fishScale(f);
          f.skel.updateWorldTransform();
          continue;
        }
      }

      // True-to-lore Salmon Spawning Run (needs an opposite-gender adult mate; parents spawn fry then enter post-spawning senescence!)
      if (hasTrait(f, 'spawningFrenzy') && !f.postSpawn && f.growth >= 0.90 && f.age >= 45) {
        f.frenzyTimer += dt;
        if (!f.isFrenzy && f.frenzyTimer > 54 && f.hunger > 55) {
          f.isFrenzy = true;window.dexEvent?.(f,'frenzy');
          f.frenzyTimer = 0;
          addPopup(f.x, f.y - 26, '🔥 Mùa hồi sinh sản!', '#fb7185');
        } else if (f.isFrenzy) {
          const predCount = world.fishes.filter(x => x.p.group === 'predator' && !x.postSpawn).length;
          const mate = world.fishes.find(o => o !== f && o.id === f.id && o.gender !== f.gender && o.growth >= 0.85 && !o.postSpawn && !o.onDryRock && dist(f.x, f.y, o.x, o.y) < 160 && lineClear(f.x, f.y, o.x, o.y, 0));
          if (mate && (window.FishEconomy?.active() ? FishEconomy.canAdd(f.id) : world.fishes.length + world.eggs.length < 44) && predCount + pendingPredators() < 6) {
            const fryN = Math.min(2, 6 - predCount - pendingPredators());
            let born = 0;
            for (let k = 0; k < fryN; k++) {
              if (layEgg(f, mate, .38, 44)) born++;
            }
            for (const par of [f, mate]) {
              par.isFrenzy = false;
              par.frenzyTimer = 0;
              par.postSpawn = true;
              par.postSpawnTimer = 38;
              window.dexEvent?.(par,'postSpawn');
              par.hp = Math.min(par.hp, par.maxHp * 0.45);
              par.stamina = 0;
              par.hunger = Math.min(par.hunger, 28);
              addPopup(par.x, par.y - 26, '🥀 Mệt lả hậu sinh sản (cần nghỉ)', '#cbd5e1');
            }
            if (born > 0) {
              const gen = Math.max(f.generation, mate.generation) + 1;
              addPopup(f.x, f.y - 44, `🥚 Đẻ ${born} trứng!`, '#6ee7b7');
              addLog(`🥚 Cặp <b>${f.p.vi}</b> đẻ <b>${born} trứng (F${gen})</b> rồi suy yếu tạm thời (cho ăn để hồi sức nhanh)!`, 'birth');
            }
          } else if (f.frenzyTimer > 14) {
            // No opposite-gender mate found: territorial frenzy ends without cloning!
            f.isFrenzy = false;
            f.frenzyTimer = 0;
            f.stamina *= 0.45;
            f.hunger = Math.max(20, f.hunger - 14);
          }
        }
      }

      // Habitat and sensory model. Grazed or overcrowded kelp loses effective cover immediately.
      f.hiddenInKelp = !!f._kelpGranted
        && (hasTrait(f,'plantStealth') || f.p.group==='prey' || f.p.group==='support' || oldIntent==='rest' || oldIntent==='ambush' || oldIntent==='shelter' || oldIntent==='hide');
      f.hiddenInCave = window.LivingTerrain?LivingTerrain.hidden(f):world.caves.some(c=>dist(f.x,f.y,c.x,c.y)<c.r*(oldIntent==='shelter'?.92:.82) && fishRadius(f)<=caveCap(c)) && ['hide','rest','wander','ambush','cool','shelter'].includes(oldIntent);
      f.inBaitBall = false;
      let sight = hasTrait(f,'blindSonar') ? (isNight?340:115) : (f.p.group==='predator'?340:265);
      if(isNight && !hasTrait(f,'blindSonar') && !hasTrait(f,'nocturnal')) sight*=.56;
      if(env.nh3>45 && !hasTrait(f,'blindSonar')) sight*=.68;
      if(!hasTrait(f,'blindSonar')) sight*=.52+.48*env.light;
      if(hasTrait(f,'alarmLeader')) sight*=1.45;
      const hungry=f.hunger<20, hpRatio=f.hp/f.maxHp, size=fishSize(f);
      if(hpRatio<.35) f.wounded=true; else if(hpRatio>.58) f.wounded=false;
      if(f.stamina<12) f.exhausted=true; else if(f.stamina>=48) f.exhausted=false;
      const others=world.fishes.filter(o=>o!==f && !o.onDryRock);
      const dTo=o=>dist(f.x,f.y,o.x,o.y);
      const aggr=f.genes.aggressionOffset;
      const cAi = combatCfg(f);
      const isFierce = aggr >= 24 || f.isFrenzy || !!window.isBloodMoonActive?.();
      const losingBadly = hpRatio < Math.max(0.14, (isFierce ? 0.22 : 0.36) - (cAi?.braveHpBonus || 0));
      const combatPower = o => o.hp * (0.6 + fishSize(o) / 140) * (o.p.group === 'predator' ? 1.25 : (o.p.group === 'fighter' ? 1.12 : 0.78));
      const outmatched = o => combatPower(o) > combatPower(f) * (isFierce ? 1.55 : 1.18);
      const threatDistBase = hasTrait(f,'alarmLeader') ? 200 : 155;
      const chasingMe = o => o.huntTarget === f.uid && ['dash','stalk','grudge','hunt','bodyguard','mob','ecoFight','ecoGuard'].includes(o.intent) && (o.intent==='dash' || o.dashLeft>0 || dTo(o)<185) && dTo(o) < Math.min(sight * 1.15, 310);
      const threatList=others.filter(o=>{
        if (chasingMe(o) && (losingBadly || outmatched(o) || f.p.group==='prey' || f.p.group==='support' || f.nipRetreat>0)) return true;
        if (!hunter(o) || fishSize(o)<=size*1.12) return false;
        const maxTD = Math.min(sight,(o.intent==='dash'||o.dashLeft>0)?220:threatDistBase);
        if (Math.abs(o.x - f.x) >= maxTD || Math.abs(o.y - f.y) >= maxTD || dTo(o) >= maxTD) return false;
        // Calm warden/bossTaunt fighters swimming peacefully at their cave don't trigger perpetual panic unless actively attacking
        const calmWarden = (combatCfg(o)?.targetPref === 'warden' || hasTrait(o, 'bossTaunt')) && !o.isFrenzy && !['dash','stalk','hunt','grudge','mob','nip','duel','bodyguard'].includes(o.intent);
        if (calmWarden) return false;
        if (window.EcoDynamics && !EcoDynamics.allowed(o, f, 'hunt')) return false;
        return canSee(f,o);
      });
      const alarm=f.memory.alarm && others.find(o=>o.uid===f.memory.alarm.uid && dTo(o)<310 && (chasingMe(o) || canSee(f,o)) && (losingBadly || outmatched(o) || fishSize(o)>size*1.08 || f.p.group==='prey' || f.p.group==='support'));
      if(f.split && f.split.until<=world.timeSec) f.split=null;
      let threat=closest(threatList,dTo) || alarm || (f.split && others.find(o=>o.uid===f.split.uid));
      // Flee hysteresis: commit to escaping until safely +85px beyond trigger range (prevents flee <-> roam 2-state loop!)
      if (threat) {
        f.fleeUid = threat.uid;
        f.fleeUntil = world.timeSec + 1.8;
        if (f.everyday) { f.everyday.goal = null; f.everyday.waitUntil = 0; }
      } else if (f.fleeUntil > world.timeSec && f.fleeUid) {
        const prevThreat = others.find(o => o.uid === f.fleeUid && dTo(o) < (chasingMe(o) ? 330 : threatDistBase + 85) && (chasingMe(o) || canSee(f,o)));
        if (prevThreat) threat = prevThreat;
        else f.fleeUntil = 0;
      }
      if(threat && hasTrait(f,'alarmLeader')) for(const ally of others) if(ally.p.group==='prey' && dTo(ally)<220){ally.memory.alarm={uid:threat.uid,until:world.timeSec+2.4};if(!f.dexObserved?.has('alarm'))window.dexEvent?.(f,'alarm');}
      const poisonThreat=closest(others.filter(o=>knowsPoison(f,o) && dTo(o)<110),dTo);
      // Lazy & 0.65s-cached shelter lookup (saves ~35 O(N^2) scans/frame on calm fish!)
      const getRefuge = () => {
        if (f._refugeUntil > world.timeSec && f._refuge !== undefined) return f._refuge;
        f._refuge = shelter(f, floorY);
        f._refugeUntil = world.timeSec + 0.65;
        return f._refuge;
      };
      // Utility candidates. Survival outranks ordinary food; desperation shifts the trade-off.
      const choices=[{mode:'wander',score:5}];
      const offer=(mode,score,target=null)=>{if(target&&['hunt','grudge','mob','nip','bodyguard','ecoFight','ecoGuard'].includes(mode)&&window.EcoDynamics&&!EcoDynamics.allowed(f,target,mode))return;choices.push({mode,score,target});};
      // Juveniles loosely trail a living mother only when survival/food do not demand otherwise.
      if(f.motherUid && world.timeSec < f.nurseryUntil && f.hunger>60 && !threat && !f.wounded && !f.exhausted){
        const mother=others.find(o=>o.uid===f.motherUid && !o.postSpawn && !o.onDryRock && dTo(o)<750);
        if(mother && !['dash','flee','grudge','mob'].includes(mother.intent)){
          const gap=(fishSize(mother)+size)*.55+18, side=f.uid%2?1:-1;
          offer('nursery',60,{x:mother.x-mother.facing*gap,y:mother.y+side*(12+f.uid%4*4),mother});
        }
      }
      if(speciesEggCare(f) && f.hunger>70 && !threat && !f.wounded && !f.exhausted){
        const egg=world.eggs.find(e=>e.parent.uid===f.uid||e.mate.uid===f.uid);
        if(egg)offer('nest',58,{x:egg.x,y:egg.y-65});
      }
      if(airTarget) offer('air',180,airTarget);
      if(hasTrait(f,'coldLover') && env.temp>=25.5){
        const coolSpot=findCoolRefuge(f);
        if(coolSpot && coolSpot.temp < env.temp - 0.6) offer('cool',env.temp>=27?142:96,coolSpot);
      }
      if(!f.onDryRock && env.o2<35 && !hasTrait(f,'amphibious') && !isCrawler(f)){
        const o2Spot=findO2Refuge(f,floorY);
        if(o2Spot) offer('o2',env.o2<26?148:116,o2Spot);
      }
      if(window.LivingSeasons?.active()&&!f.onDryRock&&!isCrawler(f)&&env.nh3>Math.max(42,world.nh3+5)){
        const spots=(window.LivingSeasons.candidates('o2')||[]).map(z=>nearestFree(z.x,z.y,fishRadius(f)));
        const cleaner=closest(spots,p=>sampleEnv(p.x,p.y).nh3*18+dist(f.x,f.y,p.x,p.y)*.3);
        if(cleaner&&sampleEnv(cleaner.x,cleaner.y).nh3<env.nh3-5)offer('o2',108,cleaner);
      }
      if(f.wounded){const rf=getRefuge(); if(rf) offer('rest',hungry?72:145,rf);}
      if(f.exhausted){const rf=getRefuge(); if(rf) offer('rest',(hungry||f.huntTarget)?68:112,rf);}
      if(hasTrait(f,'blindSonar') && !window.EcoDynamics?.has(f,'open') && !(window.EcoDynamics?.effectiveNight(f,isNight)??isNight)) {
        const preyAtMouth = f.p.group==='predator' && f.hunger<45 && others.some(o=>o.id!==f.id && !o.hiddenInCave && fishSize(o)<size*1.1 && dTo(o)<150 && canSee(f,o));
        offer('hide',(hungry||preyAtMouth)?78:150,shelter(f,floorY,true));
      }
      // 1. Collective Disaster Shelter: weak/bottom/support/wounded fish huddle inside caves & kelp during deadly storms & Bosses!
      const evAct = world.eventState?.active;
      const bossThreat = (evAct === 'boss_shark' || evAct === 'boss_kraken' || evAct === 'boss_angler'
        || evAct === 'boss_judge' || evAct === 'boss_naga' || evAct === 'boss_witch' || evAct === 'boss_dragon_rider' || evAct === 'mushroom_plague'
        || (evAct === 'treasure_mimic' && world.eventState?.actors?.[0]?.chestPhase === 'mimic'));
      const markedByJudge = world.eventState?.actors?.some(a => a.judgeTargetUid === f.uid);
      if (bossThreat && hasTrait(f, 'clearSight') && !f.hiddenInCave) {
        for (const ally of others) {
          if (['prey','support','bottom'].includes(ally.p.group) && dTo(ally) < 260) ally.panicTimer = Math.max(ally.panicTimer || 0, 1.5);
        }
      }
      const braceWhirlpool = (evAct === 'whirlpool' && hasTrait(f, 'currentShield') && hpRatio >= 0.42);
      const shelterOrdered = !!world.eventState?.shelterOrder;
      const helpMush = !shelterOrdered && (evAct === 'mushroom_plague' && (hasTrait(f, 'stingAura') || hasTrait(f, 'plantGrazer') || f.p.group === 'predator' || f.p.group === 'fighter') && hpRatio > 0.50);
      const isEconomicRole = ['prey','support','bottom'].includes(f.p.group);
      const needsBossCover = bossThreat && !hasTrait(f, 'bossTaunt') && !helpMush && (isEconomicRole || hpRatio < 0.42);
      const stormDanger = (shelterOrdered && (bossThreat || window.isMajorDangerEvent?.()))
        || (markedByJudge || evAct === 'lightning_storm' || (evAct === 'whirlpool' && !braceWhirlpool) || evAct === 'volcano_eruption'
        || (evAct === 'deep_freeze' && !hasTrait(f, 'coldLover'))
        || (evAct === 'blood_moon' && isEconomicRole)
        || needsBossCover);
      if (stormDanger && (!hungry || markedByJudge || shelterOrdered) && !isCrawler(f) && !f.isBoss) {
        const hardDisaster = bossThreat || markedByJudge || shelterOrdered
          || evAct === 'lightning_storm' || evAct === 'whirlpool' || evAct === 'volcano_eruption' || evAct === 'deep_freeze' || evAct === 'blood_moon';
        const safeSpot = shelter(f, floorY, { preferCave: hardDisaster, preferKelp: !hardDisaster && (hasTrait(f, 'plantStealth') || f.p.group === 'prey') })
          || (evAct === 'whirlpool' && world.eventState.whirlpool
            ? nearestFree(f.x + Math.sign(f.x - world.eventState.whirlpool.x || 1) * 320, floorY - 60, fishRadius(f))
            : null);
        if (safeSpot) {
          let shelScore = markedByJudge ? 195 : (isEconomicRole || hpRatio < 0.65) ? 148 : (evAct === 'deep_freeze' || evAct === 'lightning_storm' ? 92 : 68);
          if (f.hiddenInCave && (bossThreat || needsBossCover)) shelScore = Math.max(shelScore, 162);
          if (shelterOrdered) shelScore = 215;
          offer('shelter', shelScore, safeSpot);
        }
      }
      // 1b. Native Boss / Mimic / Mushroom Raid Allied AI: targets closest living threat smoothly!
      const raidHpFloor = (hasTrait(f, 'bossTaunt') ? 0.24 : 0.30)+(window.LivingWorld?.active()?(.5-(f.genes.courageGene??.5))*.12:0);
      if (!shelterOrdered && window.isRaidEvent?.() && world.eventState?.actors?.length && !f.onDryRock && !f.exhausted && hpRatio > raidHpFloor && !markedByJudge) {
        let bossActor = null, bestBD = 1e9;
        for (const cand of world.eventState.actors) {
          if (!cand || cand.hp <= 0) continue;
          const dB = Math.hypot(cand.x - f.x, cand.y - f.y);
          if (dB < bestBD) { bestBD = dB; bossActor = cand; }
        }
        const allowViewerWeak = !!(f.ownerName && !window.FishEconomy?.active() && hpRatio > 0.52);
        const canJoinRaid = bossActor && (((bossActor.kind === 'mimic' || (bossActor.kind === 'mushroom' && (helpMush || allowViewerWeak))) && !isCrawler(f))
          || (!isCrawler(f) && (f.p.group === 'predator' || f.p.group === 'fighter' || allowViewerWeak)));
        if (canJoinRaid) offer('raid', hasTrait(f, 'bossTaunt') ? 165 : 152, bossActor);
      }
      // 2. Owner Bodyguard AI: viewer's strong predator/fighter intercepts bullies attacking smaller same-owner fish!
      if (f.ownerName && (f.p.group === 'predator' || f.p.group === 'fighter' || f.isBoss) && !f.exhausted && hpRatio > 0.35 && !window.isSirenPeaceActive?.()) {
        const oKey = f.ownerName.toLowerCase();
        const ward = others.find(o => o.ownerName && o.ownerName.toLowerCase() === oKey && fishSize(o) < size * 0.92 && dTo(o) < 520 && (o.memory?.alarm || others.some(e => e.huntTarget === o.uid)));
        if (ward) {
          const bully = (ward.memory?.alarm && others.find(e => e.uid === ward.memory.alarm.uid && (!e.ownerName || e.ownerName.toLowerCase() !== oKey)))
            || others.find(e => e.huntTarget === ward.uid && (!e.ownerName || e.ownerName.toLowerCase() !== oKey));
          if (bully && dTo(bully) < 420 && !knowsPoison(f, bully)) {
            offer('bodyguard', 136, bully);
          }
        }
      }
      // Stagger frenzy windows per fish: avoid the whole combat population hunting nonstop.
      const moonPhase = ((world.eventState?.elapsed || 0) + (f.uid * 2.39996323) % 8) % 8;
      const bloodMoon = !!(window.isBloodMoonActive?.() && !f.hiddenInCave && moonPhase < 3.5 && (f.p.group==='predator'||f.p.group==='fighter'||(aggr>=30 && !['herbivore','detritivore','scavenger'].includes(f.p.diet))));
      const sirenPeace = !!window.isSirenPeaceActive?.();
      const truceActive = !bloodMoon && (bossThreat || stormDanger || window.isRaidEvent?.() || window.isMajorDangerEvent?.());
      const aggrPct = clamp((f.genes.aggressionOffset || 0)+(window.EcoDynamics?.has(f,'tyrant')?28:0)-(window.EcoDynamics?.has(f,'gentle')?22:0)+(f.p.group==='fighter'||f.p.group==='predator'?(window.EcoDynamics?.stress(f)||0)*.16:0), -50, 85);
      // 3. 1v1 Arena Duel override: keeps both duelists locked on each other inside the Colosseum Ring!
      const duelOpp = window.getDuelOpponent?.(f);
      if (duelOpp) offer('duel', 240, duelOpp);
      if(threat){
        const urgentFlee = losingBadly || outmatched(threat) || f.p.group==='prey' || f.p.group==='support';
        offer('flee', urgentFlee ? (hungry ? 118 : 144) : ((hungry?37:104)+(dTo(threat)<72?20:0)), threat);
      }
      if(poisonThreat) offer('flee',123,poisonThreat);
      if(f.nipRetreat>0){const v=others.find(o=>o.uid===f.nipVictim);if(v)offer('flee',140,v);}
      const grudge=f.memory.grudge && others.find(o=>o.uid===f.memory.grudge.uid && !knowsPoison(f,o));
      if(grudge && dTo(grudge)<360 && !truceActive){
        const isWarrior = f.p.group === 'fighter' || f.p.group === 'predator';
        const cornered = isWarrior && losingBadly && ((f.genes?.courageGene ?? 0.5) >= 0.35 || aggrPct >= 10) && (dTo(grudge) < 105 || f.x < 190 || f.x > w - 190 || f.y > floorY - 110 || f.y < WATER_TOP + 100);
        const canRetaliate = (!losingBadly && !f.exhausted && (!outmatched(grudge) || isFierce) && f.p.group !== 'prey' && f.p.group !== 'support') || cornered;
        if (canRetaliate && (fishSize(grudge) < size * 1.25 || isFierce || hungry || cornered)) {
          if (cornered && (f.lastStandUntil || 0) <= world.timeSec) {
            f.lastStandUntil = world.timeSec + 4.5;
            f.stamina = Math.max(f.stamina, 42);
            f.exhausted = false;
            addPopup(f.x, f.y - 30, '🔥 Liều mạng!', '#f97316');
          } else if (!cornered && (!f._grudgePopAt || world.timeSec - f._grudgePopAt > 16)) {
            f._grudgePopAt = world.timeSec;
            addPopup(f.x, f.y - 28, '💢 Gặp lại kẻ thù!', '#fb7185');
          }
          offer('grudge', cornered ? 154 : (isFierce ? 148 : 132), grudge);
        } else if (dTo(grudge) < 280) {
          // Outmatched or about to lose -> drop suicide grudge and flee!
          f.memory.grudge = null;
          offer('flee', 146, grudge);
        }
      }
      if(aggressive(f) && hpRatio>.35 && !f.exhausted && !truceActive){
        const mob=closest(others.filter(o=>o.p.group==='predator' && (o.hp/o.maxHp<.38 || o.venomTimer>0) && !knowsPoison(f,o) && dTo(o)<230 &&
          world.fishes.filter(a=>a!==o && !a.onDryRock && aggressive(a) && a.hp/a.maxHp>.35 && !a.exhausted && !knowsPoison(a,o) && dist(a.x,a.y,o.x,o.y)<240).length>=2),dTo);
        if(mob) offer('mob',134,mob);
      }
      // Two-way symbiosis: Doctor Fish seeks accessible sick patients AND non-crawler sick fish visit Doctor Fish!
      if (hasTrait(f, 'doctorFish')) {
        const docR = fishRadius(f);
        const patient = closest(others.filter(o => !hasTrait(o, 'doctorFish') && (o.ichTimer > 0 || o.venomTimer > 0 || o.hp / o.maxHp < 0.78) && dTo(o) < 440 && !blocked(o.x, o.y, docR * 0.75)), o => dTo(o) - (o.ichTimer > 0 ? 160 : o.venomTimer > 0 ? 110 : 0) - (speciesEnabled()&&f.speciesMind?.client===o.uid?18:0));
        if (patient) offer('heal', patient.ichTimer > 0 ? 132 : 102, patient);
      } else if (!isCrawler(f) && !hungry && (f.ichTimer > 0 || f.venomTimer > 0 || (f.wounded && f.p.group !== 'predator'))) {
        const doc = closest(others.filter(o => hasTrait(o, 'doctorFish') && dTo(o) < 340), dTo);
        if (doc) offer('seekDoc', (f.ichTimer > 0 || f.venomTimer > 0) ? 94 : 78, doc);
      }
      // True motionless ambush for Cave Eels & Leaf Fish when waiting to strike
      if ((hasTrait(f, 'caveAmbush') || (hasTrait(f, 'plantStealth') && f.p.group === 'predator')) && !hungry && f.hunger < 96) {
        let perch = null;
        if (hasTrait(f, 'caveAmbush') && f.homeCaveIdx >= 0 && world.caves[f.homeCaveIdx]) {
          const c = world.caves[f.homeCaveIdx];
          perch = { x: c.x, y: c.y, r: Math.max(32, c.r * 0.75) };
        } else if (hasTrait(f, 'plantStealth')) {
          const k = closest(world.kelps.filter(k => k.hp > 25), k => dist(f.x, f.y, k.x, k.y - kelpHeight(k) * 0.45));
          if (k) perch = { x: k.x, y: k.y - kelpHeight(k) * 0.45, r: 42 };
        }
        if (perch) offer('ambush', oldIntent === 'ambush' ? 52 : 46, perch);
      }
      // Active courtship: Salmon in frenzy actively seek an opposite-gender mate; non-salmon species + rare paired predators court cleanly!
      if (hasTrait(f, 'spawningFrenzy') && f.isFrenzy && !f.postSpawn) {
        const salmonMate = closest(others.filter(o => o.id === f.id && o.gender !== f.gender && o.growth >= 0.85 && !o.postSpawn && dTo(o) < 900), dTo);
        if (salmonMate) offer('court', 110, salmonMate);
      }
      const fastBreed = hasTrait(f, 'fastBreed'), densityPad = world.fishes.length > 22 ? 8 : 0;
      const isPredPair = f.p.group === 'predator' && !hasTrait(f, 'spawningFrenzy');
      const predCountNow = isPredPair ? world.fishes.filter(x => x.p.group === 'predator' && !x.postSpawn).length : 0;
      const survMode = !!window.FishEconomy?.active?.();
      const sameSpCap = survMode && (world.fishes.filter(x => x.id === f.id).length + world.eggs.filter(e => e.id === f.id).length) >= 10;
      const breedThresh = isPredPair ? 88 : ((fastBreed ? 74 : (f.p.group === 'prey' ? 82 : 86)) + densityPad);
      const canCourt = !sameSpCap && (window.EcoDynamics?.breeding(f)??true) && !f.postSpawn && f.breedCd <= 0 && f.growth >= (isPredPair ? .95 : .90) && f.hunger > breedThresh && hpRatio > (isPredPair ? .72 : .55) && world.nh3 < 58 && (survMode ? FishEconomy.canAdd(f.id) : (world.fishes.length + world.eggs.length) < (isPredPair ? 40 : 38)) && (!isPredPair || predCountNow + pendingPredators() < 5) && !hasTrait(f, 'spawningFrenzy');
      if (canCourt) {
        const mateCand = closest(others.filter(o => (window.EcoDynamics?.breeding(o)??true) && o.id === f.id && !o.postSpawn && o.growth >= (isPredPair ? .95 : .90) && o.breedCd <= 0 && o.hunger > breedThresh - 8 && o.hp / o.maxHp > (isPredPair ? .70 : .55) && (o.gender !== f.gender || hasTrait(f, 'genderFlip')) && (!isCrawler(f) || Math.abs(o.y - f.y) < 70) && dTo(o) < (isCrawler(f) ? 380 : 760)), dTo);
        if (mateCand) offer('court', isPredPair ? 76 : 72, mateCand);
      }
      // Species-specific & temperament-driven hunting/snapping: distinct per-species instincts while keeping fed tanks fair
      const cNight = cAi?.nightBoost && (window.EcoDynamics?.effectiveNight(f,isNight)??isNight) ? 24 : 0;
      const cCold = cAi?.coldBoost && env.temp <= 22 ? 10 : 0;
      const rankMod = speciesEnabled() && speciesProfile(f).style === 'hierarchy'
        ? (speciesState(f).rank === 1 ? 12 : -8) : 0;
      const defaultHuntBase = f.p.group === 'predator'
        ? (hasTrait(f, 'bossTaunt') ? 54 : hasTrait(f, 'surfaceDash') ? 78 : hasTrait(f, 'spawningFrenzy') ? 62 : hasTrait(f, 'plantStealth') ? 66 : 74)
        : f.p.group === 'fighter'
          ? (hasTrait(f, 'territorial') ? 64 : hasTrait(f, 'finNip') ? 62 : 64)
          : (hasTrait(f, 'blindSonar') && (window.EcoDynamics?.effectiveNight(f,isNight)??isNight) ? 70 : 0);
      const spHuntBase = Math.max(0, (cAi?.huntBase ?? defaultHuntBase) + cNight + cCold + rankMod);
      const isSolitary = !window.EcoDynamics?.has(f,'social')&&((speciesProfile(f).social ?? 0) <= 0.1 || (f.genes?.socialGene ?? 0.5) < 0.28);
      const huntThreshold = Math.min(94, Math.max(0, spHuntBase + aggrPct * (aggrPct >= 12 ? 0.62 : 0.48) + (isSolitary && aggrPct > 0 ? 5 : 0)));
      const isFedSnap = f.hunger >= huntThreshold && !f.isFrenzy && !bloodMoon;
      const canAutoSnap = !hasTrait(f, 'bossTaunt') && f.p.group !== 'support' && aggrPct > -18 && (aggrPct >= 14 || f.p.group === 'predator' || f.p.group === 'fighter');
      const snapRange = Math.max(48, (aggrPct >= 18 ? 136 : (aggrPct >= 0 ? 96 : 68)) + (isSolitary ? 18 : 0) + (cAi?.snapRangeBonus || 0) + (cNight > 0 ? 22 : 0));
      const annoyedPred = canAutoSnap && (f.annoyCd || 0) <= 0;
      const inAmbushCover = oldIntent === 'ambush' || (f.p.group === 'predator' && f.hiddenInCave && !truceActive);
      const activeAmbush = (f.ambushStrikeUntil || 0) > world.timeSec;
      const ambushHungerThresh = clamp(50 + (cAi?.ambushBonus || 0) + aggrPct * 0.45, 28, 84);
      const ambushHungry = f.hunger < ambushHungerThresh || f.isFrenzy || bloodMoon;
      const ambushReady = ((inAmbushCover && (f.ambushCd || 0) <= world.timeSec) || activeAmbush) && (oldIntent === 'ambush' || activeAmbush || f.hunger < 96);
      const wantsHunt = !sirenPeace && !truceActive && (!losingBadly || bloodMoon || (isFierce && f.hunger < 14)) && (bloodMoon || ambushReady || (aggr > -38 && f.hunger < huntThreshold) || f.isFrenzy || (aggr >= 22 && f.hunger < 88) || annoyedPred || (hungry && f.p.diet !== 'herbivore' && f.p.diet !== 'detritivore' && f.p.diet !== 'scavenger'));
      const ambushPlayRange = clamp(175 + (cAi?.ambushBonus || 0) * 1.4 + aggrPct * 0.85, 135, 240);
      const ambushDetectRange = activeAmbush ? (f.ambushLethal ? Math.max(sight, 430) : ambushPlayRange + 30) : (ambushHungry ? Math.min(Math.max(sight, 240), 295) : ambushPlayRange);
      const heldSight = Math.max(sight * 1.42, bloodMoon ? 620 : 400);
      const sizeCap = (bloodMoon ? 1.35 : hungry ? 1.58 : ambushReady ? (aggrPct >= 20 ? 1.32 : 1.20) : f.isFrenzy ? 1.22 : aggr >= 20 ? 1.16 : (f.p.group === 'fighter' ? 1.06 : 0.94)) + (cAi?.sizeCapBonus || 0);
      const huntable=o=>{
        if (!(bloodMoon || o.id!==f.id)) return false;
        if (f.giveUpUid === o.uid && world.timeSec < (f.giveUpUntil || 0)) return false;
        const maxD = (activeAmbush && f.huntTarget===o.uid) ? ambushDetectRange : ambushReady ? ambushDetectRange : (f.huntTarget===o.uid && !isFedSnap) ? heldSight : bloodMoon ? Math.max(sight, 560) : (isFedSnap ? snapRange : sight);
        if (Math.abs(o.x - f.x) >= maxD || Math.abs(o.y - f.y) >= maxD || dTo(o) >= maxD) return false;
        if (fishSize(o) >= size * sizeCap) return false;
        if (hasTrait(o,'doctorFish') && !hungry && !bloodMoon) return false;
        if (hasTrait(f,'surfaceDash') && !hungry && !bloodMoon && o.y >= WATER_TOP + 340) return false;
        if (hasTrait(f,'caveAmbush') && f.homeCaveIdx>=0 && world.caves[f.homeCaveIdx] && !hungry && !bloodMoon && !(activeAmbush && f.ambushLethal) && dist(o.x,o.y,world.caves[f.homeCaveIdx].x,world.caves[f.homeCaveIdx].y) >= (ambushHungry?320:ambushPlayRange+55)) return false;
        if (isFedSnap && !bloodMoon && cAi?.targetPref === 'warden' && o.p.group !== 'predator' && o.p.group !== 'fighter' && !o.huntTarget && fishSize(o) <= size * 0.55) return false;
        if (o.rescueProtectUntil > world.timeSec || knowsPoison(f,o)) return false;
        if (window.EcoDynamics && !EcoDynamics.allowed(f,o,'hunt')) return false;
        return canSee(f,o);
      };
      if(wantsHunt && !f.exhausted && (!hasTrait(f,'blindSonar') || (window.EcoDynamics?.effectiveNight(f,isNight)??isNight) || hungry || bloodMoon || dTo(closest(others.filter(huntable),dTo)||{x:1e9,y:1e9})<130)){
        const held=others.find(o=>o.uid===f.huntTarget && huntable(o));
        const prey=held || closest(others.filter(huntable),o=>{
          const hpFrac = o.hp / Math.max(1, o.maxHp);
          let sc = dTo(o) + hpFrac * 24;
          if (cAi?.targetPref === 'weak') sc += hpFrac * 115 - (hpFrac < 0.5 ? 95 : 0);
          else if (cAi?.targetPref === 'small') sc += (fishSize(o) / Math.max(1, size)) * 55;
          else if (cAi?.targetPref === 'rival') sc += (['fighter','predator'].includes(o.p.group) ? -85 : 55) + Math.abs(fishSize(o) - size) * 0.6;
          else if (cAi?.targetPref === 'warden') sc += (o.p.group === 'predator' || o.huntTarget ? -80 : 65);
          return sc;
        });
        const lowHpUrgent = cAi?.targetPref === 'weak' && prey && prey.hp < prey.maxHp * 0.52 ? 14 : 0;
        const huntScore = (bloodMoon?140:hungry?104:ambushReady?((activeAmbush && f.ambushLethal)?100:(ambushHungry?90:(aggrPct>=20?82:74))):((isFedSnap && aggrPct < 15 ? 62 : 73)+(f.isFrenzy?22:0))) + lowHpUrgent;
        if(prey) offer('hunt',huntScore,prey);
      }
      // Solitary / low-social fish get genuinely irritated when crowded by unrelated fish (even when well-fed!)
      if (!truceActive && !sirenPeace && !f.exhausted && !f.postSpawn && isSolitary && !hasTrait(f, 'doctorFish') && !hasTrait(f, 'bossTaunt') && (f.p.group === 'fighter' || f.p.group === 'predator' || hasTrait(f, 'finNip') || aggrPct >= 14) && (f.crowdSnapCd || 0) <= world.timeSec) {
        const crowdNear = others.filter(o => o.id !== f.id && !o.hiddenInCave && !o.onDryRock && Math.abs(o.x - f.x) < 125 && Math.abs(o.y - f.y) < 125 && dTo(o) < 125 && fishSize(o) < size * 1.18 && !knowsPoison(f, o) && !hasTrait(o, 'doctorFish') && (!window.EcoDynamics||EcoDynamics.allowed(f,o,'hunt')) && canSee(f, o));
        if (crowdNear.length >= 2) {
          const targetCrowd = closest(crowdNear, dTo);
          if (targetCrowd) {
            f.crowdSnapTarget = targetCrowd.uid;
            offer(hasTrait(f, 'finNip') ? 'nip' : 'hunt', 82 + Math.min(18, crowdNear.length * 4), targetCrowd);
          }
        }
      }
      if(!truceActive && hasTrait(f,'territorial') && world.caves[f.homeCaveIdx] && (!speciesEnabled()||world.caves[f.homeCaveIdx].ownerUid===f.uid) && !f.exhausted && (f.caveWarnCd||0)<=world.timeSec){
        const cave=world.caves[f.homeCaveIdx];
        const guardEgg=world.eggs.some(e=>e.health>0&&(e.parent.uid===f.uid||e.mate.uid===f.uid)&&dist(e.x,e.y,cave.x,cave.y)<160);
        const strictGuard=guardEgg || aggrPct>=15 || f.hunger<78;
        const guardRadius=(strictGuard?126:86) + (cAi?.guardRadiusBonus || 0);
        const intruder=closest(others.filter(o=>(!window.EcoDynamics||EcoDynamics.allowed(f,o,'hunt'))&&o.id!==f.id && !knowsPoison(f,o) && dist(o.x,o.y,cave.x,cave.y)<guardRadius && dTo(o)<210),dTo);
        if(intruder) offer('hunt',strictGuard?83:64,intruder);
      }
      if(!truceActive && hasTrait(f,'finNip') && aggrPct>-30 && f.hunger<(78+(cAi?.nipThreshBonus||0)+Math.max(-20,aggrPct*.35)) && !f.nipRetreat && !f.exhausted){
        const nipRange = 155 + (cAi?.nipRangeBonus || 0);
        const victim=closest(others.filter(o=>(!window.EcoDynamics||EcoDynamics.allowed(f,o,'nip'))&&o.id!==f.id && !knowsPoison(f,o) && canSee(f,o) && dTo(o)<nipRange && (hungry || o.intent!=='dash')),dTo);
        if(victim) offer('nip',hungry?100:68,victim);
      }
      if((hasTrait(f,'plantGrazer')||hasTrait(f,'algaeEater')||window.EcoDynamics?.has(f,'omnivore')) && f.hunger<65){
        const plant=closest(world.kelps.filter(k=>k.hp>0&&(!k.surface||!isCrawler(f))&&(k.surface||hasTrait(f,'plantGrazer')||window.EcoDynamics?.has(f,'omnivore'))&&(!window.Reef||Reef.isPlant(k))),k=>dist(f.x,f.y,k.x,k.y-kelpHeight(k)*.40));
        if(plant) offer('graze',hungry?110:85,plant);
      }
      const needsHealInsect = !isCrawler(f) && (hpRatio < 0.92 || (f.eventBleed || 0) > 0 || (f.shockStun || 0) > 0);
      if (needsHealInsect || f.hunger < 92) {
        const healBug = closest(world.pellets.filter(p => p.type === 'insect' && !blocked(p.x, p.y, fishRadius(f) * 0.72)), dTo);
        if (healBug) {
          offer('feed', (f.eventBleed > 0 || hpRatio < 0.65) ? 148 : (needsHealInsect ? 124 : 96), healBug);
        }
      }
      if(f.hunger<90){
        if(hasTrait(f,'scavenger') || hasTrait(f,'sandSifter') || hasTrait(f,'shrimpCleaner') || (hasTrait(f,'plantGrazer') && f.hunger<50)){
          const corpse=closest(world.corpses.filter(c=>c.mass>0),dTo);
          if(corpse) offer('corpse',hungry?112:hasTrait(f,'sandSifter')?92:77,corpse);
        }
        const thief=hasTrait(f,'thief');
        const eatR = fishRadius(f) * 0.72;
        const food=closest(world.pellets.filter(p=>(!isCrawler(f) || p.onFloor || p.y > floorY - 45) && !blocked(p.x, p.y, eatR) && (p.type!=='meat'||f.p.diet!=='herbivore') && ((f.p.group!=='predator' && f.p.diet!=='carnivore') || p.type!=='pellet'||window.EcoDynamics?.has(f,'omnivore'))),p=>{
          const d=dTo(p) - (p.type==='meat'?55:0) + (hungry ? 0 : speciesRisk(f, p.x, p.y) * 110);
          if(!thief) return d;
          // Prefer a contested pellet that can still be intercepted first.
          const rival=closest(others,o=>dist(o.x,o.y,p.x,p.y));
          const contest=rival && dist(rival.x,rival.y,p.x,p.y)<140 && d/(f.p.spd*1.8)<dist(rival.x,rival.y,p.x,p.y)/rival.p.spd;
          return d-(contest?75:0);
        });
        if(food) offer(thief?'steal':'feed',hungry?115:thief?96:88,food);
      }
      everydayChoices(f,others,offer,{threat,hpRatio,floorY,isNight,hungry,oldIntent});
      speciesChoices(f,others,offer,{threat,hpRatio,floorY,isNight:window.EcoDynamics?.effectiveNight(f,isNight)??isNight,hungry,oldIntent});
      window.FishPersonality?.choices(f,others,offer,{threat,hpRatio,floorY,isNight:window.EcoDynamics?.effectiveNight(f,isNight)??isNight,hungry,oldIntent});
      window.LivingWorld?.choices(f,others,offer,{threat,hpRatio,floorY,isNight,hungry,oldIntent});
      window.Ecosystem?.choices(f,others,offer,{threat,hpRatio,floorY,isNight,hungry,oldIntent});
      window.EcoDynamics?.choices(f,others,offer,{threat,hpRatio,floorY,isNight,hungry,oldIntent});
      const URGENT_INTENTS = new Set(['ecoFight','ecoGuard','ecoWarn','flee','shelter','air','o2','cool','dash','duel','raid','grudge','mob','bodyguard','guard','shell','hide','feed','steal','corpse','graze','hunt','nip','heal','seekDoc','court']);
      let choice=choices.reduce((a,b)=>b.score>a.score?b:a);
      if(oldIntent && oldIntent!=='wander' && !URGENT_INTENTS.has(choice.mode) && choice.mode!==oldIntent && choice.score<85){
        let kept=null;
        for(const c of choices) if(c.mode===oldIntent && (!kept || c.score>kept.score)) kept=c;
        const holdMargin = world.timeSec < (f.intentHoldUntil || 0) ? 18 : 8;
        if(kept && choice.score < kept.score + holdMargin) choice = kept;
      }
      if(choice.mode!==oldIntent){
        f.intentHoldUntil = URGENT_INTENTS.has(choice.mode) ? 0 : (world.timeSec + 2.6 + (f.uid % 5) * 0.25);
      }
      let mode=choice.mode, target=choice.target;
      window.Ecosystem?.activity(f,mode,target);
      let spd=f.p.spd*f.speedMul*(f.buffTimer>0?1.35:1)*(bloodMoon?1.25:1);
      if(hasTrait(f,'coldLover')) spd*=env.temp<=20?1.38:env.temp>=27?.72:1;
      else spd*=metabolism(f, env.temp);
      if((window.EcoDynamics?.effectiveNight(f,isNight)??isNight) && (hasTrait(f,'nocturnal')||hasTrait(f,'blindSonar'))) spd*=1.25;
      if(f.isFrenzy)spd*=1.24;
      if(f.postSpawn)spd*=.58;
      if(f.ichTimer>0)spd*=.72;
      f.intent=mode;
      let staminaRate=9, arrive=false;
      const attacking=['hunt','grudge','mob','nip','bodyguard','duel','ecoFight','ecoGuard'].includes(mode);
      if(!attacking){f.huntTarget=null;f.dashLeft=0;f.ambushStrikeUntil=0;f.ambushLethal=false;f.ambushBitOnce=false;}
      if(mode!=='eggRaid' && f.everyday) f.everyday.raidEgg=null;
      f.burstTimer = Math.max(0, (f.burstTimer || 0) - dt);
      f.burstCd = Math.max(0, (f.burstCd || 0) - dt);
      if(['ecoWarn','ecoYield','ecoFollow','ecoRest'].includes(mode)&&target){f.tx=target.x;f.ty=target.y;arrive=true;spd*=mode==='ecoRest'?.25:mode==='ecoYield'?1.15:.85;staminaRate=mode==='ecoRest'?22:9;}
      else if(mode==='signature' && target && window.FishPersonality){({spd,staminaRate,arrive}=FishPersonality.execute(f,target,spd,dt));}
      else if(Object.hasOwn(SPECIES_MODES,mode) && target){({spd,staminaRate,arrive}=executeSpecies(f,mode,target,spd,dt));}
      else if(LIFE_MODES.has(mode) && target){({spd,staminaRate,arrive}=executeEveryday(f,mode,target,spd,dt));}
      else if(mode==='air' && target){f.tx=target.x;f.ty=target.y;f.intent='air';spd*=1.1;arrive=true;}
      else if((mode==='cool' || mode==='o2') && target){
        f.tx=target.x;f.ty=target.y;f.intent=mode;spd*=1.15;arrive=true;
      }else if(mode==='seekDoc' && target){
        f.tx=target.x;f.ty=target.y;f.intent='seekDoc';spd*=0.95;arrive=true;
      }else if((mode==='nursery'||mode==='nest') && target){
        f.tx=target.x;f.ty=target.y;arrive=true;spd*=1.12;
      }else if(mode==='court' && target){
        f.tx=target.x;f.ty=target.y;f.intent='court';spd*=0.95;arrive=true;
      }else if(mode==='ambush' && target){
        f.tx=target.x;f.ty=target.y;f.intent='ambush';arrive=true;
        const perched = dist(f.x, f.y, target.x, target.y) < target.r;
        spd *= perched ? 0.14 : 0.72;
        staminaRate = perched ? 20 : 10;
      }else if(mode==='heal' && target){
        f.tx=target.x;f.ty=target.y;f.intent='heal';spd*=1.28;
        if(dTo(target)<(size+fishSize(target))*.32+18 && f.biteCd<=0){
          f.biteCd=1.1;playEat(f);soundEffect('heal',target.x,target.y);
          if(speciesEnabled())speciesState(f).client=target.uid;
          window.Ecosystem?.heal(f,target);
          const curedIch=target.ichTimer>0;window.dexEvent?.(f,'heal');if(curedIch)window.dexEvent?.(f,'cure');
          if(curedIch)target.ichTimer=0;
          if(target.venomTimer>0)target.venomTimer*=.4;
          if(target.eventBleed>0)target.eventBleed=0;
          if(target.inkBlind>0)target.inkBlind=0;
          target.hp=Math.min(target.maxHp,target.hp+20);
          f.hunger=Math.min(100,f.hunger+20);
          grantFishExp(f, 18);
          addPopup(target.x,target.y-24,curedIch?'🩺 Khỏi nấm!':'🩺 +20 HP','#6ee7b7');
        }
      }else if(mode==='raid' && target){
        // Smooth Boss/Mimic/Mushroom Raid swooping + dodge burst on Boss windup!
        f.intent = 'raid';
        const ang = Math.atan2(f.y - target.y, f.x - target.x) + (f.uid % 2 ? 0.65 : -0.65);
        const bossWindup = (target.chargeWindup > 0) || (target.skillCd > 0 && target.skillCd < 0.72);
        const orbitR = bossWindup ? 290 : (f.biteCd <= 0.15 ? 78 : 225);
        const form=window.LivingWorld?.formation(f,target,ang,orbitR,bossWindup)||{ang,r:orbitR};
        f.tx = target.x + Math.cos(form.ang) * form.r;
        f.ty = target.y + Math.sin(form.ang) * form.r * 0.72;
        if (bossWindup && dTo(target) < 280 && !f.exhausted && f.stamina >= 28 && f.burstTimer <= 0 && f.burstCd <= 0) {
          f.burstTimer = 0.95; f.burstCd = 2.6; soundEffect('dash', f.x, f.y, size / 100);
        }
        const raidBurst = f.burstTimer > 0 && f.stamina > 8;
        spd *= raidBurst ? 1.85 : (f.biteCd <= 0.15 ? 1.55 : 1.18);
        staminaRate = raidBurst ? -32 : 10;
      }else if(mode==='rest'||mode==='hide'||mode==='shelter'){
        if(target){
          // Spread sheltering fish organically inside cave/kelp with gentle nervous sway instead of freezing on 1 pixel!
          const maxSway = target.kind === 'cave' ? Math.max(10, (target.r || 40) * 0.42) : 28;
          const ox = mode==='shelter' ? clamp(((f.uid % 5) - 2) * 14 + Math.sin(world.timeSec * 1.9 + f.uid) * 10, -maxSway, maxSway) : 0;
          const oy = mode==='shelter' ? clamp(Math.cos(world.timeSec * 1.5 + f.uid) * 8, -maxSway * 0.55, maxSway * 0.55) : 0;
          f.tx = target.x + ox; f.ty = target.y + oy; arrive = true;
        } else { f.tx = f.x; f.ty = f.y; arrive = true; }
        if (mode === 'shelter' && !f.hiddenInCave && target && dTo(target) > 48 && !f.exhausted && f.stamina >= 24 && f.burstTimer <= 0 && f.burstCd <= 0) {
          f.burstTimer = 1.25; f.burstCd = 2.5; soundEffect('dash', f.x, f.y, size / 100);
        }
        const shelBurst = mode === 'shelter' && f.burstTimer > 0 && f.stamina > 8;
        spd*=shelBurst ? 1.98 : (mode==='shelter'?1.30:(mode==='hide'?.70:(f.exhausted?.50:.72)));
        staminaRate=shelBurst ? -32 : (mode==='shelter'?14:24);
        const caveLv = window.FishEconomy?.upgradeLevel?.('cave') || 0;
        if(target && dTo(target)<(target.r||48) && f.hunger>22 && env.o2>30 && world.nh3<50 && f.venomTimer<=0 && f.ichTimer<=0){
          f.hp=Math.min(f.maxHp,f.hp+(3.4+caveLv*2.2)*dt);f.hunger=Math.max(0,f.hunger-.38*dt);
        }
      }else if(mode==='flee' && target){
        f.panicTimer=1.6; f.intent='flee';if(oldIntent!=='flee'&&oldIntent!=='baitball')soundEffect('flee',f.x,f.y,fishSize(f)/100);
        // Remember & give up on any cave currently occupied by this predator so the fish stops looping in and out!
        for (let ci = 0; ci < world.caves.length; ci++) {
          const cv = world.caves[ci];
          if (Math.hypot(target.x - cv.x, target.y - cv.y) < Math.max(150, cv.r * 1.9)) {
            f._avoidCaveIdx = ci;
            f._avoidCaveUntil = world.timeSec + 20;
            if (f.homeCaveIdx === ci) f.homeCaveIdx = -1;
            break;
          }
        }
        const refuge = getRefuge();
        const dx=f.x-target.x,dy=f.y-target.y,len=Math.hypot(dx,dy)||1;
        const esc=pickEscapePoint(f,target,refuge,floorY);
        f.tx=esc.x;f.ty=esc.y;
        const splitNow=hasTrait(f,'schooling') && (target.intent==='dash'||target.dashLeft>0) && len<170;
        if(splitNow && (!f.split || f.split.uid!==target.uid)){
          const mag=Math.hypot(target.vx,target.vy)||1, ux=target.vx/mag,uy=target.vy/mag;
          const cross=dx*(-uy)+dy*ux;
          f.split={uid:target.uid,side:Math.abs(cross)<8?(f.uid%2?1:-1):Math.sign(cross),ux,uy,until:world.timeSec+1.5};
        }
        if(f.split && f.split.until>world.timeSec && f.split.uid===target.uid){
          const {ux,uy,side}=f.split;
          // Two flanks first, then curl into the wake behind the charging hunter.
          const sideDist=(f.split.until-world.timeSec>.65?110:70)*side;
          f.tx=target.x-ux*115-uy*sideDist;f.ty=target.y-uy*115+ux*sideDist;
        }else if(hasTrait(f,'schooling') && !f.hiddenInCave && world.timeSec >= (f.baitBallCd || 0)){
          // Bait Ball Defense: swirl tightly with school while actually steering along obstacle-free escape route!
          // Break out cleanly if pinned near walls/pillars or stuck swirling >3.2s so the school never traps itself.
          const mates = others.filter(o => o.id === f.id && dTo(o) < 230);
          const fR = fishRadius(f);
          const edgePinned = f.x < 175 || f.x > w - 175 || f.y < WATER_TOP + 85 || f.y > floorY - 75;
          if (mates.length >= 3 && !edgePinned && lineClear(f.x, f.y, esc.x, esc.y, fR)) {
            f.baitBallSec = (f.baitBallSec || 0) + dt;
            if (f.baitBallSec > 3.2) {
              f.baitBallCd = world.timeSec + 4.5;
              f.baitBallSec = 0;
            } else {
              let cx = f.x, cy = f.y;
              for (const m of mates) { cx += m.x; cy += m.y; }
              cx /= (mates.length + 1); cy /= (mates.length + 1);
              const eDx = esc.x - f.x, eDy = esc.y - f.y, eLen = Math.hypot(eDx, eDy) || 1;
              const orbitAng = Math.atan2(f.y - cy, f.x - cx) + 0.92;
              const orbitR = 42 + (f.uid % 3) * 14;
              const bx = clamp(cx + Math.cos(orbitAng) * orbitR + (eDx / eLen) * 90, 95, w - 95);
              const by = clamp(cy + Math.sin(orbitAng) * orbitR * 0.8 + (eDy / eLen) * 65, WATER_TOP + 60, floorY - 60);
              const safeB = blocked(bx, by, fR) ? nearestFree(bx, by, fR) : { x: bx, y: by };
              f.tx = safeB.x;
              f.ty = safeB.y;
              f.inBaitBall = true;
              f.intent = 'baitball';
            }
          } else {
            f.baitBallSec = 0;
            if (refuge && len>45 && dTo(refuge)<240 && dist(refuge.x,refuge.y,target.x,target.y)>len+20){f.tx=refuge.x;f.ty=refuge.y;arrive=true;}
          }
        }else if(refuge && len>45 && (f.p.group==='prey'||hasTrait(f,'plantStealth')) && dTo(refuge)<240 && dist(refuge.x,refuge.y,target.x,target.y)>len+20){f.tx=refuge.x;f.ty=refuge.y;arrive=true;}
        if (f.intent !== 'baitball' && !f.inBaitBall && oldIntent !== 'baitball') f.baitBallSec = 0;
        if ((len < 195 || target.dashLeft > 0 || target.intent === 'dash' || losingBadly) && !f.exhausted && f.stamina >= 28 && f.burstTimer <= 0 && f.burstCd <= 0) {
          f.burstTimer = 1.05; f.burstCd = 3.2; soundEffect('dash', f.x, f.y, size / 100);
        }
        const fleeBurst = f.burstTimer > 0 && f.stamina > 8;
        spd *= (hasTrait(f,'agileDodge')?1.54:1.30) * (fleeBurst ? 1.36 : 1);
        staminaRate = fleeBurst ? -36 : -12;
      }else if(attacking && target){
        const d=dTo(target), strike=(size+fishSize(target))*.28+(hasTrait(f,'suctionStrike')?24:12);
        if(mode==='duel'){ f.stamina = Math.max(f.stamina, 55); f.exhausted = false; }
        if(f.huntTarget!==target.uid){f.huntTarget=target.uid;f.dashLeft=0;f.chaseSec=0;}
        if(mode==='hunt' && inAmbushCover && (f.ambushStrikeUntil||0)<=world.timeSec){
          f.ambushLethal = ambushHungry;
          f.ambushBitOnce = false;
          if(f.ambushLethal){
            f.ambushStrikeUntil = world.timeSec + clamp(8.5 + aggrPct * 0.06, 6.5, 11.5);
            f.stamina = Math.max(f.stamina, 56);
            f.exhausted = false;
            f.dashLeft = Math.max(f.dashLeft, 1.15);
            soundEffect('dash', f.x, f.y, size / 100);
            addPopup(f.x, f.y - 26, '⚡ Phục kích!', '#fb923c');
          }else{
            const snapSec = clamp(2.1 + aggrPct * 0.032, 1.2, 3.6);
            f.ambushStrikeUntil = world.timeSec + snapSec;
            f.dashLeft = Math.max(f.dashLeft, clamp(0.60 + aggrPct * 0.005, 0.45, 0.85));
            soundEffect('dash', f.x, f.y, size / 100);
            addPopup(f.x, f.y - 24, aggrPct >= 20 ? '💥 Táp gắt!' : '😜 Táp đùa!', aggrPct >= 20 ? '#fb923c' : '#fde047');
          }
        }
        const isAmbushKill = mode === 'hunt' && (f.ambushStrikeUntil || 0) > world.timeSec && !!f.ambushLethal;
        const isAmbushPlay = mode === 'hunt' && (f.ambushStrikeUntil || 0) > world.timeSec && !f.ambushLethal;
        const playChaseMax = clamp(2.1 + aggrPct * 0.032, 1.2, 3.6);
        const playAbandonDist = clamp(170 + aggrPct * 0.9, 135, 225);
        f.chaseSec = (f.chaseSec || 0) + dt;
        // Personality-driven ambush abort: fed predators snap briefly; fast prey that breaks out escapes cleanly, slow trapped prey gets finished off!
        const preyBrokeAway = isAmbushPlay && (f.chaseSec > playChaseMax || d > playAbandonDist || (f.ambushBitOnce && d > strike * 1.75));
        if (mode === 'hunt' && (
          preyBrokeAway ||
          (!isAmbushPlay && f.chaseSec > ((isAmbushKill ? 11.5 : (hungry || isFierce ? 8.2 : 5.8)) + (cAi?.chaseSecBonus || 0)) && d > strike * 1.45 && (f.stamina < (isAmbushKill ? 10 : 22) || (!hungry && !isFierce && !isAmbushKill)))
        )) {
          if (isAmbushPlay) { f.ambushCd = world.timeSec + clamp(10 - aggrPct * 0.08, 5, 14); }
          else { f.giveUpUid = target.uid; f.giveUpUntil = world.timeSec + 5.0; }
          f.huntTarget = null; f.dashLeft = 0; f.chaseSec = 0; f.ambushStrikeUntil = 0; f.ambushLethal = false; f.ambushBitOnce = false;
        }
        f.dashLeft=Math.max(0,f.dashLeft-dt);
        const allowFedDash = !isFedSnap || isAmbushKill || (cAi?.fedDash && aggrPct >= -5 && f.stamina >= 38) || aggrPct >= 18;
        const dashRange=mode==='duel'?260:(isAmbushKill||hungry||bloodMoon)?320:(hasTrait(f,'suctionStrike')?245:220);
        if(!f.dashLeft && d<dashRange && f.stamina>=(isAmbushKill||bloodMoon?14:22) && f.biteCd<=.45 && mode!=='nip' && !isAmbushPlay && allowFedDash && canStrike(f, target)){ f.dashLeft=(isAmbushKill||hungry||bloodMoon)?1.18:(isFedSnap?0.72:0.95);soundEffect('dash',f.x,f.y,size/100);}
        const dashing=f.dashLeft>0 && f.stamina>10;
        f.intent=(mode==='grudge'||mode==='mob'||mode==='bodyguard'||mode==='duel'||mode==='ecoFight'||mode==='ecoGuard')?mode:mode==='nip'?'nip':dashing?'dash':'stalk';
        const lead=dashing?clamp(d/(spd*2.25),.05,.45):clamp(d/(spd*1.4),.04,.26);
        if(mode==='duel' && f.biteCd > 0.35){
          // Circle dramatically for a split second after biting before lunging back in!
          const aDuel = Math.atan2(f.y - target.y, f.x - target.x) + (f.uid % 2 ? 0.85 : -0.85);
          f.tx = target.x + Math.cos(aDuel) * 140;
          f.ty = target.y + Math.sin(aDuel) * 105;
        } else {
          f.tx=target.x+target.vx*lead;f.ty=target.y+target.vy*lead;
        }
        const ambushBurst = isAmbushKill ? 1.24 : isAmbushPlay ? clamp(1.06 + aggrPct * 0.003, 0.96, 1.20) : (oldIntent === 'ambush' ? 1.15 : 1);
        const stalkSpd = (hungry || isFierce) ? 1.28 : (isFedSnap && !isAmbushKill ? 1.05 : 1.18);
        spd*=(dashing?(hasTrait(f,'surfaceDash')?2.45:isAmbushKill?2.24:isAmbushPlay?1.78:2.12):mode==='duel'?1.42:mode==='nip'?1.3:stalkSpd)*ambushBurst;
        staminaRate=mode==='duel'?12:(dashing?-22:mode==='nip'?-5:8);
        const hitDist = mode==='duel' ? strike * 1.32 : strike;
        if(d<hitDist && canStrike(f,target) && f.biteCd<=0 && (dashing || mode==='duel' || mode==='nip' || isFedSnap || isAmbushPlay || d<strike*.90)){
          if(Math.abs(target.x-f.x)>4) playTurn(f, target.x>=f.x?1:-1);
          const nip=mode==='nip'||(hasTrait(f,'finNip') && fishSize(target)>size*1.12 && mode!=='grudge' && mode!=='mob' && mode!=='duel');
          const ruthlessFed = isSolitary && aggrPct >= 6 && (target.hp < target.maxHp * 0.45 || fishSize(target) < size * 0.58);
          const fedCalmWarn=!isAmbushPlay && isFedSnap && !isAmbushKill && mode==='hunt' && !cAi?.fedLethal && !ruthlessFed && aggrPct<16;
          const nipCd = 2.4 * (cAi?.nipCdMul || 1);
          f.biteCd=(mode==='duel'?0.82:(nip?nipCd:fedCalmWarn?1.55:isAmbushKill?0.80:clamp(1.10 - aggrPct * 0.006, 0.78, 1.38))) * (cAi?.biteCdMul || 1) * (bloodMoon ? 0.85 : 1);
          f.dashLeft=0; f.stamina=Math.max(0,f.stamina-(nip?3.5:5.5));
          if (f.crowdSnapTarget === target.uid) {
            f.crowdSnapTarget = null;
            f.crowdSnapCd = world.timeSec + clamp(8.5 - aggrPct * 0.08, 4.2, 12.0);
            addPopup(f.x, f.y - 26, '😤 Tránh xa ra!', '#fb923c');
          }
          if(isFedSnap && !isAmbushKill && !isAmbushPlay) {
            const baseAnnoy = aggrPct >= 15 ? (3.5 + Math.random() * 2.5) : (aggrPct >= 0 ? (6.5 + Math.random() * 4.0) : (12.0 + Math.random() * 6.0));
            f.annoyCd = baseAnnoy * (cAi?.annoyCdMul || 1) * (cNight > 0 ? 0.78 : 1);
          }
          if(hasTrait(f,'territorial') && world.caves[f.homeCaveIdx]?.ownerUid===f.uid && f.hunger>=78 && aggrPct<15) f.caveWarnCd = world.timeSec + (cAi?.warnCdSec || 3.2);
          playEat(f);
          let dmg=f.p.atk*f.growth*f.genes.sizeGene*getEvoTier(f.level).dmgMul*(cAi?.dmgMul||1)*(f.buffTimer>0?1.30:1)*(bloodMoon?1.40:1)*(1+Math.max(-.32,aggr*.005));
          if(isAmbushKill){ dmg *= 1.25; f.ambushStrikeUntil = Math.max(f.ambushStrikeUntil || 0, world.timeSec + 6.5); }
          if(isAmbushPlay) dmg *= clamp(0.72 + aggrPct * 0.005, 0.52, 0.96);
          else if(fedCalmWarn) dmg *= (aggrPct >= 5 ? 0.78 : 0.62);
          if(nip){dmg*=.38*clamp(size/fishSize(target),.22,1);dmg=Math.min(dmg,target.maxHp*.065);f.nipRetreat=1.8;f.nipVictim=target.uid;target.memory.grudge={uid:f.uid,until:world.timeSec+28};}
          else if(fishSize(target)>size) dmg*=clamp(size/fishSize(target),.25,1);
          if(mode==='mob') dmg*=1.12;
          if(mode==='bodyguard'){ dmg*=1.22; if(oldIntent!=='bodyguard') addPopup(f.x,f.y-28,`🛡️ Bảo vệ ${f.ownerName||'đồng đội'}!`,'#38bdf8'); }
          if(mode==='duel') dmg*=0.85;
          if(hasTrait(f,'executioner') && target.hp < target.maxHp * 0.45) dmg *= 1.30;
          if(hasTrait(f,'abyssalGulper') && fishSize(target) <= size * 0.65) dmg *= 1.25;
          if(target.inBaitBall) dmg*=0.75; // Bait Ball synchronized evasion reduces incoming damage 25%!
          if(hasTrait(target,'armored')){dmg*=.5;window.dexEvent?.(target,'armor');}
          if(hasTrait(target,'cloakDazzle') && mode!=='duel' && Math.random()<0.28){
            dmg = 0; target.dazzleTimer=0.85;window.dexEvent?.(target,'dazzle'); target.vx += (target.x>=f.x?1:-1)*150; f.vx *= 0.4; f.vy *= 0.4;
            addPopup(target.x, target.y - 24, '✨ Áo Choàng Né Đòn!', '#67e8f9');
          }
          if(target.intent==='shell'&&speciesEnabled())dmg*=.55;
          if(window.EcoDynamics)dmg=EcoDynamics.allowed(f,target,mode)?EcoDynamics.damage(f,target,mode,dmg):0;
          if(mode==='duel' && window.handleDuelHit?.(f, target, dmg)){
            target.hitFlash=.28; spawnBiteVfx(f,target,dmg,false,false);
            // Crisp anime clash recoil so Duelists exchange dynamic lunges instead of rubbing noses!
            const rx = (target.x - f.x) / (d || 1), ry = (target.y - f.y) / (d || 1);
            target.vx += rx * 160; target.vy += ry * 110;
            f.vx -= rx * 120; f.vy -= ry * 85;
          } else if (dmg > 0) {
            window.LivingWorld?.hurt(target,f,dmg);window.Ecosystem?.hurt(target,f);
            if(fedCalmWarn && target.hp > target.maxHp * 0.18) target.hp = Math.max(target.maxHp * 0.18, target.hp - dmg);
            else target.hp -= dmg;
            if(isAmbushPlay){
              f.ambushBitOnce = true;
              if(aggrPct < -10){ f.ambushStrikeUntil=0; f.huntTarget=null; f.dashLeft=0; f.ambushLethal=false; f.ambushBitOnce=false; f.ambushCd=world.timeSec+14+Math.random()*6; }
              else if(target.hp > 0){ f.ambushStrikeUntil = Math.max(f.ambushStrikeUntil || 0, world.timeSec + f.biteCd + 0.45); }
            }
            window.dexEvent?.(f,nip?'nip':'strike');rememberSpeciesPlace(target,'danger',target.x,target.y,1.5);rememberSpeciesPlace(f,'food',target.x,target.y,.8);target.hitFlash=.28;target.panicTimer=1.5;
            if(bloodMoon && dmg>0){ const ls=dmg*0.28; f.hp=Math.min(f.maxHp,f.hp+ls); if(ls>=3) addPopup(f.x,f.y-26,`🩸+${Math.round(ls)}`,'#fb7185'); }
            target.memory.alarm={uid:f.uid,until:world.timeSec+3.2};
            if (!nip && !target.memory.grudge && target.p.group !== 'prey' && target.p.group !== 'support') {
              target.memory.grudge = { uid: f.uid, until: world.timeSec + 18 };
            }
            const dead=target.hp<=0;spawnBiteVfx(f,target,dmg,dead,nip);addPopup(target.x,target.y-22,`-${Math.round(dmg)}`,dead?'#ff4d6d':'#fde047');
            if(hasTrait(target,'venomThorns')||hasTrait(target,'venomous')||hasTrait(target,'stingAura')){const isJelly=hasTrait(target,'stingAura');window.dexEvent?.(target,'venom');soundEffect('poison',f.x,f.y);f.venomTimer=isJelly?3.8:4.5;f.memory.poison.set(target.id,world.timeSec+45);f.huntTarget=null;f.ambushStrikeUntil=0;if(isJelly){f.vx*=0.35;f.vy*=0.35;}addPopup(f.x,f.y-26,isJelly?'🪼 Chích Tê!':'☠️ Nhớ loài độc 45s','#bef264');}
            if(hasTrait(target,'puffGuard') && !dead){
              const recoil=Math.min(12,target.maxHp*0.10); f.hp=Math.max(1,f.hp-recoil);
              f.vx -= ((target.x-f.x)/(d||1))*175; f.hitFlash=0.25;
              addPopup(target.x,target.y-26,'🐡 Phồng Gai!','#fde047');
            }
            if(dead){f.ambushStrikeUntil=0;f.ambushLethal=false;f.ambushBitOnce=false;f.huntTarget=null;f.ambushCd=world.timeSec+5.5;f.hunger=Math.min(100,f.hunger+(nip?5:44));growFish(f,.06);f.hp=Math.min(f.maxHp,f.hp+Math.min(hasTrait(f,'abyssalGulper')?42:28,f.maxHp*(hasTrait(f,'abyssalGulper')?0.26:0.18)));killFish(target,'bị ăn thịt',f);}
            else{
              f.hunger=Math.min(100,f.hunger+(nip?2:5));
              if(!nip){ const rx=(target.x-f.x)/(d||1), ry=(target.y-f.y)/(d||1); target.vx+=rx*85; target.vy+=ry*45; f.vx-=rx*38; f.vy-=ry*20; }
            }
          }
        }
      }else if(mode==='graze' && target){
        f.tx=target.x;f.ty=target.surface?Math.max(WATER_TOP+fishRadius(f)+4,target.y-kelpHeight(target)*.4):target.y-kelpHeight(target)*.4;arrive=true;
        if(dist(f.x,f.y,f.tx,f.ty)<32 && lineClear(f.x,f.y,f.tx,f.ty,0) && f.biteCd<=0 && target.hp>0){
          const eaten=window.Reef?Reef.bite(target,23,f):Math.min(23,target.hp);if(!window.Reef)target.hp-=eaten;window.dexEvent?.(f,'graze');rememberSpeciesPlace(f,'food',f.x,f.y);f.hunger=Math.min(100,f.hunger+eaten*.75);f.biteCd=1.15;playEat(f);soundEffect('graze',f.x,f.y,size/100);grantFishExp(f,6);addPopup(f.x,f.y-22,`🌿 -${Math.round(eaten)} rong`,'#86efac');
        }
      }else if(mode==='corpse' && target){
        f.tx=target.x;f.ty=target.y-6;arrive=true;
        if(dTo(target)<36 && lineClear(f.x,f.y,target.x,target.y,0) && f.biteCd<=0 && target.mass>0){
          const biteAmt=hasTrait(f,'sandSifter')?28:18;
          const eaten=Math.min(biteAmt,target.mass);
          target.mass-=eaten;window.dexEvent?.(f,'corpse');if(isNight)window.dexEvent?.(f,'night');rememberSpeciesPlace(f,'food',f.x,f.y);f.biteCd=.7;playEat(f);soundEffect('scavenge',f.x,f.y,size/100);f.hunger=Math.min(100,f.hunger+eaten*1.4);
          grantFishExp(f, 12);
          world.nh3=Math.max(0,world.nh3-eaten*(hasTrait(f,'sandSifter')?.22:.15));
          addPopup(f.x,f.y-18,hasTrait(f,'sandSifter')?'🦀 Dọn cát':'♻️ Dọn xác','#38bdf8');
        }
      }else if((mode==='feed'||mode==='steal') && target){
        f.tx=target.x;f.ty=target.y+(mode==='steal'&&!target.onFloor?12:0);arrive=false;
        if(target.type==='insect'){ spd *= (f.eventBleed > 0 || hpRatio < 0.75) ? 1.55 : 1.38; staminaRate = 2; }
        else if(mode==='steal' && f.stamina>14){spd*=1.85;staminaRate=-22;}
        const idx=world.pellets.indexOf(target);
        if(idx>=0 && lineClear(f.x,f.y,target.x,target.y,0) && dTo(target)<Math.max(17,size*.23)){
          world.pellets.splice(idx,1);window.wakeFoodNear?.(target.x,target.y,34);rememberSpeciesPlace(f,'food',f.x,f.y);playEat(f);soundEffect('eat',f.x,f.y,size/100);
          if(target.type==='insect'){
            const heal = Math.max(18, f.maxHp * 0.22);
            const stoppedBleed = (f.eventBleed || 0) > 0;
            f.hp = Math.min(f.maxHp, f.hp + heal);
            f.eventBleed = 0; f.wounded = false; f.shockStun = 0;
            f.hunger = Math.min(100, f.hunger + 28);
            f.stamina = Math.min(100, (f.stamina ?? 100) + 25);
            growFish(f, .020); grantFishExp(f, 14);
            addPopup(f.x, f.y - 24, stoppedBleed ? `🪲 +${Math.round(heal)} HP · Cầm máu!` : `🪲 +${Math.round(heal)} HP`, '#34d399');
          } else {
            f.hunger=Math.min(100,f.hunger+(target.type==='meat'?32:24));growFish(f,.018);grantFishExp(f,target.type==='meat'?16:10);
            if(mode==='steal'){window.dexEvent?.(f,'steal');addPopup(f.x,f.y-22,'⚡ Cướp cám','#fbbf24');}
          }
        }
      }else{
        f.wanderTimer-=dt;
        if(f.wanderTimer<=0||dist(f.x,f.y,f.tx,f.ty)<34||oldIntent!=='wander'){
          f.wanderTimer=3.0+Math.random()*3.2;
          if(isCrawler(f)){
            // True seabed & low-ledge crawling for Snails and Crabs (stay grounded on sand/rock!)
            const r = fishRadius(f);
            const lowLedges = ledgeSurfaces(r).filter(s => s.y >= floorY - 120 && Math.abs((s.x1 + s.x2) * 0.5 - f.x) < 240);
            if (hasTrait(f, 'snailGrazer') && lowLedges.length && Math.random() < 0.18) {
              const lg = lowLedges[Math.floor(Math.random() * lowLedges.length)];
              f.tx = lg.x1 + Math.random() * Math.max(10, lg.x2 - lg.x1);
              f.ty = lg.y;
            } else {
              const inCave = world.caves.some(c => Math.abs(f.x - c.x) < c.r * 1.45 && f.y > c.y - c.r);
              const dir = f.x < 160 ? 1 : f.x > w - 160 ? -1 : (Math.random() < 0.72 ? f.facing : -f.facing);
              const stepDist = (inCave ? 230 : 140) + Math.random() * 240;
              f.tx = clamp(f.x + dir * stepDist, 80, w - 80);
              f.ty = floorY - 2;
            }
          }else if(hasTrait(f,'shrimpCleaner')){
            // Shrimp cling closely to healthy kelp canopies and seabed/ledge stones
            const nearKelps = world.kelps.filter(k => !k.surface && k.hp > 25 && Math.abs(k.x - f.x) < 520);
            if (nearKelps.length && Math.random() < 0.6) {
              const k = nearKelps[Math.floor(Math.random() * nearKelps.length)];
              f.tx = k.x + (Math.random() - 0.5) * 70;
              f.ty = clamp(k.y - Math.random() * kelpHeight(k) * 0.65, WATER_TOP + 60, floorY - 6);
            } else {
              const dir = f.x < 180 ? 1 : f.x > w - 180 ? -1 : (Math.random() < 0.7 ? f.facing : -f.facing);
              f.tx = clamp(f.x + dir * (160 + Math.random() * 260), 80, w - 80);
              f.ty = floorY - 10 - Math.random() * 48;
            }
          }else if((hasTrait(f,'caveAmbush')||hasTrait(f,'territorial'))&&world.caves[f.homeCaveIdx]){
            const c=world.caves[f.homeCaveIdx];f.tx=c.x+(Math.random()-.5)*110;f.ty=c.y-Math.random()*20;
          }else if(hasTrait(f,'plantStealth') && world.kelps.some(k=>k.hp>25)){
            const k=closest(world.kelps.filter(k=>k.hp>25),k=>Math.abs(f.x-k.x));f.tx=k.x+(Math.random()-.5)*45;f.ty=k.y-kelpHeight(k)*(.32+Math.random()*.30);
          }else{
            // Smooth forward reef patrol instead of random cross-map jitter
            const dir = f.x < 240 ? 1 : f.x > w - 240 ? -1 : (Math.random() < 0.78 ? f.facing : -f.facing);
            const patrolDist = (f.p.group === 'predator' ? 320 : 220) + Math.random() * 340;
            f.tx = clamp(f.x + dir * patrolDist, 90, w - 90);
            if (f.p.zone === 'surface') {
              f.ty = WATER_TOP + 34 + Math.random() * 145;
            } else if (f.p.zone === 'bottom' && !(hasTrait(f, 'blindSonar') && isNight)) {
              f.ty = floorY - 8 - Math.random() * 88;
            } else {
              // Gentle vertical drift across the full 1460px water column
              f.ty = clamp(f.y + (Math.random() - 0.5) * 420, WATER_TOP + 55, floorY - 40);
            }
          }
        }
        if((hasTrait(f,'algaeCleaner')||hasTrait(f,'snailGrazer')||hasTrait(f,'sandSifter')) && f.hunger<72 && onCrawlerSurface(f,floorY)){f.hunger=Math.min(100,f.hunger+3.2*dt);if(!f.dexObserved?.has('bottomFeed'))window.dexEvent?.(f,'bottomFeed');}
        if((hasTrait(f,'shrimpCleaner')||hasTrait(f,'algaeEater')||hasTrait(f,'planktonFeeder')||f.p.group==='prey') && f.hunger<78 && (f.hiddenInKelp||env.light>.45||world.disaster.active==='algalBloom')){
          if(!f.dexObserved?.has('microFeed'))window.dexEvent?.(f,'microFeed');const microRate=(hasTrait(f,'planktonFeeder')||hasTrait(f,'shrimpCleaner')||hasTrait(f,'algaeEater'))?2.6:1.35;
          f.hunger=Math.min(100,f.hunger+microRate*dt*(env.food??1)*(window.LivingSeasons?.factors().food??1)*(ecologyState().enabled&&dailyFoodFish(f)?.48:1));
        }
        if (hasTrait(f, 'stingAura')) world.nh3 = Math.max(0, world.nh3 - 0.35 * dt);
        if (hasTrait(f, 'nurseryAura')) {
          for (const fry of others) {
            if (fry.age < 38 && fry.hp < fry.maxHp && dist(f.x, f.y, fry.x, fry.y) < 185) {
              fry.hp = Math.min(fry.maxHp, fry.hp + 2.2 * dt);
            }
          }
        }
        if(env.o2<28 && f.p.group!=='bottom' && !isCrawler(f))f.ty=WATER_TOP+22;
      }
      if(f.exhausted){spd*=.65;staminaRate=Math.max(10,staminaRate);f.dashLeft=0;f.burstTimer=0;}
      if (f.burstTimer > 0 && f.stamina > 8 && !f.hiddenInCave && Math.random() < 0.42) {
        world.particles.push({ x: f.x - Math.sign(f.vx || f.facing || 1) * 14, y: f.y + (Math.random() - 0.5) * 8, vx: -f.vx * 0.25, vy: -12, r: 2.2, kind: 'bubble', life: 0.35 });
      }
      f.stamina=clamp(f.stamina+staminaRate*dt,0,100);
      // Pair cooldowns and minimum maturity with natural carrying capacity (now includes rare paired breeding for non-salmon predators!).
      const fast=hasTrait(f,'fastBreed');
      const predBreed = f.p.group === 'predator' && !hasTrait(f, 'spawningFrenzy');
      const predPop = predBreed ? world.fishes.filter(x => x.p.group === 'predator' && !x.postSpawn).length : 0;
      const threshold = predBreed ? 88 : ((fast?74:(f.p.group==='prey'?82:86))+(world.fishes.length>22?8:0));
      const spCrowded = !!window.FishEconomy?.active?.() && (world.fishes.filter(x => x.id === f.id).length + world.eggs.filter(e => e.id === f.id).length) >= 10;
      if(!spCrowded && (window.EcoDynamics?.breeding(f)??true) && !f.postSpawn && !hasTrait(f,'spawningFrenzy') && f.breedCd<=0 && f.growth>=(predBreed?.95:.90) && f.hunger>threshold && f.hp/f.maxHp>(predBreed?.70:.5) && world.nh3<58 && (window.FishEconomy?.active() ? FishEconomy.canAdd(f.id) : (world.fishes.length+world.eggs.length)<(predBreed?40:38)) && (!predBreed || predPop+pendingPredators()<5)){
        const mates=others.filter(o=>(window.EcoDynamics?.breeding(o)??true)&&o.id===f.id && !o.postSpawn && o.growth>=(predBreed?.95:.90) && o.breedCd<=0 && o.hunger>threshold-8 && o.hp/o.maxHp>(predBreed?.70:.5) && dTo(o)<155 && lineClear(f.x,f.y,o.x,o.y,0));
        let mate=mates.find(o=>o.gender!==f.gender);
        if(!mate && mates.length && hasTrait(f,'genderFlip')){
          // Only the dominant adult switches when no eligible opposite sex exists locally.
          const group=world.fishes.filter(o=>o.id===f.id&&o.growth>=.9&&!o.postSpawn);
          const dominant=group.reduce((a,b)=>fishSize(b)>fishSize(a)||(fishSize(b)===fishSize(a)&&b.uid<a.uid)?b:a,f);
          if(!speciesEnabled()||(dominant===f&&!group.some(o=>o.gender!==f.gender)&&world.timeSec>=(f.genderFlipUntil||0))){f.gender=f.gender==='M'?'F':'M';window.dexEvent?.(f,'genderFlip');f.genderFlipUntil=world.timeSec+120;mate=mates[0];addPopup(f.x,f.y-24,'⚧ Đổi giới!','#f472b6');}
        }
        if(mate){
          const babyGrowth = predBreed ? .42 : .54;
          const baby=layEgg(f,mate,babyGrowth,predBreed?40:38);
          if(baby){
            const surv = !!window.FishEconomy?.active?.();
            f.breedCd=mate.breedCd=surv
              ? ((predBreed?450:(fast?190:290))+Math.random()*(predBreed?110:(fast?60:80)))
              : ((predBreed?68:(fast?16:34))+Math.random()*(predBreed?20:(fast?6:14)));
            f.hunger-=predBreed?32:(fast?19:26);
            mate.hunger-=predBreed?22:(fast?10:14);
            addLog(`<b>${f.p.vi}</b> đẻ trứng F${baby.generation}.`,'birth');
          }
        }
      }

      // Growth over time
      if (f.growth < 1.0 && f.hunger > 50) {
        growFish(f, Math.min(1-f.growth,.012*dt*metabolism(f, env.temp)));
      }

      // Smooth steering, arrival and flock forces. Bound desired points before steering.
      f.tx=clamp(f.tx,fishSize(f)*.40,w-fishSize(f)*.40);
      f.ty=clamp(f.ty,WATER_TOP+24,floorY);
      const waypoint=routeFish(f,f.tx,f.ty);
      const dx=waypoint.x-f.x,dy=waypoint.y-f.y,d=Math.hypot(dx,dy)||1;
      const atFinalGoal=Math.hypot(waypoint.x-f.tx,waypoint.y-f.ty)<28;
      const climbingOver=dy<-6 && !atFinalGoal;
      const slow=(arrive && atFinalGoal)?Math.min(1,d/42):1;
      let tvx=dx/d*spd*slow,tvy=dy/d*spd*(climbingOver?1.0:0.75)*slow;
      if (!attacking) { f.huntTarget = null; f.chaseSec = 0; }
      const school=hasTrait(f,'schooling') && ['wander','roam','home','buddy','forage','rally','learnFood','signature'].includes(mode);
      const boids=boidForce(f,school,snapshot,!!(f.split && f.split.until>world.timeSec), duelOpp ? duelOpp.uid : (attacking && target ? target.uid : null),neighborsGrid);
      const weight=mode==='signature'?.30:f.inBaitBall?.22:attacking?.12:(mode==='feed'||mode==='corpse'||mode==='steal')?.16:mode==='raid'?.20:mode==='flee'?.65:(mode==='shelter'||mode==='hide'||mode==='rest'||mode==='ambush')?.15:(mode==='snooze'||mode==='home')?.25:mode==='forage'?.55:1;
      tvx+=boids.x*weight;
      tvy+=isCrawler(f) ? (climbingOver ? 0 : Math.max(0, boids.y * 0.15)) : boids.y*weight;
      // Only pull crawlers down to sand/rock when not climbing over an intervening boulder/cave wall
      if (isCrawler(f) && !['corpse', 'feed'].includes(mode) && f.ty >= floorY - 12 && waypoint.y >= f.y - 6 && !onCrawlerSurface(f, floorY)) {
        tvy = Math.max(tvy, 55);
      }
      const mag=Math.hypot(tvx,tvy), cap=spd*1.10;
      if(mag>cap){tvx*=cap/mag;tvy*=cap/mag;}
      const steer=mode==='flee'? (hasTrait(f,'agileDodge')?10:7):attacking?6:3.2;
      f.vx+=(tvx-f.vx)*Math.min(1,steer*dt);f.vy+=(tvy-f.vy)*Math.min(1,steer*dt);

      moveFishTerrain(f,(f.vx+env.flowX)*dt,(f.vy+env.flowY)*dt);

      // Anti-stuck watchdog: if actively swimming or circling with almost zero net displacement >2.2s, clear nav & rise into open water!
      if (!f._stuckProbe) f._stuckProbe = { x: f.x, y: f.y, t: world.timeSec };
      if (world.timeSec - f._stuckProbe.t >= 2.2) {
        const moved = dist(f.x, f.y, f._stuckProbe.x, f._stuckProbe.y);
        const wantGoalDist = dist(f.x, f.y, f.tx, f.ty);
        const trappedSwarm = f.intent === 'baitball' && moved < 22;
        if ((trappedSwarm || (moved < 16 && wantGoalDist > 48)) && !['rest','hide','ambush','shell','snooze','shelter'].includes(mode)) {
          f.nav = null; f.huntTarget = null;
          f.baitBallSec = 0; f.baitBallCd = world.timeSec + 4.5;
          f.fleeUntil = 0;
          if (f.speciesMind) { f.speciesMind.goal = null; f.speciesMind.mode = null; }
          if (f.everyday) f.everyday.goal = null;
          const outDir = f.x < w * 0.45 ? 1 : (f.x > w * 0.55 ? -1 : (Math.random() < 0.5 ? -1 : 1));
          const escSpot = nearestFree(clamp(f.x + outDir * 190, 110, w - 110), clamp(isCrawler(f) ? floorY - 2 : f.y - 140, WATER_TOP + 60, floorY - 40), fishRadius(f));
          f.tx = escSpot.x; f.ty = escSpot.y;
          f.vx += outDir * 60;
          if (!isCrawler(f)) f.vy = Math.min(f.vy, -45);
        }
        f._stuckProbe = { x: f.x, y: f.y, t: world.timeSec };
      }

      // Clamp bounds cleanly
      const padX = fishSize(f)*.40;
      if (f.x < padX) { f.x = padX; f.vx = Math.abs(f.vx) + 12; }
      if (f.x > w - padX) { f.x = w - padX; f.vx = -Math.abs(f.vx) - 12; }
      if (f.y < WATER_TOP + 24) { f.y = WATER_TOP + 24; f.vy = Math.abs(f.vy); }
      if (f.y > floorY) { f.y = floorY; f.vy = -Math.abs(f.vy); }

      // Trigger Spine turn animation when changing horizontal direction (with hover anti-jitter!)
      const turnThresh = (arrive && d < 36) ? 26 : 12;
      if (Math.abs(f.vx) > turnThresh) {
        const want = f.vx >= 0 ? 1 : -1;
        if (want !== f.facing) playTurn(f, want);
      }

      // Update Spine animation & skeleton
      const animRate = Math.max(0.65, Math.min(2.2, Math.hypot(f.vx, f.vy) / 85));
      f.state.update(dt * animRate);
      f.state.apply(f.skel);

      // Crown visibility override + damage tint
      const crownSlot = f.skel.findSlot('a_crown');
      if (crownSlot) {
        crownSlot.setAttachment(f.kills >= 2 && f.sp.crownAtt ? f.skel.getAttachment(crownSlot.data.index, f.sp.crownAtt) : null);
      }
      const [tr, tg, tb] = f.genes.tint;
      if (f.hitFlash > 0) {
        f.skel.color.set(1, 0.45, 0.45, 1);
      } else if(f.dazzleTimer>0){const pulse=.65+.35*Math.sin(f.dazzleTimer*18);f.skel.color.set(tr*(.65+.35*pulse),Math.min(1,tg*.85+.15),Math.min(1,tb*.8+.2),.65+.35*pulse);
      } else if (f.postSpawn) {
        f.skel.color.set(tr * 0.72, tg * 0.74, tb * 0.78, 0.88);
      } else if (f.isFrenzy) {
        f.skel.color.set(Math.min(1.3, tr), tg * 0.72, tb * 0.72, 1);
      } else if (f.hiddenInKelp || f.hiddenInCave) {
        f.skel.color.set(tr * 0.78, tg * 0.92, tb * 0.85, 0.76);
      } else {
        f.skel.color.set(tr, tg, tb, 1);
      }

      f.skel.x = f.x;
      f.skel.y = -f.y;
      f.skel.scaleX = f.facing * fishScale(f);
      f.skel.scaleY = fishScale(f);
      f.skel.updateWorldTransform();
    }

    window.LivingTerrain?.allocate();
    // Update popups & combat VFX
    for (let i = world.popups.length - 1; i >= 0; i--) {
      const p = world.popups[i];
      p.y -= 32 * dt;
      p.life -= dt;
      if (p.life <= 0) world.popups.splice(i, 1);
    }
    for (let i = world.biteEffects.length - 1; i >= 0; i--) {
      world.biteEffects[i].life -= dt;
      if (world.biteEffects[i].life <= 0) world.biteEffects.splice(i, 1);
    }
    for (let i = world.shockwaves.length - 1; i >= 0; i--) {
      const s = world.shockwaves[i];
      s.life -= dt;
      const t = clamp(1 - s.life / Math.max(0.01, s.maxLife), 0, 1);
      s.r = Math.max(1, 8 + (s.maxR - 8) * t);
      if (s.life <= 0) world.shockwaves.splice(i, 1);
    }
    for (let i = world.particles.length - 1; i >= 0; i--) {
      const pt = world.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.kind === 'bubble') pt.vy -= 45 * dt;
      else { pt.vx *= 0.94; pt.vy = pt.vy * 0.94 + 38 * dt; }
      if (pt.life <= 0) world.particles.splice(i, 1);
    }
    world.shake = Math.max(0, world.shake - 24 * dt);
  }

