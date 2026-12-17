---
name: inkbone
description: 写中文长篇小说时使用：开新书、写新章节、续写连载，或者检查和修改已有书稿（去 AI 味、查前后矛盾、提高可读性）。包含规划、写作、审读、修改与写后结算各阶段的提示词，以及零依赖本地命令行与 MCP 工具（需要 Node.js 18+）。
license: MIT
compatibility: Node.js >= 18 (zero third-party dependencies)
metadata:
  author: blankym
  version: "3.1.0"
  repository: https://github.com/blankym/inkbone
---

# InkBone（墨骨）

面向中文分章长篇连载（简体与繁體/港台網文）的路由与硬守卫入口。书自己的设定、`novel.json`、`ledger.json` 和白名单留在小说目录；个人偏好与跨书技法卡留在 `~/.inkbone/`（升级不丢）。

## 调用方式与按需加载纪律

- **路径约定**：本文件所在目录记作 `SKILL_DIR`。优先使用已挂载的 **MCP Server**（`inkbone mcp`，20 Tools + 11 Prompts + 12 Resources）；其次用全局 `inkbone <cmd>`；否则用 `node "$SKILL_DIR/bin/inkbone.mjs" <cmd>`（Node.js 18+，零依赖）。
- **无命令行环境降级**：仍可按提示词完成写作与审读，但所有确定性检查（台账、引文、锁绿、格式）都无法执行，交付时须明示未跑脚本，不得假装已检。
- **按阶段按需读取**：每次只读当前环节需要的 1 份阶段提示词与 1 份对应题材剧本卡，**禁止一开头把全部 `prompts/` 与 `resources/` 一次性读进上下文**。全部 38 条 CLI 命令、台账守卫字段与参数速查见 `$SKILL_DIR/resources/cli_cheatsheet.md`。
- **先规划，等确认，再动笔**：定语体、建台账、排节拍后先停下等作者确认；作者只要求检查或审读时，只出问题清单，不擅自改正文。
- **尺子只是报警器，不是写作目标**：`audit`、`aigc-check`、`signing-check` 报警清零即停，绝不为压外部检测分反复改稿或换人名；主观读感以真人盲读（`eval-pack` / `eval-score`）为准。

## 任务路由表（先分流，再加载对应材料）

| 作者当前诉求 | 推荐轨道 | 必读/按需读取 | 执行要点 |
| :--- | :--- | :--- | :--- |
| **单段/单章救急去 AI 味**（无 `novel.json`） | 轻量快改（不强迫 `init`） | `$SKILL_DIR/prompts/03-targeted-rewriter.md` | 跑 `normalize --check --strip-bold` 与 `audit --no-project --no-ledger --skip-length` → 按行号局部改 → 复跑确认 `error=0` |
| **开新书 / 定语体** | 初始化 | `$SKILL_DIR/prompts/00-style-architect.md` + 对应题材剧本卡 | 定语体合同 → `init <dir> --genre <id> [--subgenre <id>] --title <书名>` → 等确认 |
| **常规日更连载章**（默认） | **轨道 A · 日更 3 步快车道**（单章约 2 次 LLM 调用） | `$SKILL_DIR/prompts/01-beat-planner.md`（若无细纲）、`$SKILL_DIR/prompts/02-paratactic-renderer.md` | 1) `packet --with-anchor [--with-cards]` 取防剧透包与场景态锚点；2) 一次成稿；3) `audit --aigc-guard` + `draft-settle` + `settle` + `check-ledger` |
| **黄金三章 / 签约首章 / 卷末大高潮** | **轨道 B · 重装精修道** | 在轨道 A 基础上按需加载 `08-signing-editor.md`、`09-human-ear-reviewer.md`、`10-reader-council.md` | 完整细纲审批 → 成稿 → `signing-check`（前 3 章）+ `council-pack`/`council-merge` → `lock-green` 窗口级局部补丁回拼 + `verify-rewrite --locked-lines` → `draft-settle` + `settle` |
| **接手半截书稿 / 存量百章体检** | 存量接管 | `$SKILL_DIR/prompts/06-ledger-importer.md`、`04-evidence-reviewer.md`、`05-reader-simulator.md` | `import-ledger --auto-characters` → `backfill-prompt` + `settle --batch` → 增量 `doctor --chapters / --changed` → 完结卷用 `seal-volume` 压缩归档 |
| **偏好档位 / 个人技法卡 / 换名 / 发稿** | 工具直达 | `$SKILL_DIR/resources/cli_cheatsheet.md` | `prefs resolve` 查个人/项目档位；`cards query` 查个人跨书技法卡；`rename --dry-run` 安全换名；`export --platform qidian\|fanqie\|qimao\|jjwxc` 导出 `.txt`/`.docx`/`.zip` |

## 资源索引（用到再读）

- **阶段提示词**：
  - 规划与起草：`$SKILL_DIR/prompts/00-style-architect.md`（定语体）、`$SKILL_DIR/prompts/01-beat-planner.md`（排节拍）、`$SKILL_DIR/prompts/02-paratactic-renderer.md`（写正文）、`$SKILL_DIR/prompts/03-targeted-rewriter.md`（局部修改）
  - 独立审读：`$SKILL_DIR/prompts/04-evidence-reviewer.md`（逻辑举证）、`$SKILL_DIR/prompts/05-reader-simulator.md`（双视角读者）、`$SKILL_DIR/prompts/08-signing-editor.md`（买量 45 秒初审）、`$SKILL_DIR/prompts/09-human-ear-reviewer.md`（母语耳感去 AI 腔）、`$SKILL_DIR/prompts/10-reader-council.md`（五路盲审会诊）
  - 活账本维护：`$SKILL_DIR/prompts/06-ledger-importer.md`（旧书建账）、`$SKILL_DIR/prompts/07-chapter-settler.md`（写后结算）
- **规则与方法库**：
  - 四层规则合并：`通用层`（`$SKILL_DIR/configs/zh-linguistics.json` + 繁体层）→ `题材层`（`$SKILL_DIR/configs/genres.json`，9 大题材）→ `子流派层`（`$SKILL_DIR/configs/subgenres.json`，6 个买量子流派）→ `项目层`（`novel.json` + `.inkbone-whitelist`，可用 `disabledRuleIds` 关上层规则）。
  - 写作方法：`$SKILL_DIR/resources/micro_techniques.md`（微技法与卡壳反查）、`$SKILL_DIR/resources/bad_vs_good_cases.md`（14 组正反例）、`$SKILL_DIR/resources/genre_playbooks`（9 份题材剧本卡）、`$SKILL_DIR/resources/cli_cheatsheet.md`（完整命令与台账字段速查）。

## 硬性核验与交付底线

1. **审读必核引文**：任何逻辑、读者、买量、耳感或五路会诊 JSON 都必须先过 `verify-review` 或 `council-merge`——正文里找不到的引文与要求“增加五感/丰富形容词”的越权雕花指令一律拒收。
2. **改稿必守边界**：局部改稿优先输出 `<<<WINDOW k: Lstart-Lend>>>` 补丁交 `lock-green --apply-patch` 回拼，并用 `verify-rewrite` 阻断锁绿区篡改、“其余同原文”省略词与伏笔锚点误删。
3. **写后必闭环合账**：定稿后先跑 `draft-settle` 生成零算术误差骨架（含 `summaryMaxHan: 60` 硬约束），补填实际变动后 `settle` + `check-ledger` 确认 `error = 0`；每章最多按需调一次外部检测留档。
4. **维护与迭代规则**：新增通用规则前用 `rule-stats` 在 `>=2` 万字人类作品中测误报（常见于人类作品的 `taste` 规则只能放项目层）；改动是否有效，固定模型用 `$SKILL_DIR/benchmarks/eval-set/seeds.json` 跑 `eval-pack` / `eval-score`（默认只计真人票）。
