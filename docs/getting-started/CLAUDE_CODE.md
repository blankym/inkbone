# Claude Code 安装与使用指南

## 1. 一行安装 Skill

需要 **Node.js ≥ 18**（零第三方依赖）：

```bash
npx skills add blankym/inkbone
```

也可以离线手动拷贝：

```bash
git clone https://github.com/blankym/inkbone.git
cp -R inkbone/skills/inkbone ~/.claude/skills/inkbone
```

仓库根目录已包含 `.claude-plugin/plugin.json`，支持作为插件目录直接加载 Skill 与 MCP Server。

## 2. 可选：挂载 MCP 与自动门禁 Hook

- **MCP 配置**（一次性拿齐 20 Tools + 11 Prompts + 12 Resources）：见 [examples/mcp-config.json](../../examples/mcp-config.json)。
- **写后自动审计 Hook**（修改章节文件后自动跑 `audit`，有硬伤立刻拦截）：将 [examples/claude-code-hooks.json](../../examples/claude-code-hooks.json) 合并入 `.claude/settings.json`。

## 3. 配置个人默认档位（升级 Skill 不丢失）

```bash
npx inkbone prefs init --mode daily-fast --scope user
npx inkbone prefs resolve --project ./my-novel
```

## 4. 直接用自然语言开始

- 开新书：`帮我开一本古典仙侠长篇，先定语体合同、建好 novel.json 和 ledger.json，确认后再写第 1 章。`
- 日更写章：`按轨道 A 写第 12 章：先 packet 取包给我确认节拍，写完跑 audit 和 draft-settle 合账。`
- 黄金三章精修：`对前 3 章跑 signing-check 和五路盲审会诊，锁死绿段只改命中窗口。`
