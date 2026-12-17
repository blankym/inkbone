// 个人技法卡库的本地持久化封装（支持用户全局 ~/.inkbone/cards 与项目级 .inkbone/cards 双层继承）
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  CRAFT_CARD_SCENE_TAGS,
  CRAFT_CARD_ORIGINS,
  MAX_SELF_EXCERPT_HAN,
  countCardHan,
  slugifyCardId,
  validateCraftCard,
  normalizeCraftCard,
  mergeCardLibraries,
  queryCraftCards,
  formatCraftCardsMarkdown,
} from "./core/card-library.mjs";

export {
  CRAFT_CARD_SCENE_TAGS,
  CRAFT_CARD_ORIGINS,
  MAX_SELF_EXCERPT_HAN,
  countCardHan,
  slugifyCardId,
  validateCraftCard,
  normalizeCraftCard,
  mergeCardLibraries,
  queryCraftCards,
  formatCraftCardsMarkdown,
};

export function resolveInkboneUserHome(overrideHome = null) {
  if (overrideHome) return path.resolve(overrideHome);
  if (process.env.INKBONE_HOME && process.env.INKBONE_HOME.trim()) {
    return path.resolve(process.env.INKBONE_HOME.trim());
  }
  return path.join(os.homedir(), ".inkbone");
}

export function resolveCardLibraryDirs({ projectDir = null, userHomeDir = null } = {}) {
  const userHome = resolveInkboneUserHome(userHomeDir);
  const userDir = path.join(userHome, "cards");
  const projectCardsDir = projectDir ? path.join(path.resolve(projectDir), ".inkbone", "cards") : null;
  return { userDir, projectDir: projectCardsDir };
}

function readSingleCardDir(dirPath, scope) {
  if (!dirPath || !fs.existsSync(dirPath)) {
    return { cards: [], defaultsByTag: {} };
  }
  const cards = [];
  let defaultsByTag = {};
  const registryPath = path.join(dirPath, "registry.json");
  if (fs.existsSync(registryPath)) {
    try {
      const reg = JSON.parse(fs.readFileSync(registryPath, "utf8"));
      if (reg && typeof reg.defaultsByTag === "object") {
        defaultsByTag = reg.defaultsByTag;
      }
    } catch {
      defaultsByTag = {};
    }
  }
  for (const entry of fs.readdirSync(dirPath).sort()) {
    if (!entry.endsWith(".json") || entry === "registry.json") continue;
    const fp = path.join(dirPath, entry);
    try {
      const parsed = JSON.parse(fs.readFileSync(fp, "utf8"));
      const check = validateCraftCard(parsed);
      if (check.valid) {
        cards.push({ ...parsed, scope, filePath: fp });
      }
    } catch {
      // ignore unreadable non-card json
    }
  }
  return { cards, defaultsByTag };
}

export function loadCardLibraries({ projectDir = null, userHomeDir = null } = {}) {
  const dirs = resolveCardLibraryDirs({ projectDir, userHomeDir });
  const userLib = readSingleCardDir(dirs.userDir, "user");
  const projectLib = dirs.projectDir ? readSingleCardDir(dirs.projectDir, "project") : { cards: [], defaultsByTag: {} };
  const merged = mergeCardLibraries(userLib, projectLib);
  return {
    ...merged,
    dirs,
    counts: {
      user: userLib.cards.length,
      project: projectLib.cards.length,
      total: merged.cards.length,
    },
  };
}

export function saveCraftCard(card, { scope = "project", projectDir = null, userHomeDir = null } = {}) {
  const dirs = resolveCardLibraryDirs({ projectDir, userHomeDir });
  const targetDir = scope === "user" ? dirs.userDir : dirs.projectDir;
  if (!targetDir) {
    throw new Error("Project directory is required when saving a project-scoped craft card.");
  }
  const normalized = normalizeCraftCard(card, { scope });
  fs.mkdirSync(targetDir, { recursive: true });
  const filePath = path.join(targetDir, `${normalized.id}.json`);
  const payload = { ...normalized };
  delete payload.scope;
  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2) + "\n", "utf8");
  return { card: normalized, filePath, scope };
}

export function setDefaultCraftCard(
  cardId,
  { sceneTag = "", scope = "project", projectDir = null, userHomeDir = null, replace = false } = {}
) {
  const loaded = loadCardLibraries({ projectDir, userHomeDir });
  const targetCard = loaded.cards.find((c) => c.id === cardId);
  if (!targetCard) {
    throw new Error(`Craft card not found: ${cardId}`);
  }
  const resolvedTag = String(sceneTag || targetCard.sceneTag || "").trim();
  const targetDir = scope === "user" ? loaded.dirs.userDir : loaded.dirs.projectDir;
  if (!targetDir) {
    throw new Error("Project directory is required when setting a project-scoped default craft card.");
  }
  fs.mkdirSync(targetDir, { recursive: true });
  const registryPath = path.join(targetDir, "registry.json");
  let reg = { version: "1.0.0", defaultsByTag: {} };
  if (fs.existsSync(registryPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(registryPath, "utf8"));
      if (parsed && typeof parsed === "object") {
        reg = {
          version: parsed.version || "1.0.0",
          defaultsByTag: { ...(parsed.defaultsByTag || {}) },
        };
      }
    } catch {
      reg = { version: "1.0.0", defaultsByTag: {} };
    }
  }
  const existing = Array.isArray(reg.defaultsByTag[resolvedTag]) ? reg.defaultsByTag[resolvedTag] : [];
  reg.defaultsByTag[resolvedTag] = replace
    ? [cardId]
    : Array.from(new Set([cardId, ...existing]));
  fs.writeFileSync(registryPath, JSON.stringify(reg, null, 2) + "\n", "utf8");
  return { registryPath, sceneTag: resolvedTag, defaults: reg.defaultsByTag[resolvedTag], scope };
}

export function removeCraftCard(cardId, { scope = "project", projectDir = null, userHomeDir = null } = {}) {
  const dirs = resolveCardLibraryDirs({ projectDir, userHomeDir });
  const targetDir = scope === "user" ? dirs.userDir : dirs.projectDir;
  if (!targetDir) {
    throw new Error("Project directory is required when removing a project-scoped craft card.");
  }
  const filePath = path.join(targetDir, `${cardId}.json`);
  if (!fs.existsSync(filePath)) {
    return { removed: false, filePath, scope };
  }
  fs.unlinkSync(filePath);
  return { removed: true, filePath, scope };
}
