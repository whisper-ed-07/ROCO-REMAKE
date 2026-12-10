# ROCO REMAKE

当前源码版本为 `V0.0.1-Beta`。

ROCO REMAKE 是一款宠物回合制对战游戏。
当前有清羽、清灵、极影迪莫和创世神钟四只内置宠物、20 个内置技能，以及游戏内的宠物和技能编辑器。

## 开始游戏

1. 在线游玩：[https://whisper-ed-07.github.io/ROCO-REMAKE/](https://whisper-ed-07.github.io/ROCO-REMAKE/) 是游戏唯一网址。
2. 下载或克隆整个项目，双击 [ROCO REMAKE.html](ROCO%20REMAKE.html)。入口依赖同级 `src/`，无需启动服务器。
3. 进入「单机模式」，分别选择我方和对手的队伍，确认「Little Roco V0-Preview」后开战。每队最多 6 只宠物，每只宠物最多装备 4 招。
4. 战斗中点击技能旁的「i」查看详情。内置技能显示玩家的 TXT 正文，血脉标签支持悬停或点击查看说明；可在设置中改为仅点击。
5. 宠物能行动时有 20 秒选招或换宠。超时从当前可以使用的技能中等概率选一招，打开换宠面板也计时。技能都不能用时仍可选择「跳过本回合」，允许换宠时也能换宠。本地开发版中，冰冻、睡眠、沉睡和恐惧会锁住战斗操作；游戏显示对方行动的结果，稍作停留后自动进入下一回合。公开 Beta 仍需手动结束受控回合。
6. 「宠物与技能」集中查看配招、血脉原文和基础数值。大厅保留本次队伍，选队页可调整首发与后备顺序。

设置分为显示与阅读、战斗与日志、操作、数据管理，支持字号、战斗节奏、精力百分比、日志宽度及跟随、1–4 选招快捷键。战斗内的「显示设置」可即时调整，选招倒计时继续运行。数据管理可导出 JSON 备份，导入前会列出覆盖范围并提供当前数据备份。

「开发者·测试模式」可查看和复制完整战斗日志，包括 PP 的每格变化、来源及拦截原因。联机入口尚未开放。自定义宠物、技能、配招和设置由浏览器保存；继续游玩请使用同一浏览器配置和同一游戏文件路径。

## 开发

日常在 `src/` 开发。源码分为[入口模板](src/index.html)、[启动](src/main.js)、[战斗](src/battle/)、[宠物](src/pets/)、[数据](src/data/)、[界面](src/ui/)、[样式](src/styles/)和[存档](src/storage.js)。

### 构建

在仓库根目录使用 Node.js 22 或更新版本。改动入口模板、资源加载清单或玩家 TXT 后运行生成命令。`--check` 只核对 Git 跟踪的根目录 HTML 和 `src/data/pet-text.generated.js`。`--standalone` 将当次源码内联到 `dist/ROCO REMAKE.html`。

```powershell
# 生成源码入口和宠物原文数据
node scripts/build.cjs
# 检查跟踪的生成文件是否最新
node scripts/build.cjs --check
# 导出可独立打开的单文件
node scripts/build.cjs --standalone
```

发布单文件时，先确定目标提交，从该提交重新导出。用下表的单文件测试验证生成的文件，再将同一份文件作为 `ROCO-REMAKE.html` 上传到 Release。网页版部署使用该附件。[部署工作流](.github/workflows/pages.yml)

### 按改动选择测试

浏览器测试使用本机 Chrome、Edge 或 Chromium，可用 `ROCO_CHROMIUM` 指定浏览器的可执行文件。

改动源码或构建输入时，先确认上文的构建校验通过，再运行 `node test/static-checks.js` 检查内置数据结构与引用。

| 改动 | 命令与覆盖 |
| --- | --- |
| 入口、构建或加载清单 | 按上文生成，再用下方的 `--file-replacement` 检查新版能从同一路径启动并保留旧档。 |
| 玩家 TXT 或宠物资料 | 按上文生成，运行 `node test/skill-passive-display.js` 和 `node test/wiki-sources.js`，核对局内技能说明与百科原文。 |
| 战斗规则 | 跑对应的[定向回归](test/)和 `node test/battle-matrix.js`。矩阵用固定种子跑单宠组合，测试在第 150 回合停止。结果分别记录达到回合上限、卡死和异常。正式对战无固定回合上限。 |
| 普通入口的界面或交互 | `node test/settings-menu.js` 在浏览器中验证菜单、设置和战斗交互。 |
| 文件路径或存档 | `node test/settings-menu.js --file-replacement` 使用本地 `0.0.1-preview` 标签中的旧版，在临时目录同一路径替换，检查旧档和后续出战。改 JSON 导入导出时另跑 `node test/data-transfer.js`。 |
| 百科 | `node test/wiki-sources.js` 核对原文和目录，`node test/wiki-current-rules.js` 核对条目与结算，`node test/wiki-menu.js` 验证浏览器中的百科交互。 |
| 单文件发布 | 重新导出后，运行 `node test/settings-menu.js --standalone`。涉及旧档时用 `node test/settings-menu.js --file-replacement --standalone`，涉及百科交互时用 `node test/wiki-menu.js --standalone`。 |
| 纯 Markdown | 检查本地链接和 `git diff --check`。 |

宠物机制见[清羽](pets/清羽.md)、[清灵](pets/清灵.md)、[极影迪莫](pets/极影迪莫.md)和[创世神钟](pets/创世神钟.md)。开发约定、版本变化和待处理事项分别见[开发手册](AGENTS.md)、[变更记录](CHANGELOG.md)和[裁定登记](OPEN-QUESTIONS.md)。
