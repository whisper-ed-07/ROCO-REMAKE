const assert = require('node:assert/strict');
const path = require('node:path');
const { loadEngine } = require('./lib/harness');

const { api } = loadEngine(path.join(__dirname, '..', 'ROCO REMAKE.html'));
const attackers = [
  'normal', 'fire', 'water', 'electric', 'grass', 'ice', 'fighting', 'poison', 'earth', 'flying',
  'fairy', 'bug', 'rock', 'ghost', 'dragon', 'dark', 'steel', 'light', 'divine_fire', 'divine_grass', 'divine_water',
];

// 灰机 Wiki《属性相克表》的全属性相克关系。行是防守方，列是攻击方。
// https://rocokingdom.huijiwiki.com/wiki/属性相克表
const defenseRows = {
  normal: '......2...........222',
  fire: '..2.½½..2..½2...½.222',
  water: '.½.22½..........½.222',
  electric: '...½....2½......½.222',
  grass: '.2½½½2.2½2.2......222',
  ice: '.2...½2.....2...2.222',
  fighting: '.........22½½..½..222',
  poison: '....½.½½2.2½......222',
  earth: '..2.22.½....½.....222',
  flying: '...2½2½....½2.....222',
  fairy: '......½...½2.2.2..222',
  bug: '.2..½.½.½2..2.....222',
  rock: '½½2.2.2½2½......2.222',
  ghost: '.......½...½.2.2..222',
  dragon: '.½½½½2........2...222',
  dark: '......2....2.½.½..222',
  steel: '½2..½½2.2½½½½½½½½.222',
  light: '..................222',
  divine_fire: '....½½.....½....½..½2',
  divine_grass: '..½½½...½.........2.½',
  divine_water: '.½...½..........½.½2.',
};

const multiplier = { '.': 1, '½': 0.5, '2': 2 };
const configured = Object.keys(api.ELEMENTS).filter(key => !key.startsWith('_'));
assert.deepEqual([...configured].sort(), [...attackers].sort());
assert.deepEqual(Object.keys(defenseRows), attackers);
assert.equal(api.ELEMENTS.fairy.name, '萌');
for (const [defender, row] of Object.entries(defenseRows)) {
  assert.equal(row.length, attackers.length, defender);
  attackers.forEach((attacker, index) => {
    assert.equal(api.getEffectiveness(attacker, defender), multiplier[row[index]], `${attacker} → ${defender}`);
  });
}
for (const attacker of attackers) assert.equal(api.getEffectiveness(attacker, null), 1);
assert.equal(api.getEffectiveness('fire', { element: 'grass', secondaryElement: 'ice' }), 3);
assert.equal(api.getEffectiveness('grass', { element: 'fire', secondaryElement: 'flying' }), 1 / 3);
assert.equal(api.getEffectiveness('fire', { element: 'water', secondaryElement: 'ice' }), 1);
assert.equal(api.getEffectiveness('ice', { element: 'flying', secondaryElement: 'ice' }), 1);
assert.equal(api.getEffectiveness('divine_fire', { element: 'grass', secondaryElement: 'ice' }), 2);
assert.equal(api.getEffectiveness('divine_fire', { element: null, secondaryElement: 'ice' }), 1);
console.log('PASS 灰机全属性相克表 441 组、双属性及无属系');
