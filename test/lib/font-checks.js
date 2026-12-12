const assert = require('node:assert/strict');

// 只检查设置值会漏掉字体文件损坏、离线加载失败和浏览器回退到系统字的情况。
async function checkFontFiles(send) {
  const load = async () => {
    const names = [...FONT_OPTIONS_CN, ...FONT_OPTIONS_EN].filter(font => font.id !== 'system').map(font => font.fam);
    const faces = [...document.fonts];
    const available = new Set(faces.map(face => face.family.replace(/["']/g, '')));
    const missing = names.filter(name => !available.has(name));
    if (missing.length) throw Error('缺少字体 ' + missing.join(', '));
    const failed = [];
    await Promise.all(faces.map(face => face.load().catch(() => failed.push(face.family + '/' + face.weight))));
    return { count: faces.length, failed };
  };
  const response = await send('Runtime.evaluate', {
    expression: '(' + load.toString() + ')()', awaitPromise: true, returnByValue: true
  });
  if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
  assert.deepEqual(response.result.value, { count: require('../../src/fonts/sources.json').length, failed: [] }, '全部本地字体与字重加载成功');
}

// 在独立测试窗口中用真实的下拉框切换字体，核对浏览器最终使用的字形。
async function checkStarFonts(send, inspect, size) {
  const ids = await inspect(() => ['cn', 'en'].map(lang =>
    Array.from(get('#font-' + lang).options, option => option.value).filter(value => value !== 'system')));
  const seen = [new Set(), new Set()];
  await send('DOM.enable');
  await send('CSS.enable');
  await size(320, 568);
  for (let i = 0; i < Math.max(...ids.map(list => list.length)); i++) {
    const choices = ids.map(list => list[i % list.length]);
    await inspect((cn, en) => {
      font('#font-cn', cn);
      font('#font-en', en);
      click('#settings-back');
    }, ...choices);
    await send('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => new Promise(requestAnimationFrame))', awaitPromise: true });
    await inspect(en => {
      const ai = get('#opponent-ai-select');
      const rect = ai.getBoundingClientRect();
      eq(rect.left >= -1 && rect.right <= innerWidth + 1, true, en + ' 的对手 AI 选框在视口内 ' + rect.left + ' / ' + rect.right);
      layout();
    }, choices[1]);
    const { root } = await send('DOM.getDocument');
    for (const [index, selector] of ['#btn-battle .menu-action-title', '#btn-wiki .menu-action-title'].entries()) {
      const { nodeId } = await send('DOM.querySelector', { nodeId: root.nodeId, selector });
      const { fonts } = await send('CSS.getPlatformFontsForNode', { nodeId });
      assert.ok(fonts.length && fonts.every(face => face.isCustomFont), choices[index] + ' 在星图上实际使用内置字形 ' + JSON.stringify(fonts));
      seen[index].add(fonts[0].postScriptName || fonts[0].familyName);
    }
    await inspect(() => click('#lobby-settings'));
  }
  assert.deepEqual(seen.map(set => set.size), ids.map(list => list.length), '星空中英文选项分别渲染不同字体');
  await send('CSS.disable');
  await send('DOM.disable');
  await size(360, 800);
}

module.exports = { checkFontFiles, checkStarFonts };
