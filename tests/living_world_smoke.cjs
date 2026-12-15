const vm=require('vm'),fs=require('fs'),assert=require('assert');
const root=require('path').resolve(__dirname,'..')+'/';
const nil=()=>{};const ctx2d=new Proxy({},{get:(o,k)=>o[k]||nil});
const elements=new Map();function element(){return {innerHTML:'',textContent:'',style:{setProperty:nil},classList:{add:nil,remove:nil,toggle:nil},addEventListener:nil,setAttribute:nil,getContext:()=>ctx2d,appendChild:nil,prepend:nil,remove:nil,querySelector:()=>element(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:1100,height:720}),children:[],dataset:{}};}
const document={getElementById:id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id)},createElement:element,querySelector:element,querySelectorAll:()=>[],addEventListener:nil};
class Skeleton{constructor(){this.color={set:nil}}setToSetupPose(){}findSlot(){return null}updateWorldTransform(){}}
class State{setAnimation(){return {}}addAnimation(){}update(){}apply(){}getCurrent(){return null}}
const saved=new Map(); const localStorage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};
function makeContext(mode='',legacy=false){const context=vm.createContext({console,document,localStorage,URLSearchParams,location:{search:mode},confirm:()=>true,setTimeout,Date,Image:class{},performance:{now:()=>0},spine:{webgl:{ManagedWebGLRenderingContext:class{constructor(){this.gl={}}},SceneRenderer:class{}},Skeleton,AnimationState:State},soundEffect:nil,addEventListener:nil,requestAnimationFrame:nil});context.window=context;
for(const f of ['fishes_bundle.js','main.js','maps.js','ai.js','behavior.js','species_ai.js','life.js','biome.js','abyssdex_data.js','abyssdex.js','event_bundle.js','events.js','economy.js','market.js','living.js'])if(!legacy||!['market.js','living.js'].includes(f))vm.runInContext(fs.readFileSync(root+f,'utf8'),context,{filename:f});

vm.runInContext(`addLog=()=>{};soundEffect=()=>{};window.onLiveEcoEvent=()=>{};
for(const e of FISH_BUNDLE){const p=e.profile;SPECIES[e.id]={...e,profile:{...p,bodyLength:({prey:52,fighter:84,bottom:76,predator:132,support:56})[p.group],scale:.1}};}
for(const e of EVENT_SPINE_BUNDLE)EVENT_SPECIES[e.id]={...e,skelData:{findAnimation:()=>false},animData:{}};
eventState.bundleReady=true;buildEnvironmentGeometry();`,context);return context;}
(async()=>{
 const run=(c,s)=>vm.runInContext(s,c,{timeout:30000});
 const c=makeContext('',true); await run(c,'FishEconomy.start()');
 const result=run(c,`(()=>{const ok=(v,m)=>{if(!v)throw Error(m)};
 ok(world.fishes.length===6,'starter count');ok(FishEconomy.account().cash===1500,'starter cash');
 ok(Object.keys(SPECIES).every(id=>Number.isFinite(FishEconomy.market(id))),'all species available');
 const id=1014613,cost=FishEconomy.market(id),n=world.fishes.length;
 const f=FishEconomy.buy(id,1200,500,1);ok(f&&world.fishes.length===n+1,'buy');ok(FishEconomy.account().cash===1500-cost,'debit');
 const sale=FishEconomy.sellPrice(f),deaths=world.totalDeaths;FishEconomy.sell(f.uid);ok(world.fishes.length===n&&world.totalDeaths===deaths,'sell not death');ok(FishEconomy.account().cash===1500-cost+sale,'credit sale');
 const before=FishEconomy.account().cash;waterChange();addKelp();ok(FishEconomy.account().cash===before-(FishEconomy.COST.water+FishEconomy.COST.kelp),'maintenance');
 const mom=world.fishes[2],dad=world.fishes[3];mom.generation=4;dad.generation=4;mom.gender='F';dad.gender='M';mom.level=5;mom.exp=600;mom.memory.poison.set(123,42);mom.dexObserved=new Set(['school']);mom.genes.colorLabel='Lam';const egg=layEgg(mom,dad,.54);ok(egg&&egg.generation===5,'egg reserved');
 setSpeed(0);triggerEvent('boss_shark');eventState.actors[0].hp=111;eventState.timer=22;for(const fish of world.fishes){delete fish.genes.courageGene;delete fish.socialLife;}delete egg.parent.genes.courageGene;delete egg.mate.genes.courageGene;ok(FishEconomy.save(),'save');
 return {cash:FishEconomy.account().cash,fish:world.fishes.length,eggs:world.eggs.length,uid:mom.uid,kelps:world.kelps.length};})()`);
 const d=makeContext(); await run(d,'FishEconomy.start()');
 run(d,`(()=>{const ok=(v,m)=>{if(!v)throw Error(m)};const expected=${JSON.stringify(result)};
 ok(FishEconomy.account().cash===expected.cash,'restored cash');ok(world.fishes.length===expected.fish&&world.eggs.length===expected.eggs,'restored population');ok(world.kelps.length===expected.kelps,'restored kelps');
 const f=world.fishes.find(f=>f.uid===expected.uid);ok(f.generation===4&&f.level===5&&f.genes.colorLabel==='Lam'&&f.memory.poison.get(123)===42&&f.dexObserved.has('school'),'restored lineage DNA memory');
 ok(world.speed===0,'restored pause');ok(eventState.active==='boss_shark'&&eventState.actors[0].hp===111&&eventState.timer===22,'restore raid');
 const cash=FishEconomy.account().cash;FishEconomy.sell(f.uid);ok(FishEconomy.account().cash===cash,'no sell during raid');
 handleBossVictory(eventState.actors[0]);ok(FishEconomy.account().wins===1&&FishEconomy.account().cash>cash,'raid reward');ok(!eventState.active,'raid ended');
 const a=world.eggs[0];a.progress=a.duration;updateNursery(.033);ok(world.fishes.some(f=>f.generation===5),'hatch restored egg');
 const count=world.fishes.length;while(FishEconomy.canAdd(1013405))spawnFish(1013405);ok(world.fishes.length>count&&world.fishes.length<=100,'capacity');
 ok(FishEconomy.canAdd(1013405)===false,'cap');
 world.dayCount=3;triggerEvent('boss_shark');const boss=eventState.actors[0];const deaths=world.totalDeaths;for(const f of world.fishes){f.hp=1;f.hiddenInCave=false;f.onDryRock=false;f.intent='wander';}applyBossEscapeConsequence('boss_shark',boss);stopActiveEvent(true);ok(FishEconomy.account().defeats===1&&world.totalDeaths>deaths,'raid defeat casualties');
 const before=FishEconomy.account().cash;ok(!FishEconomy.spend(before+1,'test'),'no debt');ok(FishEconomy.account().cash===before,'no lost money');
 })()`);
 // Exercise market/social mechanics on a fresh save, then reload it.
 saved.clear();const e=makeContext();await run(e,'FishEconomy.start()');
 const check=run(e,`(()=>{const ok=(x,m)=>{if(!x)throw Error(m)};
 const id=1014565, a=FishEconomy.account();FishMarket.state(a);const base=FishMarket.multiplier(a,id);for(let i=0;i<10;i++)FishMarket.record(a,id,1);ok(FishMarket.multiplier(a,id)<base,'oversupply');
 const p=FishMarket.offer(a);const money=FishEconomy.account().cash;FishEconomy.credit(2000,'test');const funds=FishEconomy.account().cash;const rare=FishEconomy.buySpecial();ok(rare&&rare.genes.colorLabel===p.tint.label&&rare.genes.speedGene>=1.18,'rare genes');ok(FishEconomy.account().cash===funds-p.price,'rare debit');ok(!FishEconomy.buySpecial(),'once per day');
 const f=world.fishes.find(x=>x.id===id),g=world.fishes.find(x=>x.id===id&&x!==f);f.x=g.x=1100;f.y=g.y=500;f.hunger=g.hunger=95;f.memory.alarm=g.memory.alarm=null;f.genes.aggressionOffset=g.genes.aggressionOffset=0;f.genes.socialGene=g.genes.socialGene=.9;const h=spawnFish(id,1120,500);h.x=1120;h.y=500;h.hunger=95;h.level=5;
 for(let i=0;i<28;i++){world.timeSec+=1.05;LivingWorld.scan()};ok(LivingWorld.mind(f).trust[g.uid]>=60,'trust grows');ok(LivingWorld.mind(f).leader===h.uid,'leader elected');
 LivingWorld.hurt(f,g,20);ok(!LivingWorld.mind(f).trust[g.uid]&&LivingWorld.mind(f).rivals[g.uid]>0,'attacker memory');
 LivingWorld.mind(f).trust[h.uid]=70;LivingWorld.lost(h,g);ok(LivingWorld.mind(f).losses===1&&LivingWorld.mind(f).rivals[g.uid]>50,'bereavement');
 f.genes.courageGene=g.genes.courageGene=.9;const genes=createFishGenes(f,g);ok(genes.courageGene>=.8,'inherited courage');
 triggerEvent('boss_kraken');world.timeSec+=1.1;LivingWorld.scan();ok(LivingWorld.counter(f,100,{})>100,'kraken crowd damage');stopActiveEvent(true);
 triggerEvent('boss_judge');f.level=5;ok(LivingWorld.counter(f,100,{})>130,'judge veteran penalty');stopActiveEvent(true);
 triggerEvent('boss_angler');ok(LivingWorld.attack(eventState.actors[0],100,f)<100,'angler darkness');stopActiveEvent(true);
 const egg=layEgg(f,g,.54);ok(egg,'egg');egg.x=2400;egg.y=1000;triggerEvent('boss_dragon_rider');eventState.elapsed=0;LivingWorld.raidTick();eventState.elapsed=10;LivingWorld.raidTick();ok(egg.health<100,'dragon attacks eggs');stopActiveEvent(true);
 const cap=FishEconomy.capacity();world.bgId='201014';ok(LivingWorld.map().egg===1.25&&LivingWorld.map().food===1.4,'kelp profile');world.bgId='601051';LivingWorld.survived();ok(LivingWorld.mind(f).raidSurvived===1,'raid learning');
 // Real simulation with new systems enabled, no fake test-only callbacks.
 for(let i=0;i<180;i++){world.timeSec+=.033;updateEnvironment(.033);updateFishAI(.033);updateNursery(.033);updateEvents(.033);FishEconomy.tick();}ok(world.fishes.every(x=>[x.hp,x.x,x.y,x.stamina].every(Number.isFinite)),'finite simulation');
 const survivor=world.fishes.find(x=>x.uid===f.uid);ok(survivor,'test survivor');FishEconomy.save();return {uid:f.uid,raids:LivingWorld.mind(f).raidSurvived,day:world.dayCount};})()`);
 const reload=makeContext();await run(reload,'FishEconomy.start()');run(reload,`(()=>{const f=world.fishes.find(x=>x.uid===${check.uid});if(!f||LivingWorld.mind(f).raidSurvived!==${check.raids}||!FishMarket.offer(FishEconomy.account()).bought)throw Error('new save persistence');})()`);
 console.log('Living World: market, social, inherited courage, leader, raid rules, map, simulation, legacy/new saves PASS');
 const sandbox=makeContext('?mode=sandbox');run(sandbox,'loadBalancedPreset();if(FishEconomy.active()||world.fishes.length!==24)throw Error("sandbox")');
 console.log(JSON.stringify({economy:'PASS',all36:'PASS',buySell:'PASS',maintenance:'PASS',saveReload:'PASS',raidRestore:'PASS',raidReward:'PASS',hatch:'PASS',bioload:'PASS',sandbox:'PASS'},null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
