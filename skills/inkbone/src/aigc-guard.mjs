import fs from "node:fs";
import path from "node:path";
import { collectTextFiles } from "./calibrator.mjs";
import {
  classifyParagraphCadence,
  computeCadenceEntropy,
  measureCompoundBricks,
  extractNumberedParagraphs,
  evaluateWindowSlice,
  scanChapterAigcWindows,
} from "./core/aigc-guard.mjs";

export {
  classifyParagraphCadence,
  computeCadenceEntropy,
  measureCompoundBricks,
  extractNumberedParagraphs,
  evaluateWindowSlice,
  scanChapterAigcWindows,
};

// 批量扫描单章或目录的离线 280 字滑窗 AIGC 结构风险，输出汇总报告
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
  return {
    pass: failingChapters.length === 0,
    threshold,
    filesScanned: chapters.length,
    failingCount: failingChapters.length,
    chapters,
  };
}

// 将滑窗 AIGC 预检结果格式化为直观的 Markdown 诊断报告（含非神经规则说明与模拟 280 字合并分段）
export function formatAigcCheckMarkdown(batchReport) {
  const lines = [
    "# InkBone Offline AIGC Window Guard (Smoke Alarm)",
    "",
    "> Note: smoke alarm only. It flags paragraph-cadence walls, modifier bricks, punctuation tics and stock phrases. Cross-book validation shows it does NOT predict external AIGC detector scores. Read the flagged spans as a reader, fix what actually reads badly, clear the alarms, then stop. Do not edit to chase a number.",
    "",
    `- **Scanned**: ${batchReport.filesScanned} | **Threshold**: \`${batchReport.threshold}\` | **Status**: ${batchReport.pass ? "PASS" : `ALERT (${batchReport.failingCount} file(s))`}`,
    "",
    "| File | Max Win Risk | Worst Span | MATTR-80 | De% / Dem% | Entropy | Sandwich% | Flagged Wins |",
    "| :--- | ---: | :--- | ---: | :--- | ---: | ---: | ---: |",
  ];

  for (const ch of batchReport.chapters) {
    const w = ch.worstWindow;
    const span = w ? `L${w.startLine}-L${w.endLine}` : "-";
    const mattr = w && w.mattr80 !== undefined ? w.mattr80.toFixed(3) : "-";
    const deDem = w ? `${w.dePer100} / ${w.demonsPer100}` : "-";
    lines.push(
      `| ${ch.file} | **${ch.maxWindowRisk.toFixed(4)}** | ${span} | ${mattr} | ${deDem} | ${ch.chapterCadence.cadenceEntropy.toFixed(2)} | ${(ch.chapterCadence.sandwichRatio * 100).toFixed(0)}% | ${ch.flaggedWindows.length} |`
    );
  }

  for (const ch of batchReport.chapters) {
    if (ch.flaggedWindows.length === 0 && (!ch.mergedSegments || ch.mergedSegments.every((s) => !s.flagged))) {
      continue;
    }
    lines.push("", `## ${ch.file}`);
    if (ch.mergedSegments && ch.mergedSegments.some((s) => s.flagged)) {
      lines.push("### ~280-Char Segments");
      for (const seg of ch.mergedSegments) {
        const tag = seg.flagged ? "ALARM" : "OK";
        const rStr = seg.reasons.length > 0 ? ` [${seg.reasons.join(", ")}]` : "";
        lines.push(
          `- **Seg ${seg.order} (L${seg.startLine}-L${seg.endLine}, ${seg.hanChars} Han)**: \`${seg.estimatedRisk.toFixed(4)}\` (${tag})${rStr}`
        );
      }
    }
    if (ch.flaggedWindows.length > 0) {
      lines.push("### Flagged Sliding Windows");
      for (const fw of ch.flaggedWindows) {
        const reasons = fw.reasons.length > 0 ? fw.reasons.join(", ") : "elevated_composite_risk";
        lines.push(
          `- **L${fw.startLine}-L${fw.endLine}** (\`risk=${fw.estimatedRisk.toFixed(4)}\`, mattr80=${fw.mattr80}, seq=\`${fw.sequence}\`, de=${fw.dePer100}, dem=${fw.demonsPer100}, brick1k=${fw.brickPer1k}): ${reasons}`
        );
      }
    }
  }

  return lines.join("\n");
}
