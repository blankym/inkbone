// 零第三方依赖 MCP Server（JSON-RPC 2.0 over stdio），完整实现 Tools(20) + Prompts(11) + Resources(12) 三件套
// 自动兼容 NDJSON 与 Content-Length 两种帧协议
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findProjectConfig, loadProjectConfig } from "./config-loader.mjs";
import { auditChapterText } from "./auditor.mjs";
import { collectCharacterNames } from "./continuity.mjs";
import { compileBoundaryPacket } from "./boundary-compiler.mjs";
import { diagnoseProject } from "./doctor.mjs";
import { normalizeProseText, normalizeFiles } from "./normalizer.mjs";
import { validateEvidenceReview } from "./evidence-validator.mjs";
import {
  validateLedger,
  applyChapterSettlement,
  applyBatchSettlement,
  draftChapterSettlement,
  sealLedgerVolume,
} from "./ledger-manager.mjs";
import { formatAuditMarkdown, formatDoctorMarkdown } from "./formatter.mjs";
import { analyzeStyleProfile, formatStyleProfileMarkdown } from "./style-profiler.mjs";
import { formatChapterForPlatform, exportChapters } from "./exporter.mjs";
import { collectTextFiles } from "./calibrator.mjs";
import {
  scanChapterAigcWindows,
  checkFilesAigcRisk,
  formatAigcCheckMarkdown,
} from "./aigc-guard.mjs";
import {
  evaluateMultiChapterSigning,
  checkSigningFiles,
  formatSigningMarkdown,
} from "./signing-guard.mjs";
import {
  renameInLedger,
  renameInProseText,
  renameAcrossProject,
} from "./renamer.mjs";
import {
  verifyTargetedRewrite,
  verifyRewriteFiles,
  formatRewriteVerifyMarkdown,
} from "./rewrite-guard.mjs";
import {
  buildCouncilPack,
  buildCouncilPackFromFile,
  mergeCouncilBallots,
  mergeCouncilBallotFiles,
  formatCouncilPlanMarkdown,
} from "./council-orchestrator.mjs";
import {
  planGreenLockRewrite,
  applyGreenLockPatches,
  formatGreenLockMarkdown,
} from "./green-lock-planner.mjs";
import {
  loadCardLibraries,
  queryCraftCards,
  saveCraftCard,
  setDefaultCraftCard,
  removeCraftCard,
  formatCraftCardsMarkdown,
} from "./card-library.mjs";
import {
  loadWorkflowPresetsConfig,
  listWorkflowModes,
  resolveEffectivePreferences,
  saveWorkflowPreferences,
} from "./workflow-presets.mjs";

const currentFile = fileURLToPath(import.meta.url);
const rootDir = path.resolve(path.dirname(currentFile), "..");
const pkgPath = path.resolve(rootDir, "package.json");
const SERVER_VERSION = JSON.parse(fs.readFileSync(pkgPath, "utf8")).version || "3.1.0";
const SUPPORTED_PROTOCOL_VERSION = "2024-11-05";

// 11 个阶段提示词清单（暴露为 MCP Prompts，传入 genre 时自动挂载对应流派剧本卡）
const PROMPT_FILES = [
  {
    name: "inkbone/style-architect",
    description: "Stage 0: Define genre register contract, three-tier character voice matrix, and novel.json rules.",
    file: "prompts/00-style-architect.md",
    arguments: [
      { name: "genre", description: "Optional genre pack id (e.g. classical-xianxia, urban-realism)", required: false },
      { name: "premise", description: "Optional novel premise or outline summary", required: false },
    ],
  },
  {
    name: "inkbone/beat-planner",
    description: "Stage 1: Build scene beat sheet and information placement plan before drafting (pauses for approval).",
    file: "prompts/01-beat-planner.md",
    arguments: [
      { name: "genre", description: "Optional genre pack id to attach matching playbook", required: false },
      { name: "chapter", description: "Target chapter number", required: false },
    ],
  },
  {
    name: "inkbone/draft-chapter",
    description: "Stage 2: Render Chinese chapter prose directly from beat sheet with pure genre register and clear subjects.",
    file: "prompts/02-paratactic-renderer.md",
    arguments: [
      { name: "genre", description: "Optional genre pack id to attach matching playbook", required: false },
      { name: "chapter", description: "Target chapter number", required: false },
    ],
  },
  {
    name: "inkbone/targeted-rewriter",
    description: "Stage 4: Perform surgical line-level edits on audit targets and verified review items without rewriting clean prose.",
    file: "prompts/03-targeted-rewriter.md",
    arguments: [
      { name: "genre", description: "Optional genre pack id", required: false },
    ],
  },
  {
    name: "inkbone/evidence-reviewer",
    description: "Stage 3a: Grounded continuity, timeline, physical-logic, and motivation review with verbatim quote enforcement.",
    file: "prompts/04-evidence-reviewer.md",
    arguments: [],
  },
  {
    name: "inkbone/reader-simulator",
    description: "Stage 3b: Dual-persona cold-reader & genre-veteran simulation producing verifiable JSON.",
    file: "prompts/05-reader-simulator.md",
    arguments: [
      { name: "persona", description: "cold or veteran", required: false },
    ],
  },
  {
    name: "inkbone/ledger-importer",
    description: "Stage 6: Reverse-engineer a non-destructive ledger.json from existing chapters without inventing lore.",
    file: "prompts/06-ledger-importer.md",
    arguments: [],
  },
  {
    name: "inkbone/chapter-settler",
    description: "Stage 5: Produce a post-chapter settlement JSON patch to update snapshots, summaries, and foreshadowing.",
    file: "prompts/07-chapter-settler.md",
    arguments: [
      { name: "chapter", description: "Completed chapter number to settle", required: false },
    ],
  },
  {
    name: "inkbone/signing-editor",
    description: "Stage 3c: Simulate a 45-second Qimao/Fanqie commercial signing editor screening Chapter 1 for survival stakes, hate-point, spoiler leaks, and visceral pulse.",
    file: "prompts/08-signing-editor.md",
    arguments: [
      { name: "genre", description: "Optional genre pack id", required: false },
    ],
  },
  {
    name: "inkbone/human-ear-reviewer",
    description: "Stage 3d: Blind human-editor semantic De-AI review catching solo opening dumps, bureaucratic dialogue, camera prop parades, As-You-Know exposition, stage-gesture ping-pong, and turn-based NPCs.",
    file: "prompts/09-human-ear-reviewer.md",
    arguments: [],
  },
  {
    name: "inkbone/reader-council",
    description: "Stage 3e: 5-role independent blind reader council (veteran bookworm, era/craft fact-checker, mother-tongue oral editor, signing chief, cold first reader) producing verbatim-verified JSON ballots.",
    file: "prompts/10-reader-council.md",
    arguments: [
      { name: "genre", description: "Optional genre pack id", required: false },
    ],
  },
];

export const MCP_PROMPTS = PROMPT_FILES.map(({ name, description, arguments: args }) => ({
  name,
  description,
  arguments: args,
}));

// 11 份只读写作知识库资源（9 份题材剧本卡 + 微技法 + 正反例对照）
const GENRE_PLAYBOOK_IDS = [
  "classical-xianxia",
  "historical-court",
  "wuxia-jianghu",
  "mystery-thriller",
  "urban-realism",
  "scifi-wasteland",
  "light-fantasy",
  "romance-emotional",
  "general-clean",
];

const RESOURCE_ENTRIES = [
  ...GENRE_PLAYBOOK_IDS.map((genreId) => ({
    uri: `inkbone://playbooks/${genreId}`,
    name: `Playbook: ${genreId}`,
    description: `Genre craft playbook, tropes to avoid, props, and chapter hooks for ${genreId}.`,
    mimeType: "text/markdown",
    file: `resources/genre_playbooks/${genreId}.md`,
  })),
  {
    uri: "inkbone://craft/micro-techniques",
    name: "Fiction Craft Micro-Techniques & Revision Lookup",
    description: "Action-reaction beats, 80/20 climax framing, multi-purpose foreshadowing, and 9-symptom troubleshooting table.",
    mimeType: "text/markdown",
    file: "resources/micro_techniques.md",
  },
  {
    uri: "inkbone://craft/bad-vs-good-cases",
    name: "14 Before/After Prose Revision Cases",
    description: "Side-by-side examples of cutting micro-action bloat, dialogic panel delivery, oral-storyteller openings, and anti-rebound cadence variety.",
    mimeType: "text/markdown",
    file: "resources/bad_vs_good_cases.md",
  },
  {
    uri: "inkbone://craft/cli-cheatsheet",
    name: "InkBone CLI, Cards & Workflow Presets Cheatsheet",
    description: "On-demand reference for all InkBone CLI commands, ledger hard-guard fields, personal craft card library, and workflow modes.",
    mimeType: "text/markdown",
    file: "resources/cli_cheatsheet.md",
  },
];

export const MCP_RESOURCES = RESOURCE_ENTRIES.map(({ uri, name, description, mimeType }) => ({
  uri,
  name,
  description,
  mimeType,
}));

// 暴露给 MCP 客户端的 18 个结构化工具声明与参数 Schema
export const MCP_TOOLS = [
  {
    name: "inkbone_packet",
    description:
      "Compile a spoiler-safe drafting context packet for chapter N from ledger.json (redacts unrevealed fullTruth, locked futureBlueprints & volumeSummaries, filters closed foreshadowing, scopes characterSnapshots, and optionally attaches genre/scene-mode/self-book cadence anchors).",
    inputSchema: {
      type: "object",
      properties: {
        ledgerPath: { type: "string", description: "Path to ledger.json" },
        ledger: { type: "object", description: "Inline ledger object (alternative to ledgerPath)" },
        chapter: { type: "number", description: "Target chapter number (>= 1)" },
        prevPath: { type: "string", description: "Optional path to previous chapter markdown" },
        prevText: { type: "string", description: "Optional inline previous chapter text" },
        activeCharacters: {
          type: "array",
          items: { type: "string" },
          description: "Optional active character list to prune characterSnapshots",
        },
        maxIdleChapters: {
          type: "number",
          description: "Optional max idle chapters before omitting minor character snapshots",
        },
        includeClosedForeshadowing: { type: "boolean" },
        withAnchor: {
          type: "boolean",
          description: "Attach vernacular genre/subgenre cadence anchor, 4 scene-mode micro-anchors, and spoiler-free self-book anchors",
        },
        selfAnchorPaths: {
          type: "array",
          items: { type: "string" },
          description: "Optional chapter files or directories to extract spoiler-free self-book cadence anchors from",
        },
        selfAnchorTexts: {
          type: "array",
          items: { type: "string" },
          description: "Optional inline chapter texts for self-book cadence anchor extraction",
        },
        genre: { type: "string", description: "Optional genre id for cadence anchor resolution" },
        subgenre: { type: "string", description: "Optional subgenre id for cadence anchor resolution" },
        withCards: { type: "boolean", description: "Attach matching personal/project craft cards from ~/.inkbone/cards and .inkbone/cards" },
        cardSceneTag: { type: "string", description: "Optional sceneTag filter when withCards is enabled (e.g. cold_open, clash_banter)" },
        projectDir: { type: "string", description: "Optional project directory for project-scoped craft cards" },
      },
      required: ["chapter"],
    },
  },
  {
    name: "inkbone_audit",
    description:
      "Run InkBone deterministic chapter audit (ledger boundaries, deceased-character guard, genre & subgenre register, Traditional/Simplified script variant, stock phrases, density tics, degeneration, and subject continuity).",
    inputSchema: {
      type: "object",
      properties: {
        filePath: { type: "string", description: "Path to chapter .md/.txt file" },
        text: { type: "string", description: "Inline chapter prose (alternative to filePath)" },
        genre: { type: "string", description: "Genre pack id or composite genre:subgenre (e.g. urban-realism:era-1980s)" },
        subgenre: { type: "string", description: "Optional subgenre pack id (e.g. era-1980s, folklore-weird, martial-sequence, boudoir-intrigue)" },
        preset: { type: "string", description: "Optional preset id" },
        variant: { type: "string", enum: ["auto", "zh-hans", "zh-hant"], description: "Script variant (default auto)" },
        ledgerPath: { type: "string", description: "Optional path to ledger.json" },
        chapter: { type: "number", description: "Optional chapter number for ledger boundary verification" },
        prevPath: { type: "string", description: "Optional previous chapter path for echo check" },
        outlinePath: { type: "string", description: "Optional chapter outline path for outline-copy check" },
        characterNames: {
          type: "array",
          items: { type: "string" },
          description: "Optional character names for subject continuity check",
        },
        skipLength: { type: "boolean", description: "Skip chapter word-count gate" },
        goldenThree: { type: "boolean", description: "Enable Golden-Three opening retention pacing check" },
        signingGuard: { type: "boolean", description: "Enable Qimao/Fanqie commercial signing readiness gates" },
        blurbText: { type: "string", description: "Optional submission blurb text for bait-and-switch check" },
        blurbPath: { type: "string", description: "Optional submission blurb file path for bait-and-switch check" },
        aigcGuard: { type: "boolean", description: "Enable offline 280-char sliding-window AIGC structural & lexical guard" },
        aigcThreshold: { type: "number", description: "Optional AIGC window risk threshold (default 0.5)" },
        strict: { type: "boolean", description: "Fail on warnings/info too" },
        noProject: { type: "boolean", description: "Ignore upward novel.json discovery" },
        format: { type: "string", enum: ["json", "md"], description: "Output format (default md)" },
        lang: { type: "string", enum: ["zh", "en"], description: "Display language for md format (default zh)" },
      },
    },
  },
  {
    name: "inkbone_doctor",
    description:
      "Recursively diagnose a chapter file or novel folder with automatic project config, genre detection, and optional incremental --chapters filtering.",
    inputSchema: {
      type: "object",
      properties: {
        paths: {
          type: "array",
          items: { type: "string" },
          description: "One or more chapter files or directories",
        },
        genre: { type: "string" },
        subgenre: { type: "string", description: "Optional subgenre id (e.g. era-1980s, martial-sequence)" },
        variant: { type: "string", enum: ["auto", "zh-hans", "zh-hant"] },
        chapters: { type: "string", description: "Optional chapter filter spec (e.g. 40-45,48)" },
        outlinePaths: {
          type: "array",
          items: { type: "string" },
          description: "Optional outline files or directories for outline-copy check",
        },
        ledgerPath: { type: "string" },
        skipLength: { type: "boolean" },
        aigcGuard: { type: "boolean", description: "Enable offline 280-char sliding-window AIGC structural & lexical guard" },
        aigcThreshold: { type: "number", description: "Optional AIGC window risk threshold (default 0.5)" },
        format: { type: "string", enum: ["json", "md"] },
        lang: { type: "string", enum: ["zh", "en"] },
      },
      required: ["paths"],
    },
  },
  {
    name: "inkbone_normalize",
    description:
      "Deterministically clean stray Markdown emphasis asterisks, divider lines, and ellipses (preserving dialogue em-dashes and whitelisted literals).",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Inline text to normalize" },
        paths: {
          type: "array",
          items: { type: "string" },
          description: "Files or directories to normalize in place (unless checkOnly is true)",
        },
        checkOnly: { type: "boolean", description: "Preview without writing files" },
        stripBold: { type: "boolean", description: "Strip stray **bold** emphasis (default true)" },
        fixEmDash: { type: "boolean", description: "Replace narration em-dashes" },
      },
    },
  },
  {
    name: "inkbone_verify_review",
    description:
      "Verify that every quote in a logic or reader review JSON exists verbatim in the chapter text and block unauthorized style-interference commentary.",
    inputSchema: {
      type: "object",
      properties: {
        chapterPath: { type: "string" },
        chapterText: { type: "string" },
        reviewPath: { type: "string" },
        review: { type: "object" },
      },
    },
  },
  {
    name: "inkbone_check_ledger",
    description:
      "Validate ledger.json health: duplicate/missing chapters, invalid revealChapter order, empty characterNames, empty summaries, and overdue active foreshadowing.",
    inputSchema: {
      type: "object",
      properties: {
        ledgerPath: { type: "string" },
        ledger: { type: "object" },
        currentChapter: { type: "number" },
        overdueThreshold: { type: "number" },
      },
    },
  },
  {
    name: "inkbone_draft_settle",
    description:
      "Draft a zero-token post-chapter settlement skeleton from a completed chapter and ledger.json: auto-counts exact Han characters, detects active & reawakened dormant characters in first-appearance order, pre-fills exact opening resource balances (before/after with delta=0), and flags due or mentioned foreshadowing candidates.",
    inputSchema: {
      type: "object",
      properties: {
        chapterPath: { type: "string", description: "Path to completed chapter .md/.txt file" },
        chapterText: { type: "string", description: "Inline completed chapter prose (alternative to chapterPath)" },
        ledgerPath: { type: "string", description: "Path to ledger.json (or discovered upward via novel.json)" },
        ledger: { type: "object", description: "Inline ledger object (alternative to ledgerPath)" },
        chapter: { type: "number", description: "Optional explicit chapter number (>= 1)" },
        title: { type: "string", description: "Optional explicit chapter title override" },
        outPath: { type: "string", description: "Optional file path to write the drafted settlement JSON" },
      },
    },
  },
  {
    name: "inkbone_settle",
    description:
      "Non-destructively merge a post-chapter settlement patch (summary, characterSnapshots updates, foreshadowing transitions, knowledge updates) into ledger.json.",
    inputSchema: {
      type: "object",
      properties: {
        ledgerPath: { type: "string", description: "Path to ledger.json to read and update" },
        ledger: { type: "object", description: "Inline ledger object (when dryRun or in-memory)" },
        patch: { type: "object", description: "Settlement JSON patch containing chapterNumber and updates" },
        patchPath: { type: "string", description: "Optional path to settlement JSON patch file" },
        dryRun: { type: "boolean", description: "Preview diff without writing to ledgerPath" },
      },
    },
  },
  {
    name: "inkbone_style_profile",
    description:
      "Compute a copyright-safe statistical style profile (quantiles, nearest preset, and suggested customGates for novel.json) from sample texts or directories without outputting any source prose.",
    inputSchema: {
      type: "object",
      properties: {
        texts: { type: "array", items: { type: "string" }, description: "Inline sample texts" },
        paths: { type: "array", items: { type: "string" }, description: "Files or directories of sample prose" },
        label: { type: "string" },
        format: { type: "string", enum: ["json", "md"] },
        lang: { type: "string", enum: ["zh", "en"] },
      },
    },
  },
  {
    name: "inkbone_export",
    description:
      "Clean Markdown artifacts and format chapter(s) for major Chinese web-fiction platforms (qidian, fanqie, qimao, jjwxc) with length checks.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Inline single chapter text" },
        paths: { type: "array", items: { type: "string" }, description: "Chapter files or directories to export" },
        platform: { type: "string", enum: ["qidian", "fanqie", "qimao", "jjwxc"] },
        indent: { type: "boolean", description: "Apply full-width two-space paragraph indentation" },
        outDir: { type: "string", description: "Optional output directory for per-chapter .txt files" },
        mergeOut: { type: "string", description: "Optional output file for merged volume .txt" },
        docxOut: { type: "string", description: "Optional output file for submission .docx" },
        zipOut: { type: "string", description: "Optional output file for bundled .zip" },
        outlinePath: { type: "string", description: "Optional outline markdown path to prepend in .docx" },
        bookTitle: { type: "string", description: "Optional book title heading for .docx" },
        checkOnly: { type: "boolean", description: "Dry-run length and formatting check without writing files" },
      },
    },
  },
  {
    name: "inkbone_aigc_check",
    description:
      "Run offline zero-token 280-char sliding-window AIGC structural & lexical guard (N/A/Q/S paragraph cadence entropy, sandwich-quote overload, U-shaped 'de' balance, 'zhe/na' demonstrative spike, and >=5-char modifier bricks).",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Inline chapter prose to scan" },
        paths: {
          type: "array",
          items: { type: "string" },
          description: "Chapter files or directories to scan",
        },
        threshold: { type: "number", description: "Window risk alert threshold (default 0.5)" },
        ledgerPath: { type: "string", description: "Optional ledger.json path to exempt character names" },
        exemptTerms: {
          type: "array",
          items: { type: "string" },
          description: "Optional character names or proper nouns exempted from compound brick counting",
        },
        format: { type: "string", enum: ["json", "md"], description: "Output format (default md)" },
      },
    },
  },
  {
    name: "inkbone_signing_check",
    description:
      "Evaluate Chapter 1 (or Golden-Three Ch1-3) against 5 commercial signing dimensions for Qimao/Fanqie buyout submissions: 220-char cold-open danger, 500-char survival/betrayal stakes vs mundane chores, anti-walkthrough spoiler lock, visceral emotional pulse, and blurb payoff.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Inline Chapter 1 prose" },
        paths: {
          type: "array",
          items: { type: "string" },
          description: "Chapter 1-3 files or directory",
        },
        blurbText: { type: "string", description: "Optional book blurb/synopsis to check hook promise delivery" },
        blurbPath: { type: "string", description: "Optional path to blurb markdown/text file" },
        promiseTerms: { type: "array", items: { type: "string" } },
        format: { type: "string", enum: ["json", "md"] },
      },
    },
  },
  {
    name: "inkbone_rename",
    description:
      "Atomically rename character names, skills, or terms across novel.json, ledger.json (including snapshot keys & resource keys), _settlements/*.json, whitelist, and chapters with collision & 1-Han safety guards.",
    inputSchema: {
      type: "object",
      properties: {
        pairs: {
          type: "array",
          items: {
            type: "object",
            properties: {
              from: { type: "string" },
              to: { type: "string" },
            },
            required: ["from", "to"],
          },
          description: "Rename pairs [{ from, to }]",
        },
        targetPath: { type: "string", description: "Project root directory or chapter directory" },
        ledgerPath: { type: "string", description: "Optional explicit ledger.json path" },
        ledger: { type: "object", description: "Optional inline ledger object (in-memory mode)" },
        text: { type: "string", description: "Optional inline prose string (in-memory mode)" },
        dryRun: { type: "boolean", description: "Preview changes without writing files" },
        force: { type: "boolean", description: "Allow target-key merge or 1-Han source if intentional" },
        recordDeprecated: { type: "boolean", description: "Record safe retired names in ledger.deprecatedTerms (default true)" },
      },
      required: ["pairs"],
    },
  },
  {
    name: "inkbone_verify_rewrite",
    description:
      "Verify a targeted Stage 4 chapter rewrite against the original draft: blocks lazy omission placeholders, lost plot/foreshadowing anchors, word-count collapse, and out-of-scope collateral paragraph rewrites.",
    inputSchema: {
      type: "object",
      properties: {
        beforePath: { type: "string", description: "Original chapter path before rewrite" },
        afterPath: { type: "string", description: "Rewritten chapter path" },
        beforeText: { type: "string", description: "Inline original chapter text" },
        afterText: { type: "string", description: "Inline rewritten chapter text" },
        targetLines: {
          description: "Flagged line spec (e.g. '3,7,12-15' or [3,7])",
        },
        targetsPath: { type: "string", description: "Optional path to audit JSON report" },
        lockedLines: {
          description: "Byte-locked green line ranges (e.g. '21-31,55-121' or [[21,31]]) that must remain 100% verbatim",
        },
        ledgerPath: { type: "string", description: "Optional ledger.json path for anchor & character checks" },
        ledger: { type: "object", description: "Optional inline ledger object" },
        chapter: { type: "number", description: "Optional chapter number" },
        requiredAnchors: { type: "array", items: { type: "string" } },
        strict: { type: "boolean" },
        format: { type: "string", enum: ["json", "md"] },
      },
    },
  },
  {
    name: "inkbone_seal_volume",
    description:
      "Seal a completed volume in a long-form ledger: compact settled chapters into volumeSummaries, archive dormant minor character snapshots while preserving deceased anti-zombie guards and cross-volume resource balances.",
    inputSchema: {
      type: "object",
      properties: {
        ledgerPath: { type: "string", description: "Path to ledger.json" },
        ledger: { type: "object", description: "Inline ledger object (alternative to ledgerPath)" },
        volumeNumber: { type: "number", description: "Volume number (>= 1)" },
        title: { type: "string", description: "Optional volume title" },
        fromChapter: { type: "number", description: "Optional start chapter of the volume" },
        toChapter: { type: "number", description: "End chapter of the volume" },
        summary: { type: "string", description: "Optional custom volume summary" },
        keepRecentChapters: { type: "number", description: "Trailing chapters kept in active chapters[] (default 3)" },
        dormantAfterChapters: { type: "number", description: "Idle chapters threshold to archive minor snapshots (default 25)" },
        dryRun: { type: "boolean" },
        force: { type: "boolean" },
      },
      required: ["volumeNumber", "toChapter"],
    },
  },
  {
    name: "inkbone_council_pack",
    description:
      "Build a 5-role independent blind review council prompt pack (veteran_bookworm, era_craft_factchecker, mother_tongue_editor, buyout_signing_chief, cold_first_reader) stripped of author spoilers.",
    inputSchema: {
      type: "object",
      properties: {
        chapterPath: { type: "string", description: "Path to chapter .md/.txt file" },
        chapterText: { type: "string", description: "Inline chapter prose (alternative to chapterPath)" },
        genre: { type: "string", description: "Optional genre pack id" },
        subgenre: { type: "string", description: "Optional subgenre pack id" },
        roles: {
          description: "Optional subset of council role IDs (array or comma-separated string)",
        },
        outDir: { type: "string", description: "Optional directory to write <roleId>.prompt.md files" },
      },
    },
  },
  {
    name: "inkbone_council_merge",
    description:
      "Verify verbatim quotes across 5-role blind council ballots (auto-rejecting hallucinated quotes & banned style buzzwords) and merge overlapping issues into a prioritized P0/P1/P2 surgery plan.",
    inputSchema: {
      type: "object",
      properties: {
        chapterPath: { type: "string", description: "Path to chapter .md/.txt file" },
        chapterText: { type: "string", description: "Inline chapter prose (alternative to chapterPath)" },
        ballots: {
          type: "array",
          items: { type: "object" },
          description: "Inline array of council ballot JSON objects",
        },
        ballotPaths: {
          type: "array",
          items: { type: "string" },
          description: "Array of ballot JSON file paths (alternative to ballots)",
        },
        outPath: { type: "string", description: "Optional output path for merged plan" },
        format: { type: "string", enum: ["json", "md"], description: "Output format (default md)" },
      },
    },
  },
  {
    name: "inkbone_lock_green",
    description:
      "Byte-lock steady green (<lockThreshold, default 0.38) paragraphs, absorb fragile shallow-green narrow islands, emit window-only surgical prompts, and optionally splice <<<WINDOW>>> or JSON patches back into the chapter byte-for-byte.",
    inputSchema: {
      type: "object",
      properties: {
        chapterPath: { type: "string", description: "Path to chapter .md/.txt file" },
        chapterText: { type: "string", description: "Inline chapter markdown (alternative to chapterPath)" },
        segments: {
          description: "Shorthand '<chars>:<score>,...', copied Zhuque PDF/web segment table text, or array of { chars, aigc }",
        },
        reportPath: { type: "string", description: "Optional path to copied segment table or saved detect JSON file" },
        threshold: { type: "number", description: "Flagged orange threshold in (0, 1), default 0.5" },
        lockThreshold: { type: "number", description: "Steady deep-green lock threshold in (0, threshold], default threshold - 0.12 (0.38)" },
        minLockedIslandChars: { type: "number", description: "Min contiguous chars to keep a shallow-green [lockThreshold, threshold) island locked without absorption (default 450)" },
        maxCharDriftRatio: { type: "number", description: "Max allowed char length drift ratio between external segments and chapter (default 0.03)" },
        applyPatch: {
          description: "Optional <<<WINDOW k: Lstart-Lend>>> fenced patch text or JSON { patches: [...] } to splice byte-for-byte",
        },
        applyPatchPath: { type: "string", description: "Optional path to patch file (.md/.txt/.json) to splice into targetWindows" },
        patchOutPath: { type: "string", description: "Optional file path to write the spliced chapter markdown" },
        ledgerPath: { type: "string", description: "Optional ledger.json path to exempt character names" },
        exemptTerms: { type: "array", items: { type: "string" } },
        outPath: { type: "string", description: "Optional output path for lock-green plan" },
        format: { type: "string", enum: ["json", "md"], description: "Output format (default md)" },
      },
    },
  },
  {
    name: "inkbone_cards",
    description:
      "Query, list, add, set-default, or remove copyright-safe personal & project craft cards stored outside the skill directory (~/.inkbone/cards and .inkbone/cards).",
    inputSchema: {
      type: "object",
      properties: {
        action: {
          type: "string",
          enum: ["list", "query", "add", "set-default", "remove"],
          description: "Operation to perform (default query)",
        },
        projectDir: { type: "string", description: "Optional novel project directory" },
        userHomeDir: { type: "string", description: "Optional override for user ~/.inkbone directory" },
        scope: { type: "string", enum: ["project", "user"], description: "Target scope for add/set-default/remove" },
        sceneTag: { type: "string", description: "Scene tag filter or default slot (e.g. cold_open, clash_banter)" },
        genre: { type: "string", description: "Optional genre filter" },
        query: { type: "string", description: "Optional keyword search text" },
        limit: { type: "number", description: "Max returned cards (default 5)" },
        cardId: { type: "string", description: "Card id for set-default or remove" },
        card: { type: "object", description: "Craft card JSON object for action=add" },
        replace: { type: "boolean", description: "Replace existing defaults for sceneTag when action=set-default" },
        format: { type: "string", enum: ["json", "md"], description: "Output format (default md)" },
      },
    },
  },
  {
    name: "inkbone_prefs",
    description:
      "List built-in InkBone workflow preset modes (daily-fast, golden-three-buyout, climax-polish, legacy-takeover, quick-clean), resolve effective user/project preferences, or save preference overrides outside the skill directory.",
    inputSchema: {
      type: "object",
      properties: {
        action: {
          type: "string",
          enum: ["list", "resolve", "save"],
          description: "Operation to perform (default resolve)",
        },
        projectDir: { type: "string", description: "Optional novel project directory" },
        userHomeDir: { type: "string", description: "Optional override for user ~/.inkbone directory" },
        scope: { type: "string", enum: ["user", "project"], description: "Target scope for action=save" },
        mode: { type: "string", description: "Preset mode id for action=save" },
        overrides: { type: "object", description: "Optional per-setting override map (inherit|off|auto|on)" },
      },
    },
  },
];

// 辅助读取台账对象（支持文件路径或内联对象）
function resolveLedgerArg(args) {
  if (args.ledger && typeof args.ledger === "object") {
    return { ledger: args.ledger, ledgerPath: args.ledgerPath ? path.resolve(args.ledgerPath) : null };
  }
  if (typeof args.ledgerPath === "string" && args.ledgerPath.trim()) {
    const abs = path.resolve(args.ledgerPath);
    if (!fs.existsSync(abs)) {
      throw new Error(`Ledger file not found: ${abs}`);
    }
    return { ledger: JSON.parse(fs.readFileSync(abs, "utf8")), ledgerPath: abs };
  }
  throw new Error("Provide either ledgerPath or inline ledger object.");
}

// 统一解析 MCP 工具的 genre/subgenre 参数（若显式传入复合 genre:subgenre 且未单独传 subgenre，不让项目默认 subgenre 覆盖）
function resolveMcpGenreSubgenre(args, project = null, ledger = null, fallbackGenre = undefined) {
  const genre = args.genre || project?.genre || ledger?.genre || fallbackGenre;
  const hasCompositeGenreArg = typeof args.genre === "string" && args.genre.includes(":");
  const subgenre =
    args.subgenre ||
    (hasCompositeGenreArg ? undefined : project?.subgenre || ledger?.subgenre || undefined);
  return { genre, subgenre };
}

// 统一合并角色名与项目白名单作为滑窗 AIGC 的豁免专有名词
function resolveMcpExemptTerms(args, hintPath = null) {
  let project = null;
  if (hintPath && !args.noProject) {
    const abs = path.resolve(hintPath);
    const dir = fs.existsSync(abs) && fs.statSync(abs).isDirectory() ? abs : path.dirname(abs);
    const cfgPath = findProjectConfig(dir);
    if (cfgPath) project = loadProjectConfig(cfgPath);
  }
  let ledger = args.ledger && typeof args.ledger === "object" ? args.ledger : null;
  if (!ledger && typeof args.ledgerPath === "string" && args.ledgerPath.trim()) {
    const absL = path.resolve(args.ledgerPath);
    if (fs.existsSync(absL)) ledger = JSON.parse(fs.readFileSync(absL, "utf8"));
  } else if (!ledger && !args.noLedger && project?.ledgerFile && fs.existsSync(project.ledgerFile)) {
    ledger = JSON.parse(fs.readFileSync(project.ledgerFile, "utf8"));
  }
  const { names: charNames } = collectCharacterNames(ledger, []);
  return Array.from(
    new Set([
      ...(Array.isArray(args.exemptTerms) ? args.exemptTerms : []),
      ...charNames,
      ...(project?.rules?.whitelistLiterals || []),
    ])
  );
}

// 执行单个 MCP 工具调用并返回标准 content 响应
function executeToolCall(name, rawArgs = {}) {
  const args = rawArgs && typeof rawArgs === "object" ? rawArgs : {};

  if (name === "inkbone_packet") {
    const { ledger, ledgerPath } = resolveLedgerArg(args);
    let project = null;
    if (ledgerPath) {
      const cfgPath = findProjectConfig(path.dirname(ledgerPath));
      if (cfgPath) project = loadProjectConfig(cfgPath);
    }
    let prevText = "";
    if (typeof args.prevText === "string") {
      prevText = args.prevText;
    } else if (typeof args.prevPath === "string" && args.prevPath.trim()) {
      const absPrev = path.resolve(args.prevPath);
      if (!fs.existsSync(absPrev)) {
        throw new Error(`Previous chapter file not found: ${absPrev}`);
      }
      prevText = fs.readFileSync(absPrev, "utf8");
    }

    const selfAnchorTexts = Array.isArray(args.selfAnchorTexts)
      ? args.selfAnchorTexts.filter((t) => typeof t === "string" && t.trim())
      : [];
    if (Array.isArray(args.selfAnchorPaths) && args.selfAnchorPaths.length > 0) {
      for (const rawP of args.selfAnchorPaths) {
        const absSelf = path.resolve(String(rawP || ""));
        if (!fs.existsSync(absSelf)) {
          throw new Error(`Self-anchor path not found: ${absSelf}`);
        }
      }
      const files = collectTextFiles(args.selfAnchorPaths);
      if (files.length === 0) {
        throw new Error("No .md or .txt files found in selfAnchorPaths.");
      }
      for (const f of files) {
        selfAnchorTexts.push(fs.readFileSync(f, "utf8"));
      }
    }

    const gsPacket = resolveMcpGenreSubgenre(args, project, ledger, undefined);
    const packet = compileBoundaryPacket(ledger, Number(args.chapter), prevText, {
      activeCharacters: args.activeCharacters,
      maxIdleChapters: args.maxIdleChapters,
      includeClosedForeshadowing: Boolean(args.includeClosedForeshadowing),
      withAnchor: Boolean(args.withAnchor || selfAnchorTexts.length > 0),
      selfAnchorTexts: selfAnchorTexts.length > 0 ? selfAnchorTexts : undefined,
      genre: gsPacket.genre,
      subgenre: gsPacket.subgenre,
    });
    if (args.withCards || (typeof args.cardSceneTag === "string" && args.cardSceneTag.trim())) {
      const cardProjectDir =
        args.projectDir || (project ? path.dirname(project.path) : ledgerPath ? path.dirname(ledgerPath) : null);
      const mergedCards = loadCardLibraries({ projectDir: cardProjectDir });
      packet.personalCraftCards = queryCraftCards(mergedCards, {
        sceneTag: typeof args.cardSceneTag === "string" ? args.cardSceneTag : "",
        genre: gsPacket.genre ? String(gsPacket.genre).split(":")[0] : "",
        limit: 3,
      });
    }
    return {
      content: [{ type: "text", text: JSON.stringify(packet, null, 2) }],
      structuredContent: packet,
    };
  }

  if (name === "inkbone_audit") {
    let text = typeof args.text === "string" ? args.text : null;
    let project = null;
    let fileName = null;
    if (text === null && typeof args.filePath === "string") {
      const abs = path.resolve(args.filePath);
      if (!fs.existsSync(abs)) throw new Error(`Chapter file not found: ${abs}`);
      text = fs.readFileSync(abs, "utf8");
      fileName = path.basename(abs);
      if (!args.noProject) {
        const cfgPath = findProjectConfig(path.dirname(abs));
        if (cfgPath) project = loadProjectConfig(cfgPath);
      }
    }
    if (text === null) {
      throw new Error("Provide either filePath or text for inkbone_audit.");
    }
    let ledger = null;
    if (typeof args.ledgerPath === "string" && args.ledgerPath.trim()) {
      ledger = JSON.parse(fs.readFileSync(path.resolve(args.ledgerPath), "utf8"));
    } else if (project?.ledgerFile && fs.existsSync(project.ledgerFile)) {
      ledger = JSON.parse(fs.readFileSync(project.ledgerFile, "utf8"));
    }
    const prevText =
      typeof args.prevPath === "string" && fs.existsSync(path.resolve(args.prevPath))
        ? fs.readFileSync(path.resolve(args.prevPath), "utf8")
        : "";
    const outlineText =
      typeof args.outlinePath === "string" && fs.existsSync(path.resolve(args.outlinePath))
        ? fs.readFileSync(path.resolve(args.outlinePath), "utf8")
        : "";
    let blurbText = "";
    if (typeof args.blurbText === "string") {
      blurbText = args.blurbText;
    } else if (typeof args.blurbPath === "string" && args.blurbPath.trim()) {
      const absBlurbPath = path.resolve(args.blurbPath);
      if (!fs.existsSync(absBlurbPath)) {
        throw new Error(`Blurb file not found: ${absBlurbPath}`);
      }
      blurbText = fs.readFileSync(absBlurbPath, "utf8");
    }

    const gsAudit = resolveMcpGenreSubgenre(args, project, ledger, null);
    const report = auditChapterText(text, {
      genre: gsAudit.genre,
      subgenre: gsAudit.subgenre || null,
      presetName: args.preset || project?.preset || null,
      customGates: project?.customGates || null,
      variant: args.variant || project?.variant || "auto",
      projectRules: project ? project.rules : null,
      ledger,
      characterNames: Array.isArray(args.characterNames) ? args.characterNames : undefined,
      chapterNumber: args.chapter != null ? Number(args.chapter) : null,
      previousChapterText: prevText,
      outlineText,
      skipLengthGate: Boolean(args.skipLength),
      goldenThree: Boolean(args.goldenThree),
      signingGuard: Boolean(args.signingGuard),
      blurbText,
      aigcGuard: Boolean(args.aigcGuard),
      aigcThreshold: args.aigcThreshold,
      strict: Boolean(args.strict),
    });
    const outText =
      args.format === "json"
        ? JSON.stringify(report, null, 2)
        : formatAuditMarkdown(report, { lang: args.lang || "zh", fileName });
    return {
      content: [{ type: "text", text: outText }],
      structuredContent: report,
    };
  }

  if (name === "inkbone_doctor") {
    const targets = Array.isArray(args.paths) ? args.paths : [];
    if (targets.length === 0) {
      throw new Error("paths array with at least one file or directory is required.");
    }
    const firstAbs = path.resolve(targets[0]);
    const startDir =
      fs.existsSync(firstAbs) && fs.statSync(firstAbs).isDirectory()
        ? firstAbs
        : path.dirname(firstAbs);
    const cfgPath = findProjectConfig(startDir);
    const project = cfgPath ? loadProjectConfig(cfgPath) : null;
    let ledger = null;
    if (typeof args.ledgerPath === "string" && args.ledgerPath.trim()) {
      ledger = JSON.parse(fs.readFileSync(path.resolve(args.ledgerPath), "utf8"));
    } else if (project?.ledgerFile && fs.existsSync(project.ledgerFile)) {
      ledger = JSON.parse(fs.readFileSync(project.ledgerFile, "utf8"));
    }
    const gsDoc = resolveMcpGenreSubgenre(args, project, ledger, undefined);
    const outlinePaths = Array.isArray(args.outlinePaths)
      ? args.outlinePaths
      : typeof args.outlinePath === "string"
        ? [args.outlinePath]
        : [];
    const diag = diagnoseProject(targets, {
      genre: gsDoc.genre,
      subgenre: gsDoc.subgenre,
      presetName: project?.preset || undefined,
      customGates: project?.customGates || null,
      variant: args.variant || project?.variant || "auto",
      chapterFilter: args.chapters || undefined,
      outlinePaths,
      projectRules: project ? project.rules : null,
      genreSource: !args.genre && project?.genre ? "project" : undefined,
      ledger,
      skipLengthGate: Boolean(args.skipLength),
      aigcGuard: Boolean(args.aigcGuard),
      aigcThreshold: args.aigcThreshold,
    });
    const outText =
      args.format === "json"
        ? JSON.stringify(diag, null, 2)
        : formatDoctorMarkdown(diag, { lang: args.lang || "zh" });
    return {
      content: [{ type: "text", text: outText }],
      structuredContent: diag,
    };
  }

  if (name === "inkbone_normalize") {
    const stripBold = args.stripBold !== undefined ? Boolean(args.stripBold) : true;
    const fixEmDash = Boolean(args.fixEmDash);
    if (typeof args.text === "string") {
      const res = normalizeProseText(args.text, {
        stripMarkdownEmphasis: stripBold,
        fixNarrationEmDash: fixEmDash,
      });
      return {
        content: [{ type: "text", text: JSON.stringify(res, null, 2) }],
        structuredContent: res,
      };
    }
    if (Array.isArray(args.paths) && args.paths.length > 0) {
      const res = normalizeFiles(args.paths, {
        check: Boolean(args.checkOnly),
        stripMarkdownEmphasis: stripBold,
        fixNarrationEmDash: fixEmDash,
      });
      return {
        content: [{ type: "text", text: JSON.stringify(res, null, 2) }],
        structuredContent: res,
      };
    }
    throw new Error("Provide either text or paths for inkbone_normalize.");
  }

  if (name === "inkbone_verify_review") {
    const chapterText =
      typeof args.chapterText === "string"
        ? args.chapterText
        : typeof args.chapterPath === "string"
          ? fs.readFileSync(path.resolve(args.chapterPath), "utf8")
          : null;
    const review =
      args.review && typeof args.review === "object"
        ? args.review
        : typeof args.reviewPath === "string"
          ? JSON.parse(fs.readFileSync(path.resolve(args.reviewPath), "utf8"))
          : null;
    if (chapterText === null || review === null) {
      throw new Error("Provide chapterText/chapterPath and review/reviewPath.");
    }
    const validation = validateEvidenceReview(chapterText, review);
    return {
      content: [{ type: "text", text: JSON.stringify(validation, null, 2) }],
      structuredContent: validation,
    };
  }

  if (name === "inkbone_check_ledger") {
    const { ledger } = resolveLedgerArg(args);
    const report = validateLedger(ledger, {
      currentChapter: args.currentChapter,
      overdueThreshold: args.overdueThreshold,
    });
    return {
      content: [{ type: "text", text: JSON.stringify(report, null, 2) }],
      structuredContent: report,
    };
  }

  if (name === "inkbone_draft_settle") {
    let chapterText = typeof args.chapterText === "string" ? args.chapterText : null;
    let fileName = "";
    let discoveredProject = null;
    if (chapterText === null && typeof args.chapterPath === "string" && args.chapterPath.trim()) {
      const absCh = path.resolve(args.chapterPath);
      if (!fs.existsSync(absCh)) {
        throw new Error(`Chapter file not found: ${absCh}`);
      }
      chapterText = fs.readFileSync(absCh, "utf8");
      fileName = path.basename(absCh);
      const cfgPath = findProjectConfig(path.dirname(absCh));
      if (cfgPath) discoveredProject = loadProjectConfig(cfgPath);
    }
    if (chapterText === null) {
      throw new Error("Provide either chapterPath or chapterText for inkbone_draft_settle.");
    }

    let ledger = null;
    if (args.ledger && typeof args.ledger === "object" && !Array.isArray(args.ledger)) {
      ledger = args.ledger;
    } else if (typeof args.ledgerPath === "string" && args.ledgerPath.trim()) {
      const absLedger = path.resolve(args.ledgerPath);
      if (!fs.existsSync(absLedger)) {
        throw new Error(`Ledger file not found: ${absLedger}`);
      }
      ledger = JSON.parse(fs.readFileSync(absLedger, "utf8"));
    } else if (discoveredProject?.ledgerFile) {
      if (!fs.existsSync(discoveredProject.ledgerFile)) {
        throw new Error(`Ledger file not found: ${discoveredProject.ledgerFile}`);
      }
      ledger = JSON.parse(fs.readFileSync(discoveredProject.ledgerFile, "utf8"));
    } else {
      throw new Error("Provide ledgerPath or inline ledger object for inkbone_draft_settle.");
    }

    const draft = draftChapterSettlement(chapterText, ledger, {
      chapterNumber: args.chapter !== undefined ? args.chapter : undefined,
      title: typeof args.title === "string" ? args.title : undefined,
      fileName,
    });

    if (typeof args.outPath === "string" && args.outPath.trim()) {
      const absOut = path.resolve(args.outPath);
      fs.mkdirSync(path.dirname(absOut), { recursive: true });
      fs.writeFileSync(absOut, JSON.stringify(draft, null, 2) + "\n", "utf8");
    }

    return {
      content: [{ type: "text", text: JSON.stringify(draft, null, 2) }],
      structuredContent: draft,
    };
  }

  if (name === "inkbone_settle") {
    const { ledger, ledgerPath } = resolveLedgerArg(args);
    const patch =
      args.patch && typeof args.patch === "object"
        ? args.patch
        : typeof args.patchPath === "string"
          ? JSON.parse(fs.readFileSync(path.resolve(args.patchPath), "utf8"))
          : null;
    if (!patch) {
      throw new Error("Provide either patch object or patchPath for inkbone_settle.");
    }
    const isBatch = Array.isArray(patch) || Array.isArray(patch?.patches);
    const settled = isBatch
      ? applyBatchSettlement(ledger, patch)
      : applyChapterSettlement(ledger, patch);
    const wroteFile = Boolean(ledgerPath && !args.dryRun);
    if (wroteFile) {
      fs.writeFileSync(ledgerPath, JSON.stringify(settled.ledger, null, 2) + "\n");
    }
    const latestChap = isBatch
      ? Math.max(...(settled.batchDiff.chapters || [0]))
      : settled.diff.chapterNumber;
    const payload = {
      wroteFile,
      ledgerPath,
      ...(isBatch ? { batchDiff: settled.batchDiff } : { diff: settled.diff }),
      health: validateLedger(settled.ledger, {
        currentChapter: latestChap > 0 ? latestChap : undefined,
      }),
    };
    return {
      content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
      structuredContent: payload,
    };
  }

  if (name === "inkbone_style_profile") {
    let texts = Array.isArray(args.texts) ? args.texts.filter((t) => typeof t === "string") : [];
    if (texts.length === 0 && Array.isArray(args.paths) && args.paths.length > 0) {
      const files = collectTextFiles(args.paths);
      texts = files.map((f) => fs.readFileSync(f, "utf8"));
    }
    if (texts.length === 0) {
      throw new Error("Provide either texts array or paths for inkbone_style_profile.");
    }
    const profile = analyzeStyleProfile(texts, { label: args.label || "" });
    const outText =
      args.format === "json"
        ? JSON.stringify(profile, null, 2)
        : formatStyleProfileMarkdown(profile, { lang: args.lang || "zh" });
    return {
      content: [{ type: "text", text: outText }],
      structuredContent: profile,
    };
  }

  if (name === "inkbone_export") {
    const platform = args.platform || "qidian";
    if (typeof args.text === "string") {
      const res = formatChapterForPlatform(args.text, {
        platform,
        indent: args.indent,
      });
      return {
        content: [{ type: "text", text: res.output }],
        structuredContent: res,
      };
    }
    if (Array.isArray(args.paths) && args.paths.length > 0) {
      const res = exportChapters(args.paths, {
        platform,
        indent: args.indent,
        outDir: args.outDir,
        mergeOut: args.mergeOut,
        docxOut: args.docxOut,
        zipOut: args.zipOut,
        outlinePath: args.outlinePath,
        bookTitle: args.bookTitle,
        check: Boolean(args.checkOnly),
      });
      return {
        content: [{ type: "text", text: JSON.stringify(res, null, 2) }],
        structuredContent: res,
      };
    }
    throw new Error("Provide either text or paths for inkbone_export.");
  }

  if (name === "inkbone_aigc_check") {
    const threshold = args.threshold !== undefined ? Number(args.threshold) : 0.5;
    const hintPath =
      Array.isArray(args.paths) && args.paths.length > 0 ? args.paths[0] : null;
    const exemptTerms = resolveMcpExemptTerms(args, hintPath);
    if (typeof args.text === "string") {
      const report = scanChapterAigcWindows(args.text, { threshold, exemptTerms });
      const batch = {
        pass: report.pass,
        threshold,
        filesScanned: 1,
        failingCount: report.pass ? 0 : 1,
        chapters: [{ file: "inline.md", path: "inline.md", ...report }],
      };
      const outText =
        args.format === "json"
          ? JSON.stringify(report, null, 2)
          : formatAigcCheckMarkdown(batch);
      return {
        content: [{ type: "text", text: outText }],
        structuredContent: report,
      };
    }
    if (Array.isArray(args.paths) && args.paths.length > 0) {
      const batch = checkFilesAigcRisk(args.paths, { threshold, exemptTerms });
      const outText =
        args.format === "json"
          ? JSON.stringify(batch, null, 2)
          : formatAigcCheckMarkdown(batch);
      return {
        content: [{ type: "text", text: outText }],
        structuredContent: batch,
      };
    }
    throw new Error("Provide either text or paths for inkbone_aigc_check.");
  }

  if (name === "inkbone_signing_check") {
    let report = null;
    if (typeof args.text === "string") {
      report = evaluateMultiChapterSigning([{ name: "ch01.md", text: args.text }], {
        blurbText: args.blurbText || "",
        promiseTerms: args.promiseTerms,
      });
    } else if (Array.isArray(args.paths) && args.paths.length > 0) {
      report = checkSigningFiles(args.paths, {
        blurbText: args.blurbText,
        blurbPath: args.blurbPath,
        promiseTerms: args.promiseTerms,
      });
    } else {
      throw new Error("Provide either text or paths for inkbone_signing_check.");
    }
    const outText =
      args.format === "json"
        ? JSON.stringify(report, null, 2)
        : formatSigningMarkdown(report);
    return {
      content: [{ type: "text", text: outText }],
      structuredContent: report,
    };
  }

  if (name === "inkbone_rename") {
    if (!Array.isArray(args.pairs) || args.pairs.length === 0) {
      throw new Error("Non-empty pairs array is required for inkbone_rename.");
    }
    if (args.ledger || typeof args.text === "string") {
      const ledgerOut = args.ledger
        ? renameInLedger(args.ledger, args.pairs, {
            allowSingleChar: Boolean(args.force),
            allowTargetMerge: Boolean(args.force),
            recordDeprecated: args.recordDeprecated !== false,
          })
        : null;
      const proseOut =
        typeof args.text === "string"
          ? renameInProseText(args.text, args.pairs, {
              allowSingleChar: Boolean(args.force),
            })
          : null;
      const payload = { ledgerResult: ledgerOut, proseResult: proseOut };
      return {
        content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
        structuredContent: payload,
      };
    }
    if (!args.targetPath) {
      throw new Error("Provide targetPath (or inline ledger/text) for inkbone_rename.");
    }
    const report = renameAcrossProject(args.targetPath, args.pairs, {
      ledgerPath: args.ledgerPath,
      dryRun: Boolean(args.dryRun),
      force: Boolean(args.force),
      recordDeprecated: args.recordDeprecated !== false,
    });
    return {
      content: [{ type: "text", text: JSON.stringify(report, null, 2) }],
      structuredContent: report,
    };
  }

  if (name === "inkbone_verify_rewrite") {
    let report = null;
    if (typeof args.beforeText === "string" && typeof args.afterText === "string") {
      let ledger = args.ledger || null;
      if (!ledger && typeof args.ledgerPath === "string" && args.ledgerPath.trim()) {
        const absL = path.resolve(args.ledgerPath);
        if (!fs.existsSync(absL)) throw new Error(`Ledger file not found: ${absL}`);
        ledger = JSON.parse(fs.readFileSync(absL, "utf8"));
      }
      report = verifyTargetedRewrite(args.beforeText, args.afterText, {
        targetLines: args.targetLines,
        lockedLines: args.lockedLines,
        ledger,
        chapterNumber: args.chapter,
        requiredAnchors: args.requiredAnchors,
        strict: Boolean(args.strict),
      });
    } else if (typeof args.beforePath === "string" && typeof args.afterPath === "string") {
      report = verifyRewriteFiles(args.beforePath, args.afterPath, {
        targetLines: args.targetLines,
        targetsPath: args.targetsPath,
        lockedLines: args.lockedLines,
        ledger: args.ledger,
        ledgerPath: args.ledgerPath,
        chapterNumber: args.chapter,
        requiredAnchors: args.requiredAnchors,
        strict: Boolean(args.strict),
      });
    } else {
      throw new Error(
        "Provide either (beforeText & afterText) or (beforePath & afterPath) for inkbone_verify_rewrite."
      );
    }
    const outText =
      args.format === "json"
        ? JSON.stringify(report, null, 2)
        : formatRewriteVerifyMarkdown(report);
    return {
      content: [{ type: "text", text: outText }],
      structuredContent: report,
    };
  }

  if (name === "inkbone_seal_volume") {
    const { ledger, ledgerPath } = resolveLedgerArg(args);
    const sealed = sealLedgerVolume(ledger, {
      volumeNumber: args.volumeNumber,
      title: args.title,
      fromChapter: args.fromChapter,
      toChapter: args.toChapter,
      summary: args.summary,
      keepRecentChapters: args.keepRecentChapters,
      dormantAfterChapters: args.dormantAfterChapters,
      force: Boolean(args.force),
    });
    const wroteFile = Boolean(ledgerPath && !args.dryRun);
    if (wroteFile) {
      fs.writeFileSync(ledgerPath, JSON.stringify(sealed.ledger, null, 2) + "\n");
    }
    const payload = {
      wroteFile,
      ledgerPath,
      sealReport: sealed.sealReport,
      health: validateLedger(sealed.ledger),
      ...(ledgerPath ? {} : { ledger: sealed.ledger }),
    };
    return {
      content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
      structuredContent: payload,
    };
  }

  if (name === "inkbone_council_pack") {
    let pack = null;
    if (typeof args.chapterPath === "string" && args.chapterPath.trim()) {
      const abs = path.resolve(args.chapterPath);
      const cfgPath = findProjectConfig(path.dirname(abs));
      const project = cfgPath ? loadProjectConfig(cfgPath) : null;
      const gsCouncil = resolveMcpGenreSubgenre(args, project, null, "general-clean");
      pack = buildCouncilPackFromFile(abs, {
        genre: gsCouncil.genre,
        subgenre: gsCouncil.subgenre || null,
        roles: args.roles || null,
        outDir: args.outDir || undefined,
      });
    } else if (typeof args.chapterText === "string") {
      pack = buildCouncilPack(args.chapterText, {
        genre: args.genre || "general-clean",
        subgenre: args.subgenre || null,
        roles: args.roles || null,
      });
    } else {
      throw new Error("Provide either chapterPath or chapterText for inkbone_council_pack.");
    }
    return {
      content: [{ type: "text", text: JSON.stringify(pack, null, 2) }],
      structuredContent: pack,
    };
  }

  if (name === "inkbone_council_merge") {
    let merged = null;
    if (
      typeof args.chapterPath === "string" &&
      Array.isArray(args.ballotPaths) &&
      args.ballotPaths.length > 0
    ) {
      merged = mergeCouncilBallotFiles(args.chapterPath, args.ballotPaths, {
        outPath: args.outPath,
        json: args.format === "json",
      });
    } else {
      const chapterText =
        typeof args.chapterText === "string"
          ? args.chapterText
          : typeof args.chapterPath === "string"
            ? fs.readFileSync(path.resolve(args.chapterPath), "utf8")
            : null;
      const ballots =
        Array.isArray(args.ballots) && args.ballots.length > 0
          ? args.ballots
          : Array.isArray(args.ballotPaths) && args.ballotPaths.length > 0
            ? args.ballotPaths.map((bp) => fs.readFileSync(path.resolve(bp), "utf8"))
            : null;
      if (chapterText === null || ballots === null) {
        throw new Error(
          "Provide chapterText/chapterPath and ballots/ballotPaths for inkbone_council_merge."
        );
      }
      merged = mergeCouncilBallots(chapterText, ballots);
      if (typeof args.outPath === "string" && args.outPath.trim()) {
        const absOut = path.resolve(args.outPath);
        fs.mkdirSync(path.dirname(absOut), { recursive: true });
        const body =
          args.format === "json"
            ? JSON.stringify(merged, null, 2) + "\n"
            : formatCouncilPlanMarkdown(merged) + "\n";
        fs.writeFileSync(absOut, body, "utf8");
      }
    }
    const outText =
      args.format === "json"
        ? JSON.stringify(merged, null, 2)
        : formatCouncilPlanMarkdown(merged);
    return {
      content: [{ type: "text", text: outText }],
      structuredContent: merged,
    };
  }

  if (name === "inkbone_lock_green") {
    let chapterText = typeof args.chapterText === "string" ? args.chapterText : null;
    let fileHint = null;
    if (chapterText === null && typeof args.chapterPath === "string" && args.chapterPath.trim()) {
      const absCh = path.resolve(args.chapterPath);
      if (!fs.existsSync(absCh)) {
        throw new Error(`Chapter file not found: ${absCh}`);
      }
      chapterText = fs.readFileSync(absCh, "utf8");
      fileHint = path.basename(absCh);
    }
    if (chapterText === null) {
      throw new Error("Provide either chapterPath or chapterText for inkbone_lock_green.");
    }

    let segmentsSource = args.segments;
    if (
      (segmentsSource === undefined || segmentsSource === null || segmentsSource === "") &&
      typeof args.reportPath === "string" &&
      args.reportPath.trim()
    ) {
      const absRep = path.resolve(args.reportPath);
      if (!fs.existsSync(absRep)) {
        throw new Error(`External segment report file not found: ${absRep}`);
      }
      segmentsSource = fs.readFileSync(absRep, "utf8");
    }
    if (segmentsSource === undefined || segmentsSource === null || segmentsSource === "") {
      throw new Error(
        "Provide segments (e.g. '1139:0.6156,2722:0.1549' or copied Zhuque table) or reportPath for inkbone_lock_green."
      );
    }

    const exemptTerms = resolveMcpExemptTerms(
      args,
      typeof args.chapterPath === "string" ? args.chapterPath : null
    );
    const plan = planGreenLockRewrite(chapterText, segmentsSource, {
      threshold: args.threshold !== undefined ? Number(args.threshold) : 0.5,
      lockThreshold: args.lockThreshold !== undefined ? Number(args.lockThreshold) : undefined,
      minLockedIslandChars:
        args.minLockedIslandChars !== undefined ? Number(args.minLockedIslandChars) : undefined,
      maxCharDriftRatio:
        args.maxCharDriftRatio !== undefined ? Number(args.maxCharDriftRatio) : undefined,
      exemptTerms,
      chapterFileHint: fileHint,
    });

    const hasInlinePatch =
      args.applyPatch !== undefined && args.applyPatch !== null && args.applyPatch !== "";
    const hasPatchFile =
      typeof args.applyPatchPath === "string" && args.applyPatchPath.trim() !== "";
    if (
      typeof args.patchOutPath === "string" &&
      args.patchOutPath.trim() !== "" &&
      !hasInlinePatch &&
      !hasPatchFile
    ) {
      throw new Error("patchOutPath requires applyPatch or applyPatchPath in inkbone_lock_green.");
    }

    let payload = plan;
    if (hasInlinePatch || hasPatchFile) {
      let patchInput = args.applyPatch;
      if (!hasInlinePatch && hasPatchFile) {
        const absPatch = path.resolve(args.applyPatchPath);
        if (!fs.existsSync(absPatch)) {
          throw new Error(`Green-lock patch file not found: ${absPatch}`);
        }
        patchInput = fs.readFileSync(absPatch, "utf8");
      }
      const patchResult = applyGreenLockPatches(chapterText, plan, patchInput);
      let absPatchOut = null;
      if (typeof args.patchOutPath === "string" && args.patchOutPath.trim()) {
        absPatchOut = path.resolve(args.patchOutPath);
        fs.mkdirSync(path.dirname(absPatchOut), { recursive: true });
        fs.writeFileSync(absPatchOut, patchResult.mergedMarkdown, "utf8");
      }
      payload = {
        ...plan,
        patchApplied: true,
        patchOutPath: absPatchOut,
        patchResult,
      };
    }

    if (typeof args.outPath === "string" && args.outPath.trim()) {
      const absOut = path.resolve(args.outPath);
      fs.mkdirSync(path.dirname(absOut), { recursive: true });
      const body =
        args.format === "json"
          ? JSON.stringify(payload, null, 2) + "\n"
          : formatGreenLockMarkdown(payload) + "\n";
      fs.writeFileSync(absOut, body, "utf8");
    }
    const outText =
      args.format === "json"
        ? JSON.stringify(payload, null, 2)
        : formatGreenLockMarkdown(payload);
    return {
      content: [{ type: "text", text: outText }],
      structuredContent: payload,
    };
  }

  if (name === "inkbone_cards") {
    const action = args.action || "query";
    const projectDir = typeof args.projectDir === "string" && args.projectDir.trim() ? args.projectDir : null;
    const userHomeDir = typeof args.userHomeDir === "string" && args.userHomeDir.trim() ? args.userHomeDir : null;

    if (action === "list") {
      const lib = loadCardLibraries({ projectDir, userHomeDir });
      const text =
        args.format === "json"
          ? JSON.stringify(lib, null, 2)
          : formatCraftCardsMarkdown(lib.cards, "Personal & Project Craft Cards");
      return { content: [{ type: "text", text }], structuredContent: lib };
    }

    if (action === "query") {
      const lib = loadCardLibraries({ projectDir, userHomeDir });
      const cards = queryCraftCards(lib, {
        sceneTag: typeof args.sceneTag === "string" ? args.sceneTag : "",
        genre: typeof args.genre === "string" ? args.genre : "",
        query: typeof args.query === "string" ? args.query : "",
        limit: args.limit != null ? Number(args.limit) : 5,
      });
      const payload = { count: cards.length, cards };
      const text =
        args.format === "json"
          ? JSON.stringify(payload, null, 2)
          : formatCraftCardsMarkdown(cards, "Matched Craft Cards");
      return { content: [{ type: "text", text }], structuredContent: payload };
    }

    if (action === "add") {
      if (!args.card || typeof args.card !== "object") {
        throw new Error("Provide card object when action=add.");
      }
      const saved = saveCraftCard(args.card, {
        scope: args.scope === "user" ? "user" : "project",
        projectDir,
        userHomeDir,
      });
      return {
        content: [{ type: "text", text: JSON.stringify(saved, null, 2) }],
        structuredContent: saved,
      };
    }

    if (action === "set-default") {
      if (!args.cardId) throw new Error("Provide cardId when action=set-default.");
      const updated = setDefaultCraftCard(args.cardId, {
        sceneTag: typeof args.sceneTag === "string" ? args.sceneTag : "",
        scope: args.scope === "user" ? "user" : "project",
        projectDir,
        userHomeDir,
        replace: Boolean(args.replace),
      });
      return {
        content: [{ type: "text", text: JSON.stringify(updated, null, 2) }],
        structuredContent: updated,
      };
    }

    if (action === "remove") {
      if (!args.cardId) throw new Error("Provide cardId when action=remove.");
      const removed = removeCraftCard(args.cardId, {
        scope: args.scope === "user" ? "user" : "project",
        projectDir,
        userHomeDir,
      });
      return {
        content: [{ type: "text", text: JSON.stringify(removed, null, 2) }],
        structuredContent: removed,
      };
    }

    throw new Error(`Unsupported inkbone_cards action: ${action}`);
  }

  if (name === "inkbone_prefs") {
    const action = args.action || "resolve";
    const projectDir = typeof args.projectDir === "string" && args.projectDir.trim() ? args.projectDir : null;
    const userHomeDir = typeof args.userHomeDir === "string" && args.userHomeDir.trim() ? args.userHomeDir : null;

    if (action === "list") {
      const modes = listWorkflowModes(loadWorkflowPresetsConfig());
      const payload = { modes };
      return {
        content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
        structuredContent: payload,
      };
    }

    if (action === "save") {
      const saved = saveWorkflowPreferences(
        {
          ...(args.mode ? { mode: args.mode } : {}),
          ...(args.overrides ? { overrides: args.overrides } : {}),
        },
        {
          scope: args.scope === "project" ? "project" : "user",
          projectDir,
          userHomeDir,
        }
      );
      return {
        content: [{ type: "text", text: JSON.stringify(saved, null, 2) }],
        structuredContent: saved,
      };
    }

    const resolved = resolveEffectivePreferences({ projectDir, userHomeDir });
    return {
      content: [{ type: "text", text: JSON.stringify(resolved, null, 2) }],
      structuredContent: resolved,
    };
  }

  throw new Error(`Unknown MCP tool: ${name}`);
}

// 组装指定 MCP Prompt（如附带合法 genre 参数，自动拼接对应流派剧本卡）
function executePromptGet(name, rawArgs = {}) {
  const entry = PROMPT_FILES.find((p) => p.name === name);
  if (!entry) {
    throw new Error(`Unknown MCP prompt: ${name}`);
  }
  const promptPath = path.resolve(rootDir, entry.file);
  if (!fs.existsSync(promptPath)) {
    throw new Error(`Prompt file missing: ${entry.file}`);
  }
  const promptBody = fs.readFileSync(promptPath, "utf8");
  const args = rawArgs && typeof rawArgs === "object" ? rawArgs : {};
  const messages = [
    {
      role: "user",
      content: { type: "text", text: promptBody },
    },
  ];

  // 附加上下文参数说明与可选对应流派剧本卡
  const contextParts = [];
  if (args.chapter != null && String(args.chapter).trim()) {
    contextParts.push(`Target chapter: ${args.chapter}`);
  }
  if (typeof args.persona === "string" && args.persona.trim()) {
    contextParts.push(`Reader persona focus: ${args.persona}`);
  }
  if (typeof args.premise === "string" && args.premise.trim()) {
    contextParts.push(`Premise:\n${args.premise}`);
  }
  const baseGenre =
    typeof args.genre === "string" ? args.genre.split(":")[0].trim() : "";
  if (baseGenre && GENRE_PLAYBOOK_IDS.includes(baseGenre)) {
    const pbPath = path.resolve(rootDir, `resources/genre_playbooks/${baseGenre}.md`);
    if (fs.existsSync(pbPath)) {
      contextParts.push(
        `Attached Genre Playbook (${baseGenre}):\n\n${fs.readFileSync(pbPath, "utf8")}`
      );
    }
  }
  if (contextParts.length > 0) {
    messages.push({
      role: "user",
      content: { type: "text", text: contextParts.join("\n\n---\n\n") },
    });
  }

  return {
    description: entry.description,
    messages,
  };
}

// 读取指定的 MCP Resource 只读 Markdown 内容
function executeResourceRead(uri) {
  const entry = RESOURCE_ENTRIES.find((r) => r.uri === uri);
  if (!entry) {
    throw new Error(`Unknown MCP resource URI: ${uri}`);
  }
  const absPath = path.resolve(rootDir, entry.file);
  if (!fs.existsSync(absPath)) {
    throw new Error(`Resource file missing: ${entry.file}`);
  }
  return {
    contents: [
      {
        uri: entry.uri,
        mimeType: entry.mimeType,
        text: fs.readFileSync(absPath, "utf8"),
      },
    ],
  };
}

// 处理单条 JSON-RPC 2.0 消息并返回响应对象（通知类消息返回 null）
export function handleMcpMessage(msg) {
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0") {
    return {
      jsonrpc: "2.0",
      id: msg?.id ?? null,
      error: { code: -32600, message: "Invalid JSON-RPC 2.0 request." },
    };
  }

  const { id, method, params } = msg;
  const isNotification = id === undefined || id === null;

  if (method === "notifications/initialized" || method === "notifications/cancelled") {
    return null;
  }

  if (method === "initialize") {
    const requestedVersion = params?.protocolVersion || SUPPORTED_PROTOCOL_VERSION;
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: requestedVersion,
        capabilities: {
          tools: { listChanged: false },
          prompts: { listChanged: false },
          resources: { subscribe: false, listChanged: false },
        },
        serverInfo: {
          name: "inkbone",
          version: SERVER_VERSION,
        },
      },
    };
  }

  if (method === "ping") {
    return { jsonrpc: "2.0", id, result: {} };
  }

  if (method === "tools/list") {
    return { jsonrpc: "2.0", id, result: { tools: MCP_TOOLS } };
  }

  if (method === "tools/call") {
    const toolName = params?.name;
    if (!toolName || typeof toolName !== "string") {
      return {
        jsonrpc: "2.0",
        id,
        error: { code: -32602, message: "Missing required params.name for tools/call." },
      };
    }
    try {
      const result = executeToolCall(toolName, params?.arguments || {});
      return { jsonrpc: "2.0", id, result };
    } catch (err) {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          isError: true,
          content: [{ type: "text", text: `Error: ${err.message}` }],
        },
      };
    }
  }

  if (method === "prompts/list") {
    return { jsonrpc: "2.0", id, result: { prompts: MCP_PROMPTS } };
  }

  if (method === "prompts/get") {
    const promptName = params?.name;
    if (!promptName || typeof promptName !== "string") {
      return {
        jsonrpc: "2.0",
        id,
        error: { code: -32602, message: "Missing required params.name for prompts/get." },
      };
    }
    try {
      const result = executePromptGet(promptName, params?.arguments || {});
      return { jsonrpc: "2.0", id, result };
    } catch (err) {
      return {
        jsonrpc: "2.0",
        id,
        error: { code: -32602, message: err.message },
      };
    }
  }

  if (method === "resources/list") {
    return { jsonrpc: "2.0", id, result: { resources: MCP_RESOURCES } };
  }

  if (method === "resources/read") {
    const uri = params?.uri;
    if (!uri || typeof uri !== "string") {
      return {
        jsonrpc: "2.0",
        id,
        error: { code: -32602, message: "Missing required params.uri for resources/read." },
      };
    }
    try {
      const result = executeResourceRead(uri);
      return { jsonrpc: "2.0", id, result };
    } catch (err) {
      return {
        jsonrpc: "2.0",
        id,
        error: { code: -32602, message: err.message },
      };
    }
  }

  if (isNotification) return null;
  return {
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}

// 启动基于标准输入输出的 MCP 服务器，自动探测 Content-Length 帧与 NDJSON 行帧
export function startMcpServer(inputStream = process.stdin, outputStream = process.stdout) {
  let buffer = Buffer.alloc(0);
  let framingMode = null;

  const sendResponse = (payload) => {
    if (!payload) return;
    const json = JSON.stringify(payload);
    if (framingMode === "content-length") {
      const byteLen = Buffer.byteLength(json, "utf8");
      outputStream.write(`Content-Length: ${byteLen}\r\n\r\n${json}`);
    } else {
      outputStream.write(`${json}\n`);
    }
  };

  const processMessageText = (rawText) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      sendResponse({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error: invalid JSON." },
      });
      return;
    }
    const reply = handleMcpMessage(parsed);
    if (reply) sendResponse(reply);
  };

  const drainBuffer = () => {
    while (buffer.length > 0) {
      const prefix = buffer.subarray(0, Math.min(buffer.length, 32)).toString("utf8");
      if (/^Content-Length:/i.test(prefix)) {
        framingMode = "content-length";
        const headerEnd = buffer.indexOf("\r\n\r\n");
        if (headerEnd === -1) return;
        const headerText = buffer.subarray(0, headerEnd).toString("utf8");
        const lenMatch = headerText.match(/Content-Length:\s*(\d+)/i);
        if (!lenMatch) {
          buffer = buffer.subarray(headerEnd + 4);
          continue;
        }
        const contentLen = Number(lenMatch[1]);
        const totalLen = headerEnd + 4 + contentLen;
        if (buffer.length < totalLen) return;
        const body = buffer.subarray(headerEnd + 4, totalLen).toString("utf8");
        buffer = buffer.subarray(totalLen);
        processMessageText(body);
      } else {
        const nlIdx = buffer.indexOf("\n");
        if (nlIdx === -1) return;
        if (!framingMode) framingMode = "ndjson";
        const line = buffer.subarray(0, nlIdx).toString("utf8");
        buffer = buffer.subarray(nlIdx + 1);
        processMessageText(line);
      }
    }
  };

  inputStream.on("data", (chunk) => {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, "utf8");
    buffer = Buffer.concat([buffer, buf]);
    drainBuffer();
  });

  inputStream.on("end", () => {
    if (buffer.length > 0 && framingMode !== "content-length") {
      processMessageText(buffer.toString("utf8"));
      buffer = Buffer.alloc(0);
    }
  });
}
