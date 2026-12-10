'use strict';
// Species-specific daily decision layer. Scores remain below urgent survival and LIVE overrides.
// Tier is gameplay complexity, not biological intelligence. Every species has an explicit profile.
const SPECIES_AI = Object.freeze({
  1014681:{tier:3,role:'Kẻ cơ hội',style:'rival',curiosity:.65,social:0,memory:5,egg:'raider'},
  1014613:{tier:2,role:'Đàn trú rong',style:'kelp',curiosity:.35,social:.65,memory:3,school:true,egg:'hider'},
  1014565:{tier:2,role:'Đàn hiền sinh sản nhanh',style:'school',curiosity:.45,social:.8,memory:3,school:true,egg:'hider'},
  1014405:{tier:5,role:'Di cư sinh sản',style:'salmon',curiosity:.65,social:0,memory:7,egg:'raider'},
  1014278:{tier:2,role:'Đàn chịu nước bẩn',style:'hardy',curiosity:.6,social:.6,memory:3,school:true,egg:'hider'},
  1014243:{tier:4,role:'Phục kích quanh hang',style:'cave',curiosity:.25,social:0,memory:6,egg:'raider'},
  1014178:{tier:3,role:'Cảnh giới đàn',style:'sentinel',curiosity:.55,social:.85,memory:5,school:true,parent:true,egg:'guardian'},
  1014144:{tier:3,role:'Săn hút phục kích',style:'stalk',curiosity:.4,social:0,memory:5,egg:'raider'},
  1014112:{tier:2,role:'Dọn rêu trên đáy',style:'bottom',curiosity:.35,social:0,memory:3,egg:'hider'},
  1014078:{tier:4,role:'Định hướng hang bằng sonar',style:'sonar',curiosity:.65,social:0,memory:8,egg:'hider'},
  1013877:{tier:3,role:'Kiếm rong và xác',style:'grazer',curiosity:.5,social:0,memory:5,egg:'raider'},
  1013852:{tier:2,role:'Đàn nhanh nhẹn',style:'school',curiosity:.8,social:.7,memory:3,school:true,egg:'hider'},
  1013648:{tier:5,role:'Giữ lãnh thổ và ổ',style:'territory',curiosity:.25,social:0,memory:8,parent:true,egg:'guardian'},
  1013617:{tier:4,role:'Tuần tra bờ cạn',style:'shore',curiosity:.6,social:0,memory:6,parent:true,egg:'guardian'},
  1013546:{tier:5,role:'Thứ bậc và đổi giới',style:'hierarchy',curiosity:.5,social:.5,memory:8,school:true,parent:true,egg:'guardian'},
  1013504:{tier:3,role:'Ngụy trang rình mồi',style:'leaf',curiosity:.2,social:0,memory:5,egg:'raider'},
  1013498:{tier:3,role:'Dọn xác về đêm',style:'night',curiosity:.55,social:0,memory:5,egg:'raider'},
  1013427:{tier:3,role:'Tuần tra vùng lạnh',style:'cold',curiosity:.6,social:0,memory:5,parent:true,egg:'guardian'},
  1013375:{tier:3,role:'Săn tầng mặt',style:'surface',curiosity:.7,social:0,memory:5,egg:'raider'},
  1013174:{tier:4,role:'Rỉa vây rồi rút về khe',style:'caveNip',curiosity:.4,social:0,memory:6,egg:'raider'},
  1013409:{tier:1,role:'Bò ăn rêu, thu vỏ',style:'shell',curiosity:.2,social:0,memory:0,egg:'peaceful'},
  1013895:{tier:2,role:'Rỉa mùn trong rong',style:'shrimp',curiosity:.3,social:0,memory:2,egg:'peaceful'},
  1014540:{tier:2,role:'Sàng cát, dọn xác',style:'sand',curiosity:.35,social:0,memory:2,egg:'peaceful'},
  1014343:{tier:3,role:'Trạm vệ sinh cộng sinh',style:'doctor',curiosity:.45,social:0,memory:5,egg:'peaceful'},
  1013788:{tier:2,role:'Đàn ăn tảo',style:'algae',curiosity:.5,social:.65,memory:3,school:true,egg:'hider'},
  1013405:{tier:2,role:'Đàn ăn phù du',style:'school',curiosity:.55,social:.8,memory:3,school:true,egg:'hider'},
  1014595:{tier:4,role:'Rình mồi bằng ánh sáng',style:'stalk',curiosity:.3,social:0,memory:6,egg:'raider'},
  1014252:{tier:4,role:'Phục kích hốc đá',style:'cave',curiosity:.25,social:0,memory:6,egg:'raider'},
  1013423:{tier:4,role:'Hóa thạch giáp dày',style:'territory',curiosity:.3,social:0,memory:5,parent:true,egg:'guardian'},
  1013129:{tier:4,role:'Xòe màng đánh lạc hướng',style:'rival',curiosity:.55,social:0,memory:6,egg:'raider'},
  1013918:{tier:3,role:'Nhìn xuyên tầng tối',style:'sonar',curiosity:.65,social:.7,memory:6,school:true,egg:'hider'},
  1013626:{tier:3,role:'Đàn phồng gai tự vệ',style:'school',curiosity:.45,social:.6,memory:4,school:true,parent:true,egg:'guardian'},
  1014184:{tier:3,role:'Bầy sục đáy có độc',style:'bottom',curiosity:.45,social:.85,memory:4,school:true,parent:true,egg:'guardian'},
  1014690:{tier:3,role:'Giữ thăng bằng dòng xiết',style:'grazer',curiosity:.5,social:.3,memory:4,egg:'hider'},
  1013064:{tier:3,role:'Trôi tầng mặt chích tê',style:'surface',curiosity:.4,social:0,memory:2,egg:'peaceful'},
  1013824:{tier:3,role:'Bám rong quanh ổ trứng',style:'kelp',curiosity:.35,social:.55,memory:4,parent:true,egg:'guardian'},
  1012841:{tier:2,role:'Đàn đèn xanh tầng mặt',style:'school',curiosity:.55,social:.85,memory:3,school:true,egg:'hider'},
  1013588:{tier:2,role:'Bướm rạn ẩn tán',style:'kelp',curiosity:.45,social:.65,memory:3,school:true,egg:'hider'},
  1013217:{tier:2,role:'Đàn mặt trời ưa nắng',style:'hardy',curiosity:.5,social:.75,memory:3,school:true,egg:'hider'},
  1014497:{tier:3,role:'Cảnh giới rạn sáng',style:'sentinel',curiosity:.55,social:.8,memory:4,school:true,parent:true,egg:'guardian'},
  1013308:{tier:2,role:'Đàn chép đỏ chịu bẩn',style:'hardy',curiosity:.5,social:.8,memory:3,school:true,egg:'hider'},
  1014472:{tier:3,role:'Bảo mẫu rạn mắt vàng',style:'kelp',curiosity:.4,social:.55,memory:4,parent:true,egg:'guardian'},
  1013028:{tier:3,role:'Trinh sát thiên thần',style:'sentinel',curiosity:.5,social:.7,memory:5,school:true,parent:true,egg:'guardian'},
  1014185:{tier:3,role:'Dọn đáy có độc về đêm',style:'night',curiosity:.45,social:.4,memory:4,egg:'peaceful'},
  1013092:{tier:4,role:'Võ sĩ rồng tầng mặt',style:'surface',curiosity:.6,social:0,memory:6,parent:true,egg:'guardian'},
  1013148:{tier:3,role:'Kiếm sĩ rỉa vây nhanh',style:'rival',curiosity:.65,social:.3,memory:5,egg:'raider'},
  1013921:{tier:4,role:'Mực nang ngụy trang',style:'rival',curiosity:.6,social:0,memory:6,egg:'raider'},
  1014533:{tier:4,role:'Thần tiên giữ lãnh địa',style:'territory',curiosity:.35,social:0,memory:6,parent:true,egg:'guardian'},
  1013246:{tier:4,role:'Cá voi chắn bão vực sâu',style:'territory',curiosity:.4,social:.3,memory:6,parent:true,egg:'guardian'},
  1014599:{tier:4,role:'Sát thủ sonar vực thẳm',style:'sonar',curiosity:.5,social:0,memory:7,egg:'raider'}
});
const EGG_ROLE_LABEL = Object.freeze({
  guardian: '🛡️ Giữ ổ gắt',
  hider: '🌿 Giấu trứng rạn',
  raider: '🥚 Háu ăn trứng',
  peaceful: '🕊️ Không ăn trứng',
});
function speciesEggRole(f){return speciesProfile(f).egg||'hider';}
const AI_FALLBACK={tier:1,role:'Sinh tồn cơ bản',style:'basic',curiosity:.4,social:0,memory:0};
const SPECIES_MODES={shell:'🐚',sift:'🦀',browse:'🌿',station:'🩺',patrol:'🧭',rally:'🐟',yieldRank:'↘️',run:'🌊',learnFood:'🧠',learnAvoid:'🧠',bank:'🪨'};
Object.assign(INTENT,SPECIES_MODES);
Object.assign(INTENT_LABEL,{shell:'Thu mình vào vỏ',sift:'Sàng cát / dọn đáy',browse:'Rỉa rong / mùn',station:'Về trạm vệ sinh',patrol:'Tuần tra lãnh địa',rally:'Tập hợp đàn',yieldRank:'Nhường cá đầu đàn',run:'Di cư trước mùa đẻ',learnFood:'Quay lại nơi từng có mồi',learnAvoid:'Tránh vùng từng nguy hiểm',bank:'Thăm dò bờ'});
function speciesProfile(f){return SPECIES_AI[f.id]||AI_FALLBACK;}
function speciesEnabled(){return ecologyState().enabled;}
function speciesState(f){
  const p=speciesProfile(f);
  if(!f.speciesMind){
    const c=clamp(p.curiosity+(f.genes.curiosityGene??.5)*.36-.18,0,1);
    const s=window.EcoDynamics?.has(f,'social')?Math.max(.65,p.social):clamp(p.social*(.65+(f.genes.socialGene??.5)*.7),0,1);
    f.speciesMind={curiosity:c,social:s,places:[],nextThink:0,nextPlan:0,goal:null,mode:null,until:0,home:null,lastThreat:-Infinity,client:null,rank:0,leader:null};
  }
  return f.speciesMind;
}
function resetSpeciesMind(f){delete f.speciesMind;}
function rememberSpeciesPlace(f,kind,x=f.x,y=f.y,amount=1){
  if(!speciesEnabled()||f.isBoss||!Number.isFinite(x)||!Number.isFinite(y))return;
  const p=speciesProfile(f);if(!p.memory)return;
  window.Ecosystem?.remember(f,kind,x,y,amount);
  const a=speciesState(f),now=world.timeSec;
  const old=a.places.find(q=>q.kind===kind&&dist(x,y,q.x,q.y)<135);
  if(old){old.weight=clamp(old.weight+amount,0,5);old.until=now+75;old.last=now;}
  else {a.places.push({kind,x,y,weight:clamp(amount,0,5),until:now+75,last:now});if(a.places.length>p.memory){a.places.sort((a,b)=>b.last-a.last);a.places.length=p.memory;}}
}
function speciesRisk(f,x,y){const a=f.speciesMind;if(!a||!speciesEnabled())return 0;return a.places.reduce((n,q)=>n+(q.kind==='danger'&&q.until>world.timeSec?Math.max(0,1-dist(x,y,q.x,q.y)/220)*q.weight:0),0)+(window.Ecosystem?.risk(f,x,y)||0);}
function speciesEggCare(f){return speciesEnabled()?!!speciesProfile(f).parent:['prey','fighter'].includes(f.p.group)&&!isCrawler(f);}
function speciesNursery(f){return speciesEnabled()?!!speciesProfile(f).parent:['prey','fighter'].includes(f.p.group)&&!isCrawler(f);}
function speciesCaves(){
  if(window.EcoDynamics?.caves())return;
  // Only true territorial fish reserve caves; ambushers and sonar fish prefer unoccupied shelters.
  const alive=new Map(world.fishes.map(f=>[f.uid,f]));
  for(let i=0;i<world.caves.length;i++){const c=world.caves[i],f=alive.get(c.ownerUid);if(!f||!hasTrait(f,'territorial')||fishRadius(f)>c.maxRadius||f.homeCaveIdx!==i)c.ownerUid=null;}
  const ordered=world.fishes.filter(f=>hasTrait(f,'territorial')||hasTrait(f,'caveAmbush')||hasTrait(f,'blindSonar')).sort((a,b)=>Number(hasTrait(b,'territorial'))-Number(hasTrait(a,'territorial'))||a.uid-b.uid);
  for(const f of ordered){const owns=hasTrait(f,'territorial'),current=world.caves[f.homeCaveIdx];
    const valid=c=>fishRadius(f)<=c.maxRadius&&!blocked(c.x,c.y,fishRadius(f))&&(c.ownerUid==null||c.ownerUid===f.uid);
    if(current&&valid(current)){if(owns)current.ownerUid=f.uid;continue;}
    const q=closest(world.caves.filter(valid),c=>dist(f.x,f.y,c.x,c.y));f.homeCaveIdx=q?world.caves.indexOf(q):-1;if(q&&owns)q.ownerUid=f.uid;
  }
}
function updateSpeciesAI(){
  if(!speciesEnabled())return;
  const e=ecologyState(),now=world.timeSec;if(now<(e.nextSpeciesScan||0))return;e.nextSpeciesScan=now+1;
  speciesCaves();
  const hierarchy=world.fishes.filter(f=>speciesProfile(f).style==='hierarchy'&&!f.postSpawn).sort((a,b)=>fishSize(b)-fishSize(a)||a.uid-b.uid);
  hierarchy.forEach((f,i)=>{const a=speciesState(f);a.rank=i+1;a.leader=hierarchy[0]?.uid;});
  for(const f of world.fishes){const a=speciesState(f);a.places=a.places.filter(q=>q.until>now);}
}
function speciesPoint(f,x,y){const r=fishRadius(f),q=nearestFree(x,y,r);return blocked(q.x,q.y,r)?null:q;}
function speciesSetGoal(f,a,mode,point,seconds=8){a.goal=point;a.mode=point?mode:null;a.until=world.timeSec+seconds;}
function speciesPlan(f,a,p,ctx){
  const {floorY,isNight}=ctx,now=world.timeSec,d=q=>dist(f.x,f.y,q.x,q.y),point=(x,y)=>speciesPoint(f,x,y);
  const safeCost=q=>d(q)+speciesRisk(f,q.x,q.y)*100;
  const kelps=world.kelps.filter(k=>k.hp>30&&(!k.surface||!isCrawler(f)&&f.p.zone!=='bottom')),kelp=closest(kelps,k=>safeCost({x:k.x,y:k.y-kelpHeight(k)*.45}));
  const cave=world.caves[f.homeCaveIdx];
  const dir=f.x<180?1:f.x>world.w-180?-1:f.facing||1;
  a.patrolStep=(a.patrolStep||0)+1;
  const pAng=(a.patrolStep*2.17+f.uid*0.73)%(Math.PI*2);
  const shift=(120+a.curiosity*220)*Math.cos(pAng);
  const shiftY=(65+a.curiosity*95)*Math.sin(pAng);
  const set=(m,q,t)=>speciesSetGoal(f,a,m,q,t);
  switch(p.style){
    case 'shell':case 'sand':case 'bottom':{
      const inCave=world.caves.some(c=>Math.abs(f.x-c.x)<c.r*1.45 && f.y>c.y-c.r);
      const step=(inCave?230:110)+a.curiosity*200;
      set('sift',point(f.x+dir*step,floorY-2),8);break;
    }
    case 'shrimp':case 'grazer':case 'algae':case 'kelp':
      if(kelp){const frac=p.style==='shrimp'?.18:p.style==='kelp'?.58:.42;set(p.style==='kelp'?'patrol':'browse',point(kelp.x+shift*.35,kelp.y-kelpHeight(kelp)*frac+shiftY*.3),10);}break;
    case 'cave':case 'caveNip':case 'sonar':case 'territory': {
      if(cave){const rr=cave.r*(p.style==='territory'?1.65:.75);
        set('patrol',point(cave.x+Math.cos(pAng)*rr,Math.min(floorY-14,cave.y+Math.sin(pAng)*rr*.65)),11);}
      else if(p.style==='territory'){if(!a.home)a.home=point(f.x,floorY-65);if(a.home)set('patrol',point(a.home.x+shift*.75,clamp(a.home.y+shiftY*.45,WATER_TOP+90,floorY-24)),11);}
      break;}
    case 'doctor':
      if(!a.home){const z=closest(world.zones.filter(z=>z.light>.45&&z.o2>=0),safeCost);a.home=z?point(z.x,z.y):point(world.w*.5,WATER_TOP+(floorY-WATER_TOP)*.45);}
      a.docStep=(a.docStep||0)+1;
      if(a.docStep%2===0){
        const pt=point(a.home.x+(Math.random()-.5)*260,a.home.y+(Math.random()-.5)*140);
        set('patrol',pt,8);
      } else {
        set('station',a.home,10);
      }
      break;
    case 'shore':{
      const rock=closest(world.dryRocks,d);
      if(rock){
        a.shoreStep=(a.shoreStep||0)+1;
        if(a.shoreStep%3===0){
          // Every 3rd trip, roam out along the upper sunlit reef before circling back to shore
          const outDir=rock.x<world.w*.5?1:-1;
          set('patrol',point(clamp(rock.x+outDir*(260+a.curiosity*320),90,world.w-90),WATER_TOP+140+(a.shoreStep%4)*48),9);
        }else{
          const side=(a.shoreStep%2===0?1:-1)*rock.w*(.22+(a.shoreStep%5)*.08);
          set('bank',point(rock.x+side,rock.y+rock.h*.98+fishRadius(f)+22),9);
        }
      }
      break;
    }
    case 'night':
      if(!isNight){const q=shelter(f,floorY);if(q)set('patrol',point(q.x,q.y),12);}else set('sift',point(f.x+dir*280,floorY-12),8);break;
    case 'cold':{const q=findCoolRefuge(f);if(q&&sampleEnv(q.x,q.y).temp<sampleEnv(f.x,f.y).temp-.2)set('patrol',point(q.x,q.y),10);break;}
    case 'surface':set('patrol',point(f.x+dir*320,WATER_TOP+75+f.uid%5*24),8);break;
    case 'salmon':{
      if(f.age>=40&&f.frenzyTimer>30){const z=closest(world.zones.filter(z=>z.flowX>20),d);set('run',point(z?z.x-z.rx*.45:world.w*.2,WATER_TOP+(floorY-WATER_TOP)*.34),10);}break;}
    case 'leaf':if(kelp)set('patrol',point(kelp.x+shift*.32,kelp.y-kelpHeight(kelp)*.5+shiftY*.25),11);break;
    case 'stalk':case 'rival':set('patrol',point(f.x+dir*(220+a.curiosity*220),clamp(f.y+shiftY*.6,WATER_TOP+80,floorY-40)),10);break;
    case 'school':{
      const minY=f.p.zone==='surface'?WATER_TOP+65:WATER_TOP+120;
      const maxY=f.p.zone==='surface'?WATER_TOP+240:floorY-120;
      const z=closest(world.zones.filter(z=>z.o2>=0&&Math.abs(z.x-f.x)>180),safeCost);
      const tx=z?clamp(z.x+shift*.55,110,world.w-110):clamp(f.x+dir*(260+a.curiosity*320),110,world.w-110);
      const ty=clamp((z?z.y:(minY+maxY)*.5)+shiftY*.75,minY,maxY);
      set('patrol',point(tx,ty),10);break;
    }
    case 'hardy':{const z=closest(world.zones.filter(z=>z.o2>=0),safeCost);if(z)set('patrol',point(z.x+shift*.65,clamp(z.y+shiftY*.45,WATER_TOP+80,floorY-40)),11);break;}
    default:break;
  }
}
function speciesChoices(f,others,offer,ctx){
  if(!speciesEnabled()||f.isBoss||f.onDryRock||f.postSpawn||f.isFrenzy||window.isMajorDangerEvent?.()||window.isBloodMoonActive?.()||window.getDuelOpponent?.(f))return;
  const p=window.EcoDynamics?.has(f,'open')?{...speciesProfile(f),style:'stalk'}:speciesProfile(f),a=speciesState(f),now=world.timeSec,{threat,hpRatio,floorY,isNight}=ctx,d=q=>dist(f.x,f.y,q.x,q.y);
  if(threat){if(now-a.lastThreat>3){rememberSpeciesPlace(f,'danger',f.x,f.y,1.25);a.lastThreat=now;}a.goal=null;a.mode=null;a.nextPlan=now+1;
    if(p.style==='shell'&&f.hunger>12&&hpRatio>.25)offer('shell',139,{x:f.x,y:f.y});return;}
  if(f.wounded||f.exhausted||f.venomTimer>0||f.ichTimer>0||hpRatio<.6||ctx.hungry)return;
  if(p.style==='hierarchy'&&a.rank>1&&f.hunger>55){const leader=others.find(o=>o.uid===a.leader);if(leader&&d(leader)<85&&fishSize(leader)>fishSize(f)*1.05){const q=speciesPoint(f,f.x+(f.x>=leader.x?1:-1)*110,f.y+35);if(q)offer('yieldRank',42,q);}}
  if(p.school&&f.hunger>72&&a.social>.35&&(ctx.oldIntent==='rally'||now>=(a.rallyCd||0))){const mates=others.filter(o=>o.id===f.id&&d(o)<420&&o.hunger>55&&!o.wounded);if(mates.length>=2){const cx=mates.reduce((s,o)=>s+o.x,0)/mates.length,cy=mates.reduce((s,o)=>s+o.y,0)/mates.length;const dSchool=dist(f.x,f.y,cx,cy);const minRally=ctx.oldIntent==='rally'?72:142;if(dSchool>minRally){const q=speciesPoint(f,cx,cy);if(q)offer('rally',34+a.social*8+(ctx.oldIntent==='rally'?6:0),q);}else if(ctx.oldIntent==='rally'){a.rallyCd=now+4.5;}}}
  if(p.memory&&now>=a.nextThink){a.nextThink=now+1.5+a.curiosity;
    if(a.goal&&speciesRisk(f,a.goal.x,a.goal.y)>2.3){a.goal=null;a.mode=null;}
    if(p.tier>=2&&f.hunger<74&&f.hunger>30){const food=closest(a.places.filter(q=>q.kind==='food'&&q.weight>.45&&q.until>now&&d(q)>75&&d(q)<650&&speciesRisk(f,q.x,q.y)<1.8),q=>d(q)-q.weight*55);if(food&&(!a.goal||a.mode!=='learnFood'||now>=a.until))speciesSetGoal(f,a,'learnFood',speciesPoint(f,food.x,food.y),7);}
    if(!isCrawler(f)&&speciesRisk(f,f.x,f.y)>2.5&&(!a.goal||a.mode!=='learnAvoid')){const q=speciesPoint(f,f.x+(f.x<world.w/2?1:-1)*230,f.y+(f.y>floorY-230?-110:80));if(q&&speciesRisk(f,q.x,q.y)<speciesRisk(f,f.x,f.y))speciesSetGoal(f,a,'learnAvoid',q,6);}
  }
  const arriveR=Math.max(28,fishRadius(f)*1.15);
  if(a.goal&&a.mode&&a.mode!=='station'&&d(a.goal)<=arriveR){
    if(a.mode==='learnFood'){if(ctx.oldIntent==='learnFood')window.dexEvent?.(f,'learnFood');const q=a.places.find(q=>q.kind==='food'&&dist(q.x,q.y,a.goal.x,a.goal.y)<100);if(q)q.weight*=.55;}
    a.goal=null;a.mode=null;
    a.nextPlan=Math.max(a.nextPlan,now+5.5+a.curiosity*4.5);
  }
  if(now>=a.nextPlan&&(!a.goal||now>=a.until)){
    // Do not yank a fish back into patrol mid-trip while it is calmly heading home/snoozing
    if((ctx.oldIntent==='home'||ctx.oldIntent==='snooze')&&a.goal==null&&Math.random()<0.65){
      a.nextPlan=now+3.5+a.curiosity*2;
    }else{
      a.nextPlan=now+3.2+a.curiosity*2;a.goal=null;a.mode=null;speciesPlan(f,a,p,ctx);
    }
  }
  if(a.goal&&a.mode&&now<a.until&&d(a.goal)>arriveR){const score=({sift:30,browse:32,station:40,patrol:32,bank:38,run:61,learnFood:50,learnAvoid:57})[a.mode]||30;offer(a.mode,score+(ctx.oldIntent===a.mode?4:0),a.goal);}
  else if(a.mode==='station'&&a.home)offer('station',39,a.home);
}
function executeSpecies(f,mode,target,spd,dt){
  const d=dist(f.x,f.y,target.x,target.y);f.tx=target.x;f.ty=target.y;let staminaRate=10,arrive=true;
  if(mode==='shell'){spd=0;staminaRate=20;f.vx*=Math.max(0,1-12*dt);f.vy*=Math.max(0,1-12*dt);}
  else if(mode==='sift'||mode==='browse'){spd*=.66;if(d<100&&f.hunger<83){const p=speciesProfile(f);if((mode==='sift'&&onCrawlerSurface(f,dailyFloor()))||(p.style==='bottom'&&f.y>dailyFloor()-85)||(mode==='browse'&&world.kelps.some(k=>k.hp>30&&Math.abs(k.x-f.x)<75&&f.y>k.y-kelpHeight(k)-20&&f.y<k.y+20)&&p.style!=='grazer')){f.hunger=Math.min(83,f.hunger+1.8*dt);if(f.biteCd<=0){f.biteCd=2.5;playEat(f);}}}}
  else if(mode==='station'){
    const ph=world.timeSec*.7+f.uid*1.3;
    f.tx=clamp(target.x+Math.cos(ph)*96,80,world.w-80);
    f.ty=clamp(target.y+Math.sin(ph*1.4)*42,WATER_TOP+55,world.h-SAND_H-65);
    spd*=.68;staminaRate=16;arrive=false;
  }
  else if(mode==='run'){spd*=1.13;staminaRate=5;}
  else if(mode==='learnAvoid'||mode==='yieldRank')spd*=1.04;
  else spd*=.8;
  return {spd,staminaRate,arrive};
}
function speciesInfo(f){if(!speciesEnabled())return '';const p=speciesProfile(f),a=speciesState(f),food=a.places.filter(q=>q.kind==='food').length,danger=a.places.filter(q=>q.kind==='danger').length;return `AI ${p.tier}/5 · ${p.role} · Tò mò ${Math.round(a.curiosity*100)}%${p.school?` / Xã hội ${Math.round(a.social*100)}%`:''}${p.memory?` · Nhớ ${food} điểm mồi / ${danger} vùng nguy hiểm`:''}${a.rank?` · Hạng đàn ${a.rank}`:''}${p.style==='doctor'&&a.client?` · Bệnh nhân gần nhất #${a.client}`:''}`;}
