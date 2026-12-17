# InkBone 多章连载确定性消融与对照报告

> **可复现入口**：运行 `node scripts/run-serial-eval.mjs` 重新基于公开原创 3 章样板工程 [`demo/herb-garden-ledger/`](../demo/herb-garden-ledger/) 生成本报告（零第三方版权文本、零外网依赖）。

## 1. 对照条件说明

| 条件 | 对应流程 | 典型单章 LLM 调用次数 | 确定性硬校验开销 |
| :--- | :--- | :---: | :---: |
| **Baseline（无 InkBone）** | 常见单次长 Prompt 直接连写 3 章 + 人工/模型口算状态 | 1 次/章（返工另计） | 无 |
| **InkBone 轨道 A（日常日更快车道）** | `packet --with-anchor` → Stage 2 成稿 → `audit` → `draft-settle` + `settle` + `check-ledger` | **2 次/章**（成稿 + 补摘要/微修） | 0 Token（本地 <50ms） |
| **InkBone 轨道 B（黄金三章重装精修道）** | 轨道 A + `signing-check --blurb` + 五路盲审 `council-pack/merge` + `lock-green` + `verify-rewrite --locked-lines` | 2 + 5（盲审）+ 1（窗口补丁） | 0 Token（本地 <80ms） |

## 2. 三章连载硬指标对比（真实运行结果）

| 检测维度 | Baseline（典型 AI 3 章初稿） | InkBone 修订 3 章（轨道 A/B） | 生效守卫机制 |
| :--- | :---: | :---: | :--- |
| 整书阻断级硬错误（`doctor` hardErrors） | **3** | **0** | `audit` / `doctor` |
| 整书写法与逻辑警告（`doctor` warnings） | **8** | **0** | 四层规则 + 滑窗卫士 |
| 未解锁核心真相提前剧透（`SPOILER_LEAK`） | **2** | **0** | `packet` `[REDACTED]`（已验证：`true`） |
| 已阵亡角色在非回忆段诈尸说话（`DECEASED_CHARACTER_APPEARANCE`） | **1** | **0** | `deceasedCharacters` 防诈尸门禁 |
| 短线道具/伏笔到期未回收（`UNRESOLVED_TACTICAL_PROP`） | **1** | **0** | `mustResolveByChapter` 到期检查 |
| 跨章首尾最高 6-gram 回声率（Ch1→Ch2 / Ch2→Ch3） | **14.1%** | **0.0%** | 6-gram 跨章首尾回声检测 |
| 正文残留星号/分隔线/括号账本注记 | **2** | **0** | `normalize` + 格式硬门禁 |
| 历法穿帮、语域串味与高频 AI 套话命中 | **4** | **0** | 通用层 + `classical-xianxia` 题材层 |
| 省略主语引发动作归属歧义（`SUBJECT_AMBIGUITY`） | **1** | **0** | 角色名主语链回溯 |
| 跨章资源余额算术核验（`check-ledger`） | 失败（1 项余额错账） | **通过（0 项错误）** | `draft-settle` 期初余额自动继承 |
| 黄金三章买量多章联检（`signing-check --blurb`） | 76 / 100（`B`） | **100 / 100（`S`）** | 危机冷启动 + 跨章断章承接 + 简介兑现 |

## 3. 轨道 B 专项可靠性实测（防幻觉审读 + 字节级锁绿）

| 专项护栏 | 本次公开样本实测结果 |
| :--- | :--- |
| 五路独立盲审会诊（`council-merge`） | 合并 **5** 份盲审票，识别 **8** 条真问题并按行聚类为 **5** 个手术点；**100% 拦截全部 2 条干扰项**（1 条编造假引文 + 1 条“增加五感/丰富形容词”越权雕花评语） |
| 字节级锁绿 + 局部窗口回拼（`lock-green` + `verify-rewrite`） | 锁死深绿区 `3-13,21-25`，仅重写橙区窗口 `L15-L19`；`verify-rewrite --locked-lines` 校验 **`pass=true`**，深绿区篡改 **0 字节**，必达锚点丢失 **0 项** |

## 4. 测量边界与克制声明（必读）

- **这份报告证明了什么**：在可复现的公开 3 章样本上，InkBone 的确定性代码引擎能零 Token 稳定拦截提前剧透、已故角色诈尸、道具漏收、灵石余额错账、跨章复读、历法穿帮、假引文审读与锁绿区越界误改。
- **这份报告不宣称什么**：它**不构成**对任意大模型主观文学文采的统计胜率证明，也**不代表**外部商业 AIGC 检测器的稳定得分预测（`audit` / `aigc-check` / `signing-check` 均明确降级为烟雾报警器，报警清零即停）。
- **如何验证版本或模型的主观可读性提升**：请固定模型与种子集（`benchmarks/eval-set/seeds.json`），使用 `inkbone eval-pack` 生成匿名 X/Y 盲读包并由真人读者打票（`readerType: "human"`），再运行 `inkbone eval-score` 计算真人胜率与符号检验 `p` 值。
