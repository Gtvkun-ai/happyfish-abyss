const vm = require('vm'), fs = require('fs'), assert = require('assert');
const noop = () => {};
const c = vm.createContext({console, document:{getElementById:()=>null}, WATER_TOP:92, SAND_H:22,
  clamp:(x,lo,hi)=>Math.max(lo,Math.min(hi,x)), hasTrait:()=>false, addPopup:noop, soundEffect:noop, addLog:noop,
  world:{w:2600,h:1460,dayCount:4, timeSec:0,o2:90,nh3:0,fishes:[],kelps:[],terrainSites:[],shockwaves:[],particles:[],shake:0},
  killFish:f=>{c.world.fishes=c.world.fishes.filter(x=>x!==f)}});
c.window=c;
vm.runInContext(fs.readFileSync(require('path').join(__dirname,'../events.js'),'utf8'),c);
vm.runInContext(`
const assertTest = (v,m) => {if(!v)throw Error(m)};
const fish = (x,y,extra={})=>({x,y,hp:100,maxHp:100,vx:0,vy:0,stamina:100,...extra});
eventState.active='lightning_storm';
let seed=12345; Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
world.fishes=[fish(1000,400)];
let counts={aimed:0,scatter:0,atmospheric:0}, waves=10000;
for(let i=0;i<waves;i++){eventState.boltWarnings=[];pickLightningTargets({x:1300},1416);for(const w of eventState.boltWarnings)counts[w.atmospheric?'atmospheric':w.isTargeted?'aimed':'scatter']++;}
const n=Object.values(counts).reduce((a,b)=>a+b,0);
assertTest(Math.abs(counts.aimed/n-.55)<.025,'aim distribution');assertTest(Math.abs(counts.scatter/n-.25)<.025,'scatter distribution');assertTest(Math.abs(counts.atmospheric/n-.20)<.025,'miss distribution');assertTest(Math.abs(n/waves-1.28)<.025,'second bolt probability');
Math.random=()=>.99;
const hit=fish(1000,400), outside=fish(1090,400), deep=fish(1000,700), shelter=fish(1000,400,{hiddenInCave:true});world.fishes=[hit,outside,deep,shelter];
const o2=world.o2;spawnLightningBolt(1000,1416,450,true);assertTest(world.fishes.every(f=>f.hp===100&&f.stamina===100)&&world.o2===o2,'atmospheric harmless');
assertTest(spawnLightningBolt(1000,1416,450)===1,'local collision');assertTest(hit.hp<100&&hit.hp>70&&hit.shockStun===.45,'hit damage');assertTest(outside.hp===100&&deep.hp===100&&shelter.hp===100,'outside, depth, shelter safe');
const moving=fish(1000,400);world.fishes=[moving];queueLightningStrike(1000,450,1416);moving.x=1200;const w=eventState.boltWarnings.pop();assertTest(spawnLightningBolt(w.x,1416,w.yEnd,w.atmospheric)===0&&moving.hp===100,'move out of fixed warning');
Math.random=()=>0;const src=fish(1000,400),c1=fish(1100,400),c2=fish(1110,400);world.fishes=[src,c1,c2];assertTest(spawnLightningBolt(1000,1416,450)===2&&c1.hp<100&&c2.hp===100,'chain capped one');
function simulate(hz){const f=fish(1000,400);world.fishes=[f];for(let i=0;i<hz*5;i++)damageFishFromEvent(f,.5/hz,{continuous:true});return f.hp;}
assertTest(Math.abs(simulate(30)-simulate(60))<1e-8,'continuous damage independent of FPS');
const f=fish(1000,400,{hp:24.01});world.fishes=[f];damageFishFromEvent(f,.1,{continuous:true,hpFloor:24});assertTest(f.hp===24,'safe HP floor');
assertTest(Object.keys(DISASTER_THREATS).length===8,'all modern disasters rated');
console.log('Disaster balance PASS',counts,'total strikes',n,'HP after 5s',simulate(60));
`,c);
vm.runInContext(`
window.FishEconomy={active:()=>true,defeat:()=>{},upgradeLevel:()=>0};
world.pellets=[];world.terrainSites=[];world.kelps=[];world.temp=23;
function retreatTrial(ratio, initialMax=100, actorMax=100, shelter=0) {
  eventState.active='boss_shark';eventState.bossDmgMul=1;
  const actor={name:'Shark',hp:ratio*initialMax,maxHp:actorMax,x:1000,y:400};
  eventState.actors=[actor];eventState.raidInitialMaxHp=initialMax;
  world.o2=86;world.nh3=8;world.fishes=Array.from({length:50},(_,i)=>({uid:i+1,x:1000,y:400,p:{vi:'Fish'},maxHp:100,hp:100,stamina:100,hiddenInCave:i<shelter}));
  applyBossEscapeConsequence('boss_shark',actor);
  return {survivors:world.fishes.length, o2:world.o2, sheltered:world.fishes.filter(f=>f.hiddenInCave&&f.hp===100).length};
}
const near=retreatTrial(.01), half=retreatTrial(.5), full=retreatTrial(1), sheltered=retreatTrial(.01,100,100,20);
if(near.survivors!==46||half.survivors!==28||full.survivors>10||sheltered.sheltered!==20)throw Error('retreat scaling or shelter '+JSON.stringify({near,half,full,sheltered}));
if(!(near.o2>half.o2&&half.o2>full.o2))throw Error('retreat oxygen scaling');
const multi=retreatTrial(1/3,300,100);if(multi.survivors!==34)throw Error('aggregate original boss HP '+JSON.stringify(multi));
console.log('Retreat balance PASS',near,half,full,sheltered,multi);
`,c);
vm.runInContext(fs.readFileSync(require('path').join(__dirname,'../events_fun.js'),'utf8'),c);
vm.runInContext(`
world.cam={x:1300};world.fishes=[];world.kelps=[{x:140,hp:100,maxHp:100}];
eventState.active='reef_crab'; Math.random=()=>0;
FunEvents.onTrigger('reef_crab',1300,1416);
const crab=FunEvents._state().crab; crab.x=140;
for(let i=0;i<150;i++)FunEvents.update(1/30,1416);
if(crab.snips!==3 || world.kelps[0].hp!==58)throw Error('reef pressure '+crab.snips+' '+world.kelps[0].hp);
console.log('Crab balance PASS: 3 bites in 5s, reef HP 58');
`,c);
