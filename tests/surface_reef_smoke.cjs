const vm=require('vm'),fs=require('fs'),assert=require('assert');
const root=require('path').resolve(__dirname,'..')+'/';
const nil=()=>{};const ctx2d=new Proxy({},{get:(o,k)=>o[k]||nil});
const elements=new Map();function element(){return {innerHTML:'',textContent:'',style:{setProperty:nil},classList:{add:nil,remove:nil,toggle:nil},addEventListener:nil,setAttribute:nil,getContext:()=>ctx2d,appendChild:nil,prepend:nil,remove:nil,querySelector:()=>element(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:1100,height:720}),children:[],dataset:{},open:false,showModal(){this.open=true},close(){this.open=false}};}
const document={getElementById:id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id)},createElement:element,querySelector:element,querySelectorAll:()=>[],addEventListener:nil};
class Skeleton{constructor(){this.color={set:nil}}setToSetupPose(){}findSlot(){return null}updateWorldTransform(){}}
class State{setAnimation(){return {}}addAnimation(){}update(){}apply(){}getCurrent(){return null}}
const saved=new Map(); const localStorage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};
function makeContext(mode='',legacy=false){const context=vm.createContext({console,document,localStorage,URLSearchParams,location:{search:mode},confirm:()=>true,setTimeout,Date,Image:class{},performance:{now:()=>0},spine:{webgl:{ManagedWebGLRenderingContext:class{constructor(){this.gl={}}},SceneRenderer:class{}},Skeleton,AnimationState:State},soundEffect:nil,addEventListener:nil,requestAnimationFrame:nil});context.window=context;
for(const f of ['fishes_bundle.js','main.js','maps.js','ai.js','behavior.js','species_ai.js','life.js','biome.js','abyssdex_data.js','abyssdex.js','event_bundle.js','events.js','economy.js','market.js','living.js','tides.js','reef.js','terrain_living.js'])if(!legacy||!['market.js','living.js','tides.js','reef.js','terrain_living.js'].includes(f))vm.runInContext(fs.readFileSync(root+f,'utf8'),context,{filename:f});

vm.runInContext(`addLog=()=>{};soundEffect=()=>{};window.onLiveEcoEvent=()=>{};
for(const e of FISH_BUNDLE){const p=e.profile;SPECIES[e.id]={...e,profile:{...p,bodyLength:({prey:52,fighter:84,bottom:76,predator:132,support:56})[p.group],scale:.1}};}
for(const e of EVENT_SPINE_BUNDLE)EVENT_SPECIES[e.id]={...e,skelData:{findAnimation:()=>false},animData:{}};
eventState.bundleReady=true;buildEnvironmentGeometry();`,context);return context;}
(async()=>{const run=(c,s)=>vm.runInContext(s,c,{timeout:30000});const c=makeContext();await run(c,'FishEconomy.start()');const expected=run(c,`(()=>{const ok=(v,m)=>{if(!v)throw Error(m)};FishEconomy._rawAccount().cash=10000;
 const starter=world.kelps.find(k=>k.reefType==='duckweed');ok(starter&&starter.surface&&starter.hp===100,'starter surface');
 const freeX=Array.from({length:Math.floor(world.w/20)},(_,i)=>i*20).find(x=>Reef.canPlace('duckweed',x)&&LivingTerrain.canPlace('stone',x));ok(freeX,'dual layer slot');const overlap=Reef.plant('duckweed',freeX,true);ok(overlap&&LivingTerrain.plant('stone',freeX)&&world.kelps.includes(overlap),'rock below surface keeps plant');Reef.bite(overlap,100);
 const cash=FishEconomy.account().cash;const k=Reef.plant('sargassum',world.w*.7);ok(k&&k.surface&&FishEconomy.account().cash===cash-380,'purchase');
 ok(Reef.valid(k)&&Reef.nursery({x:k.x,y:k.y-60})>0,'nursery');ok(Reef.shelter({x:k.x,y:k.y-60,p:{group:'prey'},growth:.5})>0,'cover');
 const x=k.x;world.nh3=4;world.o2=95;world.temp=23;world.dayFloat=.5;for(let i=0;i<120;i++){world.timeSec+=.1;Reef.tick(.1)}ok(Math.abs(k.x-x)>1,'drift');
 const n=world.particles.length;Reef.bite(k,23);ok(k.hp<80&&k.spent&&Reef.stage(k)==='damaged'&&world.particles.length>n,'bite and particles');const hp=k.hp;for(let i=0;i<30;i++){world.timeSec+=.1;Reef.tick(.1)}ok(k.hp<=hp,'no regrowth');
 const index=world.kelps.indexOf(k);ok(index>=0,'live patch');const pre=world.kelps.length;setBgTheme('201014');ok(world.kelps.length===pre&&world.kelps.includes(k)&&k.surface&&k.y< WATER_TOP+200,'map transfer');
 Reef.bite(k,k.hp-8);ok(Reef.stage(k)==='wilt','torn');Reef.bite(k,23);ok(!world.kelps.includes(k),'consumed');const count=world.kelps.length;Reef.tick(20);ok(world.kelps.length===count,'no resurrection');
 Reef.bite(starter,23);ok(starter.spent,'starter bitten');Reef.open();ok(document.getElementById('reefShop').innerHTML.includes('Tầng mặt'),'shop');FishEconomy.save();return {key:starter.key,hp:starter.hp,spent:starter.spent};})()`);
 const c2=makeContext();await run(c2,'FishEconomy.start()');const restored=run(c2,`(()=>{const k=world.kelps.find(k=>k.reefType==='duckweed');return {key:k.key,hp:k.hp,spent:k.spent};})()`);assert.deepStrictEqual(JSON.parse(JSON.stringify(restored)),JSON.parse(JSON.stringify(expected)));
 run(c2,`(()=>{const k=world.kelps.find(k=>k.surface);if(!k)throw Error('surface missing');const old=k.hp;for(let i=0;i<120;i++){world.timeSec+=.033;updateEnvironment(.033);updateFishAI(.033);updateNursery(.033);updateEvents(.033);FishEconomy.tick()}if(!world.kelps.every(k=>Reef.valid(k))||k.hp>old)throw Error('sim invalid');})()`);
 console.log('Surface reef PASS: starter, purchase, drift, damage, leaf debris, no healing, nursery, shelter, map, permanent removal, save/reload, integrated AI');})().catch(e=>{console.error(e);process.exitCode=1});
