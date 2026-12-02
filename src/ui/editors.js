var swapDraft = null;

function renderSkillSwap(app) {
  mgmtTab = "pets";
  petDetailTab = "loadout";
  renderPetWorkspace(app, "swap-back");
}

// 宠物自有技能：优先 ownedSkillIds，其次内置定义，最后当前技能表
function getOwnedSkillIds(pet) {
  if (typeof pet === "string") pet = getAllPets().find(function(p) { return p.id === pet; }) || {};
  if (Array.isArray(pet.ownedSkillIds) && pet.ownedSkillIds.length) return pet.ownedSkillIds.slice();
  var def = DEFAULT_PETS.find(function(p) { return p.id === pet.id; });
  if (def) return def.skillIds.slice();
  return (pet.skillIds || []).slice();
}

function showSkillLimitNotice(trigger) {
  var app = document.querySelector("#app");
  if (app.inert) return;

  var overlay = document.createElement("div");
  overlay.id = "skill-limit-overlay";
  overlay.className = "modal-overlay show";
  overlay.innerHTML = '<div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="skill-limit-message">' +
    '<h3 id="skill-limit-message">最多选择 4 个技能出战！</h3>' +
    '<div class="form-actions"><button type="button" class="btn btn-primary" id="skill-limit-confirm">确定</button></div></div>';
  document.body.appendChild(overlay);
  app.inert = true;

  prepareLayer(overlay, function(restoreFocus) {
    overlay.remove();
    app.inert = false;
    if (restoreFocus && trigger && trigger.isConnected !== false) trigger.focus({ preventScroll: true });
  });
  function close() { overlay.closeLayer(); }
  var confirmButton = overlay.querySelector("#skill-limit-confirm");
  confirmButton.addEventListener("click", close);
  overlay.addEventListener("click", function(event) {
    if (event.target === overlay) close();
  });
  overlay.addEventListener("keydown", function(event) {
    if (event.key === "Tab" || event.key === "Escape") event.preventDefault();
    if (event.key === "Escape") close();
  });
  confirmButton.focus({ preventScroll: true });
}

function openSkillSwap(pet, keepDraft, detail) {
  detail = detail || document.querySelector("#swap-detail");
  var skillsById = new Map(getAllSkills().map(function(skill) { return [skill.id, skill]; }));
  var allSkills = Array.from(new Set(getOwnedSkillIds(pet))).map(function(id) { return skillsById.get(id); }).filter(Boolean);
  var ownedIds = allSkills.map(function(skill) { return skill.id; });
  if (!keepDraft || !swapDraft || swapDraft.petId !== pet.id) {
    var sanitized = Array.from(new Set(pet.skillIds || [])).filter(function(id) { return ownedIds.includes(id); }).slice(0, 4);
    swapDraft = { petId: pet.id, ids: sanitized, initialIds: sanitized.slice() };
  }
  var equippedIds = swapDraft.ids;
  var html = '<div class="skill-swap-list">';
  allSkills.forEach(function(skill) {
    var eqIdx = equippedIds.indexOf(skill.id);
    var isEq = eqIdx >= 0;
    var slotNumber = eqIdx + 1;
    var sid = uiAttr(skill.id);
    var name = uiAttr(skill.name);
    var element = ELEMENTS[skill.element] || { name: "?" };
    var slot = '<span class="skill-slot' + (isEq ? ' skill-order' : '') + '" aria-hidden="true">' + (isEq ? slotNumber : '—') + '</span>';
    var toggleLabel = isEq ? '第' + slotNumber + '格，卸下' : '装备';
    var moves = isEq ? '<span class="swap-move-group">' +
      '<button class="swap-move" data-move="left" data-skill="' + sid + '"' + (eqIdx === 0 ? ' disabled' : '') +
      '>◀</button>' +
      '<button class="swap-move" data-move="right" data-skill="' + sid + '"' + (eqIdx === equippedIds.length - 1 ? ' disabled' : '') +
      '>▶</button></span>' : '';
    html += '<div class="skill-swap-item' + (isEq ? " equipped" : "") + '" data-skill-id="' + sid + '">' + slot + moves +
      '<button type="button" class="skill-swap-name swap-toggle" aria-pressed="' + isEq + '" aria-label="' + toggleLabel + name +
      '">' + escapeHtml(skill.name) + '</button><span class="swap-info">' + escapeHtml(element.name) + ' · ' +
      (skill.power ? escapeHtml(skill.power) + '威力' : '变化') + ' · ' + escapeHtml(skill.maxPp) + 'PP' +
      (skill.passiveLabel ? ' · ' + renderSkillPassiveTag(skill) : '') +
      '</span><button type="button" class="swap-info-btn" aria-label="查看' + name + '详情">详情</button></div>';
  });
  html += '</div><div class="swap-help">已装备 <strong>' + equippedIds.length + ' / 4</strong> 个 · ◀ ▶ 调整顺序</div>' +
    '<p class="swap-feedback" role="status">' + (petLoadoutIsDirty() ? "技能配置有未保存的更改" : "") + '</p>' +
    '<button class="btn btn-primary" id="swap-save">保存技能配置</button>';
  detail.innerHTML = html;
  // Toggle skill equip
  allSkills.forEach(function(skill) {
    var item = detail.querySelector('[data-skill-id="' + uiAttr(skill.id) + '"]');
    var info = item && item.querySelector(".swap-info-btn");
    var toggle = item && item.querySelector(".swap-toggle");
    if (info) info.addEventListener("click", function(ev) {
      ev.stopPropagation();
      showSkillDetail(skill, info, { useOriginal: true });
    });
    function toggleSkill() {
      var idx = swapDraft.ids.indexOf(skill.id);
      if (idx < 0 && swapDraft.ids.length >= 4) {
        showSkillLimitNotice(toggle);
        return;
      }
      if (idx >= 0) swapDraft.ids.splice(idx, 1);
      else swapDraft.ids.push(skill.id);
      openSkillSwap(pet, true, detail);
      var fresh = detail.querySelector('[data-skill-id="' + uiAttr(skill.id) + '"] .swap-toggle');
      if (fresh) fresh.focus({ preventScroll: true });
    }
    if (item) {
      item.addEventListener('click', toggleSkill);
      if (toggle) toggle.addEventListener('click', function(ev) { ev.stopPropagation(); toggleSkill(); });
    }
  });
  detail.querySelectorAll('.swap-move').forEach(function(btn) {
    var sid = btn.getAttribute('data-skill');
    var dir = btn.getAttribute('data-move') === 'left' ? -1 : 1;
    btn.setAttribute("aria-label", (dir < 0 ? "前移" : "后移") + skillsById.get(sid).name);
    btn.addEventListener('click', function(ev) {
      ev.stopPropagation();
      var i = swapDraft.ids.indexOf(sid), j = i + dir;
      if (i < 0 || j < 0 || j >= swapDraft.ids.length) return;
      swapDraft.ids.splice(i, 1); swapDraft.ids.splice(j, 0, sid);
      openSkillSwap(pet, true, detail);
      var freshItem = detail.querySelector('[data-skill-id="' + uiAttr(sid) + '"]');
      if (freshItem) {
        var arrow = freshItem.querySelector('[data-move="' + btn.getAttribute('data-move') + '"]');
        var nextFocus = arrow && !arrow.disabled ? arrow : freshItem.querySelector('.swap-toggle');
        if (nextFocus) nextFocus.focus({ preventScroll: true });
      }
    });
  });
  detail.querySelector("#swap-save").addEventListener("click", function() {
    var ids = swapDraft.ids.slice(0, 4);
    if (!ids.length) { alert("至少保留 1 个技能！"); return; }
    var feedback = detail.querySelector(".swap-feedback");
    try {
      savePetSkillConfiguration(pet, ids, ownedIds);
      swapDraft.initialIds = ids;
      feedback.textContent = "技能配置已保存";
    } catch {
      feedback.textContent = "无法写入存档，技能配置尚未保存";
    }
  });
}

function savePetSkillConfiguration(pet, ids, ownedIds) {
  var skillConfiguration = { skillIds: ids, ownedSkillIds: ownedIds.slice() };
  if (DEFAULT_PETS.some(function(record) { return record.id === pet.id; })) {
    // 内置宠物的血脉函数来自原始定义，只保存配置。
    var loadouts = loadPetLoadouts();
    loadouts[pet.id] = Object.assign({}, loadouts[pet.id], skillConfiguration);
    savePetLoadouts(loadouts);
    return;
  }
  var customPets = loadCustomPets();
  var index = customPets.findIndex(function(record) { return record.id === pet.id; });
  if (index >= 0) customPets[index] = Object.assign({}, customPets[index], skillConfiguration);
  else customPets.push(Object.assign({}, pet, skillConfiguration));
  saveCustomPets(customPets);
}

var mgmtTab = "pets";
var mgmtSelectedPetId = null;
var petDetailTab = "loadout";

function renderPetManagement(app) {
  renderPetWorkspace(app, "mgmt-back");
}

function petLoadoutIsDirty() {
  return swapDraft && (swapDraft.ids.length !== swapDraft.initialIds.length ||
    swapDraft.ids.some(function(id, index) { return id !== swapDraft.initialIds[index]; }));
}

function discardPetLoadoutDraft(pet) {
  if (petLoadoutIsDirty() && !confirm("当前技能配置尚未保存，确定放弃这次修改？")) return false;
  swapDraft = null;
  if (pet && petDetailTab === "loadout") openSkillSwap(pet);
  return true;
}

function renderPetWorkspace(app, backId) {
  var showingPets = mgmtTab === "pets";
  var allPets = getAllPets();
  var selected = allPets.find(function(pet) { return pet.id === mgmtSelectedPetId; }) || allPets[0];
  if (selected) mgmtSelectedPetId = selected.id;
  app.innerHTML = '<div class="screen active pet-workspace-screen">' + pageHeader("宠物管理", backId) +
    '<div class="mgmt-tabs pet-workspace-tools" role="group" aria-label="管理列表">' +
    '<button type="button" class="mgmt-tab' + (showingPets ? ' active' : '') + '" id="tab-pets" aria-pressed="' + showingPets + '">宠物列表</button>' +
    '<button type="button" class="mgmt-tab' + (!showingPets ? ' active' : '') + '" id="tab-skills" aria-pressed="' + !showingPets + '">技能列表</button></div>' +
    (showingPets
      ? '<div class="pet-workspace"><div class="pet-workspace-sidebar"><div id="mgmt-list" class="pet-workspace-pets" role="group" aria-label="选择宠物"></div>' +
        '<button type="button" class="add-btn" id="mgmt-add">+ 添加自定义宠物</button></div>' +
        '<section id="pet-workspace-detail" class="pet-workspace-detail" aria-label="宠物详情"></section></div>'
      : '<div class="mgmt-list" id="mgmt-list"></div><button type="button" class="add-btn" id="mgmt-add">+ 添加自定义技能</button>') +
    '</div>';
  app.querySelector("#" + backId).addEventListener("click", function() {
    if (discardPetLoadoutDraft()) showScreen("menu");
  });
  ["pets", "skills"].forEach(function(tab) {
    var selector = "#tab-" + tab;
    app.querySelector(selector).addEventListener("click", function() {
      if (mgmtTab === tab || !discardPetLoadoutDraft()) return;
      mgmtTab = tab;
      renderPetWorkspace(app, backId);
      app.querySelector(selector).focus();
    });
  });
  app.querySelector("#mgmt-add").addEventListener("click", function() {
    if (!discardPetLoadoutDraft(findPet(mgmtSelectedPetId))) return;
    if (showingPets) showPetForm(); else showSkillForm();
  });
  var list = app.querySelector("#mgmt-list");
  if (!showingPets) {
    renderMgmtSkills(list);
    return;
  }

  var detail = app.querySelector("#pet-workspace-detail");
  if (!selected) {
    detail.textContent = "暂无宠物";
    return;
  }
  allPets.forEach(function(pet) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "pet-workspace-pet mgmt-pet mgmt-pet-toggle";
    button.dataset.petId = pet.id;
    button.setAttribute("aria-pressed", String(pet.id === mgmtSelectedPetId));
    button.setAttribute("aria-controls", "pet-workspace-detail");
    button.innerHTML = '<span class="pet-workspace-emoji" aria-hidden="true">' + escapeHtml(pet.emoji || "🐾") +
      '</span><span class="pet-workspace-pet-label"><strong class="mgmt-item-name">' + escapeHtml(pet.name) +
      '</strong><span>' + renderPetElements(pet) +
      ' · Lv.' + escapeHtml(pet.level || "?") + '</span></span>';
    button.addEventListener("click", function() {
      if (pet.id !== mgmtSelectedPetId) {
        if (!discardPetLoadoutDraft()) return;
        list.querySelectorAll(".pet-workspace-pet").forEach(function(card) {
          card.setAttribute("aria-pressed", String(card === button));
        });
        mgmtSelectedPetId = pet.id;
        renderPetWorkspaceDetail(detail, pet);
      }
      if (typeof window.matchMedia === "function" && window.matchMedia("(max-width: 700px)").matches) {
        detail.querySelector(".pet-workspace-heading h2").focus({ preventScroll: true });
        detail.scrollIntoView({ block: "start" });
      }
    });
    list.appendChild(button);
  });
  renderPetWorkspaceDetail(detail, selected);
}

function renderPetWorkspaceDetail(detail, pet, focusTab) {
  var isCustom = !DEFAULT_PETS.some(function(record) { return record.id === pet.id; });
  var tabs = [["loadout", "技能配置"], ["bloodline", "血脉原文"], ["stats", "基础数值"]];
  detail.innerHTML = '<div class="pet-workspace-heading"><h2 tabindex="-1"><span aria-hidden="true">' +
    escapeHtml(pet.emoji || "🐾") + '</span> ' + escapeHtml(pet.name) + '</h2>' +
    '<div class="mgmt-item-actions"><button type="button" class="edit-pet-btn">编辑宠物</button>' +
    (isCustom ? '<button type="button" class="del-pet-btn">删除</button>' : '') + '</div></div>' +
    '<div class="pet-workspace-tabs" role="group" aria-label="宠物详情分类">' + tabs.map(function(tab) {
      return '<button type="button" class="mgmt-tab" id="pet-tab-' + tab[0] + '" aria-controls="pet-workspace-panel" aria-pressed="' +
        (tab[0] === petDetailTab) + '">' + tab[1] + '</button>';
    }).join("") + '</div><div id="pet-workspace-panel"></div>';
  detail.querySelector(".edit-pet-btn").addEventListener("click", function() {
    var current = findPet(pet.id);
    if (current && discardPetLoadoutDraft(current)) showPetForm(current);
  });
  var remove = detail.querySelector(".del-pet-btn");
  if (remove) remove.addEventListener("click", function() { deletePet(pet.id); });
  tabs.forEach(function(tab) {
    detail.querySelector("#pet-tab-" + tab[0]).addEventListener("click", function() {
      if (petDetailTab === tab[0]) return;
      petDetailTab = tab[0];
      renderPetWorkspaceDetail(detail, findPet(pet.id) || pet, true);
    });
  });
  var panel = detail.querySelector("#pet-workspace-panel");
  if (petDetailTab === "loadout") {
    panel.innerHTML = '<div id="swap-detail"></div>';
    openSkillSwap(pet, true, panel.querySelector("#swap-detail"));
  } else if (petDetailTab === "bloodline") {
    var bloodline = pet.bloodline;
    if (bloodline && bloodline.name) {
      var body = Object.hasOwn(BLOODLINE_ORIGINALS, pet.id) ? BLOODLINE_ORIGINALS[pet.id] : bloodline.detail || bloodline.desc;
      panel.innerHTML = '<div class="pet-workspace-bloodline mgmt-bloodline"><h3>' + escapeHtml(bloodline.name) + '</h3><pre>' +
        escapeHtml(body || "暂无血脉说明") + '</pre></div>';
    } else {
      panel.textContent = "此宠物暂无血脉资料";
    }
  } else {
    var stats = pet.baseStats || pet.stats || {};
    panel.innerHTML = '<h3 class="pet-workspace-stats-title">种族值</h3><dl class="mgmt-base-stats">' +
      ["hp", "atk", "def", "spatk", "spdef", "spd"].map(function(key) {
        return '<div><dt>' + (key === "hp" ? "精力" : STAGE_LABELS[key]) + '</dt><dd>' +
          (Number.isFinite(stats[key]) ? stats[key] : "—") + '</dd></div>';
      }).join("") + '</dl>';
  }
  if (focusTab) detail.querySelector("#pet-tab-" + petDetailTab).focus({ preventScroll: true });
}

function renderMgmtSkills(list) {
  var allSkills = getAllSkills();
  var builtinSkillIds = new Set(DEFAULT_SKILLS.map(function(skill) { return skill.id; }));
  allSkills.forEach(function(skill) {
    var isCustom = !builtinSkillIds.has(skill.id);
    var element = ELEMENTS[skill.element] || { name: "?", color: "#888" };
    var row = document.createElement("div");
    row.className = "mgmt-item";
    row.innerHTML = '<div class="mgmt-item-emoji" style="color:' + element.color + '">✦</div>' +
      '<div class="mgmt-item-info"><div class="mgmt-item-name">' + escapeHtml(skill.name) + '</div><div class="mgmt-item-detail">' +
      elemIcon(skill.element) + element.name + '系 · ' + (skill.power ? escapeHtml(skill.power) + '威力' : '变化') +
      ' · ' + escapeHtml(skill.maxPp) + 'PP' + (isCustom ? ' · 自定义' : '') + '</div></div>' +
      '<div class="mgmt-item-actions"><button type="button" class="detail-sk-btn" aria-label="查看技能详情：' + uiAttr(skill.name) +
      '">详情</button><button type="button" class="edit-sk-btn" aria-label="编辑技能：' + uiAttr(skill.name) + '">编辑</button>' +
      (isCustom ? '<button type="button" class="del-sk-btn" aria-label="删除技能：' + uiAttr(skill.name) + '">删除</button>' : '') + '</div>';
    row.querySelector(".detail-sk-btn").addEventListener("click", function(event) { showSkillDetail(skill, event.currentTarget, { useOriginal: true }); });
    row.querySelector(".edit-sk-btn").addEventListener("click", function() { showSkillForm(skill); });
    var remove = row.querySelector(".del-sk-btn");
    if (remove) remove.addEventListener("click", function() { deleteSkill(skill.id); });
    list.appendChild(row);
  });
}


function showPetForm(pet) { removeBodyLayer("modal-overlay"); var isEdit = !!pet; var skills = getAllSkills(); if (pet && pet.stats && !pet.baseStats) pet.baseStats = pet.stats;
  var selSkills = pet ? [...pet.skillIds].slice(0, 4) : []; while (selSkills.length < 4) selSkills.push(""); var elemOpts = ""; Object.entries(ELEMENTS).forEach(function(e) { if (e[0][0] === '_' || !e[1] || !e[1].name) return; elemOpts += '<option value="' + e[0] + '"' + (pet && pet.element === e[0] ? " selected" : "") + '>' + e[1].name + '系</option>'; }); var secondaryOpts = '<option value="">无</option>'; Object.entries(ELEMENTS).forEach(function(e) { if (e[0][0] === '_' || !e[1]?.name || DIVINE_ELEMENTS.has(e[0])) return; secondaryOpts += '<option value="' + e[0] + '"' + (pet && pet.secondaryElement === e[0] ? ' selected' : '') + '>' + e[1].name + '系</option>'; }); var isBuiltinPet = isEdit && DEFAULT_PETS.some(function(dp) { return dp.id === pet.id; }); var skOpts = '<option value="">-- 无 --</option>'; skills.forEach(function(s) { skOpts += '<option value="' + uiAttr(s.id) + '">' + escapeHtml(s.name) + ' (' + (ELEMENTS[s.element]||{name:'?'}).name + ')</option>'; }); var html = '<div class="modal-overlay show" id="modal-overlay"><div class="modal"><h3>' + (isEdit ? "编辑" : "创建") + '宠物</h3>'; html += '<div class="form-group"><label for="fp-name">名称</label><input id="fp-name" value="' + (pet ? uiAttr(pet.name) : "") + '" maxlength="10"></div>'; html += '<div class="form-group"><label for="fp-emoji">Emoji</label><input id="fp-emoji" value="' + (pet ? uiAttr(pet.emoji) : "\u{1F43E}") + '" maxlength="4"></div>'; html += '<div class="form-group"><label for="fp-element">元素</label><select id="fp-element"' + (isBuiltinPet ? ' disabled' : '') + '>' + elemOpts + '</select></div>'; html += '<div class="form-group"><label for="fp-secondary-element">副属性</label><select id="fp-secondary-element"' + (isBuiltinPet ? ' disabled' : '') + '>' + secondaryOpts + '</select></div>'; html += '<div class="form-group"><label for="fp-level">等级</label><input id="fp-level" type="number" value="' + (pet ? uiAttr(pet.level) : 100) + '" min="1" max="100"></div>'; html += '<label style="font-size:12px;color:var(--text2);font-weight:600;">能力值（输入能力值，种族值自动换算）</label><div class="stat-grid">'; [["hp","HP"],["atk",STAGE_LABELS.atk],["def",STAGE_LABELS.def],["spatk",STAGE_LABELS.spatk],["spdef",STAGE_LABELS.spdef],["spd",STAGE_LABELS.spd]].forEach(function(e2) { var baseVal = (pet ? ((pet.baseStats || pet.stats || {})[e2[0]] || 100) : 100); var abilityVal = e2[0] === "hp" ? calcHpAbility(baseVal, (pet ? pet.level : 100) || 100) : calcAbility(baseVal, (pet ? pet.level : 100) || 100); html += '<div class="form-group"><label for="fp-' + e2[0] + '">' + e2[1] + '</label><input id="fp-' + e2[0] + '" type="number" value="' + abilityVal + '" min="1" max="999" title="能力值（种族值 ' + baseVal + '）"></div>'; }); html += '</div>'; for (var i = 0; i < 4; i++) { var so = skOpts.replace('value="' + uiAttr(selSkills[i]) + '"', 'value="' + uiAttr(selSkills[i]) + '" selected'); html += '<div class="form-group"><label for="fp-skill-' + i + '">技能 ' + (i + 1) + '</label><select id="fp-skill-' + i + '">' + so + '</select></div>'; } html += '<div class="form-actions"><button class="btn btn-secondary" id="form-cancel">取消</button><button class="btn btn-primary" id="form-save">' + (isEdit ? "保存" : "创建") + '</button></div></div></div>'; document.body.insertAdjacentHTML("beforeend", html); var formLayer = prepareFormLayer(); formLayer.addEventListener("click", function(e) { if (e.target.id === "modal-overlay") closeModal(); }); document.querySelector("#form-cancel").addEventListener("click", closeModal); document.querySelector("#form-save").addEventListener("click", function() { if (formLayer.layerIsOpen()) savePetForm(isEdit, pet); }); }

function savePetForm(isEdit, orig) { var name = document.querySelector("#fp-name").value.trim(); if (!name) { alert("请输入名称！"); return; } var primary = document.querySelector("#fp-element").value, secondary = document.querySelector("#fp-secondary-element").value; if (secondary && (secondary === primary || DIVINE_ELEMENTS.has(primary))) { alert("副属性不能与主属性相同，神系暂不支持双属性。"); return; } var np = { secondaryElement: secondary || null, id: isEdit ? orig.id : ("custom_pet_" + Date.now()), name: name, emoji: document.querySelector("#fp-emoji").value || "\u{1F43E}", element: document.querySelector("#fp-element").value, level: parseInt(document.querySelector("#fp-level").value) || 100, baseStats: { hp: abilityToBase(parseInt(document.querySelector("#fp-hp").value) || calcHpAbility(100, parseInt(document.querySelector("#fp-level").value) || 100), parseInt(document.querySelector("#fp-level").value) || 100, true), atk: abilityToBase(parseInt(document.querySelector("#fp-atk").value) || calcAbility(100, parseInt(document.querySelector("#fp-level").value) || 100), parseInt(document.querySelector("#fp-level").value) || 100, false), def: abilityToBase(parseInt(document.querySelector("#fp-def").value) || calcAbility(100, parseInt(document.querySelector("#fp-level").value) || 100), parseInt(document.querySelector("#fp-level").value) || 100, false), spatk: abilityToBase(parseInt(document.querySelector("#fp-spatk").value) || calcAbility(100, parseInt(document.querySelector("#fp-level").value) || 100), parseInt(document.querySelector("#fp-level").value) || 100, false), spdef: abilityToBase(parseInt(document.querySelector("#fp-spdef").value) || calcAbility(100, parseInt(document.querySelector("#fp-level").value) || 100), parseInt(document.querySelector("#fp-level").value) || 100, false), spd: abilityToBase(parseInt(document.querySelector("#fp-spd").value) || calcAbility(100, parseInt(document.querySelector("#fp-level").value) || 100), parseInt(document.querySelector("#fp-level").value) || 100, false) }, skillIds: [0,1,2,3].map(function(i) { var el = document.querySelector("#fp-skill-" + i); return el ? el.value : ""; }).filter(Boolean) }; np.ownedSkillIds = Array.from(new Set([].concat(isEdit && orig.ownedSkillIds ? orig.ownedSkillIds : [], np.skillIds)));
  // R09：内置宠物编辑写入 loadout（保留血脉函数），不再静默丢弃
  var isBuiltin = isEdit && DEFAULT_PETS.some(function(dp) { return dp.id === orig.id; });
  if (isBuiltin) {
    var loadouts = loadPetLoadouts();
    var lo = loadouts[orig.id] || {};
    lo.name = np.name; lo.emoji = np.emoji; lo.baseStats = np.baseStats; lo.level = np.level;
    if (np.skillIds.length) {
      lo.skillIds = np.skillIds;
      lo.ownedSkillIds = Array.from(new Set(getOwnedSkillIds(orig).concat(np.skillIds)));
    }
    loadouts[orig.id] = lo;
    savePetLoadouts(loadouts);
    finishPetEditAndRefresh(np.id);
    return;
  }
  var cp = loadCustomPets();
  if (isEdit) {
    var idx = cp.findIndex(function(p) { return p.id === orig.id; });
    if (idx >= 0) cp[idx] = Object.assign({}, cp[idx], np);
  } else {
    cp.push(np);
  }
  saveCustomPets(cp);
  finishPetEditAndRefresh(np.id);
}

function finishPetEditAndRefresh(petId) {
  swapDraft = null;
  mgmtSelectedPetId = petId;
  closeModal();
  showScreen("pets");
}

function deletePet(petId) {
  if (!confirm("确定删除这只宠物？")) return;
  saveCustomPets(loadCustomPets().filter(function(pet) { return pet.id !== petId; }));
  finishPetEditAndRefresh(null);
}

function showSkillForm(skill) { removeBodyLayer("modal-overlay"); var isEdit = !!skill; var isBuiltin = isEdit && DEFAULT_SKILLS.some(function(s) { return s.id === skill.id; }); var elemOpts = ""; Object.entries(ELEMENTS).forEach(function(e) { if (e[0][0] === '_' || !e[1] || !e[1].name) return; elemOpts += '<option value="' + e[0] + '"' + (skill && skill.element === e[0] ? " selected" : "") + '>' + e[1].name + '系</option>'; }); var cats = '<option value="physical"' + (skill && skill.category === "physical" ? " selected" : "") + '>物理</option><option value="special"' + (skill && skill.category === "special" ? " selected" : "") + '>特殊</option><option value="status"' + (skill && skill.category === "status" ? " selected" : "") + '>变化</option>'; var effs = '<option value="">无</option><option value="burn">烧伤</option><option value="freeze">冰冻</option><option value="paralyze">麻痹</option><option value="poison">中毒</option><option value="sleep">睡眠</option><option value="confuse">混乱</option>'; var html = '<div class="modal-overlay show" id="modal-overlay"><div class="modal"><h3>' + (isEdit ? "编辑" : "创建") + '技能</h3>'; html += '<div class="form-group"><label>名称</label><input id="fs-name" value="' + (skill ? uiAttr(skill.name) : "") + '" maxlength="10"></div>'; if (isBuiltin) html += '<p class="form-group">内置技能仅可编辑名称和描述。战斗参数与效果由原有机制决定。</p><fieldset disabled style="border:0;padding:0;margin:0;min-width:0">'; html += '<div class="form-group"><label>元素</label><select id="fs-element">' + elemOpts + '</select></div>'; html += '<div class="form-group"><label>类型</label><select id="fs-category">' + cats + '</select></div>'; html += '<div class="stat-grid"><div class="form-group"><label>威力</label><input id="fs-power" type="number" value="' + (skill ? uiAttr(skill.power) : 80) + '" min="0" max="250"></div><div class="form-group"><label>PP</label><input id="fs-pp" type="number" value="' + (skill ? uiAttr(skill.maxPp) : 15) + '" min="1" max="40"></div><div class="form-group"><label>命中</label><input id="fs-accuracy" type="number" value="' + (skill ? uiAttr(skill.accuracy) : 100) + '" min="30" max="100"></div></div>'; html += '<div class="form-group"><label>效果</label><select id="fs-effect">' + effs + '</select></div>'; html += '<div class="form-group"><label>效果率%</label><input id="fs-effectChance" type="number" value="' + (skill ? uiAttr(skill.effectChance) : 0) + '" min="0" max="100"></div>'; if (isBuiltin) html += '</fieldset>'; html += '<div class="form-group"><label>描述</label><textarea id="fs-desc">' + (skill ? escapeHtml(skill.desc || "") : "") + '</textarea></div>'; html += '<div class="form-actions"><button class="btn btn-secondary" id="form-cancel">取消</button><button class="btn btn-primary" id="form-save">' + (isEdit ? "保存" : "创建") + '</button></div></div></div>'; document.body.insertAdjacentHTML("beforeend", html); var formLayer = prepareFormLayer(); formLayer.addEventListener("click", function(e) { if (e.target.id === "modal-overlay") closeModal(); }); document.querySelector("#form-cancel").addEventListener("click", closeModal); document.querySelector("#form-save").addEventListener("click", function() { if (formLayer.layerIsOpen()) saveSkillForm(isEdit, skill); }); }

function saveSkillForm(isEdit, orig) {
  var name = document.querySelector("#fs-name").value.trim();
  if (!name) { alert("请输入名称！"); return; }
  var ns = {
    id: isEdit ? orig.id : ("custom_skill_" + Date.now()),
    name: name,
    desc: document.querySelector("#fs-desc").value.trim()
  };
  var isBuiltin = isEdit && DEFAULT_SKILLS.some(function(s) { return s.id === orig.id; });
  if (!isBuiltin) {
    var pp = parseInt(document.querySelector("#fs-pp").value) || 15;
    Object.assign(ns, {
      element: document.querySelector("#fs-element").value,
      power: parseInt(document.querySelector("#fs-power").value) || 0,
      pp: pp,
      maxPp: pp,
      accuracy: parseInt(document.querySelector("#fs-accuracy").value) || 100,
      category: document.querySelector("#fs-category").value,
      effect: document.querySelector("#fs-effect").value || null,
      effectChance: parseInt(document.querySelector("#fs-effectChance").value) || 0
    });
  }
  var cs = loadCustomSkills();
  var idx = cs.findIndex(function(s) { return s.id === ns.id; });
  if (idx >= 0) cs[idx] = isBuiltin ? Object.assign({}, cs[idx], ns) : ns;
  else cs.push(ns);
  saveCustomSkills(cs);
  closeModal();
  showScreen("pets");
}

function deleteSkill(skillId) { if (!confirm("确定删除？")) return; saveCustomSkills(loadCustomSkills().filter(function(s) { return s.id !== skillId; })); saveCustomPets(loadCustomPets().map(function(p) { p.skillIds = p.skillIds.filter(function(sid) { return sid !== skillId; }); return p; })); showScreen("pets"); }

function prepareFormLayer() {
  var ov = document.querySelector("#modal-overlay"), trigger = document.activeElement, version = uiPageVersion;
  var app = document.querySelector("#app");
  var wasInert = app && app.inert;
  var dialog = ov.querySelector(".modal");
  var title = dialog.querySelector("h3");
  title.id = "form-title";
  title.tabIndex = -1;
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  dialog.setAttribute("aria-labelledby", title.id);
  if (app) app.inert = true;
  prepareLayer(ov, function(restore) {
    ov.remove();
    if (app) app.inert = wasInert;
    if (restore && version === uiPageVersion && trigger && trigger.isConnected !== false && trigger.focus) trigger.focus();
  });
  ov.addEventListener("keydown", function(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeModal();
    }
    if (event.key !== "Tab") return;
    var controls = ov.querySelectorAll("input:not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled)");
    var first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === title)) {
      event.preventDefault();
      if (last) last.focus();
    } else if (!event.shiftKey && last && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  title.focus({ preventScroll: true });
  return ov;
}
function closeModal() {
  var ov = document.querySelector("#modal-overlay");
  if (!ov) return;
  if (!ov.layerIsOpen || !ov.closeLayer) { ov.remove(); return; }
  if (!ov.layerIsOpen()) return;
  var save = ov.querySelector("#form-save"); if (save) save.disabled = true;
  ov.closeLayer();
}

