// 工作流档位与个人/项目偏好的本地读写封装（位于 skill 安装目录外，升级不丢偏好）
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  WORKFLOW_STATE_VALUES,
  listWorkflowModes,
  normalizePreferenceLayer,
  resolveWorkflowPreferences,
  buildRecommendedCliFlags,
  buildNovelJsonConfig,
  buildUserPreferencesConfig,
} from "./core/workflow-presets.mjs";
import { resolveInkboneUserHome } from "./card-library.mjs";

export {
  WORKFLOW_STATE_VALUES,
  listWorkflowModes,
  normalizePreferenceLayer,
  resolveWorkflowPreferences,
  buildRecommendedCliFlags,
  buildNovelJsonConfig,
  buildUserPreferencesConfig,
};

const currentFile = fileURLToPath(import.meta.url);
const configsDir = path.resolve(path.dirname(currentFile), "..", "configs");
let cachedWorkflowPresets = null;

export function loadWorkflowPresetsConfig(forceReload = false) {
  if (!cachedWorkflowPresets || forceReload) {
    const fp = path.join(configsDir, "workflow-presets.json");
    cachedWorkflowPresets = JSON.parse(fs.readFileSync(fp, "utf8"));
  }
  return cachedWorkflowPresets;
}

export function resolvePreferencePaths({ projectDir = null, userHomeDir = null } = {}) {
  const userHome = resolveInkboneUserHome(userHomeDir);
  const userPrefsPath = path.join(userHome, "preferences.json");
  const projectAbs = projectDir ? path.resolve(projectDir) : null;
  const projectPrefsPath = projectAbs ? path.join(projectAbs, ".inkbone", "preferences.json") : null;
  const novelJsonPath = projectAbs ? path.join(projectAbs, "novel.json") : null;
  return { userPrefsPath, projectPrefsPath, novelJsonPath };
}

function readJsonSilent(fp) {
  if (!fp || !fs.existsSync(fp)) return null;
  try {
    return JSON.parse(fs.readFileSync(fp, "utf8"));
  } catch {
    return null;
  }
}

export function resolveEffectivePreferences({ projectDir = null, userHomeDir = null } = {}) {
  const presetsConfig = loadWorkflowPresetsConfig();
  const paths = resolvePreferencePaths({ projectDir, userHomeDir });
  const userLayer = readJsonSilent(paths.userPrefsPath);

  let projectLayer = readJsonSilent(paths.projectPrefsPath);
  if (!projectLayer) {
    const novelCfg = readJsonSilent(paths.novelJsonPath);
    if (novelCfg && novelCfg.workflowPreferences) {
      projectLayer = novelCfg.workflowPreferences;
    }
  }

  const resolved = resolveWorkflowPreferences(presetsConfig, userLayer, projectLayer);
  return {
    ...resolved,
    paths: {
      userPrefsPath: paths.userPrefsPath,
      userPrefsFound: Boolean(userLayer),
      projectPrefsPath: paths.projectPrefsPath,
      projectPrefsFound: Boolean(projectLayer),
    },
  };
}

export function saveWorkflowPreferences(
  prefs,
  { scope = "user", projectDir = null, userHomeDir = null } = {}
) {
  const presetsConfig = loadWorkflowPresetsConfig();
  const paths = resolvePreferencePaths({ projectDir, userHomeDir });
  const normalized = normalizePreferenceLayer(prefs, presetsConfig);
  const payload = {
    version: "1.0.0",
    ...normalized,
  };
  const targetPath = scope === "project" ? paths.projectPrefsPath : paths.userPrefsPath;
  if (!targetPath) {
    throw new Error("Project directory is required when saving project-scoped preferences.");
  }
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, JSON.stringify(payload, null, 2) + "\n", "utf8");
  return { filePath: targetPath, scope, preferences: payload };
}
