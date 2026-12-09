'use strict';
// Living Seasons: calendar-derived state, no save schema changes, no gameplay RNG in visuals.
(() => {
 const seasons=[
  {id:'spring',name:'Xuân · Sinh trưởng',icon:'🌸',temp:.3,light:1.08,egg:1.35,grow:1.4,mutation:1.25,rot:1,food:1.18,flow:1,tip:'Rạn lớn nhanh, trứng dễ nở; giữ đội dọn đáy.'},
  {id:'summer',name:'Hè · Nắng ấm',icon:'☀️',temp:1.4,light:1.18,egg:1.05,grow:1.12,mutation:1,rot:1.35,food:1.12,flow:1,tip:'Nước ấm, phân phân hủy nhanh; giữ hang mát và O₂.'},
  {id:'autumn',name:'Thu · Hải lưu',icon:'🍂',temp:-.25,light:.95,egg:1,grow:1,mutation:1,rot:1,food:1,flow:1.25,tip:'Dòng nước mạnh; rạn che trứng, giá bán được hỗ trợ.'},
  {id:'winter',name:'Đông · Vực sâu',icon:'❄️',temp:-1.25,light:.78,egg:.9,grow:.82,mutation:1,rot:.85,food:.8,flow:.9,tip:'Ít phù du, cá tiết kiệm năng lượng; giữ nơi trú và thức ăn.'}
 ];
 const neutral={temp:0,light:1,egg:1,grow:1,mutation:1,rot:1,food:1,flow:1};
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const day=()=>Math.max(1,Math.floor(world.dayCount||1));
 const index=(d=day())=>Math.floor((Math.max(1,d)-1)/4)%4;
 const active=()=>!!window.FishEconomy?.active?.();
 const current=()=>seasons[index()];
 const dayIn=()=>((day()-1)%4)+1;
 const smooth=t=>t*t*(3-2*t);
 let weatherKey='',weatherCache=neutral;
 function factors(){if(!active())return neutral;const key=day()+':'+Math.floor((world.dayFloat||0)*1440);if(key===weatherKey)return weatherCache;weatherKey=key;
  const cur=current(),prev=seasons[(index()+3)%4];const t=day()===1?1:smooth(clamp((dayIn()-1+(world.dayFloat||0))/.35,0,1));
  weatherCache={};for(const k of Object.keys(neutral))weatherCache[k]=prev[k]+(cur[k]-prev[k])*t;return weatherCache;
 }
 let zones=[],lastTick=-Infinity,mapKey='',lastHud='',lastNotice='';
 function refresh(force=false){const now=world.timeSec||0,key=world.bgId+':'+world.w+':'+world.h;
  if(!force&&key===mapKey&&now>=lastTick&&now-lastTick<.6)return zones;
  if(key!==mapKey||now<lastTick){lastNotice='';lastHud='';}mapKey=key;lastTick=now;
  const w=world.w,h=world.h-WATER_TOP-SAND_H,phase=(day()-1+(world.dayFloat||0))*Math.PI/2;
  const y=n=>WATER_TOP+h*n,summer=index()===1,autumn=index()===2;
  zones=[
   {kind:'warm',name:'Dải nắng ấm',x:w*(.34+.17*Math.sin(phase)),y:y(.32+.06*Math.cos(phase)),rx:w*.25,ry:h*.32,temp:3,o2:world.dayFloat>=.25&&world.dayFloat<19/24?6:-5,light:.14,food:.30,flowX:0,nh3:0},
   {kind:'cold',name:'Mạch nước lạnh',x:w*(.67+.15*Math.cos(phase+.8)),y:y(.66+.07*Math.sin(phase)),rx:w*.22,ry:h*.30,temp:-3,o2:10,light:-.08,food:0,flowX:0,nh3:0},
   {kind:'current',name:'Luồng hải lưu',x:w*(.50+.12*Math.sin(phase+2)),y:y(.48+.09*Math.cos(phase+1)),rx:w*.40,ry:h*.19,temp:0,o2:5,light:0,food:.12,flowX:(autumn?32:22)*Math.cos(phase*.5),nh3:-7}
  ];
  // Aggregate organic loads into six seabed catchments. No independent toxic particles or save state.
  if(active()){
   const bins=Array.from({length:6},()=>({mass:0,x:0,y:0}));
   function add(o,m){if(!Number.isFinite(o.x)||!Number.isFinite(o.y)||m<=0)return;const b=bins[clamp(Math.floor(o.x/w*6),0,5)];b.mass+=m;b.x+=o.x*m;b.y+=o.y*m;}
   for(const p of world.wastes||[])if(p.rotting||p.age>=25/factors().rot)add(p,p.kind==='large'?1.5:1);
   for(const p of world.corpses||[])if(p.age>=20)add(p,2.2*clamp(p.mass/Math.max(1,p.maxMass),0,1));
   const dirty=bins.filter(b=>b.mass>=3).sort((a,b)=>b.mass-a.mass).slice(0,2);
   for(const b of dirty){const x=b.x/b.mass,cy=b.y/b.mass,load=clamp((b.mass-2)/7,0,1);zones.push({kind:'dirty',name:'Túi nước tù',x,y:cy,rx:w*.14,ry:h*.22,temp:0,o2:-10*load,light:-.12*load,food:-.12*load,flowX:0,nh3:13*load,strength:load});}
  }
  return zones;
 }
 function sample(x,y){const out={temp:0,o2:0,light:0,food:1,flowX:0,nh3:0,zone:null,weight:0};if(!active())return out;
  for(const z of zones){const dx=(x-z.x)/z.rx,dy=(y-z.y)/z.ry,d=dx*dx+dy*dy;if(d>=1)continue;const a=(1-d)*(1-d);for(const k of ['temp','o2','light','flowX','nh3'])out[k]+=z[k]*a;out.food+=z.food*a;if(a>out.weight){out.weight=a;out.zone=z.name;}}
  out.temp=clamp(out.temp,-3,3);out.o2=clamp(out.o2,-10,14);out.nh3=clamp(out.nh3,-8,13);out.food=clamp(out.food,.8,1.35);return out;
 }
 function candidates(kind){return active()?zones.filter(z=>kind==='cold'?z.kind==='cold':z.o2>=5):[];}
 function sale(f,flow,total){if(!active()||f.growth<.9)return 1;const id=current().id;if(id!=='autumn'&&id!=='winter')return 1;const scarcity=clamp(1-Math.max(0,flow)/5,0,1)*clamp(1-Math.max(0,total)/8,0,1);return 1+(id==='winter'?.30:.20)*scarcity;}
 function tick(){refresh();const cur=current(),next=seasons[(index()+1)%4],remaining=4-dayIn();const msg=cur.icon+' '+cur.name+' · '+dayIn()+'/4'+(remaining===0?' · Mai: '+next.icon+' '+next.name:remaining===1?' · Sắp tới: '+next.icon+' '+next.name:'');
  const node=document.getElementById('seasonLabel');if(node&&lastHud!==msg){node.textContent=msg;node.title=cur.tip+(remaining<=1?' | Mùa tới: '+next.tip:'');if(node.dataset)node.dataset.season=cur.id;lastHud=msg;}
  if(active()&&lastNotice!==day()+':'+mapKey){lastNotice=day()+':'+mapKey;if(dayIn()===3)addLog('🌊 Dự báo: còn một ngày trọn trước '+next.name+'. '+next.tip,'env');else if(dayIn()===1&&day()>1)addLog(cur.icon+' Bắt đầu '+cur.name+'. '+cur.tip,'env');}
 }
 // Authored transparent vector sprites, batched into the existing background layer.
 const art={};for(const k of ['warm','cold','current','dirty','spring','autumn','winter']){const im=new Image();im.src='terrain/seasons/'+k+'.svg';art[k]=im;}
 const hash=n=>{const a=Math.sin(n*127.1+311.7)*43758.5453;return a-Math.floor(a);};
 function drawSprite(ctx,k,x,y,w,h,alpha){const im=art[k];if(!im?.complete||!im.naturalWidth)return;ctx.globalAlpha=alpha;ctx.drawImage(im,x-w/2,y-h/2,w,h);}
 function draw(ctx){if(!world.showAtmosphere)return;refresh();const time=world.timeSec||0,cur=current(),daylight=Math.max(0,Math.sin((world.dayFloat-.25)*Math.PI*2));ctx.save();ctx.beginPath();ctx.rect(0,WATER_TOP,world.w,world.h-WATER_TOP-SAND_H);ctx.clip();
  for(const z of zones){const alpha=z.kind==='warm'?.33*(.3+.7*daylight):z.kind==='dirty'?.30*(z.strength||0):z.kind==='cold'?.28:.24;drawSprite(ctx,z.kind,z.x,z.y,z.rx*2,z.ry*2,alpha);
   if(z.kind==='current'){for(let i=0;i<12;i++){const t=((hash(i+19)+time*.016*Math.sign(z.flowX||1))%1+1)%1;const x=z.x+(t-.5)*z.rx*1.7,y=z.y+(hash(i+40)-.5)*z.ry+Math.sin(t*6.28+i)*12;drawSprite(ctx,'current',x,y,75+hash(i+74)*100,18,.22);}}
  }
  if(cur.id!=='summer'){for(let i=0;i<30;i++){const t=hash(i+200),x=((hash(i+8)*world.w+time*(cur.id==='autumn'?7:2))%world.w),y=WATER_TOP+((hash(i+300)*(world.h-WATER_TOP-SAND_H)+time*(cur.id==='winter'?-3:2))%(world.h-WATER_TOP-SAND_H)+(world.h-WATER_TOP-SAND_H))%(world.h-WATER_TOP-SAND_H);const size=cur.id==='autumn'?10+t*11:6+t*7;ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(time*.5+i)*.8);drawSprite(ctx,cur.id,0,0,size,size,.24+t*.20);ctx.restore();}}
  ctx.restore();
 }
 window.LivingSeasons={current,dayIn,factors,refresh,sample,candidates,sale,tick,draw,active,reset:()=>{lastTick=-Infinity;mapKey='';lastHud='';lastNotice='';weatherKey='';zones=[];}};
})();
