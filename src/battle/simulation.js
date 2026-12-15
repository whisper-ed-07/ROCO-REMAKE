// 单机同步推演。只有游戏注册的技能脚本和声明为可推演的扩展可以在副本中运行。
function canSimulateBattle() {
  for (const pet of [...gameState.playerParty, ...gameState.aiParty]) {
    // 未声明依赖的延迟闭包可能仍指向真局，退回只读评分。
    const unbound = fn => fn && !battleBindings.has(fn);
    if (pet.turnEffects.some(e => unbound(e.onTick) || unbound(e.onExpire))) return false;
    for (const seq of pet.skillContinuations.values()) {
      if (unbound(seq.onUse) || unbound(seq.onEnd)) return false;
    }
    for (const lock of pet.statusImmunitySources?.values() || []) {
      if (unbound(lock.active)) return false;
    }
    if (pet.bloodline && Object.values(pet.bloodline).some(v => typeof v === "function") &&
        !pet.bloodline.simulationSafe &&
        !DEFAULT_PETS.some(p => p.bloodline === pet.bloodline)) return false;
    for (const move of pet.skills) {
      if (move.onUse && !move.simulationSafe &&
          !DEFAULT_SKILLS.some(s => s.id === move.id && s.onUse === move.onUse)) return false;
    }
  }
  return true;
}

// 保留原型、循环引用、Map 键和 Set 成员的身份。技能定义函数共享，延迟回调重绑。
function copyBattleGraph(root) {
  const seen = new Map();
  function copy(value) {
    if (value === null || (typeof value !== "object" && typeof value !== "function")) return value;
    if (seen.has(value)) return seen.get(value);
    if (typeof value === "function") {
      const binding = battleBindings.get(value);
      if (!binding) return value;
      const rebound = bindBattleEffect(binding.callback, ...binding.dependencies.map(copy));
      seen.set(value, rebound);
      return rebound;
    }
    const result = value instanceof Map ? new Map() : value instanceof Set ? new Set() :
      Array.isArray(value) ? [] : Object.create(Object.getPrototypeOf(value));
    seen.set(value, result);
    if (value instanceof Map) {
      for (const [key, item] of value) result.set(copy(key), copy(item));
    } else if (value instanceof Set) {
      for (const item of value) result.add(copy(item));
    } else {
      for (const key of Object.keys(value)) {
        if (value instanceof BattlePet && STAGE_FIELDS.includes(key) &&
            Object.getOwnPropertyDescriptor(value, key).set) {
          defineReactiveStage(result, key, value[key]);
        } else if (["playerActive", "aiActive", "playerParty", "aiParty"].includes(key) &&
            Object.getOwnPropertyDescriptor(value, key).get) {
          Object.defineProperty(result, key, Object.getOwnPropertyDescriptor(value, key));
        } else result[key] = copy(value[key]);
      }
    }
    return result;
  }
  return copy(root);
}

function withBattleSimulation(seed, run) {
  const live = gameState, handlers = battlePresentation;
  // 排除界面、计时器和未结算输入，保留回溯技能依赖的历史。
  const root = {};
  for (const key of Object.keys(live)) {
    if (!["messages", "turnTimer", "pendingPlayerAction", "pendingPlayerSkill", "pendingAISkill",
        "pendingAISwitch", "pendingFirstMove"].includes(key)) root[key] = live[key];
  }
  const branch = copyBattleGraph(root);
  Object.assign(branch, {
    messages: [], turnTimer: null,
    simulationRandom() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
  });
  try {
    gameState = branch;
    battlePresentation = {};
    return run(branch);
  } finally {
    battlePresentation = handlers;
    gameState = live;
  }
}

// 动作用槽号传递，避免把真实宠物或技能对象放进分支。
function simulateBattleRound(ours, reply) {
  if (!gameState.simulationRandom) throw new Error("推演必须在战斗副本内运行");
  const { playerActive: player, aiActive: ai } = gameState;
  gameState.pendingPlayerAction = reply.reserve != null
    ? { kind: "switch", user: player, incoming: gameState.playerParty[reply.reserve] }
    : reserveSkillAction(player, player.skills[reply.slot], gameState.turnCount + 1);
  gameState.pendingPlayerSkill = null;
  gameState.pendingAISkill = ours.slot ?? -1;
  gameState.pendingAISwitch = ours.reserve != null
    ? { kind: "switch", user: ai, incoming: gameState.aiParty[ours.reserve] } : null;
  settleBattleRound();
}

function rocoPositionValue() {
  if (gameState.battleOver) return gameState.battleResult === "ai-win" ? 20000 :
    gameState.battleResult === "player-win" ? -20000 : 0;
  function team(party, active) {
    let value = 0;
    for (const pet of party) {
      if (pet.isFainted()) continue;
      const cap = pet.maxHp + (pet.maxHpBonus || 0);
      value += 350 + 500 * pet.hp / cap + 0.25 * Math.min(cap, pet.shield);
      value += 3 * totalSkillPP(pet);
      if (pet !== active) continue;
      value += 12 * STAGE_FIELDS.reduce((sum, key) => sum + pet[key], 0);
      if (hasActionBlockingStatus(pet)) value -= 120;
      else if (pet.status || pet.poisoned) value -= 35;
      if (!pet.skills.some(canSelectSkill)) value -= 80;
    }
    return value;
  }
  return team(gameState.aiParty, gameState.aiActive) - team(gameState.playerParty, gameState.playerActive);
}

function rocoSlot(move, pet, party) {
  return move?.kind === "switch" ? { reserve: party.indexOf(move.incoming) } : { slot: pet.skills.indexOf(move) };
}

function rocoRollout(action, reply, seed) {
  return withBattleSimulation(seed, state => {
    const target = state.playerActive, user = state.aiActive;
    const move = user.skills[action.slot];
    const repeat = move && !totalSkillPP(target) ? user.oppConsecutive[move.id] || 0 : 0;
    const health = target.hp + target.shield;
    simulateBattleRound(action, reply);
    const first = rocoPositionValue();
    if (state.battleOver) return first;
    const ai = state.aiActive, player = state.playerActive;
    // 次回合按新局面重新决策，不递归打开搜索树。
    const next = estimateLittleRocoAction(ai, player);
    let response = hasActionBlockingStatus(player) ? null : chooseSoloSkill(player, ai);
    if (!response && !hasActionBlockingStatus(player) && !(player.bindTurns > 0) && !hasSwitchLock(player, false)) {
      const incoming = state.playerParty.find(p => p !== player && !p.isFainted() && p.skills.some(canSelectSkill));
      if (incoming) response = { kind: "switch", incoming };
    }
    simulateBattleRound(rocoSlot(next, ai, state.aiParty), rocoSlot(response, player, state.playerParty));
    // 对方耗空 PP 后，若同招反复无法压低精力与护盾，尝试其他破局方式。
    const stalled = repeat >= 2 && !state.battleOver && state.playerActive === target &&
      target.hp + target.shield >= health;
    return 0.35 * first + 0.65 * rocoPositionValue() - (stalled ? Math.min(300, repeat * 30) : 0);
  });
}

function rocoStalledAgainst(target) {
  if (totalSkillPP(target) || gameState.snapshots.length < 8 || target.shield > 0) return false;
  const slot = gameState.playerParty.indexOf(target);
  const recent = gameState.snapshots.slice(-8);
  const hp = recent.map(snap => snap.player[slot]?.hp);
  // 用前后四回合最低精力比较，避免把回合内的扣血和回血误当成有效进展。
  return Math.min(...hp.slice(4)) >= Math.min(...hp.slice(0, 4)) - target.maxHp * 0.05;
}

function planLittleRocoAction(user, target, baseline) {
  const choices = user.skills.filter(canSelectSkill);
  if (!(user.bindTurns > 0) && !hasSwitchLock(user, false) &&
      (!choices.length || user.lastRocoEntry !== gameState.turnCount)) {
    for (const incoming of gameState.aiParty) {
      if (incoming !== user && !incoming.isFainted() && !hasActionBlockingStatus(incoming) &&
          incoming.skills.some(canSelectSkill)) choices.push({ kind: "switch", user, incoming });
    }
  }
  if (choices.length < 2) return baseline;
  const replies = littleRocoPredictions(target).map(({ skill, weight }) =>
    ({ slot: target.skills.indexOf(skill), weight }));
  if (!hasActionBlockingStatus(target) && !(target.bindTurns > 0) && !hasSwitchLock(target, false)) {
    const reserves = gameState.playerParty.filter(p => p !== target && !p.isFainted());
    if (reserves.length) {
      const best = reserves.sort((a, b) => b.hp / b.maxHp - a.hp / a.maxHp)[0];
      replies.push({ reserve: gameState.playerParty.indexOf(best), weight: replies[0].slot < 0 ? 3 : 0.5 });
    }
  }
  let best = baseline, bestScore = -Infinity;
  const stalled = rocoStalledAgainst(target);
  const total = replies.reduce((sum, r) => sum + r.weight, 0);
  for (const move of choices) {
    const action = rocoSlot(move, user, gameState.aiParty);
    const preferred = move === baseline || (move.incoming && move.incoming === baseline.incoming);
    let score = (preferred ? 20 : 0) - (move.kind === "switch" ? 35 : 0);
    if (stalled && move.kind === "switch") score += 150;
    // 同一对手行动下，所有候选共享相同起始随机序列，真实对局随机源保持不变。
    for (const [index, reply] of replies.entries()) {
      const seed = Math.imul(gameState.turnCount + 1, 2654435761) + index * 7919;
      score += reply.weight / total * rocoRollout(action, reply, seed);
    }
    if (score > bestScore) { bestScore = score; best = move; }
  }
  return best;
}
