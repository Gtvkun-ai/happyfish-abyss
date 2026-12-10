const vm=require('vm'),fs=require('fs'),assert=require('assert');
const root=require('path').resolve(__dirname,'..')+'/';
const nil=()=>{};const ctx2d=new Proxy({},{get:(o,k)=>o[k]||nil});
const elements=new Map();function element(){return {innerHTML:'',textContent:'',style:{setProperty:nil},classList:{add:nil,remove:nil,toggle:nil},addEventListener:nil,setAttribute:nil,getContext:()=>ctx2d,appendChild:nil,prepend:nil,remove:nil,querySelector:()=>element(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:1100,height:720}),children:[],dataset:{}};}
const document={getElementById:id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id)},createElement:element,querySelector:element,querySelectorAll:()=>[],addEventListener:nil};
class Skeleton{constructor(){this.color={set:nil}}setToSetupPose(){}findSlot(){return null}updateWorldTransform(){}}
class State{setAnimation(){return {}}addAnimation(){}update(){}apply(){}getCurrent(){return null}}
const saved=new Map(); const localStorage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};
const context=vm.createContext({console,document,localStorage,Image:class{},performance:{now:()=>0},spine:{webgl:{ManagedWebGLRenderingContext:class{constructor(){this.gl={}}},SceneRenderer:class{}},Skeleton,AnimationState:State},soundEffect:nil,addEventListener:nil,requestAnimationFrame:nil});context.window=context;
for(const f of ['fishes_bundle.js','main.js','maps.js','aeration.js','ai.js','behavior.js','species_ai.js','personality_data.js','personality.js','life.js','biome.js','abyssdex_data.js','abyssdex.js'])vm.runInContext(fs.readFileSync(root+f,'utf8'),context,{filename:f});
const test=vm.runInContext(`(()=>{
const ok=(v,m)=>{if(!v)throw Error(m)};addLog=()=>{};soundEffect=()=>{};window.onLiveEcoEvent=()=>{};
for(const e of FISH_BUNDLE){const p=e.profile;SPECIES[e.id]={...e,profile:{...p,bodyLength:60,scale:.1}};}
world.o2=95;world.nh3=5;world.temp=23;world.bubbler=true;world.dayFloat=.5;buildEnvironmentGeometry();
ok(Object.keys(FishPersonalityData).length===50,'coverage');
let routes=0, finished=0;const kinds=new Set();
for(const e of FISH_BUNDLE){world.fishes=[];world.eggs=[];world.timeSec+=30;world.colliders=[];const f=spawnFish(e.id,500,400);const p=FishPersonality.get(f);ok(p&&p.nick&&p.note&&p.habit&&p.value&&p.risk&&p.advice,'profile '+e.id);kinds.add(p.kind);
const floor=dailyFloor();world.zones=[{x:800,y:400,rx:220,ry:180,light:.2,o2:4,temp:-3,flowX:30,flowY:0},{x:1000,y:250,rx:180,ry:130,light:.9,o2:5,temp:0,flowX:0,flowY:0}];world.kelps=[{x:900,y:floor+20,height:180,hp:100}];world.caves=[{x:850,y:floor-65,r:80,maxRadius:100,ownerUid:null}];world.dryRocks=[{x:1050,y:120,w:120,h:40}];world.everyday={enabled:true,patches:[{x:850,y:460}]};f.speciesMind={home:{x:750,y:450},places:[]};
const peer={...f,uid:f.uid+1000,x:850,y:420,facing:1};f.hunger=95;f.stamina=95;f.hp=f.maxHp;f.wounded=false;f.exhausted=false;f.ichTimer=0;f.venomTimer=0;f.onDryRock=false;f.isFrenzy=false;f.postSpawn=false;
const ctx={floorY:floor,isNight:true,hungry:false,threat:null,hpRatio:1,oldIntent:'wander'};const offers=[];FishPersonality.choices(f,[peer],(m,s,t)=>offers.push({m,s,t}),ctx);ok(offers.length===1&&offers[0].m==='signature','route '+e.id+' '+p.kind);routes++;
const target=offers[0].t;ok(Number.isFinite(target.x)&&Number.isFinite(target.y),'finite goal');ok(!dexRecord(f.id).obs.signature,'no intent unlock');
f.x=target.x;f.y=target.y;FishPersonality.execute(f,target,100,.1);ok(!dexRecord(f.id).obs.signature,'dwell required');FishPersonality.execute(f,target,100,p.wait*2);ok(dexRecord(f.id).obs.signature&&dexRecord(f.id).counts.signature===1,'completed '+e.id);finished++;
const denied=[];FishPersonality.choices(f,[],(...x)=>denied.push(x),{...ctx,threat:peer});ok(!denied.length&&!f.signatureMind.goal,'threat override');
}
const stored=dexSanitize(JSON.parse(JSON.stringify(dexData)));ok(Object.keys(stored.species).length===50&&Object.values(stored.species).every(r=>r.counts.signature===1),'persist counts');
return {profiles:50,routeTypes:kinds.size,controlledGoals:routes,controlledCompletions:finished,threatOverride:'PASS',persistence:'PASS'};
})()`,context,{timeout:30000});console.log(JSON.stringify(test,null,2));
