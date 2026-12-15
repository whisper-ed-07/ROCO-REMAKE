const assert = require('node:assert/strict');
const { test } = require('node:test');
const { loadEngine } = require('./lib/harness');
const html = require('node:path').join(__dirname, '..', 'ROCO REMAKE.html');

function setup(playerId = 'pet_bmhs', aiId = 'pet_jydm') {
  const { api, sandbox: s, myMath } = loadEngine(html, { seed: 225 });
  const g = api.gameState;
  const make = id => new api.BattlePet(api.findPet(id));
  const player = make(playerId), ai = make(aiId);
  Object.assign(g, { playerActive: player, aiActive: ai, playerParty: [player], aiParty: [ai],
    screen: 'battle', battleMode: 'solo', opponentAIId: 'little-roco-v0' });
  s.setBattlePresentation();
  return { api, s, g, player, ai, myMath, make };
}

test('两回合推演选择延迟击倒，第一回合评分原本偏向即时伤害', () => {
  const { s, g, player, ai, myMath } = setup();
  player.bloodline = ai.bloodline = null;
  player.skills = [];
  const basic = { element: 'normal', pp: 5, maxPp: 5, priority: 8, accuracy: 100 };
  const strike = { ...basic, id: 'strike', name: '直击', category: 'physical', power: 90 };
  const setupMove = { ...basic, id: 'setup', name: '蓄势', category: 'status', power: 0,
    simulationSafe: true, onUse(user, target, ctx) {
      ctx.addTurnEffect(target, '下回合触发', 1, s.bindBattleEffect(p => { p.hp = 0; }));
    } };
  ai.skills = [strike, setupMove];
  myMath.random = () => assert.fail('消耗真实随机序列');
  Object.defineProperty(g, 'pendingPlayerAction', { enumerable: true, get() { assert.fail('读取玩家提交'); } });
  assert.equal(s.estimateLittleRocoAction(ai, player), strike);
  assert.equal(s.chooseOpponentSkill(ai, player), setupMove);
  assert.equal(s.chooseOpponentSkill(ai, player), setupMove);
  assert.equal(g.turnCount, 0);
  assert.equal(player.turnEffects.length, 0);
  assert.equal(player.hp, player.maxHp);
  assert.equal(setupMove.pp, 5);
});

test('持续技能在副本续段及撤销 PP 费用，不触及原目标', () => {
  const { api, s, g, player, ai } = setup();
  const move = ai.skills.find(x => x.id === 'sk_jydm_2');
  const ctx = api.createBattleContext();
  ctx.sourceSkillOwner = ai;
  ctx.sourceSkill = move;
  move.onUse(ai, player, ctx);
  ai.hp = 100;
  const before = player.hp, messages = g.messages.length;
  assert.ok(player.ppCostEffects.has('化念中段'));
  assert.ok(s.canSimulateBattle());
  s.withBattleSimulation(42, branch => {
    const owner = branch.aiActive, target = branch.playerActive;
    branch.turnCount++;
    s.triggerSkillContinuations(owner, owner.skills[0]);
    assert.ok(owner.hp > 100);
    s.endSkillContinuation(owner, move.id);
    assert.equal(target.ppCostEffects.has('化念中段'), false);
    assert.equal(owner.skillContinuations.size, 0);
  });
  assert.equal(ai.hp, 100);
  assert.equal(player.hp, before);
  assert.equal(ai.skillContinuations.size, 1);
  assert.ok(player.ppCostEffects.has('化念中段'));
  assert.equal(g.messages.length, messages);
});

test('强化访问器、循环引用、历史、计时器和表现层在异常退出后保持原样', () => {
  const { s, g, player, ai, api } = setup();
  let notified = 0;
  s.setBattlePresentation({ messageAdded() { notified++; } });
  g.turnTimer = 78;
  player.futiThrough = 2;
  player.atkStage = 2;
  player.refs = new Map([[ai, new Set([player])]]);
  api.createBattleContext().saveSnapshot();
  s.clearInterval = () => assert.fail('停止了真局计时器');
  assert.throws(() => s.withBattleSimulation(9, branch => {
    assert.ok(branch.playerActive.refs.get(branch.aiActive).has(branch.playerActive));
    branch.snapshots[0].player[0].hp = 0;
    branch.playerActive.atkStage = 0;
    assert.ok(branch.aiActive.hp < ai.hp);
    s.endBattle(true);
    throw new Error('测试异常');
  }), /测试异常/);
  assert.equal(s.gameState, g);
  assert.equal(g.turnTimer, 78);
  assert.equal(g.battleOver, false);
  assert.equal(player.atkStage, 2);
  assert.equal(g.snapshots[0].player[0].hp, player.hp);
  assert.equal(notified, 0);
  s.addMessage('正常显示');
  assert.equal(notified, 1);
});

test('未绑定的持续回调回退至估值，不在试算中调用', () => {
  const { s, player, ai } = setup();
  player.turnEffects.push({ onTick() { assert.fail('调用了外部闭包'); } });
  assert.equal(s.canSimulateBattle(), false);
  assert.equal(s.chooseOpponentSkill(ai, player), s.estimateLittleRocoAction(ai, player));
});

test('四只内置宠物均能推演，结果可重复，不消耗真局随机数、行动或 PP', () => {
  const { s, api, g, make, myMath } = setup();
  g.playerParty = api.DEFAULT_PETS.map(p => make(p.id));
  g.aiParty = api.DEFAULT_PETS.map(p => make(p.id));
  myMath.random = () => assert.fail('抽取真实随机数');
  const before = JSON.stringify([g.playerParty, g.aiParty]);
  for (let i = 0; i < 4; i++) {
    g.playerActive = g.playerParty[i];
    g.aiActive = g.aiParty[(i + 1) % 4];
    assert.ok(s.canSimulateBattle());
    const run = () => s.rocoRollout({ slot: 0 }, { slot: 1 }, 1234);
    const value = run();
    assert.ok(Number.isFinite(value));
    assert.equal(value, run());
  }
  assert.equal(JSON.stringify([g.playerParty, g.aiParty]), before);
  assert.equal(g.messages.length + g.snapshots.length + g.ppHistory.length, 0);
});

test('种子 104 的清灵通过推演避开第二回合开场阵亡', () => {
  const { api, sandbox: s } = loadEngine(html, { seed: 104 });
  for (const name of ['renderBattle', 'renderBattleActions', 'updateBattleUI',
    'spawnFloatText', 'showScreen', 'startTurnTimer']) s[name] = () => {};
  const g = api.gameState;
  g.selectedTeamIds = ['pet_qy'];
  s.startBattle();
  g.opponentTeamIds = ['pet_qingling'];
  s.confirmOpponentAndBattle();
  assert.equal(g.opponentAIId, 'little-roco-v0');
  assert.equal(s.estimateLittleRocoAction(g.aiActive, g.playerActive).id, 'sk_ql_2');
  api.playerUseSkill(0);
  assert.equal(g.aiActive.lastUsedSkillId, 'sk_ql_1');
  api.playerUseSkill(0);
  assert.equal(g.turnCount, 2);
  assert.equal(g.aiActive.hp, 43);
  assert.equal(g.battleOver, false);
});

test('种子 2026121501 对方 PP 耗尽且能持续回血，换宠打破循环', () => {
  const { run } = require('../reviews/2026-11-25-random-team-battles/run');
  const row = run(2026121501, false, 100, 'little-roco-v0');
  assert.equal(row.issue, null);
  assert.equal(row.outcome, 'finished');
  assert.ok(row.lastRounds.some(round => round.moves[1].startsWith('switch:')));
});
