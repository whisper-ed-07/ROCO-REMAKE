const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const directory = path.join(__dirname, '../src/fonts');
const catalog = require('../src/fonts/sources.json');
const fontSheet = 'fonts/faces.generated.css';

// 开发入口按需加载相对路径，单文件和独立预览带上同一套字体与授权声明。
function fontStyles(inline = false) {
  const license = fs.readFileSync(path.join(directory, 'OFL.txt'), 'utf8').replaceAll('\r\n', '\n');
  if (!license.includes('SIL OPEN FONT LICENSE Version 1.1') || /\*\/|<\/style/i.test(license)) {
    throw Error('请检查 src/fonts/OFL.txt');
  }
  const heading = inline ? '/*\n' + license + '*/' : '/* 由 node scripts/build.cjs 生成。字体授权见同目录 OFL.txt。 */';
  const rules = catalog.map(({ file, family, weight, sha256 }) => {
    if (!/^[a-z0-9]+-[1-9]00\.woff2$/.test(file) || !/^[a-zA-Z0-9 ]+$/.test(family) ||
        !file.endsWith('-' + weight + '.woff2')) throw Error('字体清单条目无效 ' + file);
    const data = fs.readFileSync(path.join(directory, file));
    if (createHash('sha256').update(data).digest('hex') !== sha256) throw Error('字体校验失败 ' + file);
    const url = inline ? 'data:font/woff2;base64,' + data.toString('base64') : './' + file;
    return '@font-face { font-family:"' + family + '"; font-style:normal; font-weight:' + weight +
      '; font-display:swap; src:url("' + url + '") format("woff2"); }';
  });
  return [heading, ...rules, ''].join('\n');
}

module.exports = { fontSheet, fontStyles };
