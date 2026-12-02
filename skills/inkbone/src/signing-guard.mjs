import fs from "node:fs";
import path from "node:path";
import { collectTextFiles } from "./calibrator.mjs";
import {
  extractSigningParagraphs,
  extractPromiseKeywords,
  evaluateSigningReadiness,
  evaluateMultiChapterSigning,
} from "./core/signing-guard.mjs";

export {
  extractSigningParagraphs,
  extractPromiseKeywords,
  evaluateSigningReadiness,
  evaluateMultiChapterSigning,
};

// 读取单章或黄金三章目录（可选附带内投简介文件），执行七猫/番茄商业买量签约评估
export function checkSigningFiles(targetPaths, options = {}) {
  let blurbText = "";
  if (typeof options.blurbText === "string") {
    blurbText = options.blurbText;
  } else if (typeof options.blurbPath === "string" && options.blurbPath.trim()) {
    const absBlurbPath = path.resolve(options.blurbPath);
    if (!fs.existsSync(absBlurbPath)) {
      throw new Error(`Blurb file not found: ${absBlurbPath}`);
    }
    blurbText = fs.readFileSync(absBlurbPath, "utf8");
  }

  const files = collectTextFiles(targetPaths);
  const entries = files.slice(0, 3).map((fp) => ({
    name: path.basename(fp),
    path: fp,
    text: fs.readFileSync(fp, "utf8"),
  }));

  return evaluateMultiChapterSigning(entries, {
    ...options,
    blurbText,
  });
}

// 格式化商业签约评估结果为直观的 Markdown 报告（不含中文字符字面量，便于统一维护）
export function formatSigningMarkdown(report) {
  const lines = [
    "# InkBone Commercial Signing Readiness Report",
    "",
    `- **Overall Score**: \`${report.overallScore} / 100\` | **Grade**: \`${report.grade}\` | **Verdict**: ${report.pass ? "READY FOR SUBMISSION" : "HIGH REJECTION RISK (Revise Ch1 Hook)"}`,
    `- **Golden-Three Progression Signals**: \`${report.progressionPayoffHits}\``,
  ];
  if (report.arcSummary && report.arcSummary.chapterCount >= 2) {
    const links = (report.arcSummary.cliffhangerLinks || [])
      .map(
        (lk) =>
          `Ch${lk.fromChapter}->Ch${lk.toChapter}: ${lk.linked ? "LINKED" : "DEFUSED"}`
      )
      .join(" | ");
    lines.push(
      `- **Arc Continuity**: \`${links || "N/A"}\` | **Ch1-Ch2 Counter-Payoff**: \`${report.arcSummary.ch12CounterPayoffHits}\``
    );
  }
  lines.push(
    "",
    "| Chapter | Han | Score | Grade | Cold-Open(220) | ScreenStakes(500) | Mundane | SpoilerLeak | Visceral/1k | TailHook |",
    "| :--- | ---: | ---: | :---: | ---: | ---: | ---: | :---: | ---: | ---: |"
  );

  for (const ch of report.chapters || []) {
    const d = ch.dimensions || {};
    lines.push(
      `| ${ch.name} | ${ch.totalHan} | **${ch.score}** | \`${ch.grade}\` | ${d.coldOpenCrisisHits ?? 0} | ${d.firstScreenStakesHits ?? 0} | ${d.firstScreenMundaneHits ?? 0} | ${d.walkthroughSpoilerDetected ? "YES" : "NO"} | ${d.visceralPer1k ?? 0} | ${d.tailTensionHits ?? 0} |`
    );
  }

  if (report.portfolioIssues && report.portfolioIssues.length > 0) {
    lines.push("", "## Portfolio Issues");
    for (const pi of report.portfolioIssues) {
      lines.push(`- **\`${pi.code}\`**: ${pi.detail}`);
    }
  }

  for (const ch of report.chapters || []) {
    if (!ch.issues || ch.issues.length === 0) continue;
    lines.push("", `## ${ch.name}`);
    for (const iss of ch.issues) {
      lines.push(`- **L${iss.line}** \`${iss.code}\`: ${iss.detail}`);
    }
  }

  return lines.join("\n");
}
