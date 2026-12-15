// Run with node test/switch-turn-regressions.js.
const assert = require('node:assert/strict');
const path = require('node:path');
const { test } = require('node:test');
const { loadEngine } = require('./lib/harness');
const { run } = require('../reviews/2026-11-25-random-team-battles/run');

const stages = ['atkStage', 'defStage', 'spatkStage', 'spdefStage', 'spdStage', 'accuracyStage', 'evasionStage'];
const changedStages = [1, -2, 3, -4, 5, -6, 1];
const readStages = pet => stages.map(stage => pet[stage]);
function applyStages(pet) {
  stages.forEach((stage, index) => { pet[stage] = changedStages[index]; });
  pet.spdMod = 0.75;
}
function assertStagesCleared(pet) {
  assert.deepEqual(readStages(pet), stages.map(() => 0));
  assert.equal(pet.spdMod, 0.75);
}

function slot(priority, onUse) {
  return { id: 'probe', name: 'probe', element: 'normal', category: 'status',
    power: 0, accuracy: 100, priority, pp: 5, maxPp: 5, onUse };
}

function setup({ priority, outgoingSpeed = 50, dream = false, hit = () => {} }) {
  const { api, sandbox, clock } = loadEngine(path.join(__dirname, '..', 'ROCO REMAKE.html'), { seed: 55 });
  const state = api.gameState;
  const events = [];
  sandbox.renderBattle = () => {};
  sandbox.updateBattleUI = () => {};
  sandbox.spawnFloatText = () => {};
  function pet(name, spd, move, bloodline) {
    const result = new api.BattlePet({ id: name, name, emoji: 'X', element: 'normal', level: 100,
      baseStats: { hp: 200, atk: 100, def: 100, spatk: 100, spdef: 100, spd }, skillIds: [], bloodline });
    result.skills = [move];
    return result;
  }
  const unused = slot(8, () => assert.fail('换宠回合不该使用招式'));
  const outgoing = pet('旧宠', outgoingSpeed, unused);
  const incoming = pet('新宠', 250, { ...unused }, { onEnter: () => events.push('新宠入场') });
  const enemy = pet('对手', 100, slot(priority, (user, target, ctx) => {
    events.push('对手命中' + target.name);
    hit(user, target, ctx);
  }));
  Object.assign(state, { screen: 'battle', playerActive: outgoing, playerParty: [outgoing, incoming],
    aiActive: enemy, aiParty: [enemy], waitingForSwitch: true, field: dream ? 'dream' : null,
    fieldTurns: dream ? 3 : 0 });
  function switchPet() {
    sandbox.playerSwitch(1);
    assert.equal(state.turnCount, 1);
    assert.equal(state.waitingForSwitch, false);
    assert.equal(outgoing.skills[0].pp, 5);
    assert.equal(incoming.skills[0].pp, 5);
    assert.equal(enemy.skills[0].pp, 4);
    assert.equal(state.isPlayerTurn, true);
    assert.equal(clock.pending(), 1, '应只保留下一回合的计时器');
    clock.advance(800);
    assert.equal(state.turnCount, 1);
  }
  return { sandbox, state, events, incoming, outgoing, switchPet };
}

for (const { name, options, expected } of [
  { name: '先手值 9 的招先打旧宠', options: { priority: 9 },
    expected: ['对手命中旧宠', '新宠入场'] },
  { name: '先手值 7 的招后打新宠', options: { priority: 7 },
    expected: ['新宠入场', '对手命中新宠'] },
  { name: '先手值 8 的平手比较旧宠速度', options: { priority: 8 },
    expected: ['对手命中旧宠', '新宠入场'] },
  { name: '旧宠速度更快时换宠优先', options: { priority: 8, outgoingSpeed: 150 },
    expected: ['新宠入场', '对手命中新宠'] },
  { name: '梦境反转换宠和招式的顺序', options: { priority: 9, dream: true },
    expected: ['新宠入场', '对手命中新宠'] },
]) {
  test(name, () => {
    const { state, events, incoming, switchPet } = setup(options);
    switchPet();
    assert.deepEqual(events, expected);
    assert.equal(state.playerActive, incoming);
  });
}

test('主动换下时清除全部七项强化，换回时不带回强化', () => {
  const { sandbox, state, outgoing, incoming, switchPet } = setup({ priority: 7 });
  applyStages(outgoing);
  switchPet();
  assertStagesCleared(outgoing);
  assert.equal(sandbox.executeSwitchAction({ user: incoming, incoming: outgoing }, 'player'), outgoing);
  assert.equal(state.playerActive, outgoing);
  assertStagesCleared(outgoing);
});

test('换宠前被击倒，待执行换宠取消，由濒死流程补位', () => {
  const { state, events, incoming, outgoing, switchPet } = setup({ priority: 9,
    hit: (user, target, ctx) => ctx.doFixedDamage(target, target.hp) });
  applyStages(outgoing);
  switchPet();
  assert.deepEqual(events, ['对手命中旧宠', '新宠入场']);
  assert.equal(outgoing.isFainted(), true);
  assertStagesCleared(outgoing);
  assert.equal(state.playerActive, incoming);
  assert.ok(state.messages.some(message => (message.text ?? message).includes('旧宠 倒下了')));
  assert.ok(!state.messages.some(message => (message.text ?? message).includes('回来吧')));
});

test('先手施加换宠锁，拦下已提交的 8 速换宠行动', () => {
  const { state, events, outgoing, switchPet } = setup({ priority: 9,
    hit: (user, target) => { target.switchLocked = true; } });
  switchPet();
  assert.deepEqual(events, ['对手命中旧宠']);
  assert.equal(state.playerActive, outgoing);
  assert.ok(state.messages.some(message => (message.text ?? message).includes('无法换宠')));
});

test('驱逐仅在完成换入和入场结算后同步通知界面', () => {
  const { sandbox, state, events, incoming, outgoing } = setup({ priority: 9 });
  const updates = [];
  sandbox.setBattlePresentation({
    activePetChanged(update) {
      assert.equal(state.playerActive, incoming);
      assert.deepEqual(events, ['新宠入场']);
      assert.equal(state.messages.at(-1).text, '换上 新宠！');
      updates.push(update);
    },
  });

  applyStages(outgoing);
  outgoing.immuneEject = true;
  assert.equal(sandbox.forceSwitchPet(outgoing), undefined);
  assert.deepEqual(readStages(outgoing), changedStages);
  assert.equal(updates.length, 0);
  outgoing.immuneEject = false;
  assert.equal(sandbox.forceSwitchPet(outgoing), incoming);
  assertStagesCleared(outgoing);
  assert.equal(updates.length, 1);
  assert.deepEqual({ ...updates[0] }, { side: 'player', previous: outgoing, incoming, reason: 'forced' });
});

test('没有界面时仍可结算换宠、伤害、PP 和战斗结果', () => {
  const { sandbox, state, incoming, outgoing, events } = setup({
    priority: 7,
    hit: (user, target, ctx) => ctx.doFixedDamage(target, 25, user),
  });
  sandbox.setBattlePresentation();
  Object.defineProperty(sandbox, 'document', {
    get() { assert.fail('战斗结算读取了 DOM'); },
  });
  state.battleMode = 'developer';

  sandbox.playerSwitch(1);
  assert.deepEqual(events, ['新宠入场', '对手命中新宠']);
  assert.equal(state.turnCount, 1);
  assert.equal(state.waitingForSwitch, false);
  assert.equal(state.playerActive, incoming);
  assert.equal(incoming.hp, incoming.maxHp - 25);
  assert.equal(state.aiActive.skills[0].pp, 4);
  assert.ok(state.messages.some(message => message.text.includes('【PP】')));

  outgoing.hp = incoming.hp = 0;
  assert.equal(sandbox.checkFaints(), true);
  assert.equal(state.battleOver, true);
  assert.equal(state.messages.at(-1).text, '战斗结束，对方胜利。');
});

function faintCascade(clockSide, reserveSides, bothDown = false) {
  const { api, sandbox } = loadEngine(path.join(__dirname, '..', 'ROCO REMAKE.html'), { seed: 55 });
  const state = api.gameState;
  const otherSide = clockSide === 'player' ? 'ai' : 'player';
  const build = (id, name) => Object.assign(new api.BattlePet(api.findPet(id)), { name });
  const clock = build('pet_bmhs', '神钟');
  const victim = build('pet_qingling', '清灵');
  const replacements = { player: build('pet_qy', '我方后备'), ai: build('pet_jydm', '对方后备') };
  clock.hp = 0;
  clock.futiThrough = 3;
  clock.defStage = clock.spdefStage = 2;
  victim.hp = bothDown ? 0 : 138;
  for (const [side, front] of [[clockSide, clock], [otherSide, victim]]) {
    state[side + 'Active'] = front;
    state[side + 'Party'] = reserveSides.includes(side) ? [front, replacements[side]] : [front];
  }
  Object.assign(state, { screen: 'battle', battleMode: 'developer', turnCount: 1 });
  const events = [];
  sandbox.setBattlePresentation({
    petFainted(side, pet) { events.push(['faint', side, pet.name]); },
    activePetChanged({ side, incoming }) { events.push(['replace', side, incoming.name]); },
    battleEnded(won) { events.push(['end', won]); },
  });
  return { state, sandbox, api, events, otherSide, clock, victim, replacements };
}

for (const clockSide of ['player', 'ai']) {
  test('神钟离场连锁阵亡：双方各有后备，神钟在 ' + clockSide, () => {
    const { state, sandbox, api, events, otherSide, replacements } = faintCascade(clockSide, ['player', 'ai']);
    assert.equal(sandbox.checkFaints(), false);
    assert.deepEqual(events, [
      ['faint', clockSide, '神钟'], ['replace', clockSide, replacements[clockSide].name],
      ['faint', otherSide, '清灵'], ['replace', otherSide, replacements[otherSide].name],
    ]);
    assert.deepEqual(Array.from(state.messages).filter(({ text }) => /倒下了|替补上场/.test(text)).map(({ side }) => side),
      [clockSide, clockSide, otherSide, otherSide]);
    assert.equal(state.playerActive, replacements.player);
    assert.equal(state.aiActive, replacements.ai);
    assert.equal(state.waitingForSwitch, false);
    let selected;
    sandbox.setBattlePresentation({ actionSubmitted() { selected = state.pendingPlayerAction; } });
    api.playerUseSkill(0);
    assert.equal(selected.user, replacements.player, '下一次选招使用存活的我方替补');
  });

  test('神钟有后备但清灵没有，连锁阵亡按清灵方判负：神钟在 ' + clockSide, () => {
    const { state, sandbox, events } = faintCascade(clockSide, [clockSide]);
    assert.equal(sandbox.checkFaints(), true);
    assert.equal(state.battleResult, clockSide === 'player' ? 'player-win' : 'ai-win');
    assert.deepEqual(events.map(event => event[0]), ['faint', 'replace', 'faint', 'end']);
  });

  test('双方都无后备时，保留先耗尽后备一方判负：神钟在 ' + clockSide, () => {
    const { state, sandbox, events } = faintCascade(clockSide, []);
    assert.equal(sandbox.checkFaints(), true);
    assert.equal(state.battleResult, clockSide === 'player' ? 'ai-win' : 'player-win');
    assert.deepEqual(events.map(event => event[0]), ['faint', 'faint', 'end']);
  });
}

test('同批双方均阵亡且无后备时，沿用先检查我方的胜负规则', () => {
  const { state, sandbox, events } = faintCascade('ai', [], true);
  assert.equal(sandbox.checkFaints(), true);
  assert.equal(state.battleResult, 'ai-win');
  assert.deepEqual(events, [['faint', 'player', '清灵'], ['faint', 'ai', '神钟'], ['end', false]]);
});

test('替补入场效果击倒原本还活着的对手，也会完成对手替补', () => {
  const { state, sandbox, victim, replacements, events } = faintCascade('ai', ['player', 'ai']);
  victim.hp = 400;
  replacements.ai.bloodline = {
    onEnter(pet, ctx) { ctx.doFixedDamage(victim, 100, pet); },
  };
  assert.equal(sandbox.checkFaints(), false);
  assert.equal(state.playerActive, replacements.player);
  assert.deepEqual(events.map(event => event.slice(0, 2)), [
    ['faint', 'ai'], ['replace', 'ai'], ['faint', 'player'], ['replace', 'player'],
  ]);
});

test('种子 2026112557 第 16 回合完成双侧替补，第 17 回合继续选招', () => {
  const row = run(2026112557, false, 17, 'little-roco-v0-preview');
  assert.equal(row.issue, null);
  assert.equal(row.turn, 17);
  assert.deepEqual(row.active, ['pet_qy', 'pet_jydm']);
  const { log } = row.lastRounds.find(round => round.turn === 16);
  assert.deepEqual(Array.from(log).filter(text => /倒下了|替补上场/.test(text)), [
    '对方创世神钟 倒下了！', '对方极影迪莫 因队友倒下而替补上场。',
    '我方清灵 倒下了！', '我方清羽 因队友倒下而替补上场。',
  ]);
  assert.ok(row.lastRounds.find(round => round.turn === 17).moves[0].startsWith('sk_qy_'));
});
