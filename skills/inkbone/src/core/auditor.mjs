import {
  resolveGenreFromConfig,
  resolveSubgenreFromConfig,
  splitGenreSubgenreSpec,
  resolvePresetFromConfig,
  detectScriptVariant,
} from "./config-compiler.mjs";

// 对照 calibrate 生成的人类参考区间，列出每项指标的位置
function compareWithReference(metrics, reference) {
  const rows = [];
  for (const [key, stat] of Object.entries(reference.metrics || {})) {
    const actual = metrics[key];
    if (typeof actual !== "number") continue;
    let position = "inside";
    if (actual < stat.p10) position = "below_p10";
    else if (actual > stat.p90) position = "above_p90";
    rows.push({ metric: key, actual, p10: stat.p10, median: stat.median, p90: stat.p90, position });
  }
  return {
    sampleCount: reference.sampleCount,
    reliable: Boolean(reference.reliable),
    outside: rows.filter((r) => r.position !== "inside"),
    rows,
  };
}
import { profileText } from "./profiler.mjs";
import { collectCharacterNames, scanSubjectContinuity } from "./continuity.mjs";
import {
  verifyChapterBoundaries,
  computeBoundaryEchoRatio,
} from "./boundary-compiler.mjs";
import {
  scanParagraphRuleSet,
  evaluateHitsWithDensity,
  scanCrossParagraphParallel,
  runDensityTics,
  runDegenerationChecks,
  checkOutlineCopy,
  checkCharCountClaims,
  checkCalendarSpanContradictions,
  checkGoldenOpeningPacing,
  stripSpokenDialogue,
  maskWhitelistLiterals,
} from "./rule-engine.mjs";
import { scanChapterAigcWindows } from "./aigc-guard.mjs";
import { evaluateSigningReadiness } from "./signing-guard.mjs";

const FALLBACK_OCR_SLOT_RE =
  /(?:\u4e0a\u9762\u90a3\u5f20\u662f[\p{Script=Han}]{2,12}(?:\u8868|\u5355|\u6761|\u5e16|\u4e66|\u5951|\u8bc1)|(?:\u59d3\u540d|\u540d\u5b57|\u75c5\u4eba|\u6237\u4e3b|\u6b20\u6237|\u53bb\u5411)(?:\u4e00\u680f)?(?:\u5012\u662f)?(?:\u586b\u7740|\u586b\u7684|\u5199\u7740|\u5199\u4e0a)|(?:[\p{Script=Han}]{1,6}\u680f|\u90a3\u4e00\u680f|\u7b2c\u4e00\u680f|\u7b2c\u4e8c\u680f|\u4e0a\u5934|\u5e95\u4e0b|\u6700\u5e95\u4e0b|\u4e0b\u65b9|\u6b63\u9762|\u80cc\u9762|\u672b\u5c3e|\u6761\u5b50(?:\u6700)?\u5e95\u4e0b|\u540e\u5934(?:\u8fd8)?)[^。！？!?\r\n]{0,18}(?:\u586b\u7740|\u586b\u7684|\u5199\u7740|\u5199\u4e0a|\u5370\u7740|\u5217\u7740|\u6ce8\u7740|\u6ce8\u660e|\u62ec\u4e86|\u62ec\u7740|\u5708\u4e86|\u5708\u7740|\u6279\u4e86|\u6279\u7740)(?:\u4e00\u884c(?:\u5c0f)?\u5b57)?|(?:\u62ff|\u7528)[\p{Script=Han}]{1,5}\u7b14(?:\u5708\u4e86|\u62ec\u4e86|\u6279\u4e86|\u5199\u4e86)\u4e00\u884c(?:\u5c0f)?\u5b57)/gu;
const FALLBACK_OCR_FRONT_BACK_RE =
  /\u6b63\u9762[^。！？\r\n]{0,16}(?:\u5370\u7740|\u5199\u7740|\u523b\u7740|\u586b\u7740)[\s\S]{1,80}\u80cc\u9762[^。！？\r\n]{0,16}(?:\u5370\u7740|\u5199\u7740|\u523b\u7740|\u7b7e\u7740|\u7559\u7740)/u;
const FALLBACK_CARD_PREFIX_RE =
  /(?:[\u4e00\u4e8c\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d\u5341\u767e\u4e240-9]{1,3}\u6765?\u5c81|[\u4e8c\u4e09\u56db\u4e94\u516d\u4e03\u516b]\u5341(?:\u6765\u5c81|\u591a\u5c81|\u51fa\u5934|\u4e0a\u4e0b|\u5f00\u5916)|\u5e74\u8fd1[\u4e09\u56db\u4e94\u516d\u4e03\u516b]\u5341|\u5e74\u8fc7[\u4e09\u56db\u4e94\u516d\u4e03\u516b]\u5341)\u7684?(?:\u59b9\u59b9|\u5f1f\u5f1f|\u59d0\u59d0|\u54e5\u54e5|\u5802\u5f1f|\u5802\u5144|\u5802\u54e5|\u5802\u59d0|\u5802\u59b9|\u8868\u5f1f|\u8868\u54e5|\u8868\u5144|\u8868\u59d0|\u8868\u59b9|\u4f84\u5b50|\u4f84\u5973|\u5916\u7525|\u95fa\u5973|\u5973\u513f|\u513f\u5b50|\u5b59\u5b50|\u5b59\u5973|\u59bb\u5b50|\u4e08\u592b|\u7236\u4eb2|\u6bcd\u4eb2|\u5e08\u5144|\u5e08\u59d0|\u5e08\u5f1f|\u5e08\u59b9|\u5e08\u7236|\u5e08\u53d4|\u5e08\u4f2f|\u5f92\u5f1f|\u638c\u67dc|\u7ba1\u4e8b|\u6267\u4e8b|\u957f\u8001|\u5b97\u4e3b|\u638c\u95e8|\u6e2f\u5546|\u5ba2\u5546|\u5546\u4eba|\u8001\u677f|\u5bcc\u5546|\u5382\u957f|\u526f\u5382\u957f|\u4e3b\u4efb|\u79d1\u957f|\u80a1\u957f|\u7ec4\u957f|\u4e66\u8bb0|\u5e72\u4e8b|\u961f\u957f|\u8b66\u5b98|\u6cd5\u533b|\u603b\u88c1|\u603b\u76d1|\u7ecf\u7406|\u6559\u6388|\u5927\u592b|\u90ce\u4e2d|\u8001\u6c49|\u5987\u4eba|\u8001\u5987|\u6c49\u5b50|\u9752\u5e74|\u5c11\u5e74|\u5c11\u5973)/gu;
const FALLBACK_CARD_POSTFIX_RE =
  /[\p{Script=Han}]{2,6}(?:[\u4e8c\u4e09\u56db\u4e94\u516d\u4e03\u516b]\u5341(?:\u51fa\u5934|\u6765\u5c81|\u4e0a\u4e0b|\u591a\u5c81|\u5f00\u5916))[，,]\s*(?:\u7559\u7740|\u7a7f\u7740|\u7a7f\u4e00\u8eab|\u8eab\u7a7f|\u62ab\u7740|\u6234\u7740)/gu;
const FALLBACK_SPLIT_CONTRAST_RE =
  /(?:\u6839\u672c\u4e0d\u662f|\u5e76\u4e0d\u662f|\u5e76\u975e|\u7edd\u975e)[^\u3002\uff01\uff1f!?\r\n]{2,24}\u3002\s*(?:\u800c)?\u662f[^\u3002\uff01\uff1f!?\r\n]{2,36}|(?:\u5e76\u6ca1\u6709|\u6ca1\u6709)[^\u3002\uff01\uff1f!?\r\n\uff0c,]{1,14}\u3002\s*\u53ea\u662f[^\u3002\uff01\uff1f!?\r\n]{2,36}/gu;
const FALLBACK_SOLO_MUTTER_RE =
  /[\u201c\u300c\u300e][^\u201d\u300d\u300f\r\n]{1,12}(?:\u2026\u2026|\.{3,}|\uff1f|\?)[\u201d\u300d\u300f]\s*[^\u3002\uff01\uff1f!?\r\n\u201c\u201d\u300c\u300d\u300e\u300f]{0,18}(?:\u5c4f\u4f4f(?:\u4e86)?\u547c\u5438|\u5c4f\u4f4f\u6c14|\u6307\u5c16\u53d1\u51c9|\u624b\u811a\u53d1\u51c9|\u5fc3\u5934\u4e00[\u8df3\u9707\u51db\u7d27]|\u5fc3\u91cc\u54af\u5654|\u77b3\u5b54|\u5583\u5583|\u4f4e\u5583|\u5931\u795e|\u5012\u5438)/gu;

// 扫描叙述层中的扫描仪逐栏念单据、限知人物卡贴牌、句号劈开伪短句对比骨架与独处念线索配惊悚反应
function scanEmpiricalProseTemplates(paragraphs, lingConfig, whitelistLiterals = []) {
  const empCfg = lingConfig?.empiricalStructureGuards || null;
  const slotRe = empCfg?.documentOcrSlotPattern
    ? new RegExp(empCfg.documentOcrSlotPattern, "gu")
    : FALLBACK_OCR_SLOT_RE;
  const frontBackRe = empCfg?.documentOcrFrontBackPattern
    ? new RegExp(empCfg.documentOcrFrontBackPattern, "u")
    : FALLBACK_OCR_FRONT_BACK_RE;
  const cardPrefixRe = empCfg?.characterCardPrefixPattern
    ? new RegExp(empCfg.characterCardPrefixPattern, "gu")
    : FALLBACK_CARD_PREFIX_RE;
  const cardPostfixRe = empCfg?.characterCardPostfixPattern
    ? new RegExp(empCfg.characterCardPostfixPattern, "gu")
    : FALLBACK_CARD_POSTFIX_RE;
  const splitContrastRe = empCfg?.splitContrastPattern
    ? new RegExp(empCfg.splitContrastPattern, "gu")
    : FALLBACK_SPLIT_CONTRAST_RE;
  const soloMutterRe = empCfg?.soloClueMutterPattern
    ? new RegExp(empCfg.soloClueMutterPattern, "gu")
    : FALLBACK_SOLO_MUTTER_RE;

  const ocrHits = [];
  const cardHits = [];
  const splitContrastHits = [];
  const soloMutterHits = [];

  for (const para of paragraphs || []) {
    if (!para || !para.text) continue;
    const masked = maskWhitelistLiterals(para.text, whitelistLiterals, " ");

    // 0. 在保留短引号线索词的原文上检测独处自言自语念线索词配生理惊悚反应（SOLO_CLUE_MUTTER）
    soloMutterRe.lastIndex = 0;
    let mm;
    while ((mm = soloMutterRe.exec(masked)) !== null) {
      if (mm[0]) {
        soloMutterHits.push({
          line: para.line,
          matched: mm[0].trim(),
        });
      }
    }

    const { narration } = stripSpokenDialogue(masked, lingConfig, " ");
    if (!narration || !narration.trim()) continue;

    // 1. 检测单段旁白逐栏枚举单据/名片正反面版面字段（>= 2 个版面槽位或正反面双扫）
    slotRe.lastIndex = 0;
    const slotMatches = [];
    let sm;
    while ((sm = slotRe.exec(narration)) !== null) {
      if (sm[0]) slotMatches.push(sm[0].trim());
    }
    const fbMatch = frontBackRe.exec(narration);
    if (slotMatches.length >= 2 || fbMatch) {
      const preview =
        slotMatches.length >= 2
          ? slotMatches.slice(0, 3).join(" / ")
          : fbMatch[0].slice(0, 42);
      ocrHits.push({
        line: para.line,
        slotCount: Math.max(slotMatches.length, fbMatch ? 2 : 0),
        matched: preview,
      });
    }

    // 2. 检测限知视角叙述层中的 [年龄段 + 亲属/职业头衔] 百科人物卡贴牌
    const lineCardMatches = [];
    cardPrefixRe.lastIndex = 0;
    let cm;
    while ((cm = cardPrefixRe.exec(narration)) !== null) {
      if (cm[0]) lineCardMatches.push(cm[0].trim());
    }
    cardPostfixRe.lastIndex = 0;
    while ((cm = cardPostfixRe.exec(narration)) !== null) {
      if (cm[0]) lineCardMatches.push(cm[0].trim());
    }
    for (const matchedCard of lineCardMatches) {
      cardHits.push({
        line: para.line,
        matched: matchedCard,
      });
    }

    // 3. 检测用句号硬劈开的“根本不是A。是B。/ 并没有A。只是B。”伪短句悬疑对比骨架
    splitContrastRe.lastIndex = 0;
    let scm;
    while ((scm = splitContrastRe.exec(narration)) !== null) {
      if (scm[0]) {
        splitContrastHits.push({
          line: para.line,
          matched: scm[0].trim(),
        });
      }
    }
  }

  return { ocrHits, cardHits, splitContrastHits, soloMutterHits };
}

// 统计命中列表里指定 family 的总次数（用于跨规则家族联合密度升级）
function countRuleFamily(hits, rules) {
  const familyById = new Map();
  for (const r of rules || []) {
    if (r && r.id && r.family) familyById.set(r.id, r.family);
  }
  const counts = new Map();
  for (const h of hits || []) {
    const fam = h.family || familyById.get(h.id);
    if (fam) counts.set(fam, (counts.get(fam) || 0) + 1);
  }
  return counts;
}

// 针对输入文本执行预设门禁与题材语域审计，并生成段落级靶向手术指令单
export function auditChapterText(rawContent, options = {}) {
  const lingConfig = options.linguisticsConfig;
  const genresConfig = options.genresConfig;
  const presetsConfig = options.presetsConfig;
  const severity = options.severityConfig;
  if (!lingConfig || !genresConfig || !presetsConfig || !severity) {
    throw new Error(
      "linguisticsConfig, genresConfig, presetsConfig, and severityConfig are required in core auditor."
    );
  }
  const { genre: parsedGenre, subgenre: parsedSubgenre } = splitGenreSubgenreSpec(
    options.genre,
    options.subgenre
  );
  const subgenrePack = parsedSubgenre
    ? resolveSubgenreFromConfig(options.subgenresConfig, parsedSubgenre, parsedGenre)
    : null;
  const effectiveGenreName =
    parsedGenre || (subgenrePack ? subgenrePack.parentGenre : null);
  const genrePack = effectiveGenreName
    ? resolveGenreFromConfig(genresConfig, effectiveGenreName)
    : null;
  const effectivePresetName =
    options.presetName || (genrePack ? genrePack.defaultPreset : null);
  const preset = resolvePresetFromConfig(presetsConfig, effectivePresetName);
  const gates =
    options.customGates && typeof options.customGates === "object"
      ? { ...preset.gates, ...options.customGates }
      : preset.gates;

  // 解析简繁语体变体（auto 自动检测；仅在识别为繁体或显式指定 zh-hant 时叠加繁体规则层）
  const tradCfg = options.traditionalConfig || null;
  const requestedVariant = options.variant || "auto";
  const scriptVariant =
    requestedVariant === "zh-hant"
      ? "zh-hant"
      : requestedVariant === "zh-hans"
        ? "zh-hans"
        : tradCfg
          ? detectScriptVariant(rawContent, tradCfg)
          : "zh-hans";
  const useTraditional = scriptVariant === "zh-hant" && Boolean(tradCfg);

  // 四层规则合并：通用层（+可选繁体层） → 题材包 → 二级子流派 → 书目录项目规则；项目可用 disabledRuleIds 关掉上层规则
  const project = options.projectRules || null;
  const disabled = project ? project.disabledRuleIds : new Set();
  const whitelistLiterals = project?.whitelistLiterals || [];
  const enabled = (rules) => (rules || []).filter((rule) => !disabled.has(rule.id));
  const clicheRules = enabled([
    ...lingConfig.compiledRegex.forbiddenCliches,
    ...(useTraditional ? tradCfg.compiledClicheRules : []),
    ...(genrePack ? genrePack.compiledClicheRules : []),
    ...(subgenrePack ? subgenrePack.compiledClicheRules : []),
    ...(project ? project.clicheRules : []),
  ]);
  const symmetricRules = enabled([
    ...lingConfig.compiledRegex.symmetricSkeletons,
    ...(project ? project.symmetricSkeletons : []),
  ]);
  const registerRules = enabled([
    ...(useTraditional ? tradCfg.compiledRegisterRules : []),
    ...(genrePack ? genrePack.compiledRegisterRules : []),
    ...(subgenrePack ? subgenrePack.compiledRegisterRules : []),
    ...(project ? project.registerRules : []),
  ]);
  const fillerRules = enabled([
    ...genresConfig.compiledUniversalFillers,
    ...(useTraditional ? tradCfg.compiledFillerRules : []),
    ...(genrePack ? genrePack.compiledFillerRules : []),
    ...(subgenrePack ? subgenrePack.compiledFillerRules : []),
    ...(project ? project.fillerRules : []),
  ]);
  const rhetoricalRules = enabled([
    ...(lingConfig.compiledRegex.rhetoricalRules || []),
    ...(genrePack ? genrePack.compiledRhetoricalRules || [] : []),
    ...(subgenrePack ? subgenrePack.compiledRhetoricalRules || [] : []),
    ...(project ? project.rhetoricalRules || [] : []),
  ]);
  const dialogueHygieneRules = enabled([
    ...(lingConfig.compiledRegex.dialogueHygieneRules || []),
    ...(useTraditional ? tradCfg.compiledDialogueHygieneRules : []),
  ]);

  const profile = profileText(rawContent, lingConfig, {
    forbiddenCliches: clicheRules,
    symmetricSkeletons: symmetricRules,
    whitelistLiterals,
  });
  const m = profile.metrics;
  const d = profile.diagnostics;

  const scanOpts = {
    totalHan: m.totalHan,
    quoteMaskRegexes: lingConfig.compiledRegex.quoteMaskRegexes || [],
    quoteMaskChar: lingConfig.tokens.quoteMaskChar || lingConfig.tokens.questionMark || "?",
    whitelistLiterals,
    whitelistMaskChar: lingConfig.tokens.whitelistMaskChar || " ",
    visibleCharRegex:
      lingConfig.compiledRegex.visibleCharGlobal ||
      lingConfig.compiledRegex.hanCharGlobal,
    tailWindowChars:
      lingConfig.compiledRegex.densityRules?.tailWindowChars || 600,
  };

  const violations = [];

  // 0a. 扫描所选题材语域防火墙规则（默认扫描全段含对白，支持白名单、密度与必改分级）
  const rawRegisterHits = scanParagraphRuleSet(d.paragraphs, registerRules, scanOpts);
  const regEval = evaluateHitsWithDensity(rawRegisterHits, registerRules, m.totalHan);
  const registerHits = regEval.hits;
  if (registerHits.length > 0) {
    violations.push({
      code: "REGISTER_COLLISION",
      genre: genrePack ? genrePack.id : null,
      count: registerHits.length,
      hits: registerHits,
      forceSeverity: regEval.hasBlocking ? "error" : undefined,
      remedy:
        "Purge out-of-register dialect, storyteller cliches, or period anachronisms to keep narrative voice pure.",
    });
  }

  // 0b. 扫描跨题材通用无效穿插水词（送客寒暄、目的解释尾巴、说书人感叹与过桥胶水词）
  const rawFillerHits = scanParagraphRuleSet(d.paragraphs, fillerRules, scanOpts);
  const fillerEval = evaluateHitsWithDensity(rawFillerHits, fillerRules, m.totalHan);
  const fillerHits = fillerEval.hits;
  if (fillerHits.length > 0) {
    violations.push({
      code: "NARRATIVE_FILLER",
      count: fillerHits.length,
      hits: fillerHits,
      forceSeverity: fillerEval.hasBlocking ? "error" : undefined,
      remedy:
        "Apply Late-In/Early-Out cutting: remove pleasantry exits, purpose hand-holding, and narrator glue.",
    });
  }

  // 0c. 校验连续多个自然段以第三人称代词起头（读着像翻译腔）
  const maxPronounGate =
    gates.maxPronounHeadStreak !== undefined ? gates.maxPronounHeadStreak : 2;
  if (m.maxPronounHeadStreak > maxPronounGate) {
    violations.push({
      code: "PRONOUN_HEAD_STREAK",
      actual: m.maxPronounHeadStreak,
      maxAllowed: maxPronounGate,
      spans: d.pronounStreakSpans,
      remedy:
        "Avoid starting 3+ consecutive paragraphs the same way; vary with a name, a concrete object or sound, but keep the actor clear.",
    });
  }

  // 0c2. 主语连续性：省略主语后可能被读成别人的动作；连续多段用同一种方式起头（需要台账人物名单）
  const { names: characterNames, protagonistNames } = collectCharacterNames(
    options.ledger,
    options.characterNames || []
  );
  const continuity = scanSubjectContinuity(d.paragraphs, lingConfig, {
    names: characterNames,
    protagonistNames,
  });
  if (continuity.ambiguityHits.length > 0) {
    violations.push({
      code: "SUBJECT_AMBIGUITY",
      count: continuity.ambiguityHits.length,
      hits: continuity.ambiguityHits,
      remedy:
        "The previous sentence's subject is another character and this action sentence has no subject; name the actor (or use a pronoun) so the action is not read as the other character's.",
    });
  }
  if (continuity.openingStreaks.length > 0) {
    violations.push({
      code: "OPENING_PATTERN_STREAK",
      count: continuity.openingStreaks.length,
      spans: continuity.openingStreaks,
      remedy:
        "Three or more consecutive paragraphs open the same way (action-then-subject, subjectless action, or the protagonist's name); vary the openings.",
    });
  }

  // 0d. 校验对话标点硬伤（说话人提示语居中误用冒号、句号误落引号外）
  const rawDialogueHits = scanParagraphRuleSet(
    d.paragraphs,
    dialogueHygieneRules,
    scanOpts
  );
  const dialogueEval = evaluateHitsWithDensity(
    rawDialogueHits,
    dialogueHygieneRules,
    m.totalHan
  );
  const dialogueHits = dialogueEval.hits;
  if (dialogueHits.length > 0) {
    violations.push({
      code: "DIALOGUE_PUNCTUATION_ERROR",
      count: dialogueHits.length,
      hits: dialogueHits,
      forceSeverity: dialogueEval.hasBlocking ? "error" : undefined,
      remedy:
        "Fix dialogue attribution punctuation errors (mid-turn colon after comma-closed quote or period placed outside closing quote).",
    });
  }

  // 1. 校验有效汉字字数区间（可选跳过用于短片段基准测试）
  if (!options.skipLengthGate) {
    if (m.totalHan < gates.minHanChars || m.totalHan > gates.maxHanChars) {
      violations.push({
        code: "WORD_COUNT_OUT_OF_RANGE",
        actual: m.totalHan,
        expected: [gates.minHanChars, gates.maxHanChars],
        remedy: "Adjust scene pacing to stay within chapter target length.",
      });
    }
  }

  // 2. 校验自然段最大字数限制
  const oversizedParas = d.paragraphs.filter(
    (p) => p.hanLen > gates.maxParagraphHanChars
  );
  if (oversizedParas.length > 0) {
    violations.push({
      code: "PARAGRAPH_TOO_LONG",
      count: oversizedParas.length,
      lines: oversizedParas.map((p) => ({ line: p.line, hanLen: p.hanLen })),
      remedy: "Split dense walls of text at natural action or gaze shifts.",
    });
  }

  // 2b. 校验单句最大汉字数与逗号上限（抑制机械动作清单长链）
  const maxSentHanGate = gates.maxSentenceHanChars || 90;
  const maxSentCommasGate = gates.maxSentenceCommas || 7;
  const overloadedSentences = (d.sentences || []).filter(
    (s) => s.hanLen > maxSentHanGate || s.commaCount > maxSentCommasGate
  );
  if (overloadedSentences.length > 0) {
    violations.push({
      code: "OVERLOADED_ACTION_CHAIN_SENTENCE",
      count: overloadedSentences.length,
      maxAllowedHan: maxSentHanGate,
      maxAllowedCommas: maxSentCommasGate,
      hits: overloadedSentences,
      remedy:
        "Break 90+ char or 8+ comma mechanical action checklists into crisp sequential sentences with natural breathing pauses.",
    });
  }

  // 2c. 校验单个自然段内的专有名词与复合词全称机械复读（引导零指代省略与简称）
  const maxCompoundRep = gates.maxParagraphCompoundRepeat || 2;
  const maxTwoCharRep = gates.maxParagraphTwoCharRepeat || 3;
  const stuffingViolations = (d.paragraphStuffingScan || []).filter(
    (rec) =>
      rec.bookTitleRepeats.length > 0 ||
      rec.compoundRepeats.some((r) => r.count > maxCompoundRep) ||
      rec.twoCharRepeats.some((r) => r.count > maxTwoCharRep)
  );
  if (stuffingViolations.length > 0) {
    violations.push({
      code: "PARAGRAPH_TERM_STUFFING",
      count: stuffingViolations.length,
      hits: stuffingViolations,
      remedy:
        "Avoid repeating full proper nouns or 3+ char terms 3+ times inside one paragraph; use Chinese zero-anaphora omission or natural short forms.",
    });
  }

  // 2e. 校验全章级口癖短语与器物复合词听觉疲劳复读（豁免台账角色人名与别名）
  if (gates.maxChapterFourGramRepeat || gates.maxChapterThreeGramRepeat) {
    const exemptNames = new Set(characterNames);
    const isNameAdjacent = (term) => {
      for (const name of exemptNames) {
        if (name && (term.includes(name) || name.includes(term))) {
          return true;
        }
      }
      return false;
    };
    const maxChap4 = gates.maxChapterFourGramRepeat || 99;
    const maxChap3 = gates.maxChapterThreeGramRepeat || 99;
    const fatiguedFour = (d.chapterFourGramFreq || []).filter(
      (item) => item.count > maxChap4 && !isNameAdjacent(item.term)
    );
    const fatiguedThree = (d.chapterThreeGramFreq || []).filter(
      (item) => item.count > maxChap3 && !isNameAdjacent(item.term)
    );
    if (fatiguedFour.length > 0 || fatiguedThree.length > 0) {
      violations.push({
        code: "CHAPTER_TERM_FATIGUE",
        fourGramHits: fatiguedFour,
        threeGramHits: fatiguedThree,
        remedy:
          "Avoid repeating 4-char catchphrases (>3x) or 3-char prop/venue full names (>8x) across the chapter; switch to natural short forms after initial anchoring.",
      });
    }
  }

  // 2f. 校验场景开场首句悬空台词（防止首句对白孤立成段缺少说话人锚点）
  if (
    gates.maxFloatingDialogueCount !== undefined &&
    m.floatingDialogueCount > gates.maxFloatingDialogueCount
  ) {
    violations.push({
      code: "FLOATING_OPENING_DIALOGUE",
      count: m.floatingDialogueCount,
      hits: d.floatingDialogueHits,
      remedy:
        "Anchor the first line of a dialogue exchange to a speaker action/beat instead of leaving an isolated quote paragraph.",
    });
  }

  // 2d. 校验连续无对白纯叙述/设定堆砌干涸跨度（融合网文动作-反应留存律与防滑窗静态独白检测）
  const maxDryGate = gates.maxDialogueDrySpellHan || 1200;
  if (m.totalHan >= 1500 && m.maxDialogueDrySpellHan > maxDryGate) {
    const offendingSpans = (d.dialogueDrySpells || []).filter(
      (sp) => sp.hanSpan > maxDryGate
    );
    violations.push({
      code: "EXPOSITION_DIALOGUE_DROUGHT",
      actualMaxSpan: m.maxDialogueDrySpellHan,
      maxAllowedSpan: maxDryGate,
      spans: offendingSpans,
      remedy:
        "Break long static monologue or world-building exposition blocks (>950 chars without spoken interaction) using live action-reaction dialogue beats.",
    });
  }

  // 3. 校验双向词汇熵走廊（MATTR-50、一次性词占比与话题锚定上下界：左防AI塑料换词，右防笔录硬复读）
  if (m.mattr50 > gates.maxMattr50) {
    violations.push({
      code: "HIGH_LEXICAL_ENTROPY_MATTR",
      actual: m.mattr50,
      maxAllowed: gates.maxMattr50,
      remedy:
        "Replace ornate two-char literary verbs/adjectives with plain vernacular verbs instead of rotating fancy synonyms.",
    });
  }
  if (gates.maxHapaxRatio && m.hapaxRatio > gates.maxHapaxRatio) {
    violations.push({
      code: "EXCESSIVE_HAPAX_SYNONYM_CHURN",
      actual: m.hapaxRatio,
      maxAllowed: gates.maxHapaxRatio,
      remedy:
        "Too many one-off literary compounds; strip decorative modifiers and stick to plain conversational diction.",
    });
  }
  if (m.sentenceCount >= 8 && m.topicAnchorRatio < gates.minTopicAnchorRatio) {
    violations.push({
      code: "LOW_TOPIC_ANCHOR_RECURRENCE",
      actual: m.topicAnchorRatio,
      minRequired: gates.minTopicAnchorRatio,
      remedy:
        "Link adjacent sentences via natural vernacular connectors rather than jumping across unrelated literary imagery.",
    });
  }
  if (
    gates.maxTopicAnchorRatio &&
    m.sentenceCount >= 8 &&
    m.topicAnchorRatio > gates.maxTopicAnchorRatio
  ) {
    violations.push({
      code: "EXCESSIVE_TOPIC_ANCHOR_STUFFING",
      actual: m.topicAnchorRatio,
      maxAllowed: gates.maxTopicAnchorRatio,
      remedy:
        "Stop repeating full nouns in every sentence like a police transcript; use Chinese subject/object omission and pronoun 'ta'.",
    });
  }

  // 4. 校验双峰呼吸突发度（句长变异系数 CV、竹节长句占比与冷峻极短句占比）
  if (m.sentenceCount >= 8 && m.sentLenCV < gates.minSentLenCV) {
    violations.push({
      code: "FLAT_BURSTINESS_CV",
      actual: m.sentLenCV,
      minRequired: gates.minSentLenCV,
      remedy:
        "Interleave crisp <=10-char cuts with 4-7 comma bamboo-joint serial sentences to break uniform sentence length.",
    });
  }
  if (m.sentenceCount >= 8 && m.flowingSentRatio < gates.minFlowingSentRatio) {
    violations.push({
      code: "INSUFFICIENT_FLOWING_PARATAXIS",
      actual: m.flowingSentRatio,
      minRequired: gates.minFlowingSentRatio,
      remedy:
        "Merge choppy 2-clause sentences into subject-omitted serial verb chains with 4+ commas.",
    });
  }
  if (
    m.sentenceCount >= 8 &&
    m.ultraShortSentRatio < gates.minUltraShortSentRatio
  ) {
    violations.push({
      code: "INSUFFICIENT_ULTRA_SHORT_CUTS",
      actual: m.ultraShortSentRatio,
      minRequired: gates.minUltraShortSentRatio,
      remedy:
        "Insert brisk <=10-char kinetic beats or stark observations at turning points.",
    });
  }
  if (d.monotonousWindows.length > 0) {
    violations.push({
      code: "MONOTONOUS_CADENCE_WINDOW",
      windows: d.monotonousWindows,
      remedy:
        "Rewrite monotonous 6-sentence spans where sentence lengths cluster tightly.",
    });
  }

  // 5. 校验欧化左分支定语密度与嵌套“的”链
  if (m.dePer100Han > gates.maxDePer100Han) {
    violations.push({
      code: "EXCESSIVE_DE_MODIFIER_DENSITY",
      actual: m.dePer100Han,
      maxAllowed: gates.maxDePer100Han,
      remedy:
        "Unpack pre-nominal 'X-de-Noun' modifiers into post-verbal clauses or plain bare nouns.",
    });
  }
  if (m.longModPerClause > gates.maxLongModPerClause) {
    violations.push({
      code: "HEAVY_LEFT_BRANCHING_MODIFIERS",
      actual: m.longModPerClause,
      maxAllowed: gates.maxLongModPerClause,
      sampleHits: d.longModifierHits.slice(0, 8),
      remedy:
        "Break >=7-char pre-de modifier chains into sequential bamboo-joint clauses.",
    });
  }
  if (m.nestedDePer1kHan > gates.maxNestedDePer1kHan) {
    violations.push({
      code: "NESTED_DE_CHAINS",
      actual: m.nestedDePer1kHan,
      maxAllowed: gates.maxNestedDePer1kHan,
      hits: d.nestedDeHits.slice(0, 8),
      remedy: "Eliminate nested 'A-de-B-de-C' structures.",
    });
  }

  // 6. 校验标点代劳语法、修辞反问、对称骨架与禁用雕花词
  if (m.emDashPer1kHan > gates.maxEmDashPer1kHan) {
    violations.push({
      code: "EM_DASH_OVERUSE",
      actual: m.emDashPer1kHan,
      maxAllowed: gates.maxEmDashPer1kHan,
      hits: d.emDashHits,
      remedy: "Replace narrative em-dashes with commas or direct clauses.",
    });
  }
  if (m.rhetoricalQuestionCount > gates.maxRhetoricalQuestionCount) {
    violations.push({
      code: "NARRATIVE_RHETORICAL_QUESTIONS",
      actual: m.rhetoricalQuestionCount,
      maxAllowed: gates.maxRhetoricalQuestionCount,
      hits: d.rhetoricalQuestionHits,
      remedy:
        "Convert paragraph-ending rhetorical questions into plain causal statements.",
    });
  }
  // 6b. 评估对称骨架与AI雕花套话密度/必改分级（与反序对比共享 not_is 家族计数）
  const rawRhetHits = scanParagraphRuleSet(d.paragraphs, rhetoricalRules, scanOpts);
  const crossCfg = lingConfig.compiledRegex.crossParagraphParallel;
  const crossHits =
    crossCfg && !disabled.has(crossCfg.id)
      ? scanCrossParagraphParallel(d.paragraphs, crossCfg, scanOpts)
      : [];

  const symFamCounts = countRuleFamily(d.symmetricHits, symmetricRules);
  const rhetFamCounts = countRuleFamily(rawRhetHits, rhetoricalRules);
  const symEval = evaluateHitsWithDensity(
    d.symmetricHits,
    symmetricRules,
    m.totalHan,
    rhetFamCounts
  );
  const rhetEval = evaluateHitsWithDensity(
    rawRhetHits,
    rhetoricalRules,
    m.totalHan,
    symFamCounts
  );
  const combinedRhetHits = [...rhetEval.hits, ...crossHits];

  const clicheEval = evaluateHitsWithDensity(d.clicheHits, clicheRules, m.totalHan);
  const activeClicheHits = clicheEval.hits;

  if (symEval.hits.length > gates.maxSymmetricSkeletonCount || symEval.hasBlocking) {
    violations.push({
      code: "MECHANICAL_SYMMETRIC_SKELETON",
      actual: symEval.hits.length,
      maxAllowed: gates.maxSymmetricSkeletonCount,
      hits: symEval.hits,
      forceSeverity: symEval.hasBlocking ? "error" : undefined,
      remedy:
        "Dismantle 'not A, but B' / 'seemingly X, actually Y' contrastive frames.",
    });
  }
  if (combinedRhetHits.length > 0) {
    violations.push({
      code: "RHETORICAL_AI_PATTERN",
      count: combinedRhetHits.length,
      hits: combinedRhetHits,
      forceSeverity: rhetEval.hasBlocking ? "error" : undefined,
      remedy:
        "Remove volume-contrast, negation-parade, reverse-not-is, or chapter-trailer summary patterns in narration.",
    });
  }
  if (activeClicheHits.length > 0) {
    violations.push({
      code: "FORBIDDEN_AI_CLICHE",
      count: activeClicheHits.length,
      hits: activeClicheHits,
      forceSeverity: clicheEval.hasBlocking ? "error" : undefined,
      remedy:
        "Remove AI micro-acting cliches, purple-prose verbs, and modern slang.",
    });
  }

  // 6c. 密度型文风探针（微动作、套式反应、动作清单、引号强调、电报体反向守卫等）
  const densityTics = runDensityTics(
    d.paragraphs,
    lingConfig,
    whitelistLiterals,
    disabled
  );
  if (densityTics.length > 0) {
    violations.push({
      code: "PROSE_DENSITY_TIC",
      count: densityTics.length,
      hits: densityTics,
      remedy:
        "Review density-flagged prose habits (micro-actions, stock reactions, quote emphasis, or telegraphic over-compression) in context.",
    });
  }

  // 6d. 模型退化与工程词泄漏检测（复读、截断、AI自指、Tier1/Tier2 工程词）
  const { degenerationHits, metaLeakHits } = runDegenerationChecks(
    rawContent,
    lingConfig,
    whitelistLiterals,
    disabled
  );
  if (degenerationHits.length > 0) {
    violations.push({
      code: "DEGENERATION_DETECTED",
      count: degenerationHits.length,
      hits: degenerationHits,
      forceSeverity: "error",
      remedy:
        "Fix hard model degeneration artifacts (verbatim loops, truncated ending, garbled chars, or AI refusal placeholders).",
    });
  }
  if (metaLeakHits.length > 0) {
    const hasTier1 = metaLeakHits.some((h) => h.level === "blocking");
    violations.push({
      code: "ENGINEERING_META_LEAK",
      count: metaLeakHits.length,
      hits: metaLeakHits,
      forceSeverity: hasTier1 ? "error" : undefined,
      remedy:
        "Purge outline/chapter engineering terms from novel prose; replace with in-world sensory time/event anchors.",
    });
  }

  if (m.formattingArtifactCount > 0) {
    violations.push({
      code: "FORMATTING_OR_LEDGER_ARTIFACTS",
      count: m.formattingArtifactCount,
      bracketNotes: d.bracketNoteHits,
      asterisks: d.asteriskHits,
      remedy: "Strip markdown asterisks and inline ledger parentheticals.",
    });
  }

  // 7. 校验段落句数聚拢度与“一句一段”机器排版连击
  if (
    m.paragraphCount >= 6 &&
    (m.sentsPerParaMean < gates.minSentsPerPara ||
      m.sentsPerParaMean > gates.maxSentsPerPara)
  ) {
    violations.push({
      code: "UNNATURAL_PARAGRAPH_DENSITY",
      actual: m.sentsPerParaMean,
      expected: [gates.minSentsPerPara, gates.maxSentsPerPara],
      remedy:
        "Group related narrative actions into 2-3 sentence paragraphs while reserving 1-sentence paragraphs for sharp beats.",
    });
  }
  if (m.maxSingleSentParaStreak > gates.maxSingleSentParaStreak) {
    violations.push({
      code: "SINGLE_SENTENCE_PARAGRAPH_STREAK",
      actual: m.maxSingleSentParaStreak,
      maxAllowed: gates.maxSingleSentParaStreak,
      remedy:
        "Break robotic one-sentence-per-line formatting by merging continuous action beats.",
    });
  }

  // 8. 若提供全书台账，联合执行硬边界、防剧透与必达锚点核验
  let boundaryReport = null;
  if (options.ledger && options.chapterNumber) {
    boundaryReport = verifyChapterBoundaries(
      rawContent,
      options.ledger,
      options.chapterNumber,
      options.previousChapterText || "",
      lingConfig
    );
    if (boundaryReport.boundaryEchoRatio > gates.maxBoundaryEchoRatio) {
      violations.push({
        code: "PREVIOUS_ENDING_ECHO",
        actual: boundaryReport.boundaryEchoRatio,
        maxAllowed: gates.maxBoundaryEchoRatio,
        remedy:
          "Advance directly from the prior chapter's final state without replaying its closing lines.",
      });
    }
    if (!boundaryReport.pass) {
      violations.push({
        code: "LEDGER_BOUNDARY_VIOLATION",
        details: boundaryReport,
        remedy:
          "Fix missing required anchors, remove future spoilers, or purge deprecated character names.",
      });
    }
    if (boundaryReport.deceasedHits && boundaryReport.deceasedHits.length > 0) {
      violations.push({
        code: "DECEASED_CHARACTER_APPEARANCE",
        count: boundaryReport.deceasedHits.length,
        hits: boundaryReport.deceasedHits,
        remedy:
          "Character is marked deceased/exited in earlier chapters; verify this is an explicit flashback or fix continuity.",
      });
    }
    if (boundaryReport.unresolvedProps && boundaryReport.unresolvedProps.length > 0) {
      violations.push({
        code: "UNRESOLVED_TACTICAL_PROP",
        count: boundaryReport.unresolvedProps.length,
        hits: boundaryReport.unresolvedProps,
        remedy:
          "Resolve or mention the planted short-term tactical prop by its deadline chapter, or mark it paid_off/abandoned in ledger.",
      });
    }
    if (boundaryReport.worldRuleHits && boundaryReport.worldRuleHits.length > 0) {
      violations.push({
        code: "WORLD_RULE_VIOLATION",
        count: boundaryReport.worldRuleHits.length,
        hits: boundaryReport.worldRuleHits,
        remedy:
          "Prose violates an immutableWorldRules forbiddenPattern in ledger.json; align with world-building constraints.",
      });
    }
  } else if (
    options.previousChapterText &&
    options.previousChapterText.trim().length > 0
  ) {
    const echoRatio = computeBoundaryEchoRatio(
      rawContent,
      options.previousChapterText,
      lingConfig
    );
    if (echoRatio > gates.maxBoundaryEchoRatio) {
      violations.push({
        code: "PREVIOUS_ENDING_ECHO",
        actual: echoRatio,
        maxAllowed: gates.maxBoundaryEchoRatio,
        remedy:
          "Advance directly from the prior chapter's final state without replaying its closing lines.",
      });
    }
  }

  // 9. 若提供本章细纲文本，执行防抄纲重叠检测
  let outlineCopyReport = null;
  if (options.outlineText) {
    outlineCopyReport = checkOutlineCopy(rawContent, options.outlineText, {
      lingConfig,
      minRun: options.outlineMinRun,
      exemptPhrases: options.outlineExemptPhrases,
    });
    if (!outlineCopyReport.pass) {
      violations.push({
        code: "OUTLINE_COPY_DETECTED",
        overlapCount: outlineCopyReport.overlapCount,
        minRun: outlineCopyReport.minRun,
        hits: outlineCopyReport.hits.slice(0, 12),
        remedy:
          "Render beats with sensory actions and dialogue instead of copying outline prose verbatim.",
      });
    }
  }

  // 10. 校验相邻引号的“短短 X 字 / 这 X 个字”字面字数宣称与实字数是否穿帮
  const charCountHits = disabled.has("char_count_claim_mismatch")
    ? []
    : checkCharCountClaims(rawContent, lingConfig, whitelistLiterals);
  if (charCountHits.length > 0) {
    violations.push({
      code: "CHAR_COUNT_CLAIM_MISMATCH",
      count: charCountHits.length,
      hits: charCountHits,
      remedy:
        "Align stated character count with the actual characters inside the adjacent quotation.",
    });
  }

  // 11. 校验同章历法日期跨度与“半个月”宣称是否自相矛盾
  const calendarHits = disabled.has("calendar_span_contradiction")
    ? []
    : checkCalendarSpanContradictions(rawContent, lingConfig);
  if (calendarHits.length > 0) {
    violations.push({
      code: "CALENDAR_SPAN_CONTRADICTION",
      count: calendarHits.length,
      hits: calendarHits,
      remedy:
        "Reconcile stated lunar month/day span with the half-month duration claim in the same chapter.",
    });
  }

  // 12. 黄金三章首屏留存专项门禁（--golden-three 开启时检查首屏前 380 字是否有对白或突发冲突）
  let goldenOpeningReport = null;
  if (options.goldenThree && !disabled.has("golden_opening_slow_start")) {
    goldenOpeningReport = checkGoldenOpeningPacing(rawContent, lingConfig);
    if (goldenOpeningReport && goldenOpeningReport.slowStart) {
      violations.push({
        code: "GOLDEN_OPENING_SLOW_START",
        details: goldenOpeningReport,
        remedy:
          "Front-load dialogue, unexpected action, or anomalous evidence within the first 380 Han characters for Golden-Three retention.",
      });
    }
  }

  // 13. 离线 280 字滑窗 AIGC 结构句式熵与虚词双侧护栏扫描
  const aigcGuardActive = Boolean(options.aigcGuard || gates.aigcGuard);
  const aigcThreshold =
    options.aigcThreshold !== undefined
      ? Number(options.aigcThreshold)
      : gates.aigcWindowThreshold !== undefined
        ? Number(gates.aigcWindowThreshold)
        : 0.5;
  const aigcReport = scanChapterAigcWindows(rawContent, {
    threshold: aigcThreshold,
    genre: effectiveGenreName,
    exemptTerms: [...characterNames, ...whitelistLiterals],
  });
  m.cadenceEntropy = aigcReport.chapterCadence.cadenceEntropy;
  m.sandwichParaRatio = aigcReport.chapterCadence.sandwichRatio;
  m.demonsPer100Han = aigcReport.chapterCadence.demonsPer100Han;
  m.maxWindowAigcRisk = aigcReport.maxWindowRisk;

  if (
    !disabled.has("cadence_template_monotony") &&
    aigcReport.monotonySpans.length > 0
  ) {
    violations.push({
      code: "CADENCE_TEMPLATE_MONOTONY",
      count: aigcReport.monotonySpans.length,
      spans: aigcReport.monotonySpans,
      forceSeverity: aigcGuardActive ? "warning" : undefined,
      remedy:
        "Break 4+ consecutive mid-attribution sandwich quotes (S) or 8+ action-colon (A) paragraphs by mixing pure narration (N) and bare-quote (Q) turns.",
    });
  }
  if (
    !disabled.has("telegraphic_modifier_stuffing") &&
    aigcReport.telegraphicSpans.length > 0
  ) {
    violations.push({
      code: "TELEGRAPHIC_MODIFIER_STUFFING",
      count: aigcReport.telegraphicSpans.length,
      windows: aigcReport.telegraphicSpans,
      forceSeverity: aigcGuardActive ? "warning" : undefined,
      remedy:
        "Over-dehydrated prose (<0.9/100 'de') with demonstrative 'zhe/na' spike and >=5-char modifier bricks triggers AIGC rebound; restore natural spoken particles.",
    });
  }
  // 朝堂权谋（historical-court）奏对引律例与分号陈词属合法语域默认豁免；非 aigcGuard 默认模式下仅在现代都市/年代及未锁题材直检中启用公文台词报警
  const isCourtExemptGenre = effectiveGenreName === "historical-court";
  const isUrbanOrEraContext =
    !effectiveGenreName ||
    effectiveGenreName === "general-clean" ||
    effectiveGenreName === "urban-realism" ||
    Boolean(subgenrePack && String(subgenrePack.id || "").startsWith("era-"));
  const bureaucraticGuardActive =
    !disabled.has("dialogue_bureaucratic_leak") &&
    !isCourtExemptGenre &&
    (aigcGuardActive || isUrbanOrEraContext);

  if (
    bureaucraticGuardActive &&
    aigcReport.bureaucraticLeaks &&
    aigcReport.bureaucraticLeaks.length > 0
  ) {
    violations.push({
      code: "DIALOGUE_BUREAUCRATIC_LEAK",
      count: aigcReport.bureaucraticLeaks.length,
      hits: aigcReport.bureaucraticLeaks,
      forceSeverity: "warning",
      remedy:
        "Replace policy document numbers, long official form titles in book-title brackets, and semicolon lists inside spoken quotes with plain vernacular speech.",
    });
  }
  if (
    !disabled.has("expository_monologue_quote") &&
    Array.isArray(aigcReport.expositoryQuotes) &&
    aigcReport.expositoryQuotes.length > 0
  ) {
    violations.push({
      code: "EXPOSITORY_MONOLOGUE_QUOTE",
      count: aigcReport.expositoryQuotes.length,
      hits: aigcReport.expositoryQuotes,
      forceSeverity: "warning",
      remedy:
        "Break 75+ char unbroken expository monologue quotes into natural give-and-take interruptions, spoken omissions, or on-page visual glances instead of reciting manuals aloud.",
    });
  }

  // 13b. 扫描基于实测对照沉淀的旁白逐栏念单据（同源复用 aigcReport.documentOcrReadouts，免误伤 0.4487 真绿锁段）与限知人物卡贴牌
  const empiricalTemplates = scanEmpiricalProseTemplates(
    d.paragraphs,
    lingConfig,
    whitelistLiterals
  );
  const canonicalOcrHits = (aigcReport.documentOcrReadouts || []).map((item) => ({
    line: item.line,
    slotCount: item.hitCount,
    matched: (item.samples || []).join(" / "),
    firstSample: (item.samples && item.samples[0]) || "",
  }));
  if (
    !disabled.has("document_ocr_readout") &&
    canonicalOcrHits.length > 0
  ) {
    violations.push({
      code: "DOCUMENT_OCR_READOUT",
      count: canonicalOcrHits.length,
      hits: canonicalOcrHits,
      forceSeverity: "warning",
      remedy:
        "Focus on the single sharpest red mark, stamp, or number on a slip/card/panel; never enumerate layout fields top-to-bottom like an OCR scanner.",
    });
  }
  if (
    (aigcGuardActive || options.goldenThree) &&
    !disabled.has("character_card_tagging") &&
    empiricalTemplates.cardHits.length > 0
  ) {
    violations.push({
      code: "CHARACTER_CARD_TAGGING",
      count: empiricalTemplates.cardHits.length,
      hits: empiricalTemplates.cardHits,
      forceSeverity: "warning",
      remedy:
        "Drop encyclopedia age+kinship/title modifiers inside limited POV ('14-year-old sister', '50-something merchant wearing a gray suit'); anchor entrances with one concrete action or detail.",
    });
  }
  if (
    !disabled.has("split_contrast_skeleton") &&
    empiricalTemplates.splitContrastHits.length > 0
  ) {
    violations.push({
      code: "SPLIT_CONTRAST_SKELETON",
      count: empiricalTemplates.splitContrastHits.length,
      hits: empiricalTemplates.splitContrastHits,
      forceSeverity: "warning",
      remedy:
        "Never disguise 'not A, but B' by splitting it across a full stop ('Not A. It is B.' / 'No A. Only B.'); drop the negative setup and state what is physically seen in plain prose.",
    });
  }
  if (
    !disabled.has("solo_clue_mutter") &&
    empiricalTemplates.soloMutterHits.length > 0
  ) {
    violations.push({
      code: "SOLO_CLUE_MUTTER",
      count: empiricalTemplates.soloMutterHits.length,
      hits: empiricalTemplates.soloMutterHits,
      forceSeverity: "warning",
      remedy:
        "Remove solitary clue-word muttering paired with somatic thriller tics ('\"Clue...\" he held his breath / fingertips went cold'); write plain, un-theatrical actions instead.",
    });
  }
  const rebirthDeclLines = Array.isArray(
    aigcReport.tropeAwakening?.allDeclarationLines
  )
    ? aigcReport.tropeAwakening.allDeclarationLines
    : Array.isArray(aigcReport.tropeAwakening?.declarationLines)
      ? aigcReport.tropeAwakening.declarationLines
      : [];
  if (
    (aigcGuardActive || options.goldenThree) &&
    !disabled.has("rebirth_synopsis_declaration") &&
    rebirthDeclLines.length > 0
  ) {
    violations.push({
      code: "REBIRTH_SYNOPSIS_DECLARATION",
      count: rebirthDeclLines.length,
      lines: rebirthDeclLines,
      forceSeverity: "warning",
      remedy:
        "Remove omniscient rebirth/transmigration synopsis declarations and never disguise them as prophetic fever-dream summaries; weave stakes and lineage strictly into live two-person dialogue and immediate advancing actions.",
    });
  }
  // 同源复用 aigcReport 的静态清点与触物追忆纯叙述团块（连续 >=3 段 NNN >=220 字），避免双正则漂移误伤真绿锁段
  const rawStaticLumps = Array.isArray(aigcReport.staticRetrospectLumps)
    ? aigcReport.staticRetrospectLumps
    : Array.isArray(aigcReport.staticLumps)
      ? aigcReport.staticLumps
      : (aigcReport.flaggedWindows || []).filter(
          (w) =>
            Array.isArray(w.blockingReasons) &&
            w.blockingReasons.includes("static_retrospect_lump")
        );
  const canonicalStaticLumps = rawStaticLumps.map((item) => {
    const startLine = Number(item.startLine ?? item.line ?? 1);
    const endLine = Math.max(startLine, Number(item.endLine ?? startLine));
    const hanChars = Number(item.hanChars ?? item.totalHan ?? 0);
    const streak = Number(
      item.paragraphCount ?? item.narrationStreak ?? item.streak ?? 3
    );
    const matchedFamilies = Array.isArray(item.matchedFamilies)
      ? item.matchedFamilies
      : Array.isArray(item.categories)
        ? item.categories
        : Array.isArray(item.matchedCategories)
          ? item.matchedCategories
          : Array.isArray(item.signals)
            ? item.signals
            : [];
    return {
      line: startLine,
      startLine,
      endLine,
      span: `L${startLine}-L${endLine}`,
      paragraphCount: streak,
      narrationStreak: streak,
      hanChars,
      familyCount: Number(item.familyCount ?? matchedFamilies.length),
      matchedFamilies,
      categories: matchedFamilies,
      samples: Array.isArray(item.samples) ? item.samples : [],
    };
  });
  if (
    !disabled.has("static_retrospect_lump") &&
    canonicalStaticLumps.length > 0
  ) {
    violations.push({
      code: "STATIC_RETROSPECT_LUMP",
      count: canonicalStaticLumps.length,
      line: canonicalStaticLumps[0].line,
      startLine: canonicalStaticLumps[0].startLine,
      endLine: canonicalStaticLumps[0].endLine,
      hits: canonicalStaticLumps,
      lumps: canonicalStaticLumps,
      forceSeverity: "warning",
      remedy:
        "Excise 3+ paragraph (>=220 Han) pure-narration static altar/drawer/toolbox inventory and object-triggered childhood/nightmare retrospect lumps; break essential stakes or craft lineage into live two-person dialogue and advancing actions.",
    });
  }
  const stageDominanceWindows = (aigcReport.flaggedWindows || []).filter(
    (w) =>
      Array.isArray(w.blockingReasons) &&
      w.blockingReasons.includes("stage_preamble_dominance")
  );
  if (
    aigcGuardActive &&
    !disabled.has("stage_preamble_dominance") &&
    stageDominanceWindows.length > 0
  ) {
    violations.push({
      code: "STAGE_PREAMBLE_DOMINANCE",
      count: stageDominanceWindows.length,
      windows: stageDominanceWindows,
      forceSeverity: "warning",
      remedy:
        "Strip repetitive stage-action colon preambles ('X did Y and said: \"...\"') and interleave at least 1-2 standalone bare-quote ('\"...\"' Q) turns every 4-5 dialogue exchanges.",
    });
  }
  if (
    (aigcGuardActive || options.goldenThree) &&
    !disabled.has("solo_opening_backstory_dump") &&
    aigcReport.openingSoloDump &&
    aigcReport.openingSoloDump.detected
  ) {
    violations.push({
      code: "SOLO_OPENING_BACKSTORY_DUMP",
      details: aigcReport.openingSoloDump,
      forceSeverity: "warning",
      remedy:
        "Avoid 4+ consecutive solo narration paragraphs dumping backstory in the first 900 Han; bring a second speaker on-stage immediately and leak context through live give-and-take dialogue.",
    });
  }
  if (
    aigcGuardActive &&
    !disabled.has("aigc_window_risk") &&
    !aigcReport.pass
  ) {
    violations.push({
      code: "AIGC_WINDOW_RISK",
      count: aigcReport.flaggedWindows.length,
      maxRisk: aigcReport.maxWindowRisk,
      threshold: aigcReport.threshold,
      windows: aigcReport.flaggedWindows,
      forceSeverity: "warning",
      remedy:
        "280-char window tripped the offline structure alarm (smoke alarm, not a detector-score predictor); read it as a reader first, then vary N/A/Q/S paragraph cadence, cut surplus 'zhe/na' and break up modifier bricks. Do not strip 'de' to lower the score.",
    });
  }

  // 14. 商业买量首章五维签约门禁（--signing-guard 开启时检查冷启动危机、恨点密度、全知剧透泄底与痛感脉冲）
  const signingGuardActive = Boolean(options.signingGuard || gates.signingGuard);
  let signingReport = null;
  if (signingGuardActive) {
    signingReport = evaluateSigningReadiness(rawContent, {
      blurbText: options.blurbText || "",
      promiseTerms: options.promiseTerms || undefined,
    });
    m.signingScore = signingReport.score;
    for (const iss of signingReport.issues) {
      if (disabled.has(iss.code.toLowerCase())) continue;
      violations.push({
        code: iss.code,
        line: iss.line,
        detail: iss.detail,
        forceSeverity: "warning",
        remedy:
          "Front-load life-or-death stakes and betrayal hate-points in the first 220-500 Han, never leak chapter walkthroughs via panels, and keep visceral emotional pulse.",
      });
    }
  }

  // 汇总需要局部动刀的精确行号手术单（供 Stage 4 qu-ai-wei 靶向手术刀消费；团块级问题保留 line..endLine 闭区间）
  const surgeryLineMap = new Map();
  const registerLineIssue = (line, tag, detail, meta = null) => {
    if (!line) return;
    const existing = surgeryLineMap.get(line) || [];
    const entry = { tag, detail };
    if (meta?.layer) entry.layer = meta.layer;
    if (meta?.level) entry.level = meta.level;
    if (meta?.review) entry.review = meta.review;
    if (Number.isFinite(meta?.endLine) && meta.endLine >= line) {
      entry.endLine = meta.endLine;
    }
    existing.push(entry);
    surgeryLineMap.set(line, existing);
  };

  registerHits.forEach((h) => registerLineIssue(h.line, h.id, h.matched, h));
  fillerHits.forEach((h) => registerLineIssue(h.line, h.id, h.matched, h));
  dialogueHits.forEach((h) => registerLineIssue(h.line, h.id, h.matched, h));
  if (m.maxPronounHeadStreak > maxPronounGate) {
    (d.pronounStreakSpans || []).forEach((sp) =>
      registerLineIssue(
        sp.startLine,
        "pronoun_head_streak",
        `${sp.streak} consecutive pronoun-initial paragraphs (lines ${sp.startLine}-${sp.endLine})`
      )
    );
  }
  continuity.ambiguityHits.forEach((h) =>
    registerLineIssue(
      h.line,
      "subject_ambiguity",
      `previous actor ${h.previousActor}: ${h.current}`
    )
  );
  continuity.openingStreaks.forEach((sp) =>
    registerLineIssue(
      sp.startLine,
      "opening_pattern_streak",
      `${sp.streak} consecutive ${sp.kind} openings (lines ${sp.startLine}-${sp.endLine})`
    )
  );
  activeClicheHits.forEach((h) => registerLineIssue(h.line, h.id, h.matched, h));
  d.emDashHits.forEach((h) => registerLineIssue(h.line, "em_dash", h.preview));
  d.rhetoricalQuestionHits.forEach((h) =>
    registerLineIssue(h.line, "rhetorical_question", h.preview)
  );
  symEval.hits.forEach((h) => registerLineIssue(h.line, h.id, h.matched, h));
  combinedRhetHits.forEach((h) =>
    registerLineIssue(h.line, h.id, h.matched, h)
  );
  densityTics.forEach((t) =>
    registerLineIssue(
      t.line,
      t.id,
      `${t.hits}x${t.perKilo ? ` (${t.perKilo}/1k)` : ""}: ${(t.samples || []).slice(0, 4).join(" / ")}`,
      t
    )
  );
  degenerationHits.forEach((h) =>
    registerLineIssue(h.line, h.id, h.matched, h)
  );
  metaLeakHits.forEach((h) => registerLineIssue(h.line, h.id, h.matched, h));
  d.nestedDeHits.forEach((h) =>
    registerLineIssue(h.line, "nested_de", h.matched)
  );
  oversizedParas.forEach((p) =>
    registerLineIssue(p.line, "oversized_paragraph", `${p.hanLen} chars`)
  );
  if (
    gates.maxFloatingDialogueCount !== undefined &&
    m.floatingDialogueCount > gates.maxFloatingDialogueCount
  ) {
    (d.floatingDialogueHits || []).forEach((h) =>
      registerLineIssue(h.line, "floating_opening_dialogue", h.preview)
    );
  }
  overloadedSentences.forEach((s) =>
    registerLineIssue(
      s.line,
      "overloaded_sentence",
      `${s.hanLen} chars / ${s.commaCount} commas: ${s.preview}`
    )
  );
  stuffingViolations.forEach((rec) => {
    const summary = [
      ...rec.bookTitleRepeats.map((r) => `${r.term}x${r.count}`),
      ...rec.compoundRepeats.map((r) => `${r.term}x${r.count}`),
      ...rec.twoCharRepeats.map((r) => `${r.term}x${r.count}`),
    ].join(", ");
    registerLineIssue(rec.line, "paragraph_term_stuffing", summary);
  });
  if (m.totalHan >= 1500 && m.maxDialogueDrySpellHan > maxDryGate) {
    (d.dialogueDrySpells || [])
      .filter((sp) => sp.hanSpan > maxDryGate)
      .forEach((sp) =>
        registerLineIssue(
          sp.startLine,
          "exposition_dialogue_drought",
          `${sp.hanSpan} chars without spoken dialogue (lines ${sp.startLine}-${sp.endLine})`
        )
      );
  }
  if (outlineCopyReport && !outlineCopyReport.pass) {
    outlineCopyReport.hits.forEach((h) =>
      registerLineIssue(
        h.line,
        "outline_copy",
        `${h.length} chars verbatim from outline line ${h.outlineLine}: ${h.matched.slice(0, 24)}`,
        { layer: "universal", level: "advisory", review: "mechanical" }
      )
    );
  }
  (d.bracketNoteHits || []).forEach((h) =>
    registerLineIssue(h.line, "ledger_bracket_note", h.matched, {
      layer: "universal",
      level: "blocking",
      review: "mechanical",
    })
  );
  (d.asteriskHits || []).forEach((h) =>
    registerLineIssue(h.line, "markdown_asterisk", h.preview || "*", {
      layer: "universal",
      level: "blocking",
      review: "mechanical",
    })
  );
  charCountHits.forEach((h) =>
    registerLineIssue(
      h.line,
      "char_count_mismatch",
      `${h.claimed} vs actual ${h.actual}: ${h.matched}`,
      { layer: "universal", level: "blocking", review: "mechanical" }
    )
  );
  (boundaryReport?.deceasedHits || []).forEach((h) =>
    registerLineIssue(
      h.line,
      "deceased_character_appearance",
      `${h.character} (${h.status} after ch${h.afterChapter ?? "?"}): ${h.matched}`,
      { layer: "project", level: "advisory", review: "semantic" }
    )
  );
  (boundaryReport?.unresolvedProps || []).forEach((p) =>
    registerLineIssue(
      1,
      "unresolved_tactical_prop",
      `${p.anchorTerm} (planted ch${p.plantedChapter ?? "?"}, mustResolveBy ch${p.mustResolveByChapter})`,
      { layer: "project", level: "advisory", review: "semantic" }
    )
  );
  (boundaryReport?.worldRuleHits || []).forEach((h) =>
    registerLineIssue(
      h.line,
      "world_rule_violation",
      `${h.id}: ${h.matched} (${h.rule})`,
      { layer: "project", level: "advisory", review: "semantic" }
    )
  );
  calendarHits.forEach((h) =>
    registerLineIssue(
      h.line,
      "calendar_span_contradiction",
      `${h.matched} (~${h.actualSpanDays}d vs ~${h.claimedDays}d)`,
      { layer: "universal", level: "advisory", review: "semantic" }
    )
  );
  if (goldenOpeningReport && goldenOpeningReport.slowStart) {
    // 区分“首屏无对白且长跨度干旱”与“已有对白但缺乏即时危机冲突信号”两类慢热原因，避免对首字左引号误报 lacks dialogue
    const goldenSummary = goldenOpeningReport.hasOpeningDialogue
      ? `first ${goldenOpeningReport.windowHan} Han has dialogue (at ${goldenOpeningReport.firstDialogueAtHan} Han) but lacks acute conflict signals (${goldenOpeningReport.conflictSignalHits}/2)`
      : `first ${goldenOpeningReport.windowHan} Han lacks dialogue (first dialogue at ${goldenOpeningReport.firstDialogueAtHan} Han)`;
    registerLineIssue(
      goldenOpeningReport.line || 1,
      "golden_opening_slow_start",
      goldenSummary,
      { layer: "universal", level: "advisory", review: "semantic" }
    );
  }
  if (
    bureaucraticGuardActive &&
    Array.isArray(aigcReport.bureaucraticLeaks)
  ) {
    aigcReport.bureaucraticLeaks.forEach((lk) =>
      registerLineIssue(
        lk.line,
        "dialogue_bureaucratic_leak",
        `${lk.kind}: ${lk.matched}`,
        { layer: "universal", level: "advisory", review: "semantic" }
      )
    );
  }
  if (
    !disabled.has("expository_monologue_quote") &&
    Array.isArray(aigcReport.expositoryQuotes)
  ) {
    aigcReport.expositoryQuotes.forEach((eq) =>
      registerLineIssue(
        eq.line,
        "expository_monologue_quote",
        `${eq.hanLen} Han unbroken expository quote: ${eq.preview}`,
        { layer: "universal", level: "advisory", review: "semantic" }
      )
    );
  }
  if (!disabled.has("document_ocr_readout")) {
    canonicalOcrHits.forEach((oh) =>
      registerLineIssue(
        oh.line,
        "document_ocr_readout",
        `${oh.slotCount} layout fields enumerated: ${oh.firstSample || oh.matched}`,
        { layer: "universal", level: "advisory", review: "semantic" }
      )
    );
  }
  if (
    (aigcGuardActive || options.goldenThree) &&
    !disabled.has("character_card_tagging")
  ) {
    empiricalTemplates.cardHits.forEach((ch) =>
      registerLineIssue(
        ch.line,
        "character_card_tagging",
        `limited-POV character-card tag: ${ch.matched}`,
        { layer: "universal", level: "advisory", review: "semantic" }
      )
    );
  }
  if (!disabled.has("split_contrast_skeleton")) {
    empiricalTemplates.splitContrastHits.forEach((sc) =>
      registerLineIssue(
        sc.line,
        "split_contrast_skeleton",
        `period-split contrast skeleton: ${sc.matched}`,
        { layer: "universal", level: "advisory", review: "semantic" }
      )
    );
  }
  if (!disabled.has("solo_clue_mutter")) {
    empiricalTemplates.soloMutterHits.forEach((sm) =>
      registerLineIssue(
        sm.line,
        "solo_clue_mutter",
        `solitary clue mutter + somatic tic: ${sm.matched}`,
        { layer: "universal", level: "advisory", review: "semantic" }
      )
    );
  }
  if (
    (aigcGuardActive || options.goldenThree) &&
    !disabled.has("rebirth_synopsis_declaration") &&
    rebirthDeclLines.length > 0
  ) {
    rebirthDeclLines.forEach((ln) =>
      registerLineIssue(
        ln,
        "rebirth_synopsis_declaration",
        `omniscient rebirth/transmigration synopsis declaration at L${ln}`,
        { layer: "universal", level: "advisory", review: "semantic" }
      )
    );
  }
  if (
    !disabled.has("static_retrospect_lump") &&
    canonicalStaticLumps.length > 0
  ) {
    canonicalStaticLumps.forEach((lp) => {
      const catNote =
        lp.categories.length > 0 ? `, signals=${lp.categories.join("+")}` : "";
      registerLineIssue(
        lp.line,
        "static_retrospect_lump",
        `static retrospect/inventory NNN lump (${lp.narrationStreak} paras, ${lp.hanChars} Han, L${lp.startLine}-L${lp.endLine}${catNote})`,
        {
          layer: "universal",
          level: "advisory",
          review: "semantic",
          endLine: lp.endLine,
        }
      );
    });
  }
  if (
    aigcGuardActive &&
    !disabled.has("stage_preamble_dominance") &&
    stageDominanceWindows.length > 0
  ) {
    stageDominanceWindows.forEach((sw) =>
      registerLineIssue(
        sw.startLine || 1,
        "stage_preamble_dominance",
        `action-colon preamble dominance (${sw.sequence}, stageColon=${sw.stageColonCount}, quoteRatio=${sw.quoteCharRatio}, L${sw.startLine}-L${sw.endLine})`,
        { layer: "universal", level: "advisory", review: "semantic" }
      )
    );
  }
  if (
    (aigcGuardActive || options.goldenThree) &&
    !disabled.has("solo_opening_backstory_dump") &&
    aigcReport.openingSoloDump &&
    aigcReport.openingSoloDump.detected
  ) {
    const od = aigcReport.openingSoloDump;
    registerLineIssue(
      od.startLine || 1,
      "solo_opening_backstory_dump",
      `${od.narrationStreak} consecutive narration blocks in opening ${od.hanChars} Han (quoteRatio=${od.quoteCharRatio}, L${od.startLine}-L${od.endLine})`,
      { layer: "universal", level: "advisory", review: "semantic" }
    );
  }
  if (aigcGuardActive) {
    aigcReport.monotonySpans.forEach((sp) =>
      registerLineIssue(
        sp.startLine,
        "cadence_template_monotony",
        `${sp.streak}x ${sp.kind} (lines ${sp.startLine}-${sp.endLine})`,
        { layer: "universal", level: "advisory", review: "semantic" }
      )
    );
    aigcReport.flaggedWindows.forEach((fw) =>
      registerLineIssue(
        fw.startLine,
        "aigc_window_risk",
        `risk=${fw.estimatedRisk} (L${fw.startLine}-L${fw.endLine}, seq=${fw.sequence}, de=${fw.dePer100}, dem=${fw.demonsPer100}): ${(fw.reasons || []).join(",") || "composite"}`,
        { layer: "universal", level: "advisory", review: "semantic" }
      )
    );
  }
  if (signingGuardActive && signingReport) {
    signingReport.issues.forEach((iss) =>
      registerLineIssue(iss.line || 1, iss.code.toLowerCase(), iss.detail, {
        layer: "universal",
        level: "advisory",
        review: "semantic",
      })
    );
  }

  const surgeryTargets = Array.from(surgeryLineMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([line, issues]) => {
      let maxEndLine = null;
      for (const iss of issues) {
        if (Number.isFinite(iss.endLine) && iss.endLine >= line) {
          maxEndLine =
            maxEndLine === null ? iss.endLine : Math.max(maxEndLine, iss.endLine);
        }
      }
      return maxEndLine !== null
        ? { line, startLine: line, endLine: maxEndLine, issues }
        : { line, issues };
    });

  // 给每条违规标注分级；默认只有 error（blocking）判失败，strict 模式下任何违规都判失败
  for (const v of violations) {
    v.severity =
      v.forceSeverity || severity.byCode.get(v.code) || severity.defaultLevel;
    v.level =
      v.severity === "error"
        ? "blocking"
        : v.severity === "warning"
          ? "advisory"
          : "info";
    delete v.forceSeverity;
  }
  const countBy = (level) => violations.filter((v) => v.severity === level).length;
  const summary = {
    error: countBy("error"),
    warning: countBy("warning"),
    info: countBy("info"),
  };
  const strict = Boolean(options.strict);
  const pass = strict ? violations.length === 0 : summary.error === 0;

  // 若提供人类参考区间，标出落在区间外的统计指标（只作对照，不判失败）
  const referenceComparison = options.reference
    ? compareWithReference(m, options.reference)
    : null;

  return {
    pass,
    mode: strict ? "strict" : "default",
    scriptVariant,
    genre: genrePack ? genrePack.id : null,
    subgenre: subgenrePack ? subgenrePack.id : null,
    preset: preset.id,
    summary,
    metrics: m,
    referenceComparison,
    boundaryReport,
    outlineCopyReport,
    aigcReport,
    signingReport,
    violationCount: violations.length,
    violations,
    surgeryTargets,
  };
}
