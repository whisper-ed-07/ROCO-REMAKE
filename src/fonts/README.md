# 离线字体

游戏从本目录读取 20 款字体，共 26 个字重文件。源码入口按需读取 WOFF2，单文件和两份独立预览直接内嵌字体与[版权和许可声明](OFL.txt)。选择「系统字体」时使用设备字库。游戏运行和日常构建都不访问字体服务。

## 来源和维护

- 原始字体取自 [Google Fonts](https://github.com/google/fonts)。[清单](sources.json)记录每个文件的来源、原始 TTF 和本地 WOFF2 的 SHA-256。版权声明来自[各字体目录](https://github.com/google/fonts/tree/97b86ff6f36da243cc5de16185f9e82eebec2970/ofl)及字体内部元数据。分发时附带 [SIL OFL 1.1](https://openfontlicense.org/open-font-license-official-text/)。
- 英文字体只压缩封装，保留原字形和元数据。中文字体保留 GB 2312 一级汉字、游戏用字、拉丁字母和常用标点。新增内容含生僻字时，先检查字体本身有无对应字形。若原字体有字而精简版缺字，再更新字库。
- 本批使用 FontTools 4.69.1 和 Brotli 1.2.1。中文子集保留所有名称及语言记录，移除微调指令。英文用 `woff2.compress` 并指定 `transform_tables=set()`。更新字体时保留[选项标识](../ui/settings.js)，检查上游许可和保留字体名，更新文件、校验值和声明。
- 运行 `node scripts/build.cjs` 生成 [faces.generated.css](faces.generated.css)。[构建脚本](../../scripts/fonts.cjs)会校验文件。单文件需要重新导出，再运行[浏览器测试](../../test/README.md#浏览器与单文件)。
