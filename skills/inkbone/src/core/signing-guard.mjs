// 零文件系统依赖的商业买量首章与黄金三章签约评估核心模块（七猫 / 番茄直投标准）
// 代码本体严格保持零中文字符字面量，所有词表统一采用 Unicode 转义序列

const RE_HAN_GLOBAL = /\p{Script=Han}/gu;
const RE_QUOTE_SPAN = /\u201c[^\u201d\r\n]*\u201d|\u300c[^\u300d\r\n]*\u300d|\u300e[^\u300f\r\n]*\u300f/gu;

// 1. 致命生存危机、暴力对抗与灾变信号词（死/杀/血/尸/伤/断/碎/毒/冻/寒/饿/兽/怪/诡/灾/逃/踹/砸/刀/剑/枪/炸/裂/塌/灭/亡/命/危/绝境/倒计时/活不过）
const RE_SURVIVAL_CRISIS =
  /\u6b7b|\u6740|\u8840|\u5c38|\u4f24|\u65ad|\u788e|\u6bd2|\u51bb|\u5bd2|\u997f|\u517d|\u602a|\u8be1|\u707e|\u9003|\u8e39|\u7838|\u5200|\u5251|\u67aa|\u70b8|\u88c2|\u584c|\u706d|\u4ea1|\u547d|\u5371|\u7edd\u5883|\u5012\u8ba1\u65f6|\u6d3b\u4e0d\u8fc7/gu;

// 2. 强恨点、背叛抛弃与生存剥夺信号词（弃/滚/抢/夺/逼/债/封/抓/囚/叛/害/坑/冤/贱/废/退婚/除名/顶罪/背锅/抽干/挖/克扣/霸占/推出去）
const RE_BETRAYAL_HATE =
  /\u5f03|\u6eda|\u62a2|\u593a|\u903c|\u503a|\u5c01|\u6293|\u56da|\u53db|\u5bb3|\u5751|\u51a4|\u8d31|\u5e9f|\u9000\u5a5a|\u9664\u540d|\u9876\u7f6a|\u80cc\u9505|\u62bd\u5e72|\u6316|\u514b\u6263|\u9738\u5360|\u63a8\u51fa\u53bb/gu;

// 3. 劝退买量读者的家长里短/琐碎杂务开局信号词（房租/水电费/电表/五毛/旧货铺/修配/电饭煲/吹风机/瓜子/泡茶/早饭/打卡/余烬拨平/吹干墨迹）
const RE_MUNDANE_OPENING =
  /\u623f\u79df|\u6c34\u7535\u8d39|\u7535\u8868|\u4e94\u6bdb|\u65e7\u8d27\u94fa|\u4fee\u914d|\u7535\u996d\u7172|\u5439\u98ce\u673a|\u74dc\u5b50|\u6ce1\u8336|\u65e9\u996d|\u6253\u5361|\u4f59\u70ec|\u5439\u5e72\u58a8\u8ff9/gu;

// 4. 开篇前 1200 字金手指“全知攻略说明书”泄底模式（提前预告几分钟后谁到场、给多少钱或准爆什么结果）
const RE_WALKTHROUGH_SPOILER_BLOCK =
  /(?:\u6298\u4ef7\u5355|\u8d26\u5355|\u9762\u677f|\u63d0\u793a|\u5149\u5e55|\u7cfb\u7edf|\u5b57\u6761|\u8bb0\u5fc6)[\s\S]{0,240}(?:\u5206\u949f\u540e|\u5206\u534a\u949f\u540e|\u79d2\u540e|\u523b\u949f\u540e)[\s\S]{0,160}(?:\u5835\u4f4f|\u8d76\u5230|\u6740\u5230|\u8e39\u95e8|\u5305\u6284|\u73b0\u94b1|\u624b\u5de5\u8d39|\u8d4f\u91d1|\u5956\u52b1)/u;
const RE_SCHEDULED_PREDICTION =
  /[\u96f6\u4e00\u4e8c\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d\u5341\u4e24\u534a0-9]+(?:\u5206\u949f|\u5206\u534a\u949f|\u523b\u949f)(?:\u540e)?[^\u3002\uff01\uff1f\r\n]{0,18}(?:\u51c6\u7206|\u5835\u4f4f|\u5fc5\u6b7b|\u6740\u5230|\u5305\u6284)/gu;

// 5. 生理痛感、狠劲与强烈主观情绪词 vs 喝茶嗑瓜子监控闲适词
const RE_VISCERAL_PULSE =
  /\u75bc|\u75db|\u51b7|\u5bd2|\u70eb|\u9ebb|\u6296|\u5598|\u54b3\u8840|\u54ac\u7259|\u6525|\u6b7b|\u6d3b|\u6068|\u6012|\u6740|\u62fc|\u6eda|\u8840|\u547d|\u75af|\u72e0|\u8d4c|\u997f|\u6e34|\u7a92\u606f|\u88c2|\u7838/gu;
const RE_LEISURE_STAGE =
  /\u55d1\u8d77?\u74dc\u5b50|\u559d\u4e86?\u53e3(?:\u51c9\u6c34|\u51c9\u8336|\u8336\u6c34)|\u5012\u4e86?\u7eb8\u676f|\u62ff\u62b9\u5e03\u64e6|\u6162\u60a0\u60a0/gu;

// 6. 序列/战力/职级/核心战利品晋升锚点（兼顾高武序列与写实年代职级晋升：序列/阶/重/突破/觉醒/晋升/三级工/破格/转正/提拔/攻关组/正式编/加订/追加）
const RE_PROGRESSION_PAYOFF =
  /\u5e8f\u5217|\u4e00\u9636|\u4e8c\u9636|\u4e00\u91cd|\u4e8c\u91cd|\u7a81\u7834|\u89c9\u9192|\u664b\u5347|\u541e\u566c|\u5438\u6536|\u6e90\u8d28|\u6676\u6838|\u57fa\u56e0|\u8bcd\u6761|\u6743\u9650|\u6c14\u8840|\u5200\u610f|\u6218\u529b|\u4e09\u7ea7\u5de5|\u4e94\u7ea7\u5de5|\u516b\u7ea7\u5de5|\u7834\u683c|\u8f6c\u6b63|\u63d0\u62d4|\u5347\u804c|\u653b\u5173\u7ec4|\u6b63\u5f0f\u7f16|\u52a0\u8ba2|\u8ffd\u52a0/gu;

// 7. 反杀爽点与实质战利品/打脸追赃兑现信号（兼顾生死反杀与写实追责：反杀/毙命/到账/认怂/认栽/赔罪/欠条/字据/停职/清退/开除/撤职/抓现行/账清/两清）
const RE_COUNTER_PAYOFF =
  /\u53cd\u6740|\u6bd9\u547d|\u65a9\u6740|\u8f70\u6740|\u9707\u788e|\u5230\u8d26|\u6218\u5229\u54c1|\u641c\u51fa|\u8dea\u4e0b|\u6c42\u9976|\u7834\u5c40|\u7834\u9650|\u8ba4\u6002|\u8ba4\u683d|\u8d54\u7f6a|\u8d54\u793c|\u6b20\u6761|\u5b57\u636e|\u505c\u804c|\u6e05\u9000|\u5f00\u9664|\u64a4\u804c|\u6293\u73b0\u884c|\u8d26\u6e05|\u4e24\u6e05/gu;

// 8. 跨章假断章泄气信号（第二天清晨/一觉睡到/伸了个懒腰/阳光洒进/风平浪静/虚惊一场/误会一场）
const RE_MORNING_DEFUSION =
  /\u7b2c\u4e8c\u5929\u6e05\u6668|\u4e00\u89c9\u7761\u5230|\u4f38\u4e86?\u4e2a\u61d2\u8170|\u9633\u5149\u6d12\u8fdb|\u98ce\u5e73\u6d6a\u9759|\u865a\u60ca\u4e00\u573a|\u8bef\u4f1a\u4e00\u573a/gu;

function countHanChars(text) {
  const m = String(text || "").match(RE_HAN_GLOBAL);
  return m ? m.length : 0;
}

function countRegex(text, re) {
  const clone = new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`);
  const m = String(text || "").match(clone);
  return m ? m.length : 0;
}

// 按有效汉字上限截取正文前 N 字区间，同时返回起止行号与拼接文本
function sliceByHanWindow(paragraphs, maxHan, fromEnd = false) {
  if (!paragraphs || paragraphs.length === 0) {
    return { text: "", hanChars: 0, startLine: 1, endLine: 1 };
  }
  const ordered = fromEnd ? [...paragraphs].reverse() : paragraphs;
  const picked = [];
  let acc = 0;
  for (const p of ordered) {
    picked.push(p);
    acc += p.hanLen;
    if (acc >= maxHan) break;
  }
  if (fromEnd) picked.reverse();
  return {
    text: picked.map((p) => p.text).join("\n"),
    hanChars: acc,
    startLine: picked[0].line,
    endLine: picked[picked.length - 1].line,
  };
}

// 提取带行号的正文自然段（跳过空行、标题与分隔线）
export function extractSigningParagraphs(rawContent) {
  const lines = String(rawContent || "").split(/\r?\n/u);
  const paras = [];
  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    if (trimmed.startsWith("#") || /^(?:-{3,}|\*{3,}|_{3,})$/u.test(trimmed)) continue;
    const hanLen = countHanChars(trimmed);
    if (hanLen === 0) continue;
    paras.push({ line: i + 1, text: trimmed, hanLen });
  }
  return paras;
}

// 从简介文本中自动抽取高辨识度的核心奇观承诺词（排除通用停用词，供首章货不对板核验）
export function extractPromiseKeywords(blurbText) {
  if (!blurbText) return [];
  const candidates = [];
  // 提取简介中极具画面感的双字至四字实词锚点（兼顾高武末世、都市奇幻与年代商战核心承诺词）
  const anchorRe =
    /\u7389\u956f|\u9ed1\u5934\u53d1|\u7f51\u7ea6\u8f66|\u9b3c\u5e02|\u9632\u7a7a\u6d1e|\u9ed1\u767d\u5c0f?\u7535\u89c6|\u6781\u5bd2|\u8840\u6708|\u517d\u6f6e|\u5c38\u6f6e|\u5e8f\u5217|\u6676\u6838|\u907f\u96be\u6240|\u5f02\u517d|\u8be1\u5f02|\u526f\u672c|\u629a\u6064\u91d1|\u9876\u66ff|\u7cae\u7968|\u4f9b\u9500\u793e|\u5916\u6c47\u5238|\u6c99\u5934\u89d2/gu;
  const matches = String(blurbText).match(anchorRe) || [];
  for (const m of matches) {
    if (!candidates.includes(m)) candidates.push(m);
  }
  return candidates;
}

// 对单章（重点为黄金第 1 章）执行七猫/番茄商业买量签约五维评估
export function evaluateSigningReadiness(rawContent, options = {}) {
  const paras = extractSigningParagraphs(rawContent);
  const totalHan = paras.reduce((acc, p) => acc + p.hanLen, 0);
  if (paras.length === 0 || totalHan === 0) {
    return {
      pass: false,
      score: 0,
      grade: "C",
      totalHan: 0,
      dimensions: null,
      issues: [],
    };
  }

  const coldOpen = sliceByHanWindow(paras, options.coldOpenHan || 220, false);
  const firstScreen = sliceByHanWindow(paras, options.openingWindowHan || 500, false);
  const effectivePromiseHan =
    options.promiseWindowHan || Math.min(1200, Math.max(200, Math.floor(totalHan * 0.5)));
  const firstHalf = sliceByHanWindow(paras, effectivePromiseHan, false);
  const tailWindow = sliceByHanWindow(paras, options.tailWindowHan || 260, true);
  const fullJoined = paras.map((p) => p.text).join("\n");
  const narrationOnly = fullJoined.replace(RE_QUOTE_SPAN, " ");

  // 维度 1：前 220 字冷启动秒入危机（防慢热铺垫风景或独自干杂活）
  const coldCrisisHits =
    countRegex(coldOpen.text, RE_SURVIVAL_CRISIS) +
    countRegex(coldOpen.text, RE_BETRAYAL_HATE);
  const coldMundaneHits = countRegex(coldOpen.text, RE_MUNDANE_OPENING);

  // 维度 2：首屏 500 字生死压迫 + 强恨点负资产密度
  const screenCrisisHits = countRegex(firstScreen.text, RE_SURVIVAL_CRISIS);
  const screenBetrayalHits = countRegex(firstScreen.text, RE_BETRAYAL_HATE);
  const screenMundaneHits = countRegex(firstScreen.text, RE_MUNDANE_OPENING);
  const screenStakesTotal = screenCrisisHits + screenBetrayalHits;

  // 维度 3：前 1200 字防“全知攻略说明书”提前泄底
  const hasWalkthroughBlock = RE_WALKTHROUGH_SPOILER_BLOCK.test(firstHalf.text);
  const scheduledPredictions = countRegex(firstHalf.text, RE_SCHEDULED_PREDICTION);
  let walkthroughLine = firstHalf.startLine;
  if (hasWalkthroughBlock || scheduledPredictions >= 2) {
    for (const p of paras) {
      if (
        RE_WALKTHROUGH_SPOILER_BLOCK.test(p.text) ||
        countRegex(p.text, RE_SCHEDULED_PREDICTION) >= 1
      ) {
        walkthroughLine = p.line;
        break;
      }
    }
  }

  // 维度 4：全章主角痛感/狠劲脉冲 vs 嗑瓜子喝凉水监控白描
  const visceralHits = countRegex(fullJoined, RE_VISCERAL_PULSE);
  const visceralPer1k = Number(((visceralHits * 1000) / Math.max(totalHan, 1)).toFixed(2));
  const leisureHits = countRegex(narrationOnly, RE_LEISURE_STAGE);

  // 维度 5：核心奇观承诺前 1200 字兑现 & 章尾 260 字断章钩
  const explicitPromises = Array.isArray(options.promiseTerms)
    ? options.promiseTerms.filter(Boolean)
    : extractPromiseKeywords(options.blurbText || "");
  const matchedPromisesEarly = explicitPromises.filter((kw) =>
    firstHalf.text.includes(kw)
  );
  const matchedPromisesLateOnly = explicitPromises.filter(
    (kw) => !firstHalf.text.includes(kw) && fullJoined.includes(kw)
  );

  const tailTensionHits =
    countRegex(tailWindow.text, RE_SURVIVAL_CRISIS) +
    countRegex(tailWindow.text, RE_BETRAYAL_HATE);
  const tailHasQuoteOrExclaim = /[\u201c\u300c\uff01\uff1f!?]/u.test(tailWindow.text);

  const issues = [];
  let score = 100;

  if (totalHan >= 300 && (coldCrisisHits === 0 || coldMundaneHits >= 2)) {
    score -= 18;
    issues.push({
      code: "SIGNING_SLOW_COLD_OPEN",
      severity: "warning",
      line: coldOpen.startLine,
      detail: `first ${coldOpen.hanChars} Han has ${coldCrisisHits} lethal/hate signals and ${coldMundaneHits} mundane-chore signals`,
    });
  }

  if (
    totalHan >= 350 &&
    (screenStakesTotal < 3 || (screenMundaneHits >= 3 && screenStakesTotal < 6))
  ) {
    score -= 24;
    issues.push({
      code: "SIGNING_MUNDANE_OPENING",
      severity: "warning",
      line: firstScreen.startLine,
      detail: `first 500 Han stakes=${screenStakesTotal} (crisis=${screenCrisisHits}, hate=${screenBetrayalHits}) vs mundane=${screenMundaneHits}`,
    });
  }

  if (hasWalkthroughBlock || scheduledPredictions >= 2) {
    score -= 25;
    issues.push({
      code: "SIGNING_PREMATURE_WALKTHROUGH",
      severity: "warning",
      line: walkthroughLine,
      detail: `opening 1200 Han leaks scheduled future script/payoff before crisis collision (predictions=${scheduledPredictions})`,
    });
  }

  if (totalHan >= 400 && (visceralPer1k < 4.5 || (leisureHits >= 2 && visceralPer1k < 8.5))) {
    score -= 18;
    issues.push({
      code: "SIGNING_FLAT_EMOTIONAL_PULSE",
      severity: "warning",
      line: paras[0].line,
      detail: `visceralPer1k=${visceralPer1k} (leisureStageHits=${leisureHits}); reads like detached CCTV stage directions`,
    });
  }

  if (explicitPromises.length >= 2 && matchedPromisesEarly.length === 0) {
    const delayedDesc =
      matchedPromisesLateOnly.length > 0
        ? `delayed past first ${effectivePromiseHan} Han: [${matchedPromisesLateOnly.join(", ")}]`
        : `missing from first ${effectivePromiseHan} Han: [${explicitPromises.slice(0, 4).join(", ")}]`;
    score -= 16;
    issues.push({
      code: "SIGNING_HOOK_BAIT_SWITCH",
      severity: "warning",
      line: firstHalf.startLine,
      detail: `blurb spectacle ${delayedDesc}`,
    });
  }

  if (totalHan >= 800 && tailTensionHits === 0 && !tailHasQuoteOrExclaim) {
    score -= 12;
    issues.push({
      code: "SIGNING_WEAK_CLIFFHANGER",
      severity: "warning",
      line: tailWindow.startLine,
      detail: `closing ${tailWindow.hanChars} Han lacks immediate threat, reversal, or countdown hook`,
    });
  }

  const finalScore = Math.max(0, Math.min(100, score));
  const grade =
    finalScore >= 88 ? "S" : finalScore >= 78 ? "A" : finalScore >= 65 ? "B" : "C";

  return {
    pass: finalScore >= 78 && issues.length === 0,
    score: finalScore,
    grade,
    totalHan,
    dimensions: {
      coldOpenCrisisHits: coldCrisisHits,
      firstScreenStakesHits: screenStakesTotal,
      firstScreenMundaneHits: screenMundaneHits,
      walkthroughSpoilerDetected: Boolean(hasWalkthroughBlock || scheduledPredictions >= 2),
      visceralPer1k,
      leisureStageHits: leisureHits,
      matchedPromisesEarly,
      matchedPromisesLateOnly,
      tailTensionHits,
    },
    issues,
  };
}

// 对黄金三章（第 1-3 章）执行商业签约连贯梯度评估（首章绝境反杀 -> 次章冲突承接升级 -> 三章实质晋升锁主线）
export function evaluateMultiChapterSigning(chapterEntries, options = {}) {
  const list = Array.isArray(chapterEntries) ? chapterEntries.slice(0, 3) : [];
  if (list.length === 0) {
    return {
      pass: false,
      overallScore: 0,
      grade: "C",
      progressionPayoffHits: 0,
      portfolioIssues: [],
      arcSummary: null,
      chapters: [],
    };
  }

  const explicitPromises = Array.isArray(options.promiseTerms)
    ? options.promiseTerms.filter(Boolean)
    : extractPromiseKeywords(options.blurbText || "");

  const chReports = list.map((entry, idx) => {
    const isChapterOne = idx === 0;
    const text = String(entry?.text || "");
    const evalRes = evaluateSigningReadiness(text, {
      ...options,
      blurbText: isChapterOne ? options.blurbText : "",
      promiseTerms: isChapterOne ? options.promiseTerms : [],
    });
    const progHits = countRegex(text, RE_PROGRESSION_PAYOFF);
    const counterHits = countRegex(text, RE_COUNTER_PAYOFF);
    const hateHits = countRegex(text, RE_BETRAYAL_HATE);
    return {
      name: entry.name || `ch0${idx + 1}.md`,
      chapterIndex: idx + 1,
      progressionHits: progHits,
      counterPayoffHits: counterHits,
      hateHits,
      ...evalRes,
    };
  });

  const totalProgressionHits = chReports.reduce((a, c) => a + c.progressionHits, 0);
  const ch1Score = chReports[0].score;
  const meanScore = Math.round(
    chReports.reduce((a, c) => a + c.score, 0) / chReports.length
  );
  // 商业初审 70% 权重压在第 1 章前 1500 字生死线上，多章模式下叠加跨章升级链与断章承接诊断
  let overallScore = Math.round(ch1Score * 0.7 + meanScore * 0.3);
  const portfolioIssues = [];
  const cliffhangerLinks = [];

  // 1. 跨章断章承接校验：拦截“上章刀架脖子紧迫断章，下章首段一觉睡到天亮泡茶闲聊”的假断章泄气
  for (let i = 0; i + 1 < list.length; i += 1) {
    const prevParas = extractSigningParagraphs(list[i].text);
    const nextParas = extractSigningParagraphs(list[i + 1].text);
    const prevTail = sliceByHanWindow(prevParas, options.tailWindowHan || 260, true);
    const nextOpen = sliceByHanWindow(nextParas, options.handoffWindowHan || 160, false);

    const prevTailCrisis = countRegex(prevTail.text, RE_SURVIVAL_CRISIS);
    const prevTailStakes = prevTailCrisis + countRegex(prevTail.text, RE_BETRAYAL_HATE);
    const nextImmediateCrisis =
      countRegex(nextOpen.text, RE_SURVIVAL_CRISIS) +
      countRegex(nextOpen.text, RE_PROGRESSION_PAYOFF) +
      countRegex(nextOpen.text, RE_COUNTER_PAYOFF);
    const explicitDefusion = countRegex(nextOpen.text, RE_MORNING_DEFUSION);
    const mundaneDefusion =
      countRegex(nextOpen.text, RE_MUNDANE_OPENING) +
      countRegex(nextOpen.text, RE_LEISURE_STAGE);
    const nextOpenDefusion = explicitDefusion + mundaneDefusion;

    const defused =
      prevTailCrisis >= 2 &&
      nextImmediateCrisis === 0 &&
      (explicitDefusion >= 1 || (nextOpen.hanChars >= 60 && nextOpenDefusion >= 2));

    cliffhangerLinks.push({
      fromChapter: i + 1,
      toChapter: i + 2,
      prevTailStakes,
      nextOpenStakes: nextImmediateCrisis,
      nextOpenDefusion,
      linked: !defused,
    });

    if (defused) {
      overallScore = Math.max(0, overallScore - 14);
      portfolioIssues.push({
        code: "SIGNING_FAKE_CLIFFHANGER_DEFUSION",
        fromChapter: i + 1,
        toChapter: i + 2,
        detail: `Ch${i + 1} closes on acute threat (stakes=${prevTailStakes}), but Ch${i + 2} opens with 0 conflict/payoff signals and ${nextOpenDefusion} mundane/defusion signal(s)`,
      });
    }
  }

  // 2. 连憋两章零反杀爽点检测：前两章持续堆受气恨点却无任何反杀/破限/战利品回馈
  const ch12Hate = chReports.slice(0, 2).reduce((a, c) => a + c.hateHits, 0);
  const ch12Payoff = chReports
    .slice(0, 2)
    .reduce((a, c) => a + c.progressionHits + c.counterPayoffHits, 0);
  if (list.length >= 2 && ch12Hate >= 4 && ch12Payoff === 0) {
    overallScore = Math.max(0, overallScore - 15);
    portfolioIssues.push({
      code: "SIGNING_PROLONGED_SUPPRESSION_NO_PAYOFF",
      detail: `Ch1-Ch2 pile up ${ch12Hate} humiliation/betrayal signals with 0 counter-kill or progression payoff`,
    });
  }

  // 3. 黄金三章整体序列/战力梯度不足检测
  if (list.length >= 3 && totalProgressionHits < 3) {
    overallScore = Math.max(0, overallScore - 10);
    portfolioIssues.push({
      code: "SIGNING_WEAK_THREE_CHAPTER_ESCALATION",
      detail: `Golden-Three chapters have low sequence/tier progression payoff (${totalProgressionHits} hits)`,
    });
  }

  // 4. 黄金三章全段简介核心卖点兑现度检测
  const combinedArcText = list.map((e) => String(e?.text || "")).join("\n");
  const fulfilledPromisesAcrossArc = explicitPromises.filter((kw) =>
    combinedArcText.includes(kw)
  );
  if (
    list.length >= 2 &&
    explicitPromises.length >= 2 &&
    fulfilledPromisesAcrossArc.length === 0
  ) {
    overallScore = Math.max(0, overallScore - 12);
    portfolioIssues.push({
      code: "SIGNING_BLURB_UNFULFILLED_IN_GOLDEN_THREE",
      detail: `None of the blurb promise anchors [${explicitPromises.slice(0, 4).join(", ")}] appeared across Ch1-Ch${list.length}`,
    });
  }

  const grade =
    overallScore >= 88
      ? "S"
      : overallScore >= 78
        ? "A"
        : overallScore >= 65
          ? "B"
          : "C";

  return {
    pass: chReports[0].score >= 78 && overallScore >= 78 && portfolioIssues.length === 0,
    overallScore,
    grade,
    progressionPayoffHits: totalProgressionHits,
    portfolioIssues,
    arcSummary: {
      chapterCount: list.length,
      ch12HateHits: ch12Hate,
      ch12CounterPayoffHits: ch12Payoff,
      promisedTerms: explicitPromises,
      fulfilledPromisesAcrossArc,
      cliffhangerLinks,
    },
    chapters: chReports,
  };
}
