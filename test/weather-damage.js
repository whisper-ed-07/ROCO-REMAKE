const assert = require('node:assert/strict');
const path = require('node:path');
const { loadEngine } = require('./lib/harness');
const html = path.join(__dirname, '..', 'ROCO REMAKE.html');

function fixture(attackerElement = 'normal', defenderElement = 'normal') {
  const { api, sandbox, myMath } = loadEngine(html);
  myMath.random = () => 0.99;
  const petData = api.findPet('pet_qy');
  const make = element => new api.BattlePet({ ...petData, element, secondaryElement: null, bloodline: null, skillIds: [] });
  const attacker = make(attackerElement);
  const defender = make(defenderElement);
  const state = api.gameState;
  attacker.hp = attacker.maxHp = defender.hp = defender.maxHp = 20000;
  Object.assign(state, {
    turnCount: 3, playerActive: attacker, aiActive: defender,
    playerParty: [attacker], aiParty: [defender], battleMode: 'developer'
  });
  return { ctx: api.createBattleContext(), attacker, defender, state, sandbox, make, myMath };
}

function test(name, fn) {
  fn();
  console.log('PASS ' + name);
}

test('威力伤害的两条计算路径取 0.8 至 1 的随机系数', () => {
  const { ctx, attacker, defender, sandbox, myMath } = fixture();
  const skill = { power: 160, category: 'special', element: 'fire' };
  const base = Math.floor(((2 * attacker.level / 5 + 2) * skill.power * (attacker.getStat('spatk') / defender.getStat('spdef'))) / 50 + 2);
  const compute = [
    () => ctx.doDamage(attacker, defender, skill.power, skill.category, skill.element).damage,
    () => sandbox.calcDamage(attacker, defender, skill).damage
  ];
  for (const damage of compute) {
    for (const [draw, factor] of [[0, 0.8], [0.5, 0.9], [1, 1]]) {
      const rolls = [draw, 0.99];
      myMath.random = () => rolls.shift();
      assert.equal(damage(), Math.floor(base * factor));
    }
  }
});

test('暴晒按实际技能系增伤，传统计算与出招结算一致', () => {
  const { ctx, attacker, defender, state, sandbox } = fixture();
  const skill = { power: 160, category: 'special', element: 'water' };
  const baseline = ctx.doDamage(attacker, defender, skill.power, skill.category, 'fire').damage;
  ctx.setWeather('sunny', 3);
  state.forceSkillElement = 'fire';
  const expected = Math.floor(baseline * 1.5);
  assert.equal(ctx.doDamage(attacker, defender, skill.power, skill.category, skill.element).damage, expected);
  assert.equal(sandbox.calcDamage(attacker, defender, skill).damage, expected);
  assert.equal(sandbox.getArenaAccuracy(attacker, { element: 'electric', accuracy: 90 }), 90);
  state.forceSkillElement = 'electric';
  assert.equal(sandbox.getArenaAccuracy(attacker, { element: 'water', accuracy: 90 }), 85);
  assert.equal(sandbox.getArenaAccuracy(attacker, { element: 'water', accuracy: 90, semiSure: true }), 90);
  ctx.setWeather('rainy', 3);
  assert.equal(sandbox.getArenaAccuracy(attacker, { element: 'water', accuracy: 90 }), 95);
});

test('单机 AI 按天气估算电系招式的命中率', () => {
  const { ctx, attacker, defender, sandbox } = fixture('flying', 'normal');
  const base = { power: 100, category: 'special', priority: 8, pp: 5, maxPp: 5, accuracy: 90 };
  const electric = { ...base, id: 'electric', name: '电系', element: 'electric' };
  const neutral = { ...base, id: 'normal', name: '普通系', element: 'normal' };
  attacker.skills = [neutral, electric];
  ctx.setWeather('sunny', 2);
  assert.equal(sandbox.chooseSoloSkill(attacker, defender), neutral);
  ctx.setWeather('rainy', 2);
  assert.equal(sandbox.chooseSoloSkill(attacker, defender), electric);
});

test('星云反转普通属系克制，保留中性和神系克制', () => {
  const { ctx, attacker, defender } = fixture('normal', 'grass');
  ctx.setWeather('nebula', 3);
  const hit = element => ctx.doDamage(attacker, defender, 60, 'physical', element);
  assert.equal(hit('fire').effectiveness, 0.5);
  assert.equal(hit('water').effectiveness, 2);
  assert.equal(hit('divine_fire').effectiveness, 2);
  defender.element = 'earth';
  assert.equal(hit('electric').effectiveness, 1);
});

test('圣光异常防控随在场状态与天气变化，其他来源继续生效', () => {
  const { ctx, attacker, defender, state, sandbox, make } = fixture();
  const bench = make('normal');
  state.playerParty.push(bench);
  ctx.grantStatusImmunity(attacker, '专属来源', 5, { statuses: ['burn'] });
  ctx.setWeather('holy_light', 2);
  assert.equal(ctx.applyStatus(attacker, 'leech_seed'), false);
  assert.equal(ctx.applyStatus(defender, 'fear'), false);
  assert.match(sandbox.renderStatusBadges(attacker), /免疫全部异常 2回合/);
  assert.equal(sandbox.hasStatusImmunity(bench, 'burn'), false);
  state.playerActive = bench;
  assert.equal(sandbox.hasStatusImmunity(bench, 'burn'), true);
  assert.equal(sandbox.hasStatusImmunity(attacker, 'freeze'), false);
  assert.equal(sandbox.hasStatusImmunity(attacker, 'burn'), true);
  ctx.setWeather('sunny', 2);
  assert.equal(sandbox.hasStatusImmunity(bench, 'burn'), false);
});

test('疾风只提高翼系实际先手的主动伤害', () => {
  const { ctx, attacker, defender } = fixture('flying');
  ctx.setWeather('gale', 3);
  const hit = () => ctx.doDamage(attacker, defender, 120, 'physical', 'normal').damage;
  const baseline = hit();
  ctx.sourceSkillOwner = attacker;
  ctx.skillAction = { user: attacker, target: defender, backhand: false };
  assert.equal(hit(), Math.floor(baseline * 1.15 + 1e-9));
  assert.equal(ctx.doFixedDamage(defender, 100, attacker), 115);
  assert.equal(ctx.doFixedDamage(defender, 100, attacker, { scaled: true }), 100);
  assert.equal(ctx.doFixedDamage(defender, 100, attacker, { skipMingnian: true }), 100);
  ctx.skillAction.backhand = true;
  assert.equal(hit(), baseline);
  assert.equal(ctx.doFixedDamage(defender, 100, attacker), 100);
});

test('龙阵在实际承受威力伤害后删 PP，多段同回合只触发一次', () => {
  const { ctx, attacker, defender, state } = fixture('normal', 'dragon');
  attacker.skills = [
    { name: '当前威力招', power: 100, pp: 4 },
    { name: '其他威力招', power: 60, pp: 4 },
    { name: '状态招', power: 0, pp: 4 },
    { name: '受 PP 保护的威力招', power: 40, pp: 4, immuneToPP: true }
  ];
  ctx.setField('dragon_array', 3);
  ctx.sourceSkillOwner = attacker;
  ctx.sourceSkill = attacker.skills[0];
  const hit = () => ctx.doDamage(attacker, defender, 100, 'physical', 'normal');
  const pp = () => attacker.skills.map(skill => skill.pp);
  defender.shield = 5000;
  hit();
  assert.deepEqual(pp(), [4, 4, 4, 4]);
  defender.shield = 0;
  hit();
  hit();
  assert.deepEqual(pp(), [3, 3, 4, 4]);
  assert(state.messages.some(message => message.text.includes('删除 PP · 龙阵')));
  defender.hp = defender.maxHp;
  state.turnCount++;
  attacker.element = 'dragon';
  hit();
  assert.deepEqual(pp(), [2, 3, 4, 4]);
});

test('沃土能力与瘴气、乐园回复适用场地系数', () => {
  const { ctx, attacker, defender } = fixture('earth', 'water');
  const defense = attacker.getStat('def');
  const speed = defender.getStat('spd');
  ctx.setField('fertile_soil', 2);
  assert.equal(attacker.getStat('def'), Math.floor(defense * 1.3));
  assert.equal(attacker.defStage, 0);
  assert.equal(defender.getStat('spd'), Math.floor(speed * 0.7));
  ctx.setField('miasma', 2);
  defender.hp -= 200;
  assert.equal(defender.heal(100), 50);
  defender.element = 'poison';
  assert.equal(defender.heal(100), 100);
  ctx.setField('paradise', 2);
  defender.element = 'fairy';
  defender.hp -= 200;
  defender.healMod = 2;
  assert.equal(defender.heal(100), 125);
  attacker.element = 'steel';
  assert.equal(ctx.doDamage(defender, attacker, 80, 'special', 'fairy').effectiveness, 1);
});

test('普通场地互斥，锁定瞬华可清除天气且非法召唤不改变状态', () => {
  const { ctx, state } = fixture();
  assert.equal(ctx.setWeather('sunny', 2), true);
  assert.equal(ctx.setField('dream', 1), false);
  assert.equal(state.weather, 'sunny');
  assert.equal(state.field, null);
  assert.equal(ctx.setField('shunhua', 4, { locked: true }), true);
  assert.equal(state.weather, null);
  assert.equal(state.weatherTurns, 0);
  assert.equal(ctx.setWeather('rainy', 2), false);
  assert.equal(ctx.setWeather('toString', 2), false);
  assert.equal(ctx.setField('shunhua', Infinity, { locked: true }), false);
  assert.equal(state.fieldTurns, 4);
});

test('风林火山按精力严格阈值减半常规 PP 回复，向下取整', () => {
  const { ctx, attacker, state, sandbox } = fixture();
  const skill = { id: 'probe', name: '测试招', pp: 0, maxPp: 7 };
  attacker.skills = [skill];
  attacker.maxHp = 100;
  attacker.maxHpBonus = 20;
  ctx.setField('warzone', 2);
  attacker.hp = 59;
  assert.equal(sandbox.gainPP(attacker, skill, 1), 0);
  assert.equal(sandbox.gainPP(attacker, skill, Infinity), 3);
  assert(state.messages.some(message => message.text.includes('风林火山减半后为 3 PP')));
  assert.equal(sandbox.gainPP(attacker, skill, 3), 1);
  attacker.hp = 60;
  assert.equal(sandbox.gainPP(attacker, skill, Infinity), 3);
  attacker.secondaryElement = 'divine_fire';
  attacker.hp = 48;
  skill.pp = 0;
  assert.equal(sandbox.gainPP(attacker, skill, 3), 3);
  attacker.hp = 47;
  assert.equal(sandbox.gainPP(attacker, skill, 3), 1);
  sandbox.restoreHistoricalPP(attacker, skill, 7, state.turnCount - 1, '测试历史回溯');
  assert.equal(skill.pp, 7);
});

test('风林火山与瞬华若霜叠加时先向下取整，再向上取整', () => {
  const { ctx, attacker, state, sandbox } = fixture();
  const skill = { id: 'probe', name: '测试招', pp: 0, maxPp: 6 };
  attacker.skills = [skill];
  attacker.hp = 1;
  attacker.dimoFrostRecoveryThrough = state.turnCount;
  ctx.setField('warzone', 2);
  assert.equal(sandbox.gainPP(attacker, skill, 1), 0);
  assert.equal(sandbox.gainPP(attacker, skill, 2), 1);
  assert.equal(sandbox.gainPP(attacker, skill, Infinity), 1); // 缺 5 PP，先取 2，再取 1。
  assert(state.messages.some(message => message.text.includes('风林火山减半后为 2 PP，瞬华若霜减半后为 1 PP')));
});

test('副属性参与本系加成和原生异常免疫，失去主属性即失效', () => {
  const { ctx, attacker, defender, sandbox } = fixture('normal', 'normal');
  const hit = () => ctx.doDamage(attacker, defender, 100, 'special', 'fire').damage;
  const baseline = hit();
  attacker.secondaryElement = 'fire';
  assert.equal(hit(), Math.floor(baseline * 1.5));
  assert.equal(ctx.applyStatus(attacker, 'burn'), false);
  assert.match(sandbox.renderStatusBadges(attacker), /免疫烧伤/);
  attacker.element = null;
  assert.equal(hit(), baseline);
  assert.equal(ctx.applyStatus(attacker, 'burn'), true);
  defender.element = 'grass';
  defender.secondaryElement = 'poison';
  assert.equal(ctx.applyStatus(defender, 'leech_seed'), false);
  assert.equal(ctx.applyStatus(defender, 'poison'), false);
});

test('对敌变化被防控时仍标记尝试，纯自益与同侧效果不标记', () => {
  const { ctx, attacker, defender, state, make } = fixture();
  const teammate = make('normal');
  state.playerParty.push(teammate);
  ctx.skillAction = { user: attacker, target: defender, backhand: false };
  ctx.doHeal(attacker, 100);
  ctx.markOpponentEffect(teammate);
  assert.equal(ctx.skillAction.opponentEffectAttempted, undefined);
  ctx.grantStatusImmunity(defender, '测试防控', 2);
  assert.equal(ctx.applyStatus(defender, 'freeze'), false);
  assert.equal(ctx.skillAction.opponentEffectAttempted, true);
});

test('历史回溯命中敌方快照时标记对敌效果', () => {
  const { ctx, attacker, defender, state } = fixture();
  ctx.skillAction = { user: attacker, target: defender, backhand: false };
  assert.equal(ctx.restoreSnapshot(1), 0);
  assert.equal(ctx.skillAction.opponentEffectAttempted, undefined);
  ctx.saveSnapshot();
  defender.hp -= 20;
  assert.equal(ctx.restoreSnapshot(1), 20);
  assert.equal(ctx.skillAction.opponentEffectAttempted, true);

  ctx.skillAction = { user: attacker, target: defender, backhand: false };
  attacker.skills = [{ name: '我方招', pp: 3, maxPp: 3 }];
  ctx.savePPState();
  ctx.rewindPPToMin(3);
  assert.equal(ctx.skillAction.opponentEffectAttempted, undefined);
  state.turnCount++;
  defender.skills = [{ name: '对方招', pp: 0, maxPp: 4 }];
  attacker.skills[0].pp = 2;
  ctx.savePPState();
  defender.skills[0].pp = 4;
  ctx.rewindPPToMin(3);
  assert.equal(defender.skills[0].pp, 0);
  assert.equal(ctx.skillAction.opponentEffectAttempted, true);
});

test('风林火山在反弹驱逐前附伤，两侧对称，附伤致死时中断驱逐', () => {
  for (const side of ['player', 'ai']) {
    for (const startingHp of [50, 20]) {
      const { ctx, attacker, defender, state, sandbox, make } = fixture();
      const reserve = make('normal');
      Object.assign(state, side === 'player' ? {
        playerActive: attacker, aiActive: defender, playerParty: [attacker, reserve], aiParty: [defender], pendingFirstMove: 'ai'
      } : {
        playerActive: defender, aiActive: attacker, playerParty: [defender], aiParty: [attacker, reserve], pendingFirstMove: 'player'
      });
      let incoming;
      const eject = {
        id: 'test_eject', name: '测试驱逐', power: 0, category: 'status', element: 'normal', priority: 8, accuracy: 100, pp: 2, maxPp: 2,
        onUse(user, target, actionContext) { incoming = actionContext.forceSwitchPet(target); }
      };
      attacker.skills = [eject];
      attacker.hp = startingHp;
      defender.hp -= 100;
      defender.reflectBackhand = true;
      ctx.setField('warzone', 2);
      sandbox.executeSkillTurn(attacker, defender, eject, side);
      assert.equal(attacker.hp, startingHp - 20);
      assert.equal(defender.hp, defender.maxHp - 100);
      assert.equal(reserve.hp, reserve.maxHp);
      const messages = state.messages.map(message => message.text).join('\n');
      assert.equal((messages.match(/【风林火山】/g) || []).length, 1);
      if (startingHp === 20) {
        assert.equal(incoming, null);
        assert.doesNotMatch(messages, /被迫换下/);
      } else {
        assert.equal(incoming, reserve);
        assert.match(messages, /损失 20 点精力[^\n]*\n[^\n]*被迫换下/);
      }
    }
  }
});
