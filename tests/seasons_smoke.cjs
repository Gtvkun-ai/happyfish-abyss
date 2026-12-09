const vm=require('vm'),fs=require('fs'),assert=require('assert');
const root=require('path').resolve(__dirname,'..')+'/';
const nil=()=>{};const ctx2d=new Proxy({},{get:(o,k)=>o[k]||nil});
const elements=new Map();function element(){return {innerHTML:'',textContent:'',style:{setProperty:nil},classList:{add:nil,remove:nil,toggle:nil},addEventListener:nil,setAttribute:nil,getContext:()=>ctx2d,appendChild:nil,prepend:nil,remove:nil,querySelector:()=>element(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:1100,height:720}),children:[],dataset:{}};}
const document={getElementById:id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id)},createElement:element,querySelector:element,querySelectorAll:()=>[],addEventListener:nil};
class Skeleton{constructor(){this.color={set:nil}}setToSetupPose(){}findSlot(){return null}updateWorldTransform(){}}
class State{setAnimation(){return {}}addAnimation(){}update(){}apply(){}getCurrent(){return null}}
const saved=new Map(); const localStorage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};
function makeContext(mode='',legacy=false){const context=vm.createContext({console,document,localStorage,URLSearchParams,location:{search:mode},confirm:()=>true,setTimeout,Date,Image:class{},performance:{now:()=>0},spine:{webgl:{ManagedWebGLRenderingContext:class{constructor(){this.gl={}}},SceneRenderer:class{}},Skeleton,AnimationState:State},soundEffect:nil,addEventListener:nil,requestAnimationFrame:nil});context.window=context;
for(const f of ['fishes_bundle.js','main.js','maps.js','ai.js','behavior.js','species_ai.js','life.js','biome.js','abyssdex_data.js','abyssdex.js','event_bundle.js','events.js','economy.js','market.js','living.js','tides.js','seasons.js','reef.js','terrain_living.js','eco_crew.js','ecosystem.js','civilization.js'])if(!legacy||!['market.js','living.js','tides.js'].includes(f))vm.runInContext(fs.readFileSync(root+f,'utf8'),context,{filename:f});

vm.runInContext(`addLog=()=>{};soundEffect=()=>{};window.onLiveEcoEvent=()=>{};
for(const e of FISH_BUNDLE){const p=e.profile;SPECIES[e.id]={...e,profile:{...p,bodyLength:({prey:52,fighter:84,bottom:76,predator:132,support:56})[p.group],scale:.1}};}
for(const e of EVENT_SPINE_BUNDLE)EVENT_SPECIES[e.id]={...e,skelData:{findAnimation:()=>false},animData:{}};
eventState.bundleReady=true;buildEnvironmentGeometry();`,context);return context;}
(async()=>{
 const c=makeContext();const run=(s)=>vm.runInContext(s,c,{timeout:30000});await run('FishEconomy.start()');
 run(`(()=>{const ok=(v,m)=>{if(!v)throw Error(m)};
 const S=LivingSeasons; world.dayCount=1;world.dayFloat=.5;world.timeSec=50;S.refresh(true);ok(S.current().id==='spring'&&S.factors().egg===1.35,'spring');
 const z=S.refresh(true),cold=z.find(x=>x.kind==='cold');ok(S.sample(cold.x,cold.y).temp< -2,'cold field');const first=cold.x;
 world.dayCount=2;world.timeSec+=360;S.refresh(true);ok(S.refresh().find(x=>x.kind==='cold').x!==first,'migration');
 world.dayCount=5;world.dayFloat=0;ok(Math.abs(S.factors().temp-.3)<.001,'season transition starts at previous');world.dayFloat=.6;ok(S.factors().rot>1.3,'summer rot');
 world.nh3=35;world.o2=80;world.wastes=Array.from({length:12},(_,i)=>({x:220+i,y:world.h-SAND_H-12,age:35,kind:'large',rotting:true}));S.refresh(true);const dirty=S.refresh().find(z=>z.kind==='dirty');ok(dirty&&sampleEnv(dirty.x,dirty.y).nh3>40,'local organic pollution');world.wastes=[];S.refresh(true);ok(!S.refresh().some(z=>z.kind==='dirty'),'cleanup clears hotspot');
 world.dayCount=9;world.dayFloat=.6;ok(S.current().id==='autumn'&&S.factors().flow>1,'autumn');ok(S.sale({growth:1},0,0)===1.2&&S.sale({growth:1},10,10)===1,'scarcity price');
 world.dayCount=13;world.dayFloat=.6;ok(S.current().id==='winter'&&S.sale({growth:1},0,0)===1.3,'winter');ok(S.sale({growth:.6},0,0)===1,'juvenile no premium');
 world.dayCount=17;ok(S.current().id==='spring','cycle');
 for(let j=0;j<4;j++){world.dayCount=j*4+2;world.dayFloat=.5;world.o2=85;world.nh3=8;world.disaster.cooldown=999;for(let i=0;i<90;i++){world.timeSec+=.033;updateEnvironment(.033);updateFishAI(.033);updateNursery(.033);EcoCrew.tick(.033);FishEconomy.tick();}ok(world.fishes.every(f=>[f.x,f.y,f.hp].every(Number.isFinite)),'finite fish '+j);ok(world.kelps.every(k=>Number.isFinite(k.hp)),'finite reef '+j);}
 FishEconomy.save();})()`);
 const restored=makeContext();await vm.runInContext('FishEconomy.start()',restored);assert.equal(vm.runInContext('LivingSeasons.current().id',restored),'winter');
 const sandbox=makeContext('?mode=sandbox');vm.runInContext(`loadBalancedPreset();world.dayCount=13;LivingSeasons.refresh(true);if(LivingSeasons.factors().temp!==0||LivingSeasons.sample(800,800).nh3!==0||LivingSeasons.sale({growth:1},0,0)!==1)throw Error('sandbox isolation');`,sandbox);
 console.log('Seasons PASS: 16-day cycle, smooth season changes, moving cold current, organic hotspot cleanup, scarcity pricing, juvenile exclusion, all-season simulation, save/reload, sandbox isolation');
})().catch(e=>{console.error(e);process.exitCode=1});
