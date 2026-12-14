// Node 端台账管理入口：自动加载本地语言学配置并委托给纯内存核心引擎
import fs from "node:fs";
import path from "node:path";
import { loadLinguisticsConfig } from "./config-loader.mjs";
import {
  validateLedger as validateLedgerCore,
  applyChapterSettlement,
  applyBatchSettlement,
  draftChapterSettlement,
  buildLedgerBackfillPrompts,
  sealLedgerVolume,
  extractCandidateCharacters as extractCandidateCharactersCore,
} from "./core/ledger-manager.mjs";

export {
  applyChapterSettlement,
  applyBatchSettlement,
  draftChapterSettlement,
  buildLedgerBackfillPrompts,
  sealLedgerVolume,
};

// 从磁盘章稿文件与台账路径/对象生成零 Token 半自动结算草案（可选直接写入 outPath）
export function draftSettlementFromFile(chapterPath, ledgerPathOrObj, options = {}) {
  if (typeof chapterPath !== "string" || !chapterPath.trim()) {
    throw new Error("Valid chapterPath is required for draftSettlementFromFile.");
  }
  const absChapter = path.resolve(chapterPath);
  if (!fs.existsSync(absChapter)) {
    throw new Error(`Chapter file not found: ${absChapter}`);
  }
  const chapterText = fs.readFileSync(absChapter, "utf8");

  let ledger = null;
  if (typeof ledgerPathOrObj === "string" && ledgerPathOrObj.trim()) {
    const absLedger = path.resolve(ledgerPathOrObj);
    if (!fs.existsSync(absLedger)) {
      throw new Error(`Ledger file not found: ${absLedger}`);
    }
    ledger = JSON.parse(fs.readFileSync(absLedger, "utf8"));
  } else if (
    ledgerPathOrObj &&
    typeof ledgerPathOrObj === "object" &&
    !Array.isArray(ledgerPathOrObj)
  ) {
    ledger = ledgerPathOrObj;
  } else {
    throw new Error(
      "Valid ledger file path or ledger object is required for draftSettlementFromFile."
    );
  }

  const draft = draftChapterSettlement(chapterText, ledger, {
    ...options,
    fileName: options.fileName || path.basename(absChapter),
  });

  if (typeof options.outPath === "string" && options.outPath.trim()) {
    const absOut = path.resolve(options.outPath);
    fs.mkdirSync(path.dirname(absOut), { recursive: true });
    fs.writeFileSync(absOut, JSON.stringify(draft, null, 2) + "\n", "utf8");
  }

  return draft;
}

// 校验全书台账健康度（自动注入语言学配置以支持样板角色名检查）
export function validateLedger(ledger, options = {}) {
  const linguisticsConfig = options.linguisticsConfig || loadLinguisticsConfig();
  return validateLedgerCore(ledger, { ...options, linguisticsConfig });
}

// 零依赖启发式挖掘存量章节中的高频角色名候选
export function extractCandidateCharacters(texts, options = {}) {
  const lingConfig = options.linguisticsConfig || loadLinguisticsConfig();
  return extractCandidateCharactersCore(texts, lingConfig, options);
}
