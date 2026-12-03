const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { loadEngine } = require('./lib/harness');

const root = path.join(__dirname, '..');
const { api, sandbox, myMath } = loadEngine(path.join(root, 'ROCO REMAKE.html'));
const { WIKI_GROUPS, WIKI_ARTICLES } = vm.runInContext('({ WIKI_GROUPS, WIKI_ARTICLES })', sandbox);
const articles = new Map(WIKI_ARTICLES.map(article => [article.id, article]));
const textOf = id => articles.get(id).sections
  .flatMap(section => [section.title, ...section.paragraphs]).join('\n');

assert.equal(WIKI_GROUPS.flatMap(group => group.articles).length, 89, '可见条目总数');
assert.equal(WIKI_GROUPS.find(group => group.id === 'weather').articles.length, 26, '天气与环境条目数');

const sunText = textOf('weather-sun');
assert.match(sunText, /本作规则[\s\S]*火系技能的威力伤害提高 50%[\s\S]*神火系提高 35%/);
assert.match(sunText, /水系技能的威力伤害降低 50%[\s\S]*神水系降低 35%/);
assert.match(sunText, /页游资料差异[\s\S]*40%[\s\S]*20%/);
api.gameState.weather = 'sunny';
for (const [element, expected] of Object.entries({ fire: 1.5, divine_fire: 1.35, water: 0.5, divine_water: 0.65 })) {
  assert.equal(sandbox.getWeatherDamageMod(element, 'normal'), expected, `暴晒 ${element}`);
}

const rainText = textOf('weather-rain');
assert.match(rainText, /本作规则[\s\S]*水系技能的威力伤害提高 40%[\s\S]*神水系提高 20%/);
assert.match(rainText, /页游资料差异[\s\S]*总表把普通水系增伤记为 30%/);
api.gameState.weather = 'rainy';
assert.equal(sandbox.getWeatherDamageMod('water', 'normal'), 1.4);

function makePet(id, element = 'normal', spd = 120) {
  return new api.BattlePet({
    id, name: id, emoji: 'X', element, level: 100, skillIds: [],
    baseStats: { hp: 200, atk: 100, def: 100, spatk: 100, spdef: 100, spd }
  });
}

const flying = makePet('翼系', 'flying');
const normal = makePet('普通系');
api.gameState.weather = 'gale';
assert.equal(sandbox.getGaleOrderPreference(flying, normal), 1);
assert.equal(sandbox.getGaleDamageMultiplier(flying, {
  sourceSkillOwner: flying,
  skillAction: { user: flying, backhand: false }
}), 1.15);
assert.match(textOf('weather-gale'), /行动顺序与先动增伤已经确定，无需再次裁定/);
assert.match(textOf('weather-gale'), /哪些技能能够召唤、默认持续几回合仍待确定/);

api.gameState.weather = 'sandstorm';
api.gameState.weatherTurns = 3;
api.gameState.playerActive = normal;
api.gameState.aiActive = makePet('土系', 'earth');
const hpBeforeSand = normal.hp;
sandbox.processWeather();
assert.equal(normal.hp, hpBeforeSand - Math.floor(normal.maxHp / 16));
assert.equal(api.gameState.aiActive.hp, api.gameState.aiActive.maxHp);
assert.match(articles.get('weather-sand').summary, /玩家确认保留的本作自创天气/);
assert.match(textOf('weather-sand'), /最大精力 1\/16/);

const bindPet = makePet('束缚测试');
bindPet.bindTurns = 3;
bindPet.skills = [{ id: 'bind-probe', name: '测试技能', element: 'normal', category: 'status', power: 0,
  accuracy: 100, priority: 9, pp: 5, maxPp: 5 }];
Object.assign(api.gameState, {
  weather: null, turnCount: 5, messages: [], playerActive: bindPet, playerParty: [bindPet],
  aiActive: makePet('束缚对手'), aiParty: []
});
assert.equal(sandbox.getEffectiveSkillPriority(bindPet, bindPet.skills[0]), 9, '束缚不改变本作技能速度');
assert.equal(sandbox.canSwitchPet(bindPet), false, '束缚阻止本作主动换宠');
assert.ok(api.gameState.messages.some(message => message.text.includes('受到束缚，无法换宠')));
assert.match(textOf('status-bind'), /本作当前不会因束缚降低技能速度/);
assert.match(textOf('status-bind'), /页游资料差异[\s\S]*速度值减半并向上取整[\s\S]*不会限制更换宠物/);

const paralyzed = makePet('麻痹测试', 'normal', 160);
Object.assign(api.gameState, { turnCount: 7, messages: [], playerActive: paralyzed, playerParty: [paralyzed] });
const speedBeforeParalyze = paralyzed.getStat('spd');
assert.equal(sandbox.applyEffect(paralyzed, 'paralyze'), true);
assert.equal(paralyzed.getStat('spd'), Math.floor(speedBeforeParalyze * 0.5));
myMath.random = () => 0.1;
assert.equal(paralyzed.canAct(), false, '麻痹施加当回合可阻断行动');
assert.ok(api.gameState.messages.some(message => message.text.includes('麻痹了')));
assert.match(articles.get('status-paralyze').title, /^麻痹/);
assert.match(textOf('status-paralyze'), /每回合有 25% 概率无法行动[\s\S]*施加麻痹[\s\S]*立即接受这次判定/);
assert.match(textOf('status-paralyze'), /页游资料使用“麻醉”[\s\S]*速度降低 1 级[\s\S]*不会在该回合阻止行动/);

console.log('PASS RRWIKI 本作场地与异常规则、资料差异及当前引擎表现');
