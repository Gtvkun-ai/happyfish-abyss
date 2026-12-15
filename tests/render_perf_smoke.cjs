/* Counts renderer work; this mock does not measure browser FPS or GPU time. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

let bones = 0, draws = 0, minimapPaints = 0;
const noop = () => {};
const canvas = {width:200,height:112,getContext:()=>ctx};
const gradient = {addColorStop:noop};
const ctx = new Proxy({
  createLinearGradient:()=>gradient,
  clearRect:()=>minimapPaints++
}, {get:(obj,key)=>obj[key] || noop});
const renderer = {
  begin:noop,end:noop,
  camera:{position:{}},
  drawSkeleton:()=>draws++
};
const createFish = (i,x) => ({
  x,y:600,uid:i,p:{group:'prey'},_hfWorldPoseDirty:true,
  skel:{updateWorldTransform:()=>bones++}
});
const fishes = Array.from({length:60},(_,i)=>createFish(i, i<12?450:1500));
const world = {
  w:2600,h:1460,vw:600,vh:360,cam:{x:450,y:600,zoom:1},
  fishes,terrain:[],kelps:[],caves:[],zenMode:false
};
const scope = vm.createContext({
  world, renderer, fishSize:()=>50, WATER_TOP:92,
  gl:{clear:noop,clearColor:noop},
  document:{getElementById:()=>canvas}
});
scope.window=scope;
vm.runInContext(fs.readFileSync(path.join(__dirname,'../render.js'),'utf8'),scope);
const run = code => vm.runInContext(code,scope);
run('updateRenderView(); renderSpineWebGL()');
assert.equal(bones,12,'one final pose each for 12 visible fish');
assert.equal(draws,12);
assert.ok(fishes[12]._hfWorldPoseDirty,'offscreen poses stay pending');
run('renderSpineWebGL()');
assert.equal(bones,12,'no repeated pose work without simulation');
assert.equal(draws,24);
run('world.cam.x=1500; updateRenderView(); renderSpineWebGL()');
assert.equal(bones,60,'panning toward fish applies latest pose before first draw');
assert.equal(draws,72);
assert.equal(fishes[12]._hfWorldPoseDirty,false);
assert.equal(run('renderIntersects(1200,600,0,0)'),true,'inclusive clip edge');

run('for(let i=0;i<120;i++) renderMinimap(i*1000/120)');
assert.ok(minimapPaints >= 13 && minimapPaints <= 15,'one second of 120Hz rendering paints minimap at most 15 times');
const visiblePaints = minimapPaints;
run('world.zenMode=true;renderMinimap(1200)');
assert.equal(minimapPaints,visiblePaints,'skip hidden minimap');
run('world.zenMode=false;renderMinimap(1201)');
assert.equal(minimapPaints,visiblePaints+1,'paint immediately when exiting zen');

console.log('Render work PASS: at 12/60 visible, 12 final Spine poses and 12 draws; refreshed after pan; minimap '+visiblePaints+'/120 callbacks. Mock counts, not FPS.');
