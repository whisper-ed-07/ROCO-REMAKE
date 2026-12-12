// 复用大厅原有的按钮、标题和事件。切换主题时只装饰或还原这些节点。
function createConstellation(signal) {
  const app = document.getElementById('app');
  const wide = {
    'btn-battle':[50,37], 'btn-pets':[21,19], 'btn-wiki':[75,15],
    'btn-swap':[13,53], 'lobby-team-edit':[86,51],
    'mode-solo':[32,73], 'mode-online':[48,81], 'mode-developer':[65.5,71]
  };
  const narrow = {
    'btn-battle':[50,32], 'btn-pets':[22,12], 'btn-wiki':[77,9],
    'btn-swap':[17,52], 'lobby-team-edit':[80,49],
    'mode-solo':[16,75], 'mode-online':[48,83], 'mode-developer':[80,74]
  };
  const routes = [
    ['btn-battle',[37,27],[30,11],'btn-pets'],
    ['btn-battle',[60,22],[67,26],'btn-wiki'],
    ['btn-pets',[10,30],[8,46],'btn-swap'],
    ['btn-wiki',[88,24],[91,37],'lobby-team-edit'],
    ['btn-swap',[24,61],'mode-solo'],
    ['mode-solo',[41,70],'mode-online'],
    ['mode-developer',[60,77],'mode-online'],
    ['lobby-team-edit',[77,59],'mode-developer']
  ];
  const portraitRoutes = [
    ['btn-battle',[37,9],'btn-pets'], ['btn-battle',[59,19],[65,10],'btn-wiki'],
    ['btn-pets',[8,16],[9,34],'btn-swap'], ['btn-wiki',[91,14],[93,30],'lobby-team-edit'],
    ['btn-swap',[33,56],'mode-solo'], ['mode-solo',[34,72],'mode-online'],
    ['mode-developer',[62,73],'mode-online'], ['lobby-team-edit',[64,53],[68,62],'mode-developer']
  ];

  // 星芒由四组明暗相反的刻面构成。主星外圈为刻度与公转的小星点。
  function gem(main, satellite) {
    let rays = '', ticks = '';
    for (let angle=0; angle<360; angle+=90) {
      rays += '<g transform="rotate('+angle+')">' +
        '<path class="sky-face" fill="currentColor" d="M0 -51 6 -13 0 0 -6 -13Z"/>' +
        '<path fill="white" fill-opacity=".85" d="M0 -51 0 0 -6 -13Z"/>' +
        '<path fill="currentColor" d="M0 0 6 -13 22 -22 13 -6Z"/>' +
        '<path fill="white" fill-opacity=".64" d="M0 0 6 -13 22 -22Z"/>' +
        '<path stroke="currentColor" stroke-width=".92" d="M0 -61V-45"/>' +
        '</g>';
    }
    if (main) for (let angle=0;angle<360;angle+=5) {
      const length = angle%45===0 ? 4 : angle%15===0 ? 2.5 : 1;
      ticks += '<path transform="rotate('+angle+')" d="M0 -55v'+length+'"/>';
    }
    const orbit = main
      ? '<circle r="55" opacity=".36"/><circle r="46" opacity=".65" stroke-dasharray="27 5 1 3.13"/>' +
        '<g opacity=".92">'+ticks+'</g><path d="M-58 0A58 58 0 0 1 0 -58M58 0A58 58 0 0 1 0 58" opacity=".6"/>' +
        '<circle cx="-58" r="1.4" fill="currentColor"/><circle cx="58" r="1.4" fill="currentColor"/>'
      : '<circle r="52" opacity=".45" stroke-dasharray="51 9 1 21"/>' +
        '<circle r="48" opacity=".46" stroke-dasharray="1 7"/><circle cy="52" r="2.6" fill="currentColor"/>';
    return '<span class="sky-gem" aria-hidden="true"><svg viewBox="-64 -64 128 128" focusable="false">' +
      '<g fill="none" stroke="currentColor" stroke-width="'+(main?'.58':'1.15')+'" class="sky-orbit">'+orbit+'</g>' +
      '<g class="sky-rays" transform="scale('+(main?'.89':satellite?'.71':'.79')+')">'+rays+'</g>' +
      '<circle r="4" fill="#fff"/><path fill="#fff" opacity=".92" d="M0 -30 1 -1 25 0 1 1 0 30 -1 1 -25 0 -1 -1Z"/>' +
      '</svg></span>';
  }

  let menu, map, portrait, lit, undo = [];
  function trimLinks() {
    const width = map.clientWidth, height = map.clientHeight;
    if (!width || !height) return;
    let cutouts = '';
    for (const [id,[x,y]] of Object.entries(portrait ? narrow : wide)) {
      const button = menu.querySelector('#'+id), size = button.firstElementChild.offsetWidth;
      const r = size*(id==='btn-battle' ? .48 : .41);
      cutouts += '<ellipse cx="'+x*10+'" cy="'+y*10+'" rx="'+r*1000/width+'" ry="'+r*1000/height+'"/>';
      const text = button.lastElementChild;
      const top = y*10 + (text.offsetTop-size/2-2)*1000/height;
      cutouts += '<rect data-caption="'+id+'" opacity="'+(lit===button ? 1 : 0)+
        '" x="'+(x*10-(text.offsetWidth/2+4)*1000/width)+'" y="'+top+
        '" width="'+(text.offsetWidth+8)*1000/width+'" height="'+(text.offsetHeight+5)*1000/height+'"/>';
    }
    map.querySelector('mask g').innerHTML = cutouts;
  }
  function placeStars() {
    const compact = getComputedStyle(menu).getPropertyValue('--portrait-map').trim() === '1';
    if (portrait === compact) return trimLinks();
    portrait = compact;
    const positions = compact ? narrow : wide;
    for (const [id,[x,y]] of Object.entries(positions)) {
      const star = menu.querySelector('#'+id);
      star.style.setProperty('--x',x+'%');
      star.style.setProperty('--y',y+'%');
    }
    const links = compact ? portraitRoutes : routes;
    let paths='', points='';
    for (const [i,route] of links.entries()) {
      const line = route.map(item => (positions[item] || item).map(n=>n*10).join(',')).join(' ');
      const delay = [.24,.24,.41,.41,.56,.71,.71,.56][i];
      paths += '<polyline class="sky-link" pathLength="1" style="--draw:'+delay+'s" data-ends="'+route[0]+' '+route.at(-1)+'" points="'+line+'"/>';
      for (const [x,y] of route.slice(1,-1)) {
        points += '<i style="left:'+x+'%;top:'+y+'%"></i>';
      }
    }
    map.innerHTML = '<svg viewBox="0 0 1000 1000" preserveAspectRatio="none" focusable="false">' +
      '<mask id="sky-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1000">' +
      '<rect width="1000" height="1000" fill="white"/><g fill="black"></g></mask>' +
      '<g mask="url(#sky-mask)">'+paths+'</g></svg>'+points;
    trimLinks();
  }
  const redraw = () => { if (menu?.isConnected) placeStars(); };
  const layout = typeof ResizeObserver === 'function' ? new ResizeObserver(redraw) : null;
  if (!layout) window.addEventListener('resize', redraw, { signal });
  // 一次只显出一处文字。文字收起后，连线也要填上原来留给文字的空位。
  function reveal(next) {
    if (lit === next) return;
    lit?.removeAttribute('data-sky-lit');
    lit = next;
    lit?.setAttribute('data-sky-lit','');
    for (const edge of map.querySelectorAll('.sky-link')) {
      edge.classList.toggle('lit',edge.dataset.ends.split(' ').includes(lit?.id));
    }
    for (const gap of map.querySelectorAll('[data-caption]')) {
      gap.setAttribute('opacity',gap.dataset.caption === lit?.id ? '1' : '0');
    }
  }
  const item = el => el?.closest?.('button,.opponent-ai-field,.menu-topline');
  let keyboard = false, touch = false;
  function input(e) {
    keyboard = e.type === 'keydown';
    touch = e.pointerType === 'touch';
    if (!menu) return;
    menu.toggleAttribute('data-keys',keyboard);
    if (keyboard && e.key === 'Escape') reveal(null);
    if (e.type === 'pointerdown' && !item(e.target)) reveal(null);
  }
  function light(e) {
    if (e.pointerType === 'touch') return;
    const target = item(e.target);
    if (e.type === 'pointermove') {
      if (keyboard) input(e);
      reveal(target);
    } else if (e.type === 'pointerout') {
      if (!keyboard && target === lit && item(e.relatedTarget) !== target) reveal(null);
    } else if (keyboard) {
      reveal(e.type === 'focusin' ? target : null);
    }
  }
  // 触屏先点亮名称，再点同一颗星才进入。键盘或辅助工具直接激活原按钮。
  function tap(e) {
    if (!touch || !e.detail) return;
    const target = item(e.target);
    if (!target || target === lit) return;
    e.preventDefault();
    e.stopPropagation();
    reveal(target);
  }
  document.addEventListener('pointerdown',input,{ capture:true, signal });
  document.addEventListener('keydown',input,{ capture:true, signal });
  function decorate(lobby) {
    menu = lobby;
    menu.toggleAttribute('data-keys',keyboard);
    map = document.createElement('div');
    map.className = 'sky-map'; map.setAttribute('aria-hidden','true');
    menu.prepend(map);
    for (const star of menu.querySelectorAll('button')) {
      const text = document.createElement('span');
      text.className = 'sky-name';
      text.append(...star.childNodes);
      if (star.classList.contains('lobby-empty-team')) {
        const original = text.textContent;
        text.textContent = original.replace(/ →$/, '');
        undo.push(() => { text.textContent = original; });
      }
      star.append(text);
      star.insertAdjacentHTML('afterbegin',gem(star.id==='btn-battle',star.id.startsWith('mode-')));
      undo.push(() => {
        star.replaceChildren(...text.childNodes);
        star.style.removeProperty('--x');
        star.style.removeProperty('--y');
      });
    }
    const brand = menu.querySelector('.lobby-brand .roco-mark');
    brand.setAttribute('tabindex','0');
    undo.push(() => brand.removeAttribute('tabindex'));
    const ai = menu.querySelector('#lobby-ai label'), aiText = document.createElement('span');
    aiText.className = 'sky-ai-name';
    aiText.append(...ai.childNodes);
    ai.append(aiText);
    ai.insertAdjacentHTML('afterbegin',gem(false,true));
    undo.push(() => ai.replaceChildren(...aiText.childNodes));
    portrait = null; placeStars();
    // 开场标志收拢到主星。横屏、竖屏和有无队伍时，主星在视口内的高度不同。
    const intro = document.querySelector('#intro-screen.leaving');
    if (intro) {
      const area = map.getBoundingClientRect();
      const fraction = (portrait ? narrow : wide)['btn-battle'][1] / 100;
      intro.style.setProperty('--star-rise', (area.top + area.height * fraction - innerHeight / 2) + 'px');
    }
    layout?.observe(map);
    // 中英文字体分别加载。任意名称宽度改变时，按实际字宽重算连线留白。
    for (const name of menu.querySelectorAll('.sky-name')) layout?.observe(name);
    menu.addEventListener('click',tap,true);
    undo.push(() => menu.removeEventListener('click',tap,true));
    for (const type of ['pointermove','pointerout','focusin','focusout']) {
      menu.addEventListener(type,light);
      undo.push(() => menu.removeEventListener(type,light));
    }
    if (keyboard && menu.contains(document.activeElement)) reveal(item(document.activeElement));
  }
  function sync() {
    const lobby = signal.aborted ? null : app.querySelector('.lobby-shell');
    if (menu === lobby) return;
    if (menu) {
      layout?.disconnect();
      reveal(null);
      for (const revert of undo) revert();
      menu.removeAttribute('data-keys');
      undo = []; map.remove(); map = menu = null;
    }
    if (lobby) decorate(lobby);
  }
  signal.addEventListener('abort', sync);
  return sync;
}
