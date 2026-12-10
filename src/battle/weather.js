// ---------- WEATHER SYSTEM ----------
function processField() {
  if (gameState.field && gameState.fieldTurns <= 0) {
    addMessage((FIELD_DISPLAY[gameState.field]?.[1] || gameState.field) + "环境已结束。", "system");
    gameState.field = null;
  }
}

// 天气/环境计时在回合末统一递减，保证"持续 N 回合"恰好结算 N 次
function tickEnvironments() {
  [gameState.playerActive, gameState.aiActive].forEach(function(pet) {
    if (!pet) return;
    if (pet.damageCapTurns > 0) pet.damageCapTurns--;
    if (pet.damageReductionTurns > 0) pet.damageReductionTurns--;
    if (pet.healInvertTurns > 0) pet.healInvertTurns--;
  });
  if (gameState.weather) {
    gameState.weatherTurns--;
    if (gameState.weatherTurns <= 0) {
      addMessage((WEATHER_DISPLAY[gameState.weather]?.[1] || gameState.weather) + "天气已结束。", "system");
      gameState.weather = null;
      gameState.weatherTurns = 0;
    }
  }
  if (gameState.field) {
    gameState.fieldTurns--;
    if (gameState.fieldTurns <= 0) {
      gameState.fieldTurns = 0;
      processField();
    }
  }
  if (gameState.forceSkillElement) {
    gameState.forceSkillElementTurns--;
    if (gameState.forceSkillElementTurns <= 0) {
      gameState.forceSkillElement = null; gameState.forceSkillElementTurns = 0;
      if (gameState.jianghuaBuff && gameState.jianghuaBuff.active) {
        gameState.jianghuaBuff.active = false;
        [gameState.playerParty, gameState.aiParty].forEach(function(party) {
          (party || []).forEach(function(pet) {
            pet.healMod = Math.max(0, (pet.healMod || 1) - 1.0);
            pet.dmgMod = Math.max(0, (pet.dmgMod || 1) - 1.0);
          });
        });
      }
      addMessage("极尽降华的全场变系效果结束，双方的技能不再统一视为光系。");
    }
  }
}

function processWeather() {
  if (!gameState.weather || gameState.weatherTurns <= 0) return;
  var p = gameState.playerActive, a = gameState.aiActive;
  switch(gameState.weather) {
    case "sandstorm":
      [p,a].forEach(function(pet) {
        if (pet && !pet.isFainted() && !["earth", "steel", "rock"].some(element => hasPetElement(pet, element))) {
          addMessage("沙暴侵袭" + battlePetName(pet) + "！", "status", battlePetSide(pet));
          createBattleContext().doFixedDamage(pet, Math.floor(pet.maxHp / 16));
        }
      });
      break;
  }
}

const WEATHER_DAMAGE_MULTIPLIERS = {
  sunny: { fire: 1.5, divine_fire: 1.35, water: 0.5, divine_water: 0.65 },
  rainy: { water: 1.4, divine_water: 1.2, fire: 0.6, divine_fire: 0.8 },
  hailstorm: { ice: 1.5 },
  thunderstorm: { electric: 1.35 },
  holy_light: { light: 2 },
  blood_moon: { dark: 1.35 },
  meteor: { rock: 1.5 }
};

function getWeatherDamageMod(atkEl, defEl) {
  const modifiers = WEATHER_DAMAGE_MULTIPLIERS[gameState.weather];
  return modifiers && Object.hasOwn(modifiers, atkEl) ? modifiers[atkEl] : 1;
}

function getArenaPowerDamageMod(att, def, category, element, effectiveness) {
  let multiplier = 1;
  if (gameState.weather === "holy_light" && hasPetElement(def, "light") && !DIVINE_ELEMENTS.has(element)) multiplier *= 0.5;
  if (gameState.weather === "meteor" && hasPetElement(def, "rock") && category === "physical") multiplier *= 0.5;

  switch (gameState.field) {
    case "dark_city": if (hasPetElement(def, "dark")) multiplier *= 0.75; break;
    case "transcendence": if (hasPetElement(def, "fighting")) multiplier *= 0.75; break;
    case "maze": if (hasPetElement(def, "bug") && category === "special") multiplier *= 0.5; break;
    case "iron_wall": if (hasPetElement(def, "steel") && effectiveness > 1) multiplier *= 0.5; break;
    case "fragrance":
      if (hasPetElement(def, "divine_grass")) multiplier *= 0.65;
      else if (hasPetElement(def, "grass")) multiplier *= 0.5;
      break;
    case "miasma": if (hasPetElement(att, "poison") && def.poisoned) multiplier *= 1.35; break;
  }
  return multiplier;
}

function getArenaEffectiveness(atkEl, defender) {
  let multiplier = getEffectiveness(atkEl, defender);
  if (gameState.weather === "nebula" && multiplier > 0 && !DIVINE_ELEMENTS.has(atkEl) &&
    !getPetElements(defender).some(element => DIVINE_ELEMENTS.has(element))) {
    multiplier = 1 / multiplier;
  }
  if (gameState.field === "paradise" && atkEl === "fairy" && multiplier > 0 && multiplier < 1) return 1;
  return multiplier;
}

function getArenaStatMultiplier(pet, stat) {
  if (gameState.field === "fertile_soil") {
    if ((stat === "def" || stat === "spdef") && hasPetElement(pet, "earth")) return 1.3;
    if (stat === "spd" && ["water", "grass", "ice"].some(element => hasPetElement(pet, element))) return 0.7;
  }
  if (gameState.field === "iron_wall" && stat === "spd" && hasPetElement(pet, "steel")) return 0.5;
  return 1;
}

function getArenaHealingModifier(pet, currentModifier) {
  if (gameState.field === "miasma" && !hasPetElement(pet, "poison")) return currentModifier * 0.5;
  if (gameState.field === "paradise" && hasPetElement(pet, "fairy")) return 1.25;
  return currentModifier;
}

function getArenaAccuracy(user, skill, forecastTurn) {
  const accuracy = skill.accuracy ?? 100;
  if (accuracy >= 100 || skill.semiSure || skill.sureHit) return accuracy;
  if (getEffectiveSkillElement(user, skill.element, forecastTurn) !== "electric") return accuracy;
  if (gameState.weather === "sunny") return Math.max(0, accuracy - 5);
  if (gameState.weather === "rainy") return Math.min(100, accuracy + 5);
  return accuracy;
}

function getGaleOrderPreference(a, b) {
  if (gameState.weather !== GALE_WEATHER) return 0;
  return Number(hasPetElement(a, "flying")) - Number(hasPetElement(b, "flying"));
}

function getGaleDamageMultiplier(att, ctx) {
  return gameState.weather === GALE_WEATHER && hasPetElement(att, "flying") &&
    ctx?.sourceSkillOwner === att && ctx.skillAction?.user === att && !ctx.skillAction.backhand ? 1.15 : 1;
}

function hasPowerDamageImmunity(pet) {
  return pet.powerDamageImmuneThroughTurn >= gameState.turnCount;
}

function flushWarzoneFollowup(ctx, target) {
  const action = ctx.skillAction;
  if (gameState.field !== "warzone" || !action?.passedHitChecks || action.warzoneFollowupResolved ||
      action.target !== target || target.isFainted()) return;
  const { user } = action;
  const activeOpponent = getActiveOpponent(user);
  const skill = ctx.sourceSkill;
  const targetsOpponent = (skill?.category !== "status" && skill?.power > 0) || action.opponentEffectAttempted;
  if (target !== activeOpponent || !targetsOpponent) return;

  action.warzoneFollowupResolved = true;
  const missingHp = Math.max(0, target.maxHp + (target.maxHpBonus || 0) - target.hp);
  const damage = Math.floor(missingHp * (hasPetElement(target, "divine_fire") ? 0.15 : 0.2));
  if (damage <= 0) return;
  ctx.msg("【风林火山】追加固伤，基础值 " + damage + " 点。");
  ctx.doFixedDamage(target, damage, user);
}

