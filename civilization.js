'use strict';
// Tides of Civilization: simulated external market, NPC commissions, festivals and auctions.
(() => {
 const NPCS=[
 ['mira','Mira','Nhà sưu tầm','🧜‍♀️','color',0.93,0.50],['finn','Captain Finn','Thương nhân viễn dương','⚓','bulk',1.16,0.88],['neris','Professor Neris','Nhà nghiên cứu','🔬','gene',1.06,0.58],['pearl','Lady Pearl','Giám khảo','👑','beauty',1.04,0.45],['sylva','Sylva','Nhà bảo tồn','🪸','rare',0.92,0.22],['nyx','Nyx','Thương nhân đêm','🌙','color',1.12,0.82],['coral','Coral','Nhà lai tạo','🐣','generation',0.89,0.22],['barnaby','Barnaby','Chủ trại san hô','🦀','cleaner',0.87,0.26],['atlas','Atlas','Huấn luyện viên','🏁','speed',1.20,0.94],['brine','Brine','Đầu bếp hoàng gia','🍲','bulk',0.84,0.40],['lumen','Lumen','Người giữ phả hệ','📜','generation',1.00,0.50],['maris','Maris','Bác sĩ đại dương','🩺','healthy',0.83,0.18],['iris','Iris','Nhà triển lãm','💎','beauty',1.02,0.42],['orion','Orion','Nhà đấu giá','⚖️','rare',1.28,0.92]
 ].map(([id,name,role,icon,kind,power,aggro])=>({id,name,role,icon,kind,power,aggro}));
 const CONTESTS=[['beauty','Miss Ocean','👑','Màu sắc · sức khỏe · gene'],['gene','Genetic Master','🧬','Gene và đột biến'],['size','Ocean Titan','🐋','Kích thước · thể trạng'],['speed','Abyss Racing','🏁','Tốc độ thực tính từ gene'],['line','Ancient Bloodline','📜','Thế hệ · tuổi dòng giống'],['reef','Living Paradise','🪸','O₂ · NH₃ · đa dạng · tải bể'],['breeder','Breeder Festival','🐣','Số cá bản địa · dòng giống'],['rare','Rare Fish Exhibition','💎','Màu đột biến · độ hiếm thị trường']].map(([id,name,icon,desc])=>({id,name,icon,desc}));
 const day=()=>Math.max(1,Math.floor(world.dayCount||1));
 const raw=()=>FishEconomy._rawAccount();
 const active=()=>FishEconomy.active()&&FishEconomy.ready()&&!FishEconomy.restoring();
 const locked=()=>!!(world.eventState?.active&&isRaidEvent());
 const safe=()=>active()&&!locked();
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=n=>FishEconomy.fmt(n);
 const hash=(...a)=>{let h=2166136261;for(const ch of a.join(':')){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;h=Math.imul(h,0x846ca68b);h^=h>>>16;return (h>>>0)/4294967296;};
 const ids=()=>Object.keys(SPECIES).map(Number).sort((a,b)=>a-b);
 const hp=f=>clamp((f.hp||0)/Math.max(1,f.maxHp||1),0,1);
 const gene=f=>f.genes||{};
 const quality=f=>clamp(50+((gene(f).sizeGene||1)+(gene(f).speedGene||1)+(gene(f).immuneGene||1)+(gene(f).oxygenGene||1)+(gene(f).pollutionGene||1)-5)*46,0,100);
 const fish=()=>world.fishes.filter(f=>!f.isBoss&&!f.isKeeper&&f.hp>0);
 const mature=f=>f.growth>=.85&&hp(f)>=.55&&!f.stunted;
 const npc=id=>NPCS.find(n=>n.id===id);
 const notify=s=>{FishEconomy.notice(s);addLog('🌊 '+esc(s),'birth');};
 const fail=s=>{alertMsg=s;FishEconomy.notice(s);render(true);return false;};
 function state(a=raw()){
  if(!a.civilization||typeof a.civilization!=='object'||Array.isArray(a.civilization))a.civilization={};
  const s=a.civilization;
  for(const k of ['pressure','rep','claimed','titles','lineTitles','auction'])if(!s[k]||typeof s[k]!=='object'||Array.isArray(s[k]))s[k]={};
  for(const k of ['history','trophies'])if(!Array.isArray(s[k]))s[k]=[];
  if(!Number.isFinite(s.fame))s.fame=0;
  return s;
 }
 function syncMarket(a=raw()){
  const s=state(a),d=day();if(s.marketDay===d)return s;
  const elapsed=Math.max(1,d-(Number(s.marketDay)||d-1));
  for(const id of ids()){
   const prev=Number(s.pressure[id])||0;
   const flow=a.trade?.day<d&&a.trade.day>=(s.marketDay||d-1)?Number(a.trade.flow?.[id])||0:0;
   s.pressure[id]=clamp(prev*Math.pow(.68,elapsed)+Math.max(0,flow)*.075-Math.max(0,-flow)*.025,-.22,.85);
  }
  s.marketDay=d;
  for(const k of Object.keys(s.claimed))if(Number(k.split(':')[0])<d-8)delete s.claimed[k];
  for(const k of Object.keys(s.auction))if(Number(k.split(':')[0])<d-3)delete s.auction[k];
  return s;
 }
 function externalScarcity(id,d){
  const season=Math.floor((d-1)/6),cycle=Math.floor((d-1)/3);
  const external=.72+hash('season',id,season)*.85+hash('cycle',id,cycle)*.42;
  const event=hash('shortage',id,season)>.88?.42:0;
  return external+event;
 }
 function scarcity(id,d=day()){
  return clamp(externalScarcity(id,d)-(Number(syncMarket().pressure[id])||0),.48,2.45);
 }
 function requirements(c){const species=SPECIES[c.species]?.profile?.vi||'cá';const a={bulk:`${species} trưởng thành`,healthy:`${species} HP ≥ 90%`,color:`${species} có màu đột biến`,beauty:`${species} màu đột biến, HP ≥ 80%`,gene:`${species} gene chịu O₂ hoặc NH₃ ≥ 108%`,generation:`${species} thế hệ F2+`,rare:`${species} khỏe mạnh`,cleaner:`${species} dọn đáy/cộng sinh`,speed:`${species} gene tốc độ ≥ 110%`};return a[c.kind];}
 let contractCache=null;
 function contracts(d=day()){
  const s=state(),start=Math.floor((d-1)/3)*3+1;if(contractCache?.s===s&&contractCache.start===start)return contractCache.list.map(c=>({...c,paid:!!s.claimed[c.key]}));
  const all=ids();if(!all.length)return [];
  const list=[];for(let i=0;i<7;i++){
   const n=NPCS[((start-1)*3+i*2+Math.floor(i/3))%NPCS.length];
   const pool=n.kind==='cleaner'?all.filter(id=>['bottom','support'].includes(SPECIES[id].profile.group)):n.kind==='rare'?all.filter(id=>externalScarcity(id,start)>=1.45):all;
   const arr=pool.length?pool:all;
   const species=arr[Math.floor(hash('contract',start,i)*arr.length)];
   const qty=n.kind==='bulk'?4+Math.floor(hash('qty',start,i)*3):['color','beauty','gene','generation','speed'].includes(n.kind)?1:2;
   const premium=['color','beauty','gene','generation','speed'].includes(n.kind)?1.8:1.12;
   const gate=i===6?3:0;
   list.push({key:`${start}:order:${i}`,npc:n.id,kind:n.kind,species,qty,end:start+2,gate,paid:!!s.claimed[`${start}:order:${i}`],reward:Math.round(FishEconomy.price(species)*qty*premium*(1+gate*.08)/5)*5});
  }
  contractCache={s,start,list};return list;
 }
 function demandFactor(id){return Math.min(.30,contracts().filter(c=>!c.paid&&c.species===Number(id)&&(state().rep[c.npc]||0)>=c.gate).reduce((a,c)=>a+.11,0));}
 // No dependence on the player's current population; actual sold volume drives pressure.
 function multiplier(id){return clamp(scarcity(id)+demandFactor(id),.48,2.6);}
 function marketLabel(v){return v>=1.75?'Khan hiếm':v>=1.3?'Đang thiếu':v<.85?'Dư cung':'Ổn định';}
 const lineKey=f=>`${f.id}:${f.lineage}`;
 function lines(){const m=new Map();for(const f of fish()){const k=lineKey(f);if(!m.has(k))m.set(k,[]);m.get(k).push(f);}return [...m].map(([key,fs])=>({key,fs,name:world.lineages.get(fs[0].lineage)?.name||`Dòng #${fs[0].lineage}`,species:fs[0].p.vi}));}
 function titleFor(f){return state().titles[f.uid]||[];}
 function lineTitleFor(f){return state().lineTitles[lineKey(f)]||[];}
 function surplus(pairs=1){const result=new Set();for(const {fs} of lines()){
  const order=[...fs].sort((a,b)=>Number(b.favorite)-Number(a.favorite)||titleFor(b).length-titleFor(a).length||Number(!!gene(b).colorLabel)-Number(!!gene(a).colorLabel)||quality(b)-quality(a)||hp(b)-hp(a));
  const keep=new Set(order.filter(f=>f.favorite||titleFor(f).length||f.kills>=2||f.level>=3).map(f=>f.uid));
  for(const gender of ['M','F']){const sex=order.filter(f=>(f.gender==='F'?'F':'M')===gender);let n=sex.filter(f=>keep.has(f.uid)).length;for(const f of sex)if(n<pairs&&!keep.has(f.uid)){keep.add(f.uid);n++;}}
  // Single-sex lines need an opposite-sex mate from another lineage; never liquidate their last member.
  for(const f of order)if(!keep.has(f.uid))result.add(f.uid);
 }return result;}
 function eligible(c,f){if(f.id!==c.species||!mature(f))return false;switch(c.kind){case'healthy':return hp(f)>=.9;case'color':return !!gene(f).colorLabel;case'beauty':return !!gene(f).colorLabel&&hp(f)>=.8;case'gene':return Math.max(gene(f).oxygenGene||1,gene(f).pollutionGene||1)>=1.08;case'generation':return f.generation>=2;case'speed':return (gene(f).speedGene||1)>=1.1;default:return true;}}
 function candidates(c){const extra=surplus(reservePairs());return fish().filter(f=>extra.has(f.uid)&&eligible(c,f)).sort((a,b)=>FishEconomy.sellPrice(a)-FishEconomy.sellPrice(b));}
 function record(kind,text){const s=state();s.history.unshift({day:day(),kind,text});s.history=s.history.slice(0,100);}
 function rep(id,n){const s=state();s.rep[id]=Math.min(100,(Number(s.rep[id])||0)+n);s.fame+=n;}
 function done(){FishEconomy.save();render(true);}
 function fulfill(key){if(!safe())return fail('Không giao cá trong Raid hoặc ngoài Sinh Tồn.');const c=contracts().find(x=>x.key===key),s=state();if(!c||c.paid||(s.rep[c.npc]||0)<c.gate)return fail('Đơn đã hết hạn, hoàn thành hoặc chưa mở khóa.');
  if(c.npc==='nyx'&&!available(npc(c.npc)))return fail('Nyx chỉ giao dịch ban đêm.');
  const list=candidates(c).slice(0,c.qty);if(list.length<c.qty)return fail('Thiếu cá dư phù hợp. Cá giống và cá quý được giữ lại.');
  const doFulfill=()=>{s.claimed[key]=true;if(!FishEconomy.tradeBatch(list.map(f=>f.uid),c.reward,'Hợp đồng '+npc(c.npc).name)){delete s.claimed[key];return false;}rep(c.npc,2);record('order',`Hoàn thành đơn ${npc(c.npc).name}: ${c.qty} ${requirements(c)} · ${fmt(c.reward)}`);notify('Đã hoàn thành hợp đồng của '+npc(c.npc).name);done();return true;};
  return window.hfConfirm?hfConfirm(`Giao ${list.length} cá cho ${npc(c.npc).name}\nPhần thưởng: ${fmt(c.reward)}`,doFulfill,{title:'📦 Giao đơn NPC',okText:'Giao ngay'}):(confirm(`Giao ${list.length} cá cho ${npc(c.npc).name}, nhận ${fmt(c.reward)}?`)?doFulfill():false);
 }
 function available(n){return n.id!=='nyx'||world.dayFloat<.25||world.dayFloat>=.75;}
 const schedule=(d=day())=>[CONTESTS[(d-1)%8],CONTESTS[(d+3)%8]];
 const teamContest=c=>['reef','breeder'].includes(c.id);
 function score(c,f){const fs=fish();if(c.id==='reef')return clamp((world.o2||0)*.3+(100-clamp(world.nh3||0,0,100))*.28+Math.min(25,new Set(fs.map(f=>f.id)).size*4)+clamp(1-FishEconomy.load()/Math.max(1,FishEconomy.capacity())*.4,0,1)*17,0,100);
  if(c.id==='breeder')return clamp(fs.filter(f=>f.generation>0).length*2.5+new Set(fs.filter(f=>f.generation>0).map(lineKey)).size*5+Math.min(30,Math.max(0,...fs.map(f=>f.generation))*5),0,100);
  if(!f)return 0;const g=gene(f),h=hp(f)*100,gen=quality(f),color=g.colorLabel?95:clamp(38+(g.mutations?.length||0)*12,0,90),m=clamp(f.growth/1.35*100,0,100),depth=clamp((f.generation||0)*12,0,100);
  switch(c.id){case'beauty':return color*.48+h*.27+gen*.15+m*.1;case'gene':return gen*.65+color*.2+h*.15;case'size':return clamp(m*(g.sizeGene||1),0,100)*.78+h*.22;case'speed':return clamp((g.speedGene||1)*55+(f.stamina||0)*.3,0,100)*.8+h*.2;case'line':return depth*.65+clamp((world.timeSec-(world.lineages.get(f.lineage)?.started??world.timeSec))/30,0,100)*.2+h*.15;case'rare':return color*.45+clamp(scarcity(f.id)*40,0,100)*.35+gen*.2;default:return 0;}}
 function contestMood(c,d=day()){
  const r=hash('mood',d,c.id);
  if(r<.30)return {tier:'easy',label:'🍀 Ngày nhẹ kèo',minScore:40,maxScore:74,diffCenter:.86};
  if(r>.74)return {tier:'hard',label:'🔥 Bảng tử thần',minScore:56,maxScore:91,diffCenter:1.14};
  return {tier:'normal',label:'⚖️ Kèo cân bằng',minScore:47,maxScore:84,diffCenter:1.00};
 }
 function rivals(c){
  const d=day(),s=state(),mood=contestMood(c,d);
  const pool=NPCS.map(n=>{
   let spec=null;try{spec=window.NpcTanks?.buildTankSpec?.(n.id)||null;}catch{spec=null;}
   const tankRatio=spec?clamp(.75+(spec.ratio-.85)*.28,.76,1.26):n.power;
   const basePow=spec?(tankRatio*.55+n.power*.45):n.power;
   const pref=mood.tier==='easy'?(1.35-basePow):mood.tier==='hard'?(basePow-.65):.5;
   const roll=hash('pick',d,c.id,n.id)*.65+pref*.55;
   return {n,spec,basePow,roll};
  }).sort((a,b)=>b.roll-a.roll).slice(0,5);
  return pool.map(({n,spec,basePow},i)=>{
   const repVal=Number(s.rep?.[n.id])||0;
   const swing=.90+hash('rival',d,c.id,n.id,i)*.20;
   const diff=clamp(basePow*mood.diffCenter*swing,.76,1.30);
   const friendSoft=(repVal>=4&&n.id!=='orion')?.85:1.0;
   const aggro=clamp(n.aggro*friendSoft*(mood.tier==='hard'?1.12:mood.tier==='easy'?.86:1),.14,.95);
   const norm=clamp((diff-.76)/.54,0,1);
   const span=mood.maxScore-mood.minScore;
   const score=clamp(Math.round(mood.minScore+norm*span*.82+hash('sc',d,c.id,n.id)*span*.24),38,92);
   const tierIcon=n.id==='orion'&&diff>=1.14?'👑':diff>=1.12?'🔥':diff<=0.88?'🌱':'⚖️';
   const tierLabel=diff>=1.12?(n.id==='orion'?'Trùm khó':'Cứng cựa'):diff<=0.88?'Dễ đẩy':'Ngang cơ';
   return {npcId:n.id,name:n.name,score,diff,aggro,tierIcon,tierLabel,speciesId:spec?.champion?.speciesId||null,mood,rep:repVal};
  });
 }
 function activePerk(){const p=state().perk;return p&&p.day===day()?p:null;}
 function grantChampionPerk(c,s){
  if(['beauty','rare'].includes(c.id)){FishEconomy.addTreasure?.('chest',1);return '📦 +1 Rương Kho Báu Lễ Hội';}
  if(['size','speed'].includes(c.id)){s.perk={day:day(),kind:'raidAtk',label:'⚔️ +18% Sát thương Boss hôm nay'};return s.perk.label;}
  if(['breeder','line'].includes(c.id)){s.perk={day:day(),kind:'eggBoost',label:'🥚 x1.5 Tốc độ ấp trứng hôm nay'};return s.perk.label;}
  s.perk={day:day(),kind:'cleanWater',label:'🌿 Thanh lọc NH₃ & hồi Rạn hôm nay'};return s.perk.label;
 }
 function settleContest(c,f,key,ranking){
  const s=state(),rank=ranking.findIndex(x=>x.player)+1,value=ranking[rank-1]?.score??0;
  const prize=[340,190,95,0,0,0][rank-1]||0;
  s.claimed[key]=true;if(prize)FishEconomy.credit(prize,'Giải '+c.name);
  let perkLabel='';
  if(rank<=3){const t={day:day(),contest:c.name,rank,score:value,fish:f?.name||'Toàn bể',ranking};s.trophies.unshift(t);s.trophies=s.trophies.slice(0,80);rep('pearl',rank===1?3:1);
   if(f&&!teamContest(c)){const title=`${c.name} · ${rank===1?'Vô địch':'Top '+rank}`;s.titles[f.uid]=[...new Set([...(s.titles[f.uid]||[]),title])].slice(0,8);if(rank===1)s.lineTitles[lineKey(f)]=[...new Set([...(s.lineTitles[lineKey(f)]||[]),c.name])].slice(0,8);}
   if(rank===1)perkLabel=grantChampionPerk(c,s);
  }
  s.lastResult={day:day(),name:c.name,rank,score:value,prize,ranking,contestId:c.id,fishUid:f?.uid||0,perkLabel};
  record('contest',`${c.name}: hạng ${rank}/6 · ${value} điểm · ${fmt(prize)}${perkLabel?' · '+perkLabel:''}`);
  notify(`${c.name}: hạng ${rank}/6 · ${value} điểm${perkLabel?' · '+perkLabel:''}`);
  done();
  return s.lastResult;
 }
 function enter(id,uid){if(!safe())return fail('Cuộc thi tạm đóng trong Raid.');const c=schedule().find(x=>x.id===id),s=state(),key=`${day()}:contest:${id}`;if(!c||s.claimed[key])return fail('Hạng mục không mở hoặc đã tham gia hôm nay.');
  const f=fish().find(x=>x.uid===Number(uid));if(teamContest(c)?!fish().length:!f||!mature(f))return fail('Cần cá trưởng thành, khỏe mạnh hoặc bể đang có cá.');
  const fee=65;
  if(raw().cash<fee)return fail('Thiếu xu! Cần '+fmt(fee)+' để đăng ký dự thi.');
  const doEnter=()=>{
   if(!FishEconomy.spend(fee,'Phí dự thi '+c.name))return fail('Thiếu xu để đăng ký dự thi.');
   const value=Math.round(score(c,f)),rv=rivals(c);
   if(window.FestivalStage?.playInteractive){
    s.claimed[key]=true;
    document.getElementById('civilizationPanel')?.close?.();
    const opened=FestivalStage.playInteractive(c,teamContest(c)?null:f,value,rv,(finalRanking)=>settleContest(c,f,key,finalRanking),()=>open('festival'));
    if(opened!==false)return true;
    delete s.claimed[key];
   }
   const ranking=[...rv,{name:'Bạn',score:value,player:true}].sort((a,b)=>b.score-a.score||Number(!!a.player)-Number(!!b.player));
   settleContest(c,f,key,ranking);
   return true;
  };
  return window.hfConfirm?hfConfirm(`Tham gia ${c.icon} ${c.name}\nPhí đăng ký: ${fmt(fee)}\nCá dự thi vẫn được giữ nguyên trong bể.`,doEnter,{title:'🎪 Đăng ký Lễ Hội',okText:'Lên sân khấu!'}):(confirm(`Tham gia ${c.name} với phí ${fmt(fee)}?`)?doEnter():false);
 }
 function auctionBid(f){const base=FishEconomy.sellPrice(f);return Math.floor(base*(1.35+hash('bid',day(),f.uid)*.65));}
 function isVipAuctionFish(f){
  if(!f||!mature(f))return false;
  return !!f.kingCrown||(f.level||1)>=3||titleFor(f).length>0||(f.kills||0)>=2||(!!gene(f).colorLabel&&quality(f)>=72);
 }
 function auctionSell(uid){if(!safe())return fail('Đấu giá tạm đóng trong Raid.');const s=state(),key=`${day()}:sell`,f=fish().find(f=>f.uid===Number(uid));if(s.auction[key]||!f||!mature(f)||!surplus(reservePairs()).has(f.uid)||(!gene(f).colorLabel&&quality(f)<63&&f.generation<3))return fail('Cần cá dư quý, trưởng thành. Mỗi ngày một phiên bán.');
  const bid=auctionBid(f);if(!confirm(`Chốt giá ${fmt(bid)} cho ${f.name}?`))return false;s.auction[key]=true;
  if(!FishEconomy.tradeBatch([f.uid],bid,'Đấu giá Orion')){delete s.auction[key];return false;}rep('orion',2);record('auction',`Orion mua ${f.name} · ${fmt(bid)}`);done();return true;
 }
 function lot(){const all=ids();if(!all.length)return null;const id=all[Math.floor(hash('lot',day())*all.length)],tint=RARE_TINTS[Math.floor(hash('tint',day())*RARE_TINTS.length)];return {id,tint,price:Math.round(FishEconomy.market(id)*1.85/5)*5,reserve:Math.round(FishEconomy.market(id)*2.65/5)*5};}
 function auctionBuy(customPrice=null){if(!safe())return fail('Đấu giá tạm đóng trong Raid.');const s=state(),key=`${day()}:buy`,o=lot();if(!o||s.auction[key])return fail('Lô hôm nay đã bán.');const pay=customPrice!=null?Math.max(50,Math.round(customPrice)):o.reserve;if(raw().cash<pay||!FishEconomy.canAdd(o.id))return fail('Thiếu tiền hoặc bể đầy.');
  if(customPrice==null&&!confirm(`Trả giá thắng ${fmt(pay)} cho ${SPECIES[o.id].profile.vi} màu ${o.tint.label}?`))return false;
  const f=spawnFish(o.id,undefined,undefined,1,false,null,null,true);if(!f)return false;
  FishMarket.apply(f,{tint:o.tint,day:day()});
  f.genes.sizeGene=Math.max(f.genes.sizeGene||1,1.22);
  window.grantFishExp?.(f,170,true); // VIP Lv.3 auction champion!
  s.auction[key]=true;raw().bought++;FishMarket.record(raw(),o.id,-1);FishEconomy.spend(pay,'Thắng đấu giá cá VIP');
  FishEconomy.addTreasure?.('chest',1);
  window.dexEncounter?.(f);rep('orion',2);record('auction',`Thắng đấu giá ${f.p.vi} VIP (${o.tint.label} · Lv.${f.level}) + 1 Rương · ${fmt(pay)}`);notify(`🔨 Thắng đấu giá ${f.p.vi} VIP + 1 Rương Kho Báu!`);updateSidebarUI();done();return true;
 }
 // Live multi-round NPC Bidding War state (buy & sell)
 let buyWar=null, sellWar=null;
 const TYCOONS=['👑 Lady Pearl','⚓ Captain Finn','💎 Iris','🌙 Nyx','⚖️ Orion'];
 function startBuyWar(){
  if(!safe())return fail('Đấu giá tạm đóng trong Raid.');
  const s=state(),o=lot();if(!o||s.auction[`${day()}:buy`])return fail('Lô hôm nay đã bán.');
  if(!FishEconomy.canAdd(o.id))return fail('Bể đã đầy sức chứa.');
  buyWar={day:day(),o,round:0,curBid:o.price,myTurn:true,log:[`🔨 Orion khai mạc lô VIP ${SPECIES[o.id].profile.vi} (${o.tint.label} · Lv.3 + 1 Rương) ở mức ${fmt(o.price)}!`]};
  render(true);return true;
 }
 function bidBuy(pct){
  if(!buyWar||!safe())return false;
  const step=Math.max(25,Math.round((buyWar.curBid*pct)/5)*5);
  const myBid=buyWar.round===0&&pct===0?buyWar.curBid:buyWar.curBid+step;
  if(raw().cash<myBid)return fail('Không đủ '+fmt(myBid)+' để nâng giá!');
  buyWar.curBid=myBid; buyWar.round++;
  buyWar.log.unshift(`🙋 Bạn ra giá <b>${fmt(myBid)}</b> (Vòng ${buyWar.round})`);
  // Decreasing outbid probability as price approaches / exceeds NPC valuation!
  const ratio=myBid/Math.max(1,buyWar.o.reserve);
  const outbidProb=clamp(.82 - (buyWar.round-1)*.18 - Math.max(0,ratio-.85)*.65, .08, .85);
  if(Math.random()<outbidProb && buyWar.round<6){
   const rival=TYCOONS[(day()+buyWar.round)%TYCOONS.length];
   const bump=Math.max(30,Math.round(myBid*(.06+Math.random()*.08)/5)*5);
   buyWar.curBid=myBid+bump;
   buyWar.log.unshift(`${rival} ép giá lên <b>${fmt(buyWar.curBid)}</b>! (Tỉ lệ bị đè tiếp: ~${Math.round(clamp(outbidProb-.18,.08,.85)*100)}%)`);
   soundEffect?.('ui');
   render(true);return true;
  }
  // Hammer drops — Player wins!
  const winPrice=buyWar.curBid;
  buyWar=null;
  soundEffect?.('birth');
  return auctionBuy(winPrice);
 }
 function foldBuy(){buyWar=null;FishEconomy.notice('Bạn đã rút khỏi phiên đấu giá mua.');render(true);}
 function startSellWar(uid){
  if(!safe())return fail('Đấu giá tạm đóng trong Raid.');
  const s=state(),f=fish().find(x=>x.uid===Number(uid));
  if(s.auction[`${day()}:sell`]||!f||!isVipAuctionFish(f))return fail('Chỉ cá VIP (Lv.3+, Danh hiệu, Vua bể, hoặc Đột biến Gene VIP) mới được lên sàn!');
  const start=Math.max(120,auctionBid(f));
  sellWar={day:day(),uid:f.uid,name:f.name,species:f.p.vi,id:f.id,round:1,curBid:start,prevBid:start,done:false,log:[`🔨 Orion mở sàn bán <b>${esc(f.name)}</b> — ${TYCOONS[day()%TYCOONS.length]} trả mở màn <b>${fmt(start)}</b>!`]};
  soundEffect?.('ui');
  render(true);return true;
 }
 function pushSell(){
  if(!sellWar||sellWar.done||!safe())return false;
  const prob=clamp(.82-(sellWar.round-1)*.22,.15,.85);
  if(Math.random()<prob && sellWar.round<5){
   sellWar.prevBid=sellWar.curBid;
   const jump=Math.max(35,Math.round(sellWar.curBid*(.16+Math.random()*.18)/5)*5);
   sellWar.curBid+=jump; sellWar.round++;
   const rival=TYCOONS[(day()+sellWar.round*2)%TYCOONS.length];
   sellWar.log.unshift(`🔥 ${rival} tranh mua nâng lên <b>${fmt(sellWar.curBid)}</b>! (Vòng ${sellWar.round})`);
   soundEffect?.('birth');
  }else{
   const dropBid=Math.max(80,Math.round(sellWar.prevBid*.88/5)*5);
   sellWar.curBid=dropBid; sellWar.done=true;
   sellWar.log.unshift(`😬 Đại gia chê đắt bỏ lượt! Phiên chốt ở mức dự phòng <b>${fmt(dropBid)}</b>.`);
   soundEffect?.('hit');
  }
  render(true);return true;
 }
 function acceptSell(){
  if(!sellWar||!safe())return false;
  const s=state(),key=`${day()}:sell`,f=fish().find(x=>x.uid===sellWar.uid);
  if(s.auction[key]||!f){sellWar=null;return fail('Cá không còn trong bể hoặc phiên đã xong.');}
  const finalBid=sellWar.curBid;
  s.auction[key]=true;
  if(!FishEconomy.tradeBatch([f.uid],finalBid,'Đấu giá VIP Orion')){delete s.auction[key];return false;}
  rep('orion',3);record('auction',`Đấu giá VIP bán ${f.name} · ${fmt(finalBid)}`);
  notify(`🔨 Gõ búa bán ${f.name} với giá ${fmt(finalBid)}!`);
  sellWar=null;done();return true;
 }
 let tab='market',selectedLine='',qty=1,chosenFish={},lastRender='',lastDay=0,alertMsg='';
 const reservePairs=()=>clamp(Math.floor(Number(state().reservePairs)||1),1,3);
 function setPairs(n){state().reservePairs=clamp(Math.floor(Number(n)||1),1,3);FishEconomy.save();render(true);}
 function selectLine(k){selectedLine=k;qty=1;render(true);}
 function setQty(n){qty=Math.max(1,Math.floor(Number(n)||1));render(true);}
 function setFish(id,v){chosenFish[id]=Number(v);render(true);}
 function lineSell(){if(!safe())return fail('Không bán trong Raid.');const line=lines().find(l=>l.key===selectedLine),extra=surplus(reservePairs());const list=(line?.fs||[]).filter(f=>extra.has(f.uid)).sort((a,b)=>FishEconomy.sellPrice(a)-FishEconomy.sellPrice(b)).slice(0,qty);if(!list.length)return fail('Dòng này không còn cá dư.');const total=FishEconomy.quoteBatch(list);const doLine=()=>{if(!FishEconomy.tradeBatch(list.map(f=>f.uid),total,'Bán dư theo dòng'))return false;done();return true;};return window.hfConfirm?hfConfirm(`Bán ${list.length} cá thuộc dòng ${line.name}\nThực nhận: ${fmt(total)}`,doLine,{title:'💰 Bán cá theo dòng giống',okText:'Bán ngay'}):(confirm(`Bán ${list.length} cá thuộc ${line.name}, nhận ${fmt(total)}?`)?doLine():false);}
 function open(t='market'){if(!active())return;tab=t;alertMsg='';document.getElementById('ecoSellModal')?.close?.();const dlg=document.getElementById('civilizationPanel');if(!dlg?.open)dlg?.showModal?.();render(true);}
 function setTab(t){tab=t;alertMsg='';render(true);}
 function render(force=false){const dlg=document.getElementById('civilizationPanel'),body=document.getElementById('civilizationBody');if(!dlg?.open||!body||!active())return;
  if(!force&&lastDay===day())return;lastDay=day();const s=syncMarket();const fs=fish();const extra=surplus(reservePairs());const disabled=locked()?'disabled':'';const banner=alertMsg?`<p class="civ-warning" style="padding:7px 10px;border-radius:8px;background:#fef2f2;border:1px solid #fecaca">⚠️ ${esc(alertMsg)}</p>`:'';alertMsg='';
  const header=`<div class="civ-head"><span>Ngày ${day()} · Mùa ${Math.floor((day()-1)/6)+1}</span><b>Danh tiếng ${s.fame} · ${fmt(raw().cash)}</b><button class="hf-btn hf-btn-blue hf-btn-sm" onclick="Civilization.render(true)">Làm mới</button></div>${locked()?'<p class="civ-warning">Raid đang diễn ra: giao dịch và đăng ký thi tạm khóa.</p>':''}${banner}<nav class="civ-tabs">${(()=>{const fr=window.HappyOnline?.incomingFriendCount?.()||0;return [['market','Thị trường'],['lines','Dòng giống'],['npc','NPC & đơn hàng'],['friends','👥 Bạn bè'+(fr?` (${fr})`:'')],['festival','Lễ hội'],['auction','Đấu giá'],['history','Sổ thành tích']];})().map(([k,n])=>`<button class="hf-chip ${tab===k?'active':''}" onclick="Civilization.setTab('${k}')">${n}</button>`).join('')}</nav>`;
  let html='';
  if(tab==='market')html=`<p>Giá thị trường xoay theo mùa 6 ngày, đợt cung cầu 3 ngày &amp; đơn hàng NPC. Ưu tiên hiện các loài đang có trong bể hoặc khan hiếm giá cao.</p><div class="civ-grid">${ids().map(id=>({id,v:multiplier(id),own:fs.filter(f=>f.id===id).length})).sort((a,b)=>(b.own>0)-(a.own>0)||b.v-a.v).map(({id,v,own})=>{const pCls=v>=1.75?'civ-hot':v>=1.3?'civ-positive':v<.85?'civ-warning':'';return `<article class="civ-card"><div class="civ-card-top"><img src="${SPECIES[id]?.iconUrl||''}" alt=""><div><div class="civ-row" style="border:none;padding:0"><b>${esc(SPECIES[id].profile.vi)}</b><span class="civ-pill ${pCls}">${Math.round(v*100)}% · ${marketLabel(v)}</span></div><small>${own?`🐟 Đang nuôi ${own} con`:'Chưa nuôi'} · Giá mua ${fmt(FishEconomy.market(id))}</small></div></div></article>`;}).join('')}</div>`;
  if(tab==='lines'){const ls=lines();if(!ls.some(l=>l.key===selectedLine))selectedLine=ls[0]?.key||'';const l=ls.find(x=>x.key===selectedLine),available=(l?.fs||[]).filter(f=>extra.has(f.uid)).sort((a,b)=>FishEconomy.sellPrice(a)-FishEconomy.sellPrice(b));qty=clamp(qty,1,Math.max(1,available.length));html=`<p>Quản lý cá giống theo từng <b>phả hệ</b>. Cá ⭐ ưa thích, có danh hiệu, Lv.3+ và Vua bể luôn được bảo vệ.</p><label style="font-weight:700">Giữ <select onchange="Civilization.setPairs(this.value)">${[1,2,3].map(n=>`<option ${reservePairs()===n?'selected':''}>${n}</option>`).join('')}</select> cặp ♂♀ mỗi dòng</label><div class="civ-grid">${ls.map(l=>`<button class="civ-card civ-line ${l.key===selectedLine?'selected':''}" onclick="Civilization.selectLine('${l.key}')"><div class="civ-card-top"><img src="${SPECIES[l.fs[0].id]?.iconUrl||''}" alt=""><div><b>${esc(l.species)} · #${l.fs[0].lineage}</b><small>${esc(l.name)} · F${Math.max(...l.fs.map(f=>f.generation||0))} · ${l.fs.length} cá (${l.fs.filter(f=>extra.has(f.uid)).length} dư)</small>${lineTitleFor(l.fs[0]).length?`<small class="civ-positive">🏆 ${esc(lineTitleFor(l.fs[0]).join(' · '))}</small>`:''}</div></div></button>`).join('')||'<p>Chưa có dòng cá.</p>'}</div>${l?`<section class="civ-card"><h3>${esc(l.name)} · ${esc(l.species)}</h3><small>${available.length} cá dư có thể bán · ${l.fs.length-available.length} cá giống được bảo tồn</small>${available.length?`<div><div class="civ-row" style="border:none"><span>Chọn số cá bán: <b>${qty}/${available.length} con</b></span><b>Thực nhận: ${fmt(FishEconomy.quoteBatch(available.slice(0,qty)))}</b></div><input class="civ-range" type="range" min="1" max="${available.length}" value="${qty}" oninput="Civilization.setQty(this.value)"><button ${disabled} class="hf-btn hf-btn-green" onclick="Civilization.lineSell()">💰 Bán ${qty} cá · ${fmt(FishEconomy.quoteBatch(available.slice(0,qty)))}</button></div>`:'<small>Không có cá dư trong dòng này.</small>'}<div>${l.fs.map(f=>`<div class="civ-row"><span>${esc(f.name)} · F${f.generation} · ${f.gender==='F'?'♀':'♂'} ${extra.has(f.uid)?'':'🔒'}</span><b>${fmt(FishEconomy.sellPrice(f))}</b></div>`).join('')}</div></section>`:''}`;}
  if(tab==='npc')html=`<p>Đơn hàng NPC đổi mỗi 3 ngày. Giao từ cá dư đủ chuẩn (không chạm cá giống cuối).</p><div class="civ-grid">${contracts().map(c=>{const n=npc(c.npc),count=candidates(c).length,gate=(s.rep[n.id]||0)<c.gate,readyOrder=!c.paid&&!gate&&count>=c.qty&&available(n);const pUrl=window.NpcTanks?.portrait?.(n.id)||'';return `<article class="civ-card"><div class="civ-card-top">${pUrl?`<img src="${pUrl}" alt="${n.name}" onerror="this.style.display='none'" style="width:46px;height:46px;border-radius:10px;object-fit:cover;object-position:top;border:1.5px solid #93c5fd">`:''}<img src="${SPECIES[c.species]?.iconUrl||''}" alt=""><div><b>${n.icon} ${n.name}</b><small>${n.role} · Hạn ngày ${c.end}</small></div></div><p style="margin:2px 0;font-weight:700">${c.qty} × ${esc(requirements(c))}</p><div class="civ-row"><span class="civ-pill ${readyOrder?'civ-positive':''}">Đủ chuẩn ${count}/${c.qty}</span><strong class="civ-positive">${fmt(c.reward)}</strong></div><button class="hf-btn hf-btn-green hf-btn-sm" ${disabled||!readyOrder?'disabled':''} onclick="Civilization.fulfill('${c.key}')">${c.paid?'✅ Đã giao':gate?'🔒 Cần 3 danh tiếng':!available(n)?'🌙 Gặp ban đêm':'📦 Giao đơn'}</button></article>`;}).join('')}</div><h3>Hội cư dân đại dương (14 NPC · Ghé thăm bể đồng hành)</h3><div class="civ-grid">${NPCS.map(n=>{const info=window.NpcTanks?.summary?.(n.id);const pUrl=window.NpcTanks?.portrait?.(n.id)||'';const pillCls=info?.isTitan||info?.compareLabel?.includes('Mạnh')?'civ-hot':'civ-positive';return `<article class="civ-card"><div class="civ-card-top" style="align-items:center">${pUrl?`<img src="${pUrl}" alt="${n.name}" onerror="this.style.display='none'" style="width:52px;height:52px;border-radius:12px;object-fit:cover;object-position:top;border:2px solid #7dd3fc">`:''}<div style="flex:1;min-width:0"><div class="civ-row" style="border:none;padding:0"><b>${n.icon} ${n.name}</b>${info?`<span class="civ-pill ${pillCls}">${info.compareLabel}</span>`:''}</div><small>${n.role} · Danh tiếng <b>${s.rep[n.id]||0}/100</b> ${available(n)?'':'· 🌙 Đang vắng'}</small>${info?`<small style="color:#0369a1;display:block">${info.style} · ⚡ ${info.power.toLocaleString('vi-VN')}</small>`:''}</div></div><div class="civ-row" style="border:none;padding-bottom:0;margin-top:4px"><button type="button" class="hf-btn hf-btn-blue hf-btn-sm" onclick="NpcTanks.open('${n.id}')">👁️ Ghé thăm bể${info?.helped?'':' · 🎁'}</button></div></article>`;}).join('')}</div>`;
  if(tab==='friends')html=`<div id="civFriendsHost"><div class="online-empty">⏳ Đang tải danh sách bạn bè Online...</div></div>`;
  if(tab==='festival'){
   const warriors=fs.filter(f=>!f.isBoss&&!f.isArenaNpc&&!f.onDryRock&&!f.postSpawn&&!(typeof isCrawler==='function'&&isCrawler(f))).sort((a,b)=>((b.kingCrown?200:0)+(b.level||1)*90+b.maxHp+(b.p?.atk||0)*4)-((a.kingCrown?200:0)+(a.level||1)*90+a.maxHp+(a.p?.atk||0)*4));
   if(!warriors.some(f=>f.uid===chosenFish.king))chosenFish.king=warriors[0]?.uid;
   const kingPick=warriors.find(f=>f.uid===chosenFish.king);
   const kingCard=`<div class="civ-card" style="border-color:#f59e0b;background:linear-gradient(180deg,#fffbeb,#fef3c7)"><div class="civ-row" style="border:none;padding-top:0"><div><b>👑 Giải Đấu Ngôi Vương — Vua Cá vs NPC (3 Vòng PvP)</b><small>Cử 1 chiến thần đấm nhau trực tiếp với Quán Quân NPC (⚡ Choáng · 💥 Đẩy lùi · 💨 Né &amp; Phản đòn · 🔥 Chí mạng). Toàn thắng 3 vòng nhận <b>970 xu + 📦 Rương + Vương Miện 👑</b> (thua không chết cá)!</small></div></div><div class="civ-pick-grid" style="max-height:142px">${warriors.slice(0,4).map(w=>{const sel=w.uid===chosenFish.king;const atk=Math.round((w.p?.atk||10)*(w.growth||1)*(w.genes?.sizeGene||1)*(window.getEvoTier?getEvoTier(w.level||1).dmgMul:1));return `<button type="button" class="civ-pick-item ${sel?'selected':''}" onclick="Civilization.setFish('king',${w.uid})"><img src="${SPECIES[w.id]?.iconUrl||''}" alt=""><div><b>${w.kingCrown?'👑 ':''}${esc(w.name)}</b><small>${esc(w.p.vi)} · Lv.${w.level||1} · HP ${Math.round(w.maxHp)} · ATK ${atk}</small></div><span class="civ-pill ${w.kingCrown?'civ-hot':'civ-positive'}">${w.kingCrown?'Vua Cá':'Lv.'+(w.level||1)}</span></button>`;}).join('')||'<small>Chưa có cá võ sĩ hợp lệ trong bể.</small>'}</div><div class="civ-row" style="border:none;padding-bottom:0;gap:8px;flex-wrap:wrap"><button ${disabled||!kingPick||raw().cash<150?'disabled':''} class="hf-btn hf-btn-yellow" onclick="document.getElementById('civilizationPanel').close();startKingTournament(${kingPick?.uid||0})">👑 Tranh Ngôi Vương · 150 xu</button><button ${disabled||warriors.length<2?'disabled':''} class="hf-btn hf-btn-red hf-btn-sm" onclick="document.getElementById('civilizationPanel').close();startArenaDuel()">⚔️ Giao hữu 1v1 nội bộ</button></div></div>`;
   html=`${kingCard}<p>Mỗi ngày mở 2 hạng mục thi (8 hạng mục xoay vòng 4 ngày) với <b>4 kiểu chơi điều khiển cá trực tiếp</b> (🤼 Đấu Sumo · 🐣 Gom Trứng · 🏁 Đua 4 Làn · 👑 Spotlight)! Độ khó bảng đấu xoay random theo từng ngày &amp; thực lực hội bạn bè NPC.</p><div class="civ-grid">${schedule().map(c=>{const list=fs.filter(mature).sort((a,b)=>score(c,b)-score(c,a)),team=teamContest(c);if(!list.some(f=>f.uid===chosenFish[c.id]))chosenFish[c.id]=list[0]?.uid;const f=fs.find(f=>f.uid===chosenFish[c.id]);const used=s.claimed[`${day()}:contest:${c.id}`];const topPicks=list.slice(0,6);const rv=rivals(c),mood=rv[0]?.mood||contestMood(c),topRv=[...rv].sort((a,b)=>b.diff-a.diff).slice(0,3);return `<article class="civ-card"><div class="civ-row" style="border:none;padding:0"><h3>${c.icon} ${c.name}</h3><span class="civ-pill ${mood.tier==='hard'?'civ-hot':mood.tier==='easy'?'civ-positive':''}">${mood.label}</span></div><small>${c.desc}</small><small style="color:#475569">Đối thủ hôm nay: ${topRv.map(r=>`${r.tierIcon} ${esc(r.name)}`).join(' · ')}</small>${team?'':`<div class="civ-pick-grid">${topPicks.map((cand,idx)=>{const sc=Math.round(score(c,cand));const sel=cand.uid===chosenFish[c.id];return `<button type="button" class="civ-pick-item ${sel?'selected':''}" onclick="Civilization.setFish('${c.id}',${cand.uid})"><img src="${SPECIES[cand.id]?.iconUrl||''}" alt=""><div><b>${idx===0?'⭐ ':''}${esc(cand.name)}</b><small>${esc(cand.p.vi)} · F${cand.generation}${cand.genes?.colorLabel?' · '+esc(cand.genes.colorLabel):''}</small></div><span class="civ-pill ${sc>=80?'civ-positive':''}">${sc}đ</span></button>`;}).join('')||'<small>Chưa có cá trưởng thành khỏe mạnh.</small>'}</div>`}<div class="civ-row"><span>Điểm dự kiến: <b class="civ-positive">${Math.round(score(c,team?null:f))}/100</b></span><button ${disabled||used||(!team&&!f)||!fs.length?'disabled':''} class="hf-btn hf-btn-green" onclick="Civilization.enter('${c.id}',${team?0:f?.uid||0})">${used?'✅ Đã thi hôm nay':(!team&&!f)||!fs.length?'🔒 Cần cá trưởng thành':raw().cash<65?'🔒 Thiếu 65 xu':'🏆 Dự thi · 65 xu'}</button></div></article>`;}).join('')}</div>${s.lastResult?`<section class="civ-card"><h3>🏅 Kết quả gần nhất: ${esc(s.lastResult.name)} · Hạng ${s.lastResult.rank}/6</h3><small>Ngày ${s.lastResult.day} · Thưởng ${fmt(s.lastResult.prize)}${s.lastResult.perkLabel?' · '+esc(s.lastResult.perkLabel):''}</small>${(s.lastResult.ranking||[]).map((r,i)=>`<div class="civ-row"><span>${i+1}. ${esc(r.name)}</span><b>${r.score}</b></div>`).join('')}</section>`:''}<h3>Lịch lễ hội sắp tới</h3><div class="civ-card">${[1,2,3].map(i=>`<div class="civ-row"><b>Ngày ${day()+i}</b><span>${schedule(day()+i).map(c=>c.icon+' '+c.name).join(' · ')}</span></div>`).join('')}</div>`;
  }
  if(tab==='auction'){
   if(buyWar&&buyWar.day!==day())buyWar=null;
   if(sellWar&&sellWar.day!==day())sellWar=null;
   const o=lot(),buyDone=!!s.auction[`${day()}:buy`],sellDone=!!s.auction[`${day()}:sell`];
   const vipList=fs.filter(f=>!f.favorite&&isVipAuctionFish(f)).sort((a,b)=>auctionBid(b)-auctionBid(a));
   const buyCard=o?`<article class="civ-card">
    <div class="civ-card-top"><img src="${SPECIES[o.id]?.iconUrl||''}" alt=""><div><h3>🐠 Lô VIP Hôm Nay (Sẵn Lv.3 + Gene Xịn + 1 Rương Báu)</h3><b>${esc(SPECIES[o.id].profile.vi)} · 🎨 ${esc(o.tint.label)}</b><small>Giá khởi điểm <b>${fmt(o.price)}</b> · Định giá NPC ~${fmt(o.reserve)}</small></div></div>
    ${buyDone?'<span class="civ-pill civ-positive">✅ Đã kết thúc phiên mua hôm nay</span>':buyWar?`<div class="civ-auction-live">
      <div class="civ-row"><span>Giá hiện tại (Vòng ${buyWar.round})</span><b class="civ-positive" style="font-size:15px">${fmt(buyWar.curBid)}</b></div>
      <div class="civ-bid-btns">
        ${buyWar.round===0?`<button ${disabled} class="hf-btn hf-btn-green hf-btn-sm" onclick="Civilization.bidBuy(0)">🔨 Trả khởi điểm (${fmt(buyWar.curBid)})</button>`:''}
        <button ${disabled} class="hf-btn hf-btn-blue hf-btn-sm" onclick="Civilization.bidBuy(.06)">+6% (Ép nhẹ)</button>
        <button ${disabled} class="hf-btn hf-btn-yellow hf-btn-sm" onclick="Civilization.bidBuy(.15)">+15% (Trả mạnh)</button>
        <button ${disabled} class="hf-btn hf-btn-red hf-btn-sm" onclick="Civilization.bidBuy(.28)">+28% (Chốt gắt)</button>
        <button class="hf-chip" onclick="Civilization.foldBuy()">Rút lui</button>
      </div>
      <div class="civ-bid-log">${buyWar.log.slice(0,5).map(x=>`<div>${x}</div>`).join('')}</div>
    </div>`:`<button ${disabled} class="hf-btn hf-btn-green" onclick="Civilization.startBuyWar()">🔨 Vào phòng đấu giá (từ ${fmt(o.price)})</button>`}
   </article>`:'';
   const sellLive=sellWar?`<article class="civ-card" style="border-color:#f59e0b;background:#fffbeb">
    <div class="civ-card-top"><img src="${SPECIES[sellWar.id]?.iconUrl||''}" alt=""><div><h3>🔥 Đang Đấu Giá: ${esc(sellWar.name)} (${esc(sellWar.species)})</h3><small>Giá NPC đang trả cao nhất: <b class="civ-positive" style="font-size:14px">${fmt(sellWar.curBid)}</b> · Cơ hội kích giá tiếp: <b>${Math.round(clamp(.82-(sellWar.round-1)*.22,.15,.85)*100)}%</b></small></div></div>
    <div class="civ-bid-btns">
      ${!sellWar.done?`<button ${disabled} class="hf-btn hf-btn-yellow" onclick="Civilization.pushSell()">🔥 Kích giá tiếp (rủi ro bỏ phiên!)</button>`:''}
      <button ${disabled} class="hf-btn hf-btn-green" onclick="Civilization.acceptSell()">🔨 Gõ búa chốt bán ${fmt(sellWar.curBid)}</button>
    </div>
    <div class="civ-bid-log">${sellWar.log.slice(0,5).map(x=>`<div>${x}</div>`).join('')}</div>
   </article>`:'';
   html=`<p>Phòng Đấu Giá VIP Orion: <b>tranh giá từng vòng với 5 đại gia NPC</b> (tỉ lệ bị ép giảm dần theo giá). Chỉ cá <b>thật sự VIP</b> (Lv.3+, có 🏆 Danh hiệu, 👑 Vua bể, hoặc Đột biến màu + Gene ≥ 72%) mới đủ chuẩn lên sàn bán!</p>${buyCard}${sellLive}<h3>🏆 Cá VIP Của Bạn Đủ Chuẩn Lên Sàn (${vipList.length})</h3>${sellDone?'<p class="civ-pill civ-positive">✅ Đã hoàn thành phiên bán VIP hôm nay.</p>':`<div class="civ-grid">${vipList.map(f=>`<article class="civ-card"><div class="civ-card-top"><img src="${SPECIES[f.id]?.iconUrl||''}" alt=""><div><b>${esc(f.name)} · Lv.${f.level||1} · F${f.generation}</b><small>${esc(f.p.vi)} · ${titleFor(f).length?'🏆 Danh hiệu':f.kills>=2?'👑 Vua bể':gene(f).colorLabel?'🎨 '+esc(gene(f).colorLabel):'Gene VIP'}</small></div></div><button ${disabled||!!sellWar?'disabled':''} class="hf-btn hf-btn-yellow" onclick="Civilization.startSellWar(${f.uid})">🔨 Mở sàn từ ~${fmt(Math.max(120,auctionBid(f)))}</button></article>`).join('')||'<p>Chưa có cá VIP đủ chuẩn (cần Lv.3+, Danh hiệu Lễ hội, Vua bể ≥2 kills, hoặc Đột biến màu + Gene ≥72% — và không khóa ⭐).</p>'}</div>`}`;
  }
  if(tab==='history')html=`<h3>🏆 Tủ cúp (${s.trophies.length})</h3><div class="civ-grid">${s.trophies.map(t=>`<article class="civ-card"><b>${t.rank===1?'🥇':t.rank===2?'🥈':'🥉'} ${esc(t.contest)}</b><small>${esc(t.fish)} · ${t.score} điểm · Ngày ${t.day}</small></article>`).join('')||'<p>Chưa có huy chương.</p>'}</div><h3>Nhật ký giao dịch & lễ hội</h3>${s.history.map(h=>`<article class="civ-card"><small>Ngày ${h.day}</small>${esc(h.text)}</article>`).join('')||'<p>Chưa có hoạt động.</p>'}`;
  body.innerHTML=header+html;
  if(tab==='friends')window.HappyOnline?.mountFriendsPanel?.('civFriendsHost');
 }
 function titleHTML(f){const t=titleFor(f),l=lineTitleFor(f);return t.length||l.length?`<div class="civ-card"><b>🏆 Danh hiệu</b><small>${esc(t.join(' · '))}${l.length?' · Dòng vô địch: '+esc(l.join(' · ')):''}</small></div>`:'';}
 function saleBonus(f){return 1+Math.min(.30,titleFor(f).length*.09+lineTitleFor(f).length*.04);}
 window.Civilization={NPCS,CONTESTS,state,syncMarket,scarcity,multiplier,marketLabel,contracts,requirements,candidates,fulfill,schedule,score,enter,rivals,contestMood,lines,surplus,lineKey,titleFor,lineTitleFor,saleBonus,activePerk,reservePairs,auctionSell,auctionBuy,startBuyWar,bidBuy,foldBuy,startSellWar,pushSell,acceptSell,lot,open,setTab,setPairs,selectLine,setQty,setFish,lineSell,render,titleHTML,reset:()=>{lastDay=0;selectedLine='';chosenFish={};contractCache=null;buyWar=null;sellWar=null;}};
})();
