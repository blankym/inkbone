// 纯内存、浏览器安全的工作流档位与个人/项目偏好继承解析引擎（零 node:* 依赖、零汉字字面量）

export const WORKFLOW_STATE_VALUES = Object.freeze(["inherit", "off", "auto", "on"]);

export function listWorkflowModes(presetsConfig) {
  const modesObj = presetsConfig?.modes || {};
  return Object.values(modesObj).map((m) => ({
    id: m.id,
    track: m.track || "A",
    labelZh: m.labelZh || m.id,
    labelEn: m.labelEn || m.id,
    badgeZh: m.badgeZh || "",
    summaryZh: m.summaryZh || "",
    costNoteZh: m.costNoteZh || "",
    settings: { ...(m.settings || {}) },
  }));
}

export function normalizePreferenceLayer(layer = {}, presetsConfig = null) {
  const validStates = new Set(WORKFLOW_STATE_VALUES);
  const validModes = new Set(Object.keys(presetsConfig?.modes || {}));
  const raw = layer && typeof layer === "object" ? layer : {};
  const mode =
    typeof raw.mode === "string" && (!validModes.size || validModes.has(raw.mode))
      ? raw.mode
      : null;

  const overrides = {};
  const rawOverrides =
    raw.overrides && typeof raw.overrides === "object" ? raw.overrides : raw.settings || {};
  for (const [key, val] of Object.entries(rawOverrides)) {
    if (typeof val === "string" && validStates.has(val) && val !== "inherit") {
      overrides[key] = val;
    }
  }

  return {
    ...(mode ? { mode } : {}),
    overrides,
  };
}

// 解析最终生效偏好：内置默认模式 -> 用户全局偏好（~/.inkbone/preferences.json）-> 项目级覆盖（novel.json / .inkbone/preferences.json）
export function resolveWorkflowPreferences(
  presetsConfig,
  userLayer = null,
  projectLayer = null
) {
  const modes = presetsConfig?.modes || {};
  const defaultModeId =
    presetsConfig?.defaultMode && modes[presetsConfig.defaultMode]
      ? presetsConfig.defaultMode
      : Object.keys(modes)[0] || "daily-fast";

  const normUser = normalizePreferenceLayer(userLayer, presetsConfig);
  const normProject = normalizePreferenceLayer(projectLayer, presetsConfig);

  const activeModeId = normProject.mode || normUser.mode || defaultModeId;
  const activeMode = modes[activeModeId] || modes[defaultModeId] || {
    id: activeModeId,
    track: "A",
    settings: {},
  };

  const settingDefs = presetsConfig?.settingDefs || [];
  const allKeys = new Set([
    ...settingDefs.map((d) => d.key),
    ...Object.keys(activeMode.settings || {}),
    ...Object.keys(normUser.overrides),
    ...Object.keys(normProject.overrides),
  ]);

  const effective = {};
  const provenance = {};

  for (const key of allKeys) {
    const baseVal = activeMode.settings?.[key] || "off";
    let val = baseVal;
    let source = `mode:${activeModeId}`;

    if (normUser.overrides[key]) {
      val = normUser.overrides[key];
      source = "user";
    }
    if (normProject.overrides[key]) {
      val = normProject.overrides[key];
      source = "project";
    }
    effective[key] = val;
    provenance[key] = source;
  }

  return {
    mode: activeModeId,
    modeSource: normProject.mode ? "project" : normUser.mode ? "user" : "default",
    track: activeMode.track || "A",
    effective,
    provenance,
    cliFlags: buildRecommendedCliFlags(effective),
  };
}

// 将生效偏好映射为可直接复制到终端或写进项目文档的 CLI 参数建议
export function buildRecommendedCliFlags(effective = {}) {
  const packetFlags = [];
  if (effective.withAnchor === "on") packetFlags.push("--with-anchor");
  if (effective.withCards === "on") packetFlags.push("--with-cards");

  const auditFlags = [];
  if (effective.aigcGuard === "on") auditFlags.push("--aigc-guard");
  if (effective.goldenThree === "on") auditFlags.push("--golden-three");
  if (effective.signingGuard === "on") auditFlags.push("--signing-guard");
  if (effective.strictAudit === "on") auditFlags.push("--strict");

  return {
    packet: packetFlags,
    audit: auditFlags,
    useCouncil: effective.councilReview === "on",
    useLockGreen: effective.lockGreen === "on",
    useDraftSettle: effective.autoDraftSettle === "on",
  };
}

// 构造可直接保存为项目 novel.json 的配置片段（兼容 InkBone 四层规则引擎）
export function buildNovelJsonConfig({
  title = "",
  genre = "classical-xianxia",
  subgenre = "",
  preset = "",
  variant = "auto",
  platform = "qimao",
  mode = "daily-fast",
  overrides = {},
} = {}) {
  const cleanOverrides = {};
  for (const [k, v] of Object.entries(overrides || {})) {
    if (v && v !== "inherit") cleanOverrides[k] = v;
  }
  const out = {
    title: title || "Untitled Novel",
    genre: genre || "classical-xianxia",
    ...(subgenre ? { subgenre } : {}),
    ...(preset ? { preset } : {}),
    variant: variant || "auto",
    platform: platform || "qimao",
    ledgerFile: "ledger.json",
    whitelistFile: ".inkbone-whitelist",
    workflowPreferences: {
      mode,
      ...(Object.keys(cleanOverrides).length > 0 ? { overrides: cleanOverrides } : {}),
    },
    disabledRuleIds: [],
    projectRules: {
      registerRules: [],
      clicheRules: [],
      fillerRules: [],
    },
  };
  return out;
}

// 构造可直接保存为 ~/.inkbone/preferences.json 的用户全局偏好对象
export function buildUserPreferencesConfig({
  mode = "daily-fast",
  overrides = {},
  defaultGenre = "",
  defaultPlatform = "qimao",
} = {}) {
  const cleanOverrides = {};
  for (const [k, v] of Object.entries(overrides || {})) {
    if (v && v !== "inherit") cleanOverrides[k] = v;
  }
  return {
    version: "1.0.0",
    mode,
    ...(defaultGenre ? { defaultGenre } : {}),
    ...(defaultPlatform ? { defaultPlatform } : {}),
    overrides: cleanOverrides,
  };
}
