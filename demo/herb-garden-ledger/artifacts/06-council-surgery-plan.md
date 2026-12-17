# InkBone Reader Council Surgery Plan

- **Ballots Merged**: `5` | **Mean Blind Score**: `N/A`
- **Verified Defects**: `8` -> `5` clustered target(s) (`P0=2`, `P1=3`, `P2=0`)
- **Hallucinated/Banned Items Filtered**: `2` | **Verified Highlights**: `0`
- **Target Lines Spec**: `3,5,7,9,13`

## Council Ballots
- **veteran_bookworm**: accepted=1, rejected=1
- **era_craft_factchecker**: accepted=2, rejected=0
- **mother_tongue_editor**: accepted=2, rejected=1
- **buyout_signing_chief**: accepted=2, rejected=0
- **cold_first_reader**: accepted=1, rejected=0

## Prioritized Surgery Clusters

### 1. [P0] L7 (consensus: 2 — era_craft_factchecker, cold_first_reader)
- **Categories**: `reader_register_clash, reader_confused`
- **Verbatim Quote**: "寅时十刻之前，把东渠底下的符拔干净。"
- **era_craft_factchecker** (`reader_register_clash`): 古代十二时辰制每时辰仅八刻，“寅时十刻”属于典型历法穿帮。 -> Fix: 改为“卯时之前”或合规刻数（如寅时七刻）。
- **cold_first_reader** (`reader_confused`): 上一句主语是孙岳，下一句省主语接摸刀动作，初读者会以为是孙岳闭着眼掏小刀挑泥。 -> Fix: 孙岳离场后显式切回主语“陆青”，写清下渠用断柄铁铲撬石缝的过程。

### 2. [P0] L9 (consensus: 2 — veteran_bookworm, era_craft_factchecker)
- **Categories**: `early_reveal, physics_geometry_contradiction`
- **Verbatim Quote**: "殊不知，后山三长老早已私下截走灵泉去炼制幽冥丹，孙岳不过是替人办事。"
- **veteran_bookworm** (`early_reveal`): 旁白在第 1 章直接用上帝视角提前剧透了第 12 章才应揭晓的幕后黑手与丹药名，瞬间泄光悬念。 -> Fix: 整句删除，保留陆青仅知“灵泉少三成且孙岳急着扣锅”的限知视角。
- **era_craft_factchecker** (`physics_geometry_contradiction`): 正文内残留括号账本注记与加粗星号，破坏沉浸感。 -> Fix: 删除括号注记，将余额移入 ledger.json 的 resourceDeltas。

### 3. [P1] L3 (consensus: 2 — mother_tongue_editor, buyout_signing_chief)
- **Categories**: `ai_solo_backstory_dump, signing_mundane_hook`
- **Verbatim Quote**: "青阳外门地处群山深处，灵脉稀薄，共有九处药园，其中东渠最为偏僻。陆青今年十九岁，自幼父母双亡，三年前托人进了青阳外门当杂役，每天负责挑水除草，修为一直停在炼气二层。"
- **mother_tongue_editor** (`ai_solo_backstory_dump`): 开篇第一段站桩背诵宗门介绍与主角简历，缺乏在场感。 -> Fix: 删掉履历旁白，直接从子时三刻拍门甩铁牌切入，把杂役身份藏在对话里。
- **buyout_signing_chief** (`signing_mundane_hook`): 前 220 字没有生死危机或强恨点，全在写日常盘算，买量首屏留存风险极高。 -> Fix: 开篇第一句直接拍门甩铁牌、亮明“老赵十天前死在东渠，明天交不出东西拿你顶罪”。

### 4. [P1] L5 (consensus: 1 — mother_tongue_editor)
- **Categories**: `reader_dialogue_awkward`
- **Verbatim Quote**: "陆青瞳孔骤缩，心中猛地一沉，深吸一口气，嘴角露出一丝苦笑，起身去开门。"
- **mother_tongue_editor** (`reader_dialogue_awkward`): 连堆四个高频 AI 微动作套词，反而拖慢开门动作。 -> Fix: 删掉套词，改成“攥着铁铲拔开门栓”这一具体动作。

### 5. [P1] L13 (consensus: 1 — buyout_signing_chief)
- **Categories**: `signing_flat_pacing`
- **Verbatim Quote**: "回到茅棚时，陆青浑身发冷，他把铜符藏进草席底下，熄了油灯，听着外头的雨声一夜无眠。"
- **buyout_signing_chief** (`signing_flat_pacing`): 章尾直接熄灯睡觉，彻底泄掉断章钩。 -> Fix: 改为撬出铜符瞬间院外停住一盏昏黄灯影、雨幕传来冷问，强悬念断章。
