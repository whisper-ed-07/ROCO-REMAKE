const assert = require('node:assert/strict');
const path = require('node:path');
const { loadEngine } = require('./lib/harness');

const { api, sandbox } = loadEngine(path.join(__dirname, '..', 'ROCO REMAKE.html'));
const { gameState } = api;
const pet = (element, poisoned = false) => ({ element, poisoned });

const weatherDamage = {
  sunny: { fire: 1.5, divine_fire: 1.35, water: 0.5, divine_water: 0.65 },
  rainy: { fire: 0.6, divine_fire: 0.8, water: 1.4, divine_water: 1.2 },
  hailstorm: { ice: 1.5 },
  thunderstorm: { electric: 1.35 },
  holy_light: { light: 2 },
  blood_moon: { dark: 1.35 },
  meteor: { rock: 1.5 }
};
for (const [weather, expected] of Object.entries(weatherDamage)) {
  gameState.weather = weather;
  for (const [element, multiplier] of Object.entries(expected)) {
    assert.equal(sandbox.getWeatherDamageMod(element, 'normal'), multiplier, `${weather} ${element}`);
  }
  assert.equal(sandbox.getWeatherDamageMod('divine_grass', 'normal'), 1);
}
const active = new api.BattlePet({ id: 'test', name: 'test', element: 'normal', level: 100, skillIds: [],
  baseStats: { hp: 200, atk: 100, def: 100, spatk: 100, spdef: 100, spd: 100 } });
const initialHp = active.hp;
Object.assign(gameState, { weather: 'hailstorm', weatherTurns: 3, playerActive: active });
sandbox.processWeather();
assert.equal(active.hp, initialHp);
Object.assign(gameState, { weather: 'sandstorm', weatherTurns: 3 });
for (const [primary, secondary] of [['earth', 'normal'], ['normal', 'earth']]) {
  active.element = primary;
  active.secondaryElement = secondary;
  sandbox.processWeather();
  assert.equal(active.hp, initialHp);
}
active.element = 'normal';
active.secondaryElement = null;
sandbox.processWeather();
assert.equal(active.hp, initialHp - Math.floor(active.maxHp / 16));
gameState.weather = null;
assert.equal(sandbox.getWeatherDamageMod('fire', 'normal'), 1);

for (const [weather, field, attacker, defender, category, element, effectiveness, expected] of [
  ['holy_light', null, pet('fire'), pet('light'), 'physical', 'fire', 1, 0.5],
  ['holy_light', null, pet('fire'), pet('light'), 'physical', 'divine_fire', 2, 1],
  ['meteor', null, pet('fire'), pet('rock'), 'physical', 'fire', 0.5, 0.5],
  ['meteor', null, pet('fire'), pet('rock'), 'special', 'fire', 0.5, 1],
  [null, 'dark_city', pet('fire'), pet('dark'), 'special', 'fire', 1, 0.75],
  [null, 'transcendence', pet('fire'), pet('fighting'), 'physical', 'fire', 1, 0.75],
  [null, 'maze', pet('fire'), pet('bug'), 'special', 'fire', 2, 0.5],
  [null, 'maze', pet('fire'), pet('bug'), 'physical', 'fire', 2, 1],
  [null, 'iron_wall', pet('fire'), pet('steel'), 'special', 'fire', 2, 0.5],
  [null, 'iron_wall', pet('fire'), pet('steel'), 'special', 'water', 1, 1],
  [null, 'fragrance', pet('fire'), pet('grass'), 'special', 'fire', 2, 0.5],
  [null, 'fragrance', pet('fire'), pet('divine_grass'), 'special', 'fire', 1, 0.65],
  [null, 'miasma', pet('poison'), pet('fire', true), 'physical', 'normal', 1, 1.35],
  [null, 'miasma', pet('poison'), pet('fire'), 'physical', 'normal', 1, 1],
  [null, 'miasma', pet('normal'), pet('fire', true), 'physical', 'poison', 1, 1]
]) {
  Object.assign(gameState, { weather, field });
  assert.equal(sandbox.getArenaPowerDamageMod(attacker, defender, category, element, effectiveness), expected, `${weather || field} ${defender.element}`);
}

Object.assign(gameState, { weather: 'nebula', field: null });
for (const [attacker, defender, expected] of [
  ['fire', 'grass', 0.5], ['fire', 'water', 2], ['fire', 'normal', 1], ['electric', 'earth', 1],
  ['fire', { element: 'grass', secondaryElement: 'bug' }, 1 / 3],
  ['grass', { element: 'fire', secondaryElement: 'flying' }, 3],
  ['divine_fire', 'grass', 2], ['fire', 'divine_water', 0.5], ['divine_water', 'divine_fire', 2]
]) {
  assert.equal(sandbox.getArenaEffectiveness(attacker, defender), expected, `${attacker} ${defender}`);
}
Object.assign(gameState, { weather: null, field: 'paradise' });
assert.equal(sandbox.getArenaEffectiveness('fairy', 'steel'), 1);
assert.equal(sandbox.getArenaEffectiveness('fairy', 'fighting'), 2);
assert.equal(sandbox.getArenaEffectiveness('dragon', 'fairy'), 1);
assert.equal(sandbox.getArenaHealingModifier(pet('fairy'), 0.3), 1.25);
assert.equal(sandbox.getArenaHealingModifier(pet('normal'), 0.3), 0.3);
gameState.field = 'miasma';
assert.equal(sandbox.getArenaHealingModifier(pet('normal'), 0.8), 0.4);
assert.equal(sandbox.getArenaHealingModifier(pet('poison'), 0.8), 0.8);
gameState.field = 'fertile_soil';
for (const stat of ['def', 'spdef']) assert.equal(sandbox.getArenaStatMultiplier(pet('earth'), stat), 1.3);
for (const element of ['water', 'grass', 'ice']) assert.equal(sandbox.getArenaStatMultiplier(pet(element), 'spd'), 0.7);
assert.equal(sandbox.getArenaStatMultiplier(pet('divine_water'), 'spd'), 1);
gameState.field = 'iron_wall';
assert.equal(sandbox.getArenaStatMultiplier(pet('steel'), 'spd'), 0.5);
assert.equal(sandbox.getArenaStatMultiplier(pet('steel'), 'def'), 1);
for (const [element, secondaryElement] of [['steel', 'water'], ['water', 'steel']]) {
  const steel = { element, secondaryElement };
  assert.equal(sandbox.getArenaStatMultiplier(steel, 'spd'), 0.5);
  assert.equal(sandbox.getArenaPowerDamageMod(pet('fire'), steel, 'special', 'fire', 2), 0.5);
}
for (const [element, secondaryElement] of [['divine_water', 'grass'], ['grass', 'divine_water']]) {
  const defender = { element, secondaryElement };
  Object.assign(gameState, { weather: 'nebula', field: null });
  assert.equal(sandbox.getArenaEffectiveness('fire', defender), sandbox.getEffectiveness('fire', defender));
}

const user = pet('normal');
const electric = { element: 'electric', accuracy: 90 };
Object.assign(gameState, { weather: 'sunny', field: null });
assert.equal(sandbox.getArenaAccuracy(user, electric), 85);
assert.equal(sandbox.getArenaAccuracy(user, { ...electric, semiSure: true }), 90);
assert.equal(sandbox.getArenaAccuracy(user, { ...electric, sureHit: true }), 90);
assert.equal(sandbox.getArenaAccuracy(user, { ...electric, accuracy: 100 }), 100);
assert.equal(sandbox.getArenaAccuracy(user, { ...electric, accuracy: 2 }), 0);
assert.equal(sandbox.getArenaAccuracy(user, { ...electric, element: 'fire' }), 90);
gameState.weather = 'rainy';
assert.equal(sandbox.getArenaAccuracy(user, electric), 95);
assert.equal(sandbox.getArenaAccuracy(user, { ...electric, accuracy: 98 }), 100);
Object.assign(gameState, { turnCount: 1, forceSkillElement: 'electric', forceSkillElementTurns: 2 });
assert.equal(sandbox.getArenaAccuracy(user, { ...electric, element: 'fire' }), 95);

gameState.weather = 'gale';
const flying = pet('flying');
const ctx = { sourceSkillOwner: flying, skillAction: { user: flying, backhand: false } };
assert.equal(sandbox.getGaleOrderPreference(flying, user), 1);
assert.equal(sandbox.getGaleOrderPreference(user, flying), -1);
assert.equal(sandbox.getGaleOrderPreference(flying, pet('flying')), 0);
assert.equal(sandbox.getGaleDamageMultiplier(flying, ctx), 1.15);
assert.equal(sandbox.getGaleDamageMultiplier(flying, { ...ctx, sourceSkillOwner: undefined }), 1);
assert.equal(sandbox.getGaleDamageMultiplier(flying, { ...ctx, skillAction: undefined }), 1);
assert.equal(sandbox.getGaleDamageMultiplier(flying, { ...ctx, skillAction: { user: flying, backhand: true } }), 1);
assert.equal(sandbox.getGaleDamageMultiplier(flying), 1);
gameState.weather = null;
assert.equal(sandbox.getGaleOrderPreference(flying, user), 0);
assert.equal(sandbox.getGaleDamageMultiplier(flying, ctx), 1);

console.log('PASS 天气和环境公共倍率、作用对象及先手条件');
