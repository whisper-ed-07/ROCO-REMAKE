const assert = require('node:assert/strict');
const path = require('node:path');
const { test } = require('node:test');
const { loadEngine } = require('./lib/harness');

const html = path.join(__dirname, '..', 'ROCO REMAKE.html');

function move(id, power, options = {}) {
  return { id, name: id, element: 'normal', power, pp: 5, maxPp: 5, category: 'physical',
    priority: 8, accuracy: 100, ...options };
}

function fixture(mode = 'solo') {
  const { api, sandbox, myMath } = loadEngine(html, { seed: 225 });
  const create = (name, speed) => new api.BattlePet({
    id: name, name, level: 100, element: 'normal', emoji: '·', skillIds: [],
    baseStats: { hp: 200, atk: 110, def: 110, spatk: 110, spdef: 110, spd: speed },
  });
  const player = create('玩家', 100);
  const opponent = create('对手', 120);
  player.skills = [move('占位', 0, { category: 'status', onUse() {} })];
  opponent.skills = [move('攻击', 120), move('恢复', 0, { name: '光合作用', category: 'status' })];
  const state = api.gameState;
  Object.assign(state, { screen: 'battle', battleMode: mode, playerActive: player, aiActive: opponent,
    playerParty: [player], aiParty: [opponent] });
  sandbox.setBattlePresentation();
  return { api, sandbox, myMath, player, opponent, state };
}

test('单机实际回合中会按对手当前精力在攻击和治疗之间选择', () => {
  for (const hpRatio of [1, 0.15]) {
    const { api, player, opponent, state } = fixture();
    opponent.hp = Math.floor(opponent.maxHp * hpRatio);
    const before = opponent.hp;
    api.playerUseSkill(0);
    assert.equal(state.turnCount, 1);
    if (hpRatio === 1) {
      assert.deepEqual(opponent.skills.map(skill => skill.pp), [4, 5]);
      assert.ok(player.hp < player.maxHp);
    } else {
      assert.deepEqual(opponent.skills.map(skill => skill.pp), [5, 4]);
      assert.ok(opponent.hp > before);
      assert.equal(player.hp, player.maxHp);
    }
  }
});

test('开发者模式继续使用原选招规则并保留 PP 消耗日志', () => {
  const { api, opponent, state } = fixture('developer');
  opponent.hp = 80;
  api.playerUseSkill(0);
  assert.deepEqual(opponent.skills.map(skill => skill.pp), [4, 5]);
  assert.ok(state.messages.some(message => message.text.includes('「攻击」 5 → 4')));
});

test('只避开下一回合生效的威力免疫，仍能选择变化招', () => {
  const { sandbox, player, opponent } = fixture();
  const fear = { ...sandbox.findSkill('sk_ql_4') };
  opponent.skills[1] = fear;
  player.powerDamageImmuneThroughTurn = 1;
  assert.equal(sandbox.chooseSoloSkill(opponent, player), fear);
  player.powerDamageImmuneThroughTurn = 0;
  assert.equal(sandbox.chooseSoloSkill(opponent, player), opponent.skills[0]);
});

test('选招考虑 PP 消耗，预测不扣 PP、不清计时、不抽随机数', () => {
  const { sandbox, myMath, player, opponent } = fixture();
  const [expensive, cheap] = [move('高耗攻击', 120), move('常规攻击', 120)];
  opponent.skills = [expensive, cheap];
  opponent.ppCostEffects = new Map([
    ['高耗', { skill: expensive, extra: 3, throughTurn: 1 }],
    ['过期', { skill: cheap, extra: 4, throughTurn: 0 }],
  ]);
  opponent.skillElementEffects = new Map([['旧天气', { element: 'water', throughTurn: 0 }]]);
  myMath.random = () => assert.fail('选招阶段抽取了随机数');
  assert.equal(sandbox.chooseSoloSkill(opponent, player), cheap);
  assert.deepEqual(opponent.skills.map(skill => skill.pp), [5, 5]);
  assert.equal(opponent.ppCostEffects.size, 2);
  assert.equal(opponent.skillElementEffects.size, 1);
});

test('在玩家消耗 PP 前就决定单机对手的招式，照常处理 PP 消耗和技能封禁', () => {
  const { api, sandbox, player, opponent, state } = fixture();
  const [sealed, available] = opponent.skills;
  player.skills[0].pp = 1;
  sealed.jianghuaSealedTurns = new Set([1]);
  available.pp = 1;
  available.extraPPCost = 2;
  const choose = sandbox.chooseSoloSkill;
  let calls = 0;
  sandbox.chooseSoloSkill = (...args) => {
    assert.equal(player.skills[0].pp, 1);
    calls++;
    return choose(...args);
  };
  api.playerUseSkill(0);
  assert.equal(calls, 1);
  assert.equal(state.turnCount, 1);
  assert.equal(sealed.pp, 5);
  assert.equal(available.pp, 0);
  assert.equal(available.useCount, 1);
});

test('以本局选定的 AI 标识分派招式，旧状态默认使用 Little Roco', () => {
  const { api, sandbox, opponent, state } = fixture();
  const littleRoco = sandbox.getSoloOpponentAI('little-roco-v0-preview');
  assert.equal(littleRoco.name, 'Little Roco V0-Preview');
  assert.equal(sandbox.getSoloOpponentAI(state.opponentAIId), littleRoco);
  assert.equal(sandbox.getSoloOpponentAI('unknown'), littleRoco);

  state.opponentAIId = littleRoco.id;
  const healingMove = opponent.skills[1];
  littleRoco.chooseSkill = () => healingMove;
  api.playerUseSkill(0);
  assert.deepEqual(opponent.skills.map(skill => skill.pp), [5, 4]);
});

function v0() {
  const f = fixture();
  f.state.opponentAIId = 'little-roco-v0';
  f.choose = () => f.sandbox.chooseOpponentSkill(f.state.aiActive, f.state.playerActive);
  f.reserve = (id, defense) => {
    const pet = new f.api.BattlePet({ id, name: id, element: 'normal', level: 100, skillIds: [],
      baseStats: { hp: 200, atk: 110, def: defense, spatk: 110, spdef: 110, spd: 100 } });
    pet.skills = [move('新招', 120)];
    f.state.aiParty.push(pet);
    return pet;
  };
  return f;
}

test('V0 根据已使出的招式改变策略，忽略未结算的输入与耗尽的招式', () => {
  const { player, opponent, state, choose, myMath } = v0();
  const rush = move('突袭', 400, { priority: 9 });
  const wait = player.skills[0];
  player.skills = [rush, wait];
  opponent.hp = 90;
  const fear = move('抢先控制', 0, { category: 'status', effect: 'fear', effectChance: 100, priority: 10 });
  const strike = move('重击', 250);
  opponent.skills = [strike, fear];
  myMath.random = () => assert.fail('估算抽取了随机数');
  player.lastUsedSkillId = wait.id;
  player.skillUseCounts[wait.id] = 5;
  state.pendingPlayerAction = { kind: 'skill', skill: rush };
  assert.equal(choose(), strike);
  player.lastUsedSkillId = rush.id;
  player.skillUseCounts[rush.id] = 6;
  state.pendingPlayerAction = { kind: 'skill', skill: wait };
  assert.equal(choose(), fear);
  rush.pp = 0;
  assert.equal(choose(), strike);
});

test('V0 主动换入物防较高的新宠承伤，旧宠不扣 PP，下一轮留场', () => {
  const { player, opponent, state, api, reserve, choose } = v0();
  player.skills = [move('重击', 180, { priority: 7 })];
  opponent.skills = [move('轻击', 10)];
  opponent.hp = 30;
  reserve('脆皮', 10);
  const tank = reserve('新宠', 400);
  assert.equal(choose().incoming, tank);
  api.playerUseSkill(0);
  assert.equal(state.aiActive, tank);
  assert.ok(tank.hp < tank.maxHp);
  assert.equal(opponent.hp, 30);
  assert.equal(opponent.skills[0].pp, 5);
  assert.equal(state.pendingAISwitch, null);
  assert.equal(choose(), tank.skills[0]);
});

test('V0 缺 PP 时换宠，遵守束缚、换宠锁、控制和阵亡限制', () => {
  const { opponent, reserve, choose } = v0();
  opponent.skills.forEach(s => s.pp = 0);
  const next = reserve('后备', 100);
  assert.equal(choose().incoming, next);
  for (const [key, value] of [['bindTurns', 1], ['switchLocked', true], ['status', 'sleep']]) {
    opponent[key] = value;
    assert.equal(choose(), null);
    opponent[key] = null;
  }
  next.hp = 0;
  assert.equal(choose(), null);
});

test('V0 读取未来特殊技能的估值，不提前执行技能', () => {
  const { opponent, choose } = v0();
  const custom = move('未来技能', 0, { category: 'status', aiPlan: { fixed: 350 },
    onUse() { assert.fail('提前执行技能'); } });
  opponent.skills[1] = custom;
  assert.equal(choose(), custom);
  assert.equal(custom.pp, 5);
});

test('V0 面对无 PP 的高盾目标会选择削盾', () => {
  const { player, opponent, choose } = v0();
  player.skills[0].pp = 0;
  player.hp = 44;
  player.shield = 1364;
  const support = move('闪避', 0, { category: 'status', aiPlan: { utility: 150 } });
  const attack = move('攻击', 100);
  opponent.skills = [support, attack];
  assert.equal(choose(), attack);
});
