// 全书跨载体原子改名文件系统协调层（先全量内存预演校验，确认无碰撞与台账错误后再原子落盘）
import fs from "node:fs";
import path from "node:path";
import { findProjectConfig } from "./config-loader.mjs";
import { collectTextFiles } from "./calibrator.mjs";
import { validateLedger } from "./core/ledger-manager.mjs";
import {
  normalizeRenamePairs,
  compileSimultaneousReplacer,
  applyReplacerToString,
  renameInProseText,
  detectLedgerRenameCollisions,
  renameInLedger,
  renameInSettlementPatch,
  renameInProjectConfig,
  renameInWhitelistText,
} from "./core/renamer.mjs";

export {
  normalizeRenamePairs,
  compileSimultaneousReplacer,
  applyReplacerToString,
  renameInProseText,
  detectLedgerRenameCollisions,
  renameInLedger,
  renameInSettlementPatch,
  renameInProjectConfig,
  renameInWhitelistText,
};

const SKIP_PROJECT_SUBDIRS = new Set([
  ".git",
  ".agents",
  "node_modules",
  "_reviews",
  "_public",
  "inkbone",
  "dist",
]);

// 递归收集项目目录下的 _settlements/*.json 补丁文件
function collectSettlementFiles(rootDir) {
  const results = [];
  if (!fs.existsSync(rootDir)) return results;

  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith(".")) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "_settlements") {
          for (const sub of fs.readdirSync(full, { withFileTypes: true })) {
            if (sub.isFile() && sub.name.endsWith(".json")) {
              results.push(path.join(full, sub.name));
            }
          }
        } else if (!SKIP_PROJECT_SUBDIRS.has(entry.name) && !entry.name.startsWith("_")) {
          walk(full);
        }
      }
    }
  };
  walk(rootDir);
  return results.sort();
}

// 递归收集小说项目下的正文与大纲 Markdown/TXT 文件（排除备份目录、审读目录与说明文档）
function collectProjectProseFiles(rootDir) {
  const results = [];
  if (!fs.existsSync(rootDir)) return results;

  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith(".")) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (SKIP_PROJECT_SUBDIRS.has(entry.name) || entry.name.startsWith("_")) continue;
        walk(full);
      } else if (
        entry.isFile() &&
        /\.(md|txt)$/iu.test(entry.name) &&
        !/^(README|CHANGELOG|LICENSE|CONTRIBUTING)/iu.test(entry.name)
      ) {
        results.push(full);
      }
    }
  };
  walk(rootDir);
  return results.sort();
}

// 在整本小说项目目录（或显式文件集合）上执行事务级全载体改名：预校验通过后才一次性写盘
export function renameAcrossProject(targetInput, pairsInput, options = {}) {
  const force = Boolean(options.force);
  const dryRun = Boolean(options.dryRun);
  const pairs = normalizeRenamePairs(pairsInput, {
    allowSingleChar: Boolean(options.allowSingleChar || force),
  });
  const renameOpts = {
    allowSingleChar: Boolean(options.allowSingleChar || force),
    allowTargetMerge: Boolean(options.allowTargetMerge || force),
    recordDeprecated: options.recordDeprecated !== false,
    includeProjectTitle: options.includeProjectTitle !== false,
  };

  const rawTargets = Array.isArray(targetInput) ? targetInput : [targetInput || "."];
  const primaryAbs = path.resolve(rawTargets[0]);
  const startDir =
    fs.existsSync(primaryAbs) && fs.statSync(primaryAbs).isDirectory()
      ? primaryAbs
      : path.dirname(primaryAbs);

  const explicitConfigPath = options.projectPath
    ? path.resolve(options.projectPath)
    : findProjectConfig(startDir);
  const projectRoot = explicitConfigPath
    ? path.dirname(explicitConfigPath)
    : startDir;

  let configPath =
    explicitConfigPath && fs.existsSync(explicitConfigPath) ? explicitConfigPath : null;
  let rawConfig = null;
  if (configPath) {
    rawConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
  }

  let ledgerPath = null;
  if (typeof options.ledgerPath === "string" && options.ledgerPath.trim()) {
    ledgerPath = path.resolve(options.ledgerPath);
    if (!fs.existsSync(ledgerPath)) {
      throw new Error(`Ledger file not found: ${ledgerPath}`);
    }
  } else if (rawConfig?.ledgerFile) {
    const candidate = path.resolve(projectRoot, rawConfig.ledgerFile);
    if (fs.existsSync(candidate)) ledgerPath = candidate;
  } else {
    const defaultLedger = path.join(projectRoot, "ledger.json");
    if (fs.existsSync(defaultLedger)) ledgerPath = defaultLedger;
  }

  const whitelistPath = rawConfig?.whitelistFile
    ? path.resolve(projectRoot, rawConfig.whitelistFile)
    : fs.existsSync(path.join(projectRoot, ".inkbone-whitelist"))
      ? path.join(projectRoot, ".inkbone-whitelist")
      : null;

  const rulesFilePath =
    rawConfig?.rulesFile && fs.existsSync(path.resolve(projectRoot, rawConfig.rulesFile))
      ? path.resolve(projectRoot, rawConfig.rulesFile)
      : null;

  const settlementFiles = options.skipSettlements
    ? []
    : collectSettlementFiles(projectRoot);

  const proseFiles =
    rawTargets.length === 1 &&
    fs.existsSync(primaryAbs) &&
    fs.statSync(primaryAbs).isDirectory() &&
    primaryAbs === projectRoot
      ? collectProjectProseFiles(projectRoot)
      : collectTextFiles(rawTargets);

  // 阶段 1：全量内存预演（任何解析异常、目标角色撞车或台账校验恶化都在写盘前直接拦截）
  const writePlan = [];
  const totalsByPair = {};
  for (const p of pairs) totalsByPair[p.from] = 0;
  const accumulate = (byFrom) => {
    for (const [k, v] of Object.entries(byFrom || {})) {
      totalsByPair[k] = (totalsByPair[k] || 0) + v;
    }
  };

  let collisions = [];
  let ledgerHealth = null;
  let addedDeprecated = [];

  if (ledgerPath) {
    const ledgerObj = JSON.parse(fs.readFileSync(ledgerPath, "utf8"));
    const preHealth = validateLedger(ledgerObj);
    collisions = detectLedgerRenameCollisions(ledgerObj, pairs);
    const ledgerRes = renameInLedger(ledgerObj, pairs, renameOpts);
    addedDeprecated = ledgerRes.addedDeprecated;
    ledgerHealth = validateLedger(ledgerRes.ledger);
    // 若改名前台账无 error，改名后产生了新 error（且未强制），立即阻断落盘
    if (preHealth.summary.error === 0 && ledgerHealth.summary.error > 0 && !force) {
      throw new Error(
        `Post-rename ledger validation failed with ${ledgerHealth.summary.error} error(s): ${ledgerHealth.issues.map((i) => i.code).join(", ")}`
      );
    }
    accumulate(ledgerRes.replacementsByPair);
    if (ledgerRes.changed) {
      writePlan.push({
        kind: "ledger",
        path: ledgerPath,
        replacements: ledgerRes.totalReplacements,
        content: JSON.stringify(ledgerRes.ledger, null, 2) + "\n",
      });
    }
  }

  if (configPath && rawConfig) {
    const cfgRes = renameInProjectConfig(rawConfig, pairs, renameOpts);
    accumulate(cfgRes.replacementsByPair);
    if (cfgRes.changed) {
      writePlan.push({
        kind: "project_config",
        path: configPath,
        replacements: cfgRes.totalReplacements,
        content: JSON.stringify(cfgRes.config, null, 2) + "\n",
      });
    }
  }

  if (rulesFilePath) {
    const rawRules = JSON.parse(fs.readFileSync(rulesFilePath, "utf8"));
    const rulesRes = renameInProjectConfig({ projectRules: rawRules }, pairs, renameOpts);
    accumulate(rulesRes.replacementsByPair);
    if (rulesRes.changed) {
      writePlan.push({
        kind: "rules_file",
        path: rulesFilePath,
        replacements: rulesRes.totalReplacements,
        content: JSON.stringify(rulesRes.config.projectRules, null, 2) + "\n",
      });
    }
  }

  if (whitelistPath && fs.existsSync(whitelistPath)) {
    const rawWl = fs.readFileSync(whitelistPath, "utf8");
    const wlRes = renameInWhitelistText(rawWl, pairs, renameOpts);
    accumulate(wlRes.replacementsByPair);
    if (wlRes.changed) {
      writePlan.push({
        kind: "whitelist",
        path: whitelistPath,
        replacements: wlRes.totalReplacements,
        content: wlRes.output,
      });
    }
  }

  for (const sf of settlementFiles) {
    const rawPatch = JSON.parse(fs.readFileSync(sf, "utf8"));
    const patchRes = renameInSettlementPatch(rawPatch, pairs, renameOpts);
    accumulate(patchRes.replacementsByPair);
    if (patchRes.changed) {
      writePlan.push({
        kind: "settlement",
        path: sf,
        replacements: patchRes.totalReplacements,
        content: JSON.stringify(patchRes.patch, null, 2) + "\n",
      });
    }
  }

  const preExistingTargetWarnings = [];
  for (const pf of proseFiles) {
    const rawText = fs.readFileSync(pf, "utf8");
    const proseRes = renameInProseText(rawText, pairs, renameOpts);
    accumulate(proseRes.replacementsByPair);
    for (const [targetTerm, cnt] of Object.entries(proseRes.preExistingTargets)) {
      preExistingTargetWarnings.push({
        file: path.relative(projectRoot, pf) || path.basename(pf),
        target: targetTerm,
        existingCount: cnt,
      });
    }
    if (proseRes.changed) {
      writePlan.push({
        kind: "prose",
        path: pf,
        replacements: proseRes.totalReplacements,
        lineCountChanged: proseRes.lineHits.length,
        content: proseRes.output,
      });
    }
  }

  // 阶段 2：仅当非 dryRun 时统一落盘（先写临时文件再 rename 覆盖，防止半截写坏）
  if (!dryRun) {
    for (const item of writePlan) {
      const tmpPath = `${item.path}.inkbone-rename-tmp-${process.pid}`;
      fs.writeFileSync(tmpPath, item.content, "utf8");
      fs.renameSync(tmpPath, item.path);
    }
  }

  const totalReplacements = Object.values(totalsByPair).reduce((a, b) => a + b, 0);

  return {
    dryRun,
    wroteFiles: !dryRun && writePlan.length > 0,
    projectRoot,
    pairs,
    filesChangedCount: writePlan.length,
    totalReplacements,
    replacementsByPair: totalsByPair,
    addedDeprecated,
    collisions,
    preExistingTargetWarnings,
    ledgerHealth: ledgerHealth
      ? { pass: ledgerHealth.pass, summary: ledgerHealth.summary }
      : null,
    changedFiles: writePlan.map(({ content: _c, ...meta }) => ({
      ...meta,
      relativePath: path.relative(projectRoot, meta.path) || path.basename(meta.path),
    })),
  };
}
