// v2.1.0 离线 280 字滑窗 AIGC 结构卫士、新增标点/叙事规则、MCP 第 10 工具与代码零汉字字面量回归测试
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  classifyParagraphCadence,
  computeCadenceEntropy,
  measureCompoundBricks,
  scanChapterAigcWindows,
  checkFilesAigcRisk,
  formatAigcCheckMarkdown,
  evaluateSigningReadiness,
  evaluateMultiChapterSigning,
  checkSigningFiles,
  formatSigningMarkdown,
  validateEvidenceReview,
  auditChapterText,
  MCP_TOOLS,
  MCP_PROMPTS,
  handleMcpMessage,
} from "../src/index.mjs";
import { buildEditorDiagnostics } from "../editors/vscode-inkbone/diagnostics-core.mjs";

const currentFile = fileURLToPath(import.meta.url);
const rootDir = path.resolve(path.dirname(currentFile), "..");
const samplesPath = path.resolve(rootDir, "benchmarks/zhuque-calibration/samples.json");
const calibrationSamples = JSON.parse(fs.readFileSync(samplesPath, "utf8"));

// 剥离 JS 源码中的块注释与行注释（兼容正则字面量内的引号或反引号）
function stripJsComments(source) {
  const withoutBlock = String(source || "").replace(/\/\*[\s\S]*?\*\//gu, (m) =>
    m.replace(/[^\r\n]/gu, " ")
  );
  return withoutBlock
    .split(/\r?\n/u)
    .map((line) => line.replace(/(^|[^:\\])\/\/.*$/u, "$1"))
    .join("\n");
}

// 递归收集指定目录下的全部 .mjs 文件
function listMjsFiles(dirPath) {
  const results = [];
  if (!fs.existsSync(dirPath)) return results;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...listMjsFiles(full));
    } else if (entry.name.endsWith(".mjs")) {
      results.push(full);
    }
  }
  return results;
}

test("codebase hygiene: zero literal Han characters in .mjs code outside comments", () => {
  const dirs = ["src", "bin", "tests"].map((d) => path.resolve(rootDir, d));
  const files = dirs.flatMap(listMjsFiles);
  assert.ok(files.length >= 25, "should scan all .mjs files");
  const hanRe = /\p{Script=Han}/u;

  for (const fp of files) {
    const raw = fs.readFileSync(fp, "utf8");
    const stripped = stripJsComments(raw);
    const lines = stripped.split(/\r?\n/u);
    lines.forEach((line, idx) => {
      assert.equal(
        hanRe.test(line),
        false,
        `Unexpected literal Han character in ${path.relative(rootDir, fp)}:L${idx + 1}: ${line}`
      );
    });
  }
});

test("paragraph cadence classifier distinguishes N, Q, A, S and multi-colon M", () => {
  // 纯叙述段 N
  assert.equal(classifyParagraphCadence("\u96e8\u6c34\u987a\u7740\u5c4b\u6a90\u5f80\u4e0b\u6ef4\u3002"), "N");
  // 首引号单轮段 Q
  assert.equal(classifyParagraphCadence("\u201c\u5148\u522b\u52a8\u90a3\u53ea\u7bb1\u5b50\u3002\u201d"), "Q");
  // 动作冒号段 A
  assert.equal(
    classifyParagraphCadence("\u6797\u5ddd\u653e\u4e0b\u8336\u676f\uff1a\u201c\u660e\u65e9\u516b\u70b9\u89c1\u3002\u201d"),
    "A"
  );
  // 居中提示语夹心段 S（中间无冒号）
  assert.equal(
    classifyParagraphCadence(
      "\u201c\u4e0d\u6025\uff0c\u201d\u6797\u5ddd\u6263\u4e0a\u8d26\u672c\uff0c\u201c\u7b49\u96e8\u505c\u4e86\u518d\u7b97\u3002\u201d"
    ),
    "S"
  );
  // 多轮冒号复合段 M（中间含冒号，不应误判为夹心段 S）
  assert.equal(
    classifyParagraphCadence(
      "\u6797\u5ddd\u95ee\uff1a\u201c\u51e0\u70b9\u8d70\uff1f\u201d\u5468\u5efa\u56fd\u62ac\u5934\u9053\uff1a\u201c\u73b0\u5728\u5c31\u8d70\u3002\u201d"
    ),
    "M"
  );

  const lowEnt = computeCadenceEntropy(["S", "S", "S", "S", "S", "S"]);
  const highEnt = computeCadenceEntropy(["A", "N", "Q", "S", "A", "N"]);
  assert.equal(lowEnt, 0);
  assert.ok(highEnt > 1.25);
});

test("compound brick detector respects exemptTerms", () => {
  // 连续 7 个实词汉字组成的硬拼名词串
  const phrase = "\u6697\u7ea2\u6a1f\u6728\u65e7\u5323\u7bb1";
  const withoutExempt = measureCompoundBricks(phrase, []);
  assert.equal(withoutExempt.bricks, 1);
  const withExempt = measureCompoundBricks(phrase, [phrase]);
  assert.equal(withExempt.bricks, 0);
});

test("zhuque calibration pairs separate green vs yellow windows and trigger v2.1 rules", () => {
  assert.ok(calibrationSamples.pairs.length >= 3);

  for (const pair of calibrationSamples.pairs) {
    const greenScan = scanChapterAigcWindows(pair.green.text, { threshold: 0.5 });
    assert.equal(
      greenScan.pass,
      true,
      `${pair.id} green window should pass (<0.50), got ${greenScan.maxWindowRisk}`
    );
    assert.ok(greenScan.maxWindowRisk <= pair.green.expectedMaxRiskMax);

    const greenAudit = auditChapterText(pair.green.text, {
      genre: pair.genre,
      skipLengthGate: true,
      aigcGuard: true,
    });
    assert.equal(greenAudit.summary.error, 0);
    assert.equal(
      greenAudit.summary.warning,
      0,
      `${pair.id} green prose should trigger 0 warnings under --aigc-guard, got: ${JSON.stringify(greenAudit.violations.filter((v) => v.severity === "warning"))}`
    );

    const yellowScan = scanChapterAigcWindows(pair.yellow.text, { threshold: 0.5 });
    assert.ok(
      yellowScan.maxWindowRisk >= pair.yellow.expectedMaxRiskMin,
      `${pair.id} yellow window risk ${yellowScan.maxWindowRisk} should be >= ${pair.yellow.expectedMaxRiskMin}`
    );
    for (const reason of pair.yellow.expectedReasons || []) {
      const allReasons = yellowScan.windows.flatMap((w) => w.reasons);
      assert.ok(
        allReasons.includes(reason),
        `${pair.id} yellow window should include reason ${reason}, got ${allReasons.join(",")}`
      );
    }

    const yellowAudit = auditChapterText(pair.yellow.text, {
      genre: pair.genre,
      skipLengthGate: true,
      aigcGuard: true,
    });
    assert.ok(
      yellowAudit.summary.warning >= 1,
      `${pair.id} yellow prose must trigger >=1 warning`
    );

    if (pair.yellow.expectedRuleIds) {
      const hitRuleIds = new Set(
        yellowAudit.surgeryTargets.flatMap((t) => t.issues.map((i) => i.tag))
      );
      for (const expectedId of pair.yellow.expectedRuleIds) {
        assert.ok(
          hitRuleIds.has(expectedId),
          `${pair.id} expected rule tag ${expectedId} in surgeryTargets, got ${Array.from(hitRuleIds).join(",")}`
        );
      }
    }
  }
});

test("default audit keeps cadence telemetry as info while --aigc-guard escalates to warning", () => {
  const sssPair = calibrationSamples.pairs[0];
  const defaultAudit = auditChapterText(sssPair.yellow.text, {
    genre: sssPair.genre,
    skipLengthGate: true,
  });
  assert.equal(defaultAudit.summary.warning, 0);
  const monotonyInfo = defaultAudit.violations.find(
    (v) => v.code === "CADENCE_TEMPLATE_MONOTONY"
  );
  assert.ok(monotonyInfo);
  assert.equal(monotonyInfo.severity, "info");
  assert.equal(typeof defaultAudit.metrics.cadenceEntropy, "number");

  const guardedAudit = auditChapterText(sssPair.yellow.text, {
    genre: sssPair.genre,
    skipLengthGate: true,
    aigcGuard: true,
  });
  assert.ok(guardedAudit.summary.warning >= 2);
  assert.ok(guardedAudit.violations.some((v) => v.code === "AIGC_WINDOW_RISK"));
});

test("MCP server exposes 20 tools and 11 prompts including cards, prefs, draft-settle, council, green-lock, signing, ear-review, rename, rewrite-guard & seal-volume on v3.1.0", () => {
  assert.equal(MCP_TOOLS.length, 20);
  assert.equal(MCP_PROMPTS.length, 11);
  assert.ok(MCP_TOOLS.some((t) => t.name === "inkbone_aigc_check"));
  assert.ok(MCP_TOOLS.some((t) => t.name === "inkbone_signing_check"));
  assert.ok(MCP_TOOLS.some((t) => t.name === "inkbone_rename"));
  assert.ok(MCP_TOOLS.some((t) => t.name === "inkbone_verify_rewrite"));
  assert.ok(MCP_TOOLS.some((t) => t.name === "inkbone_seal_volume"));
  assert.ok(MCP_TOOLS.some((t) => t.name === "inkbone_council_pack"));
  assert.ok(MCP_TOOLS.some((t) => t.name === "inkbone_council_merge"));
  assert.ok(MCP_TOOLS.some((t) => t.name === "inkbone_lock_green"));
  assert.ok(MCP_TOOLS.some((t) => t.name === "inkbone_draft_settle"));
  assert.ok(MCP_TOOLS.some((t) => t.name === "inkbone_cards"));
  assert.ok(MCP_TOOLS.some((t) => t.name === "inkbone_prefs"));
  assert.ok(MCP_PROMPTS.some((p) => p.name === "inkbone/signing-editor"));
  assert.ok(MCP_PROMPTS.some((p) => p.name === "inkbone/human-ear-reviewer"));
  assert.ok(MCP_PROMPTS.some((p) => p.name === "inkbone/reader-council"));

  const initReply = handleMcpMessage({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: { protocolVersion: "2024-11-05" },
  });
  assert.equal(initReply.result.serverInfo.version, "3.1.0");

  const sssPair = calibrationSamples.pairs[0];
  const callReply = handleMcpMessage({
    jsonrpc: "2.0",
    id: 2,
    method: "tools/call",
    params: {
      name: "inkbone_aigc_check",
      arguments: {
        text: sssPair.yellow.text,
        format: "md",
      },
    },
  });
  assert.equal(callReply.result.structuredContent.pass, false);
  assert.equal(callReply.result.structuredContent.verdict, "ALARM");
  assert.equal(callReply.result.structuredContent.deterministicMode, true);
  assert.match(
    callReply.result.content[0].text,
    /Deterministic Structural Cadence & SOP Guard/
  );

  const signReply = handleMcpMessage({
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: {
      name: "inkbone_signing_check",
      arguments: {
        text: calibrationSamples.signingSamples.rejectedMundaneChapter,
        blurbText: calibrationSamples.signingSamples.blurb,
        format: "md",
      },
    },
  });
  assert.equal(signReply.result.structuredContent.pass, false);
  assert.match(signReply.result.content[0].text, /HIGH REJECTION RISK/);
});

test("CLI version and aigc-check command work end-to-end", () => {
  const cliPath = path.resolve(rootDir, "bin/inkbone.mjs");
  const verOut = execFileSync(process.execPath, [cliPath, "--version"], {
    encoding: "utf8",
  }).trim();
  assert.equal(verOut, "inkbone 3.1.0");

  const evalSeedDir = path.resolve(rootDir, "benchmarks/eval-set");
  if (fs.existsSync(evalSeedDir)) {
    const batch = checkFilesAigcRisk([samplesPath.replace("samples.json", "")]);
    assert.equal(batch.filesScanned, 0);
    const md = formatAigcCheckMarkdown(batch);
    assert.match(md, /Scanned/);
  }
});

test("commercial signing guard flags mundane/spoiled/flat openings and passes high-stakes buyout openings", () => {
  const s = calibrationSamples.signingSamples;

  const badEval = evaluateSigningReadiness(s.rejectedMundaneChapter, {
    blurbText: s.blurb,
  });
  assert.equal(badEval.pass, false);
  assert.equal(badEval.grade, "C");
  const badCodes = new Set(badEval.issues.map((i) => i.code));
  assert.ok(badCodes.has("SIGNING_SLOW_COLD_OPEN"));
  assert.ok(badCodes.has("SIGNING_MUNDANE_OPENING"));
  assert.ok(badCodes.has("SIGNING_PREMATURE_WALKTHROUGH"));
  assert.ok(badCodes.has("SIGNING_FLAT_EMOTIONAL_PULSE"));
  assert.ok(badCodes.has("SIGNING_HOOK_BAIT_SWITCH"));

  // 验证 --golden-three 也能拦住虽有引号对白但零冲突信号的家长里短开局
  const goldenMundane = auditChapterText(s.rejectedMundaneChapter, {
    skipLengthGate: true,
    goldenThree: true,
    signingGuard: true,
    blurbText: s.blurb,
  });
  assert.ok(
    goldenMundane.violations.some((v) => v.code === "GOLDEN_OPENING_SLOW_START")
  );
  assert.ok(
    goldenMundane.violations.some((v) => v.code === "SIGNING_PREMATURE_WALKTHROUGH")
  );

  const goodEval = evaluateSigningReadiness(s.buyoutReadyChapter, {
    blurbText: s.blurb,
  });
  assert.equal(goodEval.pass, true, `expected buyout chapter to pass, got: ${JSON.stringify(goodEval)}`);
  assert.ok(goodEval.score >= 88);
  assert.equal(goodEval.grade, "S");

  const multiGood = evaluateMultiChapterSigning(
    [{ name: "ch01.md", text: s.buyoutReadyChapter }],
    { blurbText: s.blurb }
  );
  assert.equal(multiGood.pass, true);
  assert.match(formatSigningMarkdown(multiGood), /READY FOR SUBMISSION/);
});

test("evidence validator accepts 08-signing-editor categories with verbatim quotes", () => {
  const s = calibrationSamples.signingSamples;
  const check = validateEvidenceReview(s.rejectedMundaneChapter, s.validSigningReview);
  assert.equal(check.valid, true, JSON.stringify(check));
});

test("aigc window guard catches melodrama intensifier stacks and standalone system brackets", () => {
  // 模拟朱雀 0.88-0.99 红标动作章特征：连续纯叙述墙 + 高频用力过猛副词堆叠 + 独立【……】系统提示框
  const melodramaSample = [
    "\u9648\u70ec\u731b\u5730\u7741\u5f00\u53cc\u773c\uff0c\u5341\u6307\u6b7b\u6b7b\u62a0\u8fdb\u94c1\u680f\uff0c\u6307\u7532\u5f53\u573a\u5d29\u88c2\uff0c\u786c\u751f\u751f\u6491\u8d77\u8eab\u8eaf\u3002",
    "\u4e0b\u4e00\u79d2\uff0c\u9632\u5f39\u94c1\u7f51\u8f70\u7136\u5d29\u88c2\uff0c\u6076\u72ac\u72e0\u72e0\u6251\u4e0a\uff0c\u5239\u90a3\u95f4\u53d1\u51fa\u51c4\u5389\u5486\u54ee\u3002",
    "\u3010\u52ab\u5bff\u7194\u7089\u5df2\u5f00\u542f\uff01\u5f53\u524d\u547d\u706b\u4ec5\u5269\u4e8c\u65e5\uff01\u3011",
    "\u3010\u6d88\u8017\u5341\u5e74\u5996\u5bff\uff0c\u5200\u6cd5\u664b\u5347\u7834\u9650\u6781\u5883\uff01\u3011",
    "\u540c\u4e00\u77ac\u95f4\uff0c\u4ed6\u773c\u5e95\u51f6\u5149\u66b4\u6da8\uff0c\u53f3\u624b\u608d\u7136\u66b4\u8d77\uff0c\u72c2\u66b4\u5200\u52bf\u9aa4\u7136\u65a9\u843d\u3002",
    "\u5bf9\u624b\u60ca\u9a87\u7684\u543c\u58f0\u621b\u7136\u800c\u6b62\uff0c\u80f8\u9aa8\u77ac\u95f4\u5bf8\u65ad\uff0c\u8eab\u8eaf\u8f70\u7136\u7838\u8fdb\u94c1\u58c1\u3002",
  ].join("\n\n");

  const scan = scanChapterAigcWindows(melodramaSample, {
    threshold: 0.5,
    minWindowHan: 120,
  });
  assert.equal(scan.pass, false);
  assert.ok(scan.maxWindowRisk >= 0.75, `expected >=0.75, got ${scan.maxWindowRisk}`);
  const reasons = new Set(scan.windows.flatMap((w) => w.reasons));
  assert.ok(reasons.has("melodrama_intensifier_stack"));
  assert.ok(reasons.has("system_bracket_spam"));
  assert.ok(reasons.has("narration_wall"));
});

test("evidence validator accepts 09-human-ear-reviewer semantic De-AI categories with verbatim quotes", () => {
  // 验证全部 5 类语义去 AI 腔标签通过原文举证核验，且捏造引文被拦截
  const chapter = [
    "\u201c\u51af\u79d1\u957f\uff0c\u5bfb\u5e38\u6210\u5e74\u4eba\u6c14\u8840\u5341\u4e2a\u523b\u5ea6\uff0c\u4e5d\u5341\u523b\u5ea6\u4fdd\u9001\u5185\u57ce\u3002\u201d",
    "\u7532\u6487\u5634\uff1a\u201c\u597d\u3002\u201d\n\n\u4e59\u6311\u7709\uff1a\u201c\u884c\u3002\u201d",
    "\u53cd\u6d3e\u7ad9\u5728\u539f\u5730\u51b7\u7b11\u7b49\u5f85\u4e3b\u89d2\u7834\u9650\u3002",
    "\u2026\u2026\u4e0b\u4e00\u5e55\u5df2\u5728\u767e\u91cc\u5916\u3002",
    "\u4ed6\u63e1\u4f4f\u51b0\u51c9\u575a\u786c\u6cdb\u7740\u5e7d\u6697\u91d1\u5c5e\u51b7\u5149\u7684\u95e8\u628a\u624b\u3002",
  ].join("\n\n");

  const validPayload = {
    items: [
      {
        category: "ai_as_you_know_dialogue",
        quote: "\u5bfb\u5e38\u6210\u5e74\u4eba\u6c14\u8840\u5341\u4e2a\u523b\u5ea6\uff0c\u4e5d\u5341\u523b\u5ea6\u4fdd\u9001\u5185\u57ce",
        description: "known insiders reciting world rules in spoken dialogue",
        severity: "warning",
      },
      {
        category: "ai_stage_gesture_pingpong",
        quote: "\u7532\u6487\u5634\uff1a\u201c\u597d\u3002\u201d",
        description: "back-to-back stage micro-gesture turns",
        severity: "warning",
      },
      {
        category: "ai_turn_based_npc",
        quote: "\u53cd\u6d3e\u7ad9\u5728\u539f\u5730\u51b7\u7b11\u7b49\u5f85\u4e3b\u89d2\u7834\u9650",
        description: "antagonist waiting passively like turn-based mob",
        severity: "warning",
      },
      {
        category: "ai_scene_teleport_seam",
        quote: "\u2026\u2026\u4e0b\u4e00\u5e55\u5df2\u5728\u767e\u91cc\u5916",
        description: "abrupt ellipsis scene jump",
        severity: "warning",
      },
      {
        category: "ai_redundant_modifier_padding",
        quote: "\u51b0\u51c9\u575a\u786c\u6cdb\u7740\u5e7d\u6697\u91d1\u5c5e\u51b7\u5149\u7684\u95e8\u628a\u624b",
        description: "redundant pre-nominal modifier padding with zero stakes gain",
        severity: "warning",
      },
    ],
    summary: "caught all 5 semantic AI habits",
  };

  const res = validateEvidenceReview(chapter, validPayload);
  assert.equal(res.valid, true, JSON.stringify(res));
  assert.ok(Array.isArray(scanChapterAigcWindows(chapter).mergedSegments));
});

test("blurb contract fails closed across signing-check, CLI audit/rewrite-prompt, and MCP inkbone_audit", () => {
  const s = calibrationSamples.signingSamples;
  const cliPath = path.resolve(rootDir, "bin/inkbone.mjs");
  const missingBlurb = path.resolve(rootDir, "tmp/__nonexistent_blurb_v22__.md");

  // 1. checkSigningFiles 显式传入不存在的 blurbPath 时必须抛错，禁止静默退化为空字符串
  assert.throws(
    () => checkSigningFiles([samplesPath], { blurbPath: missingBlurb }),
    /Blurb file not found/
  );

  // 2. CLI audit 与 rewrite-prompt 显式传入不存在的 --blurb 时必须以非零状态码退出
  const tmpChap = path.resolve(rootDir, "tmp/__v22_signing_tmp__.md");
  fs.mkdirSync(path.dirname(tmpChap), { recursive: true });
  fs.writeFileSync(tmpChap, s.rejectedMundaneChapter, "utf8");
  try {
    assert.throws(
      () =>
        execFileSync(
          process.execPath,
          [cliPath, "audit", tmpChap, "--signing-guard", "--blurb", missingBlurb, "--no-project", "--no-ledger", "--skip-length"],
          { encoding: "utf8", stdio: "pipe" }
        ),
      /Blurb file not found/
    );
    assert.throws(
      () =>
        execFileSync(
          process.execPath,
          [cliPath, "rewrite-prompt", tmpChap, "--signing-guard", "--blurb", missingBlurb, "--no-project", "--no-ledger", "--skip-length"],
          { encoding: "utf8", stdio: "pipe" }
        ),
      /Blurb file not found/
    );
  } finally {
    fs.rmSync(tmpChap, { force: true });
  }

  // 3. MCP inkbone_audit 透传 blurbText 触发 SIGNING_HOOK_BAIT_SWITCH，且缺失 blurbPath 时返回 isError
  const mcpOk = handleMcpMessage({
    jsonrpc: "2.0",
    id: 40,
    method: "tools/call",
    params: {
      name: "inkbone_audit",
      arguments: {
        text: s.rejectedMundaneChapter,
        signingGuard: true,
        blurbText: s.blurb,
        skipLength: true,
        format: "json",
      },
    },
  });
  assert.ok(
    mcpOk.result.structuredContent.violations.some(
      (v) => v.code === "SIGNING_HOOK_BAIT_SWITCH"
    )
  );

  const mcpMissing = handleMcpMessage({
    jsonrpc: "2.0",
    id: 41,
    method: "tools/call",
    params: {
      name: "inkbone_audit",
      arguments: {
        text: s.rejectedMundaneChapter,
        signingGuard: true,
        blurbPath: missingBlurb,
        skipLength: true,
      },
    },
  });
  assert.equal(mcpMissing.result.isError, true);
  assert.match(mcpMissing.result.content[0].text, /Blurb file not found/);
});

test("VS Code extension v2.3.0 manifest and buildEditorDiagnostics honor explicit signing/aigc/subgenre guards and customGates", () => {
  const s = calibrationSamples.signingSamples;
  const vsPkg = JSON.parse(
    fs.readFileSync(path.resolve(rootDir, "editors/vscode-inkbone/package.json"), "utf8")
  );
  assert.equal(vsPkg.version, "3.1.0");
  const props = vsPkg.contributes.configuration.properties;
  assert.equal(props["inkbone.subgenre"].type, "string");
  assert.equal(props["inkbone.goldenThree"].type, "boolean");
  assert.equal(props["inkbone.signingGuard"].type, "boolean");
  assert.equal(props["inkbone.aigcGuard"].type, "boolean");

  // 显式开启 signingGuard + blurbText 时生成行内诊断条目
  const explicitDiag = buildEditorDiagnostics(s.rejectedMundaneChapter, {
    signingGuard: true,
    blurbText: s.blurb,
    skipLengthGate: true,
  });
  const codes = new Set(explicitDiag.diagnostics.map((d) => d.code));
  assert.ok(codes.has("signing_hook_bait_switch"));
  assert.ok(codes.has("signing_slow_cold_open"));

  // 编辑器开关默认 false 时，不得覆盖项目 novel.json 中已开启的 customGates.signingGuard
  const inheritedDiag = buildEditorDiagnostics(s.rejectedMundaneChapter, {
    signingGuard: false,
    project: {
      genre: "scifi-wasteland",
      customGates: { signingGuard: true },
      rules: null,
    },
    skipLengthGate: true,
  });
  assert.ok(
    inheritedDiag.diagnostics.some((d) => d.code === "signing_slow_cold_open")
  );
});

test("Playground wires blurbInput + localStorage read/write parity and preserves state across interference paths", async () => {
  const s = calibrationSamples.signingSamples;
  const html = fs.readFileSync(path.resolve(rootDir, "docs/index.html"), "utf8");
  assert.match(html, /id="blurbInput"/);
  assert.match(html, /id="signingGuardCheck"/);

  // 构造轻量无依赖 DOM 与 localStorage 桩，端到端执行 docs/app.mjs 的真实状态流转
  const storageMap = new Map();
  const mockLocalStorage = {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: (k) => storageMap.delete(k),
  };
  const makeEl = (tag = "div") => ({
    tagName: tag,
    value: "",
    checked: false,
    textContent: "",
    className: "",
    title: "",
    dataset: {},
    style: {},
    children: [],
    classList: {
      add() {},
      remove() {},
      toggle() {},
    },
    appendChild(child) {
      this.children.push(child);
      return child;
    },
    replaceChildren() {
      this.children = [];
    },
    addEventListener() {},
    querySelectorAll() {
      return [];
    },
  });
  const elements = new Map();
  const getEl = (id) => {
    if (!elements.has(id)) elements.set(id, makeEl());
    return elements.get(id);
  };

  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;

  try {
    // 先在无全局 document 环境下导入模块以避免触发浏览器端异步 init()，再挂载 DOM 桩
    const app = await import("../docs/app.mjs");
    globalThis.localStorage = mockLocalStorage;
    globalThis.window = { localStorage: mockLocalStorage, setTimeout, clearTimeout };
    globalThis.document = {
      getElementById: getEl,
      createElement: (tag) => makeEl(tag),
      createTextNode: (txt) => ({ textContent: txt }),
    };
    const {
      compileGenresConfig,
      compileLinguisticsConfig,
      compileSeverityConfig,
      compileTraditionalConfig,
    } = await import("../docs/vendor/core/config-compiler.mjs");

    app.state.lingConfig = compileLinguisticsConfig(
      JSON.parse(fs.readFileSync(path.resolve(rootDir, "docs/vendor/configs/zh-linguistics.json"), "utf8"))
    );
    app.state.genresConfig = compileGenresConfig(
      JSON.parse(fs.readFileSync(path.resolve(rootDir, "docs/vendor/configs/genres.json"), "utf8"))
    );
    app.state.presetsConfig = JSON.parse(
      fs.readFileSync(path.resolve(rootDir, "docs/vendor/configs/presets.json"), "utf8")
    );
    app.state.severityConfig = compileSeverityConfig(
      JSON.parse(fs.readFileSync(path.resolve(rootDir, "docs/vendor/configs/severity.json"), "utf8"))
    );
    app.state.messagesConfig = JSON.parse(
      fs.readFileSync(path.resolve(rootDir, "docs/vendor/configs/messages.json"), "utf8")
    );
    app.state.traditionalConfig = compileTraditionalConfig(
      JSON.parse(fs.readFileSync(path.resolve(rootDir, "docs/vendor/configs/zh-traditional.json"), "utf8"))
    );
    app.state.samples = JSON.parse(
      fs.readFileSync(path.resolve(rootDir, "docs/samples.json"), "utf8")
    );

    // 步骤 1：触发状态 —— 填入带星号格式脏数据的正文 + 简介 + 开启 signingGuard
    getEl("genreSelect").value = "scifi-wasteland";
    getEl("variantSelect").value = "auto";
    getEl("skipLengthCheck").checked = true;
    getEl("signingGuardCheck").checked = true;
    getEl("blurbInput").value = s.blurb;
    getEl("chapterInput").value = `**dirty**\n\n${s.rejectedMundaneChapter}`;
    app.saveDraftToLocal();
    app.runAudit();

    assert.ok(
      app.state.lastAuditResult.violations.some((v) => v.code === "SIGNING_HOOK_BAIT_SWITCH"),
      "Playground runAudit should pass blurbInput and surface SIGNING_HOOK_BAIT_SWITCH"
    );
    const loaded = app.loadDraftFromLocal();
    assert.ok(loaded);
    assert.equal(loaded.blurb, s.blurb);
    assert.equal(loaded.signingGuard, true);

    // 步骤 2：中间干扰操作 —— 执行一键格式清理 runNormalize()，断言简介与签约开关未丢失且告警持续保留
    app.runNormalize();
    assert.equal(getEl("blurbInput").value, s.blurb);
    assert.equal(getEl("signingGuardCheck").checked, true);
    assert.doesNotMatch(getEl("chapterInput").value, /\*\*dirty\*\*/);
    assert.ok(
      app.state.lastAuditResult.violations.some((v) => v.code === "SIGNING_HOOK_BAIT_SWITCH"),
      "Interference action (normalize) must preserve blurbInput and SIGNING_HOOK_BAIT_SWITCH alarm"
    );
    assert.equal(app.loadDraftFromLocal().blurb, s.blurb);

    // 步骤 3：真正解决/重置动作 —— 用户点击切换预置样例，断言清空旧书简介与本地草稿存档
    app.applyAuditPreset(app.state.samples.auditPresets[0], true);
    assert.equal(getEl("blurbInput").value, "");
    assert.equal(app.loadDraftFromLocal(), null);
  } finally {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
    if (prevWin === undefined) delete globalThis.window;
    else globalThis.window = prevWin;
    delete globalThis.localStorage;
  }
});
