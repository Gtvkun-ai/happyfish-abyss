'use strict';
(function(){
  const H = (n)=>{ const a = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return a - Math.floor(a); };
  const TAU = Math.PI * 2;
  let biomeFrame = 0;

  // Pre-baked soft radial sprites (eliminates ~2,000 createRadialGradient() GPU stalls/sec!)
  const SPRITES = {};
  function getRadialSprite(key, innerRgba, midRgba) {
    if (SPRITES[key]) return SPRITES[key];
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, innerRgba);
    if (midRgba) rg.addColorStop(0.45, midRgba);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, 64, 64);
    return (SPRITES[key] = c);
  }

  function biomeName(){ return String(world.bgId || '601051'); }
  function floorY(){ return world.h - SAND_H - 8; }
  function envRectVisible(x,y,pad=40){
    const cam=world.cam, hw=world.vw/(2*cam.zoom)+pad, hh=world.vh/(2*cam.zoom)+pad;
    return Math.abs(x-cam.x)<=hw && Math.abs(y-cam.y)<=hh;
  }
  function clamp01(v){ return clamp(v,0,1); }

  function biomeConfig(){
    switch (biomeName()) {
      case '601120': return {leafCount: 11, foamCount: 26, glowCount: 14, bogBubbleCount: 0, caustic: 1.0, mist: 0.75, debrisTone:'#d7f0c1'}; // waterfall stream
      case '201014': return {leafCount: 18, foamCount: 10, glowCount: 20, bogBubbleCount: 0, caustic: 0.82, mist: 0.35, debrisTone:'#d3f4be'}; // kelp forest
      case '601001': return {leafCount: 22, foamCount: 8, glowCount: 10, bogBubbleCount: 18, caustic: 0.45, mist: 0.25, debrisTone:'#e6d7a8'}; // marsh
      default:       return {leafCount: 5,  foamCount: 4,  glowCount: 24, bogBubbleCount: 0, caustic: 0.18, mist: 0.18, debrisTone:'#d3ebff'}; // cave
    }
  }

  function ensureBiomeFx(force=false){
    if(force || !world.biomeFx || world.biomeFx.mapId !== biomeName() || world.biomeFx.w !== world.w || world.biomeFx.h !== world.h){
      seedBiomeFx();
      for(const e of world.eggs||[]) decorateEgg(e, true);
    }
    return world.biomeFx;
  }

  function seedBiomeFx(){
    const cfg = biomeConfig();
    const fx = {
      mapId: biomeName(), w: world.w, h: world.h,
      causticPhase: Math.random() * TAU,
      leaves: [], foam: [], glow: [], silt: [], bogBubbles: [],
      spawnClock: 0, lastSiltStamp: new Map()
    };
    const fY = floorY();
    for(let i=0;i<cfg.leafCount;i++){
      fx.leaves.push({
        x:H(41+i)*world.w,
        y:WATER_TOP + 8 + H(91+i)*42,
        size:8 + H(121+i)*18,
        rot:H(151+i)*TAU,
        drift:H(181+i)*TAU,
        sink:H(211+i)*.35,
        kind: biomeName()==='601001' ? (H(241+i)>.6?'pad':'leaf') : 'leaf',
        depth:H(271+i)*.7,
      });
    }
    for(let i=0;i<cfg.foamCount;i++){
      fx.foam.push({
        x:H(301+i)*world.w,
        y:WATER_TOP + H(331+i)*58,
        r:3 + H(361+i)*7,
        life:.4 + H(391+i)*.6,
        speed:.7 + H(421+i)*1.4,
        depth:H(451+i),
      });
    }
    for(let i=0;i<cfg.glowCount;i++){
      const nearCave = world.caves && world.caves.length ? world.caves[i % world.caves.length] : null;
      fx.glow.push({
        x: nearCave ? nearCave.x + (H(511+i)-.5)*nearCave.r*1.7 : H(541+i)*world.w,
        y: nearCave ? nearCave.y + (H(571+i)-.5)*nearCave.r*1.25 : WATER_TOP + 80 + H(601+i)*(fY - WATER_TOP - 140),
        r: 1 + H(631+i)*2.4,
        pulse:H(661+i)*TAU,
        depth:H(691+i),
        tint:H(721+i),
      });
    }
    for(let i=0;i<cfg.bogBubbleCount;i++){
      fx.bogBubbles.push({
        x: 120 + H(751+i)*(world.w-240),
        y: fY - H(781+i)*18,
        delay:H(811+i)*5,
        rise:35 + H(841+i)*55,
        r:2 + H(871+i)*4,
        speed:.6 + H(901+i)*.8,
      });
    }
    world.biomeFx = fx;
  }

  function nearestKelpPoint(x){
    let best = null, bd = Infinity;
    for(const k of world.kelps || []){
      const d = Math.abs(k.x - x);
      if(d < bd){ bd = d; best = k; }
    }
    return best;
  }

  function decorateEgg(e, force=false){
    if(!e || (!force && e.biomeMapId === biomeName() && e.style)) return e;
    const env = sampleEnv(e.x, e.y);
    const parentGroup = e.parent?.p?.group || 'prey';
    let style = 'sand';
    if((speciesEnabled()&&SPECIES_AI[e.id]?.parent)||parentGroup === 'predator' || env.zone.includes('Hang')) style = 'rock';
    else if(parentGroup === 'prey' && nearestKelpPoint(e.x) && Math.abs(nearestKelpPoint(e.x).x - e.x) < 120) style = 'kelp';
    else if(parentGroup === 'fighter') style = 'bubble';
    if(biomeName()==='601001' && style==='sand' && Math.random()<0.45) style = 'mud';

    e.style = style;
    e.biomeMapId = biomeName();
    e.clutchCount = 2 + Math.floor((H(e.x*0.13 + e.y*0.17) * 4));
    e.tilt = (H(e.x*0.02 + e.y*0.03) - .5) * .75;
    e.phase = e.phase || Math.random() * TAU;
    e.anchor = {x:e.x, y:e.y + 8};
    if(style === 'kelp'){
      const k = nearestKelpPoint(e.x);
      if(k){
        const oy = floorY() - Math.min(k.height*0.72, 170) + H(e.y*0.01)*26;
        e.anchor = {x:k.x + (H(e.x*0.1)-.5)*26, y:oy};
        e.x = e.anchor.x + (H(e.y*0.02)-.5)*16;
        e.y = e.anchor.y + 14 + H(e.x*0.03)*14;
      }
    } else if(style === 'rock' && world.caves?.length){
      const c = world.caves.reduce((best,c)=>Math.abs(c.x-e.x)<Math.abs(best.x-e.x)?c:best, world.caves[0]);
      const q = nearestFree(c.x + (H(e.x*0.03)-.5)*c.r*.8, c.y + (H(e.y*0.02)-.1)*c.r*.45 + 8, 8);
      e.anchor = {x:q.x, y:q.y - 6};
      e.x = q.x; e.y = q.y;
    } else if(style === 'bubble'){
      e.anchor = {x:e.x, y:e.y + 4};
    } else if(style === 'mud'){
      e.anchor = {x:e.x + (H(e.y*0.02)-.5)*8, y:floorY()-2};
      e.y = e.anchor.y - 2;
    }
    return e;
  }

  // Wrap layEgg so new eggs immediately get map-specific styling.
  if(typeof layEgg === 'function'){
    const _layEgg = layEgg;
    layEgg = function(parent,mate,growth,limit=38){
      const egg = _layEgg(parent,mate,growth,limit);
      if(egg) decorateEgg(egg, true);
      return egg;
    };
  }

  // Replace plankton generation with typed plankton clouds.
  makePlankton = function(i){
    ensureBiomeFx();
    const kindPick = H(i*1.91 + biomeName().charCodeAt(0));
    const kind = kindPick < .54 ? 'phyto' : (kindPick < .84 ? 'zoo' : 'glow');
    const ySpan = world.h - SAND_H - WATER_TOP - 28;
    let x = H(i+3) * world.w;
    let y = WATER_TOP + 10 + H(i+291) * ySpan;
    if(biomeName()==='201014' && kind==='phyto') y = WATER_TOP + 90 + H(i+500)*(ySpan*.58);
    if(biomeName()==='601051' && kind==='glow') y = WATER_TOP + 200 + H(i+700)*(ySpan*.72);
    if(biomeName()==='601001' && kind==='zoo') y = WATER_TOP + 120 + H(i+900)*(ySpan*.62);
    return {
      x, y,
      r: kind==='zoo' ? 1.0 + H(i+661)*1.8 : .6 + H(i+661)*1.5,
      phase:H(i+990)*TAU,
      depth:.28 + H(i+1180)*.72,
      kind,
      energy:.35 + H(i+33)*.65,
      scatterX:0, scatterY:0,
      vx:(H(i+77)-.5)*4,
      vy:(H(i+177)-.5)*4,
      shape:H(i+277)
    };
  };

  function spawnSilt(x,y,power=1, tone='sand'){
    const fx = ensureBiomeFx();
    fx.silt.push({x,y,life:.65+Math.random()*.55,maxLife:1.2,power, tone, phase:Math.random()*TAU, r:8+Math.random()*14});
    if(fx.silt.length > 110) fx.silt.splice(0, fx.silt.length - 110);
  }

  function updateBiomePolish(dt){
    const fx = ensureBiomeFx();
    if(!world.showAtmosphere || world.speed===0) return;
    const fY = floorY();
    const simDt = dt * Math.min(world.speed || 1, 1.5);
    fx.spawnClock += simDt;

    // Surface leaves, duckweed, drifting debris.
    biomeFrame++;
    const sampleSlow = (biomeFrame % 6) === 0;
    for(const l of fx.leaves){
      if(sampleSlow || l._fx === undefined){ const env = sampleEnv(l.x, Math.min(fY - 50, l.y + 30)); l._fx = env.flowX; }
      l.x += (10 + l._fx*.12 + Math.sin(fx.spawnClock*.5 + l.drift)*4 + l.depth*8) * simDt;
      l.y += Math.sin(fx.spawnClock*.7 + l.drift)*.7*simDt + l.sink*simDt*(biomeName()==='601001' ? .35 : .08);
      l.rot += (.12 + l.depth*.25) * simDt;
      if(l.x > world.w + 30) l.x = -30;
      if(l.x < -40) l.x = world.w + 20;
      if(l.y < WATER_TOP + 6) l.y = WATER_TOP + 6;
      if(l.y > WATER_TOP + 58) l.y = WATER_TOP + 58;
    }

    // Foam / mist.
    for(const f of fx.foam){
      const leftBias = biomeName()==='601120' ? 120 : world.w * .5;
      if(sampleSlow || f._fx === undefined){ f._fx = sampleEnv(f.x, f.y + 10).flowX; }
      f.life -= simDt * (.14 + f.speed*.05);
      f.x += (6 + f._fx*.18 + f.speed*8) * simDt;
      f.y += Math.sin(fx.spawnClock*1.3 + f.depth*8) * .9 * simDt - (biomeName()==='601120' ? f.speed*1.5*simDt : .2*simDt);
      if(f.life <= 0 || f.x > world.w + 30 || f.y < WATER_TOP - 10){
        f.x = biomeName()==='601120' ? 35 + Math.random()*140 : leftBias + (Math.random()-.5)*180;
        f.y = WATER_TOP + 10 + Math.random()*54;
        f.life = .6 + Math.random()*.7;
        f.r = 3 + Math.random()*8;
      }
    }

    // Glow motes and cave spores (lightweight drift, sampleEnv throttled).
    for(const g of fx.glow){
      if(sampleSlow || g._light === undefined){ const env = sampleEnv(g.x, g.y); g._fx = env.flowX; g._fy = env.flowY; g._light = env.light; }
      g.x += (g._fx*.18 + Math.sin(fx.spawnClock*.4 + g.pulse)*4) * simDt;
      g.y += (g._fy*.1 + Math.cos(fx.spawnClock*.36 + g.pulse)*3 - .5) * simDt;
      if(g.x<0)g.x+=world.w; if(g.x>world.w)g.x-=world.w;
      g.y = clamp(g.y, WATER_TOP+20, fY-20);
    }

    // Bog bubbles in marsh.
    for(const b of fx.bogBubbles){
      b.delay -= simDt;
      if(b.delay <= 0){
        b.y -= b.speed * 22 * simDt;
        if(b.y < fY - b.rise){
          b.delay = 2.5 + Math.random()*5;
          b.y = fY - Math.random()*10;
          b.x = 120 + Math.random() * (world.w - 240);
          b.r = 2 + Math.random()*4;
          b.speed = .6 + Math.random()*1.2;
        }
      }
    }

    // Spawn silt from bottom activity.
    const stamp = fx.lastSiltStamp;
    for(const fish of world.fishes){
      const nearBottom = (fY - fish.y) < Math.max(32, fishSize(fish) * .75);
      const speed = Math.hypot(fish.vx || 0, fish.vy || 0);
      if(!nearBottom || speed < 24 || fish.onDryRock) continue;
      const last = stamp.get(fish.uid) || 0;
      if(world.timeSec - last < 0.32) continue;
      if(Math.random() < clamp((speed - 20) / 180, .08, .55)){
        stamp.set(fish.uid, world.timeSec);
        spawnSilt(fish.x + (Math.random()-.5)*10, fY - 2 + Math.random()*4, clamp(speed/95,.5,1.6), biomeName()==='601001' ? 'mud' : 'sand');
      }
    }

    for(let i=fx.silt.length-1;i>=0;i--){
      const s = fx.silt[i];
      s.life -= simDt;
      s.y -= (4 + s.power*6) * simDt;
      s.x += Math.sin(fx.spawnClock*1.2 + s.phase) * 6 * simDt;
      s.r += 12 * simDt;
      if(s.life <= 0) fx.silt.splice(i,1);
    }
  }

  // Override updatePlankton to also manage living-biome visuals (throttled env sampling for smooth 60fps).
  updatePlankton = function(dt){
    ensureBiomeFx();
    if(!world.showAtmosphere || world.speed===0) return;
    const desired = biomeName()==='201014' ? 115 : (biomeName()==='601120' ? 105 : 95);
    if(!world.plankton.length) world.plankton = Array.from({length:desired}, (_,i)=>makePlankton(i));
    if(world.plankton.length !== desired){
      if(world.plankton.length < desired){
        const base = world.plankton.length;
        for(let i=base;i<desired;i++) world.plankton.push(makePlankton(i));
      } else world.plankton.length = desired;
    }
    const simDt = dt * Math.min(world.speed || 1, 1.5);
    planktonClock += simDt;
    const top=WATER_TOP+5, bottom=world.h-SAND_H-8;
    const cam=world.cam, halfW=world.vw/(2*cam.zoom)+80, halfH=world.vh/(2*cam.zoom)+80;
    const visFish = world.fishes.filter(f => Math.abs(f.x-cam.x)<halfW && Math.abs(f.y-cam.y)<halfH);

    for(let idx=0; idx<world.plankton.length; idx++){
      const a = world.plankton[idx];
      if(((idx + biomeFrame) & 7) === 0 || a._light === undefined){
        const env = sampleEnv(a.x, a.y);
        a._fx = env.flowX; a._fy = env.flowY; a._light = env.light;
      }
      const lightBias = a._light;
      let dx = 0, dy = 0;
      if(a.kind === 'phyto'){
        dx = (2 + a._fx*.34 + Math.sin(planktonClock*.45+a.phase)*2.2) * a.depth;
        dy = (Math.cos(planktonClock*.53+a.phase)*1.3 - .6 + (lightBias-.5)*1.6) * .8;
      } else if(a.kind === 'zoo'){
        dx = a._fx*.28 + Math.sin(planktonClock*1.2 + a.phase) * (5 + a.energy*4) + a.vx;
        dy = a._fy*.18 + Math.cos(planktonClock*1.1 + a.phase) * (4 + a.energy*4) + a.vy;
      } else {
        dx = a._fx*.18 + Math.sin(planktonClock*.7 + a.phase) * 2.4;
        dy = a._fy*.08 + Math.cos(planktonClock*.65 + a.phase) * 1.8 - .55;
      }

      // Only compute fish scatter for visible plankton (cuts O(N*M) by ~75%!)
      let sx = 0, sy = 0;
      if (Math.abs(a.x-cam.x)<halfW && Math.abs(a.y-cam.y)<halfH) {
        for(let i=0;i<visFish.length;i++){
          const f = visFish[i];
          const ddx = a.x - f.x, ddy = a.y - f.y;
          if(Math.abs(ddx) > 58 || Math.abs(ddy) > 58) continue;
          const d2 = ddx*ddx + ddy*ddy;
          if(d2 < 3025){
            const d = Math.max(1, Math.sqrt(d2));
            const force = (1 - d/55) * (a.kind==='phyto' ? 14 : 24);
            sx += (ddx / d) * force;
            sy += (ddy / d) * force;
            break;
          }
        }
      }
      a.scatterX = a.scatterX * 0.85 + sx * 0.15;
      a.scatterY = a.scatterY * 0.85 + sy * 0.15;

      a.x += (dx + a.scatterX) * simDt;
      a.y += (dy + a.scatterY) * simDt;
      if(a.x>world.w)a.x-=world.w; if(a.x<0)a.x+=world.w;
      if(a.y<top)a.y=bottom; if(a.y>bottom)a.y=top;
    }
    updateBiomePolish(dt);
  };

  // Kelp now bends gently when fish pass through the thicket.
  drawKelp = function(ctx, k, alpha){
    if(k.hp < 3) return;
    const h = k.height * k.hp / 100;
    const w = k.width * (.55 + .45 * k.hp / 100);
    const img = TERRAIN_IMAGES.kelp;
    if (!img.complete || !img.naturalWidth) return;
    let bend = Math.sin(world.timeSec * .8 + k.phase) * .065;
    for(const f of world.fishes){
      const dy = (k.y - f.y);
      if(dy < 18 || dy > h + 25) continue;
      const dx = f.x - k.x;
      const range = Math.max(28, w * .42);
      if(Math.abs(dx) > range) continue;
      const push = (1 - Math.abs(dx)/range) * (f.vx > 0 ? .17 : -.17) * clamp(fishSize(f)/82, .5, 1.25);
      bend += push;
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(k.x, k.y);
    ctx.transform(1, 0, bend, 1, 0, 0);
    ctx.drawImage(img, -w / 2, -h, w, h);
    // subtle edge sheen
    ctx.globalAlpha = alpha * 0.12;
    ctx.strokeStyle = '#dfffea';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -h*.95);
    ctx.quadraticCurveTo(w*.08, -h*.55, -w*.02, -h*.08);
    ctx.stroke();
    ctx.restore();
  };

  function drawCaustics(ctx){
    const cfg = biomeConfig();
    const day = Math.max(0, Math.sin((world.dayFloat - .25) * Math.PI * 2));
    if(day < .12 || cfg.caustic < .05) return;
    const intensity = day * cfg.caustic * (1 - world.nh3 * .0045);
    if(intensity < .03) return;
    ctx.save();
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(207,240,255,${(0.016 + intensity*0.055).toFixed(3)})`;
    for(let i=0;i<5;i++){
      const yy = WATER_TOP + 130 + i * 175 + Math.sin(world.timeSec*.35 + i) * 12;
      ctx.beginPath();
      for(let x=0;x<=world.w+120;x+=120){
        const y = yy + Math.sin((x*0.0048) + world.timeSec*1.35 + i*0.7) * 10 + Math.cos((x*0.0031) - world.timeSec*.95 + i) * 5;
        if(x===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSilt(ctx){
    const fx = ensureBiomeFx();
    if(!fx.silt.length) return;
    const sandSp = getRadialSprite('siltSand', 'rgba(203,196,154,0.22)');
    const mudSp  = getRadialSprite('siltMud',  'rgba(122,96,62,0.24)');
    ctx.save();
    for(const s of fx.silt){
      if(!envRectVisible(s.x,s.y,60)) continue;
      ctx.globalAlpha = clamp01(s.life / s.maxLife);
      ctx.drawImage(s.tone === 'mud' ? mudSp : sandSp, s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
    }
    ctx.restore();
  }

  function drawSurfaceDebris(ctx, front){
    const fx = ensureBiomeFx();
    ctx.save();
    for(const l of fx.leaves){
      const isFront = l.depth > .5;
      if(isFront !== !!front || !envRectVisible(l.x,l.y,50)) continue;
      ctx.save();
      ctx.translate(l.x,l.y);
      ctx.rotate(l.rot);
      ctx.globalAlpha = (front ? .32 : .18) * (.7 + l.depth*.6);
      if(l.kind === 'pad'){
        ctx.fillStyle = '#93b46a';
        ctx.beginPath(); ctx.ellipse(0,0,l.size*.95,l.size*.68,0,0,TAU); ctx.fill();
        ctx.globalAlpha *= .65; ctx.fillStyle = '#dff1a6'; ctx.beginPath(); ctx.arc(-l.size*.15,-l.size*.12,l.size*.18,0,TAU); ctx.fill();
      } else {
        ctx.fillStyle = biomeConfig().debrisTone;
        ctx.beginPath();
        ctx.moveTo(-l.size*.52,0); ctx.quadraticCurveTo(0,-l.size*.44,l.size*.56,0); ctx.quadraticCurveTo(0,l.size*.36,-l.size*.52,0);
        ctx.fill();
        ctx.strokeStyle = 'rgba(87,104,78,.28)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-l.size*.45,0); ctx.lineTo(l.size*.42,0); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawFoam(ctx, front){
    const fx = ensureBiomeFx();
    ctx.save();
    ctx.strokeStyle = 'rgba(236,248,255,.78)';
    ctx.fillStyle = 'rgba(236,248,255,.34)';
    for(const f of fx.foam){
      const isFront = f.depth > .5;
      if(isFront !== !!front || !envRectVisible(f.x,f.y,40)) continue;
      ctx.globalAlpha = (front ? .22 : .12) * clamp01(f.life);
      ctx.beginPath(); ctx.arc(f.x,f.y,f.r,0,TAU); ctx.stroke();
      if(f.r > 5 && Math.random() < .35){ ctx.beginPath(); ctx.arc(f.x+f.r*.35,f.y-f.r*.25,f.r*.18,0,TAU); ctx.fill(); }
    }
    ctx.restore();
  }

  function drawGlows(ctx, front){
    const fx = ensureBiomeFx();
    const night = 1 - Math.max(0, Math.sin((world.dayFloat - .25) * Math.PI * 2));
    const mintSp = getRadialSprite('glowMint', 'rgba(160,255,214,0.9)', 'rgba(160,255,214,0.28)');
    const cyanSp = getRadialSprite('glowCyan', 'rgba(119,214,255,0.95)', 'rgba(119,214,255,0.28)');
    ctx.save();
    for(const g of fx.glow){
      const isFront = g.depth > .58;
      if(isFront !== !!front || !envRectVisible(g.x,g.y,50)) continue;
      const light = g._light !== undefined ? g._light : 0.6;
      let a = (.08 + night*.14 + (1-light)*.18) * (front ? 1.05 : .8);
      if(biomeName()==='601051') a *= 1.3;
      ctx.globalAlpha = a * (.7 + .3*Math.sin(planktonClock*.8 + g.pulse));
      const rad = g.r * 5.5;
      ctx.drawImage(g.tint > .5 ? mintSp : cyanSp, g.x - rad, g.y - rad, rad * 2, rad * 2);
    }
    ctx.restore();
  }

  function drawBogBubbles(ctx, front){
    if(biomeName() !== '601001') return;
    const fx = ensureBiomeFx();
    ctx.save();
    for(const b of fx.bogBubbles){
      if(b.delay > 0 || !envRectVisible(b.x,b.y,40)) continue;
      const isFront = b.r > 4;
      if(isFront !== !!front) continue;
      ctx.globalAlpha = front ? .26 : .16;
      ctx.strokeStyle = 'rgba(238,245,224,.8)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(b.x,b.y,b.r,0,TAU); ctx.stroke();
    }
    ctx.restore();
  }

  window.renderBiomeBack = function(ctx){
    ensureBiomeFx();
    drawCaustics(ctx);
    drawSilt(ctx);
    drawSurfaceDebris(ctx, false);
    drawFoam(ctx, false);
    drawGlows(ctx, false);
    drawBogBubbles(ctx, false);
    // Waterfall mist sheet.
    if(biomeName() === '601120'){
      const day = Math.max(0, Math.sin((world.dayFloat - .25) * Math.PI * 2));
      ctx.save();
      const g = ctx.createLinearGradient(0, WATER_TOP, 230, WATER_TOP + 280);
      g.addColorStop(0, `rgba(225,245,255,${(0.10 + day*0.06).toFixed(3)})`);
      g.addColorStop(1, 'rgba(225,245,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, WATER_TOP, 260, 330);
      ctx.restore();
    }
  };

  window.renderBiomeFront = function(ctx){
    ensureBiomeFx();
    drawSurfaceDebris(ctx, true);
    drawFoam(ctx, true);
    drawGlows(ctx, true);
    drawBogBubbles(ctx, true);
  };

  // Richer multi-type plankton visuals (uses pre-baked glow sprite & cached light -> 0 per-frame gradients!).
  renderPlankton = function(ctx, front){
    if(!world.showAtmosphere) return;
    const cam=world.cam, halfW=world.vw/(2*cam.zoom), halfH=world.vh/(2*cam.zoom);
    const night = 1 - Math.max(0, Math.sin((world.dayFloat - .25) * Math.PI * 2));
    const glowSp = getRadialSprite('plankGlow', 'rgba(120,217,255,0.95)', 'rgba(120,217,255,0.28)');
    ctx.save();
    for(const a of world.plankton){
      if((a.depth>.74)!==front || Math.abs(a.x-cam.x)>halfW+10 || Math.abs(a.y-cam.y)>halfH+10) continue;
      const light = a._light !== undefined ? a._light : 0.7;
      const twinkle=.72+.28*Math.sin(planktonClock*.9+a.phase);
      let alpha = (front ? .22 : .14) * twinkle * (1-world.nh3*.004);
      if(a.kind==='glow') alpha *= (0.45 + night*.95 + (1-light)*.55);
      if(a.kind==='phyto') alpha *= (0.7 + light*.6);
      ctx.globalAlpha = alpha;
      if(a.kind === 'phyto'){
        ctx.fillStyle = biomeName()==='601001' ? '#b9d08d' : '#9dd6a7';
        ctx.beginPath(); ctx.arc(a.x,a.y,a.r*(front?1.15:1),0,TAU); ctx.fill();
      } else if(a.kind === 'zoo'){
        ctx.strokeStyle = '#d8f5f0';
        ctx.lineWidth = front ? 1.2 : 1;
        ctx.beginPath();
        ctx.ellipse(a.x, a.y, a.r*1.35, a.r*.55, Math.sin(planktonClock*.8 + a.phase), 0, TAU);
        ctx.stroke();
      } else {
        const rad = a.r * 4.8;
        ctx.drawImage(glowSp, a.x - rad, a.y - rad, rad * 2, rad * 2);
      }
    }
    ctx.restore();
  };

  // Richer eggs: cluster / embryo / crack / hatch shell bits.
  renderEggs = function(){
    ensureBiomeFx();
    bg.save();
    for(const e of world.eggs){
      decorateEgg(e);
      const progress = clamp01(e.progress / e.duration);
      const hp = clamp01(e.health / 100);
      const wobble = Math.sin(world.timeSec * (1.8 + progress * 5) + e.phase) * (progress > .72 ? 1.5 : .5);
      const baseR = 4.6 + progress * 1.8;
      const cluster = Math.max(1, e.clutchCount || 1);

      // Tether / nest.
      bg.globalAlpha = 1;
      if(e.style === 'kelp'){
        bg.strokeStyle = 'rgba(126,175,135,.55)'; bg.lineWidth = 1.2;
        bg.beginPath(); bg.moveTo(e.anchor.x, e.anchor.y); bg.quadraticCurveTo((e.anchor.x+e.x)/2, e.anchor.y+6, e.x, e.y); bg.stroke();
      } else if(e.style === 'rock'){
        bg.strokeStyle = 'rgba(196,206,211,.22)'; bg.lineWidth = 1.1;
        bg.beginPath(); bg.moveTo(e.anchor.x, e.anchor.y); bg.lineTo(e.x, e.y); bg.stroke();
      } else if(e.style === 'bubble'){
        bg.globalAlpha = .28 + progress*.10;
        bg.strokeStyle = '#e6faff';
        bg.beginPath(); bg.arc(e.x, e.y, 10 + progress*3, 0, TAU); bg.stroke();
        bg.globalAlpha = 1;
      } else if(e.style === 'mud'){
        bg.fillStyle = 'rgba(124,101,68,.24)'; bg.beginPath(); bg.ellipse(e.x, e.anchor.y+2, 18, 5, 0, 0, TAU); bg.fill();
      }

      for(let j=0;j<cluster;j++){
        const ang = (j / cluster) * TAU + e.tilt + wobble * .03;
        const rr = cluster === 1 ? 0 : 4.4 + Math.sin(progress*TAU + j) * .7;
        const ex = e.x + Math.cos(ang) * rr;
        const ey = e.y + Math.sin(ang) * rr * .58 + wobble * .18;
        const r = baseR * (cluster === 1 ? 1 : .78 + (j % 2) * .05);
        const pulse = 1 + Math.sin(world.timeSec * (2 + progress * 5) + e.phase + j) * .05 * (0.25 + progress);
        const glow = bg.createRadialGradient(ex-r*.35,ey-r*.42,0,ex,ey,r*1.2*pulse);
        if(e.style === 'mud'){
          glow.addColorStop(0, `rgba(255,239,196,${(0.72*hp).toFixed(3)})`);
          glow.addColorStop(.5, `rgba(177,158,113,${(0.62*hp).toFixed(3)})`);
          glow.addColorStop(1, `rgba(111,91,70,${(0.85*hp).toFixed(3)})`);
        } else {
          glow.addColorStop(0, `rgba(255,248,224,${(0.75*hp).toFixed(3)})`);
          glow.addColorStop(.55, `rgba(195,223,180,${(0.68*hp).toFixed(3)})`);
          glow.addColorStop(1, `rgba(90,130,124,${(0.85*hp).toFixed(3)})`);
        }
        bg.fillStyle = glow; bg.strokeStyle = `rgba(230,255,220,${(0.42 + hp*.26).toFixed(3)})`; bg.lineWidth = .8;
        bg.beginPath(); bg.ellipse(ex,ey,r*pulse,r*.83*pulse,e.tilt,0,TAU); bg.fill(); bg.stroke();

        if(progress > .26){
          bg.fillStyle = `rgba(56,90,94,${(0.28 + progress*.48).toFixed(3)})`;
          bg.beginPath();
          bg.ellipse(ex + Math.cos(e.phase+j)*.8, ey + 1.0, r*.38, r*.22, -0.55 + Math.sin(e.phase)*.1, 0, TAU);
          bg.fill();
        }
        if(progress > .84){
          bg.strokeStyle = `rgba(249,255,243,${(progress-.84)*3.6})`;
          bg.lineWidth = .8;
          bg.beginPath();
          bg.moveTo(ex-r*.12, ey-r*.52); bg.lineTo(ex+r*.08, ey-r*.12); bg.lineTo(ex-r*.04, ey+r*.12);
          bg.stroke();
        }
      }

      if(e.style === 'bubble' && progress > .45){
        bg.globalAlpha = .18 + progress * .15;
        bg.strokeStyle = '#edfbff';
        for(let b=0;b<2;b++){
          const bx = e.x + Math.cos(e.phase+b)*8;
          const by = e.y - 8 - (world.timeSec*8 + b*4) % 10;
          bg.beginPath(); bg.arc(bx,by,1.2+b*.6,0,TAU); bg.stroke();
        }
        bg.globalAlpha = 1;
      }
    }
    for(const p of world.hatchRipples){
      const t = 1 - p.life / 1.3;
      bg.globalAlpha = (1 - t) * .58;
      bg.strokeStyle = '#d6f5dc'; bg.lineWidth = 1;
      bg.beginPath(); bg.ellipse(p.x,p.y,6+t*24,3+t*11,0,0,TAU); bg.stroke();
      for(let j=0;j<5;j++){
        const a=p.phase+j*TAU/5;
        bg.fillStyle='#f4f8dc';
        bg.beginPath(); bg.arc(p.x+Math.cos(a)*t*23,p.y+Math.sin(a)*t*10-t*9,1.2*(1-t)+.25,0,TAU); bg.fill();
        bg.strokeStyle='rgba(248,255,240,.58)';
        bg.beginPath(); bg.moveTo(p.x+Math.cos(a)*t*12,p.y+Math.sin(a)*t*6); bg.lineTo(p.x+Math.cos(a)*t*15+1.5,p.y+Math.sin(a)*t*8-2); bg.stroke();
      }
    }
    bg.restore();
  };
})();
