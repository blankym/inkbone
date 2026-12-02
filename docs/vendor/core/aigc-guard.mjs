// 零文件系统依赖的 280 字滑窗 AIGC 结构熵与词汇双侧护栏核心模块（供 Node CLI、MCP 与浏览器共用）

const RE_HAN_GLOBAL = /\p{Script=Han}/gu;
const RE_HAN_SINGLE = /\p{Script=Han}/u;
const RE_SENT_SPLIT = /[\u3002\uff01\uff1f!?]+/u;

// 引号与标点 Unicode 常量（避免代码字面量出现中文字符）
const OPEN_QUOTES = new Set(["\u201c", "\u300c", "\u300e"]);
const CLOSE_QUOTES = new Set(["\u201d", "\u300d", "\u300f"]);
const RE_QUOTE_SPAN = /\u201c[^\u201d\r\n]*\u201d|\u300c[^\u300d\r\n]*\u300d|\u300e[^\u300f\r\n]*\u300f/gu;
const RE_TRUE_SANDWICH =
  /(?:\u201c[^\u201d\r\n]+\u201d|\u300c[^\u300d\r\n]+\u300d)[^\u201c\u201d\u300c\u300d\uff1a:\r\n]{1,36}[\uff0c,]\s*(?:\u201c[^\u201d\r\n]+\u201d|\u300c[^\u300d\r\n]+\u300d)/u;
const RE_PERIOD_BEFORE_QUOTE =
  /(?<![\u201d\u300d\u300f\u201c\u300c\u300e])[\u3002\uff01\uff1f!?][^\S\r\n]*[\u201c\u300c\u300e]/gu;

// 高频网文大模型动作与转折用力过猛套词（硬生生/轰然/悍然/猛地/死死/狠狠/瞬间/当场/刹那间/下一秒/同一瞬间/话音未落/凄厉/惊骇/狂暴/暴涨/戛然而止/间不容发/生死一发/暴起/狂飙/骤然）
const RE_MELODRAMA_INTENSIFIER =
  /\u786c\u751f\u751f|\u8f70\u7136|\u608d\u7136|\u731b\u5730|\u6b7b\u6b7b|\u72e0\u72e0|\u77ac\u95f4|\u5f53\u573a|\u5239\u90a3\u95f4|\u4e0b\u4e00\u79d2|\u540c\u4e00\u77ac\u95f4|\u8bdd\u97f3\u672a\u843d|\u51c4\u5389|\u60ca\u9a87|\u72c2\u66b4|\u66b4\u6da8|\u621b\u7136\u800c\u6b62|\u95f4\u4e0d\u5bb9\u53d1|\u751f\u6b7b\u4e00\u53d1|\u66b4\u8d77|\u72c2\u98d9|\u9aa4\u7136/gu;

// 独立成段的【……】系统提示框 / 词条说明书行
const RE_STANDALONE_SYSTEM_BRACKET = /^\s*\u3010[^\u3011\r\n]{2,100}\u3011/u;

// 去括号后仍保留面板播报句式的伪叙事系统读数（已开/开启/激活 + 余命/倒计时/可用妖寿/已录/可推演/夺寿破限）
const RE_UNBRACKETED_TELEMETRY =
  /(?:\u5df2\u5f00|\u5f00\u542f|\u6fc0\u6d3b|\u53ef\u7528\u5996\u5bff|\u53ef\u7528\u5bff\u5143)[^\u3002\r\n]{0,48}(?:\u4f59\u547d|\u5012\u8ba1\u65f6|\u53ef\u7528\u5996\u5bff|\u5df2\u5f55|\u53ef\u63a8\u6f14|\u593a\u5bff\u7834\u9650)/gu;

// 已移除“高频网文人名”打分项：同一段文字只换人名，外部检测分就能跳 0.40 以上，
// 说明它量的不是写得好不好；保留它只会引导作者为躲检测器改名

// 句号收尾却接逗号提示语再开左引号的混合病句夹心（。”动作，“）与冒号空行引语（：\n“）
const RE_HYBRID_PERIOD_SANDWICH =
  /\u3002[\u201d\u300d][^\u201c\u201d\u300c\u300d\uff1a:\r\n]{1,40}[\uff0c,]\s*[\u201c\u300c]/gu;
const RE_COLON_NEWLINE_QUOTE = /[\uff1a:]\s*\r?\n+\s*[\u201c\u300c]/gu;

// 微表情舞台腔演戏词与切镜路人喷汤套话（校准自 510 条朱雀真值漏报案例）
const RE_SOMATIC_STAGE_ACTING =
  /\u773c\u795e|\u76ee\u5149|\u89c6\u7ebf|\u5634\u89d2|\u7b11\u610f|\u795e\u8272|\u8138\u8272|\u77b3\u5b54|\u5589\u7ed3|\u6307\u5c16|\u773c\u5e95|\u773c\u7738|\u7709\u5fc3|\u6df1\u5438\u4e00\u53e3\u6c14|\u5012\u5438\u4e00\u53e3|\u5fae\u772f|\u8f7b\u7b11|\u51b7\u7b11|\u72de\u7b11|\u55e4\u7b11/gu;
const RE_CUTAWAY_SPIT_TAKE =
  /\u5dee\u70b9\u628a\u4e00\u53e3|\u9f50\u9f50\u95ed\u5634|\u5012\u5438\u4e00\u53e3\u51c9\u6c14|\u5168\u573a\u6b7b\u5bc2|\u9e26\u96c0\u65e0\u58f0|\u6ee1\u8138\u4e0d\u53ef\u601d\u8bae/gu;

const CH_EXCLAIM = "\uff01";
const CH_DUNHAO = "\u3001";
const RE_EM_DASH = /\u2014\u2014/gu;

const CH_DE = "\u7684";
const CH_ZHE_DEM = "\u8fd9";
const CH_NA_DEM = "\u90a3";

// 常用语法虚词、副词、人称代词、趋向词与数量词集合（用于识别无虚词硬拼的连续实词砖块）
const FUNC_CHAR_SET = new Set(
  Array.from(
    "\u7684\u5730\u5f97\u4e86\u7740\u8fc7\u5728\u628a\u88ab\u7ed9\u8ddf\u548c\u4e0e\u53ca\u6216\u5f80\u4ece\u5230\u5411\u4e4b" +
      "\u662f\u6709\u6ca1\u4e0d\u4e5f\u90fd\u5c31\u8fd8\u53c8\u624d\u521a\u6b63\u5148\u518d\u66f4\u6700\u5f88\u633a\u592a\u771f\u53ea\u5374\u4f46" +
      "\u80fd\u4f1a\u8981\u8ba9\u53eb\u53bb\u6765\u4e0a\u4e0b\u91cc\u5916\u597d\u5feb\u6162\u65e9\u665a\u591a\u5c11\u534a\u5168\u5404\u6bcf\u67d0\u522b\u53e6\u540c\u81ea\u76f8\u4e92" +
      "\u4f60\u6211\u4ed6\u5979\u5b83\u60a8\u54b1\u8fd9\u90a3\u54ea\u8c01\u4ec0\u600e\u5417\u5427\u554a\u5462\u5457\u5566\u561b" +
      "\u4e00\u4e8c\u4e24\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d\u5341\u767e\u5343\u4e07" +
      "\u4e2a\u53ea\u5f20\u5757\u4ef6\u53e5\u58f0\u773c\u6b21\u70b9\u4e9b\u8bf4\u770b\u95ee\u60f3\u8d70"
  )
);

// 统计字符串中的有效汉字数量
function countHanChars(text) {
  const m = String(text || "").match(RE_HAN_GLOBAL);
  return m ? m.length : 0;
}

// 统计指定单字符在文本中的出现次数
function countChar(text, target) {
  let n = 0;
  const s = String(text || "");
  for (let i = 0; i < s.length; i += 1) {
    if (s[i] === target) n += 1;
  }
  return n;
}

// 识别单个正文自然段的结构句式类别：
// N = 纯叙述段；S = 居中提示语夹心对话段；Q = 首引号单轮段；A = 动作冒号引出对话段；M = 多轮冒号复合段
export function classifyParagraphCadence(paragraphText) {
  const p = String(paragraphText || "").trim();
  if (!p) return "N";
  let openCount = 0;
  for (const ch of p) {
    if (OPEN_QUOTES.has(ch)) openCount += 1;
  }
  if (openCount === 0) return "N";
  if (RE_TRUE_SANDWICH.test(p)) return "S";
  if (openCount >= 2) return "M";
  if (OPEN_QUOTES.has(p[0])) return "Q";
  return "A";
}

// 计算五类段落结构（N / A / Q / S / M）的香农熵
export function computeCadenceEntropy(types) {
  if (!types || types.length === 0) return 0;
  const counts = { N: 0, A: 0, Q: 0, S: 0, M: 0 };
  for (const t of types) {
    const key = counts[t] !== undefined ? t : "N";
    counts[key] += 1;
  }
  const total = types.length;
  let ent = 0;
  for (const v of Object.values(counts)) {
    if (v > 0) {
      const p = v / total;
      ent -= p * Math.log(p);
    }
  }
  return Number(ent.toFixed(4));
}

// 扫描连续 >=6 个实词汉字无虚词缓冲硬拼成的修饰语砖块（每千字频次及样例）
export function measureCompoundBricks(text, exemptTerms = []) {
  let masked = String(text || "");
  for (const term of exemptTerms || []) {
    if (term && term.length >= 2) {
      masked = masked.split(term).join(" ");
    }
  }
  const nh = Math.max(countHanChars(masked), 1);
  let curLen = 0;
  let buf = "";
  let bricks = 0;
  const samples = [];
  for (const ch of masked) {
    if (RE_HAN_SINGLE.test(ch) && !FUNC_CHAR_SET.has(ch)) {
      curLen += 1;
      buf += ch;
    } else {
      if (curLen >= 6) {
        bricks += 1;
        if (samples.length < 5) samples.push(buf);
      }
      curLen = 0;
      buf = "";
    }
  }
  if (curLen >= 6) {
    bricks += 1;
    if (samples.length < 5) samples.push(buf);
  }
  return {
    bricks,
    brickPer1k: Number(((bricks * 1000) / nh).toFixed(2)),
    samples,
  };
}

// 提取带原始行号的正文自然段列表（跳过空行、Markdown 标题与分隔线）
export function extractNumberedParagraphs(rawContent) {
  const lines = String(rawContent || "").split(/\r?\n/u);
  const out = [];
  for (let idx = 0; idx < lines.length; idx += 1) {
    const trimmed = lines[idx].trim();
    if (!trimmed) continue;
    if (trimmed.startsWith("#") || /^(?:-{3,}|\*{3,}|_{3,})$/u.test(trimmed)) continue;
    const hanLen = countHanChars(trimmed);
    if (hanLen === 0) continue;
    out.push({
      line: idx + 1,
      text: trimmed,
      hanLen,
      cadenceType: classifyParagraphCadence(trimmed),
    });
  }
  return out;
}

// 计算单个窗口的离线结构与词汇报警分（0.50 为报警线；只是烟雾报警器，不预测外部 AIGC 检测分）
export function evaluateWindowSlice(paras, exemptTerms = []) {
  const joined = paras.map((p) => p.text).join("\n");
  const totalHan = Math.max(
    paras.reduce((acc, p) => acc + p.hanLen, 0),
    1
  );
  const types = paras.map((p) => p.cadenceType);
  const nPara = paras.length;
  const sCount = types.filter((t) => t === "S").length;
  const aCount = types.filter((t) => t === "A" || t === "M").length;
  const nCount = types.filter((t) => t === "N").length;
  const qCount = types.filter((t) => t === "Q").length;

  const sandwichRatio = sCount / nPara;
  const cadenceEntropy = computeCadenceEntropy(types);

  // 统计连续夹心段与连续动作冒号段的最大连击数
  let maxSandwichStreak = 0;
  let maxActionColonStreak = 0;
  let curS = 0;
  let curA = 0;
  for (const t of types) {
    curS = t === "S" ? curS + 1 : 0;
    curA = t === "A" ? curA + 1 : 0;
    if (curS > maxSandwichStreak) maxSandwichStreak = curS;
    if (curA > maxActionColonStreak) maxActionColonStreak = curA;
  }

  // 统计引号外叙述层的“这/那”与“的”，但以整窗有效汉字为分母，避免高对白段因叙述字数过少产生小分母放大误报
  const dePer100 = Number(((countChar(joined, CH_DE) * 100) / totalHan).toFixed(2));
  const narrationOnly = joined.replace(RE_QUOTE_SPAN, " ");
  const narrHan = countHanChars(narrationOnly);
  const narrDePer100 =
    narrHan >= 80
      ? Number(((countChar(narrationOnly, CH_DE) * 100) / narrHan).toFixed(2))
      : dePer100;
  const demonsPer100 = Number(
    (
      ((countChar(narrationOnly, CH_ZHE_DEM) + countChar(narrationOnly, CH_NA_DEM)) *
        100) /
      totalHan
    ).toFixed(2)
  );

  const quotedMatches = joined.match(RE_QUOTE_SPAN) || [];
  const quotedHan = quotedMatches.reduce((acc, q) => acc + countHanChars(q), 0);
  const quoteCharRatio = Number((quotedHan / totalHan).toFixed(3));

  const sents = joined
    .split(RE_SENT_SPLIT)
    .map((s) => countHanChars(s))
    .filter((len) => len > 0);
  const sentMean =
    sents.length > 0
      ? Number((sents.reduce((a, b) => a + b, 0) / sents.length).toFixed(1))
      : totalHan;
  const paraMean = Number((totalHan / nPara).toFixed(1));
  const paraVariance =
    paras.reduce((acc, p) => acc + (p.hanLen - totalHan / nPara) ** 2, 0) /
    Math.max(1, nPara);
  const paraLenCV = Number(
    (Math.sqrt(paraVariance) / Math.max(1, totalHan / nPara)).toFixed(3)
  );

  const periodQuoteMatches = joined.match(RE_PERIOD_BEFORE_QUOTE) || [];
  const periodQuoteCount = periodQuoteMatches.length;
  const hybridSandwichCount = (joined.match(RE_HYBRID_PERIOD_SANDWICH) || []).length;
  const colonNewlineCount = (joined.match(RE_COLON_NEWLINE_QUOTE) || []).length;
  const exclaimPer100 = Number(
    ((countChar(joined, CH_EXCLAIM) * 100) / totalHan).toFixed(2)
  );
  const dunhaoPer100 = Number(
    ((countChar(joined, CH_DUNHAO) * 100) / totalHan).toFixed(2)
  );
  const dashCount = (joined.match(RE_EM_DASH) || []).length;

  // 计算 80 汉字局部滑窗不重复率 MATTR-80（大模型受重复惩罚驱动大量替换同义词导致 MATTR-80 >0.855，真人自然复现核心词通常 <=0.83）
  const hanSeq = joined.match(RE_HAN_GLOBAL) || [];
  let ttrSum = 0;
  let ttrWindows = 0;
  for (let idx = 0; idx + 80 <= hanSeq.length; idx += 20) {
    ttrSum += new Set(hanSeq.slice(idx, idx + 80)).size / 80;
    ttrWindows += 1;
  }
  const mattr80 = Number(
    (
      ttrWindows > 0
        ? ttrSum / ttrWindows
        : new Set(hanSeq).size / Math.max(1, hanSeq.length)
    ).toFixed(3)
  );

  const rawBricks = measureCompoundBricks(narrationOnly, exemptTerms);
  const brickSamples = rawBricks.samples;
  const brickPer1k = Number(((rawBricks.bricks * 1000) / totalHan).toFixed(2));

  // 统计叙述层用力过猛套词密度、微表情舞台腔与切镜套话（离线报警特征，跨书验证对外部检测分没有稳定预测力）
  const intensifierMatches = narrationOnly.match(RE_MELODRAMA_INTENSIFIER) || [];
  const intensifierHits = intensifierMatches.length;
  const intensifierPer1k = Number(((intensifierHits * 1000) / totalHan).toFixed(2));
  const somaticHits = (narrationOnly.match(RE_SOMATIC_STAGE_ACTING) || []).length;
  const somaticPer1k = Number(((somaticHits * 1000) / totalHan).toFixed(2));
  const cutawayHits = (narrationOnly.match(RE_CUTAWAY_SPIT_TAKE) || []).length;
  const systemBracketLines = paras.filter((p) =>
    RE_STANDALONE_SYSTEM_BRACKET.test(p.text)
  ).length;
  const telemetryHits = (narrationOnly.match(RE_UNBRACKETED_TELEMETRY) || []).length;
  const nRatio = nCount / nPara;
  const isNarrationWall = nPara >= 5 && nRatio >= 0.8 && quoteCharRatio < 0.14;
  const isUniformChunk = nPara >= 5 && paraMean >= 55 && paraLenCV < 0.24;

  // “的”字偏离惩罚：真值回归证实人类名家常用 2.5%-5.0% 的“的”，仅拦截 <1.25 的去味过猛脱水与 >5.5 的极端欧化堆叠
  let dePenalty = 0;
  if (dePer100 < 1.25) {
    dePenalty = (1.25 - dePer100) * 0.055;
  } else if (narrDePer100 > 5.5) {
    dePenalty = (narrDePer100 - 5.5) * 0.03;
  }

  const sExcess = Math.max(0, sandwichRatio - 0.34);
  const demExcess = Math.max(0, demonsPer100 - 1.15);
  const brickExcess = Math.max(0, brickPer1k - 14.0);
  const entDeficit = Math.max(0, 0.9 - cadenceEntropy);
  const paraExcess = Math.max(0, paraMean - 85.0);
  const sentExcess = Math.max(0, sentMean - 38.0);
  const intensifierExcess = Math.max(0, intensifierPer1k - 4.0);
  const somaticExcess = Math.max(0, somaticPer1k - 5.5);
  const exclaimExcess = Math.max(0, exclaimPer100 - 0.42);
  const dunhaoExcess = Math.max(0, dunhaoPer100 - 0.38);
  const mattr80Excess = Math.max(0, mattr80 - 0.855);
  const uniformDeficit = isUniformChunk ? (0.24 - paraLenCV) * 0.42 : 0;

  const rawScore =
    0.368 +
    dePenalty +
    sExcess * 0.18 +
    (maxSandwichStreak >= 3 ? (maxSandwichStreak - 2) * 0.038 : 0) +
    (maxActionColonStreak >= 6 ? 0.045 : 0) +
    demExcess * 0.048 +
    brickExcess * 0.003 +
    entDeficit * 0.048 +
    paraExcess * 0.001 +
    sentExcess * 0.0022 +
    periodQuoteCount * 0.045 +
    hybridSandwichCount * 0.042 +
    colonNewlineCount * 0.065 +
    intensifierExcess * 0.0145 +
    somaticExcess * 0.0095 +
    cutawayHits * 0.07 +
    systemBracketLines * 0.055 +
    telemetryHits * 0.085 +
    exclaimExcess * 0.12 +
    dunhaoExcess * 0.085 +
    mattr80Excess * 1.35 +
    (dashCount >= 2 ? 0.04 : 0) +
    uniformDeficit +
    (isNarrationWall ? 0.042 : 0);

  const estimatedRisk = Number(Math.min(0.95, Math.max(0.22, rawScore)).toFixed(4));

  const reasons = [];
  if (periodQuoteCount > 0) reasons.push("period_before_quote");
  if (hybridSandwichCount > 0) reasons.push("hybrid_period_sandwich");
  if (colonNewlineCount > 0) reasons.push("colon_newline_quote");
  if (maxSandwichStreak >= 3 || sandwichRatio >= 0.5) reasons.push("sandwich_overload");
  if (maxActionColonStreak >= 6) reasons.push("action_colon_wall");
  if (nPara >= 4 && cadenceEntropy < 0.8) reasons.push("low_cadence_entropy");
  if (isNarrationWall) reasons.push("narration_wall");
  if (isUniformChunk) reasons.push("uniform_paragraph_length");
  if (mattr80 > 0.87) reasons.push("synonym_diversity_inflation");
  if (intensifierHits >= 3 && intensifierPer1k > 7.5) {
    reasons.push("melodrama_intensifier_stack");
  }
  if (somaticHits >= 3 && somaticPer1k > 8.0) {
    reasons.push("somatic_stage_acting");
  }
  if (cutawayHits >= 1) reasons.push("cutaway_bystander_cliche");
  if (systemBracketLines >= 2) reasons.push("system_bracket_spam");
  if (telemetryHits >= 1) reasons.push("unbracketed_system_telemetry");
  if (exclaimPer100 > 0.45) reasons.push("exclamation_overload");
  if (dunhaoPer100 > 0.45) reasons.push("dunhao_enumeration_overload");
  if (dePer100 < 1.05 && (demonsPer100 > 1.15 || brickPer1k > 14)) {
    reasons.push("de_starvation_rebound");
  }
  if (narrDePer100 > 5.5) reasons.push("excessive_de_density");
  if (demonsPer100 > 1.45) reasons.push("demonstrative_spike");
  if (brickPer1k > 18) reasons.push("compound_modifier_bricks");
  if (paraMean > 90) reasons.push("oversized_paragraph_mean");

  return {
    startLine: paras[0].line,
    endLine: paras[paras.length - 1].line,
    paragraphCount: nPara,
    hanChars: totalHan,
    sequence: types.join(""),
    estimatedRisk,
    mattr80,
    dePer100,
    demonsPer100,
    sandwichRatio: Number(sandwichRatio.toFixed(3)),
    maxSandwichStreak,
    maxActionColonStreak,
    cadenceEntropy,
    quoteCharRatio,
    paraMean,
    paraLenCV,
    sentMean,
    brickPer1k,
    brickSamples,
    intensifierHits,
    intensifierPer1k,
    somaticHits,
    somaticPer1k,
    systemBracketLines,
    telemetryHits,
    exclaimPer100,
    dunhaoPer100,
    hybridSandwichCount,
    colonNewlineCount,
    periodQuoteCount,
    reasons,
  };
}

// 对整章执行滑窗 AIGC 结构与词汇风险扫描（默认 6 段一窗、步长 2 段，贴合 250-350 字检测粒度）
export function scanChapterAigcWindows(rawContent, options = {}) {
  const paras = extractNumberedParagraphs(rawContent);
  const threshold = options.threshold !== undefined ? Number(options.threshold) : 0.5;
  const windowParas = options.windowParas || 6;
  const stride = options.stride || 2;
  const minWindowHan = options.minWindowHan || 180;
  const exemptTerms = options.exemptTerms || [];

  if (paras.length === 0) {
    return {
      pass: true,
      threshold,
      overallRisk: 0,
      maxWindowRisk: 0,
      worstWindow: null,
      chapterCadence: {
        sequence: "",
        cadenceEntropy: 0,
        sandwichRatio: 0,
        maxSandwichStreak: 0,
        maxActionColonStreak: 0,
        demonsPer100Han: 0,
        brickPer1kHan: 0,
      },
      windows: [],
      flaggedWindows: [],
      mergedSegments: [],
      monotonySpans: [],
      telegraphicSpans: [],
    };
  }

  const chapterEval = evaluateWindowSlice(paras, exemptTerms);

  // 1. 按 ~240 有效汉字（约 280 总字符）切分不重叠微窗口，并把相邻同为报警或同为正常的窗口合并成段
  const targetMicroHan = options.targetMicroHan || 240;
  const microWindows = [];
  let buf = [];
  let bufHan = 0;
  for (const p of paras) {
    buf.push(p);
    bufHan += p.hanLen;
    if (bufHan >= targetMicroHan) {
      microWindows.push(evaluateWindowSlice(buf, exemptTerms));
      buf = [];
      bufHan = 0;
    }
  }
  if (buf.length > 0) {
    if (bufHan >= 120 || microWindows.length === 0) {
      microWindows.push(evaluateWindowSlice(buf, exemptTerms));
    } else {
      // 尾段过短时并入最后一段重算
      const prevStart = microWindows[microWindows.length - 1].startLine;
      const tailParas = paras.filter((p) => p.line >= prevStart);
      microWindows[microWindows.length - 1] = evaluateWindowSlice(tailParas, exemptTerms);
    }
  }

  const mergedSegments = [];
  for (const mw of microWindows) {
    const isFlagged = mw.estimatedRisk >= threshold;
    const prev = mergedSegments[mergedSegments.length - 1];
    if (prev && prev.flagged === isFlagged) {
      const combHan = prev.hanChars + mw.hanChars;
      prev.estimatedRisk = Number(
        (
          (prev.estimatedRisk * prev.hanChars + mw.estimatedRisk * mw.hanChars) /
          Math.max(1, combHan)
        ).toFixed(4)
      );
      prev.hanChars = combHan;
      prev.endLine = mw.endLine;
      for (const r of mw.reasons) {
        if (!prev.reasons.includes(r)) prev.reasons.push(r);
      }
    } else {
      mergedSegments.push({
        order: mergedSegments.length + 1,
        flagged: isFlagged,
        estimatedRisk: mw.estimatedRisk,
        hanChars: mw.hanChars,
        startLine: mw.startLine,
        endLine: mw.endLine,
        reasons: [...mw.reasons],
      });
    }
  }
  // 2. 重叠滑窗扫描，确保跨微窗口边界的连续夹心或修饰砖块不漏检
  const windows = [];
  if (paras.length <= windowParas) {
    windows.push(chapterEval);
  } else {
    for (let i = 0; i <= paras.length - windowParas; i += stride) {
      const slice = paras.slice(i, i + windowParas);
      const w = evaluateWindowSlice(slice, exemptTerms);
      if (w.hanChars >= minWindowHan) windows.push(w);
    }
    // 确保章末最后 windowParas 段也被完整覆盖
    if ((paras.length - windowParas) % stride !== 0) {
      const tailSlice = paras.slice(paras.length - windowParas);
      const tailW = evaluateWindowSlice(tailSlice, exemptTerms);
      if (tailW.hanChars >= minWindowHan) windows.push(tailW);
    }
  }

  let worstWindow = null;
  for (const w of windows) {
    if (!worstWindow || w.estimatedRisk > worstWindow.estimatedRisk) {
      worstWindow = w;
    }
  }

  const flaggedWindows = windows.filter((w) => w.estimatedRisk >= threshold);

  // 提取全章级连续句式同构区间（S 连击 >= 4 或 A 连击 >= 8，用于默认审计高置信告警）
  const monotonySpans = [];
  let curType = "";
  let streakStartIdx = 0;
  let streakLen = 0;
  const flushStreak = (endIdx) => {
    if (
      (curType === "S" && streakLen >= 4) ||
      (curType === "A" && streakLen >= 8)
    ) {
      monotonySpans.push({
        kind: curType === "S" ? "sandwich_quote_streak" : "action_colon_streak",
        streak: streakLen,
        startLine: paras[streakStartIdx].line,
        endLine: paras[endIdx].line,
      });
    }
  };
  for (let i = 0; i < paras.length; i += 1) {
    const t = paras[i].cadenceType;
    if (t === curType) {
      streakLen += 1;
    } else {
      if (streakLen > 0) flushStreak(i - 1);
      curType = t;
      streakStartIdx = i;
      streakLen = 1;
    }
  }
  if (streakLen > 0) flushStreak(paras.length - 1);

  // 提取极端“去味反弹”脱水区间（的<0.95 且 叙述层指示词这/那>1.45 且 实词砖块>14）
  const telegraphicSpans = windows.filter(
    (w) => w.dePer100 < 0.95 && w.demonsPer100 > 1.45 && w.brickPer1k > 14
  );

  return {
    pass: flaggedWindows.length === 0,
    threshold,
    overallRisk: chapterEval.estimatedRisk,
    maxWindowRisk: worstWindow ? worstWindow.estimatedRisk : chapterEval.estimatedRisk,
    worstWindow,
    chapterCadence: {
      sequence: chapterEval.sequence,
      cadenceEntropy: chapterEval.cadenceEntropy,
      sandwichRatio: chapterEval.sandwichRatio,
      maxSandwichStreak: chapterEval.maxSandwichStreak,
      maxActionColonStreak: chapterEval.maxActionColonStreak,
      demonsPer100Han: chapterEval.demonsPer100,
      brickPer1kHan: chapterEval.brickPer1k,
    },
    windows,
    flaggedWindows,
    mergedSegments,
    monotonySpans,
    telegraphicSpans,
  };
}
