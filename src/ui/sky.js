// 星空只在选用时创建。切走时一并释放画布、动画、输入监听和星图。
var starTheme = null;
// 同一页面只计算一次约 3 MiB 的远景像素，切回星空时无需重算噪声。
let starNebula = null;
function setStarTheme(enabled) {
  if (!enabled) {
    starTheme?.stop();
    starTheme = null;
    return;
  }
  if (starTheme || typeof AbortController === 'undefined') return;
  const lifetime = new AbortController();
  const sky = createStarSky(lifetime.signal);
  const menu = createConstellation(lifetime.signal);
  starTheme = {
    sync() { sky(); menu(); },
    stop() { lifetime.abort(); }
  };
  // 启动时由 showScreen 在开场节点就绪后首次绘制。
  if (document.querySelector('#intro-screen, #app .screen')) starTheme.sync();
}

// 背景绘制与战斗时钟独立。远景云气只采样一次，近景星光随时间流动。
function createStarSky(signal) {
  const root = document.documentElement;
  const app = document.getElementById('app');
  const TAU = 2 * Math.PI;
  const clamp = x => Math.min(1, Math.max(0, x));
  const gaussian = x => Math.exp(-x * x);
  const smooth = x => x * x * (3 - 2 * x);
  function random(seed) {
    return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  }
  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  // 以分形噪声扭曲星带，分别为气体、尘埃暗带和银心的细颗粒取样。
  function turbulence(rand) {
    const samples = Float32Array.from({ length:65536 }, () => rand() * 2 - 1);
    function noise(x, y) {
      const ix = Math.floor(x), iy = Math.floor(y);
      const u = smooth(x - ix), v = smooth(y - iy);
      const x0 = ix & 255, x1 = (ix + 1) & 255, y0 = (iy & 255) << 8, y1 = ((iy + 1) & 255) << 8;
      return ((1-u)*samples[y0+x0] + u*samples[y0+x1]) * (1-v) +
        ((1-u)*samples[y1+x0] + u*samples[y1+x1]) * v;
    }
    const field = new Float32Array(512 * 512);
    for (let i = 0; i < field.length; i++) {
      let x = (i & 511) / 42, y = (i >> 9) / 42, sum = 0;
      for (let a = .68; a > .028; a *= .62) {
        sum += a * noise(x, y);
        const next = x * 1.64 - y * 1.23 + 29;
        y = 1.23 * x + 1.64 * y + 6;
        x = next;
      }
      field[i] = sum;
    }
    // 镜像寻址，插值后避免低频云气出现方块边缘。
    const fold = v => 511 - Math.abs(511 - Math.abs(v) % 1022);
    return (x,y) => {
      const fx=fold(x), fy=fold(y), ix=fx|0, iy=fy|0;
      const a=fx-ix, b=fy-iy, start=iy*512+ix;
      const right=+(ix<511), below=iy<511 ? 512 : 0;
      return (field[start]*(1-a) + field[start+right]*a) * (1-b) +
        (field[start+below]*(1-a) + field[start+below+right]*a) * b;
    };
  }

  function nebula() {
    const rand = random(139270), noise = turbulence(rand);
    const w = 1056, h = 736, frame = new ImageData(w,h);
    const pixels = frame.data;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = i / w - .5, y = j / h - .5;
      const u = x - y * .28;
      const v = y + x * .69 + .045 * Math.sin(8*x-.8) - .018 * Math.sin(15*x+1.4);
      const bx = 200 + 349*u + 103*v, by = 240 + 456*v - 91*u;
      const cloud = noise(bx, by);
      const wisps = noise(365 - by + cloud*28, bx*1.4 - 90);
      const lace = noise(i + 92*cloud - 310, j + 36*wisps + 132);
      const dust = noise(420 - u*580 + cloud*38, 720*v + 169 + 56*wisps);
      const z = v + cloud*.074 + wisps*.036 + lace*.015;
      const grain = rand() - .5;
      const shape = clamp(.52 + cloud*.52 + wisps*.42 + lace*.31 + grain*.16);
      const halo = gaussian(z * 3.6) * (.56 + .52*shape);
      const light = gaussian((z+.014) * 9) * (.16 + 1.2*shape*shape);
      const ribbon = gaussian((z + .005 + dust*.038) * 19) * (.24 + .92*shape);
      const lane = gaussian((v + .001 - dust*.041 + wisps*.03 + lace*.013) * 26);
      const absorb = 1 - lane * clamp(.53 - dust*.64 + .14*lace);
      const cluster = gaussian((u-.32)*6.4) + .69 * gaussian((u+.31)*7);
      const center = .33 + .67 * (1 - gaussian(x*5.7) * gaussian(y*5));
      const blue = halo * (.7 + .45*wisps) * absorb * center;
      const ice = (light * 1.1 + ribbon*.5) * absorb * center * (.34 + .92*cluster);
      const rose = gaussian((z-.066+cloud*.046)*11) * shape * (.2 + .89*cluster) * absorb * center;
      const sun = ribbon * (.16 + .84*cluster) * clamp(.12 + .66*wisps + .52*lace + grain*.35) * absorb;
      const violet = (gaussian((v-.23+cloud*.07)*7) + .52*gaussian((v+.19+wisps*.03)*9)) * shape;
      const edge = clamp(1.23-.94*x*x-1.1*y*y);
      const offset = (j*w+i)*4;
      const base = 4 + grain*(2 + 12*ice);
      pixels[offset]   = base + edge * (7*blue + 39*ice + 72*rose + 184*sun + 28*violet);
      pixels[offset+1] = base + edge * (6 + 23*blue + 61*ice + 27*rose + 114*sun + 11*violet);
      pixels[offset+2] = base + edge * (19 + 55*blue + 86*ice + 24*rose + 56*sun + 51*violet);
      pixels[offset+3] = 255;
    }
    return frame;
  }

  // 小型光晕预先绘制，避免每颗星每帧创建渐变。
  const hues = ['176,207,255', '226,236,255', '255,224,180', '190,176,255'];
  function flare(color, rays) {
    const c = canvas(96,96), ctx = c.getContext('2d');
    const gradient = ctx.createRadialGradient(48,48,0,48,48,48);
    for (const [stop, a] of [[0,1],[.045,.96],[.09,.46],[.2,.16],[.42,.052],[1,0]]) {
      gradient.addColorStop(stop, 'rgba('+color+','+a+')');
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(0,0,96,96);
    ctx.translate(48,48);
    if (rays) for (let i=0;i<4;i++) {
      ctx.beginPath();
      ctx.moveTo(-2.3,0); ctx.quadraticCurveTo(-.7,-6,0,i%2 ? -32 : -45);
      ctx.quadraticCurveTo(.7,-6,2.3,0);
      ctx.fillStyle = 'rgba('+color+',.88)'; ctx.fill();
      ctx.rotate(Math.PI/2);
    }
    ctx.fillStyle = '#fffef8'; ctx.beginPath(); ctx.arc(0,0,3.15,0,TAU); ctx.fill();
    return c;
  }

  let host, mist, dots, lights, ctx, sprites, dustMap;
  let w, h, stars, frame = 0, last = 0, t = 0, active = false, portrait = false;
  let aimX = 0, aimY = 0, px = 0, py = 0;
  // 借用天空已有的绘制时钟，静置时只切换一次标记。待机不会切换页面。
  const idleDelay = 3000;
  let idleAt = Infinity;
  function wake() {
    idleAt = performance.now() + idleDelay;
    root.removeAttribute('data-sky-idle');
  }
  // 沿原来的两条 R 笔画取样。每档亮度只画一条点状路径，待机时不用逐帧计算。
  function dustMark(mark) {
    if (!mark || mark.querySelector('.rr-grain')) return;
    const rand = random(68132);
    const grain = document.createElementNS(mark.namespaceURI,'g');
    grain.classList.add('rr-grain');
    grain.setAttribute('aria-hidden','true');
    for (const line of mark.querySelectorAll('.r-front path,.r-back path')) {
      const length = line.getTotalLength();
      const group = document.createElementNS(mark.namespaceURI,'g');
      group.setAttribute('transform',line.parentNode.getAttribute('transform'));
      for (const [count, width, alpha] of [[320,.53,.54],[70,.94,.82],[9,1.36,1]]) {
        let points = '';
        for (let i=0;i<count;i++) {
          const point = line.getPointAtLength(rand()*length);
          const r = rand()*9, angle = rand()*TAU;
          const x = point.x + r*Math.cos(angle), y = point.y + r*Math.sin(angle);
          points += 'M'+x.toFixed(2)+' '+y.toFixed(2)+'h.01';
        }
        group.insertAdjacentHTML('beforeend','<path opacity="'+alpha+'" stroke-width="'+width+'" d="'+points+'"/>');
      }
      grain.append(group);
    }
    mark.append(grain);
  }
  function mount() {
    host = document.createElement('div');
    host.className = 'rr-sky';
    host.setAttribute('aria-hidden','true');
    document.body.insertBefore(host, app);
    lights = canvas(1,1);
    ctx = lights.getContext('2d');
    if (!ctx) return; // 无法使用画布时保留夜色底图和可操作的星图。
    starNebula ??= nebula();
    mist = canvas(starNebula.width, starNebula.height);
    mist.getContext('2d').putImageData(starNebula,0,0);
    dustMap = starNebula.data;
    dots = canvas(1,1);
    host.append(mist, dots, lights);
    sprites = [false,true].map(lines => hues.map(color => flare(color,lines)));
  }
  function resize() {
    w = Math.max(1, innerWidth); h = Math.max(1, innerHeight);
    const ratio = Math.min(2, devicePixelRatio || 1, Math.sqrt(3200000 / (w*h)));
    lights.width = Math.ceil(w*ratio); lights.height = Math.ceil(h*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    portrait = w < h;
    const farW=(portrait?h:w)*1.14, farH=(portrait?w:h)*1.14;
    host.classList.toggle('sky-portrait',portrait);
    dots.width = Math.ceil(farW*ratio); dots.height = Math.ceil(farH*ratio);
    const back = dots.getContext('2d'), rand = random(29067);
    back.setTransform(ratio,0,0,ratio,0,0);
    const count = Math.min(76000, 42500 * Math.pow(w*h / 1100000,.78));
    for (let i=0;i<count;i++) {
      const u=rand(), v=rand();
      const at = ((v * mist.height | 0) * mist.width + (u * mist.width | 0)) * 4;
      const energy = clamp((dustMap[at+2]-30) / 135);
      if (rand() > .135 + energy * energy) continue;
      const color = hues[rand()*hues.length|0], size=.41 + Math.pow(rand(),6)*1.07;
      back.fillStyle = 'rgb('+ color +')';
      back.globalAlpha = Math.min(1,(.22 + rand()*.78)*(.71+energy*.68));
      back.fillRect(u*farW, v*farH, size, size);
    }
    stars = Array.from({length:Math.min(760,Math.round(138 + w*h/3200))},(_,i) => {
      const close = rand() ** 3;
      return { x:rand(),y:rand(), hue:rand()*4|0, size: (5 + 17*close)*(i%15===0 ? 1.53 : 1),
        sparkle:i%15===0, speed:1.45+close*6.6, phase:rand()*TAU,rate:rand()*1.85+.55 };
    });
  }
  function meteor(age, n) {
    if (age < 0 || age > 1) return;
    const x = w * (.26 + .64 * ((n*.381966+.49)%1)) - age * w*.24;
    const y = h * (.04 + .36 * ((n*.732+.16)%1)) + age * h*.27;
    const len = Math.min(164,w*.23) * Math.sin(age*Math.PI);
    ctx.save(); ctx.translate(x,y); ctx.rotate(-Math.atan2(h*.27,w*.24));
    ctx.globalAlpha = Math.sin(age*Math.PI)**1.2;
    const line = ctx.createLinearGradient(0,0,len,0);
    line.addColorStop(0,'#fffbea'); line.addColorStop(.22,'#b8d8fbd1'); line.addColorStop(1,'#aacdff00');
    ctx.fillStyle = line;
    ctx.beginPath(); ctx.moveTo(0,-.8); ctx.lineTo(len,0); ctx.lineTo(0,.8); ctx.fill();
    ctx.drawImage(sprites[0][1], -14,-14,28,28);
    ctx.restore();
  }
  function paint() {
    px += (aimX-px)*.054; py += (aimY-py)*.054;
    const drift = Math.sin(t*.029)*(portrait ? -1 : 1);
    const u=portrait ? py : px, v=portrait ? px : py;
    mist.style.transform = 'translate3d('+(drift*1.9+u*.25)+'%,'+(-drift*1.1+v*.3)+'%,0)';
    dots.style.transform = 'translate3d('+(drift*3.65+u*.58)+'%,'+(-drift*2.2+v*.62)+'%,0)';
    ctx.clearRect(0,0,w,h);
    ctx.globalCompositeOperation = 'lighter';
    for (const star of stars) {
      const x = ((star.x + (t*star.speed + px*star.speed*1.8)/(w+48))%1+1)%1*(w+48)-24;
      const y = ((star.y + (-t*.47*star.speed + py*star.speed*1.4)/(h+48))%1+1)%1*(h+48)-24;
      const glow = Math.sin(t*star.rate+star.phase);
      ctx.globalAlpha = .74 + glow*.25;
      const d = star.size * (1 + .12*glow);
      ctx.drawImage(sprites[+star.sparkle][star.hue],x-d/2,y-d/2,d,d);
    }
    if (active) meteor(((t+9.2)%13.6)/1.36,Math.floor((t+9.2)/13.6));
    ctx.globalAlpha = 1;
  }
  function tick(now) {
    if (now-last >= 31) {
      if (now >= idleAt) {
        idleAt = Infinity;
        root.setAttribute('data-sky-idle','');
      }
      t += Math.min(.08,(now-last)/1000); last=now;
      paint();
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (!host) mount();
    const lobby = gameState.screen === 'intro' || gameState.screen === 'menu';
    const quiet = ['team','opponent','battle','settings','pets','skillswap','wiki'].includes(gameState.screen);
    const motion = !document.hidden && root.dataset.reducedMotion !== 'true';
    // 内页复用原画布，只缓移已绘制的星层，不开启逐帧重绘。
    host.classList.toggle('sky-dim', !lobby && !quiet);
    host.classList.toggle('sky-quiet', quiet);
    host.classList.toggle('sky-drift', quiet && motion);
    if (!ctx) return;
    if (w !== innerWidth || h !== innerHeight) resize();
    active = motion && lobby;
    if (active && gameState.screen === 'intro') dustMark(document.querySelector('#intro-screen .roco-mark'));
    if (!active) aimX=aimY=px=py=0;
    paint();
    wake();
    if (active) { last=performance.now(); frame=requestAnimationFrame(tick); }
  }
  window.addEventListener('pointermove', e=>{
    if (!active) return;
    wake();
    if (e.pointerType !== 'mouse') return;
    aimX=.5-e.clientX/w; aimY=.5-e.clientY/h;
  },{ passive:true, signal });
  for (const type of ['pointerdown','keydown','wheel']) {
    window.addEventListener(type, () => { if (active) wake(); }, { passive:true, capture:true, signal });
  }
  let resizeTask;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTask);
    resizeTask = setTimeout(sync,100);
  }, { signal });
  document.addEventListener('visibilitychange',sync,{ signal });
  signal.addEventListener('abort', () => {
    clearTimeout(resizeTask);
    if (frame) cancelAnimationFrame(frame);
    host?.remove();
    root.removeAttribute('data-sky-idle');
    document.querySelector('#intro-screen .rr-grain')?.remove();
    document.getElementById('intro-screen')?.style.removeProperty('--star-rise');
  });
  return sync;
}
