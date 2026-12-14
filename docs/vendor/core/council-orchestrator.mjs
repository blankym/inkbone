// 纯内存五路独立盲审会诊编排与原文引文去重合单引擎（零文件系统依赖、严格注释外零汉字字面量）
import { validateEvidenceReview } from "./evidence-validator.mjs";
import { formatLineRangesSpec } from "./rewrite-guard.mjs";
import { splitGenreSubgenreSpec } from "./config-compiler.mjs";

export const COUNCIL_ROLE_IDS = [
  "veteran_bookworm",
  "era_craft_factchecker",
  "mother_tongue_editor",
  "buyout_signing_chief",
  "cold_first_reader",
];

const DEFAULT_FALLBACK_ROLES = [
  {
    id: "veteran_bookworm",
    title: "Veteran Web-Fiction Bookworm",
    persona: "Strict long-time reader hunting plot holes, logic suicide, and ledger padding.",
    focusCategories: [
      "character_logic_suicide",
      "decision_logic",
      "causal_motivation",
      "reader_disbelief",
      "reader_drop",
      "reader_filler_skim",
    ],
    checklist: [
      "Did the protagonist destroy critical leverage or act against survival logic?",
      "Are antagonists handing over openings without self-interest?",
      "Are there repetitive accounting/recap paragraphs stalling scene progression?",
    ],
  },
  {
    id: "era_craft_factchecker",
    title: "Period & Craft Fact-Checker",
    persona: "Domain specialist checking period accuracy, craft operations, and spatial continuity.",
    focusCategories: [
      "reader_register_clash",
      "tool_causality_mismatch",
      "physics_geometry_contradiction",
      "plot_continuity",
      "character_state",
    ],
    checklist: [
      "Are any documents, prices, titles, or technologies anachronistic?",
      "Do tool/craft actions match real trade mechanics rather than outsider guesswork?",
      "Are room geometry, sightlines, and timestamps internally consistent?",
    ],
  },
  {
    id: "mother_tongue_editor",
    title: "Mother-Tongue Oral Storyteller Editor",
    persona: "Line editor eliminating solo opening dumps, bureaucratic dialogue, and camera prop parades.",
    focusCategories: [
      "ai_solo_backstory_dump",
      "ai_bureaucratic_speech_leak",
      "ai_camera_prop_parade",
      "ai_as_you_know_dialogue",
      "ai_stage_gesture_pingpong",
      "reader_dialogue_awkward",
    ],
    checklist: [
      "Does the opening trap the protagonist alone for 4+ narration blocks dumping backstory (ai_solo_backstory_dump)?",
      "Do characters recite policy file numbers, long official form titles, or semicolons in spoken quotes (ai_bureaucratic_speech_leak)?",
      "Are dialogue turns padded with macro-camera prop micro-actions or somatic cliches (ai_camera_prop_parade)?",
    ],
  },
  {
    id: "buyout_signing_chief",
    title: "Platform Signing & Retention Editor-in-Chief",
    persona: "Commercial editor evaluating 300-char cold-open hook, payoff delivery, and chapter-end cliffhanger.",
    focusCategories: [
      "signing_mundane_hook",
      "signing_promise_delay",
      "signing_spoiler_leak",
      "signing_weak_empathy",
      "signing_flat_pacing",
      "signing_strong_hook",
    ],
    checklist: [
      "Does the first 300-500 Han enter immediate conflict or survival pressure?",
      "Is there a concrete leverage reversal paid off on-stage in this chapter?",
      "Does the ending leave a sharp unresolved threat or hard countdown?",
    ],
  },
  {
    id: "cold_first_reader",
    title: "Zero-Context Cold First Reader",
    persona: "First-time mobile reader without outline knowledge testing clarity, stakes, and speaker tracking.",
    focusCategories: [
      "cold_reader_scale_blind",
      "cold_reader_term_blind",
      "cold_reader_stakes_blind",
      "reader_confused",
      "reader_exposition_drag",
      "reader_hooked",
    ],
    checklist: [
      "Can a cold reader understand relationships, stakes, and numbers without a bible?",
      "Are any omitted subjects causing speaker or action ambiguity?",
      "Which concrete detail or comeback line hooks you most (reader_hooked)?",
    ],
  },
];

const POSITIVE_CATEGORIES = new Set(["reader_hooked", "signing_strong_hook"]);

const P0_CATEGORIES = new Set([
  "character_logic_suicide",
  "physics_geometry_contradiction",
  "tool_causality_mismatch",
  "reader_register_clash",
  "pov_boundary_breach",
  "early_reveal",
  "plot_continuity",
  "character_state",
  "causal_motivation",
  "decision_logic",
  "reader_drop",
  "reader_disbelief",
  "\u5267\u60c5\u8fde\u8d2f\u6027",
  "\u5267\u60c5\u5408\u7406\u6027",
  "\u56e0\u679c\u4e0e\u52a8\u673a",
  "\u89d2\u8272\u72b6\u6001",
]);

const P1_CATEGORIES = new Set([
  "ai_solo_backstory_dump",
  "ai_bureaucratic_speech_leak",
  "ai_as_you_know_dialogue",
  "signing_mundane_hook",
  "signing_promise_delay",
  "signing_spoiler_leak",
  "signing_weak_empathy",
  "signing_flat_pacing",
  "cold_reader_scale_blind",
  "cold_reader_term_blind",
  "cold_reader_stakes_blind",
  "reader_confused",
  "reader_exposition_drag",
  "reader_dialogue_awkward",
  "chapter_transition",
  "required_goal",
  "\u524d\u540e\u7ae0\u8282\u4e32\u8054",
  "\u5f53\u7ae0\u660e\u786e\u5fc5\u9700\u76ee\u6807",
]);

const PRIORITY_RANK = { P0: 0, P1: 1, P2: 2 };
const RE_HAN_GLOBAL = /\p{Script=Han}/gu;

function countHan(text) {
  const m = String(text || "").match(RE_HAN_GLOBAL);
  return m ? m.length : 0;
}

// 解析并校验请求的会诊角色列表（未知角色 ID 直接 fail-closed 抛错）
export function resolveCouncilRoles(lingConfig = null, requestedRoles = null) {
  const sourceRoles =
    Array.isArray(lingConfig?.councilConfig?.roles) &&
    lingConfig.councilConfig.roles.length > 0
      ? lingConfig.councilConfig.roles
      : DEFAULT_FALLBACK_ROLES;

  const byId = new Map(sourceRoles.map((r) => [r.id, r]));
  if (!requestedRoles) {
    return sourceRoles;
  }

  const wanted = Array.isArray(requestedRoles)
    ? requestedRoles
    : String(requestedRoles)
        .split(/[,;\s]+/u)
        .map((s) => s.trim())
        .filter(Boolean);

  if (wanted.length === 0) {
    return sourceRoles;
  }

  return wanted.map((id) => {
    const found = byId.get(id);
    if (!found) {
      throw new Error(
        `Unknown council role "${id}". Available roles: ${ Array.from(byId.keys()).join(", ") }`
      );
    }
    return found;
  });
}

// 构建单角色独立盲审 Prompt（剥离大纲剧透与作者意图，防迎合偏置）
function renderRoleBlindPrompt(role, cleanChapter, meta) {
  const schemaExample = JSON.stringify(
    {
      roleId: role.id,
      score: 8.0,
      verdict: "revise",
      summary: "One-sentence independent assessment",
      items: [
        {
          category: role.focusCategories[0] || "reader_disbelief",
          severity: "warning",
          quote: "Exact verbatim substring copied from chapter text",
          description: "Concrete issue explanation without banned style buzzwords",
          fix: "Actionable oral-storyteller or plot-logic fix",
        },
      ],
    },
    null,
    2
  );

  const lines = [
    `# Blind Review Council Assignment: ${role.title} (${role.id})`,
    "",
    meta.blindInstruction,
    "",
    `- Genre: ${meta.genre}${meta.subgenre ? `:${meta.subgenre}` : ""}`,
    `- Persona: ${role.persona}`,
    `- Allowed Focus Categories: ${role.focusCategories.join(", ")}`,
  ];

  if (meta.bannedKeywords.length > 0) {
    lines.push(
      `- Forbidden Style Buzzwords (never use in description): ${meta.bannedKeywords.join(", ")}`
    );
  }

  lines.push("", "## Inspection Checklist");
  role.checklist.forEach((q, idx) => {
    lines.push(`${idx + 1}. ${q}`);
  });

  lines.push(
    "",
    "## Output Contract (Strict JSON Only)",
    "Return ONLY valid JSON matching this schema (every error/warning item MUST copy an exact verbatim substring from the chapter into `quote`):",
    "```json",
    schemaExample,
    "```",
    "",
    "## Chapter Manuscript (Blind Copy)",
    cleanChapter
  );

  return lines.join("\n");
}

// 生成五路独立盲审任务包（供 5 个并行子智能体或顺序盲审调用）
export function buildCouncilPack(chapterText, options = {}) {
  const raw = String(chapterText ?? "");
  if (!raw.trim()) {
    throw new Error("Cannot build council pack for empty chapter text.");
  }

  const lingConfig = options.lingConfig || null;
  const roles = resolveCouncilRoles(lingConfig, options.roles || null);
  const lines = raw.split(/\r?\n/u);
  const hanChars = countHan(raw);
  const resolvedSpec = splitGenreSubgenreSpec(options.genre, options.subgenre);
  const genre = resolvedSpec.genre || "general-clean";
  const subgenre = resolvedSpec.subgenre || null;
  const blindInstruction =
    lingConfig?.councilConfig?.blindInstruction ||
    "Independent blind review: do not flatter the author. Every error/warning item must include an exact verbatim quote from the manuscript. Output strict JSON only.";
  const bannedKeywords = Array.isArray(lingConfig?.bannedStyleReviewKeywords)
    ? lingConfig.bannedStyleReviewKeywords
    : [];

  const tasks = roles.map((role) => ({
    roleId: role.id,
    title: role.title,
    persona: role.persona,
    focusCategories: [...(role.focusCategories || [])],
    checklist: [...(role.checklist || [])],
    prompt: renderRoleBlindPrompt(role, raw.trim(), {
      genre,
      subgenre,
      blindInstruction,
      bannedKeywords,
    }),
  }));

  return {
    genre,
    subgenre,
    hanChars,
    lineCount: lines.length,
    roleCount: tasks.length,
    roles: tasks,
  };
}

// 构建非空白字符到原始 1-based 行号的紧凑索引表，支持跨行引文精确定位
function buildCompactCharLineIndex(chapterText) {
  const lines = String(chapterText || "").split(/\r?\n/u);
  const lineNums = [];
  const chars = [];
  for (let i = 0; i < lines.length; i += 1) {
    const lineNo = i + 1;
    for (const ch of lines[i]) {
      if (/\s/u.test(ch)) continue;
      chars.push(ch);
      lineNums.push(lineNo);
    }
  }
  return {
    compactText: chars.join(""),
    lineNums,
  };
}

// 在紧凑索引中查找引文对应的原稿起止行号
function locateQuoteLines(compactIndex, rawQuote) {
  const norm = String(rawQuote || "").replace(/\s+/gu, "");
  if (!norm) return { startLine: null, endLine: null };
  const idx = compactIndex.compactText.indexOf(norm);
  if (idx === -1) return { startLine: null, endLine: null };
  const endPos = Math.min(compactIndex.lineNums.length - 1, idx + norm.length - 1);
  return {
    startLine: compactIndex.lineNums[idx],
    endLine: compactIndex.lineNums[endPos],
  };
}

// 解析单份选票（支持对象或带 ```json 围栏的字符串，损坏 JSON 直接 fail-closed 报错）
function normalizeBallotInput(ballot, index) {
  if (typeof ballot === "string") {
    let cleaned = ballot.trim();
    const fenced = cleaned.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/iu);
    if (fenced) {
      cleaned = fenced[1].trim();
    }
    try {
      const parsed = JSON.parse(cleaned);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("Root must be a JSON object.");
      }
      return parsed;
    } catch (err) {
      throw new Error(`Invalid JSON in council ballot #${index + 1}: ${err.message}`);
    }
  }
  if (!ballot || typeof ballot !== "object" || Array.isArray(ballot)) {
    throw new Error(`Council ballot #${index + 1} must be a JSON object.`);
  }
  return ballot;
}

// 归一化盲审条目严重级别（兼容 pass/major/minor/critical/info，杜绝 pass 误判 P0 或别名绕过原文引文强校验）
function normalizeBallotItemSeverity(rawSeverity, category) {
  if (rawSeverity === undefined || rawSeverity === null || String(rawSeverity).trim() === "") {
    return POSITIVE_CATEGORIES.has(category)
      ? { kind: "positive", normalized: "info" }
      : { kind: "defect", normalized: "warning" };
  }
  const s = String(rawSeverity).trim().toLowerCase();
  if (s === "pass" || s === "ok" || s === "praise" || s === "strength") {
    return { kind: "pass", normalized: "pass" };
  }
  if (
    s === "error" ||
    s === "major" ||
    s === "critical" ||
    s === "blocking" ||
    s === "high" ||
    s === "p0"
  ) {
    return { kind: "defect", normalized: "error" };
  }
  if (
    s === "warning" ||
    s === "minor" ||
    s === "moderate" ||
    s === "advisory" ||
    s === "medium" ||
    s === "low" ||
    s === "p1" ||
    s === "p2"
  ) {
    return { kind: "defect", normalized: "warning" };
  }
  if (s === "info") {
    return POSITIVE_CATEGORIES.has(category)
      ? { kind: "positive", normalized: "info" }
      : { kind: "defect", normalized: "warning" };
  }
  return { kind: "invalid", normalized: null };
}

// 根据严重级别与分类码判定单条缺陷的基础优先级（P0 / P1 / P2）
function classifyDefectPriority(item) {
  if (item.severity === "error" || P0_CATEGORIES.has(item.category)) {
    return "P0";
  }
  if (P1_CATEGORIES.has(item.category)) {
    return "P1";
  }
  return "P2";
}

// 对多份独立盲审选票执行逐字引文防幻觉核验、行号定位、重叠聚类与 P0/P1/P2 分级合单
export function mergeCouncilBallots(chapterText, ballots, customLingConfig) {
  if (!customLingConfig) {
    throw new Error("linguisticsConfig is required for mergeCouncilBallots.");
  }
  const rawChapter = String(chapterText ?? "");
  if (!rawChapter.trim()) {
    throw new Error("chapterText cannot be empty for mergeCouncilBallots.");
  }
  if (!Array.isArray(ballots) || ballots.length === 0) {
    throw new Error("At least one council ballot is required for mergeCouncilBallots.");
  }

  const compactIndex = buildCompactCharLineIndex(rawChapter);
  const scores = [];
  const ballotSummaries = [];
  const rejectedItems = [];
  const highlights = [];
  const acceptedDefects = [];

  ballots.forEach((rawBallot, bIdx) => {
    const ballot = normalizeBallotInput(rawBallot, bIdx);
    const roleId = String(ballot.roleId || `reviewer_${bIdx + 1}`).trim();
    const numericScore =
      ballot.score !== undefined && ballot.score !== null && Number.isFinite(Number(ballot.score))
        ? Number(ballot.score)
        : null;
    if (numericScore !== null && numericScore >= 0 && numericScore <= 10) {
      scores.push(numericScore);
    }

    if (!Array.isArray(ballot.items)) {
      throw new Error(`Council ballot "${roleId}" (#${bIdx + 1}) is missing "items" array.`);
    }

    let roleAccepted = 0;
    let roleRejected = 0;
    let rolePassed = 0;

    ballot.items.forEach((item, iIdx) => {
      if (!item || typeof item !== "object") {
        roleRejected += 1;
        rejectedItems.push({
          roleId,
          itemIndex: iIdx,
          item,
          issues: [{ code: "INVALID_ITEM_OBJECT" }],
        });
        return;
      }

      const sevInfo = normalizeBallotItemSeverity(item.severity, item.category);
      if (sevInfo.kind === "invalid") {
        roleRejected += 1;
        rejectedItems.push({
          roleId,
          itemIndex: iIdx,
          item,
          issues: [{ code: "INVALID_ITEM_SEVERITY", severity: item.severity }],
        });
        return;
      }

      const normalizedItem = { ...item, severity: sevInfo.normalized };
      const check = validateEvidenceReview(
        rawChapter,
        { items: [normalizedItem] },
        customLingConfig
      );
      if (!check.valid) {
        roleRejected += 1;
        rejectedItems.push({
          roleId,
          itemIndex: iIdx,
          item,
          issues: check.issues,
        });
        return;
      }

      const loc = locateQuoteLines(compactIndex, normalizedItem.quote);
      if (sevInfo.kind === "pass") {
        if (POSITIVE_CATEGORIES.has(normalizedItem.category) && loc.startLine !== null) {
          roleAccepted += 1;
          highlights.push({
            roleId,
            category: normalizedItem.category,
            startLine: loc.startLine,
            endLine: loc.endLine,
            quote: String(normalizedItem.quote || "").trim(),
            description: String(normalizedItem.description || "").trim(),
          });
        } else {
          rolePassed += 1;
        }
        return;
      }

      roleAccepted += 1;
      if (sevInfo.kind === "positive") {
        highlights.push({
          roleId,
          category: normalizedItem.category,
          startLine: loc.startLine,
          endLine: loc.endLine,
          quote: String(normalizedItem.quote || "").trim(),
          description: String(normalizedItem.description || "").trim(),
        });
        return;
      }

      acceptedDefects.push({
        roleId,
        category: normalizedItem.category,
        severity: normalizedItem.severity,
        priority: classifyDefectPriority(normalizedItem),
        startLine: loc.startLine,
        endLine: loc.endLine,
        quote: String(normalizedItem.quote || "").trim(),
        description: String(normalizedItem.description || "").trim(),
        fix: String(normalizedItem.fix || normalizedItem.remedy || "").trim(),
      });
    });

    ballotSummaries.push({
      roleId,
      score: numericScore,
      verdict: ballot.verdict || null,
      summary: ballot.summary ? String(ballot.summary).trim() : "",
      acceptedCount: roleAccepted,
      passedCount: rolePassed,
      rejectedCount: roleRejected,
    });
  });

  // 按行号重叠聚类，合并多位评审员针对同一原稿区间的共识意见
  const sortedDefects = [...acceptedDefects].sort((a, b) => {
    const la = a.startLine ?? Number.MAX_SAFE_INTEGER;
    const lb = b.startLine ?? Number.MAX_SAFE_INTEGER;
    if (la !== lb) return la - lb;
    return (a.endLine ?? la) - (b.endLine ?? lb);
  });

  const clusters = [];
  for (const def of sortedDefects) {
    const prev = clusters[clusters.length - 1];
    const canMerge =
      prev &&
      prev.startLine !== null &&
      def.startLine !== null &&
      def.startLine <= prev.endLine + 1;

    if (canMerge) {
      prev.endLine = Math.max(prev.endLine, def.endLine ?? def.startLine);
      if (!prev.roles.includes(def.roleId)) {
        prev.roles.push(def.roleId);
      }
      if (!prev.categories.includes(def.category)) {
        prev.categories.push(def.category);
      }
      if (PRIORITY_RANK[def.priority] < PRIORITY_RANK[prev.priority]) {
        prev.priority = def.priority;
      }
      prev.notes.push({
        roleId: def.roleId,
        category: def.category,
        quote: def.quote,
        description: def.description,
        fix: def.fix,
      });
      // 两位及以上独立盲审员同时指向同一段落时，至少提升为 P1 重点病灶
      if (prev.roles.length >= 2 && prev.priority === "P2") {
        prev.priority = "P1";
      }
    } else {
      clusters.push({
        priority: def.priority,
        startLine: def.startLine,
        endLine: def.endLine ?? def.startLine,
        roles: [def.roleId],
        categories: [def.category],
        primaryQuote: def.quote,
        notes: [
          {
            roleId: def.roleId,
            category: def.category,
            quote: def.quote,
            description: def.description,
            fix: def.fix,
          },
        ],
      });
    }
  }

  clusters.sort((a, b) => {
    const pr = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (pr !== 0) return pr;
    return (a.startLine ?? 999999) - (b.startLine ?? 999999);
  });

  const allTargetLines = [];
  const p0p1TargetLines = [];
  for (const cl of clusters) {
    cl.consensusCount = cl.roles.length;
    if (cl.startLine !== null && cl.endLine !== null) {
      for (let ln = cl.startLine; ln <= cl.endLine; ln += 1) {
        allTargetLines.push(ln);
        if (cl.priority === "P0" || cl.priority === "P1") {
          p0p1TargetLines.push(ln);
        }
      }
    }
  }

  const averageScore =
    scores.length > 0
      ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2))
      : null;

  const countsByPriority = {
    P0: clusters.filter((c) => c.priority === "P0").length,
    P1: clusters.filter((c) => c.priority === "P1").length,
    P2: clusters.filter((c) => c.priority === "P2").length,
  };

  return {
    ballotCount: ballots.length,
    averageScore,
    acceptedDefectCount: acceptedDefects.length,
    highlightCount: highlights.length,
    rejectedItemCount: rejectedItems.length,
    countsByPriority,
    p0p1LinesSpec: formatLineRangesSpec(p0p1TargetLines),
    targetLinesSpec: formatLineRangesSpec(allTargetLines),
    ballotSummaries,
    clusters,
    highlights,
    rejectedItems,
  };
}

// 将合并后的五路盲审会诊手术单渲染为结构化 Markdown
export function formatCouncilPlanMarkdown(report) {
  const scoreText =
    report.averageScore !== null ? `${report.averageScore}/10` : "N/A";
  const lines = [
    "# InkBone Reader Council Surgery Plan",
    "",
    `- **Ballots Merged**: \`${report.ballotCount}\` | **Mean Blind Score**: \`${scoreText}\``,
    `- **Verified Defects**: \`${report.acceptedDefectCount}\` -> \`${report.clusters.length}\` clustered target(s) (\`P0=${report.countsByPriority.P0}\`, \`P1=${report.countsByPriority.P1}\`, \`P2=${report.countsByPriority.P2}\`)`,
    `- **Hallucinated/Banned Items Filtered**: \`${report.rejectedItemCount}\` | **Verified Highlights**: \`${report.highlightCount}\``,
    `- **Target Lines Spec**: \`${report.targetLinesSpec || "(none)"}\``,
  ];

  if (report.ballotSummaries && report.ballotSummaries.length > 0) {
    lines.push("", "## Council Ballots");
    for (const b of report.ballotSummaries) {
      const sc = b.score !== null ? ` (${b.score}/10)` : "";
      const vd = b.verdict ? ` [${b.verdict}]` : "";
      lines.push(
        `- **${b.roleId}**${sc}${vd}: accepted=${b.acceptedCount}, rejected=${b.rejectedCount}${b.summary ? ` — ${b.summary}` : ""}`
      );
    }
  }

  if (report.clusters && report.clusters.length > 0) {
    lines.push("", "## Prioritized Surgery Clusters");
    report.clusters.forEach((cl, idx) => {
      const loc =
        cl.startLine !== null
          ? cl.startLine === cl.endLine
            ? `L${cl.startLine}`
            : `L${cl.startLine}-L${cl.endLine}`
          : "Chapter-level";
      lines.push(
        "",
        `### ${idx + 1}. [${cl.priority}] ${loc} (consensus: ${cl.consensusCount} — ${cl.roles.join(", ")})`,
        `- **Categories**: \`${cl.categories.join(", ")}\``,
        `- **Verbatim Quote**: "${cl.primaryQuote}"`
      );
      for (const n of cl.notes) {
        const fixSuffix = n.fix ? ` -> Fix: ${n.fix}` : "";
        lines.push(`- **${n.roleId}** (\`${n.category}\`): ${n.description}${fixSuffix}`);
      }
    });
  } else {
    lines.push("", "## Prioritized Surgery Clusters", "- No verified defects remaining.");
  }

  if (report.highlights && report.highlights.length > 0) {
    lines.push("", "## Verified Strengths to Preserve");
    for (const h of report.highlights) {
      const loc = h.startLine ? ` (L${h.startLine})` : "";
      lines.push(`- **${h.roleId}**${loc} \`${h.category}\`: "${h.quote}" — ${h.description}`);
    }
  }

  return lines.join("\n");
}
