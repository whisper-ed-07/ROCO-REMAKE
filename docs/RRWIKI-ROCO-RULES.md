# RRWIKI 页游战斗规则核对

2026-12-02 玩家指定用灰机 Wiki 的三篇资料改写对应的百科条目，主开发负责同步战斗实现。游戏内所写的页游数值按三篇正文取值，涉及当前行为的差异标为「待同步」。开工时主副本提交为 `e1d6016`，场地实现和相关文档另有进行中的改动。 [天梯赛基础教程](https://rocokingdom.huijiwiki.com/wiki/%E6%94%BB%E7%95%A5%EF%BC%9A%E5%A4%A9%E6%A2%AF%E8%B5%9B%E5%9F%BA%E7%A1%80%E6%95%99%E7%A8%8B) · [属性](https://rocokingdom.huijiwiki.com/wiki/%E5%B1%9E%E6%80%A7) · [能力](https://rocokingdom.huijiwiki.com/wiki/%E8%83%BD%E5%8A%9B)

| 涉及条目 | 页游资料所写的规则 | 当前实现与交接 |
| --- | --- | --- |
| `turn-order` | 天气按全场回合计时，施放当回合算第 1 回合。通常先比技能先手，再比宠物速度，换宠为 8 速。 | 核心排序和天气递减已有对应行为。教程中的单方计时以技能为例，重制版的各招另有具体时点。 [回合](../src/battle/turn.js) · [场地](../src/battle/weather.js) · [换宠回归](../test/switch-turn-regressions.js) |
| `damage-and-critical` | 基础威力伤害读取实际攻防、属性倍率和 0.8 至 1 的随机因子。 | 当前普通威力伤害的随机因子从 0.85 起，且各段实现有自己的取整顺序。教程给的是基础式，暴击、本系、护盾等仍按对应规则核对。 [通用伤害](../src/battle/context.js) · [备用伤害](../src/battle/status.js) |
| `element-matchups` | 双克、单克、普通、单抗、双抗对应 3、2、1、1/2、1/3。星云反转非神系的克制与抵抗。神系打非神系都是 2 倍。 | 开工基线用单个 `element`。主开发的并行改动已出现副属性字段和双系倍率计算，完整克制表与星云按其交付验证。灰机《属性》给出常规与双重关系的分档，单克与单抗同时存在的组合须按完整页游表核对。 [克制表与计算](../src/data/elements.js) · [宠物模型](../src/battle/model.js) |
| `stat-stages` 及各能力条目 | 《能力》给出六项常规能力的面板计算并列出三项战斗概率。教程给出的能力强化从 +1 的 1.5 倍到 +6 的 4 倍，负面等级用相应倍率相除。《能力》还记载离场或战斗结束时清除能力变化。 | 五项实际能力已有这些等级倍率。培养项、完整面板公式与通用离场清强化待同步。面板算法改动需复核旧存档和宠物编辑器中的数值换算。 [面板计算](../src/data/elements.js) · [战斗内能力](../src/battle/model.js) · [离场处理](../src/battle/turn.js) · [强化回归](../test/stat-stage-regressions.js) |
| `hit-and-dodge`、`stage-accuracy`、`stage-evasion` | 《能力》说明攻击方命中与防守方闪避参与判定。 | 两项等级已可增减和统计，当前普通命中分支使用面板和特判。三篇资料未给每级倍率、两边等级的合并办法或与必中技能的交互细则，留在 Q8。 [命中流程](../src/battle/turn.js) · [裁定登记](../OPEN-QUESTIONS.md) |

2018 年教程还记载「强制先手」。受控阵亡后，替补下一招若快于对手，可能扣费而无法发动。这个页游历史行为需与现行规则单独核对，当前百科的阵亡与补位介绍依照玩家已有裁定。 [教程的出招顺序](https://rocokingdom.huijiwiki.com/wiki/%E6%94%BB%E7%95%A5%EF%BC%9A%E5%A4%A9%E6%A2%AF%E8%B5%9B%E5%9F%BA%E7%A1%80%E6%95%99%E7%A8%8B) · [替补规则](../src/data/wiki.js)

引擎同步时可分别用火打草冰检查 `3` 与星云下的 `1/3`，用神水打火冰检查两种场地均为 `2`，再用被神火抵抗的草系技能检查两种场地均为 `1/2`。同一攻击的威力段、附带异常和基于克制触发的血脉要读取一致的防守属系。 [属性](https://rocokingdom.huijiwiki.com/wiki/%E5%B1%9E%E6%80%A7) · [伤害与异常](../src/battle/turn.js) · [创世神钟](../src/pets/clock.js)
