// 双通道“字节级锁绿 + 浅橙定点口语化重铸 + 窗口补丁无损回拼”规划器 Node 端封装（兼容朱雀 API 自动检测与免 API 网页报告映射）
import fs from "node:fs";
import path from "node:path";
import { detectWithZhuque } from "./detector.mjs";
import {
  parseExternalSegmentsSpec,
  planGreenLockRewrite,
  renderLockedSurgicalPrompt,
  parseGreenLockPatches,
  applyGreenLockPatches,
  formatGreenLockMarkdown,
} from "./core/green-lock-planner.mjs";

export {
  parseExternalSegmentsSpec,
  planGreenLockRewrite,
  renderLockedSurgicalPrompt,
  parseGreenLockPatches,
  applyGreenLockPatches,
  formatGreenLockMarkdown,
};

// 读取原稿、规划方案（或外部分段规格）与补丁文件，在内存中完成字节级无损回拼并可选落盘
export function applyGreenLockPatchFiles(
  chapterPath,
  planOrSegments,
  patchPath,
  options = {}
) {
  const absChapter = path.resolve(chapterPath);
  if (!fs.existsSync(absChapter)) {
    throw new Error(`Chapter file not found: ${absChapter}`);
  }
  const rawMarkdown = fs.readFileSync(absChapter, "utf8");

  let patchSource = options.patchContent;
  let resolvedPatchPath = null;
  if (patchSource === undefined || patchSource === null) {
    if (typeof patchPath !== "string" || !patchPath.trim()) {
      throw new Error("Patch file path is required for applyGreenLockPatchFiles.");
    }
    resolvedPatchPath = path.resolve(patchPath);
    if (!fs.existsSync(resolvedPatchPath)) {
      throw new Error(`Green-lock patch file not found: ${resolvedPatchPath}`);
    }
    patchSource = fs.readFileSync(resolvedPatchPath, "utf8");
  }

  const plan =
    planOrSegments &&
    typeof planOrSegments === "object" &&
    Array.isArray(planOrSegments.targetWindows)
      ? planOrSegments
      : planGreenLockRewrite(rawMarkdown, planOrSegments, {
          ...options,
          chapterFileHint: path.basename(absChapter),
        });

  const patchResult = applyGreenLockPatches(rawMarkdown, plan, patchSource, options);

  let wroteFile = false;
  let absPatchOut = null;
  const targetOut = options.patchOutPath || null;
  if (typeof targetOut === "string" && targetOut.trim()) {
    absPatchOut = path.resolve(targetOut);
    fs.mkdirSync(path.dirname(absPatchOut), { recursive: true });
    fs.writeFileSync(absPatchOut, patchResult.mergedMarkdown, "utf8");
    wroteFile = true;
  }

  return {
    file: path.basename(absChapter),
    patchFile: resolvedPatchPath ? path.basename(resolvedPatchPath) : null,
    patchOutPath: absPatchOut,
    wroteFile,
    plan,
    ...patchResult,
  };
}

// 从章节文件（及可选的 --segments 简写、--report-file 网页粘贴文件或自动调用朱雀 API）生成字节级锁绿方案，并可选直接应用窗口补丁
export async function runGreenLockForFile(chapterPath, options = {}) {
  const absChapter = path.resolve(chapterPath);
  if (!fs.existsSync(absChapter)) {
    throw new Error(`Chapter file not found: ${absChapter}`);
  }
  const rawMarkdown = fs.readFileSync(absChapter, "utf8");
  const threshold =
    options.threshold !== undefined ? Number(options.threshold) : 0.5;

  let segmentsSource = null;
  let channel = "external_spec";

  if (
    options.segments !== undefined &&
    options.segments !== null &&
    String(options.segments).trim() !== ""
  ) {
    segmentsSource = options.segments;
    channel = "segments_arg";
  } else if (typeof options.reportFile === "string" && options.reportFile.trim()) {
    const absReport = path.resolve(options.reportFile);
    if (!fs.existsSync(absReport)) {
      throw new Error(`External segment report file not found: ${absReport}`);
    }
    segmentsSource = fs.readFileSync(absReport, "utf8");
    channel = "report_file";
  } else {
    channel = "zhuque_api";
    const apiResult = await detectWithZhuque(rawMarkdown, {
      threshold,
      apiKey: options.apiKey,
      endpoint: options.endpoint,
      noCache: options.noCache,
      cachePath: options.cachePath,
      fetchImpl: options.fetchImpl,
      startDir: path.dirname(absChapter),
    });
    segmentsSource =
      Array.isArray(apiResult.segments) && apiResult.segments.length > 0
        ? apiResult.segments
        : apiResult.fineWindows;
  }

  const plan = planGreenLockRewrite(rawMarkdown, segmentsSource, {
    ...options,
    threshold,
    chapterFileHint: path.basename(absChapter),
  });

  let patchApplied = false;
  let patchResult = null;
  let absPatchOut = null;

  const hasInlinePatch =
    options.applyPatch !== undefined && options.applyPatch !== null && options.applyPatch !== "";
  const hasPatchFile =
    typeof options.applyPatchPath === "string" && options.applyPatchPath.trim() !== "";

  if (hasInlinePatch || hasPatchFile) {
    let patchInput = options.applyPatch;
    if (!hasInlinePatch && hasPatchFile) {
      const absPatch = path.resolve(options.applyPatchPath);
      if (!fs.existsSync(absPatch)) {
        throw new Error(`Green-lock patch file not found: ${absPatch}`);
      }
      patchInput = fs.readFileSync(absPatch, "utf8");
    }
    patchResult = applyGreenLockPatches(rawMarkdown, plan, patchInput, options);
    patchApplied = true;
    if (typeof options.patchOutPath === "string" && options.patchOutPath.trim()) {
      absPatchOut = path.resolve(options.patchOutPath);
      fs.mkdirSync(path.dirname(absPatchOut), { recursive: true });
      fs.writeFileSync(absPatchOut, patchResult.mergedMarkdown, "utf8");
    }
  }

  const resultPayload = {
    file: path.basename(absChapter),
    channel,
    ...plan,
    ...(patchApplied
      ? {
          patchApplied: true,
          patchOutPath: absPatchOut,
          patchResult,
        }
      : {}),
  };

  if (typeof options.outPath === "string" && options.outPath.trim()) {
    const absOut = path.resolve(options.outPath);
    fs.mkdirSync(path.dirname(absOut), { recursive: true });
    const output = options.json
      ? JSON.stringify(resultPayload, null, 2) + "\n"
      : formatGreenLockMarkdown(resultPayload) + "\n";
    fs.writeFileSync(absOut, output, "utf8");
  }

  return resultPayload;
}
