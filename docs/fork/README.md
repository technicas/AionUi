# Fork 维护文档

本目录是自维护 fork 的项目文档，与上游 `docs/`（架构、贡献指南等）分开维护。

## 文档索引

| 文档 | 用途 |
|---|---|
| [REQUIREMENTS.md](./REQUIREMENTS.md) | 需求库：fork 的目标、必须保留的能力、验收口径 |
| [BUGS.md](./BUGS.md) | Bug 库：缺陷、根因、修复状态与验证证据 |
| [CHANGELOG.md](./CHANGELOG.md) | 更新记录：每次构建/发布的改动清单与产物指纹 |

## 维护约定

1. **一个事实只写一处**：调研报告、构建日志等长文放 `D:\doc-center`，这里只保留结论与链接。
2. **Bug 条目必须有证据**：根因写“代码事实/实测/推断”，推断未验证的标注清楚。
3. **每次构建必须更新 CHANGELOG**：列出基线、包含的提交、产物路径与 sha256。
4. **状态值统一**：`open` / `fixing` / `fixed` / `verified` / `wontfix`。
5. 提交信息沿用 Conventional Commits，不加 AI 署名（见根目录 AGENTS.md）。
