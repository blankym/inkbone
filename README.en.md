<div align="center">

<h1>InkBone (墨骨)</h1>

**A spoiler-safe living ledger and zero-dependency deterministic quality engine for Chinese long-form web fiction.**

[简体中文](README.md) · [English](README.en.md) · **[Browser Playground (Zero Upload)](https://blankym.github.io/inkbone/)** · **[3-Chapter End-to-End Demo](demo/herb-garden-ledger/README.md)**

[![npm version](https://img.shields.io/npm/v/inkbone?color=cb3837&label=npm)](https://www.npmjs.com/package/inkbone)
[![Online Playground](https://img.shields.io/badge/Online%20Playground-Zero%20Upload-2ea44f)](https://blankym.github.io/inkbone/)
[![test](https://github.com/blankym/inkbone/actions/workflows/test.yml/badge.svg)](https://github.com/blankym/inkbone/actions/workflows/test.yml)
[![dependencies: 0](https://img.shields.io/badge/dependencies-0-orange.svg)](package.json)
[![Node.js ≥ 18](https://img.shields.io/badge/Node.js-%E2%89%A518-brightgreen.svg)](https://nodejs.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

</div>

---

By chapter 30 of an LLM-assisted serial novel, the real headache is not writer's block—it is quiet structural decay: a side character killed in chapter 12 strolls back into chapter 28 for small talk; a chapter-60 reveal leaks in chapter-12 narration; spirit-stone balances drift from 12 to 9 overnight; classical fantasy slips into impossible calendar timestamps (`寅时十刻`) and repetitive AI tics. Ask the model to self-review, and it fabricates quotes missing from the draft while recommending "more sensory adjectives" that make clean prose worse.

Longer prompts cannot fix forgetfulness. **InkBone separates forgetful LLM generation from zero-dependency deterministic checks**: scripts compile spoiler-redacted chapter packets and oral cadence anchors before drafting, audit every line against your living ledger, era register, and subject chain afterward, reject hallucinated review quotes verbatim, and byte-lock clean prose during targeted rewrites.

<p align="center">
  <img src="docs/assets/inkbone-architecture.en.svg" alt="InkBone Architecture Overview" width="100%">
</p>

## Quick Start

Pick your environment:

[Browser Playground (Zero Install)](docs/getting-started/WEB_PLAYGROUND.md) · [Claude Code](docs/getting-started/CLAUDE_CODE.md) · [Codex](docs/getting-started/CODEX.md) · [Cursor / Windsurf / VS Code](docs/getting-started/CURSOR.md) · [Other Agents & CLI](docs/getting-started/OTHER_AGENTS.md)

| Workflow | Entry Point | What You Get Immediately |
| :--- | :--- | :--- |
| **Web LLM Chat (DeepSeek / Claude / Gemini)** | Open **[Browser Playground](https://blankym.github.io/inkbone/)** | 100% local in-browser processing (**zero upload**): token-level highlight + double-click inline editing, one-click surgical rewrite prompt, whole-book Browser Doctor, Preset Studio, and 4-platform `.txt` / `.docx` / `.zip` export |
| **Claude Code / Codex / Antigravity** | `npx skills add blankym/inkbone` | Slim router `SKILL.md` + 11 on-demand stage prompts + 9 genre / 6 subgenre playbooks + `.claude-plugin` & `.codex-plugin` manifests |
| **Claude Desktop / Cursor / Windsurf (MCP)** | `npx -y inkbone mcp` | Zero-dependency stdio MCP server exposing **20 Tools + 11 Prompts + 12 Resources** |
| **VS Code / Terminal CLI** | `npx inkbone audit ch01.md` or [VS Code Extension](editors/vscode-inkbone/) | 38 CLI commands, live editor squiggles, character-ledger hover cards, and platform word-count status bar |

## Match Effort to Chapter Stakes (Dual-Track Workflow & Presets)

Routine serial chapters should stay light and cheap; opening hooks and arc climaxes deserve heavier defense. InkBone stores personal presets and reusable craft cards outside the skill directory (`~/.inkbone/`) so skill upgrades never wipe your setup.

<p align="center">
  <img src="docs/assets/inkbone-dual-track.en.svg" alt="InkBone Dual-Track Workflow" width="100%">
</p>

- **Preset Studio (`inkbone prefs` / Playground Tab 5)**: 5 built-in modes (`daily-fast`, `golden-three-buyout`, `climax-polish`, `legacy-takeover`, `quick-clean`) with 4-state (`inherit` / `off` / `auto` / `on`) user-global and per-book `novel.json` inheritance.
- **Copyright-Safe Personal Craft Cards (`inkbone cards`)**: Store reusable beat patterns (`abstract-craft`) or concise `<=320`-Han self-authored cadence snippets in `~/.inkbone/cards/` or `<book>/.inkbone/cards/`, queried automatically by scene tag via `packet --with-cards --card-tag cold_open`.

## End-to-End 3-Chapter Demo & Reproducible Ablation

- **Full 3-Chapter Public Demo**: [`demo/herb-garden-ledger/`](demo/herb-garden-ledger/README.md) — 100% original zero-copyright serial with every real CLI artifact checked in (spoiler-redacted `packet`, baseline audit, 5-role blind council merge filtering fake quotes & style buzzwords, byte-locked green window patch + `verify-rewrite`, settled `ledger.json`, and 100/100 `signing-check`).
- **Reproducible Multi-Chapter Ablation**: [`benchmarks/serial-ablation-report.md`](benchmarks/serial-ablation-report.md) (`node scripts/run-serial-eval.mjs`):

| Metric (Original 3-Chapter Demo) | Unguarded AI Baseline | InkBone Revised (Track A/B) | Guardrail |
| :--- | :---: | :---: | :--- |
| Blocking errors / warnings (`doctor`) | **3 / 8** | **0 / 0** | 4-layer rules + hard gates |
| Spoiler leaks / deceased cast / missed prop deadlines | **2 / 1 / 1** | **0 / 0 / 0** | `packet` + `deceased` + `mustResolve` |
| Max cross-chapter 6-gram echo | **14.1%** | **0.0%** | Boundary echo detector |
| Cross-chapter resource balance (`check-ledger`) | Failed (1 mismatch) | **Passed (0 errors)** | `draft-settle` opening balances |
| Golden-Three commercial check (`signing-check`) | 76 / 100 (`B`) | **100 / 100 (`S`)** | Cold-open + cliffhanger handoff |
| 5-Role council hallucination filter (`council-merge`) | — | **2 / 2 rejected (100%)** | Verbatim quote + style-buzzword gate |
| Byte-locked green rewrite (`verify-rewrite`) | — | **`pass=true` (0 mutated bytes)** | `lock-green` + LCS diff guard |

> See [`benchmarks/public-report.md`](benchmarks/public-report.md) for the 4-genre single-chapter deterministic benchmark (`node scripts/run-public-eval.mjs`).  
> **Scope Disclosure**: Deterministic audits verify continuity, ledger math, quote grounding, and structural alarms—they are smoke alarms (clear the alarm and stop), never targets for gaming external AI detectors. Measure subjective prose quality with human blind ballots (`inkbone eval-pack` / `eval-score`).

## Reference Docs & Local Development

- **Architecture & Full Check Matrix**: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- **All 38 CLI Commands & Genre Packs**: [docs/COMMANDS.md](docs/COMMANDS.md)
- **Changelog**: [CHANGELOG.md](CHANGELOG.md)

```bash
npm test                          # Run 115+ unit & hygiene tests (zero Han literals, docs/skill sync)
npm run build:skill               # Rebuild self-contained skills/inkbone/
npm run build:docs                # Sync docs/vendor/ for Browser Playground
node scripts/run-serial-eval.mjs  # Regenerate serial ablation report
```

## License & Acknowledgments

MIT License. Built with inspiration from [Pagekin](https://github.com/EthanYoQ/Pagekin), [qu-ai-wei](https://github.com/LifelongLazyLearner/qu-ai-wei), [oh-story-claudecode](https://github.com/zenstory-ai/oh-story-claudecode), and [CCFA-Skills](https://github.com/mikubaka88/CCFA-Skills).
