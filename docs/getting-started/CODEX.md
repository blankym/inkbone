# Codex 安装与使用指南

## 1. 一行安装 Skill

需要 **Node.js ≥ 18**（零第三方依赖）：

```bash
npx skills add blankym/inkbone --global --agent codex
```

仓库根目录已内置 `.codex-plugin/plugin.json`，可直接识别 `skills/inkbone/`。

## 2. 全局 CLI（可选，跨项目免拼路径）

```bash
npm install -g inkbone
inkbone --version
inkbone prefs list
```

## 3. 个人偏好与跨书技法卡（独立于 Skill 目录）

偏好存放在 `~/.inkbone/preferences.json`，个人技法卡存放在 `~/.inkbone/cards/`；更新或重装 Skill 均不会覆盖你的个人配置。

```bash
# 查看当前项目生效的档位与推荐参数
inkbone prefs resolve --project ./my-novel

# 按写作场景查询个人技法卡
inkbone cards query --scene cold_open --genre classical-xianxia
```

## 4. 常用自然语言指令

- `先别建账，帮我把 ch05.md 跑一遍轻量快改，去 AI 味和主语歧义。`
- `用 import-ledger --auto-characters 给 chapters/ 建台账，再增量体检第 40-45 章。`
- `把已完结的第一卷用 seal-volume 封账，同时检查有没有遗漏的短线伏笔。`
