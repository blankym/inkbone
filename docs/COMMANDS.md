# InkBone 完整命令与内置题材速查（38 条命令）

> 日常高频命令可在终端运行 `npx inkbone --help`，全部命令运行 `npx inkbone --help-all`。

## 内置 9 大题材包与 6 个买量子流派

运行 `npx inkbone genres` / `npx inkbone subgenres` 查看详情：

| 主类 ID | 适用题材 | 可选子流派（`--subgenre` 或 `genre:subgenre`） |
| :--- | :--- | :--- |
| `classical-xianxia` | 古典仙侠 / 硬派修真 / 东方玄幻 | — |
| `historical-court` | 历史权谋 / 严肃古风 / 古言正剧 | `boudoir-intrigue`（古言宅斗） |
| `wuxia-jianghu` | 传统新武侠 / 庙堂江湖 | — |
| `mystery-thriller` | 悬疑刑侦 / 民俗诡秘 / 无限流智斗 | `folklore-weird`（规则怪谈）、`infinite-dungeon`（无限副本） |
| `urban-realism` | 现代都市 / 职场商战 / 现实言情 | `era-1980s`（八十年代重生断代）、`urban-tycoon`（都市神豪） |
| `scifi-wasteland` | 科幻废土 / 星际赛博 / 末日求生 | `martial-sequence`（高武灾变序列） |
| `light-fantasy` | 轻小说 / 脑洞欢脱 / 反套路系统 | — |
| `romance-emotional` | 古言女强 / 现代言情 / 双线情感拉扯 | — |
| `general-clean` | 通用洁净叙事（跨题材默认基座） | — |

## 38 条 CLI 命令分组一览

| 分组 | 命令 | 核心用途 |
| :--- | :--- | :--- |
| **建账与活账本** | `genres` / `subgenres` / `init` | 查看题材与子流派 / 生成 `novel.json` 与 `ledger.json` 骨架 |
| | `import-ledger` / `backfill-prompt` | 扫存量章节挖掘角色候选 / 批量生成旧章摘要回填 Prompt |
| | `packet` | 编译防剧透上下文包（`--with-anchor` 挂载三层节奏锚点，`--with-cards` 注入个人技法卡） |
| | `draft-settle` / `settle` / `check-ledger` / `seal-volume` | 零 Token 生成结算骨架 / 无损合账 / 台账健康与余额校验 / 分卷封账归档 |
| | `rename` | 跨 `novel.json`、台账、结算与正文执行原子换名（带 `--dry-run` 与碰撞拦截） |
| **质检、会诊与锁绿** | `normalize` / `check-outline` | 零 Token 清理星号与破折号 / 校验 Stage 1 细纲完整性 |
| | `audit` / `doctor` | 单章确定性审计 / 整书与增量体检（`--chapters` / `--changed`） |
| | `signing-check` / `aigc-check` | 七猫/番茄黄金三章联检 / 离线 280 字滑窗结构报警（报警清零即停） |
| | `rewrite-prompt` / `verify-rewrite` | 生成行号级精准改稿 Prompt / 拦截锁绿篡改、偷懒省略与锚点误删 |
| | `council-pack` / `council-merge` / `lock-green` | 五路盲审任务包 / 逐字引文防幻觉合单 / 双阈值字节级锁绿与窗口补丁回拼 |
| **偏好与技法卡** | `prefs` (`list\|resolve\|init`) | 管理跨书个人创作档位（`~/.inkbone/preferences.json`）与项目覆盖 |
| | `cards` (`list\|query\|add\|show\|set-default\|remove`) | 管理零版权个人与项目技法卡库（`~/.inkbone/cards/` & `.inkbone/cards/`） |
| **拆书、发稿与集成** | `style-profile` / `export` | 零原文泄露统计拆书 / 按 4 大平台导出 `.txt`、内投 Word `.docx` 与 `.zip` |
| | `mcp` | 启动零依赖 stdio MCP Server（20 Tools + 11 Prompts + 12 Resources） |
| **审读、盲测与校准** | `verify-review` / `review-save` / `review-stats` | 审读引文核验 / 按正文哈希归档 / 问题趋势统计 |
| | `eval-pack` / `eval-score` | 生成匿名 X/Y 盲读包 / 统计真人票胜率与符号检验 `p` 值 |
| | `profile` / `calibrate` / `rule-stats` / `mine` / `detect` / `benchmark` | 20+ 指标 / 人类区间校准 / 误报统计 / 高频搭配挖掘 / 单次留档外部检测 / 基准复现 |
