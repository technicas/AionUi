# Fork 更新记录

记录每次构建/发布的改动清单与产物指纹。上游上游更新不在此列。

## 版本映射

格式见 [VERSIONING.md](VERSIONING.md)：`<上游基线>-fork.<N>`，每次出包递增，N 永不复用。

| 版本          | 日期       | AionUi HEAD | AionCore HEAD | 提交范围                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | 安装包 sha256                                                                          |
| ------------- | ---------- | ----------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 2.2.2-fork.1  | 2026-12-09 | `ac0fb2bba` | `8b3b23f5`    | `f45832cd..8b3b23f5`（9 个提交）+ AionUi 版本号提交                                                                                                                                                                                                                                                                                                                                                                                                                                | `5196bb90a011363115dd71f4b8af67a16bbd6bfdeff8ee316460c6780c6a90a4`（正式包）           |
| 2.2.2-fork.2  | 2026-12-09 | `4af386ff7` | `d72ef77c`    | `8b3b23f5..d72ef77c`（3 个提交）+ AionUi `9f91e2f47..4af386ff7`                                                                                                                                                                                                                                                                                                                                                                                                                    | `6f109da43ac1c48b39e4c1ffdf654afada5547da186870f64f87dd651b58f83d`（正式包）           |
| 2.2.2-fork.3  | 2026-12-09 | `b2650d3a2` | `36c4d02f`    | `d72ef77c..36c4d02f`（3 个提交）+ AionUi `4af386ff7..b2650d3a2`                                                                                                                                                                                                                                                                                                                                                                                                                    | `a88cba2bb2694a47892877cbfc5efee21822d10cf1a676b621bd824e54336b7b`（正式包）           |
| 2.2.2-fork.4  | 2026-12-09 | `2fc1c54cb` | `d1c8b6c7`    | `36c4d02f..d1c8b6c7`（1 个提交）+ AionUi `b2650d3a2..2fc1c54cb`（ISSUES 文档）                                                                                                                                                                                                                                                                                                                                                                                                     | `1ea1ad3633e83ec7a2af38729a1e44b55fd624a234e061114d8f9a159e40fbf6`（正式包）           |
| 2.2.2-fork.5  | 2026-12-09 | `61cd50e21` | `32327c5c`    | `d1c8b6c7..32327c5c`（5 个提交）+ AionUi `3cf2ad031..61cd50e21`（含 REQ-024/025、/refresh）                                                                                                                                                                                                                                                                                                                                                                                        | `d38ca7f543ee1671f0d0e73c074968a8304723e632b5c05c72dc3ec288bceb4a`（正式包）           |
| 2.2.2-fork.6  | 2026-12-10 | `eeacd7701` | `91d2b0c6`    | `32327c5c..91d2b0c6`（1 个提交）+ AionUi `61cd50e21..eeacd7701`（ISSUES 文档）                                                                                                                                                                                                                                                                                                                                                                                                     | `5e3f0e4665754c007eeab67d5a3150b4ee245d0305db25f7ae667ec1ba3f2731`（正式包）           |
| 2.2.2-fork.7  | 2026-12-10 | `65e14e956` | `aecca8cd`    | `91d2b0c6..aecca8cd`（6 个提交：BUG-040/037/036、P5-125/131）+ AionUi 版本号提交                                                                                                                                                                                                                                                                                                                                                                                                   | `25074925efce0d4147c1127e0bebb069718db050cd77118a00911f05c812bc90`（正式包）           |
| 2.2.2-fork.8  | 2026-12-10 | `b34f287ac` | `0c2e2b22`    | `aecca8cd..0c2e2b22`（3 个提交：BUG-043/044、门禁可见性）+ AionUi 版本号提交                                                                                                                                                                                                                                                                                                                                                                                                       | `f03ba8b738e8eb13f15632f6fd135aaadbab79584046926bd19163710ff646e3`（正式包）           |
| 2.2.2-fork.9  | 2026-12-10 | `6864086f4` | `822f5cd3`    | `0c2e2b22..822f5cd3`（BUG-045）+ AionUi `3e88f8c12..2131cb1af`（前端过滤/i18n/文档）+ 版本号提交                                                                                                                                                                                                                                                                                                                                                                                   | `7a067f7eba4cdd7934f991a54ab660221548a51f28bcb2f40678a76aa10d8d03`（正式包）           |
| 2.2.2-fork.10 | 2026-12-10 | `3630a8d2a` | `e3e902ab`    | `822f5cd3..e3e902ab`（BUG-046 steer）+ AionUi `2131cb1af..3630a8d2a`（steered 前端/AGENTS）+ 版本号提交                                                                                                                                                                                                                                                                                                                                                                            | `9cb0d04a40b07f2885dde9c7735359872f2618606ad75bdc59d3aaf650f406c7`（正式包，本地构建） |
| 2.2.2-fork.11 | 2026-12-10 | `6ae3b9610` | `e0862997`    | `e3e902ab..e0862997`（4 个提交：BUG-046 队列/steer、BUG-047 两提交）+ AionUi `5e4b6dc13..6ae3b9610`（steered 提示/文档）+ 版本号提交                                                                                                                                                                                                                                                                                                                                               | `46d87e9ff75f5f8dc9792fef727ebfb0ade759fc32feaef2b674adefeded8563`（正式包，本地构建） |
| 2.2.2-fork.12 | 2026-12-10 | `2743194d3` | `5ad35261`    | `e0862997..5ad35261`（1 个提交：BUG-048）+ AionUi 版本号提交                                                                                                                                                                                                                                                                                                                                                                                                                       | `b6ac5d9b90aa48f9cb63dfec3e487cc5bf45baa4805c5b9a7567f18094ec4aed`（正式包，本地构建） |
| 2.2.2-fork.13 | 2026-12-10 | `f44b3827f` | `c923c182`    | `5ad35261..c923c182`（1 个提交：REQ-030）+ AionUi `a741b347c` 及版本号提交                                                                                                                                                                                                                                                                                                                                                                                                         | `32e18e2d33cc8353a457dffbcbbedc9597ca3890f3348ef069df18f6e14c226b`（正式包，本地构建） |
| 2.2.2-fork.14 | 2026-12-11 | `b0eb62f76` | `07e96a3f`    | `c923c182..07e96a3f`（P5-185 团队状态快照叠加）+ AionUi `dd94245a4..b0eb62f76`（REQ-031 复制路径、BUG-050 状态圆点、版本号提交）                                                                                                                                                                                                                                                                                                                                                   | `b62a1713af4c6462fa5f14fc8a70cbd9cb4515febca22826411424ea955fe6e3`（正式包，本地构建） |
| 2.2.2-fork.15 | 2026-12-11 | `3ab160213` | `07e96a3f`    | AionCore 无新提交；AionUi `33e68ce0b..3ab160213`（BUG-049 + 台账 + 版本号提交）                                                                                                                                                                                                                                                                                                                                                                                                    | `f243a32d956b38a895d9ba31c8d95e7472bb0f34ebd25daaf42479f060a7f455`（正式包，本地构建） |
| 2.2.2-fork.16 | 2026-12-11 | `2b17ba781` | `d74e22bc`    | `c17674e4..d74e22bc`（4 提交：P5-205 渠道幂等/Lark 日志、P5-200 钩子测试、门禁脚本）+ AionUi `092c65d1c..2b17ba781`（BUG-045 stale 提示、BUG-051 台账、门禁脚本、版本号提交）                                                                                                                                                                                                                                                                                                      | `806ac785a1de6a816ec25168322ba13bb04850f864f9bc726b7ddd8db5306a8e`（正式包，本地构建） |
| 2.2.2-fork.17 | 2026-12-11 | `7d94f2551` | `1b7ef8d1`    | `d74e22bc..1b7ef8d1`（2 提交：REQ-028 分条推送默认关、P5-208 force_kill 用例）+ AionUi `cd17089cc..7d94f2551`（台账 + 版本号提交）                                                                                                                                                                                                                                                                                                                                                 | `a9f8c972b6a9cd98ad84e989110aa1dca901479a2b64d25fdd364ffeda473b97`（正式包，本地构建） |
| 2.2.2-fork.18 | 2026-12-11 | `8ce2ba0ae` | `390a4f06`    | `1b7ef8d1..390a4f06`（BUG-052 用量帧改用 context_status）+ AionUi `7d94f2551..8ce2ba0ae`（BUG-051 测试隔离、台账、版本号提交）                                                                                                                                                                                                                                                                                                                                                     | `2a969c5b20d93f0185f390350fa85b3d76febc7c2b9ca3c17fcc8ac9b38be75e`（正式包，本地构建） |
| 2.2.2-fork.19 | 2026-12-12 | `c0e69fe7c` | `4aa2a488`    | `3bfab0b5..4aa2a488`（5 提交：REQ-009 诊断日志/写保护/首条注入、门禁说明、输出重定向）+ AionUi `397cebac5..c0e69fe7c`（generated 只读、门禁说明、版本号提交）                                                                                                                                                                                                                                                                                                                      | `7a50ebe6a74cb09755770d52697c92da5f4d510fe0487972b6d6b977b02ce42d`（正式包，本地构建） |
| 2.2.2-fork.20 | 2026-12-12 | `de20866a1` | `4aa2a488b`   | AionUi `c0e69fe7c..2b7f49010`（REQ-032 websearch v0 9 提交 + 复核修复 5 提交 + 死锁修复 1 提交 + 中止契约 1 提交）+ 版本号提交                                                                                                                                                                                                                                                                                                                                                     | `0555c0f5d57c6bcbb0c3d85b2542213235b345aaa454cadf9a0fcf8bf7e5b432`（正式包，本地构建） |
| 2.2.2-fork.21 | 2026-12-12 | `cd5b64bd2` | `4aa2a488b`   | AionUi `de20866a1..81444a9e6`（websearch 预算 30/20 → 50/50、错误文案明确本地额度；含台账 `0d815639f`）；AionCore 本轮无改动                                                                                                                                                                                                                                                                                                                                                       | `3a24e1654ac2321da4d7a1a3c37e391f033b9094fe02d9a15449be3279e05cdd`（正式包，本地构建） |
| 2.2.2-fork.22 | 2026-12-12 | `c55c94de4` | `3e42f455`    | AionUi `173c73922..6291a0f4f`（BUG-084 相对链接/裸文档名、BUG-083/085 台账与档案、BUGFIXES/FEATURES 索引）+ 版本号提交；AionCore `4aa2a488..3e42f455`（9 提交）                                                                                                                                                                                                                                                                                                                    | `e5b48f5c9d0e07b5ac97931dfb11097cdb9aba7b83d00e39e611dbefbf1cc230`（正式包，本地构建） |
| 2.2.2-fork.23 | 2026-12-12 | `d46f9356f` | `951a822f`    | AionUi `6ecc552a1..1dd77000a`（BUG-086 自适应轮询、BUG-062/086/059/081 档案、通知格式）+ 版本号提交；AionCore `3e42f455..951a822f`（3 提交：BUG-086/062、teardown 串行化）                                                                                                                                                                                                                                                                                                         | `3d023a790edc37fa2c6a87472edd3203304ddf098bcbaedaab58da19c0d02053`（正式包，本地构建） |
| 2.2.2-fork.24 | 2026-12-12 | `96a7fd4e9` | `f805debf`    | AionUi `70394cad5..552ba1a06`（6 个台账提交：BUG-061/065/076/082 档案、BUG-087/055 入册）+ 版本号提交；AionCore `951a822f..f805debf`（4 提交：BUG-076/082/061/065）                                                                                                                                                                                                                                                                                                                | `d65342733353de29c0a82d6182bfcad4228e58a43dac73ff165fbd6911dcd1a8`（正式包，本地构建） |
| 2.2.2-fork.25 | 2026-12-13 | `a4d44414b` | `6723aec4`    | AionUi `96a7fd4e9..506060e1d`（11 提交：BUG-088 前端修复、BUG-088/089 档案、REQ-023/P5-277 台账）+ 版本号提交；AionCore `f805debf..6723aec4`（2 提交：BUG-089、P5-277）                                                                                                                                                                                                                                                                                                            | `b673065381de5a7127313c6a7161926b1d78f7eeace4a4af78fb2ad4faecbb7c`（正式包，本地构建） |
| 2.2.2-fork.26 | 2026-12-13 | `83012ae07` | `8eca7738`    | AionUi `77f3e100b..164cc8695`（2 提交：BUG-060/066/073 七节档案、A 类状态回填与台账）+ 版本号提交；AionCore `6723aec4..8eca7738`（3 提交：BUG-060、BUG-066、BUG-073）                                                                                                                                                                                                                                                                                                              | `845d55762e90f30c78829160b887798fca3bf785ce330461232c871b1f4f1928`（正式包，本地构建） |
| 2.2.2-fork.27 | 2026-12-13 | `4a59306bc` | `5c7c934a`    | AionUi `e26094756..627affad5`（20 提交：发送键、缩略图比例、开机启动、UnoCSS 158 处、附件性能、头像上传前端、生成图片、Leader 前端、工具图片渲染、BUG-080/096~103 档案）+ 版本号提交；AionCore `8eca7738..5c7c934a`（10 提交：auto mode、antigravity 路径、MCP 回退、头像上传、todo→Plan、空闲回收、更换 Leader、搜索收紧、工具图片落盘）                                                                                                                                          | `4ad51103a2a88572bce529213f10b66f50877b40a7a39ce94554f6dcb490006c`（正式包，本地构建） |
| 2.2.2-fork.28 | 2026-12-13 | `f4e151ec4` | `e7dfad68`    | AionUi `4a59306bc..401ffcb16`（24 提交：View 缩放同步、Parallel 权限卡回填/badge 跳转、Markdown 相对锚点、工具输出路径 chip（含空格）、OfficeCLI 开关、ACP 投递/terminal/turn 诊断、BUG-104~108 档案）+ 版本号提交；AionCore `5c7c934a..e7dfad68`（11 提交，含 aionrs v0.2.18）                                                                                                                                                                                                    | `8e4b0e8b82091c5bd31b1e79ee7fbd650c68bb16f5908818629c389fce0d185a`（正式包，本地构建） |
| 2.2.2-fork.29 | 2026-12-13 | `a2d63a903` | `35c72719`    | AionUi `f4e151ec4..572042d19`（5 提交；本版新增 `d69b51540` 项目浏览器相对链接、`4892db1b8` BUG-110 台账、`572042d19` MT-090）+ 版本号提交；AionCore `e7dfad68..35c72719`（1 个测试提交）                                                                                                                                                                                                                                                                                          | `d47c3c3ffd03fbb70175bb5c643f264acc68916a60ad9cddeea6624efe80e6fd`（正式包，本地构建） |
| 2.2.2-fork.30 | 2026-12-14 | `950705307` | `35c72719`    | AionUi `572042d19..5a0c9da26`（4 提交；本版新增 `502652d8d` 预览链接改新 tab、`5a0c9da26` BUG-110 台账）+ 版本号提交；AionCore 无新提交（bundle 复用 p192）                                                                                                                                                                                                                                                                                                                        | `d7de1c4b06863a5017884832f36ad262bc55ecc47aa4abf9e6e59ab29d496990`（正式包，本地构建） |
| 2.2.2-fork.31 | 2026-12-14 | `8525c6352` | `1b1473f8`    | AionUi `795ba857d..423e0ec52`（11 提交：BUG-111 多图预览箭头稠密索引修复 + 台账/MT-091、MT-077/089/090 真机通过记录、Agent 文档先行/发布一致性规则）+ 版本号提交；AionCore 无运行时提交（bundle 复用 p192）                                                                                                                                                                                                                                                                        | `b89a9a702cc6a21bf683d9e9c482388b147ee8f5986c05e4c75c770a8804ce03`（正式包，本地构建） |
| 2.2.2-fork.32 | 2026-12-15 | `46bd5f211` | `1b1473f8`    | AionUi `5fa191387..c35a051c0`（5 提交：BUG-112 附件无文字发送禁用+提示修复、websearch 格式化、MT-091 passed/BUG-111 verified、BUG-112 台账/MT-092、BUG-063 诊断档案）+ 版本号提交；AionCore 无运行时提交（bundle 复用 p192）                                                                                                                                                                                                                                                       | `f0c810e67c1da12d900ddab970cd24ea9e4b96f1f82b8683cffe6d4e28c80eee`（正式包，本地构建） |
| 2.2.2-fork.33 | 2026-12-15 | `430942826` | `5b2a7a0c`    | AionUi `46bd5f211..430942826`（105 提交：代码/行为 24 + docs/台账 80 + 版本号/台账提交 1；BUG-064/069(partial 前端)/113/114/123/131/143/144/145(P0+P1 Phase 2/3/前端 C4/CSRF/中项)/149 修复 + docs/台账/MT-104..111）；AionCore `1b1473f8..5b2a7a0c`（25 提交：BUG-019/063/074/115–118/120/124(High+L1)/119(L2+M1)/130/140/141/145(Phase 1+中项)/146/148 + 测试 `4c631f31`）；aionrs 保持 v0.2.18 不升 tag（7 提交不随包）                                                         | `a738c92791d8bda150f9ebd36dc18467ec79fa16c4749aa862353975388e395f`（正式包，本地构建） |
| 2.2.2-fork.34 | 2026-12-15 | `15aa5537c` | `f167daf1`    | AionUi `5ab0182ec..15aa5537c`（23 提交：代码/行为 1（`560d53532` BUG-150 前端）+ docs/台账 21 + 版本号/占位提交 1（`15aa5537c`）；BUG-129/126/127/128/132/134/136/138/139 实施验证与复核、BUG-150 档案/复核、MT-112/113 等）；AionCore `5b2a7a0c..f167daf1`（10 提交：BUG-129/139/136/138/126/127/128/134/132/150 服务端）；aionrs 保持 v0.2.18 不升 tag（7 提交不随包）                                                                                                           | `2c7931265c305a7467ac369b3580a76e84f83b378afa112d82f4bd35cfdda6d4`（正式包，本地构建） |
| 2.2.2-fork.35 | 2026-12-15 | `9bcd22113` | `5d2ba414`    | AionUi `c0b49e637..9bcd22113`（4 提交：代码/行为 1（`b716091f6` BUG-150 提交 B 前端 `?heartbeat=1`）+ docs/台账 2（`3098540b6` 设计、`447158ffb` 复核回写）+ 版本号/占位提交 1（`9bcd22113`））；AionCore `f167daf1..5d2ba414`（1 提交：BUG-150 提交 B 服务端心跳接线）；aionrs 保持 v0.2.18 不升 tag（7 提交不随包）                                                                                                                                                              | `f2c428c2f2a3724933458e7e04a61b643e7e2e12ab2414c4f8a7d733b922fbc7`（正式包，本地构建） |
| 2.2.2-fork.36 | 2026-12-15 | `c80e2e8f7` | `f4d06261`    | AionUi `9218b3cfc..c80e2e8f7`（21 提交：用户可见/代码 3（`8a9840b4e`/`71fe573ef`/`a13b298b1` BUG-150 follow-up 断线提示与 L3 修复）+ docs/台账 17（BUG-145 低项与 WS 周期重验、BUG-119 flake、BUG-150 L9/follow-up、P5-692 清理等）+ 版本号/占位提交 1（`c80e2e8f7`））；AionCore `5d2ba414..f4d06261`（5 提交：BUG-145 低项 `df525366`+WS 周期重验 `f4d06261`、BUG-119/BUG-150 测试 `f0b70c92`/`cf804fa8`/`b783e04f`）；aionrs 保持 v0.2.18 不升 tag（7 提交不随包）              | `d7db76124417f181dd749d449766014099366b0b72673b0f6a516cb3cd2581d1`（正式包，本地构建） |
| 2.2.2-fork.37 | 2026-12-15 | `dd2accfb2` | `fa011884`    | AionUi `cf97f68c9..dd2accfb2`（8 提交：用户可见/代码 1（`0b4a3b4e1` BUG-147 AionUi 专门弹窗）+ docs/台账 6（BUG-121 方案/验证/限制 `34021d0d7`/`0c19ecfc1`/`83c21360e`、BUG-147 方案/验证/小修 `0c6293d6f`/`43ed0f91d`/`d87c12c59`）+ 版本号/占位提交 1（`dd2accfb2`））；AionCore `f4d06261..fa011884`（3 提交：BUG-121 `01b9e812`、BUG-147 `e3a23b37`、BUG-121 L8 注释 `fa011884`）；aionrs 保持 v0.2.18 不升 tag（7 提交不随包）                                                | `651de995e31114d0c71ab658ddb1487c830b2e9bd485614790e03ca5373228e7`（正式包，本地构建） |
| 2.2.2-fork.38 | 2026-12-15 | `d496153cb` | `5ce76daf`    | AionUi `219277eb2..d496153cb`（10 提交：docs/台账 9（BUG-071 `58603bc80`/`380bc8bf2`/`7013e0744`、BUG-023 P1 `6036332de`/`dbdd3b90e`/`81f7adcd0`、BUG-037 Phase 1 `168813e3a`/`2a0672e44`、BUG-070/078/REQ-005 台账对齐 `0a857345b`）+ 版本号/占位提交 1（`d496153cb`））；AionCore `fa011884..5ce76daf`（4 提交：BUG-071 `bd44c911`+follow-up `4ecec9d1`、BUG-023 P1 `d9df90ee`、BUG-037 Phase 1 `5ce76daf`）；aionrs 保持 v0.2.18 不升 tag（7 提交不随包）                       | `192189fa5f1ec2548b6cf6b8e124be1a1bfdc5b5895dee4044ef12130107035a`（正式包，本地构建） |
| 2.2.2-fork.39 | 2026-12-15 | `9f81a30e0` | `638b1adb`    | AionUi `d8f70f37e..9f81a30e0`（7 提交：用户可见/代码 1（`3efd2b9f7` BUG-099 前端 L3/L5/L6）+ docs/台账 5（BUG-099 `535fc290e`/`841b06ddd`/`a2a6eafcb`、REQ-033 `7630510c6`/`5e9ec4810`）+ 版本号/占位提交 1（`9f81a30e0`））；AionCore `5ce76daf..638b1adb`（2 提交：BUG-099 `92ba5450`、REQ-033 `638b1adb`）；aionrs 保持 v0.2.18 不升 tag（7 提交不随包）                                                                                                                        | `134bbb68bffd9e5648b8cf410f534cf57a879b0abeab6820f01d2118d1643f0f`（正式包，本地构建） |
| 2.2.2-fork.40 | 2026-12-15 | `23052384d` | `c33fc8e9`    | AionUi `053faf94a..23052384d`（6 提交：用户可见/代码 1（`40a06964e` REQ-035 Part 1 工具步骤文案多语言）+ docs/台账 4（REQ-034 `59b9a07ea`/`e2e933043`、REQ-035 `1794c3169`/`2019faf1e`）+ 版本号/占位提交 1（`23052384d`））；AionCore `638b1adb..c33fc8e9`（1 提交：REQ-034 `c33fc8e9`，含移除旧 REQ-033 `638b1adb`）；aionrs 保持 v0.2.18 不升 tag（7 提交不随包）                                                                                                               | `6d331b52b36e0a315f61040571d40eb36f465eb8c5d6f82a1889bd73c242d762`（正式包，本地构建） |
| 2.2.2-fork.41 | 2026-12-16 | `9d4f98eed` | `7a88b691`    | AionUi `403bd30b6..9d4f98eed`（10 提交：用户可见/代码 4（`4f5ed027a`/`90a856830` REQ-035 Part 2 阶段 A、`18d551565`/`42527e10c` 阶段 B）+ docs/台账 5（`6ac5696c9` 方案、`1b11d624f` 阶段 A 回写、`0f29447c5` 阶段 B 回写、`09999f754` 一致性修复、`8d2290bcf` REQ-034 真机日志证据回写）+ 版本号/占位提交 1（`9d4f98eed`））；AionCore `c33fc8e9..7a88b691`（2 提交：阶段 A `d7b224c7`、阶段 B `7a88b691`）；aionrs 保持 v0.2.18 不升 tag（7 提交不随包）                         | `50682e9087f7e7785f1ac5c050272790bca883c90feb256440307104bb124928`（正式包，本地构建） |
| 2.2.2-fork.42 | 2026-12-16 | `df60b1a2f` | `f6253bea`    | AionUi `0e6dd2ce2..df60b1a2f`（3 提交：docs/台账 2（`e345102be` 文档先行、`f609929f5` 实施与复核回写）+ 版本号/占位提交 1（`df60b1a2f`），无前端代码改动）；AionCore `7a88b691..f6253bea`（1 提交：REQ-034 方向 A `f6253bea`）；aionrs 保持 v0.2.18 不升 tag（7 提交不随包）                                                                                                                                                                                                       | `0ff2d2c7199d068a6f7817ab7300c0c1b016e2d568ff2eaad6aaa2b84343bc29`（正式包，本地构建） |
| 2.2.2-fork.43 | 2026-12-16 | `fdbd264b2` | `289f25f7`    | AionUi `9fe9b9593..fdbd264b2`（4 提交：用户可见/代码 1（`33398b389` BUG-151 前端）+ docs/台账 2（`94ac78b3d` 文档先行、`e1645d43e` 实施与复核回写）+ 版本号/占位提交 1（`fdbd264b2`，含补 BUGFIXES.md BUG-151 索引行））；AionCore `f6253bea..289f25f7`（1 提交：BUG-151 `289f25f7`）；aionrs 保持 v0.2.18 不升 tag（7 提交不随包）                                                                                                                                                | `a26138801fe3c8542aa8698b1e063fa315e2b6546ff2e295e62167da14074f97`（正式包，本地构建） |
| 2.2.2-fork.44 | 2026-12-16 | `8357af75a` | `4854100c`    | AionUi `30e9e9673..8357af75a`（8 提交：用户可见/代码 2（`44f8a5f3e`/`3e6b4b3c9` BUG-152 前端历史 strip）+ docs/台账 5（`22d97cc78` BUG-152 文档先行、`416c32c17` BUG-152 复核回写、`723b0ed3f` REQ-036 记录、`13c7a405d`/`4bcd58d3a` REQ-037 文档先行与设计修订）+ 版本号/占位提交 1（`8357af75a`））；AionCore `289f25f7..4854100c`（7 提交：BUG-152 `0949149d`/`bde5da95`/`898028f4`/`bb429f5b`/`9bcf893e`/`ab72a5a4`/`4854100c`）；aionrs 保持 v0.2.18 不升 tag（7 提交不随包） | `6de258c2115c1e070e58323194cd4cd635a0f76dd6841f8462fe2a302571ae3a`（正式包，本地构建） |
| 2.2.2-fork.45 | 2026-12-16 | `cd52d9d94` | `177638e7`    | AionUi `466fa5e7e..cd52d9d94`（12 提交：用户可见/代码 5（`b7c881731`/`8052c77cb`/`2de717c76` 阶段 1、`e43cc5c19`/`b8f288c47` 阶段 2）+ docs/台账 6（`3ec4f8565`、`4719d691e`/`51697c780`、`486b5d580`/`d197abb32`、`397cb0d33`）+ 版本号/占位提交 1（`cd52d9d94`））；AionCore `4854100c..177638e7`（6 提交：阶段 1 `16ae3dc8`/`811fa909`/`d4663d12`、权限接线 `b3e9eeb5`、阶段 2 `cb719881`、P5-818 `177638e7`）；aionrs 保持 v0.2.18 不升 tag（7 提交不随包）                    | `5f48233025510135265fe2db5f5b6aec5e81ff1b06077c21e28926fc9dc0bc64`（正式包，本地构建） |
| 2.2.2-fork.46 | 2026-12-17 | `38e6f2b78` | `177638e7`    | AionUi `cd52d9d94..38e6f2b78`（6 提交：用户可见/代码 4（`c66525bf7` BUG-153/154/155、`ea128dc02` i18n zh-TW、`4a32bff4b` CSS 去重、`72f72ef13` BUG-156）+ docs/台账 1（`3931b40b0` fork.45 回填）+ 版本号/占位提交 1）；AionCore 无新提交（与 fork.45 相同 HEAD `177638e7`，仍重编 bundle）；aionrs 保持 v0.2.18 不升 tag（7 提交不随包）                                                                                                                                          | `2cd867a740d17acefc16f9e738b6301a638f4fc7a5dd618a9ca37d554ca2850b`（正式包，本地构建） |
| 2.2.2-fork.47 | 2026-12-17 | `181b3b7d7` | `09ad5a50`    | AionUi `29c7f2537..181b3b7d7`（7 提交：用户可见/代码 3（`7fd70b242` BUG-157、`0392b1cac` BUG-158 前端、`9ea5221dc` BUG-159/160）+ docs/台账 3（`5d887fb52`、`be8a5e51b`、`f985d0d80`）+ 版本号/占位提交 1）；AionCore `177638e7..09ad5a50`（1 提交：BUG-158 后端 `09ad5a50`）；aionrs 保持 v0.2.18 不升 tag（7 提交不随包）                                                                                                                                                        | `3e384b6af1e03bdc65f8b2852176ceef80bf4d6ef51f09fa1a48b56863b54a23`（正式包，本地构建） |
| 2.2.2-fork.48 | 2026-12-17 | `77b8d5a0e` | `09ad5a50`    | AionUi `0835419ff..77b8d5a0e`（5 提交：用户可见/代码 2（`81263c323` P5-843 Turn Ledger v2、`7ed7d4f1f` P5-846 BUG-161）+ docs/台账 2（`99b77d138`、`17fd8ceb2`）+ 版本号/占位提交 1）；AionCore 无新提交（与 fork.47 相同 HEAD `09ad5a50`，复用 p840 bundle）；aionrs 保持 v0.2.18 不升 tag                                                                                                                                                                                        | `57efd0f94e51cbb3b6372a4c5a3833b41e09a20fcd6b290863af73f70566914e`（正式包，本地构建） |
| 2.2.2-fork.49 | 2026-12-17 | `c0170a2bf` | `8d5256b8`    | AionUi `229b36ef5..c0170a2bf`（8 提交：用户可见/代码 1（`216f6be6b` BUG-163 前端）+ docs/台账 6（`e43eb43aa`、`ad1bd9983`、`8240370cd`、`6100baa98`、`4203b7192`、`e8cfffef3`）+ 版本号/占位提交 1）；AionCore `09ad5a50..8d5256b8`（2 提交：BUG-163 后端 `106ff935`、REQ-038 `8d5256b8`）；aionrs 保持 v0.2.18 不升 tag（7 提交不随包）                                                                                                                                           | `a15f41448352783fea8dc435a5d0b14135d78c51a7ada9cc73f1e4278c37dde8`（正式包，本地构建） |
| 2.2.2-fork.50 | 2026-12-17 | `7342b0bc7` | `8d5256b8`    | AionUi `67a82d3ec..7342b0bc7`（2 提交：用户可见/代码 1（`e2c00e5ec` REQ-039 AI 对话折叠）+ 版本号/占位提交 1）；AionCore 无新提交（与 fork.49 相同 HEAD `8d5256b8`，复用 p860 bundle）；aionrs 保持 v0.2.18 不升 tag（7 提交不随包）                                                                                                                                                                                                                                               | `c488e32b464074789338c7f5fe15c3d14580f119fca9dc631865f9bf2118ad20`（正式包，本地构建） |
| 2.2.2-fork.51 | 2026-12-18 | `0bee65bdc` | `8d5256b8`    | AionUi `70340a329..0bee65bdc`（3 提交：用户可见/代码 1（`1a6263f5a` BUG-166）+ docs/台账 1（`3ad6dcc50` BUG-166 登记）+ 版本号/占位提交 1）；AionCore 无新提交（与 fork.50 相同 HEAD `8d5256b8`，复用 p860 bundle）；aionrs 保持 v0.2.18 不升 tag（7 提交不随包）                                                                                                                                                                                                                  | `e1bee2f6f585f9696e03a82bf29e4ee0e3744624f8544c5ac076f2a013914ae1`（正式包，本地构建） |
| 2.2.2-fork.52 | 2026-12-18 | `7e0f9af45` | `5b37cc7a`    | AionUi `40503d94d..7e0f9af45`（5 提交：docs/台账 4（`53a31a0c9`、`8bc770aa7`、`2f27bfce5`、`82c111a26`）+ 版本号/占位提交 1，无前端代码改动）；AionCore `8d5256b8..5b37cc7a`（2 提交：REQ-040 `4423fc1c`、`5b37cc7a`）；aionrs 保持 v0.2.18 不升 tag（7 提交不随包）                                                                                                                                                                                                               | `b6e7e3dc1a845b73012ca610256431f0d40bf97c6123f309f9bede3a8fd0c037`（正式包，本地构建） |
| 2.2.2-fork.53 | 2026-12-18 | `6593df3b0` | `4644c97c`    | AionUi `936d229b2..6593df3b0`（5 提交：代码 1（`c1abfec24` REQ-041 provider 上下文窗口字段（源码+i18n+测试+docs））+ docs/台账 3（`120178ae5` BUG-167 登记、`d0ed83cad` BUG-167 补证 + BUG-168 登记 + BUG-122 复现、`6289da0bb` REQ-041 文档补记）+ 版本号/占位提交 1）；AionCore `5b37cc7a..4644c97c`（1 提交：REQ-041 P5-884 大窗口 75% 硬上限阈值适配）；aionrs 保持 v0.2.18 不升 tag                                                                                           | `6f63e99dfb23ab83efe50561f35917a71ee5498f62d64d856d524a79b29542e9`（正式包，本地构建） |
| 2.2.2-fork.54 | 2026-12-18 | `306adab69` | `b9b86955`    | AionUi `b6f5493c7..306adab69`（4 提交：docs/skill 3（`bd4e8bc2c` fork-release skill + 检查表 + 只读验包脚本、`18201cd08` BUG-169 登记、`8ea1e4b96` BUG-169 回写 fixed）+ 版本号/占位提交 1，无源码改动）；AionCore `4644c97c..b9b86955`（1 提交：BUG-169 aionrs 团队成员上下文重置修复）；aionrs 保持 v0.2.18 不升 tag                                                                                                                                                             | `30aa9b06ce8355c7fffe765c20bc913488af5322036e10a59b0ce048f7fdb6df`（正式包，本地构建） |
| 2.2.2-fork.55 | 2026-12-19 | `7b18a374f` | `b9b86955`    | AionUi `6b56b7baf..7b18a374f`（6 提交：代码 1（`f1d7a62a7` BUG-170 团队标签栏改造（零增宽胶囊/情境菜单/成员面板/滚轮横向））+ docs/台账 4（`ed7029d3d` fork-release 修订、`4ae477ae2` BUG-169 verified、`82553ef42` BUG-170 登记、`0d34c3e26` REQ-041 750k 实测记录）+ 版本号/占位提交 1）；AionCore 无新提交（与 fork.54 相同 HEAD `b9b86955`，复用 p891 bundle）；aionrs 保持 v0.2.18 不升 tag                                                                                   | `44207775d4690966b01b0f5030a8080d9339c3a3ffc628d23c11b8e4600bf3e2`（正式包，本地构建） |
| 2.2.2-fork.56 | 2026-12-19 | `c3c9a0bf7` | `b9b86955`    | AionUi `90ec5a705..c3c9a0bf7`（4 提交：代码 2（`4c4739ad8` BUG-171 自定义主题兼容+全仓硬编码颜色、`20fca4fdd` BUG-167 前端运行中 thinking 详情容错）+ docs/台账 1（`94d804876` BUG-167/168/164 记录回填与 MT-151）+ 版本号/占位提交 1）；AionCore 无新提交（与 fork.55 相同 HEAD `b9b86955`，复用 p891 bundle）；aionrs 保持 v0.2.18 不升 tag（BUG-168 aionrs `1705cde` 未接入，本包不含 BUG-168）                                                                                 | `db976d45951d86818bcd32932e3caa27eae037a0ce7c790bbf99876cd5a2ed4f`（正式包，本地构建） |
| 2.2.2-fork.57 | 2026-12-20 | `e4609623f` | `94e1e957`    | AionUi `358576cc9..e4609623f`（3 提交：docs/台账 2（`3df164bad` BUG-172 登记、`16050f291` BUG-172 回写 fixed + 通知出入修正）+ 版本号/占位提交 1，无源码改动）；AionCore `b9b86955..94e1e957`（1 提交：BUG-172 渠道文件发送修复，2 文件 +221/−4）；aionrs 保持 v0.2.18 不升 tag（BUG-168 未接入，本包不含 BUG-168）                                                                                                                                                                | `d9c3c1ab570ef72d901c12c09b26a56420c1e4f6c3a9eaba8aeeb2433c85e7fc`（正式包，本地构建） |

## 2026-12-20

### 01:02 正式包 2.2.2-fork.57（BUG-172 渠道文件发送修复）

- 基线：代码基线 `16050f291` / 出包提交 `e4609623f`（AionUi，本地，未推送；NSIS 构建时 HEAD `e4609623f`）+ AionCore `94e1e957`（本地，未推送；构建时工作区干净，冻结只读；本版重编 AionCore bundle）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `358576cc9..e4609623f`，3 提交 = docs/台账 2 + 版本号/占位提交 1，无源码改动）：
  - `3df164bad` P5-913：登记 BUG-172 渠道文件发送 OutsideAllowedRoots 并新增 MT-152
  - `16050f291` P5-915：回写 BUG-172 fixed（AionCore `94e1e957`）并修正附件失败通知出入
  - `e4609623f` 版本号/占位提交：根 `package.json` → `2.2.2-fork.57`、CHANGELOG 版本映射占位行与待构建条目、VERSIONING fork.57 占位行、BUG-172/MT-152 口径回写（`2.2.2-fork.57` 起包含/可验，fork.56 及更早仍含），BUG-168 保持未接入（`2.2.2-fork.57` 及更早仍含，待接入 AionCore/后续版本）
- 内容（AionCore `b9b86955..94e1e957`，1 提交）：
  - `94e1e957` P5-914 修复 BUG-172：`fix(channel): allow session-workspace files under data_dir and surface attachment failure counts (BUG-172)`（2 文件 +221/−4：`crates/aionui-app/src/channel_attachment_policy.rs`、`crates/aionui-channel/src/attachment.rs`）
- **BUG-168 不在本包内**：aionrs 修复 `1705cde` 尚未接入 AionCore（`Cargo.lock` 仍钉 tag `v0.2.18`，未 push/未 tag）；本包不含 BUG-168，台账保持「待接入 AionCore/后续版本；`2.2.2-fork.57` 及更早仍含」
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`），不升 tag
- 版本：根 `package.json` → `2.2.2-fork.57`（提交 `e4609623f`）
- AionCore bundle：本版基于干净 HEAD `94e1e957` 重编到 `D:\AionUi\.build\aioncore-bundle-p913\`（保留 `aioncore-bundle-p891`/`p890` 等回滚点未动）：`aioncore.exe` 134,809,088 B（p891 为 134,792,704 B，+16,384 B），sha256 `5cc74191d931b8282316fc0511181066e1a496ea3445c61d56c68c81ddf4db1a`（与 p891 的 `8c118ba3…` 不同）；`--version` 输出 `aioncore 0.2.2`；aionrs rev `9109ee0`（二进制内命中 128 处，p891 为 123 处）；plain cargo（Rust 1.95.0，`RUSTUP_HOME`/`CARGO_HOME=D:\AionUi\.tools\rust`，`CARGO_TARGET_DIR=D:/AionUi/.build/aioncore-target`，`CARGO_NET_OFFLINE=true`，`cargo build --release`，未做 include_dir clean，仅 Rust 源码变更）；WMI PID 40220：cargo `Finished release profile [optimized] target(s) in 1m 54s`（墙钟 2026-12-20 00:54:03.14→00:55:59.19 = 1m56.1s，exit=0，**0 warning**），日志编译 2 个 crate（`aionui-channel`、`aionui-app`，即本次 AionCore diff 涉及的两个 crate 及其下游重链）；`target/release/aioncore.exe` mtime 2026-12-20 00:55:58；`managed-resources` 自 `aioncore-bundle-p891\managed-resources` 复制（未重新下载，`diff -rq` exit 0）；串回归（p913/p891）：5 助手 `frontend-design`=32/32、`hallmark`=247/247、`ux-ui-agent-skills`=419/419、`huashu-design`=519/519、`unslop`=69/69，`sloplint`=64/64、`design_lint.py`=49/49、`ui-ux-pro-max`=71/71、`gb18030`=7/7、`channel-file-send`=4/4；新增 BUG-172 相关串 `channel attachment policy rejected`=1/0、`outside_allowed_roots`=1/0、`invalid_path`=3/2、`sensitive_name`=1/0、`no_workspace`=1/0、`strict_roots`=1/0、`sensitive_path`=1/0；非回归指标差异 `enabled_skills`=61/62、`SKILL.md`=272/273、`9109ee0`=128/123（未逐项归因）
- 安装包：`D:\AionUi\.build\pack-out-p913\AionUi-2.2.2-fork.57-win-x64.exe` 211,796,391 B（fork.56 为 211,804,573 B，-8,182 B）
- sha256：`d9c3c1ab570ef72d901c12c09b26a56420c1e4f6c3a9eaba8aeeb2433c85e7fc`
- 迁移：46 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l` = 46，与 fork.56 相同，本版无新增）
- 包内验证（`scripts/verify-fork-pack.ps1` 实际输出，`-PrevPackOut` 为 `pack-out-p912`，进程内 `& .\scripts\verify-fork-pack.ps1` 调用，`-AionCoreStrings @('channel attachment policy rejected','outside_allowed_roots','invalid_path','sensitive_name')`）：**`Summary: 60 checks, 0 failed, 0 warned` / `RESULT: PASS` / exit=0**（耗时 58.9s）。latest.yml → `version: 2.2.2-fork.57`、sha512 与安装包 SHA512(base64) 一致（`qybDdD9KxNieOP14W/UF98nFZzThG+OPvba+p41i/Ngj2XUDBUvLHMQFNZX6i3RWxtSnk2hnNiYfSdAnG1fu7Q==`）；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.57`、ProductVersion=`2.2.2.0`、FileDescription=`AionUi`；asar 根 `package.json` → `name=AionUi version=2.2.2-fork.57 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `5cc74191d931b8282316fc0511181066e1a496ea3445c61d56c68c81ddf4db1a`、134,809,088 B 与 p913 bundle 一致，`--version` → `aioncore 0.2.2`；app.asar 全部内置串计数（grep -cF 等价按行，新包/fork.56）delta 0：`contextWindow`=174/174、`contextWindowPlaceholder/Tip/Range/ClearUnsupported` 各 40/40、`teammate-fold-toggle`=1、`teammate-fold-body`=2、`teammate-fold-toolbar`=1、`teammate-fold-all`=1、`turn-activity-tail`=2、`turn-activity-truncated-chip`=1、`truncatedTail`=27、`sessionDisplayMode`=146、`toolSteps`=46、`查看步骤`=2、`停止任务`=2、`后台任务`=3、`unsupportedEncoding`=27、`saveUnmappable`=27、`AIONUI_CHANNEL_SEND`=1、`UNSUPPORTED_ENCODING`=1、`ENCODING_UNMAPPABLE`=1；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0；BUG-166 CSS：`MessageList-BpMGkogj.css`（34,079 B，与 fork.56 相同）三规则均含 `box-sizing:border-box`（3/3）；aioncore 串（p913/p912 内 p891）：5 助手 32/247/419/519/69、`sloplint`=64、`design_lint.py`=49、`ui-ux-pro-max`=71、`gb18030`=7、`channel-file-send`=4、`im/v1/files`=1、`prefer this for an idle team member session`=1、`unlikely to be reused soon`=1 全部 delta 0；新增（`-AionCoreStrings`）：`channel attachment policy rejected`=1/0、`outside_allowed_roots`=1/0、`invalid_path`=3/2、`sensitive_name`=1/0；非回归指标 `enabled_skills`=61/62、`SKILL.md`=272/273、`9109ee0`=128/123（info only）；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0
- 构建说明：脱离回合启动（WMI Win32_Process.Create）；AionCore bundle 编译 WMI PID 40220（`%TEMP%\p916\bundle.cmd`，日志 `bundle.log`，编译时 AionUi HEAD `e4609623f` / AionCore HEAD `94e1e957`）；NSIS 打包 WMI PID 42560（`%TEMP%\p916\nsis.cmd`），构建时 AionUi HEAD `e4609623f`（占位提交）；`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p913`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p913`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p916\nsis.log` 含 `Using local aioncore bundle: D:\AionUi\.build\aioncore-bundle-p913` 与 `Build completed!`，`nsis.exit` = `exit=0`，耗时 2026-12-20 00:56:23.47→01:02:07.94 = 5m44.5s；Vite 全量重新编译（577/6/8443 modules transformed，与 fork.56 相同）；Vite `(!)` warning 10 条 + prebuild-install warn 2 条 + DEP0190 1 条（与 fork.56 相同）；无失败/无重试；`update-app.cmd` 第 22 行已指向 `pack-out-p913\win-unpacked`，第 23 行 `pack-out-p912\win-unpacked` 为回退项，第 24 行 `pack-out-p905`，第 25 行 `pack-out-p891`，第 26 行 `pack-out-p890`，第 27 行 `pack-out-p880`，第 28 行 `pack-out-p875`，其后顺延保留（未动 `D:\AionUi\App`）
- 未推送计数：占版本时实测 AionUi `origin/maintain/v2.2.x..HEAD` 306（含占版本提交 `e4609623f`）、AionCore 76；回填提交后 AionUi 307、AionCore 76；aionrs 保持 `v0.2.18`（`9109ee0`）不升 tag

## 2026-12-19

### 17:24 正式包 2.2.2-fork.56（BUG-171 自定义主题兼容 + BUG-167 前端容错；不含 BUG-168）

- 基线：代码基线 `20fca4fdd` / 出包提交 `c3c9a0bf7`（AionUi，本地，未推送；NSIS 构建时 HEAD `c3c9a0bf7`）+ AionCore `b9b86955`（本地，未推送；构建时工作区干净，冻结只读；本版无 Rust 改动，复用 `aioncore-bundle-p891`）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `90ec5a705..c3c9a0bf7`，4 提交 = 代码 2 + docs/台账 1 + 版本号/占位提交 1）：
  - `4c4739ad8` P5-907 BUG-171：新建会话页（guid 首页）及全仓硬编码颜色兼容自定义主题 token（26 文件 +934/−132；含 `customThemeHardcodedColors.test.ts`、`bugs/BUG-171.md` + `BUG-171-scan.md`）
  - `20fca4fdd` P5-911 BUG-167 前端：运行中 thinking 详情行展开容错（running 不请求不失败、转 done 加载、done 404 失败+有上限重试；2 文件 +277/−21）
  - `94d804876` docs/台账：回填 BUG-167/168/164 记录并新增 MT-151
  - `c3c9a0bf7` 版本号/占位提交：根 `package.json` → `2.2.2-fork.56`、CHANGELOG 版本映射占位行与待构建条目、VERSIONING fork.56 占位行、BUG-171/MT-150 与 BUG-167/MT-151 口径回写（`2.2.2-fork.56` 起包含/可验，fork.55 及更早仍含）
- **BUG-168 不在本包内**：aionrs 修复 `1705cde` 尚未接入 AionCore（`Cargo.toml` 仍钉 tag `v0.2.18`，未 push/未 tag）；BUG-167 仅「加载详情失败」前端容错部分随本包修复，其「被禁工具调用」部分仍由 BUG-168 跟踪（待接入/出包，台账保持未出包口径）
- AionCore：本版无 Rust 改动（`b9b86955..HEAD` `git diff --name-only` 为空），复用 `D:\AionUi\.build\aioncore-bundle-p891\`（fork.54 产物，未重编）：`aioncore.exe` 134,792,704 B，sha256 `8c118ba33991423dbb013cb6a603c4f36b4e5e2310f2eb5f7a13b21225e17e6b`，mtime 2026-12-18 17:37:09，`--version` → `aioncore 0.2.2`；与 fork.55 包内 aioncore 一致（bundle 目录未新建/未修改）；`managed-resources` 沿用 p891，未改动
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`），不升 tag
- 版本：根 `package.json` → `2.2.2-fork.56`（提交 `c3c9a0bf7`）
- 安装包：`D:\AionUi\.build\pack-out-p912\AionUi-2.2.2-fork.56-win-x64.exe` 211,804,573 B（fork.55 为 211,795,657 B，+8,916 B）
- sha256：`db976d45951d86818bcd32932e3caa27eae037a0ce7c790bbf99876cd5a2ed4f`
- 迁移：46 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l` = 46，与 fork.55 相同，本版无新增）
- 包内验证（`scripts/verify-fork-pack.ps1` 实际输出，`-PrevPackOut` 为 `pack-out-p905`，进程内 `& .\scripts\verify-fork-pack.ps1` 调用，默认参数）：**`Summary: 56 checks, 0 failed, 0 warned` / `RESULT: PASS` / exit=0**（耗时 49s）。latest.yml → `version: 2.2.2-fork.56`、sha512 与安装包 SHA512(base64) 一致（`kcOasZP2QxTKRopFdtu9VRaet44KaHmb4PTodNQTkcN0WeuzAj6NrEfj/IID3UGSbQtQBo+bGIwbLd41fhvl1Q==`）；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.56`、ProductVersion=`2.2.2.0`、FileDescription=`AionUi`；asar 根 `package.json` → `name=AionUi version=2.2.2-fork.56 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `8c118ba33991423dbb013cb6a603c4f36b4e5e2310f2eb5f7a13b21225e17e6b`、134,792,704 B 与 p891 bundle 一致，`--version` → `aioncore 0.2.2`；app.asar 全部内置串计数（grep -cF 等价按行，新包/fork.55）delta 0：`contextWindow`=174/174、`contextWindowPlaceholder/Tip/Range/ClearUnsupported` 各 40/40、`teammate-fold-toggle`=1、`teammate-fold-body`=2、`teammate-fold-toolbar`=1、`teammate-fold-all`=1、`turn-activity-tail`=2、`turn-activity-truncated-chip`=1、`truncatedTail`=27、`sessionDisplayMode`=146、`toolSteps`=46、`查看步骤`=2、`停止任务`=2、`后台任务`=3、`unsupportedEncoding`=27、`saveUnmappable`=27、`AIONUI_CHANNEL_SEND`=1、`UNSUPPORTED_ENCODING`=1、`ENCODING_UNMAPPABLE`=1；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0；BUG-166 CSS：`MessageList-BpMGkogj.css`（34,079 B，fork.55 为 `MessageList-B1TlNHdX.css` 34,047 B；CSS 名与大小随 BUG-171/167 样式改动变化，属预期）三规则均含 `box-sizing:border-box`（3/3）；aioncore 串（与 fork.55/p891 相同 bundle，全部 delta 0）：5 助手 32/247/419/519/69、`sloplint`=64、`design_lint.py`=49、`ui-ux-pro-max`=71、`gb18030`=7、`channel-file-send`=4、`im/v1/files`=1、`prefer this for an idle team member session`=1、`unlikely to be reused soon`=1；非回归指标 `enabled_skills`=62/62、`SKILL.md`=273/273、`9109ee0`=123/123；旧 REQ-033 0/0；未新增本地化 key，未使用 `-AsarStrings`/`-Strings` 追加断言
- 构建说明：脱离回合启动（WMI Win32_Process.Create）；NSIS 打包 WMI PID 33260（`%TEMP%\p912\nsis.cmd`），构建时 AionUi HEAD `c3c9a0bf7`（占位提交）；`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p891`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p912`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p912\nsis.log` 含 `Using local aioncore bundle: D:\AionUi\.build\aioncore-bundle-p891` 与 `Build completed!`，`nsis.exit` = `exit=0`，耗时 2026-12-19 17:18:56.98→17:24:51.82 = 5m54.8s；Vite 全量重新编译（577/6/8443 modules transformed，与 fork.55 相同）；Vite `(!)` warning 10 条 + prebuild-install warn 2 条 + DEP0190 1 条（与 fork.55 相同）；无失败/无重试；`update-app.cmd` 第 22 行已指向 `pack-out-p912\win-unpacked`，第 23 行 `pack-out-p905\win-unpacked` 为回退项，第 24 行 `pack-out-p891`，第 25 行 `pack-out-p890`，第 26 行 `pack-out-p880`，第 27 行 `pack-out-p875`，其后顺延保留（未动 `D:\AionUi\App`）；本版未重编 AionCore，无 bundle 编译阶段
- 未推送计数：占版本时实测 AionUi `origin/maintain/v2.2.x..HEAD` 302（含占版本提交 `c3c9a0bf7`）、AionCore 75；回填提交后 AionUi 303、AionCore 75；aionrs 保持 `v0.2.18`（`9109ee0`）不升 tag

### 04:08 正式包 2.2.2-fork.55（BUG-170 团队标签栏改造）

- 基线：代码基线 `f1d7a62a7` / 出包提交 `7b18a374f`（AionUi，本地，未推送；NSIS 构建时 HEAD `7b18a374f`）+ AionCore `b9b86955`（本地，未推送；构建时工作区干净，冻结只读；本版无 Rust 改动，复用 `aioncore-bundle-p891`）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `6b56b7baf..7b18a374f`，6 提交 = 代码 1 + docs/台账 4 + 版本号/占位提交 1）：
  - `f1d7a62a7` P5-904 BUG-170 实现：团队成员标签栏改造（零增宽胶囊、情境菜单、创建/管理成员按钮、全部成员/管理面板、滚轮横向；31 文件 +2692/−431；13 locale 新增 `manageMembers`/`panelManage`/`panelDone`/`memberActions`；含测试与 docs）
  - docs/台账（4 提交）：`ed7029d3d` fork-release skill/脚本按 fork.54 首测反馈修订、`4ae477ae2` BUG-169 回写 verified（MT-148 passed）+ P5-896 审计结果、`82553ef42` 登记 BUG-170 + 新增 MT-149、`0d34c3e26` REQ-041 750k 首次实测记录与 MT-147 证据更新
  - `7b18a374f` 版本号/占位提交：根 `package.json` → `2.2.2-fork.55`、CHANGELOG 版本映射占位行与待构建条目、VERSIONING fork.55 占位行、BUG-170 口径回写（`2.2.2-fork.55` 起包含/可验，fork.54 及更早仍含）
- AionCore：本版无 Rust 改动（`b9b86955..HEAD` `git diff --name-only` 为空），复用 `D:\AionUi\.build\aioncore-bundle-p891\`（fork.54 产物，未重编）：`aioncore.exe` 134,792,704 B，sha256 `8c118ba33991423dbb013cb6a603c4f36b4e5e2310f2eb5f7a13b21225e17e6b`，mtime 2026-12-18 17:37:09，`--version` → `aioncore 0.2.2`；与 fork.54 包内 aioncore 完全一致（bundle 目录未新建/未修改）；`managed-resources` 沿用 p891，未改动
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`），不升 tag
- 版本：根 `package.json` → `2.2.2-fork.55`（提交 `7b18a374f`）
- 安装包：`D:\AionUi\.build\pack-out-p905\AionUi-2.2.2-fork.55-win-x64.exe` 211,795,657 B（fork.54 为 211,808,990 B，-13,333 B）
- sha256：`44207775d4690966b01b0f5030a8080d9339c3a3ffc628d23c11b8e4600bf3e2`
- 迁移：46 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l` = 46，与 fork.54 相同，本版无新增）
- 包内验证（`scripts/verify-fork-pack.ps1` 实际输出，`-PrevPackOut` 为 `pack-out-p891`，`-AsarStrings manageMembers,panelManage,panelDone,memberActions`）：首次以 `pwsh -NoProfile -File ... -AsarStrings 'manageMembers','panelManage','panelDone','memberActions'` 调用时，PowerShell 原生参数传递把逗号数组拼成单个带引号字符串，字典字面串未命中：`[FAIL] string present: 'manageMembers','panelManage','panelDone','memberActions' :: count=0` / `Summary: 57 checks, 1 failed, 0 warned` / `RESULT: FAIL`（失败原文照登；非产物缺串）；直接 `grep -aocF` 核实 4 键在 app.asar 中均为 40 处（p891 为 0）；改为进程内数组绑定 `& .\scripts\verify-fork-pack.ps1 ... -AsarStrings @('manageMembers','panelManage','panelDone','memberActions')` 后：**`Summary: 60 checks, 0 failed, 0 warned` / `RESULT: PASS` / exit=0**（耗时 58.1s）。latest.yml → `version: 2.2.2-fork.55`、sha512 与安装包 SHA512(base64) 一致（`o+1lS1hrYedsvqVZ0gc4jnqoDZ4dqz2U7335OcmZf808zlDGWe/nzOlKEyH/OZnprcT4cCyqVRtS4w0BJ4rgfw==`）；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.55`、ProductVersion=`2.2.2.0`、FileDescription=`AionUi`；asar 根 `package.json` → `name=AionUi version=2.2.2-fork.55 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `8c118ba33991423dbb013cb6a603c4f36b4e5e2310f2eb5f7a13b21225e17e6b`、134,792,704 B 与 p891 bundle 一致，`--version` → `aioncore 0.2.2`；app.asar 新增 BUG-170 串（grep -cF 等价按行，新包/fork.54）：`manageMembers`=40/0、`panelManage`=40/0、`panelDone`=40/0、`memberActions`=40/0；回归保持 `contextWindow`=174/174、`contextWindowPlaceholder/Tip/Range/ClearUnsupported` 各 40/40、`teammate-fold-toggle`=1、`teammate-fold-body`=2、`teammate-fold-toolbar`=1、`teammate-fold-all`=1、`turn-activity-tail`=2、`turn-activity-truncated-chip`=1、`truncatedTail`=27、`sessionDisplayMode`=146、`toolSteps`=46、`查看步骤`=2、`停止任务`=2、`后台任务`=3、`unsupportedEncoding`=27、`saveUnmappable`=27、`AIONUI_CHANNEL_SEND`=1、`UNSUPPORTED_ENCODING`=1、`ENCODING_UNMAPPABLE`=1；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0；BUG-166 CSS：`MessageList-B1TlNHdX.css`（34,047 B）三规则均含 `box-sizing:border-box`（3/3）；aioncore 串（与 fork.54/p891 相同 bundle，全部 delta 0）：5 助手 32/247/419/519/69、`sloplint`=64、`design_lint.py`=49、`ui-ux-pro-max`=71、`gb18030`=7、`channel-file-send`=4、`im/v1/files`=1、`prefer this for an idle team member session`=1、`unlikely to be reused soon`=1；非回归指标 `enabled_skills`=62/62、`SKILL.md`=273/273、`9109ee0`=123/123；旧 REQ-033 0/0
- 构建说明：脱离回合启动（WMI Win32_Process.Create）；NSIS 打包 WMI PID 44156（`%TEMP%\p905\nsis.cmd`），构建时 AionUi HEAD `7b18a374f`（占位提交）；`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p891`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p905`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p905\nsis.log` 含 `Using local aioncore bundle: D:\AionUi\.build\aioncore-bundle-p891` 与 `Build completed!`，`nsis.exit` = `exit=0`，耗时 2026-12-19 04:03:19.98→04:08:52.74 = 5m32.8s；Vite 全量重新编译（577/6/8443 modules transformed，fork.54 为 577/6/8437，+6 模块来自 BUG-170 新组件）；Vite `(!)` warning 10 条 + prebuild-install warn 2 条 + DEP0190 1 条（与 fork.54 相同）；无失败/无重试；`update-app.cmd` 第 22 行已指向 `pack-out-p905\win-unpacked`，第 23 行 `pack-out-p891\win-unpacked` 为回退项，第 24 行 `pack-out-p890`，第 25 行 `pack-out-p880`，第 26 行 `pack-out-p875`，其后顺延保留（未动 `D:\AionUi\App`）；本版未重编 AionCore，无 bundle 编译阶段
- 未推送计数：占版本时实测 AionUi `origin/maintain/v2.2.x..HEAD` 297（含占版本提交 `7b18a374f`）、AionCore 75；回填提交后 AionUi 298、AionCore 75；aionrs 保持 `v0.2.18`（`9109ee0`）不升 tag

## 2026-12-18

### 17:43 正式包 2.2.2-fork.54（BUG-169 aionrs 团队成员上下文重置）

- 基线：代码基线 `8ea1e4b96` / 出包提交 `306adab69`（AionUi，本地，未推送；NSIS 构建时 HEAD `306adab69`，AionCore bundle 编译开始时 AionUi HEAD 为 `8ea1e4b96`）+ AionCore `b9b86955`（本地，未推送；构建时工作区干净，冻结只读）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `b6f5493c7..306adab69`，4 提交 = docs/skill 3 + 版本号/占位提交 1，无源码改动）：
  - `bd4e8bc2c` P5-887：新增 fork-release skill（`.claude/skills/fork-release/SKILL.md`、`references/checklist.md`、`scripts/verify-fork-pack.ps1`、AGENTS.md Skills Index、VERSIONING.md 指针）
  - `18201cd08` BUG-169 登记：aionrs 团队成员不支持上下文重置，新增 MT-148
  - `8ea1e4b96` 回写 BUG-169 为 fixed（AionCore `b9b86955`，待真机 MT-148）
  - `306adab69` 版本号/占位提交：根 `package.json` → `2.2.2-fork.54`、CHANGELOG 版本映射占位行与待构建条目、VERSIONING fork.54 占位行
- 内容（AionCore `4644c97c..b9b86955`，1 提交）：
  - `b9b86955` P5-891 修复 BUG-169：`fix(team): support aionrs context reset by clearing persisted session state (BUG-169)`（5 文件 +409/−36：`aionui-app/src/services.rs`、`aionui-conversation/src/service.rs`、`aionui-conversation/src/service_test.rs`、`aionui-team/src/service.rs`、`aionui-team/src/test_utils.rs`）
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`），不升 tag
- 版本：根 `package.json` → `2.2.2-fork.54`（提交 `306adab69`）
- AionCore bundle：本版基于干净 HEAD `b9b86955` 重编到 `D:\AionUi\.build\aioncore-bundle-p891\`（保留 `aioncore-bundle-p890`/`p880` 等回滚点未动）：`aioncore.exe` 134,792,704 B（fork.53/p890 为 134,853,632 B，-60,928 B），sha256 `8c118ba33991423dbb013cb6a603c4f36b4e5e2310f2eb5f7a13b21225e17e6b`（与 p890 的 `34fcf471…` 不同）；`--version` 输出 `aioncore 0.2.2`；aionrs rev `9109ee0`（二进制内命中 123 处，p890 为 129 处）；plain cargo（Rust 1.95.0，`RUSTUP_HOME`/`CARGO_HOME=D:\AionUi\.tools\rust`，`CARGO_TARGET_DIR=D:/AionUi/.build/aioncore-target`，`CARGO_NET_OFFLINE=true`，`cargo build --release`，未做 include_dir clean，仅 Rust 源码变更）；WMI PID 35564：cargo `Finished release profile [optimized] target(s) in 2m 15s`（墙钟 17:34:54.68→17:37:10.31 = 2m15.6s，exit=0，**0 warning**），日志编译 7 个 crate（`aionui-conversation`、`aionui-team`、`aionui-cron`、`aionui-session-message`、`aionui-sidebar`、`aionui-channel`、`aionui-app`；`aionui-ai-agent` 源码未变未重编）；`target/release/aioncore.exe` mtime 2026-12-18 17:37:09；`managed-resources` 自 `aioncore-bundle-p890\managed-resources` 复制（未重新下载，`diff -rq` exit 0）；串回归（p891/p890）：5 助手 `frontend-design`=32/32、`hallmark`=247/247、`ux-ui-agent-skills`=419/419、`huashu-design`=519/519、`unslop`=69/69，`sloplint`=64/64、`design_lint.py`=49/49、`ui-ux-pro-max`=71/71；差异项 `enabled_skills`=62/61、`SKILL.md`=273/272、`9109ee0`=123/129（未逐项归因，属重编后的观测差异）
- 安装包：`D:\AionUi\.build\pack-out-p891\AionUi-2.2.2-fork.54-win-x64.exe` 211,808,990 B（fork.53 为 211,799,097 B，+9,893 B）
- sha256：`30aa9b06ce8355c7fffe765c20bc913488af5322036e10a59b0ce048f7fdb6df`
- 迁移：46 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l` = 46，与 fork.53 相同，本版无新增）
- 包内验证（`scripts/verify-fork-pack.ps1` 实际输出，`-PrevPackOut` 为 `pack-out-p890`）：**`Summary: 56 checks, 0 failed` / `RESULT: PASS` / exit=0**；latest.yml → `version: 2.2.2-fork.54`、sha512 与安装包 SHA512(base64) 一致（`F6enHeFt6+O8JuzEEdBiMtqhL76mJUJUYxPBMl0aKyZ7x6PMzShMIwvXtUV3ZQWHUtRC7kFOOVABteEkcRuk0A==`）；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.54`、ProductVersion=`2.2.2.0`、FileDescription=`AionUi`；asar 根 `package.json` → `name=AionUi version=2.2.2-fork.54 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `8c118ba33991423dbb013cb6a603c4f36b4e5e2310f2eb5f7a13b21225e17e6b`、134,792,704 B 与 p891 bundle 一致，`--version` → `aioncore 0.2.2`；app.asar 关键串（grep -cF 等价按行计数，新包/fork.53 对照）：REQ-041 `contextWindow`=174/174、`contextWindowPlaceholder`/`Tip`/`Range`/`ClearUnsupported` 各 40/40（delta 0）；回归保持 `teammate-fold-toggle`=1、`teammate-fold-body`=2、`teammate-fold-toolbar`=1、`teammate-fold-all`=1、`turn-activity-tail`=2、`turn-activity-truncated-chip`=1、`truncatedTail`=27、`sessionDisplayMode`=146、`toolSteps`=46、`查看步骤`=2、`停止任务`=2、`后台任务`=3、`unsupportedEncoding`=27、`saveUnmappable`=27、`AIONUI_CHANNEL_SEND`=1、`UNSUPPORTED_ENCODING`=1、`ENCODING_UNMAPPABLE`=1；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0；BUG-166 CSS：包内 `out/renderer/assets/MessageList-B1TlNHdX.css`（34,047 B，hash 与 fork.53 相同）`._tfShell_`/`._tfToggle_`/`._tfBody_` 三规则均含 `box-sizing:border-box`（3/3）；前端产物 hash（p891/p890）：CSS 文件名全部相同，JS 文件名变化（`MessageList-DOjmqojX.js` → `MessageList-DhVqoJY1.js`、多个 `index-*.js` 名变化；AionUi 无前端源码改动，未逐项归因）；aioncore.exe 关键串（p891/p890）：5 助手 32/247/419/519/69 全一致，`sloplint`=64/64、`design_lint.py`=49/49、`ui-ux-pro-max`=71/71、`gb18030`=7/7、`channel-file-send`=4/4、`im/v1/files`=1/1、`prefer this for an idle team member session`=1/1、`unlikely to be reused soon`=1/1、`enabled_skills`=62/61、`SKILL.md`=273/272、`9109ee0`=123/129；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0
- 构建说明：脱离回合启动（WMI Win32_Process.Create）；AionCore bundle 编译 WMI PID 35564（`%TEMP%\p893\bundle.cmd`，日志 `bundle.log`，编译时 AionUi HEAD `8ea1e4b96` / AionCore HEAD `b9b86955`）；NSIS 打包 WMI PID 43780（`%TEMP%\p893\nsis.cmd`），构建时 AionUi HEAD `306adab69`（占位提交）；`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p891`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p891`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p893\nsis.log` 含 `Using local aioncore bundle: D:\AionUi\.build\aioncore-bundle-p891` 与 `Build completed!`，`nsis.exit` = `exit=0`，耗时 17:37:32.93→17:43:07.54 = 5m34.6s；Vite 全量重新编译（577/6/8437 modules transformed，与 fork.53 相同）；Vite `(!)` warning 10 条 + prebuild-install warn 2 条 + DEP0190 1 条（与 fork.53 相同）；无失败/无重试；`update-app.cmd` 第 22 行已指向 `pack-out-p891\win-unpacked`，第 23 行 `pack-out-p890\win-unpacked` 为回退项，第 24 行 `pack-out-p880`，第 25 行 `pack-out-p875`，其后顺延保留（未动 `D:\AionUi\App`）
- 未推送计数：占版本时实测 AionUi `origin/maintain/v2.2.x..HEAD` 290（含占版本提交 `306adab69`）、AionCore 75；回填提交后 AionUi 291、AionCore 75；aionrs 保持 `v0.2.18`（`9109ee0`）不升 tag

### 16:58 正式包 2.2.2-fork.53（REQ-041 上下文窗口字段 + aionrs 75% 阈值硬上限）

- 基线：代码基线 `6289da0bb` / 出包提交 `6593df3b0`（AionUi，本地，未推送）+ AionCore `4644c97c`（本地，未推送；构建时工作区干净，冻结只读）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `936d229b2..6593df3b0`，5 提交 = 代码 1 + docs/台账 3 + 版本号/占位提交 1）：
  - `c1abfec24` REQ-041 前端实现：provider 表单新增「上下文窗口（tokens）」字段（`ProviderContextLimitItem.tsx`、`AddPlatformModal.tsx`、`EditModeModal.tsx`、`common/utils/providerContextLimit.ts`、13 locale 5 键、单测 2 文件、docs）
  - docs/台账（3 提交）：`120178ae5` 登记 BUG-167、`d0ed83cad` 补证 BUG-167 + 登记 BUG-168 + BUG-122 复现、`6289da0bb` 补记 REQ-041 AionCore 75% 硬上限阈值策略
  - `6593df3b0` 版本号/占位提交：根 `package.json` → `2.2.2-fork.53`、CHANGELOG 版本映射占位行与待构建条目、VERSIONING fork.53 占位行、docs/fork 口径更新（REQ-041「`2.2.2-fork.53` 起包含；fork.52 及更早不含」；MANUAL-TESTS 新增 MT-147）
- 内容（AionCore `5b37cc7a..4644c97c`，1 提交）：
  - `4644c97c` P5-884 REQ-041 后端：aionrs 大窗口压缩阈值按 75% 硬上限适配（`crates/aionui-ai-agent/src/manager/aionrs/compact_window.rs` 1 文件 +105/−2；`AUTOCOMPACT_HARD_CAP_PERCENT = 75`，`context_limit > 0` 生效；1M→750,000、500k→375,000、200k→150,000、121k→88,000、≤33k→50%；NULL/≤0 不变）
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`），不升 tag；`9109ee0..e0f9ac0` 共 7 提交均不随包
- 版本：根 `package.json` → `2.2.2-fork.53`（提交 `6593df3b0`）
- AionCore bundle：本版基于干净 HEAD `4644c97c` 重编到 `D:\AionUi\.build\aioncore-bundle-p890\`（保留 `aioncore-bundle-p880`/`p875`/`p870` 等回滚点未动）：`aioncore.exe` 134,853,632 B（fork.52/p880 为 134,849,024 B，+4,608 B），sha256 `34fcf471f601ec267e1bf38661c29d5d7835da8dffc47780c341a54eb915ca34`（与 p880 的 `270c917b…` 不同）；`--version` 输出 `aioncore 0.2.2`；aionrs rev `9109ee0`（二进制内命中 129 处，p880 为 132 处）；plain cargo（Rust 1.95.0，`RUSTUP_HOME`/`CARGO_HOME=D:\AionUi\.tools\rust`，`CARGO_TARGET_DIR=D:/AionUi/.build/aioncore-target`，`CARGO_NET_OFFLINE=true`，`cargo build --release`）；WMI PID 48508：cargo `Finished release profile [optimized] target(s) in 2m 41s`（墙钟 16:50:06→16:52:48 = 2m42s，exit=0，**0 warning**），日志编译 9 个 crate（`aionui-ai-agent` 及 7 个下游 crate + `aionui-app` 重链）；`target/release/aioncore.exe` mtime 2026-12-18 16:52:47；`managed-resources` 自 `aioncore-bundle-p880\managed-resources` 复制（未重新下载，`diff -rq` 一致）；新 exe 与 p880 的差异取证为 sha256/大小不同 + `Compiling aionui-ai-agent` 重编；`provider context window is smaller than the compaction summarization budget` 串在 p880/p890 均命中 1 处，`AUTOCOMPACT_HARD_CAP_PERCENT` 两版均 0 处，无法以单一内嵌串区分两版 release 二进制
- 安装包：`D:\AionUi\.build\pack-out-p890\AionUi-2.2.2-fork.53-win-x64.exe` 211,799,097 B（fork.52 为 211,795,994 B，+3,103 B）
- sha256：`6f63e99dfb23ab83efe50561f35917a71ee5498f62d64d856d524a79b29542e9`
- 迁移：46 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l` = 46，与 fork.52 相同，本版无新增）
- 包内验证（实际输出）：latest.yml → `version: 2.2.2-fork.53`、sha512 与安装包 `openssl dgst -sha512` 一致（`2OOIWS/B3bfFhLFyDunwEhiJHZMZmbBCvtu9PTPzdZiEJSDAsPBQ6lXm6GRdQiA3OTKp6JiMv9Nlf4T9yVzkpg==`）；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.53`、ProductVersion=`2.2.2.0`、FileDescription=`AionUi`；asar 根 `package.json` → `name=AionUi version=2.2.2-fork.53 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `34fcf471f601ec267e1bf38661c29d5d7835da8dffc47780c341a54eb915ca34`、134,853,632 B 与 p890 bundle 一致，`--version` → `aioncore 0.2.2`；app.asar 关键串（`grep -aocF` 字面，新包/fork.52 包对照）：REQ-041 `contextWindow`=174/30、`contextWindowPlaceholder`=40/0、`contextWindowTip`=40/0、`contextWindowRange`=40/0、`contextWindowClearUnsupported`=40/0（`ProviderContextLimit`=0/0、`withContextLimit`=0/0，编译产物中未保留该标识符）；回归保持 `teammate-fold-toggle`=1、`teammate-fold-body`=2、`teammate-fold-toolbar`=1、`teammate-fold-all`=1、`teammate-fold`=3、`turn-activity-tail`=2、`turn-activity-truncated-chip`=1、`truncatedTail`=27、`turn-activity-row-toggle`=1、`data-scroll-mode`=1、`conversation.turnActivity`=12、`message.turnActivity`=2、`turn-activities`=3、`sessionDisplayMode`=146、`TurnActivity`=3、`toolSteps`=46、`查看步骤`=2、`停止任务`=2、`后台任务`=3、`unsupportedEncoding`=27、`saveUnmappable`=27、`AIONUI_CHANNEL_SEND`=1、`UNSUPPORTED_ENCODING`=1、`ENCODING_UNMAPPABLE`=1；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0；BUG-166 CSS：包内 `out/renderer/assets/MessageList-B1TlNHdX.css`（34,047 B，hash 与 fork.52 相同）`._tfShell_`/`._tfToggle_`/`._tfBody_` 三规则均含 `box-sizing:border-box`（3/3）；MessageList JS 文件名 `MessageList-BFWR4T71.js` → `MessageList-DOjmqojX.js`（前端构建产物变化符合预期）；aioncore.exe 关键串（与 fork.52 包 p880 对照）：**5 助手** `frontend-design`=32/32、`hallmark`=247/247、`ux-ui-agent-skills`=419/419、`huashu-design`=519/519、`unslop`=69/69；技能/规则标记 `sloplint`=64/64、`design_lint.py`=49/49、`enabled_skills`=61/62、`rules/frontend-design`=5/5、`rules/hallmark`=4/4、`rules/ux-ui-agent-skills`=5/5、`rules/huashu-design`=4/4、`rules/unslop`=4/4、`PROVENANCE.md`=16/16、`frontend-design.zh-CN`=1/1、`huashu-design.zh-CN`=1/1、`SKILL.md`=272/272；回归保持 `ui-ux-pro-max`=71、`google-font-licenses`=11、`194 color palettes`=3、`block_limit`=1、`activity_json_byte_budget`=1、`turn_activities`=4、`turn-activities`=2、`CREATE TABLE IF NOT EXISTS turn_activities`=1、`UNSUPPORTED_ENCODING`=2、`ENCODING_UNMAPPABLE`=2、`gb18030`=7、`AIONUI_CHANNEL_SEND`=5、`channel-file-send`=4、`im/v1/files`=1、`prefer this for an idle team member session`=1、`unlikely to be reused soon`=1、`9109ee0`=129/132；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0
- 构建说明：脱离回合启动（WMI Win32_Process.Create cmd→node，PID 28968，`%TEMP%\p886\nsis.cmd`），`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p890`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p890`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p886\nsis.log` 含 `Using local aioncore bundle: D:\AionUi\.build\aioncore-bundle-p890` 与 `Build completed!`，完成标记 `nsis.exit` = `exit=0`，耗时 16:53:13→16:58:55 = 5m42s；Vite 全量重新编译（577/6/8437 modules transformed，fork.52 为 577/6/8435）；Vite `(!)` warning 10 条 + prebuild-install warn 2 条 + DEP0190 1 条（与 fork.52 相同）；无失败/无重试；`update-app.cmd` 第 22 行已指向 `pack-out-p890\win-unpacked`，第 23 行 `pack-out-p880\win-unpacked` 为回退项，第 24 行 `pack-out-p875`，第 25 行起 `pack-out-p870` 及更早回滚项顺延保留（未动 `D:\AionUi\App`）
- 未推送计数：占版本时实测 AionUi `origin/maintain/v2.2.x..HEAD` 285（含占版本提交 `6593df3b0`）、AionCore 74；回填提交后 AionUi 286、AionCore 74；aionrs 保持 `v0.2.18`（`9109ee0`）不升 tag

### 13:14 正式包 2.2.2-fork.52（REQ-040 五个开源设计助手集成）

- 基线：代码基线 `82c111a26` / 出包提交 `7e0f9af45`（AionUi，本地，未推送）+ AionCore `5b37cc7a`（本地，未推送；构建时工作区干净，冻结只读）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `40503d94d..7e0f9af45`，5 提交 = docs/台账 4 + 版本号/占位提交 1，无前端代码改动）：
  - docs/台账（4 提交）：`53a31a0c9` REQ-040 三助手台账与说明、`8bc770aa7` 首批 AionCore `4423fc1c` 回填、`2f27bfce5` 三技能体积口径修正、`82c111a26` 扩展为五助手并记录不纳入理由
  - `7e0f9af45` 版本号/占位提交：根 `package.json` → `2.2.2-fork.52`、CHANGELOG 版本映射占位行与待构建条目、VERSIONING fork.52 占位行、docs/fork 台账口径更新（REQ-040「`2.2.2-fork.52` 起包含；fork.51 及更早不含」；REQ-040 状态 fixed 待真机 MT-142~146；MANUAL-TESTS 新增 MT-142~146）
- 内容（AionCore `8d5256b8..5b37cc7a`，2 提交）：
  - `4423fc1c` P5-877 REQ-040 首批：集成 `frontend-design` / `hallmark` / `ux-ui-agent-skills` 三个开源设计助手为内置助手（内置技能资产 + `assistants.json` 条目 + 三语规则 + 头像；382 文件 +44,321）
  - `5b37cc7a` P5-877 REQ-040 追加：`huashu-design` / `unslop`（438 文件 +86,483/−2）；五技能合计 792 文件 27,868,707 B
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`），不升 tag；`9109ee0..e0f9ac0` 共 7 提交均不随包
- 版本：根 `package.json` → `2.2.2-fork.52`（提交 `7e0f9af45`）
- AionCore bundle：本版基于干净 HEAD `5b37cc7a` 重编到 `D:\AionUi\.build\aioncore-bundle-p880\`（保留 `aioncore-bundle-p860`/`p850`/`p840` 回滚点未动）：`aioncore.exe` 134,849,024 B（fork.51/p860 为 106,717,184 B，+28,131,840 B），sha256 `270c917b00d6120236e43206a39e56716750975091b56b1d5f2413b970737eeb`（与 fork.51 的 `29ec2fa6…` 不同）；`--version` 输出 `aioncore 0.2.2`；aionrs rev `9109ee0`（二进制内命中 132 处）；plain cargo（Rust 1.95.0，`RUSTUP_HOME`/`CARGO_HOME=D:\AionUi\.tools\rust`，`CARGO_TARGET_DIR=D:/AionUi/.build/aioncore-target`，`CARGO_NET_OFFLINE=true`，`cargo build --release`），**先 `cargo clean -p aionui-extension -p aionui-assistant --release`**（移除 39 文件 / 128.6 MiB，避免 include_dir 新增资产不触发重编）；WMI PID 46580：cargo `Finished release profile [optimized] target(s) in 2m 22s`（墙钟 13:07:20→13:09:42 = 2m22s，exit=0，**0 warning**），日志编译 11 个 crate（含 `aionui-extension`、`aionui-assistant`、`aionui-app` 重链）；`target/release/aioncore.exe` mtime 2026-12-18 13:09:42；`managed-resources` 自 `aioncore-bundle-p860\managed-resources` 复制（未重新下载，`diff -rq` 一致）
- 安装包：`D:\AionUi\.build\pack-out-p880\AionUi-2.2.2-fork.52-win-x64.exe` 211,795,994 B（fork.51 为 194,175,324 B，+17,620,670 B）
- sha256：`b6e7e3dc1a845b73012ca610256431f0d40bf97c6123f309f9bede3a8fd0c037`
- 迁移：46 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l` = 46，与 fork.51 相同，本版无新增）
- 包内验证（实际输出）：latest.yml → `version: 2.2.2-fork.52`、sha512 与安装包 `openssl dgst -sha512` 一致（`RI96vqHuq9ecBAd/xk/fZcHh1W4KBvdIGWDVBd1YZP7hhPuKWekYUCd5ZqsOO5BI7d8VD/Uc2cJko2CEFIdXkA==`）；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.52`、ProductVersion=`2.2.2.0`、FileDescription=`AionUi`；asar 根 `package.json` → `name=AionUi version=2.2.2-fork.52 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `270c917b00d6120236e43206a39e56716750975091b56b1d5f2413b970737eeb`、134,849,024 B 与 p880 bundle 一致，`--version` → `aioncore 0.2.2`；app.asar 关键串（`grep -aocF` 字面）：`teammate-fold-toggle`=1、`teammate-fold-body`=2、`teammate-fold-toolbar`=1、`teammate-fold-all`=1、`teammate-fold`=3、`turn-activity-tail`=2、`turn-activity-truncated-chip`=1、`truncatedTail`=27、`turn-activity-row-toggle`=1、`data-scroll-mode`=1、`conversation.turnActivity`=12、`message.turnActivity`=2、`turn-activities`=3、`sessionDisplayMode`=146、`TurnActivity`=3；回归保持 `toolSteps`=46、`查看步骤`=2、`停止任务`=2、`后台任务`=3、`unsupportedEncoding`=27、`saveUnmappable`=27、`AIONUI_CHANNEL_SEND`=1、`UNSUPPORTED_ENCODING`=1、`ENCODING_UNMAPPABLE`=1；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0；BUG-166 CSS：包内 `out/renderer/assets/MessageList-B1TlNHdX.css`（34,047 B）`._tfShell_`/`._tfToggle_`/`._tfBody_` 三规则均含 `box-sizing:border-box`（3/3，与 fork.51 包相同）；aioncore.exe 关键串（与 fork.51 包对照）：**5 助手** `frontend-design`=32/0、`hallmark`=247/0、`ux-ui-agent-skills`=419/0、`huashu-design`=519/0、`unslop`=69/0；技能/规则标记 `sloplint`=64/0、`design_lint.py`=49/0、`enabled_skills`=62/57、`rules/frontend-design`=5/0、`rules/hallmark`=4/0、`rules/ux-ui-agent-skills`=5/0、`rules/huashu-design`=4/0、`rules/unslop`=4/0、`PROVENANCE.md`=16/2、`frontend-design.zh-CN`=1/0、`huashu-design.zh-CN`=1/0、`SKILL.md`=272/122；回归保持 `ui-ux-pro-max`=71、`google-font-licenses`=11、`194 color palettes`=3、`block_limit`=1、`activity_json_byte_budget`=1、`turn_activities`=4、`turn-activities`=2、`CREATE TABLE IF NOT EXISTS turn_activities`=1、`UNSUPPORTED_ENCODING`=2、`ENCODING_UNMAPPABLE`=2、`gb18030`=7、`AIONUI_CHANNEL_SEND`=5、`channel-file-send`=4、`im/v1/files`=1、`prefer this for an idle team member session`=1、`unlikely to be reused soon`=1、`9109ee0`=132；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0；前端核实：AionUi `packages/desktop/src` 中 5 个新 id 命中 0 文件，内置助手列表来自后端 `GET /api/assistants`；唯一硬编码内置 id 列表 `migrateAssistants.ts:58-82 PRESET_ID_WHITELIST` 仅用于旧 configFile 迁移防冲突（含历史 `ui-ux-pro-max` 等），不影响后端内置助手显示 → 前端无需改代码
- 构建说明：脱离回合启动（WMI Win32_Process.Create cmd→node，PID 42384，`%TEMP%\p878\nsis.cmd`），`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p880`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p880`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p878\nsis.log` 含 `Using local aioncore bundle: D:\AionUi\.build\aioncore-bundle-p880` 与 `Build completed!`，完成标记 `nsis.exit` = `exit=0`，耗时 13:10:13→13:14:50 = 4m37s；Vite 全量重新编译（8435 modules transformed，与 fork.51 相同）；Vite `(!)` warning 10 条 + prebuild-install 2 条 warn + DEP0190 1 条（与 fork.51 记录的 10/2/1 相同）；无失败/无重试；`update-app.cmd` 第 22 行已指向 `pack-out-p880\win-unpacked`，第 23 行保留 `pack-out-p875\win-unpacked` 为回退项，第 24 行 `pack-out-p870`，第 25 行起 `pack-out-p860` 及更早回滚项顺延保留（未动 `D:\AionUi\App`；P5-874 WebUI 预览保持运行未阻碍打包）
- 未推送计数：占版本时实测 AionUi `origin/maintain/v2.2.x..HEAD` 278 / AionCore 73；本次回填提交前实测 AionUi 279（含占版本提交 `7e0f9af45`）、AionCore 73；回填提交后 AionUi 280；aionrs 相对 `v0.2.18` 7 提交未升 tag

### 00:42 正式包 2.2.2-fork.51（BUG-166 折叠条箭头/圆角框修复）

- 基线：代码基线 `1a6263f5a` / 出包提交 `0bee65bdc`（AionUi，本地，未推送）+ AionCore `8d5256b8`（与 fork.50 相同，无新提交；构建时工作区干净，冻结只读；复用 `aioncore-bundle-p860`）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `70340a329..0bee65bdc`，3 提交 = 用户可见/代码 1 + docs/台账 1 + 版本号/占位提交 1）：
  - `1a6263f5a` P5-873 BUG-166：`TeammateFold.module.css` 对 `.tfShell`/`.tfToggle`/`.tfBody` 显式 `box-sizing: border-box`（修复无全局 border-box 重置下 `.tfToggle` `width:100%` + 22px 横向 padding 按 content-box 计算导致箭头溢出圆角边框 11px、行高 54→36px）；同步台账与 `teammateFoldCss.test.ts` 断言（6 文件 +81/−38）
  - docs/台账（1 提交）：`3ad6dcc50` BUG-166 登记（先记录不修）
  - `0bee65bdc` 版本号/占位提交：根 `package.json` → `2.2.2-fork.51`、CHANGELOG 版本映射占位行与待构建条目、VERSIONING fork.51 占位行、docs/fork 台账版本口径更新（BUG-166「`2.2.2-fork.51` 起包含；fork.50 及更早不含」；MT-141 改为 `2.2.2-fork.51` 起可验）
- AionCore 随包口径：无新提交（与 fork.50 相同 HEAD `8d5256b8`），复用既有 `D:\AionUi\.build\aioncore-bundle-p860\aioncore.exe`；核对 `aioncore.exe` 106,717,184 B、sha256 `29ec2fa626e37fe286b8ad52ba9ca44d3d4a051a6da6c49fadd81d404aec9ea5`（与 fork.49/50 相同）、`--version` → `aioncore 0.2.2`；本版未重跑 cargo（HEAD 未变、bundle 复用）；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 与 p860 bundle 一致；`managed-resources` 随 bundle 复用（包内与 bundle 仅差打包排除项 `cache`/`tap-snapshots`/`tools`，与往版相同）
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`），不升 tag；`9109ee0..e0f9ac0` 共 7 提交均不随包
- 版本：根 `package.json` → `2.2.2-fork.51`（提交 `0bee65bdc`）
- 安装包：`D:\AionUi\.build\pack-out-p875\AionUi-2.2.2-fork.51-win-x64.exe` 194,175,324 B（fork.50 为 194,172,045 B，+3,279 B）
- sha256：`e1bee2f6f585f9696e03a82bf29e4ee0e3744624f8544c5ac076f2a013914ae1`
- 迁移：46 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l` = 46，与 fork.50 相同，本版无新增）
- 包内验证（实际输出）：latest.yml → `version: 2.2.2-fork.51`、sha512 与安装包 `openssl dgst -sha512` 一致（`0b/ElfOujmFXM5RgANh6tAlbQ2jYvKFPDZzE+SjLlK3UY1sbbtSAOhDZ8LO9T14VO0nYdfERpO/GveULVrFMnQ==`）；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.51`、ProductVersion=`2.2.2.0`、FileDescription=`AionUi`；asar 根 `package.json` → `name=AionUi version=2.2.2-fork.51 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `29ec2fa626e37fe286b8ad52ba9ca44d3d4a051a6da6c49fadd81d404aec9ea5`、106,717,184 B 与 p860 bundle 一致，`--version` → `aioncore 0.2.2`；app.asar 关键串（`grep -aocF` 字面）：REQ-039 `teammate-fold-toggle`=1、`teammate-fold-body`=2、`teammate-fold-toolbar`=1、`teammate-fold-all`=1、`teammate-fold`=3（fork.50 包对照 1/2/1/1）；既有 `turn-activity-tail`=2、`turn-activity-truncated-chip`=1、`truncatedTail`=27、`turn-activity-row-toggle`=1、`data-scroll-mode`=1、`conversation.turnActivity`=12、`message.turnActivity`=2、`turn-activities`=3、`sessionDisplayMode`=146、`TurnActivity`=3；回归保持 `toolSteps`=46、`查看步骤`=2、`停止任务`=2、`后台任务`=3（REQ-035）、`unsupportedEncoding`=27、`saveUnmappable`=27（BUG-151）、`AIONUI_CHANNEL_SEND`=1（BUG-152）、`UNSUPPORTED_ENCODING`=1、`ENCODING_UNMAPPABLE`=1；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0；**BUG-166 修复串（asar 内 renderer CSS）**：包内 `out/renderer/assets/MessageList-B1TlNHdX.css`（34,047 B）中 `._tfShell_uhy5k_18`、`._tfToggle_uhy5k_48`、`._tfBody_uhy5k_163` 三条规则均含 `box-sizing:border-box`（3/3）；fork.50 包内 `MessageList-CLDue7KP.css`（33,979 B）对应 `_tfShell_gojyn_18`/`_tfToggle_gojyn_47`/`_tfBody_gojyn_158` 均不含 `box-sizing:border-box`（0/3）；renderer `MessageList-DP_8SWhM.js`：`teammate-fold-toggle`=1、`teammate-fold-body`=2、`teammate-fold-toolbar`=1、`teammate-fold-all`=1、`turn-activity-tail`=5（fork.50 `MessageList-D2w33io_.js` 同计数）；aioncore.exe 关键串（与 fork.50 相同）：`ui-ux-pro-max`=71、`google-font-licenses`=11、`design_system.py`=3、`194 color palettes`=3、`block_limit`=1、`activity_json_byte_budget`=1、`turn_activities`=4、`turn-activities`=2、`CREATE TABLE IF NOT EXISTS turn_activities`=1、`UNSUPPORTED_ENCODING`=2、`ENCODING_UNMAPPABLE`=2、`gb18030`=7、`AIONUI_CHANNEL_SEND`=5、`channel-file-send`=4、`im/v1/files`=1、`prefer this for an idle team member session`=1、`unlikely to be reused soon`=1、`9109ee0`=131（aionrs v0.2.18）；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0
- 构建说明：脱离回合启动（WMI Win32_Process.Create cmd→node，PID 8844，`%TEMP%\p875\nsis.cmd`），`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p860`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p875`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p875\nsis.log` 含 `Using local aioncore bundle: D:\AionUi\.build\aioncore-bundle-p860` 与 `Build completed!`，完成标记 `nsis.exit` = `exit=0`，耗时 00:36:36→00:42:09 = 5m33s；Vite 全量重新编译（8435 modules transformed，与 fork.50 相同）；Vite `(!)` warning 10 条 + prebuild-install 2 条 warn + DEP0190 1 条（与 fork.50 记录的 10/2/1 相同）；无失败/无重试；`update-app.cmd` 第 22 行已指向 `pack-out-p875\win-unpacked`，第 23 行保留 `pack-out-p870\win-unpacked` 为回退项，第 24 行 `pack-out-p860`，第 25 行起 `pack-out-p850` 及更早回滚项顺延保留（未动 `D:\AionUi\App`；P5-874 WebUI 预览保持运行未阻碍打包）
- 未推送计数：占版本时实测 AionUi `origin/maintain/v2.2.x..HEAD` 272 / AionCore 71；本次回填提交前实测 AionUi 273（含占版本提交 `0bee65bdc`）、AionCore 71；回填提交后 AionUi 274；aionrs 相对 `v0.2.18` 7 提交未升 tag

## 2026-12-17

### 21:02 正式包 2.2.2-fork.50（REQ-039 AI 对话折叠）

- 基线：代码基线 `e2c00e5ec` / 出包提交 `7342b0bc7`（AionUi，本地，未推送）+ AionCore `8d5256b8`（与 fork.49 相同，无新提交；构建时工作区干净，冻结只读；复用 `aioncore-bundle-p860`）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `67a82d3ec..7342b0bc7`，2 提交 = 用户可见/代码 1 + 版本号/占位提交 1）：
  - `e2c00e5ec` P5-867 REQ-039：team 会话 teammate 消息默认折叠为单行静置摘要条（`teammateFold.ts` 阈值 96 / 块级 Markdown / `team_system` / pending / 附件 / JSON / cron 判定 + 摘要；`TeammateFoldRow.tsx` 整行点击 / Enter / Space / 选区保护 / 焦点保持 / aria / 复制全文，流式不折叠；≥2 可折叠行 `TeammateFoldToolbar.tsx`「展开全部/收起」；`MessageList.tsx` / `MessageText.tsx` 接线；经典 / 活动摘要一致；无新增 i18n key；14 文件 +1622/−48）
  - `7342b0bc7` 版本号/占位提交：根 `package.json` → `2.2.2-fork.50`、CHANGELOG 版本映射占位行与待构建条目、VERSIONING fork.50 占位行、docs/fork 台账版本口径更新（REQ-039「`2.2.2-fork.50` 起包含；fork.49 及更早不含」）
- AionCore 随包口径：无新提交（与 fork.49 相同 HEAD `8d5256b8`），复用既有 `D:\AionUi\.build\aioncore-bundle-p860\aioncore.exe`；核对 `aioncore.exe` 106,717,184 B、sha256 `29ec2fa626e37fe286b8ad52ba9ca44d3d4a051a6da6c49fadd81d404aec9ea5`（与 fork.49 相同）、`--version` → `aioncore 0.2.2`；本版未重跑 cargo（HEAD 未变、bundle 复用）；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 与 p860 bundle 一致；`managed-resources` 随 bundle 复用（包内与 bundle 仅差打包排除项 `cache`/`tap-snapshots`/`tools`，与往版相同）
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`），不升 tag；`9109ee0..e0f9ac0` 共 7 提交均不随包
- 版本：根 `package.json` → `2.2.2-fork.50`（提交 `7342b0bc7`）
- 安装包：`D:\AionUi\.build\pack-out-p870\AionUi-2.2.2-fork.50-win-x64.exe` 194,172,045 B（fork.49 为 194,190,789 B，−18,744 B）
- sha256：`c488e32b464074789338c7f5fe15c3d14580f119fca9dc631865f9bf2118ad20`
- 迁移：46 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l` = 46，与 fork.49 相同，本版无新增）
- 包内验证（实际输出）：latest.yml → `version: 2.2.2-fork.50`、sha512 与安装包 `openssl dgst -sha512` 一致（`DvyDAopIlW/P6dcSmaiU36RKFqZCno+JE3LCv2DYnkYnJK73KuOvwPMWm/4aWjy0cyP7fN7eZ0Wx98kyie6cHQ==`）；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.50`、ProductVersion=`2.2.2.0`、FileDescription=`AionUi`；asar 根 `package.json` → `name=AionUi version=2.2.2-fork.50 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `29ec2fa626e37fe286b8ad52ba9ca44d3d4a051a6da6c49fadd81d404aec9ea5`、106,717,184 B 与 p860 bundle 一致，`--version` → `aioncore 0.2.2`；app.asar 关键串（`grep -aocF` 字面）：REQ-039 新增 `teammate-fold-toggle`=1、`teammate-fold-body`=2、`teammate-fold-toolbar`=1、`teammate-fold-all`=1、`teammate-fold`=3（fork.49 包对照均为 0）；既有 `turn-activity-tail`=2、`turn-activity-truncated-chip`=1、`truncatedTail`=27、`turn-activity-row-toggle`=1、`data-scroll-mode`=1、`conversation.turnActivity`=12、`message.turnActivity`=2、`turn-activities`=3、`sessionDisplayMode`=146、`TurnActivity`=3；回归保持 `toolSteps`=46、`查看步骤`=2、`停止任务`=2、`后台任务`=3（REQ-035）、`unsupportedEncoding`=27、`saveUnmappable`=27（BUG-151）、`AIONUI_CHANNEL_SEND`=1（BUG-152）、`UNSUPPORTED_ENCODING`=1、`ENCODING_UNMAPPABLE`=1；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0；renderer 对比（out/renderer/assets/\*.js 126 个，全量重编后文件名 hash 均变属预期）：p870 `MessageList-D2w33io_.js` 中 `teammate-fold-toggle`=1、`teammate-fold-toolbar`=1、`teammate-fold-all`=1、`teammate-fold-body`=2、`turn-activity-tail`=5；fork.49 `MessageList-C44TIQSh.js` 对应 0/0/0/0、`turn-activity-tail`=5；aioncore.exe 关键串（与 fork.49 相同）：`ui-ux-pro-max`=71、`google-font-licenses`=11、`design_system.py`=3、`194 color palettes`=3、`block_limit`=1、`activity_json_byte_budget`=1、`turn_activities`=4、`turn-activities`=2、`CREATE TABLE IF NOT EXISTS turn_activities`=1、`UNSUPPORTED_ENCODING`=2、`ENCODING_UNMAPPABLE`=2、`gb18030`=7、`AIONUI_CHANNEL_SEND`=5、`channel-file-send`=4、`im/v1/files`=1、`prefer this for an idle team member session`=1、`unlikely to be reused soon`=1、`9109ee0`=131（aionrs v0.2.18）；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0；包内 exe sha256 与 fork.49 包内 exe 相同（同一 p860 文件）
- 构建说明：脱离回合启动（WMI Win32_Process.Create cmd→node，PID 43940，`%TEMP%\p870\nsis.cmd`），`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p860`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p870`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p870\nsis.log` 含 `Using local aioncore bundle: D:\AionUi\.build\aioncore-bundle-p860` 与 `Build completed!`，完成标记 `nsis.exit` = `exit=0`，耗时 20:56:40→21:02:43 = 6m02s；Vite 全量重新编译（8435 modules transformed，fork.49 为 8431）；Vite `(!)` warning 10 条 + prebuild-install 2 条 warn + DEP0190 1 条（与 fork.49 记录的 10/2/1 相同）；无失败/无重试；`update-app.cmd` 第 22 行已指向 `pack-out-p870\win-unpacked`，第 23 行保留 `pack-out-p860\win-unpacked` 为回退项，第 24 行 `pack-out-p850`，第 25 行起 `pack-out-p840` 及更早回滚项顺延保留（未动 `D:\AionUi\App`）
- 未推送计数：占版本时实测 AionUi `origin/maintain/v2.2.x..HEAD` 268 / AionCore 71；本次回填提交前实测 AionUi 269（含占版本提交 `7342b0bc7`）、AionCore 71；回填提交后 AionUi 270；aionrs 相对 `v0.2.18` 7 提交未升 tag

### 19:17 正式包 2.2.2-fork.49（BUG-163 + REQ-038 设计师升级）

- 基线：代码基线 `e8cfffef3` / 出包提交 `c0170a2bf`（AionUi，本地，未推送）+ AionCore `8d5256b8`（本地，未推送；构建时工作区干净，冻结只读）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `229b36ef5..c0170a2bf`，8 提交 = 用户可见/代码 1 + docs/台账 6 + 版本号/占位提交 1）：
  - `216f6be6b` P5-855 BUG-163 前端：活动 `truncated === true` 时同回合未覆盖尾段（thinking/tool 行）归属到截断回合（`turn-activity-tail` 容器、`turn-activity-tail-note` 提示、`turn-activity-truncated-chip` 折叠头 chip，13 locale `conversation.turnActivity.truncatedTail`）
  - docs/台账（6 提交）：`e43eb43aa` BUG-163 台账、`ad1bd9983` 前端提交回填、`8240370cd` BUG-164 台账、`6100baa98` 后端 `106ff935` 与截断常量回填、`4203b7192` REQ-038 台账、`e8cfffef3` REQ-038 后端 `8d5256b8` 与 BUG-163 台账
  - `c0170a2bf` 版本号/占位提交：根 `package.json` → `2.2.2-fork.49`、CHANGELOG 版本映射占位行与待构建条目、VERSIONING fork.49 占位行、docs/fork 台账版本口径更新（BUG-163/REQ-038「`2.2.2-fork.49` 起包含；fork.48 及更早不含」）；修正 `features/turn-activity.md` 单帧快照旧 `≤64 KiB` → `≤256 KiB`（与 `MAX_ACTIVITY_JSON_BYTES = 256 * 1024` 一致）
- 内容（AionCore `09ad5a50..8d5256b8`，2 提交）：
  - `106ff935` P5-854 BUG-163 后端：活动块上限 `MAX_BLOCKS` 200→2000 + 256 KiB 字节护栏（`MAX_ACTIVITY_JSON_BYTES`，超限裁剪明细/步骤并置 `truncated`）+ 触顶 warn 日志（`reason="block_limit"` / `reason="activity_json_byte_budget"`）+ 持久化与测试（3 文件 +562/−29）
  - `8d5256b8` P5-860 REQ-038：内置上游 `ui-ux-pro-max` 技能整包（51 文件 / 3.48 MB）+ `enabled_skills` 启用 + 多语描述与规则精简入口 + Python3 回退提示（60 文件 +65731/−728）
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`），不升 tag；`9109ee0..e0f9ac0` 共 7 提交均不随包
- 版本：根 `package.json` → `2.2.2-fork.49`（提交 `c0170a2bf`）
- AionCore bundle：本版基于干净 HEAD `8d5256b8` 真正重编到 `D:\AionUi\.build\aioncore-bundle-p860\`（保留 `aioncore-bundle-p850`/`p840`/`p828` 回滚点未动）：`aioncore.exe` 106,717,184 B（fork.48/p840 为 103,255,552 B，+3,461,632 B），sha256 `29ec2fa626e37fe286b8ad52ba9ca44d3d4a051a6da6c49fadd81d404aec9ea5`（与 fork.48 的 `3f9b036f…` 不同）；`--version` 输出 `aioncore 0.2.2`；aionrs rev `9109ee0`（二进制内命中 131 处）；plain cargo（Rust 1.95.0，`RUSTUP_HOME`/`CARGO_HOME=D:\AionUi\.tools\rust`，`CARGO_TARGET_DIR=D:/AionUi/.build/aioncore-target`，`CARGO_NET_OFFLINE=true`，`cargo build --release`），第二轮 WMI PID 23752：cargo `Finished release profile [optimized] target(s) in 2m 53s`（墙钟 19:08:51→19:11:45 = 2m54s，exit=0，**0 warning**），日志出现 `Compiling aionui-extension` + 下游 10 crate + `aionui-app` 重链；`target/release/aioncore.exe` mtime 2026-12-17 19:11:45；**首轮构建未取用（如实记录）**：第一轮 WMI PID 48516（19:05:36→19:07:53 = 2m17s，cargo 2m 16s，exit=0，0 warning）产出 exe 103,231,488 B，比 p840 小 24,064 B 且无技能数据串（`google-font-licenses`=0、`validate_data.py`=0、`data-provenance`=0），编译日志无 `Compiling aionui-extension`；根因：技能整包经 `crates/aionui-extension/src/skill_service.rs:23` `include_dir!` 嵌入，8d5256b8 仅新增资产文件、该 crate 源码未变，Cargo 不追踪目录内新增文件而复用旧 rlib（仅 `aionui-assistant` 的 rules/描述更新为 `ui-ux-pro-max`=15、`80 styles`=2）；处置：`cargo clean -p aionui-extension --release`（移除 30 文件/154.6 MiB）后第二轮重编，产物含技能数据串（见包内验证）；`managed-resources` 自 `aioncore-bundle-p840\managed-resources` 复制（未重新下载，`diff -rq` 一致）
- 安装包：`D:\AionUi\.build\pack-out-p860\AionUi-2.2.2-fork.49-win-x64.exe` 194,190,789 B（fork.48 为 193,726,189 B，+464,600 B）
- sha256：`a15f41448352783fea8dc435a5d0b14135d78c51a7ada9cc73f1e4278c37dde8`
- 迁移：46 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l` = 46，与 fork.48 相同，本版无新增）
- 包内验证（实际输出）：latest.yml → `version: 2.2.2-fork.49`、sha512 与安装包 `openssl dgst -sha512` 一致（`hGXnXhG9AepTzmBX3ND+89lRw2tCNoaHQlOITVgr4EwDXNVXr0QkWt6Hyt2CHFCLckBzCsCNKAZgpJ4+RMXy8Q==`）；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.49`、ProductVersion=`2.2.2.0`、FileDescription=`AionUi`；asar 根 `package.json` → `name=AionUi version=2.2.2-fork.49 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `29ec2fa626e37fe286b8ad52ba9ca44d3d4a051a6da6c49fadd81d404aec9ea5`、106,717,184 B 与 p860 bundle 一致，`--version` → `aioncore 0.2.2`；包内 managed-resources 与 bundle 仅差打包排除项 `cache`/`tap-snapshots`/`tools`（与往版相同）；app.asar 关键串（`grep -aocF` 字面）：`turn-activity-tail`=2、`turn-activity-tail-note`=2、`turn-activity-truncated-chip`=1、`truncatedTail`=27、`turn-activity-row-toggle`=1、`turn-activity-panel`=1、`data-scroll-mode`=1、`turn-activity-row`=2、`conversation.turnActivity`=11、`message.turnActivity`=2、`turn-activities`=3、`sessionDisplayMode`=146、`TurnActivity`=3（fork.48 包对照：`turn-activity-tail`=0、`turn-activity-truncated-chip`=0、`truncatedTail`=0、`conversation.turnActivity`=10、`sessionDisplayMode`=146、`message.turnActivity`=2）；回归保持 `toolSteps`=46、`查看步骤`=2、`停止任务`=2、`后台任务`=3（REQ-035）、`unsupportedEncoding`=27、`saveUnmappable`=27（BUG-151）、`AIONUI_CHANNEL_SEND`=1（BUG-152）、`UNSUPPORTED_ENCODING`=1、`ENCODING_UNMAPPABLE`=1；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0；renderer 对比（out/renderer/assets/\*.js 126 个，全量重编后文件名 hash 均变属预期）：p860 `MessageList-C44TIQSh.js` 中 `turn-activity-tail`=5、`turn-activity-truncated-chip`=1、`truncatedTail`=1、`turn-activity-row-toggle`=1；fork.48 `MessageList-BGiucwe6.js` 对应为 0/0/0/1；aioncore.exe 关键串：REQ-038 `ui-ux-pro-max`=71、`design-system`=128、`80 styles`=2、`194 color palettes`=3、`google-font-licenses`=11、`data-provenance`=4、`validate_data.py`=2、`design_system.py`=3、`search.py`=30、`python3`=65（fork.48 exe 对照：`ui-ux-pro-max`=37、`google-font-licenses`=0、`data-provenance`=0、`validate_data.py`=0、`design_system.py`=0、`194 color palettes`=0）；BUG-163：`block_limit`=1、`activity_json_byte_budget`=1（fork.48 exe 均=0）；回归保持 `turn_activities`=4、`turn-activities`=2、`CREATE TABLE IF NOT EXISTS turn_activities`=1（迁移 046 SQL 内嵌）、`UNSUPPORTED_ENCODING`=2、`ENCODING_UNMAPPABLE`=2、`gb18030`=7、`AIONUI_CHANNEL_SEND`=5、`channel-file-send`=4、`im/v1/files`=1、`prefer this for an idle team member session`=1、`unlikely to be reused soon`=1；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0；`9109ee0`=131（aionrs v0.2.18）
- 构建说明：脱离回合启动（WMI Win32_Process.Create cmd→node，PID 16356，`%TEMP%\p863\nsis.cmd`），`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p860`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p860`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p863\nsis.log` 含 `Using local aioncore bundle: D:\AionUi\.build\aioncore-bundle-p860` 与 `Build completed!`，完成标记 `nsis.exit` = `exit=0`，耗时 19:12:11→19:17:27 = 5m16s；Vite 全量重新编译（8431 modules transformed，与 fork.48 相同）；Vite `(!)` warning 10 条 + prebuild-install 2 条 warn + DEP0190 1 条（与 fork.47 记录的 10/2/1 相同；fork.48 构建记录未单列 warning 计数）；无失败/无重试；`update-app.cmd` 第 22 行已指向 `pack-out-p860\win-unpacked`，第 23 行保留 `pack-out-p850\win-unpacked` 为回退项，第 24 行 `pack-out-p840`，第 25 行起 `pack-out-p828` 及更早回滚项顺延保留（未动 `D:\AionUi\App`）
- 未推送计数：占版本时实测 AionUi `origin/maintain/v2.2.x..HEAD` 265 / AionCore 71；本次回填提交前实测 AionUi 266（含占版本提交 `c0170a2bf`）、AionCore 71；回填提交后 AionUi 267；aionrs 相对 `v0.2.18` 7 提交未升 tag

### 17:03 正式包 2.2.2-fork.48（REQ-037 Turn Ledger v2 活动摘要 UI 改版 + BUG-161 设置改回下拉）

- 基线：代码基线 `17fd8ceb2` / 出包提交 `77b8d5a0e`（AionUi，本地，未推送）+ AionCore `09ad5a50`（与 fork.47 相同，无新提交；构建时工作区干净，冻结只读；复用 `aioncore-bundle-p840`）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `0835419ff..77b8d5a0e`，5 提交 = 用户可见/代码 2 + docs/台账 2 + 版本号/占位提交 1）：
  - `81263c323` P5-843 Turn Ledger v2 活动摘要 UI 改版：4 列网格（`24px/minmax/120px/16px`，子行 20px）、根行 36px/子行 32px、连续 1px `--ta-rule` 行线、零行圆角与单一壳层、层级引导线 22→52→80→108 三级起虚线、详情带整行宽 + `::before` 2px 引导线、`@container (max-width:430px)` 元信息换行、逻辑属性 RTL、代码 LTR isolate、reduced-motion；统一 `@icon-park/react` 图标（`tool_group`→`Checklist`、`generic`→`Tool`、头部状态图标/箭头 `Right`/时间/底栏/复制/计划）；工具详情 KV + 查看原文逐字 + 分节复制 + 长内容折叠；13 locale 新增 `copied/showRaw/expandAll/toolGroupDesc`；保留 testid/窗口化/锚定/经典模式零改动
  - `99b77d138` P5-843 文档回填（hash + features/ISSUES/MANUAL-TESTS）
  - `7ed7d4f1f` P5-846 BUG-161：会话展示模式设置由两张卡片改回与其它设置项一致的 `SessionDisplayModeSelect`（Arco `Select` 宽 180px，经典（默认）/活动摘要，保留 `settings.sessionDisplayModeDesc` 与 `chat.sessionDisplayMode` 持久化；kill switch 时 activity 选项 `disabled` + `sessionDisplayModeUnavailable` 说明）；删除 `SessionDisplayModeCards.tsx/.module.css`/测试与 5 个卡片 settings 键及死键 `turnActivity.command`
  - `17fd8ceb2` BUG-161 文档回填
  - `77b8d5a0e` 版本号/占位提交：根 `package.json` → `2.2.2-fork.48`、CHANGELOG/VERSIONING 占位、台账版本口径更新（Turn Ledger v2 + BUG-161「`2.2.2-fork.48` 起包含；fork.47 及更早不含」）
- AionCore 随包口径：无新提交（与 fork.47 相同 HEAD `09ad5a50`），复用既有 `D:\AionUi\.build\aioncore-bundle-p840\aioncore.exe`（103,255,552 B，sha256 `3f9b036fadf8879bee5d1a88ec5d0aa4b989cf67ac928b9ee31c2cbc00638088`，`--version` → `aioncore 0.2.2`），未重编
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`），不升 tag
- 版本：根 `package.json` → `2.2.2-fork.48`（提交 `77b8d5a0e`）
- 安装包：`D:\AionUi\.build\pack-out-p850\AionUi-2.2.2-fork.48-win-x64.exe` 193,726,189 B（fork.47 为 193,713,242 B，+12,947 B）
- sha256：`57efd0f94e51cbb3b6372a4c5a3833b41e09a20fcd6b290863af73f70566914e`
- 迁移：46 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l` = 46，与 fork.47 相同，本版无新增）
- 包内验证（实际输出）：latest.yml → `version: 2.2.2-fork.48`、sha512 `RN5SRfHtNMtPUNfhaSQIvk3AWAhf1Z9TGz4d44JhW2mLVdMp5DakHSGQu2s2RtGetEnXztApL1f5Tl9Ot3vTBw==` 与安装包 `openssl dgst -sha512` 一致；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.48`、ProductVersion=`2.2.2.0`、FileDescription=`AionUi`；asar 根 `package.json` → `name=AionUi version=2.2.2-fork.48 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `3f9b036fadf8879bee5d1a88ec5d0aa4b989cf67ac928b9ee31c2cbc00638088` 与 p840 bundle 一致；app.asar 关键串（`grep -aocF`）：`turn-activity-row-toggle`=1、`turn-activity-panel`=1、`data-scroll-mode`=1、`turn-activity-row`=2、`turn-activity-row-status`=1、`conversation.turnActivity`=10、`message.turnActivity`=2、`turn-activities`=3、`sessionDisplayMode`=146、`turn-activity-tool-copy`=1、`turn-activity-tool-more`=1、`turn-activity-tool-raw`=1、`turn-activity-kv`=1、`session-display-mode-select`=1、`session-display-mode-unavailable`=1、`sessionDisplayModeUnavailable`=40；回归保持 `toolSteps`=46、`查看步骤`=2、`停止任务`=2、`后台任务`=3；已删卡片/死键 `SessionDisplayModeCards`=0、`sessionDisplayModeRecommended`=0、`sessionDisplayModeFooter`=0、`turnActivity.command`=0
- 构建说明：脱离回合启动（WMI Win32_Process.Create cmd→node，PID 13248，`C:\Users\pyzn\AppData\Local\Temp\p850\nsis.cmd`），`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p840`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p850`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p850\nsis.log` 含 `Using local aioncore bundle: D:\AionUi\.build\aioncore-bundle-p840` 与 `✅ Build completed!`；`nsis.exit`=`exit=0`；耗时 `16:57:52 → 17:03:48` = 5m56s；Vite 全量重编 8431 modules（fork.47 8430）
- 更新脚本：`D:\AionUi\update-app.cmd` 第 22 行指向 `D:\AionUi\.build\pack-out-p850\win-unpacked`，第 23 行保留 `pack-out-p840` 回退，后续 p828/p822/p800 等回滚项顺延保留
- 未推送计数：占版本后实测 AionUi `origin/maintain/v2.2.x..HEAD` 257（含占版本提交 `77b8d5a0e`）、AionCore 69；aionrs 相对 `v0.2.18` 7 提交未升 tag

### 09:47 正式包 2.2.2-fork.47（BUG-157/158/159/160）

- 基线：代码基线 `9ea5221dc` / 出包提交 `181b3b7d7`（AionUi，本地，未推送）+ AionCore `09ad5a50`（本地，未推送；构建时工作区干净，冻结只读）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `29c7f2537..181b3b7d7`，7 提交 = 用户可见/代码 3 + docs/台账 3 + 版本号/占位提交 1）：
  - `7fd70b242` P5-830 BUG-157：活动摘要 thinking 行详情按 `id`/`msg_id` 精确匹配 + 块类型兼容，`richTool` 不再同时显示「暂无详情」（`TurnActivityRowDetail.tsx` + 单测，7 文件 +278/−24）
  - `0392b1cac` P5-833 BUG-158 前端：aionrs 默认模型留空（`model: ''`，mapper 保留空串）、`useTeamRunView.applySlotWork` 浅比较、`TeamPage` starting Set / `TeamPermissionContext` value 稳定、`AionrsSendBox` 失败成员不自动 warmup/attach（仅手动重试单次防抖）
  - `9ea5221dc` P5-837 BUG-159/160：团队时间线 `teamTimelineGrouping.normalizeTimelineSenderGroups` 同发送者分组；`TurnActivityHeader.onToggle` 传触发元素 + `TurnActivityView` 调 `captureScrollAnchor` 锚定面板头（15 文件 +551/−26）
  - docs/台账（3 提交）：`5d887fb52` BUG-158 RCA、`be8a5e51b` BUG-157/158 状态与 fork.47 台账、`f985d0d80` BUG-159/160 诊断
  - `181b3b7d7` 版本号/占位提交：根 `package.json` → `2.2.2-fork.47`、CHANGELOG 版本映射占位行与待构建条目、VERSIONING fork.47 占位行、docs/fork 台账版本口径更新（BUG-157~160「fork.47 起包含；fork.46 及更早不含」）
- 内容（AionCore `177638e7..09ad5a50`，1 提交）：
  - `09ad5a50` P5-832 BUG-158 后端：`provisioning.rs` 解析 aionrs 默认模型（空/占位 model 经 `default_provider_model` 解析为 enabled provider 真实模型）并禁止 `provider_id` 回落后端字面量，无可用 provider/model 返回明确 `InvalidRequest`（4 文件 +577/−42）
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`），不升 tag；`9109ee0..e0f9ac0` 共 7 提交均不随包
- 版本：根 `package.json` → `2.2.2-fork.47`（提交 `181b3b7d7`）
- AionCore bundle：本版基于干净 HEAD `09ad5a50` 重编到 `D:\AionUi\.build\aioncore-bundle-p840\`（保留 `aioncore-bundle-p828`/`p822`/`p800` 回滚点未动）：`aioncore.exe` 103,255,552 B（fork.46 为 103,364,096 B，−108,544 B），sha256 `3f9b036fadf8879bee5d1a88ec5d0aa4b989cf67ac928b9ee31c2cbc00638088`（与 fork.46 的 `588e4b7c…` 不同，符合预期）；`--version` 输出 `aioncore 0.2.2`；aionrs rev `9109ee0`（二进制内命中 123 处）；plain cargo（Rust 1.95.0，`RUSTUP_HOME`/`CARGO_HOME=D:\AionUi\.tools\rust`，`CARGO_TARGET_DIR=D:/AionUi/.build/aioncore-target`，`CARGO_NET_OFFLINE=true`，`cargo build --release`），cargo 报告 `Finished release profile [optimized] target(s) in 1m 27s`（墙钟 09:40:16→09:41:43 = 1m28s）、**0 warning**；**实际重新编译并链接**：日志 `Compiling aionui-team`/`Compiling aionui-app`，`target/release/aioncore.exe` mtime 2026-12-17 09:41:43（fork.46 为 2026-12-16 23:20:39）；`managed-resources` 自 `aioncore-bundle-p828\managed-resources` 复制（未重新下载，`diff -rq` 一致）
- 安装包：`D:\AionUi\.build\pack-out-p840\AionUi-2.2.2-fork.47-win-x64.exe` 193,713,242 B（fork.46 为 193,734,546 B，−21,304 B）
- sha256：`3e384b6af1e03bdc65f8b2852176ceef80bf4d6ef51f09fa1a48b56863b54a23`
- 迁移：46 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l` = 46，与 fork.46 相同，本版无新增）
- 包内验证（实际输出）：latest.yml → `version: 2.2.2-fork.47`、sha512 与安装包 `openssl dgst -sha512` 一致（`Vjiw3KXVW5g/JtxC2vZcwgpfg1RUynMtL0Q2pUpEm0TZX9bQaZAkhfV/GBL8kJAyW5TyKScQ21VrlnOGWvPnag==`）；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.47`、ProductVersion=`2.2.2.0`、FileDescription=`AionUi`；asar 根 `package.json` → `name=AionUi version=2.2.2-fork.47 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `3f9b036fadf8879bee5d1a88ec5d0aa4b989cf67ac928b9ee31c2cbc00638088`、103,255,552 B 与 p840 bundle 一致，`--version` → `aioncore 0.2.2`；包内 managed-resources 与 bundle 仅差打包排除项 `cache`/`tap-snapshots`/`tools`（与 fork.44~46 相同）；关键字符串命中（`grep -aocF` 字面）：app.asar 内 `turn-activity-row-toggle`=1、`turn-activity-panel`=1、`data-scroll-mode`=1、`turn-activity-row`=2、`conversation.turnActivity`=8、`message.turnActivity`=2、`turn-activities`=3、`sessionDisplayMode`=119、`TurnActivity`=3（与 fork.46 相同；BUG-157/159/160 为 JS 逻辑改动，压缩后未新增字面串；`captureScrollAnchor`=0、`normalizeTimelineSenderGroups`=0 未字面保留、`beginScrollAnchor`=2）；回归保持 `toolSteps`=46、`查看步骤`=2、`停止任务`=2、`后台任务`=3（REQ-035）、`unsupportedEncoding`=27、`saveUnmappable`=27（BUG-151）、`AIONUI_CHANNEL_SEND`=1（BUG-152）、`UNSUPPORTED_ENCODING`=1、`ENCODING_UNMAPPABLE`=1；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0；renderer 差异（out/renderer/assets/\*.js 126 个，fork.46 亦 126 个，全量重编后文件名 hash 均变属预期）：p840 `MessageList-DsSPUYQC.js` 中 `turn-activity-row-toggle`=1、`data-scroll-mode`=1、`beginScrollAnchor`=2、`turn-activity-row`=10、`conversation.turnActivity`=49（与 fork.46 `MessageList-CpKq9dSD.js` 同计数）；aioncore.exe 内 `turn_activities`=4、`turn-activities`=2、`/api/conversations/{id}/turn-activities`=2、`turnActivity`=1、`message.turnActivity`=1、`CREATE TABLE IF NOT EXISTS turn_activities`=1（迁移 046 SQL 内嵌）；回归保持 `UNSUPPORTED_ENCODING`=2、`ENCODING_UNMAPPABLE`=2、`gb18030`=7、`/api/fs/content/text`=1（BUG-151）、`AIONUI_CHANNEL_SEND`=5、`channel-file-send`=4、`im/v1/files`=1、`im/v1/images`=1（BUG-152）、`phase_index`=6、`phase_title`=6、`background_task`=7、`ToolStepKind`=1（REQ-035）、`prefer this for an idle team member session`=1、`unlikely to be reused soon`=1（REQ-034 方向 A）；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0；`9109ee0`=123（aionrs v0.2.18）；**BUG-158 新 exe 串（与 AionCore `09ad5a50` 绑定）**：`remove and re-add the member so a configured provider model is assigned`=5、`cannot resolve a model for backend 'aionrs'`=4、`cannot resolve a provider for backend 'aionrs' model`=4（fork.46 exe 均为 0）
- 构建说明：脱离回合启动（WMI Win32_Process.Create cmd→node，PID 39448，`%TEMP%\p840\nsis.cmd`），`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p840`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p840`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p840\nsis.log` 含 `Using local aioncore bundle: D:\AionUi\.build\aioncore-bundle-p840` 与 `Build completed!`，完成标记 `nsis.exit` = `exit=0`，耗时 09:42:00→09:47:26 = 5m25s；Vite 全量重新编译（8430 modules transformed，fork.46 为 8428）；Vite `(!)` warning 10 条 + prebuild-install 2 条 warn + DEP0190 1 条（与 fork.46 记录的 10/2/1 相同）；无失败/无重试；`update-app.cmd` 第 22 行已指向 `pack-out-p840\win-unpacked`，第 23 行保留 `pack-out-p828\win-unpacked` 为回退项，第 24 行 `pack-out-p822`，第 25 行起 `pack-out-p800` 及更早回滚项顺延保留（未动 `D:\AionUi\App`）
- 未推送计数：占版本时实测 AionUi `origin/maintain/v2.2.x..HEAD` 250 / AionCore 69；本次回填提交前实测 AionUi 251（含占版本提交 `181b3b7d7`）、AionCore 69；回填提交后 AionUi 252；aionrs 相对 `v0.2.18` 7 提交未升 tag

### 02:06 正式包 2.2.2-fork.46（活动摘要 UI 修复 BUG-153/154/155/156）

- 基线：代码基线 `72f72ef13` / 出包提交 `38e6f2b78`（AionUi，本地，未推送）+ AionCore `177638e7`（与 fork.45 相同，无新提交；构建时工作区干净，冻结只读；本地，未推送）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `cd52d9d94..38e6f2b78`，6 提交 = 用户可见/代码 4 + docs/台账 1 + 版本号/占位提交 1）：
  - `c66525bf7` P5-824：活动摘要表格化重做（BUG-153：行头四列 CSS Grid、`@icon-park/react` 图标、状态徽标/语义色、行分隔/hover/卡片、子块树形连接线与详情 `data-kind`、头部胶囊/chip）、整行点击与键盘可达（BUG-154：可展开行整行头 `role=button`/`tabIndex=0`/`aria-expanded`/`aria-controls`/Enter/Space/选区保护，箭头改非交互 span，不可展开行无假交互）、普通回合自然撑开（BUG-155：移除 `.list`/`.detail`/`.toolDetailContent` 嵌套限高滚动，仅 >200 块窗口化 `data-scroll-mode='windowed'`，展开行 `data-expanded` 覆盖 `content-visibility`）；新增 `conversation.turnActivity.done` 13 locale（31 文件 +1063/−118）
  - `ea128dc02` i18n：清理 zh-TW conversation 重复键噪音并保留 `done`（1 文件 +4/−2）
  - `4a32bff4b` style：去重展开行 `content-visibility` 规则（1 文件 −5）
  - `72f72ef13` P5-826：活动行展开/收起锚定（BUG-156：`useAutoScroll.beginScrollAnchor` 锚定交互态 + 偏移漂移补偿、Row 经 `TurnActivityScrollAnchorContext` 上报、>200 块窗口化内部锚定并同步窗口 `scrollTop`；12 文件 +532/−59）
  - docs/台账（1 提交）：`3931b40b0` fork.45 构建记录回填（CHANGELOG/VERSIONING）
  - `38e6f2b78` 版本号/占位提交：根 `package.json` → `2.2.2-fork.46`、CHANGELOG 版本映射占位行与待构建条目、VERSIONING fork.46 占位行、docs/fork 台账版本口径更新（BUG-153/154/155/156「fork.46 起包含；fork.45 及更早不含」）
- 内容（AionCore）：无新提交（HEAD `177638e7` 与 fork.45 相同）；仍按流程从干净 HEAD 重编 bundle
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`），不升 tag；`9109ee0..e0f9ac0` 共 7 提交均不随包
- 版本：根 `package.json` → `2.2.2-fork.46`（提交 `38e6f2b78`）
- AionCore bundle：本版基于干净 HEAD `177638e7` 重编到 `D:\AionUi\.build\aioncore-bundle-p828\`（保留 `aioncore-bundle-p822`/`p800` 回滚点未动，不复用 p822）：`aioncore.exe` 103,364,096 B，sha256 `588e4b7cffd6773764d63edc319ac8e4303375f101082ffcf1c681b538c6004b`，与 p822 一致（确定性）；`--version` 输出 `aioncore 0.2.2`；aionrs rev `9109ee0`（二进制内命中 132 处）；plain cargo（Rust 1.95.0，`RUSTUP_HOME`/`CARGO_HOME=D:\AionUi\.tools\rust`，`CARGO_TARGET_DIR=D:/AionUi/.build/aioncore-target`，`CARGO_NET_OFFLINE=true`，`cargo build --release`），cargo 报告 Finished in 2.95s（墙钟 02:00:19→02:00:22 = 3s）、**0 warning**；**增量命中未重新链接**：`target/release/aioncore.exe` mtime 仍为 2026-12-16 23:20:39（AionCore HEAD/源码/工具链与 fork.45 完全相同，cargo 判定无需重编，sha256 与 p822 相同）；`managed-resources` 自 `aioncore-bundle-p822\managed-resources` 复制（未重新下载，`diff -rq` 一致）
- 安装包：`D:\AionUi\.build\pack-out-p828\AionUi-2.2.2-fork.46-win-x64.exe` 193,734,546 B（fork.45 为 193,734,232 B，+314 B）
- sha256：`2cd867a740d17acefc16f9e738b6301a638f4fc7a5dd618a9ca37d554ca2850b`
- 迁移：46 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l` = 46，与 fork.45 相同，本版无新增）
- 包内验证（实际输出）：latest.yml → `version: 2.2.2-fork.46`、sha512 与安装包 `openssl dgst -sha512` 一致（`jkmvDSyYH9/Hxp8XiCy0+65zrZzMAcfREVPhFeyr00Y4za3TBO9gn1UfaybJI3yf9OMHah58GzaflSJJ6qiPbw==`）；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.46`、ProductVersion=`2.2.2.0`、FileDescription=`AionUi`；asar 根 `package.json` → `name=AionUi version=2.2.2-fork.46 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `588e4b7cffd6773764d63edc319ac8e4303375f101082ffcf1c681b538c6004b`、103,364,096 B 与 p828 bundle 一致，`--version` → `aioncore 0.2.2`；包内 managed-resources 与 bundle 仅差打包排除项 `cache`/`tap-snapshots`/`tools`（与 fork.44/fork.45 相同）；关键字符串命中（`grep -aocF` 字面）：app.asar 内 `turn-activity-row-toggle`=1、`turn-activity-panel`=1、`data-scroll-mode`=1、`turn-activity-row`=2、`conversation.turnActivity`=8、`message.turnActivity`=2、`turn-activities`=3、`sessionDisplayMode`=119、`TurnActivity`=3；回归保持 `toolSteps`=46、`查看步骤`=2、`停止任务`=2、`后台任务`=3（REQ-035）、`unsupportedEncoding`=27、`saveUnmappable`=27（BUG-151）、`AIONUI_CHANNEL_SEND`=1（BUG-152）、`UNSUPPORTED_ENCODING`=1、`ENCODING_UNMAPPABLE`=1；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0；aioncore.exe 内 `turn_activities`=4、`turn-activities`=2、`/api/conversations/{id}/turn-activities`=2、`turnActivity`=1、`message.turnActivity`=1、`CREATE TABLE IF NOT EXISTS turn_activities`=1（迁移 046 SQL 内嵌；`normalize_stopped_snapshot`=0、`046_turn_activity`=0 符号/文件名字面未保留，与 fork.45 相同）；回归保持 `UNSUPPORTED_ENCODING`=2、`ENCODING_UNMAPPABLE`=2、`gb18030`=7、`/api/fs/content/text`=1（BUG-151）、`AIONUI_CHANNEL_SEND`=5、`channel-file-send`=4、`im/v1/files`=1、`im/v1/images`=1（BUG-152）、`phase_index`=6、`phase_title`=6、`background_task`=7、`ToolStepKind`=1（REQ-035）、`prefer this for an idle team member session`=1、`unlikely to be reused soon`=1（REQ-034 方向 A）；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0；`9109ee0`=132 命中（aionrs v0.2.18）；renderer 差异（asar 内 out/renderer/assets/\*.js 共 127 个，全量重编后文件名 hash 均变）：p828 `MessageList-CpKq9dSD.js` 中 `data-scroll-mode`=1、`beginScrollAnchor`=2、`turn-activity-row`=10、`conversation.turnActivity`=49；p822 `MessageList-6OeLFLt9.js` 对应为 `data-scroll-mode`=0、`beginScrollAnchor`=0、`turn-activity-row`=5、`conversation.turnActivity`=48
- 构建说明：脱离回合启动（WMI Win32_Process.Create cmd→node，PID 54120，`%TEMP%\p828\nsis.cmd`），`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p828`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p828`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p828\nsis.log` 含 `Using local aioncore bundle: D:\AionUi\.build\aioncore-bundle-p828` 与 `Build completed!`，完成标记 `nsis.exit` = `exit=0`，耗时 02:00:43→02:06:17 = 5m33s；Vite 全量重新编译（8428 modules transformed，fork.45 为 8427）；Vite `(!)` warning 10 条 + prebuild-install 2 条 warn + DEP0190 1 条（与 fork.45 记录的 10/2/1 相同）；无失败/无重试；`update-app.cmd` 第 22 行已指向 `pack-out-p828\win-unpacked`，第 23 行保留 `pack-out-p822\win-unpacked` 为回退项（p800 及更早回滚项顺延保留，未动 `D:\AionUi\App`）
- 未推送计数：占版本时实测 AionUi `origin/maintain/v2.2.x..HEAD` 242 / AionCore 68；本次回填提交前实测 AionUi 243（含占版本提交 `38e6f2b78`）、AionCore 68；回填提交后 AionUi 244；aionrs 相对 `v0.2.18` 7 提交未升 tag

## 2026-12-16

### 23:25 正式包 2.2.2-fork.45（REQ-037 Turn Activity 统一活动头与实时分步列表 阶段 1+2）

- 基线：代码基线 `397cb0d33` / 出包提交 `cd52d9d94`（AionUi，本地，未推送）+ AionCore `177638e7`（本地，未推送；构建时工作区干净，冻结只读）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `466fa5e7e..cd52d9d94`，12 提交 = 用户可见/代码 5 + docs/台账 6 + 版本号/占位提交 1）：
  - `b7c881731` REQ-037 阶段 1 前端：`common/chat/turnActivity.ts` DTO/纯函数、`turnActivityClock.ts`、`useTurnActivities.ts`、`TurnActivityHeader/Panel/Row/RowDetail/View`、`MessageList` 双分支、`useSessionDisplayMode.ts`（经典默认/活动摘要，配置持久化）、系统设置入口、13 locale（47 文件 +3850/−17）
  - `8052c77cb` 阶段 1 修复（P5-805）：活动摘要隐藏旧行与完成态展示、kill switch 回退、plan bar 同步等（26 文件 +1087/−75）
  - `2de717c76` 阶段 1 修复（P5-812）：blocked 非终态计时与终态停表（5 文件 +315/−9）
  - `e43cc5c19` REQ-037 阶段 2 前端：历史 API 接入与共享 store/分页/重连单条 GET resync/LRU 20/404 静默、高级块与详情（plan entries 等）、>200 窗口化/>50 content-visibility、13 locale 真实译文（32 文件 +1625/−670）
  - `b8f288c47` 阶段 2 修复（P5-819）：L1 窗口化 clamp/非空窗口、L4 Row memo 稳定回调、L6 >200 块首挂载尾部（4 文件 +191/−20）
  - 文档/台账（6 提交）：`3ec4f8565` REQ-037 改为系统设置双展示模式（经典默认/活动摘要）、`4719d691e`/`51697c780` P5-810 权限接线与阻塞态计时口径、`486b5d580`/`d197abb32` P5-814 阶段 1 复核回写与状态措辞、`397cb0d33` P5-821 阶段 2 复核回写（阶段 1+2 完成、阶段 3 未实施、REQ-037 保持 open）
  - `cd52d9d94` 版本号/占位提交：根 `package.json` → `2.2.2-fork.45`、CHANGELOG 版本映射占位行与待构建条目、VERSIONING fork.45 占位行、docs/fork 台账版本口径更新（REQ-037「fork.45 起包含」；fork.44 及更早不含 REQ-037）
- 内容（AionCore `4854100c..177638e7`，6 提交）：
  - `16ae3dc8` 阶段 1：`aionui-api-types/src/turn_activity.rs` DTO + `aionui-conversation/src/turn_activity.rs` `TurnActivityTracker` 单一折叠器 + `StreamRelay` 旁路与 WS `message.turnActivity` + `feature_flags`（8 文件 +3424/−7）
  - `811fa909` 阶段 1 契约对齐：wire contract 与前端 DTO 对齐（3 文件 +63/−14）
  - `d4663d12` 阶段 1 复核修复（M1/M2/M3/M8/M9/M10）：revision 跨 attempt、节流去重、tail/空文本、256KiB 渐进清理、标题优先级（4 文件 +544/−73）
  - `b3e9eeb5` P5-811 权限/问题决议接线：`PermissionResolved`/`AskResolved` → `AgentStreamEvent` → tracker（Claude 直连/ACP 双 lane/antigravity allow/deny；15 文件 +602/−22）
  - `cb719881` 阶段 2：迁移 `046_turn_activity.sql`（+24）+ `ITurnActivityRepository`/SQLite 实现 + 去抖落库/终态同步 + 启动恢复 + 历史 API 分页/单条/owner 校验 + 全后端 codex/aionrs/ACP/antigravity 映射与高级块（27 文件 +1943/−73）
  - `177638e7` P5-818 修复：B1 `normalize_stopped_snapshot` 恢复快照终态归一化 + L2 codex elicitation 决议关联（11 文件 +844/−88）；P5-820 阶段 2 增量复核通过
  - 复核链：阶段 1 P5-813 通过、阶段 2 P5-817 不通过（B1+L1–L6）→ 修复 → P5-820 增量复核通过
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`；`AionCore/Cargo.toml`、`Cargo.lock` aionrs 引用未变），**不升 tag**；`9109ee0..e0f9ac0` 共 7 提交均不随包
- 版本：根 `package.json` → `2.2.2-fork.45`（提交 `cd52d9d94`）
- AionCore bundle：本版基于干净 HEAD `177638e7` 重编到 `D:\AionUi\.build\aioncore-bundle-p822\`（保留 `aioncore-bundle-p800`/`p777` 回滚点未动，不复用 p800）：`aioncore.exe` 103,364,096 B，sha256 `588e4b7cffd6773764d63edc319ac8e4303375f101082ffcf1c681b538c6004b`；`--version` 输出 `aioncore 0.2.2`；aionrs rev `9109ee0`（二进制内命中）；plain cargo（Rust 1.95.0，`RUSTUP_HOME`/`CARGO_HOME=D:\AionUi\.tools\rust`，`CARGO_TARGET_DIR=D:/AionUi/.build/aioncore-target`，`cargo build --release`），cargo 报告 2m45s（墙钟 23:17:54→23:20:40 = 2m46s）、**0 warning**（fork.44 记录 0 warning，耗时 3m51s→2m45s）；离线依赖 `encoding_rs 0.8.35` 等保持；`managed-resources` 从 p800 复制（未重新下载，`diff -rq` 与 p800 一致）
- 安装包：`D:\AionUi\.build\pack-out-p822\AionUi-2.2.2-fork.45-win-x64.exe` 193,734,232 B（fork.44 为 193,513,137 B，+221,095 B）
- sha256：`5f48233025510135265fe2db5f5b6aec5e81ff1b06077c21e28926fc9dc0bc64`
- 迁移：46 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l` = 46）；本版新增 `046_turn_activity.sql`（+24，`CREATE TABLE turn_activities` + 索引，REQ-037 阶段 2，`git diff --stat 4854100c..177638e7 -- crates/aionui-db/migrations/` 证实）
- 包内验证（实际输出）：latest.yml → `version: 2.2.2-fork.45`、sha512 与安装包 `openssl dgst -sha512` 一致（`aHOYA4gwlTg+rEIG0L97Fvm8DXFNNO7vk2NMWNn75QtYHJ4qNo31OVx5/RJTiC49sbfD56jIyokG6KGC+NvynA==`）；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.45`、ProductVersion=`2.2.2.0`、FileDescription=`AionUi`；asar 根 `package.json` → `name=AionUi version=2.2.2-fork.45 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `588e4b7cffd6773764d63edc319ac8e4303375f101082ffcf1c681b538c6004b`、103,364,096 B 与 p822 bundle 一致，`--version` → `aioncore 0.2.2`；包内 managed-resources 与 bundle 仅差打包排除项 `cache`/`tap-snapshots`/`tools`（与 fork.44 包排除项相同）；关键字符串命中（`grep -aocF` 字面）：app.asar 内 REQ-037 新增 `message.turnActivity`=2、`turn-activities`=3、`sessionDisplayMode`=119、`conversation.turnActivity`=8、`TurnActivity`=3；回归保持 `toolSteps`=46、`查看步骤`=2、`停止任务`=2、`后台任务`=3（REQ-035）、`unsupportedEncoding`=27、`saveUnmappable`=27（BUG-151）、`AIONUI_CHANNEL_SEND`=1（BUG-152；`stripChannelSend`=0 压缩未字面保留）、`UNSUPPORTED_ENCODING`=1、`ENCODING_UNMAPPABLE`=1；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0；aioncore.exe 内 `turn_activities`=4、`turn-activities`=2、`/api/conversations/{id}/turn-activities`=2、`turnActivity`=1、`message.turnActivity`=1、`CREATE TABLE IF NOT EXISTS turn_activities`=1（迁移 046 SQL 内嵌；`normalize_stopped_snapshot`=0 符号未字面保留、`046_turn_activity`=0 文件名字面未保留）；回归保持 `UNSUPPORTED_ENCODING`=2、`ENCODING_UNMAPPABLE`=2、`gb18030`=7、`/api/fs/content/text`=1（BUG-151）、`AIONUI_CHANNEL_SEND`=5、`channel-file-send`=4、`im/v1/files`=1、`im/v1/images`=1（BUG-152）、`phase_index`=6、`phase_title`=6、`background_task`=7、`ToolStepKind`=1（REQ-035）、`prefer this for an idle team member session`=1、`unlikely to be reused soon`=1（REQ-034 方向 A）；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0；`9109ee0` 命中（aionrs v0.2.18）
- 构建说明：脱离回合启动（WMI Win32_Process.Create cmd→node，PID 33844，`%TEMP%\p822\nsis.cmd`），`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p822`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p822`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p822\nsis.log` 含 `Using local aioncore bundle: D:\AionUi\.build\aioncore-bundle-p822` 与 `Build completed!`，完成标记 `nsis.exit` = `exit=0`，耗时 23:21:00→23:25:33 = 4m33s；Vite 因源码 hash 变化重新编译（8427 modules transformed，fork.44 为 8417）；Vite `(!)` warning 10 条 + prebuild-install 2 条 warn + DEP0190 1 条（与 fork.44 记录的 10/2/1 相同）；无失败/无重试；`update-app.cmd` 第 22 行已指向 `pack-out-p822\win-unpacked`，第 23 行保留 `pack-out-p800\win-unpacked` 为回退项（p777/p766 及更早回滚项保留，未动 `D:\AionUi\App`）
- 未推送计数（占版本时实测 AionUi 236 / AionCore 68；本次回填提交前实测）：AionUi `origin/maintain/v2.2.x..HEAD` 237（本次回填提交后 238）、AionCore `origin/maintain/v2.2.x..HEAD` 68、aionrs 相对 `v0.2.18` 7 提交未升 tag

### 20:04 正式包 2.2.2-fork.44（BUG-152 飞书渠道文件发送与协议防泄漏）

- 基线：代码基线 `4bcd58d3a` / 出包提交 `8357af75a`（AionUi，本地，未推送）+ AionCore `4854100c`（本地，未推送；构建时工作区干净，冻结只读）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `30e9e9673..8357af75a`，8 提交 = 用户可见/代码 2 + docs/台账 5 + 版本号/占位提交 1）：
  - `44f8a5f3e` BUG-152 前端历史防泄漏：新增 `channelSendParser.ts` 纯解析器，`MessageText.tsx`/`getLastAssistantText.ts`/`turnCopy.ts` 剥离旧历史/复制中的 `AIONUI_CHANNEL_SEND` 块（8 文件 +158/−1）
  - `3e6b4b3c9` BUG-152 L6：strip 仅作用于 assistant 消息，避免误伤用户输入（3 文件 +46/−4）
  - 文档/台账（5 提交）：`22d97cc78` BUG-152 文档先行与 MT-127、`416c32c17` BUG-152 实施与 P5-783→P5-795 复核回写（fixed 待真机）、`723b0ed3f` REQ-036 团队技能按需分配（open 记录）、`13c7a405d` REQ-037 Turn Activity 文档先行与 MT-128、`4bcd58d3a` REQ-037 按 P5-798 抓帧结论修订（REQ-037 未实施，fork.44 不含功能，保持 open）
  - `8357af75a` 版本号/占位提交：根 `package.json` → `2.2.2-fork.44`、CHANGELOG 版本映射占位行与待构建条目、VERSIONING fork.44 占位行、docs/fork 台账版本口径更新（BUG-152「fork.44 起包含，待 MT-127 真机」保持 fixed 待真机；REQ-037 保持 open 并注明 fork.44 不含未实施；REQ-036 保持 open）
- 内容（AionCore `289f25f7..4854100c`，7 提交）：
  - `0949149d` `aionui-common` 新增 `channel_send.rs`：`[AIONUI_CHANNEL_SEND]` 流式过滤器与解析器（2 文件 +651）
  - `bde5da95` `aionui-channel`：Lark 文件/图片上传发送（`attachment.rs`、`lark/api.rs` 调 `/open-apis/im/v1/files` 与 `/images`）、渠道能力接口、错误类型；11 文件 +1376/−10
  - `898028f4` `aionui-conversation`：stream/persistence 剥离协议块并在 delivery 携带附件；2 文件 +350/−62
  - `bb429f5b` `aionui-channel`：relay 过滤 `AIONUI_CHANNEL_SEND` 并按序投递附件；4 文件 +1020/−238
  - `9bcf893e` `aionui-app`：渠道附件路径策略（`channel_attachment_policy.rs`）+ 注入内置 `channel-file-send` 技能并删除旧 `weixin-file-send/SKILL.md`；7 文件 +1151/−80
  - `ab72a5a4` B1/L1–L5 修复：UNC/设备路径在 IO 前拒绝并处理复核项；9 文件 +503/−28
  - `4854100c` L4：生产 skill backfill 接线到 `ensure_frozen_skill`；2 文件 +84/−87
  - 复核：P5-783 不通过（B1+L1–L6）→ P5-784/P5-785 修复 → P5-783→P5-795 复核通过无阻断（低项 5 条）
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`；`AionCore/Cargo.toml`、`Cargo.lock` 未变），**不升 tag**；`9109ee0..e0f9ac0` 共 7 提交均不随包
- 版本：根 `package.json` → `2.2.2-fork.44`（提交 `8357af75a`）
- AionCore bundle：本版基于干净 HEAD `4854100c` 重编到 `D:\AionUi\.build\aioncore-bundle-p800\`（保留 `aioncore-bundle-p777`/`p766` 回滚点未动，不复用 p777）：`aioncore.exe` 102,634,496 B，sha256 `ad8c8fc8ab60ba50aee18a7818523802d02638296a00d477c62783f8e2020bf1`；`--version` 输出 `aioncore 0.2.2`；aionrs rev `9109ee0`（二进制内命中）；plain cargo（Rust 1.95.0，`RUSTUP_HOME`/`CARGO_HOME=D:\AionUi\.tools\rust`，`CARGO_TARGET_DIR=D:/AionUi/.build/aioncore-target`，`cargo build --release`），cargo 报告 3m51s（墙钟 19:54:36→19:58:29 = 3m53s）、**0 warning**（fork.43 记录 0 warning，耗时 2m26s→3m51s）；`encoding_rs 0.8.35` 等离线依赖保持（`Cargo.lock` 未变）；`managed-resources` 从 p777 复制（未重新下载，`diff -rq` 与 p777 一致）
- 安装包：`D:\AionUi\.build\pack-out-p800\AionUi-2.2.2-fork.44-win-x64.exe` 193,513,137 B（fork.43 为 193,448,271 B，+64,866 B）
- sha256：`6de258c2115c1e070e58323194cd4cd635a0f76dd6841f8462fe2a302571ae3a`
- 迁移：45 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l`），本包无新增迁移（`git diff --stat 289f25f7..4854100c -- crates/aionui-db/migrations/` 为空）
- 包内验证（实际输出）：latest.yml → `version: 2.2.2-fork.44`、sha512 与安装包 `openssl dgst -sha512` 一致（`IwRcGG/nJGLvnwjyclhcd82uoE9CcIBNB188EcbDnqRYsZFJetrFXbKlmGsSNw+nv3gjZx+6WQnpBnLO2Gl+Vw==`）；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.44`、ProductVersion=`2.2.2.0`、FileDescription=`AionUi`；asar 根 `package.json` → `name=AionUi version=2.2.2-fork.44 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `ad8c8fc8ab60ba50aee18a7818523802d02638296a00d477c62783f8e2020bf1`、102,634,496 B 与 p800 bundle 一致，`--version` → `aioncore 0.2.2`；包内 managed-resources 与 bundle 仅差打包排除项 `cache`/`tap-snapshots`/`tools`（与 fork.43 包排除项相同）；关键字符串命中（`grep -aocF` 字面）：aioncore.exe 内 `/api/fs/content/text`=1（BUG-151 保持）、`im/v1/files`=1、`im/v1/images`=1、`open-apis`=1（飞书上传路径；`/open-apis/im/v1/files` 整串=0，因 base `https://open.feishu.cn/open-apis` 与路径 `/im/v1/files` 为两段字面拼接，源码 `lark/api.rs:299,339`）、`AIONUI_CHANNEL_SEND`=5、`channel-file-send`=4、`weixin-file-send`=0（旧技能已删）、`UNSUPPORTED_ENCODING`=2、`ENCODING_UNMAPPABLE`=2；REQ-034 方向 A 保持 `prefer this for an idle team member session`=1、`unlikely to be reused soon`=1；REQ-035 保持 `phase_index`=4、`phase_title`=4、`background_task`=6、`ToolStepKind`=2；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0；`9109ee0` 命中（aionrs v0.2.18）；app.asar 内 `AIONUI_CHANNEL_SEND`=1（`stripChannelSend`=0 压缩未字面保留，`hasChannelSend`=0）、`toolSteps`=43、`查看步骤`=2、`unsupportedEncoding`=27、`saveUnmappable`=27、`停止任务`=2、`后台任务`=2、`setLeaderWarmingUp`=40、`failedOsVersion`=27、`realtime.connectionState`=4
- 构建说明：脱离回合启动（WMI Win32_Process.Create cmd→node，PID 44868，`%TEMP%\p800\nsis.cmd`），`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p800`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p800`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p800\nsis.log` 含 `Using local aioncore bundle: D:\AionUi\.build\aioncore-bundle-p800` 与 `Build completed!`，完成标记 `nsis.exit` = `exit=0`，耗时 19:58:54→20:04:34 = 5m40s；Vite 因源码 hash 变化重新编译（8417 modules transformed，fork.43 为 8416）；Vite `(!)` warning 10 条 + prebuild-install 2 条 warn + DEP0190 1 条（与 fork.43 记录的 10/2/1 相同）；无失败/无重试；`update-app.cmd` 第 22 行已指向 `pack-out-p800\win-unpacked`，第 23 行保留 `pack-out-p777\win-unpacked` 为回退项（p766/p760 及更早回滚项保留，未动 `D:\AionUi\App`）；另：`pack-out-p800` 原存 2026-12-09 旧 fork.5 产物，已重命名为 `pack-out-p800-fork5-20261209` 保留（未删除）
- 未推送计数（占版本时实测 AionUi 223 / AionCore 62；本次回填提交前实测）：AionUi `origin/maintain/v2.2.x..HEAD` 224（本次回填提交后 225）、AionCore `origin/maintain/v2.2.x..HEAD` 62、aionrs 相对 `v0.2.18` 7 提交未升 tag

### 04:05 正式包 2.2.2-fork.43（BUG-151 文本编码识别预览与原编码保存）

- 基线：代码基线 `e1645d43e` / 出包提交 `fdbd264b2`（AionUi，本地，未推送）+ AionCore `289f25f7`（本地，未推送；构建时工作区干净，冻结只读）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `9fe9b9593..fdbd264b2`，4 提交 = 用户可见/代码 1 + docs/台账 2 + 版本号/占位提交 1）：
  - `33398b389` BUG-151 前端（fixed 待真机 MT-126；P5-775 复核通过无阻断）：`previewPayload.ts` 新增 `readTextPreview` 传编码、`PreviewContext.tsx` 读取/保存携带 `encoding`/`bom`、`previewError.ts` 错误映射（422 `UNSUPPORTED_ENCODING`/`ENCODING_UNMAPPABLE`）、编码徽标（`previewToolbarUtils.ts`/`PreviewToolbar.tsx`/`PreviewPanel.tsx`）、13 locale `preview.json` 3 键 + `i18n-keys.d.ts`、`ipcBridge.ts`/`chatFile.ts` 类型与多测试（33 文件 +768/−48）
  - 文档/台账（2 提交）：`94ac78b3d` 文档先行 BUG-151 与 MT-126（ISSUES/FEATURES/BUGFIXES 索引补齐/BUG-151.md）、`e1645d43e` 实施与 P5-775 复核回写（fixed 待真机）
  - `fdbd264b2` 版本号/占位提交：根 `package.json` → `2.2.2-fork.43`、CHANGELOG 版本映射占位行与待构建条目、VERSIONING fork.43 占位行、docs/fork 台账版本口径更新（BUG-151「fork.43 起包含，待 MT-126 真机」，保持 fixed 待真机；补齐 BUGFIXES.md 缺失的 BUG-151 索引行）
- 内容（AionCore `f6253bea..289f25f7`，1 提交）：
  - `289f25f7` BUG-151 后端（fixed 待真机 MT-126；P5-775 复核通过无阻断，低项 5 条）：`aionui-api-types` 编码类型、`aionui-file` `text_codec.rs` 编码检测（UTF-8 含/无 BOM、GBK/GB18030、UTF-16LE/BE BOM；无法识别/二进制 422 `UNSUPPORTED_ENCODING`）、新增 `POST /api/fs/content/text`、`PUT /api/fs/content` 可选 `encoding`/`bom` 原编码写回（不可映射字符 422 `ENCODING_UNMAPPABLE` 不落盘）、旧 `/api/fs/content` 非 UTF-8 返回 422、`aionui-office` 适配、`Cargo.toml`/`Cargo.lock` 增 `encoding_rs 0.8.35` 直接依赖（离线已锁）；13 文件 +1341/−16
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`；`AionCore/Cargo.toml`、`Cargo.lock` 未变），**不升 tag**；`9109ee0..e0f9ac0` 共 7 提交均不随包
- 版本：根 `package.json` → `2.2.2-fork.43`（提交 `fdbd264b2`）
- AionCore bundle：本版基于干净 HEAD `289f25f7` 重编到 `D:\AionUi\.build\aioncore-bundle-p777\`（保留 `aioncore-bundle-p766`/`p760` 回滚点未动，不复用 p766）：`aioncore.exe` 102,158,848 B，sha256 `0f67e23fbc478dca7f11fe6f866e0a44c94a7e0048800b933a96c36cea20f207`；`--version` 输出 `aioncore 0.2.2`；aionrs rev `9109ee0`（二进制内命中）；plain cargo（Rust 1.95.0，`RUSTUP_HOME`/`CARGO_HOME=D:\AionUi\.tools\rust`，`CARGO_TARGET_DIR=D:/AionUi/.build/aioncore-target`，`cargo build --release`），cargo 报告 2m26s（墙钟 03:58:17→04:00:44 = 2m27s）、**0 warning**（fork.42 记录 0 warning，耗时 2m51s→2m26s）；`encoding_rs 0.8.35` 离线直接依赖已锁（`Cargo.lock` 已在提交内）；`managed-resources` 从 p766 复制（未重新下载，`diff -rq` 与 p766 一致）
- 安装包：`D:\AionUi\.build\pack-out-p777\AionUi-2.2.2-fork.43-win-x64.exe` 193,448,271 B（fork.42 为 193,421,719 B，+26,552 B）
- sha256：`a26138801fe3c8542aa8698b1e063fa315e2b6546ff2e295e62167da14074f97`
- 迁移：45 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l`），本包无新增迁移（`git diff --stat f6253bea..289f25f7 -- crates/aionui-db/migrations/` 为空）
- 包内验证（实际输出）：latest.yml → `version: 2.2.2-fork.43`、sha512 与安装包 `openssl dgst -sha512` 一致（`RaXsm3Niv8p53A/Ey9XdVacMifrqmdlqDltOCNNeQ2ee71ki1kF3qjyoy5dixyPJL/pCbs4uZoStyuyetrsM7Q==`）；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.43`、ProductVersion=`2.2.2.0`、FileDescription=`AionUi`；asar 根 `package.json` → `name=AionUi version=2.2.2-fork.43 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `0f67e23fbc478dca7f11fe6f866e0a44c94a7e0048800b933a96c36cea20f207`、102,158,848 B 与 p777 bundle 一致，`--version` → `aioncore 0.2.2`；包内 managed-resources 与 bundle 仅差打包排除项 `cache`/`tap-snapshots`/`tools`（与 fork.42 包排除项相同）；关键字符串命中（`grep -aocF` 字面）：aioncore.exe 内 `/api/fs/content/text`=1、`UNSUPPORTED_ENCODING`=2、`ENCODING_UNMAPPABLE`=2、`gb18030`=7、`gbk`=8、`utf-16le`=6、`utf-16be`=6、`unsupported text encoding`=2（BUG-151）；REQ-034 方向 A 保持 `prefer this for an idle team member session`=1、`unlikely to be reused soon`=1、`only if you are in the middle of an active task`=1；REQ-035 保持 `phase_index`=4、`phase_title`=4、`background_task`=6、`ToolStepKind`=2；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0；`9109ee0` 命中（aionrs v0.2.18）；app.asar 内 `unsupportedEncoding`=27、`saveUnmappable`=27、`badgeHint`=27、`不支持的文件编码`=2（BUG-151 13 locale）；既有 `toolSteps`=43、`查看步骤`=2、`停止任务`=2、`后台任务`=2、`setLeaderWarmingUp`=40、`failedOsVersion`=27、`realtime.connectionState`=4
- 构建说明：脱离回合启动（WMI Win32_Process.Create cmd→node，PID 22808，`%TEMP%\p777\nsis.cmd`），`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p777`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p777`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p777\nsis.log` 含 `Using local aioncore bundle: D:\AionUi\.build\aioncore-bundle-p777` 与 `Build completed!`，完成标记 `nsis.exit` = `exit=0`，耗时 04:00:58→04:05:24 = 4m26s；Vite 因源码 hash 变化重新编译（8416 modules transformed，fork.42 为 8416）；Vite `(!)` warning 10 条 + prebuild-install 2 条 warn + DEP0190 1 条（与 fork.42 记录的 10/2/1 相同）；无失败/无重试；`update-app.cmd` 第 22 行已指向 `pack-out-p777\win-unpacked`，第 23 行保留 `pack-out-p766\win-unpacked` 为回退项（p760/p743 及更早回滚项保留，未动 `D:\AionUi\App`）
- 未推送计数（占版本时实测 AionUi 214 / AionCore 55；本次回填提交前实测）：AionUi `origin/maintain/v2.2.x..HEAD` 215（本次回填提交后 216）、AionCore `origin/maintain/v2.2.x..HEAD` 55、aionrs 相对 `v0.2.18` 7 提交未升 tag

### 02:25 正式包 2.2.2-fork.42（REQ-034 方向 A：咨询 prompt 空闲/收尾优先 CLEAR）

- 基线：代码基线 `f609929f5` / 出包提交 `df60b1a2f`（AionUi，本地，未推送）+ AionCore `f6253bea`（本地，未推送；构建时工作区干净，冻结只读）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `0e6dd2ce2..df60b1a2f`，3 提交 = docs/台账 2 + 版本号/占位提交 1；无前端代码改动）：
  - 文档/台账（2 提交）：`e345102be` 文档先行 REQ-034 方向 A 咨询 prompt 空闲/收尾优先 CLEAR（ISSUES/FEATURES/features §9/MT-123 补充步骤 10）、`f609929f5` 实施与 P5-764 复核回写（partial；含修复 FEATURES 表格 oxfmt 误改）
  - `df60b1a2f` 版本号/占位提交：根 `package.json` → `2.2.2-fork.42`、CHANGELOG 版本映射占位行与待构建条目、VERSIONING fork.42 占位行、docs/fork 台账版本口径更新（REQ-034 方向 A「fork.42 起包含，待 MT-123 步骤 10 真机」；REQ-035 保持 fork.41 起包含，待 MT-125）
- 内容（AionCore `7a88b691..f6253bea`，1 提交）：
  - `f6253bea` REQ-034 方向 A（partial；P5-763 实施、P5-764 独立复核通过无阻断；待 MT-123 步骤 10 真机）：`crates/aionui-ai-agent/src/compact_policy.rs` 1 文件 +40/−2，`consult_prompt(percent, offer_clear=true)` 新 prompt 改为空闲/收尾优先 CLEAR（`[CLEAR_NOW]` 在前、`unlikely to be reused soon`、`prefer this for an idle team member session`；`[COMPACT_NOW]` 仅 active task/soon 继续；`NO_COMPACT` 兜底）；`offer_clear=false` 仍逐字节返回 legacy `COMPACT_CONSULT_PROMPT`；标记解析/阈值/不可见回合/CLEAR 执行/日志关键字不变；单测 RED `0 passed; 1 failed`→GREEN，P5-764 复核通过无阻断
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`；`AionCore/Cargo.toml`、`Cargo.lock` 未变），**不升 tag**；`9109ee0..e0f9ac0` 共 7 提交均不随包
- 版本：根 `package.json` → `2.2.2-fork.42`（提交 `df60b1a2f`）
- AionCore bundle：本版基于干净 HEAD `f6253bea` 重编到 `D:\AionUi\.build\aioncore-bundle-p766\`（保留 `aioncore-bundle-p760`/`p743` 回滚点未动，不复用 p760）：`aioncore.exe` 102,018,560 B，sha256 `1b1c53c551f13cd4130529f4c91f6bb0d4c4ced6190be515583d1b436b7aa147`；`--version` 输出 `aioncore 0.2.2`；aionrs rev `9109ee0`（二进制内命中）；plain cargo（Rust 1.95.0，`RUSTUP_HOME`/`CARGO_HOME=D:\AionUi\.tools\rust`，`CARGO_TARGET_DIR=D:/AionUi/.build/aioncore-target`，`cargo build --release`），cargo 报告 2m51s（墙钟 02:16:19→02:19:11 = 2m52s）、**0 warning**（fork.41 记录 0 warning，耗时 3m39s→2m51s）；`managed-resources` 从 p760 复制（未重新下载，`diff -rq` 与 p760 一致）
- 安装包：`D:\AionUi\.build\pack-out-p766\AionUi-2.2.2-fork.42-win-x64.exe` 193,421,719 B（fork.41 为 193,422,011 B，−292 B）
- sha256：`0ff2d2c7199d068a6f7817ab7300c0c1b016e2d568ff2eaad6aaa2b84343bc29`
- 迁移：45 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l`），本包无新增迁移（`git diff --stat 7a88b691..f6253bea -- crates/aionui-db/migrations/` 为空）
- 包内验证（实际输出）：latest.yml → `version: 2.2.2-fork.42`、sha512 与安装包 `openssl dgst -sha512` 一致（`uk10xGpk9s5KB4Bs9sVqvtvFHQF6s81YcVseOkcA4PNTKTVZrI3NM5/dGKSy8bkFzwN/lF1HsYKs9DErem5KQA==`）；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.42`、ProductVersion=`2.2.2.0`、FileDescription=`AionUi`；asar 根 `package.json` → `name=AionUi version=2.2.2-fork.42 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `1b1c53c551f13cd4130529f4c91f6bb0d4c4ced6190be515583d1b436b7aa147`、102,018,560 B 与 p766 bundle 一致，`--version` → `aioncore 0.2.2`；包内 managed-resources 与 bundle 仅差打包排除项 `cache`/`tap-snapshots`/`tools`（与 fork.41 包排除项相同）；关键字符串命中（`grep -aocF` 字面）：aioncore.exe 内新 prompt 特征 `prefer this for an idle team member session`=1、`unlikely to be reused soon`=1、`only if you are in the middle of an active task`=1（REQ-034 方向 A）；旧 team prompt 特征 `the task is still in progress or this context is still useful`=0、`has no reuse value`=0、`if the task is finished or this context has no reuse value`=0；REQ-035 保持 `phase_index`=4、`phase_title`=4、`background_task`=6、`ToolStepKind`=2；旧 REQ-033 `ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0；`compact consult: model chose clear`=1、`Aionrs context usage latched`=1、`9109ee0` 命中（aionrs v0.2.18）；app.asar 保持 `toolSteps`=43、`workflow`=185、`bgTask`=27、`stopTask`=27、`查看步骤`=2、`停止任务`=2、`后台任务`=2、`setLeaderWarmingUp`=40、`failedOsVersion`=27、`realtime.connectionState`=4
- 构建说明：脱离回合启动（WMI Win32_Process.Create cmd→node，PID 5440，`%TEMP%\p766\nsis.cmd`），`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p766`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p766`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p766\nsis.log` 含 `Using local aioncore bundle: D:\AionUi\.build\aioncore-bundle-p766` 与 `Build completed!`，完成标记 `nsis.exit` = `exit=0`，耗时 02:19:28→02:25:29 = 6m01s；Vite 因源码 hash 变化重新编译（8416 modules transformed，fork.41 为 8416）；Vite `(!)` warning 10 条 + prebuild-install 2 条 warn + DEP0190 1 条（与 fork.41 记录的 10/2/1 相同）；无失败/无重试；`update-app.cmd` 第 22 行已指向 `pack-out-p766\win-unpacked`，第 23 行保留 `pack-out-p760\win-unpacked` 为回退项（p743/p733 及更早回滚项保留，未动 `D:\AionUi\App`）
- 未推送计数（占版本时实测 AionUi 209 / AionCore 54；本次回填提交前实测）：AionUi `origin/maintain/v2.2.x..HEAD` 210（本次回填提交后 211）、AionCore `origin/maintain/v2.2.x..HEAD` 54、aionrs 相对 `v0.2.18` 7 提交未升 tag

### 00:06 正式包 2.2.2-fork.41（REQ-035 Part 2 阶段 A+B 工具步骤标签与 workflow progress 结构化多语言）

- 基线：代码基线 `09999f754` / 出包提交 `9d4f98eed`（AionUi，本地，未推送）+ AionCore `7a88b691`（本地，未推送；构建时工作区干净，冻结只读）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `403bd30b6..9d4f98eed`，10 提交 = 用户可见/代码 4 + docs/台账 5 + 版本号/占位提交 1）：
  - `4f5ed027a` REQ-035 Part 2 阶段 A：`toolStepText.ts` 纯 formatter + `normalizeToolCall`/`chatLib` + `MessageToolCall`/`MessageToolGroupSummary` + 13 locale `conversation.toolSteps.label.*` 整句模板 + `i18n-keys.d.ts`（22 文件 +1178/−45）
  - `90a856830` 阶段 A 修复：对齐后端契约（`stop_task` 读 `task_id`、`detail_source=description` 裸文本、空 detail 回退 legacy、monitor 归一 run、en-US 对齐 legacy_name 等；16 文件 +167/−47）；P5-751 独立复核通过
  - `18d551565` REQ-035 Part 2 阶段 B：前端按结构化 `progress` 渲染 workflow/background 卡与 tool_group（`toolStepText.ts` 新增 `formatToolProgress`/`formatToolGroupEntryProgress`、`chatLib`/`normalizeToolCall` 透传、三组件 `formatted ?? legacy`、13 locale `workflow.*` 14 键；23 文件 +940/−26）
  - `42527e10c` 阶段 B 补正：roster agent 按 `phase_index` 分组（unmatched 追加最后；4 文件 +303/−16）；P5-757 复核通过无阻断（低项 4 条）
  - 文档/台账（5 提交）：REQ-035 Part 2 文档先行与 MT-125（`6ac5696c9`）、阶段 A 回写（`1b11d624f`）、REQ-034/MT-123 fork.40 真机日志证据回写（`8d2290bcf`，partial）、阶段 B 回写（`0f29447c5`）、REQ-035 主表行阶段 B 已实施口径统一（`09999f754`）
  - `9d4f98eed` 版本号/占位提交：根 `package.json` → `2.2.2-fork.41`、CHANGELOG 版本映射占位行与待构建条目、VERSIONING fork.41 占位行、docs/fork 台账版本口径更新（REQ-035 Part 2 阶段 A+B「fork.41 起包含，待 MT-125 真机」）
- 内容（AionCore `c33fc8e9..7a88b691`，2 提交）：
  - `d7b224c7` REQ-035 Part 2 阶段 A：`ToolCallEventData.label`（`ToolStepLabel`/`ToolStepKind` 16 kind：run/read/edit/write/search/glob/fetch/skill/list_files/agent/task_create/task_update/stop_task/message/monitor/raw；legacy name 逐字节不变）+ `claude.rs`/`codex_conn.rs` 产出 + 事件/背景流/落库透传；22 文件 +1265/−60
  - `7a88b691` REQ-035 Part 2 阶段 B：`ToolProgress`（`background_task`/`workflow`，无 null）+ `WorkflowAgentProgress.phase_index/phase_title` + `ToolGroupEntryProgress` 9 扁平字段 + `ToolCallEventData.progress`/`ToolGroupEntry.progress`，`workflow_progress.rs` 单一数据源双出 legacy+progress；15 文件 +1172/−17
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`；`AionCore/Cargo.toml`、`Cargo.lock` 未变），**不升 tag**；`9109ee0..e0f9ac0` 共 7 提交均不随包
- 版本：根 `package.json` → `2.2.2-fork.41`（提交 `9d4f98eed`）
- AionCore bundle：本版基于干净 HEAD `7a88b691` 重编到 `D:\AionUi\.build\aioncore-bundle-p760\`（保留 `aioncore-bundle-p743`/`p733` 回滚点未动，不复用 p743）：`aioncore.exe` 102,018,560 B，sha256 `72529f216ce2d4d7af4156b0355b4b68797720b51add067bb743f9114e0fc590`；`--version` 输出 `aioncore 0.2.2`；aionrs rev `9109ee0`（二进制内命中）；plain cargo（Rust 1.95.0，`RUSTUP_HOME`/`CARGO_HOME=D:\AionUi\.tools\rust`，`CARGO_TARGET_DIR=D:/AionUi/.build/aioncore-target`，`cargo build --release`），cargo 报告 3m39s（墙钟 23:55:58→23:59:38 = 3m40s）、**0 warning**（fork.40 记录 0 warning，耗时 2m52s→3m39s）；`managed-resources` 从 p743 复制（未重新下载，`diff -rq` 与 p743 一致）
- 安装包：`D:\AionUi\.build\pack-out-p760\AionUi-2.2.2-fork.41-win-x64.exe` 193,422,011 B（fork.40 为 193,419,897 B，+2,114 B）
- sha256：`50682e9087f7e7785f1ac5c050272790bca883c90feb256440307104bb124928`
- 迁移：45 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l`），本包无新增迁移（`git diff --stat c33fc8e9..7a88b691 -- crates/aionui-db/migrations/` 为空）
- 包内验证（实际输出）：latest.yml → `version: 2.2.2-fork.41`、sha512 与安装包 `openssl dgst -sha512` 一致（`bVoyE5GGTL7BNbfoe6pzAjVp+VwlEpUiSaquU9dLTxTRRbwNsdm+ypaWWsdXhi5jbAl1usmFfr03atJ3q40jpQ==`）；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.41`、ProductVersion=`2.2.2.0`、FileDescription=`AionUi`；asar 根 `package.json` → `name=AionUi version=2.2.2-fork.41 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `72529f216ce2d4d7af4156b0355b4b68797720b51add067bb743f9114e0fc590`、102,018,560 B 与 p760 bundle 一致，`--version` → `aioncore 0.2.2`；包内 managed-resources 与 bundle 仅差打包排除项 `cache`/`tap-snapshots`/`tools`（与 fork.40 包排除项相同）；关键字符串命中（`grep -aocF` 字面）：app.asar 内 `toolSteps`=43、`toolSteps.label`=1、`workflow`=185、`bgTask`=27、`stopTask`=27、`查看步骤`=2、`停止任务`=2、`后台任务`=2、`个智能体`=2（REQ-035 Part 2 阶段 A+B）；`setLeaderWarmingUp`=40、`failedOsVersion`=27、`realtime.connectionState`=4（既有）；aioncore.exe 内 `phase_index`=4、`phase_title`=4、`background_task`=6、`detail_source`=4、`action_count`=4、`list_files`=4、`stop_task`=4、`task_update`=20、`ToolStepKind`=2、`ToolProgress`=2、`workflow`=78（REQ-035 Part 2 阶段 A+B）；`compact consult: model chose clear`=1（REQ-034 既有）、`team batch abandoned after side-effecting turn failure`=1（BUG-071 既有）、`Aionrs context usage latched`=1（BUG-037 既有）、`9109ee0` 命中（aionrs v0.2.18）；旧字符串复核：`ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0（REQ-033 移除状态保持）
- 构建说明：脱离回合启动（WMI Win32_Process.Create cmd→node，PID 26472，`%TEMP%\p760\nsis.cmd`），`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p760`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p760`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p760\nsis.log` 含 `Using local aioncore bundle: D:\AionUi\.build\aioncore-bundle-p760` 与 `Build completed!`，完成标记 `nsis.exit` = `exit=0`，耗时 23:59:56→00:06:09 = 6m13s；Vite 因源码 hash 变化重新编译（8416 modules transformed，fork.40 为 8415）；Vite `(!)` warning 10 条 + prebuild-install 2 条 warn + DEP0190 1 条（与 fork.40 记录的 10/2/1 相同）；无失败/无重试；`update-app.cmd` 第 22 行已指向 `pack-out-p760\win-unpacked`，第 23 行保留 `pack-out-p743\win-unpacked` 为回退项（p733/p721 及更早回滚项保留，未动 `D:\AionUi\App`）
- 未推送计数（占版本时实测 AionUi 205 / AionCore 53；本次回填提交前实测）：AionUi `origin/maintain/v2.2.x..HEAD` 206（本次回填提交后 207）、AionCore `origin/maintain/v2.2.x..HEAD` 53、aionrs 相对 `v0.2.18` 7 提交未升 tag

## 2026-12-15

### 18:31 正式包 2.2.2-fork.40（REQ-034 三选一咨询/清空 + REQ-035 Part 1 工具步骤文案多语言）

- 基线：代码基线 `e2e933043` / 出包提交 `23052384d`（AionUi，本地，未推送）+ AionCore `c33fc8e9`（本地，未推送；构建时工作区干净，冻结只读）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `053faf94a..23052384d`，6 提交 = 用户可见/代码 1 + docs/台账 4 + 版本号/占位提交 1）：
  - `40a06964e` REQ-035 Part 1（partial；待 MT-124 真机）：工具步骤区固定文案改 i18n——`View Steps · N`/`Loading...`/`Failed to load full output`/`Input`/`Output` 改为 `conversation.toolSteps.*`（`MessageToolGroupSummary.tsx`/`MessageToolCall.tsx`），13 locale `conversation.json` 各补 8 键（zh-CN「查看步骤 · {{count}}」等）+ `i18n-keys.d.ts`，新增 `toolStepsI18n.dom.test.tsx`（18 文件 +358/−8）；模型 description 不做 i18n；Part 2 后端固定标签结构化本地化待排期
  - 文档/台账（4 提交）：REQ-034 方案/MT-123 与 features 详述（`59b9a07ea`，旧 REQ-033/MT-122 标 superseded）、REQ-035 方案/MT-124（`1794c3169`）、REQ-035 验证回写（`2019faf1e`）、REQ-034 验证回写与 REQ-035 引用对齐（`e2e933043`）
  - `23052384d` 版本号/占位提交：根 `package.json` → `2.2.2-fork.40`、CHANGELOG 版本映射占位行与待构建条目、VERSIONING fork.40 占位行、MT-123/MT-124 与 REQ-034/REQ-035 文档版本口径更新（fork.40 起可执行/包含；待真机）
- 内容（AionCore `638b1adb..c33fc8e9`，1 提交）：
  - `c33fc8e9` REQ-034（partial；P5-741 复核通过无阻断；待 MT-123 真机）：压缩咨询扩三选一 `[COMPACT_NOW]`/`[CLEAR_NOW]`/`NO_COMPACT`（仅非 Lead 团队成员 ACP 会话 offer CLEAR；offer=false 旧 prompt 字节一致）；CLEAR 自动执行 team context reset 语义且不通知 Lead、前提不满足 `Skipped` 仅 warn；`TeamContextReset` kill 直接 terminate（`team_context_reset.rs`/`team_context_reset_bridge.rs`）；以 revert 完整移除旧 REQ-033 `638b1adb`（回合计数/`ContextResetAdvisory`/`AIONUI_TEAM_CONTEXT_ADVISORY_*` 与 13 旧测试，旧标识 grep 0）；21 文件 +1356/−904
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`；`AionCore/Cargo.toml`、`Cargo.lock` 未变），**不升 tag**；`9109ee0..e0f9ac0` 共 7 提交均不随包
- 版本：根 `package.json` → `2.2.2-fork.40`（提交 `23052384d`）
- AionCore bundle：本版基于干净 HEAD `c33fc8e9` 重编到 `D:\AionUi\.build\aioncore-bundle-p743\`（保留 `aioncore-bundle-p733`/`p721` 回滚点未动，不复用 p733）：`aioncore.exe` 101,988,352 B，sha256 `8a2ec9acf27935c1f6d15db5d7d91907bc80c6589db5a59f07459b5731a88267`；`--version` 输出 `aioncore 0.2.2`；aionrs rev `9109ee0`（二进制内命中）；plain cargo（Rust 1.95.0，`RUSTUP_HOME`/`CARGO_HOME=D:\AionUi\.tools\rust`，`CARGO_TARGET_DIR=D:/AionUi/.build/aioncore-target`，`cargo build --release`），cargo 报告 2m52s（墙钟 18:21:40→18:24:33 = 2m53s）、**0 warning**（fork.39 记录 0 warning，耗时 1m44s→2m52s）；`managed-resources` 从 p733 复制（未重新下载，`diff -rq` 与 p733 一致）
- 安装包：`D:\AionUi\.build\pack-out-p743\AionUi-2.2.2-fork.40-win-x64.exe` 193,419,897 B（fork.39 为 193,399,795 B，+20,102 B）
- sha256：`6d331b52b36e0a315f61040571d40eb36f465eb8c5d6f82a1889bd73c242d762`
- 迁移：45 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l`），本包无新增迁移（`git diff --stat 638b1adb..c33fc8e9 -- crates/aionui-db/migrations/` 为空）
- 包内验证（实际输出）：latest.yml → `version: 2.2.2-fork.40`、sha512 与安装包 `openssl dgst -sha512` 一致（`A5rIMCV9KvUlBUKl6xvUe7Lboj/6iR8p4JsLZKP4DtU8ilFlGO38v7EjgepPiKFFfSGt5qrH508Mkp1awiz80g==`）；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.40`、ProductVersion=`2.2.2.0`、FileDescription=`AionUi`；asar 根 `package.json` → `name=AionUi version=2.2.2-fork.40 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `8a2ec9acf27935c1f6d15db5d7d91907bc80c6589db5a59f07459b5731a88267`、101,988,352 B 与 p743 bundle 一致，`--version` → `aioncore 0.2.2`；包内 managed-resources 与 bundle 仅差打包排除项 `cache`/`tap-snapshots`/`tools`（与 fork.39 包排除项相同）；关键字符串命中（grep -aoc / -aocF 字面）：app.asar 内 `conversation.toolSteps`=2、`toolSteps`=41、`查看步骤`=2（REQ-035 Part 1）、`setLeaderWarmingUp`=40（BUG-099 既有）、`failedOsVersion`=27（BUG-147 既有）、`realtime.connectionState`=4（BUG-150 既有）；aioncore.exe 内 `compact consult: model chose clear`=1、`compact consult: both COMPACT and CLEAR markers present; choosing COMPACT`=1、`team context auto clear requested`=1、`team context auto clear completed`=1、`team context auto clear skipped`=2、`[CLEAR_NOW]`=1 行（`grep -aoF` 共 2 处）、`[COMPACT_NOW]`=1 行（2 处）、`session kill: team context reset is terminating the backend directly`=1（REQ-034）；旧 REQ-033 字符串消失确认（`grep -aocF`）：`ContextResetAdvisory`=0、`AIONUI_TEAM_CONTEXT_ADVISORY`=0、`team context reset advisory written`=0、`Context reset suggested`=0、`team context counter reset`=0；`team_system`=4、`team leader change failed after persistence; rolling back team row`=1（BUG-099 既有）、`9109ee0` 命中（aionrs v0.2.18）。注：初测 `[CLEAR_NOW]`/`[COMPACT_NOW]` 用 `grep -aoc` 因方括号按 BRE 字符类误计（186378/308996），已改用 `-F` 字面匹配复核为 1 行/2 处
- 构建说明：脱离回合启动（WMI Win32_Process.Create cmd→node，PID 37244，`%TEMP%\p743\nsis.cmd`），`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p743`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p743`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p743\nsis.log` 含 `Using local aioncore bundle: D:\AionUi\.build\aioncore-bundle-p743` 与 `Build completed!`，完成标记 `nsis.exit` = `exit=0`，耗时 18:24:54→18:31:03 = 6m10s；Vite 因源码 hash 变化重新编译（8415 modules transformed，fork.39 为 8415）；Vite `(!)` warning 10 条 + prebuild-install 2 条 warn + DEP0190 1 条（与 fork.39 记录的 10/2/1 相同）；无失败/无重试；`update-app.cmd` 第 22 行已指向 `pack-out-p743\win-unpacked`，第 23 行保留 `pack-out-p733\win-unpacked` 为回退项（p721/p707 及更早回滚项保留，未动 `D:\AionUi\App`）
- 未推送计数（占版本时实测 AionUi 194 / AionCore 51；本次回填提交前实测）：AionUi `origin/maintain/v2.2.x..HEAD` 195（本次回填提交后 196）、AionCore `origin/maintain/v2.2.x..HEAD` 51、aionrs 相对 `v0.2.18` 7 提交未升 tag

### 14:53 正式包 2.2.2-fork.39（BUG-099 更换 Leader 修复 + REQ-033 teammate 轮次超阈值提醒）

- 基线：代码基线 `5e9ec4810` / 出包提交 `9f81a30e0`（AionUi，本地，未推送）+ AionCore `638b1adb`（本地，未推送；构建时工作区干净，冻结只读）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `d8f70f37e..9f81a30e0`，7 提交 = 用户可见/代码 1 + docs/台账 5 + 版本号/占位提交 1）：
  - `3efd2b9f7` BUG-099 前端 L3/L5/L6（P5-723；P5-729 静态独立复核通过无阻断）：`TeamTabs.tsx` 防连点（`membershipMutationBusy` + `leaderSwapPending`/ref）、`setLeaderWarmingUp` tooltip、金冠 `role="button"`/`tabIndex`/Enter+Space 键盘可达；`useTeamSession.ts` 共享在途请求 ref；13 locale `team.json` 补 11 locale 5 键 + en-US/zh-CN 新增 `setLeaderWarmingUp`（13 locale 各 6 键）+ `i18n-keys.d.ts`；新增/更新 3 个测试文件（19 文件 +286/−9）
  - 文档/台账（5 提交）：BUG-099 审查发现/方案与 MT-121（`535fc290e`）、回写验证（`841b06ddd`，含 P5-729 复核记录）、行号与残余限制（`a2a6eafcb`）、REQ-033 方案/MT-122 与 features 详述（`7630510c6`）、REQ-033 验证回写与台账对齐（`5e9ec4810`）
  - `9f81a30e0` 版本号/占位提交：根 `package.json` → `2.2.2-fork.39`、CHANGELOG 版本映射占位行与待构建条目、VERSIONING fork.39 占位行、MT-121/MT-122 与 BUG-099/REQ-033 文档版本口径更新（fork.39 起可执行/包含；待真机）
- 内容（AionCore `5ce76daf..638b1adb`，2 提交）：
  - `92ba5450` BUG-099 后端 M1/M2/L1（partial；P5-724；P5-729 静态独立复核通过无阻断；待 MT-121 真机）：`change_leader` 成功后 `set_leader` 写 `team_system` 通知 + 投影 + 懒 attach 新 Lead + 双方唤醒（M1）；paused 目标槽位/旧 Lead 活跃会话回合拒绝（M2）；`set_leader` 失败回滚 DB（L1）；4 文件 +562/−33；定向 RED 5 failed→GREEN 8 passed、aionui-team 869 passed、clippy/fmt/diff-check exit 0
  - `638b1adb` REQ-033 方案 A（partial；P5-728/P5-731；待 MT-122 真机）：`aionui-team` 内存计数成功回合（`AgentSlot.completed_turns`/`last_context_advisory_turn`），首次 15 轮、之后每 +10 轮跨阈值写 Lead 通知（from=`team_system`）并经 `enqueue_system_work(WorkSource::ContextResetAdvisory)` 唤醒一次；`team_clear_agent_context` 成功（Completed）重置计数，`NotApplied` 不重置；不自动清空；env `AIONUI_TEAM_CONTEXT_ADVISORY_TURNS`（默认 15，`0` 禁用）/`_STEP`（默认 10，`<1`/非法回退 10）；9 文件 +917/−0；RED 4 passed;7 failed → GREEN 筛选 11 passed、lib 608 passed
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`；`AionCore/Cargo.toml`、`Cargo.lock` 未变），**不升 tag**；`9109ee0..e0f9ac0` 共 7 提交均不随包
- 版本：根 `package.json` → `2.2.2-fork.39`（提交 `9f81a30e0`）
- AionCore bundle：本版基于干净 HEAD `638b1adb` 重编到 `D:\AionUi\.build\aioncore-bundle-p733\`（保留 `aioncore-bundle-p721`/`p707` 回滚点未动，不复用 p721）：`aioncore.exe` 101,686,272 B，sha256 `c7c5a9391bdbdfe582befbc0345bb93180978fe44515e5f1c439e9f0ecaf570d`；`--version` 输出 `aioncore 0.2.2`；aionrs rev `9109ee0`（二进制内命中）；plain cargo（Rust 1.95.0，`RUSTUP_HOME`/`CARGO_HOME=D:\AionUi\.tools\rust`，`CARGO_TARGET_DIR=D:/AionUi/.build/aioncore-target`，`cargo build --release`），cargo 报告 1m44s（墙钟 14:46:06→14:47:51 = 1m45s）、**0 warning**（fork.38 记录 0 warning，耗时 2m02s→1m44s）；`managed-resources` 从 p721 复制（未重新下载，`diff -rq` 与 p721 一致）
- 安装包：`D:\AionUi\.build\pack-out-p733\AionUi-2.2.2-fork.39-win-x64.exe` 193,399,795 B（fork.38 为 193,377,437 B，+22,358 B）
- sha256：`134bbb68bffd9e5648b8cf410f534cf57a879b0abeab6820f01d2118d1643f0f`
- 迁移：45 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l`），本包无新增迁移（`git diff --stat 5ce76daf..638b1adb -- crates/aionui-db/migrations/` 为空）
- 包内验证（实际输出）：latest.yml → `version: 2.2.2-fork.39`、sha512 与安装包 `openssl dgst -sha512` 一致（`c8PQ/jEe3OAbANXHUVs7hf1pydB/30HVelg+b1c3kTJr2XmNLgW2mksI0t1uWcMjq7UgIKR1KEBY0zmrbjpa1A==`）；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.39`、ProductVersion=`2.2.2.0`、FileDescription=`AionUi`；asar 根 `package.json` → `name=AionUi version=2.2.2-fork.39 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `c7c5a9391bdbdfe582befbc0345bb93180978fe44515e5f1c439e9f0ecaf570d`、101,686,272 B 与 p733 bundle 一致，`--version` → `aioncore 0.2.2`；包内 managed-resources 与 bundle 仅差打包排除项 `cache`/`tap-snapshots`/`tools`（与 fork.38 包排除项相同）；关键字符串命中（grep -aoc）：app.asar 内 `setLeaderWarmingUp`=40、`team.setLeaderWarmingUp`=1、`setLeaderBusy`=41（BUG-099 前端）、`failedOsVersion`=27（BUG-147 既有）、`realtime.connectionState`=4、`heartbeat=1`=3（BUG-150 既有）；aioncore.exe 内 `team context reset advisory written`=1、`Context reset suggested`=1、`team context counter reset`=4、`team context reset advisory notification failed`=1、`team context turn counter update failed`=1、`team context counter reset failed`=4、`AIONUI_TEAM_CONTEXT_ADVISORY_TURNS`=1、`AIONUI_TEAM_CONTEXT_ADVISORY_STEP`=1、`ContextResetAdvisory`=1（REQ-033）、`team_system`=4、`team leader change failed after persistence; rolling back team row`=1（BUG-099 L1）、`team batch abandoned after side-effecting turn failure`=1（BUG-071 既有）、`Aionrs context usage latched`=1（BUG-037 既有）、`9109ee0` 命中（aionrs v0.2.18）
- 构建说明：脱离回合启动（WMI Win32_Process.Create cmd→node，PID 43700，`%TEMP%\p733\nsis.cmd`），`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p733`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p733`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p733\nsis.log` 含 `Using local aioncore bundle: D:\AionUi\.build\aioncore-bundle-p733` 与 `Build completed!`，完成标记 `nsis.exit` = `exit=0`，耗时 14:48:09→14:53:50 = 5m41s；Vite 因源码 hash 变化重新编译（8415 modules transformed，fork.38 为 8415）；Vite `(!)` warning 10 条 + prebuild-install 2 条 warn + DEP0190 1 条（与 fork.38 记录的 10/2/1 相同）；无失败/无重试；`update-app.cmd` 第 22 行已指向 `pack-out-p733\win-unpacked`，第 23 行保留 `pack-out-p721\win-unpacked` 为回退项（p707/p698 及更早回滚项保留，未动 `D:\AionUi\App`）
- 未推送计数（占版本时实测 AionUi 187 / AionCore 50；本次回填提交前实测）：AionUi `origin/maintain/v2.2.x..HEAD` 188（本次回填提交后 189）、AionCore `origin/maintain/v2.2.x..HEAD` 50、aionrs 相对 `v0.2.18` 7 提交未升 tag

### 13:33 正式包 2.2.2-fork.38（BUG-071 投递失败误挂起修复 + BUG-023 P1 飞书出站幂等与卡片稳定 ID + BUG-037 Phase 1 aionrs usage latch + 台账对齐）

- 基线：代码基线 `2a0672e44` / 出包提交 `d496153cb`（AionUi，本地，未推送）+ AionCore `5ce76daf`（本地，未推送；构建时工作区干净，冻结只读）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `219277eb2..d496153cb`，10 提交 = docs/台账 9 + 版本号/占位提交 1）：
  - 文档/台账（9 提交）：BUG-071 方案/验证/follow-up 台账与日志关键词（`58603bc80`/`380bc8bf2`/`7013e0744`，含 MT-118）、BUG-023 P1 方案/验证/行号与回退措辞修正（`6036332de`/`dbdd3b90e`/`81f7adcd0`，含 MT-119）、BUG-037 Phase 1 方案/验证（`168813e3a`/`2a0672e44`，含 MT-120）、BUG-070 对齐 BUG-148 / BUG-078 对齐 BUG-140 / REQ-005 关单口径（`0a857345b`）
  - `d496153cb` 版本号/占位提交：根 `package.json` → `2.2.2-fork.38`、CHANGELOG 版本映射占位行与待构建条目、VERSIONING fork.38 占位行、MANUAL-TESTS MT-118/MT-119/MT-120 版本口径更新（fork.38 起可执行；待真机）与 MT-119 注状态统一 partial
- 内容（AionCore `fa011884..5ce76daf`，4 提交）：
  - `bd44c911` BUG-071（partial；P5-709；设计源 P5-436；待 MT-118 真机）：有副作用失败 `abandon_batch` + `DeliveryFailedAfterSideEffect` 升级 Lead（不重投、不暂停、不扣投递预算）；Busy/启动失败（`Skipped`/启动 `Failed`）走 `retry_start` + 独立 `start_retry_attempts` + 退避（1s→2s→…，上限 3 次）；`notify_leader_failed_after_side_effect`/`notify_leader_start_retries_exhausted`；7 文件 +1145/−37
  - `4ecec9d1` BUG-071 follow-up（P5-714 复核 I1）：`start_retry_attempts`/`turn_failure_attempts` 在 Steered/`started_seen=true` Err/取消 Err/`retry_start` 非 Committed 路径重置，避免上批计数泄漏到下一条消息；2 文件 +229/−2
  - `d9df90ee` BUG-023 P1（partial；P5-716；待 MT-119 真机）：出站 Lark 请求级 `uuid` 幂等键（按 turn/segment 确定性生成，重试同段一致、不同段不同）；卡片回调合成 ID 稳定（2.0 `event_id` → `card_evt_{event_id}`，缺失回退确定性 `card_msg_...`）；13 文件 +268/−9；不含内容级去重与 P2
  - `5ce76daf` BUG-037 Phase 1（partial；P5-719；待 MT-120 真机）：`aionui-ai-agent` 新增 `UsageLatch`（`compact_policy.rs`，阈值/复位/window=0/recorded=false）+ `AionrsAgentManager` 终态喂数并输出 info `Aionrs context usage latched`（`backend_output_sink`/`manager/aionrs/agent.rs`）；不碰 consult/pump/前端/DB/帧路径；4 文件 +368/−7；Phase 2 咨询未做
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`；`AionCore/Cargo.toml`、`Cargo.lock` 未变），**不升 tag**；`9109ee0..e0f9ac0` 共 7 提交均不随包
- 版本：根 `package.json` → `2.2.2-fork.38`（提交 `d496153cb`）
- AionCore bundle：本版基于干净 HEAD `5ce76daf` 重编到 `D:\AionUi\.build\aioncore-bundle-p721\`（保留 `aioncore-bundle-p707`/`p698` 回滚点未动，不复用 p707）：`aioncore.exe` 101,621,248 B，sha256 `873234a3a99ba6e7eb55eff42425f6d1b4f3710afae91dd7283ba3f4760cdb88`；`--version` 输出 `aioncore 0.2.2`；aionrs rev `9109ee0`（二进制内命中）；plain cargo（Rust 1.95.0，`RUSTUP_HOME`/`CARGO_HOME=D:\AionUi\.tools\rust`，`CARGO_TARGET_DIR=D:/AionUi/.build/aioncore-target`，`cargo build --release`），cargo 报告 2m02s（墙钟 13:26:23→13:28:26 = 2m03s）、**0 warning**（fork.37 记录 0 warning，耗时 3m52s→2m02s）；`managed-resources` 从 p707 复制（未重新下载，`diff -rq` 与 p707 一致）
- 安装包：`D:\AionUi\.build\pack-out-p721\AionUi-2.2.2-fork.38-win-x64.exe` 193,377,437 B（fork.37 为 193,361,599 B，+15,838 B）
- sha256：`192189fa5f1ec2548b6cf6b8e124be1a1bfdc5b5895dee4044ef12130107035a`
- 迁移：45 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l`），本包无新增迁移（`git diff --stat fa011884..5ce76daf -- crates/aionui-db/migrations/` 为空）
- 包内验证（实际输出）：latest.yml → `version: 2.2.2-fork.38`、sha512 与安装包 `openssl dgst -sha512` 一致（`EL4ud177ucj/rPj7YzZ1eb2ZAWlF5lf6F6vdYCquO8Ek2k7axogW0URmTgI7L2eSHvmGZbg/fNG+xTdQSXXOdw==`）；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.38`、ProductVersion=`2.2.2.0`、FileDescription=`AionUi`；asar 根 `package.json` → `name=AionUi version=2.2.2-fork.38 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `873234a3a99ba6e7eb55eff42425f6d1b4f3710afae91dd7283ba3f4760cdb88`、101,621,248 B 与 p721 bundle 一致，`--version` → `aioncore 0.2.2`；包内 managed-resources 与 bundle 仅差打包排除项 `cache`/`tap-snapshots`/`tools`（与 fork.37 包排除项相同）；关键字符串命中（grep -aoc）：app.asar 内 `os_version_unsupported`=2、`failedOsVersion`=27、`realtime.connectionState`=4、`getRealtimeConnectionState`=2、`team.realtime.`=1、`heartbeat=1`=3（既有，本版 AionUi 无代码改动）；aioncore.exe 内 `team batch abandoned after side-effecting turn failure`=1、`team batch turn start will retry after backoff`=1、`team batch delivery failure will retry after backoff`=1、`team batch delivery retry limit reached; messages abandoned and slot paused`=1、`DeliveryFailedAfterSideEffect`=1（BUG-071）、`card_evt_`=1、`card_msg_`=1（BUG-023）、`Aionrs context usage latched`=1（BUG-037；`UsageLatch`=0 符号未字面保留）、`os_version_unsupported`=3、`is below the minimum supported version`=1（BUG-147 既有）、`channel_restore`=6（BUG-121 既有）、`realtime session revalidation wiring`=3（BUG-145 既有）、`InvalidParamsSessionNotFound`=19（BUG-119 既有）、`9109ee0` 命中（aionrs v0.2.18）
- 构建说明：脱离回合启动（WMI Win32_Process.Create cmd→node，PID 24060，`%TEMP%\p721\nsis.cmd`），`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p721`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p721`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p721\nsis.log` 含 `Using local aioncore bundle: D:\AionUi\.build\aioncore-bundle-p721` 与 `Build completed!`，完成标记 `nsis.exit` = `exit=0`，耗时 13:28:39→13:33:13 = 4m34s；Vite 因源码 hash 变化重新编译（8415 modules transformed，fork.37 为 8415）；Vite `(!)` warning 10 条 + prebuild-install 2 条 warn + DEP0190 1 条（与 fork.37 记录的 10/2/1 相同）；无失败/无重试；`update-app.cmd` 第 22 行已指向 `pack-out-p721\win-unpacked`，第 23 行保留 `pack-out-p707\win-unpacked` 为回退项（p698 及更早回滚项保留，未动 `D:\AionUi\App`）
- 未推送计数（占版本时实测 AionUi 179 / AionCore 48；本次回填提交前实测）：AionUi `origin/maintain/v2.2.x..HEAD` 180（本次回填提交后 181）、AionCore `origin/maintain/v2.2.x..HEAD` 48、aionrs 相对 `v0.2.18` 7 提交未升 tag

### 12:03 正式包 2.2.2-fork.37（BUG-121 AionPro 渠道 owner 恢复 + BUG-147 macOS 版本预检与专门弹窗）

- 基线：代码基线 `d87c12c59` / 出包提交 `dd2accfb2`（AionUi，本地，未推送）+ AionCore `fa011884`（本地，未推送；构建时工作区干净，冻结只读）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `cf97f68c9..dd2accfb2`，8 提交 = 用户可见/代码 1 + docs/台账 6 + 版本号/占位提交 1）：
  - `0b4a3b4e1` BUG-147 AionUi 专门弹窗（P5-703 实施验证、P5-704 独立复核无阻断/无重要）：新增 `runtimeFailureDialog.ts` 纯函数模块（`isInstallationIntegrityFailure`/`isOsVersionUnsupportedFailure`/`classifyRuntimeFailureDialog`，完整性集合单一定义）、`main.tsx` 专用 `modal.error` 分支（`settings.runtimeStatus.failedOsVersion`，不弹安装不完整/不进 reconciler/Sentry）、`runtimeInstallationReconciler.ts` 复用共享判定、`ipcBridge.ts` 联合加 `os_version_unsupported`、13 locale `settings.runtimeStatus.failedOsVersion` + `i18n-keys.d.ts`、新增 `runtimeOsVersionDialog.dom.test.tsx`（19 文件 +166/−23）
  - 文档/台账（6 提交）：BUG-121 方案/验证/限制与行号（`34021d0d7`/`0c19ecfc1`/`83c21360e`，含 MT-116）、BUG-147 方案/验证/小修（`0c6293d6f`/`43ed0f91d`/`d87c12c59`，含 MT-117）
  - `dd2accfb2` 版本号/占位提交：根 `package.json` → `2.2.2-fork.37`、CHANGELOG 版本映射占位行与待构建条目、VERSIONING fork.37 占位行、MANUAL-TESTS MT-116/MT-117 版本口径更新（fork.37 起可执行；待真机）与 MT-117 注 BUG-147 状态改 partial
- 内容（AionCore `f4d06261..fa011884`，3 提交）：
  - `01b9e812` BUG-121（partial；P5-702 独立复核通过无阻断、低项 L1–L10；P5-705 低项处理）：AionPro 渠道启动恢复 owner 四态解析（`Pending/Suspended/Owner/Ambiguous`）+ 新增 `router/channel_restore.rs` 协调器（Owner 立即 restore+60s reconcile、Pending 通知+1s→…→60s 退避、Suspended/Ambiguous 告警停止、每 owner 只 restore 一次）+ `aionui-auth` `owner_ready_hook` 外部用户 provisioning/session 及 login/qr 成功即时补触发 + `RouterRuntime.channel_restore_handle` Drop abort + `restore_single_plugin` 已运行/Error 守卫；10 文件 +1368/−60；未真机 AionPro（MT-116 待真机）
  - `e3a23b37` BUG-147（partial；P5-704 独立复核无阻断/无重要；P5-705 低项处理）：`aionui-runtime`/`api-types` 新增 `OsVersionUnsupported`/`os_version_unsupported` + 3 mapper；macOS `sw_vers` 预检（`MACOS_MIN_SUPPORTED_NODE_VERSION=(13,5)` 推断待核实、2s 超时 fail-open、解析函数/seam 全平台可测）插在 `platform_spec()` 后、`runtime_root`/锁/校验前，仅发单一 `failed{os_version_unsupported}`；Windows/Linux 不探测；7 文件 +297；未真机 macOS（MT-117 待真机）
  - `fa011884` BUG-121 L8 注释修正（`channel_restore.rs` 注释与 running-instance guard 对齐，1 文件 +6/−3，仅注释）
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`；`AionCore/Cargo.toml`、`Cargo.lock` 未变），**不升 tag**；`9109ee0..e0f9ac0` 共 7 提交均不随包
- 版本：根 `package.json` → `2.2.2-fork.37`（提交 `dd2accfb2`）
- AionCore bundle：本版基于干净 HEAD `fa011884` 重编到 `D:\AionUi\.build\aioncore-bundle-p707\`（保留 `aioncore-bundle-p698`/`p661` 回滚点未动，不复用 p698）：`aioncore.exe` 101,513,216 B，sha256 `372bb79e00f7f0a08894ffb02fe4d95daec2fd1e16e061f743260673bdb70476`；`--version` 输出 `aioncore 0.2.2`；aionrs rev `9109ee0`（二进制内命中）；plain cargo（Rust 1.95.0，`RUSTUP_HOME`/`CARGO_HOME=D:\AionUi\.tools\rust`，`CARGO_TARGET_DIR=D:/AionUi/.build/aioncore-target`，`cargo build --release`），cargo 报告 3m52s（墙钟 11:53:59→11:57:52 = 3m53s）、**0 warning**（fork.36 记录 0 warning，耗时 2m49s→3m52s）；`managed-resources` 从 p698 复制（未重新下载，`diff -rq` 与 p698 一致）
- 安装包：`D:\AionUi\.build\pack-out-p707\AionUi-2.2.2-fork.37-win-x64.exe` 193,361,599 B（fork.36 为 193,284,283 B，+77,316 B）
- sha256：`651de995e31114d0c71ab658ddb1487c830b2e9bd485614790e03ca5373228e7`
- 迁移：45 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l`），本包无新增迁移（`git diff --stat f4d06261..fa011884 -- crates/aionui-db/migrations/` 为空）
- 包内验证（实际输出）：latest.yml → `version: 2.2.2-fork.37`、sha512 与安装包 `openssl dgst -sha512` 一致；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.37`、ProductVersion=`2.2.2.0`、FileDescription=`AionUi`；asar 根 `package.json` → `name=AionUi version=2.2.2-fork.37 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `372bb79e00f7f0a08894ffb02fe4d95daec2fd1e16e061f743260673bdb70476`、101,513,216 B 与 p707 bundle 一致，`--version` → `aioncore 0.2.2`；包内 managed-resources 与 bundle 仅差打包排除项 `cache`/`tap-snapshots`/`tools`（与 fork.36 包排除项相同）；关键字符串命中（grep -aoc）：app.asar 内 `os_version_unsupported`=2、`failedOsVersion`=27（BUG-147；`isOsVersionUnsupportedFailure`=0、`runtimeFailureDialog`=0 压缩未字面命中）、`realtime.connectionState`=4、`getRealtimeConnectionState`=2、`team.realtime.`=1、`heartbeat=1`=3（BUG-150 既有）；aioncore.exe 内 `os_version_unsupported`=3、`is below the minimum supported version`=1（BUG-147 预检消息）、`channel_restore`=6、`starting channel plugin restore for owner`=1、`pending_owner`=1、`owner_ready`=1、`owner_ambiguous`=1、`owner_suspended`=1、`owner_lookup_failed`=5、`plugin already running; skipping restore`=1（BUG-121）、`realtime session revalidation wiring`=3（BUG-145 既有）、`InvalidParamsSessionNotFound`=19（BUG-119 既有）、`9109ee0` 命中（aionrs v0.2.18）
- 构建说明：脱离回合启动（WMI Win32_Process.Create cmd→node，`%TEMP%\p707\nsis.cmd`），`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p707`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p707`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p707\nsis.log` 含 `Using local aioncore bundle: D:\AionUi\.build\aioncore-bundle-p707` 与 `Build completed!`，完成标记 `nsis.exit` = `exit=0`，耗时 11:58:21→12:03:49 = 5m28s；Vite 因源码 hash 变化重新编译（8415 modules transformed，fork.36 为 8414）；Vite `(!)` warning 10 条 + prebuild-install 2 条 warn + DEP0190 1 条（与 fork.36 记录的 10/2/1 相同）；无失败/无重试；`update-app.cmd` 已将 `pack-out-p707\win-unpacked` 加为首选（p698 保留为回退项，其余回滚项保留）
- 未推送计数（占版本时实测 AionUi 168 / AionCore 44；本次回填提交前实测）：AionUi `origin/maintain/v2.2.x..HEAD` 169（本次回填提交后 170）、AionCore `origin/maintain/v2.2.x..HEAD` 44、aionrs 相对 `v0.2.18` 7 提交未升 tag

### 11:13 正式包 2.2.2-fork.36（BUG-145 WS 周期重验/低项 + BUG-150 follow-up 断线提示 + 测试加固）

- 基线：代码基线 `5e121dabc` / 出包提交 `c80e2e8f7`（AionUi，本地，未推送）+ AionCore `f4d06261`（本地，未推送；构建时工作区干净，冻结只读）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `9218b3cfc..c80e2e8f7`，21 提交 = 用户可见/代码 3 + docs/台账 17 + 版本号/占位提交 1）：
  - `8a9840b4e` BUG-150 follow-up transport：`httpBridge.ts`/`ipcBridge.ts` 新增 `realtime.connectionState` 4 态事件（去重）+ `getRealtimeConnectionState` 同步快照；首连静默（`wsHasOpened=false` 保持 `connecting`）；测试 `httpBridgeConnectionState.test.ts`（+252）；P5-690 只读预复核无阻断/无重要（低项 L1–L7）
  - `71fe573ef` BUG-150 follow-up UI：新增 `components/realtime/` 3 文件（reducer/hook/顶部居中非阻塞胶囊 `role=status`，2s grace、2.5s recovered、hidden 抑制）+ `Layout` 登录后挂载 + en-US/zh-CN `team.realtime.*` + i18n 类型 + 测试（10 文件 +497）；P5-694 复核无阻断/无重要（U1–U4）
  - `a13b298b1` BUG-150 follow-up L3 修复：`handleWsAuthClose` refresh 失败写 `disconnected` 前加 stale 守卫 + 补 L1/L2/L3 测试（2 文件 +89/−3）；P5-695 实施验证
  - 文档/台账（17 提交）：BUG-145 低项/复核（`5d59cadad`/`25050772a`/`42bd45948`）、BUG-119 flake/复核（`e8ff848e6`/`4e224feea`/`d2b24f7bf`）、BUG-150 L9/复核（`1e1f6be47`/`0095df776`/`458486927`/`4fd777628`/`662df0e4e`/`4f63c9c3e`）、BUG-150 §14 设计/回写（`9a6013bab`/`5e121dabc`）、P5-692 台账清理（`fb1d7cfce`）、BUG-145 WS 周期重验方案/回写（`9d84d97d5`/`2b0d72daa`，含 MT-115）
  - `c80e2e8f7` 版本号/占位提交：根 `package.json` → `2.2.2-fork.36`、CHANGELOG 版本映射占位行与待构建条目、VERSIONING fork.36 占位行
- 内容（AionCore `5d2ba414..f4d06261`，5 提交）：
  - `df525366` BUG-145 低项（fixed 低项；P5-663 独立复核通过（静态无阻断；低项 L1–L7 记录））：非 local logout bump 失败 → 500 `SESSION_REVOCATION_FAILED` + 清两 Cookie + 跳 hook（保留当前 token 黑名单）；低 3 `cmd_user.rs` 注释修正；低 4 补 CORS allowlist e2e/ConnectInfo+XFF/能力头 403 测试；`cmd_server` 等价重构；7 文件 +544/−4；BUG-145 仍 partial（MT-111 待真机）
  - `f0b70c92` BUG-119 pump_tests/background_stream flake 稳定化（仅测试：`session_agent.rs` +149/−38、`background_stream.rs` +33/−23；P5-666 复核通过；低项 L1–L4）
  - `cf804fa8` BUG-150 L9 app 级心跳握手 e2e（仅测试 `heartbeat_e2e.rs` +182；P5-670 复核通过；低项 L1–L6）
  - `b783e04f` BUG-150 L9 L2/L3 测试加固（仅测试 `heartbeat_e2e.rs` +70/−22；P5-674 复核通过；低项 L1–L4）
  - `f4d06261` BUG-145 WS 周期重验（P5-696 独立复核通过（无阻断/无重要；低项 L1–L7 记录））：`aionui-realtime` 新增 `SessionCheck`/`SessionRevalidator`/`revalidate_tick`/`terminate_session_connection`/`revalidate_sessions_once`/`start_session_revalidation_once`，`aionui-app` 抽 `resolve_ws_token`/`build_session_revalidator`/`RouterRuntime` handle+Drop abort；非 local（WebUi/AionPro）每 30s 重验 `/ws` 会话，失效 `REALTIME_AUTH_EXPIRED` + 1008 `session revoked`；local 不启动；`/api/stt/stream` 与 `weixin/login` SSE 不覆盖；Unavailable 跳过（fail-open 一周期）；无逃生阀 env；9 文件 +848/−18；BUG-145 仍 partial（MT-115 待新包）
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`；`AionCore/Cargo.toml:69-74`、`Cargo.lock` 未变），**不升 tag**（待里程碑统一推 `v0.2.19`）；`9109ee0..e0f9ac0` 共 7 提交（`74ec725`/`54685d9`/`084c0a5`/`de84dea`/`4fe6fa5`/`54daab6`/`e0f9ac0`）**均不随包**：BUG-135、BUG-122 `ToolPolicy::Deny`（BUG-122 仍 open）、#261 `isolated_skill_dirs` + P5-547 夹具加固留在 aionrs 仓
- 版本：根 `package.json` → `2.2.2-fork.36`（提交 `c80e2e8f7`）
- AionCore bundle：本版基于干净 HEAD `f4d06261` 重编到 `D:\AionUi\.build\aioncore-bundle-p698\`（保留 `aioncore-bundle-p661`/`p653`/`p615` 回滚点未动，不复用 p661）：`aioncore.exe` 101,217,280 B，sha256 `a9a46d3700995ff1219c07705ea5ebe10fde02fa50aca5c1c50e1a15272358ad`；`--version` 输出 `aioncore 0.2.2`；aionrs rev `9109ee0`（二进制内命中）；plain cargo（Rust 1.95.0，`RUSTUP_HOME`/`CARGO_HOME=D:\AionUi\.tools\rust`，`CARGO_TARGET_DIR=D:/AionUi/.build/aioncore-target`，`cargo build --release`），cargo 报告 2m49s（墙钟 11:04:40→11:07:39 = 2m59s）、**0 warning**（fork.35 记录 0 warning，耗时 2m22s→2m49s）；`managed-resources` 从 p661 复制（未重新下载）
- 安装包：`D:\AionUi\.build\pack-out-p698\AionUi-2.2.2-fork.36-win-x64.exe` 193,284,283 B（fork.35 为 193,270,054 B，+14,229 B）
- sha256：`d7db76124417f181dd749d449766014099366b0b72673b0f6a516cb3cd2581d1`
- 迁移：45 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l`），本包无新增迁移
- 包内验证（实际输出）：latest.yml → `version: 2.2.2-fork.36`；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.36`、ProductVersion=`2.2.2.0`；asar 根 `package.json` → `name=AionUi version=2.2.2-fork.36 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `a9a46d3700995ff1219c07705ea5ebe10fde02fa50aca5c1c50e1a15272358ad`、101,217,280 B 与 p698 bundle 一致，`--version` → `aioncore 0.2.2`；关键字符串命中（grep -aoc）：app.asar 内 `realtime.connectionState`=4、`getRealtimeConnectionState`=2、`team.realtime.`=1（BUG-150 follow-up；`RealtimeConnectionNotice`=0 压缩未字面命中）、`heartbeat=1`=3、`withRealtimeHeartbeat`=3、`WS_INBOUND_SILENCE_MS`=3、`forceReconnect`=3、`realtime.reconnected`=7、`x-aioncore-auth-phase`=8、`csrf-token`=9、`removeAgent returned 404; treating as idempotent removal`=1；aioncore.exe 内 `realtime session revalidation wiring`=3、`realtime session revalidation started`=1、`websocket session revalidation closed connection`=1、`session revalidation unavailable; retrying next interval`=1（BUG-145 WS 周期重验）、`ordered stream backpressure`=1、`websocket connection closed`=1、`REALTIME_AUTH_EXPIRED`=1、`AIONUI_REALTIME_HEARTBEAT`=3、`realtime heartbeat started`=1（BUG-150）、`AIONUI_FS_ALLOWED_ROOTS`=1（BUG-132）、`InvalidParamsSessionNotFound`=19（BUG-119）、`x-aioncore-auth-phase`=1、`9109ee0` 命中（aionrs v0.2.18）
- 构建说明：脱离回合启动（WMI Win32_Process.Create cmd→node，`%TEMP%\p698\nsis.cmd`），`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p698`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p698`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p698\nsis.log` 含 `Build completed!`，完成标记 `nsis.exit` = `exit=0`，耗时 11:07:46→11:13:12 = 5m26s；Vite 因源码 hash 变化重新编译（8414 modules transformed，fork.35 为 8411）；Vite `(!)` warning 10 条 + prebuild-install 2 条 warn + DEP0190 1 条（与 fork.35/fork.34 记录的 10/2/1 相同）；无失败/无重试；`update-app.cmd` 已将 `pack-out-p698\win-unpacked` 加为首选（p661 保留为回退项，其余回滚项保留）
- 未推送计数（构建时实测，本次回填提交前）：AionUi `origin/maintain/v2.2.x..HEAD` 160（本次回填提交后 161）、AionCore `origin/maintain/v2.2.x..HEAD` 41、aionrs 相对 `v0.2.18` 7 提交未升 tag

### 10:02 正式包 2.2.2-fork.35（BUG-150 完整修复：提交 A 强制关闭/前端重连补拉 + 提交 B 心跳接线 `?heartbeat=1` 兼容门槛）

- 基线：代码基线 `447158ffb` / 出包提交 `9bcd22113`（AionUi，本地，未推送）+ AionCore `5d2ba414`（本地，未推送；构建时工作区干净，冻结只读）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `c0b49e637..9bcd22113`，4 提交 = 代码/行为 1 + docs/台账 2 + 版本号/占位提交 1）：
  - `b716091f6` BUG-150 提交 B 前端：`httpBridge.ts`/`browser.ts` WS URL 追加 `?heartbeat=1`（`withRealtimeHeartbeat` 去重/拼接；desktop `ws://127.0.0.1:<port>/ws?heartbeat=1` 与 WebUI `${proto}//${window.location.host}/ws?heartbeat=1` 两分支；`browser.ts` `socketUrl` 同 helper；重连单参）；pong/watchdog/`shouldReconnect=false`/stale guard 未改；测试新增 3 例（httpBridge +2、browser +1，两文件共 14 例），实施回报 14 passed、common-adapter 131 passed（P5-658 静态粗计 121，差 10 待复跑核实）；P5-658 独立复核通过（静态无阻断；低项 L1–L9 记录未修）
  - 文档/台账（2 提交）：`3098540b6` P5-655 提交 B 设计（BUG-150 §12：方案 B `?heartbeat=1` 逐连接 opt-in、env kill switch、周期 30s/60s、兼容矩阵、测试计划、实施拆分）+ `447158ffb` P5-659 复核回写（P5-658 复核通过、低项 L1–L9、测试口径 9/5、`heartbeat_enabled_from`/`types.rs:162-166`、未验证项/待办）
  - `9bcd22113` 版本号/占位提交：根 `package.json` → `2.2.2-fork.35`、CHANGELOG 版本映射占位行与待构建条目、VERSIONING fork.35 占位行、MANUAL-TESTS MT-113 更新（fork.35 起含提交 B 心跳）
- 内容（AionCore `f167daf1..5d2ba414`，1 提交）：
  - `5d2ba414` BUG-150 提交 B 服务端（fixed；P5-658 独立复核通过（静态无阻断；低项 L1–L9 记录未修））：`ClientInfo.heartbeat`（`types.rs:162-166`，默认 true 保持既有语义）、`add_client_with_heartbeat`（`manager.rs:69-88`）、`start_heartbeat_once`（`AtomicBool` 守卫，重复 `warn!` 返回 `None`，首次 `info!("realtime heartbeat started")`）、`heartbeat_tick` 跳过未 opt-in 连接（ping/超时/周期 token 检查全跳过，建连初始鉴权照常）、`ws_upgrade_handler` 解析 `?heartbeat=1|true`（`handler.rs:51,55,78-89`，未知参数忽略）、`RouterRuntime.heartbeat_handle` + `Drop` 显式 abort（`routes.rs:63,66-72`）、`AIONUI_REALTIME_HEARTBEAT` 默认开仅 `0/false/off/no` 关闭（`heartbeat_enabled_from`）；5 文件 +359/−9（`types.rs` +5、`manager.rs` +117/−3、`handler.rs` +45/−3、`routes.rs` +100/−2、`tests/handler_integration.rs` +92/−1）；测试 lib 73 / `manager_integration` 9 / `handler_integration` 20 / `broadcast_integration` 5（P5-656 回报写「5、9」为互换，按 P5-658 实测 9/5 记录）/ router 48 / `websocket_e2e` 21（源码属性计数；实施回报未复跑）；低项 L1–L9 记录未修（`start_heartbeat` 公有绕过守卫、abort 后不可重启、日志 `heartbeat_started=false` 易误读、routes 测试受 env 影响、Drop abort 测试 10ms sleep 理论脆弱、query 大小写敏感/不解码、common-adapter 计数 121 vs 131 待复跑、文档滞后已修、缺 app 级全栈心跳 e2e）；未真机兼容矩阵/WebUI query 透传/锁屏后台节流 60s 时序；提交 A（`f167daf1` 等）见 fork.34 条目
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`；`AionCore/Cargo.toml:69-74`、`Cargo.lock` 未变），**不升 tag**（待里程碑统一推 `v0.2.19`）；`9109ee0..e0f9ac0` 共 7 提交（`74ec725`/`54685d9`/`084c0a5`/`de84dea`/`4fe6fa5`/`54daab6`/`e0f9ac0`）**均不随包**：BUG-135（`084c0a5`+`de84dea`，不随本包）、BUG-122 `ToolPolicy::Deny`（`74ec725`+`54685d9`，BUG-122 仍 open，AionCore 接线待 v0.2.19）、#261 `isolated_skill_dirs`（`4fe6fa5`+`54daab6`）+ P5-547 夹具加固（`e0f9ac0`）留在 aionrs 仓
- 版本：根 `package.json` → `2.2.2-fork.35`（提交 `9bcd22113`）
- AionCore bundle：本版基于干净 HEAD `5d2ba414` 重编到 `D:\AionUi\.build\aioncore-bundle-p661\`（保留 `aioncore-bundle-p653`/`p615`/`p192` 回滚点未动，不复用）：`aioncore.exe` 101,144,576 B，sha256 `c1c216eec0fef8016536b362d1683366ff1039dff5b0dce0f845d3630d70ac8c`；`--version` 输出 `aioncore 0.2.2`；aionrs rev `9109ee0`（二进制内命中）；plain cargo（Rust 1.95.0，`RUSTUP_HOME`/`CARGO_HOME=D:\AionUi\.tools\rust`，`CARGO_TARGET_DIR=D:/AionUi/.build/aioncore-target`，`cargo build --release`），cargo 报告 2m22s（墙钟 09:55:14→09:57:43 = 2m29s）、**0 warning**（fork.34 记录 0 warning，耗时 2m59s→2m22s）；`managed-resources` 从 p653 复制（未重新下载）
- 安装包：`D:\AionUi\.build\pack-out-p661\AionUi-2.2.2-fork.35-win-x64.exe` 193,270,054 B（fork.34 为 193,248,175 B，+21,879 B）
- sha256：`f2c428c2f2a3724933458e7e04a61b643e7e2e12ab2414c4f8a7d733b922fbc7`
- 迁移：45 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l`），本包无新增迁移
- 包内验证（实际输出）：latest.yml → `version: 2.2.2-fork.35`；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.35`、ProductVersion=`2.2.2.0`；asar 根 `package.json` → `name=AionUi version=2.2.2-fork.35 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `c1c216eec0fef8016536b362d1683366ff1039dff5b0dce0f845d3630d70ac8c`、101,144,576 B 与 p661 bundle 一致，`--version` → `aioncore 0.2.2`；关键字符串命中（grep -aoc）：app.asar 内 `heartbeat=1`=3、`withRealtimeHeartbeat`=3（BUG-150 提交 B 前端）、`WS_INBOUND_SILENCE_MS`=3、`forceReconnect`=3、`realtime.reconnected`=6（BUG-150 提交 A 前端）、`x-aioncore-auth-phase`=8、`csrf-token`=9、`removeAgent returned 404; treating as idempotent removal`=1；aioncore.exe 内 `ordered stream backpressure`=1、`closing connection to force resync`=1、`websocket connection closed`=1、`REALTIME_AUTH_EXPIRED`=1（BUG-150 提交 A）、`AIONUI_REALTIME_HEARTBEAT`=3、`realtime heartbeat started`=1、`realtime heartbeat wiring`=3、`heartbeat timeout, closing connection`=1（BUG-150 提交 B）、`AIONUI_FS_ALLOWED_ROOTS`=1（BUG-132）、`InvalidParamsSessionNotFound`=19（BUG-119）、`x-aioncore-auth-phase`=1、`9109ee0` 命中（aionrs v0.2.18）
- 构建说明：脱离回合启动（WMI Win32_Process.Create cmd→node，`%TEMP%\p661\nsis.cmd`），`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p661`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p661`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p661\nsis.log` 含 `Build completed!`，完成标记 `nsis.exit` = `exit=0`，耗时 09:57:48→10:02:27 = 4m39s；Vite 因源码 hash 变化重新编译（577 modules transformed）；Vite `(!)` warning 10 条 + prebuild-install 2 条 warn + DEP0190 1 条（与 fork.34/fork.33 记录的 10/2/1 相同）；无失败/无重试；`update-app.cmd` 已将 `pack-out-p661\win-unpacked` 加为首选（p653 保留为回退项，其余回滚项保留）
- 未推送计数（构建时实测，本次回填提交前）：AionUi `origin/maintain/v2.2.x..HEAD` 138（本次回填提交后 139）、AionCore `origin/maintain/v2.2.x..HEAD` 36、aionrs 相对 `v0.2.18` 7 提交未升 tag

### 09:38 正式包 2.2.2-fork.34（BUG-150 团队实时消息恢复 + AionCore BUG-129/139/136/138/126/127/128/134/132/150 修复）

- 基线：代码基线 `6b2147dce` / 出包提交 `15aa5537c`（AionUi，本地，未推送）+ AionCore `f167daf1`（本地，未推送；构建时工作区干净，冻结只读）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `5ab0182ec..15aa5537c`，23 提交 = 代码/行为 1 + docs/台账 21 + 版本号/占位提交 1）：
  - `560d53532` BUG-150 前端：`httpBridge.ts` 回 ping 的 pong 且不派发业务事件、90s 入站静默 watchdog（仅观测到 ping 后武装）、hidden≥30s/focus/online 强制重连（5s 冷却、不重置退避）、stale guard、建连前清 pending timer；`browser.ts` 同构保留 pong/`shouldReconnect`；`Messages/hooks.ts` `mergeIncrementalMessages` + `reconcileMissedMessages`（按 `newestCursor` 走 `after`、limit 200、≤10 页、超限降级 `loadMessages()`、single-flight+queued、保留 `oldestCursor`）、订阅 `realtime.reconnected`+visibilitychange；`teamListPolling.ts` hidden 停表/visible 立即 mutate；`useTeamList.ts` reconnected→mutate；测试新增 20+1 例（定向 47 files/624 tests、22 files/150 tests、tsc/oxfmt/oxlint 为实施回报，未复跑）；P5-650 独立复核通过（静态无阻断；低项 L1–L8 记录未修，见 BUG-150 §11；未真机验证）
  - 文档/台账（21 提交）：BUG-129（`e37a872b7`/`85d04846f`/`c452762bd`）、BUG-136/138/139（`1fecb8f3f`/`745543325`/`e30a30f82`）、BUG-126（`5509e2913`/`63e6f46ae`/`829794035`）、BUG-127（`9a28ad39d`/`6330466a8`/`518b76bac`）、BUG-128（`921e95ba1`/`69a6a33aa`）、BUG-134（`a8d69c015`/`248a240d2`）、BUG-132（`a90c404cc`/`1c8b1766c`）、BUG-150 档案与复核（`2843c095d` 含 BUG-134 P5-641 复核、`2e876f1fd` 含 BUG-132 P5-648/BUG-128 P5-636 复核、`6b2147dce` 含 BUG-150 P5-650 复核）；MT-112（`e30a30f82`）等
  - `15aa5537c` 版本号/占位提交：根 `package.json` → `2.2.2-fork.34`、CHANGELOG 版本映射占位行与待构建条目、VERSIONING fork.34 占位行、MANUAL-TESTS MT-113（BUG-150 人工验收）
- 内容（AionCore `5b2a7a0c..f167daf1`，10 提交）：
  - `66ab34ae` BUG-129（fixed；P5-626 独立复核通过（静态无阻断））：MCP OAuth 按 RFC 8414 path 插入/origin 根回退/PRM + DCR + SSRF 收口；低项 L1–L9 记录未修；未真机外部 MCP/UI
  - `b7c351f1` BUG-139（fixed；P5-628 独立复核通过（复跑 lib 395 passed、集成全 ok、clippy/fmt/check exit 0））：provider 局部更新改单条 `UPDATE … RETURNING`；低项 L1–L9 记录未修；未 Linux/macOS 并发时序
  - `d932104d` BUG-136（fixed；P5-628 独立复核通过）：启动锁覆盖 recovery、marker 阻断、归档 `-wal/-shm/-journal/主库`、失败关池；低项 L1–L9 记录未修；未真机 #4339/未 Linux/macOS
  - `97b1040d` BUG-138（fixed；P5-628 独立复核通过）：legacy DB 拷贝改 SQLite Online Backup API + quick_check + noclobber + sidecar 归档；低项 L1–L9 记录未修；未真机/未 Linux/macOS
  - `90bfee07` BUG-126（fixed；P5-631 独立复核通过（静态无阻断））：Claude 自动标题剥离注入规则块后再截前 1000 字；低项 L1–L6 记录未修；未真机真实 Claude CLI/未 Linux/macOS
  - `09a97e65` BUG-127（fixed；P5-633 独立复核通过（静态无阻断））：`gpt-6.1*` 默认走 OpenAI Responses API；低项 L1–L5 记录未修；未真机外部端点/未 Linux/macOS
  - `6c9793f5` BUG-128（fixed；P5-636 独立复核通过（静态无阻断））：自定义 agent 保存 probe 持久化 caps/auth、6 列保留 existing、reload 后 `send_partial` 异步 catalog；低项 L1–L6 记录未修（Windows 服务层 probe 集成未验、unix E2E 未运行）
  - `2e48eaec` BUG-134（fixed；P5-641 独立复核通过（静态无阻断））：Antigravity 粘性历史 stream-interrupted 错误不再误判回合失败（四条件守卫 + Notice + `finished_reason` schema）；低项 1–3 记录未修；未真机 agy/未 Linux/macOS
  - `9fc0f714` BUG-132（fixed；P5-648 独立复核通过（静态无阻断））：`AIONUI_FS_ALLOWED_ROOTS` + strict 客户端 roots 沙箱（`fs_sandbox`/FileService/office/snapshot/项目注册 + A `ChatFileRef::Local` + B `resolve_reference`）；低项 L1–L12 记录未修；未真实 env 端到端/未 Linux/macOS
  - `f167daf1` BUG-150 服务端（fixed；P5-650 独立复核通过（静态无阻断））：`send_to_or_disconnect` Full/Closed → `close_client(1013)`、`disconnect_user` 先文本后 1008、`send_loop` close_rx/drain/1s 超时、`handle_socket` select 清理与日志；`routes.rs` 未改、`start_heartbeat` 生产仍无调用（心跳不接线，按拍板）；测试 lib 69 / `handler_integration` 17 / `manager_integration` 9 / `broadcast_integration` 5（P5-646 回报 5/9 写反，按 P5-650 复核实测 9/5 记录）；低项 L1–L8 记录未修；未真机；**提交 B 心跳接线待做**（需先加 env gating 默认关或能力握手/版本门槛、`JoinHandle` 存 `RouterRuntime`、超时 60s 放宽 90–120s 待真机、补生产接线测试与 1013 重连端到端手测）
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`；`AionCore/Cargo.toml:69-74`、`Cargo.lock` 未变），**不升 tag**（待里程碑统一推 `v0.2.19`）；`9109ee0..e0f9ac0` 共 7 提交（`74ec725`/`54685d9`/`084c0a5`/`de84dea`/`4fe6fa5`/`54daab6`/`e0f9ac0`）**均不随包**：BUG-135（`084c0a5`+`de84dea`，不随本包）、BUG-122 `ToolPolicy::Deny`（`74ec725`+`54685d9`，BUG-122 仍 open，AionCore 接线待 v0.2.19）、#261 `isolated_skill_dirs`（`4fe6fa5`+`54daab6`）+ P5-547 夹具加固（`e0f9ac0`）留在 aionrs 仓
- 版本：根 `package.json` → `2.2.2-fork.34`（提交 `15aa5537c`）
- AionCore bundle：本版基于干净 HEAD `f167daf1` 重编到 `D:\AionUi\.build\aioncore-bundle-p653\`（不复用 p192/p615；保留回滚点 `aioncore-bundle-p615`/`aioncore-bundle-p192`，其 `aioncore.exe` 未动）：`aioncore.exe` 101,022,208 B，sha256 `778ba0b220aaaad2122e8af314b37a68c38c475d573f049f2c8e97150c384015`；`--version` 输出 `aioncore 0.2.2`；aionrs rev `9109ee0`（二进制内命中）；plain cargo（Rust 1.95.0，`RUSTUP_HOME`/`CARGO_HOME=D:\AionUi\.tools\rust`，`CARGO_TARGET_DIR=D:/AionUi/.build/aioncore-target`，`cargo build --release`），cargo 报告 2m59s（墙钟 09:29:50→09:32:56 = 3m06s）、**0 warning**（fork.33 记录同为 0 warning，耗时 3m10s→2m59s）；`managed-resources` 从 p615 复制（未重新下载）
- 安装包：`D:\AionUi\.build\pack-out-p653\AionUi-2.2.2-fork.34-win-x64.exe` 193,248,175 B（fork.33 为 193,210,345 B，+37,830 B）
- sha256：`2c7931265c305a7467ac369b3580a76e84f83b378afa112d82f4bd35cfdda6d4`
- 迁移：45 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l`），本包无新增迁移
- 包内验证（实际输出）：latest.yml → `version: 2.2.2-fork.34`；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.34`、ProductVersion=`2.2.2.0`；asar 根 `package.json` → `name=AionUi version=2.2.2-fork.34 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `778ba0b220aaaad2122e8af314b37a68c38c475d573f049f2c8e97150c384015`、101,022,208 B 与 p653 bundle 一致，`--version` → `aioncore 0.2.2`；关键修复字符串命中（grep -aoc）：app.asar 内 `realtime.reconnected`=6、`WS_INBOUND_SILENCE_MS`=3、`forceReconnect`=3（BUG-150 前端，另 `mergeIncrementalMessages`/`reconcileMissedMessages` 压缩产物未按字面命中，未作为命中项）、`x-aioncore-auth-phase`=8、`removeAgent returned 404; treating as idempotent removal`=1、`csrf-token`=9；aioncore.exe 内 `ordered stream backpressure`=1、`closing connection to force resync`=1、`websocket connection closed`=1、`REALTIME_AUTH_EXPIRED`=1（BUG-150 服务端）、`AIONUI_FS_ALLOWED_ROOTS`=1（BUG-132）、`InvalidParamsSessionNotFound`=19（BUG-119）、`x-aioncore-auth-phase`=1、`gpt-5.6`=10（BUG-127 family）、`9109ee0` 命中（aionrs v0.2.18）
- 构建说明：脱离回合启动（WMI Win32_Process.Create cmd→node，`%TEMP%\p653\nsis.cmd`），`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p653`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p653`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p653\nsis.log` 含 `Build completed!`，完成标记 `nsis.exit` = `exit=0`，耗时 09:33:03→09:38:27 = 5m24s；Vite 因源码 hash 变化重新编译（577 modules transformed）；Vite `(!)` warning 10 条 + prebuild-install 2 条 warn + DEP0190 1 条（与 fork.33 记录的 10/2/1 相同）；无失败/无重试；`update-app.cmd` 已将 `pack-out-p653\win-unpacked` 加为首选（保留 p615 等回滚项）
- 未推送计数（构建时实测，本次回填提交前）：AionUi `origin/maintain/v2.2.x..HEAD` 133（本次回填提交后 134）、AionCore `origin/maintain/v2.2.x..HEAD` 35、aionrs 相对 `v0.2.18` 7 提交未升 tag

### 07:32 正式包 2.2.2-fork.33（BUG-145 P1 完成 + AionCore BUG-119/124/130/141/146/148 等修复）

- 基线：代码基线 `9b91eb2c5` / 出包提交 `430942826`（AionUi，本地，未推送）+ AionCore `5b2a7a0c`（本地，未推送；构建时工作区干净，冻结只读）+ aionrs `v0.2.18`（`9109ee0`，不升 tag）
- 内容（AionUi `46bd5f211..430942826`，105 提交 = 代码/行为 24 + docs/台账 80 + 版本号/台账提交 1）：
  - `4a23b4913` BUG-113：上下文用量环/百分比 clamp 0–100
  - `093394a50` BUG-114：退出时 pet 窗销毁与后端关闭并行
  - `1a24a9e75` BUG-064：配置原子写（temp+fsync+rename）、损坏配置备份 `.corrupt-*` 且拒绝覆盖
  - `2209e75c7` BUG-069（partial，前端侧）：aionrs error 终态清 running/active tools、replace override 不回弹 running、多段 text override 原位替换；后端 H1/H2/H3 仍待做
  - `8cf8757e7` BUG-123：tips 索引加 `tips:` 前缀 + 通用合并类型守卫，防同 msg_id tips 覆盖 text
  - `1bac63abf` + `337cfca2f` + `aed830887` BUG-143：configService 写队列/revisions/generation、退出有界排空、persistence hooks 先于 cleanup flush、windowBounds 退出前刷写、applyTheme 先持久化
  - `bd8500893` + `5e45fe847` BUG-145（P0 止血 D）：未鉴权 local 后端拒绝远程绑定（探测 401/403 JSON fail-closed）、设置页禁用远程+13 locale、旧 allowRemote 自动回滚；`install-ubuntu.sh` 改 loopback + SSH 隧道提示、`scripts/webui.ts` fail-fast；loopback 正常
  - `c74f25464` BUG-131：nvm bin 追加在用户 PATH 后（数值倒序、整项去重）
  - `f972cbb3a` + `b850e7ecd` BUG-144：web-host 就绪分块解析、崩溃 60s 窗口限流、Fetch 禁用端口校验/port=0 重试、proxy 断开销毁、stop 幂等 drain 1s、正常响应保留 backend keep-alive
  - `e167a7dc9` BUG-149：团队删除成员 `removeAgent` 404 视为幂等成功（`console.warn` 后返回，不弹 `Message.error`、roster 自动刷新、ghost tab 消失；非 404 仍重抛；单测 9 passed 报告口径；人工验证 MT-110，未真机/UI 验）
  - `92e729e94` + `eb3ef31d5` + `3f661f826` + `4908a8ec1` + `2fcf16859` + `3cbca3759` + `742371527` + `775cda43f` + `cb12d08f0` + `e550ab303` BUG-145（partial，P1 Phase 2/3 + 前端 C4 + 阻断修复）：web-host `local`/`bootstrapSecret` 选项与 env 清理/透传、代理剥离 9 禁头+真实 XFF；web-cli `local:false` + per-launch bootstrap secret、`ensureAdminPassword` 带头与升级提示；前端认证模式改密走 `/api/auth/change-password`（当前密码）并隐藏改名/QR；`4908a8ec1` 仅真实 WS 握手才 raw splice、头块严格 CRLF/裸 LF fail-closed 400、101 门控、要求 `x-aioncore-auth-phase: 1` 旧 Core 拒绝绑定、`scripts/resetpass.ts` 认证运行中 fail-fast/离线慢路径；`2fcf16859`+`3cbca3759`+`775cda43f` httpBridge 同源 WebUI `credentials:'include'`、CSRF cookie 自动 `x-csrf-token`、logout 401 刷新重试一次；`742371527`+`cb12d08f0` resetpass 抽 runner/友好错误/根 vitest 纳入 web-host 测试；`e550ab303` CSRF 边界测试与 logout 并发合并。**P1 代码实现（Phase 1+2+3+前端 C4/CSRF/中项修复）全部完成并复核通过；Phase 4 真机验收 MT-111 待本包，验收通过前不得启用 remote**。已知设计限制：Electron 跨源直连非 local 认证后端不可用（同源 WebUI 可用；桌面默认 local 不受影响）
  - 文档/台账：BUG-119/124/130/140/141/143/145/146/148/149 实施/复核记录与 BUG-145 §4.8–§4.10 复核链、BUG-140 文档记录、P5-553 设计、MT-104..111 等
- 内容（AionCore `1b1473f8..5b2a7a0c`，25 提交）：
  - `29c7e4a0` BUG-019：普通会话允许仅附件无文字消息
  - `3acfaa18` BUG-063：pi-acp auto_retry 状态文本过滤，不入正文
  - `1f8e4519` BUG-115：workspace snapshot 单文件路径限制在工作区内
  - `5f897ed7` BUG-116：远程图片重定向逐跳校验 + 仅 image/\* MIME
  - `b3b8f696` BUG-117：managed Node 归档固定 SHA-256
  - `b0d2b6c5` BUG-118：自定义 ACP Agent 按 runtime backend 判团队能力
  - `a080d7e2` + `a2d5869b` BUG-074：成员 task 被 evict 后 config-options preflight repair / TOCTOU / NotConnected 映射 / 竞态加固
  - `bf7f52a7` + `8ff27afc` BUG-120：LF/CRLF checksum 对齐 + 3 次有界循环 + 对齐事务 + `success=1` 过滤 + `.gitattributes` 锁 `*.sql text eol=lf`
  - `e8ef27bb` + `6fcce90d` BUG-140：Windows Antigravity hook 无空白/元字符路径输出无引号（补 `, ; =` 与控制字符）、不可引号路径 warn、Unix 保持引号
  - `6c8a1822` + `14e86dc0` + `6e471b9c` BUG-124（fixed，P5-579/P5-610 复核通过）：`fs/rename` 拒绝覆盖已存在目标（`AlreadyExists`/`-32006`）、symlink 对称隔离/High 修复、`hard_link` 失败回滚、L1 并发边界 `remove_source` NotFound 不再回滚删 `dst`（返回 `NotFound` 但数据保留于 dst，已确认可接受 UX 偏差）；L2 已接受、L3 记录；Unix 分支/macOS APFS/真机 UI 未验
  - `1a37b59b` + `a7635e2d` BUG-119（fixed，P5-561/P5-607 复核通过）：Cursor `session/load` InvalidParams 精确识别 `InvalidParamsSessionNotFound` + 双门禁（build 可信 verdict + 运行期 probe fail-closed）+ owner-scoped 空历史探针；L2 公共 Conflict 改固定文案（原始 reason 仅 warn）、M1 补 3 条行为测试（完整 ACP stub 不可行记后续）；M2 `persist_user_message=true` 路径有历史即拒绝重建（已知限制）；未真机 Cursor
  - `3150b0ad` + `bcece1e5` BUG-145 Phase 1 + 中项：`ensure_local_or_bootstrap_secret`、CSRF 豁免 reset-password、会话吊销、WS `verify_access`、CORS/Origin、可信 IP、能力头 `x-aioncore-auth-phase: 1`；local identity `/api/auth/user` 契约回 200、STT WebSocket origin-guard；P5-586/P5-596 独立复核通过无阻断
  - `10d91f9e` BUG-148：Codex Team MCP 只读协调工具自动批准，避免每次 elicitation；P5-588 复核通过；未真机 0.156.1
  - `de22995f` BUG-141：Antigravity spawn 默认注入 `GODEBUG=http2client=0` 与 Python UTF-8 stdio 环境；P5-593 复核通过；未真机 agy
  - `c20e4588` + `5b2a7a0c` BUG-146（fixed，P5-599/P5-612 复核通过）：idle 通知仅信号化（合并/标读/过滤，纯 idle 不启 turn）+ 任务板摘要 diff/省略/失败不提交；P5-601 修命令批次不 commit 残留 pending、命令分支清 pending；测试合计 18 条（16+2）、lib 579 条；未真机 UI/token 降幅未验
  - `8cf19687` BUG-130：Antigravity 纳入 health eviction 与干净轮次自动重放；P5-603 复核通过（低 1–5 记录）；未真机 agy
  - `4c631f31` 测试：上下文用量帧在 compact Finish 前发出（BUG-052 回归）
- aionrs 随包口径：保持 `v0.2.18`（`9109ee0`；`AionCore/Cargo.toml:69-74`、`Cargo.lock` 未变），**不升 tag**（fork.33 默认 A 方案，待里程碑统一推 `v0.2.19`）；`9109ee0..e0f9ac0` 共 7 提交（`74ec725`/`54685d9`/`084c0a5`/`de84dea`/`4fe6fa5`/`54daab6`/`e0f9ac0`）**均不随包**：BUG-135（`084c0a5`+`de84dea`）、BUG-122 `ToolPolicy::Deny`（`74ec725`+`54685d9`）与 #261 `isolated_skill_dirs`（`4fe6fa5`+`54daab6`）+ P5-547 夹具加固（`e0f9ac0`）留在 aionrs 仓；BUG-122 仍 open（AionCore 接线待 v0.2.19），BUG-135 不随本包
- 版本：根 `package.json` → `2.2.2-fork.33`（提交 `430942826`）
- AionCore bundle：本版基于干净 HEAD `5b2a7a0c` 重编到 `D:\AionUi\.build\aioncore-bundle-p615\`（不复用 p192；保留回滚点 `aioncore-bundle-p192`，其 `aioncore.exe` sha256 `4ad7433ff21d99349763a3624cb4a528d1d8f2dc18df0bd8e36e62013e3e6938` 未动）：`aioncore.exe` 100,877,824 B，sha256 `f8582d89780aac3b6bb4738c7bb825ef9cd27bd835384f70697ced4725bc9b30`；`--version` 输出 `aioncore 0.2.2`；aionrs rev `9109ee0`（二进制内命中）；plain cargo（Rust 1.95.0，`RUSTUP_HOME`/`CARGO_HOME=D:\AionUi\.tools\rust`，`CARGO_TARGET_DIR=D:/AionUi/.build/aioncore-target`，`cargo build --release`），cargo 报告 3m10s（墙钟 07:23:41→07:26:56 = 3m15s）、**0 warning**（对比 p192/fork.29 记录同为 0 warning，耗时 2m14s→3m10s）；`managed-resources` 从 p192 复制（Node 24.11.0，未重新下载）
- 安装包：`D:\AionUi\.build\pack-out-p615\AionUi-2.2.2-fork.33-win-x64.exe` 193,210,345 B（fork.32 为 193,142,488 B，+67,857 B）
- sha256：`a738c92791d8bda150f9ebd36dc18467ec79fa16c4749aa862353975388e395f`
- 迁移：45 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l`），本包无新增迁移
- 包内验证（实际输出）：latest.yml → `version: 2.2.2-fork.33`；主程序 `win-unpacked\AionUi.exe` FileVersion=`2.2.2-fork.33`、ProductVersion=`2.2.2.0`；asar `package.json` → `name=AionUi version=2.2.2-fork.33 main=./out/main/index.js`；包内 `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256 `f8582d89780aac3b6bb4738c7bb825ef9cd27bd835384f70697ced4725bc9b30`、100,877,824 B 与 p615 bundle 一致，`--version` → `aioncore 0.2.2`；关键修复命中：app.asar 内 `x-aioncore-auth-phase` ×8、`/api/auth/change-password` ×3（`change-password` ×5）、`removeAgent returned 404; treating as idempotent removal` ×1、`csrf-token` ×11；aioncore.exe 内 `x-aioncore-auth-phase` ×1、`refusing to reset the session` ×1（BUG-119）、`Task board unchanged since your last wake` ×1（BUG-146）、`GODEBUG` ×1 / `PYTHONIOENCODING` ×1（BUG-141）、`InvalidParamsSessionNotFound` ×19、`9109ee0` ×3
- 构建说明：脱离回合启动（WMI Win32_Process.Create cmd→node，`%TEMP%\p615\nsis.cmd`），`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle-p615`、`AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p615`、`AIONUI_HUB_SKIP=1`；日志 `%TEMP%\p615\nsis.log` 含 `✅ Build completed!`，完成标记 `nsis.exit` = `exit=0`，耗时 07:27:33→07:32:46 = 5m13s；Vite 因源码 hash 变化重新编译（577 modules transformed）；Vite `(!)` warning 10 条（fork.32 首轮完整构建 9 条；本版新增 1 条 `packages/web-host/src/static-server.ts` 动态/静态 import 提示，其余 9 条与 fork.32 相同），另有 prebuild-install 2 条 warn 与 DEP0190 1 条（fork.32 同类）；无失败/无重试；`update-app.cmd` 已将 `pack-out-p615\win-unpacked` 加为首选（保留 p1160 等回滚项）
- App：本轮未在构建前另存 `D:\AionUi\App` 快照（未核对 diff）；构建流程未包含任何对 App 的写入操作，未运行 `update-app.cmd`
- 未推送计数（构建时实测，本次回填提交前）：AionUi `origin/maintain/v2.2.x..HEAD` 109（本次回填提交后 110）、AionCore `origin/maintain/v2.2.x..HEAD` 25、aionrs 相对 `v0.2.18` 7 提交未升 tag

### 03:37 正式包 2.2.2-fork.32（BUG-112 附件无文字发送修复）

- 基线：代码基线 `c35a051c0` / 出包提交 `46bd5f211`（AionUi，本地，未推送）+ AionCore `1b1473f8`（构建开始时工作区干净；打包期间另一会话在 AionCore 工作区改动 5 个文件，未进入本包——bundle 复用 p192）
- 内容（AionUi `5fa191387..c35a051c0`，5 提交）：
  - `65aef806b` BUG-112：新会话页仅粘贴附件、无文字时禁用发送并显示 `guid.attachmentNeedsText` 提示（en `Type a message to send attachments` / zh `请先输入文字再发送附件`），`handleSend` 二次守卫不建空会话；无附件无文字仍可开始聊天；含 i18n 与测试
  - `c8ba3731a` websearch 文件格式化（gate）；`2adb48fdc` MT-091 CUA passed、BUG-111 verified、建档 BUG-112；`f29d2189f` BUG-112 台账与 MT-092；`c35a051c0` BUG-063 诊断档案（保持 open，未改代码）
- 版本：根 `package.json` → `2.2.2-fork.32`（提交 `46bd5f211`）
- AionCore bundle：复用 p192（AionCore 无运行时提交，未重编；sha256 `4ad7433ff21d99349763a3624cb4a528d1d8f2dc18df0bd8e36e62013e3e6938`，100,641,280 B，aionrs v0.2.18）
- 安装包：`D:\AionUi\.build\pack-out-p1160\AionUi-2.2.2-fork.32-win-x64.exe` 193,142,488 B
- sha256：`f0c810e67c1da12d900ddab970cd24ea9e4b96f1f82b8683cffe6d4e28c80eee`
- 迁移：45 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l`），本包无新增迁移
- 包内验证（实际输出）：latest.yml → `2.2.2-fork.32`；主程序 FileVersion → `2.2.2-fork.32`（ProductVersion 2.2.2.0）；asar `package.json` → `name=AionUi version=2.2.2-fork.32`；asar 内 `attachmentNeedsText` ×8、en 提示 ×4、zh 提示 ×2；包内 aioncore sha256 与 p192 一致
- 构建说明：首轮 WMI 构建（03:25:20 起，Vite 产物 03:25:49）在 electron-builder packaging 阶段因 TLS 失败（`Client network socket disconnected before secure TLS connection was established`，日志保留 `%TEMP%/aionui-fork32-nsis-attempt1.log`）；核对 electron-v37.10.3 缓存 zip 完好、代理端口可连、镜像站 200 后重试，WMI PID 53356，重试日志 `%TEMP%/aionui-fork32-nsis.log` 含 `✅ Build completed!`，完成标记 `aionui-fork32-nsis.exit` = `exit=0`，重试复用 Vite 产物（`Using cached Vite build output`），electron-builder 记录 `using cached artifact label=electron`，重试阶段约 5 分钟（app.asar 03:33:31、exit 03:37:39）
- warning：首轮完整构建 3（含 Vite chunk 提示，与 fork.31 同为 3）；重试无 Vite 阶段 2
- App：本轮未在构建前另存 `D:\AionUi\App` 快照（未核对 diff）；构建流程未包含任何对 App 的写入操作

## 2026-12-14

### 18:50 正式包 2.2.2-fork.31（BUG-111 多图预览箭头修复）

- 基线：代码基线 `423e0ec52` / 出包提交 `8525c6352`（AionUi，本地，未推送）+ AionCore `1b1473f8`（本地，未推送；相对 `35c72719` 仅新增 docs-only `AGENTS.md` 改动，运行时代码相同）
- 内容（AionUi `795ba857d..423e0ec52`，11 提交）：
  - `23dd9c1a4` BUG-111：`PreviewImageIndexProvider` 按挂载顺序给消息 `PreviewGroup` 内 `Image` 分配稠密 `0..n-1` 显式 `index`（`FilePreview`/`MessageToolGroup.ImageDisplay`，中间卸载重排并 key 重挂）；`423e0ec52` 回填修复结果与 MT-091
  - 文档：`1d7879c19` MT-090 passed（BUG-110）、`382bc9fc3` MT-089 passed（BUG-053）、`2496c5add` MT-077 passed 并建档 BUG-111、`726088e90` 更正 BUG-110 复用口径、`e48dc766a`/`eeb526d24`/`9047038c9` 用户辅助验证流程与回执格式、`f28800f9d`/`0b831c316` AGENTS 文档先行与发布一致性规则
  - `68b0d2eaa` 出包前文档口径修复：BUG-105 改为 fixed（真机已验证，2026-12-14 fork.30，MT-077 passed）并补 BUGFIXES 行；CHANGELOG fork.30 的 BUG-110 复用描述与 ISSUES/BUGFIXES 对齐
- 版本：根 `package.json` → `2.2.2-fork.31`（提交 `8525c6352`）
- AionCore bundle：复用 p192（运行时代码 HEAD 与 fork.29/fork.30 相同，未重编；sha256 `4ad7433ff21d99349763a3624cb4a528d1d8f2dc18df0bd8e36e62013e3e6938`，100,641,280 B，aionrs v0.2.18）
- 安装包：`D:\AionUi\.build\pack-out-p1150\AionUi-2.2.2-fork.31-win-x64.exe` 193,129,339 B
- sha256：`b89a9a702cc6a21bf683d9e9c482388b147ee8f5986c05e4c75c770a8804ce03`
- 迁移：45 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l`），本包无新增迁移
- 包内验证（实际输出）：latest.yml → `2.2.2-fork.31`；主程序 FileVersion → `2.2.2-fork.31`（ProductVersion 2.2.2.0）；asar `package.json` → `name=AionUi version=2.2.2-fork.31`；asar 内 `FilePreview` chunk 命中 `key:x??"standalone",index:x??void 0` ×1（fork.30 为 0），`23dd9c1a4` 修复代码已进包；包内 aioncore sha256 与 p192 一致
- 构建说明：安装包用 WMI 脱离回合的 cmd→node 进程构建，日志 `%TEMP%/aionui-fork31-nsis.log` 含 `✅ Build completed!`，完成标记 `aionui-fork31-nsis.exit` = `exit=0`，耗时 360s；前端构建 warning 3（fork.30 同为 3）；本轮无 cargo 阶段
- App：本轮未在构建前另存 `D:\AionUi\App` 快照（未核对 diff）；构建流程未包含任何对 App 的写入操作

### 06:21 正式包 2.2.2-fork.30（预览链接改新标签打开）

- 基线：代码基线 `5a0c9da26` / 出包提交 `950705307`（AionUi，本地，未推送）+ AionCore `35c72719`（与 fork.29 相同，无新提交）
- 内容（AionUi `572042d19..5a0c9da26`，本版新增 2 提交）：
  - `502652d8d` 预览链接/路径 chip 打开时改为新 tab，不再替换当前文档：`useLocalFilePreview`、`useProjectFilePreview` 两处 hook 共 4 个 `{ replace: true }` → `{ replace: false }`；来源 tab 保留；仅同一入口、同一 fileRef 键才复用并激活，`project\0…` 与 `local\0…` 跨入口不合并，tab 身份统一未实现（`preview-tab-identity.e2e.ts` 注释：前端仍未调用 ref resolver）；测试更新/新增 `previewLinkNewTab.dom.test.tsx`
  - `5a0c9da26` BUG-110 台账补充新 tab 语义
- 版本：根 `package.json` → `2.2.2-fork.30`（提交 `950705307`）
- AionCore bundle：复用 p192（AionCore HEAD 与 fork.29 相同且工作区干净，未重编；sha256 `4ad7433ff21d99349763a3624cb4a528d1d8f2dc18df0bd8e36e62013e3e6938`，100,641,280 B，aionrs v0.2.18）
- 安装包：`D:\AionUi\.build\pack-out-p1140\AionUi-2.2.2-fork.30-win-x64.exe` 193,137,877 B
- sha256：`d7de1c4b06863a5017884832f36ad262bc55ecc47aa4abf9e6e59ab29d496990`
- 迁移：45 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l`），本包无新增迁移
- 包内验证（实际输出）：latest.yml → `2.2.2-fork.30`；主程序 FileVersion → `2.2.2-fork.30`（ProductVersion 2.2.2.0）；asar `package.json` → `name=AionUi version=2.2.2-fork.30`；asar 内 `replace:!1` 4 处（fork.29 为 0），`replace:!0` 由 32 降至 28，与 4 个改动点吻合；包内 aioncore sha256 与 p192 一致
- 构建说明：安装包用 WMI 脱离回合的 cmd→node 进程构建，日志 `%TEMP%/aionui-fork30-nsis.log` 含 `✅ Build completed!`，完成标记 `aionui-fork30-nsis.exit` = `exit=0`，耗时 316s；前端构建 warning 3（fork.29 同为 3）；本轮无 cargo 阶段
- App：本轮未在构建前另存 `D:\AionUi\App` 快照（未核对 diff）；构建流程未包含任何对 App 的写入操作

## 2026-12-13

### 20:37 正式包 2.2.2-fork.29（项目浏览器相对链接修复）

- 基线：代码基线 `572042d19` / 出包提交 `a2d63a903`（AionUi，本地，未推送）+ AionCore `35c72719`（本地，未推送）
- 内容（AionUi `f4e151ec4..572042d19`，本版新增 3 提交）：
  - `d69b51540` 项目浏览器 Markdown 相对链接：project ref 用 `fileRef.relative_path` 目录解析 `./`/`../` 为同级 project ref，经 `resolvePreviewPayload` 打开；补相对 `file_path`+`workspace` 与 `file:///` 的 base 归一、越界拒绝、`[markdown-link]` debug（BUG-110）
  - `4892db1b8` BUG-110 台账；`572042d19` MT-090 手工验证项
- 内容（AionCore `e7dfad68..35c72719`，1 提交）：`35c72719` 测试加固（env 变量用例串行化、pump 超时放宽），改动均在 `#[cfg(test)]` 模块（`mod tests` / `mod pump_tests`），无运行时变化；与 p191 二进制仅 24 字节不同（PE 头/构建元数据）
- 版本：根 `package.json` → `2.2.2-fork.29`（提交 `a2d63a903`）
- 安装包：`D:\AionUi\.build\pack-out-p1130\AionUi-2.2.2-fork.29-win-x64.exe` 193,144,904 B
- sha256：`d47c3c3ffd03fbb70175bb5c643f264acc68916a60ad9cddeea6624efe80e6fd`
- 打包内 aioncore：`4ad7433ff21d99349763a3624cb4a528d1d8f2dc18df0bd8e36e62013e3e6938`（100,641,280 B；bundle p192 由 HEAD `35c72719` 重建：cargo 2m14s、0 warning；`--version` 输出 0.2.2；managed-resources 沿用 p191，node 24.11.0；二进制内 `aionrs-da6eee6deb628026\9109ee0\crates\aion…` 命中 ×127，aionrs 仍为 v0.2.18）
- 迁移：45 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l`），本包无新增迁移
- 包内验证（实际输出）：latest.yml → `2.2.2-fork.29`；主程序 FileVersion → `2.2.2-fork.29`（ProductVersion 2.2.2.0）；asar `package.json` → `name=AionUi version=2.2.2-fork.29`；asar 内命中 `d69b51540` 新增的 `[markdown-link]` debug 代码 ×2；包内 aioncore sha256 与 p192 构建产物一致
- 构建说明：安装包用 WMI 脱离回合的 cmd→node 进程构建，日志 `%TEMP%/aionui-fork29-nsis.log` 含 `✅ Build completed!`，完成标记 `aionui-fork29-nsis.exit` = `exit=0`，耗时 275s；前端构建 warning 3（fork.28 同为 3）
- App：本轮未在构建前另存 `D:\AionUi\App` 快照（未核对 diff）；构建流程未包含任何对 App 的写入操作

### 15:40 正式包 2.2.2-fork.28（上游修复批次 + aionrs v0.2.18）

- 基线：代码基线 `401ffcb16` / 出包提交 `f4e151ec4`（AionUi，本地，未推送）+ AionCore `e7dfad68`（本地，未推送）
- 内容（AionCore `5c7c934a..e7dfad68`，11 提交）：
  - `e7dfad68` aionrs 依赖升至 `v0.2.18`（rev `9109ee0d5bc5176edc210475f4e3dc508c890d5f`）；随包带入 BUG-053 子代理 Write/Edit 工作区边界（aionrs `6edbab0`，0.2.17 发布）与空终轮诊断（`6cd344a`）
  - `ad54c59c` ACP 会话后端子代理完成轮次自动投递（#4383）；`444e3c8d` 客户端 terminal 运行期间保持 turn claim（#4399）；`c902e752` 空轮不再误报登录失败（#4399）
  - `58146152`、`8c83d550` turn 诊断日志记录真实持久化值（#4399）；`bff2e989` OfficeCLI 自动安装开关（#4405）；`7629be68`、`dd049832` 空终轮/relay 延迟与 Codex elicitation 形状诊断（#4314/#4316）；`4598657c`、`f5f6aa75` 测试
- 内容（AionUi `4a59306bc..401ffcb16`，24 提交）：
  - `d5e012a12` View 菜单缩放走统一 zoom 状态；`d154cc1d6` 团队 Parallel 权限卡回填并支持 badge 跳转（#4357，BUG-075）
  - `0f8e85eba` Markdown 文档相对链接按普通锚点打开（BUG-107）；`a9d4bf679`、`1c2812cac` 工具输出本地路径变为可点击 chip（BUG-108，含带空格 Windows 路径）；`d350a6205` 预览锚点滚动限定当前视图
  - 档案与手册：`c2fd32314`（BUG-104）、`bf4647e4a`、`c544dc41d`、`db9e46971`、`d42ab83f2`、`51f99c12f`、`ca1de9c7e`、`cf5709473`、`0174563e4`、`114d41f4c`、`a8f2f7cf3`、`e2d9cb2d9`、`13b2a6bb7`、`fef83fa75`、`8bf37694e`、`401ffcb16`；测试 `2aabb2caf`
- 版本：根 `package.json` → `2.2.2-fork.28`（提交 `f4e151ec4`）
- 安装包：`D:\AionUi\.build\pack-out-p1120\AionUi-2.2.2-fork.28-win-x64.exe` 193,161,153 B
- sha256：`8e4b0e8b82091c5bd31b1e79ee7fbd650c68bb16f5908818629c389fce0d185a`
- 打包内 aioncore：`7100dbc135e0792d0d31ec498243f970b895186d9a31b669bc5bff69bd263e9f`（100,641,280 B；bundle p191 由 HEAD `e7dfad68` 重建：cargo 4m13s、0 warning；`--version` 输出 0.2.2；managed-resources 沿用 p190，node 24.11.0）
- v0.2.18 取证：`Cargo.lock` 锁定 `git+…aionrs.git?tag=v0.2.18#9109ee0d…`；构建日志逐条 `Compiling aion-… v0.2.18 (…#9109ee0d)`；包内 aioncore 命中 v0.2.16 源码中不存在的 v0.2.18 字符串 `retrying an empty final turn once with the retry prompt`、`starting a finalization turn`、`finalization turn completed` 各 ×2；app.asar 不含 Cargo 依赖信息（仅 `aionrs` 会话类型字符串），未据此判定版本
- 迁移：45 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l`），本包无新增迁移
- 包内验证（实际输出）：latest.yml → `2.2.2-fork.28`；主程序 FileVersion → `2.2.2-fork.28`（ProductVersion 2.2.2.0）；asar `package.json` → `name=AionUi version=2.2.2-fork.28`；包内 aioncore sha256 与 p191 构建产物一致
- 构建说明：安装包用 WMI 脱离回合的 cmd→node 进程构建，日志 `%TEMP%/aionui-fork28-nsis.log` 含 `✅ Build completed!`，完成标记 `aionui-fork28-nsis.exit` = `exit=0`，耗时 321s；前端构建 warning 3（fork.27 同为 3）
- App：本轮未在构建前另存 `D:\AionUi\App` 快照（未核对 diff）；构建流程未包含任何对 App 的写入操作

### 11:58 正式包 2.2.2-fork.27（上游修复批次）

- 基线：代码基线 `627affad5` / 出包提交 `4a59306bc`（AionUi，本地，未推送）+ AionCore `5c7c934a`（本地，未推送）
- 内容（AionCore `8eca7738..5c7c934a`，10 提交）：
  - `6420a61e` Claude auto mode 选项恢复；`109d882e` Antigravity Windows / verbatim 钩子路径测试；`53d17885` auto MCP 无偏好时回退 default
  - `fa41dc75` 头像 staging 上传接口、`03641245` 路由 E2E；`3e1f7ede` ACP todo 映射到 Plan 流
  - `4b4ec5a1` 空闲回收扩展到非 ACP 会话；`ae1bb7f7` 团队更换 Leader（`TEAM_ALREADY_LEADER`）；`1402e2bf` 消息搜索收紧（`keyword must be at most`）
  - `5c7c934a` 工具结果图片落盘并暴露路径（`.aionui/tool-images/`）
- 内容（AionUi `e26094756..627affad5`，20 提交）：
  - 前端：发送键可配置（`f183f7970`）、缩略图比例保持（`bc5a7a404`）、开机启动开关生效（`289b16a8a`）、UnoCSS 无效类修正（`a76825d9f` 背景 66 处、`b9ff530c3` 边框 96 处）、附件性能（`688190b33` 去冗余布局/串行上传、`9e30d707f` 缩略图限流懒加载）、头像上传前端（`6820ab507`）、生成图片渲染（`0570e9f83`）、更换 Leader 前端（`e29dd5035`、`10109acab`）、工具结果图片渲染（`ed1b0f6a7`）
  - 修复：`9686aab7b` CDP `attachedToTarget` 先于 setAutoAttach 应答（BUG-080）
  - 档案：`70481f2d9`、`120e24970`、`9b2aa5037`、`4d27a52d2`、`d2ccf082c`、`8c935b15a`、`627affad5`（BUG-096~103 等）
- 版本：根 `package.json` → `2.2.2-fork.27`（提交 `4a59306bc`）
- 安装包：`D:\AionUi\.build\pack-out-p1110\AionUi-2.2.2-fork.27-win-x64.exe` 193,153,663 B
- sha256：`4ad51103a2a88572bce529213f10b66f50877b40a7a39ce94554f6dcb490006c`
- 打包内 aioncore：`9d39511d72e0b46f6d473fa3e20a92d54ac137ca88f174a06cbf0224982e693a`（100,633,088 B；bundle p190 由 HEAD `5c7c934a` 重建：cargo 3m32s、0 warning；`--version` 输出 0.2.2；managed-resources 沿用 p189，node 24.11.0）
- 迁移：45 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l`），本包无新增迁移
- 包内验证（实际输出）：`tool-images` ×1、`agy prompt is too long` ×1、`Database WAL checkpointed at startup` ×3、`removed member's in-flight work terminalized` ×4、`compact consult` ×5、`assistant-avatars` ×4、`TEAM_ALREADY_LEADER` ×1、`keyword must be at most` ×1；latest.yml / 主程序 FileVersion / asar `package.json` 均 `2.2.2-fork.27`
- 构建说明：安装包用 WMI 脱离回合的 cmd→node 进程构建，日志 `%TEMP%/aionui-fork27-nsis.log` 含 `✅ Build completed!`，完成标记 `aionui-fork27-nsis.exit` = `exit=0`，耗时 332s；前端构建 warning 3（fork.26 同为 3）
- App：本轮未在构建前另存 `D:\AionUi\App` 快照（未核对 diff）；构建流程未包含任何对 App 的写入操作

### 04:34 正式包 2.2.2-fork.26（BUG-060 + BUG-066 + BUG-073）

- 基线：代码基线 `164cc8695` / 出包提交 `83012ae07`（AionUi，本地，未推送）+ AionCore `8eca7738`（本地，未推送）
- 内容：
  - `f0bc0e77`（AionCore）：BUG-060 移除成员的在途工作终态化默认开启（`AIONUI_TEAM_REMOVE_SLOT_RECONCILE=0` 可回滚）；日志 `removed member's in-flight work terminalized via session reconcile`
  - `7faa11b1`（AionCore）：BUG-066 Antigravity 超长 prompt 在 spawn 前快速失败（`ARGV_LENGTH_LIMIT=30000`），不截断；日志 `agy prompt is too long for a single command line`
  - `8eca7738`（AionCore）：BUG-073 启动 `quick_check` + WAL checkpoint，损坏时写可恢复副本并拒绝运行（`AIONUI_DB_STARTUP_CHECK=0` 可关）；日志 `Database WAL checkpointed at startup`、`Database startup self-check failed`
  - `164cc8695`、`8efbb4fac`（AionUi）：BUG-060/066/073 七节档案、A 类状态回填与台账
- 版本：根 `package.json` → `2.2.2-fork.26`（提交 `83012ae07`）
- 安装包：`D:\AionUi\.build\pack-out-p1100\AionUi-2.2.2-fork.26-win-x64.exe` 193,128,849 B
- sha256：`845d55762e90f30c78829160b887798fca3bf785ce330461232c871b1f4f1928`
- 打包内 aioncore：`9e7dc1759a2cbfd03c108b145ea55709ad2401f5ca0db908660b043af72791a6`（100,506,112 B；bundle p189 由 HEAD `8eca7738` 重建：cargo 3m38s、0 warning；`--version` 输出 0.2.2；managed-resources 沿用 p188，node 24.11.0）
- 迁移：45 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l`），本包无新增迁移
- 包内验证（实际输出）：`agy prompt is too long for a single command line` ×1、`Database WAL checkpointed at startup` ×3、`Database startup self-check failed` ×1、`removed member's in-flight work terminalized via session reconcile` ×4；latest.yml / 主程序 FileVersion / asar `package.json` 均 `2.2.2-fork.26`
- 构建说明：安装包用 WMI 脱离回合的 cmd→node 进程构建，日志 `%TEMP%/aionui-fork26-nsis.log` 含 `✅ Build completed!`，完成标记 `aionui-fork26-nsis.exit` = `exit=0`，耗时 332s；前端构建 warning 3（fork.25 同为 3）
- App：本轮未在构建前另存 `D:\AionUi\App` 快照（未核对 diff）；构建流程未包含任何对 App 的写入操作

### 00:03 正式包 2.2.2-fork.25（BUG-088 + BUG-089 + P5-277）

- 基线：代码基线 `506060e1d` / 出包提交 `a4d44414b`（AionUi，本地，未推送）+ AionCore `6723aec4`（本地，未推送）
- 内容：
  - `d25bbadb`（AionCore）：BUG-089 `/compact` 进程重启后恢复一次被中断的压缩；latch 按生效置位，静默失败重试预算 2 次（`compact: re-scheduling a pending compaction from a previous process`、`compact: silent failure retry budget exhausted`、`compact: terminal without a usage drop`）
  - `6723aec4`（AionCore）：P5-277 占用达到起始阈值（≥60%）后每个回合结束都询问压缩，step 默认 0
  - `9642bb2d2`（AionUi）：BUG-088 漏掉回合终态后清理团队 30s 心跳与 ACP 30s 复核的残留 running/计时器
  - `824e265e8`、`2d51ccbc0`、`9d597b80f`、`a5bfadd58`、`5a9a4b430`、`506060e1d`、`22c1841ad`：BUG-088/089 档案与 REQ-023 行为调整台账
- 版本：根 `package.json` → `2.2.2-fork.25`（提交 `a4d44414b`）
- 安装包：`D:\AionUi\.build\pack-out-p1090\AionUi-2.2.2-fork.25-win-x64.exe` 193,044,778 B
- sha256：`b673065381de5a7127313c6a7161926b1d78f7eeace4a4af78fb2ad4faecbb7c`
- 打包内 aioncore：`e2e0da7caee06900475007844105d15fdcb2355b96d3daa76a47ecc842708ea6`（100,064,256 B；bundle p188 由 HEAD `6723aec4` 重建：cargo 3m49s、0 warning；`--version` 输出 0.2.2；managed-resources 沿用 p187，node 24.11.0）
- 迁移：45 个迁移文件（`ls crates/aionui-db/migrations/*.sql | wc -l`），本包无新增迁移
- 包内验证（实际输出）：三条 compact 日志各 ×1；latest.yml / 主程序 FileVersion / asar `package.json` 均 `2.2.2-fork.25`
- 前端 BUG-088 判据：`9642bb2d2` 经 `git merge-base --is-ancestor` 确认为出包提交祖先；`out/renderer/index.html` 构建于 23:58:33（提交时间 23:20:06 之后），`app.asar` 打包于 23:59:43
- 构建说明：安装包用 WMI 脱离回合的 cmd→node 进程构建，日志 `%TEMP%/aionui-fork25-nsis.log` 含 `✅ Build completed!`，完成标记 `aionui-fork25-nsis.exit` = `exit=0`
- App：本轮未在构建前另存 `D:\AionUi\App` 快照（未核对 diff）；构建流程未包含任何对 App 的写入操作

## 2026-12-12

### 20:53 正式包 2.2.2-fork.24（BUG-076/082/061/065 + 台账）

- 基线：打包工作树代码基线 `552ba1a06` / 出包提交 `96a7fd4e9`（AionUi，本地，未推送）+ AionCore `f805debf`（本地，未推送）
- 内容：
  - AionCore `951a822f..f805debf`（4 个提交）：BUG-076 后台任务存活时保持 turn claim（新日志 `turn claim held: live background tasks outlive the prompt's Finish`，`dac6543f`）；BUG-082 antigravity 运行期切模型次回合生效（`9a7b5f0e`）；BUG-061 idle 扫描回收孤儿 agent 进程（`1558d9fc`）；BUG-065 客户端托管终端继承会话运行期环境（`f805debf`）
  - AionUi `7f07c56bc`、`f511f6e5c`、`b71b10ee8`、`552ba1a06`、`49c21c6ae`、`f79b38ad4`：BUG-061/082/076/065 修复档案、BUG-087（微信文件发送评估）与 BUG-055 并入
- 版本：根 `package.json` → `2.2.2-fork.24`（提交 `96a7fd4e9`）
- 安装包：`D:\AionUi\.build\pack-out-p1080\AionUi-2.2.2-fork.24-win-x64.exe` 193,023,336 B
- sha256：`d65342733353de29c0a82d6182bfcad4228e58a43dac73ff165fbd6911dcd1a8`
- 打包内 aioncore：`180193b538243f1897b316a971d9331e016f1caa9365cb4100cba10df46a80f9`（99,885,568 B；bundle p187 由 HEAD `f805debf` 重建：cargo 2m27s、0 warning；managed-resources 沿用 p186，node 24.11.0）
- 迁移：045 为最新（45 个迁移文件），本包无新增迁移
- 包内验证（实际输出）：`turn claim held: live background tasks` ×6、`agent status changed` ×4、`team removal: member runtime re-appeared` ×2、`stale member runtime cleanup skipped` ×4；`builtin-mcp-websearch.js` 含 `MAX_SEARCHES = 50` / `MAX_FETCHES = 50` / `local tool limit` 各 ×1；latest.yml / 主程序 FileVersion / asar `package.json` 均 `2.2.2-fork.24`
- 构建说明：安装包用 WMI 脱离回合的 cmd→node 进程构建，日志 `%TEMP%/aionui-fork24-nsis.log` 含 `✅ Build completed!`，完成标记 `aionui-fork24-nsis.exit` = `exit=0`
- 构建期间说明：另一会话在跑 `cargo test -p aionui-ai-agent --lib`（rustup 工具链、非本目标目录），按要求未终止；另有 docs-only 提交 `6f4491fdb` 于 20:48:49（打包开始后）落在 bump 之上，不改变本包内容（无代码文件变更）
- App：本轮未在构建前另存 `D:\AionUi\App` 快照（未核对 diff）；构建流程未包含任何对 App 的写入操作

### 19:18 正式包 2.2.2-fork.23（BUG-086/059/062 + BUG-081 归档）

- 基线：代码基线 `1dd77000a` / 出包提交 `d46f9356f`（AionUi，本地，未推送）+ AionCore `951a822f`（本地，未推送）
- 内容：
  - AionCore `3e42f455..951a822f`（3 个提交）：BUG-086 会话回合进行中按 working 上报（`47f86f97`）；BUG-062 回合运行中不重建成员运行时，并记录 `team member runtime reconciliation skipped: conversation turn is active`（`24594144`）；团队移除串行化并清理其存活期内的运行时，`team removal: member runtime re-appeared during teardown; killing it`（`951a822f`）
  - AionUi `3ebcfb193`：BUG-086 侧栏团队列表在 orphan turn 期间自适应轮询（idle 30s / working 3s）
  - `aba214e49`、`bd4308e15`、`9f7b5a68a`、`1dd77000a`：出包通知格式固化（AGENTS 第 18 条）、BUG-086/062 修复档案、BUG-059 档案与 BUG-081 静默恢复核对
- 版本：根 `package.json` → `2.2.2-fork.23`（提交 `d46f9356f`）
- 安装包：`D:\AionUi\.build\pack-out-p1070\AionUi-2.2.2-fork.23-win-x64.exe` 193,012,051 B
- sha256：`3d023a790edc37fa2c6a87472edd3203304ddf098bcbaedaab58da19c0d02053`
- 打包内 aioncore：`a64a6004e396f009c048df30ae843ab5d3ff31c30f424f8120c982f5b21d8691`（99,883,520 B；bundle p186 由 HEAD `951a822f` 重建：cargo 85s、0 warning；managed-resources 沿用 node 24.11.0）
- 迁移：045 为最新（45 个迁移文件），本包无新增迁移
- 包内验证（实际输出）：
  - `builtin-mcp-websearch.js`：`MAX_SEARCHES = 50` ×1、`MAX_FETCHES = 50` ×1、`local tool limit` ×1（回归）
  - `aioncore.exe`（`grep -a`）：`agent status changed` ×4、`TeamMcpRebuild` ×4、`team member runtime reconciliation skipped: conversation turn is active` ×3、`stale member runtime cleanup skipped: conversation turn is active` ×4、`team removal: member runtime re-appeared during teardown; killing it` ×2
  - 前端：`TEAM_LIST_WORKING_POLL_MS` 在 `app.asar` 0 命中（renderer minify 压缩常量名，判据改为时间链）：`3ebcfb193` 已确认为基线 `1dd77000a` 的祖先（`git merge-base --is-ancestor` 通过），`out/renderer/index.html` 构建于 19:14:18，`app.asar` 打包于 19:15:15
- 构建说明：安装包用 WMI 脱离回合的 cmd→node 进程构建，日志 `%TEMP%/aionui-fork23-nsis.log` 含 `✅ Build completed!`；完成标记 `aionui-fork23-nsis.exit` 记录 `exit=0`（改用以 `> file echo` 的写法后成功）
- App：本轮未在构建前另存 `D:\AionUi\App` 快照（未核对 diff），构建流程未包含任何对 App 的写入操作；该项为交付证据缺口

### 16:37 正式包 2.2.2-fork.22（AionCore 重建 + BUG-083/084/085 修复）

- 基线：代码基线 `6291a0f4f` / 出包提交 `c55c94de4`（AionUi，本地，未推送）+ AionCore `3e42f455`（本地，未推送）
- 内容：
  - AionCore `4aa2a488..3e42f455`（9 个提交）：BUG-083 压缩咨询在 steer 同回合消费后才发起（`6b5260d7`）、BUG-085 清空锚点时一并删除持久化 usage 快照（`3e42f455`）、codex turn 终态归属（上游 #4338）、team 移除成员在飞任务终结（#4279）、claude `.cmd` 首条规则开关（#4296）、team 固定权限默认继承（#4356）、Lark post 富文本渲染、mailbox 写锁前置（#4359）、MCP 批量导入不复活软删行
  - AionUi `5edbd7837` + `362e663f3`：BUG-084 相对链接按文档目录解析，缺失时提示 `preview.relativeLinkUnresolved`；已存在的裸文档名可点击（`BareDocFileLink`）
  - `9e37943b9`、`d45683119`、`dad1966f6`、`6748c46dc`、`89b022adc`、`51c2721e9`、`bafe63a4d`、`9c54a0dcf`、`2670d93f2`、`a3865ff85`、`6291a0f4f`：fork.21 验收、上游 open issues 入册、FEATURES/BUGFIXES 索引、BUG-083/084/085/086 台账
- 版本：根 `package.json` → `2.2.2-fork.22`（提交 `c55c94de4`）
- 安装包：`D:\AionUi\.build\pack-out-p1060\AionUi-2.2.2-fork.22-win-x64.exe` 193,005,866 B
- sha256：`e5b48f5c9d0e07b5ac97931dfb11097cdb9aba7b83d00e39e611dbefbf1cc230`
- 打包内 aioncore：`7d7ca4e1806541e88a8bc1d0d4d0162e344c9925ddd10123590247ae75618a15`（99,796,480 B；bundle p185 由 HEAD `3e42f455` 重建：cargo 3m12s、0 warning；managed-resources 沿用 node 24.11.0）
- 迁移：045 为最新（45 个迁移文件），本包无新增迁移
- 三项新代码验证（包内实测）：
  - `app.asar.unpacked/out/main/builtin-mcp-websearch.js`：`MAX_SEARCHES = 50` ×1、`MAX_FETCHES = 50` ×1、`local tool limit` ×1
  - `bundled-aioncore/win32-x64/aioncore.exe`：`compact consult: skipped` ×1（`grep -a`；本机 Git Bash 无 `strings`）
  - `app.asar`：`relativeLinkUnresolved` ×9、asar `package.json` 与主程序 FileVersion 均为 `2.2.2-fork.22`
- 构建说明：AionCore 由本地源码重建；安装包用 WMI 脱离回合的 cmd→node 进程构建，日志 `%TEMP%/aionui-fork22-nsis.log` 含 `✅ Build completed!`；完成标记文件因 cmd `0>` 重定向语义写空，构建成功以日志与产物验证为准
- App：本次未写入 `D:\AionUi\App`；本轮未另存 fork.22 前快照，与 fork.21 快照相比有 16 行差异，属用户自行更新 App（非构建写入）

### 12:03 正式包 2.2.2-fork.21（websearch 预算 50/50 + 本地额度文案）

- 基线：代码基线 `81444a9e6`（预算修复 `88a1d68fc`）/ 出包提交 `cd5b64bd2`（AionUi，本地，未推送）+ AionCore `4aa2a488b`（本轮无改动）
- 内容：
  - `88a1d68fc`：`budget.ts` 的 `MAX_SEARCHES` / `MAX_FETCHES` 由 30/20 调整为各 50 次（10 分钟滚动窗口）
  - 同提交：预算错误文案改为 `built-in web search quota exhausted: more than 50 searches/fetches per 10 minutes. This is a local tool limit, not a network failure. Wait for the window to reset or tell the user the quota is used up.`
  - `0d815639f`：台账更新（MT-068–MT-074 协议层/人工验收结果回填）
- 动机（用户实测）：旧 20 次抓取上限在连续对话中被触发后，模型误判为网络限流并改用 `ExecCommand curl` 绕过；新文案明确「本地工具额度，不是网络故障」。
- 测试：`tests/unit/mcp/websearch` 6 files / 46 passed；`tsc` exit 0
- 版本：根 `package.json` → `2.2.2-fork.21`（提交 `cd5b64bd2`）
- 安装包：`D:\AionUi\.build\pack-out-p1050\AionUi-2.2.2-fork.21-win-x64.exe` 192,976,211 B
- sha256：`3a24e1654ac2321da4d7a1a3c37e391f033b9094fe02d9a15449be3279e05cdd`
- 打包内 aioncore：`e976a10d652d54178e8d04bc199473d2f456574bbff760b83e6addc5ea26957c`（4aa2a488 本地构建，99,712,000 B；二次构建 1.59s 无重编）
- 包内验证：`app.asar.unpacked/out/main/builtin-mcp-websearch.js`（22,436 B，11:59 重新生成）含 `var MAX_SEARCHES = 50; var MAX_FETCHES = 50;` 与 `This is a local tool limit, not a network failure.`；asar `package.json` 与主程序 FileVersion 均为 `2.2.2-fork.21`；内置 aioncore 非空
- 构建说明：首轮构建进程随回合结束被回收（node 子进程被清），最终用 WMI `Win32_Process.Create` 启动脱离回合的 cmd→node 完成构建；`build-with-builder` 重跑 electron-vite 与 `build-mcp-servers.js`，out/ 原位重建，无 tmp 残留；未触碰 `D:\AionUi\App`（2561 文件快照 diff=0）
- 人工验收：MT-075（第 51 次抓取返回 `budget_exceeded` 与新文案）
- 说明：代码事实 + 单测；**未真机验证**。

### 11:41 正式包 2.2.2-fork.20（REQ-032 内置联网搜索 MCP + 复核/死锁/中止契约修复）

- 基线：代码基线 `2b7f49010` / 出包提交 `de20866a1`（AionUi，本地，未推送）+ AionCore `4aa2a488b`
- 内容：
  - REQ-032 websearch v0：`b29aeba39..d63503288`（9 个提交）——内置 MCP `aionui-websearch`，`web_search`/`web_fetch`，后端降级链（自建 SearXNG → Bing HTML → DDG/Jina 可选），预算/并发/SSRF/untrusted 标注
  - 交叉复核修复（P5-220，7 项 Important）：`163eb7600` / `3a28e5e6e` / `ae0b76d0f` / `3cedcb99d` / `f1590b32f`
  - 死锁修复（P5-221，Critical）：`becb0768b`——`createSemaphore` 双重计数导致第二轮并发永久挂起；P5-221 工程师用真实模块复测「修复前 round2/3 挂起、修复后三轮 peak=3 全过」（**工程师结论转述，本条目未独立复测**）
  - 中止错误契约：`b36ee44d5`——`web_fetch` 正文读取被中止时返回 `fetch_failed`
- 测试：9 files / 60 passed；`tsc` exit 0
- 版本：根 `package.json` → `2.2.2-fork.20`（提交 `de20866a1`）
- 安装包：`D:\AionUi\.build\pack-out-p1040\AionUi-2.2.2-fork.20-win-x64.exe` 192,986,419 B
- sha256：`0555c0f5d57c6bcbb0c3d85b2542213235b345aaa454cadf9a0fcf8bf7e5b432`
- 打包内 aioncore：`e976a10d652d54178e8d04bc199473d2f456574bbff760b83e6addc5ea26957c`（4aa2a488 本地构建，99,712,000 B；二次构建 1.37s 无重编）
- 包内验证：`app.asar.unpacked/out/main/builtin-mcp-websearch.js` 存在（22,226 B，与 `electron-builder.yml` 的 asarUnpack 规则匹配）；asar `package.json` 版本 `2.2.2-fork.20`；内置 aioncore 非空可执行
- 构建说明：`bun run package` 会清空 `out/`，正式打包由 `build-with-builder.js` 重新执行 electron-vite 与 `build-mcp-servers.js`，最终包内 websearch 产物以 unpacked 实测为准；`out/` 与 `.build-hash` 原位刷新，无 tmp 残留；未设 `AIONUI_BUILD_OUT_DIR`；未触碰 `D:\AionUi\App`（2561 文件快照 diff=0）
- 人工验收：MT-068（MCP 默认勾选与工具注入）、MT-069–MT-074（并发不死锁、软删不复活、untrusted 标注、20 s 超时、5 MB 中止、`fetch_failed` 契约）
- 说明：以上均为代码事实 + 单测，**未真机验证**（真机验证由 P5-224 负责）。

### 03:57 正式包 2.2.2-fork.19（REQ-009 诊断/写保护/首条注入 + generated 只读）

- 基线：`c0e69fe7c`（AionUi，版本号提交）+ AionCore `4aa2a488`（均为本地 HEAD）
- 内容：
  - `58104736`（AionCore）：REQ-009 建议未达输入框的二分诊断日志（`reply suggestion skipped: turn still active` / `reply suggestion forwarded out of turn`）
  - `e29eac91`（AionCore）：generated 助手（`bare:<agent>` / source=generated）拒绝规则/技能写删，报 `Cannot write/delete rule|skill for a generated assistant`；读仍允许
  - `4aa2a488`（AionCore）：`AIONUI_ASSISTANT_RULES_FIRST_MESSAGE`（默认关）首条用户消息携带助手规则
  - `8bebca2b2`（AionUi）：generated 助手规则只读 + 托管提示文案「该助手的规则由应用管理，不可编辑…」
  - `97fd757c`、`63df5345`、`3fe13692d`：门禁输出重定向与「每仓每里程碑一次全量门禁」说明
- 版本：根 `package.json` → `2.2.2-fork.19`（提交 `c0e69fe7c`）
- 安装包：`D:\AionUi\.build\pack-out-p1030\AionUi-2.2.2-fork.19-win-x64.exe` 192,969,921 B
- sha256：`7a50ebe6a74cb09755770d52697c92da5f4d510fe0487972b6d6b977b02ce42d`
- 打包内 aioncore：`30a303ab77a7e5c7503dcc6364f10b8adb974a4b058a5f3a71bdfccd3aa417e6`（4aa2a488 本地构建；首编 3m23s 0 warning，二次构建 1.13s 无重编）
- 迁移：045 为最新（45 个迁移文件），本包无新增迁移
- 静态抽查：aioncore 新增字符串均 0→1（`Cannot write rule for a generated assistant`、`AIONUI_ASSISTANT_RULES_FIRST_MESSAGE`、`reply suggestion skipped: turn still active`、`reply suggestion forwarded out of turn`）；asar `package.json` 版本 `2.2.2-fork.19`，新提示文案出现 2 次
- 构建脚本路径核对：未设 `AIONUI_BUILD_OUT_DIR`，`out/` 与 `out/.build-hash` 原位刷新（03:52–03:53），无 `.tmp-out-backup-*`，日志路径错误 0 处，产物写入 `pack-out-p1030`（p1020 未覆盖）
- 构建说明：打包前确认两仓工作区干净、HEAD=AionCore `4aa2a488` / AionUi `c0e69fe7c`、无残留编译进程；确认构建无重编，产物与提交一致；cargo 0 warning，前端仅 4 条已知 esbuild `use client` 警告
- 未触碰 `D:\AionUi\App`：构建前后 2561 个文件 sha256 快照 diff 为空
- 耗时：03:48 版本提交 → 03:57 出包（约 9m30s）
- 人工验收：MT-066（generated 只读）、MT-067（首条注入开关）

## 2026-12-11

### 22:34 正式包 2.2.2-fork.18（BUG-052 aionrs 用量帧改用当前占用 + BUG-051 测试隔离）

- 基线：`8ce2ba0ae`（AionUi，版本号提交）+ AionCore `390a4f06`（均为本地 HEAD，未推送）
- 内容：
  - `390a4f06`（AionCore）：BUG-052 aionrs 用量帧改用 `AgentEngine::context_status()` 的当前上下文占用与窗口（压缩后会下降），不再用会话累计 `AgentResult.usage`；压缩回合 provider token 为 0 时，只要占用估算存在仍发帧
  - `96a5134ff`（AionUi）：BUG-051 测试通过 `AIONUI_BUILD_OUT_DIR` 隔离到临时目录；`build-with-builder.js` 7 处路径统一走 `resolveBuildOutDir()`，默认仍解析到仓库 `out/`
  - `494a698cb`、`2ce16460b`、`28991b6a3`、`e5f4f1277`：BUG-013/REQ-023/REQ-028/REQ-030/BUG-051/BUG-052 台账
- 版本：根 `package.json` → `2.2.2-fork.18`（提交 `8ce2ba0ae`）
- 安装包：`D:\AionUi\.build\pack-out-p1020\AionUi-2.2.2-fork.18-win-x64.exe` 192,963,608 B
- sha256：`2a969c5b20d93f0185f390350fa85b3d76febc7c2b9ca3c17fcc8ac9b38be75e`
- 打包内 aioncore：`c86cac252698a897b340bbd6f7bbcd993ba09f91aa7e3bf37452741fa9852474`（390a4f06 本地构建；首编 2m04s 0 warning，二次构建 1.17s 无重编）
- 迁移：045 为最新（45 个迁移文件），本包无新增迁移
- 静态抽查：aioncore `context_usage` 9→10、`context_window` 2→3（新增 tracing 字段）、`acp_context_usage` 2→2
- 构建脚本路径核对（96a5134ff 后首次真实构建）：未设 `AIONUI_BUILD_OUT_DIR` 时 `out/` 与 `out/.build-hash` 原位刷新（22:30），无 `.tmp-out-backup-*` 残留目录，打包日志无 ENOENT/路径不存在错误零处，产物正确写入 `pack-out-p1020`
- 构建说明：打包前确认两仓工作区干净、HEAD=AionCore `390a4f06` / AionUi `8ce2ba0ae`、无残留编译进程；确认构建无重编，产物与提交一致；cargo 0 warning，前端仅 4 条已知 esbuild `use client` 警告
- 未触碰 `D:\AionUi\App`：构建前后 2561 个文件 sha256 快照 diff 为空
- 耗时：22:27 版本提交 → 22:34 出包（约 7m43s）
- 人工验收：MT-065（BUG-052）

### 22:13 正式包 2.2.2-fork.17（REQ-028 渠道分条推送，开关默认关）

- 基线：`7d94f2551`（AionUi，版本号提交）+ AionCore `1b7ef8d1`（均为本地 HEAD，未推送）
- 内容：
  - `1b7ef8d1`（AionCore）：REQ-028 每个 app 文本气泡投递一条 IM 消息，受 `AIONUI_CHANNEL_SEGMENTED_DELIVERY` 控制（未设置/非真值即单条合并，默认关）；出站按气泡切段、超过 8 段并入最后一段、拼接校验不通过回退单条；入站 `SegmentBreak` 映射
  - `891f182d`（AionCore）：P5-208 锁定 force_kill 缺失进程的 locale 无关路径
  - `cd17089cc..17dbad320`（AionUi）：BUG-028/029/030/031、BUG-032、BUG-053、REQ-027/028 台账
- 版本：根 `package.json` → `2.2.2-fork.17`（提交 `7d94f2551`）
- 安装包：`D:\AionUi\.build\pack-out-p1010\AionUi-2.2.2-fork.17-win-x64.exe` 192,975,250 B
- sha256：`a9f8c972b6a9cd98ad84e989110aa1dca901479a2b64d25fdd364ffeda473b97`
- 打包内 aioncore：`8b8017d73b89d6a1b0920c9138a6ca92a600eeae22cc8eafe3be0b6d17f7d85c`（1b7ef8d1 本地构建；首编 3m28s 0 warning，二次构建 1.11s 无重编）
- 迁移：045 为最新（45 个迁移文件），本包无新增迁移
- 静态抽查：aioncore `AIONUI_CHANNEL_SEGMENTED_DELIVERY` 0→1（相对 fork.16）；默认关由 `feature_flags.rs:17-23` 保证（未设置/空/非真值均 false）；未发现启动期打印该开关状态的日志，运行期默认关只能按代码路径确认
- 构建说明：打包前确认两仓工作区干净、HEAD=AionCore `1b7ef8d1` / AionUi `7d94f2551`、本人无残留编译进程；构建期间另有会话运行 `cargo test -p aionui-conversation --lib channel_segments`（debug target，未触碰 release 产物）；确认构建无重编，产物与提交一致
- 未触碰 `D:\AionUi\App`：构建前后 2561 个文件 sha256 快照 diff 为空
- 耗时：22:04 版本提交 → 22:13 出包（约 9m27s）
- 人工验收：MT-064（REQ-028）

### 21:34 正式包 2.2.2-fork.16（压缩后用量刷新提示 + 渠道段幂等 + 钩子测试）

- 基线：`2b17ba781`（AionUi，版本号提交）+ AionCore `d74e22bc`（均为本地 HEAD，未推送）
- 内容：
  - `d74e22bc`（AionCore）：P5-205 `deliver_segments` 对同一回合、同一群、同一文本在 2s 窗口内去重（发送成功后才记录，重试本身不被吞；跳过记 info `duplicate channel segment suppressed within dedup window`）；Lark `send_card` 成功记 `chat_id`+`message_id`（不记录卡片正文）
  - `43fbccbe`、`8e6f254d`（AionCore）：P5-200 `.bat` 钩子空格路径用例与 `.ps1` 保持裸 `-File` 的原因记录
  - `26b9edc7`（AionCore）、`eca2c9bcd`（AionUi）：门禁硬约束 `scripts/gate-push.ps1`（可见进度窗口 + 退出码透传 + `just push` 守卫）
  - `9a0451d6b`（AionUi）：BUG-045 压缩后把 ACP 用量标 stale，指示器显示「用量刷新中…」，下一帧覆盖后恢复
  - `652a4dd94`、`3ce8d1cd9`：BUG-051 台账、BUG-038/039/045/052 状态
- 版本：根 `package.json` → `2.2.2-fork.16`（提交 `2b17ba781`）
- 安装包：`D:\AionUi\.build\pack-out-p1000\AionUi-2.2.2-fork.16-win-x64.exe` 192,980,412 B
- sha256：`806ac785a1de6a816ec25168322ba13bb04850f864f9bc726b7ddd8db5306a8e`
- 打包内 aioncore：`1783c9b3ae0bb2e54d948a1a0bdaf8d74be889c02fc7da883035485052fc35d5`（d74e22bc 本地构建；首编 2m35s 0 warning，二次构建 1.11s 无重编；比 fork.15 的 `0a118776` 大 11,264 B）
- 迁移：045 为最新（45 个迁移文件），本包无新增迁移
- 静态抽查：aioncore `channel segment delivered` 0→1、`duplicate channel segment suppressed within dedup window` 0→1、`lark` 75→76；`SegmentDeduper` 0/0（release 不保留类型名，按事实记录）；asar `package.json` 版本 `2.2.2-fork.16`，`usageStale` 0→2、`COMPACTION_COMPLETED` 4→5、`contextUsage.refreshing` 0→3、中文「用量刷新中…」0→2、「上下文已压缩，用量将在下一轮后更新。」0→2
- 构建说明：打包前两次确认工作区干净、HEAD=AionCore `d74e22bc` / AionUi `2b17ba781`、无残留编译进程；确认构建无重编，产物与提交一致；cargo 0 warning，前端仅已知 esbuild `use client` 警告
- 未触碰 `D:\AionUi\App`：构建前后 2561 个文件 sha256 快照 diff 为空
- 耗时：21:26 版本提交 → 21:34 出包（约 8m27s）
- 人工验收：MT-062（BUG-045）、MT-063（BUG-023）

### 18:14 正式包 2.2.2-fork.15（BUG-049 aionrs 上下文用量指示器）

- 基线：`3ab160213`（AionUi，版本号提交）+ AionCore `07e96a3f`（与 fork.14 相同，无新提交；均为本地 HEAD，未推送）
- 内容：
  - `f27b57be4`（AionUi）：BUG-049 aionrs 消费实时 `acp_context_usage` 帧（后端在 Finish 前发出、Finish 不带 usage），换算为 `ContextUsageIndicator` 载荷；无真实 context window 时保持空心环 + 原始 token，不按猜测分母显示百分比；usage 帧同时写入 extra 快照
  - `33e68ce0b`（AionUi）：BUG-049 根因记录，BUG-050 / REQ-031 标 verified
- 版本：根 `package.json` → `2.2.2-fork.15`（提交 `3ab160213`）
- 安装包：`D:\AionUi\.build\pack-out-p990\AionUi-2.2.2-fork.15-win-x64.exe` 192,977,193 B
- sha256：`f243a32d956b38a895d9ba31c8d95e7472bb0f34ebd25daaf42479f060a7f455`
- 打包内 aioncore：`0a11877679400173da610c6014ff3ee8cfa9bbd86194a691d8d33c49d4f189af`（07e96a3f；与 fork.14 相同，二次构建 1.34s 无重编）
- 迁移：045 为最新（45 个迁移文件），本包无新增迁移
- 静态抽查：asar `package.json` 版本 `2.2.2-fork.15`；`acp_context_usage` 3→4（新增点在 `AionrsChat` chunk；`AcpChat` 2 + `index` 1 未变），`thought_tokens`/`cached_read_tokens`/`cached_write_tokens` 均 3→4；`context-usage-indicator` 类名=1 且 `AionrsChat` chunk 引用其所在共享 chunk；`ContextUsageIndicator` 标识符=0（打包压缩后不保留原标识符）
- 构建说明：打包前两次确认工作区干净、HEAD=AionCore `07e96a3f` / AionUi `3ab160213`、无残留编译进程；确认构建无重编，产物与提交一致；cargo 0 warning，前端仅已知 esbuild `use client` 警告
- 未触碰 `D:\AionUi\App`：构建前后 2561 个文件 sha256 快照 diff 为空，顶层 20 项一致
- 耗时：18:08 版本提交 → 18:14 出包（约 6 分钟）
- 人工验收：MT-061（BUG-049）；MT-059、MT-060 已在 fork.14 用户实测通过，本轮同步台账

### 17:55 正式包 2.2.2-fork.14（REQ-031 行内路径复制 + BUG-050 团队状态圆点）

- 基线：`b0eb62f76`（AionUi，版本号提交）+ AionCore `07e96a3f`（均为本地 HEAD，未推送）
- 内容：
  - `07e96a3f`（AionCore）：P5-185 `GET /api/teams/:id` 快照叠加调度器实时状态（与 MCP `team_members` 同源，无运行会话时 status 缺省不报错）；`team.agentStatusChanged` 补 info 级日志便于生产审计
  - `6861ecbd6`（AionUi）：BUG-050 挂载、SWR 刷新、`realtime.reconnected` 时按快照重建 `statusMap`；`status_from_backend` 标记避免无 status 快照覆盖 WS 值
  - `7d0735945`（AionUi）：REQ-031 行内路径右键菜单新增「复制路径」「复制相对路径」，相对基准=项目根、`/` 分隔符、无根置灰并 tooltip 说明
  - `aa79cd6f0`：REQ-031/BUG-050 文档与台账
- 版本：根 `package.json` → `2.2.2-fork.14`（提交 `b0eb62f76`）
- 安装包：`D:\AionUi\.build\pack-out-p980\AionUi-2.2.2-fork.14-win-x64.exe` 192,979,493 B
- sha256：`b62a1713af4c6462fa5f14fc8a70cbd9cb4515febca22826411424ea955fe6e3`
- 打包内 aioncore：`0a11877679400173da610c6014ff3ee8cfa9bbd86194a691d8d33c49d4f189af`（07e96a3f 本地构建；首编 2m27s 0 warning，二次构建 1.21s 无重编；比 fork.13 的 `e7876488` 大 72,192 B）
- 迁移：045 为最新（45 个迁移文件），本包无新增迁移
- 静态抽查：aioncore 含 `team.agentStatusChanged`=1（日志字面量与事件名链接期合并去重）、`assistant-rules-status`=1；asar `package.json` 版本 `2.2.2-fork.14`，含 `copyRelativePathUnavailable`=9、`status_from_backend`=2、`team.agentStatusChanged`=2、`realtime.reconnected`=6，中文「无法确定项目根，不能生成相对路径」=2
- 构建说明：打包前两次确认工作区干净、HEAD=AionCore `07e96a3f` / AionUi `b0eb62f76`、无残留编译进程；确认构建无重编，产物与提交一致；cargo 0 warning，前端仅已知 esbuild `use client` 警告
- 未触碰 `D:\AionUi\App`：构建前后 2561 个文件 sha256 快照 diff 为空，顶层 20 项一致
- 耗时：17:47 起，17:55 打包完成（约 8 分钟）
- 人工验收：MT-059（REQ-031）、MT-060（BUG-050）

## 2026-12-10

### 23:44 正式包 2.2.2-fork.13（REQ-030 助手规则热编辑）

- 基线：`f44b3827f`（AionUi，版本号提交）+ AionCore `c923c182`（均为本地 HEAD，未推送）
- 内容：
  - `c923c182`（AionCore）：REQ-030 规则编辑同步进助手快照并暴露重载状态——`/api/conversations/{id}/assistant-rules-status`；快照 upsert 失败重试一次、失败保留旧 `extra` 不让 revision 领先内容
  - `a741b347c`（AionUi）：运行期规则状态徽标 + 内置助手只读原因提示
  - `92a298467`、`9b96483e0`：REQ-030 文档、REQ-029 暂缓记录
- 版本：根 `package.json` → `2.2.2-fork.13`（提交 `f44b3827f`）
- 安装包：`D:\AionUi\.build\pack-out-p970\AionUi-2.2.2-fork.13-win-x64.exe` 192,952,548 B
- sha256：`32e18e2d33cc8353a457dffbcbbedc9597ca3890f3348ef069df18f6e14c226b`
- 打包内 aioncore：`e7876488b68988bd04b05821fece926a9e770d6656192e3d109effaea017d408`（c923c182 本地构建；确认构建 1.11s 无重编）
- 迁移：046=0、045=6（字符串计数；数据库保持 45）
- 静态抽查：aioncore 含 `/api/conversations/{id}/assistant-rules-status`=1、`assistant rules: snapshot upsert failed; retrying once`=1；asar 含 `assistant-rules-status`=5、`assistantRulesStatus`=13；asar 版本 `2.2.2-fork.13`
- 构建说明：打包前两次确认工作区干净、HEAD=c923c182；确认构建无重编，产物与提交一致
- 未触碰 `D:\AionUi\App`：构建前后 87 项快照 diff 为空
- 人工验收：MT-058（规则热编辑状态）

### 18:39 正式包 2.2.2-fork.12（BUG-047 + BUG-048 合并包）

- 基线：`2743194d3`（AionUi，版本号提交）+ AionCore `5ad35261`（均为本地 HEAD，未推送）
- 内容：
  - `e0862997` 及之前（AionCore）：BUG-047 渠道投递限定 REST/external turn（继承 fork.11）
  - `5ad35261`（AionCore）：BUG-048 任务通知仅在执行后接受——`maybe_notify_task_owner` 绑定 task_id，event_loop 作 ack 排除与 Retry/Escalate 判定；未执行时重投一次；日志 `task notice replied without execution; re-delivering once`
- 版本：根 `package.json` → `2.2.2-fork.12`（提交 `2743194d3`）
- 安装包：`D:\AionUi\.build\pack-out-p960\AionUi-2.2.2-fork.12-win-x64.exe` 192,943,020 B
- sha256：`b6ac5d9b90aa48f9cb63dfec3e487cc5bf45baa4805c5b9a7567f18094ec4aed`
- 打包内 aioncore：`83e84b3e184bceace0721cfc4add4b91370c17216d8a79008edb209a20d44b24`（5ad35261 本地构建；确认构建 1.67s 无重编）
- 迁移：046=0、045=6（字符串计数；数据库保持 45）
- 静态抽查：aioncore 含 `task notice replied without execution; re-delivering once`=1（BUG-048）、`origin not deliverable to a channel chat; dropping`=1（BUG-047）；asar 版本 `2.2.2-fork.12`
- 构建说明：打包前两次确认工作区干净、HEAD=5ad35261；确认构建无重编，产物与提交一致
- 未触碰 `D:\AionUi\App`：构建前后 87 项快照 diff 为空
- 人工验收：MT-056（渠道回推，fork.11 起）、MT-057（任务通知执行验收）

### 18:18 正式包 2.2.2-fork.11（BUG-047 渠道回推 + BUG-046 steer 加固）

- 基线：`6ae3b9610`（AionUi，版本号提交）+ AionCore `e0862997`（均为本地 HEAD，未推送）
- 内容：
  - `9f4ce944`+`7022c169`（AionCore）：BUG-046 steer 在入队时机触发；steer 未确认时保持队列路径完整
  - `e275a7e6`（AionCore）：所有非 inbound 回合投递到绑定渠道会话（orphan relay 挂载）
  - `e0862997`（AionCore）：渠道投递限定 REST 与 external turn；team-mailbox 回合不外出（日志 `origin not deliverable to a channel chat; dropping`）
  - `659375e1d`（AionUi）：steered 发送显示「已插入」提示
  - `a76efd5fa`、`6288d0b8e`：BUG-046/047/048 文档
- 版本：根 `package.json` → `2.2.2-fork.11`（提交 `6ae3b9610`）
- 安装包：`D:\AionUi\.build\pack-out-p950\AionUi-2.2.2-fork.11-win-x64.exe` 192,937,379 B
- sha256：`46d87e9ff75f5f8dc9792fef727ebfb0ade759fc32feaef2b674adefeded8563`
- 打包内 aioncore：`890fa9a883080176903367d77ec107c4257a43a356c1fb32d127f97d87893619`（e0862997 本地构建；确认构建 1.25s 无重编，源码一致）
- 迁移：046=0、045=6（字符串计数；数据库保持 45）
- 静态抽查：aioncore 含 `origin not deliverable to a channel chat; dropping`=1、`mid-turn delivery into an outlet-delivered turn...`=1；asar 含 `team.childTurnSteered`=1；asar 版本 `2.2.2-fork.11`
- 构建说明：构建期间 `orchestrator.rs` 曾被外部误改后回退；打包前两次确认工作区干净、HEAD=e0862997，确认构建无重编，产物与提交一致
- 未触碰 `D:\AionUi\App`：构建前后 87 项快照 diff 为空
- 人工验收：MT-056（渠道绑定会话回推飞书）

### 12:17 正式包 2.2.2-fork.10（BUG-046 团队消息 steer 插队 + 前端 steered）

- 基线：`3630a8d2a`（AionUi，版本号提交）+ AionCore `e3e902ab`（均为本地 HEAD，未推送）
- 内容：
  - `5aaa8350`（AionCore）：BUG-046 团队消息插队（steer，仅 teammate）——mailbox 批次可并入运行中的 teammate 回合；日志 `team mailbox batch steered`
  - `32efd753b`（AionUi）：处理 `team.childTurnSteered` 事件与 `"steered"` 子回合状态
  - `c6ec4f413`/`e3e902ab`：AGENTS 非里程碑禁止推送规则（不影响产物）
- 版本：根 `package.json` → `2.2.2-fork.10`（提交 `3630a8d2a`）
- 安装包：`D:\AionUi\.build\pack-out-p940\AionUi-2.2.2-fork.10-win-x64.exe` 192,922,197 B
- sha256：`9cb0d04a40b07f2885dde9c7735359872f2618606ad75bdc59d3aaf650f406c7`
- 打包内 aioncore：`47a92a5950c7904cad673b3a66747bf634988245f41f1045909c2a049de589e9`（e3e902ab 本地构建，与 release 产物一致）
- 迁移：046=0、045=6（字符串计数；数据库保持 45）
- 静态抽查：aioncore 含 `team mailbox batch steered`=1、`childTurnSteered`=1；`try_steer_turn` 为函数名（release 剥离）；asar 含 `team.childTurnSteered`=1；asar 版本 `2.2.2-fork.10`
- 构建说明：p152 managed-resources + 新二进制组装 `aioncore-bundle-p157`，跳过 nodejs.org 下载；打包 exit 0 / 363s
- 未触碰 `D:\AionUi\App`：构建前后 87 项快照 diff 为空
- 人工验收：MT-055（团队 steer 插队）

### 09:52 正式包 2.2.2-fork.9（BUG-044 前端过滤 + BUG-045 提示）

- 基线：`6864086f4`（AionUi，版本号提交）+ AionCore `822f5cd3`
- 内容：
  - `3e88f8c12`（AionUi）：BUG-044 前端过滤 `origin=team_mailbox` 的回合通知（fork.8 未含此提交）
  - `822f5cd3`（AionCore）：BUG-045 CLI 完成压缩后回传 `COMPACTION_COMPLETED` 提示码
  - `05ac9e339`（AionUi）：`conversation.agentTip.codes.COMPACTION_COMPLETED` 13 语言文案
  - `016b383cc`、`687cd2952`、`2131cb1af`：BUG-043/044/045 文档、oxfmt 修复与 AGENTS 第 14 条（文档提交前先 oxfmt）
- 版本：根 `package.json` → `2.2.2-fork.9`（提交 `6864086f4`）
- 安装包：`D:\AionUi\.build\pack-out-p930\AionUi-2.2.2-fork.9-win-x64.exe` 192,922,475 B
- sha256：`7a067f7eba4cdd7934f991a54ab660221548a51f28bcb2f40678a76aa10d8d03`
- 打包内 aioncore：`5e7ef55554a58fa08616a2e1a23e8470bf264cde0c5fc393ef6d40ad2bd5021e`（822f5cd3 构建，与 release 产物一致）
- 迁移：046=0、045=6（字符串计数；数据库保持 45）
- 静态抽查：aioncore 含 `COMPACTION_COMPLETED`=1、`team_mailbox`=15、`compact consult: preempted by a user message`=2；asar 含 `team_mailbox`=1、`COMPACTION_COMPLETED`=4；asar 版本 `2.2.2-fork.9`
- 构建说明：p146 managed-resources + 新二进制组装 `aioncore-bundle-p152`，跳过 nodejs.org 下载；打包 exit 0 / 383s
- 未触碰 `D:\AionUi\App`：构建前后 87 项快照 diff 为空
- 人工验收：MT-054（压缩完成提示）、MT-052（TeamMailbox 通知过滤，fork.8 起待验）

### 08:33 正式包 2.2.2-fork.8（BUG-043 + BUG-044 + 门禁可见性）

- 基线：`b34f287ac`（AionUi，版本号提交）+ AionCore `0c2e2b22`
- 内容（AionCore `aecca8cd..0c2e2b22`）：
  - `5766fa31`：BUG-043 用户插话不再卡住进行中的压缩咨询——抢占后跳过 Cancel、结算当前回合并释放；日志 `compact consult: preempted by a user message`
  - `0c2e2b22`：BUG-044 回合 origin 进入 stream 帧与 `turn.completed`（`team_mailbox` 等来源可被前端识别）
  - `27573f3d`：P5-143 门禁阶段标记 + 规则
- 内容（AionUi `3e88f8c12`）：BUG-044 前端过滤 TeamMailbox 回合通知；`99b29eb45`/`ed1a015e7` 门禁可见性与单机串行门禁规则
- 版本：根 `package.json` → `2.2.2-fork.8`（提交 `b34f287ac`）
- 安装包：`D:\AionUi\.build\pack-out-p920\AionUi-2.2.2-fork.8-win-x64.exe` 192,915,996 B
- sha256：`f03ba8b738e8eb13f15632f6fd135aaadbab79584046926bd19163710ff646e3`
- 打包内 aioncore：`90fb69dc88d1c8ddf13e419a26affbdf3251b00d771cdc4d01973fff3dca469a`（0c2e2b22 构建，与 release 产物一致）
- 迁移：046=0、045=6（字符串计数；数据库保持 45）
- 静态抽查：`team_mailbox`=15、`compact consult: preempted by a user message`=2；`turn.completed` 由编译器立即数拼装（`turn.com` + `ompleted`），源码位置 `runtime_completion.rs:99`；asar 版本 `2.2.2-fork.8`
- 构建说明：再次用既有 managed-resources（Node 24.11.0）+ 新二进制组装 `aioncore-bundle-p146`，跳过 nodejs.org 下载；打包 exit 0 / 378s
- 未触碰 `D:\AionUi\App`：构建前后 87 项快照 diff 为空
- 人工验收：MT-052（TeamMailbox 通知过滤）、MT-053（插话不卡死咨询）

### 01:43 正式包 2.2.2-fork.7（BUG-040 + usage + 端口超时 + P5-131）

- 基线：`65e14e956`（AionUi，版本号提交）+ AionCore `aecca8cd`
- 内容（AionCore `91d2b0c6..aecca8cd`，6 个提交）：
  - `a9068865`：BUG-040 外部触发的回合输出经统一出站路径投递到渠道（日志 `external turn delivered to channel`）
  - `0bd52c72`：BUG-037 aionrs 回合产生 usage，界面可显示 token 数（无 context_window 时压缩咨询仍不激活）
  - `db08b159`：BUG-036 端口探测加 250ms connect 超时 + 15s 墙钟 deadline，超时测试不再拖尾
  - `08a071be`：P5-125/P5-131 只对已持久化消息 arm background start
  - `f17dbc9d`、`aecca8cd`：相关测试顺序对齐、替换不稳定的 1ns 超时用例
- 版本：根 `package.json` → `2.2.2-fork.7`（提交 `65e14e956`）
- 安装包：`D:\AionUi\.build\pack-out-p910\AionUi-2.2.2-fork.7-win-x64.exe` 192,929,765 B
- sha256：`25074925efce0d4147c1127e0bebb069718db050cd77118a00911f05c812bc90`
- 打包内 aioncore：`1e0fc5f9a856b2625a06888a68eaf69e675e3b02e1cc4e44b77829d9c69e3e7a`（aecca8cd 构建，与 release 产物一致）
- 迁移：046=0、045=6（字符串计数；数据库保持 45）
- 静态抽查：打包内 aioncore 含 `external turn delivered to channel`=1、`AcpContextUsage`=7、`connect_timeout`=13；行为验证 `cargo test -p aionui-office port_timeout_on_no_listener` 由 307s 降至 **0.01s**；asar 版本 `2.2.2-fork.7`
- 构建说明：首次打包用 `AIONUI_BACKEND_LOCAL_BINARY` 触发 `prepare-managed-resources`，因 nodejs.org 不可达失败（`download archive connect failed ... node-v24.11.0-win-x64.zip`）；改用既有 `managed-resources`（仅 Node 24.11.0 + manifest，`clis:[]`）与新二进制组装 `aioncore-bundle-p138`，从 `AIONUI_BACKEND_LOCAL_BUNDLE_DIR` 打包，exit 0 / 301s
- 未触碰 `D:\AionUi\App`：构建前后 87 项快照 diff 为空
- 人工验收：MT-051

### 00:12 正式包 2.2.2-fork.6（BUG-042 咨询回合答案丢失修复）

- 基线：`eeacd7701`（AionUi）+ AionCore `91d2b0c6`
- 内容：
  - `91d2b0c6`（AionCore）：咨询回合在 `finish()` 之后读取 `requested`（单独一行的 `[COMPACT_NOW]` 不再被当成正文）；累计咨询流式文本并把 `result_text`/delta 交给 resolver；接受延迟 result 帧作为答案载体（仍不展示）；当 terminal 已结算一次未完成的压缩时跳过本次咨询；日志只记答案载体与长度，不记内容
- 版本：根 `package.json` → `2.2.2-fork.6`
- 安装包：`D:\AionUi\.build\pack-out-p900\AionUi-2.2.2-fork.6-win-x64.exe` 192,885,008 B
- sha256：`5e3f0e4665754c007eeab67d5a3150b4ee245d0305db25f7ae667ec1ba3f2731`
- 打包内 aioncore：`cb954eab380fe12f2798df05f91e74d4c0cfe5ba375ee0a470bfd0e4747f612c`（99,932,672 B；AionCore 91d2b0c6 构建，与源二进制一致）
- 迁移：046=0、045=6（字符串计数；数据库保持 45）
- 静态抽查：打包内 aioncore 含 `compact consult: resolving on the deferred result frame`=1；asar 版本 `2.2.2-fork.6`
- 构建入口：`AIONUI_BACKEND_LOCAL_BINARY=D:\AionUi\.build\aioncore-target\release\aioncore.exe` + `AIONUI_PACK_OUT_DIR=D:\AionUi\.build\pack-out-p900` + `node scripts/build-with-builder.js x64 --win --x64`，exit 0 / 441s
- 未触碰 `D:\AionUi\App`：构建前后 87 项快照 diff 为空
- 人工验收：MT-050

### 23:23 正式包 2.2.2-fork.5（BUG-041 + REQ-024 + REQ-025）

- 基线：`61cd50e21`（AionUi）+ AionCore `32327c5c`（本地 ahead 7，未推送；按要求用本地代码构建）
- 内容（AionCore `d1c8b6c7..32327c5c`）：
  - `d1d891a6`：BUG-041 压缩咨询回合绑定 dispatch 的 `turn_gen`，旧回合延迟 result 不再被当作咨询答案；空 terminal 继续等待真实答案，60s 超时兜底
  - `3ac28ba0`：REQ-024 solo 空闲回收阈值 10→30 分钟，新增 5 分钟近期活动保护窗；重建前广播 `conversation.runtimeRestoring`、就绪广播 `runtimeReady`
  - `32327c5c`：REQ-025 规则保存后标记 pending，团队下一回合边界 build-first 生效；广播 applied/failed 状态
  - `77ff0ec5`：REQ-026 程序化投递受理（带 correlation id，随本地 HEAD 一并进入本包）
  - `19df000a`：`.ps1` 钩子按 `powershell -File` 调用（路径含空格）
- 内容（AionUi `3cf2ad031..61cd50e21`）：
  - `445a30092`：REQ-024 运行时会话重建时显示「正在恢复会话…」
  - `06deb0d22`：REQ-025 助手规则 pending/applied/failed 徽标（监听 `conversation.assistantRulesApplied` / `assistantRulesRebuildFailed`）
  - `06226ec6d`：`/refresh` 通过切换模型再切回实现
  - `7aceec509`：Markdown 标题生成 id 并保留显式锚点
- 版本：根 `package.json` → `2.2.2-fork.5`
- 安装包：`D:\AionUi\.build\pack-out-p800\AionUi-2.2.2-fork.5-win-x64.exe` 192,885,189 B
- sha256：`d38ca7f543ee1671f0d0e73c074968a8304723e632b5c05c72dc3ec288bceb4a`
- 打包内 aioncore：`4bc5337639164e1ec0eecadc178b4f89b0d6c9689911b59885d33d68c3b60c4f`（32327c5c 重编，与 release 产物一致）
- 迁移：046=0、045=6（字符串计数；数据库保持 45）
- 静态抽查：打包内 aioncore 含 `compact consult: ignoring a terminal that belongs to another turn`、`conversation.runtimeRestoring`、`assistant rules: marked pending for the next turn`；asar 版本 `2.2.2-fork.5`，含 `runtimeRestoring`、`conversation.assistantRulesApplied`、`conversation.assistantRulesRebuildFailed`
- 未触碰 `D:\AionUi\App`：构建前后 87 项快照 diff 为空
- 人工验收：MT-047～MT-049

### 20:46 正式包 2.2.2-fork.4（BUG-038 cmd/bat 钩子修复）

- 基线：`2fc1c54cb`（AionUi）+ AionCore `d1c8b6c7`
- 内容：
  - `d1c8b6c7`（AionCore）：`.cmd`/`.bat` 生命周期钩子按 `cmd /C <script>` 调用（`cmd.exe <script>` 会进入交互 shell 直接退出 0，脚本从未执行）；显式 `cmd`/`cmd.exe` 解释器同样加 `/C`；`.sh`、`.ps1` 与直接执行不变；新增 Windows 带空格路径的真实执行用例
  - 其余内容与 fork.3 相同（REQ-023 压缩咨询、BUG-033 表格列宽、BUG-035 页内锚点、AionCore 33e2e0cb/36c4d02f）
- 版本：根 `package.json` → `2.2.2-fork.4`
- 安装包：`D:\AionUi\.build\pack-out-p700\AionUi-2.2.2-fork.4-win-x64.exe` 192,893,035 B
- sha256：`1ea1ad3633e83ec7a2af38729a1e44b55fd624a234e061114d8f9a159e40fbf6`
- 打包内 aioncore：`e23ebd15d117854adce3b3cf90b51974612501c5b7bd23fadfb4b03b445800e1`（d1c8b6c7 重编，与 release 产物一致）
- 迁移：046=0、045=6（字符串计数；数据库保持 45）
- 静态抽查：打包内 aioncore 含 `executing lifecycle hook`；asar 版本 `2.2.2-fork.4`
- 说明：`/C` 修复不新增字符串字面量（纯调用参数变化），release 二进制无法用字符串区分新旧；以源码 diff（`resolve_hook_invocation` 新增 `is_command_processor` 分支）与构建 HEAD `d1c8b6c7` 取证
- 未触碰 `D:\AionUi\App`：构建前后 87 项快照 diff 为空
- 人工验收：MT-046（cmd/bat 钩子）

### 19:27 正式包 2.2.2-fork.3（REQ-023 压缩咨询 + BUG-033/035 + 门禁修复）

- 基线：`b2650d3a2`（AionUi）+ AionCore `36c4d02f`（构建时 HEAD；`037e1a27` 在出包期间被 amend，旧构建已废弃）
- 内容（AionCore `d72ef77c..36c4d02f`）：
  - `36c4d02f`：REQ-023 主动压缩咨询——每回合 terminal 时按占用 ≥60% 且较上次询问上涨 ≥1% 发起不可见评估回合（无 Start 帧、不置状态、不落库）；模型答 `[COMPACT_NOW]` 走现有 `/compact`，答 `NO_COMPACT` 记档不重复问；评估遇权限/提问帧取消；60s 硬超时并取消；删除旧的出站 `[AionCore]` 提示注入；配置 `AIONUI_COMPACT_CONSULT_ENABLED` / `_START_PERCENT` / `_STEP_PERCENT` / `_TIMEOUT_SECS`
  - `33e2e0cb`：恢复 Windows 全量测试门禁；extension hooks 按 `.sh/.cmd/.bat/.ps1` 跨平台执行（可用 manifest `lifecycle.interpreter` 覆盖）；skill junction 覆盖修复；MCP 超时残留进程用进程树回收
  - `6801bde5`：AGENTS.md 补充 fork 维护纪律
- 内容（AionUi `4af386ff7..b2650d3a2`）：
  - `e1929c84e`：BUG-033 Markdown 表格去掉 120px 最小列宽，短列按内容收窄、长列占剩余并换行
  - `06ec3e3d9`：BUG-035 `#anchor` 改为页内 `scrollIntoView`，不再打开登录窗/外部浏览器
  - 其余为 ISSUES/CHANGELOG 文档提交（REQ-024/REQ-025/BUG-034/035 记录、测试成本纪律）
- 版本：根 `package.json` → `2.2.2-fork.3`
- 安装包：`D:\AionUi\.build\pack-out-p600\AionUi-2.2.2-fork.3-win-x64.exe` 192,903,245 B
- sha256：`a88cba2bb2694a47892877cbfc5efee21822d10cf1a676b621bd824e54336b7b`
- 打包内 aioncore：`45baa0f7d8816a773cda34e623a4e0ddfb574890ea2d0081e5ea59f3ce09de24`（36c4d02f 重编，与 release 产物一致）
- 迁移：046=0、045=6（字符串计数；数据库保持 45）
- 静态抽查：打包内 aioncore 含 `AIONUI_COMPACT_CONSULT_ENABLED`、`AIONUI_COMPACT_CONSULT_TIMEOUT_SECS`、`NO_COMPACT`；asar 版本 `2.2.2-fork.3`，`break-word` 116（fork.2 为 115）、`scrollIntoView` 501（fork.2 为 499）
- 未触碰 `D:\AionUi\App`：构建前后 87 项快照 diff 为空
- 人工验收：MT-042～MT-045
- 构建记录：`cargo test -p aionui-ai-agent` 全绿（1009 + 其余目标，0 失败）；`cargo build --release` exit 0 / 135s / 0 warning；`bun run package` exit 0 / 37s；`bun run dist:win` exit 0 / 367s

### 03:38 正式包 2.2.2-fork.2（压缩窗口 + ACP 成员 + 飞书国际版 + 团队超时）

- 基线：`4af386ff7`（AionUi）+ AionCore `d72ef77c`
- 内容（AionCore `8b3b23f5..d72ef77c`）：
  - `e9adaaa7`：按 provider 实际上下文窗口计算压缩阈值（`sized compaction thresholds`），小窗口模型不再先溢出
  - `1fd12d1f`：团队工具通道按成员自身 agent 解析，自定义 ACP 成员可用团队工具（上游 #1042）；provisioning 端口新增可选 `conversation_agent_id`
  - `d72ef77c`：飞书/Lark 按地区选择国际版域名（`open.larksuite.com`）
- 内容（AionUi `9f91e2f47..4af386ff7`）：
  - `9461ddf27`：渠道设置新增飞书/Lark 地区选择
  - `4af386ff7`：团队发送增加可选客户端超时（60s），超时抛 `HttpTimeoutError`，不再无限等待（上游 #3418）
- 版本：根 `package.json` → `2.2.2-fork.2`
- 安装包：`D:\AionUi\.build\pack-out-p590\AionUi-2.2.2-fork.2-win-x64.exe` 192,858,184 B
- sha256：`6f109da43ac1c48b39e4c1ffdf654afada5547da186870f64f87dd651b58f83d`
- 打包内 aioncore：`6357be4919cb91f1f1862d756eb9d0222b8fdf2e53a464852d4a0fd1303964a8`（与 `cargo build --release` 产物一致；重编，未复用旧二进制）
- 迁移：046 `channel_processed_content`=0、045 `channel_processed_messages`=6（字符串计数；数据库保持 45）
- 静态抽查：`sized compaction thresholds`=1、`it is outside the workspace`=1、`open.larksuite.com`=2、`failed to read the conversation agent id; resolving by backend`=4（`conversation_agent_id` 为符号名，release 已剥离）；asar 内 `HttpTimeoutError`=4、版本 `2.2.2-fork.2`
- 未触碰 `D:\AionUi\App`：构建前后 87 项快照 diff 为空
- 人工验收：MT-038～MT-041
- 备注：`pack-out-p590` 内版本文件（`latest.yml`）为 `2.2.2-fork.2`，文件名与 asar 版本一致

### 02:53 正式包（首个 fork 版本号 2.2.2-fork.1）

- 变更：根 `package.json` version `2.2.2` → `2.2.2-fork.1`（`packages/desktop/package.json` 保持占位 `0.0.0`，不参与打包）
- 产物：`D:\AionUi\.build\pack-ver-p586\AionUi-2.2.2-fork.1-win-x64.exe` 192,830,827 B，sha256 `5196bb90a011363115dd71f4b8af67a16bbd6bfdeff8ee316460c6780c6a90a4`
- 验证：
  - 文件名为 `AionUi-2.2.2-fork.1-win-x64.exe`；`latest.yml` 的 `version` 与 `path` 一致
  - asar 内 `package.json` 的 `version` = `2.2.2-fork.1`（electron-builder 打包根 `package.json`）
  - 隔离启动实测：aioncore 命令行 `--app-version 2.2.2-fork.1`（取自 `app.getVersion()`），即「关于」页显示同值
  - Windows 资源：`FileVersion=2.2.2-fork.1`，`ProductVersion=2.2.2.0`（VERSIONINFO 仅接受四段数字，预发布后缀不进 ProductVersion，属系统行为）
- 说明：该产物已定为 `2.2.2-fork.1` **正式包**（沿用验证构建，不重新构建，避免同号不同哈希）；位于 `pack-ver-p586`，未安装、未覆盖 `D:\AionUi\App`

### 02:41 上游清单 6 项 + aionrs v0.2.16 安全修复

- 基线：`dadcba1a1`（AionUi，仅 ISSUES 文档更新，代码与上包一致）+ AionCore `8b3b23f5`
- 内容（自上一包 `f45832cd` 起共 9 个提交）：
  - `66863ff1`（AionCore）：aionrs 依赖升至 v0.2.12——SSE `data:` 无空格兼容（aionrs #273 / AionCore #1020）
  - `f066405a`（AionCore）：飞书消息 mention 字段 null 容错（AionCore #907）
  - `52a01701`（AionCore）：渠道解析失败日志不再输出消息正文
  - `299b5b1b`（AionCore）：aionrs 升至 v0.2.13——microcompact 默认关闭（aionrs #271）
  - `10ddb0b5`（AionCore）：aionrs 升至 v0.2.14
  - `a798c2e5`（AionCore）：aionrs 升至 v0.2.15
  - `ed939026`（AionCore）：aionrs 升至 v0.2.16——hooks 命令注入、凭据明文落盘、Write 路径边界、skill hooks 安全修复（aionrs #4）；新增 `trust_project_hooks` 开关（默认不信任项目 hooks）
  - `063e532e`（AionCore）：授权前收到的消息在平台重投时丢弃（AionCore #603）
  - `8b3b23f5`（AionCore）：压缩提示补充窗口总量与已用 token（日志/提示含 `tokens used`）
- 安装包：`D:\AionUi\.build\pack-out-p575\AionUi-2.2.2-win-x64.exe` 192,838,840 B
- sha256：`db52e9e14542822f71037f3500d9a458dea99e2f2bdbf05a309682196f158cc2`
- 打包内 aioncore：`3b576f9a692e75ba326c024120cffad5b72e30acf2cdbad7538cb6895df5e847`（与 `cargo build --release` 产物一致；依赖升级后重编，未复用旧二进制）
- 迁移：046 `channel_processed_content`=0、045 `channel_processed_messages`=6（`grep -a -o -F` 字符串计数；数据库保持 45）
- 静态抽查：打包内 aioncore 含 `Lark ACK frame headers`、`Snapshot cleanup finished`、`trust_project_hooks`（3 处）、`ignoring message sent before authorization`、`tokens used`；asar 中 `identity-mode`=0、`aionpro`=0
- 未触碰 `D:\AionUi\App`：构建前后 87 项快照 diff 为空
- 人工验收：MT-033～MT-037（均 pending，待用户实测）

## 2026-12-08

### 22:30 正式包：飞书卡片 ACK 修复

- 基线：`7a432c2c2`（AionUi 代码；当前 HEAD `06076582f` 为 P5-69 的 docs 提交）+ AionCore `f45832cd`
- 内容：
  - `395c5452`+`856d2d66`（AionCore）：飞书 ACK/卡片路由按官方 SDK 语义重写，DATA 帧回 ACK（`Lark DATA frame acked`，`biz_rt_ms` 为实际值）
  - `f9e4711c`（AionCore）：卡片回调以 `{}` body 应答
  - `f45832cd`（AionCore）：ACK 帧保留原帧全部 header（message_id/trace_id/timestamp/sum/seq/x_frontier_arriverate/instance_id/type），不再出现「目标回调服务超时未响应」
  - 实测：用户手动替换 aioncore `02e7900d…` 后点卡片按钮，超时提示消失，事件只执行一次；日志 `Lark ACK frame headers` 可见上述 header 全量保留
- 安装包：`D:\AionUi\.build\pack-out-p570\AionUi-2.2.2-win-x64.exe` 192,827,909 B
- sha256：`226be705a7b834d0bb55a82a9d1ac9378b7fac6ecc1c4342c7022ef8c02d6ec8`
- 打包内 aioncore：`02e7900d09d444cc08f2155110c3a7fdc89fd39034a509cd015c206b0607abd6`（与 release 产物一致）
- 迁移：046 `channel_processed_content`=0、045 `channel_processed_messages`=6（`grep -a -o -F` 字符串计数；数据库保持 45）
- 静态抽查：打包内 aioncore 含 `Lark ACK frame headers`、`Lark DATA frame acked`；asar 中 `system.teamReportNotificationEnabled`=5、`identity-mode`=0、`aionpro`=0
- 未触碰 `D:\AionUi\App`：构建前后 87 项快照 diff 为空
- 人工验收：MT-029 已由用户实测通过；MT-030～MT-032 本批未复验，保持 pending

### 21:36 飞书 ACK/卡片路由 + 快照清理 + 团队任务 null + 团队通知开关构建

- 基线：`7a432c2c2`（AionUi）+ AionCore `3d16bca4`
- 内容：
  - `395c5452`（AionCore）：飞书 ACK 与卡片路由按官方 SDK 语义重写——DATA 帧回 ACK（`biz_rt_ms`/`acked`），卡片 action 走官方路由（BUG-001/BUG-023 根因）
  - `856d2d66`（AionCore）：ACK payload 的 headers/data 允许为 null，避免空字段序列化失败
  - `d56b7d33`+`f5d6c0a3`（AionCore）：`team_task_list` 的 `task_json`/`agent_json` 省略 None 字段，不再输出 `owner: null`/`description: null`（#390）
  - `90c6dd4d`+`3d16bca4`（AionCore）：`aionui-snapshot-*` 过期快照清理接通启动与每小时调度（#737）；并发删除时 `NotFound` 视为清理成功
  - `977f4080e`（AionUi）：REQ-022 团队汇报通知开关（`system.teamReportNotificationEnabled`，默认关）；teammate 的权限/提问确认通知始终显示，Lead 会话按全局开关
  - `7b4ee3eb4`、`7a432c2c2`（AionUi）：ISSUES 记录两条 Windows 既有测试失败、团队集成测试失败与 MCP/REST 形状差异
- 安装包：`D:\AionUi\.build\pack-out-p569\AionUi-2.2.2-win-x64.exe` 192,836,658 B
- sha256：`d6b9b988b510236418e66c0794e2e65572bab7eb1ba3e4b533ae17d5eacbc283`
- 打包内 aioncore：`eef75afffa3edd2dffceb7ce6282dcf5dcd7859fab2c8da2f75781616fdbebc9`（与 `cargo build --release` 产物一致）
- 迁移：046 `channel_processed_content`=0、045 `channel_processed_messages`=6（`grep -a -o -F` 字符串计数；数据库保持 45）
- 静态抽查：打包内 aioncore 含 `Lark DATA frame acked`、`Snapshot cleanup finished`；asar 中 `system.teamReportNotificationEnabled`=5、`identity-mode`=0、`aionpro`=0
- 未触碰 `D:\AionUi\App`：构建前后 87 项快照 diff 为空
- 构建说明：准备阶段发现 AionCore 工作区存在未提交的 `NotFound` 竞态修复，等其提交为 `3d16bca4` 后按干净工作区构建（产物与提交号一一对应）
- 人工验收：MT-029～MT-032

### 17:10 REQ-021 压缩修复 + REQ-009 建议文字样式构建

- 基线：`3792c8a`（AionUi，代码）+ AionCore `4dbc8257`
- 内容：
  - `a7fb2120`（AionCore）：压缩闩锁复位——读数低于 75% 时清除 `has_compacted`，真实压缩后可再次触发，仍高于阈值则保持闩锁避免每回合压缩；标记词 `[COMPACT_NOW]` 仅在独占一行时生效，正文引用不再误解发；重启后首回合用持久化 runtime 快照 seed `last_usage`，首回合不再漏提示
  - `4dbc8257`（AionCore）：mid-turn delivery 成为重启后首回合时同样 seed usage（对齐 `send_message`），新增 DB 级单测断言 Steer 携带 `[AionCore]` 与 80%
  - `f4b612d`（AionUi）：建议 ghost 文字改用输入框 placeholder 灰 `#a1a2aa`（原 `var(--text-tertiary)` 未定义，导致继承正文黑色）
  - `6b79c18`（AionUi）：建议文字字体度量对齐 textarea（14px / 20px / 400）
  - `06e4912`（AionUi）：新增并加强样式一致性单测，锁定 14px / 20px / 400 与 `#a1a2aa`
  - `4fc3129`、`3792c8a`（AionUi）：ISSUES 记录两条 Windows 既有测试失败、BUG-029 并发竞态描述
- 安装包：`D:\AionUi\.build\pack-out-p563\AionUi-2.2.2-win-x64.exe` 192,840,683 B
- sha256：`683a2c8ab6519e2c43e46c43c87b6f93e69ec2d88b126dee48e9d5c701f62f3f`
- 打包内 aioncore：`10292385e37ad3a116a822ba9086efedd68a826fc3561abca6ef97decc83b7ab`（与 `cargo build --release` 产物一致）
- 迁移：046 `channel_processed_content`=0、045 `channel_processed_messages`=6（`grep -a -o -F` 字符串计数；045 迁移文件在库中，数据库保持 45）
- 静态抽查：asar 中 `#a1a2aa`=4、`sendbox-reply-suggest`=3、`reply_suggestion`=7、`identity-mode`=0、`aionpro`=0
- 未触碰 `D:\AionUi\App`：构建前后 87 项快照 diff 为空
- 构建说明：首次出包沿用 `pack-out`，为避免覆盖 15:32 旧包在中途停止（未进入 electron-builder 写产物），改用独立输出目录 `pack-out-p563` 重跑；构建期间 AionUi 新增 docs-only 提交（`6948f93`→`85ef4af`，仅 `docs/fork/ISSUES.md`），产物代码基线仍为 `3792c8a`
- 人工验收：MT-025～MT-028；MT-024 需在新包重测

### 13:00 REQ-009 阶段2（AI 推荐建议）构建

- 基线：`4799a3e`（AionUi）+ AionCore `754e35e3`
- 内容：
  - `648293ec`+`00f8a729`+`754e35e3`（AionCore）：接入 CLI `--prompt-suggestions`——`--help` 能力探测、帧解析、`SessionEvent::ReplySuggestion`、`AgentStreamEvent` 映射、`background_stream` 出轮转发；IM 渠道忽略该帧；修复并发合并导致的参数重复注入
  - `69aaab0`（AionUi）：`reply_suggestion` 消息类型；ACP handler 只 merge 不置 running；SendBox 事件优先、`[REPLY_SUGGEST]` 标记兜底
- 安装包：`D:\AionUi\.build\pack-out\AionUi-2.2.2-win-x64.exe` 192,875,947 B
- sha256：`856543f6602b30a327223aba6192c696163cdac47bed2b93a54db70c4b72d584`
- 打包内 aioncore：`ff98f0d4e43ce9dc1cccb3a292ff52b5a6a634c709e6a90a7cde1a013813fe0c`
- 迁移：046=0、045=6 → 数据库保持 45
- 人工验收：MT-024（推荐建议）
- **已知限制**：第 2 轮起才有建议（需暖缓存），偶发某一轮无建议属正常；自定义中转模型出帧率依赖 CLI 内部过滤

### 流程验证

- 本机安装 `just`（v1.59.0，`D:\AionUi\.toolsin\just.exe`），用于执行标准 `just push` 门禁（lint → 格式 → 类型 → i18n → 测试）。
- 本条为流程验证提交，无功能改动。

### 10:33 箭头翻页 / 无闪烁构建

- 基线：`8ef30a2`（AionUi）+ AionCore `940a6343`（未变）
- 内容：
  - `75c049b` BUG-025：箭头改为「翻页」语义（scrollBy ±clientWidth\*0.9），不再切换 active 列；首次点击必滚
  - `b61fe22` BUG-025：移除列切换的 opacity 闪烁；`textarea.focus({preventScroll:true})` 修复焦点抢占平滑滚动
  - `a874144` BUG-026：菜单 `max-height` 取消 200px 上限 + `autoFitPosition` 底部翻转
- 安装包：`D:\AionUi\.build\pack-out\AionUi-2.2.2-win-x64.exe` 192,848,606 B
- sha256：`1afa7246f8e55753cc55e1aacdff155fdb33a1b97e8e896109fbb68cfdc98aef`
- 迁移复检：046=0，045=6 → 数据库保持 45
- **构建入口说明**：首次 `dist:win` 因 WebUI 测试实例占用 `resources/bundled-aioncore/win32-x64` 报 EPERM；改用相同 electron-builder 配置直接出包（跳过 prepareAioncore）。已核验产物内 aioncore sha256 与 bundle 一致、asar/迁移正确，内容与标准流程等价
- 人工验收：WebUI 25813 已通过（MT-021 / MT-022）

### 09:27 BUG-025 / BUG-026 修正构建

- 基线：`d1fdbc3`（AionUi）+ AionCore `940a6343`（未变）
- 内容：
  - `a874144` BUG-025：把 `scrollIntoView(inline:'start')` 全部替换为 `scrollColumnIntoView`（delta + scrollBy），点击、挂载、activeSlotId 变化三条路径共用；Playwright 实测左切 scrollLeft 1467→489
  - `a874144` BUG-026：Arco 默认 `.arco-dropdown-menu` max-height:200px 是截断主因，改为 `calc(100vh - 48px)` + `autoFitPosition` 底部翻转；500px 视口底部行菜单 6 项全可见
- 安装包：`D:\AionUi\.build\pack-out\AionUi-2.2.2-win-x64.exe` 192,843,734 B
- sha256：`c023f174244baaf310c68456555bea4e17042b73ad7359a97983c327b66b9b38`
- 迁移复检：046=0，045=6 → 数据库保持 45
- asar：`autoFitPosition` 12、`deletePermanently` 28；`scrollColumnIntoView` 为内部函数压缩改名，grep 0 属正常
- 人工验收：MT-021 重测（左切）、MT-022 重测（菜单完整可见）

### 04:13 批次 D 构建

- 基线：`f073aa1`（AionUi）+ AionCore `940a6343`
- 内容：
  - `314b6f7`+`433ee05` BUG-021：空 200 保持 loading 并 2s 重试（上限 10 次）；会话切换时清空旧命令数组、重新进入加载
  - `314b6f7` BUG-025：并行视图按目标/视口矩形差计算滚动增量，左切方向修正
  - `944504b3`+`e9221d0` REQ-019：会话永久删除（后端接口原已存在，补审计计数与测试；前端菜单危险色 + 二次确认）
  - `940a6343` BUG-013：渠道 60s 周期 reconcile（幂等、不覆盖用户手动关闭）+ Lark WS 终态回写 error + connected 口径修正
  - `f12acbf9` BUG-020：POSIX-only URI 测试加 `#[cfg(unix)]` 门控（测试修复，不影响产物）
- 打包内 aioncore：`9fcf2e4933a422764362c086b148f533c2af06d42673e498fd8dfbf839e648ae`
- 安装包：`D:\AionUi\.build\pack-out\AionUi-2.2.2-win-x64.exe` 192,847,332 B
- sha256：`75abb1d9943b17d719760e1b1a66d302c8722c89bf07fbda3408a5aeaa3125d2`
- **迁移复检**：046 `channel_processed_content`=0，045 `channel_processed_messages` 存在 → 数据库保持 45
- asar：`deletePermanently` 28、`loadingCommands` 27
- 人工验收：MT-020（命令加载态）、MT-021（左切动画）、MT-022（会话删除）、MT-023（渠道自恢复，可选）
- 未完成：REQ-010（e2e 阻塞，常量已回退）；REQ-009 阶段 2（验证后判定暂不实现）

### 00:52 BUG-024 / BUG-021 补齐构建

- 基线：`a580ccd`（AionUi）+ AionCore `0de2d058`（未变）
- 内容：
  - `5635a47` BUG-024：并行视图改用实测像素宽度，成员多于列数时可横向溢出；滚动箭头在列数/成员/宽度变化后经 rAF 重算
  - `a580ccd` BUG-021 补齐：`useSlashCommandCatalog` 覆盖 Aionrs，`SendBox` 的 loading 不再被 builtin 命令短路，加载行与 builtin 项可同时显示
- 安装包：`D:\AionUi\.build\pack-out\AionUi-2.2.2-win-x64.exe` 192,859,953 B
- sha256：`6451fa4ddae40efe6f29b1183dd36b3f6d6299c566ee802f38da8c48b14248d5`
- asar：`loadingCommands` 27；`useSlashCommandCatalog`/`teamColumnStyle` 为导出函数被压缩改名，grep 不到属正常
- 人工验收：MT-015 重测、MT-017/019 重测

### 00:32 BUG-023 持久化去重构建

- 基线：`95bc62a`（AionUi）+ AionCore `0de2d058`
- 内容：
  - `c8e1817a`：迁移 045 `channel_processed_messages`，转发前按 (platform, message_id) 原子去重，7 天清理，DB 失败 fail-open
  - `9fe3d95e`：回滚 1c39745b 的 mid-turn 简化修复（有丢消息风险），改为 per-chat `RelayRegistry`
  - `0de2d058`：dispatch 日志带 message_id
- 打包内 aioncore：`47565db1f5f81f2b95f6493c37f631276629257a32847c0cb21f6d4fd6312c25`
- 安装包：`D:\AionUi\.build\pack-out\AionUi-2.2.2-win-x64.exe` 192,816,531 B
- sha256：`90032914acb1dd47eba0ab0b4a1f43e2c49d8156d44b4e4a5b3b4f1b86d23fb1`
- 迁移 045 已在产物中（`channel_processed_messages` 6 处）
- **不可逆**：首次运行数据库升至 45，之后不能回退到支持 44 的旧版。部署前已在线备份：`D:\AionUi\.backup\aionui-backend-20261208-002527.db`（39,272,448 B，35 表，迁移 44）
- 人工验收：MT-018（飞书静置不主动推送）

### 23:48 批次 C 构建

- 基线：`670d20c`（AionUi，`maintain/v2.2.x`）+ AionCore `de747f02`
- 内容：
  - `1c39745b` BUG-023：飞书 mid-turn 双 relay 修复 + Lark 事件去重 TTL 5 分钟→24 小时
  - `274e1b5` BUG-021 前端：命令目录未就绪时显示「命令加载中…」
  - `de747f02` REQ-016：`team_send_message` 有界等待 + 任务绑定自动 `in_progress`
- 打包内 aioncore：`2123b2352fc3c7d134490b25daad67c8251b991759f6604f7a7d2f564c5f9715`
- 安装包：`D:\AionUi\.build\pack-out\AionUi-2.2.2-win-x64.exe` 192,836,387 B
- sha256：`43950515591a7b3417544f9b22a030dec96e4183e02fe07acd1ea5c40b70ef77`
- 免安装主程序：`win-unpacked\AionUi.exe` 204,521,984 B
- asar 抽查：`slashCommandsLoading` 2、`AGENT_NOT_READY` 1；aioncore.exe 内 `await_started_ms` 6
- 构建：`bun run package` 34s + `bun run dist:win` 415s，均 exit 0，未触碰 App
- 压缩对比（P5-28）：`store` 138s / 909MB（867MB 安装包）vs `normal` 384s / 192MB；快 2.8 倍但体积 4.7 倍，**维持默认 normal**
- 人工验收：MT-018（BUG-023）、MT-019（BUG-021 加载态）

### 23:15 批次 B 构建

- 基线：`3aad850`（AionUi，`maintain/v2.2.x`）+ AionCore `dedafbd9`
- 内容：
  - `7a82962` BUG-022：Electron 前台进程 `shell.showItemInFolder`，统一封装 + WebUI 回退
  - `64380bf` REQ-014：团队并行视图一屏 2/3/4/5 列
  - `fc538ab` + `3aad850` REQ-011：排队 / 立即插入当前回合
  - `dedafbd9` BUG-021：命令目录回退持久目录 + 预载 commands + 空推送不覆盖 + `AGENT_NOT_READY`
  - `7b11b0e` + `c74d1a1` + `4ef8d44` REQ-009 阶段 1：回复建议占位 UI（未接 CLI 参数，暂不显现）
- 打包内 aioncore：`71b1ae31f8bf052028dfcb88e1a436a6c19567c297309875168188730d100cb9`
- 安装包：`D:\AionUi\.build\pack-out\AionUi-2.2.2-win-x64.exe` 192,819,283 B
- sha256：`921842678f3a070142906c71706946dcf9a998bf4c12c2e74652c6c2853cb081`
- 免安装主程序：`win-unpacked\AionUi.exe` 204,521,984 B，sha256 `700283fce5b2a69628cc89e345da6ad1f3531dba32d303b2fa91e772d15051eb`
- asar 抽查：`revealInFolderLocal` 4、`chatSendMode` 209、`teamParallelColumns` 105、`replySuggestMaterialize` 27
- 构建：`bun run package` + `bun run dist:win` 均 exit 0，未触碰 `D:\AionUi\App`
- 人工验收：MT-013 重测、MT-015（REQ-014）、MT-016（REQ-011）、MT-017（BUG-021）

### 22:38 BUG-018 / BUG-019 构建

- 基线：`e627717`（AionUi，`maintain/v2.2.x`）+ AionCore `c00eb8ed`
- 内容：
  - `44ad4b8` + `4b89fce` BUG-019：纯图片（无文字）可发送，补粘贴/拖拽两条单测
  - `AionCore c00eb8ed` BUG-018：Windows 改用 `SHParseDisplayName` + `SHOpenFolderAndSelectItems`，复用资源管理器窗口；失败回退 `explorer /select`
- 打包内 aioncore：`c108b694529338d4af34b13016b7921bd8b755dcdd190dea0931a98956f354f4`
- 安装包：`D:\AionUi\.build\pack-out\AionUi-2.2.2-win-x64.exe` 192,779,583 B
- sha256：`4f2e4194013a0e58a0d07620caa35436c9d026536cff29c868a75f6a86fcf952`
- 免安装主程序：`win-unpacked\AionUi.exe` 204,521,984 B，sha256 `7523fd2762a34b2ad6b04f996e37be51938c150437f7ec5173011f79be723640`
- asar 抽查：`hasPendingAttachments` 3 处（调用方传值 `T.length>0||y.length>0`）；`canSubmitMessage`/`hasDraftToSend` 均为 0，因局部变量被 minify 改名，非漏打
- 构建：`bun run package` + `bun run dist:win` 均 exit 0，未触碰 `D:\AionUi\App`
- 人工验收：MT-013（BUG-018）、MT-014（BUG-019）

### 22:13 REQ-017 / BUG-014 收尾构建

- 基线：`f41dce0`（AionUi，`maintain/v2.2.x`）+ AionCore `13b4d2a7`（未变）
- 内容：
  - `5a0f627` REQ-017：不支持预览的路径也显示下划线与手形光标
  - `2713902` BUG-014 收尾：上传中按 Enter 改为 i18n 提示；`AionrsSendBox` busy 改为 `enqueue`
- 打包内 aioncore：`c93de568c3a79f9a3b5a58448d807632f9e3430932e56db176fb25a0cceb40bd`（与 bundle 一致）
- 安装包：`D:\AionUi\.build\pack-out\AionUi-2.2.2-win-x64.exe` 192,761,133 B
- sha256：`760a87be96f02316e1e83a2b292923b557382d300f94831b6e9f746cadadb00c`
- 免安装主程序：`win-unpacked\AionUi.exe` 204,521,984 B，sha256 `81eba6df7e6708fabe6c20e540e83292e0c5265508e3cd0538211a87e6bd8911`
- asar 抽查：`textUnderlineOffset` 4、`canReveal` 2、`attachmentsUploading` 27、`aionpro` 0
- 构建：`bun run package` + `bun run dist:win` 均 exit 0，未触碰 `D:\AionUi\App`
- 人工验收：MT-010（REQ-017）、MT-011/012（BUG-014 收尾）

### 19:09 BUG-015/016 修复构建

- 基线：`ece36f1`（AionUi）+ `13b4d2a7`（AionCore）
- 内容：Windows 右键定位选中文件（`explorer /select`）；文案统一「在资源管理器中打开」
- 打包内 aioncore：`c93de568c3a79f9a3b5a58448d807632`（与编译产物一致）
- 安装包：`D:\AionUi\.build\pack-out\AionUi-2.2.2-win-x64.exe` 192,772,474 B
- sha256：`2b85e6d78a50e5b1aa168a86684dc07923c1e3153523aed37f10d4a5948c089a`
- 人工验收：MT-009（文案+用真实 doc）、BUG-015（右键选中）

### 18:42 P5-5 URL / 裸文件名 / 预览能力构建

- 基线：`7d3b6f5`（含 `a5ac39e` P5-5）
- 内容：URL 右键默认浏览器、裸文件名定位、按预览能力放行
- 产物：`D:\AionUi\.build\pack-out\AionUi-2.2.2-win-x64.exe` 192,727,057 B
- sha256：`9dd5fd2d0991aac9f6c34900bcd265f3c1a67d9c7835572f67e4f418bf1255ec`
- 人工验收：MT-004/005/007/008/009

### 18:24 P5-4 相对路径基准修复

- 基线：`1e60e1f`（maintain/v2.2.x）
- 包含：`105874a` fix(chat): 相对路径按真实仓库根解析；新增只读 IPC `fs.pathExists`
- 产物：`D:\AionUi\.build\pack-out\AionUi-2.2.2-win-x64.exe` 192,715,639 B
- sha256：`7a91457a7a2125a984e10ac22110b75d1b4b43749e2feabad027da880f7cbd5a`
- 人工验收：MT-004 / MT-005 重测

### 18:00 前端三项修复构建

- 基线：`a1f4c32`（maintain/v2.2.x）
- 包含提交：
  - `c3e8807` fix(chat): BUG-014 生成中「图片+文字」改为入队
  - `6c5d38d` feat(preview): REQ-013 已打开的 MD 预览自动刷新
  - `05d42ac` feat(chat): REQ-012 行内代码路径左键预览 / 右键资源管理器
- 产物：`D:\AionUi\.build\pack-out\AionUi-2.2.2-win-x64.exe` 192,705,393 B
- sha256：`d814e90e0386cee1806a777e2a155491ea62dcd1eb7bb0243f77da8a628dfd98`
- 静态验证：新包 `app.asar` 含 `fileWatch` 5 处、`revealInFolder` 3 处、识别根目录数组；`aionpro` 0
- 人工验收：见 [MANUAL-TESTS.md](./MANUAL-TESTS.md) MT-001~006

### aioncore 修复版（飞书卡片回调）

- 分支：`fix/lark-maintain`（`maintain/v2.2.x` + cherry-pick PR #604）
- 依据：BUG-001 / BUG-010
- 产物：`aioncore.exe` 99,172,352 B
- sha256：`2f6b6d7505d89db8ba67e49794cf6c11b4cf11451d4c9388b54317174ae666ec`
- 说明：同时满足迁移 44 与卡片事件处理；ACK 仍超时，待 P4-2

### 应用构建（P3-1 / P3-5 系列）

- 基线：`e108b6b`（AionUi HEAD）+ `503a871`（AionCore）
- 包含提交：
  - `a93e08d` fix(security): Markdown sanitize 收紧
  - `44ca6a0` test(integration): 夹具临时目录 + 移除空转 contract
  - `17f1f53` fix(update): 默认 release 仓库指向 fork
  - `d92957e` chore(release): publish / aioncore 下载指向 technicas
  - `19b3cc8` + `8134f2f` fix(update): 默认禁用自动更新
  - `0fa2173` build(win): 独立打包目录 + `bun x` 兼容
- AionCore 侧：`abb94ef` aionrs 依赖指向 technicas；`38fe5e6` 渠道恢复退避重试
- 已知产物：
  - `D:\AionUi\.build\pack-out\AionUi-2.2.2-win-x64.exe` 192,718,361 B，sha256 `95c936bf87cbcf6712f65acccacb8df054cfb59af1fa16240e975556678683c4`
  - 免安装版：`D:\AionUi\App\`（与 `out\win-unpacked` 同哈希）
- 构建注意：
  - 必须 `AIONUI_HUB_SKIP=1`（hub 下载串行超时）
  - 本地后端：`AIONUI_BACKEND_LOCAL_BUNDLE_DIR=D:\AionUi\.build\aioncore-bundle`
  - 打包输出用 `AIONUI_PACK_OUT_DIR`，不要写运行目录

## 构建记录模板

```
### <日期> <用途>
- 分支/基线：
- 包含提交：
- 产物：路径、大小、sha256
- 验证：启动/冒烟/关键功能
- 已知问题：
```
