// 五路独立盲审会诊编排与去重合单引擎 Node 端封装（零汉字字面量）
import fs from "node:fs";
import path from "node:path";
import { loadLinguisticsConfig } from "./config-loader.mjs";
import {
  COUNCIL_ROLE_IDS,
  resolveCouncilRoles as resolveCouncilRolesCore,
  buildCouncilPack as buildCouncilPackCore,
  mergeCouncilBallots as mergeCouncilBallotsCore,
  formatCouncilPlanMarkdown,
} from "./core/council-orchestrator.mjs";

export { COUNCIL_ROLE_IDS, formatCouncilPlanMarkdown };

// 解析会诊角色定义（默认自动加载内置语言学配置）
export function resolveCouncilRoles(customLingConfig = null, requestedRoles = null) {
  return resolveCouncilRolesCore(
    customLingConfig || loadLinguisticsConfig(),
    requestedRoles
  );
}

// 为章节正文构建五路盲审任务包
export function buildCouncilPack(chapterText, options = {}) {
  const lingConfig = options.lingConfig || loadLinguisticsConfig();
  return buildCouncilPackCore(chapterText, {
    ...options,
    lingConfig,
  });
}

// 从章节文件读取正文并可选将五路盲审角色 Prompt 落盘至指定目录
export function buildCouncilPackFromFile(chapterPath, options = {}) {
  const absChapter = path.resolve(chapterPath);
  if (!fs.existsSync(absChapter)) {
    throw new Error(`Chapter file not found: ${absChapter}`);
  }
  const chapterText = fs.readFileSync(absChapter, "utf8");
  const pack = buildCouncilPack(chapterText, options);

  const writtenFiles = [];
  if (typeof options.outDir === "string" && options.outDir.trim()) {
    const absOut = path.resolve(options.outDir);
    fs.mkdirSync(absOut, { recursive: true });
    for (const role of pack.roles) {
      const roleFile = path.join(absOut, `${role.roleId}.prompt.md`);
      fs.writeFileSync(roleFile, role.prompt + "\n", "utf8");
      writtenFiles.push(roleFile);
    }
    const manifestPath = path.join(absOut, "council-pack.json");
    fs.writeFileSync(manifestPath, JSON.stringify(pack, null, 2) + "\n", "utf8");
    writtenFiles.push(manifestPath);
  }

  return {
    file: path.basename(absChapter),
    writtenFiles,
    ...pack,
  };
}

// 核验并合并多份独立盲审选票
export function mergeCouncilBallots(
  chapterText,
  ballots,
  customLingConfig = null
) {
  return mergeCouncilBallotsCore(
    chapterText,
    ballots,
    customLingConfig || loadLinguisticsConfig()
  );
}

// 从章节文件与多个选票 JSON 文件读取并输出合单报告
export function mergeCouncilBallotFiles(chapterPath, ballotPaths, options = {}) {
  const absChapter = path.resolve(chapterPath);
  if (!fs.existsSync(absChapter)) {
    throw new Error(`Chapter file not found: ${absChapter}`);
  }
  if (!Array.isArray(ballotPaths) || ballotPaths.length === 0) {
    throw new Error("At least one ballot JSON file path is required.");
  }
  const chapterText = fs.readFileSync(absChapter, "utf8");
  const ballots = ballotPaths.map((bp) => {
    const absBallot = path.resolve(bp);
    if (!fs.existsSync(absBallot)) {
      throw new Error(`Ballot file not found: ${absBallot}`);
    }
    return fs.readFileSync(absBallot, "utf8");
  });

  const merged = mergeCouncilBallots(
    chapterText,
    ballots,
    options.lingConfig || null
  );

  if (typeof options.outPath === "string" && options.outPath.trim()) {
    const absOut = path.resolve(options.outPath);
    fs.mkdirSync(path.dirname(absOut), { recursive: true });
    const content = options.json
      ? JSON.stringify(merged, null, 2) + "\n"
      : formatCouncilPlanMarkdown(merged) + "\n";
    fs.writeFileSync(absOut, content, "utf8");
  }

  return {
    file: path.basename(absChapter),
    ...merged,
  };
}
