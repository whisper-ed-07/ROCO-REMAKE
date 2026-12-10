// Node 22+ 与本机 Chromium。可用 ROCO_CHROMIUM 指定可执行文件。
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { pathToFileURL } = require('node:url');

const browser = [
  process.env.ROCO_CHROMIUM,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium', '/usr/bin/google-chrome'
].find(candidate => candidate && fs.existsSync(candidate));

async function until(read, description) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const result = await read();
    if (result) return result;
    await delay(50);
  }
  throw new Error('等待超时：' + description);
}

async function connect(endpoint) {
  const socket = new WebSocket(endpoint);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  let sequence = 0;
  function send(method, params = {}) {
    const id = ++sequence;
    return new Promise((resolve, reject) => {
      function receive(event) {
        const response = JSON.parse(event.data);
        if (response.id !== id) return;
        clearTimeout(timer);
        socket.removeEventListener('message', receive);
        if (response.error) reject(new Error(response.error.message));
        else resolve(response.result);
      }
      const timer = setTimeout(() => {
        socket.removeEventListener('message', receive);
        reject(new Error('Chromium 命令超时：' + method));
      }, 6000);
      socket.addEventListener('message', receive);
      socket.send(JSON.stringify({ id, method, params }));
    });
  }
  return {
    send,
    requestBrowserClose() {
      if (socket.readyState !== WebSocket.OPEN) return false;
      socket.send(JSON.stringify({ id: ++sequence, method: 'Browser.close' }));
      return true;
    },
    close: () => socket.close()
  };
}

async function stopBrowser(child, connection) {
  if (!child?.pid || child.exitCode !== null || child.signalCode !== null) return;
  const exited = new Promise(resolve => child.once('exit', () => resolve(true)));
  if (connection?.requestBrowserClose() && await Promise.race([exited, delay(5000, false, { ref: false })])) return;
  if (connection) console.warn('Chromium 未正常退出，尝试结束测试浏览器');
  child.kill();
  if (!await Promise.race([exited, delay(5000, false, { ref: false })])) {
    throw new Error('无法结束测试 Chromium，进程 ID ' + child.pid);
  }
}

async function testWiki({ send }) {
  const root = path.join(__dirname, '..');
  const directory = process.argv.includes('--standalone') ? path.join(root, 'dist') : root;
  const url = pathToFileURL(path.join(directory, 'ROCO REMAKE.html')).href;
  const evaluate = async expression => {
    const response = await send('Runtime.evaluate', { expression, returnByValue: true });
    const error = response.exceptionDetails;
    if (error) throw new Error(error.exception?.description || error.text);
    return response.result.value;
  };
  const inspect = (callback, value) => evaluate(`(${callback})(${JSON.stringify(value)})`);
  const size = (width, height, mobile = false) => send('Emulation.setDeviceMetricsOverride', {
    width, height, mobile, deviceScaleFactor: 1
  });
  const selectorFor = id => `[data-wiki-article="${id}"]`;
  const branchFor = id => `details:has(> ul > li > ${selectorFor(id)})`;
  const petBranchFor = id => `details:has(> ul > li > details > ul > li > ${selectorFor(id)})`;
  const defaultArticle = 'pet-profile-clock';

  async function click(selector) {
    const position = await until(() => inspect(selector => {
      const node = document.querySelector(selector);
      if (!node) return null;
      node.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
      const box = node.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      return node.contains(document.elementFromPoint(x, y)) ? { x, y } : null;
    }, selector), '控件可点击 ' + selector);
    await send('Input.dispatchMouseEvent', { ...position, type: 'mousePressed', button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { ...position, type: 'mouseReleased', button: 'left', clickCount: 1 });
  }

  function waitForArticle(id) {
    return until(() => inspect(id => {
      const button = document.querySelector(`[data-wiki-article="${id}"]`);
      const title = readWikiArticleOverride(id)?.title ?? WIKI_ARTICLES.find(article => article.id === id)?.title;
      return button?.getAttribute('aria-current') === 'true' &&
        document.querySelector('#wiki-article h1')?.textContent === title;
    }, id), '目录选中并显示 ' + id);
  }

  async function selectArticle(id) {
    await click(selectorFor(id));
    await waitForArticle(id);
  }

  async function setBranchOpen(selector, open) {
    const isOpen = () => inspect(selector => document.querySelector(selector)?.open, selector);
    if (await isOpen() !== open) await click(selector + ' > summary');
    await until(async () => await isOpen() === open, '目录分支状态 ' + selector);
  }

  async function selectPetProfile(id) {
    await setBranchOpen(petBranchFor(id), true);
    await setBranchOpen(branchFor(id), true);
    await selectArticle(id);
  }

  async function selectCategory(id, firstArticle) {
    const visible = await inspect(id => {
      const category = document.querySelector('#wiki-category');
      category.value = id;
      category.dispatchEvent(new Event('change', { bubbles: true }));
      return [...document.querySelectorAll('[data-wiki-group]:not([hidden])')].map(list => list.dataset.wikiGroup);
    }, id);
    assert.deepEqual(visible, [id], '目录只显示当前分类');
    await waitForArticle(firstArticle);
  }

  async function enterMenu() {
    await until(() => inspect(url => location.href === url && !!document.querySelector('#intro-screen'), url), 'file 游戏启动');
    await click('#intro-screen');
    await until(() => evaluate('!document.querySelector("#intro-screen")'), '启动页淡出');
    assert.equal(await evaluate('document.querySelector("#btn-wiki .menu-action-title")?.textContent'), 'RRWIKI');
  }

  async function open() {
    await send('Page.navigate', { url });
    await enterMenu();
    await click('#btn-wiki');
  }

  async function checkArticle(id, heading, text, focus = false) {
    await waitForArticle(id);
    const article = await inspect(() => {
      const current = [...document.querySelectorAll('.wiki-contents [aria-current="true"]')];
      const heading = document.querySelector('#wiki-article h1');
      const body = document.querySelector('main.wiki-screen #wiki-article');
      return {
        current: current.map(node => node.dataset.wikiArticle),
        heading: heading?.innerText,
        text: body?.innerText,
        focused: heading === document.activeElement
      };
    });
    assert.deepEqual(article.current, [id], '目录标记当前条目');
    assert.match(article.heading, heading);
    assert.match(article.text, text);
    if (focus) assert.ok(article.focused, '切换后焦点移到条目标题');
  }

  async function checkElementShortcuts() {
    await evaluate('window.scrollTo({ top: 0, behavior: "instant" })');
    const shortcuts = await inspect(() => [...document.querySelectorAll('[data-wiki-shortcut]')].map(button => {
      const box = button.getBoundingClientRect();
      return { label: button.textContent, visible: box.width > 0 && box.top >= 0 && box.bottom <= innerHeight };
    }));
    assert.deepEqual(shortcuts, [
      { label: '天气与环境', visible: true },
      { label: '异常状态', visible: true },
      { label: '强化项目', visible: true }
    ], '进入 RRWIKI 即可看到三类战斗元素');
    assert.equal(await evaluate('document.querySelectorAll(".wiki-directory [data-wiki-article]").length'), 89,
      '目录共有 89 篇可浏览的条目');

    for (const [group, overview, detail, heading, body, count] of [
      ['weather', 'weather-and-field', 'weather-rain', /^阴雨$/, /本作规则[\s\S]*水系技能的威力伤害提高 40%[\s\S]*神水系提高 20%/, 26],
      ['statuses', 'abnormal-effects', 'status-sleep', /^睡眠$/, /1 至 6 回合[\s\S]*威力技能/, 15],
      ['stages', 'stat-stages', 'stage-accuracy', /命中/, /概率|命中率/, 8]
    ]) {
      await click('[data-wiki-shortcut="' + group + '"]');
      await waitForArticle(overview);
      const selection = await inspect(() => ({
        category: document.querySelector('#wiki-category').value,
        pressed: [...document.querySelectorAll('[data-wiki-shortcut][aria-pressed="true"]')].map(button => button.dataset.wikiShortcut),
        count: document.querySelectorAll('[data-wiki-group]:not([hidden]) [data-wiki-article]').length
      }));
      assert.deepEqual(selection, { category: group, pressed: [group], count });
      if (group === 'weather') await setBranchOpen(branchFor(detail), true);
      await selectArticle(detail);
      await checkArticle(detail, heading, body, true);
    }

    await click('[data-wiki-shortcut="weather"]');
    await waitForArticle('weather-and-field');
    await setBranchOpen(branchFor('weather-sun'), true);
    await selectArticle('weather-sun');
    await checkArticle('weather-sun', /^暴晒$/, /本作规则[\s\S]*提高 50%[\s\S]*神火系提高 35%[\s\S]*页游资料差异[\s\S]*40%[\s\S]*20%/, true);
    await selectArticle('weather-rain');
    await checkArticle('weather-rain', /^阴雨$/, /本作规则[\s\S]*提高 40%[\s\S]*页游资料差异[\s\S]*总表把普通水系增伤记为 30%/, true);
    await selectArticle('weather-gale');
    await checkArticle('weather-gale', /^疾风$/, /本作已实现的效果[\s\S]*提高 15%[\s\S]*仍待确定的规格[\s\S]*召唤[\s\S]*持续几回合/, true);
    await selectArticle('weather-sand');
    await checkArticle('weather-sand', /^沙暴/, /本作自创天气[\s\S]*最大精力 1\/16/, true);

    await click('[data-wiki-shortcut="statuses"]');
    await waitForArticle('abnormal-effects');
    await selectArticle('status-bind');
    await checkArticle('status-bind', /^束缚$/, /本作当前规则[\s\S]*不能主动换宠[\s\S]*不会因束缚降低技能速度[\s\S]*页游资料差异[\s\S]*速度值减半/, true);
    await selectArticle('status-paralyze');
    await checkArticle('status-paralyze', /^麻痹（页游资料称麻醉）$/, /本作当前规则[\s\S]*有效速度持续减半[\s\S]*25%[\s\S]*页游资料差异[\s\S]*速度降低 1 级/, true);
  }

  async function checkClockProfile(mobile = false) {
    const skillId = 'pet-skill-sk_cszn';
    await checkArticle(defaultArticle, /^创世神钟$/, /宠物基本数据/);
    const profile = (await readArticle()).sections[0].paragraphs;
    const profileText = await evaluate('ORIGINAL_PET_PROFILES.pet_bmhs');
    assert.deepEqual(profile, [profileText], '创世神钟基本数据沿用原文');
    assert.match(profileText, /普通系\n种族值\n精力 132 速度 139\n物攻 164 魔攻 109\n物抗 172 魔抗 168/);

    const initialBranches = await inspect(selectors => selectors.map(selector => {
      const branch = document.querySelector(selector);
      return { title: branch?.querySelector(':scope > summary')?.textContent, open: branch?.open };
    }), [petBranchFor(defaultArticle), branchFor(defaultArticle), branchFor(skillId)]);
    assert.deepEqual(initialBranches, [
      { title: '创世神钟', open: true }, { title: '宠物基本数据', open: true }, { title: '技能', open: false }
    ], '默认条目展开所属两级目录，技能分支可单独展开');
    await setBranchOpen(petBranchFor(defaultArticle), false);
    assert.equal(await inspect(selector => document.querySelector(selector).checkVisibility(), selectorFor(defaultArticle)), false,
      '折叠宠物目录隐藏条目按钮');
    await checkArticle(defaultArticle, /^创世神钟$/, /宠物基本数据/);
    await setBranchOpen(petBranchFor(defaultArticle), true);
    await selectArticle('pet-bloodline-clock');
    await checkArticle('pet-bloodline-clock', /血脉.*不灭魂体/, /血脉原文/, true);
    const bloodlineText = await evaluate('BLOODLINE_ORIGINALS.pet_bmhs');
    assert.ok(bloodlineText, '构建包含创世神钟血脉原文');
    assert.deepEqual((await readArticle()).sections[0].paragraphs, [bloodlineText]);

    await setBranchOpen(branchFor(skillId), true);
    await selectArticle(skillId);
    await checkArticle(skillId, /技能.*创世之能/, /技能原文/, true);
    const skillText = await evaluate('ORIGINAL_SKILL_TEXT.sk_cszn');
    assert.ok(skillText, '构建包含创世之能原文');
    assert.deepEqual((await readArticle()).sections[0].paragraphs, [skillText], '术语加粗后技能原文仍逐字一致');
    assert.match(await evaluate('document.querySelector(".wiki-breadcrumb").textContent'),
      /^宠物资料 › 创世神钟 › 宠物基本数据 › 技能 › (?:技能：)?创世之能$/);
    await checkLayout(mobile);

    const annotation = '#wiki-article .wiki-body p strong > button[data-wiki-link="status-bind"]';
    assert.equal(await inspect(selector => document.querySelector(selector)?.textContent, annotation), '束缚');
    await click(annotation);
    await checkArticle('status-bind', /^束缚$/, /换宠/, true);
    assert.equal(await evaluate('document.querySelector("#wiki-category").value'), 'statuses', '术语跳转同步切换目录');
  }

  function readArticle() {
    return inspect(() => {
      const article = document.querySelector('#wiki-article');
      return {
        title: article.querySelector('h1').textContent,
        summary: article.querySelector('.wiki-summary').textContent,
        sections: [...article.querySelectorAll('section')].map(section => ({
          title: section.querySelector('h2').textContent,
          paragraphs: [...section.querySelectorAll('p')].map(paragraph => paragraph.textContent)
        }))
      };
    });
  }

  async function fill(selector, text) {
    await inspect(selector => {
      const control = document.querySelector(selector);
      control.focus();
      control.select();
    }, selector);
    await send('Input.insertText', { text });
    assert.equal(await inspect(selector => document.querySelector(selector).value, selector), text, '填写 ' + selector);
  }

  async function checkLayout(mobile) {
    const layout = await inspect(() => {
      const { clientWidth, scrollWidth } = document.documentElement;
      const contents = document.querySelector('.wiki-contents').getBoundingClientRect();
      const article = document.querySelector('#wiki-article').getBoundingClientRect();
      const settings = document.querySelector('#settings-btn').getBoundingClientRect();
      const settingsCoversArticle = settings.left < article.right && settings.right > article.left &&
        settings.top < article.bottom && settings.bottom > article.top;
      const outside = [...document.querySelectorAll('.wiki-screen button, .wiki-directory summary, #wiki-category, #wiki-article h1, #wiki-article p')].some(node => {
        const { left, width, right } = node.getBoundingClientRect();
        return width > 0 && (left < 0 || right > clientWidth);
      });
      return { clientWidth, scrollWidth, outside, settingsCoversArticle, sideBySide: article.left >= contents.right, stacked: article.top >= contents.bottom };
    });
    assert.equal(layout.scrollWidth, layout.clientWidth, '页面没有横向溢出');
    assert.equal(layout.outside, false, '控件与正文位于视口宽度内');
    assert.ok(mobile ? layout.stacked : layout.sideBySide, mobile ? '窄屏纵向排列' : '桌面双栏');
    if (mobile) assert.equal(layout.settingsCoversArticle, false, '窄屏设置按钮不会遮挡正文');
  }

  async function checkScroll() {
    await evaluate('window.scrollTo({ top: 0, behavior: "instant" })');
    const x = await evaluate('Math.floor(window.innerWidth / 2)');
    await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y: 270, deltaX: 0, deltaY: 1000 });
    await until(() => evaluate('document.scrollingElement.scrollTop > 0'), 'RRWIKI 页面可滚动');
  }

  async function checkEditing() {
    const targetId = 'switch-turn';
    const legacyPetId = 'clock-survival';
    const legacyOverride = { title: '旧版主动换宠', summary: '本地旧稿', sections: [{ title: '旧小节', paragraphs: ['旧正文'] }] };
    const edit = '#wiki-edit';
    const submit = '#wiki-editor #form-save';
    const summary = '#wiki-edit-summary';
    const errorText = () => evaluate('document.querySelector("#wiki-edit-error")?.textContent.trim()');
    const checkClosed = () => until(() => evaluate('!document.querySelector("#modal-overlay")'), '条目编辑器关闭');
    const hasEdit = () => evaluate('!!document.querySelector("#wiki-edit")');
    async function readOtherArticles() {
      const { ids, selected } = await inspect(() => ({
        ids: [...document.querySelectorAll('.wiki-contents [data-wiki-article]')].map(button => button.dataset.wikiArticle),
        selected: document.querySelector('.wiki-contents [aria-current="true"]').dataset.wikiArticle
      }));
      const articles = {};
      for (const id of ids.filter(id => id !== targetId)) {
        await inspect(selector => document.querySelector(selector).click(), selectorFor(id));
        await waitForArticle(id);
        articles[id] = await readArticle();
      }
      await inspect(selector => document.querySelector(selector).click(), selectorFor(selected));
      await waitForArticle(selected);
      return articles;
    }
    async function checkSavedArticle(expected) {
      assert.deepEqual(await readArticle(), expected, '显示完整的编辑结果');
      const current = await inspect(() => {
        const item = document.querySelector('.wiki-contents [aria-current="true"]');
        return { id: item?.dataset.wikiArticle, title: item?.textContent };
      });
      assert.deepEqual(current, { id: targetId, title: expected.title }, '目录更新标题并保留选中条目');
      assert.equal(await evaluate('!!document.querySelector(".wiki-screen [data-wiki-test-text]")'), false, '编辑内容按纯文本显示');
    }

    await size(1280, 800);
    await send('Page.navigate', { url });
    await enterMenu();
    await inspect(({ targetId, legacyPetId, legacyOverride }) => {
      for (const id of [targetId, legacyPetId]) {
        localStorage.setItem('pbg_wiki_article_override:' + id, JSON.stringify(legacyOverride));
      }
    }, { targetId, legacyPetId, legacyOverride });
    await click('#btn-wiki');
    assert.equal(await hasEdit(), false, '普通模式只读');
    const untouched = await readOtherArticles();
    await selectCategory('basics', 'pp-commit');
    await selectArticle(targetId);
    const original = await readArticle();
    assert.deepEqual(original, legacyOverride, '分层目录仍能读取旧条目覆盖');
    await click('#wiki-back');
    await click('#mode-developer');
    await click('#btn-wiki');
    await selectCategory('basics', 'pp-commit');
    await selectArticle(targetId);
    await click(edit);
    await fill('#wiki-edit-title', '取消后应保留原文');
    await click('#wiki-editor #form-cancel');
    await checkClosed();
    assert.deepEqual(await readArticle(), original, '取消编辑保留已发布内容');

    const literal = '<em data-wiki-test-text>保留字面文本</em>';
    const edited = {
      title: '主动换宠 ' + literal,
      summary: '换宠说明 ' + literal,
      sections: [
        { title: '换宠结算 ' + literal, paragraphs: ['新正文 ' + literal, '独立的第二段'] },
        ...original.sections.slice(1)
      ]
    };
    await click(edit);
    await fill('#wiki-edit-title', edited.title);
    await fill(summary, '   ');
    await click(submit);
    assert.ok(await errorText(), '忽略空白后校验失败并显示错误');
    assert.equal(await evaluate('document.activeElement.id'), 'wiki-edit-summary', '校验失败聚焦空字段');
    assert.deepEqual(await readArticle(), original, '校验失败保留显示内容');
    await fill(summary, edited.summary);
    await fill('[data-wiki-section-title]', edited.sections[0].title);
    await fill('[data-wiki-section-body]', edited.sections[0].paragraphs.join('\n\n'));
    await click(submit);
    await checkClosed();
    await checkSavedArticle(edited);
    assert.equal(await evaluate('document.activeElement.id'), 'wiki-edit', '保存后焦点返回编辑按钮');
    assert.ok(await evaluate('document.querySelector("#wiki-save-status")?.textContent.trim()'), '保存后显示反馈');

    const added = { title: '新增小节', paragraphs: ['额外的换宠说明'] };
    await click(edit);
    await click('#wiki-add-section');
    const lastSection = '#wiki-editor .wiki-edit-section:last-of-type';
    assert.equal(await evaluate('document.querySelectorAll("#wiki-editor .wiki-edit-section").length'), edited.sections.length + 1);
    await fill(lastSection + ' [data-wiki-section-title]', added.title);
    await fill(lastSection + ' [data-wiki-section-body]', added.paragraphs[0]);
    await inspect(() => {
      const setItem = Storage.prototype.setItem;
      window.restoreWikiStorage = () => {
        Storage.prototype.setItem = setItem;
        delete window.restoreWikiStorage;
      };
      Storage.prototype.setItem = function (key, value) {
        if (key === 'pbg_wiki_article_override:switch-turn') throw new DOMException('测试写入被拒', 'QuotaExceededError');
        return setItem.call(this, key, value);
      };
    });
    try {
      await click(submit);
      assert.match(await errorText(), /无法保存/, '存储拒绝时明确报告失败');
      assert.equal(await inspect(selector => document.querySelector(selector).value, lastSection + ' [data-wiki-section-title]'), added.title, '存储失败保留编辑草稿');
      await checkSavedArticle(edited);
    } finally {
      await evaluate('window.restoreWikiStorage()');
    }
    await click(submit);
    await checkClosed();
    const withAdded = { ...edited, sections: [...edited.sections, added] };
    await checkSavedArticle(withAdded);

    await click('#wiki-back');
    await click('#mode-solo');
    await click('#btn-wiki');
    assert.equal(await hasEdit(), false, '切回单机后只读');
    await selectCategory('basics', 'pp-commit');
    await selectArticle(targetId);
    await checkSavedArticle(withAdded);

    await send('Page.reload');
    await enterMenu();
    await click('#btn-wiki');
    await waitForArticle(defaultArticle);
    assert.deepEqual(await readOtherArticles(), untouched, '同一路径重载后其他条目仍保留原文');
    const legacyPet = await inspect(id => ({
      stored: JSON.parse(localStorage.getItem('pbg_wiki_article_override:' + id)),
      loaded: getWikiArticleFields(loadWikiArticles().find(article => article.id === id)),
      visible: !!document.querySelector(`[data-wiki-article="${id}"]`)
    }), legacyPetId);
    assert.deepEqual(legacyPet, { stored: legacyOverride, loaded: legacyOverride, visible: false },
      '旧专宠覆盖保留原存储 ID，可继续读取且保持在目录之外');
    await selectCategory('basics', 'pp-commit');
    await selectArticle(targetId);
    await checkSavedArticle(withAdded);
    assert.equal(await hasEdit(), false, '同一路径重载后在单机模式阅读已保存内容');

    await size(320, 640, true);
    await click('#wiki-back');
    await click('#mode-developer');
    await click('#btn-wiki');
    await waitForArticle(defaultArticle);
    await click(edit);
    const formLayout = await inspect(() => {
      const form = document.querySelector('#wiki-editor');
      const { clientWidth, clientHeight } = document.documentElement;
      const fields = form.querySelector('.wiki-editor-fields');
      const controls = [form, ...form.querySelectorAll('fieldset, input, textarea, button')];
      return {
        fits: controls.every(control => {
          const { left, right, width } = control.getBoundingClientRect();
          return width > 0 && left >= 0 && right <= clientWidth;
        }),
        noHorizontalScroll: form.scrollWidth === form.clientWidth && fields.scrollWidth === fields.clientWidth,
        actionsVisible: ['#form-cancel', '#form-save'].every(selector => {
          const button = form.querySelector(selector);
          const { left, top, bottom, width, height } = button.getBoundingClientRect();
          const hit = document.elementFromPoint(left + width / 2, top + height / 2);
          return height > 0 && top >= 0 && bottom <= clientHeight && button.contains(hit);
        })
      };
    });
    assert.deepEqual(formLayout, { fits: true, noHorizontalScroll: true, actionsVisible: true },
      '窄屏表单无需横向滚动，打开后可直接点按取消和保存');
    await click('#wiki-editor #form-cancel');
    await checkClosed();
    assert.deepEqual(await readArticle(), untouched[defaultArticle], '窄屏可取消并返回原条目');
    await selectCategory('basics', 'pp-commit');
    await selectArticle(targetId);
    await click(edit);
    await click(lastSection + ' [data-wiki-remove-section]');
    await click(submit);
    await checkClosed();
    await checkSavedArticle(edited);
  }

  await send('Network.enable');
  await send('Network.setBlockedURLs', { urls: ['http://*', 'https://*'] });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });

  await size(1280, 800);
  await open();
  await checkClockProfile();
  await checkElementShortcuts();
  await checkLayout(false);
  await selectCategory('weather', 'weather-and-field');
  await setBranchOpen(branchFor('weather-holy-light'), true);
  await selectArticle('weather-holy-light');
  await checkArticle('weather-holy-light', /^圣光$/, /场上双方不会进入异常状态/);
  await setBranchOpen(branchFor('field-warzone'), true);
  await selectArticle('field-warzone');
  await checkArticle('field-warzone', /^风林火山$/, /攻击神火系宠物时，追加比例为 15%/);
  await selectCategory('basics', 'pp-commit');
  await checkArticle('pp-commit', /^选招与技能的 PP$/, /选定一招通常消耗 1 PP/);
  await selectArticle('switch-turn');
  await checkArticle('switch-turn', /^主动换宠$/, /先手值固定为 8/, true);
  assert.match((await readArticle()).sections[0].paragraphs[0], /疾风和梦境[\s\S]*改变行动顺序/);
  await checkArticle('switch-turn', /^主动换宠$/, /七项正负强化等级全部恢复为 0/);
  await click('#settings-btn');
  await click('#settings-back');
  await checkArticle('switch-turn', /^主动换宠$/, /先手值固定为 8/);
  await selectArticle('battle-flow');
  await checkArticle('battle-flow', /^选招倒计时与跳过回合$/, /自动进入下一回合[\s\S]*跳过本回合/, true);
  await selectArticle('turn-order');
  await checkArticle('turn-order', /回合|行动/, /召唤天气的当回合[\s\S]*疾风中[\s\S]*梦境会反转/, true);
  await selectCategory('statuses', 'abnormal-effects');
  await inspect(selector => document.querySelector(selector).focus(), selectorFor('status-immunity'));
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await checkArticle('status-immunity', /异常|防控/, /寄生/, true);
  for (const [id, heading, body] of [
    ['status-bewilderment', /^迷惑$/, /每回合可能无法出招/],
    ['status-severe-poison', /^剧毒$/, /首回合损失最大精力的 1\/16[\s\S]*再增加最大精力的 1\/16/],
    ['status-curse', /^诅咒$/, /宠物换下时[\s\S]*自动解除/]
  ]) {
    await selectArticle(id);
    await checkArticle(id, heading, body, true);
  }
  await checkLayout(false);
  await selectCategory('battle', 'hit-and-dodge');
  await checkArticle('hit-and-dodge', /命中/, /半必中/);
  await selectCategory('pets', defaultArticle);
  for (const [id, title, body] of [
    ['pet-profile-dimo', /^极影迪莫$/, /明念/],
    ['pet-profile-qingling', /^清灵$/, /清念灵体/],
    ['pet-profile-qingyu', /^清羽$/, /清念\/残脉/]
  ]) {
    await selectPetProfile(id);
    await checkArticle(id, title, body, true);
  }
  await selectCategory('basics', 'pp-commit');
  await size(1280, 360);
  await checkScroll();
  await click('#wiki-back');
  assert.equal(await evaluate('!!document.querySelector("#btn-battle") && !document.querySelector(".wiki-screen")'), true);
  await click('#btn-wiki');
  await checkArticle(defaultArticle, /^创世神钟$/, /宠物基本数据/);

  await size(320, 640, true);
  await open();
  await checkClockProfile(true);
  await checkElementShortcuts();
  await selectCategory('statuses', 'abnormal-effects');
  await selectArticle('status-immunity');
  await checkArticle('status-immunity', /异常|防控/, /寄生/, true);
  await evaluate('window.scrollTo({ top: 0, behavior: "instant" })');
  await checkLayout(true);
  const qingyu = 'pet-profile-qingyu';
  await selectCategory('pets', defaultArticle);
  await selectPetProfile(qingyu);
  await checkArticle(qingyu, /^清羽$/, /残风临霜/, true);
  await click('#settings-btn');
  await click('#settings-back');
  await checkArticle(qingyu, /^清羽$/, /残风临霜/);
  assert.equal(await evaluate('document.querySelector("#wiki-category").value'), 'pets', '设置往返保留分类');
  await checkScroll();
  await setBranchOpen(branchFor(qingyu), false);
  await setBranchOpen(petBranchFor(qingyu), false);
  await click('.wiki-to-contents');
  const returned = await inspect(() => ({
    id: document.activeElement.dataset.wikiArticle,
    visible: document.activeElement.checkVisibility(),
  }));
  assert.deepEqual(returned, { id: qingyu, visible: true }, '从正文返回目录时展开两级目录并聚焦当前条目');
  await click('#wiki-back');
  await click('#btn-wiki');
  await checkArticle(defaultArticle, /^创世神钟$/, /宠物基本数据/);
  await checkEditing();
}

async function main() {
  assert.ok(browser, '找不到 Chromium，请设置 ROCO_CHROMIUM');
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'roco-wiki-'));
  let child, connection, launchError;
  try {
    child = spawn(browser, [
      '--headless', '--disable-gpu', '--disable-background-networking', '--no-first-run',
      '--remote-debugging-port=0', '--user-data-dir=' + directory, 'about:blank'
    ], { stdio: 'ignore', windowsHide: true });
    child.on('error', error => { launchError = error; });
    const portFile = path.join(directory, 'DevToolsActivePort');
    const port = await until(() => {
      if (launchError) throw launchError;
      if (child.exitCode !== null) throw new Error('Chromium 提前退出：' + child.exitCode);
      return fs.existsSync(portFile) && fs.readFileSync(portFile, 'utf8').split(/\r?\n/)[0];
    }, 'Chromium 调试端口');
    const pages = await fetch('http://127.0.0.1:' + port + '/json/list').then(response => response.json());
    connection = await connect(pages.find(page => page.type === 'page').webSocketDebuggerUrl);
    await testWiki(connection);
  } finally {
    try {
      await stopBrowser(child, connection);
    } finally {
      connection?.close();
    }
    fs.rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
  console.log('RRWIKI file navigation, pet source text, term links, desktop/mobile layout and developer editing passed');
}

main().catch(error => {
  console.error(error.stack);
  process.exitCode = 1;
});
