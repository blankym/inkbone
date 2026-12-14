# Stage 4: 局部修改与字节级锁绿手术 (Targeted Rewriter & Green-Lock Surgeon · v3.0)

## 触发条件与边界
只改下面三类明确的问题，已经通顺或已锁绿的段落连一个标点都不要动（改之前可以对照 `$SKILL_DIR/resources/bad_vs_good_cases.md` 与 `$SKILL_DIR/resources/micro_techniques.md` 中的「大修症状反查表」）：
1. `inkbone audit` 或 `inkbone doctor` 报出的 `error` 与 `warning` 行号；
2. Stage 3 五路独立盲审会诊（`10-reader-council.md` + `inkbone council-merge`）或双盲审读中通过原文引文核验的 `P0 / P1 / P2` 聚类病灶；
3. 可选 `inkbone lock-green` 标出的浅橙重铸窗口（此时**必须严守下方的字节级锁绿铁律**）。

`info` 级统计量（MATTR、锚定率、句长变异系数等）仅作诊断参考，绝不为凑统计数字强改句子。

> **字节级锁绿与局部窗口补丁（Window-Patch）双模式铁律**：
> 1. **优先局部窗口补丁模式（推荐，零复述漂移、省 70% Token）**：当 `inkbone lock-green` 生成带 `<<<WINDOW k: Lstart-Lend>>>` 协议的手术提示词时，**严禁重新输出整章锁绿原文**！你只需参考提示词附带的上下各 2 段只读锁绿接缝上下文（避免在边界撞出连续 `AAAA` 或 `SSS` 同构句式），严格将字数控制在原窗口汉字数 `±10%` 预算内，按以下确定性围栏格式（或 `{"patches":[...]}` JSON）**仅输出待改窗口的替换文本**，随后运行 `inkbone lock-green <chapter.md> --segments "<spec>" --apply-patch <patch.md> --patch-out <merged.md>` 由本地引擎无损字节级回拼：
>    ```text
>    <<<WINDOW 1: L3-L33>>>
>    （此处仅输出窗口 1 重铸后的各自然段，段间空一行）
>    <<<END WINDOW 1>>>
>    ```
> 2. **整章输出校验模式**：若直接输出整章文件，所有处于 `--locked-lines` 锁定区间的自然段**必须 100% 逐字原样保留（禁止改一字、换一处标点、删一个虚词、合并相邻段或在连续锁绿块中间插段）**，交稿前必须运行 `inkbone verify-rewrite <before.md> <after.md> --locked-lines "<spec>"` 拿到 `PASS`！

> **重磨前备份与级联联动提醒**：大范围重写正文或更改关键时间点、人名、道具设定前，**先将原稿归档到 `_原稿备份/` 子目录**（`inkbone doctor` 会自动跳过下划线开头目录）；每次手术改完后，务必自查**下一章开篇衔接、分卷大纲与 `ledger.json`（及 `knowledgeLedger`）**是否需要同步修改，绝不改完一章留下一串跨章吃书漏洞。

## 分类手术准则

### 1. 客观硬错误与必改阻塞项（`error` / `blocking`，必须清零）
- `FORMATTING_OR_LEDGER_ARTIFACTS`：清除正文中残留的星号与括号台账注记。
- `LEDGER_BOUNDARY_VIOLATION`：补齐遗漏锚点、删除超前剧透词或废弃旧名；若确需变更剧情设定，须同步更新台账并向作者说明。
- `PREVIOUS_ENDING_ECHO`：删去开篇对上一章结尾的重复回放，直接从新动作推进。
- `DEGENERATION_DETECTED`：清除模型退化硬伤（紧邻复读/长句复读、章末截断、乱码、AI 自指与拒绝语/省略占位符）。
- `ENGINEERING_META_LEAK`（Tier 1 阻塞项 / Tier 2 提示项）：清除“细纲/情节点/章尾钩子”及正文中“第X章/上一章/前文”等工程结构词，改为角色当下可感知的时间或事件锚点。
- `OUTLINE_COPY_DETECTED`（传入 `--outline-chapter` 时触发）：把大段照搬细纲文字的叙述打碎重铸为当下感官与动作对白，若属必须复现的原话/复沓锚句，在细纲内标注 `原样出现的原话：` 或 `复沓锚句：` 以合理豁免。

### 2. 语域、修辞、密度与水词问题（`warning` / `advisory` 优先清洗；高频触发 `blocking` 时必改）
- `REGISTER_COLLISION`：清除跨语域污染词（如古风里的现代网络词、超过八刻的时辰刻数，或现代文中的半文言酸词；本书《语体合同》另列的禁用词以项目层规则为准），替换为合同允许的干净表达。命中来自项目层（`layer: project`）时，说明这是本书口味，换书不一定成立。
- `NARRATIVE_FILLER`：按“晚进早出”原则直接整句删掉送客寒暄、说书人感叹与“免得……”式解释尾巴。
- `PRONOUN_HEAD_STREAK` / `OPENING_PATTERN_STREAK`：连续 3 段同一种起头（“他/她……”、先动作后补主语、整段无主语、主角名）时，换掉其中一两段的起头方式，比如用环境声响、对手的动作或直接用人名起笔。不要为了避开“他”把每段都改成无主语。
- `SUBJECT_AMBIGUITY`：上一句以别的角色开头，这一句省略了主语，读者会把动作算到那个角色头上。在这一句补上人名或“他/她”；`scope: next-paragraph` 的命中先读一遍上下文，确实不会读错可以不改。
- `FORBIDDEN_AI_CLICHE` / `MECHANICAL_SYMMETRIC_SKELETON` / `RHETORICAL_AI_PATTERN` / `EM_DASH_OVERUSE`：拆掉网文预制词（含`倒吸一口凉气/猛地一拍大腿/静得能听见…声/语气平静/咬住后槽牙/冷汗滑到下巴/手心沁出薄汗/指尖发凉/脸皮抽了一下/眼神闪了一下/穿堂风吹得…轻响/掠过两道雪白的车灯/发动机声由远及近`）与高频“不是A，而是B / 不像A，倒像B / 不是A，是B”、音量反差腔、否定排比和章尾 600 字预告/总结腔，改写为家常平实的实在动作与行家日常大白话交锋。
- `PROSE_DENSITY_TIC`：逐处核对密度提示（动作清单、叙述短词引号强调、套式身体反应、`V了一下`微动作、论文推理链），**同时注意 `tic_overcompressed_prose` / `tic_low_connective_density` 反向守卫，严禁把文本脱水成无连接电报体**；确有叙事功能的作者特选表达，可按精准字面量登记到书目录 `.inkbone-whitelist` 或 `novel.json` 的 `whitelistLiterals`。
- `DIALOGUE_PUNCTUATION_ERROR`：修正居中提示语误用冒号、句末句号漏在引号外，以及同段内反复出现`动作。“台词。”`（`dialogue_period_before_quote`）的生硬切句——改为冒号引出，或将台词独立成段。
- `AIGC_WINDOW_RISK` / `CADENCE_TEMPLATE_MONOTONY` / `TELEGRAPHIC_MODIFIER_STUFFING`（开启 `--aigc-guard` 或运行 `aigc-check` 命中时）：这只是烟雾报警器，不预测外部检测分：先用读者的眼光把命中窗口读一遍，确实别扭才改，报警清零即停，不为压分改写通顺段落。改的时候**严守以下三条“防越改越假”铁律**：
  1. **不要删“的”来压分**：“的”的多少不设目标区间（人类名家每百字 2.5～5 个也很常见）。真正要改的是删“的”后冒出来的`这/那/那名`和五字以上无虚词硬拼砖块（如`泛黄塑料壳老电视`）：拆开硬拼长定语、删掉多余的“这/那”，补回顺畅的口语助词。
  2. **严禁把对话全改成居中夹心段（`S`）或动作冒号垄断（`stage_preamble_dominance`）**：改稿时切勿顺手把相邻几段都改成`“……”他做某事，“……”`，**更严禁连续四五轮对话每句前面都挂一个`某人做小动作说/笑道：“……”`（哪怕中间夹了 1 段 `N` 或 `S`，只要窗口内 `>=70%` 对话挂着动作冒号前缀且零纯裸对白 `Q` 段，实测必变橙 `>0.64`）**！每 4–5 轮对话必须削掉 1–2 处的动作导引前缀，改成直接左引号开头的纯净裸对白（`“……”` 单独立段 `Q` 段）。
  3. **面板/鉴定与转场套话直接转入当面互动**：若窗口内同时存在旁白播报单据数字（`rhet_panel_dossier_recitation`）、免提播报腔、旁观呛汤嘀咕或“补了一觉烧壶热水”日常蒙太奇，删去旁白复述，改为角色当场接话算账或直接硬切下一幕冲突。
- `SOLO_OPENING_BACKSTORY_DUMP`（或 `opening_solo_dump`）：开篇前 900 字出现了无即时危险的连续 4 段以上静态空屋旁白背履历。**标准手术法**：保留全部关键事实锚点，按题材二选一重铸——① 市井/群像戏：引入在场对手或亲友当面拉扯漏出背景（禁借角色全文朗读单据）；② 孤狼悬疑/废土/战斗戏：**切勿强塞捧哏配角**，直接切入当下高危物理受阻动作与环境异变，将前史打碎揉进求生反应里。
- `DIALOGUE_BUREAUCRATIC_LEAK`（或 `dialogue_bureaucratic_leak`，朝堂奏对与律政语域默认豁免）：现代市井或日常争执引号对白内混入了公文编号、超长全称审批表书名号、档案套词或分号排比。**标准手术法**：删净引号里的超长表头全称与文件号，换回贴合说话人身份的口语简称（如“上个月贴的新通知”“这张申请表”“亲笔签的领条”），拆碎带分号的排比长句。
- `EXPOSITORY_MONOLOGUE_QUOTE`（或 `expository_monologue_quote`）：单段单轮引号台词超过 75 字（朝堂奏对为 135 字）零打断，且塞满了完备因果推导链或多组量化指标（“披着引号皮的说明书”）。**标准手术法**：纸面已有的病历/契书/读数改由角色视线扫过抓关键碎词，禁止开口全文朗读；超长劝说或公诉词中间必须插入对手心虚抢白、跑题狡辩或现场动作打断，将单轮台词劈回 45–60 字以内的真口语交锋。
- `DOCUMENT_OCR_READOUT`（或 `document_ocr_readout` / `ai_document_ocr_readout`）：旁白像 OCR 扫描仪一样按“某栏填着……底下写着……最底下红笔圈着/后头括着一行小字”或名片“正面印着……背面写着……”逐栏枚举版面结构。**标准手术法**：删掉所有栏位方位拆解，只让主角视线一眼钉在最刺眼的那一个红字、印章或数字上，用现场反应带出利害。
- `CHARACTER_CARD_TAGGING`（或 `character_card_tagging`）：限知视角叙述层生硬塞入 `[年龄段+亲属/头衔+姓名]` 的百科人物卡贴牌（如`十四岁妹妹的脑门 / 十九岁的堂弟某某 / 五十来岁的某商穿一身某西装`）。**标准手术法**：亲友熟人直接删去前置年龄与全名标签（年龄如确需交代，留给后续他人对话自然漏出）；陌生角色删掉“五十来岁穿某装留某头”的静态定妆照，改为在日常动作中顺手带出一件器物细节。
- `SPLIT_CONTRAST_SKELETON`（或 `split_contrast_rhetoric`）：为了绕过逗号版“不是A而是B”，用句号硬劈成`根本不是A。是B。`或`并没有A。只是B。`的伪短句悬疑腔（实测 `0.9988` 致红重灾句式）。**标准手术法**：直接删掉前一句否定铺垫，用一句平实白话直写眼前看到的实物（例如改为“擦净泥垢才看清，这是从旧怀表上掰下来的半块底盖”）。
- `SOLO_CLUE_MUTTER`（或 `solo_clue_mutter` / `somatic_stage_acting` / `cinematic_trailer_framing`）：无人对话时角色独自把线索词念出声再配“屏住呼吸/指尖发凉/喃喃”，或密集堆砌手心薄汗、捂嘴闷咳、灯罩烫手、崩断细线、穿堂风与雪白车灯由远及近（实测 `0.9988` 致红元凶）。**标准手术法**：彻底删光独处自言自语、生理紧绷慢镜头、装酷两字碎句与电影车灯音效，全面改按**家常平实白描**直写手头器物变化，章末收束改用院外街坊或来人实打实的敲门搭话声。
- `trope_awakening_synopsis` / `rebirth_synopsis_declaration` / `REBIRTH_SYNOPSIS_DECLARATION` & `multi_clause_quote_lead`（滑窗低 PPL 模板报警）：无论是全知旁白总结“在某地干了几十年、重活/穿回某年、上回糊涂听信某人把名额和救命钱交了出去”，还是**把“上辈子”换皮成“高烧迷糊做了一场噩梦，梦里头救命钱和名额全让人哄走了”**（五轮受控实测铁证：噩梦换皮预知梗概同样必爆 `0.62~0.75` 橙区！），移到哪个窗口就会把哪个窗口毒橙！**标准手术法**：整段彻底删净重生简介宣言与预知噩梦换皮回溯，**严禁拿“做了一场怪梦/噩梦”当代偿**，把必须交代的过往利害与防备心直接打碎进双人当场对话与推进动作里；若台词前命中`动作A，动作B，嗓子哑得/呼吸喘得C：“……”`三连生理导引串，直接削成纯净裸对白 `Q` 段或仅留 1 个朴素动作。
- `STATIC_RETROSPECT_LUMP`（或 `static_retrospect_lump`）：章内任意位置出现了连续 `>=3` 段纯叙述（`NNN >= 220` 字）的静态灵堂/遗像背景、抽屉/木匣/工具箱逐件清点，并叠加抚摸旧物追忆往事、童年父辈/师长敲脑门叮嘱或梦境回溯团块（实测 `0.62~0.75` 致橙病灶；孤狼高危潜行/搏杀即时动作段豁免）。**标准手术法**：严格按 `surgeryTargets` 标出的 `line..endLine` 闭区间切除独处盘点箱底与触物追忆往事的纯叙述团块；必须交代的关键器物或家传手艺底细，只留 1 句顺手取物的现场推进动作，或打碎塞进两人的当场对话里。

### 3. 初读者盲点、物理逻辑与精简手术（来自 Stage 3 举证审读）
- `cold_reader_scale_blind` / `cold_reader_stakes_blind`：在首次提及等级/数值/隐藏状态处，用 1～2 句具体人事对比补齐“差距有多大”和“暴露/失败有什么下场”，严禁塞入大段设定百科。
- `cold_reader_term_blind`：消除未出场机制带来的动词歧义，首次动用核心能力时用极简动作交代其触发代价与效果。
- `physics_geometry_contradiction` / `redundant_scene_beat` / `pov_boundary_breach`：修正作息时间线、道具常备位置、建筑常理与视距漏洞；剔除第三人称有限视角下的上帝旁白越界；删除同章或相邻章重复两次的同类施压与借口。
- `character_logic_suicide` / `tool_causality_mismatch`：若主角按常理“顺从就能活”却偏去冒险，补足“顺从也活不成”的先置铁证（出口被封、凶器已亮、下场摆在眼前），并交代这次动用能力能直接换来破局手段；开篇只用一次具体的使用或手感埋下能力，规则说明留到第一次动用时讲一次。
- `reader_micro_bloat` / `reader_dialogue_awkward` / `reader_exposition_drag`：删光无意义的道具连锁反应、七步动作流水账、舞台指示过桥词；将念起来别扭、解释过多或阴阳怪气的台词砍成最冷硬自然的短句；压缩开篇与高潮处的静态算账。
- `early_reveal` / `decision_logic`：把抢跑的结论挪到物证齐备之后，把“临时抱佛脚”的反人设动作修正为常态前置防备。
- `ai_as_you_know_dialogue` / `ai_stage_gesture_pingpong` / `ai_turn_based_npc` / `ai_scene_teleport_seam` / `ai_redundant_modifier_padding` / `ai_solo_backstory_dump` / `ai_bureaucratic_speech_leak` / `ai_camera_prop_parade` / `ai_expository_monologue_quote` / `ai_commentator_bystander` / `ai_trope_awakening_pack` / `ai_document_ocr_readout` / `ai_theatrical_somatic_staging`（来自 `09-human-ear-reviewer.md` 与 `10-reader-council.md` 盲审清单）：砍净全知重生梗概宣言与“预知噩梦”换皮回溯、切除连续 `>=3` 段纯叙述静态清点抽屉/工具箱+触物追忆团块、删掉限知视角人物卡贴牌、旁白扫描仪逐栏念单据与引号前三连生理导引串；**彻底洗净“根本不是A。是B。”句号劈分对比、独处念线索词配屏住呼吸/指尖发凉、冷汗咬牙烫手崩线等悬疑生理摆拍及雪白车灯电影腔，全面换回家常平实白描与省过渡直写实物结果**；劈碎超过 60–75 字的引号皮说明书与单据全文朗读；砍掉围观群演赛事解说腔与市井台词公文号；允许核心实物名词自然复现。

## 输出记录
每处修改列一行：`行号 | 原句片段 -> 修改后句子 | 对应的问题码`。
