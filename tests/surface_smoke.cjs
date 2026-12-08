const vm=require('vm'),fs=require('fs'),assert=require('assert');
const root=require('path').resolve(__dirname,'..')+'/';
const nil=()=>{};const grad={addColorStop:nil};const ctx2d=new Proxy({createLinearGradient:()=>grad,createRadialGradient:()=>grad},{get:(o,k)=>o[k]||nil});
const elements=new Map();function element(){return {innerHTML:'',textContent:'',style:{setProperty:nil},classList:{add:nil,remove:nil,toggle:nil},addEventListener:nil,setAttribute:nil,getContext:()=>ctx2d,appendChild:nil,prepend:nil,remove:nil,querySelector:()=>element(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:1100,height:720}),children:[],dataset:{},open:false,showModal(){this.open=true},close(){this.open=false}};}
const document={getElementById:id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id)},createElement:element,querySelector:element,querySelectorAll:()=>[],addEventListener:nil};
class Skeleton{constructor(){this.color={set:nil}}setToSetupPose(){}findSlot(){return null}updateWorldTransform(){}}
class State{setAnimation(){return {}}addAnimation(){}update(){}apply(){}getCurrent(){return null}}
const saved=new Map(); const localStorage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};
function makeContext(mode='',legacy=false){const context=vm.createContext({console,document,localStorage,URLSearchParams,location:{search:mode},confirm:()=>true,setTimeout,Date,Image:class{},performance:{now:()=>0},spine:{webgl:{ManagedWebGLRenderingContext:class{constructor(){this.gl={}}},SceneRenderer:class{}},Skeleton,AnimationState:State},soundEffect:nil,addEventListener:nil,requestAnimationFrame:nil});context.window=context;
for(const f of ['fishes_bundle.js','main.js','maps.js','ai.js','behavior.js','species_ai.js','life.js','biome.js','abyssdex_data.js','abyssdex.js','event_bundle.js','events.js','economy.js','market.js','living.js','tides.js','reef.js','terrain_living.js','surface.js','render.js'])if(!legacy||!['terrain_living.js'].includes(f))vm.runInContext(fs.readFileSync(root+f,'utf8'),context,{filename:f});

vm.runInContext(`addLog=()=>{};soundEffect=()=>{};window.onLiveEcoEvent=()=>{};
for(const e of FISH_BUNDLE){const p=e.profile;SPECIES[e.id]={...e,profile:{...p,bodyLength:({prey:52,fighter:84,bottom:76,predator:132,support:56})[p.group],scale:.1}};}
for(const e of EVENT_SPINE_BUNDLE)EVENT_SPECIES[e.id]={...e,skelData:{findAnimation:()=>false},animData:{}};
eventState.bundleReady=true;buildEnvironmentGeometry();`,context);return context;}

(async()=>{
 const run=(c,s)=>vm.runInContext(s,c,{timeout:30000});
 const c=makeContext();await run(c,'FishEconomy.start()');
 run(c,`(()=>{const ok=(v,m)=>{if(!v)throw Error(m)};
 const color0=JSON.stringify(LivingSurface.skyColors(0)),color12=JSON.stringify(LivingSurface.skyColors(12));ok(color0!==color12,'day night palette');ok(JSON.stringify(LivingSurface.skyColors(24))===color0,'midnight continuity');
 world.dayCount=1;world.dayFloat=.4;world.fishes=[];LivingSurface.reset();let sounds=0;soundEffect=(k)=>{if(k==='splash')sounds++};
 const f=spawnFish(1014405,1300,WATER_TOP+42,1,false,null,null,true);f.x=1300;f.y=WATER_TOP+42;f.hp=f.maxHp;f.hunger=100;f.stamina=100;f.facing=1;f.panicTimer=0;f.hiddenInCave=false;f.hiddenInKelp=false;
 ok(LivingSurface.start(f,true),'salmon jump');let min=1000;const x=f.x;for(let i=0;i<65;i++){world.timeSec+=.025;LivingSurface.tick(.025);LivingSurface.advance(f,.025);min=Math.min(min,f.y);}
 ok(min<WATER_TOP-20&&f.y>=WATER_TOP+24&&f.x>x+80,'arc above water and safe landing');ok(!LivingSurface.isJumping(f)&&sounds===1,'one landing splash');ok(f.skel.y===-f.y,'Spine tracks jump');ok(!LivingSurface.start(f),'cooldown');
 const snail=spawnFish(1013409,1300,WATER_TOP+42,1,false,null,null,true);ok(!LivingSurface.eligible(snail),'no snail jumping');
 f.x=1000;f.y=WATER_TOP+42;f.stamina=100;world.eventState.active='boss_kraken';ok(!LivingSurface.start(f,true),'raid block');world.eventState.active=null;
 f.x=world.dryRocks[0].x;f.y=WATER_TOP+42;ok(!LivingSurface.start(f,true),'shore collision block');
 const rainDay=Array.from({length:100},(_,i)=>i+1).find(d=>Tides.forecast(d).name==='Mưa');world.dayCount=rainDay;ok(LivingSurface.rainLevel()===1,'forecast rain');
 for(let i=0;i<100;i++){world.timeSec+=.033;LivingSurface.tick(.033);}const st=LivingSurface.stats();ok(st.drops>0&&st.drops<=100&&st.ripples>0&&st.ripples<=54,'rain ripples bounded');
 LivingSurface.drawSky(bg);LivingSurface.drawWaterline(bg);LivingSurface.drawFX(fx);LivingSurface.bankDraw(bg,world.terrain.find(o=>o.type==='bank'));
 world.eventState.active='lightning_storm';ok(LivingSurface.rainLevel()===2,'event storm override');world.eventState.active=null;
 world.dayCount=1;world.dayFloat=.4;world.o2=20;world.fishes=[];LivingSurface.reset();const rock=world.dryRocks[0];const m=spawnFish(1013617,rock.waterX+rock.side*55,WATER_TOP+45,1,false,null,null,true);m.hp=m.maxHp;m.hunger=100;m.stamina=100;m.airUntil=world.timeSec+15;
 const r=fishRadius(m),p=nearestFree(rock.waterX+rock.side*(r+14),WATER_TOP+Math.max(35,r+15),r);m.x=p.x;m.y=p.y;
 for(let i=0;i<220;i++){world.timeSec+=.033;LivingSurface.tick(.033);updateFishAI(.033);}ok(m.onDryRock&&m.y<WATER_TOP,'mudskipper perches above water');
 world.o2=92;world.eventState.active='lightning_storm';world.timeSec+=6;updateFishAI(.033);ok(!m.onDryRock&&m.y>WATER_TOP,'mudskipper returns in storm');world.eventState.active=null;
 viewSurface();ok(world.cam.y-world.vh/(2*world.cam.zoom)<1,'surface camera');
 })()`);
 for(const mode of ['?mode=sandbox','?live=1']){const sb=makeContext(mode);run(sb,`world.dayCount=Array.from({length:100},(_,i)=>i+1).find(d=>Tides.forecast(d).name==='Bão biển');if(LivingSurface.rainLevel()!==2)throw Error('weather mode');`);}
 console.log('Living Surface PASS: day/night continuity, forecast, actual arc, splash, Spine, cooldown, eligibility, raid/shore guard, bounded rain, rendering calls, mudskipper, camera, sandbox/LIVE weather');
})().catch(e=>{console.error(e);process.exitCode=1});
