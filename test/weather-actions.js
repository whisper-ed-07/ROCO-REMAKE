const assert = require('node:assert/strict');
const path = require('node:path');
const { loadEngine } = require('./lib/harness');

const html = path.join(__dirname, '..', 'ROCO REMAKE.html');
function fight(weather, playerOptions, aiOptions, random = 0.88, field = null) {
  const { api, sandbox } = loadEngine(html, { seed: 55 });
  sandbox.Math.random = () => random;
  for (const hook of ['renderBattle', 'renderBattleActions', 'updateBattleUI', 'spawnFloatText', 'showScreen']) {
    sandbox[hook] = () => {};
  }
  const moves = [];
  function makePet(name, { element = 'normal', secondaryElement, speed = 100, skillElement = 'normal', priority = 8,
    accuracy = 100, category = 'status', pp = 3, onUse, immunity, missingHp = 0, powerImmune = false,
    dmgMod = 1, bloodlinePet, builtSkill } = {}) {
    const pet = new api.BattlePet({
      id: name, name, element, secondaryElement, level: 100, skillIds: [], bloodline: api.findPet(bloodlinePet)?.bloodline,
      baseStats: { hp: 200, atk: 100, def: 100, spatk: 100, spdef: 100, spd: speed }
    });
    pet.hp -= missingHp;
    pet.dmgMod = dmgMod;
    if (powerImmune) pet.powerDamageImmuneThroughTurn = 2;
    pet.skills = [{ id: name, name, category, element: skillElement, power: category === 'status' ? 0 : 50, priority, accuracy,
      pp, maxPp: 3, onUse: (...args) => { moves.push(name); onUse?.(...args); } }, { id: 'reserve', name: 'reserve', pp: 3, maxPp: 3 }];
    if (builtSkill) pet.skills[0] = { ...api.findSkill(builtSkill) };
    if (immunity) sandbox.grantStatusImmunity(pet, '测试防控', Infinity, { statuses: [immunity] });
    return pet;
  }
  const player = makePet('player', playerOptions);
  const opponent = makePet('opponent', aiOptions);
  const reserve = aiOptions?.hasReserve ? makePet('reserve') : null;
  Object.assign(api.gameState, {
    playerActive: player, aiActive: opponent, playerParty: [player], aiParty: reserve ? [opponent, reserve] : [opponent],
    battleOver: false, weather, weatherTurns: 2, field, fieldTurns: 2, pendingPlayerSkill: 0, pendingAISkill: 0,
    skipPlayerAction: false, messages: []
  });
  sandbox.resolveTurn();
  return { moves, player, opponent, activeOpponent: api.gameState.aiActive,
    messages: api.gameState.messages.map(message => message.text).join('\n') };
}

const flying = { element: 'flying', speed: 40 };
const fast = { speed: 150 };
const gale = fight('gale', flying, fast);
assert.deepEqual(gale.moves, ['player', 'opponent']);
assert.match(gale.messages, /疾风中同先手值时翼系宠物优先/);
assert.deepEqual(fight('gale', fast, flying).moves, ['opponent', 'player']);
assert.deepEqual(fight('gale', flying, { ...fast, priority: 9 }).moves, ['opponent', 'player']);
assert.deepEqual(fight('gale', flying, { ...fast, element: 'flying' }).moves, ['opponent', 'player']);
assert.deepEqual(fight('gale', { ...flying, element: 'normal', secondaryElement: 'flying' }, fast).moves, ['player', 'opponent']);
assert.deepEqual(fight(null, flying, fast).moves, ['opponent', 'player']);

const electric = { skillElement: 'electric', accuracy: 90 };
const sunny = fight('sunny', electric, fast);
assert.deepEqual(sunny.moves, ['opponent']);
assert.match(sunny.messages, /player.*未命中/);
assert.equal(sunny.player.skills[0].pp, 2);
assert.deepEqual(fight('sunny', { ...electric, skillElement: 'normal' }, fast).moves, ['opponent', 'player']);
assert.deepEqual(fight('sunny', { ...electric, accuracy: 100 }, fast).moves, ['opponent', 'player']);
assert.deepEqual(fight('sunny', { ...electric, accuracy: 3 }, fast, 0).moves, ['opponent']);
assert.deepEqual(fight(null, electric, fast, 0.92).moves, ['opponent']);
assert.deepEqual(fight('rainy', electric, fast, 0.92).moves, ['opponent', 'player']);

const stages = ['atkStage', 'defStage', 'spatkStage', 'spdefStage', 'spdStage', 'accuracyStage', 'evasionStage'];
function setStages(pet) {
  for (const [index, stage] of stages.entries()) pet[stage] = index % 2 ? -2 : 2;
}
for (const light of [{ element: 'light' }, { secondaryElement: 'light' }]) {
  const { player, opponent } = fight('dawn', { onUse: setStages }, { ...light, onUse: setStages });
  assert.deepEqual(stages.map(stage => player[stage]), [0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(stages.map(stage => opponent[stage]), [2, -2, 2, -2, 2, -2, 2]);
}
for (const immune of [{ element: 'electric' }, { secondaryElement: 'electric' }, { immunity: 'paralyze' }]) {
  const { player, opponent, moves } = fight('thunderstorm', { pp: 2 }, { ...immune, pp: 2 });
  assert.deepEqual(moves, ['player', 'opponent']);
  assert.deepEqual(player.skills.map(skill => skill.pp), [0, 2]);
  assert.deepEqual(opponent.skills.map(skill => skill.pp), [1, 3]);
}

const attack = { category: 'physical', onUse: (user, target, ctx) => {
  ctx.doDamage(user, target, 50, 'physical', 'normal');
  ctx.doDamage(user, target, 60, 'physical', 'normal');
} };
for (const [target, multiplier] of [[{}, 0.2], [{ element: 'divine_fire' }, 0.15], [{ secondaryElement: 'divine_fire' }, 0.15]]) {
  const baseline = fight(null, attack, target).opponent;
  const warzone = fight(null, attack, target, 0.88, 'warzone');
  const expected = Math.floor((baseline.maxHp - baseline.hp) * multiplier);
  assert.equal(warzone.opponent.hp, baseline.hp - expected);
  assert.equal((warzone.messages.match(/【风林火山】/g) || []).length, 1);
}
assert.doesNotMatch(fight(null, { ...attack, accuracy: 20 }, fast, 0.88, 'warzone').messages, /【风林火山】/);
const immuneTarget = { missingHp: 100, powerImmune: true };
assert.match(fight(null, attack, immuneTarget, 0.88, 'warzone').messages, /【风林火山】追加固伤，基础值 20 点/);
const enemyStatus = { onUse: (user, target, ctx) => ctx.modifyStat(target, 'def', -1) };
assert.match(fight(null, enemyStatus, { missingHp: 100 }, 0.88, 'warzone').messages, /【风林火山】追加固伤，基础值 20 点/);
const selfStatus = { onUse: (user, target, ctx) => ctx.modifyStat(user, 'def', 1) };
assert.doesNotMatch(fight(null, selfStatus, { missingHp: 100 }, 0.88, 'warzone').messages, /【风林火山】/);
const scaledWarzone = fight(null, { ...enemyStatus, dmgMod: 1.5 }, { missingHp: 100, bloodlinePet: 'pet_qy' }, 0.88, 'warzone');
assert.equal(scaledWarzone.opponent.passiveDamageReduction, 20);
assert.equal(scaledWarzone.opponent.hp, scaledWarzone.opponent.maxHp - 100 - 24);
const eject = { onUse: (user, target, ctx) => {
  const incoming = ctx.forceSwitchPet(target);
  if (incoming) ctx.applyStatus(incoming, 'sleep');
} };
const switched = fight(null, eject, { missingHp: 100, hasReserve: true }, 0.88, 'warzone');
assert.equal(switched.activeOpponent.name, 'reserve');
assert.equal(switched.opponent.hp, switched.opponent.maxHp - 120);
assert.equal(switched.activeOpponent.hp, switched.activeOpponent.maxHp);
assert.equal(switched.activeOpponent.status, 'sleep');
assert.match(switched.messages, /【风林火山】[^\n]*\n[^\n]*损失 20 点精力[^\n]*\n[^\n]*被迫换下/);
assert.equal((switched.messages.match(/【风林火山】/g) || []).length, 1);
const finishing = fight(null, eject, { missingHp: switched.opponent.maxHp - 10, hasReserve: true }, 0.88, 'warzone');
assert.equal(finishing.opponent.hp, 0);
assert.equal(finishing.activeOpponent.name, 'reserve');
assert.equal(finishing.activeOpponent.status, null);
assert.doesNotMatch(finishing.messages, /被迫换下/);

const dimo = { element: 'light', bloodlinePet: 'pet_jydm', builtSkill: 'sk_jydm_2' };
for (const missingHp of [0, 100]) {
  const target = { missingHp, accuracy: 80 };
  const normal = fight(null, dimo, target);
  const inWarzone = fight(null, dimo, target, 0.88, 'warzone');
  const expected = Math.floor((normal.opponent.maxHp - normal.opponent.hp) * 0.2);
  assert.ok(expected > 0);
  assert.equal(inWarzone.opponent.hp, normal.opponent.hp - expected);
  assert.match(inWarzone.messages, /「化念作刃」击中，损失 \d+ 点精力[^\n]*\n[^\n]*【风林火山】/);
  assert.match(inWarzone.messages, /以「化念作刃」闪避/);
  assert.equal((inWarzone.messages.match(/【风林火山】/g) || []).length, 1);
}

console.log('PASS 疾风排序、天气命中与扣 PP、曙光清除强化、风林火山附伤');
