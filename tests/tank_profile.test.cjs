'use strict';
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const source=readFileSync(resolve(__dirname,'../tank_profile.js'),'utf8');
function setup(fishes=[]){
  const SPECIES={1014613:{profile:{vi:'Cá Mũ'}}};
  const c={world:{fishes},SPECIES};
  c.window=c;
  vm.runInNewContext(source,c);
  return c.TankProfile;
}
test('old tanks and unknown icon IDs use an empty profile',()=>{
  const p=setup();
  const old=p.read(undefined);
  assert.equal(old.avatar,0);
  assert.equal(old.fish,null);
  assert.equal(old.archived,false);
  assert.equal(p.read({avatar:999999,fish:{id:999999,uid:1}}).fish,null);
});
test('featured fish follows the living individual and keeps its memory after loss',()=>{
  const f={id:1014613,uid:5,hp:80,name:'Đốm',level:4,generation:3};
  const fishes=[f];
  const p=setup(fishes);
  const saved={avatar:1014613,fish:{...f,level:2}};
  assert.equal(p.read(saved).fish.level,4);
  assert.equal(p.read(saved).archived,false);
  fishes.pop();
  assert.equal(p.read(saved).fish.name,'Đốm');
  assert.equal(p.read(saved).archived,true);
});
