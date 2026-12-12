const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { loadEngine } = require('./lib/harness');

const { sandbox, api } = loadEngine(process.argv[2] || path.join(__dirname, '..', 'ROCO REMAKE.html'));
const { localStorage: store, collectGameData, validateGameData, captureGameDataStorage, applyGameDataImport } = sandbox;
const builtinPet = api.DEFAULT_PETS[0];
const builtinSkill = api.DEFAULT_SKILLS[0];
const wikiId = vm.runInContext('WIKI_ARTICLES[0].id', sandbox);
const wikiKey = 'pbg_wiki_article_override:' + wikiId;
const skillId = 'custom_skill_transfer';
const petId = 'custom_pet_transfer';
const draft = {
  ...collectGameData(),
  pets: [
    { id: petId, name: '练习宠', emoji: '🐾', element: builtinPet.element, level: 50,
      stats: { hp: 100, atk: 100, def: 100, spatk: 100, spdef: 100, spd: 100 },
      skillIds: [skillId], ownedSkillIds: [skillId] },
    { id: builtinPet.id, name: '旧版配置', skillIds: builtinPet.skillIds.slice(0, 2) }
  ],
  skills: [
    { id: skillId, name: '练习招式', desc: '描述', category: 'special',
      element: builtinSkill.element, power: 55, pp: 8, accuracy: 100 },
    { id: builtinSkill.id, name: '别名', desc: '原招式别名' }
  ],
  loadouts: { [builtinPet.id]: { name: '装备配置', skillIds: builtinPet.skillIds.slice(0, 2).reverse() } },
  preferences: { theme: 'light', textSize: 'extra' },
  wiki: { [wikiId]: { title: '自编条目', summary: '摘要', sections: [{ title: '小节', paragraphs: ['正文'] }] } }
};

store.setItem('unrelated', 'should stay private');
store.setItem(api.STORAGE_KEY_PETS, JSON.stringify([{ id: builtinPet.id, name: '导入前配置' }]));
const initial = captureGameDataStorage(store);
assert.throws(() => validateGameData({ ...draft, version: 2 }), /版本/);
assert.throws(() => validateGameData({ ...draft, loadouts: { unknown: {} } }), /宠物装备 ID/);
assert.throws(() => validateGameData({ ...draft, preferences: { theme: 'other' } }), /明暗模式/);
assert.throws(() => validateGameData({ ...draft, preferences: { skin: 'other' } }), /界面主题/);
assert.throws(() => validateGameData({ ...draft, pets: [{ ...draft.pets[0], level: '50' }] }), /等级/);
assert.throws(() => validateGameData({ ...draft, skills: [{ ...draft.skills[0], element: [builtinSkill.element] }] }), /元素/);
assert.throws(() => validateGameData({ ...draft, wiki: { [wikiId]: { title: '缺少正文' } } }), /RRWIKI/);
assert.throws(() => validateGameData({ ...draft, skills: [] }), new RegExp(skillId + ' 不可用'));
assert.throws(() => validateGameData({ ...draft, pets: [{ ...draft.pets[0], skillIds: ['missing_skill'] }] }), /missing_skill 不可用/);
assert.throws(() => validateGameData({ ...draft, pets: [{ ...draft.pets[0], ownedSkillIds: [builtinSkill.id] }] }),
  new RegExp(skillId + ' 不可用'));
assert.throws(() => validateGameData({ ...draft, loadouts: { [builtinPet.id]: { skillIds: [skillId] } } }),
  new RegExp(skillId + ' 不可用'));
assert.doesNotThrow(() => validateGameData({
  ...draft, loadouts: { [builtinPet.id]: { skillIds: [skillId], ownedSkillIds: [skillId] } }
}));
assert.deepEqual(captureGameDataStorage(store), initial, '预审和拒绝无写入');

const checked = validateGameData(draft);
assert.equal(checked.preferences.skin, 'original', '未指定界面主题的旧备份仍用原版');
store.setItem('roco_theme', 'system');
assert.throws(() => applyGameDataImport(checked, initial), /本地数据已更改/);
store.removeItem('roco_theme');

let attempts = 0;
const failingStore = {
  ...store,
  setItem(key, value) {
    if (++attempts === 5) throw new Error('simulated quota failure');
    store.setItem(key, value);
  }
};
assert.throws(() => applyGameDataImport(checked, initial, failingStore), /原有数据已保留/);
assert.deepEqual(captureGameDataStorage(store), initial, '多次写入后失败恢复原始存档');

const importedPreferences = applyGameDataImport(checked, initial);
Object.assign(sandbox.preferences, importedPreferences);
assert.equal(store.getItem('roco_theme'), 'light');
assert.equal(store.getItem('roco_skin'), 'original');
assert.equal(sandbox.setPreference('skin', 'stars'), true);
const exported = collectGameData();
assert.equal(exported.preferences.skin, 'stars');
assert.equal(sandbox.setPreference('skin', 'gold'), true);
Object.assign(sandbox.preferences, applyGameDataImport(exported, captureGameDataStorage(store)));
assert.equal(store.getItem('roco_skin'), 'stars', '导出后重新导入保留界面主题');
assert.equal(store.getItem('roco_theme'), 'light', '导出后重新导入保留明暗模式');
assert.equal(store.getItem('roco_text_size'), 'extra');
assert.equal(store.getItem('roco_motion'), 'system', '缺少的新偏好读取默认值');
assert.equal(api.findSkill(skillId).maxPp, 8);
assert.equal(api.findSkill(builtinSkill.id).name, '别名');
assert.equal(api.findPet(petId).baseStats.hp, 100);
assert.equal(api.findPet(petId).skillIds[0], skillId);
assert.equal(api.findPet(builtinPet.id).name, '装备配置');
assert.deepEqual(Array.from(api.findPet(builtinPet.id).skillIds), Array.from(draft.loadouts[builtinPet.id].skillIds));
assert.equal(sandbox.readWikiArticleOverride(wikiId).title, '自编条目');
assert.equal(store.getItem('unrelated'), 'should stay private');
assert.doesNotMatch(JSON.stringify(collectGameData()), /should stay private/);

// 旧版删除技能后可能留下自有池或内置配招记录，导出时修复副本。
const savedSkills = store.getItem(api.STORAGE_KEY_SKILLS);
const savedLoadouts = store.getItem('pbg_pet_loadouts');
store.setItem(api.STORAGE_KEY_SKILLS, '[]');
store.setItem('pbg_pet_loadouts', JSON.stringify({
  [builtinPet.id]: { skillIds: [skillId], ownedSkillIds: [skillId] }
}));
const staleSnapshot = captureGameDataStorage(store);
const repairedExport = collectGameData();
assert.doesNotThrow(() => validateGameData(repairedExport));
assert.equal(repairedExport.pets.find(pet => pet.id === petId).skillIds.length, 0);
assert.equal(repairedExport.loadouts[builtinPet.id].skillIds.length, 0);
assert.deepEqual(captureGameDataStorage(store), staleSnapshot, '导出清理仅作用于导出文件');
store.setItem(api.STORAGE_KEY_SKILLS, savedSkills);
store.setItem('pbg_pet_loadouts', savedLoadouts);

const second = { ...checked, pets: [], skills: [], loadouts: {}, wiki: {} };
applyGameDataImport(second, captureGameDataStorage(store));
assert.equal(api.findPet(petId), undefined);
assert.equal(api.findSkill(skillId), undefined);
assert.equal(api.findPet(builtinPet.id).name, builtinPet.name);
assert.equal(store.getItem(wikiKey), null, '覆盖时清理缺少的百科修改');
assert.equal(store.getItem('unrelated'), 'should stay private');
console.log('data transfer validation, replacement and rollback passed');
