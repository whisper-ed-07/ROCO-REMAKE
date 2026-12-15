# 回归测试索引

从仓库根目录运行，使用 Node.js 22 或更新版本。表内文件按 `node test/文件名.js` 调用。先选与改动直接相关的用例，再检查它会影响的另一只宠物、界面或存档。构建和发布入口见 [README](../README.md#构建)。

## 按改动选用

| 改动 | 优先检查 | 要观察的结果 |
| --- | --- | --- |
| 构建、数据注册 | `node scripts/build.cjs --check`、[static-checks.js](static-checks.js) | 入口、宠物原文和字体样式同步，字体文件校验通过，技能、宠物、属性及引用有效。单文件需另行导出 |
| 回合、清羽、连续技能 | [core-regressions.js](core-regressions.js)、[regression-extras.js](regression-extras.js) | 选招消耗、控制阻断、实际发动、续段、打断、到期结算及平局 |
| 清灵、迪莫、神钟 | [qingling-rulings.js](qingling-rulings.js)、[dimo-rulings.js](dimo-rulings.js)、[clock-rulings.js](clock-rulings.js) | 按本次宠物选择，对照各自原文和最新裁定 |
| 换宠、驱逐、替补 | [switch-turn-regressions.js](switch-turn-regressions.js) | 先手顺序、取消、追踪目标及连锁阵亡。涉及控制再跑防控测试 |
| 防控、强化 | [status-immunity-regressions.js](status-immunity-regressions.js)、[stat-stage-regressions.js](stat-stage-regressions.js) | 不同免疫来源分别到期，七项强化增减、有效速度与显示一致 |
| 属性、天气、环境 | [element-matchups.js](element-matchups.js)、[dual-elements-ui.js](dual-elements-ui.js)、[weather-actions.js](weather-actions.js)、[weather-damage.js](weather-damage.js) | 双属性克制与显示、出招顺序、命中、PP、伤害及驱逐前后时点 |
| AI 与对局 | [solo-ai.js](solo-ai.js)、[ai-simulation.js](ai-simulation.js)、[battle-matrix.js](battle-matrix.js)、[多宠跑批](../reviews/2026-11-25-random-team-battles/run.js) | AI 决策、两回合推演与状态隔离、固定组合、随机配队分开看。下方给出种子复现方式 |
| 战报与预警 | [battle-report-regressions.js](battle-report-regressions.js)、[developer-pp-log.js](developer-pp-log.js) | 普通日志能读出行动和结果，开发者日志可追溯每格 PP 的来源、变化与拦截 |
| 血脉、技能正文与百科 | [bloodline-display.js](bloodline-display.js)、[skill-passive-display.js](skill-passive-display.js)、[wiki-sources.js](wiki-sources.js)、[wiki-current-rules.js](wiki-current-rules.js) | 血脉及携带被动可见，玩家原文、术语、目录及规则与来源相符 |
| 操作与动效 | [frontend-interactions.js](frontend-interactions.js)、[motion-regressions.js](motion-regressions.js) | 按钮、详情、焦点、回合提示、动画与减少动效。真实排版另用浏览器验收 |
| 设置、存档、导入 | [settings-preferences.js](settings-preferences.js)、[storage-regressions.js](storage-regressions.js)、[data-transfer.js](data-transfer.js) | 默认值、读写失败、内置技能函数保留、导入校验和回滚 |

## 浏览器与单文件

本机安装 Chrome、Edge 或 Chromium。可用 `ROCO_CHROMIUM` 指向可执行文件。每个命令独立运行。

| 场景 | 源码入口 | 单文件入口 |
| --- | --- | --- |
| 菜单、主题切换、设置、选队、战斗 | `node test/settings-menu.js` | `node test/settings-menu.js --standalone` |
| 本地同路径替换与旧存档 | `node test/settings-menu.js --file-replacement` | `node test/settings-menu.js --file-replacement --standalone` |
| 百科浏览与编辑 | `node test/wiki-menu.js` | `node test/wiki-menu.js --standalone` |

[菜单测试](settings-menu.js)常规模式启动本机 HTTP 服务。同路径替换从本地 Git 标签 `0.0.1-preview` 提取旧版，使用临时目录验证 `file:` 存档。[百科测试](wiki-menu.js)直接打开本地页面。右列读取已有的 `dist/ROCO REMAKE.html`，发布验收前先从目标提交运行 `node scripts/build.cjs --standalone`。保留最终文件的 SHA-256，上传与复核使用同一份文件。

菜单测试还检查旧档默认使用原版、界面主题（含观星台）和明暗模式独立保存、星图悬停显名，以及战斗中切换主题保留倒计时、PP 和战报。手动复查星空时，关闭减少动效，重新打开游戏，静置约 7 秒观察 RR 融入星空，再移动鼠标并点击进入。触屏先轻点星星查看名称，再点一次进入。

星空宽屏测试还覆盖竖向设置导航的上下键、四个技能序号的位置，以及加宽日志后技能改排两列。手动对照其他主题时，使用同一视口、明暗、字号、阵容与回合，等字体和过渡稳定后再截图。

[字体检查](lib/font-checks.js)由菜单测试调用。常规模式禁止外部字体，逐项切换 20 款内置字体，核对星图按钮实际渲染的字形与 320 像素宽布局。常规模式和同路径替换都验证全部 WOFF2 文件能够加载。

## 怎样读对局结果

- 1v1 矩阵双方按格轮选有 PP 的技能，直接提交回合。看 `stalled`、`exceptions` 与 `roundLimit` 三项。前两项会导致命令失败，最后一项只说明到了脚本观察上限。
- 多宠脚本的参数依次为起始种子、场数、对手策略和观察回合数。`ai` 走单机选招，`random` 从可用技能随机选。两种策略都由脚本模拟玩家选招和换宠。单场输出配队、配招、末状态和最近 8 回合。
- 正式对局无固定回合上限。发现长局时，先查双方在场与后备的存活和 PP，再看换宠限制、待结算效果和实际行动。区分可继续推进的消耗战、反复出现的相同状态和脚本异常。

```powershell
node test/battle-matrix.js
node reviews/2026-11-25-random-team-battles/run.js
node reviews/2026-11-25-random-team-battles/run.js 2026112660 1 ai 1200
```

## 维护

- [游戏资源读取](lib/game-assets.js)、[战斗测试环境](lib/harness.js)和[天气辅助](weather-helpers.js)由其他用例调用。换宠回归还引用了上面的多宠脚本。
- 新回归保留最小初始状态、操作及断言。能用正常选招入口复现的问题，至少留一条走该入口的用例。直接调用结算函数时，写清跳过了哪些步骤。
- 报告写明提交、入口、命令、预期与实测差异。长局另记种子、策略和回合数。历史探针中的 `reproduced` 只对应当时定义的现象，需结合日志解读。
