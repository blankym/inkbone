{
  "file": "07a-ch01-pre-lock-green.md",
  "channel": "segments_arg",
  "allGreen": false,
  "threshold": 0.5,
  "lockThreshold": 0.38,
  "minLockedIslandChars": 450,
  "maxCharDriftRatio": 0.03,
  "projectionUsed": "body_only_single_nl",
  "segmentTotalChars": 664,
  "canonicalChapterChars": 667,
  "charDriftRatio": 0.0045,
  "greenChars": 555,
  "greenCharPct": 83.58,
  "totalParagraphCount": 12,
  "lockedParagraphCount": 9,
  "editableParagraphCount": 3,
  "absorbedParagraphCount": 0,
  "lockedLines": [
    3,
    5,
    7,
    9,
    11,
    13,
    21,
    23,
    25
  ],
  "lockedLinesSpec": "3-13,21-25",
  "editableLines": [
    15,
    17,
    19
  ],
  "editableLinesSpec": "15-19",
  "absorbedLines": [],
  "absorbedLinesSpec": "",
  "segments": [
    {
      "order": 1,
      "status": "green",
      "aigc": 0.18,
      "chars": 370,
      "startLine": 3,
      "endLine": 15,
      "linesSpec": "3-15",
      "preview": "子时三刻，暴雨砸在茅棚顶上，木门被人用铁器重 ... 嘴角露出一丝苦笑，免得被人看出异样。"
    },
    {
      "order": 2,
      "status": "flagged",
      "aigc": 0.74,
      "chars": 109,
      "startLine": 15,
      "endLine": 19,
      "linesSpec": "15-19",
      "preview": "东渠水漫过脚踝，冰冷刺骨。他深吸一口气，心中 ... 半圈炉火纹，边口沾着一点发红的药渣。"
    },
    {
      "order": 3,
      "status": "green",
      "aigc": 0.21,
      "chars": 185,
      "startLine": 19,
      "endLine": 25,
      "linesSpec": "19-25",
      "preview": "咔嚓一声，条石松开半指。一股腥冷浊水涌了出来 ... 怎么往西壁照？”雨幕里飘来一声冷问。"
    }
  ],
  "targetWindows": [
    {
      "windowIndex": 1,
      "startLine": 15,
      "endLine": 19,
      "linesSpec": "15-19",
      "absorbedLinesSpec": "",
      "paragraphCount": 3,
      "hanChars": 170,
      "hanBudget": {
        "target": 170,
        "min": 153,
        "max": 188
      },
      "maxExternalAigc": 0.74,
      "reasons": [
        "somatic_stage_acting",
        "synonym_diversity_inflation"
      ],
      "remedies": [
        "Stage-acting micro-expressions: replace stock facial cliches with concrete stakes or physical friction."
      ],
      "beforeContext": [
        {
          "line": 11,
          "cadenceType": "A",
          "text": "孙岳转过脸，青铜伞骨顶住陆青锁骨，逼得他往后退了半步：“杂役问太多活不长。拔出来交给我，三个月亏空一笔勾销；拔不出来，明早拿你抵死罪。”"
        },
        {
          "line": 13,
          "cadenceType": "N",
          "text": "伞骨收回，孙岳转身迈入雨幕。陆青抹掉锁骨上压出的红印，抓起桌上还带寒气的外门铁牌塞进怀里，拎起油灯和断柄铁铲出了门。"
        }
      ],
      "afterContext": [
        {
          "line": 21,
          "cadenceType": "Q",
          "text": "“外门杂役只配用黄纸，哪铸得起铜胎。”陆青刚把铜符攥紧，手里油灯的灯芯忽然猛跳了一下。"
        },
        {
          "line": 23,
          "cadenceType": "N",
          "text": "院墙外十步水雾里，一团昏黄灯影停在了茅棚门口，压低的伞檐正对着东渠一动不动。"
        }
      ],
      "localEval": {
        "sequence": "NNN",
        "estimatedRisk": 0.75,
        "quoteCharRatio": 0,
        "mattr200": 0.771,
        "bigramEcho120": 0.0296,
        "dePer100": 2.35,
        "maxNarrationStreak": 3,
        "bureaucraticQuoteSamples": []
      }
    }
  ],
  "chapterFileHint": "07a-ch01-pre-lock-green.md",
  "surgicalPrompt": "# InkBone Window-Patch Green-Lock Surgical Prompt\n\n## Hard Guardrails (Window-Only Patch Mode)\n1. **Byte-Locked Green Lines**: `3-13,21-25` (9 paragraphs, steady green < 0.38). Do NOT re-output the entire chapter — locked paragraphs will be spliced back byte-for-byte locally.\n2. **Editable Target Lines**: `15-19`. Output ONLY patches for the 1 target window(s) below.\n3. **Patch Output Protocol** (choose fenced text OR JSON, never use lazy placeholders):\n   - **Option A (Fenced Window Blocks — recommended)**:\n     `<<<WINDOW 1: L15-L19>>>`\n     (recast paragraphs for this window only, separated by blank lines)\n     `<<<END WINDOW 1>>>`\n   - **Option B (JSON)**: `{ \"patches\": [{ \"windowIndex\": 1, \"startLine\": 15, \"endLine\": 19, \"text\": \"...\" }] }`\n4. **De-AI Prose & Seam Rules**:\n   - Keep each window within +-10% of its original Han character budget to minimize detector window phase shift.\n   - Never stuff 75+ Han procedural explanations inside a single spoken quote; split long persuasion with interruptions or pushback.\n   - For solo/craft/action beats, cut step-by-step SOP checklists via causal jump-cuts and micro-physical friction instead of forcing unnatural bystander dialogue.\n\n## Target Windows to Recast\n\n### Window 1: L15-L19 (max external AIGC=0.74, local sequence=NNN, quoteRatio=0, MATTR-200=0.771)\n- **Length Budget (+-10%)**: `~170 Han` (keep within `153-188 Han`)\n- **Local Diagnosis**: `somatic_stage_acting, synonym_diversity_inflation`\n- **Action**: Stage-acting micro-expressions: replace stock facial cliches with concrete stakes or physical friction.\n- **Read-Only Leading Locked Context (DO NOT include in patch)**:\n  - `L11 [A]`: 孙岳转过脸，青铜伞骨顶住陆青锁骨，逼得他往后退了半步：“杂役问太多活不长。拔出来交给我，三个月亏空一笔勾销；拔不出来，明早拿你抵死罪。”\n  - `L13 [N]`: 伞骨收回，孙岳转身迈入雨幕。陆青抹掉锁骨上压出的红印，抓起桌上还带寒气的外门铁牌塞进怀里，拎起油灯和断柄铁铲出了门。\n- **Read-Only Trailing Locked Context (DO NOT include in patch)**:\n  - `L21 [Q]`: “外门杂役只配用黄纸，哪铸得起铜胎。”陆青刚把铜符攥紧，手里油灯的灯芯忽然猛跳了一下。\n  - `L23 [N]`: 院墙外十步水雾里，一团昏黄灯影停在了茅棚门口，压低的伞檐正对着东渠一动不动。\n- **Seam Guard**: Vary N/A/Q/S paragraph cadence at window boundaries so splicing into adjacent locked paragraphs never creates 4+ 'A' or 3+ 'S' streaks.\n- **Original Window Paragraphs to Replace**:\n  - `L15 [N]`: 东渠水漫过脚踝，冰冷刺骨。他深吸一口气，心中猛地一沉，沿着西侧石壁慢慢摸索，嘴角露出一丝苦笑，免得被人看出异样。\n  - `L17 [N]`: 这并不是普通的石缝，而是有人刻意凿出来的东渠暗槽。陆青瞳孔骤缩，把断柄铁铲插进缝隙，用尽全身力气猛撬两下。\n  - `L19 [N]`: 咔嚓一声，条石松开半指。一股腥冷浊水涌了出来，带出一块硬物撞在他掌心。他缩回手凑到油灯旁，见掌心里躺着半枚生锈的铜符，背面刻着半圈炉火纹，边口沾着一点发红的药渣。\n\n## Post-Patch Splice & Verification Commands\n1. Splice patches locally: `inkbone lock-green \"07a-ch01-pre-lock-green.md\" --apply-patch \"<patches.md>\" --patch-out \"<merged.md>\"`\n2. Verify byte-locked preservation: `inkbone verify-rewrite \"07a-ch01-pre-lock-green.md\" \"<merged.md>\" --locked-lines \"3-13,21-25\"`"
}
