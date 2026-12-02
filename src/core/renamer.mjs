// 纯内存全书实体安全改名与台账同步引擎（零文件系统依赖、严格零汉字字面量）

const RE_HAN_CHAR = /\p{Script=Han}/u;

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function escapeRegExp(str) {
  return String(str || "").replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}

function countHanChars(str) {
  const m = String(str || "").match(/\p{Script=Han}/gu);
  return m ? m.length : 0;
}

// 归一化并严格校验改名映射列表（支持 [{ from, to }] 或 { oldName: newName } 两种输入）
export function normalizeRenamePairs(pairsInput, options = {}) {
  const rawList = [];
  if (Array.isArray(pairsInput)) {
    for (const item of pairsInput) {
      if (item && typeof item === "object") {
        rawList.push({
          from: String(item.from ?? "").trim(),
          to: String(item.to ?? "").trim(),
        });
      }
    }
  } else if (pairsInput && typeof pairsInput === "object") {
    for (const [from, to] of Object.entries(pairsInput)) {
      rawList.push({
        from: String(from ?? "").trim(),
        to: String(to ?? "").trim(),
      });
    }
  }

  if (rawList.length === 0) {
    throw new Error("At least one rename pair ({ from, to }) is required.");
  }

  const allowSingleChar = Boolean(options.allowSingleChar);
  const seenFrom = new Map();
  const normalized = [];

  for (const pair of rawList) {
    if (!pair.from || !pair.to) {
      throw new Error("Rename pair requires non-empty 'from' and 'to' strings.");
    }
    if (pair.from === pair.to) {
      throw new Error(`Invalid no-op rename pair: "${pair.from}" -> "${pair.to}".`);
    }
    // 默认拦截单汉字直替（例如“林 -> 沈”会污染“树林/森林”），除非显式传 allowSingleChar
    if (
      !allowSingleChar &&
      pair.from.length === 1 &&
      RE_HAN_CHAR.test(pair.from)
    ) {
      throw new Error(
        `Refusing unsafe 1-Han-character rename "${pair.from}" -> "${pair.to}" (pass allowSingleChar/force if intentional).`
      );
    }
    if (seenFrom.has(pair.from)) {
      const prevTo = seenFrom.get(pair.from);
      if (prevTo !== pair.to) {
        throw new Error(
          `Conflicting rename mappings for "${pair.from}": "${prevTo}" vs "${pair.to}".`
        );
      }
      continue;
    }
    seenFrom.set(pair.from, pair.to);
    normalized.push(pair);
  }

  return normalized;
}

// 编译单遍同时替换匹配器：保护已存在的超串目标词（如“开山刀 -> 破限开山刀”二次运行时幂等不叠加），并支持 A<->B 安全互换
export function compileSimultaneousReplacer(pairs) {
  const pairByFrom = new Map();
  const protectedLiterals = new Set();

  for (const p of pairs) {
    pairByFrom.set(p.from, p.to);
    // 若某个新词包含旧词（例如“许铮 -> 许铮铮”或“三号笼 -> 东闸三号笼”），将新词作为保护前缀优先匹配，保证重复执行 100% 幂等
    for (const q of pairs) {
      if (p.to.length > q.from.length && p.to.includes(q.from) && !pairByFrom.has(p.to)) {
        protectedLiterals.add(p.to);
      }
    }
  }

  const tokens = [
    ...Array.from(protectedLiterals),
    ...pairs.map((p) => p.from),
  ].sort((a, b) => b.length - a.length || a.localeCompare(b));

  const alternation = tokens.map(escapeRegExp).join("|");
  const regex = new RegExp(alternation, "gu");

  return {
    pairs,
    pairByFrom,
    protectedLiterals,
    regex,
  };
}

// 对任意单段纯文本执行单遍幂等替换并统计每组映射命中次数
export function applyReplacerToString(input, compiled) {
  const str = String(input ?? "");
  if (!str) {
    return { output: str, changed: false, totalHits: 0, hitsByFrom: {} };
  }
  const hitsByFrom = {};
  let totalHits = 0;

  compiled.regex.lastIndex = 0;
  const output = str.replace(compiled.regex, (matched) => {
    if (compiled.pairByFrom.has(matched)) {
      hitsByFrom[matched] = (hitsByFrom[matched] || 0) + 1;
      totalHits += 1;
      return compiled.pairByFrom.get(matched);
    }
    // 命中受保护的已升级目标超串时原样保留，防止二次叠加
    return matched;
  });

  return {
    output,
    changed: output !== str,
    totalHits,
    hitsByFrom,
  };
}

// 对正文章节或大纲文本执行行级追踪替换，输出行号明细与碰撞提示
export function renameInProseText(rawText, pairsInput, options = {}) {
  const pairs = Array.isArray(pairsInput) && pairsInput._compiled
    ? pairsInput.pairs
    : normalizeRenamePairs(pairsInput, options);
  const compiled = compileSimultaneousReplacer(pairs);
  const text = String(rawText ?? "");
  const lines = text.split(/\r?\n/u);
  const lineEnding = text.includes("\r\n") ? "\r\n" : "\n";

  const replacementsByPair = {};
  for (const p of pairs) replacementsByPair[p.from] = 0;

  const preExistingTargets = {};
  for (const p of pairs) {
    // 若某个 to 同时也是另一组互换的 from（例如 A<->B 对调），它属于合法互换源而非目标碰撞
    if (compiled.pairByFrom.has(p.to)) continue;
    const parts = text.split(p.to);
    const existingCount = parts.length - 1;
    if (existingCount > 0) {
      preExistingTargets[p.to] = existingCount;
    }
  }

  const lineHits = [];
  const outLines = lines.map((line, idx) => {
    const res = applyReplacerToString(line, compiled);
    if (res.changed) {
      for (const [k, count] of Object.entries(res.hitsByFrom)) {
        replacementsByPair[k] = (replacementsByPair[k] || 0) + count;
      }
      lineHits.push({
        line: idx + 1,
        hits: res.totalHits,
        byFrom: res.hitsByFrom,
      });
    }
    return res.output;
  });

  const output = outLines.join(lineEnding);
  const totalReplacements = Object.values(replacementsByPair).reduce((a, b) => a + b, 0);

  return {
    output,
    changed: output !== text,
    totalReplacements,
    replacementsByPair,
    preExistingTargets,
    lineHits,
  };
}

// 递归替换普通字符串或字符串数组中的映射词（保留非字符串字段不变）
function replaceDeepStrings(value, compiled, counter, skipKeys = null) {
  if (typeof value === "string") {
    const res = applyReplacerToString(value, compiled);
    if (res.totalHits > 0) {
      counter.totalHits += res.totalHits;
      for (const [k, cnt] of Object.entries(res.hitsByFrom)) {
        counter.byFrom[k] = (counter.byFrom[k] || 0) + cnt;
      }
    }
    return res.output;
  }
  if (Array.isArray(value)) {
    const mapped = value.map((item) => replaceDeepStrings(item, compiled, counter, skipKeys));
    // 若全是字符串数组，去重保序以避免改名后列表重复
    if (mapped.every((x) => typeof x === "string")) {
      return Array.from(new Set(mapped));
    }
    return mapped;
  }
  if (value && typeof value === "object") {
    const out = {};
    for (const [rawKey, rawVal] of Object.entries(value)) {
      if (skipKeys && skipKeys.has(rawKey)) {
        out[rawKey] = rawVal;
        continue;
      }
      out[rawKey] = replaceDeepStrings(rawVal, compiled, counter, skipKeys);
    }
    return out;
  }
  return value;
}

// 替换以角色名或资源名为键名的字典对象（支持 A<->B 键名互换且不互相覆盖）
function renameRecordMapKeys(recordMap, compiled, counter, options = {}) {
  if (!recordMap || typeof recordMap !== "object" || Array.isArray(recordMap)) {
    return recordMap;
  }
  const allowTargetMerge = Boolean(options.allowTargetMerge);
  const entries = Object.entries(recordMap);
  const originalKeySet = new Set(Object.keys(recordMap));
  const out = {};

  for (const [oldKey, rawVal] of entries) {
    const keyRes = applyReplacerToString(oldKey, compiled);
    const newKey = keyRes.output;
    if (keyRes.changed) {
      counter.renamedKeys.push({ from: oldKey, to: newKey });
      counter.totalHits += keyRes.totalHits;
      for (const [k, cnt] of Object.entries(keyRes.hitsByFrom)) {
        counter.byFrom[k] = (counter.byFrom[k] || 0) + cnt;
      }
      // 碰撞门禁：若目标键原本已独立存在且并非互换源，默认阻断以防止把两个角色快照静默合并丢失
      if (
        originalKeySet.has(newKey) &&
        !compiled.pairByFrom.has(newKey) &&
        !allowTargetMerge
      ) {
        throw new Error(
          `Target key collision in ledger/patch: "${oldKey}" -> "${newKey}" already exists (pass allowTargetMerge/force if intentional).`
        );
      }
    }
    const updatedVal = replaceDeepStrings(rawVal, compiled, counter);
    if (Object.prototype.hasOwnProperty.call(out, newKey) && typeof out[newKey] === "object" && typeof updatedVal === "object") {
      out[newKey] = { ...out[newKey], ...updatedVal };
    } else {
      out[newKey] = updatedVal;
    }
  }

  return out;
}

// 检查台账中是否存在角色改名撞车（例如把“赵莽”改成已经存在的另一位角色“马大成”）
export function detectLedgerRenameCollisions(ledger, pairsInput) {
  const pairs = normalizeRenamePairs(pairsInput, { allowSingleChar: true });
  const pairByFrom = new Map(pairs.map((p) => [p.from, p.to]));
  const existingRoster = new Set([
    ...(Array.isArray(ledger?.characterNames) ? ledger.characterNames : []),
    ...Object.keys(ledger?.characterSnapshots || {}),
    ...Object.keys(ledger?.dormantCharacterSnapshots || {}),
  ]);
  const collisions = [];

  for (const p of pairs) {
    if (countHanChars(p.from) === 1) {
      collisions.push({
        kind: "single_han_risk",
        from: p.from,
        to: p.to,
        detail: `1-Han source "${p.from}" may match unrelated common words`,
      });
    }
    if (existingRoster.has(p.to) && !pairByFrom.has(p.to)) {
      collisions.push({
        kind: "existing_character_collision",
        from: p.from,
        to: p.to,
        detail: `Target "${p.to}" already exists in ledger roster/snapshots`,
      });
    }
  }
  return collisions;
}

// 在内存台账对象上执行全字段原子改名（覆盖主角、角色表、活跃/休眠快照键、阵亡表、资源总账、伏笔、铁律、分卷摘要与章节流水）
export function renameInLedger(ledger, pairsInput, options = {}) {
  if (!ledger || typeof ledger !== "object" || Array.isArray(ledger)) {
    throw new Error("Valid ledger object is required for renameInLedger.");
  }
  const pairs = normalizeRenamePairs(pairsInput, options);
  const compiled = compileSimultaneousReplacer(pairs);
  const allowTargetMerge = Boolean(options.allowTargetMerge);
  const recordDeprecated = options.recordDeprecated !== false;
  const includeProjectTitle = options.includeProjectTitle !== false;

  const existingRoster = new Set([
    ...(Array.isArray(ledger.characterNames) ? ledger.characterNames : []),
    ...Object.keys(ledger.characterSnapshots || {}),
    ...Object.keys(ledger.dormantCharacterSnapshots || {}),
  ]);
  for (const p of pairs) {
    if (
      existingRoster.has(p.to) &&
      existingRoster.has(p.from) &&
      !compiled.pairByFrom.has(p.to) &&
      !allowTargetMerge
    ) {
      throw new Error(
        `Target character collision in ledger: "${p.from}" -> "${p.to}" already exists in roster (pass allowTargetMerge/force if intentional).`
      );
    }
  }

  const next = cloneJson(ledger);
  const counter = { totalHits: 0, byFrom: {}, renamedKeys: [] };
  for (const p of pairs) counter.byFrom[p.from] = 0;

  // 保护原本的 deprecatedTerms 不被替换成新词（旧废弃词必须继续拦旧词，不能把新名字塞进废弃名单）
  const preservedDeprecated = Array.isArray(next.deprecatedTerms)
    ? [...next.deprecatedTerms]
    : [];

  if (includeProjectTitle && typeof next.projectTitle === "string") {
    next.projectTitle = replaceDeepStrings(next.projectTitle, compiled, counter);
  }
  if (next.protagonist !== undefined) {
    next.protagonist = replaceDeepStrings(next.protagonist, compiled, counter);
  }
  if (Array.isArray(next.characterNames)) {
    next.characterNames = replaceDeepStrings(next.characterNames, compiled, counter);
  }
  if (next.characterSnapshots) {
    next.characterSnapshots = renameRecordMapKeys(next.characterSnapshots, compiled, counter, {
      allowTargetMerge,
    });
  }
  if (next.dormantCharacterSnapshots) {
    next.dormantCharacterSnapshots = renameRecordMapKeys(
      next.dormantCharacterSnapshots,
      compiled,
      counter,
      { allowTargetMerge }
    );
  }
  if (Array.isArray(next.deceasedCharacters)) {
    next.deceasedCharacters = replaceDeepStrings(next.deceasedCharacters, compiled, counter);
  }
  if (next.resourceLedger) {
    next.resourceLedger = renameRecordMapKeys(next.resourceLedger, compiled, counter, {
      allowTargetMerge,
    });
  }
  if (Array.isArray(next.knowledgeLedger)) {
    next.knowledgeLedger = replaceDeepStrings(next.knowledgeLedger, compiled, counter);
  }
  if (Array.isArray(next.foreshadowing)) {
    next.foreshadowing = replaceDeepStrings(
      next.foreshadowing,
      compiled,
      counter,
      new Set(["id"])
    );
  }
  if (Array.isArray(next.tacticalProps)) {
    next.tacticalProps = replaceDeepStrings(
      next.tacticalProps,
      compiled,
      counter,
      new Set(["id"])
    );
  }
  if (Array.isArray(next.immutableWorldRules)) {
    next.immutableWorldRules = replaceDeepStrings(
      next.immutableWorldRules,
      compiled,
      counter,
      new Set(["id"])
    );
  }
  if (Array.isArray(next.volumeSummaries)) {
    next.volumeSummaries = replaceDeepStrings(
      next.volumeSummaries,
      compiled,
      counter,
      new Set(["id", "sealedAt"])
    );
  }
  if (next.archivedVolumes && typeof next.archivedVolumes === "object") {
    next.archivedVolumes = replaceDeepStrings(next.archivedVolumes, compiled, counter);
  }
  if (Array.isArray(next.chapters)) {
    next.chapters = next.chapters.map((ch) => {
      if (!ch || typeof ch !== "object") return ch;
      const updatedCh = replaceDeepStrings(
        ch,
        compiled,
        counter,
        new Set(["resourceDeltas"])
      );
      if (ch.resourceDeltas && typeof ch.resourceDeltas === "object") {
        updatedCh.resourceDeltas = renameRecordMapKeys(ch.resourceDeltas, compiled, counter, {
          allowTargetMerge: true,
        });
      }
      return updatedCh;
    });
  }

  // 自动将安全退场的旧名登记到 deprecatedTerms（若新名包含旧名子串或旧名是另一组的新名，则绝不登记以免误杀新名！）
  const newTargets = new Set(pairs.map((p) => p.to));
  const nextDeprecated = new Set(
    preservedDeprecated.filter((term) => !newTargets.has(term))
  );
  const addedDeprecated = [];
  if (recordDeprecated) {
    for (const p of pairs) {
      const containedInAnyNewTarget = pairs.some((q) => q.to.includes(p.from));
      if (!containedInAnyNewTarget && !nextDeprecated.has(p.from)) {
        nextDeprecated.add(p.from);
        addedDeprecated.push(p.from);
      }
    }
  }
  if (nextDeprecated.size > 0 || Array.isArray(ledger.deprecatedTerms)) {
    next.deprecatedTerms = Array.from(nextDeprecated);
  }

  const changed = JSON.stringify(next) !== JSON.stringify(ledger);
  return {
    ledger: next,
    changed,
    totalReplacements: counter.totalHits,
    replacementsByPair: counter.byFrom,
    renamedKeys: counter.renamedKeys,
    addedDeprecated,
  };
}

// 在单章或批量写后结算补丁（_settlements/*.json）上执行同步改名
export function renameInSettlementPatch(patchInput, pairsInput, options = {}) {
  const pairs = normalizeRenamePairs(pairsInput, options);
  const compiled = compileSimultaneousReplacer(pairs);
  const allowTargetMerge = Boolean(options.allowTargetMerge);
  const counter = { totalHits: 0, byFrom: {}, renamedKeys: [] };
  for (const p of pairs) counter.byFrom[p.from] = 0;

  const transformOne = (patch) => {
    if (!patch || typeof patch !== "object" || Array.isArray(patch)) return patch;
    const base = replaceDeepStrings(
      patch,
      compiled,
      counter,
      new Set(["characterUpdates", "resourceDeltas", "resourceUpdates"])
    );
    if (patch.characterUpdates && typeof patch.characterUpdates === "object") {
      base.characterUpdates = renameRecordMapKeys(patch.characterUpdates, compiled, counter, {
        allowTargetMerge,
      });
    }
    if (patch.resourceDeltas && typeof patch.resourceDeltas === "object") {
      base.resourceDeltas = renameRecordMapKeys(patch.resourceDeltas, compiled, counter, {
        allowTargetMerge: true,
      });
    }
    if (patch.resourceUpdates && typeof patch.resourceUpdates === "object") {
      base.resourceUpdates = renameRecordMapKeys(patch.resourceUpdates, compiled, counter, {
        allowTargetMerge: true,
      });
    }
    return base;
  };

  let output;
  if (Array.isArray(patchInput)) {
    output = patchInput.map(transformOne);
  } else if (patchInput && Array.isArray(patchInput.patches)) {
    output = {
      ...patchInput,
      patches: patchInput.patches.map(transformOne),
    };
  } else {
    output = transformOne(cloneJson(patchInput));
  }

  return {
    patch: output,
    changed: JSON.stringify(output) !== JSON.stringify(patchInput),
    totalReplacements: counter.totalHits,
    replacementsByPair: counter.byFrom,
    renamedKeys: counter.renamedKeys,
  };
}

// 在书目录配置（novel.json）上同步替换书名、声口矩阵、项目规则与字面量白名单（保留文件路径不变）
export function renameInProjectConfig(rawConfig, pairsInput, options = {}) {
  if (!rawConfig || typeof rawConfig !== "object" || Array.isArray(rawConfig)) {
    throw new Error("Valid novel.json object is required for renameInProjectConfig.");
  }
  const pairs = normalizeRenamePairs(pairsInput, options);
  const compiled = compileSimultaneousReplacer(pairs);
  const counter = { totalHits: 0, byFrom: {} };
  for (const p of pairs) counter.byFrom[p.from] = 0;

  const skipTopKeys = new Set([
    "genre",
    "subgenre",
    "preset",
    "variant",
    "ledgerFile",
    "rulesFile",
    "whitelistFile",
    "customGates",
  ]);
  const next = cloneJson(rawConfig);
  for (const [k, v] of Object.entries(next)) {
    if (skipTopKeys.has(k)) continue;
    if (k === "projectRules" && v && typeof v === "object") {
      next.projectRules = replaceDeepStrings(
        v,
        compiled,
        counter,
        new Set(["id", "category", "scope", "disabledRuleIds"])
      );
    } else {
      next[k] = replaceDeepStrings(v, compiled, counter);
    }
  }

  return {
    config: next,
    changed: JSON.stringify(next) !== JSON.stringify(rawConfig),
    totalReplacements: counter.totalHits,
    replacementsByPair: counter.byFrom,
  };
}

// 在纯文本白名单文件（.inkbone-whitelist）中同步替换词条，跳过井号注释行并自动去重
export function renameInWhitelistText(rawContent, pairsInput, options = {}) {
  const pairs = normalizeRenamePairs(pairsInput, options);
  const compiled = compileSimultaneousReplacer(pairs);
  const text = String(rawContent ?? "");
  const lineEnding = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.split(/\r?\n/u);
  const seenEntries = new Set();
  const byFrom = {};
  for (const p of pairs) byFrom[p.from] = 0;
  let totalHits = 0;

  const outLines = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      outLines.push(line);
      continue;
    }
    const res = applyReplacerToString(trimmed, compiled);
    if (res.totalHits > 0) {
      totalHits += res.totalHits;
      for (const [k, cnt] of Object.entries(res.hitsByFrom)) {
        byFrom[k] = (byFrom[k] || 0) + cnt;
      }
    }
    if (!seenEntries.has(res.output)) {
      seenEntries.add(res.output);
      outLines.push(res.output);
    }
  }

  const output = outLines.join(lineEnding);
  return {
    output,
    changed: output !== text,
    totalReplacements: totalHits,
    replacementsByPair: byFrom,
  };
}
