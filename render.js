'use strict';
  function renderBackground() {
    const w = world.w, h = world.h;
    const floorY = h - SAND_H;
    // Day/night brightness (0 = midnight, 1 = noon)
    const daySin = Math.max(0, Math.sin((world.dayFloat - 0.25) * Math.PI * 2));
    const murky = world.nh3 / 100;

    // 1. Draw HD HappyFish Background image (cover fit) if loaded
    const bgImg = world.bgImages[world.bgId];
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

    // 2. Dynamic Day/Night + NH3 Murkiness + Algal Bloom / Heatwave atmosphere overlay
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

    // 3. Subtle Sunbeams during daytime
    if (daySin > 0.15) {
      bg.save();
      bg.globalAlpha = 0.075 * daySin * (1 - murky * 0.5);
      bg.fillStyle = '#e0f2fe';
      for (let i = 0; i < 4; i++) {
        const bx = w * (0.16 + i * 0.22) + Math.sin(world.timeSec * 0.4 + i) * 18;
        bg.beginPath();
        bg.moveTo(bx, WATER_TOP);
        bg.lineTo(bx + 70, WATER_TOP);
        bg.lineTo(bx + 150, floorY);
        bg.lineTo(bx + 35, floorY);
        bg.closePath();
        bg.fill();
      }
      bg.restore();
    }

    // 4. Gentle translucent water surface line
    bg.strokeStyle = 'rgba(186, 230, 253, 0.32)';
    bg.lineWidth = 2;
    bg.beginPath();
    for (let x = 0; x <= w; x += 18) {
      const y = WATER_TOP + Math.sin(x * 0.025 + world.timeSec * 2.2) * 3;
      if (x === 0) bg.moveTo(x, y); else bg.lineTo(x, y);
    }
    bg.stroke();

    renderTerrainBack();

    // 8. Air stone nozzle + rising bubbles
    bg.fillStyle = 'rgba(100, 116, 139, 0.75)';
    bg.fillRect(42, floorY - 4, 20, 8);

    bg.strokeStyle = 'rgba(224, 242, 254, 0.78)';
    bg.lineWidth = 1.3;
    for (const b of world.bubbles) {
      bg.beginPath();
      bg.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      bg.stroke();
    }

    // 9. Fishbone Corpses on bottom
    for (const c of world.corpses) {
      bg.save();
      bg.translate(c.x, c.y);
      bg.globalAlpha = Math.max(0.3, c.mass / c.maxMass);
      bg.strokeStyle = '#e2e8f0';
      bg.lineWidth = 1.8;
      bg.beginPath();
      bg.moveTo(-12, 0); bg.lineTo(10, 0); // spine
      for (const rx of [-6, -2, 2, 6]) { bg.moveTo(rx, -4); bg.lineTo(rx, 4); }
      bg.moveTo(10, 0); bg.lineTo(15, -5); bg.moveTo(10, 0); bg.lineTo(15, 5); // tail
      bg.stroke();
      bg.fillStyle = '#e2e8f0';
      bg.beginPath(); bg.arc(-13, 0, 3.8, 0, Math.PI * 2); bg.fill(); // skull
      bg.restore();
    }

    // 10. Food pellets
    for (const p of world.pellets) {
      bg.fillStyle = p.type === 'meat' ? '#fb7185' : (p.type === 'insect' ? '#bef264' : '#fbbf24');
      bg.beginPath();
      bg.arc(p.x, p.y, p.type === 'meat' ? 5 : 3.5, 0, Math.PI * 2);
      bg.fill();
    }
  }

  function renderSpineWebGL() {
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    renderer.begin();
    for (const f of world.fishes) {
      renderer.drawSkeleton(f.skel, false);
    }
    renderer.end();
  }

  function renderOverlayFX() {
    fx.clearRect(0, 0, world.w, world.h);
    renderTerrainFront();

    // Subtle impact screen shake on canvases
    if (world.shake > 0.1) {
      const sx = (Math.random() - 0.5) * world.shake * 2;
      const sy = (Math.random() - 0.5) * world.shake * 2;
      bgCanvas.style.transform = glCanvas.style.transform = fxCanvas.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
    } else if (bgCanvas.style.transform) {
      bgCanvas.style.transform = glCanvas.style.transform = fxCanvas.style.transform = '';
    }

    // Shockwaves
    for (const s of world.shockwaves) {
      const alpha = Math.max(0, s.life / s.maxLife);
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
      const alpha = Math.max(0, Math.min(1, pt.life / 0.35));
      fx.save();
      fx.globalAlpha = alpha;
      if (pt.kind === 'bubble') {
        fx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
        fx.lineWidth = 1.2;
        fx.beginPath(); fx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); fx.stroke();
      } else {
        fx.fillStyle = pt.kind === 'blood' ? '#f43f5e' : '#fef08a';
        fx.beginPath(); fx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); fx.fill();
      }
      fx.restore();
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

      // Crisp fang slash crescent
      fx.strokeStyle = b.isKill ? '#ff4d6d' : '#ffffff';
      fx.lineWidth = b.isKill ? 4 : 3;
      fx.lineCap = 'round';
      fx.beginPath();
      fx.arc(-6, 0, 22, -0.75, 0.75);
      fx.stroke();

      // Upper & lower teeth clamping inward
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

    // Selected fish highlight ring, ich white spots & mini bars
    for (const f of world.fishes) {
      if (f.ichTimer > 0) {
        fx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        for (let d = 0; d < 6; d++) {
          const ox = Math.sin(d * 2.1 + f.uid) * 18 * f.growth;
          const oy = Math.cos(d * 1.7 + world.timeSec * 2) * 9 * f.growth;
          fx.beginPath();
          fx.arc(f.x + ox, f.y + oy, 2.2, 0, Math.PI * 2);
          fx.fill();
        }
      }
      const isSel = f.uid === world.selectedUid;
      const headY=f.y-Math.max(22,f.sp.spineJson.skeleton.height*fishScale(f)*.53);
      if(world.showIntent && INTENT[f.intent]){
        const iy=Math.max(WATER_TOP+12,headY-18);
        fx.fillStyle='rgba(5,15,29,.75)';fx.beginPath();fx.arc(f.x,iy,11,0,Math.PI*2);fx.fill();
        fx.font='13px system-ui, sans-serif';fx.textAlign='center';fx.textBaseline='middle';fx.fillStyle='#fff';fx.fillText(INTENT[f.intent],f.x,iy);fx.textBaseline='alphabetic';
      }
      if (isSel || f.hp < f.maxHp * 0.7 || f.isFrenzy) {
        const bw = 40;
        const bx = f.x - bw / 2;
        const by = Math.max(WATER_TOP+18,headY);
        fx.fillStyle = 'rgba(0,0,0,0.65)';
        fx.fillRect(bx, by, bw, 5);
        fx.fillStyle = f.hp / f.maxHp > 0.45 ? '#10b981' : '#f43f5e';
        fx.fillRect(bx, by, bw * Math.max(0, f.hp / f.maxHp), 5);
      }
      if (isSel) {
        fx.strokeStyle = '#38bdf8';
        fx.lineWidth = 2;
        fx.setLineDash([5, 4]);
        fx.beginPath();
        fx.arc(f.x, f.y, fishSize(f)*.48, 0, Math.PI * 2);
        fx.stroke();
        fx.setLineDash([]);
      }
    }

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
    if(world.terrainDebug) renderTerrainDebug();
  }


// Terrain depth and debug overlay
function drawTerrainSprite(ctx,o,alpha=1){const img=TERRAIN_IMAGES[o.type];if(!img?.complete||!img.naturalWidth)return;ctx.save();ctx.globalAlpha=alpha;ctx.drawImage(img,o.x,o.y,o.w,o.h);ctx.restore();}
function drawKelp(ctx,k,alpha){if(k.hp<3)return;const h=k.height*k.hp/100,w=k.width*(.55+.45*k.hp/100),img=TERRAIN_IMAGES.kelp;if(!img.complete||!img.naturalWidth)return;ctx.save();ctx.globalAlpha=alpha;ctx.translate(k.x,k.y);ctx.transform(1,0,Math.sin(world.timeSec*.8+k.phase)*.065,1,0,0);ctx.drawImage(img,-w/2,-h,w,h);ctx.restore();}
function renderTerrainBack(){for(const c of world.caves){const g=bg.createRadialGradient(c.x,c.y,0,c.x,c.y,c.r*1.25);g.addColorStop(0,'rgba(0,9,23,.78)');g.addColorStop(1,'rgba(0,9,23,0)');bg.fillStyle=g;bg.fillRect(c.x-c.r*1.3,c.y-c.r*1.3,c.r*2.6,c.r*2.6);}for(const o of world.terrain)if(!o.front)drawTerrainSprite(bg,o);for(const k of world.kelps)drawKelp(bg,k,.30);}
function renderTerrainFront(){const day=Math.max(0,Math.sin((world.dayFloat-.25)*Math.PI*2));const alpha=.78+.22*day;for(const o of world.terrain)if(o.front)drawTerrainSprite(fx,o,alpha);for(const k of world.kelps)drawKelp(fx,k,.90*alpha);}
function renderTerrainDebug(){fx.save();fx.font='11px system-ui';fx.textAlign='left';for(const z of world.zones){fx.strokeStyle='#67e8f9';fx.fillStyle='#bff7ff';fx.setLineDash([5,5]);fx.beginPath();fx.ellipse(z.x,z.y,z.rx,z.ry,0,0,Math.PI*2);fx.stroke();fx.fillText(z.name+` ${z.temp>=0?'+':''}${z.temp}°C / O₂ ${z.o2>=0?'+':''}${z.o2}`,z.x-z.rx*.5,z.y);if(z.flowX||z.flowY){for(let i=-1;i<=1;i++){const x=z.x+i*z.rx*.3,y=z.y+20;fx.beginPath();fx.moveTo(x,y);fx.lineTo(x+z.flowX*.65,y+z.flowY*.65);fx.stroke();}}}fx.setLineDash([]);for(const c of world.colliders){fx.strokeStyle=c.maxRadius===null?'#fb7185':'#fbbf24';fx.fillStyle=c.maxRadius===null?'#fb718530':'#fbbf2430';fx.fillRect(c.x,c.y,c.w,c.h);fx.strokeRect(c.x,c.y,c.w,c.h);fx.fillStyle='#fff';fx.fillText(c.label,c.x,c.y-3);}for(const c of world.caves){fx.strokeStyle='#a7f3d0';fx.beginPath();fx.arc(c.x,c.y,c.r,0,Math.PI*2);fx.stroke();}fx.restore();}
