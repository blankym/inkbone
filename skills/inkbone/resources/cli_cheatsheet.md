# InkBone CLI 与高级参数速查（按需查阅）

本文件是 `$SKILL_DIR/SKILL.md` 的详细命令参考。日常任务只需查阅对应分组，不必一次性全部加载。

运行前缀说明：
- 已挂载 MCP 时，直接调用对应 `inkbone_*` 工具（共 20 Tools + 11 Prompts + 12 Resources）；
- 已全局安装时，用 `inkbone <cmd>`；
- 随包运行时，用 `node "$SKILL_DIR/bin/inkbone.mjs" <cmd>`。

## 1. 建账、活账本与分卷维护

| 命令 | 常用参数与说明 |
| :--- | :--- |
| `genres` / `subgenres` | 列出 9 个主类题材包 / 6 个买量子流派（`era-1980s`、`folklore-weird`、`martial-sequence`、`boudoir-intrigue`、`urban-tycoon`、`infinite-dungeon`） |
| `init [dir]` | `--genre <id> [--subgenre <id>] --title <书名> [--force]`：生成 `novel.json` 与 `ledger.json` |
| `import-ledger <dir>` | `--auto-characters [--merge <ledger.json>] --out <ledger.json>`：扫描旧章挖掘角色候选 |
| `packet` | `--ledger <ledger.json> --chapter <N> [--prev <上章.md>] [--with-anchor] [--self-anchor <好章或目录>] [--with-cards [--card-tag <sceneTag>]] [--genre <id>] [--subgenre <id>] [--active-characters <a,b>] [--max-idle <n>]` |
| `draft-settle <ch.md>` | `--ledger <ledger.json> [--chapter <N>] [--out <patch.json>]`：零 Token 生成结算骨架（字数、出场角色、期初余额、到期伏笔候选与 `summaryMaxHan: 60` 约束） |
| `settle` | `--ledger <ledger.json> --patch <patch.json> [--batch] [--dry-run]`：无损合入单章或批量结算 |
| `check-ledger <ledger.json>` | `[--current <N>] [--overdue <20>]`：校验章号连贯、揭露顺序、资源余额守恒、刻板脸谱起名与逾期伏笔 |
| `seal-volume` | `--ledger <ledger.json> --volume <卷号> --to <末章> [--from <首章>] [--title <卷名>] [--dry-run]`：压缩旧卷并休眠边缘龙套 |
| `backfill-prompt <dir>` | `--ledger <ledger.json> [--batch-size 5] [--limit 1]`：为缺摘要的旧章分批生成回填 Prompt |
| `rename [dir]` | `(--from <旧> --to <新> \| --pair <旧=新>... \| --map <map.json>) [--dry-run] [--no-deprecated] [--force]`：跨全载体原子换名 |

## 2. 确定性审计、买量签约尺与五路会诊

| 命令 | 常用参数与说明 |
| :--- | :--- |
| `normalize <file\|dir>` | `[--check] [--strip-bold] [--fix-emdash]`：零 Token 清理误留加粗星号、分隔线与破折号 |
| `check-outline <file\|dir>` | 校验 Stage 1 细纲是否遗漏要素或残存 `[待补充]` |
| `audit <ch.md>` | `[--genre <id>[:sub]] [--variant auto\|zh-hans\|zh-hant] [--format md\|json] [--lang zh\|en] [--ledger <ledger.json> --chapter <N> --prev <上章.md>] [--outline-chapter <细纲.md>] [--golden-three] [--signing-guard [--blurb <简介.md>]] [--aigc-guard] [--skip-length] [--no-project] [--no-ledger] [--strict]` |
| `doctor <file\|dir>` | `[--chapters <40-45>] [--changed [git-ref]] [--outline <dir>] [--ledger <ledger.json>] [--aigc-guard] [--json]`：整书或增量体检（保留前章跨章回声检测） |
| `signing-check <ch1\|dir>` | `[--blurb <简介.md>] [--json]`：七猫/番茄首章与黄金三章跨章联检（报警清零即停） |
| `aigc-check <file\|dir>` | `[--threshold 0.5] [--ledger <ledger.json>] [--json]`：离线 280 字滑窗结构报警器（报警清零即停，不预测外部检测分） |
| `rewrite-prompt <ch.md>` | `[--genre <id>] [--signing-guard] [--aigc-guard] [--skip-length]`：生成可直接粘贴给大模型的行号级改稿 Prompt |
| `council-pack <ch.md>` | `[--genre <id>] [--roles <r1,r2>] [--out <dir>] [--json]`：生成 5 路独立盲审任务包 |
| `council-merge <ch.md> <b1.json>...` | `[--out <plan.md>] [--json]`：逐字引文防幻觉核验并聚类 `P0/P1/P2` 手术单 |
| `lock-green <ch.md>` | `[--segments "1139:0.61,..." \| --report-file <txt>] [--lock-threshold 0.38] [--min-island 450] [--apply-patch <patch.md>] [--patch-out <merged.md>]`：双阈值字节级锁绿与窗口补丁无损回拼 |
| `verify-rewrite <old.md> <new.md>` | `[--lines <3,7> \| --targets <audit.json>] [--locked-lines <21-31,55-121>] [--ledger <ledger.json> --chapter <N>] [--strict]`：拦截锁绿篡改、偷懒省略、伏笔锚点误删与越界重写 |

## 3. 个人技法卡库与创作档位偏好（跨书沉淀，升级不丢）

| 命令 | 常用参数与说明 |
| :--- | :--- |
| `prefs list` | 查看 5 种内置创作档位（`daily-fast` / `golden-three-buyout` / `climax-polish` / `legacy-takeover` / `quick-clean`） |
| `prefs resolve` | `[--project <小说目录>] [--json]`：解析 `默认档位 -> ~/.inkbone/preferences.json -> 项目覆盖` 后的最终生效配置与推荐 CLI 参数 |
| `prefs init` | `--mode <modeId> [--scope user\|project] [--project <小说目录>]`：写入个人全局或项目偏好文件 |
| `cards list` | `[--project <小说目录>] [--json]`：列出个人库（`~/.inkbone/cards/`）与项目库（`.inkbone/cards/`）合并后的全部技法卡 |
| `cards query` | `[--scene <sceneTag>] [--genre <id>] [--q <关键词>] [--limit 5] [--project <小说目录>] [--json]`：按场景标签与题材检索技法卡（默认卡自动置顶） |
| `cards add` | `--file <card.json> [--scope user\|project] [--project <小说目录>]`：校验并保存技法卡（零版权门禁：仅允许 `abstract-craft` 或 `<=320` 字 `self-authored` 片段） |
| `cards set-default` | `--id <cardId> [--scene <sceneTag>] [--scope user\|project] [--project <小说目录>]`：把指定技法卡设为该场景默认首选 |
| `cards show <cardId>` | `[--project <小说目录>]`：查看单张技法卡详情 |
| `cards remove <cardId>` | `[--scope user\|project] [--project <小说目录>]`：删除指定作用域的技法卡 |

## 4. 拆书、发稿、盲读评测与规则校准

| 命令 | 常用参数与说明 |
| :--- | :--- |
| `style-profile <样本目录>` | `[--out style.json]`：零原文泄露提取纯统计节奏画像与 `customGates` |
| `export <章节目录>` | `--platform qidian\|fanqie\|qimao\|jjwxc [--out <dir>] [--merge-out <book.txt>] [--docx-out <内投.docx>] [--zip-out <分章.zip>] [--outline <大纲.md>] [--title <书名>]` |
| `verify-review` / `review-save` / `review-stats` | 逐字核验审读引文 / 按正文哈希归档 / 统计问题与跳读趋势 |
| `eval-pack` / `eval-score` | 生成匿名 X/Y 盲读包 / 统计真人票胜率与符号检验 `p` 值（默认仅计 `human` 票） |
| `profile` / `calibrate` / `rule-stats` / `mine` / `detect` / `benchmark` | 20+ 语言学指标 / 人类区间校准 / 误报统计 / 高频搭配挖掘 / 单次留档外部检测 / 公开基准复现 |

## 5. 台账硬守卫字段速查

- **防诈尸**：`characterSnapshots[name].status = "deceased"` 或 `deceasedCharacters[]` → `DECEASED_CHARACTER_APPEARANCE`
- **短线战术道具**：`foreshadowing` / `tacticalProps` 记 `mustResolveByChapter` + `anchorTerm` → `UNRESOLVED_TACTICAL_PROP`
- **可执行世界观铁律**：`immutableWorldRules` 记 `{ id, rule, forbiddenPattern, activeChapters, exemptTerms }` → `WORLD_RULE_VIOLATION`
- **跨章资源守恒**：`chapters[].resourceDeltas` 记 `{ before, delta, after }` → `RESOURCE_LEDGER_MISMATCH`
