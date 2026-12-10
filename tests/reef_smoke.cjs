const vm=require('vm'),fs=require('fs'),assert=require('assert');
const root=require('path').resolve(__dirname,'..')+'/';
const nil=()=>{};const ctx2d=new Proxy({},{get:(o,k)=>o[k]||nil});
const elements=new Map();function element(){return {innerHTML:'',textContent:'',style:{setProperty:nil},classList:{add:nil,remove:nil,toggle:nil},addEventListener:nil,setAttribute:nil,getContext:()=>ctx2d,appendChild:nil,prepend:nil,remove:nil,querySelector:()=>element(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:1100,height:720}),children:[],dataset:{},open:false,showModal(){this.open=true},close(){this.open=false}};}
const document={getElementById:id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id)},createElement:element,querySelector:element,querySelectorAll:()=>[],addEventListener:nil};
class Skeleton{constructor(){this.color={set:nil}}setToSetupPose(){}findSlot(){return null}updateWorldTransform(){}}
class State{setAnimation(){return {}}addAnimation(){}update(){}apply(){}getCurrent(){return null}}
const saved=new Map(); const localStorage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};
function makeContext(mode='',legacy=false){const context=vm.createContext({console,document,localStorage,URLSearchParams,location:{search:mode},confirm:()=>true,setTimeout,Date,Image:class{},performance:{now:()=>0},spine:{webgl:{ManagedWebGLRenderingContext:class{constructor(){this.gl={}}},SceneRenderer:class{}},Skeleton,AnimationState:State},soundEffect:nil,addEventListener:nil,requestAnimationFrame:nil});context.window=context;
for(const f of ['fishes_bundle.js','main.js','maps.js','ai.js','behavior.js','species_ai.js','life.js','biome.js','abyssdex_data.js','abyssdex.js','event_bundle.js','events.js','economy.js','market.js','living.js','tides.js','reef.js'])if(!legacy||!['market.js','living.js','tides.js','reef.js'].includes(f))vm.runInContext(fs.readFileSync(root+f,'utf8'),context,{filename:f});

vm.runInContext(`addLog=()=>{};soundEffect=()=>{};window.onLiveEcoEvent=()=>{};
for(const e of FISH_BUNDLE){const p=e.profile;SPECIES[e.id]={...e,profile:{...p,bodyLength:({prey:52,fighter:84,bottom:76,predator:132,support:56})[p.group],scale:.1}};}
for(const e of EVENT_SPINE_BUNDLE)EVENT_SPECIES[e.id]={...e,skelData:{findAnimation:()=>false},animData:{}};
eventState.bundleReady=true;buildEnvironmentGeometry();`,context);return context;}
(async()=>{
 const run=(c,s)=>vm.runInContext(s,c,{timeout:30000});
 const old=makeContext('',true);await run(old,'FishEconomy.start()');
 const c=makeContext();await run(c,'FishEconomy.start()');
 const result=run(c,`(()=>{const ok=(v,m)=>{if(!v)throw Error(m)};
 ok(world.kelps.length>0 && world.kelps.every(k=>k.reefType==='kelp'),'legacy kelp migration');
 ok(Object.keys(Reef.defs).length===10,'ten types');FishEconomy._rawAccount().cash=10000;
 const cash=FishEconomy.account().cash;const coral=Reef.plant('hard');ok(coral&&coral.hp===32&&Reef.stage(coral)==='seed','plant coral');ok(FishEconomy.account().cash===cash-Reef.defs.hard.price,'purchase cost');
 ok(!Reef.bite(coral,23)&&coral.hp===32,'grazer cannot eat coral');
 const k=Reef.plant('soft');ok(k&&Reef.isPlant(k),'plant food');world.nh3=5;world.o2=95;world.temp=23;world.dayFloat=.45;
 Reef.tick(100);ok(k.hp>=75&&Reef.stage(k)==='adult','mature');Reef.bite(k,45);ok(Reef.stage(k)==='damaged','damaged');Reef.bite(k,k.hp-10);ok(Reef.stage(k)==='wilt','wilt');Reef.bite(k,100);ok(!world.kelps.includes(k),'eaten completely');const n=world.kelps.length;Reef.tick(30);ok(world.kelps.length===n,'no resurrection');
 const p=Reef.plant('rose');ok(p,'anemone');p.hp=100;p.reefMature=true;ok(Reef.nursery({x:p.x,y:p.y-40})>0,'egg bonus');ok(Reef.shelter({x:p.x,y:p.y-40,p:{group:'prey'},growth:.6})>0,'small fish shelter');
 ok(Reef.totals().photo>0&&Reef.totals().clean>0,'water benefits');
 const before=world.kelps.length;setBgTheme('201014');ok(world.kelps.length===before&&world.kelps.includes(p),'map preserves flora');
 const prev=coral.hp;Reef.raidDamage('boss_kraken');ok(coral.hp<prev||!world.kelps.includes(coral),'raid habitat damage');
 world.nh3=100;world.o2=5;const pHp=p.hp;Reef.tick(5);ok(p.hp<pHp,'pollution damage');
 ok(!Reef.liveCommand('!rong'),'survival no free live commands');
 Reef.open();ok(document.getElementById('reefShop').innerHTML.includes('San hô cứng'),'shop html');FishEconomy.save();return {cash:FishEconomy.account().cash,kelps:world.kelps.map(k=>({key:k.key,hp:k.hp,type:k.reefType}))};})()`);
 const restored=makeContext();await run(restored,'FishEconomy.start()');const snapshot=run(restored,'({cash:FishEconomy.account().cash,kelps:world.kelps.map(k=>({key:k.key,hp:k.hp,type:k.reefType}))})');assert.deepStrictEqual(JSON.parse(JSON.stringify(snapshot)),JSON.parse(JSON.stringify(result)));
 run(restored,`(()=>{const cash=FishEconomy.account().cash;FishEconomy.spend(cash,'test');const n=world.kelps.length;if(Reef.plant('hard')||world.kelps.length!==n)throw Error('insufficient cash');FishEconomy.resetGame(true);if(world.kelps.length!==4||world.kelps.filter(k=>k.surface).length!==1||world.kelps.some(k=>!Reef.isPlant(k)))throw Error('starter plants');})()`);
 const sb=makeContext('?mode=sandbox');run(sb,`(()=>{loadBalancedPreset();if(world.kelps.length<6)throw Error('sandbox starter diversity');const n=world.kelps.length;if(!Reef.plant('glow')||world.kelps.length!==n+1)throw Error('sandbox free');world.kelps=[];setBgTheme('201014');if(world.kelps.length)throw Error('map no free regrowth');})()`);
 const live=makeContext('?live=1');run(live,`(()=>{world.live={active:true};clearTank();world.timeSec=10;if(!Reef.liveCommand('!rong')||Reef.liveCommand('!sanho'))throw Error('live global cooldown');world.timeSec=13.1;if(!Reef.liveCommand('!sanho'))throw Error('live coral');world.timeSec=16.2;if(!Reef.liveCommand('!haiquy'))throw Error('live anemone');while(world.kelps.length<Reef.CAP&&Reef.plant('soft')){}if(world.kelps.length>Reef.CAP||world.kelps.length===Reef.CAP&&Reef.plant('soft'))throw Error('cap');})()`);
 const liveBridge=makeContext('?live=1');liveBridge.setTimeout=()=>0;vm.runInContext(fs.readFileSync(root+'live.js','utf8'),liveBridge,{filename:'live.js'});run(liveBridge,`(()=>{liveState.active=true;clearTank();world.timeSec=20;const n=world.kelps.length;handleTikTokEvent({event:'chat',data:{nickname:'A',comment:'!rong'}});if(world.kelps.length!==n+1)throw Error('actual chat bridge');world.timeSec=24;handleTikTokEvent({event:'chat',data:{nickname:'A',comment:'!sanho'}});if(world.kelps.length!==n+1)throw Error('viewer cooldown');handleTikTokEvent({event:'chat',data:{nickname:'B',comment:'!sanho'}});if(world.kelps.length!==n+2)throw Error('second viewer');})()`);
 run(restored,`(()=>{for(let i=0;i<180;i++){world.timeSec+=.033;updateEnvironment(.033);updateFishAI(.033);updateNursery(.033);updateEvents(.033);FishEconomy.tick();}if(!world.kelps.every(k=>Reef.valid(k))||!world.fishes.every(f=>[f.hp,f.x,f.y].every(Number.isFinite)))throw Error('integrated sim');})()`);
 console.log('Reef PASS: legacy, purchase, graze, growth stages, permanent loss, nursery, shelter, map migration, raid damage, pollution, save/reload, reset, sandbox, live cooldown, cap, shop HTML');
})().catch(e=>{console.error(e);process.exitCode=1});
