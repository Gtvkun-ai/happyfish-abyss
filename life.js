'use strict';
// Real incubation, independent of the parents surviving. One egg = one reserved fish slot.
function pendingPredators(){return world.eggs.filter(e=>e.parent.p.group==='predator').length;}
function nurserySpot(x){
  const floor=world.h-SAND_H-18;
  // Search close to the parents' horizontal position; avoid solid ledges and thick foreground when possible.
  for(const dx of [0,24,-24,48,-48,86,-86,140,-140,220,-220]){
    const q=nearestFree(x+dx,floor-8,8);
    if(q.y>floor-70 && !blocked(q.x,q.y,8) && !world.eggs.some(e=>Math.hypot(e.x-q.x,e.y-q.y)<16) && !world.terrain.some(o=>o.front && q.x>o.x && q.x<o.x+o.w && q.y>o.y && q.y<o.y+o.h))return q;
  }
  return nearestFree(x,floor-10,8);
}
function layEgg(parent,mate,growth,limit=38){
  if(window.EcoDynamics&&(!EcoDynamics.breeding(parent)||!EcoDynamics.breeding(mate)))return null;
  if(window.FishEconomy?.active() ? !FishEconomy.canAdd(parent.id) : world.fishes.length+world.eggs.length>=Math.min(65,limit))return null;
  const mother=parent.gender==='F'?parent:mate;
  // Preserve only genetic and family data, not Spine instances or live fish references.
  const inherit=f=>({uid:f.uid,generation:f.generation,lineage:f.lineage,p:{group:f.p.group},genes:{...f.genes,tint:[...f.genes.tint]}});
  const surv = !!window.FishEconomy?.active?.();
  const duration=surv
    ? ((parent.p.group==='predator'?105:75)+Math.random()*25)
    : ((parent.p.group==='predator'?13:9)+Math.random()*4);
  let spot=nurserySpot((parent.x+mate.x)*.5+(Math.random()-.5)*48);
  if(parent.p.zone==='surface'&&!isCrawler(parent)&&!isCrawler(mate)){const candidates=world.kelps.filter(k=>k.surface&&k.hp>45&&window.Reef?.defs[k.reefType]?.nest&&Math.abs(k.x-(parent.x+mate.x)*.5)<260);const k=closest(candidates,k=>Math.abs(k.x-(parent.x+mate.x)*.5));if(k){const q=nearestFree(k.x+(Math.random()-.5)*k.width*.4,Math.max(WATER_TOP+22,k.y-kelpHeight(k)*.32),8);if(!blocked(q.x,q.y,8)&&!world.eggs.some(e=>Math.hypot(e.x-q.x,e.y-q.y)<16))spot={...q,reefAnchor:k.key,reefOffset:q.x-k.x};}}
  if(speciesEnabled()&&speciesProfile(parent).parent){
    const owner=[parent,mate].find(f=>world.caves[f.homeCaveIdx]?.ownerUid===f.uid);
    const c=owner&&world.caves[owner.homeCaveIdx];
    if(c)spot=nearestFree(c.x+(Math.random()-.5)*Math.min(50,c.r),c.y,8);
  }
  const egg={...spot,id:parent.id,parent:inherit(parent),mate:inherit(mate),motherUid:mother.uid,generation:Math.max(parent.generation,mate.generation)+1,growth,duration,progress:0,health:100,phase:Math.random()*6.28};
  world.eggs.push(egg);window.dexEgg?.(parent,mate);soundEffect('egg',egg.x,egg.y);
  return egg;
}
function updateNursery(dt){
  for(let i=world.eggs.length-1;i>=0;i--){
    const e=world.eggs[i];if(e.reefAnchor){const k=world.kelps.find(k=>k.key===e.reefAnchor&&k.surface&&k.hp>25);if(k){const x=k.x+(Number(e.reefOffset)||0),y=Math.max(WATER_TOP+22,k.y-kelpHeight(k)*.32);if(!blocked(x,y,8)){e.x=x;e.y=y;}}else{delete e.reefAnchor;delete e.reefOffset;}}const env=sampleEnv(e.x,e.y);
    const nestLv = window.FishEconomy?.upgradeLevel?.('nest') || 0;
    const nestProtect = 1 - nestLv * 0.25;
    const reefNest=window.Reef?.nursery(e)||0;
    e.health-=dt*(Math.max(0,25-env.o2)*.45+Math.max(0,env.nh3-55)*.16)*nestProtect*(1-reefNest);
    if(e.health<=0){
      world.eggs.splice(i,1);
      if(!world.fishes.some(f=>f.lineage===e.parent.lineage)&&!world.eggs.some(a=>a.parent.lineage===e.parent.lineage)){const l=world.lineages.get(e.parent.lineage);if(l)l.ended=world.timeSec;}
      if(!e.raidDamage || e.raidDamage<60)addLog('Một trứng không nở do điều kiện ấp kém.','env');continue;
    }
    const nurses = world.fishes.filter(f => hasTrait(f, 'nurseryAura') && Math.hypot(f.x - e.x, f.y - e.y) < 240);
    const nurseBoost = nurses.length ? 1.55 : 1.0;
    for(const nurse of nurses) if(!nurse.dexObserved?.has('nurseEgg')) window.dexEvent?.(nurse,'nurseEgg');
    if (nurses.length) e.health = Math.min(100, e.health + 1.5 * dt);
    const festEgg = window.Civilization?.activePerk?.()?.kind === 'eggBoost' ? 1.5 : 1;
    const season=window.LivingSeasons?.factors();
    // Loose eggs drift gently; protected nests and caves stay anchored.
    if(window.LivingSeasons?.active()&&reefNest<.1&&!world.caves.some(c=>Math.hypot(c.x-e.x,c.y-e.y)<c.r)&&Math.abs(env.flowX)>16){const nx=clamp(e.x+env.flowX*.12*dt,12,world.w-12);if(!blocked(nx,e.y,8))e.x=nx;}
    e.progress+=(season?.egg??1)*dt*clamp((env.temp-12)/11,.35,1.25)*(env.o2<25?.35:1)*nurseBoost*(1+nestLv*.16)*(1+reefNest)*festEgg*(window.Tides?.weather().egg??1)*(window.LivingWorld?.active()?LivingWorld.map().egg:1);
    if(e.progress<e.duration)continue;
    world.eggs.splice(i,1); // release reservation before spawning
    const baby=spawnFish(e.id,e.x,e.y-12,e.growth,false,e.parent,e.mate,false,true);
    if(!baby)continue;
    if(nestLv>0){baby.hunger=Math.min(100,baby.hunger+nestLv*5);window.grantFishExp?.(baby,nestLv*12,true);}
    if(window.FishEconomy?.active?.() && FishEconomy.load() > FishEconomy.capacity()){
      baby.stunted=true;
      baby.maxHp=Math.max(6,baby.maxHp*0.78);
      baby.hp=baby.maxHp;
      addLog(`🥀 Bể quá tải! <b>${baby.name}</b> nở bị <b>còi cọc (-65% giá bán)</b> — hãy tỉa bớt đàn.`,'env');
    }
    window.dexHatch?.(baby);
    if ((baby.genes?.instincts?.length || baby.genes?.colorLabel) && typeof addPopup === 'function') {
      const mLabel = baby.genes.colorLabel || (window.EcoDynamics?.labels?.(baby)?.[0]) || 'Hiếm';
      addPopup(baby.x, baby.y - 28, `✨ Đột biến: ${mLabel}!`, '#e879f9');
    }
    const mother=world.fishes.find(f=>f.uid===e.motherUid);
    // Stylized nursery behavior for schooling/fighter fish, not for predators, crawlers or salmon.
    if(mother && speciesNursery(baby)){
      baby.motherUid=mother.uid;baby.nurseryUntil=world.timeSec+34;
    }
    baby.ecoParents=[e.parent.uid,e.mate.uid];
    window.Ecosystem?.hatch(baby);
    soundEffect('hatch',e.x,e.y);
    window.onLiveEcoEvent?.('hatch', `${baby.p.vi} thế hệ F${baby.generation}`);
    world.hatchRipples.push({x:e.x,y:e.y,life:1.3,phase:e.phase});
    addLog(`Trứng nở: <b>${baby.name} · F${baby.generation}</b>.`,'birth');
  }
  for(let i=world.hatchRipples.length-1;i>=0;i--){world.hatchRipples[i].life-=dt;if(world.hatchRipples[i].life<=0)world.hatchRipples.splice(i,1);}
}
// Bounded, world-space visual particles; no simulation RNG interference from per-frame effects.
function makePlankton(i){
  const hash=n=>{const a=Math.sin(n*127.1+311.7)*43758.5453;return a-Math.floor(a);};
  return {x:hash(i+3)*world.w,y:WATER_TOP+hash(i+291)*(world.h-SAND_H-WATER_TOP),r:.65+hash(i+661)*1.6,phase:hash(i+990)*6.28,depth:.35+hash(i+1180)*.65};
}
let planktonClock=0;
function updatePlankton(dt){
  if(!world.showAtmosphere||world.speed===0)return;
  if(!world.plankton.length)world.plankton=Array.from({length:155},(_,i)=>makePlankton(i));
  // Visual clock is capped at 1.5x even when biological time is accelerated.
  dt*=Math.min(world.speed,1.5);planktonClock+=dt;
  const top=WATER_TOP+5,bottom=world.h-SAND_H-8;
  for(const a of world.plankton){
    const env=sampleEnv(a.x,a.y), dx=(3+env.flowX*.46+Math.sin(planktonClock*.7+a.phase)*3)*a.depth*dt,dy=(env.flowY*.35+Math.cos(planktonClock*.58+a.phase)*2-1.3)*dt;
    const nx=a.x+dx,ny=a.y+dy;
    if(!blocked(nx,ny,0)){a.x=nx;a.y=ny;}else if(!blocked(a.x, a.y-6*dt,0)){a.y-=6*dt;}else if(blocked(a.x,a.y,0)){const q=nearestFree(a.x,a.y,0);a.x=q.x;a.y=q.y;}
    if(a.x>world.w)a.x-=world.w;if(a.x<0)a.x+=world.w;
    if(a.y<top)a.y=bottom;if(a.y>bottom)a.y=top;
  }
}
