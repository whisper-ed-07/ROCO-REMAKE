# RRWIKI 战斗百科维护目录

从游戏主菜单进入 RRWIKI，可查宠物资料、战斗基础、天气与环境、异常状态、强化项目和伤害与资源。目录、来源和机制差异在这里汇总，供百科维护和主开发交接使用。 [游戏内目录](../src/data/wiki.js) · [协作约定](../COLLAB.md) · [页游来源与实装对照](RRWIKI-ROCO-RULES.md)

## 来源与编写规范

| 内容 | 正文来源 | 维护方式 |
| --- | --- | --- |
| 基础战斗元素 | 已有玩家裁定时采用本作规则；尚无裁定时采用玩家指定的百科或 Wiki 中能够核实的内容。 | 玩家页先写本作实际采用的结论，再单列页游资料的版本差异。资料缺少的细节不补写，需要改变本作规则时登记为具体问题。 |
| 玩家新增元素 | 只采用玩家已经确认的裁定，包括明确写入玩家原文的设定。 | 按裁定的适用范围写。待定口径登记在维护资料中。 [裁定登记](../OPEN-QUESTIONS.md) |
| 宠物基本数据、血脉与技能 | 对应宠物的 TXT。 | 保留原文用字、标点、换行和段落。可点击的术语保持原字，链接到对应的基础元素、血脉或技能。配置提供目录定位与稳定 ID。 [原文提取](../scripts/pet-text.cjs) · [宠物资料树](../src/data/wiki-pets.js) |

代码、机制 MD、测试和战斗日志用于核对本作当前表现，不能替代玩家裁定。资料、本作裁定和当前实现不一致时，玩家页说明实际结算与资料差异，维护页保留代码、日志和回归证据；需要玩家补定的内容写成具体问题。 [开发手册](../AGENTS.md) · [页游来源与实装对照](RRWIKI-ROCO-RULES.md) · [裁定登记](../OPEN-QUESTIONS.md)

- 摘要用一句话交代最常查的规则。小节用技能名、规则名或陈述式标题，例如「驱逐」「阵亡与替补」。
- 机制介绍用第三人称，把触发条件、作用对象和结果写在一处。选定技能、实际出招和技能命中分别表述。
- 跨回合效果在来源明确时交代计时起点、目标和换宠后的变化。复杂顺序可用编号，正文以游戏能显示的纯文本为准。
- 宠物原文中的链接交给页面渲染。修改正式原文须以获准更新的 TXT 为准。 [术语索引](../src/data/wiki.js) · [原文显示](../src/ui/wiki.js)

## 在开发者模式编辑条目

在主菜单选择「开发者·测试模式」，进入 RRWIKI，打开条目并点击「编辑条目」。可改标题、摘要及小节，小节正文用空行分段。保存后，同一浏览器从同一路径打开游戏时，普通模式也会读到这份本地覆盖。

本地覆盖用于试读。正式发布根据各类内容的来源更新仓库内置条目，宠物原文则随 TXT 构建提取。 [条目存储](../src/storage.js) · [构建脚本](../scripts/build.cjs)

## 宠物资料树

游戏内路径为「宠物资料 → 宠物名 → 宠物基本数据 → 种族值与属性／血脉／技能」。四只宠物各有一篇基本数据、一篇血脉和五篇技能原文。技能独立页使用 `pet-skill-<游戏技能 ID>`，例如创世之能为 `pet-skill-sk_cszn`。 [宠物资料树](../src/data/wiki-pets.js)

| 宠物 | 基本数据 ID | 血脉及 ID | 原文与实装证据 |
| --- | --- | --- | --- |
| 创世神钟 | `pet-profile-clock` | 不灭魂体 `pet-bloodline-clock` | [玩家 TXT](../pets/创世神钟.txt) · [机制 MD](../pets/创世神钟.md) · [回归](../test/clock-rulings.js) |
| 极影迪莫 | `pet-profile-dimo` | 明念 `pet-bloodline-dimo` | [玩家 TXT](../pets/极影迪莫.txt) · [机制 MD](../pets/极影迪莫.md) · [回归](../test/dimo-rulings.js) |
| 清灵 | `pet-profile-qingling` | 清念灵体 `pet-bloodline-qingling` | [玩家 TXT](../pets/清灵.txt) · [机制 MD](../pets/清灵.md) · [回归](../test/qingling-rulings.js) |
| 清羽 | `pet-profile-qingyu` | 清念/残脉 `pet-bloodline-qingyu` | [玩家 TXT](../pets/清羽.txt) · [机制 MD](../pets/清羽.md) · [回归](../test/regression-extras.js) |

旧宠物攻略条目保留原 ID 用于识别历史存档，当前目录入口为四只宠物的资料树。 [旧神钟与迪莫条目](../src/data/wiki-clock-dimo.js) · [旧清灵与清羽条目](../src/data/wiki-qing-pets.js) · [目录注册](../src/data/wiki.js)

## 当前可见条目

| 分类 | 条目与 ID | 资料和证据入口 |
| --- | --- | --- |
| 宠物资料 | 四只宠物的基本数据、血脉和单项技能，见上表。 | [资料目录](../src/data/wiki-pets.js) |
| 战斗基础 | 选招与技能的 PP `pp-commit`、主动换宠 `switch-turn`、回合与行动顺序 `turn-order`、选招倒计时与跳过回合 `battle-flow`、驱逐、阵亡与替补 `switch-forced`、连续招式与打断 `skill-continuations`。 | [条目](../src/data/wiki.js) · [回合](../src/battle/turn.js) · [回归](../test/switch-turn-regressions.js) |
| 天气与环境 | 总览 `weather-and-field`。天气为暴晒、阴雨、沙暴、冰雹、雷暴、疾风、圣光、血月、迷雾、陨石、星云、曙光，其中沙暴为玩家确认保留的本作自创天气。环境为暗黑城、梦境、沃土、瘴气、化境、龙阵、迷宫、铁壁、芬芳、海市蜃楼、风林火山、乐园、瞬华。 | [天气及环境条目与 ID](../src/data/wiki-weather.js) · [实装对照](RRWIKI-ROCO-RULES.md) |
| 异常状态 | 总览 `abnormal-effects`。睡眠、沉睡、麻痹、烧伤、冰冻、混乱、迷惑、恐惧、中毒、剧毒、寄生、诅咒和束缚均有独立条目；异常免疫与解除为 `status-immunity`。麻痹与束缚条目另列本作表现、页游资料差异及待裁定项。 | [异常条目与 ID](../src/data/wiki-statuses.js) · [状态管理](../src/battle/status.js) · [防控回归](../test/status-immunity-regressions.js) |
| 强化项目 | 总览 `stat-stages`。物攻、物防、魔攻、魔抗、速度、命中率、闪避率各有一篇 `stage-*`。 | [强化条目与 ID](../src/data/wiki-stages.js) · [战斗内能力](../src/battle/model.js) · [回归](../test/stat-stage-regressions.js) |
| 伤害与资源 | 命中、必中与闪避 `hit-and-dodge`、威力伤害、固伤与暴击 `damage-and-critical`、护盾、减伤与限伤 `damage-protection`、精力回复与治疗倒置 `healing-and-inversion`、属系克制与本系加成 `element-matchups`、双损、删 PP 与回复规则 `pp-effects`。 | [条目](../src/data/wiki-battle.js) · [战斗上下文](../src/battle/context.js) · [PP 日志](../test/developer-pp-log.js) |

本批规则回归 [本作规则测试](../test/wiki-current-rules.js) 同时核对暴晒、阴雨、疾风、沙暴、束缚和麻痹的 Wiki 正文与引擎表现；[宠物原文回归](../test/wiki-sources.js) 继续核对四宠目录、24 个 TXT 原文页和术语链接。普通入口与单文件版的 [浏览器回归](../test/wiki-menu.js) 覆盖 89 篇目录、桌面与 320 像素窄屏、开发者编辑及本批差异条目。

## 历史实装核对

下列已归档的检查用于追踪引擎。当前百科的来源和已知差异见 [页游来源与实装对照](RRWIKI-ROCO-RULES.md)。

### 跨宠物交互

| 交互 | 核对进度 | 证据入口 |
| --- | --- | --- |
| 清翎覆尘与轻风散魂、封灵千噬、化念作刃、创世之能、极影光幕、清念沉脉和微灵封体 | 核对了按实际用招带出的段数、打断对象、仍按自身计时的效果。光幕加速到期复测通过。 | [玩家最新裁定](../OPEN-QUESTIONS.md) · [清羽](../pets/清羽.md) · [核心回归](../test/core-regressions.js) · [防控回归](../test/status-immunity-regressions.js) |
| 残风临霜遇到迪莫防控、残脉反弹或神钟致死保护 | 已核对光幕防控覆盖冰冻及反弹回施；驱逐、保命和新入场者的其他组合待核对。 | [防控回归](../test/status-immunity-regressions.js) · [换宠回归](../test/switch-turn-regressions.js) · [清羽补充回归](../test/regression-extras.js) |
| 清灵的免疫和封锁遇到神钟回溯、清羽原初减伤 | 待核对威力免疫与逆流终结、已有临时防御与固有能力是否保留，以及前后手保护下的目标改写。 | [交互复查](../reviews/2026-11-25-mechanic-interactions/README.md) · [清灵回归](../test/qingling-rulings.js) |
| 降华与属系改写、场地、沉脉 | 待核对原系封技、光系覆盖、清翎主系转换、命中和未命中时的永久削弱、场地召唤计数。 | [极影迪莫](../pets/极影迪莫.md) · [清羽](../pets/清羽.md) · [迪莫回归](../test/dimo-rulings.js) |
| 跨回合目标追踪 | 待核对万古的输出记录及治疗目标、沉脉锁定 PP 对象及削弱目标、创世换宠后速度与吸取对象、明念离场终止。 | [回合](../src/battle/turn.js) · [核心回归](../test/core-regressions.js) · [清灵回归](../test/qingling-rulings.js) |
| 清羽和清灵的治疗倒置遇到降华回复加成、神钟固伤反转或互相倒置 | 待核对来源适用范围、实际生效比例、最高单段、净治疗、血脉被动与来源重叠。 | [战斗上下文](../src/battle/context.js) · [宠物状态](../src/battle/model.js) · [PP 日志回归](../test/developer-pp-log.js) |

## 首批核对记录

首批于 2026-11-27 核对，战斗基线为 `d4f5bb1`。

### 选定技能时消耗 PP

- 玩家选定技能时消耗 PP，AI 在回合开始效果生效前消耗 PP。只要技能还有 PP 且未被封禁，就可以选用。剩余 PP 少于所需数量时，只消耗剩余的 PP。 [开发手册](../AGENTS.md) · [战斗回合](../src/battle/turn.js) · [变更记录](../CHANGELOG.md)
- 轮到宠物行动时，仍需核对双方在场及存活情况、控制和技能封禁。对手先手把已选技能的 PP 删到 0，不影响该技能出招。被催眠、驱逐或未命中时，已消耗的 PP 不会返还。 [核心回归](../test/core-regressions.js) · [测试模式 PP 日志](../test/developer-pp-log.js)
- 回归用例检查双方在回合开始效果生效前已消耗 PP、出招时不重复消耗、选定技能时就确定消耗倍数，以及只剩 1 PP 时仍可选定并使出该招。 [核心回归](../test/core-regressions.js) · [测试模式 PP 日志](../test/developer-pp-log.js)

### 主动换宠基础先手值 8

- 主动换宠占用本回合行动，换宠方保留技能 PP，对手选招照常消耗 PP。换宠固定 8，对手技能带入有效先手值。同值比较换下前宠物的有效速度。梦境反转比较方向。 [开发手册](../AGENTS.md) · [回合排序与换宠执行](../src/battle/turn.js)
- 普通场地中，先手值 9 的对手技能先打旧宠，先手值 7 的对手技能打新宠。换宠若先完成，进场效果先结算。两者同为 8 时，旧宠速度较高可先换，较低时由旧宠先挨打。梦境探针中，换宠 8 先于技能 9 结算。 [换宠回归](../test/switch-turn-regressions.js)
- 束缚、换宠锁、冰冻、睡眠、沉睡和恐惧都能阻止主动换宠，行动执行时再次检查。冰冻、睡眠、沉睡和恐惧期间也无法选招；游戏显示受控原因，等对手行动和战报展示完毕后自动进入下一回合。恢复行动时重新获得 20 秒选招。驱逐与阵亡替补照常结算。 [换宠回归](../test/switch-turn-regressions.js) · [操作栏](../src/ui/battle.js)

### 异常、防控与寄生

- 共3 要求按官方共存规则处理。Q6 已登记游戏采用的两组互斥和独立束缚。烧伤、冰冻、麻痹、睡眠、沉睡、恐惧、混乱为一组，中毒与寄生为另一组。成功新施加的同组异常覆盖旧种类，跨组可共存，束缚可同时存在。重新施加同一种已存在的异常保持原计时，技能仍按施加成功处理。免疫先于互斥判定，被免疫的尝试保留原异常。 [玩家答复](../reviews/2026-11-24-pet-mechanics/玩家答复-2026-11-25.txt) · [Q6](../OPEN-QUESTIONS.md) · [异常回归](../test/status-immunity-regressions.js)
- 通用净化可移除已生效寄生，通用防控可阻止新寄生。只免疫列出的特定异常时，寄生仍可生效。依据技能或血脉的具体范围判断束缚。神钟携带创世之能时只防束缚、恐惧、睡眠和冰冻，该招 PP 为 0 即扩展至包括寄生在内的所有异常，PP 恢复立即收窄。 [状态管理](../src/battle/status.js) · [创世神钟](../pets/创世神钟.md) · [防控回归](../test/status-immunity-regressions.js)
- 极影光幕与降华、明念各自管理防控。微灵封体的永久防控保留至万念的短期防控结束后。清翎打断化念时，极影光幕的防控和速度仍按时到期。睡眠可被威力招命中唤醒，沉睡继续，残念余梦追踪原目标同一次沉睡，换下仍锁，解除该次沉睡或阵亡才解锁。 [防控回归](../test/status-immunity-regressions.js) · [补充回归](../test/regression-extras.js) · [Q7](../OPEN-QUESTIONS.md)

### 实际先手值与梦境

- 基础先手值为 8 加面板偏移。回合排序将迷雾的幽灵系加速、梦境中的清翎覆尘条款和沉脉永久削弱用于实际值。迪8 确认梦境反转排序方向，代码也反转了同先手时的速度比较。 [玩家答复](../reviews/2026-11-24-pet-mechanics/玩家答复-2026-11-25.txt) · [回合排序](../src/battle/turn.js) · [清翎覆尘机制](../pets/清羽.md)
- 用现有 Node 引擎夹具创建会记录实际发动顺序的两招。双方先手值同为 8、有效速度同为 200 时，普通场地和梦境均由玩家先动。速度为玩家 200 对对手 220 时，普通场地对手先动，梦境玩家先动。速度保持该差距、先手值变为玩家 9 对对手 7 时，普通场地玩家先动，梦境对手先动。六种结果均有「先行动」日志。 [引擎夹具](../test/lib/harness.js) · [同先手速度回归](../test/stat-stage-regressions.js) · [换宠排序回归](../test/switch-turn-regressions.js)

### 七项强化与当前命中判定

- 七项强化从零开始，每项范围为 −6 至 +6，物攻、物防、魔攻、魔防和速度的等级用于能力值修正。速度为 200 时，用战斗上下文提升速度 1 级，实际速度为 300。回归覆盖命中、闪避的增减、回溯、负面强化免疫及清念沉脉统计。 [能力值](../src/battle/model.js) · [强化回归](../test/stat-stage-regressions.js)
- Q8 仍缺概率公式。用现有 Node 引擎夹具施放普通 70% 命中技能，把双方等级分别设为命中 +6 对闪避 −6、命中 −6 对闪避 +6。两组固定抽样 0.69 时均命中，0.71 时均未命中。当前普通概率分支使用技能面板，技能特判另有入口。 [裁定登记](../OPEN-QUESTIONS.md) · [引擎夹具](../test/lib/harness.js) · [命中判定](../src/battle/turn.js)

### 验证命令

下表保留首批核对时的结果。当前验证见[测试索引](../test/README.md)。其中旧机制交互探针假定双方无 PP 后还能持续提交 40 回合，现行 Q3 会使该用例在第 1 回合判平。用[平局回归](../test/regression-extras.js)验收该规则，复查过程见[测试评估](../reviews/2026-12-12-test-audit/README.md)。

| 命令 | 结果 |
| --- | --- |
| `node test/core-regressions.js` | 46 项通过，覆盖选招时消耗 PP、未出招的原因、控制阻断、连续技能和清翎打断。 |
| `node test/switch-turn-regressions.js` | 9 项通过，覆盖先手值 7／8／9、有效速度平局规则、梦境、主动换宠取消和驱逐。 |
| `node test/status-immunity-regressions.js` | 23 项通过，覆盖寄生净化、免疫、互斥、显示及各来源到期。 |
| `node test/developer-pp-log.js` | 10 项通过，覆盖冰冻前已消耗的 PP 和各技能的 PP 变化来源。 |
| `node test/regression-extras.js` | 29 项通过，覆盖所有技能耗尽 PP、睡眠与沉睡、残念换宠锁、双损和三损等交互。 |
| `node test/stat-stage-regressions.js` | 6 项通过，覆盖七项等级和同先手时的有效速度。 |
| `node reviews/2026-11-25-random-team-battles/probes.js` | 复现 Q9，回合末替补的限伤、减伤和治疗倒置各从 3 变 2。光幕加速回到 1。创世之能归档用例后两回合均未出招，需用下文步骤带出末段。 |
| `node reviews/2026-11-25-mechanic-interactions/probes.js` | 历史探针涵盖逆流历史精力差值偏差，以及双方最后一只宠物耗尽 PP 后一直未出招，到第 40 回合仍未结束。 |

## 第二批核对记录

第二批以 `25920f9` 核对，游戏内条目扩充至 28 篇。

- 通用结算的定向探针核对了 200 点单段伤害先限为 80、减伤 25% 成 60、扣除 30 护盾后实损 30，以及治疗 100 倒置 30% 后净回复 40。另核对本系与暴击各乘 1.5、沙暴与冰雹掉血及免伤属系、寄生治疗转给当前对手。 [通用结算条目](../src/data/wiki-battle.js) · [伤害判定](../src/battle/status.js) · [承伤与治疗](../src/battle/model.js) · [天气](../src/battle/weather.js)
- 神钟回归和定向探针核对创世时期灭世使用 170 威力、临时物攻 +3 和 200 治疗。迪莫回归核对重标叠印、删空即时降华、原神系封技、三损与后手梦境。瞬华探针复核光系加速、先手治疗和抵抗追加。 [神钟与迪莫条目](../src/data/wiki-clock-dimo.js) · [神钟回归](../test/clock-rulings.js) · [迪莫回归](../test/dimo-rulings.js)
- 清灵回归覆盖微灵累积、按整回合最高单段倒置、封灵带出、万古遗恨换宠取样。清羽在核心和补充回归复核切换窗口、轻风与残念暂时清空 PP 后的恢复条件、清翎改系和打断、残念沉睡锁、沉脉取样及释放后削弱。万念俱灰后手治疗沿用灵5，当前无 TXT 所写 400 上限。清念翼系的后续四回合同时治疗自己与当前对手。轻风散魂整招仍进入 100 命中分支，见清羽机制边界。 [清灵与清羽条目](../src/data/wiki-qing-pets.js) · [清灵回归](../test/qingling-rulings.js) · [核心回归](../test/core-regressions.js) · [补充回归](../test/regression-extras.js) · [清羽机制](../pets/清羽.md)

| 继续确认的边界 | 可复现的当前表现 |
| --- | --- |
| 旧版克制表的 0 倍保底（已修正） | 类型表已按页游表修正，当前没有 0 倍相性格；明确的威力免疫仍走独立入口。 [属系表](../src/data/elements.js) · [威力判定](../src/battle/status.js) |

## 复查差异与交接

### 交主开发窗口

| 差异 | 设计依据 | 当前表现及复现 |
| --- | --- | --- |
| 创世之能末段无条件清空本招（已修复） | 原文将回复精力和清空本招一起放在精力低于 30% 的条件内。 [玩家 TXT](../pets/创世神钟.txt) | 旧版本曾在高于 30% 时带出末段并清空 PP。现已验证满精力、恰好 30% 时保留本招 PP，低于 30% 时才同时回血和清空。 [神钟裁定回归](../test/clock-rulings.js) · [末段结算](../src/battle/effects.js) |
| 逆流而行用未截断精力计算固伤（已修复） | 原文写「（回溯前后双方精力差值）」。 [玩家 TXT](../pets/创世神钟.txt) | 迪莫带明念记录 598 精力快照，标记结束后当前上限和实际精力均为 548。回溯前后实际精力均为 548，旧回溯函数返回差值 50，现已修正为 0。 [长局探针](../reviews/2026-11-25-mechanic-interactions/probes.js) · [回溯实现](../src/battle/context.js) |

### 交玩家裁定或复测

| 编号 | 回报给主开发窗口的问题与当前证据 |
| --- | --- |
| Q1 | 何时恢复重衍纪元的先手未受伤全队回 2 PP 分支？恢复时「未受伤」是否包含该回合施放前的天气、异常和被动伤害？当前仍是先手回溯后存活、后手回溯后阵亡。 [玩家 TXT](../pets/创世神钟.txt) · [神钟技能](../src/pets/clock.js) |
| Q2 | 现行明念与降华是否在多宠／Little Roco 对战中仍形成无法消耗的回复循环？先记录镜像的回合数和 PP 变化，再决定是否提数值裁定。固定单招镜像归档探针在第 60 回合仍未结束。 [长局探针](../reviews/2026-11-25-mechanic-interactions/probes.js) · [单机 AI](../src/battle/ai.js) |
| Q3（已落实） | 回合末双方仅剩末位、技能 PP 全空且没有能继续改变局面的效果时判平局。仍有后续效果或可用 PP 时继续，150 回合只作测试采样上限。 [补充回归](../test/regression-extras.js) |
| Q8 | 命中与闪避从 −6 到 +6 各级的倍率是什么，双方等级如何合并，普通面板 100% 如何受修正？当前有等级变化，技能命中判定使用技能面板和技能特判。 [强化回归](../test/stat-stage-regressions.js) · [命中判定](../src/battle/turn.js) |
| Q9 | 回合末入场的替补是否消耗自身原有的一回合限伤、减伤或治疗倒置？主动换宠是否同样消耗，或按入场后实际在场的结算窗口决定？已有三类效果各 3 回合的替补在回合末上场后同时变成 2。 [替补探针](../reviews/2026-11-25-random-team-battles/probes.js) · [场地与效果计时](../src/battle/weather.js) |
| Q10 | 逆流终结以实际出招、威力招通过命中判定、还是造成正数威力伤害为门槛？当前基础威力大于零且通过命中判定便可触发，即使威力伤害被免疫。 [结算](../src/battle/turn.js) · [交互复查](../reviews/2026-11-25-mechanic-interactions/README.md) |
| Q11 | 哪些技能召唤疾风、默认持续几回合？疾风的同先手翼系优先与先动伤害增幅已实现，清翎覆尘联动保留。 [清羽机制](../pets/清羽.md) · [补充回归](../test/regression-extras.js) |
| Q12 | 最近 24 回合全队 PP 总量最低的快照并列时，取哪一个回合？当前取时间最早的一份。 [PP 回溯](../src/battle/context.js) |

待核对范围从通用目录和四宠列表继续推进。将新增复现与裁定填回对应条目，再更新游戏内说明。 [裁定登记](../OPEN-QUESTIONS.md)
