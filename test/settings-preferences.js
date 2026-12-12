const assert = require('node:assert/strict');
const path = require('node:path');
const { loadEngine } = require('./lib/harness');

const { sandbox } = loadEngine(process.argv[2] || path.join(__dirname, '..', 'ROCO REMAKE.html'));
const { preferences, settingFields, setPreference, localStorage, document } = sandbox;
assert.equal(settingFields.detailsTrigger.label, '血脉详情打开方式');
const attrs = new Map();
document.documentElement.setAttribute = (name, value) => attrs.set(name, value);
const examples = {
  skin: ['original', 'stars'],
  textSize: ['standard', 'extra'],
  battlePace: ['standard', 'fast'],
  hpDisplay: ['value', 'both'],
  logWidth: ['standard', 'wide'],
  logFollow: ['on', 'off'],
  hotkeys: ['off', 'on'],
  detailsTrigger: ['both', 'click']
};
for (const [name, [initial, option]] of Object.entries(examples)) {
  assert.equal(preferences[name], initial, name + ' 默认值');
  assert.equal(setPreference(name, option), true);
  assert.equal(preferences[name], option);
  assert.equal(localStorage.getItem(settingFields[name].key), option);
  const attr = 'data-' + name.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase());
  assert.equal(attrs.get(attr), option, name + ' 同步文档属性');
  assert.equal(setPreference(name, 'invalid'), false);
  assert.equal(localStorage.getItem(settingFields[name].key), option);
}
assert.equal(setPreference('unknown', 'on'), false);
assert.equal(setPreference('theme', 'light'), true);
assert.equal(localStorage.getItem('roco_theme'), 'light');
assert.equal(preferences.skin, 'stars', '明暗模式不重置界面主题');
assert.equal(setPreference('skin', 'gold'), true);
assert.equal(attrs.get('data-theme'), 'light', '切换界面主题保留原有明暗模式');
assert.equal(localStorage.getItem('roco_skin'), 'gold');
assert.equal(setPreference('skin', 'jade'), false, '不开放仅供评审的主题');
assert.equal(setPreference('logSize', 'expanded'), true);
assert.equal(localStorage.getItem('roco_log_size'), 'expanded');
assert.equal(attrs.get('data-log-size'), 'expanded');

localStorage.setItem = () => { throw new Error('storage denied'); };
assert.equal(setPreference('skin', 'original'), false);
assert.equal(attrs.get('data-skin'), 'original');
assert.equal(setPreference('textSize', 'large'), false);
assert.equal(preferences.textSize, 'large', '存储被拒绝时保留当次偏好');
assert.equal(attrs.get('data-text-size'), 'large');
console.log('new preference defaults, persistence and storage denial passed');
