const QINGLING_SKILLS = [
  { id: "sk_ql_1", name: "微灵封体", element: "ghost", power: 0, pp: 1, maxPp: 1, accuracy: 100, category: "status", priority: 15, immuneToPP: true, noPPRecover: true,
    passiveLabel: "PP保护",
    desc: "本技能免疫常规 PP 删除，且无法回复 PP。净化回满，回复其他技能 PP（含万念俱灰）。清除在场双方的限伤、减伤、护盾与反弹，并封锁双方全队再次获得同类效果，固有能力除外。永久防控，发动起至下回合结束免疫威力伤害。留场时，后续 6 回合向当时在场双方赋予微灵印记。",
    detail: "本技能免疫常规 PP 删除，且无法回复 PP。\n① 净化自身的异常状态与负面强化，回复全部精力。自身其他技能回复（3 + 施放前当前精力 ÷ 最大精力）点 PP，向上取整。（这次回复也适用于万念俱灰）\n② 解除当前在场双方已有的限伤、减伤、护盾和反弹（含技能效果反弹与伤害反弹）。本局剩余时间内，双方队伍的所有宠物都无法再获得这四类效果。血脉与技能被动自带的固有效果仍生效。\n③ 本局永久免疫异常与负面强化。从发动起至下回合结束，免疫威力伤害。\n④ 后续 6 回合内，每回合按施放者当时的已损精力计算微灵印记。当前在场双方各获得（5 + 已损精力 ÷ 50）点，向上取整，每次最多 15 点。清灵离场时停止发放。",
    onUse: function(u, t, ctx) {
      var cap = u.maxHp + (u.maxHpBonus || 0);
      var ratio = u.hp / cap;
      ctx.cleanseAbnormalStatuses(u);
      STAGE_FIELDS.forEach(function(k){ if (u[k] < 0) u[k] = 0; });
      ctx.doHeal(u, cap - u.hp);
      var ppHeal = Math.ceil(3 + ratio);
      for (const skill of u.skills) {
        if (skill.id !== "sk_ql_1") gainPP(u, skill, ppHeal, "sk_ql_1");
      }
      ctx.msg("净化自身，尝试回复其他技能 " + ppHeal + " PP。");
      ctx.markOpponentEffect(t);
      gameState.banEffects = { shield: true, dmgReduction: true, damageCap: true, reflect: true };
      [u, t].forEach(clearGrantedDefenses);
      ctx.msg("本局双方全队无法再获得临时限伤、减伤、护盾和反弹效果。");
      ctx.grantStatusImmunity(u, "微灵封体", Infinity, { stats: true });
      u.powerDamageImmuneThroughTurn = gameState.turnCount + 1;
      ctx.msg("永久免疫异常与负面强化，威力伤害免疫持续至下回合结束！");
      ctx.addTurnEffect(u, "微灵封体印", 6, bindBattleEffect(function(ctx, owner) {
        var lost = Math.max(0, owner.maxHp + (owner.maxHpBonus || 0) - owner.hp);
        var add = Math.min(15, Math.ceil(5 + lost / 50));
        for (const pet of [ctx.playerActive, ctx.aiActive]) {
          if (!pet || pet.isFainted()) continue;
          pet.bloodlineData = pet.bloodlineData || {};
          pet.bloodlineData.microLing = (pet.bloodlineData.microLing || 0) + add;
          ctx.msg("【微灵封体】" + pet.name + " 获得 " + add + " 点微灵印记。");
        }
      }, ctx));
    }
  },
  { id: "sk_ql_2", name: "万念俱灰", element: "ghost", power: 150, pp: 6, maxPp: 6, accuracy: 100, category: "physical", priority: 11, immuneToPP: true, ppRecoverySource: "sk_ql_1",
    desc: "常规效果无法删除本招的 PP，只有微灵封体可以回复本招的 PP。威力随本招已损 PP 和微灵印记增加。第一个技能有 PP 时，威力伤害按对方最大精力的 90% 设定上限。第一个技能的 PP 为 0 时，改为按自身最大精力的 30% 设定下限。先手追加固伤并重置强化，后手治疗双方。",
    detail: "常规效果无法删除本招的 PP，只有微灵封体可以回复本招的 PP。\n① 实际威力为本技能已损 PP ×（150 + 微灵印记数），向上取整。第一个技能有 PP 时上限 500，第一个技能的 PP 为 0 时上限 1000。\n② 第一个技能有 PP 时，威力伤害上限为对方最大精力的 90%。第一个技能的 PP 为 0 时，下限为自身最大精力的 30%。\n③ 回复 150 点精力，并获得 6 回合异常免疫。\n④ 先手追加本次威力伤害的 30% 作为固伤，并强制重置双方强化。第一个技能的 PP 为 0 时，本次威力伤害必暴。\n⑤ 后手时，双方各回复实际威力 × 1.1 点精力，回复量无额外上限。第一个技能的 PP 为 0 时，清空对方本回合先手所用技能的 PP。",
    onUse: function(u, t, ctx) {
      var firstZero = u.skills[0] && u.skills[0].pp <= 0;
      var isFirst = gameState.pendingFirstMove === (gameState.playerActive === u ? "player" : "ai");
      var power = getWannenPower(u);
      ctx.detail("实际威力 " + power + (firstZero ? "（第一个技能的 PP 为 0，威力上限为 1000）" : "") + "。");
      var res = ctx.doDamage(u, t, power, "physical", "ghost", {
        guaranteedCrit: firstZero && isFirst,
        maxDamage: firstZero ? undefined : Math.floor(t.maxHp * 0.9),
        minDamage: firstZero ? Math.floor(u.maxHp * 0.3) : 0
      });
      var dealt = res.damage;
      if (firstZero) ctx.msg("第一个技能的 PP 为 0，威力伤害按自身最大精力的 30% 设定下限" + (isFirst ? "，先手时必定暴击" : "") + "！");
      ctx.detail("计算伤害 " + dealt + " 点。" + getEffLabel(res.effectiveness) + (res.isCrit ? " 命中要害！" : ""));
      ctx.doHeal(u, 150);
      ctx.grantStatusImmunity(u, "万念俱灰", 6, { statuses: ABNORMAL_WITHOUT_BIND });
      ctx.msg("获得 6 回合异常免疫。");
      if (isFirst) {
        ctx.doFixedDamage(t, Math.floor(dealt * 0.3), u);
        ctx.transformStages(u, () => 0);
        ctx.transformStages(t, () => 0);
        ctx.msg("先手强制重置双方强化。");
        ctx.detail("追加固定伤害的计算值为 " + Math.floor(dealt * 0.3) + " 点。");
      } else {
        var healAmt = Math.floor(power * 1.1);
        ctx.doHeal(u, healAmt); ctx.doHeal(t, healAmt);
        ctx.detail("后手治疗的计算值为双方各 " + healAmt + " 点。");
        if (firstZero) {
          const slot = getRoundSkillSlot(t, true);
          if (slot >= 0) ctx.deletePP(t, slot, t.skills[slot].pp);
        }
      }
    }
  },
  { id: "sk_ql_3", name: "封灵千噬", element: "ghost", power: 70, pp: 8, maxPp: 8, accuracy: 100, category: "special", priority: 12, semiSure: true, sureFirst: true,
    desc: "连续三回合发动。首回合免疫对方后手施加给自身的效果，先手必中必暴。次回合另加一段物理伤害，末回合回复精力和 PP，太虚灵威满 PP 时触发清空联动。",
    detail: "实际威力为 70 + 万念俱灰实时威力 × 0.2，上限 150。未携带万念俱灰时，其参与计算的威力取 150。\n【三回合】首段立即发动，之后第 2、3 回合使用其他技能时，各带出对应的一段，错过的段数不会顺延。每段发动一次威力攻击，获得 10 点微灵印记与 100 点护盾。第一个技能的 PP 为 0 时回复 100 点精力。自身获得异常免疫，对方使用技能额外消耗 1 PP。\n【首回合】免疫对方后手施加给自身的效果，含伤害。删除对方本回合使用技能的 1 PP，施加换下即失效的封灵印记。若先手，首段必中必暴。\n【次回合】以对方上回合总输出 × 0.6 为威力，追加一次独立的物理攻击。\n【末回合】回复自身 30% 最大精力和全体技能各 1 PP。若太虚灵威满 8 PP，随机清空对方一个可删技能的 PP，并清空太虚灵威的剩余 PP。",
    onUse: function(u, t, ctx) {
      var isFirst = (gameState.pendingFirstMove === (gameState.playerActive === u ? "player" : "ai"));
      var currentOpp = function(p){ return gameState.playerActive === p ? gameState.aiActive : gameState.playerActive; };
      var perTurn = function(owner, ctx) {
        owner.bloodlineData = owner.bloodlineData || {};
        owner.bloodlineData.microLing = (owner.bloodlineData.microLing || 0) + 10;
        ctx.addShield(owner, 100);
        var firstZero = owner.skills[0] && owner.skills[0].pp <= 0;
        if (firstZero) ctx.doHeal(owner, 100);
        ctx.msg("获得 10 点微灵印记。");
      };
      var strike = function(owner, ctx, guaranteedCrit = false) {
        var opp = currentOpp(owner);
        if (!opp || opp.isFainted()) return;
        const power = Math.min(150, Math.floor(70 + getWannenPower(owner) * 0.2));
        var r = ctx.doDamage(owner, opp, power, "special", "ghost", { guaranteedCrit });
        ctx.detail("封灵千噬计算伤害 " + r.damage + " 点。" + (r.isCrit ? "命中要害！" : ""));
        perTurn(owner, ctx);
      };
      endSkillContinuation(u, "sk_ql_3");
      ctx.grantStatusImmunity(u, "封灵千噬", 3, { statuses: ABNORMAL_WITHOUT_BIND });
      const removeExtraCost = ctx.setPPCostEffect(t, "封灵千噬", 3, { extra: 1, followOpponent: true });
      strike(u, ctx, isFirst);
      u.immuneBackhandEffects = true;
      const slot = getRoundSkillSlot(t);
      if (slot >= 0) ctx.deletePP(t, slot, 1);
      ctx.markQinglingSeal(t);
      ctx.msg("首回合：免疫对方后手，给予封灵印记（换下失效）！");
      startSkillContinuation(u, "sk_ql_3", 3, bindBattleEffect(function(u, ctx, stage, opp) {
        strike(u, ctx);
        if (stage === 2) {
          var extra = Math.floor((opp.lastTurnOutput || 0) * 0.6);
          if (extra > 0 && !opp.isFainted()) {
            const hit = createBattleContext().doDamage(u, opp, extra, "physical", "ghost");
            ctx.detail("封灵千噬次回合追加物理伤害，计算值为 " + hit.damage + " 点。");
          }
        } else {
          ctx.doHeal(u, Math.floor((u.maxHp + (u.maxHpBonus || 0)) * 0.3));
          u.skills.forEach(function(s){ gainPP(u, s, 1, undefined, "封灵千噬·末回合"); });
          ctx.msg("封灵千噬进入末回合结算，尝试回复各技能 1 PP。");
          ctx.detail("封灵千噬末回合治疗按最大精力的 30% 计算。");
          var txw = u.skills.find(function(s){ return s.id === "sk_ql_4"; });
          if (txw && txw.pp === txw.maxPp) {
            var opp2 = currentOpp(u);
            var pool = opp2 ? opp2.skills.filter(function(s){ return s.pp > 0 && !s.immuneToPP && !s.ppLocked; }) : [];
            if (pool.length) {
              var victim = pool[Math.floor(battleRandom() * pool.length)];
              ctx.deletePP(opp2, opp2.skills.indexOf(victim), victim.pp);
            }
            setSkillPP(u, txw, 0, "联动清空 PP", "封灵千噬·末回合");
            ctx.msg("太虚灵威的 PP 已清空。");
          } else { ctx.msg("太虚灵威的 PP 未满，未触发联动。"); }
        }
      }, u, ctx), bindBattleEffect((u, ctx, removeExtraCost) => {
        ctx.revokeStatusImmunity(u, "封灵千噬");
        removeExtraCost?.();
      }, u, ctx, removeExtraCost));
    }
  },
  { id: "sk_ql_4", name: "太虚灵威", element: "ghost", power: 0, pp: 8, maxPp: 8, accuracy: 100, category: "status", priority: 9, semiSure: true, ppLocked: true,
    passiveLabel: "PP保护",
    desc: "首次成功发动前，常规效果无法删除本招的 PP。未命中只尝试让对方在场宠物的每个技能各失去 2 PP。命中后若没能使对方陷入恐惧，同样尝试删 PP，并施加双损和换宠锁。微灵印记达到 200 点时额外删 PP，若双方在场宠物合计至少有 4 个技能的 PP 为 0，追加 9999 点固伤。",
    detail: "首次成功发动前，常规效果无法删除本招的 PP。\n① 未命中时，仅尝试让对方在场宠物的每个技能各失去 2 PP。\n② 尝试使对方陷入恐惧。若对方没有陷入恐惧，尝试让其每个技能各失去 2 PP，并使其在 3 回合内无法主动换宠，每次出招额外消耗 1 PP（双损）。\n③ 微灵印记至少有 200 点时，额外尝试删除对方上次所用技能的 6 PP。此后若双方在场宠物合计至少 4 个技能的 PP 为 0，追加 9999 点固定伤害。",
    onUse: function(u, t, ctx) {
      var selfSk = u.skills.find(function(s){ return s.id === "sk_ql_4"; });
      if (selfSk && selfSk.ppLocked) { selfSk.ppLocked = false; ctx.msg("太虚灵威的 PP 保护解除。"); }
      if (!ctx.applyStatus(t, "fear")) {
        ctx.deletePP(t, -1, 2);
        ctx.setPPCostEffect(t, "太虚灵威", 3, { extra: 1 });
        ctx.lockSwitch(t, "太虚灵威", 3);
        ctx.msg("没能使对方陷入恐惧。对方 3 回合内无法主动换宠，出招额外消耗 1 PP。");
        ctx.detail("太虚灵威尝试让对方在场宠物的每个技能各失去 2 PP。");
      } else { ctx.msg("太虚灵威：对方陷入恐惧！"); }
      var bd = u.bloodlineData || {};
      var ml = bd.microLing || 0;
      if (ml >= 200) {
        var oppLast = t.skills.find(function(s){ return s.id === t.lastUsedSkillId; });
        if (oppLast) {
          ctx.deletePP(t, t.skills.indexOf(oppLast), 6);
          ctx.detail("微灵印记至少有 200 点，太虚灵威尝试额外删除对方上次所用技能的 6 PP。");
        }
        var emptyCount = [u, t].reduce(function(s, pt){ return s + pt.skills.filter(function(sk){ return sk.pp === 0; }).length; }, 0);
        if (emptyCount >= 4) { ctx.doFixedDamage(t, 9999, u); ctx.msg("双方在场宠物合计至少有 4 个技能的 PP 为 0，追加 9999 点固定伤害。"); }
      }
    },
    onMiss: function(u, t, ctx) { ctx.deletePP(t, -1, 2); ctx.msg("太虚灵威未命中，仅尝试让对方在场宠物的每个技能各失去 2 PP。"); }
  },
  { id: "sk_ql_5", name: "万古遗恨", element: "ghost", power: 20, pp: 20, maxPp: 20, accuracy: 100, category: "physical", priority: 3, immuneToPP: true,
    desc: "召唤迷雾 12 回合。成功时按万念俱灰实时威力追加固伤，失败时重置双方强化。微灵超过 300 时，按施放回合的输出差治疗下一回合的在场对手。",
    detail: "① 尝试召唤迷雾 12 回合。召唤失败时，强制重置双方强化。\n② 召唤成功时，追加万念俱灰实时威力减 20 点的固伤，最低 0 点，上限 349 点。未携带万念俱灰时，其参与计算的威力取 150。\n③ 随后以 20 威力发动攻击。\n④ 微灵印记超过 300 时，记录施放回合双方各自的总输出。下一回合按两者差值的绝对值，治疗对方届时在场的宠物。施放者换下后仍结算。",
    onUse: function(u, t, ctx) {
      var bd = u.bloodlineData || {};
      var wjPower = getWannenPower(u);
      var ok = ctx.setWeather("mist", 12);
      if (!ok) {
        ctx.transformStages(u, () => 0);
        ctx.transformStages(t, () => 0);
        ctx.msg("环境在场，迷雾无法降临！强制重置双方强化！");
      } else {
        var fd = Math.min(349, Math.floor(wjPower - 20));
        if (fd > 0) ctx.doFixedDamage(t, fd, u);
        ctx.detail("迷雾追加固定伤害的计算值为 " + Math.max(0, fd) + " 点。");
      }
      var r = ctx.doDamage(u, t, 20, "physical", "ghost");
      ctx.detail("计算伤害 " + r.damage + " 点。");
      var ml = bd.microLing || 0;
      const healTarget = ml > 300 ? skillEffectTarget(ctx, t, "heal") : null;
      if (healTarget) {
        gameState.wanguHeals.push({
          castTurn: gameState.turnCount,
          owner: u,
          opponent: t,
          targetSide: gameState.playerActive === healTarget ? "playerActive" : "aiActive"
        });
      }
    }
  }
];

const QINGLING_PET = { id: "pet_qingling", name: "清灵", element: "ghost", emoji: "\u{1F47B}", level: 100,
    baseStats: { hp: 149, atk: 152, def: 128, spatk: 151, spdef: 129, spd: 132 },
    skillIds: ["sk_ql_1", "sk_ql_2", "sk_ql_3", "sk_ql_4", "sk_ql_5"],
    bloodline: {
      name: "清念灵体",
      onTurnStart: function(pet, ctx) {
        var bd = pet.bloodlineData = pet.bloodlineData || {};
        var dead = [gameState.playerParty, gameState.aiParty].reduce(function(s, party){ return s + party.filter(function(p){ return p.isFainted(); }).length; }, 0);
        var alive = [gameState.playerParty, gameState.aiParty].reduce(function(s, party){ return s + party.filter(function(p){ return !p.isFainted(); }).length; }, 0);
        var dr = Math.min(5 * dead, 60 - alive);
        pet.passiveDamageReduction = Math.max(0, dr);
        if (dr > 0) ctx.msg("【清念灵体】减伤" + dr + "%（阵亡" + dead + "，存活" + alive + "）！");
      },
      onSkillUse: function(pet, target, ctx, skill) {
        var bd = pet.bloodlineData = pet.bloodlineData || {};
        if (skill.category === "status") {
          ctx.doHeal(pet, 200);
          ctx.detail("【清念灵体】使用变化技能后，治疗按 200 点计算。");
          if (skill.pp <= 4) {
            const source = "清念灵体·变化招（" + skill.name + "）";
            for (const move of pet.skills) {
              if (move.category === "physical" || move.category === "special") {
                gainPP(pet, move, 2, undefined, source);
              }
            }
            ctx.invertHealing(target, 1.0, 2);
            ctx.msg("【清念灵体】本招剩余 PP 不超过 4，尝试为自身各威力招回复 2 PP，并倒置对方治疗 2 回合。");
          }
        } else {
          var isFirst = (gameState.pendingFirstMove === (gameState.playerActive === pet ? "player" : "ai"));
          if (isFirst) {
            ctx.deletePP(target, -1, 1, "清念灵体·威力招先手");
            ctx.detail("【清念灵体】尝试让对方在场宠物的每个技能各失去 1 PP。");
            var stages = 0;
            [pet, target].forEach(function(p){ STAGE_FIELDS.forEach(function(k){ stages += Math.abs(p[k] || 0); }); });
            var fd = 30 + stages * 20 + Math.floor(pet.maxHp * 0.08);
            ctx.doFixedDamage(target, fd, pet);
            ctx.msg("【清念灵体】威力招先手，追加 " + fd + " 点固伤。");
          } else {
            const healTarget = skillEffectTarget(ctx, target, "heal");
            if (healTarget) healTarget.qinglingInvertNext = true;
            const slot = getRoundSkillSlot(target, true);
            if (slot >= 0) {
              ctx.deletePP(target, slot, 3, "清念灵体·威力招后手");
              ctx.detail("【清念灵体】尝试删除对方本回合先手所用技能的 3 PP。");
            }
            ctx.msg("【清念灵体】威力技能后手使出。对方下次获得治疗时，倒置该回合数值最高的一次治疗。");
          }
        }
      }
    }
};

function getWannenPower(pet) {
  const skill = pet.skills.find(item => item.id === "sk_ql_2");
  if (!skill) return 150;
  const spent = Math.max(0, skill.maxPp - skill.pp);
  const marks = pet.bloodlineData?.microLing || 0;
  return Math.min(pet.skills[0]?.pp === 0 ? 1000 : 500, Math.ceil(spent * (150 + marks)));
}

function resolveQinglingHealBatches() {
  const batches = gameState.qinglingHealBatches;
  gameState.qinglingHealBatches = null;
  for (const [target, segments] of batches) {
    if (target.isFainted()) continue;
    let highest = -1;
    if (target.qinglingInvertNext) {
      highest = segments.reduce((best, segment, index) =>
        best < 0 || segment.effective > segments[best].effective ? index : best, -1);
      target.qinglingInvertNext = false;
      target.qinglingInvertThrough = gameState.turnCount + 2;
    }
    segments.forEach((segment, index) => {
      if (target.isFainted()) return;
      target.applyHealSegment(segment.effective, index === highest ? 1 : segment.inversion, target.hp, segment.source);
    });
  }
}

function resolveWanguHeals() {
  const ctx = createBattleContext();
  gameState.wanguHeals = gameState.wanguHeals.filter(heal => {
    if (heal.castTurn >= gameState.turnCount) return true;
    const target = gameState[heal.targetSide];
    if (target && !target.isFainted() && heal.amount > 0) {
      ctx.doHeal(target, heal.amount, { source: battlePetName(heal.owner) + "·万古遗恨" });
      ctx.detail("万古遗恨按施放回合的双方输出差计算治疗，本次为 " + heal.amount + " 点。");
    }
    return false;
  });
}

function recordQinglingMatchingSkills(action, otherPet) {
  if (gameState.microLingAwarded) return;
  const opponentAction = gameState.roundActions?.get(otherPet);
  if (!opponentAction?.used) return;
  const isStatus = action.skill.category === "status";
  if (isStatus !== (opponentAction.skill.category === "status")) return;
  const toAdd = Math.max(0, action.effectivePriority + opponentAction.effectivePriority);
  if (!Number.isFinite(toAdd) || toAdd === 0) return;
  gameState.microLingAwarded = true;
  const pets = [action.user, otherPet];
  const cap = 100 + 20 * pets.reduce((total, pet) => total + pet.skills.filter(skill => skill.pp === 0).length, 0);
  for (const pet of pets) {
    if (pet.bloodline?.name !== "清念灵体") continue;
    const bloodline = pet.bloodlineData ||= {};
    const prior = bloodline.microLingFromMatches || 0;
    const added = Math.min(toAdd, Math.max(0, cap - prior));
    if (!added) continue;
    bloodline.microLingFromMatches = prior + added;
    bloodline.microLing = (bloodline.microLing || 0) + added;
    addMessage("【清念灵体】双方都使用了" + (isStatus ? "变化" : "威力") + "技能，" + pet.name + "获得 " + added + " 点微灵印记。");
  }
}
