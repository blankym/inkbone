// 纯内存局部改稿“防误删锚点、防偷懒省略、防越界重写”差分守卫（零文件系统依赖、严格零汉字字面量）

const RE_HAN_GLOBAL = /\p{Script=Han}/gu;
const RE_QUOTE_SPAN = /\u201c[^\u201d\r\n]*\u201d|\u300c[^\u300d\r\n]*\u300d|\u300e[^\u300f\r\n]*\u300f/gu;
// 拦截大模型改稿偷懒占位符：保持原文不变 / 其余同上 / 其余同原文 / 其余同原稿 / 以下省略 / 此处省略 / 中间段落略
const RE_LAZY_OMISSION =
  /\u4fdd\u6301\u539f\u6587\u4e0d\u53d8|\u5176\u4f59\u540c(?:\u4e0a|\u539f\u6587|\u539f\u7a3f)|\u4ee5\u4e0b\u7701\u7565|\u6b64\u5904\u7701\u7565|\u4e2d\u95f4\u6bb5\u843d\u7565|\u539f\u6587\u672a\u6539\u52a8\u90e8\u5206\u7565/gu;

const CLOSED_STATUSES = new Set(["paid_off", "abandoned", "resolved"]);

function countHan(text) {
  const m = String(text || "").match(RE_HAN_GLOBAL);
  return m ? m.length : 0;
}

function countQuotes(text) {
  const m = String(text || "").match(RE_QUOTE_SPAN);
  return m ? m.length : 0;
}

function stripEmphasisAndSpaces(text) {
  return String(text || "")
    .replace(/\*{1,3}([^*\r\n]+)\*{1,3}/gu, "$1")
    .replace(/[\s\u3000]+/gu, "");
}

// 解析目标行号列表：支持 "3,7,12-15"、数字数组、surgeryTargets 数组或完整 audit 报告对象
export function parseTargetLinesSpec(input) {
  if (input === undefined || input === null) {
    return { provided: false, lines: [] };
  }
  const set = new Set();

  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) return { provided: true, lines: [] };
    for (const part of trimmed.split(/[,;\s]+/u)) {
      const tok = part.trim();
      if (!tok) continue;
      const range = tok.match(/^(\d+)\s*-\s*(\d+)$/u);
      if (range) {
        const lo = Math.min(Number(range[1]), Number(range[2]));
        const hi = Math.max(Number(range[1]), Number(range[2]));
        for (let n = lo; n <= hi; n += 1) {
          if (n >= 1) set.add(n);
        }
      } else if (/^\d+$/u.test(tok)) {
        const n = Number(tok);
        if (n >= 1) set.add(n);
      }
    }
    return { provided: true, lines: Array.from(set).sort((a, b) => a - b) };
  }

  if (Array.isArray(input)) {
    for (const item of input) {
      if (typeof item === "number" && Number.isFinite(item) && item >= 1) {
        set.add(Math.floor(item));
      } else if (
        Array.isArray(item) &&
        item.length >= 2 &&
        Number.isFinite(Number(item[0])) &&
        Number.isFinite(Number(item[1]))
      ) {
        const lo = Math.max(1, Math.floor(Math.min(Number(item[0]), Number(item[1]))));
        const hi = Math.max(1, Math.floor(Math.max(Number(item[0]), Number(item[1]))));
        for (let n = lo; n <= hi; n += 1) {
          set.add(n);
        }
      } else if (item && typeof item === "object") {
        if (
          Number.isFinite(Number(item.startLine)) &&
          Number.isFinite(Number(item.endLine))
        ) {
          const lo = Math.max(
            1,
            Math.floor(Math.min(Number(item.startLine), Number(item.endLine)))
          );
          const hi = Math.max(
            1,
            Math.floor(Math.max(Number(item.startLine), Number(item.endLine)))
          );
          for (let n = lo; n <= hi; n += 1) {
            set.add(n);
          }
        } else if (Number.isFinite(Number(item.line))) {
          const n = Math.floor(Number(item.line));
          if (n >= 1) set.add(n);
        }
      }
    }
    return { provided: true, lines: Array.from(set).sort((a, b) => a - b) };
  }

  if (typeof input === "object") {
    if (Array.isArray(input.surgeryTargets)) {
      return parseTargetLinesSpec(input.surgeryTargets);
    }
    if (Array.isArray(input.targetLines)) {
      return parseTargetLinesSpec(input.targetLines);
    }
  }

  return { provided: false, lines: [] };
}

// 将升序行号列表压缩为紧凑区间字符串（例如 [3,4,5,10,12,13] -> "3-5,10,12-13"）
export function formatLineRangesSpec(lines) {
  const sorted = Array.from(
    new Set(
      (lines || [])
        .map((n) => Math.floor(Number(n)))
        .filter((n) => Number.isFinite(n) && n >= 1)
    )
  ).sort((a, b) => a - b);
  if (sorted.length === 0) return "";
  const ranges = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i] === prev + 1) {
      prev = sorted[i];
    } else {
      ranges.push(start === prev ? `${start}` : `${start}-${prev}`);
      start = sorted[i];
      prev = sorted[i];
    }
  }
  ranges.push(start === prev ? `${start}` : `${start}-${prev}`);
  return ranges.join(",");
}

// 字节级锁绿校验：验证所有被锁定的绿区自然段在改后正文中按序逐字完整保留，且连续锁绿块内部未被插段破坏
export function checkLockedLinePreservation(beforeParas, afterParas, lockedLineSet) {
  if (!lockedLineSet || lockedLineSet.size === 0) {
    return {
      lockedParagraphCount: 0,
      preservedCount: 0,
      mutatedLines: [],
      insertedBreakLines: [],
      unmatchedSpec: false,
    };
  }
  const lockedParas = beforeParas.filter((p) => lockedLineSet.has(p.line));
  if (lockedParas.length === 0) {
    return {
      lockedParagraphCount: 0,
      preservedCount: 0,
      mutatedLines: Array.from(lockedLineSet).sort((a, b) => a - b),
      insertedBreakLines: [],
      unmatchedSpec: true,
    };
  }

  const mutatedLines = [];
  const insertedBreakLines = [];
  let searchFrom = 0;
  let prevBeforeIdx = -2;
  let prevAfterIdx = -2;
  let preservedCount = 0;

  for (const lp of lockedParas) {
    let foundIdx = -1;
    for (let j = searchFrom; j < afterParas.length; j += 1) {
      if (afterParas[j].text === lp.text) {
        foundIdx = j;
        break;
      }
    }
    if (foundIdx === -1) {
      mutatedLines.push(lp.line);
      prevBeforeIdx = -2;
      prevAfterIdx = -2;
      continue;
    }
    // 若两个被锁段落在原稿中原本相邻（中间无未锁定段），改后也不允许在两者之间插入新段落切碎绿区窗口
    if (prevBeforeIdx + 1 === lp.paraIndex && foundIdx !== prevAfterIdx + 1) {
      insertedBreakLines.push(lp.line);
    } else {
      preservedCount += 1;
    }
    prevBeforeIdx = lp.paraIndex;
    prevAfterIdx = foundIdx;
    searchFrom = foundIdx + 1;
  }

  return {
    lockedParagraphCount: lockedParas.length,
    preservedCount,
    mutatedLines,
    insertedBreakLines,
    unmatchedSpec: false,
  };
}

// 提取正文中带原始行号的有效段落（跳过空行、章标题与纯分隔线）
export function extractRewriteParagraphs(rawContent) {
  const lines = String(rawContent || "").split(/\r?\n/u);
  const paras = [];
  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    if (trimmed.startsWith("#") || /^(?:-{3,}|\*{3,}|_{3,})$/u.test(trimmed)) continue;
    const norm = stripEmphasisAndSpaces(trimmed);
    const hanLen = countHan(norm);
    if (hanLen === 0) continue;
    paras.push({
      paraIndex: paras.length,
      line: i + 1,
      text: trimmed,
      norm,
      hanLen,
    });
  }
  return paras;
}

// 计算两段归一化文本的双字 Bigram Jaccard 相似度（容忍仅清洗标点或星号的轻改）
function computeBigramSimilarity(normA, normB) {
  if (normA === normB) return 1;
  if (!normA || !normB) return 0;
  if (normA.length < 4 || normB.length < 4) {
    return normA === normB ? 1 : 0;
  }
  const setA = new Set();
  for (let i = 0; i < normA.length - 1; i += 1) {
    setA.add(normA.slice(i, i + 2));
  }
  const setB = new Set();
  for (let i = 0; i < normB.length - 1; i += 1) {
    setB.add(normB.slice(i, i + 2));
  }
  let inter = 0;
  for (const bg of setA) {
    if (setB.has(bg)) inter += 1;
  }
  const union = setA.size + setB.size - inter;
  return union > 0 ? inter / union : 0;
}

// 使用动态规划 LCS 对齐改前与改后段落，返回仍保持一致的原稿段落索引集合
function alignUnchangedBeforeParagraphs(beforeParas, afterParas, similarityFloor = 0.92) {
  const m = beforeParas.length;
  const n = afterParas.length;
  if (m === 0 || n === 0) return new Set();

  // 段落极多时优先用哈希精确快筛，常规单章（<300 段）跑完整相似度 DP
  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  const matchMatrix = Array.from({ length: m }, () => new Uint8Array(n));

  for (let i = 0; i < m; i += 1) {
    const a = beforeParas[i].norm;
    for (let j = 0; j < n; j += 1) {
      const b = afterParas[j].norm;
      if (a === b || computeBigramSimilarity(a, b) >= similarityFloor) {
        matchMatrix[i][j] = 1;
      }
    }
  }

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (matchMatrix[i][j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const unchangedBeforeIdx = new Set();
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (matchMatrix[i][j]) {
      unchangedBeforeIdx.add(i);
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }
  return unchangedBeforeIdx;
}

// 从台账与显式参数收集本章不可在改稿中丢失的关键锚点词与短线伏笔道具
function collectProtectedAnchors(beforeClean, options = {}) {
  const ledger = options.ledger || null;
  const chapterNumber =
    options.chapterNumber != null && Number.isFinite(Number(options.chapterNumber))
      ? Number(options.chapterNumber)
      : null;

  const mandatoryAnchors = new Set();
  const preservedFromBefore = new Set();

  for (const term of options.requiredAnchors || []) {
    const clean = stripEmphasisAndSpaces(term);
    if (clean) mandatoryAnchors.add(String(term).trim());
  }

  if (ledger && chapterNumber !== null && Array.isArray(ledger.chapters)) {
    const spec = ledger.chapters.find((c) => Number(c?.chapterNumber) === chapterNumber);
    if (spec) {
      for (const term of [...(spec.requiredAnchors || []), ...(spec.mustInclude || [])]) {
        if (term && String(term).trim()) {
          mandatoryAnchors.add(String(term).trim());
        }
      }
    }
  }

  // 原稿已出现的活跃伏笔锚点与战术道具，改稿后绝不允许被模型顺手删丢
  if (ledger) {
    const propPool = [
      ...(Array.isArray(ledger.foreshadowing) ? ledger.foreshadowing : []),
      ...(Array.isArray(ledger.tacticalProps) ? ledger.tacticalProps : []),
    ];
    for (const item of propPool) {
      if (!item || typeof item !== "object") continue;
      if (CLOSED_STATUSES.has(String(item.status || "").toLowerCase())) continue;
      const rawAnchor = String(item.anchorTerm || item.prop || "").trim();
      if (!rawAnchor) continue;
      const cleanAnchor = stripEmphasisAndSpaces(rawAnchor);
      if (cleanAnchor && beforeClean.includes(cleanAnchor)) {
        preservedFromBefore.add(rawAnchor);
      }
    }
  }

  return {
    mandatoryAnchors: Array.from(mandatoryAnchors),
    preservedFromBefore: Array.from(preservedFromBefore),
  };
}

// 核验局部改稿前后文本：抓偷懒省略词、必达锚点/伏笔误删、出场角色蒸发、字数坍缩与非目标段落越界重写
export function verifyTargetedRewrite(beforeText, afterText, options = {}) {
  const beforeRaw = String(beforeText ?? "");
  const afterRaw = String(afterText ?? "");
  const beforeParas = extractRewriteParagraphs(beforeRaw);
  const afterParas = extractRewriteParagraphs(afterRaw);

  const beforeHan = beforeParas.reduce((a, p) => a + p.hanLen, 0);
  const afterHan = afterParas.reduce((a, p) => a + p.hanLen, 0);
  const hanDelta = afterHan - beforeHan;
  const hanChangeRatio =
    beforeHan > 0 ? Number((hanDelta / beforeHan).toFixed(4)) : 0;

  const beforeClean = stripEmphasisAndSpaces(beforeRaw);
  const afterClean = stripEmphasisAndSpaces(afterRaw);

  const targetSpec =
    options.targetLines !== undefined
      ? parseTargetLinesSpec(options.targetLines)
      : options.auditReport !== undefined
        ? parseTargetLinesSpec(options.auditReport)
        : { provided: false, lines: [] };
  const lockedSpec =
    options.lockedLines !== undefined
      ? parseTargetLinesSpec(options.lockedLines)
      : { provided: false, lines: [] };
  const lockedLineSet = new Set(lockedSpec.lines);
  const lockedParaIndexSet = new Set(
    beforeParas.filter((p) => lockedLineSet.has(p.line)).map((p) => p.paraIndex)
  );

  const contextRadius =
    options.contextRadius !== undefined && Number.isFinite(Number(options.contextRadius))
      ? Math.max(0, Math.floor(Number(options.contextRadius)))
      : 2;
  const maxCollateralRatio =
    options.maxCollateralRatio !== undefined && Number.isFinite(Number(options.maxCollateralRatio))
      ? Number(options.maxCollateralRatio)
      : 0.06;
  const maxCollateralCount =
    options.maxCollateralCount !== undefined && Number.isFinite(Number(options.maxCollateralCount))
      ? Math.max(1, Math.floor(Number(options.maxCollateralCount)))
      : 2;

  const issues = [];

  // 0. 字节级锁绿区间完整性硬校验（blocking error：任何单字、标点、拆并段或块内插段均直接阻断）
  let lockedCheck = {
    lockedParagraphCount: 0,
    preservedCount: 0,
    mutatedLines: [],
    insertedBreakLines: [],
    unmatchedSpec: false,
  };
  if (lockedSpec.provided && lockedSpec.lines.length > 0) {
    lockedCheck = checkLockedLinePreservation(beforeParas, afterParas, lockedLineSet);
    if (lockedCheck.unmatchedSpec) {
      issues.push({
        code: "LOCKED_GREEN_SPAN_MUTATED",
        severity: "error",
        mutatedLines: lockedCheck.mutatedLines,
        detail: `Locked green line range (${formatLineRangesSpec(lockedSpec.lines)}) matched 0 content paragraphs in original chapter; check line numbers.`,
      });
    } else if (
      lockedCheck.mutatedLines.length > 0 ||
      lockedCheck.insertedBreakLines.length > 0
    ) {
      const broken = Array.from(
        new Set([...lockedCheck.mutatedLines, ...lockedCheck.insertedBreakLines])
      ).sort((a, b) => a - b);
      issues.push({
        code: "LOCKED_GREEN_SPAN_MUTATED",
        severity: "error",
        line: broken[0],
        mutatedLines: broken,
        detail: `Byte-locked green paragraph(s) were altered, split/merged, or interrupted at original line(s): [${formatLineRangesSpec(broken)}] (${lockedCheck.preservedCount}/${lockedCheck.lockedParagraphCount} preserved verbatim)`,
      });
    }
  }

  // 1. 拦截大模型偷懒省略占位符（blocking error）
  const afterLines = afterRaw.split(/\r?\n/u);
  afterLines.forEach((line, idx) => {
    RE_LAZY_OMISSION.lastIndex = 0;
    const m = RE_LAZY_OMISSION.exec(line);
    if (m) {
      issues.push({
        code: "LAZY_OMISSION_PLACEHOLDER",
        severity: "error",
        line: idx + 1,
        matched: m[0],
        detail: `Rewrite output contains lazy omission placeholder "${m[0]}" at L${idx + 1}`,
      });
    }
  });

  // 2. 拦截关键锚点与原稿已有伏笔道具丢失（blocking error）
  const { mandatoryAnchors, preservedFromBefore } = collectProtectedAnchors(
    beforeClean,
    options
  );
  const lostAnchors = [];
  for (const anchor of new Set([...mandatoryAnchors, ...preservedFromBefore])) {
    const cleanAnchor = stripEmphasisAndSpaces(anchor);
    if (cleanAnchor && !afterClean.includes(cleanAnchor)) {
      lostAnchors.push(anchor);
    }
  }
  if (lostAnchors.length > 0) {
    issues.push({
      code: "ANCHOR_TERM_LOST",
      severity: "error",
      lostAnchors,
      detail: `Protected plot/foreshadowing anchor(s) missing after rewrite: [${lostAnchors.join(", ")}]`,
    });
  }

  // 3. 检查原稿已出场角色是否在改稿后整个人消失（warning）
  const ledger = options.ledger || null;
  const droppedCharacters = [];
  if (ledger) {
    const pName =
      typeof ledger.protagonist === "string"
        ? ledger.protagonist.trim()
        : String(ledger.protagonist?.name || "").trim();
    const roster = Array.from(
      new Set([...(Array.isArray(ledger.characterNames) ? ledger.characterNames : []), pName].filter(Boolean))
    );
    for (const name of roster) {
      const cleanName = stripEmphasisAndSpaces(name);
      if (cleanName && beforeClean.includes(cleanName) && !afterClean.includes(cleanName)) {
        droppedCharacters.push(name);
      }
    }
    if (droppedCharacters.length > 0) {
      issues.push({
        code: "ACTIVE_CHARACTER_DROPPED",
        severity: "warning",
        droppedCharacters,
        detail: `Character(s) present before rewrite vanished completely: [${droppedCharacters.join(", ")}]`,
      });
    }
  }

  // 4. 检查字数断崖式坍缩或失控膨胀
  if (beforeHan >= 300) {
    if (hanChangeRatio <= -0.25) {
      issues.push({
        code: "WORD_COUNT_COLLAPSE",
        severity: "error",
        beforeHan,
        afterHan,
        hanChangeRatio,
        detail: `Chapter length collapsed by ${Math.abs(Math.round(hanChangeRatio * 100))}% (${beforeHan} -> ${afterHan} Han)`,
      });
    } else if (hanChangeRatio <= -0.15 || hanChangeRatio >= 0.35) {
      issues.push({
        code: "WORD_COUNT_DRIFT_WARNING",
        severity: "warning",
        beforeHan,
        afterHan,
        hanChangeRatio,
        detail: `Chapter length shifted by ${Math.round(hanChangeRatio * 100)}% (${beforeHan} -> ${afterHan} Han)`,
      });
    }
  }

  // 5. 检查台词轮次是否被过度删成哑剧白描
  const beforeQuotes = countQuotes(beforeRaw);
  const afterQuotes = countQuotes(afterRaw);
  if (beforeQuotes >= 5 && afterQuotes < Math.ceil(beforeQuotes * 0.55)) {
    issues.push({
      code: "DIALOGUE_TURNS_GUTTED",
      severity: "warning",
      beforeQuotes,
      afterQuotes,
      detail: `Spoken quote spans dropped sharply from ${beforeQuotes} to ${afterQuotes}`,
    });
  }

  // 6. 段落级 LCS 对齐与非目标邻域越界修改审计
  const unchangedBeforeSet = alignUnchangedBeforeParagraphs(beforeParas, afterParas);
  const changedBeforeParas = beforeParas.filter((p) => !unchangedBeforeSet.has(p.paraIndex));

  let collateralParas = [];
  let nonTargetCount = 0;
  let collateralRatio = 0;

  if (targetSpec.provided) {
    if (targetSpec.lines.length === 0) {
      // 显式传入空手术单（0 处待改行）却擅自篡改了正文，按显式契约 fail-closed 判 error
      if (changedBeforeParas.length > 0 || afterParas.length !== beforeParas.length) {
        issues.push({
          code: "UNREQUESTED_REWRITE_ON_CLEAN_CHAPTER",
          severity: "error",
          changedLines: changedBeforeParas.map((p) => p.line),
          detail: `Target line list was explicitly empty, but ${Math.max(changedBeforeParas.length, Math.abs(afterParas.length - beforeParas.length))} paragraph(s) were altered`,
        });
      }
    } else {
      const targetSet = new Set(targetSpec.lines);
      // 识别直接命中行及其相邻上下各 1 个自然段作为合法手术窗口（绝不跨入已锁死的绿区段落）
      const directParaIndices = new Set();
      for (const p of beforeParas) {
        if (lockedParaIndexSet.has(p.paraIndex)) continue;
        for (const tLine of targetSet) {
          if (Math.abs(p.line - tLine) <= contextRadius) {
            directParaIndices.add(p.paraIndex);
          }
        }
      }
      const allowedParaIndices = new Set(directParaIndices);
      for (const idx of directParaIndices) {
        if (idx - 1 >= 0 && !lockedParaIndexSet.has(idx - 1)) {
          allowedParaIndices.add(idx - 1);
        }
        if (idx + 1 < beforeParas.length && !lockedParaIndexSet.has(idx + 1)) {
          allowedParaIndices.add(idx + 1);
        }
      }

      const outOfScopeParas = beforeParas.filter((p) => !allowedParaIndices.has(p.paraIndex));
      nonTargetCount = outOfScopeParas.length;
      collateralParas = outOfScopeParas.filter((p) => !unchangedBeforeSet.has(p.paraIndex));
      collateralRatio =
        nonTargetCount > 0
          ? Number((collateralParas.length / nonTargetCount).toFixed(4))
          : 0;

      if (
        (collateralParas.length >= 2 && collateralRatio > maxCollateralRatio) ||
        collateralParas.length > maxCollateralCount
      ) {
        const severeOverreach = collateralRatio >= 0.45 || Boolean(options.strict);
        issues.push({
          code: "COLLATERAL_LINE_REWRITE",
          severity: severeOverreach ? "error" : "warning",
          collateralCount: collateralParas.length,
          nonTargetCount,
          collateralRatio,
          collateralLines: collateralParas.map((p) => p.line),
          detail: `${collateralParas.length}/${nonTargetCount} (${Math.round(collateralRatio * 100)}%) untouched out-of-scope paragraphs were rewritten or deleted (lines: ${collateralParas.slice(0, 8).map((p) => p.line).join(", ")})`,
        });
      }
    }
  }

  const errorCount = issues.filter((i) => i.severity === "error").length;
  const warningCount = issues.filter((i) => i.severity === "warning").length;
  const strict = Boolean(options.strict);
  const pass = strict ? issues.length === 0 : errorCount === 0;

  return {
    pass,
    mode: strict ? "strict" : "default",
    summary: {
      error: errorCount,
      warning: warningCount,
    },
    metrics: {
      beforeHan,
      afterHan,
      hanDelta,
      hanChangeRatio,
      beforeParagraphs: beforeParas.length,
      afterParagraphs: afterParas.length,
      changedParagraphCount: changedBeforeParas.length,
      beforeQuotes,
      afterQuotes,
      targetLineCount: targetSpec.lines.length,
      lockedParagraphCount: lockedCheck.lockedParagraphCount,
      lockedPreservedCount: lockedCheck.preservedCount,
      collateralCount: collateralParas.length,
      nonTargetCount,
      collateralRatio,
    },
    changedLines: changedBeforeParas.map((p) => p.line),
    collateralLines: collateralParas.map((p) => p.line),
    mutatedLockedLines: Array.from(
      new Set([...lockedCheck.mutatedLines, ...lockedCheck.insertedBreakLines])
    ).sort((a, b) => a - b),
    lostAnchors,
    droppedCharacters,
    issues,
  };
}
