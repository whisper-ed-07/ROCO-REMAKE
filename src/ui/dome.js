// 观星台主题专属界面：星图入口、星图 RRWIKI 与开场的渐变待机。
// 这些函数只在 preferences.skin === "dome" 时由 navigation.js / wiki.js 调用。

var domeIntroTimer = 0;
var domeWikiView = "map";
var domeWikiLastStar = null;
var domeWikiFocus = null;

function leaveDomeWiki() {
  showScreen('menu');
  var star = document.querySelector('#dome-star-wiki');
  if (star) star.focus();
}

function scheduleDomeIntroIdle(el) {
  clearTimeout(domeIntroTimer);
  domeIntroTimer = setTimeout(function() {
    if (el && el.isConnected && !el.dataset.leaving) el.classList.add("dome-idle");
  }, 2000);
}

// ---------- 观星台主界面：几颗漂浮的星，悬停才显名 ----------
function renderDomeHub(app) {
  app.innerHTML = '<main class="screen active dome-hub">' +
    '<header class="dome-hub-top">' +
      '<div class="lobby-brand">' + logoMarkSvg('Hub') + '<span class="menu-brand-mini">ROCO REMAKE</span></div>' +
      '<div class="dome-hub-meta"><span class="lobby-version">V0.0.1 Omega</span>' +
        '<button class="lobby-settings" id="lobby-settings" type="button">设置</button></div>' +
    '</header>' +
    '<section class="dome-hub-stage" aria-label="观星台入口">' +
      '<div class="dome-hub-dial" aria-hidden="true"></div>' +
      '<h1 class="dome-hub-title screen-title">观星台</h1>' +
      '<p class="dome-hub-hint">把光停在一颗星上</p>' +
      '<div class="dome-hub-stars">' +
        '<button type="button" class="dome-star dome-star-battle" id="dome-star-battle" style="--x:50%;--y:49%;--i:0" aria-label="对战大厅：配置对战模式与对手，进入对战">' +
          '<span class="dome-star-glow" aria-hidden="true"></span>' +
          '<span class="dome-star-label"><strong>对战大厅</strong><span>选择模式与对手，整队出发</span></span>' +
        '</button>' +
        '<button type="button" class="dome-star dome-star-pets" id="dome-star-pets" style="--x:22%;--y:72%;--i:1" aria-label="宠物管理：查看数值、血脉与技能">' +
          '<span class="dome-star-glow" aria-hidden="true"></span>' +
          '<span class="dome-star-label"><strong>宠物管理</strong><span>查看数值、血脉与技能</span></span>' +
        '</button>' +
        '<button type="button" class="dome-star dome-star-wiki" id="dome-star-wiki" style="--x:78%;--y:72%;--i:2" aria-label="RRWIKI：以星图为目录的百科">' +
          '<span class="dome-star-glow" aria-hidden="true"></span>' +
          '<span class="dome-star-label"><strong>RRWIKI</strong><span>每一颗星，都是一个词条</span></span>' +
        '</button>' +
      '</div>' +
    '</section>' +
  '</main>';

  app.querySelector('#dome-star-battle').addEventListener('click', function() { showScreen('dome-hall'); });
  app.querySelector('#dome-star-pets').addEventListener('click', function() { showScreen('pets'); });
  app.querySelector('#dome-star-wiki').addEventListener('click', function() { openWiki(); });
  app.querySelector('#lobby-settings').addEventListener('click', function() {
    settingsOrigin = "menu"; settingsScrollY = window.scrollY || 0; showScreen("settings");
  });
}

// ---------- 星图 RRWIKI ----------
var DOME_WIKI_CLUSTERS = {
  pets:     { cx: 270, cy: 252, step: 26, color: "#9fe8ff" },
  weather:  { cx: 735, cy: 235, step: 27, color: "#b8a4ff" },
  statuses: { cx: 190, cy: 445, step: 28, color: "#ffb3c8" },
  stages:   { cx: 515, cy: 415, step: 30, color: "#f2d391" },
  basics:   { cx: 505, cy: 120, step: 30, color: "#9ff0c8" },
  battle:   { cx: 780, cy: 455, step: 30, color: "#ffc78f" }
};

function domeWikiChartPoints(groups) {
  var points = [];
  groups.forEach(function(group, gi) {
    var cluster = DOME_WIKI_CLUSTERS[group.id] || { cx: 500, cy: 280, step: 26, color: "#9fe8ff" };
    var placed = [];
    group.entries.forEach(function(entry, i) {
      var k = i, x = cluster.cx, y = cluster.cy, guard = 0;
      do {
        var radius = cluster.step * Math.sqrt(k);
        var angle = k * 2.399963229728653 + gi * 1.7;
        x = cluster.cx + Math.cos(angle) * radius * 1.06;
        y = cluster.cy + Math.sin(angle) * radius * 0.78;
        k++; guard++;
      } while (guard < 400 && (points.some(function(p) { return Math.hypot(p.x - x, p.y - y) < 21; }) || x < 22 || x > 978 || y < 20 || y > 540));
      x = Math.max(22, Math.min(978, x));
      y = Math.max(20, Math.min(540, y));
      var point = { x: x, y: y };
      points.push(point);
      placed.push(point);
    });
    group.points = placed;
    group.color = cluster.color;
  });
  return points;
}

function domeWikiGroupOf(articleId) {
  return WIKI_GROUPS.find(function(group) {
    return group.articles.some(function(article) { return article.id === articleId; });
  }) || null;
}

function renderDomeWiki(app) {
  if (domeWikiView === "article") { renderDomeWikiArticle(app); return; }
  renderDomeWikiMap(app);
}

function domeWikiPetOwnership() {
  var map = {};
  WIKI_PET_DIRECTORY.forEach(function(node) {
    (function walk(n) {
      if (n.articleId) map[n.articleId] = node.label;
      (n.children || []).forEach(walk);
    })(node);
  });
  return map;
}

function domeWikiStarButton(entry, group, point, index, classes, owner) {
  var name = escapeHtml(entry.title) + (owner ? '<span class="wiki-star-owner">' + escapeHtml(owner) + '</span>' : '');
  var label = owner ? entry.title + ' · ' + owner : entry.title;
  return '<button type="button" class="wiki-star' + (classes ? ' ' + classes : '') + '" data-wiki-star="' + uiAttr(entry.id) + '" ' +
    'style="--x:' + (point.x / 10).toFixed(2) + '%;--y:' + (point.y / 560 * 100).toFixed(2) + '%;--c:' + group.color + ';--i:' + index + '" ' +
    'aria-label="' + uiAttr(label + '（' + group.title + '）') + '"><span class="wiki-star-name">' + name + '</span></button>';
}

function renderDomeWikiMap(app) {
  var loaded = loadWikiArticles();
  var byId = new Map(loaded.map(function(article) { return [article.id, article]; }));
  var groups = WIKI_GROUPS.map(function(group) {
    return {
      id: group.id,
      title: group.title,
      entries: group.articles.map(function(article) { return byId.get(article.id); }).filter(Boolean)
    };
  }).filter(function(group) { return group.entries.length; });
  if (domeWikiFocus) {
    var focused = groups.find(function(group) { return group.id === domeWikiFocus; });
    if (focused) { renderDomeWikiFocus(app, groups, focused, byId); return; }
    domeWikiFocus = null;
  }
  var ownership = domeWikiPetOwnership();
  var points = domeWikiChartPoints(groups);
  var total = groups.reduce(function(sum, group) { return sum + group.entries.length; }, 0);

  var lines = groups.map(function(group) {
    if (group.points.length < 2) return '';
    return '<polyline fill="none" stroke="' + group.color + '" stroke-opacity=".28" stroke-width=".7" points="' +
      group.points.map(function(p) { return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ') + '"/>';
  }).join('');

  var labels = groups.map(function(group) {
    var xs = group.points.map(function(p) { return p.x; });
    var ys = group.points.map(function(p) { return p.y; });
    var lx = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2;
    var ly = Math.min.apply(null, ys) - 17;
    return '<button type="button" class="dome-wiki-cluster" data-wiki-cluster="' + group.id + '" ' +
      'style="--x:' + (lx / 10).toFixed(2) + '%;--y:' + (ly / 560 * 100).toFixed(2) + '%;--c:' + group.color + '" ' +
      'aria-label="飞近' + uiAttr(group.title) + '星座，' + group.entries.length + '颗星">' +
      escapeHtml(group.title) + '<span>' + group.entries.length + '</span></button>';
  }).join('');

  var stars = '';
  groups.forEach(function(group) {
    group.entries.forEach(function(entry, i) {
      var point = group.points[i];
      var isPet = group.id === 'pets' && entry.id.indexOf('pet-profile-') === 0;
      var owner = ownership[entry.id] || null;
      var classes = isPet ? 'wiki-star--pet' : (owner ? 'wiki-star--satellite' : '');
      stars += domeWikiStarButton(entry, group, point, i, classes, owner && !isPet ? owner : null);
    });
  });

  app.innerHTML = '<main class="screen active dome-wiki-screen">' +
    '<header class="dome-wiki-head">' +
      '<button class="back-btn" id="wiki-back" type="button" aria-label="返回观星台">←</button>' +
      '<div class="dome-wiki-heading"><span class="dome-wiki-kicker">RRWIKI · 星图</span><h1 class="screen-title">星图百科</h1></div>' +
      '<p class="dome-wiki-tip">点一座星座飞近 · 悬停星光读出词条</p>' +
    '</header>' +
    '<div class="dome-wiki-chart" id="dome-wiki-chart">' +
      '<div class="dome-wiki-dial" aria-hidden="true"></div>' +
      '<svg class="dome-wiki-links" viewBox="0 0 1000 560" preserveAspectRatio="none" aria-hidden="true">' + lines + '</svg>' +
      labels + stars +
    '</div>' +
    '<footer class="dome-wiki-foot"><span>' + groups.length + ' 座星座 · ' + total + ' 颗星</span>' +
      '<span>每颗星都是一个词条 · 大星是宠物，小星是它的血脉与技能</span></footer>' +
  '</main>';

  app.querySelector('#wiki-back').addEventListener('click', leaveDomeWiki);
  app.querySelectorAll('.dome-wiki-cluster[data-wiki-cluster]').forEach(function(cluster) {
    cluster.addEventListener('click', function() {
      domeWikiFocus = cluster.dataset.wikiCluster;
      showScreen('wiki');
      window.scrollTo(0, 0);
    });
  });
  app.querySelectorAll('[data-wiki-star]').forEach(function(star) {
    star.addEventListener('click', function() {
      domeWikiView = "article";
      wikiArticleId = star.dataset.wikiStar;
      domeWikiLastStar = wikiArticleId;
      showScreen('wiki');
      window.scrollTo(0, 0);
    });
  });
  var screen = app.querySelector('.dome-wiki-screen');
  screen.addEventListener('keydown', function(event) {
    if (event.key === 'Escape' && !event.defaultPrevented) { event.preventDefault(); leaveDomeWiki(); }
  });
}

function renderDomeWikiFocus(app, groups, group, byId) {
  var isPets = group.id === "pets";
  domeWikiChartPoints(groups);
  var lines = '', stars = '', index = 0;

  if (isPets) {
    var centers = [[250, 150], [750, 150], [250, 420], [750, 420]];
    WIKI_PET_DIRECTORY.forEach(function(node, fi) {
      var ids = [];
      (function walk(n) { if (n.articleId) ids.push(n.articleId); (n.children || []).forEach(walk); })(node);
      var main = byId.get(ids[0]);
      if (!main) return;
      var center = centers[fi % centers.length];
      stars += domeWikiStarButton(main, group, { x: center[0], y: center[1] }, index++, 'wiki-star--pet', null);
      var satellites = ids.slice(1);
      satellites.forEach(function(id, si) {
        var entry = byId.get(id);
        if (!entry) return;
        var angle = (-90 + si * (360 / satellites.length)) * Math.PI / 180;
        var x = center[0] + Math.cos(angle) * 128;
        var y = center[1] + Math.sin(angle) * 96;
        var cls = 'wiki-star--satellite' + (id.indexOf('pet-bloodline-') === 0 ? ' wiki-star--bloodline' : '');
        stars += domeWikiStarButton(entry, group, { x: x, y: y }, index++, cls, node.label);
        lines += '<line x1="' + center[0] + '" y1="' + center[1] + '" x2="' + x.toFixed(1) + '" y2="' + y.toFixed(1) +
          '" stroke="' + group.color + '" stroke-opacity=".26" stroke-width=".7"/>';
      });
    });
  } else {
    var cluster = DOME_WIKI_CLUSTERS[group.id] || { cx: 500, cy: 280 };
    var scale = 2;
    var scaled = group.points.map(function(p) { return { x: 500 + (p.x - cluster.cx) * scale, y: 280 + (p.y - cluster.cy) * scale }; });
    lines = '<polyline fill="none" stroke="' + group.color + '" stroke-opacity=".3" stroke-width=".7" points="' +
      scaled.map(function(p) { return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ') + '"/>';
    group.entries.forEach(function(entry, i) {
      stars += domeWikiStarButton(entry, group, scaled[i], i, '', null);
    });
  }

  var chips = '<nav class="dome-wiki-chips" aria-label="切换星座">' +
    '<button type="button" class="dome-wiki-chip" id="dome-wiki-all">全图</button>' +
    groups.map(function(g) {
      return '<button type="button" class="dome-wiki-chip" data-wiki-cluster="' + g.id + '" aria-pressed="' + (g.id === group.id) + '">' +
        escapeHtml(g.title) + '</button>';
    }).join('') + '</nav>';
  var tip = isPets ? '大星是宠物 · 小星是它的血脉与技能' : '悬停星光读出词条 · 点亮它进入正文';

  app.innerHTML = '<main class="screen active dome-wiki-screen dome-wiki-screen--focus">' +
    '<header class="dome-wiki-head">' +
      '<button class="back-btn" id="wiki-back" type="button" aria-label="返回全图">←</button>' +
      '<div class="dome-wiki-heading"><span class="dome-wiki-kicker">RRWIKI · 星图</span><h1 class="screen-title">' + escapeHtml(group.title) + '</h1></div>' +
      '<p class="dome-wiki-tip">' + tip + '</p>' +
    '</header>' + chips +
    '<div class="dome-wiki-chart dome-wiki-chart--focus" id="dome-wiki-chart">' +
      '<div class="dome-wiki-dial" aria-hidden="true"></div>' +
      '<svg class="dome-wiki-links" viewBox="0 0 1000 560" preserveAspectRatio="none" aria-hidden="true">' + lines + '</svg>' +
      stars +
    '</div>' +
    '<footer class="dome-wiki-foot"><span>' + escapeHtml(group.title) + ' · ' + group.entries.length + ' 颗星</span>' +
      '<span>点亮星星进入词条</span></footer>' +
  '</main>';

  function backToAll() {
    domeWikiFocus = null;
    showScreen('wiki');
    window.scrollTo(0, 0);
  }
  app.querySelector('#wiki-back').addEventListener('click', backToAll);
  app.querySelector('#dome-wiki-all').addEventListener('click', backToAll);
  app.querySelectorAll('.dome-wiki-chip[data-wiki-cluster]').forEach(function(chip) {
    chip.addEventListener('click', function() {
      domeWikiFocus = chip.dataset.wikiCluster;
      showScreen('wiki');
      window.scrollTo(0, 0);
    });
  });
  app.querySelectorAll('[data-wiki-star]').forEach(function(star) {
    star.addEventListener('click', function() {
      domeWikiView = "article";
      wikiArticleId = star.dataset.wikiStar;
      domeWikiLastStar = wikiArticleId;
      showScreen('wiki');
      window.scrollTo(0, 0);
    });
  });
  var screen = app.querySelector('.dome-wiki-screen');
  screen.addEventListener('keydown', function(event) {
    if (event.key === 'Escape' && !event.defaultPrevented) { event.preventDefault(); backToAll(); }
  });
}

function renderDomeWikiArticle(app) {
  var loaded = loadWikiArticles();
  var entry = loaded.find(function(article) { return article.id === wikiArticleId; }) || loaded[0];
  if (!entry) return;
  var group = domeWikiGroupOf(entry.id);
  var edit = menuMode === "developer" ? '<button type="button" class="btn btn-secondary" id="wiki-edit">编辑条目</button>' : '';
  app.innerHTML = '<main class="screen active dome-wiki-article-screen">' +
    '<header class="dome-wiki-article-head">' +
      '<button class="back-btn" id="dome-wiki-back-map" type="button" aria-label="返回星图">←</button>' +
      '<div class="dome-wiki-heading"><span class="dome-wiki-kicker">RRWIKI · ' + escapeHtml(group ? group.title : '星图') + '</span>' +
        '<h1 class="screen-title">' + escapeHtml(entry.title) + '</h1></div>' +
      '<p class="dome-wiki-tip">' + (group ? escapeHtml(group.title) : '') + '</p>' +
    '</header>' +
    '<article class="wiki-article" id="wiki-article" aria-labelledby="wiki-article-title">' +
      '<p class="wiki-breadcrumb">' + escapeHtml(group ? group.title : 'RRWIKI') + ' › ' + escapeHtml(entry.title) + '</p>' +
      '<div class="wiki-article-header"><h1 id="wiki-article-title" tabindex="-1">' + escapeHtml(entry.title) + '</h1>' + edit + '</div>' +
      '<p id="wiki-save-status" role="status"></p>' +
      '<p class="wiki-summary">' + escapeHtml(entry.summary) + '</p>' +
      '<div class="wiki-body" id="wiki-body"></div>' +
      '<button type="button" class="btn btn-secondary dome-wiki-back-map" id="dome-wiki-back-map-2">返回星图</button>' +
    '</article></main>';

  var body = app.querySelector('#wiki-body');
  entry.sections.forEach(function(section) {
    var sectionNode = document.createElement('section');
    var title = document.createElement('h2');
    title.textContent = section.title;
    sectionNode.append(title);
    section.paragraphs.forEach(function(text) {
      var paragraph = document.createElement('p');
      appendWikiParagraphText(paragraph, text, entry);
      sectionNode.append(paragraph);
    });
    body.append(sectionNode);
  });

  function backToMap() {
    domeWikiView = "map";
    showScreen('wiki');
    window.scrollTo(0, 0);
    var last = domeWikiLastStar && app.querySelector('[data-wiki-star="' + domeWikiLastStar + '"]');
    if (last) last.focus({ preventScroll: true });
  }
  app.querySelector('#dome-wiki-back-map').addEventListener('click', backToMap);
  app.querySelector('#dome-wiki-back-map-2').addEventListener('click', backToMap);
  body.addEventListener('click', function(event) {
    var link = event.target.closest('[data-wiki-link]');
    if (!link) return;
    var target = loaded.find(function(article) { return article.id === link.dataset.wikiLink; });
    if (!target) return;
    wikiArticleId = target.id;
    domeWikiLastStar = target.id;
    domeWikiView = "article";
    showScreen('wiki');
    window.scrollTo(0, 0);
  });
  app.querySelector('#wiki-edit')?.addEventListener('click', function() {
    openWikiEditor(entry, function(saved) {
      wikiArticleId = saved.id;
      domeWikiView = "article";
      showScreen('wiki');
      window.scrollTo(0, 0);
    });
  });
  app.querySelector('.dome-wiki-article-screen').addEventListener('keydown', function(event) {
    if (event.key === 'Escape' && !event.defaultPrevented) backToMap();
  });
}