const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const context = vm.createContext({});
for (const path of ['src/data/elements.js', 'src/ui/data-transfer.js', 'src/ui/navigation.js']) {
  vm.runInContext(fs.readFileSync(path, 'utf8'), context, { filename: path });
}
vm.runInContext('function escapeHtml(value) { return String(value); }', context);
function run(code) { return vm.runInContext(code, context); }
assert.match(run('renderPetElements({element:"flying", secondaryElement:"ice"})'), /翼系.*冰系/);
assert.match(run('renderPetElements({element:"flying"})'), /翼系/);
const pet = '{name:"测试",emoji:"🐾",level:100,baseStats:{hp:100,atk:100,def:100,spatk:100,spdef:100,spd:100},skillIds:[],element:"flying"';
assert.equal(run(`transferPetFields(${pet},secondaryElement:"ice"},"宠物",false).secondaryElement`), 'ice');
assert.equal(run(`transferPetFields(${pet}},"宠物",false).secondaryElement`), undefined);
assert.throws(() => run(`transferPetFields(${pet},secondaryElement:"flying"},"宠物",false)`));
assert.throws(() => run(`transferPetFields(${pet},secondaryElement:"divine_fire"},"宠物",false)`));
assert.throws(() => run(`transferPetFields(${pet.replace('flying','divine_fire')},secondaryElement:"ice"},"宠物",false)`));
console.log('双属性显示与存档校验通过');
