// 只读正式入口。对照页独立构建，避免覆盖试玩版或混入发布附件。
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { readGame } = require('../test/lib/game-assets');

const root = path.dirname(__dirname);
// 浏览器解析 HTML 时会将 CRLF 变为 LF。嵌入 JSON 前统一换行，保证不同工作副本生成相同的预览。
const normalize = text => text.replaceAll('\r\n', '\n');
const read = name => normalize(fs.readFileSync(path.join(__dirname, name), 'utf8'));
const target = path.join(__dirname, 'dist', 'RR-Theme-Preview.html');
const skins = ['common', 'gold', 'jade', 'ink', 'layout'];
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
const styles = skins.map(key =>
  '<style media="not all" data-skin="' + (key === 'layout' ? 'common' : key) + '">\n' + read(key + '.css') + '\n</style>'
).join('\n');
const game = normalize(html)
  .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, file) => inline(file))
  .replace('</head>', () => styles + '\n<script>\n' + read('storage.js') + '\n</script>\n</head>')
  .replace(/<script src="([^"]+)"><\/script>/g, (_, file) => {
    const start = file === 'src/main.js' ? '<script>\n' + read('frame.js') + '\n</script>\n' : '';
    return start + inline(file);
  });
if (/<script src=|<link rel="stylesheet"/.test(game) || !game.includes(read('frame.js'))) {
  throw Error('入口格式发生变化，请检查脚本顺序和资源路径');
}
const output = read('shell.html.in').replace('<!-- GAME_SOURCE -->', () => JSON.stringify(game).replaceAll('<', '\\u003c'));
if (check) {
  if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== output) {
    console.error('主题对照页尚未生成或已过期。请运行 node design/build-preview.cjs');
    process.exitCode = 1;
  } else console.log('主题对照页与当前入口和主题源码一致。');
} else {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, output);
  console.log(target);
}
