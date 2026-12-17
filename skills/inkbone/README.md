<div align="center">

<h1>InkBone（墨骨）</h1>

**给大模型配一本不会忘事的活账本，和一把不靠玄学的中文长篇小说改稿尺子。**

[简体中文](README.md) · [English](README.en.md) · **[在线试跑台 / 整书体检（零上传）](https://blankym.github.io/inkbone/)** · **[3 章端到端公开 Demo](demo/herb-garden-ledger/README.md)**

[![npm version](https://img.shields.io/npm/v/inkbone?color=cb3837&label=npm)](https://www.npmjs.com/package/inkbone)
[![Online Playground](https://img.shields.io/badge/%E5%9C%A8%E7%BA%BF%E8%AF%95%E8%B7%91%E5%8F%B0-%E7%BA%AF%E6%B5%8F%E8%A7%88%E5%99%A8%E9%9B%B6%E4%B8%8A%E4%BC%A0-2ea44f)](https://blankym.github.io/inkbone/)
[![test](https://github.com/blankym/inkbone/actions/workflows/test.yml/badge.svg)](https://github.com/blankym/inkbone/actions/workflows/test.yml)
[![依赖: 0](https://img.shields.io/badge/%E4%BE%9D%E8%B5%96-0-orange.svg)](package.json)
[![Node.js ≥ 18](https://img.shields.io/badge/Node.js-%E2%89%A518-brightgreen.svg)](https://nodejs.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

</div>

---

连载写到第 30 章，最让人崩溃的往往不是卡文，而是回头翻稿时的满地穿帮：第 12 章已经死在渠底的老药奴，第 28 章扛着锄头又走出来搭话；本来留到第 60 章才揭晓的幕后黑手，写着写着被旁白顺嘴剧透；上一章还剩 12 块灵石，下一章莫名变成了 9 块；古风文里冒出“寅时十刻”，每章必来一遍“瞳孔骤缩”“嘴角露出一丝苦笑”。让模型自己审稿，它不仅会编造正文里压根不存在的引文，还会顺手劝你“多加五感描写和丰富形容词”，把本来利落的句子越改越假。

靠把 Prompt 越写越长管不住这些毛病——模型自己写完就忘了。**InkBone 把「会忘事的生成」与「不会忘事的硬检查」拆开**：写前由脚本编译防剧透边界与场景节奏锚点，写完由零依赖本地引擎按台账、历法、四层语域与主语链逐行卡死，审读必须逐字核验引文，改稿锁死好段只动命中窗口。

<p align="center">
  <img src="docs/assets/inkbone-architecture.zh-CN.svg" alt="InkBone 墨骨整体架构图" width="100%">
</p>

## 快速开始

按你日常写小说的工具直接进入：

[纯浏览器零上传试跑台](docs/getting-started/WEB_PLAYGROUND.md) · [Claude Code](docs/getting-started/CLAUDE_CODE.md) · [Codex](docs/getting-started/CODEX.md) · [Cursor / Windsurf / VS Code](docs/getting-started/CURSOR.md) · [其他 Agent & CLI](docs/getting-started/OTHER_AGENTS.md)

| 你平常用什么写小说？ | 怎么开始 | 立刻拿到什么 |
| :--- | :--- | :--- |
| **网页端 DeepSeek / Claude / Gemini / 豆包**<br/>（不想装任何环境） | 打开 **[在线试跑台](https://blankym.github.io/inkbone/)** | 拖入单章或整个 `chapters/`（**纯浏览器本地运行，正文绝不上传**）→ 词级高亮**双击就地改稿** + 一键复制精准改稿 Prompt + 创作档位配置台 + 4 平台 `.txt` / **内投 Word `.docx`** / **分章 `.zip`** 导出 |
| **Claude Code / Codex / Antigravity** | `npx skills add blankym/inkbone` | 精简路由 Skill + 11 个按需阶段提示词 + 9 大题材 / 6 子流派剧本卡 + 双轨防吃书闭环（仓库根含 `.claude-plugin` / `.codex-plugin` 清单） |
| **Claude Desktop / Cursor / Windsurf（MCP）** | 配一段 `npx -y inkbone mcp` | 一个配置拿齐 **20 Tools + 11 Prompts + 12 Resources**，连 Skill 都免装 |
| **VS Code / 终端 CLI** | `npx inkbone audit ch01.md` 或启用 [VS Code 扩展](editors/vscode-inkbone/) | 零依赖 38 条命令 + 边写边划波浪线 + 悬停查看角色台账快照 + 状态栏字数差额 |

## 30 秒看它实际怎么抓错与改稿

准备一段 9 行测试稿 `ch01.md` 和只有人名的 `ledger.json`（`{ "characterNames": ["陆青", "孙岳"] }`），免克隆直接跑一行命令：

```bash
npx inkbone doctor ch01.md --genre classical-xianxia --ledger ledger.json --skip-length
```

```markdown
## ch01.md
- **L3**: `cliche_pupil_shrink` (瞳孔骤缩)         ← 只扫引号外叙述层，台词绝不误报
- **L7**: `reg_impossible_ke_count` (寅时十刻)     ← 古代一时辰仅八刻，立刻抓出历法穿帮
- **L9**: `subject_ambiguity` (previous actor 孙岳) ← 省主语导致动作落到上一句配角头上
```

**同一段文字的实际改稿前后对比：**

```markdown
改前（常见 AI 起手）：
周建民今年四十三岁，退伍后一直守在老城区外卖站，心里盘算着月底前必须把差评压下去。他深吸一口气，嘴角露出一丝苦笑，推开玻璃门走了出去，免得被人看出异样。

改后（砍掉履历旁白、微动作套词和解释尾巴）：
屏幕右上角差评率挂在 0.62%，离片区红线还高一截。周建民把退单申诉表按平，扯下挂钩上的黄雨衣套上。门外胡飞正蹲在雨棚下抽烟，手机接单声刚响了两下就按了挂起。
```

### 纯浏览器零上传：打开即用单章改稿、整书体检与创作档位配置台

![InkBone 在线试跑台：词级高亮、双击原地改稿与一键改稿 Prompt](docs/assets/playground-audit.png)

![InkBone Browser Doctor：整书跨章回声体检、Top 10 套话榜与 .docx/.zip 一键导出](docs/assets/playground-book-doctor.png)

## 按章节权重分流：日更省 Token，关键章重装精修

不是每一章都需要跑五路盲审。InkBone 把流程拆成**轻量快改 / 轨道 A（日常日更）/ 轨道 B（黄金三章与大高潮）**，并把偏好与个人技法卡保存在安装目录之外（`~/.inkbone/`），升级 Skill 永不丢失。

<p align="center">
  <img src="docs/assets/inkbone-dual-track.zh-CN.svg" alt="InkBone 双轨工作流与创作档位分流图" width="100%">
</p>

- **创作档位配置台（`inkbone prefs` / Playground Tab 5）**：内置 5 种场景预设（`daily-fast` 日常日更轻盈档、`golden-three-buyout` 黄金三章买量档、`climax-polish` 卷末高潮精修档、`legacy-takeover` 存量百章接管档、`quick-clean` 单章救急档），支持 `继承 / 关闭 / 按需 / 开启` 四态，个人全局默认与单书 `novel.json` 分层继承。
- **跨书个人技法卡库（`inkbone cards`）**：把你自己总结的抽象技法步骤或 `<=320` 字本人原创切片存进 `~/.inkbone/cards/` 或项目 `.inkbone/cards/`，写前 `packet --with-cards --card-tag cold_open` 按场景标签自动召回；内置零版权门禁，拒绝收录第三方小说原文摘抄。

```bash
# 查看或解析当前项目生效档位
npx inkbone prefs list
npx inkbone prefs resolve --project ./my-novel

# 按场景检索跨书个人技法卡（默认卡自动置顶）
npx inkbone cards query --scene cold_open --genre classical-xianxia --project ./my-novel
```

## 端到端 3 章公开示范与可复现对照实验

不想听概念，直接看完整落盘产物和可复现数据：

- **完整 3 章样板工程**：[`demo/herb-garden-ledger/`](demo/herb-garden-ledger/README.md) —— 100% 原创古典仙侠三章连载，仓库里直接摆出了每一步的真实产出：防剧透 `packet`（验证 `[REDACTED]`）、AI 初稿审计报告、五路盲审选票与防幻觉合单手术单、深绿区字节级锁绿补丁与回拼验证报告、3 章合账后的 `ledger.json` 与 100 分买量联检报告。
- **可复现多章连载消融报告**：[`benchmarks/serial-ablation-report.md`](benchmarks/serial-ablation-report.md)（运行 `node scripts/run-serial-eval.mjs` 一键复现）：

| 实测维度（原创 3 章样板工程） | 无 InkBone 典型 AI 初稿 | InkBone 修订 3 章 | 生效机制 |
| :--- | :---: | :---: | :--- |
| 整书阻断级硬错误 / 写法提示（`doctor`） | **3 / 8** | **0 / 0** | 四层规则 + 硬门禁 |
| 未解锁真相剧透 / 已故角色诈尸 / 短线道具漏收 | **2 / 1 / 1** | **0 / 0 / 0** | `packet` + `deceased` + `mustResolve` |
| 跨章首尾最高 6-gram 回声率 | **14.1%** | **0.0%** | 跨章边界回声检测 |
| 跨章灵石资源余额算术核验（`check-ledger`） | 失败（1 项错账） | **通过（0 错账）** | `draft-settle` 期初余额继承 |
| 黄金三章买量多章联检（`signing-check --blurb`） | 76 / 100（`B`） | **100 / 100（`S`）** | 危机冷启动 + 跨章断章承接 |
| 五路盲审防幻觉合单（`council-merge`） | — | **100% 拦截 2/2 干扰项** | 剔除编造假引文与“加五感”越权评语 |
| 字节级锁绿局部回拼（`verify-rewrite`） | — | **`pass=true`（0 字节越界）** | 深绿行段一字未动，锚点零丢失 |

> **4 题材单章对照报告**见 [`benchmarks/public-report.md`](benchmarks/public-report.md)（运行 `node scripts/run-public-eval.mjs` 复现：4 题材典型初稿 `1 error / 17 warnings / 47 hits` → 修订后 `0 / 0 / 0`）。  
> **克制声明**：上述报表只代表可复现的确定性结构、台账与防幻觉拦截效果，不替代主观文学评价；比较不同版本或模型的真实读感，请用 `inkbone eval-pack` / `eval-score` 跑真人匿名盲读。

## 我们坚持的底线

- **尺子只是报警器，不是写作目标**：`audit`、`aigc-check`、`signing-check` 报警清零即停，不为压外部 AIGC 检测分反复改稿、删“的”或换人名；盲读计票默认只计真人票（`readerType: "human"`）。
- **零上传与零版权风险**：在线试跑台 100% 浏览器本地运算；拆书工具 `style-profile` 只输出统计区间，个人技法卡库禁止收录第三方正文原文。
- **审改分离、先确后写**：定语体、排节拍后先停下等作者确认；审读只出引文核验通过的手术单，改稿锁死好段绝不顺手乱改。

## 深入文档与本地开发

- **架构、四层规则与全部检查项清单**：[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- **38 条 CLI 命令与 9 题材 / 6 子流派速查**：[docs/COMMANDS.md](docs/COMMANDS.md)
- **写作微技法与 14 组正反例**：[resources/micro_techniques.md](resources/micro_techniques.md) · [resources/bad_vs_good_cases.md](resources/bad_vs_good_cases.md)
- **更新日志**：[CHANGELOG.md](CHANGELOG.md)

```bash
npm test               # 运行全部 115+ 项回归与对抗单测（含零汉字字面量、docs 与 skill 同步检查）
npm run build:skill    # 修改源码/配置/提示词后重新生成 skills/inkbone
npm run build:docs     # 修改 src/core 或 configs 后同步静态试跑台 docs/vendor
node scripts/run-serial-eval.mjs   # 重新生成多章连载对照报告
```

## 参与共建、致谢与许可

- **交流与晒单**：[GitHub Discussions](https://github.com/blankym/inkbone/discussions) · **报告误报 / 提议新规则**：[提交表单](https://github.com/blankym/inkbone/issues/new/choose)
- **社区友链与认可**：本项目完整开源，认可并感谢 [LINUX DO](https://linux.do/) 社区的开源分享氛围与早期试跑建议。
- **致谢启发**：[EthanYoQ/Pagekin](https://github.com/EthanYoQ/Pagekin)（上下章边界隔离与引文核验）、[LifelongLazyLearner/qu-ai-wei](https://github.com/LifelongLazyLearner/qu-ai-wei)（中文主干与对称句式清理）、[zenstory-ai/oh-story-claudecode](https://github.com/zenstory-ai/oh-story-claudecode)（修辞密度与退化检测）、[mikubaka88/CCFA-Skills](https://github.com/mikubaka88/CCFA-Skills)（档位偏好配置台、个人范例卡与端到端示范架构启发）。

采用 [MIT](LICENSE) 协议开源。
