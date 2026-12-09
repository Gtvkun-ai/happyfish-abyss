const vm=require('vm'),fs=require('fs'),assert=require('assert');
const root=require('path').resolve(__dirname,'..')+'/';
const nil=()=>{};const ctx2d=new Proxy({},{get:(o,k)=>o[k]||nil});
const elements=new Map();function element(){return {innerHTML:'',textContent:'',style:{setProperty:nil},classList:{add:nil,remove:nil,toggle:nil},addEventListener:nil,setAttribute:nil,getContext:()=>ctx2d,appendChild:nil,prepend:nil,remove:nil,querySelector:()=>element(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:1100,height:720}),children:[],dataset:{}};}
const document={getElementById:id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id)},createElement:element,querySelector:element,querySelectorAll:()=>[],addEventListener:nil};
class Skeleton{constructor(){this.color={set:nil}}setToSetupPose(){}findSlot(){return null}updateWorldTransform(){}}
class State{setAnimation(){return {}}addAnimation(){}update(){}apply(){}getCurrent(){return null}}
const saved=new Map(); const localStorage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};
function makeContext(mode='',legacy=false){const context=vm.createContext({console,document,localStorage,URLSearchParams,location:{search:mode},confirm:()=>true,setTimeout,Date,Image:class{},performance:{now:()=>0},spine:{webgl:{ManagedWebGLRenderingContext:class{constructor(){this.gl={}}},SceneRenderer:class{}},Skeleton,AnimationState:State},soundEffect:nil,addEventListener:nil,requestAnimationFrame:nil});context.window=context;
for(const f of ['fishes_bundle.js','main.js','maps.js','ai.js','behavior.js','species_ai.js','life.js','biome.js','abyssdex_data.js','abyssdex.js','event_bundle.js','events.js','economy.js','market.js','ecosystem.js','civilization.js'])if(!legacy||f!=='civilization.js')vm.runInContext(fs.readFileSync(root+f,'utf8'),context,{filename:f});

vm.runInContext(`addLog=()=>{};soundEffect=()=>{};window.onLiveEcoEvent=()=>{};
for(const e of FISH_BUNDLE){const p=e.profile;SPECIES[e.id]={...e,profile:{...p,bodyLength:({prey:52,fighter:84,bottom:76,predator:132,support:56})[p.group],scale:.1}};}
for(const e of EVENT_SPINE_BUNDLE)EVENT_SPECIES[e.id]={...e,skelData:{findAnimation:()=>false},animData:{}};
eventState.bundleReady=true;buildEnvironmentGeometry();`,context);return context;}
(async()=>{
const run=(c,s)=>vm.runInContext(s,c,{timeout:30000});
const old=makeContext('',true);await run(old,'FishEconomy.start()');
const c=makeContext();await run(c,'FishEconomy.start()');
const result=run(c,`(()=>{const ok=(v,m)=>{if(!v)throw Error(m)};
 const a=FishEconomy._rawAccount(),C=Civilization;
 ok(world.fishes.length===6&&a.cash===1500,'legacy save');ok(C.NPCS.length===14&&C.CONTESTS.length===8,'content');
 ok(C.contracts().length===7,'orders');ok(new Set([1,2,3,4].flatMap(d=>C.schedule(d).map(c=>c.id))).size===8,'festival rotation');
 const f=world.fishes[2],id=f.id,initial=C.multiplier(id);ok(initial>0,'market price');
 const other=world.fishes.find(x=>x.id===id&&x.uid!==f.uid);ok(other.lineage!==f.lineage,'distinct founders');
 const add=(base,gender)=>{const x=spawnFish(base.id,undefined,undefined,1,false,null,null,true);x.lineage=base.lineage;x.gender=gender;x.hp=x.maxHp;x.growth=1;return x;};
 f.gender='M';const female=add(f,'F'),extra=add(f,'M');extra.genes.sizeGene=.9;extra.genes.speedGene=.9;extra.genes.immuneGene=.9;
 ok(C.surplus().has(extra.uid)&&!C.surplus().has(other.uid)&&!C.surplus().has(female.uid),'line surplus');
 extra.favorite=true;ok(!C.surplus().has(extra.uid),'favorite guard');extra.favorite=false;
 const count=world.fishes.length,quote=FishEconomy.quoteBatch([extra]),cash=a.cash;
 ok(!FishEconomy.tradeBatch([extra.uid,extra.uid],quote,'invalid'),'duplicate guard');
 ok(FishEconomy.tradeBatch([extra.uid],quote,'test'),'sale');ok(a.cash===cash+quote&&world.fishes.length===count-1,'sale debit');
 const d=world.dayCount;FishMarket.record(a,id,10);world.dayCount=d+1;C.syncMarket(a);ok(C.state().pressure[id]>.5,'carry supply');
 world.dayCount=1;const contest=C.schedule()[0];f.genes.colorLabel='Lam';f.hp=f.maxHp;f.growth=1;f.genes.sizeGene=1.3;f.genes.speedGene=1.3;f.genes.immuneGene=1.3;
 ok(C.enter(contest.id,f.uid),'contest');ok(!C.enter(contest.id,f.uid),'once');ok(C.state().lastResult.ranking.length===6,'rivals');
 // Fulfill a bulk/healthy order by building a surplus of its species.
 let order=C.contracts().find(x=>['bulk','healthy','cleaner','rare'].includes(x.kind)&&!x.gate&&x.npc!=='nyx');ok(order,'accessible order');
 const base=spawnFish(order.species,undefined,undefined,1,false,null,null,true);base.gender='M';add(base,'F');for(let i=0;i<order.qty;i++)add(base,'M');
 ok(C.candidates(order).length>=order.qty,'order eligibility');const prev=a.cash;ok(C.fulfill(order.key),'fulfill');ok(a.cash===prev+order.reward,'reward');ok(!C.fulfill(order.key),'no duplicate order');
 triggerEvent('boss_shark');ok(!C.auctionBuy(),'raid lock');stopActiveEvent(true);
 FishEconomy.credit(100000,'test funds');ok(C.auctionBuy(),'auction purchase');ok(!C.auctionBuy(),'one purchase per day');
 // Rare sale requires a surplus from one lineage, not a protected champion/founder.
 const r=spawnFish(id,undefined,undefined,1,false,null,null,true);r.gender='M';r.genes.colorLabel='Lam';r.genes.sizeGene=1.3;const r2=add(r,'M');r2.genes.colorLabel='Lam';r2.genes.sizeGene=.8;r2.genes.speedGene=.8;r2.genes.immuneGene=.8;
 const rare=[r,r2].find(x=>C.surplus().has(x.uid));ok(rare,'rare surplus');const money=a.cash;ok(C.auctionSell(rare.uid),'auction sale');ok(a.cash>money&&!world.fishes.includes(rare),'auction settlement');ok(!C.auctionSell(rare.uid),'no duplicate auction sale');
 C.setPairs(2);ok(C.reservePairs()===2,'reserve setting');
 // exercise HTML rendering in mock DOM
 document.getElementById('civilizationPanel').open=true;for(const tab of ['market','lines','npc','festival','auction','history'])C.setTab(tab);
 FishEconomy.save();return {cash:a.cash,history:C.state().history.length,order:order.key,uid:f.uid};})()`);
const reload=makeContext();await run(reload,'FishEconomy.start()');run(reload,`(()=>{const s=Civilization.state();if(FishEconomy.account().cash!==${result.cash}||s.history.length!==${result.history}||!s.claimed[${JSON.stringify(result.order)}])throw Error('reload');if(!s.auction['1:buy']||!s.auction['1:sell']||Civilization.reservePairs()!==2)throw Error('auction/reserve persistence');})()`);
console.log('Civilization PASS: old save, 14 NPCs, 8 contests, line protection, exact quote, rolling supply, contests, commissions, raid guard, auction, render, persistence');
})().catch(e=>{console.error(e);process.exitCode=1});
