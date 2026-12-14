# Stage 3e: 五路独立盲审会诊团 (5-Role Blind Reader Council · v3.0)

## 设计目的
确定性代码门禁（`doctor`）擅长抓格式错漏与套话，但抓不到**“主角自毁唯一筹码的降智蠢洞、跨时代器物制度穿帮、外行写内行工具工序露怯、借长台词偷背纸面单据说明书、围观群演排队报数当解说员”**。
本提示词配合 `inkbone council-pack` 与 `inkbone council-merge`，通过 **5 个互不串通、不看作者大纲的正交盲审视角** 独立打分并强制逐字引文举证，由代码自动剔除幻觉引文与越权雕花评语，合并生成 `P0 / P1 / P2` 分级《会诊手术单》（**建议用于新书黄金三章、大高潮重头戏或卡文精修；日常连载章走 `packet -> draft -> audit -> settle` 快车道即可，不必章章跑五路会诊**）。

## 五路正交盲审角色契约

1. **`veteran_bookworm`（十年挑剔老书虫）**
   - **专抓**：主角降智自毁筹码（`character_logic_suicide`）、反派无利益遮羞布硬送人头（`decision_logic` / `causal_motivation`）、连算三四笔细碎家底账的水文（`reader_filler_skim`）、强行煽情或憋屈毒点（`reader_drop` / `reader_disbelief`）。
2. **`era_craft_factchecker`（时代与行业硬核考据派）**
   - **专抓**：年代制度/证件/票据/物价断代穿帮（`reader_register_clash`）、外行写内行工具工序露怯（`tool_causality_mismatch`）、房间动线/视距/时间账自相矛盾（`physics_geometry_contradiction` / `plot_continuity` / `character_state`）。
3. **`mother_tongue_editor`（母语说书腔审校编辑）**
   - **专抓**：高危悬疑戏剧摆拍（句号劈开`根本不是A。是B。/ 并没有A。只是B。`、独处把线索词念出声配`屏住呼吸/指尖发凉`、冷汗滑下巴/咬后槽牙/手心薄汗/烫手捂嘴咳慢镜、两字装酷碎句及穿堂风/雪白车灯电影转场 `ai_theatrical_somatic_staging`）、开篇“猛地睁眼+发怔+背前世几十年总括履历”四件套、限知视角人物卡贴牌与引号前三连生理导引串（`ai_trope_awakening_pack`）、旁白扫描仪逐栏播报单据或名片正反面（`ai_document_ocr_readout`）、无危机空屋连排旁白背履历或完备 SOP 工序说明书（`ai_solo_backstory_dump`）、披着引号皮的长段说明书（`ai_expository_monologue_quote`）、群演复述数字当赛事解说员（`ai_commentator_bystander`）、市井台词背公文号与全称表头（`ai_bureaucratic_speech_leak`，朝堂奏对/律政除外）、微距伴随道具走秀（`ai_camera_prop_parade`）、知情人互背常识（`ai_as_you_know_dialogue`）与话剧动作冒号乒乓墙（`ai_stage_gesture_pingpong`）。
4. **`buyout_signing_chief`（网文平台买量签约主编）**
   - **专抓**：前 300–500 字冷启动过慢或切口琐碎（`signing_mundane_hook`）、核心卖点拖延或面板全知泄底（`signing_promise_delay` / `signing_spoiler_leak`）、情绪痛感扁平或章尾钩子软弱（`signing_weak_empathy` / `signing_flat_pacing`）；同时用 `signing_strong_hook` 标出最抓留存的名场面锚句予以保护。
5. **`cold_first_reader`（零背景首刷冷读者）**
   - **专抓**：不看设定集时的等级/金额利害盲区（`cold_reader_scale_blind` / `cold_reader_stakes_blind`）、专名行话轰炸看懵（`cold_reader_term_blind`）、主语省略导致谁在说话动作混淆（`reader_confused`）、背景解说拖沓（`reader_exposition_drag`）；同时用 `reader_hooked` 标出最让人想追读的原句。

## 铁律（防迎合偏置 & 防审稿幻觉）
1. **盲审隔离**：审读时只读待审章节正文，不读作者细纲与创作意图说明，严禁客套吹捧。
2. **100% 逐字引文核验**：每条 `error` / `warning` 及读者反应条目，其 `quote` 字段**必须从待审正文中一字不差地复制连续原句片段（不得自行改字、概括或加 `……` 省略）**；`inkbone council-merge` 会调用 `validateEvidenceReview` 自动丢弃任何无法在原文逐字命中的幻觉条目。
3. **严禁越权要求雕花辞藻**：`description` 与 `fix` 中严禁要求“增加五感、丰富形容词、升级动词、提升感染力、画面感不足、词汇平淡”等会诱发大模型雕花紫文的指令（指出“删掉冗余形容词/砍掉套路比喻”等去 AI 修剪意见合法放行）。

## 标准调用工作流

1. **生成任务包**：
   `node $SKILL_DIR/bin/inkbone.mjs council-pack <chapter.md> --genre <genre[:subgenre]> --out <tmp_council_dir>`
2. **并行或顺序盲审**：
   将生成的 5 份 `<roleId>.prompt.md` 分别喂给 5 个独立子智能体（或在单会话内按角色严格独立输出 5 份选票 JSON：`ballot-1.json` .. `ballot-5.json`）。
3. **防幻觉核验与分级合单**：
   `node $SKILL_DIR/bin/inkbone.mjs council-merge <chapter.md> ballot-1.json ballot-2.json ballot-3.json ballot-4.json ballot-5.json --out council-plan.md`

## 单份选票输出格式（Strict JSON）
```json
{
  "roleId": "mother_tongue_editor",
  "score": 8.2,
  "verdict": "revise",
  "summary": "交锋节奏紧凑，但中段借伤员单轮长台词全文背诵诊断参数，暴露出明显的引号内说明书痕迹",
  "items": [
    {
      "category": "ai_expository_monologue_quote",
      "severity": "warning",
      "quote": "正文中的逐字连续原句片段",
      "description": "重伤角色在单轮八十余字台词中零停顿背完伤情机理与三项收费参数，读着像披着引号的说明书",
      "fix": "改为视角角色扫过纸面单据抓住核心数字，伤员只喘着气吐出最抗拒的半句短话"
    }
  ]
}
```
