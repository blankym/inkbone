# 《药园夜账》端到端 3 章公开示范工程

这是一套 **100% 原创、零版权风险、全部产物均由真实 `inkbone` CLI 跑出** 的 3 章连载示范工程，演示 InkBone 如何从第 0 步建账走到第 3 章定稿与发稿检查。

## 目录与完整链路产物一览

| 阶段 | 文件 | 说明（点开即看真实落盘产物） |
| :--- | :--- | :--- |
| 0. 工程配置与个人技法卡 | [novel.json](novel.json) · [blurb.md](blurb.md) · [cold-open-rain-deadline.json](.inkbone/cards/cold-open-rain-deadline.json) | 题材配置、`golden-three-buyout` 档位偏好、投稿简介与项目级零版权技法卡 |
| 1. 写前防剧透包 | [ledger-initial.json](ledger-initial.json) → [01-packet-ch01.json](artifacts/01-packet-ch01.json) | 自动将第 12 章真凶词 `幽冥丹` / `三长老` 在 `futureBlueprints` 中脱敏为 `[REDACTED]`，挂载 4 场景态节奏锚点与匹配技法卡 |
| 2. Stage 1 细纲校验 | [02-outline-ch01.md](artifacts/02-outline-ch01.md) | 零 `[待补充]` 占位符，包含信息分配表、分幕场景态、必达锚点与尾钩 |
| 3. 典型 AI 初稿 vs 本地硬检 | [baseline ch001](artifacts/baseline-chapters/ch001.md) → [04-audit-baseline-ch01.md](artifacts/04-audit-baseline-ch01.md) | 一眼抓出 `幽冥丹` 提前剧透、`寅时十刻` 历法穿帮、`**星号**`、`(余12块)` 括号账本、`瞳孔骤缩` 套话与主语歧义 |
| 4. 五路盲审会诊与防幻觉过滤 | [5 份独立选票](artifacts/05-council-ballots/) → [06-council-surgery-plan.md](artifacts/06-council-surgery-plan.md) | 自动拦截 1 条编造假引文与 1 条“增加五感/丰富形容词”越权评语，其余 8 条真问题按行聚类为 `P0=2, P1=3` 手术单 |
| 5. 字节级锁绿与窗口补丁回拼 | [07a-ch01-pre-lock-green.md](artifacts/07a-ch01-pre-lock-green.md) → [07-lock-green-plan.md](artifacts/07-lock-green-plan.md) → [08-window-patch.md](artifacts/08-window-patch.md) → [09-verify-rewrite-report.md](artifacts/09-verify-rewrite-report.md) | 锁死深绿区 `3-13,21-25`，仅用局部补丁替换 `L15-L19`，`verify-rewrite --locked-lines` 证明深绿区零字节篡改且与定稿逐字一致 |
| 6. 半自动结算与 3 章合账 | [10-ch01-settlement-draft.json](artifacts/10-ch01-settlement-draft.json) → [11/12/13 结算单](artifacts/11-ch01-settlement-final.json) → [ledger.json](ledger.json) → [14-ledger-health-after-ch03.json](artifacts/14-ledger-health-after-ch03.json) | 零 Token 预填精确字数、出场角色与期初余额；3 章连载后灵石 `12 → 17`、药露 `3 → 2`、短线伏笔 `fs_ch1_copper_token` 按期回收，0 项硬错误 |
| 7. 3 章定稿与整书终检 | [chapters/ch001.md](chapters/ch001.md) · [ch002.md](chapters/ch002.md) · [ch003.md](chapters/ch003.md) · [15-doctor-polished-3ch.md](artifacts/15-doctor-polished-3ch.md) · [16-signing-check-polished-3ch.md](artifacts/16-signing-check-polished-3ch.md) | 整书 0 阻断错误、0 跨章回声、黄金三章买量联检 `100 / 100 (S)` |

## 在本地亲自复现任意一步

在 `demo/herb-garden-ledger/` 目录下运行（Node.js 18+，零依赖）：

```bash
# 1. 查看防剧透打包 + 个人技法卡注入
node ../../bin/inkbone.mjs packet --ledger ledger-initial.json --chapter 1 --with-anchor --with-cards --card-tag cold_open

# 2. 对比典型 AI 初稿 vs InkBone 修订稿的整书体检差异
node ../../bin/inkbone.mjs doctor artifacts/baseline-chapters --ledger ledger-initial.json --skip-length
node ../../bin/inkbone.mjs doctor chapters --ledger ledger.json --skip-length

# 3. 复现五路盲审防幻觉合单（自动拦截 2 条假引文/越权雕花评语）
node ../../bin/inkbone.mjs council-merge artifacts/baseline-chapters/ch001.md artifacts/05-council-ballots/*.json

# 4. 复现黄金三章买量跨章联检（100 / 100 S）
node ../../bin/inkbone.mjs signing-check chapters --blurb blurb.md

# 5. 复现 3 章合账后的台账健康检查
node ../../bin/inkbone.mjs check-ledger ledger.json --current 3
```
