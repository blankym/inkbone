// InkBone v3.0 对抗式回归与边界单测套件（母语口述锚点、三维病因探针、五路盲审防幻觉合单、双通道字节级锁绿）
// 严守仓库源码零汉字字面量红线：所有中文测试文本均通过配置文件读取或 \uXXXX Unicode 转义构造
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  loadGenresConfig,
  loadSubgenresConfig,
  loadLinguisticsConfig,
  loadSeverityConfig,
  loadMessagesConfig,
  loadCadenceAnchorsConfig,
  resolveCadenceAnchor,
  resolveSceneModeAnchors,
  compileBoundaryPacket,
  extractSelfAnchorsFromProse,
  auditChapterText,
  evaluateWindowSlice,
  scanChapterAigcWindows,
  scanExpositoryMonologueQuotes,
  scanTropeAwakeningSynopsis,
  scanDocumentOcrReadouts,
  scanCharacterCardTags,
  scanMultiClauseQuoteLeads,
  scanSplitContrastRhetoric,
  scanSoloClueMutters,
  scanCinematicTrailerFraming,
  scanStaticRetrospectLumps,
  extractNumberedParagraphs,
  validateEvidenceReview,
  verifyTargetedRewrite,
  draftChapterSettlement,
  draftSettlementFromFile,
  applyChapterSettlement,
  COUNCIL_ROLE_IDS,
  buildCouncilPack,
  mergeCouncilBallots,
  formatCouncilPlanMarkdown,
  parseExternalSegmentsSpec,
  planGreenLockRewrite,
  applyGreenLockPatches,
  applyGreenLockPatchFiles,
  runGreenLockForFile,
  handleMcpMessage,
} from "../src/index.mjs";

const currentFile = fileURLToPath(import.meta.url);
const rootDir = path.resolve(path.dirname(currentFile), "..");
const cliPath = path.resolve(rootDir, "bin/inkbone.mjs");

// 1. 跨配置读写键与全部 15 个题材/子流派母语节奏锚点自洽校验
test("v3.0 configs maintain end-to-end key parity and all 15 cadence anchors pass oral-green criteria", () => {
  const genresCfg = loadGenresConfig();
  const subgenresCfg = loadSubgenresConfig();
  const lingCfg = loadLinguisticsConfig();
  const sevCfg = loadSeverityConfig();
  const msgCfg = loadMessagesConfig();
  const anchorsCfg = loadCadenceAnchorsConfig();

  // 核验新增违规码在 severity.json 与中英文 messages.json 中 100% 对齐
  const v3Codes = [
    ["SOLO_OPENING_BACKSTORY_DUMP", "warning"],
    ["DIALOGUE_BUREAUCRATIC_LEAK", "warning"],
    ["EXPOSITORY_MONOLOGUE_QUOTE", "warning"],
    ["LOCKED_GREEN_SPAN_MUTATED", "error"],
  ];
  for (const [code, expectedLevel] of v3Codes) {
    assert.equal(sevCfg.byCode.get(code), expectedLevel, `severity mismatch for ${code}`);
    assert.ok(msgCfg.locales.zh.violationLabels[code], `missing zh label for ${code}`);
    assert.ok(msgCfg.locales.zh.remedies[code], `missing zh remedy for ${code}`);
    assert.ok(msgCfg.locales.en.violationLabels[code], `missing en label for ${code}`);
    assert.ok(msgCfg.locales.en.remedies[code], `missing en remedy for ${code}`);
  }

  // 核验新增盲审分类码同时注册在 allowedReviewCategories 与 quoteRequiredCategories
  const v3Categories = [
    "ai_solo_backstory_dump",
    "ai_bureaucratic_speech_leak",
    "ai_camera_prop_parade",
    "ai_expository_monologue_quote",
    "ai_commentator_bystander",
  ];
  for (const cat of v3Categories) {
    assert.ok(lingCfg.allowedReviewCategories.includes(cat), `missing allowed category ${cat}`);
    assert.ok(lingCfg.quoteRequiredCategories.includes(cat), `missing quote-required category ${cat}`);
  }

  // 核验 9 个主类题材与 6 个买量子流派全部具备非空原创节奏锚点，且每段均符合口述低风险绿区特征
  for (const genreId of Object.keys(genresCfg.genres)) {
    const anchor = resolveCadenceAnchor(genreId);
    assert.ok(anchor && anchor.source === "genre" && anchor.id === genreId);
    assert.ok(anchor.instruction.length >= 40);
    const paras = extractNumberedParagraphs(anchor.sample);
    const sliceEval = evaluateWindowSlice(paras);
    assert.ok(
      sliceEval.hanChars >= 160 && sliceEval.hanChars <= 360,
      `genre anchor ${genreId} hanChars=${sliceEval.hanChars} out of bounds`
    );
    assert.ok(
      sliceEval.quoteCharRatio >= 0.32,
      `genre anchor ${genreId} quoteCharRatio=${sliceEval.quoteCharRatio} too low`
    );
    assert.equal(sliceEval.bureaucraticQuoteCount, 0);
    assert.ok(
      sliceEval.estimatedRisk < 0.43,
      `genre anchor ${genreId} estimatedRisk=${sliceEval.estimatedRisk} >= 0.43`
    );
    assert.deepEqual(
      sliceEval.reasons,
      [],
      `genre anchor ${genreId} had unexpected reasons: ${sliceEval.reasons.join(",")}`
    );
  }

  for (const subId of Object.keys(subgenresCfg.subgenres)) {
    const anchor = resolveCadenceAnchor("urban-realism", subId);
    assert.ok(anchor && anchor.source === "subgenre" && anchor.id === subId);
    const paras = extractNumberedParagraphs(anchor.sample);
    const sliceEval = evaluateWindowSlice(paras);
    assert.ok(sliceEval.hanChars >= 160 && sliceEval.hanChars <= 360);
    assert.ok(sliceEval.quoteCharRatio >= 0.32);
    assert.equal(sliceEval.bureaucraticQuoteCount, 0);
    assert.ok(
      sliceEval.estimatedRisk < 0.43,
      `subgenre anchor ${subId} estimatedRisk=${sliceEval.estimatedRisk} >= 0.43`
    );
    assert.deepEqual(
      sliceEval.reasons,
      [],
      `subgenre anchor ${subId} had unexpected reasons: ${sliceEval.reasons.join(",")}`
    );
  }

  // 核验 compileBoundaryPacket 的 withAnchor 开关显式门控与子流派优先解析
  const ledger = {
    projectTitle: "TestBook",
    genre: "urban-realism",
    subgenre: "era-1980s",
    protagonist: { name: "Hero" },
    chapters: [{ chapterNumber: 1, title: "Ch1", coreSummary: "Start" }],
  };
  const plainPacket = compileBoundaryPacket(ledger, 1, "");
  assert.equal(plainPacket.cadenceAnchor, undefined);

  const anchoredPacket = compileBoundaryPacket(ledger, 1, "", { withAnchor: true });
  assert.ok(anchoredPacket.cadenceAnchor);
  assert.equal(anchoredPacket.cadenceAnchor.source, "subgenre");
  assert.equal(anchoredPacket.cadenceAnchor.id, "era-1980s");
});

// 2. 三维病因探针：开篇独角戏灌设定、引号公文腔泄漏（零误伤普通书名）与局部双字复现饥饿
test("v3.0 aigc-guard and auditor detect opening solo dump, dialogue bureaucratic leaks, and lexical echo starvation without false positives", () => {
  const anchorsCfg = loadCadenceAnchorsConfig();
  const cleanOralOpening = [
    anchorsCfg.subgenres["era-1980s"].sample,
    anchorsCfg.genres["urban-realism"].sample,
  ].join("\n\n");

  const cleanScan = scanChapterAigcWindows(cleanOralOpening);
  assert.equal(cleanScan.openingSoloDump.detected, false);
  assert.equal(cleanScan.bureaucraticLeaks.length, 0);

  // 构造 5 段连续纯叙述（无引号对白、>450 汉字）模拟主角独躺空屋背前史
  const soloBlock =
    "\u897f\u53a2\u623f\u91cc\u9759\u5f97\u542c\u4e0d\u89c1\u534a\u70b9\u4eba\u58f0\uff0c\u4ed6\u6491\u7740\u6728\u677f\u5e8a\u6cbf\u5750\u8d77\u8eab\uff0c\u60f3\u8d77\u4e0a\u8f88\u5b50\u5728\u5357\u65b9\u6446\u644a\u56db\u5341\u5e74\u7684\u82e6\u65e5\u5b50\uff0c\u5fc3\u91cc\u4e00\u9635\u53d1\u7d27\u3002" +
    "\u4e94\u6597\u67dc\u4e0a\u6446\u7740\u7236\u4eb2\u7684\u9ed1\u767d\u9057\u50cf\uff0c\u5934\u4e03\u624d\u521a\u8fc7\u53bb\u4e09\u5929\uff0c\u62bd\u5c49\u91cc\u7684\u94c1\u76ae\u76d2\u53ea\u5269\u4e0b\u4e00\u5757\u56db\u6bdb\u94b1\u96f6\u7968\u548c\u534a\u5f20\u8f6c\u8bca\u5355\u3002";
  const soloOpening = [soloBlock, soloBlock, soloBlock, soloBlock, soloBlock].join("\n\n");

  const soloScan = scanChapterAigcWindows(soloOpening);
  assert.equal(soloScan.openingSoloDump.detected, true);
  assert.ok(soloScan.openingSoloDump.narrationStreak >= 5);
  assert.equal(soloScan.openingSoloDump.quoteCharRatio, 0);
  assert.ok(soloScan.windows[0].reasons.includes("opening_solo_dump"));

  // 干扰路径验证：未开 aigcGuard/goldenThree 时不向普通短测试注入 SOLO_OPENING_BACKSTORY_DUMP，开启后精准告警
  const unguardedAudit = auditChapterText(soloOpening, { skipLengthGate: true });
  assert.ok(
    !unguardedAudit.violations.some((v) => v.code === "SOLO_OPENING_BACKSTORY_DUMP")
  );
  const guardedAudit = auditChapterText(soloOpening, {
    skipLengthGate: true,
    aigcGuard: true,
  });
  assert.ok(
    guardedAudit.violations.some((v) => v.code === "SOLO_OPENING_BACKSTORY_DUMP")
  );

  // 引号公文腔检测：拦截《在职病故职工子女顶替招工审批表》与“一三七号文件”，但豁免普通小说名《钢铁是怎样炼成的》
  const bureaucraticDialogue =
    "\u8001\u5b5f\u6572\u4e86\u6572\u684c\u5b50\uff1a\u201c\u6309\u5c40\u91cc\u4e00\u4e09\u4e03\u53f7\u6587\u4ef6\u548c\u300a\u5728\u804c\u75c5\u6545\u804c\u5de5\u5b50\u5973\u9876\u66ff\u62db\u5de5\u5ba1\u6279\u8868\u300b\u8981\u6c42\uff0c\u4e00\u662f\u5fc5\u987b\u672c\u4eba\u7b7e\u6536\u539f\u4ef6\uff1b\u4e8c\u662f\u6708\u5e95\u5f52\u6863\u5907\u67e5\u3002\u201d";
  const normalBookDialogue =
    "\u5c0f\u674e\u9012\u8fc7\u90a3\u672c\u65e7\u4e66\uff1a\u201c\u4f60\u4e0a\u56de\u501f\u7684\u300a\u94a2\u94c1\u662f\u600e\u6837\u70bc\u6210\u7684\u300b\u6211\u770b\u5b8c\u4e86\uff0c\u660e\u5929\u8fd8\u7ed9\u56fe\u4e66\u5ba4\u5427\u3002\u201d";

  const leakScan = scanChapterAigcWindows(bureaucraticDialogue);
  assert.ok(leakScan.bureaucraticLeaks.length >= 3);
  const leakAudit = auditChapterText(bureaucraticDialogue, { skipLengthGate: true });
  assert.ok(
    leakAudit.violations.some((v) => v.code === "DIALOGUE_BUREAUCRATIC_LEAK")
  );

  const bookScan = scanChapterAigcWindows(normalBookDialogue);
  assert.equal(bookScan.bureaucraticLeaks.length, 0);

  // 构造 220 个完全不重复的连续汉字，验证 MATTR-200 虚高且局部双字复现为 0 时触发 lexical_echo_starvation
  const uniqueChars = [];
  for (let cp = 0x4e00; uniqueChars.length < 220; cp += 1) {
    uniqueChars.push(String.fromCodePoint(cp));
  }
  const zeroEchoPara = `${uniqueChars.slice(0, 110).join("")}\u3002\n\n${uniqueChars.slice(110).join("")}\u3002`;
  const echoEval = evaluateWindowSlice(extractNumberedParagraphs(zeroEchoPara));
  assert.equal(echoEval.mattr200, 1);
  assert.equal(echoEval.bigramEcho120, 0);
  assert.ok(echoEval.reasons.includes("lexical_echo_starvation"));
});

// 3. 字节级锁绿差分守卫负向对抗测试：单标点改动、单虚词删除、段落合并、块内插段与越界行号全部 Fail-Closed
test("verifyTargetedRewrite enforces byte-exact green locking against single-char, merge, insertion, and out-of-range mutations", () => {
  const anchorsCfg = loadCadenceAnchorsConfig();
  const sampleLines = anchorsCfg.subgenres["era-1980s"].sample
    .split(/\r?\n/u)
    .filter((l) => l.trim().length > 0);
  assert.ok(sampleLines.length >= 4);

  // 构造 6 个有效自然段（行号分别为 1, 3, 5, 7, 9, 11），锁定后 4 段（行号 5-11）
  const extraLead1 = "\u98ce\u4ece\u8d70\u5eca\u7a97\u6237\u704c\u8fdb\u6765\uff0c\u7164\u7089\u4e0a\u7684\u94dd\u58f6\u5192\u7740\u767d\u6c14\u3002";
  const extraLead2 = "\u201c\u8fdb\u5c4b\u5750\u5427\u3002\u201d\u4ed6\u628a\u51f3\u5b50\u5f80\u95e8\u8fb9\u632a\u4e86\u632a\u3002";
  const allParas = [extraLead1, extraLead2, ...sampleLines.slice(0, 4)];
  const beforeMd = allParas.join("\n\n");

  // 正向用例：仅改未锁定的第 1、3 行，锁定的第 5-11 行一字不动 -> PASS
  const cleanAfterParas = [...allParas];
  cleanAfterParas[0] = "\u8d70\u5eca\u7a97\u6237\u6ca1\u5173\u4e25\uff0c\u7089\u5b50\u4e0a\u7684\u6c34\u58f6\u5657\u5657\u5192\u7740\u70ed\u6c14\u3002";
  const cleanRes = verifyTargetedRewrite(beforeMd, cleanAfterParas.join("\n\n"), {
    targetLines: "1-3",
    lockedLines: "5-11",
  });
  assert.equal(cleanRes.pass, true);
  assert.equal(cleanRes.metrics.lockedParagraphCount, 4);
  assert.equal(cleanRes.metrics.lockedPreservedCount, 4);

  // 对抗用例 A：在被锁定的第 7 行里偷偷把一个逗号改成句号 -> 必须 error 阻断
  const punctMutated = [...cleanAfterParas];
  punctMutated[3] = punctMutated[3].replace("\uff0c", "\u3002");
  const punctRes = verifyTargetedRewrite(beforeMd, punctMutated.join("\n\n"), {
    lockedLines: "5-11",
  });
  assert.equal(punctRes.pass, false);
  assert.ok(punctRes.issues.some((i) => i.code === "LOCKED_GREEN_SPAN_MUTATED"));
  assert.ok(punctRes.mutatedLockedLines.includes(7));

  // 对抗用例 B：在被锁定的第 9 行里偷偷删掉一个字符 -> 必须 error 阻断
  const charDeleted = [...cleanAfterParas];
  charDeleted[4] = Array.from(charDeleted[4]).slice(1).join("");
  const delRes = verifyTargetedRewrite(beforeMd, charDeleted.join("\n\n"), {
    lockedLines: [[5, 11]],
  });
  assert.equal(delRes.pass, false);
  assert.ok(delRes.issues.some((i) => i.code === "LOCKED_GREEN_SPAN_MUTATED"));

  // 对抗用例 C：把相邻两段锁定绿文合并成同一自然段 -> 必须 error 阻断
  const mergedLocked = [
    cleanAfterParas[0],
    cleanAfterParas[1],
    cleanAfterParas[2],
    cleanAfterParas[3],
    `${cleanAfterParas[4]}${cleanAfterParas[5]}`,
  ];
  const mergeRes = verifyTargetedRewrite(beforeMd, mergedLocked.join("\n\n"), {
    lockedLines: "5-11",
  });
  assert.equal(mergeRes.pass, false);
  assert.ok(mergeRes.issues.some((i) => i.code === "LOCKED_GREEN_SPAN_MUTATED"));

  // 对抗用例 D：所有锁定段原文一字未改，但在连续锁定块（L7 与 L9）中间偷偷插入一段新文字 -> 必须 error 阻断
  const rogueInserted = [
    cleanAfterParas[0],
    cleanAfterParas[1],
    cleanAfterParas[2],
    cleanAfterParas[3],
    "\u8fd9\u662f\u5927\u6a21\u578b\u64c5\u81ea\u5f80\u5df2\u7ecf\u9501\u7eff\u7684\u8fde\u7eed\u533a\u95f4\u4e2d\u95f4\u585e\u8fdb\u53bb\u7684\u4e00\u6bb5\u65b0\u65c1\u767d\u3002",
    cleanAfterParas[4],
    cleanAfterParas[5],
  ];
  const insertRes = verifyTargetedRewrite(beforeMd, rogueInserted.join("\n\n"), {
    lockedLines: "5-11",
  });
  assert.equal(insertRes.pass, false);
  assert.ok(insertRes.issues.some((i) => i.code === "LOCKED_GREEN_SPAN_MUTATED"));

  // 对抗用例 E：传入与原稿完全对不上的越界锁定行号 "999-1005" -> Fail-Closed 报错，绝不静默放行
  const invalidRangeRes = verifyTargetedRewrite(beforeMd, cleanAfterParas.join("\n\n"), {
    lockedLines: "999-1005",
  });
  assert.equal(invalidRangeRes.pass, false);
  assert.ok(invalidRangeRes.issues.some((i) => i.code === "LOCKED_GREEN_SPAN_MUTATED"));
});

// 4. 双通道锁绿规划器：网页报告多格式解析、异常参数 Fail-Closed、跨分段边界不误锁与模拟 API 通道
test("green-lock-planner parses shorthand and Zhuque PDF tables, fails closed on bad scores or length drift, and never locks straddling orange paragraphs", async () => {
  // 解析简写与复制自朱雀 PDF 首页的完整汇总表格文本（含下方“检测片段详情”干扰区）
  const shorthand = parseExternalSegmentsSpec("1139:0.6156, 307:0.4487, 261:0.6043, 2722:0.1549");
  assert.equal(shorthand.length, 4);
  assert.deepEqual(shorthand[3], { order: 4, chars: 2722, aigc: 0.1549 });

  const pastedPdfText = [
    "\u5e8f\u53f7 \u7247\u6bb5 \u5360\u5168\u6587\u6bd4\u4f8b \u5360\u5b57\u7b26\u6570 AIGC\u503c",
    "1 \u7247\u6bb51 25.72% 1139 0.6156",
    "2 \u7247\u6bb52 6.93% 307 0.4487",
    "3 \u7247\u6bb53 5.89% 261 0.6043",
    "4 \u7247\u6bb54 61.46% 2722 0.1549",
    "\u68c0\u6d4b\u7247\u6bb5\u8be6\u60c5",
    "NO. 1 \u7247\u6bb51 AIGC\u503c 0.6156",
    "1983 420 300",
  ].join("\n");
  const fromPdf = parseExternalSegmentsSpec(pastedPdfText);
  assert.deepEqual(fromPdf, shorthand);

  // Fail-Closed 负向校验：空输入、分数 >1、负数、NaN、0 字符全部抛错
  assert.throws(() => parseExternalSegmentsSpec(""), /Empty/);
  assert.throws(() => parseExternalSegmentsSpec("300:1.5"), /Invalid segment AIGC score/);
  assert.throws(() => parseExternalSegmentsSpec("300:-0.2"), /Invalid segment AIGC score/);
  assert.throws(() => parseExternalSegmentsSpec("300:NaN"), /Invalid segment AIGC score/);
  assert.throws(() => parseExternalSegmentsSpec("0:0.25"), /Invalid segment character count/);

  // 构造一章正文，测试跨界切分时“沾橙即不锁”的安全边界与 >15% 长度偏差拦截
  const anchorsCfg = loadCadenceAnchorsConfig();
  const chapterMd = [
    "# \u7b2c001\u7ae0 \u6d4b\u8bd5",
    "",
    anchorsCfg.genres["general-clean"].sample,
    "",
    anchorsCfg.subgenres["era-1980s"].sample,
  ].join("\n");

  const bodySingleLen = [
    anchorsCfg.genres["general-clean"].sample,
    anchorsCfg.subgenres["era-1980s"].sample,
  ]
    .join("\n")
    .split(/\r?\n/u)
    .filter((l) => l.trim().length > 0)
    .map((l) => l.trim())
    .join("\n").length;

  const firstSegChars = Math.floor(bodySingleLen * 0.45);
  const secondSegChars = bodySingleLen - firstSegChars;
  const plan = planGreenLockRewrite(
    chapterMd,
    `${firstSegChars}:0.6200,${secondSegChars}:0.1600`,
    { threshold: 0.5 }
  );
  assert.equal(plan.allGreen, false);
  assert.ok(plan.lockedParagraphCount >= 3);
  assert.ok(plan.editableParagraphCount >= 3);
  // 确认 lockedLines 与 editableLines 互斥且完整覆盖全部有效正文段，且空行分隔段落合并为紧凑区间字符串
  const overlap = plan.lockedLines.filter((ln) => plan.editableLines.includes(ln));
  assert.equal(overlap.length, 0);
  assert.equal(
    plan.lockedParagraphCount + plan.editableParagraphCount,
    plan.totalParagraphCount
  );
  assert.match(plan.lockedLinesSpec, /^\d+-\d+$/);
  const roundTripVerify = verifyTargetedRewrite(chapterMd, chapterMd, {
    lockedLines: plan.lockedLinesSpec,
  });
  assert.equal(roundTripVerify.pass, true);
  assert.equal(roundTripVerify.metrics.lockedParagraphCount, plan.lockedParagraphCount);

  // 字符总数与原稿偏差超过 15% 时必须 Fail-Closed 拒绝错位锁行
  assert.throws(
    () => planGreenLockRewrite(chapterMd, "9999:0.1549"),
    /deviates from chapter length/
  );

  // 验证 Node 端 runGreenLockForFile 的 API 自动通道（使用 mock fetchImpl，零真实网络请求）
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "inkbone-v30-lock-"));
  try {
    const chFile = path.join(tmpDir, "ch01.md");
    fs.writeFileSync(chFile, chapterMd, "utf8");
    const cleanLen = chapterMd
      .split(/\r?\n/u)
      .map((l) => l.replace(/^#{1,6}\s+/u, ""))
      .join("\n").length;
    const half = Math.floor(cleanLen / 2);
    const mockFetch = async () => ({
      ok: true,
      json: async () => ({
        status: "success",
        labels_ratio: { "0": 0.5, "1": 0, "2": 0.5 },
        segment_labels: [
          { order: 1, label: 2, conf: 0.59, position: [0, half], text: "A" },
          { order: 2, label: 0, conf: 0.18, position: [half, cleanLen - half], text: "B" },
        ],
      }),
    });
    const apiPlan = await runGreenLockForFile(chFile, {
      apiKey: "test-key",
      noCache: true,
      cachePath: path.join(tmpDir, ".cache.json"),
      fetchImpl: mockFetch,
    });
    assert.equal(apiPlan.channel, "zhuque_api");
    assert.ok(apiPlan.lockedLinesSpec.length > 0);
    assert.equal(apiPlan.targetWindows.length, 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// 5. 五路独立盲审会诊编排与防幻觉合单 + CLI & MCP 端到端闭环验证
test("council-orchestrator filters hallucinated quotes & banned style meddling, clusters consensus P0/P1/P2 targets, and works across CLI & MCP", () => {
  const anchorsCfg = loadCadenceAnchorsConfig();
  const chapterMd = [
    anchorsCfg.subgenres["era-1980s"].sample,
    anchorsCfg.genres["urban-realism"].sample,
  ].join("\n\n");
  const chapterParas = extractNumberedParagraphs(chapterMd);
  const firstQuote = Array.from(chapterParas[0].text).slice(0, 18).join("");
  const fourthQuote = Array.from(chapterParas[3].text).slice(0, 18).join("");
  const highlightQuote = Array.from(chapterParas[5].text).slice(0, 18).join("");

  const pack = buildCouncilPack(chapterMd, {
    genre: "urban-realism:era-1980s",
    subgenre: "era-1980s",
  });
  assert.equal(pack.genre, "urban-realism");
  assert.equal(pack.subgenre, "era-1980s");
  assert.ok(pack.roles[0].prompt.includes("- Genre: urban-realism:era-1980s\n"));
  assert.ok(!pack.roles[0].prompt.includes("era-1980s:era-1980s"));
  assert.equal(pack.roleCount, 5);
  assert.deepEqual(
    pack.roles.map((r) => r.roleId),
    COUNCIL_ROLE_IDS
  );
  assert.throws(
    () => buildCouncilPack(chapterMd, { roles: "non_existent_role" }),
    /Unknown council role/
  );

  // 混入真实引文、多角色重叠共识、正面亮点、捏造假引文与“增加五感”越权八股评语
  const ballot1 = {
    roleId: "era_craft_factchecker",
    score: 8.4,
    verdict: "revise",
    summary: "Solid period texture with one timeline check.",
    items: [
      {
        category: "reader_register_clash",
        severity: "error",
        quote: firstQuote,
        description: "Verify corridor stove timing against shift schedule.",
        fix: "Align shift timestamp.",
      },
      {
        category: "reader_disbelief",
        severity: "warning",
        quote: "\u8fd9\u662f\u4e00\u53e5\u539f\u6587\u91cc\u6839\u672c\u4e0d\u5b58\u5728\u7684\u634f\u9020\u5e7b\u89c9\u5f15\u6587",
        description: "Hallucinated quote must be rejected.",
      },
    ],
  };

  const ballot2Fenced = [
    "```json",
    JSON.stringify({
      roleId: "mother_tongue_editor",
      score: 8.8,
      verdict: "pass",
      items: [
        {
          category: "ai_camera_prop_parade",
          severity: "warning",
          quote: fourthQuote,
          description: "Trim companion prop beat before spoken line.",
          fix: "Keep direct dialogue turn.",
        },
        {
          category: "ai_redundant_modifier_padding",
          severity: "warning",
          quote: fourthQuote,
          // 故意包含禁用八股词“五感”以测试 BANNED_STYLE_INTERFERENCE 过滤
          description: "\u8bf7\u591a\u589e\u52a0\u4e94\u611f\u63cf\u5199",
        },
        {
          category: "reader_hooked",
          severity: "info",
          quote: highlightQuote,
          description: "Crisp vernacular comeback.",
        },
      ],
    }),
    "```",
  ].join("\n");

  const ballot3 = {
    roleId: "veteran_bookworm",
    score: 8.6,
    verdict: "pass",
    items: [
      {
        category: "reader_filler_skim",
        severity: "warning",
        quote: fourthQuote,
        description: "Second independent reviewer flagging same line upgrades P2 -> P1.",
      },
    ],
  };

  const merged = mergeCouncilBallots(chapterMd, [ballot1, ballot2Fenced, ballot3]);
  assert.equal(merged.ballotCount, 3);
  assert.equal(merged.averageScore, 8.6);
  assert.equal(merged.rejectedItemCount, 2);
  assert.equal(merged.highlightCount, 1);
  assert.equal(merged.clusters.length, 2);
  // 第 1 簇为 P0（error 级），第 2 簇因两位盲审员共识由 P2 自动升级为 P1
  assert.equal(merged.clusters[0].priority, "P0");
  assert.equal(merged.clusters[0].startLine, chapterParas[0].line);
  assert.equal(merged.clusters[1].priority, "P1");
  assert.equal(merged.clusters[1].consensusCount, 2);

  const mdPlan = formatCouncilPlanMarkdown(merged);
  assert.match(mdPlan, /Reader Council Surgery Plan/);

  // MCP 工具与 Prompt 端到端调用验证（含复合 genre:subgenre 剧本卡挂载与 pass/major/minor 对抗校验）
  const severityEdgeMerge = mergeCouncilBallots(chapterMd, [
    {
      roleId: "veteran_bookworm",
      score: 9.0,
      verdict: "pass",
      items: [
        {
          category: "plot_continuity",
          severity: "pass",
          description: "Timeline is consistent; must never become a P0 defect.",
        },
        {
          category: "causal_motivation",
          severity: "major",
          description: "Quoteless major item must fail closed.",
        },
        {
          category: "causal_motivation",
          severity: "major",
          quote: firstQuote,
          description: "Quoted major item normalizes to error/P0.",
        },
        {
          category: "ai_camera_prop_parade",
          severity: "minor",
          quote: fourthQuote,
          description: "Quoted minor item normalizes to warning.",
        },
        {
          category: "plot_continuity",
          severity: "bogus_level",
          quote: firstQuote,
          description: "Unknown severity must fail closed.",
        },
      ],
    },
  ]);
  assert.equal(severityEdgeMerge.acceptedDefectCount, 2);
  assert.equal(severityEdgeMerge.rejectedItemCount, 2);
  assert.equal(severityEdgeMerge.ballotSummaries[0].passedCount, 1);
  assert.equal(severityEdgeMerge.countsByPriority.P0, 1);

  const mcpPrompt = handleMcpMessage({
    jsonrpc: "2.0",
    id: 10,
    method: "prompts/get",
    params: {
      name: "inkbone/reader-council",
      arguments: { genre: "urban-realism:era-1980s" },
    },
  });
  assert.ok(mcpPrompt.result.messages.length >= 2);
  assert.match(mcpPrompt.result.messages[1].content.text, /Attached Genre Playbook \(urban-realism\)/);

  const mcpMerge = handleMcpMessage({
    jsonrpc: "2.0",
    id: 11,
    method: "tools/call",
    params: {
      name: "inkbone_council_merge",
      arguments: {
        chapterText: chapterMd,
        ballots: [ballot1, ballot3],
        format: "json",
      },
    },
  });
  assert.equal(mcpMerge.result.structuredContent.rejectedItemCount, 1);

  const mcpLock = handleMcpMessage({
    jsonrpc: "2.0",
    id: 12,
    method: "tools/call",
    params: {
      name: "inkbone_lock_green",
      arguments: {
        chapterText: chapterMd,
        segments: `${Math.floor(chapterMd.length / 2)}:0.61,${chapterMd.length - Math.floor(chapterMd.length / 2)}:0.18`,
        format: "json",
      },
    },
  });
  assert.equal(mcpLock.result.structuredContent.allGreen, false);
  assert.ok(mcpLock.result.structuredContent.lockedLinesSpec.length > 0);

  // CLI 子进程端到端调用验证（council-pack / council-merge / lock-green / verify-rewrite --locked-lines）
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "inkbone-v30-cli-"));
  try {
    const chPath = path.join(tmpDir, "ch01.md");
    const b1Path = path.join(tmpDir, "b1.json");
    fs.writeFileSync(chPath, chapterMd, "utf8");
    fs.writeFileSync(b1Path, JSON.stringify(ballot1), "utf8");

    const packDir = path.join(tmpDir, "pack");
    execFileSync(process.execPath, [cliPath, "council-pack", chPath, "--out", packDir], {
      encoding: "utf8",
    });
    assert.ok(fs.existsSync(path.join(packDir, "mother_tongue_editor.prompt.md")));

    const mergeOut = execFileSync(
      process.execPath,
      [cliPath, "council-merge", chPath, b1Path, "--json"],
      { encoding: "utf8" }
    );
    const parsedMerge = JSON.parse(mergeOut);
    assert.equal(parsedMerge.acceptedDefectCount, 1);
    assert.equal(parsedMerge.rejectedItemCount, 1);

    const lockOut = execFileSync(
      process.execPath,
      [
        cliPath,
        "lock-green",
        chPath,
        "--segments",
        `${Math.floor(chapterMd.length / 2)}:0.58,${chapterMd.length - Math.floor(chapterMd.length / 2)}:0.19`,
        "--json",
      ],
      { encoding: "utf8" }
    );
    const parsedLock = JSON.parse(lockOut);
    assert.ok(parsedLock.lockedLinesSpec.length > 0);

    const verifyOut = execFileSync(
      process.execPath,
      [
        cliPath,
        "verify-rewrite",
        chPath,
        chPath,
        "--locked-lines",
        parsedLock.lockedLinesSpec,
        "--no-project",
        "--no-ledger",
      ],
      { encoding: "utf8" }
    );
    assert.equal(JSON.parse(verifyOut).pass, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// 6. P0 双阈值安全边际与脆弱浅绿窄岛自动吞并（<450 字符且 >=0.38）+ 显式旧模式回退 + >3% 字符漂移 Fail-Closed
test("P0 green-lock safety margin absorbs fragile shallow-green narrow islands, locks steady deep-green blocks, and fails closed on >3% length drift", () => {
  const anchorsCfg = loadCadenceAnchorsConfig();
  const blockOrange1 = anchorsCfg.genres["general-clean"].sample;
  const blockShallowIsland = anchorsCfg.genres["urban-realism"].sample;
  const blockOrange2 = anchorsCfg.genres["mystery-thriller"].sample;
  const blockDeepGreen = [
    anchorsCfg.subgenres["era-1980s"].sample,
    anchorsCfg.genres["wuxia-jianghu"].sample,
    anchorsCfg.genres["scifi-wasteland"].sample,
  ].join("\n\n");

  const heading = "# \u7b2c001\u7ae0 \u9501\u7eff\u8fb9\u754c\u6d4b\u8bd5";
  const chapterMd = [
    heading,
    blockOrange1,
    blockShallowIsland,
    blockOrange2,
    blockDeepGreen,
  ].join("\n\n");

  // 按 md_clean_single_nl 投影精确构造四段字符长度（Seg2 为 <450 字且 0.4487 >= 0.38 的脆弱浅绿窄岛，Seg4 为 >700 字且 0.1549 的稳态深绿大块）
  const cleanHeading = heading.replace(/^#\s+/u, "");
  const c1 = Array.from(`${cleanHeading}\n\n${blockOrange1}\n`).length;
  const c2 = Array.from(`\n${blockShallowIsland}\n`).length;
  const c3 = Array.from(`\n${blockOrange2}\n`).length;
  const totalClean = Array.from(
    chapterMd
      .split(/\r?\n/u)
      .map((l) => l.replace(/^#{1,6}\s+/u, ""))
      .join("\n")
  ).length;
  const c4 = totalClean - c1 - c2 - c3;
  assert.ok(c2 > 180 && c2 < 450, `expected narrow island <450 chars, got ${c2}`);
  assert.ok(c4 >= 650, `expected deep-green block >=650 chars, got ${c4}`);

  const spec = `${c1}:0.6156,${c2}:0.4487,${c3}:0.6043,${c4}:0.1549`;
  const plan = planGreenLockRewrite(chapterMd, spec);
  assert.equal(plan.lockThreshold, 0.38);
  assert.equal(plan.minLockedIslandChars, 450);
  assert.equal(plan.segments[1].status, "absorbed");
  assert.equal(plan.segments[3].status, "green");
  assert.ok(plan.absorbedLinesSpec.length > 0);
  // Seg1 + Seg2(absorbed) + Seg3 自动合并为单一重铸窗口，消灭中间窄岛相位漂移风险
  assert.equal(plan.targetWindows.length, 1);
  assert.ok(plan.lockedParagraphCount >= 12);
  assert.match(plan.surgicalPrompt, /<<<WINDOW 1:/);

  // 显式传入 lockThreshold: 0.5, minLockedIslandChars: 0 时退回不吞并的旧行为（2 个独立窗口）
  const legacyPlan = planGreenLockRewrite(chapterMd, spec, {
    lockThreshold: 0.5,
    minLockedIslandChars: 0,
  });
  assert.equal(legacyPlan.segments[1].status, "green");
  assert.equal(legacyPlan.absorbedParagraphCount, 0);
  assert.equal(legacyPlan.targetWindows.length, 2);

  // 字符总数偏差约 5%（旧版 15% 放行，新版 3% 门禁必须 Fail-Closed 阻断）
  const driftedC4 = c4 + Math.ceil(totalClean * 0.055);
  assert.throws(
    () =>
      planGreenLockRewrite(
        chapterMd,
        `${c1}:0.6156,${c2}:0.4487,${c3}:0.6043,${driftedC4}:0.1549`
      ),
    /deviates from chapter length/
  );
});

// 7. P0 窗口级补丁无损回拼（围栏文本 & JSON / CLI & MCP）、接缝 AAAA/SSS 撞车告警与四类负向 Fail-Closed 护栏
test("P0 applyGreenLockPatches splices <<<WINDOW>>> & JSON patches byte-for-byte, flags seam collisions, and fails closed on missing/encroaching/lazy/empty patches", () => {
  const paraA1 = "\u79e6\u957f\u987a\u62ac\u5934\u95ee\u9053\uff1a\u201c\u8fd9\u5f20\u8868\u600e\u4e48\u5199\u6210\u670d\u52a1\u516c\u53f8\u4e86\uff1f\u201d";
  const paraA2 = "\u4e8c\u53d4\u53f9\u6c14\u529d\u9053\uff1a\u201c\u53bb\u670d\u52a1\u516c\u53f8\u770b\u5e93\u623f\u66f4\u7a33\u5f53\u3002\u201d";
  const paraQ = "\u201c\u8fd9\u5f20\u8868\u600e\u4e48\u6539\u6210\u670d\u52a1\u516c\u53f8\u4e86\uff1f\u201d";
  const paraN = "\u5c4b\u91cc\u7684\u65e5\u5149\u706f\u7ba1\u55e1\u55e1\u54cd\u7740\uff0c\u7a97\u5916\u522e\u8fc7\u4e00\u9635\u51b7\u98ce\u3002";

  // 构造带标题的 8 段章节：前 2 段为待改橙窗（L3-L5），后 6 段为稳态深绿锁死区（L7-L17，且开头连续 3 段为 AAA）
  const lockedParas = [
    paraA1,
    paraA2,
    paraA1,
    paraN,
    paraQ,
    paraN,
  ];
  const heading = "# \u7b2c001\u7ae0 \u8865\u4e01\u56de\u62fc\u6821\u9a8c";
  const beforeMd = [heading, paraN, paraN, ...lockedParas].join("\n\n") + "\n";
  const cleanText = beforeMd
    .trimEnd()
    .split(/\r?\n/u)
    .map((l) => l.replace(/^#{1,6}\s+/u, ""))
    .join("\n");
  const firstWindowEnd = cleanText.indexOf(lockedParas[0]) - 1;
  const segSpec = `${firstWindowEnd}:0.6400,${Array.from(cleanText).length - firstWindowEnd}:0.1500`;

  const plan = planGreenLockRewrite(beforeMd, segSpec);
  assert.equal(plan.targetWindows.length, 1);
  assert.equal(plan.targetWindows[0].startLine, 3);
  assert.equal(plan.targetWindows[0].endLine, 5);
  assert.equal(plan.lockedLinesSpec, "7-17");

  // (a) 文本围栏补丁回拼：若补丁末尾以 A 收尾，与锁死区开头的 AAA 跨缝撞出 4x A -> 触发 action_colon_seam_collision 告警
  const collidingFencedPatch = [
    "<<<WINDOW 1: L3-L5>>>",
    paraN,
    "",
    paraA2,
    "<<<END WINDOW 1>>>",
  ].join("\n");
  const colSpliced = applyGreenLockPatches(beforeMd, plan, collidingFencedPatch);
  assert.equal(colSpliced.appliedWindowCount, 1);
  assert.equal(colSpliced.lockedParagraphCount, 6);
  assert.ok(colSpliced.mergedMarkdown.startsWith(`${heading}\n\n`));
  assert.ok(
    colSpliced.seamWarnings.some((w) => w.kind === "action_colon_seam_collision")
  );
  const byteCheck1 = verifyTargetedRewrite(beforeMd, colSpliced.mergedMarkdown, {
    lockedLines: plan.lockedLinesSpec,
  });
  assert.equal(byteCheck1.pass, true);
  assert.equal(byteCheck1.metrics.lockedPreservedCount, 6);

  // (b) JSON 补丁回拼：以 Q（首引号裸台词）收尾打断 A 连击 -> seamWarnings 清零且锁绿 100% 字节无损
  const cleanJsonPatch = {
    patches: [
      {
        windowIndex: 1,
        startLine: 3,
        endLine: 5,
        text: `${paraN}\n\n${paraQ}`,
      },
    ],
  };
  const cleanSpliced = applyGreenLockPatches(beforeMd, plan, cleanJsonPatch);
  assert.equal(cleanSpliced.seamWarnings.length, 0);
  assert.equal(
    verifyTargetedRewrite(beforeMd, cleanSpliced.mergedMarkdown, {
      lockedLines: plan.lockedLinesSpec,
    }).pass,
    true
  );

  // (c) 四类负向对抗测试：缺漏窗口、行号侵入锁绿区、偷懒省略占位符、空补丁全部 Fail-Closed
  const twoWinPlan = {
    ...plan,
    targetWindows: [
      plan.targetWindows[0],
      { ...plan.targetWindows[0], windowIndex: 2, startLine: 19, endLine: 21 },
    ],
  };
  assert.throws(
    () => applyGreenLockPatches(beforeMd, twoWinPlan, collidingFencedPatch),
    /Missing patch for target window #2/
  );
  assert.throws(
    () =>
      applyGreenLockPatches(
        beforeMd,
        plan,
        `<<<WINDOW 1: L3-L9>>>\n${paraN}\n<<<END WINDOW 1>>>`
      ),
    /encroaches on byte-locked green line/
  );
  assert.throws(
    () =>
      applyGreenLockPatches(
        beforeMd,
        plan,
        "<<<WINDOW 1: L3-L5>>>\n\u5176\u4f59\u540c\u539f\u6587\uff0c\u6b64\u5904\u7701\u7565\u3002\n<<<END WINDOW 1>>>"
      ),
    /Lazy omission placeholder/
  );
  assert.throws(
    () =>
      applyGreenLockPatches(
        beforeMd,
        plan,
        "<<<WINDOW 1: L3-L5>>>\n   \n<<<END WINDOW 1>>>"
      ),
    /Empty patch content/
  );

  // (d) CLI --apply-patch / --patch-out 与 MCP inkbone_lock_green 端到端闭环
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "inkbone-p0-patch-"));
  try {
    const chFile = path.join(tmpDir, "ch.md");
    const patchFile = path.join(tmpDir, "patch.md");
    const mergedFile = path.join(tmpDir, "merged.md");
    fs.writeFileSync(chFile, beforeMd, "utf8");
    fs.writeFileSync(patchFile, collidingFencedPatch, "utf8");

    const fileApiRes = applyGreenLockPatchFiles(chFile, segSpec, patchFile);
    assert.equal(fileApiRes.appliedWindowCount, 1);

    const cliJson = JSON.parse(
      execFileSync(
        process.execPath,
        [
          cliPath,
          "lock-green",
          chFile,
          "--segments",
          segSpec,
          "--apply-patch",
          patchFile,
          "--patch-out",
          mergedFile,
          "--no-project",
          "--no-ledger",
          "--json",
        ],
        { encoding: "utf8" }
      )
    );
    assert.equal(cliJson.patchApplied, true);
    assert.equal(fs.readFileSync(mergedFile, "utf8"), colSpliced.mergedMarkdown);

    const mcpSplice = handleMcpMessage({
      jsonrpc: "2.0",
      id: 88,
      method: "tools/call",
      params: {
        name: "inkbone_lock_green",
        arguments: {
          chapterText: beforeMd,
          segments: segSpec,
          applyPatch: cleanJsonPatch,
          format: "json",
        },
      },
    });
    assert.equal(mcpSplice.result.structuredContent.patchApplied, true);
    assert.equal(
      mcpSplice.result.structuredContent.patchResult.mergedMarkdown,
      cleanSpliced.mergedMarkdown
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// 8. P2 opening_solo_dump 孤狼高危受阻动作开篇零误报 vs 躺床背履历必抓 vs 混合履历投毒干扰路径必抓
test("P2 opening_solo_dump exempts kinetic lone-wolf hazard openings while catching static dumps and hybrid retrospect-poisoned openings", () => {
  const loneWolf1 =
    "\u7960\u5802\u504f\u95e8\u5494\u5693\u88c2\u5f00\u4e00\u9053\u9ed1\u7f1d\uff0c\u51b7\u98ce\u5377\u7740\u6d53\u91cd\u8840\u8165\u5473\u6251\u9762\u704c\u5165\u3002\u6797\u5ddd\u63e1\u7d27\u77ed\u5200\u8d34\u5899\u6f5c\u884c\uff0c\u811a\u4e0b\u9752\u7816\u7a81\u7136\u584c\u9677\u534a\u5bf8\uff0c\u6697\u5904\u4e24\u9053\u9ed1\u5f71\u8e0f\u7740\u6025\u4fc3\u811a\u6b65\u58f0\u76f4\u6251\u54bd\u5589\u3002";
  const loneWolf2 =
    "\u5934\u9876\u65ad\u6c27\u8b66\u62a5\u9aa4\u7136\u8f70\u9e23\uff0c\u94c1\u95e8\u9501\u820c\u88ab\u4eba\u4ece\u5916\u6b7b\u6b7b\u64ac\u5f2f\uff0c\u706b\u820c\u987a\u7740\u88c2\u53e3\u72c2\u5377\u8fdb\u6765\u3002\u4ed6\u7ffb\u8eab\u8e39\u788e\u4fa7\u7a97\u6728\u683c\uff0c\u8fce\u7740\u5bd2\u8292\u6325\u5251\u65a9\u65ad\u88ad\u6765\u7684\u94c1\u94fe\uff0c\u501f\u7740\u788e\u77f3\u63a9\u62a4\u51b2\u5411\u540e\u5df7\u3002";
  const retroPoison =
    "\u604d\u60da\u95f4\u4ed6\u60f3\u8d77\u4e0a\u8f88\u5b50\u5728\u5357\u65b9\u6446\u644a\u56db\u5341\u5e74\u7684\u82e6\u65e5\u5b50\uff0c\u524d\u4e16\u6b7b\u5728\u53f0\u98ce\u591c\uff0c\u4e94\u6597\u67dc\u4e0a\u8fd8\u6446\u7740\u7236\u4eb2\u7684\u9057\u50cf\u548c\u6237\u53e3\u672c\u3002";

  // 正向：8 段纯叙述孤狼险境开篇（>480 汉字，0 对白，高危动作密集，0 履历回溯）-> 合法豁免
  const kineticOpening = [
    loneWolf1,
    loneWolf2,
    loneWolf1,
    loneWolf2,
    loneWolf1,
    loneWolf2,
    loneWolf1,
    loneWolf2,
  ].join("\n\n");
  const kineticScan = scanChapterAigcWindows(kineticOpening);
  assert.equal(kineticScan.openingSoloDump.detected, false);
  assert.equal(kineticScan.openingSoloDump.exemptByKineticAction, true);
  const kineticAudit = auditChapterText(kineticOpening, {
    genre: "mystery-thriller",
    subgenre: "folklore-weird",
    skipLengthGate: true,
    aigcGuard: true,
  });
  assert.equal(
    kineticAudit.violations.some((v) => v.code === "SOLO_OPENING_BACKSTORY_DUMP"),
    false
  );

  // 混合投毒干扰路径：在孤狼危机段落中间掺入 >=2 处前世/遗像/户口本静态回溯盘点 -> 拒绝豁免，精准报警
  const poisonedOpening = [
    loneWolf1,
    retroPoison,
    loneWolf2,
    loneWolf1,
    loneWolf2,
    loneWolf1,
    loneWolf2,
    loneWolf1,
  ].join("\n\n");
  const poisonedScan = scanChapterAigcWindows(poisonedOpening);
  assert.equal(poisonedScan.openingSoloDump.detected, true);
  const poisonedAudit = auditChapterText(poisonedOpening, {
    genre: "urban-realism",
    skipLengthGate: true,
    aigcGuard: true,
  });
  assert.ok(
    poisonedAudit.violations.some((v) => v.code === "SOLO_OPENING_BACKSTORY_DUMP")
  );
});

// 9. P2 EXPOSITORY_MONOLOGUE_QUOTE 与 DIALOGUE_BUREAUCRATIC_LEAK 跨题材精准解耦测试
test("P2 EXPOSITORY_MONOLOGUE_QUOTE catches >75-Han lecture quotes while DIALOGUE_BUREAUCRATIC_LEAK exempts historical-court and non-urban default modes", () => {
  // 引号内 82 汉字的无打断因果+数字说明书台词（处于 [75, 135) 区间）
  const quote76 =
    "\u8001\u9a6c\u653e\u4e0b\u8336\u7f38\u53f9\u9053\uff1a\u201c\u56e0\u4e3a\u4e0a\u5348\u8f66\u95f4\u8fde\u7740\u70e7\u574f\u4e86\u4e09\u53f0\u51b2\u5e8a\uff0c\u6240\u4ee5\u6309\u7167\u89c4\u5b9a\u8fdb\u95e8\u5c31\u5f97\u5148\u4ea4\u4e94\u5341\u5757\u94b1\u62bc\u91d1\u5907\u6848\uff0c\u5426\u5219\u518d\u62d6\u4e0b\u53bb\u4e0d\u4ec5\u8fd9\u6279\u4e24\u767e\u53ea\u96f6\u4ef6\u8d76\u4e0d\u4e0a\u6708\u5e95\u8239\u671f\uff0c\u8fde\u54b1\u4eec\u73ed\u7ec4\u4e09\u4e2a\u6708\u7684\u5956\u91d1\u4e5f\u5f97\u5168\u90e8\u6263\u5149\uff0c\u5382\u91cc\u8fd8\u8981\u901a\u62a5\u6279\u8bc4\u3002\u201d";
  // 引号内 137 汉字的极端超长无打断说明书（超过朝堂权谋 135 汉字上限）
  const quote137 =
    "\u6237\u90e8\u4f8d\u90ce\u8eac\u8eab\u594f\u9053\uff1a\u201c\u56e0\u4e3a\u4eca\u79cb\u6c5f\u5357\u8fde\u964d\u66b4\u96e8\u51b2\u6bc1\u4e86\u4e09\u5904\u6cb3\u5824\u4e0e\u5341\u4e8c\u5ea7\u5b98\u4ed3\uff0c\u6240\u4ee5\u6309\u7167\u89c4\u5b9a\u5404\u5dde\u5e9c\u5fc5\u987b\u5148\u62e8\u4e94\u4e07\u77f3\u6f15\u7cae\u4e0e\u516b\u4e07\u5339\u68c9\u5e03\u8d48\u6d4e\u707e\u6c11\uff0c\u5426\u5219\u518d\u62d6\u4e0b\u53bb\u4e00\u65b9\u9762\u6d41\u6c11\u805a\u96c6\u6050\u751f\u6c11\u53d8\uff0c\u53e6\u4e00\u65b9\u9762\u4eac\u5e08\u51ac\u50a8\u7684\u4e8c\u5341\u4e07\u77f3\u519b\u7cae\u4e5f\u4f1a\u803d\u6401\u5317\u8fd0\u8239\u671f\uff0c\u6b64\u5916\u5de5\u90e8\u4fee\u7f2e\u6cb3\u9053\u7684\u5341\u4e8c\u4e07\u4e24\u767d\u94f6\u8fdb\u95e8\u5c31\u5f97\u5148\u7531\u5185\u5e93\u57ab\u652f\u6838\u9500\uff0c\u603b\u4e4b\u6237\u90e8\u8d26\u518c\u4e0a\u5df2\u7ecf\u4e00\u7c92\u4f59\u7cae\u90fd\u8c03\u4e0d\u51fa\u6765\u4e86\u3002\u201d";

  assert.equal(scanExpositoryMonologueQuotes(quote76).length, 1);
  assert.equal(
    scanExpositoryMonologueQuotes(quote76, { genre: "historical-court" }).length,
    0
  );
  assert.equal(
    scanExpositoryMonologueQuotes(quote137, { genre: "historical-court" }).length,
    1
  );

  const urbanExpoAudit = auditChapterText(quote76, {
    genre: "urban-realism",
    skipLengthGate: true,
  });
  assert.ok(
    urbanExpoAudit.violations.some((v) => v.code === "EXPOSITORY_MONOLOGUE_QUOTE")
  );
  assert.ok(
    urbanExpoAudit.surgeryTargets.some((t) =>
      t.issues.some((i) => i.tag === "expository_monologue_quote")
    )
  );
  const courtExpoAudit = auditChapterText(quote76, {
    genre: "historical-court",
    skipLengthGate: true,
  });
  assert.equal(
    courtExpoAudit.violations.some((v) => v.code === "EXPOSITORY_MONOLOGUE_QUOTE"),
    false
  );

  // DIALOGUE_BUREAUCRATIC_LEAK 跨题材豁免与市井精准拦截验证
  const bureaucraticDialogue =
    "\u5c1a\u4e66\u6c89\u58f0\u9053\uff1a\u201c\u6309\u4e00\u4e09\u4e03\u53f7\u901a\u544a\u4e0e\u300a\u6f15\u8fd0\u4ed3\u573a\u7a3d\u6838\u7ba1\u7406\u529e\u6cd5\u300b\uff0c\u4e00\u662f\u672c\u4eba\u7b7e\u6536\u539f\u4ef6\uff1b\u4e8c\u662f\u5f52\u6863\u5907\u67e5\u3002\u201d";

  // 朝堂权谋（含古言宅斗子流派）即使开启 --aigc-guard 也 0 误报公文台词
  for (const courtSpec of ["historical-court", "historical-court:boudoir-intrigue"]) {
    const courtReport = auditChapterText(bureaucraticDialogue, {
      genre: courtSpec,
      skipLengthGate: true,
      aigcGuard: true,
    });
    assert.equal(
      courtReport.violations.some((v) => v.code === "DIALOGUE_BUREAUCRATIC_LEAK"),
      false,
      `expected ${courtSpec} to exempt DIALOGUE_BUREAUCRATIC_LEAK`
    );
    assert.equal(
      courtReport.surgeryTargets.some((t) =>
        t.issues.some((i) => i.tag === "dialogue_bureaucratic_leak")
      ),
      false
    );
  }

  // 非 aigcGuard 默认模式下，古典仙侠与悬疑怪谈不误报；现代都市与 80 年代市井继续精准拦截
  for (const nonUrban of ["classical-xianxia", "mystery-thriller:folklore-weird"]) {
    const rep = auditChapterText(bureaucraticDialogue, {
      genre: nonUrban,
      skipLengthGate: true,
    });
    assert.equal(
      rep.violations.some((v) => v.code === "DIALOGUE_BUREAUCRATIC_LEAK"),
      false
    );
  }
  const eraRep = auditChapterText(bureaucraticDialogue, {
    genre: "urban-realism:era-1980s",
    skipLengthGate: true,
  });
  assert.ok(
    eraRep.violations.some((v) => v.code === "DIALOGUE_BUREAUCRATIC_LEAK")
  );
});

// 10. P2 evidence-validator 方向性放行（合法删冗余形容词）vs description/fix 正向雕花拦截与混合投毒拦截
test("P2 validateEvidenceReview allows De-AI trim critiques while blocking style-embellishment demands in description, fix, and hybrid-poisoned items", () => {
  const prose =
    "\u8001\u5468\u62ce\u7740\u534a\u888b\u6e7f\u9762\u7c89\u8de8\u8fdb\u95e8\u69db\uff0c\u888b\u89d2\u8fd8\u5728\u5f80\u7816\u5730\u4e0a\u6ef4\u6c34\u3002";
  const quote = "\u8001\u5468\u62ce\u7740\u534a\u888b\u6e7f\u9762\u7c89\u8de8\u8fdb\u95e8\u69db";

  // 正向：批评“删掉冗余形容词，避免套路比喻堆砌”与“砍掉空洞修辞”必须合法放行
  const validTrim = validateEvidenceReview(prose, {
    items: [
      {
        category: "ai_redundant_modifier_padding",
        severity: "warning",
        quote,
        description: "\u6b64\u5904\u5220\u6389\u5197\u4f59\u5f62\u5bb9\u8bcd\uff0c\u907f\u514d\u5957\u8def\u6bd4\u55bb\u5806\u780c\u3002",
        fix: "\u780d\u6389\u7a7a\u6d1e\u4fee\u8f9e\uff0c\u76f4\u63a5\u5199\u52a8\u4f5c\u3002",
      },
    ],
  });
  assert.equal(validTrim.valid, true, JSON.stringify(validTrim.issues));

  // 负向 A：description 无违规词，但在 fix 字段偷塞“建议增加五感描写并丰富形容词” -> 必拦
  const fixViolation = validateEvidenceReview(prose, {
    items: [
      {
        category: "ai_redundant_modifier_padding",
        severity: "warning",
        quote,
        description: "Pacing check on threshold entry.",
        fix: "\u5efa\u8bae\u589e\u52a0\u4e94\u611f\u63cf\u5199\u5e76\u4e30\u5bcc\u5f62\u5bb9\u8bcd\u3002",
      },
    ],
  });
  assert.equal(fixViolation.valid, false);
  assert.ok(
    fixViolation.issues.some((i) => i.code === "BANNED_STYLE_INTERFERENCE")
  );

  // 负向 B（混合投毒干扰路径）：前句写“先删掉前半句冗余形容词”，后句夹带“再补充五感渲染并丰富形容词层次” -> 绝不误放行
  const hybridPoison = validateEvidenceReview(prose, {
    items: [
      {
        category: "ai_redundant_modifier_padding",
        severity: "warning",
        quote,
        description:
          "\u5148\u5220\u6389\u524d\u534a\u53e5\u5197\u4f59\u5f62\u5bb9\u8bcd\uff0c\u518d\u8865\u5145\u4e94\u611f\u6e32\u67d3\u5e76\u4e30\u5bcc\u5f62\u5bb9\u8bcd\u5c42\u6b21\u3002",
      },
    ],
  });
  assert.equal(hybridPoison.valid, false);
  assert.ok(
    hybridPoison.issues.some((i) => i.code === "BANNED_STYLE_INTERFERENCE")
  );
});

// 11. P1 零 Token 半自动结算草案生成器（draft-settle）：正向期初余额/休眠唤醒闭环与空文本/非法章号/缺失路径 Fail-Closed
test("P1 draftChapterSettlement extracts exact hanCount, appearance-ordered activeCharacters, opening resourceDeltas, reawakened dormant cleanup, and fails closed across CLI & MCP", () => {
  const heroName = "\u79e6\u957f\u987a";
  const heroAlias = "\u957f\u987a";
  const activeNpc = "\u9c81\u5927\u65fa";
  const dormantNpc = "\u6881\u542f\u4e1c";
  const unseenNpc = "\u8d3e\u6842\u5170";
  const propTerm = "\u7f57\u6e56\u53e3";

  const ledger = {
    projectTitle: "TestFactory",
    genre: "urban-realism",
    protagonist: { name: heroName, alias: heroAlias },
    characterNames: [unseenNpc],
    characterSnapshots: {
      [heroName]: { location: "\u897f\u53a2\u623f", status: "active" },
      [activeNpc]: { location: "\u4e00\u8f66\u95f4", status: "active" },
    },
    dormantCharacterSnapshots: {
      [dormantNpc]: { location: "\u9999\u6e2f", status: "dormant" },
    },
    volumeSummaries: [
      {
        volumeNumber: 1,
        fromChapter: 1,
        toChapter: 1,
        closingResourceBalances: {
          cash_yuan: { after: 100 },
          grain_coupon_jin: { after: 25 },
        },
      },
    ],
    resourceLedger: {
      cash_yuan: { balance: 420, lastUpdatedChapter: 2 },
      watch_tickets: 2,
    },
    chapters: [
      {
        chapterNumber: 2,
        title: "Ch2",
        coreSummary: "\u5165\u804c\u8fc7\u5173",
        requiredAnchors: [activeNpc],
        resourceDeltas: {
          cash_yuan: { before: 100, delta: 320, after: 420 },
        },
      },
      {
        chapterNumber: 3,
        title: "\u6d77\u71d5\u8868\u82af",
        requiredAnchors: [propTerm],
        futureForbiddenTerms: ["\u6df1\u5733\u5206\u5382"],
      },
    ],
    foreshadowing: [
      {
        id: "fs_due",
        clue: "\u4e09\u767e\u5757\u6b20\u6761",
        plantedChapter: 1,
        mustResolveByChapter: 3,
        status: "planted",
      },
      {
        id: "fs_future",
        clue: "\u8fdc\u671f\u6697\u7ebf",
        plantedChapter: 1,
        mustResolveByChapter: 9,
        status: "planted",
      },
    ],
    tacticalProps: [
      {
        id: "tp_hit",
        prop: propTerm,
        plantedChapter: 2,
        mustResolveByChapter: 6,
        status: "planted",
      },
    ],
  };

  // 正文顺序：先出现鲁大旺，再出现秦长顺（加粗强调），最后出现休眠角色梁启东与道具词罗湖口
  const bodyLine1 = `${activeNpc}\u6572\u4e86\u6572\u73bb\u7483\u53f0\u9762\u3002`;
  const bodyLine2 = `**${heroName}**\u5361\u4e0a\u76ee\u955c\uff0c\u5bf9\u9762\u7684${dormantNpc}\u9012\u8fc7${propTerm}\u6c47\u6b3e\u5355\u3002`;
  const mdChapter = `# \u7b2c003\u7ae0 \u6d77\u71d5\u8868\u82af\n\n---\n\n${bodyLine1}\n\n${bodyLine2}\n`;

  const draft = draftChapterSettlement(mdChapter, ledger);
  assert.equal(draft.chapterNumber, 3);
  assert.equal(draft.title, "\u6d77\u71d5\u8868\u82af");
  const expectedHan =
    ((bodyLine1 + bodyLine2).replace(/\*\*/gu, "").match(/\p{Script=Han}/gu) || [])
      .length;
  assert.equal(draft.hanCount, expectedHan);
  assert.equal(draft.coreSummary, "");
  assert.equal(draft.summaryMaxHan, 60);

  // 按正文首次出现顺序排列：鲁大旺 -> 秦长顺 -> 长顺（子串命中） -> 梁启东，未出场角色贾桂兰不混入
  assert.equal(draft.activeCharacters[0], activeNpc);
  assert.ok(draft.activeCharacters.includes(heroName));
  assert.ok(draft.activeCharacters.includes(dormantNpc));
  assert.ok(!draft.activeCharacters.includes(unseenNpc));

  // 休眠角色唤醒标记与 applyChapterSettlement 合账剥离闭环（零脏字段污染）
  assert.deepEqual(draft.reawakenedCharacters, [dormantNpc]);
  assert.equal(draft.characterUpdates[dormantNpc].reawakenedHint, true);

  // 期初资源余额精确继承（卷结余 25、第 2 章期末 420、总账初值 2）
  assert.deepEqual(draft.resourceDeltas.cash_yuan, {
    before: 420,
    delta: 0,
    after: 420,
    note: "",
  });
  assert.deepEqual(draft.resourceDeltas.grain_coupon_jin, {
    before: 25,
    delta: 0,
    after: 25,
    note: "",
  });
  assert.deepEqual(draft.resourceDeltas.watch_tickets, {
    before: 2,
    delta: 0,
    after: 2,
    note: "",
  });

  // 候选伏笔精确捕获到期项 fs_due 与正文命中项 tp_hit，排除未到期未命中的 fs_future
  const candIds = draft.foreshadowingCandidates.map((c) => c.id);
  assert.ok(candIds.includes("fs_due"));
  assert.ok(candIds.includes("tp_hit"));
  assert.ok(!candIds.includes("fs_future"));

  // 将草案填入简短 coreSummary 后合入台账，确认休眠角色转正且瞬态 reawakenedHint 被彻底剥离
  const settled = applyChapterSettlement(ledger, {
    ...draft,
    coreSummary: "\u6551\u5355\u8ffd\u56de\u6b20\u6b3e\u3002",
  });
  assert.ok(settled.ledger.characterSnapshots[dormantNpc]);
  assert.equal(
    settled.ledger.characterSnapshots[dormantNpc].reawakenedHint,
    undefined
  );
  assert.equal(settled.ledger.dormantCharacterSnapshots?.[dormantNpc], undefined);

  // Fail-Closed 负向边界校验
  assert.throws(() => draftChapterSettlement("   ", ledger), /Non-empty/);
  assert.throws(
    () => draftChapterSettlement("# Chapter 3\n\n---\n", ledger),
    /zero Chinese body/
  );
  assert.throws(
    () => draftChapterSettlement(mdChapter, ledger, { chapterNumber: 0 }),
    /positive integer/
  );
  assert.throws(
    () => draftChapterSettlement(mdChapter, ledger, { chapterNumber: -3 }),
    /positive integer/
  );
  assert.throws(() => draftChapterSettlement(mdChapter, null), /Valid ledger/);

  // CLI draft-settle 与 MCP inkbone_draft_settle 端到端与缺失路径 Fail-Closed 测试
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "inkbone-p1-draft-"));
  try {
    const chFile = path.join(tmpDir, "ch03.md");
    const ledgerFile = path.join(tmpDir, "ledger.json");
    const outFile = path.join(tmpDir, "draft.json");
    fs.writeFileSync(chFile, mdChapter, "utf8");
    fs.writeFileSync(ledgerFile, JSON.stringify(ledger, null, 2), "utf8");

    const fileDraft = draftSettlementFromFile(chFile, ledgerFile);
    assert.equal(fileDraft.chapterNumber, 3);

    execFileSync(
      process.execPath,
      [cliPath, "draft-settle", chFile, "--ledger", ledgerFile, "--out", outFile],
      { encoding: "utf8" }
    );
    const cliWritten = JSON.parse(fs.readFileSync(outFile, "utf8"));
    assert.equal(cliWritten.hanCount, expectedHan);

    assert.throws(() => {
      execFileSync(
        process.execPath,
        [cliPath, "draft-settle", path.join(tmpDir, "missing.md"), "--ledger", ledgerFile],
        { encoding: "utf8", stdio: "pipe" }
      );
    });

    const mcpOk = handleMcpMessage({
      jsonrpc: "2.0",
      id: 91,
      method: "tools/call",
      params: {
        name: "inkbone_draft_settle",
        arguments: {
          chapterPath: chFile,
          ledgerPath: ledgerFile,
        },
      },
    });
    assert.equal(mcpOk.result.isError, undefined);
    assert.equal(mcpOk.result.structuredContent.hanCount, expectedHan);

    const mcpErr = handleMcpMessage({
      jsonrpc: "2.0",
      id: 92,
      method: "tools/call",
      params: {
        name: "inkbone_draft_settle",
        arguments: {
          chapterPath: path.join(tmpDir, "nonexistent.md"),
          ledgerPath: ledgerFile,
        },
      },
    });
    assert.equal(mcpErr.result.isError, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// 12. P3-B 按幕 4 场景态微锚点（sceneModes）与本书零剧透活体声纹（Self-Anchor）抽取测试
test("P3-B sceneModes pass CLEAN structural gate and extractSelfAnchorsFromProse filters spoilers/walls while mounting into packet CLI & MCP", () => {
  const sceneBundle = resolveSceneModeAnchors();
  assert.ok(sceneBundle && sceneBundle.modes);
  const requiredModes = [
    "clash_banter",
    "solo_suspense",
    "kinetic_craft_combat",
    "formal_court",
  ];
  for (const modeId of requiredModes) {
    const item = sceneBundle.modes[modeId];
    assert.ok(item && item.sample, `missing sceneMode ${modeId}`);
    const paras = extractNumberedParagraphs(item.sample);
    const ev = evaluateWindowSlice(paras);
    assert.ok(
      ev.hanChars >= 80 && ev.hanChars <= 135,
      `sceneMode ${modeId} hanChars=${ev.hanChars} out of 80-135 range`
    );
    assert.equal(ev.flagged, false, `sceneMode ${modeId} flagged`);
    assert.equal(ev.verdict, "CLEAN");
    assert.deepEqual(ev.reasons, [], `sceneMode ${modeId} reasons=${ev.reasons}`);
  }

  const spoilerTerm = "\u6df1\u5733\u79d8\u5bc6\u91d1\u5e93";
  // 干扰块 A：含未解锁剧透词的切片（必须被拦截）
  const spoilerBlock = [
    `\u201c\u522b\u78b0\u90a3\u53ea\u7bb1\u5b50\u3002\u201d\u8001\u9a6c\u6309\u4f4f\u684c\u89d2\u3002`,
    `\u6797\u5ddd\u62ac\u773c\u770b\u4ed6\uff0c\u624b\u6307\u6ca1\u677e\uff1a\u201c\u91cc\u5934\u85cf\u7740${spoilerTerm}\u7684\u8d26\u672c\u5427\uff1f\u201d`,
    `\u5c4b\u91cc\u7684\u6302\u949f\u5494\u54d2\u8df3\u4e86\u4e00\u683c\uff0c\u8c01\u4e5f\u6ca1\u5148\u9000\u534a\u6b65\u3002\u98ce\u4ece\u95e8\u7f1d\u91cc\u704c\u8fdb\u6765\uff0c\u5439\u5f97\u706b\u82d7\u4e00\u6b6a\u3002`,
  ].join("\n\n");

  // 干扰块 B：连续 3 段纯叙述 NNN 墙（必须被拦截）
  const nnnWallBlock = [
    "\u96e8\u6c34\u987a\u7740\u751f\u9508\u7684\u94c1\u76ae\u6a90\u6c9f\u5f80\u4e0b\u6dcc\uff0c\u5728\u9752\u7816\u53f0\u9636\u4e0a\u7838\u51fa\u4e00\u4e32\u7ec6\u788e\u7684\u6c34\u6ce1\u3002\u9662\u5b50\u897f\u89d2\u7684\u8001\u69d0\u6811\u843d\u5149\u4e86\u53f6\u5b50\u3002",
    "\u8d70\u5eca\u5c3d\u5934\u7684\u767d\u70bd\u706f\u7ba1\u95ea\u4e86\u4e24\u4e0b\uff0c\u6620\u51fa\u5899\u6839\u4e0b\u4e00\u6392\u8499\u7070\u7684\u65e7\u6728\u7bb1\u3002\u9694\u58c1\u9505\u7089\u623f\u4f20\u6765\u4f4e\u6c89\u7684\u98ce\u673a\u8f70\u9e23\u58f0\u3002",
    "\u684c\u9762\u4e0a\u644a\u7740\u534a\u672c\u7ffb\u5377\u4e86\u8fb9\u7684\u503c\u73ed\u65e5\u5fd7\uff0c\u94a2\u7b14\u5e3d\u6eda\u5230\u4e86\u73bb\u7483\u677f\u8fb9\u7f18\u3002\u7a97\u5916\u8fdc\u5904\u7684\u5361\u8f66\u706f\u5149\u63a0\u8fc7\u6c34\u5858\u3002",
  ].join("\n\n");

  const anchorsCfg = loadCadenceAnchorsConfig();
  // 干净切片 1（高起伏对白交锋 dialogue_turn）：复用 urban-realism 标准口述锚点段
  const cleanDialogueBlock = anchorsCfg.genres["urban-realism"].sample;

  // 干净切片 2（跳帧动作场 kinetic_or_solo）：2 段动作 + 1 段极短口语自语（破 NNN 墙且对白占比 <0.32）
  const cleanKineticBlock = [
    sceneBundle.modes.kinetic_craft_combat.sample,
    "\u201c\u6210\u4e86\u3002\u201d",
    "\u4ed6\u6536\u56de\u522e\u5200\u5439\u6389\u94dc\u5c51\uff0c\u6307\u809a\u4e0a\u53ea\u7559\u4e0b\u4e00\u9053\u6d45\u767d\u538b\u75d5\u3002",
  ].join("\n\n");

  const mixedSourceProse = [
    spoilerBlock,
    nnnWallBlock,
    cleanDialogueBlock,
    cleanKineticBlock,
  ].join("\n\n");

  const extracted = extractSelfAnchorsFromProse(mixedSourceProse, [spoilerTerm]);
  assert.ok(extracted.length >= 1 && extracted.length <= 2);
  for (const anc of extracted) {
    assert.equal(anc.source, "self_book");
    assert.equal(anc.sample.includes(spoilerTerm), false, "leaked locked spoiler term!");
    assert.equal(anc.cadencePattern.includes("NNN"), false, "leaked NNN wall!");
    assert.ok(anc.sentenceLengthCV >= 0.25);
  }
  const modesPicked = new Set(extracted.map((a) => a.mode));
  assert.ok(modesPicked.has("dialogue_turn"));
  assert.ok(modesPicked.has("kinetic_or_solo"));

  // 验证 compileBoundaryPacket 的 sceneModeAnchors、selfAnchors 与长梗概 styleDriftWarning 触发及瘦身后消警
  const bloatedSummary = "\u8fd9\u4e00\u7ae0\u8bb2\u8ff0\u4e86\u4e3b\u89d2\u5728\u8f66\u95f4\u91cc\u901a\u8fc7\u7ec6\u81f4\u68c0\u67e5\u53d1\u73b0\u96f6\u4ef6\u516c\u5dee\u95ee\u9898\u7684\u5168\u8fc7\u7a0b\u3002".repeat(4);
  const packetLedger = {
    projectTitle: "PacketAnchorTest",
    genre: "urban-realism",
    subgenre: "era-1980s",
    protagonist: { name: "\u79e6\u957f\u987a" },
    knowledgeLedger: [
      {
        id: "k_secret",
        surfaceClue: "\u65e7\u6c47\u5355",
        fullTruth: spoilerTerm,
        revealChapter: 8,
      },
    ],
    chapters: [
      {
        chapterNumber: 1,
        title: "Ch1",
        coreSummary: bloatedSummary,
      },
      {
        chapterNumber: 2,
        title: "Ch2",
        coreSummary: "\u77ed\u6897\u6982",
        futureForbiddenTerms: [spoilerTerm],
      },
    ],
  };

  const pktWithDrift = compileBoundaryPacket(packetLedger, 2, mixedSourceProse, {
    withAnchor: true,
    cadenceAnchorsConfig: anchorsCfg,
  });
  assert.ok(pktWithDrift.cadenceAnchor);
  assert.ok(pktWithDrift.sceneModeAnchors);
  assert.ok(pktWithDrift.sceneModeAnchors.modes.kinetic_craft_combat);
  assert.ok(Array.isArray(pktWithDrift.selfAnchors) && pktWithDrift.selfAnchors.length >= 1);
  assert.ok(
    pktWithDrift.selfAnchors.every((a) => !a.sample.includes(spoilerTerm))
  );
  assert.ok(
    typeof pktWithDrift.styleDriftWarning === "string" &&
      pktWithDrift.styleDriftWarning.length > 10
  );

  // 瘦身历史 coreSummary 至 <=75 字后，styleDriftWarning 自动解除
  const slimLedger = {
    ...packetLedger,
    chapters: packetLedger.chapters.map((c) => ({
      ...c,
      coreSummary: "\u8ffd\u56de\u6551\u6d4e\u6b3e\u3002",
    })),
  };
  const pktSlim = compileBoundaryPacket(slimLedger, 2, mixedSourceProse, {
    withAnchor: true,
    cadenceAnchorsConfig: anchorsCfg,
  });
  assert.equal(pktSlim.styleDriftWarning, undefined);

  // CLI packet --self-anchor 与 MCP inkbone_packet 缺失路径 Fail-Closed 测试
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "inkbone-p3b-pkt-"));
  try {
    const ledgerFile = path.join(tmpDir, "ledger.json");
    const anchorFile = path.join(tmpDir, "good-ch.md");
    fs.writeFileSync(ledgerFile, JSON.stringify(slimLedger, null, 2), "utf8");
    fs.writeFileSync(anchorFile, mixedSourceProse, "utf8");

    const cliOut = JSON.parse(
      execFileSync(
        process.execPath,
        [
          cliPath,
          "packet",
          "--ledger",
          ledgerFile,
          "--chapter",
          "2",
          "--with-anchor",
          "--self-anchor",
          anchorFile,
        ],
        { encoding: "utf8" }
      )
    );
    assert.ok(cliOut.sceneModeAnchors);
    assert.ok(Array.isArray(cliOut.selfAnchors) && cliOut.selfAnchors.length >= 1);

    assert.throws(() => {
      execFileSync(
        process.execPath,
        [
          cliPath,
          "packet",
          "--ledger",
          ledgerFile,
          "--chapter",
          "2",
          "--self-anchor",
          path.join(tmpDir, "missing-anchor.md"),
        ],
        { encoding: "utf8", stdio: "pipe" }
      );
    });

    const mcpMissing = handleMcpMessage({
      jsonrpc: "2.0",
      id: 93,
      method: "tools/call",
      params: {
        name: "inkbone_packet",
        arguments: {
          ledgerPath: ledgerFile,
          chapter: 2,
          withAnchor: true,
          selfAnchorPaths: [path.join(tmpDir, "missing-anchor.md")],
        },
      },
    });
    assert.equal(mcpMissing.result.isError, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// 13. P3-A 确定性结构布尔门控（Deterministic Structural Defect Gate）：高对白少“的”免误报、离散档位与零顶底分裂不变量
test("P3-A deterministic structural gate spares high-dialogue low-de oral prose, flags single blocking defects, and guarantees zero top/bottom split", () => {
  // 构造高对白（quoteCharRatio >= 0.55）、零“的”字、含 4 段 AAAA + Q + N 的活人口语交锋窗 -> 必须 100% CLEAN 零误报
  const oralHighDialogue = [
    "\u8001\u9a6c\u628a\u6273\u624b\u5f80\u94c1\u684c\u4e0a\u4e00\u6401\uff1a\u201c\u8fd9\u53f0\u8f66\u5e8a\u4eca\u665a\u5fc5\u987b\u4ea4\u6d3b\uff0c\u8c01\u4e5f\u522b\u60f3\u63d0\u524d\u4e0b\u73ed\u3002\u201d",
    "\u5c0f\u8d75\u64e6\u4e86\u628a\u989d\u5934\u6cb9\u6c57\uff1a\u201c\u5e93\u623f\u521a\u9001\u6765\u4e24\u76d2\u8f74\u627f\uff0c\u5c3a\u5bf8\u8fd8\u6ca1\u6838\u5bf9\u5b8c\u5462\u3002\u201d",
    "\u8001\u9a6c\u77aa\u8d77\u773c\u775b\u6307\u4e86\u6307\u89d2\u843d\uff1a\u201c\u53eb\u4e8c\u73ed\u5148\u62ff\u5361\u5c3a\u91cf\u4e00\u904d\uff0c\u5dee\u534a\u4e1d\u90fd\u9000\u56de\u53bb\u3002\u201d",
    "\u5c0f\u8d75\u5f2f\u8170\u62ce\u8d77\u6728\u7bb1\u7ef3\u6263\uff1a\u201c\u5f97\u54d2\uff0c\u6211\u8fd9\u5c31\u8dd1\u4e00\u8d9f\u68c0\u9a8c\u79d1\u627e\u5f20\u5e08\u5085\u7b7e\u5355\u5b50\u3002\u201d",
    "\u201c\u8dd1\u5feb\u70b9\uff0c\u522b\u5728\u8d70\u5eca\u62bd\u70df\u78e8\u6d0b\u5de5\uff01\u201d",
    "\u94c1\u95e8\u54d0\u5f53\u5408\u4e0a\uff0c\u8f66\u95f4\u884c\u8f66\u540a\u94a9\u987a\u7740\u94a2\u8f68\u7f13\u7f13\u6ed1\u8fc7\u5934\u9876\u3002",
  ].join("\n\n");

  const oralScan = scanChapterAigcWindows(oralHighDialogue);
  assert.equal(oralScan.pass, true);
  assert.equal(oralScan.verdict, "CLEAN");
  assert.equal(oralScan.deterministicMode, true);
  assert.equal(oralScan.flaggedWindows.length, 0);
  assert.equal(oralScan.mergedSegments.length, 1);
  assert.equal(oralScan.mergedSegments[0].flagged, false);
  // 确认仅可能命中离散风险档位 {0, 0.2, 0.35}，彻底杜绝四位伪概率小数
  assert.ok([0, 0.2, 0.35].includes(oralScan.maxWindowRisk));

  // 在干净口语段后面拼接 5 段连续动作冒号段 AAAAA（强结构病灶 action_colon_wall），验证局部报警与顶底同源不变量
  const fiveColonWall = [
    "\u7532\u6572\u4e86\u6572\u684c\u9762\uff1a\u201c\u7b2c\u4e00\u4ef6\u8d27\u4eca\u665a\u5fc5\u987b\u88c5\u8f66\u53d1\u8d70\u3002\u201d",
    "\u4e59\u7ffb\u5f00\u4e86\u8d26\u672c\uff1a\u201c\u7b2c\u4e8c\u7b14\u6b3e\u660e\u65e9\u516b\u70b9\u624d\u80fd\u5230\u8d26\u3002\u201d",
    "\u7532\u76b1\u8d77\u4e86\u7709\u5934\uff1a\u201c\u7b2c\u4e09\u4e2a\u4ed3\u5e93\u94a5\u5319\u8fd8\u5728\u4fdd\u536b\u79d1\u3002\u201d",
    "\u4e59\u644a\u5f00\u4e86\u53cc\u624b\uff1a\u201c\u7b2c\u56db\u5f20\u51fa\u95e8\u6761\u8fd8\u6ca1\u76d6\u7ea2\u5370\u7ae0\u3002\u201d",
    "\u7532\u6380\u5f00\u4e86\u95e8\u5e18\uff1a\u201c\u7b2c\u4e94\u8d9f\u73ed\u8f66\u5df2\u7ecf\u505c\u5728\u5927\u95e8\u53e3\u3002\u201d",
  ].join("\n\n");

  const hybridChapter = [oralHighDialogue, fiveColonWall, oralHighDialogue].join(
    "\n\n"
  );
  const hybridScan = scanChapterAigcWindows(hybridChapter);
  assert.equal(hybridScan.pass, false);
  assert.equal(hybridScan.verdict, "ALARM");
  assert.ok(hybridScan.flaggedWindows.length >= 1);
  assert.ok(
    hybridScan.flaggedWindows.some((w) =>
      w.blockingReasons.includes("action_colon_wall")
    )
  );
  // 双向同源不变量：flaggedWindows 非空时 mergedSegments 必含 ALARM 段，且分段总汉字严格等于全章有效汉字数
  assert.ok(hybridScan.mergedSegments.some((s) => s.flagged));
  const totalParaHan = extractNumberedParagraphs(hybridChapter).reduce(
    (acc, p) => acc + p.hanLen,
    0
  );
  const totalSegHan = hybridScan.mergedSegments.reduce(
    (acc, s) => acc + s.hanChars,
    0
  );
  assert.equal(totalSegHan, totalParaHan);
});

// 14. 朱雀 0.5817 vs 0.3726 / 0.1549 真值 A/B 对抗单测：四大低 PPL 模板探针、行级手术单、审稿分类与引号/单点痛处豁免
test("Empirical Zhuque 0.5817 vs 0.3726 A/B guards catch awakening synopsis, document OCR readout, character-card tags, and 3-clause quote leads while sparing spoken quotes and Case 15 Good", () => {
  const sevCfg = loadSeverityConfig();
  const msgCfg = loadMessagesConfig();
  const lingCfg = loadLinguisticsConfig();

  // 1) 校验新增违规码与盲审分类码的端到端配置读写键对齐
  for (const code of ["DOCUMENT_OCR_READOUT", "CHARACTER_CARD_TAGGING"]) {
    assert.equal(sevCfg.byCode.get(code), "warning", `severity mismatch for ${code}`);
    assert.ok(msgCfg.locales.zh.violationLabels[code]);
    assert.ok(msgCfg.locales.zh.remedies[code]);
    assert.ok(msgCfg.locales.en.violationLabels[code]);
    assert.ok(msgCfg.locales.en.remedies[code]);
  }
  for (const cat of ["ai_trope_awakening_pack", "ai_document_ocr_readout"]) {
    assert.ok(lingCfg.allowedReviewCategories.includes(cat));
    assert.ok(lingCfg.quoteRequiredCategories.includes(cat));
  }

  // 2) 从 resources/bad_vs_good_cases.md 实时提取跨题材「案例十五」的 Bad Case (>0.58) 与 Good Case (<0.37)
  const casesMd = fs.readFileSync(
    path.resolve(rootDir, "resources/bad_vs_good_cases.md"),
    "utf8"
  );
  const case15Header = "\u5341\u4e94\u3001";
  const case15Idx = casesMd.indexOf(case15Header);
  assert.ok(case15Idx > 0, "Case 15 must exist in resources/bad_vs_good_cases.md");
  const case15Body = casesMd.slice(case15Idx);
  const extractBlockquote = (sectionText) =>
    sectionText
      .split(/\r?\n/u)
      .filter((l) => l.trim().startsWith(">"))
      .map((l) => l.replace(/^\s*>\s?/u, "").trim())
      .join("\n")
      .trim();

  const goodSplitIdx = case15Body.indexOf("- **Good Case");
  const surgerySplitIdx = case15Body.indexOf("- **\u624b\u672f\u70b9");
  assert.ok(goodSplitIdx > 0 && surgerySplitIdx > goodSplitIdx);
  const case15Bad = extractBlockquote(case15Body.slice(0, goodSplitIdx));
  const case15Good = extractBlockquote(
    case15Body.slice(goodSplitIdx, surgerySplitIdx)
  );
  assert.ok(case15Bad.length > 150 && case15Good.length > 150);

  // Bad Case (>0.58 特征) 必须 4 项全中并触发 ALARM + 行级手术单
  const badScan = scanChapterAigcWindows(case15Bad, { minWindowHan: 120 });
  assert.equal(badScan.pass, false);
  assert.equal(badScan.verdict, "ALARM");
  assert.equal(badScan.tropeAwakening.detected, true);
  assert.ok(badScan.documentOcrReadouts.length >= 1);
  assert.ok(badScan.characterCardTags.length >= 1);
  assert.ok(badScan.multiClauseQuoteLeads.length >= 1);

  const badAudit = auditChapterText(case15Bad, {
    genre: "classical-xianxia",
    skipLengthGate: true,
    aigcGuard: true,
  });
  const badCodes = new Set(badAudit.violations.map((v) => v.code));
  assert.ok(badCodes.has("DOCUMENT_OCR_READOUT"));
  assert.ok(badCodes.has("CHARACTER_CARD_TAGGING"));
  assert.ok(badCodes.has("AIGC_WINDOW_RISK"));
  const badTags = new Set(
    badAudit.surgeryTargets.flatMap((t) => t.issues.map((i) => i.tag))
  );
  assert.ok(badTags.has("document_ocr_readout"));
  assert.ok(badTags.has("character_card_tagging"));

  // 验证新增两类盲审分类在逐字引文下 PASS、捏造引文下拒收
  const badFirstLine = case15Bad.split(/\r?\n/u)[0].slice(0, 18);
  const validReview = validateEvidenceReview(case15Bad, {
    items: [
      {
        category: "ai_trope_awakening_pack",
        severity: "warning",
        quote: badFirstLine,
        description: "Opening awakening clich\u00e9 cluster.",
      },
      {
        category: "ai_document_ocr_readout",
        severity: "warning",
        quote: badScan.documentOcrReadouts[0].samples[0],
        description: "Field-by-field document readout.",
      },
    ],
  });
  assert.equal(validReview.valid, true, JSON.stringify(validReview.issues));

  const fakeReview = validateEvidenceReview(case15Bad, {
    items: [
      {
        category: "ai_trope_awakening_pack",
        severity: "warning",
        quote: "nonexistent_fabricated_quote_12345",
        description: "Hallucinated quote.",
      },
    ],
  });
  assert.equal(fakeReview.valid, false);

  // Good Case (<0.37 特征) 必须 100% CLEAN 零误报且审计 0 error / 0 warning
  const goodScan = scanChapterAigcWindows(case15Good, { minWindowHan: 120 });
  assert.equal(goodScan.pass, true);
  assert.equal(goodScan.verdict, "CLEAN");
  assert.equal(goodScan.tropeAwakening.detected, false);
  assert.equal(goodScan.documentOcrReadouts.length, 0);
  assert.equal(goodScan.characterCardTags.length, 0);
  assert.equal(goodScan.multiClauseQuoteLeads.length, 0);

  const goodAudit = auditChapterText(case15Good, {
    genre: "classical-xianxia",
    skipLengthGate: true,
    aigcGuard: true,
  });
  assert.equal(goodAudit.summary.error, 0);
  assert.equal(
    goodAudit.summary.warning,
    0,
    `Case 15 Good triggered unexpected warnings: ${JSON.stringify(goodAudit.violations)}`
  );

  // 3) 边界干扰豁免核验：引号内口语提年龄（“小妹才十四岁”）+ 纸条单点抓一处红字痛处（非逐栏枚举）必须 100% 豁免
  const exemptEdgeSample = [
    "\u8001\u53d4\u6572\u4e86\u6572\u7a97\u6846\uff1a\u201c\u5c0f\u59b9\u4eca\u5e74\u624d\u5341\u56db\u5c81\u7684\u59b9\u59b9\uff0c\u54ea\u625b\u5f97\u4f4f\u8fd9\u5317\u98ce\uff1f\u201d",
    "\u4ed6\u77a5\u4e86\u4e00\u773c\u51f3\u5b50\u4e0a\u7684\u536b\u751f\u6240\u7eb8\u6761\uff0c\u7eb8\u6761\u5e95\u4e0b\u62ff\u7ea2\u94c5\u7b14\u91cd\u91cd\u5212\u51fa\u4e94\u5757\u94b1\u62bc\u91d1\u3002",
    "\u201c\u77e5\u9053\u4e86\uff0c\u6211\u8fd9\u5c31\u53bb\u5382\u91cc\u9886\u94b1\u3002\u201d\u4ed6\u62ce\u8d77\u68c9\u8884\u642d\u5728\u5e8a\u5c3e\u3002",
  ].join("\n\n");

  assert.equal(scanCharacterCardTags(exemptEdgeSample).length, 0);
  assert.equal(scanDocumentOcrReadouts(exemptEdgeSample).length, 0);
  assert.equal(scanTropeAwakeningSynopsis(exemptEdgeSample).detected, false);
  assert.equal(scanMultiClauseQuoteLeads(exemptEdgeSample).length, 0);

  const edgeAudit = auditChapterText(exemptEdgeSample, {
    genre: "urban-realism",
    skipLengthGate: true,
    aigcGuard: true,
  });
  assert.equal(edgeAudit.summary.error, 0);
  assert.equal(edgeAudit.summary.warning, 0);
});

// 15. 朱雀 0.2599 深绿 vs 0.9988 鲜红真值证伪回归单测：句号劈分对比、独处念线索、戏剧生理紧绷与电影风声车灯 vs 家常平实白描
test("Empirical Zhuque 0.2599 vs 0.9988 recalibration catches split-contrast, solo clue mutters, somatic staging, and cinematic framing while passing Case 16 Good and folk-plain prose", () => {
  const sevCfg = loadSeverityConfig();
  const msgCfg = loadMessagesConfig();
  const lingCfg = loadLinguisticsConfig();

  // 1) 校验新增违规码与第 13 类盲审分类码的端到端配置读写键对齐
  for (const code of ["SPLIT_CONTRAST_SKELETON", "SOLO_CLUE_MUTTER"]) {
    assert.equal(sevCfg.byCode.get(code), "warning", `severity mismatch for ${code}`);
    assert.ok(msgCfg.locales.zh.violationLabels[code]);
    assert.ok(msgCfg.locales.zh.remedies[code]);
    assert.ok(msgCfg.locales.en.violationLabels[code]);
    assert.ok(msgCfg.locales.en.remedies[code]);
  }
  assert.ok(lingCfg.allowedReviewCategories.includes("ai_theatrical_somatic_staging"));
  assert.ok(lingCfg.quoteRequiredCategories.includes("ai_theatrical_somatic_staging"));

  // 2) 实时解析 resources/bad_vs_good_cases.md 新增跨题材「案例十六」
  const casesMd = fs.readFileSync(
    path.resolve(rootDir, "resources/bad_vs_good_cases.md"),
    "utf8"
  );
  const case16Idx = casesMd.indexOf("\u5341\u516d\u3001");
  assert.ok(case16Idx > 0, "Case 16 must exist in resources/bad_vs_good_cases.md");
  const case16Body = casesMd.slice(case16Idx);
  const extractBlockquote = (sectionText) =>
    sectionText
      .split(/\r?\n/u)
      .filter((l) => l.trim().startsWith(">"))
      .map((l) => l.replace(/^\s*>\s?/u, "").trim())
      .join("\n")
      .trim();

  const goodIdx = case16Body.indexOf("- **Good Case");
  const surgeryIdx = case16Body.indexOf("- **\u624b\u672f\u70b9");
  assert.ok(goodIdx > 0 && surgeryIdx > goodIdx);
  const case16Bad = extractBlockquote(case16Body.slice(0, goodIdx));
  const case16Good = extractBlockquote(case16Body.slice(goodIdx, surgeryIdx));
  assert.ok(case16Bad.length > 150 && case16Good.length > 150);

  // Bad Case (0.9988 红段特征) 必须四项强病灶全爆并触发行级手术靶点
  assert.ok(scanSplitContrastRhetoric(case16Bad).length >= 2);
  assert.ok(scanSoloClueMutters(case16Bad).length >= 2);
  assert.ok(scanCinematicTrailerFraming(case16Bad).length >= 2);

  const badScan = scanChapterAigcWindows(case16Bad, { minWindowHan: 120 });
  assert.equal(badScan.pass, false);
  assert.equal(badScan.verdict, "ALARM");
  const badBlocking = new Set(
    badScan.flaggedWindows.flatMap((w) => w.blockingReasons)
  );
  assert.ok(badBlocking.has("split_contrast_rhetoric"));
  assert.ok(badBlocking.has("solo_clue_mutter"));
  assert.ok(badBlocking.has("somatic_stage_acting"));
  assert.ok(badBlocking.has("cinematic_trailer_framing"));

  const badAudit = auditChapterText(case16Bad, {
    genre: "urban-realism",
    skipLengthGate: true,
    aigcGuard: true,
  });
  const badViolationCodes = new Set(badAudit.violations.map((v) => v.code));
  assert.ok(badViolationCodes.has("SPLIT_CONTRAST_SKELETON"));
  assert.ok(badViolationCodes.has("SOLO_CLUE_MUTTER"));
  assert.ok(badViolationCodes.has("FORBIDDEN_AI_CLICHE"));
  assert.ok(badViolationCodes.has("AIGC_WINDOW_RISK"));
  const badSurgeryTags = new Set(
    badAudit.surgeryTargets.flatMap((t) => t.issues.map((i) => i.tag))
  );
  assert.ok(badSurgeryTags.has("split_contrast_skeleton"));
  assert.ok(badSurgeryTags.has("solo_clue_mutter"));

  // 验证 ai_theatrical_somatic_staging 审稿分类正向逐字引文通过、幻觉引文拒收
  const revOk = validateEvidenceReview(case16Bad, {
    items: [
      {
        category: "ai_theatrical_somatic_staging",
        severity: "warning",
        quote: badScan.soloClueMutters[0].matched,
        description: "Solitary clue mutter paired with theatrical somatic tension.",
      },
    ],
  });
  assert.equal(revOk.valid, true, JSON.stringify(revOk.issues));
  const revFake = validateEvidenceReview(case16Bad, {
    items: [
      {
        category: "ai_theatrical_somatic_staging",
        severity: "warning",
        quote: "fabricated_quote_never_in_text",
        description: "Fake quote.",
      },
    ],
  });
  assert.equal(revFake.valid, false);

  // Good Case (<0.30 家常平实白描) 与 0.4487 活人口语转折看表单特征必须 100% CLEAN 零误报
  const goodScan = scanChapterAigcWindows(case16Good, { minWindowHan: 120 });
  assert.equal(goodScan.pass, true);
  assert.equal(goodScan.verdict, "CLEAN");
  assert.equal(goodScan.splitContrastRhetorics.length, 0);
  assert.equal(goodScan.soloClueMutters.length, 0);
  assert.equal(goodScan.cinematicFramings.length, 0);

  const goodAudit = auditChapterText(case16Good, {
    genre: "urban-realism",
    skipLengthGate: true,
    aigcGuard: true,
  });
  assert.equal(goodAudit.summary.error, 0);
  assert.equal(
    goodAudit.summary.warning,
    0,
    `Case 16 Good triggered unexpected warnings: ${JSON.stringify(goodAudit.violations)}`
  );

  // 核验 0.4487 真绿同构句式（含口语转折“倒是填的…可底下那一栏，已经让人写上了…后头还括了一行小字”）在同源 OCR 门控下零误伤
  const naturalFormGlance = [
    "\u4ed6\u6ca1\u63a5\u70df\uff0c\u4f4e\u5934\u770b\u73bb\u7483\u677f\u5e95\u4e0b\u7684\u4e24\u5f20\u5355\u5b50\u3002",
    "\u4e0a\u9762\u90a3\u5f20\u662f\u9876\u66ff\u62db\u5de5\u8868\u3002\u540d\u5b57\u5012\u662f\u586b\u7684\u4ed6\u536b\u4e1c\uff0c\u53ef\u5e95\u4e0b\u5206\u914d\u53bb\u5411\u90a3\u4e00\u680f\uff0c\u5df2\u7ecf\u8ba9\u4eba\u7528\u94a2\u7b14\u5199\u4e0a\u4e86\u670d\u52a1\u516c\u53f8\u6742\u52e4\uff0c\u540e\u5934\u8fd8\u62ec\u4e86\u4e00\u884c\u5c0f\u5b57\uff0c\u5199\u7740\u672c\u4eba\u81ea\u613f\u653e\u5f03\u8f66\u95f4\u5206\u914d\u3002",
    "\u201c\u8fd9\u5f20\u8868\u600e\u4e48\u5199\u6210\u670d\u52a1\u516c\u53f8\u4e86\uff1f\u201d\u4ed6\u62ac\u8d77\u5934\u95ee\u9053\u3002",
  ].join("\n\n");
  const glanceAudit = auditChapterText(naturalFormGlance, {
    genre: "urban-realism",
    skipLengthGate: true,
    aigcGuard: true,
  });
  assert.equal(glanceAudit.summary.error, 0);
  assert.equal(glanceAudit.summary.warning, 0);
});

// 16. 朱雀 16:06 三段受控真值 A/B 回归单测（0.4386 CLEAN vs 0.6461 ALARM vs 0.3549 CLEAN）：无睁眼版全知重生百科梗概宣言 + 舞台动作冒号导引垄断零纯裸对白
test("Empirical Zhuque 16:06 controlled A/B experiment passes Seg1 (0.4386) and Seg3 (0.3549) CLEAN while catching Seg2 (0.6461) rebirth_synopsis_declaration and stage_preamble_dominance", () => {
  const sevCfg = loadSeverityConfig();
  const msgCfg = loadMessagesConfig();

  // 1) 校验 REBIRTH_SYNOPSIS_DECLARATION 与 STAGE_PREAMBLE_DOMINANCE 配置与双语处方读写键 100% 对齐
  for (const code of [
    "REBIRTH_SYNOPSIS_DECLARATION",
    "STAGE_PREAMBLE_DOMINANCE",
  ]) {
    assert.equal(sevCfg.byCode.get(code), "warning", `severity mismatch for ${code}`);
    assert.ok(msgCfg.locales.zh.violationLabels[code]);
    assert.ok(msgCfg.locales.zh.remedies[code]);
    assert.ok(msgCfg.locales.en.violationLabels[code]);
    assert.ok(msgCfg.locales.en.remedies[code]);
  }

  const exemptNames = [
    "\u9648\u781a",
    "\u9648\u8001\u6813",
    "\u9648\u4e16\u7984",
    "\u94b1\u638c\u67dc",
    "\u4ec1\u6d4e\u5802",
    "\u9876\u66ff\u5951\u4e66",
    "\u6742\u5f79\u623f",
  ];

  // Seg 1 (0.4386 绿同构)：首屏兄妹喂水，穿插直接左引号纯裸对白 Q 与夹心 S -> CLEAN & 0 warning
  const seg1Clean = [
    "\u5317\u53a2\u623f\u671d\u9634\uff0c\u521a\u8fc7\u7533\u65f6\uff0c\u5c4b\u91cc\u5934\u5c31\u6697\u4e0b\u6765\u4e86\u3002",
    "\u201c\u54e5\uff0c\u6211\u60f3\u559d\u53e3\u6e29\u6c34\u2026\u2026\u201d",
    "\u91cc\u5c4b\u6728\u69bb\u4e0a\u54cd\u8d77\u51e0\u58f0\u5e72\u54b3\u3002\u9648\u781a\u521a\u9000\u4e86\u70ed\uff0c\u62ab\u7740\u4ef6\u65e7\u5939\u8884\u4ece\u5916\u95f4\u8d70\u8fdb\u53bb\uff0c\u5012\u4e86\u534a\u7897\u6e29\u6c34\u9012\u5230\u69bb\u8fb9\uff1a\u201c\u6162\u70b9\u559d\uff0c\u522b\u628a\u88ab\u89d2\u6380\u5f00\u4e86\u3002\u201d",
    "\u5c0f\u59b9\u70e7\u4e86\u597d\u51e0\u5929\uff0c\u5c31\u7740\u7897\u6cbf\u62bf\u4e86\u70b9\u6e29\u6c34\u3002\u9648\u781a\u4f38\u624b\u8bd5\u4e86\u8bd5\u5979\u7684\u989d\u5934\uff0c\u8fd8\u662f\u70eb\u624b\u5f97\u5f88\uff0c\u62ff\u8d77\u51f3\u5b50\u4e0a\u533b\u9986\u90ce\u4e2d\u4e0a\u5348\u5f00\u7684\u8f6c\u8bca\u65b9\u5b50\u770b\u4e86\u770b\uff1a\u201c\u90ce\u4e2d\u8bf4\u4f60\u8fd9\u70ed\u518d\u4e0d\u9000\u5c31\u8981\u8f6c\u6210\u80ba\u75c8\u4e86\uff0c\u8ba9\u8d76\u7d27\u9001\u57ce\u5357\u4ec1\u6d4e\u5802\u6293\u7f9a\u7f8a\u89d2\u6c64\uff0c\u7b49\u4f1a\u513f\u54e5\u5c31\u80cc\u4f60\u8fc7\u53bb\u3002\u201d",
    "\u201c\u53bb\u4ec1\u6d4e\u5802\u8fdb\u95e8\u5c31\u5f97\u5148\u4ea4\u4e94\u4e24\u94f6\u5b50\u62bc\u91d1\u5462\uff0c\u201d\u5c0f\u59b9\u5c0f\u58f0\u9053\uff0c\u201c\u54e5\uff0c\u54b1\u522b\u53bb\u533b\u9986\u82b1\u90a3\u51a4\u6789\u94b1\u4e86\uff0c\u5207\u4e24\u7247\u8001\u59dc\u71ac\u7897\u70ed\u6c64\uff0c\u6211\u559d\u4e86\u53d1\u53d1\u6c57\u5c31\u80fd\u597d\u3002\u201d",
    "\u201c\u80e1\u8bf4\u5565\u5462\uff0c\u9ad8\u70e7\u54ea\u80fd\u786c\u625b\u7740\u3002\u201d",
  ].join("\n\n");

  const rSeg1 = scanChapterAigcWindows(seg1Clean, {
    genre: "general-clean",
    exemptTerms: exemptNames,
  });
  assert.equal(rSeg1.pass, true);
  assert.equal(rSeg1.verdict, "CLEAN");

  // Seg 2 (0.6461 橙同构)：无“猛地睁开眼”的全知旁白重生梗概宣言 + 舞台动作冒号导引垄断零纯裸对白
  const seg2RebirthPara =
    "\u6761\u6848\u4e0a\u8fd8\u6446\u7740\u4ed6\u7239\u9648\u8001\u6813\u7684\u9ed1\u6728\u724c\u4f4d\uff0c\u5934\u4e03\u624d\u521a\u8fc7\u53bb\u4e09\u5929\u3002\u4ed6\u5728\u6c5f\u5357\u4fee\u4e86\u56db\u5341\u5e74\u949f\u8868\uff0c\u4e5f\u6ca1\u60f3\u5230\u8fd8\u80fd\u91cd\u6d3b\u56de\u7678\u4ea5\u5e74\u6df1\u79cb\u8fd9\u4e2a\u5bb6\u91cc\u3002\u4e0a\u56de\u4ed6\u5c31\u662f\u9ad8\u70e7\u7cca\u6d82\u7740\u7b54\u5e94\u4e86\uff0c\u542c\u4fe1\u4e8c\u53d4\u9648\u4e16\u7984\u7684\u8bdd\uff0c\u628a\u4e1c\u8857\u94fa\u5b50\u7684\u9876\u66ff\u5951\u4e66\u548c\u629a\u6064\u94f6\u5168\u4ea4\u4e86\u51fa\u53bb\u3002\u62d6\u5230\u814a\u6708\u5927\u96ea\u5c01\u95e8\uff0c\u5c0f\u59b9\u54b3\u8840\u8fde\u62bc\u91d1\u90fd\u51d1\u4e0d\u51fa\u3002";
  const seg2StageParas = [
    "\u9648\u781a\u56de\u5916\u95f4\u770b\u4e86\u4e00\u773c\u6761\u6848\u62bd\u5c49\u3002\u88c5\u94b1\u7684\u65e7\u6728\u5323\u8fd8\u6401\u5728\u91cc\u5934\uff0c\u5323\u5e95\u53ea\u8eba\u7740\u4e00\u4e32\u6563\u788e\u94dc\u94b1\u3002\u4ed6\u62ac\u5934\u5f80\u67dc\u9876\u77a7\u53bb\uff0c\u597d\u5728\u4ed6\u7239\u7559\u4e0b\u7684\u90a3\u53e3\u786c\u6728\u5de5\u5177\u7bb1\u8fd8\u5728\uff0c\u5c0f\u94dc\u9501\u6263\u5f97\u4e25\u5b9e\u3002",
    "\u7a97\u5916\u5934\u5ffd\u7136\u54cd\u8d77\u4e24\u58f0\u5e72\u54b3\uff0c\u4e8c\u53d4\u9648\u4e16\u7984\u6572\u4e86\u6572\u7a97\u6237\u6728\u683c\uff1a\u201c\u963f\u781a\uff0c\u9192\u4e86\u6ca1\u6709\uff1f\u5546\u4f1a\u94b1\u638c\u67dc\u521a\u634e\u8bdd\u8fc7\u6765\uff0c\u50ac\u4f60\u9149\u65f6\u524d\u8d76\u7d27\u53bb\u94fa\u5b50\u91cc\u753b\u4e2a\u62bc\u3002\u518d\u62d6\u5230\u6708\u5e95\u5c01\u8d26\uff0c\u4f60\u7239\u7559\u4e0b\u7684\u5951\u4e66\u53ef\u5c31\u4e0d\u597d\u529e\u4e86\u3002\u201d",
    "\u201c\u522b\u4e0b\u69bb\uff0c\u54e5\u53bb\u8d9f\u94fa\u5b50\u91cc\u652f\u94f6\u5b50\uff0c\u534a\u4e2a\u65f6\u8fb0\u5c31\u56de\u3002\u201d\u9648\u781a\u5408\u4e0a\u6728\u5323\u63e3\u8fdb\u6000\u91cc\uff0c\u62ff\u8fc7\u6905\u80cc\u4e0a\u4ed6\u7239\u7559\u4e0b\u7684\u539a\u68c9\u888d\u642d\u5728\u5c0f\u59b9\u88ab\u5b50\u5916\u5934\u3002",
    "\u51fa\u4e86\u5c4b\u95e8\uff0c\u4ed6\u53cd\u624b\u6263\u6b7b\u95e8\u9f3b\u4e0a\u7684\u8001\u94dc\u9501\uff0c\u62fd\u4e86\u4e24\u4e0b\u8bd5\u51c6\u9501\u7262\u4e86\uff0c\u8ddf\u7740\u4e8c\u53d4\u51fa\u4e86\u5357\u5df7\u5341\u4e03\u53f7\u5927\u6742\u9662\u3002\u4e1c\u8857\u94fa\u5b50\u4e0d\u8fdc\uff0c\u51fa\u5df7\u53e3\u62d0\u4e24\u6761\u8857\u5c31\u5230\u3002",
    "\u8def\u4e0a\u4e8c\u53d4\u80cc\u7740\u624b\u8d70\u5728\u524d\u5934\uff0c\u56de\u8fc7\u534a\u5f20\u8138\u7b11\u9053\uff1a\u201c\u70e7\u9000\u4e86\u5c31\u597d\uff0c\u8fd9\u51e0\u5929\u66ff\u4f60\u7239\u5f20\u7f57\u540e\u4e8b\uff0c\u6211\u548c\u4f60\u4e8c\u5a76\u524d\u524d\u540e\u540e\u53ef\u6ca1\u5c11\u8dd1\u817f\u3002\u201d",
    "\u201c\u4e8c\u53d4\u53d7\u7d2f\u4e86\uff0c\u201d\u9648\u781a\u843d\u540e\u534a\u6b65\uff0c\u968f\u53e3\u95ee\u4e86\u4e00\u5634\uff0c\u201c\u5bf9\u4e86\uff0c\u54b1\u5bb6\u623f\u5951\u548c\u6211\u7239\u90a3\u679a\u79c1\u7ae0\uff0c\u8fd9\u4f1a\u513f\u8fd8\u5728\u60a8\u6000\u91cc\u63e3\u7740\u5427\uff1f\u201d",
    "\u4e8c\u53d4\u811a\u6b65\u6162\u4e86\u4e00\u4e0b\uff0c\u5e72\u7b11\u9053\uff1a\u201c\u63e3\u7740\u5462\uff0c\u7b49\u53bb\u5546\u4f1a\u628a\u5b57\u7b7e\u5b8c\uff0c\u56de\u5934\u4e8c\u53d4\u4e00\u5757\u7ed9\u4f60\u6536\u597d\u3002\u201d",
    "\u53d4\u4f84\u4fe9\u8fdb\u4e86\u5546\u4f1a\u524d\u5802\u8d26\u623f\uff0c\u5c4b\u91cc\u70b9\u7740\u6d0b\u6cb9\u706f\u3002\u7ba1\u4e8b\u94b1\u638c\u67dc\u5750\u5728\u7b97\u76d8\u684c\u540e\u5934\uff0c\u89c1\u4e24\u4eba\u8fdb\u95e8\uff0c\u70b9\u7740\u684c\u4e0a\u7684\u781a\u53f0\u677f\u8bf4\uff1a\u201c\u6765\u5f97\u6b63\u597d\uff0c\u518d\u665a\u4e00\u523b\u949f\u6211\u5c31\u843d\u9501\u5173\u95e8\u4e86\u3002\u963f\u781a\uff0c\u628a\u8fd9\u4e24\u5f20\u5951\u7eb8\u753b\u4e86\u62bc\uff0c\u4f60\u7239\u7684\u9876\u66ff\u6587\u4e66\u548c\u629a\u6064\u94f6\u5c31\u7b97\u529e\u5229\u7d22\u4e86\u3002\u201d",
    "\u4e8c\u53d4\u5728\u65c1\u8fb9\u7684\u957f\u6761\u51f3\u4e0a\u5750\u4e0b\uff0c\u6478\u51fa\u65f1\u70df\u888b\uff0c\u88c5\u4e86\u4e00\u9505\u70df\u9012\u8fc7\u6765\uff1a\u201c\u5feb\u753b\u62bc\u5427\u3002\u8fd9\u51e0\u5929\u4e3a\u4f60\u7239\u7684\u4e8b\uff0c\u4e8c\u53d4\u524d\u524d\u540e\u540e\u817f\u90fd\u8dd1\u7ec6\u4e86\uff0c\u597d\u4e0d\u5bb9\u6613\u624d\u6c42\u94b1\u638c\u67dc\u7ed9\u4f60\u5b89\u6392\u59a5\u5f53\u3002\u201d",
  ];
  const seg2Orange = [seg2RebirthPara, ...seg2StageParas].join("\n\n");

  const rSeg2 = scanChapterAigcWindows(seg2Orange, {
    genre: "general-clean",
    exemptTerms: exemptNames,
  });
  assert.equal(rSeg2.pass, false);
  assert.equal(rSeg2.verdict, "ALARM");
  assert.equal(rSeg2.tropeAwakening.hasRebirthSynopsisDeclaration, true);
  const seg2Blocking = new Set(
    rSeg2.flaggedWindows.flatMap((w) => w.blockingReasons)
  );
  assert.ok(seg2Blocking.has("rebirth_synopsis_declaration"));
  assert.ok(seg2Blocking.has("stage_preamble_dominance"));

  // 两枚毒丸拆开单独送测，亦必须分别独立触发对应强结构 ALARM（零耦合并发依赖）
  const rRebirthOnly = scanChapterAigcWindows(
    [seg1Clean, seg2RebirthPara].join("\n\n"),
    { genre: "general-clean", exemptTerms: exemptNames }
  );
  assert.equal(rRebirthOnly.pass, false);
  assert.ok(
    rRebirthOnly.flaggedWindows.some((w) =>
      w.blockingReasons.includes("rebirth_synopsis_declaration")
    )
  );

  const rStageOnly = scanChapterAigcWindows(seg2StageParas.slice(1).join("\n\n"), {
    genre: "general-clean",
    exemptTerms: exemptNames,
  });
  assert.equal(rStageOnly.pass, false);
  assert.ok(
    rStageOnly.flaggedWindows.some((w) =>
      w.blockingReasons.includes("stage_preamble_dominance")
    )
  );

  // 校验 auditor (aigcGuard: true) 同源发射 REBIRTH_SYNOPSIS_DECLARATION、STAGE_PREAMBLE_DOMINANCE 及手术单标签
  const seg2Audit = auditChapterText(seg2Orange, {
    genre: "general-clean",
    skipLengthGate: true,
    aigcGuard: true,
  });
  const seg2Codes = new Set(seg2Audit.violations.map((v) => v.code));
  assert.ok(seg2Codes.has("REBIRTH_SYNOPSIS_DECLARATION"));
  assert.ok(seg2Codes.has("STAGE_PREAMBLE_DOMINANCE"));
  assert.ok(seg2Codes.has("AIGC_WINDOW_RISK"));
  const seg2Tags = new Set(
    seg2Audit.surgeryTargets.flatMap((t) => t.issues.map((i) => i.tag))
  );
  assert.ok(seg2Tags.has("rebirth_synopsis_declaration"));
  assert.ok(seg2Tags.has("stage_preamble_dominance"));

  // Seg 3 (0.3549 深绿同构)：看表单段 5 段（口语转折单点痛处 + 反问，零 OCR 枚举、非开篇独角戏误伤）-> CLEAN
  const seg3Clean = [
    "\u9648\u781a\u6ca1\u63a5\u70df\u888b\uff0c\u4e5f\u6ca1\u62ff\u7b14\uff0c\u4f4e\u5934\u770b\u781a\u53f0\u677f\u5e95\u4e0b\u7684\u4e24\u5f20\u5951\u7eb8\u3002",
    "\u4e0a\u9762\u90a3\u5f20\u662f\u5b66\u5f92\u9876\u66ff\u5951\u4e66\u3002\u540d\u5b57\u5012\u662f\u586b\u7684\u4ed6\u9648\u781a\uff0c\u53ef\u5e95\u4e0b\u5206\u6d3e\u53bb\u5411\u90a3\u4e00\u680f\uff0c\u5df2\u7ecf\u8ba9\u4eba\u7528\u6bdb\u7b14\u5199\u4e0a\u4e86\u540e\u9662\u6742\u5f79\u623f\u6311\u6c34\uff0c\u540e\u5934\u8fd8\u62ec\u4e86\u4e00\u884c\u5c0f\u5b57\uff0c\u5199\u7740\u672c\u4eba\u81ea\u613f\u653e\u5f03\u524d\u5802\u6821\u8868\u5e2d\u4f4d\u3002",
    "\u4ed6\u4f38\u624b\u628a\u9876\u66ff\u5951\u4e66\u62e8\u5f00\u4e00\u70b9\uff0c\u9732\u51fa\u4e86\u538b\u5728\u5e95\u4e0b\u7684\u534a\u5f20\u624b\u5199\u9886\u94f6\u6761\u3002",
    "\u5546\u4f1a\u6279\u7ed9\u4ed6\u7239\u9057\u5c5e\u7684\u56db\u5341\u4e24\u4e00\u6b21\u6027\u629a\u6064\u94f6\uff0c\u6628\u5929\u5c31\u5df2\u7ecf\u4ece\u8d26\u623f\u652f\u8d70\u4e86\u3002\u6761\u5b50\u5e95\u4e0b\u76d6\u7740\u4ed6\u7239\u7684\u79c1\u7ae0\uff0c\u5199\u7740\u5927\u513f\u5b50\u5c81\u6570\u5c0f\u8fd8\u6ca1\u6210\u5bb6\uff0c\u8fd9\u56db\u5341\u4e24\u94f6\u5b50\u5148\u4ea4\u4eb2\u4e8c\u53d4\u9648\u4e16\u7984\u66ff\u4ed6\u7ba1\u7740\uff0c\u5c31\u5dee\u9648\u781a\u5728\u8fd9\u513f\u8865\u753b\u4e2a\u62bc\u4e86\u3002",
    "\u9648\u781a\u62ac\u8d77\u5934\u95ee\u684c\u540e\u7684\u94b1\u638c\u67dc\uff1a\u201c\u6211\u7239\u5728\u524d\u5802\u5e72\u4e86\u4e8c\u5341\u516d\u5e74\uff0c\u4eba\u8d70\u5728\u4e86\u5de5\u4f4d\u4e0a\uff0c\u94fa\u5b50\u7559\u7684\u9876\u66ff\u540d\u989d\u672c\u6765\u5c31\u5728\u524d\u5802\u5427\uff1f\u8fd9\u5f20\u5951\u4e0a\u600e\u4e48\u5199\u6210\u6742\u5f79\u623f\u4e86\uff1f\u201d",
  ].join("\n\n");

  const rSeg3 = scanChapterAigcWindows(seg3Clean, {
    genre: "general-clean",
    exemptTerms: exemptNames,
  });
  assert.equal(rSeg3.pass, true);
  assert.equal(rSeg3.verdict, "CLEAN");

  // 干扰豁免路径：把 Seg 2 后半截削掉 2 处动作前缀改为直接左引号纯裸对白后，stage_preamble_dominance 当场解除 -> CLEAN
  const seg2FixedStage = [
    seg2StageParas[0],
    seg2StageParas[1],
    "\u201c\u522b\u4e0b\u69bb\uff0c\u54e5\u53bb\u8d9f\u94fa\u5b50\u91cc\u652f\u94f6\u5b50\uff0c\u534a\u4e2a\u65f6\u8fb0\u5c31\u56de\u3002\u201d",
    seg2StageParas[3],
    seg2StageParas[4],
    seg2StageParas[5],
    "\u201c\u63e3\u7740\u5462\uff0c\u7b49\u53bb\u5546\u4f1a\u628a\u5b57\u7b7e\u5b8c\uff0c\u56de\u5934\u4e8c\u53d4\u4e00\u5757\u7ed9\u4f60\u6536\u597d\u3002\u201d",
    seg2StageParas[7],
  ].join("\n\n");
  const rStageFixed = scanChapterAigcWindows(seg2FixedStage, {
    genre: "general-clean",
    exemptTerms: exemptNames,
  });
  assert.equal(rStageFixed.pass, true);
  assert.equal(rStageFixed.verdict, "CLEAN");
});
// 17. 五轮朱雀受控真值拉通总回归（18:22 0.6579 / Ch2 L75-81 静态回溯团块与预知噩梦逃逸必报 ALARM vs 全部 9 段真绿原文 + 新第 1 章前 1300 字 + 19 个内置锚点全相位 100% CLEAN）
test("Five-round Zhuque ground-truth matrix catches 18:22 prophetic-dream & static_retrospect_lump blocks while passing all 9 verified green segments, new Ch1 1300-char opening, and 19 built-in anchors CLEAN", () => {
  const exempt = ["\u79e6\u957f\u987a","\u79e6\u5c0f\u6885","\u79e6\u4e16\u826f","\u79e6\u4e16\u8d35","\u79e6\u5bb6\u5b9d","\u5b5f\u5fd7\u5bbd","\u8d3e\u6842\u5170","\u5b59\u5927\u5988","\u9c81\u5927\u65fa","\u9b4f\u5b88\u5c71","\u94b1\u526f\u5382\u957f","\u80e1\u5927\u6d77","\u5e02\u7b2c\u4e09\u4eea\u8868\u5382","\u5b8f\u8fbe\u4eea\u8868\u5382","\u52b3\u52a8\u670d\u52a1\u516c\u53f8"];

  const g1Seg1_04386 = "\u7b2c001\u7ae0 \u9876\u66ff\u5355\u4e0a\u7684\u7ea2\u5370\u6ce5\n\n\u897f\u53a2\u623f\u671d\u5317\uff0c\u521a\u8fc7\u4e0b\u5348\u56db\u70b9\uff0c\u5c4b\u91cc\u5934\u5c31\u6697\u4e0b\u6765\u4e86\u3002\n\n\u201c\u54e5\uff0c\u6211\u60f3\u559d\u53e3\u6c34\u2026\u2026\u201d\n\n\u91cc\u5c4b\u5c0f\u5e8a\u4e0a\u54cd\u8d77\u51e0\u58f0\u5e72\u54b3\u3002\u79e6\u957f\u987a\u521a\u9000\u4e86\u70e7\uff0c\u62ab\u7740\u4ef6\u65e7\u68c9\u8884\u4ece\u5916\u5c4b\u8d70\u8fdb\u53bb\uff0c\u5012\u4e86\u534a\u7f38\u5b50\u6e29\u6c34\u9012\u5230\u5e8a\u8fb9\uff1a\u201c\u6162\u70b9\u559d\uff0c\u522b\u628a\u88ab\u5b50\u6380\u5f00\u4e86\u3002\u201d\n\n\u59b9\u59b9\u79e6\u5c0f\u6885\u70e7\u4e86\u597d\u51e0\u5929\uff0c\u5c31\u7740\u7f38\u5b50\u6cbf\u559d\u4e86\u70b9\u6e29\u6c34\u3002\u79e6\u957f\u987a\u4f38\u624b\u6478\u4e86\u6478\u5979\u7684\u8111\u95e8\uff0c\u8fd8\u662f\u70eb\u624b\u5f97\u5f88\uff0c\u4fbf\u62ff\u8d77\u51f3\u5b50\u4e0a\u5382\u536b\u751f\u6240\u5927\u592b\u4e0a\u5348\u5f00\u7684\u8f6c\u9662\u7eb8\u6761\u770b\u4e86\u770b\uff1a\u201c\u5927\u592b\u8bf4\u4f60\u8fd9\u70e7\u518d\u4e0d\u9000\u5c31\u8981\u8f6c\u6210\u6025\u6027\u80ba\u708e\u4e86\uff0c\u8ba9\u8d76\u7d27\u9001\u533a\u533b\u9662\u62cd\u7247\u5b50\u6302\u9752\u9709\u7d20\uff0c\u7b49\u4f1a\u513f\u54e5\u5c31\u80cc\u4f60\u8fc7\u53bb\u3002\u201d\n\n\u201c\u4e0a\u533a\u533b\u9662\u8fdb\u95e8\u5c31\u5f97\u5148\u4ea4\u4e94\u5757\u94b1\u62bc\u91d1\u5462\uff0c\u201d\u5c0f\u6885\u5c0f\u58f0\u9053\uff0c\u201c\u54e5\uff0c\u54b1\u522b\u53bb\u533b\u9662\u82b1\u90a3\u51a4\u6789\u94b1\u4e86\uff0c\u5207\u4e24\u7247\u59dc\u71ac\u7897\u70ed\u6c64\uff0c\u6211\u559d\u4e86\u53d1\u53d1\u6c57\u5c31\u80fd\u597d\u3002\u201d\n\n\u201c\u80e1\u8bf4\u5565\u5462\uff0c\u53d1\u70e7\u54ea\u80fd\u786c\u625b\u7740\u3002\u201d";
  const g2Seg2_03726 = "\u79e6\u957f\u987a\u56de\u5916\u5c4b\u770b\u4e86\u4e00\u773c\u4e94\u6597\u67dc\u62bd\u5c49\u3002\u88c5\u94b1\u7684\u65e7\u94c1\u76ae\u76d2\u8fd8\u6401\u5728\u91cc\u5934\uff0c\u76d2\u5e95\u53ea\u8eba\u7740\u4e00\u5f20\u76b1\u5df4\u5df4\u7684\u4e00\u5757\u94b1\u548c\u4e24\u5f20\u4e24\u6bdb\u6bdb\u7968\u3002\u6ee1\u6253\u6ee1\u7b97\u4e00\u5757\u56db\u6bdb\u94b1\u3002\u4ed6\u62ac\u5934\u5f80\u67dc\u9876\u77a7\u53bb\uff0c\u597d\u5728\u4ed6\u7238\u7559\u4e0b\u7684\u90a3\u53e3\u6728\u5934\u5de5\u5177\u7bb1\u8fd8\u5728\uff0c\u5c0f\u94dc\u9501\u6263\u5f97\u4e25\u5b9e\u3002\n\n\u7a97\u5916\u5934\u5ffd\u7136\u54cd\u8d77\u4e24\u58f0\u5e72\u54b3\uff0c\u4e8c\u53d4\u79e6\u4e16\u8d35\u6572\u4e86\u6572\u7a97\u6237\u73bb\u7483\uff1a\u201c\u957f\u987a\uff0c\u9192\u4e86\u6ca1\u6709\uff1f\u52b3\u8d44\u79d1\u5b5f\u5e72\u4e8b\u521a\u634e\u8bdd\u8fc7\u6765\uff0c\u50ac\u4f60\u4e94\u70b9\u524d\u8d76\u7d27\u53bb\u5382\u91cc\u7b7e\u4e2a\u5b57\u3002\u518d\u62d6\u5230\u6708\u5e95\u5c01\u8d26\uff0c\u4f60\u7238\u7559\u4e0b\u7684\u624b\u7eed\u53ef\u5c31\u4e0d\u597d\u529e\u4e86\u3002\u201d\n\n\u201c\u522b\u4e0b\u5e8a\uff0c\u54e5\u53bb\u8d9f\u5382\u91cc\u62ff\u94b1\uff0c\u534a\u4e2a\u949f\u5934\u5c31\u56de\u3002\u201d\u79e6\u957f\u987a\u5408\u4e0a\u94c1\u76ae\u76d2\u63e3\u8fdb\u515c\u91cc\uff0c\u62ff\u8fc7\u6905\u80cc\u4e0a\u4ed6\u7238\u7559\u4e0b\u7684\u539a\u68c9\u7334\u513f\u642d\u5728\u5c0f\u6885\u88ab\u5b50\u5916\u5934\u3002\n\n\u51fa\u4e86\u5c4b\u95e8\uff0c\u4ed6\u53cd\u624b\u6263\u6b7b\u95e8\u9f3b\u4e0a\u7684\u8001\u94dc\u9501\uff0c\u62fd\u4e86\u4e24\u4e0b\u8bd5\u51c6\u9501\u7262\u4e86\uff0c\u8ddf\u7740\u7a7f\u84dd\u4e2d\u5c71\u88c5\u7684\u4e8c\u53d4\u51fa\u4e86\u5317\u9662\u5341\u516b\u53f7\u5927\u6742\u9662\u3002\u4e09\u4eea\u5382\u4e0d\u8fdc\uff0c\u51fa\u80e1\u540c\u62d0\u4e24\u6761\u8857\u5c31\u5230\u3002\n\n\u8def\u4e0a\u4e8c\u53d4\u80cc\u7740\u624b\u8d70\u5728\u524d\u5934\uff0c\u56de\u8fc7\u534a\u5f20\u8138\u7b11\u9053\uff1a\u201c\u70e7\u9000\u4e86\u5c31\u597d\uff0c\u8fd9\u51e0\u5929\u66ff\u4f60\u7238\u5f20\u7f57\u540e\u4e8b\uff0c\u6211\u548c\u4f60\u4e8c\u5a76\u524d\u524d\u540e\u540e\u53ef\u6ca1\u5c11\u8dd1\u817f\u3002\u201d\n\n\u201c\u4e8c\u53d4\u53d7\u7d2f\u4e86\uff0c\u201d\u79e6\u957f\u987a\u843d\u540e\u534a\u6b65\uff0c\u968f\u53e3\u95ee\u4e86\u4e00\u5634\uff0c\u201c\u5bf9\u4e86\uff0c\u54b1\u5bb6\u6237\u53e3\u672c\u548c\u6211\u7238\u90a3\u679a\u79c1\u7ae0\uff0c\u8fd9\u4f1a\u513f\u8fd8\u5728\u60a8\u515c\u91cc\u63e3\u7740\u5427\uff1f\u201d";
  const g3LeadPara = "\u4e8c\u53d4\u5728\u65c1\u8fb9\u7684\u957f\u6761\u6905\u4e0a\u5750\u4e0b\uff0c\u6478\u51fa\u534a\u5305\u5927\u524d\u95e8\uff0c\u62bd\u4e86\u4e00\u6839\u9012\u8fc7\u6765\uff1a\u201c\u5feb\u7b7e\u5427\u3002\u8fd9\u51e0\u5929\u4e3a\u4f60\u7238\u7684\u4e8b\uff0c\u4e8c\u53d4\u524d\u524d\u540e\u540e\u817f\u90fd\u8dd1\u7ec6\u4e86\uff0c\u597d\u4e0d\u5bb9\u6613\u624d\u6c42\u5b5f\u5e72\u4e8b\u7ed9\u4f60\u5b89\u6392\u59a5\u5f53\u3002\u201d";
  const g4Seg3_03549 = "\u79e6\u957f\u987a\u6ca1\u63a5\u70df\uff0c\u4e5f\u6ca1\u62ff\u7b14\uff0c\u4f4e\u5934\u770b\u73bb\u7483\u677f\u5e95\u4e0b\u7684\u4e24\u5f20\u5355\u5b50\u3002\n\n\u4e0a\u9762\u90a3\u5f20\u662f\u5b50\u5973\u9876\u66ff\u62db\u5de5\u8868\u3002\u540d\u5b57\u5012\u662f\u586b\u7684\u4ed6\u79e6\u957f\u987a\uff0c\u53ef\u5e95\u4e0b\u5206\u914d\u53bb\u5411\u90a3\u4e00\u680f\uff0c\u5df2\u7ecf\u8ba9\u4eba\u7528\u94a2\u7b14\u5199\u4e0a\u4e86\u52b3\u52a8\u670d\u52a1\u516c\u53f8\u6742\u52e4\uff0c\u540e\u5934\u8fd8\u62ec\u4e86\u4e00\u884c\u5c0f\u5b57\uff0c\u5199\u7740\u672c\u4eba\u81ea\u613f\u653e\u5f03\u8f66\u95f4\u5206\u914d\u3002\n\n\u4ed6\u4f38\u624b\u628a\u62db\u5de5\u8868\u62e8\u5f00\u4e00\u70b9\uff0c\u9732\u51fa\u4e86\u538b\u5728\u5e95\u4e0b\u7684\u534a\u5f20\u624b\u5199\u9886\u6b3e\u6761\u3002\n\n\u5382\u91cc\u6279\u7ed9\u4ed6\u7238\u9057\u5c5e\u7684\u56db\u767e\u4e8c\u5341\u5757\u4e00\u6b21\u6027\u6551\u6d4e\u6b3e\uff0c\u6628\u5929\u5c31\u5df2\u7ecf\u4ece\u8d22\u52a1\u79d1\u652f\u8d70\u4e86\u3002\u6761\u5b50\u5e95\u4e0b\u76d6\u7740\u4ed6\u7238\u7684\u79c1\u7ae0\uff0c\u5199\u7740\u5927\u513f\u5b50\u5c81\u6570\u5c0f\u8fd8\u6ca1\u6210\u5bb6\uff0c\u8fd9\u56db\u767e\u4e8c\u5341\u5757\u94b1\u5148\u4ea4\u4eb2\u4e8c\u53d4\u79e6\u4e16\u8d35\u66ff\u4ed6\u7ba1\u7740\uff0c\u5c31\u5dee\u79e6\u957f\u987a\u5728\u8fd9\u513f\u8865\u7b7e\u4e2a\u540d\u5b57\u4e86\u3002\n\n\u79e6\u957f\u987a\u62ac\u8d77\u5934\u95ee\u684c\u540e\u7684\u5b5f\u5fd7\u5bbd\uff1a\u201c\u6211\u7238\u5728\u4e00\u8f66\u95f4\u5e72\u4e86\u4e8c\u5341\u516d\u5e74\uff0c\u4eba\u8d70\u5728\u4e86\u5de5\u4f4d\u4e0a\uff0c\u5382\u91cc\u7559\u7684\u9876\u66ff\u540d\u989d\u672c\u6765\u5c31\u5728\u4e00\u8f66\u95f4\u5427\uff1f\u8fd9\u5f20\u8868\u4e0a\u600e\u4e48\u5199\u6210\u670d\u52a1\u516c\u53f8\u4e86\uff1f\u201d";
  const g3Seg2_04487 = [g3LeadPara, g4Seg3_03549].join("\n\n");
  const g5Seg4_01549 = "\u79e6\u957f\u987a\u6ca1\u63a5\u8fd9\u8bdd\uff0c\u624b\u6307\u70b9\u5728\u5e95\u4e0b\u90a3\u5f20\u9886\u6b3e\u6761\u4e0a\uff1a\u201c\u90a3\u8fd9\u56db\u767e\u4e8c\u5341\u5757\u6551\u6d4e\u6b3e\u5462\uff1f\u94b1\u6628\u5929\u5c31\u652f\u8d70\u4e86\uff1f\u201d\n\n\u4e00\u63d0\u6551\u6d4e\u6b3e\uff0c\u4e8c\u53d4\u55d3\u95e8\u9ad8\u4e86\u534a\u622a\uff1a\u201c\u957f\u987a\uff0c\u4f60\u6478\u7740\u826f\u5fc3\u8bf4\u8bf4\u3002\u4f60\u7238\u8d70\u90a3\u4e24\u5929\u4f60\u70e7\u5f97\u4e0d\u7701\u4eba\u4e8b\uff0c\u8981\u4e0d\u662f\u6211\u627e\u8f66\u961f\u501f\u5927\u5361\u8f66\u53bb\u706b\u846c\u573a\uff0c\u5f20\u7f57\u7075\u5802\u548c\u90a3\u4e24\u684c\u8c46\u8150\u996d\uff0c\u4f60\u4eec\u62ff\u5565\u529e\u540e\u4e8b\uff1f\u4f60\u4eca\u5e74\u624d\u4e8c\u5341\u4e00\uff0c\u5c0f\u6885\u624d\u5341\u56db\u3002\u56db\u767e\u591a\u5757\u94b1\u5de8\u6b3e\uff0c\u653e\u4f60\u4eec\u4fe9\u5b69\u5b50\u624b\u91cc\u80fd\u5b58\u5f97\u4f4f\uff1f\u8fc7\u4e0d\u4e86\u534a\u5e74\u5c31\u5f97\u82b1\u5149\u3002\u5148\u653e\u4f60\u4e8c\u5a76\u7bb1\u5b50\u91cc\u9501\u7740\uff0c\u7559\u7740\u5f80\u540e\u7ed9\u4f60\u5a36\u5ab3\u5987\u7528\uff0c\u4e8c\u53d4\u8fd8\u80fd\u541e\u4f60\u8fd9\u7b14\u6551\u547d\u94b1\uff1f\u201d\n\n\u684c\u540e\u7684\u5b5f\u5fd7\u5bbd\u4e5f\u8ddf\u7740\u70b9\u5934\uff1a\u201c\u4f60\u4e8c\u53d4\u4e5f\u662f\u4e3a\u4f60\u4eec\u5144\u59b9\u6253\u7b97\u3002\u201d\n\n\u79e6\u957f\u987a\u54b3\u4e86\u4e24\u58f0\uff0c\u770b\u7740\u4e8c\u53d4\u9053\uff1a\u201c\u6211\u7238\u53d1\u4e27\u90a3\u7b14\u4e00\u767e\u4e8c\u5341\u5757\u4e27\u846c\u8865\u52a9\u8d39\uff0c\u5927\u524d\u5929\u4e8c\u5a76\u4e0d\u5c31\u53bb\u5de5\u4f1a\u9886\u51fa\u6765\u628a\u8d26\u7ed3\u6e05\u4e86\u5417\uff1f\u4e8c\u53d4\u4e00\u5206\u94b1\u4e5f\u6ca1\u57ab\u3002\u73b0\u5728\u5c0f\u6885\u5728\u5bb6\u91cc\u70e7\u6210\u4e86\u80ba\u708e\uff0c\u533b\u9662\u7b49\u7740\u4ea4\u4e94\u5757\u94b1\u62bc\u91d1\u6551\u547d\uff0c\u8fd9\u56db\u767e\u4e8c\u5341\u5757\u6551\u6d4e\u6b3e\uff0c\u5c31\u4e0d\u52b3\u4e8c\u53d4\u4ee3\u7ba1\u4e86\u3002\u201d\n\n\u4e8c\u53d4\u8138\u4e00\u4e0b\u5b50\u6302\u4e0d\u4f4f\u4e86\uff0c\u5f20\u4e86\u5f20\u5634\u6ca1\u8bf4\u51fa\u8bdd\u6765\u3002\n\n\u5b5f\u5fd7\u5bbd\u6709\u4e9b\u4e0d\u8010\u70e6\uff0c\u62ff\u94a2\u7b14\u6572\u4e86\u6572\u73bb\u7483\u677f\uff1a\u201c\u884c\u4e86\uff0c\u4f60\u4eec\u81ea\u5bb6\u7684\u5bb6\u52a1\u4e8b\u56de\u9662\u91cc\u5435\u53bb\u3002\u79e6\u957f\u987a\uff0c\u8bdd\u6211\u8ddf\u4f60\u8bf4\u900f\u4e86\u5427\uff0c\u5bb6\u5b9d\u8c03\u8fdb\u4e00\u8f66\u95f4\u7684\u8865\u5458\u5355\u6211\u4e0a\u5348\u5c31\u76d6\u597d\u7ae0\u4e86\uff0c\u6551\u6d4e\u6b3e\u6628\u5929\u8d22\u52a1\u4e5f\u51ed\u4f60\u7238\u7684\u79c1\u7ae0\u4ed8\u4e86\u73b0\u94b1\u3002\u4e94\u70b9\u524d\u4f60\u4e0d\u628a\u8fd9\u4e2a\u5b57\u8865\u4e0a\uff0c\u9876\u66ff\u8868\u6211\u76f4\u63a5\u6309\u5f03\u6743\u9000\u56de\u8857\u9053\u529e\uff0c\u5230\u65f6\u5019\u4f60\u4e24\u5934\u843d\u7a7a\u3002\u201d\n\n\u8bf4\u8bdd\u7684\u65f6\u5019\uff0c\u5b5f\u5fd7\u5bbd\u7ffb\u5f00\u4e86\u624b\u8fb9\u7684\u725b\u76ae\u7eb8\u5939\u5b50\uff0c\u6700\u4e0a\u9762\u6b63\u597d\u5939\u7740\u534a\u5f20\u7c89\u7ea2\u8272\u7684\u8f66\u95f4\u8c03\u5355\u3002\u4e0a\u5934\u8c03\u5165\u4eba\u5199\u7740\u79e6\u5bb6\u5b9d\u7684\u540d\u5b57\uff0c\u5e95\u4e0b\u53ea\u76d6\u4e86\u4e2a\u52b3\u8d44\u79d1\u7684\u7ae0\uff0c\u526f\u5382\u957f\u6279\u5b57\u90a3\u4e00\u680f\u8fd8\u7a7a\u7740\u5462\u3002\n\n\u5c4b\u91cc\u6b63\u50f5\u7740\uff0c\u5916\u5934\u62c9\u54cd\u4e86\u56db\u70b9\u4e94\u5341\u7684\u4e0b\u73ed\u94c3\u3002\n\n\u8d70\u5eca\u91cc\u5f88\u5feb\u70ed\u95f9\u4e86\u8d77\u6765\uff0c\u5de5\u4f1a\u548c\u7eaa\u68c0\u7ec4\u7684\u4e24\u4e2a\u4eba\u62ce\u7740\u6d46\u7cca\u6876\u8def\u8fc7\u95e8\u53e3\uff0c\u6b63\u5f80\u5916\u5934\u5899\u4e0a\u8d34\u901a\u77e5\u3002\u4e00\u4e2a\u68b3\u77ed\u53d1\u7684\u5973\u5e72\u4e8b\u5f80\u5c4b\u91cc\u77a7\u4e86\u4e00\u773c\uff0c\u968f\u53e3\u95ee\u9053\uff1a\u201c\u8001\u5b5f\uff0c\u5916\u5934\u521a\u8d34\u4e86\u901a\u77e5\uff0c\u660e\u65e9\u516b\u70b9\u534a\u94b1\u526f\u5382\u957f\u8981\u67e5\u8fd9\u4e2a\u6708\u75c5\u6545\u804c\u5de5\u5bb6\u5c5e\u4eb2\u7b14\u7b7e\u7684\u9886\u6b3e\u5355\uff0c\u4f60\u8fd9\u513f\u90fd\u7b7e\u9f50\u4e86\u5427\uff1f\u201d\n\n\u5b5f\u5fd7\u5bbd\u5fd9\u4ece\u6905\u5b50\u4e0a\u7ad9\u8d77\u6765\u7b11\u9053\uff1a\u201c\u5feb\u9f50\u4e86\u9093\u59d0\uff0c\u660e\u65e9\u80af\u5b9a\u4ea4\u4e0a\u53bb\u3002\u201d\u4e8c\u53d4\u6015\u5916\u5934\u77a7\u89c1\u684c\u4e0a\u7684\u4ee3\u7ba1\u6761\u5b50\uff0c\u4e5f\u8d76\u7d27\u8d77\u8eab\u8fc7\u53bb\u9012\u70df\u8bf4\u8bdd\uff0c\u628a\u95e8\u53e3\u6321\u4f4f\u4e86\u3002\n\n\u7b49\u9093\u59d0\u62ce\u7740\u6876\u8d70\u4e86\uff0c\u53d4\u4f84\u4fe9\u521a\u677e\u4e86\u53e3\u6c14\u56de\u8fc7\u5934\u6765\uff0c\u684c\u4e0a\u7684\u90a3\u5f20\u4ee3\u7ba1\u6761\u5b50\uff0c\u8fde\u540c\u5939\u5b50\u91cc\u90a3\u534a\u5f20\u7c89\u7ea2\u8c03\u5355\u5168\u4e0d\u89c1\u4e86\u3002\u79e6\u957f\u987a\u6b63\u628a\u4e24\u5f20\u5355\u5b50\u6298\u597d\u4e86\u5f80\u81ea\u5df1\u5185\u515c\u91cc\u585e\u3002\n\n\u201c\u4f60\u5e72\u4ec0\u4e48\uff1f\u5feb\u628a\u79d1\u91cc\u7684\u5355\u5b50\u62ff\u51fa\u6765\uff01\u201d\u5b5f\u5fd7\u5bbd\u8138\u90fd\u53d8\u4e86\uff0c\u7ed5\u51fa\u529e\u516c\u684c\u5c31\u8981\u8fc7\u6765\u62a2\u3002\n\n\u79e6\u957f\u987a\u9000\u5230\u655e\u7740\u7684\u95e8\u8fb9\u6ca1\u52a8\uff0c\u6307\u4e86\u6307\u5916\u5934\u8d70\u5eca\uff1a\u201c\u9093\u59d0\u4ed6\u4eec\u8fd8\u5728\u5916\u5934\u8d34\u901a\u77e5\u5462\uff0c\u5b5f\u5e72\u4e8b\u771f\u8981\u62a2\uff0c\u54b1\u5c31\u628a\u4ed6\u4eec\u53eb\u8fdb\u6765\u4e00\u5757\u8bc4\u8bc4\u7406\uff1f\u201d\n\n\u4f38\u51fa\u4e00\u534a\u7684\u624b\u7f29\u4e86\u56de\u53bb\uff0c\u5b5f\u5fd7\u5bbd\u7ad9\u5728\u539f\u5730\u4e0d\u6562\u52a8\u5f39\u4e86\u3002\n\n\u201c\u6211\u8fd9\u4e2a\u5f53\u513f\u5b50\u7684\u8fde\u9762\u90fd\u6ca1\u9732\u8fc7\uff0c\u8d22\u52a1\u79d1\u5149\u51ed\u4e8c\u53d4\u62ff\u53bb\u7684\u79c1\u7ae0\u5c31\u628a\u56db\u767e\u4e8c\u5341\u5757\u94b1\u53d1\u4e86\u3002\u201d\u79e6\u957f\u987a\u538b\u4f4e\u4e86\u58f0\u97f3\uff0c\u201c\u660e\u65e9\u516b\u70b9\u534a\u94b1\u526f\u5382\u957f\u8981\u770b\u5bb6\u5c5e\u4eb2\u7b14\u7b7e\u7684\u9886\u6b3e\u5355\uff0c\u5b5f\u5e72\u4e8b\u6253\u7b97\u62ff\u4ec0\u4e48\u53bb\u4ea4\u5dee\uff1f\u8fd8\u6709\u6211\u515c\u91cc\u8fd9\u5f20\u7c89\u7ea2\u8c03\u5355\uff0c\u526f\u5382\u957f\u90fd\u6ca1\u7b7e\u5b57\uff0c\u4f60\u5c31\u6562\u79c1\u81ea\u76d6\u4e2a\u79d1\u91cc\u7684\u7ae0\u628a\u4e34\u65f6\u5de5\u5f80\u4e00\u8f66\u95f4\u8c03\uff0c\u8981\u4e0d\u8981\u73b0\u5728\u8bf7\u7eaa\u68c0\u7ec4\u7684\u4eba\u8fdb\u6765\u77a7\u77a7\uff1f\u201d\n\n\u5b5f\u5fd7\u5bbd\u5413\u5f97\u8fc7\u53bb\u628a\u5c4b\u95e8\u5173\u4e0a\u4e86\uff0c\u8f6c\u8fc7\u5934\u538b\u7740\u55d3\u5b50\u51b2\u4e8c\u53d4\u9a82\u9053\uff1a\u201c\u79e6\u4e16\u8d35\uff0c\u4f60\u6628\u5929\u62cd\u7740\u80f8\u812f\u8ddf\u6211\u4fdd\u8bc1\u4f84\u5b50\u9000\u4e86\u70e7\u80af\u5b9a\u7b7e\u5b57\uff0c\u5408\u7740\u4f60\u62c9\u6211\u57ab\u80cc\u5462\uff1f\u8fd9\u4e8b\u8981\u662f\u6345\u5230\u94b1\u526f\u5382\u957f\u90a3\u513f\uff0c\u6211\u5de5\u4f5c\u4fdd\u4e0d\u4f4f\u4e86\uff0c\u4f60\u4fdd\u536b\u79d1\u90a3\u4e2a\u526f\u80a1\u957f\u4e5f\u522b\u60f3\u5e72\u4e86\u3002\u201d\n\n\u4e8c\u53d4\u6025\u5f97\u4ece\u6905\u5b50\u4e0a\u7ad9\u4e86\u8d77\u6765\uff1a\u201c\u957f\u987a\uff0c\u4f60\u53d1\u4ec0\u4e48\u75af\uff1f\u6211\u662f\u4f60\u4eb2\u4e8c\u53d4\uff0c\u95f9\u5f00\u4e86\u54b1\u4eec\u8001\u79e6\u5bb6\u7684\u8138\u5f80\u54ea\u6401\uff1f\u201d\n\n\u79e6\u957f\u987a\u770b\u7740\u4ed6\u9053\uff1a\u201c\u5c0f\u6885\u70e7\u5f97\u5598\u4e0d\u4e0a\u6c14\u7684\u65f6\u5019\uff0c\u4e8c\u53d4\u60f3\u8fc7\u8001\u79e6\u5bb6\u7684\u8138\u5417\uff1f\u522b\u8bf4\u5e9f\u8bdd\u4e86\uff0c\u628a\u6211\u7238\u7684\u79c1\u7ae0\u548c\u6237\u53e3\u672c\u3001\u5382\u91cc\u53d1\u7684\u56db\u767e\u4e8c\u5341\u5757\u94b1\uff0c\u8fd8\u6709\u6211\u7238\u5341\u6708\u521d\u53bb\u7cae\u7ad9\u6362\u51fa\u6765\u7684\u4e8c\u5341\u65a4\u5168\u56fd\u7cae\u7968\u5168\u62ff\u51fa\u6765\u3002\u4e1c\u897f\u7ed9\u9f50\u4e86\uff0c\u6211\u5c31\u5728\u9886\u6b3e\u5355\u4e0a\u7b7e\u5b57\uff0c\u4fdd\u5b5f\u5e72\u4e8b\u660e\u65e9\u4ea4\u5dee\u3002\u201d\n\n\u4e8c\u53d4\u548c\u5b5f\u5fd7\u5bbd\u4f60\u770b\u6211\u6211\u770b\u4f60\uff0c\u534a\u5929\u6ca1\u542d\u58f0\u3002\u5b5f\u5fd7\u5bbd\u5728\u65c1\u8fb9\u50ac\u9053\uff1a\u201c\u8001\u79e6\uff0c\u5feb\u638f\u51fa\u6765\u7ed3\u4e86\u5427\uff0c\u522b\u8fde\u7d2f\u6211\u8ddf\u7740\u5012\u9709\u3002\u201d\n\n\u4e8c\u53d4\u54ac\u7740\u7259\u618b\u4e86\u534a\u5929\uff0c\u8fd9\u624d\u89e3\u5f00\u4e2d\u5c71\u88c5\u5185\u515c\uff0c\u638f\u51fa\u4e2a\u65e7\u624b\u7ee2\u5305\u6254\u5728\u4e86\u684c\u4e0a\u3002\u6253\u5f00\u4e00\u770b\uff0c\u91cc\u5934\u88f9\u7740\u4e00\u6c93\u5341\u5757\u94b1\u7968\u5b50\uff0c\u56db\u5f20\u4e94\u65a4\u7684\u5168\u56fd\u7cae\u7968\uff0c\u5916\u52a0\u6237\u53e3\u672c\u548c\u4ed6\u7238\u7684\u79c1\u7ae0\u3002\n\n\u4e8c\u53d4\u54d1\u7740\u55d3\u5b50\u9053\uff1a\u201c\u8eab\u4e0a\u5c31\u8fd9\u4e00\u767e\u4e8c\u5341\u5757\u73b0\u94b1\uff0c\u8fd8\u6709\u4e8c\u5341\u65a4\u7cae\u7968\u3002\u5269\u4e0b\u90a3\u4e09\u767e\u5757\uff0c\u6628\u665a\u8ba9\u4f60\u4e8c\u5a76\u62ff\u53bb\u767e\u8d27\u5927\u697c\u63d0\u4e86\u8f86\u6c38\u4e45\u4e8c\u516b\u81ea\u884c\u8f66\uff0c\u53c8\u7ed9\u5bb6\u5b9d\u5bf9\u8c61\u5bb6\u9001\u4e86\u5b9a\u4eb2\u793c\uff0c\u4eca\u5929\u4f60\u5c31\u662f\u628a\u6211\u5356\u4e86\u4e5f\u62ff\u4e0d\u51fa\u6765\u3002\u201d\n\n\u79e6\u957f\u987a\u5148\u628a\u79c1\u7ae0\u6525\u8fdb\u624b\u91cc\uff0c\u53c8\u628a\u90a3\u6c93\u94b1\u6570\u4e86\u4e00\u904d\uff0c\u5341\u4e8c\u5f20\u5341\u5757\u7684\uff0c\u4e00\u5f20\u4e0d\u5c11\u3002\u4ed6\u628a\u94b1\u3001\u7cae\u7968\u548c\u6237\u53e3\u672c\u4e00\u5757\u6536\u8fdb\u94c1\u76ae\u76d2\u63e3\u597d\uff0c\u5148\u5728\u6b63\u89c4\u7684\u672c\u4eba\u9886\u6b3e\u56de\u6267\u4e0a\u7b7e\u4e86\u540d\u9012\u7ed9\u5b5f\u5fd7\u5bbd\uff0c\u63a5\u7740\u626f\u8fc7\u4e00\u5f20\u767d\u7eb8\u63a8\u5230\u4e8c\u53d4\u9762\u524d\u3002\n\n\u201c\u5dee\u7684\u4e09\u767e\u5757\uff0c\u4e8c\u53d4\u6253\u5f20\u6b20\u6761\u5427\u3002\u201d\u79e6\u957f\u987a\u9053\uff0c\u201c\u5199\u6e05\u695a\u4ee3\u9886\u5144\u957f\u79e6\u4e16\u826f\u6551\u6d4e\u6b3e\u8fd8\u5dee\u4e09\u767e\u5143\u6ca1\u7ed9\uff0c\u5341\u6708\u4e8c\u5341\u4e03\u53f7\u665a\u4e0a\u516b\u70b9\u524d\u62ff\u73b0\u94b1\u7ed3\u6e05\u3002\u201d\n\n\u201c\u4e09\u5929\uff1f\u201d\u4e8c\u53d4\u6025\u9053\uff0c\u201c\u8f66\u90fd\u4e70\u56de\u53bb\u4e86\uff0c\u4e09\u5929\u6211\u4e0a\u54ea\u7ed9\u4f60\u51d1\u4e09\u767e\u5757\uff1f\u201d\n\n\u79e6\u957f\u987a\u628a\u684c\u4e0a\u7684\u5370\u6ce5\u76d2\u63a8\u4e86\u8fc7\u53bb\uff1a\u201c\u65b0\u4e70\u7684\u6c38\u4e45\u8f66\u8fd8\u6ca1\u53bb\u6d3e\u51fa\u6240\u4e0a\u724c\u5b50\u5462\uff0c\u63a8\u5230\u5382\u95e8\u53e3\u7167\u539f\u4ef7\u8f6c\u7ed9\u522b\u4eba\uff0c\u534a\u4e2a\u949f\u5934\u94b1\u5c31\u56de\u6765\u4e86\uff0c\u8fd8\u5dee\u591a\u5c11\u4f60\u81ea\u5df1\u627e\u4eba\u501f\u53bb\u3002\u4e09\u5929\u540e\u4e09\u767e\u5757\u94b1\u4ea4\u5230\u6211\u624b\u91cc\uff0c\u5b5f\u5e72\u4e8b\u8fd9\u5f20\u7c89\u7ea2\u8c03\u5355\u6211\u5c31\u5f53\u9762\u70e7\u4e86\u3002\u8981\u662f\u8fc7\u4e86\u70b9\u6ca1\u89c1\u5230\u94b1\uff0c\u4e8c\u5341\u516b\u53f7\u4e00\u65e9\u6211\u5c31\u4e0a\u4e8c\u697c\u627e\u94b1\u526f\u5382\u957f\u8bf4\u9053\u8bf4\u9053\u3002\u201d\n\n\u5b5f\u5fd7\u5bbd\u4e00\u542c\u81ea\u5df1\u7684\u628a\u67c4\u8fd8\u634f\u5728\u4eba\u5bb6\u624b\u91cc\uff0c\u4e5f\u5728\u65c1\u8fb9\u50ac\u9053\uff1a\u201c\u8001\u79e6\u4f60\u5feb\u5199\u5427\uff0c\u4e09\u5929\u91cc\u4f60\u8981\u662f\u51d1\u4e0d\u9f50\u8fd9\u4e09\u767e\u5757\u94b1\uff0c\u4e0d\u7528\u4ed6\u627e\u526f\u5382\u957f\uff0c\u6211\u5148\u53bb\u4fdd\u536b\u79d1\u627e\u4f60\u4eec\u79d1\u957f\u8981\u8d26\u3002\u201d\n\n\u4e8c\u53d4\u4e00\u53e5\u8bdd\u4e5f\u9876\u4e0d\u56de\u6765\uff0c\u62ff\u8d77\u94a2\u7b14\u5199\u4e0b\u4e86\u6b20\u6761\uff0c\u5927\u62c7\u6307\u8638\u4e86\u7ea2\u5370\u6ce5\u6309\u5728\u540d\u5b57\u4e0a\u3002\n\n\u79e6\u957f\u987a\u6536\u597d\u6b20\u6761\uff0c\u53c8\u6307\u4e86\u6307\u684c\u4e0a\u90a3\u5f20\u9876\u66ff\u8868\u9053\uff1a\u201c\u5b5f\u5e72\u4e8b\uff0c\u9ebb\u70e6\u628a\u53bb\u5411\u6539\u56de\u88c5\u914d\u4e00\u8f66\u95f4\u5b66\u5f92\uff0c\u7ed9\u76d6\u4e2a\u7ae0\u5427\u3002\u201d\n\n\u5b5f\u5fd7\u5bbd\u628a\u9886\u6b3e\u56de\u6267\u9501\u8fdb\u62bd\u5c49\u91cc\uff0c\u7aef\u8d77\u8336\u7f38\u559d\u4e86\u53e3\u51c9\u8336\uff0c\u51b7\u7740\u8138\u9053\uff1a\u201c\u6539\u56de\u4e00\u8f66\u95f4\u53ef\u4ee5\u3002\u4e0d\u8fc7\u521a\u624d\u5916\u5934\u8d34\u7684\u901a\u77e5\u4f60\u4e5f\u542c\u89c1\u4e86\uff0c\u73b0\u5728\u9876\u66ff\u8fdb\u8f66\u95f4\u4e0d\u517b\u95f2\u4eba\uff0c\u8fdb\u95e8\u90fd\u5f97\u5148\u8003\u624b\u827a\u3002\u660e\u65e9\u516b\u70b9\uff0c\u4e00\u8f66\u95f4\u9c81\u5927\u65fa\u7ec4\u957f\u4eb2\u81ea\u8003\u4f60\uff0c\u5148\u770b\u624b\u7a33\u4e0d\u7a33\uff0c\u518d\u9650\u65f6\u6821\u8868\u3002\u4f60\u8981\u662f\u4fee\u4e0d\u597d\uff0c\u6309\u5382\u91cc\u7684\u89c4\u77e9\u8fd8\u662f\u5206\u53bb\u540e\u52e4\u7b5b\u7164\u6e23\uff0c\u5230\u65f6\u5019\u94b1\u526f\u5382\u957f\u4e5f\u6311\u4e0d\u51fa\u6bdb\u75c5\u6765\u3002\u201d\n\n\u4e00\u542c\u662f\u9c81\u5927\u65fa\u4e3b\u8003\uff0c\u79e6\u957f\u987a\u5fc3\u91cc\u5c31\u660e\u767d\u4e86\u3002\u8fd9\u4eba\u8ddf\u4e8c\u53d4\u5e73\u65f6\u8d70\u5f97\u6700\u8fd1\uff0c\u4fe9\u4eba\u9694\u4e09\u5dee\u4e94\u5c31\u51d1\u4e00\u5757\u559d\u9152\u6253\u724c\u3002\u4ed6\u4e5f\u6ca1\u591a\u5e9f\u8bdd\uff0c\u628a\u6539\u597d\u76d6\u4e86\u7ae0\u7684\u56de\u6267\u63e3\u8fdb\u515c\u91cc\u9053\uff1a\u201c\u884c\uff0c\u660e\u65e9\u516b\u70b9\u6211\u51c6\u65f6\u8fc7\u6765\u3002\u201d\n\n\u8d70\u51fa\u52b3\u8d44\u79d1\u7684\u65f6\u5019\uff0c\u8d70\u5eca\u91cc\u8d34\u901a\u77e5\u7684\u4eba\u5df2\u7ecf\u4e0a\u4e8c\u697c\u53bb\u4e86\u3002\u4e8c\u53d4\u9ed1\u7740\u8138\u8ddf\u5230\u95e8\u5385\u53f0\u9636\u4e0a\uff0c\u538b\u4f4e\u58f0\u97f3\u9053\uff1a\u201c\u957f\u987a\uff0c\u505a\u4eba\u522b\u592a\u7edd\u4e86\u3002\u603b\u52a1\u79d1\u7ba1\u51ac\u50a8\u7164\u7968\u7684\u8001\u5218\u8ddf\u6211\u94c1\u5f97\u5f88\uff0c\u660e\u5929\u5728\u8001\u9c81\u624b\u5e95\u4e0b\u8981\u662f\u8fc7\u4e0d\u4e86\u5173\uff0c\u5165\u51ac\u90a3\u51e0\u767e\u5757\u8702\u7a9d\u7164\uff0c\u6211\u770b\u4f60\u4e0a\u54ea\u627e\u8f66\u62c9\u53bb\u3002\u201d\n\n\u79e6\u957f\u987a\u8fde\u5934\u90fd\u6ca1\u56de\uff0c\u4e0b\u4e86\u53f0\u9636\u76f4\u63a5\u51fa\u4e86\u5382\u95e8\u3002\n\n\u5916\u5934\u5929\u5df2\u7ecf\u64e6\u9ed1\u4e86\uff0c\u522e\u8d77\u4e86\u897f\u5317\u98ce\uff0c\u5439\u5728\u8138\u4e0a\u751f\u75bc\u3002\u62d0\u8fdb\u5317\u9662\u5341\u516b\u53f7\u5927\u6742\u9662\u7684\u65f6\u5019\uff0c\u4e8c\u53d4\u4f4f\u7684\u4e1c\u53a2\u623f\u4eae\u7740\u706f\uff0c\u9694\u7740\u7a97\u6237\u73bb\u7483\u80fd\u77a7\u89c1\u5802\u5c4b\u91cc\u505c\u7740\u8f86\u65b0\u6c38\u4e45\u4e8c\u516b\u8f66\uff0c\u8f66\u628a\u4e0a\u8fd8\u7cfb\u7740\u5757\u7ea2\u5e03\u3002\n\n\u897f\u53a2\u623f\u7684\u95e8\u8fd8\u9501\u7740\u3002\u79e6\u957f\u987a\u638f\u94a5\u5319\u5f00\u4e86\u95e8\u8fdb\u5c4b\uff0c\u7089\u5b50\u65e9\u5c31\u706d\u900f\u4e86\uff0c\u5c4b\u91cc\u8bf4\u8bdd\u90fd\u5192\u767d\u6c14\u3002\u4ed6\u62ff\u4ed6\u7238\u7559\u4e0b\u7684\u539a\u68c9\u7334\u513f\u628a\u5c0f\u6885\u88f9\u597d\u4e86\uff0c\u8e72\u5728\u5e8a\u8fb9\u9053\uff1a\u201c\u6765\uff0c\u8db4\u54e5\u80cc\u4e0a\uff0c\u54b1\u4eec\u4e0a\u533b\u9662\u6302\u6c34\u53bb\u3002\u201d\n\n\u5c0f\u6885\u6402\u4f4f\u4ed6\u8116\u5b50\uff0c\u53d1\u70eb\u7684\u8138\u8d34\u5728\u4ed6\u540e\u8116\u6897\u4e0a\uff0c\u5c0f\u58f0\u95ee\u9053\uff1a\u201c\u54e5\uff0c\u54b1\u7238\u90a3\u53e3\u5de5\u5177\u7bb1\u9501\u597d\u4e86\u5417\uff1f\u664c\u5348\u4f60\u7761\u7740\u7684\u65f6\u5019\uff0c\u4e8c\u5a76\u5e26\u7740\u5bb6\u5b9d\u54e5\u6765\u8db4\u7a97\u6237\u770b\u4e86\u4e24\u56de\u3002\u201d\n\n\u201c\u9501\u6b7b\u4e86\uff0c\u8c01\u4e5f\u62ff\u4e0d\u8d70\u3002\u201d\u79e6\u957f\u987a\u6478\u4e86\u6478\u515c\u91cc\u63e3\u7740\u7684\u4e00\u767e\u4e8c\u5341\u5757\u94b1\uff0c\u628a\u80cc\u4e0a\u7684\u59b9\u59b9\u5f80\u4e0a\u6258\u4e86\u6258\uff0c\u51fa\u4e86\u9662\u95e8\u987a\u7740\u80e1\u540c\u5f80\u533a\u533b\u9662\u8d76\u53bb\u3002";
  const ch2Head12_02599 = "\u7b2c002\u7ae0 \u94c1\u901a\u6761\u4e0e\u504f\u6446\u7684\u6e38\u4e1d\n\n\u533a\u533b\u9662\u6025\u8bca\u5ba4\u91cc\u5168\u662f\u6765\u82cf\u6c34\u5473\u3002\u6302\u5728\u94c1\u67b6\u4e0a\u7684\u9752\u9709\u7d20\u76d0\u6c34\u521a\u6ef4\u5230\u5e95\uff0c\u62a4\u58eb\u8d70\u8fc7\u6765\u62d4\u4e86\u9488\uff0c\u62ff\u68c9\u7403\u6309\u5728\u5c0f\u6885\u624b\u80cc\u4e0a\uff1a\u201c\u6309\u4f4f\u522b\u63c9\u554a\u3002\u70e7\u9000\u5230\u4e09\u5341\u4e03\u5ea6\u516b\u4e86\uff0c\u603b\u7b97\u628a\u80ba\u708e\u7684\u52bf\u5934\u538b\u4e0b\u53bb\u4e86\u3002\u201d\n\n\u5c0f\u6885\u5750\u5728\u957f\u6905\u4e0a\uff0c\u55d3\u5b50\u91cc\u7684\u5598\u97f3\u8f7b\u4e86\u5927\u534a\u3002\u5979\u62ac\u5934\u95ee\uff1a\u201c\u62a4\u58eb\u59d0\u59d0\uff0c\u6211\u660e\u5929\u8fd8\u5f97\u6765\u6302\u6c34\u5417\uff1f\u201d\n\n\u201c\u5927\u592b\u5f00\u4e86\u540e\u4e24\u5929\u7684\u5c41\u80a1\u9488\u548c\u6b62\u54b3\u836f\u6c34\uff0c\u660e\u540e\u5929\u53bb\u4f60\u4eec\u5382\u536b\u751f\u6240\u624e\u5c31\u884c\uff0c\u201d\u62a4\u58eb\u6536\u8d77\u80f6\u7ba1\uff0c\u8f6c\u5934\u51b2\u79e6\u957f\u987a\u4ea4\u4ee3\uff0c\u201c\u5e78\u4e8f\u4eca\u665a\u9001\u6765\u5f97\u53ca\u65f6\uff0c\u80f8\u7247\u5e95\u4e0b\u90fd\u8d77\u9634\u5f71\u4e86\uff0c\u518d\u62d6\u4e24\u5929\u8f6c\u6210\u5927\u53f6\u6027\u80ba\u708e\uff0c\u795e\u4ed9\u4e5f\u96be\u6551\u3002\u201d\n\n\u79e6\u957f\u987a\u63a5\u8fc7\u5904\u65b9\u5355\u8c22\u4e86\u5927\u592b\uff0c\u53bb\u836f\u623f\u53d6\u4e86\u836f\uff0c\u6276\u7740\u88f9\u7d27\u539a\u68c9\u7334\u513f\u7684\u5c0f\u6885\u51fa\u4e86\u533b\u9662\u3002\n\n\u201c\u5927\u7237\uff0c\u8ba2\u4e00\u767e\u5757\u8bae\u4ef7\u8702\u7a9d\u7164\uff0c\u518d\u5300\u6211\u4e00\u5c0f\u74f6120\u53f7\u6e05\u6d17\u7164\u6cb9\u3002\u201d\u5f80\u56de\u8d70\u521a\u8fc7\u4e03\u70b9\u534a\uff0c\u79e6\u957f\u987a\u6572\u5f00\u80e1\u540c\u53e3\u7164\u94fa\u7684\u540e\u95e8\u4ea4\u4e86\u94b1\u3002\u5e97\u91cc\u5c0f\u4f19\u8ba1\u662f\u4e2a\u70ed\u5fc3\u80a0\uff0c\u62ff\u5e73\u677f\u8f66\u88c5\u4e86\u4e09\u5341\u5757\u5f15\u706b\u7164\uff0c\u8ba9\u5c0f\u6885\u5750\u5728\u8f66\u6cbf\u8fb9\uff0c\u4e00\u8def\u5e2e\u7740\u63a8\u5230\u4e86\u5317\u9662\u5341\u516b\u53f7\u5927\u95e8\u53e3\u3002\n\n\u5378\u4e0b\u7164\u5757\u642c\u8fdb\u95e8\u6d1e\uff0c\u5c0f\u4f19\u8ba1\u62b9\u4e86\u628a\u6c57\uff0c\u5f80\u5f71\u58c1\u5899\u540e\u5934\u7785\u4e86\u4e00\u773c\uff1a\u201c\u957f\u987a\u54e5\uff0c\u4f60\u4eec\u5bb6\u4e0d\u662f\u5c31\u4f60\u4eec\u5144\u59b9\u4fe9\u5417\uff1f\u4f60\u8d70\u524d\u9501\u4e86\u95e8\uff0c\u8fd9\u4f1a\u513f\u897f\u53a2\u623f\u600e\u4e48\u4eae\u7740\u706f\u5462\uff1f\u201d\n\n\u201c\u574f\u4e86\uff0c\u5bb6\u91cc\u8fdb\u4eba\u4e86\u3002\u201d\u79e6\u957f\u987a\u56de\u5934\u4e00\u77a7\uff0c\u5fc3\u91cc\u4e00\u6c89\u3002\u8d70\u524d\u9ed1\u706f\u778e\u706b\u9501\u597d\u7684\u897f\u53a2\u623f\uff0c\u91cc\u5934\u4eae\u7740\u706f\uff0c\u4e24\u6247\u6728\u95e8\u8fd8\u865a\u63a9\u7740\u4e00\u6761\u7f1d\u3002\n\n\u4ed6\u585e\u7ed9\u5c0f\u4f19\u8ba1\u4e24\u6bdb\u94b1\u8dd1\u817f\u8d39\u6253\u53d1\u4eba\u5148\u8d70\uff0c\u8ba9\u5c0f\u6885\u5750\u5728\u5f71\u58c1\u80cc\u98ce\u7684\u77f3\u51f3\u4e0a\u7b49\u7740\uff0c\u81ea\u5df1\u51e0\u6b65\u8de8\u4e0a\u53f0\u9636\uff0c\u4e00\u628a\u63a8\u5f00\u4e86\u897f\u53a2\u623f\u7684\u6728\u95e8\u3002\n\n\u8d70\u524d\u6263\u6b7b\u7684\u8001\u94dc\u6302\u9501\u655e\u7740\u9501\u6881\u52fe\u5728\u4e00\u8fb9\u95e8\u9f3b\u4e0a\uff0c\u9501\u773c\u5e95\u4e0b\u8fd8\u63d2\u7740\u4e00\u628a\u65b0\u9509\u51fa\u6765\u7684\u9ec4\u94dc\u5047\u94a5\u5319\u3002\n\n\u201c\u6b7b\u8001\u5934\u5b50\u914d\u7684\u5565\u7834\u9501\uff0c\u8fd8\u64ac\u4e0d\u5f00\u4e86\u2026\u2026\u201d\u5802\u5f1f\u79e6\u5bb6\u5b9d\u6362\u4e86\u8eab\u5d2d\u65b0\u7684\u84dd\u5de5\u88c5\uff0c\u5df2\u7ecf\u628a\u67dc\u9876\u4e0a\u90a3\u53e3\u786c\u6728\u63d0\u6881\u5de5\u5177\u7bb1\u62ce\u4e86\u4e0b\u6765\uff0c\u6b63\u62ff\u6539\u9525\u5c16\u4f7f\u52b2\u522b\u7bb1\u6263\u4e0a\u7684\u5c0f\u94dc\u9501\u3002\u4e94\u6597\u67dc\u4e24\u4e2a\u62bd\u5c49\u5168\u62c9\u5f00\u4e86\uff0c\u5e9f\u7968\u8bc1\u6254\u4e86\u4e00\u684c\uff0c\u4e8c\u5a76\u8d3e\u6842\u5170\u6b63\u5f2f\u8170\u5728\u62bd\u5c49\u5e95\u4e0b\u4e00\u901a\u4e71\u7ffb\u3002\n\n\u6728\u95e8\u54d0\u7684\u4e00\u54cd\uff0c\u6bcd\u5b50\u4fe9\u5413\u4e86\u4e00\u8df3\u3002";
  const g6Seg2_02599 = [g5Seg4_01549, ch2Head12_02599].join("\n\n");
  const g7Seg4_04963 = "\u4ed6\u628a\u5de5\u5177\u7bb1\u5f80\u6000\u91cc\u4e00\u62b1\uff1a\u201c\u5927\u4f2f\u7559\u4e0b\u7684\u8fd9\u5957\u5bb6\u4f19\u4ec0\u6401\u4f60\u8fd9\u51b7\u5c4b\u91cc\u4e5f\u662f\u751f\u9508\uff0c\u6211\u660e\u513f\u8fdb\u4e00\u8f66\u95f4\u6b63\u597d\u7528\u5f97\u4e0a\uff0c\u6401\u8c01\u624b\u91cc\u4e0d\u662f\u66ff\u8001\u79e6\u5bb6\u4f20\u624b\u827a\uff1f\u201d\n\n\u201c\u5c31\u662f\uff0c\u4e00\u5bb6\u9aa8\u8089\u5206\u90a3\u4e48\u6e05\u5e72\u5565\uff0c\u7b49\u5bb6\u5b9d\u5728\u8f66\u95f4\u6210\u4e86\u5e08\uff0c\u8fd8\u80fd\u5c11\u5f97\u4e86\u4f60\u4e00\u53e3\u6c64\u559d\uff1f\u201d\u8d3e\u6842\u5170\u8bf4\u7740\u5c31\u5f80\u95e8\u53e3\u6324\uff0c\u62a4\u7740\u513f\u5b50\u5f80\u95e8\u69db\u5916\u8fc8\u3002\n\n\u79e6\u957f\u987a\u6ca1\u8ddf\u4ed6\u4eec\u5bf9\u9a82\uff0c\u4fa7\u8eab\u4ece\u7164\u7089\u8fb9\u987a\u624b\u6284\u8d77\u90a3\u6839\u6345\u706b\u7528\u7684\u719f\u94c1\u706b\u901a\u6761\u3002\u5f53\u5577\u4e00\u58f0\u8106\u54cd\uff0c\u94c1\u901a\u6761\u6a2a\u7838\u5728\u95e8\u9f3b\u94dc\u6302\u9501\u4e0a\uff0c\u706b\u661f\u5b50\u4e00\u6e85\uff0c\u63d2\u5728\u9501\u773c\u91cc\u7684\u5077\u914d\u9ec4\u94dc\u94a5\u5319\u5f53\u573a\u88ab\u7838\u65ad\u6210\u4e86\u4e24\u622a\uff0c\u534a\u622a\u94a5\u5319\u67c4\u5f39\u51fa\u53bb\u8001\u8fdc\uff0c\u60ca\u5f97\u521a\u8fc8\u51fa\u534a\u53ea\u811a\u7684\u79e6\u5bb6\u5b9d\u9b42\u90fd\u98de\u4e86\uff0c\u624b\u4e00\u54c6\u55e6\uff0c\u5dee\u70b9\u628a\u63d0\u6881\u6728\u7bb1\u6454\u5728\u5730\u4e0a\u3002\n\n\u79e6\u957f\u987a\u4e0a\u524d\u4e00\u6b65\uff0c\u5de6\u624b\u628a\u7236\u4eb2\u7684\u5de5\u5177\u7bb1\u593a\u56de\u6765\u62ce\u5728\u624b\u91cc\uff0c\u53f3\u624b\u62c4\u7740\u94c1\u901a\u6761\u5835\u4f4f\u95e8\u69db\uff1a\u201c\u529e\u767d\u4e8b\u7684\u65f6\u5019\u5077\u914d\u4eb2\u4f84\u5b50\u5bb6\u7684\u95e8\u94a5\u5319\uff0c\u8d81\u6211\u4eec\u5144\u59b9\u53bb\u533b\u9662\u6478\u8fdb\u5c4b\u7ffb\u62bd\u5c49\u62ff\u9057\u7269\u3002\u4e8c\u5a76\uff0c\u8fd9\u5c31\u662f\u60a8\u8bf4\u7684\u5e2e\u6211\u4eec\u6536\u62fe\u5c4b\u5b50\uff1f\u201d";
  const g8Seg6_04614 = "\u5b59\u5927\u5988\u6c14\u5f97\u8138\u90fd\u6c89\u4e86\uff0c\u6307\u7740\u8d3e\u6842\u5170\u8bad\u9053\uff1a\u201c\u8d3e\u6842\u5170\uff0c\u65ad\u94a5\u5319\u548c\u6b20\u6761\u90fd\u5728\u8fd9\u513f\u6446\u7740\u5462\u3002\u4f60\u662f\u81ea\u5df1\u8d54\u94b1\u6362\u9501\u56de\u5c4b\u53bb\uff0c\u8fd8\u662f\u6211\u73b0\u5728\u6234\u4e0a\u7ea2\u8896\u7b8d\u9886\u957f\u987a\u53bb\u6d3e\u51fa\u6240\u62a5\u6848\uff1f\u771f\u7acb\u4e86\u6848\uff0c\u522b\u8bf4\u4f60\u5bb6\u5bb6\u5b9d\u8fdb\u5382\uff0c\u79e6\u4e16\u8d35\u90a3\u4e2a\u526f\u80a1\u957f\u660e\u65e9\u5934\u4e00\u4e2a\u64a4\u6389\u3002\u201d\n\n\u4e00\u542c\u8bf4\u8981\u8fde\u7d2f\u7537\u4eba\u88ab\u64a4\u804c\uff0c\u513f\u5b50\u4e5f\u8fdb\u4e0d\u4e86\u5382\uff0c\u8d3e\u6842\u5170\u8138\u90fd\u767d\u4e86\uff0c\u54c6\u55e6\u7740\u624b\u4ece\u7f69\u8863\u7684\u8d34\u8eab\u515c\u91cc\u62a0\u51fa\u4e00\u5f20\u63c9\u76b1\u7684\u4e94\u5757\u94b1\u7968\u5b50\u62cd\u5728\u77f3\u684c\u4e0a\u3002\n\n\u201c\u62ff\u53bb\u62ff\u53bb\uff0c\u4e94\u5757\u94b1\u591f\u4e70\u628a\u65b0\u7684\u91d1\u9501\u4e86\u5427\uff1f\u4e00\u4e2a\u7834\u6728\u5934\u7684\u7bb1\u5b50\u4e5f\u5f53\u6210\u5b9d\uff0c\u4eb2\u5a76\u5b50\u8fdb\u5c4b\u91cc\u77a7\u4e00\u773c\u90fd\u8981\u62c9\u53bb\u8e72\u5c40\u5b50\uff0c\u6211\u7b97\u662f\u770b\u900f\u4f60\u4eec\u5bb6\u7684\u826f\u5fc3\u4e86\u3002\u201d\n\n\u5979\u4e5f\u61d2\u5f97\u7b49\u5b59\u5927\u5988\u518d\u5f00\u53e3\uff0c\u4e00\u628a\u63ea\u4f4f\u79e6\u5bb6\u5b9d\u7684\u8033\u6735\uff0c\u9a82\u7740\u201c\u8fd8\u4e0d\u6eda\u56de\u5c4b\u53bb\u201d\uff0c\u4f4e\u7740\u5934\u94bb\u8fdb\u4e86\u4e1c\u53a2\u623f\uff0c\u54d0\u5f53\u4e00\u58f0\u4ece\u91cc\u5934\u628a\u95e8\u6813\u63d2\u6b7b\u4e86\u3002\n\n\u8857\u574a\u4eec\u6447\u7740\u5934\u6563\u4e86\u3002\u5b59\u5927\u5988\u5e2e\u7740\u628a\u5c0f\u6885\u6276\u5230\u5c4b\u91cc\u8eba\u4e0b\uff0c\u4e34\u51fa\u95e8\u56de\u5934\u53ee\u5631\u4e86\u4e00\u5634\uff1a\u201c\u591c\u91cc\u628a\u6728\u95e8\u95e9\u63d2\u6b7b\uff0c\u660e\u65e9\u4e70\u628a\u65b0\u9501\u6362\u4e0a\u3002\u201d\n\n\u79e6\u957f\u987a\u5e94\u4e86\u4e00\u58f0\uff0c\u6536\u8d77\u90a3\u4e94\u5757\u94b1\uff0c\u8fdb\u5c4b\u628a\u6728\u95e8\u95e9\u63d2\u7262\u3002\u5f15\u706b\u7164\u67b6\u4e0a\u5288\u67f4\uff0c\u4e0d\u591a\u4f1a\u513f\u7089\u706b\u5c31\u8e7f\u4e86\u4e0a\u6765\uff0c\u51b0\u7a96\u4f3c\u7684\u897f\u53a2\u623f\u603b\u7b97\u6709\u4e86\u70b9\u70ed\u4e4e\u6c14\u3002\n\n\u94c1\u9505\u6c34\u5f00\uff0c\u4e0b\u4e24\u628a\u7ec6\u6302\u9762\uff0c\u518d\u5f80\u9505\u91cc\u78d5\u4e2a\u9e21\u86cb\u3002\u4ed6\u76db\u51fa\u6ee1\u6ee1\u4e00\u5927\u7897\u7aef\u5230\u91cc\u5c4b\u5e8a\u8fb9\u3002\n\n\u5c0f\u6885\u6367\u7740\u70ed\u817e\u817e\u7684\u7c97\u74f7\u7897\uff0c\u62ff\u7b77\u5b50\u628a\u9762\u5e95\u4e0b\u7684\u8377\u5305\u86cb\u5f80\u5916\u6311\uff1a\u201c\u54e5\uff0c\u4f60\u660e\u65e9\u516b\u70b9\u8fd8\u8981\u53bb\u4e00\u8f66\u95f4\u8003\u624b\u827a\u5462\uff0c\u4f60\u5403\u9e21\u86cb\uff0c\u6211\u559d\u53e3\u70ed\u9762\u6c64\u5c31\u9971\u4e86\u3002\u201d\n\n\u201c\u5feb\u5403\u4f60\u7684\uff0c\u9505\u91cc\u8fd8\u5367\u4e86\u4e00\u4e2a\u5462\u3002\u201d\u79e6\u957f\u987a\u62ff\u7b77\u5b50\u628a\u8377\u5305\u86cb\u6309\u56de\u5979\u7897\u5e95\uff0c\u8f6c\u8eab\u56de\u5230\u5916\u5c4b\u7aef\u4e0b\u94c1\u9505\u3002";
  const g9Seg8_04570 = "\u79e6\u957f\u987a\u6ca1\u591a\u4e89\u8fa9\uff0c\u62c9\u8fc7\u6728\u51f3\u5750\u4e0b\uff0c\u4ece\u515c\u91cc\u6478\u51fa\u7236\u4eb2\u7559\u4e0b\u7684\u90a3\u679a\u8001\u76ee\u955c\uff0c\u5f80\u53f3\u773c\u7736\u4e0a\u4e00\u5361\u3002\n\n\u5934\u4e00\u53ea\u8868\u62e7\u5f00\u5e95\u76d6\uff0c\u4ed6\u62ff\u954a\u5b50\u8f7b\u70b9\u4e86\u4e00\u4e0b\u8f6c\u8f6e\u3002\u632f\u5e45\u53d1\u98d8\u3002\u5916\u6869\u8fb9\u4e0a\u90a3\u9897\u5c0f\u87ba\u4e1d\u677e\u4e86\u534a\u6263\uff0c\u64e6\u7740\u5e95\u677f\u4e86\u3002\u4e09\u5929\u9ad8\u70e7\u521a\u9000\uff0c\u62ac\u624b\u634f\u8d77\u5b50\u7684\u65f6\u5019\u6307\u5934\u8fd8\u6709\u70b9\u53d1\u865a\uff0c\u79e6\u957f\u987a\u5e72\u8106\u628a\u5de6\u624b\u62b5\u5728\u53f0\u5b50\u8fb9\u501f\u529b\uff0c\u53f3\u624b\u62ff\u6628\u665a\u78e8\u5e73\u7684\u5e73\u53e3\u6539\u9525\u4f38\u8fdb\u7a84\u7f1d\u3002\u8d77\u5b50\u5c16\u5728\u94dc\u6869\u8fb9\u5361\u4e86\u534a\u79d2\uff0c\u624b\u8155\u5f80\u4e0a\u4e00\u6311\u4e00\u62e7\u3002\u6ca1\u5378\u8f6c\u8f6e\uff0c\u79d2\u9488\u5df2\u7ecf\u6ef4\u7b54\u8dd1\u4e86\u8d77\u6765\u3002\n\n\u201c\u563f\uff0c\u8f6c\u8f6e\u90fd\u6ca1\u62c6\u5c31\u8d70\u9488\u4e86\uff1f\u201d\u56f4\u5728\u8fb9\u4e0a\u7684\u9752\u5de5\u5dee\u70b9\u54ac\u7740\u820c\u5934\u3002\u6728\u6905\u4e0a\u7684\u5b5f\u5fd7\u5bbd\u521a\u7aef\u8d77\u8336\u7f38\uff0c\u624b\u4e5f\u505c\u5728\u4e86\u534a\u7a7a\u3002\n\n\u79e6\u957f\u987a\u6ca1\u62ac\u5934\uff0c\u987a\u624b\u62ff\u8d77\u7b2c\u4e8c\u53ea\u8868\u3002\u8fd9\u53ea\u6bdb\u75c5\u85cf\u5f97\u504f\uff0c\u8f6e\u5b50\u9f7f\u5c16\u4e0a\u7f20\u4e86\u534a\u6839\u7ec6\u68c9\u6bdb\u3002\u4ed6\u5c4f\u4f4f\u6c14\u62ff\u954a\u5b50\u5939\u51fa\u68c9\u6bdb\uff0c\u7528\u5439\u7403\u5439\u6389\u6d6e\u7070\uff0c\u5408\u4e0a\u5e95\u76d6\u4e0a\u6ee1\u5f26\u653e\u56de\u53f0\u9762\u3002\n\n\u524d\u540e\u4e0d\u5230\u4e5d\u5206\u949f\uff0c\u4e24\u53ea\u8868\u5e76\u6392\u6446\u5728\u767d\u53f0\u9762\u4e0a\uff0c\u6ef4\u7b54\u58f0\u6e05\u8106\u9f50\u6574\u3002\u8f66\u95f4\u901a\u5f80\u4e8c\u697c\u6280\u672f\u79d1\u7684\u540e\u95e8\u8ba9\u4eba\u8f7b\u8f7b\u63a8\u5f00\u4e86\uff0c\u7a7f\u7740\u767d\u5927\u8902\u3001\u71ac\u5f97\u4e24\u773c\u901a\u7ea2\u7684\u603b\u5de5\u7a0b\u5e08\u9b4f\u5b88\u5c71\u4e0b\u697c\u627e\u4eba\uff0c\u77a7\u89c1\u4e1c\u5899\u56f4\u4e86\u4e00\u5708\u4eba\uff0c\u4fbf\u7ad9\u5728\u5916\u5934\u6ca1\u51fa\u58f0\u770b\u4e86\u4e00\u4f1a\u513f\u3002\n\n\u7ad9\u5728\u89d2\u843d\u91cc\u7684\u79e6\u5bb6\u5b9d\u6025\u4e86\uff0c\u4f7f\u52b2\u51b2\u53f0\u5b50\u524d\u6324\u773c\u775b\u3002\u9c81\u5927\u65fa\u80cc\u5bf9\u7740\u540e\u95e8\u6ca1\u77a7\u89c1\u9b4f\u603b\u5de5\uff0c\u5e72\u7b11\u4e24\u58f0\u6307\u4e86\u6307\u76d8\u5b50\u91cc\u5269\u4e0b\u7684\u7b2c\u4e09\u53ea\u8868\uff1a\u201c\u5934\u4e24\u53ea\u7b97\u4f60\u5c0f\u5b50\u8d70\u8fd0\u78b0\u4e0a\u597d\u4fee\u7684\u4e86\u3002\u54b1\u4eec\u8f66\u95f4\u5e72\u6d3b\u8bb2\u7a76\u6709\u59cb\u6709\u7ec8\uff0c\u8fd9\u4e0d\u8fd8\u5269\u5341\u6765\u5206\u949f\u5417\uff0c\u6562\u4e0d\u6562\u628a\u7b2c\u4e09\u53ea\u4e5f\u62c6\u5f00\u8ba9\u5927\u5bb6\u4f19\u5f00\u5f00\u773c\uff1f\u201d\n\n\u79e6\u957f\u987a\u62ff\u8d77\u5f00\u76d6\u5668\u628a\u7b2c\u4e09\u53ea\u8868\u5e95\u76d6\u62e7\u677e\u534a\u5708\u6380\u5f00\u4e00\u9053\u7a84\u7f1d\uff0c\u5939\u7740\u76ee\u955c\u5f80\u8f6c\u8f6e\u5e95\u4e0b\u659c\u7784\u4e86\u4e00\u773c\uff0c\u53c8\u51d1\u5230\u9f3b\u5c16\u524d\u95fb\u4e86\u95fb\uff0c\u968f\u624b\u628a\u5e95\u76d6\u65cb\u56de\u73bb\u7483\u76d8\u91cc\uff1a\u201c\u9c81\u7ec4\u957f\uff0c\u8fd9\u53ea\u8868\u4e0d\u7528\u4fee\u4e86\u3002\u201d\n\n\u201c\u600e\u4e48\u7740\uff0c\u77a7\u51fa\u81ea\u5df1\u4fee\u4e0d\u597d\uff0c\u6253\u7b97\u8ba4\u683d\u4e86\uff1f\u201d\u9c81\u5927\u65fa\u6311\u7740\u7709\u6bdb\u7b11\u95ee\u3002\n\n\u201c\u4e0d\u662f\u4fee\u4e0d\u597d\uff0c\u201d\u79e6\u957f\u987a\u62ac\u5934\u770b\u7740\u4ed6\uff0c\u201c\u8fd9\u53ea\u8868\u7684\u8f6c\u8f74\u5b9a\u4f4d\u9489\u4e0a\uff0c\u8ba9\u4eba\u62ff\u7259\u7b7e\u70b9\u4e86\u4e00\u661f\u677e\u9999\u6df7\u7f1d\u7eab\u673a\u767d\u6cb9\u3002\u8fd9\u4f1a\u513f\u91cc\u5934\u7684\u677e\u9999\u8fd8\u6ca1\u5e72\u900f\uff0c\u771f\u8981\u62c6\u5f00\u62ff\u8f66\u95f4\u91cc\u7684\u666e\u901a\u6c7d\u6cb9\u4e00\u6dae\uff0c\u677e\u9999\u5316\u5f00\uff0c\u53cd\u5012\u628a\u6574\u526f\u8f74\u74e6\u5168\u7cca\u6b7b\u4e86\u3002\u201d\n\n\u53f0\u5b50\u8fb9\u4e00\u4e0b\u5b50\u6ca1\u4e86\u58f0\uff0c\u51e0\u4e2a\u5e74\u8f7b\u5de5\u4eba\u90fd\u6123\u4f4f\u4e86\u3002\n\n\u5916\u5708\u7684\u9b4f\u5b88\u5c71\u8138\u8272\u4e00\u6c89\uff0c\u62e8\u5f00\u524d\u5934\u4e24\u4e2a\u5de5\u4eba\u8d70\u4e86\u8fdb\u6765\uff1a\u201c\u6162\u7740\uff0c\u4f60\u521a\u624d\u8bf4\u5b9a\u4f4d\u9489\u4e0a\u8ba9\u4eba\u70b9\u4e86\u5565\uff1f\u201d\n\n\u9c81\u5927\u65fa\u4e00\u62ac\u5934\u649e\u89c1\u9b4f\u603b\u5de5\uff0c\u8138\u817e\u5730\u6da8\u7ea2\u4e86\uff1a\u201c\u9b4f\u603b\u5de5\u60a8\u522b\u542c\u8fd9\u5c0f\u5b50\u80e1\u8bf4\u516b\u9053\uff0c\u4ed6\u81ea\u5df1\u4fee\u4e0d\u901a\u574f\u8868\u5728\u8fd9\u513f\u8d56\u8d26\u5462\uff0c\u8fd9\u8868\u662f\u6211\u65e9\u4e0a\u521a\u4ece\u8fd4\u4fee\u7b50\u91cc\u968f\u624b\u6293\u51fa\u6765\u7684\u3002\u201d";
  const bridge3Oral = "\u201c\u63e3\u7740\u5462\uff0c\u7b49\u53bb\u52b3\u8d44\u79d1\u628a\u5b57\u7b7e\u5b8c\uff0c\u56de\u5934\u4e8c\u53d4\u4e00\u5757\u7ed9\u4f60\u6536\u597d\u3002\u201d\n\n\u53d4\u4f84\u4fe9\u63a8\u95e8\u8fdb\u4e86\u5382\u90e8\u4e00\u697c\u52b3\u8d44\u79d1\uff0c\u5c4b\u91cc\u5f00\u7740\u65e5\u5149\u706f\uff0c\u5e72\u4e8b\u5b5f\u5fd7\u5bbd\u6b63\u5750\u5728\u529e\u516c\u684c\u540e\u5934\u6574\u7406\u5355\u636e\u3002\n\n\u201c\u6765\u5f97\u6b63\u597d\uff0c\u518d\u665a\u5341\u5206\u949f\u6211\u5c31\u4e0b\u73ed\u9501\u95e8\u4e86\u3002\u957f\u987a\uff0c\u628a\u8fd9\u4e24\u5f20\u5355\u5b50\u7b7e\u4e86\uff0c\u4f60\u7238\u7684\u63a5\u73ed\u624b\u7eed\u548c\u6551\u6d4e\u6b3e\u5c31\u7b97\u529e\u5229\u7d22\u4e86\u3002\u201d";
  const newCh1Opening1300 = [
    g1Seg1_04386,
    g2Seg2_03726,
    bridge3Oral,
    g3Seg2_04487,
  ].join("\n\n");

  // 1) 正例必报 ALARM：18:22 936 字实测文本（同时触发 static_retrospect_lump 与预知噩梦换皮 rebirth_synopsis_declaration）
  const p1Text1822 = [g1Seg1_04386, "\u5c4b\u91cc\u6ca1\u751f\u706b\u51b7\u5f97\u5f88\uff0c\u79e6\u957f\u987a\u66ff\u5979\u628a\u88ab\u89d2\u76d6\u4e25\u5b9e\u4e86\uff0c\u62ff\u8fc7\u6905\u80cc\u4e0a\u4ed6\u7238\u7559\u4e0b\u7684\u539a\u68c9\u7334\u513f\u642d\u5728\u88ab\u5b50\u5916\u5934\uff0c\u8fd9\u624d\u8f6c\u8eab\u8d70\u56de\u5916\u5c4b\u3002\u4e94\u6597\u67dc\u4e0a\u8fd8\u6446\u7740\u4ed6\u7238\u79e6\u4e16\u826f\u7684\u9ed1\u6846\u9057\u50cf\uff0c\u5e02\u7b2c\u4e09\u4eea\u8868\u5382\u5de5\u4f1a\u9001\u7684\u767d\u7eb8\u82b1\u6302\u5728\u6846\u8fb9\uff0c\u5934\u4e03\u624d\u521a\u8fc7\u53bb\u4e09\u5929\u3002\n\n\u4ed6\u62c9\u5f00\u4e94\u6597\u67dc\u62bd\u5c49\u770b\u4e86\u4e00\u773c\uff0c\u88c5\u94b1\u7684\u65e7\u94c1\u76ae\u76d2\u8fd8\u6401\u5728\u91cc\u5934\uff0c\u76d2\u5e95\u53ea\u8eba\u7740\u4e00\u5f20\u76b1\u5df4\u5df4\u7684\u4e00\u5757\u94b1\u548c\u4e24\u5f20\u4e24\u6bdb\u6bdb\u7968\uff0c\u6ee1\u6253\u6ee1\u7b97\u4e00\u5757\u56db\u6bdb\u94b1\u3002\u62ac\u5934\u5f80\u67dc\u9876\u77a7\u53bb\uff0c\u597d\u5728\u4ed6\u7238\u7559\u4e0b\u7684\u90a3\u53e3\u6728\u5934\u5de5\u5177\u7bb1\u8fd8\u5728\uff0c\u5c0f\u94dc\u9501\u6263\u5f97\u4e25\u5b9e\u3002\n\n\u6478\u7740\u7a7a\u843d\u843d\u7684\u94c1\u76ae\u76d2\uff0c\u79e6\u957f\u987a\u8fd8\u8bb0\u7740\u521a\u624d\u9ad8\u70e7\u8ff7\u7cca\u65f6\u90a3\u573a\u5669\u68a6\u3002\u68a6\u91cc\u5934\u5bb6\u91cc\u7684\u6551\u547d\u94b1\u548c\u63a5\u73ed\u540d\u989d\u5168\u8ba9\u4eba\u54c4\u8d70\u4e86\uff0c\u62d6\u5230\u814a\u6708\u5927\u96ea\u5c01\u95e8\uff0c\u5c0f\u6885\u80ba\u708e\u54b3\u8840\u5598\u4e0d\u4e0a\u6c14\uff0c\u8fde\u62bc\u91d1\u90fd\u51d1\u4e0d\u51fa\u3002\u4ed6\u534a\u591c\u8dd1\u53bb\u62cd\u4e8c\u53d4\u5bb6\u7684\u95e8\u501f\u94b1\uff0c\u624b\u6307\u5934\u5728\u95e8\u677f\u4e0a\u62cd\u51fa\u4e86\u8840\uff0c\u91cc\u5934\u63d2\u6b7b\u95e8\u6813\u6123\u662f\u6ca1\u62c9\u4eae\u706f\u3002\n\n\u7a97\u5916\u5934\u5ffd\u7136\u54cd\u8d77\u4e24\u58f0\u5e72\u54b3\uff0c\u4e8c\u53d4\u79e6\u4e16\u8d35\u6572\u4e86\u6572\u7a97\u6237\u73bb\u7483\uff1a\u201c\u957f\u987a\uff0c\u9192\u4e86\u6ca1\u6709\uff1f\u52b3\u8d44\u79d1\u5b5f\u5e72\u4e8b\u521a\u634e\u8bdd\u8fc7\u6765\uff0c\u50ac\u4f60\u4e94\u70b9\u524d\u8d76\u7d27\u53bb\u5382\u91cc\u7b7e\u4e2a\u5b57\u3002\u518d\u62d6\u5230\u6708\u5e95\u5c01\u8d26\uff0c\u4f60\u7238\u7559\u4e0b\u7684\u624b\u7eed\u53ef\u5c31\u4e0d\u597d\u529e\u4e86\u3002\u201d\n\n\u201c\u4f60\u5728\u5bb6\u8e0f\u5b9e\u8eba\u7740\u522b\u4e0b\u5e8a\uff0c\u54e5\u53bb\u8d9f\u5382\u91cc\u62ff\u94b1\uff0c\u534a\u4e2a\u949f\u5934\u5c31\u56de\u3002\u201d\n\n\u79e6\u957f\u987a\u51b2\u91cc\u5c4b\u5631\u5490\u4e86\u4e00\u53e5\uff0c\u5408\u4e0a\u94c1\u76ae\u76d2\u63e3\u8fdb\u515c\u91cc\u3002\u51fa\u4e86\u5c4b\u95e8\uff0c\u4ed6\u53cd\u624b\u6263\u6b7b\u95e8\u9f3b\u4e0a\u7684\u8001\u94dc\u9501\uff0c\u62fd\u4e86\u4e24\u4e0b\u8bd5\u51c6\u9501\u7262\u4e86\uff0c\u8ddf\u7740\u4e8c\u53d4\u51fa\u4e86\u5317\u9662\u5341\u516b\u53f7\u5927\u6742\u9662\u3002\u4e09\u4eea\u5382\u4e0d\u8fdc\uff0c\u51fa\u80e1\u540c\u62d0\u4e24\u6761\u8857\u5c31\u5230\u3002\n\n\u8def\u4e0a\u4e8c\u53d4\u80cc\u7740\u624b\u8d70\u5728\u524d\u5934\uff0c\u56de\u8fc7\u534a\u5f20\u8138\u7b11\u9053\uff1a\u201c\u70e7\u9000\u4e86\u5c31\u597d\uff0c\u8fd9\u51e0\u5929\u66ff\u4f60\u7238\u5f20\u7f57\u540e\u4e8b\uff0c\u6211\u548c\u4f60\u4e8c\u5a76\u524d\u524d\u540e\u540e\u53ef\u6ca1\u5c11\u8dd1\u817f\u3002\u201d\n\n\u201c\u4e8c\u53d4\u53d7\u7d2f\u4e86\u3002\u5bf9\u4e86\uff0c\u54b1\u5bb6\u6237\u53e3\u672c\u548c\u6211\u7238\u90a3\u679a\u79c1\u7ae0\uff0c\u8fd9\u4f1a\u513f\u8fd8\u5728\u60a8\u515c\u91cc\u63e3\u7740\u5427\uff1f\u201d"].join("\n\n");
  const p1Lumps = scanStaticRetrospectLumps(p1Text1822);
  assert.equal(p1Lumps.length, 1);
  assert.equal(p1Lumps[0].paragraphCount, 3);
  assert.ok(p1Lumps[0].familyCount >= 2);
  const rP1 = scanChapterAigcWindows(p1Text1822, {
    genre: "urban-realism",
    exemptTerms: exempt,
  });
  assert.equal(rP1.pass, false);
  assert.equal(rP1.verdict, "ALARM");
  assert.equal(rP1.staticRetrospectLumps.length, 1);
  assert.equal(rP1.tropeAwakening.hasRebirthSynopsisDeclaration, true);
  const p1Reasons = new Set(rP1.flaggedWindows.flatMap((w) => w.blockingReasons));
  assert.ok(p1Reasons.has("static_retrospect_lump"));
  assert.ok(p1Reasons.has("rebirth_synopsis_declaration"));

  // 2) 正例必报 ALARM：第 2 章改前 L75-L81 独处开修表箱盘点 + 童年说教追忆 NNNN 团块
  const p2Ch2Lump = "\u4ed6\u5939\u8d77\u4e00\u5757\u53d7\u6f6e\u7684\u8702\u7a9d\u7164\u6401\u5728\u7089\u5708\u8fb9\u70d8\u7740\uff0c\u767d\u70df\u5192\u4e0a\u6765\uff0c\u545b\u5f97\u4eba\u773c\u7736\u53d1\u9178\u3002\u7089\u53f0\u4e0a\u7684\u94c1\u9505\u655e\u7740\u76d6\uff0c\u91cc\u5934\u53ea\u5269\u534a\u9505\u6e05\u9762\u6c64\u548c\u51e0\u6839\u788e\u9762\u5934\u3002\u79e6\u957f\u987a\u62ff\u8896\u53e3\u5728\u773c\u775b\u4e0a\u64e6\u4e86\u4e00\u628a\uff0c\u5c31\u7740\u9505\u6cbf\u628a\u5269\u4e0b\u7684\u9762\u6c64\u559d\u4e86\u4e2a\u5e72\u51c0\u3002\n\n\u7b49\u5c0f\u6885\u5403\u5b8c\u9762\u3001\u559d\u4e86\u836f\u7761\u4e0b\uff0c\u9662\u91cc\u5df2\u7ecf\u9759\u4e86\u3002\u79e6\u957f\u987a\u5728\u684c\u8fb9\u6253\u5f00\u4ed6\u7238\u7559\u4e0b\u7684\u90a3\u53e3\u5de5\u5177\u7bb1\uff0c\u89c1\u7bb1\u5b50\u5185\u4fa7\u69fd\u89d2\u57ab\u6728\u69ab\u7684\u534a\u5757\u9ec4\u8721\u65e7\u94dc\u7247\u8fd8\u5d4c\u5f97\u597d\u597d\u7684\uff0c\u91cc\u5934\u7684\u5341\u500d\u76ee\u955c\u3001\u9752\u77f3\u78e8\u6761\u548c\u5e38\u7528\u5de5\u5177\u4e5f\u90fd\u9f50\u5168\u3002\n\n\u4ed6\u7238\u751f\u524d\u7528\u5f97\u6700\u987a\u624b\u7684\u90a3\u628a\u5e73\u53e3\u6539\u9525\u4e5f\u5728\u683c\u5b50\u91cc\uff0c\u53ea\u662f\u524d\u5934\u5200\u53e3\u5d29\u4e86\u4e2a\u5c0f\u8c41\u53e3\u3002\u5c0f\u65f6\u5019\u4ed6\u5b66\u6821\u8868\u624b\u6bdb\u8e81\uff0c\u4ed6\u7238\u603b\u6572\u7740\u4ed6\u8111\u95e8\u53ee\u5631\uff0c\u5e72\u8f74\u7cfb\u8c03\u6821\u7684\u6d3b\u513f\uff0c\u8d77\u5b50\u53e3\u504f\u4e00\u70b9\uff0c\u8fdb\u8868\u82af\u91cc\u5c31\u5dee\u8001\u8fdc\u3002\u79e6\u957f\u987a\u5f80\u9752\u77f3\u78e8\u6761\u4e0a\u6ef4\u4e86\u4e24\u6ef4\u521a\u4e70\u6765\u7684120\u53f7\u6e05\u6d17\u7164\u6cb9\uff0c\u5728\u53f0\u706f\u5e95\u4e0b\u628a\u5e73\u53e3\u6539\u9525\u7684\u8c41\u53e3\u78e8\u5e73\u64e6\u51c0\uff0c\u6536\u8fdb\u515c\u91cc\u6b47\u4e0b\u4e86\u3002\n\n\u7b2c\u4e8c\u5929\u65e9\u4e0a\u4e03\u70b9\u4e94\u5341\uff0c\u4e09\u4eea\u5382\u4e00\u53f7\u5382\u623f\u521a\u54cd\u8fc7\u9884\u5907\u94c3\u3002";
  const p2Lumps = scanStaticRetrospectLumps(p2Ch2Lump);
  assert.equal(p2Lumps.length, 1);
  assert.equal(p2Lumps[0].paragraphCount, 4);
  const rP2 = scanChapterAigcWindows(p2Ch2Lump, {
    genre: "urban-realism",
    exemptTerms: exempt,
    isOpening: false,
  });
  assert.equal(rP2.pass, false);
  assert.ok(
    rP2.flaggedWindows.some((w) =>
      w.blockingReasons.includes("static_retrospect_lump")
    )
  );

  // 3) 正例必报 ALARM：16:06 Seg 2 (0.6461)、13:36 Seg 1 (0.5817)、14:01 Seg 10 (0.9988)
  const p3Seg2_06461 = "\u79e6\u957f\u987a\u66ff\u5979\u628a\u88ab\u89d2\u76d6\u4e25\u5b9e\u4e86\uff0c\u201c\u4f60\u5728\u5bb6\u8e0f\u5b9e\u8eba\u7740\uff0c\u4f4f\u9662\u7684\u94b1\u54e5\u53bb\u5382\u91cc\u62ff\u3002\u201d\n\n\u4e94\u6597\u67dc\u4e0a\u8fd8\u6446\u7740\u4ed6\u7238\u79e6\u4e16\u826f\u7684\u9ed1\u6846\u9057\u50cf\uff0c\u5934\u4e03\u624d\u521a\u8fc7\u53bb\u4e09\u5929\u3002\u4ed6\u5728\u5357\u65b9\u4fee\u4e86\u56db\u5341\u5e74\u8868\uff0c\u4e5f\u6ca1\u60f3\u5230\u8fd8\u80fd\u91cd\u6d3b\u56de\u516b\u4e09\u5e74\u6df1\u79cb\u8fd9\u4e2a\u5bb6\u91cc\u3002\u4e0a\u56de\u4ed6\u5c31\u662f\u53d1\u70e7\u7cca\u6d82\u7740\u7b54\u5e94\u4e86\uff0c\u542c\u4fe1\u4e8c\u53d4\u79e6\u4e16\u8d35\u7684\u8bdd\uff0c\u628a\u5e02\u7b2c\u4e09\u4eea\u8868\u5382\u7684\u63a5\u73ed\u540d\u989d\u548c\u6551\u547d\u94b1\u5168\u4ea4\u4e86\u51fa\u53bb\u3002\u62d6\u5230\u814a\u6708\u5927\u96ea\u5c01\u95e8\uff0c\u5c0f\u6885\u80ba\u708e\u54b3\u8840\u8fde\u62bc\u91d1\u90fd\u51d1\u4e0d\u51fa\u3002\u4ed6\u534a\u591c\u8dd1\u53bb\u62cd\u4e8c\u53d4\u5bb6\u7684\u95e8\u501f\u94b1\uff0c\u624b\u6307\u5934\u5728\u95e8\u677f\u4e0a\u62cd\u51fa\u4e86\u8840\uff0c\u91cc\u5934\u63d2\u6b7b\u95e8\u6813\u6123\u662f\u6ca1\u62c9\u4eae\u706f\u3002\n\n\u79e6\u957f\u987a\u56de\u5916\u5c4b\u770b\u4e86\u4e00\u773c\u4e94\u6597\u67dc\u62bd\u5c49\u3002\u88c5\u94b1\u7684\u65e7\u94c1\u76ae\u76d2\u8fd8\u6401\u5728\u91cc\u5934\uff0c\u76d2\u5e95\u53ea\u8eba\u7740\u4e00\u5f20\u76b1\u5df4\u5df4\u7684\u4e00\u5757\u94b1\u548c\u4e24\u5f20\u4e24\u6bdb\u6bdb\u7968\u3002\u6ee1\u6253\u6ee1\u7b97\u4e00\u5757\u56db\u6bdb\u94b1\u3002\u4ed6\u62ac\u5934\u5f80\u67dc\u9876\u77a7\u53bb\uff0c\u597d\u5728\u4ed6\u7238\u7559\u4e0b\u7684\u90a3\u53e3\u6728\u5934\u5de5\u5177\u7bb1\u8fd8\u5728\uff0c\u5c0f\u94dc\u9501\u6263\u5f97\u4e25\u5b9e\u3002\n\n\u7a97\u5916\u5934\u5ffd\u7136\u54cd\u8d77\u4e24\u58f0\u5e72\u54b3\uff0c\u4e8c\u53d4\u79e6\u4e16\u8d35\u6572\u4e86\u6572\u7a97\u6237\u73bb\u7483\uff1a\u201c\u957f\u987a\uff0c\u9192\u4e86\u6ca1\u6709\uff1f\u52b3\u8d44\u79d1\u5b5f\u5e72\u4e8b\u521a\u634e\u8bdd\u8fc7\u6765\uff0c\u50ac\u4f60\u4e94\u70b9\u524d\u8d76\u7d27\u53bb\u5382\u91cc\u7b7e\u4e2a\u5b57\u3002\u518d\u62d6\u5230\u6708\u5e95\u5c01\u8d26\uff0c\u4f60\u7238\u7559\u4e0b\u7684\u624b\u7eed\u53ef\u5c31\u4e0d\u597d\u529e\u4e86\u3002\u201d\n\n\u201c\u522b\u4e0b\u5e8a\uff0c\u54e5\u53bb\u8d9f\u5382\u91cc\u62ff\u94b1\uff0c\u534a\u4e2a\u949f\u5934\u5c31\u56de\u3002\u201d\u79e6\u957f\u987a\u5408\u4e0a\u94c1\u76ae\u76d2\u63e3\u8fdb\u515c\u91cc\uff0c\u62ff\u8fc7\u6905\u80cc\u4e0a\u4ed6\u7238\u7559\u4e0b\u7684\u539a\u68c9\u7334\u513f\u642d\u5728\u5c0f\u6885\u88ab\u5b50\u5916\u5934\u3002\n\n\u51fa\u4e86\u5c4b\u95e8\uff0c\u4ed6\u53cd\u624b\u6263\u6b7b\u95e8\u9f3b\u4e0a\u7684\u8001\u94dc\u9501\uff0c\u62fd\u4e86\u4e24\u4e0b\u8bd5\u51c6\u9501\u7262\u4e86\uff0c\u8ddf\u7740\u7a7f\u84dd\u4e2d\u5c71\u88c5\u7684\u4e8c\u53d4\u51fa\u4e86\u5317\u9662\u5341\u516b\u53f7\u5927\u6742\u9662\u3002\u4e09\u4eea\u5382\u4e0d\u8fdc\uff0c\u51fa\u80e1\u540c\u62d0\u4e24\u6761\u8857\u5c31\u5230\u3002\n\n\u8def\u4e0a\u4e8c\u53d4\u80cc\u7740\u624b\u8d70\u5728\u524d\u5934\uff0c\u56de\u8fc7\u534a\u5f20\u8138\u7b11\u9053\uff1a\u201c\u70e7\u9000\u4e86\u5c31\u597d\uff0c\u8fd9\u51e0\u5929\u66ff\u4f60\u7238\u5f20\u7f57\u540e\u4e8b\uff0c\u6211\u548c\u4f60\u4e8c\u5a76\u524d\u524d\u540e\u540e\u53ef\u6ca1\u5c11\u8dd1\u817f\u3002\u201d\n\n\u201c\u4e8c\u53d4\u53d7\u7d2f\u4e86\uff0c\u201d\u79e6\u957f\u987a\u843d\u540e\u534a\u6b65\uff0c\u968f\u53e3\u95ee\u4e86\u4e00\u5634\uff0c\u201c\u5bf9\u4e86\uff0c\u54b1\u5bb6\u6237\u53e3\u672c\u548c\u6211\u7238\u90a3\u679a\u79c1\u7ae0\uff0c\u8fd9\u4f1a\u513f\u8fd8\u5728\u60a8\u515c\u91cc\u63e3\u7740\u5427\uff1f\u201d\n\n\u4e8c\u53d4\u811a\u6b65\u6162\u4e86\u4e00\u4e0b\uff0c\u5e72\u7b11\u9053\uff1a\u201c\u63e3\u7740\u5462\uff0c\u7b49\u53bb\u52b3\u8d44\u79d1\u628a\u5b57\u7b7e\u5b8c\uff0c\u56de\u5934\u4e8c\u53d4\u4e00\u5757\u7ed9\u4f60\u6536\u597d\u3002\u201d\n\n\u53d4\u4f84\u4fe9\u8fdb\u4e86\u5382\u90e8\u4e00\u697c\u52b3\u8d44\u79d1\uff0c\u5c4b\u91cc\u5f00\u7740\u65e5\u5149\u706f\u3002\u5e72\u4e8b\u5b5f\u5fd7\u5bbd\u5750\u5728\u529e\u516c\u684c\u540e\u5934\uff0c\u89c1\u4e24\u4eba\u8fdb\u95e8\uff0c\u70b9\u7740\u684c\u4e0a\u7684\u73bb\u7483\u677f\u8bf4\uff1a\u201c\u6765\u5f97\u6b63\u597d\uff0c\u518d\u665a\u5341\u5206\u949f\u6211\u5c31\u4e0b\u73ed\u9501\u95e8\u4e86\u3002\u957f\u987a\uff0c\u628a\u8fd9\u4e24\u5f20\u5355\u5b50\u7b7e\u4e86\uff0c\u4f60\u7238\u7684\u63a5\u73ed\u624b\u7eed\u548c\u6551\u6d4e\u6b3e\u5c31\u7b97\u529e\u5229\u7d22\u4e86\u3002\u201d\n\n\u4e8c\u53d4\u5728\u65c1\u8fb9\u7684\u957f\u6761\u6905\u4e0a\u5750\u4e0b\uff0c\u6478\u51fa\u534a\u5305\u5927\u524d\u95e8\uff0c\u62bd\u4e86\u4e00\u6839\u9012\u8fc7\u6765\uff1a\u201c\u5feb\u7b7e\u5427\u3002\u8fd9\u51e0\u5929\u4e3a\u4f60\u7238\u7684\u4e8b\uff0c\u4e8c\u53d4\u524d\u524d\u540e\u540e\u817f\u90fd\u8dd1\u7ec6\u4e86\uff0c\u597d\u4e0d\u5bb9\u6613\u624d\u6c42\u5b5f\u5e72\u4e8b\u7ed9\u4f60\u5b89\u6392\u59a5\u5f53\u3002\u201d";
  const rP3 = scanChapterAigcWindows(p3Seg2_06461, {
    genre: "urban-realism",
    exemptTerms: exempt,
    isOpening: false,
  });
  assert.equal(rP3.pass, false);
  const p3Reasons = new Set(rP3.flaggedWindows.flatMap((w) => w.blockingReasons));
  assert.ok(p3Reasons.has("rebirth_synopsis_declaration"));
  assert.ok(p3Reasons.has("stage_preamble_dominance"));

  const p4Seg1_05817 = [g1Seg1_04386, "\u4e94\u6597\u67dc\u4e0a\u8fd8\u6446\u7740\u4ed6\u7238\u79e6\u4e16\u826f\u7684\u9ed1\u6846\u9057\u50cf\uff0c\u5934\u4e03\u624d\u521a\u8fc7\u53bb\u4e09\u5929\u3002\u4ed6\u5728\u5357\u65b9\u4fee\u4e86\u56db\u5341\u5e74\u8868\uff0c\u4e5f\u6ca1\u60f3\u5230\u8fd8\u80fd\u91cd\u6d3b\u56de\u516b\u4e09\u5e74\u6df1\u79cb\u8fd9\u4e2a\u5bb6\u91cc\u3002\u4e0a\u56de\u4ed6\u5c31\u662f\u53d1\u70e7\u7cca\u6d82\u7740\u7b54\u5e94\u4e86\uff0c\u542c\u4fe1\u4e8c\u53d4\u79e6\u4e16\u8d35\u7684\u8bdd\uff0c\u628a\u5e02\u7b2c\u4e09\u4eea\u8868\u5382\u7684\u63a5\u73ed\u540d\u989d\u548c\u6551\u547d\u94b1\u5168\u4ea4\u4e86\u51fa\u53bb\u3002\u62d6\u5230\u814a\u6708\u5927\u96ea\u5c01\u95e8\uff0c\u5c0f\u6885\u80ba\u708e\u54b3\u8840\u8fde\u62bc\u91d1\u90fd\u51d1\u4e0d\u51fa\u3002\u4ed6\u534a\u591c\u8dd1\u53bb\u62cd\u4e8c\u53d4\u5bb6\u7684\u95e8\u501f\u94b1\uff0c\u624b\u6307\u5934\u5728\u95e8\u677f\u4e0a\u62cd\u51fa\u4e86\u8840\uff0c\u91cc\u5934\u63d2\u6b7b\u95e8\u6813\u6123\u662f\u6ca1\u62c9\u4eae\u706f\u3002"].join("\n\n");
  const rP4 = scanChapterAigcWindows(p4Seg1_05817, {
    genre: "urban-realism",
    exemptTerms: exempt,
  });
  assert.equal(rP4.pass, false);
  assert.ok(
    rP4.flaggedWindows.some((w) =>
      w.blockingReasons.includes("rebirth_synopsis_declaration")
    )
  );

  const p5Seg10_09988 = "\u69fd\u5e95\u5e76\u6ca1\u6709\u6697\u683c\u3002\u53ea\u662f\u8d34\u5e95\u7684\u65e7\u7ed2\u5e03\u63a5\u7f1d\uff0c\u8ba9\u4eba\u62ff\u7ec6\u9ed1\u7ebf\u7ed9\u5bc6\u5bc6\u7f1d\u6b7b\u4e86\u4e24\u5bf8\u957f\u3002\u8d77\u5b50\u5c16\u63a2\u8fdb\u53bb\u8f7b\u8f7b\u4e00\u6311\uff0c\u9648\u5e74\u7684\u8106\u7ebf\u556a\u5730\u5d29\u65ad\u4e86\u4e00\u6839\uff0c\u5f39\u5728\u6307\u7532\u4e0a\u3002\u4ed6\u62ff\u954a\u5b50\u987a\u7740\u8c41\u53e3\u4f38\u8fdb\u7ed2\u5e03\u5e95\u4e0b\uff0c\u5939\u51fa\u4e86\u4e00\u5f20\u6298\u5f97\u50cf\u6307\u7532\u76d6\u4e00\u6837\u5927\u7684\u53d1\u9ec4\u8584\u7eb8\u3002\n\n\u53d1\u9ec4\u7684\u8584\u7eb8\u7f3a\u4e86\u534a\u8fb9\uff0c\u662f\u4e00\u5f20\u516b\u4e00\u5e74\u5341\u4e00\u6708\u7684\u65e7\u6c47\u6b3e\u56de\u6267\u3002\u892a\u8272\u7684\u84dd\u58a8\u6c34\u94a2\u7b14\u5b57\u7b7e\u7740\u79e6\u4e16\u826f\u7684\u540d\u5b57\uff0c\u65c1\u8fb9\u76d6\u7740\u534a\u679a\u6a21\u7cca\u7684\u7ca4\u4e1c\u7f57\u6e56\u53e3\u90ae\u6233\u3002\n\n\u201c\u7f57\u6e56\u53e3\uff1f\u201d\u79e6\u957f\u987a\u634f\u7740\u90a3\u534a\u5f20\u6b8b\u7eb8\uff0c\u6307\u5c16\u53d1\u51c9\u3002\n\n\u4ed6\u521a\u628a\u6b8b\u5355\u548c\u534a\u5757\u8868\u76d6\u585e\u8fdb\u8d34\u8eab\u7684\u515c\u91cc\uff0c\u897f\u5899\u4e34\u80e1\u540c\u7684\u9ad8\u6c14\u7a97\u5916\u7a81\u7136\u63a0\u8fc7\u4e24\u9053\u96ea\u767d\u7684\u8f66\u706f\u5149\u3002\u4f4e\u6c89\u7684\u5409\u666e\u8f66\u53d1\u52a8\u673a\u58f0\u7531\u8fdc\u53ca\u8fd1\uff0c\u5728\u5317\u9662\u5341\u516b\u53f7\u5927\u6742\u9662\u95e8\u5916\u7a33\u7a33\u505c\u6b7b\u4e86\u3002";
  const rP5 = scanChapterAigcWindows(p5Seg10_09988, {
    genre: "urban-realism",
    exemptTerms: exempt,
    isOpening: false,
  });
  assert.equal(rP5.pass, false);
  const p5Reasons = new Set(rP5.flaggedWindows.flatMap((w) => w.blockingReasons));
  assert.ok(p5Reasons.has("split_contrast_rhetoric"));
  assert.ok(p5Reasons.has("solo_clue_mutter"));
  assert.ok(p5Reasons.has("cinematic_trailer_framing"));

  // 4) 干扰豁免边界：普通惊悚动作噩梦（无家产/名额失陷预知梗概）不误触发 rebirth_synopsis_declaration
  const actionNightmare = "\u4ed6\u521a\u4ece\u521a\u624d\u90a3\u573a\u5669\u68a6\u91cc\u60ca\u9192\uff0c\u68a6\u91cc\u9ed1\u5f71\u649e\u788e\u6728\u7a97\u4e3e\u5200\u6251\u5411\u5e8a\u6cbf\u3002";
  assert.equal(scanTropeAwakeningSynopsis(actionNightmare).detected, false);

  // 5) 反例必绿 100% CLEAN（stride=1 全相位穷举）：全部 9 段朱雀实测真绿原文 + 拼接后的新第 1 章前 1300 字
  const verifiedGreenCorpus = [
    ["16:06 Seg 1 [0.4386]", g1Seg1_04386, true],
    ["13:36 Seg 2 [0.3726]", g2Seg2_03726, false],
    ["12/7 Seg 2 [0.4487]", g3Seg2_04487, false],
    ["16:06 Seg 3 [0.3549]", g4Seg3_03549, false],
    ["12/7 Seg 4 [0.1549]", g5Seg4_01549, false],
    ["14:01 Seg 2 [0.2599]", g6Seg2_02599, false],
    ["14:01 Seg 4 [0.4963]", g7Seg4_04963, false],
    ["14:01 Seg 6 [0.4614]", g8Seg6_04614, false],
    ["14:01 Seg 8 [0.4570]", g9Seg8_04570, false],
    ["New Ch1 first 1300 chars", newCh1Opening1300, true],
  ];
  for (const [label, prose, isOpening] of verifiedGreenCorpus) {
    const rep = scanChapterAigcWindows(prose, {
      genre: "urban-realism",
      exemptTerms: exempt,
      stride: 1,
      isOpening,
    });
    assert.equal(
      rep.pass,
      true,
      `Verified green segment ${label} falsely flagged: ${JSON.stringify(rep.flaggedWindows)}`
    );
    assert.equal(rep.verdict, "CLEAN");
    assert.equal(rep.staticRetrospectLumps.length, 0);
  }

  // 6) 全部 19 个内置人类节奏锚点（9 个题材主样本 + 10 个 sceneModes 样本）全相位 100% CLEAN
  const anchorsCfg = loadCadenceAnchorsConfig();
  const anchorSamples = [];
  for (const [gid, gObj] of Object.entries(anchorsCfg.genres || {})) {
    if (typeof gObj.sample === "string" && gObj.sample.length > 80) {
      anchorSamples.push([gid, gObj.sample, gid]);
    }
  }
  for (const [sid, sObj] of Object.entries(anchorsCfg.subgenres || {})) {
    if (typeof sObj.sample === "string" && sObj.sample.length > 80) {
      anchorSamples.push([`sub:${sid}`, sObj.sample, sObj.parentGenre || "general-clean"]);
    }
  }
  for (const [mid, mObj] of Object.entries(anchorsCfg.sceneModes || {})) {
    const sampleStr = mObj.sample || mObj.anchorText;
    if (typeof sampleStr === "string" && sampleStr.length > 80) {
      anchorSamples.push([`mode:${mid}`, sampleStr, mObj.genre || "general-clean"]);
    }
  }
  assert.equal(anchorSamples.length, 19);
  for (const [aid, sampleText, genreOverride] of anchorSamples) {
    const rep = scanChapterAigcWindows(sampleText, {
      genre: genreOverride || aid,
      stride: 1,
    });
    assert.equal(
      rep.pass,
      true,
      `Built-in anchor ${aid} falsely flagged: ${JSON.stringify(rep.flaggedWindows)}`
    );
    assert.equal(rep.staticRetrospectLumps.length, 0);
  }

  // 7) 端到端校验 STATIC_RETROSPECT_LUMP 配置键对齐与 auditor 行号闭区间发射
  const sevCfg = loadSeverityConfig();
  const msgCfg = loadMessagesConfig();
  assert.equal(sevCfg.byCode.get("STATIC_RETROSPECT_LUMP"), "warning");
  assert.ok(msgCfg.locales.zh.violationLabels.STATIC_RETROSPECT_LUMP);
  assert.ok(msgCfg.locales.zh.remedies.STATIC_RETROSPECT_LUMP);
  assert.ok(msgCfg.locales.en.violationLabels.STATIC_RETROSPECT_LUMP);
  assert.ok(msgCfg.locales.en.remedies.STATIC_RETROSPECT_LUMP);
  const p1Audit = auditChapterText(p1Text1822, {
    genre: "urban-realism",
    skipLengthGate: true,
    aigcGuard: true,
  });
  const p1Codes = new Set(p1Audit.violations.map((v) => v.code));
  assert.ok(p1Codes.has("STATIC_RETROSPECT_LUMP"));
  assert.ok(p1Codes.has("REBIRTH_SYNOPSIS_DECLARATION"));
});
