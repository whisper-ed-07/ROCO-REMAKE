# 观星台主题 · Celestial Vault

第四套正式界面主题，独立于「星空」。设置路径与其它主题相同：**设置 → 显示与阅读 → 界面主题 → 观星台**（`roco_skin = "dome"`）。

## 概念

星空是**自然的夜空**：银河、星尘和由星点连成的星座大厅，有一张会呼吸的 Canvas 夜空。
观星台是**建出来的观星台**：一座天穹弧线、同心星轨、黄道刻度组成的浑天星仪，极光从穹顶边缘漫进来。它不另建画布，全部由 CSS 渐变与光影完成，切换更轻，也更像一间天文台的阅览室。

## 版式：观星台（第二次改造）

初版的观星台只换了颜色与装饰，结构仍照搬默认界面。第二版把**结构**也改成观星台自己的——桌面端（≥761px）的五个画面各自重排，DOM、文案与交互不变。

| 画面 | 其它主题 | 观星台版式 |
| --- | --- | --- |
| 大厅 | 左「本次出战」面板 + 右「宠物与资料」竖排入口 | 标题居中、背后是一圈慢转的星盘刻度；单列指挥台：模式切换居中 → 四格圆形星位 → 对手 AI 与「开始对战」同排；下方三座带编号的星门（01 / 02 / 03） |
| 对战 | 战斗区在左、日志在右；技能 2×2 卡片 | **观测记录移到左侧**（sticky 通高），战斗区在右；技能改成四条**星轨横排**（序号圆章、名称、先手/威力/PP 一线排开）；回合数变成 64px 圆形罗盘；宠物立绘收进圆环 |
| 选队 | 四张圆角矩形宠物卡 | 四个**圆形星位**：虚线内环、选中时青蓝描边与光晕 |
| 设置 | 横向四个页签 | 四张带编号（01–04）的刻度盘页签 |
| 开场 | 标志居中 | 标志下方升起行星地平线弧光与同心轨道 |

窄屏（≤760px）仍用上下堆叠的流式布局，只继承配色与装饰；没有为手机另造布局。版式全部由 `dome.css` 的 `@media (min-width:761px)` 段完成，未新增 JS、未改 DOM 结构或文案，键盘焦点、aria 标签与快捷键路径保持原样。

## 星图入口（第三阶段）

待机界面（intro）在**超过 2 秒**后，RR 会从金色转为青金 → 星紫 → 星金的流光渐变（`scheduleDomeIntroIdle` 给 `#intro-screen` 加 `.dome-idle`，SVG 渐变 stop 与 drop-shadow 动画同步；减少动效时只保留渐变色，不闪）。不到 2 秒点击进入则保持原金色。

进入主界面后**不再直接摊开大厅**：`renderMenu` 在观星台下改走 `renderDomeHub`，画面只剩「观星台」标题、旋转星盘与三颗浮动星——`#dome-star-battle`（对战大厅）、`#dome-star-pets`（宠物管理）、`#dome-star-wiki`（RRWIKI）。文字平时隐藏，**悬停或键盘聚焦**才浮现名字与一行说明（`:hover` / `:focus-visible`）；窄屏改为三张常显文字的卡片。三颗星依次淡入（`--i` 延迟），并缓慢上下浮动；减少动效时静止。

| 入口 | 去处 | 内容 |
| --- | --- | --- |
| 对战大厅 | 新屏幕 `dome-hall`（复用 `renderBattleLobby`） | 模式切换、对手 AI、本次出战、开始对战，另有返回观星台的 `#dome-hall-back`。从设置返回时回到大厅（`settingsOrigin`）；从选队返回时也回大厅 |
| 宠物管理 | 原有 `pets` 屏幕 | 宠物列表／技能列表、数值、血脉、配招；`#mgmt-back` 返回观星台 |
| RRWIKI | `wiki` 屏幕的星图版 `renderDomeWiki` | 见下 |

**星图 RRWIKI**：`renderDomeWikiMap` 把 89 个词条散成 6 座星座（宠物资料 28、天气与环境 26、异常状态 15、强化项目 8、战斗基础 6、伤害与资源 6）：同组星星用细线相连，簇心用金色小字标出组名与数量。悬停 / 聚焦一颗星显示词条名，点击进入 `renderDomeWikiArticle` 阅读正文（保留原文小节、术语跳转、返回星图与开发者「编辑条目」）。`domeWikiView` 控制在星图 / 正文间切换；`#wiki-back` 回观星台并聚焦 RRWIKI 星。原版／素金／星空的 wiki（目录 + 正文）保持不变。

**飞近星群**（`domeWikiFocus`）：星图上的星座名是按钮。点它，星群放大飞到面前（`dome-wiki-chart--focus` 缩放动画），只留这一座星座；顶部出现 6 座星座切换与「全图」按钮。非宠物星群整体放大到 2 倍（星点与 34px 点击区随之变大）；`#wiki-back` 先回全图，再回观星台；从词条返回仍落在原来的星群。

**宠物资料的主次**：4 只宠物是金色大主星，`wiki-star--pet` 常显名字；每只的 5 个技能与 1 条血脉是它的从属星（`wiki-star--satellite`，血脉是金菱形），细线从主星连出。悬停从属星显示词条名与所属宠物（`wiki-star-owner`），归属来自 `WIKI_PET_DIRECTORY`。全图里宠物主星也更大更亮，页脚提示「大星是宠物，小星是它的血脉与技能」。

新增 `src/ui/dome.js`（主界面、星图、待机计时），`navigation.js` / `wiki.js` / `settings.js` / `team-selection.js` 与 `scripts/build.cjs` 清单做小接入；其余主题不经过这些分支。

## 视觉语汇

| 元素 | 做法 | 位置 |
| --- | --- | --- |
| 穹顶弧光 | 顶部 `radial-gradient` 冷蓝到透明的弧面，底部一层薄荷绿回光 | `body` 背景 |
| 同心星轨 | `repeating-radial-gradient`，以屏幕下方为圆心的 118px 间隔细环 | `body` 背景（`--dome-ring`） |
| 极光 | 两片 `conic-gradient` + `blur(22px)`，28s 缓慢摆动 | `body::before` |
| 黄道刻度 | `repeating-linear-gradient` 的 16px 细刻度，两端渐隐 | 大厅 `.lobby-shell::before` |
| 穹顶拱弧 | 1px 淡青边的大椭圆弧，内缘一层内阴影 | 大厅 `.lobby-shell::after` |
| 菱形星标 | 旋转 45° 的 10px 青紫渐变方块，带柔光 | 大厅两块面板的 `.lobby-battle::before`、标题前 |
| 玻璃阅读面板 | `--dome-panel`（深靛玻璃渐变）+ 1px 青蓝细线 + `backdrop-filter` | 大厅、设置、选队、战斗、RRWIKI、弹层 |

## 配色

| Token | 暗色 | 亮色 | 用途 |
| --- | --- | --- | --- |
| `--bg` | `#050a19` | `#eef4ff` | 页面底色 |
| `--text` / `--text2` | `#eef5ff` / `#9fb3d6` | `#0e1a38` / `#4a5f86` | 正文 / 次要文字 |
| `--accent` | `#82e6ff` | `#1f6b94` | 青金主强调、链接、选中边 |
| `--accent2` | `#b49cff` | `#5a47b8` | 星紫副强调 |
| `--gold` | `#f2d391` | `#8a6420` | 回合、小标题、数字 |
| `--dome-mint` | `#7ce8c2` | — | 极光、先手提示 |

主按钮走 **青金 → 星紫 → 星金** 的 112° 渐变（`#8fe8ff → #a897ff → #f2d391`），文字固定 `#06101f`；标题用 `--dome-title` 的渐变字。
亮色不是简单反色：背景换成浅蓝玻璃天窗，`--dome-panel` 换为白到冰蓝的玻璃渐变，`--dome-title` 换深色渐变，所有硬编码的深色玻璃改为 `--dome-glass` / `--dome-glass-soft` 等 token。

## 文件与接入

| 位置 | 改动 |
| --- | --- |
| `src/styles/themes/dome.css` | 全部观星台样式（约 360 行，含亮色与窄屏覆盖） |
| `scripts/build.cjs` | `skinStyles` 追加 `['dome', 'dome.css']`，排在星空之后 |
| `src/ui/settings.js` | `skin.choices` 增加 `dome: "观星台"` |
| `src/styles/themes/layout.css` | 对战 subgrid 规则的 `:is([data-skin="gold"],[data-skin="stars"])` 追加 `[data-skin="dome"]` |
| `test/settings-menu.js` | 选项文案加入观星台；新增观星台断言；战斗内切换主题循环加入 `dome` |

无需新增 JS：`applySkin()` 只切换 `data-skin` 与样式表的 `media`；`setStarTheme(skin === "stars")` 对观星台为 false，所以不会创建 `.rr-sky` 画布或星座大厅。观星台与其它非原版主题共用 `common.css` / `layout.css`，不新增 DOM、文案或玩法，键盘路径与操作方式完全一致。

## 动效与无障碍

- 极光只在 `data-reduced-motion="true"` 或系统 `prefers-reduced-motion: reduce` 时静止。
- 焦点轮廓用青金；选择态、选中态有 2px 描边与光晕，不只靠颜色。
- 窄屏（≤640px）隐藏穹顶弧与菱形星标，保留渐变和星轨。
- 未逐项测量全部文字的对比度（沿用各主题的实测方法后再补）。

## 验证

- `node scripts/build.cjs --check`：通过（入口已含 `dome.css` 的 link）。
- `node test/static-checks.js`：0 错 0 警。
- `node test/settings-menu.js`：通过（含观星台选项、`data-skin`、`--bg` 变化、无 `.rr-sky`、标题渐变、战斗内切换不重启倒计时）；新增版式断言：日志在左、技能单列横排。
- `settings-preferences` / `data-transfer` / `frontend-interactions` / `motion-regressions`：通过。
- 截图：1280×760 暗色（大厅含选队/空队、战斗、设置、选队、RRWIKI）、亮色大厅、开场、520×960 移动端大厅与战斗。
- 未用真实手机验证。
## 第三阶段验证

- `node test/settings-menu.js` 增加观星台星图入口用例：3 颗入口星、默认隐藏文字 / 悬停显字、对战大厅（模式与 AI 选择）、宠物管理、星图 89 星、点亮词条、返回星图、返回入口，以及待机 2 秒后 `.dome-idle` 生效。
- 截图：1280×760 入口（默认 / 悬停）、星图（默认 / 悬停）、词条正文、对战大厅、待机前后；520×960 入口与星图。
