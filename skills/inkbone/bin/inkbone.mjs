#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  profileText,
  auditChapterText,
  compileBoundaryPacket,
  validateEvidenceReview,
  runCorpusBenchmark,
  formatBenchmarkMarkdown,
  calibrateReference,
  mineOverusedPhrases,
  collectTextFiles,
  detectWithZhuque,
  listGenres,
  listSubgenres,
  diagnoseProject,
  formatDoctorMarkdown,
  scaffoldProject,
  findProjectConfig,
  loadProjectConfig,
  importLedgerFromChapters,
  parseChapterNumberAndTitle,
  normalizeFiles,
  checkOutlineContract,
  computeRuleStats,
  formatRuleStatsMarkdown,
  buildBlindPack,
  writeBlindPack,
  scoreBallots,
  loadPairTexts,
  saveReview,
  summarizeReviews,
  validateLedger,
  applyChapterSettlement,
  applyBatchSettlement,
  draftSettlementFromFile,
  buildLedgerBackfillPrompts,
  sealLedgerVolume,
  formatAuditMarkdown,
  buildTargetedRewritePrompt,
  startMcpServer,
  analyzeStyleProfile,
  formatStyleProfileMarkdown,
  exportChapters,
  listPlatforms,
  checkFilesAigcRisk,
  formatAigcCheckMarkdown,
  collectCharacterNames,
  checkSigningFiles,
  formatSigningMarkdown,
  renameAcrossProject,
  verifyRewriteFiles,
  formatRewriteVerifyMarkdown,
  buildCouncilPackFromFile,
  mergeCouncilBallotFiles,
  formatCouncilPlanMarkdown,
  runGreenLockForFile,
  applyGreenLockPatchFiles,
  formatGreenLockMarkdown,
  loadCardLibraries,
  queryCraftCards,
  saveCraftCard,
  setDefaultCraftCard,
  removeCraftCard,
  formatCraftCardsMarkdown,
  loadWorkflowPresetsConfig,
  listWorkflowModes,
  resolveEffectivePreferences,
  saveWorkflowPreferences,
} from "../src/index.mjs";

const currentFile = fileURLToPath(import.meta.url);
const binDir = path.dirname(currentFile);
const rootDir = path.resolve(binDir, "..");
const CLI_VERSION =
  JSON.parse(fs.readFileSync(path.resolve(rootDir, "package.json"), "utf8")).version ||
  "1.3.0";

// 解析简单的命令行键值对标志参数
function parseFlags(args) {
  const positional = [];
  const flags = {};
  const multiValueKeys = new Set([
    "ai",
    "human",
    "vocab",
    "outline",
    "a",
    "b",
    "pair",
    "anchor",
    "self-anchor",
  ]);
  const booleanKeys = new Set([
    "include-model",
    "include-unspecified",
    "check",
    "strip-bold",
    "fix-emdash",
    "force",
    "json",
    "strict",
    "full",
    "skip-length",
    "no-ledger",
    "no-project",
    "no-cache",
    "all",
    "auto-characters",
    "dry-run",
    "include-closed",
    "help-all",
    "indent",
    "no-indent",
    "platforms",
    "golden-three",
    "batch",
    "aigc-guard",
    "signing-guard",
    "no-deprecated",
    "allow-single-char",
    "subgenres",
    "with-anchor",
    "with-cards",
    "replace",
  ]);
  for (let i = 0; i < args.length; i += 1) {
    const token = args[i];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = args[i + 1];
      if (booleanKeys.has(key) || !next || next.startsWith("--")) {
        flags[key] = true;
      } else if (multiValueKeys.has(key)) {
        // 多值参数：支持单次跟多值或重复使用同一标志（如 --pair A=B --pair C=D）累加
        const values = Array.isArray(flags[key]) ? flags[key] : [];
        while (i + 1 < args.length && !args[i + 1].startsWith("--")) {
          values.push(args[i + 1]);
          i += 1;
        }
        flags[key] = values;
      } else {
        flags[key] = next;
        i += 1;
      }
    } else {
      positional.push(token);
    }
  }
  return { positional, flags };
}

// 定位并加载书目录的项目配置：--project 显式指定，否则从目标文件向上找 novel.json；--no-project 关闭
function resolveProject(flags, targetPath) {
  if (flags["no-project"]) return null;
  let configPath = null;
  if (typeof flags.project === "string") {
    const explicit = path.resolve(flags.project);
    configPath =
      fs.existsSync(explicit) && fs.statSync(explicit).isDirectory()
        ? path.join(explicit, "novel.json")
        : explicit;
    if (!fs.existsSync(configPath)) {
      throw new Error(`Project config not found: ${configPath}`);
    }
  } else if (targetPath) {
    const abs = path.resolve(targetPath);
    const startDir =
      fs.existsSync(abs) && fs.statSync(abs).isDirectory() ? abs : path.dirname(abs);
    configPath = findProjectConfig(startDir);
  }
  if (!configPath) return null;
  const project = loadProjectConfig(configPath);
  console.error(`[inkbone] project config: ${project.path}`);
  return project;
}

// 动态发现 benchmarks 子目录下的 manifest.json 文件列表（去除单书硬编码）
function discoverBenchmarkEntries(explicitManifest = null) {
  if (explicitManifest) {
    const mPath = path.resolve(explicitManifest);
    if (!fs.existsSync(mPath)) return [];
    const parsed = JSON.parse(fs.readFileSync(mPath, "utf8"));
    return (parsed.entries || []).map((e) => ({
      ...e,
      path: path.resolve(path.dirname(mPath), e.file),
    }));
  }
  const benchRoot = path.resolve(rootDir, "benchmarks");
  if (!fs.existsSync(benchRoot)) return [];
  const results = [];
  for (const sub of fs.readdirSync(benchRoot, { withFileTypes: true })) {
    if (!sub.isDirectory()) continue;
    const mPath = path.resolve(benchRoot, sub.name, "manifest.json");
    if (!fs.existsSync(mPath)) continue;
    const parsed = JSON.parse(fs.readFileSync(mPath, "utf8"));
    for (const e of parsed.entries || []) {
      results.push({
        ...e,
        path: path.resolve(path.dirname(mPath), e.file),
      });
    }
  }
  return results;
}

// 通过 git status / git diff 识别当前工作区改动过的章稿文件（用于 doctor --changed 增量体检）
function resolveGitChangedFiles(targetDir, gitRef) {
  const cwd = fs.existsSync(targetDir) && fs.statSync(targetDir).isDirectory()
    ? targetDir
    : path.dirname(targetDir);
  try {
    const repoRoot = execFileSync("git", ["rev-parse", "--show-toplevel"], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    const relSet = new Set();
    if (typeof gitRef === "string" && gitRef.trim()) {
      const diffOut = execFileSync("git", ["diff", "--name-only", gitRef.trim()], {
        cwd: repoRoot,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      });
      for (const line of diffOut.split(/\r?\n/u)) {
        if (line.trim()) relSet.add(line.trim());
      }
    }
    const statusOut = execFileSync("git", ["status", "--porcelain"], {
      cwd: repoRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    for (const line of statusOut.split(/\r?\n/u)) {
      if (line.length >= 4) {
        const filePart = line.slice(3).trim().replace(/^"(.*)"$/u, "$1");
        const arrowIdx = filePart.indexOf(" -> ");
        const cleanRel = arrowIdx >= 0 ? filePart.slice(arrowIdx + 4) : filePart;
        if (cleanRel) relSet.add(cleanRel);
      }
    }
    return Array.from(relSet)
      .filter((f) => /\.(md|txt)$/iu.test(f))
      .map((f) => path.resolve(repoRoot, f))
      .filter((abs) => fs.existsSync(abs));
  } catch {
    return [];
  }
}

// 读取可选的 --blurb 简介文件（显式传参但文件不存在时立即 fail-closed 报错退出）
function resolveBlurbText(flags) {
  if (typeof flags.blurb !== "string" || !flags.blurb.trim()) return "";
  const blurbPath = path.resolve(flags.blurb);
  if (!fs.existsSync(blurbPath)) {
    console.error(`Error: Blurb file not found: ${blurbPath}`);
    process.exit(2);
  }
  return fs.readFileSync(blurbPath, "utf8");
}

// 打印 CLI 帮助指南（默认分层聚焦作者日常命令，--help-all 展示全部 36 条命令）
function printHelp(showAll = false) {
  const daily = [
    `InkBone CLI ${CLI_VERSION} - local checks, living ledger, atomic renamer, rewrite guard, exporter & MCP server`,
    "",
    "Rule layers: universal (configs/ + auto zh-hant) -> genre pack -> subgenre pack -> project (novel.json found upward:",
    "             inline projectRules, rulesFile, customGates, variant, whitelistLiterals / .inkbone-whitelist, and ledgerFile).",
    "",
    "Daily Writing, Revision & Publishing Commands:",
    "  inkbone genres [--subgenres]                      List built-in genre packs (or buyout subgenre packs)",
    "  inkbone subgenres                                 List built-in buyout subgenre & era-anachronism packs",
    "  inkbone init [dir] [--genre <id>] [--subgenre <id>] [--title <name>] [--force]",
    "                                                    Scaffold universal novel.json & ledger.json",
    "  inkbone import-ledger <file|dir>... [--merge <ledger.json>] [--out <ledger.json>] [--title <name>] [--auto-characters]",
    "                                                    Scan existing chapters, mine candidate characters & merge ledger",
    "  inkbone packet --ledger <ledger.json> --chapter <n> [--prev <prev.md>] [--with-anchor] [--self-anchor <file|dir>...] [--with-cards] [--card-tag <tag>] [--genre <id>] [--subgenre <id>] [--active-characters <a,b>]",
    "                                                    Compile spoiler-safe boundary packet (+ cadence anchors & personal craft cards)",
    "  inkbone normalize <file|dir>... [--check] [--strip-bold] [--fix-emdash] [--project <dir|novel.json>] [--no-project]",
    "                                                    Deterministic formatting & pause-punctuation cleaner (zero tokens)",
    "  inkbone audit <file.md> [--genre <id>] [--subgenre <id>] [--preset <id>] [--variant auto|zh-hans|zh-hant] [--format json|md]",
    "                [--ledger <ledger.json> --chapter <n> --prev <prev.md> --skip-length] [--outline-chapter <outline.md>]",
    "                [--golden-three] [--signing-guard [--blurb <blurb.md>]] [--aigc-guard] [--lang zh|en] [--strict]",
    "                                                    Run boundary, deceased-guard, register, rhetoric, density & continuity audit",
    "  inkbone doctor <file|dir>... [--genre <id>] [--subgenre <id>] [--variant auto|zh-hans|zh-hant] [--chapters <40-45>] [--changed [ref]]",
    "                 [--outline <dir|file>...] [--ledger <ledger.json>] [--aigc-guard] [--lang zh|en] [--json]",
    "                                                    Full or incremental multi-chapter checkup (preserves cross-chapter echo)",
    "  inkbone signing-check <ch1.md|dir>... [--blurb <blurb.md>] [--json]",
    "                                                    Commercial signing & Golden-Three arc audit (stakes, anti-spoiler & cliffhanger handoff)",
    "  inkbone aigc-check <file|dir>... [--threshold <0.5>] [--ledger <ledger.json>] [--json]",
    "                                                    Offline 280-char sliding-window AIGC structural & lexical guard (zero tokens)",
    "  inkbone rewrite-prompt <file.md> [--genre <id>] [--subgenre <id>] [--variant auto|zh-hans|zh-hant] [--signing-guard [--blurb <blurb.md>]] [--aigc-guard] [--lang zh|en] [--skip-length]",
    "                                                    Audit chapter and output a copy-ready targeted rewrite prompt",
    "  inkbone verify-rewrite <before.md> <after.md> [--lines <3,7> | --targets <audit.json>] [--locked-lines <21-31,55-121>] [--ledger <ledger.json> --chapter <n>] [--format md|json] [--strict]",
    "                                                    Guard Stage 4 rewrites against mutated green locks, lost anchors & lazy omissions",
    "  inkbone council-pack <chapter.md> [--genre <id>] [--subgenre <id>] [--roles <r1,r2>] [--out <dir>] [--json]",
    "                                                    Build 5-role independent blind review council prompts",
    "  inkbone council-merge <chapter.md> <ballot1.json>... [--out <plan.md>] [--json]",
    "                                                    Verify verbatim quotes across council ballots & merge P0/P1/P2 surgery plan",
    "  inkbone lock-green <chapter.md> [--segments <1139:0.6156,...> | --report-file <txt>] [--threshold <0.5>] [--lock-threshold <0.38>] [--min-island <450>] [--apply-patch <patch.md|json>] [--patch-out <merged.md>] [--out <plan.md>] [--no-cache] [--json]",
    "                                                    Byte-lock steady green lines, absorb fragile islands & splice window patches",
    "  inkbone rename [dir|file]... (--from <old> --to <new> | --pair <old=new>... | --map <map.json>) [--dry-run] [--no-deprecated] [--force]",
    "                                                    Atomically rename cast/terms across novel.json, ledger, settlements & chapters",
    "  inkbone check-ledger <ledger.json> [--current <n>] [--overdue <20>]",
    "                                                    Check ledger health (duplicates, reveal order, resource balance, overdue foreshadowing)",
    "  inkbone draft-settle <chapter.md> --ledger <ledger.json> [--chapter <n>] [--out <patch.json>]",
    "                                                    Draft zero-token settlement skeleton (char count, active cast, opening balances & due clues)",
    "  inkbone settle --ledger <ledger.json> --patch <patch.json> [--batch] [--dry-run]",
    "                                                    Merge single or batch post-chapter settlement updates non-destructively into ledger",
    "  inkbone seal-volume --ledger <ledger.json> --volume <n> --to <ch> [--from <ch>] [--title <name>] [--summary <text>] [--dry-run] [--force]",
    "                                                    Compact a finished volume into volumeSummaries & archive dormant minor snapshots",
    "  inkbone backfill-prompt <file|dir>... --ledger <ledger.json> [--batch-size <5>] [--limit <1>] [--json]",
    "                                                    Generate batch LLM prompts to backfill missing coreSummary & deltas for existing books",
    "  inkbone style-profile <file|dir>... [--out <style.json>] [--label <name>] [--lang zh|en] [--json]",
    "                                                    Copyright-safe statistical style profile & suggested customGates",
    "  inkbone export <file|dir>... --platform <qidian|fanqie|qimao|jjwxc> [--out <dir>] [--merge-out <book.txt>] [--docx-out <sub.docx>] [--zip-out <pkg.zip>] [--indent] [--check]",
    "                                                    Clean Markdown & export chapters/submission DOCX/ZIP for web-fiction platforms",
    "  inkbone prefs <list|resolve|init> [--mode <id>] [--scope user|project] [--project <dir>] [--json]",
    "                                                    List, resolve, or save personal/project workflow presets outside skill dir",
    "  inkbone cards <list|query|add|show|set-default|remove> [--scene <tag>] [--genre <id>] [--q <kw>] [--file <card.json>] [--id <id>] [--scope user|project] [--project <dir>] [--json]",
    "                                                    Manage copyright-safe cross-book personal & project craft cards",
    "  inkbone mcp                                       Start zero-dependency stdio MCP server (20 tools, 11 prompts, 12 resources)",
  ];

  const advanced = [
    "",
    "Review, Blind Evaluation & Rule Calibration Commands:",
    "  inkbone check-outline <file|dir>...               Check Stage 1 beat outlines for placeholders & required dramatic facets",
    "  inkbone verify-review <chapter.md> <review.json>  Verify verbatim quotes in logic, cold-reader, signing & ear reviews",
    "  inkbone review-save <chapter.md> <review.json> --kind <logic|reader|signing|ear> [--model <reviewer>] [--writer-model <writer>] [--dir <dir>] [--force]",
    "                                                    Verify then archive a review with the chapter hash",
    "  inkbone review-stats <dir|file>... [--json]       Count archived review items by category and show latest trends",
    "  inkbone eval-pack --a <dir|file>... --b <dir|file>... --out <dir> [--label-a <name>] [--label-b <name>] [--seed <n>]",
    "                                                    Build a blind A/B reading packet (packet/ for readers, key.json for you)",
    "  inkbone eval-score --key <key.json> <ballot.json>... [--include-model] [--include-unspecified] [--json]",
    "                                                    Tally blind ballots (human ballots only by default): wins, ties, sign-test p, skim marks",
    "  inkbone profile <file.md> [--full]                Measure 20+ linguistic fingerprint metrics",
    "  inkbone calibrate <dir|file>... [--out <ref.json>] [--label <name>]",
    "                                                    Build a human reference range (statistics only)",
    "  inkbone rule-stats --human <dir|file>... --ai <dir|file>... [--genre <id>] [--project <dir>] [--json] [--all]",
    "                                                    Per-rule hits per 10k chars in human vs AI text (taste vs AI marker)",
    "  inkbone mine --ai <dir|file>... --human <dir|file>... [--vocab <dir|file>...] [--top <n>]",
    "                                                    Mine phrases overused in AI drafts vs human prose",
    "  inkbone detect <chapter.md> [--lines <start-end>] [--threshold <0.5>] [--no-cache]",
    "                                                    Single-call cached Zhuque scan (final step only)",
    "  inkbone benchmark [--json] [--corpus <corpus.json>] [--manifest <manifest.json>]",
  ];

  const footer = showAll
    ? ["", "Options: --version / -v   Print InkBone version"]
    : [
        "",
        "Run `inkbone --help-all` to list 12 additional review, blind-eval & calibration commands.",
        "Run `inkbone --version` to print the installed version.",
      ];

  console.log([...daily, ...(showAll ? advanced : []), ...footer].join("\n"));
}

// 主命令行调度逻辑
async function main() {
  const rawArgs = process.argv.slice(2);
  if (rawArgs.includes("--version") || rawArgs.includes("-v")) {
    console.log(`inkbone ${CLI_VERSION}`);
    process.exit(0);
  }
  if (rawArgs.includes("--help-all")) {
    printHelp(true);
    process.exit(0);
  }
  if (rawArgs.length === 0 || rawArgs.includes("--help") || rawArgs.includes("-h")) {
    printHelp(false);
    process.exit(0);
  }

  const [command, ...rest] = rawArgs;
  const { positional, flags } = parseFlags(rest);

  if (command === "genres") {
    if (flags.subgenres) {
      console.log(JSON.stringify(listSubgenres(), null, 2));
      return;
    }
    console.log(JSON.stringify(listGenres(), null, 2));
    return;
  }

  if (command === "subgenres") {
    console.log(JSON.stringify(listSubgenres(), null, 2));
    return;
  }

  if (command === "init") {
    const targetDir = positional[0] || ".";
    const res = scaffoldProject(targetDir, {
      genre: typeof flags.genre === "string" ? flags.genre : undefined,
      subgenre: typeof flags.subgenre === "string" ? flags.subgenre : undefined,
      title: typeof flags.title === "string" ? flags.title : undefined,
      presetName: typeof flags.preset === "string" ? flags.preset : undefined,
      force: Boolean(flags.force),
    });
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  if (command === "doctor") {
    if (positional.length === 0) {
      console.error("Error: Provide at least one <file.md> or <directory> for doctor.");
      process.exit(2);
    }
    const project = resolveProject(flags, positional[0]);
    const ledgerPath = flags.ledger
      ? path.resolve(flags.ledger)
      : !flags["no-ledger"] && project?.ledgerFile && fs.existsSync(project.ledgerFile)
        ? project.ledgerFile
        : null;
    const ledger = ledgerPath
      ? JSON.parse(fs.readFileSync(ledgerPath, "utf8"))
      : null;
    const changedFiles = flags.changed
      ? resolveGitChangedFiles(path.resolve(positional[0]), flags.changed === true ? null : flags.changed)
      : null;
    const diagnosis = diagnoseProject(positional, {
      genre:
        typeof flags.genre === "string" ? flags.genre : project?.genre || undefined,
      subgenre:
        typeof flags.subgenre === "string"
          ? flags.subgenre
          : typeof flags.genre === "string" && flags.genre.includes(":")
            ? undefined
            : project?.subgenre || undefined,
      presetName:
        typeof flags.preset === "string" ? flags.preset : project?.preset || undefined,
      customGates: project?.customGates || null,
      variant:
        typeof flags.variant === "string" ? flags.variant : project?.variant || "auto",
      chapterFilter: typeof flags.chapters === "string" ? flags.chapters : undefined,
      changedFiles: changedFiles && changedFiles.length > 0 ? changedFiles : undefined,
      projectRules: project ? project.rules : null,
      genreSource:
        typeof flags.genre !== "string" && project?.genre ? "project" : undefined,
      outlinePaths: flags.outline || [],
      ledger,
      chapterNumber: flags.chapter ? Number(flags.chapter) : null,
      skipLengthGate: Boolean(flags["skip-length"]),
      aigcGuard: Boolean(flags["aigc-guard"]),
      aigcThreshold: flags.threshold ? Number(flags.threshold) : undefined,
    });
    if (flags.json) {
      console.log(JSON.stringify(diagnosis, null, 2));
    } else {
      console.log(
        formatDoctorMarkdown(diagnosis, {
          lang: typeof flags.lang === "string" ? flags.lang : "zh",
        })
      );
    }
    process.exitCode = diagnosis.pass ? 0 : 1;
    return;
  }

  if (command === "profile") {
    const filePath = positional[0];
    if (!filePath) {
      console.error("Error: Missing <file.md> argument for profile.");
      process.exit(2);
    }
    const text = fs.readFileSync(path.resolve(filePath), "utf8");
    const result = profileText(text);
    console.log(
      JSON.stringify(
        flags.full ? result : { file: path.basename(filePath), ...result.metrics },
        null,
        2
      )
    );
    return;
  }

  if (command === "audit") {
    const filePath = positional[0];
    if (!filePath) {
      console.error("Error: Missing <file.md> argument for audit.");
      process.exit(2);
    }
    const text = fs.readFileSync(path.resolve(filePath), "utf8");
    const project = resolveProject(flags, filePath);
    const ledgerPath = flags.ledger
      ? path.resolve(flags.ledger)
      : !flags["no-ledger"] && project?.ledgerFile && fs.existsSync(project.ledgerFile)
        ? project.ledgerFile
        : null;
    const ledger = ledgerPath
      ? JSON.parse(fs.readFileSync(ledgerPath, "utf8"))
      : null;
    const prevText = flags.prev
      ? fs.readFileSync(path.resolve(flags.prev), "utf8")
      : "";
    let outlineText = "";
    if (typeof flags["outline-chapter"] === "string") {
      const outlinePath = path.resolve(flags["outline-chapter"]);
      if (!fs.existsSync(outlinePath)) {
        console.error(`Error: Outline file not found: ${outlinePath}`);
        process.exit(2);
      }
      outlineText = fs.readFileSync(outlinePath, "utf8");
    }
    const report = auditChapterText(text, {
      genre: typeof flags.genre === "string" ? flags.genre : project?.genre || null,
      subgenre:
        typeof flags.subgenre === "string"
          ? flags.subgenre
          : typeof flags.genre === "string" && flags.genre.includes(":")
            ? null
            : project?.subgenre || null,
      presetName:
        typeof flags.preset === "string" ? flags.preset : project?.preset || null,
      customGates: project?.customGates || null,
      variant:
        typeof flags.variant === "string" ? flags.variant : project?.variant || "auto",
      projectRules: project ? project.rules : null,
      ledger,
      chapterNumber: flags.chapter ? Number(flags.chapter) : null,
      previousChapterText: prevText,
      outlineText,
      skipLengthGate: Boolean(flags["skip-length"]),
      goldenThree: Boolean(flags["golden-three"]),
      signingGuard: Boolean(flags["signing-guard"]),
      blurbText: resolveBlurbText(flags),
      aigcGuard: Boolean(flags["aigc-guard"]),
      aigcThreshold: flags.threshold ? Number(flags.threshold) : undefined,
      strict: Boolean(flags.strict),
      reference: flags.reference
        ? JSON.parse(fs.readFileSync(path.resolve(flags.reference), "utf8"))
        : null,
    });

    if (flags.format === "md") {
      console.log(
        formatAuditMarkdown(report, {
          lang: typeof flags.lang === "string" ? flags.lang : "zh",
          fileName: path.basename(filePath),
        })
      );
    } else {
      console.log(JSON.stringify(report, null, 2));
    }
    process.exitCode = report.pass ? 0 : 1;
    return;
  }

  if (command === "packet") {
    if (typeof flags.ledger !== "string" || flags.chapter == null || flags.chapter === true) {
      console.error("Error: --ledger <ledger.json> and --chapter <n> are required for packet.");
      process.exit(2);
    }
    const ledgerAbsPath = path.resolve(flags.ledger);
    if (!fs.existsSync(ledgerAbsPath)) {
      console.error(`Error: Ledger file not found: ${ledgerAbsPath}`);
      process.exit(2);
    }
    if (flags.prev === true) {
      console.error("Error: --prev requires a <prev.md> file path.");
      process.exit(2);
    }
    let prevText = "";
    if (typeof flags.prev === "string") {
      const prevAbsPath = path.resolve(flags.prev);
      if (!fs.existsSync(prevAbsPath)) {
        console.error(`Error: Previous chapter file not found: ${prevAbsPath}`);
        process.exit(2);
      }
      prevText = fs.readFileSync(prevAbsPath, "utf8");
    }
    if (flags["self-anchor"] === true) {
      console.error("Error: --self-anchor requires at least one <file.md|dir> path.");
      process.exit(2);
    }
    const rawSelfAnchors = [].concat(flags["self-anchor"] || []);
    let selfAnchorTexts;
    if (rawSelfAnchors.length > 0) {
      for (const item of rawSelfAnchors) {
        const absSelf = path.resolve(item);
        if (!fs.existsSync(absSelf)) {
          console.error(`Error: Self-anchor path not found: ${absSelf}`);
          process.exit(2);
        }
      }
      const selfFiles = collectTextFiles(rawSelfAnchors);
      if (selfFiles.length === 0) {
        console.error("Error: No .md or .txt files found in --self-anchor path(s).");
        process.exit(2);
      }
      selfAnchorTexts = selfFiles.map((f) => fs.readFileSync(f, "utf8"));
    }

    const ledger = JSON.parse(fs.readFileSync(ledgerAbsPath, "utf8"));
    const project = resolveProject(flags, ledgerAbsPath);
    const activeCharacters =
      typeof flags["active-characters"] === "string"
        ? flags["active-characters"]
            .split(/[,;\s]+/u)
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;
    const packet = compileBoundaryPacket(ledger, Number(flags.chapter), prevText, {
      activeCharacters,
      maxIdleChapters: flags["max-idle"] ? Number(flags["max-idle"]) : undefined,
      includeClosedForeshadowing: Boolean(flags["include-closed"]),
      withAnchor: Boolean(flags["with-anchor"] || (selfAnchorTexts && selfAnchorTexts.length > 0)),
      selfAnchorTexts,
      genre:
        typeof flags.genre === "string"
          ? flags.genre
          : project?.genre || ledger.genre || undefined,
      subgenre:
        typeof flags.subgenre === "string"
          ? flags.subgenre
          : typeof flags.genre === "string" && flags.genre.includes(":")
            ? undefined
            : project?.subgenre || ledger.subgenre || undefined,
    });
    if (flags["with-cards"] || typeof flags["card-tag"] === "string") {
      const projectDir = project ? path.dirname(project.path) : path.dirname(ledgerAbsPath);
      const mergedCards = loadCardLibraries({ projectDir });
      const resolvedGenre =
        typeof flags.genre === "string"
          ? flags.genre.split(":")[0]
          : project?.genre || ledger.genre || "";
      packet.personalCraftCards = queryCraftCards(mergedCards, {
        sceneTag: typeof flags["card-tag"] === "string" ? flags["card-tag"] : "",
        genre: resolvedGenre,
        limit: flags["card-limit"] ? Number(flags["card-limit"]) : 3,
      });
    }
    console.log(JSON.stringify(packet, null, 2));
    return;
  }

  if (command === "verify-review") {
    const [chapterPath, reviewPath] = positional;
    if (!chapterPath || !reviewPath) {
      console.error("Error: Provide both <chapter.md> and <review.json>.");
      process.exit(2);
    }
    const chapterText = fs.readFileSync(path.resolve(chapterPath), "utf8");
    const reviewJson = JSON.parse(
      fs.readFileSync(path.resolve(reviewPath), "utf8")
    );
    const validation = validateEvidenceReview(chapterText, reviewJson);
    console.log(JSON.stringify(validation, null, 2));
    process.exitCode = validation.valid ? 0 : 1;
    return;
  }

  if (command === "calibrate") {
    const files = collectTextFiles(positional);
    if (files.length === 0) {
      console.error("Error: No .md/.txt files found for calibrate.");
      process.exit(2);
    }
    const texts = files.map((f) => fs.readFileSync(f, "utf8"));
    const reference = calibrateReference(texts, { label: flags.label || "" });
    const output = JSON.stringify(reference, null, 2);
    if (flags.out) {
      fs.writeFileSync(path.resolve(flags.out), output + "\n");
      console.error(`Wrote ${reference.sampleCount} samples to ${flags.out} (reliable: ${reference.reliable})`);
    } else {
      console.log(output);
    }
    return;
  }

  if (command === "review-save") {
    const [chapterPath, reviewPath] = positional;
    if (!chapterPath || !reviewPath) {
      console.error("Error: Provide both <chapter.md> and <review.json>.");
      process.exit(2);
    }
    const payload = JSON.parse(fs.readFileSync(path.resolve(reviewPath), "utf8"));
    const result = saveReview(path.resolve(chapterPath), payload, {
      kind: typeof flags.kind === "string" ? flags.kind : "review",
      dir: typeof flags.dir === "string" ? path.resolve(flags.dir) : undefined,
      force: Boolean(flags.force),
      reviewerModel: typeof flags.model === "string" ? flags.model : null,
      writerModel: typeof flags["writer-model"] === "string" ? flags["writer-model"] : null,
    });
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = result.saved ? 0 : 1;
    return;
  }

  if (command === "review-stats") {
    const inputs = positional.length > 0 ? positional : ["."];
    const files = [];
    const walk = (p) => {
      const abs = path.resolve(p);
      if (!fs.existsSync(abs)) return;
      if (fs.statSync(abs).isDirectory()) {
        for (const entry of fs.readdirSync(abs)) walk(path.join(abs, entry));
      } else if (abs.endsWith(".json")) {
        files.push(abs);
      }
    };
    inputs.forEach(walk);
    const stats = summarizeReviews(files);
    if (flags.json) {
      console.log(JSON.stringify(stats, null, 2));
    } else {
      for (const r of stats.records) {
        const models = `reviewer=${r.reviewerModel || "?"} writer=${r.writerModel || "?"}`;
        console.log(`${r.savedAt}  ${r.chapter}  ${r.kind}  ${models}  ${JSON.stringify(r.counts)}`);
      }
      for (const t of stats.trends) {
        const notes = [t.textChanged ? "" : "text unchanged", t.reviewerChanged ? "reviewer model changed" : ""].filter(Boolean).join(", ");
        console.log(`trend ${t.chapter} ${t.kind}: ${JSON.stringify(t.delta)}${notes ? ` (${notes})` : ""}`);
      }
    }
    return;
  }

  if (command === "eval-pack") {
    const aFiles = collectTextFiles([].concat(flags.a || []));
    const bFiles = collectTextFiles([].concat(flags.b || []));
    if (aFiles.length === 0 || bFiles.length === 0 || typeof flags.out !== "string") {
      console.error("Error: eval-pack needs --a, --b and --out.");
      process.exit(2);
    }
    const pack = buildBlindPack(aFiles, bFiles, {
      seed: flags.seed ? Number(flags.seed) : undefined,
      labelA: typeof flags["label-a"] === "string" ? flags["label-a"] : "A",
      labelB: typeof flags["label-b"] === "string" ? flags["label-b"] : "B",
      modelA: typeof flags["model-a"] === "string" ? flags["model-a"] : null,
      modelB: typeof flags["model-b"] === "string" ? flags["model-b"] : null,
    });
    if (pack.pairs.length === 0) {
      console.error("Error: No chapter pairs matched between --a and --b (match by the first number in file names).");
      process.exit(2);
    }
    const instructionsPath = path.resolve(rootDir, "resources/eval/blind-read-instructions.md");
    const written = writeBlindPack(pack, path.resolve(flags.out), {
      instructions: fs.existsSync(instructionsPath) ? fs.readFileSync(instructionsPath, "utf8") : "",
    });
    console.log(JSON.stringify({ ...written, seed: pack.seed, unpaired: pack.unpaired }, null, 2));
    return;
  }

  if (command === "eval-score") {
    if (typeof flags.key !== "string" || positional.length === 0) {
      console.error("Error: eval-score needs --key <key.json> and at least one ballot.json.");
      process.exit(2);
    }
    const key = JSON.parse(fs.readFileSync(path.resolve(flags.key), "utf8"));
    const ballots = positional.map((f) => JSON.parse(fs.readFileSync(path.resolve(f), "utf8")));
    const score = scoreBallots(key, ballots, {
      texts: loadPairTexts(key),
      includeModel: Boolean(flags["include-model"]),
      includeUnspecified: Boolean(flags["include-unspecified"]),
    });
    for (const w of score.warnings) console.error(`[inkbone] ${w}`);
    console.log(JSON.stringify(score, null, 2));
    return;
  }

  if (command === "rule-stats") {
    const humanFiles = collectTextFiles([].concat(flags.human || []));
    const aiFiles = collectTextFiles([].concat(flags.ai || []));
    if (humanFiles.length === 0 || aiFiles.length === 0) {
      console.error("Error: rule-stats needs both --human and --ai inputs.");
      process.exit(2);
    }
    const project = resolveProject(flags, aiFiles[0]);
    const read = (f) => fs.readFileSync(f, "utf8");
    const stats = computeRuleStats(humanFiles.map(read), aiFiles.map(read), {
      genre: typeof flags.genre === "string" ? flags.genre : project?.genre || null,
      projectRules: project ? project.rules : null,
    });
    if (flags.json) {
      console.log(JSON.stringify(stats, null, 2));
    } else {
      console.log(formatRuleStatsMarkdown(stats, { all: Boolean(flags.all) }));
    }
    return;
  }

  if (command === "mine") {
    const aiFiles = collectTextFiles([].concat(flags.ai || []));
    const humanFiles = collectTextFiles([].concat(flags.human || []));
    if (aiFiles.length === 0 || humanFiles.length === 0) {
      console.error("Error: mine needs both --ai and --human inputs.");
      process.exit(2);
    }
    const read = (f) => fs.readFileSync(f, "utf8");
    const vocabFiles = collectTextFiles([].concat(flags.vocab || []));
    const result = mineOverusedPhrases(aiFiles.map(read), humanFiles.map(read), {
      vocabTexts: vocabFiles.map(read),
      top: flags.top ? Number(flags.top) : undefined,
      minRatio: flags["min-ratio"] ? Number(flags["min-ratio"]) : undefined,
    });
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  if (command === "signing-check") {
    if (positional.length === 0) {
      console.error("Error: Provide <ch1.md> or <directory> for signing-check.");
      process.exit(2);
    }
    const report = checkSigningFiles(positional, {
      blurbPath: typeof flags.blurb === "string" ? flags.blurb : undefined,
    });
    if (flags.json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(formatSigningMarkdown(report));
    }
    process.exitCode = report.pass ? 0 : 1;
    return;
  }

  if (command === "aigc-check") {
    if (positional.length === 0) {
      console.error("Error: Provide at least one <file.md> or <directory> for aigc-check.");
      process.exit(2);
    }
    const project = resolveProject(flags, positional[0]);
    const ledgerPath = flags.ledger
      ? path.resolve(flags.ledger)
      : !flags["no-ledger"] && project?.ledgerFile && fs.existsSync(project.ledgerFile)
        ? project.ledgerFile
        : null;
    const ledger = ledgerPath
      ? JSON.parse(fs.readFileSync(ledgerPath, "utf8"))
      : null;
    const { names: charNames } = collectCharacterNames(ledger, []);
    const exemptTerms = [
      ...charNames,
      ...(project?.rules?.whitelistLiterals || []),
    ];
    const batch = checkFilesAigcRisk(positional, {
      threshold: flags.threshold ? Number(flags.threshold) : 0.5,
      exemptTerms,
    });
    if (flags.json) {
      console.log(JSON.stringify(batch, null, 2));
    } else {
      console.log(formatAigcCheckMarkdown(batch));
    }
    process.exitCode = batch.pass ? 0 : 1;
    return;
  }

  if (command === "detect") {
    const filePath = positional[0];
    if (!filePath) {
      console.error("Error: Missing <file.md> argument for detect.");
      process.exit(2);
    }
    const absPath = path.resolve(filePath);
    const text = fs.readFileSync(absPath, "utf8");
    let lineRange = null;
    if (typeof flags.lines === "string" && flags.lines.includes("-")) {
      const [s, e] = flags.lines.split("-").map((n) => Number(n.trim()));
      if (Number.isFinite(s) && Number.isFinite(e) && s >= 1 && e >= s) {
        lineRange = [s, e];
      }
    }
    const report = await detectWithZhuque(text, {
      startDir: path.dirname(absPath),
      lineRange,
      noCache: Boolean(flags["no-cache"]),
      threshold: flags.threshold ? Number(flags.threshold) : 0.5,
    });
    const output = flags.full
      ? report
      : {
          file: path.basename(absPath),
          pass: report.pass,
          cached: report.cached,
          lineSpan: report.lineSpan,
          inputChars: report.inputChars,
          tokenUsage: report.tokenUsage,
          humanPct: report.humanPct,
          suspectedPct: report.suspectedPct,
          aiPct: report.aiPct,
          softmaxConfidence: report.softmaxConfidence,
          segments: report.segments,
          flaggedWindowCount: report.flaggedWindowCount,
          flaggedWindows: report.flaggedWindows,
          fineWindows: report.fineWindows.map((w) => ({
            order: w.order,
            lines: `${w.startLine}-${w.endLine}`,
            aigc: w.aigc,
            preview: w.preview,
          })),
        };
    console.log(JSON.stringify(output, null, 2));
    process.exit(report.pass ? 0 : 1);
  }

  if (command === "benchmark") {
    const extraFiles = discoverBenchmarkEntries(
      typeof flags.manifest === "string" ? flags.manifest : null
    );
    const rows = runCorpusBenchmark({ extraFiles, corpusPath: flags.corpus || null });
    if (flags.json) {
      console.log(JSON.stringify(rows, null, 2));
    } else {
      console.log(formatBenchmarkMarkdown(rows));
    }
    return;
  }

  if (command === "import-ledger") {
    if (positional.length === 0) {
      console.error(
        "Error: Provide at least one <file.md> or <directory> for import-ledger."
      );
      process.exit(2);
    }
    const mergeFlag =
      typeof flags.merge === "string"
        ? flags.merge
        : typeof flags.ledger === "string"
          ? flags.ledger
          : null;
    let existingLedger = null;
    if (mergeFlag) {
      const mergePath = path.resolve(mergeFlag);
      if (!fs.existsSync(mergePath)) {
        console.error(`Error: Merge ledger file not found: ${mergePath}`);
        process.exit(2);
      }
      existingLedger = JSON.parse(fs.readFileSync(mergePath, "utf8"));
    }
    const imported = importLedgerFromChapters(positional, {
      existingLedger,
      projectTitle: typeof flags.title === "string" ? flags.title : undefined,
      autoPopulateCharacters: Boolean(flags["auto-characters"]),
    });
    if (typeof flags.out === "string") {
      const outPath = path.resolve(flags.out);
      fs.writeFileSync(outPath, JSON.stringify(imported.ledger, null, 2) + "\n");
      console.log(
        JSON.stringify({ out: outPath, stats: imported.stats }, null, 2)
      );
    } else {
      console.log(JSON.stringify(imported, null, 2));
    }
    return;
  }

  if (command === "normalize") {
    if (positional.length === 0) {
      console.error(
        "Error: Provide at least one <file.md> or <directory> for normalize."
      );
      process.exit(2);
    }
    const project = resolveProject(flags, positional[0]);
    const report = normalizeFiles(positional, {
      check: Boolean(flags.check),
      stripMarkdownEmphasis: Boolean(flags["strip-bold"]),
      fixNarrationEmDash: Boolean(flags["fix-emdash"]),
      whitelistLiterals: project?.rules?.whitelistLiterals || [],
    });
    console.log(JSON.stringify(report, null, 2));
    process.exitCode = report.pass ? 0 : 1;
    return;
  }

  if (command === "check-outline") {
    if (positional.length === 0) {
      console.error(
        "Error: Provide at least one <outline.md> or <directory> for check-outline."
      );
      process.exit(2);
    }
    const files = collectTextFiles(positional);
    if (files.length === 0) {
      console.error("Error: No .md or .txt outline files found.");
      process.exit(2);
    }
    const results = files.map((absPath) => {
      const text = fs.readFileSync(absPath, "utf8");
      const check = checkOutlineContract(text);
      return {
        file: path.basename(absPath),
        path: absPath,
        ...check,
      };
    });
    const allPass = results.every((r) => r.pass);
    console.log(
      JSON.stringify(
        {
          pass: allPass,
          filesScanned: results.length,
          failingCount: results.filter((r) => !r.pass).length,
          files: results,
        },
        null,
        2
      )
    );
    process.exitCode = allPass ? 0 : 1;
    return;
  }

  if (command === "check-ledger") {
    const ledgerArg = positional[0] || flags.ledger;
    if (!ledgerArg || typeof ledgerArg !== "string") {
      console.error("Error: Provide <ledger.json> path for check-ledger.");
      process.exit(2);
    }
    const ledgerPath = path.resolve(ledgerArg);
    if (!fs.existsSync(ledgerPath)) {
      console.error(`Error: Ledger file not found: ${ledgerPath}`);
      process.exit(2);
    }
    const ledger = JSON.parse(fs.readFileSync(ledgerPath, "utf8"));
    const report = validateLedger(ledger, {
      currentChapter: flags.current ? Number(flags.current) : undefined,
      overdueThreshold: flags.overdue ? Number(flags.overdue) : undefined,
    });
    console.log(JSON.stringify(report, null, 2));
    process.exitCode = report.pass ? 0 : 1;
    return;
  }

  if (command === "draft-settle") {
    const chapterArg = positional[0];
    if (!chapterArg) {
      console.error(
        "Error: Provide <chapter.md> and --ledger <ledger.json> for draft-settle."
      );
      process.exit(2);
    }
    if (flags.ledger === true) {
      console.error("Error: --ledger requires a <ledger.json> path.");
      process.exit(2);
    }
    if (flags.out === true) {
      console.error("Error: --out requires an output <patch.json> path.");
      process.exit(2);
    }
    if (flags.chapter === true) {
      console.error("Error: --chapter requires a positive integer chapter number.");
      process.exit(2);
    }
    const absChapter = path.resolve(chapterArg);
    if (!fs.existsSync(absChapter)) {
      console.error(`Error: Chapter file not found: ${absChapter}`);
      process.exit(2);
    }
    const project = resolveProject(flags, absChapter);
    const ledgerPath =
      typeof flags.ledger === "string"
        ? path.resolve(flags.ledger)
        : !flags["no-ledger"] && project?.ledgerFile
          ? project.ledgerFile
          : null;
    if (!ledgerPath) {
      console.error(
        "Error: Provide --ledger <ledger.json> (or configure ledgerFile in novel.json) for draft-settle."
      );
      process.exit(2);
    }
    if (!fs.existsSync(ledgerPath)) {
      console.error(`Error: Ledger file not found: ${ledgerPath}`);
      process.exit(2);
    }
    let explicitChap;
    if (flags.chapter !== undefined) {
      const parsedChap = Number(flags.chapter);
      if (!Number.isInteger(parsedChap) || parsedChap < 1) {
        console.error(
          `Error: --chapter must be a positive integer >= 1 (received "${flags.chapter}").`
        );
        process.exit(2);
      }
      explicitChap = parsedChap;
    }
    const outPath = typeof flags.out === "string" ? path.resolve(flags.out) : undefined;
    const draft = draftSettlementFromFile(absChapter, ledgerPath, {
      chapterNumber: explicitChap,
      title: typeof flags.title === "string" ? flags.title : undefined,
      outPath,
    });
    if (outPath) {
      console.error(`[inkbone] wrote settlement draft: ${outPath}`);
    }
    console.log(JSON.stringify(draft, null, 2));
    return;
  }

  if (command === "settle") {
    const ledgerArg = typeof flags.ledger === "string" ? flags.ledger : positional[0];
    const patchArg = typeof flags.patch === "string" ? flags.patch : positional[1];
    if (!ledgerArg || !patchArg) {
      console.error("Error: Provide --ledger <ledger.json> and --patch <settlement.json> for settle.");
      process.exit(2);
    }
    const ledgerPath = path.resolve(ledgerArg);
    const patchPath = path.resolve(patchArg);
    if (!fs.existsSync(ledgerPath)) {
      console.error(`Error: Ledger file not found: ${ledgerPath}`);
      process.exit(2);
    }
    if (!fs.existsSync(patchPath)) {
      console.error(`Error: Settlement patch file not found: ${patchPath}`);
      process.exit(2);
    }
    const ledger = JSON.parse(fs.readFileSync(ledgerPath, "utf8"));
    const patch = JSON.parse(fs.readFileSync(patchPath, "utf8"));
    const isBatch =
      Boolean(flags.batch) ||
      Array.isArray(patch) ||
      Array.isArray(patch?.patches);
    const settled = isBatch
      ? applyBatchSettlement(ledger, patch)
      : applyChapterSettlement(ledger, patch);
    const dryRun = Boolean(flags["dry-run"]);
    if (!dryRun) {
      fs.writeFileSync(ledgerPath, JSON.stringify(settled.ledger, null, 2) + "\n");
    }
    const latestChap = isBatch
      ? Math.max(...(settled.batchDiff.chapters || [0]))
      : settled.diff.chapterNumber;
    const health = validateLedger(settled.ledger, {
      currentChapter: latestChap > 0 ? latestChap : undefined,
    });
    console.log(
      JSON.stringify(
        {
          ledgerPath,
          wroteFile: !dryRun,
          ...(isBatch ? { batchDiff: settled.batchDiff } : { diff: settled.diff }),
          health,
        },
        null,
        2
      )
    );
    process.exitCode = health.pass ? 0 : 1;
    return;
  }

  if (command === "backfill-prompt") {
    if (positional.length === 0) {
      console.error("Error: Provide at least one <file.md> or <directory> for backfill-prompt.");
      process.exit(2);
    }
    const project = resolveProject(flags, positional[0]);
    const ledgerPath = flags.ledger
      ? path.resolve(flags.ledger)
      : project?.ledgerFile && fs.existsSync(project.ledgerFile)
        ? project.ledgerFile
        : null;
    const ledger = ledgerPath ? JSON.parse(fs.readFileSync(ledgerPath, "utf8")) : {};
    const files = collectTextFiles(positional);
    const entries = files.map((filePath) => {
      const text = fs.readFileSync(filePath, "utf8");
      const parsed = parseChapterNumberAndTitle(filePath, text);
      return {
        filePath,
        name: path.basename(filePath),
        chapterNumber: parsed.chapterNumber,
        title: parsed.title,
        text,
      };
    });
    const built = buildLedgerBackfillPrompts(entries, ledger, {
      batchSize: flags["batch-size"] ? Number(flags["batch-size"]) : 5,
      limit: flags.limit ? Number(flags.limit) : undefined,
      includeAll: Boolean(flags.all),
    });
    if (flags.json) {
      console.log(JSON.stringify(built, null, 2));
    } else if (built.batches.length === 0) {
      console.log("All scanned chapters already have non-empty coreSummary in ledger.");
    } else {
      console.log(built.batches.map((b) => b.prompt).join("\n\n---\n\n"));
    }
    return;
  }

  if (command === "rewrite-prompt") {
    const filePath = positional[0];
    if (!filePath) {
      console.error("Error: Missing <file.md> argument for rewrite-prompt.");
      process.exit(2);
    }
    const text = fs.readFileSync(path.resolve(filePath), "utf8");
    const project = resolveProject(flags, filePath);
    const ledgerPath = flags.ledger
      ? path.resolve(flags.ledger)
      : !flags["no-ledger"] && project?.ledgerFile && fs.existsSync(project.ledgerFile)
        ? project.ledgerFile
        : null;
    const ledger = ledgerPath ? JSON.parse(fs.readFileSync(ledgerPath, "utf8")) : null;
    const report = auditChapterText(text, {
      genre: typeof flags.genre === "string" ? flags.genre : project?.genre || null,
      subgenre:
        typeof flags.subgenre === "string"
          ? flags.subgenre
          : typeof flags.genre === "string" && flags.genre.includes(":")
            ? null
            : project?.subgenre || null,
      presetName: typeof flags.preset === "string" ? flags.preset : project?.preset || null,
      customGates: project?.customGates || null,
      variant: typeof flags.variant === "string" ? flags.variant : project?.variant || "auto",
      projectRules: project ? project.rules : null,
      ledger,
      chapterNumber: flags.chapter ? Number(flags.chapter) : null,
      skipLengthGate: Boolean(flags["skip-length"]),
      signingGuard: Boolean(flags["signing-guard"]),
      blurbText: resolveBlurbText(flags),
      aigcGuard: Boolean(flags["aigc-guard"]),
      aigcThreshold: flags.threshold ? Number(flags.threshold) : undefined,
      strict: Boolean(flags.strict),
    });
    const built = buildTargetedRewritePrompt(text, report, {
      lang: typeof flags.lang === "string" ? flags.lang : "zh",
    });
    if (flags.json) {
      console.log(JSON.stringify(built, null, 2));
    } else {
      console.log(built.prompt);
    }
    return;
  }

  if (command === "style-profile") {
    const files = collectTextFiles(positional);
    if (files.length === 0) {
      console.error("Error: Provide at least one <file.md> or <directory> for style-profile.");
      process.exit(2);
    }
    const texts = files.map((f) => fs.readFileSync(f, "utf8"));
    const profile = analyzeStyleProfile(texts, {
      label: typeof flags.label === "string" ? flags.label : "",
    });
    if (typeof flags.out === "string") {
      fs.writeFileSync(path.resolve(flags.out), JSON.stringify(profile, null, 2) + "\n");
      console.error(`Wrote style profile (${profile.sampleCount} samples) to ${flags.out}`);
    }
    if (flags.json) {
      console.log(JSON.stringify(profile, null, 2));
    } else {
      console.log(
        formatStyleProfileMarkdown(profile, {
          lang: typeof flags.lang === "string" ? flags.lang : "zh",
        })
      );
    }
    return;
  }

  if (command === "export") {
    if (flags.platforms) {
      console.log(JSON.stringify(listPlatforms(), null, 2));
      return;
    }
    if (positional.length === 0) {
      console.error("Error: Provide at least one <file.md> or <directory> for export.");
      process.exit(2);
    }
    const project = resolveProject(flags, positional[0]);
    const indentOpt = flags.indent ? true : flags["no-indent"] ? false : undefined;
    const outlineFlag = Array.isArray(flags.outline) ? flags.outline[0] : flags.outline;
    const report = exportChapters(positional, {
      platform: typeof flags.platform === "string" ? flags.platform : "qidian",
      outDir: typeof flags.out === "string" ? flags.out : undefined,
      mergeOut: typeof flags["merge-out"] === "string" ? flags["merge-out"] : undefined,
      docxOut: typeof flags["docx-out"] === "string" ? flags["docx-out"] : undefined,
      zipOut: typeof flags["zip-out"] === "string" ? flags["zip-out"] : undefined,
      outlinePath: typeof outlineFlag === "string" ? outlineFlag : undefined,
      bookTitle:
        typeof flags.title === "string"
          ? flags.title
          : project?.raw?.projectTitle || undefined,
      indent: indentOpt,
      check: Boolean(flags.check),
      whitelistLiterals: project?.rules?.whitelistLiterals || [],
    });
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  if (command === "rename") {
    const pairs = [];
    if (typeof flags.map === "string") {
      const mapPath = path.resolve(flags.map);
      if (!fs.existsSync(mapPath)) {
        console.error(`Error: Rename map file not found: ${mapPath}`);
        process.exit(2);
      }
      const parsedMap = JSON.parse(fs.readFileSync(mapPath, "utf8"));
      if (Array.isArray(parsedMap)) {
        pairs.push(...parsedMap);
      } else if (parsedMap && typeof parsedMap === "object") {
        for (const [k, v] of Object.entries(parsedMap)) {
          pairs.push({ from: k, to: v });
        }
      }
    }
    if (typeof flags.from === "string" && typeof flags.to === "string") {
      pairs.push({ from: flags.from, to: flags.to });
    }
    for (const spec of [].concat(flags.pair || [])) {
      const eqIdx = String(spec).indexOf("=");
      if (eqIdx <= 0) {
        console.error(`Error: Invalid --pair "${spec}" (expected old=new).`);
        process.exit(2);
      }
      pairs.push({
        from: String(spec).slice(0, eqIdx),
        to: String(spec).slice(eqIdx + 1),
      });
    }
    if (pairs.length === 0) {
      console.error(
        "Error: Provide --from <old> --to <new>, --pair <old=new>, or --map <rename.json> for rename."
      );
      process.exit(2);
    }
    const targets = positional.length > 0 ? positional : ["."];
    const report = renameAcrossProject(targets, pairs, {
      projectPath: typeof flags.project === "string" ? flags.project : undefined,
      ledgerPath: typeof flags.ledger === "string" ? flags.ledger : undefined,
      dryRun: Boolean(flags["dry-run"]),
      force: Boolean(flags.force),
      allowSingleChar: Boolean(flags["allow-single-char"] || flags.force),
      recordDeprecated: !flags["no-deprecated"],
    });
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  if (command === "verify-rewrite") {
    const [beforePath, afterPath] = positional;
    if (!beforePath || !afterPath) {
      console.error("Error: Provide <before.md> and <after.md> for verify-rewrite.");
      process.exit(2);
    }
    const report = verifyRewriteFiles(beforePath, afterPath, {
      targetLines: typeof flags.lines === "string" ? flags.lines : undefined,
      targetsPath: typeof flags.targets === "string" ? flags.targets : undefined,
      lockedLines:
        typeof flags["locked-lines"] === "string"
          ? flags["locked-lines"]
          : undefined,
      ledgerPath: typeof flags.ledger === "string" ? flags.ledger : undefined,
      noLedger: Boolean(flags["no-ledger"]),
      noProject: Boolean(flags["no-project"]),
      chapterNumber: flags.chapter ? Number(flags.chapter) : undefined,
      requiredAnchors: Array.isArray(flags.anchor) ? flags.anchor : undefined,
      strict: Boolean(flags.strict),
    });
    if (flags.format === "md") {
      console.log(formatRewriteVerifyMarkdown(report));
    } else {
      console.log(JSON.stringify(report, null, 2));
    }
    process.exitCode = report.pass ? 0 : 1;
    return;
  }

  if (command === "council-pack") {
    const chapterPath = positional[0];
    if (!chapterPath) {
      console.error("Error: Provide <chapter.md> for council-pack.");
      process.exit(2);
    }
    const project = resolveProject(flags, chapterPath);
    const pack = buildCouncilPackFromFile(chapterPath, {
      genre:
        typeof flags.genre === "string"
          ? flags.genre
          : project?.genre || "general-clean",
      subgenre:
        typeof flags.subgenre === "string"
          ? flags.subgenre
          : typeof flags.genre === "string" && flags.genre.includes(":")
            ? undefined
            : project?.subgenre || undefined,
      roles: typeof flags.roles === "string" ? flags.roles : undefined,
      outDir: typeof flags.out === "string" ? flags.out : undefined,
    });
    if (flags.json || !flags.out) {
      console.log(JSON.stringify(pack, null, 2));
    } else {
      console.log(
        JSON.stringify(
          {
            file: pack.file,
            roleCount: pack.roleCount,
            writtenFiles: pack.writtenFiles,
          },
          null,
          2
        )
      );
    }
    return;
  }

  if (command === "council-merge") {
    const [chapterPath, ...ballotPaths] = positional;
    if (!chapterPath || ballotPaths.length === 0) {
      console.error(
        "Error: Provide <chapter.md> and at least one <ballot.json> for council-merge."
      );
      process.exit(2);
    }
    const merged = mergeCouncilBallotFiles(chapterPath, ballotPaths, {
      outPath: typeof flags.out === "string" ? flags.out : undefined,
      json: Boolean(flags.json),
    });
    if (flags.json) {
      console.log(JSON.stringify(merged, null, 2));
    } else {
      console.log(formatCouncilPlanMarkdown(merged));
    }
    return;
  }

  if (command === "lock-green") {
    const chapterPath = positional[0];
    if (!chapterPath) {
      console.error("Error: Provide <chapter.md> for lock-green.");
      process.exit(2);
    }
    if (flags["apply-patch"] === true) {
      console.error("Error: --apply-patch requires a <patch.md|json> file path.");
      process.exit(2);
    }
    if (flags["patch-out"] === true) {
      console.error("Error: --patch-out requires an output file path.");
      process.exit(2);
    }
    if (typeof flags["patch-out"] === "string" && typeof flags["apply-patch"] !== "string") {
      console.error("Error: --patch-out requires --apply-patch <patch.md|json>.");
      process.exit(2);
    }
    const project = resolveProject(flags, chapterPath);
    const ledgerPath = flags.ledger
      ? path.resolve(flags.ledger)
      : !flags["no-ledger"] && project?.ledgerFile && fs.existsSync(project.ledgerFile)
        ? project.ledgerFile
        : null;
    const ledger = ledgerPath
      ? JSON.parse(fs.readFileSync(ledgerPath, "utf8"))
      : null;
    const { names: charNames } = collectCharacterNames(ledger, []);
    const exemptTerms = [
      ...charNames,
      ...(project?.rules?.whitelistLiterals || []),
    ];
    const plan = await runGreenLockForFile(chapterPath, {
      segments: typeof flags.segments === "string" ? flags.segments : undefined,
      reportFile:
        typeof flags["report-file"] === "string" ? flags["report-file"] : undefined,
      threshold: flags.threshold !== undefined ? Number(flags.threshold) : 0.5,
      lockThreshold:
        flags["lock-threshold"] !== undefined ? Number(flags["lock-threshold"]) : undefined,
      minLockedIslandChars:
        flags["min-island"] !== undefined ? Number(flags["min-island"]) : undefined,
      maxCharDriftRatio:
        flags["max-drift"] !== undefined ? Number(flags["max-drift"]) : undefined,
      applyPatchPath:
        typeof flags["apply-patch"] === "string" ? flags["apply-patch"] : undefined,
      patchOutPath:
        typeof flags["patch-out"] === "string" ? flags["patch-out"] : undefined,
      noCache: Boolean(flags["no-cache"]),
      exemptTerms,
      outPath: typeof flags.out === "string" ? flags.out : undefined,
      json: Boolean(flags.json),
    });
    if (flags.json) {
      console.log(JSON.stringify(plan, null, 2));
    } else {
      console.log(formatGreenLockMarkdown(plan));
    }
    return;
  }

  if (command === "seal-volume") {
    const ledgerArg = typeof flags.ledger === "string" ? flags.ledger : positional[0];
    if (!ledgerArg || flags.volume == null || flags.to == null) {
      console.error(
        "Error: seal-volume requires --ledger <ledger.json>, --volume <n>, and --to <endChapter>."
      );
      process.exit(2);
    }
    const ledgerPath = path.resolve(ledgerArg);
    if (!fs.existsSync(ledgerPath)) {
      console.error(`Error: Ledger file not found: ${ledgerPath}`);
      process.exit(2);
    }
    const ledger = JSON.parse(fs.readFileSync(ledgerPath, "utf8"));
    const sealed = sealLedgerVolume(ledger, {
      volumeNumber: Number(flags.volume),
      title: typeof flags.title === "string" ? flags.title : undefined,
      fromChapter: flags.from != null ? Number(flags.from) : undefined,
      toChapter: Number(flags.to),
      summary: typeof flags.summary === "string" ? flags.summary : undefined,
      keepRecentChapters:
        flags["keep-recent"] != null ? Number(flags["keep-recent"]) : undefined,
      dormantAfterChapters:
        flags["dormant-after"] != null ? Number(flags["dormant-after"]) : undefined,
      force: Boolean(flags.force),
    });
    const dryRun = Boolean(flags["dry-run"]);
    if (!dryRun) {
      fs.writeFileSync(ledgerPath, JSON.stringify(sealed.ledger, null, 2) + "\n");
    }
    const health = validateLedger(sealed.ledger);
    console.log(
      JSON.stringify(
        {
          ledgerPath,
          wroteFile: !dryRun,
          sealReport: sealed.sealReport,
          health,
        },
        null,
        2
      )
    );
    process.exitCode = health.pass ? 0 : 1;
    return;
  }

  if (command === "prefs") {
    const sub = positional[0] || "resolve";
    const projectDir =
      typeof flags.project === "string" ? path.resolve(flags.project) : process.cwd();
    const userHomeDir = typeof flags["user-home"] === "string" ? flags["user-home"] : null;

    if (sub === "list") {
      const modes = listWorkflowModes(loadWorkflowPresetsConfig());
      if (flags.json) {
        console.log(JSON.stringify({ modes }, null, 2));
      } else {
        for (const m of modes) {
          console.log(`${m.id} [${m.track}] - ${m.labelEn}`);
        }
      }
      return;
    }

    if (sub === "init") {
      const mode = typeof flags.mode === "string" ? flags.mode : "daily-fast";
      const scope = flags.scope === "project" ? "project" : "user";
      const saved = saveWorkflowPreferences(
        { mode },
        { scope, projectDir: scope === "project" ? projectDir : null, userHomeDir }
      );
      console.log(JSON.stringify(saved, null, 2));
      return;
    }

    if (sub === "resolve") {
      const resolved = resolveEffectivePreferences({ projectDir, userHomeDir });
      console.log(JSON.stringify(resolved, null, 2));
      return;
    }

    console.error(`Unknown prefs subcommand: "${sub}". Use list, resolve, or init.`);
    process.exit(2);
  }

  if (command === "cards") {
    const sub = positional[0] || "list";
    const projectDir =
      typeof flags.project === "string" ? path.resolve(flags.project) : process.cwd();
    const userHomeDir = typeof flags["user-home"] === "string" ? flags["user-home"] : null;

    if (sub === "list") {
      const lib = loadCardLibraries({ projectDir, userHomeDir });
      if (flags.json) {
        console.log(JSON.stringify(lib, null, 2));
      } else {
        console.log(formatCraftCardsMarkdown(lib.cards, "Personal & Project Craft Cards"));
      }
      return;
    }

    if (sub === "query") {
      const lib = loadCardLibraries({ projectDir, userHomeDir });
      const hits = queryCraftCards(lib, {
        sceneTag: typeof flags.scene === "string" ? flags.scene : "",
        genre: typeof flags.genre === "string" ? flags.genre : "",
        query: typeof flags.q === "string" ? flags.q : positional.slice(1).join(" "),
        limit: flags.limit ? Number(flags.limit) : 5,
      });
      if (flags.json) {
        console.log(JSON.stringify({ count: hits.length, cards: hits }, null, 2));
      } else {
        console.log(formatCraftCardsMarkdown(hits, "Matched Craft Cards"));
      }
      return;
    }

    if (sub === "show") {
      const cardId = typeof flags.id === "string" ? flags.id : positional[1];
      if (!cardId) {
        console.error("Error: Provide a card id for `inkbone cards show <id>`.");
        process.exit(2);
      }
      const lib = loadCardLibraries({ projectDir, userHomeDir });
      const found = lib.cards.find((c) => c.id === cardId);
      if (!found) {
        console.error(`Error: Craft card not found: ${cardId}`);
        process.exit(1);
      }
      console.log(flags.json ? JSON.stringify(found, null, 2) : formatCraftCardsMarkdown([found], found.title));
      return;
    }

    if (sub === "add") {
      const fileArg = typeof flags.file === "string" ? flags.file : positional[1];
      if (!fileArg) {
        console.error("Error: Provide --file <card.json> for `inkbone cards add`.");
        process.exit(2);
      }
      const absFile = path.resolve(fileArg);
      if (!fs.existsSync(absFile)) {
        console.error(`Error: Craft card file not found: ${absFile}`);
        process.exit(2);
      }
      const rawCard = JSON.parse(fs.readFileSync(absFile, "utf8"));
      const scope = flags.scope === "user" ? "user" : "project";
      const saved = saveCraftCard(rawCard, { scope, projectDir, userHomeDir });
      console.log(JSON.stringify(saved, null, 2));
      return;
    }

    if (sub === "set-default") {
      const cardId = typeof flags.id === "string" ? flags.id : positional[1];
      if (!cardId) {
        console.error("Error: Provide --id <cardId> for `inkbone cards set-default`.");
        process.exit(2);
      }
      const scope = flags.scope === "user" ? "user" : "project";
      const updated = setDefaultCraftCard(cardId, {
        sceneTag: typeof flags.scene === "string" ? flags.scene : "",
        scope,
        projectDir,
        userHomeDir,
        replace: Boolean(flags.replace),
      });
      console.log(JSON.stringify(updated, null, 2));
      return;
    }

    if (sub === "remove") {
      const cardId = typeof flags.id === "string" ? flags.id : positional[1];
      if (!cardId) {
        console.error("Error: Provide <cardId> for `inkbone cards remove`.");
        process.exit(2);
      }
      const scope = flags.scope === "user" ? "user" : "project";
      const res = removeCraftCard(cardId, { scope, projectDir, userHomeDir });
      console.log(JSON.stringify(res, null, 2));
      process.exitCode = res.removed ? 0 : 1;
      return;
    }

    console.error(`Unknown cards subcommand: "${sub}". Use list, query, show, add, set-default, or remove.`);
    process.exit(2);
  }

  if (command === "mcp") {
    startMcpServer();
    return;
  }

  console.error(`Unknown command: "${command}"`);
  printHelp();
  process.exit(2);
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
