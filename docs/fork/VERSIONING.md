# 版本策略（fork 自维护）

本仓库是 AionUi 的自维护 fork，上游版本号（当前基线 `2.2.2`）不能直接复用，否则每次出包都是同一个文件名、同一个「关于」版本，无法区分。

## 格式

```
<上游基线版本>-fork.<发布序号>
```

- `<上游基线版本>`：当前基于的官方版本，例如 `2.2.2`。上游发新版本时跟进（如 `2.3.0`），发布序号从 1 重新开始。
- `-fork.<N>`：本 fork 的第 N 次**出包**。N 是正整数，单调递增，**永不复用**。
- 示例：`2.2.2-fork.1`、`2.2.2-fork.2`、`2.3.0-fork.1`。

安装包文件名会变成 `AionUi-2.2.2-fork.1-win-x64.exe`，「关于」页与 NSIS 显示同一版本。

## 规则

1. **只有出包才递增 N**。日常提交、测试、内部构建不改版本号。
2. 同一个 N 只对应一个安装包。发现重复说明流程出错，必须停下核对。
3. 上游基线变更时，版本整体切换（`A.x.y-fork.N` → `B.p.q-fork.1`），不沿用旧 N。
4. AionCore、aionrs 保持各自的语义版本（`0.2.x`、`v0.2.x`），不跟随 AionUi 版本。
5. 不发布到公开渠道，不启用自动更新；版本号只用于本地区分、回滚和验收记录。

## 出包流程中的强制检查

出包前必须：

1. 读取根 `package.json` 的 `version`，确认格式为 `<基线>-fork.<N>`。
2. 在 CHANGELOG 的「版本映射」表中查 N 是否已存在；存在则递增，不允许覆盖。
3. 产物名、内置 aioncore 版本、CHANGELOG、MANUAL-TESTS 四处版本信息一致。
4. 出包后把 N、日期、两仓 HEAD、产物 sha256 写入映射表。

> 出包通知格式见 `AGENTS.md` 第 18 条：`update-app.cmd` 必须写成行内代码（或纯文本），不得放进 fenced code block（代码块不参与路径识别，用户点不开）。
>
> 出包流程见 `.claude/skills/fork-release/SKILL.md`（逐项检查表 `references/checklist.md`），包内只读校验脚本 `scripts/verify-fork-pack.ps1`。

## 版本映射表

| 版本          | 日期       | AionUi HEAD                     | AionCore HEAD | 安装包 sha256                                                                          |
| ------------- | ---------- | ------------------------------- | ------------- | -------------------------------------------------------------------------------------- |
| 2.2.2-fork.1  | 2026-12-09 | `ac0fb2bba`                     | `8b3b23f5`    | `5196bb90a011363115dd71f4b8af67a16bbd6bfdeff8ee316460c6780c6a90a4`（正式包）           |
| 2.2.2-fork.2  | 2026-12-09 | `4af386ff7`                     | `d72ef77c`    | `6f109da43ac1c48b39e4c1ffdf654afada5547da186870f64f87dd651b58f83d`（正式包）           |
| 2.2.2-fork.3  | 2026-12-09 | `b2650d3a2`                     | `36c4d02f`    | `a88cba2bb2694a47892877cbfc5efee21822d10cf1a676b621bd824e54336b7b`（正式包）           |
| 2.2.2-fork.4  | 2026-12-09 | `2fc1c54cb`                     | `d1c8b6c7`    | `1ea1ad3633e83ec7a2af38729a1e44b55fd624a234e061114d8f9a159e40fbf6`（正式包）           |
| 2.2.2-fork.5  | 2026-12-09 | `61cd50e21`                     | `32327c5c`    | `d38ca7f543ee1671f0d0e73c074968a8304723e632b5c05c72dc3ec288bceb4a`（正式包）           |
| 2.2.2-fork.6  | 2026-12-10 | `eeacd7701`                     | `91d2b0c6`    | `5e3f0e4665754c007eeab67d5a3150b4ee245d0305db25f7ae667ec1ba3f2731`（正式包）           |
| 2.2.2-fork.7  | 2026-12-10 | `65e14e956`                     | `aecca8cd`    | `25074925efce0d4147c1127e0bebb069718db050cd77118a00911f05c812bc90`（正式包）           |
| 2.2.2-fork.8  | 2026-12-10 | `b34f287ac`                     | `0c2e2b22`    | `f03ba8b738e8eb13f15632f6fd135aaadbab79584046926bd19163710ff646e3`（正式包）           |
| 2.2.2-fork.9  | 2026-12-10 | `6864086f4`                     | `822f5cd3`    | `7a067f7eba4cdd7934f991a54ab660221548a51f28bcb2f40678a76aa10d8d03`（正式包）           |
| 2.2.2-fork.10 | 2026-12-10 | `3630a8d2a`                     | `e3e902ab`    | `9cb0d04a40b07f2885dde9c7735359872f2618606ad75bdc59d3aaf650f406c7`（正式包，本地构建） |
| 2.2.2-fork.11 | 2026-12-10 | `6ae3b9610`                     | `e0862997`    | `46d87e9ff75f5f8dc9792fef727ebfb0ade759fc32feaef2b674adefeded8563`（正式包，本地构建） |
| 2.2.2-fork.12 | 2026-12-10 | `2743194d3`                     | `5ad35261`    | `b6ac5d9b90aa48f9cb63dfec3e487cc5bf45baa4805c5b9a7567f18094ec4aed`（正式包，本地构建） |
| 2.2.2-fork.13 | 2026-12-10 | `f44b3827f`                     | `c923c182`    | `32e18e2d33cc8353a457dffbcbbedc9597ca3890f3348ef069df18f6e14c226b`（正式包，本地构建） |
| 2.2.2-fork.14 | 2026-12-11 | `b0eb62f76`                     | `07e96a3f`    | `b62a1713af4c6462fa5f14fc8a70cbd9cb4515febca22826411424ea955fe6e3`（正式包，本地构建） |
| 2.2.2-fork.15 | 2026-12-11 | `3ab160213`                     | `07e96a3f`    | `f243a32d956b38a895d9ba31c8d95e7472bb0f34ebd25daaf42479f060a7f455`（正式包，本地构建） |
| 2.2.2-fork.16 | 2026-12-11 | `2b17ba781`                     | `d74e22bc`    | `806ac785a1de6a816ec25168322ba13bb04850f864f9bc726b7ddd8db5306a8e`（正式包，本地构建） |
| 2.2.2-fork.17 | 2026-12-11 | `7d94f2551`                     | `1b7ef8d1`    | `a9f8c972b6a9cd98ad84e989110aa1dca901479a2b64d25fdd364ffeda473b97`（正式包，本地构建） |
| 2.2.2-fork.18 | 2026-12-11 | `8ce2ba0ae`                     | `390a4f06`    | `2a969c5b20d93f0185f390350fa85b3d76febc7c2b9ca3c17fcc8ac9b38be75e`（正式包，本地构建） |
| 2.2.2-fork.19 | 2026-12-12 | `c0e69fe7c`                     | `4aa2a488`    | `7a50ebe6a74cb09755770d52697c92da5f4d510fe0487972b6d6b977b02ce42d`（正式包，本地构建） |
| 2.2.2-fork.33 | 2026-12-15 | `430942826`                     | `5b2a7a0c`    | `a738c92791d8bda150f9ebd36dc18467ec79fa16c4749aa862353975388e395f`（正式包，本地构建） |
| 2.2.2-fork.34 | 2026-12-15 | `15aa5537c`                     | `f167daf1`    | `2c7931265c305a7467ac369b3580a76e84f83b378afa112d82f4bd35cfdda6d4`（正式包，本地构建） |
| 2.2.2-fork.35 | 2026-12-15 | `9bcd22113`                     | `5d2ba414`    | `f2c428c2f2a3724933458e7e04a61b643e7e2e12ab2414c4f8a7d733b922fbc7`（正式包，本地构建） |
| 2.2.2-fork.36 | 2026-12-15 | `c80e2e8f7`                     | `f4d06261`    | `d7db76124417f181dd749d449766014099366b0b72673b0f6a516cb3cd2581d1`（正式包，本地构建） |
| 2.2.2-fork.37 | 2026-12-15 | `dd2accfb2`                     | `fa011884`    | `651de995e31114d0c71ab658ddb1487c830b2e9bd485614790e03ca5373228e7`（正式包，本地构建） |
| 2.2.2-fork.38 | 2026-12-15 | `d496153cb`                     | `5ce76daf`    | `192189fa5f1ec2548b6cf6b8e124be1a1bfdc5b5895dee4044ef12130107035a`（正式包，本地构建） |
| 2.2.2-fork.39 | 2026-12-15 | `9f81a30e0`                     | `638b1adb`    | `134bbb68bffd9e5648b8cf410f534cf57a879b0abeab6820f01d2118d1643f0f`（正式包，本地构建） |
| 2.2.2-fork.40 | 2026-12-15 | `23052384d`                     | `c33fc8e9`    | `6d331b52b36e0a315f61040571d40eb36f465eb8c5d6f82a1889bd73c242d762`（正式包，本地构建） |
| 2.2.2-fork.41 | 2026-12-16 | `9d4f98eed`                     | `7a88b691`    | `50682e9087f7e7785f1ac5c050272790bca883c90feb256440307104bb124928`（正式包，本地构建） |
| 2.2.2-fork.42 | 2026-12-16 | `df60b1a2f`                     | `f6253bea`    | `0ff2d2c7199d068a6f7817ab7300c0c1b016e2d568ff2eaad6aaa2b84343bc29`（正式包，本地构建） |
| 2.2.2-fork.43 | 2026-12-16 | `fdbd264b2`                     | `289f25f7`    | `a26138801fe3c8542aa8698b1e063fa315e2b6546ff2e295e62167da14074f97`（正式包，本地构建） |
| 2.2.2-fork.44 | 2026-12-16 | `8357af75a`                     | `4854100c`    | `6de258c2115c1e070e58323194cd4cd635a0f76dd6841f8462fe2a302571ae3a`（正式包，本地构建） |
| 2.2.2-fork.45 | 2026-12-16 | `cd52d9d94`                     | `177638e7`    | `5f48233025510135265fe2db5f5b6aec5e81ff1b06077c21e28926fc9dc0bc64`（正式包，本地构建） |
| 2.2.2-fork.46 | 2026-12-17 | `38e6f2b78`                     | `177638e7`    | `2cd867a740d17acefc16f9e738b6301a638f4fc7a5dd618a9ca37d554ca2850b`（正式包，本地构建） |
| 2.2.2-fork.47 | 2026-12-17 | `181b3b7d7`                     | `09ad5a50`    | `3e384b6af1e03bdc65f8b2852176ceef80bf4d6ef51f09fa1a48b56863b54a23`（正式包，本地构建） |
| 2.2.2-fork.48 | 2026-12-17 | `77b8d5a0e`                     | `09ad5a50`    | `57efd0f94e51cbb3b6372a4c5a3833b41e09a20fcd6b290863af73f70566914e`（正式包，本地构建） |
| 2.2.2-fork.49 | 2026-12-17 | `c0170a2bf`                     | `8d5256b8`    | `a15f41448352783fea8dc435a5d0b14135d78c51a7ada9cc73f1e4278c37dde8`（正式包，本地构建） |
| 2.2.2-fork.50 | 2026-12-17 | `7342b0bc7`                     | `8d5256b8`    | `c488e32b464074789338c7f5fe15c3d14580f119fca9dc631865f9bf2118ad20`（正式包，本地构建） |
| 2.2.2-fork.51 | 2026-12-18 | `0bee65bdc`                     | `8d5256b8`    | `e1bee2f6f585f9696e03a82bf29e4ee0e3744624f8544c5ac076f2a013914ae1`（正式包，本地构建） |
| 2.2.2-fork.52 | 2026-12-18 | `7e0f9af45`                     | `5b37cc7a`    | `b6e7e3dc1a845b73012ca610256431f0d40bf97c6123f309f9bede3a8fd0c037`（正式包，本地构建） |
| 2.2.2-fork.53 | 2026-12-18 | `6593df3b0`                     | `4644c97c`    | `6f63e99dfb23ab83efe50561f35917a71ee5498f62d64d856d524a79b29542e9`（正式包，本地构建） |
| 2.2.2-fork.54 | 2026-12-18 | `306adab69`                     | `b9b86955`    | `30aa9b06ce8355c7fffe765c20bc913488af5322036e10a59b0ce048f7fdb6df`（正式包，本地构建） |
| 2.2.2-fork.55 | 2026-12-19 | `7b18a374f`                     | `b9b86955`    | `44207775d4690966b01b0f5030a8080d9339c3a3ffc628d23c11b8e4600bf3e2`（正式包，本地构建） |
| 2.2.2-fork.56 | 2026-12-19 | `c3c9a0bf7`                     | `b9b86955`    | `db976d45951d86818bcd32932e3caa27eae037a0ce7c790bbf99876cd5a2ed4f`（正式包，本地构建） |
| 2.2.2-fork.57 | 2026-12-20 | `e4609623f`                     | `94e1e957`    | `d9c3c1ab570ef72d901c12c09b26a56420c1e4f6c3a9eaba8aeeb2433c85e7fc`（正式包，本地构建） |
| 2.2.2-fork.58 | 2026-12-20 | `ea497e49f`                     | `bb5fd942`    | `4bcca5dcb96e46f3093f1caaf2dc22dfe054f9b5a7d17426c39c8c33d962f475`（正式包，本地构建） |
| 2.2.2-fork.59 | 2026-12-20 | `f5860ca55`                     | `258515cb`    | `e22a62bfcc373bd38844e2a665ef351e9e9ce88e87836dea33b56faed27148c0`（正式包，本地构建） |
| 2.2.2-fork.60 | 2026-12-21 | `0589c647c`                     | `9c9cc320`    | `c432a652c6b83fca8a54cf71869a6aa5f3afa5f05b0f24821d245d7473ea462d`（正式包，本地构建） |
| 2.2.2-fork.61 | 2026-12-21 | `dd983d9f1`                     | `1f41ae37`    | `2a51cf5e62dcb4a34b021b2eaf5a0e6e26660a226829f3401e8620c21fb45b00`（正式包，本地构建） |
| 2.2.2-fork.62 | 2026-12-21 | `30901405c`                     | `e9a5d2b9`    | `28748b770af1ac1bb9e44e847f7222c3d5a982856016cc21f3e8909ada841e58`（正式包，本地构建） |
| 2.2.2-fork.63 | 2026-12-21 | `bd6028495`                     | `1d1f5138`    | `3513afea7238426cee5281012205b0ac6defed03549421e373ea4e89cc65e965`（正式包，本地构建） |
| 2.2.2-fork.64 | 2026-12-22 | `3abc27d77`                     | `2c0750e4`    | `0b9d509d7e777796a4a89b51178c690e060244666a868f25ad80cb6853303563`（正式包，本地构建） |
| 2.2.2-fork.65 | 2026-12-22 | `a12691665`                     | `80fbabf6`    | `bdd66b55b2814b6951c0f5f2a55bf933f325487d7bdf4f135c8c7adf9bf27710`（正式包，本地构建） |
| 2.2.2-fork.66 | 2026-12-23 | `fb79076c6`                     | `86fdfbf4`    | `f7a05478a3f890f679091627b42329b91e1aa25d091aed56e0f2e2921d485bee`（正式包，本地构建） |
| 2.2.2-fork.67 | 2026-12-23 | `dec93c764`                     | `793930fc`    | `49798166a71a29f25eff112ddced20754cd102f398f05694491a2560f1e3194d`（正式包，本地构建） |
| 2.2.2-fork.68 | 2026-12-23 | `d43fb0141`                     | `947a33a7`    | `c8c430c6b2d6b4c6d74b57563ff1d56a3c6972f3c0464d226716c2db6e5d802b`（正式包，本地构建） |
| 2.2.2-fork.69 | 2026-12-23 | `5b66f047f`                     | `945ecda1`    | `f9fa1dc82f6c5724de2a3ba6ede3e4527a9afd09985d83bf1c10d5c6f07aee6a`（正式包，本地构建） |
| 2.2.2-fork.70 | 2026-12-23 | `5b13deb8e`                     | `db2b0388`    | `36b40640a03a32d65b8f5fc73a84f0176bb85788b3a9a93887639cdfda511c75`（正式包，本地构建） |
| 2.2.2-fork.71 | 2026-12-24 | `95da29844`                     | `a4d75f73`    | `98f2f5ef90236c67606d64363d7a137b6da215ae1e60e87b16a9fd1182047d12`（正式包，本地构建） |
| 2.2.2-fork.72 | 2026-12-24 | `389fac67e`                     | `01e13070`    | `ac6894330588a45d3b947939d6b2df5ac9e3ebde875d04ab5b59845e809a40be`（正式包，本地构建） |
| 2.2.2-fork.73 | 2026-12-24 | `e1e62f605`                     | `6058429c`    | `05cc5a9c2d6df3ae48474e86e0bc4e31a333c6f965cda9d346783d8e57b010bd`（正式包，本地构建） |
| 2.2.2-fork.74 | 2026-12-24 | 6a43be885                       | `6c27404d`    | `044590b246d9835130e82f736ee527a0188212db0a48e9b24b895914c7c13120`（正式包，本地构建） |
| 2.2.2-fork.75 | 2026-12-24 | 0a7585ef4                       | `a4fa9f71`    | `0360545b4c3e4e5bd0384bc161b41230d62bc6ea12e4ca8567271aa67921ae95`（正式包，本地构建） |
| 2.2.2-fork.76 | 2026-12-24 | d6e809a4d                       | `ef8ea8c5`    | `abc9813d06f2ed8a58800bff4f442619d7fbde0874b3dadfa6a01db9243f14a2`（正式包，本地构建） |
| 2.2.2-fork.77 | 2026-12-24 | aaa70df6c                       | `06a6b1e3`    | `9e744a1a8cb6baacb916b11e13a59f67a1cf7cd91054d1f09dc82e415581f974`（正式包，本地构建） |
| 2.2.2-fork.78 | 2026-12-24 | 7145134d9                       | `56c69a8d`    | `0ff535150fb5009bc7c85eda58d0f0b7e01d5c1a981cfec56193bff3ccf4a5f7`（正式包，本地构建） |
| 2.2.2-fork.79 | 2026-12-24 | 845dd03fc                       | `049140c9`    | `a3bafa5c37dbafc1037c2cb4623a1fb7831711ebdf2b1e70bd70bb52aea849eb`（正式包，本地构建） |
| 2.2.2-fork.80 | 2026-12-25 | c5f97287e                       | `396cc0f7`    | `020aaf868706674ef0191ca322a08eff9d30ded71dc1d764cf45afe53faf4dbc`（正式包，本地构建） |
| 2.2.2-fork.81 | 2026-12-25 | abb255e9d                       | `16963899`    | `8e0dca6f95349018bf2f6f938c6d0016bcb8f769538208bd5cf865b4340b50e5`（正式包，本地构建） |
| 2.2.2-fork.82 | 2026-12-25 | `2c06ea9c1`                     | `087f4e04`    | `cda6c9414269c2cea3b6da5b08a5b1ab02f532e3bf2506e1fb56ad58c1c20631`（正式包，本地构建） |
| 2.2.2-fork.83 | 2026-12-30 | `5fc47480b`                     | `9f5ebd4a`    | `313c130197b7c51956bf09803fca4613520803c5e408b23be91425aef9611df9`（正式包，本地构建） |
| 2.2.2-fork.84 | 2026-12-31 | `0281ddb24`                     | `a1abf47f`    | `7915f57b9aaf02d62b2e3f1c122d6b1610688fc9bbe044fe5bfceecaca9e7894`（正式包，本地构建） |
| 2.2.2-fork.85 | 2026-12-31 | `371f65d8c`                     | `a1abf47f`    | `7249a706244c4775222dafec2f65658c4903a5add262231a49f1cf7fbe188f53`（正式包，本地构建） |
| 2.2.2-fork.86 | 2027-01-02 | `474188e14`                     | `dafc0ad4`    | `df7e22dde6dd2bb4ba976ad11da5cbff16c207093fb1f0465e3a583180f74934`（正式包，本地构建） |
| 2.2.2-fork.87 | 2027-01-02 | `e66369646`                     | `d0994ce7`    | `a5706fb70bb7245ad9800d98face334f790cdcde879c37b762b86d666c17a35f`（正式包，本地构建） |
| 2.2.2-fork.88 | 2027-01-02 | `deb79b6e5`                     | `18f6b0b5`    | `002ac4ea7253c48341e3db4c29563f025b205aed24010f03abbd813e417a59d8`（正式包，本地构建） |
| 2.2.2-fork.89 | 2027-01-02 | `<待回填（落仓：AionUi HEAD）>` | `6e296b95`    | `<待回填（出包：sha256）>`（正式包，本地构建）                                         |

> 注：本表 fork.20..fork.32 行未同步（历史遗漏，非本次引入）；版本映射以 `CHANGELOG.md` 版本映射表为准，fork.33/34/35/36/37/38/39/40/41/42/43/44/45 行已按构建记录回填，fork.46 行已按构建记录回填，fork.47 行已按构建记录回填，fork.48 行已按构建记录回填，fork.49 行已按构建记录回填，fork.50 行已按构建记录回填，fork.51 行已按构建记录回填，fork.52 行已按构建记录回填，fork.53 行已按构建记录回填，fork.54 行已按构建记录回填，fork.55 行已按构建记录回填，fork.56 行已按构建记录回填，fork.57 行已按构建记录回填，fork.58 行已按构建记录回填，fork.59 行已按构建记录回填，fork.60 行已按构建记录回填，fork.61 行已按构建记录回填，fork.62 行已按构建记录回填，fork.63 行已按构建记录回填（AionCore 列为构建时 HEAD `1d1f5138`；构建完成后 16:18 并发提交 `0491bbeb` 未入本包，AionCore 本地 ahead 4；本版不推送）；fork.64 行已按构建记录回填（AionCore 列 `2c0750e4`，含 `0491bbeb`）；fork.65 行已按构建记录回填（AionCore 列 `80fbabf6`，含 `8d7fece1` BUG-189 与 aionrs v0.2.25 升级）；fork.66 行已按构建记录回填（AionCore 列 `86fdfbf4`，含 `b845e050` REQ-055 Phase 1 与迁移 049）；fork.67 行已按构建记录回填（AionCore 列 `793930fc`，含 `28cee189` REQ-056 与 `793930fc` BUG-192、迁移 050）；fork.68 行已按构建记录回填（AionCore 列 `947a33a7`，含 `947a33a7` BUG-193）；fork.69 行已按构建记录回填（AionCore 列 `945ecda1`，含 `945ecda1` BUG-194）。

> fork.70 行已按构建记录回填（AionCore 列 `db2b0388`，含 `73457586` BUG-182、`0e39fb17` BUG-196、`db2b0388` BUG-197）。

> fork.71 行已按构建记录回填（AionCore 列 `a4d75f73`，含 `752c7631` 红线、`81185c87` 角色提示、`2e8e85a7` db 夹具、`f4b1e3c9` REQ-055 2A solo Goal + 迁移 051、`a4d75f73` aionrs v0.2.26）。

> fork.72 行已按构建记录回填（AionCore 列 `01e13070`，含 `09318970` 测试夹具跳探测、`fd0f2d98` 子代理审批 A+小修、`bf6a3694` aionrs v0.2.27、`89f21049` request_stop 写锁加固、`01e13070` acp_session_sync 测试轮询修复（BUG-199））。

> fork.73 行已按构建记录回填（AionCore 列 `6058429c`，含 `f55130ab`/`6e96bb17`/`01265f8b` BUG-200/201 修复、`6e6b9d89` aionrs v0.2.29、`bdad4a3d` 渠道 deny/bridge、`e41113ba` 测试轮询、`6058429c` skill_market 测试超时预算解耦；安装包 sha256 `05cc5a9c…`）。

> fork.74 行已按构建记录回填（AionCore 列 `6c27404d`，含 `6c27404d` chore(deps): bump aionrs crates to v0.2.30（`aionui-*` 代码零改动）；aionrs v0.2.30 `8784a58`（`c635707` 测试等待加固、`a085bca` Fork 子代理 P5-1277、`ea34af6` 引用环修复 P5-1285、`8784a58` 版本）；安装包 sha256 `044590b2…`）。

> fork.75 行已按构建记录回填（AionCore 列 `a4fa9f71`，含 `6e634ea9` 升 aionrs v0.2.31 + `a4fa9f71` agent_type 桥接；aionrs v0.2.31 `5974c1d`（`9810959` P5-1293 P2、`9787f2f` agent_type 事件字段、`e177832` 6 新 hooks 事件、`90ea22e` 文档、`5974c1d` 版本）；安装包 sha256 `0360545b…`）。
> fork.76 行已按构建记录回填（AionCore 列 `ef8ea8c5`，含 `ef4a00ca` 团队会话挂载 aionui-cua + `a0d3c92a` BUG-206 测试超时 5s→30s + `ef8ea8c5` AGENTS 先设计规则；aionrs 保持 v0.2.31 `5974c1d`（无代码变更）；安装包 sha256 `abc9813d…`）。
> fork.77 行已按构建记录回填（AionCore 列 `06a6b1e3`，含 `c7247d20` BUG-205 续期新预算周期 + `3b84e7aa` REQ-057 Lead 引导消息/自动续跑提示 + `b87ee520` REQ-058 长程空板不退 no_progress/空板退避（迁移 052）+ `a0c4450b` P5-1350 退避清退 + `06a6b1e3` P5-1353 stdio 描述同步；aionrs 保持 v0.2.31 `5974c1d`（无代码变更）；安装包 sha256 `9e744a1a…`）。
> fork.78 行已按构建记录回填（AionCore 列 `56c69a8d`，含 `655e1cda` 批 4 bridge 按启动前缀开卡/渠道 deny Monitor + `d3081f1e` 升 aionrs v0.2.32 + `56c69a8d` P5-1362 收紧前缀解析；aionrs 升级至 v0.2.32 `5e9f7e4`（`88c46f6` 自动后台化/sleep 守卫/Monitor、`40e1bac` AGENTS、`5e9f7e4` release；门禁 3149 passed/2 skipped）；复核 P5-1324 接受（P2=8）、P5-1361 接受（P2=2）；安装包 sha256 `0ff53515…`）。
> fork.79 行已按构建记录回填（AionUi 构建时 HEAD `845dd03fc`（单提交：版本号/占位 + 台账/文档落仓 P5-1442，14 文件 +602/−319；代码基线 `7145134d9..845dd03fc` 含 14 个已落提交（52 文件 +1374/−428 净变更至 `7637ae710`） `596ab7d44`/`021315598`/`9a349a324`/`f15de2915`/`7637ae710` 等）与构建时 HEAD；AionCore 列 `049140c9`（`ba30d760` P5-1368 + `f4b5aecb` P5-1377 + `c002def6` P5-1379 + `c1b952b5` P5-1399 + `58a0e4f5` P5-1406 + `049140c9` bump v0.2.33；复核 P5-1384/P5-1438 接受；门禁 P5-1439 PASS；push `56c69a8d..049140c9`）；aionrs 升级至 v0.2.33 `53827e4`（tag `v0.2.33` 已推；`fc4599a` P5-1369 + `dcddc694` P5-1385 + `9842011` P5-1392 + `720001bea` P5-1387 + `677ecd9` P5-1398 + `53827e4` release；复核 P5-1403/P5-1432 接受）；安装包 sha256 `a3bafa5c…`；含 Monitor 桥接刷新/结算、Monitor 终态截断提示/Start-Sleep 毫秒解析、Claude 渠道 deny Monitor 加固、团队任务 CAS、team_notice 结构化、后台卡终态 note、记忆召回/SessionMemory/micro_time_only、TeamAutonomyStatus live tick、ACP replace 守卫、team_notice 渲染、活动筛选序、classic 后台卡终态 note）。

> fork.80 行已按构建记录回填（AionUi 构建时 HEAD `c5f97287e`（单提交：版本号/占位 + 台账/文档落仓；代码基线 `845dd03fc..c5f97287e` 含 `3fe25b71f` fork.79 回填 + `9ae7af1f4` P5-1428 + `2ce93d5c4` P5-1435 + `b4c825620` P5-1462；已推 `7637ae710..b4c825620`）；AionCore 列 `396cc0f7`（`cccf12a5`/`4ab6018a`/`b4f73fd1`/`4c19032f`/`b1f701e3` P5-1441 + `143fd8db` P5-1420 + `f4b142da`+`396cc0f7` P5-1460；复核 P5-1453/P5-1457/P5-1461；门禁 PASS 11042 passed/53 skipped；已推 `049140c9..396cc0f7`）；aionrs 升级至 v0.2.34 `e117d14`（`45e3c40` P5-1419 + `9b90a90` P5-1437 + `e117d14` release；已推 + tag）；安装包 sha256 `020aaf86…`；含团队页内容宽度 4 档 + 设置入口、记忆召回 origin 门控、SessionMemory P2 修、team_notice 前端小修、TurnActivity 两处修复 BUG-211/212、AionCore 门禁提速 P0）。

> fork.81 行已按构建记录回填（AionUi 构建时 HEAD `abb255e9d`（单提交：版本号/占位 + 台账/文档落仓，11 文件 +488/−307；代码基线 `b4c825620..abb255e9d` 含 fork.80 落仓/回填 + `ec9a3bc14`/`851a4f951`/`3f3c3d242`/`47a6ef5c2`/`6da2777ba`、`e937f7cf9`、`e60edc2ab`、`553e71648`、`6c2b456c6`、`3a09a8542`、`9afb31c50`）；AionCore 列 `16963899`（`1ed35535` + P5-1479 四提交 + `7f9abf75`/`90f04cd7` + `6894aa53`/`66b3475e`/`f5538263` + `9826851a`/`ad5aa952`/`83254bf0` + `ffdb06da`/`ea92ec0e`/`c833dd3d`/`d44ea80e`/`fdb96914`/`08c4ad50`/`31e7acb2`/`5e66ebac`/`16963899`）；aionrs `e117d14..0a63610`（`bbbe333`/`1673334`/`0a63610`）；安装包 sha256 `8e0dca6f…`；含内容宽度扩所有会话 + 移至外观、团队页列身 bg-1、中文思考条款、微信入站媒体、自动续跑中 pill（BUG-214）、门禁与测试低项、HookEvent 日志消费、ACP probe stderr 尾（BUG-079 B1）、负责人切换缓存与 BUG-099 S 批（P5-1550/P5-1556/P5-1543）、BUG-070 A'（P5-1539/P5-1558））。

> fork.82 行已按构建记录回填（AionUi 构建时 HEAD `2c06ea9c1`（单提交：版本号/占位 + 台账/文档落仓，7 文件 +170/−148；代码基线 `9afb31c50..2c06ea9c1` 含门禁时 9 提交（代码 `2467802c3`/`6af61d808`/`95f4c64f1`/`bdf0aeb42`/`58c2c0103` + docs `abb255e9d`/`57775b603`/`83eb46bcb`/`19faaaa46`，已推 origin `9afb31c50..58c2c0103`，ahead 0）+ 落仓提交 `2c06ea9c1`）；AionCore 列 `087f4e04`（`51fd57a3..087f4e04` 10 提交，门禁 PASS `11120 tests run: 11120 passed (8 leaky), 53 skipped`，push `16963899..087f4e04`）；aionrs `0a63610`（无新提交，tag `v0.2.34`=`e117d14`）；安装包 sha256 `cda6c9414269c2cea3b6da5b08a5b1ab02f532e3bf2506e1fb56ad58c1c20631`）。

> fork.84 行已按构建记录回填（AionUi 构建时 HEAD `0281ddb24`（`release: build 2.2.2-fork.84` 落仓提交 `958951358`：7 文件 +161/−121；其后纯格式化提交 1 `0281ddb24`：5 文件 +743/−741；代码基线 `b564d6c51..0281ddb24` 含 fork87-wip 11 提交 + 落仓 1 + 纯格式化 1；门禁范围 `5fc47480b..0281ddb24` 38 提交；已推 origin `5fc47480b..0281ddb24`，ahead 0；门禁 PASS `%TEMP%\aionui-gate-AionUi\gate-20261231-093550.log`：`Test Files  740 passed (740)；Tests  7840 passed | 4 skipped (7844)`）；AionCore 列 `a1abf47f`（`9f5ebd4a..a1abf47f` 16 提交 = fork.84 候选 10 + fork.85 2 + fork.86 1 + fork.87 2 + bump 1；33 文件 +4828/−235；门禁 PASS `Summary [ 671.796s] 11257 tests run: 11257 passed (3 leaky), 53 skipped`，push `9f5ebd4a..a1abf47f`）；aionrs `v0.2.35` `abb9bfb0f`（`fd1106c`/`faec15c`/`2aa0ea3` + release；已 just push + 轻量 tag `v0.2.35`）；安装包 sha256 `7915f57b9aaf02d62b2e3f1c122d6b1610688fc9bbe044fe5bfceecaca9e7894`；含 fork.84/85/86/87 四里程碑全部候选 + S 批（aionrs v0.2.35））。

> fork.85 行已按构建记录回填（AionUi 构建时 HEAD `371f65d8c`（`release: build 2.2.2-fork.85` 落仓提交 `371f65d8c`：3 文件 +92/−82；代码基线 `5cf95cada..371f65d8c` 含 fork.85 5 提交 + 落仓 1；门禁范围 `0281ddb24..371f65d8c` 10 提交 = fork.84 后未推送 4 个 docs/台账提交 + fork.85 5 提交 + 落仓 1；已推 origin `0281ddb24..371f65d8c`，ahead 0；门禁 PASS `%TEMP%\aionui-gate-AionUi\gate-20261231-112225.log`：`Test Files  744 passed (744)；Tests  7910 passed | 4 skipped (7914)`；首次门禁 `gate-20261231-111802.log` mermaidBlockPanZoom 时序 flaky 失败后按 Lead 裁决原样重跑一次通过）；AionCore 列 `a1abf47f`（无改动；同 fork.84）；aionrs `v0.2.35` `abb9bfb0f`（无改动）；安装包 sha256 `7249a706244c4775222dafec2f65658c4903a5add262231a49f1cf7fbe188f53`；含 fork.85 P5-1802/P5-1804 5 提交 + 随门禁推送的 4 个 docs/台账提交）。

> fork.86 行已按构建记录回填（AionUi 构建时 HEAD `474188e14`（`release: build 2.2.2-fork.86` 落仓提交 `474188e14`：9 文件 +112/−101（含 6 个台账口径文件）；代码基线 `dc3e0a51e..474188e14` 含 fork.86 候选 5 提交 + 落仓 1；门禁范围 `371f65d8c..474188e14` 9 提交 = fork.85 后未推送 8 提交（3 docs/台账 + fork.86 候选 5）+ 落仓 1；已推 origin `371f65d8c..474188e14`，ahead 0；门禁 PASS `%TEMP%\aionui-gate-AionUi\gate-20270102-022625.log`：`Test Files  744 passed (744)；Tests  7915 passed | 3 skipped (7918)`（首跑即过））；AionCore 列 `dafc0ad4`（`a1abf47f..dafc0ad4` 2 提交 = `ebeb5ba3` F2 solo-goal backlog ②④ + `dafc0ad4` BUG-222；已推 origin `a1abf47f..dafc0ad4`；全量门禁：`%TEMP%\aionui-gate-AionCore\gate-20270102-015926.log`，[5/6] test `Summary [ 528.881s] 11262 tests run: 11262 passed (3 leaky), 53 skipped`，[6/6] push `a1abf47f..dafc0ad4  maintain/v2.2.x -> maintain/v2.2.x`；GATE_DONE 未见落盘——gate-push 封装进程被后台 30 分钟上限终止，以 6/6 全过 + push 成功 + 测试进程全无为完成判据）；aionrs `v0.2.35` `abb9bfb0f`（无改动）；安装包 sha256 `df7e22dde6dd2bb4ba976ad11da5cbff16c207093fb1f0465e3a583180f74934`；含 fork.86 BUG-221/F2/BUG-222 3 提交 + 随门禁推送的 8 提交）。

> fork.87 行已按构建记录回填（AionUi 构建时 HEAD `e66369646`（`release: build 2.2.2-fork.87` 落仓提交 `e66369646`：9 文件 +99/−91（含 6 个台账/手册口径文件）；代码基线 `ad1ee6718..e66369646` 含 fork.87 候选 4 提交 + 落仓 1；门禁范围 `474188e14..e66369646` 6 提交 = fork.86 后未推送 5 提交（`ad1ee6718` fork.86 回填 + fork.87 候选 4）+ 落仓 1；已推 origin `474188e14..e66369646`，ahead 0；门禁 PASS `%TEMP%\aionui-gate-AionUi\gate-20270102-050019.log`：`Test Files  744 passed (744)；Tests  7922 passed | 3 skipped (7925)`（首跑即过））；AionCore 列 `d0994ce7`（`dafc0ad4..d0994ce7` 1 提交 = `d0994ce7` B Antigravity 已验证版本 agy 1.6.7；已推 origin `dafc0ad4..d0994ce7`；全量门禁：`%TEMP%\aionui-gate-AionCore\gate-20270102-043208.log`，[5/6] test `Summary [ 511.725s] 11262 tests run: 11262 passed (3 leaky), 53 skipped`，[6/6] push `dafc0ad4..d0994ce7  maintain/v2.2.x -> maintain/v2.2.x`；GATE_DONE 未见落盘——gate-push 封装进程仍在后台任务中未收尾，以 6/6 全过 + push 成功 + 测试进程全无为完成判据）；aionrs `v0.2.35` `abb9bfb0f`（无改动）；安装包 sha256 `a5706fb70bb7245ad9800d98face334f790cdcde879c37b762b86d666c17a35f`；含 fork.87 B Antigravity agy 1.6.7 与 F2 前端 epoch 守卫 2 提交 + 随门禁推送的 5 提交）。
> fork.88 行已按构建记录回填（AionUi 构建时 HEAD `deb79b6e5`（`release: build 2.2.2-fork.88` 落仓提交 `deb79b6e5`：6 文件 +108/−102（package.json 版本号 + CHANGELOG/VERSIONING/ISSUES/BUG-142/c01-antigravity 5 个台账/手册文件）；代码基线 `e66369646..deb79b6e5` 含 fork.88 候选 16 提交 + 随门禁推送的 fork.87 回填 `298901fdf` 1 + 落仓 1；门禁范围 `e66369646..deb79b6e5` 18 提交 = fork.87 后未推送 17 提交（`298901fdf` fork.87 回填 + 候选 16）+ 落仓 1；已推 origin `e66369646..deb79b6e5`，ahead 0；门禁 PASS `%TEMP%\aionui-gate-AionUi\gate-20270102-193505.log`：`Test Files  743 passed (743)；Tests  7917 passed | 4 skipped (7921)`（首跑即过））；AionCore 列 `18f6b0b5`（`d0994ce7..18f6b0b5` 6 提交 = `81020a4f` 门禁泵 v1 + `9d58e202` ExitPlanMode 宿主二次抑制 + `1f1ec365`/`a39ed9c7`/`58c6b86e` BUG-142 阶段 A agy acp opt-in + `18f6b0b5` 门禁泵 v2；已推 origin `d0994ce7..18f6b0b5`；全量门禁：`%TEMP%\aionui-gate-AionCore\gate-20270102-191924.log`，[5/6] test `Summary [ 467.958s] 11291 tests run: 11291 passed (3 leaky), 53 skipped`，[6/6] push `d0994ce7..18f6b0b5  maintain/v2.2.x -> maintain/v2.2.x`；GATE_DONE exit=0 落盘 2027-01-02T19:34:22+08:00，push→finished 约 4 秒（门禁泵 v2 首次真实门禁生效））；aionrs `v0.2.35` `abb9bfb0f`（无改动）；安装包 sha256 `002ac4ea7253c48341e3db4c29563f025b205aed24010f03abbd813e417a59d8`；含 fork.88 ExitPlanMode 宿主二次抑制、BUG-142 阶段 A agy acp opt-in 灰度、移除团队页规则状态圆点三产品改动 + 门禁泵 v2 + 台账/手册/docs）。
> fork.89 行已按构建记录回填（<待回填（回填：注记）>）。

> 该表由出包任务维护，`CHANGELOG.md` 的构建记录作为详细依据。
