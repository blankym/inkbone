# 其他 Agent 与终端 CLI 使用指南

InkBone 遵循开放的 `agentskills` 规范与标准 JSON-RPC 2.0 `stdio MCP` 协议，适用于 Antigravity、OpenCode、Gemini CLI、Aider 或任意支持本地命令的 Agent 环境。

## 1. 免安装直接用 CLI（Node.js ≥ 18）

```bash
npx inkbone --help
npx inkbone audit ch01.md --genre classical-xianxia --format md --no-project --no-ledger --skip-length
```

## 2. 离线拷贝 Skill 目录

```bash
git clone https://github.com/blankym/inkbone.git
cp -R inkbone/skills/inkbone <你的 agent skills 目录>/inkbone
```

## 3. 无命令行权限环境如何降级使用

如果你所用的 Agent 平台完全禁止运行终端或 MCP：
- 仍可直接按需加载 `prompts/00~10` 与 `resources/genre_playbooks/<genre>.md` 执行规划、写作、盲审与结算；
- 本地确定性审计、引文核对与锁绿回拼可改用 **[纯浏览器在线试跑台](https://blankym.github.io/inkbone/)** 配合完成。
