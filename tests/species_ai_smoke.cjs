const vm=require('vm'),fs=require('fs'),assert=require('assert');
const root=require('path').resolve(__dirname,'..')+'/';
const nil=()=>{};const ctx2d=new Proxy({},{get:(o,k)=>o[k]||nil});
const elements=new Map();function element(){return {innerHTML:'',textContent:'',style:{setProperty:nil},classList:{add:nil,remove:nil,toggle:nil},addEventListener:nil,setAttribute:nil,getContext:()=>ctx2d,appendChild:nil,prepend:nil,remove:nil,querySelector:()=>element(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:1100,height:720}),children:[],dataset:{}};}
const document={getElementById:id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id)},createElement:element,querySelector:element,querySelectorAll:()=>[],addEventListener:nil};
class Skeleton{constructor(){this.color={set:nil}}setToSetupPose(){}findSlot(){return null}updateWorldTransform(){}}
class State{setAnimation(){return {}}addAnimation(){}update(){}apply(){}getCurrent(){return null}}
const context=vm.createContext({console,document,Image:class{},performance:{now:()=>0},spine:{webgl:{ManagedWebGLRenderingContext:class{constructor(){this.gl={}}},SceneRenderer:class{}},Skeleton,AnimationState:State},soundEffect:nil,addEventListener:nil,requestAnimationFrame:nil});context.window=context;
for(const f of ['fishes_bundle.js','main.js','maps.js','ai.js','behavior.js','species_ai.js','personality_data.js','personality.js','life.js','biome.js'])vm.runInContext(fs.readFileSync(root+f,'utf8'),context,{filename:f});
const test=vm.runInContext(`(()=>{
 const ok=(cond,msg)=>{if(!cond)throw Error(msg)};
 addLog=()=>{};soundEffect=()=>{};window.onLiveEcoEvent=()=>{};
 for(const e of FISH_BUNDLE){const p=e.profile;SPECIES[e.id]={...e,profile:{...p,bodyLength:({prey:52,fighter:84,bottom:76,predator:132,support:56})[p.group]*(p.scale/({prey:.36,fighter:.44,bottom:.39,predator:.48,support:.34})[p.group]),scale:.1}};}
 buildEnvironmentGeometry();world.disaster.cooldown=99999;
 for(const id of Object.keys(SPECIES))spawnFish(+id);
 ok(world.fishes.length===50,'spawn all');ok(Object.keys(SPECIES_AI).length===50,'profile coverage');ok(world.fishes.every(f=>SPECIES_AI[f.id]),'explicit profiles');
 for(let i=0;i<420;i++){world.timeSec+=.033;updateFishAI(.033);updateNursery(.033)}
 ok(world.fishes.every(f=>[f.x,f.y,f.hp,f.stamina].every(Number.isFinite)),'finite all');
 const output={fish:world.fishes.length,seconds:world.timeSec,intents:[...new Set(world.fishes.map(f=>f.intent))]};
 const eel=world.fishes.find(f=>f.id===1014243)||spawnFish(1014243);ok(eel,'eel alive');rememberSpeciesPlace(eel,'food',eel.x,eel.y);rememberSpeciesPlace(eel,'danger',eel.x,eel.y);ok(eel.speciesMind.places.some(p=>p.kind==='food'),'food memory');ok(speciesRisk(eel,eel.x,eel.y)>0,'danger memory');
 const snail=world.fishes.find(f=>f.id===1013409)||spawnFish(1013409);rememberSpeciesPlace(snail,'food');ok(!speciesState(snail).places.length,'snail no learned places');
 const offers=[];speciesChoices(snail,[],(m,s,t)=>offers.push(m),{floorY:dailyFloor(),threat:eel,hpRatio:1,isNight:false,hungry:false});ok(offers.includes('shell'),'snail shell');
 world.fishes=world.fishes.filter(f=>[1013648,1014243,1013409].includes(f.id));const keeper=world.fishes.find(f=>f.id===1013648)||spawnFish(1013648);const buddy=spawnFish(1013648,keeper.x+50,keeper.y,1);keeper.gender='F';buddy.gender='M';updateSpeciesAI();speciesCaves();ok(world.caves.filter(c=>c.ownerUid===keeper.uid).length<=1,'unique cave');ok(world.caves.filter(c=>c.ownerUid===buddy.uid).length<=1,'unique cave 2');
 const egg=layEgg(keeper,buddy,.54);ok(egg&&egg.style==='rock','keeper rock egg');ok(speciesEggCare(keeper)&&!speciesEggCare(eel),'species-specific parenting');
 const genes=createFishGenes(keeper,buddy);ok(genes.curiosityGene>=0&&genes.curiosityGene<=1&&genes.socialGene>=0&&genes.socialGene<=1,'gene inheritance');
 setBgTheme('601120');updateSpeciesAI();ok(speciesState(eel).places.length===0,'map clears memory');
 for(let i=0;i<120;i++){world.timeSec+=.033;updateFishAI(.033);updateNursery(.033)}
 toggleEveryday();ok(speciesInfo(eel)===''&&!eel.speciesMind,'toggle disables');toggleEveryday();ok(speciesInfo(eel).includes('AI 4/5'),'toggle enables');
 for(const map of ['201014','601001','601051']){setBgTheme(map);for(let i=0;i<45;i++){world.timeSec+=.033;updateFishAI(.033);updateNursery(.033)}ok(world.fishes.every(f=>[f.x,f.y,f.hp,f.stamina].every(Number.isFinite)),'finite '+map);}
 while(world.fishes.length+world.eggs.length<65)spawnFish(1013405);
 for(let i=0;i<120;i++){world.timeSec+=.033;updateFishAI(.033);updateNursery(.033)}ok(world.fishes.every(f=>[f.x,f.y,f.hp,f.stamina].every(Number.isFinite)),'finite at population cap');
 return {...output,egg:egg.style,finalPopulation:world.fishes.length+world.eggs.length,maps:4,checks:'PASS'};
})()`,context,{timeout:30000});console.log(JSON.stringify(test,null,2));
