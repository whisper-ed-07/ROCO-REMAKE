# 战斗中文用词盘点

基线为 `000e28d`。主仓库共扫描 249 个文本文件，含未跟踪的分享版和旧工作目录，排除 Git 内部数据。另核对桌面的《RR-好友联机技术方案》。此表供逐项定用词。候选词按语境人工挑选，下面的数量按实际字面搜索计算。

优先看「资源与行动」和「效果与战报」。技能名称、玩家 TXT 及已有裁定中的专用说法单独看。同一个词在技术说明和对战界面可以有不同写法。

## 资源与行动

| 候选词 | 现有片段与出处 | 建议说法 |
| --- | --- | --- |
| 扣费、中段加扣、额外扣费 | 「第…回合选招扣费」 [turn.js](../../src/battle/turn.js) | 选定技能时消耗 PP。连招第 2 回合额外消耗 1 PP。 |
| 预扣、预付、已支付、已付费、付费动作 | 「选招与预扣 PP」 [wiki.js](../../src/data/wiki.js) | 选定技能就消耗 PP。已选的招式即使后来被对手删至 0 PP，也仍可使出。 |
| 实扣、不补扣 | 「剩余 PP 不足，实扣」 [turn.js](../../src/battle/turn.js) | 只剩 1 PP，本次消耗 1 PP。已选好的招式不再额外消耗 PP。 |
| 空过 | 「本回合没有选定可用行动，空过。」 [turn.js](../../src/battle/turn.js) | 主动选择写「跳过本回合」。技能全空写「所有技能的 PP 已耗尽，本回合没有出招」。受控写「清羽被冰冻了，本回合无法行动」。 |
| 免删、禁回、删回 | 「免疫常规删回 PP」 [qingling.js](../../src/pets/qingling.js) | 按技能规则分别写「其他技能无法删除这招的 PP」「这招的 PP 只能由……回复」。保留常规删除与强制清空的区别。 |
| 删对方全体、删对手全体 | 「删对方全体1PP」 [qingling.js](../../src/pets/qingling.js) | 「对方在场宠物的每个技能各失去 1 PP」。遇到保护或 PP 已经为 0 时，战报按实际减少量写。 |
| 空 PP 技能、首格空 PP、空 PP 技能数 | 「首格空 PP 时切换伤害边界」 [qingling.js](../../src/pets/qingling.js) | 「PP 已耗尽的技能数」「第一个技能的 PP 为 0 时，……」。把改变的伤害上限或下限写出来。 |
| 封存 | 「PP 处于封存状态」 [context.js](../../src/battle/context.js) | 「这招的 PP 已暂时清空，再次进入清念时恢复」。具体恢复条件随技能写，避免让人误以为是永久删 PP。 |

## 效果与战报

| 候选词 | 现有片段与出处 | 建议说法 |
| --- | --- | --- |
| 削弱窗口、七回合窗口、触发窗口、结算窗口 | 「开启4回合出招削弱窗口」 [effects.js](../../src/battle/effects.js) | 「接下来 4 回合，对方每次出招时……」。区分能触发几回合和已造成的削弱保留多久。 |
| 全场同调、光系同调 | 「全场同调、锁定场地」 [dimo.js](../../src/pets/dimo.js) | 「双方队伍的技能暂时变为光系，场上无法召唤天气或环境」。按实际生效的内容分句。 |
| 浮动固伤 | 「段浮动固伤」 [dimo.js](../../src/pets/dimo.js) | 「追加数段固定伤害，每段的伤害值随机」，回放时可以显示本次的实际段数。 |
| 进入承伤结算、扣盾后待结算 | 「进入承伤结算」 [context.js](../../src/battle/context.js) | 「本段伤害」「护盾吸收」「实际损失精力」分别写。护盾吸收后剩下的伤害还可能受限伤影响。 |
| 被恐惧了 | 「被恐惧了」 [status.js](../../src/battle/status.js) | 「陷入恐惧」或「因恐惧无法行动」。 |
| 归零、向零缩减 | 「强化等级强制归零」 [wiki-weather.js](../../src/data/wiki-weather.js) | 视对象写「PP 降为 0」「强化等级恢复为 0」或按实际变化写「降低 1 级」。 |
| 施加失败 | 「恐惧施加失败」 [wiki-qing-pets.js](../../src/data/wiki-qing-pets.js) | 「没能使对方陷入恐惧」。若知道原因，可直接写「对方免疫恐惧」。 |
| 伤害边界 | 「切换伤害边界」 [qingling.js](../../src/pets/qingling.js) | 直接写首格有 PP 与没有 PP 两种情况各限制哪一项伤害。 |

## 机制说明

| 候选词 | 现有片段与出处 | 建议说法 |
| --- | --- | --- |
| 微灵入账 | 「微灵入账」 [清灵.md](../../pets/%E6%B8%85%E7%81%B5.md) | 「获得微灵印记」。能确定数量时写「清灵获得 X 点微灵印记」。 |
| 写回、回填、快照、取样 | 「写回 PP」 [turn.js](../../src/battle/turn.js) | 玩家说明写「恢复到当时记录的 PP」或「记录第 X 回合结束时的 PP」。开发注释可以保留技术用语。 |
| 带出、续段、末段 | 「由其他技能带出后两段」 [wiki-qing-pets.js](../../src/data/wiki-qing-pets.js) | 保留你的「带出」规则，首次出现时解释「之后第 2、3 回合使用其他技能时，各发动该回合对应的效果」。漏掉一段不会顺延。 |
| 双损、三损、半必中、防控 | 「双损、三损与翻倍」 [wiki-battle.js](../../src/data/wiki-battle.js) | 沿用游戏术语。双损和三损首次说明分别是额外消耗 1 和 2 PP。半必中、防控分别解释命中或免疫范围。玩家 TXT 原文单列。 |

## 开发与历史记录

| 候选词 | 现有片段与出处 | 建议说法 |
| --- | --- | --- |
| 回合管线、技能特判、采样上限、兜底 | 「回合管线」 [turn.js](../../src/battle/turn.js) | 技术记录可沿用。对玩家分别写成「回合中的各项效果仍会继续」「该技能的特殊规则」「测试在第 150 回合停止」。 |

## 检索分布

数值是命中该组任一写法的文件数，同一文件在同一行只算一次。源码包含注释、开发者日志、原文优先显示时的备用技能说明，以及为存档兼容保留的旧百科。数量不能直接当成玩家在界面会看见的条数。文档含机制 MD 和变更记录，原文含四份宠物 TXT 及保存的原始网页，存档含历史测试记录与旧工作目录。

| 检索词 | 源码 | 文档 | 测试 | 原文 | 存档 | 生成 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 扣费／中段加扣／额外扣费 | 6 | 6 | 7 | 0 | 8 | 1 |
| 预扣／预付／已支付／已付费／付费动作 | 3 | 6 | 4 | 0 | 2 | 1 |
| 实扣／不补扣 | 2 | 4 | 2 | 0 | 0 | 1 |
| 空过 | 5 | 6 | 3 | 0 | 7 | 1 |
| 免删／禁回／删回 | 7 | 3 | 5 | 0 | 4 | 1 |
| 删对方全体／删对手全体 | 1 | 0 | 0 | 0 | 7 | 1 |
| 空 PP 技能／首格空 PP／空 PP 技能数 | 4 | 2 | 0 | 0 | 0 | 1 |
| 封存 | 4 | 3 | 2 | 0 | 1 | 1 |
| 削弱窗口／七回合窗口／触发窗口／结算窗口 | 3 | 2 | 1 | 0 | 2 | 1 |
| 全场同调／光系同调 | 2 | 0 | 0 | 0 | 0 | 1 |
| 浮动固伤 | 1 | 0 | 0 | 0 | 0 | 1 |
| 进入承伤结算／扣盾后待结算 | 1 | 2 | 0 | 0 | 0 | 1 |
| 被恐惧了 | 1 | 0 | 0 | 0 | 2 | 1 |
| 归零／向零缩减 | 5 | 2 | 3 | 0 | 4 | 1 |
| 施加失败 | 1 | 0 | 0 | 2 | 0 | 2 |
| 伤害边界 | 1 | 0 | 0 | 0 | 0 | 1 |
| 微灵入账 | 0 | 1 | 0 | 0 | 0 | 0 |
| 写回／回填／快照／取样 | 4 | 5 | 6 | 0 | 7 | 1 |
| 带出／续段／末段 | 8 | 7 | 3 | 0 | 0 | 1 |
| 双损／三损／半必中／防控 | 11 | 10 | 10 | 6 | 5 | 2 |
| 回合管线／技能特判／采样上限／兜底 | 1 | 4 | 1 | 0 | 1 | 1 |

## 「扣费」「空过」逐文件索引

下面两列统计字面出现次数，包括同一段里的重复用词。分享版合并了源码，单独列在最末。

| 文件 | 扣费 | 空过 |
| --- | ---: | ---: |
| [src/battle/effects.js](../../src/battle/effects.js) | 1 | 0 |
| [src/battle/status.js](../../src/battle/status.js) | 0 | 1 |
| [src/battle/turn.js](../../src/battle/turn.js) | 1 | 5 |
| [src/data/wiki-battle.js](../../src/data/wiki-battle.js) | 1 | 0 |
| [src/data/wiki-clock-dimo.js](../../src/data/wiki-clock-dimo.js) | 0 | 2 |
| [src/data/wiki-qing-pets.js](../../src/data/wiki-qing-pets.js) | 1 | 2 |
| [src/data/wiki.js](../../src/data/wiki.js) | 1 | 4 |
| [src/pets/qingyu.js](../../src/pets/qingyu.js) | 2 | 0 |
| [AGENTS.md](../../AGENTS.md) | 0 | 1 |
| [CHANGELOG.md](../../CHANGELOG.md) | 1 | 1 |
| [OPEN-QUESTIONS.md](../../OPEN-QUESTIONS.md) | 0 | 1 |
| [README.md](../../README.md) | 0 | 1 |
| [docs/RRWIKI.md](../../docs/RRWIKI.md) | 1 | 3 |
| [pets/创世神钟.md](../../pets/%E5%88%9B%E4%B8%96%E7%A5%9E%E9%92%9F.md) | 1 | 0 |
| [pets/极影迪莫.md](../../pets/%E6%9E%81%E5%BD%B1%E8%BF%AA%E8%8E%AB.md) | 1 | 0 |
| [pets/清灵.md](../../pets/%E6%B8%85%E7%81%B5.md) | 4 | 0 |
| [pets/清羽.md](../../pets/%E6%B8%85%E7%BE%BD.md) | 3 | 1 |
| [test/clock-rulings.js](../../test/clock-rulings.js) | 1 | 0 |
| [test/core-regressions.js](../../test/core-regressions.js) | 2 | 0 |
| [test/developer-pp-log.js](../../test/developer-pp-log.js) | 2 | 0 |
| [test/dimo-rulings.js](../../test/dimo-rulings.js) | 1 | 1 |
| [test/qingling-rulings.js](../../test/qingling-rulings.js) | 0 | 1 |
| [test/regression-extras.js](../../test/regression-extras.js) | 3 | 2 |
| [test/settings-menu.js](../../test/settings-menu.js) | 3 | 0 |
| [test/solo-ai.js](../../test/solo-ai.js) | 3 | 0 |
| [FIX-REPORT.md](../../archive-pending/FIX-REPORT.md) | 1 | 0 |
| [reviews/2026-11-10-fix/README.md](../../archive-pending/2026-11-10-fix/README.md) | 2 | 1 |
| [reviews/2026-11-10-recheck/README.md](../../archive-pending/2026-11-10-recheck/README.md) | 3 | 0 |
| [reviews/2026-11-10/README.md](../../archive-pending/2026-11-10/README.md) | 1 | 1 |
| [reviews/2026-11-11-motion-plan/README.md](../../archive-pending/2026-11-11-motion-plan/README.md) | 0 | 1 |
| [reviews/2026-11-24-pet-mechanics/README.md](../../reviews/2026-11-24-pet-mechanics/README.md) | 2 | 1 |
| [reviews/2026-11-24-pet-mechanics/待办与裁定.md](../../reviews/2026-11-24-pet-mechanics/%E5%BE%85%E5%8A%9E%E4%B8%8E%E8%A3%81%E5%AE%9A.md) | 2 | 1 |
| [reviews/2026-11-24-pet-mechanics/玩家答复-2026-11-25.txt](../../reviews/2026-11-24-pet-mechanics/%E7%8E%A9%E5%AE%B6%E7%AD%94%E5%A4%8D-2026-11-25.txt) | 2 | 0 |
| [reviews/2026-11-24-pet-mechanics/玩家裁定问题.txt](../../reviews/2026-11-24-pet-mechanics/%E7%8E%A9%E5%AE%B6%E8%A3%81%E5%AE%9A%E9%97%AE%E9%A2%98.txt) | 2 | 0 |
| [reviews/2026-11-25-mechanic-interactions/README.md](../../reviews/2026-11-25-mechanic-interactions/README.md) | 0 | 3 |
| [reviews/2026-11-25-random-team-battles/README.md](../../reviews/2026-11-25-random-team-battles/README.md) | 0 | 1 |
| `dist/ROCO REMAKE.html` | 7 | 14 |

## 桌面联机方案

- 第 19 行的「受控空过」可写成「宠物受控，本回合无法行动」。对方行动完毕后先显示结果，再进入下一回合。
- 第 17、28、29 行的「裁决」「锁招」「状态快照」在技术段落各有用途。好友房界面可以写「正在结算本回合」「已选好技能」「已恢复到当前回合」。
- 第 25 行的「重连凭证」是协议用词。给玩家的提示可以写「已回到原来的房间」。
