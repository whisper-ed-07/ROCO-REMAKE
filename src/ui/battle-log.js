// ---------- HELPERS ----------
function $(sel) { return document.querySelector(sel); }
// 文本高亮：把关键词变成标签，数字加粗
function decorateMessage(text) {
  return escapeHtml(text)
    .replace(/命中要害/g, '<i class="tag crit">暴击</i>')
    .replace(/效果拔群/g, '<i class="tag super">克制</i>')
    .replace(/效果不佳/g, '<i class="tag weak">抵抗</i>')
    .replace(/没有效果/g, '<i class="tag immune">免疫</i>')
    .replace(/(\d+)\s*点(伤害|精力)/g, '<b class="n">$1</b> 点$2');
}

function visibleBattleLogEnd() {
  return battlePlayback?.visible?.logEnd ?? gameState.messages.length;
}

function renderDeveloperBattleLog(list, end) {
  const messages = gameState.messages;
  if (list.logSource !== messages || list.logCount > end) {
    list.innerHTML = "";
    list.logSource = messages;
    list.logCount = 0;
  }
  let out = "";
  const types = ["action", "damage", "heal", "status", "system", "turn"];
  for (let i = list.logCount; i < end; i++) {
    const raw = messages[i];
    const text = typeof raw === "string" ? raw : raw.text;
    const logType = raw.type || classifyMessage(text);
    const type = types.includes(logType) ? logType : "system";
    const side = raw.side === "player" ? '<span class="msg-side player">我</span>' :
      raw.side === "ai" ? '<span class="msg-side ai">敌</span>' : '<span class="msg-side"></span>';
    out += '<div class="msg ' + type + '"><span class="developer-log-index" aria-hidden="true">' +
      (i + 1) + '</span>' + side + '<span class="msg-text">' + escapeHtml(text) + '</span></div>';
  }
  if (out) {
    list.insertAdjacentHTML("beforeend", out);
    list.logCount = end;
  }
  const count = document.querySelector("#developer-log-count");
  if (count) count.textContent = "完整日志 · " + end + " 条";
}

function renderBattleLog() {
  var msgs = document.querySelector("#battle-messages");
  if (!msgs) return;
  var jump = document.querySelector("#log-jump");
  var atBottom = msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 40;
  const follow = atBottom && preferences.logFollow !== "off";
  var prevTop = msgs.scrollTop;
  const end = visibleBattleLogEnd();
  if (isDeveloperBattle()) {
    renderDeveloperBattleLog(msgs, end);
    msgs.scrollTop = follow ? msgs.scrollHeight : prevTop;
    if (jump) jump.hidden = msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 40;
    return;
  }
  var arr = gameState.messages.slice(Math.max(0, end - 200), end);
  var filter = gameState.logFilter || "all";
  var out = "";
  arr.forEach(function(raw) {
    var m = typeof raw === "string" ? { text: raw, type: classifyMessage(raw), side: "system", turn: 0 } : raw;
    var type = m.type || "system", side = m.side || "system";
    if (filter === "action" && type === "system") return;
    if (filter === "system" && type !== "system" && type !== "turn") return;
    if (type === "turn") {
      var collapsed = !!gameState.logCollapsed?.[m.turn];
      out += '<div class="msg turn' + (collapsed ? " turn-collapsed" : "") + '" data-turn="' + m.turn + '"><span class="msg-text">' + escapeHtml(m.text) + '</span><span class="turn-caret">' + (collapsed ? "▸" : "▾") + '</span></div>';
      return;
    }
    var hidden = !!gameState.logCollapsed?.[m.turn];
    var badge = side === "player" ? '<span class="msg-side player">我</span>' : side === "ai" ? '<span class="msg-side ai">敌</span>' : '<span class="msg-side"></span>';
    out += '<div class="msg ' + type + ' side-' + side + (hidden ? " collapsed" : "") + '">' + badge + '<span class="msg-text">' + decorateMessage(m.text) + '</span></div>';
  });
  if (!out) out = '<div class="msg system"><span class="msg-side"></span><span class="msg-text">暂无记录</span></div>';
  setMarkupIfChanged(msgs, out);
  if (follow) msgs.scrollTop = msgs.scrollHeight; else msgs.scrollTop = prevTop;
  if (jump) jump.hidden = msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 40;
  Array.prototype.forEach.call(document.querySelectorAll(".log-tab"), function(b) {
    b.classList.toggle("active", b.getAttribute("data-filter") === filter);
  });
}

function copyBattleLog() {
  var text = gameState.messages.slice(0, visibleBattleLogEnd()).map(function(m) { return typeof m === "string" ? m : m.text; }).join("\n");
  var btn = document.querySelector("#log-copy");
  var done = function() { if (!btn) return; var old = btn.textContent; btn.textContent = "已复制"; setTimeout(function() { btn.textContent = old; }, 1200); };
  var fallback = function() {
    var ta = document.createElement("textarea");
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); done(); } catch (e) {}
    ta.remove();
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done).catch(fallback);
  else fallback();
}

let developerLogFramePending = false;
function scheduleDeveloperBattleLog() {
  if (isDeveloperBattle() && gameState.screen === "battle" && !developerLogFramePending) {
    developerLogFramePending = true;
    requestAnimationFrame(function() {
      developerLogFramePending = false;
      if (isDeveloperBattle() && gameState.screen === "battle") renderBattleLog();
    });
  }
}
function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
var battleVisualTasks = [];
function clearBattleVisualTasks() { battleVisualTasks.slice().forEach(function(finish) { finish(); }); }
function battleVisualTask(node, duration, cleanup) {
  var done = false, timer, media = typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  function finish() {
    if (done) return; done = true; clearTimeout(timer);
    if (media && media.removeEventListener) media.removeEventListener("change", changed);
    else if (media && media.removeListener) media.removeListener(changed);
    battleVisualTasks = battleVisualTasks.filter(function(task) { return task !== finish; }); cleanup();
  }
  function changed(e) { if (e.matches) finish(); }
  if (prefersReducedMotion() || node.isConnected === false) { finish(); return finish; }
  battleVisualTasks.push(finish);
  if (media && media.addEventListener) media.addEventListener("change", changed);
  else if (media && media.addListener) media.addListener(changed);
  timer = setTimeout(finish, duration);
  return finish;
}
function spawnFloatText(pet, text, type) {
  const side = pet === gameState.playerActive ? "player" : pet === gameState.aiActive ? "ai" : null;
  if (!side) return;
  syncBattleIdentity(side, pet);
  floatTextOnSprite(side, text, type);
}
function floatTextOnSprite(side, text, type) {
  var sprite = document.querySelector("#" + side + "-sprite");
  if (!sprite) return;
  if (prefersReducedMotion()) return;
  if (type === "dmg") {
    if (sprite.finishHit) sprite.finishHit();
    sprite.classList.remove("hit", "pet-enter"); void sprite.offsetWidth; sprite.classList.add("hit");
    var active = true;
    sprite.finishHit = function() { if (active) { active = false; sprite.classList.remove("hit"); } };
    var finishHit = sprite.finishHit;
    battleVisualTask(sprite, motionDuration("--motion-panel", 180), finishHit);
  }
  if (preferences.floatNumbers === "off") return;
  var colors = { dmg:"#ff4757", heal:"#2ed573", shield:"#4dc9f6" };
  var el = document.createElement("div");
  el.className = "float-text"; el.textContent = (type === "dmg" ? "-" : "+") + text;
  el.style.color = colors[type] || "#fff"; sprite.appendChild(el);
  battleVisualTask(el, motionDuration("--motion-float", 700), function() { el.remove(); });
}

