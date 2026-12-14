import { countHan, profileText } from "./profiler.mjs";
import { stripMarkdownEmphasis } from "./normalizer.mjs";
import { stripSpokenDialogue } from "./rule-engine.mjs";
import {
  resolveCadenceAnchorFromConfig,
  resolveSceneModeAnchorsFromConfig,
} from "./config-compiler.mjs";

const RE_HAN_GLOBAL = /\p{Script=Han}/gu;
const RE_QUOTE_SPANS =
  /\u201c([^\u201c\u201d]*)\u201d|"([^"\n]*)"|\u300c([^\u300c\u300d]*)\u300d/gu;
const RE_SENTENCE_SPLIT = /[\u3002\uff01\uff1f\uff1b!?;]+/u;
const RE_EXCLAMATION_GLOBAL = /[\uff01!]/gu;
const RE_BRACKET_META = /[\u3010\u3011]|\[(?:Beat|Scene|Stage|Note)\b/iu;
const DEFAULT_STYLE_DRIFT_WARNING =
  "Long chapter coreSummary (>90 Han chars) detected in ledger: never expand outline causal prose directly; switch mid/late beats (>2,000 chars) to kinetic_craft_combat or solo_suspense frame-skipping cadence.";

// 统计纯内存字符串中的有效汉字数量（零外部配置依赖）
function countLocalHan(text) {
  const m = String(text || "").match(RE_HAN_GLOBAL);
  return m ? m.length : 0;
}

// 对单个自然段做轻量口述节奏形态分类（N 纯叙述 / Q 零提示语对白 / S 居中三明治提示语 / A 单边动作对白）
function classifyAnchorParagraphMode(paragraph) {
  const trimmed = String(paragraph || "").trim();
  const spans = [];
  RE_QUOTE_SPANS.lastIndex = 0;
  let m;
  while ((m = RE_QUOTE_SPANS.exec(trimmed)) !== null) {
    const inner = m[1] ?? m[2] ?? m[3] ?? "";
    spans.push({
      start: m.index,
      end: m.index + m[0].length,
      han: countLocalHan(inner),
    });
  }
  if (spans.length === 0) {
    return { code: "N", quotedHan: 0, maxSingleQuoteHan: 0 };
  }
  const quotedHan = spans.reduce((acc, s) => acc + s.han, 0);
  const maxSingleQuoteHan = spans.reduce((acc, s) => Math.max(acc, s.han), 0);
  if (
    spans.length === 1 &&
    spans[0].start === 0 &&
    spans[0].end === trimmed.length
  ) {
    return { code: "Q", quotedHan, maxSingleQuoteHan };
  }
  if (spans.length >= 2) {
    const midGap = trimmed.slice(spans[0].end, spans[1].start).trim();
    if (countLocalHan(midGap) >= 1) {
      return { code: "S", quotedHan, maxSingleQuoteHan };
    }
  }
  return { code: "A", quotedHan, maxSingleQuoteHan };
}

// 计算窗口内分句汉字长度的变异系数（CV）与最短句字数，筛除句长匀速的说明书段落
function computeSentenceCadenceMetrics(windowText) {
  const parts = String(windowText || "")
    .split(RE_SENTENCE_SPLIT)
    .map((s) => countLocalHan(s))
    .filter((len) => len > 0);
  if (parts.length < 3) {
    return { count: parts.length, cv: 0, minLen: 0 };
  }
  const avg = parts.reduce((a, b) => a + b, 0) / parts.length;
  if (avg <= 0) return { count: parts.length, cv: 0, minLen: 0 };
  const variance =
    parts.reduce((acc, v) => acc + (v - avg) ** 2, 0) / parts.length;
  const cv = Math.sqrt(variance) / avg;
  const minLen = Math.min(...parts);
  return {
    count: parts.length,
    cv: Number(cv.toFixed(3)),
    minLen,
  };
}

// 从本书前文或已定稿好章中滑窗自动抽取零剧透、零长说明书引号、零静态墙的原书活体声纹锚点（Self-Anchor）
export function extractSelfAnchorsFromProse(
  proseTexts,
  lockedTerms = [],
  options = {}
) {
  const docs = Array.isArray(proseTexts)
    ? proseTexts.filter((t) => typeof t === "string" && t.trim())
    : typeof proseTexts === "string" && proseTexts.trim()
      ? [proseTexts]
      : [];
  if (docs.length === 0) return [];

  const minHan =
    Number.isFinite(Number(options.minHan)) && Number(options.minHan) >= 60
      ? Number(options.minHan)
      : 120;
  const maxHan =
    Number.isFinite(Number(options.maxHan)) && Number(options.maxHan) >= minHan
      ? Number(options.maxHan)
      : 240;
  const maxSingleQuoteHan =
    Number.isFinite(Number(options.maxSingleQuoteHan)) &&
    Number(options.maxSingleQuoteHan) > 0
      ? Number(options.maxSingleQuoteHan)
      : 65;
  const minSentenceCV =
    Number.isFinite(Number(options.minSentenceCV)) &&
    Number(options.minSentenceCV) >= 0
      ? Number(options.minSentenceCV)
      : 0.25;

  const blockedTerms = Array.from(
    new Set(
      (Array.isArray(lockedTerms) ? lockedTerms : [])
        .map((t) => String(t || "").trim())
        .filter(Boolean)
    )
  );

  const candidates = [];

  docs.forEach((docText, docIdx) => {
    const paragraphs = [];
    for (const rawLine of docText.split(/\r?\n/u)) {
      const trimmed = rawLine.trim();
      if (!trimmed) continue;
      if (trimmed.startsWith("#") || trimmed.startsWith("```")) continue;
      if (/^(?:---|\*\*\*|___)\s*$/u.test(trimmed)) continue;
      paragraphs.push(trimmed);
    }
    if (paragraphs.length < 3) return;

    const paraMeta = paragraphs.map((text) => {
      const han = countLocalHan(text);
      const openCurly = (text.match(/\u201c/gu) || []).length;
      const closeCurly = (text.match(/\u201d/gu) || []).length;
      const hasDirtyMarkup =
        text.includes("**") ||
        RE_BRACKET_META.test(text) ||
        openCurly !== closeCurly;
      const mode = classifyAnchorParagraphMode(text);
      return {
        text,
        han,
        hasDirtyMarkup,
        ...mode,
      };
    });

    for (let start = 0; start <= paraMeta.length - 3; start += 1) {
      for (const winLen of [3, 4]) {
        const end = start + winLen;
        if (end > paraMeta.length) continue;
        const slice = paraMeta.slice(start, end);
        if (slice.some((p) => p.hasDirtyMarkup || p.han < 4)) continue;

        const totalHan = slice.reduce((acc, p) => acc + p.han, 0);
        if (totalHan < minHan || totalHan > maxHan) continue;

        // 硬门槛 1：单轮引号不得 >= 65 汉字（拒收角色站桩说明书长独白）
        const peakQuoteHan = slice.reduce(
          (acc, p) => Math.max(acc, p.maxSingleQuoteHan),
          0
        );
        if (peakQuoteHan >= maxSingleQuoteHan) continue;

        // 硬门槛 2：拒绝连续 NNN 静态叙述墙、SSS 三明治墙或 AAAA 同构排比墙
        const cadencePattern = slice.map((p) => p.code).join("");
        if (
          cadencePattern.includes("NNN") ||
          cadencePattern.includes("SSS") ||
          cadencePattern.includes("AAAA")
        ) {
          continue;
        }

        const joinedSample = slice.map((p) => p.text).join("\n");

        // 硬门槛 3：严禁包含任何未解锁剧透词或已废弃旧专名
        if (blockedTerms.some((term) => joinedSample.includes(term))) {
          continue;
        }

        // 硬门槛 4：限制咆哮感叹号堆砌（整个微切片最多容忍 1 个感叹号）
        const exclamations = (joinedSample.match(RE_EXCLAMATION_GLOBAL) || []).length;
        if (exclamations > 1) continue;

        // 硬门槛 5：分句长度必须具备真实呼吸起伏
        const sentMetrics = computeSentenceCadenceMetrics(joinedSample);
        if (sentMetrics.count < 3 || sentMetrics.cv < minSentenceCV) continue;

        const quotedHan = slice.reduce((acc, p) => acc + p.quotedHan, 0);
        const quoteCharRatio = Number((quotedHan / totalHan).toFixed(3));
        const distinctCodes = new Set(slice.map((p) => p.code)).size;
        const lengthCenterBonus = 1 - Math.min(Math.abs(totalHan - 175) / 120, 1);
        const shortPunchBonus = sentMetrics.minLen <= 12 ? 0.25 : 0;
        const zeroExclBonus = exclamations === 0 ? 0.15 : 0;
        const score = Number(
          (
            sentMetrics.cv * 1.6 +
            distinctCodes * 0.35 +
            lengthCenterBonus * 0.4 +
            shortPunchBonus +
            zeroExclBonus
          ).toFixed(4)
        );

        candidates.push({
          docIdx,
          start,
          end,
          score,
          mode: quoteCharRatio >= 0.32 ? "dialogue_turn" : "kinetic_or_solo",
          hanChars: totalHan,
          quoteCharRatio,
          cadencePattern,
          sentenceLengthCV: sentMetrics.cv,
          sample: joinedSample,
        });
      }
    }
  });

  if (candidates.length === 0) return [];
  candidates.sort((a, b) => b.score - a.score);

  const overlaps = (a, b) =>
    a.docIdx === b.docIdx && Math.max(a.start, b.start) < Math.min(a.end, b.end);

  const dialoguePool = candidates.filter((c) => c.mode === "dialogue_turn");
  const kineticPool = candidates.filter((c) => c.mode === "kinetic_or_solo");

  // 在全部对白候选与动作/静场候选中寻找综合质量分最高的不重叠黄金组合
  let bestPair = null;
  let bestPairScore = -Infinity;
  for (const d of dialoguePool) {
    for (const k of kineticPool) {
      if (!overlaps(d, k)) {
        const pairScore = d.score + k.score;
        if (pairScore > bestPairScore) {
          bestPairScore = pairScore;
          bestPair = [d, k];
        }
        // kineticPool 已按 score 降序排列，当前 d 的最优不重叠 k 已找到
        break;
      }
    }
  }

  const picked = bestPair || [candidates[0]];

  return picked.map((item) => ({
    source: "self_book",
    mode: item.mode,
    hanChars: item.hanChars,
    quoteCharRatio: item.quoteCharRatio,
    cadencePattern: item.cadencePattern,
    sentenceLengthCV: item.sentenceLengthCV,
    sample: item.sample,
  }));
}

// 转义正则特殊字符以安全匹配角色名
function escapeRegExp(str) {
  return String(str || "").replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}

// 收集截至当前章已经阵亡或退场的角色清单（同时扫描活跃快照、分卷归档休眠快照与 deceasedCharacters 列表）
function collectInactiveCharacters(ledger, numChapter, inactiveStatuses) {
  const byName = new Map();
  const statusSet = inactiveStatuses || new Set(["deceased", "dead", "exited", "killed"]);

  const snapshotPools = [
    ledger?.characterSnapshots,
    ledger?.dormantCharacterSnapshots,
  ];
  for (const snaps of snapshotPools) {
    if (!snaps || typeof snaps !== "object" || Array.isArray(snaps)) continue;
    for (const [key, snap] of Object.entries(snaps)) {
      if (!snap || typeof snap !== "object") continue;
      const status = String(snap.status || "").toLowerCase();
      if (!statusSet.has(status)) continue;
      const afterChap =
        snap.absentAfterChapter ?? snap.deceasedChapter ?? snap.lastUpdatedChapter ?? null;
      if (afterChap != null && Number(afterChap) < numChapter) {
        const name = String(snap.name || key).trim();
        if (name) {
          byName.set(name, { name, status, afterChapter: Number(afterChap) });
        }
      }
    }
  }

  for (const item of ledger?.deceasedCharacters || []) {
    if (!item) continue;
    const name = typeof item === "string" ? item.trim() : String(item.name || "").trim();
    const afterChap = typeof item === "object" ? item.afterChapter ?? item.deceasedChapter : 0;
    if (name && (afterChap == null || Number(afterChap) < numChapter)) {
      byName.set(name, {
        name,
        status: (typeof item === "object" && item.status) || "deceased",
        afterChapter: afterChap != null ? Number(afterChap) : null,
      });
    }
  }

  return Array.from(byName.values());
}

// 检查已阵亡或退场角色是否在非回忆段落的叙述层中作为活跃动作/说话主体再次出场（防吃书诈尸）
export function checkDeceasedCharacterAppearances(
  chapterText,
  ledger,
  chapterNumber,
  customLingConfig = null
) {
  const numChapter = Number(chapterNumber);
  if (!chapterText || !ledger || !Number.isFinite(numChapter)) return [];
  const guard = customLingConfig?.compiledRegex?.characterStateGuard;
  const inactive = collectInactiveCharacters(ledger, numChapter, guard?.inactiveStatuses);
  if (inactive.length === 0) return [];

  const flashbackRe = guard?.flashbackRegex || null;
  const verbPattern = guard?.activeVerbPattern || "";
  const lines = String(chapterText).split(/\r?\n/u);
  const hits = [];

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) return;
    const { narration } = stripSpokenDialogue(trimmed, customLingConfig, " ");
    if (!narration || !narration.trim()) return;
    // 回忆、梦境、追忆、祭奠语境默认豁免，避免误杀合法回忆杀
    if (flashbackRe && flashbackRe.test(trimmed)) return;

    for (const char of inactive) {
      if (!narration.includes(char.name)) continue;
      const escaped = escapeRegExp(char.name);
      const activeRe = verbPattern
        ? new RegExp(`${escaped}[^\\n\\r。！？，,；;]{0,6}${verbPattern}`, "u")
        : new RegExp(`^\\s*${escaped}`, "u");
      const m = activeRe.exec(narration);
      if (m) {
        hits.push({
          line: idx + 1,
          character: char.name,
          status: char.status,
          afterChapter: char.afterChapter,
          matched: m[0].slice(0, 32),
        });
      }
    }
  });

  return hits;
}

// 提取文本中的连续汉字序列并生成固定长度的 N-gram 集合用于重演回声检测
function extractHanNgrams(text, ngramSize, hanGlobalRegex) {
  const hanMatches = text.match(hanGlobalRegex);
  if (!hanMatches || hanMatches.length < ngramSize) {
    return new Set();
  }
  const pureHan = hanMatches.join("");
  const ngrams = new Set();
  for (let i = 0; i <= pureHan.length - ngramSize; i += 1) {
    ngrams.add(pureHan.slice(i, i + ngramSize));
  }
  return ngrams;
}

// 过滤并编译双栏知识台账：在揭露章节之前隐藏里层真相，防止模型提前剧透
function compileKnowledgeEntries(knowledgeLedger, numChapter) {
  if (!Array.isArray(knowledgeLedger)) {
    return undefined;
  }
  return knowledgeLedger
    .filter(
      (entry) =>
        entry &&
        (entry.firstChapter == null || Number(entry.firstChapter) <= numChapter)
    )
    .map((entry) => {
      const isRevealed =
        entry.revealChapter != null &&
        numChapter >= Number(entry.revealChapter);
      const compiled = {
        entity: entry.entity || "",
        firstChapter: entry.firstChapter ?? null,
        readerKnown: entry.readerKnown || "",
        revealChapter: entry.revealChapter ?? null,
        revealed: isRevealed,
      };
      // 仅当当前章节到达或超过揭露章节时，才向写作端释放里层真相
      if (isRevealed && entry.fullTruth) {
        compiled.fullTruth = entry.fullTruth;
      }
      return compiled;
    });
}

// 收集当前章节仍处于锁定状态的禁泄底词（含本章 futureForbiddenTerms 与未到揭露章的 knowledgeLedger 禁止词）
function collectLockedForbiddenTerms(ledger, chapterSpec, numChapter) {
  const locked = new Set();
  for (const forbiddenTerm of chapterSpec?.futureForbiddenTerms || []) {
    if (forbiddenTerm) locked.add(forbiddenTerm);
  }
  for (const entry of ledger?.knowledgeLedger || []) {
    if (!entry) continue;
    const notRevealedYet =
      entry.revealChapter == null || numChapter < Number(entry.revealChapter);
    if (!notRevealedYet) continue;
    const forbiddenList = [
      ...(entry.revealForbiddenTerms || []),
      ...(entry.forbiddenTermsBeforeReveal || []),
    ];
    for (const forbiddenTerm of forbiddenList) {
      if (forbiddenTerm) locked.add(forbiddenTerm);
    }
  }
  return Array.from(locked).sort((a, b) => b.length - a.length);
}

// 在传递给写作端的只读后续细纲里脱敏仍处于锁定状态的剧透词
function redactLockedTerms(text, lockedTerms) {
  let out = String(text || "");
  if (!out || !lockedTerms || lockedTerms.length === 0) return out;
  for (const term of lockedTerms) {
    if (out.includes(term)) {
      out = out.split(term).join("[REDACTED]");
    }
  }
  return out;
}

// 从全书台账配置中提取指定章节的硬边界创作数据包（借鉴 Pagekin 上下文隔离机制）
export function compileBoundaryPacket(
  ledger,
  chapterNumber,
  previousChapterText = "",
  options = {}
) {
  const numChapter = Number(chapterNumber);
  const chapterSpec = (ledger.chapters || []).find(
    (ch) => ch.chapterNumber === numChapter
  );
  if (!chapterSpec) {
    throw new Error(
      `Chapter ${chapterNumber} not found in ledger "${ledger.projectTitle || "unnamed"}"`
    );
  }

  // 提取后续章节大纲作为只读预告围栏，并对未解锁秘密词做联动脱敏，防止侧路剧透
  const lockedTerms = collectLockedForbiddenTerms(ledger, chapterSpec, numChapter);
  const futureBlueprints = (ledger.chapters || [])
    .filter((ch) => ch.chapterNumber > numChapter)
    .sort((a, b) => a.chapterNumber - b.chapterNumber)
    .slice(0, 3)
    .map((ch) => ({
      chapterNumber: ch.chapterNumber,
      title: redactLockedTerms(ch.title, lockedTerms),
      coreSummary: redactLockedTerms(ch.coreSummary, lockedTerms),
    }));

  // 截取上一章末尾 600 字符作为只读起点状态边界（严禁在本章开篇重演回放）
  const trimmedPrev = previousChapterText.trim();
  const previousEndingBoundary =
    trimmedPrev.length > 600 ? trimmedPrev.slice(-600) : trimmedPrev;

  const packet = {
    projectTitle: ledger.projectTitle,
    protagonist: ledger.protagonist,
    immutableWorldRules: ledger.immutableWorldRules || [],
    chapterSpec,
    previousEndingBoundary,
    futureBlueprints,
  };

  // 若存在已完成分卷封账摘要（volumeSummaries），按当前章过滤并对未解锁剧透词做同源脱敏后附带给写作端
  if (Array.isArray(ledger.volumeSummaries) && ledger.volumeSummaries.length > 0) {
    const visibleVolumes = ledger.volumeSummaries
      .filter((v) => v && (v.fromChapter == null || Number(v.fromChapter) < numChapter))
      .map((v) => ({
        volumeNumber: v.volumeNumber,
        title: redactLockedTerms(v.title || "", lockedTerms),
        fromChapter: v.fromChapter,
        toChapter: v.toChapter,
        summary: redactLockedTerms(v.summary || "", lockedTerms),
      }));
    if (visibleVolumes.length > 0) {
      packet.volumeSummaries = visibleVolumes;
    }
  }

  // 可选透传双栏知识台账、角色阶段快照与伏笔台账（保持无这些字段时的向后兼容）
  const compiledKnowledge = compileKnowledgeEntries(
    ledger.knowledgeLedger,
    numChapter
  );
  if (compiledKnowledge !== undefined) {
    packet.knowledgeLedger = compiledKnowledge;
  }

  // 若指定本章出场角色（options.activeCharacters / chapterSpec.activeCharacters）或长篇休眠窗口（maxIdleChapters），按需裁剪角色快照
  if (ledger.characterSnapshots !== undefined) {
    const activeList = Array.isArray(options.activeCharacters)
      ? options.activeCharacters
      : Array.isArray(chapterSpec.activeCharacters)
        ? chapterSpec.activeCharacters
        : null;
    const maxIdleChapters =
      options.maxIdleChapters !== undefined && Number.isFinite(Number(options.maxIdleChapters))
        ? Number(options.maxIdleChapters)
        : ledger.packetMaxIdleChapters !== undefined &&
            Number.isFinite(Number(ledger.packetMaxIdleChapters))
          ? Number(ledger.packetMaxIdleChapters)
          : null;

    if (
      ledger.characterSnapshots &&
      typeof ledger.characterSnapshots === "object" &&
      !Array.isArray(ledger.characterSnapshots) &&
      ((activeList && activeList.length > 0) || (maxIdleChapters !== null && maxIdleChapters > 0))
    ) {
      const pName =
        typeof ledger.protagonist === "string"
          ? ledger.protagonist
          : ledger.protagonist?.name;
      const filteredSnapshots = {};
      let omitted = 0;

      if (activeList && activeList.length > 0) {
        const keepSet = new Set(activeList.filter(Boolean));
        if (pName) keepSet.add(pName);
        for (const [key, snap] of Object.entries(ledger.characterSnapshots)) {
          const snapName = snap?.name || key;
          if (keepSet.has(key) || keepSet.has(snapName)) {
            filteredSnapshots[key] = snap;
          } else {
            omitted += 1;
          }
        }
      } else {
        for (const [key, snap] of Object.entries(ledger.characterSnapshots)) {
          const snapName = snap?.name || key;
          const lastUpd =
            snap?.lastUpdatedChapter != null ? Number(snap.lastUpdatedChapter) : null;
          const isIdle =
            snapName !== pName &&
            key !== pName &&
            lastUpd !== null &&
            numChapter - lastUpd > maxIdleChapters;
          if (!isIdle) {
            filteredSnapshots[key] = snap;
          } else {
            omitted += 1;
          }
        }
      }
      packet.characterSnapshots = filteredSnapshots;
      if (omitted > 0) {
        packet.omittedCharacterSnapshotsCount = omitted;
      }
    } else {
      packet.characterSnapshots = ledger.characterSnapshots;
    }
  }

  // 透传截至本章已埋下的活跃伏笔（默认过滤已回收/放弃条目），并单列本章到期或超期未收伏笔提醒
  if (Array.isArray(ledger.foreshadowing)) {
    const includeClosed = Boolean(options.includeClosedForeshadowing);
    const overdueThreshold =
      Number.isFinite(Number(options.overdueThreshold)) && Number(options.overdueThreshold) > 0
        ? Number(options.overdueThreshold)
        : 20;
    const closedStatuses = new Set(["paid_off", "abandoned"]);
    const visibleForeshadowing = ledger.foreshadowing.filter((item) => {
      if (!item) return false;
      if (item.plantedChapter != null && Number(item.plantedChapter) > numChapter) {
        return false;
      }
      if (!includeClosed && closedStatuses.has(item.status)) {
        return false;
      }
      return true;
    });
    packet.foreshadowing = visibleForeshadowing;

    const dueForeshadowing = visibleForeshadowing.filter((item) => {
      if (closedStatuses.has(item.status)) return false;
      const target = item.targetChapter != null ? Number(item.targetChapter) : null;
      const planted = item.plantedChapter != null ? Number(item.plantedChapter) : null;
      return (
        (target !== null && target <= numChapter) ||
        (planted !== null && numChapter - planted >= overdueThreshold)
      );
    });
    if (dueForeshadowing.length > 0) {
      packet.dueForeshadowing = dueForeshadowing;
    }
  }

  // 若本章或前序历史章节的 coreSummary 超过 90 汉字，挂载防书面梗概扩写漂移提示
  const longSummaryChapters = (ledger.chapters || [])
    .filter(
      (ch) =>
        ch &&
        Number.isFinite(Number(ch.chapterNumber)) &&
        Number(ch.chapterNumber) <= numChapter &&
        countLocalHan(ch.coreSummary || "") > 90
    )
    .map((ch) => Number(ch.chapterNumber));
  if (longSummaryChapters.length > 0) {
    packet.styleDriftWarning = String(
      options.cadenceAnchorsConfig?.styleDriftWarningTemplate ||
        DEFAULT_STYLE_DRIFT_WARNING
    );
  }

  // 若启用 --with-anchor（options.withAnchor），附带题材主锚点、按幕 4 场景态微锚点与本书零剧透原书活体声纹（Self-Anchor）
  if (options.withAnchor) {
    if (options.cadenceAnchor && typeof options.cadenceAnchor === "object") {
      packet.cadenceAnchor = options.cadenceAnchor;
    } else if (
      options.cadenceAnchorsConfig &&
      typeof options.cadenceAnchorsConfig === "object"
    ) {
      const resolvedAnchor = resolveCadenceAnchorFromConfig(
        options.cadenceAnchorsConfig,
        options.genre || ledger.genre || null,
        options.subgenre || ledger.subgenre || null
      );
      if (resolvedAnchor) {
        packet.cadenceAnchor = resolvedAnchor;
      }
    }

    if (options.sceneModeAnchors && typeof options.sceneModeAnchors === "object") {
      packet.sceneModeAnchors = options.sceneModeAnchors;
    } else if (
      options.cadenceAnchorsConfig &&
      typeof options.cadenceAnchorsConfig === "object"
    ) {
      const resolvedSceneModes = resolveSceneModeAnchorsFromConfig(
        options.cadenceAnchorsConfig
      );
      if (resolvedSceneModes) {
        packet.sceneModeAnchors = resolvedSceneModes;
      }
    }

    const selfProsePool = [];
    if (Array.isArray(options.selfAnchorTexts)) {
      for (const txt of options.selfAnchorTexts) {
        if (typeof txt === "string" && txt.trim()) {
          selfProsePool.push(txt);
        }
      }
    } else if (
      typeof options.selfAnchorTexts === "string" &&
      options.selfAnchorTexts.trim()
    ) {
      selfProsePool.push(options.selfAnchorTexts);
    }
    if (trimmedPrev && countLocalHan(trimmedPrev) >= 300) {
      selfProsePool.push(trimmedPrev);
    }

    if (selfProsePool.length > 0) {
      const allBlockedTerms = [
        ...lockedTerms,
        ...(Array.isArray(ledger.deprecatedTerms) ? ledger.deprecatedTerms : []),
      ];
      const extractedSelf = extractSelfAnchorsFromProse(
        selfProsePool,
        allBlockedTerms
      );
      if (extractedSelf.length > 0) {
        packet.selfAnchors = extractedSelf;
      }
    }
  }

  return packet;
}

// 计算本章开篇 500 字与上一章结尾 500 字的 6-gram 重合率（防前情重演）
export function computeBoundaryEchoRatio(
  chapterText,
  previousChapterText = "",
  customLingConfig = null
) {
  if (!previousChapterText || previousChapterText.trim().length === 0) {
    return 0;
  }
  const cfg = customLingConfig;
  if (!cfg) {
    throw new Error("linguisticsConfig is required for computeBoundaryEchoRatio.");
  }
  const hanRegex = cfg.compiledRegex.hanCharGlobal;
  const prevTail = previousChapterText.trim().slice(-500);
  const currHead = String(chapterText || "").trim().slice(0, 500);
  const prevNgrams = extractHanNgrams(
    prevTail,
    cfg.thresholds.boundaryNgramSize,
    hanRegex
  );
  const currNgrams = extractHanNgrams(
    currHead,
    cfg.thresholds.boundaryNgramSize,
    hanRegex
  );
  if (currNgrams.size === 0 || prevNgrams.size === 0) {
    return 0;
  }
  let overlap = 0;
  for (const gram of currNgrams) {
    if (prevNgrams.has(gram)) overlap += 1;
  }
  return Number((overlap / currNgrams.size).toFixed(3));
}

// 对已完成章节执行硬边界、防剧透围栏与必达事实锚点的确定性代码校验
export function verifyChapterBoundaries(
  chapterText,
  ledger,
  chapterNumber,
  previousChapterText = "",
  customLingConfig = null
) {
  const cfg = customLingConfig;
  if (!cfg) {
    throw new Error("linguisticsConfig is required for verifyChapterBoundaries.");
  }
  const hanRegex = cfg.compiledRegex.hanCharGlobal;
  const chapterSpec = (ledger.chapters || []).find(
    (ch) => ch.chapterNumber === Number(chapterNumber)
  );

  if (!chapterSpec) {
    return {
      pass: false,
      error: `Missing chapter specification for chapter ${chapterNumber}`,
    };
  }

  // 1. 计算本章开篇 500 字与上一章结尾 500 字的 6-gram 重合率（防前情重演）
  const boundaryEchoRatio = computeBoundaryEchoRatio(
    chapterText,
    previousChapterText,
    cfg
  );

  // 剥离成对的 Markdown 加粗/斜体星号，避免 **锚点** 误报缺失或用 **剧透词** 绕过防剧透扫描
  const plainChapterText = stripMarkdownEmphasis(chapterText, [], cfg);

  // 2. 扫描是否违规提前出现后续章节才允许解锁的剧透词（防剧情抢跑）
  const numChapter = Number(chapterNumber);
  const spoilerHits = [];
  for (const term of collectLockedForbiddenTerms(ledger, chapterSpec, numChapter)) {
    if (chapterText.includes(term) || plainChapterText.includes(term)) {
      spoilerHits.push(term);
    }
  }

  // 3. 扫描本章是否遗漏了台账规定的必达事实锚点（兼容 requiredAnchors 与 mustInclude）
  const missingAnchors = [];
  const requiredList = Array.from(
    new Set([...(chapterSpec.requiredAnchors || []), ...(chapterSpec.mustInclude || [])].filter(Boolean))
  );
  for (const anchor of requiredList) {
    if (
      !chapterText.includes(anchor) &&
      !plainChapterText.includes(anchor)
    ) {
      missingAnchors.push(anchor);
    }
  }

  // 4. 扫描是否误用已废弃的旧人名或旧设定词（防历史残影吃书）
  const deprecatedHits = [];
  for (const legacyTerm of ledger.deprecatedTerms || []) {
    if (
      legacyTerm &&
      (chapterText.includes(legacyTerm) || plainChapterText.includes(legacyTerm))
    ) {
      deprecatedHits.push(legacyTerm);
    }
  }

  // 5. 扫描已阵亡或退场角色是否在非回忆段落中再次作为活跃主体行动/说话（warning 级防吃书提醒）
  const deceasedHits = checkDeceasedCharacterAppearances(
    plainChapterText,
    ledger,
    numChapter,
    cfg
  );

  // 6. 扫描已达 mustResolveByChapter 预定截止章的短线战术伏笔/道具是否在本章漏收（防悬空道具吃书）
  const unresolvedProps = checkUnresolvedTacticalProps(
    plainChapterText,
    ledger,
    numChapter
  );

  // 7. 扫描正文是否违反带 forbiddenPattern 的结构化世界观硬铁律（immutableWorldRules）
  const worldRuleHits = checkWorldRuleViolations(
    plainChapterText,
    ledger,
    numChapter
  );

  const totalHan = countHan(chapterText, hanRegex);

  return {
    chapterNumber: Number(chapterNumber),
    totalHan,
    boundaryEchoRatio,
    spoilerHits,
    missingAnchors,
    deprecatedHits,
    deceasedHits,
    unresolvedProps,
    worldRuleHits,
    pass:
      spoilerHits.length === 0 &&
      missingAnchors.length === 0 &&
      deprecatedHits.length === 0,
  };
}

// 检查在当前章必须结算回收的短线战术道具（mustResolveByChapter）是否已在正文兑现
export function checkUnresolvedTacticalProps(chapterText, ledger, chapterNumber) {
  const numChapter = Number(chapterNumber);
  if (!ledger || !Number.isFinite(numChapter)) return [];
  const closedStatuses = new Set(["paid_off", "abandoned", "resolved"]);
  const pool = [
    ...(Array.isArray(ledger.foreshadowing) ? ledger.foreshadowing : []),
    ...(Array.isArray(ledger.tacticalProps) ? ledger.tacticalProps : []),
  ];
  const text = String(chapterText || "");
  const unresolved = [];

  for (const item of pool) {
    if (!item || typeof item !== "object") continue;
    if (closedStatuses.has(String(item.status || "").toLowerCase())) continue;
    const resolveBy =
      item.mustResolveByChapter != null
        ? Number(item.mustResolveByChapter)
        : item.shortTerm && item.targetChapter != null
          ? Number(item.targetChapter)
          : null;
    if (resolveBy === null || !Number.isFinite(resolveBy)) continue;
    const planted = item.plantedChapter != null ? Number(item.plantedChapter) : 0;
    if (numChapter < planted || numChapter < resolveBy) continue;

    const anchor = String(item.anchorTerm || item.prop || item.clue || "").trim();
    if (!anchor) continue;
    if (!text.includes(anchor)) {
      unresolved.push({
        id: item.id || anchor,
        anchorTerm: anchor,
        plantedChapter: planted || null,
        mustResolveByChapter: resolveBy,
        clue: item.clue || anchor,
      });
    }
  }

  return unresolved;
}

// 检查正文是否违反 ledger.immutableWorldRules 中定义了 forbiddenPattern 的世界观硬铁律
export function checkWorldRuleViolations(chapterText, ledger, chapterNumber) {
  const numChapter = Number(chapterNumber);
  if (!chapterText || !ledger) return [];
  const rules = Array.isArray(ledger.immutableWorldRules)
    ? ledger.immutableWorldRules
    : [];
  const structuredRules = rules.filter(
    (r) => r && typeof r === "object" && typeof r.forbiddenPattern === "string" && r.forbiddenPattern.trim()
  );
  if (structuredRules.length === 0) return [];

  const lines = String(chapterText).split(/\r?\n/u);
  const hits = [];

  for (const ruleObj of structuredRules) {
    if (Array.isArray(ruleObj.activeChapters) && ruleObj.activeChapters.length >= 2 && Number.isFinite(numChapter)) {
      const minCh = Number(ruleObj.activeChapters[0]);
      const maxCh = Number(ruleObj.activeChapters[1]);
      if (numChapter < minCh || numChapter > maxCh) continue;
    }
    const re = new RegExp(ruleObj.forbiddenPattern, "gu");
    const exemptTerms = Array.isArray(ruleObj.exemptTerms)
      ? ruleObj.exemptTerms.filter(Boolean)
      : [];

    lines.forEach((rawLine, idx) => {
      const trimmed = rawLine.trim();
      if (!trimmed || trimmed.startsWith("#")) return;
      if (exemptTerms.some((term) => trimmed.includes(term))) return;
      re.lastIndex = 0;
      const m = re.exec(trimmed);
      if (m) {
        hits.push({
          line: idx + 1,
          id: ruleObj.id || "world_rule_guard",
          rule: String(ruleObj.rule || ruleObj.text || ruleObj.id || ""),
          matched: m[0],
        });
      }
    });
  }

  return hits;
}
