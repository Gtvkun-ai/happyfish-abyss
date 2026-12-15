const vm=require('vm'),fs=require('fs'),assert=require('assert');
const root=require('path').resolve(__dirname,'..')+'/';
const nil=()=>{};const ctx2d=new Proxy({},{get:(o,k)=>o[k]||nil});
const elements=new Map();function element(){return {innerHTML:'',textContent:'',style:{setProperty:nil},classList:{add:nil,remove:nil,toggle:nil},addEventListener:nil,setAttribute:nil,getContext:()=>ctx2d,appendChild:nil,prepend:nil,remove:nil,querySelector:()=>element(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:1100,height:720}),children:[],dataset:{}};}
const document={getElementById:id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id)},createElement:element,querySelector:element,querySelectorAll:()=>[],addEventListener:nil};
class Skeleton{constructor(){this.color={set:nil}}setToSetupPose(){}findSlot(){return null}updateWorldTransform(){}}
class State{setAnimation(){return {}}addAnimation(){}update(){}apply(){}getCurrent(){return null}}
const saved=new Map(); const localStorage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};
function makeContext(mode=''){const context=vm.createContext({console,document,localStorage,URLSearchParams,location:{search:mode},confirm:()=>true,setTimeout,Date,Image:class{},performance:{now:()=>0},spine:{webgl:{ManagedWebGLRenderingContext:class{constructor(){this.gl={}}},SceneRenderer:class{}},Skeleton,AnimationState:State},soundEffect:nil,addEventListener:nil,requestAnimationFrame:nil});context.window=context;
for(const f of ['fishes_bundle.js','main.js','maps.js','ai.js','behavior.js','species_ai.js','life.js','biome.js','abyssdex_data.js','abyssdex.js','event_bundle.js','events.js','economy.js'])vm.runInContext(fs.readFileSync(root+f,'utf8'),context,{filename:f});

vm.runInContext(`addLog=()=>{};soundEffect=()=>{};window.onLiveEcoEvent=()=>{};
for(const e of FISH_BUNDLE){const p=e.profile;SPECIES[e.id]={...e,profile:{...p,bodyLength:({prey:52,fighter:84,bottom:76,predator:132,support:56})[p.group],scale:.1}};}
for(const e of EVENT_SPINE_BUNDLE)EVENT_SPECIES[e.id]={...e,skelData:{findAnimation:()=>false},animData:{}};
eventState.bundleReady=true;buildEnvironmentGeometry();`,context);return context;}
(async()=>{
 const run=(c,s)=>vm.runInContext(s,c,{timeout:30000});
 const c=makeContext(); await run(c,'FishEconomy.start()');
 const result=run(c,`(()=>{const ok=(v,m)=>{if(!v)throw Error(m)};
 ok(world.fishes.length===6,'starter count');ok(FishEconomy.account().cash===1500,'starter cash');
 ok(Object.keys(SPECIES).every(id=>Number.isFinite(FishEconomy.market(id))),'all species available');
 const id=1014613,cost=FishEconomy.market(id),n=world.fishes.length;
 const f=FishEconomy.buy(id,1200,500,1);ok(f&&world.fishes.length===n+1,'buy');ok(FishEconomy.account().cash===1500-cost,'debit');
 const sale=FishEconomy.sellPrice(f),deaths=world.totalDeaths;FishEconomy.sell(f.uid);ok(world.fishes.length===n&&world.totalDeaths===deaths,'sell not death');ok(FishEconomy.account().cash===1500-cost+sale,'credit sale');
 const before=FishEconomy.account().cash;waterChange();addKelp();ok(FishEconomy.account().cash===before-(FishEconomy.COST.water+FishEconomy.COST.kelp),'maintenance');
 const mom=world.fishes[2],dad=world.fishes[3];mom.generation=4;dad.generation=4;mom.gender='F';dad.gender='M';mom.level=5;mom.exp=600;mom.memory.poison.set(123,42);mom.dexObserved=new Set(['school']);mom.genes.colorLabel='Lam';const egg=layEgg(mom,dad,.54);ok(egg&&egg.generation===5,'egg reserved');
 setSpeed(0);triggerEvent('boss_shark');eventState.actors[0].hp=111;eventState.timer=22;ok(FishEconomy.save(),'save');
 return {cash:FishEconomy.account().cash,fish:world.fishes.length,eggs:world.eggs.length,uid:mom.uid,kelps:world.kelps.length};})()`);
 const d=makeContext(); await run(d,'FishEconomy.start()');
 run(d,`(()=>{const ok=(v,m)=>{if(!v)throw Error(m)};const expected=${JSON.stringify(result)};
 ok(FishEconomy.account().cash===expected.cash,'restored cash');ok(world.fishes.length===expected.fish&&world.eggs.length===expected.eggs,'restored population');ok(world.kelps.length===expected.kelps,'restored kelps');
 const f=world.fishes.find(f=>f.uid===expected.uid);ok(f.generation===4&&f.level===5&&f.genes.colorLabel==='Lam'&&f.memory.poison.get(123)===42&&f.dexObserved.has('school'),'restored lineage DNA memory');
 ok(world.speed===0,'restored pause');ok(eventState.active==='boss_shark'&&eventState.actors[0].hp===111&&eventState.timer===22,'restore raid');
 const cash=FishEconomy.account().cash;FishEconomy.sell(f.uid);ok(FishEconomy.account().cash===cash,'no sell during raid');
 handleBossVictory(eventState.actors[0]);ok(FishEconomy.account().wins===1&&FishEconomy.account().cash>cash,'raid reward');ok(!eventState.active,'raid ended');
 const a=world.eggs[0];a.progress=a.duration;updateNursery(.033);ok(world.fishes.some(f=>f.generation===5),'hatch restored egg');
 const esTarget=world.fishes.find(f=>!f.favorite&&f.hp>0);const esCount=world.fishes.length;const esJson=FishEconomy.escrowRemoveFish(esTarget.uid);ok(esJson&&world.fishes.length===esCount-1,'escrow remove');
 const reImported=FishEconomy.importFishJson(esJson);ok(reImported&&reImported.id===esJson.id&&reImported.name===esJson.name&&world.fishes.length===esCount,'online fish import');
 const payload=FishEconomy.serializeFish(reImported),originalCount=world.fishes.length;
 ok(!FishEconomy.importFishJson({...payload,name:'<img src=x onerror=alert(1)>'}),'reject XSS name');
 ok(!FishEconomy.importFishJson({...payload,genes:{...payload.genes,sizeGene:1e9}}),'reject unbounded gene');
 ok(!FishEconomy.importFishJson({...payload,genes:{...payload.genes,mutations:['<svg onload=alert(1)>']}}),'reject markup mutation');
 ok(world.fishes.length===originalCount,'invalid import has no effect');
 const safe=FishEconomy.importFishJson({...payload,skel:{},p:{},sp:{},isBoss:true,isKeeper:true,uid:1,maxHp:999999});
 ok(safe&&safe.skel.updateWorldTransform&&safe.p.vi&&!safe.isBoss&&!safe.isKeeper&&safe.uid!==1&&safe.maxHp<999999,'runtime fields not imported');
 ok(!safeLogMarkup('<img src=x onerror=alert(1)>').includes('<img')&&safeLogMarkup('<b>OK</b>')==='<b>OK</b>','log markup whitelist');
 ok(!FishEconomy.spend(-100,'invalid'),'negative spend rejected');
 const count=world.fishes.length;while(FishEconomy.canAdd(1013405))spawnFish(1013405);ok(world.fishes.length>count&&world.fishes.length<=100,'capacity');
 ok(FishEconomy.canAdd(1013405)===false,'cap');
 world.dayCount=3;triggerEvent('boss_shark');const boss=eventState.actors[0];const deaths=world.totalDeaths;for(const f of world.fishes){f.hp=1;f.hiddenInCave=false;f.onDryRock=false;f.intent='wander';}applyBossEscapeConsequence('boss_shark',boss);stopActiveEvent(true);ok(FishEconomy.account().defeats===1&&world.totalDeaths>deaths,'raid defeat casualties');
 const before=FishEconomy.account().cash;ok(!FishEconomy.spend(before+1,'test'),'no debt');ok(FishEconomy.account().cash===before,'no lost money');
 })()`);
 const recovery=makeContext();
 saved.clear();
 await run(recovery,'FishEconomy.start()');
 run(recovery,`(()=>{
  const ok=(v,m)=>{if(!v)throw Error(m)};
  const account=FishEconomy._rawAccount();
  for(const f of [...world.fishes])killFish(f,'kiểm thử');
  ok(world.corpses.length===6,'wipe leaves six carcasses');
  const deathCount=world.totalDeaths;
  world.nh3=100;world.o2=10;account.cash=50;
  world.eggs.push({});
  FishEconomy.recovery();
  ok(world.corpses.length===6&&account.recovery===0,'no cleanup while there are eggs');
  world.eggs.pop();
  triggerEvent('boss_shark');
  FishEconomy.recovery();
  ok(world.corpses.length===6&&account.recovery===0,'no cleanup during a raid');
  stopActiveEvent(true);
  FishEconomy.recovery();
  ok(world.corpses.length===0,'recovery removes carcasses before restocking');
  ok(world.fishes.length===2&&new Set(world.fishes.map(f=>f.gender)).size===2,'recovery spawns breeding pair');
  ok(world.nh3===20&&world.o2===75&&account.cash===200,'recovery keeps existing safety thresholds');
  ok(account.recovery===1&&world.totalDeaths===deathCount,'death count is preserved');
  FishEconomy.recovery();
  ok(account.recovery===1&&world.fishes.length===2,'no repeat recovery with live fish');
 })()`);
 const recovered=makeContext();await run(recovered,'FishEconomy.start()');
 run(recovered,`if(world.corpses.length!==0||world.fishes.length!==2||FishEconomy.account().recovery!==1)throw Error('recovery cleanup persisted')`);
 const sandbox=makeContext('?mode=sandbox');run(sandbox,'loadBalancedPreset();if(FishEconomy.active()||world.fishes.length!==24)throw Error("sandbox")');
 console.log(JSON.stringify({economy:'PASS',all36:'PASS',buySell:'PASS',maintenance:'PASS',saveReload:'PASS',raidRestore:'PASS',raidReward:'PASS',hatch:'PASS',bioload:'PASS',sandbox:'PASS',recoveryCleanup:'PASS'},null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
