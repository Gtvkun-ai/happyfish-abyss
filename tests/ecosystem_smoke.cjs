const vm=require('vm'),fs=require('fs'),assert=require('assert');
const root=require('path').resolve(__dirname,'..')+'/';
const nil=()=>{};const ctx2d=new Proxy({},{get:(o,k)=>o[k]||nil});
const elements=new Map();function element(){return {innerHTML:'',textContent:'',style:{setProperty:nil},classList:{add:nil,remove:nil,toggle:nil},addEventListener:nil,setAttribute:nil,getContext:()=>ctx2d,appendChild:nil,prepend:nil,remove:nil,querySelector:()=>element(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:1100,height:720}),children:[],dataset:{}};}
const document={getElementById:id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id)},createElement:element,querySelector:element,querySelectorAll:()=>[],addEventListener:nil};
class Skeleton{constructor(){this.color={set:nil}}setToSetupPose(){}findSlot(){return null}updateWorldTransform(){}}
class State{setAnimation(){return {}}addAnimation(){}update(){}apply(){}getCurrent(){return null}}
const saved=new Map(); const localStorage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};
function makeContext(mode='',legacy=false){const context=vm.createContext({console,document,localStorage,URLSearchParams,location:{search:mode},confirm:()=>true,setTimeout,Date,Image:class{},performance:{now:()=>0},spine:{webgl:{ManagedWebGLRenderingContext:class{constructor(){this.gl={}}},SceneRenderer:class{}},Skeleton,AnimationState:State},soundEffect:nil,addEventListener:nil,requestAnimationFrame:nil});context.window=context;
for(const f of ['fishes_bundle.js','main.js','maps.js','ai.js','behavior.js','species_ai.js','life.js','biome.js','abyssdex_data.js','abyssdex.js','event_bundle.js','events.js','economy.js','ecosystem.js'])if(!legacy||f!=='ecosystem.js')vm.runInContext(fs.readFileSync(root+f,'utf8'),context,{filename:f});

vm.runInContext(`addLog=()=>{};soundEffect=()=>{};window.onLiveEcoEvent=()=>{};
for(const e of FISH_BUNDLE){const p=e.profile;SPECIES[e.id]={...e,profile:{...p,bodyLength:({prey:52,fighter:84,bottom:76,predator:132,support:56})[p.group],scale:.1}};}
for(const e of EVENT_SPINE_BUNDLE)EVENT_SPECIES[e.id]={...e,skelData:{findAnimation:()=>false},animData:{}};
eventState.bundleReady=true;buildEnvironmentGeometry();`,context);return context;}
(async()=>{
const run=(c,s)=>vm.runInContext(s,c,{timeout:30000});
const legacy=makeContext('',true);await run(legacy,'FishEconomy.start()');
const c=makeContext();await run(c,'FishEconomy.start()');
const result=run(c,`(()=>{const ok=(v,m)=>{if(!v)throw Error(m)};
 ok(world.fishes.length===6,'legacy save migration');
 const a=world.fishes.find(f=>f.id===1014613),b=world.fishes.find(f=>f.id===1014565),doc=spawnFish(1014343,1000,500);ok(doc,'doctor spawned');
 const q=nearestFree(1300,500,20);for(const f of [a,b,doc]){f.x=q.x;f.y=q.y;f.hunger=99;f.hp=f.maxHp;}
 for(let i=0;i<12;i++){world.timeSec+=2;Ecosystem.scan();}ok(a.ecoMind.home,'home');ok(a.ecoMind.bonds[b.uid]?.score>=48,'cross species bonds');
 for(let i=0;i<4;i++)Ecosystem.heal(doc,a);ok(a.ecoMind.bonds[doc.uid]?.score>=48,'doctor bond');
 for(let i=0;i<5;i++){world.timeSec+=6;Ecosystem.remember(doc,'danger',q.x,q.y,1.5);}ok(Ecosystem.risk(doc,q.x,q.y)>2,'long memory');
 world.dayFloat=23/24;const offers=[];Ecosystem.choices(a,world.fishes.filter(f=>f!==a),(mode,score,target)=>offers.push({mode,target}),{threat:null,hungry:false});ok(offers.some(o=>o.mode==='home'||o.mode==='snooze'),'night rest');
 const h=a.ecoMind.home;a.x=h.x;a.y=h.y;Ecosystem.activity(a,'snooze',h);ok(a.ecoMind.sleep,'sleep onset');world.timeSec+=5;world.dayFloat=10/24;Ecosystem.activity(a,'wander',null);ok(!a.ecoMind.sleep,'wake');
 const g=world.fishes.find(f=>f.id===a.id&&f!==a);a.genes.oxygenGene=g.genes.oxygenGene=1.18;const egg=layEgg(a,g,.54);ok(egg,'egg');egg.progress=egg.duration;updateNursery(.033);const baby=world.fishes.find(f=>f.generation===1);ok(baby&&baby.genes.oxygenGene>=1.12,'gene inherited');ok(baby.ecoMind.history.some(e=>e.kind==='birth'),'hatch history');
 ok(world.ecosystem.journal.some(e=>e.kind==='bond'),'journal');ok(FishEconomy.save(),'save');return {uid:a.uid,home:a.ecoMind.home.key,events:world.ecosystem.journal.length};})()`);
const reload=makeContext();await run(reload,'FishEconomy.start()');run(reload,`(()=>{const f=world.fishes.find(f=>f.uid===${result.uid});if(!f?.ecoMind||f.ecoMind.home.key!==${JSON.stringify(result.home)}||world.ecosystem.journal.length!==${result.events})throw Error('save restore');for(let i=0;i<120;i++){world.timeSec+=.033;updateEnvironment(.033);updateFishAI(.033);updateNursery(.033);}if(!world.fishes.every(f=>[f.hp,f.x,f.y].every(Number.isFinite)))throw Error('simulation');})()`);
const sb=makeContext('?mode=sandbox');run(sb,`loadBalancedPreset();for(let i=0;i<150;i++){world.timeSec+=.033;updateFishAI(.033);updateNursery(.033);}if(!world.ecosystem||!world.fishes.every(f=>Number.isFinite(f.hp)))throw Error('sandbox');setBgTheme('601120');world.timeSec+=3;Ecosystem.scan();if(world.fishes.some(f=>f.ecoMind?.home&&f.ecoMind.home.map!==world.bgId))throw Error('map migration');clearTank();if(world.ecosystem)throw Error('reset');`);
console.log('Ecosystem PASS: legacy save, bonds, doctor, danger memory, schedule, inheritance, hatch, journal, save/reload, simulation, sandbox, map, reset');
})().catch(e=>{console.error(e);process.exitCode=1});
