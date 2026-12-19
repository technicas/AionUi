# BUG-171 字体颜色全仓扫描清单（P5-907）

- 扫描范围：`packages/desktop/src/renderer` 全部文件（34 CSS / 335 TSX / 395 TS）；工具为临时脚本 `%TEMP%\p907-bug171\scan.py` + `classify.py`（未入库）。
- 口径：① CSS 选择器（含 `[data-theme='dark']` / `body[arco-theme='dark']`）中字面色；② TSX/TS 内联 style/字符串/任意类字面色；③ CSS/CSS Modules 字面色（hex / 非 var() 的 rgb/rgba/hsl / 命名色）。
- 基线（HEAD `90ec5a705` 工作树修复前重扫）：**553 条**原始命中（CSS 283 + TS/TSX 270）；`[data-theme='dark']` 规则内字面色（排除 token 定义文件）13 条。
- 分类：**A 94**（破坏自定义主题，已修，见 `BUG-171.md` §4.2）/ **B 263**（有意保留：阴影、遮罩、var() 回退、白字白图标、语法高亮/diff/波形图、品牌/身份色、Arco 组件语义色、主题预览等）/ **C 196**（不适用或误报：token 定义源、注释/issue 编号、登录页独立品牌、演示页、console 样式等）。
- 注：行号为修复前基线行号；`处理 / 理由` 列 A 类指向 `BUG-171.md` §4.2 修复清单；B/C 写明保留或忽略理由。

| 文件:行                                                                                         | 修复前字面值                | 判定 | 处理 / 理由                                                  |
| ----------------------------------------------------------------------------------------------- | --------------------------- | ---- | ------------------------------------------------------------ |
| `components/Markdown/CodeBlock.tsx:135`                                                         | `rgba(0,0,0,0.45)`          | B    | B 代码块语法主题（light/dark 编辑器配色）                    |
| `components/Markdown/CodeBlock.tsx:135`                                                         | `rgba(255,255,255,0.55)`    | B    | B 代码块语法主题（light/dark 编辑器配色）                    |
| `components/Markdown/CodeBlock.tsx:136`                                                         | `rgba(0,0,0,0.35)`          | B    | B 代码块语法主题（light/dark 编辑器配色）                    |
| `components/Markdown/CodeBlock.tsx:136`                                                         | `rgba(255,255,255,0.45)`    | B    | B 代码块语法主题（light/dark 编辑器配色）                    |
| `components/Markdown/CodeBlock.tsx:137`                                                         | `rgba(0,0,0,0.06)`          | B    | B 代码块语法主题（light/dark 编辑器配色）                    |
| `components/Markdown/CodeBlock.tsx:137`                                                         | `rgba(255,255,255,0.08)`    | B    | B 代码块语法主题（light/dark 编辑器配色）                    |
| `components/Markdown/CodeBlock.tsx:138`                                                         | `rgba(255,255,255,0.04)`    | B    | B var() 回退值（保留）                                       |
| `components/Markdown/DiagramZoomOverlay.tsx:226`                                                | `rgba(29, 33, 41, 0.6)`     | B    | B var() 回退值（保留）                                       |
| `components/Markdown/ShadowView.tsx:224`                                                        | `rgba(0, 0, 0, 0.1)`        | B    | B 代码块滚动条配色（语法高亮域）                             |
| `components/Markdown/ShadowView.tsx:224`                                                        | `rgba(255, 255, 255, 0.18)` | B    | B 代码块滚动条配色（语法高亮域）                             |
| `components/Markdown/ShadowView.tsx:239`                                                        | `rgba(0, 0, 0, 0.1)`        | B    | B 代码块滚动条配色（语法高亮域）                             |
| `components/Markdown/ShadowView.tsx:239`                                                        | `rgba(255, 255, 255, 0.18)` | B    | B 代码块滚动条配色（语法高亮域）                             |
| `components/Markdown/ShadowView.tsx:244`                                                        | `rgba(0, 0, 0, 0.2)`        | B    | B 代码块滚动条配色（语法高亮域）                             |
| `components/Markdown/ShadowView.tsx:244`                                                        | `rgba(255, 255, 255, 0.28)` | B    | B 代码块滚动条配色（语法高亮域）                             |
| `components/Markdown/WavedromBlock.tsx:52`                                                      | `#1a1a1a`                   | B    | B Wavedrom 波形图配色（图形/暗色皮肤）                       |
| `components/Markdown/WavedromBlock.tsx:56`                                                      | `#4a4a4a`                   | B    | B Wavedrom 波形图配色（图形/暗色皮肤）                       |
| `components/Markdown/WavedromBlock.tsx:57`                                                      | `#5c5c5c`                   | B    | B Wavedrom 波形图配色（图形/暗色皮肤）                       |
| `components/Markdown/WavedromBlock.tsx:58`                                                      | `#3050b8`                   | B    | B Wavedrom 波形图配色（图形/暗色皮肤）                       |
| `components/Markdown/WavedromBlock.tsx:59`                                                      | `#4a8a2a`                   | B    | B Wavedrom 波形图配色（图形/暗色皮肤）                       |
| `components/Markdown/WavedromBlock.tsx:60`                                                      | `#b04a3a`                   | B    | B Wavedrom 波形图配色（图形/暗色皮肤）                       |
| `components/Markdown/WavedromBlock.tsx:61`                                                      | `#1a8a90`                   | B    | B Wavedrom 波形图配色（图形/暗色皮肤）                       |
| `components/Markdown/WavedromBlock.tsx:62`                                                      | `#8a3a8a`                   | B    | B Wavedrom 波形图配色（图形/暗色皮肤）                       |
| `components/Markdown/WavedromBlock.tsx:63`                                                      | `#7a7a7a`                   | B    | B Wavedrom 波形图配色（图形/暗色皮肤）                       |
| `components/Markdown/WavedromBlock.tsx:64`                                                      | `#7a4ac0`                   | B    | B Wavedrom 波形图配色（图形/暗色皮肤）                       |
| `components/Markdown/WavedromBlock.tsx:67`                                                      | `white`                     | B    | B Wavedrom 波形图配色（图形/暗色皮肤）                       |
| `components/Markdown/WavedromBlock.tsx:71`                                                      | `white`                     | B    | B Wavedrom 波形图配色（图形/暗色皮肤）                       |
| `components/Markdown/WavedromBlock.tsx:76`                                                      | `#f9fafb`                   | B    | B Wavedrom 波形图配色（图形/暗色皮肤）                       |
| `components/Markdown/WavedromBlock.tsx:77`                                                      | `#1a1a1a`                   | B    | B Wavedrom 波形图配色（图形/暗色皮肤）                       |
| `components/agent/ContextUsageIndicator.tsx:67`                                                 | `#4210`                     | C    | C issue 编号（误报，非颜色）                                 |
| `components/base/AionSearchInput.module.css:19`                                                 | `rgba(15, 23, 42, 0.04)`    | B    | B 阴影/遮罩（保留）                                          |
| `components/base/AionSearchInput.module.css:36`                                                 | `rgba(15, 23, 42, 0.06)`    | B    | B 阴影/遮罩（保留）                                          |
| `components/chat/AssistantRulesStatusBadge.tsx:31`                                              | `orange`                    | B    | B Arco Tag 语义色属性                                        |
| `components/chat/AssistantRulesStatusBadge.tsx:39`                                              | `green`                     | B    | B Arco Tag 语义色属性                                        |
| `components/chat/AssistantRulesStatusBadge.tsx:50`                                              | `red`                       | B    | B Arco Tag 语义色属性                                        |
| `components/chat/CollapsibleContent.tsx:17`                                                     | `rgba(0, 0, 0, 0)`          | B    | B mask-image 透明度遮罩（black 仅作 alpha，不影响主题色）    |
| `components/chat/CollapsibleContent.tsx:17`                                                     | `rgba(0, 0, 0, 0.4)`        | B    | B mask-image 透明度遮罩（black 仅作 alpha，不影响主题色）    |
| `components/chat/CollapsibleContent.tsx:17`                                                     | `rgba(0, 0, 0, 1)`          | B    | B mask-image 透明度遮罩（black 仅作 alpha，不影响主题色）    |
| `components/chat/CollapsibleContent.tsx:17`                                                     | `rgba(0, 0, 0, 1)`          | B    | B mask-image 透明度遮罩（black 仅作 alpha，不影响主题色）    |
| `components/chat/CollapsibleContent.tsx:22`                                                     | `rgba(30, 30, 30, 0)`       | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `components/chat/CollapsibleContent.tsx:22`                                                     | `rgba(30, 30, 30, 0.6)`     | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `components/chat/CollapsibleContent.tsx:22`                                                     | `rgba(30, 30, 30, 0.95)`    | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `components/chat/CollapsibleContent.tsx:22`                                                     | `rgba(30, 30, 30, 1)`       | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `components/chat/CollapsibleContent.tsx:24`                                                     | `rgba(247, 248, 250, 0)`    | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `components/chat/CollapsibleContent.tsx:24`                                                     | `rgba(247, 248, 250, 0.6)`  | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `components/chat/CollapsibleContent.tsx:24`                                                     | `rgba(247, 248, 250, 0.95)` | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `components/chat/CollapsibleContent.tsx:24`                                                     | `rgba(247, 248, 250, 1)`    | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `components/chat/MobileActionSheet/MobileActionSheet.module.css:4`                              | `rgba(0, 0, 0, 0.36)`       | B    | B var() 回退值与阴影（保留）                                 |
| `components/chat/MobileActionSheet/MobileActionSheet.module.css:22`                             | `#ffffff`                   | B    | B var() 回退值（保留）                                       |
| `components/chat/MobileActionSheet/MobileActionSheet.module.css:25`                             | `rgba(0, 0, 0, 0.12)`       | B    | B 阴影/遮罩（保留）                                          |
| `components/chat/MobileActionSheet/MobileActionSheet.module.css:42`                             | `#c9cdd4`                   | B    | B var() 回退值（保留）                                       |
| `components/chat/MobileActionSheet/MobileActionSheet.module.css:52`                             | `#1d2129`                   | B    | B var() 回退值（保留）                                       |
| `components/chat/MobileActionSheet/MobileActionSheet.module.css:71`                             | `#1d2129`                   | B    | B var() 回退值（保留）                                       |
| `components/chat/MobileActionSheet/MobileActionSheet.module.css:77`                             | `#f2f3f5`                   | B    | B var() 回退值（保留）                                       |
| `components/chat/MobileActionSheet/MobileActionSheet.module.css:88`                             | `#4e5969`                   | B    | B var() 回退值（保留）                                       |
| `components/chat/MobileActionSheet/MobileActionSheet.module.css:99`                             | `#86909c`                   | B    | B var() 回退值（保留）                                       |
| `components/chat/MobileActionSheet/MobileActionSheet.module.css:120`                            | `#86909c`                   | B    | B var() 回退值（保留）                                       |
| `components/chat/MobileActionSheet/MobileActionSheet.module.css:132`                            | `#86909c`                   | B    | B var() 回退值（保留）                                       |
| `components/chat/MobileActionSheet/MobileActionSheet.module.css:144`                            | `#f2f3f5`                   | B    | B var() 回退值（保留）                                       |
| `components/chat/MobileActionSheet/MobileActionSheet.module.css:173`                            | `#ffffff`                   | B    | B var() 回退值（保留）                                       |
| `components/chat/MobileActionSheet/MobileActionSheet.module.css:195`                            | `#e5e6eb`                   | B    | B var() 回退值（保留）                                       |
| `components/chat/MobileActionSheet/MobileActionSheet.module.css:224`                            | `#c9cdd4`                   | B    | B var() 回退值（保留）                                       |
| `components/chat/MobileActionSheet/MobileActionSheet.module.css:232`                            | `#ffffff`                   | B    | B 阴影/遮罩（保留）                                          |
| `components/chat/MobileActionSheet/MobileActionSheet.module.css:241`                            | `#c9cdd4`                   | B    | B var() 回退值（保留）                                       |
| `components/chat/MobileActionSheet/MobileActionSheet.module.css:259`                            | `#ffffff`                   | B    | B var() 回退值与阴影（保留）                                 |
| `components/chat/MobileActionSheet/MobileActionSheet.module.css:267`                            | `#86909c`                   | B    | B var() 回退值（保留）                                       |
| `components/chat/SendBox/sendbox.css:229`                                                       | `#fff`                      | B    | B 主色底上的白色图标/文字                                    |
| `components/chat/SendBox/sendbox.css:230`                                                       | `#fff`                      | B    | B 主色底上的白色图标/文字                                    |
| `components/chat/SendBox/sendbox.css:269`                                                       | `#a1a2aa`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `components/chat/SendBox/sendbox.css:589`                                                       | `#a1a2aa`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `components/chat/SendBox/sendbox.css:590`                                                       | `#a1a2aa`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `components/chat/SendBox/sendbox.css:745`                                                       | `#a1a2aa`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `components/layout/Layout.tsx:287`                                                              | `#7c3aed`                   | C    | C 主进程日志 F12 Console 样式（非 UI）                       |
| `components/layout/Layout.tsx:419`                                                              | `white`                     | B    | B 品牌 Logo SVG 白色描边/填充（图形标识，保留）              |
| `components/layout/Layout.tsx:421`                                                              | `white`                     | B    | B 品牌 Logo SVG 白色描边/填充（图形标识，保留）              |
| `components/layout/Layout.tsx:425`                                                              | `white`                     | B    | B 品牌 Logo SVG 白色描边/填充（图形标识，保留）              |
| `components/layout/ProjectPanelMobileOverlay.tsx:81`                                            | `rgba(0, 0, 0, 0.12)`       | B    | B 阴影/遮罩（保留）                                          |
| `components/layout/Titlebar/titlebar.css:163`                                                   | `rgba(0, 0, 0, 0.08)`       | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `components/layout/Titlebar/titlebar.css:167`                                                   | `rgba(0, 0, 0, 0.14)`       | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `components/layout/Titlebar/titlebar.css:171`                                                   | `rgba(255, 255, 255, 0.1)`  | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `components/layout/Titlebar/titlebar.css:175`                                                   | `rgba(255, 255, 255, 0.16)` | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `components/layout/Titlebar/titlebar.css:272`                                                   | `rgba(128, 128, 128, 0.2)`  | B    | B 阴影/遮罩（保留）                                          |
| `components/layout/Titlebar/titlebar.css:276`                                                   | `rgba(128, 128, 128, 0.3)`  | B    | B 阴影/遮罩（保留）                                          |
| `components/layout/Titlebar/titlebar.css:280`                                                   | `#e81123`                   | B    | B 阴影/遮罩（保留）                                          |
| `components/layout/Titlebar/titlebar.css:281`                                                   | `#fff`                      | B    | B 阴影/遮罩（保留）                                          |
| `components/layout/Titlebar/titlebar.css:285`                                                   | `#c10f1f`                   | B    | B 阴影/遮罩（保留）                                          |
| `components/layout/Titlebar/titlebar.css:286`                                                   | `#fff`                      | B    | B 阴影/遮罩（保留）                                          |
| `components/media/Diff2Html.css:58`                                                             | `rgba(35, 195, 67, 0.15)`   | B    | B 代码 diff 增删语义色（d2h 域，保留绿色/红色语义）          |
| `components/media/Diff2Html.css:60`                                                             | `rgba(35, 195, 67, 0.15)`   | B    | B 代码 diff 增删语义色（d2h 域，保留绿色/红色语义）          |
| `components/media/Diff2Html.css:63`                                                             | `rgba(35, 195, 67, 0.25)`   | B    | B 代码 diff 增删语义色（d2h 域，保留绿色/红色语义）          |
| `components/media/Diff2Html.css:64`                                                             | `rgba(35, 195, 67, 0.4)`    | B    | B 代码 diff 增删语义色（d2h 域，保留绿色/红色语义）          |
| `components/media/Diff2Html.css:69`                                                             | `rgba(35, 195, 67, 0.25)`   | B    | B 代码 diff 增删语义色（d2h 域，保留绿色/红色语义）          |
| `components/media/Diff2Html.css:71`                                                             | `rgba(35, 195, 67, 0.25)`   | B    | B 代码 diff 增删语义色（d2h 域，保留绿色/红色语义）          |
| `components/media/Diff2Html.css:77`                                                             | `rgba(245, 63, 63, 0.15)`   | B    | B 代码 diff 增删语义色（d2h 域，保留绿色/红色语义）          |
| `components/media/Diff2Html.css:79`                                                             | `rgba(245, 63, 63, 0.15)`   | B    | B 代码 diff 增删语义色（d2h 域，保留绿色/红色语义）          |
| `components/media/Diff2Html.css:82`                                                             | `rgba(245, 63, 63, 0.25)`   | B    | B 代码 diff 增删语义色（d2h 域，保留绿色/红色语义）          |
| `components/media/Diff2Html.css:83`                                                             | `rgba(245, 63, 63, 0.4)`    | B    | B 代码 diff 增删语义色（d2h 域，保留绿色/红色语义）          |
| `components/media/Diff2Html.css:88`                                                             | `rgba(245, 63, 63, 0.25)`   | B    | B 代码 diff 增删语义色（d2h 域，保留绿色/红色语义）          |
| `components/media/Diff2Html.css:90`                                                             | `rgba(245, 63, 63, 0.25)`   | B    | B 代码 diff 增删语义色（d2h 域，保留绿色/红色语义）          |
| `components/media/Diff2Html.css:96`                                                             | `rgba(35, 195, 67, 0.4)`    | B    | B 代码 diff 增删语义色（d2h 域，保留绿色/红色语义）          |
| `components/media/Diff2Html.css:101`                                                            | `rgba(245, 63, 63, 0.4)`    | B    | B 代码 diff 增删语义色（d2h 域，保留绿色/红色语义）          |
| `components/media/FileAttachButton.tsx:151`                                                     | `#fff`                      | B    | B 阴影/遮罩（保留）                                          |
| `components/media/FileAttachButton.tsx:153`                                                     | `rgba(0,0,0,0.13)`          | B    | B 阴影/遮罩（保留）                                          |
| `components/media/FileAttachButton.tsx:154`                                                     | `#e5e6eb`                   | B    | B 阴影/遮罩（保留）                                          |
| `components/media/FileAttachButton.tsx:200`                                                     | `#e5e6eb`                   | B    | B 阴影/遮罩（保留）                                          |
| `components/media/FileAttachButton.tsx:278`                                                     | `#e5e6eb`                   | B    | B 阴影/遮罩（保留）                                          |
| `components/media/FilePreview.tsx:89`                                                           | `#4264`                     | C    | C issue 编号（误报，非颜色）                                 |
| `components/media/FilePreview.tsx:94`                                                           | `#4264`                     | C    | C issue 编号（误报，非颜色）                                 |
| `components/media/FilePreview.tsx:163`                                                          | `#4277`                     | C    | C issue 编号（误报，非颜色）                                 |
| `components/media/FilePreview.tsx:170`                                                          | `#4277`                     | C    | C issue 编号（误报，非颜色）                                 |
| `components/media/FilePreview.tsx:222`                                                          | `rgba(0,0,0,0.02)`          | B    | B 阴影/遮罩（保留）                                          |
| `components/media/HorizontalFileList.tsx:163`                                                   | `rgba(0, 0, 0, 0.1)`        | B    | B 阴影/遮罩（保留）                                          |
| `components/media/HorizontalFileList.tsx:185`                                                   | `rgba(0, 0, 0, 0.1)`        | B    | B 阴影/遮罩（保留）                                          |
| `components/settings/ScaleControl.tsx:145`                                                      | `rgba(230, 232, 236, 0.62)` | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `components/settings/ScaleControl.tsx:146`                                                      | `rgba(78, 89, 105, 0.72)`   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `components/settings/SettingsModal/contents/channels/ChannelHeader.tsx:48`                      | `gray`                      | B    | B Arco Tag 语义色属性                                        |
| `hooks/assistant/useAssistantEditor.ts:91`                                                      | `#4265`                     | C    | C issue 编号（误报，非颜色）                                 |
| `hooks/assistant/useAssistantEditor.ts:92`                                                      | `#4265`                     | C    | C issue 编号（误报，非颜色）                                 |
| `hooks/assistant/useStagedAssistantAvatar.ts:15`                                                | `#4265`                     | C    | C issue 编号（误报，非颜色）                                 |
| `hooks/chat/useChatSendKey.ts:14`                                                               | `#3668`                     | C    | C issue 编号（误报，非颜色）                                 |
| `hooks/chat/useCompositionInput.ts:19`                                                          | `#3668`                     | C    | C issue 编号（误报，非颜色）                                 |
| `hooks/chat/useCompositionInput.ts:20`                                                          | `#3668`                     | C    | C issue 编号（误报，非颜色）                                 |
| `hooks/chat/useInputFocusRing.ts:8`                                                             | `#4D4B87`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `hooks/chat/useInputFocusRing.ts:8`                                                             | `#E1E0FF`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `hooks/chat/useInputFocusRing.ts:9`                                                             | `#3a3a4a`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `hooks/chat/useInputFocusRing.ts:9`                                                             | `#c9cacf`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `hooks/chat/useInputFocusRing.ts:10`                                                            | `rgba(225, 224, 255, 0.6)`  | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `hooks/chat/useInputFocusRing.ts:10`                                                            | `rgba(77, 75, 135, 0.45)`   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `hooks/context/AuthContext.tsx:100`                                                             | `#4124`                     | C    | C issue 编号（误报，非颜色）                                 |
| `main.tsx:341`                                                                                  | `#4E5969`                   | B    | B Arco ConfigProvider 色板种子（非 CSS token）               |
| `pages/TestShowcase.tsx:81`                                                                     | `blue`                      | C    | C 内部组件展示页（非产品界面）                               |
| `pages/TestShowcase.tsx:84`                                                                     | `green`                     | C    | C 内部组件展示页（非产品界面）                               |
| `pages/TestShowcase.tsx:87`                                                                     | `red`                       | C    | C 内部组件展示页（非产品界面）                               |
| `pages/TestShowcase.tsx:90`                                                                     | `orange`                    | C    | C 内部组件展示页（非产品界面）                               |
| `pages/TestShowcase.tsx:93`                                                                     | `gray`                      | C    | C 内部组件展示页（非产品界面）                               |
| `pages/TestShowcase.tsx:106`                                                                    | `#165dff`                   | C    | C 内部组件展示页（非产品界面）                               |
| `pages/TestShowcase.tsx:110`                                                                    | `#165dff`                   | C    | C 内部组件展示页（非产品界面）                               |
| `pages/conversation/GroupedHistory/ConversationRow.tsx:160`                                     | `#2C7FFF`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/conversation/GroupedHistory/ConversationSearchPopover.css:2`                             | `rgba(15, 23, 42, 0.1)`     | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/conversation/GroupedHistory/ConversationSearchPopover.css:3`                             | `rgba(255, 255, 255, 0.72)` | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/conversation/GroupedHistory/ConversationSearchPopover.css:4`                             | `rgba(255, 255, 255, 0.82)` | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/conversation/GroupedHistory/ConversationSearchPopover.css:5`                             | `rgba(229, 230, 235, 0.92)` | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/conversation/GroupedHistory/ConversationSearchPopover.css:6`                             | `rgba(29, 33, 41, 0.14)`    | B    | B 阴影（保留）                                               |
| `pages/conversation/GroupedHistory/ConversationSearchPopover.css:7`                             | `rgba(255, 255, 255, 0.64)` | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/conversation/GroupedHistory/ConversationSearchPopover.css:8`                             | `rgba(247, 248, 250, 0.92)` | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/conversation/GroupedHistory/ConversationSearchPopover.css:9`                             | `rgba(255, 255, 255, 0.94)` | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/conversation/GroupedHistory/ConversationSearchPopover.css:10`                            | `rgba(196, 201, 209, 0.78)` | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/conversation/GroupedHistory/ConversationSearchPopover.css:11`                            | `rgba(15, 23, 42, 0.05)`    | B    | B 阴影（保留）                                               |
| `pages/conversation/GroupedHistory/ConversationSearchPopover.css:11`                            | `rgba(15, 23, 42, 0.05)`    | B    | B 阴影（保留）                                               |
| `pages/conversation/GroupedHistory/ConversationSearchPopover.css:12`                            | `rgba(229, 230, 235, 0.72)` | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/conversation/GroupedHistory/ConversationSearchPopover.css:13`                            | `rgba(243, 244, 246, 0.74)` | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/conversation/GroupedHistory/ConversationSearchPopover.css:14`                            | `#2563eb`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/conversation/GroupedHistory/ConversationSearchPopover.css:47`                            | `rgba(0, 0, 0, 0.38)`       | B    | B 阴影（保留）                                               |
| `pages/conversation/GroupedHistory/ConversationSearchPopover.css:52`                            | `rgba(0, 0, 0, 0.18)`       | B    | B 阴影（保留）                                               |
| `pages/conversation/GroupedHistory/ConversationSearchPopover.css:52`                            | `rgba(0, 0, 0, 0.22)`       | B    | B 阴影（保留）                                               |
| `pages/conversation/GroupedHistory/ConversationSearchPopover.css:55`                            | `#93c5fd`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/conversation/GroupedHistory/ConversationSearchPopover.css:296`                           | `rgba(255, 255, 255, 0.16)` | B    | B 阴影/内描边高光（中性叠加）                                |
| `pages/conversation/GroupedHistory/ConversationSearchPopover.css:297`                           | `rgba(15, 23, 42, 0.06)`    | B    | B 阴影/内描边高光（中性叠加）                                |
| `pages/conversation/GroupedHistory/ConversationSearchPopover.css:313`                           | `rgba(15, 23, 42, 0.1)`     | B    | B 阴影/内描边高光（中性叠加）                                |
| `pages/conversation/GroupedHistory/ConversationSearchPopover.css:320`                           | `rgba(15, 23, 42, 0.1)`     | B    | B 阴影/内描边高光（中性叠加）                                |
| `pages/conversation/GroupedHistory/hooks/useConversations.ts:76`                                | `#1156`                     | C    | C issue 编号（误报，非颜色）                                 |
| `pages/conversation/GroupedHistory/hooks/useConversations.ts:167`                               | `#1156`                     | C    | C issue 编号（误报，非颜色）                                 |
| `pages/conversation/Messages/acp/MessageAcpTerminalOutput.tsx:59`                               | `orange`                    | B    | B Arco Tag 语义色属性                                        |
| `pages/conversation/Messages/acp/MessageAcpToolCall.tsx:25`                                     | `blue`                      | B    | B Arco Tag 语义色属性                                        |
| `pages/conversation/Messages/acp/MessageAcpToolCall.tsx:27`                                     | `orange`                    | B    | B Arco Tag 语义色属性                                        |
| `pages/conversation/Messages/acp/MessageAcpToolCall.tsx:29`                                     | `gray`                      | B    | B Arco Tag 语义色属性                                        |
| `pages/conversation/Messages/components/MessageText.tsx:174`                                    | `#4268`                     | C    | C issue 编号（误报，非颜色）                                 |
| `pages/conversation/Messages/components/MessageText.tsx:177`                                    | `#4268`                     | C    | C issue 编号（误报，非颜色）                                 |
| `pages/conversation/Messages/components/MessageText.tsx:477`                                    | `rgba(0,0,0,0.12)`          | B    | B 阴影/遮罩（保留）                                          |
| `pages/conversation/Messages/components/MessageThinking.module.css:48`                          | `#86909c`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/conversation/Messages/components/MessageThinking.module.css:54`                          | `#fff`                      | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/conversation/Messages/components/MessageTips.tsx:152`                                    | `gray`                      | B    | B Arco Tag 语义色属性                                        |
| `pages/conversation/Messages/components/MessageToolCall.tsx:103`                                | `#86909C`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/conversation/Messages/components/MessageToolCall.tsx:112`                                | `#4E5969`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/conversation/Messages/components/MessageToolCall.tsx:121`                                | `#4E5969`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/conversation/Messages/components/MessageToolGroupSummary.css:71`                         | `#fff`                      | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/conversation/Messages/components/MessageToolGroupSummary.css:80`                         | `#e5e6eb`                   | B    | B var() 回退值（保留）                                       |
| `pages/conversation/Messages/components/MessageToolGroupSummary.css:91`                         | `#86909c`                   | B    | B var() 回退值（保留）                                       |
| `pages/conversation/Messages/components/MessageToolGroupSummary.css:99`                         | `#4e5969`                   | B    | B var() 回退值（保留）                                       |
| `pages/conversation/Messages/components/MessageToolGroupSummary.css:100`                        | `#f7f8fa`                   | B    | B var() 回退值（保留）                                       |
| `pages/conversation/Messages/components/MessageToolGroupSummary.tsx:96`                         | `#86909C`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/conversation/Messages/components/MessageToolGroupSummary.tsx:102`                        | `#4E5969`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/conversation/Messages/components/MessageToolGroupSummary.tsx:112`                        | `#4E5969`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/conversation/Messages/components/SelectionReplyButton.tsx:182`                           | `rgba(0, 0, 0, 0.12)`       | B    | B 阴影/遮罩（保留）                                          |
| `pages/conversation/Messages/components/fileMarker.ts:116`                                      | `#4268`                     | C    | C issue 编号（误报，非颜色）                                 |
| `pages/conversation/Messages/components/fileMarker.ts:120`                                      | `#4268`                     | C    | C issue 编号（误报，非颜色）                                 |
| `pages/conversation/Messages/components/fileMarker.ts:139`                                      | `#4268`                     | C    | C issue 编号（误报，非颜色）                                 |
| `pages/conversation/Messages/components/fileMarker.ts:142`                                      | `#4268`                     | C    | C issue 编号（误报，非颜色）                                 |
| `pages/conversation/Preview/components/PreviewPanel/PreviewContextMenu.tsx:296`                 | `#1d1d1f`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/conversation/Preview/components/PreviewPanel/PreviewContextMenu.tsx:296`                 | `#ffffff`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/conversation/Preview/components/PreviewPanel/PreviewContextMenu.tsx:297`                 | `#e5e6eb`                   | B    | B var() 回退值（保留）                                       |
| `pages/conversation/Preview/components/renderers/htmlInspectScript.ts:61`                       | `rgba(59, 130, 246, 0.1)`   | C    | B 预览内容检查器遮罩（注入用户页面的检查高亮）               |
| `pages/conversation/Preview/components/renderers/htmlInspectScript.ts:62`                       | `#3b82f6`                   | C    | B 预览内容检查器遮罩（注入用户页面的检查高亮）               |
| `pages/conversation/Preview/components/renderers/htmlInspectScript.ts:86`                       | `#10b981`                   | C    | B 预览内容检查器遮罩（注入用户页面的检查高亮）               |
| `pages/conversation/Preview/components/renderers/htmlInspectScript.ts:87`                       | `white`                     | C    | B 预览内容检查器遮罩（注入用户页面的检查高亮）               |
| `pages/conversation/Preview/components/renderers/htmlInspectScript.ts:92`                       | `rgba(0,0,0,0.1)`           | C    | B 预览内容检查器遮罩（注入用户页面的检查高亮）               |
| `pages/conversation/Preview/components/viewers/HTMLViewer.tsx:115`                              | `#2196F3`                   | C    | B 预览检查器遮罩色                                           |
| `pages/conversation/Preview/components/viewers/HTMLViewer.tsx:116`                              | `rgba(33, 150, 243, 0.1)`   | C    | B 预览检查器遮罩色                                           |
| `pages/conversation/Preview/components/viewers/OfficeWatchViewer.tsx:103`                       | `#3212`                     | C    | C issue 编号（误报，非颜色）                                 |
| `pages/conversation/Preview/theme/markdownHighlightStyle.ts:19`                                 | `#0550ae`                   | B    | B Markdown 语法高亮配色（代码高亮域）                        |
| `pages/conversation/Preview/theme/markdownHighlightStyle.ts:22`                                 | `#1f2328`                   | B    | B Markdown 语法高亮配色（代码高亮域）                        |
| `pages/conversation/Preview/theme/markdownHighlightStyle.ts:25`                                 | `#0969da`                   | B    | B Markdown 语法高亮配色（代码高亮域）                        |
| `pages/conversation/Preview/theme/markdownHighlightStyle.ts:26`                                 | `#0d9488`                   | B    | B Markdown 语法高亮配色（代码高亮域）                        |
| `pages/conversation/Preview/theme/markdownHighlightStyle.ts:27`                                 | `#6e7781`                   | B    | B Markdown 语法高亮配色（代码高亮域）                        |
| `pages/conversation/Preview/theme/markdownHighlightStyle.ts:28`                                 | `#0550ae`                   | B    | B Markdown 语法高亮配色（代码高亮域）                        |
| `pages/conversation/Preview/theme/markdownHighlightStyle.ts:29`                                 | `#8c959f`                   | B    | B Markdown 语法高亮配色（代码高亮域）                        |
| `pages/conversation/Preview/theme/markdownHighlightStyle.ts:30`                                 | `#8c959f`                   | B    | B Markdown 语法高亮配色（代码高亮域）                        |
| `pages/conversation/Preview/theme/markdownHighlightStyle.ts:36`                                 | `#79c0ff`                   | B    | B Markdown 语法高亮配色（代码高亮域）                        |
| `pages/conversation/Preview/theme/markdownHighlightStyle.ts:39`                                 | `#e6edf3`                   | B    | B Markdown 语法高亮配色（代码高亮域）                        |
| `pages/conversation/Preview/theme/markdownHighlightStyle.ts:42`                                 | `#79c0ff`                   | B    | B Markdown 语法高亮配色（代码高亮域）                        |
| `pages/conversation/Preview/theme/markdownHighlightStyle.ts:43`                                 | `#4ec9b0`                   | B    | B Markdown 语法高亮配色（代码高亮域）                        |
| `pages/conversation/Preview/theme/markdownHighlightStyle.ts:44`                                 | `#8b949e`                   | B    | B Markdown 语法高亮配色（代码高亮域）                        |
| `pages/conversation/Preview/theme/markdownHighlightStyle.ts:45`                                 | `#79c0ff`                   | B    | B Markdown 语法高亮配色（代码高亮域）                        |
| `pages/conversation/Preview/theme/markdownHighlightStyle.ts:46`                                 | `#8b949e`                   | B    | B Markdown 语法高亮配色（代码高亮域）                        |
| `pages/conversation/Preview/theme/markdownHighlightStyle.ts:47`                                 | `#8b949e`                   | B    | B Markdown 语法高亮配色（代码高亮域）                        |
| `pages/conversation/SourceControl/ScmResourceRow.tsx:251`                                       | `rgb(0,0,0)`                | C    | C 注释文本/issue 编号（误报）                                |
| `pages/conversation/SourceControl/ScmResourceRow.tsx:252`                                       | `#fff`                      | C    | C 注释文本/issue 编号（误报）                                |
| `pages/conversation/components/ChatLayout/MobileWorkspaceOverlay.tsx:82`                        | `rgba(0, 0, 0, 0.12)`       | B    | B 阴影/遮罩（保留）                                          |
| `pages/conversation/components/ChatLayout/chat-layout.css:53`                                   | `rgba(0, 0, 0, 0.1)`        | B    | B 阴影/遮罩（保留）                                          |
| `pages/conversation/components/ConversationTitleMinimap/ConversationTitleMinimap.module.css:24` | `rgba(15, 23, 42, 0.04)`    | B    | B 阴影/遮罩（保留）                                          |
| `pages/conversation/components/ConversationTitleMinimap/ConversationTitleMinimap.module.css:46` | `rgba(15, 23, 42, 0.06)`    | B    | B 阴影/遮罩（保留）                                          |
| `pages/conversation/components/ConversationTitleMinimap/minimapTypes.ts:44`                     | `rgba(0, 0, 0, 0.16)`       | B    | B 阴影/遮罩（保留）                                          |
| `pages/conversation/components/ConversationTitleMinimap/minimapUtils.ts:23`                     | `rgba(0,0,0,0)`             | C    | C transparent 透明值比较哨兵（非主题色）                     |
| `pages/conversation/platforms/acp/AcpSendBox.tsx:915`                                           | `blue`                      | B    | B Arco Tag 语义色属性                                        |
| `pages/conversation/platforms/acp/useAcpMessage.ts:404`                                         | `#52c41a`                   | C    | C console.log 调试样式（非 UI）                              |
| `pages/conversation/platforms/acp/useAcpMessage.ts:570`                                         | `#1890ff`                   | C    | C console.log 调试样式（非 UI）                              |
| `pages/conversation/platforms/acp/useAcpMessage.ts:592`                                         | `#ff4d4f`                   | C    | C console.log 调试样式（非 UI）                              |
| `pages/conversation/platforms/aionrs/AionrsSendBox.tsx:904`                                     | `blue`                      | B    | B Arco Tag 语义色属性                                        |
| `pages/conversation/utils/chatSurfaceWidth.ts:20`                                               | `#3464`                     | C    | C issue 编号（误报，非颜色）                                 |
| `pages/cron/ScheduledTasksPage/CronStatusTag.tsx:12`                                            | `gray`                      | B    | B Arco Tag 语义色属性                                        |
| `pages/cron/ScheduledTasksPage/CronStatusTag.tsx:18`                                            | `green`                     | B    | B Arco Tag 语义色属性                                        |
| `pages/cron/ScheduledTasksPage/CronStatusTag.tsx:23`                                            | `gray`                      | B    | B Arco Tag 语义色属性                                        |
| `pages/cron/ScheduledTasksPage/CronStatusTag.tsx:27`                                            | `red`                       | B    | B Arco Tag 语义色属性                                        |
| `pages/cron/components/CronJobManager.tsx:117`                                                  | `#00b42a`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/cron/components/CronJobManager.tsx:117`                                                  | `#f53f3f`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/cron/components/CronJobManager.tsx:117`                                                  | `#ff7d00`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/guid/components/AssistantSelectionArea.tsx:244`                                          | `#fff`                      | B    | B var() 回退值（保留）                                       |
| `pages/guid/components/AssistantSelectionArea.tsx:271`                                          | `#fff`                      | B    | B var() 回退值（保留）                                       |
| `pages/guid/components/GuidActionRow.tsx:660`                                                   | `#000000`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/guid/components/GuidActionRow.tsx:661`                                                   | `#000000`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/guid/components/GuidActionRow.tsx:663`                                                   | `white`                     | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/guid/components/QuickActionButtons.tsx:125`                                              | `#2C7FFF`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/guid/components/QuickActionButtons.tsx:152`                                              | `#FE9900`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/guid/index.module.css:34`                                                                | `#fff`                      | B    | B var() 回退值（保留）                                       |
| `pages/guid/index.module.css:41`                                                                | `#262626`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/guid/index.module.css:42`                                                                | `#3a3a3a`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/guid/index.module.css:238`                                                               | `#fff`                      | B    | B var() 回退值（保留）                                       |
| `pages/guid/index.module.css:243`                                                               | `rgba(0, 0, 0, 0.1)`        | B    | B 阴影 / mask alpha / var() 回退值                           |
| `pages/guid/index.module.css:244`                                                               | `rgba(0, 0, 0, 0.06)`       | B    | B 阴影 / mask alpha / var() 回退值                           |
| `pages/guid/index.module.css:320`                                                               | `#b4b5bc`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/guid/index.module.css:509`                                                               | `#b4b5bc`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/guid/index.module.css:525`                                                               | `black`                     | B    | B 阴影 / mask alpha / var() 回退值                           |
| `pages/guid/index.module.css:525`                                                               | `black`                     | B    | B 阴影 / mask alpha / var() 回退值                           |
| `pages/guid/index.module.css:526`                                                               | `black`                     | B    | B 阴影 / mask alpha / var() 回退值                           |
| `pages/guid/index.module.css:526`                                                               | `black`                     | B    | B 阴影 / mask alpha / var() 回退值                           |
| `pages/guid/index.module.css:554`                                                               | `#fff`                      | B    | B var() 回退值（保留）                                       |
| `pages/guid/index.module.css:565`                                                               | `rgba(0, 0, 0, 0.04)`       | B    | B 阴影/遮罩（保留）                                          |
| `pages/guid/index.module.css:569`                                                               | `#262626`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/guid/index.module.css:573`                                                               | `rgba(0, 0, 0, 0.3)`        | B    | B 阴影/遮罩（保留）                                          |
| `pages/login/LoginPage.css:8`                                                                   | `#596590`                   | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:8`                                                                   | `#97a0c5`                   | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:26`                                                                  | `rgba(255, 255, 255, 0.1)`  | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:75`                                                                  | `rgba(255, 255, 255, 0.98)` | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:78`                                                                  | `rgba(0, 0, 0, 0.18)`       | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:99`                                                                  | `#555`                      | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:109`                                                                 | `#ddd`                      | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:111`                                                                 | `white`                     | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:112`                                                                 | `#333`                      | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:122`                                                                 | `#667eea`                   | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:123`                                                                 | `rgba(102, 126, 234, 0.15)` | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:128`                                                                 | `#333`                      | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:162`                                                                 | `#667eea`                   | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:162`                                                                 | `#764ba2`                   | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:172`                                                                 | `#666`                      | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:189`                                                                 | `#333`                      | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:204`                                                                 | `#999`                      | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:214`                                                                 | `#ddd`                      | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:218`                                                                 | `white`                     | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:222`                                                                 | `#667eea`                   | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:227`                                                                 | `#667eea`                   | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:228`                                                                 | `rgba(102, 126, 234, 0.1)`  | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:240`                                                                 | `#999`                      | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:248`                                                                 | `#667eea`                   | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:263`                                                                 | `#667eea`                   | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:268`                                                                 | `#666`                      | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:280`                                                                 | `#667eea`                   | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:280`                                                                 | `#764ba2`                   | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:282`                                                                 | `white`                     | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:293`                                                                 | `rgba(102, 126, 234, 0.4)`  | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:344`                                                                 | `#fef2f2`                   | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:345`                                                                 | `#dc2626`                   | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:346`                                                                 | `#fecaca`                   | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:350`                                                                 | `#f0fdf4`                   | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:351`                                                                 | `#16a34a`                   | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:352`                                                                 | `#bbf7d0`                   | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:358`                                                                 | `#eee`                      | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:367`                                                                 | `#999`                      | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/login/LoginPage.css:371`                                                                 | `#ddd`                      | C    | C 独立登录页品牌视觉（自有固定配色，非应用主题域）           |
| `pages/settings/AppearanceSettings/CssThemeSettings.tsx:36`                                     | `#f7f8fa`                   | B    | B 主题预览示意色板（缩略图示例）                             |
| `pages/settings/AppearanceSettings/CssThemeSettings.tsx:37`                                     | `#eef1f5`                   | B    | B 主题预览示意色板（缩略图示例）                             |
| `pages/settings/AppearanceSettings/CssThemeSettings.tsx:38`                                     | `#eef1f5`                   | B    | B 主题预览示意色板（缩略图示例）                             |
| `pages/settings/AppearanceSettings/CssThemeSettings.tsx:39`                                     | `#f7f8fa`                   | B    | B 主题预览示意色板（缩略图示例）                             |
| `pages/settings/AppearanceSettings/CssThemeSettings.tsx:40`                                     | `#d9dde5`                   | B    | B 主题预览示意色板（缩略图示例）                             |
| `pages/settings/AppearanceSettings/CssThemeSettings.tsx:41`                                     | `#3b82f6`                   | B    | B 主题预览示意色板（缩略图示例）                             |
| `pages/settings/AppearanceSettings/CssThemeSettings.tsx:42`                                     | `#8b95a7`                   | B    | B 主题预览示意色板（缩略图示例）                             |
| `pages/settings/AppearanceSettings/CssThemeSettings.tsx:43`                                     | `#dbeafe`                   | B    | B 主题预览示意色板（缩略图示例）                             |
| `pages/settings/AppearanceSettings/CssThemeSettings.tsx:44`                                     | `#e5e7eb`                   | B    | B 主题预览示意色板（缩略图示例）                             |
| `pages/settings/AppearanceSettings/CssThemeSettings.tsx:47`                                     | `#171a1f`                   | B    | B 主题预览示意色板（缩略图示例）                             |
| `pages/settings/AppearanceSettings/CssThemeSettings.tsx:48`                                     | `#1f242d`                   | B    | B 主题预览示意色板（缩略图示例）                             |
| `pages/settings/AppearanceSettings/CssThemeSettings.tsx:49`                                     | `#1f242d`                   | B    | B 主题预览示意色板（缩略图示例）                             |
| `pages/settings/AppearanceSettings/CssThemeSettings.tsx:50`                                     | `#171a1f`                   | B    | B 主题预览示意色板（缩略图示例）                             |
| `pages/settings/AppearanceSettings/CssThemeSettings.tsx:51`                                     | `#303744`                   | B    | B 主题预览示意色板（缩略图示例）                             |
| `pages/settings/AppearanceSettings/CssThemeSettings.tsx:52`                                     | `#60a5fa`                   | B    | B 主题预览示意色板（缩略图示例）                             |
| `pages/settings/AppearanceSettings/CssThemeSettings.tsx:53`                                     | `#8b95a7`                   | B    | B 主题预览示意色板（缩略图示例）                             |
| `pages/settings/AppearanceSettings/CssThemeSettings.tsx:54`                                     | `#1e3a5f`                   | B    | B 主题预览示意色板（缩略图示例）                             |
| `pages/settings/AppearanceSettings/CssThemeSettings.tsx:55`                                     | `#2b313c`                   | B    | B 主题预览示意色板（缩略图示例）                             |
| `pages/settings/AppearanceSettings/CssThemeSettings.tsx:68`                                     | `rgb(${cleaned})`           | B    | B 主题预览示意色板（缩略图示例）                             |
| `pages/settings/AppearanceSettings/CssThemeSettings.tsx:71`                                     | `rgba(${cleaned})`          | B    | B 主题预览示意色板（缩略图示例）                             |
| `pages/settings/AppearanceSettings/CssThemeSettings.tsx:493`                                    | `#fff`                      | B    | B 主题预览示意色板（缩略图示例）                             |
| `pages/settings/AssistantSettings/types.ts:138`                                                 | `#4265`                     | C    | C issue 编号（误报，非颜色）                                 |
| `pages/settings/SkillsSettings/SkillDetailPage.tsx:43`                                          | `#165DFF`                   | B    | B 技能头像身份色板（固定彩色底+白字）                        |
| `pages/settings/SkillsSettings/SkillDetailPage.tsx:45`                                          | `#165DFF`                   | B    | B 技能头像身份色板（固定彩色底+白字）                        |
| `pages/settings/SkillsSettings/SkillDetailPage.tsx:46`                                          | `#00B42A`                   | B    | B 技能头像身份色板（固定彩色底+白字）                        |
| `pages/settings/SkillsSettings/SkillDetailPage.tsx:47`                                          | `#722ED1`                   | B    | B 技能头像身份色板（固定彩色底+白字）                        |
| `pages/settings/SkillsSettings/SkillDetailPage.tsx:48`                                          | `#F5319D`                   | B    | B 技能头像身份色板（固定彩色底+白字）                        |
| `pages/settings/SkillsSettings/SkillDetailPage.tsx:49`                                          | `#F77234`                   | B    | B 技能头像身份色板（固定彩色底+白字）                        |
| `pages/settings/SkillsSettings/SkillDetailPage.tsx:50`                                          | `#14C9C9`                   | B    | B 技能头像身份色板（固定彩色底+白字）                        |
| `pages/settings/SkillsSettings/SkillsHubSettings.tsx:73`                                        | `#165DFF`                   | B    | B 技能头像身份色板（固定彩色底+白字）                        |
| `pages/settings/SkillsSettings/SkillsHubSettings.tsx:75`                                        | `#165DFF`                   | B    | B 技能头像身份色板（固定彩色底+白字）                        |
| `pages/settings/SkillsSettings/SkillsHubSettings.tsx:76`                                        | `#00B42A`                   | B    | B 技能头像身份色板（固定彩色底+白字）                        |
| `pages/settings/SkillsSettings/SkillsHubSettings.tsx:77`                                        | `#722ED1`                   | B    | B 技能头像身份色板（固定彩色底+白字）                        |
| `pages/settings/SkillsSettings/SkillsHubSettings.tsx:78`                                        | `#F5319D`                   | B    | B 技能头像身份色板（固定彩色底+白字）                        |
| `pages/settings/SkillsSettings/SkillsHubSettings.tsx:79`                                        | `#F77234`                   | B    | B 技能头像身份色板（固定彩色底+白字）                        |
| `pages/settings/SkillsSettings/SkillsHubSettings.tsx:80`                                        | `#14C9C9`                   | B    | B 技能头像身份色板（固定彩色底+白字）                        |
| `pages/settings/components/AddPlatformModal.tsx:40`                                             | `#10A37F`                   | B    | B 协议/供应商标识品牌色                                      |
| `pages/settings/components/AddPlatformModal.tsx:40`                                             | `rgba(16, 163, 127, 0.1)`   | B    | B 协议/供应商标识品牌色                                      |
| `pages/settings/components/AddPlatformModal.tsx:41`                                             | `#4285F4`                   | B    | B 协议/供应商标识品牌色                                      |
| `pages/settings/components/AddPlatformModal.tsx:41`                                             | `rgba(66, 133, 244, 0.1)`   | B    | B 协议/供应商标识品牌色                                      |
| `pages/settings/components/AddPlatformModal.tsx:42`                                             | `#D97757`                   | B    | B 协议/供应商标识品牌色                                      |
| `pages/settings/components/AddPlatformModal.tsx:42`                                             | `rgba(217, 119, 87, 0.1)`   | B    | B 协议/供应商标识品牌色                                      |
| `pages/settings/components/AddPlatformModal.tsx:43`                                             | `#9CA3AF`                   | B    | B 协议/供应商标识品牌色                                      |
| `pages/settings/components/AddPlatformModal.tsx:43`                                             | `rgba(156, 163, 175, 0.1)`  | B    | B 协议/供应商标识品牌色                                      |
| `pages/settings/components/OneClickImportModal.tsx:102`                                         | `gray`                      | B    | B Arco Tag 语义色属性                                        |
| `pages/settings/components/OneClickImportModal.tsx:108`                                         | `gray`                      | B    | B Arco Tag 语义色属性                                        |
| `pages/settings/components/OneClickImportModal.tsx:125`                                         | `green`                     | B    | B Arco Tag 语义色属性                                        |
| `pages/settings/components/OneClickImportModal.tsx:131`                                         | `gray`                      | B    | B Arco Tag 语义色属性                                        |
| `pages/settings/components/OneClickImportModal.tsx:136`                                         | `gray`                      | B    | B Arco Tag 语义色属性                                        |
| `pages/settings/components/OneClickImportModal.tsx:298`                                         | `gray`                      | B    | B Arco Tag 语义色属性                                        |
| `pages/settings/components/OneClickImportModal.tsx:336`                                         | `green`                     | B    | B Arco Tag 语义色属性                                        |
| `pages/settings/components/OneClickImportModal.tsx:337`                                         | `gray`                      | B    | B Arco Tag 语义色属性                                        |
| `pages/settings/components/OneClickImportModal.tsx:428`                                         | `#165dff`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/settings/components/OneClickImportModal.tsx:432`                                         | `#165dff`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `pages/team/TeamPage.tsx:742`                                                                   | `#4357`                     | C    | C issue 编号（误报，非颜色）                                 |
| `pages/team/TeamPage.tsx:906`                                                                   | `rgba(0,0,0,0.5)`           | B    | B 白色箭头图标叠在黑色遮罩上                                 |
| `pages/team/TeamPage.tsx:908`                                                                   | `#fff`                      | B    | B 白色箭头图标叠在黑色遮罩上                                 |
| `pages/team/TeamPage.tsx:973`                                                                   | `rgba(0,0,0,0.5)`           | B    | B 白色箭头图标叠在黑色遮罩上                                 |
| `pages/team/TeamPage.tsx:975`                                                                   | `#fff`                      | B    | B 白色箭头图标叠在黑色遮罩上                                 |
| `pages/team/TeamPage.tsx:1027`                                                                  | `#4269`                     | C    | C issue 编号（误报，非颜色）                                 |
| `pages/team/TeamPage.tsx:1030`                                                                  | `#4269`                     | C    | C issue 编号（误报，非颜色）                                 |
| `pages/team/activity/MessageCard.tsx:74`                                                        | `gray`                      | B    | B Arco Tag 语义色属性                                        |
| `pages/team/activity/MessageCard.tsx:78`                                                        | `green`                     | B    | B Arco Tag 语义色属性                                        |
| `pages/team/activity/TaskCard.tsx:110`                                                          | `gray`                      | B    | B Arco Tag 语义色属性                                        |
| `pages/team/activity/activityHighlight.css:4`                                                   | `#3491fa`                   | B    | B 阴影/遮罩（保留）                                          |
| `pages/team/activity/activityHighlight.css:12`                                                  | `#3491fa`                   | B    | B var() 回退值（保留）                                       |
| `pages/team/components/TeamTabs.tsx:47`                                                         | `#4357`                     | C    | C issue 编号（误报，非颜色）                                 |
| `pages/team/components/TeamTabs.tsx:293`                                                        | `#4357`                     | C    | C issue 编号（误报，非颜色）                                 |
| `pages/team/components/teamCreateModelResolver.ts:16`                                           | `#297`                      | C    | C 注释文本/issue 编号（误报）                                |
| `pages/team/hooks/useTeamSession.ts:207`                                                        | `#4269`                     | C    | C issue 编号（误报，非颜色）                                 |
| `pages/team/identity/teamMemberColors.ts:25`                                                    | `#5c9ea4`                   | B    | B 成员身份色板（按设计固定，不改色板）                       |
| `pages/team/identity/teamMemberColors.ts:26`                                                    | `#b58a5e`                   | B    | B 成员身份色板（按设计固定，不改色板）                       |
| `pages/team/identity/teamMemberColors.ts:27`                                                    | `#9481bf`                   | B    | B 成员身份色板（按设计固定，不改色板）                       |
| `pages/team/identity/teamMemberColors.ts:28`                                                    | `#c07d97`                   | B    | B 成员身份色板（按设计固定，不改色板）                       |
| `pages/team/identity/teamMemberColors.ts:29`                                                    | `#6ba07e`                   | B    | B 成员身份色板（按设计固定，不改色板）                       |
| `pages/team/identity/teamMemberColors.ts:30`                                                    | `#4f8ac9`                   | B    | B 成员身份色板（按设计固定，不改色板）                       |
| `pages/team/identity/teamMemberColors.ts:31`                                                    | `#c99a4b`                   | B    | B 成员身份色板（按设计固定，不改色板）                       |
| `pages/team/utils/removeTeamAssistantWithCronCleanup.ts:46`                                     | `#3237`                     | C    | C issue 编号（误报，非颜色）                                 |
| `pages/team/utils/removeTeamAssistantWithCronCleanup.ts:46`                                     | `#3261`                     | C    | C issue 编号（误报，非颜色）                                 |
| `services/assistantAvatar.ts:32`                                                                | `#4265`                     | C    | C issue 编号（误报，非颜色）                                 |
| `services/i18n/index.ts:124`                                                                    | `#1176`                     | C    | C issue 编号（误报，非颜色）                                 |
| `services/imageBase64Queue.ts:8`                                                                | `#4264`                     | C    | C issue 编号（误报，非颜色）                                 |
| `services/imageBase64Queue.ts:14`                                                               | `#4264`                     | C    | C issue 编号（误报，非颜色）                                 |
| `styles/arco-override.css:70`                                                                   | `#ffffff`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:71`                                                                   | `#1d2129`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:72`                                                                   | `#e5e6eb`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:73`                                                                   | `rgba(15, 23, 42, 0.12)`    | B    | B 阴影/遮罩（保留）                                          |
| `styles/arco-override.css:78`                                                                   | `#0e0e0e`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:79`                                                                   | `#f2f3f5`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:80`                                                                   | `#333333`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:81`                                                                   | `rgba(0, 0, 0, 0.45)`       | B    | B 阴影/遮罩（保留）                                          |
| `styles/arco-override.css:185`                                                                  | `#86909c`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:186`                                                                  | `#86909c`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:206`                                                                  | `rgba(59, 130, 246, 0.2)`   | B    | B Arco Tag 深色语义色（跟随 arco-theme 色板）/ 阴影 / 注释块 |
| `styles/arco-override.css:207`                                                                  | `rgb(96, 165, 250)`         | B    | B Arco Tag 深色语义色（跟随 arco-theme 色板）/ 阴影 / 注释块 |
| `styles/arco-override.css:211`                                                                  | `rgba(34, 197, 94, 0.2)`    | B    | B Arco Tag 深色语义色（跟随 arco-theme 色板）/ 阴影 / 注释块 |
| `styles/arco-override.css:212`                                                                  | `rgb(74, 222, 128)`         | B    | B Arco Tag 深色语义色（跟随 arco-theme 色板）/ 阴影 / 注释块 |
| `styles/arco-override.css:216`                                                                  | `rgba(239, 68, 68, 0.2)`    | B    | B Arco Tag 深色语义色（跟随 arco-theme 色板）/ 阴影 / 注释块 |
| `styles/arco-override.css:217`                                                                  | `rgb(248, 113, 113)`        | B    | B Arco Tag 深色语义色（跟随 arco-theme 色板）/ 阴影 / 注释块 |
| `styles/arco-override.css:221`                                                                  | `rgba(245, 158, 11, 0.2)`   | B    | B Arco Tag 深色语义色（跟随 arco-theme 色板）/ 阴影 / 注释块 |
| `styles/arco-override.css:222`                                                                  | `rgb(251, 191, 36)`         | B    | B Arco Tag 深色语义色（跟随 arco-theme 色板）/ 阴影 / 注释块 |
| `styles/arco-override.css:226`                                                                  | `rgba(156, 163, 175, 0.2)`  | B    | B Arco Tag 深色语义色（跟随 arco-theme 色板）/ 阴影 / 注释块 |
| `styles/arco-override.css:227`                                                                  | `rgb(209, 213, 219)`        | B    | B Arco Tag 深色语义色（跟随 arco-theme 色板）/ 阴影 / 注释块 |
| `styles/arco-override.css:237`                                                                  | `#e8f3ff`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:238`                                                                  | `#e8f3ff`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:434`                                                                  | `#d2ffd9`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:434`                                                                  | `#f9fff2`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:438`                                                                  | `#fff3dc`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:438`                                                                  | `#fff8de`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:442`                                                                  | `#e8f3ff`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:442`                                                                  | `#f8f8ff`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:446`                                                                  | `#ffdddb`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:446`                                                                  | `#fff3f0`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:451`                                                                  | `rgba(210, 255, 217, 0.3)`  | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:451`                                                                  | `rgba(249, 255, 242, 0.3)`  | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:455`                                                                  | `rgba(255, 243, 220, 0.3)`  | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:455`                                                                  | `rgba(255, 248, 222, 0.3)`  | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:459`                                                                  | `rgba(232, 243, 255, 0.3)`  | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:459`                                                                  | `rgba(248, 248, 255, 0.3)`  | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:463`                                                                  | `rgba(255, 221, 219, 0.3)`  | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/arco-override.css:463`                                                                  | `rgba(255, 243, 240, 0.3)`  | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/colors.ts:121`                                                                          | `#52c41a`                   | B    | B 颜色映射表与 diff 语义色常量（迁移参考/代码 diff 域）      |
| `styles/colors.ts:123`                                                                          | `#ff4d4f`                   | B    | B 颜色映射表与 diff 语义色常量（迁移参考/代码 diff 域）      |
| `styles/colors.ts:125`                                                                          | `rgba(46,160,67,0.15)`      | B    | B 颜色映射表与 diff 语义色常量（迁移参考/代码 diff 域）      |
| `styles/colors.ts:127`                                                                          | `#e6ffec`                   | B    | B 颜色映射表与 diff 语义色常量（迁移参考/代码 diff 域）      |
| `styles/colors.ts:129`                                                                          | `rgba(248,81,73,0.15)`      | B    | B 颜色映射表与 diff 语义色常量（迁移参考/代码 diff 域）      |
| `styles/colors.ts:131`                                                                          | `#ffebe9`                   | B    | B 颜色映射表与 diff 语义色常量（迁移参考/代码 diff 域）      |
| `styles/colors.ts:133`                                                                          | `rgba(56,139,253,0.15)`     | B    | B 颜色映射表与 diff 语义色常量（迁移参考/代码 diff 域）      |
| `styles/colors.ts:135`                                                                          | `#ddf4ff`                   | B    | B 颜色映射表与 diff 语义色常量（迁移参考/代码 diff 域）      |
| `styles/colors.ts:144`                                                                          | `#EFF0F6`                   | B    | B var() 回退值（保留）                                       |
| `styles/colors.ts:145`                                                                          | `#eff0f6`                   | B    | B var() 回退值（保留）                                       |
| `styles/colors.ts:146`                                                                          | `#E5E7F0`                   | B    | B var() 回退值（保留）                                       |
| `styles/colors.ts:147`                                                                          | `#e5e7f0`                   | B    | B var() 回退值（保留）                                       |
| `styles/colors.ts:148`                                                                          | `#7583B2`                   | B    | B var() 回退值（保留）                                       |
| `styles/colors.ts:149`                                                                          | `#7583b2`                   | B    | B var() 回退值（保留）                                       |
| `styles/colors.ts:152`                                                                          | `#FFFFFF`                   | B    | B var() 回退值（保留）                                       |
| `styles/colors.ts:153`                                                                          | `#ffffff`                   | B    | B var() 回退值（保留）                                       |
| `styles/colors.ts:154`                                                                          | `#F9FAFB`                   | B    | B var() 回退值（保留）                                       |
| `styles/colors.ts:155`                                                                          | `#f9fafb`                   | B    | B var() 回退值（保留）                                       |
| `styles/colors.ts:156`                                                                          | `#F2F3F5`                   | B    | B var() 回退值（保留）                                       |
| `styles/colors.ts:157`                                                                          | `#f2f3f5`                   | B    | B var() 回退值（保留）                                       |
| `styles/colors.ts:158`                                                                          | `#E5E6EB`                   | B    | B var() 回退值（保留）                                       |
| `styles/colors.ts:159`                                                                          | `#e5e6eb`                   | B    | B var() 回退值（保留）                                       |
| `styles/colors.ts:160`                                                                          | `#86909C`                   | B    | B var() 回退值（保留）                                       |
| `styles/colors.ts:161`                                                                          | `#86909c`                   | B    | B var() 回退值（保留）                                       |
| `styles/colors.ts:162`                                                                          | `#1D2129`                   | B    | B var() 回退值（保留）                                       |
| `styles/colors.ts:163`                                                                          | `#1d2129`                   | B    | B var() 回退值（保留）                                       |
| `styles/colors.ts:166`                                                                          | `#165DFF`                   | B    | B var() 回退值（保留）                                       |
| `styles/colors.ts:167`                                                                          | `#165dff`                   | B    | B var() 回退值（保留）                                       |
| `styles/layout.css:31`                                                                          | `#9098a1`                   | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/markdown.css:142`                                                                       | `rgba(127, 127, 127, 0.35)` | B    | B 滚动条中性叠加/下拉阴影                                    |
| `styles/markdown.css:274`                                                                       | `rgba(0, 0, 0, 0.15)`       | B    | B 阴影/遮罩（保留）                                          |
| `styles/themes/base.css:154`                                                                    | `rgba(0, 0, 0, 0.2)`        | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/themes/base.css:158`                                                                    | `rgba(255, 255, 255, 0.2)`  | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/themes/base.css:172`                                                                    | `rgba(0, 0, 0, 0.1)`        | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/themes/base.css:176`                                                                    | `rgba(255, 255, 255, 0.1)`  | A    | A 已改为语义 token / color-mix（见修复清单）                 |
| `styles/themes/default-color-scheme.css:7`                                                      | `#eff0f6`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:8`                                                      | `#e5e7f0`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:9`                                                      | `#d1d5e5`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:10`                                                     | `#b5bcd6`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:11`                                                     | `#97a0c5`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:12`                                                     | `#7583b2`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:13`                                                     | `#596590`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:14`                                                     | `#3f4868`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:15`                                                     | `#262c41`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:16`                                                     | `#0d101c`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:19`                                                     | `#ffffff`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:20`                                                     | `#f9fafb`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:21`                                                     | `#f2f3f5`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:22`                                                     | `#e5e6eb`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:23`                                                     | `#c9cdd4`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:24`                                                     | `#adb4c1`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:25`                                                     | `#86909c`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:26`                                                     | `#4e5969`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:27`                                                     | `#1d2129`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:28`                                                     | `#0c0e12`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:31`                                                     | `#f3f4f6`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:32`                                                     | `#e5e6eb`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:35`                                                     | `#000000`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:36`                                                     | `#000000`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:37`                                                     | `#454d5f`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:38`                                                     | `#c9cdd4`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:41`                                                     | `#165dff`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:42`                                                     | `#00b42a`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:43`                                                     | `#ff7d00`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:44`                                                     | `#f53f3f`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:45`                                                     | `#165dff`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:48`                                                     | `#e5e6eb`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:49`                                                     | `#f2f3f5`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:52`                                                     | `#7583b2`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:53`                                                     | `#eff0f6`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:54`                                                     | `#b5bcd6`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:57`                                                     | `#e9efff`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:58`                                                     | `#f0f4ff`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:59`                                                     | `#eff0f1`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:60`                                                     | `#f0f3ff`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:60`                                                     | `#f2f2f2`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:63`                                                     | `#f7f8fa`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:64`                                                     | `#ffffff`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:67`                                                     | `#ffffff`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:68`                                                     | `#000000`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:69`                                                     | `#ffffff`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:70`                                                     | `#ffffff`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:71`                                                     | `#ffffff`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:73`                                                     | `#eaecf7`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:79`                                                     | `#2a2a2a`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:80`                                                     | `#3d4150`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:82`                                                     | `#525a77`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:83`                                                     | `#6a749b`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:84`                                                     | `#838fba`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:85`                                                     | `#a1aacb`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:86`                                                     | `#b5bcd6`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:87`                                                     | `#d1d5e5`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:88`                                                     | `#e5e7f0`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:89`                                                     | `#eff0f6`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:92`                                                     | `#0e0e0e`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:93`                                                     | `#1a1a1a`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:94`                                                     | `#262626`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:95`                                                     | `#333333`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:96`                                                     | `#404040`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:97`                                                     | `#4d4d4d`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:98`                                                     | `#5a5a5a`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:99`                                                     | `#737373`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:100`                                                    | `#a6a6a6`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:101`                                                    | `#d9d9d9`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:104`                                                    | `#1f1f1f`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:105`                                                    | `#2d2d2d`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:108`                                                    | `#ffffff`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:109`                                                    | `#ffffff`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:110`                                                    | `#ced3da`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:111`                                                    | `#737373`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:114`                                                    | `#4d9fff`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:115`                                                    | `#23c343`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:116`                                                    | `#ff9a2e`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:117`                                                    | `#f76560`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:118`                                                    | `#4d9fff`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:121`                                                    | `#333333`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:122`                                                    | `#262626`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:125`                                                    | `#a1aacb`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:126`                                                    | `#3d4150`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:127`                                                    | `#6a749b`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:130`                                                    | `#1e2a3a`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:131`                                                    | `#1a2333`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:132`                                                    | `#1f1f1f`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:133`                                                    | `#323232`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:133`                                                    | `#464767`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:136`                                                    | `#1a1a1a`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:137`                                                    | `#ffffff`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:140`                                                    | `#333333`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:141`                                                    | `#ffffff`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:142`                                                    | `#ffffff`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:143`                                                    | `rgba(255, 255, 255, 0.08)` | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:144`                                                    | `#000000`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `styles/themes/default-color-scheme.css:145`                                                    | `#60677e`                   | C    | C 主题 token 定义源（默认浅/深基线）                         |
| `utils/chat/replySuggestParser.ts:15`                                                           | `grey`                      | C    | C 注释文本/issue 编号（误报）                                |
| `utils/file/fileSelection.ts:33`                                                                | `#3191`                     | C    | C issue 编号（误报，非颜色）                                 |
