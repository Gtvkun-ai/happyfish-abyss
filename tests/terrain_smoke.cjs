const vm=require('vm'),fs=require('fs'),assert=require('assert');
const root=require('path').resolve(__dirname,'..')+'/';
const nil=()=>{};const ctx2d=new Proxy({},{get:(o,k)=>o[k]||nil});
const elements=new Map();function element(){return {innerHTML:'',textContent:'',style:{setProperty:nil},classList:{add:nil,remove:nil,toggle:nil},addEventListener:nil,setAttribute:nil,getContext:()=>ctx2d,appendChild:nil,prepend:nil,remove:nil,querySelector:()=>element(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:1100,height:720}),children:[],dataset:{},open:false,showModal(){this.open=true},close(){this.open=false}};}
const document={getElementById:id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id)},createElement:element,querySelector:element,querySelectorAll:()=>[],addEventListener:nil};
class Skeleton{constructor(){this.color={set:nil}}setToSetupPose(){}findSlot(){return null}updateWorldTransform(){}}
class State{setAnimation(){return {}}addAnimation(){}update(){}apply(){}getCurrent(){return null}}
const saved=new Map(); const localStorage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};
function makeContext(mode='',legacy=false){const context=vm.createContext({console,document,localStorage,URLSearchParams,location:{search:mode},confirm:()=>true,setTimeout,Date,Image:class{},performance:{now:()=>0},spine:{webgl:{ManagedWebGLRenderingContext:class{constructor(){this.gl={}}},SceneRenderer:class{}},Skeleton,AnimationState:State},soundEffect:nil,addEventListener:nil,requestAnimationFrame:nil});context.window=context;
for(const f of ['fishes_bundle.js','main.js','maps.js','ai.js','behavior.js','species_ai.js','life.js','biome.js','abyssdex_data.js','abyssdex.js','event_bundle.js','events.js','economy.js','market.js','living.js','tides.js','reef.js','terrain_living.js'])if(!legacy||!['terrain_living.js'].includes(f))vm.runInContext(fs.readFileSync(root+f,'utf8'),context,{filename:f});

vm.runInContext(`addLog=()=>{};soundEffect=()=>{};window.onLiveEcoEvent=()=>{};
for(const e of FISH_BUNDLE){const p=e.profile;SPECIES[e.id]={...e,profile:{...p,bodyLength:({prey:52,fighter:84,bottom:76,predator:132,support:56})[p.group],scale:.1}};}
for(const e of EVENT_SPINE_BUNDLE)EVENT_SPECIES[e.id]={...e,skelData:{findAnimation:()=>false},animData:{}};
eventState.bundleReady=true;buildEnvironmentGeometry();`,context);return context;}
(async()=>{
 const run=(c,s)=>vm.runInContext(s,c,{timeout:30000});
 const legacy=makeContext('',true);await run(legacy,'FishEconomy.start()');
 const c=makeContext();await run(c,'FishEconomy.start()');
 const result=run(c,`(()=>{const ok=(v,m)=>{if(!v)throw Error(m)};
 ok(world.terrainSites.length===2,'legacy starter migration');ok(LivingTerrain.valid(world.terrainSites),'valid starter');
 let s=world.terrainSites[0];const oldCash=FishEconomy.account().cash;ok(!LivingTerrain.plant('stone',s.nx*world.w),'overlap rejected');ok(FishEconomy.account().cash===oldCash,'no charge on rejection');
 world.kelps=[];let x=0;for(let i=100;i<world.w;i+=10){if(LivingTerrain.canPlace('stone',i)){x=i;break;}}ok(x,'free slot');const rock=LivingTerrain.plant('stone',x);ok(rock,'purchase rock');ok(FishEconomy.account().cash===oldCash-25,'purchase charge');ok(!Reef.canPlace('soft',x),'reef cannot overlap rock');
 ok(LivingTerrain.upgrade(s.id),'upgrade');ok(s.level===1,'level one');const h=LivingTerrain.maxHp(s);ok(h>250,'hp upgrade');
 const cave=world.caves.find(c=>c.site===s);world.fishes=[];for(let i=0;i<12;i++){const f=spawnFish(1014613,cave.x,cave.y,1,false,null,null,true);ok(f,'spawn');f.x=cave.x;f.y=cave.y;f.intent='shelter';}LivingTerrain.allocate();const occupied=world.fishes.filter(f=>f.hiddenInCave);ok(occupied.length>0&&occupied.length<12,'finite cave occupancy');ok(occupied.reduce((a,f)=>a+LivingTerrain.weight(f),0)<=LivingTerrain.cap(s),'weighted capacity');
 const f=occupied[0];f.hp=f.maxHp;damageFishFromEvent(f,f.maxHp*20);ok(f.hp<=0||!world.fishes.includes(f),'no immortal safe floor');
 LivingTerrain.damage(s,h+1);ok(s.hp===0&&LivingTerrain.stage(s)==='ruin','collapse stage');ok(!world.caves.some(c=>c.site===s),'collapsed cave removed');ok(!world.fishes.some(f=>f.hiddenInCave),'eviction');ok(LivingTerrain.repair(s.id),'repair');ok(world.caves.some(c=>c.site===s)&&s.hp===h,'repair restored shelter');
 s.growth=0;world.nh3=5;world.o2=99;LivingTerrain.tick(700);ok(s.growth>=.3,'moss growth');
 const before=JSON.stringify(world.terrainSites.map(s=>[s.id,s.hp,s.nx,s.level,s.growth]));setBgTheme('201014');ok(before===JSON.stringify(world.terrainSites.map(s=>[s.id,s.hp,s.nx,s.level,s.growth])),'map retains structures');
 LivingTerrain.damage(rock,40);FishEconomy.save();LivingTerrain.open();ok(document.getElementById('terrainShop').innerHTML.includes('Hang tự nhiên'),'shop HTML');return JSON.stringify(world.terrainSites.map(s=>[s.id,s.hp,s.nx,s.level,s.growth]));})()`);
 const restored=makeContext();await run(restored,'FishEconomy.start()');assert.equal(run(restored,'JSON.stringify(world.terrainSites.map(s=>[s.id,s.hp,s.nx,s.level,s.growth]))'),result);
 run(restored,`(()=>{const c=FishEconomy.account().cash;FishEconomy.spend(c,'test');const s=world.terrainSites[0];LivingTerrain.damage(s,30);if(LivingTerrain.repair(s.id))throw Error('insufficient funds');FishEconomy.resetGame(true);if(world.terrainSites.length!==2)throw Error('reset');for(let i=0;i<120;i++){world.timeSec+=.033;updateEnvironment(.033);updateFishAI(.033);updateNursery(.033);updateEvents(.033);}if(!LivingTerrain.valid(world.terrainSites)||!world.fishes.every(f=>[f.hp,f.x,f.y].every(Number.isFinite)))throw Error('integration simulation');})()`);
 const sb=makeContext('?mode=sandbox');run(sb,`(()=>{clearTank();world.kelps=[];let n=world.terrainSites.length;const s=LivingTerrain.auto('stone');if(!s||world.terrainSites.length!==n+1)throw Error('free sandbox');while(LivingTerrain.auto('stone')){}if(world.terrainSites.length>LivingTerrain.CAP)throw Error('cap');if(world.terrainSites.reduce((a,s)=>a+LivingTerrain.defs[s.type].w,0)>world.w*LivingTerrain.COVER)throw Error('coverage');})()`);
 const live=makeContext('?live=1');live.setTimeout=()=>0;vm.runInContext(fs.readFileSync(root+'live.js','utf8'),live,{filename:'live.js'});run(live,`(()=>{liveState.active=true;clearTank();world.kelps=[];world.timeSec=20;const n=world.terrainSites.length;handleTikTokEvent({event:'chat',data:{nickname:'A',comment:'!da'}});if(world.terrainSites.length!==n+1)throw Error('live chat bridge');world.timeSec=26;handleTikTokEvent({event:'chat',data:{nickname:'A',comment:'!da'}});if(world.terrainSites.length!==n+1)throw Error('viewer cooldown');const s=world.terrainSites[0];LivingTerrain.damage(s,40);handleTikTokEvent({event:'chat',data:{nickname:'B',comment:'!suahang'}});if(s.hp!==LivingTerrain.maxHp(s))throw Error('live repair');})()`);
 console.log('Living Terrain PASS: migration, purchase, overlap, upgrade, occupancy, lethal damage, collapse, repair, growth, map retention, save, reset, simulation, sandbox, coverage, actual LIVE chat bridge');
})().catch(e=>{console.error(e);process.exitCode=1});
