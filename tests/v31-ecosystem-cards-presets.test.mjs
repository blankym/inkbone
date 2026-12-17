// 个人技法卡库、创作档位偏好继承、MCP 新工具与 CLI 端到端回归测试（零汉字字面量）
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  validateCraftCard,
  normalizeCraftCard,
  mergeCardLibraries,
  queryCraftCards,
  saveCraftCard,
  setDefaultCraftCard,
  loadCardLibraries,
  removeCraftCard,
  loadWorkflowPresetsConfig,
  listWorkflowModes,
  resolveWorkflowPreferences,
  buildNovelJsonConfig,
  buildUserPreferencesConfig,
  saveWorkflowPreferences,
  resolveEffectivePreferences,
  MCP_RESOURCES,
  handleMcpMessage,
} from "../src/index.mjs";

const currentFile = fileURLToPath(import.meta.url);
const rootDir = path.resolve(path.dirname(currentFile), "..");
const cliPath = path.resolve(rootDir, "bin/inkbone.mjs");

test("workflow presets resolve default -> user -> project inheritance cleanly", () => {
  const cfg = loadWorkflowPresetsConfig();
  const modes = listWorkflowModes(cfg);
  assert.equal(modes.length, 5);

  const base = resolveWorkflowPreferences(cfg, null, null);
  assert.equal(base.mode, "daily-fast");
  assert.equal(base.modeSource, "default");
  assert.equal(base.effective.withAnchor, "on");
  assert.equal(base.effective.councilReview, "off");

  const withUser = resolveWorkflowPreferences(
    cfg,
    { mode: "climax-polish", overrides: { signingGuard: "auto" } },
    null
  );
  assert.equal(withUser.mode, "climax-polish");
  assert.equal(withUser.modeSource, "user");
  assert.equal(withUser.effective.councilReview, "on");
  assert.equal(withUser.effective.signingGuard, "auto");
  assert.equal(withUser.provenance.signingGuard, "user");

  const withProject = resolveWorkflowPreferences(
    cfg,
    { mode: "daily-fast", overrides: { aigcGuard: "off", withCards: "on" } },
    { mode: "golden-three-buyout", overrides: { aigcGuard: "on", strictAudit: "inherit" } }
  );
  assert.equal(withProject.mode, "golden-three-buyout");
  assert.equal(withProject.modeSource, "project");
  assert.equal(withProject.effective.aigcGuard, "on");
  assert.equal(withProject.provenance.aigcGuard, "project");
  assert.equal(withProject.effective.withCards, "on");
  assert.equal(withProject.provenance.withCards, "user");
  assert.ok(withProject.cliFlags.audit.includes("--signing-guard"));
  assert.ok(withProject.cliFlags.audit.includes("--golden-three"));
  assert.ok(withProject.cliFlags.packet.includes("--with-cards"));

  const novelObj = buildNovelJsonConfig({
    title: "Test Book",
    genre: "classical-xianxia",
    subgenre: "folklore-weird",
    mode: "golden-three-buyout",
    overrides: { signingGuard: "on", strictAudit: "inherit" },
  });
  assert.equal(novelObj.workflowPreferences.mode, "golden-three-buyout");
  assert.equal(novelObj.workflowPreferences.overrides.signingGuard, "on");
  assert.equal("strictAudit" in novelObj.workflowPreferences.overrides, false);

  const userObj = buildUserPreferencesConfig({
    mode: "daily-fast",
    overrides: { withCards: "on" },
  });
  assert.equal(userObj.mode, "daily-fast");
  assert.equal(userObj.overrides.withCards, "on");
});

test("craft card validation enforces copyright-safe origin and excerpt length cap", () => {
  const validAbstract = {
    id: "cold-open-debt-trap",
    title: "Cold Open Debt Trap",
    sceneTag: "cold_open",
    genre: "urban-realism",
    sourceOrigin: "abstract-craft",
    summary: "Drop the protagonist straight into a ticking financial or physical threat.",
    beats: [
      "Open on an immediate bill, notice, or confrontation within 150 chars.",
      "Reveal stakes through interrupted dialogue rather than backstory.",
    ],
    antiPatterns: ["Opening with waking up and brushing teeth"],
  };
  assert.equal(validateCraftCard(validAbstract).valid, true);

  const badThirdParty = {
    ...validAbstract,
    sourceOrigin: "third-party-novel",
  };
  assert.equal(validateCraftCard(badThirdParty).valid, false);

  const abstractWithExcerpt = {
    ...validAbstract,
    ownExcerpt: "\u96e8\u843d\u5728\u94c1\u76ae\u68da\u4e0a\u3002",
  };
  assert.equal(validateCraftCard(abstractWithExcerpt).valid, false);

  const tooLongSelf = {
    ...validAbstract,
    sourceOrigin: "self-authored",
    ownExcerpt: "\u96e8".repeat(340),
  };
  assert.equal(validateCraftCard(tooLongSelf).valid, false);

  const okSelf = {
    ...validAbstract,
    sourceOrigin: "self-authored",
    ownExcerpt: "\u96e8\u843d\u5728\u94c1\u76ae\u68da\u4e0a\uff0c\u50ac\u6b3e\u5355\u88ab\u62cd\u5728\u67dc\u53f0\u4e0a\u3002",
  };
  assert.equal(validateCraftCard(okSelf).valid, true);
  const norm = normalizeCraftCard(okSelf, { scope: "user" });
  assert.equal(norm.scope, "user");
});

test("personal + project craft card libraries merge, rank defaults first, and work via CLI & MCP", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "inkbone-cards-"));
  const userHome = path.join(tmp, "user-home");
  const projDir = path.join(tmp, "my-book");
  fs.mkdirSync(projDir, { recursive: true });

  try {
    saveCraftCard(
      {
        id: "user-auction-snipe",
        title: "Auction Snipe Cadence",
        sceneTag: "auction_snipe",
        genre: "classical-xianxia",
        sourceOrigin: "abstract-craft",
        summary: "Expose rival cash shortage before placing the final bid.",
        beats: ["Plant rival budget ceiling early", "Bid once at the exact breaking point"],
      },
      { scope: "user", userHomeDir: userHome }
    );

    saveCraftCard(
      {
        id: "proj-cold-open",
        title: "Herb Garden Rain Knock",
        sceneTag: "cold_open",
        genre: "classical-xianxia",
        sourceOrigin: "self-authored",
        summary: "Night knock with an impossible deadline inside the first 200 chars.",
        beats: ["Knock + physical token on table", "Deadline spoken directly"],
        ownExcerpt: "\u5b50\u65f6\u4e09\u523b\uff0c\u6728\u95e8\u88ab\u62cd\u54cd\u3002",
      },
      { scope: "project", projectDir: projDir, userHomeDir: userHome }
    );

    setDefaultCraftCard("proj-cold-open", {
      scope: "project",
      projectDir: projDir,
      userHomeDir: userHome,
    });

    const loaded = loadCardLibraries({ projectDir: projDir, userHomeDir: userHome });
    assert.equal(loaded.counts.user, 1);
    assert.equal(loaded.counts.project, 1);
    assert.equal(loaded.counts.total, 2);

    const hits = queryCraftCards(loaded, { sceneTag: "cold_open", genre: "classical-xianxia" });
    assert.equal(hits.length, 1);
    assert.equal(hits[0].id, "proj-cold-open");
    assert.equal(hits[0].isDefault, true);

    const merged = mergeCardLibraries(
      { cards: [{ id: "shared", title: "User", sceneTag: "cold_open", summary: "u", beats: ["u"] }] },
      { cards: [{ id: "shared", title: "Project", sceneTag: "cold_open", summary: "p", beats: ["p"] }] }
    );
    assert.equal(merged.cards.length, 1);
    assert.equal(merged.cards[0].title, "Project");
    assert.equal(merged.cards[0].scope, "project");

    // CLI prefs & cards smoke test
    saveWorkflowPreferences({ mode: "climax-polish" }, { scope: "user", userHomeDir: userHome });
    const resolvedPrefs = resolveEffectivePreferences({ projectDir: projDir, userHomeDir: userHome });
    assert.equal(resolvedPrefs.mode, "climax-polish");

    const cliPrefsOut = execFileSync(
      process.execPath,
      [cliPath, "prefs", "resolve", "--project", projDir, "--user-home", userHome],
      { encoding: "utf8" }
    );
    assert.equal(JSON.parse(cliPrefsOut).mode, "climax-polish");

    const cliCardsOut = execFileSync(
      process.execPath,
      [
        cliPath,
        "cards",
        "query",
        "--scene",
        "cold_open",
        "--project",
        projDir,
        "--user-home",
        userHome,
        "--json",
      ],
      { encoding: "utf8" }
    );
    assert.equal(JSON.parse(cliCardsOut).cards[0].id, "proj-cold-open");

    // MCP inkbone_cards, inkbone_prefs & cli-cheatsheet resource
    const mcpCards = handleMcpMessage({
      jsonrpc: "2.0",
      id: 91,
      method: "tools/call",
      params: {
        name: "inkbone_cards",
        arguments: {
          action: "query",
          sceneTag: "auction_snipe",
          projectDir: projDir,
          userHomeDir: userHome,
          format: "json",
        },
      },
    });
    assert.equal(mcpCards.result.structuredContent.cards[0].id, "user-auction-snipe");

    const mcpPrefs = handleMcpMessage({
      jsonrpc: "2.0",
      id: 92,
      method: "tools/call",
      params: {
        name: "inkbone_prefs",
        arguments: {
          action: "resolve",
          projectDir: projDir,
          userHomeDir: userHome,
        },
      },
    });
    assert.equal(mcpPrefs.result.structuredContent.mode, "climax-polish");

    assert.ok(MCP_RESOURCES.some((r) => r.uri === "inkbone://craft/cli-cheatsheet"));
    const cheatsheetRes = handleMcpMessage({
      jsonrpc: "2.0",
      id: 93,
      method: "resources/read",
      params: { uri: "inkbone://craft/cli-cheatsheet" },
    });
    assert.match(cheatsheetRes.result.contents[0].text, /draft-settle/);

    const rmRes = removeCraftCard("proj-cold-open", {
      scope: "project",
      projectDir: projDir,
      userHomeDir: userHome,
    });
    assert.equal(rmRes.removed, true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("plugin manifests, SVG diagrams, demo project, ablation report & README links are valid", async () => {
  const claudePlugin = JSON.parse(
    fs.readFileSync(path.join(rootDir, ".claude-plugin/plugin.json"), "utf8")
  );
  const codexPlugin = JSON.parse(
    fs.readFileSync(path.join(rootDir, ".codex-plugin/plugin.json"), "utf8")
  );
  assert.equal(claudePlugin.name, "inkbone");
  assert.equal(codexPlugin.name, "inkbone");

  for (const rel of [
    "docs/assets/inkbone-architecture.zh-CN.svg",
    "docs/assets/inkbone-architecture.en.svg",
    "docs/assets/inkbone-dual-track.zh-CN.svg",
    "docs/assets/inkbone-dual-track.en.svg",
    "docs/ARCHITECTURE.md",
    "docs/COMMANDS.md",
    "docs/getting-started/CLAUDE_CODE.md",
    "docs/getting-started/CODEX.md",
    "docs/getting-started/CURSOR.md",
    "docs/getting-started/WEB_PLAYGROUND.md",
    "docs/getting-started/OTHER_AGENTS.md",
    "demo/herb-garden-ledger/README.md",
    "demo/herb-garden-ledger/ledger.json",
    "benchmarks/serial-ablation-report.md",
  ]) {
    assert.ok(fs.existsSync(path.join(rootDir, rel)), `Missing expected artifact: ${rel}`);
  }

  // Verify local relative markdown & img links in README.md, README.en.md & demo README resolve cleanly
  const linkRe = /(?:\]\(|src=")(?!https?:|mailto:|#)([^)"\s#]+)/gu;
  for (const mdRel of ["README.md", "README.en.md", "demo/herb-garden-ledger/README.md"]) {
    const mdPath = path.join(rootDir, mdRel);
    const mdDir = path.dirname(mdPath);
    const body = fs.readFileSync(mdPath, "utf8");
    let m;
    while ((m = linkRe.exec(body)) !== null) {
      const target = path.resolve(mdDir, m[1]);
      assert.ok(fs.existsSync(target), `Broken local link in ${mdRel}: ${m[1]}`);
    }
  }

  // Verify export-public whitelist includes new public artifacts
  const { expectedPublicFiles } = await import("../scripts/export-public.mjs");
  const pub = expectedPublicFiles();
  const hasPub = (posixRel) =>
    pub.has(posixRel) || pub.has(posixRel.split("/").join(path.sep));
  assert.ok(hasPub(".claude-plugin/plugin.json"));
  assert.ok(hasPub(".codex-plugin/plugin.json"));
  assert.ok(hasPub("demo/herb-garden-ledger/README.md"));
  assert.ok(hasPub("benchmarks/serial-ablation-report.md"));
});

