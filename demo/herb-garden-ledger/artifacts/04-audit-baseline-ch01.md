# InkBone（墨骨）单章审计报告

- **文件**: `ch001.md`
- **题材语域包**: `classical-xianxia` | **门禁预设**: `qimao-crimson` | **Status**: 未通过 (default)
- **体检汇总**: 阻断错误: 2 | 写法提示: 6 | 统计参考: 5

## 关键语言学指标
- 有效汉字: 476 | 自然段数: 6 | 平均句长: 28 | 句长变异 CV: 0.331 | 词汇熵 MATTR-50: 0.941 | 每百字“的”数: 2.31

## 逐行定位问题
- **第 3 行**: `aigc_window_risk` (risk=0.95 (L3-L13, seq=NNANNN, de=2.31, dem=0.42): narration_wall,somatic_stage_acting,multi_clause_quote_lead,low_cadence_entropy); `signing_flat_emotional_pulse` (visceralPer1k=2.1 (leisureStageHits=0); reads like detached CCTV stage directions)
- **第 5 行**: `cliche_pupil_shrink` (瞳孔骤缩)
- **第 7 行**: `reg_impossible_ke_count` (寅时十刻); `subject_ambiguity` (previous actor 孙岳: 从袖子里摸出一把小刀，挑开了渠边的青泥。); `cliche_flat_calm_tag` (语气平静地说道); [必改] `markdown_asterisk` (门外站着执事孙岳，手里拿着一块**外门铁牌**。孙岳没进门，直接把铁牌丢在木桌上)
- **第 9 行**: `sym_not_but` (不是普通的例行巡查，而是冲着上个月的损耗账来的); `rhet_trailer_ending` (殊不知); `nested_de` (的损耗账来的); [必改] `ledger_bracket_note` (（余12块）)

## 整章维度诊断
- **[写法提示] 题材语域穿帮 / 历法称谓错误** (`REGISTER_COLLISION`) — 建议：清除不合题材语域的串味词、历法刻数错乱或时代称谓穿帮。
- **[写法提示] 省略主语导致动作归属歧义** (`SUBJECT_AMBIGUITY`) — 建议：上一句主语是其他角色而本句省略主语，请补出明确人名或代词以防动作张冠李戴。
- **[写法提示] 否定排比 / 预告腔等 AI 修辞模板** (`RHETORICAL_AI_PATTERN`) — 建议：删改音量反差腔、否定排比、反序对比或章尾预告总结腔。
- **[写法提示] 高频 AI 套话与雕花词** (`FORBIDDEN_AI_CLICHE`) — 建议：替换预制微动作套词与塑料感修饰词，改用当前场景独有的物理触感与动作。
- **[阻断错误] Markdown 星号 / 括号算账注记残留** (`FORMATTING_OR_LEDGER_ARTIFACTS`) — 建议：清理正文中残留的 Markdown 星号与文内括号台账注记（可用 inkbone normalize --strip-bold）。
- **[阻断错误] 台账硬边界违规（遗漏锚点 / 剧透 / 旧词）** (`LEDGER_BOUNDARY_VIOLATION`) — 建议：补齐遗漏的必达事实锚点、删去未到揭露章的剧透词或已废弃旧词。
- **[写法提示] 280 字滑窗 AIGC 结构/虚词风险超标** (`AIGC_WINDOW_RISK`) — 建议：该 280 字窗口触发离线结构报警（只是报警器，不预测外部检测分）：先用读者的眼光读一遍，确实别扭再改——删净“干了几十年重活回某年”式全知重生梗概句及“做了一场预知噩梦”换皮回溯，切碎连续 >=3 段静态抽屉/箱盒清点与触物追忆团块；每 4–5 轮对话穿插 1–2 句不带动作前缀的直接裸对白（“……”单独立段 Q 段），混排 N/A/Q/S；不要为压分删“的”，压低“这/那”指示词并拆开 >=5 字实词硬拼砖块。
- **[写法提示] 监控白描过度克制（缺乏生理痛感、狠劲与情绪负资产，代入感弱）** (`SIGNING_FLAT_EMOTIONAL_PULSE`) — 建议：签约爽感绝对优先：补足主角的生理剧痛、求生狠劲与仇恨负资产，删去嗑瓜子喝凉水式冷漠旁观白描。
