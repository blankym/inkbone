// 局部改稿差分守卫文件系统封装与 Markdown 报告渲染器（零汉字字面量）
import fs from "node:fs";
import path from "node:path";
import { findProjectConfig, loadProjectConfig } from "./config-loader.mjs";
import { parseChapterNumberAndTitle } from "./importer.mjs";
import {
  parseTargetLinesSpec,
  formatLineRangesSpec,
  extractRewriteParagraphs,
  checkLockedLinePreservation,
  verifyTargetedRewrite,
} from "./core/rewrite-guard.mjs";

export {
  parseTargetLinesSpec,
  formatLineRangesSpec,
  extractRewriteParagraphs,
  checkLockedLinePreservation,
  verifyTargetedRewrite,
};

// 读取改前稿、改后稿及可选的审计报告/台账文件，执行防误删与防越界核验
export function verifyRewriteFiles(beforePath, afterPath, options = {}) {
  const absBefore = path.resolve(beforePath);
  const absAfter = path.resolve(afterPath);
  if (!fs.existsSync(absBefore)) {
    throw new Error(`Original chapter file not found: ${absBefore}`);
  }
  if (!fs.existsSync(absAfter)) {
    throw new Error(`Rewritten chapter file not found: ${absAfter}`);
  }

  const beforeText = fs.readFileSync(absBefore, "utf8");
  const afterText = fs.readFileSync(absAfter, "utf8");

  let ledger = options.ledger || null;
  if (!ledger && !options.noLedger) {
    if (typeof options.ledgerPath === "string" && options.ledgerPath.trim()) {
      const absLedger = path.resolve(options.ledgerPath);
      if (!fs.existsSync(absLedger)) {
        throw new Error(`Ledger file not found: ${absLedger}`);
      }
      ledger = JSON.parse(fs.readFileSync(absLedger, "utf8"));
    } else if (!options.noProject) {
      const cfgPath = findProjectConfig(path.dirname(absAfter));
      const project = cfgPath ? loadProjectConfig(cfgPath) : null;
      if (project?.ledgerFile && fs.existsSync(project.ledgerFile)) {
        ledger = JSON.parse(fs.readFileSync(project.ledgerFile, "utf8"));
      }
    }
  }

  let chapterNumber =
    options.chapterNumber != null && Number.isFinite(Number(options.chapterNumber))
      ? Number(options.chapterNumber)
      : null;
  if (chapterNumber === null) {
    const parsed = parseChapterNumberAndTitle(absAfter, afterText);
    if (parsed.chapterNumber !== null) {
      chapterNumber = parsed.chapterNumber;
    } else {
      const parsedBefore = parseChapterNumberAndTitle(absBefore, beforeText);
      chapterNumber = parsedBefore.chapterNumber;
    }
  }

  let auditReport = options.auditReport;
  if (typeof options.targetsPath === "string" && options.targetsPath.trim()) {
    const absTargets = path.resolve(options.targetsPath);
    if (!fs.existsSync(absTargets)) {
      throw new Error(`Targets report file not found: ${absTargets}`);
    }
    auditReport = JSON.parse(fs.readFileSync(absTargets, "utf8"));
  }

  const report = verifyTargetedRewrite(beforeText, afterText, {
    ...options,
    ledger,
    chapterNumber,
    auditReport,
  });

  return {
    beforeFile: path.basename(absBefore),
    afterFile: path.basename(absAfter),
    chapterNumber,
    ...report,
  };
}

// 将局部改稿守卫报告渲染为直观的 Markdown 摘要
export function formatRewriteVerifyMarkdown(report) {
  const m = report.metrics || {};
  const pct = Math.round((m.hanChangeRatio || 0) * 100);
  const sign = pct > 0 ? `+${pct}%` : `${pct}%`;
  const lines = [
    "# InkBone Targeted Rewrite Guard Report",
    "",
    `- **Verdict**: \`${report.pass ? "PASS" : "BLOCKED"}\` (${report.summary.error} error, ${report.summary.warning} warning)`,
    `- **Han Length**: \`${m.beforeHan} -> ${m.afterHan}\` (\`${sign}\`) | **Changed Paragraphs**: \`${m.changedParagraphCount}/${m.beforeParagraphs}\``,
    `- **Quotes**: \`${m.beforeQuotes} -> ${m.afterQuotes}\` | **Out-of-Scope Collateral**: \`${m.collateralCount}/${m.nonTargetCount}\``,
  ];
  if (m.lockedParagraphCount > 0) {
    lines.push(
      `- **Locked Green Paragraphs**: \`${m.lockedPreservedCount}/${m.lockedParagraphCount}\` preserved verbatim`
    );
  }

  if (report.issues && report.issues.length > 0) {
    lines.push("", "## Issues");
    for (const iss of report.issues) {
      const loc = iss.line ? ` (L${iss.line})` : "";
      lines.push(`- **[${iss.severity}]** \`${iss.code}\`${loc}: ${iss.detail}`);
    }
  }

  return lines.join("\n");
}
