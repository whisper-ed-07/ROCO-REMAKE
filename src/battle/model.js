// ============================================================
//  V3 ENGINE - 完整机制引擎
// ============================================================

const STAGE_LABELS = Object.freeze({ atk: "物攻", def: "物防", spatk: "魔攻", spdef: "魔防", spd: "速度", accuracy: "命中", evasion: "闪避" });
const STAGE_FIELDS = Object.keys(STAGE_LABELS).map(function(stat) { return stat + "Stage"; });

// 延迟执行的效果显式绑定可变依赖，使推演分支能重新绑定到自己的对象。
const battleBindings = new WeakMap();
function bindBattleEffect(callback, ...dependencies) {
  const bound = (...args) => callback(...dependencies, ...args);
  battleBindings.set(bound, { callback, dependencies });
  return bound;
}

function battleRandom() {
  return gameState.simulationRandom ? gameState.simulationRandom() : Math.random();
}

function defineReactiveStage(pet, key, value) {
  Object.defineProperty(pet, key, {
    enumerable: true,
    get: () => value,
    set: next => {
      const before = value;
      value = next;
      const fell = before !== 0 && (Math.sign(before) !== Math.sign(next) || Math.abs(next) < Math.abs(before));
      if (!fell || !(pet.futiThrough >= gameState.turnCount)) return;
      const opponent = pet === gameState.playerActive ? gameState.aiActive : pet === gameState.aiActive ? gameState.playerActive : null;
      if (opponent && !opponent.isFainted()) {
        const lost = Math.abs(before - next);
        createBattleContext().doFixedDamage(opponent, lost * 80, pet);
        addMessage("【覆体魂衣】强化消失" + lost + "级！");
      }
    }
  });
}

class BattlePet {
  constructor(petData) {
    this.id = petData.id; this.name = petData.name; this.element = petData.element;
    this.secondaryElement = petData.secondaryElement || null;
    this.emoji = petData.emoji; this.level = petData.level;
    var s = calcAllStats(petData.baseStats, petData.level);
    this.maxHp = s.hp; this.hp = s.hp;
    this.atk = s.atk; this.def = s.def;
    this.spatk = s.spatk; this.spdef = s.spdef; this.spd = s.spd;
    for (const key of STAGE_FIELDS) {
      if (petData.bloodline?.name !== "不灭魂体") { this[key] = 0; continue; }
      defineReactiveStage(this, key, 0);
    }
    this.status = null; this.statusTurns = 0;
    this.poisoned = false;
    this.leechSeed = false; this.confuseTurns = 0; this.bindTurns = 0;
    // V2 fields
    this.shield = 0; this.marks = {}; this.turnEffects = [];
    this.skillContinuations = new Map();
    this.qlSealMark = false;
    this.bloodline = petData.bloodline || null; this.bloodlineData = null;
    this.healMod = 1.0; this.dmgMod = 1.0; this.spdMod = 1.0;
    // V3 NEW fields
    this.segmentIdx = 0;               // 当前回合受击段数
    this.lethalHitThisTurn = false;    // 本回合有致死一击
    this.preDeathHP = 0;               // 致死前HP
    this.preventCritNext = false;      // 禁止对方下次暴击
    this.blockPPRecovery = false;      // 封锁PP回复(下回合)
    this.elementOriginal = null;       // 原始属系
    this.elementLost = false;          // 是否已丢失属系
    this.skillUseCounts = {};          // 技能使用次数追踪
    this.ppHistory = [];               // PP历史 [{turn, skills:[{id,pp}]}]
    this.damageCap = Infinity;         // 单段伤害上限
    this.damageCapThreshold = 0;       // 限伤触发阈值
    this.damageCapTurns = 0;           // 限伤剩余回合
    this.passiveDamageReduction = 0;   // 常驻伤害减免%
    this.damageReduction = 0;          // 伤害减免%
    this.damageReductionTurns = 0;     // 减免剩余回合
    this.powerDamageImmuneThroughTurn = -1; // 威力伤害免疫最后生效的战斗回合
    this.superEffReduction = 0;        // 克制伤害减免%
    this.fixedDmgHealPct = 0;         // 固伤反转治疗%
    this.statusImmunitySources = new Map();
    this.outputReduction = 0;          // 输出降低%
    this.healInvertPct = 0;            // 倒置治疗比例（0-1）
    this.healInvertTurns = 0;         // 倒置治疗剩余回合
    this.statLockedThrough = -1;      // 强化锁定至指定回合
    this.critRateBonuses = [];         // 每笔暴击率加成及最后生效回合
    // === 极影迪莫明念引擎字段 ===
    this.lastDealtDamage = 0;         // 上回合造成伤害总值
    this.outputThisTurn = 0;          // 本回合累计对敌输出（含固伤）
    this.damageTakenThisTurn = [];    // 本回合承伤分段（残脉公式用）
    this.lastTakenSegments = [];      // 上回合承伤分段
    this.lastTakenTotal = 0;          // 上回合承伤总值
    this.skillsUsedThisTurn = 0;      // 本回合使用技能次数
    this.lastTurnOutput = 0;          // 上回合的总输出（回合末结算）
    this.currentDealt = 0;            // 本回合累计造成伤害
    this.lastPPDeletedSkill = null;   // 上次被删除PP的技能
    this.skillPPCostMult = 1;         // PP消耗倍率
    this.priorityOverride = null;     // 先手值覆盖
    this.dodgeLethalLeft = 0;         // 致命伤害闪避次数
    this.oppConsecutive = {};         // 对方连续使用技能计数
    this.lastUsedSkillId = null;      // 上回合使用的技能
    this.lastPowerSkillId = null;     // 上次使用的威力技能（明念回复目标）
    this.maxHpBonus = 0;              // 精力上限增幅
    this.mingNianDmg = 0;             // 明念追加固伤
    this.invincible = false;          // 免疫一切伤害与效果
    this.healReducePct = 0;           // 受到的治疗降低%（瞬华冰冻）
    // 出战最多 4 个技能（技能池可以更多）
    this.skills = petData.skillIds.slice(0, 4).map(function(sid) {
      var s = findSkill(sid); return s ? { ...s, pp: s.maxPp, priority: s.priority || 8 } : null;
    }).filter(Boolean);
    if (this.bloodline && this.bloodline.name === "清念/残脉" && getQingyuStartingMode(this) === null) {
      setQingyuOriginalBloodline(this, true);
    }
    if (this.bloodline && this.bloodline.name === "不灭魂体") {
      var creationSkill = this.skills.find(skill => skill.id === "sk_cszn");
      if (creationSkill) {
        grantStatusImmunity(this, "创世之能", Infinity, { statuses: ["freeze", "sleep", "fear", "bind"] });
        grantStatusImmunity(this, "创世之能（0 PP）", Infinity, { active: bindBattleEffect(skill => skill.pp === 0, creationSkill) });
      }
    }
  }
  get critRateBonus() {
    return Math.max(0, this.critRateBonuses.reduce((sum, bonus) =>
      bonus.through >= gameState.turnCount ? sum + bonus.amount : sum, 0));
  }
  getStat(stat) {
    var stages = { atk: this.atkStage, def: this.defStage, spatk: this.spatkStage, spdef: this.spdefStage, spd: this.spdStage };
    var stage = stages[stat] || 0;
    var mult = stage >= 0 ? (2 + stage) / 2 : 2 / (2 - stage);
    var val = this[stat] * mult;
    if (stat === "spd") { if (this.status === "paralyze") val *= 0.5; val *= (this.spdMod || 1) * (isMingnianMarked(this) ? 1.05 : 1) * (gameState.field === "shunhua" && hasPetElement(this, "light") ? 1.15 : 1) * (1 + (this.creationSpeedSources?.size || 0) * 0.1); }
    return Math.floor(val * getArenaStatMultiplier(this, stat));
  }
  isFainted() { return this.hp <= 0; }
  canAct() {
    // 控制状态即时复查；只缓存麻痹随机数，不能缓存尚未受控时的 true。
    if (this.isFainted() || hasActionBlockingStatus(this)) return false;
    if (this.status !== "paralyze") return true;
    var turn = gameState.turnCount || 0;
    if (this.__canActTurn === turn && this.__canActValue !== undefined) return this.__canActValue;
    var v = battleRandom() >= 0.25;
    this.__canActTurn = turn; this.__canActValue = v;
    return v;
  }
  getDamageReduction() {
    const timedReduction = !gameState.banEffects?.dmgReduction && this.damageReductionTurns > 0 ? this.damageReduction : 0;
    return Math.max(this.passiveDamageReduction, timedReduction);
  }
  hasDamageCap() {
    return !gameState.banEffects?.damageCap && (
      (this.damageCapTurns > 0 && this.damageCap < Infinity) ||
      (this.lightWindThroughTurn >= gameState.turnCount && this.hp < (this.maxHp + (this.maxHpBonus || 0)) * 0.6) ||
      this.bloodlineData?.jianghuaThrough >= gameState.turnCount
    );
  }
  takeDamage(dmg, source, sourceSkill, detail = "", effectName) {
    const label = effectName ? "【" + (source ? battlePetName(source) : "") +
      (sourceSkill ? " · " + sourceSkill.name : "") + " · " + effectName + "】" : "";
    const target = label + battlePetName(this);
    const trace = (before, after, reason) => {
      if (label && isDeveloperBattle() && before !== after) {
        addMessage(target + " " + reason + "：" + before + " → " + after + "。", "damage", battlePetSide(this));
      }
    };
    if (this.invincible || (this.externalEffectImmuneTurn === gameState.turnCount && source !== this)) {
      addMessage(target + " 免疫了这段伤害。", "status", battlePetSide(this));
      return 0;
    }
    const calculated = dmg;
    // 限伤检查
    if (!gameState.banEffects?.damageCap) {
      if (this.damageCapTurns > 0 && dmg > this.damageCapThreshold) dmg = Math.min(dmg, this.damageCap);
      if (this.lightWindThroughTurn >= gameState.turnCount && this.hp < (this.maxHp + (this.maxHpBonus || 0)) * 0.6) {
        dmg = Math.min(dmg, 150);
      }
    }
    trace(calculated, dmg, "单段限伤");
    // 伤害减免
    const reduction = this.getDamageReduction();
    if (reduction > 0) {
      const before = dmg;
      dmg = Math.floor(dmg * (100 - reduction) / 100);
      trace(before, dmg, "减伤 " + reduction + "%");
    }
    // 先预估实际承伤。闪避成功时整段跳过，不扣护盾或降华额度。
    if (source && source === getActiveOpponent(this) &&
        this.dimoLethalDodgeThrough >= gameState.turnCount && this.dodgeLethalLeft > 0 && this.hp > 0) {
      const shield = gameState.banEffects?.shield ? 0 : this.shield;
      if (restrictJianghuaDamage(this, Math.max(0, dmg - shield), true) >= this.hp) {
        this.dodgeLethalLeft--;
        for (const skill of this.skills) gainPP(this, skill, 1, "sk_jydm_3");
        addMessage(target + " 闪避了致命伤害！", "status", battlePetSide(this));
        return 0;
      }
    }
    // 护盾吸收（带日志+飘字）
    if (!gameState.banEffects?.shield && this.shield > 0) {
      if (this.shield >= dmg) {
        this.shield -= dmg;
        if (!this.shield && dmg > 0) dimoShieldBroke(this, source);
        addMessage(target + " 的护盾吸收了全部 " + dmg + " 点伤害" +
          (label ? "，实际损失 0 点精力。" : "！"), "status", battlePetSide(this));
        battlePresentation.floatText?.(this, dmg, "shield");
        return 0;
      }
      addMessage(target + " 的护盾吸收了 " + this.shield + " 点伤害，还剩 " + (dmg - this.shield) + " 点伤害。", "status", battlePetSide(this));
      battlePresentation.floatText?.(this, this.shield, "shield");
      dmg -= this.shield; this.shield = 0; dimoShieldBroke(this, source);
    }
    const afterShield = dmg;
    dmg = restrictJianghuaDamage(this, dmg);
    trace(afterShield, dmg, "回合累计限伤");
    if (label && dmg <= 0) addMessage(target + " 实际损失 0 点精力。", "damage", battlePetSide(this));
    if (dmg <= 0) return 0;
    // 致死检测
    if (dmg > this.hp) {
      this.lethalHitThisTurn = true;
      this.preDeathHP = this.hp;
    }
    const received = Math.min(this.hp, dmg);
    this.hp = Math.max(0, this.hp - dmg);
    if (label && received === 0) addMessage(target + " 实际损失 0 点精力。", "damage", battlePetSide(this));
    if (received > 0) {
      const cause = source && source !== this ? battlePetName(source) + (sourceSkill ? "的「" + sourceSkill.name + "」" : "") : "";
      addMessage(target + (label ? " 实际" : cause ? " 被" + cause + "击中，" : " ") + "损失 " + received + " 点精力。" + detail,
        "damage", battlePetSide(this));
      this.lastDamageSegment = received;
      sealDivineSkill(this, source, sourceSkill);
    }
    if (dmg > 0) { this.damageTakenThisTurn.push(dmg); }
    if (received > 0) battlePresentation.floatText?.(this, received, "dmg");
    const segmentIndex = this.segmentIdx++;
    if (received > 0) this.bloodline?.onAfterDamageSegment?.(this, segmentIndex, createBattleContext());
    return dmg;
  }
  heal(amount, options = {}) {
    const before = this.hp;
    const modifier = (this.healMod ?? 1) + (isMingnianMarked(this) ? 0.15 : 0) + (this.jianghuaGlobalThrough >= gameState.turnCount ? 1 : 0);
    const reduced = this.dimoFrostRecoveryThrough >= gameState.turnCount ? 0.5 : 1 - (this.healReducePct || 0) / 100;
    const effective = Math.ceil(Math.floor(amount * getArenaHealingModifier(this, modifier) + 1e-9) * reduced);
    if (effective <= 0) return 0;
    const forcedInversion = options.invertPct || (this.qinglingInvertThrough >= gameState.turnCount ? 1 : 0);
    const inversion = forcedInversion || (this.healInvertTurns > 0 ? Math.max(0, this.healInvertPct) : 0);
    if (this.qinglingInvertNext && gameState.qinglingHealBatches) {
      const batch = gameState.qinglingHealBatches.get(this) || [];
      batch.push({ effective, inversion, source: options.source });
      gameState.qinglingHealBatches.set(this, batch);
      return 0;
    }
    return this.applyHealSegment(effective, inversion, before, options.source);
  }
  applyHealSegment(amount, inversion, before = this.hp, source) {
    const inverted = Math.floor(amount * inversion);
    const cap = this.maxHp + (this.maxHpBonus || 0);
    this.hp = Math.max(0, Math.min(cap, Math.max(0, this.hp - inverted) + amount - inverted));
    const change = this.hp - before;
    const origin = source ? "（" + source + "）" : "";
    const actor = battlePetName(this);
    if (inverted > 0) {
      const result = change < 0 ? "净损失 " + -change + " 点精力" : change > 0 ? "净回复 " + change + " 点精力" : "精力没有变化";
      const openingFaint = gameState.processingRoundStart && before > 0 && this.hp === 0;
      const action = openingFaint && gameState.roundActions?.get(this);
      const skipped = action?.kind === "skill" ? "，已选的「" + action.skill.name + "」未能使出" : "";
      if (skipped) action.reportedOpeningFaint = true;
      const healingDetail = gameState.processingRoundStart
        ? "（" + (source ? source + "，" : "") + "本段治疗计算值 " + amount + " 点）" : origin;
      addMessage(actor + " 的治疗被倒置，" + result + healingDetail +
        (openingFaint ? "，在行动前倒下" + skipped : "") + "。", change < 0 ? "damage" : "heal", battlePetSide(this));
    } else if (change > 0) {
      addMessage(actor + " 回复了 " + change + " 点精力" + origin + "。", "heal", battlePetSide(this));
    } else if (isDeveloperBattle() && before === cap) {
      addMessage(actor + " 精力已满，本次治疗实际回复 0 点精力" + origin + "。", "heal", battlePetSide(this));
    }
    if (change > 0) battlePresentation.floatText?.(this, change, "heal");
    return change;
  }
}

// ---------- GLOBAL STATE ----------
var gameState = {
  screen: "menu", battleMode: "solo", opponentAIId: null, playerParty: [], aiParty: [],
  playerActive: null, aiActive: null,
  messages: [], isPlayerTurn: true,
  battleOver: false, battleResult: null, waitingForSwitch: false, pendingPlayerSkill: null, pendingAISkill: null, pendingPlayerAction: null, resolvingTurn: false, turnTimer: null, turnTimeLeft: 0,
  selectedTeamIds: [], opponentTeamIds: [],
  turnCount: 0, weather: null, weatherTurns: 0, field: null, fieldTurns: 0, banEffects: null, logFilter: "all", logCollapsed: {},
  wanguHeals: [],      // 万古遗恨施放回合的输出及下一回合的治疗
  qingnianWindows: {},
  snapshots: [],       // 状态快照历史
  ppHistory: []        // 全局PP历史 [{turn, pets: [{id,pp}]}]
};

function isDeveloperBattle() { return gameState.battleMode === "developer"; }

// ---------- 战斗日志消息 ----------
// 统一消息模型：{ text, type: action|damage|heal|status|system|turn, side: player|ai|system, turn }
function classifyMessage(text) {
  var s = String(text);
  if (/^━+/.test(s)) return "turn";
  if (/造成|伤害|固伤|反伤|攻击了自己/.test(s)) return "damage";
  if (/回复|治疗|护盾|吸收了/.test(s)) return "heal";
  if (/免疫|陷入|混乱|烧伤|冰冻|麻痹|中毒|睡眠|恐惧|束缚|寄生|强化|提升|降低|级/.test(s)) return "status";
  if (/天气|环境|回合|换宠|换上|先手|后手|倒下了|战斗开始|逃跑|解除/.test(s)) return "system";
  return "action";
}
function battlePetSide(pet) {
  if (pet && (pet === gameState.playerActive || gameState.playerParty.includes(pet))) return "player";
  if (pet && (pet === gameState.aiActive || gameState.aiParty.includes(pet))) return "ai";
  return "system";
}

function battlePetName(pet) {
  const side = battlePetSide(pet);
  return (side === "player" ? "我方" : side === "ai" ? "对方" : "") + pet.name;
}

function addMessage(msg, type, side, turn = gameState.turnCount || 0) {
  if (gameState.simulationRandom) return;
  var text = String(msg);
  gameState.messages.push({
    text: text,
    type: type || classifyMessage(text),
    side: side || gameState.currentActingSide || "system",
    turn: turn
  });
  battlePresentation.messageAdded?.();
}
