const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { readPetText } = require('../scripts/pet-text.cjs');
const { loadEngine } = require('./lib/harness');

const root = path.join(__dirname, '..');
const { api, sandbox } = loadEngine(path.join(root, 'ROCO REMAKE.html'));
const {
  WIKI_GROUPS, WIKI_ARTICLES, WIKI_TERM_LINKS, BLOODLINE_ORIGINALS, ORIGINAL_SKILL_TEXT,
  ORIGINAL_SKILL_HEADERS, ORIGINAL_BLOODLINE_HEADERS, ORIGINAL_PET_PROFILES, WIKI_SHUNHUA_ORIGINAL
} = vm.runInContext(`({
  WIKI_GROUPS, WIKI_ARTICLES, WIKI_TERM_LINKS, BLOODLINE_ORIGINALS, ORIGINAL_SKILL_TEXT,
  ORIGINAL_SKILL_HEADERS, ORIGINAL_BLOODLINE_HEADERS, ORIGINAL_PET_PROFILES, WIKI_SHUNHUA_ORIGINAL
})`, sandbox);

const articles = new Map(WIKI_ARTICLES.map(article => [article.id, article]));
const visibleArticles = WIKI_GROUPS.flatMap(group => group.articles);
const visibleIds = new Set(visibleArticles.map(article => article.id));
assert.equal(articles.size, WIKI_ARTICLES.length, '条目 ID 重复');
assert.equal(visibleIds.size, visibleArticles.length, '可见条目 ID 重复');

function directoryArticleIds(nodes) {
  return nodes.flatMap(node => {
    if (node.children) return directoryArticleIds(node.children);
    assert.ok(node.articleId, `${node.label} 缺少条目 ID`);
    return [node.articleId];
  });
}

for (const group of WIKI_GROUPS) {
  const groupIds = group.articles.map(article => article.id);
  if (group.directory) {
    const directoryIds = directoryArticleIds(group.directory);
    assert.equal(directoryIds.length, groupIds.length, `${group.title} 的目录条目数`);
    assert.deepEqual(new Set(directoryIds), new Set(groupIds), `${group.title} 的目录条目`);
  }
  for (const id of groupIds) assert.ok(articles.has(id), `目录缺少目标条目 ${id}`);
}

const termLinks = [...WIKI_TERM_LINKS, ...visibleArticles.flatMap(article => article.termLinks || [])];
for (const { term, articleId } of termLinks) {
  assert.ok(visibleIds.has(articleId), `术语「${term}」缺少可见目标 ${articleId}`);
}

const { bloodlineText, skillText, skillHeaders, bloodlineHeaders, petProfiles } = readPetText(root);
assert.deepEqual({ ...BLOODLINE_ORIGINALS }, bloodlineText, '生成血脉原文与 TXT 不一致');
assert.deepEqual({ ...ORIGINAL_SKILL_TEXT }, skillText, '生成技能原文与 TXT 不一致');
assert.deepEqual({ ...ORIGINAL_SKILL_HEADERS }, skillHeaders, '生成技能标题与 TXT 不一致');
assert.deepEqual({ ...ORIGINAL_BLOODLINE_HEADERS }, bloodlineHeaders, '生成血脉标题与 TXT 不一致');
assert.deepEqual({ ...ORIGINAL_PET_PROFILES }, petProfiles, '生成宠物基本数据与 TXT 不一致');
const shunhuaOriginal = skillText.sk_jydm_5.split('\n').find(line => line.startsWith('瞬华环境：'));
assert.equal(WIKI_SHUNHUA_ORIGINAL, shunhuaOriginal, '瞬华条目与极影迪莫 TXT 不一致');

function assertOriginalArticle(id, text) {
  const article = articles.get(id);
  assert.ok(article, `缺少原文条目 ${id}`);
  assert.ok(typeof text === 'string' && text.trim(), `${id} 缺少原文`);
  assert.equal(article.sourceKind, 'player-txt', `${id} 的来源`);
  assert.equal(article.annotateTerms, true, `${id} 未启用术语注释`);
  assert.deepEqual([...article.sections.flatMap(section => section.paragraphs)], [text], `${id} 的正文与原文不一致`);
}

const petSlugs = {
  pet_bmhs: 'clock',
  pet_jydm: 'dimo',
  pet_qingling: 'qingling',
  pet_qy: 'qingyu'
};
const petGroup = WIKI_GROUPS.find(group => group.id === 'pets');
assert.ok(petGroup, '缺少宠物资料目录');
assert.equal(petGroup.directory.length, 4, '宠物资料须含四只宠物');
assert.equal(petGroup.articles.length, 28, '宠物资料须含 4 个基本页、4 个血脉页和 20 个技能页');

for (const [petId, slug] of Object.entries(petSlugs)) {
  const pet = api.DEFAULT_PETS.find(entry => entry.id === petId);
  assert.ok(pet, `缺少内置宠物 ${petId}`);
  const branch = petGroup.directory.find(node => node.label === pet.name);
  assert.ok(branch, `目录缺少 ${pet.name}`);
  assert.equal(branch.children.length, 1, `${pet.name} 须有一组宠物基本数据`);
  const [basicData] = branch.children;
  assert.equal(basicData.label, '宠物基本数据');
  assert.equal(basicData.children.length, 3, `${pet.name} 须有种族值与属性、血脉和技能`);
  const [profile, bloodline, skills] = basicData.children;

  assert.equal(profile.label, '种族值与属性');
  assert.equal(profile.articleId, `pet-profile-${slug}`);
  const profileArticle = articles.get(profile.articleId);
  assert.equal(profileArticle.title, pet.name);
  assert.equal(profileArticle.sourceKind, 'player-txt', `${pet.name} 基本页的来源`);
  assert.equal(profileArticle.annotateTerms, true, `${pet.name} 基本页未启用术语注释`);
  assert.deepEqual([...profileArticle.sections.map(section => section.title)], ['宠物基本数据', '血脉', '技能']);
  const [profileSection, bloodlineSection, skillSection] = profileArticle.sections;
  const bloodlineHeading = bloodlineHeaders[petId].match(/^(?:\[图片\])?血脉：(.+)$/);
  assert.ok(bloodlineHeading, `${pet.name} 的 TXT 血脉标题不可识别`);
  const bloodlineName = bloodlineHeading[1].trim();
  assert.deepEqual([...profileSection.paragraphs], [petProfiles[petId]], `${pet.name} 基本数据与 TXT 不一致`);
  assert.deepEqual([...bloodlineSection.paragraphs], [bloodlineName], `${pet.name} 血脉名与 TXT 不一致`);
  const expectedSkillHeadings = pet.skillIds.map(id => skillHeaders[id]).join('\n');
  assert.deepEqual([...skillSection.paragraphs], [expectedSkillHeadings], `${pet.name} 技能标题与 TXT 不一致`);

  assert.equal(bloodline.articleId, `pet-bloodline-${slug}`);
  assertOriginalArticle(bloodline.articleId, BLOODLINE_ORIGINALS[petId]);
  assert.equal(bloodline.label, `血脉：${bloodlineName}`);
  assert.equal(articles.get(bloodline.articleId).title, bloodline.label);
  assert.equal(skills.label, '技能');
  assert.equal(skills.children.length, 5, `${pet.name} 须有五个技能页`);
  assert.deepEqual([...directoryArticleIds(skills.children)], [...pet.skillIds.map(id => `pet-skill-${id}`)]);
  for (const id of pet.skillIds) assertOriginalArticle(`pet-skill-${id}`, ORIGINAL_SKILL_TEXT[id]);
}

const legacyIds = [
  'clock-survival', 'clock-creation', 'clock-rewind',
  'dimo-mark', 'dimo-screen', 'dimo-fields',
  'qingling-bloodline', 'qingling-power', 'qingling-pressure',
  'qingyu-forms', 'qingyu-wing-skills', 'qingyu-ice-skills'
];
for (const id of legacyIds) {
  assert.ok(articles.has(id), `缺少兼容条目 ${id}`);
  assert.ok(!visibleIds.has(id), `兼容条目 ${id} 出现在可见目录中`);
}

assert.deepEqual([...articles.get('field-shunhua').sections[0].paragraphs], [shunhuaOriginal], '瞬华正文未直接使用 TXT 原文');

console.log('PASS RRWIKI 四宠目录、基本数据与标题原文、24 个原文页、术语链接及 12 个旧条目兼容');
