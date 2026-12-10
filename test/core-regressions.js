// Independent correct-behavior regressions. Run: node test/core-regressions.js
const assert = require('assert');
const path = require('path');
const { loadEngine, makeEl } = require('./lib/harness');
const html = path.join(__dirname, '..', 'ROCO REMAKE.html');
let failed = 0;
function test(name, fn) { try { fn(); console.log('PASS ' + name); } catch (err) { failed++; console.error('FAIL ' + name + ': ' + err.message); } }
function env() {
  const e = loadEngine(html, { seed: 55 });
  for (const k of ['renderBattle','renderBattleActions','updateBattleUI','spawnFloatText','showScreen']) e.sandbox[k] = () => {};
  return e;
}
function skill(id, fn = () => {}, priority = 8, pp = 5) { return { id, name:id, element:'normal', category:'status', power:0, accuracy:100, priority, pp, maxPp:5, onUse:fn }; }
function pet(e, id, s = skill('idle'), spd = 100) {
  const p = new e.api.BattlePet({id,name:id,element:'normal',emoji:'X',level:100,baseStats:{hp:200,atk:100,def:100,spatk:100,spdef:100,spd},skillIds:[]});
  p.skills = s ? [s] : []; return p;
}
function setup(e,p,a) { Object.assign(e.api.gameState,{playerActive:p,aiActive:a,playerParty:[p],aiParty:[a],battleOver:false,turnCount:0,pendingPlayerSkill:0,pendingAISkill:0,skipPlayerAction:false,messages:[],snapshots:[],ppHistory:[]}); }
function turn(e, p = 0, a = 0) { e.api.gameState.pendingPlayerSkill=p; e.api.gameState.pendingAISkill=a; e.sandbox.resolveTurn(); }
function built(e,id,ids) { return new e.api.BattlePet({...e.api.findPet(id),skillIds:ids}); }
const qids = ['sk_qy_3','sk_qy_4','sk_qy_5','sk_qy_2'];
const jids = ['sk_jydm_2','sk_jydm_3','sk_jydm_4','sk_jydm_5'];

test('暴击率加成按战斗回合独立叠加、到期，场下与等待时间不影响期限', () => {
  const e = env(), a = pet(e, 'a'), reserve = pet(e, 'reserve');
  const p = pet(e, 'p', skill('crit', (_u, _t, ctx) => {
    ctx.addCritBonus(reserve, 0.25, 2);
    ctx.addCritBonus(reserve, 0.125, 1);
  }));
  setup(e, p, a);
  e.api.gameState.playerParty.push(reserve);
  turn(e, 0, -1);
  assert.strictEqual(reserve.critRateBonus, 0.375);
  e.clock.advance(3000);
  assert.strictEqual(e.api.gameState.turnCount, 1);
  assert.strictEqual(reserve.critRateBonus, 0.375);
  turn(e, -1, -1);
  assert.strictEqual(reserve.critRateBonus, 0.25);
  turn(e, -1, -1);
  assert.strictEqual(reserve.critRateBonus, 0);
});

test('清念翼系后续四回合分别治疗自己和当时在场的对手，计算量向上取整', () => {
  const e = env(), p = built(e, 'pet_qy', ['sk_qy_1', 'sk_qy_4', 'sk_qy_2']);
  const a = pet(e, 'a'), reserve = pet(e, 'reserve');
  setup(e, p, a);
  e.api.gameState.aiParty.push(reserve);
  e.sandbox.callBloodlineEnter(p);
  const amounts = [];
  for (const target of [p, a, reserve]) {
    const heal = target.heal;
    target.heal = function (amount, options) {
      amounts.push([this.id, amount]);
      return heal.call(this, amount, options);
    };
  }
  turn(e, 2, -1);
  assert.equal(amounts.filter(([id]) => id === a.id).length, 1);
  e.sandbox.executeSwitchAction({ user: a, incoming: reserve }, 'ai');
  for (let index = 0; index < 5; index++) {
    p.hp = reserve.hp = 1;
    amounts.length = 0;
    turn(e, -1, -1);
    assert.equal(amounts.some(([id, amount]) => id === p.id && amount === 61), index < 4);
    const qingnianHealsBoth = index !== 3;
    assert.equal(amounts.filter(([id]) => id === reserve.id).length, Number(qingnianHealsBoth) + Number(index < 4));
  }
});

test('E01 普通回合天气、环境和降华只递减一次', () => {
  const e=env(), p=pet(e,'p'), a=pet(e,'a'); setup(e,p,a);
  Object.assign(e.api.gameState,{weather:'sandstorm',weatherTurns:6,field:'dream',fieldTurns:6,forceSkillElement:'light',forceSkillElementTurns:6}); turn(e);
  assert.deepStrictEqual([e.api.gameState.weatherTurns,e.api.gameState.fieldTurns,e.api.gameState.forceSkillElementTurns],[5,5,5]);
});
test('E02 双方睡一回合后醒来并继续出招', () => {
  const e=env(), p=pet(e,'p'), a=pet(e,'a'); setup(e,p,a);
  for (const x of [p,a]) { x.status='sleep'; x.statusTurns=1; }
  turn(e); assert.strictEqual(p.status,null); assert.strictEqual(a.status,null);
  turn(e); assert.ok(e.api.gameState.turnCount>=2); assert.strictEqual(p.skills[0].pp,4); assert.strictEqual(a.skills[0].pp,4);
});
test('E03 神钟重新入场后在下一回合仍能触发致死保护', () => {
  const e = env(), p = built(e, 'pet_bmhs', []);
  const a = pet(e, 'attacker', skill('lethal', (u,t,c) => c.doFixedDamage(t,10,u)), 200);
  const reserve = pet(e, 'reserve');
  setup(e, p, a);
  e.api.gameState.playerParty.push(reserve);
  p.hp = 1;
  turn(e, -1, 0);
  assert.strictEqual(p.hp, 1);
  assert.strictEqual(e.api.gameState.playerActive, reserve);
  e.sandbox.executeSwitchAction({ user: reserve, incoming: p }, 'player');
  turn(e, -1, 0);
  assert.strictEqual(p.hp, 1);
  assert.strictEqual(e.api.gameState.playerActive, reserve);
  assert.strictEqual(e.api.gameState.battleOver, false);
});
test('先手施加睡眠使后手本回合不能行动', () => {
  const e=env(); let actions=0; const p=pet(e,'p',skill('sleep',(u,t,c)=>c.applyStatus(t,'sleep'),15)); const a=pet(e,'a',skill('queued',()=>actions++)); setup(e,p,a); turn(e); assert.strictEqual(actions,0); assert.strictEqual(a.skills[0].pp,4);
});
test('先手施加麻痹后仍需判定后手本回合行动', () => {
  const e=env(); let actions=0; const p=pet(e,'p',skill('paralyze',(u,t,c)=>c.applyStatus(t,'paralyze'),15)), a=pet(e,'a',skill('queued',()=>actions++)); setup(e,p,a); e.myMath.random=()=>0.1; turn(e); assert.strictEqual(actions,0); assert.strictEqual(a.skills[0].pp,4);
});
test('麻痹同回合多次检查只抽样一次，下一回合重新抽样', () => {
  const e=env(), p=pet(e,'p'), a=pet(e,'a'); setup(e,p,a); p.status='paralyze'; let n=0; e.myMath.random=()=>{n++; return n===1 ? 0.1 : 0.9;};
  assert.strictEqual(p.canAct(),false); assert.strictEqual(p.canAct(),false); assert.strictEqual(n,1); e.api.gameState.turnCount++; assert.strictEqual(p.canAct(),true); assert.strictEqual(p.canAct(),true); assert.strictEqual(n,2);
});
test('R04 选招后被删至零 PP 仍执行原技能', () => {
  const e=env(); let count=0; const p=pet(e,'p',skill('queued',()=>count++,8,1)), a=pet(e,'a',skill('cut',(u,t,c)=>c.deletePP(t,0,1),15)); setup(e,p,a); turn(e); assert.strictEqual(count,1); assert.strictEqual(p.skills[0].pp,0);
});
test('玩家选定技能就消耗 PP，先手行动前双方均已消耗 PP', () => {
  const e=env(); let observedSelection, observedFast, actions=0;
  const p=pet(e,'p',skill('queued',()=>actions++,8,2));
  const a=pet(e,'a',skill('fast',(u,t,c)=>{ observedFast=[t.skills[0].pp,u.skills[0].pp]; c.deletePP(t,0,1); },15,2));
  Object.defineProperty(a.skills[0],'power',{get(){ observedSelection=p.skills[0].pp; return 0; }});
  setup(e,p,a); e.api.gameState.isPlayerTurn=true; e.api.playerUseSkill(0);
  assert.strictEqual(observedSelection,1); assert.deepStrictEqual(observedFast,[1,1]);
  assert.strictEqual(actions,1); assert.strictEqual(p.skills[0].pp,0); assert.strictEqual(a.skills[0].pp,1);
});
test('未命中只扣一次已预留 PP，按选招时倍率收费', () => {
  const e=env(); let actions=0; const s=skill('miss',()=>actions++,15,5); s.accuracy=1;
  const p=pet(e,'p',s), a=pet(e,'a'); setup(e,p,a); p.skillPPCostMult=2; e.myMath.random=()=>0.5;
  e.api.gameState.isPlayerTurn=true; e.api.playerUseSkill(0);
  assert.strictEqual(actions,0); assert.strictEqual(s.pp,3);
});
test('先手控制已选招的后手时 PP 只扣一次', () => {
  const e=env(); let actions=0; const p=pet(e,'p',skill('sleep',(u,t,c)=>c.applyStatus(t,'sleep'),15));
  const a=pet(e,'a',skill('queued',()=>actions++,8,2)); setup(e,p,a); e.api.gameState.isPlayerTurn=true;
  e.api.playerUseSkill(0); assert.strictEqual(actions,0); assert.strictEqual(a.skills[0].pp,1);
});
test('R05 驱逐后离场宠物不能行动', () => {
  const e=env(); let count=0; const p=built(e,'pet_qy',['sk_qy_1','sk_qy_2','sk_qy_3','sk_qy_4']), a=pet(e,'a',skill('queued',()=>count++)), b=pet(e,'bench'); setup(e,p,a); e.api.gameState.aiParty.push(b); turn(e,3); assert.strictEqual(e.api.gameState.aiActive,b); assert.strictEqual(count,0);
});
test('R06 无存活后备的神钟受到致死段时扣 PP、倒下并判负', () => {
  const e = env(), p = built(e, 'pet_bmhs', ['sk_fthy']);
  const a = pet(e, 'attacker', skill('lethal', (u,t,c) => c.doFixedDamage(t,10,u)), 200);
  const defeatedReserve = pet(e, 'defeated-reserve');
  setup(e, p, a);
  p.hp = 1;
  defeatedReserve.hp = 0;
  e.api.gameState.playerParty.push(defeatedReserve);
  turn(e, -1, 0);
  assert.strictEqual(p.hp, 0);
  assert.strictEqual(p.skills[0].pp, 4);
  assert.strictEqual(e.api.gameState.battleOver, true);
});
test('R07 新局清除降华全局状态', () => {
  const e=env(), p=built(e,'pet_jydm',jids), a=pet(e,'a'); setup(e,p,a); e.api.findSkill('sk_jydm_1').onUse(p,a,e.api.createBattleContext()); e.api.gameState.selectedTeamIds=['pet_qy']; e.sandbox.startBattle(); e.api.gameState.opponentTeamIds=['pet_jydm']; e.sandbox.confirmOpponentAndBattle(); assert.strictEqual(e.api.gameState.forceSkillElement,null); assert.strictEqual(e.api.gameState.jianghuaBuff,null);
});
test('战报区分 PP 耗尽、剩余招式被封禁和受控，均不消耗额外 PP', () => {
  for (const mode of ['solo', 'developer']) {
    for (const [kind, expected] of [
      ['spent', '我方清羽的所有技能都已耗尽 PP，本回合没有出招。'],
      ['sealed', '我方清羽还有 PP 的技能都被封禁了，本回合无法出招。'],
      ['fear', '我方清羽陷入恐惧，本回合无法行动。']
    ]) {
      const e = env(), p = pet(e, '清羽'), a = pet(e, '对手');
      setup(e, p, a);
      e.api.gameState.battleMode = mode;
      p.skills[0].pp = 0;
      if (kind === 'sealed') p.skills.push({ ...skill('暂不可用'), jianghuaSealedTurns: new Set([1]) });
      if (kind === 'fear') { p.status = 'fear'; p.statusTurns = 2; }
      const before = p.skills.map(s => s.pp);
      turn(e, -1, 0);
      assert.deepStrictEqual(p.skills.map(s => s.pp), before);
      const reasons = e.api.gameState.messages.map(m => m.text)
        .filter(text => /^我方清羽.*本回合(?:没有出招|无法出招|无法行动)/.test(text));
      assert.deepStrictEqual(Array.from(reasons), [expected]);
    }
  }
});

test('R08 受控回合逐次自动推进，渲染不会重复排程，解控后恢复选招', () => {
  const e = loadEngine(html, { seed: 55 });
  let playerActions = 0;
  const opponentTurns = [];
  const p = pet(e, 'p', skill('queued', () => playerActions++));
  const a = pet(e, 'a', skill('opponent', () => opponentTurns.push(e.api.gameState.turnCount)));
  const reserve = pet(e, 'reserve');
  setup(e, p, a);
  const state = e.api.gameState;
  state.playerParty.push(reserve);
  state.screen = 'battle';
  state.isPlayerTurn = true;
  p.status = 'sleep';
  p.statusTurns = 2;

  const sandbox = e.sandbox;
  const actions = makeEl();
  Object.defineProperty(actions, 'innerHTML', { set() { actions.children.length = 0; } });
  const originalQuery = sandbox.document.querySelector;
  sandbox.document.querySelector = selector => selector === '#battle-actions' ? actions : originalQuery(selector);
  sandbox.document.createElement = () => {
    const element = makeEl();
    element.addEventListener = (event, callback) => {
      if (event === 'click') element.press = callback;
    };
    return element;
  };
  sandbox.Date = class extends Date { static now() { return e.clock.now(); } };
  sandbox.setBattlePresentation({ awaitingAction: sandbox.renderBattleActions });
  sandbox.showScreen = () => {};

  const descendants = element => element.children.flatMap(child => [child, ...descendants(child)]);
  function assertControlled() {
    const buttons = descendants(actions);
    assert.ok(buttons.some(element => element.className === 'battle-control-reason'));
    assert.ok(buttons.every(element => !element.press || element.disabled));
    assert.strictEqual(state.turnTimer, null);
  }

  for (const status of ['freeze', 'deep_sleep', 'fear', 'sleep']) {
    p.status = status;
    sandbox.renderBattleActions();
    assertControlled();
    e.api.playerUseSkill(0);
    sandbox.playerSwitch(1);
    sandbox.submitPlayerAction(null);
    assert.deepStrictEqual([state.turnCount, p.skills[0].pp, state.playerActive === p], [0, 5, true], status);
  }
  e.clock.advance(1200);
  sandbox.renderBattleActions();
  assertControlled();
  assert.deepStrictEqual([state.turnCount, p.statusTurns, p.skills[0].pp, playerActions], [0, 2, 5, 0]);

  e.clock.advance(1100);
  assert.deepStrictEqual([state.turnCount, p.statusTurns, p.skills[0].pp, playerActions], [1, 1, 5, 0]);
  assert.deepStrictEqual(opponentTurns, [1]);
  assertControlled();
  e.clock.advance(1200);
  assert.strictEqual(state.turnCount, 1);
  e.clock.advance(1100);
  assert.deepStrictEqual([state.turnCount, p.status, p.skills[0].pp, playerActions], [2, null, 5, 0]);
  assert.deepStrictEqual(opponentTurns, [1, 2]);
  assert.notStrictEqual(state.turnTimer, null);
  assert.ok(descendants(actions).some(button => button.className === 'skill-btn' && !button.disabled));
  e.api.playerUseSkill(0);
  assert.deepStrictEqual([state.turnCount, p.skills[0].pp, playerActions], [3, 4, 1]);

  p.status = 'sleep';
  p.statusTurns = 2;
  sandbox.renderBattleActions();
  e.clock.advance(1200);
  state.selectedTeamIds = ['pet_qy'];
  sandbox.startBattle();
  state.opponentTeamIds = ['pet_jydm'];
  sandbox.confirmOpponentAndBattle();
  const next = state.playerActive;
  next.bloodline = null;
  state.aiActive.bloodline = null;
  state.aiActive.skills = [skill('new-opponent')];
  next.status = 'sleep';
  next.statusTurns = 2;
  next.skills.forEach(move => { move.pp = 0; });
  sandbox.renderBattleActions();
  assertControlled();
  e.clock.advance(1200);
  assert.deepStrictEqual([state.turnCount, next.statusTurns], [0, 2]);
  e.clock.advance(1100);
  assert.deepStrictEqual([state.turnCount, next.statusTurns], [1, 1]);
});
test('先手控制拦截已选换宠，受控倒下照常替补', () => {
  const e = env();
  const p = pet(e, 'p'), reserve = pet(e, 'reserve');
  const a = pet(e, 'a', skill('fear', (u, t, ctx) => ctx.applyStatus(t, 'fear', { turns: 2 }), 15));
  setup(e, p, a);
  const state = e.api.gameState;
  state.playerParty.push(reserve);
  state.isPlayerTurn = true;
  e.sandbox.playerSwitch(1);
  assert.strictEqual(state.turnCount, 1);
  assert.strictEqual(state.playerActive, p);
  assert.strictEqual(p.status, 'fear');

  a.skills[0].onUse = (u, t, ctx) => {
    assert.strictEqual(t.status, 'fear');
    ctx.doFixedDamage(t, t.hp, u);
  };
  turn(e, -1, 0);
  assert.strictEqual(state.turnCount, 2);
  assert.strictEqual(state.playerActive, reserve);
});
test('残念记录本次扣 PP 后的数值', () => {
  const e=env(), p=built(e,'pet_qy',qids), a=pet(e,'a'); setup(e,p,a); p.bloodlineData={mode:'清念',turnCount:0,qfzn:0,healCount:0}; turn(e); assert.strictEqual(p.bloodlineData.qy3SavedPP,5); assert.strictEqual(p.skills[0].pp,0);
});
test('残念只在清念→残脉→清念完整循环恢复一次', () => {
  const e=env(), p=built(e,'pet_qy',qids), a=pet(e,'a'); setup(e,p,a); p.bloodlineData={mode:'清念',turnCount:0,qfzn:0,healCount:0}; const ctx=e.api.createBattleContext(); e.api.executeSkillTurn(p,a,p.skills[0],'player'); const saved=p.bloodlineData.qy3SavedPP; assert.strictEqual(saved,5);
  p.skills[2].onUse(p,a,ctx); assert.strictEqual(p.bloodlineData.qy3SavedPP,saved); p.skills[0].pp=0;
  p.skills[1].onUse(p,a,ctx); assert.strictEqual(p.bloodlineData.mode,'残脉'); p.skills[2].onUse(p,a,ctx); assert.strictEqual(p.skills[0].pp,saved); p.skills[0].pp=0; p.skills[2].onUse(p,a,ctx); assert.notStrictEqual(p.skills[0].pp,saved);
});
test('明念四招事件消费后无新动作不重复叠印且保留累计次数', () => {
  const e=env(), p=built(e,'pet_jydm',jids), a=pet(e,'a'); setup(e,p,a); const ctx=e.api.createBattleContext(); p.bloodlineData={marks:0,marked:false,markTurns:0,used:{},jianghuaTurns:0}; for (const s of p.skills) { s.onUse=()=>{}; e.api.executeSkillTurn(p,a,s,'player'); }
  assert.strictEqual(p.bloodlineData.markTarget,a); p.bloodline.onTurnStart(p,ctx); assert.strictEqual(p.bloodlineData.marks,0); for (const s of p.skills) assert.strictEqual(p.skillUseCounts[s.id],1);
});
test('清念沉脉敌方未出招时不自动削弱', () => {
  const e=env(), p=built(e,'pet_qy',qids), a=pet(e,'a'); setup(e,p,a); p.bloodlineData={mode:'清念',turnCount:0,qfzn:0,healCount:0}; p.skills[2].onUse(p,a,e.api.createBattleContext()); const effect=p.turnEffects.find(x=>x.name==='清念沉脉'); const count=effect.turnsLeft; for(let i=0;i<count;i++) e.sandbox.processTurnEffects(p); assert.strictEqual(a.dmgMod,1); assert.ok(!a.prioPenalty);
});

test('沉脉时长计入本次普通扣PP与清空本技能PP，不计其他技能损失', () => {
  function duration(otherPp) {
    const e=env(), p=built(e,'pet_qy',qids), a=pet(e,'a'); setup(e,p,a);
    p.bloodlineData={mode:'清念',turnCount:0,qfzn:0,healCount:0}; p.skills[0].pp=otherPp; p.skills[2].pp=4; p.skillPPCostMult=2;
    e.api.executeSkillTurn(p,a,p.skills[2],'player');
    return p.turnEffects.find(x=>x.name==='清念沉脉').turnsLeft;
  }
  // 出招扣2，技能内先回复3后剩5，再清空5：1+2+5=8。
  assert.strictEqual(duration(0),8); assert.strictEqual(duration(6),8);
});
test('沉脉保持零 PP 等待自身结算，结算后对方在 4 回合内出招会受到削弱', () => {
  const e = env(), p = built(e, 'pet_qy', ['sk_qy_5', 'sk_qy_2']), a = pet(e, 'opponent');
  setup(e, p, a);
  e.sandbox.enterQingyuMode(p, '清念');
  p.bloodlineData.qfzn = 2;
  const [channel, wing] = p.skills;
  wing.pp -= 4;
  turn(e);
  assert.strictEqual(channel.pp, 0);
  assert.strictEqual(p.bloodlineData.qfzn, 2);
  assert.ok(wing.pp > wing.maxPp - 4, '其他招仍可回复 PP');
  assert.ok(!e.sandbox.canSelectSkill(channel));
  turn(e, 1, 0);
  assert.strictEqual(channel.pp, 0, '期间再次出翼系也不会回填沉脉');
  while (e.api.gameState.turnCount < 8) turn(e, -1, -1);
  assert.strictEqual(channel.pp, 0);
  assert.strictEqual(a.qingnianWindowEnd, undefined);
  const observed = [];
  a.skills[0].pp = a.skills[0].maxPp;
  a.skills[0].onUse = () => observed.push(channel.pp);
  turn(e, -1, 0);
  assert.deepEqual(observed, [0], '第九回合实际行动时仍未回复');
  assert.equal(a.skills[0].qingnianPriorityLoss, undefined);
  assert.ok(channel.pp > 0, '自身结算回复 PP');
  assert.strictEqual(p.bloodlineData.qingnianChannel, undefined);
  assert.strictEqual(a.qingnianWindowEnd, 13);
  for (let round = 10; round <= 14; round++) {
    a.skills[0].pp = a.skills[0].maxPp;
    turn(e, -1, 0);
    assert.equal(a.skills[0].qingnianPriorityLoss, Math.min(round - 9, 4));
  }
});

test('沉脉后手锁定刚换上来的对手，计入发动当回合删掉的 5 PP', () => {
  const e = env(), q = built(e, 'pet_qy', ['sk_qy_5']);
  const outgoing = pet(e, 'outgoing'), incoming = pet(e, 'incoming');
  setup(e, outgoing, q);
  const state = e.api.gameState;
  Object.assign(incoming.skills[0], { pp: 8, maxPp: 8 });
  incoming.lastUsedSkillId = incoming.skills[0].id;
  state.playerParty.push(incoming);
  Object.assign(state, { field: 'dream', fieldTurns: 2, pendingPlayerAction: { kind: 'switch', user: outgoing, incoming } });
  turn(e, -1, 0);
  assert.equal(incoming.skills[0].pp, 3);
  while (state.turnCount < 9) turn(e, -1, -1);
  assert.equal(q.skills[0].pp, 6, '双方分别减少 6 和 5，11 ÷ 2 四舍五入为 6');
});

test('沉脉先手锁定离场的原对手，按第八回合末的场下 PP 结算', () => {
  const e = env(), q = built(e, 'pet_qy', ['sk_qy_5']);
  const locked = pet(e, 'locked'), incoming = pet(e, 'incoming');
  setup(e, locked, q);
  const state = e.api.gameState;
  Object.assign(locked.skills[0], { pp: 8, maxPp: 8 });
  locked.lastUsedSkillId = locked.skills[0].id;
  state.playerParty.push(incoming);
  state.pendingPlayerAction = { kind: 'switch', user: locked, incoming };
  turn(e, -1, 0);
  assert.equal(state.playerActive, incoming);
  assert.equal(locked.skills[0].pp, 3);
  while (state.turnCount < 7) turn(e, -1, -1);
  incoming.skills[0].onUse = () => e.sandbox.gainPP(locked, locked.skills[0], 3);
  turn(e, 0, -1);
  assert.equal(locked.skills[0].pp, 6);
  incoming.skills[0].onUse = () => e.api.createBattleContext().deletePP(locked, 0, 6);
  turn(e, 0, -1);
  assert.equal(locked.skills[0].pp, 0);
  assert.equal(q.skills[0].pp, 4, '第八回合末清羽少 6、锁定对手少 2，替补选招消耗的 PP与第九回合删 PP 均不计');
  turn(e, 0, -1);
  assert.equal(incoming.skills[0].qingnianPriorityLoss, 1);
  assert.equal(locked.skills[0].qingnianPriorityLoss, undefined);
});

test('清念低 PP 回满需要非零 PP 与至少一层清风之念', () => {
  const e = env(), p = built(e, 'pet_qy', []), a = pet(e, 'opponent');
  setup(e, p, a);
  e.sandbox.enterQingyuMode(p, '清念');
  const move = { ...skill('four-pp'), maxPp: 4, pp: 1 };
  p.skills.push(move);
  const ctx = e.api.createBattleContext();
  p.bloodline.onSkillUse(p, a, ctx, move);
  assert.strictEqual(move.pp, 1);
  p.bloodlineData.qfzn = 2;
  e.api.executeSkillTurn(p, a, move, 'player');
  assert.strictEqual(move.pp, 0);
  assert.strictEqual(p.bloodlineData.qfzn, 2);

  move.pp = 1;
  p.bloodline.onSkillUse(p, a, ctx, move);
  assert.strictEqual(move.pp, 4);
  assert.strictEqual(p.bloodlineData.qfzn, 1);
});

test('明念第二轮须四招均有新使用才再次加印', () => {
  const e=env(), p=built(e,'pet_jydm',jids), a=pet(e,'a'); setup(e,p,a);
  p.bloodlineData={marks:0,marked:false,markTurns:0,used:{},jianghuaTurns:0}; const ctx=e.api.createBattleContext();
  for(const s of p.skills) { s.onUse=()=>{}; e.api.executeSkillTurn(p,a,s,'player'); }
  assert.strictEqual(p.bloodlineData.markTarget,a); assert.strictEqual(p.bloodlineData.marks,0);
  e.api.executeSkillTurn(p,a,p.skills[0],'player'); p.bloodline.onTurnStart(p,ctx); assert.strictEqual(p.bloodlineData.marks,0);
  for(const s of p.skills.slice(1)) e.api.executeSkillTurn(p,a,s,'player');
  p.bloodline.onTurnStart(p,ctx); assert.strictEqual(p.bloodlineData.marks,1);
  for(const s of p.skills) assert.strictEqual(p.skillUseCounts[s.id],2);
});
test('降华开始前旧出招不触发快捷印，窗口中新出招可以触发', () => {
  const e=env(), p=built(e,'pet_jydm',jids), a=pet(e,'a'); setup(e,p,a);
  p.bloodlineData={marks:0,marked:false,markTurns:0,used:{},jianghuaTurns:0}; const ctx=e.api.createBattleContext();
  p.skills[0].onUse=()=>{}; e.api.executeSkillTurn(p,a,p.skills[0],'player');
  // 直接调用 onUse 开窗，未经过执行入口登记新事件，隔离检查窗口前的旧记录。
  e.api.findSkill('sk_jydm_1').onUse(p,a,ctx); p.bloodline.onTurnStart(p,ctx); assert.strictEqual(p.bloodlineData.marks,0);
  e.api.executeSkillTurn(p,a,p.skills[0],'player'); p.bloodline.onTurnStart(p,ctx);
  assert.strictEqual(p.bloodlineData.markTarget,a); assert.strictEqual(p.bloodlineData.marks,0); assert.strictEqual(p.skillUseCounts[p.skills[0].id],2);
});
test('创世神钟受威力伤害后封锁攻击者下一回合血脉与回合效果的PP回复', () => {
  const e=env(), p=pet(e,'attacker'), a=built(e,'pet_bmhs',[]); setup(e,p,a);
  p.skills[0].pp=2; const seen=[]; const ctx=e.api.createBattleContext();
  p.bloodline={onTurnStart(u) { seen.push(['bloodline',e.sandbox.gainPP(u,u.skills[0],1),u.skills[0].pp]); }};
  ctx.addTurnEffect(p,'测试回复',1,u=>seen.push(['effect',e.sandbox.gainPP(u,u.skills[0],1),u.skills[0].pp]));
  ctx.doDamage(p,a,40,'physical','normal'); assert.strictEqual(p.blockPPRecoveryOnTurn,1);
  assert.equal(e.sandbox.isPPRecoveryBlocked(p),false, '命中当回合仍可回复');
  p.skills[0].onUse = (u,t,c) => seen.push(['action',e.sandbox.gainPP(u,u.skills[0],1),u.skills[0].pp]);
  turn(e); assert.deepStrictEqual(seen,[['bloodline',0,1],['effect',0,1],['action',0,1]]);
  e.api.gameState.turnCount++;
  assert.equal(e.sandbox.gainPP(p,p.skills[0],1),1);
});

// 压缩计时，让第一回合双方行动后结算，第二至第五回合为窗口。
function qingnianFixture(enemySkills) {
  const e=env(), order=[];
  const p=pet(e,'owner',skill('owner-idle',()=>order.push('owner'),8,30),200), a=pet(e,'enemy',null,80);
  p.skills[0].maxPp=30; p.skills.push({...e.api.findSkill('sk_qy_5')}); a.skills=enemySkills; setup(e,p,a);
  p.maxHp=p.hp=100000; a.maxHp=a.hp=100000; e.myMath.random=()=>0.5;
  p.skills[1].onUse(p,a,e.api.createBattleContext());
  p.turnEffects.find(x=>x.name==='清念沉脉').turnsLeft=1;
  return {e,p,a,order};
}
function powerSkill(id, damageLog, fixedLog) {
  return {id,name:id,element:'normal',category:'physical',power:100,accuracy:100,priority:8,pp:30,maxPp:30,
    onUse(u,t,c) { damageLog.push(c.doDamage(u,t,100,'physical','normal').damage); if(fixedLog) { const before=t.hp; c.doFixedDamage(t,30,u); fixedLog.push(before-t.hp); } }};
}
test('沉脉窗口前后真实出招：威力30%→50%封顶、未使用招无影响、固伤不变', () => {
  const hits=[], fixed=[], other=[]; const a0=powerSkill('power-a',hits,fixed), a1=powerSkill('power-b',other);
  const {e}=qingnianFixture([a0,a1]);
  // 窗口前、窗口第1/2/3回合：同一招重复；第4回合使用另一招；之后再用第一招。
  turn(e,0,0); turn(e,0,0); turn(e,0,0); turn(e,0,0);
  assert.strictEqual(a0.qingnianPowerLoss,0.5); assert.ok(!a1.qingnianPowerLoss);
  turn(e,0,1); turn(e,0,0);
  assert.strictEqual(a1.qingnianPowerLoss,0.3); assert.strictEqual(a0.qingnianPowerLoss,0.5);
  assert.ok(Math.abs(hits[1]/hits[0]-0.7)<0.04,`first=${hits[0]} reduced=${hits[1]}`);
  for(const x of hits.slice(2)) assert.ok(Math.abs(x/hits[0]-0.5)<0.04,`first=${hits[0]} reduced=${x}`);
  assert.ok(Math.abs(other[0]/hits[0]-0.7)<0.04); assert.deepStrictEqual(fixed,[30,30,30,30,30]);
});
test('沉脉变化招每次使用永久减自身先手，窗口结束后不再增加', () => {
  const orders=[]; const st=skill('status',(u,t)=>orders.push('enemy'),9,30); st.maxPp=30;
  const unused=skill('unused',()=>{},9,30); unused.maxPp=30;
  const {e,p,order}=qingnianFixture([st,unused]); p.skills[0].onUse=()=>orders.push('owner');
  function step() { orders.length=0; turn(e,0,0); return orders.join(','); }
  assert.strictEqual(step(),'enemy,owner'); // 窗口前
  assert.strictEqual(step(),'enemy,owner'); // 窗口第1回合：当次顺序已确定
  assert.strictEqual(st.qingnianPriorityLoss,1);
  assert.strictEqual(step(),'owner,enemy'); assert.strictEqual(st.qingnianPriorityLoss,2);
  step(); step(); assert.strictEqual(st.qingnianPriorityLoss,4); assert.ok(!unused.qingnianPriorityLoss);
  assert.strictEqual(step(),'owner,enemy'); assert.strictEqual(st.qingnianPriorityLoss,4);
});
test('新战斗实例不继承旧实例的沉脉技能削弱', () => {
  const source=env(), old=built(source,'pet_jydm',jids);
  old.skills[0].category='physical'; old.skills[0].power=100; old.skills[0].onUse=()=>{};
  old.skills[1].category='status'; old.skills[1].onUse=()=>{};
  const {e}=qingnianFixture(old.skills); turn(e,0,0); turn(e,0,0); turn(e,0,1);
  assert.strictEqual(old.skills[0].qingnianPowerLoss,0.3); assert.strictEqual(old.skills[1].qingnianPriorityLoss,1);
  const next=built(e,'pet_jydm',jids); assert.ok(!next.skills[0].qingnianPowerLoss); assert.ok(!next.skills[1].qingnianPriorityLoss);
});

test('沉脉削弱适用于传统威力技能的真实伤害', () => {
  const legacy={id:'legacy',name:'legacy',element:'normal',category:'physical',power:100,accuracy:100,priority:8,pp:30,maxPp:30};
  const {e,p}=qingnianFixture([legacy]);
  function hit() { const before=p.hp; turn(e,0,0); return before-p.hp; }
  const baseline=hit(), reduced=hit(), capped=hit();
  assert.ok(Math.abs(reduced/baseline-0.7)<0.04,`baseline=${baseline} reduced=${reduced}`);
  assert.ok(Math.abs(capped/baseline-0.5)<0.04,`baseline=${baseline} reduced=${capped}`);
});
test('沉脉对未命中出招生效，但零PP或受控取消的行动不触发', () => {
  const e=env(), p=pet(e,'p'), a=pet(e,'a'); setup(e,p,a); e.myMath.random=()=>0.5;
  const s=powerSkill('miss',[]); s.accuracy=1; p.skills=[s]; p.qingnianWindowEnd=3;
  e.api.executeSkillTurn(p,a,s,'player'); assert.strictEqual(s.qingnianPowerLoss,0.3);
  s.pp=0; e.api.executeSkillTurn(p,a,s,'player'); assert.strictEqual(s.qingnianPowerLoss,0.3);
  s.pp=2; p.status='sleep'; e.api.executeSkillTurn(p,a,s,'player'); assert.strictEqual(s.qingnianPowerLoss,0.3);
});
test('先手或后手删空都立即发动降华，正常行动与沉脉削弱照常结算', () => {
  for (const priority of [15, 5]) {
    const e = env(), order = [];
    const p = pet(e, 'p', skill('删降华', (owner, target, ctx) => {
      order.push('删前');
      ctx.deletePP(target, 0, 1);
      assert.equal(target.bloodlineData.jianghuaCasts, 1);
      order.push('删后');
      ctx.applyStatus(target, 'freeze');
      assert.equal(target.status, null);
    }, priority));
    const a = built(e, 'pet_jydm', ['sk_jydm_1']);
    a.skills.push(skill('已选招', () => order.push('正常出招')));
    setup(e, p, a);
    a.qingnianWindowEnd = 4;
    turn(e, 0, 1);
    assert.deepEqual(order, priority === 15 ? ['删前','删后','正常出招'] : ['正常出招','删前','删后']);
    assert.equal(a.skills[0].qingnianPriorityLoss, 1);
    assert.equal(a.skills[1].useCount, 1);
  }
});

function microSealFixture() {
  const e = env();
  const p = built(e, 'pet_qingling', ['sk_ql_1']);
  p.skills.push(skill('idle'));
  const hits = [];
  const attack = {
    ...skill('power', (user, target, ctx) => {
      hits.push({ target, damage: ctx.doDamage(user, target, 40, 'special', 'fire').damage });
    }, 5),
    category: 'special',
    element: 'fire',
    power: 40
  };
  const a = pet(e, 'enemy', attack);
  setup(e, p, a);
  return { e, p, a, attack, hits };
}

test('20 秒超时从可用招随机选一格，打开换宠与刷新动作栏都不延时', () => {
  for (const [random, expected] of [[0, '左'], [0.99, '右']]) {
    const e = env(), p = pet(e, 'p'), a = pet(e, 'a', null);
    const actions = [];
    p.skills = ['空', '左', '封', '右'].map(name => skill(name, () => actions.push(name)));
    p.skills[0].pp = 0;
    p.skills[2].jianghuaSealedTurns = new Set([1]);
    setup(e, p, a);
    const state = e.api.gameState;
    state.isPlayerTurn = true;
    state.playerParty.push(pet(e, 'bench'));
    e.sandbox.Date = class extends Date { static now() { return e.clock.now(); } };
    e.myMath.random = () => random;
    e.sandbox.startTurnTimer();
    e.clock.advance(15000);
    e.sandbox.showSwitchPanel();
    assert.equal(state.waitingForSwitch, true);
    e.sandbox.startTurnTimer();
    e.clock.advance(4999);
    assert.equal(state.turnCount, 0);
    e.clock.advance(1);
    assert.deepEqual(actions, [expected]);
    assert.equal(state.waitingForSwitch, false);
    assert.equal(state.playerActive, p);
    assert.equal(p.skills.find(move => move.name === expected).pp, 4);
    assert.ok(state.messages.some(message => message.text.includes('选招超时，随机选中「' + expected + '」')));
  }
});

test('手动选招先于截止时，旧倒计时不会再提交一次', () => {
  const e = env(), p = pet(e, 'p'), a = pet(e, 'a', null);
  setup(e, p, a);
  e.api.gameState.isPlayerTurn = true;
  e.sandbox.Date = class extends Date { static now() { return e.clock.now(); } };
  e.sandbox.startTurnTimer();
  e.clock.advance(19999);
  e.api.playerUseSkill(0);
  e.clock.advance(1);
  assert.equal(e.api.gameState.turnCount, 1);
  assert.equal(p.skills[0].pp, 4);
});

for (const [petId, source, name] of [
  ['pet_qy', 'sk_qy_2', '轻风散魂'], ['pet_qingling', 'sk_ql_3', '封灵千噬'],
  ['pet_jydm', 'sk_jydm_2', '化念作刃'], ['pet_bmhs', 'sk_cszn', '创世之能']
]) {
  test(name + '只由其他出招带出当回合的段数，清翎先手可以打断', () => {
    for (const interrupt of [false, true]) {
      const e = env(), p = built(e, petId, [source]), q = built(e, 'pet_qy', ['sk_qy_1']);
      setup(e, p, q);
      p.bloodline = q.bloodline = null;
      p.bloodlineData = { mode: '清念', qfzn: 1 };
      q.bloodlineData = { mode: '清念', qfzn: 3 };
      p.hp = p.maxHp = q.hp = q.maxHp = 10000;
      q.element = 'normal';
      p.skills.push(skill('引招', () => {}));
      turn(e, 0, -1);
      assert.ok(p.skillContinuations.has(source));
      turn(e, interrupt ? 1 : -1, interrupt ? 0 : -1);
      assert.equal(p.skillContinuations.has(source), !interrupt);
      if (source === 'sk_cszn') p.hp = 2000;
      turn(e, 1, -1);
      const messages = e.api.gameState.messages.map(m => m.text);
      assert.equal(messages.some(text => text.includes('带出「' + name + '」第 2')), false);
      assert.equal(messages.some(text => text.includes('【引招】带出「' + name + '」第 3')), !interrupt);
      if (source === 'sk_ql_3') {
        assert.equal(messages.some(text => text.includes('封灵千噬进入末回合结算')), !interrupt);
      }
      if (source === 'sk_cszn') {
        assert.equal(p.skills[0].pp, interrupt ? 2 : 0);
        assert.equal(p.creationSpeedSources.size, 0);
        assert.equal(q.creationSpeedSources.size, 0);
        assert.equal(p.bloodlineData.creationActive, false);
      }
    }
  });
}

test('清翎打断保留清念沉脉，清羽镜像仍能走完取样和回复', () => {
  const e = env(), p = built(e, 'pet_qy', ['sk_qy_5']), q = built(e, 'pet_qy', ['sk_qy_1']);
  setup(e, p, q);
  q.bloodlineData = { mode: '清念', qfzn: 3 };
  turn(e, 0, -1);
  turn(e, -1, 0);
  assert.ok(p.bloodlineData.qingnianChannel);
  assert.equal(p.skills[0].pp, 0);
  while (e.api.gameState.turnCount < 9) turn(e, -1, -1);
  assert.equal(p.skills[0].pp, 4, '清羽少 6 PP，原目标少 1 PP');
  assert.equal(q.qingnianWindowEnd, 13);
});

test('微灵封体威力免疫覆盖发动后和整个下回合，包括回合末被动', () => {
  const { e, p, a, attack, hits } = microSealFixture();
  const ctx = e.api.createBattleContext();
  assert.ok(e.sandbox.calcDamage(a, p, attack).damage > 0, '发动前可受威力伤害');
  turn(e);
  assert.equal(hits[0].damage, 0, '发动当回合拦截后手威力伤害');
  assert.equal(e.sandbox.calcDamage(a, p, attack).damage, 0, '传统威力伤害入口也受保护');

  const before = p.hp;
  ctx.doFixedDamage(p, 20, a);
  assert.equal(before - p.hp, 20, '固定伤害照常结算');

  const openingHits = [], lateHits = [];
  ctx.addTurnEffect(a, '开场威力测试', 1, () => {
    openingHits.push(ctx.doDamage(a, p, 40, 'special', 'fire').damage);
  });
  a.skills.push(skill('sk_jydm_1', (u, t, c) => {
    lateHits.push(c.doDamage(u, t, 40, 'special', 'fire').damage);
  }));
  a.bloodline = { name: '明念' };
  const attackAction = attack.onUse;
  attack.onUse = (user, target, ctx) => {
    attackAction(user, target, ctx);
    e.api.gameState.afterActions.push(() => ctx.deletePP(user, user.skills.length - 1, 5));
  };
  turn(e, 1);
  attack.onUse = attackAction;
  assert.deepEqual(openingHits, [0], '下一回合开场');
  assert.equal(hits[1].damage, 0, '下一回合行动');
  assert.deepEqual(lateHits, [0], '下一回合末的被动仍在免疫期限内');
  assert.ok(e.sandbox.calcDamage(a, p, attack).damage > 0, '下回合结算结束即到期');
  turn(e, 1);
  assert.ok(hits[2].damage > 0, '第三回合恢复承受威力伤害');
});

test('微灵封体不能靠自身连用，换下后威力免疫按全局回合到期', () => {
  const { e, p, a, attack, hits } = microSealFixture();
  const state = e.api.gameState, bench = pet(e, 'bench');
  state.playerParty.push(bench);
  turn(e);
  assert.equal(p.skills[0].pp, 0);
  assert.equal(e.sandbox.canSelectSkill(p.skills[0]), false);
  state.pendingPlayerAction = { kind: 'switch', user: p, incoming: bench };
  turn(e);
  assert.equal(hits[1].target, bench);
  assert.ok(hits[1].damage > 0, '免疫不转给换上来的宠物');
  assert.ok(e.sandbox.calcDamage(a, p, attack).damage > 0, '场下的清灵也在回合末到期');
});

test('打断连续技能时微灵封体的限时威力免疫继续生效', () => {
  const { e, p, a, attack } = microSealFixture();
  turn(e);
  e.sandbox.interruptSkillContinuations(p);
  assert.equal(e.sandbox.calcDamage(a, p, attack).damage, 0);
  assert.equal(e.sandbox.hasStatusImmunity(p, 'freeze'), true, '永久防控仍有效');
});
if(failed) { console.error(`${failed} regression(s) failed`); process.exitCode=1; }
