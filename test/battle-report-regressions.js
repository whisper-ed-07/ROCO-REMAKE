const assert = require('node:assert/strict');
const path = require('node:path');
const { test } = require('node:test');
const { loadEngine } = require('./lib/harness');

function setup(playerIds, opponentIds, seed = 104) {
  const { api, sandbox } = loadEngine(path.join(__dirname, '..', 'ROCO REMAKE.html'), { seed });
  for (const name of ['renderBattle', 'renderBattleActions', 'updateBattleUI', 'spawnFloatText', 'showScreen', 'startTurnTimer']) {
    sandbox[name] = () => {};
  }
  const state = api.gameState;
  sandbox.menuMode = 'solo';
  state.selectedTeamIds = playerIds;
  sandbox.startBattle();
  state.opponentTeamIds = opponentIds;
  sandbox.confirmOpponentAndBattle();
  const log = () => Array.from(state.messages, entry => entry.text);
  return { api, sandbox, state, log };
}

for (const mode of ['solo', 'developer']) {
  test('种子 104：清念开场及翼愈倒置，已选动作取消 · ' + mode, () => {
    const { api, sandbox, state, log } = setup(['pet_qy'], ['pet_qingling']);
    // 固定复现原战报的选招策略，避免新版 AI 主动避开治疗倒置。
    state.opponentAIId = 'little-roco-v0-preview';
    if (mode === 'developer') {
      state.battleMode = mode;
      sandbox.chooseOpponentSkill = sandbox.chooseSoloSkill;
    }
    api.playerUseSkill(0);
    assert.equal(state.aiActive.hp, 243);
    const before = log().length;
    api.playerUseSkill(0);
    const text = log().slice(before).join('\n');
    assert.match(text, /回合开始结算[^]*净损失 240 点精力（我方清羽·清念开场，本段治疗计算值 240 点）/);
    assert.match(text, /对方清灵 的治疗被倒置，净损失 3 点精力（我方清羽·清念翼愈，本段治疗计算值 111 点），在行动前倒下，已选的「封灵千噬」未能使出/);
    assert.match(text, /清翎覆尘」未能使出，对方清灵已倒下/);
    assert.doesNotMatch(text, /先手排序|使用了「/);
    assert.equal(state.playerActive.skills[0].pp, 1);
    assert.equal(state.aiActive.skills[2].pp, 7);
    assert.equal(state.battleResult, 'player-win');
  });

  test('终焉声明在扣盾前，护盾后的待结算值与实际扣血分开 · ' + mode, () => {
    const { api, sandbox, state, log } = setup(['pet_bmhs'], ['pet_qy']);
    const user = state.playerActive, target = state.aiActive;
    user.skills = ['sk_cszn', 'sk_mszw', 'sk_fthy'].map((id, index) => ({ ...api.findSkill(id), pp: [0, 7, 0][index] }));
    target.bloodline = null;
    state.battleMode = mode;
    state.turnCount = 1;
    state.pendingFirstMove = 'ai';
    target.powerDamageImmuneThroughTurn = 1;
    target.shield = 284;
    target.damageReduction = 30;
    target.damageReductionTurns = 1;
    sandbox.executeSkillTurn(user, target, user.skills[1], 'player');
    const text = log().join('\n');
    assert.match(text, /灭世之威[^\n]*触发终焉[^\n]*9999[^]*灭世之威 · 终焉[^\n]*还剩 6715 点伤害[^]*灭世之威 · 终焉[^\n]*实际损失 604 点精力/);
    assert.doesNotMatch(text, /损失 6715|逆流之力/);
    if (mode === 'developer') assert.match(text, /减伤 30%：9999 → 6999/);
  });
}

test('清翎覆尘的后手免伤独立生效，两回合护盾只记录成功增量或封锁原因', () => {
  for (const blocked of [true, false]) {
    const { api, sandbox, state, log } = setup(['pet_qy'], ['pet_qingling']);
    const user = state.playerActive, target = state.aiActive;
    if (blocked) api.findSkill('sk_ql_1').onUse(target, user, api.createBattleContext());
    sandbox.executeSkillTurn(user, target, user.skills[0], 'player');
    assert.equal(user.immuneBackhand, true);
    for (let i = 0; i < 2; i++) {
      state.turnCount++;
      sandbox.processTurnEffects(user);
    }
    const relevant = log().filter(text => text.startsWith('【清翎覆尘】'));
    assert.equal(relevant.length, 2);
    for (const item of relevant) assert.match(item, blocked ? /无法获得护盾.*微灵封体/ : /获得 200 点护盾/);
    assert.equal(user.shield, blocked ? 0 : 400);
    assert.doesNotMatch(log().join('\n'), /护盾\+200/);
  }
});

test('终焉按执行当时 PP 判定，预告成立后回 PP 可让条件失效', () => {
  const { api, sandbox, state, log } = setup(['pet_bmhs'], ['pet_qy']);
  const user = state.playerActive, target = state.aiActive;
  user.skills = ['sk_cszn', 'sk_mszw', 'sk_fthy'].map((id, index) => ({ ...api.findSkill(id), pp: [0, 4, 4][index] }));
  user.skills.push({ ...api.findSkill('sk_nlex'), pp: 0 });
  const mieshi = user.skills[1];
  assert.equal(sandbox.mightUseMieshiFinisher(user, 1), true);
  state.turnCount = 1;
  state.pendingFirstMove = 'ai';
  const action = sandbox.reserveSkillAction(user, mieshi);
  assert.equal(mieshi.pp, 3);
  sandbox.gainPP(user, mieshi, 1);
  sandbox.executeSkillTurn(user, target, mieshi, 'player', action);
  assert.doesNotMatch(log().join('\n'), /触发终焉/);
});

test('选定技能可以把总 PP 从 8 降到 7 或耗尽本招的 PP，风险提示不消耗 PP 或读取对手决定', () => {
  const { api, sandbox, state } = setup(['pet_qy'], ['pet_bmhs']);
  const clock = state.aiActive;
  clock.skills = ['sk_cszn', 'sk_mszw', 'sk_fthy', 'sk_nlex'].map(id => ({ ...api.findSkill(id), pp: 0 }));
  const [, mieshi, armor, rewind] = clock.skills;
  const warning = () => sandbox.renderOtherStatusBadges(clock, 1).includes('灭世之威可能触发终焉');
  mieshi.pp = armor.pp = 4;
  assert.equal(warning(), true);
  assert.equal(mieshi.pp, 4);
  state.pendingAISkill = 2;
  assert.equal(warning(), true, '即使已记录另一招，预告也只看资源');
  mieshi.pp = 2;
  armor.pp = 3;
  rewind.pp = 2;
  assert.equal(warning(), false, '选招前后都只有一个技能耗尽 PP');
  mieshi.pp = 1;
  assert.equal(warning(), true, '选定本招后，正好有两个技能耗尽 PP');
  clock.status = 'fear';
  assert.equal(warning(), false);
  clock.status = null;
  mieshi.jianghuaSealedTurns = new Set([1]);
  assert.equal(warning(), false);
  mieshi.jianghuaSealedTurns.clear();
  mieshi.pp = 0;
  assert.equal(warning(), false);
});
