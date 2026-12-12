# 测试与开发文件评估 · 2026-12-12

**建议保留现有测试，先解决长局识别和发布文件核对。** 目前能稳定回归选招、PP、防控、替补、原文与存档。对战脚本即使正常退出，个别对局也可能反复无行动。本轮只评估和整理，玩法、AI、测试断言与发布流程保持原样。

游戏基线 `ec5615d`，历史文件归位后在 `450ade6` 执行。环境为 Windows、Node.js 24.18.0 与 Chrome 158。入口是本地源码版和本地单文件。没有验证线上部署。日常按[测试索引](../../test/README.md)选用，以下数据仅代表本次复查。

## 实际运行

| 范围 | 结果 | 结论 |
| --- | --- | --- |
| 生成文件与静态数据 | `node scripts/build.cjs --check` 通过，静态检查 0 错误、0 警告 | 生成入口、宠物原文、结构及引用一致 |
| 非浏览器入口 | `test/` 下 26 个可执行入口均正常退出，含静态检查和 1v1 矩阵 | 各文件分别运行。含自定义输出和 Node 测试，按入口计数 |
| 真实浏览器 | 菜单、同路径旧档替换、百科三类场景分别跑源码和单文件，6 次通过 | 常规菜单用本机 HTTP。同路径替换使用本地 `0.0.1-preview`，百科直接打开本地文件 |
| 1v1 矩阵 | 16 组，15 组结束，1 组达到 150 回合，0 次停滞、0 次异常 | 极影迪莫镜像种子 `20261211` 剩余精力 658 和 548。双方按格轮选，不能据此判定 AI 强度 |
| 旧诊断 | [随机对战探针](../2026-11-25-random-team-battles/probes.js)完成，[机制交互探针](../2026-11-25-mechanic-interactions/probes.js)在首例中断 | 下文说明中断原因。后者余下案例未由这次命令执行 |

`test/` 顶层 29 个 JS 文件中，28 个为测试入口，另一个是天气辅助。两个浏览器入口分别支持多种运行参数。另有 `test/lib/` 的两个辅助模块。把目录下每个 JS 都算作测试会高估覆盖。

## 随机配队与长局

[多宠脚本](../2026-11-25-random-team-battles/run.js)每队抽 2–4 只宠物，每只 3 或 4 招，玩家侧随机选招并尝试换宠。[扩展跑批](../2026-11-25-mechanic-interactions/rerun.js)包含默认种子段。两者的前 512 局相同，以下合计按对局去重。达到上限表示观察结束时仍未分出结果。

| 起始种子 | 对手策略 | 场次 | 到 150 回合 | 到 500 回合 | 500 时双方存活宠均无 PP | 500 时对手前排无 PP 且后备有 PP |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 2026112500 | Little Roco | 256 | 32 | 30 | 3 | 10 |
| 2026112500 | 随机选招 | 256 | 25 | 24 | 3 | 9 |
| 238140000 | Little Roco | 256 | 33 | 33 | 3 | 10 |
| 238140000 | 随机选招 | 256 | 32 | 31 | 1 | 15 |
| 合计 | 两种策略 | 1024 | 122 | 118 | 10 | 44 |

四组各使用过全部 20 招，脚本均无异常。两列 PP 数只描述末回合资源，仍需核查控制、封技、替补资格和持续效果。默认的 512 局中，150 回合内分胜负 450 局、平局 5 局、其余 57 局。按相同种子从头重跑未结束的对局，到 600 回合剩 53 局，到 1200 回合剩 52 局，分别为单机 AI 29 局、随机选招 23 局。

查看每局最后 8 回合的选择记录。**8 局连续 8 回合双方均未选招或换宠**，两种策略各 4 局。这 8 局在末回合均为我方只剩一只宠物、对手还有存活后备、双方前排 PP 均为零。

- 6 局对手的后备宠仍有 PP，单机 AI 和随机策略各 3 局。以 `2026112660 ai` 为例，我方创世神钟与对方清羽已耗尽 PP，对手场下清灵仍有 35 PP。[单机决策](../../src/battle/ai.js)返回技能或空值，[回合入口](../../src/battle/turn.js)没有让单机 AI 主动选择替补的分支。先给这个场景补定向测试，再评估合法换宠方案。
- 2 局双方存活宠均无 PP，样本为 `2026112729 ai`、`2026112635 random`。对手仍有后备，现有 [Q3](../../OPEN-QUESTIONS.md#已落实) 的单宠判平条件不成立。全队都无 PP、仍有后备时如何处理，需单独裁定。

另有 **3 局只记录到主动换宠或未行动**。在 `2026112518 ai` 中对手后备仍有 PP。在 `2026112555 ai` 和 `2026112583 ai` 中，双方存活宠均无 PP，我方仍在换宠。只筛选双方都未行动会漏掉这类样本。

其余 41 局仍有技能选择。脚本的 `moves` 记录提交的选择，实际发动需再看战报。可继续按精力、PP、持续效果和出招顺序筛查重复状态。仅凭 1200 回合这一数字不能确定死循环。

### 复现

```powershell
node reviews/2026-11-25-mechanic-interactions/rerun.js
node reviews/2026-11-25-random-team-battles/run.js 2026112660 1 ai 1200
node reviews/2026-11-25-random-team-battles/run.js 2026112729 1 ai 1200
```

复查默认种子段的长局可直接调用脚本导出的 `run`。以下命令只打印观察结果。

```powershell
@'
const { run } = require('./reviews/2026-11-25-random-team-battles/run')
for (const random of [false, true]) {
  let seeds = Array.from({ length: 256 }, (_, i) => 2026112500 + i)
  for (const limit of [150, 600, 1200]) {
    const rows = seeds.map(seed => run(seed, random, limit))
    const issue = rows.find(row => row.issue)
    if (issue) throw Error(JSON.stringify(issue))
    const open = rows.filter(row => row.outcome === 'round-limit')
    seeds = open.map(row => row.seed)
    console.log(random ? 'random' : 'ai', limit, seeds.length)
    if (limit === 1200) {
      for (const row of open) {
        const moves = row.lastRounds.flatMap(r => r.moves)
        if (moves.length !== 16 || moves.some(m => m !== 'pass' && !m.startsWith('switch:'))) continue
        const pp = row.roster.map(team => team.filter(p => p.hp > 0)
          .map(p => [p.id, p.pp.reduce((a, b) => a + b, 0)]))
        console.log(row.seed, moves.every(m => m === 'pass') ? 'pass' : 'switch', JSON.stringify(pp))
      }
    }
  }
}
'@ | node
```

## 导出文件复查

从同一批工作区源码复制到隔离目录重建，导出的正式单文件与本机 `dist/ROCO REMAKE.html` 逐字节一致。将隔离副本的单文件换成非空占位页后，`--check` 仍返回 0，符合[该命令的检查范围](../../scripts/build.cjs)。[部署工作流](../../.github/workflows/pages.yml)只核对 Release 发布状态和附件非空。

再从 `git archive --format=zip 2b4d551` 导出源码后重建，正式单文件出现了可复现的换行差异。

| 构建输入 | 正式单文件 SHA-256 |
| --- | --- |
| 本机工作区 | `472d8d2bc8c6285868f11602b903078dab38e5b12638a14028a6c5112f38aa22` |
| Git 导出的源码 | `4a14965816cf811a51f96cd32867653244bcc57ea56d611c7ac531ac25132080` |

用 `git ls-files --eol -- src/ui` 可查看差异。工作区的 `battle-status.js`、`battle.js`、`data-transfer.js`、`editors.js` 和 `navigation.js` 使用 CRLF，Git 中为 LF。两份正式单文件在内存中统一换行后完全相同。此次仅在[独立预览](../../design/build-preview.cjs)嵌入资源前统一换行，正式构建与两份既有游戏入口保持原样。

## 建议的修整顺序

1. **给长局补充可复核的行动记录**。[矩阵](../../test/battle-matrix.js)直接设置招式下标并调用 `resolveTurn()`，以 PP 大于零作为轮选条件。保留其快检价值。把上述两类长局独立列出，记录最后行动、替补资格和 PP 来源。正式对战继续无固定回合上限。
2. **验证实际交付的单文件**。先固定构建来源和换行，再给导出增加逐字节检查。记录实际验收文件的哈希，发布时核对下载的同一份附件。复核时重新构建另一份文件可能引入上面的差异。
3. **分开历史复现与长期回归**。旧 `noPPRemaining()` 固定提交 40 回合。按它的起始状态单独重跑，第 1 回合已得到 `draw`，第 2 次提交时回合数仍为 1，引发 `1 !== 2`。当前按[平局回归](../../test/regression-extras.js)验收。光幕速度回到 1 的条件由[防控回归](../../test/status-immunity-regressions.js)验证。保留历史证据和基线，日常只引用对应的现行断言。
4. **减少测试对历史目录的依赖**。[换宠回归](../../test/switch-turn-regressions.js)直接引用日期目录下的多宠脚本。后续可把共享驱动移入 `test/lib/`，旧入口保留参数和导出。当前先保留原路径。两个浏览器脚本的浏览器查找、临时配置和连接清理也可共用，HTTP 与本地文件的独立场景仍要保留。
5. **新增宠物时按 ID 核查清单**。原文和百科测试有 20 个技能、4 只宠物、28 个宠物页及 89 个可见条目的数量断言。保留逐字比对，按经审阅的 ID 清单校验缺项、重名和额外条目，避免只改总数就通过。单宠矩阵还要求初始配招恰好四招，新增宠物时应核对默认配招，并单独覆盖主动少带技能的合法情况。
