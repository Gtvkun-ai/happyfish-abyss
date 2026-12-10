'use strict';
// Optional calm-life layer; urgent utility choices remain authoritative.
(() => {
 const data=window.FishPersonalityData;
 const label={food:'Thăm tuyến kiếm ăn',kelp:'Dạo mép rong',school:'Dạo cùng đàn',flow:'Thăm dòng nước',open:'Dạo khoảng nước',cave:'Quanh cửa hang',bottom:'Dạo nền đáy',dark:'Dạo vùng tối',shore:'Thăm chân bờ',night:'Nhịp sống ngày đêm',cold:'Thăm vùng mát',surface:'Lướt tầng mặt',station:'Dạo trạm vệ sinh',bubble:'Thăm cột khí',nursery:'Ghé ổ trứng',light:'Tắm nắng'};
 INTENT.signature='✧';INTENT_LABEL.signature='Tập tính riêng';
 const get=f=>data[f.id];
 const state=f=>f.signatureMind||(f.signatureMind={next:0,goal:null,step:0,stay:0});
 const temperament=f=>{const g=f.genes||{};return (g.curiosityGene??.5)>.72?'Hiếu kỳ':(g.courageGene??.5)<.32?'Thận trọng':(g.socialGene??.5)>.72?'Hòa đồng':(g.aggressionOffset??0)>15?'Nóng tính':(g.speedGene??1)<.9?'Thong thả':'Điềm tĩnh';};
 function goal(f,p,others,ctx,s){
  const floor=ctx.floorY,top=WATER_TOP+70, span=floor-top, r=fishRadius(f), d=o=>dist(f.x,f.y,o.x,o.y), near=a=>closest(a,d);
  const side=(s.step+f.uid)%2?1:-1, stride=(105+((f.id%97)+1)*1.8)*(.8+(f.genes?.curiosityGene??.5)*.4), phase=s.step*1.7+f.uid;
  const band=p.zone==='surface'?top+65:p.zone==='bottom'?floor-20:top+span*.48;
  const open=()=>({x:f.x+side*stride,y:band+Math.sin(phase)*(p.zone==='mid'?100:22)});
  let q=null,k,c,z;
  switch(p.kind){
   case 'food': {const memory=f.speciesMind?.places?.filter(o=>o.kind==='food'&&o.until>world.timeSec)||[];q=near(memory);if(!q)q=near(world.everyday?.patches||[]);break;}
   case 'kelp': k=near(world.kelps.filter(k=>k.hp>30&&(p.zone!=='bottom'||!window.Reef?.isSurface?.(k))));if(k){const surf=!!window.Reef?.isSurface?.(k);q={x:k.x+side*(32+r),y:surf?Math.max(top,k.y-kelpHeight(k)*(.48+.16*Math.sin(phase))):(p.zone==='bottom'?floor-25:k.y-kelpHeight(k)*(.58+.16*Math.sin(phase)))};}break;
   case 'school': {const mates=others.filter(o=>o.id===f.id&&d(o)<650&&!o.wounded);const leader=p.nick==='Hoàng tộc rạn'?mates.find(o=>o.uid===f.speciesMind?.leader):null;const b=leader||near(mates);if(b){const gap=r+fishRadius(b)+(hasTrait(f,'alarmLeader')?70:28);q={x:b.x-(b.facing||1)*gap+Math.cos(phase)*20,y:b.y+side*(leader?20:35)};}break;}
   case 'flow': z=near(world.zones.filter(z=>Math.abs(z.flowX||0)>12));if(z)q={x:z.x+side*z.rx*.35,y:z.y-z.ry*.1};else {const a=window.Aeration?.running?.()&&window.Aeration?.device?.().id==='pump'&&window.Aeration.refuges(f.y);const b=a&&near(a);if(b)q={x:b.x+side*80,y:b.y};}break;
   case 'cave': if(window.EcoDynamics?.has(f,'open')){q={x:f.x+side*stride,y:top+span*.48};break;} {const av=world.timeSec<(f._avoidCaveUntil||0)?f._avoidCaveIdx:-1;c=(f.homeCaveIdx!==av&&world.caves[f.homeCaveIdx])||near(world.caves.filter((cv,i)=>i!==av&&(cv.ownerUid==null||cv.ownerUid===f.uid)));}if(c)q={x:c.x+side*(c.r*.65+r),y:c.y-c.r*.25};break;
   case 'bottom': q={x:f.x+side*stride,y:floor-8};break;
   case 'dark': z=near(world.zones.filter(z=>z.light<.35));if(z)q={x:z.x+side*z.rx*.23,y:p.zone==='bottom'?Math.min(floor-25,z.y+50):z.y};break;
   case 'shore': c=near(world.dryRocks);if(c)q={x:c.x+side*c.w*.5,y:c.y+c.h+r+20};break;
   case 'night': if(ctx.isNight)q={x:f.x+side*stride,y:floor-20};else{z=near(world.zones.filter(z=>z.light<.45));if(z)q={x:z.x,y:Math.min(floor-30,z.y+60)};}break;
   case 'cold': {const a=findCoolRefuge(f);if(a)q={x:a.x+side*45,y:a.y};break;}
   case 'surface': {const sf=s.step%2===0?near(world.kelps.filter(k=>k.hp>30&&window.Reef?.isSurface?.(k))):null;q=sf?{x:sf.x+side*(28+r),y:Math.max(top,sf.y-kelpHeight(sf)*.48)}:{x:f.x+side*stride,y:top+35+Math.sin(phase)*24};break;}
   case 'station': c=f.speciesMind?.home;if(c)q={x:c.x+side*85,y:c.y+Math.sin(phase)*45};break;
   case 'bubble': {const a=window.Aeration?.refuges?.(f.y)||[];c=near(a);if(c)q=s.step%3===0?{x:c.x+side*145,y:p.zone==='surface'?top+55:c.y-80}:{x:c.x+side*25,y:c.y};break;}
   case 'nursery': c=near(world.eggs.filter(e=>e.health>0&&d(e)<850));if(c)q={x:c.x+side*28,y:c.y-38};else{k=near(world.kelps.filter(k=>k.hp>30));if(k)q={x:k.x+side*35,y:k.y-kelpHeight(k)*.5};}break;
   case 'light': z=near(world.zones.filter(z=>z.light>.6));if(z)q={x:z.x+side*z.rx*.25,y:top+70};break;
   case 'open': q=open();break;
  }
  // If habitat absent, normal AI takes over. No fake signature observations.
  if(!q)return null;
  if(isCrawler(f))q.y=floor-8;
  const pt=speciesPoint(f,q.x,q.y);if(!pt||d(pt)<20||speciesRisk(f,pt.x,pt.y)>2.2)return null;
  const env=sampleEnv(pt.x,pt.y);if(env.o2<30||env.nh3>75)return null;
  return pt;
 }
 function choices(f,others,offer,ctx){
  const p=get(f);if(!p||!speciesEnabled())return;
  const s=state(f),now=world.timeSec;
  if(ctx.threat||ctx.hungry||ctx.hpRatio<.72||f.hunger<68||f.stamina<48||f.wounded||f.exhausted||f.isBoss||f.isFrenzy||f.postSpawn||f.onDryRock||f.ichTimer>0||f.venomTimer>0||window.isMajorDangerEvent?.()||window.isBloodMoonActive?.()||window.getDuelOpponent?.(f)) {s.goal=null;s.stay=0;s.next=now+3;return;}
  if(ctx.oldIntent!=='signature')s.stay=0;
  if(s.goal&&(now>s.expires||(p.kind==='bubble'&&!window.Aeration?.running?.()))){s.goal=null;s.stay=0;s.next=now+4;}
  if(!s.goal&&now>=s.next){s.step++;s.goal=goal(f,p,others,ctx,s);s.stay=0;s.expires=now+18;s.next=now+4;}
  if(s.goal)offer('signature',p.kind==='nursery'&&world.eggs.some(e=>e.health>0&&dist(s.goal.x,s.goal.y,e.x,e.y)<110)?67:(['cave','school','station'].includes(p.kind)?47:53)+(ctx.oldIntent==='signature'?5:0),s.goal);
 }
 function execute(f,target,spd,dt){
  const p=get(f),s=state(f),now=world.timeSec, d=dist(f.x,f.y,target.x,target.y),curiosity=f.genes?.curiosityGene??.5;
  f.tx=target.x;f.ty=target.y;
  if(d<Math.max(35,fishRadius(f)*.9)){s.stay+=dt;if(s.stay>=p.wait*(1.15-curiosity*.3)){window.dexEvent?.(f,'signature');s.goal=null;s.stay=0;s.next=now+5+(1-curiosity)*6+(f.uid%4);}}
  else s.stay=0;
  return {spd:spd*p.speed*(.92+curiosity*.16)*(d<35?.40:1),staminaRate:9,arrive:true};
 }
 window.FishPersonality={get,label,state,temperament,goal,choices,execute};
})();
