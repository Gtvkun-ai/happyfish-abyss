const vm=require('vm'),fs=require('fs'),assert=require('assert');
const root=require('path').resolve(__dirname,'..')+'/';
const nil=()=>{};const ctx2d=new Proxy({},{get:(o,k)=>o[k]||nil});
const elements=new Map();function element(){return {innerHTML:'',textContent:'',style:{setProperty:nil},classList:{add:nil,remove:nil,toggle:nil},addEventListener:nil,setAttribute:nil,getContext:()=>ctx2d,appendChild:nil,prepend:nil,remove:nil,querySelector:()=>element(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:1100,height:720}),children:[],dataset:{}};}
const document={getElementById:id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id)},createElement:element,querySelector:element,querySelectorAll:()=>[],addEventListener:nil};
class Skeleton{constructor(){this.color={set:nil}}setToSetupPose(){}findSlot(){return null}updateWorldTransform(){}}
class State{setAnimation(){return {}}addAnimation(){}update(){}apply(){}getCurrent(){return null}}
const saved=new Map(); const localStorage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};
function makeContext(mode='',legacy=false){const context=vm.createContext({console,document,localStorage,URLSearchParams,location:{search:mode},confirm:()=>true,setTimeout,Date,Image:class{},performance:{now:()=>0},spine:{webgl:{ManagedWebGLRenderingContext:class{constructor(){this.gl={}}},SceneRenderer:class{}},Skeleton,AnimationState:State},soundEffect:nil,addEventListener:nil,requestAnimationFrame:nil});context.window=context;
for(const f of ['fishes_bundle.js','main.js','maps.js','ai.js','behavior.js','species_ai.js','life.js','biome.js','abyssdex_data.js','abyssdex.js','event_bundle.js','events.js','economy.js','market.js','living.js','tides.js'])if(!legacy||!['market.js','living.js','tides.js'].includes(f))vm.runInContext(fs.readFileSync(root+f,'utf8'),context,{filename:f});

vm.runInContext(`addLog=()=>{};soundEffect=()=>{};window.onLiveEcoEvent=()=>{};
for(const e of FISH_BUNDLE){const p=e.profile;SPECIES[e.id]={...e,profile:{...p,bodyLength:({prey:52,fighter:84,bottom:76,predator:132,support:56})[p.group],scale:.1}};}
for(const e of EVENT_SPINE_BUNDLE)EVENT_SPECIES[e.id]={...e,skelData:{findAnimation:()=>false},animData:{}};
eventState.bundleReady=true;buildEnvironmentGeometry();`,context);return context;}
(async()=>{
 const run=(c,s)=>vm.runInContext(s,c,{timeout:30000});
 const legacy=makeContext('',true);await run(legacy,'FishEconomy.start()');
 const c=makeContext();await run(c,'FishEconomy.start()');
 const result=run(c,`(()=>{const ok=(v,m)=>{if(!v)throw Error(m)};
 ok(Tides.dayLength()===360,'long day');ok(FishEconomy.account().cash===1500,'legacy balance');
 const old=world.dayFloat;updateEnvironment(.36);ok(Math.abs(world.dayFloat-old-.001)<.00001,'calendar step');
 const offers=Tides.offers(FishEconomy.account());ok(offers.length===8&&offers[0].id===offers[1].id&&offers[0].gender!==offers[1].gender,'paired stock');
 const cash=FishEconomy.account().cash;const f=FishEconomy.buyBreeder(0);ok(f&&f.gender===offers[0].gender&&f.genes.speedGene===offers[0].speed&&f.genes.immuneGene===offers[0].immune,'exact genotype');ok(FishEconomy.account().cash===cash-offers[0].price,'stock purchase debit');ok(!FishEconomy.buyBreeder(0),'stock unique');
 world.dayFloat=0.52;const pmStock=Tides.offers(FishEconomy.account());ok(pmStock.length===8&&pmStock.every(o=>!o.bought),'midday stock reset');
 const before=FishEconomy.account().cash;ok(FishEconomy.takeLoan(1000),'loan');ok(FishEconomy.account().cash===before+1000,'loan proceeds');ok(!FishEconomy.takeLoan(500),'one debt');
 const d=FishEconomy.account().tides.debt;ok(d.balance===1000&&d.due===3,'terms');world.dayCount=2;world.dayFloat=0.1;FishEconomy.tick();ok(FishEconomy.account().tides.debt.balance===1250,'daily simple interest');FishEconomy.tick();ok(FishEconomy.account().tides.debt.balance===1250,'no duplicate interest');ok(FishEconomy.repayLoan(100)===100,'partial repayment');ok(FishEconomy.account().tides.debt.balance===1150,'repay balance');
 const newStock=Tides.offers(FishEconomy.account());ok(newStock.every(o=>!o.bought),'daily rotation');const weather=Tides.weather();ok(weather===Tides.forecast(2),'deterministic weather');ok(Tides.forecast(3)===Tides.forecast(3),'stable forecast');
 const balance=FishEconomy.account().cash;FishEconomy.spend(balance-50,'test consume');FishEconomy.save();return {uid:f.uid,cash:FishEconomy.account().cash};})()`);
 const d=makeContext();await run(d,'FishEconomy.start()');run(d,`(()=>{const ok=(v,m)=>{if(!v)throw Error(m)};
 ok(FishEconomy.account().cash===${result.cash}&&FishEconomy.account().tides.debt.balance===1150,'save loan');ok(world.fishes.some(f=>f.uid===${result.uid}),'save stock fish');
 world.dayCount=3;triggerEvent('boss_shark');const n=world.fishes.length;FishEconomy.tick();ok(world.fishes.length===n&&FishEconomy.account().tides.debt.balance===1400,'no raid seizure');stopActiveEvent(true);FishEconomy.tick();ok(world.fishes.length===n-1,'default seizure');ok(FishEconomy.account().cash===50,'reserve');const debt=FishEconomy.account().tides.debt?.balance||0;ok(debt<1400,'debt offset');FishEconomy.tick();ok(world.fishes.length===n-1,'one seizure/day');
 FishEconomy.credit(10000,'test');if(debt)FishEconomy.repayLoan(debt);ok(!FishEconomy.account().tides.debt,'settlement');
 for(let i=0;i<180;i++){world.timeSec+=.033;updateEnvironment(.033);updateFishAI(.033);updateNursery(.033);updateEvents(.033);FishEconomy.tick();}ok(world.fishes.every(f=>[f.hp,f.x,f.y].every(Number.isFinite)),'finite simulation');FishEconomy.save();})()`);
 const e=makeContext();await run(e,'FishEconomy.start()');run(e,`if(FishEconomy.account().tides.debt)throw Error('settlement persistence')`);
 const sb=makeContext('?mode=sandbox');run(sb,`loadBalancedPreset();if(Tides.dayLength()!==72||FishEconomy.takeLoan(500)||FishEconomy.buyBreeder(0)||world.fishes.length!==24)throw Error('sandbox isolation')`);
 console.log('Tides PASS: legacy save, clock, paired stock, exact genes, single purchase, daily rotation, forecast, loan, simple interest, partial pay, save/reload, raid protection, seizure, settlement, sandbox, simulation');
})().catch(e=>{console.error(e);process.exitCode=1});
