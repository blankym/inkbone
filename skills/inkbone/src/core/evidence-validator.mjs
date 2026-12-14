// 校验审稿编辑输出的 JSON 报告是否严格具备原文举证且未越权干预纯文笔风格（注释外零汉字字面量）

// 命中词前紧邻窗口内的删减/批评动词（如：删掉冗余形容词、砍掉套路比喻、忌空洞修辞）
const RE_TRIM_CRITIQUE_PREFIX =
  /\u5220|\u780d|\u53bb|\u5254|\u51cf|\u5c11|\u5197\u4f59|\u5806\u780c|\u6ee5\u7528|\u5957\u8def|\u7a7a\u6d1e|\u5851\u6599|\u6d6e\u5938|\u8fc7\u5ea6|\u8fc7\u591a|\u8fc7\u5bc6|\u5fcc|\u7981|\u52ff|\u4e0d\u8981|\u907f\u514d|\u6212|\u5265\u79bb|\u6e05\u7406|\u6d17\u6389/u;

// 命中词后紧邻窗口内的贬义诊断词（如：形容词堆砌、比喻泛滥、修辞冗余）
const RE_TRIM_CRITIQUE_SUFFIX =
  /\u5806\u780c|\u5197\u4f59|\u8fc7\u591a|\u8fc7\u5bc6|\u6ee5\u7528|\u6cdb\u6ee5|\u5957\u8def|\u5851\u6599|\u6d6e\u5938|\u751f\u786c/u;

// 正向鼓吹雕花动词（一旦在邻域同时出现增加/丰富/补充/强化/渲染等，立即按越权雕花拦截）
const RE_ADD_STYLE_CUE =
  /\u589e\u52a0|\u8865\u5145|\u4e30\u5bcc|\u5f3a\u5316|\u52a0\u5165|\u591a\u5199|\u591a\u52a0|\u591a\u7528|\u6e32\u67d3|\u63d0\u5347|\u589e\u5f3a|\u6dfb/u;

// 本身即属抱怨文笔素淡、变相索要雕花的固定禁用口令（画面感不足 / 词汇平淡 / 升级动词）
const RE_INHERENT_STYLE_DEMAND =
  /^(?:\u753b\u9762\u611f\u4e0d\u8db3|\u8bcd\u6c47\u5e73\u6de1|\u5347\u7ea7\u52a8\u8bcd)$/u;

// 判断单处禁用词命中是否属于“要求删砍冗余修饰”的合法去 AI 批评（而非要求增加五感/丰富形容词）
function isLegitimateTrimCritique(fullText, matchIndex, keyword) {
  if (RE_INHERENT_STYLE_DEMAND.test(keyword)) {
    return false;
  }
  const beforeSlice = Array.from(fullText.slice(0, matchIndex));
  const afterSlice = Array.from(fullText.slice(matchIndex + keyword.length));
  const prefix8 = beforeSlice.slice(-8).join("");
  const suffix6 = afterSlice.slice(0, 6).join("");
  const localWindow = `${prefix8}${keyword}${suffix6}`;

  if (RE_ADD_STYLE_CUE.test(localWindow)) {
    return false;
  }
  return (
    RE_TRIM_CRITIQUE_PREFIX.test(prefix8) ||
    RE_TRIM_CRITIQUE_SUFFIX.test(suffix6)
  );
}

// 扫描审稿意见文本中的越权文风雕花指令，返回首个违规关键词（无违规返回 null）
function findBannedStyleInterference(texts, bannedKeywords) {
  for (const rawText of texts) {
    const text = String(rawText || "");
    if (!text) continue;
    for (const banned of bannedKeywords || []) {
      if (!banned) continue;
      let fromIdx = 0;
      while (fromIdx < text.length) {
        const hitIdx = text.indexOf(banned, fromIdx);
        if (hitIdx === -1) break;
        if (!isLegitimateTrimCritique(text, hitIdx, banned)) {
          return banned;
        }
        fromIdx = hitIdx + banned.length;
      }
    }
  }
  return null;
}

export function validateEvidenceReview(
  chapterText,
  reviewPayload,
  customLingConfig
) {
  const cfg = customLingConfig;
  if (!cfg) {
    throw new Error("linguisticsConfig is required for validateEvidenceReview.");
  }
  const allowedCategories = new Set(cfg.allowedReviewCategories);
  const bannedKeywords = cfg.bannedStyleReviewKeywords;
  const quoteRequiredCategories = new Set(cfg.quoteRequiredCategories || []);

  const issues = [];
  if (!reviewPayload || !Array.isArray(reviewPayload.items)) {
    return {
      valid: false,
      issues: [{ code: "INVALID_SCHEMA", detail: "Missing items array." }],
    };
  }

  const normalizedChapter = chapterText.replace(/\s+/gu, "");

  reviewPayload.items.forEach((item, index) => {
    // 1. 检查审稿分类是否在允许的客观事实与因果维度内
    if (!allowedCategories.has(item.category)) {
      issues.push({
        index,
        code: "UNAUTHORIZED_REVIEW_CATEGORY",
        category: item.category,
      });
    }

    // 2. 非 pass 项与读者反应项必须附带可在正文中逐字定位的真实 quote（防审稿幻觉）
    const quoteRequired =
      item.severity === "error" ||
      item.severity === "warning" ||
      quoteRequiredCategories.has(item.category);
    if (quoteRequired) {
      if (!item.quote || typeof item.quote !== "string" || !item.quote.trim()) {
        issues.push({
          index,
          code: "MISSING_EVIDENCE_QUOTE",
          severity: item.severity,
        });
      } else {
        const normalizedQuote = item.quote.replace(/\s+/gu, "");
        if (!normalizedChapter.includes(normalizedQuote)) {
          issues.push({
            index,
            code: "HALLUCINATED_QUOTE_NOT_IN_TEXT",
            quote: item.quote.slice(0, 60),
          });
        }
      }
    }

    // 3. 同步扫描 description 与 fix 字段：拦截“增加五感/丰富形容词/升级动词”等越权雕花指令，但放行“删掉冗余形容词”等去 AI 批评
    const violatedKeyword = findBannedStyleInterference(
      [item.description, item.fix],
      bannedKeywords
    );
    if (violatedKeyword) {
      issues.push({
        index,
        code: "BANNED_STYLE_INTERFERENCE",
        matchedKeyword: violatedKeyword,
      });
    }
  });

  return {
    valid: issues.length === 0,
    checkedCount: reviewPayload.items.length,
    issues,
  };
}
