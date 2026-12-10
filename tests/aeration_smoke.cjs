const vm=require('vm'),fs=require('fs'),assert=require('assert');
const root=require('path').resolve(__dirname,'..')+'/';
const nil=()=>{};const ctx2d=new Proxy({},{get:(o,k)=>o[k]||nil});
const elements=new Map();function element(){return {innerHTML:'',textContent:'',style:{setProperty:nil},classList:{add:nil,remove:nil,toggle:nil},addEventListener:nil,setAttribute:nil,getContext:()=>ctx2d,appendChild:nil,prepend:nil,remove:nil,querySelector:()=>element(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:1100,height:720}),children:[],dataset:{}};}
const document={getElementById:id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id)},createElement:element,querySelector:element,querySelectorAll:()=>[],addEventListener:nil};
class Skeleton{constructor(){this.color={set:nil}}setToSetupPose(){}findSlot(){return null}updateWorldTransform(){}}
class State{setAnimation(){return {}}addAnimation(){}update(){}apply(){}getCurrent(){return null}}
const saved=new Map(); const localStorage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};
function makeContext(mode=''){const context=vm.createContext({console,document,localStorage,URLSearchParams,location:{search:mode},confirm:()=>true,setTimeout,Date,Image:class{},performance:{now:()=>0},spine:{webgl:{ManagedWebGLRenderingContext:class{constructor(){this.gl={}}},SceneRenderer:class{}},Skeleton,AnimationState:State},soundEffect:nil,addEventListener:nil,requestAnimationFrame:nil});context.window=context;
for(const f of ['fishes_bundle.js','main.js','maps.js','aeration.js','ai.js','behavior.js','species_ai.js','life.js','biome.js','abyssdex_data.js','abyssdex.js','event_bundle.js','events.js','economy.js'])vm.runInContext(fs.readFileSync(root+f,'utf8'),context,{filename:f});

vm.runInContext(`addLog=()=>{};soundEffect=()=>{};window.onLiveEcoEvent=()=>{};
for(const e of FISH_BUNDLE){const p=e.profile;SPECIES[e.id]={...e,profile:{...p,bodyLength:({prey:52,fighter:84,bottom:76,predator:132,support:56})[p.group],scale:.1}};}
for(const e of EVENT_SPINE_BUNDLE)EVENT_SPECIES[e.id]={...e,skelData:{findAnimation:()=>false},animData:{}};
eventState.bundleReady=true;buildEnvironmentGeometry();`,context);return context;}
(async()=>{
 const run=(c,s)=>vm.runInContext(s,c,{timeout:30000});
 const c=makeContext();await run(c,'FishEconomy.start()');
 run(c,`(()=>{const ok=(v,m)=>{if(!v)throw Error(m)};const a=FishEconomy._rawAccount();const s=a.aeration;
 ok(s.rank===0&&Aeration.production()===1.6&&Aeration.bill()===10,'legacy starter');
 ok(!Aeration.select(2),'cannot skip');const cash=a.cash;ok(Aeration.select(1)&&a.cash===cash-950&&s.rank===1,'buy bar');
 ok(Aeration.select(0)&&a.cash===cash-950,'switch free');
 world.bubbler=false;ok(Aeration.production()===0&&Aeration.bill()===0,'power off');world.bubbler=true;
 world.disaster.active='bubblerJam';ok(!Aeration.running()&&world.bubbler,'jam does not overwrite switch');world.disaster.active=null;
 a.cash=100000;for(let i=2;i<=6;i++)ok(Aeration.select(i),'buy tier '+i);
 ok(Aeration.production(0)===6&&Aeration.production(8)===11,'reef scaling');
 ok(Aeration.select(4),'clam');world.disaster.active='bubblerJam';ok(Aeration.running()&&Aeration.bill()===0&&Aeration.production()===5.2,'natural immunity');world.disaster.active=null;
 Aeration.select(3);world.timeSec=0;ok(Aeration.production()===7,'volcano burst');world.timeSec=5;ok(Aeration.production()===2,'volcano rest');
 Aeration.select(5);world.o2=80;ok(Aeration.production()===5.5,'crystal idle');world.o2=25;ok(Aeration.production()===9.5,'crystal boost');
 Aeration.select(2);const pos=Aeration.positions()[0];ok(sampleEnv(pos.x-110,pos.y-180).o2>world.o2,'local oxygen');const pellet={x:pos.x-100,y:pos.y-90,vx:0,vy:0,vr:0,phase:1,onFloor:true};Aeration.movePellet(pellet,1);ok(pellet.vx<0&&!pellet.onFloor,'pump flow');const waste={x:pos.x,y:pos.y-2};Aeration.moveWaste(waste,1);ok(waste.x<pos.x,'pump waste');
 world.bubbles=[];Aeration.tick(1);ok(world.bubbles.length>0&&world.bubbles.every(b=>b.vy<0),'dynamic bubbles');
 ok(!Aeration.select(7),'heart no purchase');const random=Math.random;Math.random=()=>.99;for(let i=0;i<7;i++)ok(!Aeration.bossReward(a),'not yet pity');ok(Aeration.bossReward(a)&&s.rank===7,'pity unlock');Math.random=random;
 Aeration.select(7);world.o2=20;world.timeSec=10;Aeration.tick(.033);ok(world.o2===55&&s.nextRescue===100,'rescue');world.o2=20;Aeration.tick(.033);ok(world.o2===20,'cooldown');
 ok(!Aeration.valid({...s,equipped:8}),'invalid save');ok(FishEconomy.save(),'save');})()`);
 const d=makeContext();await run(d,'FishEconomy.start()');run(d,`if(FishEconomy.account().aeration.rank!==7||FishEconomy.account().aeration.nextRescue!==100||Aeration.device().id!=='heart')throw Error('restore');`);
 const b=makeContext('?mode=sandbox');run(b,`if(!Aeration.select(7)||Aeration.device().id!=='heart')throw Error('sandbox');clearTank();if(Aeration.device().id!=='stone')throw Error('reset');`);
 console.log('PASS: progression, costs, switch, jam, natural immunity, dynamic O2, local flow, particles, boss pity, rescue cooldown, save/load, sandbox');
})().catch(e=>{console.error(e);process.exitCode=1});
