const vm=require('vm'),fs=require('fs'),assert=require('assert');
const root=require('path').resolve(__dirname,'..')+'/';
const nil=()=>{};const ctx2d=new Proxy({},{get:(o,k)=>o[k]||nil});
const elements=new Map();function element(){return {innerHTML:'',textContent:'',style:{setProperty:nil},classList:{add:nil,remove:nil,toggle:nil},addEventListener:nil,setAttribute:nil,getContext:()=>ctx2d,appendChild:nil,prepend:nil,remove:nil,querySelector:()=>element(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:1100,height:720}),children:[],dataset:{}};}
const document={getElementById:id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id)},createElement:element,querySelector:element,querySelectorAll:()=>[],addEventListener:nil};
class Skeleton{constructor(){this.color={set:nil}}setToSetupPose(){}findSlot(){return null}updateWorldTransform(){}}
class State{setAnimation(){return {}}addAnimation(){}update(){}apply(){}getCurrent(){return null}}
const saved=new Map(); const localStorage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};
const context=vm.createContext({console,document,localStorage,Image:class{},performance:{now:()=>0},spine:{webgl:{ManagedWebGLRenderingContext:class{constructor(){this.gl={}}},SceneRenderer:class{}},Skeleton,AnimationState:State},soundEffect:nil,addEventListener:nil,requestAnimationFrame:nil});context.window=context;
for(const f of ['fishes_bundle.js','main.js','maps.js','ai.js','behavior.js','species_ai.js','personality_data.js','personality.js','life.js','biome.js','abyssdex_data.js','abyssdex.js'])vm.runInContext(fs.readFileSync(root+f,'utf8'),context,{filename:f});
const test=vm.runInContext(`(()=>{
 const ok=(v,msg)=>{if(!v)throw Error(msg)};
 addLog=()=>{};soundEffect=()=>{};window.onLiveEcoEvent=()=>{};
 for(const e of FISH_BUNDLE){const p=e.profile;SPECIES[e.id]={...e,profile:{...p,bodyLength:({prey:52,fighter:84,bottom:76,predator:132,support:56})[p.group]*(p.scale/({prey:.36,fighter:.44,bottom:.39,predator:.48,support:.34})[p.group]),scale:.1}};}
 buildEnvironmentGeometry();world.disaster.cooldown=99999;
 ok(dexStats().seen===0,'fresh dex');ok(DEX_ENTRIES.length===50,'50 catalog entries');
 ok(DEX_ENTRIES.every(e=>DEX_LORE[e.id]&&DEX_LORE[e.id].obs.every(k=>DEX_OBSERVATIONS[k])&&SPECIES_AI[e.id]),'complete data and observation definitions');
 for(const id of Object.keys(SPECIES))spawnFish(+id);
 ok(dexStats().seen===50,'spawn auto discovery');ok(dexStats().obs===0,'no auto unlocking');
 const doc=world.fishes.find(f=>f.id===1014343);dexEvent(doc,'cure');dexEvent(doc,'cure');ok(dexStats().obs===1,'unique observation');ok(doc.dexHistory.filter(h=>h.label===DEX_OBSERVATIONS.cure[0]).length===1,'journal dedup');
 world.fishes=world.fishes.filter(f=>[1013648,1013409,1014343].includes(f.id));const mom=world.fishes.find(f=>f.id===1013648);const dad=spawnFish(1013648,mom.x+50,mom.y);mom.gender='F';dad.gender='M';mom.generation=4;dad.generation=4;const egg=layEgg(mom,dad,.54);ok(egg,'egg');ok(dexRecord(mom.id).eggs===1,'egg event');egg.progress=egg.duration;updateNursery(.033);const baby=world.fishes.find(f=>f.generation===5);ok(baby&&baby.dexParents.length===2,'actual hatch and parent data');ok(dexRecord(mom.id).hatched===1&&dexRecord(mom.id).maxGen===5,'hatch stats');
 const snail=world.fishes.find(f=>f.id===1013409);snail.intent='shell';dexScan();ok(dexRecord(snail.id).obs.shell,'observed shell');
 for(let i=0;i<240;i++){world.timeSec+=.033;updateFishAI(.033);updateNursery(.033);dexScan();}
 ok(world.fishes.every(f=>[f.x,f.y,f.hp,f.stamina].every(Number.isFinite)),'finite simulation');
 dexSave();const stored=JSON.parse(localStorage.getItem(DEX_KEY));const recovered=dexSanitize(stored);ok(Object.keys(recovered.species).length===50,'restore species');ok(recovered.species[1014343].obs.cure,'restore observations');
 ok(!dexSanitize({species:{999:{seen:true}}}).species[999],'reject unknown species');
 ok(dexEsc('<img onerror=x>')==='&lt;img onerror=x&gt;','safe html');
 dexSelected=1013648;dexUid=baby.uid;dexMode='individual';dexRenderDetail();ok(dexEl('dexDetail').innerHTML.includes('Nhật ký cá thể'),'individual html');dexMode='species';dexRenderDetail();ok(dexEl('dexDetail').innerHTML.includes('Nghiên cứu thực địa'),'species html');ok((dexEl('dexDetail').innerHTML.match(/role="meter"/g)||[]).length===6,'six stat bars');dexMode='research';dexRenderDetail();ok(dexEl('dexDetail').innerHTML.includes('Hồ sơ quần thể'),'research tab');dexMode='habits';dexRenderDetail();ok(dexEl('dexDetail').innerHTML.includes('Đặc điểm mô phỏng'),'habits tab');for(const e of DEX_ENTRIES){dexSelected=e.id;dexMode='species';dexRenderDetail();ok(!dexEl('dexDetail').innerHTML.includes('width:NaN'),'valid stats '+e.id);}
 clearTank();ok(dexStats().seen===50,'clear tank preserves research');
 return {...dexStats(),persistence:'PASS',journal:'PASS',html:'PASS',simulation:'PASS'};
})()`,context,{timeout:30000});console.log(JSON.stringify(test,null,2));
