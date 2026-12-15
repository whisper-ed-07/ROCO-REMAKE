// ---------- TURN SYSTEM V4: 先手值优先级 ----------
// 机制：默认先手值=8，先手+x = 8+x，后手-x = 8-x。双方选定技能后比较先手值，高者先动。

function setPPCostEffect(pet, source, turns, options) {
  if (!pet || turns <= 0) return;
  const effects = options.followOpponent ? (pet.opponentPPCostEffects ||= new Map()) : (pet.ppCostEffects ||= new Map());
  const effect = { ...options, throughTurn: gameState.turnCount + turns - 1 };
  effects.set(source, effect);
  return bindBattleEffect((map, key, entry) => {
    if (map.get(key) === entry) map.delete(key);
  }, effects, source, effect);
}

function getPPCostSourceLabel(source) {
  if (typeof source !== "string") return source?.skill;
  if (source === "化念中段") return "化念作刃";
  if (source === "化念双损") return "化念作刃·双损";
  return source.startsWith("光幕三损:") ? "极影光幕·三损" : source;
}

function getRequiredPPCost(pet, skill, breakdown, forecastTurn) {
  if (skill.noExtraPPCost) {
    if (breakdown) breakdown.noExtra = true;
    return 1;
  }
  const turn = forecastTurn ?? gameState.turnCount + (gameState.resolvingTurn ? 0 : 1);
  let extra = skill.extraPPCost || 0;
  let multiplier = pet.skillPPCostMult || 1;
  if (breakdown && extra > 0) breakdown.extraSource = "技能自身";
  const opponent = getActiveOpponent(pet);
  if (opponent?.lightWindThroughTurn >= turn) {
    const lightWind = getEffectiveSkillElement(pet, skill.element, forecastTurn) === "flying" ? 1 : 2;
    if (breakdown && lightWind > extra) breakdown.extraSource = "轻风散魂";
    extra = Math.max(extra, lightWind);
  }
  for (const effects of [pet.ppCostEffects, opponent?.opponentPPCostEffects]) {
    if (!effects) continue;
    for (const [source, effect] of effects) {
      if (effect.throughTurn < turn) {
        if (forecastTurn === undefined) effects.delete(source);
        continue;
      }
      if (effect.skill && effect.skill !== skill) continue;
      const factor = effect.multiplier || 1;
      if (breakdown && factor > multiplier) breakdown.multiplierSource = getPPCostSourceLabel(source);
      multiplier = Math.max(multiplier, factor);
      const amount = effect.extraFor ? effect.extraFor(skill, getEffectiveSkillElement(pet, skill.element, forecastTurn)) : effect.extra;
      if (breakdown && (amount || 0) > extra) breakdown.extraSource = getPPCostSourceLabel(source);
      extra = Math.max(extra, amount || 0);
    }
  }
  if (breakdown) { breakdown.multiplier = multiplier; breakdown.extra = extra; }
  return Math.max(1, Math.round(multiplier + extra));
}

function describePPCost(breakdown, requested, paid) {
  const parts = ["需要 " + requested + " PP"];
  if (breakdown.noExtra) parts.push("免疫额外 PP 消耗");
  if (breakdown.multiplier > 1) parts.push("基础消耗 ×" + breakdown.multiplier +
    (breakdown.multiplierSource ? "（" + breakdown.multiplierSource + "）" : ""));
  if (breakdown.extra > 0) parts.push("额外消耗 " + breakdown.extra + " PP" +
    (breakdown.extraSource ? "（" + breakdown.extraSource + "）" : ""));
  if (paid < requested) parts.push("只剩 " + paid + " PP，本次消耗 " + paid + " PP");
  return parts.join("，");
}

function isSkillSealed(skill, turn) {
  return skill?.jianghuaSealedTurns?.has(turn) === true;
}

function canSelectSkill(skill) {
  return skill?.pp > 0 && !isSkillSealed(skill, gameState.turnCount + 1);
}

function reserveSkillAction(user, skill, turn = gameState.turnCount) {
  if (!skill) return null;
  if (skill.pp <= 0 || isSkillSealed(skill, turn)) {
    traceSkillPP(user, skill, skill.pp, skill.pp, "第" + turn + "回合选招失败", undefined, skill.pp <= 0 ? "PP 已耗尽" : "技能被封禁", turn);
    return null;
  }
  const ppBefore = skill.pp;
  const breakdown = isDeveloperBattle() ? {} : null;
  const requestedCost = getRequiredPPCost(user, skill, breakdown);
  const ppCost = Math.min(ppBefore, requestedCost);
  setSkillPP(user, skill, ppBefore - ppCost, "第" + turn + "回合选定技能时消耗 PP", undefined,
    breakdown ? describePPCost(breakdown, requestedCost, ppCost) : undefined, turn);
  return { kind: "skill", user, skill, ppBefore, ppAfter: skill.pp, ppCost, requestedCost };
}

function isAwaitingPlayerAction() {
  return gameState.isPlayerTurn && !gameState.battleOver && !gameState.resolvingTurn && !battlePresentation.inputLocked?.();
}

function canSubmitPlayerAction() {
  return isAwaitingPlayerAction() && !hasActionBlockingStatus(gameState.playerActive);
}

function playerUseSkill(skillIdx) {
  if (!canSubmitPlayerAction() || gameState.waitingForSwitch) return;
  const player = gameState.playerActive;
  if (!player || player.isFainted()) return;
  const skill = player.skills[skillIdx];
  // 对手先锁定选招，避免读到我方选定技能后剩余的 PP。
  const opponentMove = gameState.battleMode === "solo" && canSelectSkill(skill)
    ? chooseOpponentSkill(gameState.aiActive, player) : undefined;
  const action = reserveSkillAction(player, skill, gameState.turnCount + 1);
  if (action) submitPlayerAction(action, opponentMove);
}

function submitPlayerAction(action, opponentMove) {
  if (!canSubmitPlayerAction() || gameState.waitingForSwitch) return;
  resolvePlayerChoice(action, opponentMove);
}

function resolveControlledPlayerRound() {
  const player = gameState.playerActive;
  if (!isAwaitingPlayerAction() || !hasActionBlockingStatus(player) || player.isFainted()) return;
  resolvePlayerChoice(null);
}

function resolvePlayerChoice(action, opponentMove) {
  gameState.pendingPlayerAction = action;
  gameState.pendingPlayerSkill = null;
  gameState.isPlayerTurn = false;
  stopTurnTimer();
  battlePresentation.actionSubmitted?.();
  aiDecideAndResolve(opponentMove);
}

function stopTurnTimer() {
  if (!gameState.simulationRandom) clearInterval(gameState.turnTimer);
  gameState.turnTimer = null;
  battlePresentation.timerStopped?.();
}

function endTurnCleanup() {
  // 回合末的被动也已结算，场上和场下的限时威力伤害免疫统一到期。
  gameState.playerParty.concat(gameState.aiParty).forEach(function(pet) {
    if (pet.powerDamageImmuneThroughTurn === gameState.turnCount) pet.powerDamageImmuneThroughTurn = -1;
  });
  gameState.isPlayerTurn = !gameState.battleOver;
  battlePresentation.refresh?.();
  if (!gameState.battleOver) battlePresentation.awaitingAction?.();
}

function aiDecideAndResolve(opponentMove) {
  if (gameState.battleOver || gameState.resolvingTurn) return;
  const { aiActive: ai, playerActive: player } = gameState;
  const skill = opponentMove === undefined ? chooseOpponentSkill(ai, player) : opponentMove;
  gameState.pendingAISwitch = skill?.kind === "switch" ? skill : null;
  gameState.pendingAISkill = ai.skills.indexOf(skill);
  resolveTurn();
}

function resolveTurn() {
  settleBattleRound();
}

function settleBattleRound() {
  if (gameState.battleOver || gameState.resolvingTurn) return;
  gameState.resolvingTurn = true;
  gameState.isPlayerTurn = false;
  try {
    battlePresentation.roundResolving?.();
    resolveTurnActions();
  } catch (error) {
    battlePresentation.roundAborted?.();
    throw error;
  } finally {
    gameState.resolvingTurn = false;
    gameState.roundActions = null;
    gameState.roundStartPP = null;
    gameState.qinglingHealBatches = null;
    gameState.afterActions = null;
    gameState.processingRoundStart = false;
    gameState.pendingPlayerAction = null;
    gameState.pendingPlayerSkill = null;
    gameState.pendingAISkill = null;
    gameState.pendingAISwitch = null;
  }
  endTurnCleanup();
  battlePresentation.roundResolved?.();
}

function resolveTurnActions() {
  var player = gameState.playerActive, ai = gameState.aiActive;
  const selected = gameState.pendingPlayerAction;
  gameState.roundStartPP = new Map([[player, totalSkillPP(player) + (selected?.ppCost || 0)], [ai, totalSkillPP(ai)]]);
  gameState.turnCount++;
  addMessage("━━━ 第 " + gameState.turnCount + " 回合 ━━━");
  for (const caster of gameState.jianghuaOwners || []) {
    if (caster.bloodlineData?.jianghuaThrough < gameState.turnCount) {
      syncMingnianMaxHP(caster);
      gameState.jianghuaOwners.delete(caster);
    }
  }
  // 在任何天气、异常或回合效果伤害前复位；场下宠物本回合也可能被换上。
  gameState.playerParty.concat(gameState.aiParty).forEach(function(pet) {
    pet.segmentIdx = 0; pet.lethalHitThisTurn = false; pet.lethalHandled = false;
    pet.immuneBackhand = false; pet.immuneBackhandEffects = false; pet.invincible = false;
  });
  [player, ai].forEach(function(pet) { pet.lastDealtDamage = pet.currentDealt || 0; pet.currentDealt = 0; });
  // 无法行动的一方不出招。选定技能时已经消耗 PP，出招不依赖之后的剩余 PP。
  const playerCanAct = selected?.kind === "switch" || player.canAct();
  const aiCanAct = !!gameState.pendingAISwitch || ai.canAct();
  const pAction = playerCanAct ? (selected || reserveSkillAction(player, player.skills[gameState.pendingPlayerSkill])) : null;
  const aAction = gameState.pendingAISwitch || (aiCanAct ? reserveSkillAction(ai, ai.skills[gameState.pendingAISkill]) : null);
  const pSkill = pAction?.skill;
  const aSkill = aAction?.skill;
  gameState.roundActions = new Map([[player, pAction], [ai, aAction]]);
  gameState.microLingAwarded = false;
  gameState.qinglingHealBatches = new Map();
  gameState.afterActions = [];

  if (!playerCanAct) tickUnableToAct(player, selected?.skill);
  if (!aiCanAct) tickUnableToAct(ai);
  for (const [pet, available, action] of [[player, playerCanAct, pAction], [ai, aiCanAct, aAction]]) {
    if (!available || action) continue;
    let reason = "本回合没有出招或换宠。";
    if (!pet.skills.length) reason = "没有可用技能，本回合没有出招。";
    else if (pet.skills.every(move => move.pp <= 0)) reason = "的所有技能都已耗尽 PP，本回合没有出招。";
    else if (pet.skills.every(move => move.pp <= 0 || isSkillSealed(move, gameState.turnCount))) {
      reason = "还有 PP 的技能都被封禁了，本回合无法出招。";
    }
    addMessage(battlePetName(pet) + reason, "action", battlePetSide(pet));
  }
  // 双方都没有行动时也照常处理持续效果和计时。
  var pPrio = pAction?.kind === "switch" ? 8 : pSkill ? getEffectiveSkillPriority(player, pSkill) : 0;
  var aPrio = aAction?.kind === "switch" ? 8 : aSkill ? getEffectiveSkillPriority(ai, aSkill) : 0;
  if (pSkill) pAction.effectivePriority = pPrio;
  if (aSkill) aAction.effectivePriority = aPrio;
  
  gameState.processingRoundStart = true;
  addMessage("回合开始结算：场地、血脉和持续效果。", "system");
  processWeather();processField();
  battlePresentation.roundStarted?.();
  createBattleContext().savePPState();
  processBloodlines();
  applyEndOfTurnEffects(player); applyEndOfTurnEffects(ai);
  processTurnEffects(player); processTurnEffects(ai);
  resolveWanguHeals();
  gameState.processingRoundStart = false;
  
  // 先手值比较；平手时速度高者先动。梦境环境下整体反转：先手值低者先动，同值速度慢者先动

  var pSpdEff = player.getStat("spd"), aSpdEff = ai.getStat("spd");
  var dreamActive = gameState.field === "dream";
  const galePreference = pAction && aAction && pPrio === aPrio ? getGaleOrderPreference(player, ai) : 0;
  var playerFirst;
  if (!pAction) playerFirst = false;
  else if (!aAction) playerFirst = true;
  else if (galePreference) playerFirst = galePreference > 0;
  else playerFirst = dreamActive
    ? ((pPrio < aPrio) || (pPrio === aPrio && pSpdEff <= aSpdEff))
    : ((pPrio > aPrio) || (pPrio === aPrio && pSpdEff >= aSpdEff));
  gameState.pendingFirstMove = playerFirst ? "player" : "ai";
  
  const firstSide = gameState.pendingFirstMove;
  const secondSide = playerFirst ? "ai" : "player";
  const firstPet = playerFirst ? player : ai, secondPet = playerFirst ? ai : player;
  const firstAction = playerFirst ? pAction : aAction, secondAction = playerFirst ? aAction : pAction;
  const firstPrio = playerFirst ? pPrio : aPrio, secondPrio = playerFirst ? aPrio : pPrio;
  if (player.isFainted() || ai.isFainted()) {
    addMessage("进入行动阶段，已有宠物在回合开始时倒下。", "system");
  } else if (firstAction) {
    const orderReason = !secondAction ? battlePetName(secondPet) + "本回合没有行动" :
      "先手值 " + fmtPriority(firstPrio) + " 对 " + fmtPriority(secondPrio) +
      (galePreference ? "，疾风中同先手值时翼系宠物优先" :
        firstPrio === secondPrio ? "，有效速度 " + (playerFirst ? pSpdEff : aSpdEff) + " 对 " + (playerFirst ? aSpdEff : pSpdEff) +
          (pSpdEff === aSpdEff ? "，相同时我方先动" : "") : "") +
      (dreamActive ? "，梦境中先手值低者优先，同值时速度慢者优先" : "");
    addMessage("先手排序：" + battlePetName(firstPet) + " 排在前面（" + orderReason + "）。", "system", firstSide);
  } else {
    addMessage("双方本回合没有行动。");
  }
  const firstIncoming = runTurnAction(firstAction, secondPet, firstSide);
  if (firstAction) battlePresentation.actionResolved?.(firstSide, firstAction, firstIncoming);
  // 主动换宠已完成时，后出手的对手以新上场宠物为目标。
  let secondIncoming = null;
  if (!player.isFainted() && !ai.isFainted()) {
    secondIncoming = runTurnAction(secondAction, firstIncoming || firstPet, secondSide);
    if (secondAction) battlePresentation.actionResolved?.(secondSide, secondAction, secondIncoming);
  } else if (!gameState.battleOver && secondAction?.kind === "skill" && !secondAction.reportedOpeningFaint) {
    const fainted = player.isFainted() ? player : ai;
    addMessage(battlePetName(secondPet) + " 的「" + secondAction.skill.name + "」未能使出，因为" + battlePetName(fainted) + "已倒下。", "action", secondSide);
  }

  for (const afterAction of gameState.afterActions) afterAction();
  resolveDimoFirstAttack(firstPet);
  resolveQinglingHealBatches();
  checkFaints();
  battlePresentation.refresh?.();
  if (!gameState.battleOver) tickEnvironments();
  for (const heal of gameState.wanguHeals) {
    if (heal.castTurn === gameState.turnCount) heal.amount = Math.abs(heal.owner.outputThisTurn - heal.opponent.outputThisTurn);
  }
  for (const owner of [player, ai]) {
    if (owner.bloodlineData?.qingnianChannel?.due) finishQingnianChannel(owner, false);
  }
  finishSkillContinuations();
  sampleQingnianEndOfRound();
  createBattleContext().saveSnapshot();
  const participants = new Set([player, ai]);
  if (firstIncoming) participants.add(firstIncoming);
  if (secondIncoming) participants.add(secondIncoming);
  participants.forEach(function(p) {
    p.lastTurnOutput = p.outputThisTurn || 0; p.outputThisTurn = 0;
    p.lastTakenSegments = p.damageTakenThisTurn.slice();
    p.lastTakenTotal = p.damageTakenThisTurn.reduce((sum, damage) => sum + damage, 0);
    p.damageTakenThisTurn = []; p.skillsUsedThisTurn = 0;
  });
  if (!gameState.battleOver && isBattleStalemate()) endBattle(null);
}

function fmtPriority(p) {
  if (p > 8) return "+" + (p - 8);
  if (p < 8) return "-" + (8 - p);
  return "±0";
}

function getRoundSkillSlot(pet, requireUse = false) {
  const action = gameState.roundActions?.get(pet);
  if (!action || action.kind !== "skill" || (requireUse && !action.used)) return -1;
  return pet.skills.indexOf(action.skill);
}

function recordRoundSkillUse(action, otherPet) {
  action.used = true;
  const { user, skill } = action;
  user.skillsUsedThisTurn = (user.skillsUsedThisTurn || 0) + 1;
  skill.useCount = (skill.useCount || 0) + 1;
  // 先手可能在后手选定技能后恢复历史 PP，实际使用时重新套用剩余次数上限。
  if (skill.useLimit && skill.pp > skill.useLimit - skill.useCount) {
    setSkillPP(user, skill, skill.pp, "校正剩余使用次数", skill.id);
  }
  user.skillUseCounts[skill.id] = (user.skillUseCounts[skill.id] || 0) + 1;
  if (user.oppConsecutive) {
    user.oppConsecutive = user.lastUsedSkillId === skill.id ? user.oppConsecutive : {};
    user.oppConsecutive[skill.id] = (user.oppConsecutive[skill.id] || 0) + 1;
  }
  user.lastUsedSkillId = skill.id;
  if (skill.power > 0) user.lastPowerSkillId = skill.id;
  recordQinglingMatchingSkills(action, otherPet);
}

function runTurnAction(action, target, who) {
  if (!action) return null;
  gameState.currentActingSide = who;
  try {
    if (action.kind === "switch") {
      resolveDimoFirstAttack(target);
      return executeSwitchAction(action, who);
    }
    executeSkillTurn(action.user, target, action.skill, who, action);
    return null;
  } finally {
    gameState.currentActingSide = null;
  }
}

function executeSkillTurn(user, target, skill, who, action) {
  const move = battlePetName(user) + " 的「" + skill.name + "」";
  const blocked = reason => addMessage(move + "未能使出，" + reason + "。", "action", who);
  if (user.isFainted() || target.isFainted()) {
    if (!action?.reportedOpeningFaint) blocked(battlePetName(user.isFainted() ? user : target) + "已倒下");
    return;
  }
  // 执行前复查在场与控制。选定技能时已经消耗 PP，出招时无需额外消耗。
  if (user !== gameState.playerActive && user !== gameState.aiActive) { blocked("使用者已离场"); return; }
  if (target !== gameState.playerActive && target !== gameState.aiActive) { blocked(battlePetName(target) + "已离场"); return; }
  if (!user.canAct()) {
    addMessage(battlePetName(user) + STATUS_MESSAGES[user.status] + "，未能使出「" + skill.name + "」。", "action", who);
    return;
  }
  if (isSkillSealed(skill, gameState.turnCount)) { blocked("技能已被封禁"); return; }
  action = action || reserveSkillAction(user, skill);
  if (!action) { blocked("技能的 PP 已耗尽"); return; }
  const ppChange = "（选招时 PP " + action.ppBefore + " → " + action.ppAfter + "）";
  if (gameState.weather === "thunderstorm" && !hasPetElement(user, "electric") && !hasStatusImmunity(user, "paralyze")) {
    createBattleContext().deletePP(user, -1, 1, "雷暴");
  }
  // 迷雾天气：主动行动结算前 80% 概率令自身混乱
  if (gameState.weather === "mist" && !hasStatusImmunity(user, "confuse") && battleRandom() < 0.8) {
    applyEffect(user, "confuse", { turns: 1, message: "迷雾缭绕，" + battlePetName(user) + " 在行动前陷入混乱！" });
  }
  var ctx = createBattleContext();
  ctx.sourceSkill = skill; ctx.sourceSkillOwner = user;
  ctx.skillPPCost = action.ppCost;
  ctx.skillPPAfter = action.ppAfter;
  ctx.wasInJianghua = user.bloodlineData?.jianghuaThrough >= gameState.turnCount;
  ctx.skillElement = getEffectiveSkillElement(user, skill.element);
  ctx.skillAction = { user, target, backhand: gameState.pendingFirstMove !== who };
  try {
    resolveSkillEffects(user, target, skill, who, action, ctx, ppChange);
    if (action.used) {
      user.bloodline?.onActionEnd?.(user, target, ctx, skill);
      triggerSkillContinuations(user, skill);
      if (gameState.weather === "dawn" && !hasPetElement(user, "light") && STAGE_FIELDS.some(stat => user[stat] !== 0)) {
        for (const stat of STAGE_FIELDS) user[stat] = 0;
        addMessage("【曙光】重置了" + battlePetName(user) + "的强化。", "status", who);
      }
    }
  } finally {
    ctx.skillAction = null;
  }
}

function resolveSkillEffects(user, target, skill, who, action, ctx, ppChange) {
  const isPlayer = who === "player";
  const userIsBackhand = gameState.pendingFirstMove !== who;
  const priorNilex = user.pendingNilex;
  const move = battlePetName(user) + " 的「" + skill.name + "」";
  const defender = battlePetName(target);
  var lastEff = 1, lastDmgVal = 0;

  // 混乱判定
  if (user.confuseTurns > 0) {
    addMessage(battlePetName(user) + " 处于混乱状态！", "status", who);
    if (battleRandom() < 0.5) {
      var selfDmg = Math.floor(((2 * user.level / 5 + 2) * 40 * (user.getStat("atk") / user.getStat("def"))) / 50 + 2);
      user.takeDamage(selfDmg);
      user.confuseTurns--;
      addMessage(move + " 因混乱自伤而未能使出" + ppChange + "。", "action", who);
      battlePresentation.refresh?.(); checkFaints(); return;
    }
  }
  
  const dodged = resolveDimoFirstAttack(target, skill);
  if (user.isFainted()) { battlePresentation.refresh?.(); checkFaints(); return; }
  recordRoundSkillUse(action, target);
  recordDimoSkillRound(user, skill);
  if (dodged) {
    addMessage(defender + " 以「化念作刃」闪避了" + move + ppChange + "。", "action", who);
    applyQingnianSuppression(user, skill);
    battlePresentation.refresh?.(); checkFaints();
    return;
  }

  const lightWindDodges = target.lightWindDodgeTurn === gameState.turnCount - 1 ||
    (target.lightWindDodgeTurn === gameState.turnCount && userIsBackhand);
  if (lightWindDodges && !skill.semiSure && skill.accuracy < 100) {
    applyQingnianSuppression(user, skill);
    addMessage(defender + " 以「轻风散魂」闪避了" + move + ppChange + "。", "action", who);
    return;
  }
  // 命中判定：半必中（semiSure）仅在对方"必定闪避"时 miss，其余必中
  const guaranteedFirst = skill.sureFirst && gameState.pendingFirstMove === who;
  const accuracy = getArenaAccuracy(user, skill);
  if (skill.semiSure) {
    if (target.sureDodge && !guaranteedFirst) {
      applyQingnianSuppression(user, skill);
      addMessage(defender + " 必定闪避了" + move + ppChange + "。", "action", who);
      if (skill.onMiss) skill.onMiss(user, target, ctx);
      return;
    }
  } else if (accuracy < 100 && (accuracy <= 0 || battleRandom() * 100 > accuracy)) {
    applyQingnianSuppression(user, skill);
    addMessage(move + " 未命中" + defender + ppChange + "。", "action", who);
    return;
  }
  // 化念作刃先手闪避：target 有标志、本技能非必中、user 为后手 → 闪避
  if (!skill.semiSure && target.dodgeNextNonSure && skill.accuracy < 100 && userIsBackhand) {
    applyQingnianSuppression(user, skill);
    addMessage(defender + " 闪避了后手施放的" + move + "，物攻提升 2 级" + ppChange + "。", "action", who);
    target.atkStage = Math.min(6, target.atkStage + 2);
    target.dodgeNextNonSure = false;
    battlePresentation.refresh?.(); checkFaints(); return;
  }
  // 闪避失败：target 有标志、本技能必中、user 为后手 → 倒置双方强化+删对方2PP
  if (!skill.semiSure && target.dodgeNextNonSure && skill.accuracy >= 100 && userIsBackhand) {
    target.dodgeNextNonSure = false;
    [user, target].forEach(function(p){
      STAGE_FIELDS.forEach(function(k){ if (p[k] !== 0) p[k] = -p[k]; });
    });
    ctx.deletePP(user, -1, 2, "化念作刃");
    addMessage(defender + "闪避失败，双方强化倒置。");
  }
  
  addMessage(battlePetName(user) + " 使用了「" + skill.name + "」" + ppChange + "。", "action", who);
  applyQingnianSuppression(user, skill);
  ctx.skillAction.passedHitChecks = true;

  // 瞬华环境：先手出招回100精力
  var userIsFirstMove = (gameState.pendingFirstMove === (isPlayer ? "player" : "ai"));
  if (gameState.field === "shunhua" && userIsFirstMove) {
    ctx.doHeal(user, 100);
    ctx.detail("瞬华环境的先手治疗按 100 点计算。");
  }
  if (skill.onUse) {
    skill.onUse(user, target, ctx);
  } else if (skill.category === "status") {
    applyLegacyStatusSkill(user, target, skill, ctx);
  } else {
    const result = ctx.doDamage(user, target, skill.power, skill.category, skill.element);
    lastEff = result.effectiveness; lastDmgVal = result.damage;
    if (skill.effect && skill.effectChance > 0 && battleRandom() * 100 < skill.effectChance) {
      var eff = getArenaEffectiveness(getEffectiveSkillElement(user, skill.element), target);
      if (eff > 0) ctx.applyStatus(target, skill.effect);
    }
  }
  
  if (priorNilex && skill.category !== "status" && skill.power > 0) resolveNilexFollowup(user, target, ctx, priorNilex);

  if (user.dimoPendingAttack?.ctx !== ctx) flushWarzoneFollowup(ctx, target);

  // 迷雾天气：主动行动结算后 80% 概率令对手混乱
  if (gameState.weather === "mist" && !target.isFainted() && !hasStatusImmunity(target, "confuse") && battleRandom() < 0.8) {
    applyEffect(target, "confuse", { turns: 1, message: "迷雾缭绕，" + battlePetName(target) + " 在行动后陷入混乱！" });
  }
  // 瞬华环境：技能伤害被抵抗则追加原伤害30%固伤
  var resistEff = (ctx && ctx._lastEff !== undefined) ? ctx._lastEff : lastEff;
  var resistDmg = (ctx && ctx._lastDmg !== undefined) ? ctx._lastDmg : lastDmgVal;
  if (gameState.field === "shunhua" && skill.category !== "status" && resistEff < 1 && resistEff > 0 && resistDmg > 0) {
    var reflect = Math.floor(resistDmg * 0.3);
    ctx.doFixedDamage(target, reflect, user, { scaled: true });
    ctx.msg("【瞬华环境】伤害被抵抗，追加" + reflect + "固伤！");
  }
  // 血脉技能后钩子（清念翼系触发/PP回复/切换期）
  if (user.bloodline && user.bloodline.onSkillUse) {
    user.bloodline.onSkillUse(user, target, ctx, skill);
  }

  battlePresentation.refresh?.();
  checkFaints();
}

function applyLegacyStatusSkill(user, target, skill, ctx = createBattleContext()) {
  var name = skill.name;
  if (name === "祈雨") ctx.modifyStat(user, "spatk", 2);
  else if (name === "水流环" || name === "光合作用") {
    user.heal(Math.floor(user.maxHp / (name === "水流环" ? 4 : 2)), { source: name });
  }
  else if (name === "龙之舞") { ctx.modifyStat(user, "atk", 1); ctx.modifyStat(user, "spd", 1); }
  else if (name === "极光幕") { ctx.modifyStat(user, "def", 1); ctx.modifyStat(user, "spdef", 1); }
  else if (name === "烟雾") {
    ctx.modifyStat(target, "accuracy", -1);
  }
  else if (name === "冰冻之风") {
    ctx.modifyStat(target, "spd", -1);
    ctx.doDamage(user, target, 55, "special", skill.element); }
  else if (name === "寄生种子") { if (battleRandom() * 100 < 90) ctx.applyStatus(target, "leech_seed"); }
  else if (skill.effect && skill.effectChance > 0 && battleRandom() * 100 < skill.effectChance) ctx.applyStatus(target, skill.effect);
}

// ---------- SWITCH ----------
function applyEndOfTurnEffects(pet) {
  if (!pet || pet.isFainted()) return;
  for (const [affected, status, divisor] of [[pet.status === "burn", "烧伤", 16], [pet.poisoned, "中毒", 8]]) {
    if (!affected || pet.isFainted()) continue;
    const damage = Math.floor(pet.maxHp / divisor);
    addMessage(battlePetName(pet) + " 的" + status + "结算伤害。", "status", battlePetSide(pet));
    createBattleContext().doFixedDamage(pet, damage);
  }
  if (pet.bindTurns > 0) { pet.bindTurns--; if (pet.bindTurns <= 0) addMessage(battlePetName(pet) + " 解除了束缚！", "status", battlePetSide(pet)); }
  if (pet.leechSeed) {
    const drain = Math.floor(pet.maxHp / 8);
    addMessage("寄生种子对" + battlePetName(pet) + "结算伤害。", "status", battlePetSide(pet));
    pet.takeDamage(drain);
    const opp = pet === gameState.playerActive ? gameState.aiActive : gameState.playerActive;
    if (opp && !opp.isFainted()) {
      opp.heal(drain, { source: "寄生" });
    }
  }
}

function clearGrantedDefenses(pet) {
  pet.shield = 0;
  pet.damageReduction = 0;
  pet.damageReductionTurns = 0;
  pet.damageCap = Infinity;
  pet.damageCapTurns = 0;
  pet.damageCapThreshold = 0;
  pet.reflectBackhand = false;
}

function leaveBattlefield(pet) {
  updateQingnianSamples(pet.bloodlineData?.qingnianChannel);
  if (pet.bloodline?.name === "明念") endMingnian(pet);
  for (const active of [gameState.playerActive, gameState.aiActive]) {
    if (active?.bloodlineData?.markTarget === pet) endMingnian(active);
  }
  for (const stage of STAGE_FIELDS) pet[stage] = 0;
  pet.qlSealMark = false;
  pet.turnEffects = pet.turnEffects.filter(effect => effect.name !== "微灵封体印");
}

function callBloodlineEnter(pet) {
  if (!pet) return;
  gameState.roundStartPP?.set(pet, totalSkillPP(pet));
  updateQingnianSamples(pet.bloodlineData?.qingnianChannel, true);
  if (gameState.banEffects) clearGrantedDefenses(pet);
  if (pet.bloodline?.onEnter) {
    const ctx = createBattleContext();
    ctx.logOwner = pet;
    pet.bloodline.onEnter(pet, ctx);
  }
}

function hasSwitchLock(pet, cleanup = true) {
  if (pet.switchLocked) return true;
  if (pet.deepSleepLock) {
    const { target, token } = pet.deepSleepLock;
    if (!target.isFainted() && target.status === "deep_sleep" && target.deepSleepToken === token) return true;
    if (cleanup) delete pet.deepSleepLock;
  }
  const turn = gameState.turnCount + (gameState.resolvingTurn ? 0 : 1);
  for (const [name, throughTurn] of pet.switchLockSources || []) {
    if (throughTurn >= turn) return true;
    if (cleanup) pet.switchLockSources.delete(name);
  }
  return false;
}

function canSwitchPet(user) {
  if (hasActionBlockingStatus(user)) {
    addMessage(battlePetName(user) + " 处于" + STATUS_LABELS[user.status] + "状态，无法换宠。", "status", battlePetSide(user));
    return false;
  }
  if (user.bindTurns > 0) { addMessage(battlePetName(user) + " 受到束缚，无法换宠！", "status", battlePetSide(user)); return false; }
  if (hasSwitchLock(user)) { addMessage(battlePetName(user) + " 受到换宠限制，无法换宠！", "status", battlePetSide(user)); return false; }
  return true;
}

function playerSwitch(petIdx) {
  if (!canSubmitPlayerAction()) return;
  const user = gameState.playerActive, incoming = gameState.playerParty[petIdx];
  if (!user || user.isFainted() || !incoming || incoming === user || incoming.isFainted() || !canSwitchPet(user)) return;
  gameState.waitingForSwitch = false;
  battlePresentation.switchSelected?.();
  submitPlayerAction({ kind: "switch", user, incoming });
}

function executeSwitchAction(action, who) {
  const { user, incoming } = action;
  const activeKey = who === "player" ? "playerActive" : "aiActive";
  if (gameState[activeKey] !== user || user.isFainted() || incoming.isFainted() || !canSwitchPet(user)) return null;
  addMessage(battlePetName(user) + " 主动离场。", "action", who);
  leaveBattlefield(user);
  gameState[activeKey] = incoming;
  if (who === "ai") incoming.lastRocoEntry = gameState.turnCount;
  incoming.lastDealtDamage = incoming.currentDealt || 0; incoming.currentDealt = 0;
  callBloodlineEnter(incoming);
  addMessage(battlePetName(incoming) + " 替换上场。", "action", who);
  notifyActivePetChanged(who, user, incoming, "voluntary");
  return incoming;
}

function replaceFaintedPet(pet, side) {
  const isPlayer = side === "player";
  const party = isPlayer ? gameState.playerParty : gameState.aiParty;
  recordFaint(pet, side);
  const incoming = party.find(candidate => candidate !== pet && !candidate.isFainted());
  if (!incoming) return false;
  gameState[isPlayer ? "playerActive" : "aiActive"] = incoming;
  callBloodlineEnter(incoming);
  addMessage(battlePetName(incoming) + " 因队友倒下而替补上场。", "system", side);
  notifyActivePetChanged(side, pet, incoming, "faint");
  return true;
}

function recordFaint(pet, side) {
  leaveBattlefield(pet);
  addMessage(battlePetName(pet) + " 倒下了！", "system", side);
  battlePresentation.petFainted?.(side, pet);
}

function checkFaints() {
  while (!gameState.battleOver) {
    // 离场和入场都可能伤到已检查的一方。每次换入后从当前在场者重新处理。
    while (postDamageProcessing()) {}
    const { playerActive, aiActive } = gameState;
    const side = playerActive?.isFainted() ? "player" : aiActive?.isFainted() ? "ai" : null;
    if (!side) return false;
    if (replaceFaintedPet(side === "player" ? playerActive : aiActive, side)) continue;

    // 保留原有胜负顺序：先发现没有后备的一方判负。同批双方阵亡时先检查我方。
    const opponent = side === "player" ? gameState.aiActive : gameState.playerActive;
    if (opponent?.isFainted()) recordFaint(opponent, side === "player" ? "ai" : "player");
    endBattle(side === "ai");
    return true;
  }
  return false;
}

function isBattleStalemate() {
  const { playerParty, aiParty, playerActive, aiActive, weather, weatherTurns, field, fieldTurns, wanguHeals } = gameState;
  if ((weather && weatherTurns > 0) || (field && fieldTurns > 0) || wanguHeals.length) return false;
  return [[playerParty, playerActive], [aiParty, aiActive]].every(([party, active]) => {
    if (!active || active.isFainted() || party.some(pet => pet !== active && !pet.isFainted())) return false;
    return active.skills.every(skill => skill.pp <= 0) &&
      !active.poisoned && !active.leechSeed && active.status !== "burn" &&
      !active.turnEffects.some(effect => effect.onTick || effect.onExpire) &&
      !active.bloodline?.hasPendingTurnProgress?.(active, getActiveOpponent(active));
  });
}

function endBattle(playerWin, fled = false) {
  battlePresentation.battleEnding?.();
  gameState.battleOver = true;
  gameState.battleResult = fled ? "fled" : playerWin === null ? "draw" : playerWin ? "player-win" : "ai-win";
  stopTurnTimer();
  if (playerWin === null && !fled) {
    addMessage("判定到双方均无可用技能、可换上宠物或能继续改变局面的效果，故本次战斗平局。", "system");
  } else if (isDeveloperBattle()) {
    addMessage(fled ? "我方逃跑，测试结束。" : playerWin ? "战斗结束，我方胜利。" : "战斗结束，对方胜利。", "system");
  }
  battlePresentation.battleEnded?.(playerWin, fled);
}
