'use strict';
// Small reusable radial sprites, independent of camera transform.
const glowCache=new Map();
function cachedGlow(ctx,key,x,y,r,stops,inner=0){
  let img=glowCache.get(key);if(!img){img=document.createElement('canvas');img.width=img.height=128;const c=img.getContext('2d');const g=c.createRadialGradient(64,64,64*inner,64,64,64);for(const [at,color] of stops)g.addColorStop(at,color);c.fillStyle=g;c.beginPath();c.arc(64,64,64,0,Math.PI*2);c.fill();if(glowCache.size>=32)glowCache.delete(glowCache.keys().next().value);glowCache.set(key,img);}ctx.drawImage(img,x-r,y-r,r*2,r*2);
}
const intentBadgeCache=new Map();
function getIntentBadge(sym){
  let c=intentBadgeCache.get(sym);
  if(!c){c=document.createElement('canvas');c.width=c.height=36;const g=c.getContext('2d');g.fillStyle='rgba(5,15,29,.72)';g.beginPath();g.arc(18,18,14,0,Math.PI*2);g.fill();g.font='16px system-ui, sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff';g.fillText(sym,18,19);intentBadgeCache.set(sym,c);}
  return c;
}
let eggSprite=null;
function getEggSprite(){if(!eggSprite){eggSprite=document.createElement('canvas');eggSprite.width=eggSprite.height=64;const c=eggSprite.getContext('2d'),g=c.createRadialGradient(22,20,0,32,32,30);g.addColorStop(0,'#fff7d3');g.addColorStop(.52,'#b9d8aa');g.addColorStop(1,'#608d83');c.fillStyle=g;c.strokeStyle='rgba(230,255,220,.66)';c.lineWidth=3;c.beginPath();c.ellipse(32,32,29,25,0,0,Math.PI*2);c.fill();c.stroke();}return eggSprite;}

let FOOD_IMGS = null;
function getFoodSprite(type, variant) {
  if (!FOOD_IMGS && typeof window !== 'undefined' && window.FOOD_BUNDLE && typeof Image === 'function') {
    FOOD_IMGS = {};
    for (const [k, urls] of Object.entries(window.FOOD_BUNDLE)) {
      FOOD_IMGS[k] = urls.map(src => { const im = new Image(); im.src = src; return im; });
    }
  }
  const list = FOOD_IMGS && FOOD_IMGS[type];
  if (!list || !list.length) return null;
  const img = list[(variant || 0) % list.length];
  return (img && img.complete && img.naturalWidth > 0) ? img : null;
}

// Conservative world-space culling: never changes simulation or hit testing.
const renderView = { left:0, right:0, top:0, bottom:0 };
function updateRenderView() {
  const {x, y, zoom} = world.cam;
  const halfW = world.vw / (2 * zoom), halfH = world.vh / (2 * zoom);
  renderView.left = x - halfW;
  renderView.right = x + halfW;
  renderView.top = y - halfH;
  renderView.bottom = y + halfH;
}
function renderIntersects(x, y, w, h, pad = 0) {
  return x + w + pad >= renderView.left && x - pad <= renderView.right &&
    y + h + pad >= renderView.top && y - pad <= renderView.bottom;
}
function fishVisible(f) {
  const pad = fishSize(f) * 2 + 80; // match the previous Spine guard band
  return renderIntersects(f.x, f.y, 0, 0, pad);
}

function applyCamera2D(ctx) {
  const cam = world.cam;
  ctx.translate(world.vw * 0.5, world.vh * 0.5);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
}

function renderBackground() {
  updateRenderView();
  const w = world.w, h = world.h;
  const floorY = h - SAND_H;
  const sky=window.Tides?.weather();
  const daySin = Math.max(0, Math.sin((world.dayFloat - 0.25) * Math.PI * 2))*(sky?.light??1);
  const murky = world.nh3 / 100;

  const dpr = world.dpr2d || world.dpr || 1;
  bg.setTransform(dpr, 0, 0, dpr, 0, 0);
  bg.fillStyle = '#04101f';
  bg.fillRect(0, 0, world.vw, world.vh);

  bg.save();
  applyCamera2D(bg);

  // Clip strictly to world bounds (0..w, 0..h) so HD artwork never bleeds outside when zoomed out
  bg.save();
  bg.beginPath();
  bg.rect(0, 0, w, h);
  bg.clip();

  // 1. Draw HD HappyFish Background image across the 2600x1460 (16:9) world
  const bgImg = world.bgImages[world.bgId] || world.bgImages['201014'] || Object.values(world.bgImages)[0];
  if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
    const iw = bgImg.naturalWidth, ih = bgImg.naturalHeight;
    const scale = Math.max(w / iw, h / ih);
    const dw = iw * scale, dh = ih * scale;
    const dx = (w - dw) * 0.5, dy = (h - dh) * 0.5;
    bg.drawImage(bgImg, dx, dy, dw, dh);
  } else {
    const wg = bg.createLinearGradient(0, 0, 0, h);
    wg.addColorStop(0, '#0c3559');
    wg.addColorStop(1, '#041426');
    bg.fillStyle = wg;
    bg.fillRect(0, 0, w, h);
  }

  // 2. Vertical ocean depth gradient (sunlit surface -> midwater -> deep abyss)
  const depthG = bg.createLinearGradient(0, WATER_TOP, 0, h);
  depthG.addColorStop(0, 'rgba(56, 189, 248, 0.05)');
  depthG.addColorStop(0.45, 'rgba(6, 22, 46, 0.08)');
  depthG.addColorStop(1, 'rgba(2, 8, 22, 0.36)');
  bg.fillStyle = depthG;
  bg.fillRect(0, WATER_TOP, w, h - WATER_TOP);

  // 3. Dynamic Day/Night + NH3 Murkiness + Algal Bloom / Heatwave atmosphere overlay
  const nightAlpha = (1 - daySin) * 0.44;
  if (nightAlpha > 0.02) {
    bg.fillStyle = `rgba(3, 10, 26, ${nightAlpha.toFixed(3)})`;
    bg.fillRect(0, 0, w, h);
  }
  if (murky > 0.08) {
    bg.fillStyle = `rgba(74, 88, 28, ${(murky * 0.42).toFixed(3)})`;
    bg.fillRect(0, WATER_TOP, w, h - WATER_TOP);
  }
  if (world.disaster.active === 'algalBloom') {
    bg.fillStyle = 'rgba(16, 110, 48, 0.30)';
    bg.fillRect(0, WATER_TOP, w, h - WATER_TOP);
  } else if (world.disaster.active === 'heatwave') {
    bg.fillStyle = 'rgba(220, 72, 24, 0.14)';
    bg.fillRect(0, 0, w, h);
  }

  if(sky&&sky.tint!=='transparent'){bg.fillStyle=sky.tint;bg.fillRect(0,0,w,h);}
  if(sky?.name==='Đêm trăng sáng'&&daySin<.15){bg.fillStyle='rgba(102,132,219,.10)';bg.fillRect(0,0,w,h);}
  window.LivingSurface?.drawSky(bg);
  // 4. Soft fading sunbeams penetrating from surface into midwater
  if (daySin > 0.15) {
    bg.save();
    const beamEnd = WATER_TOP + (floorY - WATER_TOP) * 0.72;
    const beamGrad = bg.createLinearGradient(0, WATER_TOP, 0, beamEnd);
    beamGrad.addColorStop(0, `rgba(224, 242, 254, ${(0.12 * daySin * (1 - murky * 0.5)).toFixed(3)})`);
    beamGrad.addColorStop(1, 'rgba(224, 242, 254, 0)');
    bg.fillStyle = beamGrad;
    for (let i = 0; i < 8; i++) {
      const bx = w * (0.06 + i * 0.125) + Math.sin(world.timeSec * 0.4 + i) * 28;
      bg.beginPath();
      bg.moveTo(bx, WATER_TOP);
      bg.lineTo(bx + 90, WATER_TOP);
      bg.lineTo(bx + 210, beamEnd);
      bg.lineTo(bx + 50, beamEnd);
      bg.closePath();
      bg.fill();
    }
    bg.restore();
  }

  window.LivingSeasons?.draw(bg);
  window.renderBiomeBack?.(bg);

  // 4. Animated water surface wave across wide world
  if(window.LivingSurface)LivingSurface.drawWaterline(bg);else {
  bg.strokeStyle = 'rgba(186, 230, 253, 0.36)';
  bg.lineWidth = 2;
  bg.beginPath();
  for (let x = 0; x <= w; x += 24) {
    const y = WATER_TOP + Math.sin(x * 0.02 + world.timeSec * 2.2) * 3.5;
    if (x === 0) bg.moveTo(x, y); else bg.lineTo(x, y);
  }
  bg.stroke();
  }

  renderSandShadows();
  renderTerrainBack();
  window.renderEventsBack?.(bg);
  renderPlankton(bg,false);
  renderDailyFood(bg);
  renderEggs();

  // Air stone nozzles (left & right-center on wide tank) + rising bubbles
  if (window.Aeration) Aeration.render(bg);
  else {bg.fillStyle='rgba(100,116,139,.78)';for(const ax of [120,1320])bg.fillRect(ax-10,floorY-4,20,8);}

  bg.strokeStyle = 'rgba(224, 242, 254, 0.78)';
  bg.lineWidth = 1.3;
  for (const b of world.bubbles) {
    if (!renderIntersects(b.x, b.y, 0, 0, b.r + 2)) continue;
    bg.beginPath();
    bg.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    bg.strokeStyle=b.color||'rgba(224,242,254,.78)';bg.stroke();
  }

  // Fishbone Corpses on bottom
  for (const c of world.corpses) {
    if (!renderIntersects(c.x, c.y, 0, 0, 22)) continue;
    bg.save();
    bg.translate(c.x, c.y);
    bg.globalAlpha = Math.max(0.3, c.mass / c.maxMass);
    bg.strokeStyle = '#e2e8f0';
    bg.lineWidth = 1.8;
    bg.beginPath();
    bg.moveTo(-12, 0); bg.lineTo(10, 0);
    for (const rx of [-6, -2, 2, 6]) { bg.moveTo(rx, -4); bg.lineTo(rx, 4); }
    bg.moveTo(10, 0); bg.lineTo(15, -5); bg.moveTo(10, 0); bg.lineTo(15, 5);
    bg.stroke();
    bg.fillStyle = '#e2e8f0';
    bg.beginPath(); bg.arc(-13, 0, 3.8, 0, Math.PI * 2); bg.fill();
    bg.restore();
  }

  // Food pellets & meat chunks (persist indefinitely; only emit a local greenish murk patch after 90s+)
  for (const p of world.pellets) {
    if (!renderIntersects(p.x, p.y, 0, 0, Math.max(36, (p.r || 6) * 4.2 + 2))) continue;
    const stale = (p.age || 0) >= 90 ? clamp(((p.age || 0) - 90) / 110, 0.18, 0.65) : 0;
    const spr = getFoodSprite(p.type || 'pellet', p.variant || 0);
    bg.save();
    if (stale > 0) {
      const mr = (p.r || 6) * 4.2;
      const mg = bg.createRadialGradient(p.x, p.y, 2, p.x, p.y, mr);
      mg.addColorStop(0, `rgba(101, 163, 13, ${(stale * 0.44).toFixed(2)})`);
      mg.addColorStop(1, 'rgba(101, 163, 13, 0)');
      bg.fillStyle = mg;
      bg.beginPath();
      bg.arc(p.x, p.y, mr, 0, Math.PI * 2);
      bg.fill();
    }
    if (p.onFloor) {
      bg.fillStyle = 'rgba(2, 10, 20, 0.28)';
      bg.beginPath();
      const sw = p.type === 'meat' ? 11 : 6.5;
      bg.ellipse(p.x, p.y + (p.r || 6) * 0.72, sw, sw * 0.36, 0, 0, Math.PI * 2);
      bg.fill();
    }
    if (spr) {
      const sz = p.type === 'meat' ? 24 : (p.type === 'insect' ? 17 : 15);
      const dw = sz;
      const dh = sz * (spr.naturalHeight / Math.max(1, spr.naturalWidth));
      bg.translate(p.x, p.y);
      bg.rotate(p.rot || 0);
      bg.drawImage(spr, -dw * 0.5, -dh * 0.5, dw, dh);
    } else {
      bg.fillStyle = p.type === 'meat' ? '#fb7185' : (p.type === 'insect' ? '#bef264' : '#fbbf24');
      bg.beginPath();
      bg.arc(p.x, p.y, p.type === 'meat' ? 7 : 4.5, 0, Math.PI * 2);
      bg.fill();
    }
    bg.restore();
  }

  bg.restore(); // end world clip
  bg.strokeStyle = 'rgba(125, 211, 252, 0.24)';
  bg.lineWidth = 2;
  bg.strokeRect(1, 1, w - 2, h - 2);
  bg.restore();
}

function renderSpineWebGL() {
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  const dpr = world.dpr || 1;
  renderer.camera.position.x = world.cam.x;
  renderer.camera.position.y = -world.cam.y;
  renderer.camera.zoom = 1 / (world.cam.zoom * dpr);
  renderer.begin();
  for (const f of world.fishes) {
    if (!fishVisible(f)) continue;
    // Animation advances in AI. Compute the final bone matrices only for a
    // skeleton about to be drawn, once even if 5x ran two simulation steps.
    if (f._hfWorldPoseDirty) {
      f.skel.updateWorldTransform();
      f._hfWorldPoseDirty = false;
    }
    renderer.drawSkeleton(f.skel, false);
  }
  window.renderEventsSpine?.();
  renderer.end();
}

function renderOverlayFX() {
  const dpr = world.dpr2d || world.dpr || 1;
  fx.setTransform(dpr, 0, 0, dpr, 0, 0);
  fx.clearRect(0, 0, world.vw, world.vh);

  // Subtle impact screen shake
  if (world.shake > 0.1) {
    const sx = (Math.random() - 0.5) * world.shake * 2;
    const sy = (Math.random() - 0.5) * world.shake * 2;
    bgCanvas.style.transform = glCanvas.style.transform = fxCanvas.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
  } else if (bgCanvas.style.transform) {
    bgCanvas.style.transform = glCanvas.style.transform = fxCanvas.style.transform = '';
  }

  fx.save();
  applyCamera2D(fx);

  renderTerrainFront();
  window.LivingTerrain?.overlay(fx);
  window.LivingSurface?.drawFX(fx);
  window.renderBiomeFront?.(fx);
  renderPlankton(fx,true);

  // Shockwaves
  for (const s of world.shockwaves) {
    if (!Number.isFinite(s.r) || s.r <= 0 || !renderIntersects(s.x, s.y, 0, 0, s.r + 5)) continue;
    const alpha = clamp(s.life / Math.max(0.01, s.maxLife), 0, 1);
    fx.save();
    fx.globalAlpha = alpha;
    fx.strokeStyle = s.color;
    fx.lineWidth = 2.5 * alpha + 0.8;
    fx.beginPath();
    fx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    fx.stroke();
    fx.restore();
  }

  // Particles (blood, scales, bubbles)
  for (const pt of world.particles) {
    if (!renderIntersects(pt.x, pt.y, 0, 0, pt.r + 2)) continue;
    const alpha = Math.max(0, Math.min(1, pt.life / 0.35));
    fx.save();
    fx.globalAlpha = alpha;
    if (pt.kind === 'bubble') {
      fx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
      fx.lineWidth = 1.2;
      fx.beginPath(); fx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); fx.stroke();
    } else if(pt.kind==='reefLeaf'){
      fx.translate(pt.x,pt.y);fx.rotate(pt.life*4);fx.fillStyle='#81b854';fx.beginPath();fx.ellipse(0,0,pt.r,pt.r*.45,0,0,Math.PI*2);fx.fill();
    } else {
      fx.fillStyle = pt.kind === 'blood' ? '#f43f5e' : '#fef08a';
      fx.beginPath(); fx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); fx.fill();
    }
    fx.restore();
  }

  // Floating Happy Fish gem/treasure drops (click to collect or auto-collected by helper fish)
  if (Array.isArray(world.treasures) && world.treasures.length) {
    if (!window._treasureImgs) window._treasureImgs = {};
    for (const tr of world.treasures) {
      if (!renderIntersects(tr.x, tr.y, 0, 0, 48)) continue;
      const def = window.getTreasureDef?.(tr.id) || window.TREASURE_DEFS?.[tr.id] || window.TREASURE_DEFS?.shell;
      if (!def) continue;
      let img = window._treasureImgs[def.id];
      if (!img) { img = new Image(); img.src = def.icon; window._treasureImgs[def.id] = img; }
      const bob = Math.sin(world.timeSec * 3.4 + tr.phase) * 5;
      const pulse = 0.82 + Math.sin(world.timeSec * 5.2 + tr.phase) * 0.18;
      const fade = tr.life < 8 ? Math.max(0.25, tr.life / 8) : 1;
      const tx = tr.x, ty = tr.y + bob;
      fx.save();
      fx.globalAlpha = fade;
      const glowCol = def.glow || '#fde047';
      cachedGlow(fx, 'tr:' + glowCol, tx, ty, 28 * pulse, [[0, glowCol + 'aa'], [0.55, glowCol + '33'], [1, glowCol + '00']], 0.1);
      if (img.complete && img.naturalWidth > 0) {
        const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
        const h = 30, w = h * aspect;
        fx.drawImage(img, tx - w * 0.5, ty - h * 0.5, w, h);
      } else {
        fx.fillStyle = def.glow;
        fx.beginPath(); fx.arc(tx, ty, 10, 0, Math.PI * 2); fx.fill();
      }
      // Subtle sparkle star
      const spA = Math.max(0, Math.sin(world.timeSec * 6.5 + tr.phase * 2));
      if (spA > 0.3) {
        fx.fillStyle = '#ffffff';
        fx.globalAlpha = fade * spA * 0.9;
        fx.beginPath(); fx.arc(tx + 9, ty - 9, 2.4, 0, Math.PI * 2); fx.fill();
      }
      fx.restore();
    }
  }

  // Bite fang arcs / chomp slash
  for (const b of world.biteEffects) {
    const t = 1 - Math.max(0, b.life / b.maxLife);
    const alpha = Math.max(0, 1 - t);
    const jawGap = (1 - Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.5)) * 16;
    fx.save();
    fx.translate(b.x, b.y);
    fx.rotate(b.ang);
    fx.scale(b.scale, b.scale);
    fx.globalAlpha = alpha;
    fx.strokeStyle = b.isKill ? '#ff4d6d' : '#ffffff';
    fx.lineWidth = b.isKill ? 4 : 3;
    fx.lineCap = 'round';
    fx.beginPath();
    fx.arc(-6, 0, 22, -0.75, 0.75);
    fx.stroke();
    fx.fillStyle = '#fff';
    for (const side of [-1, 1]) {
      const jy = side * (4 + jawGap);
      fx.beginPath();
      fx.moveTo(-10, jy);
      fx.lineTo(-4, jy - side * 7);
      fx.lineTo(2, jy);
      fx.lineTo(8, jy - side * 8);
      fx.lineTo(14, jy);
      fx.closePath();
      fx.fill();
    }
    fx.restore();
  }

  // Selected fish highlight ring, ich white spots, clean intent icons & HP bars
  const quietUi = world.zenMode || world.live?.active;
  for (const f of world.fishes) {
    if (!fishVisible(f)) continue;
    if (f.ichTimer > 0) {
      fx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      for (let d = 0; d < 6; d++) {
        const ox = Math.sin(d * 2.1 + f.uid) * 16 * f.growth;
        const oy = Math.cos(d * 1.7 + world.timeSec * 2) * 8 * f.growth;
        fx.beginPath();
        fx.arc(f.x + ox, f.y + oy, 2.2, 0, Math.PI * 2);
        fx.fill();
      }
    }
    const isSel = f.uid === world.selectedUid;
    const headY = f.y - Math.max(20, f.sp.spineJson.skeleton.height * fishScale(f) * .53);
    // Reduce noisy '!' spam on schooling prey unless selected or alarmLeader
    const showIcon = !quietUi && world.showIntent && INTENT[f.intent] && (f.intent !== 'flee' || isSel || hasTrait(f, 'alarmLeader'));
    if (showIcon && (isSel || (!f.hiddenInCave && !f.hiddenInKelp))) {
      const iy = Math.max(WATER_TOP + 12, headY - 16);
      const badge = getIntentBadge(INTENT[f.intent]);
      fx.drawImage(badge, f.x - 13, iy - 13, 26, 26);
    }
    if (!quietUi && (isSel || (world.showIntent && (f.hp < f.maxHp * 0.7 || f.isFrenzy)))) {
      const bw = 38;
      const bx = f.x - bw / 2;
      const by = Math.max(WATER_TOP + 18, headY);
      fx.fillStyle = 'rgba(0,0,0,0.65)';
      fx.fillRect(bx, by, bw, 5);
      fx.fillStyle = f.hp / f.maxHp > 0.45 ? '#10b981' : '#f43f5e';
      fx.fillRect(bx, by, bw * Math.max(0, f.hp / f.maxHp), 5);
    }
    if (isSel && !quietUi) {
      fx.strokeStyle = world.cam.followUid === f.uid ? '#fbbf24' : '#38bdf8';
      fx.lineWidth = 2;
      fx.setLineDash([5, 4]);
      fx.beginPath();
      fx.arc(f.x, f.y, fishSize(f) * .48, 0, Math.PI * 2);
      fx.stroke();
      fx.setLineDash([]);
    }
    if ((f.customNamed || f.favorite) && !quietUi && (!f.hiddenInCave || isSel)) {
      const ny = Math.max(WATER_TOP + 12, headY - (showIcon ? 32 : 12));
      const label = (f.favorite ? '⭐ ' : '') + (f.customNamed ? f.name : '');
      fx.save();
      fx.font = 'bold 11px system-ui, sans-serif';
      fx.textAlign = 'center';
      if (f.customNamed) {
        const tw = fx.measureText(label).width;
        fx.fillStyle = isSel ? 'rgba(14, 58, 86, 0.85)' : 'rgba(8, 22, 34, 0.72)';
        fx.beginPath(); fx.roundRect(f.x - tw * 0.5 - 6, ny - 10, tw + 12, 16, 6); fx.fill();
      }
      fx.fillStyle = f.favorite || isSel ? '#fde047' : '#e0f2fe';
      fx.fillText(label.trim(), f.x, ny + 2);
      fx.restore();
    }
  }

  window.renderLiveOverlay?.();
  window.LivingWorld?.aura(fx);
  window.EcoCrew?.render?.(fx);
  window.renderEventsFront?.(fx);
  window.renderArenaDuel?.(fx);

  // Floating popups with crisp dark outline
  fx.font = 'bold 13px system-ui, sans-serif';
  fx.textAlign = 'center';
  for (const p of world.popups) {
    fx.globalAlpha = Math.min(1, p.life);
    fx.lineWidth = 3;
    fx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
    fx.strokeText(p.text, p.x, p.y);
    fx.fillStyle = p.color;
    fx.fillText(p.text, p.x, p.y);
  }
  fx.globalAlpha = 1;
  if (world.terrainDebug) renderTerrainDebug();
  fx.restore();
  window.renderEventsScreen?.(fx);

  renderMinimap();
}

let lastMinimapPaint = -Infinity;
function renderMinimap(now = performance.now()) {
  // The map is informational; a 15 Hz redraw is enough even at 120 Hz RAF.
  // Zen hides the map; reset so it repaints immediately when leaving zen.
  if (world.zenMode) { lastMinimapPaint = -Infinity; return; }
  if (now - lastMinimapPaint < 1000 / 15) return;
  const mc = document.getElementById('minimapCanvas');
  if (!mc) return;
  lastMinimapPaint = now;
  const ctx = mc.getContext('2d');
  const mw = mc.width, mh = mc.height;
  const sx = mw / world.w, sy = mh / world.h;

  ctx.clearRect(0, 0, mw, mh);
  const mg = ctx.createLinearGradient(0, 0, 0, mh);
  mg.addColorStop(0, 'rgba(10, 34, 62, 0.92)');
  mg.addColorStop(0.55, 'rgba(6, 20, 40, 0.94)');
  mg.addColorStop(1, 'rgba(3, 10, 22, 0.96)');
  ctx.fillStyle = mg;
  ctx.fillRect(0, 0, mw, mh);

  // Waterline
  ctx.strokeStyle = 'rgba(125,211,252,0.42)';
  ctx.beginPath(); ctx.moveTo(0, WATER_TOP * sy); ctx.lineTo(mw, WATER_TOP * sy); ctx.stroke();

  // Ledges, Kelps & Caves
  ctx.fillStyle = 'rgba(148, 163, 184, 0.38)';
  for (const o of world.terrain) {
    if (o.type === 'ledge'||o.livingId) ctx.fillRect(o.x * sx, (o.y + o.h * 0.4) * sy, Math.max(4, o.w * sx), Math.max(2, o.h * 0.35 * sy));
  }
  for (const k of world.kelps) {
    const kh = (k.height * k.hp / 100) * sy;
    ctx.fillStyle=window.Reef&&!Reef.isPlant(k)?(Reef.defs[k.reefType]?.kind==='coral'?'rgba(247,152,151,.7)':'rgba(185,157,244,.7)'):'rgba(22,163,74,.48)';
    ctx.fillRect(k.x * sx - 2, k.y * sy - kh, 4, kh);
  }
  ctx.fillStyle = 'rgba(148, 163, 184, 0.5)';
  for (const c of world.caves) {
    ctx.beginPath(); ctx.arc(c.x * sx, c.y * sy, Math.max(3, c.r * sx), 0, Math.PI * 2); ctx.fill();
  }

  // Fish dots colored by group
  const dotCol = { predator: '#f43f5e', fighter: '#f59e0b', prey: '#10b981', bottom: '#38bdf8', support: '#a78bfa' };
  for (const f of world.fishes) {
    ctx.fillStyle = f.uid === world.selectedUid ? '#ffffff' : (dotCol[f.p.group] || '#fff');
    ctx.beginPath();
    ctx.arc(f.x * sx, f.y * sy, f.p.group === 'predator' ? 3.2 : 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Current viewport box
  const halfW = (world.vw * 0.5) / world.cam.zoom;
  const halfH = (world.vh * 0.5) / world.cam.zoom;
  const vx = (world.cam.x - halfW) * sx;
  const vy = (world.cam.y - halfH) * sy;
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(vx, vy, halfW * 2 * sx, halfH * 2 * sy);
}

// Terrain depth and debug overlay
function drawTerrainSprite(ctx, o, alpha = 1) {
  if(o.type==='bank'&&window.LivingSurface){LivingSurface.bankDraw(ctx,o);return;}
  if(o.livingId){window.LivingTerrain?.draw(ctx,o,alpha);return;}
  const img = TERRAIN_IMAGES[o.type];
  if (!img?.complete || !img.naturalWidth) return;
  ctx.save(); ctx.globalAlpha = alpha; ctx.drawImage(img, o.x, o.y, o.w, o.h); ctx.restore();
}
function drawKelp(ctx, k, alpha) {
  window.Reef?.draw(ctx, k, alpha);
}
function renderTerrainBack() {
  for (const c of world.caves) {
    if (!renderIntersects(c.x, c.y, 0, 0, c.r * 1.25)) continue;
    cachedGlow(bg,'cave',c.x,c.y,c.r*1.25,[[0,'rgba(0,9,23,.78)'],[1,'rgba(0,9,23,0)']]);
  }
  for (const o of world.terrain) if (!o.front && renderIntersects(o.x, o.y, o.w, o.h, 60)) drawTerrainSprite(bg, o);
  for (const k of world.kelps) drawKelp(bg, k, .30);
}
function renderTerrainFront() {
  const day = Math.max(0, Math.sin((world.dayFloat - .25) * Math.PI * 2));
  const alpha = .78 + .22 * day;
  for (const o of world.terrain) if (o.front && renderIntersects(o.x, o.y, o.w, o.h, 60)) drawTerrainSprite(fx, o, alpha);
  for (const k of world.kelps) drawKelp(fx, k, .90 * alpha);
}
function renderTerrainDebug() {
  fx.save(); fx.font = '12px system-ui'; fx.textAlign = 'left';
  for (const z of world.zones) {
    fx.strokeStyle = '#67e8f9'; fx.fillStyle = '#bff7ff'; fx.setLineDash([5, 5]);
    fx.beginPath(); fx.ellipse(z.x, z.y, z.rx, z.ry, 0, 0, Math.PI * 2); fx.stroke();
    fx.fillText(z.name + ` ${z.temp >= 0 ? '+' : ''}${z.temp}°C / O₂ ${z.o2 >= 0 ? '+' : ''}${z.o2}`, z.x - z.rx * .5, z.y);
    if (z.flowX || z.flowY) {
      for (let i = -1; i <= 1; i++) {
        const x = z.x + i * z.rx * .3, y = z.y + 20;
        fx.beginPath(); fx.moveTo(x, y); fx.lineTo(x + z.flowX * .65, y + z.flowY * .65); fx.stroke();
      }
    }
  }
  fx.setLineDash([]);
  for (const c of world.colliders) {
    fx.strokeStyle = c.maxRadius === null ? '#fb7185' : '#fbbf24';
    fx.fillStyle = c.maxRadius === null ? '#fb718530' : '#fbbf2430';
    fx.fillRect(c.x, c.y, c.w, c.h); fx.strokeRect(c.x, c.y, c.w, c.h);
    fx.fillStyle = '#fff'; fx.fillText(c.label, c.x, c.y - 3);
  }
  for (const c of world.caves) { fx.strokeStyle = '#a7f3d0'; fx.beginPath(); fx.arc(c.x, c.y, c.r, 0, Math.PI * 2); fx.stroke(); }
  fx.restore();
}

// Elegant visual layer, kept separate from Spine and ecological state.
let softShadowSprite=null;
function renderSandShadows(){
  if(!world.showAtmosphere)return;
  if(!softShadowSprite){
    softShadowSprite=document.createElement('canvas');softShadowSprite.width=96;softShadowSprite.height=96;
    const c=softShadowSprite.getContext('2d'), g=c.createRadialGradient(48,48,0,48,48,48);
    g.addColorStop(0,'rgba(1,10,18,.65)');g.addColorStop(.45,'rgba(1,10,18,.36)');g.addColorStop(1,'rgba(1,10,18,0)');c.fillStyle=g;c.fillRect(0,0,96,96);
  }
  const floor=world.h-SAND_H-8;
  if (floor + 100 < renderView.top || floor - 100 > renderView.bottom) return;
  bg.save();
  for(const f of world.fishes){
    if(f.onDryRock)continue;
    const elevation=Math.max(0,floor-f.y), close=Math.exp(-elevation/245), size=fishSize(f);
    if(close<.055)continue;
    const w=size*(1.05+Math.min(1,elevation/450)*.5), h=Math.max(9,size*.19+elevation*.035);
    if (!renderIntersects(f.x-w/2,floor-h*.5,w,h)) continue;
    bg.globalAlpha=(.12+.56*close)*close;bg.drawImage(softShadowSprite,f.x-w/2,floor-h*.5,w,h);
  }
  bg.restore();
}
function renderPlankton(ctx,front){
  if(!world.showAtmosphere)return;
  const cam=world.cam, halfW=world.vw/(2*cam.zoom),halfH=world.vh/(2*cam.zoom);
  ctx.save();ctx.fillStyle=front?'#c8e9dd':'#a8e3e8';
  for(const a of world.plankton){
    if((a.depth>.78)!==front || Math.abs(a.x-cam.x)>halfW+5 || Math.abs(a.y-cam.y)>halfH+5)continue;
    const twinkle=.72+.28*Math.sin(planktonClock*.9+a.phase);
    ctx.globalAlpha=(front?.22:.15)*twinkle*(1-world.nh3*.004);ctx.beginPath();ctx.arc(a.x,a.y,a.r*(front?1.2:1),0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}
function renderEggs(){
  bg.save();
  for(const e of world.eggs){
    if (!renderIntersects(e.x, e.y, 0, 0, 12)) continue;
    const progress=clamp(e.progress/e.duration,0,1),r=6+progress*1.8;
    const pulse=1+Math.sin(world.timeSec*(2+progress*4)+e.phase)*.07*progress;
    bg.globalAlpha=.48+e.health*.0052;
    const rr=r*pulse*1.10;bg.drawImage(getEggSprite(),e.x-rr,e.y-rr,rr*2,rr*2);
    if(progress>.30){bg.fillStyle='#42696a';bg.beginPath();bg.ellipse(e.x+1,e.y+1,r*.42,r*.24,-.6,0,Math.PI*2);bg.fill();}
  }
  for(const p of world.hatchRipples){
    const t=1-p.life/1.3;bg.globalAlpha=(1-t)*.52;bg.strokeStyle='#d6f5dc';bg.lineWidth=1;bg.beginPath();bg.ellipse(p.x,p.y,6+t*24,3+t*11,0,0,Math.PI*2);bg.stroke();
    for(let j=0;j<5;j++){const a=p.phase+j*Math.PI*2/5;bg.fillStyle='#f4f8dc';bg.beginPath();bg.arc(p.x+Math.cos(a)*t*23,p.y+Math.sin(a)*t*10-t*9,1.2*(1-t)+.25,0,Math.PI*2);bg.fill();}
  }
  bg.restore();
}
