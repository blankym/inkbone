// 纯内存、浏览器安全的零版权跨书“个人技法卡库”核心引擎（零 node:* 依赖、零汉字字面量）
// 原则：只沉淀结构化技法动作、防踩坑条款或作者原创短切片（<=320 汉字），严禁收录第三方受版权保护正文摘抄

export const CRAFT_CARD_SCENE_TAGS = Object.freeze([
  "cold_open",
  "clash_banter",
  "solo_suspense",
  "kinetic_craft_combat",
  "formal_court",
  "auction_snipe",
  "payoff_reversal",
  "cliffhanger_hook",
  "foreshadow_plant",
  "character_entrance",
]);

export const CRAFT_CARD_ORIGINS = Object.freeze(["abstract-craft", "self-authored"]);
export const MAX_SELF_EXCERPT_HAN = 320;
const CARD_ID_RE = /^[a-z0-9][a-z0-9_-]{1,63}$/u;
const HAN_RE = /\p{Script=Han}/gu;

export function countCardHan(text) {
  const matches = String(text || "").match(HAN_RE);
  return matches ? matches.length : 0;
}

export function slugifyCardId(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/gu, "-")
    .replace(/^-+|-+$/gu, "")
    .slice(0, 64);
}

// 校验单张个人技法卡：强制防版权外泄门禁与基本结构完整
export function validateCraftCard(card) {
  const errors = [];
  if (!card || typeof card !== "object") {
    return { valid: false, errors: ["Card must be a JSON object."] };
  }

  const id = String(card.id || "").trim();
  if (!CARD_ID_RE.test(id)) {
    errors.push("Card id must match /^[a-z0-9][a-z0-9_-]{1,63}$/.");
  }

  const title = String(card.title || "").trim();
  if (!title) {
    errors.push("Card title is required.");
  }

  const sceneTag = String(card.sceneTag || "").trim();
  if (!sceneTag || !/^[a-z0-9][a-z0-9_-]{1,47}$/u.test(sceneTag)) {
    errors.push("Card sceneTag must be a lowercase slug (e.g. cold_open, clash_banter).");
  }

  const summary = String(card.summary || "").trim();
  if (!summary) {
    errors.push("Card summary describing the target writing problem is required.");
  }

  const beats = Array.isArray(card.beats)
    ? card.beats.map((b) => String(b || "").trim()).filter(Boolean)
    : [];
  if (beats.length === 0) {
    errors.push("Card must include at least one structural craft step in beats[].");
  }

  const sourceOrigin = String(card.sourceOrigin || "abstract-craft").trim();
  if (!CRAFT_CARD_ORIGINS.includes(sourceOrigin)) {
    errors.push(
      `Unsupported sourceOrigin "${sourceOrigin}". Only "abstract-craft" or "self-authored" is allowed to protect copyright.`
    );
  }

  const ownExcerpt = String(card.ownExcerpt || "").trim();
  if (ownExcerpt) {
    if (sourceOrigin !== "self-authored") {
      errors.push(
        "ownExcerpt is only permitted when sourceOrigin is \"self-authored\" (never store third-party prose verbatim)."
      );
    }
    const hanLen = countCardHan(ownExcerpt);
    if (hanLen > MAX_SELF_EXCERPT_HAN) {
      errors.push(
        `ownExcerpt exceeds ${MAX_SELF_EXCERPT_HAN} Han chars (${hanLen}); keep snippets concise to preserve cadence without bloat.`
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function normalizeCraftCard(card, { scope = "user", nowIso = null } = {}) {
  const check = validateCraftCard(card);
  if (!check.valid) {
    throw new Error(`Invalid craft card: ${check.errors.join(" ")}`);
  }
  const tags = Array.isArray(card.tags)
    ? Array.from(new Set(card.tags.map((t) => String(t || "").trim()).filter(Boolean)))
    : [];
  return {
    id: String(card.id).trim(),
    title: String(card.title).trim(),
    sceneTag: String(card.sceneTag).trim(),
    genre: String(card.genre || "any").trim() || "any",
    sourceOrigin: String(card.sourceOrigin || "abstract-craft").trim(),
    summary: String(card.summary).trim(),
    beats: card.beats.map((b) => String(b).trim()).filter(Boolean),
    antiPatterns: Array.isArray(card.antiPatterns)
      ? card.antiPatterns.map((x) => String(x || "").trim()).filter(Boolean)
      : [],
    ...(card.ownExcerpt && String(card.ownExcerpt).trim()
      ? { ownExcerpt: String(card.ownExcerpt).trim() }
      : {}),
    ...(tags.length > 0 ? { tags } : {}),
    updatedAt: card.updatedAt || nowIso || new Date().toISOString(),
    ...(scope ? { scope } : {}),
  };
}

// 合并用户全局库与当前项目库（同 id 时项目卡覆盖用户卡；默认选中同样按项目优先继承）
export function mergeCardLibraries(userLib = {}, projectLib = {}) {
  const byId = new Map();
  for (const raw of userLib.cards || []) {
    if (raw && raw.id) byId.set(raw.id, { ...raw, scope: "user" });
  }
  for (const raw of projectLib.cards || []) {
    if (raw && raw.id) byId.set(raw.id, { ...raw, scope: "project" });
  }

  const defaultsByTag = {};
  const userDefaults = userLib.defaultsByTag || {};
  const projectDefaults = projectLib.defaultsByTag || {};
  for (const tag of new Set([...Object.keys(userDefaults), ...Object.keys(projectDefaults)])) {
    const chosen = projectDefaults[tag]?.length ? projectDefaults[tag] : userDefaults[tag] || [];
    const validIds = chosen.filter((id) => byId.has(id));
    if (validIds.length > 0) defaultsByTag[tag] = validIds;
  }

  return {
    cards: Array.from(byId.values()).sort((a, b) => a.id.localeCompare(b.id)),
    defaultsByTag,
  };
}

// 按写作场景标签、题材与关键词查询技法卡（匹配当前场景的默认卡自动置顶）
export function queryCraftCards(
  mergedLibrary,
  { sceneTag = "", genre = "", query = "", limit = 5 } = {}
) {
  const cards = mergedLibrary?.cards || [];
  const defaultsByTag = mergedLibrary?.defaultsByTag || {};
  const wantTag = String(sceneTag || "").trim().toLowerCase();
  const wantGenre = String(genre || "").trim().toLowerCase();
  const qTokens = String(query || "")
    .trim()
    .toLowerCase()
    .split(/\s+/u)
    .filter(Boolean);

  const defaultIdSet = new Set(wantTag ? defaultsByTag[wantTag] || [] : []);
  if (!wantTag) {
    for (const ids of Object.values(defaultsByTag)) {
      for (const id of ids) defaultIdSet.add(id);
    }
  }

  const scored = [];
  for (const card of cards) {
    const cardTag = String(card.sceneTag || "").toLowerCase();
    const cardGenre = String(card.genre || "any").toLowerCase();

    if (wantTag && cardTag !== wantTag) continue;
    if (wantGenre && cardGenre !== "any" && cardGenre !== wantGenre) continue;

    const haystack = [
      card.id,
      card.title,
      card.sceneTag,
      card.genre,
      card.summary,
      ...(card.beats || []),
      ...(card.antiPatterns || []),
      ...(card.tags || []),
    ]
      .join(" ")
      .toLowerCase();

    let tokenHits = 0;
    if (qTokens.length > 0) {
      for (const tok of qTokens) {
        if (haystack.includes(tok)) tokenHits += 1;
      }
      if (tokenHits === 0) continue;
    }

    let score = 10;
    const isDefault = defaultIdSet.has(card.id);
    if (isDefault) score += 100;
    if (card.scope === "project") score += 20;
    if (wantGenre && cardGenre === wantGenre) score += 15;
    score += tokenHits * 10;

    scored.push({
      ...card,
      isDefault,
      matchScore: score,
    });
  }

  scored.sort((a, b) => b.matchScore - a.matchScore || a.id.localeCompare(b.id));
  const maxItems = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 5;
  return scored.slice(0, maxItems);
}

// 渲染为可直接给 Agent 或作者阅读的精简 Markdown 摘要
export function formatCraftCardsMarkdown(cards = [], title = "Personal Craft Cards") {
  if (!cards || cards.length === 0) {
    return `# ${title}\n\nNo matching craft cards found.\n`;
  }
  const lines = [`# ${title} (${cards.length})`, ""];
  for (const c of cards) {
    const badges = [
      `id: \`${c.id}\``,
      `scene: \`${c.sceneTag}\``,
      `genre: \`${c.genre || "any"}\``,
      `scope: \`${c.scope || "user"}\``,
      ...(c.isDefault ? ["DEFAULT"] : []),
    ].join(" | ");
    lines.push(`## ${c.title}`);
    lines.push(`- ${badges}`);
    lines.push(`- **Purpose**: ${c.summary}`);
    if (c.beats && c.beats.length > 0) {
      lines.push("- **Craft Moves**:");
      for (const b of c.beats) lines.push(`  - ${b}`);
    }
    if (c.antiPatterns && c.antiPatterns.length > 0) {
      lines.push("- **Avoid**:");
      for (const a of c.antiPatterns) lines.push(`  - ${a}`);
    }
    if (c.ownExcerpt) {
      lines.push(`- **Self-Authored Excerpt**: ${c.ownExcerpt}`);
    }
    lines.push("");
  }
  return lines.join("\n");
}
