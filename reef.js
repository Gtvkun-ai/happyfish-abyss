'use strict';
// Living reef: all records use the existing persisted kelps array; no separate save store.
(() => {
 const defs={
  soft:{name:'Rong mềm',price:120,w:112,h:175,grow:.68,photo:1.05,clean:1,kind:'plant',desc:'🌿 Trị đói cá ăn rong · mọc nhanh làm bãi thức ăn tự nhiên, giảm tốn cám.'},
  kelp:{name:'Tảo bẹ cao',price:280,w:142,h:285,grow:.40,photo:1.85,clean:1.5,kind:'plant',guard:.15,desc:'🫧 Trị ngạt O₂ bể đông · bơm O₂ mạnh ban ngày & tạo tán núp tầng giữa.'},
  grass:{name:'Cỏ biển',price:160,w:145,h:115,grow:.55,photo:.85,clean:1.55,kind:'plant',nest:.16,wasteFilter:.60,desc:'💩 Trị phân đáy & nấm · hút tan phân quanh rễ, triệt vùng bào tử nấm & ươm cá con.'},
  hard:{name:'San hô cứng',price:1100,w:155,h:180,grow:.18,photo:0,clean:.12,kind:'coral',nest:.24,guard:.32,anchor:.65,desc:'🌀 Trị xoáy nước & Raid · mỏ neo giảm 65% lực hút xoáy & -32% sát thương Boss.'},
  fan:{name:'San hô quạt',price:550,w:170,h:175,grow:.28,photo:0,clean:1.05,kind:'coral',nest:.13,wasteFilter:.50,desc:'💩 Trị nước bẩn & nấm · lọc NH₃ mạnh, tiêu hủy phân quanh rạn & bảo vệ trứng.'},
  glow:{name:'San hô phát quang',price:1800,w:145,h:170,grow:.16,photo:0,clean:.18,kind:'coral',nest:.20,guard:.20,glow:260,desc:'🌙 Trị đêm tối & Boss Màn Đêm · soi sáng vùng đêm (260px), giảm Stress & phá ẩn thân Boss.'},
  rose:{name:'Hải quỳ hồng',price:750,w:140,h:115,grow:.26,photo:0,clean:.12,kind:'anemone',nest:.26,guard:.26,sting:1,desc:'⚡ Trị cá lớn dí cá nhỏ · châm tê đẩy lùi cá săn mồi áp sát, che chở cá nhỏ (-26% dmg).'},
  blue:{name:'Hải quỳ lam',price:1400,w:155,h:125,grow:.22,photo:0,clean:.15,kind:'anemone',nest:.18,guard:.38,sting:1,desc:'⚡ Trị cá dữ cực gắt · châm tê mạnh đuổi cá săn mồi, che chở cá nhỏ (-38% dmg).'},
  duckweed:{name:'Bèo tấm nổi',price:180,w:155,h:105,grow:0,photo:1.15,clean:1.1,kind:'plant',surface:true,guard:.18,nest:.14,drift:9,desc:'☀️ Trị nắng nóng & trống tầng trên · trôi tầng mặt hạ -1.8°C & giấu cá nhỏ.'},
  sargassum:{name:'Tảo nổi Sargassum',price:380,w:205,h:155,grow:0,photo:1.45,clean:1.3,kind:'plant',surface:true,guard:.30,nest:.24,drift:13,desc:'☀️ Trị đợt nóng & săn tầng mặt · hạ -2.6°C dưới tán, rễ sâu che cá đàn (-30% dmg).'}
 };
 const CAP=24, stages=['seed','adult','damaged','wilt'], art={};
 const SURF_ICONS={
  duckweed:'data:image/svg+xml;utf8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="10" fill="#0d2a42"/><g stroke="#86efac" stroke-width="1.6" fill="none" opacity=".7"><path d="M18 22 Q15 36 19 52"/><path d="M26 22 Q29 38 25 56"/><path d="M36 22 Q33 38 37 54"/><path d="M46 22 Q49 36 44 50"/></g><ellipse cx="20" cy="20" rx="11" ry="6" fill="#4ade80"/><ellipse cx="34" cy="18" rx="13" ry="6.5" fill="#22c55e"/><ellipse cx="47" cy="21" rx="10" ry="5.5" fill="#86efac"/></svg>'),
  sargassum:'data:image/svg+xml;utf8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="10" fill="#0d2a42"/><g stroke="#d97706" stroke-width="2" fill="none" opacity=".8"><path d="M16 18 Q12 38 18 58"/><path d="M28 18 Q33 38 27 60"/><path d="M40 18 Q36 40 42 58"/><path d="M50 18 Q54 36 48 54"/></g><ellipse cx="20" cy="18" rx="13" ry="6.5" fill="#84cc16"/><ellipse cx="35" cy="17" rx="15" ry="7" fill="#65a30d"/><ellipse cx="49" cy="19" rx="11" ry="5.5" fill="#a3e635"/><circle cx="25" cy="26" r="2.6" fill="#facc15"/><circle cx="40" cy="30" r="2.6" fill="#facc15"/></svg>')
 };
 for(const [id,d] of Object.entries(defs)){if(d.surface)continue;art[id]={};for(const s of stages){const im=new Image();im.src=`terrain/reef/${id}_${s}.png`;art[id][s]=im;}}
 const def=k=>defs[k?.reefType]||defs.kelp;
 const isPlant=k=>def(k).kind==='plant';
 const isSurface=k=>!!(k?.surface||def(k).surface);
 const surfaceY=d=>(typeof WATER_TOP==='number'?WATER_TOP:48)+10+(d?.h||105);
 const iconUrl=(id,st='adult')=>SURF_ICONS[id]||`terrain/reef/${id||'kelp'}_${st}.png`;
 const stage=k=>k.hp<=18?'wilt':k.reefMature?(k.hp<80?'damaged':'adult'):k.hp>=75?'adult':'seed';
 const height=k=>k.height*k.hp/100;
 const labels={seed:'Đang lớn',adult:'Trưởng thành',damaged:'Hư hại',wilt:'Suy kiệt'};
 const list=()=>world.kelps;
 function normalize(k){if(!k.reefType)k.reefType='kelp';if(typeof k.reefMature!=='boolean')k.reefMature=k.hp>=75;if(isSurface(k)){k.surface=true;k.y=surfaceY(def(k));k.spent=!!k.spent;if(!Number.isFinite(k.driftDir)||!k.driftDir)k.driftDir=(k.phase||0)>Math.PI?-1:1;}return k;}
 function valid(k){return !!k&&(!k.reefType||Object.hasOwn(defs,k.reefType))&&[k.x,k.y,k.nx,k.hp,k.height,k.width,k.phase].every(Number.isFinite)&&k.hp>=0&&k.hp<=100&&k.nx>=0&&k.nx<=1&&k.height>0&&k.height<=600&&k.width>0&&k.width<=500&&(k.reefMature==null||typeof k.reefMature==='boolean');}
 function newPatch(id,x,hp){const d=defs[id];const initHp=hp??(d.surface?100:32);const y=d.surface?surfaceY(d):world.h-SAND_H+5;const p={reefType:id,reefMature:initHp>=75,key:`reef-${world.timeSec}-${Math.random()}`,nx:x/world.w,x,y,height:d.h,width:d.w,hp:initHp,phase:Math.random()*Math.PI*2};if(d.surface){p.surface=true;p.spent=false;p.driftDir=Math.random()<.5?-1:1;}return p;}
 function canPlace(id,x){const d=defs[id];if(!d||!Number.isFinite(x))return false;const margin=d.w*.43;if(d.surface){if(x<margin+12||x>world.w-margin-12)return false;if((world.dryRocks||[]).some(r=>Math.abs(x-(r.x+r.w*.5))<r.w*.5+margin*.65))return false;return !list().some(k=>k.hp>0&&isSurface(k)&&Math.abs(k.x-x)<(k.width+d.w)*.34);}const y=world.h-SAND_H-35;return x>=margin+10&&x<=world.w-margin-10&&!blocked(x,y,Math.min(18,margin*.35))&&!blocked(x,y-45,12)&&(!window.LivingTerrain||LivingTerrain.canPlant(x,d.w))&&!list().some(k=>k.hp>0&&!isSurface(k)&&Math.abs(k.x-x)<(k.width+d.w)*.25);}
 function spot(id,wanted){const d=defs[id];const margin=d.w*.43;const x0=clamp(wanted,margin+12,world.w-margin-12);
  const ok=x=>canPlace(id,x);
  if(ok(x0))return x0;for(let delta=45;delta<world.w;delta+=45){if(ok(x0+delta))return x0+delta;if(ok(x0-delta))return x0-delta;}return null;
 }
 function starter(m){const survival=!!window.FishEconomy?.active();const ids=survival?['soft','kelp','grass','duckweed']:['soft','kelp','grass','duckweed','sargassum','hard','fan','rose','blue','glow'];world.kelps=[];ids.forEach((id,i)=>{const wanted=defs[id].surface?(id==='duckweed'?world.w*.34:world.w*.68):(m.kelps[i%m.kelps.length]*world.w);const x=spot(id,wanted);if(x!==null)world.kelps.push(newPatch(id,x,defs[id].surface?100:85));});}
 function move(){const old=list().slice();world.kelps=[];for(const k of old){if(k.hp<=0)continue;normalize(k);const x=spot(k.reefType,k.nx*world.w);k.x=x??clamp(k.nx*world.w,10,world.w-10);k.nx=k.x/world.w;k.y=isSurface(k)?surfaceY(def(k)):world.h-SAND_H+5;world.kelps.push(k);}}
 function notify(s){if(window.FishEconomy?.active())FishEconomy.notice(s);else addPopup(world.cam.x,WATER_TOP+65,s,'#a7f3d0');}
 function focusPatch(k){if(!k)return;world.cam.followUid=null;world.cam.x=k.x;world.cam.y=isSurface(k)?(typeof WATER_TOP==='number'?WATER_TOP:48)+140:clamp(k.y-170,WATER_TOP+100,world.h-80);if(typeof clampCamera==='function')clampCamera();const py=isSurface(k)?k.y-height(k)*.5:k.y-28;world.shockwaves.push({x:k.x,y:py,r:14,maxR:140,life:0.85,maxLife:0.85,color:'#6ee7b7'});addPopup(k.x,py-14,(isSurface(k)?'🍃 ':'🌱 ')+def(k).name+'!','#6ee7b7');}
 function plant(id='kelp',x=world.cam.x,exact=false){if(!Object.hasOwn(defs,id))return false;const d=defs[id];if(list().filter(k=>k.hp>0).length>=CAP){notify('Rạn đã đầy · tối đa '+CAP+' cụm sống');return false;}const px=exact?(canPlace(id,x)?x:null):spot(id,x);if(px===null){notify(d.surface?'Mặt nước vị trí này đang vướng đá/bèo khác':'Không còn chỗ phù hợp để trồng');return false;}if(window.FishEconomy?.active()&&!FishEconomy.spend(d.price,'Trồng '+d.name))return false;const k=newPatch(id,px);list().push(k);soundEffect('plant',k.x,k.y);const py=d.surface?k.y-height(k)*.5:k.y-24;world.shockwaves.push({x:k.x,y:py,r:12,maxR:120,life:0.75,maxLife:0.75,color:'#6ee7b7'});addPopup(k.x,py-12,(d.surface?'🍃 +':'🌱 +')+d.name,'#6ee7b7');addLog((d.surface?'🍃 Đã thả ':'🌱 Đã trồng ')+d.name+(d.surface?' lên mặt nước · trôi nhẹ tạo bóng mát & chỗ trú tầng trên.':' ở đáy cát · cần thời gian phát triển.'),'birth');window.FishEconomy?.save();refresh(true);return k;}
 function plantUI(id){const k=plant(id);if(k){document.getElementById('reefPanel')?.close?.();focusPatch(k);}return k;}
 function focusIndex(i){if(!Number.isInteger(i)||!displayed[i])return;document.getElementById('reefPanel')?.close?.();focusPatch(displayed[i]);}
 function removeDead(){let n=0;for(let i=list().length-1;i>=0;i--)if(list()[i].hp<=0){const k=list()[i];list().splice(i,1);n++;world.nh3=Math.min(100,world.nh3+(isPlant(k)?.35:.65));addLog('🥀 '+def(k).name+' đã mất · cần trồng lại.','env');}return n;}
 function bite(k,n){if(!isPlant(k)||!list().includes(k)||k.hp<=0)return 0;const amt=Math.min(n,k.hp);k.hp-=amt;if(isSurface(k)){k.spent=true;if(Array.isArray(world.particles)){const topY=k.y-height(k);for(let i=0;i<5;i++)world.particles.push({x:k.x+(Math.random()-.5)*k.width*.6,y:topY+Math.random()*35,vx:(Math.random()-.5)*28,vy:12+Math.random()*22,r:2.5+Math.random()*2,life:1.1+Math.random()*.7,maxLife:1.8,color:k.reefType==='sargassum'?'#a3e635':'#4ade80'});}}if(k.hp<=0)removeDead();return amt;}
 function tick(dt){const sky=window.Tides?.weather()||{light:1,flow:1};const day=world.dayFloat>=.25&&world.dayFloat<19/24;const event=world.eventState?.active;const season=window.LivingSeasons?.factors()||{grow:1,light:1,flow:1};
  for(const k of list()){normalize(k);if(k.hp<=0)continue;const d=def(k),plant=isPlant(k),surf=!!d.surface;
   if(surf){const margin=k.width*.48+18, speed=(d.drift||10)*(.65+sky.flow*.45+Math.sin(world.timeSec*.35+k.phase)*.25);let nx=k.x+(k.driftDir||1)*speed*dt;
    if(nx<margin){nx=margin;k.driftDir=1;}else if(nx>world.w-margin){nx=world.w-margin;k.driftDir=-1;}
    const hitRock=(world.dryRocks||[]).find(r=>Math.abs(nx-(r.x+r.w*.5))<r.w*.5+margin*.55);
    if(hitRock){k.driftDir=nx<(hitRock.x+hitRock.w*.5)?-1:1;nx=k.x+k.driftDir*speed*dt;}
    const hitOther=list().find(o=>o!==k&&o.hp>0&&isSurface(o)&&Math.abs(nx-o.x)<(k.width+o.width)*.36);
    if(hitOther){k.driftDir=nx<hitOther.x?-1:1;nx=k.x+k.driftDir*speed*.5*dt;}
    k.x=clamp(nx,margin,world.w-margin);k.nx=k.x/world.w;k.y=surfaceY(d);
   }
   const env=window.LivingSeasons?.active()?sampleEnv(k.x,k.y-k.height*.5):{nh3:world.nh3,o2:world.o2,temp:world.temp,light:1};const bad=Math.max(0,env.nh3-(plant?58:d.kind==='anemone'?38:43))*.021+Math.max(0,30-env.o2)*.025+Math.max(0,Math.abs(env.temp-23)-6)*.10;
   const storm=sky.flow>=1.7?(k.reefType==='hard'?.10:k.reefType==='kelp'||k.reefType==='fan'||surf?.55:.30):0;
   const hazard=event==='volcano_eruption'?(plant?1.1:.65):event==='deep_freeze'?.40:event==='boss_dragon_rider'?.50:event==='mushroom_plague'?.24:event==='boss_naga'?.35:0;
   const grow=surf?0:d.grow*season.grow*(plant?(day?sky.light*season.light*(window.LivingSeasons?.active()?clamp(env.light+.35,.65,1.2):1):0.10):.8)*(env.nh3<48&&env.o2>40?1:.30)*(plant&&world.bgId==='201014'?1.3:1);
   k.hp=clamp(k.hp+(grow-bad-storm-hazard)*dt,0,100);if(k.hp>=75)k.reefMature=true;
  }removeDead();
  if(Array.isArray(world.wastes)&&world.wastes.length){for(const w of world.wastes)if(isFilteredAt(w.x,w.y))w.age=(w.age||0)+dt*2.4;}
 }
 function isFilteredAt(x,y){for(const k of list()){if(k.hp<=25)continue;const d=def(k);if(!d.wasteFilter)continue;if(Math.abs(x-k.x)<180&&Math.abs(y-k.y)<140)return true;}return false;}
 function glowAt(x,y){const isNight=world.dayFloat<.25||world.dayFloat>19/24;if(!isNight)return 0;let best=0;for(const k of list()){if(k.hp<=25||k.reefType!=='glow')continue;const r=def(k).glow||260,d=Math.hypot(x-k.x,y-(k.y-height(k)*.5));if(d<r)best=Math.max(best,(1-d/r)*k.hp/100);}return best;}
 function anchorAt(x,y){let best=0;for(const k of list()){if(k.hp<=25)continue;const d=def(k);if(!d.anchor)continue;const distK=Math.hypot(x-k.x,y-(k.y-height(k)*.45));if(distK<155)best=Math.max(best,d.anchor*(1-distK/155*.35)*k.hp/100);}return best;}
 function anemoneAt(x,y){for(const k of list()){if(k.hp<=25)continue;const d=def(k);if(!d.sting)continue;if(Math.abs(x-k.x)<k.width*.55&&y>k.y-height(k)-18&&y<k.y+18)return k;}return null;}
 function totals(){let photo=0,clean=0,capacity=0;for(const k of list()){if(k.hp<=0)continue;const d=def(k),v=k.hp/100;photo+=d.photo*v;clean+=d.clean*v;capacity+=v*(d.kind==='plant'?1.5:1);}return {photo,clean,capacity:Math.min(12,capacity)};}
 function near(x,y,k,r=55){return k.hp>25&&Math.abs(x-k.x)<k.width*.55+r&&y>k.y-height(k)-r&&y<k.y+r;}
 function shelter(f){let best=0;for(const k of list()){const d=def(k);if(!d.guard||!near(f.x,f.y,k,15))continue;if(d.kind==='anemone'&&!['prey','support'].includes(f.p.group)&&f.growth>=.75)continue;best=Math.max(best,d.guard*k.hp/100);}return best;}
 function nursery(e){let bonus=window.LivingTerrain?.eggBonus?.(e)||0;for(const k of list())if(near(e.x,e.y,k,35))bonus=Math.max(bonus,(def(k).nest||0)*k.hp/100);return bonus;}
 function raidDamage(key,severity=1){const dmg={boss_kraken:48,boss_dragon_rider:58,boss_naga:36,mushroom_plague:30,boss_angler:18,boss_shark:16,boss_witch:28,boss_judge:20,treasure_mimic:12}[key]||20;let hit=0;for(const k of list()){const d=def(k);const scale=k.reefType==='hard'?.42:d.kind==='coral'||d.kind==='anemone'?.60:k.reefType==='kelp'&&key==='boss_kraken'?1.35:1;k.hp=Math.max(0,k.hp-dmg*scale*severity);hit++;}const lost=removeDead();if(hit)addLog('🌊 Raid phá rạn: '+hit+' cụm tổn thương · '+lost+' cụm mất.','env');return lost;}
 function drawSurface(ctx,k,alpha){
  const ratio=k.hp/100, h=Math.max(24,height(k)), w=k.width*(.48+.52*ratio), t=world.timeSec, isSarg=k.reefType==='sargassum';
  const topY=(typeof WATER_TOP==='number'?WATER_TOP:48)+10+Math.sin(t*1.6+k.phase)*3.2;
  ctx.save(); ctx.globalAlpha=alpha; ctx.translate(k.x,topY);
  const sg=ctx.createLinearGradient(0,0,0,h*1.15);
  sg.addColorStop(0,isSarg?'rgba(10,36,24,.26)':'rgba(8,34,26,.20)');
  sg.addColorStop(1,'rgba(8,34,26,0)');
  ctx.fillStyle=sg; ctx.beginPath(); ctx.ellipse(0,h*.35,w*.52,h*.65,0,0,Math.PI*2); ctx.fill();
  const strands=isSarg?11:8;
  ctx.lineCap='round';
  for(let i=0;i<strands;i++){
   const u=(i/(strands-1)-.5)*2, sx=u*w*.43, len=h*(.58+.42*(1-Math.abs(u)*.65))*(.85+.15*Math.sin(i*2.3+k.phase));
   const sway1=Math.sin(t*1.35+k.phase+i*.7)*11, sway2=Math.sin(t*1.1+k.phase+i*1.1)*19;
   ctx.strokeStyle=isSarg?(i%2?'rgba(163,190,62,.76)':'rgba(122,158,42,.68)'):(i%2?'rgba(134,239,172,.58)':'rgba(74,222,128,.48)');
   ctx.lineWidth=isSarg?2.8:1.6;
   ctx.beginPath(); ctx.moveTo(sx,4); ctx.bezierCurveTo(sx+sway1*.5,len*.35,sx+sway1,len*.7,sx+sway2,len); ctx.stroke();
   if(isSarg&&i%2===0){
    ctx.fillStyle='rgba(234,179,8,.82)';
    ctx.beginPath(); ctx.arc(sx+sway1*.65,len*.45,2.8,0,Math.PI*2); ctx.arc(sx+sway2*.82,len*.78,2.4,0,Math.PI*2); ctx.fill();
   }
  }
  const pads=isSarg?9:7;
  for(let i=0;i<pads;i++){
   const u=(i/(pads-1)-.5)*2, px=u*w*.42, py=Math.sin(i*2.1+k.phase)*3.5;
   const rx=(isSarg?22:18)*(.75+.35*(1-Math.abs(u)*.5))*(.65+.35*ratio), ry=rx*(isSarg?.34:.38);
   ctx.fillStyle=isSarg?(i%2?'#65a30d':'#84cc16'):(i%2?'#22c55e':'#4ade80');
   ctx.beginPath(); ctx.ellipse(px,py,rx,ry,Math.sin(t+i)*.06,0,Math.PI*2); ctx.fill();
   ctx.fillStyle=isSarg?'rgba(217,249,157,.38)':'rgba(187,247,208,.45)';
   ctx.beginPath(); ctx.ellipse(px-rx*.2,py-ry*.22,rx*.45,ry*.35,0,0,Math.PI*2); ctx.fill();
  }
  ctx.restore(); return true;
 }
 function draw(ctx,k,alpha){if(k.hp<=0)return true;if(isSurface(k))return drawSurface(ctx,k,alpha);const im=art[k.reefType||'kelp']?.[stage(k)];if(!im?.complete||!im.naturalWidth)return false;const d=def(k),h=height(k),w=k.width*(.48+.52*k.hp/100);ctx.save();ctx.globalAlpha=alpha;ctx.translate(k.x,k.y);if(d.kind!=='coral')ctx.transform(1,0,Math.sin(world.timeSec*.8+k.phase)*(d.kind==='plant'?.07:.035),1,0,0);if(k.reefType==='glow'&&(world.dayFloat<.25||world.dayFloat>19/24)&&typeof cachedGlow==='function'){cachedGlow(ctx,'glowCoral',0,-h*.5,Math.max(w,h)*.72,[[0,'rgba(104,239,217,.36)'],[1,'rgba(104,239,217,0)']]);}ctx.drawImage(im,-w/2,-h,w,h);ctx.restore();return true;}
 let lastUI=-1000, lastKey='', liveAt=-Infinity, displayed=[];
 function reset(){liveAt=-Infinity;lastKey='';displayed=[];}
 function refresh(force=false){const panel=document.getElementById('reefPanel');if(!panel?.open)return;const active=!!window.FishEconomy?.active(),cash=active?FishEconomy.account().cash:Infinity;const t=totals();const el=document.getElementById('reefStats');if(el)el.textContent=`${list().length}/${CAP} cụm · Quang hợp ${t.photo.toFixed(1)} · Lọc ${t.clean.toFixed(1)}${active?' · '+FishEconomy.fmt(cash):' · Miễn phí'}`;
  const key=JSON.stringify([active,cash,list().map(k=>[k.key,Math.ceil(k.hp),stage(k)])]);if(!force&&key===lastKey)return;lastKey=key;
  document.getElementById('reefShop').innerHTML=Object.entries(defs).map(([id,d])=>`<article><img src="${iconUrl(id,'adult')}" alt=""><div><b>${d.name}${d.surface?' · Tầng mặt':''}</b><small>${d.desc}</small><button class="hf-btn hf-btn-green" onclick="Reef.plantUI('${id}')" ${cash<d.price||list().length>=CAP?'disabled':''}>${active?d.price+' xu · '+(d.surface?'Thả nổi':'Trồng'):(d.surface?'Thả miễn phí':'Trồng miễn phí')}</button>${window.LivingTerrain?`<button class="hf-btn hf-btn-sm" onclick="LivingTerrain.begin('${id}',null,'reef')">Chọn vị trí</button>`:''}</div></article>`).join('');
  displayed=list().slice();
  document.getElementById('reefInventory').innerHTML=displayed.map((k,i)=>`<article><img src="${iconUrl(k.reefType||'kelp',stage(k))}" alt=""><div><b>${def(k).name} · ${Math.ceil(k.hp)}%</b><small>${labels[stage(k)]}${isSurface(k)?' · Trôi tầng mặt':''}</small><progress max="100" value="${k.hp}"></progress></div><div style="display:flex;gap:4px"><button class="hf-btn hf-btn-blue hf-btn-sm" onclick="Reef.focusIndex(${i})" title="Đưa camera tới vị trí trồng">👁️ Xem</button><button class="hf-btn hf-btn-sm" onclick="Reef.prune(${i})" title="Dọn cụm, không hoàn tiền">Dọn</button></div></article>`).join('')||'<p>Rạn trống. Trồng giống mới để phục hồi.</p>';
 }
 function frame(){if(performance.now()-lastUI<500)return;lastUI=performance.now();refresh();}
 function open(){const p=document.getElementById('reefPanel');if(p&&!p.open)p.showModal();refresh(true);}
 function prune(i){if(!Number.isInteger(i)||!displayed[i])return false;const idx=list().indexOf(displayed[i]);if(idx<0)return false;if(window.FishEconomy?.active()&&!confirm('Dọn cụm này? Không hoàn tiền.'))return false;list().splice(idx,1);window.FishEconomy?.save();refresh(true);return true;}
 function liveCommand(raw){const id=({'!rong':'kelp','!sanho':'hard','!haiquy':'rose','!beo':'duckweed','!taonoi':'sargassum'})[raw];if(!id)return null;if(window.FishEconomy?.active()||world.timeSec-liveAt<3)return false;const k=plant(id);if(k)liveAt=world.timeSec;return !!k;}
 window.Reef={defs,CAP,canPlace,valid,normalize,stage,isPlant,isSurface,isFilteredAt,glowAt,anchorAt,anemoneAt,starter,move,plant,plantUI,focusIndex,bite,tick,totals,shelter,nursery,raidDamage,draw,frame,open,prune,liveCommand,reset};
})();
