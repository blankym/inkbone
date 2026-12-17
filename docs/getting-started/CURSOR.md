# Cursor / Windsurf / VS Code 安装与使用指南

你可以在编辑器里同时启用 **MCP Server** 与 **实时波浪线扩展**，实现“边写边标红 + AI 按行号精准改稿”。

## 1. 挂载零依赖 MCP Server

在 Cursor / Windsurf / Claude Desktop 的 MCP 配置文件中加入：

```json
{
  "mcpServers": {
    "inkbone": {
      "command": "npx",
      "args": ["-y", "inkbone", "mcp"]
    }
  }
}
```

挂载后无需额外安装 Skill，直接获得 **20 Tools + 11 Prompts + 12 Resources**（含 `inkbone_cards`、`inkbone_prefs`、`inkbone_draft_settle`、`inkbone_council_pack/merge`、`inkbone_lock_green` 等）。

## 2. 启用 VS Code / Cursor 实时波浪线扩展

独立零依赖扩展位于 [editors/vscode-inkbone/](../../editors/vscode-inkbone/)：
- 像 ESLint 一样边写边标红/标黄；
- 鼠标悬停角色名实时查看 `ledger.json` 快照状态（防写串、防诈尸）；
- 状态栏实时显示当前章有效汉字数与目标平台字数差额；
- 支持一键清理 `**星号**`、一键加白名单、一键导出内投 `.docx`。

## 3. 可选：同时安装 Agent Skill

```bash
npx skills add blankym/inkbone
```
