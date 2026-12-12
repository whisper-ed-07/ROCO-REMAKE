// 只读正式入口。对照页独立构建，避免覆盖试玩版或混入发布附件。
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { readGame } = require('../test/lib/game-assets');

const root = path.dirname(__dirname);
// 浏览器解析 HTML 时会将 CRLF 变为 LF。嵌入 JSON 前统一换行，保证不同工作副本生成相同的预览。
const normalize = text => text.replaceAll('\r\n', '\n');
const read = name => normalize(fs.readFileSync(path.join(__dirname, name), 'utf8'));
const skins = ['common', 'gold', 'jade', 'ink', 'layout', 'stars'];
const check = process.argv[2] === '--check';
if (process.argv.length > (check ? 3 : 2)) throw Error('用法：node design/build-preview.cjs [--check]');
execFileSync(process.execPath, [path.join(root, 'scripts/build.cjs'), '--check'], { stdio: 'inherit' });

const { html, assets } = readGame(path.join(root, 'ROCO REMAKE.html'));
const inline = file => {
  const { content, contentType } = assets.get(file);
  const tag = contentType === 'text/css' ? 'style' : 'script';
  if (content.toLowerCase().includes('</' + tag)) throw Error('资源含结束标签，无法安全内联 ' + file);
  return '<' + tag + '>\n' + normalize(content) + '\n</' + tag + '>';
};
const sources = normalize(html)
  .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, file) => inline(file))
  .replace(/<script src="([^"]+)"><\/script>/g, (_, file) => {
    const start = file === 'src/main.js' ? '<!-- PREVIEW_START -->\n' : '';
    return start + inline(file);
  });
if (/<script src=|<link rel="stylesheet"/.test(sources) || !sources.includes('<!-- PREVIEW_START -->')) {
  throw Error('入口格式发生变化，请检查脚本顺序和资源路径');
}
function preview(immersive) {
  const css = (immersive ? ['common', 'layout', 'stars'] : skins).map(key => {
    const attrs = immersive ? '' : ' media="not all" data-skin="' + (key === 'layout' ? 'common' : key) + '"';
    return '<style' + attrs + '>\n' + read(key + '.css') + '\n</style>';
  }).join('\n');
  const additions = ['sky.js', 'constellation.js', 'frame.js'].map(file =>
    '<script>\n' + read(file) + '\n</script>').join('\n');
  const game = sources
    .replace('</head>', () => css + '\n<script>\n' + read('storage.js') + '\n</script>\n</head>')
    .replace('<!-- PREVIEW_START -->', () => additions);
  if (immersive) return game
    .replace('<html lang="zh-CN">', '<html lang="zh-CN" data-preview="stars" data-immersive>')
    .replace(/<title>[^<]*<\/title>/, '<title>ROCO REMAKE · 星空</title>');
  return read('shell.html.in').replace('<!-- GAME_SOURCE -->', () => JSON.stringify(game).replaceAll('<', '\\u003c'));
}
for (const [name, immersive] of [['RR-Theme-Preview', false], ['RR-Starry-Sky', true]]) {
  const target = path.join(__dirname, 'dist', name + '.html');
  const output = preview(immersive);
  if (!check) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, output);
    console.log(target);
  } else if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== output) {
    console.error(name + ' 尚未生成或已过期。请运行 node design/build-preview.cjs');
    process.exitCode = 1;
  } else console.log(name + ' 与当前入口和主题源码一致。');
}
