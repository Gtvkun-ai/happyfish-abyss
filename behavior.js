'use strict';
// Everyday ecology: finite food, persistent routes, non-combat social play and nest raids.
// All clocks use simulation time, not frame rate. Survival remains in ai.js.
const LIFE_INTENTS={forage:'🌾',buddy:'🐟',play:'🫧',home:'🏡',roam:'🧭',surf:'🌊',guard:'🛡️',eggRaid:'🥚',snooze:'💤'};
Object.assign(INTENT,LIFE_INTENTS);
Object.assign(INTENT_LABEL,{forage:'Tìm đám phù du',buddy:'Bơi cùng bạn',play:'Đuổi bắt vui',home:'Về chỗ quen',roam:'Khám phá địa điểm',surf:'Bơi ngược / thả trôi',guard:'Bảo vệ ổ trứng',eggRaid:'Rình ăn trứng',snooze:'Nghỉ ngơi'});
const LIFE_MODES=new Set(Object.keys(LIFE_INTENTS));
function ecologyState(){return world.everyday || (world.everyday={map:world.bgId,patches:[],nextScan:0,nextLog:0,enabled:true,stories:0});}
function resetEveryday(keepBonds=false){const enabled=world.everyday?.enabled!==false;world.everyday={map:world.bgId,patches:[],nextScan:0,nextLog:0,enabled,stories:0};for(const f of world.fishes){const buddy=keepBonds?f.everyday?.buddyUid:null;delete f.everyday;delete f.signatureMind;resetSpeciesMind(f);if(buddy)fishDaily(f).buddyUid=buddy;}}
function everydayLog(text){const e=ecologyState();if(world.timeSec<e.nextLog)return;e.nextLog=world.timeSec+5;e.stories++;addLog(text,'env');}
function fishDaily(f){if(!f.everyday){const seed=((f.uid*2654435761)>>>0)/4294967296;const a=speciesState(f);const profSocial=speciesProfile(f).social??0;const style=a.social>.66?'Thích bạn bè':(profSocial<=.1&&(hunter(f)||f.p.group==='fighter'||(f.genes?.aggressionOffset??0)>=8)?'Độc hành khó tính':a.social<=.2?'Độc hành':a.curiosity>.55?'Tò mò':'Thích yên tĩnh');f.everyday={style,seed,buddyUid:null,playUntil:0,playCd:world.timeSec+2+seed*9,goal:null,home:null,visit:0,waitUntil:0,surfPhase:'up',surfUntil:0,surfCd:0,raidCd:0,nextPick:0,patchId:null};}return f.everyday;}
function dailyFloor(){return world.h-SAND_H-18;}
function dailyPoint(f,x,y){return nearestFree(x,y,fishRadius(f));}
function dailySwimmer(f){return !isCrawler(f)&&!hasTrait(f,'shrimpCleaner')&&!hasTrait(f,'amphibious')&&!hasTrait(f,'blindSonar')&&!hasTrait(f,'caveAmbush')&&!hasTrait(f,'territorial')&&!hasTrait(f,'spawningFrenzy')&&!f.isBoss&&!f.postSpawn&&!f.onDryRock;}
function dailySocial(f){return speciesProfile(f).school&&dailySwimmer(f)&&!hunter(f)&&!hasTrait(f,'finNip')&&f.genes.aggressionOffset<22&&f.hp/f.maxHp>.62&&f.hunger>72&&f.stamina>55&&!f.wounded&&!f.exhausted&&!f.isFrenzy&&f.ichTimer<=0&&f.venomTimer<=0&&!f.memory?.alarm&&!f.memory?.grudge&&!(f.motherUid&&world.timeSec<f.nurseryUntil);}
function dailyFoodFish(f){return !isCrawler(f)&&!hasTrait(f,'blindSonar')&&!hasTrait(f,'plantGrazer')&&!hasTrait(f,'shrimpCleaner')&&!hasTrait(f,'amphibious')&&(f.p.group==='prey'||hasTrait(f,'algaeEater')||hasTrait(f,'planktonFeeder'));}
function seedDailyPatches(e){const zones=world.zones.filter(z=>z.light>=.40&&z.o2>=0);let points=[];
  for(const z of zones){for(const offset of [-.48,.08,.52])points.push([z.x+z.rx*offset,z.y-z.ry*.14]);}
  for(let i=0;i<5;i++)points.push([world.w*(.1+.2*i),WATER_TOP+170+(i%2)*130]);
  for(const [x,y] of points){const q=nearestFree(x,y,18);if(blocked(q.x,q.y,18)||e.patches.some(p=>dist(q.x,q.y,p.x,p.y)<140))continue;e.patches.push({...q,id:e.patches.length+1,mass:75,phase:e.patches.length*1.9});if(e.patches.length>=13)break;}
}
function updateEveryday(dt){const e=ecologyState();if(e.map!==world.bgId)resetEveryday(true);const s=ecologyState();if(!s.enabled)return;if(!s.patches.length)seedDailyPatches(s);
  for(const p of s.patches){const env=sampleEnv(p.x,p.y);p.mass=clamp(p.mass+dt*(.65+env.light*.8+Math.max(0,env.o2-40)*.008)*(world.disaster.active==='algalBloom'?1.8:1)*(window.LivingWorld?.active()?LivingWorld.map().food:1),0,100);}
  if(world.timeSec<s.nextScan)return;s.nextScan=world.timeSec+1.25;
  const byUid=new Map(world.fishes.map(f=>[f.uid,f]));
  for(const f of world.fishes){const a=fishDaily(f);const b=byUid.get(a.buddyUid);if(!b||b.everyday?.buddyUid!==f.uid){a.buddyUid=null;a.playUntil=0;}else if(a.playUntil>world.timeSec&&(!dailySocial(f)||!dailySocial(b)||dist(f.x,f.y,b.x,b.y)>450||['flee','dash','mob','grudge','hide','rest','o2','cool'].includes(f.intent)||['flee','dash','mob','grudge','hide','rest','o2','cool'].includes(b.intent))){a.playUntil=b.everyday.playUntil=0;}}
  for(const f of world.fishes){const a=fishDaily(f);if(!dailySocial(f)||a.buddyUid)continue;const b=closest(world.fishes.filter(o=>o!==f&&o.id===f.id&&dailySocial(o)&&!fishDaily(o).buddyUid&&dist(f.x,f.y,o.x,o.y)<260&&lineClear(f.x,f.y,o.x,o.y,0)),o=>dist(f.x,f.y,o.x,o.y));if(!b)continue;a.buddyUid=b.uid;fishDaily(b).buddyUid=f.uid;everydayLog(`🐟 Hai cá ${f.p.vi} #${f.uid} &amp; #${b.uid} đã quen nhau.`);}
  for(const f of world.fishes){const a=fishDaily(f),b=byUid.get(a.buddyUid);if(!b||f.uid>b.uid||!dailySocial(f)||!dailySocial(b)||a.playUntil>world.timeSec||world.timeSec<Math.max(a.playCd,b.everyday.playCd)||dist(f.x,f.y,b.x,b.y)>200||!lineClear(f.x,f.y,b.x,b.y,0))continue;const playful=(speciesState(f).social+speciesState(b).social)*.5;if(Math.random()>(.12+playful*.43))continue;
    const duration=5+Math.random()*4;a.playUntil=b.everyday.playUntil=world.timeSec+duration;a.playCd=b.everyday.playCd=world.timeSec+duration+18+Math.random()*15;a.playStart=b.everyday.playStart=world.timeSec;a.playAnnounced=b.everyday.playAnnounced=false;
  }
}
function chooseDailyGoal(f,a,floorY){const r=fishRadius(f);const zone=f.p.zone;let goals=[];
  const yFor=ny=>zone==='surface'?WATER_TOP+65+ny*180:zone==='bottom'?floorY-30-ny*95:WATER_TOP+120+ny*(floorY-WATER_TOP-220);
  for(let i=0;i<5;i++){const n=(i+a.visit+f.uid)%5;goals.push({x:world.w*(.12+n*.19),y:yFor(.2+((n*3+f.uid)%7)/10)});}
  for(const k of world.kelps)if(k.hp>35&&(zone==='surface'?k.surface:!k.surface))goals.push({x:k.x,y:zone==='bottom'?floorY-42:k.surface?k.y-kelpHeight(k)*.35:k.y-kelpHeight(k)-48});
  if(zone!=='bottom')for(const z of world.zones)if(z.o2>=0&&z.light>.4)goals.push({x:z.x,y:zone==='surface'?yFor(.45):z.y});
  const candidates=goals.map(q=>nearestFree(q.x,q.y,r)).filter(q=>!blocked(q.x,q.y,r)&&dist(f.x,f.y,q.x,q.y)>110&&dist(f.x,f.y,q.x,q.y)<(440+speciesState(f).curiosity*650));
  a.visit++;return candidates.length?candidates[(f.uid+a.visit*3)%candidates.length]:dailyPoint(f,f.x+f.facing*220,yFor(.5));
}
function dailyRaidEligible(f,isNight){
  if(f.isKeeper||f.isBoss||f.postSpawn||f.onDryRock||f.wounded||f.exhausted)return false;
  if(hasTrait(f,'nocturnal')&&!(window.EcoDynamics?.effectiveNight(f,isNight)??isNight))return false;
  if(window.EcoDynamics?.has(f,'gentle')&&f.hunger>=35)return false;
  const er=typeof speciesEggRole==='function'?speciesEggRole(f):'hider';
  if(er==='peaceful')return false;
  // Raiders sneak eggs even when fairly fed (up to 74% hunger if aggressive); hiders/guardians only when hungry/stressed!
  const aggr=f.genes?.aggressionOffset??0;
  const stressed=(window.EcoDynamics?.stress(f)||0)>70||(world.nh3||0)>55||(window.FishEconomy?.active?.()&&FishEconomy.load()>FishEconomy.capacity());
  if(er==='raider')return f.hunger<(stressed?80:(aggr>=10?74:64));
  if(er==='hider')return f.hunger<(stressed?38:26);
  return f.hunger<18; // guardians only in extreme starvation
}
function nestPersonality(f){
  const c=f.genes?.courageGene??.5, ag=f.genes?.aggressionOffset??0, st=fishDaily(f).style;
  if(c>=.72||ag>=15)return {kind:'bold',label:'🔥 Liều mạng',minHp:.20,maxSizeMul:1.85,ignoreThreat:true};
  if(c<=.35||(st==='Thích yên tĩnh'&&c<.55&&!hunter(f)&&f.p.group!=='fighter'))return {kind:'timid',label:'🕊️ Nhút nhát',minHp:.62,maxSizeMul:.85,ignoreThreat:false};
  return {kind:'cautious',label:'⚖️ Thận trọng',minHp:.45,maxSizeMul:1.32,ignoreThreat:false};
}
function everydayChoices(f,others,offer,ctx){const e=ecologyState();if(!e.enabled)return;const a=fishDaily(f),now=world.timeSec,{threat,hpRatio,floorY,isNight,hungry,oldIntent}=ctx;const d=o=>dist(f.x,f.y,o.x,o.y);if(f.onDryRock||f.postSpawn||f.isFrenzy||f.isBoss)return;
  // Explicit food patches with hysteresis + cooldown + timeout to prevent forage <-> home/roam ping-pong or stuck loops.
  const hasRealFood = world.pellets && world.pellets.length > 0;
  const keepForage = !hasRealFood && a.foraging && f.hunger < 94 && now < (a.forageUntil || 0);
  if(!hasRealFood&&dailyFoodFish(f)&&!f.exhausted&&(keepForage||(f.hunger<58&&(hungry||now>=(a.forageCd||0))))){
    const old=e.patches.find(p=>p.id===a.patchId&&p.mass>3&&d(p)<1250);
    const p=old||closest(e.patches.filter(p=>p.mass>6&&d(p)<(hungry?1500:860)&&!blocked(p.x,p.y,fishRadius(f))),p=>d(p)-p.mass*.8+speciesRisk(f,p.x,p.y)*70);
    if(p){
      if(!a.foraging){a.foraging=true;a.forageUntil=now+20;}
      a.patchId=p.id;
      offer('forage',hungry?104:keepForage?84:f.hunger<58?74:58,p);
    }else{
      if(a.foraging)a.forageCd=now+9;
      a.patchId=null;a.foraging=false;
    }
  }else{
    if(a.foraging)a.forageCd=now+(f.hunger>=90?45:16);
    a.foraging=false;a.patchId=null;
  }
  if(a.retreatUntil>now){const parent=others.find(o=>o.uid===a.retreatUid);if(parent&&d(parent)<170)offer('flee',121,parent);}
  // Personality-driven Nest Defense: Bold fish fight even huge raiders at low HP; Timid/Cautious fish abandon nest & flee if outmatched!
  const egg=world.eggs.find(e=>e.health>0&&(e.parent.uid===f.uid||e.mate.uid===f.uid));
  if(egg&&speciesEggCare(f)&&!isCrawler(f)&&!f.exhausted&&f.hunger>26&&d(egg)<330){
    const np=nestPersonality(f);
    const raider=closest(others.filter(o=>o.everyday?.raidEgg===egg&&o.intent==='eggRaid'&&dist(o.x,o.y,egg.x,egg.y)<165),d);
    if(raider){
      const canStand = hpRatio>np.minHp && (!threat||np.ignoreThreat) && fishSize(raider)<fishSize(f)*np.maxSizeMul;
      if(canStand){
        offer('guard',np.kind==='bold'?118:98,{egg,raider,np,x:raider.x,y:raider.y});
      }else if(d(raider)<220){
        offer('flee',112,raider);
        if(now>(a.abandonPopCd||0)){a.abandonPopCd=now+12;addPopup(f.x,f.y-24,'💨 Bỏ tổ giữ mạng!','#cbd5e1');}
      }
    }
  }
  if(dailyRaidEligible(f,isNight)&&now>=a.raidCd){
    const er=typeof speciesEggRole==='function'?speciesEggRole(f):'hider';
    const stressed=(window.EcoDynamics?.stress(f)||0)>70||(world.nh3||0)>55||(window.FishEconomy?.active?.()&&FishEconomy.load()>FishEconomy.capacity());
    const allowFilial=(er==='raider'&&(f.hunger<32||stressed))||(er==='hider'&&(f.hunger<24||stressed))||(er==='guardian'&&f.hunger<14);
    const eggs=world.eggs.filter(q=>{
      if(q.health<=0)return false;
      if(q.id===f.id&&!allowFilial)return false;
      const hiddenInReef=(window.Reef?.nursery?.(q)||0)>0.08;
      const detectR=hiddenInReef?135:(er==='raider'?380:250);
      if(d(q)>detectR)return false;
      if(isCrawler(f)&&q.y<=floorY-70)return false;
      if(blocked(q.x,q.y,fishRadius(f)))return false;
      const guarded=world.fishes.some(p=>p.uid!==f.uid&&(p.uid===q.parent.uid||p.uid===q.mate.uid)&&speciesEggCare(p)&&p.hp/p.maxHp>.5&&fishSize(p)>fishSize(f)*1.18&&dist(p.x,p.y,q.x,q.y)<105);
      return !guarded;
    });
    const q=closest(eggs,d);
    if(q)offer('eggRaid',hungry?102:76,q);
  }
  if(threat||f.wounded||f.exhausted||f.hunger<62||!dailySwimmer(f)||f.ichTimer>0||f.venomTimer>0||window.isMajorDangerEvent?.())return;
  // Social role switches every 2.4 seconds, without damage, attack animation or hunger reward (hysteresis prevents buddy <-> roam ping-pong).
  const wasBuddy = oldIntent === 'buddy';
  if(dailySocial(f)&&a.buddyUid){const b=others.find(o=>o.uid===a.buddyUid&&dailySocial(o)&&d(o)<440);if(b){const playing=a.playUntil>now&&b.everyday?.playUntil>now;const lead=((Math.floor((now-(a.playStart||0))/2.4)+(f.uid<b.uid?0:1))%2===0);if(playing){const gap=(fishSize(f)+fishSize(b))*.42+24;if(lead){const ang=(now-a.playStart)*.95+f.uid%3;offer('play',49,dailyPoint(f,b.x+Math.cos(ang)*145,b.y+Math.sin(ang)*95));}else offer('play',49,dailyPoint(f,b.x+b.vx*.28-b.facing*gap,b.y+(f.uid%2?1:-1)*32));}else if(f.uid>b.uid&&a.style!=='Thích yên tĩnh'&&(wasBuddy?d(b)>58:d(b)>132)&&(wasBuddy||now>(a.buddyCd||0))){if(!wasBuddy)a.buddyCd=now+5.5;offer('buddy',28+(wasBuddy?10:0),dailyPoint(f,b.x-b.facing*((fishSize(f)+fishSize(b))*.42+28),b.y+(f.uid%2?1:-1)*30));}}}
  // Same-species fish actively meet, rather than waiting for a chance collision.
  if(dailySocial(f)&&!a.buddyUid&&(wasBuddy?f.hunger>70:f.hunger>80)&&a.style!=='Thích yên tĩnh'&&(wasBuddy||now>(a.buddyCd||0))){const peer=closest(others.filter(o=>o.id===f.id&&dailySocial(o)&&!fishDaily(o).buddyUid&&d(o)<850&&d(o)>(wasBuddy?65:135)),d);if(peer){if(!wasBuddy)a.buddyCd=now+5.5;offer('buddy',44+(wasBuddy?8:0),dailyPoint(f,peer.x-peer.facing*((fishSize(f)+fishSize(peer))*.42+24),peer.y+(f.uid%2?1:-1)*24));}}
  // Current riding: an upstream leg followed by a low-effort downstream drift.
  if(world.bgId==='601120'&&speciesProfile(f).school&&f.p.zone!=='bottom'&&f.stamina>50&&!hunter(f)&&now>=a.surfCd){const z=world.zones.find(q=>q.flowX>=45);if(z&&d(z)<650){if(!a.surfUntil){a.surfPhase='up';a.surfUntil=now+14;}
    if(now>=a.surfUntil){a.surfCd=now+30;a.surfUntil=0;}else{const up=dailyPoint(f,z.x-z.rx*.40,z.y-z.ry*.12),down=dailyPoint(f,z.x+z.rx*.62,z.y+z.ry*.06);if(a.surfPhase==='up'&&d(up)<55)a.surfPhase='down';if(a.surfPhase==='down'&&d(down)<65){a.surfCd=now+30;a.surfUntil=0;everydayLog(`🌊 ${f.p.vi} #${f.uid} vừa cưỡi dòng nước.`);}else offer('surf',31,{...(a.surfPhase==='up'?up:down),phase:a.surfPhase});}}}
  // Home and routes are persistent (not re-rolled each 33ms). Alternate exploration and pauses without repeating home-snooze in place.
  if(!a.home){const y=f.p.zone==='surface'?WATER_TOP+120:f.p.zone==='bottom'?floorY-45:clamp(f.y,WATER_TOP+90,floorY-80);const k=hasTrait(f,'plantStealth')?closest(world.kelps.filter(k=>k.hp>25),k=>Math.abs(k.x-f.x)):null;a.home=k?dailyPoint(f,k.x,k.y-kelpHeight(k)*.48):dailyPoint(f,f.x,y);}
  if(a.waitUntil>now&&a.goal&&d(a.goal)<90){offer('snooze',22,a.goal);return;}
  if(!a.goal||now>a.nextPick||d(a.goal)<45){if(a.goal&&d(a.goal)<45&&a.waitUntil===0){a.waitUntil=now+2.5+a.seed*4;offer('snooze',22,a.goal);return;}
    a.waitUntil=0;a.visit++;const wantHome=(now>=(a.homeCd||0))&&((a.visit%(a.style==='Thích yên tĩnh'?3:4)===0)||(isNight&&!hasTrait(f,'nocturnal')&&a.seed>.45&&a.visit%3===0));const homeTime=wantHome&&d(a.home)>150;if(homeTime)a.homeCd=now+24;a.goal=homeTime?a.home:chooseDailyGoal(f,a,floorY);a.goalMode=homeTime?'home':'roam';a.nextPick=now+14+a.seed*6;}
  offer(a.goalMode||'roam',18+(oldIntent===a.goalMode?4:0),a.goal);
}
function executeEveryday(f,mode,target,spd,dt){const a=fishDaily(f),d=dist(f.x,f.y,target.x,target.y);let staminaRate=9,arrive=true;f.tx=target.x;f.ty=target.y;
  if(mode==='forage'){spd*=.76;if(d<38&&lineClear(f.x,f.y,target.x,target.y,0)&&target.mass>0){const bite=Math.min(target.mass,3.3*dt);target.mass-=bite;if(f.biteCd<=0)rememberSpeciesPlace(f,'food',target.x,target.y,.8);f.hunger=Math.min(100,f.hunger+bite*1.7);if(f.biteCd<=0){f.biteCd=2.0;playEat(f);}}}
  else if(mode==='buddy')spd*=.83;
  else if(mode==='play'){spd*=1.24;staminaRate=-3;if(!a.playAnnounced){a.playAnnounced=true;const b=world.fishes.find(o=>o.uid===a.buddyUid);if(b?.everyday){b.everyday.playAnnounced=true;everydayLog(`🫧 ${f.p.vi} #${f.uid} và #${b.uid} chơi đuổi bắt.`);}}}
  else if(mode==='surf'){spd*=target.phase==='up'?1.10:.28;staminaRate=target.phase==='up'?-3:17;}
  else if(mode==='snooze'){spd*=.20;staminaRate=18;}
  else if(mode==='roam'||mode==='home')spd*=mode==='home'?.76:.84;
  else if(mode==='eggRaid'){a.raidEgg=target;spd*=.92;if(world.eggs.includes(target)&&target.health>0&&d<Math.max(18,fishSize(f)*.26)&&lineClear(f.x,f.y,target.x,target.y,0)&&f.biteCd<=0){const amount=Math.min(42,target.health);target.health-=amount;target.raidDamage=(target.raidDamage||0)+amount;f.hunger=Math.min(100,f.hunger+amount*.45);f.biteCd=1.7;playEat(f);soundEffect('eat',f.x,f.y);if(target.health<=0){a.raidCd=world.timeSec+16;const same=target.id===f.id;everydayLog(same?`🥚 ${f.p.vi} #${f.uid} đói/stress nên tự ăn mất trứng cùng loài!`:`🥚 ${f.p.vi} #${f.uid} ăn mất một trứng lộ thiên.`);}else a.raidCd=world.timeSec+1.8;}}
  else if(mode==='guard'){const o=target.raider,bold=target.np?.kind==='bold';spd*=bold?1.25:1.16;staminaRate=bold?-7:-5;if(world.fishes.includes(o)&&d<Math.max(35,(fishSize(f)+fishSize(o))*.38)&&lineClear(f.x,f.y,o.x,o.y,0)){const r=fishDaily(o);if(r.raidEgg===target.egg&&r.raidCd<world.timeSec+12){r.raidCd=world.timeSec+(bold?18:15);r.raidEgg=null;r.retreatUid=f.uid;r.retreatUntil=world.timeSec+(bold?4:3);if(bold&&o.hp>o.maxHp*.2){const nip=Math.max(4,Math.round((f.p?.atk||10)*.45));o.hp=Math.max(o.maxHp*.15,o.hp-nip);o.hitFlash=.2;}window.dexEvent?.(f,'guard');addPopup(f.x,f.y-24,bold?'🔥 Liều mạng giữ ổ!':'🛡️ Giữ ổ',bold?'#fb923c':'#9deacb');everydayLog(bold?`🔥 ${f.p.vi} #${f.uid} liều mạng lao húc đuổi kẻ ăn trứng!`:`🛡️ ${f.p.vi} #${f.uid} đuổi kẻ ăn trứng.`);}}}
  return {spd,staminaRate,arrive};
}
function everydayInfo(f){const a=f.everyday;if(!a||!ecologyState().enabled)return '';const b=world.fishes.find(o=>o.uid===a.buddyUid);const er=typeof speciesEggRole==='function'&&typeof EGG_ROLE_LABEL==='object'?EGG_ROLE_LABEL[speciesEggRole(f)]:'';const np=nestPersonality(f);return `${a.style} · ${np.label}${er?' · '+er:''}${b?` · Bạn bơi #${b.uid}`:''}${a.home?' · Có chỗ quen':''}`;}
function renderDailyFood(ctx){if(!world.showAtmosphere||!ecologyState().enabled)return;ctx.save();for(const p of ecologyState().patches){if(p.mass<2)continue;const n=Math.ceil(p.mass/9);ctx.fillStyle='#c4edac';for(let i=0;i<n;i++){const angle=i*2.399+p.phase+world.timeSec*.08;const rad=8+(i*13%29);ctx.globalAlpha=.10+.17*p.mass/100;ctx.beginPath();ctx.arc(p.x+Math.cos(angle)*rad,p.y+Math.sin(angle)*rad*.62,1.3+(i%3)*.5,0,Math.PI*2);ctx.fill();}}ctx.restore();}
window.toggleEveryday=()=>{const e=ecologyState();e.enabled=!e.enabled;const b=document.getElementById('btnEveryday');if(b){b.textContent=`🐟 Đời sống cá: ${e.enabled?'BẬT':'TẮT'}`;b.classList.toggle('active',e.enabled);b.setAttribute('aria-pressed',String(e.enabled));}if(!e.enabled)for(const f of world.fishes){delete f.everyday;delete f.signatureMind;resetSpeciesMind(f);}else e.nextSpeciesScan=0;};
