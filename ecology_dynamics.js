'use strict';
// Tank-wide emergent ecology. Periodic decisions; movement and damage remain in Utility AI.
(() => {
 const defs={gentle:['Thuần Tính',.32],tyrant:['Độc Tôn',.12],social:['Quen Bầy',.24],open:['Ưa Khoảng Thoáng',.35],shift:['Đảo Nhịp',.30],omnivore:['Dạ Dày Tạp',.35],guardian:['Kẻ Bảo Hộ',.28]};
 const clans=[[1014243,1014252,1014599],[1013092,1013375,1013427],[1014533,1013648,1013546],[1013129,1013921]];
 const group=id=>clans.findIndex(a=>a.includes(+id));
 const rival=(a,b)=>a.id!==b.id&&group(a.id)>=0&&group(a.id)===group(b.id);
 const normal=f=>f&&f.hp>0&&!f.isBoss&&!f.isKeeper&&!f.isArenaNpc&&!f.onDryRock&&!f.postSpawn;
 const warrior=f=>normal(f)&&['fighter','predator'].includes(f.p.group);
 const raw=(f,k)=>f.p?.traits?.includes(k);
 const has=(f,k)=>{const a=f?.genes?.instincts;return !!(a&&a.length&&a.includes(k));};
 const cleanGenes=g=>Array.isArray(g?.instincts)?[...new Set(g.instincts.filter(k=>Object.hasOwn(defs,k)))].filter((k,i,a)=>!(k==='tyrant'&&a.includes('gentle'))).slice(0,2):[];
 const labels=f=>cleanGenes(f?.genes).map(k=>defs[k][0]);
 const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y), n=()=>world.timeSec||0, clampN=(x,a,b)=>Math.max(a,Math.min(b,x));
 const active=()=>world.everyday?.enabled!==false;
 const crisis=()=>!!(window.isRaidEvent?.()||window.isMajorDangerEvent?.()||window.isSirenPeaceActive?.()||window.isBloodMoonActive?.());
 const mind=f=>f.dynamics||(f.dynamics={stress:0,relations:{},wins:0,crowns:0,protections:0,retreatUntil:0});
 const state=()=>world.dynamics||(world.dynamics={map:world.bgId,apex:null,vacantUntil:0,nextChallenge:0,pairs:{},local:{}});
 const name=f=>String(f.name||f.p.vi).replace(/[<>]/g,'').slice(0,50);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const story=(msg,fs=[])=>window.Ecosystem?.recordExternal?.('dynamics',msg,fs);
 const caveNeed=f=>!has(f,'open')&&(raw(f,'territorial')||raw(f,'caveAmbush')||raw(f,'blindSonar'));
 const owns=f=>normal(f)&&caveNeed(f)&&(raw(f,'territorial')||raw(f,'caveAmbush')||(group(f.id)===0));
 const warden=f=>warrior(f)&&(raw(f,'bossTaunt')||has(f,'guardian'));
 const nightNative=f=>!!(raw(f,'nocturnal')||raw(f,'blindSonar')||speciesProfile(f).style==='night');
 const nightActive=f=>nightNative(f)!==has(f,'shift');
 // Existing night-sensitive code expects physical night for native nocturnal fish, reversed for shifted fish.
 const effectiveNight=(f,isNight)=>has(f,'shift')?!isNight:isNight;
 const asleep=f=>{const h=world.dayFloat*24;return has(f,'shift')?(nightActive(f)?h>=8&&h<18:h>=21||h<5):!!f.ecoMind?.sleep;};
 const power=f=>fishSize(f)*(f.p.atk||10)**.55*(f.maxHp||1)**.25*(1+(f.level-1)*.14)*(1+Math.min(12,(f.kills||0)+(f.dynamics?.wins||0))*.035);
 const relation=(a,b)=>a.dynamics?.relations?.[b.uid]?.score||0;
 function adjust(a,b,v){if(!normal(a)||!normal(b)||a===b)return;const m=mind(a),r=m.relations[b.uid]||{score:0};r.score=clampN(r.score+v,-100,100);r.at=n();m.relations[b.uid]=r;const keys=Object.keys(m.relations).sort((x,y)=>Math.abs(m.relations[y].score)-Math.abs(m.relations[x].score)||m.relations[y].at-m.relations[x].at);for(const k of keys.slice(8))delete m.relations[k];}
 const trusted=(a,b)=>relation(a,b)>=58&&relation(b,a)>=58;
 let frameTime=-1,frameDocs=[],frameWardens=[],frameHasPairs=false,nearDocCache=new Map();
 function ensureFrame(){const t=n();if(t===frameTime)return;frameTime=t;nearDocCache.clear();frameDocs=[];frameWardens=[];const fs=world.fishes||[];for(let i=0;i<fs.length;i++){const o=fs[i];if(!normal(o)||o.onDryRock)continue;if(raw(o,'doctorFish'))frameDocs.push(o);if(warden(o)&&o.hp/o.maxHp>.65)frameWardens.push(o);}const p=world.dynamics?.pairs;frameHasPairs=!!(p&&Object.keys(p).length);}
 const nearDoc=f=>{ensureFrame();if(!frameDocs.length)return false;const hit=nearDocCache.get(f.uid);if(hit!==undefined)return hit;let ok=false;for(let i=0;i<frameDocs.length;i++){const o=frameDocs[i];if(Math.abs(f.x-o.x)<150&&Math.abs(f.y-o.y)<150&&d(f,o)<150&&lineClear(f.x,f.y,o.x,o.y,0)){ok=true;break;}}nearDocCache.set(f.uid,ok);return ok;};
 const patient=f=>f.ichTimer>0||f.venomTimer>0||f.hp/f.maxHp<.78||f.intent==='seekDoc'||f.intent==='heal';
 const pairKey=(a,b)=>a.uid<b.uid?`${a.uid}:${b.uid}`:`${b.uid}:${a.uid}`;
 const getPair=(a,b)=>{ensureFrame();return frameHasPairs?state().pairs[pairKey(a,b)]:undefined;};
 function allowed(f,o,mode){if(!active()||!normal(f)||!normal(o)||mode==='duel'||window.isBloodMoonActive?.())return true;
  if(crisis())return false;
  // Sanctuary covers doctor and patients, not the entire tank; emergency hunger still respects doctor.
  if(raw(f,'doctorFish'))return false;
  if(raw(o,'doctorFish')&&f.hunger>20&&mode!=='ecoGuard')return false;
  if(mode!=='ecoGuard'&&((!raw(f,'doctorFish')&&patient(f)&&nearDoc(f))||(!raw(o,'doctorFish')&&patient(o)&&nearDoc(o))))return false;
  if(mode==='ecoGuard')return true;
  if(warden(f)&&o.p.group==='prey'&&f.hunger>=30)return false;
  const ongoing=getPair(f,o);if(ongoing?.stage>0&&mode!=='ecoFight'&&f.hunger>=20)return false;
  if(mind(f).retreatUntil>n()&&mind(f).retreatUid===o.uid)return false;
  if(trusted(f,o)&&f.hunger>12)return false;
  if(has(f,'gentle')&&(rival(f,o)||f.hunger>=45)&&mode!=='bodyguard')return false;
  if(has(f,'omnivore')&&f.hunger>=45&&mode==='hunt'&&!has(f,'tyrant'))return false;
  if(rival(f,o)&&has(o,'gentle')&&f.hunger>=40)return false;
  if(rival(f,o)&&getPair(f,o)?.coolUntil>n()&&f.hunger>20)return false;
  if(rival(f,o)&&!has(f,'tyrant')&&f.hunger>=35&&mode!=='ecoFight'&&mode!=='bodyguard'&&mode!=='grudge')return false;
  if(asleep(f)&&f.hunger>=28&&mode!=='bodyguard')return false;
  return true;
 }
 function caveValid(f,c){return c&&fishRadius(f)<=c.maxRadius&&!blocked(c.x,c.y,fishRadius(f));}
 function setOwner(c,f){const idx=world.caves.indexOf(c);for(const a of world.caves)if(a.ownerUid===f.uid&&a!==c){a.ownerUid=null;if(a.site)a.site.ownerUid=null;}c.ownerUid=f.uid;if(c.site)c.site.ownerUid=f.uid;f.homeCaveIdx=idx;}
 function caves(){if(!active())return false;const fs=world.fishes.filter(normal),by=new Map(fs.map(f=>[f.uid,f]));for(const [i,c] of world.caves.entries()){const f=by.get(c.ownerUid);if(!f||!owns(f)||!caveValid(f,c)||f.homeCaveIdx!==i){c.ownerUid=null;if(c.site)c.site.ownerUid=null;}}
  for(const f of fs){if(!caveNeed(f)){if(has(f,'open'))f.homeCaveIdx=-1;continue;}const cur=world.caves[f.homeCaveIdx];if(caveValid(f,cur)&&(cur.ownerUid===f.uid||cur.ownerUid==null)){if(owns(f))setOwner(cur,f);continue;}
   const free=world.caves.filter(c=>caveValid(f,c)&&c.ownerUid==null).sort((a,b)=>d(f,a)-d(f,b))[0];if(free){f.homeCaveIdx=world.caves.indexOf(free);if(owns(f))setOwner(free,f);}else f.homeCaveIdx=-1;
  }return true;
 }
 function contested(a,b){if(group(a.id)!==0)return null;const c=world.caves.find(c=>(c.ownerUid===a.uid||c.ownerUid===b.uid)&&caveValid(c.ownerUid===a.uid?b:a,c));if(!c)return null;const challenger=c.ownerUid===a.uid?b:a;return challenger.homeCaveIdx<0&&d(challenger,c)<340?c:null;}
 function begin(a,b,kind,c){const s=state(),k=pairKey(a,b);if(s.pairs[k]?.coolUntil>n()||Object.values(s.pairs).some(p=>p.stage===3&&(p.a===a.uid||p.b===a.uid||p.a===b.uid||p.b===b.uid)))return null;
  const p=s.pairs[k]={a:a.uid,b:b.uid,kind,stage:1,since:n(),seen:n(),until:n()+35,heat:0,caveOwner:c?.ownerUid??null};story(`${name(a)} cảnh cáo ${name(b)} (${kind==='apex'?'thách ngôi':'tranh sinh cảnh'}).`,[a,b]);window.addPopup?.(a.x,a.y-30,kind==='apex'?'⚔️ Khiêu chiến Bá Chủ!':'⚠️ Tranh lãnh địa!','#fb923c');return p;
 }
 function finish(p,w,l){if(p.stage===0)return;p.stage=0;p.coolUntil=n()+65;p.seen=n();if(!w||!l)return;const m=mind(w),lm=mind(l);m.wins++;lm.retreatUid=w.uid;lm.retreatUntil=n()+35;l.huntTarget=null;l.dashLeft=0;l.memory.grudge=null;l.memory.alarm={uid:w.uid,until:n()+6};adjust(l,w,-24);adjust(w,l,-10);
  if(p.kind==='apex'&&state().apex===l.uid){state().apex=w.uid;mind(w).crowns++;state().nextChallenge=n()+65;story(`${name(w)} đoạt ngôi Bá Chủ từ ${name(l)}.`,[w,l]);window.addPopup?.(w.x,w.y-36,'👑 Bá Chủ mới!','#fde047');}
  else {const c=world.caves.find(c=>c.ownerUid===p.caveOwner);if(c&&caveValid(w,c)&&owns(w)){if(c.ownerUid===l.uid){l.homeCaveIdx=-1;setOwner(c,w);}}story(`${name(w)} thắng cuộc tranh chấp; ${name(l)} rút lui.`,[w,l]);}
 }
 let next=0,last=-1,waterCells=[];
 // Small water-quality field, recomputed at the ecology cadence, not per fish pair.
 function rebuildWater(){waterCells=Array.from({length:32},()=>0);for(const c of world.corpses||[]){if(c.mass<=0)continue;for(let j=0;j<4;j++)for(let i=0;i<8;i++){const x=(i+.5)*world.w/8,y=(j+.5)*world.h/4;waterCells[j*8+i]+=Math.max(0,1-Math.hypot(x-c.x,y-c.y)/420)*Math.min(12,4+8*c.mass/Math.max(1,c.maxMass||c.mass));}}waterCells=waterCells.map(v=>Math.min(18,v));}
 function localPollution(x,y){if(!active()||!waterCells.length)return 0;const fx=clampN(x/world.w*8-.5,0,7),fy=clampN(y/world.h*4-.5,0,3),i=Math.floor(fx),j=Math.floor(fy),u=fx-i,v=fy-j;const a=waterCells[j*8+i],b=waterCells[j*8+Math.min(7,i+1)],c=waterCells[Math.min(3,j+1)*8+i],e=waterCells[Math.min(3,j+1)*8+Math.min(7,i+1)];return (a*(1-u)+b*u)*(1-v)+(c*(1-u)+e*u)*v;}
 function scan(){if(!active())return;const s=state(),now=n();if(now<last||s.map!==world.bgId){s.map=world.bgId;s.pairs={};s.local={};next=0;}last=now;if(now<next)return;next=now+2;rebuildWater();
  const fs=world.fishes.filter(normal),by=new Map(fs.map(f=>[f.uid,f])),ws=fs.filter(warrior),raid=crisis();
  for(const f of fs){const m=mind(f);for(const [uid,r] of Object.entries(m.relations)){if(!by.has(+uid))delete m.relations[uid];else if(now-r.at>100)r.score*=.985;}
   const env=sampleEnv(f.x,f.y),crowd=fs.filter(o=>o!==f&&d(f,o)<170).length,hostile=fs.filter(o=>o!==f&&rival(f,o)&&d(f,o)<230&&canSee(f,o)&&!trusted(f,o)&&!has(f,'gentle')&&!has(o,'gentle')&&!asleep(o)).length;
   const load=window.FishEconomy?.active?.()?FishEconomy.load()/Math.max(1,FishEconomy.capacity()):fs.length/50;
   const target=clampN(Math.max(0,load-.8)*50+Math.max(0,crowd-(has(f,'social')?8:3))*7+hostile*15+(caveNeed(f)&&f.homeCaveIdx<0?20:0)+Math.max(0,env.nh3-30)*.65+Math.max(0,40-env.o2)*.8+(f.memory?.alarm?15:0),0,100);
   m.stress=clampN(m.stress+(target-m.stress)*.18,0,100);if(m.stress>80&&env.nh3>40&&f.ichTimer<=0&&!warrior(f)&&Math.random()<.025)f.ichTimer=18;
  }
  for(let i=0;i<fs.length;i++)for(let j=i+1;j<fs.length;j++){const a=fs[i],b=fs[j];if(d(a,b)>190||!canSee(a,b)||!canSee(b,a)||raid)continue;const hostile=rival(a,b)&&!has(a,'gentle')&&!has(b,'gentle');if(!a.huntTarget&&!b.huntTarget&&!a.memory?.alarm&&!b.memory?.alarm&&a.hunger>65&&b.hunger>65){const young=a.age<80&&b.age<80;const delta=young?2.8:hostile?.45:1.1;adjust(a,b,delta);adjust(b,a,delta);}}
  const ranked=ws.slice().sort((a,b)=>power(b)-power(a)||a.uid-b.uid);
  if(s.apex!=null&&!by.has(s.apex)){s.apex=null;s.vacantUntil=now+(window.Tides?.dayLength?.()??72);story('Ngôi Bá Chủ bỏ trống. Bể bước vào thời kỳ tranh ngôi.');}
  if(!raid&&s.apex==null&&now>=s.vacantUntil&&ranked.length){s.apex=ranked[0].uid;mind(ranked[0]).crowns++;s.nextChallenge=now+55;story(`${name(ranked[0])} trở thành Bá Chủ.`,[ranked[0]]);window.addPopup?.(ranked[0].x,ranked[0].y-36,'👑 Bá Chủ mới!','#fde047');}
  const apex=by.get(s.apex),prevLocal=s.local||{};s.local={};const regionOf=f=>(f.y<WATER_TOP+(world.h-WATER_TOP)*.30?'surface':f.y>world.h*.70?'bottom':'middle')+':'+Math.min(2,Math.max(0,Math.floor(f.x/world.w*3)));for(const f of ranked){const key=regionOf(f),old=by.get(prevLocal[key]);if(!s.local[key])s.local[key]=old&&regionOf(old)===key&&power(old)>=power(f)*.85?old.uid:f.uid;}
  if(!raid&&apex&&now>=s.nextChallenge&&!has(apex,'gentle')&&apex.hp/apex.maxHp>.65){const ch=ranked.find(f=>f!==apex&&!has(f,'gentle')&&!trusted(f,apex)&&f.hp/f.maxHp>.78&&f.stamina>65&&(power(f)>=power(apex)*.85||has(f,'tyrant')&&power(f)>=power(apex)*.65));if(ch){if(begin(ch,apex,'apex'))s.nextChallenge=now+65;}}
  if(!raid)for(let i=0;i<ws.length;i++)for(let j=i+1;j<ws.length;j++){const a=ws[i],b=ws[j];if(!rival(a,b)||has(a,'gentle')||has(b,'gentle')||trusted(a,b)||asleep(a)||asleep(b)||d(a,b)>230||!canSee(a,b)||!canSee(b,a))continue;const c=contested(a,b);if(group(a.id)===0&&!c)continue;if(group(a.id)===1&&Math.max(a.y,b.y)>WATER_TOP+(world.h-WATER_TOP)*.4)continue;if(group(a.id)===2&&(!world.kelps.some(k=>k.hp>25&&d(a,k)<300&&d(b,k)<300)&&!world.caves.some(c=>d(a,c)<220&&d(b,c)<220)))continue;if(!getPair(a,b)||getPair(a,b).stage===0&&getPair(a,b).coolUntil<=now)begin(a,b,'territory',c);}
  for(const [key,p] of Object.entries(s.pairs)){const a=by.get(p.a),b=by.get(p.b);if(!a||!b){delete s.pairs[key];continue;}if(p.stage===0){if(p.coolUntil+120<now)delete s.pairs[key];continue;}if(raid){p.until+=2;p.since+=2;continue;}if(trusted(a,b)||has(a,'gentle')||has(b,'gentle')||now>p.until){finish(p);continue;}if(a.hp/a.maxHp<.34||b.hp/b.maxHp<.34){if(p.stage===3){const loser=a.hp/a.maxHp<b.hp/b.maxHp?a:b;finish(p,loser===a?b:a,loser);}else finish(p);continue;}if(asleep(a)||asleep(b))continue;
   if(d(a,b)<210&&canSee(a,b)&&canSee(b,a)){p.heat+=2*(s.vacantUntil>now?1.6:1)*(1+(mind(a).stress+mind(b).stress)/200);p.seen=now;if(p.stage===1&&p.heat>=5){p.stage=2;story(`${name(a)} và ${name(b)} đối đầu.`,[a,b]);}if(p.stage===2&&p.heat>=13&&!Object.values(s.pairs).some(q=>q!==p&&q.stage===3&&[q.a,q.b].some(uid=>uid===a.uid||uid===b.uid))){p.stage=3;story(`${name(a)} giao chiến với ${name(b)}.`,[a,b]);}}else if(p.kind!=='apex'&&now-p.seen>9)finish(p);
  }
  const keys=Object.keys(s.pairs).sort((a,b)=>s.pairs[b].stage-s.pairs[a].stage||s.pairs[b].seen-s.pairs[a].seen);for(const k of keys.slice(80))delete s.pairs[k];
 }
 function choices(f,others,offer,ctx){if(!active()||!normal(f)||crisis()||f.exhausted||f.wounded||ctx.hungry)return;ensureFrame();const m=mind(f),s=state(),a=others.find(o=>o.uid===s.apex);
  if(m.retreatUntil>n()){const o=others.find(o=>o.uid===m.retreatUid);if(o&&d(f,o)<240)offer('flee',138,o);}
  if(warden(f)&&f.hp/f.maxHp>.55){const enemy=others.find(o=>normal(o)&&o!==f&&!(o.nipRetreat>0)&&d(f,o)<280&&power(o)<power(f)*1.4&&others.some(v=>v!==o&&normal(v)&&d(f,v)<230&&d(v,o)<210&&(v.p.group==='prey'||raw(v,'doctorFish')||v.age<38)&&fishSize(v)<fishSize(f)*.86&&(o.huntTarget===v.uid||v.memory?.alarm?.uid===o.uid)));if(enemy){offer('ecoGuard',143,enemy);return;}
   const egg=world.eggs.find(e=>d(f,e)<210);const raider=egg&&others.find(o=>o.everyday?.raidEgg===egg&&d(f,o)<220);if(raider){offer('ecoGuard',133,raider);return;}}
  if(warrior(f)&&f.hp/f.maxHp>.55){const doc=others.find(o=>raw(o,'doctorFish')&&d(f,o)<300&&relation(f,o)>=40&&o.memory?.alarm);const enemy=doc&&others.find(o=>o.uid===doc.memory.alarm.uid&&d(f,o)<320&&power(o)<power(f)*1.45);if(enemy){offer('ecoGuard',141,enemy);return;}}
  if(warrior(f)&&!has(f,'gentle')){const p=Object.values(s.pairs).find(p=>p.stage>0&&(p.a===f.uid||p.b===f.uid));const o=p&&others.find(o=>o.uid===(p.a===f.uid?p.b:p.a));if(o&&allowed(f,o,'ecoFight')&&!asleep(o)&&!asleep(f)){if(p.stage===3)offer('ecoFight',125,o);else if(p.kind==='apex'||d(f,o)<260){const q=nearestFree(o.x+(f.x>=o.x?1:-1)*(p.stage===1?120:75),o.y+(f.uid%2?24:-24),fishRadius(f));offer('ecoWarn',p.kind==='apex'?89:79,q);}}}
  if(ctx.threat){if(f.p.group==='prey'&&frameWardens.length){const guard=frameWardens.find(o=>o!==f&&d(f,o)<230&&d(o,ctx.threat)>d(f,ctx.threat)+35&&canSee(f,o));if(guard)offer('ecoFollow',148,nearestFree(guard.x+(guard.x-ctx.threat.x>=0?1:-1)*70,guard.y,fishRadius(f)));}return;}
  if(!warrior(f)&&m.stress>70&&f.hunger>55){const q=shelter(f,ctx.floorY??(world.h-SAND_H-18));if(q&&d(f,q)>55&&sampleEnv(q.x,q.y).o2>35)offer('ecoRest',78,q);}
  if(has(f,'social')&&f.hunger>72){const peers=others.filter(o=>o.id===f.id&&normal(o)&&d(f,o)<400&&!o.huntTarget);if(peers.length>=2){const q=nearestFree(peers.reduce((a,o)=>a+o.x,0)/peers.length,peers.reduce((a,o)=>a+o.y,0)/peers.length,fishRadius(f));if(d(f,q)>100)offer('ecoFollow',56,q);}}
  if(has(f,'shift')&&asleep(f)&&f.hunger>60){const q=nearestFree(f.x,f.y,fishRadius(f));offer('ecoRest',87,q);}
  if(f.p.group==='prey'&&f.hunger>55&&frameWardens.length){let guard=null,bestD=420;for(let i=0;i<frameWardens.length;i++){const o=frameWardens[i];if(o===f)continue;const dd=d(f,o);if(dd<bestD){bestD=dd;guard=o;}}if(guard&&bestD>110&&!(guard.huntTarget===f.uid))offer('ecoFollow',54,nearestFree(guard.x-guard.facing*85,guard.y+((f.uid%5)-2)*20,fishRadius(f)));}
  if(warrior(f)&&a&&a!==f&&d(f,a)<160&&power(f)<power(a)*.70&&!getPair(f,a)?.stage&&!has(f,'tyrant'))offer('ecoYield',69,nearestFree(f.x+(f.x-a.x||1)*1.2,f.y+(f.y-a.y||1)*1.2,fishRadius(f)));
 }
 function damage(f,o,mode,amount){if(!active()||!normal(f)||!normal(o)||mode==='duel')return amount;if(mode==='ecoGuard'){if(amount>0){const m=mind(f);m.protections++;if(!f._guardPopAt||n()-f._guardPopAt>9){f._guardPopAt=n();window.addPopup?.(f.x,f.y-30,'🛡️ Cứu đồng loại!','#38bdf8');}o.giveUpUid=o.huntTarget;o.giveUpUntil=n()+8;o.huntTarget=null;o.dashLeft=0;o.nipRetreat=2;o.nipVictim=f.uid;if(o.everyday){o.everyday.raidEgg=null;o.everyday.raidCd=n()+15;}for(const v of world.fishes)if(v.memory?.alarm?.uid===o.uid&&d(v,f)<240){adjust(v,f,9);adjust(f,v,5);}return Math.min(amount*.65,Math.max(0,o.hp-o.maxHp*.25));}}
  if(mode==='ecoFight'){const p=getPair(f,o);if(!p||p.stage!==3)return 0;const lethal=has(f,'tyrant')||mind(f).stress>90&&mind(o).stress>85;const dmg=amount*(lethal?1:.78);if(o.hp-dmg<=o.maxHp*.30&&!lethal){finish(p,f,o);return Math.min(dmg,Math.max(0,o.hp-o.maxHp*.30));}return dmg;}
  return amount;
 }
 function hurt(v,a){if(!active()||!normal(v)||!normal(a))return;adjust(v,a,-15);adjust(a,v,-7);mind(v).stress=clampN(mind(v).stress+6,0,100);}
 function heal(doc,f){if(!active()||!normal(doc)||!normal(f))return;adjust(doc,f,9);adjust(f,doc,14);mind(f).stress=Math.max(0,mind(f).stress-8);}
 function lost(v,k){const s=world.dynamics;if(!s)return;for(const p of Object.values(s.pairs))if(p.stage>0&&(p.a===v.uid||p.b===v.uid)){if(k&&normal(k)&&(p.a===k.uid||p.b===k.uid))finish(p,k,v);else finish(p);}if(s.apex===v.uid){s.apex=null;s.vacantUntil=n()+(window.Tides?.dayLength?.()??72);story('Bá Chủ rời bể. Thời kỳ tranh ngôi bắt đầu.');}for(const f of world.fishes)if(f!==v&&f.dynamics){if(k&&normal(k)&&relation(f,v)>=58)adjust(f,k,-30);delete f.dynamics.relations[v.uid];}}
 function eligible(k,p){if(!p)return true;const w=['fighter','predator'].includes(p.group),t=p.traits||[];return k==='gentle'||k==='tyrant'||k==='guardian'?w:k==='open'?['territorial','caveAmbush','blindSonar'].some(x=>t.includes(x)):k==='omnivore'?p.diet==='carnivore'||p.group==='predator':k==='social'?p.group!=='support'||!t.includes('schooling'):!t.includes('spawningFrenzy');}
 function inherited(parent,mate,p,rng=Math.random){if(!parent)return [];const pool=[...new Set([...cleanGenes(parent.genes),...cleanGenes(mate?.genes)])].filter(k=>eligible(k,p));const out=pool.filter(k=>rng()<.48);if(rng()<.065*(window.LivingSeasons?.factors?.().mutation??1)){const choices=Object.keys(defs).filter(k=>eligible(k,p)&&!out.includes(k)&&!(k==='gentle'&&out.includes('tyrant'))&&!(k==='tyrant'&&out.includes('gentle')));if(choices.length)out.push(choices[Math.floor(rng()*choices.length)]);}return cleanGenes({instincts:out});}
 const premium=g=>cleanGenes(g).reduce((s,k)=>s+defs[k][1],0);
 const breeding=f=>!active()||(f.dynamics?.stress||0)<(warrior(f)?83:65);
 const stress=f=>active()?f.dynamics?.stress||0:0;
 function info(f){const m=f.dynamics||{},s=world.dynamics||{},local=Object.values(s.local||{}).includes(f.uid),peer=Object.entries(m.relations||{}).sort((a,b)=>Math.abs(b[1].score)-Math.abs(a[1].score))[0],o=peer&&world.fishes.find(f=>f.uid===+peer[0]);return `<div class="ecosystem-info"><b>⚓ Sinh thái toàn bể</b><small>${s.apex===f.uid?'👑 Bá Chủ · ':local?'◆ Quyền lực cục bộ · ':''}Stress ${Math.round(stress(f))}% · ${stress(f)>65?'Căng thẳng':stress(f)>30?'Bất ổn':'Ổn định'}</small><small>Thắng tranh chấp ${m.wins||0} · Lần lên ngôi ${m.crowns||0} · Can thiệp ${m.protections||0}</small><small>🧬 ${esc(labels(f).join(' · ')||'Bản năng gốc')}</small>${o?`<small>${peer[1].score>=0?'Quen thuộc':'Ác cảm'}: ${esc(name(o))} (${Math.round(peer[1].score)})</small>`:''}</div>`;}
 function overview(){const s=world.dynamics,fs=world.fishes.filter(normal);if(!active()||!s||!fs.length)return '';const a=fs.find(f=>f.uid===s.apex),avg=Math.round(fs.reduce((sum,f)=>sum+stress(f),0)/fs.length);const phase=a?'👑 '+esc(name(a)):s.vacantUntil>n()?'⚔️ Tranh ngôi · '+Math.ceil(s.vacantUntil-n())+'s':'Chưa có Bá Chủ';return `<div class="ecosystem-info"><b>${phase}</b><small>Stress bể ${avg}% · ${Object.values(s.pairs).filter(p=>p.stage>0).length} tranh chấp · ${fs.filter(f=>labels(f).length).length} cá biến thể</small></div>`;}
 function speciesInfo(e){const ids=clans[group(e.id)]||[],p=e.profile,roles=[];if(p.traits.includes('bossTaunt'))roles.push('Bảo hộ cá nhỏ');if(p.traits.includes('doctorFish'))roles.push('Đình chiến chữa bệnh');if(p.traits.includes('scavenger')||p.traits.includes('sandSifter'))roles.push('Dọn xác / đáy');return `<div class="dex-grid"><div><small>⚔️ Xung khắc</small><p>${ids.filter(id=>id!==e.id).map(id=>esc(SPECIES[id]?.profile?.vi||id)).join(' · ')||'Không có kỵ loài cố định'}</p></div><div><small>🤝 Vai trò</small><p>${roles.join(' · ')||'Quan hệ theo trải nghiệm'}</p></div><div><small>🧬 Gene khả dụng</small><p>${Object.keys(defs).filter(k=>eligible(k,p)).map(k=>defs[k][0]).join(' · ')}</p></div></div>`;}
 function beginFrame(){frameTime=-1;ensureFrame();}
 function reset(){next=0;last=-1;waterCells=[];frameTime=-1;frameDocs=[];frameWardens=[];frameHasPairs=false;nearDocCache.clear();}
 function valid(s,fs,eggs=[]){if(s!=null&&(!s.pairs||typeof s.pairs!=='object'||Object.keys(s.pairs).length>80||!Number.isFinite(s.vacantUntil)||!Number.isFinite(s.nextChallenge)||!Object.values(s.pairs).every(p=>p&&[p.a,p.b,p.stage,p.since,p.seen,p.until,p.heat].every(Number.isFinite)&&p.stage>=0&&p.stage<=3)))return false;for(const f of [...fs,...eggs.flatMap(e=>[e.parent,e.mate])]){const g=f?.genes;if(g?.instincts!=null&&(!Array.isArray(g.instincts)||cleanGenes(g).length!==g.instincts.length))return false;const m=f?.dynamics;if(m&&(!Number.isFinite(m.stress)||m.stress<0||m.stress>100||!m.relations||Object.keys(m.relations).length>8||!Object.values(m.relations).every(r=>r&&Number.isFinite(r.score)&&Math.abs(r.score)<=100&&Number.isFinite(r.at))))return false;}return true;}
 Object.assign(INTENT,{ecoWarn:'⚠️',ecoFight:'⚔️',ecoGuard:'🛡️',ecoYield:'↪',ecoFollow:'♡',ecoRest:'💤'});Object.assign(INTENT_LABEL,{ecoWarn:'Cảnh cáo kình địch',ecoFight:'Tranh quyền',ecoGuard:'Bảo hộ liên loài',ecoYield:'Nhường đường',ecoFollow:'Theo kẻ bảo hộ',ecoRest:'Nghỉ theo nhịp đảo'});
 window.EcoDynamics={beginFrame,localPollution,overview,scan,caves,choices,allowed,damage,hurt,heal,lost,has,caveNeed,nightActive,effectiveNight,inherited,cleanGenes,labels,premium,breeding,stress,info,speciesInfo,reset,valid,relation,power,state,owns,warden};
})();
