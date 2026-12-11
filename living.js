'use strict';
// Living World: bounded persistent relationships, ecology and tactical raid rules.
(() => {
 const active=()=>!!window.FishEconomy?.active();
 const maps={
 '601051':{name:'Hang sâu cổ đại',egg:1,food:.85,clean:1,capacity:4,cave:.7,tip:'Hang trú giảm thêm 30% sát thương Raid · +4 sức chứa · phù du mọc chậm'},
 '601120':{name:'Bờ suối thác',egg:1,food:1.1,clean:1,capacity:0,cave:1,tip:'Dòng chảy giàu O₂ · cá có Khiên Dòng Chảy ít tốn thức ăn 18%'},
 '201014':{name:'Rừng rong xanh',egg:1.25,food:1.4,clean:1.12,capacity:6,cave:1,tip:'Ấp +25% · phù du +40% · lọc +12% · cá đàn hồi sinh sản nhanh +15% · +6 sức chứa'},
 '601001':{name:'Vũng đầm lợ',egg:1.12,food:1.15,clean:.78,capacity:0,cave:1,tip:'Ấp nhanh +12% · cá tầng đáy ít tốn thức ăn · lọc nước chậm -22%'}
 };
 const raids={
 boss_shark:{name:'Huyết Săn',tip:'Cá bị chảy máu chịu thêm sát thương. Giáp, tank và cá chữa trị giảm tổn thất.'},
 boss_kraken:{name:'Xúc Tu Quần Đàn',tip:'Cá đứng sát nhiều đồng loại chịu sát thương cao. Đàn phân tán, hang trú và cá cảnh giới khắc chế.'},
 boss_angler:{name:'Màn Đêm',tip:'Cá không có sonar hoặc mắt xuyên tối đánh yếu hơn. Cá cảnh giới gần đó giúp định vị.'},
 boss_judge:{name:'Cân Linh Hồn',tip:'Cá Lv.4–5 bị phán xét nặng hơn. Nhiều chiến binh cấp thấp và ngắt chiêu có lợi.'},
 boss_naga:{name:'Độc Thủy',tip:'Nước bẩn làm độc mạnh hơn; cá giải độc và bác sĩ gần đó giảm sát thương.'},
 boss_witch:{name:'Lời Nguyền',tip:'Đội hình chỉ có một nhóm chiến đấu bị giảm sát thương. Phối hợp chiến binh + săn mồi.'},
 boss_dragon_rider:{name:'Thiêu Ổ',tip:'Trứng mất máu theo nhịp lửa. Cá giữ ổ và Lồng ấp bảo vệ chúng.'},
 mushroom_plague:{name:'Bào Tử',tip:'Bể đông vượt tải sinh học dễ nhiễm độc. Cá ăn rong, chích tê và miễn dịch mạnh diệt nấm tốt.'},
 treasure_mimic:{name:'Giáp Kho Báu',tip:'Cá giáp và chiến binh gây thêm sát thương lên rương.'},
 rescue_drifter:{name:'Cá Lạc Bầy',tip:'Rải thức ăn gần cá lạc hoặc dùng Trị Nấm / Cấp cứu để thu nhận vào đàn (+100 xu)!'}
 };
 const map=()=>maps[world.bgId]||maps['601051'];
 const dist2=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const mind=f=>{if(!f.socialLife||typeof f.socialLife!=='object')f.socialLife={trust:{},rivals:{},leader:null,raidSurvived:0,losses:0,guards:0};const s=f.socialLife;if(!s.trust||typeof s.trust!=='object')s.trust={};if(!s.rivals||typeof s.rivals!=='object')s.rivals={};return s;};
 const add=(o,k,n,cap=100)=>{o[k]=clamp((Number(o[k])||0)+n,0,cap);};
 const trim=(o,valid,max=8)=>{for(const k of Object.keys(o))if(!valid.has(Number(k))||!Number.isFinite(o[k])||o[k]<=0)delete o[k];for(const k of Object.keys(o).sort((a,b)=>o[b]-o[a]).slice(max))delete o[k];};
 const peaceful=f=>!f.isBoss&&!f.isKeeper&&!f.postSpawn&&!hunter(f)&&!hasTrait(f,'finNip');
 let next=0,lastTime=-1,raidCache=new Map(),groups=0;
 function scan(){if(!active())return;const now=world.timeSec;if(now<lastTime){next=0;raidCache.clear();}lastTime=now;if(now<next)return;next=now+1;
  const fs=world.fishes,ids=new Set(fs.map(f=>f.uid));raidCache=new Map();groups=new Set(fs.filter(f=>['fighter','predator'].includes(f.p.group)).map(f=>f.p.group)).size;
  for(const f of fs){const s=mind(f),near=fs.filter(o=>o!==f&&dist2(f,o)<190&&!o.onDryRock);trim(s.trust,ids);trim(s.rivals,ids);
    for(const o of near){if(peaceful(f)&&peaceful(o)&&(f.id===o.id||(f.p.group==='fighter'&&o.p.group!=='fighter'))&&f.hunger>55&&o.hunger>55&&!f.memory?.alarm&&!o.memory?.alarm&&!window.isMajorDangerEvent?.()){const was=s.trust[o.uid]||0;add(s.trust,o.uid,2+(f.genes.socialGene??.5)*2);if(was<60&&s.trust[o.uid]>=60)everydayLog(`🤝 ${f.p.vi} #${f.uid} tin tưởng #${o.uid}.`);}}
    trim(s.trust,ids);for(const k of Object.keys(s.rivals))s.rivals[k]=Math.max(0,s.rivals[k]-.08);
    const peers=[f,...near.filter(o=>o.id===f.id&&peaceful(o))];const score=o=>(o.level||1)*12+Math.min(8,mind(o).raidSurvived||0)*6+o.hp/o.maxHp*8+(o.genes.courageGene??.5)*5-o.uid*.00001;
    if(peaceful(f)&&speciesProfile(f).school&&peers.length>=3){peers.sort((a,b)=>score(b)-score(a));s.leader=peers[0].uid;}else s.leader=null;
    const detox=near.some(o=>hasTrait(o,'doctorFish')||hasTrait(o,'stingAura')&&o.p.group==='support');
    const sight=near.some(o=>hasTrait(o,'clearSight')||hasTrait(o,'blindSonar')||hasTrait(o,'alarmLeader'));
    raidCache.set(f.uid,{crowd:near.length,detox,sight,guard:near.some(o=>hasTrait(o,'bossTaunt'))});
  }
 }
 function hurt(v,a,d){if(!active()||!a||!v||d<=0||a===v)return;const s=mind(v);add(s.rivals,a.uid,d/v.maxHp*75+4);delete s.trust[a.uid];delete mind(a).trust[v.uid];}
 function lost(v,a){if(!active())return;for(const f of world.fishes){if(f===v)continue;const s=mind(f);if((s.trust[v.uid]||0)>=35||f.lineage===v.lineage){s.losses=(s.losses||0)+1;if(a&&a!==f){add(s.rivals,a.uid,55);rememberSpeciesPlace(f,'danger',v.x,v.y,3);}}delete s.trust[v.uid];delete s.rivals[v.uid];}}
 function choices(f,others,offer,ctx){if(!active()||f.onDryRock||f.isBoss||f.postSpawn||f.exhausted||f.isFrenzy||ctx.threat||ctx.hpRatio<.58||f.hunger<65||window.isMajorDangerEvent?.())return;const s=mind(f);if(peaceful(f)&&dailySwimmer(f)){const wasB=ctx.oldIntent==='buddy';const b=others.find(o=>o.uid===s.leader&&o.id===f.id&&peaceful(o)&&dist2(f,o)>(wasB?68:138)&&dist2(f,o)<480);if(b)offer('buddy',37+(wasB?6:0),nearestFree(b.x-b.facing*90,b.y+(f.uid%2?40:-40),fishRadius(f)));const friend=others.find(o=>(s.trust[o.uid]||0)>=60&&peaceful(o)&&dist2(f,o)>(wasB?62:125)&&dist2(f,o)<380);if(friend)offer('buddy',39+(wasB?6:0),nearestFree(friend.x-friend.facing*70,friend.y+(f.uid%2?35:-35),fishRadius(f)));}
  // A bonded fighter protects a smaller ally, never attacks its own species for this purpose.
  if(f.p.group==='fighter'&&(f.genes.courageGene??.5)>.38){const ward=others.find(o=>(s.trust[o.uid]||0)>=45&&o.memory?.alarm&&dist2(f,o)<300);const rival=ward&&others.find(o=>o.uid===ward.memory.alarm.uid&&o.id!==f.id&&dist2(f,o)<300&&fishSize(o)<fishSize(f)*1.3);if(rival)offer('bodyguard',106,rival);}
  if(f.p.group==='fighter'&&!hunter(f)){const rival=others.find(o=>(s.rivals[o.uid]||0)>65&&dist2(f,o)<160&&fishSize(o)<fishSize(f)*1.05&&o.id!==f.id);if(rival)offer('grudge',72,rival);}
 }
 function counter(f,raw,opts){if(!active()||!window.isRaidEvent?.()||opts.allowWipe)return raw;const key=eventState.active,c=raidCache.get(f.uid)||{};let m=1;
  if(key==='boss_shark'&&f.eventBleed>0)m*=1.2;
  if(key==='boss_kraken'&&!f.hiddenInCave)m*=1+Math.min(.55,(c.crowd||0)*.095)*(c.sight?.55:1);
  if(key==='boss_judge')m*=1+Math.max(0,(f.level||1)-3)*.20;
  if(key==='boss_naga'||key==='mushroom_plague')m*=clamp(1+world.nh3*.008,1,1.6)*(c.detox?.68:1)/clamp(f.genes.immuneGene,.85,1.5);
  if(key==='mushroom_plague')m*=1+Math.max(0,FishEconomy.load()/Math.max(1,FishEconomy.capacity())-.72)*.75;
  if(f.hiddenInCave)m*=map().cave;
  m*=1-Math.min(.12,(mind(f).raidSurvived||0)*.025);
  return raw*m;
 }
 function attack(a,d,f){if(!active()||!f||!world.fishes.includes(f))return d;const k=eventState.active,c=raidCache.get(f.uid)||{};let m=1;
  if(k==='boss_angler'&&!hasTrait(f,'blindSonar')&&!hasTrait(f,'clearSight'))m*=(c.sight||(window.Reef?.glowAt?.(f.x,f.y)||0)>.2)?.92:.65;
  if(k==='boss_witch')m*=groups>=2?1.12:.72;
  if(k==='mushroom_plague'&&(hasTrait(f,'plantGrazer')||hasTrait(f,'stingAura')||hasTrait(f,'algaeEater')))m*=1.4;
  if(k==='treasure_mimic'&&(hasTrait(f,'armored')||f.p.group==='fighter'))m*=1.2;
  return d*m*(1+Math.min(.10,(mind(f).raidSurvived||0)*.02));
 }
 function raidTick(){if(!active()||eventState.active!=='boss_dragon_rider')return;const a=eventState.actors[0];if(!a||a.hp<=0)return;if(!Number.isFinite(a.nextNestFire))a.nextNestFire=eventState.elapsed+9;if(eventState.elapsed<a.nextNestFire)return;a.nextNestFire=eventState.elapsed+9;const nestProtect=1-(window.FishEconomy?.upgradeLevel?.('nest')||0)*.25;let hit=0;for(const e of world.eggs){const defended=world.fishes.some(f=>dist2(e,f)<190&&(hasTrait(f,'nurseryAura')||speciesEggCare(f)&&[e.parent.uid,e.mate.uid].includes(f.uid)));e.health-=(defended?7:26)*nestProtect;hit++;}if(hit)addLog('🔥 Lửa Hắc Long quét '+hit+' trứng. Cá giữ ổ & Lồng ấp giảm thiệt hại.','kill');}
 function formation(f,a,ang,r,windup){if(!active())return {ang,r};const k=eventState.active;const experienced=Math.min(6,mind(f).raidSurvived||0);if(windup){r+=experienced*14+(1-(f.genes.courageGene??.5))*45;if(k==='boss_kraken')r+=65;}else if(k==='boss_kraken'&&f.biteCd>.15){ang=f.uid*2.399963+world.timeSec*.08;r+=50;}return {ang,r};}
 function survived(){if(active())for(const f of world.fishes){const s=mind(f);s.raidSurvived=(s.raidSurvived||0)+1;}}
 function info(f){if(!active())return '';const s=mind(f),best=Object.keys(s.trust).sort((a,b)=>s.trust[b]-s.trust[a])[0],r=Object.keys(s.rivals).sort((a,b)=>s.rivals[b]-s.rivals[a])[0];return `Dũng cảm ${Math.round((f.genes.courageGene??.5)*100)}% · Qua Raid ${s.raidSurvived||0} · Mất bạn/dòng ${s.losses||0}${best&&s.trust[best]>=35?' · Tin #'+Number(best)+' ('+Math.round(s.trust[best])+'%)':''}${r?' · Thù #'+Number(r):''}${s.leader?' · '+(s.leader===f.uid?'Đầu đàn':'Theo #'+s.leader):''}`;}
 function ui(nextEvent){if(!active())return;const cd=Math.ceil(world.disaster?.cooldown||0);const k=eventState.active||(cd<=35?nextEvent:null);const rule=k?raids[k]:null;const threat=k?window.DISASTER_THREATS?.[k]:null;const hint=document.getElementById('ecoRaidHint');if(hint)hint.textContent=threat?('Đe dọa '+threat.level+'/5 · '+threat.label+' · '+threat.tip):rule?(rule.name+' · '+rule.tip):'Giữ nước sạch, gây giống qua Tiệm Mira & nâng cấp bể khi đủ xu.';const b=document.getElementById('ecoBiome');if(b)b.textContent=map().name+' · '+map().tip;}
 function aura(ctx){if(!active()||!world.showAtmosphere)return;ctx.save();ctx.lineWidth=1.8;for(const f of world.fishes){if(f.onDryRock||f.hiddenInCave)continue;let color=null,r=0;if(hasTrait(f,'bossTaunt')&&window.isRaidEvent?.()){color='#f8d58a';r=170;}else if(hasTrait(f,'clearSight')&&window.isRaidEvent?.()){color='#91daff';r=190;}else if((hasTrait(f,'stingAura')&&f.p.group==='support')||hasTrait(f,'doctorFish')){color='#80f3b4';r=190;}else if(hasTrait(f,'nurseryAura')){color='#b6edcc';r=120;}if(!color)continue;ctx.globalAlpha=.13+.05*Math.sin(world.timeSec*2+f.uid);ctx.strokeStyle=color;ctx.beginPath();ctx.ellipse(f.x,f.y,r,r*.7,0,0,Math.PI*2);ctx.stroke();}ctx.restore();}
 window.LivingWorld={map,raids,scan,hurt,lost,choices,counter,attack,raidTick,formation,survived,info,ui,aura,mind,active,reset:()=>{next=0;lastTime=-1;raidCache.clear();groups=0;}};
})();
