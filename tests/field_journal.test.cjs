const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../ecosystem.js'),'utf8');
function setup(saved){
  const nodes=new Map();
  const get=id=>{if(!nodes.has(id))nodes.set(id,{showModal(){this.open=true;}});return nodes.get(id);};
  const context=vm.createContext({document:{getElementById:get},world:{dayCount:1,dayFloat:.5,timeSec:11,fishes:[],ecosystem:saved},esc:s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;')});
  context.window=context;
  vm.runInContext(src,context);
  return {e:context.Ecosystem,w:context.world,get,c:context};
}
test('first observations survive journal rollover and serialization',()=>{
  const {e,w,get}=setup();
  e.recordExternal('bond','Rễ và Đốm kết bạn.');
  w.dayCount=2;
  e.recordExternal('bond','Not the first.');
  for(let i=0;i<150;i++)e.recordExternal('loss','Another note '+i);
  assert.equal(w.ecosystem.journal.length,140);
  assert.equal(w.ecosystem.fieldNotes.bond.day,1);
  const restored=setup(JSON.parse(JSON.stringify(w.ecosystem)));
  assert.equal(restored.e.valid(restored.w.ecosystem,[]),true);
  restored.e.open();
  assert.match(restored.get('ecosystemFieldNotes').innerHTML,/1\/4.*Rễ và Đốm kết bạn\./s);
  assert.doesNotMatch(get('ecosystemJournal').innerHTML||'',/Rễ và Đốm/);
});
test('older saves migrate existing milestones without a schema/version bump',()=>{
  const {e,w,get}=setup({journal:[{day:2,time:0,at:123,kind:'birth',text:'Cá nở · F1 · dòng #4.'}],lines:{4:{label:'Cá',max:3}},communities:{}});
  assert.equal(e.valid(w.ecosystem,[]),true);
  e.open();
  assert.match(get('ecosystemFieldNotes').innerHTML,/2\/4/);
  assert.equal(w.ecosystem.fieldNotes.generation.day,null);
  const beforeOpen=setup({journal:[{day:1,time:0,at:10,kind:'bond',text:'Original bond'}],lines:{},communities:{}});
  beforeOpen.w.dayCount=4;
  beforeOpen.e.recordExternal('bond','New bond');
  assert.equal(beforeOpen.w.ecosystem.fieldNotes.bond.text,'Original bond');
  assert.equal(e.valid(w.ecosystem,[]),true);
  w.ecosystem.fieldNotes.random={day:1,text:'Invalid'};
  assert.equal(e.valid(w.ecosystem,[]),false);
});
test('visit/live do not pin milestones',()=>{
  const {e,w,c}=setup();
  c.FishEconomy={isVisiting:()=>true};
  e.recordExternal('community','A community');
  e.open();
  assert.equal(w.ecosystem.fieldNotes,undefined);
  c.FishEconomy.isVisiting=()=>false;
  w.live={active:true};
  e.recordExternal('bond','A bond');
  assert.equal(w.ecosystem.fieldNotes,undefined);
});
