// 在预览的 init() 之前安装。所有示例使用游戏原有的出招与结算。
(() => {
  const root = document.documentElement;
  // 双击可断网运行，字体只使用本机及现有的后备字族。
  for (const font of [...FONT_OPTIONS_CN, ...FONT_OPTIONS_EN]) delete font.url;
  // 独立星空入口直接进入游戏自己的启动流程，保留计时和正常配队。
  if (root.hasAttribute('data-immersive')) {
    preferences.skin = 'stars';
    return;
  }
  Object.assign(settingFields.skin.choices, { jade: '青岚', ink: '墨蓝' });
  const send = (type, values = {}) => parent.postMessage({ rrPreview: type, ...values }, '*');
  const nativeTimer = startTurnTimer;
  let timed = false;
  let started = false;
  startTurnTimer = () => {
    if (timed) nativeTimer();
    else stopTurnTimer();
  };

  function apply({ skin, tone, clock }) {
    if (preferences.skin !== skin) {
      const choice = document.querySelector('[data-setting="skin"][data-value="' + skin + '"]');
      if (choice) choice.click();
      else setPreference('skin', skin);
    }
    if (root.dataset.theme !== tone) {
      const choice = document.querySelector('[data-setting="theme"][data-value="' + tone + '"]');
      if (choice) choice.click();
      else setPreference('theme', tone);
    }
    if (clock !== timed) {
      timed = clock;
      if (gameState.screen === 'battle') startTurnTimer();
    }
  }

  function demoBattle(scene) {
    const end = scene === 'result';
    const random = Math.random;
    const view = battlePresentation;
    let seed = 104;
    Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
    try {
      if (scene === 'developer') menuMode = 'developer';
      if (end) gameState.selectedTeamIds = ['pet_qy'];
      startBattle();
      gameState.opponentTeamIds = end ? ['pet_qingling'] : ['pet_qingling', 'pet_bmhs', 'pet_jydm', 'pet_qy'];
      if (scene === 'opponent') return showScreen('opponent');
      confirmOpponentAndBattle();
      if (scene === 'opening') return;
      // 快进到同一选招点。此后立即恢复原有的动画、随机数与输入。
      setBattlePresentation();
      playerUseSkill(0);
      if (end && !gameState.battleOver) playerUseSkill(1);
    } finally {
      Math.random = random;
      setBattlePresentation(view);
    }
    showScreen('battle');
    if (gameState.battleOver) {
      const result = gameState.battleResult;
      showBattleResult(result === 'draw' ? null : gameState.aiParty.every(p => p.isFainted()), false);
    } else if (scene === 'skill') {
      document.querySelector('.skill-info')?.click();
    } else if (scene === 'switch') {
      document.querySelector('.battle-utility-list button')?.click();
    }
  }

  function open(scene) {
    gameState.selectedTeamIds = ['pet_qy', 'pet_jydm', 'pet_bmhs', 'pet_qingling'];
    switch (scene) {
      case 'intro': return;
      case 'empty': gameState.selectedTeamIds = []; return showScreen('menu');
      case 'menu': case 'team': case 'settings': return showScreen(scene);
      case 'pets': petDetailTab = 'bloodline'; return showScreen('pets');
      case 'wiki': return openWiki();
      case 'skillswap': mgmtSelectedPetId = 'pet_qy'; return showScreen('skillswap');
      case 'battle': case 'opening': case 'developer': case 'opponent':
      case 'skill': case 'switch': case 'result': return demoBattle(scene);
    }
  }

  addEventListener('message', event => {
    const msg = event.data;
    if (event.source !== parent || msg?.rrPreview !== 'apply') return;
    if (!['original', 'gold', 'jade', 'ink', 'stars'].includes(msg.skin) || !['dark', 'light'].includes(msg.tone)) return;
    apply(msg);
    if (!started) {
      started = true;
      open(msg.scene);
      if (msg.scene === 'developer' && innerWidth <= 760) {
        document.getElementById('battle-log-panel')?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      }
      send('shown');
    }
  });
  new MutationObserver(() => send('tone', { tone: root.dataset.theme }))
    .observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  new MutationObserver(() => send('skin', { skin: root.dataset.skin }))
    .observe(root, { attributes: true, attributeFilter: ['data-skin'] });
  addEventListener('load', () => send('ready'), { once: true });
  addEventListener('error', () => send('error'));
})();
