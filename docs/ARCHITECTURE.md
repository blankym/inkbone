# InkBone 架构与核心机制说明

InkBone 的核心工程原则只有一句：**把“会忘事的生成”和“不会忘事的硬检查”拆开。**

## 1. 一份零依赖核心驱动四端

```text
src/core/*.mjs          纯内存、零 node:* 依赖的确定性核心引擎（18 个模块）
  ├── bin/inkbone.mjs   Node.js 零依赖 CLI（38 条命令）
  ├── src/mcp-server.mjs  stdio MCP Server（20 Tools + 11 Prompts + 12 Resources）
  ├── docs/vendor/      纯浏览器静态试跑台 & Browser Doctor & 创作档位配置台
  └── editors/vscode-inkbone/  VS Code / Cursor 实时波浪线与台账 Hover 扩展
```

## 2. 双轨工作流（兼顾日更成本与关键章质感）

- **轨道 A · 日常日更 3 步快车道（默认，单章约 2 次 LLM 调用）**：
  1. `packet --with-anchor [--with-cards]`：零 Token 编译防剧透上下文、4 场景态微锚点（`clash_banter / solo_suspense / kinetic_craft_combat / formal_court`）、前文零剧透原书声纹 `Self-Anchor` 与匹配个人技法卡；
  2. `Stage 2` 一次成稿；
  3. `audit --aigc-guard` + `draft-settle`（零 Token 预填字数、出场角色与精确期初余额）+ `settle` + `check-ledger`。
- **轨道 B · 黄金三章 / 卷末高潮重装精修道**：
  在轨道 A 基础上叠加独立细纲审批、`signing-check --blurb` 买量联检、五路独立盲审会诊（`council-pack` / `council-merge` 逐字核验引文并剔除越权雕花评语），以及 `lock-green --apply-patch` + `verify-rewrite --locked-lines` 字节级锁绿局部窗口回拼。

## 3. 四层规则继承与双层个人资产

### 规则四层合并（从章节目录向上自动发现 `novel.json`）

1. **通用层**（`configs/zh-linguistics.json` + `configs/zh-traditional.json`）：跨题材成立的套话、水话、标点与简繁卫生；
2. **题材层**（`configs/genres.json`）：9 大主类题材包；
3. **子流派层**（`configs/subgenres.json`）：6 个买量子流派与时代断代词表（如 `era-1980s` 拦二维码/微信、`martial-sequence` 拦修仙串味）；
4. **项目层**（`novel.json` + `.inkbone-whitelist`）：本书专属禁用词、`customGates`、`disabledRuleIds` 与白名单。

### 独立于安装目录外的个人偏好与技法卡库

- **创作档位偏好**：默认档位 → `~/.inkbone/preferences.json` → 项目 `.inkbone/preferences.json` 或 `novel.json` 的 `workflowPreferences`（支持 `inherit / off / auto / on` 四态，升级 Skill 不丢配置）；
- **零版权个人技法卡库**：`~/.inkbone/cards/` 与项目 `.inkbone/cards/` 合并查询（项目覆盖个人，默认卡自动置顶）；内置防版权外泄门禁，仅允许 `abstract-craft` 抽象步骤卡或 `<=320` 汉字的 `self-authored` 原创切片。

## 4. 核心检查项清单

| 类别 | 检查内容 | 级别 |
| :--- | :--- | :--- |
| 台账与世界观铁律 | 必达锚点遗漏、未解锁真相提前剧透（`LEDGER_BOUNDARY_VIOLATION`）、已阵亡角色诈尸（`DECEASED_CHARACTER_APPEARANCE`）、短线道具到期未收（`UNRESOLVED_TACTICAL_PROP`）、可执行世界观铁律（`WORLD_RULE_VIOLATION`）、跨章资源余额守恒（`RESOURCE_LEDGER_MISMATCH`） | `error` / `warning` |
| 格式与历法自洽 | 残留 `**星号**`、括号账本注记、字数宣称与引号实测不符、农历月日跨度矛盾（`CALENDAR_SPAN_CONTRADICTION`） | `error` / `warning` |
| 退化与主语链 | 邻行复读、章末截断、乱码、AI 自指与工程词泄漏；省略主语动作歧义（`SUBJECT_AMBIGUITY`）、群像点名册轮换起头 | `error` / `warning` |
| 语域、套话与简繁 | 9 题材 + 6 子流派语域串味、超过八刻的伪时辰、对称骨架、微动作套词、繁体港台网文规则 | `warning`（高频升级 `error`） |
| 报警器（清零即停） | `--golden-three` 首屏留存、`signing-check` 买量签约尺、`aigc-check` 280 字滑窗结构报警（均不作写作分数目标） | `warning` / `info` |
| 语言学指纹 | MATTR-50、句长 CV、段落句式熵、`的`字链密度等 20+ 指标 | `info` |
