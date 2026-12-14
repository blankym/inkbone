import fs from "node:fs";
import path from "node:path";
import { collectTextFiles } from "./calibrator.mjs";
import {
  classifyParagraphCadence,
  computeCadenceEntropy,
  measureCompoundBricks,
  scanQuoteBureaucraticLeaks,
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
  evaluateWindowSlice,
  scanChapterAigcWindows,
} from "./core/aigc-guard.mjs";

export {
  classifyParagraphCadence,
  computeCadenceEntropy,
  measureCompoundBricks,
  scanQuoteBureaucraticLeaks,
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
  evaluateWindowSlice,
  scanChapterAigcWindows,
};

// 批量扫描单章或目录的确定性结构节奏与 SOP 病灶门控状态，输出汇总报告
export function checkFilesAigcRisk(targetPaths, options = {}) {
  const files = collectTextFiles(targetPaths);
  const threshold = options.threshold !== undefined ? Number(options.threshold) : 0.5;
  const chapters = [];

  for (const fp of files) {
    const raw = fs.readFileSync(fp, "utf8");
    const report = scanChapterAigcWindows(raw, {
      ...options,
      threshold,
    });
    chapters.push({
      file: path.basename(fp),
      path: fp,
      ...report,
    });
  }

  const failingChapters = chapters.filter((c) => !c.pass);
  const pass = failingChapters.length === 0;
  return {
    pass,
    verdict: pass ? "CLEAN" : "ALARM",
    deterministicMode: true,
    threshold,
    filesScanned: chapters.length,
    failingCount: failingChapters.length,
    chapters,
  };
}

// 将确定性结构病灶门控结果格式化为 Markdown 诊断报告（非外部神经概率预测器，优先展示 CLEAN/ALARM 与命中病灶标签）
export function formatAigcCheckMarkdown(batchReport) {
  const verdict = batchReport.verdict || (batchReport.pass ? "CLEAN" : "ALARM");
  const statusStr = batchReport.pass
    ? "PASS"
    : `ALERT (${batchReport.failingCount} file(s))`;
  const lines = [
    "# InkBone Offline AIGC Window Guard - Deterministic Structural Cadence & SOP Guard",
    "",
    "> Deterministic Structural Cadence & SOP Guard (NOT an external neural detector probability predictor). Evaluates 100% boolean structural defect gates (paragraph-cadence walls, expository monologue quotes, bureaucratic speech leaks, and modifier bricks). Clear concrete structural alarms as a reader; never edit to chase pseudo-probabilities.",
    "",
    `- **Verdict**: \`${verdict}\` | **Scanned**: ${batchReport.filesScanned} | **Mode**: \`Deterministic Structural Gate\` | **Status**: ${statusStr}`,
    "",
    "| File | Verdict | Flagged Wins | Blocking / Advisory | Worst Span | Entropy | Sandwich% | Tier |",
    "| :--- | :---: | ---: | :---: | :--- | ---: | ---: | ---: |",
  ];

  for (const ch of batchReport.chapters) {
    const w = ch.worstWindow;
    const chVerdict = ch.verdict || (ch.pass ? "CLEAN" : "ALARM");
    const span = w ? `L${w.startLine}-L${w.endLine}` : "-";
    const bCount = ch.totalBlockingDefects ?? (w?.blockingReasons?.length || 0);
    const aCount = ch.totalAdvisoryHints ?? (w?.advisoryReasons?.length || 0);
    const tierStr = Number(ch.maxWindowRisk || 0).toFixed(2);
    lines.push(
      `| ${ch.file} | **${chVerdict}** | ${ch.flaggedWindows.length} | ${bCount} / ${aCount} | ${span} | ${ch.chapterCadence.cadenceEntropy.toFixed(2)} | ${(ch.chapterCadence.sandwichRatio * 100).toFixed(0)}% | \`${tierStr}\` |`
    );
  }

  for (const ch of batchReport.chapters) {
    const hasFlaggedSeg =
      Array.isArray(ch.mergedSegments) && ch.mergedSegments.some((s) => s.flagged);
    if (ch.flaggedWindows.length === 0 && !hasFlaggedSeg) {
      continue;
    }
    lines.push("", `## ${ch.file}`);
    if (hasFlaggedSeg) {
      lines.push("### Deterministic Merged Spans");
      for (const seg of ch.mergedSegments) {
        const tag = seg.flagged ? "ALARM" : "CLEAN";
        const bList =
          seg.blockingReasons && seg.blockingReasons.length > 0
            ? ` blocking=[${seg.blockingReasons.join(", ")}]`
            : "";
        const aList =
          seg.advisoryReasons && seg.advisoryReasons.length > 0
            ? ` advisory=[${seg.advisoryReasons.join(", ")}]`
            : !bList && seg.reasons.length > 0
              ? ` reasons=[${seg.reasons.join(", ")}]`
              : "";
        lines.push(
          `- **Seg ${seg.order} (L${seg.startLine}-L${seg.endLine}, ${seg.hanChars} Han)**: **${tag}** (tier=\`${Number(seg.estimatedRisk || 0).toFixed(2)}\`)${bList}${aList}`
        );
      }
    }
    if (ch.flaggedWindows.length > 0) {
      lines.push("### Flagged Structural Windows");
      for (const fw of ch.flaggedWindows) {
        const bTags =
          fw.blockingReasons && fw.blockingReasons.length > 0
            ? `blocking=[${fw.blockingReasons.join(", ")}]`
            : "";
        const aTags =
          fw.advisoryReasons && fw.advisoryReasons.length > 0
            ? `advisory=[${fw.advisoryReasons.join(", ")}]`
            : "";
        const tagSummary =
          [bTags, aTags].filter(Boolean).join(" ") ||
          (fw.reasons.length > 0 ? fw.reasons.join(", ") : "structural_defect_gate");
        lines.push(
          `- **L${fw.startLine}-L${fw.endLine}** (**${fw.verdict || "ALARM"}**, seq=\`${fw.sequence}\`, quoteRatio=${fw.quoteCharRatio}, brick1k=${fw.brickPer1k}, tier=\`${Number(fw.estimatedRisk || 0).toFixed(2)}\`): ${tagSummary}`
        );
      }
    }
  }

  return lines.join("\n");
}
