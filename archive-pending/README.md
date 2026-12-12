# 待处理的历史材料

2026-12-12 从 `ec5615d` 整理。这里的 46 个文件记录早期单文件版本的验收和界面迭代。先保留，等玩家决定后续去向。它们不参与当前游戏构建、常规回归或网页发布。

| 原位置 | 现在的位置 | 文件数 |
| --- | --- | ---: |
| `FIX-REPORT.md` | [回合与存档修复记录](FIX-REPORT.md) | 1 |
| `reviews/2026-11-10/` | [早期故障诊断及两份快照证据](2026-11-10/README.md) | 27 |
| `reviews/2026-11-10-recheck/` | [初步修复复核](2026-11-10-recheck/README.md) | 10 |
| `reviews/2026-11-10-fix/` | [接手修复验收](2026-11-10-fix/README.md) | 4 |
| `reviews/2026-11-11-frontend/` | [早期前端反馈](2026-11-11-frontend/README.md) | 2 |
| `reviews/2026-11-11-motion-plan/` | [过渡动画方案](2026-11-11-motion-plan/README.md) | 1 |
| `reviews/2026-11-11-motion-implementation/` | [动效实施记录](2026-11-11-motion-implementation/README.md) | 1 |

## 查阅与恢复

- 移动时逐文件核对了 SHA-256。移动后只调整两份修复记录中的相对链接、首次诊断和复核说明中的启动路径。旧日志、脚本、结果和当时的结论保留原样。引用历史命令或旧行号时要同时看报告所列提交。
- 部分探针以复现旧问题为成功条件。复查时使用对应的历史副本，并把该副本的根目录作为脚本参数。现行验证按 [README](../README.md#按改动选择测试) 选择。
- 恢复时先确认原位置没有同名文件，再按表移回。完整旧版内容可以用 `git show ec5615d:原路径` 查阅。同步检查[变更记录](../CHANGELOG.md)、[旧待办](../reviews/2026-11-24-pet-mechanics/待办与裁定.md)和[用词索引](../reviews/2026-12-04-battle-wording/README.md)中的链接。
- [玩家裁定](../reviews/2026-11-24-pet-mechanics/)、[仍用于换宠回归的脚本](../reviews/2026-11-25-random-team-battles/run.js)和[宠物来源](../pets/_source/)仍在原处。本机的 `work/archive/` 另存此前已归档的 83 个文件，未计入本表。
