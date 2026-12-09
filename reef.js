'use strict';
// Living reef: all records use the existing persisted kelps array; no separate save store.
(() => {
 const defs={
  soft:{name:'Rong mềm',price:120,w:112,h:175,grow:.68,photo:1.05,clean:1,kind:'plant',desc:'Mọc nhanh, làm thức ăn cho cá gặm rong.'},
  kelp:{name:'Tảo bẹ cao',price:280,w:142,h:285,grow:.40,photo:1.65,clean:1.5,kind:'plant',guard:.15,desc:'Tạo O₂, tán trú ẩn giảm 15% sát thương, dễ gãy khi bão.'},
  grass:{name:'Cỏ biển',price:160,w:145,h:115,grow:.55,photo:.85,clean:1.35,kind:'plant',nest:.16,wasteFilter:.60,desc:'Hút -60% độc NH₃ từ phân đáy & tự phân hủy phân quanh rễ; đồng thời là bãi ươm cá con.'},
  hard:{name:'San hô cứng',price:1100,w:155,h:180,grow:.13,photo:0,clean:.12,kind:'coral',nest:.24,guard:.32,desc:'Nơi trú ẩn bền, giảm 32% sát thương Raid/Thiên tai và bảo vệ trứng.'},
  fan:{name:'San hô quạt',price:550,w:170,h:175,grow:.24,photo:0,clean:.85,kind:'coral',nest:.13,wasteFilter:.45,desc:'Lọc nước & giảm -45% độc NH₃ từ phân đáy quanh rạn, tạo nơi ươm trứng; nhạy với bão.'},
  glow:{name:'San hô phát quang',price:1800,w:145,h:170,grow:.12,photo:0,clean:.18,kind:'coral',nest:.20,guard:.20,desc:'Phát sáng ban đêm, giảm 20% sát thương và ươm trứng.'},
  rose:{name:'Hải quỳ hồng',price:750,w:140,h:115,grow:.22,photo:0,clean:.12,kind:'anemone',nest:.26,guard:.26,desc:'Che chở cá đàn/cộng sinh nhỏ (-26% sát thương); nhạy với nước bẩn.'},
  blue:{name:'Hải quỳ lam',price:1400,w:155,h:125,grow:.17,photo:0,clean:.15,kind:'anemone',nest:.18,guard:.38,desc:'Nơi trú cực tốt cho cá nhỏ (-38% sát thương), phục hồi chậm.'}
 };
 const CAP=24, stages=['seed','adult','damaged','wilt'], art={};
 for(const id of Object.keys(defs)){art[id]={};for(const s of stages){const im=new Image();im.src=`terrain/reef/${id}_${s}.png`;art[id][s]=im;}}
 const def=k=>defs[k?.reefType]||defs.kelp;
 const isPlant=k=>def(k).kind==='plant';
 const stage=k=>k.hp<=18?'wilt':k.reefMature?(k.hp<70?'damaged':'adult'):k.hp>=75?'adult':'seed';
 const height=k=>k.height*k.hp/100;
 const labels={seed:'Đang lớn',adult:'Trưởng thành',damaged:'Hư hại',wilt:'Suy kiệt'};
 const list=()=>world.kelps;
 function normalize(k){if(!k.reefType)k.reefType='kelp';if(typeof k.reefMature!=='boolean')k.reefMature=k.hp>=75;return k;}
 function valid(k){return !!k&&(!k.reefType||Object.hasOwn(defs,k.reefType))&&[k.x,k.y,k.nx,k.hp,k.height,k.width,k.phase].every(Number.isFinite)&&k.hp>=0&&k.hp<=100&&k.nx>=0&&k.nx<=1&&k.height>0&&k.height<=600&&k.width>0&&k.width<=500&&(k.reefMature==null||typeof k.reefMature==='boolean');}
 function newPatch(id,x,hp=32){const d=defs[id];return {reefType:id,reefMature:hp>=75,key:`reef-${world.timeSec}-${Math.random()}`,nx:x/world.w,x,y:world.h-SAND_H+5,height:d.h,width:d.w,hp,phase:Math.random()*Math.PI*2};}
 function canPlace(id,x){const d=defs[id];if(!d||!Number.isFinite(x))return false;const margin=d.w*.43,y=world.h-SAND_H-35;return x>=margin+10&&x<=world.w-margin-10&&!blocked(x,y,Math.min(18,margin*.35))&&!blocked(x,y-45,12)&&(!window.LivingTerrain||LivingTerrain.canPlant(x,d.w))&&!list().some(k=>k.hp>0&&Math.abs(k.x-x)<(k.width+d.w)*.25);}
 function spot(id,wanted){const d=defs[id];const margin=d.w*.43;const x0=clamp(wanted,margin+12,world.w-margin-12);const y=world.h-SAND_H-35;
  const ok=x=>canPlace(id,x);
  if(ok(x0))return x0;for(let delta=45;delta<world.w;delta+=45){if(ok(x0+delta))return x0+delta;if(ok(x0-delta))return x0-delta;}return null;
 }
 function starter(m){const survival=!!window.FishEconomy?.active();const ids=survival?['soft','kelp','grass']:['soft','kelp','grass','hard','fan','rose','blue','glow'];world.kelps=[];ids.forEach((id,i)=>{const x=spot(id,m.kelps[i%m.kelps.length]*world.w);if(x!==null)world.kelps.push(newPatch(id,x,85));});}
 function move(){const old=list().slice();world.kelps=[];for(const k of old){if(k.hp<=0)continue;normalize(k);const x=spot(k.reefType,k.nx*world.w);k.x=x??clamp(k.nx*world.w,10,world.w-10);k.nx=k.x/world.w;k.y=world.h-SAND_H+5;world.kelps.push(k);}}
 function notify(s){if(window.FishEconomy?.active())FishEconomy.notice(s);else addPopup(world.cam.x,WATER_TOP+65,s,'#a7f3d0');}
 function focusPatch(k){if(!k)return;world.cam.followUid=null;world.cam.x=k.x;world.cam.y=clamp(k.y-170,WATER_TOP+100,world.h-80);if(typeof clampCamera==='function')clampCamera();world.shockwaves.push({x:k.x,y:k.y-28,r:14,maxR:140,life:0.85,maxLife:0.85,color:'#6ee7b7'});addPopup(k.x,k.y-42,'🌱 '+def(k).name+'!','#6ee7b7');}
 function plant(id='kelp',x=world.cam.x,exact=false){if(!Object.hasOwn(defs,id))return false;const d=defs[id];if(list().filter(k=>k.hp>0).length>=CAP){notify('Rạn đã đầy · tối đa '+CAP+' cụm sống');return false;}const px=exact?(canPlace(id,x)?x:null):spot(id,x);if(px===null){notify('Không còn chỗ phù hợp để trồng');return false;}if(window.FishEconomy?.active()&&!FishEconomy.spend(d.price,'Trồng '+d.name))return false;const k=newPatch(id,px);list().push(k);soundEffect('plant',k.x,k.y);world.shockwaves.push({x:k.x,y:k.y-24,r:12,maxR:120,life:0.75,maxLife:0.75,color:'#6ee7b7'});addPopup(k.x,k.y-36,'🌱 +'+d.name,'#6ee7b7');addLog('🌱 Đã trồng '+d.name+' ở đáy cát · cần thời gian phát triển.','birth');window.FishEconomy?.save();refresh(true);return k;}
 function plantUI(id){const k=plant(id);if(k){document.getElementById('reefPanel')?.close?.();focusPatch(k);}return k;}
 function focusIndex(i){if(!Number.isInteger(i)||!displayed[i])return;document.getElementById('reefPanel')?.close?.();focusPatch(displayed[i]);}
 function removeDead(){let n=0;for(let i=list().length-1;i>=0;i--)if(list()[i].hp<=0){const k=list()[i];list().splice(i,1);n++;world.nh3=Math.min(100,world.nh3+(isPlant(k)?.35:.65));addLog('🥀 '+def(k).name+' đã mất · cần trồng lại.','env');}return n;}
 function bite(k,n){if(!isPlant(k)||!list().includes(k)||k.hp<=0)return 0;const amt=Math.min(n,k.hp);k.hp-=amt;if(k.hp<=0)removeDead();return amt;}
 function tick(dt){const sky=window.Tides?.weather()||{light:1,flow:1};const day=world.dayFloat>=.25&&world.dayFloat<19/24;const event=world.eventState?.active;const season=window.LivingSeasons?.factors()||{grow:1,light:1,flow:1};
  for(const k of list()){normalize(k);if(k.hp<=0)continue;const d=def(k),plant=isPlant(k);const env=window.LivingSeasons?.active()?sampleEnv(k.x,k.y-k.height*.5):{nh3:world.nh3,o2:world.o2,temp:world.temp,light:1};const bad=Math.max(0,env.nh3-(plant?58:d.kind==='anemone'?38:43))*.021+Math.max(0,30-env.o2)*.025+Math.max(0,Math.abs(env.temp-23)-6)*.10;
   const storm=sky.flow>=1.7?(k.reefType==='hard'?.10:k.reefType==='kelp'||k.reefType==='fan'?.70:.30):0;
   const hazard=event==='volcano_eruption'?(plant?1.1:.65):event==='deep_freeze'?.40:event==='boss_dragon_rider'?.50:event==='mushroom_plague'?.24:event==='boss_naga'?.35:0;
   const grow=d.grow*season.grow*(plant?(day?sky.light*season.light*(window.LivingSeasons?.active()?clamp(env.light+.35,.65,1.2):1):0.10):.8)*(env.nh3<48&&env.o2>40?1:.30)*(plant&&world.bgId==='201014'?1.3:1);
   k.hp=clamp(k.hp+(grow-bad-storm-hazard)*dt,0,100);if(k.hp>=75)k.reefMature=true;
  }removeDead();
 }
 function totals(){let photo=0,clean=0,capacity=0;for(const k of list()){if(k.hp<=0)continue;const d=def(k),v=k.hp/100;photo+=d.photo*v;clean+=d.clean*v;capacity+=v*(d.kind==='plant'?1.5:1);}return {photo,clean,capacity:Math.min(12,capacity)};}
 function near(x,y,k,r=55){return k.hp>25&&Math.abs(x-k.x)<k.width*.55+r&&y>k.y-height(k)-r&&y<k.y+r;}
 function shelter(f){let best=0;for(const k of list()){const d=def(k);if(!d.guard||!near(f.x,f.y,k,15))continue;if(d.kind==='anemone'&&!['prey','support'].includes(f.p.group)&&f.growth>=.75)continue;best=Math.max(best,d.guard*k.hp/100);}return best;}
 function nursery(e){let bonus=0;for(const k of list())if(near(e.x,e.y,k,35))bonus=Math.max(bonus,(def(k).nest||0)*k.hp/100);return bonus;}
 function raidDamage(key){const dmg={boss_kraken:48,boss_dragon_rider:58,boss_naga:36,mushroom_plague:30,boss_angler:18,boss_shark:16,boss_witch:28,boss_judge:20,treasure_mimic:12}[key]||20;let hit=0;for(const k of list()){const scale=k.reefType==='hard'?.55:k.reefType==='kelp'&&key==='boss_kraken'?1.35:1;k.hp=Math.max(0,k.hp-dmg*scale);hit++;}const lost=removeDead();if(hit)addLog('🌊 Raid phá rạn: '+hit+' cụm tổn thương · '+lost+' cụm mất.','env');return lost;}
 function draw(ctx,k,alpha){if(k.hp<=0)return true;const im=art[k.reefType||'kelp']?.[stage(k)];if(!im?.complete||!im.naturalWidth)return false;const d=def(k),h=height(k),w=k.width*(.48+.52*k.hp/100);ctx.save();ctx.globalAlpha=alpha;ctx.translate(k.x,k.y);if(d.kind!=='coral')ctx.transform(1,0,Math.sin(world.timeSec*.8+k.phase)*(d.kind==='plant'?.07:.035),1,0,0);if(k.reefType==='glow'&&(world.dayFloat<.25||world.dayFloat>19/24)){ctx.shadowColor='#68efd9';ctx.shadowBlur=12*k.hp/100;}ctx.drawImage(im,-w/2,-h,w,h);ctx.restore();return true;}
 let lastUI=-1000, lastKey='', liveAt=-Infinity, displayed=[];
 function reset(){liveAt=-Infinity;lastKey='';displayed=[];}
 function refresh(force=false){const panel=document.getElementById('reefPanel');if(!panel?.open)return;const active=!!window.FishEconomy?.active(),cash=active?FishEconomy.account().cash:Infinity;const t=totals();const el=document.getElementById('reefStats');if(el)el.textContent=`${list().length}/${CAP} cụm · Quang hợp ${t.photo.toFixed(1)} · Lọc ${t.clean.toFixed(1)}${active?' · '+FishEconomy.fmt(cash):' · Miễn phí'}`;
  const key=JSON.stringify([active,cash,list().map(k=>[k.key,Math.ceil(k.hp),stage(k)])]);if(!force&&key===lastKey)return;lastKey=key;
  document.getElementById('reefShop').innerHTML=Object.entries(defs).map(([id,d])=>`<article><img src="terrain/reef/${id}_adult.png" alt=""><div><b>${d.name}</b><small>${d.desc}</small><button class="hf-btn hf-btn-green" onclick="Reef.plantUI('${id}')" ${cash<d.price||list().length>=CAP?'disabled':''}>${active?d.price+' xu · Trồng':'Trồng miễn phí'}</button>${window.LivingTerrain?`<button class="hf-btn hf-btn-sm" onclick="LivingTerrain.begin('${id}',null,'reef')">Chọn vị trí</button>`:''}</div></article>`).join('');
  displayed=list().slice();
  document.getElementById('reefInventory').innerHTML=displayed.map((k,i)=>`<article><img src="terrain/reef/${k.reefType||'kelp'}_${stage(k)}.png" alt=""><div><b>${def(k).name} · ${Math.ceil(k.hp)}%</b><small>${labels[stage(k)]}</small><progress max="100" value="${k.hp}"></progress></div><div style="display:flex;gap:4px"><button class="hf-btn hf-btn-blue hf-btn-sm" onclick="Reef.focusIndex(${i})" title="Đưa camera tới vị trí trồng">👁️ Xem</button><button class="hf-btn hf-btn-sm" onclick="Reef.prune(${i})" title="Dọn cụm, không hoàn tiền">Dọn</button></div></article>`).join('')||'<p>Rạn trống. Trồng giống mới để phục hồi.</p>';
 }
 function frame(){if(performance.now()-lastUI<500)return;lastUI=performance.now();refresh();}
 function open(){const p=document.getElementById('reefPanel');if(p&&!p.open)p.showModal();refresh(true);}
 function prune(i){if(!Number.isInteger(i)||!displayed[i])return false;const idx=list().indexOf(displayed[i]);if(idx<0)return false;if(window.FishEconomy?.active()&&!confirm('Dọn cụm này? Không hoàn tiền.'))return false;list().splice(idx,1);window.FishEconomy?.save();refresh(true);return true;}
 function liveCommand(raw){const id=({'!rong':'kelp','!sanho':'hard','!haiquy':'rose'})[raw];if(!id)return null;if(window.FishEconomy?.active()||world.timeSec-liveAt<3)return false;const k=plant(id);if(k)liveAt=world.timeSec;return !!k;}
 window.Reef={defs,CAP,canPlace,valid,normalize,stage,isPlant,starter,move,plant,plantUI,focusIndex,bite,tick,totals,shelter,nursery,raidDamage,draw,frame,open,prune,liveCommand,reset};
})();
