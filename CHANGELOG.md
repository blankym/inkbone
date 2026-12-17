# Changelog

## 3.1.0 — 2026-12

### 生态与产品化升级：创作档位偏好台、零版权个人技法卡库、3 章端到端公开 Demo 与多章消融报告（完全向后兼容 v3.0）
- **跨书创作档位与个人/项目四态偏好继承（`configs/workflow-presets.json` + `src/core/workflow-presets.mjs` + `inkbone prefs` / `inkbone_prefs`）**：
  - 内置 5 种场景档位（`daily-fast` 日常日更轻盈档、`golden-three-buyout` 黄金三章买量冲签档、`climax-polish` 卷末高潮重装精修档、`legacy-takeover` 存量百章接管体检档、`quick-clean` 单章救急零账本快修档）；
  - 支持 `inherit / off / auto / on` 四态继承（默认档位 → `~/.inkbone/preferences.json` → 项目 `.inkbone/preferences.json` 或 `novel.json`），个人配置独立于 Skill 安装目录之外，升级不丢偏好。
- **零版权跨书个人技法卡库（`src/core/card-library.mjs` + `inkbone cards` / `inkbone_cards` + `packet --with-cards`）**：
  - 支持用户全局（`~/.inkbone/cards/`）与项目级（`.inkbone/cards/`）双层合并与按场景默认卡置顶查询；
  - 强制防版权外泄门禁：仅允许 `abstract-craft` 抽象技法步骤卡或 `<=320` 汉字的 `self-authored` 作者原创切片，直接拒绝收录第三方小说原文；支持在 `packet --with-cards --card-tag <tag>` 自动注入匹配技法卡。
- **纯浏览器在线试跑台新增 Tab 5「创作档位配置台与技法卡」（`docs/`）**：
  - 零上传可视化切换 5 种创作档位与单项四态微调，支持一键同步开关至 Tab 1 单章体检、一键复制推荐 CLI 命令并导出 `novel.json` / `preferences.json`，同时内置实时防版权校验的个人技法卡构建器。
- **端到端 3 章公开示范工程与可复现多章消融报告（`demo/herb-garden-ledger/` + `benchmarks/serial-ablation-report.md`）**：
  - 新增 100% 原创古典仙侠 3 章示范工程，公开每一步由真实 CLI 产出的防剧透 `packet`、AI 初稿体检、五路盲审防幻觉合单（100% 拦截编造假引文与“增加五感”越权评语）、字节级锁绿窗口补丁回拼、3 章合账 `ledger.json` 与 100/100（`S`）买量联检报告；
  - 新增 `scripts/run-serial-eval.mjs` 一键复现多章连载确定性消融对比报告，并明确界定确定性门禁与真人盲读的主观评估边界。
- **`SKILL.md` 路由瘦身、官方插件清单、分客户端指南与定制双语架构图**：
  - `skills/inkbone/SKILL.md` 精简为 52 行清晰任务路由器，完整 38 条命令速查下沉至按需读取的 `resources/cli_cheatsheet.md`（同步暴露为第 12 份 MCP Resource `inkbone://craft/cli-cheatsheet`）；
  - 根目录新增 `.claude-plugin/plugin.json` 与 `.codex-plugin/plugin.json` 插件生态清单，补齐 `docs/getting-started/` 分客户端上手指南、`docs/ARCHITECTURE.md`、`docs/COMMANDS.md` 及中英双语定制 SVG 架构图/双轨工作流图，重写降噪版中英 `README`。
- **CLI、MCP、跨端同步与 Windows 兼容性修复**：
  - CLI 扩充至 **38 条命令**；MCP Server 升级至 **20 Tools + 11 Prompts + 12 Resources**；VS Code 扩展同步至 `3.1.0`；
  - 修复 `scripts/build-docs.mjs` 在 Windows 下因反斜杠路径分隔符导致 `check:docs` 误报的 bug，并优化 `tests/inkbone.test.mjs` 脚手架测试改用系统临时目录避免云盘同步竞争（全量测试扩充至 **116 项**）。

## 3.0.0 — 2026-12

### 重大架构升级：说书人母语口述生成、双轨日更黄金快车道、五路盲审会诊团与双阈值窗口级锁绿引擎（完全向后兼容 v2.x）
- **三层母语口述节奏锚点体系：题材主锚点 + 按幕 4 场景态微锚点 + 原书活体声纹 `Self-Anchor`（`configs/cadence-anchors.json` + `packet --with-anchor [--self-anchor]`）**：
  - 为全部 9 个主类题材与 6 个买量子流派内置 100% 原创、无单书专名绑定的 220–280 字真人说书口述节奏引子；
  - 新增顶层 `sceneModes` **4 场景态 80–115 字微切片**（`clash_banter` 当面顶牛交锋、`solo_suspense` 孤行静场悬疑、`kinetic_craft_combat` 高烈度死斗与跳帧手艺、`formal_court` 庙堂礼法机锋），并导出 `resolveSceneModeAnchors` / `resolveSceneModeAnchorsFromConfig`，专门治愈大模型写过 2,000 字进入中后段动作或独处幕时锚点效应衰减、滑回“先……再……随后……”SOP 工序说明书的顽疾；
  - `boundary-compiler` 新增 `extractSelfAnchorsFromProse`（接入 CLI `packet --self-anchor <file|dir>` 与 MCP `inkbone_packet` 的 `selfAnchorPaths` / `selfAnchorTexts`）：零额外 LLM 调用，自动从本书前文或代表好章中按 3–4 自然段（120–240 汉字）滑窗抽取**零未解锁剧透词、零单轮 `>=65` 字长说明书引号、零连续 `NNN` 静态墙且句长起伏鲜明**的原书活体声纹切片（最多 2 段：`dialogue_turn` 与 `kinetic_or_solo`），并在台账历史 `coreSummary > 90` 字时自动注入 `styleDriftWarning` 防书面梗概扩写漂移。
- **跨题材场景弹性分流与“引号皮说明书”实证探针（`01` / `02` / `03` / `09` / `10` v3.0 + `aigc-guard` 纯确定性结构门控）**：
  - 解除对古典仙侠死斗、规则怪谈/民俗孤行夜探、废土独狼与朝堂奏对等题材的“一刀切强制凑人聊天”过拟合束缚，确立按场景态弹性分流：多人戏把背景藏进当面抢白与打断，独行/死斗戏允许零对白但严禁站桩背履历，必须靠限知感官异变、物理微阻力与砍半工序跳帧推进；
  - 新增四项高区分度确定性结构探针，并将 `aigc-guard` 彻底去伪概率化为 100% 确定性结构病灶布尔门控（废除无跨书预测力的线性伪概率公式）：
    1. `SOLO_OPENING_BACKSTORY_DUMP`（`opening_solo_dump`）：拦截开篇前 900 字连续 `>= 4` 段纯旁白独自背前世/病历单且缺乏即时物理危机或对白交锋的独角戏重灾区；
    2. `DIALOGUE_BUREAUCRATIC_LEAK`（`dialogue_bureaucratic_leak`）：精准拦截日常引号对白内背诵超长公文书名号表头、红头文件编号、档案书面语及分号排比演讲；
    3. `EXPOSITORY_MONOLOGUE_IN_QUOTES`（`expository_monologue_quote`）：精准拦截借角色之口单轮连续讲满 `>= 75` 汉字且堆砌 `>= 3` 个书面因果/工序连接词（`因此/之所以/换句话说/首先/其次`）的“披引号皮科普说明书”，并取消引号对 `>= 5` 字修饰砖块硬拼的豁免盲区；
    4. `lexical_echo_starvation`（`mattr200` + `bigramEcho120`）：识别每句伴随微距道具特写导致的 200 字同义替换过载与局部双字词复现饥饿。
  - `resources/bad_vs_good_cases.md` 扩充至 14 组对照（新增案例十三「破除开篇独角戏灌设定」、案例十四「剔除台词公文文件号与微距道具走秀」）。
- **日更 3 步黄金快车道与零 Token 半自动结算草案生成器（`draft-settle` / `inkbone_draft_settle` + 双轨工作流）**：
  - 在 `ledger-manager` 新增 `draftChapterSettlement` 与 `draftSettlementFromFile`（接入 CLI `inkbone draft-settle` 与第 18 个 MCP 工具 `inkbone_draft_settle`，对空章与非法章号严格 Fail-Closed）：自动统计纯净正文有效汉字数 `hanCount`、按首次出现序扫描活跃角色与重唤醒休眠角色（`reawakenedHint` 合账时自动净化剥离）、汇总已封卷种子与前序流水预填每项资源的精确期初余额（`before/after, delta=0`）、提示到期或正文命中的 `foreshadowingCandidates`，并预置 `summaryMaxHan: 60` 硬约束阻断 300 字公文长梗概；
  - 在 `SKILL.md` 与中英 `README` 正式确立**【日常日更 3 步黄金快车道（单章仅 2 次 LLM 调用，零断账）】vs【黄金三章 / 核心高潮重装精修道】**双轨标准工作流。
- **五路独立盲审会诊编排与去重合单引擎（`council-pack` / `council-merge` + `prompts/10-reader-council.md`）**：
  - 新增纯内存 `src/core/council-orchestrator.mjs` 与 `src/council-orchestrator.mjs`，内置 5 个正交盲审角色契约（`veteran_bookworm`、`era_craft_factchecker`、`mother_tongue_editor`、`buyout_signing_chief`、`cold_first_reader`）；
  - `mergeCouncilBallots` 自动执行原文逐字引文防幻觉核验（幻觉引文与“加五感/形容词”八股评语直接剔除，语义级引文误报支持降级保留），按重叠行聚类输出 `P0 / P1 / P2` 分级《会诊手术单》。
- **双阈值字节级锁绿、临界窄岛吞并与窗口级补丁无损回拼（`lock-green` + `verify-rewrite --locked-lines`）**：
  - 新增纯内存 `src/core/green-lock-planner.mjs` 与 `src/green-lock-planner.mjs`：兼容 API 自动模式与免 API 网页报告模式（默认 `--max-drift 0.03` Fail-Closed 对齐门禁）；引入 `--lock-threshold`（默认 `0.38`）稳态深绿锁与 `--min-island`（默认 `450` 字）临界浅绿窄岛自动吞并重铸机制；
  - 新增 `<<<WINDOW k: Lstart-Lend>>>` 局部窗口补丁协议与 `--apply-patch` / `--patch-out` 字节级无损回拼引擎，彻底消灭大模型全章输出引发的锁绿区越界误改，配合 `verify-rewrite --locked-lines`（`LOCKED_GREEN_SPAN_MUTATED`）双重兜底。
- **CLI、MCP、文档与跨端同步升级至 `3.0.0`**：
  - CLI 扩充至 **36 条命令**；MCP Server 升级至 **18 Tools + 11 Prompts + 11 Resources**；VS Code 扩展、Browser Playground 与随包 Skill 全面同步至 `3.0.0`。

## 2.3.2 (Pre-3.0 Foundation) — 深层去 AI 味与文风质感升级

### 新增与改进（源自全绿人类名家语料与橙区稿跨书对比实证）
- **台账级“反 AI 样板戏脸谱起名”预警（`CLICHE_ARCHETYPE_CHARACTER_NAME`）**：
  - `configs/zh-linguistics.json` 新增 `clicheArchetypeNames`，`validateLedger`（CLI `check-ledger` / MCP `inkbone_check_ledger` / 在线试跑台同源生效）在 Stage 0 建账阶段自动预警刻板标签名（如`耀祖/招娣/翠花/富贵/如烟/傲天`）与高频默认名扎堆，引导作者用 `inkbone rename` 换用贴合地域辈分的鲜活真名（支持 `allowArchetypeNames: true` 显式豁免）。
- **群像戏“点名册式主语轮换”连击拦截（`actor_rollcall` in `continuity`）**：
  - 修补 `scanSubjectContinuity` 此前仅统计单主角连击而放行“甲做X → 乙做Y → 丙做Z → 丁做W”轮换全名顶格起头的盲区；连续 `>= 5` 段以任意角色名顶格起头时触发 `opening_pattern_streak (actor_rollcall)` 提示，引导穿插器物动静切镜与先动作后主语。
- **心理算盘“喂饭旁白”修辞拦截（`rhet_motivation_spoonfeed`）**：
  - `rhetoricalRules` 新增对叙述层高频替配角直白解说算计动机的拦截（如`正愁……没法下台`、`还指望看见……出丑/消息`、`憋了一早上的浊气总算吐了出来`、`再也没了……的威风/派头`、`心里头犯起了嘀咕`），要求删掉喂饭解说、留三分白给读者品味举止反差。
- **收紧 `AAAA` 动作冒号乒乓墙并新增“匀速中长句滑梯”监测（`aigc-guard`）**：
  - `action_colon_wall` 滑窗门槛由连续 6 段收紧至连续 `>= 4` 段（或窗内占比 `>= 75%`），默认全章同构连击由 8 段收紧至 5 段；新增 `midband_sentence_glide` 识别全窗挤在 24–50 字匀速带且零 `<= 12` 字短切气口的温吞淀粉句群。
- **提示词与正反例弹药库升级 + CLI 多 `--pair` 累加修复**：
  - 升级 `prompts/00-style-architect.md`、`02-paratactic-renderer.md`、`09-human-ear-reviewer.md` 并扩充 `resources/bad_vs_good_cases.md` 至 12 组对照（新增案例十一「去心理算盘喂饭腔与冷切留白」、案例十二「破除点名册主语轮换与 `AAAA` 乒乓墙」）；
  - 修复 CLI `parseFlags` 在重复传入多个 `--pair A=B --pair C=D` 时仅保留末项的问题。

## 2.3.1 — 2026-12

### 实测校准补丁与缺陷修复（源自黄金三章盲测与朱雀 A/B 对照复盘 · 完全向后兼容 v2.3.0）
- **补齐否定对称判断变体拦截（`sym_not_like_but_like` & `sym_bare_not_is`）**：
  - `configs/zh-linguistics.json` 对称骨架新增 `不像A，倒像/更像B` 与纠正剖析式 `不是A，是（上个月/因为/新换……）B`，并入 `not_is` 家族统一计入密度升级门禁，同时豁免口语谦辞（`不是我不给留情面`）与日常反问句。
- **补齐捧哏套词、换皮静场句与慢镜尾缀拦截**：
  - `forbiddenCliches` 新增叙述层规则 `cliche_gasp_thigh_slap`（`倒吸一口凉气 / 猛地一拍大腿`）、`cliche_silent_pin_drop`（`会议室里静得能听见……声 / 落针可闻`）与 `cliche_flat_calm_tag`（`语气平静` 句尾标签及 `屏住呼吸……擦/刮/切了三下` 慢镜拆解）。
- **升级 Stage 2 / Stage 3d / Stage 4 提示词（破除“行业装逼八步曲”与单人百字机理科普）**：
  - `prompts/02-paratactic-renderer.md`、`prompts/09-human-ear-reviewer.md` 与 `prompts/03-targeted-rewriter.md` 明确禁止“配角惊呼捧哏 → 主角独白背诵百字完整物理/医理故障闭环 → 静场听钟声 → 旁白出面解说绝活难度”高可预测模板，要求分一半病因由在场内行配角自行顿悟接话。
- **扩充写实/年代商业爽点与承诺锚点词表（`signing-guard`）**：
  - `src/core/signing-guard.mjs` 在保持零汉字字面量（纯 Unicode 转义）的前提下，为 `RE_PROGRESSION_PAYOFF`、`RE_COUNTER_PAYOFF` 与 `extractPromiseKeywords` 补入写实年代与职场打脸进阶信号（`三级工/破格/转正/攻关组/认怂/赔罪/欠条/停职/清退/抚恤金/顶替/粮票/外汇券`），消除年代写实爽文在多章 `signing-check` 中的反杀/晋升漏计。
- **修复 `golden_opening_slow_start` 首字对白诊断文案假阳性**：
  - 修复 `src/core/auditor.mjs` 在首屏已含对白（如 `firstDialogueAtHan === 0`）但因缺乏冲突词触发慢热提示时，仍硬编码输出 `lacks dialogue (first dialogue at 0 Han)` 的自相矛盾描述，并同步扩充 `goldenOpeningGuard` 写实剥夺冲突动词。

## 2.3.0 — 2026-12

### 新增与改进（源自长篇连载与买量新书实战的五大工程升级 · 完全向后兼容 v2.x）
- **全书跨载体安全改名与账实同步引擎（`inkbone rename` + `inkbone_rename`）**：
  - 新增纯内存 `src/core/renamer.mjs` 与事务级协调层 `src/renamer.mjs`，一次性原子同步 `novel.json`、`ledger.json`（含 `characterSnapshots` / `resourceLedger` 键名与正文引用）、`_settlements/*.json`、`.inkbone-whitelist` 与正文章节/大纲；
  - 支持 `A <-> B` 单遍同步互换（不互相覆盖）与包含超串目标词的幂等升级（如 `开山刀 -> 破限开山刀` 重复运行绝不叠加，且自动避免将子串旧名塞入 `deprecatedTerms` 自残）；
  - 内置单汉字误伤拦截、台账同名角色快照吞并拦截与 `--dry-run` 零写盘预演，全量内存校验通过后经临时文件原子落盘。
- **局部改稿“防误删与防越界”差分守卫（`inkbone verify-rewrite` + `inkbone_verify_rewrite`）**：
  - 新增 `src/core/rewrite-guard.mjs` 与 `src/rewrite-guard.mjs`，专治大模型执行 Stage 4 局部改稿时顺手删丢伏笔道具或偷懒截断：
    1. `LAZY_OMISSION_PLACEHOLDER`（`error`）：阻断“其余同原文 / 保持原文不变 / 此处省略”等偷懒占位符；
    2. `ANCHOR_TERM_LOST`（`error`）：核验本章 `requiredAnchors` / `mustInclude` 以及原稿已出现的活跃 `foreshadowing` / `tacticalProps` 锚点改后零丢失；
    3. `UNREQUESTED_REWRITE_ON_CLEAN_CHAPTER` & `COLLATERAL_LINE_REWRITE`：基于动态规划 LCS 段落对齐，拦截空手术单擅改与超出待改行邻域的大面积越界重写；
    4. `WORD_COUNT_COLLAPSE`、`DIALOGUE_TURNS_GUTTED` & `ACTIVE_CHARACTER_DROPPED`：监控字数断崖坍缩、对白轮次腰斩与出场角色蒸发。
- **黄金三章“跨章升级链与真假断章”买量联检（`signing-check` 多章序列模式）**：
  - `evaluateMultiChapterSigning` 新增跨章断章钩承接检测（`SIGNING_FAKE_CLIFFHANGER_DEFUSION`，拦截“上章刀抵咽喉，下章一觉睡到天亮泡茶算水电费”的假断章泄气）、前两章连憋零反杀检测（`SIGNING_PROLONGED_SUPPRESSION_NO_PAYOFF`）及黄金三章全段简介承诺兑现核验（`SIGNING_BLURB_UNFULFILLED_IN_GOLDEN_THREE`）。
- **百万字长篇分卷封账与上下文分层（`inkbone seal-volume` + `inkbone_seal_volume`）**：
  - `ledger-manager` 新增 `sealLedgerVolume`：未结清到期短线道具或存在空摘要章节时 fail-closed 拒封；封账后将旧卷章节压缩归入 `volumeSummaries` 与 `archivedVolumes`，自动休眠长期未出场的边缘龙套至 `dormantCharacterSnapshots`（后续章节 `settle` 重出场时自动无损唤醒恢复历史背包底账），同时固化 `deceasedCharacters` 防诈尸名录与 `closingResourceBalances` 跨卷资源余额种子；
  - `compileBoundaryPacket` 自动附带脱敏后的 `volumeSummaries` 并支持 `--max-idle` 快照休眠裁剪，同时兼容 `forbiddenTermsBeforeReveal` 与 `mustInclude` 字段别名。
- **6 个买量高频二级子流派与时代断代防穿帮层（`configs/subgenres.json` + `subgenres` / `--subgenre`）**：
  - 在不改变原有 9 个主类 ID 的前提下新增四层规则合并（`universal -> genre -> subgenre -> project`），支持 `--subgenre <id>` 或复合写法 `--genre urban-realism:era-1980s`（父子不匹配时显式报错）；
  - 内置 `era-1980s`（年代重生 · 拦截二维码/微信/高铁/PUA 等现代穿帮）、`folklore-weird`（规则怪谈/中式民俗）、`martial-sequence`（高武灾变序列 · 拦截灵石/筑基等修仙串味）、`boudoir-intrigue`（古言宅斗 · 拦截民政局/亲子鉴定等现代词）、`urban-tycoon`（都市神豪）与 `infinite-dungeon`（无限副本）；
  - 同步接入 CLI（32 条命令）、MCP（14 Tools + 10 Prompts + 11 Resources）、在线试跑台子流派联动下拉框、VS Code 扩展 `2.3.0` 与 93 项自动化测试。

## 2.2.0 — 2026-12

### 更正：几把尺子退回报警器的位置
- **删掉“的”字目标区间**：`03-targeted-rewriter.md`、`resources/bad_vs_good_cases.md`、`configs/messages.json`（中英文各一处）和 `src/core/auditor.mjs` 的审计提示里，原来写着“每百字保持 1.45～2.15 个‘的’”。这个区间是从检测器分数倒推出来的，和人类名家每百字 2.5～5 个“的”的常见水平对不上，而且《收尸问仙》第 1 章从 v2 到 v9 把“的”从 3.78 删到 1.93，朱雀分并没有变好。现在只保留一条：不要删“的”来压分；删“的”后冒出来的“这/那”和实词硬拼砖块才需要改。
- **`aigc-check` 去掉“高频网文人名”打分项**：同一段文字只换人名，外部检测分就能跳 0.40 以上，说明它量的不是写得好不好，留着只会引导作者为躲检测器改名。
- **`aigc-check` 报告去掉 `Est. Human%`**，分段标签从 `SUSPECTED_AI / HUMAN_LIKE` 改成 `ALARM / OK`。跨书留一验证显示，这些离线特征对一本新书的外部检测分基本没有预测力（去掉人名和重复样本后 AUC 约 0.48～0.60）。报告和 SKILL.md 都写明：它只是烟雾报警器，报警清零就停，不为压分改稿。
- **签约评分不再当写作目标**：SKILL.md 写明 `signing-check` 数的是“死/杀/血”这类字眼出现了几次，报警清零即可，不要把分数写进节拍表。

### 盲读计票分开真人票和模型票
- `eval-pack` 生成的选票新增 `readerType` 字段：真人填 `human`，模型填 `model`。
- `eval-score` 默认只统计真人票；模型票和未填类型的票在 `byReaderType` 里单列，不计入胜率和符号检验。没有真人票时会给出警告，胜率显示为空。需要时可加 `--include-model` / `--include-unspecified`。

### 新增与改进（商业买量签约审稿尺与盲审语义去 AI 腔 · 专治直投“切入点普通/叙述平淡”秒拒）
- **七猫/番茄商业买量首章与黄金三章五维签约评估引擎（`signing-check` + `--signing-guard` + `inkbone_signing_check`）**：
  - 新增纯内存零依赖模块 `src/core/signing-guard.mjs` 与 `src/signing-guard.mjs`，围绕真实买量平台 45 秒初审标准做结构化报警（`0–100` 分，`S/A/B/C` 评级）：
    1. `SIGNING_SLOW_COLD_OPEN`：拦截前 220 字无生死危机、无背叛恨点、独自干杂活或写景的慢热开局；
    2. `SIGNING_MUNDANE_OPENING`：拦截首屏 500 字落入算房租水电、修家电、日常寒暄等伪冲突切口；
    3. `SIGNING_PREMATURE_WALKTHROUGH`：拦截开篇前 1200 字由金手指/面板提前剧透“几分钟后谁来、怎么赢、拿多少赏金”的全知说明书泄底（悬念归零元凶）；
    4. `SIGNING_FLAT_EMOTIONAL_PULSE`：拦截因过度去 AI 味导致的“喝茶嗑瓜子监控录像式白描”，要求保留生理痛感、狠劲与情绪负资产；
    5. `SIGNING_HOOK_BAIT_SWITCH` & `SIGNING_WEAK_CLIFFHANGER`：核验简介核心奇观是否在前 1200 字兑现，以及章尾 260 字是否具备强断章钩（显式传入 `--blurb` / `blurbPath` 文件不存在时直接 fail-closed 报错，绝不静默跳过）。
  - 收紧 `--golden-three`（`checkGoldenOpeningPacing`）：首屏即便出现引号对白，若前 380 字冲突危机词为 0（纯日常闲聊），同样触发 `GOLDEN_OPENING_SLOW_START` 告警。
- **商业买量主编审读、盲审语义去 AI 腔提示词与滑窗规则升级**：
  - 新增第 9 个阶段提示词 `prompts/08-signing-editor.md`（MCP Prompt `inkbone/signing-editor`），支持 6 类可经 `verify-review` 逐字引文核验的拒签诊断分类；
  - 新增第 10 个阶段提示词 `prompts/09-human-ear-reviewer.md`（MCP Prompt `inkbone/human-ear-reviewer`），用人类母语耳感揪出正则看不见的 5 类“语义层 AI 叙事病”（`ai_as_you_know_dialogue` 知情人互背说明书、`ai_stage_gesture_pingpong` 舞台剧微动作乒乓墙、`ai_turn_based_npc` 回合制木桩反派、`ai_scene_teleport_seam` 断片跳场缝、`ai_redundant_modifier_padding` 无效前置修饰垫话），同样强制 `verify-review` 逐字引文核验；
  - `aigc-guard` 280 字滑窗新增夸张副词堆叠（`melodrama_intensifier_stack`）与独立系统方括号刷屏（`system_bracket_spam`）识别；
  - 扩充 `resources/genre_playbooks/scifi-wasteland.md`（新增「灾变末世 · 高武序列杀伐」七猫黄金三章秒签五条铁律）与 `prompts/02-paratactic-renderer.md`（明确“签约爽感绝对优先，严禁为刷外部 AI 绿标磨平人物痛感与生死冲突”）。
- **在线试跑台、MCP 与 VS Code 扩展对齐 v2.2.0（87 项自动化测试）**：
  - 在线试跑台（`docs/`）新增 `--signing-guard` 勾选开关与可选“简介 / 核心卖点”输入框联动，纯浏览器实时校验首章货不对板风险；
  - `inkbone_audit` MCP 工具补齐 `blurbText` / `blurbPath` 参数，完整对齐 `11 Tools + 10 Prompts + 11 Resources`；
  - VS Code / Cursor 扩展升级至 `2.2.0`，新增 `inkbone.signingGuard`、`inkbone.aigcGuard`、`inkbone.goldenThree` 显式配置开关与设置变更热刷新。

## 2.1.0 — 2026-11

### 新增与改进（完全向后兼容 v2.0 CLI、MCP 与台账格式）
- **离线 280 字滑窗 AIGC 结构熵与虚词双侧护栏（`aigc-check` + `--aigc-guard` + `inkbone_aigc_check`）**：
  - 新增纯内存零依赖模块 `src/core/aigc-guard.mjs` 与本地封装 `src/aigc-guard.mjs`，同时接入 CLI、Browser Playground（`--aigc-guard` 勾选开关）、Browser Doctor 与第 10 个 MCP 工具 `inkbone_aigc_check`；
  - 区分五类自然段结构句式（`N` 纯叙述、`A` 动作冒号、`Q` 首引号单轮、`S` 居中提示语夹心、`M` 多轮冒号复合段），计算段落句式香农熵并精准识别 `SSS+` 连续夹心对话同构与长串 `A` 动作冒号墙；
  - 实施双侧`的`字护栏与引号外叙述层指代/砖块扫描：拦截因“强抠`的`字（`<1.25/百字`）改塞`这/那`指示词或硬拼 `>=6` 字实词定语砖块”引发的越改越假反弹，同时自动豁免台账角色名与项目白名单，避免误伤鲜活口语对白；
  - 默认 `audit` / `doctor` 模式下仅输出 `cadenceEntropy`、`sandwichParaRatio`、`demonsPer100Han`、`maxWindowAigcRisk` 作为 `info` 参考指标（对既有合规书稿保持 100% 零误报），显式传入 `--aigc-guard` 或运行 `aigc-check` 时输出行级局部改稿目标。
- **高区分度对话标点与叙事结构套路扩充**：
  - `configs/zh-linguistics.json` 新增对话标点规则 `dialogue_period_before_quote`（同段内高频出现`动作。“台词。”`句号贴左引号硬切）、修辞规则 `rhet_panel_dossier_recitation`（第三人称旁白说明书式播报折价单/账单/面板数字），以及禁用套话 `cliche_speakerphone_briefing`（免提静默两秒传出干脆嗓音）与 `cliche_bystander_choke_mutter`（旁观者呛汤低声嘀咕切镜）；
  - `configs/genres.json` 通用水词新增 `filler_eat_sleep_boil_montage`（补觉睡醒烧热水日常蒙太奇），`urban-realism` 与 `light-fantasy` 新增警情通报量词 `reg_news_classifier_demonstrative`（`这名/那名男子/摊主`）。
- **起草/局部改稿提示词与 10 组正反例升级**：
  - 升级 `prompts/02-paratactic-renderer.md`（v1.2）与 `prompts/03-targeted-rewriter.md`（v1.2），区分上位者冷硬短句与市井日常角色口语呼吸（`吧/吗/啊/呢`），明确面板/账目数字走当面抢白、旁观反应做当面拉扯，并写入“三条防越改越假铁律”；
  - 扩充 `resources/bad_vs_good_cases.md` 至 10 组对照（新增案例九「账目/面板信息去说明书化」与案例十「防强删‘的’字反弹与连续夹心对话模板」），同步补强 `resources/genre_playbooks/light-fantasy.md`。
- **脱敏校准基准与 80 项自动化测试**：新增原创零单书耦合对照样本 `benchmarks/zhuque-calibration/samples.json` 与 `tests/v21-aigc-guard.test.mjs`（含全仓 `.mjs` 源码零汉字字面量守卫），全量测试扩充至 80 项。

## 2.0.0 — 2026-11

### 重大升级（完全向后兼容 v1.x CLI 与台账格式）
- **MCP 全能力三件套（9 Tools + 8 Prompts + 11 Resources）**：`inkbone mcp` 在零第三方依赖的前提下补齐 `prompts/list`、`prompts/get`（传入 `genre` 自动拼附对应题材剧本卡）、`resources/list` 与 `resources/read`（9 份流派剧本卡 + 微技法 + 正反例对照），并新增 `inkbone_style_profile` 与 `inkbone_export` 工具
- **零版权风险“安全拆书”引擎（`style-profile` + `customGates`）**：新增 `src/core/style-profiler.mjs` 与 `inkbone style-profile` 命令，基于样本纯统计区间自动匹配最接近预设并生成可直接写入 `novel.json` 的 `customGates`，绝不输出任何原句
- **长篇硬状态守卫（阵亡/退场角色防诈尸 + 短线战术道具追踪 + 可执行世界观铁律 + 资源流水账与历法跨度守卫）**：
  - `DECEASED_CHARACTER_APPEARANCE`：从 `characterSnapshots[name].status` 或 `deceasedCharacters[]` 识别已退场角色，在后续章节非回忆/追忆段落中若作为活跃主语说话或行动则精准预警；
  - `UNRESOLVED_TACTICAL_PROP`：支持在 `foreshadowing` 或 `tacticalProps` 中标记 `mustResolveByChapter` 与 `anchorTerm`，到达截止章仍未出现且未结清时自动预警；
  - `WORLD_RULE_VIOLATION`：`immutableWorldRules` 升级支持结构化规则对象 `{ id, rule, forbiddenPattern, activeChapters, exemptTerms }`，把世界观铁律编译为确定性代码门禁；
  - `RESOURCE_LEDGER_MISMATCH` 与 `CALENDAR_SPAN_CONTRADICTION`：`settle` 与 `check-ledger` 支持 `resourceDeltas`（`{ before, delta, after }`）单章算术与跨章期初/期末余额守恒核验；审计引擎新增同章农历月日跨度与“半个月”宣称自相矛盾检测
- **黄金三章首屏留存门禁（`--golden-three` / `GOLDEN_OPENING_SLOW_START`）**：开启后自动核查开篇前 380 汉字是否零对白且缺乏即时冲突动作信号，拦截慢热风景/背景铺垫开局
- **大长篇增量体检、4 平台投稿导出与零依赖内投 `.docx` / `.zip` 打包**：`doctor` 新增 `--chapters <40-45>` 与 `--changed [git-ref]` 增量模式；`export` 新增 `--docx-out`（零依赖直出标准宋体小四、1.25 倍行距、首行缩进 2 字符、自动防双重缩进的 OOXML Word 内投文档，支持 `--outline` 拼合大纲）、`--zip-out` 分章压缩包与各平台内投达标字数（2万/1.5万字）自动核验
- **存量旧书批量回填台账工作流（`backfill-prompt` + `settle --batch`）**：新增 `inkbone backfill-prompt` 按批次为未填摘要的存量章节生成结构化回填 Prompt，配合 `inkbone settle --batch` 一次无损合入多章结算数组
- **繁体中文 / 港台网文规则层与自动识别**：新增 `configs/zh-traditional.json` 与 `--variant auto|zh-hans|zh-hant`，自动识别繁体文本并叠加繁体高频 AI 套话、港台跨语境用词、繁体历法刻数与直角引号（`「」`/`『』`）对话标点卫生检查
- **浏览器试跑台原地双击改稿与整书多章体检台（Browser Doctor · Tab 4）**：Tab 1 支持双击任意高亮行原地编辑（`contentEditable`）、实时重算高亮并自动持久化至 `localStorage`；Tab 4 支持一次拖入整个 `chapters/` 文件夹跑跨章回声体检、Top 10 套话榜、一键下载 `ledger.json`、一键导出平台 `.txt` / **内投 Word `.docx`** / **分章 `.zip`**
- **VS Code / Cursor 实时波浪线扩展升级**：新增角色台账 Hover 悬停状态卡片（防写串/防诈尸）、状态栏当前章有效汉字数与目标平台字数差额实时显示、一键导出内投 `.docx` 命令及完整插件市场发布元数据
- **公开可复现基准与实机截图**：新增 `benchmarks/eval-set/public-pairs.json`、`scripts/run-public-eval.mjs` 与 `benchmarks/public-report.md`，并在 README 首屏补充实机截图与公开对比表

## 1.3.0 — 2026-11

### 新增与改进
- **零依赖 stdio MCP Server（`inkbone mcp`）与宿主 Hooks 模板**：纯 Node 实现 JSON-RPC 2.0 over stdio（同时兼容 NDJSON 与 `Content-Length` 帧协议），暴露 `inkbone_packet`、`inkbone_audit`、`inkbone_doctor`、`inkbone_normalize`、`inkbone_verify_review`、`inkbone_check_ledger`、`inkbone_settle` 7 个工具；新增 [examples/mcp-config.json](examples/mcp-config.json) 与 [examples/claude-code-hooks.json](examples/claude-code-hooks.json)
- **写后结算与活账本闭环**：新增纯内存 `src/core/ledger-manager.mjs`、`prompts/07-chapter-settler.md` 以及 `check-ledger` / `settle` 命令，支持无损合入章节摘要、角色 8 字段快照增量与伏笔状态跃迁，自动检查章号重复/断档、揭露章先后矛盾与逾期未收伏笔；`packet` 支持自动过滤已完结伏笔、提醒 `dueForeshadowing`，并支持按 `activeCharacters` 裁剪长篇角色快照
- **存量书稿候选人名自动挖掘**：`import-ledger` 新增启发式角色候选抽取（`stats.candidateCharacters`）与 `--auto-characters` 自动回填 `characterNames`，解决存量书稿因角色名单为空导致主语连续性检测默认跳过的问题；`doctor` 在角色名单为空时显式输出引导提示
- **双语文案抽离与 `audit` 可读报告**：新增 `configs/messages.json`（代码保持零汉字字面量），`doctor` 默认输出全中文报告（支持 `--lang en`），`audit` 新增 `--format md --lang zh|en`，新增 `rewrite-prompt` 命令输出精准局部改稿指令
- **补厚 6 个垂直题材包规则**：为 `wuxia-jianghu`、`mystery-thriller`、`urban-realism`、`scifi-wasteland`、`light-fantasy`、`romance-emotional` 扩充高信噪比 `registerRules`、`clicheRules` 与 `fillerRules`，全部通过正反例零误报回归
- **静态试跑台（Playground）生产力升级**：新增词级 `<mark>` 高亮、一键复制“精准改稿 Prompt”（服务不使用 CLI 的网页端 AI 写手）、本地 `.md`/`.txt` 拖拽导入、纯 CSS/DOM 段落节奏心电图，以及 Tab 2 实时台账健康体检
- **CLI 版本治理与生态分发**：新增 `--version`/`-v`（与 `package.json` 同步）、`--help` 日常高频分层与 `--help-all`、`SKILL.md` 补全 `agentskills.io` 标准 frontmatter、`.github/` 新增误报反馈/规则提案 Issue 模板与 Tag 自动发布 workflow

## 1.2.0 — 2026-11

### 新增与改进
- 补强 `mystery-thriller`、`urban-realism`、`scifi-wasteland`、`light-fantasy` 四个题材包的内置 `clicheRules` / `registerRules` 与剧本卡细则，并在 `general-clean`、`classical-xianxia` 等剧本卡补充因果触发门禁与节奏抗打断规则（禁止无前提动作的手机/道具自爆巧合、禁止紧张推进中段插境界科普）
- 在 `SKILL.md` 新增「轻量快改（不建台账、单段/单章救急）」入口与“按阶段按需读取”守则，降低短任务摩擦与首轮上下文开销
- 中英文 README 新增“150 字实测改前/改后直观对照”与单章 30 秒零配置快检示例，同步纳入 `docs/` 纯浏览器静态试跑台（含 `build:docs` / `check:docs`）
- 改进 `eval-pack`（`buildBlindPack`）：多对样本采用受 seed 控制的半数均衡洗牌，消除小样本全落同侧偏差；改进 `doctor`（`diagnoseProject`）：未指定题材且无 `novel.json` 扫描混题材目录时输出 `mixedGenreFiles` 告警提示

## 1.1.1 — 2026-11

### 修复与改进
- 修复 `dialogueSpan` 混淆直角引号专名（`「...」`/`『...』`）与说话对白的问题，避免打断 `SUBJECT_AMBIGUITY` 主语追踪或误重置 `EXPOSITION_DIALOGUE_DROUGHT`
- 修复 `doctor` 在中文分卷目录（第一卷/第二卷/第三卷）下按字典序乱序导致跨卷衔接回声漏检的问题，`collectTextFiles` 同步改用自然数字序
- 扩展 `ledgerBracketNote` 以捕获纯中文数字和长前缀的括号算式注记
- 修复 `normalizer` 剥离斜体时丢失 HTML 注释与书级白名单保护区间的漏洞
- 统一 `profiler` 的 Frontmatter/代码块/注释跳过逻辑、白名单星号保护以及 `CHAPTER_TERM_FATIGUE` 主角别名豁免；启用 `advisoryMinHits` 规则门槛配置
- 扩充 `micro_techniques.md` 伏笔与换地图规则，补强历史权谋、传统武侠、悬疑推理、科幻废土剧本卡及历史称谓/武侠模板检测规则
- 修复埋坑压测暴露出的四处边界漏检：全角/半角作者批注（如 `【注：……】`）纳入 Tier1 工程词拦截、引号前置时外漏句号检测（`“……”。”` / `“……”。他提醒道`）、脱离时辰的非法刻数（`九刻钟` 等），以及 `boundary-compiler` 校验必达锚点与剧透词时忽略内嵌 Markdown 强调星号
- 修复 `compileBoundaryPacket` 未对 `futureBlueprints` 做联动脱敏的侧路剧透隐患：未到 `revealChapter` 的禁止词在 `futureBlueprints` 的标题和梗概中会自动脱敏为 `[REDACTED]`
- 重写中英文 README（精简聚焦上手演示、19 条命令与 46 项测试，补齐写作方法库说明）并同步打包 Skill 目录

## 1.1.0 — 2026-11

### 新增
- 规则三层：通用层 → 题材包 → 项目层（`novel.json` 的 `projectRules` / `rulesFile` / `.inkbone-whitelist`，`disabledRuleIds` 可关上层规则）
- 9 个题材包；`doctor`/`audit` 自动发现项目配置
- 密度型文风探针（微动作、套式反应、动作清单、引号强调、解释链、感叹号密度与连叠、电报体反向守卫等 13 项）
- 模型退化检测：复读、截断、AI 自指、占位符、Tier1/Tier2 工程词泄漏
- 引号感知：规则默认只扫叙述层，`scope` 可选
- `normalize`、`check-outline`、`import-ledger`、`eval-pack`/`eval-score`、`rule-stats`、`mine` 命令
- 每命中带 `layer` 字段，可回溯到所属层

## 1.0.0 — 2026-11

首次公开。分阶段写作提示词（语体合同 → 节拍 → 正文 → 审读 → 局部修改）、台账边界检查、语域防火墙、套话清洗、引文真实性校验、朱雀检测记录、盲读评估工具。
