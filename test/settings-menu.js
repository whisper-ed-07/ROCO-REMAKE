// Node 22+ 与本机 Chromium。可用 ROCO_CHROMIUM 指定可执行文件。
const assert = require('node:assert/strict');
const { spawn, execFileSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { readGame } = require('./lib/game-assets');
const { checkFontFiles, checkStarFonts } = require('./lib/font-checks');

const root = path.join(__dirname, '..');
const filename = 'ROCO REMAKE.html';
const browser = [
  process.env.ROCO_CHROMIUM,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium', '/usr/bin/google-chrome'
].find(candidate => candidate && fs.existsSync(candidate));

async function until(read, description) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const value = await read();
    if (value) return value;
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
  const pending = new Map();
  socket.addEventListener('message', event => {
    const { id, result, error } = JSON.parse(event.data);
    const callback = pending.get(id);
    if (callback) {
      pending.delete(id);
      callback(error, result);
    }
  });
  return {
    close: () => socket.close(),
    send(method, params = {}) {
      const id = ++sequence;
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          pending.delete(id);
          reject(new Error('Chromium 命令超时：' + method));
        }, 6000);
        pending.set(id, (error, result) => {
          clearTimeout(timeout);
          if (error) reject(new Error(error.message));
          else resolve(result);
        });
        socket.send(JSON.stringify({ id, method, params }));
      });
    }
  };
}

// 断言在真实游戏 DOM 上执行，操作使用游戏绑定的原生控件事件。
function pageSetup() {
  const get = selector => {
    const node = document.querySelector(selector);
    if (!node) throw new Error('找不到 ' + selector);
    return node;
  };
  const eq = (actual, expected, message) => {
    if (actual !== expected) throw new Error(message + '：实际 ' + actual + '，预期 ' + expected);
  };
  const click = selector => get(selector === '#settings-btn' && document.querySelector('#lobby-settings') ? '#lobby-settings' : selector).click();
  const root = name => document.documentElement.getAttribute('data-' + name);
  const choice = (name, value) => '[data-setting="' + name + '"][data-value="' + value + '"]';
  const selected = (name, value) => eq(get(choice(name, value)).getAttribute('aria-pressed'), 'true', name + ' 当前选项');
  const checkStarScene = moving => {
    const sky = get('.rr-sky');
    eq(document.querySelectorAll('.rr-sky canvas').length, 3, '只复用一组星层');
    eq(sky.classList.contains('sky-dim'), false, '选队、设置与对局保留大厅夜空');
    eq(getComputedStyle(sky.lastElementChild).animationName === 'rr-sidereal', moving, '星层移动遵从动效偏好');
    if (document.querySelector('.settings-screen')) {
      eq(getComputedStyle(get('.settings-tab'), '::before').maskImage.includes('image/svg+xml'), true, '设置星图导航');
      eq(getComputedStyle(get('.settings-group')).backgroundImage !== 'none', true, '设置面板使用星空样式');
    }
  };
  const font = (selector, value) => {
    const control = get(selector);
    control.value = value;
    control.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const layout = () => {
    const viewport = document.documentElement.clientWidth;
    eq(document.documentElement.scrollWidth, viewport, '页面横向尺寸');
    for (const node of document.querySelectorAll('.settings-scroll, #app button, #app select')) {
      const box = node.getBoundingClientRect();
      eq(box.left >= -1 && box.right <= viewport + 1, true, '控件位于视口内 ' + (node.id || node.className));
    }
  };
  const enterBattle = () => {
    const solo = get('#mode-solo').getAttribute('aria-pressed') === 'true';
    click('#btn-battle');
    eq(document.querySelector('#opponent-ai-select'), null, '我方选宠不显示对手 AI');
    if (!document.querySelector('[data-pet-id][aria-pressed="true"]')) click('[data-pet-id]');
    click('#btn-ready');
    const picker = document.querySelector('#opponent-ai-select');
    if (solo) {
      eq(picker?.tagName, 'SELECT', '单机显示对手 AI 下拉框');
      eq(picker.labels[0]?.textContent, '对手 AI', '选择框标注对手 AI');
      eq(picker.value, 'little-roco-v0-preview', '默认选中 Little Roco');
      eq(picker.selectedOptions[0]?.textContent, 'Little Roco V0-Preview', '对手 AI 名称');
      picker.dispatchEvent(new Event('change', { bubbles: true }));
      layout();
    } else {
      eq(picker, null, '开发者模式不显示对手 AI 选项');
    }
    click('[data-opp-id]');
    click('#opp-ready');
    eq(gameState.opponentAIId, picker?.value ?? null, '本局使用选中的对手 AI');
  };
  const logMetrics = () => {
    const log = get('#battle-messages');
    return [log.getBoundingClientRect().height, parseFloat(getComputedStyle(log).fontSize)];
  };
  const selectionReady = turn => get('#turn-indicator').textContent === '第 ' + turn + ' 回合' &&
    getComputedStyle(get('#turn-timer')).display !== 'none' && !!document.querySelector('.skill-btn:enabled');
  const startPacedRound = (first, scenario) => {
    const skills = {};
    const knockout = scenario === 'knockout';
    const switching = scenario === 'switch';
    const hp = side => Number(get('#' + side + '-hp-text').textContent.split('/')[0]);
    for (const [side, pet] of [['player', gameState.playerActive], ['ai', gameState.aiActive]]) {
      pet.bloodline = null;
      const skill = {
        id: 'browser-paced-' + side, name: (side === 'player' ? '我方' : '对方') + (knockout ? '击倒测试' : '分段招式'),
        element: 'normal', pp: 5, maxPp: 5, priority: side === first ? 9 : 7,
        accuracy: 100, power: 0, category: 'status',
        onUse(user, target, ctx) { ctx.doFixedDamage(target, 15, user, { scaled: true }); }
      };
      pet.skills = [skill];
      skills[side] = skill;
      if (knockout && side !== first) pet.hp = 15;
    }
    const incoming = switching ? new BattlePet({ ...DEFAULT_PETS[1], name: '替换测试宠', bloodline: null }) : null;
    if (incoming) {
      incoming.skills = [{ ...skills.player, name: '替换测试招式', pp: 3 }];
      gameState.playerParty.push(incoming);
    }
    updateBattleUI();
    renderBattleActions();
    const baseline = { player: hp('player'), ai: hp('ai') };
    const read = () => ({
      time: performance.now(), player: hp('player'), ai: hp('ai'),
      order: [...get('#battle-messages').querySelectorAll('.msg-text')].flatMap(node => Object.keys(skills).filter(side =>
        node.textContent.includes('使用了「' + skills[side].name + '」'))),
      turn: get('#turn-indicator').textContent,
      timer: getComputedStyle(get('#turn-timer')).display === 'none' ? null : get('#turn-timer-text').textContent,
      skillName: document.querySelector('.skill-btn-name')?.textContent,
      skillPP: document.querySelector('.skill-pp-info')?.textContent,
      cue: get('#battle-action-cue').textContent,
      acting: ['player', 'ai'].filter(side => get('#' + side + '-info').classList.contains('battle-acting')),
      result: get('#result-overlay').classList.contains('show'),
      canSelect: !!document.querySelector('.skill-btn:enabled')
    });
    const frames = [];
    const observer = new MutationObserver(() => {
      const frame = read();
      const last = frames.at(-1);
      if (!last || last.cue !== frame.cue || last.canSelect !== frame.canSelect || last.result !== frame.result) frames.push(frame);
    });
    observer.observe(get('#app'), { subtree: true, childList: true, attributes: true, characterData: true });
    const button = get('.skill-btn');
    button.scrollIntoView({ block: 'center' });
    const incomingHp = incoming?.hp;
    if (switching) {
      click('#battle-actions .action-btn');
      click('.switch-pet-btn');
    } else button.click();
    window.pacedRound = { baseline, skills, frames, observer, button, read, incomingHp };
  };
  const checkBattleHeader = () => {
    const weather = get('#battle-weather');
    const round = get('#turn-indicator');
    const box = node => node.getBoundingClientRect();
    const center = node => box(node).left + box(node).width / 2;
    eq(round.textContent, '第 1 回合', '初次选招的回合数');
    const context = createBattleContext();
    eq(weather.textContent, '无天气无环境', '开场保留两个空位');
    const slots = () => [...weather.children].map(node => {
      const { x, y, width, height } = box(node);
      return [x, y, width, height];
    });
    const initial = JSON.stringify(slots());
    const arena = get('.battle-row');
    eq(Math.abs(center(weather) - center(get('.battle-top'))) < 1, true, '天气栏在顶部区域正中');
    eq(Math.abs(center(round) - center(weather)) < 1 && box(round).top >= box(weather).bottom, true, '回合号在天气栏正下方');
    const arenaTop = box(arena).top;
    context.setWeather('gale', 2);
    updateBattleUI();
    eq(weather.textContent.includes('疾风') && weather.textContent.includes('无环境'), true, '天气生效且环境保留空位');
    eq(context.setField('dream', 2), false, '普通召唤环境不能覆盖天气');
    context.setField('dream', 2, { locked: true });
    updateBattleUI();
    eq(weather.textContent.includes('无天气') && weather.textContent.includes('梦境'), true, '锁定环境替换天气且天气保留空位');
    eq(JSON.stringify(slots()), initial, '场地生效后各自位置尺寸稳定');
    eq(box(arena).top, arenaTop, '天气变化不推移宠物');
    for (const node of weather.children) eq(node.scrollWidth <= node.clientWidth, true, '场地名称与时限均装入格内');
    tickEnvironments();
    tickEnvironments();
    updateBattleUI();
    eq(weather.textContent, '无天气无环境', '场地到期恢复空位');
    eq(JSON.stringify(slots()), initial, '场地到期位置稳定');
  };
  Object.assign(window, { get, eq, click, root, choice, selected, font, layout, enterBattle, logMetrics, checkBattleHeader, checkStarScene,
    selectionReady, startPacedRound });
}

async function test(browserConnection, origin) {
  const { send } = browserConnection;
  const evaluate = async expression => {
    const response = await send('Runtime.evaluate', { expression, returnByValue: true });
    const error = response.exceptionDetails;
    if (error) throw new Error(error.exception?.description || error.text);
    return response.result.value;
  };
  const inspect = (callback, ...args) => evaluate('(' + callback.toString() + ')(...' + JSON.stringify(args) + ')');
  const media = (color, motion = 'no-preference') => send('Emulation.setEmulatedMedia', {
    features: [
      { name: 'prefers-color-scheme', value: color },
      { name: 'prefers-reduced-motion', value: motion }
    ]
  });
  const size = (width, height = 800) => send('Emulation.setDeviceMetricsOverride', {
    width, height, deviceScaleFactor: 1, mobile: false
  });
  const open = async (suffix, selector) => {
    const url = origin + suffix;
    await send('Page.navigate', { url });
    await until(() => evaluate('location.href === ' + JSON.stringify(url) +
      ' && !!document.querySelector(' + JSON.stringify(selector) + ')'), suffix + ' ' + selector);
    await inspect(pageSetup);
  };

  await size(1280);
  await media('light');
  await open('/seed', 'body');
  await inspect(() => {
    localStorage.setItem('roco_theme', 'light');
    localStorage.setItem('roco_font_cn', 'maShan');
    localStorage.setItem('roco_font_en', 'orbitron');
    localStorage.setItem('pbg_pet_loadouts', '{}');
    localStorage.setItem('pbg_custom_pets', '[ ]');
    localStorage.setItem('pbg_custom_skills', '[  ]');
    localStorage.setItem('test-unrelated', 'preserved');
  });
  await open('/game?legacy', '#intro-screen');
  await checkFontFiles(send);
  if (process.env.ROCO_SCREENSHOTS) {
    const save = async name => {
      await delay(600);
      const result = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      fs.writeFileSync(path.join(process.env.ROCO_SCREENSHOTS, name + '.png'), Buffer.from(result.data, 'base64'));
    };
    await inspect(() => click('#intro-screen'));
    await until(() => inspect(() => !document.querySelector('#intro-screen')), '截图前启动页淡出');
    await size(1440, 900);
    await save('lobby');
    await size(390, 844);
    await save('lobby-mobile');
    await size(1440, 900);
    await inspect(() => click('#lobby-settings'));
    await save('settings');
    await size(390, 844);
    await save('settings-mobile');
    await size(1440, 900);
    await inspect(() => { click('#settings-back'); click('#btn-pets'); });
    await save('pets');
    await size(390, 844);
    await save('pets-mobile');
    await size(1440, 900);
    await inspect(() => { click('#mgmt-back'); enterBattle(); stopTurnTimer(); });
    await save('battle');
    await inspect(() => setPreference('theme', 'dark'));
    await save('battle-dark');
    await inspect(() => setPreference('theme', 'light'));
    await size(390, 844);
    await save('battle-mobile');
    await size(1280);
    await open('/game?legacy', '#intro-screen');
  }
  await inspect(() => {
    eq(root('theme'), 'light', '旧明暗偏好在启动时生效');
    eq(root('skin'), 'original', '旧存档沿用原版界面');
    click('#intro-screen');
    eq(getComputedStyle(get('.lobby-title')).fontFamily.includes('Ma Shan Zheng'), true, '旧中文字体应用到标题');
    click('#mode-online');
    eq(get('#btn-battle').disabled, true, '联机不可进入对战');
    eq(/未开放/.test(get('#app').textContent), true, '联机占位说明');
    click('#btn-battle');
    get('#mode-solo');
    click('#mode-solo');
    eq(get('#btn-battle').disabled, false, '切回单机可进入对战');
    click('#btn-battle');
    const pet = get('[data-pet-id]');
    const selector = '[data-pet-id="' + pet.getAttribute('data-pet-id') + '"]';
    pet.click();
    click('#settings-btn');
    layout();
    eq(document.querySelectorAll('.settings-tab[role="tab"]').length, 4, '设置分为四组');
    eq(Array.from(document.querySelectorAll('[data-setting="skin"]'), b => b.textContent).join('/'),
      '原版/素金/星空/观星台', '只提供正式主题');
    selected('skin', 'original');
    const background = () => getComputedStyle(document.body).getPropertyValue('--bg');
    const original = background();
    click(choice('skin', 'gold'));
    selected('skin', 'gold');
    eq(background() !== original, true, '素金样式实际生效');
    eq(root('theme'), 'light', '主题切换保留亮色偏好');
    click(choice('skin', 'original'));
    eq(background(), original, '切回原版还原背景');
    click(choice('skin', 'dome'));
    selected('skin', 'dome');
    eq(root('skin'), 'dome', '观星台主题写入 data-skin');
    eq(background() !== original, true, '观星台样式实际生效');
    eq(document.querySelectorAll('.rr-sky').length, 0, '观星台不启用星空画布');
    eq(getComputedStyle(get('.screen-title')).backgroundImage.includes('gradient'), true, '观星台标题使用渐变');
    layout();
    click(choice('skin', 'original'));
    click('#settings-tab-battle');
    eq(get('#settings-panel-battle').hidden, false, '切换显示战斗设置');
    click(choice('battlePace', 'fast'));
    click(choice('hpDisplay', 'both'));
    click(choice('logWidth', 'wide'));
    click(choice('logFollow', 'off'));
    eq(get('[data-preview-hp]').textContent.includes('75%'), true, '精力预览显示百分比');
    click('#settings-tab-controls');
    click(choice('hotkeys', 'on'));
    click('#settings-tab-display');
    click(choice('textSize', 'large'));
    for (const [key, value] of Object.entries({
      roco_battle_pace: 'fast', roco_hp_display: 'both', roco_log_width: 'wide',
      roco_log_follow: 'off', roco_hotkeys: 'on', roco_text_size: 'large'
    })) eq(localStorage.getItem(key), value, key + ' 已保存');
    selected('theme', 'light');
    eq(get('#font-cn').value, 'maShan', '旧中文字体');
    eq(get('#font-en').value, 'orbitron', '旧英文字体');
    click('#settings-back');
    eq(get(selector).getAttribute('aria-pressed'), 'true', '返回时保留我方宠物选择');
    click('#btn-ready');
    const opponent = get('[data-opp-id]');
    const opponentSelector = '[data-opp-id="' + opponent.getAttribute('data-opp-id') + '"]';
    opponent.click();
    click('#settings-btn');
    click('#settings-back');
    eq(get(opponentSelector).getAttribute('aria-pressed'), 'true', '返回时保留对手宠物选择');
    click('#opp-back');
    click('#team-back');
    click('#btn-pets');
    click('#tab-skills');
    click('#settings-btn');
    click('#settings-back');
    eq(get('#tab-skills').classList.contains('active'), true, '返回时保留技能管理标签');
    click('#mgmt-back');
    click('#settings-btn');
    click(choice('theme', 'dark'));
    eq(root('theme'), 'dark', '手动主题立即生效');
    click(choice('theme', 'system'));
    eq(root('theme'), 'light', '跟随当前系统主题');

    const duration = () => parseFloat(getComputedStyle(get('.settings-screen')).animationDuration);
    const normal = duration();
    eq(normal > 0.1, true, '未减少动态时保留正常入场动画');
    eq(prefersReducedMotion(), false, '系统正常动态效果');
    click(choice('motion', 'reduce'));
    eq(prefersReducedMotion(), true, '手动减少动态效果');
    eq(duration() < normal / 100, true, '手动减少立即缩短实际 CSS 动画');
    click(choice('motion', 'system'));
    eq(prefersReducedMotion(), false, '跟随系统恢复正常动态效果');
    eq(duration(), normal, '跟随系统恢复实际 CSS 动画时长');
  });

  await media('dark', 'reduce');
  await until(() => inspect(() => root('theme') === 'dark'), '系统主题变化');
  await size(360);
  await inspect(() => {
    eq(matchMedia('(prefers-reduced-motion: reduce)').matches, true, '系统减少动态效果');
    eq(prefersReducedMotion(), true, '系统减少动态偏好生效');
    layout();
    click(choice('motion', 'reduce'));
    click(choice('logSize', 'expanded'));
    click(choice('logText', 'large'));
    click(choice('floatNumbers', 'off'));
    font('#font-cn', 'notoSans');
    selected('theme', 'system');
    font('#font-en', 'teko');
    selected('theme', 'system');
    eq(get(choice('theme', 'dark')).getAttribute('aria-pressed'), 'false', '系统暗色不高亮手动暗色');
    eq(root('motion'), 'reduce', '减少动态设定立即生效');
    eq(root('log-size'), 'expanded', '日志高度设定立即生效');
    eq(root('log-text'), 'large', '日志字号设定立即生效');
    click(choice('skin', 'stars'));
    selected('skin', 'stars');
    selected('theme', 'system');
    checkStarScene(false);
    layout();
    const expected = {
      roco_skin: 'stars', roco_theme: 'system', roco_motion: 'reduce', roco_log_size: 'expanded',
      roco_log_text: 'large', roco_float_numbers: 'off', roco_font_cn: 'notoSans', roco_font_en: 'teko'
    };
    for (const [key, value] of Object.entries(expected)) eq(localStorage.getItem(key), value, key);
    click('#settings-back');
    eq(document.querySelectorAll('.lobby-shell .sky-map').length, 1, '返回星图大厅');
    for (const selector of ['#btn-battle .menu-action-title', '#lobby-settings .sky-name', '.lobby-pet strong']) {
      eq(getComputedStyle(get(selector)).fontFamily.split(',')[0].replace(/["']/g, ''), 'Noto Sans SC', selector + ' 优先使用所选中文字体');
    }
    for (const selector of ['.menu-brand-mini', '#btn-wiki .menu-action-title', '.lobby-version', '#opponent-ai-select']) {
      eq(getComputedStyle(get(selector)).fontFamily.split(',')[0].replace(/["']/g, ''), 'Teko', selector + ' 优先使用所选英文字体');
    }
    eq(document.querySelectorAll('.lobby-shell button .sky-name').length,
      document.querySelectorAll('.lobby-shell button').length, '星图覆盖大厅所有按钮');
    const sky = get('.rr-sky');
    click('#btn-battle');
    checkStarScene(false);
    click('#btn-ready');
    checkStarScene(false);
    click('#opp-back');
    click('#team-back');
    eq(get('.rr-sky'), sky, '在大厅和双方选队之间切换复用同一片星空');
    click('#mode-online');
    layout();
  });

  // 同一来源重新加载，确认应用读取持久化偏好，且模式重新从单机开始。
  await media('light');
  await open('/game?reload', '#intro-screen');
  await inspect(() => {
    eq(root('theme'), 'light', '重载使用当前系统主题');
    eq(root('skin'), 'stars', '重载保留星空');
    eq(getComputedStyle(get('.intro-hint')).display, 'none', '星空开场不显示提示文字');
    eq(document.querySelectorAll('.rr-sky').length, 1, '单层星空背景');
    click('#intro-screen');
    eq(get('#btn-battle').disabled, false, '重载默认单机');
    eq(getComputedStyle(get('#btn-battle .menu-action-title')).fontFamily.includes('Noto Sans SC'), true, '重载后星图保留中文字体');
    eq(getComputedStyle(get('#btn-wiki .menu-action-title')).fontFamily.includes('Teko'), true, '重载后星图保留英文字体');
    layout();
  });
  await until(() => inspect(() => !document.querySelector('#intro-screen')), '星空开场淡出');
  const settingsStar = await inspect(() => {
    const rect = get('#lobby-settings .sky-gem').getBoundingClientRect();
    eq(getComputedStyle(get('#lobby-settings .sky-name')).opacity, '0', '空闲时收起星图文字');
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  });
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...settingsStar });
  await until(() => inspect(() => getComputedStyle(get('#lobby-settings .sky-name')).opacity === '1'), '悬停显示设置');
  await inspect(() => eq(getComputedStyle(get('#btn-battle .sky-name')).opacity, '0', '其他星星不显名'));
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 4, y: 4 });
  await until(() => inspect(() => getComputedStyle(get('#lobby-settings .sky-name')).opacity === '0'), '移开收起设置');
  await inspect(() => {
    click('#settings-btn');
    for (const [key, value] of Object.entries({
      skin: 'stars', theme: 'system', motion: 'reduce', logSize: 'expanded', logText: 'large', floatNumbers: 'off'
    })) selected(key, value);
    eq(get('#font-cn').value, 'notoSans', '重载保留中文字体');
    eq(get('#font-en').value, 'teko', '重载保留英文字体');
  });
  await checkStarFonts(send, inspect, size);
  await inspect(() => {
    click('#settings-reset');
    selected('skin', 'original');
    eq(document.querySelector('.rr-sky'), null, '恢复原版移除星空背景');
    for (const [key, value] of Object.entries({
      theme: 'dark', motion: 'system', logSize: 'standard', logText: 'standard', floatNumbers: 'on'
    })) selected(key, value);
    eq(get('#font-cn').value, 'default', '重置恢复默认中文字体');
    eq(get('#font-en').value, 'cinzel', '重置恢复默认英文字体');
    eq(localStorage.getItem('pbg_pet_loadouts'), '{}', '重置保留宠物配置');
    eq(localStorage.getItem('pbg_custom_pets'), '[ ]', '重置保留旧自定义宠物存档');
    eq(localStorage.getItem('pbg_custom_skills'), '[  ]', '重置保留旧自定义技能存档');
    eq(localStorage.getItem('test-unrelated'), 'preserved', '重置保留其他本地数据');
    for (const key of [
      'roco_skin', 'roco_theme', 'roco_motion', 'roco_log_size', 'roco_log_text',
      'roco_float_numbers', 'roco_font_cn', 'roco_font_en'
    ]) localStorage.setItem(key, 'invalid-test-value');
  });

  await open('/game?invalid', '#intro-screen');
  await inspect(() => click('#intro-screen'));
  await until(() => inspect(() => !document.querySelector('#intro-screen')), '启动页淡出');
  await inspect(() => {
    click('#settings-btn');
    for (const [key, value] of Object.entries({
      theme: 'dark', motion: 'system', logSize: 'standard', logText: 'standard', floatNumbers: 'on'
    })) selected(key, value);
    eq(get('#font-cn').value, 'default', '非法中文字体回退');
    eq(get('#font-en').value, 'cinzel', '非法英文字体回退');
    eq(root('theme'), 'dark', '非法明暗模式回退');
    eq(root('skin'), 'original', '非法界面主题回退');
    selected('skin', 'original');
  });

  await size(1280);
  const standard = await inspect(() => {
    click(choice('skin', 'stars'));
    const tabs = get('.settings-tabs');
    eq(getComputedStyle(tabs).flexDirection, 'column', '星空宽屏设置沿左侧排列');
    get('#settings-tab-display').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    eq(get('#settings-panel-battle').hidden, false, '星空竖排分类支持上下键');
    get('#settings-tab-battle').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    eq(get('#settings-panel-display').hidden, false, '回到显示设置');
    click(choice('skin', 'original'));
    click('#settings-back');
    enterBattle();
    checkBattleHeader();
    const arena = get('.battle-arena').getBoundingClientRect();
    const panel = get('#battle-log-panel').getBoundingClientRect();
    eq(panel.left >= arena.right - 1 && Math.abs(panel.top - arena.top) < 2 && panel.height >= arena.height - 2,
      true, '桌面对战信息和技能在左，日志在右侧通高');
    eq(get('#battle-messages').tabIndex, 0, '单机日志可用键盘滚动');
    const active = gameState.playerActive;
    click('#battle-settings');
    const timer = gameState.turnTimer, log = get('#battle-messages');
    const pp = active.skills.map(skill => skill.pp).join(',');
    for (const skin of ['gold', 'dome', 'stars', 'original']) {
      click(choice('skin', skin));
      selected('skin', skin);
      eq(gameState.turnTimer, timer, '切换主题不重启倒计时');
      eq(get('#battle-messages'), log, '切换主题保留战报节点');
      eq(active.skills.map(skill => skill.pp).join(','), pp, '切换主题保留 PP');
      eq(document.querySelectorAll('.rr-sky').length, Number(skin === 'stars'), '星空画布按需启用');
      if (skin === 'stars') {
        checkStarScene(true);
        eq(getComputedStyle(get('.battle-settings-dialog')).backgroundImage.includes('image/svg+xml'), true, '局内设置显示星图');
        eq(getComputedStyle(get('.skill-slot-label'), '::before').content !== 'none', true, '技能序号随主题切换');
        const slots = Array.from(document.querySelectorAll('.skill-card'));
        const top = slots[0].getBoundingClientRect().top;
        for (const card of slots) {
          const box = card.getBoundingClientRect(), n = card.querySelector('.skill-slot-label').getBoundingClientRect();
          eq(Math.abs(box.top - top) < 1, true, '空间足够时星空四招同排');
          eq(n.left >= box.left && n.right <= box.right && n.top >= box.top && n.bottom <= box.bottom, true, '序号留在所属技能内');
        }
        click(choice('logWidth', 'wide'));
        eq(slots[2].getBoundingClientRect().top > top, true, '战报加宽后星空技能回到两列');
        click(choice('logWidth', 'standard'));
        if (CSS.supports('grid-template-rows', 'subgrid')) {
          eq(getComputedStyle(get('.player-side')).gridTemplateRows.startsWith('subgrid'), true, '星座连线和双方宠物共用第一行');
        }
        click(choice('theme', 'light'));
        checkStarScene(true);
        click(choice('motion', 'reduce'));
        checkStarScene(false);
        click(choice('motion', 'system'));
        click(choice('theme', 'dark'));
        checkStarScene(true);
      } else if (skin === 'dome') {
        eq(getComputedStyle(get('.settings-tab'), '::before').maskImage, 'none', '观星台页签不使用星图遮罩');
        const domeArena = get('.battle-arena').getBoundingClientRect();
        const domeLog = get('#battle-log-panel').getBoundingClientRect();
        eq(domeLog.left < domeArena.left, true, '观星台把观测记录放在左侧');
        const domeSkills = Array.from(document.querySelectorAll('.skill-card'));
        eq(domeSkills[1].getBoundingClientRect().top >= domeSkills[0].getBoundingClientRect().bottom, true, '观星台技能改为星轨横排');
      } else {
        eq(getComputedStyle(get('.settings-tab'), '::before').maskImage, 'none', '退出星空时清除星图装饰');
      }
    }
    click('#settings-tab-battle');
    click(choice('hpDisplay', 'both'));
    eq(get('#player-hp-text').textContent.includes('%'), true, '战斗内设置立即更新精力百分比');
    eq(gameState.playerActive, active, '战斗内设置保留当前对局');
    click('#settings-back');
    eq(gameState.playerActive, active, '关闭设置后保留当前对局');
    spawnFloatText(gameState.playerActive, 42, 'dmg');
    eq(get('#player-sprite .float-text').textContent, '-42', '默认显示伤害飘字');
    return logMetrics();
  });
  const adjusted = await inspect(() => {
    showFleeConfirm();
    click('#flee-confirm');
    click('#settings-btn');
    click(choice('logSize', 'expanded'));
    click(choice('logText', 'large'));
    click(choice('floatNumbers', 'off'));
    click('#settings-back');
    enterBattle();
    spawnFloatText(gameState.playerActive, 42, 'dmg');
    eq(document.querySelector('.float-text'), null, '关闭后不生成飘字');
    return logMetrics();
  });
  assert.ok(standard[0] >= 300 && adjusted[0] >= standard[0], '桌面日志至少 300px，加高设置不会缩短日志');
  assert.ok(adjusted[1] > standard[1], '大号日志使实际文字变大');

  for (const [mode, first, motion] of [
    ['solo', 'player', 'no-preference'], ['developer', 'ai', 'reduce']
  ]) {
    if (mode === 'developer') await size(360, 550);
    await media('light', motion);
    await open('/game?paced=' + mode, '#intro-screen');
    await inspect(() => click('#intro-screen'));
    await until(() => inspect(() => !document.querySelector('#intro-screen')), '分段回合前的启动页淡出');
    await evaluate(`click('#mode-${mode}'); enterBattle(); startPacedRound('${first}');`);
    await until(() => inspect(() => pacedRound.read().order.length === 1), mode + ' 先手画面');
    await inspect(() => {
      eq(pacedRound.button.disabled, true, '展示期间禁用已提交的招式');
      pacedRound.button.click();
      eq(gameState.turnCount, 1, '展示期间重复点击无法提交下一回合');
      eq(pacedRound.skills.player.pp, 4, '重复点击只支付一次 PP');
      eq(pacedRound.skills.ai.pp, 4, '对手只支付一次 PP');
      if (innerWidth <= 360) {
        eq(get('.battle-top').getBoundingClientRect().bottom < 0, true, '窄屏已滚动到选招区域');
        const { top, bottom } = get('#battle-action-cue').getBoundingClientRect();
        eq(top >= 0 && bottom <= innerHeight, true, '窄屏滚动后仍看得到出招提示');
      }
    });
    await until(() => inspect(() => selectionReady(2)), mode + ' 分段回合结束后可以选招');
    const { frames, baseline } = await inspect(() => {
      pacedRound.observer.disconnect();
      return { frames: pacedRound.frames, baseline: pacedRound.baseline };
    });
    const second = first === 'player' ? 'ai' : 'player';
    const firstFrame = frames.find(frame => frame.order.length === 1);
    const secondFrame = frames.find(frame => frame.order.length === 2);
    const readyFrame = frames.find(frame => frame.canSelect);
    assert.deepEqual(firstFrame?.order, [first], mode + ' 先展示实际先手');
    assert.equal(firstFrame[first], baseline[first], mode + ' 先手精力尚未受到后手伤害');
    assert.equal(firstFrame[second], baseline[second] - 15, mode + ' 后手当场显示受到的伤害');
    assert.deepEqual(secondFrame?.order, [first, second], mode + ' 后手日志按真实顺序追加');
    assert.equal(secondFrame[first], baseline[first] - 15, mode + ' 后手行动时更新先手精力');
    for (const [side, frame] of [[first, firstFrame], [second, secondFrame]]) {
      const label = side === 'player' ? '我方' : '对方';
      assert.match(frame.cue, new RegExp('^' + label + '.+ · ' + label + '分段招式$'), mode + ' 出招提示包含阵营和招式');
      assert.deepEqual(frame.acting, [side], mode + ' 高亮当前行动方');
      assert.equal(frame.skillPP, '4 / 5 PP', mode + ' 行动画面显示选定技能后剩余的 PP');
      assert.equal(frame.turn, '第 1 回合', mode + ' 展示时保留当前回合号');
      assert.equal(frame.timer, null, mode + ' 展示时停止选招倒计时');
      assert.equal(frame.canSelect, false, mode + ' 展示时不能选招');
    }
    // 观察器在 DOM 更新完成后取样，保留一轮渲染的时差。
    assert.ok(secondFrame.time - firstFrame.time >= 2150, mode + ' 两段行动之间留出约 2.2 秒');
    assert.equal(readyFrame?.timer, '20s', mode + ' 展示完成后从完整 20 秒开始选招');
    assert.equal(readyFrame.cue, '', mode + ' 开始选招时清除出招提示');
    assert.deepEqual(readyFrame.acting, [], mode + ' 开始选招时清除行动高亮');
    assert.ok(readyFrame.time - secondFrame.time >= 1450, mode + ' 后手行动后留出约 1.5 秒');

    if (mode === 'solo') {
      await inspect(() => {
        click('.skill-btn');
        click('#flee-btn');
        click('#flee-confirm');
        enterBattle();
      });
      await delay(4000);
      await inspect(() => {
        eq(selectionReady(1), true, '展示期间逃跑后，新局仍在等待首回合选招');
        eq(parseInt(get('#turn-timer-text').textContent, 10) <= 17, true, '已离场的展示不重启新局倒计时');
        eq(gameState.turnCount, 0, '已离场的展示不进入新局');
        eq(get('#battle-messages').textContent.includes('分段招式'), false, '新局未显示上一局剩余行动');
      });
      await inspect(() => startPacedRound('player', 'switch'));
      await until(() => inspect(() => selectionReady(2)), '主动换宠回合展示完成');
      const { frames: [swap, hit], incomingHp } = await inspect(() => {
        pacedRound.observer.disconnect();
        return { frames: pacedRound.frames.filter(frame => frame.cue), incomingHp: pacedRound.incomingHp };
      });
      assert.match(swap.cue, /^我方.+ · 换上替换测试宠$/, '先手提示主动换宠');
      assert.equal(swap.player, incomingHp, '新宠先按上场时的精力显示');
      assert.match(hit.cue, /^对方.+ · 对方分段招式$/, '后手提示对方攻击');
      assert.equal(hit.player, incomingHp - 15, '后手击中新上场的宠物');
      for (const frame of [swap, hit]) {
        assert.equal(frame.skillName, '替换测试招式', '换宠后立即显示新宠的技能卡');
        assert.equal(frame.skillPP, '3 / 5 PP', '新宠技能卡显示该宠物的 PP');
        assert.equal(frame.canSelect, false, '展示期间仍无法选招');
      }
    } else {
      await inspect(() => startPacedRound('player', 'knockout'));
      await until(() => inspect(() => pacedRound.read().result), '先手击倒后显示结算弹窗');
      const knockout = await inspect(() => {
        pacedRound.observer.disconnect();
        return pacedRound.frames;
      });
      const result = knockout.find(frame => frame.result);
      assert.equal(knockout[0].ai, 0, '先手击倒时先显示对方精力降至 0');
      assert.equal(knockout[0].result, false, '击倒画面出现时结算弹窗尚未出现');
      assert.deepEqual(knockout.filter(frame => frame.cue.includes(' · ')).map(frame => frame.acting), [['player']], '倒下的对手不播放行动');
      const faint = knockout.find(frame => frame.cue.endsWith('倒下了'));
      assert.deepEqual(faint?.acting, ['ai'], '单独展示对手倒下');
      assert.deepEqual(result.order, ['player'], '结果只有我方的实际行动');
      assert.ok(result.time - faint.time >= 1450, '倒下画面保留末段阅读时间');
    }
  }

  await open('/game?faint-cascade', '#intro-screen');
  await inspect(() => click('#intro-screen'));
  await until(() => inspect(() => !document.querySelector('#intro-screen')), '连锁阵亡测试前的启动页淡出');
  await inspect(() => {
    click('#mode-developer');
    preferences.battlePace = 'fast';
    gameState.selectedTeamIds = ['pet_qingling', 'pet_qy'];
    startBattle();
    gameState.opponentTeamIds = ['pet_bmhs', 'pet_jydm'];
    confirmOpponentAndBattle();
    const clock = gameState.aiActive;
    clock.hp = 0;
    clock.futiThrough = 3;
    clock.defStage = clock.spdefStage = 2;
    gameState.playerActive.hp = 138;
    const cue = get('#battle-action-cue');
    window.cascadeCues = [];
    window.cascadeObserver = new MutationObserver(() => {
      const text = cue.textContent.trim();
      if (text && cascadeCues.at(-1) !== text) cascadeCues.push(text);
    });
    cascadeObserver.observe(cue, { childList: true, characterData: true, subtree: true });
    submitPlayerAction(null);
  });
  await until(() => inspect(() => selectionReady(2)), '四段倒下和替补展示结束');
  await inspect(() => {
    cascadeObserver.disconnect();
    eq(JSON.stringify(cascadeCues), JSON.stringify(['对方创世神钟倒下了', '对方极影迪莫替补上场',
      '我方清灵倒下了', '我方清羽替补上场']), '逐次展示双方倒下和替补');
    eq(gameState.playerActive.id, 'pet_qy', '下回合我方前排为清羽');
    eq(gameState.aiActive.id, 'pet_jydm', '下回合对方前排为迪莫');
    const log = [...get('#battle-messages').querySelectorAll('.msg-text')].map(node => node.textContent);
    eq(JSON.stringify(log.filter(text => /倒下了|替补上场/.test(text))), JSON.stringify([
      '对方创世神钟 倒下了！', '对方极影迪莫 因队友倒下而替补上场。',
      '我方清灵 倒下了！', '我方清羽 因队友倒下而替补上场。'
    ]), '战报显示两次倒下和两次替补');
    eq(get('#battle-actions .skill-btn:enabled').textContent.includes(gameState.playerActive.skills[0].name), true,
      '下一次选招显示存活替补的技能');
    stopTurnTimer();
  });

  await open('/game?mieshi-warning', '#intro-screen');
  await inspect(() => click('#intro-screen'));
  await until(() => inspect(() => !document.querySelector('#intro-screen')), '终焉提示测试前的启动页淡出');
  await inspect(() => {
    gameState.selectedTeamIds = ['pet_bmhs'];
    startBattle();
    gameState.opponentTeamIds = ['pet_bmhs'];
    confirmOpponentAndBattle();
    for (const pet of [gameState.playerActive, gameState.aiActive]) {
      pet.skills.forEach(skill => { skill.pp = skill.id === 'sk_mszw' ? 8 : 0; });
    }
    updateBattleUI();
    renderBattleActions();
    eq(Array.from(document.querySelectorAll('.skill-btn')).some(button => button.textContent.includes('可能触发终焉')), true, '灭世之威技能卡有条件预告');
    eq(get('#ai-status').textContent.includes('灭世之威可能触发终焉'), true, '对方状态显示风险');
    for (const pet of [gameState.playerActive, gameState.aiActive]) {
      pet.skills.find(skill => skill.id === 'sk_mszw').jianghuaSealedTurns = new Set([1]);
    }
    updateBattleUI();
    renderBattleActions();
    eq(get('#battle-actions').textContent.includes('可能触发终焉'), false, '被封技时不预告');
    eq(get('#ai-status').textContent.includes('可能触发终焉'), false, '对方被封技时不预告');
    stopTurnTimer();
  });

  for (const [mode, pp, pace, motion] of [
    ['solo', 5, 'standard', 'no-preference'], ['developer', 0, 'fast', 'reduce']
  ]) {
    await media('light', motion);
    await open('/game?controlled=' + mode, '#intro-screen');
    await inspect(() => click('#intro-screen'));
    await until(() => inspect(() => !document.querySelector('#intro-screen')), '受控测试前的启动页淡出');
    await evaluate(`click('#mode-${mode}'); enterBattle();`);
    await evaluate(`(() => {
      preferences.battlePace = '${pace}';
      preferences.motion = 'system';
      preferences.hotkeys = 'on';
      stopTurnTimer();
      const player = gameState.playerActive;
      gameState.playerParty.push(new BattlePet(findPet('pet_bmhs')));
      player.bloodline = null;
      player.status = 'sleep';
      player.statusTurns = 2;
      player.skills = [{ id: 'browser-controlled', name: '受控测试招式', element: 'normal',
        pp: ${pp}, maxPp: 5, priority: 8, accuracy: 100, power: 0, category: 'status',
        onUse() { controlledRound.playerActions++; } }];
      gameState.aiActive.bloodline = null;
      gameState.aiActive.skills = [{ id: 'browser-controlled-opponent', name: '对手测试招式', element: 'normal',
        pp: 5, maxPp: 5, priority: 8, accuracy: 100, power: 0, category: 'status',
        onUse() { controlledRound.opponentActions.push({ time: performance.now(), turn: gameState.turnCount }); } }];
      window.controlledRound = { start: performance.now(), player, playerActions: 0, opponentActions: [] };
      renderBattleActions();
    })()`);
    const checkControlled = () => {
      eq(document.querySelector('#battle-pass'), null, '受控时没有结束或跳过回合按钮');
      eq(document.querySelector('#battle-actions button:enabled'), null, '受控时无法在选招区操作');
      eq(get('#flee-btn').disabled, true, '受控时无法逃跑');
      eq(get('.battle-control-reason').textContent, gameState.playerActive.name + '睡着了，本回合无法行动。', '显示受控原因');
      eq(getComputedStyle(get('#turn-timer')).display, 'none', '受控时隐藏倒计时');
      eq(gameState.turnTimer == null, true, '受控时没有选招计时器');
    };
    await inspect(checkControlled);
    await inspect(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true }));
      playerUseSkill(0);
      showSwitchPanel();
      playerSwitch(gameState.playerParty.length - 1);
      get('#flee-btn').click();
      showFleeConfirm();
      eq(gameState.turnCount, 0, '尝试选招、换宠或逃跑均不推进回合');
      eq(gameState.playerActive, controlledRound.player, '尝试换宠后原宠仍在场');
      eq(gameState.waitingForSwitch, false, '受控时无法打开换宠面板');
      eq(document.querySelector('#flee-overlay'), null, '受控时无法打开逃跑确认');
      renderBattleActions();
    });
    await until(() => inspect(() => gameState.turnCount === 1 && get('#battle-action-cue').textContent.includes('对手测试招式')), '首个受控回合展示对手出招');
    await inspect(() => {
      const cue = get('#battle-action-cue').textContent;
      showScreen('battle');
      eq(get('#battle-action-cue').textContent, cue, '重建战斗页面后保留正在播放的出招提示');
      eq(get('#flee-btn').disabled, true, '受控回合播放期间仍不能逃跑');
    });
    await until(() => inspect(() => gameState.turnCount === 1 && !!document.querySelector('.battle-control-reason')), '受控持续后的下一回合');
    await inspect(checkControlled);
    await inspect(() => {
      eq(gameState.playerActive.status, 'sleep', '首次自动推进后控制仍持续');
      eq(gameState.aiActive.skills[0].pp, 4, '首次自动推进后对手出招一次');
    });
    await until(() => inspect(() => gameState.turnCount === 2 && !gameState.resolvingTurn && gameState.playerActive.status === null && gameState.turnTimer != null), '控制解除后正常选招');
    await evaluate(`(() => {
      eq(getComputedStyle(get('#turn-timer')).display, 'flex', '控制解除后恢复正常倒计时');
      eq(get('#turn-timer-text').textContent, '20s', '正常倒计时从完整期限开始');
      eq(gameState.aiActive.skills[0].pp, 3, '第二回合对手完成行动');
      eq(gameState.playerActive.skills[0].pp, ${pp}, '两个受控回合均不扣玩家 PP');
      eq(controlledRound.playerActions, 0, '两个受控回合均不执行玩家招式');
      const [first, second] = controlledRound.opponentActions;
      eq(JSON.stringify(controlledRound.opponentActions.map(action => action.turn)), '[1,2]', '对手在每个受控回合出招一次');
      eq(first.time - controlledRound.start >= 1800, true, '首回合预留受控提示阅读时间');
      eq(second.time - first.time >= 3200, true, '连续自动回合预留出招和受控提示阅读时间');
      eq(document.querySelector('.skill-btn:enabled') !== null, ${pp > 0}, '解除控制后按玩家剩余 PP 开放选招');
      eq(document.querySelector('#battle-pass:enabled') !== null, ${pp === 0}, '无可用招式时恢复普通跳过回合');
      eq(get('#flee-btn').disabled, false, '解除控制后恢复逃跑入口');
      stopTurnTimer();
    })()`);
    if (mode === 'developer') {
      await inspect(() => {
        gameState.playerActive.skills[0].pp = 1;
        for (const pet of [gameState.playerActive, gameState.aiActive]) {
          pet.status = 'sleep';
          pet.statusTurns = 1;
        }
        renderBattleActions();
      });
      const endCueAt = await until(() => inspect(() => gameState.turnCount === 3 &&
        get('#battle-action-cue').textContent === '本回合结束' && performance.now()), '双方受控时显示本回合结束');
      await inspect(() => {
        eq(document.querySelector('.skill-btn:enabled'), null, '空回合收尾提示展示时无法选招');
        eq(gameState.turnTimer, null, '空回合收尾提示展示时没有选招倒计时');
      });
      const selectionAt = await until(() => inspect(() => selectionReady(4) && performance.now()), '双方解控后开放行动');
      assert.ok(selectionAt - endCueAt >= 1200, '快速节奏下空回合收尾提示留有阅读时间');
      await inspect(() => {
        gameState.playerActive.status = 'sleep';
        gameState.playerActive.statusTurns = 2;
        renderBattleActions();
        showScreen('menu');
      });
      await delay(2500);
      await inspect(() => {
        eq(gameState.screen, 'menu', '离开后仍位于菜单');
        eq(gameState.turnCount, 3, '离开后已排队的自动回合失效');
        eq(gameState.aiActive.skills[0].pp, 3, '离开后对手不再扣 PP');
      });
    }
  }

  await size(320);
  await media('light', 'reduce');
  await open('/game?developer-log', '#intro-screen');
  await inspect(() => {
    click('#intro-screen');
    click('#mode-developer');
    layout();
    eq(get('#mode-developer').getAttribute('aria-pressed'), 'true', '已选开发者测试模式');
    eq(get('#mode-solo').getAttribute('aria-pressed'), 'false', '单机模式取消选中');
    eq(get('#btn-battle .menu-action-title').textContent, '开始测试', '测试入口');
    enterBattle();
    checkBattleHeader();
    eq(get('#battle-log-toggle').getAttribute('aria-expanded'), 'true', '开发者模式日志默认展开');
    const skills = [...document.querySelectorAll('.skill-btn')].map(button => button.getBoundingClientRect());
    eq(skills.length >= 4 && Math.abs(skills[0].top - skills[1].top) < 2 && skills[2].top > skills[0].top,
      true, '手机技能排列为两列');
    const sides = [...document.querySelectorAll('.battle-side')].map(node => node.getBoundingClientRect());
    eq(Math.abs(sides[0].top - sides[1].top) < 2, true, '手机双方信息并排');
    click('#battle-log-toggle');
    eq(get('#battle-log-toggle').getAttribute('aria-expanded'), 'false', '手机日志可收起');
    click('#battle-log-toggle');
    eq(get('#battle-log-toggle').getAttribute('aria-expanded'), 'true', '手机日志可再次展开');
    const messages = get('#battle-messages');
    for (let i = 0; i < 30; i++) addMessage('跟随检查 ' + i, 'system');
    renderBattleLog();
    messages.scrollTop = messages.scrollHeight;
    click('#battle-log-toggle');
    addMessage('收起期间的新记录', 'system');
    renderBattleLog();
    click('#battle-log-toggle');
    eq(messages.scrollHeight - messages.scrollTop - messages.clientHeight < 2, true, '贴底收起后重新展开跟随最新日志');
    const viewport = document.documentElement.clientWidth;
    const logBounds = get('#battle-messages').getBoundingClientRect();
    eq(logBounds.left >= 0 && logBounds.right <= viewport, true, '窄屏日志位于视口内');
    eq(logBounds.height >= 265, true, '窄屏的扩大日志高度');
    stopTurnTimer();
    eq(gameState.battleMode, 'developer', '测试模式进入实际对战');
    eq(gameState.messages[0].text, '━━━ 战斗开始 ━━━', '保留开局');
    click('.skill-btn');
  });
  await until(() => inspect(() => selectionReady(2)), '开发者回合展示完成');
  await inspect(() => {
    stopTurnTimer();
    eq(gameState.turnCount, 1, '正常选招并结算对手');
    eq(get('#turn-indicator').textContent, '第 2 回合', '双方行动完毕后显示下次选招的回合');
    grantStatusImmunity(gameState.playerActive, '短期防控', 2);
    grantStatusImmunity(gameState.playerActive, '长期防控', 5);
    updateBattleUI();
    const badges = get('#player-status').querySelectorAll('details[data-status-group="immune"]');
    eq(badges.length, 1, '多来源防控只显示一个徽章');
    badges[0].querySelector('summary').click();
    eq(badges[0].open && badges[0].innerText.includes('短期防控（2回合）') && badges[0].innerText.includes('长期防控（5回合）'), true, '展开查看两个来源及各自的时限');
    grantStatusImmunity(gameState.playerActive, '短期防控', 3);
    updateBattleUI();
    eq(get('#player-status details[data-status-group="immune"]').open, true, '刷新时仍可继续阅读防控详情');
    eq(gameState.messages.some(({ text }) => /^【PP】我方场上.*选定技能时消耗 PP/.test(text)), true, '实战逐格 PP 日志已记入');
    gameState.logFilter = 'system';
    gameState.logCollapsed[1] = true;
    for (let i = 0; i < 1205; i++) addMessage('回归记录 ' + i, i % 2 ? 'action' : 'system');
    addMessage('未分类的日志同样显示', 'collapsed');
    const repeated = '命中要害 <b>原文</b>  双空格\n换行';
    addMessage(repeated, 'damage', 'player');
    addMessage(repeated, 'damage', 'player');
    window.checkDeveloperLog = () => {
      const text = Array.from(document.querySelectorAll('#battle-messages .msg-text'), node => node.textContent);
      eq(JSON.stringify(text), JSON.stringify(gameState.messages.map(message => message.text)), '完整日志与记录逐条一致');
      eq(get('#developer-log-count').textContent, '完整日志 · ' + text.length + ' 条', '显示总条数');
      eq(document.querySelector('.log-tab, .turn-caret, .msg.collapsed'), null, '测试日志全展开');
    };
  });
  await until(() => inspect(() => document.querySelectorAll('#battle-messages .msg').length === gameState.messages.length), '新增记录自动刷新');
  await inspect(() => {
    checkDeveloperLog();
    const log = get('#battle-messages');
    eq(log.tabIndex, 0, '完整日志可以键盘聚焦');
    const first = get('#battle-messages .msg');
    get('#battle-messages .msg.turn').click();
    log.scrollTop = 0;
    log.dispatchEvent(new Event('scroll'));
    eq(get('#log-jump').hidden, false, '查看开头时显示回到最新');
    addMessage('增量追加', 'system');
    renderBattleLog();
    eq(get('#battle-messages .msg'), first, '只追加新日志');
    eq(log.scrollTop, 0, '追加日志时保留阅读位置');
    renderBattle(get('#app'));
    stopTurnTimer();
    eq(get('#battle-messages'), log, '重绘战斗界面仍保留日志节点');
    eq(log.scrollTop, 0, '重绘后保留阅读位置');
    click('#log-jump');
    eq(log.scrollHeight - log.scrollTop - log.clientHeight < 2, true, '可回到最新一条');
    let copied;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText(text) { copied = text; return Promise.resolve(); }
    }});
    click('#log-copy');
    eq(copied, gameState.messages.map(message => message.text).join('\n'), '复制全部原始消息');
    delete navigator.clipboard;
    gameState.aiActive.hp = 0;
    checkFaints();
    eq(get('#result-overlay').classList.contains('show'), true, '胜负弹窗打开');
    click('#result-close');
    checkDeveloperLog();
    eq(get('#battle-messages .msg:last-child .msg-text').textContent, '战斗结束，我方胜利。', '结算记录可回看');
    click('#flee-btn');
    enterBattle();
    checkDeveloperLog();
    eq(get('#battle-messages').textContent.includes('回归记录'), false, '新局清除上一局记录');
    click('#flee-btn');
    click('#flee-confirm');
    click('#result-close');
    checkDeveloperLog();
    eq(get('#battle-messages .msg:last-child .msg-text').textContent, '我方逃跑，测试结束。', '逃跑后可以查看最后一条');
    click('#flee-btn');
    click('#mode-solo');
    enterBattle();
    stopTurnTimer();
    eq(gameState.battleMode, 'solo', '可返回单机对战');
    eq(document.querySelectorAll('.log-tab').length, 3, '单机保留筛选');
    click('[data-filter="all"]');
    for (let i = 0; i < 230; i++) addMessage('单机记录 ' + i);
    renderBattleLog();
    eq(document.querySelectorAll('#battle-messages .msg').length, 200, '单机仍只显示最近两百条');

    const baseline = { element: 'normal', pp: 5, maxPp: 5, priority: 8, accuracy: 100 };
    const attacker = { ...baseline, id: 'browser-ai-attack', name: '测试攻击', power: 120, category: 'physical' };
    const heal = { ...baseline, id: 'browser-ai-heal', name: '光合作用', power: 0, category: 'status' };
    gameState.aiActive.skills = [attacker, heal];
    gameState.aiActive.hp = 70;
    gameState.playerActive.skills = [
      { ...baseline, id: 'browser-ai-player', name: '测试出招', pp: 9, maxPp: 9, power: 0, category: 'status', onUse() {} },
    ];
    renderBattleActions();
    click('.skill-btn');
    stopTurnTimer();
    eq(attacker.pp, 5, '单机对手低精力时保留攻击 PP');
    eq(heal.pp, 4, '单机真实回合选中治疗招式');
    eq(gameState.aiActive.hp > 70, true, '单机对手实际回复精力');
  });
  await until(() => inspect(() => selectionReady(2)), '单机治疗回合展示完成');
  await inspect(() => {
    // 逐招走已生成的技能按钮，验证浏览器解码与换行显示。
    const player = gameState.playerActive;
    for (const pet of DEFAULT_PETS) {
      for (const id of pet.skillIds) {
        gameState.playerActive = new BattlePet({ ...pet, skillIds: [id] });
        renderBattleActions();
        click('.skill-info');
        eq(get('.skill-detail-original').textContent, ORIGINAL_SKILL_TEXT[id], id + ' 的原文');
        click('#skill-detail-close');
      }
    }
    gameState.playerActive = player;
    renderBattleActions();
    stopTurnTimer();
    click('#flee-btn');
    click('#flee-confirm');
    click('#btn-pets');
    for (const pet of DEFAULT_PETS) {
      const card = [...document.querySelectorAll('.mgmt-pet')].find(node => node.dataset.petId === pet.id);
      card.click();
      eq(card.getAttribute('aria-pressed'), 'true', pet.name + ' 的资料已选中');
      const profile = get('#pet-workspace-detail');
      click('#pet-tab-stats');
      eq(profile.querySelectorAll('.mgmt-base-stats dd').length, 6, '六项种族值');
      click('#pet-tab-bloodline');
      eq(profile.querySelector('.mgmt-bloodline pre').textContent, BLOODLINE_ORIGINALS[pet.id], pet.name + ' 的血脉逐字对应原文');
      click('#pet-tab-loadout');
      const move = profile.querySelector('[data-skill-id]');
      move.querySelector('.swap-info-btn').click();
      eq(get('.skill-detail-original').textContent, ORIGINAL_SKILL_TEXT[move.dataset.skillId], '局外技能原文');
      click('#skill-detail-close');
    }
  });

  await size(1280);
  await open('/game?hotkeys', '#intro-screen');
  await inspect(() => click('#intro-screen'));
  await until(() => inspect(() => !document.querySelector('#intro-screen')), '快捷键测试启动页淡出');
  await inspect(() => {
    click('#settings-btn');
    click('#settings-tab-controls');
    click(choice('hotkeys', 'on'));
    click('#settings-back');
    gameState.selectedTeamIds = ['missing-1', 'missing-2', 'missing-3', 'missing-4', 'missing-5', 'missing-6'];
    enterBattle();
    eq(gameState.selectedTeamIds.length, 1, '失效选宠 ID 清理后可以重新选择');
    window.hotkeyBefore = gameState.playerActive.skills[0].pp;
  });
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: '1', code: 'Digit1', windowsVirtualKeyCode: 49, text: '1' });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: '1', code: 'Digit1', windowsVirtualKeyCode: 49 });
  await until(() => inspect(() => gameState.playerActive.skills[0].pp < hotkeyBefore || gameState.turnCount > 0), '快捷键选择技能');

  await size(320, 640);
  await open('/game?extra-text', '#intro-screen');
  await inspect(() => click('#intro-screen'));
  await until(() => inspect(() => !document.querySelector('#intro-screen')), '特大字号测试启动页淡出');
  await inspect(() => {
    click('#settings-btn');
    click(choice('textSize', 'extra'));
    layout();
    click('#settings-back');
    layout();
    enterBattle();
    layout();
    stopTurnTimer();
  });

  await open('/game?data-import', '#intro-screen');
  await inspect(() => click('#intro-screen'));
  await until(() => inspect(() => !document.querySelector('#intro-screen')), '导入测试启动页淡出');
  await inspect(() => {
    click('#settings-btn');
    click('#settings-tab-data');
    window.importBefore = localStorage.getItem('pbg_pet_loadouts');
    window.importData = JSON.parse(JSON.stringify(collectGameData()));
    importData.preferences.textSize = 'large';
    const pet = DEFAULT_PETS[0];
    importData.loadouts[pet.id] = { skillIds: pet.skillIds.slice(0, 4).reverse() };
    window.chooseImport = () => {
      const files = new DataTransfer();
      files.items.add(new File([JSON.stringify(importData)], 'test-save.json', { type: 'application/json' }));
      get('#data-file').files = files.files;
      get('#data-file').dispatchEvent(new Event('change', { bubbles: true }));
    };
    chooseImport();
  });
  await until(() => inspect(() => !get('#data-review').hidden), '导入预览');
  await inspect(() => {
    click('#data-cancel');
    eq(localStorage.getItem('pbg_pet_loadouts'), importBefore, '取消导入不写入配招');
    chooseImport();
  });
  await until(() => inspect(() => !get('#data-review').hidden), '再次导入预览');
  await inspect(() => {
    click('#data-import');
    eq(localStorage.getItem('roco_text_size'), 'large', '导入偏好生效');
    eq(JSON.stringify(loadPetLoadouts()[DEFAULT_PETS[0].id].skillIds), JSON.stringify(importData.loadouts[DEFAULT_PETS[0].id].skillIds), '导入配招生效');
  });
  await open('/game?data-import-reload', '#intro-screen');
  await inspect(() => {
    eq(localStorage.getItem('roco_text_size'), 'large', '重载保留导入偏好');
    eq(loadPetLoadouts()[DEFAULT_PETS[0].id].skillIds[0], DEFAULT_PETS[0].skillIds[3], '重载保留导入配招');
  });

  await inspect(() => localStorage.setItem('roco_theme', 'light'));
  await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: '(' + function () {
      function denyStorage() {
        throw new DOMException('Test storage denial', 'SecurityError');
      }
      Storage.prototype.getItem = denyStorage;
      Storage.prototype.setItem = denyStorage;
    }.toString() + ')();'
  });
  await open('/game?storage-denied', '#intro-screen');
  await inspect(() => {
    eq(root('theme'), 'dark', '存储拒绝读取时启动使用默认偏好');
    click('#intro-screen');
  });
  await until(() => inspect(() => !document.querySelector('#intro-screen')), '存储受限时启动页淡出');
  await inspect(() => {
    click('#settings-btn');
    click(choice('theme', 'light'));
    selected('theme', 'light');
    eq(root('theme'), 'light', '存储拒绝写入时仍能切换主题');
    click(choice('skin', 'gold'));
    selected('skin', 'gold');
    eq(root('skin'), 'gold', '存储拒绝写入时仍能切换界面主题');
    eq(/仅在本次打开期间生效/.test(get('.settings-feedback').textContent), true, '明确告知偏好仅本次有效');
    click('#settings-back');
    eq(get('#btn-battle').disabled, false, '存储受限时仍可进入单机');
  });

  // ---- 观星台：星图入口、星图百科与待机渐变 ----
  await size(1280, 800);
  await inspect(() => {
    setPreference('skin', 'dome');
    showScreen('menu');
    eq(gameState.screen, 'menu', '观星台主界面');
    eq(document.querySelectorAll('.dome-star').length, 3, '观星台主界面只有三颗入口星');
    eq(document.querySelector('#btn-battle'), null, '观星台主界面不直接摊开大厅内容');
  });
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 });
  await delay(80);
  await inspect(() => {
    eq(getComputedStyle(get('#dome-star-battle .dome-star-label')).opacity, '0', '入口文字默认隐藏');
  });
  const starCenter = JSON.parse(await inspect(() => {
    const box = get('#dome-star-battle').getBoundingClientRect();
    return JSON.stringify([Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)]);
  }));
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: starCenter[0], y: starCenter[1] });
  await delay(350);
  await inspect(() => {
    eq(getComputedStyle(get('#dome-star-battle .dome-star-label')).opacity, '1', '悬停星点才显示入口文字');
    click('#dome-star-battle');
    eq(gameState.screen, 'dome-hall', '观星台进入对战大厅子页面');
    eq(document.querySelector('.mode-switch') !== null, true, '对战大厅可配置模式');
    eq(document.querySelector('#opponent-ai-select') !== null, true, '对战大厅可配置对手 AI');
    click('#dome-hall-back');
    eq(gameState.screen, 'menu', '返回观星台入口');
  });
  await inspect(() => click('#dome-star-pets'));
  await inspect(() => {
    eq(gameState.screen, 'pets', '宠物管理是独立子页面');
    click('#mgmt-back');
  });
  await inspect(() => click('#dome-star-wiki'));
  await inspect(() => {
    eq(gameState.screen, 'wiki', 'RRWIKI 是独立子页面');
    eq(document.querySelectorAll('.wiki-star').length, 89, '每个词条都是一颗星');
    eq(getComputedStyle(get('.wiki-star .wiki-star-name')).opacity, '0', '词条名默认隐藏');
    eq(document.querySelectorAll('.wiki-star--pet').length, 4, '宠物资料里有四颗主星');
    eq(document.querySelectorAll('.wiki-star--satellite').length, 24, '其余 24 颗是宠物的血脉与技能');
    document.querySelector('.dome-wiki-cluster[data-wiki-cluster="pets"]').click();
  });
  await inspect(() => {
    eq(document.querySelectorAll('.wiki-star').length, 28, '宠物资料星群飞到面前');
    eq(document.querySelectorAll('.wiki-star--pet').length, 4, '四只宠物是主星');
    eq(document.querySelectorAll('.wiki-star--satellite').length, 24, '血脉与技能是从属星');
    eq(getComputedStyle(get('.wiki-star--pet .wiki-star-name')).opacity, '1', '主星常显宠物名');
    eq(document.querySelector('.wiki-star--satellite .wiki-star-owner').textContent, '创世神钟', '从属星标明归属');
    document.querySelector('.wiki-star--pet[data-wiki-star="pet-profile-qingling"]').click();
  });
  await inspect(() => {
    eq(document.querySelector('#wiki-article-title').textContent, '清灵', '点主星进入宠物档案');
    click('#dome-wiki-back-map');
  });
  await inspect(() => {
    eq(document.querySelectorAll('.wiki-star').length, 28, '返回时仍在宠物资料星群');
    click('#dome-wiki-all');
  });
  await inspect(() => {
    eq(document.querySelectorAll('.wiki-star').length, 89, '回全图');
    document.querySelector('.dome-wiki-cluster[data-wiki-cluster="weather"]').click();
  });
  await inspect(() => {
    eq(document.querySelectorAll('.wiki-star').length, 26, '天气与环境星群飞到面前');
    document.querySelector('[data-wiki-star="weather-sun"]').click();
  });
  await inspect(() => {
    eq(document.querySelector('#wiki-article-title').textContent, '暴晒', '飞近后点星进入词条');
    click('#dome-wiki-back-map');
  });
  await inspect(() => {
    eq(document.querySelectorAll('.wiki-star').length, 26, '返回飞近的天气星群');
    click('#wiki-back');
  });
  await inspect(() => {
    eq(document.querySelectorAll('.wiki-star').length, 89, '从飞近星群返回全图');
    document.querySelector('[data-wiki-star="pp-commit"]').click();
  });
  await inspect(() => {
    eq(document.querySelector('#wiki-article-title').textContent, '选招与技能的 PP', '点亮星星打开词条');
    click('#dome-wiki-back-map');
  });
  await inspect(() => {
    eq(document.querySelectorAll('.wiki-star').length, 89, '返回全图');
    click('#wiki-back');
  });
  await inspect(() => {
    eq(gameState.screen, 'menu', '从星图返回观星台入口');
    showScreen('intro');
    eq(document.querySelector('#intro-screen').classList.contains('dome-idle'), false, '待机 2 秒前 RR 仍是金色');
  });
  await delay(2300);
  await inspect(() => {
    eq(document.querySelector('#intro-screen').classList.contains('dome-idle'), true, '待机 2 秒后 RR 渐变点亮');
  });
}

// 使用同一文件 URL 和隔离浏览器配置，模拟旧版本存档后替换游戏文件。
async function testFileReplacement(connection, gameFile, game) {
  const { send } = connection;
  const evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  };
  const inspect = callback => evaluate('(' + callback.toString() + ')()');
  const url = pathToFileURL(gameFile).href;
  const open = async () => {
    await send('Page.navigate', { url });
    await until(() => evaluate('location.href === ' + JSON.stringify(url) + ' && !!document.querySelector("#intro-screen")'), 'file 游戏启动');
    await inspect(pageSetup);
  };
  await open();
  await inspect(() => {
    // 通过旧版公开的存储接口写入完整、非空的数据。
    const skill = { id: 'custom_skill_file_test', name: '存档招式', element: DEFAULT_SKILLS[0].element,
      power: 50, pp: 10, maxPp: 10, accuracy: 100, category: 'physical', priority: 8, desc: '存档测试' };
    const pet = { id: 'custom_pet_file_test', name: '存档宠物', emoji: '🐾', element: DEFAULT_PETS[0].element,
      level: 100, baseStats: { hp: 100, atk: 100, def: 100, spatk: 100, spdef: 100, spd: 100 },
      skillIds: [skill.id], ownedSkillIds: [skill.id] };
    saveCustomSkills([skill]);
    saveCustomPets([pet]);
    const builtin = DEFAULT_PETS[0];
    savePetLoadouts({ [builtin.id]: { name: '存档配置', skillIds: builtin.skillIds.slice(0, 2).reverse() } });
    localStorage.setItem('roco_theme', 'light');
    localStorage.setItem('roco_log_size', 'expanded');
    eq(findPet(pet.id).name, pet.name, '旧版自定义宠物已保存');
  });
  // 离开后在同一路径覆盖文件，避免更换 URL 或 Chromium profile。
  await send('Page.navigate', { url: 'about:blank' });
  await until(() => evaluate('location.href === "about:blank"'), '离开旧文件');
  for (const [relativePath, { content }] of game.assets) {
    const destination = path.join(path.dirname(gameFile), relativePath);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, content);
  }
  fs.writeFileSync(gameFile, game.html);
  await open();
  const title = game.html.match(/<title>([^<]+)<\/title>/)[1];
  assert.equal(await evaluate('document.title'), title, '同一路径已加载当前构建');
  await checkFontFiles(send);
  await inspect(() => {
    eq(getComputedStyle(get('#intro-screen')).position, 'fixed', '文件替换后加载样式');
    eq(root('theme'), 'light', '文件替换后读取明暗模式');
    eq(root('skin'), 'original', '替换前没有主题偏好时使用原版');
    eq(root('log-size'), 'expanded', '文件替换后读取日志设置');
    eq(findSkill('custom_skill_file_test').name, '存档招式', '自定义技能');
    eq(findPet('custom_pet_file_test').skillIds[0], 'custom_skill_file_test', '自定义宠物与技能');
    const builtin = DEFAULT_PETS[0], loaded = findPet(builtin.id);
    eq(loaded.name, '存档配置', '内置宠物配置');
    eq(JSON.stringify(loaded.skillIds), JSON.stringify(builtin.skillIds.slice(0, 2).reverse()), '技能顺序');
    click('#intro-screen');
    click('#mode-developer');
    click('#btn-battle');
    click('[data-pet-id="custom_pet_file_test"]');
    click('#btn-ready');
    click('[data-opp-id]');
    click('#opp-ready');
    stopTurnTimer();
    eq(gameState.playerActive.name, '存档宠物', '存档宠物实际出战');
    eq(gameState.playerActive.skills[0].name, '存档招式', '存档技能实际出战');
    click('.skill-btn');
  });
  await until(() => inspect(() => selectionReady(2) || !!document.querySelector('#result-overlay.show')),
    '文件替换后的回合展示完成');
  await inspect(() => {
    stopTurnTimer();
    eq(gameState.turnCount, 1, '开发者对战完成一回合');
    eq(gameState.messages.some(({ text }) => /^【PP】我方场上.*选定技能时消耗 PP/.test(text)), true, '开发者 PP 日志');
  });
}

async function main() {
  assert.ok(browser, '找不到 Chromium，请设置 ROCO_CHROMIUM');
  const fileMode = process.argv.includes('--file-replacement');
  const standalone = process.argv.includes('--standalone');
  const game = readGame(standalone ? path.join(root, 'dist', filename) : path.join(root, filename));
  if (standalone) assert.equal(game.assets.size, 0, '单文件版无需额外的样式或脚本文件');
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'roco-settings-'));
  const gameFile = path.join(directory, filename);
  const server = http.createServer((request, response) => {
    const route = request.url.split('?')[0];
    const asset = game.assets.get(route.slice(1));
    const content = asset?.content ?? (route === '/game' ? game.html : '<!doctype html><title>ROCO 测试</title><body></body>');
    response.setHeader('Content-Type', (asset?.contentType ?? 'text/html') + '; charset=utf-8');
    // 禁止从外部获取字体。源码版用同源 WOFF2，单文件版用内联字体。
    response.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; font-src 'self' data:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'");
    response.end(content);
  });
  let processHandle;
  let connection;
  try {
    if (fileMode) fs.writeFileSync(gameFile, execFileSync('git', ['show', '0.0.1-preview:ROCO REMAKE.html'], { cwd: root }));
    await new Promise((resolve, reject) => {
      server.on('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    processHandle = spawn(browser, [
      '--headless', '--disable-gpu', '--disable-background-networking', '--no-first-run',
      '--remote-debugging-port=0', '--user-data-dir=' + directory, 'about:blank'
    ], { stdio: 'ignore', windowsHide: true });
    let launchError;
    processHandle.on('error', error => { launchError = error; });
    const portFile = path.join(directory, 'DevToolsActivePort');
    const port = await until(() => {
      if (launchError) throw launchError;
      if (processHandle.exitCode !== null) throw new Error('Chromium 提前退出：' + processHandle.exitCode);
      return fs.existsSync(portFile) && fs.readFileSync(portFile, 'utf8').split(/\r?\n/)[0];
    }, 'Chromium 调试端口');
    const pages = await fetch('http://127.0.0.1:' + port + '/json/list').then(response => response.json());
    connection = await connect(pages.find(page => page.type === 'page').webSocketDebuggerUrl);
    if (fileMode) {
      await testFileReplacement(connection, gameFile, game);
      console.log('file replacement and persisted battle passed');
    } else {
      await test(connection, 'http://127.0.0.1:' + server.address().port);
      console.log('settings and menu interactions passed');
    }
  } finally {
    connection?.close();
    if (processHandle?.pid && processHandle.exitCode === null) {
      const exited = new Promise(resolve => processHandle.once('exit', resolve));
      processHandle.kill();
      await exited;
    }
    server.closeAllConnections();
    server.close();
    try { fs.rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); }
    catch (error) { console.warn('无法清理 Chromium 临时目录：' + error.message); }
  }
}

main().catch(error => {
  console.error(error.stack);
  process.exitCode = 1;
});