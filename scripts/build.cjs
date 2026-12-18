const fs = require('node:fs');
const path = require('node:path');
const { readPetText } = require('./pet-text.cjs');
const { fontSheet, fontStyles } = require('./fonts.cjs');

const root = path.join(__dirname, '..');
const entryName = 'ROCO REMAKE.html';
const petTextFile = 'data/pet-text.generated.js';
const styleFiles = [
  fontSheet,
  'styles/01-foundation-menu-team.css',
  'styles/02-battle.css',
  'styles/03-management-dialogs.css',
  'styles/04-layout-theme.css',
  'styles/05-theme-menu-management.css',
  'styles/06-battle-forms-responsive.css',
  'styles/07-motion-battle-controls.css',
  'styles/08-compact-layout-settings.css',
  'styles/09-wiki.css',
  'styles/10-pet-workspace.css',
  'styles/11-settings.css',
];
// 两种构建共用同一份样式顺序。可选样式默认停用，原版只应用基础样式。
const skinStyles = [
  ['common', 'common.css'],
  ['gold', 'gold.css'],
  ['common', 'layout.css'],
  ['stars', 'stars.css'],
  ['stars', 'star-scenes.css'],
  ['stars', 'star-settings.css'],
  ['stars', 'star-roster.css'],
  ['stars', 'star-library.css'],
  ['stars', 'star-battle.css'],
  ['dome', 'dome.css'],
].map(([skin, name]) => ({
  file: 'styles/themes/' + name,
  attrs: ' data-skin="' + skin + '" media="not all"',
}));
// 保留现有浏览器全局作用域和初始化顺序。
const sourceFiles = [
  'runtime.js',
  'data/elements.js',
  'pets/dimo.js',
  'pets/clock.js',
  'pets/qingyu.js',
  'pets/qingling.js',
  'data/catalog.js',
  'data/wiki-pets.js',
  'data/wiki-battle.js',
  'data/wiki-clock-dimo.js',
  'data/wiki-qing-pets.js',
  'data/wiki-weather.js',
  'data/wiki-statuses.js',
  'data/wiki-stages.js',
  'data/wiki.js',
  'storage.js',
  'battle/presentation.js',
  'battle/model.js',
  'battle/context.js',
  'battle/effects.js',
  'ui/turn-timer.js',
  'battle/weather.js',
  'battle/status.js',
  'ui/battle-log.js',
  'battle/ai.js',
  'battle/simulation.js',
  'battle/turn.js',
  'ui/bloodline.js',
  'ui/battle-status.js',
  'ui/battle-playback.js',
  'ui/navigation.js',
  'ui/wiki.js',
  'ui/dome.js',
  'ui/team-selection.js',
  'ui/battle.js',
  'ui/editors.js',
  'ui/sky.js',
  'ui/constellation.js',
  'ui/settings.js',
  'ui/data-transfer.js',
  'main.js',
];

function readSource(file) {
  // 源码入口由浏览器统一换行，内联版也保持一致。
  return fs.readFileSync(path.join(root, 'src', file), 'utf8').replaceAll('\r\n', '\n');
}

function renderPage(styles, scripts) {
  return template
    .replace('{{STYLE_TAGS}}', () => styles)
    .replace('{{SCRIPT_TAGS}}', () => scripts);
}

function isCurrent(file, contents) {
  return fs.existsSync(file) && fs.readFileSync(file, 'utf8') === contents;
}

function writeIfChanged(file, contents) {
  if (isCurrent(file, contents)) return;
  const parent = path.dirname(file);
  fs.mkdirSync(parent, { recursive: true });
  // 同一文件系统内替换，浏览器和测试只会读到完整文件。
  const directory = fs.mkdtempSync(path.join(parent, '.roco-build-'));
  const temporary = path.join(directory, 'artifact');
  try {
    fs.writeFileSync(temporary, contents, 'utf8');
    fs.renameSync(temporary, file);
  } finally {
    if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
    fs.rmdirSync(directory);
  }
}

const template = readSource('index.html');
const fontCss = fontStyles(process.argv[2] === '--standalone');
const styles = styleFiles.map(file => file === fontSheet ? fontCss : readSource(file));
const skins = skinStyles.map(({ file, attrs }) => ({ file, attrs, css: readSource(file) }));
const scripts = sourceFiles.map(readSource);
// 转义 "<"，让同一份原文也能安全地用于单文件导出。
const { skillText, bloodlineText, skillHeaders, bloodlineHeaders, petProfiles } = readPetText(root);
const petText = '// 由 node scripts/build.cjs 根据 pets/*.txt 生成。\n' +
  Object.entries({
    ORIGINAL_SKILL_TEXT: skillText,
    BLOODLINE_ORIGINALS: bloodlineText,
    ORIGINAL_SKILL_HEADERS: skillHeaders,
    ORIGINAL_BLOODLINE_HEADERS: bloodlineHeaders,
    ORIGINAL_PET_PROFILES: petProfiles
  })
    .map(([name, value]) => 'const ' + name + ' = ' + JSON.stringify(value, null, 2).replaceAll('<', '\\u003c') + ';\n')
    .join('');

const entry = '<!-- 由 node scripts/build.cjs 生成。 -->\n' + renderPage(
  styleFiles.map(file => '<link rel="stylesheet" href="src/' + file + '">')
    .concat(skins.map(({ file, attrs }) => '<link rel="stylesheet" href="src/' + file + '"' + attrs + '>')).join('\n'),
  [petTextFile, ...sourceFiles].map(file => '<script src="src/' + file + '"></script>').join('\n')
);
const artifacts = [
  [path.join(root, 'src', petTextFile), petText],
  [path.join(root, 'src', fontSheet), fontCss],
  [path.join(root, entryName), entry],
];

switch (process.argv[2]) {
  case '--check': {
    const stale = artifacts.filter(([file, contents]) => !isCurrent(file, contents));
    if (stale.length) {
      console.error('构建文件与源码不同步，请运行 node scripts/build.cjs。');
      for (const [file] of stale) console.error(path.relative(root, file));
      process.exitCode = 1;
    }
    break;
  }
  case '--standalone': {
    const license = fs.readFileSync(path.join(root, 'LICENSE'), 'utf8').replaceAll('\r\n', '\n');
    const notice = 'MIT 许可仅适用于程序代码。原创宠物与技能设定及原文由作者保留版权。字体按 SIL OFL 1.1 分发。';
    writeIfChanged(path.join(root, 'dist', entryName), renderPage(
      ['<style>\n' + styles.join('') + '</style>']
        .concat(skins.map(({ attrs, css }) => '<style' + attrs + '>\n' + css + '\n</style>')).join('\n'),
      '<!-- ' + notice + '\n' + license + '\n-->\n<script>\n' + petText + scripts.join('\n') + '</script>'
    ));
    break;
  }
  case undefined:
    for (const [file, contents] of artifacts) writeIfChanged(file, contents);
    break;
  default:
    console.error('用法：node scripts/build.cjs [--check | --standalone]');
    process.exitCode = 1;
}
