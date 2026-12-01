const assert = require('node:assert/strict');
const path = require('node:path');
const { loadEngine } = require('./lib/harness');

const { sandbox } = loadEngine(process.argv[2] || path.join(__dirname, '..', 'ROCO REMAKE.html'));
const { preferences, settingFields, setPreference, localStorage, document } = sandbox;
assert.equal(settingFields.detailsTrigger.label, '血脉详情打开方式');
const attrs = new Map();
document.documentElement.setAttribute = (name, value) => attrs.set(name, value);
const examples = {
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
assert.equal(setPreference('logSize', 'expanded'), true);
assert.equal(localStorage.getItem('roco_log_size'), 'expanded');
assert.equal(attrs.get('data-log-size'), 'expanded');

localStorage.setItem = () => { throw new Error('storage denied'); };
assert.equal(setPreference('textSize', 'large'), false);
assert.equal(preferences.textSize, 'large', '存储被拒绝时保留当次偏好');
assert.equal(attrs.get('data-text-size'), 'large');
console.log('new preference defaults, persistence and storage denial passed');
