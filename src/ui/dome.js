// 观星台主题专属界面：星图入口、星图 RRWIKI 与开场的渐变待机。
// 这些函数只在 preferences.skin === "dome" 时由 navigation.js / wiki.js 调用。

var domeIntroTimer = 0;
var domeWikiView = "map";
var domeWikiLastStar = null;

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
      '<div class="dome-hub-meta"><span class="lobby-version">V0.0.1-Beta</span>' +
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
    return '<div class="dome-wiki-label" style="--x:' + (lx / 10).toFixed(2) + '%;--y:' + (ly / 560 * 100).toFixed(2) + '%;--c:' + group.color + '">' +
      escapeHtml(group.title) + '<span>' + group.entries.length + '</span></div>';
  }).join('');

  var stars = '';
  groups.forEach(function(group) {
    group.entries.forEach(function(entry, i) {
      var point = group.points[i];
      stars += '<button type="button" class="wiki-star" data-wiki-star="' + uiAttr(entry.id) + '" ' +
        'style="--x:' + (point.x / 10).toFixed(2) + '%;--y:' + (point.y / 560 * 100).toFixed(2) + '%;--c:' + group.color + ';--i:' + i + '" ' +
        'aria-label="' + uiAttr(entry.title) + '（' + uiAttr(group.title) + '）"><span class="wiki-star-name">' + escapeHtml(entry.title) + '</span></button>';
    });
  });

  app.innerHTML = '<main class="screen active dome-wiki-screen">' +
    '<header class="dome-wiki-head">' +
      '<button class="back-btn" id="wiki-back" type="button" aria-label="返回观星台">←</button>' +
      '<div class="dome-wiki-heading"><span class="dome-wiki-kicker">RRWIKI · 星图</span><h1 class="screen-title">星图百科</h1></div>' +
      '<p class="dome-wiki-tip">悬停星光读出词条 · 点亮它进入正文</p>' +
    '</header>' +
    '<div class="dome-wiki-chart" id="dome-wiki-chart">' +
      '<div class="dome-wiki-dial" aria-hidden="true"></div>' +
      '<svg class="dome-wiki-links" viewBox="0 0 1000 560" preserveAspectRatio="none" aria-hidden="true">' + lines + '</svg>' +
      labels + stars +
    '</div>' +
    '<footer class="dome-wiki-foot"><span>' + groups.length + ' 座星座 · ' + total + ' 颗星</span>' +
      '<span>每颗星都是一个词条</span></footer>' +
  '</main>';

  app.querySelector('#wiki-back').addEventListener('click', leaveDomeWiki);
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