// 纯内存双通道“字节级锁绿 + 浅橙窗口定点口语化重铸 + 窗口级补丁无损回拼”引擎（零文件系统依赖、严格注释外零汉字字面量）
import {
  classifyParagraphCadence,
  extractNumberedParagraphs,
  evaluateWindowSlice,
} from "./aigc-guard.mjs";
import {
  extractRewriteParagraphs,
  checkLockedLinePreservation,
} from "./rewrite-guard.mjs";

const RE_HAN_GLOBAL = /\p{Script=Han}/gu;

// 拦截补丁内的偷懒省略占位符（保持原文不变 / 其余同上 / 其余同原文 / 其余同原稿 / 以下省略 / 此处省略 / 中间段落略 / 原文未改动部分略 / 未完待续 / 括号略）
const RE_PATCH_LAZY_OMISSION =
  /\u4fdd\u6301\u539f\u6587\u4e0d\u53d8|\u5176\u4f59\u540c(?:\u4e0a|\u539f\u6587|\u539f\u7a3f)|\u4ee5\u4e0b\u7701\u7565|\u6b64\u5904\u7701\u7565|\u4e2d\u95f4\u6bb5\u843d\u7565|\u539f\u6587\u672a\u6539\u52a8\u90e8\u5206\u7565|\u672a\u5b8c\u5f85\u7eed|[\uff08(](?:\u6b64\u5904|\u4ee5\u4e0b|\u8fd9\u91cc|\u4e0b\u6587|\u540e\u7eed)?\s*(?:\u7701\u7565|\u7565)(?:\u53bb|\u8fc7)?[^\uff09)]{0,10}[\uff09)]/u;

function countHanCharsLocal(text) {
  const m = String(text || "").match(RE_HAN_GLOBAL);
  return m ? m.length : 0;
}

// 按自然段顺序合并相邻同态行区间（跳过空行与分隔线，将 31,33,35,37,39 压缩为与 verify-rewrite 完全等价的 "31-39"）
function formatContiguousParagraphSpec(allParas, selectedLineSet) {
  if (
    !Array.isArray(allParas) ||
    allParas.length === 0 ||
    !selectedLineSet ||
    selectedLineSet.size === 0
  ) {
    return "";
  }
  const ranges = [];
  let blockStart = null;
  let blockEnd = null;
  const flush = () => {
    if (blockStart !== null) {
      ranges.push(blockStart === blockEnd ? `${blockStart}` : `${blockStart}-${blockEnd}`);
      blockStart = null;
      blockEnd = null;
    }
  };
  for (const p of allParas) {
    if (selectedLineSet.has(p.line)) {
      if (blockStart === null) {
        blockStart = p.line;
        blockEnd = p.line;
      } else {
        blockEnd = p.line;
      }
    } else {
      flush();
    }
  }
  flush();
  return ranges.join(",");
}

const REASON_REMEDY_MAP = {
  opening_solo_dump:
    "Static solo backstory dump in opening: leak past debts/stakes through live action friction or natural on-scene spoken give-and-take instead of passive bedbound summary.",
  dialogue_bureaucratic_leak:
    "Bureaucratic jargon inside spoken quotes: strip official form titles in book-title brackets, policy file numbers, and semicolon lists; speak in plain vernacular.",
  expository_monologue_quote:
    "Exposition-in-quotes monologue: split long lecture quotes (>70 Han) with interruptions, pushback, or physical reactions instead of having a character recite full procedures.",
  lexical_echo_starvation:
    "Macro-camera prop parade / synonym churn (high MATTR-200, low bigram echo): cut companion micro-actions and repeat plain core nouns naturally.",
  narration_wall:
    "Smooth procedural narration wall: break step-by-step SOP exposition via causal jump-cuts and micro-physical friction (for solo/action scenes) or crisp live interaction.",
  sandwich_overload:
    "Mid-attribution sandwich quote streak: mix direct bare quotes (Q), short 'said/asked' leads (A), and plain action beats (N).",
  action_colon_wall:
    "Action-colon-quote wall (AAAA): drop stage-business preambles before quotes and let fast dialogue turns collide directly.",
  uniform_paragraph_length:
    "Uniform 80-100 char paragraph bricks: break monotonous paragraph lengths with 1-line cuts and varied multi-sentence turns.",
  midband_sentence_glide:
    "Uniform 24-50 char sentence glide: insert crisp <=10-char spoken or kinetic cuts.",
  somatic_stage_acting:
    "Stage-acting micro-expressions: replace stock facial cliches with concrete stakes or physical friction.",
  melodrama_intensifier_stack:
    "Melodramatic intensifier cluster: trim stock adverbs and let physical consequences carry tension.",
  compound_modifier_bricks:
    "Heavy left-branching noun bricks: unpack pre-nominal modifiers into plain post-verbal clauses.",
  de_starvation_rebound:
    "Over-stripped 'de' rebound: restore natural spoken particles ('de/le/ne/ba') instead of telegraphic noun stacking.",
};

// 校验单个分段的字符数与 AIGC 分数（超出 [0, 1] 或非正整数直接 fail-closed 报错）
function validateSegmentRecord(charsRaw, scoreRaw, labelContext = "") {
  const chars = Number(charsRaw);
  if (!Number.isInteger(chars) || chars <= 0) {
    throw new Error(
      `Invalid segment character count "${charsRaw}"${labelContext ? ` (${labelContext})` : ""}: must be a positive integer.`
    );
  }

  let scoreStr = String(scoreRaw ?? "").trim();
  if (!scoreStr) {
    throw new Error(
      `Missing segment AIGC score${labelContext ? ` (${labelContext})` : ""}.`
    );
  }
  let isPercent = false;
  if (scoreStr.endsWith("%")) {
    isPercent = true;
    scoreStr = scoreStr.slice(0, -1).trim();
  }
  const num = Number(scoreStr);
  const aigc = isPercent ? num / 100 : num;
  if (!Number.isFinite(aigc) || aigc < 0 || aigc > 1) {
    throw new Error(
      `Invalid segment AIGC score "${scoreRaw}"${labelContext ? ` (${labelContext})` : ""}: must be a finite probability in [0, 1].`
    );
  }

  return {
    chars,
    aigc: Number(aigc.toFixed(4)),
  };
}

// 解析外部检测分段输入：兼容 "1139:0.6156,307:0.4487" 简写、朱雀 PDF/网页复制表格文本、JSON 报告或对象数组
export function parseExternalSegmentsSpec(rawInput) {
  if (rawInput === undefined || rawInput === null) {
    throw new Error("Empty external segments specification.");
  }

  if (Array.isArray(rawInput)) {
    if (rawInput.length === 0) {
      throw new Error("External segments array cannot be empty.");
    }
    return rawInput.map((item, idx) => {
      if (!item || typeof item !== "object") {
        throw new Error(`Segment #${idx + 1} must be an object with chars and aigc.`);
      }
      const charsVal =
        item.chars ??
        item.length ??
        (Array.isArray(item.position) ? item.position[1] : undefined);
      const scoreVal = item.aigc ?? item.conf ?? item.score;
      const rec = validateSegmentRecord(charsVal, scoreVal, `segment #${idx + 1}`);
      return { order: idx + 1, ...rec };
    });
  }

  if (typeof rawInput === "object") {
    if (Array.isArray(rawInput.fineWindows) && rawInput.fineWindows.length > 0) {
      return parseExternalSegmentsSpec(rawInput.fineWindows);
    }
    if (Array.isArray(rawInput.segments) && rawInput.segments.length > 0) {
      return parseExternalSegmentsSpec(rawInput.segments);
    }
    throw new Error("External report object contains no segments array.");
  }

  const text = String(rawInput).trim();
  if (!text) {
    throw new Error("Empty external segments specification.");
  }

  // 1. JSON 字符串输入（如保存的 inkbone detect --json 输出）
  if (text.startsWith("{") || text.startsWith("[")) {
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (err) {
      throw new Error(`Invalid JSON in segments specification: ${err.message}`);
    }
    return parseExternalSegmentsSpec(parsed);
  }

  // 2. 网页端 / PDF 报告表格粘贴文本（识别“片段1 25.72% 1139 0.6156”汇总表，截断“检测片段详情”之后的正文防止数字干扰）
  const detailHeaderIdx = text.indexOf("\u68c0\u6d4b\u7247\u6bb5\u8be6\u60c5");
  const tableRegion = detailHeaderIdx >= 0 ? text.slice(0, detailHeaderIdx) : text;
  const compactTable = tableRegion.replace(/\s+/gu, " ");
  const pdfSegmentRe =
    /\u7247\u6bb5\s*(\d+)\s+\d+(?:\.\d+)?%\s+(\d+)\s+([+-]?[A-Za-z0-9.]+%?)/gu;
  const pdfMatches = Array.from(compactTable.matchAll(pdfSegmentRe));
  if (pdfMatches.length > 0) {
    return pdfMatches.map((m, idx) => {
      const rec = validateSegmentRecord(m[2], m[3], `table row #${idx + 1}`);
      return { order: idx + 1, ...rec };
    });
  }

  // 3. 简写格式 "1139:0.6156, 307:0.4487"（含冒号且非多行无冒号表格时按严格 token 校验）
  const hasColonShorthand =
    text.includes(":") &&
    !/\u5360\u5168\u6587\u6bd4\u4f8b|\u5360\u5b57\u7b26\u6570/u.test(text);
  if (hasColonShorthand) {
    const tokens = text
      .split(/[,;\s]+/u)
      .map((t) => t.trim())
      .filter(Boolean);
    if (tokens.length === 0) {
      throw new Error("Empty shorthand segments specification.");
    }
    return tokens.map((tok, idx) => {
      const colonIdx = tok.indexOf(":");
      if (colonIdx <= 0 || colonIdx === tok.length - 1) {
        throw new Error(
          `Malformed segment token "${tok}" at #${idx + 1}; expected "<chars>:<score>".`
        );
      }
      const left = tok.slice(0, colonIdx).replace(/\u5b57(?:\u7b26)?$/u, "").trim();
      const right = tok.slice(colonIdx + 1).trim();
      const rec = validateSegmentRecord(left, right, `token #${idx + 1}`);
      return { order: idx + 1, ...rec };
    });
  }

  // 4. 通用按行双列/三列表格（如 "1  1139  0.6156" 或 "1139\t0.6156"）
  const rowResults = [];
  const rawLines = tableRegion.split(/\r?\n/u);
  for (let i = 0; i < rawLines.length; i += 1) {
    const ln = rawLines[i].trim();
    if (!ln) continue;
    const rowMatch = ln.match(
      /^(?:\d+\s+)?(?:\u7247\u6bb5\s*\d+\s+)?(?:\d+(?:\.\d+)?%\s+)?(\d+)\s+([+-]?[A-Za-z0-9.]+%?)$/u
    );
    if (rowMatch) {
      const rec = validateSegmentRecord(
        rowMatch[1],
        rowMatch[2],
        `line ${i + 1}`
      );
      rowResults.push({ order: rowResults.length + 1, ...rec });
    }
  }
  if (rowResults.length > 0) {
    return rowResults;
  }

  throw new Error(
    "Unable to parse external segments: expected '<chars>:<score>' shorthand (e.g. '1139:0.6156,2722:0.1549') or copied Zhuque segment table."
  );
}

// 构建 4 种常见导出文本投影（原稿去井号、非空行单换行、去标题正文单换行、去标题正文双换行），自动对齐网页端粘贴口径
function buildCanonicalLineProjections(rawMarkdown) {
  const allLines = String(rawMarkdown || "").split(/\r?\n/u);
  const entries = allLines.map((raw, idx) => {
    const strippedHeading = raw.replace(/^#{1,6}\s+/u, "");
    const trimmed = strippedHeading.trim();
    const isHeadingLine =
      idx === 0 &&
      (/^#{1,6}\s+/u.test(raw) ||
        /^\u7b2c[\u96f6\u3007\u4e00\u4e8c\u4e24\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d\u5341\u767e\u53430-9]+[\u7ae0\u8282\u56de]/u.test(
          trimmed
        ));
    const isDivider = /^(?:-{3,}|\*{3,}|_{3,})$/u.test(trimmed);
    return {
      line: idx + 1,
      strippedHeading,
      trimmed,
      isEmpty: trimmed.length === 0,
      isHeadingLine,
      isDivider,
    };
  });

  function assemble(mode, joiner) {
    const selected = entries.filter((e) => {
      if (e.isDivider) return false;
      if (mode === "md_clean") return true;
      if (e.isEmpty) return false;
      if (mode === "body_only" && e.isHeadingLine) return false;
      return true;
    });

    const lineSpans = new Map();
    let cursor = 0;
    const joinLen = Array.from(joiner).length;
    selected.forEach((e, idx) => {
      const textPiece = mode === "md_clean" ? e.strippedHeading : e.trimmed;
      const len = Array.from(textPiece).length;
      lineSpans.set(e.line, {
        line: e.line,
        startChar: cursor,
        endChar: cursor + len,
        text: e.trimmed,
      });
      cursor += len + (idx < selected.length - 1 ? joinLen : 0);
    });

    return {
      id: `${mode}_${joinLen === 2 ? "double_nl" : "single_nl"}`,
      totalChars: cursor,
      lineSpans,
    };
  }

  return [
    assemble("md_clean", "\n"),
    assemble("non_empty", "\n"),
    assemble("body_only", "\n"),
    assemble("body_only", "\n\n"),
  ];
}

// 根据紧邻锁绿段落的句式构造接缝防撞提示语
function buildSeamCadenceAdvice(beforeCtx, afterCtx) {
  const hints = [];
  if (beforeCtx.length > 0) {
    const bSeq = beforeCtx.map((c) => c.cadenceType).join("");
    if (bSeq.endsWith("A")) {
      hints.push(
        `Leading locked seam ends with [${bSeq}]: avoid opening this window with consecutive 'A' (action-colon-quote) paragraphs so the seam does not form an AAAA wall.`
      );
    } else if (bSeq.endsWith("S")) {
      hints.push(
        `Leading locked seam ends with [${bSeq}]: avoid opening this window with 'S' (mid-attribution sandwich quote) paragraphs so the seam does not form an SSS streak.`
      );
    }
  }
  if (afterCtx.length > 0) {
    const aSeq = afterCtx.map((c) => c.cadenceType).join("");
    if (aSeq.startsWith("A")) {
      hints.push(
        `Trailing locked seam starts with [${aSeq}]: avoid ending this window with consecutive 'A' paragraphs so the seam does not collide into an AAAA wall.`
      );
    } else if (aSeq.startsWith("S")) {
      hints.push(
        `Trailing locked seam starts with [${aSeq}]: avoid ending this window with 'S' paragraphs so the seam does not collide into an SSS streak.`
      );
    }
  }
  if (hints.length === 0) {
    hints.push(
      "Vary N/A/Q/S paragraph cadence at window boundaries so splicing into adjacent locked paragraphs never creates 4+ 'A' or 3+ 'S' streaks."
    );
  }
  return hints;
}

// 生成窗口级补丁吐出协议提示词（无需模型重吐 4000 字整章，仅输出待改窗口补丁并由 CLI 本地字节级无损回拼）
export function renderLockedSurgicalPrompt(plan, rawMarkdown = "") {
  const lockedText = plan.lockedLinesSpec || "(none)";
  const editableText = plan.editableLinesSpec || "(none)";
  const parasByLine = new Map();
  if (rawMarkdown) {
    for (const p of extractNumberedParagraphs(rawMarkdown)) {
      parasByLine.set(p.line, p);
    }
  }

  const lines = [
    "# InkBone Window-Patch Green-Lock Surgical Prompt",
    "",
    "## Hard Guardrails (Window-Only Patch Mode)",
    `1. **Byte-Locked Green Lines**: \`${lockedText}\` (${plan.lockedParagraphCount} paragraphs, steady green < ${plan.lockThreshold ?? plan.threshold}). Do NOT re-output the entire chapter — locked paragraphs will be spliced back byte-for-byte locally.`,
    `2. **Editable Target Lines**: \`${editableText}\`${plan.absorbedLinesSpec ? ` (includes absorbed shallow-green narrow island \`${plan.absorbedLinesSpec}\` to prevent phase-shift flip)` : ""}. Output ONLY patches for the ${plan.targetWindows.length} target window(s) below.`,
    "3. **Patch Output Protocol** (choose fenced text OR JSON, never use lazy placeholders):",
    "   - **Option A (Fenced Window Blocks — recommended)**:",
  ];

  if (plan.targetWindows.length === 0) {
    lines.push("", "All segments are already below threshold! Do NOT modify the chapter.");
    return lines.join("\n");
  }

  for (const tw of plan.targetWindows) {
    lines.push(
      `     \`<<<WINDOW ${tw.windowIndex}: L${tw.startLine}-L${tw.endLine}>>>\``,
      "     (recast paragraphs for this window only, separated by blank lines)",
      `     \`<<<END WINDOW ${tw.windowIndex}>>>\``
    );
  }
  lines.push(
    `   - **Option B (JSON)**: \`{ "patches": [{ "windowIndex": 1, "startLine": ${plan.targetWindows[0].startLine}, "endLine": ${plan.targetWindows[0].endLine}, "text": "..." }] }\``,
    "4. **De-AI Prose & Seam Rules**:",
    "   - Keep each window within +-10% of its original Han character budget to minimize detector window phase shift.",
    "   - Never stuff 75+ Han procedural explanations inside a single spoken quote; split long persuasion with interruptions or pushback.",
    "   - For solo/craft/action beats, cut step-by-step SOP checklists via causal jump-cuts and micro-physical friction instead of forcing unnatural bystander dialogue."
  );

  lines.push("", "## Target Windows to Recast");
  plan.targetWindows.forEach((tw, idx) => {
    const budget = tw.hanBudget || {
      target: tw.hanChars,
      min: Math.max(20, Math.floor(tw.hanChars * 0.9)),
      max: Math.ceil(tw.hanChars * 1.1),
    };
    const beforeCtx = tw.beforeContext || [];
    const afterCtx = tw.afterContext || [];
    lines.push(
      "",
      `### Window ${idx + 1}: L${tw.startLine}-L${tw.endLine} (max external AIGC=${tw.maxExternalAigc}, local sequence=${tw.localEval.sequence}, quoteRatio=${tw.localEval.quoteCharRatio}, MATTR-200=${tw.localEval.mattr200})`,
      `- **Length Budget (+-10%)**: \`~${budget.target} Han\` (keep within \`${budget.min}-${budget.max} Han\`)`,
      `- **Local Diagnosis**: \`${tw.reasons.join(", ") || "external_orange_span"}\``
    );
    for (const rem of tw.remedies) {
      lines.push(`- **Action**: ${rem}`);
    }
    if (beforeCtx.length > 0) {
      lines.push("- **Read-Only Leading Locked Context (DO NOT include in patch)**:");
      for (const c of beforeCtx) {
        lines.push(`  - \`L${c.line} [${c.cadenceType}]\`: ${c.text}`);
      }
    } else {
      lines.push("- **Read-Only Leading Locked Context**: `(chapter start)`");
    }
    if (afterCtx.length > 0) {
      lines.push("- **Read-Only Trailing Locked Context (DO NOT include in patch)**:");
      for (const c of afterCtx) {
        lines.push(`  - \`L${c.line} [${c.cadenceType}]\`: ${c.text}`);
      }
    } else {
      lines.push("- **Read-Only Trailing Locked Context**: `(chapter end)`");
    }
    for (const advice of buildSeamCadenceAdvice(beforeCtx, afterCtx)) {
      lines.push(`- **Seam Guard**: ${advice}`);
    }
    if (parasByLine.size > 0) {
      const origParas = [];
      for (let ln = tw.startLine; ln <= tw.endLine; ln += 1) {
        if (parasByLine.has(ln)) {
          const op = parasByLine.get(ln);
          origParas.push(`  - \`L${op.line} [${op.cadenceType}]\`: ${op.text}`);
        }
      }
      if (origParas.length > 0) {
        lines.push("- **Original Window Paragraphs to Replace**:", ...origParas);
      }
    }
  });

  if (plan.chapterFileHint) {
    lines.push(
      "",
      "## Post-Patch Splice & Verification Commands",
      `1. Splice patches locally: \`inkbone lock-green "${plan.chapterFileHint}" --apply-patch "<patches.md>" --patch-out "<merged.md>"\``,
      `2. Verify byte-locked preservation: \`inkbone verify-rewrite "${plan.chapterFileHint}" "<merged.md>" --locked-lines "${lockedText}"\``
    );
  }

  return lines.join("\n");
}

// 结合原稿与外部/API 分段结果，计算双阈值安全边际、吞并脆弱浅绿窄岛，并输出字节级锁绿行号与窗口补丁处方
export function planGreenLockRewrite(rawMarkdown, externalSegments, options = {}) {
  const raw = String(rawMarkdown ?? "");
  if (!raw.trim()) {
    throw new Error("Cannot plan green-lock rewrite on empty chapter markdown.");
  }
  const threshold =
    options.threshold !== undefined ? Number(options.threshold) : 0.5;
  if (!Number.isFinite(threshold) || threshold <= 0 || threshold >= 1) {
    throw new Error(`Invalid green-lock threshold "${options.threshold}": must be in (0, 1).`);
  }
  const lockThreshold =
    options.lockThreshold !== undefined
      ? Number(options.lockThreshold)
      : Math.max(0.05, Number((threshold - 0.12).toFixed(4)));
  if (!Number.isFinite(lockThreshold) || lockThreshold <= 0 || lockThreshold > threshold) {
    throw new Error(
      `Invalid green-lock lockThreshold "${options.lockThreshold}": must be in (0, ${threshold}].`
    );
  }
  const minLockedIslandChars =
    options.minLockedIslandChars !== undefined
      ? Number(options.minLockedIslandChars)
      : 450;
  if (!Number.isFinite(minLockedIslandChars) || minLockedIslandChars < 0) {
    throw new Error(
      `Invalid minLockedIslandChars "${options.minLockedIslandChars}": must be >= 0.`
    );
  }
  const maxCharDriftRatio =
    options.maxCharDriftRatio !== undefined
      ? Number(options.maxCharDriftRatio)
      : 0.03;
  if (!Number.isFinite(maxCharDriftRatio) || maxCharDriftRatio < 0 || maxCharDriftRatio > 1) {
    throw new Error(
      `Invalid maxCharDriftRatio "${options.maxCharDriftRatio}": must be in [0, 1].`
    );
  }

  const segments = parseExternalSegmentsSpec(externalSegments);
  const paras = extractNumberedParagraphs(raw);
  if (paras.length === 0) {
    throw new Error("Chapter contains no valid Chinese body paragraphs.");
  }

  const segmentTotalChars = segments.reduce((acc, s) => acc + s.chars, 0);
  const projections = buildCanonicalLineProjections(raw);
  let bestProj = projections[0];
  let bestDiff = Math.abs(segmentTotalChars - bestProj.totalChars);
  for (const proj of projections.slice(1)) {
    const diff = Math.abs(segmentTotalChars - proj.totalChars);
    if (diff < bestDiff) {
      bestProj = proj;
      bestDiff = diff;
    }
  }

  const charDriftRatio = Number(
    (bestDiff / Math.max(1, bestProj.totalChars)).toFixed(4)
  );
  if (charDriftRatio > maxCharDriftRatio) {
    throw new Error(
      `External segments total length (${segmentTotalChars} chars) deviates from chapter length (${bestProj.totalChars} chars) by ${Math.round(charDriftRatio * 1000) / 10}% (max allowed ${Math.round(maxCharDriftRatio * 1000) / 10}%). Ensure the report matches this exact manuscript.`
    );
  }

  // 将外部分段起止位置按比例投射到最佳对齐投影上（长度一致时比例系数恰好为 1）
  const scale = bestProj.totalChars / Math.max(1, segmentTotalChars);
  let rawCursor = 0;
  const mappedSegments = segments.map((seg, idx) => {
    const scaledStart = Math.round(rawCursor * scale);
    rawCursor += seg.chars;
    const scaledEnd =
      idx === segments.length - 1
        ? bestProj.totalChars
        : Math.round(rawCursor * scale);
    return {
      order: seg.order || idx + 1,
      chars: seg.chars,
      aigc: seg.aigc,
      flagged: seg.aigc >= threshold,
      absorbed: false,
      scaledStart,
      scaledEnd,
      overlappingLines: [],
      preview: "",
    };
  });

  const paraRecords = [];
  paras.forEach((p, pIdx) => {
    const span = bestProj.lineSpans.get(p.line);
    const pStart = span ? span.startChar : 0;
    const pEnd = span ? span.endChar : pStart + Array.from(p.text).length;

    const hitSegs = [];
    for (const ms of mappedSegments) {
      const overlap = Math.min(pEnd, ms.scaledEnd) - Math.max(pStart, ms.scaledStart);
      if (overlap > 0) {
        hitSegs.push(ms);
        ms.overlappingLines.push(p.line);
      }
    }
    // 边界就近兜底：若极短行刚好卡在四舍五入缝隙，归入最近的分段
    if (hitSegs.length === 0 && mappedSegments.length > 0) {
      let nearest = mappedSegments[0];
      let minDist = Number.MAX_SAFE_INTEGER;
      const mid = (pStart + pEnd) / 2;
      for (const ms of mappedSegments) {
        const segMid = (ms.scaledStart + ms.scaledEnd) / 2;
        const d = Math.abs(mid - segMid);
        if (d < minDist) {
          minDist = d;
          nearest = ms;
        }
      }
      hitSegs.push(nearest);
      nearest.overlappingLines.push(p.line);
    }

    // 显式安全边界：仅当该自然段重叠的所有分段均 < threshold（未沾橙）时才初始置为候选锁绿
    const touchesFlagged = hitSegs.some((s) => s.flagged);
    const maxAigc = Math.max(...hitSegs.map((s) => s.aigc));
    paraRecords.push({
      ...p,
      paraIndex: pIdx,
      hitSegs,
      projStart: pStart,
      projEnd: pEnd,
      locked: !touchesFlagged,
      absorbed: false,
      maxExternalAigc: maxAigc,
    });
  });

  // 双阈值安全边际吞并：当章节并非全绿时，将紧邻橙段、最高分 >= lockThreshold 且总字符 < minLockedIslandChars 的脆弱浅绿窄岛并入相邻手术窗一体重铸
  const hasFlaggedAny =
    mappedSegments.some((s) => s.flagged) || paraRecords.some((r) => !r.locked);
  if (hasFlaggedAny && minLockedIslandChars > 0) {
    let segIdx = 0;
    while (segIdx < mappedSegments.length) {
      if (mappedSegments[segIdx].flagged) {
        segIdx += 1;
        continue;
      }
      let endIdx = segIdx;
      while (endIdx + 1 < mappedSegments.length && !mappedSegments[endIdx + 1].flagged) {
        endIdx += 1;
      }
      const greenRun = mappedSegments.slice(segIdx, endIdx + 1);
      const runChars = greenRun.reduce((acc, s) => acc + s.chars, 0);
      const runMaxAigc = Math.max(...greenRun.map((s) => s.aigc));
      const touchesFlaggedNeighbor =
        segIdx > 0 || endIdx < mappedSegments.length - 1;
      if (
        touchesFlaggedNeighbor &&
        runMaxAigc >= lockThreshold &&
        runChars < minLockedIslandChars
      ) {
        for (const gs of greenRun) {
          gs.absorbed = true;
        }
      }
      segIdx = endIdx + 1;
    }

    for (const pr of paraRecords) {
      if (pr.locked && pr.hitSegs.some((s) => s.absorbed)) {
        pr.locked = false;
        pr.absorbed = true;
      }
    }

    // 段落级残余窄岛二次核查：防止长绿段边缘被跨界橙段剥离后残余 < minLockedIslandChars 且 >= lockThreshold 的浅绿孤立段
    let pCursor = 0;
    while (pCursor < paraRecords.length) {
      if (!paraRecords[pCursor].locked) {
        pCursor += 1;
        continue;
      }
      let pEndIdx = pCursor;
      while (pEndIdx + 1 < paraRecords.length && paraRecords[pEndIdx + 1].locked) {
        pEndIdx += 1;
      }
      const pRun = paraRecords.slice(pCursor, pEndIdx + 1);
      const spanChars =
        pRun[pRun.length - 1].projEnd - pRun[0].projStart;
      const runMaxAigc = Math.max(...pRun.map((r) => r.maxExternalAigc));
      const touchesEditableNeighbor =
        pCursor > 0 || pEndIdx < paraRecords.length - 1;
      if (
        touchesEditableNeighbor &&
        runMaxAigc >= lockThreshold &&
        spanChars < minLockedIslandChars
      ) {
        for (const r of pRun) {
          r.locked = false;
          r.absorbed = true;
        }
      }
      pCursor = pEndIdx + 1;
    }

    const lockedLineLookup = new Set(
      paraRecords.filter((r) => r.locked).map((r) => r.line)
    );
    for (const ms of mappedSegments) {
      if (!ms.flagged && !ms.absorbed && ms.overlappingLines.length > 0) {
        const hasAnyLockedLine = ms.overlappingLines.some((ln) =>
          lockedLineLookup.has(ln)
        );
        if (!hasAnyLockedLine) {
          ms.absorbed = true;
        }
      }
    }
  }

  const lockedLines = paraRecords.filter((r) => r.locked).map((r) => r.line);
  const editableLines = paraRecords.filter((r) => !r.locked).map((r) => r.line);
  const absorbedLines = paraRecords.filter((r) => r.absorbed).map((r) => r.line);

  const cleanedSegments = mappedSegments.map((ms) => {
    const linesSorted = Array.from(new Set(ms.overlappingLines)).sort((a, b) => a - b);
    const firstPara = paras.find((p) => p.line === linesSorted[0]);
    const lastPara = paras.find((p) => p.line === linesSorted[linesSorted.length - 1]);
    const head = firstPara ? Array.from(firstPara.text).slice(0, 22).join("") : "";
    const tail =
      lastPara && lastPara !== firstPara
        ? Array.from(lastPara.text).slice(-18).join("")
        : "";
    const status = ms.flagged ? "flagged" : ms.absorbed ? "absorbed" : "green";
    return {
      order: ms.order,
      status,
      aigc: ms.aigc,
      chars: ms.chars,
      startLine: linesSorted[0] || 1,
      endLine: linesSorted[linesSorted.length - 1] || 1,
      linesSpec: formatContiguousParagraphSpec(paras, new Set(linesSorted)),
      preview: tail ? `${head} ... ${tail}` : head,
    };
  });

  // 将连续未锁定段落（含被吞并的脆弱浅绿窄岛）聚合成定点手术窗口，并附带上下各 2 段只读锁绿接缝上下文与 +-10% 字数预算
  const exemptTerms = options.exemptTerms || [];
  const targetWindows = [];
  let curGroup = [];
  const flushGroup = () => {
    if (curGroup.length === 0) return;
    const firstIdx = curGroup[0].paraIndex;
    const lastIdx = curGroup[curGroup.length - 1].paraIndex;
    const isOpening = firstIdx === 0;
    const localEval = evaluateWindowSlice(curGroup, exemptTerms, {
      isOpeningWindow: isOpening,
    });
    const reasons = [...localEval.reasons];
    if (
      isOpening &&
      !reasons.includes("opening_solo_dump") &&
      localEval.quoteCharRatio < 0.28 &&
      localEval.maxNarrationStreak >= 3
    ) {
      reasons.unshift("opening_solo_dump");
    }
    if (reasons.length === 0 && localEval.quoteCharRatio < 0.25) {
      reasons.push("narration_wall");
    }

    const remedies = [];
    for (const r of reasons) {
      const msg = REASON_REMEDY_MAP[r];
      if (msg && !remedies.includes(msg)) {
        remedies.push(msg);
      }
    }
    if (remedies.length === 0) {
      remedies.push(
        "Break smooth high-predictability phrasing with interrupted colloquial pushback, causal jump-cuts, and plain repeated core nouns without companion prop padding."
      );
    }

    const beforeContext = [];
    for (let bi = Math.max(0, firstIdx - 2); bi < firstIdx; bi += 1) {
      if (paraRecords[bi].locked) {
        beforeContext.push({
          line: paraRecords[bi].line,
          cadenceType: paraRecords[bi].cadenceType,
          text: paraRecords[bi].text,
        });
      }
    }
    const afterContext = [];
    for (
      let ai = lastIdx + 1;
      ai <= Math.min(paraRecords.length - 1, lastIdx + 2);
      ai += 1
    ) {
      if (paraRecords[ai].locked) {
        afterContext.push({
          line: paraRecords[ai].line,
          cadenceType: paraRecords[ai].cadenceType,
          text: paraRecords[ai].text,
        });
      }
    }

    const absorbedInWindow = curGroup.filter((r) => r.absorbed).map((r) => r.line);

    targetWindows.push({
      windowIndex: targetWindows.length + 1,
      startLine: curGroup[0].line,
      endLine: curGroup[curGroup.length - 1].line,
      linesSpec:
        curGroup[0].line === curGroup[curGroup.length - 1].line
          ? `${curGroup[0].line}`
          : `${curGroup[0].line}-${curGroup[curGroup.length - 1].line}`,
      absorbedLinesSpec: formatContiguousParagraphSpec(
        paras,
        new Set(absorbedInWindow)
      ),
      paragraphCount: curGroup.length,
      hanChars: localEval.hanChars,
      hanBudget: {
        target: localEval.hanChars,
        min: Math.max(20, Math.floor(localEval.hanChars * 0.9)),
        max: Math.ceil(localEval.hanChars * 1.1),
      },
      maxExternalAigc: Math.max(...curGroup.map((p) => p.maxExternalAigc)),
      reasons,
      remedies,
      beforeContext,
      afterContext,
      localEval: {
        sequence: localEval.sequence,
        estimatedRisk: localEval.estimatedRisk,
        quoteCharRatio: localEval.quoteCharRatio,
        mattr200: localEval.mattr200,
        bigramEcho120: localEval.bigramEcho120,
        dePer100: localEval.dePer100,
        maxNarrationStreak: localEval.maxNarrationStreak,
        bureaucraticQuoteSamples: localEval.bureaucraticQuoteSamples,
      },
    });
    curGroup = [];
  };

  for (const pr of paraRecords) {
    if (!pr.locked) {
      curGroup.push(pr);
    } else {
      flushGroup();
    }
  }
  flushGroup();

  const greenChars = segments
    .filter((s) => s.aigc < threshold)
    .reduce((acc, s) => acc + s.chars, 0);
  const greenCharPct = Number(
    ((greenChars * 100) / Math.max(1, segmentTotalChars)).toFixed(2)
  );

  const lockedLinesSpec = formatContiguousParagraphSpec(paras, new Set(lockedLines));
  const editableLinesSpec = formatContiguousParagraphSpec(paras, new Set(editableLines));
  const absorbedLinesSpec = formatContiguousParagraphSpec(paras, new Set(absorbedLines));

  const plan = {
    allGreen: targetWindows.length === 0,
    threshold,
    lockThreshold,
    minLockedIslandChars,
    maxCharDriftRatio,
    projectionUsed: bestProj.id,
    segmentTotalChars,
    canonicalChapterChars: bestProj.totalChars,
    charDriftRatio,
    greenChars,
    greenCharPct,
    totalParagraphCount: paras.length,
    lockedParagraphCount: lockedLines.length,
    editableParagraphCount: editableLines.length,
    absorbedParagraphCount: absorbedLines.length,
    lockedLines,
    lockedLinesSpec,
    editableLines,
    editableLinesSpec,
    absorbedLines,
    absorbedLinesSpec,
    segments: cleanedSegments,
    targetWindows,
    chapterFileHint: options.chapterFileHint || null,
  };

  plan.surgicalPrompt = renderLockedSurgicalPrompt(plan, raw);
  return plan;
}

// 解析大模型输出的窗口级补丁：支持 <<<WINDOW k: Lstart-Lend>>>...<<<END WINDOW k>>> 围栏文本、代码块包裹 JSON 或对象/数组
export function parseGreenLockPatches(patchInput) {
  if (patchInput === undefined || patchInput === null) {
    throw new Error("Empty green-lock patch input.");
  }

  if (Array.isArray(patchInput)) {
    if (patchInput.length === 0) {
      throw new Error("Green-lock patches array cannot be empty.");
    }
    return patchInput.map((item, idx) => {
      if (!item || typeof item !== "object") {
        throw new Error(`Patch item #${idx + 1} must be an object.`);
      }
      return {
        windowIndex:
          item.windowIndex !== undefined && item.windowIndex !== null
            ? Number(item.windowIndex)
            : null,
        startLine:
          item.startLine !== undefined && item.startLine !== null
            ? Number(item.startLine)
            : null,
        endLine:
          item.endLine !== undefined && item.endLine !== null
            ? Number(item.endLine)
            : null,
        text: typeof item.text === "string" ? item.text : String(item.replacement ?? ""),
      };
    });
  }

  if (typeof patchInput === "object") {
    if (Array.isArray(patchInput.patches)) {
      return parseGreenLockPatches(patchInput.patches);
    }
    throw new Error('Green-lock patch object must contain a "patches" array.');
  }

  const rawText = String(patchInput).trim();
  if (!rawText) {
    throw new Error("Empty green-lock patch text.");
  }

  // 1. 优先识别文本围栏格式 <<<WINDOW k: Lstart-Lend>>> ... <<<END WINDOW k>>>
  if (rawText.includes("<<<WINDOW")) {
    const openCount = (rawText.match(/<<<WINDOW\b/gu) || []).length;
    const closeCount = (rawText.match(/<<<END\s+WINDOW\b/gu) || []).length;
    if (openCount !== closeCount) {
      throw new Error(
        `Malformed <<<WINDOW>>> patch fences: found ${openCount} opening tag(s) vs ${closeCount} closing tag(s).`
      );
    }
    const fenceRe =
      /<<<WINDOW\s+(\d+)(?:\s*:\s*L?(\d+)(?:\s*-\s*L?(\d+))?)?\s*>>>([\s\S]*?)<<<END\s+WINDOW\s+(\d+)\s*>>>/gu;
    const matches = Array.from(rawText.matchAll(fenceRe));
    if (matches.length !== openCount || matches.length === 0) {
      throw new Error(
        "Malformed <<<WINDOW>>> patch block: ensure every <<<WINDOW k: Lstart-Lend>>> closes with matching <<<END WINDOW k>>>."
      );
    }
    return matches.map((m) => {
      const openIdx = Number(m[1]);
      const closeIdx = Number(m[5]);
      if (openIdx !== closeIdx) {
        throw new Error(
          `Mismatched window fence index: <<<WINDOW ${openIdx}>>> closed by <<<END WINDOW ${closeIdx}>>>.`
        );
      }
      const sLine = m[2] !== undefined ? Number(m[2]) : null;
      const eLine = m[3] !== undefined ? Number(m[3]) : sLine;
      return {
        windowIndex: openIdx,
        startLine: sLine,
        endLine: eLine,
        text: m[4],
      };
    });
  }

  // 2. JSON 字符串或 Markdown ```json 代码块包裹的 JSON 补丁
  const unfenced = rawText
    .replace(/^```(?:json)?\s*\r?\n/iu, "")
    .replace(/\r?\n```\s*$/u, "")
    .trim();
  if (unfenced.startsWith("{") || unfenced.startsWith("[")) {
    let parsed;
    try {
      parsed = JSON.parse(unfenced);
    } catch (err) {
      throw new Error(`Invalid JSON in green-lock patch input: ${err.message}`);
    }
    return parseGreenLockPatches(parsed);
  }

  throw new Error(
    'Unrecognized green-lock patch format: expected "<<<WINDOW k: Lstart-Lend>>>...<<<END WINDOW k>>>" blocks or JSON { "patches": [...] }.'
  );
}

// 扫描跨接缝前后各最多 3 段（共 6 段）的句式连击，捕获补丁与锁绿区拼接撞出的 AAAA 或 SSS 告警
function detectSeamCadenceCollisions(taggedParas) {
  const warnings = [];
  const seenKeys = new Set();

  for (let i = 0; i < taggedParas.length - 1; i += 1) {
    const left = taggedParas[i];
    const right = taggedParas[i + 1];
    if (left.origin === right.origin) continue;

    const seamType = left.origin === "locked" ? "leading" : "trailing";
    const winIdx = left.origin === "patch" ? left.windowIndex : right.windowIndex;
    const sliceStart = Math.max(0, i - 2);
    const sliceEnd = Math.min(taggedParas.length, i + 4);
    const seamSlice = taggedParas.slice(sliceStart, sliceEnd);
    const seq = seamSlice.map((p) => p.cadenceType).join("");

    let runStart = 0;
    while (runStart < seamSlice.length) {
      const cType = seamSlice[runStart].cadenceType;
      let runEnd = runStart;
      while (
        runEnd + 1 < seamSlice.length &&
        seamSlice[runEnd + 1].cadenceType === cType
      ) {
        runEnd += 1;
      }
      const streak = runEnd - runStart + 1;
      const runItems = seamSlice.slice(runStart, runEnd + 1);
      const crossesSeam =
        runItems.some((x) => x.origin === "locked") &&
        runItems.some((x) => x.origin === "patch");

      if (crossesSeam && ((cType === "A" && streak >= 4) || (cType === "S" && streak >= 3))) {
        const startLine = runItems[0].line;
        const endLine = runItems[runItems.length - 1].line;
        const dedupKey = `${cType}:${startLine}-${endLine}`;
        if (!seenKeys.has(dedupKey)) {
          seenKeys.add(dedupKey);
          const kind =
            cType === "A" ? "action_colon_seam_collision" : "sandwich_quote_seam_collision";
          warnings.push({
            windowIndex: winIdx,
            seam: seamType,
            kind,
            streak,
            sequence: seq,
            startLine,
            endLine,
            detail: `Window #${winIdx} ${seamType} seam collided into ${streak}x consecutive '${cType}' paragraphs across L${startLine}-L${endLine} (6-para seam sequence: ${seq}).`,
          });
        }
      }
      runStart = runEnd + 1;
    }
  }

  return warnings;
}

// 在内存中将窗口补丁无损回拼进原稿，物理保证全部锁死绿段与章标题 100% 字节级原样保留，并对缺窗/越界/省略词 Fail-Closed
export function applyGreenLockPatches(rawMarkdown, plan, patchInput, options = {}) {
  const raw = String(rawMarkdown ?? "");
  if (!raw.trim()) {
    throw new Error("Cannot apply green-lock patches to empty chapter markdown.");
  }
  const resolvedPlan =
    plan && typeof plan === "object" && Array.isArray(plan.targetWindows)
      ? plan
      : plan !== undefined && plan !== null
        ? planGreenLockRewrite(raw, plan, options)
        : null;
  if (!resolvedPlan || !Array.isArray(resolvedPlan.targetWindows)) {
    throw new Error("Valid green-lock plan (or external segments spec) is required for applyGreenLockPatches.");
  }

  const targetWindows = resolvedPlan.targetWindows;
  if (targetWindows.length === 0) {
    throw new Error(
      "Chapter is already all-green (0 target windows); refusing to apply unrequested patches."
    );
  }

  const parsedPatches = parseGreenLockPatches(patchInput);
  const lockedSet = new Set(resolvedPlan.lockedLines || []);
  const patchByWindowIdx = new Map();

  for (let i = 0; i < parsedPatches.length; i += 1) {
    const p = parsedPatches[i];
    let matchedWin = null;

    if (p.windowIndex !== null && Number.isFinite(p.windowIndex)) {
      matchedWin = targetWindows.find((tw) => tw.windowIndex === p.windowIndex) || null;
      if (!matchedWin) {
        throw new Error(
          `Patch #${i + 1} references unknown windowIndex ${p.windowIndex} (valid windows: 1..${targetWindows.length}).`
        );
      }
    } else if (p.startLine !== null && p.endLine !== null) {
      matchedWin =
        targetWindows.find(
          (tw) => tw.startLine === p.startLine && tw.endLine === p.endLine
        ) || null;
    }

    // 显式核查补丁声明的起止行号是否侵入锁死绿区或偏离目标窗口契约
    if (p.startLine !== null || p.endLine !== null) {
      const sLine = p.startLine;
      const eLine = p.endLine ?? p.startLine;
      if (
        !Number.isInteger(sLine) ||
        !Number.isInteger(eLine) ||
        sLine < 1 ||
        eLine < sLine
      ) {
        throw new Error(
          `Patch #${i + 1} has invalid line range L${p.startLine}-L${p.endLine}.`
        );
      }
      for (let ln = sLine; ln <= eLine; ln += 1) {
        if (lockedSet.has(ln)) {
          throw new Error(
            `Patch #${i + 1} line range L${sLine}-L${eLine} encroaches on byte-locked green line L${ln}.`
          );
        }
      }
      if (
        !matchedWin ||
        sLine !== matchedWin.startLine ||
        eLine !== matchedWin.endLine
      ) {
        const expectedDesc = matchedWin
          ? `expected L${matchedWin.startLine}-L${matchedWin.endLine} for window #${matchedWin.windowIndex}`
          : "does not match any target window";
        throw new Error(
          `Patch #${i + 1} line range L${sLine}-L${eLine} mismatches plan (${expectedDesc}).`
        );
      }
    }

    if (!matchedWin) {
      throw new Error(
        `Patch #${i + 1} must specify a valid windowIndex or matching startLine/endLine.`
      );
    }

    if (patchByWindowIdx.has(matchedWin.windowIndex)) {
      throw new Error(
        `Duplicate patch provided for target window #${matchedWin.windowIndex} (L${matchedWin.startLine}-L${matchedWin.endLine}).`
      );
    }

    const rawBody = String(p.text ?? "");
    if (rawBody.includes("<<<WINDOW") || rawBody.includes("<<<END WINDOW")) {
      throw new Error(
        `Nested or unclosed <<<WINDOW>>> marker inside patch for window #${matchedWin.windowIndex}.`
      );
    }
    const lazyMatch = RE_PATCH_LAZY_OMISSION.exec(rawBody);
    if (lazyMatch) {
      throw new Error(
        `Lazy omission placeholder "${lazyMatch[0]}" detected in patch for window #${matchedWin.windowIndex}; provide complete recast prose.`
      );
    }

    const cleanParas = rawBody
      .split(/\r?\n/u)
      .map((ln) => ln.trim())
      .filter(Boolean);
    if (cleanParas.length === 0 || countHanCharsLocal(cleanParas.join("\n")) === 0) {
      throw new Error(
        `Empty patch content for target window #${matchedWin.windowIndex} (L${matchedWin.startLine}-L${matchedWin.endLine}).`
      );
    }
    if (cleanParas.some((ln) => /^#{1,6}\s+/u.test(ln))) {
      throw new Error(
        `Patch for target window #${matchedWin.windowIndex} must not inject Markdown chapter headings.`
      );
    }

    patchByWindowIdx.set(matchedWin.windowIndex, {
      window: matchedWin,
      paragraphs: cleanParas,
    });
  }

  // Fail-Closed 完整性门禁：所有待重铸窗口必须 100% 到齐，缺一不可
  for (const tw of targetWindows) {
    if (!patchByWindowIdx.has(tw.windowIndex)) {
      throw new Error(
        `Missing patch for target window #${tw.windowIndex} (L${tw.startLine}-L${tw.endLine}).`
      );
    }
    for (let ln = tw.startLine; ln <= tw.endLine; ln += 1) {
      if (lockedSet.has(ln)) {
        throw new Error(
          `Internal plan invariant violation: target window #${tw.windowIndex} overlaps locked line L${ln}.`
        );
      }
    }
  }

  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  const hasTrailingNewline = /\r?\n$/u.test(raw);
  const rawLines = raw.split(/\r?\n/u);
  if (hasTrailingNewline && rawLines[rawLines.length - 1] === "") {
    rawLines.pop();
  }

  const sortedWindows = [...targetWindows].sort((a, b) => a.startLine - b.startLine);
  const outLines = [];
  const lineOriginMeta = [];
  let lineCursor = 1;

  for (const tw of sortedWindows) {
    while (lineCursor < tw.startLine && lineCursor <= rawLines.length) {
      outLines.push(rawLines[lineCursor - 1]);
      lineOriginMeta.push({ origin: "locked", windowIndex: null });
      lineCursor += 1;
    }
    const patchEntry = patchByWindowIdx.get(tw.windowIndex);
    patchEntry.paragraphs.forEach((pText, idx) => {
      if (idx > 0) {
        outLines.push("");
        lineOriginMeta.push({ origin: "patch_blank", windowIndex: tw.windowIndex });
      }
      outLines.push(pText);
      lineOriginMeta.push({ origin: "patch", windowIndex: tw.windowIndex });
    });
    lineCursor = tw.endLine + 1;
  }

  while (lineCursor <= rawLines.length) {
    outLines.push(rawLines[lineCursor - 1]);
    lineOriginMeta.push({ origin: "locked", windowIndex: null });
    lineCursor += 1;
  }

  const mergedMarkdown = outLines.join(eol) + (hasTrailingNewline ? eol : "");

  // 二次数学自证：使用差分守卫校验全部锁绿段落 100% 字节级未变异且未在连续绿块内插段
  const beforeRewriteParas = extractRewriteParagraphs(raw);
  const afterRewriteParas = extractRewriteParagraphs(mergedMarkdown);
  if (lockedSet.size > 0) {
    const lockVerify = checkLockedLinePreservation(
      beforeRewriteParas,
      afterRewriteParas,
      lockedSet
    );
    if (
      lockVerify.unmatchedSpec ||
      lockVerify.mutatedLines.length > 0 ||
      lockVerify.insertedBreakLines.length > 0
    ) {
      throw new Error(
        `Byte-lock invariant failed after patch splice at line(s): [${[...lockVerify.mutatedLines, ...lockVerify.insertedBreakLines].join(", ")}].`
      );
    }
  }

  // 构建回拼后带来源标记的正文自然段列表，检测接缝 6 段句式撞车
  const taggedParas = [];
  for (let i = 0; i < outLines.length; i += 1) {
    const trimmed = outLines[i].trim();
    if (!trimmed) continue;
    if (trimmed.startsWith("#") || /^(?:-{3,}|\*{3,}|_{3,})$/u.test(trimmed)) continue;
    const hanLen = countHanCharsLocal(trimmed);
    if (hanLen === 0) continue;
    const meta = lineOriginMeta[i] || { origin: "locked", windowIndex: null };
    taggedParas.push({
      line: i + 1,
      text: trimmed,
      hanLen,
      cadenceType: classifyParagraphCadence(trimmed),
      origin: meta.origin === "patch" ? "patch" : "locked",
      windowIndex: meta.windowIndex,
    });
  }

  const seamWarnings = detectSeamCadenceCollisions(taggedParas);
  const beforeHan = beforeRewriteParas.reduce((acc, p) => acc + p.hanLen, 0);
  const afterHan = afterRewriteParas.reduce((acc, p) => acc + p.hanLen, 0);

  return {
    mergedMarkdown,
    appliedWindowCount: targetWindows.length,
    lockedParagraphCount: resolvedPlan.lockedParagraphCount,
    beforeHan,
    afterHan,
    hanDelta: afterHan - beforeHan,
    seamWarnings,
  };
}

// 渲染双通道字节级锁绿规划（及可选补丁回拼摘要）为 Markdown
export function formatGreenLockMarkdown(plan) {
  const lines = [
    "# InkBone Byte-Level Green-Lock Plan",
    "",
    `- **Green Coverage**: \`${plan.greenCharPct}%\` (\`${plan.greenChars}/${plan.segmentTotalChars}\` chars < \`${plan.threshold}\`, steady lock < \`${plan.lockThreshold ?? plan.threshold}\`) | **Alignment Drift**: \`${Math.round(plan.charDriftRatio * 1000) / 10}%\` (\`${plan.projectionUsed}\`)`,
    `- **Byte-Locked Green Lines**: \`${plan.lockedLinesSpec || "(none)"}\` (\`${plan.lockedParagraphCount}/${plan.totalParagraphCount}\` paragraphs locked verbatim)`,
    `- **Editable Target Lines**: \`${plan.editableLinesSpec || "(none)"}\` (\`${plan.targetWindows.length}\` window(s) to recast${plan.absorbedLinesSpec ? `; absorbed shallow island: \`${plan.absorbedLinesSpec}\`` : ""})`,
    "",
    "## Segment-to-Line Mapping",
  ];

  for (const seg of plan.segments) {
    const badge =
      seg.status === "green"
        ? "LOCKED-GREEN"
        : seg.status === "absorbed"
          ? "ABSORBED-ISLAND"
          : "RECAST-TARGET";
    lines.push(
      `- **#${seg.order} [${badge}]** \`aigc=${seg.aigc}\` | \`${seg.chars}\` chars | \`L${seg.startLine}-L${seg.endLine}\`: ${seg.preview}`
    );
  }

  if (plan.patchApplied && plan.patchResult) {
    const pr = plan.patchResult;
    const deltaSign = pr.hanDelta > 0 ? `+${pr.hanDelta}` : `${pr.hanDelta}`;
    lines.push(
      "",
      "## Window Patch Splice Summary",
      `- **Applied Windows**: \`${pr.appliedWindowCount}\` | **Locked Paragraphs Preserved**: \`${pr.lockedParagraphCount}\` (100% byte-exact)`,
      `- **Han Length**: \`${pr.beforeHan} -> ${pr.afterHan}\` (\`${deltaSign} Han\`) | **Written To**: \`${plan.patchOutPath || "(in-memory)"}\``
    );
    if (pr.seamWarnings && pr.seamWarnings.length > 0) {
      lines.push("- **Seam Cadence Warnings**:");
      for (const sw of pr.seamWarnings) {
        lines.push(`  - \`[${sw.kind}]\` ${sw.detail}`);
      }
    } else {
      lines.push("- **Seam Cadence Check**: `CLEAN (0 cross-seam AAAA/SSS collisions)`");
    }
    return lines.join("\n");
  }

  lines.push("", plan.surgicalPrompt);
  return lines.join("\n");
}
