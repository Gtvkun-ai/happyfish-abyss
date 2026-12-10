const vm=require('vm'),fs=require('fs'),assert=require('assert');
const root=require('path').resolve(__dirname,'..')+'/';
const nil=()=>{};const ctx2d=new Proxy({},{get:(o,k)=>o[k]||nil});
const elements=new Map();function element(){return {innerHTML:'',textContent:'',style:{setProperty:nil},classList:{add:nil,remove:nil,toggle:nil},addEventListener:nil,setAttribute:nil,getContext:()=>ctx2d,appendChild:nil,prepend:nil,remove:nil,querySelector:()=>element(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:1100,height:720}),children:[],dataset:{}};}
const document={getElementById:id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id)},createElement:element,querySelector:element,querySelectorAll:()=>[],addEventListener:nil};
class Skeleton{constructor(){this.color={set:nil}}setToSetupPose(){}findSlot(){return null}updateWorldTransform(){}}
class State{setAnimation(){return {}}addAnimation(){}update(){}apply(){}getCurrent(){return null}}
const saved=new Map(); const localStorage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};
function makeContext(mode='',legacy=false){const context=vm.createContext({console,document,localStorage,URLSearchParams,location:{search:mode},confirm:()=>true,setTimeout,Date,Image:class{},performance:{now:()=>0},spine:{webgl:{ManagedWebGLRenderingContext:class{constructor(){this.gl={}}},SceneRenderer:class{}},Skeleton,AnimationState:State},soundEffect:nil,addEventListener:nil,requestAnimationFrame:nil});context.window=context;
for(const f of ['fishes_bundle.js','main.js','maps.js','ai.js','behavior.js','species_ai.js','life.js','biome.js','abyssdex_data.js','abyssdex.js','event_bundle.js','events.js','economy.js','ecosystem.js','ecology_dynamics.js'])if(!legacy||f!=='ecosystem.js')vm.runInContext(fs.readFileSync(root+f,'utf8'),context,{filename:f});

vm.runInContext(`addLog=()=>{};soundEffect=()=>{};window.onLiveEcoEvent=()=>{};
for(const e of FISH_BUNDLE){const p=e.profile;SPECIES[e.id]={...e,profile:{...p,bodyLength:({prey:52,fighter:84,bottom:76,predator:132,support:56})[p.group],scale:.1}};}
for(const e of EVENT_SPINE_BUNDLE)EVENT_SPECIES[e.id]={...e,skelData:{findAnimation:()=>false},animData:{}};
eventState.bundleReady=true;buildEnvironmentGeometry();`,context);return context;}
(async()=>{
const run=(c,s)=>vm.runInContext(s,c,{timeout:60000});
const c=makeContext();await run(c,'FishEconomy.start()');
const out=run(c,`(()=>{const ok=(v,m)=>{if(!v)throw Error(m)};
 const f=world.fishes[0],g=world.fishes.find(o=>o!==f&&o.id===f.id)||world.fishes[1];f.genes.instincts=['social','shift'];
 for(let i=0;i<20;i++){const a=EcoDynamics.inherited(f,g,f.p,()=>.1);ok(a.includes('social')||a.includes('shift'),'inheritance');}
 ok(EcoDynamics.premium(f.genes)>.4,'gene premium');ok(EcoDynamics.effectiveNight(f,true)===false,'reverse rhythm');
 world.timeSec+=2;EcoDynamics.scan();ok(EcoDynamics.valid(world.dynamics,world.fishes,world.eggs),'initial state');
 const old=FishEconomy.sellPrice(f);f.genes.instincts=[];ok(old>FishEconomy.sellPrice(f),'real market premium');f.genes.instincts=['social','shift'];
 ok(FishEconomy.save(),'save');return {uid:f.uid,stress:f.dynamics.stress};})()`);
const r=makeContext();await run(r,'FishEconomy.start()');run(r,`(()=>{const f=world.fishes.find(f=>f.uid===${out.uid});if(f.genes.instincts.join(',')!=='social,shift'||f.dynamics.stress!==${out.stress})throw Error('save roundtrip');})()`);
const sb=makeContext('?mode=sandbox');const result=run(sb,`(()=>{const ok=(v,m)=>{if(!v)throw Error(m)};clearTank();world.dayFloat=.5;world.disaster.cooldown=99999;
 const a=spawnFish(1014243,1000,600),b=spawnFish(1014252,1100,600),w=spawnFish(1013423,1150,600),doc=spawnFish(1014343,1180,600),prey=spawnFish(1014613,1200,600);ok(a&&b&&w&&doc&&prey,'spawn');
 const q=nearestFree(1400,580,40);for(const f of world.fishes){f.x=q.x;f.y=q.y;f.hunger=90;f.hp=f.maxHp;f.stamina=100;f.age=100;}
 world.caves=[{x:q.x,y:q.y,r:130,maxRadius:500,ownerUid:a.uid}];a.homeCaveIdx=0;b.homeCaveIdx=-1;EcoDynamics.caves();ok(world.caves[0].ownerUid===a.uid&&b.homeCaveIdx===-1,'exclusive cave');
 for(let i=0;i<9;i++){world.timeSec+=2;EcoDynamics.scan();}
 const s=EcoDynamics.state(),pair=Object.values(s.pairs).find(p=>p.kind==='territory'&&[p.a,p.b].includes(a.uid)&&[p.a,p.b].includes(b.uid));ok(pair&&pair.stage===3,'three-stage rivalry');
 const dmg=EcoDynamics.damage(b,a,'ecoFight',a.maxHp*2);ok(dmg<=a.maxHp*.7+1e-6&&world.caves[0].ownerUid===b.uid&&b.dynamics.wins===1&&a.dynamics.retreatUid===b.uid,'surrender, cave transfer, retreat');
 ok(!EcoDynamics.allowed(a,b,'hunt'),'cooldown');b.genes.instincts=['gentle'];ok(!EcoDynamics.allowed(b,a,'hunt'),'gentle rivalry immunity');b.genes.instincts=[];
 for(let i=0;i<4;i++)Ecosystem.heal(doc,b);ok(EcoDynamics.relation(b,doc)>=40,'doctor trust');b.ichTimer=4;ok(!EcoDynamics.allowed(a,b,'hunt'),'clinic sanctuary');b.ichTimer=0;
 for(const z of world.fishes){z.memory.alarm=null;z.huntTarget=null;}w.level=5;w.growth=1.3;w.genes.sizeGene=1.35;prey.memory.alarm={uid:a.uid,until:world.timeSec+5};a.huntTarget=prey.uid;const offers=[];EcoDynamics.choices(w,world.fishes.filter(f=>f!==w),(m,s,t)=>offers.push({m,t}),{hungry:false});ok(offers.some(o=>o.m==='ecoGuard'&&o.t===a),'warden interception');
 a.genes.instincts=['open'];EcoDynamics.caves();ok(a.homeCaveIdx===-1&&!hasTrait(a,'caveAmbush'),'open water gene');
 const king=world.fishes.find(f=>f.uid===s.apex);ok(king,'apex elected');killFish(king,'test');ok(s.apex===null&&s.vacantUntil>world.timeSec,'vacancy');
 const remaining=world.fishes.find(f=>f.p.group==='predator'||f.p.group==='fighter');ok(remaining,'remaining warrior');world.timeSec=s.vacantUntil+2;EcoDynamics.scan();ok(s.apex!=null,'succession');
 const corpse={x:q.x,y:q.y,mass:100,maxMass:100};world.corpses.push(corpse);world.timeSec+=2;EcoDynamics.scan();const polluted=EcoDynamics.localPollution(q.x,q.y);ok(polluted>0,'local corpse pollution');corpse.mass=0;world.timeSec+=2;EcoDynamics.scan();ok(EcoDynamics.localPollution(q.x,q.y)<polluted,'local recovery');
 // Full mixed-tank simulation; restore real geometry to exercise navigation and ordinary utilities.
 clearTank();buildEnvironmentGeometry();for(const id of Object.keys(SPECIES))spawnFish(+id);for(let i=0;i<600;i++){world.timeSec+=.05;updateFishAI(.05);updateNursery(.05);}
 ok(world.fishes.every(f=>[f.hp,f.x,f.y,f.stamina].every(Number.isFinite)),'mixed simulation finite');ok(EcoDynamics.valid(world.dynamics,world.fishes,world.eggs),'mixed state valid');for(const id of ['601120','201014','601001','601051']){setBgTheme(id);for(let i=0;i<60;i++){world.timeSec+=.05;updateFishAI(.05);updateNursery(.05);}ok(world.fishes.every(f=>[f.x,f.y,f.hp].every(Number.isFinite)),'map finite '+id);ok(world.dynamics.map===id,'map reset '+id);}return {fish:world.fishes.length,time:world.timeSec,apex:world.dynamics.apex,events:world.ecosystem.journal.length};})()`);
console.log('Dynamics PASS',result);
})().catch(e=>{console.error(e);process.exitCode=1});
