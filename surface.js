'use strict';
// Living Surface: deterministic sky, bounded visual weather and real Spine breaches.
(() => {
  const TAU=Math.PI*2, mix=(a,b,t)=>a+(b-a)*t, frac=n=>n-Math.floor(n);
  const hash=n=>frac(Math.sin(n*127.1+74.7)*43758.5453);
  const palettes=[ // hour, zenith, horizon
    [0,[12,24,55],[45,65,104]], [4.5,[18,32,67],[69,74,117]],
    [6,[104,123,169],[255,193,143]], [8,[77,166,219],[196,232,237]],
    [12,[64,155,211],[204,240,245]], [16,[94,169,216],[245,221,180]],
    [18.5,[87,81,150],[255,148,105]], [20,[30,36,83],[99,81,132]],
    [22,[14,26,58],[48,65,106]], [24,[12,24,55],[45,65,104]]
  ];
  const skyColors=hour=>{hour=((hour%24)+24)%24;let i=0;while(i<palettes.length-2&&hour>palettes[i+1][0])i++;const a=palettes[i],b=palettes[i+1],t=(hour-a[0])/(b[0]-a[0]);return [1,2].map(k=>a[k].map((v,j)=>mix(v,b[k][j],t)));};
  const rgb=a=>`rgb(${a.map(Math.round).join(',')})`;
  let arcs=new WeakMap(),cooldown=new WeakMap(),active=0,nextJump=0, rainBudget=0, drops=[],ripples=[],sprays=[],lastWorld=null,lastTime=-1,flash=0;
  const LIMIT={drops:100,ripples:54,sprays:96,jumps:2};
  function reset(){arcs=new WeakMap();cooldown=new WeakMap();active=0;nextJump=0;rainBudget=0;drops=[];ripples=[];sprays=[];flash=0;lastWorld=world.fishes;lastTime=world.timeSec;}
  function weather(){const w=window.Tides?.weather()||{name:'Nắng đẹp',light:1};return world.eventState?.active==='lightning_storm'?{...w,name:'Bão biển',icon:'⛈️',light:.45}:w;}
  function rainLevel(){const n=weather().name;return n==='Bão biển'?2:n==='Mưa'?1:0;}
  function storm(){return rainLevel()===2;}
  function bankNear(x,pad=0){return world.dryRocks.some(r=>Math.abs(x-r.x)<r.w*.5+pad);}
  function ripple(x,power=1){if(ripples.length>=LIMIT.ripples)ripples.shift();ripples.push({x,t:0,life:.68+power*.25,power});}
  function splash(x,power=1,audible=true){ripple(x,power);for(let i=0;i<Math.floor(9*power)&&sprays.length<LIMIT.sprays;i++){const side=i%2?1:-1;sprays.push({x:x+(Math.random()-.5)*8,y:WATER_TOP,vx:side*(22+Math.random()*105)*power,vy:-(35+Math.random()*90)*power,t:0,life:.32+Math.random()*.28,r:1+Math.random()*1.8});}if(audible&&typeof soundEffect==='function')soundEffect('splash',x,WATER_TOP,power);}
  function tick(dt){if(lastWorld!==world.fishes||world.timeSec<lastTime)reset();lastTime=world.timeSec;
    // WeakMap does not hold deleted fish. Recount so death/sale never blocks future jumps.
    active=world.fishes.reduce((n,f)=>n+(arcs.has(f)?1:0),0);
    const rain=rainLevel();rainBudget=rain?Math.min(12,rainBudget+dt*(rain===2?85:45)):0;
    while(rainBudget>=1){rainBudget--;if(drops.length>=LIMIT.drops)break;const x=Math.random()*world.w;drops.push({x,y:-12-Math.random()*35,vx:rain===2?210:90,vy:rain===2?410:325});}
    for(let i=drops.length-1;i>=0;i--){const p=drops[i];p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.y>=WATER_TOP||p.x>world.w){if(p.x<world.w&&!bankNear(p.x))ripple(p.x,rain===2?.65:.42);drops.splice(i,1);}}
    for(let i=ripples.length-1;i>=0;i--){const p=ripples[i];p.t+=dt;if(p.t>=p.life)ripples.splice(i,1);}
    for(let i=sprays.length-1;i>=0;i--){const p=sprays[i];p.t+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=420*dt;if(p.t>=p.life||p.y>WATER_TOP+3)sprays.splice(i,1);}
    flash=Math.max(0,flash-dt*3.8);if(rain===2&&Math.random()<dt*.055)flash=.7;
  }
  function eligible(f){return !f.onDryRock&&!f.hiddenInCave&&!f.hiddenInKelp&&!f.exhausted&&!f.postSpawn&&!hasTrait(f,'amphibious')&&f.p.zone!=='bottom'&&fishSize(f)<190&&(hasTrait(f,'spawningFrenzy')||hasTrait(f,'surfaceDash')||hasTrait(f,'agileDodge')&&f.p.group==='prey'||f.p.group==='fighter'&&![1013129].includes(f.id));}
  function safe(f){return !world.eventState?.active&&!window.getDuelOpponent?.(f)&&!f.panicTimer&&f.hp>f.maxHp*.65&&f.hunger>42&&f.stamina>48&&!storm();}
  function start(f,force=false){if(!eligible(f)||!safe(f)||arcs.has(f)||active>=LIMIT.jumps||!force&&(world.timeSec<nextJump||world.timeSec<(cooldown.get(f)||0)))return false;
    if(f.y<WATER_TOP+14||f.y>WATER_TOP+105)return false;
    const size=fishSize(f),r=fishRadius(f),span=clamp(size*1.35+85,115,245);let dir=f.facing<0?-1:1;
    const valid=d=>{const end=f.x+d*span;return end>r+16&&end<world.w-r-16&&!bankNear(f.x,r+8)&&!bankNear(end,r+8)&&lineClear(f.x,f.y,end,WATER_TOP+40,r);};
    if(!valid(dir)){dir=-dir;if(!valid(dir))return false;}
    const endY=WATER_TOP+Math.max(28,r+8),apex=Math.max(23,Math.min(55,size*.18+22));
    arcs.set(f,{x:f.x,y:f.y,endX:f.x+dir*span,endY,apex,t:0,duration:1.05+Math.min(.35,size/600),dir,exit:false,entry:false});active++;nextJump=world.timeSec+1.8;cooldown.set(f,world.timeSec+18+Math.random()*18);f.stamina=Math.max(0,f.stamina-7);f.nav=null;f.huntTarget=null;f.pendingTurnFlip=false;f.state.setAnimation(0,'swim',true);return true;
  }
  function pose(f,dt){f.state.update(dt*1.15);f.state.apply(f.skel);f.skel.x=f.x;f.skel.y=-f.y;f.skel.scaleX=f.facing*fishScale(f);f.skel.scaleY=fishScale(f);f.skel.updateWorldTransform();}
  function finish(f,a,abort=false){arcs.delete(f);active=Math.max(0,active-1);const p=nearestFree(f.x,Math.max(WATER_TOP+28,abort?f.y:a.endY),fishRadius(f));f.x=p.x;f.y=p.y;f.tx=p.x+a.dir*90;f.ty=p.y+65;f.vx=a.dir*75;f.vy=42;f.nav=null;}
  function advance(f,dt){const a=arcs.get(f);if(!a)return false;if(world.eventState?.active||window.getDuelOpponent?.(f)||f.hp<f.maxHp*.45||f.panicTimer>0){finish(f,a,true);pose(f,dt);return true;}
    const oldY=f.y;a.t=Math.min(a.duration,a.t+dt);const u=a.t/a.duration;
    f.x=mix(a.x,a.endX,u);const base=mix(a.y,a.endY,u),mid=(a.y+a.endY)*.5;f.y=base-4*u*(1-u)*(mid-a.apex);f.facing=a.dir;f.vx=(a.endX-a.x)/a.duration;f.vy=(f.y-oldY)/Math.max(.001,dt);f.intent='surfaceJump';f.hiddenInCave=false;f.hiddenInKelp=false;
    if(!a.exit&&oldY>=WATER_TOP&&f.y<WATER_TOP){a.exit=true;splash(f.x,.7,false);}
    if(!a.entry&&a.exit&&oldY<WATER_TOP&&f.y>=WATER_TOP){a.entry=true;splash(f.x,clamp(fishSize(f)/100,.75,1.5));}
    if(u>=1)finish(f,a);pose(f,dt);return true;
  }
  function maybe(f,dt,oldIntent){if(arcs.has(f))return advance(f,dt);if(!eligible(f)||!safe(f)||world.timeSec<nextJump||world.timeSec<(cooldown.get(f)||0))return false;
    const rate=world.rainTimer>0?.26:['play','dash','stalk','feed'].includes(oldIntent)?.11:hasTrait(f,'surfaceDash')||hasTrait(f,'spawningFrenzy')?.045:.017;
    if(f.y<=WATER_TOP+105&&Math.random()<dt*rate&&start(f))return advance(f,dt);return false;}
  function drawSky(ctx){const w=world.w,h=WATER_TOP,hour=world.dayFloat*24,colors=skyColors(hour),wet=rainLevel(),overcast=wet?wet===2?.70:.52:weather().name==='Âm u'?.45:0;
    const light=Math.max(0,Math.sin((hour-6)/12*Math.PI)),night=clamp(1-light*2,0,1)*(hour<6||hour>19?1:.15);const cols=colors.map((c,i)=>c.map((v,j)=>mix(v,[i?117:55,i?135:69,i?151:91][j],overcast)));
    ctx.save();ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,rgb(cols[0]));g.addColorStop(1,rgb(cols[1]));ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    if(night>.03){for(let i=0;i<95;i++){const x=hash(i+811)*w,y=5+hash(i+245)*h*.69,r=.55+hash(i+929)*1.2;ctx.globalAlpha=night*(1-overcast)*(.45+.55*(.5+.5*Math.sin(world.timeSec*1.8+i*2.1)));ctx.fillStyle='#f3f8ff';ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();}ctx.globalAlpha=1;}
    const dayPhase=clamp((hour-5.5)/13.5,0,1),moonPhase=frac((hour+5)/24);const sunX=w*(.10+.8*dayPhase),sunY=h*(.82-.57*Math.sin(dayPhase*Math.PI));
    if(hour>=5.5&&hour<=19){ctx.globalAlpha=(1-overcast)*.9;ctx.fillStyle=hour<7||hour>17?'#ffddac':'#fff5c9';ctx.beginPath();ctx.arc(sunX,sunY,16,0,TAU);ctx.fill();ctx.globalAlpha*=.12;ctx.beginPath();ctx.arc(sunX,sunY,25,0,TAU);ctx.fill();ctx.globalAlpha=1;}
    if(hour<6||hour>18.5){const x=w*(.12+.76*moonPhase),y=24+12*Math.cos(moonPhase*TAU);ctx.globalAlpha=(1-overcast)*.93;ctx.fillStyle='#eaf3ec';ctx.beginPath();ctx.arc(x,y,12,0,TAU);ctx.fill();ctx.fillStyle='rgba(111,141,160,.24)';ctx.beginPath();ctx.arc(x-3,y+2,3.6,0,TAU);ctx.fill();ctx.globalAlpha=1;}
    for(let i=0;i<(wet?16:10);i++){const width=140+hash(i+14)*180,height=10+hash(i+29)*14,x=frac((hash(i+17)*w+world.timeSec*(wet===2?37:wet?19:7))/(w+420))*(w+420)-210,y=12+hash(i+76)*38;ctx.globalAlpha=wet?.78:.34+.32*light;ctx.fillStyle=wet===2?'#4c5c73':wet||overcast?'#a2adb9':night>.5?'#8595b5':'#f5fbfa';ctx.beginPath();ctx.ellipse(x,y,width*.5,height*.47,0,0,TAU);ctx.ellipse(x-width*.21,y-height*.18,width*.25,height*.64,0,0,TAU);ctx.ellipse(x+width*.13,y-height*.33,width*.29,height*.75,0,0,TAU);ctx.fill();}
    ctx.globalAlpha=1;if(flash>0){ctx.fillStyle=`rgba(223,237,255,${flash*.45})`;ctx.fillRect(0,0,w,h);}ctx.restore();
  }
  function drawWaterline(ctx){const w=world.w,t=world.timeSec,amp=storm()?5.5:2.8;ctx.save();ctx.beginPath();ctx.rect(0,0,w,world.h);ctx.clip();for(let layer=0;layer<3;layer++){ctx.strokeStyle=['rgba(209,244,255,.62)','rgba(121,207,223,.32)','rgba(206,244,244,.18)'][layer];ctx.lineWidth=layer===0?2:1.5;ctx.beginPath();for(let x=0;x<=w;x+=12){let y=WATER_TOP+layer*5+Math.sin(x*.018+t*2.2+layer)*amp+Math.sin(x*.042-t*1.4)*1.1;if(x===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();}ctx.restore();}
  function drawFX(ctx){ctx.save();ctx.beginPath();ctx.rect(0,0,world.w,world.h);ctx.clip();ctx.lineCap='round';for(const p of ripples){const u=p.t/p.life,rx=(8+u*45)*p.power,ry=Math.max(1.1,rx*.16);ctx.globalAlpha=(1-u)*.8;ctx.strokeStyle='#e1f7ff';ctx.lineWidth=1.6;ctx.beginPath();ctx.ellipse(p.x,WATER_TOP+3,rx,ry,0,0,TAU);ctx.stroke();}ctx.globalAlpha=1;for(const p of sprays){ctx.globalAlpha=1-p.t/p.life;ctx.fillStyle='#edfcff';ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,TAU);ctx.fill();}ctx.globalAlpha=1;ctx.strokeStyle='rgba(209,232,248,.62)';ctx.lineWidth=1.1;ctx.beginPath();for(const p of drops){ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-p.vx*.035,p.y-p.vy*.035);}ctx.stroke();ctx.restore();}
  function bankDraw(ctx,o){const img=TERRAIN_IMAGES.bank;if(!img?.complete||!img.naturalWidth)return;ctx.save();if(o.x>world.w/2){ctx.translate(o.x+o.w,o.y);ctx.scale(-1,1);ctx.drawImage(img,0,0,o.w,o.h);}else ctx.drawImage(img,o.x,o.y,o.w,o.h);ctx.restore();}
  INTENT.surfaceJump='💦'; INTENT_LABEL.surfaceJump='Nhảy qua mặt nước';
  window.LivingSurface={tick,maybe,start,advance,reset,weather,rainLevel,skyColors,drawSky,drawWaterline,drawFX,bankDraw,splash,storm,eligible,isJumping:f=>arcs.has(f),stats:()=>({active,drops:drops.length,ripples:ripples.length,sprays:sprays.length})};
})();
