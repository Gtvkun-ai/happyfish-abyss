const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const src = fs.readFileSync(require('node:path').resolve(__dirname, '../events.js'), 'utf8');
const code = src.slice(src.indexOf('function applyBossEscapeConsequence('), src.indexOf('// Balance: a warning'));
function run({day = 1, survival = true, o2 = 60, key = 'boss_shark', sealed = false} = {}) {
  const fishes = Array.from({length: 7}, (_, i) => ({hp: i === 0 ? 6 : 25, maxHp: 100, p: {vi: 'Cá'}}));
  const world = {dayCount:day, fishes, pellets:[1,2,3,4], o2, nh3:0, temp:20, kelps:[]};
  const actor = {hp:100, maxHp:100, chestPhase:sealed ? 'sealed' : null};
  let defeats = 0;
  const context = {
    world, actor, key, eventState:{actors:[actor]}, WORLD_EVENT_DEFS:{},
    window:{FishEconomy:{active:()=>survival, defeat:()=>defeats++}},
    clamp:(n,min,max)=>Math.min(max,Math.max(min,n)),
    addPopup(){}, addLog(){}, soundEffect(){},
    damageFishFromEvent(f, raw, opts){
      f.hp -= Math.min(raw, Math.max(0, f.hp - (opts.hpFloor ?? 0)));
      if (opts.bleed) f.eventBleed = opts.bleed;
      if (f.hp <= 0) world.fishes.splice(world.fishes.indexOf(f), 1);
    },
  };
  vm.runInNewContext(code + '\napplyBossEscapeConsequence(key, actor);', context);
  return {world, defeats};
}
test('first two Survival days: floor does not heal a weak fish, no execute/bleed, losses remain', () => {
  for (const day of [1, 2]) {
    const {world, defeats} = run({day});
    assert.equal(world.fishes.length, 7);
    assert.deepEqual(world.fishes.map(f=>f.hp), [6,20,20,20,20,20,20]);
    assert.equal(world.fishes.some(f=>f.eventBleed), false);
    assert.equal(world.o2, 44);
    assert.equal(world.nh3, 18);
    assert.equal(defeats, 1);
  }
});
test('later Survival and Sandbox keep their defeat consequences', () => {
  assert.ok(run({day:3}).world.fishes.length < 7);
  assert.ok(run({survival:false}).world.fishes.length < 7);
});
test('starter plague and naga do not add lethal DoTs during retreat', () => {
  for (const key of ['mushroom_plague', 'boss_naga']) {
    assert.equal(run({key}).world.fishes.some(f=>f.ichTimer || f.venomTimer), false);
  }
});
test('a sunken chest penalizes food but does not increase depleted oxygen', () => {
  for (const [o2, expectO2] of [[4,4], [14,10], [30,18]]) {
    const {world} = run({o2, key:'treasure_mimic', sealed:true});
    assert.equal(world.o2, expectO2);
    assert.equal(world.pellets.length, 2);
  }
});
