const vm=require('vm'),fs=require('fs'),assert=require('assert');
const root=require('path').resolve(__dirname,'..')+'/';
const nil=()=>{};const ctx2d=new Proxy({},{get:(o,k)=>o[k]||nil});
const elements=new Map();function element(){return {innerHTML:'',textContent:'',style:{setProperty:nil},classList:{add:nil,remove:nil,toggle:nil},addEventListener:nil,setAttribute:nil,getContext:()=>ctx2d,appendChild:nil,prepend:nil,remove:nil,querySelector:()=>element(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:1100,height:720}),children:[],dataset:{}};}
const document={getElementById:id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id)},createElement:element,querySelector:element,querySelectorAll:()=>[],addEventListener:nil};
class Skeleton{constructor(){this.color={set:nil}}setToSetupPose(){}findSlot(){return null}updateWorldTransform(){}}
class State{setAnimation(){return {}}addAnimation(){}update(){}apply(){}getCurrent(){return null}}
const saved=new Map(); const localStorage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};
function makeContext(mode='',legacy=false){const context=vm.createContext({console,document,localStorage,URLSearchParams,location:{search:mode},confirm:()=>true,setTimeout,Date,Image:class{},performance:{now:()=>0},spine:{webgl:{ManagedWebGLRenderingContext:class{constructor(){this.gl={}}},SceneRenderer:class{}},Skeleton,AnimationState:State},soundEffect:nil,addEventListener:nil,requestAnimationFrame:nil});context.window=context;
for(const f of ['fishes_bundle.js','main.js','maps.js','ai.js','behavior.js','species_ai.js','life.js','biome.js','abyssdex_data.js','abyssdex.js','event_bundle.js','events.js','economy.js','market.js','ecosystem.js','civilization.js','npc_tanks.js','npc_society.js'])if(!legacy||f!=='civilization.js')vm.runInContext(fs.readFileSync(root+f,'utf8'),context,{filename:f});

vm.runInContext(`addLog=()=>{};soundEffect=()=>{};window.onLiveEcoEvent=()=>{};
for(const e of FISH_BUNDLE){const p=e.profile;SPECIES[e.id]={...e,profile:{...p,bodyLength:({prey:52,fighter:84,bottom:76,predator:132,support:56})[p.group],scale:.1}};}
for(const e of EVENT_SPINE_BUNDLE)EVENT_SPECIES[e.id]={...e,skelData:{findAnimation:()=>false},animData:{}};
eventState.bundleReady=true;buildEnvironmentGeometry();`,context);return context;}
(async()=>{
 const run=(c,s)=>vm.runInContext(s,c,{timeout:30000});
 const c=makeContext();await run(c,'FishEconomy.start()');
 const result=run(c,`(()=>{const ok=(v,m)=>{if(!v)throw Error(m)};const S=NpcSociety,C=Civilization,a=FishEconomy._rawAccount();
 ok(S.tick(),'init');const s=C.state().society;s.seed=123456;ok(Object.keys(s.npcs).length===14,'14 NPCs');ok(!S.tick(),'no repeated tick');
 const n=s.npcs.mira;const before=n.roster.length;ok(NpcTanks.buildTankSpec('mira').fishes.length===before,'real roster');
 C.state().rep.mira=100;n.cash=1800;while(n.roster.length<10){n.roster.push({...n.roster[0],key:s.next++});}
 const donated=world.fishes.find(f=>!f.favorite);const count=world.fishes.length;const uid=donated.uid;const oldCount=n.roster.length;
 ok(S.donateFish('mira',uid),'donation');ok(world.fishes.length===count-1&&n.roster.length===oldCount+1&&!world.fishes.some(f=>f.uid===uid),'transfer');ok(!S.donateFish('mira',uid),'repeat donation');
 n.offer={key:n.roster[n.roster.length-1].key,until:s.day+3};const giftKey=n.offer.key;ok(S.askFish('mira'),'claim actual gift');ok(!n.roster.some(f=>f.key===giftKey)&&!n.offer&&world.fishes.length===count,'gift removed and added');ok(!S.askFish('mira'),'cooldown');
 n.cash=0;n.roster=n.roster.slice(0,3);world.dayCount=2;ok(S.tick(),'day update');const dayState=JSON.stringify(s);ok(!S.tick()&&JSON.stringify(s)===dayState,'idempotence');n.cash=0;n.helpDay=0;const cash=a.cash;ok(S.donateCash('mira'),'cash gift');ok(a.cash===cash-100&&n.cash===100,'cash debit');ok(!S.donateCash('mira'),'daily gift limit');
 const donor=s.npcs.orion;C.state().rep.orion=100;donor.cash=2000;a.cash=100;ok(S.askAid('orion'),'rescue');ok(a.cash===280&&donor.cash===1820,'rescue debit');ok(!S.askAid('orion'),'rescue cooldown');
 triggerEvent('boss_shark');ok(!S.askFish('mira')&&!S.tick(),'raid guard');stopActiveEvent(true);
 FishEconomy.setVisitMode(true);ok(!S.askFish('mira')&&!S.tick(),'visit guard');FishEconomy.setVisitMode(false);
 for(let d=3;d<=35;d++){world.dayCount=d;S.tick();}ok(s.news.length<=24&&Object.values(s.npcs).every(x=>x.roster.length>=1&&x.roster.length<=18&&x.cash>=0&&x.cash<=6000),'bounded simulation');ok(s.news.length>0,'events');
 ok(S.valid(s),'save validation');const bad=JSON.parse(JSON.stringify(s));bad.npcs.mira.roster=[];ok(!S.valid(bad),'reject broken roster');
 const html=S.panel('mira');ok(html.includes('Xin cá giống')||html.includes('Nhận quà'),'panel');document.getElementById('civilizationPanel').open=true;C.setTab('npc');ok(document.getElementById('civilizationBody').innerHTML.includes('Tin cư dân'),'bulletin');
 FishEconomy.save();return {day:s.day,roster:JSON.stringify(n.roster),cash:a.cash,news:s.news.length};})()`);
 const reload=makeContext();await run(reload,'FishEconomy.start()');const actual=run(reload,`JSON.stringify({day:Civilization.state().society.day,roster:JSON.stringify(Civilization.state().society.npcs.mira.roster),cash:FishEconomy._rawAccount().cash,news:Civilization.state().society.news.length})`);assert.deepStrictEqual(JSON.parse(actual),JSON.parse(JSON.stringify(result)));console.log('NPC Society PASS: migration, transfer, gifts, cooldowns, cash, visit guard, 35-day simulation, UI, persistence');
})().catch(e=>{console.error(e);process.exitCode=1});
