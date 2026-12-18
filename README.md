<p align="center">
  <a href="https://whisper-ed-07.github.io/ROCO-REMAKE/"><img src="docs/readme/cover.jpg" width="100%" alt="ROCO REMAKE · 从那年夏天，到这片星空。"></a>
</p>

<p align="center">
  <strong><a href="https://whisper-ed-07.github.io/ROCO-REMAKE/">在线游玩</a></strong> · <strong><a href="https://github.com/whisper-ed-07/ROCO-REMAKE/releases/download/V0.0.1-Omega/ROCO-REMAKE.html">离线下载</a></strong> · <a href="https://github.com/whisper-ed-07/ROCO-REMAKE/issues">反馈问题</a> · <a href="https://github.com/whisper-ed-07/ROCO-REMAKE/discussions">社区讨论</a>
</p>

<p align="center">
  <a href="https://github.com/whisper-ed-07/ROCO-REMAKE/releases"><code>ROCO REMAKE V0.0.1 Omega</code></a>　<code>单机对战</code>　<code>支持离线</code>
</p>

## 关于 ROCO REMAKE

ROCO REMAKE 是一款宠物回合制对战游戏，游戏内核机制参考了《洛克王国》（页游）的相关设定。

在这里，你可以自由搭配宠物与技能，体验原创的战斗机制，设计属于自己的宠物，并通过游戏内置的 RRWIKI 探索各项战斗规则。

## 写在前面

> “生活是没有太多观众的，我们所需要的就是做自己。”

即使这个项目不会吸引多少人关注，也不会得到 Star（毕竟是个陈年老页游的二创了 hhh），看起来是个毫无前景与价值的东西，但是我还是会认真去做的。

就当是为了曾经的梦想吧。

## 游戏画面

![星空主题的第 2 回合，清羽对阵清灵，右侧显示刚才的战报](docs/readme/battle.jpg)

清羽对阵清灵，第 2 回合。双方都处于治疗倒置状态。接下来是继续出招，还是换一只宠物上场？

| 星空大厅 | 宠物管理 |
| :---: | :---: |
| [![星空大厅与星座入口](docs/readme/menu.jpg)](docs/readme/menu.jpg) | [![素金主题下的宠物管理](docs/readme/pets.jpg)](docs/readme/pets.jpg) |
| **选择出战队伍** | **RRWIKI 星图百科** |
| [![观星台主题的队伍顺序与首发](docs/readme/team.jpg)](docs/readme/team.jpg) | [![观星台主题的百科星图](docs/readme/wiki.jpg)](docs/readme/wiki.jpg) |

[ROCO REMAKE V0.0.1 Omega](https://github.com/whisper-ed-07/ROCO-REMAKE/releases/tag/V0.0.1-Omega) 支持原版、素金、星空和观星台四套主题，可在「设置 → 显示与阅读」里切换。

## 游戏特色

详见游戏内 RRWIKI。

## 从专栏到游戏

从 2020 年 1 月起，我回归洛克王国，不久后开始写自制宠物技能。直到 2020 年 7 月，首个基于游戏内宠物自制改编的作品[《**洛克王国星辰剑客超进化星灵剑圣（自制）**》](https://www.bilibili.com/read/cv6949266)（cv6949266）被我发表在 B 站。这也是早期我最满意的自制作品之一。

随后的两年内，截至 2022 年 6 月，我独自设计了大约 70 篇宠物（的技能），其中有 20 余篇我颇为满意，将会在后续加入我的 ROCO REMAKE。

那时，将我设计的机制做进游戏还是个遥不可及的梦想，如今回望过去和群友讨论的日子，恍如隔世啊。

下面四只宠物已经可以在游戏里配招、上场。

| 宠物 | 早期设计 | 在游戏里试试 |
| --- | --- | --- |
| 清羽 | [B 站原稿](https://www.bilibili.com/read/cv15901261) | 同时带上清翎覆尘和残风临霜，交换两招的位置，看看首格如何决定开场形态。 |
| 清灵 | [B 站原稿](https://www.bilibili.com/read/cv15766200) | 用微灵封体清掉双方护盾，再观察万念俱灰的伤害。 |
| 极影迪莫 | [B 站原稿](https://www.bilibili.com/read/cv15127825) | 让明念标记对手，留意接下来每回合各招的 PP。 |
| 创世神钟 | [B 站原稿](https://www.bilibili.com/read/cv15270027) | 在队友损失精力后使用逆流而行，对照战报查看回溯前后的精力差。 |

## 开始游玩

| 方式 | 第一步 |
| --- | --- |
| [在线游玩](https://whisper-ed-07.github.io/ROCO-REMAKE/) | 打开网页，进入单机模式。 |
| [离线下载](https://github.com/whisper-ed-07/ROCO-REMAKE/releases) | 下载对应版本的 `ROCO-REMAKE.html`，双击打开。 |
| 源码运行 | 下载并解压完整仓库，双击根目录的 `ROCO REMAKE.html`，保留同级 `src/` 目录。 |

第一次玩，可以选清羽作为首发，给对面选清灵。确认双方队伍后开始对战，点击技能旁的「i」查看详情。普通选招有 20 秒，打开换宠面板时也会计时。

**保留存档**　宠物、技能、配招与设置保存在当前浏览器。更换设备或在网页版和下载版之间切换时，先打开「设置 → 数据管理」导出 JSON，再到新环境导入。确认覆盖前可下载现有数据的备份。

## 开发计划

游戏将加入联机模式，PC 端与移动端也将同步开发。

未来，本项目还会开源原始版本 **OPEN ROCO REMAKE**。

## 开发与贡献

遇到战斗异常时，请在[问题反馈](https://github.com/whisper-ed-07/ROCO-REMAKE/issues)里附上版本、双方配招、出问题的回合和战报。想聊宠物设计或玩法，可以到[社区讨论](https://github.com/whisper-ed-07/ROCO-REMAKE/discussions)分享想法。

<details>
<summary>本地构建与测试</summary>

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
| 查看项目结构与开发风险 | [开发问题记录](reviews/2026-12-14-architecture/README.md) |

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

### Little Roco V0

V0 根据玩家当前宠物本局实际使出的技能次数和最近一招预测出招。它在战局副本里比较可用技能与主动换宠，不读取玩家本轮提交的动作。主动换宠后有招可用时至少留场一轮，阵亡替补沿用队伍顺序。

[两回合推演](src/battle/simulation.js)复用正式回合结算。第一回合枚举玩家可用技能，并在允许换宠时加入精力比例最高的一只后备作为候选。第二回合按新局面用[估值策略](src/battle/ai.js)为双方各选一个行动。每组行动使用一条独立的确定性随机序列。评估存活、精力、护盾、PP、强化和控制，两个回合的权重分别为 35% 和 65%，提前结束时直接采用胜负结果。对手耗空 PP 且近八回合难以压低精力时，优先尝试其他对位。

新增普通技能可直接使用威力、类别、先手、命中、异常和 PP。内置脚本的随机判定用 `battleRandom()`，持续回调通过 `bindBattleEffect(callback, ...dependencies)` 显式传入可变依赖，避免在闭包中捕获真实宠物、技能或上下文。推演同步运行，技能只应操作战斗数据，不能写存档、操作界面或启动定时器。未注册的脚本默认回退到估值，只有确认遵守这些约定的扩展才可声明 `simulationSafe: true`。存在未绑定的持续回调时也回退到估值。

特殊技能可在技能对象上加 `aiPlan: { fixed: 120, heal: 80, utility: 20 }`，分别估计固伤、回复和额外收益。也可设置 `power`、`status` 与 `statusValue`。这些值只影响 V0 的估值。参见[决策测试](test/solo-ai.js)和[推演隔离测试](test/ai-simulation.js)。

### 按改动选择测试

改动源码或构建输入，先运行 `node scripts/build.cjs --check` 和 `node test/static-checks.js`。再按[回归测试索引](test/README.md)选择对应的机制、战报、界面、存档或百科用例。

- 战斗调整先复现具体回合，再跑单宠矩阵。涉及替补、换宠或 AI 时，加跑多宠对局并记录种子。达到测试回合上限的样本另行复查，详见[测试评估](reviews/2026-12-12-test-audit/README.md)。
- 界面交互用真实浏览器核对。涉及启动、路径或存档时，检查同路径旧档替换。发布前单独验证导出的文件。
- 纯文档改动检查 UTF-8、本地链接和 `git diff --check`。

</details>

## 开源许可与版权

本项目仅将程序代码按 [MIT 许可证](LICENSE) 开源。原创宠物与技能设定及其原文由作者保留版权，另行授权。内置字体遵循 [SIL Open Font License 1.1](src/fonts/OFL.txt)，详见[字体来源](src/fonts/README.md)。第三方作品的相关权利归各自权利人所有。详见[版权与许可范围](COPYRIGHT.md)。

## 致谢与作者寄语

> 感谢曾经与我共同畅想机制的群友们，也感谢每一位能够看到这里的小洛克们。

<p align="right">— whisper_ed　·　<a href="https://space.bilibili.com/490920902">哔哩哔哩</a> · <a href="https://github.com/whisper-ed-07">GitHub</a></p>

![从那年夏天，到这片星空。](docs/readme/ending.jpg)
