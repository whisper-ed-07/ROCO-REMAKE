# ROCO REMAKE

宠物回合制对战游戏 · `V0.0.1-Beta`

游戏唯一网址为 [whisper-ed-07.github.io/ROCO-REMAKE](https://whisper-ed-07.github.io/ROCO-REMAKE/)。网页使用已发布的版本，以下操作按本地开发版说明。下载或克隆完整项目后，可直接双击 [ROCO REMAKE.html](ROCO%20REMAKE.html)，保留同级 `src/` 目录即可离线游玩。

## 开始游戏

1. 在 **「宠物与技能」** 查看清羽、清灵、极影迪莫和创世神钟的数值、血脉与 20 个内置技能。可编辑自定义宠物和技能。每队最多 6 只，每只最多携带 4 招。
2. 在 **「单机模式」** 选择双方队伍，调整首发与后备顺序，确认对手「Little Roco V0-Preview」。大厅保留本次队伍。联机暂未开放。
3. 点击技能旁的 **「i」** 查看详情，内置技能使用玩家 TXT 正文。血脉支持悬停或点击查看，可在设置中改为仅点击。
4. 宠物能行动时有 **20 秒** 选招或换宠。选定技能时消耗 PP。打开换宠面板或战斗内的显示设置时继续计时，超时从当前可用技能中等概率选一招。
5. 能行动但没有可用技能时，可选择 **「跳过本回合」** 或在允许时换宠。冰冻、睡眠、沉睡和恐惧期间无法选招或换宠。对手行动和战报展示完毕后，游戏自动进入下一回合。正式对战无固定回合上限。

**「设置 → 显示与阅读 → 界面主题」** 可选原版（默认）、素金或星空。大厅和战斗内都能切换，明暗模式独立保存。切换主题不重开对局，选招倒计时继续。

星空开场点击任意位置进入。大厅右上角的星星是设置，中央金色主星进入对战。悬停或用 Tab 聚焦可查看名称，触屏轻点一次查看、再点一次进入。设置、选队和对战沿用夜空，阅读面板跟随明暗模式，操作名称始终可见。开启「减少动效」后星空静止，RR 保持金色。

同页可分别切换中文和英文字体。每种语言内置 10 款[离线字体](src/fonts/README.md)，也可选择系统字体。自定义名称里的生僻字若不在字库中，由设备字体补齐。

**「开发者·测试模式」** 可查看和复制完整战报，逐格追踪 PP 的变化、来源和拦截原因。设置可调整字号、战斗节奏、精力百分比、日志宽度和跟随方式，也可启用 1–4 选招快捷键。

自定义宠物、技能、配招和设置**保存在浏览器中**。继续游玩请使用同一浏览器配置和同一文件路径。更换设备或移动文件前，先在「数据管理」导出 JSON。导入前可查看覆盖范围并备份当前数据。

## 开发

| 要做的事 | 从哪里开始 |
| --- | --- |
| 了解开发约定和进度 | [开发手册](AGENTS.md) · [协作分工](COLLAB.md) · [项目规划](PLANNING.md) · [变更记录](CHANGELOG.md) |
| 查规则或新增宠物 | [裁定登记](OPEN-QUESTIONS.md) · [RRWIKI](docs/RRWIKI.md) · [新增宠物流程](specs/PET-CREATION-FLOW.md) · [宠物实现](src/pets/) |
| 核对现有宠物 | [清羽](pets/清羽.md) · [清灵](pets/清灵.md) · [极影迪莫](pets/极影迪莫.md) · [创世神钟](pets/创世神钟.md) |
| 修改对战和存档 | [战斗](src/battle/) · [内置数据](src/data/) · [存档](src/storage.js) |
| 修改界面 | [入口模板](src/index.html) · [启动](src/main.js) · [界面](src/ui/) · [样式](src/styles/) |
| 维护正式主题 | [偏好与切换](src/ui/settings.js) · [主题样式](src/styles/themes/) · [星空背景](src/ui/sky.js) · [星图大厅](src/ui/constellation.js) |
| 比较界面方案 | [独立主题预览](design/README.md) 使用 `node design/build-preview.cjs` 生成，不参与游戏打包 |
| 核对历史材料 | [验收与复现](reviews/) · [待处理归档](archive-pending/README.md) |

### 构建

在仓库根目录使用 Node.js 22 或更新版本。日常改动写在 `src/` 或相应构建输入中。修改入口模板、[加载清单](scripts/build.cjs)、[原文提取](scripts/pet-text.cjs)、玩家 TXT 或[字体清单](src/fonts/sources.json)后重新构建。

```powershell
# 生成根目录 HTML、宠物原文数据和本地字体样式表
node scripts/build.cjs
# 核对上述生成物和字体文件
node scripts/build.cjs --check
# 导出可独立打开的 dist/ROCO REMAKE.html
node scripts/build.cjs --standalone
```

**发布单文件前**，从目标提交重新导出，完成[单文件验证](test/README.md#浏览器与单文件)并记录 SHA-256。经玩家授权，将同一份文件以 `ROCO-REMAKE.html` 为名上传至 Release。[网页部署](.github/workflows/pages.yml)读取该附件。`--check` 不检查 `dist/` 和线上文件。

### 按改动选择测试

改动源码或构建输入，先运行 `node scripts/build.cjs --check` 和 `node test/static-checks.js`。再按[回归测试索引](test/README.md)选择对应的机制、战报、界面、存档或百科用例。

- 战斗调整先复现具体回合，再跑单宠矩阵。涉及替补、换宠或 AI 时，加跑多宠对局并记录种子。达到测试回合上限的样本另行复查，详见[测试评估](reviews/2026-12-12-test-audit/README.md)。
- 界面交互用真实浏览器核对。涉及启动、路径或存档时，检查同路径旧档替换。发布前单独验证导出的文件。
- 纯文档改动检查 UTF-8、本地链接和 `git diff --check`。
