// 引擎同步结算；每次行动结束时只保存当时可见的数值、状态和日志位置。
const ACTION_READ_MS = 2200;
const LAST_ACTION_READ_MS = 1500;
const BATTLE_PACE = {
  slow: [3200, 2200],
  standard: [ACTION_READ_MS, LAST_ACTION_READ_MS],
  fast: [1100, 750]
};
let battlePlayback = null;

function beginBattlePlayback() {
  cancelControlledRoundWait();
  if (gameState.screen !== "battle" || !document.getElementById("battle-actions")?.isConnected) return;
  cancelBattlePlayback();
  battlePlayback = {
    battleId: gameState.battleId, controlled: hasActionBlockingStatus(gameState.playerActive),
    frames: [], switches: [], floats: [], visible: null, result: null, timer: null
  };
}

function cancelBattlePlayback() {
  if (!battlePlayback) return;
  clearTimeout(battlePlayback.timer);
  battlePlayback = null;
  showBattleActionCue(null, "");
}

function captureBattleFrame(side, text) {
  return {
    side, text,
    player: captureBattleSide(gameState.playerActive), ai: captureBattleSide(gameState.aiActive),
    skillList: createBattleSkillList(gameState.playerActive, true),
    header: captureBattleHeader(), logEnd: gameState.messages.length, floats: battlePlayback.floats.splice(0)
  };
}

function recordBattleFaint(side, pet) {
  if (battlePlayback) battlePlayback.switches.push(captureBattleFrame(side, battlePetName(pet) + "倒下了"));
}

function recordBattleReplacement({ side, incoming }) {
  battlePlayback.switches.push(captureBattleFrame(side, battlePetName(incoming) + "替补上场"));
}

function recordBattleAction(side, action, incoming) {
  if (!battlePlayback) return;
  let label;
  if (action.kind === "switch") label = incoming ? "换上" + incoming.name : "换宠受阻";
  else label = action.used ? action.skill.name : "未能使出「" + action.skill.name + "」";
  const active = side === "player" ? gameState.playerActive : gameState.aiActive;
  const actionSide = active === (incoming || action.user) ? side : null;
  const text = battlePetName(action.user) + " · " + label;
  const first = battlePlayback.switches[0];
  // 阵亡处理可能在技能内部同步发生。展示时先显示该动作，再按顺序播放倒下和换入。
  battlePlayback.frames.push(first ? { ...first, side: actionSide, text, floats: [] } : captureBattleFrame(actionSide, text));
  battlePlayback.frames.push(...battlePlayback.switches.splice(0));
}

function presentBattleFloat(pet, text, type) {
  if (!battlePlayback) { spawnFloatText(pet, text, type); return; }
  const side = pet === gameState.playerActive ? "player" : pet === gameState.aiActive ? "ai" : null;
  if (side) battlePlayback.floats.push({ side, pet, text, type });
}

function playBattleFloats(events) {
  for (const { side, pet, text, type } of events) {
    // 一段结束时可能已换宠，旧宠的伤害数字不能挂在新宠身上。
    if (battleVisual[side]?.pet === pet) floatTextOnSprite(side, text, type);
  }
}

function renderBattleFrame(frame) {
  const actions = document.getElementById("battle-actions");
  const previousList = actions.querySelector(".battle-skill-list");
  if (previousList && previousList !== frame.skillList) {
    battleVisual.skillScroll = previousList.scrollLeft;
    previousList.replaceWith(frame.skillList);
  } else if (!previousList) {
    actions.replaceChildren(frame.skillList);
  }
  frame.skillList.scrollLeft = battleVisual.skillScroll || 0;
  showBattleActionCue(frame.side, frame.text);
}

function playBattleRound() {
  const playback = battlePlayback;
  if (!playback) return;
  playback.frames.push(...playback.switches.splice(0));
  if (playback.controlled && !playback.frames.length) {
    playback.frames.push(captureBattleFrame(null, "本回合结束"));
  }
  const [actionRead, lastActionRead] = BATTLE_PACE[preferences.battlePace] || BATTLE_PACE.standard;
  let index = 0;
  function advance() {
    if (battlePlayback !== playback) return;
    if (gameState.screen !== "battle" || gameState.battleId !== playback.battleId) { cancelBattlePlayback(); return; }
    if (index < playback.frames.length) {
      const frame = playback.frames[index++];
      playback.visible = frame;
      updateBattleUI();
      renderBattleFrame(frame);
      playBattleFloats(frame.floats);
      const last = index === playback.frames.length;
      const readTime = last ? lastActionRead : actionRead;
      const minimum = playback.controlled ? (last ? LAST_ACTION_READ_MS : ACTION_READ_MS) : 0;
      playback.timer = setTimeout(advance, Math.max(readTime, minimum));
      return;
    }
    cancelBattlePlayback();
    updateBattleUI();
    playBattleFloats(playback.floats);
    if (playback.result) showBattleResult(...playback.result);
    else renderBattleActions();
  }
  advance();
}
