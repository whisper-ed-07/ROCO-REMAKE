// ---------- 用户数据导入与导出 ----------
const ROCO_DATA_FORMAT = "roco-remake-user-data";
const ROCO_DATA_VERSION = 1;
const ROCO_DATA_MAX_BYTES = 10 * 1024 * 1024;

function isTransferRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function transferAssert(condition, location) {
  if (!condition) throw new Error("存档格式有误（" + location + "）。");
}

function transferId(value) {
  return typeof value === "string" && /^[a-zA-Z0-9_-]+$/.test(value) &&
    !Object.hasOwn(Object.prototype, value) && value !== "prototype";
}

function transferText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function transferNumber(value, min, max = Number.MAX_SAFE_INTEGER) {
  return Number.isFinite(value) && value >= min && value <= max;
}

function transferSkillIds(value, label, max = Infinity) {
  transferAssert(Array.isArray(value) && value.length <= max && value.every(transferId), label);
  return value;
}

function transferPetFields(value, label, partial) {
  transferAssert(isTransferRecord(value), label);
  var fields = {};
  if (!partial || Object.hasOwn(value, "name")) {
    transferAssert(transferText(value.name), label + "名称");
    fields.name = value.name;
  }
  if (!partial || Object.hasOwn(value, "emoji")) {
    transferAssert(typeof value.emoji === "string", label + "图标");
    fields.emoji = value.emoji;
  }
  if (!partial || Object.hasOwn(value, "level")) {
    transferAssert(Number.isSafeInteger(value.level) && value.level > 0, label + "等级");
    fields.level = value.level;
  }
  var stats = value.baseStats ?? value.stats;
  if (!partial || stats !== undefined) {
    transferAssert(isTransferRecord(stats), label + "种族值");
    fields.baseStats = {};
    ["hp", "atk", "def", "spatk", "spdef", "spd"].forEach(function(stat) {
      if (partial && !Object.hasOwn(stats, stat)) return;
      transferAssert(transferNumber(stats[stat], 0), label + "种族值");
      fields.baseStats[stat] = stats[stat];
    });
  }
  if (!partial || Object.hasOwn(value, "skillIds")) fields.skillIds = transferSkillIds(value.skillIds, label + "装备技能", 4);
  if (Object.hasOwn(value, "ownedSkillIds")) fields.ownedSkillIds = transferSkillIds(value.ownedSkillIds, label + "自有技能");
  if (!partial) {
    transferAssert(typeof value.element === "string" && Object.hasOwn(ELEMENTS, value.element) && value.element !== "_icon", label + "元素");
    fields.element = value.element;
    const secondary = value.secondaryElement;
    transferAssert(secondary == null || (typeof secondary === "string" && Object.hasOwn(ELEMENTS, secondary) && !secondary.startsWith("_") && !DIVINE_ELEMENTS.has(secondary) && !DIVINE_ELEMENTS.has(value.element) && secondary !== value.element), label + "副属性");
    if (secondary != null) fields.secondaryElement = secondary;
  }
  return fields;
}

function transferSkillFields(value, label, builtin) {
  var skill = { id: value.id };
  if (!builtin || Object.hasOwn(value, "name")) {
    transferAssert(transferText(value.name), label + "名称");
    skill.name = value.name;
  }
  if (Object.hasOwn(value, "desc")) {
    transferAssert(typeof value.desc === "string", label + "描述");
    skill.desc = value.desc;
  }
  if (builtin) return skill;
  transferAssert(typeof value.element === "string" && Object.hasOwn(ELEMENTS, value.element) && value.element !== "_icon", label + "元素");
  transferAssert(["physical", "special", "status"].includes(value.category), label + "类型");
  transferAssert(transferNumber(value.power, 0), label + "威力");
  var pp = value.maxPp ?? value.pp;
  transferAssert(Number.isSafeInteger(pp) && pp > 0, label + "PP");
  transferAssert(transferNumber(value.accuracy, 0, 100), label + "命中");
  Object.assign(skill, { element: value.element, category: value.category, power: value.power,
    pp, maxPp: pp, accuracy: value.accuracy });
  if (value.effect != null) {
    transferAssert(["burn", "freeze", "paralyze", "poison", "sleep", "confuse"].includes(value.effect), label + "效果");
    skill.effect = value.effect;
  } else {
    skill.effect = null;
  }
  if (Object.hasOwn(value, "effectChance")) {
    transferAssert(transferNumber(value.effectChance, 0, 100), label + "效果率");
    skill.effectChance = value.effectChance;
  }
  if (Object.hasOwn(value, "priority")) {
    transferAssert(Number.isSafeInteger(value.priority), label + "先手值");
    skill.priority = value.priority;
  }
  return skill;
}

function transferList(items, label, parseItem) {
  transferAssert(Array.isArray(items), label);
  var ids = new Set();
  return items.map(function(item, index) {
    var location = label + "第 " + (index + 1) + " 条";
    transferAssert(isTransferRecord(item) && transferId(item.id) && !ids.has(item.id), location + " ID");
    ids.add(item.id);
    return parseItem(item, location);
  });
}

function checkTransferSkillLinks(pets, loadouts, knownSkillIds, cleanLocalLinks) {
  function checkIds(record, field, allowed, petId) {
    var ids = record[field];
    if (!ids) return;
    var missing = ids.find(function(id) { return !allowed.has(id); });
    if (!missing) return;
    transferAssert(cleanLocalLinks, "宠物 " + petId + " 的技能 " + missing + " 不可用");
    record[field] = ids.filter(function(id) { return allowed.has(id); });
  }

  var petsById = new Map(pets.map(function(pet) { return [pet.id, pet]; }));
  var builtinIds = new Set(DEFAULT_PETS.map(function(pet) { return pet.id; }));
  pets.forEach(function(pet) {
    if (builtinIds.has(pet.id)) return;
    checkIds(pet, "ownedSkillIds", knownSkillIds, pet.id);
    checkIds(pet, "skillIds", knownSkillIds, pet.id);
    if (!pet.ownedSkillIds?.length) return;
    if (cleanLocalLinks) pet.ownedSkillIds = [...new Set(pet.ownedSkillIds.concat(pet.skillIds))];
    checkIds(pet, "skillIds", new Set(pet.ownedSkillIds), pet.id);
  });
  DEFAULT_PETS.forEach(function(pet) {
    // 与局外读取一致，旧版记录先应用，单独保存的装备配置优先。
    var records = [petsById.get(pet.id), loadouts[pet.id]].filter(Boolean);
    var ownedSkillIds = new Set(pet.skillIds);
    records.forEach(function(record) {
      if (!record.ownedSkillIds?.length) return;
      checkIds(record, "ownedSkillIds", knownSkillIds, pet.id);
      if (!record.ownedSkillIds.length) record.ownedSkillIds = pet.skillIds.slice();
      ownedSkillIds = new Set(pet.skillIds.concat(record.ownedSkillIds));
    });
    records.forEach(function(record) {
      checkIds(record, "skillIds", ownedSkillIds, pet.id);
    });
  });
}

function validateGameData(record, cleanLocalLinks = false) {
  transferAssert(isTransferRecord(record) && record.format === ROCO_DATA_FORMAT, "文件标识");
  if (record.version !== ROCO_DATA_VERSION) throw new Error("此存档使用的格式版本与当前游戏不兼容。");
  var builtinPetIds = new Set(DEFAULT_PETS.map(function(pet) { return pet.id; }));
  var builtinSkillIds = new Set(DEFAULT_SKILLS.map(function(skill) { return skill.id; }));
  var pets = transferList(record.pets, "宠物记录", function(pet, label) {
    return { id: pet.id, ...transferPetFields(pet, label, builtinPetIds.has(pet.id)) };
  });
  var skills = transferList(record.skills, "技能记录", function(skill, label) {
    return transferSkillFields(skill, label, builtinSkillIds.has(skill.id));
  });
  transferAssert(isTransferRecord(record.loadouts), "宠物装备");
  var loadouts = Object.fromEntries(Object.entries(record.loadouts).map(function([id, fields]) {
    transferAssert(builtinPetIds.has(id), "宠物装备 ID");
    return [id, transferPetFields(fields, "宠物装备", true)];
  }));
  var knownSkillIds = new Set([...builtinSkillIds, ...skills.map(function(skill) { return skill.id; })]);
  checkTransferSkillLinks(pets, loadouts, knownSkillIds, cleanLocalLinks);
  transferAssert(isTransferRecord(record.preferences), "界面偏好");
  var pickedPreferences = {};
  Object.entries(settingFields).forEach(function([name, field]) {
    if (!Object.hasOwn(record.preferences, name)) {
      pickedPreferences[name] = field.initial;
      return;
    }
    var value = record.preferences[name];
    transferAssert(typeof value === "string" && Object.hasOwn(field.choices, value), field.label);
    pickedPreferences[name] = value;
  });
  transferAssert(isTransferRecord(record.wiki), "RRWIKI 编辑");
  var wikiIds = new Set(WIKI_ARTICLES.map(function(article) { return article.id; }));
  var wiki = Object.fromEntries(Object.entries(record.wiki).map(function([id, entry]) {
    var fields = getWikiArticleFields(entry);
    transferAssert(wikiIds.has(id) && fields, "RRWIKI 编辑");
    return [id, fields];
  }));
  return { format: ROCO_DATA_FORMAT, version: ROCO_DATA_VERSION, pets, skills, loadouts, preferences: pickedPreferences, wiki };
}

function transferStorageKeys() {
  return [
    STORAGE_KEY_PETS, STORAGE_KEY_SKILLS, STORAGE_KEY_LOADOUTS,
    ...Object.values(settingFields).map(function(field) { return field.key; }),
    ...WIKI_ARTICLES.map(function(article) { return STORAGE_KEY_WIKI_PREFIX + article.id; })
  ];
}

function captureGameDataStorage(storage) {
  return new Map(transferStorageKeys().map(function(key) { return [key, storage.getItem(key)]; }));
}

function collectGameData() {
  var wiki = {};
  WIKI_ARTICLES.forEach(function(article) {
    var override = readWikiArticleOverride(article.id);
    if (override) wiki[article.id] = override;
  });
  return validateGameData({
    format: ROCO_DATA_FORMAT,
    version: ROCO_DATA_VERSION,
    pets: loadCustomPets(),
    skills: loadCustomSkills(),
    loadouts: loadPetLoadouts(),
    preferences,
    wiki
  }, true);
}

function transferStorageValues(data) {
  var entries = [
    [STORAGE_KEY_PETS, JSON.stringify(data.pets)],
    [STORAGE_KEY_SKILLS, JSON.stringify(data.skills)],
    [STORAGE_KEY_LOADOUTS, JSON.stringify(data.loadouts)]
  ];
  Object.entries(settingFields).forEach(function([name, field]) {
    entries.push([field.key, data.preferences[name]]);
  });
  WIKI_ARTICLES.forEach(function(article) {
    entries.push([STORAGE_KEY_WIKI_PREFIX + article.id, Object.hasOwn(data.wiki, article.id) ?
      JSON.stringify(data.wiki[article.id]) : null]);
  });
  return entries;
}

function applyGameDataImport(data, before, storage = localStorage) {
  var checked = validateGameData(data);
  var current = captureGameDataStorage(storage);
  for (var [key, value] of current) {
    if (before.get(key) !== value) throw new Error("本地数据已更改，请重新选择存档文件。");
  }
  var changes = transferStorageValues(checked)
    .filter(function([key, value]) { return value !== before.get(key); })
    // 优先清理或缩短旧条目，释放导入所需的存储空间。
    .sort(function([keyA, a], [keyB, b]) {
      return ((a?.length || 0) - (before.get(keyA)?.length || 0)) -
        ((b?.length || 0) - (before.get(keyB)?.length || 0));
    });
  function write(storageKey, contents) {
    if (contents === null) storage.removeItem(storageKey);
    else storage.setItem(storageKey, contents);
  }
  var written = [];
  try {
    changes.forEach(function([key, value]) {
      write(key, value);
      written.push(key);
    });
  } catch (_) {
    var restored = true;
    for (var key of written.reverse()) {
      try { write(key, before.get(key)); } catch (_) { restored = false; }
    }
    throw new Error(restored ? "浏览器无法写入存档，原有数据已保留。" :
      "浏览器无法完成导入或恢复，请使用导入前的备份恢复。");
  }
  return checked.preferences;
}

function downloadGameData(data, prefix) {
  var blob = new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json" });
  var url = URL.createObjectURL(blob);
  var link = document.createElement("a");
  link.href = url;
  link.download = prefix + "-" + new Date().toISOString().slice(0, 10) + ".json";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
}

function dataTransferPanel() {
  return '<div class="settings-data-action"><div><h2>导出游戏数据</h2><p>将宠物和技能记录、装备配置、设置与 RRWIKI 编辑下载为 JSON 文件。</p></div>' +
    '<button type="button" class="settings-action" id="data-export">导出数据</button></div>' +
    '<div class="settings-data-action"><div><h2>导入游戏数据</h2><p>选择存档文件，核对内容后确认覆盖。</p></div>' +
    '<label class="settings-action settings-file" for="data-file"><input type="file" id="data-file" aria-label="选择存档文件" accept=".json,application/json"><span aria-hidden="true">选择文件</span></label></div>' +
    '<div class="settings-data-review" id="data-review" hidden><h2>确认导入</h2>' +
    '<p id="data-review-file"></p><dl id="data-review-counts"></dl>' +
    '<p>导入将替换当前浏览器中的宠物、技能、装备配置、设置和 RRWIKI 编辑。文件中为空的类别也会清空。</p>' +
    '<div class="settings-data-buttons"><button type="button" class="settings-action" id="data-backup">下载当前备份</button>' +
    '<button type="button" class="settings-action" id="data-cancel">取消</button>' +
    '<button type="button" class="settings-action settings-action-primary" id="data-import">确认覆盖</button></div></div>' +
    '<p class="settings-data-feedback" role="status"></p>';
}

function bindDataTransfer(panel, refresh) {
  var input = panel.querySelector("#data-file");
  var review = panel.querySelector("#data-review");
  var status = panel.querySelector(".settings-data-feedback");
  var pending;
  var selection = 0;
  function clearReview() {
    pending = null;
    review.hidden = true;
  }
  function showError(error, fallback) {
    status.textContent = error instanceof Error && error.name === "Error" ? error.message : fallback;
  }
  panel.querySelector("#data-export").addEventListener("click", function() {
    try {
      captureGameDataStorage(localStorage);
      downloadGameData(collectGameData(), "ROCO-REMAKE-存档");
      status.textContent = "已准备下载存档。";
    } catch (error) {
      showError(error, "浏览器无法读取或导出游戏数据。");
    }
  });
  input.addEventListener("change", async function() {
    var file = input.files[0];
    input.value = "";
    if (!file) return;
    clearReview();
    status.textContent = "";
    var request = ++selection;
    try {
      if (file.size > ROCO_DATA_MAX_BYTES) throw new Error("文件超过 10 MB，无法导入。");
      var raw = await file.text();
      if (request !== selection || !panel.isConnected) return;
      var parsed;
      try { parsed = JSON.parse(raw); } catch (_) { throw new Error("无法读取文件，请选择有效的 JSON 存档。"); }
      var data = validateGameData(parsed);
      var before = captureGameDataStorage(localStorage);
      var backup = collectGameData();
      pending = { data, before, backup };
      panel.querySelector("#data-review-file").textContent = file.name;
      panel.querySelector("#data-review-counts").innerHTML = [
        ["宠物记录", data.pets.length, backup.pets.length],
        ["技能记录", data.skills.length, backup.skills.length],
        ["装备配置", Object.keys(data.loadouts).length, Object.keys(backup.loadouts).length],
        ["设置", Object.keys(data.preferences).length, Object.keys(backup.preferences).length],
        ["RRWIKI 编辑", Object.keys(data.wiki).length, Object.keys(backup.wiki).length]
      ].map(function([label, incoming, existing]) {
        return '<div><dt>' + label + '</dt><dd>' + incoming + ' 条（当前 ' + existing + ' 条）</dd></div>';
      }).join("");
      review.hidden = false;
      if (!panel.hidden) panel.querySelector("#data-backup").focus({ preventScroll: true });
    } catch (error) {
      if (request === selection) showError(error, "浏览器无法读取文件或本地数据。");
    }
  });
  panel.querySelector("#data-cancel").addEventListener("click", function() {
    clearReview();
    status.textContent = "已取消导入。";
    input.focus();
  });
  panel.querySelector("#data-backup").addEventListener("click", function() {
    if (!pending) return;
    try {
      downloadGameData(pending.backup, "ROCO-REMAKE-导入前备份");
      status.textContent = "已准备下载导入前备份。";
    } catch (error) {
      showError(error, "浏览器无法下载备份。");
    }
  });
  panel.querySelector("#data-import").addEventListener("click", function() {
    if (!pending) return;
    try {
      Object.assign(preferences, applyGameDataImport(pending.data, pending.before));
      Object.keys(settingFields).forEach(applyPreference);
      swapDraft = null;
      clearReview();
      refresh();
      status.textContent = "已导入游戏数据。";
      input.focus();
    } catch (error) {
      showError(error, "浏览器无法导入游戏数据。");
    }
  });
}
