<!-- fork-release template: notice (AGENTS.md #19) — 只改 <PLACEHOLDER>；不要删本节头注释或六段结构；update-app.cmd 必须行内代码或纯文本，禁止放进 fenced block；未推送计数按实测。用法：阶段 8 按本模板写「规则 19 通知草案」放入 report §④，交 Lead 核验后由 Lead 发用户（发布工程师不直接发）。 -->

## <VERSION> 已就绪

**更新**：双击 `D:\AionUi\update-app.cmd`

**安装包**：`<PACK_OUT>\AionUi-<VERSION>-win-x64.exe`

**sha256**：`<INSTALLER_SHA256>`

**本版修复**：

- <一条一句，共 3–5 条；来源：实测 / 终端输出 / CHANGELOG 定稿>

**未推送**：AionUi <AIONUI_UNPUSHED> 个、AionCore <AIONCORE_UNPUSHED> 个

<!-- 填写卡（不随文件交付）
| 占位符 | 来源（可核实） | 规则 |
| --- | --- | --- |
| <VERSION> | package.json 落仓值 / CHANGELOG 定稿 | 严格 2.2.2-fork.<N>；版本号不复用 |
| <PACK_OUT>、<INSTALLER_SHA256> | verify 首跑 verify.log / report ①；Get-FileHash 实测 | 绝对路径；sha256 为 64 位十六进制小写实测值，不得编造 |
| 「本版修复」3–5 条 | docs/fork/CHANGELOG.md 正式段 / report ① / 终端实测 | 每条一句；不把 MT pending 项写成「已验证」；不写未随包项（未接入项写「本包不含」） |
| <AIONUI_UNPUSHED>、<AIONCORE_UNPUSHED> | git rev-list --count origin/maintain/v2.2.x..HEAD（出包结束/交付时点实测） | AGENTS #19：AionCore 无变化可写 `AionCore 0 个` 或省略 |

红线：update-app.cmd 必须行内代码（或纯文本），禁 fenced block（fenced block 不参与路径检测、用户点不了）；所有字段来自实际验证，不得编造 sha256 或写「verified」；「未推送」计数与 report ① 三仓终态一致；Lead 核验前不得对外。
-->
