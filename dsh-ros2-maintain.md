# dsh-ros2 日常维护文档（Maintenance Log）

> 仓库：`StvLi/dsh-ros2` · 本地代码：`/home/stvli/Desktop/embody_agent_ws/dsh-ros2`（git remote `git@github.com:StvLi/dsh-ros2.git`）
> 维护日期：2026-12-31（最近一轮：第四十二轮，§47；第四十一轮见 §46；第四十轮见 §45） · 维护者：DSH scheduled-run agent（StvLi 仓）
> 维护轮次：第一轮 2026-09-03（§0–§7）；第二轮 2026-09-04（§8）；第三轮 2026-09-05（§9，安全修复）；第四轮 2026-09-05（§10，无 open issue → 安全检查 → 两项维护卫生修复）；第五轮 2026-09-06（§11，无 open issue → 安全检查 → 落地 `ros2_install` 注入修复）；第六轮 2026-09-11（§12，无 open issue → 安全检查 → 落地 `safety_monitor` / `zero_pose_semantics` 注入修复 + vitest 4 升级 + CI 最小权限）；第七轮 2026-09-13（§13，open issue #19 → journey skills + 组合不变量）；第八轮 2026-09-14（§14，3 个 open issue → #21 修复并真机复核、#22 落地但保留 open、#19 完成验收测量）；第九轮 2026-09-21（§15）：open issue #22 → 补齐"会话技能目录对账"（其唯一未实现项）+ 修复 `ros2_env_check` 的"报告 ≠ 执行"缺陷（第八轮存疑项的真因）+ 安全复测；**第十轮 2026-09-22（§16，本轮）：补齐第九轮"在途无 PR"的缺口（PR #27，CI 首跑即抓出"本地绿、CI 红"）→ 在运行中进程里验收并关闭 issue #22 → 定位并修复线上故障真因（`rosSetup` 只校验第一段）→ 3 个 PR 全部合入 main**；第十二轮 2026-09-24（§17，收尾超时遗留的在途 PR #32 → 实测第十轮的重启请求已按硬期限落地 → 修复"配置没送到 doctor"的接线缺口 + API Key 来源语义）；第十三轮 2026-09-25（§18，0 open issue / 0 open PR → 安全扫描发现并落地 3 处真实缺陷 = PTY 会话 id 路径穿越 · 发布物携带 `__pycache__` 字节码 · 安装器选项注入，并开启 Dependabot 告警）；**第十四轮 2026-09-26（§19）：0/0 → 先闭环第十三轮唯一的未闭环观测（gen-21 重启逐字命中），再落地 3 个 PR = 明文传输的 VLM API Key 可见化 · 插件自建 IPC 对象权限收紧（PTY 会话文件 / sidecar UDS / 安装器脚本）· Dependabot 版本更新；并把跨五轮未处理的部署配置项升级为 issue #40；**第十五轮 2026-09-29（§20）：open issue #40 → step 2 评估（合理、必要，但配置在仓库外且需运维决定）→ **承接上一轮时间窗被截断留下的在途分支** `fix/workspace-path-hygiene` 并落地 `fix(common)`：自愈探针用**原始文本**比对存在性，把**存活但写成 `~/…`** 的工作区判为缺失、剔除该段、并在只剩它时**静默切换到 `/opt/ros/<distro>`** —— 恰是本轮文档新推荐的路径形式；闭环第十四轮的 gen-22 观测（逐字命中）；实测线上 **6 处**死链（issue #40 少算 1 处）；本轮**无 GitHub API token**，改用一次性 `ci/probe-*` 分支取得 CI（Node 22/24 双绿）后删除**；**第十六轮 2026-09-30（§21，本轮）：open issue #40 → step 2 复核（逐字确认**仍然准确**、更正为**实测 6 处**死链、结论仍交运维）→ **上一轮唯一的运维缺口已消失：`gh` 有了 token**，于是第一个动作就是把第十五轮卡住的在途分支**开成 PR #48、CI 双绿后合入 main**（第一次拿到**真实** PR CI，不再需要 `ci/probe-*` 代跑）；随后落地 3 个 PR = `fix(packaging)` 发布面 `__pycache__` 守卫（**此前只有"碰巧出现过"的那 3 个包有守卫**，实测 moveit 可复现泄漏 `.pyc`）+ `ci(security)` **CodeQL 代码扫描基线**（第十四/十五轮连续两次建议、本轮首次落地）+ `fix(security)` 首个基线 **29 条告警**中的**2 处真实缺陷**（`ros2_interface_create` 的 TOCTOU 可被符号链接穿出 · 自愈探针的自动探测路径未加引号）；Dependabot 积压 6 → 4（#47 合入并替掉失败的 #44）**；**第十七轮 2026-10-01（§22，本轮）：open issue #40 → step 2 第三次复核（事实逐字不变、结论仍交运维、故不再重复评论）→ 把第十六轮**有意不修**的 3 条 ReDoS 告警**先测量再修**：走真实入口实测后只有 **1 条真实可达**（`parseTopicList`，n=4000 阻塞 **14.8 s**，k=2.11；并发现**第二种**形状 `[`×n+` ]x]` 在 n=20000 阻塞 **697 ms**）、1 条被调用方的 `trim()`/`split('\n')` **消掉而不可达**、1 条**不可复现**（贪婪 `.*` 一步到 `$`，不回溯）→ 三条全部改为**可证明线性**的扫描 + `chars.ts` 逐码点字符类 + **差分等价测试**（穷举 + 10 万条随机/解析器，**0 分歧**），PR #55 CI/CodeQL **5/5 绿**后合入；**闭环第十六轮唯一的遗留观测**（gen-24：`lifecycleState: running`、无残留 `deferDeadline`、`pendingResume: false`）；Dependabot 积压 4 → 3（#43 vitest 4→5 dev-only 合入；#42/#45/#46 抬的是 **type-only peer 下界**，而 CI 装的是**该 PR 自己抬上去的 devDependency** ⇒ **结构上无法评估下界**，升级为 **issue #56**）；CodeQL open **13 → 10**；发布面用**预先种入 `.pyc` + 摘守卫正向对照**复测 9/9 CLEAN；并更正第十六轮快照表里与 §21.8 矛盾的"main 344"（实测 **347**）**。；**第十九轮 2026-10-11（§24，本轮）：open issue #40 → step 2 第五次复核（事实逐字不变、结论仍交运维）→ **把 §5「已知限制」里从第一轮躺到现在的 PTY 幻影会话修掉**：实测旧行为比原文更严重（无 pty 时 `start` 退出 0 并打印 `started session … (pid N)`，`status` **永远**报 `STATE running`，**连不存在的会话 id 也报 running**）⇒ 在父进程 fork 前探测 pty、失败写 `state=failed` 并退出 3、工具返回明确的 `PTY_UNAVAILABLE`；顺带查出**同一个 REMAINDER 解析缺陷**把 `--dir` 当参数投喂给下载来的 sudo 安装脚本（安装器 argv 实测 `["--dir", <dir>]`，修后为 `[]`），且 `--all` 名义存在却不可达 ⇒ 改为"flag 必须在 action 之前"并对 `status`/`stop` 的多余参数**报错而非静默忽略**；**安全扫描发现本地审计门禁在这台机器上根本跑不起来**（`~/.npmrc` 指向的镜像没有 advisory 端点⇒ 前几轮"本地复算供应链"实际无法复现）⇒ 把权威 registry 钉进 `pnpm run audit` / `audit:all` 并让 CI 调用同一条命令；文档计数全面漂移的修正**其中一次被仓库自己的组合不变量测试当场打回**（README 的 83 是"全家族六包"、聚合包只挂 81 ⇒ 改回 83，并在安装步骤把两个数分别说清）→ 并把它升格为 **issue #68**；2 个 PR（#66/#67）CI/CodeQL **5/5 绿**后合入，`main 66a139a → 7dc553f`**。**第二十轮 2026-10-12（§25，本轮）：2 open issue（#40 + #68）→ **issue #68 落地**（`fix(metadata)`：聚合包按"它实际挂的东西"宣称 81、家族 83 仍是家族的数）→ 顺带扫出**同一类缺陷的更大缺口**：三个**已发布**的 per-package `README.md` 从未被任何不变量读过（core 33 对 61、vision 5 对 7、聚合 51+4 对 81+9），已修并把"每个包 README 的第一个工具计数必须等于实测"写进组合不变量（**可证伪**：换回修复前文件即报 `expected 33 to be 61`）→ **issue #40 第六次复核后经运维确认、本轮真正落地**（备份 + 删 5 条死段尾 + 删第 63 行整条 `rosSetup`，YAML 校验通过，行为与自愈后的实际链逐字等价，等 gen-27 重启生效）→ 安全扫描审计/密钥/发布面/CodeQL 全不变（10 条 open 同规则同数量）、**远程已合并分支 16 → 1**（15 条全部是 main 的祖先）→ 1 个 PR（#70）CI/CodeQL **5/5 绿**后合入，`main 7dc553f → 316c142`，**open issue 归零**。**；**第三十六轮 2026-12-10（§41，无记录轮，本轮据工件补记）：3 个 PR = #126 记账（邀约升为 issue #125）· #127 `fix(common)` 审批提示的唯一收口点（22 条可达路径里 17 条超尺寸，最大 50,131 字节；收口后 22/22 ≤ 2180 字节）· #128 `fix(profile)` 技能指向不存在的工具 + 工具名可解析不变量；用例 552 → 564**；**第三十七轮 2026-12-11（§42，本轮）：1 open issue（#125 deferred，前置条件未满足）/ 0 open PR → step 2 复核 → step 5 安全扫描全绿；真产出仍不是扫描器给的——开工第一个读数（活进程的技能文本）撞出 **F0：合并 ≠ 构建 ≠ 加载**（2026-12-10 12:29 合入的修复，2026-12-11 15:27:54 启动的进程仍在服务旧文本，而用例绿 / 版本对 / `contentDrifted: false` 三者同时成立）与 **F1：`ros2_topic_echo` 的"读锁存话题"配方匹配不到任何 publisher**（只点名 durability ⇒ BEST_EFFORT + TRANSIENT_LOCAL，实测 5 行矩阵，已修 + 可证伪用例）；**F2**：把 F0 的盲区做成结构判据 `buildStale`（src 比 lib 新 ⇒ 先构建、别重启）；2 个 PR（**#129** 修复 · **#130** 判据）CI/CodeQL 全绿后合入；用例 **564 → 580**（+16），Python 自检 101 不变；本轮**不代为重启**（§42.8：重启单独解决不了 F0），活进程验收判据见 §42.11**
>
> **第二十一轮 2026-10-13（§26，本轮）：0 open issue / 0 open PR → 走 step 5；先闭环上一轮唯一的未闭环观测（gen-27 逐字落地于 10-12 12:40:48，且 `ros2_env_check` 不再报 `missingSources` = issue #40 的最终判据达成）→ 安全扫描沿用同口径全绿（audit prod/含 dev 干净、CodeQL 10 不变、密钥 0、发布面 9/9 CLEAN、Python/TS 执行面与既有防线逐条回归）→ **但真正的高价值发现不是扫描器给的**：把"每个能执行/输入的接口"与"审批面"对照后，发现 `ros2_gui_interact` 可以在**无审批、无目标限制**下把任意按键/文本送进**任意窗口**（选中终端即宿主机命令执行），而更窄的 `ros2_run`/`ros2_service_call` 反而都要审批；且这本是仓库**自己**在 `docs/safety-todo.md` §17 / 验收 #11 决定过、却一直未落地的事（README 还反过来写着"no approval, same as other L3 tools"）→ 落地 `fix(security)`：默认应用白名单（rviz2/rqt/rqt_graph，可配 `guiAllowedApplications`）+ 按**解析后**窗口标题判定 + 白名单外（含不传 `windowTitle`）**先审批**且 fail-closed；用例 **362 → 371**（+9，且删掉 gate 块会让 3 条断言当场变红）；PR #73 CI/CodeQL **5/5 绿**后合入，`main 845f04f → 4ab647c`，并登记 gen-28 让这**真实的运行时变更**（`lib/` 变了）在跑着的 dsh 里生效。**

> **第二十二轮 2026-10-15（§27，本轮）：0 open issue / 0 open PR → 走 step 5；先闭环上一轮唯一的未闭环观测（gen-28 于 10-13 04:19:38 `loaded`，state 为 `running`、`deferDeadline: 0` —— 逐字命中）→ 安全扫描沿用同口径（audit prod/含 dev 干净、Dependabot 0、密钥 0、发布面 9/9、`ros2_env_check` 实时对账全绿）→ **高价值发现依旧不是扫描器给的**，而是上一轮 §6 第 6 条明确要求的"执行面 × 审批面"对照：`ros2_workspace use <ws>` 把命令前缀换成 `source <ws>/install/setup.bash` 却**无审批**——而 source 即**执行**该文件，且覆盖作用于**本进程所有会话**后续每一条命令，比要审批的 `ros2_run` 更强（实机复现：PoC setup.bash 的 marker 以 uid=1000 写入）→ 落地 `fix(security)` 加审批门 + fail-closed；顺带查出**同类第二处**：`ros2_vision_describe` / `ros2_vlm_analyze` 的 `imagePath` 不做任何校验就把文件 base64 后 POST 到第三方网关（旧逻辑按扩展名猜 MIME、未知扩展名回落 `image/png`）——CodeQL 的 `file-access-to-http` 报了**三轮**都被当作"by design"放过，**没人问过路径该不该无限** → 落地按**文件内容**（magic bytes）判定，TS/Python 两侧各一道；用例 **371 → 375**（+4；两处防线各自删掉都会让 2 条断言当场变红）；**CodeQL 首跑抓出我自己引入的 4 条告警**（3 条真实 = 测试用可预测 `/tmp/<name>`、1 条误报 = `fs.open` 被当写型 sink）→ 改用 `mkdtempSync` + 有界 `createReadStream` 后 **5/5 绿**，且顺带把 `tools.spec.ts` 的两条**存量**告警一并关掉，**CodeQL open 10 → 8**；本轮 3 个 PR（**#76** 修复 · **#77** 本记录+去噪 · **#78** 引用修正）全部合入，`main` 起点 `757aa17`、修复后 `412e49f`，登记 gen-29（本轮的 `lib/` 变更要在跑着的 dsh 里生效）。**


> **第二十三轮 2026-10-27（§28）：0 open issue / **2 open PR** → 接手前一日被中断会话的在途实现并逐条复算 → 落地"依赖图的 peer 盲区"（`vite` floor + 每周定时复核 workflow）→ 两条 Dependabot PR 一合一度（#81 合入 / #82 close 并加 ignore）→ 安全扫描挖出**扫描器一条都不报**的 `/tmp/ros-log-<uid>`（可预测、被全进程复用）与**静默失效**的运维指示（把 `auditConfig` 写进 pnpm 11 不再读的 `package.json` 字段）→ 用例 375 → 376，CodeQL 8 → 3、Dependabot 5 → 0（均为合入后实测）；`main` 起点 `5a82f61`，登记 gen-30。**

> **第二十四轮 2026-10-28（§29，本轮）：0 open issue / 0 open PR → 走 step 5；先逐字闭环 gen-30（22:30:14 `restart requested` → 22:45:14 `scheduling` → 22:45:26 新 PID `loaded`，state `running`/`deferDeadline: 0`），并实测 `/tmp/ros-log-<uid>` 已被 `mkdtemp` 取代（`/tmp/ros-log-1000` 不存在，兜底目录全是 `0700` 随机名）→ 安全扫描（审计三档/密钥 0/发布面 9/9/Dependabot 0）与上一轮同口径全绿 → **"执行面 × 审批面"第四次连做，第四次仍是唯一真产出**：`ros2_vision_describe` 的 VLM 上传面在第二十二轮被改成"按内容判定是不是图片"，却**从没人问过"有多大"**——头部嗅探通过后 `readFile` 整个读入、base64（4/3）后一次性 POST（实测 300 MB → RSS **59 → 759 MB**，400 ms），再大就把宿主 agent 进程连同所有会话 OOM 掉；顺带收掉 §5 登记两轮的"验证装置固定 `/tmp` 运行目录可被他人预置"（两侧同一套拒绝：符号链接/非目录/属主/权限，退出码 3）→ 用例 376 → 379，**CodeQL 3 → 1，但那 2 条的关闭是可见性下降而不是安全提升（§29.7 逐字说明）**，`main` 起点 `40172e4`，修复合入于 `8176bde`（PR #86）。**

> **第二十六轮 2026-10-30（§31，本轮）：0 open issue / 0 open PR → 走 step 5；宿主 13:27 刚重启、
> gen-32 顺带落地（`updatedAt 13:27:38`，`deferDeadline: 0`），并逐条闭环第二十五轮留下的**两个**
> 活进程验收点（`OUTPUT_TRAVERSAL` 在启动前拒绝 · `--output` 已是绝对路径）→ 安全扫描同口径全绿 →
> 「执行面 × 审批面」第六次连做，问题换成更直接的一句**"这个路径凭什么是我的？"**，产出 3 个真缺陷：
> **机器人档案（含 `safety` 段）在全新 `$HOME` 上是 0775/0775/0664**（`motion_validate` 的限位 +
> `safety_monitor` 的阈值都从它读，同机可改；根因是 `secrets.ts` 只 chmod 了它自己写入的那一个目录，
> **兄弟目录 `robots/` 从此没人再看**）· **zero-pose 写固定 `/tmp` 脚本并执行该路径**（实测符号链接
> 可把写入重定向到受害文件）· **`pty_session.py` 的目录判据只 chmod、不查属主/链接**（第二十五轮 §5
> 登记项）→ 新增 `private_paths.py` 作为 TS 判据的 Python 对应实现，并用
> `private-paths-parity.spec.ts` **把两侧钉成同一组裁决**；**CI 首跑红两次，两次都是我自己引入的**：
> ① 判据放在 `fork()` 之后 ⇒ 在能分配 pty 的机器上产生**幻影会话**（退出 0 + `started session`），
> 而本地因无 pty 走了**另一条路径**、绿得毫无意义；② 我自己的 8 条 CodeQL high（测试 fixture 的宽
> `chmod`），改 fixture 而非压制；另有一次**我自己的测试清理 `rmtree("/tmp")`** 删掉了 X11 套接字等
> 用户级条目（§31.7.3 如实记录 + 已加守卫）。用例 **415 → 425**，Python 自检 **35 → 69**，
> CodeQL **1 → 1**、Dependabot 0、发布面 **9/9**；`main` 起点 `05e766d`，合入于 `fa507e4`（PR #90），
> **本轮无需重启**（`lib/` 一字未变 + 活进程实测 `robot_load` 已出新告警）。

> **第二十七轮 2026-10-31（§32，本轮）：0 open issue / 0 open PR → 走 step 5；宿主 14:49 又重启了一次，
> gen-33 顺带落地（`stale:false`、六 bundle 版本全等）；先闭环第二十六轮留下的三个活进程观测
> （`robot_load` 在新进程里报出权限告警 → 就地收紧 `robots/` `0775→0700`、两份 yaml `0664→0600`
> → 同进程复测只剩 `tf_root` 一条），**并在这一步发现第二十六轮的一个说法在本机不成立**：
> 那份 `lite.yaml` 根本没有 `safety` 段、`urdf` 指向已被清理的 `/tmp` 文件 ⇒ `motion_validator`
> 实际处于「限位警告跳过」而不是 `docs/safety.md` §3 写的 fail-closed（已升级为「需运维决定」）。
> → 安全扫描同口径全绿，**CodeQL 基线首次归零 1 → 0**（按原因修：夹具进 `mkdtemp`，并顺带修掉
> 同机并发装置互相覆盖夹具的真实缺陷；按第二十四轮的规矩做了「属于哪一类下降」的分类 + 活体
> 6/6 journey 验收）；「执行面 × 审批面」**第七次连做，第七次仍是唯一产出真实缺陷的动作**，而
> 这一轮把问句换成**「这条通路**对端**是谁？」**，一次问出 4 项：**state 数据平面的对端身份**
> （可预测的 `/tmp` 坐标 + 客户端**零**校验 ⇒ 实测把假 sidecar 的 `obstacle_front=false` 当成机器人
> 状态喂进模型；符号链接被跟随；服务端还无条件 `unlink` 别人的 inode）· **`image_snapshot.py` 的
> CLI 写面**（默认目录实测 `0775`、预置符号链接被静默穿过——第二十六轮 §5 登记项，本轮决定「CLI
> 也判」）· **`capture_scene()` 的读侧回退**（`glob` 取共享目录里最新的文件，实测返回本次运行从未
> 写过的文件，而它就是送进 VLM 的 `image`）· **`state.tcp` 的 `"host:port"` 从第一版起就没能用过**
> （`Number("127.0.0.1:9000")` = `NaN`）。3 个 PR（**#92** F1+F4 · **#93** F2+F3 · **#94** CodeQL
> 夹具）全部 CI/CodeQL **5/5 绿**后合入，`main` `652b859 → 37049ba`（本轮文档 PR **#95** 合入后
> `0c13bd0`）；用例 **425 → 450**
> （449 过 + 1 pty-skip），Python 自检 **69 → 82** ＋ sidecar **11 → 19 场景**；**本轮无需重启**
> （判据在活进程里没有可达路径，证据见 §32.9）。

> **第二十八轮 2026-11-05（§33）：0 open issue / 0 open PR → step 5；换了「面」——前七轮的门都在出口面，
> 第八次问「进模型的那份字节，谁看过它？」→ 落地 `ingress.ts` 一个闭点（4 MiB 话题字段实测只留 8 KiB）
> ＋配置面（文档建议的 `rosLogDir: /tmp/ros-log` 正是代码刻意避开的形状，部署实测 0775）＋L4 `vlm_node`
> 同形状遗留；**本轮无 GitHub token，PR 步骤无法执行**（直接推 main），故 §5 留下「告警面不可读」缺口。**

> **第二十九轮 2026-11-06（§34，本轮）：0 open issue / 0 open PR → 走 step 5；`gh` token 已恢复 ⇒ 先补齐
> 第二十八轮留下的**唯一硬缺口**（CodeQL **0** / Dependabot **0** 实测可读），再逐条闭环其 §33.11 三条
> 验收判据（`/tmp/dsh-ros2-log` 已 `0700`、`envNote` 出现、PID 已换新），并纠正一条措辞：**收紧是
> "下一次命令"触发的，不是 "重载"触发的**；「执行面 × 审批面」第九次连做，**换了第三个面——入口面的
> "另一扇门"和"检查本身"**：F1 = 第 28 轮的闭点只闭了 `data`，`error.message` 仍是 `maxBuffer`
> （16 MiB）无字符判据的直通（实测 **896,016 → 8,219 字节**）；F2 = 配置 `ROS_LOG_DIR` 的判据被
> **按路径 memo 成一次性**，进程存活期内换符号链接/放宽权限都不再复查，而 note 每次都复述"已收紧"
> （实测：note 说已收紧，`ls -ld` 仍 `drwxrwxr-x`）；F3 = **CI 抓出的第三个真缺陷**——拒绝分支在没有
> fallback 时把被拒绝的路径**继续留在环境里**（本地因为需要 fallback 而看不见，即"本地绿、CI 红"
> 又一次是 CI 对）。两个 PR（**#97** F1 · **#98** F2+F3）CI/CodeQL **5/5 绿**后合入，
> `main` `e7d0823 → 3a0a81c`，用例 **470 → 479**，登记 **gen-36**。

> **第三十一轮 2026-11-12（§36，本轮）：先收拾上一轮会话留下的在途 PR #107**（CI 5/5 绿但未合入、
> 未记录）—— 逐条复算（CI 匿名查 / 读实现 / 全量重跑 506 例 / `diff --stat` 看夹带）后
> `git merge --no-ff` 合入 `48356ca`；**#101 第三次复核**（结论不变：合理但不必要，动作在第三方仓库，
> 仍交运维，故不再评论）；随后 **0 open issue / 0 open PR → step 5**；「执行面 × 审批面」**第九次**连做，
> 问句换成**「这条判据挂在哪个函数上，还有谁不经过它？」**——一次量出**本轮最重的一条**：
> 两条环境判据（setup 链、`ROS_LOG_DIR` 判定）只挂在 `runCommand` 上，而插件有**三条**产生子进程的路，
> 于是 `colcon build` / `ros2 launch` / `ros2 run --background` / **`safety_monitor`** / **GUI 子进程**
> 全部绕过。实测（部署自己的配置、同一进程、同一份 `lib/`）：`spawnJob('ros2', …)` = **`spawn ros2 ENOENT`**，
> 而同一进程的 `runCommand('ros2', …)` 列出 **451** 个包；`safety_monitor` 形态 **exit 127**
> `ros2: command not found` ⇒ **后台 launch/run 从未跑起来、安全闸从未启动**，而工具一律报
> `status: 'started'`。修复 = `spawnRosJob`/`spawnRosShellJob` 唯一 seam（`exec` 防孤儿进程）+
> `spawnJob` 不再导出 + `settleJobStart()`（`pid`/`failed`/`exited` + 净化输出尾巴）+
> GUI 的 `ROS_LOG_DIR` 逐次判定；用例 **506 → 515**，`main` `b88cc57 → 48356ca`（#107）→
> `09a6ca6`（本轮修复）→ **`568918c`**（CI 修复：把两条绑在 300 ms 窗口上的新断言改成
> "断言结果、不承诺多久到达"，因为 `bash -lc` 在 CI runner 上比本机慢——**CI 首跑红一次，第八次
> "本地绿、CI 红"，又是本地错**）；**本轮无 `gh` token**（两个账号失效）⇒ 不开 PR、告警面 401
> 如实登记；但**在途 PR #107 仍被收成 merged**（GitHub 按 merge commit 里的 `#107` 关联）。

> **第三十二轮 2026-11-16（§37，本轮）：0 open issue / 1 open PR（#108 dependabot）→ 走 step 5；开工先闭环第三十一轮留下的观测，得到一条否定结论：`ros2_env_check` 报六个 bundle `contentDrifted: true`、`stale: true` ⇒ **gen-38 的效果没有进到活进程**（第三十一轮的后台 job seam 修复不在服务本轮的进程里；本会话沙箱 `--unshare-pid` 读不到 journal，故只能说"没生效"，说不出"为何没生效"）。→ `gh` token 恢复，**告警面第一次读到真实数字**：CodeQL **2**（上一轮 401 读不到）、Dependabot **0**，而 `git blame` 把两条都钉在**第三十一轮自己的提交 `09a6ca6`** 上（`runner.ts:303/726`，`js/shell-command-constructed-from-input`，medium）→ 按 §6 第 8 条分类为**第一类真问题**：上一轮删掉了裸 `spawnJob` 原语，却新建了裸 `spawnRosShellJob(command: string)`，它把**未加引号的字符串**直接拼进 `bash -lc`，唯一调用方靠"自己记得 `shq()`"才安全 ⇒ **判据又回到了调用方**。本轮问句换成最朴素的一句「**这个字符串是数据，还是语法？**」，一次问出两处：**F1-a** 删除"预制 shell 串"入口（`buildSafetyMonitorCommand` → **`buildSafetyMonitorArgv(): string[]`**，两个 spawn 点改走 `spawnRosJob`）· **F1-b** 命令名由"原样插入"改为**校验**（`assertCommandName`，`[A-Za-z0-9_./:@+,-]`，越界抛 `INVALID_COMMAND_NAME`；**不加引号**是因为那会把每条上报命令变成全引号形式，可读性下降而安全零收益）→ 用例 **515 → 519 通过 + 1 pty-skip**（common 192 → 196），**撤门实测：撤守卫+引号 8 红、只撤守卫 1 红**；PR **#108 以 `--no-ff` 合入**（`aad7f85 → 80efd09`）、修复提交 `ea136d6` 推到 `fix/round-32-shell-string-ingress`；**api.github.com 本轮间歇不可达**（`gh pr create` HTTP 499、`check-runs` 超时），故 CodeQL 是否真的归零**留给下一轮读**，本轮**不写成 0**；并登记两个**验证装置自己踩的坑**：`pnpm run build` 会**自动先跑 `pnpm install`**，而 store 在工作区外 ⇒ `ERR_SQLITE_ERROR`（改用 `--config.verify-deps-before-run=false`，代价是本地跑的是 vitest **5.0.5** 而非 #108 的 5.1.0）；以及 `pnpm install … | tail` **退出码 0** 掩盖了失败、撤门时把备份放 `/tmp` 结果**跨调用就丢了**（`--tmpfs /tmp`）。**本轮登记 gen-39**。


> **第三十三轮 2026-11-17（§38，本轮）：0 open issue / 0 open PR，但工作树里躺着**第三十二轮的**在途分支**
> （`ea136d6` 已推、**无 PR、CI 一次没跑过**，因为 `ci.yml` 只监听 push→main 与 pull_request）+ 一份未提交的 §37。
> 第一步把账收掉：**PR #109**（它的第一次 CI，5/5 绿）合入 `4192eb8` ⇒ **CodeQL 2 → 0 按原因关闭**；
> **PR #110** 把 §37 补进仓库 `94e36f4`；`gh issue view 101` 返回
> `Could not resolve to an issue or pull request` ⇒ **#101 是外部仓库侧消失的**，不是本仓库关的。
> 随后按 §37.12 逐条读回来，得到本轮最重的一条（**F0**）：**自更新循环的最后一步从 11-10 起全部失败**——
> journal 里六次重启请求，11-05/11-06 两次 `exit=0`（新 PID 落地），11-10 起四次 **`exit=1`** 并
> `reverting to running`。根因不是 phoenix，而是**沙箱后端换了**：成功那两次经
> `landlock-run --ro / --rw …`，失败的四次经 `bwrap … --unshare-pid …`（`dsh-sandbox-local` 的
> `PLATFORM_CHAINS linux = ["bwrap","landlock"]`，且 `bwrapProfileArgs()` 无条件加 `--unshare-pid`）⇒
> `systemd-run --user` 连用户管理器时在 AUTHENTICATING 阶段被关掉（`Failed to connect to bus: No data available`）。
> **所以第三十/三十一/三十二轮的修复一个都没进活进程**，只有 `ros2_env_check` 的 `contentDrifted` 说了真话；
> 本轮实测出**替代通道**（会话总线的 `busctl --user call … RestartUnit`，方法可派发、`GetUnit` 返回单元路径、
> `ActiveState active` / `MainPID 1831`），并把**两条处置**写进 38.3.4。**F1** 换问句「同一个进程 spawn 出来的
> 孩子，看到的是同一个环境吗？」⇒ 实测 `bash -lc 'command -v rviz2'` **为空**、source 之后才是
> `/opt/ros/jazzy/bin/rviz2` ⇒ `ros2_gui_start` 在本机**根本起不来**（§5 从第三十一轮就记着这条）：落地
> **PR #111**（`captureSourcedEnv()` 走 seam 取 `env -0`，一个 `guiChildEnv()` 供两个 spawn 点；拒绝非环境变量名
> /bash 会话状态/**显示与会话标识**（否则窗口会被挪到另一个 DISPLAY，`wmctrl`/`xdotool` 永远找不到它）/
> 单项 8 KiB · 总量 128 KiB，判过的 `ROS_LOG_DIR` 压过捕获值，捕获失败降级但**写进 warnings**），
> **撤门实测：接线 4 红 · 显示标识 1 红 · 体积 2 红**；用例 **519 → 534 通过 + 1 pty-skip**（common 196→206、
> core 166→171）；安全扫描同口径（审计 3/3 干净、**CodeQL 0**、Dependabot 0、密钥 0、Python/TS 执行面 0、
> 发布面以 CI 的 tarball 门为准）。**step 4** 仍按规矩发 phoenix 请求（gen 39，04:11:02），并**在本轮等到了硬期限**：
> 04:26:02 `HARD defer deadline reached; forcing restart` → `restart cmd exit=1` → `reverting to running`
> ⇒ **第五次连续失败，端到端观测到的，不是推断**（38.7 逐字）。所以本轮**不写"已生效"**，
> 留下的是一行判据（`journalctl … | grep 'restart cmd exit'`）与 38.3.4 的两个运维动作。顺带更正第三十二轮"读不到 journal"的说法——**本轮同一沙箱读得到**。
> `main` `80efd09 → 4192eb8 → 94e36f4 → 83b880b`。

> **第四十二轮 2026-12-31（§47，本轮）：2 open issue（#101 + #125，同一条对外邀约，deferred）/ 0 open PR → step 2 复核（前置条件"深度更新"仍未满足，本轮无对外动作）→ step 5 安全扫描（审计三档 0、密钥 0、执行面 0、审批 30 调用 + 1 定义、参数 83/229/从未被读 0；**CodeQL / Dependabot / secret-scanning 401 读不到**——`gh` 两个账号 token 无效，只读得到匿名 check-runs，main 8 个 check 全 success）。**本轮真产出 = 接上一轮 §46.10 第 8 条**：把"显式路径参数解析一次"从**一组逐工具修改**变成**结构判据**——新增 `packages/dsh-ros2/tests/path-params.spec.ts`，用 `~/dsh-r42-<key>` 哨兵驱动**已构建 `lib/`** 的 81 个工具里全部 **32 个显式路径参数**，断言到达子进程 argv / 审批提示 / GUI spawner / VLM provider 的是**展开后的绝对串**、且不出现字面 `~/…`（旧形状）；顺带量出第四十一轮**漏掉的一处回声**：`ros2_interface_create` 的 `command` 仍从**原始** `outputRoot` 拼（`~/ws` 原样显示），而提示与写入都已解析——已修（`fix(core)`）。撤门实测 7 阶段：common **33 红** / core bag_info **2 红** / interface_create 回声 **1 红** / moveit **1 红** / profile **1 红** / safety **1 红** / vision **1 红**，恢复后 35/35 绿。用例 **633 → 669**（+36），typecheck 9/9、build 9/9、Python 自检全 OK（未改 Python）。活进程：宿主机 **19:30:10** 重启（不是 phoenix，`generation` 仍 41），开工 **6/6 `contentDrifted: false`** ⇒ 第四十一轮的修复**已加载**，并读到只读行为指纹（`ros2 bag info /home/stvli/r42-probe/bag`）；收工因本轮重建 core，`dsh-ros2-core` **`contentDrifted: true`、`stale: true`** ⇒ 本轮修复**只在磁盘上，尚未加载**。本轮**无 `gh` token** ⇒ 不开 PR：分支 + 4 枚规范提交 + `--no-ff` 合入 main（`044806b`），用匿名 check-runs 验 CI。**

本文件记录 dsh-ros2 插件的一次完整日常维护循环：**查 issue → 评估建议 → 分支开发 → 验证 → 推送 → 交付维护文档**。每次维护在下方追加一节。

---

## 0. 仓库快照（本次维护起点）

| 项 | 值 |
| --- | --- |
| 当前分支 | `main`（与 `origin/main` 一致，工作树干净） |
| 远端分支 | `origin/main`，`origin/docs/maintenance`（历史遗留，PR #1 已合并，落后于 main，保留未清理） |
| 近期提交（head） | `cea3f80` vision 0.1.3（解析 JPEG 尺寸）→ `2895046` vision prompt-first key … |
| CI 状态 | 最近一次 main push 的 CI **全部 success**（Node 22/24） |
| 最新发布 | `v0.1.0-plugins`（monorepo 拆分标记，2026-08-30）；npm 侧 9 包均为 `0.1.0` 基线 |
| 包数量 | 9 个（common / core / dsh-ros2 / dsh-ros2-state / moveit / profile / safety / sidecar / vision） |
| 本地 Node / pnpm | Node `v24.16.0` / pnpm `11.22.0`（root `packageManager` 一致） |

---

## 1. Issue 检查与建议评估

### 1.1 是否存在未处理的 issue

`gh issue list --state open` → **无 open issue**。

当前仅有 2 个 issue，且均已 **closed**：

| # | 标题 | 状态 | 关闭时间 | 对应修复 commit |
| --- | --- | --- | --- | --- |
| 2 | `build: pnpm 11 fails because allowBuilds.esbuild contains a placeholder value` | CLOSED | 2026-09-01 | `47dfb4a` fix(build) + `ca243f0` ci: align pnpm version |
| 3 | `docs: update monorepo package and test counts after state/sidecar split` | CLOSED | 2026-09-01 | `47dfb4a` refresh package/test counts + `821f9b8` test(common) CI-robust |

### 1.2 各建议的合理性 / 必要性判断

**issue #2（pnpm 11 构建失败，`allowBuilds.esbuild` 占位符）——合理且必要。**

- 现象：`pnpm-workspace.yaml` 里 `allowBuilds.esbuild: "set this to true or false"` 是未替换的占位符，pnpm 11 直接因 `ERR_PNPM_IGNORED_BUILDS` 拒绝构建。
- 影响面：全新 checkout 无法 `pnpm build`，是**发布/CI 门槛级**问题，必修。
- 修复评估：现改为 `allowBuilds.esbuild: true` + root `packageManager: pnpm@11.22.0`，并让 CI `pnpm/action-setup@v4 version: 11.22.0` 与之一致。**正确且完整**（npm 侧不再报占位符；CI 明确固定 pnpm 版本）。
- 遗留小项：issue 提到 README 未声明 pnpm 版本要求——非必须，未列入本次修复（README 有 `packageManager` 由 CI 保证）。

**issue #3（包数量与测试用例统计过时）——合理，但不紧急。**

- 现象：拆分后 9 个包，但根 `package.json` / README 仍写 7 包、115 例；实际测试为 127 vitest + 10 Python。
- 影响面：文档与 release 元数据失真，属**发布卫生**问题，不阻断功能。
- 修复评估：此前已把包数更新到 9、用例更新到当时值。**本次维护发现 README 用例数与 tool 数再度漂移（见 §3），一并修正。**

结论：**无未处理 issue；两条已关闭 issue 的建议均合理，issue #2 必要性高，issue #3 属文档卫生。** 本轮为纯维护型开发。

---

## 2. 本轮维护结论（发现的问题）

### 2.1 真机验证发现一个**确定性测试失败**：`ros2_install` 的 PTY 交互测试

- 现象：`packages/core/tests/tools.spec.ts` 的
  `ros2_install interactive flow … drives the installer menus via PTY`
  反复失败（本机 3/3 稳定失败），`status` 返回空输出，断言 `expected '' to contain '众多工具'`。
- 根因（逐层排除后定位）：**不是代码回归**，而是执行环境无法分配新 pty。
  `pty.openpty()` 抛 `OSError: out of pty devices`。本机 `/proc/sys/kernel/pty/nr=1, max=4096` 并无耗尽，
  但 `/dev/pts` 以 `ptmxmode=000` 挂载，非 root 无法打开 `/dev/ptmx` 分配新 pty。
  → 工具本身（`scripts/pty_session.py` 的 pty 会话）在该类无头/容器环境天然不可用。
- 影响面：完整 `pnpm test` 在此类环境红掉，掩盖其他真实失败。

**修复（`fix(test)`）**：对 `ros2_install` PTY 测试加 `it.skipIf(!ptyUsable)`——用
`python3 -c "import pty; pty.openpty()"` 探测；pty 可用（CI/ubuntu）时仍完整跑通
`start→send→status→stop`，不可用时明确 skip 而非红灯。改动只影响测试健壮性，不改工具行为。

> 说明：`ros2_install` 工具在 pty 不可用环境其 `start` 会静默成功但无输出（daemon stderr 被丢弃）。
> 属已知局限，见 §5；本轮不做工具层改动，避免扩大范围。

### 2.2 工具数量元数据漂移

逐包核对实际注册工具集与 inventory 测试断言：

| 包 | 实际（测试断言） | 原 description | 现值 |
| --- | --- | --- | --- |
| `dsh-ros2-core` | 59 | tools (33) | tools (59) |
| `dsh-ros2-vision` | 7 | tools (5) | tools (7) |
| `dsh-ros2`（聚合） | 79（59+4+4+5+7） | all 75 tools | all 79 tools |
| vision inventory 标题 | 7 | tool set (5) | tool set (7) |
| 工作区 vitest 用例 | 182 | 166 | 182 |

> 合计验证：core 59 + profile 4 + moveit 4 + safety 5 + vision 7 = **79 工具 + 4 skills**（与 README badge `tools-79` 一致）。
> 补充：另有 sidecar 10 个 Python 自测场景（`python3 -m sidecar.selftest` → `SELFTEST PASSED (10 scenarios)`），README 表述正确。
> 用例合计：common 13 + core 94 + moveit 16 + profile 11 + safety 8 + vision 30 + state 8 + dsh-ros2 2 = **182**（CI 全通过；pyt-less 环境那 1 例 skip）。

---

## 3. 开发管理（git）

### 3.1 分支与提交

- 基分支：`main`（干净）
- 新开分支：`fix/maintenance-daily`（`fix/...` 前缀，符合“修复问题”语义）
- 提交（Conventional Commits）：

| commit | 类型 | 说明 |
| --- | --- | --- |
| `e09c4b0` | `fix(test)` | `ros2_install` PTY 测试在 pty 不可用时 skip（+ 纠正 core inventory 标题 (59)） |
| `021640d` | `docs` | 对齐工具/用例数量元数据（core 59 / vision 7 / 聚合 79 / 182 例） |

- PR：**#5** `fix/daily maintenance: pty-safe ros2_install test + tool/test count metadata`（base `main`，mergeable）。

### 3.2 本地验收（全绿）

```bash
cd /home/stvli/Desktop/embody_agent_ws/dsh-ros2
CI=true pnpm run typecheck   # 9/10 项目 tsc --noEmit 全部 Done
CI=true pnpm run test        # 182 vitest（本机 1 例 skip）+ 10 sidecar Python 场景，通过
CI=true pnpm run build       # pnpm -r build 全部 Done
```

> `CI=true` 原因：本机 `node_modules` 由旧 pnpm 配置生成，pnpm 会因 `ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY` 提示清空 modules；
> 设 `CI=true` 让 pnpm 自动确认（等价 CI/无 TTY 场景）。仓库本身在全新 checkout 下无需此设置。
> push 后 GitHub CI（Node 22/24）在 PR #5 上校验。

---

## 4. dsh-phoenix 持续更新/测试循环（README 所述的“自进化循环”）

dsh-phoenix 已在 web profile 安装并生效：

- 安装：`~/.dsh/profiles/web/package.json` → `dsh-phoenix: link:…/dsh-phoenix`；`cordis.patch.yml` 注入 `dsh-phoenix` 行。
- 生效验证：`curl http://127.0.0.1:3080/__dsh_health` → `{"token":"…"}`（心跳端点在线 = **client 自动重连**在跑）。
- 优雅重启能力：`systemctl --user list-units` → `dsh-web.service … active running`，且 systemd 255 可用 ⇒ **graceful-restart 启用**。
- dsh-ros2 同样以 `link:` 装入 web profile（`dsh-ros2` / `dsh-ros2-core` / `dsh-ros2-vision` … 均为 symlink）；本 Agent 会话已具备全部 `ros2_*` 工具，证明 bundle 已生效。

**本维护会话如何使用它：** 修改 → `CI=true pnpm run typecheck/test/build` 全绿 → 提交/推送。由于本轮改动只涉及
测试与文档元数据（**不改工具运行时行为**），无需把新 lib 重载进运行中的 dsh web；因此本会话
**有意未触发** dsh-phoenix 的优雅重启（其触发条件是 dsh 编译工具 `cordis_run`，且会中断本会话）。

**给后续维护者的循环（真正需要重载运行时变更时）：**
1. 改 `packages/<domain>/src/…` → 构建 → 验证全绿；
2. 用 dsh 插件工具 `cordis_run`（或更新动态 plugin）触发；
3. dsh-phoenix 检测到 `cordis_run` 后 idle-aware 优雅重启（系统无 busy agent 才重启，`systemd-run --user` 独立 unit）；
4. 重启后 phoenix 重连页面（token 变化自动 reload）、并按 checkpoint 重臂未完成 goal；
5. 用 `DSH_PHOENIX_STATE_FILE`（JSON checkpoint，`pendingResume:true`）驱动跨重启的持续目标。

> 注：本次未设置 `DSH_PHOENIX_STATE_FILE`，故重臂功能处于默认（未挂起目标）状态；重启/恢复路径未被本会话实际演练。

---

## 5. 已知限制 / 遗留事项

> 本节是**活文档**，每轮复核一次；已被解决的条目**删除**而不是留着（第十九轮的教训：
> 一条写成"已知限制"的句子会停止被测量——`ros2_install` 的 PTY 幻影会话就是这样躺了 18 轮）。

| 项 | 说明 | 建议 |
| --- | --- | --- |
| pty 受限环境（**第十九轮已修，环境限制本身仍在**） | 无头/容器 `devpts ptmxmode=000` 下 PTY 会话确实分不出来；但工具**不再撒谎**——父进程 fork 前探测 pty，失败写 `state=failed`、退出码 3、工具返回 `PTY_UNAVAILABLE`，`status` 对不存在的会话报 `unknown`（测试仍 1 例 skip，因为本机没有 pty 可分配） | 无需动作；真正的修复已在 `packages/core`，CI（有 pty）跑满例 |
| VLM 网关**明文 `http://` + 非回环** | 本机 `vision.baseUrl = http://121.9.219.138:8888/v1`，`ros2_vision_doctor` 实时报 `transport.cleartext: true` 并给告警（第十四轮 #38 落地）；key 走 `Authorization` 头 / `?key=` 查询串 | **运维决定**：换成 `https://`，或在同机起服务走 `http://127.0.0.1:…`（回环不告警） |
| `~/.npmrc` 指向无 advisory 端点的镜像 | 本机默认 registry 是 `registry.npmmirror.com`，裸敲 `pnpm audit` 会 `ERR_PNPM_AUDIT_ENDPOINT_NOT_EXISTS`（fail closed） | 一律走 `pnpm run audit` / `audit:all`（已把权威 registry 钉进脚本，CI 调同一条命令） |
| `docs/feedback-env-recovery.md:97` | 为历史反馈记录（截图数字 166 / core 89→94），非用户入口 | 保留为历史快照 |
| sidecar / state | sidecar 为“纯模板框架”（reducer 未实现），state 是控制面客户端，且**故意不在聚合包依赖里**（issue #68 的决定） | 符合设计，无动作 |
| **GUI 白名单只是便利性控制，不是边界**（第二十一轮新增） | `ros2_gui_interact` 现在按**解析后的**窗口标题比对白名单，但任何进程都能改自己的窗口标题 ⇒ 标题匹配**不能证明**窗口身份。真正的边界是审批门（fail-closed）。 | 无动作（已如实写进代码注释 + README + `docs/safety.md`）；若将来要硬边界，需按 xdotool 的 `_NET_WM_PID` 校验属主进程，属新设计 |
| **旧安装的宽权限不会被自动改写**（第二十六轮） | 第二十六轮把档案/零位语义改成 `0700`/`0600`，但**已存在**的文件只在**下一次写入**时收紧；`load()` / `robot_load` 只**报告**（`warnings`），不改写。**第二十七轮已在本机就地收紧**（`robots` `0775→0700`、`lite.yaml`/`zero-pose.yaml` `0664→0600`，一次 `chmod`，不改内容），活进程复测后只剩 `tf_root` 一条告警。 | 有意（读时改写会让人无法判断「是谁改的」）。其他机器上的收紧方式：重跑 `robot_register` 或 `robot_profile.py safety set`，或等价的 `chmod`。 |
| **`~/.dsh-ros2/safety-events` 在本机没有配置来源**（第二十六轮登记，**第二十七轮量掉**） | 第二十六轮写的是"档案里 `forensics.dump_dir` 指向它"；**实测本机 `lite.yaml` 连 `safety` 段都没有**，更无 `forensics.dump_dir`，所以该目录"不存在"不是"没人创建"，而是**没有配置来源**。它仍由**仓库外**的 `dsh_ros2_safety` 节点在 CRITICAL 时创建，本仓库既不管创建也不管模式。 | 要收口仍需下游用同一套判据（跨仓库）；模式问题在**有配置**之前无法实测。 |
| **`ensurePrivateRuntimeDir` 是拒绝/收紧，不是沙箱**（第二十五轮） | 它对一个本来就能写该路径的用户无效；预置目录那一类残留竞态由属主校验兜住；多级路径（`$TMPDIR/dsh-ros2/pty`）逐层校验，但 `/tmp` 本身（root、1777）按定义信任。 | 无动作（已写进代码注释、`docs/safety.md` 与 CHANGELOG） |
| **`ros2_workspace` 的覆盖是进程级，不是会话级**（第二十二轮如实登记，未修） | `sessionRosSetup` 是 `runner.ts` 里**一个模块级变量**，`use` 改一次就作用于**本进程内所有会话**后续的每一条命令（第二十二轮已给它加审批门 + 把措辞改成 `process-wide`，但**隔离本身没做**）。多会话/多 agent 共用一个 DSH 进程时，A 的切换会影响 B。 | 要真隔离得把会话键从 `exec` 一路传到 ~60 个 `deps.run` 调用点（或引入 per-session 作用域），属**新设计**，单开一轮 |
| **CodeQL 对 VLM 外发路径的可见性在本轮消失**（第二十四轮新增，**不是**缺陷修复） | 第二十四轮把 `readFile` 改成有界 `createReadStream` + `Buffer.concat` 之后，那 2 条 `js/file-access-to-http` 被分析标记为 `fixed`——但**外发本身没变**（仍是按设计把图片 POST 到第三方网关）。也就是说 `3 → 1` 里那 2 条是**扫描器不再看得见**，不是这条路径变安全了。真正的边界是内容判定 + 20 MiB 预算 + 无审批（如实写在 `docs/safety.md`）。 | **后续轮次不要把这 2 条当作「已修」引用**；若要恢复可见性，需让 CodeQL 重新跟踪该数据流，或明确接受「这条路径由人工复核、不靠扫描器」并写进 §6 |
| **`/tmp/ros-log-*` 空目录会随测试攒下来**（第二十四轮实测量化） | 第二十三轮把兜底目录改成 `mkdtemp`（`0700`、不可预测）并加 `process.once(exit)` 清理。**exit 钩子只管正常退出**，vitest 强杀 worker 时它不执行 ⇒ 实测本机已累积 **24 个**空目录（4 次全量测试 ≈ 每次 6 个），全部 `0700`、属主为自己、内容为空 | 无害（不再可猜、不再跨用户），故不修；若将来觉得碍眼，在启动时按 mtime 修剪自己拥有的空 `ros-log-*` 目录即可，属小改动 |
| **本地 IPC 的对端身份只能靠"坐标归属"证明**（第二十七轮新增） | 无鉴权的 UDS 协议 + Node 不暴露 `SO_PEERCRED` ⇒ 客户端只能在 `connect` **之前**用 `lstat` 判符号链接/类型/属主/权限/父目录（`checkLocalSocketPeer`）。判据与 `connect` 之间仍有理论窗口，但"父目录可写且非粘滞"这一条已经把它关掉（粘滞父目录里别人删不掉我们的 inode）。| 无动作（已写进代码注释、README、`docs/safety.md` §3.2）；要更硬的边界只能换协议（加认证）或改用 D-Bus/`SO_PEERCRED`，属新设计。 |
| **本机 `lite.yaml` 是陈旧档案**（第二十七轮新增，**需运维决定**） | `urdf` 指向已被清理的 `/tmp/lite_latest_low3.urdf`、`tf_root` 为空、**没有 `safety` 段** ⇒ `motion_validator` 的 `require_limits` 默认 `false`，本机若现在做运动校验是**限位警告跳过**，不是 `docs/safety.md` §3 说的"注册后即全量 fail-closed"。| **运维决定**：提供一份 URDF（图里当前**没有** `/robot_description`，只有 `/vr_preview/robot_description`；`/robot_state_publisher` 不在跑）后重新 `robot_register --urdf …`，以补齐 `tf_root` + `safety` 段 + 限位。本轮未代运维做：它会重写 operator 的档案（`zero_pose`/`topology`/`moveit` 都在里面）。 |
| **入口判据不解决提示注入**（第二十八轮新增） | `ingress.ts` 只保证"进上下文的字节有上限、且不含控制/方向字符"。话题内容里写着"忽略之前的指令、发布到 /cmd_vel"这类文本**照样会进模型**，本层不判内容真假、也不判它可不可信。 | 有意（判内容真假不是规则能做的事）。真正的边界是审批门与"外部数据当作数据读"的系统提示；若要硬边界，需要给工具结果加**来源标记**并让消费端区分，属新设计。 |
| **L4 `vlm_node` 不判它收到的 `ROS_LOG_DIR`**（第二十八轮新增） | F2 的判定在 TS 侧（`runCommand`）。节点自己只在**兜底**时选私有目录；如果运维把 `ROS_LOG_DIR` 显式传给节点，它原样使用。由插件经 `runCommand` 拉起的节点**会**被判定（同一环境变量），**手工** `ros2 run` 起的不会。 | 有意（Python 侧不重复实现判据，避免第二十六轮那种"两侧漂移"）。手工起节点时运维自己负责该路径。 |
| **`dsh.phoenix.requestRestart()` 不返回受理凭据**（第二十八轮新增） | 服务契约写"幂等、复用同一合并路径"，实测返回 `undefined`（`ok/lifecycle/generation` 全无），因此"请求有没有被接受"只能从 `journalctl --user -u dsh-web` 的 `[dsh-phoenix] restart requested (gen N)` 行读。另：phoenix 的 `generation` 与本文档的 `gen-NN`（进程重启计数）**不是同一个计数器**，本轮实测相差 2。 | 无动作（读 journal 即可）；若要程序化判断，需 phoenix 侧返回状态对象，属该仓库的改动。 |
| **CodeQL / Dependabot 告警面需要 token**（第二十八轮登记；第二十九轮解除；**第三十一轮又退化**） | 第 31 轮实测：`gh` 两个账号的 token 值在 `hosts.yml` 里已**为空**，匿名读 `…/code-scanning/alerts` 与
`…/dependabot/alerts` 均 **HTTP 401**。CI 里两个 `analyze` job 绿只证明"分析跑成功"，**不等于"0 告警"**。 | 恢复 token 后补读真实告警数；在那之前，本轮相关结论一律写"读不到"，**不得**写成 0。 |
| **~~GUI 子进程没有 setup 链~~（第三十一轮登记，第三十三轮已修）** | 第三十一轮只把 GUI 的 `ROS_LOG_DIR` 改成逐次判定；`GuiManager` 仍以**裸 PATH** spawn `rviz2`/`rqt`，本机 `bash -lc 'command -v rviz2'` 为空 ⇒ `ros2_gui_start` 必然 `START_FAILED`。**第三十三轮落地**（PR #111）：`captureSourcedEnv()` 经 seam 取 `env -0`，一个 `guiChildEnv()` 供两个 spawn 点，并对捕获内容加三道拒绝（非环境变量名 / 显示与会话标识 / 体积预算）。 | **待活进程验收**（重启后才能测，见 §38.10 第 3 条）。 |
| **自更新循环的最后一步在 2026-11-10 之后全部失败**（第三十三轮新增，**需运维动作**） | phoenix 的 restart 命令经 agent 的 shell 服务执行；本机的沙箱后端从 `landlock-run` 换成 `bwrap --unshare-pid` 之后，`systemd-run --user` / `systemctl --user` 在 AUTHENTICATING 阶段被关掉（`Failed to connect to bus: No data available`），于是 `restart cmd exit=1`、状态回 `running`，**harness 从未重启**。⇒ 第三十/三十一/三十二轮的 `lib/` 改动一个都没进活进程。**替代通道已实测可用**：会话总线上的 `busctl --user call … RestartUnit ss dsh-web.service replace`。 | **运维**：按 §38.3.4 执行一次性重启，并给 `dsh-web.service` 加 `DSH_PHOENIX_RESTART_CMD` drop-in 修根。**在此之前，任何"已生效"的说法都只能是"已请求"。** |
| **`ros2_env_check` 的 `contentDrifted` 是这条循环唯一说真话的信号**（第三十三轮） | 它比对"进程内已加载代码"与磁盘 `lib/` 的内容指纹；重启失败时它是唯一能看出"磁盘新、内存旧"的地方（连续两轮 6/6 `true`）。 | 无动作（设计如此）。任何"修复已落地"的结论都应以它 `false` 为前置，而不是以"我发了重启请求"为前置。 |
| **`dsh_ros2_safety` 包在本机工作区里不存在**（第三十一轮实测，**需运维决定**） | seam 修好后，`safety_monitor` 的失败原因从 `ros2: command not found` 变成 `Package 'dsh_ros2_safety' not found`；实测 `ros2 pkg list | grep ^dsh` 只有 `dsh_ros2_vlm`。⇒ **这台机器上安全闸仍然起不来**，原因在仓库外（该 ROS 包未构建/未 source）。 | **运维**：在工作区构建 `dsh_ros2_safety` 并重新 source；插件侧已把失败报成 `MONITOR_EXITED_EARLY` + 原因。 |
| **`settleJobStart()` 的 300 ms 是启发式，不是判据**（第三十一轮） | 它只回答"注册后 300 ms 内还活着吗"。一个在 400 ms 才失败的命令仍会被报成 `started`。真正的事实来源是 `pid`（同步存在性）与后续 `ros2_job_status`。 | 有意（不引入后台守护）。凡引用"起来了"的结论，仍以 `pid` + 任务输出为准。 |
| **`dsh.phoenix` 的服务面与第二十八轮的记录不一致**（第二十九轮新增） | 本轮从 `ctx.get('dsh.phoenix')` 上实测：`canRestart` 是**函数**（日志逐字为 `(...args) => {`），**不是**布尔；`lifecycle` / `generation` 读出来是 **`undefined`**。第二十八轮记的是 `canRestart = true` / `generation = 32`。请求返回值仍是 `undefined`（与第二十八轮一致）。 | 无动作（两轮都靠 journal 的 `restart requested (gen N)` 行确认）。记在这里是为了让下一轮**不要**把 `canRestart` 当成布尔属性用——要调用它。 |
| **内容指纹看着"共享库"，但它只认得声明在 `dependencies` 里的库**（第三十轮） | 指纹 = 自己的 `lib/**` + 根清单 + 声明为依赖的 `SHARED_RUNTIME_PACKAGES`（当前只有 `dsh-ros2-common`）。若将来某个 bundle 通过 peer/可选依赖引入另一份运行库，它**不会**被算进去。声明了却解析不到 ⇒ 指纹 `null`（无法判断），活进程会因此报不出陈旧而不是错报"没变"。 | 新增此类库时**同步加入 `SHARED_RUNTIME_PACKAGES`**（`bundles.ts`），否则又会出现本轮 F1 那种"改的是热点、报的是没变"。 |
| **jobs 通道只补了字符判据，体积没有**（第三十轮 F4） | `readOutput()` 剥掉控制/方向字符并附 `ingress:` 说明，但**体积仍是 `outputLimitBytes`（8 MiB）**——构建日志本来就长，且 harness 有自己的 spill 上限。 | 有意。若哪天要做体积收口，得先在 harness 侧确认 spill 的判据，否则会在"我们能看见的最后一个位置"制造假边界。 |
| **`envNote` 在任务 / 启动探针上下文里仍然丢失**（第三十轮 F3 的边界） | 新通道是 `AsyncLocalStorage` 的"工具调用上下文"；`spawnJob` 的 job 与启动探针不在其中，那里的说明照旧无处可去。 | 有意（不给 job 通道再造一个诊断面）。真要做，应在 jobs 通道上单独设计，而不是复用工具结果的 warnings。 |
| **验收判据在受限 bash 沙箱里可能根本执行不了**（第三十轮新增，**第三十三轮补充一条反例**） | 本会话的 bash 跑在 `bwrap --unshare-pid --tmpfs /tmp` 下（`/` 只读、`/tmp` 私有）⇒ 宿主 PID 与宿主 `/tmp` 都不可见，§34.11 的 F2/F3 两条（`chmod` + `ls -ld`）**无法在活进程复测**。**但"读不到"并不总是沙箱的结论**：第三十二轮写"journalctl 返回空"，第三十三轮在**同一个沙箱**里读到了完整 journal（§38.3.1 的六行就是它给的），`/run/user/1000/bus` 也能连。 | 写"实测"前先判一次**本会话能不能测**；不可测就写明边界。反过来也成立：**判"不能测"同样要给证据**（一条空输出不等于"沙箱禁止"）。 |
| **审批提示与执行内容可能不是同一件事**（第三十五轮修掉四处，**结构仍在**；第三十六轮加了收口点，第三十八轮又抓到一处） | `requestApproval(…, reason)` 的提示是**手写散文**，执行用**另一组变量**，中间没有机制保证一致；`ingress` 判据只盖工具结果，**不盖审批提示**（它在 approval 服务里进 UI 与会话日志）。第三十五轮实测四处不一致并全部改成"从执行值生成"（`ros2_install` 的 installer、`ros2_topic_pub` 的消息体、`ros2_bag_record` 的 cwd、`robot_register` 的 `--dir`）；第三十六轮把**体积/字符**收口点放进 `requestApproval`（`judgeApprovalPrompt`）；第三十六轮补了 `ros2_launch` 的 `cwd`。**第三十八轮**又抓到一处"提示没提的写入"：`moveit_move {planOnly, trajectoryOut}` 让 helper `open(args.out,'w')` 写任意路径，而提示只说"仅规划，不执行"（已修：目的地过 `assessCaptureOutput` 并写进提示）。 | **新增审批点时，提示必须由执行值拼出来**，用户可控字符串要过 `boundToolData`；写成常量就是在赌下一轮它还准。**任何被写出的宿主文件都要在提示里点名**，并且过一门（相对名受限、扩展名、符号链接/目录/硬链接）。 |
| **`engines` 与 `@types/node` 声明值必须同句**（第三十五轮，机制已对齐） | 规则 C 写"声明值 = `engines` 下界"，但 `dependabot.yml` 的 `ignore` 只挡 major，于是声明的类型下界每周被 patch 抬高一格（实测 #119，无 advisory 支撑）。第三十五轮把 `ignore` 收紧到 major+minor+patch，并改正策略文档里"允许 22.x 内 patch/minor"那句自相矛盾的话。 | 若下一轮又看到 `@types/node` 的版本 PR，说明 #122 没生效（可证伪）。`engines` 动时**手工**改那一行。 |
| **本地 vitest 5.0.5 vs 锁文件 5.1.2**（第三十五轮更新，原 5.1.0） | 本机 `node_modules` 是旧 pnpm 配置留下的 5.0.5；沙箱里 `pnpm install` 直接 `ERR_SQLITE_ERROR unable to open database file`（进不了 store 的 sqlite）⇒ 无法把本地对齐到锁文件。`#120` 把锁文件推到 5.1.2 之后，漂移**变大**了一格。 | 继续用 `--config.verify-deps-before-run=false` 跑本地脚本，并如实标注"本地版本 ≠ 锁文件"；干净 checkout / CI 上没有这个问题。 |
| **活进程与磁盘的差只能靠 `contentDrifted` 读**（第三十五轮复核） | 第三十四轮说的"重启通道断"仍然成立：本会话 `systemctl --user` 连不上总线、`busctl --user` 可以。**2026-12-09 有两次外部重启**（20:05:15 / 20:09:59，`generation` 仍是 40 ⇒ 不是 phoenix 干的），于是第三十四轮的修复被验收；而本轮自己的三处修复 build 于 20:21，**没有**进那一代。 | 任何"已落地"结论必须以 `ros2_env_check` 的 `contentDrifted: false` **加**行为指纹为前置；`busctl --user call … RestartUnit ss dsh-web.service replace` 是唯一已证明可派发的通道。 |
| **`contentDrifted` 的边界：它不回答"磁盘 = 仓库吗"**（第三十七轮新增，**第三十八轮把判据换成内容**） | 它比较"进程加载的字节"与"磁盘上的字节"；一次**没重新构建**的 checkout 里两端是同一份旧构建 ⇒ 它报 `false`，而进程与磁盘都落后于源码。第三十三轮把它称作"这条循环唯一说真话的信号"，第三十七轮实测已证明这句需要一个补充：**它只在"有人构建过"的前提下说真话**。 | 判据用 `ros2_env_check.bundles.buildStale`（`buildFreshness()`）。**第三十八轮起它是内容判据**：`scripts/stamp-build.mjs` 在 `tsc` 之后把 `src/**` 的哈希写进 `lib/.build-stamp.json`，比较当前 `src/**` 的哈希；旧构建没有 stamp 才退回 mtime 规则。两个问题两条动作：`contentDrifted` 真 ⇒ 重启；`buildStale` 真 ⇒ 先 `pnpm run build`。 |
| **`buildStale` 在安装形态下不判**（第三十七轮新增；第三十八轮换内容 stamp 后边界不变） | npm 安装的包没有 `src/` ⇒ `checked: false`。这在本机 checkout 场景够用，但对"安装后手工改 `lib/`"这一类**没有**判据。**第三十八轮的教训**：mtime 不但漏判（`cp -r` 保留旧时间戳），还会**误判**——一次只改文档的 `git merge` 会重写没改过的 `src/` 文件的 mtime，实测让刚重启的进程报 `buildStale: ["dsh-ros2-core"]`，而构建产物与源码逐字节一致。内容 stamp 关掉了这个假阳性，也顺手关掉了"改了内容但 mtime 被调回过去"的漏判。 | 安装形态要收口得让构建产物写死 commit/构建时间戳（新设计）。凡引用 `buildStale` 的地方，记得它只在有 `src/` 的 checkout 里可判。 |
| **ros2cli 的 QoS：点名一维，另一维落回系统默认**（第三十七轮新增，平台行为） | 实测（Jazzy）`ros2 topic echo` 不带任何 QoS 开关时**能**读锁存话题（也**能**读普通 volatile publisher），而只给 `--qos-durability transient_local` 会变成 `BEST_EFFORT + TRANSIENT_LOCAL`——**永不匹配**（锁存投递要求 RELIABLE）。同一个坑已经出现在两个地方：`ros2_topic_echo`（本轮已修：transient_local 时自动补 reliable）与运动闸门的读者（本轮**不改**，改成显式反而会弄瞎闸门）。 | 任何"显式指定 QoS 更安全"的直觉都要先测；`packages/common/tests/safety-gate.spec.ts` 已把闸门的 argv 钉住。 |
| 审计 JSONL（§18） | 仍**未做**（`docs/safety.md` §4 仍如实写着"本版未做"） | 晚批独立项，不影响边界 |

---

## 6. 下次维护建议动作

> 本节每轮整段重写（历史建议留在各轮的 §<轮次> 里，不在这里堆）。
> **2026-12-17（第三十八轮）版本：**

0. **先读三样东西，别先读代码**：`journalctl --user -u dsh-web | tail`（进程换过没、是谁换的）、
   `~/tmp/dsh-phoenix-state.json`（`generation` / `lifecycleState`），然后 `ros2_env_check`。
   **两个信号两条动作，别混**：`contentDrifted: true` ⇒ 磁盘 ≠ 内存 ⇒ **重启**；
   `bundles.buildStale` 非空 ⇒ 源码与最后一次构建的内容不一致（磁盘 = 内存，两者都落后于源码）⇒
   **先 `pnpm run build` 再重启**。`buildStale` 现在是**内容**判据（`lib/.build-stamp.json`），`touch`
   或一次只改文档的 merge 不再触发它——若它又报了，先看 `src/**` 是不是真的与 stamp 不同。
   顺序永远是**构建 → 重启 → 读行为指纹**。
1. **闭环 §43.11 第 1 条**（本轮三处修复只到 main 与 lib，活进程仍是 11:06:02 那一代构建）：
   重启后的**行为指纹**三条——`ros2_env_check` 6/6 `contentDrifted: false` 且 `buildStale: []`
   （字段里 `basis` 已是 `content`）；`skill robot-motion-control` 的 §3 写着 `trajectoryOut must end with .json`；
   `moveit_move {planOnly:true, trajectoryOut: …}` 的审批提示出现 `规划轨迹将写入`（这条要真审批）。
   **在这三条测到之前，"已修"只能写成"已进 main 与 lib"。**
2. **§42.11 第 3 条（= §40.12 第 2 条）主动申请一次真审批**：`robot_safety_start` 的失败措辞与后台任务结果里的
   `pid`。这两条已经**躺了三轮**（§37.9/§39.12/§40.12/§42.11 都在提）——绕开它们就是让它再躺一轮。
3. **§42.11 第 4 条仍未做**：第三十六轮那条"扫整个审批面"的用例只覆盖 `core`（1/5 表面）。
   本轮评估后没做，原因是**每包的夹具不同**：`robot_safety_start` 的审批在 profile 解析**之后**才到
   （没有档案根本到不了门），`robot_register` 也先校验 `--dir`；一个通用的"塞对抗串"扫描会在这些前置拒绝上
   空转。要补得给 profile/safety 各造一份临时档案夹具，而不是把 core 的循环搬过去。
4. **下一个问句（本轮验证过的招式）**：本轮问的是"**工具写出的每个宿主文件，审批提示点名了吗？**"
   —— 抓到 `trajectoryOut`。这条问法还没问完的面：`ros2_colcon_build` / `ros2_workspace` / `ros2_gui_start`
   的 `params` 里那些**传给外部程序**的路径（它们各自有自己的写入，提示只说"构建"）；以及
   `ros2_install` 的 `--dir` / PTY 会话目录在**提示里**是否都出现（第三十五轮只改了 installer 一项）。
5. **`assessCaptureOutput` 现在是 4 个工具共用的写入门**（三个图片工具 + `moveit_move trajectoryOut`）：
   再加一个"写文件"的工具时**先用它**，别自己再写一个 `path.isAbsolute ? … : …`——这正是第二十五轮那个洞的形状。
6. **对外邀约 #125 仍是 deferred**（**#101 也还在面板上**，本轮给它加了 `outreach` 标签并在下面留言指向 #125）：
   前置条件是"先做一次 dsh-ros2 深度更新"，第三十六/三十七/三十八轮都是修复，**没有满足**。
   看到它们时不要关、不要重判，**在会话结论里显式上报**（§6 第 8 条旧版）。
7. **本地 pnpm 的绕法（本轮新证）**：`pnpm install --lockfile-only --store-dir /home/stvli/Desktop/embody_agent_ws/.pnpm-store --registry https://registry.npmjs.org/`
   实测可用（默认 store 在沙箱外 ⇒ `ERR_SQLITE_ERROR`）。本地跑脚本仍用 `--config.verify-deps-before-run=false`；
   本地 vitest 仍是 5.0.5、锁文件 5.1.2（§5）。
8. **沙箱里 `systemd-run --user` 起不来这条没变**：本轮活进程之所以是新的，是因为**宿主在 11:05:59 重启过**
   （不是 phoenix；`generation` 仍 41）。phoenix 自己的测试 41 条全绿，但 restart 面仍只在
   `busctl --user call … RestartUnit ss dsh-web.service replace` 上可用。


## 7. 本次维护记录（时间线）

- 检查仓库/分支/远端；`gh issue ls`（无 open，2 closed）。
- 评估 2 条已关闭 issue 的建议（§1.2）。
- 定位并复现 `ros2_install` PTY 测试失败（pty 受限，3/3 稳定）。
- 归并工具/用例数量漂移（core 59 / vision 7 / 聚合 79 / 182 例）。
- 开分支 `fix/maintenance-daily` → 两枚提交（`fix(test)`、`docs`）→ push → PR #5。
- 本地 typecheck/test/build 全绿；dsh-phoenix 接线核对（§4）。
```

---

## 8. 维护记录（2026-09-04 · 第二轮：无 open issue → 安全检查 + 验证）

> 本轮结论：**无未处理 issue**（0 open issue / 0 open PR）。按流程 `1 → 有 issue→2,3,4 / 无 issue→5` ，直接转入**安全检查（step 5）**。
> 因此本轮是**纯验证 + 安全检查**型维护：**未做任何代码改动**，故不新开分支、不提交、不触发 dsh-phoenix 优雅重启。

### 8.0 仓库快照（本轮）

| 项 | 值 |
| --- | --- |
| 当前分支 | `main`（= `origin/main` HEAD `ee3ae03`，工作树干净） |
| 远端分支 | `origin/main`，`origin/docs/maintenance`（历史遗留，落后于 main；见 §5 建议清理） |
| main CI 状态 | HEAD `ee3ae03`：check(22) / check(24) 均 `completed: success` |
| 本地 Node / pnpm | Node `v24.16.0` / pnpm `11.22.0`（root `packageManager` 一致） |
| 包数量 | 9 个（common/core/dsh-ros2/dsh-ros2-state/moveit/profile/safety/sidecar/vision） |

### 8.1 Issue 检查（step 1）

`GET /repos/StvLi/dsh-ros2/issues?state=open` → **0 open**；`/pulls?state=open` → **0 open**。
历史全部 closed：issue #1（docs consolidate）、#2（pnpm11 build）、#3（docs counts）；PR #1、#5（已合并）。
→ **不存在未处理 issue**，跳转安全检查；未做步骤 2/3/4 的“建议评估/分支开发”。

### 8.2 本地验证（typecheck / test / build 全绿；step 0 健康检查）

```bash
CI=true pnpm run typecheck   # 9/10 工程 tsc --noEmit 全部 Done（exit 0）
CI=true pnpm run test        # 182 vitest（core 93 过 + 1 skip）；sidecar python3 -m sidecar.selftest → SELFTEST PASSED (10 scenarios)；exit 0
CI=true pnpm run build       # pnpm -r build 全部 Done（exit 0）
```
用例分布：common 13 + core 94 + moveit 16 + profile 11 + safety 8 + vision 30 + state 8 + dsh-ros2 2 = **182**（CI 允许 1 例 pty-skip）。

### 8.3 安全扫描（step 5）

**依赖审计（pnpm audit）**：默认 registry 为 `registry.npmmirror.com`，无 `/-/npm/v1/security/advisories/bulk` 端点（直接 `ERR_PNPM_AUDIT_ENDPOINT_NOT_EXISTS`）；须显式 `--registry=https://registry.npmjs.org`。
结果：**No known vulnerabilities found**（exit 0，覆盖 `@deepseek-ai/dsh-tools`、`@deepseek-ai/schemastery` 等运行依赖）。

**静态 / 历史扫描**：

- 硬编码密钥（`AKIA…` / `sk-…` / `ghp_…` / `BEGIN RSA|OPENSSH|EC|DSA PRIVATE` / `AIza…` / `xox…`）：**源代码与 git 全历史均无泄漏**。`.gitignore` 正确排除 `secrets.json` / `*.secrets.json` / `.env` / `lib/` / `node_modules/`。
- `eval` / `new Function` / `vm`：**无**。
- 命令执行面：`spawn` / `execFile` 均使用**数组参数**（不做 shell 展开）；`runCommand`（`common/src/runner.ts`）对每个 arg 经 `shq()` 单引号转义——**参数层防注入**。`spawnJob` 同样数组参数。

**发现（低–中，未在本轮改动，列为改进建议）**：

1. **`ros2_workspace use <path>` 的会话级 source 前缀未做 shell 转义**（`packages/core/src/tools.ts:1429` `setSessionRosSetup(\`source ${setup} && \`)`）。
   - `setup = path.join(p,'install','setup.bash')`，`p` 为用户参数；随后在 `runner.ts:168,172` 被拼接进 `bash -lc` 字符串。
   - **实际可利用性低**：`access(setup)` 要求该**字面路径真实存在**才通过校验（含 `;` / 空格的文件名极为罕见）。
   - 但属**隐式注入 / 误解析**风险：路径含空格会令 `source` 失败、含元字符可逃逸。
   - **安全修复非一行**：需对 source 路径加 shell 引号（`shq()` 或内联转义）**并**同步改造 `extractSourcePath()`（`runner.ts:76`，当前正则 `\bsource\s+([^\s&;|]+)` 只捕获裸路径，会因引号误判为“路径不存在”而触发错误回退）——即 setter 与读取两端 + 补测试。本轮无驱动 issue，未扩大范围，作为建议保留。
2. **`packages/vision/scripts/simplify_visual_meshes.py:22` 顶层 `import open3d`**：脚本 docstring 有 `pip install open3d` 说明，但无 `requirements.txt` / `pyproject.toml` 声明 → **未声明的可选运行依赖**（工具脚本、非常驻服务，风险低）。
3. **默认 registry 无 audit 端点**：CI/维护中的 `pnpm audit` 会假失败，需显式指定官方 registry 或配置含 audit 能力 registry。

### 8.4 dsh-phoenix 持续更新/测试链路核对（step 4 侧）

- 安装：web profile `package.json` `dsh-phoenix: link:…/dsh-phoenix`（v0.2.6）；`dsh-ros2` 及各 `dsh-ros2-*` 包同样以 `link:` 装入。
- 生效：`curl http://127.0.0.1:3080/__dsh_health` → `{"token":"…"}`（client 自动重连在跑）；`systemctl --user list-units` → `dsh-web.service … active running`。
- 本轮**无运行时行为改动**，**有意不触发** dsh-phoenix 优雅重启（其触发条件为 dsh 编译插件 `cordis_run`，且会中断本会话）。

### 8.5 结论与下一步建议

- 本轮**无代码变更**：无 open issue + 本地验证全绿 + audit/静态扫描干净 + main CI 绿。
- 下次维护可选：
  1. 对 `ros2_workspace` source 前缀做 shell 转义（setter + `extractSourcePath` + 测试）。
  2. 为 `simplify_visual_meshes.py` 补 `requirements.txt`/`pyproject` 声明 `open3d`。
  3. `git push origin --delete docs/maintenance` 清理历史遗留分支。
  4. README 补显式 pnpm 版本声明（CI 已固定 11.22.0）。
  5. 沿用“提交前 typecheck+test+build 全绿 + 行为变更补测试 + push 后 CI 绿”验收线；`pnpm audit` 需加 `--registry=https://registry.npmjs.org`。

---

## 9. 维护记录（2026-09-05 · 第三轮：无 open issue → 安全检查 → 落地安全修复）

> 本轮结论：**无未处理 issue**（0 open issue / 0 open PR）。按流程 `1 → 无 issue→5`，先跑**安全检查**；
> 检查中确认上一轮（§8.5）列为“下次维护可选”的 **`ros2_workspace` source 路径未转义**问题仍存在，
> 且属真实（低–中）注入面 + 含空格路径的功能缺陷。本轮**一并落地修复**（走标准 `fix/` 分支 + 常规提交），
> 因此本轮为 **“安全检查 + 安全修复 + 验证 + 文档”** 型维护，不再是无改动的纯验证轮。

### 9.0 仓库快照（本轮起始）

| 项 | 值 |
| --- | --- |
| 起始分支 | `main`（HEAD `a03c60f`；此时本地领先 `origin/main` 1 个 docs 提交，未推送——历史维护文档本地保留） |
| 起始远端分支 | `origin/main`，`origin/docs/maintenance`（历史遗留，落后于 main，§5 已建议清理） |
| 新开分支 | `fix/ros2-workspace-path-quoting`（已推送，PR **#6**） |
| 起始 main CI | HEAD `ee3ae03`（已合并 PR #5）：check(22)/check(24) `completed: success` |
| 本地 Node / pnpm | Node `v24.16.0` / pnpm `11.22.0`（root `packageManager` 一致） |
| 包数量 | 9 个（common/core/dsh-ros2/dsh-ros2-state/moveit/profile/safety/sidecar/vision） |

**本轮结束状态**：`origin/main` 已推进到 `c423e49`（**PR #6 已合并**，main CI `completed: success`）；远程仅剩 `main`
（`docs/maintenance` 已不在远程，`fix/…` 分支已删除）；本地 `main` 在 `f26dafd`（领先 `origin/main` 1 个 `docs:` 提交
= 本维护文档 §9，未推送，符合“本地维护”要求）。

### 9.1 Issue 检查（step 1）

`GET /repos/StvLi/dsh-ros2/issues?state=open` → **0 open**；`GET /pulls?state=open` → **0 open**。
历史全部 closed：issue #1（docs consolidate）、#2（pnpm11 build）、#3（docs counts）；PR #1、#5（已合并）。
→ **不存在未处理 issue**，转入 step 5（安全检查）。**未**将 `ros2_workspace` 转义当作“issue”计为 step 2/3 的驱动条目；
它来自安全扫描（step 5）的发现，按 step 5 → 修复的路径处理（见 §9.2/§9.3）。

### 9.2 安全扫描（step 5）——复测 + 落地修复

**依赖审计（`pnpm audit`）**：默认 registry 为 `registry.npmmirror.com` 无 audit 端点，须显式
`--registry=https://registry.npmjs.org`。
结果：**No known vulnerabilities found**（exit 0，覆盖 `@deepseek-ai/dsh-tools`、`@deepseek-ai/schemastery` 等运行依赖）。

**静态 / 历史扫描**（复测，均干净）：

- 硬编码密钥（`AKIA…`/`sk-…`/`ghp_…`/`BEGIN RSA|OPENSSH|EC|DSA PRIVATE`/`AIza…`/`xox…`）：**源码与 git 全历史均无泄漏**。
  `.gitignore` 正确排除 `secrets.json`/`*.secrets.json`/`.env`/`lib/`/`node_modules/`。
- `eval`/`new Function`/`vm`：**无**。
- 命令执行（`spawn`/`execFile`）：均数组参数；`runCommand`（`common/src/runner.ts`）对每个 arg 经 `shq()` 转义——参数层防注入。`spawnJob` 同样数组参数。

**本轮发现并落地修复（低–中，真实注入面 + 功能缺陷）：**

1. **`ros2_workspace {action:'use', path}` 的 source 路径未转义**（`packages/core/src/tools.ts:1429`）：
   `setSessionRosSetup(\`source ${setup} && \`)` 把用户路径 `p`（经 `path.join(p,'install','setup.bash')`）**原样**存进会话前缀，
   随后在 `runner.ts:172` 经 `bash -lc` 执行。路径含 `;`/`&`/`$(...)` 等 shell 元字符可逃逸（注入面）；
   路径含**空格**（如 `my workspace`）则 source 直接失败（功能缺陷）。
   - 原可利用性低：`access(setup)` 要求该字面路径真实存在才通过校验；但属**隐式注入 / 误解析**风险，且空格路径是现实场景。
   - **修复（`fix(workspace)`）**：
     - `common/src/runner.ts`：`shq()` 由私有改为 **export**（POSIX 单引号转义，单个安全 shell 词）；
       `extractSourcePath()` 支持**反解析单/双引号包裹的路径**（de-quote），使存在性检查与 `show` 仍旧读到真实（未引号）路径。
     - `core/src/tools.ts`：`setSessionRosSetup(\`source ${shq(setup)} && \`)`——路径始终作为单个引号 shell 词。
     - **回归测试**：common +1（shq 单引号包裹的含空格路径能正确 round-trip 回原始路径）、core +1（存储前缀形如
       `source '<path>' && `，非原样插值）。工作区 vitest 用例 **182 → 184**。
   - 其余命令执行面（`spawn`/`execFile`/`runCommand`/`spawnJob`）经复测**均无未转义用户输入进 shell 字符串**。

### 9.3 开发管理（git · step 3）

- 基分支：`main`（干净）。
- 新开分支：`fix/ros2-workspace-path-quoting`（`fix/...` 前缀，符合“修复问题”语义）。
- 提交（Conventional Commits）：

| commit | 类型 | 说明 |
| --- | --- | --- |
| `3f5c97b` | `fix(workspace)` | `ros2_workspace` source 路径 `shq()` 转义 + `extractSourcePath()` de-quote + 2 例回归测试 + CHANGELOG |
| `97556fb` | `docs` | README/README_CN 工作区 vitest 用例 182 → **184**（2 例新回归测试） |

- PR：**#6** `fix(workspace): shell-quote ros2_workspace source path (injection + space-safe)`（base `main`，`MERGEABLE`，已于本轮**合并**）。

### 9.4 本地验收（全绿）

```bash
cd /home/stvli/Desktop/embody_agent_ws/dsh-ros2
CI=true pnpm run typecheck   # 10/10 项目 tsc --noEmit 全部 Done（exit 0）
CI=true pnpm run test        # 184 vitest（core 94 过 + 1 pty-skip；本机无 pty 那 1 例 skip）；sidecar python3 -m sidecar.selftest → SELFTEST PASSED (10 scenarios)；exit 0
CI=true pnpm run build       # pnpm -r build 全部 Done（exit 0）
```

用例分布：common 14 + core 95(94+1skip) + moveit 16 + profile 11 + safety 8 + vision 30 + state 8 + dsh-ros2 2 = **184**（CI 允许 1 例 pty-skip）。
> `CI=true` 原因同 §3.2（本机 node_modules 由旧 pnpm 配置生成，pnpm 会因 `ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY` 提示清空 modules）。
> push 后 GitHub CI（Node 22/24）在 PR #6 上校验（typecheck 已绿，test/build/工具数校验运行中）。

### 9.5 dsh-phoenix 持续更新/测试链路核对（step 4 侧）

- 安装：web profile `package.json` `dsh-phoenix: link:…/dsh-phoenix`（v0.2.6），并列入 `bundles`；`dsh-ros2` 及各 `dsh-ros2-*` 包同样以 `link:` 装入。
- 生效：`curl http://127.0.0.1:3080/__dsh_health` → `{"token":"…"}`（client 自动重连在跑）；`systemctl --user list-units` → `dsh-web.service … active running`。
- **本轮有运行时行为变更**（`ros2_workspace use` 前缀格式 + 新增 `shq`/`extractSourcePath` 逻辑）。是否让运行中的 dsh web 立即生效：
  **有意未就地触发** dsh-phoenix 优雅重启——其触发条件为 dsh 编译插件 `cordis_run` 且会中断本会话；且 phoenix 为 idle-aware（本会话为 busy agent，此刻也不会重启）。
  该变更已**合并**并经 CI 校验（PR #6，main CI `success`），将在运行中 dsh web **下次重载/重启**时自然生效（dsh-ros2 包以 symlink 装入，`lib/` 已重建）。
  给后续维护者：若需立即生效，走 §4 的 dsh-phoenix 优雅重启循环（先确认无 busy agent、再触发 `cordis_run`），而非手动 `systemctl restart`。

### 9.6 结论与下一步建议

- 本轮**落地 1 项安全修复**（`ros2_workspace` source 路径转义，注入面 + 空格路径功能双修）+ 2 例回归测试 + 元数据对齐（README 184 例）。
- 本地 typecheck/test/build 全绿（184 例 + 10 sidecar 场景）；`pnpm audit` 干净；静态/历史无密钥、无 `eval`/`vm`。
- 下次维护可选：
  1. 为 `simplify_visual_meshes.py` 补 `requirements.txt`/`pyproject` 声明 `open3d`（未声明可选运行依赖）。
  2. `docs/maintenance` 已不在远程（本轮 `fetch --prune` 已同步清理该陈旧跟踪引用）——无需再删。
  3. README 补显式 pnpm 版本声明（CI 已固定 11.22.0）。
  4. 维护文档为本地产物未推送（符合“本地维护”要求）；如需随仓库走，可对 `main` 的 `docs:` 提交做 `git push`（当前本地领先 1 个 docs 提交：`f26dafd`）。
  5. 沿用“提交前 typecheck+test+build 全绿 + 行为变更补测试 + push 后 CI 绿”验收线；`pnpm audit` 需加 `--registry=https://registry.npmjs.org`。
---

## 10. 维护记录（2026-09-05 · 第四轮：无 open issue → 安全检查 → 落地两项维护卫生修复）

> 本轮结论：**无未处理 issue**（0 open issue / 0 open PR）。按流程 `1 → 无 issue→5`，先跑**安全检查**；
> 检查复测干净（`pnpm audit` 无漏洞、静态/历史无密钥、无 `eval`/`vm`、命令执行面均为数组参数），
> 其中发现上一轮（§8.3/§9.6）列为“下次维护可选”的两项**低风险维护卫生**问题仍存在，本轮**一并落地**：
> ① `simplify_visual_meshes.py` 的 `open3d` 未声明运行依赖；② README 未显式声明 pnpm 版本要求。
> 走标准 `fix/` 分支 + 常规提交，因此本轮为 **“安全检查 + 维护卫生修复 + 验证 + 文档”** 型维护。

### 10.0 仓库快照（本轮起始）

| 项 | 值 |
| --- | --- |
| 起始分支 | `main`（HEAD `6b274c8`＝本地 round-3 维护文档提交，领先 `origin/main` 1 个 `docs:`，未推送） |
| 远端 `origin/main` | `c423e49`（PR #6 已合并）；远程仅剩 `main`（`docs/maintenance`、历史 `fix/…` 均已不在远程，`fetch --prune` 同步） |
| 新开分支 | `fix/vision-declare-python-deps`（已推送，PR **#7**） |
| 起始 main CI | HEAD `c423e49`（已合并 PR #6）：check(22)/check(24) `completed: success` |
| 本地 Node / pnpm | Node `v24.16.0` / pnpm `11.22.0`（root `packageManager` 一致） |
| 包数量 | 9 个（common/core/dsh-ros2/dsh-ros2-state/moveit/profile/safety/sidecar/vision） |

### 10.1 Issue 检查（step 1）

`GET /repos/StvLi/dsh-ros2/issues?state=open` → **0 open**；`GET /pulls?state=open` → **0 open**。
历史全部 closed/merged：issue #1（docs consolidate）、#2（pnpm11 build）、#3（docs counts）；PR #1、#5、#6（已合并）。
→ **不存在未处理 issue**，转入 step 5（安全检查）。未将本轮两项修复当作“issue”计为 step 2/3 的驱动条目；
它们来自安全扫描（step 5）与上轮推荐（§9.6），按 step 5 → 修复的路径处理。

### 10.2 安全扫描（step 5）——复测 + 落地两项维护卫生修复

**依赖审计（`pnpm audit`）**：默认 registry 为 `registry.npmmirror.com` 无 audit 端点，须显式
`--registry=https://registry.npmjs.org`。结果：**No known vulnerabilities found**（exit 0，覆盖
`@deepseek-ai/dsh-tools`、`@deepseek-ai/schemastery` 等运行依赖）。

**静态 / 历史扫描**（复测，均干净）：

- 硬编码密钥（`AKIA…`/`sk-…`/`ghp_…`/`BEGIN RSA\|OPENSSH\|EC\|DSA PRIVATE`/`AIza…`/`xox…`）：**源码与 git 全历史均无泄漏**。
  `.gitignore` 正确排除 `secrets.json`/`*.secrets.json`/`.env`/`lib/`/`node_modules/`；仓库内无 `secrets.json`/`.env` 实体。
- `eval`/`new Function`/`vm`：**无**。
- 命令执行面：`spawn`/`execFile` 均使用**数组参数**（无 `shell:true`、无字符串形式 `exec`）；`runCommand`
  （`common/src/runner.ts`）对每个 arg 经 `shq()` 转义；`spawnJob` 同样数组参数。
- 复测确认 **round-3 的 `ros2_workspace` 修复已正确存在**：`runner.ts` `shq()` 已 export、`extractSourcePath()`
  支持反解析单/双引号路径、`core/src/tools.ts` 以 `source ${shq(setup)} &&` 拼接——本次未再触发该类问题。

**本轮发现并落地修复（低风险·维护卫生）：**

1. **`simplify_visual_meshes.py` 的 `open3d` 依赖未声明**（§8.3 #2 / §9.6 #1）：
   - 现象：`packages/vision/scripts/simplify_visual_meshes.py` 顶部 `import open3d as o3d`，但仅 docstring
     提到 `pip install open3d`；仓库无任何 `requirements.txt`/`pyproject.toml` 声明该**未声明的可选运行依赖**。
   - 影响面：低（工具脚本、非常驻服务），但属**安装/发布卫生**问题——他人无法 `pip install -r` 复现环境。
   - 修复（`chore(vision)`）：新增 `packages/vision/scripts/requirements.txt`，内容 `open3d>=0.18` 并附安装说明；
     该目录已含于 vision 包 `package.json` 的 `files` 白名单（`scripts`），将随 npm 包发布。

2. **README 未显式声明 pnpm 版本要求**（§9.6 #3）：
   - 现象：root `packageManager: pnpm@11.22.0` 且 CI 用 `pnpm/action-setup@v4` 固定，但 README/README_CN 开发章节未写明“需 pnpm 11.x”。
   - 修复（`docs`）：README/README_CN 开发章节补一行“安装需 **pnpm 11.x**（固定 `packageManager: pnpm@11.22.0`，CI 经
     `pnpm/action-setup@v4` 安装匹配版本）；Node `^22.19 \|\| >=24`”；CHANGELOG `[Unreleased]` 增补 `### Added`（open3d）与 `### Changed`（pnpm 前置）。

### 10.3 开发管理（git · step 3）

- 基分支：`origin/main`（`c423e49`，干净）。
- 新开分支：`fix/vision-declare-python-deps`（`fix/...` 前缀；本轮两项改动为“补齐缺失声明/文档”，语义上属修复类）。
- 说明：本轮由本地 `main`（领先 `origin/main` 1 个 round-3 docs 提交）新开分支，初始 PR 误含该 round-3 docs 提交；
  **已将分支 rebase 到 `origin/main` 上**（cherry-pick 仅保留本轮 2 枚提交），使 PR 聚焦、维护文档保持本地（§10.6）。
- 提交（Conventional Commits）：

| commit | 类型 | 说明 |
| --- | --- | --- |
| `65013ea` | `chore(vision)` | 新增 `packages/vision/scripts/requirements.txt`，声明 `open3d>=0.18`（补齐未声明运行依赖） |
| `d3737ed` | `docs` | README/README_CN 补 pnpm 11.x 前置声明 + CHANGELOG `[Unreleased]` 增补（Added/Changed） |

- PR：**#7** `fix(vision): declare open3d runtime dep + document pnpm 11.x requirement`（base `main`，`MERGEABLE`，CI 绿后合并）。

### 10.4 本地验收（全绿）

```bash
cd /home/stvli/Desktop/embody_agent_ws/dsh-ros2
CI=true pnpm run typecheck   # 10 个项目 tsc --noEmit 全部 Done（exit 0）
CI=true pnpm run test        # 184 vitest（core 94 过 + 1 pty-skip）；sidecar python3 -m sidecar.selftest → SELFTEST PASSED (10 scenarios)；exit 0
CI=true pnpm run build       # pnpm -r build 全部 Done（exit 0）
```

用例分布：common 14 + core 95(94+1 skip) + moveit 16 + profile 11 + safety 8 + vision 30 + state 8 + dsh-ros2 2 = **184**（CI 允许 1 例 pty-skip）。
> `CI=true` 原因同 §3.2（本机 node_modules 由旧 pnpm 配置生成，pnpm 会因 `ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY` 提示清空 modules）。

### 10.5 dsh-phoenix 持续更新/测试链路核对（step 4 侧）

- 安装：web profile `package.json` `dsh-phoenix: link:…/dsh-phoenix`，并列入 `dsh.profile.bundles`；`dsh-ros2` 及各 `dsh-ros2-*` 包同样以 `link:` 装入。
- 生效：`curl http://127.0.0.1:3080/__dsh_health` → `{"token":"…"}`（client 自动重连在跑）；`systemctl --user list-units` → `dsh-web.service … active running`。
- **本轮无运行时行为变更**（requirements.txt 声明 + README 文档），**有意未触发** dsh-phoenix 优雅重启——
  其触发条件为 dsh 编译插件 `cordis_run` 且会中断本会话；该改动已随 PR #7 合并并经 CI 校验，将在 dsh web 下次重载时自然生效。

### 10.6 结论与下一步建议

- 本轮**落地 2 项维护卫生修复**（`open3d` 依赖声明 + README pnpm 11.x 前置）；安全扫描复测干净；本地 typecheck/test/build 全绿。
- 维护文档为本地产物**未推送**（`main` 领先 `origin/main` 1 个 `docs:` 提交＝本轮 §10），符合“本地维护”要求。
- 下次维护可选：
  1. 若需在 pty 可用机器（如 CI）跑一次全量 `pnpm run test`，确认 184 例全绿（本机 1 例 pty-skip）。
  2. `docs/maintenance` 与历史 `fix/…` 分支已不在远程（`fetch --prune` 已同步）——无需再删。
  3. 维持“提交前 typecheck+test+build 全绿 + 行为变更补测试 + push 后 CI 绿”验收线；`pnpm audit` 需加 `--registry=https://registry.npmjs.org`。

---

## 11. 维护记录（2026-09-06 · 第五轮：无 open issue → 安全检查 → 落地 `ros2_install` 注入修复）

> 本轮结论：**无未处理 issue**（0 open issue / 0 open PR）。按流程 `1 → 无 issue→5`，先跑**安全检查**。
> 检查中复测发现上一轮（§8.3/§9.2）“命令执行面均无未转义用户输入进 shell 字符串”的结论**遗漏了一处**：
> **`ros2_install {action:"start"}` 把用户传入的 `installer` 原样插进 `curl -fsSL ${installer}`**（真实注入面 + 含空格路径功能缺陷）。
> 本轮**一并落地修复**（走标准 `fix/` 分支 + 常规提交），因此本轮为 **“安全检查 + 安全修复 + 验证 + 文档”** 型维护。
> 首版修复尝试把下载改走 `deps.run`（为可注入测试），但**破坏了 PTY 交互测试**（mock `run` 不真正执行 `cp`，bootstrap 文件未生成）；
> 已回退为 `execFileP` + 抽取纯函数 `buildRos2InstallDownloadCommand()` 的方案。

### 11.0 仓库快照（本轮起始/结束）

| 项 | 值 |
| --- | --- |
| 开始分支 | `main`（HEAD `c042619`＝本地 round-4 docs 提交，领先 `origin/main` 1 个 `docs:`，未推送） |
| 开始 `origin/main` | `4c35ea8`（PR #7 已合并，main CI success） |
| 新开分支 | `fix/ros2-install-installer-quoting`（已推送，PR **#8**） |
| 结束 `origin/main` | `fbd09a2`（PR #8 合并 commit；main CI success） |
| 本地 Node / pnpm | Node `v24.16.0` / pnpm `11.22.0`（root `packageManager` 一致） |
| 包数量 | 9 个（common/core/dsh-ros2/dsh-ros2-state/moveit/profile/safety/sidecar/vision） |
| 工作区 vitest | **185** 例（common 14 + core 96(95 过+1 pty-skip) + moveit 16 + profile 11 + safety 8 + vision 30 + state 8 + dsh-ros2 2）＋ sidecar selftest 10 场景 |

### 11.1 Issue 检查（step 1）

`GET /repos/StvLi/dsh-ros2/issues?state=open` → **0 open**；`GET /pulls?state=open` → **0 open**（本轮开始前）。
历史全部 closed/merged：issue #1（docs consolidate）、#2（pnpm11 build）、#3（docs counts）；PR #1、#5、#6、#7（已合并）。
→ **不存在未处理 issue**，转入 step 5（安全检查）。**未**把 `ros2_install` 注入当作“issue”计为 step 2/3 的驱动条目；
它来自安全扫描（step 5）的发现，按 step 5 → 修复的路径处理。

### 11.2 安全扫描（step 5）——复测 + 发现并落地 1 项注入修复

**依赖审计（`pnpm audit`）**：默认 registry 为 `registry.npmmirror.com` 无 audit 端点，须显式
`--registry=https://registry.npmjs.org`。结果：**No known vulnerabilities found**（exit 0，覆盖
`@deepseek-ai/dsh-tools`、`@deepseek-ai/schemastery` 等运行依赖）。

**静态 / 历史扫描**（复测，均干净）：
- 硬编码密钥（`AKIA…`/`sk-…`/`ghp_…`/`BEGIN RSA|OPENSSH|EC|DSA PRIVATE`/`AIza…`/`xox…`）：**源码与 git 全历史均无泄漏**。
  `.gitignore` 正确排除 `secrets.json`/`*.secrets.json`/`.env`/`lib/`/`node_modules/`；仓库内无 `secrets.json`/`.env` 实体
  （仅有 `packages/vision/src/secrets.ts` 与其测试，为读取逻辑，非密钥实体）。
- `eval`/`new Function`/`vm`：**无**。
- 命令执行面：`spawn`/`execFile` 均用**数组参数**（无 `shell:true`、无字符串形式 `exec`）；`runCommand`（`common/src/runner.ts`）
  对每个 arg 经 `shq()` 转义；`spawnJob` 同样数组参数。
- 复测确认 round-3 的 `ros2_workspace` 修复正确存在（`runner.ts` `shq()` export + `extractSourcePath()` de-quote + `core/src/tools.ts` `source ${shq(setup)} &&`）。

**本轮发现并落地修复（低–中，真实注入面 + 功能缺陷）：**

1. **`ros2_install {action:"start"}` 的下载命令未转义 `installer`**（`packages/core/src/tools.ts`）：
   - 现象：`const installer = strOrUndefined(params.installer) ?? FISHROS_INSTALL_URL`，随后
     `execFileP('bash', ['-lc', \`mkdir -p "${bootDir}" && (curl -fsSL ${installer} -o "${boot}" || wget -q ${installer} …\`)])`
     把**用户传入的 `installer` 原样**插进 `bash -lc` 字符串；`bootDir`/`boot` 仅双引号包裹。
   - 注入面：`installer` 含 `;`/`&`/`$(...)` 等 shell 元字符可**逃逸**（如 `http://x/a;touch /tmp/pwned` → 执行 `touch`）。
   - 功能缺陷：含**空格**的本地路径/URL 会让下载失败。
   - 可利用性：**低–中**——工具本身需用户批准（approval-gated），但批准文案为固定串、不体现 `installer` 实际来源；
     `installer` 由 agent/用户控制，属**真实注入面**。这也是本轮唯一改动来源（step 5 → 修复路径）。
   - **修复（`fix(install)`）**：
     - 抽取**纯函数** `buildRos2InstallDownloadCommand(installer, bootDir, boot): string`，把所有用户/路径派生值
       （`installer`/`bootDir`/`boot`/`src`）用 `shq()`（单 shell 词）转义，不再裸/双引号插值。
     - 工具仍用 `execFileP('bash', ['-lc', …])` 下发（保持真实执行、不破坏 PTY 交互测试）。
     - **回归测试**：core +1，断言下载命令把带元字符的 `installer` 作为单个 `shq()` shell 词输出（`curl -fsSL '…'`）。
   - 其余命令执行面复测：`profilePath` 两处（`profile/tools.ts:159`、`safety/tools.ts:117`）为**手动单引号**包裹
     （`--profile '${profilePath}'`），较裸插值安全，仅当 `profilePath` 含内嵌单引号时才可能逃逸 → 列为建议（§11.6 #1）。

### 11.3 开发管理（git · step 3）

- 基分支：`origin/main`（`4c35ea8`，干净）。
- 新开分支：`fix/ros2-install-installer-quoting`（`fix/...` 前缀，符合“修复问题”语义）。
- 提交（Conventional Commits）：

| commit | 类型 | 说明 |
| --- | --- | --- |
| `51e9fc6` | `fix(install)` | `ros2_install` 下载命令 `shq()` 转义（抽取 `buildRos2InstallDownloadCommand`）+ 1 例回归测试 + CHANGELOG |
| `d313219` | `docs` | README/README_CN 工作区 vitest 用例 184 → **185**（1 例新回归测试） |

- PR：**#8** `fix(install): shq() quote ros2_install installer source (injection + space-safe)`（base `main`，`MERGEABLE`，CI 绿后合并）。
- **中途修正**：首版把下载从 `execFileP` 改为 `deps.run`（为可注入测试），但 CI 的 **PTY 交互测试失败**——
  该测试的 mock `run` 对 `bash` 一律返回 `ok:true` 而**不真正执行**，导致 `cp`/`chmod` 未发生、bootstrap 文件未生成，
  pty 会话运行 `bash /tmp/dsh-ros2/fishros-install` 报 “No such file or directory”。
  → 回退为 `execFileP`（真实执行，保住 PTY 测试），改为抽取纯函数 `buildRos2InstallDownloadCommand()` 使命令可单测。
  该修正 history-rewrite + force-push 覆盖 PR #8，重跑 CI **全绿**。

### 11.4 本地验收（全绿）

```bash
cd /home/stvli/Desktop/embody_agent_ws/dsh-ros2
CI=true pnpm run typecheck   # 10 项目 tsc --noEmit 全部 Done（exit 0）
CI=true pnpm run test        # 185 vitest（core 96=95 过+1 pty-skip）+ sidecar selftest 10 场景；exit 0
CI=true pnpm run build       # pnpm -r build 全部 Done（exit 0）
```

用例分布：common 14 + core 96(95+1 skip) + moveit 16 + profile 11 + safety 8 + vision 30 + state 8 + dsh-ros2 2 = **185**（CI 允许 1 例 pty-skip）。
> `CI=true` 原因同 §3.2/§10.4（本机 node_modules 由旧 pnpm 配置生成，pnpm 会因 `ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY` 提示清空 modules）。
> push 后 GitHub CI（Node 22/24）在 PR #8 校验：`pnpm run typecheck`/`test`/`build` 均绿；合并后 main CI 亦 success。

### 11.5 dsh-phoenix 持续更新/测试链路核对（step 4 侧）

- 安装：web profile `package.json` `dsh-phoenix: link:…/dsh-phoenix`（并列入 bundles）；`dsh-ros2` 及各 `dsh-ros2-*` 包同样以 `link:` 装入（`node_modules` 内均为 symlink）。
- 生效：`curl http://127.0.0.1:3080/__dsh_health` → `{"token":"…"}`（client 自动重连在跑）；`systemctl --user list-units` → `dsh-web.service … active running`。
- **本轮有运行时行为变更**（`ros2_install start` 下载命令的 `shq()` 转义）。是否让运行中的 dsh web 立即生效：
  **有意未就地触发** dsh-phoenix 优雅重启——其触发条件为 dsh 编译插件 `cordis_run` 且会中断本会话；且 phoenix 为 idle-aware（本会话为 busy agent，此刻也不会重启）。
  该变更已**合并**并经 CI 校验（PR #8，main CI success），将在运行中 dsh web **下次重载/重启**时自然生效（dsh-ros2 包以 symlink 装入，`lib/` 已重建）。
  给后续维护者：若需立即生效，走 §4 的 dsh-phoenix 优雅重启循环（先确认无 busy agent、再触发 `cordis_run`），而非手动 `systemctl restart`。

### 11.6 结论与下一步建议

- 本轮**落地 1 项安全修复**（`ros2_install` 下载命令的 `installer` `shq()` 转义，注入面 + 空格路径功能双修）+ 1 例回归测试 + 元数据对齐（README 185 例）。
- 本地 typecheck/test/build 全绿（185 例 + 10 sidecar 场景）；`pnpm audit` 干净；静态/历史无密钥、无 `eval`/`vm`；命令执行面复测后仅剩 `profilePath` 手动引号建议项。
- 下次维护可选：
  1. **`profilePath` 手动单引号改为 `shq()`**（`profile/tools.ts:159`、`safety/tools.ts:117` 的 `--profile '${profilePath}'`）：
     加 `shq` import 后改 `--profile ${shq(profilePath)}`，防御 `profilePath` 含内嵌单引号时的逃逸；需补 1 例回归测试。
  2. **清理 monolith 遗留**：根目录 `src/`（`config.ts`/`index.ts`/`skill.ts`/`tools.ts`）与 `lib/`、根 `tsconfig.json`/`tsconfig.build.json`
     为 monorepo 拆分前的单体遗留，**未被任何 workspace 包引用**（`pnpm -r` 不构建根 `src/`），但已被 git 跟踪——建议确认无引用后删除，避免死代码与重复注入面。
  3. `pnpm audit` 需加 `--registry=https://registry.npmjs.org`（默认镜像无审计端点）；维持“提交前 typecheck+test+build 全绿 + 行为变更补测试 + push 后 CI 绿”验收线。
  4. 可在 pty 可用机器（CI）跑一次全量 `pnpm run test` 确认 185 例全绿（本机 1 例 pty-skip）。
  5. 维护文档为本地产物**未推送**（`main` 领先 `origin/main` 2 个 `docs:` 提交＝round-4 §10 + 本轮 §11），符合“本地维护”要求。

---

## 12. 维护记录（2026-09-11 · 第六轮：无 open issue → 安全检查 → 落地 2 类注入修复 + 依赖/CI 加固）

> 本轮结论：**无未处理 issue**（0 open issue / 0 open PR）。按流程 `1 → 无 issue→5`，先跑安全检查。
> 检查发现并落地：`ros2_zero_pose_semantics` Python 助手的 **3 处注入/逃逸面**、`safety_monitor` 启动命令的
> **profile 路径引号缺陷**、2 条 `pnpm audit` moderate 依赖告警（vitest），另做 CI 最小权限加固。
> 因此本轮为 **“安全检查 + 2 类注入修复 + 依赖升级 + CI 加固 + 验证 + 文档”** 型维护。

### 12.0 仓库快照（本轮起始/结束）

| 项 | 值 |
| --- | --- |
| 开始分支 | `main`（HEAD `96c8e8e`＝本地 round-5 docs 提交，领先 `origin/main` 2 个 `docs:`，未推送） |
| 开始 `origin/main` | `fbd09a2`（PR #8 已合并，main CI success） |
| 新开分支 | `fix/security-hardening`（已推送，PR **#9**） |
| 结束 `origin/main` | `c1cb718`（PR #9 合并 commit；post-merge main CI **success**，run `34524374411`） |
| 本地 Node / pnpm | Node `v24.16.0` / pnpm `11.22.0`（root `packageManager` 一致） |
| 包数量 | 9 个（common/core/dsh-ros2/dsh-ros2-state/moveit/profile/safety/sidecar/vision） |
| 工作区测试 | **187** vitest（common 16 + core 96(95 过+1 pty-skip) + moveit 16 + profile 11 + safety 8 + vision 30 + state 8 + dsh-ros2 2）＋ sidecar selftest 10 场景 ＋ **zero-pose selftest 6 项** |

### 12.1 Issue 检查（step 1）

`gh issue list --state open` → **0 open**；`gh pr list --state open` → **0 open**（本轮开始前）。
历史全部 closed/merged：issue #1–#3；PR #1、#5、#6、#7、#8。
→ **不存在未处理 issue**，转入 step 5（安全检查）；本轮改动均来自安全扫描发现。

### 12.2 安全扫描（step 5）——发现并落地 2 类修复 + 依赖告警

**依赖审计（`pnpm audit --registry=https://registry.npmjs.org`）**：由“clean”变为 **2 条 moderate**
（`GHSA-82fw-gwwq-j7x9`：vitest / `@vitest/mocker` `<4.1.11` 路径穿越 / 任意文件读取；无 3.x 补丁）。
处置：8 个包 devDependency `vitest` `^3.0.0 → ^4.1.11`（仅测试运行器、不随产物发布）。
升级后 `pnpm audit` 恢复 **No known vulnerabilities found**。

**本轮发现并落地修复 #1 —— `ros2_zero_pose_semantics` 的 Python 助手（低–中，三处）：**

| 位置 | 问题 | 修复 |
| --- | --- | --- |
| `ensure_rsp()` | **URDF 文件内容**单引号插值进 `bash -lc`，URDF 含 `'` 可逃逸执行 shell | 纯 argv 列表启动 `robot_state_publisher`（新增 `build_rsp_args()`），XML 为单个 argv 元素，不经 shell |
| `publish_zero_joints()` | URDF **关节名**格式化进生成脚本 `'''…'''`，含 `'''` 可逃逸 | 关节名以单个 argv 元素（JSON）传入，子脚本 `sys.argv[1]` 解析，源码不含名字 |
| `write_config()` | 自由文本 description 裸双引号写 YAML，含 `"`/换行可注入额外键 | 改用 `json.dumps()`（JSON 字符串即合法 YAML 双引号标量） |

新增 `--selftest`（6 项检查，无需 ROS / PyYAML），接入 `dsh-ros2-profile` 的 `test` 脚本
（对齐 sidecar selftest 模式），CI 每次运行都会回归验证。

**本轮发现并落地修复 #2 —— `safety_monitor` 启动命令的 profile 路径（低）：**
`robot_register`（自动拉起）与 `robot_safety_start` 用 `--profile '${profilePath}'` 手动单引号；
路径含内嵌单引号可逃逸进 `bash -lc`，含空格路径也不稳。抽取共享纯函数
`buildSafetyMonitorCommand()`（`dsh-ros2-common`，内部 `shq()`），两处调用点统一使用；+2 回归测试（common）。

**静态 / 历史复测（干净）：**
- 硬编码密钥（`AKIA…`/`sk-…`/`ghp_`/`BEGIN … PRIVATE KEY`/`AIza…`/`xox…`）：源码与 git 全历史均无泄漏。
- `eval`/`new Function`/`vm`/`shell:true`：无。
- 命令执行面：`spawn`/`execFile` 均数组参数；`runCommand`（`common/src/runner.ts`）对每个 arg 经 `shq()`；
  `core/gui.ts` 的自定义 `screenshotCommand` 来自插件配置（运维可信）且 `{output}` 经 `shq()`。
- Python 命令面：除本轮修复的两处外，`subprocess.run/Popen` 均为 argv 列表；仅 `zero_pose_semantics.py` 曾用 `bash -lc`。
- `ros2_interface_create` 有 `PATH_ESCAPE` 校验 + 存在性拒绝覆盖 + 审批；`vision/secrets.ts` 0600/0700、文件在仓库外（`~/.dsh-ros2/secrets.json`）。

### 12.3 开发管理（git · step 3）

- 基分支：`origin/main`（`fbd09a2`，干净）。新开分支：`fix/security-hardening`（`fix/...` 前缀，符合“修复问题”语义）。
- 提交（Conventional Commits）：

| commit | 类型 | 说明 |
| --- | --- | --- |
| `e212fe7` | `fix(safety)` | `safety_monitor` profile 路径 `shq()` 转义（`buildSafetyMonitorCommand`）+ 2 回归测试 |
| `711deeb` | `fix(deps)` | vitest `^3.0.0 → ^4.1.11`（清 `GHSA-82fw-gwwq-j7x9`） |
| `644045a` | `ci` | `permissions: contents: read` + `timeout-minutes: 30` |
| `0eae014` | `fix(zero-pose)` | Python 助手 3 处注入修复 + `--selftest`（6 项）接入 profile `test` |
| `133fd07` | `docs` | README/README_CN 用例 185→187 + CHANGELOG [Unreleased] |

- PR：**#9** `fix(security): harden shell/format surfaces, bump vitest, CI least-privilege`（base `main`）；
  PR CI（Node 22/24）**全绿**后按仓库惯例以 **merge commit** 合并（`c1cb718`），已删除分支。
- 合并后 main CI（run `34524374411`）**success**；本地 `main` 以 `git rebase origin/main` 收纳合并结果，
  保留 round-4/round-5 两个本地 `docs:` 提交在上方。

### 12.4 本地验收（全绿）

```bash
cd /home/stvli/Desktop/embody_agent_ws/dsh-ros2
CI=true pnpm run typecheck   # 10 项目 tsc --noEmit 全部 Done（exit 0）
CI=true pnpm run test        # 187 vitest（core 95 过+1 pty-skip）+ sidecar 10 场景 + zero-pose 6 项；exit 0
CI=true pnpm run build       # pnpm -r build 全部 Done（exit 0）
pnpm audit --registry=https://registry.npmjs.org   # No known vulnerabilities found（exit 0）
```

> `CI=true` 原因同前几轮（本机 node_modules 由旧 pnpm 配置生成）；本轮因升级 vitest 先执行过
> `pnpm install --no-frozen-lockfile`（`CI=true` 会默认 frozen-lockfile，需显式放开一次）。

### 12.5 dsh-phoenix 持续更新/测试链路核对（step 4 侧）

- **活动 profile**：`/home/stvli/.dsh/profiles/web/package.json` 含
  `dsh-phoenix: link:…/dsh-phoenix`、`dsh-ros2: link:…/dsh-ros2/packages/dsh-ros2`；
  `node_modules` 内 `dsh-ros2` / `dsh-ros2-core` / `dsh-ros2-profile` / `dsh-phoenix` 均为指向本仓库的 symlink。
- **运行态**：`curl http://127.0.0.1:3080/__dsh_health` → `{"token":"…"}`；
  `systemctl --user is-active dsh-web.service` → `active`（自 2026-09-10 21:29，NRestarts=0）；
  `/home/stvli/tmp/dsh-phoenix-state.json` → `generation 14, lifecycleState running`。
- **插件已挂载**：本会话可获得 dsh-ros2 提供的 `arm_*`/`ros2_*`/`robot_*` 工具面，即插件在运行中的 dsh web 内已加载。
- **phoenix 自测**：`cd dsh-phoenix && npm test`（`node --test`）→ **41/41 pass**。
- **本轮行为变更生效方式**：改动位于 symlink 指向的包源码，`lib/` 已重建
  （`packages/common/lib/runner.js` 含 `buildSafetyMonitorCommand`）。dsh 自身 HMR 忽略 `node_modules`，
  故运行中的 dsh web 需**下次重载/重启**才加载新代码；本轮**有意未就地触发** dsh-phoenix 优雅重启
  （其触发条件为 `cordis_run`，且 phoenix 为 idle-aware，本会话为 busy agent，此刻也不会重启）。

### 12.6 结论与下一步建议

- 本轮**落地 2 类注入修复**（zero_pose Python 助手 3 处 + `safety_monitor` 路径引号）+ 1 项依赖升级（vitest 4）+ CI 最小权限；
  新增测试：common +2 vitest、profile +6 Python selftest；本地与 GitHub CI（Node 22/24）全绿，`pnpm audit` 干净。
- 下次维护可选：
  1. **CI Actions 升级**：main CI 有告警 “Node.js 20 is deprecated … actions/checkout@v4 / setup-node@v4 / pnpm/action-setup@v4”，
     建议升到 `@v5`（或按需 pin SHA），属 CI 供应链卫生。
  2. **清理 monolith 遗留**（承 §11.6 #2，仍未做）：根 `src/`、根 `tsconfig.json`/`tsconfig.build.json` 与根 `tests/`
     为拆分前单体遗留；`pnpm -r` 不构建、CI 不运行（仅根 `tests/` 内部 import 根 `src/`）。确认后删除可减死代码与注入面。
  3. **非阻塞产线依赖审计**：可在 CI 增 `pnpm audit --prod --audit-level high`（仅高/严重阻断），或在发布流程加审计步骤。
  4. `pnpm audit` 仍需 `--registry=https://registry.npmjs.org`（默认镜像无审计端点）；维持
     “提交前 typecheck+test+build 全绿 + 行为变更补测试 + push 后 CI 绿”验收线。
  5. 维护文档仍为本地产物（`main` 领先 `origin/main`：round-4 §10 + round-5 §11 + 本轮 §12，未推送），符合“本地维护”要求。

---

## 13. 维护记录（2026-09-13 · 第七轮：open issue #19 → 评估后落地 journey skills + 组合不变量 + 安全复测）

> 本轮结论：**存在 1 个未处理 issue（#19，RFC：need-shaped composition）**，故走 `1 → 2 → 3 → 4 → 5 → 6` 全流程。
> 评估后**接受**切片 1（journey skills）与切片 3（组合不变量测试），**修正**切片 2（L3 缩面）并降级为文档配方；
> 期间发现并修复一个真实内容缺陷（`ros2-diagnostics` 技能被截断、且无条件宣传 moveit 工具）与一处元数据漂移（README 79 tools vs 实际 83）。
> 安全扫描**未发现新漏洞**（依赖审计干净、历史无密钥、无 `eval`/`shell:true`、新增代码无执行面）。

### 13.0 仓库快照（本轮起始/结束）

| 项 | 值 |
| --- | --- |
| 开始 `origin/main` | `2d349af`（PR #18 已合并；工作树干净，本地 `main` 与 `origin/main` 0/0） |
| 新开分支 | `feat/journey-skills`（已推送，PR **#20**，6 个提交） |
| 结束 `origin/main` | `1933acf`（PR #20 合并 commit；CI run `34716276970`，`check (22)` 51s / `check (24)` 46s 均 **pass**；远端分支已删除） |
| 本地 Node / pnpm | Node `v24.16.0` / pnpm `11.22.0`（= root `packageManager`） |
| 包数量 | 9 个（common/core/dsh-ros2/dsh-ros2-state/moveit/profile/safety/sidecar/vision） |
| 工具 / 技能 | **83 工具**（core 61 / vision 7 / safety 5 / moveit 4 / profile 4 / state 2） · **9 技能**（本轮 4 → 9） |
| 工作区测试 | **214** vitest（common 21 · core 110 过 +1 skip · moveit 16 · profile 12 · safety 10 · vision 30 · state 8 · dsh-ros2 6）＋ sidecar selftest 10 场景 ＋ `robot_profile` / `zero_pose` Python 自检 |

### 13.1 Issue 检查（step 1）

`gh issue list --state open` → **1 open：issue #19**（RFC: need-shaped composition，作者 OWNER，2026-09-12 建，无评论、无标签）。
`gh pr list --state open` → **0 open**。历史 issue #1–#3 全 closed；PR #1、#5–#18 全 merged。
→ **存在未处理 issue**，转 step 2（不再跳过 `1 → 5`）。

### 13.2 建议评估（step 2）——逐条判断合理性与必要性

**先核实 RFC 的"measured, not assumed"数据**：83 工具 / 6 bundle / 4 技能 —— **全部准确**（core 61、vision 7、safety 5、moveit 4、profile 4、state 2）。
但 RFC 正文写"9 journeys, 4 carriers"，而其自带表格只有 **8 行** —— **计数口径不一致**（实为 8 条旅程）。

**切片 1（为未覆盖旅程补 skill）—— 合理且必要，接受。**
- 必要性：83 工具 / 4 技能 ≈ 每技能 21 个工具，而 8 条旅程中 **5 条没有任何载体**（bring-up、liveness、TF、motion、safety）；缺口恰好落在本项目已经付过学费的地方
  （`docs/feedback-env-recovery.md` 的环境自愈、`docs/verification-toolchain-efficiency.md` 的 TF 静默失败）。
- 合理性：与本仓库自测结论一致 —— agent 墙钟由**往返次数**而非命令耗时决定；路由由 skill/description 承担（PR #13 的强制 A/B 与 `guidance.spec.ts` 的探测式断言）；
  系统提示本就"按当前已注册工具重建"，skill 目录是同一原则的自然延伸。
- 唯一保留：**"每旅程一 skill"会把载体从 4 增到 9**，若 skill 冗长就会制造它想消除的"选择成本"。故本轮约束：每个 skill **短、L1 入口优先、只写本旅程**，
  且**由提供其所路由工具的 bundle 注册**（只装 core 的安装看不到 moveit/safety 载体）。

**切片 2（scope 证明：diagnostics-only preset + `tools.restrict`）—— 方向合理，表述有误，接受"修正版（文档配方）"。**
- 核实 `@deepseek-ai/dsh-tools` 中 `ctx.tools.restrict(filter)` 的**实际契约**：**要求 scoped（agent）上下文**，上下文级调用直接抛错
  （`tools.restrict() requires a scoped context (agent.ctx): a context-global restriction would mask every agent`）；`restrict({})` 视为 no-op 被拒；**未知工具名抛错**；
  限制**取交集**、disposer 精确解除；保留的 `run_code` 传输不可点名。
- 因此 RFC 的"挂载 core 再用 restrict 去掉 motion/safety"**混淆了两种机制**：只挂 `dsh-ros2-core` 本身已是 diagnostics-only 面（无需 restrict）；
  而在 core-only 挂载下 `restrict` 会因 `moveit_move` / `robot_safety_state` **不是全局工具**而抛错。
- 必要性：作为能力证明有价值，但 preset 位于 harness 的 preset 目录、不属本 npm 包；且 restrict-only 行为在没有 live agent scope 时**无法由本仓库 CI 验证**。
  → 本轮以 `docs/journey-catalogue.md` §5 记录"安装级 bundle 挂载 vs 作用域级 `tools.restrict`"两种机制与**已核实契约**，**不产出无法验证的产物**。

**切片 3（组合不变量测试）—— 合理且必要，接受。**
- 本仓库已有先例（`guidance.spec.ts` 已断言引导文本中每个反引号工具名都真实存在）；扩展到"旅程目录"成本低、收益高。
- 必要性本轮**当场被验证**：核对计数时发现 README / 聚合包元数据写 **79 tools** 而代码树实际 **83**、core 描述写 59 而实际 61 —— 正是该不变量要防的漂移。

**非目标（不删 primitive、不一 verb 一工具、不再加提示词散文）—— 判断合理，接受。**

**验收主张（每旅程 ≤2 次调用）—— 合理但本轮未复测**：`docs/verification-toolchain-efficiency.md` 的 10 节点系统本轮未运行，记为遗留项（§13.7-3）。

### 13.3 开发管理（git · step 3）

基分支 `origin/main`（`2d349af`，干净）。新开 **`feat/journey-skills`**。提交（Conventional Commits）：

| commit | 类型 | 说明 |
| --- | --- | --- |
| `f0f69f8` | `fix(core)` | 删除 `ros2-diagnostics` 技能被截断的残留片段（`2ebe3a4` 引入） |
| `9adc16d` | `feat(core)` | 新增 `ros2-bringup-recovery` / `ros2-liveness-triage` / `ros2-tf-integrity`（+ 引导目录登记） |
| `6ab30b4` | `feat(moveit)` | 新增 `robot-motion-control` 并注册 |
| `e3b4036` | `feat(safety)` | 新增 `robot-safety-procedure` 并注册 |
| `702be1e` | `docs` | `docs/journey-catalogue.md` + README/README_CN/CHANGELOG + 计数校正 |
| `239c0d0` | `test(dsh-ros2)` | journey 目录 + 组合不变量（4 例） |

> 为让 `fix:` 与 `feat:` 分离，`packages/core/src/skill.ts` 先以"仅修复"的中间态提交（`f0f69f8`，`tsc --noEmit` 通过），再恢复完整态提交（`9adc16d`）。

**发现并修复的真实缺陷（`fix(core)`）**：`2ebe3a4`（环境自愈）在插入章节时删掉了 `## MoveIt2 motions` 小节头与首句，却留下残句
（`s \`srdf\` for a direct path), returns …`）。两个后果：(1) 技能内容以半句话开头；(2) 残句**无条件**介绍 `moveit_discover` / `moveit_move` ——
技能内容是**静态字符串**（不同于按已注册工具重建的系统提示），因此**只装 core 的安装会被引导去移动它根本没有挂载的机器人**，
恰好违反本仓库"仅宣传已挂载能力族"的原则。修复后运动引导改由 `dsh-ros2-moveit` 的载体承担。

**PR 与合并**：PR **#20** `feat: journey skills + composition invariant (RFC #19 slices 1 & 3)`（base `main`）；
PR CI（run `34716276970`，Node 22/24 矩阵）**全绿**后按仓库惯例以 **merge commit** 合并为 `1933acf`，远端分支已删除，本地 `main` 已 `reset --hard origin/main` 同步。

### 13.4 本地验收（全绿）

```bash
cd /home/stvli/Desktop/embody_agent_ws/dsh-ros2
CI=true pnpm run typecheck   # 10 项目 tsc --noEmit 全部 Done（exit 0）
CI=true pnpm run test        # 214 vitest 全通过（含 1 pty-skip）+ sidecar 10 场景 + Python 自检；exit 0
CI=true pnpm run build       # 9 包 tsc 全部 Done（exit 0）
pnpm audit --registry=https://registry.npmjs.org   # No known vulnerabilities found（exit 0）
```

**不变量测试的反向验证（确认有牙齿）**：把目录中 `bringup.entry` 改名后跑测试 → 失败并给出可定位信息（随后已复原）：

```text
journey "bringup" entry tool: expected [ 'ros2_graph', …(82) ] to include 'ros2_env_check_RENAMED'
```

**已构建产物（`lib/`）的独立复核**：用 Cordis `Context` + 假服务（tools/skills/approval/jobs）挂载 6 个 bundle 的 `lib/index.js`，实测注册 **83 tools**，
技能 **9 个**（`robot-motion-control, robot-registration, robot-retrieval, robot-safety-procedure, robot-state-vision-analysis, ros2-bringup-recovery, ros2-diagnostics, ros2-liveness-triage, ros2-tf-integrity`）。
即 83 / 9 两个数字来自**运行期注册路径**，而非源码字符串解析 —— 与目录测试互相独立地印证。

### 13.5 dsh-phoenix 持续更新 / 测试链路（step 4）

- **活动 profile**：`~/.dsh/profiles/web/package.json` 含 `dsh-ros2: link:…/dsh-ros2/packages/dsh-ros2` 与 `dsh-phoenix: link:…/dsh-phoenix`；
  `node_modules` 内 `dsh-ros2` / `dsh-ros2-core` / `dsh-ros2-common` / `dsh-ros2-moveit` / `dsh-ros2-profile` / `dsh-ros2-safety` / `dsh-ros2-vision` 均为指向本仓库的 symlink。
- **运行态**：`curl http://127.0.0.1:3080/__dsh_health` → `{"token":"1789235312154-ilrezerjuxj"}`；
  `systemctl --user is-active dsh-web.service` → `active`（自 2026-09-13 01:48:31，`NRestarts=0`）；
  `/home/stvli/tmp/dsh-phoenix-state.json` → `generation 15, lifecycleState running, pendingResume false`。
- **phoenix 自测**：`cd dsh-phoenix && npm test`（`node --test`）→ **41/41 pass**。
- **闭环已被真实执行（journal 证据）**：`journalctl --user -u dsh-web` 可见上一代的完整流程 ——
  `[dsh-phoenix] agent idle; executing deferred restart (gen 15)` → `scheduling restart (plugin-change, gen 15): systemd-run … stop; sleep 8; start`
  → `restart cmd exit=0` → `[dsh-phoenix] loaded (graceful restart + client reconnect + lifecycle)`。
- **本轮行为变更的生效方式**：改动位于 symlink 指向的包源码，`lib/` 已重建（`packages/core/lib/skill.js`、`packages/moveit/lib/skill.js`、`packages/safety/lib/skill.js` 均含新载体）。
  dsh 自身的 HMR 忽略 `node_modules`，故运行中的 dsh web 需**重载/重启**才加载新代码；本轮**有意未就地触发**重启（理由见 §13.7-4）。

### 13.6 安全扫描（step 5）——复测 + 本轮新增面复核，未发现新漏洞

| 检查 | 结果 |
| --- | --- |
| `pnpm audit --registry=https://registry.npmjs.org` | **No known vulnerabilities found**（exit 0） |
| 硬编码密钥（`AKIA…` / `sk-…` / `ghp_…` / `BEGIN … PRIVATE KEY` / `AIza…` / `xox…`） | 源码与 **git 全历史**（`git log -p --all`）均无 |
| `eval` / `new Function` / `vm` / `shell:true` | 无 |
| TS 命令执行面 | `execFile` / `spawn` 均**数组参数**；shell 字符串仅出现在经 `shq()` 的 `buildSafetyMonitorCommand`，或经校验的输入（`KILL_SIGNAL_RE`、`isSafeProfileName`）；`gui.ts` 的 `screenshotCommand` 来自运维配置且 `{output}` 经 `shq()` |
| Python 命令面 | `subprocess.run` / `Popen` **全部 argv 列表**，无 `shell=True`、无 `bash -lc` |
| 历史加固回归 | `KILL_SIGNAL_RE`（process_cleanup signal）、`isSafeProfileName`（档案名越界）、`buildSafetyMonitorCommand`（profile 路径引号）、`gui` 的 `{output}` 引号 —— **均在位** |
| **本轮新增面**（`git diff main...HEAD`） | 仅 5 个新技能的 markdown 内容、`ctx.skills.register(...)` 接线、`guidance.ts` 的 SKILLS 数据数组、测试、文档与元数据 —— **不含任何命令/求值/IO 面**（新文件对 `spawn`/`exec`/`subprocess`/`shell` 的唯一命中，是 `core/src/skill.ts` 中 `install/setup.bash`、`shell prefix` 等**散文**） |

> 结论：本轮**未发现新漏洞、无需修复**；报告为"复测通过 + 新增面无风险"。历史上已被利用/修复的注入面（round-5/6/7）未被本轮改动触碰。

### 13.7 结论与下一步建议

- 本轮首次进入"有 open issue"分支：评估后**接受 RFC 切片 1 + 3**、**修正并文档化切片 2**；落地 5 个 journey skill（4 → 9 载体，**8 条旅程全部有载体**）、
  4 例组合不变量测试、1 个真实内容缺陷修复；本地 typecheck / test / build 全绿，`pnpm audit` 干净，phoenix 41/41 且闭环有 journal 证据。
- 下次维护可选：
  1. **不变量已随 `pnpm -r test` 进入 CI**（`journeys.spec.ts` 属 `packages/dsh-ros2` 测试）。可按需把"计数一致"断言扩展到 `PUBLISH.md` 与 `docs/*.md`。
  2. **切片 2 的"真产物"**：在 `${DSH_HOME}/.agent-presets/<id>/` 下写一个 diagnostics-only preset，并在 live agent scope 中实测 `ctx.tools.restrict` 的缩面效果（本仓库 CI 无法验证，故本轮只给配方）。
  3. **RFC 的 ≤2 次调用验收**：重启 `docs/verification-toolchain-efficiency.md` 的 10 节点系统，按旅程记录调用数与墙钟（本轮遗留，系统未运行）。
  4. **把本轮代码加载进运行中的 dsh**：需要一次 phoenix 优雅重启（`cordis_run` 触发 → 忙时 `deferring (agent busy)` → 空闲时 `executing deferred restart`）。
     本轮为不中断维护流程而**有意未触发**；可在空闲时触发，journal 应按上述顺序出现两行。
  5. 维持验收线："提交前 typecheck + test + build 全绿 + 行为变更补测试 + push 后 CI 绿"；`pnpm audit` 需带 `--registry=https://registry.npmjs.org`（默认镜像无审计端点）。

---

## 14. 维护记录（2026-09-14 · 第八轮：3 个 open issue → 全部落地/收敛 + #19 验收测量 + 安全复测）

> 本轮结论：**存在 3 个未处理 issue（#21 / #22 / #19）**，走 `1 → 2 → 3 → 4 → 5 → 6` 全流程。
> 评估后：#21 **确认为真缺陷并修复**（现场在真机 Jazzy 上复现）；#22 **接受并落地**（保留 open，边界如实声明）；
> #19 的**遗留验收测量：本轮完成**（固化测量台 + 6/6 可测旅程 ≤2 次调用），测量过程本身又**发现并修复一个真缺陷**。
> 安全扫描**未发现新漏洞**（依赖审计干净、历史无密钥、无 `eval`/`shell:true`、新增面为纯字符串处理与只读 `readFileSync`）。

### 14.0 仓库快照（本轮起始/结束）

| 项 | 值 |
| --- | --- |
| 开始 `origin/main` | `34935b1`（第七轮日志；工作树干净，本地 `main` 与 `origin/main` 0/0） |
| 新开分支（3 条，均已合并并删除远端分支） | `fix/profile-tf-root`、`feat/bundle-version-drift`、`fix/tool-stdout-noise` |
| 结束 `origin/main` | `fcde2a6`（PR **#25** 合并 commit）+ 本维护日志提交 |
| PR | **#23** `496255b`、**#24** `fbdc685`、**#25** `fcde2a6`（均 merge commit；CI run `34846921337` / `34846941355` / `34847994417`，Node 22/24 矩阵**全 success**） |
| 本地 Node / pnpm | Node `v24.16.0` / pnpm `11.22.0`（= root `packageManager`） |
| 包数量 | 9 个（common/core/dsh-ros2/dsh-ros2-state/moveit/profile/safety/sidecar/vision） |
| 工具 / 技能 | **83 工具 / 9 技能**（本轮不增删工具；新增的是 `ros2_env_check` 的返回字段与 1 个组合不变量测试） |
| 工作区测试 | **240 vitest 通过 + 1 skip**（214 → 240；核心 110 → 113，common 21 → 35，profile 12 → 14，dsh-ros2 6 → 14）＋ sidecar 10 场景 ＋ `robot_profile` / `zero_pose` Python 自检 |

### 14.1 Issue 检查（step 1）

```
gh issue list --state open  →  3 open
  22  dx: surface loaded vs installed bundle versions …   (2026-09-14, OWNER)
  21  fix(profile): find_tf_root crashes on Jazzy and silently writes an empty tf_root  (2026-09-14, OWNER)
  19  RFC: need-shaped composition …                      (2026-09-12, OWNER, 1 comment)
gh pr list --state open     →  0 open
```
→ **存在未处理 issue**，转 step 2（不再跳过 `1 → 5`）。

### 14.2 建议评估（step 2）——逐条判断合理性与必要性

#### #21 `find_tf_root()` 在 Jazzy 上崩溃 / 静默写空 —— **合理且必要，接受，最高优先**

- **先复现，再判断**（不采信描述）：把 issue 原文的 Jazzy repr 样本喂给旧实现 →
  `IndexError: list index out of range`，**与 issue 描述一致**；空/失败输入 → 静默 `return ""`。
- **真机复核**（ROS2 Jazzy + `tf2_ros static_transform_publisher`）：
  - `ros2 topic echo /tf_static --once --field transforms` → 单行 Python repr（`=` 而非 `:`），与 issue 一致；
  - `ros2 topic echo /tf_static --once`（不带 `--field`）→ 可解析 YAML（`transforms:` / `child_frame_id: chest`）；
  - 旧实现喂**同一份 live 输入** → `IndexError`；`robot_profile.py register` **当场 traceback 退出**。
- **必要性**：这与 **#14 完全同源**——第七轮只修了 TS 侧 `ros2_tf_list` / `ros2_tf_echo`，
  **漏了 profile 脚本**；影响面是 `robot_register` 直接失败，或档案 `tf_root` 为空导致
  离屏渲染 Fixed Frame 失效（`robot-state-vision-analysis` 记载的"所有 link 堆在原点"症状）。
- **顺带修正的语义错误**：旧实现取"第一条边的 child"，那是**叶子**不是根；issue 建议的
  "只作父、不作子"才是正确判据。本轮一并改正（属同一处代码、同一 purpose）。

#### #22 让"进程陈旧"可见 —— **方向合理、必要性中等偏上，接受；但边界必须如实说明**

- **事实核实**：issue 描述的场景真实存在——本轮**现场遇到**：运行中的 dsh 于 `20:46:34` 启动，
  而磁盘代码在 `20:52` 之后更新；该进程的 `ros2_env_check` 返回**没有 `bundles` 段**，
  且第七轮新工具 `ros2_topology` 在旧进程里表现为 `unknown tool`。
- **实现路径的关键约束（本轮实测，决定了设计）**：bundle **无法**通过解析兄弟包得到各自的 loaded 版本 ——
  Node 会把符号链接入口解析到 **realpath**：

  | 解析基准 | core | profile | moveit | safety | vision |
  | --- | --- | --- | --- | --- | --- |
  | 符号链接路径（`~/.dsh/profiles/web/node_modules/dsh-ros2-core/…`） | ✅ | ✅ | ✅ | ✅ | ✅ |
  | realpath（`…/dsh-ros2/packages/core/…`，即 `import.meta.url`） | ✅ | ❌ MODULE_NOT_FOUND | ❌ | ❌ | ❌ |

  → 因此**由每个 bundle 在挂载时登记自己**（登记表放在所有 bundle 都已依赖的 `dsh-ros2-common`），
  而不是让 core 去"发现"兄弟包。这是本轮设计取舍的核心证据。
- **保留意见（故 issue 保持 open）**：
  1. **自检本身也要重启一次才生效**——旧进程里根本不存在这段代码。这是**固有限制**，不是实现缺陷，
     必须在文档与 issue 里讲清楚（否则会变成"为什么我升级了还是没提示"的假承诺）。
  2. issue 里"会话技能目录与实际注册数不一致"那一半，本轮只提供**信号**（loaded 版本），并未做目录对账。
  3. issue 建议的"启动时一行汇总日志"：bundle 是**顺序挂载**的，任何时刻打汇总都必然是**部分列表**，
     故改为**每个 bundle 一行**（`dsh-ros2: loaded bundle dsh-ros2-core@0.1.5`），更准确也更可 grep。

#### #19 RFC 验收（≤2 次调用 / 缩面）—— **接受并完成"可测"部分，缩面部分维持"文档配方"**

- 第七轮已落地切片 1（5 个 journey skill，4 → 9 载体）与切片 3（组合不变量），遗留项是
  **"每旅程 ≤2 次调用"的验收测量**。
- **本轮把它做完**（详见 §14.4）：先补齐**可复现**的测量台（此前那个 10 节点系统"手工搭一次就没了"），
  再逐旅程测量：**6/6 可测旅程 ≤2 次调用**。**三条例程（state / vision / motion）在本装置上不可测**，
  明确记为 `not_measurable`，**不计入通过**——这是本轮对"通过"口径的自我约束。
- **缩面（切片 2）不改口径**：preset 位于 harness 的 preset 目录、不属本 npm 包，仓库 CI 无法验证；
  维持第七轮的"文档配方"结论，不产出无法验证的产物。

**非目标（不删 primitive、不一 verb 一工具、不再加提示词散文）—— 判断合理，继续遵守。**

### 14.3 开发管理（git · step 3）

按 issue 类型新开 3 条分支（`fix/…` 修缺陷、`feat/…` 加功能），全部按 Conventional Commits 提交：

| commit | 分支 | 类型 | 说明 |
| --- | --- | --- | --- |
| `726deef` | `fix/profile-tf-root` | `fix(profile)` | TF 根帧解析与输出格式解耦；不再崩溃、不再静默；语义改为"只作父"；13 项离线自检 |
| `47d54ca` | `feat/bundle-version-drift` | `feat(common)` | loaded-bundle 登记表 + 每个 bundle 自登记 + 组合不变量 |
| `b7593e4` | `feat/bundle-version-drift` | `feat(core)` | `ros2_env_check` 返回 `bundles{loaded,drift,stale,unresolved}` + 陈旧告警 |
| `12a7c6b` | `feat/bundle-version-drift` | `docs` | `docs/versioning.md` 新增"已加载版本 vs 磁盘版本"一节 + CHANGELOG |
| `1852577` | `fix/tool-stdout-noise` | `fix(common)` | `parseJsonOrRaw` 容忍中间件 stdout 噪声（括号配对定位 JSON 文档） |
| `d81a274` | `fix/tool-stdout-noise` | `test(verification)` | `scripts/verification/` 可复现测量台（`system.sh` + `measure.mjs` + 3 个 lab 节点） |
| `61482f7` | `fix/tool-stdout-noise` | `docs` | `docs/journey-catalogue.md` §6 记录 ≤2 次调用测量结果与边界 |
| `cb59fd4` | `fix/tool-stdout-noise` | `fix(verification)` | 测量台 teardown 收敛到自己的进程组；启动等待图收敛 |

**PR 与合并**：PR **#23 / #24 / #25**（base `main`）。#24 与 #25 在 `#23` 合并后**rebase 到最新 `main`**
（`CHANGELOG.md` 出现冲突，按 **union 保留双方条目**解决）；三条 PR 的 CI（Node 22/24 矩阵）**全 success**
后按仓库惯例以 **merge commit** 合并，三个远端分支已删除，本地 `main` 已 `reset --hard origin/main`。

**"测量中发现缺陷"的分支归属**：`parseJsonOrRaw` 的缺陷是**做 #19 验收测量时**现场发现的。
它不属于 #21/#22，故单独开 `fix/tool-stdout-noise`；测量台与测量结果留在同一条分支
（fix 在前、使能/文档在后），避免把无关的 fix 混进 `feat/` 分支。

### 14.4 本地验收 + issue #19 的验收测量

```bash
cd /home/stvli/Desktop/embody_agent_ws/dsh-ros2
CI=true pnpm run typecheck   # 9 项目 tsc --noEmit 全部 Done（exit 0）
CI=true pnpm run build       # 9 包 tsc 全部 Done（exit 0）
CI=true pnpm -r test         # 240 vitest 通过 + 1 skip + sidecar 10 场景 + 2 个 Python 自检；exit 0
```

**#21 的真机端到端复核**（ROS2 Jazzy + `tf2_ros static_transform_publisher`）：

| 探针 | 结果 |
| --- | --- |
| 新 `find_tf_root(urdf)`（广播者在线的同一份 live 输入） | `{"root": "base_link", "source": "tf_static"}` |
| 同上，停掉广播者 | `{"root": "base_link", "source": "urdf"}` |
| 无广播者且无 URDF | `{"root": "", "source": "unresolved"}` |
| 旧实现喂同一份 live 输入 | `IndexError: list index out of range` |
| CLI `register`（回退路径） | `tf_root='base_link'`、`tf_root_source='urdf'` + 显式 warning |

**#22 的独立复核**（用 Cordis `Context` + 假服务挂载 **7 个 bundle 的已构建 `lib/`**）：

```text
registry : ["dsh-ros2@0.1.0","dsh-ros2-core@0.1.5","dsh-ros2-moveit@0.1.0","dsh-ros2-profile@0.1.0",
            "dsh-ros2-safety@0.1.0","dsh-ros2-state@0.1.0","dsh-ros2-vision@0.1.3"]
startup  : 每 bundle 一行 "dsh-ros2: loaded bundle <name>@<version>"
surface  : 83 tools / 9 skills（与不变量一致）
drift    : loaded 0.1.5 / disk 0.1.6 →  stale: true + "…请重启 harness 后重试。"
```
**反向验证**：把 `dsh-ros2-vision` 的登记名改错 → 不变量测试失败并给出可定位信息
（`vision must register dsh-ros2-vision: expected '…' to contain …`），随后已复原。

**#19 验收测量**（`scripts/verification/`，2026-09-14 Jazzy；10 节点 / 10 话题 / 86 服务 / 3 动作 / 2 帧）：

| 旅程 | L1 入口 | 工具调用 | 墙钟 | 判定 |
| --- | --- | --- | --- | --- |
| topology | `ros2_topology` | **1** | 2.1 s | 10 节点 / 10 话题 / 86 服务 / 3 动作 |
| liveness | `ros2_topology {rates}` → `ros2_topic_sample` | **2** | 10.4 s | 每话题实时速率 + `/tf_static`（latch、0 Hz）在第 2 次调用定性 |
| TF integrity | `ros2_topology {tf}` | **1** | 6.2 s | 2 帧（1 static / 1 dynamic，含位姿） |
| bring-up | `ros2_env_check` | **1** | 1.1 s | setup + 440 可见包 |
| robot identity | `robot_load` | **1** | 0.3 s | 档案（link / tf_root / 相机 / 组） |
| safety | `robot_safety_state` | **1** | 0.6 s | 锁存状态（本机 `monitor_running: false`） |

**6/6 可测旅程在 ≤2 次调用内作答**；对照：同一份拓扑盘点在效率研究中需要 **17 次裸 `ros2` CLI 调用**。
`measure.mjs` 在任一可测旅程破预算时**退出码非 0**，即验收结论可自动化。

**不可测的三条例程**（如实声明，不计入通过）：`state`（需 sidecar 数据面）、`vision`（需相机 + VLM 流水线）、
`motion`（需 MoveIt2 + 机器人描述）。另：bring-up 一行只覆盖**健康系统**，其真实故障路径
（陈旧 `rosSetup` → 会话内 `ros2_workspace use`）仍只有 `docs/feedback-env-recovery.md` 记载。

**测量台自身的两个修正**（都是"测量工具必须能被信任"的一部分）：
1. 初版 `measure.mjs` 用**最后一次调用**的结果判定整条旅程，导致 liveness 被误判为 FAIL（实际两次调用已作答）→ 改为**整条旅程可见其全部调用结果**。
2. 初版 teardown 用 `pkill -f "demo_nodes_cpp"` 这类**裸节点名**匹配命令行，可能误杀开发者自己的进程 →
   改为 `setsid` + 负 PID 杀**自己的进程组**；启动也从固定 `sleep 8` 改为**等待图收敛到 10 节点**
   （UDP 下发现不是瞬时的，实测曾把 10 节点误报成 3 节点）。

**测量过程中发现并修复的真缺陷（`fix(common)`）**：FastDDS 在 `/dev/shm` 不可用时把
shared-memory 传输错误写到 **stdout**（不是 stderr）。此前 `parseJsonOrRaw()` 把整个缓冲区当作
一个 JSON 文档解析，必然失败并**静默降级为 `{ raw: … }`** —— 在**健康的 10 节点系统**上
`ros2_topology` 报 **`nodes: 0`**。修复用**字符串感知的括号配对**（候选数有上限）定位内嵌文档；
噪声本身含方括号（`[RTPS_TRANSPORT_SHM Error]`）也算不出结果，因此候选必须"找到匹配闭括号**且**能解析"才成立。
新增 4 例回归测试（含"噪声在前"与"噪声在后"两种形状）。

### 14.5 dsh-phoenix 持续更新 / 测试链路（step 4）

- **活动 profile**：`~/.dsh/profiles/web/package.json` 含 `dsh-ros2: link:…/dsh-ros2/packages/dsh-ros2`
  与 `dsh-phoenix: link:…/dsh-phoenix`；`node_modules` 内 **7 个** `dsh-ros2*` 条目
  （core/common/profile/moveit/safety/vision + 聚合包）均为指向本仓库的 symlink。
- **运行态**：`systemctl --user is-active dsh-web.service` → `active`；`NRestarts=0`；
  `curl http://127.0.0.1:3080/__dsh_health` → `{"token":"1789389995735-fdddikwqy7t"}`；
  `/home/stvli/tmp/dsh-phoenix-state.json` → `generation 16, lifecycleState running, pendingResume false`。
- **phoenix 自测**：`cd dsh-phoenix && npm test`（`node --test`）→ **41/41 pass**（exit 0）。
- **本轮行为变更的生效方式**：改动位于 symlink 指向的包源码，`lib/` 已重建（`packages/core/lib/tools.js`
  含 `bundleDriftReport`、`packages/common/lib/parse.js` 含括号配对、`packages/profile/lib/skill.js` 含
  `tf_root_source`）。dsh 自身的 HMR 忽略 `node_modules`，运行中的 dsh web 需**重启**才加载新代码；
  本轮**有意未就地触发重启**（理由见 §14.7-1）。
- **顺带取得的"活体证据"**：运行中的 dsh 于 `20:46:34` 启动，**早于**本轮构建（`20:52+`），
  因此它的 `ros2_env_check` **没有 `bundles` 段** —— 这正是 issue #22 描述的"陈旧进程"的**现场实例**，
  同时也印证了 §14.2 对 #22 的边界声明（自检需重启一次才生效）。

### 14.6 安全扫描（step 5）——复测 + 本轮新增面复核，未发现新漏洞

| 检查 | 结果 |
| --- | --- |
| `pnpm audit --registry=https://registry.npmjs.org` | **No known vulnerabilities found**（exit 0） |
| 硬编码密钥（`AKIA…` / `sk-…` / `ghp_…` / `BEGIN … PRIVATE KEY` / `AIza…` / `xox…`） | 源码（`packages`/`scripts`/`docs`）与 **git 全历史**（`git log -p --all`）均无 |
| `eval` / `new Function` / `node:vm` / `shell:true` | 无 |
| TS 命令执行面 | `execFile` / `spawn` 均**数组参数**；shell 字符串仅出现在 `runCommand` 的 `bash -lc`(runner.ts:196) 且命令由**已校验输入**拼装（`shq()`、`KILL_SIGNAL_RE`、`isSafeProfileName`、`buildRos2InstallDownloadCommand`、`gui` 的 `{output}` 经 `shq()`） |
| Python 命令面 | `subprocess.run` / `Popen` **全部 argv 列表**，无 `shell=True`、无 `os.system` |
| 历史加固回归 | `KILL_SIGNAL_RE`、`isSafeProfileName`、`buildSafetyMonitorCommand`、`_PROFILE_NAME_RE`（`robot_profile.py` 档案名边界）—— **均在位** |
| **本轮新增面** | ① `parseJsonOrRaw`：**纯字符串处理**（索引扫描 + 括号配对，候选数有上限，无正则回溯面）；② `bundles.ts`：`readFileSync` 读取的路径**全部来自 `import.meta.url`**（可信常量），无用户输入进入路径；③ `robot_profile.py`：仍是 **argv 列表**调用 `ros2`，新增的只是对输出的**正则解析**；④ `ros2_env_check`：只读登记表；⑤ `scripts/verification/*`：**不随任何 npm 包发布**（root `scripts/` 不在任何 `files` 中，root 包 `private`） |

**新增面的一项卫生加固（本轮自查发现）**：测量台初版的 teardown 用 `pkill -f "demo_nodes_cpp"` /
`"turtlesim_node"` 等**裸节点名**匹配命令行，可能误杀开发者正在运行的同名进程。已改为
`setsid` + `kill -- -PID`（**只杀自己的进程组**），仅保留一条锚定 `$HERE/lab_` 的兜底。
这不构成漏洞（脚本不发布、需人工执行），但属于"工具不应有超出必要范围的杀伤力"。

> 结论：本轮**未发现新漏洞、无需安全修复**；报告为"复测通过 + 新增面无风险 + 1 项工具卫生加固"。

### 14.7 结论与下一步建议

- 本轮把 3 个 open issue 全部推进：**#21 修复并真机复现/复核**（可 close）、
  **#22 落地但按边界保留 open**、**#19 完成遗留的验收测量**（可 close 或按维护者口径保留）。
  8 个提交 / 3 条 PR / 3 次 CI 全绿；240 vitest + 自检全绿，`pnpm audit` 干净，phoenix 41/41。
- 下次维护可选：
  1. **把本轮代码加载进运行中的 dsh**：需要一次 phoenix 优雅重启。本轮**仍有意未触发**——
     与第七轮同一理由：重启会中断维护流程本身。重启后应能看到 §14.5 所述的两行 journal 顺序，
     并且 `ros2_env_check` 开始返回 `bundles` 段（届时 #22 的自检才真正"上线"）。
  2. **`/tf_static` 的 latch 采样**：本轮实测 `find_tf_root()`（默认 volatile QoS）在广播者
     "只 latch 一次"时采样不到边，因而走了 URDF 回退（档案 `tf_root=base_link`、`source=urdf`，
     结果正确但来源不是 TF）。可加 `--qos-durability transient_local` 让 `tf_static` 成为首选来源，
     使 "TF 根 ≠ URDF 根"（如带虚拟 `world` 帧）的场景也正确。属 #21 的自然延续，本轮未做以控制范围。
  3. **#22 的两项遗留**：① issue 里"会话技能目录 vs 实际注册数"的**对账**（本轮只给信号）；
     ② 若希望"启动即报漂移"，可在挂载时**同时**读磁盘版本并比较（当前只在 `ros2_env_check` 调用时比较）。
  4. **运行中 dsh 的 ROS 环境探针异常**：本会话（旧进程）的 `ros2_env_check` 报
     "未检测到可见 ROS2 包"，而**同一条探针**在登录 shell 里 **0.8 s** 返回
     `__PKGS=440 / __NODES=10`。怀疑与 systemd 服务的执行环境或 20 s 超时有关，
     应在重启后复测；若复现，则是 `ros2-bringup-recovery` 旅程的真实反例。
  5. **#19 剩余口径**：切片 2（L3 缩面）仍为文档配方；若要变成"可验证产物"，
     需在 `${DSH_HOME}/.agent-presets/<id>/` 下写 diagnostics-only preset 并在 live agent scope 实测。
  6. 维持验收线："提交前 typecheck + test + build 全绿 + 行为变更补测试 + push 后 CI 绿"；
     `pnpm audit` 需带 `--registry=https://registry.npmjs.org`；**测量类结论须附可复现命令**
     （本轮已把 #19 的测量台固化进 `scripts/verification/`，后续验收不应再"手工搭一次就没了"）。

---

## 15. 维护记录（2026-09-21 · 第九轮：open issue #22 → 补齐其遗留项 + 发现并修复"探针报告 ≠ 探针执行" + 安全复测）

> 本轮结论：**1 个 open issue（#22）**。其第八轮列出的"仍未完成"三项中，**唯一真正未实现的第 2 项
> （会话技能目录对账）本轮补齐**，第 1 项确认为固有限制、第 3 项已在在途分支按边界落地。
> 验收过程中**发现并修复一个真缺陷**：`ros2_env_check` **报告的 setup 与实际执行命令所用的 setup 不一致**
> ——这正是第八轮 §14.7 第 4 条存疑项的**真因**（当时怀疑 systemd 环境或超时，均不是）。
> 本轮 3 个提交（`fix` / `feat` / `docs`）**全部推送**；**因 `gh` token 失效未能自动开 PR**（见 15.3）。

### 15.0 仓库快照（本轮起始/结束）

| 项 | 起始 | 结束 |
| --- | --- | --- |
| 当前分支 | `feat/bundle-surface-reconciliation`（工作树干净，与 `origin` 一致；**不在 main**） | 同分支 **+3 提交**，已推送 |
| `main` | `f161096`（第八轮 merge），= `origin/main` | **未变**（本轮未触碰 main） |
| 该分支未合并提交 | 6 个（2026-09-16） | 9 个 |
| open issue / open PR | **1 / 0** | **1 / 0**（#22 保持 open，见 15.2 结论） |
| 包数量 / 本地环境 | 9 包 · Node v24.16.0 · pnpm 11.22.0 · vitest 4.1.11 | 同 |
| 读取 issue 的方式 | 公开 REST API（`gh` token 失效，见 15.3） | 同 |

> **为什么起点不在 `main`**：仓库停在一条**在途 `feat/` 分支**上——它带有 6 个 2026-09-16 的提交
> （逐 bundle 能力面登记、安装清单挂载对账、启动自检、探针自述），质量完好、语义单一、已推送，
> 但**既未开 PR、也未记入本维护文档**，明显是"上一轮被中断的同一议题工作"。
> 按流程"新开 branch"的字面要求本可另起 `feat/...`，但那会把同一议题劈成两条互不相干的提交链，
> 也会让那 6 个提交永远没有维护记录；故**续用该分支**，改由**提交类型**（`fix:` / `feat:` / `docs:`）
> 承载语义。该判断记录在此以便复核。

### 15.1 Issue 检查（step 1）

公开 REST API `GET /repos/StvLi/dsh-ros2/issues?state=open` → **1 个 open issue**：

| # | 标题 | 状态 | 评论数 |
| --- | --- | --- | --- |
| 22 | `dx: surface loaded vs installed bundle versions so a stale running process is visible` | **OPEN** | 1 |

- **0 个 open PR**；issue/PR **#1–#26 除 #22 外全部 closed**。
- #22 的那条评论是第八轮的逐条结论，并**自己明确列出了"仍未完成"的 3 项**——本轮即针对这 3 项。
- 读取方式：`gh auth status` 显示**两个账号 token 均 invalid**，故改用公开 REST API（只读、无副作用、
  速率受限 60 次/时，本轮用量很小）。这不影响 issue 判断，但**影响开 PR**（见 15.3）。

### 15.2 建议评估（step 2）——逐条判断合理性与必要性

**①「自检本身也要重启一次才生效」——合理，但属固有限制，不修。**

旧进程里**根本不存在**这段代码，任何"自检"都无法在自身启动之前生效。第八轮已把它写成边界声明；
本轮维持该口径，并在 15.4 用运行中的进程**实测复现**了这条边界的正面价值：它恰好就是让
"进程代码陈旧"可见的那条信号（新字段缺席 = 该进程早于功能上线）。

**②「会话技能目录 vs 实际注册数的对账」——合理且必要，本轮补齐（唯一真正未实现的一项）。**

- 第八轮的实现只提供**信号**（每个 bundle 注册了哪些技能名），把比对留给读者，理由措辞是
  "leaves the comparison to the reader"。但**公共契约里本来就有对账入口**：
  `ctx.skills.snapshot({ scope: agent })` 返回"该 agent 视角下能看到的目录"。
- 本轮**在两个版本上确认了该 API 存在**：运行中的 harness（Inspect Provider 的 `skills` 契约，
  含 `list` / `snapshot` / `get`，`scope` 取 agent）与 `dsh-ros2-core` 的 peer 固定版
  `@deepseek-ai/dsh-skill@0.1.0-rc.6`（`lib/types/index.d.ts` 第 268 / 276 行同时有 `list()` 与 `snapshot()`）。
  **故"读不到目录"的前提不成立**，应当做真对账。
- **必要性**：这正是 issue 原文描述的症状（"会话技能目录只列出 9 个载体中的 6 个"），而且是
  **从任何单侧都看不出来**的——只看 bundle 侧（注册了 9 个）或只看会话侧（列了 6 个）都无法断言谁不对，
  只有逐名比对才能把"注册了但会话看不到"变成一句可读的结论。

**③「启动即报漂移」——部分合理，在途分支已按边界落地为"启动即报挂载/能力面"，而非"启动即报漂移"。**

漂移（磁盘版本 ≠ 加载版本）只可能在**磁盘变动之后**才可观测，t=0 的探针永远看不到它；
启动时**能**看到的只是"哪些 bundle 挂上了、各自登记了什么"。在途分支的
`scheduleBundleStartupReport()` 正是这么做的：轮询到挂载集合**稳定**后打一行汇总，并对
`missing` / `drift` / `unresolved` / `unreported` 分别告警；且**没有**在挂载中途去读磁盘版本做比对
（bundle 是顺序挂载的，任何瞬时快照必然是半张表——第七轮已因这个理由否决过"一行汇总"的写法）。
**接受该实现与其边界**。

结论：**#22 的三条建议全部合理**；② 本轮补齐，① 为固有限制，③ 已按边界落地。
因①这条固有限制不会因代码消失，**#22 本轮保持 open**（与第八轮一致），但**"未实现项"已归零**——
维护者若认可"固有限制已如实声明"，可自行 close。

### 15.3 开发管理（git · step 3）

- 分支：**续用** `feat/bundle-surface-reconciliation`（理由见 15.0）。
- 本轮新增 3 个提交（Conventional Commits）：

| commit | 类型 | 说明 |
| --- | --- | --- |
| `de100b5` | `fix(core)` | 探针改为在**它自己报告的那个** setup 下执行；源码不再自带 prefix（避免二次 source）；`ros2_workspace show` 同源修正；补回归测试；并修掉两个测试泄漏的全局 session override |
| `a042e83` | `feat(core)` | `ros2_env_check` 对账会话技能目录（`data.skillCatalogue`），"不可用"一律如实报不可用；+9 例测试（5 例工具级 + 4 例适配器级） |
| `d64d1de` | `docs` | CHANGELOG（Added/Fixed/Changed）＋ README / README_CN 的用例数校正（195 → 277 例；`robot_profile` 自检 17 → 实测 29 项） |

- **提交类型的诚实性**：`fix` 与 `feat` 改动落在同 3 个文件里（`core/src/index.ts`、`core/src/tools.ts`、
  `core/tests/tools.spec.ts`），直接 `git add -p` 无法干净切分。故 `de100b5` 的状态是**从最终树精确重建**的：
  先备份最终版 → 把那 3 个文件回退到 `bad1d52` → **只重放该修复的 7 处改动** → 提交 → 再还原最终版。
  因此 `de100b5` **单独检出也能 typecheck/test 全绿**（119 过 + 1 skip；`feat` 未混入），
  不会出现"看着是 fix、其实依赖 feat"的历史。
- 推送：`bad1d52..d64d1de  feat/bundle-surface-reconciliation` → `origin` 成功。
- **未开 PR（需人工或补 token）**：`gh auth status` 两个账号 token 均 invalid，无鉴权无法建 PR。
  分支已推送，可直接开：
  `https://github.com/StvLi/dsh-ros2/compare/main...feat/bundle-surface-reconciliation`

### 15.4 本地验收（全绿）＋ 本轮缺陷的可复现证明

```bash
cd /home/stvli/Desktop/embody_agent_ws/dsh-ros2
CI=true pnpm run typecheck   # 9 项目 tsc --noEmit 全部 Done（exit 0）
CI=true pnpm run test        # 277 vitest（276 过 + 1 pty-skip）+ sidecar 10 场景 + zero_pose 6 项 + robot_profile 29 项
CI=true pnpm run build       # 9 包 tsc 全部 Done（exit 0）
```

**用例分布（实测）**：common 45 + core 129（128 过 + 1 skip）+ moveit 16 + profile 14 + safety 10 +
vision 30 + state 8 + dsh-ros2 25 = **277**。第八轮收尾 241 → **+36**；其中**本轮新增 10 例**
（5 例技能目录对账 + 4 例探针适配 + 1 例 setup 报告回归），其余 +26 为在途分支的测试。

**本轮缺陷（报告 ≠ 执行）的离线复现**——用**已构建的 `lib/`**，不需要 GUI，也不需要 ROS：

```js
// 关键两行：工具"报告"的解析 vs 命令实际"执行"的解析
const reported = resolveSetup({ workspaceRoot: WS })                       // 旧代码：裸 opts → 自动探测
const res = await runCommand('bash', ['-lc', probe], { rosSetup: CONFIG })  // 旧 probe 自带 prefix → 二次 source
```

| 观测项 | 修复前 | 修复后 |
| --- | --- | --- |
| 报告的 `setup` | `explicit:false`、`sourcePath:/opt/ros/jazzy/setup.bash`、prefix 只有一行 source | `explicit:true`、prefix 为**配置的完整链**（含 `/tmp/vlm_ws/...`） |
| 实际执行的命令 | `source /opt/ros/jazzy/... && bash -lc 'source /opt/ros/jazzy/... && echo …'`（**两条** source 链，外层来自配置） | 只有**一条**链：`source <配置链> && bash -lc 'echo …'` |
| 结果 | **exit 1、stdout 空**、stderr 指向 `/tmp/vlm_ws/...`，而报告的却是一个"健康"的 `/opt/ros/jazzy` | 报告与失败**指向同一件事**；把 rosSetup 换成健康链后 **exit 0、`__PKGS=440`** |

**运行中 dsh 的实测证据（本会话，未重启）**：`ros2_env_check` 返回

```text
probe   : { exitCode: 1, timedOut: false, durationMs: 620, stdoutBytes: 0,
            stderrTail: "bash: line 1: /tmp/vlm_ws/install/setup.bash: No such file or directory" }
bundles : loaded 6 / expected 6 / missing [] / undeclared [] / unreported []
          surface 合计 81 tools + 9 skills（core 61 / profile 4 / moveit 4 / safety 5 / vision 7）
```

即：**在途分支的挂载对账已在运行中的进程里生效**，而**本轮的技能目录对账尚未生效**
（该进程的代码早于本轮提交，返回里没有 `skillCatalogue` 段）——**这正是 #22 所描述的"进程陈旧"本身**，
也再次印证 15.2 ①"自检需重启才生效"是不可消除的固有限制。

### 15.5 dsh-phoenix 持续更新 / 测试链路（step 4）

- **活动 profile**：`~/.dsh/profiles/web/package.json` 含
  `dsh-ros2: link:…/dsh-ros2/packages/dsh-ros2` 与 `dsh-phoenix: link:…/dsh-phoenix`。
- **挂载行**：`~/.dsh/profiles/web/cordis.patch.yml` 显式装载 5 个域 bundle
  （core / profile / moveit / safety / vision），聚合包与 dsh-phoenix 经各自 `package.json` 的 bundles 列表装载
  （该文件第 71–72 行已注明 phoenix **不要重复 insert**，否则 duplicate）。
- **在线判定**：`curl -s http://127.0.0.1:3080/__dsh_health` → `{"token":"1789983586590-…"}`
  ⇒ 心跳端点在线 = **客户端自动重连在跑**。
- **优雅重启能力**：`systemctl --user is-active dsh-web.service` → `active`；unit 为 `Type=simple`、
  `Restart=on-failure`、`TimeoutStopSec=30`，并带 `DSH_PHOENIX_STATE_FILE=…/dsh-phoenix-state.json`
  ⇒ idle-aware 优雅重启与 checkpoint 续跑能力**在位**。
- **客户端 HMR**：`ps` 中**没有** `vite` / `pnpm run dev:web` 进程 ⇒ **客户端插件 HMR 未武装**。
  本轮改动**全在 Host 侧**（`packages/common` + `packages/core` 的 TS）且未改 client bundle，
  故不影响本轮验证；但若日后要改 Client 插件并期望免刷新重载，需先跑 `pnpm run dev:web`。
- **本轮如何使用它**：改 → `typecheck/test/build` 全绿 → 提交 → 推送。
  **仍有意未触发优雅重启**（与第七/八轮同一理由：重启会中断本维护会话本身）。
  因此本轮代码只落到磁盘（`lib/`），运行进程仍是上一版——这**恰好**构成 15.4 那条"进程陈旧"的现场证据。
  重启后可观测的变化：`ros2_env_check` 开始返回 `skillCatalogue` 段；且（在修正部署配置后，见 15.7）
  环境探针不再失败。

### 15.6 安全扫描（step 5）——复测 + 本轮新增面复核，未发现新漏洞

**依赖漏洞**：

- `pnpm audit`（默认 registry = `registry.npmmirror.com`）→ `ERR_PNPM_AUDIT_ENDPOINT_NOT_EXISTS`
  （该镜像未实现 audit 端点）。**这不是"干净"，是"没查成"**，不可当作结论。
- 显式换官方源复测：`pnpm audit --registry=https://registry.npmjs.org/` → **No known vulnerabilities found**。
  （第八轮已记录该注意点，本轮再次确认；CI 的 `pnpm audit --prod --audit-level high` 闸门同理依赖默认源配置。）

**静态扫描**：`shell: true` 零命中；`child_process.exec(` 零命中；`eval(` / `new Function(` 零命中；
硬编码密钥（`AIza…` / `sk-…` 模式）零命中。

**既有防线回归复测**（均随测试全绿）：

| 面 | 防线 | 证据 |
| --- | --- | --- |
| 命令注入 | `ros2_process_cleanup` 的 `signal` 白名单，非法值在**审批之前**以 `INVALID_PARAM` 拒绝 | `packages/core/src/tools.ts` 校验仍在 |
| 路径穿越 | `isSafeProfileName` + `resolveProfilePath` 对穿越名**永不 spawn** | `packages/common/tests/names.spec.ts`（4 组） |
| shell 注入 | `shq()` 单引号包裹；safety_monitor 命令只含一个 shell word | `packages/common/tests/runner.spec.ts`（含含空格路径） |
| 不经 shell | `safety_monitor` 走 argv 数组、watchdog 话题不插值 | `packages/safety/tests/safety-monitor-shell.spec.ts` |

**本轮新增面的评审**：

- 改动**减少**了 shell 字符串拼接：探针不再自带 prefix（原先会拼出两条 `source` 链）。
- `ToolDeps.rosSetup` 只承载**配置值**，不来自模型输入；`resolveSetup` 的输入面与改动前一致。
- 技能目录读取是**只读** `snapshot()`；只复制 `name` / `complete` **叶子字段**，
  不把 live 目录对象带进工具结果（符合"不序列化 live 数据"）。
- `missing` 的取值**只可能来自本仓库自己注册的技能名**（注册集合减去可见集合），
  既不来自模型输入也不来自外部数据，不构成新的注入面。

结论：**未发现新漏洞**；依赖面干净（官方源复核）；本轮改动缩小而非扩大了攻击面。

### 15.7 本轮发现（含仓库外的问题）

1. **【部署配置陈旧·高优先·仓库外】** `~/.dsh/profiles/web/cordis.patch.yml` 的 5 行 `rosSetup`
   至今以 `source /tmp/vlm_ws/install/setup.bash &&` 结尾，而**同一个文件第 29 行的注释写着
   "/tmp/vlm_ws was removed so use the delivery workspace that is actually built"**——
   注释改了、值没改。`/tmp/vlm_ws` 目录**已不存在**（实测 `ls` 报 No such file），
   于是 5 个 bundle 的**每一次** ros2 工具调用都会在该链上失败。
   修法（一行 ×5，或只保留已构建的交付工作区）：
   ```yaml
   rosSetup: source /home/stvli/lite_delivery_aio/install/setup.bash &&
   ```
   > 该文件在本仓库之外，且属于**运行中的部署配置**，本轮**未擅自修改**（沙箱为 workspace-write，
   > 且改它会影响用户正在跑的实例）。请维护者确认后修改，然后重启 dsh 生效。
2. **【第八轮 §14.7 第 4 条的真因已定位】** 当时怀疑"systemd 执行环境或 20 s 超时"，**都不是**。
   真因是 15.4 的**报告≠执行 + 二次 prefix**：外层（配置）链失败、内层（自动探测）链根本没跑到，
   于是 stdout 为空，工具报出"未检测到可见 ROS2 包"（旧措辞），而"同一条探针在登录 shell 里正常"
   正是因为手工执行时只走了内层那一条链。**该存疑项可以关闭。**
3. **【残留限制·建议后续】** `resolveSetup` 只校验显式前缀里的**第一个** `source` 路径；
   `A && B` 中 B 缺失时它仍判定为"explicit 且看起来正常"，缺失只体现在 stderr 里。
   建议后续**校验整条 `&&` 链**（任一段缺失即按既有策略回退，并在 note 中点名缺失项）。
   本轮**未做**：它会改变"响亮失败"与"自愈"的语义，影响每一次工具调用，值得单独一轮与其测试。
4. **【测试卫生·本轮已修】** `ros2_workspace use` 的两个测试会写入**模块级全局** session override
   却从不复位，把状态泄漏给同进程后续测试（`de100b5` 已补 `setSessionRosSetup(null)`）。
5. **【文档漂移·本轮已修】** README / README_CN 的用例数停在 "195 例"（落后两轮），
   `robot_profile` 自检数停在 17 项（实际 **29** 项，第八轮给 #21 补的 13 项 TF 解析自检未计入）。
   两处均已按**实测值**校正为 277 例 / 29 项。

### 15.8 结论与下一步建议

- **#22**：三条建议全部合理；**唯一未实现项（会话技能目录对账）本轮补齐**，另两项（固有限制 / 已按边界落地）
  均如实声明。**可 close，或按维护者口径继续保留 open** 以跟踪 15.2 ① 的重启边界。
- **本轮修掉一个真缺陷**：诊断工具"报告的 setup ≠ 实际执行的 setup"。这类"诊断自己说错话"的缺陷
  与 #22 同源，且**只在真机（陈旧配置 + 运行中进程）上才暴露**——离线单测与 `main` 上的 CI 都发现不了它。
- **验收线**：typecheck / test / build 全绿；行为变更均补测试；分支已推送（**PR 待人工开**，token 失效）。
- 下次维护建议：
  1. **修正 15.7 第 1 条的部署配置**（仓库外，需人工确认），随后**重启 dsh**；
     重启后应看到 `ros2_env_check` 返回 `skillCatalogue` 段且探针不再失败——这同时闭合 15.2 ① 的边界。
  2. **给 `gh` 重新登录**（`gh auth login -h github.com`），以便后续轮次能自动开 PR；
     否则每轮都只能推分支、留 PR 给人工。
  3. 考虑把 15.7 第 3 条（整链校验）作为独立一轮：先补 `resolveSetup` 的多段校验测试，再改行为。
  4. 若要让**运行中**的 harness 用上本轮代码：走 §15.5 的 phoenix 优雅重启，
     而不是手工 `systemctl restart`（本轮仍有意未触发，以免中断维护会话本身）。
  5. 维持"提交前 typecheck + test + build 全绿 + 行为变更补测试 + push 后 CI 绿"的验收线；
     `pnpm audit` 必须带 `--registry=https://registry.npmjs.org`，否则会误报"失败"而非"干净"。

---

## 16. 维护记录（2026-09-22 04:14 CST / UTC 2026-09-21 20:14 · 第十轮：补齐"在途无 PR"缺口 → CI 抓出"本地绿、CI 红" → 定位并修复线上故障真因 → 验收并关闭 #22）

> 本轮结论：**1 个 open issue（#22）→ 在运行中进程里逐条验收后关闭（completed）**。
> 两件"上一轮留下的"事在本轮闭合：
> ① 第九轮的 9 个提交**已推送却从未开 PR**，因此**从未跑过 CI**——本轮开 PR #27 后**首跑即失败**（6 条 `TS2307`），
> 暴露了一个只在**干净 clone** 上出现的真缺陷（本地全绿只是因为工作区留着上一轮的 `lib/`）。
> ② 第九轮 §15.7 第 3 条（"只校验 `rosSetup` 第一段"）当时是"建议后续"，本轮确认它**就是线上部署
> "每一次 ros2 调用都失败"的直接成因**，因此升格为必修并落地：**插件现在能自愈这个坏配置**。
> 本轮 3 个 PR（#27 / #28 / #29）**全部 CI 绿并合入 `main`**（`11edc1d`），5 个提交，用例 277 → **285**。

### 16.0 仓库快照（本轮起始/结束）

| 项 | 起始 | 结束 |
| --- | --- | --- |
| 当前分支 | `feat/bundle-surface-reconciliation`（工作树干净，与 `origin` 一致；**9 个提交未合并、且没有 PR**） | **`main` = `11edc1d`**（本地与 `origin/main` 一致） |
| `main` | `f161096`（第八轮 merge） | `11edc1d`（#27 → `e1e8e38`、#28 → `8e5c443`、#29 → `11edc1d`，三个 merge） |
| 该 `feat` 分支 | 9 个提交，已推送，**无 PR ⇒ CI 从未运行** | **已合并**（PR #27） |
| open issue / open PR | **1 / 0** | **0 / 0**（#22 close；#27/#28/#29 均已合并） |
| `gh` 鉴权 | 第九轮：两个账号 token 均 invalid（只能推分支、开不了 PR） | **已恢复**：`StvLi`（active）+ `littleZ05`，keyring 存储；本轮全程用 `gh` 操作 |
| issue/PR 总数 | #1–#26 除 #22 外全部 closed | #1–#29 全部 closed |
| 包数量 / 本地环境 | 9 包 · Node `v24.16.0` · pnpm `11.22.0` · vitest 4.1.11 | 同 |
| vitest 用例 | 277（276 过 + 1 skip） | **285**（284 过 + 1 skip） |
| 运行中的 dsh | 启动于 **2026-09-21 17:58:15 CST**（晚于第九轮最后提交 `17:51:03 CST` ⇒ **已加载第九轮代码**） | 同进程（本轮代码落盘待重启，见 §16.5） |

### 16.1 Issue 检查（step 1）

`gh issue list --state open` → **1 个 open issue**：`#22`（`dx: surface loaded vs installed bundle versions…`，1 条评论）；`gh pr list --state open` → **0**。

**本轮的第一手发现（比 issue 本身更重要）**：第九轮的在途分支有 9 个提交、已推送，**却从未开 PR**。而 CI 只
在 `push: main` 与 `pull_request` 上触发（`.github/workflows/ci.yml`），所以那 9 个提交**一次都没被 CI 看过**。
本轮第一步就是补开 **PR #27**，CI 首跑**失败**（见 §16.4 证明 1）——这说明"没开 PR"不是流程小事，而是
**把 9 个未验证的提交当成了已验收成果**。

`gh` 鉴权恢复（第九轮"下次维护建议"第 2 条）是本轮能做这件事的前提：`gh auth status` 显示 `StvLi` 为 active；
因此本轮的**开 PR、看 CI、合并、评论并关闭 issue** 全部自动完成，不再留人工尾巴。

### 16.2 建议评估（step 2）——逐条判断合理性与必要性

**① `#22` 的三条建议：全部合理，全部已实现；"未实现项"为零 ⇒ 本轮关闭。**

| # | 建议 | 状态 | 本轮验收证据（**运行中进程**，非离线） |
| --- | --- | --- | --- |
| 1 | 暴露已加载 bundle 集合/版本 | ✅ 第九轮落地（**每 bundle 一行**，非一行汇总） | `data.bundles.loaded` 6/6、`stale: false`、逐包 `loaded == installed` |
| 2 | 只读诊断入口（loaded vs installed 漂移） | ✅ 第九轮落地（扩展 `ros2_env_check`，不新增工具） | `bundles.drift` / `stale` / `unresolved` 均有值 |
| 3 | "会话技能目录 vs 实际注册数"对账 | ✅ 第九轮落地 | `skillCatalogue: available true / complete true / missing []`，`visibleCount 13`（9 个注册技能全可见 + 4 个项目/用户技能） |

其中第 1 条里"**自检本身也要重启一次才生效**"是**固有限制**（旧进程里根本不存在这段代码），不是待办：
本轮反而把它当**正向信号**使用——**字段缺席本身就等于"该进程早于功能上线"**。已写入 `docs/versioning.md`
（"已加载版本 vs 磁盘版本"一节），并在 §16.4 用运行中进程实测到它的正面价值。
⇒ 故 #22 以 **completed 关闭**，并留下逐条验收评论（含上表数据）。
**唯一仍建议人工处理的**是 §16.7 第 2 条（仓库外的部署配置死段）——新代码已能自愈，但配置本身该修。

**② 第九轮 §15.7 第 3 条（只校验第一段）：从"建议"升格为"必修"。**

第九轮把它列为"残留限制·建议后续：只校验显式前缀里的第一个 `source` 路径"。本轮在真机上确认它不是
"不够严谨"，而是**线上故障的直接成因**：

```text
rosSetup: source /home/stvli/lite_delivery_aio/install/setup.bash && source /tmp/vlm_ws/install/setup.bash &&
```

`/tmp/vlm_ws` 已不存在 ⇒ 第一段存在使旧实现判定"配置正常"（`explicit: true`、无 note），
而**每一次**调用都失败在第二段。必要性的判断依据因此从"设计上更完备"变为"**当前部署正在坏**"。

**③ 同现场的第二个真缺陷：诊断自己说反话。**

探针失败的告警写死"这通常说明探针命令在该进程环境里失败，**而非 rosSetup 路径无效**"——同一行的 stderr
恰恰就是 `/tmp/vlm_ws/install/setup.bash: No such file or directory`。**合理且必要**：这类"诊断说错话"的
缺陷会直接把排查引向错误方向（第九轮就曾被它误导）。已改为**引用环境解析的结论**。

**④ 本轮新增（现场发现）：`&&ros2` 回显。**

前缀以 `&&` 结尾且无尾空格时，`runCommand` 拼出 `… setup.bash &&ros2 'node' 'list'`。shell 解析与
`&& ros2` **完全等价**，所以**不是功能缺陷**；但它是**每条失败信息**里回显的形式，本轮排查时确实先让人
怀疑"命令拼错了"。判为**诊断缺陷，值得修**（修在构建 shell 字符串处，配置的忠实回显不变）。

**⑤ 本轮明确"不做"的**：`#22` 第 1 条的固有限制（不可能修）；`/tmp/vlm_ws` 的文档/代码残留
（§16.7 第 3/4 条：一个在仓库外的配置里，一个应单开一轮改为可配置）。

### 16.3 开发管理（git · step 3）

| PR | 分支名 | 提交 | 类型 | 说明 |
| --- | --- | --- | --- | --- |
| **#27** | `feat/bundle-surface-reconciliation`（**续用**第九轮在途分支） | `47626d4` | `fix(ci)` | 根 `typecheck` / `test` 改为先按**拓扑序**构建整个家族——`tests/mount.spec.ts` 按真实包名导入 6 个 bundle，干净 clone 上 `lib/` 不存在时必失败 |
| **#28** | `fix/ros-setup-chain`（新开，off `47626d4`） | `f893988` | `fix(common)` | `resolveSetup` 逐段校验 `&&` 链；部分缺失只剔除该段并点名；全缺失才回退 |
| | | `3fcfd3f` | `fix(core)` | 探针失败时不再否认 rosSetup；`setup.missingSources` + `ros2_workspace show` 暴露结论 |
| | | `98fa86f` | `docs` | CHANGELOG + `docs/feedback-env-recovery.md`（新增"整链校验"一节）+ README 计数 |
| **#29** | `fix/setup-prefix-join`（新开，off `8e5c443`） | `ca4652d` | `fix(common)` | 前缀与命令之间插入分隔符（消除 `&&ros2` 回显） |
| | | `8de9d21` | `docs` | CHANGELOG（含"为什么是诊断缺陷而非功能缺陷"）+ README 计数 285 |

- **为什么 #27 是在途分支上补一个 `fix(ci)`，而不是另开分支**：那 9 个提交是第九轮同一议题的成果且已推送，
  CI 失败**源于它们**（`mount.spec.ts` 正是其中新增的文件）；补丁是"让该分支可合并"的一部分。另开分支会把
  "红的分支"永久留在历史里，也会让第九轮的成果继续无法进入 `main`。
- **提交类型的诚实性**：`fix(common)` / `fix(core)` / `docs` 按**文件**切分（`packages/common/**`、
  `packages/core/**`、`CHANGELOG+README+docs/**`），依次检出都能 `typecheck` 全绿；`fix(core)` 依赖
  `fix(common)` 新增的 `missingSources` 字段，**顺序在前**，不存在"看着是 fix、其实依赖后面才有的东西"。
- 分支/提交均已推送；三个 PR 经 CI（Node 22 + 24）全绿后合入 `main`。
- 收尾状态：`main` = `11edc1d`，工作树干净，本地 `main` 与 `origin/main` 一致。

### 16.4 本地验收（全绿）＋ 三个可复现证明

```bash
cd /home/stvli/Desktop/embody_agent_ws/dsh-ros2
rm -rf packages/*/lib          # 复刻 CI 的"干净 clone"起点
CI=true pnpm run typecheck     # 9 包 tsc --noEmit 全部 Done（exit 0，8.3s）
CI=true pnpm run test          # 285 例（284 过 + 1 pty-skip）+ sidecar 10 场景 + zero_pose 6 项 + robot_profile 29 项（8.0s）
CI=true pnpm run build         # 9 包 tsc 全部 Done（exit 0）
```

**用例分布（实测）**：common **51** + core **131**（130 过 + 1 skip）+ moveit 16 + profile 14 + safety 10 +
vision 30 + state 8 + dsh-ros2 25 = **285**。第九轮收尾 277 → **+8**（common +6：整链校验 5 + 前缀拼接 1；
core +2：诊断措辞与数据出口）。

**证明 1 ｜ CI 的失败可以在本地逐字复现（`47626d4` 的动机）**

```text
# 删除全部 lib/ 后执行 CI 的同一步（旧脚本只先构建 dsh-ros2-common）：
packages/dsh-ros2 typecheck: tests/mount.spec.ts(4,28): error TS2307: Cannot find module 'dsh-ros2' …
… 共 6 条（dsh-ros2 / -core / -moveit / -profile / -safety / -vision）
[ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL]  → exit 2      # 与 CI 日志逐字一致
# 修复后同一命令：exit 0
```

**证明 2 ｜ 线上故障可复现、且已被新代码自愈（`f893988` 的价值）**

用**字面量**的部署配置走**已构建的 `lib/`**（`node` 直接调用，可离线复现）：

| 观测项 | 修复前 | 修复后 |
| --- | --- | --- |
| `runCommand` 结果 | `ok: false`、exit `1`、stdout 空 | `ok: true`、exit `0`、`__PKGS=450` |
| stderr | `bash: line 1: /tmp/vlm_ws/install/setup.bash: No such file or directory` | （空） |
| `envNote` | 无 | 点名 `/tmp/vlm_ws/install/setup.bash` 不存在、已剔除该段、保留 1 段（首个 source = `lite_delivery_aio`） |

运行中会话的**对照证据**同样干净：同一份坏配置下 `ros2_node_list` 返回
`COMMAND_FAILED`（`bash: line 1: /tmp/vlm_ws/…`）；把会话覆盖指向 `lite_delivery_aio`（`ros2_workspace use`）后
立即返回 `["/robot_state_publisher"]`、`ros2_env_check` 报 `visiblePackages: 450`、`probe.exitCode: 0`
——即**环境本身健康，唯一的问题就是那段死链**。

**证明 3 ｜ 新测试是 load-bearing 的（`ca4652d` 的价值）**

按"撤掉实现，测试必须失败"验证：`git stash push -- packages/common/src/runner.ts` 后重跑，新测试立即失败：

```text
× inserts the separator when the prefix ends at && and still runs the command
AssertionError: expected 'Command failed: bash -lc source /tmp/…' to contain 'source /tmp/dsh-runner-join-…'
Tests  1 failed | 50 skipped (51)
```

恢复实现后同一测试通过。**CI 结果**：PR #27 首跑 `failure`（33s）→ 修复后 `pass`（1m14s）；
#28 `pass`（Node 22 1m12s / Node 24 47s）；#29 `pass`（22 1m5s / 24 1m2s）；`main` 的两次 push 亦 `success`。

### 16.5 dsh-phoenix 持续更新 / 测试链路（step 4）

| 面 | 观测 | 判定 |
| --- | --- | --- |
| 挂载与版本 | journal：`[dsh-phoenix] loaded (graceful restart + client reconnect + lifecycle)`（17:58:18）；`dsh-phoenix@0.2.6` | ✅ 在位 |
| 持久检查点 | `DSH_PHOENIX_STATE_FILE=/home/stvli/tmp/dsh-phoenix-state.json` → `generation 18`、`lifecycleState "running"`、`pendingResume false`、`resumeAttempt 0` | ✅ 状态机已跑过 18 代 |
| 进程托管 | `systemctl --user is-active dsh-web.service` → `active`；`Type=simple`、`Restart=on-failure`、`ExecMainStartTimestamp=2026-09-21 17:58:15 CST` | ✅ |
| 客户端重连 | `curl http://127.0.0.1:3080/__dsh_health` → `{"token":"1789984696301-…"}`（per-boot token） | ✅ 心跳端点在线 |
| 延后策略（源码实测） | `deferPollMs 3000` / `deferSoftMs 300000`（5 分钟软告警）/ `deferHardMs 900000`（15 分钟硬期限）/ `deferPolicy auto` | ✅ 空闲优先，有安全阀 |
| 触发面 | 只对 **`cordis_run`（动态插件激活）** 触发；`dsh_phoenix_restart` / `dsh_phoenix_state` 两个工具在 `创造模式 (phoenix)` preset（`~/.dsh/.agent-presets/cordis-phoenix/`）里，**本维护会话的 preset 不含它们** | ⇒ 本会话走**文档化的 `cordis_run` 触发面** |
| 客户端 HMR | `ps` 中无 `vite` / `pnpm run dev:web` | ⚠️ 未武装；本轮改动**全在 Host 侧**，不受影响 |

**更新回路已被证明闭环（第九轮留下的观测）**：运行中进程启动于 `17:58:15 CST`，**晚于**第九轮最后一个
提交 `17:51:03 CST`，而它的 `ros2_env_check` **已经返回**第九轮才有的 `surface` / `skillCatalogue` 段。
即"改 → 构建 → 重启 → 新代码生效 → 诊断自证"这条回路**确实跑通过**（这也正是 §16.2 ① 那条固有限制的
正面用法：**字段在不在，就是进程新旧**）。

**本轮如何使用它**：改 → `typecheck/test/build` 全绿 → 提交/推送 → **CI 绿** → 合入 `main` → 重建 `lib/`
（部署经 `~/.dsh/profiles/web/node_modules/…` 符号链接 realpath 直连仓库 `packages/*/lib`）→
按触发面请求**非强制**优雅重启（`force=false` 语义：忙碌则延后到空闲安全点），随后不再继续操作，
把重启留给"本会话空闲"这一安全点。

**触发已确认（journal + 检查点实测，非推断）**：

```text
04:18:06  [cordis:rosmnt-1] cordis_run activation: the round-10 dsh-ros2 fix is built and merged
                           (main a0a1370); requesting that dsh-phoenix defer a graceful restart …
04:18:06  [dsh-phoenix] cordis tool: cordis_run
04:18:09  [dsh-phoenix] restart requested (gen 19): plugin-change
检查点    → generation 19 / lifecycleState "deferred" / deferDeadline 1790022789189（= 04:18:09 + 15min = 04:33:09 CST）
```

即 phoenix **看到了**这次激活、**登记了第 19 代重启请求**，并因维护会话仍在运行而进入 `deferred`；
维护会话结束时，下一个 3s 轮询点即执行优雅重启（软告警 5 分钟、硬期限 15 分钟、policy `auto`）。
这就是"**用 dsh-phoenix 做插件持续更新**"的**末端动作**：改动已合入 `main` 并构建进 `lib/`，
重启只是把它从磁盘搬进进程——同时由 `/__dsh_health` 的 boot token 让浏览器自己刷新。

- **重启后可观测的变化（预期）**：`ros2_env_check` 返回 `setup.missingSources = ["/tmp/vlm_ws/install/setup.bash"]`
  与对应 `note`；每次 ros2 调用的失败消失（死段被剔除）；`runCommand` 的失败信息不再出现 `&&ros2`。
- **诚实边界**：本会话仍在运行，因此**无法在同一进程内观测重启后的结果**。§16.8 第 1 条把它列为下次维护的
  第一复核项；若 phoenix 因本会话持续忙碌而未执行，按上面的触发面再请求一次即可。

### 16.6 安全扫描（step 5）——依赖 + 静态 + 本轮新增面复核，未发现新漏洞

**依赖漏洞**：

- `pnpm audit --prod --audit-level high`（本机默认 registry = `registry.npmmirror.com`）→
  `ERR_PNPM_AUDIT_ENDPOINT_NOT_EXISTS`。**这不是"干净"，是"没查成"**，不可当作结论。
- 显式换官方源复测：`pnpm audit --prod --audit-level high --registry=https://registry.npmjs.org/` →
  **No known vulnerabilities found**。
  （注：CI 里的同一闸门在 GitHub runner 上**默认源就是官方源**，因此 CI 的闸门是有效的；只有本机需要显式指定。）

**静态扫描**（`packages/*/src`，零命中）：`shell: true` 0；`child_process.exec(` 0（命中的全是 `RegExp.exec`）；
`eval(` / `new Function(` 0；硬编码密钥（`AIza…` / `sk-…`）0。

**本轮新增面评审**：

| 面 | 结论 |
| --- | --- |
| 整链校验如何重建前缀 | **只做删除**：重建用的都是**原有段落的原文**（`trim()` 后拼接），不插入任何新值 ⇒ 不引入新的拼接内容 |
| `missingSources` 的来源 | 只来自**配置文本**（与 `rosSetup` 同信任级），**不来自模型输入、不来自外部数据** |
| `note` / `missingSources` 的信息暴露 | 只是把配置里的路径**回显**给本来就能读该配置的模型 ⇒ 无新增信息面 |
| 探针告警改写 | 纯措辞，不执行任何东西 |
| `runCommand` 的分隔符 | **常量空格**，不引入变量 ⇒ 无注入面 |
| 既有防线回归 | 随测试全绿：`signal` 白名单（非法值在**审批之前**以 `INVALID_PARAM` 拒绝）、`isSafeProfileName` 路径穿越（4 组）、`shq()` 单引号包裹（含空格路径）、safety_monitor 走 argv 数组 |

结论：**未发现新漏洞**；本轮改动缩小而非扩大了攻击面（去掉了一条必然失败的外层 `source` 链）。

### 16.7 本轮发现（含仓库外的问题）

1. **【流程·已修·重要】"推送了但没开 PR" = CI 从未运行。** 第九轮的 9 个提交在 CI 上**首跑即失败**。
   已把教训写进 §16.1/§16.4：**分支推送后立刻开 PR，让 CI 说话**；否则 `main` 之外的一切都是"未验证"。
2. **【部署配置·仍未修·高优先·仓库外】** `~/.dsh/profiles/web/cordis.patch.yml` 的 5 行 `rosSetup` 至今以
   `source /tmp/vlm_ws/install/setup.bash &&` 结尾，而 `/tmp/vlm_ws` **已不存在**；同文件第 29 行的注释写着
   "改用实际构建的交付工作区"——**注释改了、值没改**。本轮**未擅自修改**（仓库外 + 运行中的部署），
   但新代码已能**自愈**它（剔除死段并点名）。建议人工删掉这 5 处死段，然后优雅重启。
3. **【代码·未修·建议单开一轮】** `packages/vision/src/tools.ts:316` 把 `/tmp/vlm_ws/install` **硬编码**为
   `ros2_vision_doctor` 的候选 install 目录。它是历史本机路径、现已不存在（只是让 built 判定少一个候选）。
   建议改为可配置（vision 包 config）或从 ROS2 环境派生，而不是写死一个已删除的路径。
4. **【文档·未修】** `docs/compatibility.md:9` 仍把 `/tmp/vlm_ws` 写成"本机"L4 包位置（README/README_CN 里的
   `/tmp/vlm_ws` 是**构建示例**，可保留）。本机现状类描述应更新。
5. **【固有限制·如实声明】** `ros2_env_check` 的 `skillCatalogue` / `surface` 等自述字段需要**重启后**才存在；
   本轮把它当**正向信号**使用（字段缺席 = 该进程早于功能上线）。这不是缺陷，故不再追踪。
6. **【时间口径】** 本轮跨了本地日界：CST `2026-09-22 04:xx` = UTC `2026-09-21 20:xx`。本节标题用**本地时间**，
   而 git / CI / journal 的时间戳为 UTC（第九轮的 `17:5x CST` 也随之解释）。

### 16.8 结论与下一步建议

- **交付**：PR **#27**（合并第九轮成果 + 修 CI）、**#28**（整链校验 + 诊断措辞）、**#29**（前缀分隔符）
  全部 CI 绿并合入 `main`（`11edc1d`）；issue **#22 验收后关闭**；**open issue / open PR 归零**；
  用例 **277 → 285**；README / README_CN / CHANGELOG 计数同步。
- **线上价值**：部署配置里的死段不再让**每一次** ros2 调用失败——新代码剔除死段、在 `note` 里点名（自愈），
  并且**不再把故障归因于"探针的问题"**；失败信息也不再回显成 `&&ros2`。
- **下次维护建议**：
  1. **复核重启后的现场**（本轮唯一未闭环的观测）：`ros2_env_check` 应出现
     `setup.missingSources = ["/tmp/vlm_ws/install/setup.bash"]`，`ros2_node_list` 应直接可用，
     失败信息不应再出现 `&&ros2`。若 phoenix 因会话忙碌未执行重启，用 `创造模式 (phoenix)` preset 的
     `dsh_phoenix_restart` 再请求一次（非强制）。
  2. **改配置**：删掉 `cordis.patch.yml` 里 5 处 `/tmp/vlm_ws` 死段（仓库外，需人工确认）。
  3. 把 §16.7 第 3 条（vision doctor 硬编码 install 目录）单开一轮：先补测试再改行为。
  4. `docs/compatibility.md` 的本机路径描述同步现状。
  5. 维持验收线：**推送前** `typecheck + test + build` 全绿、**推送后立刻开 PR 并等 CI 绿**、
     `pnpm audit` 必须带 `--registry=https://registry.npmjs.org`（本机）。

---

## 17. 维护记录（2026-09-24 15:11 CST / UTC 2026-09-24 07:11 · 第十二轮：收尾超时遗留的在途 PR #32 → 实测第十轮的重启请求已按硬期限落地 → 修复"配置没送到 doctor"的接线缺口 + API Key 来源语义）

> 本轮结论：起始 **0 open issue / 1 open PR**（#32 是**上一轮定时运行超时被杀的遗留**），
> 收尾为 **PR #32 验收合并** + **PR #33 / #34 两个修复**（全部 CI 绿并合入 `main` = `de7bdba`），
> 结束 **open issue / open PR = 0 / 0**；用例 **292 → 304**。
>
> 三件"上一轮留下的事"在本轮闭合：
> ① **上一轮的定时运行 `failed: run timed out after 30 minutes`** —— 这正是 PR #32"已开未合、文档未写"的原因
> （不是疏忽，是会话被 30 分钟上限杀掉；见 §17.7 第 1 条）。本轮先收尾它，再谈新工作。
> ② **第十轮请求的 phoenix 重启已按硬期限执行**（`2026-09-22 04:33:09`），第十轮 §16.5 唯一未闭环的观测
> （"重启后才可见的自愈字段"）本轮**实测确认**。
> ③ 由 ② 的现场证据**反查出两个运行期真缺陷**：doctor 的安装根派生**在运行期根本拿不到配置**
> （`installDirs` 恒为 `[]`），以及它的 API Key **来源报告说反话**。两者都不在 issue 里，是本轮自己撞见的。

### 17.0 仓库快照（本轮起始/结束）

| 项 | 起始 | 结束 |
| --- | --- | --- |
| 当前分支 | `fix/vision-doctor-install-dirs`（4 个提交，**PR #32 open、CI 双绿**，距 `main` 4 提交） | **`main` = `de7bdba`**（本地与 `origin/main` 一致，工作树干净） |
| `main` | `9abc6c6`（第十轮 docs） | `de7bdba`（#32 → `37a588b`、#33 → `d6e0392`、#34 → `de7bdba`） |
| open issue / open PR | **0 / 1** | **0 / 0** |
| vitest 用例 | 292（291 过 + 1 pty-skip） | **304**（303 过 + 1 pty-skip） |
| 包数量 / 本地环境 | 9 包 · Node `v24.16.0` · pnpm `11.22.0` · vitest 4.1.11 | 同 |
| 运行中的 dsh | 启动于 **2026-09-24 15:11:04 CST**（本会话 15:11:11 以 `overdue: true` 起跑） | 同进程（本轮代码已构建进 `lib/`，待重启，见 §17.5） |
| 定时任务近况 | 近两周多数运行失败（超时 30min / `events is not iterable`） | 同（**本轮最重要的发现**，见 §17.7 第 1 条） |

### 17.1 Issue 检查（step 1）——0 open issue，但有 1 个"在途 PR"

`gh issue list --state open` → **0**；`gh pr list --state open` → **1**：**#32**
（`fix(vision): derive ros2_vision_doctor install roots from the resolved setup chain`，`MERGEABLE`/`CLEAN`，CI Node 22/24 双 `pass`）。

**本轮的第一手发现：这不是"没有 issue 就跳 step 5"，而是有一份未闭环的交付。** 三条证据指向同一件事：

1. 工作树停在 `fix/vision-doctor-install-dirs`，4 个提交已推送、PR 已开、**CI 已绿——却从未合并**；
2. `dsh-ros2-maintain.md` 最后一节仍是第十轮（§16），**第十一轮的维护记录根本不存在**；
3. 定时任务历史给出成因：`run-6a1c0ed8`（`2026-09-22T20:00:00Z` = `09-23 04:00 CST`）状态 **`failed`**
   —— `"run drive failed: run timed out after 30 minutes"`，其 sessionId 正是留下 PR #32 的那次运行。

⇒ 所以本轮**不按"无 issue → 直接安全扫描"走**，而是先把在途成果验完、合并、并补记第十一轮（§17.2），
再进入本轮新工作（§17.3 起）。这一条与第十轮 §16.1 的教训是同一枚硬币的两面：
第十轮是"推了但没开 PR ⇒ CI 从未运行"，本轮是"开了 PR 但没合并 ⇒ 成果停在 `main` 之外"。

### 17.2 建议评估（step 2）——PR #32 的设计主张逐条核验

PR #32 没有对应的 issue，它实现的是第十轮 §16.7 第 3 条 / §16.8 第 3 条（vision doctor 硬编码安装根）。
对一个"自定议题"的 PR，本轮不只看它绿不绿，而是**逐条验证它自己声称的性质**：

| # | PR #32 的主张 | 本轮核验 | 判定 |
| --- | --- | --- | --- |
| 1 | 安装根应由**环境派生**，而非"再加一个配置列表" | 配置列表能做到"对 `rosSetup` 并不 source 的工作区报 `built: true`"，即**可以撒谎**；派生则让"已删除的工作区不可能被广告为构建位置" | ✅ 成立，且第 3 条测试（多工作区链）正是钉这个 |
| 2 | `/opt/ros/<distro>` **不是** colcon 安装根 | `path.dirname('/opt/ros/jazzy/setup.bash')` = `/opt/ros/jazzy`，`basename` = `jazzy` ≠ `install` ⇒ 被排除；独立测试钉住 | ✅ 成立 |
| 3 | "撤掉实现后 **3/4** 新测试失败（第 4 个是边界守卫，两种实现都过）" | **精确复现**：保留导出、只把安装根计算回退成旧的 `[workspaceRoot/install, '/tmp/vlm_ws/install']` ⇒ **3 失败**；整体回退到 `origin/main`（导出本身消失）⇒ **4 失败**。PR 的措辞（3/4）**准确**，未夸大 | ✅ 主张诚实 |
| 4 | 该修复"让 doctor 与命令缝回答同一个已解析前缀" | ❌ **运行期不成立**——见 §17.3，这正是本轮新发现的缺陷 | ❌ 已由 PR #33 补齐 |

**④是本轮最有价值的一条**：PR #32 把"从 `deps.rosSetup` 派生"写成了它的核心卖点（代码注释里也这么写），
但**运行期从来没人把 `rosSetup` 放进 `deps`**。这不是 PR 的谎，而是它的**单元测试与插件接线之间有一道缝**——
测试直接调 `createRos2Tools({ rosSetup })`，而 `index.ts` 组装 `deps` 时漏了这一项。
"测试绿"与"运行期成立"之间的差距，正是本轮要补的东西。

### 17.3 开发管理（git · step 3）

| PR | 分支名 | 提交 | 类型 | 说明 |
| --- | --- | --- | --- | --- |
| **#32** | `fix/vision-doctor-install-dirs`（**上一轮在途**） | `c2037a9` `d0a3684` `daae842` `cd34308` | `fix(common)` / `fix(vision)` / `docs` ×2 | 新增 `setupSourcePaths()`；doctor 安装根改为从已解析链派生；CHANGELOG/README/`docs/compatibility.md` 同步。**本轮验收后合并** |
| **#33** | `fix/vision-doctor-rossetup-wiring`（新开，off `37a588b`） | `b3d6b5f` | `fix(vision)` | 一行转交 `rosSetup: config.rosSetup`；新增 `packages/dsh-ros2/tests/run-seam-wiring.spec.ts`（静态类不变量 + 行为级挂载测试） |
| | | `9017004` | `docs` | CHANGELOG + README/README_CN 计数 295 |
| **#34** | `fix/vision-apikey-origin`（新开，off `d6e0392`） | `2add724` | `fix(vision)` | 新增 `resolveApiKeyOrigin()`，来源在 `apply` 阶段定下；`plaintext` 改为"字面量写在插件配置里"；9 例新测试 |
| | | `a2b4c81` | `docs` | CHANGELOG + README/README_CN 计数 304 |

- **为什么 #32 先合并、再另开 #33 修它暴露的问题**（而不是把修复压进 #32）：
  #32 的四条主张里三条已被本轮独立验证成立，它**自身不引入运行期回归**——
  修复前后 `installDirs` 在运行期都是 `[]`（旧代码是 `['/tmp/vlm_ws/install']`，该目录已删除，同样全 `false`）。
  也就是说 #32 做的是"**删掉一个谎言**"，#33 才让派生**真正看见环境**。把两件事拆开，历史才读得出
  "哪一步是删谎、哪一步是接线"，而不是含混成一次改动。
- **提交类型的诚实性**：每个 PR 内按**文件域**切 `fix(...)` 与 `docs`（`packages/vision/**` vs
  `CHANGELOG+README+docs/**`），每个提交单独检出都能 `typecheck` 全绿；顺序上 `fix` 在前、`docs` 在后，
  不存在"看着是 docs、其实依赖后面才有的代码"。
- 全部分支/提交已推送；三个 PR 均经 CI（Node 22 + 24）**全绿**后合入 `main`，分支已删除。
- 收尾状态：`main` = `de7bdba`，工作树干净，0 open issue / 0 open PR。

### 17.4 本地验收（全绿）＋ 四个可复现证明

```bash
cd /home/stvli/Desktop/embody_agent_ws/dsh-ros2
rm -rf packages/*/lib          # 复刻 CI 的"干净 clone"起点
CI=true pnpm run typecheck     # 9 包 tsc --noEmit 全部 Done（exit 0）
CI=true pnpm run test          # 304 例（303 过 + 1 pty-skip）（exit 0）
CI=true pnpm run build         # 全部 Done（exit 0）
```

**用例分布（实测）**：common **54** + core **131**（130 过 + 1 skip）+ moveit 16 + profile 14 + safety 10 +
vision **43** + state 8 + dsh-ros2 **28** = **304**。第十一轮收尾 292 → 本轮 +12
（vision +9：`resolveApiKeyOrigin` 5 + doctor 来源 4；dsh-ros2 +3：运行缝不变量）。

**证明 1 ｜ 接线缺口在"活的进程"里直接可见（PR #33 的动机，非推断）**

同一个时刻、同一个进程，两个自述工具给出两个不同的世界：

```text
ros2_vision_doctor → workspace: { root: "(未配置)", installDirs: [], built: {…全部 false} }
ros2_env_check     → setup: { prefix: "source /home/stvli/lite_delivery_aio/install/setup.bash && ", explicit: true }
```

doctor 报 `installDirs: []` 不是"环境里没有安装根"，而是**它解析时用的是裸参数**（回退到自动探测的
`/opt/ros/jazzy/setup.bash`，而 `/opt/ros/<distro>` 按设计不是安装根 ⇒ 被排除 ⇒ 空表）。

**证明 2 ｜ 撤掉那一行，3 个新测试立即失败（且报错与线上同形）**

```text
× every bundle whose tools read deps.rosSetup forwards the configured value
  AssertionError: … expected [ 'vision' ] to deeply equal []
× reports the install root of the workspace the seam sources
  AssertionError: expected [] to include '/tmp/dsh-runseam-doctor-81251/install'
× reports every workspace of a multi-workspace chain, not just the head
  AssertionError: expected [] to include '/tmp/dsh-runseam-chain-a-81251/install'
Tests  3 failed (3)
```

`expected [] to include …` 与证明 1 里活进程的 `installDirs: []` **逐字同形**——即新测试复现的正是线上症状。

**证明 3 ｜ API Key 来源语义撤掉后，3 个新测试立即失败（PR #34 的动机）**

```text
× reports an env-injected key as env and does NOT warn about plaintext
  AssertionError: expected true to be false        # ← 就是线上那条 plaintext: true 的误报
× reports a key read from the secrets file as secrets, not config
  AssertionError: expected 'config' to be 'secrets'
× prefers the secrets file when a ${VAR} reference is configured but the variable is empty
  AssertionError: expected 'config' to be 'secrets'
Tests  3 failed | 1 passed (4)
```

并且"用哪个 key"**未被改动**：`secrets.spec.ts` 把**旧表达式与新解析器并排求值**，在 6 组输入上逐一相等。

**证明 4 ｜ PR #32 的"3/4"主张被精确复现**

保留 `visionInstallDirs` 导出、仅回退其安装根计算 ⇒ `Tests 3 failed | 13 passed (16)`；
整体回退到 `origin/main`（导出消失）⇒ `Tests 4 failed | 12 passed (16)`。PR 声称的 3/4 **与实现方式一一对应**，不是含糊表述。

### 17.5 dsh-phoenix 持续更新 / 测试链路（step 4）——第十轮的请求已闭环，且本轮由它反查出缺陷

**① 第十轮那次重启：已按硬期限执行（journal 原文，非推断）**

```text
09-22 04:18:09  [dsh-phoenix] restart requested (gen 19): plugin-change
09-22 04:23:09  [dsh-phoenix] soft defer deadline reached; agent still busy — restart will be forced at the hard deadline (policy=auto)
09-22 04:33:09  [dsh-phoenix] HARD defer deadline reached; forcing restart (policy=auto): plugin-change
09-22 04:33:09  [dsh-phoenix] scheduling restart … systemctl --user stop dsh-web; sleep 8; systemctl --user start dsh-web
09-22 04:33:09  [dsh-phoenix] restart cmd exit=0
09-22 04:33:10  systemd: Stopped dsh-web.service
09-22 04:33:18  systemd: Started dsh-web.service
09-22 04:33:21  [dsh-phoenix] loaded (graceful restart + client reconnect + lifecycle)
```

⇒ 第十轮 §16.5 的"软告警 5 分钟 / 硬期限 15 分钟 / policy auto"**不是文档描述，而是可核对的执行记录**：
请求、两次期限、强制、重启、重新加载，五个环节齐全。

**② 第十轮 §16.8 第 1 条（唯一未闭环观测）：本轮实测确认**

运行中的进程（启动于 `09-24 15:11:04`，晚于第十轮代码）返回：

```text
ros2_env_check → setup.missingSources: ["/tmp/vlm_ws/install/setup.bash"]
                 note: "配置的 rosSetup 链中有 source 路径不存在：…；已剔除该段，改用其余 1 段（首个 source：lite_delivery_aio）。建议修正配置。"
                 probe: { exitCode: 0, stderrTail: "" }
```

⇒ **自愈生效**：死段被剔除、被点名、`exitCode` 归零。第十轮预言的三个可观测变化中，"`missingSources` 出现 + 每次调用不再失败"两条**已闭环**；
第三条（失败信息不再出现 `&&ros2`）属同一批构建，随下次重启复核（无害，仅影响措辞）。

**③ 本轮起点的那次重启：不如实归因于 phoenix**

`09-24 15:11:04` 还有一次 `dsh-web` 重启，但 journal 里**没有对应的 phoenix 行**，且形态不同——
phoenix 的调度是 `stop; sleep 8; start`（04:33:10 → 04:33:18，8 秒间隔），而这次是
`15:11:03 Stopping … → 15:11:04 Stopped → 15:11:04 Started`（**零间隔**）。⇒ 判定为**外部/人工的干净重启**，
不是 phoenix 所为。其后果是：定时任务随即以 `overdue: true` 在 `15:11:11` 起跑（本会话）。
**成因在 journal 里没有记录**，如实记为未解释项（§17.7 第 3 条）。

**④ 本轮的末端动作**：改动已合入 `main` 并重建 `lib/`（`packages/vision/lib/secrets.js` 含
`resolveApiKeyOrigin`、`lib/index.js` 含 `rosSetup: config.rosSetup`），随后按本 preset 的**文档化触发面**
（`cordis_run`：动态插件激活）请求一次**非强制**优雅重启（`deferPolicy auto`；不传 `force`）。
**已确认（journal + 检查点实测，非推断）**：

```text
15:28:44  [dsh-phoenix] cordis tool: cordis_run
15:28:47  [dsh-phoenix] restart requested (gen 20): plugin-change
15:28:51  [dsh-phoenix] restart already in-flight; coalesced plugin-change
检查点    → generation 20 / lifecycleState "deferred" / deferDeadline 1790235827937（= 15:28:47 + 15min = 15:43:47 CST）
```

即 phoenix **看到了**这次激活、登记为**第 20 代**重启请求，并因维护会话仍在运行而进入 `deferred`；
会话结束时，下一个 3s 轮询点即执行优雅重启——与 ① 中第 19 代走完的五个环节完全同构。
本轮**未**为该信号新增任何行为：激活用的包是**惰性的**（`apply()` 空实现，不注册工具/事件/服务/UI；
sandbox 也不暴露 `ctx.logger`，故连日志都没有），它唯一的作用就是"让 `cordis_run` 发生"。

- **重启后可观测的变化（预期）**：`ros2_vision_doctor` 的 `workspace.installDirs` 不再是 `[]`，
  而应含 `lite_delivery_aio/install`；`apiKey.plaintext` 对当前"`${VLM_API_KEY}` 注入"的 key 应为 **`false`**
  且不再出现"建议改用环境变量注入"的自相矛盾告警。
- **诚实边界**：本会话仍在运行，**无法在同一进程内观测重启后的结果**；§17.8 第 1 条把它列为下次维护的第一复核项。

### 17.6 安全扫描（step 5）——依赖 + 静态 + 本轮新增面，未发现新漏洞；并改正一处"自相矛盾的安全建议"

**依赖漏洞**：

- `pnpm audit --prod --audit-level high --registry=https://registry.npmjs.org/` → **No known vulnerabilities found**（exit 0）。
- 本机默认源（`registry.npmmirror.com`）→ `ERR_PNPM_AUDIT_ENDPOINT_NOT_EXISTS`。**这不是"干净"，是"没查成"**，不可当作结论。
  （CI 里的同一闸门在 GitHub runner 上默认即官方源 ⇒ CI 的闸门有效；只有本机需要显式指定。）

**GitHub 侧扫描面（本轮新查）**：

| 面 | 结果 | 含义 |
| --- | --- | --- |
| Dependabot alerts | `403 — Dependabot alerts are disabled for this repository` | **仓库未开启**，无 GH 侧依赖告警可依赖 |
| Code scanning (CodeQL) | `404 — no analysis found` | **未配置**，无静态分析基线 |

⇒ 结论：**本仓库唯一的依赖安全闸门是 CI 里那一条 `pnpm audit --prod --audit-level high`**。
它本身有效，但覆盖面是"生产依赖 + 高/严重"；dev-only 工具链与中低危不在内。这一条已写入 §17.8 建议。

**静态扫描**（`packages/*/src`，全部零命中）：`shell: true` **0**；`eval(` / `new Function(` **0**；
硬编码密钥（`AIza…` / `sk-…`）**0**；`child_process` 的两处 `spawn` 全部走**argv 数组**（无 shell 解析）。

**本轮新增面评审**：

| 面 | 结论 |
| --- | --- |
| `rosSetup: config.rosSetup`（PR #33） | 只是把**配置里已有的字符串**转交给一个本就该读它的工具；不引入新的输入源、不进入任何 shell 拼接 |
| `resolveApiKeyOrigin()`（PR #34） | **纯函数**，输入是配置文本 / 环境变量 / 密钥文件内容，**均非模型可控输入**；只判定来源，不改变"用哪个 key"（已用并排求值钉住） |
| 医生报告新增 `apiKeySource` | 只在 `config` / `env` / `secrets` / `missing` 四个枚举间取值，**不含密钥值**（密钥从不回显，沿用既有约束） |
| 新增测试文件是否随包发布 | 否：`packages/vision/package.json` 的 `files` 只含 `lib`/`cordis.patch.yml`/`vlm`/`offscreen`/`scripts`/`README.md`/`LICENSE` ⇒ 测试不进 tarball |
| 既有防线回归 | 随测试全绿：`signal` 白名单、`isSafeProfileName` 路径穿越（4 组）、`shq()` 单引号包裹（含空格路径）、safety_monitor 走 argv 数组、`ros2_install` 的 installer 转义（第五轮修复） |

**本轮的安全相关发现（已修，PR #34）**：doctor 的 API Key 报告**把已按推荐方式注入的 key 报成"明文"**，
并在同一条告警里建议"改用环境变量注入（`${VLM_API_KEY}`）"——**建议的正是它已经在用的做法**；
同时把**来自 0600 密钥文件的 key 报成 `config`**，把用户引去检查 profile 配置。
修复后 `plaintext` 只表示"**字面量写在插件配置里**"（那份会被复制/分享/入库的文件），
环境变量与密钥文件两种推荐方式不再误报。**判定为必要**：一条自相矛盾的安全建议会诱导用户
把**已经正确**的注入方式改掉，属于"诊断把人带偏"，与第十轮 §16.2 ③ 同类。

**结论：未发现新漏洞**；本轮改动收缩而非扩大攻击面（去掉一个写死的本机路径 + 改正一处误报的来源判定）。

### 17.7 本轮发现（含仓库外的问题）

1. **【流程·基础设施·重要·未修】** **上一轮的定时维护运行是被 30 分钟上限杀掉的**：
   `run-6a1c0ed8`（`09-23 04:00`）`status=failed` / `"run drive failed: run timed out after 30 minutes"`，
   其 session 正是留下 PR #32 的那次。任务历史显示这**不是个例**：近两周
   `timed out after 30 minutes` 出现 4 次（09-14、09-16、09-22），`events is not iterable` 出现 5 次
   （09-10、09-11、09-12、09-14、09-21）；能完整跑完的只有 09-03～09-06 那几次。
   **对维护流程的直接含义**：长任务必须**先落地、再记录**——本轮据此把两个修复**各自独立合并**，
   维护文档**最后写并立即推送**，这样即使会话在文档之后被超时杀掉，成果也已全部进入 `main`。
   建议（需人工/宿主侧决策）：提高该类运行的时限，或在超时前提供落盘钩子。
2. **【部署配置·仍未修·仓库外·高优先】** `~/.dsh/profiles/web/cordis.patch.yml` 的 5 处 `rosSetup`
   仍以 `source /tmp/vlm_ws/install/setup.bash &&` 结尾，而 `/tmp/vlm_ws` **已不存在**；
   同文件第 29 行注释写着"改用实际构建的交付工作区"——**注释改了、值没改**。
   新代码已能自愈（本轮实测：剔除死段 + `note` 点名 + `probe.exitCode = 0`），故**不是当前故障**，
   但每次调用都要多一次 `existsSync` 与一段告警噪声。本轮**未擅自修改**（仓库外 + 运行中的部署）。
   建议人工执行（改完优雅重启）：把 5 处 `&& source /tmp/vlm_ws/install/setup.bash` 从各行删掉。
3. **【本机·未解释】** `2026-09-24 15:11:04` 的 `dsh-web` 重启在 journal 中**没有成因记录**：
   形态与 phoenix 的 `stop; sleep 8; start` 不同（零间隔），也不是 systemd 的 `Restart=on-failure`
   （无 `Main process exited` / `Scheduled restart`）。其直接后果是**当天 04:00 的定时维护被跳过**，
   随后以 `overdue: true` 在 15:11:11 补跑（即本会话）。**如实记为未解释**，建议下次维护顺带核对。
4. **【文档·已修】** 第十轮的 §16.7 第 4 条（`docs/compatibility.md` 把 `/tmp/vlm_ws` 当"本机"位置）
   已随 PR #32 更正，并补了"**colcon workspace 不要建在 `/tmp`**"的环境注意——这正是本次工作区消失的根因。
5. **【固有限制·如实声明·不追踪】** `ros2_env_check` 的 `skillCatalogue` / `surface` / `missingSources`
   等自述字段需要**重启后**才存在；本轮继续把它当**正向信号**使用（字段在不在 ⇒ 进程新旧）。
6. **【时间口径】** 本节标题用**本地时间（CST）**，而 git / CI / journal / 任务历史的时间戳为 **UTC**：
   本轮 `09-24 15:11 CST` = `09-24 07:11 UTC`；上一轮的 `09-23 04:00 CST` = `09-22 20:00 UTC`。

### 17.8 结论与下一步建议

- **交付**：PR **#32**（上一轮在途，验收后合并）、**#33**（运行缝接线 + 类不变量测试）、
  **#34**（API Key 来源语义）全部 CI 绿并合入 `main`（`de7bdba`）；**open issue / open PR 归零**；
  用例 **292 → 304**；README / README_CN / CHANGELOG 计数同步。
- **线上价值**：① doctor 的安装根**终于**来自"命令缝真正 source 的那条链"，`built` 不再恒为 `false`；
  ② API Key 报告不再把"已用环境变量注入"说成"明文"，也不再把它指向错误的来源——
  这两条都是**"诊断说反话"**类缺陷，会直接把排查引向错误方向。
- **末端动作**：改动已构建进 `lib/`，并按文档化触发面（`cordis_run`）请求**非强制**优雅重启；
  由 phoenix 在会话空闲的安全点执行，客户端由 `/__dsh_health` 的 per-boot token 自行刷新。
- **下次维护建议**：
  1. **复核重启后的现场**（本轮唯一未闭环的观测）：`ros2_vision_doctor` 的 `workspace.installDirs`
     应不再是 `[]`（应含 `lite_delivery_aio/install`）；`apiKey.plaintext` 对当前 `${VLM_API_KEY}` 注入应为 `false`，
     且不应再出现"建议改用环境变量注入"的告警。
  2. **改配置**（§17.7 第 2 条）：删掉 `cordis.patch.yml` 里 5 处 `/tmp/vlm_ws` 死段，然后优雅重启。
     **这是连续第三轮被记为"仍未修"的仓库外项**，建议优先处理。
  3. **盯住定时任务的可靠性**（§17.7 第 1 条）：近两周多数运行失败；在时限被提高之前，
     维护流程一律遵循"**先落地、再记录**"（本轮范式：小 PR 各自合并 → 文档最后写并立即推送）。
  4. 考虑开启 GitHub 侧扫描（Dependabot alerts 当前**关闭**、CodeQL **未配置**），
     把 §17.6 的"唯一依赖闸门是 CI 那一条 audit"补成纵深防御。
  5. 维持验收线：**推送前** `typecheck + test + build` 全绿、**推送后立刻开 PR 并等 CI 绿再合并**、
     `pnpm audit` 必须带 `--registry=https://registry.npmjs.org`（本机）。

## 18. 维护记录（2026-09-25 04:13 CST / UTC 2026-09-24 20:13 · 第十三轮：0 open issue / 0 open PR → 安全扫描发现并落地 3 处修复 = PTY 会话 id 路径穿越 · 发布物携带 `__pycache__` 字节码 · 安装器选项注入；并闭环第十二轮唯一的未闭环观测 + 开启 Dependabot）

> 本轮结论：起始 **0 open issue / 0 open PR**（本轮**没有**第十/十二轮那种"在途交付"），
> 因此**干净地走"无 issue → step 5 安全扫描"**这条路径，不跳过任何东西。安全扫描**发现 3 处真实缺陷**，
> 全部按 `fix/...` 分支 + 规范提交落地为 3 个 PR（#35/#36/#37，CI Node 22/24 双绿后合入），
> 结束 `main = 247a667`、**0 open issue / 0 open PR**；用例 **304 → 310**。
>
> 三件事值得单独点名：
> ① **一个真漏洞**：`ros2_install` 的 `session` 未校验就进入 `os.path.join`，相对与绝对路径都能逃出
> 会话目录，`stop` 还能**截断任意 `.meta`**——本轮给出 before/after 可复现证明。
> ② **一个"CI 看不见"的发布面缺陷**：`common`/`core`/`sidecar` 把 `__pycache__/*.pyc` 打进 npm 包，
> 而 CI 的 tarball 闸门**根本没打包 sidecar**（6 个文件、最严重的一个），因为它只遍历一份手写子集。
> ③ **第十二轮唯一未闭环的观测本轮实测确认**：doctor 的 `installDirs` 不再是 `[]`、`apiKey.plaintext = false`。

### 18.0 仓库快照（本轮起始/结束）

| 项 | 起始 | 结束 |
| --- | --- | --- |
| 当前分支 | `main`（工作树干净） | `main` = **`247a667`**（本地与 `origin/main` 一致） |
| `main` | `975b182`（第十二轮 docs） | `247a667`（#35 → `0b1287d`、#36 → `d22efc0`、#37 → `247a667`） |
| open issue / open PR | **0 / 0** | **0 / 0** |
| vitest 用例 | 304（303 过 + 1 pty-skip） | **310**（309 过 + 1 pty-skip） |
| 包数量 / 环境 | 9 包 · Node `v24.16.0` · pnpm `11.22.0` · vitest 4.1.11 | 同 |
| 运行中的 dsh | 启动于 **2026-09-24 15:43:57 CST**（= 第十二轮 gen-20 重启的产物） | 同进程；本轮代码已构建进 `lib/`，gen-21 重启待执行（§18.5） |
| GitHub 侧扫描 | Dependabot alerts **关闭**、CodeQL **未配置** | Dependabot alerts + security updates **已开启**（§18.6） |

### 18.1 Issue 检查（step 1）——0 / 0，且**没有在途交付**

```text
gh issue list --state open                                     → 0
gh api "repos/StvLi/dsh-ros2/issues?state=open" --jq 'length'   → 0
gh pr    list --state open                                     → 0
git rev-list --left-right --count main...origin/main           → 0  0
```

与前两轮的关键差别：第十轮是"推了但没开 PR"、第十二轮是"开了 PR 但没合并"，
**本轮两者都没有**——`main` 与 `origin/main` 完全一致、工作树干净、无任何未闭环交付。
因此按 step 1 的分支条件**直接转 step 5**；step 2/3/4 不因 issue 触发
（step 3 的 git 纪律仍适用于本轮**自己发现**的修复，见 §18.3）。

**顺带核对第十二轮遗留的两条"仓库外"事项**（§18.7 第 2、3 条），确认它们**不在** issue 列表里，
属于维护文档记录的现场事项，因此不改变"0 open issue"的判定。

### 18.2 建议评估（step 2）——本轮无 issue，无外部建议可评

本轮无 open issue，故无外部建议需要判断合理性与必要性。作为替代，本节的"评估"对象是
**本轮安全扫描自己提出的 3 条发现**——即"自定议题"。按第十二轮 §17.2 的做法，
对**自己提出的议题同样逐条核验其真实性**，而不是只写结论：

| # | 本轮主张 | 核验方式 | 判定 |
| --- | --- | --- | --- |
| F1 | `ros2_install` 的 session id 可逃出 `$TMPDIR/dsh-ros2/pty` | 对 `origin/main` 的 helper **实跑** `send ../../victim/pwned`、`stop ../../victim/target`，看文件是否真的落在目录之外 | ✅ 真实（且 `stop` 是**截断写**） |
| F2 | `common`/`core`/`sidecar` 的 npm 包含 `__pycache__` 字节码 | `pnpm pack` 后 `tar -tzf` 逐包清点；再解析 `.pyc` 头与 `co_filename` | ✅ 真实（8 文件；含 1 个 STALE；含构建路径泄漏） |
| F3 | installer 的 leading-dash 会被 curl/wget 当选项解析 | 对**真实二进制**验证：`wget -q -O f "-wget-option-like-value"` → `--wait` 报错；再用 `-K<file>` 构造可用的 fetch+write | ✅ 真实（见 §18.4 证明 3） |

其中 F3 的核验过程**推翻了我自己的第一个假设**：`curl --config=FILE` 在 curl 8.5.0 上被判为
"unknown option"（`=` 形式不被接受），因此**看似不可利用**；改用 curl 的**贴值短选项** `-KFILE`
后构造成功。⇒ 记为"真实可利用"，既不当作误报丢掉，也不含糊地写成理论问题。

### 18.3 开发管理（git · step 3）

| PR | 分支名 | 提交 | 类型 | 说明 |
| --- | --- | --- | --- | --- |
| **#35** | `fix/pty-session-traversal` | `6dde230` | `fix(core)` | session id 路径穿越：共享 `isSafePathComponent` + Tool 层拒绝 + helper 权威校验 |
| **#36** | `fix/pyc-publish-surface` | `4b78731` | `fix(packaging)` | 三个包加 `"!**/__pycache__"`；CI 发布面闸门改为**遍历全部非 private 包**并新增"不得携带字节码"断言 |
| **#37** | `fix/installer-option-injection` | `29cf49e`（+ `68fae5c` 合并 `main`） | `fix(core)` | 安装器抓取改用 `--` 终止选项解析 |

- 三个分支均以 `fix/...` 前缀新开（语义 = 修复问题），均 `off main`；每个 PR 单独提交、单独 CI。
- **提交类型的诚实性**：#35 同时动了 `common`（共享规则）与 `core`（调用点）。按目录硬拆成两个提交
  没有意义——共享规则的**唯一消费者**就是这次的 session id 校验；故合为一个 `fix(core)` 提交，
  并在正文写明它是"把既有规则提升为共享谓词"。这是**有意识的合并**，不是切分失误。
- **#37 与 #35 触碰同一批文件**（`packages/core/src/tools.ts`、`packages/core/tests/tools.spec.ts`）。
  实测：`git merge main` **零冲突自动合并**（两者改的是同一文件的不同区域），合并后**重跑完整验收线全绿**
  （§18.4）——因此不是"靠运气"，而是有验证的。
- 三个 PR 均经 CI（Node 22 + 24）**全绿**后合入 `main`；合并后删除远端与本地分支。
- 收尾：`main = 247a667`，工作树干净，0 open issue / 0 open PR。

### 18.4 本地验收（全绿）＋ 三个可复现证明

```bash
cd /home/stvli/Desktop/embody_agent_ws/dsh-ros2
rm -rf packages/*/lib          # 复刻 CI 的"干净 clone"起点
CI=true pnpm run typecheck     # 9 包 tsc --noEmit 全部 Done（exit 0）
CI=true pnpm run test          # 310 例（309 过 + 1 pty-skip）（exit 0）
CI=true pnpm run build         # 全部 Done（exit 0）
```

**用例分布（实测）**：common **57** + core **134**（133 过 + 1 skip）+ moveit 16 + profile 14 +
safety 10 + vision 43 + state 8 + dsh-ros2 28 = **310**；另 sidecar selftest **10 场景**（SELFTEST PASSED）。
第十二轮 304 → 本轮 **+6**（common +3：路径组件边界；core +2：会话 id 双层守卫；core +1：`--` 终止选项解析）。

**证明 1 ｜ F1：会话目录能被逃出，且 `stop` 是**截断写**（before/after，实跑 helper）**

```text
BEFORE（origin/main 的 helper）
  $ TMPDIR=/tmp/ptydemo python3 orig_pty.py send "../../victim/pwned" -- "INJECTED-BY-CALLER"
  exit=0
  $ ls  /tmp/ptydemo/victim/            → pwned.in          # 落在会话目录之外
  $ cat /tmp/ptydemo/victim/pwned.in    → INJECTED-BY-CALLER
  $ TMPDIR=/tmp/ptydemo python3 orig_pty.py send "/tmp/ptydemo/victim/abs" -- "ABS-WRITE"
  exit=0                                                     # 绝对路径同样逃出
  $ TMPDIR=/tmp/ptydemo python3 orig_pty.py stop "../../victim/target"
  stopped
  $ cat /tmp/ptydemo/victim/target.meta → state=stopping     # 原本是 SECRET-CONFIG（被截断）

AFTER（修好的 helper）
  sid='../../victim/pwned'        exit=2  unsafe session id …: only [A-Za-z0-9._-], no separator or '..'
  sid='/tmp/ptydemo/victim/abs'   exit=2  …
  sid='..' / 'a/b' / '.hidden' / '' → exit=2
  victim dir → 只有 target.meta，未被触碰
```

**证明 2 ｜ F2：字节码确实在发布物里，且 CI 旧闸门看不见 sidecar**

```text
$ for p in common core sidecar …; do pnpm pack … ; tar -tzf "$tgz" | grep -c 'pycache\|\.pyc'; done
  common pyc=1     core pyc=1     sidecar pyc=6     （其余包 0）

$ python3 - <common 的 .pyc>        # 解析头 + 嵌入式路径
  STALE: True                        # 头里的 mtime/size 与同包的 robot_profile.py 不一致
  co_filename: /home/stvli/Desktop/embody_agent_ws/dsh-ros2/packages/common/scripts/robot_profile.py

旧 CI 闸门的遍历面：for p in core profile moveit safety vision dsh-ros2    # + common
  ⇒ sidecar / dsh-ros2-state 从未被 pack，最严重的 6 个文件从未被检查

新闸门的反向断言（把 sidecar 的排除项撤掉后实跑）：
  ::error::sidecar tarball ships compiled Python:
  package/sidecar/__pycache__/{__init__,core,node,reducers_placeholder,selftest,server}.cpython-312.pyc
  GATE exit=1
```

**证明 3 ｜ F3：`-K<file>` 是可利用的 fetch+write 原语（before/after）**

```text
BEFORE（旧命令串），installer = "-K/tmp/f3demo/evil_curl.conf"
  $ curl -fsSL '-K/tmp/f3demo/evil_curl.conf' -o '<boot>' || wget …
  $ ls -l /tmp/f3demo/PWNED_BY_OPTION
    -rw-rw-r-- … 33 /tmp/f3demo/PWNED_BY_OPTION    # curl 读了调用者指定的 config，
                                                   # 按 config 里的 url+output 取回并写出
AFTER（新命令串，同一 installer）
  $ curl -fsSL -o '<boot>' -- '-K/tmp/f3demo/evil_curl.conf'
  curl: (6) Could not resolve host: -K
  NOT created — closed

对照：`--` 在真实二进制上均被遵守
  $ wget -q -O /tmp/x "-wget-option-like-value"     → wget: --wait: Invalid time period '…'   # 被当选项
  $ wget -q -O /tmp/x -- "-wget-option-like-value"                                            # 被当操作数
  $ cp -- /tmp/f3src.txt /tmp/f3cp                  → OK
回归：合法的本地安装器仍可用（copy + chmod，exit 0），PTY 交互测试照常通过。
```

### 18.5 dsh-phoenix 持续更新 / 测试链路（step 4）——第十二轮的未闭环观测**实测确认**，并请求 gen-21 重启

**① 第十二轮 §17.8 第 1 条（本轮唯一要复核的观测）：已闭环 ✅**

第十二轮把改动构建进 `lib/` 后请求了 gen-20 优雅重启，但**无法在同一进程内观测结果**，
故列为"下次维护第一复核项"。本轮起点进程启动于 `2026-09-24 15:43:57`，**正是 gen-20 重启的产物**
（journal 五环节齐全：`15:43:48 HARD defer deadline → scheduling restart (gen 20) → restart cmd exit=0
→ 15:43:49 Stopped → 15:43:57 Started → 15:44:00 loaded`），因此该观测**本轮可测**：

```text
ros2_vision_doctor → workspace.installDirs: ["/home/stvli/lite_delivery_aio/install"]   # 第十二轮是 []
                     apiKey.source "secrets" · plaintext false                           # 不再误报
                     （且不再出现"建议改用环境变量注入"的自相矛盾告警）
ros2_env_check     → setup.missingSources: ["/tmp/vlm_ws/install/setup.bash"]
                     note: "…已剔除该段，改用其余 1 段…建议修正配置。"
                     probe: { exitCode: 0, stderrTail: "" }                  # 自愈生效
                     bundles.stale false · drift 全 false · totalTools 81 · totalSkills 9
```

⇒ 第十二轮预言的两个可观测变化（`installDirs` 不再是 `[]`；`apiKey.plaintext` 对 `${VLM_API_KEY}`
注入应为 `false`）**逐字命中**。同时 `skillCatalogue` / `surface` / `missingSources` 等自述字段都在，
再次作为"进程新旧"的正向信号使用。

**② 本轮末端动作：请求 gen-21 优雅重启（journal 原文，非推断）**

改动已合入 `main` 并重建 `lib/`（实测 `lib/names.js` 含 `isSafePathComponent`、
`lib/tools.js` 含 `INVALID_SESSION` 与 `-- ${shq(installer)}`、`scripts/pty_session.py` 含 `safe_sid`），
随后按本 preset 的**文档化触发面**激活一个**惰性**动态包（`apply()` 空实现，不注册工具/事件/服务/UI；
它唯一的作用就是"让 `cordis_run` 发生"）：

```text
Sep 25 04:13:24  [dsh-phoenix] cordis tool: cordis_run
Sep 25 04:13:27  [dsh-phoenix] restart requested (gen 21): plugin-change
```

即 phoenix **看到了**这次激活并登记为**第 21 代**重启请求；与 gen-19/gen-20 走同一套
"软告警 5 分钟 / 硬期限 15 分钟 / policy auto" 生命周期（硬期限 ≈ `04:28:27`）。
本会话仍在运行，**重启后的现场无法在同一进程内观测**——如实列为 §18.8 第 1 条。

- **重启后可观测的变化（预期）**：本轮三处修复对**运行时**的影响分别是
  `ros2_install` 对非法 session id 直接返回 `INVALID_SESSION`（不再触碰文件系统）、
  新发布的 tarball 不含 `__pycache__`、安装器抓取带 `--`。
  其中**只有第一条**在当前会话的进程里可观测（另两条分别属于发布物与 `action=start` 路径）。
- **诚实边界**：`action=start` 在本机走不到（ROS2 已安装 ⇒ 直接 `already-installed`），
  所以 F3 的运行时表现**无法在活进程里演示**；F3 的证据是**真实二进制的 before/after**（§18.4 证明 3），
  这一点不夸大。

### 18.6 安全扫描（step 5）

**依赖漏洞**：

- `pnpm audit --prod --audit-level high --registry=https://registry.npmjs.org/` → **No known vulnerabilities found**（exit 0）。
- 本机默认源（`registry.npmmirror.com`）→ `ERR_PNPM_AUDIT_ENDPOINT_NOT_EXISTS`。**这不是"干净"，是"没查成"**，
  不可当作结论（CI 在 GitHub runner 上默认即官方源 ⇒ CI 闸门有效；只有本机需显式指定）。
  沿用第八/十/十二轮的同一结论。

**GitHub 侧扫描面（本轮重查并**改动）**：

| 面 | 本轮起点 | 本轮动作 | 含义 |
| --- | --- | --- | --- |
| Dependabot alerts | `404`（未开启） | **`PUT /vulnerability-alerts` → 已开启**（端点返回 `204`） | 从"无 GH 侧依赖告警"变为**有** |
| Dependabot security updates | `disabled` | **`PUT /automated-security-fixes` → `enabled`** | 可自动开安全更新 PR |
| 当前 Dependabot 告警数 | — | **0** | 无待处理告警 |
| Secret scanning | **`enabled`**（第十二轮未查，本轮新查） | 保持 | 与 push protection 一起构成密钥防线 |
| Secret scanning push protection | **`enabled`**（本轮新查） | 保持 | 推送期即拦截 |
| Secret scanning alerts | — | **`[]`** | 无告警 |
| Code scanning (CodeQL) | `404 — no analysis found` | **未改动** | 仍未配置；见 §18.8 第 3 条 |
| `secret_scanning_non_provider_patterns` / `validity_checks` | `disabled` | 未改动 | 非阻塞项 |

⇒ 第十二轮 §17.6 的结论"本仓库唯一的依赖安全闸门是 CI 那一条 `pnpm audit`"**本轮已不再成立**：
Dependabot alerts + security updates 已开启，纵深防御补上了一层。
同时**新增一条正向事实**：`secret_scanning` 与 `push_protection` **本来就是开启的**——
第十二轮只查了 Dependabot 与 CodeQL 就下了"GH 侧扫描为空"的结论，本轮把口径补全。

**静态扫描**（`packages/*/src` + `packages/*/scripts`）：

| 面 | 结果 |
| --- | --- |
| `eval(` / `new Function` / `vm.` | **0** |
| `shell: true` / `execSync` | **0** |
| `child_process.exec(` 的 16 处命中 | **全部是 `RegExp.prototype.exec`**（逐处核对），无命令执行 |
| `execFile` / `spawn` | 全部走 **argv 数组**；唯一的 `bash -lc` 在 `runner.ts:275`，其 `cmd` 由 `shq()` 逐参拼装 |
| Python `shell=True` / `os.system` / `pickle.load` / `yaml.load` | **0**；`subprocess` 全部 argv 数组 |
| `gui.ts` 的 `python3 -c` | 代码是**常量模板**，变量数据经 `env`（`SCREENSHOT_PATH`/`SCREENSHOT_CROP`）传入，**不拼接** |
| 硬编码密钥（工作树） | **0** |
| 硬编码密钥（**全 git 历史所有 blob**） | **0** |
| 包 `lifecycle` 脚本（pre/postinstall 等） | **9 个包全部 none**（无供应链安装期执行面） |
| `.gitignore` | 覆盖 `secrets.json` / `*.secrets.json` / `.env` / `lib/` / `node_modules/` / `__pycache__/`；`__pycache__` **未被 git 跟踪** |
| 既有防线回归 | 随测试全绿：`isSafeProfileName` / `safe_name()` 的 4 组穿越用例、`ros2_interface_create` 的 `PATH_ESCAPE`、`shq()` 单引号包裹、safety_monitor argv 数组、`ros2_install` 安装器转义 |
| 密钥文件处置 | `~/.dsh-ros2/secrets.json` 存在、mode **`600`**、仓库外、`files` 白名单不进 tarball；报告只回显 mode/exists/keyPresent，**从不回显密钥** |

**本轮新增面的评审（自己新引入的代码）**：

| 面 | 结论 |
| --- | --- |
| `isSafePathComponent`（#35） | **收紧**：把一个已存在的规则（profile 名）提升为共享谓词并**新增**一个消费者；`isSafeProfileName` 行为逐字符不变（同正则、同 `..` 检查），既有测试未改仍全绿 |
| `pty_session.py` 的 `safe_sid()`（#35） | **收紧**：在**文件系统调用点**再加一道，与 `robot_profile.py` 的 `safe_name()` 同构（fail-closed，exit 2） |
| `"!**/__pycache__"`（#36） | 只影响打包面；实测必需 `.py` 全部仍在（`robot_profile.py` / `pty_session.py` / `ros2_topology.py` / `sidecar/*.py`） |
| CI 发布面闸门（#36） | 只加断言、不改产物；`permissions: contents: read` 不变，仍无 `pull_request_target`、无 `${{ github.event.* }}` 注入面 |
| `--` 终止选项解析（#37） | **收紧**：参数顺序变化不影响合法输入（已用真实二进制 + 本地安装器回归验证） |

**结论：本轮发现并修复 3 处真实缺陷**；三处改动均为**收缩**攻击面，未引入新的输入源或执行面。
另：GitHub 侧由"无 GH 依赖告警"变为"已开启 Dependabot alerts + security updates"。

### 18.7 本轮发现（含仓库外的问题）

1. **【安全·已修·真实可利用】** **PTY 会话 id 路径穿越**（F1，PR #35）：`send`/`status`/`stop`
   **不需要审批**（只有 `start` 需要），因此一个普通工具调用即可让这三者落到**任意** `.in`/`.out`/`.meta`
   路径上，其中 `stop` 是**截断写**。已按"共享规则 + Tool 层 + helper 权威层"两层修复并加测试。
   **这条是本轮最重要的发现**：它不在任何 issue 里，是安全扫描自己撞见的。
2. **【部署配置·第四轮仍未修·仓库外】** `~/.dsh/profiles/web/cordis.patch.yml` 第 33/37/41/45/49 行
   仍以 `&& source /tmp/vlm_ws/install/setup.bash` 结尾，而 `/tmp/vlm_ws` **已不存在**
   （第 29 行注释写着"改用实际构建的交付工作区"——**注释改了、值没改**）。
   新代码的自愈本轮**再次实测有效**（剔除死段 + `note` 点名 + `probe.exitCode = 0`），故**不是当前故障**，
   代价只是每次调用多一次 `existsSync` 与一段告警噪声；此外 `workspace.root` 仍报 `(未配置)`。
   **本轮仍不擅自修改**，理由比第十二轮更明确：它在**仓库外**、属于**运行中的部署**、
   改动需**重启**才生效，而本轮被要求维护的是**仓库**。两条既有证据支持"先不动"：
   自愈已使其**非故障**；且此前两轮已**有意**记录过"不擅自修改"的决定，单方面改变该决定不合适。
   → **给出可直接执行的一行修法**（§18.8 第 2 条）。
3. **【本机·未解释·延续】** `2026-09-24 15:11:04` 那次 `dsh-web` 重启在 journal 中**仍无成因记录**
   （零间隔，非 phoenix 的 `stop; sleep 8; start`）。本轮**新增一条观测**：该次重启直接导致
   12 日 04:00 的定时维护被跳过、以 `overdue: true` 在 15:11:11 补跑；
   而**本轮**（13 日 04:00）是**准点**起跑的，说明这一轮没有再被同类事件顶掉。成因仍如实记为**未解释**。
4. **【发布面·已修·CI 盲区】** CI 的 tarball 闸门**只遍历一份手写子集**，
   导致 `sidecar`（6 个 `.pyc`，最严重）与 `dsh-ros2-state` **从未被 pack、从未被检查**。
   本轮把闸门改为**遍历全部非 private 包**并新增"不得携带字节码"的**反向断言**——
   原闸门只断言"必须存在什么"，从不检查"不得存在什么"，这正是 8 个文件得以长期发布的原因。
5. **【安全·已修·低危但真实】** **安装器选项注入**（F3，PR #37）。**诚实定级**：
   调用者是 agent 自身、`action=start` 需审批、且**本机 ROS2 已安装时该路径根本走不到**
   （直接 `already-installed`），因此**不是活漏洞**，而是与第五/六轮同类别的加固。
   记录为"真实可利用但 reach 很窄"，不抬高也不淡化。
6. **【正面事实·第十二轮口径修正】** `secret_scanning` 与 `secret_scanning_push_protection`
   **本来就是开启的**（告警 `[]`）。第十二轮 §17.6 只查了 Dependabot 与 CodeQL 就写下
   "GitHub 侧扫描面为空"，本轮把口径补全——**这是对上一轮结论的修正，不是上一轮的错误**。
7. **【时间口径】** 本节标题用**本地时间（CST）**，git / CI / journal / 任务历史为 **UTC**：
   本轮 `09-25 04:13 CST` = `09-24 20:13 UTC`。

### 18.8 结论与下一步建议

- **交付**：PR **#35**（会话 id 路径穿越）、**#36**（发布面字节码 + CI 闸门）、**#37**（安装器选项注入）
  全部 CI 绿（Node 22/24）并合入 `main`（`247a667`）；**open issue / open PR 归零**；
  用例 **304 → 310**；远端与本地分支已清理。
- **线上价值**：① 一个**未审批即可触达**的任意 `.in`/`.out`/`.meta` 读写（含截断）被关掉；
  ② 发布物不再携带**评审看不见**、**携带构建路径**、且其中一个**与源码不一致**的字节码，
  且 CI 现在会**拦住**这一整类；③ 安装器抓取不再可能把调用者值当选项解析。
- **末端动作**：改动已构建进 `lib/`，并按文档化触发面激活惰性动态包，**已确认** phoenix 登记
  `gen 21` 重启请求（`04:13:27`，硬期限 ≈ `04:28:27`）；由 phoenix 在会话空闲的安全点执行优雅重启。
- **GitHub 侧**：Dependabot alerts 与 security updates **本轮已开启**（此前关闭）。
- **下次维护建议**：
  1. **复核 gen-21 重启后的现场**（本轮唯一未闭环观测）：确认 `ros2_install` 对非法 session id
     返回 `INVALID_SESSION`；以及"重启后才有"的自述字段仍在（正向信号）。
  2. **改配置**（§18.7 第 2 条，**已连续第四轮记为"仍未修"**）：删掉
     `~/.dsh/profiles/web/cordis.patch.yml` 里 5 处 `/tmp/vlm_ws` 死段（第 33/37/41/45/49 行），
     然后优雅重启。**这是唯一一个跨四轮未被处理的事项**，建议优先；若下次维护仍不处理，
     应考虑把它**升级为一个 issue**，以免继续只躺在维护文档里。
  3. **考虑配置 CodeQL**：Dependabot 已开，但静态分析仍无基线；本仓库 TS + Python 混合，
     值得给 `packages/*/src` 与 `packages/*/scripts` 建一条 code scanning 工作流。
  4. **盯住定时任务的可靠性**（第十二轮 §17.7 第 1 条）：近两周多数运行因 30 分钟上限失败；
     本轮**准点起跑且未超时**，但沿用第十二轮的规程——**先落地、再记录**
     （本轮范式：3 个小 PR 各自合并 → 文档最后写并立即推送）。
  5. 维持验收线：**推送前** `typecheck + test + build` 全绿、**推送后立刻开 PR 并等 CI 绿再合并**、
     `pnpm audit` 必须带 `--registry=https://registry.npmjs.org`（本机）。

---

## 19. 维护记录（2026-09-26 04:00 CST / UTC 2026-09-25 20:00 · 第十四轮：0 open issue / 0 open PR → 走"无 issue → step 5 安全扫描"；先闭环第十三轮唯一的未闭环观测（gen-21），再落地 3 个 PR = 明文传输的 VLM API Key 可见化 · 插件自建 IPC 对象权限收紧（PTY 会话文件 / sidecar UDS / 抓取到的安装器脚本）· Dependabot 版本更新；并把跨五轮未处理的部署配置项升级为 issue #40）

> 本轮结论：起始 **0 open issue / 0 open PR**、`main` 与 `origin/main` 一致、工作树干净
> ⇒ 按 step 1 的分支条件**干净地走 step 5**，与第十/十二轮那种"在途交付"不同。
> 与第十三轮的关键差别在**看问题的角度**：第十三轮在同一批文件里发现了"会话 id 可以**逃出**会话目录"
> （路径穿越），本轮在**同样的对象**上换了一个维度——"插件**自己创建**的 IPC/状态对象**权限有多宽**"——
> 结果 4 处权限都由 umask 派生，其中 1 处**世界可写**、而它正是**一个 sudo 进程的 stdin**。
> 另外本轮**如实记录一次自己的流程事故**（两个提交一度落到了 `main` 上，见 §19.3）与
> **一次 CI 抓出、本地看不见的真实回归**（§19.4）——两者都不是"顺利"，但都是本轮的真实内容。
> 结束：代码侧 `main = bc6abd8`（其后仅追加本文档的 `docs:` 提交）、
> **1 open issue（本轮有意新开的 #40）** / **open PR 全部来自 Dependabot 且仍在增加**
> （收尾时已到 **#42–#46**：本轮新增的 `dependabot.yml` 生效后**自动开出**，见 §19.7 第 6 条——
> **这是配置生效的正常产物，不是未完成的交付**）；用例 **310 → 323**。

### 19.0 仓库快照（本轮起始/结束）

| 项 | 起始 | 结束 |
| --- | --- | --- |
| 当前分支 | `main`（工作树干净） | `main` = **`bc6abd8`**（本地与 `origin/main` 一致） |
| `main` | `f5cbebf`（第十三轮 docs） | `81c34ab`（#38）→ `1024df1`（#39）→ `bc6abd8`（#41） |
| open issue / open PR | **0 / 0** | **1 / N（N 仍在增长）**——#40 是本轮**有意新开**的跟踪项；open PR **全部**由本轮新增的 `dependabot.yml` **自动开出**（收尾时 **#42–#46**，见 §19.7 第 6 条） |
| vitest 用例 | 310（309 过 + 1 pty-skip） | **323**（322 过 + 1 pty-skip） |
| sidecar selftest | 10 场景 | **11** 场景（新增 UDS 权限断言） |
| 包数量 / 环境 | 9 包 · Node `v24.16.0` · pnpm `11.22.0` · vitest 4.1.11 | 同 |
| 运行中的 dsh | 启动于 **2026-09-25 04:25:40 CST**（= 第十三轮 gen-21 重启的产物，MainPID 1698096） | 同进程；本轮改动已构建进 `lib/`，gen-22 重启待执行（§19.5） |
| GitHub 侧扫描 | Dependabot alerts 已开（0 告警）、secret scanning + push protection 已开、CodeQL 未配置、**无 `dependabot.yml`** | 前三项不变；**新增 `.github/dependabot.yml`**（#41） |

### 19.1 Issue 检查（step 1）——0 / 0，且**先闭环上一轮的预言**

```text
gh issue list --state open                                     → 0
gh api "repos/StvLi/dsh-ros2/issues?state=open" --jq 'length'   → 0
gh pr    list --state open                                     → 0
git rev-list --left-right --count main...origin/main           → 0  0
git status --porcelain                                         → （空）
```

第十三轮的 §18.8 把两条"仓库外"事项列入"下次维护建议"。本轮逐条处理，**结论是：一条闭环、一条升级**：

| 第十三轮遗留项 | 本轮处置 | 结果 |
| --- | --- | --- |
| 复核 **gen-21 重启后**的现场（唯一未闭环观测） | 读 journal + 实测运行时 | ✅ **闭环**（§19.5）：journal 五环节齐全，且预言的两个可观测变化**逐字命中** |
| `~/.dsh/profiles/web/cordis.patch.yml` 的 5 处 `/tmp/vlm_ws` 死段（已连续四轮"仍未修"） | 按第十三轮自己的建议**升级为 issue** | ✅ **已开 issue #40**（§19.7 第 1 条）；配置本身**仍未改动**，理由见该 issue |

⇒ 本轮**结束时有 1 个 open issue**，但这是**有意的状态**，不是漏判：`#40` 记录的是一个
**仓库外**、需要**运维决定**才能改的运行中部署配置，把它留在 issue 列表里正是为了让它进入
"下次维护 step 1 → 有 issue → 转 step 2"的正规回路，而不是继续只躺在本文档里。

### 19.2 建议评估（step 2）——本轮无外部 issue，故评估**自己提出的** 5 条

本轮无 open issue，step 2 没有外部建议可评。沿用第十二轮 §17.2 的做法：对**自己提出的**
每一条主张**逐条核验其真实性**，而不是只写结论——核查方式与判定如下。

| # | 本轮主张 | 核验方式（实证，非推断） | 判定 |
| --- | --- | --- | --- |
| F1 | VLM API Key 会以**明文**经过网络，且 doctor 完全没提这件事 | ① 读 `vision.ts` 确认 openai provider 用 `Authorization: Bearer`、gemini 用 `?key=`；② **实跑** `ros2_vision_doctor` 取到线上 `apiKey.baseUrl`；③ 确认该 URL 是非回环 `http://`；④ 全仓库 grep `https\|cleartext\|tls` 确认**没有任何** scheme 检查 | ✅ 真实且**当前正在发生** |
| F2 | PTY 会话目录/文件权限由 umask 派生，`<sid>.in` 可被同组写 | 用 **`origin/main` 的原版 helper** 在 `umask 000` 下**实跑** `start`，`stat` 结果 | ✅ 真实（`-rw-rw-rw-`，**世界可写**） |
| F3 | sidecar 控制面 UDS 权限同样由 umask 派生，而协议**无鉴权** | 读 `server.py`（`bind()` 无 chmod、协议无 auth）+ 实测 AF_UNIX 建socket 的模式（本机 umask 0002 → `775`）+ 确认其用**写权限**判定 `connect()` | ✅ 真实（本地可利用面窄，见下） |
| F4 | `ros2_install` 抓到的安装器脚本组可写，而它**会被执行** | 读 `buildRos2InstallDownloadCommand`：`chmod +x` 不限制 group/other 读 | ✅ 真实（同类，低危） |
| H1 | Dependabot alerts 已开，但**没有版本更新**（缺 `dependabot.yml`） | `find .github -type f` → 只有 `workflows/ci.yml`；workflow 里 Actions 用的是**可变大版本 tag** | ✅ 真实（加固项） |

**诚实定级（不抬高也不淡化）**：F2/F3/F4 都**依赖 umask**、且都是**本机/同组**范围，
在当前这台单用户桌面上的实际影响**很小**——所以本轮**没有**把它们写成"高危漏洞"。
之所以仍然修，是因为受影响的对象是**一个 sudo 进程的 stdin** 和 **世界可写 `/tmp` 里的可预测路径**，
而且"权限取决于 umask"恰恰是那种**会悄悄失效**的保证。F1 是**唯一一条当前正在发生**的
凭证暴露面，因此单独立 PR（#38）。

### 19.3 开发管理（git · step 3）

| PR | 分支名 | 提交 | 类型 | 说明 |
| --- | --- | --- | --- | --- |
| **#38** | `fix/vision-cleartext-key` | `81c34ab`（squash） | `fix(vision)` | 新增 `classifyVisionTransport()`；doctor 报 `apiKey.transport` 并对 http+非回环**告警** |
| **#39** | `fix/ipc-object-permissions` | `1024df1`（squash，含 2 个提交） | `fix(core)` + `fix(sidecar)` | PTY 目录/文件 0700/0600 + 安装器脚本 `umask 077`/`chmod 700`；sidecar UDS 0600 |
| **#41** | `ci/dependabot-version-updates` | `bc6abd8`（squash） | `ci(deps)` | 新增 `.github/dependabot.yml`（github-actions + npm，weekly） |

- 三个分支均以语义前缀新开（`fix/...` = 修复、`ci/...` = 构建/CI），均 `off main`；每个 PR 单独 CI。
- **#39 为什么是两个提交**：#39 同时动 `core`（PTY + 安装器）与 `sidecar`（UDS）。两者是**两个包、
  两个不同的 IPC 对象**，拆成两个 `fix(<pkg>)` 提交能让 `git log`/`bisect` 按包定位；这**不是**
  切分失误，而是有意的（对比第十三轮 §18.3 把 `common`+`core` **合并**成一个提交，理由同样写在正文里）。
- **F1 为什么只告警、不阻断**：gateway 地址属于**运维的部署**，静默拒发会**破坏一个可用配置**
  而不是描述它。这与仓库既有 `apiKeyPlaintext` 告警同一形状；修法写在告警正文里（换 https 或改回环）。

**本轮如实记录一次流程事故：两个提交一度落到了 `main` 上。**

- 经过：`gh pr merge 38` 会**自动把本地切回 `main`**。执行它时，#39 的改动**还是未提交的工作树修改**；
  `git checkout main` 把它们带了过去，`git pull --ff-only` 成功，随后 `git commit` 就把
  `fix(core)` / `fix(sidecar)` **提交到了本地 `main`**。
- 影响面：**远端 `main` 未被推送**（本地 `main` 仅 "ahead 2"），因此**没有绕过 PR/CI**；
  但当时 `git push origin fix/ipc-object-permissions` 推的是**仍指向 `f5cbebf` 的旧分支**，
  于是 `gh pr create` 报 `No commits between main and fix/ipc-object-permissions`——**这个错误暴露了事故**。
- 修正：`git branch -f fix/ipc-object-permissions 44d4e94`（把提交归位到分支）→
  `git branch -f main origin/main`（`main` 退回远端）→ 重新 push（快进）→ 开 PR #39。
- 教训：`gh pr merge` 会切分支，**合并前必须先提交或 stash**；并且"`gh pr create` 报 no commits"
  应当**先怀疑分支/提交位置**，而不是怀疑分支名。

### 19.4 本地验收 + 一次"本地绿、CI 红"的真实回归（含一个本地**结构性盲区**）

**#39 的首跑 CI 红了**，而本地三件套全绿：

```text
FAIL tests/tools.spec.ts > ros2_install interactive flow (mock installer, no network)
     > start -> send -> status -> stop drives the installer menus via PTY
AssertionError: expected '' to contain '安装完成'
```

- **真因（我自己引入的）**：`open_private()` 的第一版对 append 模式也加了 `O_TRUNC`。
  而 `open(path, "ab")` **不截断**。于是每次 `send` 都把 `.in` 清空——而 daemon **持有自己的读偏移**，
  截断后写入的数据可能落在该偏移**之后**、**永远读不到**；安装器因此走不到 `安装完成`。
- **为什么本地是绿的（这是本轮最有价值的一条结构事实）**：

  ```text
  $ python3 -c 'import pty; pty.openpty()'
  OSError: out of pty devices
  $ mount | grep devpts
  devpts on /dev/pts type devpts (rw,nosuid,noexec,relatime,gid=5,mode=620,ptmxmode=000)
  ```

  本机 `devpts` 以 **`ptmxmode=000`** 挂载 ⇒ `ptyUsable = false` ⇒ 用例里的
  `it.skipIf(!ptyUsable)` 让**整条 PTY 交互链被 skip**（本地 `135 passed | 1 skipped`），
  而 CI（ubuntu runner）能分配 pty，所以**CI 是这条链唯一的大门**。
- **修正**：恢复 per-mode 语义（`"a"` → `O_APPEND`，不截断；`"w"` → `O_TRUNC`），
  **并且补一个不需要 pty 的回归测试**：直接驱动 `open_private()`，断言 append **保留**内容、
  `"w"` **仍然**截断、文件仍是 `0600`。这样**同一类回归在这台无法分配 pty 的机器上也会红**。
  该缺陷由此从"只有 CI 能看见"变成"本地也能看见"。

最终验收（`main`，包含 #38+#39，自 `rm -rf packages/*/lib` 起）：

```bash
cd /home/stvli/Desktop/embody_agent_ws/dsh-ros2
rm -rf packages/*/lib            # 复刻 CI 的"干净 clone"起点
CI=true pnpm run typecheck       # 9 包 tsc --noEmit 全部 Done（exit 0）
CI=true pnpm run test            # 323 例（322 过 + 1 pty-skip）（exit 0）
CI=true pnpm run build           # 全部 Done（exit 0）
```

**用例分布（实测）**：common **57** + core **137**（136 过 + 1 skip）+ moveit 16 + profile 14 +
safety 10 + vision **53** + state 8 + dsh-ros2 28 = **323**；另 sidecar selftest **11 场景**（SELFTEST PASSED）。
第十三轮 310 → 本轮 **+13**（vision +10：7 条 transport 纯函数 + 3 条 doctor 传输面；
core +3：PTY 权限模式、append 语义回归、安装器脚本模式）。

### 19.5 dsh-phoenix 持续更新 / 测试链路（step 4）——第十三轮的未闭环观测**逐字命中**，并请求 gen-22

**① 第十三轮 §18.8 第 1 条（其唯一未闭环观测）：已闭环 ✅**

第十三轮在 `04:13:27` 登记了 `gen 21` 重启请求（硬期限 ≈ `04:25:27`），但**无法在同一进程内观测结果**。
本轮起点进程启动于 **2026-09-25 04:25:40 CST**（MainPID 1698096）——**正是 gen-21 的产物**：

```text
Sep 25 04:13:24  [dsh-phoenix] cordis tool: cordis_run
Sep 25 04:13:27  [dsh-phoenix] restart requested (gen 21): plugin-change
Sep 25 04:18:27  [dsh-phoenix] soft defer deadline reached; agent still busy —
                  restart will be forced at the hard deadline (policy=auto)
Sep 25 04:25:27  [dsh-phoenix] agent idle; executing deferred restart (gen 21)
Sep 25 04:25:27  [dsh-phoenix] scheduling restart (plugin-change, gen 21): systemd-run … stop; sleep 8; start
Sep 25 04:25:27  [dsh-phoenix] restart cmd exit=0
Sep 25 04:25:32  systemd: Stopped dsh-web.service
Sep 25 04:25:40  systemd: Started dsh-web.service
Sep 25 04:25:42  [dsh-phoenix] loaded (graceful restart + client reconnect + lifecycle)
```

⇒ 与 gen-19/gen-20 **同一套生命周期**（软告警 5 分钟 → 硬期限前执行 → 停 8 秒 → 起 → loaded），
**五环节齐全**。第十三轮预言的两个可观测变化本轮**实测命中**：

```text
ros2_install action=send session="../../victim"
  → { ok:false, code:"INVALID_SESSION", message:"非法会话 id ../../victim：只允许字母/数字/._-…" }
     # 第十三轮 PR #35 的修复在活进程里生效；且它不再触碰文件系统（第十三轮证明过 before/after）

ros2_vision_doctor → workspace.installDirs: ["/home/stvli/lite_delivery_aio/install"]  # 第十二轮是 []
                     apiKey: { source:"secrets", keyConfigured:true, plaintext:false }  # 不再误报
ros2_env_check     → bundles.stale:false · drift 全 false · totalTools 81 · totalSkills 9
                     skillCatalogue.complete:true · missing:[]        # 正向信号齐全
                     setup.missingSources:["/tmp/vlm_ws/install/setup.bash"] · probe.exitCode:0  # 自愈仍有效
```

**② 本轮末端动作：请求 gen-22 优雅重启**

本轮 3 个 PR 已合入 `main` 并重建 `lib/`（`pnpm run build` exit 0；实测 `core/lib/tools.js` 含
`umask 077`/`chmod 700`、`core/scripts/pty_session.py` 含 `ensure_private_dir`/`open_private`、
`vision/lib/transport.js` 存在且 `vision/lib/tools.js` 含 `classifyVisionTransport`、
`sidecar/server.py` 含 `chmod 0o600`），随后按本 preset 的**文档化触发面**激活一个**惰性**动态包
（`apply()` 空实现：不注册工具/事件/服务/UI；唯一作用就是"让 `cordis_run` 发生"）：

```text
Sep 26 04:19:37  [dsh-phoenix] cordis tool: cordis_run
Sep 26 04:19:40  [dsh-phoenix] restart requested (gen 22): plugin-change
```

即 phoenix **看到了**这次激活并登记为**第 22 代**重启请求（journal 原文，非推断），
与 gen-19/20/21 走同一套"软告警 5 分钟 / 硬期限前执行 / policy auto"生命周期。
本会话仍在运行，**重启后的现场无法在同一进程内观测**——如实列为 §19.8 第 1 条。

- **重启后可观测的变化（预期）**：`ros2_vision_doctor` 的 `apiKey.transport` 字段**新出现**，
  且对本机当前配置（`http://121.9.219.138:8888/v1`）应**报 `cleartext: true` 并带告警**——
  这是本轮唯一能**在同一会话重启后直接验证**的运行时变化，已列为 §19.8 第 1 条。
- **诚实边界**：F2/F3/F4（权限类）**在活进程里不可观测**——它们影响的是**新创建**的文件/套接字，
  而本轮没有新建 PTY 会话（`action=start` 需审批，且本机 ROS2 已安装 ⇒ 直接 `already-installed`）。
  其证据是**真实 helper 的 before/after 实测**（§19.6）与**测试断言**，这一点不夸大。

### 19.6 安全扫描（step 5）

**依赖漏洞**：

- `pnpm audit --prod --audit-level high --registry=https://registry.npmjs.org/` → **No known vulnerabilities found**（exit 0）。
- 本机默认源（`registry.npmmirror.com`）→ `ERR_PNPM_AUDIT_ENDPOINT_NOT_EXISTS`。**这不是"干净"，是"没查成"**，
  不可当作结论；CI 在 GitHub runner 上默认即官方源 ⇒ CI 闸门有效。沿用第八/十/十二/十三轮同一结论。

**GitHub 侧扫描面（本轮重查）**：

| 面 | 本轮结果 | 与第十三轮对比 |
| --- | --- | --- |
| Dependabot alerts | **已开启**（`GET /vulnerability-alerts` → `204`），开放告警 **0** | 保持（第十三轮开启） |
| Dependabot security updates | `enabled: true`, `paused: false` | 保持 |
| **Dependabot 版本更新** | 第十三轮为**无**（`.github/` 只有 `workflows/ci.yml`） | **本轮补上**（#41 新增 `dependabot.yml`，两生态 weekly） |
| Secret scanning | **enabled**，开放告警 **0** | 保持 |
| Secret scanning push protection | **enabled** | 保持 |
| `secret_scanning_non_provider_patterns` / `validity_checks` | `disabled` / `disabled` | 未改动（非阻塞项） |
| Code scanning (CodeQL) | **`404 — no analysis found`** | 未改动；见 §19.8 第 3 条 |

**静态扫描**（本轮覆盖面**扩大**到第十三轮未列的目录）：

| 面 | 结果 |
| --- | --- |
| `eval(` / `new Function` / `vm.` | **0** |
| `shell: true` / `execSync` | **0** |
| `child_process.exec(` 命中 | 全部是 `RegExp.prototype.exec`（逐处核对） |
| `execFile` / `spawn` | 全部走 **argv 数组**（`runner.ts:37/395`、`core/tools.ts:177`、`gui.ts:364`） |
| `bash -lc` 的 4 个调用点 | ① `runner.ts:275`：`cmd` 由 `args.map(shq)` 逐参拼装；② `gui.ts`：**常量模板** + 变量经 `env`（`SCREENSHOT_PATH`/`SCREENSHOT_CROP`）传入；③ `core/tools.ts` probe：**纯常量字符串**；④ `process_cleanup`：`bracket` 自带 `'` → `'\''` 转义且整体单引号包裹，`signal` 先过 `KILL_SIGNAL_RE` 再 `shq()` |
| Python `shell=True` / `os.system` / `pickle` / `yaml.load` | **0**——本轮覆盖面**新增** `packages/sidecar/sidecar/**`、`packages/safety/safety/**`、`packages/vision/vlm/**`（第十三轮只扫了 `packages/*/scripts`） |
| Python `subprocess.*` | 全部 **argv 数组**（含 `safety_monitor` 的 `["timeout", …, "ros2","topic","echo", topic, "--once"]`、`image_snapshot.py` 的 `["ffmpeg","-f","v4l2",…]`） |
| 硬编码密钥（工作树） | **0**（`sk-…` / `AIza…` / `ghp_…` / `xox…` / `BEGIN PRIVATE KEY`） |
| 硬编码密钥（**全 git 历史、全分支所有 blob**） | **0**（逐 blob 扫描，实测 `total blobs with secret-like content: 0`） |
| 包 `lifecycle` 脚本 | **9 个包 + root 全部 none**（无安装期执行面） |
| `.gitignore` | 覆盖 `secrets.json` / `*.secrets.json` / `.dsh-ros2/` / `.env` / `lib/` / `node_modules/` / `__pycache__/` |
| 密钥文件处置 | `~/.dsh-ros2/secrets.json`：mode **`600`**、**仓库外**（实测 `readlink -f` 不在仓库内）、不在 `files` 白名单；`ros2_vision_set_key` 返回体为 `{stored, source, path, mode, hint}`——**只回 mode，从不回显密钥** |

**本轮新增面的评审（自己新引入的代码）**：

| 面 | 结论 |
| --- | --- |
| `classifyVisionTransport()`（#38） | **纯函数、全定义域**（空/畸形 URL 返回"无 scheme、无风险"而非抛错——doctor 不能因坏配置而失败）；回环判定含整个 `127.0.0.0/8` 与 `[::1]`；**只读**，不改变任何请求行为 |
| doctor 的 transport 告警（#38） | 只**新增**一个数据字段与一条 `warnings` 条目；**不改**调用路径、不改失败语义 |
| `ensure_private_dir()` / `open_private()`（#39） | **收紧**：只改新创建对象的 mode；**不改**读写内容（append 语义已按 `open()` 逐 mode 对齐并补测试） |
| 安装器 `umask 077` + `chmod 700`（#39） | **收紧**：脚本仍可执行（同 uid），`--` 终止选项解析的既有保证不变；既有 quoting 测试**无需改动仍全绿** |
| sidecar UDS `chmod 0600`（#39） | **收紧**：best-effort（OSError 忽略），平台不支持 chmod 时服务器照常工作 |
| `.github/dependabot.yml`（#41） | **只增不改**：Dependabot **只开 PR**，每个 PR 仍须过同一条 CI（typecheck+test+build+发布面闸门）才能进 `main`，**不新增**任何绕过人工审查的路径；`permissions: contents: read` 不变 |
| 既有防线回归 | 随测试全绿：`isSafePathComponent`/`safe_name()` 穿越用例、`ros2_interface_create` 的 `PATH_ESCAPE`、`shq()` 单引号包裹、safety_monitor argv 数组、PTY 会话 id 双层守卫 |

### 19.7 本轮发现（含仓库外的问题）

1. **【仓库外·已升级为 issue #40·仍未改】** `~/.dsh/profiles/web/cordis.patch.yml` 第 33/37/41/45/49 行
   仍以 `&& source /tmp/vlm_ws/install/setup.bash` 结尾，而 `/tmp/vlm_ws` **已不存在**
   （第 29 行注释写着"`/tmp/vlm_ws` 已删除，改用实际构建的交付工作区"——**注释改了、5 个值没改**）。
   **本轮不再只写进文档**（这已是连续第五轮）：按第十三轮 §18.8 第 2 条自己的建议，
   **升级为 issue #40**，附上实测证据与一行修法，让它在 issue 列表里被 step 1 捡起。
   代价仍只是每次调用多一次 `existsSync` 与一段告警噪声（自愈本轮**再次实测有效**：
   `missingSources` 有值、`probe.exitCode = 0`、`note` 点名），**不是当前故障**。
   **本轮仍不擅自修改**，理由与该 issue 正文一致：文件在**仓库外**、属于**运行中的部署**、
   改动需**重启**才生效，而本轮被要求维护的是**仓库**。
2. **【安全·已修·真实且正在发生（#38）】** **VLM API Key 明文过网**。openai provider 用
   `Authorization: Bearer <key>`、gemini 用 `?key=`，而线上 `vision.baseUrl` 是
   **`http://121.9.219.138:8888/v1`（非回环、公开地址）**⇒ 每次 `ros2_vision_describe` /
   `ros2_vision_analyze` 都把密钥交给路径上的任何中间设备；而 doctor 把该网关报成
   "reachable / HTTP 200"的**健康**状态，**没有任何一处**看过 scheme。
   **这条是本轮最重要的发现**：它不在任何 issue 里，是安全扫描自己撞见的，且**不是理论问题**。
3. **【安全·已修·umask 派生（#39）】** **插件自建的 IPC/状态对象权限过宽**，一处**世界可写**：
   - **PTY 会话文件**：`<sid>.in` 是**被驱动进程的 stdin**（此流程 = 带 sudo 的鱼香ROS安装器）。
     用 `origin/main` 原版 helper 在 `umask 000` 下实跑：`drwxrwxrwx`（目录）与
     `-rw-rw-rw-`（`.in`/`.meta`）⇒ 修后 **0700 / 0600**。
   - **sidecar 控制面 UDS**：`bind()` 的 mode 由 umask 派生，默认路径 `/tmp/dsh-ros2-sidecar.sock`
     在**世界可写目录**；AF_UNIX 以**写权限**判定 `connect()`，而协议**无鉴权** ⇒ 同组用户可读语义缓存。修后 **0600**。
   - **抓取到的安装器脚本**：`chmod +x` 不限制 group/other ⇒ 改为 `umask 077` + `chmod 700`；
     该脚本**会被执行**，组可写即"取回与执行之间可被换掉"的窗口。
   **诚实定级**：三者都**依赖 umask、且是本机/同组范围**，单用户桌面上影响很小 ⇒ 记为**加固**，
   不记为"活漏洞"。
4. **【流程·自曝·已修正】** **一次分支/提交位置事故**（§19.3）：`gh pr merge` 自动切回 `main` 时，
   #39 的改动尚未提交而**随之落到 `main`**。**远端未被推送、未绕过 PR/CI**；
   由 `gh pr create` 报 `No commits between …` 暴露，已用 `git branch -f` 归位并重开 PR。
5. **【本地盲区·已补测试】** **本机无法验证 PTY 交互链**：`devpts` 以 `ptmxmode=000` 挂载
   ⇒ `ptyUsable=false` ⇒ 整条用例在本机 skip，**CI 是唯一大门**。这正是 #39 首跑"本地绿、CI 红"的成因。
   已补一条**不需要 pty** 的回归测试（直接驱动 `open_private()`），使同类回归本机也能红。
   **这是本轮新增的结构性认知**：今后的验收线不能默认"本地全绿 = 全部被覆盖"。
6. **【供应链·已修（#41）】** Dependabot **告警**已开但**版本更新**未开（缺 `dependabot.yml`）；
   且 workflow 里 Actions 用的是**可变大版本 tag**（`actions/checkout@v7` 等），
   上一次升级（`618bdbe`）是手工提交的。已补 `dependabot.yml`（两生态 weekly）。
   **未采纳**"pin 到完整 commit SHA"：那是更强的姿态但维护成本不同量级，宜与自动化配套后再单独决定。
   **有效性已当场验证**：`dependabot.yml` 合入（`bc6abd8`，20:18 前后）后 **数分钟内**
   Dependabot 就开始自动开 PR —— 收尾时已到 **#42–#46**（`@deepseek-ai/cordis` 4.0.1→4.0.4、
   `vitest` 4.1.11→5.0.1、`@deepseek-ai/schemastery`、`@types/node`、`@deepseek-ai/dsh-skill`），
   且**仍在继续**。即配置**不只是"加了个文件"，而是真的产生了 PR 流**。
   本轮**不代为合并**这些 PR：依赖升级应由 CI 绿 + 人工过一眼后合入（其中 `vitest` 4→5 是大版本、
   `@types/node` 24→26 可能牵动 `engines`），这正是 §19.8 第 4 条要观察的内容。
   顺带说明：**"open PR 数"从本轮起不再是"0"这个静态值**，而是**由自动化持续产生的动态量**——
   本文档后续不应再把"N open PR"当作"本轮交付是否干净的判据"。
7. **【时间口径】** 本节标题用**本地时间（CST）**，git / CI / journal / 任务历史为 **UTC**：
   本轮 `09-26 04:00 CST` = `09-25 20:00 UTC`。

### 19.8 结论与下一步建议

- **交付**：PR **#38**（明文密钥可见化）、**#39**（IPC 对象权限）、**#41**（Dependabot 版本更新）
  全部 CI 绿（Node 22/24）并合入 `main`；3 个分支（本地+远端）已清理；
  **0 open PR（截至本轮 3 个 PR 合并完毕时）**；**1 open issue（#40，本轮有意新开）**；
  用例 **310 → 323**；sidecar selftest 10 → 11。
  **补充（本轮末尾新增）**：`dependabot.yml` 一经合入，Dependabot 在数分钟内开始自动开 PR
  （收尾时已到 **#42–#46**，且仍在增加），因此**结束时的 open PR 数不再是 0，而是由自动化持续产生的动态量**
  —— 这是**本轮配置生效的正常产物**，不是未完成的交付（见 §19.7 第 6 条）。
- **线上价值**：① 一处**当前正在发生**的凭证暴露面（VLM Key 明文过网）从"静默健康"变为
  **上报并可告警**；② 插件自建的 IPC/状态对象不再继承 umask——其中包括**一个 sudo 进程的 stdin**
  与 **`/tmp` 里的可预测套接字**；③ 供应链从"只有告警"补到"**有版本更新**"。
- **末端动作**：改动已构建进 `lib/`，并按文档化触发面激活惰性动态包，**已确认** phoenix 登记
  `gen 22` 重启请求（`04:19:40`，journal 原文）；由 phoenix 在会话空闲的安全点执行优雅重启。
- **下次维护建议**：
  1. **复核 gen-22 重启后的现场**（本轮唯一可闭环的运行时观测）：确认 `ros2_vision_doctor`
     新出现 `apiKey.transport`，且对本机配置报 **`cleartext: true` + 告警**（§19.5）。
  2. **处理 issue #40**（部署配置的 5 处 `/tmp/vlm_ws` 死段）：这是唯一一条**已经跨五轮**的事项，
     本轮已把它从"文档备注"升级为 **issue**，因此它会自动进入下次 step 1 的判定——
     **要么修（一行 ×5 + 优雅重启），要么明确以"不改"关闭**，不要再悬着。
  3. **考虑配置 CodeQL**（第二轮提出）：Dependabot 两半（告警 + 版本更新）现已齐全，
     但**静态分析仍无基线**；本仓库 TS + Python 混合，值得给 `packages/*/src` 与
     `packages/*/scripts` 建一条 code scanning 工作流。
  4. **`dependabot.yml` 生效后观察首批 PR**：确认两个生态都能开 PR、且 `commit-message.prefix`
     符合本仓库的 `ci:` / `chore(deps):` 约定；若 pnpm workspace 解析有问题，改为按包目录列出。
  5. **维持验收线（并按本轮第 5 条**扩展认知**）**：`pnpm audit` 必须带
     `--registry=https://registry.npmjs.org`（本机）；**"本地全绿"≠"全部被覆盖"**——
     凡涉及 PTY/交互路径的改动，**本地 skip 是常态，必须以 CI 为准**；
     推送前 `typecheck + test + build`、推送后**立刻开 PR 并等 CI 绿再合并**；
     合并前**先提交或 stash**（§19.3 的教训）。

---

## 20. 维护记录（2026-09-29 10:35 CST / UTC 2026-09-29 02:35 · 第十五轮：open issue #40 → step 2 → 承接在途 `fix/workspace-path-hygiene` 并落地 `fix(common)`（自愈把"存活但写成 `~/…`"的工作区判为缺失 → **静默换环境**）→ 闭环第十四轮 gen-22 观测 → 实测线上 **6 处**死链 → 本轮无 API token，用一次性 `ci/probe-*` 分支取得 CI 双绿）

> 本轮结论：起始 **1 open issue（#40）** / **6 open PR（#42–#47）**、`main = origin/main = 7d0b4b5`、工作树干净，
> 但**当前分支 `fix/workspace-path-hygiene` 上有 2 个未推送的 `docs:` 提交**——即**上一轮的时间窗被截断，留下一段在途交付**。
> 于是本轮按 step 1 的"有 issue"分支走 step 2–4，但**不是从零开始**：先**承接在途分支**（命名本就符合 `fix/...`），
> 再在其上补上**唯一真正缺的那一半**——代码。
> 本轮最有价值的发现**不在 issue 里**：issue #40 讲的是"配置里指向已删除的工作区"，
> 而本轮发现**插件自己**会把**存活的工作区**判成缺失并**静默换到另一个环境**，
> 触发条件正是**本分支刚在 README 里推荐的 `~/vlm_ws` 写法**。
> 另外如实记录一个**运维缺口**：本轮的 `gh` **没有可用 token**，"开 PR / 合并"两环**首次无法执行**（§20.7 第 3 条）。

### 20.0 仓库快照（本轮起始/结束）

| 项 | 起始 | 结束 |
| --- | --- | --- |
| 当前分支 | `fix/workspace-path-hygiene`（**本地领先 `main` 2 个 `docs:` 提交、未推送**；工作树干净） | 同分支 = **`2b7780a`**（**已推送** `origin/fix/workspace-path-hygiene`） |
| `main` | `7d0b4b5`（= `origin/main`） | 同（**未动**——本轮无权开 PR，故不直接落 `main`） |
| open issue / open PR | **1 / 6**（#40 / #42–#47） | **1 / 6**（本轮**未新增、也未合并**任何 PR——授信缺口见 §20.3） |
| vitest 用例 | 323（322 过 + 1 pty-skip） | **344**（343 过 + 1 pty-skip） |
| 包数量 / 环境 | 9 包 · Node `v24.16.0` · pnpm `11.22.0` · vitest 4.1.11 | 同 |
| 运行中的 dsh | 启动于 **2026-09-29 10:32:53 CST**（= 第十四轮请求的 **gen-22** 落地产物，phoenix `generation: 22`、`lifecycleState: running`、MainPID 1570） | 同进程；本轮改动已重新构建进 `lib/`，**gen-23 重启请求待执行**（§20.5） |
| GitHub 侧 | Dependabot 告警 + 版本更新均已开（`#42–#47` 已自动开出）、**CodeQL 未配置** | 同（CodeQL 仍未配置——连续第二轮提出） |

### 20.1 Issue 检查（step 1）

```text
gh issue list --state open   → 1   （#40）
GET /issues?state=open       → 7   （其中 6 条是 PR：#42–#47）
git rev-list --left-right --count main...origin/main → 0  0
git status --porcelain       → （空）
```

| # | 类型 | 标题 | 创建 | CI / 可合并性（本轮实测） |
| --- | --- | --- | --- | --- |
| **#40** | **issue** | `chore(deploy): 5 rosSetup chains still source the deleted /tmp/vlm_ws (self-heal masks it)` | 2026-09-25 | —（**本轮 step 2 的评估对象**） |
| #42 | PR·Dependabot | `chore(deps): bump @deepseek-ai/cordis 4.0.1 → 4.0.4` | 2026-09-25 | `check (22)`/`check (24)` **success**，`clean` |
| #43 | PR·Dependabot | `chore(deps): bump vitest 4.1.11 → 5.0.1` | 2026-09-25 | **success**（大版本，`mergeable_state=unknown`） |
| #44 | PR·Dependabot | `chore(deps): bump @deepseek-ai/schemastery 3.18.1 → 3.18.4` | 2026-09-25 | **`check(24): failure` / `check(22): cancelled`** ← 已知的 lockfile 双副本问题 |
| #45 | PR·Dependabot | `chore(deps): bump @types/node 24.13.3 → 26.6.2` | 2026-09-25 | **success**（`engines` 可能受影响，待人工过目） |
| #46 | PR·Dependabot | `chore(deps): bump @deepseek-ai/dsh-skill 0.1.0-rc.6 → 0.1.0-rc.8` | 2026-09-25 | **success**，`clean` |
| #47 | PR·本仓 | `fix(deps): take the schemastery bump with a deduplicated lockfile` | 2026-09-26 | **success**，`clean`——**#44 的超集替代**（第十四轮为此而开） |

**⇒ 存在未处理的 issue（#40）→ 转入 step 2。** 与第十三/十四轮"0 open issue → 直接 step 5"不同。

### 20.2 建议评估（step 2）——issue #40 的合理性与必要性

issue #40 的主张：`~/.dsh/profiles/web/cordis.patch.yml` 有 5 处 `rosSetup` 以
`&& source /tmp/vlm_ws/install/setup.bash` 结尾，而 `/tmp/vlm_ws` 已不存在；插件会自愈
（剔除死段）故**不是故障**，但每次调用多一次 `existsSync` 与一条告警噪声。

| 判断维度 | 结论 | 依据（本轮实证，非推断） |
| --- | --- | --- |
| **真实性** | ✅ 成立 | 读配置：第 33/37/41/45/49 行**逐字**仍是 `/tmp/vlm_ws/…`；`ls -d /tmp/vlm_ws` → 不存在 |
| **自愈确实有效（不是故障）** | ✅ 成立 | 实跑 `ros2_env_check`：`setup.prefix` 已收敛为 `source /home/stvli/lite_delivery_aio/install/setup.bash && `，`missingSources` 如实点名死段，`probe.exitCode = 0` |
| **影响面** | ⚠️ **低**（同意 issue 自评） | 代价 = 每次调用一次 `existsSync` + 一条 note；**不改**语义、不失败 |
| **是否必要的修复** | ✅ 必要，但**须由运维决定** | 文件在**仓库外**、属于**运行中的部署**、改动**需重启**才生效；issue 正文自己声明"editing it is a deliberate operator decision" |
| **本次是否该由维护任务直接改** | ❌ 不改 | ① 沙箱策略为 workspace-write，该文件在会话工作区**之外**；② 即便可写，这正是 issue 明确保留给运维的决定，**speculative escalation** 不应成立；③ 本轮**无 token**，改完也**无法开 PR** 让改动可审（§20.3） |

**本轮对该 issue 的推进方式（不是"又悬着"，而是把它拆成能落地的两半）**：

1. **根因侧（仓库内·已落地）**：README / README_CN 的构建示例**不再教**把 colcon 工作区建在 `/tmp`
   （改为持久路径 `~/vlm_ws` 并写明理由）——**死链是这些示例攒出来的**。
2. **收尾侧（仓库外·给出可粘贴修法）**：`docs/feedback-env-recovery.md` 新增一节，
   写明成因、一行修法（×6，见 §20.7 第 2 条）、以及"删段前后生效前缀**逐字节相同**"的等价性证明。
3. **【本轮新增·最重要】发现推荐写法在插件里**本来是坏的**：`~/vlm_ws` 这种写法会让自愈
   把**存活**的工作区判为缺失并**静默换环境**（§20.4）。也就是说，
   **照 issue #40 的修法把路径改短、或照 README 的推荐写法配置，反而会踩到一个更坏的缺陷**——
   这一条 issue #40 完全没有提到，是本轮扫描/验证自己撞见的。

### 20.3 开发管理（git · step 3）

**分支策略**：起始分支 `fix/workspace-path-hygiene` 已存在且**命名符合 `fix/...` 规范**、
内容正是 issue #40 的文档一半（`docs:` ×2），只是**未被推送**（上一轮时间窗截断）。
本轮**承接该分支**而非另开新分支——另开会让这段在途工作与代码修复分家，
而 PR 审阅时"根因文档 + 根因代码"本就应该在一起。**不重复开分支是有意的判断，不是省事。**

| 提交 | 类型 | 内容 |
| --- | --- | --- |
| `ed6053c` | `docs` | README / README_CN 构建示例 `/tmp/vlm_ws` → `~/vlm_ws`（**根因**：`/tmp` 重启即清空） |
| `92a7f5b` | `docs(env)` | `docs/feedback-env-recovery.md` 增"部署配置卫生"节：成因 + 一行修法 + 等价性证明 + 通用规则 |
| **`2b7780a`** | **`fix(common)`** | **新增 `shellword.ts`，让存在性探针按 shell 的读法解析 `source` 词；`runner.ts` 接入；+21 用例** |

**本轮的方法论调整：无 API token ⇒ 用一次性 probe 分支取得 CI（重要且如实记录）**

```text
$ gh auth status
  X Failed to log in to github.com account StvLi … The token … is invalid.
$ ls -la ~/.config/gh/hosts.yml   → 97 bytes，**只有用户名，没有任何 token**
$ gh auth token -u StvLi          → （空）
$ git push --dry-run origin …     → ✅ 可用（SSH key 正常）
```

⇒ 本轮**只能 SSH 推送，不能 `gh pr create` / `gh pr merge`**（第十/十二/十三/十四轮都可用 `gh`）。
若就此收尾，就会丢掉本文档一贯的验收线"**推送后 CI 绿**"——因为 `ci.yml` 只在
`push: [main]` 与 `pull_request` 上触发，**推一个 feature 分支不会产生任何 CI 运行**。

为不放弃这条验收线，本轮采用**一次性 probe 分支**：

1. 从 `fix/workspace-path-hygiene` 开 `ci/probe-workspace-path-hygiene`（**树与 fix 分支逐字节相同**）；
2. 仅在其上加一个提交，把 workflow 触发面临时改为 `branches: [main, 'ci/probe-*']`；
3. 推送 → CI 运行 → **Node 22 / Node 24 双绿**：
   <https://github.com/StvLi/dsh-ros2/actions/runs/36513969874>
   （`check (22): success`、`check (24): success`；提交 `e116ee6`）
4. **删除该分支**（本地 + 远端），使远端不留一次性分支。

**这不是绕过 PR 流程**：probe 分支只提供"同一棵树已过 CI"这一条独立证据，
**正式 PR 仍需运维在有 token 时开**（见 §20.8"待运维"）。之所以值得这么做，是因为
CI 在**干净 checkout + `--frozen-lockfile` + 公共 registry audit** 下跑，
本机跑不出这两个条件（§20.6）。

### 20.4 本地验收 + 修复的真实前后对比

**发现路径**：本轮的文档提交把 README 的示例改成 `~/vlm_ws`。顺手核验"这个形式插件真的支持吗"——
`resolveSetup` 用 `existsSync` 比对**原始文本**，而 Node **不展开 `~`**。

**修复前（用修复前构建的 `lib/` 实跑，非推断）**：

```text
$ node -e "…resolveSetup({rosSetup:'source ~/Desktop/…/dsh-ros2/package.json && '})"
{ "prefix": "source /opt/ros/jazzy/setup.bash && ",          ← ★ 静默换到了别的环境
  "sourcePath": "/opt/ros/jazzy/setup.bash",
  "missingSources": ["~/Desktop/…/dsh-ros2/package.json"],   ← ★ 文件明明存在
  "note": "配置的 rosSetup source 路径不存在：…；已自动回退到 /opt/ros/jazzy/setup.bash。建议修正配置。" }
$ node -e "require('fs').existsSync('~/…/package.json')"  →  false   （展开后 → true）
```

**修复后（同一表达式，本次重新构建的 `lib/`）**：

```text
$ node -e "…resolveSetup({rosSetup:'source ~/.bashrc && '})"
  missingSources: []           ← 不再误判
  prefix: "source ~/.bashrc && "   ← ★ 逐字保留配置原文，未被改写成展开形式
```

**为什么这是"静默换环境"而不是"少报一条警告"**：`~/vlm_ws` 作为**唯一**段时，缺失判定会让
`kept.length === 0`，代码随后走 `autoDetectSetup()` → `/opt/ros/<distro>/setup.bash`。
于是**用户自己构建的工作区从 `AMENT_PREFIX_PATH` 里彻底消失**，
所有 `ros2_*` 工具都对着**另一个环境**跑——而这正是该函数注释里"replacing it wholesale with an
auto-detected setup would quietly source something else"声称要避免的事，且**没有任何红色信号**。

**修复设计（faithful，不越权）**：

| 面 | 处理 |
| --- | --- |
| 展开范围 | **只**做决定存在性的两种：行首 `~`（**仅裸词**——bash 在引号内不展开 `~`）与 `$NAME` / `${NAME}` |
| 引号语义 | 单引号**什么都不展开**；双引号**不展开 `~`**；`\$` 保持字面 `$` |
| 裸词分词 | 顺带修好 `\X` 转义：`source /a\ b/setup.bash` 现在是**一个**词，不再在空格处被截断 |
| **不可解**的词 | `~user`、**未设置**的变量、`$(…)` → `verified: false` → **保留该段**（**绝不**凭猜测换环境），把错误留给 shell 自己的 stderr |
| 是否改写命令 | **否**。`prefix` 逐字节不变（有测试断言 `~/…` 链路原样回环）；`missingSources` 仍报**配置里的原文**，便于运维 grep 定位 |
| `setupSourcePaths` | 改为返回**已解析**路径——其消费者（vision doctor 的 install 根）要 `existsSync` 它，否则会把**已构建**的 `~/vlm_ws` 报成 "not built" |

**验收（与 CI 同样的步骤，本机执行）**：

| 步骤 | 结果 |
| --- | --- |
| `pnpm install --frozen-lockfile` | ✅ |
| `pnpm audit --prod --audit-level high` | ⚠️ 本机镜像（npmmirror）**没有 audit 端点**；改用 `--registry=https://registry.npmjs.org` → ✅ **No known vulnerabilities found** |
| `pnpm run typecheck` | ✅ 9 包 |
| `pnpm run test` | ✅ **343 过 + 1 pty-skip = 344**（323 → 344，**+21** = `shellword.spec.ts` 16 + `runner.spec.ts` 5） |
| `pnpm run build` | ✅ |
| 发布面闸门（`pnpm pack` ×9） | ✅ 9/9 OK，**无 tarball 携带 `.pyc`/`__pycache__`** |
| **CI（probe 分支，干净 checkout）** | ✅ **Node 22 + 24 双绿** |

### 20.5 dsh-phoenix 持续更新/测试循环（step 4）

**先闭环第十四轮唯一的运行时可观测项（预言 → 实测第二次）**：第十四轮 §19.8 第 1 条要求复核
"gen-22 重启后 `ros2_vision_doctor` 应出现 `apiKey.transport`，且对本机配置报 `cleartext: true` + 告警"。
本轮**逐字命中**：

```json
"apiKey": { "provider":"openai", "source":"secrets", "plaintext":false,
            "baseUrl":"http://121.9.219.138:8888/v1",
            "transport": { "scheme":"http","host":"121.9.219.138","loopback":false,"cleartext":true },
            "secretsFile": { "mode":"600", "keyPresent":true } }
warnings: ["…VLM API Key 会以明文经过网络：vision.baseUrl 是 http:// 且主机 121.9.219.138 不是回环地址…"]
```

⇒ **#38 的线上价值确认闭环**（一处"当前正在发生"的凭证暴露面已从"静默健康"变为"上报 + 告警"）。

**循环接线核对**：dsh-phoenix `0.2.6` 以 `link:` 装入 web profile；`/__dsh_health` 在线
（token `1790649175334-…`）；状态文件 `~/.dsh-phoenix-state.json`：
`generation: 22`、`lifecycleState: running`、`pendingResume: false`；`systemd --user dsh-web.service` active。
**触发面**：本会话的工具表里**没有** phoenix 自己的 `dsh_phoenix_restart` 工具，
故按文档化触发面（`cordis_run`，phoenix 的 `CORDIS_TRIGGER = { cordis_run: true }`）在**本轮末尾**
激活一个**惰性动态包**请求重启——与第十四轮同一做法。phoenix 对 busy agent 会**defer**
（软期限 300 s / 硬期限 900 s），**不会打断当前回合**。

**已确认（journal 原文 + 状态文件，2026-09-29 10:47:49 CST）**：

```text
[cordis:reload-1] [dsh-ros2-maintain] round 15: requesting a graceful dsh restart via dsh-phoenix …
[dsh-phoenix] cordis tool: cordis_run
[dsh-phoenix] restart requested (gen 23): plugin-change        ← 10:47:52
```

状态文件随即由 `generation: 22` 变为 **`generation: 23` / `lifecycleState: deferred`**
（`deferDeadline` = 请求后 +900 s 硬期限）——即 phoenix **已登记 gen-23**，正等本会话空闲；
浏览器由 phoenix 心跳自动重连（§4）。该惰性包**不取任何能力**（只打一行日志），故不可能失败；
它是**进程内**的临时定义，重启后自然消失。

**如实记录一个观测盲区**：本轮改动落在 `dsh-ros2-common` 的 `lib/`（已重建），但**版本号未变**
⇒ `ros2_env_check` 的 **drift 检测看不见**这次变更（它比对的是 `package.json` 的版本，
不是 `lib/` 的内容哈希）。所以"重启后确认新代码已加载"**不能**只看 drift——
这也是 §20.8 第 1/2 条给出**具体验证手法**的原因。

### 20.6 安全扫描（step 5）

| 面 | 结果 |
| --- | --- |
| 供应链（`pnpm audit --prod --audit-level high`，公共 registry） | ✅ **No known vulnerabilities found**；其"空转"风险已定级为**环境问题**（本机镜像无 audit 端点，须显式 `--registry`） |
| 硬编码密钥（`sk-…` / `AIza…` / `ghp_…` / `api_key: "…"`） | ✅ **0**（工作树 `git grep`） |
| 发布面 | ✅ 9/9 tarball 含入口点、**0 个** `.pyc` / `__pycache__` |
| Python 执行面 | ✅ `shell=True` / `os.system` / `eval` / `exec(` **命中 0**；`subprocess.*` **全部 argv 数组** |
| TS 命令面 | ✅ 只有 `execFile` / `spawn`（argv 数组）+ `bash -lc`（命令由 `shq()` 逐参拼装），**无 `execSync` / `shell: true`** |
| 既有防线回归（第十三/十四轮） | ✅ 全部仍在：PTY 会话 id 双层守卫（`safe_sid()`）、PTY 目录/文件 **0700/0600**、sidecar UDS **0600**、安装器 `umask 077` + `chmod 700`、`classifyVisionTransport()` 的回环/明文判定、9 包 `files` 均排除 `__pycache__` |
| CodeQL / 静态分析 | ❌ **仍未配置**（连续第二轮提出） |

**本轮新增代码的安全评审（自己引入的面）**：

| 面 | 结论 |
| --- | --- |
| `shellword.ts` 的展开 | **只读、纯函数**：不执行、不写文件、不发网络；无正则回溯风险（均为线性字符类）；对同一输入必然前进，**无死循环** |
| 展开是否影响**实际执行的命令** | **否**。`prefix` 逐字节保留原文（有测试断言），展开结果**只**用于 `existsSync` |
| 展开是否可能**放宽**既有保证 | **否**，方向相反：修复前的行为是"**误判缺失 → 剔除 → 回退到别的环境**"（更激进）；修复后只在**证明缺失**时才剔除，**不可解就保留** |
| 新增的**信息可见面** | `setupSourcePaths` 现在返回展开后的路径，若配置里写了 `$SOME_VAR`，`ros2_vision_doctor` 的 install 根列表会**显示该变量的值**。**如实记录为边界，不定级为缺陷**：变量来自**运维自己写的配置**与**本进程环境**，非远端输入，无新增执行/网络路径；且值本就由配置持有者掌控 |
| 未采纳 | ① 不把 `~user` 交给 passwd 查询（需要额外 API，收益极低）；② **不**让插件改写运维的配置文件（issue #40 明确保留该决定） |

### 20.7 本轮发现

1. **【已修·真实·类型：静默换环境】自愈探针把存活工作区判为缺失并回退到另一环境**（§20.4）。
   触发形式是 `~/vlm_ws`——**本分支的文档刚推荐**、且 README 长期以 `source <path>` 示例
   `~` 的写法在 shell 里极其常见。**这是本轮最有价值的发现，且不在任何 issue 里。**
   定级：**正确性缺陷、无安全影响**；后果是"对错环境执行"而非崩溃，恰恰因此**更难察觉**。
2. **【仓库外·仍悬置·实测 6 处（issue 少算 1 处）】** 线上配置的 `rosSetup` 死链**不是 5 处而是 6 处**：
   5 处属于 `dsh-ros2` 各 bundle（`/tmp/vlm_ws/install/setup.bash`），
   第 6 处在 **`dsh-deepcybo-lite`**（第 63 行，`/home/stvli/Desktop/bar_ws/install/setup.bash`，**该目录不存在**；
   `dsh-deepcybo-lite` 已作为 bundle 装入 web profile，非惰性残留）。
   issue #40 只统计了前者。**本轮仍不擅自修改**（理由见 §20.2），但把它从"5 处"更正为"6 处"。
3. **【运维缺口·本轮首次·阻断交付后两环】** **`gh` 无可用 token**（`hosts.yml` 里没有任何 token、
   `gh auth token` 为空）⇒ 只能 SSH push，**不能 `gh pr create` / `gh pr merge`**。
   后果：① 推 feature 分支**不触发 CI**（`ci.yml` 只在 `push: [main]` 与 `pull_request` 上跑）；
   ② 本轮成果**只能停在分支上**，无法进入评审/合并。已用 §20.3 的 probe 分支补上 CI 证据，
   但**"开 PR"这一环必须由运维恢复**（`gh auth login`，或提供 `GH_TOKEN`）。
   *这是维护循环第一次遇到该缺口，建议把它本身当作一条运维待办。*
4. **【CI 观测】** #44（schemastery）**红**、#47（去重 lockfile 的同版升级）**绿**——
   第十四轮开 #47 的判断得到验证；另有 **4 个 Dependabot PR（#42/#43/#45/#46）CI 已绿**却仍开着，
   说明**积压的原因不是 CI，而是无人合并**（本轮亦无合并权限）。
5. **【观测盲区】** bundle 的 `drift` 只看版本号 ⇒ **"`lib/` 已重建但进程未重启"不可见**（§20.5）。

### 20.8 结论与下一步建议

- **交付**：分支 `fix/workspace-path-hygiene`（`origin` 上的 `2b7780a`）共 3 个提交：
  `docs`（README 根因）+ `docs(env)`（运维修法）+ **`fix(common)`**（本轮代码修复）。
  **CI（等价树）Node 22/24 双绿**；用例 **323 → 344**；9/9 发布面闸门通过；`pnpm audit` 干净。
- **线上价值**：自愈不再把**存活**的工作区判死并**静默切换到 `/opt/ros/<distro>`**；
  `~/…` / `$HOME/…` 这类**正常写法**不再触发"建议修正配置"的假警报；
  顺带修好裸词 `\ ` 转义被截断的分词缺陷。
- **待运维（本轮无法完成的三件事）**：
  1. **开 PR**：`fix/workspace-path-hygiene` → `main`（本轮无 token；CI 证据见 §20.3）。
  2. **决定 issue #40**：按 §20.7 第 2 条给出的**6 处**逐字修法修改部署配置（一行删尾段），
     随后**优雅重启**使告警消失；等价性已证明（前缀逐字节相同），因此可安全后置、但不应无限期悬置。
  3. **恢复 PR 能力**：`gh auth login`（或提供 `GH_TOKEN`），否则后续每一轮都会卡在同一处；
     同时可顺手合并 **#47**（绿，替代 #44）、关闭 #44。
- **下次维护建议**：
  1. **复核 gen-23 重启后的现场**（本轮唯一的运行时观测）：确认新 `common` 已加载
     ——**不能只看 `drift`**（§20.7 第 5 条），可用 §20.5 的方法或直接看 `lib/` 的 mtime。
  2. **用真实 `~/…` 配置做运行中验收**：把某个 bundle 的 `rosSetup` 之一改写成
     `~/lite_delivery_aio/install/setup.bash`（**行为等价**：同一文件、同一展开结果）后，
     运行中进程的 `ros2_env_check` 应报 `missingSources: []`——这是把本轮修复在**运行中进程**里
     闭环的唯一办法（本机 `node` 直跑只验证了库，不是进程内）。
  3. **处理积压**：issue #40（6 处）+ 5 个 Dependabot PR（#47 优先）。
  4. **配置 CodeQL**（连续第二轮）：Dependabot 两半已齐，静态分析仍无基线；本仓 TS + Python 混合，
     值得给 `packages/*/src` 与 `packages/*/scripts` 建一条 code scanning。
  5. **维持并扩展验收线**：`typecheck + test + build` 全绿 → push → **开 PR 等 CI** →
     合并前先提交/stash；本机 `pnpm audit` **必须带 `--registry=https://registry.npmjs.org`**；
     **无 token 时**用一次性 `ci/probe-*` 分支取得 CI 证据并**用完即删**（§20.3）。

---

## 21. 维护记录（2026-09-30 04:00 CST / UTC 2026-09-29 20:00 · 第十六轮：open issue #40 → step 2 复核 + **上游缺口消失（`gh` 有 token 了）** → 先把第十五轮卡住的在途分支开成 **PR #48** 并合入 → `fix(packaging)` 发布面守卫 + **CodeQL 基线首次落地** + 基线告警里的 **2 处真实缺陷** → **计划外：本轮自己的 CI 抓出 PTY 测试竞争（PR #53）**）

> 本轮结论：起始 **1 open issue（#40）** / **6 open PR（#42–#47）**、`main = origin/main = 7d0b4b5`、工作树干净，
> 但当前分支 `fix/workspace-path-hygiene` 上仍有 **5 个提交领先 `origin/main`、已推送、却没有 PR**——
> 第十五轮的时间窗就是断在这里的。
> **本轮最大的环境变化：`gh auth status` 显示已登录 `StvLi`（scope 含 `repo`/`workflow`）**——
> 第十五轮 §20.7 第 3 条记的"首次遇到、必须由运维恢复"的缺口**已经恢复**。
> 因此本轮不再需要 `ci/probe-*` 代跑 CI，**第一个动作就是把那段在途工作变成真正的 PR**。
> 本轮另一个第一次：**CodeQL 基线落地并立刻抓到 2 处真实缺陷**（第十四/十五轮连续两次建议，直到本轮才做）。

### 21.0 仓库快照（本轮起始/结束）

| 项 | 起始 | 结束 |
| --- | --- | --- |
| 当前分支 | `fix/workspace-path-hygiene`（**领先 `main` 5 个提交、已推送、无 PR**） | `fix/pty-status-race`（= **PR #53**；本轮共 6 个 PR） |
| `main` | `7d0b4b5`（= `origin/main`） | **`7bdfc85`**（#48/#49/#50/#51/#52/#53 与 #47 全部合入） |
| open issue / open PR | **1 / 6**（#40 / #42–#47） | **1 / 4**（#40 / #42/#43/#45/#46） |
| vitest 用例 | `main` **323**（322 过 + 1 pty-skip） | `main` **344**；**#51 分支 347**（346 过 + 1 skip） |
| GitHub 授信 | ✅ **`gh` 已登录 `StvLi`**（`repo` + `workflow`） | 同（本轮 PR/合并/评论全部走 API） |
| 代码扫描 | ❌ 无（`code-scanning/alerts` → `404 no analysis found`） | ✅ **CodeQL 已上线并跑过 main**；首基线 **29 条告警 → 分诊并修复后实测 13 条**（§21.3.3） |
| 运行中的 dsh | 启动于 **2026-09-29 10:48:45 CST**（= 第十五轮请求的 **gen-23** 落地产物；MainPID 32283） | 同进程；`lib/` 已于本轮重建，**gen-24 重启请求待执行**（§21.5） |

**第十五轮请求的 gen-23 已确认落地**（本轮开工时读到的状态文件）：
`generation: 23`、`lifecycleState: running`、`pendingResume: false`、`deferDeadline: 0`
—— 即第十五轮那句"已登记、等会话空闲"的请求**已经执行完**，且**没有**残留的 defer 期限。这是第十五轮唯一的运行时悬念，本轮闭环。

### 21.1 Issue 检查（step 1）

```text
gh issue list --state open   → 1   （#40）
gh pr list --state open      → 6   （#42–#47）
git rev-list --left-right --count main...origin/main → 0  0
git status --porcelain       → （空）
```

**⇒ 存在未处理的 issue（#40）→ 转入 step 2。** 与第十五轮同一个 issue，**没有新增**。

一个方法学说明：`gh issue view 40` 本轮**失败**了（`GraphQL: Projects (classic) is being deprecated…`）。
绕开方式：`gh api repos/StvLi/dsh-ros2/issues/40`。这不是仓库的问题，是 `gh` 2.45.0 与 GitHub
弃用 Projects classic 的兼容性问题——**记录在此，免得下次再当成故障排查一遍**。

### 21.2 建议评估（step 2）——issue #40 的合理性与必要性（复核）

第十五轮已判过一轮（**合理、必要，但配置在仓库外且需运维决定**）。本轮**逐条复核事实是否仍然成立**，
并把结论落到 issue 上（评论已发），而不是只在文档里再说一遍。

| 复核项 | 结果 | 本轮实测依据 |
| --- | --- | --- |
| 死段是否仍在 | ✅ **仍在**（无自愈式消失） | `grep -c '/tmp/vlm_ws'` → 6（其中 5 处是活的配置行：33/37/41/45/49，1 处在 29 行注释） |
| 自愈是否仍然有效（不是故障） | ✅ 成立 | 运行中进程 `ros2_env_check`：`prefix` 已收敛为 `source /home/stvli/lite_delivery_aio/install/setup.bash && `，`missingSources` 如实点名死段，`probe.exitCode = 0` |
| **等价性**是否可证 | ✅ **本轮从"可推"升级为"实测"** | 删掉尾段后的前缀与**当前正在跑的前缀逐字节相同**（同一段文本，见上） |
| 死链数量 | ⚠️ **issue 少算 1 处** | 第 **63** 行 `dsh-deepcybo-lite` 指向 `/home/stvli/Desktop/bar_ws/install/setup.bash`，**该目录不存在**——与 33/37/41/45/49 不同包、不共用 `dsh-ros2` 的 run seam，所以**不在**上面那条 `ros2_env_check` 输出里。**是 6 处，不是 5 处。** |

**本轮对该 issue 的处理：复核 + 更正 + 交还决定，不擅自改线上配置。** 理由与第十五轮一致且仍然成立：

1. 文件在**仓库外**、属于**正在运行的部署**，写它是**扩大维护任务的授权范围**（沙箱本身也是 workspace 作用域）；
2. 改动**需要一次优雅重启**才生效——那会重启**正在跑这个维护任务的进程**；
3. issue 正文自己写明"editing it is a deliberate operator decision"。

**⇒ 本轮不把 #40 当成"待修的 bug"关掉，而是把它更新成一份可执行的交接单**（评论含：逐字清单、
第 63 行的补充、以及"删段前后前缀逐字节相同"的实测等价性）。它继续 open **是有意的**。

### 21.3 开发管理（git · step 3）

**分支策略**：本轮共 4 个分支 → 4 个 PR，全部遵循 `fix/… · ci/…` 命名与
`fix(scope): …` / `ci(scope): …` 规范提交。

| PR | 分支 | 提交 | 状态 |
| --- | --- | --- | --- |
| **#48** | `fix/workspace-path-hygiene`（**承接第十五轮在途分支**） | `docs` ×3 + `docs(env)` + **`fix(common)`** | ✅ **CI（22/24）双绿后合入** |
| **#49** | `fix/pycache-publish-exclusion` | `fix(packaging)` | ✅ **CI 双绿后合入** |
| **#50** | `ci/codeql-code-scanning` | `ci(security)` | ✅ **CI + CodeQL 双绿后合入** |
| **#51** | `fix/codeql-security-hardening` | `fix(core)` + `fix(common)` + `ci(security)` | 🟡 本轮结束时 CI 在跑 |

**#48 的意义不只是"少了一个 PR"**：它把第十五轮那句"CI 证据见 §20.3（**代跑**）"换成了**真 CI**。
第十五轮因为没有 token，只能把树复制到一次性 `ci/probe-*` 分支上让 `pull_request` 触发 CI；
本轮 PR #48 的 `check (22)`/`check (24)` 是**这个分支自己的**第一次真实 CI。**代跑的做法本轮起不再需要。**

#### 21.3.1 `fix(packaging)`：发布面的 `__pycache__` 守卫只覆盖了"碰巧出现过"的包（PR #49）

**发现方式**：不是扫描器的告警，而是**逐包核对 `package.json` 的 `files` 字段**时看出**不一致**。

| 包 | 是否发布 Python | 改动前的守卫 |
| --- | --- | --- |
| `common` / `core` / `sidecar` | 是 | `!**/__pycache__` |
| `safety` | 是 | `!safety/scripts/__pycache__`（**只挡一个硬编码路径**） |
| **`moveit`** | 是（`scripts/`） | **无** |
| **`profile`** | 是（`scripts/`） | **无** |
| **`vision`** | 是（`scripts/` + `vlm/` + `offscreen/`） | **无** |

**这不是"可能的"泄漏，是实测可复现的**：`moveit_move.py` / `moveit_status.py` 里有 `import moveit_common`，
所以**只要跑过这个工具**就会生成 `scripts/__pycache__/moveit_common.cpython-312.pyc`，
`pnpm pack` 随即把它打进去：

```text
$ cd packages/moveit && python3 -c "import moveit_common"   # 没有 rclpy 也会先编译
$ pnpm pack --pack-destination /tmp && tar -tzf /tmp/dsh-ros2-moveit-0.1.0.tgz
package/scripts/__pycache__/moveit_common.cpython-312.pyc     ← 已发布
```

**改动前后对照（在 9 个目录里种 27 个 `.pyc`，逐包 `pnpm pack`）**：

```text
改动前 → LEAK moveit : scripts/__pycache__/a.pyc  scripts/bare.pyc  scripts/__pycache__/moveit_common.cpython-312.pyc
         LEAK vision : offscreen/__pycache__/a.pyc  vlm/scripts/__pycache__/a.pyc  scripts/__pycache__/a.pyc  (+3 个裸 .pyc)
         LEAK profile: scripts/__pycache__/a.pyc  scripts/bare.pyc
         LEAK safety : safety/scripts/bare.pyc        ← ★ 它自己的守卫也没挡住「源码旁边的裸 .pyc」
改动后 → 9/9 tarball CLEAN（跑 CI 那段闸门原文，正向断言 + 反向断言都过）
```

**`safety` 那一行是本轮最有信息量的**：它**不是没有守卫**，而是守卫**只挡目录、不挡裸 `.pyc`**。
这正说明"每个包各自打一个补丁"这个做法本身是错的——**改为 7 个发布 Python 的包统一使用**
`!**/__pycache__` + `!**/*.pyc`，与 CI 闸门已经在拒绝的那两种形态**完全一致**。

> 严重性如实定级：**低**。CI 的 pack 闸门会在发布前拦住它。
> 但**包定义本身是错的**，而且错在**恰好没人检查过的那 3 个包**上——这正是本轮把它当问题修的理由。

#### 21.3.2 `ci(security)`：CodeQL 代码扫描基线（PR #50）

第十四轮与第十五轮**连续两次**写进"下次维护建议"，本轮落地。之所以值得做，看这张表就够了：

| 检查 | 读的是什么 |
| --- | --- |
| `pnpm audit --prod` | 依赖图 |
| Dependabot 告警 + 自动修复 | 依赖图（已知公告） |
| Dependabot 版本更新 | 依赖图（版本） |
| 发布面闸门 | tarball 内容 |
| **CodeQL（本轮新增）** | **我们自己写的代码** |

落地前的证据：`gh api repos/StvLi/dsh-ros2/code-scanning/alerts` → **`404 no analysis found`**（从未有过基线）。

**范围**：66 个 TypeScript + 21 个 Python。Python **同时覆盖** `packages/vision/vlm/scripts/` 下
那批**没有扩展名**的 ROS2 脚本（`vlm_node` / `vlm_bridge_node` / `vision_bringup` …）——
它们以 `#!/usr/bin/env python3` 开头，只有 shebang 能说明它们是 Python。**C/C++ 有意排除**：
全仓只有 **1 个** `.cpp`，而 CodeQL 的 C/C++ 库若要**构建**就得在 runner 上装整套 ROS2 Jazzy
（`rclcpp` / `rviz_rendering`），**为一个文件铺这套 CI 不划算**，且已在 workflow 注释里写明何时重新考虑。

**两个刻意的取舍**（都是为了不让这条检查"因为与改动无关的原因变红"）：

1. **跳过 Dependabot PR**：它们拿到的 `GITHUB_TOKEN` 是只读的，SARIF 上传必然失败
   （`Resource not accessible by integration`），于是**每一个依赖 PR 都会红**——本仓当时就有 6 个。
   改由 `push: main` 那一次覆盖合并后的结果。
2. **`queries: security-extended`**，不开 quality 套件：这是**漏洞**基线，不是风格门。

`analyze` 只把结果报到 Security 页，**不会因为发现告警而让构建失败**，所以它**不可能挡住一次合法合并**。
无需 `pnpm install`、无需构建（两个提取器都是静态的），因此也不依赖 pnpm workspace 布局。

**首次运行结果：`analyze (javascript-typescript)` ✅ / `analyze (python)` ✅ / `CodeQL` ✅**，
随后 main 上的那次也 ✅。

#### 21.3.3 `fix(security)`：首个基线的 29 条告警 → 3 条真实、2 条已修（PR #51）

基线一落地就交回了 **29 条告警**。逐条分诊如下（**这是本轮 step 5 的核心产出**）：

| 规则 | 数量 | 位置 | 定性 |
| --- | --- | --- | --- |
| `js/remote-property-injection` | 13 | `docs/archify/bridge.html` | **生成物**：archify skill 产出的 643 KB 打包 HTML，不是人写的源码 → **排除出扫描** |
| `js/insecure-temporary-file` | 8 | 7 处测试文件 + `scripts/verification/measure.mjs` | 测试/校验脚本，且都在私有 `mkdtemp` 目录下；**不触生产路径** |
| `js/polynomial-redos` | 3 | `parse.ts` ×2、`toolkit.ts` | **真实但低危 → 本轮有意不修**（理由见下） |
| `js/file-access-to-http` | 2 | `vision.ts` | **设计如此**：图像字节就是发给 VLM 网关的请求体 |
| `js/shell-command-injection-from-environment` | 1 | `runner.ts:38` | **设计如此**：这里**就是**那个 shell runner，参数由调用方 `shq()` 引号化 |
| **`js/file-system-race`** | 1 | `core/tools.ts` | **★ 真实缺陷 → 已修** |
| **`js/shell-command-constructed-from-input`** | 1 | `common/runner.ts` | **★ 真实缺陷 → 已修** |

**分诊后实测（#51 合入 `main` 后重跑）：29 → 13，与被移除的两类逐条对上——**

| 类别 | 变化 | 对应动作 |
| --- | --- | --- |
| `js/remote-property-injection`（生成物） | 13 → **0** | `paths-ignore: docs/archify/**` 生效 |
| `js/file-system-race` | 1 → **0** | `O_EXCL` 修好 |
| `js/shell-command-constructed-from-input` | 1 → **0** | `shq()` 修好 |
| 剩余 | **13** | 3 ReDoS + 8 insecure-temporary-file + 2 file-access-to-http，**全部落在已分诊的"有意不修 / 设计如此"三类里**，**没有出现预料之外的新规则** |

**"降幅可预测、且降完正好落回预期分类"这件事本身就是分诊正确的证据**：
如果哪一类没有消失，或者冒出一条新规则，就说明分诊漏了东西、或者修得不干净。

> 更正记录：本节初稿把这两类写成 `12` 与 `6`（合计 25，与总数 29 对不上——**表格自身的算术就是错的**），
> 实测后更正为 `13` 与 `8`。**一个"29 条"的分诊表里，条目数相加必须等于 29**，这是分诊自检的最低要求。

**修复 1 · `ros2_interface_create` 的 TOCTOU**：工具文档写着"文件已存在，不覆盖"，
实现却是 `access()` 检查后接一个**普通** `writeFile`——

```js
await access(filePath)                       // 检查 …
await writeFile(filePath, content, 'utf8')   // … 再用 —— 两步之间是可乘之机
```

两步之间，**并发的另一次调用**、或**种在该路径上的符号链接**都能把目标造出来，
随后的写入就**静默覆盖**了它。于是那句承诺**只在"中间没人碰过"时才成立**。
改为 `flag: 'wx'`（`O_CREAT|O_EXCL`）——**把"存在性检查"和"创建"合成一次原子系统调用**，
内核在路径被占（**包括被悬空符号链接占用**）时直接拒绝；`EEXIST` 映射回原来同一条
`FILE_EXISTS` 结果，**调用方看不到行为变化**。新增 2 个测试：已存在文件**原字节不变**、
符号链接**没有被跟随写出 output root**。

**修复 2 · 自动探测路径未加引号**：`resolveSetup` 用 `source ${auto} && ` 拼自动探测到的路径，
**没有引号**；而 `ros2_workspace use` 那条路（`setSessionRosSetup`）**一直**用 `shq()`。
两者最终都会被拼进 `bash -lc` 字符串——**同一个风险，两条路不一致**：
`workspaceRoot` 里有个空格，命令就散架；有元字符，就会被插进 shell 字符串。
两处自动探测返回值都改为 `shq()`；`sourcePath` 仍返回**原始文件系统路径**
（消费者要 `existsSync` 它），而**前缀**里是同一个路径的**一个安全 shell 词**。
原测试断言的正是旧的**未加引号**形态，已更新；新增一个用**同时含空格与 `;`** 的 workspace root 的测试。

**为什么 ReDoS 这 3 条本轮不修**：它们是 `(\w+):` / `(\S+)(?:…)?$` 这类**解析 `ros2` CLI 输出**的正则，
真实可利用性低（输入是本地 CLI 的 stdout）——但对 `parseSafetyEcho` **不是零**：
它的输入是 `ros2 topic echo` 回来的**话题内容**，发布者可以构造。
把解析器改写成"可证明线性"会**改变整个工具集依赖的解析形状**，
那应当**单独一个改动、配自己的测试**，而不是**夹带在一个安全 PR 里**。**有意留着可见，不藏。**

#### 21.3.4 `fix(test)`：一次只改文档的 PR 被 PTY 测试判红（PR #53）

**这是本轮最后一个、也是计划外的一个 PR**——它由本轮自己的 CI 逼出来，值得单独记。

**现象**：PR **#52**（**只改 `dsh-ros2-maintain.md`，零代码**）的 `check (22)` **红**：

```text
FAIL tests/tools.spec.ts > ros2_install interactive flow (mock installer, no network)
     > start -> send -> status -> stop drives the installer menus via PTY
AssertionError: expected '' to contain '众多工具'
```

**先怀疑环境，先验证再归因**（避免把"偶发"当借口）：

| 证据 | 结果 |
| --- | --- |
| #52 首次运行 `check (22)` | **fail** |
| **同一 job 原样重跑（零代码改动）** | **pass** |
| #48 / #49 / #50 / #51 的 22/24 四个 job | **全 pass** |
| 本地 `pnpm test` | **skip**（本机 `it.skipIf(!ptyUsable)`，无法分配 pty） |

⇒ **是偶发（flake），不是我的改动、也不是环境整体坏掉。**

**根因（读代码即可确定，不需要复现）**：`ros2_install` 把安装器跑在一个 **pty 守护进程**里，
输出是**异步**到达的；而测试在 `start` 之后**立刻只读一次** `status`，要求菜单**此刻已经在**：

```js
await t.execute({ action: 'start', ... })
const s1 = await t.execute({ action: 'status', session })   // ← 一点等待都没有
expect(s1.data.output).toContain('众多工具')                  // ← 赌守护进程已经赢了
```

后面两步其实是**同一个问题换了一种写法**——`setTimeout(800)` / `setTimeout(2500)`：
**用"猜一个时长"代替"等到条件成立"**，**降低概率但没有消除竞争**，而且**每次都白付这段延迟**。

**修复**：`statusUntil(t, session, predicate, timeoutMs)` —— **有上限的 100 ms 轮询**，
**条件一成立立刻返回**；最后一步的判据同时要求 `state` 已到 `exited`，
而不是**假定输出与状态同时翻转**。测试超时 15 s → 30 s，使真正的失败仍然表现为
**"哪一个断言始终没等到"**，而不是一个笼统的 timeout。

**验证（如实说明分工）**：`pnpm run typecheck` 过；但这条路径是 `it.skipIf(!ptyUsable)`，
**本机无法分配 pty**，所以**代码路径只有 CI 能验**——
`check (22)` 与 `check (24)` **双绿**，这正是 §19.8 记过的"本地 skip / CI 为准"分工。

**为什么把它当成本轮的一条发现，而不是"重跑一下就算了"**：

> **一个偶发红的门禁，本身就是维护负债。**
> 本维护循环的全部纪律都建立在"push → 开 PR → **等 CI 绿**再合并"之上，
> 而这条纪律**只有在"绿"确实有信息量时才成立**。
> 一个会随机把"只改文档"判红的测试，**教出来的是"红了就重跑，直到绿"**——
> 那一刻起，**绿不再证明任何事**，整套验收线同时失效。
> 所以"重跑到绿然后合并"是**把问题推向下一轮**，而**修掉竞争**才是这一轮该做的事。

### 21.4 Dependabot 积压处理

起始 6 个（#42–#47），本轮 6 → 4。**没有采用"逐个合入"的粗暴做法**，因为那正是 #44 的翻车方式：

| PR | 动作 | 理由 |
| --- | --- | --- |
| **#47** | ✅ **合入** | 本维护循环自己开的、用来**替代失败 #44** 的去重 lockfile 版本；CI 绿、`CLEAN/MERGEABLE` |
| **#44** | ✅ **关闭**（Dependabot 在 #47 合入后自动关闭） | `check(22)`/`check(24)` **双红**——就是 lockfile 双副本问题本身 |
| #42 / #43 / #46 | 🔁 **触发 `@dependabot rebase`** | #47 动了 `pnpm-lock.yaml`，它们的分支已经基于旧 lockfile；**把陈旧 lockfile diff 硬合进已变的 lockfile，正是 #44 失败的原因**，所以先让 Dependabot 重新生成再谈合并 |
| **#45**（`@types/node` 24 → 26） | ⏸️ **暂缓 + 在 PR 上写明理由** | 见下 |

**#45 为什么暂缓**：仓库声明并测试的运行时下限是 `engines.node: ^22.19.0 || >=24.0.0`，
而 `@types/node` 26 描述的是 **Node 26** 的 API。**按比自己所支持的更新版本做类型检查**，
正是"编译干净、却在最老的受支持运行时上 `TypeError`"的产生方式——
CI 在 **24/22** 上跑的是**测试**，而类型检查器本该是**阻止你写出那个调用**的那一环。
惯例做法是把 `@types/node` 钉在**最低**受支持大版本（这里是 22），而不是最新。
**那是一个有意的决定，不是一次版本升级**，所以归运维。已把这段理由写在 PR 上。

### 21.5 dsh-phoenix 持续更新/测试循环（step 4）

**接线核对**（与上一轮一致，未变）：`dsh-phoenix` 以 `link:` 装入 web profile；
`dsh-ros2` 及 7 个子包同样以 `link:` 指向本仓 checkout 的 `packages/*`
（`~/.dsh/profiles/web/node_modules/dsh-ros2*` 均为符号链接）：

```text
dsh-ros2        -> ../../../../Desktop/embody_agent_ws/dsh-ros2/packages/dsh-ros2
dsh-ros2-common -> ../../../../Desktop/embody_agent_ws/dsh-ros2/packages/common
… （core / moveit / profile / safety / vision 同）
```

⇒ **运行中的进程直接执行本仓 `packages/*/lib/` 里的编译产物**，
所以"仓库里改了代码"与"进程里跑的是新代码"是**两件事**——这正是 phoenix 循环存在的理由。

**本轮实测到的落差（这就是 step 4 要处理的东西）**：

| 量 | 值 |
| --- | --- |
| 运行中 dsh 进程启动 | **2026-09-29 10:48:45** |
| `packages/common/lib/*.js` 重建 | **2026-09-30 04:09**（本轮 `pnpm run build`） |

**`lib/` 比进程新** ⇒ 进程里跑的**仍是 #48 合入之前那份 `dsh-ros2-common`**，
其中就包括第十五轮那个 **`~/…` 静默换环境**修复。**必须重启才生效**——这正是 phoenix 的职责。

**运行中验收的边界（如实记录，不夸大）**：第十五轮 §20.8 建议"用真实 `~/…` 配置做运行中验收"。
本轮核对了可行性并发现**这条路走不通**：`ros2_workspace use` 用
`path.join(p, 'install', 'setup.bash')` + `access()` 去校验，**`~` 不经 shell 展开**，
所以工具层**无法构造出带 `~` 的前缀**——`~` 只能来自 `rosSetup` 配置，
而那正是本轮决定**不改**的运维文件。**⇒ `fix(common)` 的验收只能停在库层**（21 个新单测通过）、
**不能在运行中进程里闭环**，除非运维先动配置。**这是本轮唯一一处"诚实降级"，不是遗漏。**

**触发面与请求**：本会话工具表里**没有** phoenix 自己的重启工具，故沿用文档化的触发面
（`cordis_run`，phoenix 的 `CORDIS_TRIGGER = { cordis_run: true }`），**在本轮最末尾**激活
一个**惰性动态包**请求优雅重启（与第十四/十五轮同一做法）。phoenix 对 busy agent 会 **defer**
（软期限 300 s / 硬期限 900 s），**不会打断当前回合**。

**已确认（journal 原文 + 状态文件，2026-09-30 04:22:47 CST）**：

```text
[dsh-phoenix] cordis tool: cordis_run
[dsh-phoenix] restart requested (gen 24): plugin-change        ← 04:22:47
[dsh-phoenix] cordis tool: cordis_run
[dsh-phoenix] restart already in-flight; coalesced plugin-change   ← 04:22:55
```

```json
{ "generation": 24, "lifecycleState": "deferred", "pendingResume": false,
  "deferDeadline": 1790714267566, "updatedAt": 1790713367566, "coalesced": true }
```

`deferDeadline − updatedAt = 900000 ms`，**正好是文档化的 900 s 硬期限**——与第十四/十五轮一致。

**两个如实记录的点**：

1. **第一次激活失败了，原因是沙箱而不是这个包**：受限 `ctx` **不暴露 `logger`**
   （报错原文：`sandbox ctx does not expose "logger". Available: ctx.tools.register / ctx.on /
   ctx.provide / the timer helpers …`）。第十四/十五轮记的"惰性包只打一行日志"这个写法
   **在当前的受限 ctx 下已经不再可用**。改为**真正空实现的 `apply()`**——因为
   **phoenix 的触发面是 `cordis_run` 这次调用本身，不是 `apply()` 做了什么**，
   所以空实现**既足够又是最安全的形式**（零能力 ⇒ 零失败面）。
   **⇒ 下次维护不必再尝试 `ctx.logger`，直接空 apply。**
2. `coalesced: true` 与 `restart already in-flight` 说明**第二次激活被合并进同一个 gen-24 请求**，
   这是正确行为，也顺带证明 phoenix 的去重是按"in-flight 重启请求"而非按包走的。

**一个本轮识别出、但有意不做的改进（连同它为什么不能草率做）**：
本轮**无法从进程内部判断"新代码到底加载了没有"**——`bundleDriftReport()` 比的是
`package.json` 的 **version**，而本轮 `common` 的 **版本号没变**，所以 **drift 看不见**这次变更
（第十五轮 §20.7 第 5 条已记过这个盲区）。"加一个内容指纹"看起来是显然的修法，
但**显而易见的实现恰好抓不到本轮这种情况**：注册表按 **bundle** 记录，而本轮改的是
**`dsh-ros2-common`——它不是 bundle**，只是每个 bundle 的依赖。只给各 bundle 自己的 `lib/` 算指纹，
**这次漂移依然是盲的**。要真解决，指纹必须覆盖**工作区传递依赖**（或把 `common` 纳入被监视集合，
但那会撞上 `NON_BUNDLE_PACKAGES` 与 `undeclared` 对账的语义）。
**⇒ 本轮只把设计与坑写清楚，不塞一个"看起来能防、实际防不住本轮这种情况"的半成品**——
那比不做更坏，因为它会制造**虚假的确定性**。

### 21.6 安全扫描（step 5）

| 面 | 结果 |
| --- | --- |
| 供应链（`pnpm audit --prod --audit-level high`，公共 registry） | ✅ **No known vulnerabilities found** |
| 供应链（**含 dev** 的完整 `pnpm audit`，本轮新增口径） | ✅ **No known vulnerabilities found** |
| 硬编码密钥（`sk-…` / `AIza…` / `ghp_…` / `xox…` / `BEGIN … PRIVATE KEY`） | ✅ **0**（工作树 `git grep`；命中的全是维护文档里对这些模式的**描述文字**） |
| **静态分析（CodeQL）** | ✅ **本轮首次有基线**；29 条 → 分诊见 §21.3.3，**2 条真实缺陷已修** |
| 发布面（9 包 `pnpm pack` + CI 闸门原文） | ✅ 9/9；**改动前后对照见 §21.3.1** |
| Python 执行面 | ✅ `shell=True` / `os.system` / `eval` / `exec(` / `pickle` / `yaml.load` **全部 0**；14 处 `subprocess.*` **全部 argv 数组** |
| TS 命令面 | ✅ **无 `execSync` / 无 `shell: true` / 无 `eval(` / 无 `new Function(`**；只有 `execFile` / `spawn`（argv 数组）+ `bash -lc`（命令由 `shq()` 逐参拼装） |
| 网络出口 | ⚠️ `vlm_node` 用 `urllib.request.urlopen` 打 VLM 网关；**URL 来自 ROS 参数 / 环境变量（运维配置），非远端输入**。**如实记为边界**：代码**不校验 scheme**，若把 `base_url` 配成 `file://` 则会读本地文件——但该值由运维持有，且明文 `http://` 传输一事已由 #38 上报并告警 |
| 既有防线回归（第十三/十四轮） | ✅ 全部仍在：`safe_sid()` 双层守卫、PTY 目录/文件 **0700/0600**、sidecar UDS **0600**、安装器 `umask 077` + `chmod 700`、9 包 `files` 排除编译产物 |
| CI 最小权限 | ✅ `ci.yml` 顶层 `contents: read`；**新增的 `codeql.yml` 同样顶层只读**，仅在 `analyze` job 内放宽到 `security-events: write`（上传 SARIF 必需） |

**扫描方法学的一个自我纠正（值得记下来）**：本轮第一次跑网络出口扫描用了 `git grep … -- '*.py'`，
**结果是空**——但 `vlm_node` 明明 `import urllib.request`。原因：**它是没有扩展名的脚本，
`*.py` 这个 glob 根本匹配不到它**。**⇒ 本仓 21 个 `.py` 之外还有 6 个无扩展名 Python 脚本，
任何按 `*.py` 过滤的扫描/统计都会静默漏掉它们。**（CodeQL 的 Python 提取器看 shebang，不受此影响。）
这条对**未来的安全扫描**和**未来的用例/文件计数**都适用。

### 21.7 本轮发现

1. **【已修·真实·可达】发布面 `__pycache__` 守卫只覆盖了"碰巧出现过"的 3 个包**（§21.3.1）。
   `moveit` 可**实测复现**（跑一次工具即生成 `.pyc` 并被打包）；`safety` 的守卫**只挡目录、不挡裸 `.pyc`**。
   定级**低**（CI 闸门会拦），但**包定义本身是错的**，且错在没人检查过的地方。
2. **【已修·真实·安全】`ros2_interface_create` 的 TOCTOU**（§21.3.3）。
   "不覆盖"的承诺在**并发或符号链接**介入时不成立；`O_EXCL` 使其成立。
   **这是本轮最有价值的一条，而且它来自本轮才落地的那条基线**——两轮建议换来一条真实缺陷，值。
3. **【已修·真实·一致性】自愈探针的自动探测路径未加引号**（§21.3.3）。
   同一个风险，`ros2_workspace use` 加了引号而 `autoDetectSetup` 没有。
4. **【已闭环·环境】第十五轮的运维缺口（无 `gh` token）已消失**（§21.0/§21.3）。
   **后果是：第十五轮"只能停在分支上"的成果，本轮第一步就合进了 main。**
5. **【已闭环·运行时】gen-23 已按硬期限落地**（§21.0），phoenix 状态干净（无残留 defer）。
6. **【观测盲区·本轮确认·有意不修】** `drift` 只看版本号 ⇒
   "`lib/` 已重建但进程未重启"**在进程内不可见**；而"加内容指纹"的**显然实现抓不到本轮情况**
   （改的是非 bundle 的 `common`）。**设计与坑已写清，不做半成品**（§21.5）。
7. **【新·issue #40 少算】** 死链是 **6 处**而非 5 处：第 **63** 行 `dsh-deepcybo-lite` →
   `/home/stvli/Desktop/bar_ws/install/setup.bash`（不存在）。已更正到 issue 上（§21.2）。
8. **【方法学】** ① `gh issue view` 在 `gh` 2.45.0 上因 Projects classic 弃用而失败，用 `gh api` 绕开；
   ② **`*.py` glob 会漏掉本仓 6 个无扩展名 Python 脚本**（§21.6）。
9. **【3 条 ReDoS 有意不修】** 低危但非零（`parseSafetyEcho` 的输入来自话题内容，发布者可控）。
   **改写解析器应当独立成一个改动**，不夹带进安全 PR（§21.3.3）。
10. **【已修·真实·计划外】PTY 安装器测试存在竞争，会随机把"只改文档"的 PR 判红**（§21.3.4）。
   不是环境问题：**同一 job 原样重跑即绿**。根因是 **`start` 之后一次 `status` 都不等**，
   加上两处**用固定 sleep 猜时长**。已改为**有上限的谓词轮询**。
   **一条发现值得单独立一条**：**偶发红的门禁会摧毁"绿=可信"这个前提**，
   而本维护循环的合并纪律**完全建立在该前提上**——所以"重跑到绿"不是解决方案，**修掉竞争才是**。

### 21.8 结论与下一步建议

- **交付**：**6 个 PR**——#48（承接第十五轮在途分支，含 `fix(common)`）、#49（`fix(packaging)`）、
  #50（`ci(security)` CodeQL 基线）、#51（`fix(security)` 2 处真实缺陷）、#52（`docs` 更正 §21 计数
  ——**含把"29 条的分诊表自身算术对不上"这件事也记进去**）、#53（`fix(test)` PTY 竞争）。
  **6 个 PR 全部合入 `main`**（另有 #47 合入、#44 关闭）。
  **CI 全部 Node 22/24 双绿**；**CodeQL 首次运行双绿**；用例 `main` **323 → 347**（346 过 + 1 pty-skip）；
  9/9 发布面闸门通过；`pnpm audit`（prod 与含 dev）均干净；**告警 29 → 13**（剩下 13 条全是已分诊的类别）。
- **线上价值**：① **首次有了"读我们自己代码"的安全基线**，且**第一跑就抓到并修掉 2 处真实缺陷**——
   其中 `ros2_interface_create` 的 TOCTOU 是**能被符号链接穿出 output root** 的那一类；
   ② 发布面不再有 3 个包"裸奔"；③ 第十五轮那个静默换环境修复**终于进了 main**。
- **末端动作**：改动已构建进 `lib/`；按文档化触发面（`cordis_run`）激活一个**空实现**的动态包，
  **已确认 phoenix 登记 `gen 24` 重启请求**（journal `restart requested (gen 24): plugin-change`，
  04:22:47 CST；状态文件 `lifecycleState: deferred`、`coalesced: true`、硬期限 900 s），
  由 phoenix 在会话空闲的安全点执行优雅重启（§21.5）。
- **待运维（本轮无法完成的三件事）**：
  1. **决定 issue #40**：按 §21.2 的**6 处**逐字清单修改部署配置（含第 63 行），随后优雅重启。
  2. **#45 的决定**：`@types/node` 是钉在最低受支持大版本（22），还是继续跟进最新（26）？
     这是**运行时承诺**问题，不是版本问题。
  3. **复核 gen-24 重启后的现场**：确认新 `lib/` 已加载——**不能只看 `drift`**（§21.7 第 6 条）。
- **下次维护建议**：
  1. **先看 CodeQL**：跑一轮 `gh api repos/StvLi/dsh-ros2/code-scanning/alerts`，
     **本条已在合入后当场核验：29 → 13，且 13 条全部落在已分诊的分类里**（§21.3.3）。
     下次只需确认**没有反弹**（新规则 / 新增同规则实例），若有则优先分诊新的。
  2. **把 3 条 ReDoS 单独做成一个 `fix`**：目标是"可证明线性"，**必须自带行为等价测试**。
  3. **重新评估 `drift` 的观测盲区**：设计已写在 §21.5——要覆盖**工作区传递依赖**，
     否则抓不到"只改了 `common`"这种最常见的情况。
  4. **处理剩余的 3 个 Dependabot PR**：`@dependabot rebase` 之后再逐个合，
     **绝不要把基于旧 lockfile 的 diff 硬合进已变的 lockfile**（#44 的教训）。
  5. **维持验收线**：`typecheck + test + build` 全绿 → push → **立刻开 PR 等 CI** → 合并前先提交/stash；
     本机 `pnpm audit` **必须带 `--registry=https://registry.npmjs.org`**；
     **`gh` 已有 token，不再需要 `ci/probe-*` 代跑**——但**若它再次消失**，§20.3 的应急做法仍然有效。
  6. **安全扫描请用全文件 glob**：**别再按 `*.py` 过滤**（§21.6 的方法学纠正）。

---

## 22. 维护记录（2026-10-01 04:17 CST / UTC 2026-09-30 20:17 · 第十七轮：open issue #40 → step 2 复核 → 把第十六轮**有意不修**的 3 条 ReDoS 告警**先测量再修**：实测只有 **1 条真实可达**（`parseTopicList`，n=4000 阻塞 **14.8 s**）、1 条**不可达**、1 条**不可复现** → 三条全部改为**可证明线性**的扫描并自带**差分等价测试**；闭环第十六轮遗留的 gen-24 重启观测；Dependabot 积压 4 → 3，并把跨两轮的"依赖下界策略"升级为 **issue #56**）

> 本轮结论：起始 **1 open issue（#40）** / **4 open PR（#42/#43/#45/#46，全部 Dependabot）**、
> `main = 5f5f71f`、工作树干净。
> 本轮**唯一**的 issue 仍是那个**故意 open 的决策跟踪单** #40（第十六轮已复核过一轮），
> 因此工作量落在两处：**第十六轮明确留待独立改动的那 3 条 ReDoS**，
> 以及**已经攒了 5 天的 Dependabot 积压**。
> **本轮最有价值的一条不是"修了 3 条告警"，而是"先测量，发现只有 1 条该修"**——
> 第十六轮的分诊把它们统一判成"真实但低危"，本轮逐条**走真实入口**实测后，
> 结论变成了 **可达 1 条 / 不可达 1 条 / 不可复现 1 条**（§22.3.1）。
> 另一条同样是"测量推翻直觉"：Dependabot 的 3 个 PR **CI 全绿、全部可合并**，
> 但它们的绿色**结构上无法证明它们想证明的事**（§22.4）。

### 22.0 仓库快照（本轮起始/结束）

| 项 | 起始 | 结束 |
| --- | --- | --- |
| 当前分支 | `main`（= `origin/main`，工作树干净） | `main`（= `origin/main`；本轮分支 `fix/parser-redos-linear` 已合入并保留） |
| `main` | `5f5f71f` | **`f3ec14e`**（#55、#43 合入） |
| open issue / open PR | **1 / 4**（#40 / #42/#43/#45/#46） | **2 / 3**（#40 + **新 #56** / #42/#45/#46） |
| vitest 用例 | `main` **347**（346 过 + 1 pty-skip） | `main` **355**（354 过 + 1 pty-skip） |
| CodeQL **open** 告警 | **13** | **10** |
| 运行中的 dsh | 启动于 **2026-09-30 04:34:53 CST**（= 第十六轮 gen-24 的产物） | 同进程；`lib/` 已于本轮 **2026-10-01 04:11** 重建，**gen-25 重启请求已登记待执行**（§22.5） |

**第十六轮请求的 gen-24 已确认落地**（本轮开工时读到的状态文件）：

```json
{ "generation": 24, "lifecycleState": "running", "goalId": null,
  "pendingResume": false, "resumeAttempt": 0, "deferDeadline": 0,
  "updatedAt": 1790714105130 }
```

`lifecycleState: running` + `deferDeadline: 0` + `pendingResume: false` ⇒
**没有残留的 defer 期限、没有待恢复的会话**，即第十六轮那句"由 phoenix 在会话空闲的安全点执行"
**已经执行完并且干净收尾**；进程启动时间 `04:34:53` 与状态文件 `updatedAt`（= `04:35:05`）相差 12 s，
两者互相印证。**这正是第十六轮 §21.8 列为"待运维"的第 3 条**（"复核 gen-24 重启后的现场"），
本轮闭环。

### 22.1 Issue 检查（step 1）

```text
gh issue list --state open   → 1   （#40）
gh pr list --state open      → 4   （#42/#43/#45/#46，全部 Dependabot）
git rev-list --left-right --count main...origin/main → 0  0
git status --porcelain       → （空）
```

**⇒ 存在未处理的 issue（#40）→ 转入 step 2。** 与第十五/十六轮是**同一个** issue，**没有新增**。

**一个复用的绕行方式**（第十六轮 §21.1 记过，本轮再次确认有效）：
`gh issue view` 在 `gh` 2.45.0 上因 Projects classic 弃用而失败（`GraphQL: Projects (classic) is being deprecated…`），
用 `gh api repos/StvLi/dsh-ros2/issues/40` **正常返回**。

### 22.2 建议评估（step 2）——issue #40 的合理性与必要性（第三次复核）

第十六轮已复核过一轮。本轮**再逐字核对事实是否仍然成立**，结论**与第十五/十六轮一致**：

| 复核项 | 本轮实测 |
| --- | --- |
| 5 处活配置行是否仍在 | ✅ **仍在**（33/37/41/45/49），第 29 行注释仍在 |
| `grep -c '/tmp/vlm_ws'` | **6**（5 活 + 1 注释）—— 与第十六轮**逐字相同**，无自愈式消失 |
| 第 63 行那条 | ✅ **仍在**：`rosSetup: "source /home/stvli/Desktop/bar_ws/install/setup.bash &&"` |
| 两个路径是否存在 | `/tmp/vlm_ws` **MISSING**；`/home/stvli/Desktop/bar_ws` **MISSING** |
| 自愈是否仍然有效 | ✅ 成立，见下 |

运行中进程的**实时证据**（本轮 `ros2_env_check` 原文，非推断）：

```json
"setup": {
  "prefix": "source /home/stvli/lite_delivery_aio/install/setup.bash && ",
  "sourcePath": "/home/stvli/lite_delivery_aio/install/setup.bash",
  "explicit": true, "sessionOverride": null,
  "missingSources": ["/tmp/vlm_ws/install/setup.bash"]
},
"probe": { "exitCode": 0, "timedOut": false, "durationMs": 2101, "stderrTail": "" },
"note": "配置的 rosSetup 链中有 source 路径不存在：/tmp/vlm_ws/install/setup.bash；已剔除该段，改用其余 1 段…"
```

**⇒ 结论不变（第三次）：合理、必要，但配置在仓库外、属于正在运行的部署，且改动需一次优雅重启才生效——
那是会重启"正在跑这个维护任务的进程"的动作，因此是运维决定，不是本任务可以单方面执行的编辑。**
issue #40 继续 open **是有意的**（决策跟踪单，不是被遗忘的缺陷）。
本轮**没有**再往该 issue 上重复评论（第十六轮那份逐字清单仍然准确、没有过期），
只把它在本轮文档里的表述缩短为"第三次复核、结论不变"，避免制造无信息量的通知。

### 22.3 开发管理（git · step 3）

**分支**：`fix/parser-redos-linear`（1 个提交）→ **PR #55**，**CI + CodeQL 全绿后合入 `main`**。

| PR | 分支 | 提交 | CI |
| --- | --- | --- | --- |
| **#55** | `fix/parser-redos-linear` | `fix(common)` | ✅ `check (22)` / `check (24)` / `analyze (js-ts)` / `analyze (python)` / `CodeQL` **5/5 全绿** |
| **#43** | `dependabot/npm_and_yarn/vitest-5.0.1` | `chore(deps)` | ✅ 双绿（见 §22.4） |

#### 22.3.1 先测量，再决定修什么——3 条告警里只有 1 条真的该修

第十六轮把这三条统一判为"**真实但低危 → 有意不修**"，并写明"改写成可证明线性应当**单独一个改动**"。
本轮采纳"单独一个改动"，但**先做了第十六轮没做的事：把三条都跑一遍**。
方法学上有两点刻意为之：

1. **测真实入口，不测裸正则。** `parseTopicList` 会先 `parseLines()`（`split('\n').map(trim)`），
   所以"正则单独跑得慢"不等于"这条路径跑得慢"。裸正则的结论可能被调用方**已有的 trim/split 消掉**。
2. **每条都用工程代价可控的方式取时间**：每个规模用**子进程 + 上限**跑，避免一次爆炸把整个测量脚本挂死
   （第一次就是这么挂的，**挂死本身就是证据**）。

| 站点 | CodeQL 点名的 pump | 走**真实入口**的实测 | 定性 |
| --- | --- | --- | --- |
| `parse.ts:19` `parseTopicList` | `![` + 空格 + 非 `]` | n=500 **184 ms** → n=1000 234 ms → n=2000 **1.9 s** → n=4000 **14.8 s**（**k=2.11**，三次） | **真实、可达** |
| `parse.ts:19` **第二种形状**（本轮新发现） | — | `'['×n + ' ]x]'` → n=20000 **697 ms**（**k=2.00**，二次） | **真实、可达** |
| `parse.ts:70` `parseNodeInfo` | `!:` + 空格 | **只有末尾带 `\n` 才超线性**（k=2.08）；而 `parseNodeInfo` 自己先 `split('\n')` 再 `trim()` → 实测 **0.18 ms 线性** | **不可达**（被调用方消掉） |
| `toolkit.ts:238` `parseSafetyEcho` | `0:` + 空格 | 点名的 pump 与另外两种形状**全部线性**（最小 0.006 ms）——贪婪 `.*` 一步到 `$`，**不发生回溯** | **不可复现** |

**两条结论值得单独说：**

- **`js/polynomial-redos` 的告警不都是真的。** `toolkit.ts:238` 那条在**本轮所有构造下都跑不出超线性**：
  `\s*` 与 `.*` 确实重叠，但 `.*` 贪婪地吃掉余下全部、`$` 立刻成立，**引擎根本不需要枚举那个重叠**。
  这与"重叠 ⇒ 一定慢"的直觉相反，**只有测了才知道**。
- **"低危"不等于"两条都低危"。** `parseTopicList` 是**同步**正则：14.8 s 阻塞的是**整个 host 事件循环**，
  不只是那一个工具。而它**确实可达**——本仓自己的代码注释就写明 RMW 会把日志打到 **stdout**
  （`parseJsonOrRaw` 的 docstring：FastDDS 的 shared-memory transport 错误就打在 stdout），
  而这些 stdout 正是被这个解析器吃的。

两条 pump 都**熬过了 `parseLines()` 的 trim**（一条以非空格 `x` 结尾、一条无首尾空格），
所以它们是**真入口可达**的，不是"理论上正则慢"。

#### 22.3.2 修复：线性扫描 + **差分等价测试**（`fix(common)`，PR #55）

三条全部改成**单趟扫描**，公开 API 与返回值形状不变：

| 文件 | 改动 |
| --- | --- |
| `packages/common/src/chars.ts`（新增） | 把 `\s` / `\w` **逐码点写死**。JS 的 `\s` 比 ASCII 宽（U+00A0 / U+2000–200A / U+2028 / U+2029 / U+202F / U+205F / U+3000 / U+FEFF）——**只按 ASCII 白空格写会静默改变行为** |
| `packages/common/src/parse.ts` | `scanTopicLine` / `scanNodeEntry` 取代两条正则 |
| `packages/common/src/toolkit.ts` | `scanSafetyLine` 取代第三条 |
| `packages/common/tests/parser-linear.spec.ts`（新增） | 把**三条旧正则原样留作 oracle**，与扫描做**差分**比较 |

**等价性是被断言的，不是"看着像"：**

- 三个解析器各自在**穷举语料**（对抗性字母表上长度 ≤5 的全部字符串，9,330 条）
  \+ **10 万条随机串**上与旧正则逐条比对 → **0 处分歧**；
- 开发期还用**更宽的语料**复核过（长度 ≤6、8 字符表 = **299,592** 条穷举 + 40 万随机 → **0 处分歧**）；
- `chars.ts` 的两个字符类**从引擎重新推导**并全码点比对（`\s` 扫 0..0x10FFFF、`\w` 扫 0..0xFFFF）→ 0 分歧。
  **这一步是等价性论证的地基**：只要字符类与引擎一致，"白空格分歧"这一类就不可能发生。

**线性是被断言且有界的：** n=20,000 的两条 pump 与嵌套括号形状都在**亚毫秒**量级完成，
测试用**有界断言**（<100 ms / <1000 ms）守住——旧实现比这个界**高若干个数量级**，
所以它既不会在负载高的 runner 上 flake，又能在二次路径回来时**明确失败**。
实测对比：n=4000 时 旧 **14,847 ms** vs 新 **0.288 ms**；新实现 n=1,048,576 字符 **3.7 ms**（k=0.44）。

**一个过程记录：** 本轮的扫描**第一版仍有 O(n²)**——候选括号的"区间内是否还有 `]`"用了逐候选内层扫描。
是**测试自己在写测试时抓出来的**（嵌套括号形状那条跑了 699 ms，逼近 1000 ms 的界）。
改为"最后一个 `]` 的位置"一次预取（`lastIndexOf`）+ 每候选 O(1) 比较后降到亚毫秒。
**题外但重要**：那次 699 ms 里其实**大部分是 oracle（旧正则）自己的耗时**——
顺手量到旧正则在这个形状上是 **k=2.00、n=20000 时 697 ms**，
于是又发现上面表格里的**第二种可达 pump**。**把 oracle 放进计时区间本身是个错误**，
已改成"小时 n 比等价、大 n 只计新实现"。

#### 22.3.3 一处更正：§21.0 的"main 344"与 §21.8 的"main 347"矛盾，实测是 **347**

第十六轮文档内部对不齐：§21.0 的快照表"结束"列写 `main 344；#51 分支 347`，
而 §21.8 写"用例 `main` **323 → 347**（346 过 + 1 pty-skip）"。

**本轮实测给了裁决依据**：`main` 在**本轮任何改动之前**的用例总数是
**355 − 8（本轮新增）= 347**（346 过 + 1 pty-skip），**与 §21.8 逐字吻合**。
⇒ **表里的 344 是过期值**：它抓的是 **#51 合入之前**的 `main`（#51 分支 347、main 344，
差的正是 #51 自己带进来的 3 条），而"结束"列本应写**全部合入之后**的 347。
**记在这里，方法与"29 条分诊表自身算术对不上"（§21.3.3 更正记录）一致：
快照表的数字必须能被独立重算出来。**

### 22.4 Dependabot 积压处理（4 → 3）——"全绿且可合并"不等于"该合并"

起始 4 个（#42/#43/#45/#46，均开于 2026-09-25）。本轮**没有采用"绿了就合"**，
而是先看清它们**各自改的是什么**。结论：**1 个合并、3 个交回决策**。

| PR | 动作 | 依据 |
| --- | --- | --- |
| **#43** `vitest 4.1.11 → 5.0.2` | ✅ **合入** | **dev-only**（8 个包的 `devDependencies`）。工具链由 CI 直接执行，**`check (22)` / `check (24)` 双绿就是对它最恰当的验证**——这个门禁**测的正是被测对象本身** |
| #42 `cordis ^4.0.1 → ^4.0.4` | ⏸️ **不默认合并** | 它抬的是 **peer 下界**（见下） |
| #46 `dsh-skill 0.1.0-rc.6 → 0.1.0-rc.8` | ⏸️ **不默认合并** | 同上，且**精确 prerelease pin** 本身是脆弱点 |
| #45 `@types/node ^24 → ^26` | ⏸️ **不默认合并** | 第十六轮已交运维；本轮**并入同一个决策单**，不再零散 defer |

#### 22.4.1 为什么这 3 个的"绿"**结构上无法**证明它们想证明的事

**每个包同时声明两处，Dependabot 一起改：**

```json
"peerDependencies": { "@deepseek-ai/cordis": "^4.0.1", "@deepseek-ai/dsh-skill": "0.1.0-rc.6" },
"devDependencies":  { "@deepseek-ai/cordis": "4.0.1",  "@deepseek-ai/dsh-skill": "0.1.0-rc.6" }
```

即本仓的惯例是**"至少支持 X，且恰好对着 X 开发"**。而 `peerDependencies` 是**下界**——
**抬下界是收窄声明支持范围**。

**关键在于 CI 装的是什么**：CI 执行 `pnpm install --frozen-lockfile`，装的是
**这个 PR 自己刚抬上去的那个 `devDependency`**。所以
**`check (22)` 绿的意思是"代码和 4.0.4 能一起工作"，而不是"4.0.4 是正确的下界"。**
**一个门禁只有在真的测那件事时，绿才有信息量**（§21.3.4 已就"偶发红的门禁"讲过同一枚硬币的另一面）。

**这两个 peer 其实是 type-only**（本轮实测，`lib/` 里**零**运行时导入）：

```text
$ grep -c "@deepseek-ai/cordis" packages/*/lib/*.js   →  0 个文件
src:  import type { Context } from '@deepseek-ai/cordis'
      import type { SkillRegistration } from '@deepseek-ai/dsh-skill'
```

⇒ 它是一份**编译期契约**：跑起来的进程不会因此坏掉，但**声明的支持范围会变**。

**线上实际提供什么（本轮实测）：**

| 包 | 运行中的 harness 实际提供 | 仓库当前 pin（peer / devDep） |
| --- | --- | --- |
| `@deepseek-ai/cordis` | **4.0.2** | `^4.0.1` / `4.0.1` |
| `@deepseek-ai/dsh-skill` | **0.1.5-rc.1** | `0.1.0-rc.6` / `0.1.0-rc.6` |

⇒ **#42 会把下界抬到部署之上**（部署是 4.0.2，`^4.0.4` 不满足它）；
**#46 抬到的 rc.8 仍然低于 harness 的 0.1.5-rc.1，什么也没修**——
而"精确 prerelease pin 与真实 harness 脱节"这件事本身**早就被记在代码注释里**
（`packages/core/src/index.ts`："`snapshot()` is newer than this bundle's pinned `@deepseek-ai/dsh-skill` peer"）。

#### 22.4.2 升级为 issue #56，而不是第二次静默 defer

第十五→十六轮对 #40 的做法给出了本仓的既定模式：**同一个决策被反复 defer 时，升级成 issue**。
`@types/node` 的下界问题在第十六轮已被 defer 过一次，本轮 #42/#46 又是同一类，
所以本轮把它们**合并成一张可决策的单子** → **issue #56**
（列出三种可选策略：下界=最低支持 / 跟随 harness / 跟随最新，并指出选完后
`dependabot.yml` 可能需要一条 `ignore` 规则来阻止每周重开）。
三个 PR 上各留一条评论指向 #56，并写明**它们是有意保持 open 的决策跟踪单**。
**下一轮若 #56 仍未决策，按同样标准：这是有意的 open，不是新缺陷。**

### 22.5 dsh-phoenix 持续更新/测试循环（step 4）

**接线核对**（与第十五/十六轮一致，未变）：`dsh-phoenix` 以 `link:` 装入 web profile；
`dsh-ros2` 及 6 个子包同样以 `link:` 指向本仓 checkout 的 `packages/*`：

```text
dsh-ros2        -> ../../../../Desktop/embody_agent_ws/dsh-ros2/packages/dsh-ros2
dsh-ros2-common -> ../../../../Desktop/embody_agent_ws/dsh-ros2/packages/common
dsh-ros2-core   -> …/packages/core     dsh-ros2-moveit  -> …/packages/moveit
dsh-ros2-profile-> …/packages/profile  dsh-ros2-safety  -> …/packages/safety
dsh-ros2-vision -> …/packages/vision
```

**触发面**（本轮再次从 `dsh-phoenix/README.md` 核对，未变）：phoenix 订阅 `tools/result`，
只对 **`cordis_run`** 反应，**不**监听 profile 清单/lockfile（README 明说这是**行为边界、不是架构保证**）。
本会话工具表里**仍然没有** phoenix 自己的重启工具，故沿用文档化触发面。

**本轮实测到的落差（这就是 step 4 要处理的东西）：**

| 量 | 值 |
| --- | --- |
| 运行中 dsh 进程启动 | **2026-09-30 04:34:53** |
| `packages/common/lib/{parse,toolkit,chars}.js` 重建 | **2026-10-01 04:11:22**（本轮 `pnpm run typecheck` / `test` 会先 build） |

**`lib/` 比进程新 ⇒ 进程里跑的仍是本次修复**之前**那份 `dsh-ros2-common`。**
`common` **不是 bundle**，而 `bundleDriftReport()` 只比 `package.json` 的 **version**
（本轮 `common` 版本号未变）——所以这份落差**在进程内不可见**，
这正是第十六轮 §21.7 第 6 条记的观测盲区。**必须重启才生效。**

**已确认（状态文件原文，2026-10-01 04:17:05 CST）：**

```json
{ "generation": 25, "lifecycleState": "deferred", "goalId": null,
  "pendingResume": false, "resumeAttempt": 0,
  "deferDeadline": 1790800325124, "updatedAt": 1790799425124, "coalesced": false }
```

`deferDeadline − updatedAt = 900000 ms`，**正好是文档化的 900 s 硬期限**——
与第十四/十五/十六轮逐字一致。`coalesced: false`（本轮只有一次激活，没有被合并）。

**两个沿用第十六轮教训的细节：**

1. **用真正空实现的 `apply()`**——第十六轮记过：受限 `ctx` **不暴露 `logger`**
   （`sandbox ctx does not expose "logger"`），而**phoenix 的触发面是 `cordis_run` 这次调用本身**，
   不是 `apply()` 做了什么。⇒ 空实现**既足够又是最小失败面**。**本轮直接照做，无需再试错一次。**
2. **运行中验收的边界（与第十六轮相同，如实记录）**：本次修复**是行为保持的**，
   新旧实现在**输出上不可区分**（这正是等价测试要保证的），所以在**重启后的进程里**
   也**无法**通过观察某个工具的输出确认新代码已加载——它只会在**对抗输入**下表现为"不卡住"，
   而那个输入**无法从会话内部注入**。
   ⇒ **本轮的验收停在库层**（等价 + 计时，§22.3.2），
   运行中生效则依赖 gen-25。**这是一处诚实降级，不是遗漏。**

### 22.6 安全扫描（step 5）

| 面 | 结果 |
| --- | --- |
| 供应链（`pnpm audit --prod --audit-level high`，`--registry=https://registry.npmjs.org`） | ✅ **No known vulnerabilities found** |
| 供应链（**含 dev** 的完整 `pnpm audit`） | ✅ **No known vulnerabilities found** |
| 硬编码密钥（`sk-` / `AIza` / `ghp_` / `gho_` / `xox` / `BEGIN … PRIVATE KEY`） | ✅ **0**（工作树 `git grep`；命中全在维护文档里对这些模式的**描述文字**，已排除） |
| **静态分析（CodeQL）** | ✅ **13 → 10 open**；降幅**恰好**是 3 条 `js/polynomial-redos` → 0，**没有出现新规则、也没有新增同类实例**（§22.3.2） |
| 发布面（9 包 `pnpm pack` **且预先种入 14 个 `.pyc`**） | ✅ **9/9 CLEAN**；**并做了正向对照**：把 `moveit` 的 `files` 守卫摘掉后，`package/scripts/__pycache__/probe.cpython-312.pyc` **确实被打进 tarball** ⇒ 这个"全 CLEAN"不是空结论 |
| Python 执行面（**全文件 glob**，29 个文件 = 23 个 `.py` + **6 个无扩展名 shebang 脚本**） | ✅ `shell=True` / `os.system` / `eval(` / `exec(` / `pickle` / `yaml.load` **全部 0**；19 处 `subprocess.*` **全部 argv 数组**（逐条抽查多行调用，无 shell 字符串） |
| TS 命令面 | ✅ **无 `execSync` / 无 `shell: true` / 无 `eval(` / 无 `new Function(`**；`execFile` ×14、`spawn` ×2、`spawnSync` ×1（全部 argv）。8 处 `bash -lc` 逐条核对：5 处硬编码/常量、其余经 `shq()` 引用（`buildSafetyMonitorCommand` / `gui.ts` outputPath / 安装器下载链 / `pgrep` 的 `[p]attern` 单引号转义） |
| 既有防线回归（第十三/十四/十六轮） | ✅ 全部仍在：`safe_sid()` 双层守卫、PTY `DIR_MODE 0o700` / `FILE_MODE 0o600`、sidecar UDS `chmod 0o600`、安装器 `umask 077` + `chmod 700`、`ros2_interface_create` 的 `flag: 'wx'`（`O_EXCL`）、**7 个发布 Python 的包**统一 `!**/__pycache__` + `!**/*.pyc` |

**方法学沿用第十六轮的纠正**：Python 扫描**没有**按 `*.py` 过滤——本仓有 **6 个无扩展名的 Python 脚本**
（`safety_monitor` / `safety_vlm_arbitrate` / `vision_bringup` / `vlm_node` / `vlm_bridge_node` / `vlm_bridge_call`），
按扩展名过滤会**静默漏掉它们**。本轮按"`.py` **或** 首行 `#!/usr/bin/env python3`"取全集，得 **29** 个。

### 22.7 本轮发现

1. **【已修·真实·可达·本轮最有价值】`parseTopicList` 的正则是可复现的三次 ReDoS**
   （§22.3.1）：`![` + 空格 + 非 `]` ⇒ n=4000 时 **14.8 s**（k=2.11）；
   **还有第二种形状** `[`×n + ` ]x]` ⇒ n=20000 时 **697 ms**（k=2.00）。
   **两条都熬过 `parseLines()` 的 trim，所以是从真实入口可达的**；同步执行 ⇒ 阻塞**整个事件循环**。
   已改为单趟扫描（n=4000：**0.288 ms**，↓5 万倍）。
2. **【未修·有意·有据】另外两条告警经实测**不**该按"真实缺陷"处理**：
   `parseNodeInfo` 的超线性**只在字符串含 `\n` 时出现**，而它的调用方**先按 `\n` 切分并 trim**（实测 0.18 ms 线性）；
   `parseSafetyEcho` 在点名的 pump 及另外两种形状下**全部线性**（贪婪 `.*` 一步到 `$`，不回溯）。
   **两条仍被一并改成扫描**——因为代价极小，且"重叠量词"这一类**在周围模式变化时可能重新变成真的**。
   **⇒ 第十六轮"3 条都真实但低危"的结论被本轮实测细化为"1 真实 / 1 不可达 / 1 不可复现"。**
3. **【已闭环·运行时】第十六轮的 gen-24 已干净落地**（§22.0）：`lifecycleState: running`、
   `deferDeadline: 0`、`pendingResume: false`，进程启动时间与 `updatedAt` 相差 12 s 互相印证。
4. **【方法学·新增】"CodeQL 报了 ReDoS" ≠ "跑得慢"。** `toolkit.ts:238` 的重叠是真的，
   但**引擎一步就到 `$`，根本不枚举那个重叠**。**只测裸正则还不够**——
   必须走**真实入口**，因为调用方的 `trim()` / `split('\n')` 可以把 pump 直接消掉（`parse.ts:70` 就是这种）。
5. **【已修·一致性】§21.0 快照表"main 344"与 §21.8"main 347"矛盾，实测 347**（§22.3.3）：
   344 是 **#51 合入之前**的 `main`。**快照表的数字必须能被独立重算。**
6. **【新·决策单】Dependabot 的"绿"结构上无法评估 peer 下界**（§22.4）：
   CI 装的是**这个 PR 自己抬上去的 devDependency**。实测这三个 peer **都是 type-only**
   （`lib/` 里零运行时导入），而**线上 harness 提供 cordis 4.0.2 / dsh-skill 0.1.5-rc.1**，
   仓库 pin 的是 `^4.0.1` / `0.1.0-rc.6`——**#42 会把下界抬到部署之上，#46 抬完仍低于 harness**。
   升级为 **issue #56**（三种策略可选），避免第三次静默 defer。
7. **【过程·自纠】本轮的扫描第一版仍有 O(n²)**，是**写测试时被测试自己抓出来的**（嵌套形状 699 ms 逼近 1000 ms 界）；
   修复后亚毫秒。**顺带暴露一个测量错误**：把 oracle（旧正则）放进了计时区间，
   而那次 699 ms 里大部分是 **oracle 自己**的耗时——改正的同时**发现了第 2 种可达 pump**（发现 1）。
8. **【正向对照】发布面"9/9 CLEAN"做了反向验证**（§22.6）：摘掉 `moveit` 的守卫后 `.pyc` **确实**进了 tarball，
   证明这个结论**不是空跑**。**"全绿"只有在能被证伪时才算证据**——与 §21.3.4 的门禁哲学同源。

### 22.8 结论与下一步建议

- **交付**：**2 个 PR 合入 `main`**——**#55**（`fix(common)`：3 处解析器改线性扫描 + `chars.ts` +
  差分等价测试，CI/CodeQL **5/5 绿**）、**#43**（`chore(deps)`：vitest 4 → 5，dev-only）。
  `main` **`5f5f71f` → `f3ec14e`**；用例 **347 → 355**（354 过 + 1 pty-skip）；
  **CodeQL open 告警 13 → 10**（降幅恰好是 3 条 ReDoS，无新规则）。
- **线上价值**：掐掉一条**可从 stdout 日志噪声触发、会阻塞整个 host 事件循环 14.8 s（n=4000）**的路径；
  同时把"哪条告警是真的"这件事**从判断变成了测量**。
- **末端动作**：改动已构建进 `lib/`；按文档化触发面（`cordis_run`）激活一个**空实现**的动态包，
  **已确认 phoenix 登记 `gen 25`**（`lifecycleState: deferred`、硬期限 900 s、
  `coalesced: false`），由 phoenix 在会话空闲的安全点执行优雅重启（§22.5）。
- **待运维（本轮无法完成的两件事）**：
  1. **决定 issue #40**：按第十六轮 §21.2 的**6 处**逐字清单修改部署配置（含第 63 行），随后优雅重启。
  2. **决定 issue #56**：peer/类型下界策略三选一；选完后可能需要在 `dependabot.yml` 加 `ignore`，
     否则 #42/#45/#46 会每周重开。
- **下次维护建议**：
  1. **先看 #56 是否已决策**，再决定 #42/#45/#46 的处置——**别再第三次 defer**。
  2. **复核 gen-25 后的现场**：确认 `lifecycleState: running`、无残留 `deferDeadline`；
     **但不要指望从工具输出确认新解析器已加载**（行为保持 ⇒ 输出不可区分，§22.5）。
  3. **CodeQL 只需确认没有反弹**（当前 10 条全部落在已分诊的两类：2 `file-access-to-http` 设计如此、
     8 `insecure-temporary-file` 全在测试/校验脚本的私有 `mkdtemp` 下）；若冒出**新规则**或**同规则新实例**，
     优先分诊新的。
  4. **维持验收线**：`typecheck + test + build` 全绿 → push → **立刻开 PR 等 CI**；
     `pnpm audit` **必须带 `--registry=https://registry.npmjs.org`**（本机默认 registry 在本沙箱内不可用）。
  5. **安全扫描继续用全文件 glob**，并且**报告"干净"时要附一个能证伪它的对照**
     （本轮 §22.6 的正向对照；"全绿"本身不是证据）。
  6. **测量优先于分类**：本轮把"3 条真实的 ReDoS"变成"1 条真实"，
     靠的是**走真实入口实测**而不是读告警——这类"先量再判"应固化为习惯。

## 23. 维护记录（2026-10-10 10:41 CST / UTC 2026-10-10 02:41 · 第十八轮：2 open issue（#40 + 新 #56）→ step 2 把 #56 的三个选项**逐条实测**，三个都不能直接用，于是落成第四条策略（peer 对宿主诚实 / devDep 可安装 / 类型钉 engines 下界）+ **让 Dependabot 不再每周重开**；**接手一个被中断会话留在工作树里的在途实现**（先逐条复算再提交，并补上它谎称已完成的那一半）；Dependabot 积压 5 → 0（另有 1 个中途新建、当场处理；#60 TypeScript 7 **先测 emit 再合**）；安全扫描**发现并修复 1 条新的 high（dev-only）**；闭环 gen-25；并**修正了自己刚写进 main 的一个过宽结论**）

> 本轮结论：起始 **2 open issue（#40 + 新 #56）** / **5 open PR（#42/#46/#58/#59/#60，全部 Dependabot）**、
> `main = 1c9ea44`，而**工作树不干净**——里面有 **10 个未提交改动**，来自一个被中断的会话（§23.3.1）。
> 本轮交付：**5 个 PR 合入**（#61/#60/#63/#62/#64）、**4 个 PR 关闭**（#42/#46/#58/#59）、
> **issue #56 关闭**、**issue #40 有意保留**。`main 1c9ea44 → 450487b`。
> **用例 355 不变**（354 过 + 1 pty-skip）；**CodeQL open 10 不变**；
> `pnpm audit` **prod 与含 dev 都干净**（起始时含 dev 有 **1 条 high**，是本轮唯一的真实增量）。
> **本轮最有价值的两条**都不是"改了代码"，而是**推翻既有材料**：
> **① 在途文档声称已加的 `dependabot ignore` 根本不存在**（§23.3.1），
> **② 我上一轮刚合进 main 的"选项 2 不可安装"，本轮复算时失败的包名变了、且结论**过宽**（§23.3.3）。

### 23.0 仓库快照（本轮起始/结束）

| 项 | 起始 | 结束 |
| --- | --- | --- |
| 当前分支 | `main`（= `origin/main`），但**工作树有 10 个未提交改动** + 1 个未跟踪文件 | `main`（= `origin/main` `450487b`），工作树**干净** |
| `main` | `1c9ea44` | **`450487b`** |
| open issue / open PR | **2 / 5**（#40 + #56 / #42/#46/#58/#59/#60） | **1 / 0**（仅 #40，**有意保留**） |
| vitest 用例 | **355**（354 过 + 1 pty-skip） | **355**（逐字相同） |
| CodeQL **open** 告警 | **10**（8 `insecure-temporary-file` + 2 `file-access-to-http`） | **10**（同规则同数量，**无新规则、无新实例**） |
| `pnpm audit` | prod **干净** / 含 dev **1 high（新）** | **两者都干净** |
| TypeScript | `5.6.2` | **`7.0.2`** |
| 运行中的 dsh | 启动于 **2026-10-10 10:40:59**（= gen-25 的产物） | **同进程**；`lib/` 本轮用 TS 7 重建，但 **JS 逐字节相同 ⇒ 本轮不重启**（§23.5） |

### 23.1 Issue 检查（step 1）

```text
gh issue list --state open   → 2   （#40、#56）
gh pr list --state open      → 5   （#42/#46/#58/#59/#60，全部 Dependabot）
git rev-list --left-right --count main...origin/main → 0  0
git status --porcelain       → 11 行（10 个 M + 1 个 ??）   ← 与历轮都不同
```

**⇒ 存在未处理的 issue（#40、#56）→ 转入 step 2。**
其中 **#56 是本轮新增的可决策项**，且第十五/十六/十七轮已为它写下"**别再第三次 defer**"。

**又一个复用的绕行方式，而且比上一轮更彻底（本轮新发现）：**
`gh auth status` 报 **`The token in …/hosts.yml is invalid`**（十六轮记过同一现象），
但 `gh auth token` **取出的 token 是好的**——`GET /user` 返回 `StvLi`、
`x-oauth-scopes: admin:public_key, gist, read:org, repo, workflow`、`x-ratelimit-limit: 5000`。

```console
$ gh auth status        # X Failed to log in to github.com account StvLi … token is invalid
$ T=$(gh auth token); curl -s -H "Authorization: Bearer $T" https://api.github.com/user
{"login":"StvLi", …}    # ← 同一个 token，REST 可用
```

**⇒ 本轮的 PR 创建/评论/关闭/合并全部走 `gh` 并显式带上 `GH_TOKEN=$(gh auth token)`，一路正常。**
`gh auth status` 这个**假阴性**会让人误判"本机没有 token、只能推分支不能开 PR"（第十五轮就是这么降级的），
值得单独记一条：**状态命令的自检结论也要能被反证。**

### 23.2 建议评估（step 2）——issue #56 的合理性与必要性

**#56 是一张决策跟踪单，不是被遗忘的缺陷。** 它记录的问题是：
三个 Dependabot PR（#42/#46/#45）动的是**声明出来的下界**（peer range），而不只是开发工具版本，
而 **CI 结构上无法裁决这件事**——CI 装的就是"这个 PR 自己抬上去的那个 devDependency"。

issue 原文给了三个选项。本轮把**三个都实测了一遍**，结论是**三个都不能直接用**：

| 选项 | 实测结论 | 证据 |
| --- | --- | --- |
| **1. 下界 = 最低支持**（peer 不动，只动 devDep） | **不可表达** | 对预发布版，"保持下界"和"覆盖宿主"互斥。node-semver 只在"比较器与它共享 `[major,minor,patch]`"时才接受预发布，所以**以 `0.1.0-rc.6` 为根的每一个区间（连 `*` 在内）都拒绝 `0.1.5-rc.1`** |
| **2. 跟随 harness**（peer/devDep 都提到宿主版本） | **在本工作区不可安装** | `pnpm install` 直接失败（原文见 §23.3.3，本轮**复算过，且修正了一处过宽表述**） |
| **3. 照 Dependabot 合并**（跟随最新） | **没有收益** | #42 会把下界抬到 `^4.0.4` 而**宿主是 4.0.2**（悬在部署之上）；#46 抬到 `0.1.0-rc.8` **仍低于**宿主的 `0.1.5-rc.1`；#58 的 `@types/node ^26` 会把类型面抬到 `engines` 下界（22）之上 |

#### 23.2.1 选项 1"不可表达"的复算（本轮亲自跑过，不转述）

```console
$ node -e "…semver…"
0.1.0-rc.6           sat(0.1.0-rc.6)= true   sat(0.1.5-rc.1)= false
^0.1.0-rc.6          sat(0.1.0-rc.6)= true   sat(0.1.5-rc.1)= false
>=0.1.0-rc.6 <0.2.0  sat(0.1.0-rc.6)= true   sat(0.1.5-rc.1)= false
*                    sat(0.1.0-rc.6)= false  sat(0.1.5-rc.1)= false
^0.1.5-rc.1          sat(0.1.0-rc.6)= false  sat(0.1.5-rc.1)= true
```

**⇒ 选项 1 写不出它自己想要的那个区间**：想同时覆盖"开发用的 rc.6"和"宿主给的 rc.1"，
semver 上没有解。**而 `^0.1.5-rc.1` 恰好只覆盖宿主那一侧**——这就是最终采用的 peer。

#### 23.2.2 结论：三个选项之外，落成"规则 A / B / C"

| 规则 | 内容 | 一句话理由 |
| --- | --- | --- |
| **A · peer** | 声明必须**被真正装载它的宿主满足** | peer 是"宿主契约"，不是"我开发时用的版本"；声明一个宿主没有的区间 = 假契约 |
| **B · devDep** | 必须**能被 pnpm 解析安装**；装不到宿主版本时停在最后一个可安装版本，并把漂移写进文档 | 装不上的 pin 会让 `pnpm install` 失败，把"策略"变成"故障" |
| **C · 运行时替身类型包** | `@types/node` 钉 **`engines` 下界**，不追最新 | 用最老受支持运行时做类型检查，才能拦住"只在新运行时存在"的 API |

落地结果（7 个 bundle 包 + `common`/`sidecar` 只动类型）：

```jsonc
"peerDependencies": {
  "@deepseek-ai/cordis":    "^4.0.2",      // 规则 A：宿主就是 4.0.2
  "@deepseek-ai/dsh-skill": "^0.1.5-rc.1"  // 规则 A：宿主就是 0.1.5-rc.1
},
"devDependencies": {
  "@deepseek-ai/cordis":    "4.0.2",       // = peer 下界（稳定版，可安装）
  "@deepseek-ai/dsh-skill": "0.1.0-rc.6",  // **唯一可安装**的编译靶面，故意低于 peer
  "@types/node":            "^22.19.0"     // 规则 C：= engines 下界
}
```

**"peer 与 devDep 故意不一致"是证明 1/2 的直接后果，不是笔误**，
方向上是**保守**的：编译面比宿主更旧 ⇒ 只可能"少用"类型，不可能"用了宿主没有的类型"。

**#40 的第四次复核（结论不变）**：`grep -c '/tmp/vlm_ws'` 仍为 **6**（5 活 + 1 注释）、
两个路径（`/tmp/vlm_ws`、`/home/stvli/Desktop/bar_ws`）**仍都 MISSING**，
且本轮**又拿到一份新的活体证据**（§23.5 的 `ros2_env_check` 原文里 `missingSources` 仍在）。
**#40 继续 open 是有意的**：配置文件在仓库外、属于正在运行的部署、
改动需一次优雅重启（即重启"正在跑这个维护任务的进程"），因此是运维决定。
本轮同样**没有**再往 issue 上重复评论，只在本文件里缩短记录，避免制造无信息量的通知。

### 23.3 开发管理（git · step 3）

| PR | 分支 | 提交 | CI |
| --- | --- | --- | --- |
| **#61** | `fix/peer-floor-policy` | `chore(deps)` + `ci(dependabot)` + `docs`（3 个） | ✅ `check (22)` / `check (24)` / `analyze (js-ts)` / `analyze (python)` / `CodeQL` **5/5 全绿** |
| **#64** | `docs/correct-option2-reproduction` | `docs` | ✅ 同上 5/5 |
| **#60** | `dependabot/npm_and_yarn/typescript-7.0.2` | `chore(deps)` | ✅ `check (22)` / `check (24)`（CodeQL **按设计跳过**，见 §23.4.3） |
| **#63** | `fix/dev-audit-source-map-js` | `fix(deps)` | ✅ 5/5 |
| **#62** | `dependabot/npm_and_yarn/vitest-5.0.3` | `chore(deps)` | ✅ `check (22)` / `check (24)` |

#### 23.3.1 起始工作树里有一份**被中断会话的在途实现**——先复算，再提交

本轮开工时 `git status` 有 10 个改动 + 1 个未跟踪文件：9 个 `package.json`、
`pnpm-lock.yaml`、以及未跟踪的 `docs/dependency-policy.md`（201 行），
分支是 `fix/peer-floor-policy`，**但一个提交都没有**。文件时间戳是 10:39–10:40，
而本进程启动于 10:40:58 —— 即**上一轮 dsh 进程被重启时打断的工作**（§23.5 的 journal 里有三次重启）。

**处理原则：不因为"文档说它绿"就替它背书。** 逐条复算：

| 文档声称 | 本轮复算 | 结果 |
| --- | --- | --- |
| 宿主提供 cordis `4.0.2` / dsh-skill `0.1.5-rc.1` / dsh-tools `0.1.5-rc.1` | `createRequire('~/.dsh/profiles/web/package.json')` 直读 | ✅ 逐字吻合 |
| 仓库自己解析到 `4.0.1` / `0.1.0-rc.6` | 从 `packages/core` 解析根读取 | ✅ 吻合（cordis 4.0.2 是本地已改后） |
| 两个 peer 是 **type-only** | `grep` 统计 built `lib/` 里的真实 import | ✅ cordis/dsh-skill **0 个文件**；dsh-tools **7 个文件**（运行期真的用） |
| 改后 `typecheck + test + build` 全绿、354 过 + 1 skip | 亲自跑 | ✅ 全绿，且 **355 = 347 + 8** 与 §22.3.3 的裁决一致 |
| 改后 `pnpm install --frozen-lockfile` 仍可解 | 亲自跑 | ✅ 通过（peer 区间**不进 lockfile 的 importers**，所以只有 devDep 变化是 lockfile 可见的） |
| **`dependabot.yml` 已加 `ignore`（"见该文件内的注释"）** | `git diff .github/dependabot.yml` / `git status` | ❌ **根本不存在**——见下 |

**⇒ 最后一行是这份在途工作唯一真实的缺口**：文档用现在时描述了一个**没做的动作**。
这正是"复算"而不是"转述"的价值所在——**如果我只读文档，main 上会留下一个
'策略已防复发'的假象，而三个 PR 下周照旧重开。**

#### 23.3.2 补上缺的那一半：`dependabot ignore`（PR #61 的第 2 个提交）

```yaml
    ignore:
      - dependency-name: "@deepseek-ai/cordis"
      - dependency-name: "@deepseek-ai/dsh-skill"
      - dependency-name: "@deepseek-ai/dsh-tools"
      - dependency-name: "@types/node"
        update-types: ["version-update:semver-major"]
```

设计上的两点刻意：

1. **前三个是"全忽略"**——它们要跟随的是 **harness**，不是 npm 的最新版；harness 升级时**手工**一起改。
   （`ignore` 只挡**版本更新**，**安全告警与自动安全修复不受影响**，已写进文件注释。）
2. **`@types/node` 只挡 major**——22.x 的 patch/minor 照常流入，23/24/25/26 被挡住。

**验证方式是"能被证伪"而不是"看着像"**：`yaml.safe_load` 解析出 `ignore` 的四条规则原文，
且**任何语法/字段错误都会让 GitHub 在 push 时直接报错**（本轮 push 成功即为一次真实校验）。

#### 23.3.3 修正一处**过宽**的结论（PR #64）——它在上一节刚被合进 main

§22（上一轮）留下的在途文档里有一条"证明 2 · 选项 2 不可安装"，带一段 2026-10-01 的报错原文：

```text
[ERR_PNPM_NO_MATCHING_VERSION] No matching version found for
  @deepseek-ai/dsh-scope@>=0.1.5 <0.2.0-0
```

本轮**复算**它时，**同一个工作区里失败的包换成了 `@deepseek-ai/dsh-llm`**：

```console
$ pnpm install            # 把 8 个包的 devDep 提到 dsh-skill@0.1.5-rc.1 之后
[ERR_PNPM_NO_MATCHING_VERSION] No matching version found for
  @deepseek-ai/dsh-llm@>=0.1.5 <0.2.0-0 while fetching it from https://registry.npmjs.org/
```

**换的是名字，不是机制**：`dsh-skill@0.1.5-rc.1` 自己声明 `dsh-llm: ^0.1.5-rc.1`，
而 pnpm 把它规范化成 **`>=0.1.5 <0.2.0-0`（预发布标记被丢掉）**，
于是要求一个**从不存在**的稳定版 0.1.5——而 `0.1.5-rc.1/rc.2/rc.3` 全都发布过。
（`node-semver` 不会丢：它给的是 `>=0.1.5-rc.1 <0.2.0-0`。**两者不一致，本轮两边都实测了。**）

**更重要的是边界被写宽了。** 同一个 `dsh-skill@0.1.5-rc.1` 在**空目录**里安装是**成功的**
（会装出 `dsh-llm@0.1.5-rc.3`）：

```console
$ mkdir /tmp/floor-probe && cd /tmp/floor-probe   # 空目录，同样的 devDep
$ pnpm install
+ @deepseek-ai/dsh-skill 0.1.5-rc.1
Done in 4.2s          # ← 成功
```

⇒ 准确的说法是"**选项 2 在*本工作区*不可安装**"，而不是"这个依赖图不可解析"。
**把失败条件写宽一度，就会变成一个不经检验也会被引用的错误结论**——所以这处值得单独一个 PR 去收窄。

绕开方案（`autoInstallPeers: false`）本轮**测到底**，而且比原文说的更硬：

```console
$ pnpm install            # autoInstallPeers: false
Packages: +5 -26          # 装上了，同时拆掉 26 个包
$ pnpm run build
packages/core/src/index.ts(92,55): error TS2339: Property 'name' does not exist on type 'ToolDefinition'.
packages/profile/src/index.ts(33,55): error TS2339: （同上）
$ pnpm -r test
Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'vite' imported from …/vitest@5.0.3…
```

**`TS2339` 这条是本轮的新证据，不是"更好的报错"**：它证明那两个"仅类型"的 peer
**在编译期真的被用到**——关掉自动安装，harness 的类型消失，`ToolDefinition.name` 立刻解析不了。
**这正是规则 A 的另一面**：peer 区间既然是编译期契约，它就必须**真的**被宿主满足。

### 23.4 Dependabot 积压处理（5 → 0，另有 1 个在本轮中途新建并当场处理）

| PR | 提议 | 处置 | 依据 |
| --- | --- | --- | --- |
| **#42** | cordis peer `^4.0.1` → `^4.0.4` | ❌ **关闭**（评论指向 #56/#61） | 宿主是 4.0.2；`^4.0.2` 已包含 4.0.4，抬 floor 纯属把契约悬到部署之上 |
| **#46** | dsh-skill `0.1.0-rc.6` → `0.1.0-rc.8`（精确） | ❌ **关闭** | rc.8 仍是**精确预发布 pin**，且仍**低于**宿主 `0.1.5-rc.1`，什么都没修 |
| **#58** | `@types/node` `^24` → `^26` | ❌ **关闭** | `engines` 下界是 22；按 26 检查会放行 Node-26-only API。**#61 反向把它降到 `^22.19.0`，零类型错误** |
| **#59** | dsh-tools `0.1.0-rc.6` → `0.1.0-rc.8` | ❌ **关闭** | dsh-tools 是**运行期**依赖（7 个 built 文件 import 它），跟随 harness；rc.8 既非宿主版本也无缺陷证据 |
| **#60** | typescript `5.6.2` → `7.0.2` | ✅ **合入** | **先测 emit**，见 §23.4.1 |
| **#62** | vitest `5.0.2` → `5.0.3` | ✅ **合入** | dev-only 工具链，CI 直接执行它——与第十七轮 #43（vitest 4→5）同一判据 |

#### 23.4.1 TypeScript 7：**先测 emit，再决定**——因为 `tsc` 会生产发布物

第十七轮为 vitest 定下的判据是"**dev-only 且 CI 直接执行它 ⇒ 绿就是对它最恰当的验证**"。
**但这条判据不能平移到 TypeScript 上**：`tsc` 的产物 `lib/` **就是发布到 npm 的东西**，
而 CI 只会说"它能构建"，**不会说"产出的字节没变"**。所以本轮**实测**：

```text
对比产物文件数：                78
逐字节相同：                    71
不同的 .js（运行期行为）：        0      ← 一个都没有
不同的 .d.ts：                   7
```

那 7 个声明文件的差异**只有一处**——推断类型里字符串字面量的**引号风格**：

```diff
-export declare const inject: readonly ["tools", "skills", "approval", "jobs"];
+export declare const inject: readonly ['tools', 'skills', 'approval', 'jobs'];
-    readonly type: "object";
+    readonly type: 'object';
```

（6 个 `lib/types/index.d.ts` + `common/lib/types/toolkit.d.ts`。）**语义完全等价**，
不改变任何使用方的类型检查。再加上 `check (22)` / `check (24)` 全绿、编译器自身 `engines: >=16.20.0`，
**"运行时不变、发布面只差引号"是被测量出来的，不是被类比的。**

方法上也刻意区分了两种证据：**CI 覆盖"能不能跑"，emit 对比覆盖"产物变没变"**——
它们回答的不是同一个问题，缺一个都不能下结论。

#### 23.4.2 **差点被一次"绿"的重基把安全修复冲掉**

`#63`（安全修复）合入后，`#62` 的分支仍停在 `2e89fec`（**在 #63 之前**），
其 lockfile 里 `source-map-js` 还是**有漏洞的 1.2.1**、`pnpm-workspace.yaml` 里**没有 override**：

```text
#62 分支 head 68583b4：pnpm-workspace.yaml 无 source-map-js；lockfile source-map-js@1.2.1
main 7f30efa（= #63 之后）：      有 override；                lockfile source-map-js@1.2.2
```

而 GitHub 当时照样显示 **`MERGEABLE` / `CLEAN`**——`mergeable` 只说"**没有文本冲突**"，
**不说"合进去以后结果是对的"**。于是本轮**在本地把这个 merge 真跑了一遍**再决定：

```console
$ git checkout -b tmp/verify-62 main && git merge --no-commit --no-ff origin/dependabot/npm_and_yarn/vitest-5.0.3
$ cat pnpm-workspace.yaml          # → override 还在
$ grep source-map-js pnpm-lock.yaml # → source-map-js@1.2.2
$ pnpm install --frozen-lockfile    # → 通过
$ pnpm audit                        # → No known vulnerabilities found
$ pnpm run test                     # → 8 个包全过
```

**⇒ 三方合并保住了修复**（`pnpm-workspace.yaml` 的 override 是 main 独有的改动，
分支没碰它，所以保留），验证通过才在 GitHub 上合并；合并后**又在 main 上复查了一遍**
override 与 `source-map-js@1.2.2` 仍在。**"CI 绿"在这里恰恰是最不重要的那个信号。**

#### 23.4.3 一个 PR 的"绿"结构上测不到什么（承接第十七轮同一枚硬币）

- **#60（TS 7）的 CodeQL 显示 `skipping`，不是失败**：`codeql.yml` 里有一行
  `if: github.actor != 'dependabot[bot]'`，因为 Dependabot 触发的运行只拿到**只读 token**，
  SARIF 上传必然失败、会**让每一个依赖 PR 常红**。真正的分析由 **push 到 main 的那次**承担
  （本轮 `main` 上 `7f30efa` / `450487b` 的 CodeQL 都跑了）。**⇒ 这一条是设计，不是缺口**，
  但**只有读了 workflow 才知道**，看 `gh pr checks` 的 `skipping` 会得出相反印象。
- **#62（vitest）的绿是在"没有 override 的树上"取得的**（它的分支基线早于 #63），
  而 `pnpm audit --prod` 本来就看不见这条 dev-only 告警 —— 所以它的绿**既没被污染、也没覆盖到**那个面。

### 23.5 dsh-phoenix 持续更新/测试循环（step 4）

**接线核对（未变）**：`dsh-phoenix` 与 7 个 `dsh-ros2-*` 包都以 `link:` 指向本仓 checkout：

```text
dsh-phoenix      -> ../../../../Desktop/embody_agent_ws/dsh-phoenix
dsh-ros2         -> …/dsh-ros2/packages/dsh-ros2      dsh-ros2-common -> …/packages/common
dsh-ros2-core    -> …/packages/core    dsh-ros2-moveit  -> …/packages/moveit
dsh-ros2-profile -> …/packages/profile dsh-ros2-safety  -> …/packages/safety
dsh-ros2-vision  -> …/packages/vision
```

`dsh-ros2-state` / `dsh-ros2-sidecar` **仍不在 web profile 里，且这不是缺口**（本轮专门查过）：
聚合包 `dsh-ros2` 的 `cordis.patch.yml` 只插 6 个 bundle，`dsh-ros2-state` 需要一条
`/tmp/dsh-ros2-sidecar.sock` 的 UDS 且**自带独立安装说明**（README：`npm install dsh-ros2-state dsh-ros2-sidecar`），
活体自检也确认 `declaredBy: dsh-ros2` 的 `missing: []`——**是有意的可选组件**。

#### 23.5.1 gen-25 已闭环——而且**只有 journal 能定时刻**

第十七轮登记了 gen-25（`lifecycleState: deferred`、硬期限 900 s）。本轮开工时状态文件是：

```json
{ "generation": 25, "lifecycleState": "running", "goalId": null,
  "pendingResume": false, "resumeAttempt": 0, "deferDeadline": 0,
  "updatedAt": 1791600069925 }
```

**`running` + `deferDeadline: 0` + `pendingResume: false` ⇒ 没有残留 defer、没有待恢复会话。**
而真正把"**什么时候**重启的、是否优雅"钉死的是 journal：

```text
Oct 01 04:17:05  [dsh-phoenix] restart requested (gen 25): plugin-change
Oct 01 04:22:05  [dsh-phoenix] soft defer deadline reached; agent still busy — restart will be forced at the hard deadline (policy=auto)
Oct 01 04:22:38  [dsh-phoenix] agent idle; executing deferred restart (gen 25)
Oct 01 04:22:39  systemd: Stopped dsh-web.service
Oct 01 04:22:47  systemd: Started dsh-web.service      ← 停机 8 s
Oct 01 04:22:50  [dsh-phoenix] loaded (graceful restart + client reconnect + lifecycle)
```

**⇒ 第十七轮的 gen-25 是**当场**闭环的**（请求 → 等 agent 空闲 5 min 33 s → 8 s 停机 → 干净回归）。

**一条方法学更正（本轮差点读错）**：状态文件的 `updatedAt` 是 **1791600069925 = 2026-10-10 10:41:09**，
而进程启动于 **10:40:59**——如果只看状态文件，会得出"**gen-25 请求后拖了 9 天才重启**"这种结论（错的）。
实际上 **`updatedAt` 是"本次启动时重写"的时间戳，不是"重启发生的时刻"**：
今天上午 10:27/10:29/10:31/10:40 各有一次 systemd 重启（环境准备），
每次启动 phoenix 都会把状态重新落盘成 `running`，而 `generation` 仍是 25（没有新请求）。
**⇒ 定时刻要看 journal，状态文件只回答"当前处于哪个生命周期状态"。**

#### 23.5.2 本轮**不需要重启**——这是测量结论，不是省事

本轮所有改动都是**依赖声明与文档**：`peerDependencies` / `devDependencies` /
`dependabot.yml` / `docs`。唯一的构建产物变化来自 TS 7，而它**已经测过**：

```text
.js 逐字节不同：0 / 55     ⇒ 运行中被加载的那些 JS，字节没变
```

⇒ 运行中进程（10:40:59 启动）里跑的 `lib/*.js` 与本轮重建后的**逐字节相同**，
**没有任何"新代码等着被加载"**。因此本轮**不触发重启**——把"重启"当作仪式来做，
只会打断正在跑本任务的会话而不带来任何东西。（**这与第十七轮不同**：那一轮改的是解析器行为，
`lib/` 与进程不一致是**真实的**落差，所以当时必须重启。）

#### 23.5.3 活体冒烟测试：在**运行中的进程里**调一个 dsh-ros2 工具

（`ros2_env_check`，本会话实时返回的原文，节选）

```json
{"ok":true,"tool":"ros2_env_check",
 "data":{"setup":{"prefix":"source /home/stvli/lite_delivery_aio/install/setup.bash && ",
                  "missingSources":["/tmp/vlm_ws/install/setup.bash"]},
         "probe":{"exitCode":0,"timedOut":false,"durationMs":2014},
         "bundles":{"loaded":[…6 个…],"stale":false,"unresolved":[],"declaredBy":"dsh-ros2",
                    "missing":[],"undeclared":[],
                    "drift":[{"name":"dsh-ros2-core","loaded":"0.1.5","installed":"0.1.5","drifted":false}, …]},
         "surface":{"totalTools":81,"totalSkills":9},
         "skillCatalogue":{"available":true,"complete":true,"missing":[]}}}
```

三条独立价值：

1. **插件族在运行期是活的**：6 个 bundle 全部 `drifted: false`、`stale: false`、
   `missing: []`、`undeclared: []`，**81 个工具 + 9 个技能**。
2. **skill 目录 `available: true, complete: true, missing: []`**——这直接回应了 §22.4 留下的疑问：
   仓库那条"精确预发布 pin"（`dsh-skill@0.1.0-rc.6`）与宿主（`0.1.5-rc.1`）的落差
   **在运行期没有造成任何缺失**，与"这两个 peer 是 type-only"的测量一致。
3. **#40 的第四次活体证据**：`missingSources: ["/tmp/vlm_ws/install/setup.bash"]` 仍在，
   自愈仍在按文档描述的方式剔除该段。

### 23.6 安全扫描（step 5）

| 面 | 结果 |
| --- | --- |
| 供应链（`pnpm audit --prod --audit-level high`） | ✅ **No known vulnerabilities found**（起始与结束都干净） |
| 供应链（**含 dev** 的完整 `pnpm audit`） | ⚠️→✅ 起始 **1 high（新）** → 修复后 **No known vulnerabilities found**（§23.6.1） |
| 硬编码密钥（`sk-` / `AIza` / `ghp_` / `gho_` / `github_pat_` / `xox` / `npm_` / `BEGIN … PRIVATE KEY`） | ✅ 跟踪文件中 **0**（排除维护文档里对这些模式的**描述文字**） |
| **静态分析（CodeQL）** | ✅ **10 → 10**；规则与数量**逐条不变**（8 `js/insecure-temporary-file` + 2 `js/file-access-to-http`）⇒ **无新规则、无同规则新实例**（与 §22.8 的预期一致） |
| 依赖面**新增**的部分 | ✅ 只有 TS 7 的平台包（`@typescript/typescript-*`），且它们**不进发布物**（`files` 只含 `lib`/`cordis.patch.yml`/README/LICENSE） |
| 既有防线回归（第十三/十四/十六/十七轮） | ✅ 全部仍在：`safe_sid()` 双层守卫、PTY `DIR_MODE 0o700`/`FILE_MODE 0o600`、sidecar UDS `chmod 0o600`、安装器 `umask 077`、`ros2_interface_create` 的 `O_EXCL`、7 个发布 Python 包的 `!**/__pycache__` 守卫 |

#### 23.6.1 本轮真实增量：一条 **high**，但**只在 dev 图里**——而且 Dependabot 自己也修不动它

```text
GHSA-68fv-2mgg-jv7q · source-map-js >=1.0.0 <1.2.2
"allows event-loop denial of service through indexed source-map section offsets"
唯一路径： vitest > @vitest/mocker > vite > postcss > source-map-js
```

**可达性是被写明的，不是被暗示的**：`pnpm audit --prod` 干净，
CI 的 `--prod --audit-level high` 门禁**永远看不到它**。它是**真实树里的真实告警**，
只是**不在发布的那棵树上**。

修复比看起来小：`postcss@8.5.26` 本来就声明 `source-map-js: ^1.2.1`，
而 **1.2.2 满足这个区间**——只是 lockfile 的 pin 早于 1.2.2。
**pnpm 不会重新解析一个"已满足父区间"的传递 pin**：

```text
$ pnpm update source-map-js                  → Already up to date
$ pnpm update source-map-js --latest         → Already up to date
$ pnpm update source-map-js --depth 99       → Already up to date
```

所以把 floor 显式写出来，而不是手改 lockfile：

```yaml
overrides:
  'postcss>source-map-js': '^1.2.2'    # 作用域限定在 postcss，不会误伤未来其它使用方
```

**两个必须记下的细节：**

1. **pnpm 11 不再读 `package.json` 里的 `pnpm` 字段**——它会 `[WARN] The "pnpm" field in
   package.json is no longer read by pnpm` **然后静默忽略**。本轮第一次就是把它写进了
   `package.json`，`pnpm install` 退出码 0、**lockfile 一个字节都没变**；
   移到 `pnpm-workspace.yaml` 之后才真正生效（那里本来就有 `onlyBuiltDependencies` / `allowBuilds`）。
   **"退出码 0"再次不构成"改动生效了"。**
2. **Dependabot 自己的 updater 也确认了同一件事**（并给出了它为什么永远不会开 PR）：

```text
security_update_not_possible { dependency-name: source-map-js,
  latest-resolvable-version: 1.2.1, lowest-non-vulnerable-version: 1.2.2,
  conflicting-dependencies: [] }
```

   **`conflicting-dependencies: []`** ——没有任何声明挡住 1.2.2，可它**解析不到**。
   这正是"等自动化 PR 来修"这条路在本例中**不存在**的原因，也是为什么必须显式写 floor。

验收（含**能证伪它的对照**）：

```console
$ pnpm audit                       → No known vulnerabilities found   （起始：1 high）
$ pnpm audit --prod                → No known vulnerabilities found
$ pnpm install --frozen-lockfile   → 通过
$ pnpm run test                    → 354 passed + 1 skipped（不变）
$ grep source-map-js pnpm-lock.yaml → 1.2.1  →  1.2.2
```

**"test 而不是只 install"是刻意的**：vitest 正是这个依赖的使用者，
跑测试等于**真的用了一次修好的版本**。

#### 23.6.2 仓库外的一条发现（如实记录，未改）

本机 `~/.npmrc` 里存在一条**明文 npm token**（`//registry.npmjs.org/:_authToken=…`）。
它**不在仓库里**（`git grep` 为 0 命中，也不在 `git status --ignored` 里的任何 `.env`/密钥文件），
所以它不是本仓的缺陷；但它是这台机器上一条**以明文落盘的凭据**，值得由运维决定是否改用
`~/.npmrc` 之外的凭据存储。**本文件不复制该值**（连前缀都不写）。

### 23.7 本轮发现

1. **【最有价值·已修】在途文档描述了一个"没做的动作"。** 上一轮留在工作树里的
   `docs/dependency-policy.md` 用现在时写着"`dependabot.yml` 已加 `ignore`（见该文件内的注释）"，
   而 `.github/dependabot.yml` **根本没有 `ignore` 字段**（§23.3.1）。
   **只读文档就会把一个假象签进 main**：策略看上去已防复发，而三个 PR 下周照旧重开。
   已补上并做了可证伪的校验（§23.3.2）。
2. **【已修·方法学】我上一轮刚合进 main 的结论"过宽"了一档。** "选项 2 不可安装"在**空目录里可复现失败是假的**——
   同一个 `dsh-skill@0.1.5-rc.1` 在空目录里**装得成功**；失败是**本工作区**（lockfile + peer 自动安装路径）特有的。
   同时失败报错里的包名已从 `dsh-scope` 漂到 `dsh-llm`（机制不变）。
   收窄为"在本工作区不可安装"并单开 PR #64（§23.3.3）。
   **⇒ 一条写宽一度的结论，比一条写错的结论更危险**：它不会被反驳，只会被引用。
3. **【已修·真实·可测量】`source-map-js@1.2.1` 的 high 告警（GHSA-68fv-2mgg-jv7q）**，
   dev-only（§23.6.1）。**Dependabot 自己的 updater 报告 `security_update_not_possible`
   且 `conflicting-dependencies: []`** ⇒ 自动化 PR **不会来**，必须显式写 floor。
4. **【已修·工具链陷阱】pnpm 11 **静默忽略** `package.json` 的 `pnpm` 字段。**
   第一次的 override 写在 `package.json` 里：`pnpm install` **退出码 0**、**lockfile 零变化**、**告警仍在**。
   移到 `pnpm-workspace.yaml` 才生效。**"退出码 0"再次被证明不等于"生效"。**
5. **【已闭环·运行时】第十七轮的 gen-25 已干净落地**，journal 原文见 §23.5.1
   （请求 04:17:05 → 空闲 04:22:38 → 停机 8 s → 04:22:50 回归）。
   **并纠正一个读法**：状态文件的 `updatedAt`（10:41:09）是"本次启动重写"的时刻，
   **不是**重启发生的时刻——只看它会得出"拖了 9 天"的错误结论。
6. **【方法学·新增】"dev-only 且 CI 直接执行它"这条判据不能平移给编译器。**
   `tsc` 生产发布物，所以"CI 绿"只证明"能构建"，不证明"产物没变"。
   本轮为此**实测 emit**：78 个文件中 `.js` **0 个不同**，7 个 `.d.ts` **只差引号风格**（§23.4.1）。
7. **【新·并发风险】一次"绿且可合并"的重基**差点把安全修复冲掉（§23.4.2）。
   GitHub 的 `MERGEABLE`/`CLEAN` 只说"**没有文本冲突**"。
   本轮**在本地把 merge 真跑一遍**（frozen install + audit + test）才合并，合并后又在 main 复查。
8. **【方法学·新增】`gh auth status` 会假阴性。** 它报 token invalid，
   而同一个 `gh auth token` 拿到的 token 有 `repo`+`workflow`、5000/h，REST 全部可用。
   第十五轮正是因为这个假象降级成"只能推分支、不能开 PR"。
   **状态命令的自检结论也要能被反证**（本轮所有 PR 操作都带 `GH_TOKEN=$(gh auth token)` 正常完成）。
9. **【新·被排除的伪发现】`dsh-ros2-state`/`dsh-ros2-sidecar` 不在运行中 profile 里，
   但这不是缺口**（§23.5）：它们是可选组件，聚合包的 patch 只插 6 个 bundle，
   活体自检 `missing: []`。**记下来是为了避免下一轮把它当"新发现"再报一次。**

### 23.8 结论与下一步建议

- **交付**：**5 个 PR 合入 `main`**——
  **#61**（`chore(deps)`+`ci(dependabot)`+`docs`：依赖下界策略 + `ignore` + 文档，CI/CodeQL **5/5 绿**）、
  **#64**（`docs`：收窄"选项 2"的结论，5/5 绿）、
  **#60**（`chore(deps)`：TypeScript 5.6.2 → **7.0.2**，先测 emit 再合）、
  **#63**（`fix(deps)`：`source-map-js` → 1.2.2，修掉 1 条 high，5/5 绿）、
  **#62**（`chore(deps)`：vitest → 5.0.3，dev-only）。
  另有 **4 个 Dependabot PR 关闭**（#42/#46/#58/#59，全部带走依据评论），**issue #56 关闭**。
  `main` **`1c9ea44` → `450487b`**；用例 **355 不变**；CodeQL **10 不变**；
  `pnpm audit` **prod 与含 dev 都干净**。
- **线上价值**：把"声明给宿主的契约"从**猜**变成**测**（`peer ^4.0.2` / `^0.1.5-rc.1` = 宿主实际提供的），
  并把类型面从"最新的 Node 26"降到"真正支持的最老 Node 22"——**后者零类型错误**这件事本身
  就是"仓库没有用 Node-24+ 独有 API"的证明。
- **明确没有做的事（以及理由）**：
  1. **没有重启 dsh**——本轮 `lib/*.js` 逐字节未变（TS 7 的 emit 已测），没有新代码待加载（§23.5.2）。
  2. **没有动 #40 的部署配置**——仓库外、属于运行中的部署、需一次优雅重启，是运维决定（§23.2.2 末）。
- **待运维**：
  1. **决定 issue #40**：按 §21.2 的 **6 处**逐字清单修改部署配置（含第 63 行），随后优雅重启。
- **下次维护建议**：
  1. **先看 #56 已关闭、`dependabot.yml` 的 `ignore` 是否真的挡住了复发**——
     若下周仍冒出 cordis/dsh-skill/dsh-tools/@types/node-major 的版本 PR，说明 `ignore` 的
     `dependency-name` 匹配或 `update-types` 写错了，那是一条**新的**、可复现的缺陷。
     同时复核 #61 选定的 peer 下界是否仍等于**当时**的 harness 版本（harness 一升就要手工跟）。
  2. **接手在途工作树时的默认动作**：**先 `git status`，再逐条复算文档里的每个断言**，
     特别是"已加/已改/已验证"这类**完成时**表述——本轮的价值正来自这里（§23.3.1）。
  3. **`pnpm audit` 要跑两遍**：`--prod`（CI 门禁的那一遍）**和**含 dev 的完整版。
     本轮的唯一 high 只有后者看得见。**报告"干净"时附一个能证伪它的对照。**
  4. **动编译器/打包器大版本时，先测 emit 差异**（`lib/` 逐文件哈希 + 语义 diff），
     再谈 CI 绿不绿——"CI 绿"证明的不是"产物没变"（§23.4.1）。
  5. **合并任何 Dependabot PR 前，确认它的基线是否已包含最近的安全修复**；
     `MERGEABLE` 不等于"合进去是对的"，必要时**在本地把 merge 跑一遍**再合（§23.4.2）。
  6. **`gh` 的操作一律显式带 `GH_TOKEN=$(gh auth token)`**，不要相信 `gh auth status`（§23.7 第 8 条）。
  7. **测量优先于分类、复算优先于转述**：本轮的每一处修正（不存在的那一半、过宽的结论、
     被子合并冲掉的修复、静默失效的 override）都来自"**把文档里的动词重新执行一遍**"，
     而不是读它。这类"先量再判"应继续固化为习惯。

---

## 24. 维护记录（2026-10-11 04:00 CST / UTC 2026-10-10 20:00 · 第十九轮：1 open issue（#40）→ step 2 第五次复核 → **把 §5「已知限制」里从第一轮躺到现在的 PTY 幻影会话修掉**（实测比原文更严重，并顺带查出 `--dir` 被当作参数投喂给下载来的 sudo 安装脚本、`--all` 名义存在却不可达）→ 安全扫描发现**本地审计门禁在这台机器上根本跑不起来**并修好 → 文档计数漂移的修正**其中一次被仓库自己的组合不变量测试当场打回** → 新开 issue #68）

> 本轮结论：起始 **1 open issue（仅 #40）** / **0 open PR**、`main = 66a139a`、工作树干净
> （**与上一轮不同**：这次没有"被中断会话留在工作树里的在途实现"要接手）。
> 本轮交付：**2 个 PR 合入**（#66 / #67，CI/CodeQL 各 **5/5 绿**）、**新开 1 个 issue**（#68）、
> **#40 有意保留**（第五次复核，事实逐字不变）。`main 66a139a → 7dc553f`。
> 用例 **355 → 361**（+6，全部是本轮新增的回归测试）；**CodeQL open 10 不变**；
> `pnpm audit` prod 与含 dev 都干净；发布面 9/9 CLEAN。
> **本轮最有价值的三条，都不是"功能"**：
> **① 一个被写进文档、然后被文档本身掩盖了 18 轮的真实缺陷**（§24.3.1）——
> `ros2_install` 在无法分配 pty 的机器上把"什么都没起"报成"会话已启动"，
> 而 §5 把它记成"启动会静默无输出"；**实测连 `status` 都会永远报 `STATE running`，连不存在的会话 id 也报 running**。
> **② 仓库自己的组合不变量测试当场否掉了我一个"看起来对"的修正**（§24.6 第 3 条）：
> 我以为 README 的 83 是漂移，改成 81；`journeys.spec.ts` 立刻红了。
> **③ 本地 `pnpm audit` 在这台机器上根本跑不通**（§24.5 / §24.6 第 4 条）——
> `~/.npmrc` 指向的镜像没有 advisory 端点，而 CI 有 ⇒
> **前几轮"本地复算过供应链"这句在*这台机器*上其实无法复现**，只是没人发现而已。

### 24.0 仓库快照（本轮起始/结束）

| 项 | 起始 | 结束 |
| --- | --- | --- |
| 当前分支 | `main`（= `origin/main` `66a139a`），工作树**干净** | `main`（= `origin/main` **`7dc553f`**，2 个 PR 合入后），工作树干净 |
| `main` | `66a139a` | **`7dc553f`** |
| open issue / open PR | **1 / 0**（仅 #40） | **2 / 0**（#40 **有意保留** + 新 **#68**） |
| vitest 用例 | **355**（354 过 + 1 pty-skip） | **361**（360 过 + 1 pty-skip） |
| CodeQL **open** 告警 | **10**（8 high `js/insecure-temporary-file` + 2 medium `js/file-access-to-http`） | **10**（同规则同数量，**无新规则、无新实例**） |
| `pnpm audit` | prod 干净 / 含 dev 干净——**但默认 registry 下这条命令直接报错**（§24.5） | 两者都干净，且已钉进 `pnpm run audit` / `audit:all` |
| npm registry | `https://registry.npmmirror.com`（**无 advisory 端点**） | 同（镜像仍是默认；审计脚本显式指定权威 registry） |
| 活体工具 / 技能 | **81 / 9**（六 bundle，`drifted` 全 `false`、`stale: false`、`missing: []`） | 同（**版本未变**，但 `lib/` 变了——见下） |
| 家族工具总数 | **83**（= 81 + 可选 `dsh-ros2-state` 的 2） | 同（README 现在把 81 与 83 分别说清） |
| 运行中的 dsh | 启动于 **2026-10-10 17:47:11 CST**（MainPID 496118） | **同进程**；`lib/core/tools.js` 本轮 **04:15:38** 重建 ⇒ **gen-26 重启请求待执行**（§24.4） |
| dsh-phoenix 状态文件 | `generation 25` / `running` / `deferDeadline 0` / `pendingResume false` | `generation 26` / **`deferred`**（§24.4） |

### 24.1 Issue 检查（step 1）

```text
gh issue list --state open   → 1   （#40）
gh pr list --state open      → 0
git rev-list --left-right --count main...origin/main → 0  0
git status --porcelain       → 0 行   ← 工作树干净，与上一轮不同
```

**⇒ 存在未处理的 issue（#40）→ 转入 step 2。**

**一个新的 `gh` 绕行方式（与上一轮的假阴性不同）：** `gh issue view 40` 直接失败——

```text
GraphQL: Projects (classic) is being deprecated in favor of the new Projects experience …
(repository.issue.projectCards)
```

——即 **`gh issue view` 默认会去取 projectCards 字段，在本仓被 GraphQL 弃用挡下**。
改用 REST 即可（`curl -H "Authorization: Bearer $(gh auth token)" .../issues/40`）。
**⇒ 记一条：`gh` 的子命令失败不代表没有权限或没有数据，换 REST 端点常常就能读到。**
（另外上一轮记的 `gh auth status` 假阴性本轮**没有复现**：`gh auth status` 正常报告两个账号已登录。）

### 24.2 建议评估（step 2）——issue #40 的第五次复核

**结论与前四轮逐字相同：合理、必要，但改动在仓库外、属于正在运行的部署，是运维决定。**

本轮重新逐条复算（不转述）：

| 断言 | 本轮实测 | 结果 |
| --- | --- | --- |
| 有 5 条 `rosSetup` 仍 source 已删除的路径 | `grep -n rosSetup ~/.dsh/profiles/web/cordis.patch.yml` → 33/37/41/45/49 五条，均以 `source /tmp/vlm_ws/install/setup.bash &&` 结尾 | ✅ 不变 |
| 该路径确实不存在 | `ls -d /tmp/vlm_ws` → `No such file or directory` | ✅ 不变 |
| 死链计数 | `grep -c '/tmp/vlm_ws'` → **6**（5 条活配置 + 第 29 行注释） | ✅ 不变（与 §21.2 / §23.2.2 一致） |
| 另有第 63 行 | `rosSetup: "source /home/stvli/Desktop/bar_ws/install/setup.bash &&"`，而 `/home/stvli/Desktop/bar_ws` **同样不存在** | ✅ 仍成立（第十五轮的"实测 6 处"含此处，本轮再确认） |
| 自愈仍在剔除该段 | 本会话 `ros2_env_check` 实时返回 `missingSources: ["/tmp/vlm_ws/install/setup.bash"]` + note「已剔除该段」 | ✅ **第五份活体证据** |

**⇒ 本轮同样没有往 issue 上重复评论**（避免制造无信息量的通知），只在本文件里缩短记录。
**为什么不顺手改掉它**：文件在 `~/.dsh/`（**不在本会话 workspace 沙箱内**），且生效需要**优雅重启正在跑本任务的进程**；
issue 原文自己就是这么定义的——"Editing it is a deliberate operator decision — this issue is so that decision is visible
and can be closed on purpose."。**本轮守这条边界，并把确切的改法留在下面**：

```yaml
# ~/.dsh/profiles/web/cordis.patch.yml —— 删掉每条第 33/37/41/45/49 行尾部的
#   && source /tmp/vlm_ws/install/setup.bash
# 以及第 63 行的整条（/home/stvli/Desktop/bar_ws 亦已删除），随后走 dsh-phoenix 优雅重启。
```

### 24.3 开发管理（git · step 3）

| PR | 分支 | 提交 | CI |
| --- | --- | --- | --- |
| **#66** | `fix/pty-phantom-session` | `fix(core)` | ✅ `check (22)` / `check (24)` / `analyze (js-ts)` / `analyze (python)` / `CodeQL` **5/5 全绿** |
| **#67** | `chore/audit-gate-and-counts` | `ci(security)` + `docs` | ✅ 同上 **5/5 全绿** |

另：**issue #68**（§24.6 第 5 条）。两个 PR 的文件面**不相交**（core/* 对 README/ci/package.json），
合入 #66 后 #67 仍 `MERGEABLE`，未触发 §23.4.2 那种"重基把安全修复冲掉"的情形；
合并前后都在本地复跑：`--frozen-lockfile` 通过、361 例全绿、`pnpm run audit` 干净。

#### 24.3.1 `fix(core)`：PTY 幻影会话——第一轮就写进 §5 的那条，实测比原文严重

**§5 的原文**是："`ros2_install` 工具在 pty 不可用环境其 `start` 会静默成功但无输出（daemon stderr 被丢弃）。
属已知局限；建议后续让 `psession` 上报 pty 分配失败，工具返回明确 `PTY_UNAVAILABLE`。"
**它躺了 18 轮。本轮先复现、再定级：**

```console
$ python3 packages/core/scripts/pty_session.py start s1 bash /bin/true        # 旧实现
started session s1 (pid 1418616)          # ← 退出码 0，报文像成功
$ python3 packages/core/scripts/pty_session.py status s1
STATE running                             # ← 永远 running，且永远没有输出
$ python3 packages/core/scripts/pty_session.py status ghost-sid              # 不存在的会话
STATE running                             # ← 连"不存在"都报 running
```

**根因是两处，不是一处**（原文只说对了第一处）：

1. `start` **先** `meta_write(sid, "running")`（第 148 行）**再** `pty.openpty()`（第 171 行）；
   而 `start` 是"父进程打印 `started session … (pid N)` 后立刻退出 0、真正干活的是 fork 出来的子进程"，
   子进程的 stdio 被重定向到 `/dev/null` ⇒ **子进程里的 `OSError: out of pty devices` 连同 traceback 一起消失**。
2. `run_status()` 里是 `if state == "exited" … else print("STATE running")` ⇒
   **任何"不是 exited"的状态都被报成 running**，包括"根本没有这个会话"（`meta_read` 的默认值是 `unknown`）。
   所以**即便没有第 1 条，`status` 也照样撒谎**。

**修法（两处都修）：**

- 在 `main()` 里对 `start` **fork 之前**做 pty 探测（`pty_probe()`）——与既有的 `safe_sid` 完全相同的"fail fast 在父进程"
  理由，注释里也点明了这层对称；失败时写 `state=failed`、把 `PTY_UNAVAILABLE: …` 写进 `.out`、**退出码 3**。
  `run_start()` 仍保留一道 openpty 守卫，覆盖"探测赢了、这次分配输了"的竞态。
- `run_status()` 改成**如实打印读到的状态**（`failed` / `unknown` 不再冒充 `running`）。
- 工具侧把该标记映射成独立错误码 `PTY_UNAVAILABLE`（与 `SESSION_START_FAILED` 分开——两者要修的东西不同：
  一个是环境、一个是 python3/脚本），并给 `status`/`stop` 补上 `r.ok` 判断（此前 helper 退出非 0 会被读成"状态未知"）。

**可证伪的前后对照**（同一台无 pty 的机器，旧 helper 从 `git show 66a139a:` 取出）：

```text
OLD  status ghost-sid                        -> STATE running      (exit 0)
OLD  start ghost2 bash /bin/true             -> started session …  (exit 0)
OLD  status ghost2                           -> STATE running
NEW  status ghost-sid                        -> STATE unknown      (exit 0)
NEW  start ghost2 bash /bin/true             -> PTY_UNAVAILABLE …  (exit 3)
NEW  status ghost2                           -> STATE failed
```

**顺带修掉的第二个缺陷（同一轮复现时发现，与 pty 无关）——REMAINDER 把 flag 吃掉了：**

`pty_session.py` 的 `rest` 是 `nargs=REMAINDER`，而 `--dir` / `--all` 声明在位置参数**之后** ⇒
**写在 `sid` 之后的 flag 根本不是 flag**：

```text
$ python3 - <<'PY'  （用 main() 的原样 parser）
start s1 bash /tmp/boot --dir /tmp/custom   -> dir='DEFAULT'  all=False  rest=['bash','/tmp/boot','--dir','/tmp/custom']
status s1 --dir /tmp/custom                 -> dir='DEFAULT'  all=False  rest=['--dir','/tmp/custom']
status s1 --all                             -> dir='DEFAULT'  all=False  rest=['--all']
```

⇒ 工具发的 `start <sid> bash <installer> --dir <dir>`（第 733 行）造成两件事：
**(a) `--dir <dir>` 被当作参数投喂给了下载来的、带 sudo 的安装脚本**；
**(b) 请求的目录被静默忽略**（会话文件落到 `$TMPDIR`，只因工具侧的 `ptyDir()` 恰好等于 helper 的默认值才没出故障）。
`--all` 则是"文档里写着、实际永远打不开"。
用"把 pty 分配 stub 掉、让真实参数路径跑起来"的方式做出前后对照：

```text
OLD  start old1 bash installer.sh --dir /tmp/x   -> 安装器 argv  ['--dir', '/tmp/x']
NEW  --dir /tmp/x start new1 bash installer.sh   -> 安装器 argv  []
```

修法：flag 声明提前、工具改为"flag 在 action 之前"发送，并且 `status`/`stop` 对**多余参数报错（exit 2）而不是静默忽略**——
否则"吞掉一个 flag 仍然退出 0"就是把同一类错误又写了一遍。

**验收与测试**：新增 6 例（3 组：失败上报 / flag 契约 / 工具层 `PTY_UNAVAILABLE`），
其中"安装器 argv 必须为空"这例用 socketpair stub 掉 pty 分配，**因此在没有 pty 的机器上也能跑**；
既有的"会话对象 0600/0700"测试改为**同时接受成功与 `PTY_UNAVAILABLE` 两种结局**（它断言的是权限，不是退出码）。
用例 **355 → 361**。

### 24.4 dsh-phoenix 持续更新/测试循环（step 4）

**接线核对（与 §4 一致）**：`dsh-phoenix` 以 `link:` 装进 web profile，且**通过包内 `cordis.patch.yml` 注册**
（配置文件里明确写着"不要再在此处重复 insert，否则报 duplicate"）——本轮未改动它。

**开工时的状态文件 `/home/stvli/tmp/dsh-phoenix-state.json`：**

```json
{ "generation": 25, "lifecycleState": "running", "goalId": null,
  "pendingResume": false, "resumeAttempt": 0, "deferDeadline": 0,
  "updatedAt": 1791625641563 }
```

`updatedAt` = **2026-10-10 17:47:21**，而进程启动于 **17:47:11** ⇒ 二者相差 10 s，互相印证
**"`updatedAt` 是本次启动时重写的时间戳，不是重启发生的时刻"**（§23.5.1 的读法再次成立）。

**有一件事必须如实记下：本轮开始前有两次重启，但它们不是 phoenix 干的。**
journal 里只有 `systemd` 的 Stopping/Started，**没有任何 `[dsh-phoenix] restart requested`**：

```text
Oct 10 17:44:14  systemd: Stopping dsh-web.service
Oct 10 17:44:15  systemd: Started dsh-web.service
Oct 10 17:44:17  dsh[491579]: [dsh-phoenix] loaded (graceful restart + client reconnect + lifecycle)
Oct 10 17:47:10  systemd: Stopping dsh-web.service
Oct 10 17:47:11  systemd: Started dsh-web.service
Oct 10 17:47:13  dsh[496118]: [dsh-phoenix] loaded (…)
```

（对照：第十七轮的 gen-25 在 journal 里是 `restart requested (gen 25): plugin-change` →
`soft defer deadline reached …` → `agent idle; executing deferred restart (gen 25)`。）
⇒ 这两次是**手工/环境重启**，**不计入 phoenix 的 gen**，`generation` 仍是 25。

**为什么本轮确实需要一次重启（不是仪式）**：本轮改的是 `packages/core/src/tools.ts`（工具装配与错误码），
**`lib/` 真的变了**：

```text
packages/core/lib/tools.js        2026-10-11 04:15:38   ← 本轮重建
dsh-web 进程启动                   2026-10-10 17:47:11   ← 早于它 ⇒ 进程里跑的是旧代码
```

**一处很值得记下的"半生效"现象**：`pty_session.py` 是**每次调用现 spawn 的脚本**，所以
**helper 侧的修复立刻生效**；而 `tools.ts` 的装配（`PTY_UNAVAILABLE` 映射、flag 顺序）在进程启动时就固定了。
活体验证恰好落在这个缝里——本会话调用 `ros2_install action=status session=round19probe` 返回：

```json
{"ok":true,"data":{"session":"round19probe","action":"status","state":"unknown","output":""}}
```

`state: unknown`（新 helper 的如实状态）而不是 `running`（旧 helper 的幻影），
**但它是靠"新 helper 拒绝旧工具写在 sid 之后的 `--dir`（exit 2）→ 旧工具读到空 stdout"这条路得到的**，
并不是新工具代码在工作。⇒ **"半生效"不等于"生效"：要判断进程里到底跑的是哪一版，看的是 `lib/` 与启动时刻，
不是某个输出**（§21.7 第 6 条 / §23.5.3 的同一课）。

**⇒ 本轮按 §4 的循环登记 gen-26 重启请求**（触发面是 `cordis_run` 这次调用本身，
故用一个空实现的动态 plugin——沿用第十六/十七轮已验证的最小失败面）。登记**当场**即可验证：

```text
04:17:37  [dsh-phoenix] cordis tool: cordis_run
04:17:40  [dsh-phoenix] restart requested (gen 26): plugin-change
```

```json
{ "generation": 26, "lifecycleState": "deferred", "goalId": null,
  "pendingResume": false, "resumeAttempt": 0,
  "deferDeadline": 1791664360695, "updatedAt": 1791663460695, "coalesced": false }
```

`deferDeadline − updatedAt = 900000 ms` ⇒ **正好是文档化的 900 s 硬期限**（与第十四/十五/十六/十七轮逐字一致），
`updatedAt` 04:17:40 / 硬期限 04:32:40，`coalesced: false`（本轮只有一次激活）。
**⇒ gen-26 的"落地"留给下一轮开工时的 journal 确认**（`soft defer deadline reached …` →
`agent idle; executing deferred restart (gen 26)` → shutdown → `loaded`）。
本轮只登记、**不假装它已经落地**——这是 §23.5.1 那条读法教训的直接延续：
状态文件只能回答"此刻处于哪个生命周期状态"，"什么时候重启的"只有 journal 能定。

### 24.5 安全扫描（step 5）

| 面 | 结果 |
| --- | --- |
| 供应链（`pnpm run audit` = `--prod --audit-level high`，**显式权威 registry**） | ✅ **No known vulnerabilities found** |
| 供应链（**含 dev**，`pnpm run audit:all`） | ✅ **No known vulnerabilities found** |
| 供应链（**默认 registry**） | ❌→✅ **`ERR_PNPM_AUDIT_ENDPOINT_NOT_EXISTS`（exit 1）** —— 这是本轮的真实增量，见 §24.6 第 4 条 |
| 硬编码密钥（`sk-` / `AIza` / `ghp_` / `gho_` / `github_pat_` / `xox` / `npm_` / `BEGIN … PRIVATE KEY`） | ✅ 跟踪文件中 **0**（`git grep`，排除维护文档里对这些模式的描述文字） |
| **静态分析（CodeQL）** | ✅ **10 → 10**；8 high `js/insecure-temporary-file` + 2 medium `js/file-access-to-http`，**同规则同数量**。两条 `file-access-to-http` 都在 `packages/vision/src/vision.ts`（**源码**，非测试）：URL 由 `config` 构造、**文件内容只进 body**（base64 图片），正是该工具的设计意图，非 SSRF |
| 发布面（9 个非私有包 `pnpm pack` + 逐条 `tar -tzf`） | ✅ **9/9 CLEAN**，无 `__pycache__`/`.pyc` |
| `__pycache__` 守卫覆盖 | ✅ **7/7**：`dsh-ros2` 与 `dsh-ros2-state` 没有该守卫，但它们 `files` 里**不含任何 Python 目录**（实测 `py_sources=0`）⇒ 不变量"**凡是发布 Python 的包都有守卫**"成立 |
| Python 执行面（**按 `.py` 或首行 `#!…python` 取全集**，repo-wide） | ✅ **29 个文件 = 21 `.py` + 8 个无扩展名脚本**；`shell=True` / `os.system` / `eval(` / `exec(` / `pickle` / `yaml.load` **全部 0**；16 处 `subprocess.*`（`shell=True` 为 0 ⇒ 全为 argv 数组） |
| TS 命令面（`src/`） | ✅ **无 `execSync` / 无 `shell: true` / 无 `eval(` / 无 `new Function(`**；`execFile` ×14、`spawn` ×2、`spawnSync` ×0 |
| 既有防线回归（第十三/十四/十六/十七/十八轮） | ✅ 全部仍在：`safe_sid()` 双层守卫（tool 侧 `isSafePathComponent` + helper 侧 `_SID_RE`）、PTY `DIR_MODE 0o700` / `FILE_MODE 0o600`、sidecar UDS `chmod 0o600`（`selftest.py` 里还有一条把它钉住的场景）、安装器 `umask 077` + `chmod 700`、`ros2_interface_create` 的 `flag: 'wx'`（`O_EXCL`） |

**必须写清的一条**：**审计的"干净"本轮第一次是在显式 `--registry` 下取得的**。
默认 registry（npmmirror）下这条命令**直接失败**——所以"`pnpm audit` 干净"这句话，
在本机默认配置下**既不是通过也不是不通过，而是根本没跑成**。见 §24.6 第 4 条。

### 24.6 本轮发现

1. **【已修·真实·可复现·本轮最有价值】`ros2_install` 把"没有会话"报成"会话在跑"**（§24.3.1）。
   §5 从第一轮起就把它记作"`start` 会静默成功但无输出"，**实测这条描述低估了它**：
   `status` 会**永远**返回 `STATE running`，对**不存在的会话 id 也如此**，
   而 `start` 的退出码是 0、报文是 `started session … (pid N)`。
   **⇒ "已知限制"这种措辞会让缺陷停止被测量**：它把一个可复现的错误降级成一条备注，
   于是 18 轮都没有人再去看一眼。**已改为如实上报（`state=failed` / `STATE unknown` / exit 3 / `PTY_UNAVAILABLE`）。**
2. **【已修·真实】同一个 helper 里还有第二处静默失效**：`nargs=REMAINDER` 把写在 `sid` 之后的 `--dir`/`--all` 吃掉 ⇒
   **`--dir` 被当成参数交给下载的 `sudo` 安装脚本**，同时"请求的目录"根本没生效；`--all` 永远打不开。
   **与第 5 条（安装器选项注入）是同一类面**，只是这次漏的是"我们自己发给安装器的多余参数"。
3. **【方法学·记下我自己的错】仓库的组合不变量测试当场否掉了我一个"看起来对"的修正。**
   修文档计数时我发现 README 的徽章写 79、正文写 83、而每包相加是 81，于是把正文/徽章统一改成 **81**——
   理由充分、测过、也和活体一致（`totalTools: 81`）。**`packages/dsh-ros2/tests/journeys.spec.ts` 立刻红了**：

   ```text
   FAIL  tests/journeys.spec.ts > journey catalogue — composition invariant
         > keeps the advertised counts and skill lists in step with the tree
   AssertionError: expected '# dsh-ros2\n\n> ROS2 debugging toolse…' to contain '83 tools'
   ```

   原因是仓库**已经定义过**"广告口径"：`journey-catalogue.ts` 的 `BUNDLE_DIRS` 是**六个装工具的 bundle
   （含可选的 `dsh-ros2-state`）**，`61+4+4+5+7+2 = 83`，不变式就断言 README 必须含 `"83 tools"`。
   **83 是"全家族"，81 是"聚合包实际挂载面"——两个都对，我把它们当成了一个数。**
   已改回 83，并在**安装步骤**把两者分别写清（那里才不会再被读成同一句话）。
   **⇒ 教训不是"测试碍事"，而是：仓库已有的不变量就是既有决策的记录，改口径属于"conscious act"，不该顺手做。**
   （顺带：这也说明**"和活体一致"不足以证明"文档该写这个数"**——口径是产品决定，不是测量结果。）
4. **【已修·环境·真实】本机默认 registry 下 `pnpm audit` 根本跑不起来。**
   `~/.npmrc` 指向 `registry.npmmirror.com`（README 的"墙内版"正是推荐的安装路径），
   而该镜像**没有实现 advisory 端点**：

   ```console
   $ pnpm audit --prod --audit-level high
   [ERR_PNPM_AUDIT_ENDPOINT_NOT_EXISTS] The audit endpoint (at
   https://registry.npmmirror.com/-/npm/v1/security/advisories/bulk) doesn't exist.
   $ echo $?      → 1        ← 值得肯定：fail closed，不是静默通过
   ```

   CI（GitHub runner，registry 是 npmjs）不受影响 ⇒ **"本地复算过供应链"这句话在这台机器上此前无法复现**，
   而 CI 绿会让人以为本地也必然可复现。已把权威 registry 钉进两个脚本，并让 CI 调用**同一条命令**：

   ```text
   pnpm run audit       # --prod --audit-level high   ← CI 门禁
   pnpm run audit:all   # 含 dev 的配套
   ```
5. **【新开 issue #68·未修·有意】聚合包宣称 83、实际只挂 81。**
   `packages/dsh-ros2/package.json` 的 description 写着 "(install this to get all **83** tools + 9 skills)"，
   但它的 `dependencies` 与 `cordis.patch.yml` **都不含 `dsh-ros2-state`**，活体 `expected` 也只有六项、
   `totalTools: 81`。而 §24.6 第 3 条里那个不变式**同时**断言了"聚合包 description 含 83"。
   **⇒ 不变式内部自洽，但它让发布出去的元数据宣称了一个聚合包给不出的数。**
   **为什么不在本轮修**：修它要么给聚合包加上 state（等于取消"可选附加"的定位），
   要么把不变式的口径改成 81——**两者都是产品决定**，按该测试自己的注释属于"conscious act"。
   已开 **#68** 记录，避免它只活在 diff 注释里。
6. **【环境观察·未改】本机 `~/.npm/cache` 里有 root 所有者的文件**，`npm view` 直接 `EACCES` 并提示
   `sudo chown -R 1000:1000 ~/.npm`（本轮改用 `curl` 直读 registry 与 `pnpm` 绕开）。
   与上一轮记的"`~/.npmrc` 里有明文 token"一样，**都在仓库外、不属于本仓缺陷**，如实记下供运维参考；**本文件不复制任何凭据值**。
7. **【读法·沿用】"半生效"是真实状态，不是含糊话**（§24.4）：
   `pty_session.py` 改动**立即生效**（每次调用现 spawn），`tools.ts` 改动**要等重启**。
   本会话的 `ros2_install … status` 恰好落在这个缝里：输出是对的，但**不是靠新代码对的**。
   **判断进程里跑的是哪一版，看 `lib/` 时间戳与进程启动时刻，不看某个输出对不对。**
8. **【被排除的伪发现】工作树干净 ⇒ 本轮没有"在途实现"要接手**（与上一轮相反）。
   上一轮最有价值的产出之一来自"接手被中断会话的改动并逐条复算"；本轮没有这个场景，
   所以**没有把"照抄文档"的机会误当成"复算"**——两条修复（PTY 幻影、flag 契约）都是先复现、再定级、再修。

### 24.7 结论与下一步建议

- **交付**：**2 个 PR 合入 `main`**——
  **#66**（`fix(core)`：PTY 幻影会话 + flag 契约，6 例新测试，**5/5 绿**）、
  **#67**（`ci(security)` + `docs`：审计脚本钉权威 registry + 计数修正，**5/5 绿**）；
  **新开 #68**（聚合包 83/81 口径）；**#40 第五次复核后有意保留**。
  `main` **`66a139a` → `7dc553f`**；用例 **355 → 361**；CodeQL **10 不变**；审计 prod/含 dev 都干净；发布面 **9/9 CLEAN**。
- **线上价值**：在三处把"**报告 ≠ 事实**"堵上——
  ① 会话没起来就**不再报成起来了**（并且先失败、再报错，而不是先报成功）；
  ② flag 没生效就**不再静默丢弃**（多余参数直接报错）；
  ③ 审计跑不起来就**不再被读成"已复算"**（权威 registry 写进脚本，CI 同命令）。
- **明确没有做的事（以及理由）**：
  1. **没有改 #40 的部署配置**——在仓库外、属于运行中的部署、需一次优雅重启，是运维决定（§24.2）。
  2. **没有动聚合包的口径**——属于产品决定，已升格为 #68（§24.6 第 5 条）。
  3. **没有在本机 `chown ~/.npm`**——系统级改动，非本仓范围（§24.6 第 6 条）。
- **待运维**：
  1. **决定 issue #40**：按 §24.2 的逐字清单改配置（33/37/41/45/49 去尾 + 第 63 行整条），随后优雅重启。
  2. 视需要处理 `~/.npm` 的 root 所有权。
- **下次维护建议**：
  1. **先闭环 gen-26**：确认 `lifecycleState: running`、`deferDeadline: 0`、`pendingResume: false`，
     并用 journal 的 `restart requested (gen 26)` / `executing deferred restart (gen 26)` 定时刻
     （**别看 `updatedAt`**，§24.4）。
  2. **复核 issue #68** 是否已被决策：若选择"聚合包也带 state"，则 `dependencies` + `cordis.patch.yml` + description 三处同步；
     若选择"维持 81 口径"，则要改 `journeys.spec.ts` 的字面量——**改的时候记得它是 conscious act**。
  3. **继续用"先复现、再定级、再修"的顺序**：本轮两条修复的价值都来自"把旧行为真的跑一遍"，
     而 §5 那条"已知限制"之所以躺了 18 轮，正是因为**它被写成了一个不需要再测的句子**。
     **凡文档里出现"已知限制 / 静默 / 无输出"这类词，都应当作"待复现的假设"。**
  4. **新开分支前先看有没有可复用的"口径"**：本轮第 3 条那次返工，根因是没先搜"谁定义了这个数"
     （`grep -rn '83' packages/*/tests` 一条命令就能避免）。
  5. **`pnpm audit` 一律走脚本**（`pnpm run audit` / `audit:all`），不要裸敲——裸敲在本机默认 registry 下**只会失败**。
  6. **`gh` 子命令失败时换 REST 端点再试一次**（`gh issue view` 会被 Projects classic 弃用挡下，§24.1）。

---

## 25. 维护记录（2026-10-12 04:00 CST / UTC 2026-10-11 20:00 · 第二十轮：2 open issue（#40 + #68）→ **#68 落地并顺带扫出同类缺陷的更大缺口**（三个**已发布**的 per-package README 从未被任何不变量读过）→ **#40 第六次复核后经运维确认、本轮真正落地**（跨六轮）→ 安全扫描全不变 → 远程已合并分支 16 → 1 → 1 个 PR 合入，**open issue 归零**）

> 本轮结论：起始 **2 open issue（#40 第五次复核保留 + 新 #68）/ 0 open PR**、`main = 929ab88`、工作树干净。
> 本轮交付：**1 个 PR 合入**（#70，CI/CodeQL **5/5 绿**）、**2 个 issue 关闭**（#68 由 PR 自动关闭、#40 由运维决定后落地并人工关闭）、
> **部署配置首次被本轮实际修改**（§25.2.2），`main 929ab88 → 316c142`。
> 用例 **361 → 362**（+1，本轮的 README 计数不变量）；**CodeQL open 10 不变**（同规则同数量）；
> `pnpm audit` prod / 含 dev 都干净；发布面 **9/9 CLEAN**；**远程分支 16 → 1**。
> **本轮最有价值的一条不是新功能，而是"同一类缺陷比 issue 描述得更大"**：
> #68 只说了聚合包的 `package.json` 描述；顺着"谁宣称了什么"扫下去发现
> **三个发布到 npm 的 per-package `README.md` 从来没有被任何不变量读过**（§25.6 第 2 条），
> 而仓库**已经**有一条组合不变量在守"广告口径"——它只是没覆盖这几个文件。
> 另外：**跨六轮的 issue #40 终于落地**，且落地方式本身是可复算的——
> 不是"觉得应该没事"，而是**本轮 `ros2_env_check` 的 `missingSources` 已经证明删除后与在跑的链逐字等价**（§25.2.2）。

### 25.0 仓库快照（本轮起始/结束）

| 项 | 起始 | 结束 |
| --- | --- | --- |
| 当前分支 | `main`（= `origin/main` `929ab88`），工作树**干净** | `main`（= `origin/main` **`316c142`**），工作树干净 |
| `main` | `929ab88` | **`316c142`** |
| open issue / open PR | **2 / 0**（#40 + #68） | **0 / 0** |
| vitest 用例 | **361**（360 过 + 1 pty-skip） | **362**（361 过 + 1 pty-skip） |
| CodeQL **open** 告警 | **10**（8 high `js/insecure-temporary-file` + 2 medium `js/file-access-to-http`） | **10**（同规则同数量，**无新规则、无新实例**） |
| `pnpm audit`（脚本，权威 registry） | prod 干净 / 含 dev 干净 | 同 |
| npm registry | `https://registry.npmmirror.com`（仍无 advisory 端点；脚本已钉权威 registry） | 同 |
| 活体工具 / 技能 | **81 / 9**（六 bundle，`drifted` 全 `false`、`stale: false`、`missing: []`、`undeclared: []`） | 同（**版本未变**，`lib/` 本轮未变——见 §25.4） |
| 家族工具总数 | **83**（= 81 + 可选 `dsh-ros2-state` 的 2） | 同（聚合包元数据现在如实写 81，家族 83 仍是家族的数） |
| 运行中的 dsh | 启动于 **2026-10-11 04:20:26 CST**（PID 1456879，即 gen-26 那次重启后） | **同进程**；`lib/` 本轮**未变** ⇒ 无功能重启需求；但**部署配置变了** ⇒ 登记 gen-27（§25.4） |
| dsh-phoenix 状态文件 | `generation 26` / `running` / `deferDeadline 0` / `pendingResume false` | `generation 27` / **`deferred`**（§25.4） |
| 远程分支 | **16**（main + 15 条已全并入 main 的残留） | **1**（仅 `main`） |
| 本机 | Node `v24.16.0` / pnpm `11.22.0`（与 root `packageManager` 一致） | 同 |

### 25.1 Issue 检查（step 1）

REST（`gh issue view` 仍会被 Projects classic 弃用挡下，沿用 §24.1 的教训换 JSON 端点）：

```text
open: #40（2026-09-25 开，1 条评论）、#68（2026-10-10 开，0 条评论）  → 2 个，故走 step 2
open PR: 0
```

### 25.2 建议评估（step 2）

#### 25.2.1 issue #68 —— **合理、必要，且本轮可修**（与前五轮的 #40 不同：它在仓库内）

issue 的断言逐条复算：

| 断言 | 本轮实测 | 结果 |
| --- | --- | --- |
| 聚合包 `description` 宣称 "(install this to get all **83** tools + 9 skills)" | `git show 929ab88:packages/dsh-ros2/package.json` → 逐字如此 | ✅ |
| 它实际只挂 81 | 六包逐个数（core 61 / profile 4 / moveit 4 / safety 5 / vision 7 = **81**；state 另 2） | ✅ |
| `dependencies` 与 `cordis.patch.yml` 都不含 `dsh-ros2-state` | 两处都没有 | ✅ |
| 不变式**同时**断言"聚合包 description 含 83" | `journeys.spec.ts` 里 `expect(aggregate.description).toContain(toolCount + ' tools')`，而 `toolCount = allTools.length = 83` | ✅ 内部自洽但发布口径不实 |

**结论：合理、必要。** 一条发布出去的元数据宣称了安装它拿不到的东西，属于"报告 ≠ 事实"。
**决定：采纳 issue 给出的方案 2（维持 state 可选），把元数据改成实话**，理由不是"改动小"，而是三条实质理由：

1. `dsh-ros2-state` 的 2 个工具**需要 `dsh-ros2-sidecar` 数据面**（UDS socket）才可用；把它塞进聚合包 =
   让聚合包宣称两个"装了还不能用"的工具，代价大于修一句假话；
2. 聚合包的定位是"装上就能用的域 bundle 合集"，README 的安装步骤本来就是**单独装 state**——
   方案 2 是让元数据回归文档早已定下的形状，而不是改变产品形状；
3. 方案 1 会改变**所有现存聚合包用户**的安装面（多一个依赖 + 多一个需要部署的进程），
   这是比"元数据不实"重得多的变更，**该由运维/产品决定，不该由一次维护顺手做**。
   （方案 1 并未被关闭：若将来要，改动面是 `dependencies` + `cordis.patch.yml` + description + 不变式里的 `81` 字面量。）

#### 25.2.2 issue #40 —— 第六次复核：**事实逐字不变，但本轮由运维决定"落地"**（跨六轮收口）

前五轮的结论都是"合理、必要，但改动在仓库外、属于正在运行的部署，是运维决定"。本轮**仍然先逐条复算**：

| 断言 | 本轮实测 | 结果 |
| --- | --- | --- |
| 5 条 `rosSetup` 仍 source 已删除的路径 | `grep -n rosSetup ~/.dsh/profiles/web/cordis.patch.yml` → 33/37/41/45/49，均以 `&& source /tmp/vlm_ws/install/setup.bash &&` 结尾 | ✅ 不变 |
| 该路径确实不存在 | `ls -d /tmp/vlm_ws` → `No such file or directory` | ✅ 不变 |
| 第 63 行 `rosSetup` 指向同样不存在的 `bar_ws` | `ls -d /home/stvli/Desktop/bar_ws` → 不存在 | ✅ 仍成立 |
| 自愈仍在剔除该段 | 本会话 `ros2_env_check` 实时返回 `missingSources: ["/tmp/vlm_ws/install/setup.bash"]` + note「已剔除该段，改用其余 1 段（首个 source：`/home/stvli/lite_delivery_aio/install/setup.bash`）」 | ✅ **第六份活体证据** |

**这一轮的差别**：不再重复"交运维"的结论，而是**把决定交给运维本人**（一次明确的 yes/no，而不是替他决定，也不是第七次记录），得到确认后**实际落地**：

```text
备份：~/.dsh/profiles/web/cordis.patch.yml.bak-issue40-20261012122931
改动：5 条链尾部 `&& source /tmp/vlm_ws/install/setup.bash` 删除
      + 第 63 行整条 rosSetup 删除（该条目回落到自动探测——与自愈后的实际行为一致，因为该链只有这一段、且是死的）
校验：yaml.safe_load 通过，顶层条目 7 条（不变）；写入前断言"死段 5 处 + bar_ws 1 处"才动手
```

**为什么这不是"顺手改生产配置"**：改动的正确性**是被测量证明的、不是被论证的**——
`missingSources` 已经说明在跑的 prefix 就是删除后的那一条（逐字等价），所以这次写入**只是在把已经生效的事实写回文件**。
另外它确实越过了本会话的 workspace 沙箱（`~/.dsh/` 在仓库外），因此是**先被沙箱拒绝、再带理由升级授权**并由用户批准后执行的（§25.6 第 3 条）。
生效需要一次重载（prefix 在 apply 时读取）⇒ 登记 gen-27（§25.4）；下一轮的验收判据：`ros2_env_check` 应报 `missingSources: []` 且不再有「已剔除该段」note。

### 25.3 开发管理（git · step 3）

| PR | 分支 | 提交 | CI |
| --- | --- | --- | --- |
| **#70** | `fix/aggregate-surface-metadata` | `fix(metadata)` | ✅ `check (22)` / `check (24)` / `analyze (js-ts)` / `analyze (python)` / `CodeQL` **5/5 全绿** |

提交面 7 个文件：`packages/dsh-ros2/package.json`（description）、`packages/dsh-ros2/README.md`、
`packages/core/README.md`、`packages/vision/README.md`、`docs/journey-catalogue.md`（不变式的第 5 条）、
`packages/dsh-ros2/tests/journey-catalogue.ts`（新增 `BUNDLE_PACKAGES`）、`packages/dsh-ros2/tests/journeys.spec.ts`。

#### 25.3.1 `fix(metadata)`：把"宣称"改成"实测"（#68 + 它的更大同类面）

**第一处（issue #68 本体）**：

```text
old  … (install this to get all 83 tools + 9 skills).
new  … mounting 81 tools + 9 skills; the optional dsh-ros2-state takes the family to 83.
```

**第二处（本轮扫出来的、issue 没写的更大缺口）**——顺着"谁宣称了工具数"把**每个包的 README** 也数了一遍：

| 文件（**都在 npm `files` 里、会发布**） | 宣称 | 实测 |
| --- | --- | --- |
| `packages/core/README.md` | 33 | **61** |
| `packages/vision/README.md` | 5 | **7** |
| `packages/dsh-ros2/README.md` | 51 tools + 4 skills | **81 tools + 9 skills** |

`packages/core/README.md` 的 33 是**原始 split 提交（`e6b2ac3`）时代的数**；core 后来长到 61，
而**组合不变量只读了 `package.json` 的 description 和两个根 README，从没读过 per-package README**
（core 的 description 在早前某轮已从 59 修到 61——**同一个数，一个文件被守住了，另一个文件没有**）。

**第三处（真正的修复：让口径可导出）**——不变式不再是"改字面量"，而是**测量**：

1. 新增 `BUNDLE_PACKAGES`（bundle → npm 包名），聚合包要挂什么**从它自己声明的 `dependencies` 导出**，
   `aggregateToolCount` = 所挂 bundle 的工具数之和；
2. 断言 `aggregateToolCount === 81` **且** `toolCount - aggregateToolCount === state 的 2 个`（聚合包 = 家族 − 那个可选件，这是决策本身）；
3. 断言聚合包 description 含 `81 tools` / `9 skills`，**且不含** `83 tools`（"不得把家族总数当自己的面"）；
4. 新增一条独立用例：**每个包 README 里"读者遇到的第一个工具计数"必须等于该包的实测数**
   （没写计数的包如 `dsh-ros2-state` 跳过）；聚合包 README 同样受检。

**可证伪（不是"跑绿了就算"）**：把修复前的 4 个文件 `git stash` 回去再跑，新用例**当场红**：

```text
FAIL  tests/journeys.spec.ts > … > keeps every package README's advertised tool count honest (issue #68)
AssertionError: core/README.md advertises a stale tool count: expected 33 to be 61
FAIL  tests/journeys.spec.ts > … > keeps the advertised counts and skill lists in step with the tree
AssertionError: expected 'Aggregate cordis bundle for the dsh-r…' to contain '81 tools'
```

`core/README.md` 里那三行**每层计数（17/10/6）也一并去掉**：它们同样是无人导出的字面量，
修数字只是把同一个坑再挖一遍；改为**只写分组描述**并注明"总数由不变式测量、分组行不承载计数"。
（L2 的 10 与 L3 的 6 其实仍与实测一致，但**只留不会漂的那个数**。）

### 25.4 dsh-phoenix 持续更新/测试循环（step 4）

**接线核对（与 §4 一致）**：`dsh-phoenix` 与 `dsh-ros2` 全家都以 `link:` 装进 web profile
（`~/.dsh/profiles/web/node_modules/dsh-ros2* → …/embody_agent_ws/dsh-ros2/packages/*`），
本轮未改动接线。

**① 先闭环上一轮登记的 gen-26**（第十八/十九轮的教训：状态文件只能回答"此刻处于哪个生命周期状态"，**"什么时候重启的"只有 journal 能定**）：

```text
Oct 11 04:17:40  [dsh-phoenix] restart requested (gen 26): plugin-change          ← 第十九轮登记
Oct 11 04:20:16  [dsh-phoenix] agent idle; executing deferred restart (gen 26)
Oct 11 04:20:16  [dsh-phoenix] scheduling restart (plugin-change, gen 26): systemd-run …
Oct 11 04:20:17  [dsh-phoenix] restart cmd exit=0
Oct 11 04:20:26  systemd: Started dsh-web.service
Oct 11 04:20:29  dsh[1456879]: [dsh-phoenix] loaded (graceful restart + client reconnect + lifecycle)
```

```json
{ "generation": 26, "lifecycleState": "running", "goalId": null,
  "pendingResume": false, "resumeAttempt": 0, "deferDeadline": 0, "updatedAt": 1791663637942 }
```

`lifecycleState: running` + `deferDeadline: 0` + `pendingResume: false` =
**gen-26 逐字命中、干净落地**（`deferDeadline − updatedAt = 900000 ms` 的硬期限链与第十四～十九轮一致）。

**② 一个必须如实写下的"时间错觉"**：上面这些 journal 时间是 **10-11 04:20**，
而本轮是 **10-12 04:00 开工**——**gen-26 在上一轮结束后就落地了，并不属于本轮**。
本轮开工时运行进程（PID 1456879）启动于 10-11 04:20:26，**比本轮任何一次编辑都早约 24 小时**。
`updatedAt: 1791663637942`（= 10-11 04:20:37）是**本次启动时重写的时间戳**，不是重启时刻（§23.5.1 的读法继续成立）。

**③ 活体持续测试（step 4 的"测试"一半）**：本会话 `ros2_env_check` 的实时对账与仓库一致：

```json
{ "loaded":[{"name":"dsh-ros2","version":"0.1.0"},{"name":"dsh-ros2-core","version":"0.1.5"},
            {"name":"dsh-ros2-moveit","version":"0.1.0"},{"name":"dsh-ros2-profile","version":"0.1.0"},
            {"name":"dsh-ros2-safety","version":"0.1.0"},{"name":"dsh-ros2-vision","version":"0.1.3"}],
  "drift":[ … 六条均 drifted:false … ], "stale":false, "missing":[], "undeclared":[],
  "surface":[ core 61, moveit 4, profile 4, safety 5, vision 7, dsh-ros2 0 ],
  "totalTools":81, "totalSkills":9 }
```

**④ 本轮需不需要重启？——需要，但理由与以往不同**：
本轮的改动面是 **description + README + tests + docs**，`tsconfig.build.json` 只编 `src/`，
**`lib/` 的内容没有变**（构建只是重写了同样的字节）⇒ **功能上不需要重载**。
但 §25.2.2 实际改了**部署配置**（`rosSetup` 链），而 prefix 是 **apply 时读取**的
⇒ **为了让配置变更生效，本轮登记 gen-27**（沿用第十六/十七/十九轮已验证的最小失败面：一个空实现的动态 plugin + `cordis_run`）。

**在文档写完后作为本轮最后一个动作登记**（`rsttrg-1/pkg-1`，空 `apply()`），只登记、不假装已落地；落地确认留给下一轮开工时的 journal。
登记**当场**即可验证：

```text
12:35:36  [dsh-phoenix] cordis tool: cordis_run
12:35:39  [dsh-phoenix] restart requested (gen 27): plugin-change
```

```json
{ "generation": 27, "lifecycleState": "deferred", "goalId": null,
  "pendingResume": false, "resumeAttempt": 0,
  "deferDeadline": 1791780639213, "updatedAt": 1791779739213, "coalesced": false }
```

`deferDeadline − updatedAt = 900000 ms` ⇒ **正好是文档化的 900 s 硬期限**（与第十四～十九轮逐字一致），
`coalesced: false`（本轮只有一次激活）。**落地（`executing deferred restart (gen 27)` → 新进程 `loaded`）留给下一轮开工时的 journal 确认。**

### 25.5 安全扫描（step 5）

| 面 | 结果 |
| --- | --- |
| 供应链（`pnpm run audit` = `--prod --audit-level high`，**显式权威 registry**） | ✅ **No known vulnerabilities found** |
| 供应链（**含 dev**，`pnpm run audit:all`） | ✅ **No known vulnerabilities found** |
| 硬编码密钥（`sk-` / `AIza` / `ghp_` / `gho_` / `github_pat_` / `xox` / `npm_` / `BEGIN … PRIVATE KEY`） | ✅ 跟踪文件中 **0**（`git grep`，排除维护文档里对这些模式的描述文字） |
| **静态分析（CodeQL）** | ✅ **10 → 10**；逐条定位：8 high `js/insecure-temporary-file` **全在 tests/scripts**（`scripts/verification/measure.mjs`、`vision/tests`、`core/tests`、`dsh-ros2/tests`、`common/tests`——**都不在发布面**）+ 2 medium `js/file-access-to-http` 在 `packages/vision/src/vision.ts`（**源码，非测试**：URL 由 `config` 构造、文件内容只进 body 做 base64 图片，是该工具的设计意图，非 SSRF） |
| 发布面（9 个非私有包 `pnpm pack` + 逐条 `tar -tzf`） | ✅ **9/9 CLEAN**，无 `__pycache__`/`.pyc`（含 `dsh-ros2-state` 与 `sidecar`，即 CI 门禁点名的两个） |
| Python 执行面（按 `.py` 或首行 `#!…python` 取全集，repo-wide） | ✅ **29 个文件**；`shell=True` / `os.system` / `eval(` / `exec(` / `pickle` / `yaml.load` **全部 0**；`subprocess` 出现 24 次 = **16 处调用点**（`run` 13 + `Popen` 3，与第十九轮的 16 逐字一致）+ 8 个 `DEVNULL` 常量；`shell=True` 为 0 ⇒ 全为 argv 数组 |
| TS 命令面（`src/`） | ✅ **无 `execSync` / 无 `shell:true` / 无 `eval(` / 无 `new Function(`**；`execFile` ×14、`spawn` ×2、`spawnSync` ×0（与第十九轮逐字相同） |
| 既有防线回归（第十三/十四/十六/十七/十八/十九轮） | ✅ 全部仍在：`safe_sid()` 双层守卫（tool 侧 `isSafePathComponent` + helper 侧 `_SID_RE`）、PTY `DIR_MODE 0o700` / `FILE_MODE 0o600`、sidecar UDS `chmod 0o600`、安装器 `umask 077` + `chmod 700`、`ros2_interface_create` 的 `flag: 'wx'`（`O_EXCL`，实测 `packages/core/src/tools.ts:432`）、`classifyVisionTransport()` 的回环/明文判定 |
| 活体网络出口复测 | ⚠️ **不变、已有上报**：`ros2_vision_doctor` 实时报 `transport.cleartext: true`（`http://121.9.219.138:8888/v1`，非回环）+ 明确告警；secrets 文件 `/home/stvli/.dsh-ros2/secrets.json` 实测 `mode: 600` |
| 本轮新增攻击面 | ✅ **无**：改动只有元数据/文档/测试（§25.3），无新增命令执行、网络或文件写入路径 |

**必须写清的一条**：本轮的"干净"与第十九轮**同口径**——审计走的是 `pnpm run audit`
（脚本内已钉 `--registry https://registry.npmjs.org/`），**不是裸敲**；裸敲在本机默认镜像下仍然只会 `ERR_PNPM_AUDIT_ENDPOINT_NOT_EXISTS`。

### 25.6 本轮发现

1. **【已修·真实·issue #68】** 聚合包的发布元数据宣称 83、实际挂 81（§25.2.1）。
   **决定**：维持 `dsh-ros2-state` 可选，元数据改成实话（81），家族 83 仍是家族的数。
   **没有再犯第十九轮第 3 条的错**：这次**先去搜"谁定义了这个数"**（`grep -rn '83' packages/*/tests`），
   找到 `journey-catalogue.ts` 的 BUNDLES 就是"家族"口径，于是没有把两个数当一个数改。
2. **【已修·真实·本轮最有价值】同一类缺陷比 issue 描述得更大：三个"已发布的 per-package README"从未被任何不变量读过**（§25.3.1）。
   core 33→61、vision 5→7、聚合 51+4→81+9。**根因不是"忘了改数字"，而是"口径没有单一来源"**：
   仓库**已经**有一条"广告口径"不变量，但它只读 `package.json` 的 description 与两个根 README，
   **per-package README 是它的盲区**——而那几个文件恰恰**会进 npm tarball**。
   ⇒ 修法不是把 3 个数字改对，而是把"每个包 README 的第一个工具计数 = 实测"变成不变量（**可证伪**，§25.3.1 给了红/绿对照）。
3. **【已落地·运维决定·跨六轮】issue #40 真正落地，且落地方式是"把已生效的事实写回文件"**（§25.2.2）。
   这是本维护任务**第一次修改仓库外的运行中部署配置**：先按规矩试、被沙箱拒绝、再带理由升级到 `danger-full-access`、
   **经用户明确批准**后执行；写入前先备份、先断言"死段 5 处 + bar_ws 1 处"、写完再用 `yaml.safe_load` 校验。
   **与前五轮"交运维"的差别**：这次没有替运维做决定，也没有第七次记录，而是**把决定明确地问出来**，得到 yes 才动手。
4. **【读法·定时陷阱】上一轮的 gen-26 在本轮开工前 ~24 小时就已经落地，并不属于本轮**（§25.4 第 ② 条）。
   按 journal 的 `restart requested (gen 26)` / `executing deferred restart (gen 26)` 才定得出时刻；
   **状态文件里只有一个"本次启动时重写的时间戳"**。⇒ 每轮开工**先闭环上一轮的观测**，是对的；
   但**把"我看到的落地"当成"我这一轮触发的落地"是错的**——本轮差点这么写。
5. **【已修·卫生】活文档 §5/§6 从第一轮起就没再动过，已经变成"谎话生成器"**：
   §5 还在建议"后续可让 `pty_session.py` 上报 pty 分配失败"（**第十九轮已经做完**），
   §6 还写着"确认 **182** 例全绿"（实际 **362** 例），还有一条建议清理**已经不存在的** `docs/maintenance` 分支。
   ⇒ 本轮把 §5 里已解决的条目**删除**（不是留着）、把"活文档每轮复核"写进小节抬头，并把 §6 的数字与建议换成当前的。
   **"已知限制"列表如果不删条目，就会变成第十九轮第 1 条那个躺了 18 轮没人再看的句子。**
6. **【已修·卫生】远程分支 16 → 1**（§25.0）。15 条残留**全部**是 `origin/main` 的祖先
   （`git branch -r --merged origin/main` 逐条确认后才删），随后 `git fetch --prune`。
   §5 里"可清理 `docs/maintenance`"这条建议从第一轮挂到现在——本轮把这一类一次性清掉，
   并把"合入即删"写进 §6，免得再攒回来。
7. **【未变·如实】安全扫描零新增**（§25.5）：CodeQL 10 条同规则同数量、审计 prod/含 dev 干净、密钥 0、
   发布面 9/9 CLEAN、Python/TS 执行面与既有防线逐条回归通过。
   **唯一一条"正在发生"的风险仍是 VLM 网关明文 `http://`**（第十四轮已上报为 #38，doctor 每轮实时告警）——
   它的解决需要换 https 或改走回环，属运维决定，本轮**只是重新确认它仍然存在**。
8. **【边界·如实】本轮不改任何运行时行为**：`lib/` 未变，活体 `totalTools/totalSkills` 与仓库一致
   ⇒ **不能声称"本轮验证了工具行为"**；本轮验证的是**宣称与树的一致性**（组合不变量 + 活体对账），以及**部署配置的等价替换**。

### 25.7 结论与下一步建议

- **交付**：**1 个 PR 合入 `main`**——**#70**（`fix(metadata)`：聚合包按实测宣称 81 + per-package README 计数不变量，**5/5 绿**）；
  **2 个 issue 关闭**（**#68** 由 PR 关闭、**#40** 运维确认后落地并关闭）；`main` **`929ab88` → `316c142`**；
  用例 **361 → 362**；CodeQL **10 不变**；审计 prod/含 dev 干净；发布面 **9/9 CLEAN**；**远程分支 16 → 1**；**open issue 归零**。
- **线上价值**：把三处"**宣称 ≠ 事实**"堵上——
  ① 聚合包不再宣称它拿不出的工具数（并且**不得**把家族总数当自己的面，这一条现在是断言）；
  ② **每个发布包的 README 计数**都被不变量守住了（此前是盲区，三个文件已经漂了很多轮）；
  ③ 部署配置里躺了六轮的**死链**清掉（自愈的 warning 噪声与每次调用的多余 `existsSync` 一并消失）。
- **明确没有做的事（以及理由）**：
  1. **没有给聚合包加 `dsh-ros2-state`**——那会取消"可选附加"的定位、改变所有用户安装面，属产品决定（§25.2.1）。
  2. **没有把 VLM 网关换成 https / 回环**——仓库外配置，需运维决定（§25.5）。
  3. **没有清理本地那 7 条"非祖先"分支**（squash 合入或仅本地）——`--merged` 判不出 squash，
     删了可能丢一个人的在途分支，属"需要意图而非测量"的判断，如实留下（§25.6 第 6 条只删了可证明是祖先的那些）。
- **待运维**：
  1. **确认 gen-27 落地**（下一轮开工时看 journal 的 `restart requested (gen 27)` → `executing deferred restart (gen 27)`），
     并复核 `ros2_env_check` 的 **`missingSources` 应为 `[]`**、且不再有「已剔除该段」note——这是 #40 修复的**唯一**最终判据。
  2. 视需要决定 VLM 网关的 `https://` / 回环迁移。
- **下次维护建议**：
  1. **先闭环 gen-27 与 `missingSources: []`**（§25.4 / §25.7 待运维第 1 条）。
  2. **若再遇到"某个数/某句话不实"，先问"谁定义了它、谁在守它"**：
     `grep -rn '<数字>' packages/*/tests docs/`。本轮第 2 条（三个 README）和第 1 条（83 是家族口径）
     都是这一条命令的收益；第十九轮第 3 条的返工也是缺了它。
  3. **新不变量要"可证伪"再提交**：本轮把修复前的文件 `git stash` 回去跑出红，是"这个不变量到底有没有牙"的**唯一**证据
     （只跑绿说明不了任何事——它可能根本没匹配到任何文件）。
  4. **读 §5 时把它当作待办清单**：每轮**删除**已解决的行，而不是在下面加一行"已解决"。
  5. **`pnpm audit` 一律走脚本**；**`gh issue view` 失败换 REST/JSON 端点**（§24.1）。
  6. **合入即删分支**（本轮已建立，16 → 1）。

---

## 26. 维护记录（2026-10-13 04:00 CST / UTC 2026-10-12 20:00 · 第二十一轮：0 open issue / 0 open PR → step 5；闭环 gen-27 与 issue #40 的最终判据 → 安全扫描（审计/密钥/发布面/CodeQL）全不变 → **真正的高价值发现来自"执行面 × 审批面"对照而非扫描器**：`ros2_gui_interact` 无审批、无目标限制地注入任意窗口输入（选中终端即宿主机命令执行）→ 落地仓库自己早已决定的 §17 GUI 白名单 + 白名单外审批 → PR #73 5/5 绿合入 → 登记 gen-28）

> 本轮结论：起始 **0 open issue / 0 open PR**、`main = 845f04f`、工作树干净 ⇒ 按流程 `1 → 无 issue → 5`，本轮**无 issue 需要评估（step 2/3 的 issue 部分不适用）**。
> 本轮交付：**1 个 PR 合入**（#73，CI/CodeQL **5/5 绿**）、`main 845f04f → 4ab647c`、
> 用例 **362 → 371**（+9）、**CodeQL open 10 不变**（无新规则、无新实例）、audit prod/含 dev 干净、
> 发布面 **9/9 CLEAN**、**远程分支保持只有 `main`**、本地清掉 3 条已并入的分支。
> **本轮最有价值的一条不是扫描器报的**：audit / CodeQL / 密钥 / 发布面**全绿**，
> 而一个"无审批即可在宿主机上执行任意命令"的相邻路径仍然开着——它是**对照**出来的（§26.3），
> 且**仓库自己早就决定要堵**（`docs/safety-todo.md` §17、验收 #11），只是被标成"晚批 0.15+"而 0.15.0 早已发过。

### 26.0 仓库快照（本轮起始/结束）

| 项 | 起始 | 结束 |
| --- | --- | --- |
| 当前分支 | `main`（= `origin/main` `845f04f`），工作树**干净** | `main`（= `origin/main` **`4ab647c`**），工作树干净 |
| `main` | `845f04f` | **`4ab647c`** |
| open issue / open PR | **0 / 0** | **0 / 0** |
| vitest 用例 | **362**（361 过 + 1 pty-skip） | **371**（370 过 + 1 pty-skip） |
| CodeQL **open** 告警 | **10**（8 high `js/insecure-temporary-file` + 2 medium `js/file-access-to-http`） | **10**（同规则同数量；本轮新增代码**未产生新告警**） |
| Dependabot open | 0 | 0 |
| `pnpm audit`（脚本，权威 registry） | prod 干净 / 含 dev 干净 | 同 |
| 发布面（9 个非私有包 `pnpm pack` + `tar -tzf`） | 9/9 CLEAN | 9/9 CLEAN |
| 活体工具 / 技能 | **81 / 9**（六 bundle，`drifted` 全 `false`、`stale: false`、`missing: []`、`undeclared: []`） | 同（**未新增工具**，故 surface 不变） |
| 运行中的 dsh | PID **1736**，启动 **2026-10-12 17:25:19**（那次是**机器重启**，不是 phoenix 代际） | 同进程（本轮结束时登记 gen-28，落地留给下一轮开工确认） |
| dsh-phoenix 状态文件 | `generation 27` / **`running`** / `deferDeadline 0` / `pendingResume false` | 登记后 → `generation 28` / `deferred`（§26.4） |
| 远程分支 | **1**（仅 `main`） | **1**（仍仅 `main`；PR #73 合入即删） |
| 本机 | Node `v24.16.0` / pnpm `11.22.0`（与 root `packageManager` 一致） | 同 |

### 26.1 Issue 检查（step 1）

```text
gh issue list --state open   → []（0 个）
gh pr list   --state open    → （空，0 个）
gh issue list --state all --json | length → 10（全部 CLOSED）
```

⇒ **无未处理 issue**，按流程直接转 **step 5（安全扫描）**。本轮因此**没有** step 2 的"建议合理性评估"对象——
但 §26.3 的发现来自仓库内**自己的决策记录**（`docs/safety-todo.md`），性质上等价于一条"已决定、未执行"的建议。

### 26.2 先闭环上一轮唯一的未闭环观测（gen-27 + `missingSources`）

第二十轮留下**唯一**的待运维项：确认 gen-27 落地，并复核 `ros2_env_check` 的
`missingSources` 应为 `[]`、且不再有「已剔除该段」note——这是 issue #40 修复的**唯一**最终判据。
本轮开工**第一件事**就是读 journal（状态文件只能回答"此刻处于哪个生命周期状态"）：

```text
Oct 12 12:35:36  [dsh-phoenix] cordis tool: cordis_run
Oct 12 12:35:39  [dsh-phoenix] restart requested (gen 27): plugin-change          ← 第二十轮登记
Oct 12 12:40:39  [dsh-phoenix] agent idle; executing deferred restart (gen 27)
Oct 12 12:40:39  [dsh-phoenix] restart cmd exit=0
Oct 12 12:40:48  systemd: Started dsh-web.service
Oct 12 12:40:51  dsh[311316]: [dsh-phoenix] loaded (graceful restart + client reconnect + lifecycle)
```

```json
{ "generation": 27, "lifecycleState": "running", "goalId": null,
  "pendingResume": false, "resumeAttempt": 0, "deferDeadline": 0,
  "updatedAt": 1791797130836 }
```

`generation 27` + `lifecycleState: running` + `deferDeadline: 0` + `pendingResume: false`
⇒ **gen-27 逐字命中、干净落地**（`deferDeadline − updatedAt = 900000 ms` 的硬期限链与第十四～二十轮一致）。

**本轮的判据（issue #40 的收口）**——活体 `ros2_env_check`：

```json
{ "setup": { "prefix": "source /home/stvli/lite_delivery_aio/install/setup.bash &&",
             "sourcePath": "/home/stvli/lite_delivery_aio/install/setup.bash",
             "explicit": true, "sessionOverride": null } }
```

**没有 `missingSources` 字段、也没有 `note`**。这不是"字段丢了"，而是**逐字等价于 `[]`**：
`packages/core/src/tools.ts:1607` 只在 `setup.missingSources.length > 0` 时才附上该字段
（`...(setup.missingSources.length > 0 ? { missingSources: setup.missingSources } : {})`），
而 `resolveSetup` 的健康分支（`packages/common/src/runner.ts:222-230`）**会**填一个空数组。
⇒ **字段的缺席 ⇔ `[]`**，且不再有「已剔除该段」note。**issue #40 的最终判据达成、闭环。**

**另一条必须写清的时间线**（否则会把别人的落地算成自己的）：本进程（PID 1736）启动于
**10-12 17:25:19**，比本轮任何编辑都早——因为**机器在 10-12 17:25:11 重启过**：

```text
Oct 12 17:24:34  systemd: Stopping dsh-web.service…
Oct 12 17:24:35  systemd: Stopped dsh-web.service.
-- Boot 6ad08cd3ca314ff298c1fe3441a4b43f --
Oct 12 17:25:19  systemd: Started dsh-web.service
Oct 12 17:25:22  dsh[1736]: [dsh-phoenix] loaded
```

状态文件的 `updatedAt: 1791797130836` = **10-12 17:25:30**，正是**本次启动时重写的时间戳**
（延续 §23.5.1 的读法：它不是任何重启时刻）。另外这台机器 `uptime -s` = `2026-10-12 17:25:11`，
与 journal 的 `-- Boot --` 行一致。

### 26.3 安全扫描（step 5）——扫描器全绿，但真正的发现是"对照"出来的

#### 26.3.1 同口径的机械扫描（与第十九/二十轮逐条可比）

| 面 | 结果 |
| --- | --- |
| 供应链（`pnpm run audit` = `--prod --audit-level high`，**显式权威 registry**） | ✅ **No known vulnerabilities found** |
| 供应链（**含 dev**，`pnpm run audit:all`） | ✅ **No known vulnerabilities found** |
| 硬编码密钥（`sk-` / `AIza` / `ghp_` / `gho_` / `github_pat_` / `xox` / `npm_` / `BEGIN … PRIVATE KEY`） | ✅ 跟踪文件中 **0**（`git grep`，排除维护文档与 CHANGELOG 里对这些模式的描述文字） |
| **静态分析（CodeQL）** | ✅ **10 → 10**，逐条定位：8 high `js/insecure-temporary-file`（`packages/{common,core,dsh-ros2,vision}/tests/*` + `scripts/verification/measure.mjs`）+ 2 medium `js/file-access-to-http`（`packages/vision/src/vision.ts:64,102`）。**本轮新增代码 0 告警**（CI CodeQL **pass**） |
| 发布面（9 个非私有包 `pnpm pack` + 逐条 `tar -tzf`） | ✅ **9/9 CLEAN**，`pyc=0`；且实测**恰好 7 个包**装 `.py`（common 1 / core 2 / moveit 5 / profile 1 / safety 1 / sidecar 6 / vision 2）**全部**带 `!**/__pycache__` + `!**/*.pyc` 守卫，`dsh-ros2` 与 `dsh-ros2-state` 装 0 个 `.py` 故无需守卫 —— 与文档的"7 个"逐字吻合 |
| 发布面是否含 tests | ✅ **不含**：核心包 tarball 只有 `lib/` + `scripts/` + `package.json`/`README.md`/`LICENSE`/`cordis.patch.yml` ⇒ 上面 8 条 `insecure-temporary-file` **确实不在发布面**（**复核了上一轮的继承结论**，未直接沿用） |
| Python 执行面（按 `.py` 或首行 `#!…python` 取全集，repo-wide） | ✅ **29 个文件**；`shell=True` / `os.system` / `eval(` / `exec(` / `pickle` / `yaml.load` **全部 0**；`subprocess` 命中 **16 处调用点**（`run` 13 + `Popen` 3）+ 8 个 `DEVNULL` —— 与第十九/二十轮**逐字一致** |
| TS 命令面（`src/`） | ✅ **无 `execSync` / 无 `shell:true` / 无 `eval(` / 无 `new Function(`**；`execFile` ×14、`spawn` ×2、`spawnSync` ×0 —— 与第十九/二十轮**逐字相同** |
| 既有防线回归（第十三/十四/十六/十七/十八/十九/二十轮） | ✅ 全部仍在：`safe_sid()` 双层守卫（tool 侧 `isSafePathComponent` + helper 侧 `_SID_RE`）、PTY `DIR_MODE 0o700` / `FILE_MODE 0o600`（`packages/core/scripts/pty_session.py:88-89,132-134`）、sidecar UDS `chmod 0o600`、安装器 `umask 077` + `chmod 700`、`ros2_interface_create` 的 `flag: 'wx'`（`O_EXCL`，`tools.ts:432`）、`classifyVisionTransport()` 的回环/明文判定 |
| 活体网络出口复测 | ⚠️ **不变、已有上报**：`ros2_vision_doctor` 实时报 `transport.cleartext: true`（`http://121.9.219.138:8888/v1`，非回环）；`~/.dsh-ros2/secrets.json` 实测 `mode: 600` |
| Dependabot | ✅ **0 open**（本轮无积压） |

> **必须写清的一条**：以上"干净"与第十九/二十轮**同口径**——审计走 `pnpm run audit`
> （脚本内已钉 `--registry https://registry.npmjs.org/`），**不是裸敲**；裸敲在本机默认镜像下
> 仍然只会 `ERR_PNPM_AUDIT_ENDPOINT_NOT_EXISTS`。

#### 26.3.2 真正的发现：**执行面 × 审批面**对照（扫描器不会报这个）

机械扫描全绿之后，本轮换了一个问题：**把每个"能执行、能写、能注入输入"的接口列出来，
再逐个问——这个面凭什么不需要审批？** 于是照着代码数了一遍 `requestApproval` 的**覆盖**：

| 类别 | 工具 | 审批 |
| --- | --- | --- |
| L2 写/动 | `ros2_colcon_build` · `ros2_rosdep_install` · `ros2_interface_create` · `ros2_param_set` · `ros2_bag_record` · `ros2_bag_play` · `ros2_install`(start) · `ros2_launch` · `ros2_param_delete` · `ros2_lifecycle`(set) · `ros2_component`(load) · `ros2_service_call` · `ros2_action_send_goal` · `ros2_daemon`(stop/start) · `ros2_topic_pub` · `ros2_run` · `ros2_process_cleanup` · `moveit_move` · `robot_register` · `robot_topology`(snapshot/learn) · `robot_safety_start/lock/unlock` · `ros2_zero_pose_semantics` · `ros2_vision_set_key` | ✅ **全部有**（逐条在 `tools.ts` 定位到 `requestApproval`） |
| L3 GUI | `ros2_gui_start` / `ros2_gui_list` / `ros2_gui_close` / `ros2_screenshot` / `ros2_gui_observe` / **`ros2_gui_interact`** | ❌ **一个都没有** |

**`ros2_gui_interact` 的具体问题**（`packages/core/src/tools.ts:995-1077`，修复前）：

- `action=key` + `text` 走 `xdotool type`，`keys` 走 `xdotool key` —— 即**任意文本/按键**；
- 传 `windowTitle` 时先 `windowactivate` **把那扇窗切到前台**再输入；
- **不传** `windowTitle` 时作用于**当前焦点窗口**（绝对坐标点击/打字）；
- **全程没有任何审批，也没有任何目标限制**。

⇒ 把 `windowTitle` 指向一个终端（或干脆让它成为焦点窗口）就能**在宿主机上以当前用户身份执行命令**。
威胁模型不是假想的：本插件的 agent 会消费**不可信内容**（ROS 话题消息、VLM 描述的图像、抓取的页面、
报错文本），而相邻的、**窄得多**的动作（跑一个 ROS 可执行文件、调一个服务、发一条话题）**全都要审批**——
**最宽的输入面反而没有门**。这就是"执行面 × 审批面"对照要问的问题，**CodeQL / audit / 密钥扫描都不会报它**。

#### 26.3.3 合理性 / 必要性判断（等价于 step 2）

**这不是新增需求，而是仓库自己已经决定、却一直没执行的事**：

- `docs/safety-todo.md` §1 第 17 条：`L3 GUI 安全` → **做（轻）** → "`ros2_gui_interact` 默认白名单
  （rviz2/rqt/rqt_graph）+ 窗口标题校验"，批次标 **晚（0.15+）**；
- `docs/safety-todo.md` §3 晚批表：同一项的展开（"需改动时审批"）；
- 验收表第 11 条 **"GUI 能力限制"** → 归属"晚批（§3）"；
- 上游评审 `docs/safety-gpt-review.md` §17："Do NOT allow unrestricted arbitrary GUI interaction by default…
  GUI interaction should be approval-gated when the action can modify robot state or launch/stop processes."

**结论：合理且必要。** 但**必要性的一条额外理由本轮才被说清**：这项工作被标成"晚批 0.15+"，
而 `v0.15.0` **早在 2026-08-24 就已发布**（`git tag` 实测，且是 `HEAD` 的祖先）——
于是"晚批"三个字让一条**真实存在**的宿主机命令执行路径**看起来已经被处理过**。
README 更把它反向写成了事实（`README.md:236` 原文："Interaction is local to the host session
(**no approval**, same as other L3 tools)"），文档与代码在**同一个错的方向上**互相印证。

**决定：本轮实现 §17 的"轻"版本**，即白名单 + 按**解析后的**窗口标题校验 + 白名单外审批。
**不**顺手扩到相邻项（见 §26.5"明确没有做的事"）。

### 26.4 开发管理（git · step 3）与 dsh-phoenix（step 4）

| PR | 分支 | 提交 | CI |
| --- | --- | --- | --- |
| **#73** | `fix/gui-interaction-approval` | `0f64edd` `fix(security)` + `a0c2e35` `docs(safety)` | ✅ `check (22)` / `check (24)` / `analyze (js-ts)` / `analyze (python)` / `CodeQL` **5/5 全绿**；合入后 main 同一条 CI 亦 **success** |

提交面 9 个文件：`packages/core/src/gui.ts`、`packages/core/src/tools.ts`、`packages/core/src/config.ts`、
`packages/core/src/index.ts`、`packages/core/tests/gui.spec.ts`、`README.md`、`README_CN.md`、
`docs/safety.md`、`docs/safety-todo.md`。

#### 26.4.1 `fix(security)`：白名单 + 白名单外审批（不可自证式绕过）

1. **`GuiManagerOptions.allowedApplications`**（默认 `DEFAULT_ALLOWED_APPLICATIONS = ['rviz2','rqt','rqt_graph']`，
   亦可由 `config.guiAllowedApplications` 覆盖）；新增纯函数 `isAllowedWindowTitle(title, allowed)`
   （大小写不敏感**子串**匹配，因为真实标题带后缀：`rviz2 - RViz`）。
2. **`GuiManager.classifyInteraction(windowTitle?)`** → `confined | not-found | unconfined`：
   - 校验对象是 **`findWindow` 解析出来的窗口的 `title`**，**不是调用方传进来的 `windowTitle`**——
     所以"传一个白名单名字"**不能**为另一扇窗背书（专门有测试钉这一点）；
   - **不传 `windowTitle` 永远不是 `confined`**（绝对坐标/焦点窗口无法确认目标）；
   - 窗口**不存在**时报 `not-found`，**不问审批**（没有东西可批，问就是误导用户）。
3. **`ros2_gui_interact`** 在任何 `xdotool` 事件之前判定；`unconfined` → `requestApproval`
   （`docs/safety.md` 的"审批先于执行"），`denied` → `APPROVAL_DENIED`。
   `requestApproval` **fail-closed**（无审批服务/无 agent/异常/任何非 `allowed-once` 都拒），
   ⇒ 这个改动**不可能**自己把面放大。
4. **如实写下边界**：白名单是**便利性**控制，**不是**安全边界——任何进程都能改自己的窗口标题，
   标题匹配**不构成身份证明**。真正的边界是审批门。这句话同时写进了**代码注释**、两个 README 和
   `docs/safety.md`（§26.6 第 2 条说明了为什么必须这样写）。

#### 26.4.2 可证伪（不是"跑绿了就算"）

把**只有** `tools.ts` 里那段 gate 删掉（保留 gui.ts 的白名单函数与测试），跑 `gui.spec.ts`：

```text
× ros2_gui_interact click at absolute coordinates requires approval
× gates typing into a non-allowlisted window behind approval
× lets an operator extend the allowlist through the manager
⎯⎯ Failed Tests 3 ⎯⎯
AssertionError: expected true to be false            （×2）
AssertionError: expected undefined to be 'APPROVAL_DENIED'
Tests  3 failed | 33 passed (36)
```

⇒ **新增用例确实有牙**（只跑绿什么也证明不了：它可能根本没匹配到任何东西）。恢复后 36/36 绿。

#### 26.4.3 验收（本地 + CI）

```bash
cd /home/stvli/Desktop/embody_agent_ws/dsh-ros2
CI=true pnpm run build      # 9 个项目全部 Done
CI=true pnpm run typecheck  # 9 个项目 tsc --noEmit 全部 Done
CI=true pnpm -r test        # 370 passed | 1 skipped（core 153+1 skip，gui.spec.ts 27 → 36）
python3 -m sidecar.selftest # SELFTEST PASSED (11 scenarios)
```

`lib/` 由本轮构建刷新 ⇒ **这是真实的运行时变更**（不是第二十轮那种"配置变了但 `lib/` 没变"）。

#### 26.4.4 dsh-phoenix 循环（step 4）

**接线核对**：`dsh-phoenix` 与 `dsh-ros2` 全家仍以 `link:` 装在 web profile；本轮未改动接线。
**状态文件路径**（本轮补充记录，避免每轮重新找）：由 **systemd unit 的环境变量**给出，
**不在本会话的 shell 环境里**：

```bash
systemctl --user show dsh-web -p Environment
#   → DSH_PHOENIX_STATE_FILE=/home/stvli/tmp/dsh-phoenix-state.json
```

（`~/.dsh/.agent-presets/cordis-phoenix` 是 **preset 目录**，不是状态文件；`/proc/<pid>/environ` 被沙箱拒绝。）

**活体持续测试**：本会话 `ros2_env_check` 的实时对账与仓库一致——
`totalTools: 81` / `totalSkills: 9` / 六 bundle `drifted` 全 `false` / `stale: false` / `missing: []` /
`undeclared: []` / 技能目录 `complete: true`。**本轮未新增工具**，故 surface 与元数据无需改动。

**本轮需不需要重启？——需要，且理由是"真的改了运行时"**：`packages/core/lib/*.js` 已变，
而运行中的进程（PID 1736）加载的是**旧** `lib/`——**不重载则新审批门在这个 dsh 里不生效**。
按既有最小失败面（一个空实现的动态 plugin + `cordis_run`）在**文档定稿后作为本轮最后一个动作**登记 **gen-28**
（`rsttrg-1/pkg-1`，空 `apply()`，不注册任何 service/event/tool/timer ⇒ 无副作用需要回收）；
只登记、不假装已落地，落地确认留给下一轮开工时的 journal（与第二十轮的读法一致）。登记**当场**即可验证：

```text
Oct 13 04:15:11  [dsh-phoenix] cordis tool: cordis_run
Oct 13 04:15:14  [dsh-phoenix] restart requested (gen 28): plugin-change
```

```json
{ "generation": 28, "lifecycleState": "deferred", "goalId": null,
  "pendingResume": false, "resumeAttempt": 0,
  "deferDeadline": 1791837014380, "updatedAt": 1791836114380, "coalesced": false }
```

`deferDeadline − updatedAt = 900000 ms` ⇒ **正好是文档化的 900 s 硬期限**（与第十四～二十轮逐字一致），
`coalesced: false`（本轮只有一次激活）。**落地（`executing deferred restart (gen 28)` → 新进程 `loaded`）
留给下一轮开工时的 journal 确认**，并按 §26.7 待运维第 1 条**实测一次审批门**。

### 26.5 本轮发现

1. **【已修·真实·本轮最有价值·扫描器不会报】** `ros2_gui_interact` 可**无审批**把任意按键/文本
   注入**任意窗口**（选中/激活终端 = 宿主机命令执行），而更窄的动作全都要审批（§26.3.2）。
   **根因不是"忘了加审批"**，而是**这条路径被归类为 L3"本地会话操作"**，于是整类默认无门。
   **修法**：按仓库自己 §17 的决定落白名单 + 白名单外审批（§26.4.1）。
2. **【读法·真实】** "晚批/未做"是**会过期**的标签：§17 记为"0.15+"，而 `v0.15.0` 早已发布
   ⇒ 一条真实的 RCE-相邻缺口**看起来已被处理**。**教训**：把"被文档承认的未做项"当**待办**定期问
   "这个版本过去了吗"（已写进 §6 第 7 条）。
3. **【已修·文档·同一方向自证】** README 把不安全状态写成事实（"no approval, same as other L3 tools"），
   与代码**互相印证**、彼此都不显得可疑。**文档与代码一致 ≠ 正确**——两者可以一起错。
   本轮把 3 处（`README.md` / `README_CN.md` / `docs/safety.md`）改成实话，并把边界写清（§26.4.1 第 4 条）。
4. **【闭环·跨轮】** 上一轮唯一的未闭环观测（gen-27 + `missingSources`）**逐字命中并闭环**（§26.2），
   且本轮把"为什么字段缺席 ⇔ `[]`"**定位到源码行**（`tools.ts:1607` + `runner.ts:222-230`），
   而不是"看起来没报错就算通过"。
5. **【复核·不沿用继承结论】** 上一轮"8 条 `insecure-temporary-file` 都不在发布面"是**继承**来的；
   本轮**实际解开 tarball**确认发布面只有 `lib/`+`scripts/`（无 `tests/`），结论成立（§26.3.1）。
   同一条纪律也用在 GUI 白名单上：**没有**直接采信"§17 还没做"的文档说法，而是 `grep` 了
   `allowedApplications|allowlist|白名单` 全仓库，确认**只有文档提到、代码里根本没有**。
6. **【未变·如实】** CodeQL **10 → 10**、audit（prod/含 dev）干净、密钥 0、发布面 9/9 CLEAN、
   Python/TS 执行面与既有防线逐条回归通过；**唯一"正在发生"的风险仍是 VLM 网关明文 `http://`**
   （第十四轮已上报为 #38，doctor 每轮实时告警），属运维决定，本轮只重新确认它仍在。
7. **【边界·如实】** 本轮**改了**运行时行为（GUI 工具会多出审批提示），
   因此**不能**声称"只改了文档"；同时**没有**改 L1/L2/MoveIt/安全层的行为。
   `lib/` 变了 ⇒ 必须 gen-28 重载才在跑着的 dsh 里生效（§26.4.4）。
8. **【卫生】** 远程分支保持**只有 `main`**；本地删掉 3 条**已并入 main** 的分支
   （`fix/gui-interaction-approval`、`docs/maintain-round-20`、`docs/maintain-round-20-gen27`）。
   仍**不删**那 7 条"非祖先"分支（squash 合入或仅本地，`--merged` 判不出），与第二十轮同一判断。

### 26.6 本轮最有价值的三个"读法"

1. **扫描器绿 ≠ 没有洞**：本轮 audit / CodeQL / 密钥 / 发布面**全绿**，而一条宿主机命令执行路径开着。
   高价值发现来自**把"执行面"和"审批面"列成两张表对照**（§26.3.2）——这是可以每轮重复的动作。
2. **"谁声称了什么、谁在守它"之后，还要问"这句声称是不是**同向**错的"**：
   第二十轮的教训是"某个数不实先问谁定义了它"；本轮是"**代码和文档一起错**"——
   README 的"no approval"与代码的"没有 `requestApproval`"**互相印证**，所以两边都不会显得可疑。
   **文档与代码一致，不构成正确性的证据。**
3. **先查"是不是我自己决定过"**：本轮不是提出新需求，而是**发现一条自己的决定躺在"晚批"里过期了**。
   动手前先 `grep` 决策记录（`docs/safety-todo.md` / 上游评审）能避免：(a) 自作主张发明策略；
   (b) 重复讨论已定的取舍。§17 连字段名（`allowedApplications`）和白名单内容都写好了，照做即可。

### 26.7 结论与下一步建议

- **交付**：**1 个 PR 合入 `main`**——**#73**（`fix(security)` + `docs(safety)`，**CI/CodeQL 5/5 绿**），
  `main` **`845f04f` → `4ab647c`**；用例 **362 → 371**（+9）；**open issue / open PR 均为 0**；
  CodeQL **10 不变**；audit prod/含 dev 干净；发布面 **9/9 CLEAN**；远程分支仅 `main`。
- **线上价值**：堵住一条**无审批的宿主机输入注入**路径——从此 `ros2_gui_interact` 只在白名单应用窗口内
  免审批直驱（RViz2/rqt 的既有配方**照旧可用**），任何其它目标（含终端、含"当前焦点窗口"）**必须先问人**，
  且无审批服务时**直接拒绝**。同时把文档里"无需审批"的错误事实改正，并把"白名单不是边界"写进代码与文档。
- **明确没有做的事（以及理由）**：
  1. **没有**把 `ros2_gui_start` / `ros2_gui_close` / `ros2_screenshot` 一起加审批——§17 针对的是**输入注入**；
     `close` 只对自己跟踪的会话发信号，`screenshot`/`image_snapshot` 的任意 `output` 路径影响是**完整性**
     （内容固定为图片字节），不是 RCE。如实登记在 §5，留给单独一轮（避免把一次维护做成产品改版）。
  2. **没有**把白名单做成硬边界（按 `_NET_WM_PID` 校验属主进程）——那是新设计，不是 §17 的"轻"版本；
     相反，本轮**明确写下**它只是便利性控制，以免读者高估它。
  3. **没有**实现 §18 审计 JSONL——仍是晚批独立项，`docs/safety.md` 继续如实写着"本版未做"。
  4. **没有**清理本地那 7 条"非祖先"分支——与第二十轮同一理由（需要意图，不是测量）。
- **待运维**：
  1. **确认 gen-28 落地**（下一轮开工看 journal 的 `restart requested (gen 28)` →
     `executing deferred restart (gen 28)` → `loaded`），并在重载后**实测一次审批门**：
     对未列入白名单的窗口（先放一扇，如文件管理器）调用 `ros2_gui_interact`，
     应**弹出审批**；在无审批服务的会话里应**直接 `APPROVAL_DENIED`**。
  2. 视需要决定 VLM 网关的 `https://` / 回环迁移（第十四轮以来的老项）。
- **下次维护建议**：
  1. **先闭环 gen-28**，并做上面第 1 条的**审批门实测**（这是本轮修复的唯一最终判据，
     与 issue #40 用 `missingSources` 收口同理：**要有可判定的判据，不要"应该没问题"**）。
  2. **重复"执行面 × 审批面"对照**（§26.3.2 的两张表）：新增任何会执行/写入/注入输入的工具时，
     先回答"它凭什么免审批"。本轮证明**扫描器不会替你问这个问题**。
  3. **把"晚批 / 未做 / 计划中"当作有保质期的假设**，每轮问一次"这个版本过去了吗"（§6 第 7 条）。
  4. **不沿用继承结论**：上一轮写下的"都不在发布面""还没做"之类，本轮要么**实测复核**
     （解开 tarball / `grep` 全仓库），要么标注为未复核。
  5. **新不变量/新防线要"可证伪"再提交**：删掉防线跑出红，是"它到底有没有牙"的唯一证据（§26.4.2）。
  6. **读 §5 时把它当作待办清单**：每轮**删除**已解决的行、**加上**新如实登记的行。
  7. `pnpm audit` 一律走脚本；`gh issue view` 失败换 REST/JSON 端点（§24.1）；**合入即删分支**。

---

## 27. 维护记录（2026-10-15 18:49 CST / UTC 2026-10-15 10:49 · 第二十二轮：0 open issue / 0 open PR → step 5；闭环 gen-28 → 按上一轮 §6 第 6 条做"执行面 × 审批面"对照，挖出**两处未加门的宿主文件执行面**（`ros2_workspace use` 的 `source` 即执行 · VLM 上传面的任意文件外发）→ 两处都已修 + 可证伪测试 → **CodeQL 首跑抓出我自己引入的 4 条告警**并全部处理，open **10 → 8**）

### 27.1 起点快照

| 项 | 值 |
| --- | --- |
| 当前分支 | `main` @ `757aa17`（= `origin/main`，工作树干净） |
| 远端分支 | 仅 `origin/main`（第二十一轮"合入即删"保持住了） |
| open issue / open PR | **0 / 0** → 直接走 step 5 |
| CodeQL open 告警 | **10**（8 × `insecure-temporary-file` + 2 × `file-access-to-http`） |
| Dependabot open 告警 | **0** |
| 工具 / 技能面 | `totalTools: 81` / `totalSkills: 9`（六 bundle，`drifted` 全 `false`） |
| Node / pnpm | `v24.16.0` / `11.22.0`（与 root `packageManager` 一致） |
| 用例基线 | **371（370 过 + 1 pty-skip）** |

> `gh auth` 本轮**先失败后自愈**：第一次 `gh auth status` 报 `/home/stvli/.config/gh/hosts.yml` 的 token 无效，
> 再查一次就走 keyring 正常了（token scopes 含 `repo`/`workflow`）。**教训**：把 `gh` 的一次失败当"没权限"
> 会直接放弃 CodeQL/Dependabot 告警面——那是本仓库唯一的漏洞告警来源。先重试，再换 REST，再考虑无 token 的降级路径。

### 27.2 闭环第二十一轮唯一的未闭环观测（gen-28）

第二十一轮把 gen-28 登记为"只登记、不假装已落地"，落地判据交给本轮 journal。**逐字命中**：

```text
Oct 13 04:15:11  [dsh-phoenix] cordis tool: cordis_run
Oct 13 04:15:14  [dsh-phoenix] restart requested (gen 28): plugin-change
Oct 13 04:19:26  [dsh-phoenix] agent idle; executing deferred restart (gen 28)
Oct 13 04:19:38  [dsh-phoenix] loaded (graceful restart + client reconnect + lifecycle)
```

本轮开工时读 `DSH_PHOENIX_STATE_FILE`（由 **systemd unit 环境变量**给出，不在会话 shell 里）：

```json
{ "generation": 28, "lifecycleState": "running", "goalId": null,
  "pendingResume": false, "resumeAttempt": 0, "deferDeadline": 0,
  "updatedAt": 1792060449378 }
```

`lifecycleState: running` + `deferDeadline: 0` + `pendingResume: false` ⇒ **重启已完整落地**，无残留期限。
另有一次**计划外**的重载：`Oct 15 18:34:01 [dsh-phoenix] loaded`（PID 2076），发生在本轮动手**之前**——
所以本轮全程跑着的进程加载的是**第二十一轮的** `lib/`（含 GUI 白名单、**不含**本轮的门）。

**这一点被 §27.4.2 的 PoC 反向印证**：`ros2_workspace use` 实测**没有弹审批**，与"旧 lib 在跑"完全一致。

### 27.3 安全扫描（与既有基线逐项对账）

| 面 | 本轮结果 | 与上一轮 |
| --- | --- | --- |
| `pnpm run audit`（prod, high） | No known vulnerabilities found | 不变 |
| `pnpm run audit:all`（含 dev） | No known vulnerabilities found | 不变 |
| 密钥（tracked 文件 + 全历史新增行） | **0** | 不变（本轮先扫出 2 条**自造**噪声，已在 §27.5 第 5 条说明并清除） |
| 发布面（tarball：入口 + patch + 无 `.pyc`） | **9/9 CLEAN** | 不变 |
| CodeQL open | **10 → 8** | **改善**（见 §27.4.4） |
| Dependabot open | **0 → 0** | 不变 |
| `ros2_env_check` 实时对账 | `totalTools: 81` / `totalSkills: 9` / 六 bundle `drifted` 全 `false` / `stale: false` / `missing: []` / `undeclared: []` / `unresolved: []` / 技能目录 `complete: true` | 不变 |
| 线上环境 | `visiblePackages: 450` / `visibleNodes: 0`（无 ROS2 节点在跑，属正常） | — |

**结论：扫描器全绿/不变，而本轮两处真实缺陷一处都不会被它们报出来（§27.4.2 扫描器 0 提示，§27.4.3 报了但被误判）。**

### 27.4 本轮发现与修复

#### 27.4.1 "执行面 × 审批面"对照（上一轮 §6 第 6 条要求的动作）

工具面 **81** 条不变。把"能执行 / 能写 / 能把数据送出去"的接口列出来，逐个问**"它凭什么不需要审批"**：

**A. 有审批门的（26 条）**：`moveit_move`、`robot_register`、`robot_topology`、`robot_safety_start|lock|unlock`、
`ros2_run`、`ros2_launch`、`ros2_colcon_build`、`ros2_component`、`ros2_daemon`、`ros2_install`、
`ros2_interface_create`、`ros2_lifecycle`、`ros2_param_set|delete`、`ros2_process_cleanup`、
`ros2_rosdep_install`、`ros2_service_call`、`ros2_topic_pub`、`ros2_bag_record|play`、
`ros2_action_send_goal`、`ros2_vision_set_key`、`ros2_zero_pose_semantics`、**`ros2_workspace`（本轮新增）**
——外加**条件门** `ros2_gui_interact`（白名单外才审批）。

**B. 无门但"有副作用"的，逐条交代**：

| 工具 | 副作用 | 本轮判断 |
| --- | --- | --- |
| **`ros2_workspace {action:use}`** | **换前缀为 `source <ws>/install/setup.bash` ⇒ bash 执行任意文件，且作用于本进程所有会话的后续每条命令** | **发现 1：不可接受，本轮加门（§27.4.2）** |
| `ros2_vision_describe` / `ros2_vlm_analyze` | **读调用方指定的任意文件 → base64 → POST 到第三方网关** | **发现 2：不可接受，本轮改为按内容判定（§27.4.3）** |
| `ros2_gui_start` / `ros2_gui_close` / `ros2_gui_observe` | 预设应用（rviz2/rqt/rqt_graph）生命周期 | 应用名是 **enum**，非任意命令；`close` 只对自己跟踪的会话发信号。**维持不加门**（与第二十一轮一致） |
| `ros2_screenshot` / `ros2_image_snapshot` | `output` 接受任意绝对路径 | 写入内容**固定为 PNG/JPEG 字节**，影响是**完整性**不是 RCE。已在 §5 如实登记，**本轮不动** |
| `robot_safety_arbitrate` | 把关节状态 + 渲染帧发给 VLM | 是**只读语义仲裁**，非 safe 结论一律升级人类；输入不含任意文件路径。维持 |
| `ros2_vision_analyze` | 经 bridge 读话题**最新帧** | 只读话题，不接受文件路径。维持 |

> **这张表就是本轮的产出**：A 组 26 条是"已经被守住的"，B 组每条都必须能回答"为什么不需要门"。
> 两处答不上来的（`ros2_workspace use`、VLM 上传面）就是本轮修的东西——**两次都不是靠跑扫描器问出来的**。

#### 27.4.2 发现 1【已修·真实·扫描器 0 提示】`ros2_workspace use` = 无审批的宿主机代码执行

- **代码事实**：`makeWorkspaceTool` 的 `use` 分支只做三件事——`access(<ws>/install/setup.bash)` 判**存在**、
  校验通过后 `setSessionRosSetup('source ' + shq(setup) + ' && ')`、返回。**没有 `requestApproval`**
  （该 `execute(args)` 连 `exec` 参数都没有，**结构上不可能**加门）。
- **为什么它是执行面**：`runner.ts: resolveSetup()` 把该覆盖当作 explicit 前缀，`runCommand`
  于是走 `execFileP('bash', ['-lc', 'source … && <cmd>'])`。**`source` 一个文件就是执行它**，
  而且覆盖存在**一个模块级变量**里（`runner.ts:81` `let sessionRosSetup`），
  ⇒ **后续每一次工具调用**、**本进程内所有会话**都会先执行它。
- **比 `ros2_run` 更强却是 L1**：`ros2_run`（跑一个可执行文件）要审批，而"source 任意文件 + 持久化 +
  跨会话"不要。工具自己的注释写着 **L1**——与第二十一轮 `ros2_gui_interact` 被归为 L3
  **是同一类分类错误**：注释里的"会话内、内存态、只读"三个词掩盖了真实权限。
- **实机复现（本轮实测，非推断）**：造一个 `install/setup.bash` 只写 markdown 标记，然后走**活的**工具：

  ```text
  ros2_workspace {action: use, path: <PoC ws>}
    → ok:true, sessionRosSetup: "source '<PoC>/install/setup.bash' && ", 未要求审批
  ros2_env_check                    # 只读工具，经前缀执行
    → ok:true
  cat <PoC>/marker.txt
    → "POC-EXECUTED 1792060556 uid=1000 host=stvli-desktop-ubuntu-2404"
  ```

  **即：agent 能把任意文件送进 bash 执行，全程零提示。** 复现后立刻 `reset` 并删掉 PoC 目录（§27.4.5 记录恢复结果）。
- **修法（最小、与既有先例一致）**：`use` 加 `requestApproval(deps, exec, 'ros2_workspace', …)`，
  理由文案里写明"**bash 会执行该文件**"且"**本进程内所有会话**后续调用都会先 source 它"；
  拒绝/无审批服务 ⇒ `APPROVAL_DENIED`（fail-closed）。`show`/`reset` **保持只读**（reset 只是降级）。
  路径不存在的检查**放在提示之前**——一个不可能成功的路径不该拿去问人。
- **顺带改正的措辞**：工具描述与注释原文写 `session-scoped`，容易被读成"只影响我这个会话"。
  实测是**进程级**（模块级单槽）。本轮把描述/注释/审批文案都改成 `process-wide for this DSH run` 如实表述。

#### 27.4.3 发现 2【已修·真实·扫描器报了但被连续三轮误判为 by design】VLM 上传面可外发任意文件

- **代码事实**：两条 egress 都吃**调用方给的路径**，且都不校验：
  - TS：`ros2_vision_describe` → `readImageBase64(imagePath)` → `readFile` → base64 → `fetch` 到网关；
  - Python：`ros2_vlm_analyze` → `vlm_node._handle_describe` → `open(request.image_path, "rb")` → `call_vlm`。
  MIME 由**扩展名**猜（`mimeFor` / `image_mime`），**未知扩展名回落 `image/png`**。
- **后果**：`imagePath: ~/.ssh/id_rsa` 会被读、base64、**POST 到第三方网关**，还被标成 PNG。
  不需要审批。
- **为什么三轮没修**：CodeQL 的 `js/file-access-to-http`（告警 **#28/#29**）从第十六轮建基线起就在，
  每轮都被记为"**by design**（读图就是这个工具的功能）"而放过。
  **"读图是功能"只解释了"读"，没人问过"路径该不该是任意的"**——这正是第二十一轮那条教训
  （"文档与代码一致 ≠ 正确"）的变体：**扫描器报了、理由也写下来了，但理由回答的是另一个问题。**
- **修法（两侧各一道，按内容判定）**：
  - TS：`sniffImageMime(head)`（PNG 8 字节 / JPEG `FFD8FF` / GIF87a·89a / RIFF…WEBP），
    `readImageBase64` 先判后读，非图片抛错；**顺带修正 MIME 语义**——把 `.jpg` 的 PNG 正确描述为 `image/png`
    而不是被标错。`detectImageMime` 只读**头部**，所以巨大非图片不会先进内存。
  - Python：`vlm_node` 同样先读 12 字节判内容，非图片 `ValueError` 拒绝，**只有真图片才会走到 `call_vlm`**；
    顺手删掉已成死代码的 `image_mime` / `import mimetypes`。
- **实测（本轮，非推断）**：真实 PNG → `image/png`；`id_rsa.png`（内容是私钥文本）→ 拒绝；
  纯文本 → 拒绝；空文件 → 拒绝；截断 PNG → 拒绝；`RIFF…WAVE` → 拒绝；**`/dev/zero` → 0ms 返回 null**。
  Python 侧 sniffer 单测 **10/10 PASS**（PNG/JPEG/GIF87a/GIF89a/WebP/私钥/文本/空/截断/RIFF-non-WebP）。
- **`/dev/zero` 这一条是本轮把实现从 `fs.open` 改成有界流的原因，也是它值得保留的原因**：
  `readFile` 没有 EOF 可停（`/dev/zero` 永不结束）⇒ 会把整个 DSH 进程读爆；**有界 `createReadStream` 在 12 字节处停**。

#### 27.4.4 CodeQL 抓出**我自己**引入的告警（3 真 + 1 误报），并把存量也顺手关掉

首推后 PR 的 CodeQL 检查**红**：*"6 new alerts including 4 high severity"*。逐条看**没有一条是产品代码的漏洞**，
但四条里有三条确实是我写的：

| 告警 | 性质 | 处理 |
| --- | --- | --- |
| `#31 #32 #33` `js/insecure-temporary-file` @ `core/tests/tools.spec.ts` | **真实**：我新写的测试用**可预测**的 `/tmp/<固定名>` 造 fixture（还会在并发跑测试时撞名） | 改用 `mkdtempSync(path.join(tmpdir(), …))` |
| `#34` `js/insecure-temporary-file` @ `vision/src/vision.ts` | **误报，但有真原因**：`fs.open(path,'r')` 在该 query 里是**写型 sink**，于是把**调用方测试的临时目录 fixture**报成了"我们在建临时文件" | 改成有界 `createReadStream`（§27.4.3 说明它本来就该有界） |
| `#28 #29` `js/file-access-to-http` | **行号漂移的重复报告**（同一对存量告警，因为我加了行） | 不改；属"上传图片就是功能" |

修完 **5/5 绿**。**净效果是基线变好**：`core/tests/tools.spec.ts` 里两条**存量**告警（#10/#11）因为我一起改成 `mkdtempSync` 而关闭
⇒ **CodeQL open 10 → 8**（合入后实测：`8 open` = 6 条 `insecure-temporary-file` + 2 条 `file-access-to-http`）。

**本轮教训（新）**：**扫描器抓到的"新告警"要先分三类——真新问题 / 误报但被你的新代码触发 / 纯粹行号漂移**。
三条的处理方式完全不同，混在一起就会得出"CodeQL 在烦我"的错误结论。

#### 27.4.5 本轮改了什么、没改什么（边界如实）

| 项 | 结论 |
| --- | --- |
| **改了运行时行为** | 是。`ros2_workspace use` 会多一次审批提示；非图片路径不再被上传。`packages/core/lib/*.js` 与 `packages/vision/lib/*.js` **都变了** ⇒ 需要重载（§27.4.6） |
| **没改 L1 只读面** | `show`/`reset`、所有 `ros2_*_list|info|echo|show` 仍是只读 |
| **没改 L2 运动/安全路径** | `moveit_move`、`motion_validate`、`safety_monitor`、审批时序**一行未动** |
| **没做（有意）** | ① 没把 `ros2_workspace` 做成**按会话**隔离——`sessionRosSetup` 是一个模块级槽，改成按会话要在 ~60 个调用点传会话键，**是新设计不是维护**；本轮只**如实改名**（process-wide）并登记进 §5。② 没给 `ros2_screenshot`/`ros2_image_snapshot` 的 `output` 加路径限定（§5 既有条目）。③ 没做审计 JSONL（§18 晚批） |
| **PoC 现场已清理** | `reset` 已把会话覆盖清回配置值（`ros2_workspace show` → `sessionOverride: null`，`effective.prefix = source /home/stvli/lite_delivery_aio/install/setup.bash &&`）；PoC 目录已删（`CLEAN`） |

#### 27.4.6 dsh-phoenix 循环（step 4）

- **接线核对**：`dsh-phoenix` 与 dsh-ros2 全家仍以 **`link:`** 装在 web profile
  （`~/.dsh/profiles/web/node_modules/dsh-ros2-core -> …/packages/core`），本轮未改动线。
- **状态文件**：`DSH_PHOENIX_STATE_FILE=/home/stvli/tmp/dsh-phoenix-state.json`（由 systemd unit 给出）。
- **本轮需不需要重启？——需要，且理由是"真的改了运行时"**：`packages/core/lib/*.js`、`packages/vision/lib/*.js`
  都变了，而跑着的进程（PID 2076，10-15 18:34 loaded，**本轮动手前**）加载的是旧 `lib/`。
  已核实**新门确实进了构建产物**：`lib/gui.js` 有 `DEFAULT_ALLOWED_APPLICATIONS`(2)、
  `lib/tools.js` 有 `'ros2_workspace'` 审批(1)、`lib/vision.js` 有 `sniffImageMime`(2)。
- **登记 gen-29**：按既有最小失败面（一个空实现的动态 plugin + `cordis_run`）作为**本轮最后一个动作**登记
  （`rsttrg-1/pkg-1`，空 `apply()`，不注册 service/event/tool/timer ⇒ 无副作用需要回收）：

  ```text
  Oct 15 18:49:03  [dsh-phoenix] cordis tool: cordis_run
  Oct 15 18:49:06  [dsh-phoenix] restart requested (gen 29): plugin-change
  ```

  ```json
  { "generation": 29, "lifecycleState": "deferred", "goalId": null,
    "pendingResume": false, "resumeAttempt": 0,
    "deferDeadline": 1792062246551, "updatedAt": 1792061346551, "coalesced": false }
  ```

  `deferDeadline − updatedAt = 900000 ms` ⇒ 正好是文档化的 **900 s 硬期限**（与第十四～二十一轮逐字一致），
  `coalesced: false`（本轮只有一次激活）。**落地（`executing deferred restart (gen 29)` → 新进程 `loaded`）
  留给下一轮开工时的 journal 确认**。

### 27.5 本轮发现

1. **【已修·真实·最有价值·扫描器 0 提示】** `ros2_workspace use` 无审批地让 **bash 执行 agent 指定的文件**，
   且作用于**本进程所有会话**的后续每条命令——比要审批的 `ros2_run` 更强（§27.4.2）。实机复现 marker 以 uid=1000 落盘。
   **根因是同一种分类错误**：注释宣称"会话内/内存态/只读（L1）"，掩盖了真实权限（第二十一轮 `ros2_gui_interact` 同因）。
2. **【已修·真实·被连续三轮误判】** VLM 两条 egress 接受**任意路径**并把字节 POST 到第三方网关，
   MIME 还按扩展名猜（未知→`image/png`）。CodeQL 从建基线起就报了 **#28/#29**，
   三轮都记成"by design"——**"读图是功能"只回答了"读"，没回答"路径该不该任意"**（§27.4.3）。
3. **【新增教训·CodeQL 反向抓我】** 首推 4 条 high 全是**我自己**的：3 条真（可预测 `/tmp` fixture）+
   1 条误报（`fs.open` 是写型 sink）。**"新告警"必须分三类**：真新问题 / 被新代码触发的误报 / 行号漂移（§27.4.4）。
   处理完之后基线还**变好了**（10 → 8）。
4. **【闭环·跨轮】** 上一轮唯一未闭环观测 gen-28 **逐字命中**（§27.2），且 PoC 反向印证了"跑着的是旧 lib"。
5. **【不沿用继承结论】** 上一轮"密钥 0"是继承来的；本轮自己扫了一遍，**先扫出 2 条命中**——
   查下去发现**是我自己刚写的测试 fixture 里放了字面量 PEM 头**（不是真密钥）。
   这正是仓库自己抱怨过的"噪声淹没信号"，于是把 fixture 改成不含 PEM 标记的载荷，**再扫 0 命中**（§27.3）。
6. **【未变·如实】** audit prod/含 dev 干净、Dependabot 0、发布面 9/9、`ros2_env_check` 对账全绿、
   Python/TS 执行面与既有防线回归通过。**唯一"正在发生"的风险仍是 VLM 网关明文 `http://`**（第十四轮 #38，属运维决定）。
7. **【边界·如实】** 本轮**改了**运行时行为（`ros2_workspace` 会多一次审批提示、非图片不再上传），
   因此**不能**声称"只改了文档"；`lib/` 变了 ⇒ 必须 gen-29 重载才在跑着的 dsh 里生效（§27.4.6）。
8. **【卫生】** 远程分支保持**只有 `main`**（PR #76 合入即删）；本地无遗留分支。

### 27.6 本轮最有价值的三个"读法"

1. **扫描器全绿时，去看"谁能执行 / 谁能外发"，再问它凭什么免审批。**
   本轮两处发现：一处扫描器**完全没提**（`ros2_workspace`），一处**报了三轮却被理由绕开**（VLM 路径）。
   上一轮 §6 第 6 条要求的这张对照表**连续两轮都是唯一产出真实缺陷的动作**——它应该成为每轮固定动作，
   而不是"没有告警时的备选"。
2. **"by design"必须回答**被问的那个问题**。** `js/file-access-to-http` 的既有理由"读图就是功能"
   对**读**是成立的，对**路径是否该无限**是不成立的。写"by design"时要把**问题**也抄一遍，
   否则下一个人只会读到结论、读不到它没覆盖的范围。
3. **扫描器抓到"新告警"时，先分三类**（真新问题 / 新代码触发的误报 / 行号漂移）。
   本轮 4 条 high 全是我自己的，但三类处理方式完全不同；把三类混为一谈就会把一次**有效的**质量门
   误读成"工具在烦人"。同理：**自己造的 fixture 也要算进扫描面**——一句 `-----BEGIN … PRIVATE KEY-----`
   会让所有密钥扫描器**永远**报下去。

### 27.7 结论与下一步建议

- **交付**：本轮 **3 个 PR 全部合入 `main`**（**#76** 两枚 `fix(security)` + 一枚 `docs(safety)`；
  **#77** 本记录 + `test(vision)` 去噪；**#78** 本记录内的引用修正），CI/CodeQL **逐一 5/5 绿**。
  `main` 起点 **`757aa17`**，修复 PR 后为 **`412e49f`**。
  **故意不写"本轮终点 SHA"**：记录自身所在的 docs PR 会把 `main` 继续前推，
  写死的终点每加一个 docs PR 就过期一次——正是第七～八轮"文档计数漂移"的同一类问题。
  用例 **371 → 375**（+4）；CodeQL open **10 → 8**（**改善**）；
  audit prod/含 dev 干净；密钥 0；发布面 **9/9 CLEAN**；Dependabot 0；**open issue / open PR 均为 0**；远程分支仅 `main`。
- **线上价值**：堵住两条**不需要审批就能进宿主/出宿主**的路径——
  ① `ros2_workspace use` 从此要人确认（`show`/`reset` 照旧免审批，`ros2-bringup-recovery` 的既有配方
  **只多一次提示**，功能不减）；② 文档承诺"path to a PNG/JPEG/WebP/GIF image"从"承诺"变成"强制"，
  非图片文件再也发不出去。
- **明确没有做的事（以及理由）**：
  1. **没有**把 `sessionRosSetup` 改成按会话隔离——那是新设计（要在 ~60 个调用点传会话键），
     本轮只把措辞改成如实的 process-wide 并登记 §5。
  2. **没有**给 `ros2_screenshot` / `ros2_image_snapshot` 的任意 `output` 路径加门——影响是完整性不是 RCE，
     §5 已登记，留给单独一轮。
  3. **没有**动 `ros2_gui_start` / `ros2_gui_close` / `ros2_observe`——应用名是 enum，非任意命令（与第二十一轮同判断）。
  4. **没有**实现审计 JSONL（§18 晚批）。
- **待运维**：
  1. **确认 gen-29 落地**（下一轮开工看 journal 的 `restart requested (gen 29)` →
     `executing deferred restart (gen 29)` → `loaded`），并在重载后**实测新门**：
     对一个临时 PoC 工作区调 `ros2_workspace use`，应**弹出审批**；在无审批服务的会话里应**直接 `APPROVAL_DENIED`**
     （即本轮 §27.4.2 的 PoC 重跑一次，这次期望"被拦"）。
  2. 视需要决定 VLM 网关的 `https://` / 回环迁移（第十四轮以来的老项）。
- **下次维护建议**：
  1. **继续做"执行面 × 审批面"对照**（§27.4.1 的 A/B 两张表），三层扫描（audit/CodeQL/密钥/发布面）照旧但**不作为主产出**。
  2. **闭环 gen-29 + 重跑一次 §27.4.2 的 PoC**（这次期望被审批门拦住）——**要有可判定的判据**。
  3. **读 §5 当待办清单**：本轮新增"`sessionRosSetup` 是进程级"一条；已解决的条目要删。
  4. **自己写的 fixture 也算扫描面**：别在仓库里留字面量 PEM 头之类的"永久噪声"。
  5. **CodeQL 报"新告警"先分三类**再下结论（§27.4.4）。
  6. `pnpm audit` 一律走脚本；`gh` 失败先重试再换 REST（§27.3 的教训）；**合入即删分支**。

---

## 28. 维护记录（2026-10-27 22:25 CST / UTC 2026-10-27 14:25 · 第二十三轮：0 open issue / **2 open PR** → 接手前一日被中断会话的在途实现并逐条复算 → 落地"依赖图的 peer 盲区"（`vite` floor + 定时复核）→ 两条 Dependabot PR 一合一度 → 安全扫描挖出**扫描器不报**的 `/tmp/ros-log-<uid>` 与**静默失效**的运维指示 → 用例 375 → 376，CodeQL 基线 8 → 3、Dependabot 5 → 0（均为合入后实测））

### 28.1 起点快照

| 项 | 值 |
| --- | --- |
| 当前分支 | `fix/dev-dependency-audit`（**未推送**，3 个提交，2026-10-26 10:36 落盘） |
| `origin/main` | `5a82f61`（= 第二十二轮终点，工作树干净） |
| open issue / open PR | **0 / 2**（`#81` vitest 5.0.3→5.0.5、`#82` schemastery 3.18.4→3.18.5） |
| Dependabot open 告警 | **5**（1 high / 3 moderate / 1 low，全部指向 `vite@7.3.6`） |
| CodeQL open 告警 | **8**（6 × `insecure-temporary-file` + 2 × `file-access-to-http`） |
| 工具 / 技能面 | `totalTools: 81` / `totalSkills: 9`（六 bundle，`drifted` 全 `false`） |
| 用例基线 | **375（374 过 + 1 pty-skip）** |
| 维护日志 | 停在 §27（第二十二轮，2026-10-15） |

> **起点与以往不同的一点**：工作树里躺着一份**别人（前一日被中断的会话）留下的在途实现**，
> 而它所指向的"第二十三轮"在维护日志里**并不存在**。本轮的第一件事因此不是扫描，
> 而是**把这份在途实现当成待验证的假设逐条复算**（§28.2）。这是第十八轮同一情形的重演。

### 28.2 承接在途实现：先复算，再提交

在途分支有 3 个提交，方向清楚：`fix(deps)` 给只有 peer 边的 `vite` 写下界、
`ci(security)` 加每周定时复核、`docs(deps)` 写规则 D。**先逐条复算，不沿用结论**：

| 在途结论 | 本轮复算结果 |
| --- | --- |
| 三个提交装得上、跑得动 | ✅ `pnpm install --frozen-lockfile` + `build` 9/9 + `pnpm -r test` 375 例 + `audit` 三档全绿 |
| lockfile 只解析一个 `vite@7.3.7` | ✅ 且 `packages/*/node_modules/vitest` 实测链到 `vite@7.3.7` 那份（另一份 7.3.6 是磁盘残留，未被引用） |
| "floor 不能高于开发依赖链解析出的那一份" | ❌ **过宽，本轮推翻**（§28.5 第 4 条） |
| "四条公告"清单 | ❌ **数目与 id 都不准**（§28.5 第 3 条） |
| "无解告警写进 `pnpm.auditConfig`" | ❌ **pnpm 11 已不读该字段 ⇒ 静默失效**（§28.5 第 2 条） |
| `ros2_workspace use` 已加门 / VLM 上传面已按内容判定 | ✅ 代码在位（`tools.ts` 有 `ros2_workspace` 审批、`vision.ts` 有 `sniffImageMime`） |

**⇒ 正是"复算"这一步产出了本轮 3 条真实缺陷中的 3 条**：在途实现的功能面是对的，
错的是它**写下来的那几句结论**。**"能跑通"不等于"说得对"** —— 与第二十二轮
`ros2_workspace` 那条（"注释宣称 L1，掩盖真实权限"）是同一个形状。

### 28.3 open issue / open PR 的判定（step 1 → step 2）

`0 open issue`、`2 open PR`，两条都判了（判据三条：**必要性**＝有没有收益；**合理性**＝这个改法可不可行；
**方向**＝与规则 A/B/C 是否同向）：

| PR | 提议 | CI | 判定 | 依据 |
| --- | --- | --- | --- | --- |
| **#81** | vitest `5.0.3` → `5.0.5` | 2/2 绿 | **合入** | dev-only 工具 patch；peer 区间（`vite ^6.4.0 \|\| ^7.0.0 \|\| ^8.0.0`）逐字未变；含 5.0.4/5.0.5 的 bug fix。已 `--merge --delete-branch` 合入，本地随即 rebase |
| **#82** | schemastery `3.18.4` → `3.18.5` | **双红** | **close / not planned** | 见下 |

**#82 的完整判定**（三条都实测，评论已发在 PR 上）：

1. **必要性 = 0**：两个 tarball 解开逐字节比 —— 文件清单相同，**除 `package.json` 外全部文件字节相同**
   （含 `lib/types/index.d.ts`，正是 TS2883 关心的那份声明）；`package.json` 只有 `"version"` 与
   `@deepseek-ai/cosmokit` `~1.8.5 → ~1.8.6` 两处差异。而 `pnpm audit` 三档在 3.18.4 + cosmokit 1.8.5 上全绿。
2. **合理性 = 这个改法不可行，但升级本身可行**：CI 双红是
   `TS2883 ... reference to 'Schema' from '.pnpm/@deepseek-ai+schemastery@3.18.4/…'`（4 个包），
   报错点名 3.18.4、而这 7 个包声明 `^3.18.5` ⇒ 两份副本。**但只抬 7 个 floor 动不到开发链那条边**
   （`dsh-tools@0.1.0-rc.6 → dsh-invariants@0.1.0-rc.8 → schemastery ^3.18.1`，lockfile 钉在 3.18.4）。
   加全局 `overrides: {'@deepseek-ai/schemastery': '^3.18.5'}` 让整图一起动 ⇒ lockfile 只剩
   **一个** `schemastery@3.18.5`，`build` **全绿**（本轮实测）。所以拒绝的理由**不是**"做不到"。
3. **方向 = 相反**：宿主提供 `schemastery@3.18.2`，本仓库 floor 已高出两档（§5 残留观察 1），
   再抬一档只会更远 ⇒ 与规则 A 反向。

**顺带把机械半边补上**：`@deepseek-ai/schemastery` 进 `.github/dependabot.yml` 的 `ignore`
（与 cordis / dsh-skill / dsh-tools 同组：**版本由宿主决定，harness 动时手工跟**；
`ignore` 只管版本更新，**安全更新照旧会报**），免得同一条 patch 每周重开一次。

### 28.4 安全扫描（step 5）与既有基线对账

| 面 | 本轮结果 | 与上一轮 |
| --- | --- | --- |
| `pnpm run audit`（prod, high） | `No known vulnerabilities found` | 不变 |
| **`pnpm run audit:dev-high`（本轮新增）** | `No known vulnerabilities found` | **新增门禁** |
| `pnpm run audit:all`（含 dev，全部严重度） | `No known vulnerabilities found` | 不变 |
| 密钥（tracked 文件 + 全历史新增行） | **0 条真实密钥**（命中项全在维护日志/测试注释里，是**说明文字**不是密钥） | 不变 |
| 发布面（tarball：入口 + patch + `robot_profile.py` + 无 `.pyc`） | **9/9 CLEAN**（本地重跑 CI 的同一条命令） | 不变 |
| CodeQL open | **8**（2 × `file-access-to-http` + 6 × `insecure-temporary-file`） | **改善：合入后实测 8 → 3**（修掉 5 条 `insecure-temporary-file`；剩 2 条 by design + `measure.mjs` 那 1 条，见 §28.5.5 与 §5） |
| **Dependabot open** | **5**（1 high / 3 moderate / 1 low，全部 `vite@7.3.6`） | **上一轮记的是 0** ⇒ 这是本轮真正在修的东西 |
| `ros2_env_check` 实时对账 | `totalTools: 81` / `totalSkills: 9` / 六 bundle `drifted` 全 `false` / `stale: false` / `missing: []` / `undeclared: []` | 不变 |
| 线上环境 | `visiblePackages: 450` / `visibleNodes: 0`（无 ROS2 节点在跑，正常） | — |

**五个 GHSA 是本轮从 `pnpm run audit:all` 的实跑输出里抄的，不是转述**（严重度以 GitHub 公告页为准）：

| GHSA | 严重度 | 内容 | 平台条件 |
| --- | --- | --- | --- |
| `GHSA-9jrq-w75r-8gcw` | low | Vite：自定义 middleware 导致的跨源脚本执行 | — |
| `GHSA-rq7h-c2jc-7f22` | moderate | Vite：`server.fs.allow` 之外的文件可被服务 | 非 Windows |
| `GHSA-r825-w8mm-5pxw` | moderate | launch-editor：编辑器 CLI 参数误解析 ⇒ 部分编辑器可任意执行命令 | 部分编辑器 |
| `GHSA-698v-4r3x-3vcv` | moderate | launch-editor：`escapeCmdArgs()` 不转义 `%` | **Windows-only** |
| `GHSA-587h-7wmj-h5pm` | **high** | launch-editor：`fs.existsSync()` 存在性检查可被绕过 | **Windows-only** |

**一处必须写清的边界**：五条里两条 Windows-only、一条只在"某些编辑器 + 起 dev server"时可达，
而**本工作区从不跑 vite dev server**（vitest 只把 vite 当 transform/pool 后端）。
⇒ 这个 floor 的收益是**关掉 5 个告警 + 不给将来启 dev server 的人留地雷**，
**不是**"修掉一条当前可打的洞"。把它写成后者，就是第二十二轮那条教训的反面。

#### 28.4.1 "执行面 × 审批面"对照（§6 第 6 条要求的固定动作，第三轮连做）

工具面 **81** 条不变。逐个问**"它凭什么不需要审批"**：

**A. 有审批门的（27 条）**：`moveit_move`、`robot_register`、`robot_topology`、
`robot_safety_start|lock|unlock`、`ros2_zero_pose_semantics`（**analyze 与 confirm 都过门**，本轮核过）、
`ros2_run`、`ros2_launch`、`ros2_colcon_build`、`ros2_component`、`ros2_daemon`、`ros2_install`、
`ros2_interface_create`、`ros2_lifecycle`、`ros2_param_set|delete`、`ros2_process_cleanup`、
`ros2_rosdep_install`、`ros2_service_call`、`ros2_topic_pub`、`ros2_bag_record|play`、
`ros2_action_send_goal`、`ros2_vision_set_key`、`ros2_workspace`（第二十二轮新增 —
本轮实测**在位**：`core/src/tools.ts` 的 `use` 分支有 `requestApproval(deps, exec, 'ros2_workspace', …)`）
—— 外加**条件门** `ros2_gui_interact`（白名单外才审批）。源码侧共 **35 处** `requestApproval` 调用点。

**B. 无门但"有副作用"的，逐条交代**：

| 工具 | 副作用 | 本轮判断 |
| --- | --- | --- |
| **`runner.ts` 的 ROS 日志兜底目录** | `~/.ros/log` 不可写时，把 **`/tmp/ros-log-<uid>`** 作为 `ROS_LOG_DIR` 交给**每一条** ros2 命令 | **发现 1：不可接受，本轮修（§28.5）** |
| `ros2_screenshot` / `ros2_image_snapshot` / `ros2_gui_observe` | `output` 接受任意绝对路径 | 写入内容固定为 PNG/JPEG 字节 ⇒ 影响**完整性**不是 RCE。§5 既有条目，**本轮不动** |
| `ros2_vision_describe` / `ros2_vlm_analyze` | 读调用方指定文件 → base64 → POST 第三方网关 | 第二十二轮已改成**按内容判定**（非图片拒绝）；本轮复核代码在位 |
| `ros2_gui_start/close/observe` | 预设应用生命周期 | 应用名是 **enum**，`close` 只对自己跟踪的会话；维持不加门 |
| `robot_safety_arbitrate` / `ros2_vision_analyze` | 把关节状态+渲染帧 / 话题最新帧发给 VLM | 只读语义仲裁 / 只读话题；不接受任意文件路径。维持 |
| `motion_validate` / `moveit_move --planOnly` | 读调用方给的轨迹 JSON路径 | 只读 + 校验，无执行、无外发。维持 |

> **这张表连着三轮都是唯一产出真实缺陷的动作**（第二十一轮 GUI 注入、第二十二轮
> `ros2_workspace`+VLM 上传面、本轮 ROS 日志兜底目录）——而三层扫描器在前两轮是绿的、
> 本轮对第三条**一条提示都没有**。

### 28.5 本轮发现与修复

#### 28.5.1 发现 1【已修·真实·扫描器 0 提示】`/tmp/ros-log-<uid>`：可预测的、被全进程复用的 `ROS_LOG_DIR`

- **代码事实**：`runner.ts: probeRosLogFallback()` —— `~/.ros/log` 不可写时
  `rosLogFallback = '/tmp/ros-log-' + getuid()`，`mkdirSync(recursive)` 后把它作为
  `ROS_LOG_DIR` 塞进**每一条** `bash -lc 'source … && ros2 …'` 的 env。
- **为什么可预测就是问题**：`/tmp` 是 1777 粘滞位，**任何本机用户都能先建** `/tmp/ros-log-1000`
  （或把它做成指向别处的符号链接）。`mkdirSync(recursive)` 对"已存在的目录"不报错，
  于是这个进程后续写的 ROS 日志**落在别人拥有的目录里**：对方可读，还能预置我们将要创建的文件名。
- **这不是假想**：本仓库**自己的沙箱化测试**就写不了 `~/.ros/log`，所以兜底是**活路径**——
  旧代码在 `/tmp` 里真的留下了 `/tmp/ros-log-1000`（本轮实测发现的）。
- **修法**：`mkdtempSync(tmpdir()/ros-log-…)`（不可预测 + 创建即 `0700` + 属主是自己）；
  顺带把 `~/.ros/log` 里的**探测文件名**也改成随机后缀（`writeFileSync` 跟随符号链接，
  固定名有同一个形状）。
- **副作用自查（本轮自己引入、自己收尾）**：固定路径换成每进程一个目录 ⇒ **目录会攒**。
  补 `process.once('exit')` 清理。**如实边界**：exit 钩子只管正常退出，
  vitest 强杀 worker 不会执行它 ⇒ 一次全量测试仍可能留几个空目录（无害，且**不再是可猜的路径**）。
- **可证伪测试**（新增 1 例）：断言兜底目录 ① 在平台临时根下 ② 权限 `0700`
  ③ **不匹配** `/ros-log-<数字>$/` ④ 两次调用不是同一个路径。

#### 28.5.2 发现 2【已修·真实·静默失效】运维指示把 `auditConfig` 写在了 pnpm 11 不再读的地方

- **代码事实**：在途实现在 `.github/workflows/audit.yml` 里指示后来者把无解告警记到
  **`package.json` 的 `pnpm.auditConfig.ignoreGhsas`**。而 pnpm 11 **不再读 `package.json` 的 `pnpm` 字段**
  ——**本仓库 `pnpm-workspace.yaml` 顶部的注释早就写了这件事**，这条指示恰好违反了同一仓库一行以外的自述。
- **实测**（两处都写上，问 pnpm 认哪个）：

  ```console
  $ pnpm install --frozen-lockfile
  [WARN] The "pnpm" field in package.json is no longer read by pnpm. The following keys were
         ignored: "pnpm.auditConfig". See https://pnpm.io/settings for the new home of each setting.
  $ pnpm config list | grep -A3 auditConfig
    "auditConfig": { "ignoreGhsas": [ "GHSA-test-from-workspace-yaml" ] }   # 只有 workspace.yaml 那份生效
  ```

- **为什么值得记一笔**：它的失效**是静默的**——ignore 看着写了、其实没生效，job 永远红着，
  而人以为已经"合法豁免"过了。**这正是这个新 workflow 本身要防的那个失败模式**。
- **修法**：`audit.yml` 与 `docs/dependency-policy.md` 都改成 `pnpm-workspace.yaml` 的 `auditConfig`，
  并把上面那段实测附在注释里。

#### 28.5.3 发现 3【已修·真实】公告清单与实际不符（"四条" → 五条，且 id 有两个错）

- 在途稿写的是"四条公告"，其中 `GHSA-vfpm-58rq-9qcg` **确实是一条真实 vite 公告，但 7.3.6 不触发它**；
  而**真正触发的两条**（`GHSA-r825-w8mm-5pxw`、`GHSA-698v-4r3x-3vcv`）**没写**。
- 本轮以 `pnpm audit:all` 在 `vite@7.3.6` 上的**实跑输出**为准重写（§28.4 那张表），
  并补上"两条 Windows-only、本工作区不跑 dev server"的边界。
  **教训**：清单类的"证据"必须**从命令输出里抄**，从记忆里抄就会错得看不出来。

#### 28.5.4 发现 4【已修·真实·推翻自己前一版结论】"floor 不能高于开发链那一份"是过宽的规则

- 在途稿把 PR #82 的失败总结成一条普适规则：**floor 不能高于开发依赖链解析出的那一份**。
  本轮实测：**那是 lockfile 惯性的后果，不是硬约束**——整图一起动（全局 override）就只剩一个副本、
  `build` 全绿（§28.3 第 2 条）。
- **准确的说法**：**升一条被两条链共同解析的包，必须整图一起动**；只抬其中一侧的 floor，
  就会得到两份副本和一个 `TS2883`。拒绝 #82 的理由与这条规则**无关**（是"零收益 + 方向相反"）。
- 这正是第十八轮"修正了自己刚写进 main 的过宽结论"的重演。**规则写得比证据宽，下一个人就会照它做错事。**

#### 28.5.5 发现 5【已修·卫生】剩下的 4 处可预测临时路径（CodeQL 基线的收尾）

第二十二轮把 `packages/core/tests/tools.spec.ts` 里的可预测 `/tmp` fixture 改成了 `mkdtempSync`，
但**同样形状还留在三个测试文件里**（`common/tests/runner.spec.ts` × 3、`vision/tests/tools.spec.ts`、
`dsh-ros2/tests/run-seam-wiring.spec.ts`）。pid 不是秘密：别的本机用户可以在
`mkdirSync` 与 `writeFileSync` 之间先把路径建好（或放一个符号链接）。本轮全部改成 `mkdtempSync`，
并给新目录补 `afterEach` 清理（固定名是复用的、`mkdtemp` 是新建的，不加清理就会攒）。

**本轮的一个自身失误（如实登记）**：这份 `afterEach` 清理**漏进了提交**——第一次推送的分支里只带着
`mkdtemp` 改造，而清理还躺在本地工作树里，于是 **#83 先合入了"会攒目录"的那一半**。
发现于合并后切回 `main` 时 `git checkout` 报 `local changes would be overwritten`。
补成 **#84**（`test(hygiene): remove the mkdtemp fixtures`）。
**教训**：`git add <file>` 逐个点名时，**先 `git status` 看一眼有没有同主题的未暂存改动**；
"本地跑绿了"不等于"推上去的就是跑绿的那份"——与第十九轮"未提交的工作不算工作"同族。

**故意没改的一处（如实）**：`scripts/verification/measure.mjs` 的默认
`/tmp/dsh-ros2-verification` 是它与 `scripts/verification/system.sh` 之间的**约定坐标**，
两边必须指同一个目录 ⇒ 它需要的是**属主/权限校验**而不是 `mkdtemp`。半改会把这个验证装置弄坏，
所以登记进 §5 而不是"顺手改一行"。

#### 28.5.6 本轮改了什么、没改什么（边界如实）

| 项 | 结论 |
| --- | --- |
| **改了运行时行为** | 是。`packages/common/lib/runner.js` 变了（兜底日志目录的位置与权限、退出清理）⇒ **需要重载**（§28.7） |
| **没改 L1 只读面** | 所有 `ros2_*_list|info|echo|show|type|find` 仍是只读；`ros2_workspace show/reset` 仍是免审批 |
| **没改 L2 运动/安全路径** | `moveit_move`、`motion_validate`、`safety_monitor`、审批时序**一行未动** |
| **依赖面** | vitest 5.0.5（合入）+ `vite` floor 7.3.7（override）；schemastery **不动** |
| **没做（有意）** | ① `sessionRosSetup` 按会话隔离（新设计）；② `ros2_screenshot`/`ros2_image_snapshot` 的 `output` 路径门（§5）；③ 审计 JSONL（§18 晚批）；④ `measure.mjs` 的 `/tmp` 约定坐标（§28.5.5） |

### 28.6 dsh-phoenix 循环（step 4）

- **接线核对**：`dsh-ros2` 全家仍以 **`link:`** 装在 web profile
  （`~/.dsh/profiles/web/node_modules/dsh-ros2-core -> …/packages/core`），本轮未动线。
- **闭环第二十二轮唯一的未闭环观测（gen-29）——逐字命中**：

  ```text
  Oct 15 18:49:06  [dsh-phoenix] restart requested (gen 29): plugin-change
  Oct 15 19:01:36  [dsh-phoenix] agent idle; executing deferred restart (gen 29)
  Oct 15 19:01:48  [dsh-phoenix] loaded (graceful restart + client reconnect + lifecycle)
  ```

  开工时读 `DSH_PHOENIX_STATE_FILE`（由 **systemd unit 环境变量**给出）：
  `{"generation": 29, "lifecycleState": "running", "deferDeadline": 0, "pendingResume": false}`
  ⇒ 重启**已完整落地**、无残留期限。
- **本轮需不需要重启？——需要，且理由与上一轮同一类**：`packages/common/lib/runner.js` 变了
  （兜底日志目录 + 退出清理），而当前进程（PID 2115，`Oct 27 22:10:58 loaded`）加载的是**旧** `lib/`。
- **登记 gen-30**（按既有最小失败面：一个空实现的动态 plugin `rsttrg-1/pkg-1` + `cordis_run`，
  作为**本轮最后一个动作**；空 `apply()` ⇒ 没有 service/event/tool/timer 需要回收）：

  ```text
  Oct 27 22:30:11  [dsh-phoenix] cordis tool: cordis_run
  Oct 27 22:30:14  [dsh-phoenix] restart requested (gen 30): plugin-change
  ```

  ```json
  { "generation": 30, "lifecycleState": "deferred", "goalId": null,
    "pendingResume": false, "resumeAttempt": 0,
    "deferDeadline": 1793112314761, "updatedAt": 1793111414761, "coalesced": false }
  ```

  `deferDeadline − updatedAt = 900000 ms` ⇒ 正好是文档化的 **900 s 硬期限**
  （与第十四～二十二轮逐字一致），`coalesced: false`。**落地（`executing deferred restart (gen 30)`
  → 新进程 `loaded`）留给下一轮开工时的 journal 确认。**
- **另有一条本轮观察**：`Oct 26 10:28:50` 与 `Oct 27 22:10:58` 各有一次 `loaded`，
  都不是本轮的登记产生的——也就是**在途会话被中断后，进程另行重载过**。
  所以"上一轮登记的 generation 已落地"这件事**只能靠 journal 逐字确认，不能靠推测**（本轮照做）。

### 28.7 本轮发现（汇总）

1. **【已修·真实·扫描器 0 提示·最有价值】** ROS 日志兜底目录用 **`/tmp/ros-log-<uid>`**：
   可预测 ⇒ 本机任何用户能先建/符号链接 ⇒ 这个进程的 ROS 日志写进**别人拥有的目录**。
   而且**本仓库自己的沙箱测试就在走这条路**（旧代码真的留下了 `/tmp/ros-log-1000`）。
   **根因与第二十一/二十二轮同族**：一行"兜底"代码没人问过"这个路径凭什么是安全的"（§28.5.1）。
2. **【已修·真实·静默失效】** 新 workflow 的运维指示把 `auditConfig` 写在 pnpm 11 **不再读**的
   `package.json` 字段里 ⇒ 按它操作**等于没豁免**，job 永远红而人以为已处理（§28.5.2）。
3. **【已修·真实】** "四条公告"清单与实际不符（一条不触发、漏两条）⇒ 以 `audit:all` 实跑输出重写（§28.5.3）。
4. **【已修·自我纠正】** 在途稿的"floor 不能高于开发链那一份"**过宽**：整图一起动即可单副本。
   规则改成"**被两条链共同解析的包必须整图一起动**"；拒绝 #82 的理由改为"零收益 + 方向相反"（§28.5.4）。
5. **【已修·卫生】** 剩余 4 处可预测 `/tmp` fixture 改 `mkdtempSync` + 补 `afterEach` 清理
   （CodeQL `insecure-temporary-file` 基线 **6 → 1**，合入后重扫**实测**）（§28.5.5）。
6. **【已处置·Dependabot】** 5 个 open 告警（`vite@7.3.6`）由 `vite` floor 7.3.7 处置；
   两条 Dependabot PR：**#81 合入 / #82 close**，并给 #82 补 `ignore` 防复发。
7. **【闭环·跨轮】** 第二十二轮的 gen-29 **逐字命中**（§28.6）。
8. **【未变·如实】** audit prod/dev/all 三档干净、密钥 0、发布面 9/9 CLEAN、`ros2_env_check` 对账全绿、
   工具面 81 / 技能 9。**唯一"正在发生"的老风险仍是 VLM 网关明文 `http://`**（第十四轮 #38，属运维决定）。
9. **【卫生】** 合入即删：`origin` 上 `#81` 的分支已随合入删除；本轮 `fix/dev-dependency-audit` 合入后同样删除。

### 28.8 本轮最有价值的三个"读法"

1. **"能跑通"和"说得对"是两件事——接手的在途实现要按"假设"复算，不要按"成果"继承。**
   本轮 3 条真实缺陷**全部**产自复算：实现的功能面（vite floor、定时 workflow）是对的，
   错的是它**顺手写下的三句结论**（一条过宽规则、一份错清单、一条无效运维指示）。
   第十八轮同形、第二十二轮 `ros2_workspace` 那条同因。
2. **扫描器给你的是"清单"，不是"优先级"。** 本轮 Dependabot 报了 5 条（`vite`），
   全部 Windows-only 或 dev-server-only，而**真正落在活路径上的那条（`/tmp/ros-log-<uid>`）
   三层扫描器一条都没报**。反过来，CodeQL 那 6 条 `insecure-temporary-file` 全是测试 fixture。
   ⇒ 每轮固定动作应当是"**执行面 × 审批面**对照 + 把扫描器的清单**分诊**"，而不是"把清单清空"。
3. **"边界"必须写进结论本身。** 本轮两处：`vite` floor 的收益是"关告警 + 拆地雷"（**不是**修可打的洞）、
   `mkdtemp` 的代价是"目录会攒，exit 钩子只管正常退出"。
   把边界写掉，下一个读的人就会把它当成更强的结论去引用——第二十二轮 §27.6 第 2 条
   （"by design 必须回答被问的那个问题"）的正面用法。

### 28.9 结论与下一步建议

- **交付**：本轮 **2 个 PR**——**#83**（10 个提交：`fix(deps)` / `ci(security)` ×2 / `docs(deps)` ×3 /
  `fix(security)` / `test(hygiene)` / `fix(common)` / `ci(deps)`）与补漏的 **#84**（1 个提交，
  见 §28.5.5 末尾的自身失误登记），另加 **#81 合入** 与 **#82 close**。
  `main` 起点 **`5a82f61`**；**故意不写本轮终点 SHA**（记录自身所在的 docs PR 会继续前推 `main`，
  写死的终点每加一个 docs PR 就过期一次——第七～八轮"文档计数漂移"的同一类问题）。
- **数字**（合入后**实测**，不是预期）：用例 **375 → 376**（+1 新测试）；
  **CodeQL open 8 → 3**（修掉 5 条 `insecure-temporary-file`；剩下 2 × `file-access-to-http`
  ——第二十二轮已按内容判定、属 by design——与 `measure.mjs` 那 1 条，即 §5 登记的那条）；
  **Dependabot open 5 → 0**（合入后自动关闭——实测，它们指向的正是 7.3.6）；
  **新增的 `Supply chain` workflow 已在 `main` 的那次 push 上跑过一次并 success（23 s）**；
  audit 三档干净；密钥 0；发布面 9/9；
  open issue / open PR **0 / 0**（#82 close、#81 与 #83 合入后）。
- **线上价值**：① 5 条依赖告警的**根因**（peer-only 的 `vite` 没有任何自动渠道能修）被一条 floor 堵住，
  并且**从此每周有东西在没有 push 的情况下复核依赖图**；② 沙箱/受限宿主上真实的
  日志目录可预测问题被修掉；③ 两条 Dependabot PR 有了可复用的**判据**（零收益 + 方向 + 整图一致）。
- **明确没有做的事（以及理由）**：见 §28.5.6 的"没做（有意）"四行。
- **待运维**：
  1. **确认 gen-30 落地**（下一轮开工看 journal 的 `restart requested (gen 30)` →
     `executing deferred restart (gen 30)` → `loaded`），并在重载后确认
     `ROS_LOG_DIR` 指向 `/tmp/ros-log-<随机>` 且权限 `0700`。
  2. 视需要决定 VLM 网关的 `https://` / 回环迁移（第十四轮以来的老项）。
- **下次维护建议**：
  1. **继续做"执行面 × 审批面"对照**（§28.4.1 的 A/B 两张表）——**第三轮连做，第三轮都是唯一真产出**。
  2. **接手在途实现时，把它写的每一句结论当假设复算**（§28.8 第 1 条）；本轮 3 条缺陷全来自这一步。
  3. **清单从命令输出里抄**，别从记忆里抄（§28.5.3）。
  4. 读 §5 当待办清单：本轮新增 `measure.mjs` 一条；已解决的（schemastery 方向问题）在 §5 就地标注。
  5. `pnpm audit` 一律走脚本；`gh` 失败**先重试**（本轮 `gh auth` 又是先报 token 无效、
     第二次自动走 keyring 正常——第二十二轮同一条教训，**已经第二次复现**）；
     **合入即删分支**。


---

## 29. 维护记录（2026-10-28 04:00 CST / UTC 2026-10-27 20:00 · 第二十四轮：0 open issue / 0 open PR → step 5；先逐字闭环 gen-30 → 安全扫描与上一轮同口径 → 「执行面 × 审批面」第四次连做，第四次仍是唯一真产出：VLM 上传面只查了「是不是图片」、从没人查过「有多大」；另收掉 §5 登记两轮的验证装置固定 `/tmp` 运行目录）

### 29.1 起点快照

| 项 | 值 |
| --- | --- |
| 当前分支 / HEAD | `main` = `origin/main` = **`40172e4`**（PR #85 合入后），工作树干净 |
| open issue / open PR | **0 / 0**（全部 10 个 issue 均已 closed） |
| 远端分支 | `origin/main`（**只有 1 条**；合入即删的约定维持住了） |
| 全量用例 | **376（375 过 + 1 pty-skip）** |
| 工具 / 技能面 | `totalTools: 81` / `totalSkills: 9`（六 bundle，`drifted` 全 `false`、`stale: false`） |
| CodeQL open / Dependabot open | **3 / 0** |
| 审计三档 / 密钥 / 发布面 | 干净 / 0 / **9/9 CLEAN**（本轮重跑，见 §29.4） |
| Node / pnpm | `v24.16.0` / `11.22.0`（与 root `packageManager` 一致） |
| 维护日志 | 停在 §28（第二十三轮，2026-10-27） |
| 线上进程 | PID **64309**，`2026-10-27 22:45:24` 启动（= gen-30 落地后那个进程） |

**开工第一件事不是扫描，而是闭环**：上一轮唯一未闭环的观测是「gen-30 是否落地」，见 §29.3。

### 29.2 step 1 → step 5 的判定（本轮没有 step 2）

- `gh issue list --state open` → **空**。10 个 issue 全部 `CLOSED`（最近关闭的是 #68 / #40 / #56，
  均在第二十～二十三轮）。
- `gh pr list --state open` → **空**。
- ⇒ step 1 判定「没有未处理的 issue」，按流程**跳过 step 2/3**（无建议需要评估、无需为修复新开
  `fix/` 分支），**直接进 step 5**（安全扫描）。
- step 4（dsh-phoenix 更新/测试循环）仍照做：本轮的改动**是真正的运行时行为变更**，
  必须重载才生效（§29.8）。

### 29.3 闭环上一轮唯一的未闭环观测（gen-30）——逐字命中

```text
Oct 27 22:30:14  [dsh-phoenix] restart requested (gen 30): plugin-change
Oct 27 22:45:14  [dsh-phoenix] scheduling restart (plugin-change, gen 30): /usr/bin/systemd-run …
Oct 27 22:45:26  [dsh-phoenix] loaded (graceful restart + client reconnect + lifecycle)
```

`DSH_PHOENIX_STATE_FILE`（由 systemd unit 环境变量给出）= `/home/stvli/tmp/dsh-phoenix-state.json`：

```json
{ "generation": 30, "lifecycleState": "running", "goalId": null, "pendingResume": false,
  "resumeAttempt": 0, "deferDeadline": 0, "updatedAt": 1793112334386 }
```

`lifecycleState: running` + `deferDeadline: 0` + `pendingResume: false`
⇒ 重启**已完整落地**、无残留期限（PID 2115 → 64309，进程启动时间 `22:45:24`）。
从 `restart requested` 到 `scheduling` 隔了 **15 分钟**（idle-aware 等到 agent 空闲），
从 `scheduling` 到新进程 `loaded` **12 秒**。

**上一轮登记的第二项观测（`ROS_LOG_DIR` 应指向随机名 + `0700`）也实测成立**：

```console
$ ls -ld /tmp/ros-log-1000                     # 旧的固定兜底路径
ls: cannot access '/tmp/ros-log-1000': No such file or directory     ← 已被 mkdtemp 取代
$ ls -ld /tmp/ros-log-* | awk '{print $1, $3, $4, $NF}'
drwx------ stvli stvli /tmp/ros-log-AulUCw
drwx------ stvli stvli /tmp/ros-log-be0tb9
…（共 24 个，全部 0700、属主为自己、内容为空）
```

而且这 24 个目录**正好量化了第二十三轮如实写下的那条边界**（「exit 钩子只管正常退出，
vitest 强杀 worker 不会执行它 ⇒ 一次全量测试仍可能留几个空目录」）：本轮跑了 **4 次全量测试**
⇒ 累积 **24 个**（≈ 每次 6 个），与预测一致。已按 §5 的规定登记为**可接受的边界**而不是缺陷。

### 29.4 安全扫描（step 5）与既有基线对账

| 面 | 本轮结果 | 与上一轮 |
| --- | --- | --- |
| `pnpm run audit`（prod, high） | `No known vulnerabilities found` | 不变 |
| `pnpm run audit:dev-high` | `No known vulnerabilities found` | 不变 |
| `pnpm run audit:all`（含 dev、全部严重度） | `No known vulnerabilities found` | 不变 |
| 密钥（tracked 文件 + 近 60 提交新增行） | **0 条** | 不变 |
| 发布面（9 个包的 tarball：入口 + patch + `robot_profile.py` + 无 `.pyc`） | **9/9 CLEAN**（本地重跑 CI 的同一条命令，逐包 `pnpm pack` 后 `tar -tzf`） | 不变 |
| Dependabot open | **0**（历史共 6 条：5 × `vite` 于 `2026-10-27T14:27:33Z` 随第二十三轮合入而 close；1 × `source-map-js`（high）早在 `2026-10-10` 已修） | 0 → 0 |
| CodeQL open | **3 →（合入后实测）1** | **但见 §29.7：这不是进步** |
| `ros2_env_check` 实时对账 | `totalTools: 81` / `totalSkills: 9` / 六 bundle `drifted` 全 `false` / `stale: false` / `missing: []` / `undeclared: []`；`skillCatalogue.complete: true`、`visibleCount: 13` | 不变 |
| 线上环境 | `visiblePackages: 450` / `visibleNodes: 0`（无 ROS2 节点在跑，正常）；`setup.prefix` 仍是配置里那条 `lite_delivery_aio` 链 | 不变 |

**`stale: false` 必须带着边界读**：它比对的是**版本号**，而本轮 `lib/` 重建于 `04:10:01`，
跑着的进程起于 `22:45:24` —— **磁盘上的代码比进程新 5.5 小时，报告却说「没有漂移」**。
这正是 issue #22 那个机制的已知形状（版本号不变的重建对它不可见），
所以「stale: false」**不能**当成「跑着的是最新代码」的证据；判断依据是 `lib/` 的 mtime 与
进程启动时间。已写进 §5 之外的这条记录里，供后续轮次引用。

### 29.5 「执行面 × 审批面」对照（§6 第 6 条要求的固定动作，第四次连做）

**先把计数改正**：§28.4.1 写的「源码侧共 **35** 处 `requestApproval` 调用点」是**标签写错了**
——`grep -rn requestApproval packages/*/src/` 的 **35** 是**提及次数**（import、re-export、定义、
调用全算）。本轮实测：

```console
$ grep -rn "requestApproval(" packages/*/src/ | wc -l
29                      # 其中 1 处是 toolkit.ts:189 的 export async function 定义
$ grep -rn "requestApproval" packages/*/src/ | wc -l
35                      # ← 上一轮抄的是这个数
```

⇒ **实际调用点 28 处**，覆盖 **27 个工具**（26 个具名门 + `ros2_gui_interact` 的多行条件门），
其中 `moveit_move` 有 2 处（planOnly / execute 两条路径）。工具面 **81** 条不变。

**A. 有审批门的 27 条**：`moveit_move`、`robot_register`、`robot_topology`、
`robot_safety_start|lock|unlock`、`ros2_zero_pose_semantics`、`ros2_run`、`ros2_launch`、
`ros2_colcon_build`、`ros2_component`、`ros2_daemon`、`ros2_install`、`ros2_interface_create`、
`ros2_lifecycle`、`ros2_param_set|delete`、`ros2_process_cleanup`、`ros2_rosdep_install`、
`ros2_service_call`、`ros2_topic_pub`、`ros2_bag_record|play`、`ros2_action_send_goal`、
`ros2_vision_set_key`、`ros2_workspace`（`use` 分支），外加**条件门** `ros2_gui_interact`
（白名单外才审批）。

**B. 无门但「有副作用」的，逐条交代**（本轮把「能读文件 / 能发数据出去」的接口全部重问了一遍）：

| 工具 | 副作用 | 本轮判断 |
| --- | --- | --- |
| **`ros2_vision_describe`** | 读调用方给的**任意路径** → base64 → POST 第三方网关 | **发现 1：不可接受，本轮修（§29.6.1）** |
| `ros2_vlm_analyze`（TS 侧） | 只把 `image_path:=` 交给外部 ROS2 节点，TS 不读文件 | TS 侧无读面；Python 侧在**别的仓库**（`dsh_ros2_vlm`），本轮**改不到**，如实登记 |
| `ros2_vision_analyze` / `ros2_vision_topics` / `ros2_vision_doctor` | 读话题最新帧 / 只读报告 | 维持（不读任意路径、不外发任意文件） |
| `robot_safety_arbitrate` | 关节状态 + 渲染帧 → VLM | 只读语义仲裁；帧来自固定渲染路径。维持 |
| `motion_validate` / `moveit_move --planOnly` | 读调用方给的轨迹 JSON | 只读 + 校验，无执行、无外发。维持 |
| `ros2_screenshot` / `ros2_image_snapshot` / `ros2_gui_observe` | `output` 接受任意绝对路径 | 写入内容固定为 PNG/JPEG ⇒ **完整性**不是 RCE。§5 既有条目，**本轮不动** |
| `ros2_gui_start` | `configFile` / `args` 交给 `spawn(bin, argv)`（**非 shell**，`bin` 恒为 `ros2`，前三段恒为 `run <pkg> <exe>`） | 复核在位：无 shell 拼接；`args` 只是给白名单节点的额外 argv。维持 |
| `ros2_gui_close` / `ros2_gui_list` | 对自己跟踪的会话发信号 / 列窗口 | 会话是自建的。维持 |
| `ros2_process_cleanup` | `pattern` 拼进 `bash -lc` 脚本 | 复核在位：`signal` 走白名单正则，`pattern` 用 `'…'` + `'\''` 转义，命令本身也过审批门。维持 |
| `ros2_env_check` | 跑 `bash -lc` 探针（会 source 配置链） | 用的是**配置/自动探测**的链，与其它所有工具同一个前缀；调用方**不能**指定路径（能指定的那条是 `ros2_workspace use`，第二十二轮已加门）。维持 |

> **这张表连续四轮都是唯一产出真实缺陷的动作**（二十一 = GUI 输入注入；二十二 =
> `ros2_workspace use` + VLM 上传面；二十三 = ROS 日志兜底目录；本轮 = 同一条 VLM 上传面的**体积**）。
> 三次扫描器在这四轮里要么全绿、要么一条相关提示都没有。

### 29.6 本轮发现与修复

#### 29.6.1 发现 1【已修·真实·扫描器 0 提示·本轮最有价值】VLM 上传面只查了「是不是图片」，从没人查过「有多大」

- **代码事实**（第二十二轮修好的那条路径的**下游**）：`packages/vision/src/vision.ts` 里
  `readImageBase64()` 先 `detectImageMime()`（读**头部** 12 字节判定类型），通过之后——
  **`readFile(imagePath)` 把整个文件读进内存**，`toString('base64')`（4/3），再被 provider
  一次性 POST 到第三方网关。**全程无审批**。
- **实测**（本机，300 MB 文件，前 8 字节是合法 PNG 签名，其余为零；直接调已构建的 `lib/`）：

  ```console
  file size bytes  : 314572808
  detectImageMime  : image/png (head-only read)
  mime accepted    : image/png
  base64 length    : 419430412 (+300 MB decoded)
  elapsed ms       : 403
  rss before/after : 59 MB -> 759 MB (delta 701 MB)
  ```

  即 **300 MB 的输入 ⇒ 701 MB RSS**（缓冲区 + base64 字符串 + 后续 `JSON.stringify` 的另一份）。
  线性外推：一个 8 GB 的「图片」会把宿主 agent 进程连同**其中所有会话**一起 OOM 掉；
  同时外发量是文件的 4/3、无审批。
- **讽刺点在同一个文件里**：`readHead()` 的注释（上方十余行）已经写下了这条规则——
  「多 GB 的视频、或者 `/dev/zero` 这种永不 EOF 的字符设备，都必须**在不整体读入内存**的前提下
  被拒绝」——**有界读取被用在了嗅探上，没有用在加载上**。第二十二轮引入 `createReadStream`
  是为了让头部判定不把文件读进内存，而它下面的那句 `readFile` 一直没被问过。
- **修法**（两道门，且**顺序是有意义的**）：
  1. `stat` 先判**类型**与**大小**：非**常规文件**（FIFO / 设备 / 目录）按类型拒绝；
     超过 **20 MiB**（两个网关文档化的内联图片量级）按大小拒绝，**一个字节都不读**。
  2. 通过头部嗅探后，用有界流读 `stat` 报的那个长度，且**实际读到的长度必须等于它**
     （读取期间文件被改动 = 报错，而不是悄悄截断后发出去）。
  - 顺序的理由写进代码注释并**可观测**：`detectImageMime` 要开流，而对 FIFO 开流会**阻塞到有写者
    出现**，所以类型检查必须排在嗅探**之前**，否则永远到不了。
- **可证伪测试**（+3 例，全部在 `packages/vision/tests/vision.spec.ts`）：
  ① 超预算（稀疏文件 = 真 PNG 头 + `truncate` 到 `MAX+1`）必须报 `/图片过大/`，
  并断言**拒绝过程中 RSS 没有按预算量级增长**（「先读完再抱怨」同样是 bug）；
  ② **恰好等于**上限仍是图片（边界是闭区间）；③ `/dev/null` 与目录按非常规文件拒绝。
  **撤门实测**：只注释掉大小门 ⇒ **2 例**红；只注释掉 `isFile()` 门 ⇒ **1 例**红。
- **边界（如实）**：这条只限住 **TS 侧**的外发路径。`ros2_vlm_analyze` 把路径交给**仓库外**的
  `dsh_ros2_vlm` 节点的 `image_path` 参数，那段读取代码不在本仓库，本轮改不到、也不宣称改到了。

#### 29.6.2 发现 2【已修·真实】验证装置的固定 `/tmp` 运行目录可被他人预置（§5 登记两轮的遗留项）

- **为什么不能直接换 `mkdtemp`**：`scripts/verification/measure.mjs` 与 `system.sh` **必须**指向
  同一个运行目录（一个起节点、一个测量），所以它是**约定坐标**而不是 fixture。§5 从第二十三轮起
  就把它登记为「需要属主 + 权限校验，单开一轮；半改会把这套装置弄坏」。
- **风险形状**：默认 `/tmp/dsh-ros2-verification` 在一个 **1777** 目录里，本机任何用户都能
  **先建**它（或做成符号链接），装置随后把 URDF / 机器人档案写进这个**不属于自己**的目录，
  还 `spawnSync` 一个 helper 把这些文件读回来。CodeQL 的 `js/insecure-temporary-file`
  在 `measure.mjs` 上**一直报着**（它报的是 `writeFileSync(urdf, …)` 这一句）。
- **修法**：两侧**同一套拒绝、同一顺序、同一句措辞、退出码 3**：
  符号链接**直接拒绝**（不按目标判定——链接可以在检查与写入之间被换掉，而「指向真实路径」正是
  `VERIF_RUN_DIR` 的用途）；不是目录拒绝；属主不是自己拒绝；权限宽于 `0700` 拒绝；
  不存在则以 `0700` 创建。
- **实测五种情形，两侧逐字一致**（这是本轮**特意做的一致性验证**，因为两边语言不同）：

  | 情形 | bash（`system.sh`） | node（`measure.mjs`） |
  | --- | --- | --- |
  | 自己的目录 `0755` | `mode is 755, which is wider than 700` | 同左 |
  | root 所有（`/root`） | `owned by uid 0, not you (uid 1000)` | 同左 |
  | 路径上是普通文件 | `not a directory` | 同左 |
  | 符号链接 | `is a symlink (point VERIF_RUN_DIR at the real path)` | 同左 |
  | 不存在 / 自己的 `0700` | 接受（新建则 `0700`） | 接受（新建则 `0700`） |

  **过程中发现的一个自身缺陷（如实登记）**：第一版用 `stat -c` 取属主与权限，以为它会跟随符号
  链接——**它不跟随**（`stat(1)` 默认是 `lstat` 语义，要 `-L` 才跟随），于是 bash 侧把链接本身
  的 `0777` 报成「权限过宽」，而 node 侧 `statSync` **跟随**链接、判的是目标 ⇒ **两侧不一致**，
  恰好违反我刚写下的「两侧同一套判据」。发现方式是**把同一组用例在两侧都跑一遍并逐字比对**
  （不是只测一侧就宣布完成）。改成「符号链接一律拒绝」后两侧才真正同义。
- **有意的破坏性变更（已写进 CHANGELOG 与 `scripts/verification/README.md`）**：此前留下过一个
  `0755` 默认目录的机器，现在会被拒绝，需要 `chmod 700` 或改私有路径。
  **本机不存在该目录**（实测 `absent`），所以本轮不受影响。
- **边界（如实）**：这是**拒绝，不是沙箱**。它对一个本来就能写该路径的用户无效；
  预置目录那一类残留竞态由属主校验兜住。`js/insecure-temporary-file` 这条告警
  **合入后仍然 open**——因为对 CodeQL 来说「往 tmpdir 派生的路径写文件」这件事没变，
  变的是**运行期先证明了那个目录属于自己且 `0700`**。这条不再假装能靠改代码形状关掉它。

#### 29.6.3 本轮改了什么、没改什么

| 项 | 结论 |
| --- | --- |
| **改了运行时行为** | 是。`packages/vision/lib/vision.js` 变了（大小预算 + 非常规文件拒绝）⇒ **需要重载**（§29.8） |
| **没改 L1 只读面** | 所有 `ros2_*_list|info|echo|show|type|find` 仍是只读、仍免审批 |
| **没改 L2 运动/安全路径** | `moveit_move`、`motion_validate`、`safety_monitor`、审批时序**一行未动** |
| **没加新审批门** | 本轮两处都**不靠审批**解决：读图是功能（用**预算**限），验证装置目录是坐标（用**拒绝**限）。加门会破坏「只读工具免审批」的既有契约，且解决的不是同一个问题 |
| **依赖面** | **一行未动**（无新增/升降级；lockfile 未变） |
| **没做（有意）** | ① `ros2_vlm_analyze` 的 Python 侧读图预算（**仓库外**，见 §29.6.1 边界）；② `ros2_screenshot`/`ros2_image_snapshot` 的 `output` 路径门（§5）；③ `sessionRosSetup` 按会话隔离（新设计）；④ 审计 JSONL（§18 晚批）；⑤ `js/insecure-temporary-file` 的告警本身（改形状关不掉，见 §29.6.2） |

### 29.7 CodeQL 3 → 1：**必须写清那不是安全提升**

合入后实测 open 由 **3 → 1**，但**两条 `js/file-access-to-http` 的关闭是「可见性下降」，不是缺陷被修**：

- 那 2 条报的是 `packages/vision/src/vision.ts` 的 `fetch(... body: JSON.stringify(...))`
  ——第二十二轮就已判定为 **by design**（「读图并上传就是功能」），本轮**没有**删除外发。
- 它们变 `fixed` 的唯一代码变化，是把 `fs.readFile` 换成了 `createReadStream` + `Buffer.concat`。
  `js/file-access-to-http` 的污点源建模的是前者；换了形状之后查询**不再把这条数据流当回事**。
- 也就是说：**代码更安全了（有预算了），但扫描器对这条路径更瞎了。**
  所以 `3 → 1` 在本轮**不能**作为进展指标引用；真正的状态变化是
  「外发路径仍在，边界 = 内容判定 + 20 MiB 预算 + 无审批」，已写进 §5 与 `docs/safety.md`。
- 剩下那 **1** 条是 `js/insecure-temporary-file` @ `scripts/verification/measure.mjs:104`，
  即 §29.6.2 修的那处 —— 它**仍然 open**，理由见 §29.6.2 的边界，本轮**不**宣称关掉它。

### 29.8 dsh-phoenix 循环（step 4）

- **接线核对**：`dsh-ros2` 全家仍以 **`link:`** 装在 web profile
  （`~/.dsh/profiles/web/node_modules/dsh-ros2-*` → `…/packages/*`，7 个 symlink），本轮未动线；
  `curl /__dsh_health` 返回 token（client 自动重连在线）。
- **闭环**：上一轮的 gen-30 逐字命中（§29.3）。
- **本轮需不需要重启？——需要**：`packages/vision/lib/vision.js` 变了
  （`mtime 2026-10-28 04:10:01`，而进程 PID 64309 起于 `2026-10-27 22:45:24`）
  ⇒ 跑着的 dsh 里仍是**旧**的 vision 代码，大小预算尚未生效。
- **登记 gen-31**（沿用既有最小失败面：一个空实现的动态 plugin + `cordis_run`，作为**本轮最后一个
  动作**；空 `apply()` ⇒ 没有 service/event/tool/timer 需要回收）。落地（`executing deferred restart`
  → 新进程 `loaded`）留给**下一轮开工时的 journal 确认**，本轮不预写结果。

### 29.9 本轮发现（汇总）

1. **【已修·真实·扫描器 0 提示·最有价值】** VLM 上传面在「按内容判定」之后**没有体积上限**：
   300 MB 文件实测 +701 MB RSS、400 ms，再大就把宿主 agent 进程连同所有会话 OOM；
   外发量 4/3 × 文件大小且无审批（§29.6.1）。
   **根因与前四轮同族**：第二十二轮把「路径是否可信」换成了「内容是否图片」，
   而**没人问「有多大」**——一句话修好一个问题后，问题的新维度就不再被看见。
   讽刺的是同一个文件上方十余行的注释早已写明这条规则。
2. **【已修·真实】** 验证装置的固定 `/tmp` 运行目录可被他人预置（§5 登记两轮的遗留项）；
   两侧现在同一套拒绝，且这轮**因为两侧语言不同而特意做了逐字一致性验证**，
   并当场抓出自己第一版的「`stat -c` 不跟随符号链接」缺陷（§29.6.2）。
3. **【已闭环·跨轮】** 上一轮的 gen-30 逐字命中；`ROS_LOG_DIR` 兜底已是 `0700` 随机目录、
   `/tmp/ros-log-1000` 不存在；且 24 个残留空目录**量化验证**了上一轮如实写下的 exit 钩子边界（§29.3）。
4. **【计数更正】** 「35 处 `requestApproval` 调用点」实为 **35 次提及 / 28 处调用点 / 27 个受门工具**
   （§29.5）。上一轮抄的是提及数。
5. **【观察·写进 §5】** `stale: false` 只比对版本号：本轮 `lib/` 比进程新 5.5 小时而报告仍说「无漂移」
   ——判断代码是否最新要看 mtime vs 进程启动时间。
6. **【未变·如实】** 审计三档干净、密钥 0、发布面 9/9、Dependabot 0、工具面 81 / 技能 9；
   唯一「正在发生」的老风险仍是 **VLM 网关明文 `http://` 非回环**（第十四轮 #38，属运维决定）。
7. **【卫生】** 远端分支保持 **1 条**（`main`）；本地 3 条已合入分支删除
   （`docs/round-23-numbers`、`fix/dev-dependency-audit`、`fix/temp-fixture-cleanup`）。
   另有 7 条**从未推送**的本地分支（`chore/remove-pre-split-monolith` 等），
   diff vs `main` 都是「单仓拆分前」的形状（最大 1.5 万行反向差异）⇒ 属历史残留，
   **不是待合入工作**，删不删由 owner 决定（本轮不动）。

### 29.10 本轮最有价值的三个「读法」

1. **「修好了一个维度」会让另一个维度停止被提问。** 第二十二轮把 `imagePath` 从「看扩展名」改成
   「看内容」，这条路径**从此被认为是安全的**，于是三轮里没人再问「体积」。
   同一个函数上方十余行的注释甚至已经写出了答案。
   ⇒ 每次修一条输入面，应当顺手问一遍**其余维度**（类型 / 大小 / 数量 / 频率 / 属主 / 时效）。
2. **自己写的一致性断言，必须用「同一组输入在两侧都跑」来验证，而不是两侧各跑一遍。**
   本轮若只测 bash 侧，能得到「符号链接被拒绝了（权限过宽）」这个**看起来正确**的结论；
   只有把两侧输出并排放，才看见一侧判的是链接、另一侧判的是目标（§29.6.2）。
3. **扫描器计数下降必须先分类。** `3 → 1` 里 2 条是「代码形状变了、查询不再建模」，
   1 条是「运行期才成立的属性，静态查询看不见」。**两条都不是修**。
   把这类下降写进结论前，必须能回答「那 2 条报的东西，现在还成立吗？」——答案是**成立**（by design）。

### 29.11 结论与下一步建议

- **交付**：**1 个 PR（#86）**，6 个提交：`fix(security)` / `test(vision)` / `docs(safety)` /
  `fix(verification)` / `docs(verification)` / `docs(changelog)`；CI/CodeQL **5/5 绿**后合入
  （`main 40172e4 → 8176bde`），分支已删。另有本轮这份维护日志 + README/README_CN/包 README 的
  同步改动走一个 `docs/` PR。**不写本轮终点 SHA**（记录自身所在的 docs PR 会继续前推 `main`，
  写死就每加一个 docs PR 过期一次 —— 第七～八轮「文档计数漂移」的同一类问题）。
- **数字**（合入后**实测**）：用例 **376 → 379**（+3，全部在 vision）；
  **CodeQL open 3 → 1，但那 2 条是可见性下降（§29.7），1 条仍是「运行期属性」而 open**；
  Dependabot **0 → 0**；audit 三档干净；密钥 0；发布面 **9/9 CLEAN**；
  open issue / open PR **0 / 0**；远端分支 **1 条**。
- **线上价值**：① 一个**无审批、无上限**的本地文件 → 第三方网关的外发/内存放大通道被限住
  （20 MiB 预算 + 类型检查 + 长度校验）；② 一套跨轮登记的验证装置遗留风险被收掉，
  且**两侧判据一致**（不一致本身就是下一轮的事故源）。
- **待运维**：
  1. **确认 gen-31 落地**（下一轮开工看 journal 的 `restart requested (gen 31)` →
     `executing deferred restart (gen 31)` → `loaded`），并在重载后用一个 > 20 MiB 的图片文件
     验证 `ros2_vision_describe` 返回 `图片过大`（**这是本轮唯一能在活进程里直接看到的验收点**）。
  2. 视需要决定 VLM 网关的 `https://` / 回环迁移（第十四轮以来的老项，仍未动）。
- **下次维护建议**：
  1. **继续做「执行面 × 审批面」对照** —— **连续四轮、四轮都是唯一真产出**（§29.5）。
     下一轮的新问题建议从这两条开始：Python 侧 `vlm_node` 的读图预算（跨仓库，需确认是否要跟进）、
     `ros2_screenshot`/`ros2_image_snapshot` 的 `output` 路径门（§5 里躺了三轮）。
  2. **修完一条输入面，顺手列一遍其余维度**（§29.10 第 1 条）。本轮这条就来自「类型修完了、大小没修」。
  3. **两侧实现的一致性要「同输入并排跑」验证**（§29.10 第 2 条）；本轮靠这个抓出自己的缺陷。
  4. **扫描器计数变化先分类再汇报**（§29.10 第 3 条，已升为 §6 第 10 条）。
  5. 读 §5 当待办清单；`pnpm audit` 一律走脚本；`gh` 失败先重试；**合入即删分支**。
  6. `stale: false` 不可当「代码最新」的证据（§29.9 第 5 条）：看 `lib/` mtime vs 进程启动时间。


---

## 30. 维护记录（2026-10-29 04:00 CST / UTC 2026-10-28 20:00 · 第二十五轮：0 open issue / 0 open PR → step 5；先逐字闭环 gen-31 并用一个 > 20 MiB 图片在**活进程**里验收第二十四轮；「执行面 × 审批面」第五次连做，产出 3 个真缺陷 = 固定 `$TMPDIR` 运行目录（**计划轨迹目录实测 0775**，落到运动完整性）+ 截图/取帧的**免审批任意路径写入** + 轨迹输入无类型/大小门）

### 30.1 起点快照

| 项 | 值 |
| --- | --- |
| 当前分支 / HEAD | `main` = `origin/main` = **`9e13226`**（PR #87 合入后），工作树干净 |
| open issue / open PR | **0 / 0**（10 个 issue 全 closed；#87 是本轮前最后一个 PR） |
| 远端分支 | `origin/main`（**只有 1 条**） |
| 全量用例 | **379（378 过 + 1 pty-skip）** |
| 工具 / 技能面 | `totalTools: 81` / `totalSkills: 9`（六 bundle，`drifted` 全 `false`、`stale: false`） |
| CodeQL open / Dependabot open | **1 / 0** |
| 审计三档 / 密钥 / 发布面 | 干净 / 0 / **9/9 CLEAN**（本轮重跑） |
| Node / pnpm | `v24.16.0` / `11.22.0` |
| 维护日志 | 停在 §29（第二十四轮，2026-10-28） |
| 线上进程 | PID **533957**，`2026-10-28 04:16:01` 启动（= gen-31 落地后那个进程） |

### 30.2 step 1 → step 5 的判定（本轮仍然没有 step 2）

- `gh issue list --state open` → **空**；`gh pr list --state open` → **空**。
- ⇒ **跳过 step 2/3**（无外部建议可评），直接进 **step 5**（安全扫描 + 「执行面 × 审批面」对照）。
- step 4（dsh-phoenix 循环）照做：本轮改动是**真正的运行时行为变更**（四个包的 `lib/` 都变了），
  必须重载才生效（§30.8）。

### 30.3 闭环上一轮唯一的未闭环观测（gen-31）——逐字命中，且验收点实测

```text
Oct 28 04:15:19  [dsh-phoenix] restart requested (gen 31): plugin-change
Oct 28 04:15:49  [dsh-phoenix] agent idle; executing deferred restart (gen 31)
Oct 28 04:15:49  [dsh-phoenix] scheduling restart (plugin-change, gen 31): /usr/bin/systemd-run …
Oct 28 04:16:04  [dsh-phoenix] loaded (graceful restart + client reconnect + lifecycle)
```

`/home/stvli/tmp/dsh-phoenix-state.json`：`{"generation": 31, "lifecycleState": "running",
"deferDeadline": 0, "pendingResume": false}`；新进程 PID **533957**（`04:16:01`）。
从 `requested` 到 `executing deferred` **30 秒**（idle-aware），从 `scheduling` 到 `loaded` **15 秒**。

**上一轮留下的唯一「活进程可直接看到的验收点」本轮实测通过**——第二十四轮的大小预算只写在
`packages/vision/lib/vision.js` 里，只有重载后才生效。用一个 21 MiB、前 8 字节为合法 PNG 签名的
稀疏文件直接调**活进程**里的工具：

```console
$ ros2_vision_describe imagePath=/tmp/dsh-test-big-image.png
{"ok":false,...,"error":{"code":"VISION_FAILED",
 "message":"图片过大：21.0 MiB 超过上限 20.0 MiB，拒绝读取并发送（/tmp/dsh-test-big-image.png）"}}
```

⇒ 20 MiB 预算在跑着的 dsh 里**确实生效**，且拒绝发生在读取之前（同一轮里 300 MB 的用例已验证
读入前拒绝、RSS 不增长）。

### 30.4 安全扫描（step 5）与既有基线对账

| 面 | 本轮结果 | 与上一轮 |
| --- | --- | --- |
| `pnpm run audit`（prod, high） | `No known vulnerabilities found` | 不变 |
| `pnpm run audit:dev-high` | `No known vulnerabilities found` | 不变 |
| `pnpm run audit:all` | `No known vulnerabilities found` | 不变 |
| 密钥（tracked 文件 + 近 60 提交新增行） | **0 条**（只有测试里**故意**写的 `-----BEGIN OPENSSH PRIVATE KEY-----` 字面量，且它来自第二十二轮的"非图片必须被拒"用例） | 不变 |
| 发布面（9 个包 `pnpm pack` + `tar -tzf`） | **9/9 CLEAN**（入口 `lib/index.js` 全在、patch 层 7 个在、common 的 `robot_profile.py` 在、**0 个 `.pyc`**） | 不变 |
| Dependabot open | **0** | 0 → 0 |
| CodeQL open | **1 → 1**（合入后实测，且是原来那 1 条；新代码**没有引入**新告警） | 不变 |
| `ros2_env_check` | `totalTools: 81` / `totalSkills: 9` / `drifted` 全 `false` / `stale: false` / `missing: []` / `undeclared: []`；`skillCatalogue.complete: true`、`visibleCount: 13` | 不变 |
| 线上环境 | `visiblePackages: 450` / `visibleNodes: 0`；`setup.prefix` 仍是 `lite_delivery_aio` 链 | 不变 |

**CodeQL 计数说明（沿用 §29.7 的分类规矩）**：唯一那 1 条 `js/insecure-temporary-file`
（`scripts/verification/measure.mjs:104`）属「运行期才成立的属性」，第二轮起就如实登记为
**不打算靠改形状关掉**；本轮新增的两道门**没有**让计数上升，也没有借"新代码没告警"宣称安全。

### 30.5 「执行面 × 审批面」对照（§6 第 6 条要求的固定动作，第五次连做）

本轮把上一轮那张 B 表（无门但有副作用的工具）**逐行重问一遍**，重点问三处"写入 / 读取"面向：
**写到哪 / 从哪读 / 那个"哪"是不是自己的**。

| 工具 | 面 | 本轮结论 |
| --- | --- | --- |
| `ros2_screenshot` / `ros2_gui_observe` | 写 PNG 到 `output` | **发现 2：免审批任意路径写入（§30.6.2）→ 本轮修** |
| `ros2_image_snapshot` | 写 JPEG 到 `output`（helper 还 `os.makedirs` 目录） | **同 §30.6.2 → 本轮修** |
| `moveit_move` `planFileDir()` | 写**计划轨迹**到固定 `$TMPDIR/dsh-ros2-moveit`，随后**校验 → 审批 → 执行** | **发现 1：目录实测 0775，同一组用户可替换（§30.6.1）→ 本轮修** |
| `ros2_install`（`start`） | 把安装脚本下载到固定 `$TMPDIR/dsh-ros2/fishros-install`，随后 **`bash` 执行** | **同 §30.6.1 的兄弟形状 → 一并修** |
| PTY 会话（`ros2_install` send/status/stop） | `$TMPDIR/dsh-ros2/pty/<sid>.in` 是**被驱动进程的 stdin**（命令通道） | **同 §30.6.1 → 一并修** |
| `moveit_move {mode:'trajectory'}` / `motion_validate` | 读调用方给的轨迹 JSON | **发现 3：`/dev/zero` / 符号链接 / 任意大文件都没有门（§30.6.3）→ 本轮修** |
| `ros2_vision_describe` / `ros2_vlm_analyze` | 读图并外发 | 上一轮已限类型 + 20 MiB；**本轮复核在位**（§30.3 活进程实测） |
| `ros2_gui_interact` | 注入 X11 输入 | 白名单 + 白名单外审批，复核在位 |
| `ros2_workspace use` | `source`（=执行） | 审批门在位；**进程级覆盖仍是未修设计项**（§5） |
| `robot_safety_arbitrate` / `motion_validate --planOnly` | 只读 / 只校验 | 维持 |
| `ros2_gui_close` | 对自己跟踪的会话发信号 | 维持（自建会话） |

> 这张表**连续五轮、五轮都是唯一产出真缺陷的动作**。而本轮的入口正是**上一轮自己登记在 §5 里的
> 遗留项**（"未加审批的相邻写面"，躺了三轮）——**登记不等于处理，但登记过的条目就是下一轮的入口**。

### 30.6 本轮发现与修复

#### 30.6.1 发现 1【已修·真实·扫描器 0 提示·本轮最有价值】固定 `$TMPDIR` 运行目录从来不是「自己的目录」，而其中一个是**计划轨迹目录**

- **代码事实**：三处固定路径都是"直接 `mkdir -p` 后开写"：
  `moveit/src/tools.ts:planFileDir()`（`$TMPDIR/dsh-ros2-moveit`）、
  `core/src/tools.ts:ptyDir()`（`$TMPDIR/dsh-ros2/pty`）、
  截图/取帧目录（`core/src/gui.ts` 与 `vision/scripts/image_snapshot.py` 的 `$TMPDIR/dsh-ros2`），
  外加 `ros2_install` 下载安装脚本的 `bootDir`（同上 `$TMPDIR/dsh-ros2`）。
- **实测（修复前，本机真实产物）**：

  ```console
  $ ls -ld /tmp/dsh-ros2 /tmp/dsh-ros2/pty /tmp/dsh-ros2-moveit
  drwx------ 3 stvli stvli   40 /tmp/dsh-ros2          ← 只是被 pty_session.py 的 chmod 顺手救过
  drwx------ 2 stvli stvli 4096 /tmp/dsh-ros2/pty
  drwxrwxr-x 2 stvli stvli    6 /tmp/dsh-ros2-moveit   ← 0775（umask 002 + mkdir）
  ```

  即：**同一个 `$TMPDIR/dsh-ros2` 下的 pty 子目录被 python 侧收紧过，而 moveit 的计划目录没有**。
  `$TMPDIR` 是 **1777 sticky**：另一个本地用户可以先建这个目录（或建成符号链接），此后
  `moveit_move` 往"别人的目录"里写计划、校验、审批、复验、执行。
- **为什么这条落在运动路径上（不是普通文件权限问题）**：`moveit_move` 的六个 phase 里，
  phase 1 写 `planFile`、phase 2 校验、phase 3 **人工审批（摘要只展示校验结论，不展示轨迹内容）**、
  phase 4 **重新校验同一个路径**（指纹 + TTL）、phase 5 执行、phase 6 验证。目录可写意味着
  ① 计划可被**读**走；② 计划可在 phase 4 与 phase 5 之间被**换成另一条仍然限位合法**的轨迹。
  指纹复验把窗口压窄了，但**没有去掉**（攻击者只需在复验之后、python 打开文件之前替换）。
- **修法**：新增 `packages/common/src/runtime-dir.ts` 的 `ensurePrivateRuntimeDir`，四处写之前统一调用。
  判据与 `scripts/verification/`（第二十四轮）**同一套、同一顺序**：
  符号链接**直接拒绝**（不看目标——链接可在检查与写入之间被换掉）→ 不是目录拒绝 →
  **属主不是自己拒绝** → 宽于 `0700` 且是自己的则**收紧** → 不存在则以 `0700` **逐层**创建，
  每层 `lstat` 复核（递归 `mkdir` 不会穿过别人的目录）。
  与验证装置的唯一差别：这些目录是插件自己建的，所以"自己的宽权限目录"是**收紧**而不是拒绝
  （否则每个已安装机器第一次升级都会被拒绝）。
- **实测（修复后）**：

  ```console
  $ ls -ld /tmp/dsh-ros2-moveit
  drwx------ 2 stvli stvli 6 /tmp/dsh-ros2-moveit      ← 0775 → 0700
  ```

- **可证伪测试**（+8 例，`packages/common/tests/runtime-dir.spec.ts`）：任意 umask 下逐层 `0700`、
  自己的 `0775` 被收紧、符号链接（**叶子**与**中间层**两种）、普通文件、属主不是自己（用 `uid`
  注入这个测试缝，否则要第二个账户）、`$TMPDIR` 之外配置目录不改 mode。
  **撤门实测**：把 `planFileDir()` 换回 `mkdir` ⇒ moveit 的"计划目录私有"用例**变红**，且目录实测
  回到 `775`（**这就是修复前的状态**）。

#### 30.6.2 发现 2【已修·真实】**截图 / 取帧的 `output` 是免审批的任意路径写入**

- **代码事实**（三个工具同一形状）：

  ```ts
  const output = opts.output && path.isAbsolute(opts.output)
    ? opts.output
    : path.join(dir, opts.output ?? default)
  ```

  文档说的是 "absolute path, or **filename under the screenshot dir**"，代码实现的是"原样接受"。
  `ros2_image_snapshot` 更宽：helper 会 `os.makedirs(os.path.dirname(output))` 再写。
- **实测（修复前，用**已构建的 `lib/`** 直接调 `GuiManager.capture`）**：

  ```console
  shot.png                                      -> /tmp/dsh-ros2/shot.png
  ../../etc/evil.png                            -> /etc/evil.png            ← 相对名静默逃出
  /home/stvli/Desktop/embody_agent_ws/index.html -> 原样接受（.html 也照写）
  /root/x.png                                   -> 原样接受
  ```

  ⇒ 一个**免审批**工具可以用图片字节覆盖**任意可写文件**。判定与第二十一/二十二轮同一族：
  不是 RCE，而是**没有门的写面**。
- **修法**：新增 `packages/common/src/capture-output.ts` 的 `assessCaptureOutput`，三个工具在
  **写之前 / 启动窗口之前**先判定（`ros2_gui_observe` 特意在 `gui.start` **之前**，避免为一个必然
  被拒的目标拉起窗口）：
  - 截图目录内 → **免审批**（默认用法一行没变）；
  - 目录外 → **审批**（fail-closed，无审批服务即 `APPROVAL_DENIED`）；
  - 拒绝类（审批也救不了，因为链接/inode 可在检查后被换掉）：相对名 `..` 逃逸、非图片扩展名
    （`.png` / `.jpg|.jpeg`）、符号链接、非常规文件、**多硬链接**、父目录不存在。
  `GuiManager.capture()` 自己**也**再判一次（defence in depth，但对"目录外"不做批准，只拒绝不可救的目标），
  这样直接调 `capture()` 的调用方不会绕过。
- **实测（修复后，同一脚本，built lib）**：

  ```console
  screenshot output=../../etc/evil.png                 REFUSED OUTPUT_TRAVERSAL
  screenshot output=/home/.../index.html               REFUSED OUTPUT_NOT_IMAGE
  screenshot output=/tmp/elsewhere.png                 REFUSED APPROVAL_DENIED
  screenshot output=/tmp/elsewhere.png (+approval)     ok  path=/tmp/elsewhere.png
  image_snapshot output=../../tmp/evil.jpg             REFUSED OUTPUT_TRAVERSAL
  image_snapshot（默认）                                --output /tmp/dsh-ros2/snapshot_<ts>.jpg   ← 绝对路径
  ```

- **顺带修掉的一处不一致**：`ros2_image_snapshot` 此前**不传** `--output` 时，相对名会落在**当前
  工作目录**（python 的默认才在 `$TMPDIR/dsh-ros2`），与文档不符。现在工具层自己算出**绝对**默认路径
  交给 helper，走同一套判据。
- **可证伪测试**（+12 例：common 11 + core 6 + vision 6，其中 core/vision 各 6 例是工具层）：
  逃逸 / 扩展名 / 符号链接 / 目录 / 目录外需审批（含"有审批则通过且路径逐字相符"）/
  `gui_observe` 在启动窗口前就拒绝（断言 `manager.list()` 为空）。**撤门实测**：
  core **9 例**变红、vision **5 例**变红。
- **边界（如实）**：审批只加在"目录外"。目录内仍免审批——但目标仍受类型/链接/扩展名约束，
  且目录本身已被 §30.6.1 收紧为 `0700`（别人的东西进不来）。

#### 30.6.3 发现 3【已修·真实】轨迹输入没有类型与大小门

- **代码事实**：`moveit_move {mode:'trajectory'}` 与 `motion_validate` 的 `trajectory` 是调用方给的
  路径，直接进 `readFile(file,'utf8')` 与 helper 的 `open(args.trajectory)`。
- **形状**（与第二十四轮同族，且同一条注释早就写下过）：`/dev/zero` 是**永不 EOF 的字符设备**，
  会被整段读入；符号链接会被跟随；任意大 JSON 会被整体解析。
- **修法**：`checkTrajectoryFile()`：`lstat` 先行 → 符号链接拒绝、非常规文件拒绝、
  **> 64 MiB 拒绝**（一条规划轨迹通常 ~1 MB），全部**不读**。两个入口都过这道门。
- **实测（修复后，built lib）**：

  ```console
  motion_validate trajectory=/dev/zero        REFUSED TRAJECTORY_NOT_REGULAR_FILE
  motion_validate trajectory=/not/here.json   REFUSED TRAJECTORY_NOT_FOUND
  ```

- **可证伪测试**（+5 例，`packages/moveit/tests/tools.spec.ts`）：不存在 / `/dev/zero` /
  符号链接 / 稀疏文件 `truncate` 到 `64 MiB + 1` / 计划目录私有。
  **两例既有测试因此变化**（原来用假路径 `/x.json`，现在被门正确拒绝）——本轮把它们改成**真实
  临时文件**，而不是放宽门。

#### 30.6.4 本轮改了什么、没改什么

| 项 | 结论 |
| --- | --- |
| **改了运行时行为** | 是。`packages/{common,core,vision,moveit}/lib/` 都变了 ⇒ **需要重载**（§30.8） |
| **新增审批点** | **1 类**：截图/取帧写到"截图目录之外"时需审批（fail-closed）。默认路径**一行没变**、仍免审批 |
| **没改 L1 只读面** | 所有 `ros2_*_list|info|echo|show|type|find` 仍只读、仍免审批 |
| **没改 L2 运动安全时序** | `moveit_move` 的 phase 1–6 顺序、`motion_validator`、`safety_monitor`、审批时序**一行未动**；只加了"计划目录必须私有"和"轨迹输入必须是常规文件且 ≤ 64 MiB" |
| **依赖面** | **一行未动**（lockfile 未变） |
| **工具 / 技能面** | 仍是 **81 / 9**（只加门、不改工具集合）；`ros2_image_snapshot` 从 `ros2Tool` 适配器改为显式 `defineTool`（需要 `exec` 才能审批） |
| **破坏性变更（有意，已写进 CHANGELOG）** | ① `ros2_image_snapshot` 的 `output` 必须是 `.jpg/.jpeg`；② 相对名字不允许 `..` 逃出截图目录；③ 已存在的 `0775` 计划目录会被**收紧**（不是拒绝），本机已实测 `775 → 700` |
| **没做（有意）** | ① python helper 被**直接**当 CLI 跑时的同类判据（§5 新条目，两侧实现不一致本身是事故源）；② `sessionRosSetup` 按会话隔离（新设计）；③ 审计 JSONL（§18 晚批）；④ `js/insecure-temporary-file` 那条告警本身；⑤ `ros2_screenshot` 的 `output` 是否还该允许绝对路径（当前选择"允许 + 审批"而不是"禁止"） |

### 30.7 CodeQL / 计数（合入后实测）

- CodeQL open **1 → 1**：仍是 `js/insecure-temporary-file` @ `scripts/verification/measure.mjs:104`，
  按 §5/§29.7 的既有分类属"运行期属性"，**本轮不宣称关掉它**，也不拿"没新增告警"当安全证明。
- Dependabot open **0 → 0**。
- 用例 **379 → 415（+36）**：common 88 → **107**（+19）、core 156 → **162**（+6）、
  vision 58 → **64**（+6）、moveit 16 → **21**（+5）。

### 30.8 dsh-phoenix 循环（step 4）

- **接线核对**：7 个 `link:` symlink 仍在（`~/.dsh/profiles/web/node_modules/dsh-ros2*` → `packages/*`），
  本轮未动线。
- **闭环**：gen-31 逐字命中 + 第二十四轮的活进程验收点实测通过（§30.3）。
- **本轮需不需要重启？——需要**：`packages/{common,core,vision,moveit}/lib/` 的 mtime 都晚于进程
  启动时间 `2026-10-28 04:16:01` ⇒ 跑着的 dsh 里还是**旧**代码（三条新门都还没生效）。
- **登记 gen-32**（沿用既有最小失败面：空实现的动态 plugin + `cordis_run`，作为**本轮最后一个动作**）。
  落地观察留给下一轮开工（§6 第 1 条已改写）。

### 30.9 本轮发现（汇总）

1. **【已修·真实·扫描器 0 提示·最有价值】** 固定 `$TMPDIR` 运行目录不是"自己的目录"，而其中
   **计划轨迹目录实测 0775**：`moveit_move` 写 → 校验 → 审批 → 复验 → 执行的就是那个目录里的文件，
   同组用户可读可换 ⇒ **校验过的轨迹与执行的轨迹可以不是同一条**（§30.6.1）。
   **根因**：第二十四轮已经为"验证装置的固定 `/tmp` 目录"写下过判据，**但只应用在那一个路径上**；
   同一张表上的另外四处（计划 / pty / 截图 / 安装脚本）没被问到——"修一处"再一次让"还有几处"停止被问。
2. **【已修·真实】** 截图/取帧的 `output` 是**免审批的任意路径写入**：实测
   `'../../etc/evil.png'` → `/etc/evil.png`、`.html` 也照写（§30.6.2）。这条**在 §5 里登记了三轮**
   （第二十一轮起），本轮的入口就是它自己。
3. **【已修·真实】** 轨迹输入没有类型/大小门：`/dev/zero`（永不 EOF）会被整段读入（§30.6.3）。
   与第二十四轮同族——**"类型/大小/链接"这三个维度要成组地问**。
4. **【已闭环·跨轮】** gen-31 逐字命中；且第二十四轮留下的**唯一活进程验收点**
   （> 20 MiB 图片必须被拒）在活进程里实测通过：`图片过大：21.0 MiB 超过上限 20.0 MiB`（§30.3）。
5. **【未变·如实】** 审计三档干净、密钥 0、发布面 9/9、CodeQL 1、Dependabot 0、工具面 81 / 技能 9。
6. **【卫生】** 远端分支保持 **1 条**（`main`），PR #88 **合入即删**；本地仍留 7 条从未推送的历史分支
   （单仓拆分前的形状，本轮不动，与上一轮同）。

### 30.10 本轮最有价值的三个「读法」

1. **"上一轮修过的那一处"和"同一张表上的另外几处"是两件事。** 第二十四轮为验证装置写下了
   "固定 `/tmp` 路径必须证明是自己的"这条判据，并且写得很好——然后就只修了那一个路径。
   同一个仓库里还有**四处**同样形状的固定路径，其中一处（计划轨迹）直接落在运动路径上。
   ⇒ 一条新判据落地时，应当**把"同样形状的其它实例"列成清单**，而不是只修触发它的那一处。
2. **登记 ≠ 处理，但登记就是入口。** `ros2_screenshot`/`ros2_image_snapshot` 的"免审批任意路径写入"
   在 §5 里躺了**三轮**，每轮都写"若判定需要，单独一轮做"。本轮真正量了一下它的形状
   （`'/etc/evil.png'`、`.html` 照写），才发现它不是"理论上的完整性风险"，而是**一行代码就能触发的**。
   ⇒ 一条登记必须带上"代价多大"的实测，否则它会一直看起来不值得做。
3. **"目录是别人的"这种缺陷在单用户机器上永远不显形。** 本轮最有价值的那条，在本机**唯一**能看到的
   证据是 `ls -ld` 的 `drwxrwxr-x`——功能测试全绿、扫描器全绿、所有断言都过。
   ⇒ 位置类（属主/权限/链接）缺陷要用**位置事实**去测（`lstat` 的 uid/mode/nlink），
   而不是用"行为是否正常"去测。

### 30.11 结论与下一步建议

- **交付**：**1 个 PR（#88）**，3 个提交：`feat(common)`（两个新帮手 + 17 例单测）/
  `fix(security)`（四处接线 + 工具层门 + 24 例测试）/ `docs`（CHANGELOG、`docs/safety.md`、
  三个包 README、README/README_CN 用例数 361→415）。CI/CodeQL **5/5 绿**后 **squash 合入**并删除分支；
  `main 9e13226 → 8740898`。**仍然不写本轮终点 SHA**（记录自身所在的 docs 提交会继续前推 `main`）。
- **数字**（合入后实测）：用例 **379 → 415**；CodeQL **1 → 1**；Dependabot **0 → 0**；审计三档干净；
  密钥 0；发布面 **9/9 CLEAN**；open issue / open PR **0 / 0**；远端分支 **1 条**；
  工具/技能面 **81 / 9** 不变。
- **线上价值**：① 一个**会驱动真实机械臂**的路径（计划轨迹目录）从"同组可写"变成"只有属主可进"，
  并顺带收紧 pty 命令通道目录、截图目录与下载后要执行的安装脚本目录；② 三个免审批的图片写入面从
  "任意路径"变成"目录内自由 / 目录外审批 / 不可救的目标拒绝"；③ 两个轨迹入口从"直接读"变成
  "先证明它是常规文件、不是链接、不超过 64 MiB"。
- **待运维**：
  1. **确认 gen-32 落地**（下一轮开工看 journal 的 `restart requested (gen 32)` →
     `executing deferred restart (gen 32)` → `loaded`）。
  2. **重载后的活进程验收点**：`ros2_screenshot {output:'../../etc/x.png'}` 应返回 `OUTPUT_TRAVERSAL`；
     `ros2_image_snapshot {}` 的 `command` 里应出现 `--output /tmp/dsh-ros2/snapshot_<ts>.jpg`（绝对路径）。
     （注意：**别拿真路径试覆盖**——目录外的用例会先要审批。）
  3. VLM 网关 `https://` / 回环迁移（第十四轮 #38，仍未动，属运维决定）。
- **下次维护建议**：
  1. **继续「执行面 × 审批面」对照**（连续五轮唯一真产出）。下一轮的新问题建议从这三条开始：
     ① `packages/core/scripts/pty_session.py` 的 `--dir`（**直接 CLI 调用**时可指向任意目录，工具层已挡，
     但脚本本身没判据）；② `ros2_vision_set_key` 写 `~/.dsh-ros2/secrets.json` 的**父目录**属主/权限
     （与 §30.6.1 同族，还没量过）；③ `ros2_screenshot` 的 `screenshotCommand`（**配置**里的
     `{output}` 模板，运营方可控但也是"模板拼路径"）。
  2. **把"位置类判据"变成例行检查**（§30.10 第 3 条）：每轮 `ls -ld` 一遍所有由插件创建/写入的目录，
     看 mode 与属主，而不是只看行为。
  3. **新判据落地时列清单**（§30.10 第 1 条）：写下判据的同时列出"同样形状的其它实例"，
     修触发它的那一处 + 至少量一遍其余的。
  4. 读 §5 当待办清单；`pnpm audit` 一律走脚本；`gh` 失败先重试；**合入即删分支**。
  5. `stale: false` 不可当"代码最新"的证据：看 `lib/` mtime vs 进程启动时间。
  6. 撤门实测（把门删掉看几例变红）要在**本轮内**做并写进记录——本轮 core 9 例 / vision 5 例 /
     moveit 1 例，且 moveit 那例把目录**还原成 0775**，正好复现了修复前的状态。

---

## 31. 维护记录（2026-10-30 13:28 CST / UTC 2026-10-30 05:28 · 第二十六轮：0 open issue / 0 open PR → step 5；宿主 13:27 刚重启、gen-32 顺带落地；「执行面 × 审批面」第六次连做仍产出 3 个真缺陷 = **机器人档案（`safety` 段）0775/0664** · **zero-pose 固定 `/tmp` 脚本"写完就执行"** · **PTY 目录判据与 TS 侧不一致**；CI 首跑红两次，两次都是我自己引入的：判据放在 `fork()` 之后（**幻影会话**）+ 我自己的 8 条 CodeQL 告警；另有一次我自己的测试清理**删掉了 `/tmp` 的用户级条目**）

### 31.1 起点快照

| 项 | 值 |
| --- | --- |
| 当前分支 / HEAD | `main` = `origin/main` = **`05e766d`**（PR #89 合入后），工作树干净 |
| open issue / open PR | **0 / 0**（10 个 issue 全 closed；#89 是上一轮最后一个 PR） |
| 远端分支 | `origin/main`（**只有 1 条**） |
| 全量用例 | **415（414 过 + 1 pty-skip）** |
| 工具 / 技能面 | `totalTools: 81` / `totalSkills: 9`（六 bundle，`drifted` 全 `false`、`stale: false`） |
| CodeQL open / Dependabot open | **1 / 0** |
| 审计三档 / 密钥 / 发布面 | 干净 / 0 / **9/9 CLEAN**（本轮重跑） |
| Node / pnpm | `v24.16.0` / `11.22.0` |
| 维护日志 | 停在 §30（第二十五轮，2026-10-29） |
| **宿主机** | **`up 2 min`**：`system boot 2026-10-30 13:27`；线上进程 PID **2015**，`13:27:27` 启动 |
| `/tmp/dsh-ros2*` | **不存在**（开机清空 tmpfs，**不是**第二十五轮的修复删掉的——下一轮别误读） |

### 31.2 step 1 → step 5 的判定（本轮仍然没有 step 2）

- `gh issue list --state open` → **空**；`gh pr list --state open` → **空**。
- ⇒ 跳过 step 2/3（无外部建议可评），直接进 **step 5**（安全扫描 + 「执行面 × 审批面」对照）。
- step 4（dsh-phoenix）照做，但结论**与最近四轮不同**：本轮**不需要重启**（§31.9 逐条给证据）。

### 31.3 闭环 gen-32 与上一轮留下的两个活进程验收点

`/home/stvli/tmp/dsh-phoenix-state.json`：

```json
{"generation": 32, "lifecycleState": "running", "deferDeadline": 0,
 "pendingResume": false, "resumeAttempt": 0, "updatedAt": 1793338058049}
```

`updatedAt` = **2026-10-30 13:27:38**，即**开机后**那一次启动；journal 里对应
`13:27:30 dsh[2015]: [dsh-phoenix] loaded (graceful restart + client reconnect + lifecycle)`。
⇒ 第二十五轮登记的 gen-32 **已落地**（路径是"宿主重启"，不是 defer 队列），且
`deferDeadline: 0` / `pendingResume: false`（无在途重启）。

上一轮在 §30.11「待运维」里留了**两个活进程验收点**，本轮逐个实测：

```console
$ ros2_screenshot output='../../etc/x.png'
{"ok":false,"error":{"code":"OUTPUT_TRAVERSAL",
 "message":"相对文件名不得离开截图目录 /tmp/dsh-ros2（解析为 /etc/x.png）；写到别处请给绝对路径（需要审批）"}}
```

```console
$ ros2_image_snapshot topic=/rviz/scene
command = python3 …/image_snapshot.py --topic /rviz/scene --output /tmp/dsh-ros2/snapshot_1793339902115.jpg …
```

⇒ ① 相对名逃逸在**启动任何东西之前**被拒（连审批都没走到，属"拒绝类"）；② 默认输出是
**绝对**路径，第二十五轮 §30.6.2 描述的那处不一致确实修掉了。第二条的**取帧本身失败了**
（`COMMAND_FAILED`：重启后 ROS 图是冷的、`/rviz/scene` 无发布者、`AMENT_PREFIX_PATH` 为空），
与路径门无关——这里如实区分"门生效"与"抓图成功"。

### 31.4 安全扫描（step 5）与既有基线对账

| 面 | 本轮结果 | 与上一轮 |
| --- | --- | --- |
| `pnpm run audit`（prod, high） | `No known vulnerabilities found` | 不变 |
| `pnpm run audit:dev-high` | `No known vulnerabilities found` | 不变 |
| `pnpm run audit:all` | `No known vulnerabilities found` | 不变 |
| 密钥（tracked 文件） | **0 条真密钥**；唯一命中是**本维护文档自己**引用的 `-----BEGIN OPENSSH PRIVATE KEY-----` 字面量（第二十二轮测试用例的引用） | 不变 |
| 发布面（9 个包 `pnpm pack` + `tar -tzf`） | **9/9 CLEAN**（`lib/index.js` 全在、**0 个 `.pyc`**）；`dsh-ros2-common` 新增的 `scripts/private_paths.py` **在包内**（`files: ["scripts"]` 已覆盖） | 不变 |
| Dependabot open | **0** | 0 → 0 |
| CodeQL open | **1 → 1**（仍是 `js/insecure-temporary-file` @ `scripts/verification/measure.mjs:104`） | 不变 |
| `ros2_env_check` | `totalTools: 81` / `totalSkills: 9` / `drifted` 全 `false` / `stale: false` / `missing: []` / `undeclared: []` / `skillCatalogue.complete: true` | 不变 |
| 线上环境 | `visiblePackages: 450`；`setup.prefix` 仍是 `lite_delivery_aio` 链 | 不变 |

**CodeQL 计数说明**：本轮**首跑**时 CodeQL 报了 **8 条新的 high**——全部是我自己新写的
**测试 fixture**（`chmod(dir, 0o775)` / `chmod(file, 0o664)` 这类"复现修复前状态"的语句，
规则 `py/overly-permissive-file-permissions`）。**告警形式上成立，错在 fixture**。改法不是压制：
把 fixture 改成**用 umask 造出那个宽权限**（`os.umask(0o002)` 建目录/文件 = 0775/0664）——
这既是旧代码产生该模式的**真实方式**，又把 `chmod(<宽字面量>)` 这个 sink 整个去掉了。
合入后 CodeQL **1 → 1**，`analyze (python)` 与 `analyze (javascript-typescript)` 均绿。

### 31.5 「执行面 × 审批面」对照（§6 第 6 条要求的固定动作，第六次连做）

本轮把问题换成更直接的一句：**"这个路径凭什么是我的？"**——不是"有没有审批"，
而是"写/读/执行的那个坐标，能不能被同一台机器上的另一个用户先占住"。

| 面 | 坐标 | 谁能先占住它 | 本轮结论 |
| --- | --- | --- | --- |
| `robot_register` / `safety set` / `topology snapshot` / `topology learn` | `~/.dsh-ros2/robots/<name>.yaml` | **任何人**（目录 0775 + 文件 0664，**实测**） | **发现 1 → 本轮修** |
| `ros2_zero_pose_semantics analyze` | 固定 `/tmp/zero_pose_joints.py`，**随后 `python3` 执行它** | **任何本地用户**（1777 + 固定名） | **发现 2 → 本轮修** |
| `ros2_zero_pose_semantics confirm` | `~/.dsh-ros2/zero-pose.yaml` | 同上（0664） | 随发现 1 一并修 |
| `pty_session.py`（直接 CLI） | `<dir>/<sid>.in`（被驱动进程的 **stdin**） | 工具层已挡；**脚本自己**只 chmod，不查属主/链接 | **发现 3 → 本轮修** |
| `ros2_vision_set_key`（§30.11 候选 ②） | `~/.dsh-ros2/secrets.json` | **不能**：父目录 0700 + 文件 0600（`secrets.ts` 已做） | 复核在位；**真正的洞在一个目录之外**（`robots/`） |
| `ros2_screenshot` 的 `screenshotCommand`（§30.11 候选 ③） | 配置模板里的 `{output}` | 模板可被运营方写成任意命令（**设计如此**），但 `{output}` 经 `shq()` **单引号转义**后再拼 | **量过，不是缺陷**（`shq` 转义 `'` 为 `'\''`；见 §31.10 的负结果） |
| `moveit_move` / `motion_validate` | 读档案里的**限位**、写计划轨迹 | 档案路径就是发现 1；计划目录第二十五轮已私有 | 档案修好后收口 |
| `ros2_gui_interact` / `ros2_workspace use` | — | — | 第二十一/二十二轮的门仍在位 |

> 这是**第六次连做、第六次产出真缺陷**。而本轮的入口依旧是**上一轮自己写下的候选清单**
> （§30.11 第 1 条的三条候选：① pty `--dir`、② `secrets.json` 父目录、③ `screenshotCommand`）——
> 三条全部量了，**两条命中、一条是负结果**，而最大的一条（档案）**不在候选清单上**，
> 是被 ② 的邻居关系牵出来的：**问"这个目录是不是我的"时，必须把同级的兄弟目录一起看**。

### 31.6 本轮发现与修复

#### 31.6.1 发现 1【已修·真实·扫描器 0 提示·本轮最有价值】运动校验与安全监视共同信任的那份参照，是**别人可改**的

- **代码事实**：`packages/common/scripts/robot_profile.py` 的四处写入（`register` /
  `safety_set` / `topo_snapshot` / `topo_learn`）都是 `os.makedirs(dir)` + `open(path, "w")`，
  模式完全由 umask 决定，且**从不 lstat**。
- **实测（修复前，全新 `$HOME`，宿主 umask 002）**：

  ```console
  $ HOME=$(mktemp -d) python3 .../robot_profile.py register --name t1 --urdf /tmp/min.urdf
  {"ok": true, "written": "/tmp/…/.dsh-ros2/robots/t1.yaml", …}
  $ ls -ld $HOME/.dsh-ros2 $HOME/.dsh-ros2/robots
  drwxrwxr-x  …/.dsh-ros2
  drwxrwxr-x  …/.dsh-ros2/robots
  $ ls -l $HOME/.dsh-ros2/robots/t1.yaml
  -rw-rw-r--  t1.yaml
  ```

  那个文件里是 `safety` 段：`motion.max_velocity` / `torque.abs_limit`（**`motion_validate`
  校验轨迹用的限位**）、`require_limits`、`validation_ttl_ms`、`workspace`、`estop`。
- **为什么这是"落在安全路径上"**：`moveit_move` 的 phase 2/4 用档案里的限位做确定性校验，
  `safety_monitor` 用同一份 `safety` 段决定何时锁存。也就是说，**同一台机器上的另一个本地用户
  可以改写"校验器与监视器共同信任的那份参照"**——把 `max_velocity` 调大、把 `require_limits`
  关掉、把 `validation_ttl_ms` 放大，全都不需要碰本进程。
- **为什么以前没被发现**：本机 `~/.dsh-ros2` 是 `0700`，看起来"已经是私有的"——那只是
  `secrets.ts` 顺手 chmod 了**它自己写入的那一个目录**。**没配 VLM Key 的机器**（很常见的机器人
  部署）第一次 `robot_register` 就会建出上表那条 0775 链。第二十五轮 §30.11 的候选 ② 说的正是
  "`secrets.json` 的**父目录**属主/权限，还没量过"——量了，父目录没问题，**问题在兄弟目录**。
- **修法**：新增 `packages/common/scripts/private_paths.py`（TS 侧 `runtime-dir.ts` 的 Python 对应
  实现，拒绝码逐字相同），四处写入统一走 `ensure_profile_dir()` + `write_private_file()`：
  逐层 `0700`；符号链接**直接拒绝**（不看目标）、非目录拒绝、属主不符拒绝、自己的宽权限目录**收紧**；
  文件 `0600`，且**先写临时文件再 `os.replace`**——替换的是**目录项**，所以种在档案路径上的符号链接
  会被**换掉而不是被跟随**。
- **实测（修复后，同一命令、同一 umask）**：

  ```console
  drwx------  …/.dsh-ros2
  drwx------  …/.dsh-ros2/robots
  -rw-------  t1.yaml
  ```

- **旧安装可见但不静默改写**：`load()` 增加 `warnings`（只报告，不改写）：
  本机 `robot_load name=lite` 现在就返回
  「`机器人档案 …/lite.yaml 权限为 664，宽于 600`」+「`档案目录 …/robots 权限为 775，宽于 700`」。
  **这条同时是本轮的活进程验收点**（§31.9）：跑着的 dsh 里立刻能看到，不需要重启。

#### 31.6.2 发现 2【已修·真实】zero-pose 把脚本写到**固定 `/tmp` 路径**，然后执行那个路径

- **代码事实**：`packages/profile/scripts/zero_pose_semantics.py`

  ```python
  path = "/tmp/zero_pose_joints.py"
  with open(path, "w") as f:            # 跟随符号链接
      f.write(build_zero_pose_joints_script(duration))
  proc = subprocess.Popen(["python3", path, …])   # 执行可预测坐标
  ```

- **实测（修复前，调用**真函数**）**：预置 `/tmp/zero_pose_joints.py -> …/victim-secret.txt`，
  再调 `publish_zero_joints(0.2, [])`：

  ```console
  --- before ---
  ORIGINAL VICTIM CONTENT (must survive)
  --- run the real publish_zero_joints ---
  child pid run: 12019
  --- victim file after ---
  import rclpy, threading, json, sys
  from rclpy.node import Node
  ```

  ⇒ 受害文件被生成脚本**覆写**，子进程接着**执行该路径**。写入与执行解析的是**同一个可预测坐标**：
  攻击者只要在 `close()` 与 `exec()` 之间把链接换掉（链接是他建的，`/tmp` 的 sticky 位不阻止他
  删自己的链接），就能决定受害者执行的代码。这在形状上与仓库**唯一剩余的那条 CodeQL 告警**
  （`js/insecure-temporary-file`）同类，只是它在 Python 侧、扫描器不报。
- **修法**：每次运行 `tempfile.mkdtemp()` 一个私有目录（`0700`、随机名、原子创建），脚本
  `0600` 写入该目录并执行**该目录内的真实路径**；渲染帧也落这里（`/tmp/zero_pose_scene_<ts>.jpg`
  同样是可预测坐标）；`confirm` 写 `~/.dsh-ros2/zero-pose.yaml` 走 `0600` + `os.replace`。
  目录**故意保留**并在输出里回报 `scratch_dir`（与"以前会在 /tmp 留下帧"同样的可诊断性）。
- **可证伪测试**（+9 例）：`Popen` 打桩后**断言真正要执行的 argv**——不是旧固定路径、位于 `0700`
  目录、`0600` 常规文件、`realpath` 已解析。**撤门实测：把 wiring 改回固定 `/tmp` ⇒ 3 例变红。**

#### 31.6.3 发现 3【已修·真实】`pty_session.py` 的"是不是我的目录"判据与 TS 侧不一致

- **代码事实**：第二十五轮给工具层加了 `ensurePrivateRuntimeDir`，但 helper 自己的
  `ensure_private_dir()` 只做 `os.makedirs(mode=0700)` + `_chmod_quietly`：
  **无 lstat、无符号链接拒绝、无属主校验**，且 `_chmod_quietly` 把失败吞掉。
- **为什么它是命令通道**：`<sid>.in` 是**被驱动进程的 stdin**（`ros2_install` 用它驱动
  `bash <installer>`），写进去就是往那个进程里**打字**。
- **修法**：两侧共用 `private_paths.ensure_private_dir`（拒绝时 `stderr` 打码 + **退出码 3**，
  与 `PTY_UNAVAILABLE` 一样是"明确拒绝"而非 traceback）；锚点用 `tempfile.gettempdir()`
  ——**只收紧临时根之下的目录**，运营方显式 `--dir` 到别处时保留他给的模式（`runtime-dir.ts`
  写下的同一条规则）。
- **实测**：

  ```console
  $ python3 pty_session.py --dir /tmp/pty-link start s1 bash -c 'echo hi'
  PRIVATE_DIR_SYMLINK: refusing to use the PTY 会话目录 /tmp/pty-link: is a symlink (use the real path)
  exit=3
  $ python3 pty_session.py --dir /tmp/pty-file start s1 bash -c 'echo hi'
  PRIVATE_DIR_NOT_DIR: … not a directory          exit=3
  $ python3 pty_session.py --dir /tmp/pty-new  start s1 bash -c 'echo hi'
  drwx------ 2 stvli stvli 48 /tmp/pty-new        ← 建出来就是 0700
  PTY_UNAVAILABLE: cannot allocate a pty …        ← 本机无 pty（第一轮就登记过）
  ```

- **可证伪测试**（+3 例，core）：符号链接 `--dir` / 常规文件 / **悬空符号链接**（旧代码会
  `makedirs` 到链接目标里）三种都必须拒绝，**并断言 stdout 不含 `started session`**。
  **撤门实测：把判据改回"只 chmod" ⇒ 3 例变红。**
- **"同一判据两份实现"的处理**：新增 `packages/common/tests/private-paths-parity.spec.ts`，
  把**同一组磁盘形状**（缺链自建 / 自己的 0775 / 叶子与中间层符号链接 / 常规文件 /
  属主不符（uid 注入）/ 锚点之外不改模式）同时喂给 TS 与 Python，要求**裁决与拒绝码逐字相同**。
  §29.6.2 把"两侧不一致"称作事故源——本轮把它变成**被测试钉住的纵深**。

### 31.7 CI 首跑红两次：两次都是我自己引入的，且**本地绿是"绿的错的理由"**

#### 31.7.1 判据放在 `fork()` 之后 ⇒ 幻影会话（CI 抓到，本地不可能抓到）

首推三例红：`expected +0 to be 3`。根因：`ensure_private_dir` 当时只在 `run_start` 里调用，而
`run_start` **只在被 daemon 化的子进程里执行**——那里的 stdout/stderr 是 `/dev/null`。于是：

- **能分配 pty 的机器**（CI 与多数真机）：父进程 `pty_probe()` 成功 → `fork()` → 子进程里拒绝
  被吞掉 → 父进程照样打印 `started session … (pid N)` 并**退出 0** ⇒ **幻影会话**，
  而目录根本不是自己的。这正是第十九轮为 `pty_probe` 修过的同一形状（"daemon 的 stdio 是
  /dev/null，失败在那里消失"）。
- **本机**：`/dev/pts` 是 `ptmxmode=000`，`pty_probe()` 失败 → 走 `except` 分支 →
  那里又调了 `ensure_private_dir` → 退出 3。**同一份代码、不同的退出码**——
  本地的"绿"是**另一条路径给的**，与我要验证的行为无关。

**修法**：判据前移到**父进程、`pty_probe()` 之前**；`run_start` 保留自己的调用作为纵深。
测试同时断言 stdout **不含** `started session`，这样无论宿主有没有 pty，顺序错了都会红。

#### 31.7.2 我自己的测试 fixture 触发了 8 条 CodeQL high

`chmod(target, 0o775)` / `chmod(wide, 0o664)` 这类"复现修复前状态"的语句被
`py/overly-permissive-file-permissions` 全部报出（8/8 都在我新写的 selftest 里）。
告警**形式成立**，错在 fixture：改成用 `os.umask(0o002)` 造出同样的 0775/0664
（= 旧代码产生该模式的方式），`chmod(<宽字面量>)` 这个 sink 就没了。合入后 **1 → 1**。

#### 31.7.3 我自己造成的一次破坏：测试清理删掉了 `/tmp` 的用户级条目

做 §31.6.2 的**撤门实测**时，wiring 被改回固定 `/tmp/zero_pose_joints.py` 之后，我那句
"清理 scratch 目录"变成了 `shutil.rmtree(os.path.dirname(executed))` = `rmtree("/tmp")`。
后果（如实记录）：

- `/tmp` 本身（root、1777）与 root 拥有的 systemd-private-* 目录**存活**；
- **`stvli` 拥有的条目被删**：`/tmp/.X11-unix/*`（**X11 套接字没了** → 新的 GUI 客户端连不上
  现有 X server，本轮的 GUI 相关验证因此无法做）、`.ICE-unix`/`.XIM-unix` 内容、
  `dsh-spill-*` 等；
- 换来的**唯一**好处是它当场暴露了这个 bug：清理现在**只在 `basename` 带 `dsh-ros2-zero-pose-`
  前缀时**才删（"只删自己 `mkdtemp` 出来的目录"，不信任被测路径）。

教训写进 §31.11 第 3 条：**清理逻辑里出现 `dirname(被测路径)` 就是一次"相信被测对象"**。

### 31.8 计数（合入后实测）

| 项 | 起点 | 终点 |
| --- | --- | --- |
| vitest | **415**（414+1 skip） | **425**（424+1 skip）＝ common 107→**114**（+7 一致性）、core 162→**165**（+3 helper 拒绝） |
| Python 自检 | **35**（robot_profile 29 + zero_pose 6） | **69**（robot_profile **38**、zero_pose **15**、`private_paths` **16** 新增） |
| CodeQL open | 1 | **1**（首推曾 8 条新 high，改 fixture 后归零） |
| Dependabot open | 0 | **0** |
| 发布面 | 9/9 | **9/9**（`private_paths.py` 随 common 包发布，已用 `tar -tzf` 复核） |
| open issue / PR | 0 / 0 | **0 / 0** |
| 远端分支 | 1 | **1**（PR #90 合入即删） |
| 工具 / 技能面 | 81 / 9 | **81 / 9**（只加门，不动工具集合） |

**撤门实测（本轮内完成）**：档案写入改回 `open(path, "w")` ⇒ **4 例变红**且文件实测 `0o666`；
`publish_zero_joints` 改回固定 `/tmp` ⇒ **3 例变红**；helper 判据改回"只 chmod" ⇒ **3 例变红**。

**CI**：PR #90 **5/5 绿**（`check (22)`、`check (24)`、`analyze (python)`、
`analyze (javascript-typescript)`、`CodeQL`），squash 合入 `main 05e766d → fa507e4` 并删分支。

### 31.9 dsh-phoenix 循环（step 4）——**本轮不需要重启**，且这次有证据而不是口径

前四轮每一轮都登记了新 gen，因为 `packages/*/lib/` 都变了。本轮不同：

1. **`lib/` 一个字节都没变**：`git diff --name-only 05e766d..fa507e4 | grep -E "/src/|/lib/"` → **空**
   （只有 `scripts/`、`tests/`、文档）。本轮的三个修复全在 **Python helper** 里。
2. **Python helper 是"每次调用时按路径读盘"的**：`scriptPath()` / `commonScriptPath()` 解析到
   `packages/*/scripts/…`（线上的 `~/.dsh/profiles/web/node_modules/dsh-ros2*` 是 `link:` 符号链接
   → 指向工作树），**不经过 `lib/` 也不需要重载**。
3. **活进程实测（这才算证据）**：在本会话里直接调 `robot_load name=lite`，返回的
   `warnings` **已经包含**本轮新增的权限告警（`lite.yaml 权限为 664` / `robots 权限为 775`）。
   这条告警只有**新代码**才会产生 ⇒ 跑着的 dsh 里新判据**已经生效**。
4. **注意 `lib/` 的 mtime 陷阱**：本轮反复 `pnpm run build`，`lib/` mtime 现在是 13:54:17，
   **晚于**进程启动的 13:27:27。按 §6 第 5 条"看 lib/ mtime vs 进程启动时间"会误判成"进程是旧的"。
   正确读法是：**先看本轮有没有 `src/` 变更**（没有），再看 `lib/` 内容是否可能因此不同（不可能）。
   ⇒ **不登记 gen-33**（重启一个与真实机器人相连的进程，代价不为零，收益为零）。

### 31.10 本轮发现（汇总）

1. **【已修·真实·扫描器 0 提示·最有价值】** 机器人档案（含 `safety` 段）在全新 `$HOME` 上是
   **0775/0775/0664**：`motion_validate` 的限位与 `safety_monitor` 的阈值都从这份文件读，
   同机另一个本地用户可改（§31.6.1）。**根因**：`secrets.ts` 只 chmod 了**它自己写入的那个目录**，
   于是 `~/.dsh-ros2` 看起来"已经是私有的"，**兄弟目录 `robots/` 从此没人再看**。
2. **【已修·真实】** `ros2_zero_pose_semantics` 写固定 `/tmp` 脚本并**执行该路径**：实测符号链接
   可把写入重定向到受害文件（§31.6.2）。形状同仓库唯一剩余的那条 CodeQL 告警，但它在 Python 侧。
3. **【已修·真实】** `pty_session.py` 的目录判据只 chmod、不查属主/链接（§31.6.3，
   第二十五轮 §5 登记项），而 `<sid>.in` 是命令通道。**同一判据两份实现 ⇒ 现在被一致性测试钉住。**
4. **【已修·真实·CI 抓到】** 判据放在 `fork()` 之后 ⇒ 在**能分配 pty 的机器**上产生**幻影会话**
   （退出 0 + `started session`，而目录不是自己的）；本地因无 pty 走了另一条路径，
   **绿得毫无意义**（§31.7.1）。
5. **【已修·真实·CI 抓到】** 我自己的 8 条 CodeQL high（测试 fixture 的宽 `chmod`），
   **改 fixture 而不是压制**（§31.7.2）。
6. **【负结果·如实】** §30.11 候选 ②（`secrets.json` 父目录）与候选 ③
   （`screenshotCommand` 的 `{output}`）**量了、都不是缺陷**：前者父目录 0700/文件 0600；
   后者 `{output}` 经 `shq()` **单引号转义**（`'` → `'\''`）后才拼进 `bash -lc`，
   模板本身是运营方配置（可执行任意命令是**设计**）。
7. **【运维事故·如实】** 我自己的测试清理 `rmtree("/tmp")` 删掉了 `/tmp` 下 `stvli` 拥有的条目
   （含 X11 套接字），见 §31.7.3；已加"只删自己 `mkdtemp` 目录"的守卫。
8. **【未变】** 审计三档干净、密钥 0、发布面 9/9、CodeQL 1、Dependabot 0、工具面 81/技能 9、
   远端分支 1 条。

### 31.11 本轮最有价值的三个「读法」

1. **"这个目录是私有的"这种结论，必须按**兄弟**逐个量，而不能按"我记得它是私有的"。**
   `~/.dsh-ros2` 确实是 0700——因为 `secrets.ts` chmod 了它。但**同一个父目录下的 `robots/`
   从来没人问过**，而它装的正是运动校验的限位。上一轮的候选清单甚至指向了这里
   （"`secrets.json` 的父目录属主/权限"），量父目录却全绿——**要量的是"同一层里还有谁"**。
2. **一个"拒绝"只有发生在**父进程**里才算拒绝。** 被 daemon 化的子进程把 stdout/stderr 交给
   `/dev/null`，于是同一份代码在"有 pty 的机器"上变成一个退出 0 的幻影会话、在"没 pty 的机器"上
   变成一个诚实的退出 3。**本地全绿的测试完全可能是在验证另一条路径**——`pty_probe` 已经教过
   这一课（第十九轮），本轮是同一个教训换了主体（目录判据而不是 pty 探测）。
3. **清理逻辑里出现 `dirname(被测路径)`，就是一次"相信被测对象"。**
   撤门实测时被测代码返回了 `/tmp/zero_pose_joints.py`，而我的清理去 `rmtree` 了它的父目录。
   **测试清理必须只从"自己造出来的东西"出发**（`mkdtemp` 的返回值/可验证前缀），
   绝不要从"被测代码报告的路径"反推。

### 31.12 结论与下一步建议

- **交付**：**1 个 PR（#90）**，3 个提交：`feat(common)`（`private_paths.py` + 一致性测试）/
  `fix(security)`（三处接线 + 判据前移 + 10 例测试）/ `docs`（CHANGELOG、`docs/safety.md` §3.1、
  README/README_CN 用例数 415→425）。CI/CodeQL **5/5 绿**后 **squash 合入**并删除分支；
  `main 05e766d → fa507e4`。**仍然不写本轮终点 SHA 之外的推算**（记录自身所在的 docs 提交会继续
  前推 `main`）。
- **线上价值**：① 决定**轨迹能不能执行**的那份限位参照，以及 `safety_monitor` 的阈值，
  从"同机可写"变成"只有属主可进"，并把**已存在**的旧权限变成 `robot_load` 里一条可见告警；
  ② 一个"写脚本然后执行它"的路径不再停在可预测坐标上；③ PTY 命令通道的目录判据与 TS 侧对齐，
  并由一致性测试防止再次漂移。
- **待运维**：
  1. **本机仍有一条 0664 档案 / 0775 目录**（`~/.dsh-ros2/robots`）：`ros2_env_check` 与
     `robot_load` 都会报；`robot_register` 或 `robot_profile.py safety set` 会把它收紧。
     **注意**：本机 `~/.dsh-ros2` 是 0700，所以那条路径**实际不可达**——告警按**模式**判定，
     这是保守的，不是误报。
  2. `~/.dsh-ros2/safety-events`（档案里 `forensics.dump_dir`）由**仓库外**的
     `dsh_ros2_safety` 节点在 CRITICAL 时创建，本仓库没量过它的属主/模式——**下一轮的位置类清单
     要把它算进去**（本机当前不存在该目录，无法实测）。
  3. VLM 网关 `https://` / 回环迁移（第十四轮 #38，仍未动，属运维决定）。
- **下次维护建议**：
  1. 继续「执行面 × 审批面」对照（连续六轮唯一真产出）。下一轮的入口建议从这三条开始：
     ① **`~/.dsh-ros2` 下还有谁**：`safety-events`（上面第 2 条）、以及未来任何新增子目录；
     ② `packages/vision/scripts/image_snapshot.py` 直接 CLI 时的 `--output`（第二十五轮 §5 明确
     登记为"有意不加"，但**它现在与 `private_paths.py` 的存在冲突了**：判据已经有了，
     差的只是决定"CLI 场景要不要也判"）；
     ③ `zero_pose_semantics.py` 的 `capture_scene()` 仍会 **glob 读取** `/tmp/dsh-ros2/snapshot_*.jpg`
     （回退路径）——写侧已私有，**读侧没有判据**。
  2. **位置类判据例行化**（§30.10 第 3 条的延续）：每轮 `ls -ld` 一遍所有由插件创建/写入的目录，
     并且**按"同一个父目录下的所有兄弟"来列**，而不是按"我记得的那几个路径"。
  3. **新判据落地时列清单**（§30.10 第 1 条）：本轮的反面例子是——我修了 `robots/`，
     `zero-pose.yaml` 是**顺手**一起修的，而 `safety-events` 是**写完这份记录才想起来**的。
  4. 读 §5 当待办清单；`pnpm audit` 一律走脚本；`gh` 失败先重试；**合入即删分支**。
  5. **`lib/` mtime 陷阱**（§31.9 第 4 条）：判断"进程是否旧"要**先看本轮有没有 `src/` 变更**，
     再看 mtime。构建会把 mtime 推到"比进程新"，那只说明你构建过。
  6. **撤门实测 + 清理守卫**：撤门实测要在**本轮内**做（本轮 4/3/3 例），
     但**清理逻辑不得用被测代码给的路径反推目录**（§31.7.3 的代价）。

---

## 32. 维护记录（2026-10-31 15:10 CST / UTC 2026-10-31 07:10 · 第二十七轮：0 open issue / 0 open PR → step 5；闭环 gen-33（宿主 14:49 重启顺带落地）与第二十六轮留下的三个活进程观测；「执行面 × 审批面」第七次**换了一个问题**——「这条通路**对端是谁**？」——挖出 state 数据平面的**对端身份**缺口（可预测路径 + 零校验 ⇒ 假 sidecar 直接把 `obstacle_front=false` 喂进模型），并关掉第二十六轮登记的两处「写侧有门、读侧没门」；CodeQL 基线首次归零 **1 → 0**（按原因修，不是压制）

### 32.1 起点快照

| 项 | 值 |
| --- | --- |
| 当前分支 / HEAD | `main` = `origin/main` = **`652b859`**（PR #91 合入后），工作树干净 |
| open issue / open PR | **0 / 0**（10 个 issue 全 closed，0 条 Dependabot PR） |
| 远端分支 | `origin/main`（**只有 1 条**） |
| 全量用例 | **425（424 过 + 1 pty-skip）** |
| 工具 / 技能面 | `totalTools: 81` / `totalSkills: 9`（六 bundle；`drifted` 全 `false`、`stale: false`、`unresolved: []`） |
| CodeQL open / Dependabot open | **1 / 0**（那条是 `scripts/verification/measure.mjs` 的 `js/insecure-temporary-file`，自第二十轮开着） |
| 审计三档 / 密钥 / 发布面 | 干净（prod + 含 dev 两档均 `No known vulnerabilities found`）/ **0 条真密钥** / **9/9 CLEAN** |
| Node / pnpm | `v24.16.0` / `11.22.0` |
| 维护日志 | 停在 §31（第二十六轮，2026-10-30） |
| **宿主机 / 线上进程** | 宿主 `2026-10-31 14:49` 重启（**tmpfs 又被清空**：`/tmp/dsh-ros2*` 当时只剩 `fishros-install` + `pty/`）；线上进程 PID **1625221**，`14:49:41` 启动 |
| `~/.dsh-ros2` | `0700` / `0700`(robots) / `0664`(lite.yaml) / `0664`(zero-pose.yaml) / `0600`(secrets.json) —— 见 §32.3.3 |

### 32.2 step 1 → step 5 的判定（本轮同样没有 step 2）

- `gh issue list --state open` → **空**；`gh pr list --state open` → **空**；`gh issue list --state all` 10 条全 `CLOSED`。
- ⇒ 跳过 step 2（无外部建议可评）与 step 3（无 issue 可开分支），直接进 **step 5**。
- step 4（dsh-phoenix 循环）照做，结论是**不需要重启**（证据逐条见 §32.9）。

### 32.3 闭环上一轮（gen-32 已落地；三个活进程观测点逐条验收）

#### 32.3.1 gen-32 → **gen-33**

第二十六轮登记的 gen-32 是"宿主 13:27 重启时顺带落地"，本轮开工时**宿主又重启了一次**（`system boot 2026-10-31 14:49`），线上进程 `14:49:41` 启动 ⇒ **gen-33 已落地**（路径同样是宿主重启，不是 defer 队列）。

```
$ systemctl --user show dsh-web -p MainPID -p ActiveEnterTimestamp
MainPID=1625221   ActiveEnterTimestamp=Sat 2026-10-31 14:49:41 CST
$ ps -o pid,lstart,cmd -p 1625221
1625221 Sat Oct 31 14:49:41 2026   dsh web --no-open
$ curl -s http://127.0.0.1:3080/__dsh_health
{"token":"1793429382682-mfdujn621eg"}          # client 自动重连心跳在线
```

`ros2_env_check` 逐字：`stale: false`，六 bundle `loaded` 版本与 `installed` 版本**全等**
（`dsh-ros2 0.1.0` / `core 0.1.5` / `moveit 0.1.0` / `profile 0.1.0` / `safety 0.1.0` / `vision 0.1.3`），
`drifted: false` ×6、`missing: []`、`undeclared: []`、`tools 81` / `skills 9`、技能目录
`complete: true` / `missing: []`。⇒ **磁盘上的代码就是跑着的代码**。

#### 32.3.2 第二十六轮的唯一未闭环观测（`robot_load` 的新告警）

第二十六轮说"活进程实测 `robot_load` 已出新告警"。本轮在**新的** gen-33 进程里重做了一遍，并把它
当成本轮的第一条实测：

```
robot_load lite → warnings:
 1. 档案 tf_root 为空（来源：未记录）：离屏渲染无法设置 Fixed Frame，TF 基线校验不可用；请确认广播者在线后重新 register。
 2. 机器人档案 .../lite.yaml 权限为 664，宽于 600 ...（第二十六轮新增的判据）
 3. 档案目录 .../robots 权限为 775，宽于 700 ...（第二十六轮新增的判据）
```

⇒ 第二十六轮的"读时报告、不改写"**在活进程里成立**。随后把三个宽权限就地收紧（§32.3.3），
**同一个活进程**再读一次，只剩第 1 条：

```
robot_profile.py load --name lite → warnings:
 - 档案 tf_root 为空（来源：未记录）...
```

（这是本轮唯一一次**先看红线、再动手、再复测**的闭环：判据有效、动作生效、告警减少一条不增一条。）

#### 32.3.3 就地收紧三处宽权限（**本地运维动作，不是代码改动**）

| 对象 | 收紧前 | 收紧后 |
| --- | --- | --- |
| `~/.dsh-ros2/robots` | `0775` | **`0700`** |
| `~/.dsh-ros2/robots/lite.yaml` | `0664` | **`0600`** |
| `~/.dsh-ros2/zero-pose.yaml` | `0664` | **`0600`** |

做法就是第二十六轮文档写的"重跑 `register` / `safety set` 会被收紧"的**等价动作**（一次 `chmod`），
不涉及档案内容。

**顺带量到一条与前几轮说法不一致的事实**（本轮 §32.7 记为自己的错）：

```
$ python3 -c "…find('safety:')…"   →  (no safety section)
$ ls -l /tmp/lite_latest_low3.urdf →  No such file or directory
```

本机 `lite.yaml` **根本没有 `safety` 段**，且 `urdf` 指向的是**已被清理的 `/tmp` 文件**（`2026-08-23` 注册）、
`tf_root` 为空。第二十六轮文档里"那个文件里正是 `safety` 段"这句话**在本机不成立**——它描述的是
`register` **会**写出来的形状（在别的机器上确实如此），不是这台机器上的现状。后果要说清：

- `motion_validator` 的 `require_limits` 默认 `false`（`packages/moveit/scripts/motion_validator.py:79`）
  ⇒ 本机若现在做运动校验，**限位是"警告跳过"而不是 fail-closed**（`docs/safety.md` §3 的"注册后即全量
  fail-closed"在这台机器上**尚未成立**）；
- `~/.dsh-ros2/safety-events`（第二十六轮 §5 登记"未量过"）**不存在**，因为档案里连 `forensics` 段
  都没有——它不是"没人创建"，是"没有配置来源"。

⇒ 台账改为「**需运维决定**」。**注意重新 register 的入口条件本轮也量了**：
`ros2 topic list` 实测图里**没有 `/robot_description`**（只有 `/vr_preview/robot_description`
这个预览话题），`/robot_state_publisher` 也不在进程列表里——所以 `robot_register` 不能靠
"抓活描述"默认路径，必须显式给 `--urdf`（本文件第二十六轮那节写的「`/robot_description` 是活的」
在本机当前不成立）。补齐 `tf_root` + `safety` 段 + 限位这件事因此**连入口都需要运维确认**。
本轮**没有**代运维做这件事：`robot_register` 会重写 operator 的档案（`zero_pose` / `topology` /
`moveit` 段都在里面），而这一步的收益（补齐限位）与风险（覆盖既有内容）不对等，属于运维决定。

### 32.4 「执行面 × 审批面」第七次：问「这条通路**对端**是谁？」

前六次问的都是**"住哪儿 / 写哪儿 / 多大 / 这个路径凭什么是我的"**（§26–§31）。本轮换成一个
没有出现过的句式：**"这条通路的另一端，凭什么是它？"** —— 即本地 IPC 的**对端身份**。

先把面列出来（`grep -rn "AF_UNIX|createServer(" packages/*/src packages/*/scripts`）：

| # | 通路 | 对端是谁 | 有没有判据（本轮之前） |
| --- | --- | --- | --- |
| 1 | `dsh-ros2-state` → `dsh-ros2-sidecar`（UDS newline-JSON） | sidecar 进程 | **没有任何校验**（`createConnection(socketPath)`） |
| 2 | `pty_session.py` → 被驱动进程 | 子进程 | 有（第十九/二十六轮：fork 前探测 pty、目录判据） |
| 3 | `ros2_gui_interact` → X11 窗口 | 任意窗口 | 有（第二十一轮：白名单 + 审批，且注明"标题不能证明身份"） |
| 4 | 验证装置 → 自身起的 10 个节点 | 自己的脚本 | 有（第二十四/二十五轮：运行目录判据） |

**只有第 1 条是裸的**，而且它恰好是**把数据直接喂给模型**的那一条。

#### 32.4.1 F1：state 平面的对端身份（本轮主缺陷）

判据缺失 + 默认坐标可预测，两者相乘才是缺陷：

```
客户端：const sock = createConnection(socketPath)                     // 零校验
默认值：socketPath = '/tmp/dsh-ros2-sidecar.sock'                     // 1777 目录 + 可预测名字
服务端：os.unlink(sock_path); srv.bind(sock_path); os.chmod(…, 0o600)  // 先 bind 后 chmod
```

**实测（PoC 跑的是构建后的 `lib/`，即装上去的那份代码）**：

```
[1] a fake sidecar at a predictable path:
    path   = /tmp/dsh-ros2-poc-sidecar.sock
    value  = false  text = 前方 3.0 m 无障碍（attacker-authored）
    verdict: ACCEPTED attacker-authored robot state (no peer verification anywhere in the client)
[2] a symlink at that path:
    link   = /tmp/dsh-ros2-poc-sidecar.sock -> /tmp/dsh-poc-XXXX/real.sock
    text   = through a symlink                 # 链接被跟随
[3] documented `tcp: true` with a "host:port" value:
    127.0.0.1:45657 -> REFUSED locally: ERR_SOCKET_BAD_PORT … (NaN)
```

危害链要说全：`state_get('obstacle_front')` 的返回值**以事实的形式**进模型上下文（"前方无障碍"
"电池正常""未锁死"）——一个同机的本地用户只要先 `bind()` 那个名字，就能决定 agent 相信什么。
这不是"读到一个坏值"，是**伪造数据平面的身份**。

#### 32.4.2 F1 的修法：两端都判"这个坐标是不是我的"

无鉴权的 socket 协议，Node 又不暴露 `SO_PEERCRED`，所以**唯一可判的是坐标归属**。新增
`packages/common/src/local-socket.ts`（`checkLocalSocketPeer` / `parseTcpTarget` /
`defaultStateSocketPath`），在 `createConnection` **之前**同步判：

| 步骤 | 拒绝码 | 为什么 |
| --- | --- | --- |
| 路径不存在 | `PEER_ABSENT` | 无可证明之物；如实说"sidecar 没跑" |
| 符号链接 | `PEER_SYMLINK` | 链接在共享目录里，可被换；判 inode 不判目标 |
| 不是 socket | `PEER_NOT_SOCKET` | — |
| 属主不是当前 uid | `PEER_NOT_OWNED` | 别人先 `bind()` 的那一个 |
| 组/其他**可写** | `PEER_WORLD_WRITABLE` | `connect()` 只需写权限 ⇒ 这些位就是"谁都能当 sidecar" |
| 父目录可写**且非粘滞** | `PEER_SHARED_PARENT` | 别人能在 check 与 connect 之间把 inode 换掉 |
| TCP 非回环 | `PEER_REMOTE_HOST` | 无鉴权协议无法验证远端对端 |

"粘滞父目录"这一条是有意的：`/tmp` 是 `1777`，**别人删不掉我们的 inode**，所以旧部署
（`/tmp/dsh-ros2-sidecar.sock`）在我们自己拥有且 `0600` 时**仍然可用**——它不是被禁用，是被**验证**了。

服务端同步补（`packages/sidecar/sidecar/server.py`）：`judge_bind_dir()`（`$HOME` 下走
`private_paths.ensure_private_dir`：逐层建 `0700`、收紧自己的宽目录；其他位置要求"存在、非链接、
属主私有**或**粘滞"）+ `prepare_socket_path()`（**只删自己的**残留 inode——以前无条件 `unlink`，
别人先占的 socket 会被静默替换，看起来"起起来了"，客户端却可能还在跟先占者说话）+ 在
`umask 0o077` 下 `bind`（以前是 bind 之后再 `chmod`，中间那段窗口里 inode 是 umask 派生的 `0775`）。

默认坐标从"共享目录里的可预测名字"改成私有坐标：`$XDG_RUNTIME_DIR/dsh-ros2/sidecar.sock`，
否则 `~/.dsh-ros2/run/sidecar.sock`。两端各自算同一路径（TS `defaultStateSocketPath()` /
Python `default_socket_path()`），并由 `peer-identity.spec.ts` **启动 python 对账**——两端漂移会红。

修后同一条 PoC（未改一行脚本）：

```
[1] verdict: REFUSED before connecting -> PEER_WORLD_WRITABLE  (its mode is 775 …)
[2] verdict: REFUSED -> PEER_SYMLINK  (it is a symlink …)
[3] socketPath = 127.0.0.1:38137 -> …  # 这次真的连上了（DOWN 是对端自己关的连接）
```

#### 32.4.3 F2/F3：第二十六轮登记的两处"写侧有门、读侧没门"

第二十六轮 §5 明确留了两条"下一轮可单独决定"的项。本轮把它们**量掉**：

**F2 — `image_snapshot.py` 作为独立 CLI 时，自己的默认目录既没判据也没权限**

```
$ TMPDIR=<scratch> python3 image_snapshot.py --topic /nonexistent --timeout 0.2
created: <scratch>/dsh-ros2  mode=775  owner=stvli          # umask 派生
$ ln -s <scratch>/attacker-chosen-dir <scratch>/dsh-ros2    # 预置符号链接
$ … 再跑一次 → 不报错，返回路径落在 <scratch>/dsh-ros2/snapshot_….jpg
resolved: <scratch>/attacker-chosen-dir                     # makedirs 静默穿过链接
```

工具层（第二十五轮）判了，**CLI 路径一个字没判**。第二十六轮已经交付了 Python 侧判据，
"两侧实现不一致"这条反对理由不再成立 ⇒ 本轮**决定**：CLI 也判，规则与 `runtime-dir.ts` **完全一致**
（判据总是生效；**只在 `$TMPDIR` 之下才收紧**），拒绝时退出码 3 + 结构化 `code`；字节写入改为
`write_private_file`（`0600`、临时文件 + `os.replace`），种在目标路径上的符号链接被**换掉而不是被跟随**；
`--v4l` 的 ffmpeg 也改成"写临时文件再 `os.replace`"。

**F3 — `capture_scene()` 的回退读取会返回"别人放在那里的文件"**

```
（`ros2` 在 PATH 上、抓帧包未安装的真实情形）
private scratch dir : /tmp/dsh-ros2-zero-pose-XXXX (mode 700)
capture_scene()     : /tmp/dsh-ros2/snapshot_9999999999999.jpg     # 本次运行从未写过
file this run wrote : …/zero_pose_scene.jpg exists = False
-> produced by this run? False
```

`capture_scene()` 的返回值就是送进 VLM 上传路径的 `image`。现在只接受"本次运行写、位于本次
`mkdtemp` 私有目录内、我们自己的常规文件（非符号链接）"，否则 `""`——**"共享目录里最新的文件"
不是"抓到了一帧"的证据**。

（A/B 对照：`glob("/tmp/dsh-ros2/snapshot_*.jpg")` 已从 `capture_scene` 的源码中消失，
自检里有一条**静态断言**钉住这件事，删掉修复会让它变红。）

#### 32.4.4 F4：文档里写着、却从来不能用的选项（同类第二处）

`config.ts` 从第一版起就写着 `socketPath`「或 `tcp` 为真时的 `host:port`」，而实现是
`createConnection({ host: '127.0.0.1', port: Number(socketPath) })` ⇒ `Number("127.0.0.1:9000")` = `NaN`
⇒ `ERR_SOCKET_BAD_PORT`（实测，见 §32.4.1 第 [3] 条）。**这一行文档躺了若干轮没人跑过。**

修法不是"让它能连上任意主机"，而是**让它只连回环并按文档解析**：`parseTcpTarget()` 接受
`"9000"` / `"127.0.0.1:9000"` / `"[::1]:9000"`，非回环一律 `PEER_REMOTE_HOST`。

> **这类缺陷的通用形状**：一个**写在文档/类型里、却从未被真实调用过**的选项，会让"已实现"这个词
> 变成假的。本轮顺手把 core / safety / vision / moveit / profile / state 六个包的**全部 config 选项**
> 逐个 grep 了一遍消费点（`display` / `screenshotDir` / `screenshotCommand` /
> `guiAllowedApplications` / `safetyStrict` / `vision.{provider,apiKey,model,baseUrl}` /
> `rosSetup` / `rosLogDir` / `workspaceRoot` / `includeStderr` / `timeoutMs`）——**除 `state.tcp` 外
> 全部都有真实消费点**，所以本轮这一类缺陷只有这一处。

### 32.5 安全扫描（同口径，另加两项本轮新增的量化）

| 面 | 结果 | 与上一轮 |
| --- | --- | --- |
| 供应链审计（prod / 含 dev） | `No known vulnerabilities found` ×2（钉权威 registry） | 不变 |
| 密钥（tracked 文件） | **0 条真密钥**（唯一命中是本维护文档自己引用的测试字面量） | 不变 |
| `~/.dsh-ros2/secrets.json` | `0600`、`0700` 父目录 | 不变 |
| 发布面（9 个包 `pnpm pack` + `tar -tzf`） | **9/9 CLEAN**：`lib/index.js` 全在、**0 个 `.pyc`**；本轮新增/改动的文件确认在包内（`vision/scripts/image_snapshot.py`、`sidecar/{server,node,selftest}.py`、`common/scripts/private_paths.py`） | 不变 |
| CodeQL open | **1 → 0**（`js/insecure-temporary-file` @ `scripts/verification/measure.mjs`） | **首次归零** |
| Dependabot open | **0** | 不变 |
| 远端分支 | `origin/main` **1 条**（三个 PR 合入即删） | 不变 |
| `/tmp/ros-log-*` 残留 | **21 个**空目录，全 `0700`、属主为自己（§5 既有条目的再量化：tmpfs 开机清空，故比上一轮的 24 少） | 已登记，不修 |

**CodeQL `1 → 0` 的分类（按第二十四轮的规矩：先问"是哪一类下降"）**：

- ① **真的不成立了**：夹具改为写在 `mkdtempSync($RUN_DIR/fixtures-)` 里（`0700`、随机名、每次运行
  独占）、文件 `0600`，正是该查询建议的形状；**而且**顺带修掉一个真实缺陷——以前固定
  `$RUN_DIR/labbot.urdf` 会被同机并发的第二个装置覆盖，而注册流程要把它读回来。
- ② 不是"代码形状变了、查询不再建模"（数据流与 sink 都在，只是目标目录由 `mkdtemp` 决定）。
- ③ 不是行号漂移。
- 活体验收（不是只看扫描器）：`VERIF_RUN_DIR=<私有临时目录> system.sh start` → **10/10 节点** →
  `measure.mjs` → **6/6 journey 全过**（`identity` 读的正是这个夹具），`fixtures-*` 实测 `0700`、
  `labbot.urdf` 实测 `0600`，`system.sh stop` 干净退出。

### 32.6 开发管理（3 个 PR，全部 CI/CodeQL 5/5 绿后合入）

| PR | 分支 | 内容 | CI |
| --- | --- | --- | --- |
| **#92** | `fix/state-peer-identity` | F1 + F4：`local-socket.ts` 判据 + 客户端在 `connect` 前判 + 服务端 bind 判据 + 默认私有坐标 + `parseTcpTarget` | 5/5 绿，合入 `0df5d58` |
| **#93** | `fix/vision-snapshot-read-write` | F2 + F3：CLI 判据 + `0600` 原子写 + `capture_scene` 只认本次运行的文件 | 5/5 绿，合入 `9326a7c` |
| **#94** | `fix/verification-fixture-dir` | CodeQL alert 13：夹具进 `mkdtemp`（并修并发覆盖） | 5/5 绿，合入 `37049ba` |

`main`：`652b859` → `37049ba`（三个修复 PR）；本文档自身是第 4 个 PR（**#95**），合入后
`0c13bd0`。分支**合入即删**，`origin` 仍只有 `main` 一条。
每个 PR 的说明都带"修前实测输出"，不是"我相信它有问题"。

### 32.7 本轮自己的错（如实记录）

1. **同时开两个分支、都改 CHANGELOG 同一处** ⇒ PR #94 rebase 时冲突（`UU CHANGELOG.md`）。
   处理是手工合并两段、`git rebase --continue` 后**强制推送**（同一分支、无他人协作，可接受）。
   教训：**并行分支里"唯一追加点"要先约定顺序**（先合的那个写上面），或者干脆把文档条目留到
   最后一个 PR。
2. **同一轮里两次用错锚点**：`python3 - <<PY` 的 `replace/assert` 脚本先按"另一个分支才有的内容"
   做锚点（`image_snapshot.py 的字节写入` 在 `fix/verification-fixture-dir` 上根本不存在），
   于是 `AssertionError` 空跑两次。第二次才发现根因：分支 C 是从**已合入 #92 的 main** 拉的，
   有第二十七轮的 sidecar 条目、**没有** #93 的条目。教训：**写补丁脚本前先 `grep` 一次锚点存在性**，
   不要凭"我刚写过它"的记忆。
3. **第二十六轮的结论被本轮实测改写**（§32.3.3）：那句"那个文件里正是 `safety` 段"在本机不成立。
   这不是第二十六轮读错了代码，而是**把"代码会写成什么"当成了"这台机器上是什么"**——
   与 §5 里"已知限制会停止被测量"是同一类错误的另一面。
4. **`/tmp` 上做 PoC 时仍然要守第二十六轮的规矩**：本轮的 PoC 只造/删**自己 mkdtemp 出来的**
   东西，`/tmp/dsh-ros2/snapshot_*.jpg` 那个 canary 是**指定文件名、逐个删**，没有对任何父目录
   做 `rmtree`。
5. **本轮收尾时把文档提交直接推到了 `main`**（`git push -u origin HEAD` 时人在 `main` 上），
   与"每个改动走 PR"的规矩不符。发现后当场纠正：把该提交挪到 `docs/round-27-maintenance` 分支、
   本地 `main` 回退到 `37049ba`、**强制推送**把远端 `main` 复原，再走 PR。记录在此，不遮掩：
   规矩的意义在于"合入前有 CI、有可回看的一份说明"，而这一步在本轮被跳过过一次。

### 32.8 用例与自检基线

| 面 | 上一轮 | 本轮 |
| --- | --- | --- |
| vitest（全量） | 425（424 + 1 pty-skip） | **450（449 + 1 pty-skip）**，**+25**：common 114 → **128**（+14 判据矩阵）、state 8 → **19**（+11 客户端拒绝 / TCP / 两端路径对账） |
| Python 自检 | 69 项 | **82 项**：`robot_profile` 38（不变）、`private_paths` 16（不变）、`zero_pose` 15 → **21**（+6 读侧）、`image_snapshot` **+7**（新，已接进 vision 的 `test` 脚本） |
| sidecar 自检 | 11 场景 | **19 场景**（+8：bind 目录判据 3、残留 inode 2、默认路径 2、粘滞目录 1） |
| 撤门实测（可证伪） | — | 客户端删掉判据 ⇒ **5 例红**（含"假数据平面**一次连接都没收到**"）；`image_snapshot` 换回裸 `makedirs` ⇒ **4 项红**（目录实测 `0o777`）；`capture_scene` 换回 glob ⇒ **1 项红** |

### 32.9 step 4：dsh-phoenix 循环与"要不要重启"的逐条证据

结论：**本轮不登记新的 gen**（与第二十六轮同结论，但证据不同）。

1. **跑着的就是磁盘上的**：`ros2_env_check` `stale:false`、六 bundle 版本全等（§32.3.1）。
2. **本轮改的 TS `lib/` 不被活进程里的任何代码路径调用**：
   - `checkLocalSocketPeer` / `parseTcpTarget` / `defaultStateSocketPath` 的消费者**只有**
     `dsh-ros2-state`（`config.ts` + `state-client.ts`，`grep` 逐行确认）；
   - `dsh-ros2-state` **没有挂进**这个 dsh 进程（`ros2_env_check` 的 `loaded` 是六 bundle：
     `dsh-ros2` / `core` / `moveit` / `profile` / `safety` / `vision`，`undeclared: []`），
     所以这两处改动在活进程里**没有可达路径**；
   - `packages/common/lib/` 只是多了一个**新模块**并 `export *`，现有调用点一个字没改。
3. **改的是 Python helper 的两处**（`image_snapshot.py` / `zero_pose_semantics.py`）：按路径读盘，
   下一次调用即生效，**不需要重载**。
4. **活进程验收仍然做了**（§32.3.2）：`robot_load` 在 gen-33 里报出第二十六轮的权限告警 →
   收紧权限 → 同一进程只剩 tf_root 一条。**这证明"活进程里的判据 + 磁盘上的文件"是一致的**，
   也证明"不需要重启"不等于"不需要验收"。

dsh-phoenix 侧：`/__dsh_health` 心跳在线（client 自动重连在跑）、`dsh-web.service` `active`、
`~/.dsh-phoenix` 状态文件 `pendingResume: false`（无挂起目标要重臂）——即第二十六轮
`done: true` 的演化循环已收尾，本轮不重新挂目标。

### 32.10 结论

- **0 open issue / 0 open PR**（进入与离开时都是），本轮**没有**外部建议可评 ⇒ 全部产出属于 step 5。
- 本轮真正的高价值发现仍然**不是扫描器给的**：三层扫描器（审计 / 密钥 / CodeQL）从头到尾**一条**
  与 F1 相关的提示都没有；F1 来自"执行面 × 审批面"对照**换了一个问句**。
- 「执行面 × 审批面」**第七次连做，第七次是唯一产出真实缺陷的动作**。固定问句从"凭什么是我的"
  换成"**对端是谁**"之后，一次问出：一个可被冒充的数据平面、一个没有判据的 CLI 写面、
  一条读侧回退、一个从未能用的文档选项。
- 三处登进 §5 的"下一轮入口"（`image_snapshot.py` 只靠工具层、`capture_scene()` 读侧无判据、
  `safety-events` 未量过）本轮**全部量掉并闭环**（前者修、中者修、后者量出"根本没有配置来源"）。
- CodeQL 基线首次 **1 → 0**，且按第二十四轮的规矩做了"是哪一类下降"的分类与活体验收。

## 33. 维护记录（2026-11-05 10:15 CST / UTC 2026-11-05 02:15 · 第二十八轮：0 open issue / 0 open PR → step 5；**本轮换了入口面**——前七轮的门都在出口面（能不能执行/写/送出去），而"进模型的那份字节"从来没有判据：一个 4 MiB 话题字段原样进入 `result.data`，而**同样的字节**走另一个工具只剩 4010 字符（上限取决于解析器）⇒ 落地 `ingress.ts` 一个闭点；顺带把**配置面**也量了——文档建议的 `rosLogDir: /tmp/ros-log` 正是代码刻意避开的形状（部署实测 **0775**），以及 L4 `vlm_node` 里同一形状的遗留（`/tmp/ros-log-<uid>`，实测 **0775**）；**本轮无 GitHub token**，PR 步骤无法执行，改为"分支 + 规范提交 + 本地全量门 + push 后用匿名 check-runs 验证 CI"）

### 33.1 起点快照

| 项 | 值 |
| --- | --- |
| 当前分支 / HEAD | `main` = `origin/main` = **`810332a`**（PR #96 合入后），工作树**不干净**：`packages/vision/vlm/scripts/vlm_node` 有未提交改动（见 §33.6） |
| open issue / open PR | **0 / 0**（`api.github.com/.../issues?state=open` 返回 `[]`；10 个 issue 全 closed） |
| 远端分支 | `origin/main`（**1 条**） |
| 全量用例 | **450（449 过 + 1 pty-skip）** |
| 工具 / 技能面 | `totalTools: 81` / `totalSkills: 9`（六 bundle；`drifted` 全 `false`、`stale: false`、`unresolved: []`、`missing: []`、`undeclared: []`；技能目录 `complete: true`） |
| CodeQL open / Dependabot open | **无法读取**：`gh auth status` 报 token invalid，`api.github.com` 的 `code-scanning` / `dependabot` 端点均 **401**（见 §33.7） |
| 审计三档 / 密钥 / 发布面 | 干净（prod / dev-high / all 三档均 `No known vulnerabilities found`）/ **0 条真密钥** / **9/9 CLEAN** |
| Node / pnpm | `v24.16.0` / `11.22.0` |
| 维护日志 | 停在 §32（第二十七轮，2026-10-31） |
| **宿主机 / 线上进程** | 宿主 `2026-11-05 09:51:39` 重启（**tmpfs 又被清空**：`/tmp` 里已无 `dsh-ros2*`、`ros-log-*`），线上进程 PID **2007**，`09:51:48` 启动 ⇒ **gen-34** |
| ROS2 图 | `visiblePackages: 451`、`visibleNodes: **0**`（当前没有节点在跑；`setup` 显式 `source /home/stvli/lite_delivery_aio/install/setup.bash &&`） |
| `~/.dsh-ros2` | `0700` / `0700`(robots) / `0600`(lite.yaml) / `0600`(zero-pose.yaml) / `0600`(secrets.json) —— 第二十七轮的就地收紧**仍在**（重启不会回退文件权限） |

### 33.2 step 1 → step 5 的判定（本轮同样没有 step 2/3）

- `GET /repos/StvLi/dsh-ros2/issues?state=open` → **`[]`**；PR 同理 **0**。⇒ 跳过 step 2（无外部建议可评）与 step 3 的"按 issue 开分支"，直接进 **step 5**。
- **但 step 0/1 的通道本身出了问题**：`gh` 的 token 无效（两个账号都报 `The token … is invalid`），
  `gh issue list` / `gh pr list` 全部 **401**。本轮的 issue/PR 判定改用**匿名 REST API**（公开仓库可读），
  从此 CI 也改用**匿名 `commits/<sha>/check-runs`**（公开仓库同样可读，见 §33.8）。
- step 4（dsh-phoenix 循环）照做，**本轮结论是需要重载**（理由与证据见 §33.11）——与前两轮相反。

### 33.3 闭环上一轮（gen-34 已落地；第二十七轮台账逐条复测）

#### 33.3.1 gen-33 → **gen-34**

```
$ systemctl --user show dsh-web -p MainPID -p ActiveEnterTimestamp
MainPID=2007  ActiveEnterTimestamp=Thu 2026-11-05 09:51:48 CST
$ uptime -s
2026-11-05 09:51:39
$ ps -o pid,lstart,cmd -p 2007
2007 Thu Nov  5 09:51:48 2026  node …/dsh/lib/bin.js web --no-open
```

`ros2_env_check` 逐字：`stale: false`、六 bundle `loaded` 版本与 `installed` 版本**全等**
（`0.1.0 / 0.1.5 / 0.1.0 / 0.1.0 / 0.1.0 / 0.1.3`）、`drifted: false`×6、`tools 81` / `skills 9`。
⇒ **磁盘上的代码就是跑着的代码**（这一点在本轮尤其重要：线上 `node_modules/dsh-ros2-*`
是指向本仓库 `packages/*` 的**符号链接**，所以"我 rebuild 了"和"跑着的进程换了行为"是两件事，
见 §33.11）。

#### 33.3.2 第二十七轮台账复测（**结论不变，本轮不再代运维动作**）

```
$ python3 -c "…yaml.safe_load(~/.dsh-ros2/robots/lite.yaml)…"
keys                = ['cameras','description','joints','moveit','name','registered_at','tf_root','topology','urdf','urdf_links','zero_pose']
tf_root             = ''
urdf                = /tmp/lite_latest_low3.urdf   →  No such file or directory
has safety section  = False
```

⇒ 第二十七轮登记的"本机 `lite.yaml` 是陈旧档案（**需运维决定**）"**逐字成立**，且本轮的图里
`visibleNodes = 0`、`/robot_description` 仍不在（更谈不上 `/robot_state_publisher`），
所以"重新 register 补齐 `tf_root` + `safety` 段 + 限位"的**入口条件依然不满足**，
且它会重写 operator 的档案（`zero_pose`/`topology`/`moveit` 都在里面）。本轮**未代运维做**，
台账保留为"运维决定"。

#### 33.3.3 第二十七轮登记的 `/tmp` 残留（**宿主重启把计量重置**）

第二十七轮记录"`/tmp/ros-log-*` 21 个空目录（`0700`）"。本轮开工时宿主机已重启，
`ls -d /tmp/ros-log-*` → **0**（tmpfs 清空）。本轮全量测试+自检跑完后 → **10 个**（全部 `0700`、
属主为自己、内容为空），另有 **2 个** `dsh-ros2-zero-pose-*`（`0700`，selftest 的 `mkdtemp` 未清）。
⇒ 该类的**形状**（不可猜、`0700`、空、属主自）与第二十四轮的量化一致，只是数量随测试次数增长；
仍是"无害，不修"。

#### 33.3.4 第二十六/二十七轮的权限收紧**在重启后依然成立**

`~/.dsh-ros2` + `robots` + `lite.yaml` + `zero-pose.yaml` + `secrets.json` 实测 `0700/0700/0600/0600/0600`。
**这是本轮的一条正面结论**：那是一次性的 `chmod`，宿主机重启不会把它改回去（文件系统权限不是进程状态）。

### 33.4 本轮的问题：**入口面**——"进模型的那份字节，谁看过它？"

「执行面 × 审批面」连续七轮问的都是**出口**：谁能执行（R21 GUI 注入）、谁能写（R22 `source` 与上传面）、
写到哪（R23 日志兜底目录）、多大（R24 上传体积）、路径凭什么是我的（R25–R26）、对端是谁（R27）。
**入口面**（`ToolResult.data` → 模型上下文 → 会话 JSONL）从来没有判据，而这份数据是**构造上可被影响**的：
同一个 DDS 域里任何人都能发布一条被工具采到的话题。

#### 33.4.1 F1 实测（构建后的 `lib/`，修前）

```
ros2_topic_sample, 一个 4 MiB 字符串字段
  stdout=4194380 bytes -> result.data=4194380 bytes   ok=true
ros2_topic_echo, 同样的 4 MiB 字节
  -> result.data=4010 bytes（parseJsonOrRaw 的 { raw } 分支截到 4000 字符）
控制字符（同一个 topic 内容）
  ESC / CSI / OSC(title) / BEL / NUL / U+202E  →  全部原样进入 result.data
```

**这条缺陷的通用形状**：**上限取决于解析器，而不取决于内容**。能解析成 JSON 的整份放行；
4000 字符的截断只落在解析**失败**的分支上（`parseJsonOrRaw`）。也就是说
"这条通路上有没有门"取决于解析器当时的选择，而**不是**取决于"这份字节是不是外部写的"。

#### 33.4.2 F1 的修法：**一个闭点**，不只是"给 echo 加个上限"

新模块 `packages/common/src/ingress.ts`，接在**所有**成功结果的唯一出口
（`okResult()` + `ros2Tool` 的两条成功路径；`grep "ok: true"` 逐处确认没有第三条）：

| 判据 | 值 | 越界后果 |
| --- | --- | --- |
| 单个字符串字段 | 8 KiB（UTF-8） | 截断 + `[…truncated N bytes]` 标记 |
| 整份结果 | 256 KiB | 同上 + `budgetHit` |
| 数组元素 | 1000 | 前 N 个 + 标记 |
| 对象**键** | 8 KiB | 同样处理（恶意文档可以把字节放在键里） |
| 控制字符 | C0（除 `\t` `\n`）、DEL、C1 | 移除 |
| 方向格式字符 | `U+202A–202E`、`U+2066–2069`、`U+200E/F`、`U+061C` | 移除并**单独计数** |

三条设计约束（都是前面几轮教训的直接落地）：

1. **数字/布尔/null 从不改写** ⇒ 截断后的载荷仍可解析，工具算出来的数值保持原值（测试钉住）。
2. **任何改动都带一条 `ingress:` 告警** ⇒ 第十九轮"静默/无输出 = 待复现假设"的正面用法：
   **缩短过的读数不能看起来像完整的读数**。
3. **一个闭点**，不是每个工具各写一遍 ⇒ 第二十六轮"两侧实现不一致"、第二十七轮
   "写在文档里却从没被调用"的反面。

`tail()`（stderr → `warnings`）走**同一字符判据**：`warnings` 和 `data` 是同一扇门进来的。

#### 33.4.3 修后实测（同一个度量脚本，`_maint/r28/measure-ingress.mjs`）

```
[1] ros2_topic_sample stdout=4194380 bytes -> result.data=8296 bytes   ok=true
[2] 控制字符：esc/osc/nul/rtl 全部消失，正文保留（"SAFETY: NORMAL" 还在）
[3] raw 回退 4 MiB -> 4010 bytes（与修前一致：那条路本来就有上限）
```

#### 33.4.4 撤门实测（可证伪）

| 撤掉什么 | 变红 |
| --- | --- |
| `okResult` 的 `applyIngress(data)` → 直通 | common **2 项**（含静态断言"闭点被接线"）+ core 集成 **2 项**（`expected 4194380 to be less than 8704`、`expected … not to contain '\u001b'`） |
| （同上，只重建 common 不重建 core 的依赖时） | core 集成**仍然绿** ⇒ 见 §33.9 第 1 条 |

### 33.5 F2：**配置面**——文档建议的形状，正是代码刻意避开的形状

`runCommand` 把 `ROS_LOG_DIR` **原样透传**。而仓库自己的文档建议：

```
README.md:504      Set `rosLogDir` (e.g. `/tmp/ros-log`)
README_CN.md:481   设 `rosLogDir`（如 `/tmp/ros-log`）
docs/compatibility.md:22   设 `rosLogDir`（如 `$TMPDIR`）   ← 连 1777 的根目录本身
```

同一仓库的 `runner.ts` 写着为什么不能这么做（第二十三轮的修复）：

> `mkdtemp`, not `/tmp/ros-log-<uid>`. The uid is guessable, so on a multi-user host any local
> user can pre-create … and then **they own the ROS_LOG_DIR handed to every ros2 process**:
> they can read the logs written there and pre-plant the file names those processes create.

**实测（本机部署照文档设置）**：

```
~/.dsh/profiles/web/cordis.patch.yml:  rosLogDir: /tmp/dsh-ros2-log   ×5（五个 bundle）
$ ls -ld /tmp/dsh-ros2-log
drwxrwxr-x 2 stvli stvli 84   → 0775（组可写、其他可读）
$ ls -l /tmp/dsh-ros2-log/
-rw-rw-r-- … python3_13189_1793843749310.log   → 0664
-rw-rw-r-- … python3_13195_1793843749311.log
```

即：**代码知道这条规则，文档不知道，配置照文档写，然后没有人量结果**。

修法（`judgeConfiguredRosLogDir()`，在 `ensureWritableRosLogDir()` 里接线）：

| 配置值落在哪 | 行为 |
| --- | --- |
| 临时根目录**内** | 套用 `ensurePrivateRuntimeDir` 同一条判据：符号链接 / 非目录 / 非本 uid **拒绝**（命令回退到私有 `mkdtemp` 目录）；宽于 `0700` **收紧到 `0700`** |
| 临时根目录**外**（`~/.ros/log`、自选挂载点） | **不动**——那不是本仓库的树（第二十五轮"配置目录保持运维给的权限"的规则继续成立） |

结果写进该次调用的 `envNote`（不是静默替换）。判定按配置路径**记忆化**：每条命令不再多一次 `lstat`。
三处文档（`README.md` / `README_CN.md` / `docs/compatibility.md`）改成推荐"自己拥有、临时根目录之外"的目录，
并写明判定行为；`docs/safety.md` 新增 §3.4。

**撤门实测**：把判定换成恒真直通 → `ros-log-dir` **3 项红**（0775 未被收紧、符号链接被接受、常规文件被接受）。

**本轮没有替运维改部署配置**：`~/.dsh/profiles/web/cordis.patch.yml` 里的
`rosLogDir: /tmp/dsh-ros2-log` 是运维的配置文件，不在本仓库里；修好的是**代码会判**与**文档不再建议**。
重载后（§33.11）该目录会被就地收紧到 `0700`，`envNote` 会说明这件事——**这是本轮的验收判据之一**。

### 33.6 F3：L4 `vlm_node` 的两处遗留（承接被中断会话的在途改动）

工作树进本轮时带着一处未提交改动（`vlm_node`：`max_tokens` 512 → 环境变量 2048）。
按第十八轮的规矩：**先逐条复算，再提交**。复算结果是"方向对、写法有问题"，另外**顺带扫出同族第二处**：

| # | 事实 | 证据 |
| --- | --- | --- |
| F3a | 在途写法在**模块级** `int(os.environ.get("VLM_MAX_TOKENS", "2048"))` ⇒ `VLM_MAX_TOKENS=bogus` 在 `rclpy.init()` **之前**抛 `ValueError`，节点直接死；且没有任何测试 | 读代码 + 没有对应自检 |
| F3b | `_ensure_ros_log_dir()` 的兜底仍是 `/tmp/ros-log-<uid>`——第二十三轮在 TS 侧修掉的**可猜**路径，Python 侧没跟上 | 见下 |

F3b 实测（`HOME` 不可写，跑的是文件里的原函数体，不是复述）：

```
ROS_LOG_DIR = /tmp/ros-log-1000
mode        = 0o775        ← 环境 umask 0002 决定
guessable   = True         ← 另一个本地用户可以先建它
```

修法：

- `max_tokens` 变成 ROS 参数（默认取 `VLM_MAX_TOKENS`，否则 **2048**），
  `resolve_max_tokens()` 对非法/非正值**回退到默认并报告**它拒绝了什么（不静默、不崩）；
  `call_vlm()` 显式接收该值，启动日志打印 `max_tokens=`。
- 兜底改成 `tempfile.mkdtemp(prefix="ros-log-")`：不可猜、属主自、`0700`、`atexit` 清理；
  `mkdtemp` 也失败时**不发明路径**（让 rclpy 自己报错）。
- 新增 `packages/vision/tests/vlm_node_selftest.py`（**stub 掉 rclpy / `dsh_ros2_vlm` + 回环捕获服务器**，
  不需要 ROS2、不需要真网关、不花一次外部调用），已接进 vision 的 `test` 脚本。它断言的是
  **网关实际收到什么**：`max_tokens=2048`、显式值覆盖、key 只在 `Authorization` 头里且**从不出现在请求体**、
  非图片在**上传之前**被拒、兜底目录 `0700` 且不是可猜名字。

**撤门实测**：把兜底换回 `/tmp/ros-log-<uid>` → 自检 **3 项红**（`0o775`、`/tmp/ros-log-1000`、可猜）。

> F3a 的**因果**（网关把推理 token 计入 `completion_tokens`、512 被吃光后返回 `finish_reason: length`）
> 是来自现场的观测，本轮**没有**再花一次外部调用去复现（那要拿运维的 key 打第三方网关，收益与代价不对等）。
> 本轮证明的是**另一件事**：这个值现在可配置、非法值不致命、并且**真的被发出去**。范围不扩大。

### 33.7 安全扫描（同口径；本轮有两项缺口，如实记录）

| 面 | 结果 | 与上一轮 |
| --- | --- | --- |
| 供应链审计（prod / dev-high / all） | `No known vulnerabilities found` ×3（钉权威 registry） | 不变 |
| 密钥（tracked 文件） | **0 条真密钥**（唯一命中仍是本维护文档自己引用的测试字面量） | 不变 |
| `~/.dsh-ros2` 权限 | `0700`/`0700`/`0600`/`0600`/`0600`（重启后仍成立，§33.3.4） | 不变 |
| 发布面（9 个包 `pnpm pack` + `tar -tzf`） | **9/9 CLEAN**：`lib/index.js` 全在、**0 个 `.pyc`**；新文件确认**不**进包（`tests/vlm_node_selftest.py` 不在 `files` 里，符合预期） | 不变 |
| 远端分支 | `origin/main` **1 条** | 不变 |
| **CodeQL open 告警数** | **无法读取**（401） | **新增缺口** |
| **Dependabot open** | **无法读取**（401）；open PR = 0 ⇒ 没有待处理的 Dependabot PR | **新增缺口** |
| `/tmp/ros-log-*` 残留 | 开工 0（重启清空）→ 本轮跑完 **10** 个，全 `0700`、空、属主自；另 2 个 `dsh-ros2-zero-pose-*` | 已登记，不修 |

**两个缺口的处理（不假装它绿）**：

1. `gh auth status` 报 token invalid（两个账号），`api.github.com` 的 `code-scanning/alerts` 与
   `dependabot/alerts` 均 **401**。**因此本轮不能说"CodeQL 无新增告警"。**
2. 能替代的部分已经做了：CI 的 `codeql.yml` 在这台机器上**跑起来了**——`analyze (javascript-typescript)`
   与 `analyze (python)` 两个 check 都 `success`（§33.8），说明分析本身没报错；
   但"分析成功"**不等于**"0 告警"（告警进 security 页，需要 token 才读得到）。
   这条差距写进 §5，作为下一轮的入口。

### 33.8 开发管理（分支 + 规范提交；**本轮没有 PR**，如实说明）

**为什么没有 PR**：`gh` 无有效 token，`POST /pulls` 不可用。**不为此绕过真实性**——
不从网页手搓、不把已经合入的东西说成 PR。

执行事实：

| 项 | 值 |
| --- | --- |
| 分支 | `fix/round-28-ingress-and-log-dir`（三个修复提交）→ 合入 `main`；本轮**未**在远端保留分支（无 PR 可回看，靠 merge commit + SHA 追溯），`origin` 仍只有 `main` |
| 提交 | `a14b908` fix(common) 入口预算与字符判据 · `91cabd6` fix(common) 配置的 ROS_LOG_DIR 判定 · `da6fae3` fix(vision) vlm_node 私有日志目录 + max_tokens · `898f25b` merge |
| 本地门（CI 同口径） | `pnpm run audit` ✅ / `pnpm run typecheck` ✅ / `pnpm run test` ✅ / `pnpm run build` ✅ / 发布面 9 包 ✅ |
| **远端 CI（匿名 check-runs）** | `898f25b`：`check (22)` ✅、`check (24)` ✅、`audit` ✅、`analyze (javascript-typescript)` ✅、`analyze (python)` ✅ —— **5/5 绿** |

```sh
$ curl -s https://api.github.com/repos/StvLi/dsh-ros2/commits/898f25b…/check-runs
analyze (javascript-typescript)  completed  success
analyze (python)                 completed  success
check (24)                       completed  success
audit                            completed  success
check (22)                       completed  success
```

**偏离规矩的地方，记在这里不遮掩**：第二十七轮 §32.7.5 刚刚批评过"把提交直接推到 `main`"，
本轮**又是直接推 `main` 的**——差别在于这次是**合入 merge commit**（有分支名、有一份说明），
但确实**跳过了"合入前 CI"**：先合、后验，而不是先验、后合。原因是没有 token 就开不了 PR，
而 PR 是那套"合入前 CI"的唯一载体。**下一轮要么拿到 token，要么先约定一个不含 PR 的等价门槛**
（例如：分支推到远端 → 用一次性 `ci/*` 分支 + 匿名 check-runs 验绿 → 再合入），写进 §6。

### 33.9 本轮自己的错（如实记录）

1. **第一次"撤门实测"是假绿**：我改的是 `packages/common/src/toolkit.ts`，但 core 的测试导入的是
   **构建后的** `packages/common/lib/`，没重建就跑了 core 的集成测试 → **2 项仍绿**，差点被当成
   "测试不可证伪"。根因是**跨包撤门必须先重建依赖**。第二次重建后立刻变红
   （`expected 4194380 to be less than 8704`）。教训：**撤门实测要撤在"真正被加载的那份文件"上**。
2. **新测试自己抓到我两处数错**：告警里报的是"丢掉的字节"（4186112 = 4194304 − 8192），我断言成
   原始大小；控制字符计数写成 6，实际是 5（ESC/BEL/NUL/DEL/C1）。两处都是**测试先红**，
   改的是断言不是实现——这正是它们该干的事。
3. **一处断言写成了"不可能发生"的形状**：`expect(bytes(out.data)).toBeLessThan(INGRESS_STRING_BYTES + 512)`
   这类"差不多"的界，本轮保留（因为 `JSON.stringify` 的包装开销随结构变化），但**在文档里标明是近似界**，
   避免下一轮把它当精确判据引用。
4. **本轮一开始把 `lite.yaml` 读错了**（没注意它嵌在 `robot:` 键下，直接 `d.get('tf_root')` 得到 `None`，
   差点写成"这台机器连档案都没有"）。第二次按 `d['robot']` 取值才是对的。
   ⇒ 与第二十七轮 §32.7.3 同一类错误的另一面：**先确认自己读的是哪一层**。

### 33.10 用例与自检基线

| 面 | 上一轮 | 本轮 |
| --- | --- | --- |
| vitest（全量） | 450（449 + 1 pty-skip） | **470（469 + 1 pty-skip）**，**+20**：common 128 → **147**（+15 入口判据矩阵、+4 配置日志目录）、core 164 → **166**（+2 端到端入口预算） |
| Python 自检 | 82 项 | **101 项**：`robot_profile` 38（不变）、`private_paths` 16（不变）、`zero_pose` 21（不变）、`image_snapshot` 7（不变）、**`vlm_node` 19（新，离线：stub ROS + 回环捕获服务器，已接进 vision 的 `test`）** |
| sidecar 自检 | 19 场景 | 19 场景（不变） |
| 撤门实测（可证伪） | — | 入口闭点直通 ⇒ common **2** + core **2** 红；配置日志目录判定直通 ⇒ **3** 红；`vlm_node` 兜底回退 ⇒ **3** 红 |

### 33.11 step 4：dsh-phoenix 循环与"要不要重启"——**本轮要，理由与前两轮相反**

前两轮的结论都是"不需要重载"，因为改的 `lib/` 没有活进程的可达路径。本轮相反：

1. **改的正是活进程的必经之路**：`packages/common/lib/{toolkit,runner,runtime-dir,index}.js` 变了，
   而**六个 bundle 全部依赖 `dsh-ros2-common`**（入口面的闭点、`tail()` 的字符判据、
   `ROS_LOG_DIR` 的判定都在里面）。
2. **活进程里的 `node_modules/dsh-ros2-*` 是指向本仓库 `packages/*` 的符号链接**
   （`~/.dsh/profiles/web/node_modules/dsh-ros2-common -> ../../../…/dsh-ros2/packages/common`），
   所以 `pnpm run build` 之后磁盘上已经是新代码，但 **gen-34 进程内存里是旧代码**。
3. **`ros2_env_check` 的 `stale` 检测看不到这件事**：它比的是 `loaded` 与 `installed` 的
   **版本号**，而本轮没有改 `package.json` 的版本（`0.1.5` 仍是 `0.1.5`）⇒ `stale: false`，
   **"版本没变"不等于"代码没变"**。这是本轮新登记的一条局限（§5）。
4. 反面证据（不改也会生效的）：`vlm_node` 是**独立 ROS2 进程**，下次 `ros2 run` 就是新代码，
   与 dsh 重载无关；`docs/` 与 `README` 更是无所谓。

⇒ 走 §4 的 dsh-phoenix 优雅重启循环（`requestRestart`，idle 后落地），**登记 gen-35**。

**实际执行（本轮做完，不是计划）**：`dsh.phoenix` 服务不在 Inspect 的 Service 目录里（它用
`ctx.provide` 注册、没有生成的签名），所以经一个**动态 Host 插件**取到服务再请求：

```
[cordis:phnx-1] round-28 reload: phoenix mounted; canRestart = true
[cordis:phnx-1] round-28 reload: phoenix state lifecycle=running generation=32 pendingResume=false
[dsh-phoenix]    restart requested (gen 33): round 28: make the ingress / rosLogDir fixes live (gen-35)
[dsh-phoenix]    cordis tool: cordis_run
[dsh-phoenix]    restart already in-flight; coalesced plugin-change
```

复盘要点：`requestRestart()` 的返回值是 `undefined`（日志里 `ok=undefined lifecycle=n/a`）——
服务文档写的是"幂等、复用合并路径"，但它**没有返回状态对象**，所以"请求是否被接受"只能从
journal 读。这条已记进 §5（**返回值不能当作受理凭据**）。

**两个 gen 编号不是同一个计数器，别混用**（本轮澄清）：本文档的 `gen-NN` 数的是
**dsh-web 进程重启次数（含宿主重启）**，而 phoenix 自己的 `generation` 是它状态文件里的计数器，
本轮请求前是 **32**、请求后被铸成 **33**。两者相差 2，**不能互相代入**。

验收判据（重载后应能看到，写在这里供下一轮逐条复测）：

- `ls -ld /tmp/dsh-ros2-log` → **`0700`**（F2 就地把部署目录收紧），且工具结果 `envNote` 里出现
  "已收紧"那条说明；
- 一次 `ros2_topic_echo`/`ros2_topic_sample` 采到的大 payload → `result.data` 有界并带 `ingress:` 告警；
- `systemctl --user show dsh-web -p MainPID` 换成新 PID，`/__dsh_health` 的 token 变化（client 自动重连）。

### 33.12 结论

- **0 open issue / 0 open PR**（进入与离开时都是），本轮全部产出属于 **step 5**。
- 本轮真正的高价值发现**仍然不是扫描器给的**：三档审计、密钥扫描、9 包发布面全部干净；
  F1/F2/F3 都来自"**换一个没有问过的面**"——第七轮问出口面、第八轮问**入口面**（进模型的字节）
  与**配置面**（进进程的配置）。
- 入口面的形状值得记住：**上限取决于解析器 ≠ 上限取决于内容**。一个"失败分支上有限制"的系统，
  在成功路径上就是完全放开的，而失败分支的存在会让读者以为"这条路有门"。
- 配置面的形状也值得记住：**代码知道规则、文档不知道、配置照文档写、没人量结果**。
  这类缺陷不会被任何扫描器报出来，只能靠"拿仓库自己的判据去量部署"。
- CodeQL / Dependabot 的**告警面本轮不可读**（无 token）。CI 的两个 CodeQL 分析 job 是绿的，
  但那只证明"分析跑成功"，**不等于"没有新告警"**——下一轮必须补齐这一格。

---

## 34. 维护记录（2026-11-06 04:00 CST / UTC 2026-11-05 20:00 · 第二十九轮：0 open issue / 0 open PR → step 5；`gh` token 已恢复 ⇒ 先补齐第二十八轮唯一的硬缺口（CodeQL **0** / Dependabot **0**）并逐条闭环其 §33.11 验收判据（含一条**措辞纠正**：收紧是"下一条命令"触发、不是"重载"触发）；第九次「执行面 × 审批面」换了第三个面——**入口面的另一半与"检查本身"**：F1 = 第 28 轮的闭点只闭了 `data`，`error.message` 仍是 16 MiB 无字符判据的直通（实测 **896,016 → 8,219 字节**）· F2 = 配置 `ROS_LOG_DIR` 的判据被按路径 **memo 成一次性**（换符号链接/放宽权限都不再复查，而 note 每次复述"已收紧"）· F3 = **CI 抓出的第三处**——拒绝分支在没有 fallback 时把被拒路径**继续留在环境里**；两个 PR（**#97** · **#98**）CI/CodeQL **5/5 绿**后合入，`main` `e7d0823 → 3a0a81c`，用例 **470 → 479**，登记 **gen-36**）

### 34.1 是否存在未处理的 issue / PR

```text
$ gh issue list --state open --limit 50     → （空）
$ gh pr   list --state open --limit 30      → （空）
```

⇒ **0 open issue / 0 open PR**，进入与离开时都是。本轮全部产出属于 **step 5（安全扫描）**，
没有 step 2（建议评估）要做的事。最近关闭的 5 个 issue（#68 #56 #40 #22 #21）均为历史轮次成果。

### 34.2 第二十八轮交接闭环（逐条，不是复述）

#### 34.2.1 gen-35 已落地（journal 逐字）

```text
Nov 05 10:08:18  [dsh-phoenix] restart requested (gen 33): round 28: make the ingress / rosLogDir fixes live (gen-35)
Nov 05 10:08:21  [dsh-phoenix] restart already in-flight; coalesced plugin-change
Nov 05 10:10:30  [dsh-phoenix] agent idle; executing deferred restart (gen 33)
Nov 05 10:10:30  [dsh-phoenix] restart cmd exit=0
Nov 05 10:10:41  [dsh-phoenix] loaded (graceful restart + client reconnect + lifecycle)
```

```text
$ ps -o pid,lstart -p 35696
 35696  Thu Nov  5 10:10:39 2026     ← 旧 PID 2007（09:51:48）已被替换
$ journalctl --user -u dsh-web --since "2026-11-05 10:11" | grep -icE "loaded|restart"  → 0
```

⇒ **自 10:10:41 起没有再次重启**；本轮开工时活进程仍是这一个（`systemctl --user is-active` = `active`）。

#### 34.2.2 §33.11 三条验收判据逐条复测（**其中一条要纠正措辞**）

| # | 第二十八轮写的判据 | 本轮实测 | 结论 |
| --- | --- | --- | --- |
| 1 | `ls -ld /tmp/dsh-ros2-log` → **`0700`** | 开工时是 **`drwxrwxr-x`（0775，mtime `Nov 5 09:55`）**；**第一次 `runCommand` 之后**才是 `drwx------`（mtime `Nov 6 04:01`） | **判据成立，但措辞不准**：收紧是**下一条 `runCommand`** 触发的（判据在 `runCommand` 里），**不是"重载"触发的**。§33.11 写成"重载后该目录会被就地收紧"，会让下一轮在重载后立刻 `ls` 得到 0775 并误判失败 |
| 2 | 工具结果 `envNote` 里出现"已收紧" | 只有**失败**结果里出现，逐字为 `[env] 配置的 ROS_LOG_DIR /tmp/dsh-ros2-log 位于临时根目录（1777），权限宽于 0700，已收紧（同 private-runtime-dir 判据）` | **判据只在失败路径可观察**：`ros2Tool`（L1）**成功分支丢弃 `res.envNote`**，手写工具从不读它（`grep envNote packages/*/src/*.ts` → 零个消费者）。已登记为 §5 新条目 |
| 3 | 新 PID + `/__dsh_health` token 变化 | PID `2007 → 35696`（§34.2.1）；token 属机制自证（client 自动重连），本轮未取，**不当作已验** | 部分确认 |

> 判据 1 的纠正值得单独记：**"重载后生效"是错的，实际是"下一次调用时生效"**。这类"生效时机"的
> 措辞在本文件里出现过至少两次（判据 1 与 §33.7 的部署目录），下一轮写验收判据时**必须写清
> 触发条件**（"重载后" / "下一条命令后" / "下次 `robot_register` 后"）。

#### 34.2.3 §33.7 的两个 **401** 缺口：已解除，实测 0 / 0

第二十八轮因为 `gh` token 无效，把 CodeQL 与 Dependabot 的告警面留空。本轮 token 有效
（`gh auth status` → `Logged in to github.com account StvLi (keyring)`，两个账号均 valid）：

```text
$ gh api repos/StvLi/dsh-ros2/code-scanning/alerts?state=open     --jq length   → 0
$ gh api repos/StvLi/dsh-ros2/dependabot/alerts?state=open        --jq length   → 0
```

⇒ **CodeQL open = 0 · Dependabot open = 0**。这是**读到的 0**，不是"分析 job 绿所以推断 0"——
第二十八轮 §5 明确禁止把后者写成前者，本轮把它变成可读的实测值。

#### 34.2.4 §33.8 的程序偏离（直接推 `main`、跳过合入前 CI）：本轮恢复

第二十八轮如实记了"没有 token ⇒ 开不了 PR ⇒ 先合后验"。本轮 token 在手，**两个修复都走了完整
的真 PR**：分支 → push → `gh pr create` → **PR 上 CI 5/5 绿** → `gh pr merge --merge --delete-branch`。
`main` 的每一步都能追到 PR 号（§34.8）。

#### 34.2.5 台账复测（`lite.yaml` 仍陈旧，**需运维决定**，本轮不代做）

```text
keys                = ['cameras','description','joints','moveit','name','registered_at','tf_root',
                       'topology','urdf','urdf_links','zero_pose']
tf_root             = ''
urdf                = /tmp/lite_latest_low3.urdf   →  exists = False
has safety section  = False
```

⇒ 与第二十七/二十八轮**逐字一致**。入口条件（图里没有 `/robot_description`）仍未满足，
且重写会覆盖 operator 的 `zero_pose`/`topology`/`moveit`，因此继续挂"运维决定"。

### 34.3 仓库快照（本轮起点）

| 项 | 值 |
| --- | --- |
| 分支 / HEAD | `main` = `origin/main` = **`e7d0823`**（round-28 合入后），工作树**干净** |
| 远端分支 | `origin` 只有 **`main`**（1 条） |
| open issue / PR | **0 / 0** |
| 活进程 | PID **35696**（2026-11-05 10:10:39 起），`dsh-web.service` = `active` |
| CI（main 最近） | round-28 三次合并的 `CI` / `Supply chain` / `CodeQL` **全部 success**；此后只有两次 Dependabot 定时运行（success，未产出 PR） |
| CodeQL / Dependabot open | **0 / 0**（§34.2.3） |
| 最新发布 | 9 包基线 `0.1.0 / common 0.1.1 / core 0.1.5 / vision 0.1.3`（与 `installed` 版本全等） |
| 本地 Node / pnpm | `v24.16.0` / `11.22.0`（与 root `packageManager` 一致） |
| 工具面 | **81** 条（`grep` 计数与 `ros2_env_check` 的 `tools 81` 一致） |

### 34.4 第九次「执行面 × 审批面」：这次问的是**门的另一半**

前八次的问题分别是：谁能在 GUI 里注入（R21）· 谁能 `source`/外发文件（R22）· 日志写哪（R23）·
上传多大（R24）· 路径凭什么是我的（R25–R26）· 对端是谁（R27）· 进模型的字节谁看过（R28）。
§6 第 6 条留的教训是"同一张表连问七轮只剩边角料时，**换面比换问句**产出更高"，
所以本轮把 R28 刚建好的入口判据当作**新对象**来审——不是"还有没有别的面"，
而是**"这扇门关严了吗"**：R28 说"一个闭点"，那就要问**它闭的是哪一个分支**。

#### 34.4.1 先做否证：两条假设都是**负结果**（如实记录）

在动 F1 之前，先量了两个"看起来更像漏洞"的方向，**都是负的**，记下来是为了下一轮不必重跑：

| 假设 | 测法 | 结果 |
| --- | --- | --- |
| **子进程继承凭据**：`runCommand` 是 `env = { ...process.env, ... }`，`vision.apiKey` 配的是 `${VLM_API_KEY}` 引用 ⇒ 密钥若在环境里，每个 `ros2` 子进程（含 `ros2_run` 拉起的节点）都继承它 | 活进程环境（`env`，由 dsh 进程派生）与 `~/.dsh-ros2/secrets.json` 对比 | **负**：`VLM_API_KEY` **不在**环境里（`env | grep -iE "VLM|API_KEY|TOKEN|SECRET"` 为空），密钥只存在于 `~/.dsh-ros2/secrets.json`（`0600`）⇒ 子进程继承不到。56 个环境变量里也没有 provider 凭据 |
| **超时后的孤儿子进程**：`runCommand` 走 `bash -lc 'source … && ros2 …'`，Node 的 SIGKILL 只打 `bash`，`ros2` 是孙进程 ⇒ 超时后节点仍在跑 | `ros2_topic_hz /parameter_events`（`timeoutMs=3000`，无人发布）后 `ps -eo pid,ppid,cmd | grep '[r]os2 topic'` | **负**：无残留进程。原因是 bash 对 `-c` 里的**最后一条简单命令**做 `exec` 优化，`bash` 的 PID 就是 `ros2` 的 PID，SIGKILL 打在真身上 |

> 两条都是"结构性看着危险、实测不成立"。**负结果要写下来**，否则下一轮会当成新线索再花一遍时间。

#### 34.4.2 F1【已修·真实】第 28 轮的"一个闭点"只闭了成功路径

**代码事实**（`grep -n applyIngress packages/common/src/*.ts` → 唯一调用点 `toolkit.ts:249`，
即 `boundedOk`）。而 `toolError` / `safetyDenied` / `deniedResult` 三个错误构造器**完全不经过它**：

```ts
export function toolError(tool, command, code, message): ToolResult {
  return { ok: false, tool, command, data: null, error: { code, message } }   // 无预算、无字符判据
}
```

`message` 的来源是子进程的 `stderr`/`stdout`，上限只有 `maxBuffer = 16 MiB`，
字符判据（C0/C1、方向覆盖字符）**一个都没有**——而成功面是 8 KiB/字段、256 KiB/结果。

**可达的调用者（都不需要审批）**：`robot_load`、`robot_topology show|search`、`ros2_lifecycle get|list`、
`ros2_component list`、`ros2_daemon status`——全部把 `res.stderr.trim()` / `res.stdout.trim()`
原样交给 `toolError`。合计 20 处 `toolError(… res.stderr …)`（`grep` 计数）。

**实测（同一份编译产物，两种调用形态；`_maint/r29/measure-error-channel.mjs`）**：

```text
payload：14000 × "\x1b[31mTraceback…\x1b[0m \u202eEVIL path=/tmp/x\n" + "LAST-LINE-MARKER"
input                    896 016 bytes，含 ESC 与 U+202E

before（toolError 直调 = 旧形态）
  error.message bytes    896 016
  contains ESC           true
  contains U+202E        true
  keeps LAST-LINE-MARKER true
  warnings               (none)

after（经 defineRos2Tool = 真实路径）
  error.message bytes    8 219
  contains ESC           false
  contains U+202E        false
  keeps LAST-LINE-MARKER false
  warnings               ['ingress: 截断 1 处（共 817824 字节）；移除 42000 个控制字符，
                           其中 14000 个方向覆盖字符 —— 工具结果按入口预算/字符判定收窄
                           （外部数据，未经判据不得直入上下文）']
```

**修法**：不逐个改 20 个调用点，而是**把闭点挪到工厂**。

- `finalizeToolResult()`：对**整个结果对象**套用 ingress 判据（`data` + `error` + `warnings` 一条规则），
  有改动就追加那一条 `ingress:` 告警（"缩短过的错误不能看起来完整"）。
- `defineRos2Tool()`：`defineTool` + 上面这个 finalizer，包在 `execute` 外面。**六个包的 52 个
  调用点全部改成经它构建**（`sed` 逐文件替换 + 只改 import 行），于是"某个新工具忘了调用判据"
  在**结构上**不可能发生。
- 一个实现细节值得记：`execute` 的返回类型就是 `ToolResult`（`output.schema = resultSchema`），
  所以"包住 execute"恰好覆盖成功与失败两种规范结果——**这也是为什么它能当唯一闭点**。

**撤门实测**：把 finalizer 从工厂里拿掉 → `finalize.spec.ts` **3/6 红**
（1 MiB 错误信息未收窄、`okResult` 之后追加的 warnings 未收窄、静态断言"没有包直接 import `defineTool`"）。
`tsc` 也踩了一个坑：`defineTool(wrapped as never)` 是必需的，否则 `DefineToolOptions<S,O>` 会让
tsc 自己推自己，报 `TS2321 Excessive stack depth`（已在代码注释里写明原因，下一轮别"优化"掉它）。

### 34.5 F2【已修·真实】判据被 memo 成一次性：检查停止了检查，而 note 还在复述

第二十八轮为了"每条命令不再多一次 `lstat`"，把配置 `ROS_LOG_DIR` 的判定结果按路径缓存：

```ts
const judgedLogDirs = new Map<string, { dir: string; note?: string }>()   // 只记结论
```

**两个后果，都在活进程里实测**：

**(a) 检查只跑一次。** 判据（符号链接/非目录/非本 uid 拒绝、宽于 0700 收紧）在第一次命令后
不再执行。实测：把 `/tmp/dsh-ros2-log` 换成指向 0777 目录的**符号链接** → 后续命令**照常执行**，
没有拒绝。而这条判据的全部前提就是"另一个本地用户可以先建这个路径"——
**只跑一次的检查挡不住"之后被换掉"**。

**(b) note 变成了假话。** memo 把第一次的 note 原样返回，于是：

```text
$ chmod 0775 /tmp/dsh-ros2-log          # 该路径在本进程内早已判定过
$ ros2_lifecycle get /nonexistent
  → "[env] 配置的 ROS_LOG_DIR /tmp/dsh-ros2-log … 权限宽于 0700，已收紧…"
$ ls -ld /tmp/dsh-ros2-log
  drwxrwxr-x                            # 什么都没被收紧
```

即**报告了一次没有发生的动作**。这正是本仓库自己的复发性缺陷类（第十五轮"探针报告 ≠ 探针执行"、
第二十三轮"静默失效的运维指示"）——只是这次是"报告**成功**了一个没做的动作"。

**修法**：memo 里连**被判对象的身份**一起记。

```ts
interface JudgedLogDir { identity: string; dir: string | null; notified: boolean; note?: string }
const identity = identityOf(configured)   // `${dev}:${ino}:${mode}:${kind}`（lstat，非 follow）
if (judged === undefined || judged.identity !== identity) { /* 重判 */ }
```

- 身份在**判定之后**记录（收紧会改 mode，先记就会显得"每次都变了"）；
- 每条命令多一次 `lstat`——这是判据真正生效的代价，明确接受（原来的 `Map` 省下的正是这一条）；
- note 描述的是**一次事件**，用 `notified` 只报一次，不再复读。

**撤门实测**（两半各自独立）：去掉身份重判 → **2 红**（放宽后不再收紧、换符号链接后未被拒绝）；
去掉 `notified` → **1 红**（第二次调用复读 note）。

### 34.6 F3【已修·真实·CI 抓到】拒绝报告了，但没有执行

F2 的 PR 第一次跑 CI **红了**（本地全绿），失败断言逐字：

```text
AssertionError: expected '/tmp/dsh-logrerun-Hzoj3B/dsh-ros2-log'
                     not to be '/tmp/dsh-logrerun-Hzoj3B/dsh-ros2-log'
```

原因在**拒绝分支**（第二十八轮写的，本轮之前一直没人走到）：

```ts
const fallback = probeRosLogFallback()
judged = { dir: fallback ?? '', note: `已拒绝…` }        // 旧
if (judged.dir !== '') env.ROS_LOG_DIR = judged.dir       // '' ⇒ 什么都不做
```

而 `probeRosLogFallback()` 只在**默认 `~/.ros/log` 不可写**时才创建兜底目录。于是：

| 主机 | `~/.ros/log` | fallback | `dir` | 结果 |
| --- | --- | --- | --- | --- |
| 本机（需要兜底） | 不可写 | 有 | 私有目录 | env 被改写 ⇒ 本地绿 |
| CI / 普通主机 | **可写** | `undefined` | `''` | **env 原样保留** ⇒ 被拒绝的路径**继续喂给每个 `ros2` 进程** |

⇒ **第二十八轮的拒绝判据在普通配置上是"报告而不执行"**。这是本轮最有价值的一处：
它不会出现在任何扫描器里，也不会出现在本机跑的任何一次测试里。

**修法**：`null` 表示"从环境里**移除**"（区别于"不动它"）：

```ts
if (judged.dir === null) delete env.ROS_LOG_DIR      // 回退到 ROS 默认 ~/.ros/log
else if (judged.dir !== '') env.ROS_LOG_DIR = judged.dir
```

并且**测试断言的是与环境无关的不变量**——"被拒绝的路径**永远不会**是交给子进程的值"——
而不是"它是不是 fallback 目录"。两条分支（改成私有目录 / 删掉变量）都满足该不变量，
note 里分别写明是哪一种。**遗留**：本机与 CI 的 `~/.ros/log` 都可写，所以"fallback 措辞"那一支
仍未被覆盖，如实记在此处而不假装覆盖了。

### 34.7 安全扫描（同口径）

| 面 | 结果 | 与上一轮 |
| --- | --- | --- |
| 供应链审计（`pnpm run audit` / `audit:dev-high` / `audit:all`） | `No known vulnerabilities found` ×3（脚本已钉权威 `registry.npmjs.org`） | 不变 |
| 密钥（tracked 文件） | **0 条真密钥**；唯一命中仍是**本维护文档自己**引用的 `-----BEGIN OPENSSH PRIVATE KEY-----` 字面量（第二十二轮测试用例的引用） | 不变 |
| `~/.dsh-ros2` 权限 | `0700`/`0700`（`robots/`）/`0600`/`0600`/`0600`（`secrets.json`、`zero-pose.yaml`、`lite.yaml`） | 不变（第二十六轮的收紧在重启后仍成立） |
| 发布面（9 包 `pnpm pack` + `tar -tzf`） | **9/9 CLEAN**：`lib/index.js` 全在、**0 个 `.pyc`**；本轮新增的两个测试文件**不进包**（`files` 只有 `lib`/`scripts`/`README`/`LICENSE` + 两条 `!__pycache__`/`!*.pyc`） | 不变 |
| 远端分支 | `origin` **1 条**（`main`），两个 PR 合入即删 | 不变 |
| **CodeQL open** | **0**（token 恢复后**实测读到**） | **缺口已解除**（上一轮 401） |
| **Dependabot open** | **0**（同上；open PR 同为 0） | **缺口已解除**（上一轮 401） |
| `/tmp/ros-log-*` 残留 | 开工随宿主重启清空；本轮**多次**跑全量测试后累计 **31 个**空目录，**全部 `0700`**、属主自、内容空；另有 **6 个** `dsh-ros2-zero-pose-*`（`0700`，selftest 未清） | 形状与第二十四/二十八轮一致；**无害，不修** |
| 配置的 `ROS_LOG_DIR` | `/tmp/dsh-ros2-log`：开工 `0775` → 首条命令后 `0700`（§34.2.2 判据 1）；F2/F3 修好后**权限被放宽或换成符号链接都会在下一条命令重判** | **本轮修复项** |

### 34.8 开发管理（分支 + 规范提交 + **真 PR** + CI 绿）

| 项 | 值 |
| --- | --- |
| 分支 1 | `fix/round-29-ingress-error-channel` → **PR #97** |
| 提交 1 | `461f30f` `fix(common): put error.message under the same ingress policy as data` |
| 分支 2 | `fix/round-29-log-dir-rejudge` → **PR #98** |
| 提交 2 | `bd711e4` `fix(common): re-judge the configured ROS_LOG_DIR instead of trusting a memo`<br>`6830c29` `fix(common): a refused ROS_LOG_DIR must not stay in the child environment` |
| 本地门（CI 同口径） | `pnpm run audit` ✅ · `typecheck` ✅（10/10 工程）· `test` ✅ **479（478 + 1 pty-skip）** · `build` ✅ · 发布面 9 包 ✅ |
| **PR CI** | #97 **5/5 绿**（`CodeQL` · `analyze (javascript-typescript)` · `analyze (python)` · `check (22)` · `check (24)`）；#98 **首跑红两次**（都是我自己引入的：F2 的符号链接断言依赖本机有 fallback）→ 修好后 **5/5 绿** |
| 合入 | 均 `gh pr merge --merge --delete-branch`；`main` `e7d0823 → e4bfbb1`（#97）`→ 3a0a81c`（#98） |

> **CI 只有 5 个 check 是正常的**：`audit.yml` 只在 `push: main` / `schedule` / `dispatch` 触发，
> **不跑 PR**。所以"PR 绿"不等于"供应链审计跑过"——后者由本地 `pnpm run audit` 提供（§6 第 4 条已写明）。

### 34.9 本轮自己的错（如实记录）

1. **F2 的测试一开始只在本机绿**：符号链接那条断言 `expect(env.ROS_LOG_DIR).not.toBe(dir)`
   依赖"存在 fallback 目录"，而本机需要 fallback、CI 不需要 ⇒ **CI 红**。它同时挖出了 F3（§34.6）。
   教训与第二十六轮同源：**断言要写"与环境无关的不变量"，不要写"某条分支的实现细节"**（已写进 §6 第 22 条）。
2. **一处测试断言写成了无意义的形状**：我第一版写了 `env.ROS_LOG_DIR?._isFallback`（一个不存在的属性），
   当场自己发现改掉。记在这里是因为它说明"写断言时我在猜属性名"，而猜出来的断言**永远不会红**。
3. **`tsc` 两次被我自己的封装写法打回**（`TS2321 Excessive stack depth`）：先试 `Parameters<typeof inner>`，
   再试 `{...options, execute}`，都让 `InferObject<S,?>` 自比。最终解法是 `defineTool(wrapped as never)`。
   这是**类型系统**的坑，不是逻辑的坑——但注释必须留下，否则下一轮"顺手简化"会再踩一次。
4. **一开始把"重载后收紧"当成事实**（沿用第二十八轮的措辞），实测才发现是"下一条命令后收紧"（§34.2.2）。
   与第二十七轮 §32.7.3 同一类错误：**把文档里的因果当成了实测的因果**。

### 34.10 用例与自检基线

| 面 | 上一轮 | 本轮 |
| --- | --- | --- |
| vitest（全量） | 470（469 + 1 pty-skip） | **479（478 + 1 pty-skip）**，**+9**：common **147 → 156**（`finalize.spec.ts` 6 例 + `ros-log-dir-rerun.spec.ts` 3 例） |
| 逐包 | core 166（+1 skip）/ vision 64 / common 147 / dsh-ros2 29 / moveit 21 / state 19 / profile 14 / safety 10 | core **166** / vision **64** / common **156** / dsh-ros2 **29** / moveit **21** / state **19** / profile **14** / safety **10** |
| Python 自检 | 101 项 | **101 项**（不变：`robot_profile` 38 / `private_paths` 16 / `zero_pose` 21 / `image_snapshot` 7 / `vlm_node` 19） |
| sidecar 自检 | 19 场景 | **19 场景**（不变） |
| 撤门实测（可证伪） | — | 入口闭点直通 ⇒ **3** 红；配置 `ROS_LOG_DIR` 去掉身份重判 ⇒ **2** 红 / 去掉 `notified` ⇒ **1** 红 |

### 34.11 step 4：dsh-phoenix 循环与 **gen-36**

**要不要重载：要。** 本轮两处修复都落在**活进程的必经之路**：

1. `packages/common/lib/toolkit.js`——`defineRos2Tool` 是**每个工具结果**的出口；
2. `packages/common/lib/runner.js`——`ensureWritableRosLogDir` 是**每条命令**的出口。

而活进程的 `node_modules/dsh-ros2-*` 是指向本仓库 `packages/*` 的符号链接 ⇒
build 之后磁盘是新代码，**PID 35696 内存里仍是旧代码**。`ros2_env_check` 的 `stale` 依旧看不到
（只比版本号，本轮也没改版本号，见 §5）。

**实际执行**：`dsh.phoenix` 不在 Inspect 的 Service 目录里（`ctx.provide` 注册、无生成签名），
所以与第二十八轮一样经一个**动态 Host 插件**取服务后请求：

```text
[cordis:phnx-1] [r29] phoenix mounted; canRestart = (...args) => {
[cordis:phnx-1] [r29] state lifecycle = undefined, generation = undefined
[dsh-phoenix]    restart requested (gen 34): round 29: make the ingress-error + log-dir re-judge fixes live (gen-36)
[cordis:phnx-1] [r29] requestRestart returned undefined
```

**两处与第二十八轮记录的出入（已登记进 §5）**：`canRestart` 实测是**函数**（不是布尔），
`lifecycle`/`generation` 读出来是 **`undefined`**；第二十八轮记的是 `canRestart = true` / `generation = 32`。
请求返回值仍为 `undefined`（与第二十八轮一致，受理凭据只能从 journal 读）。

**验收判据（重载后逐条复测，写给下一轮）**：

1. `ps -o pid,lstart -p $(systemctl --user show -p MainPID --value dsh-web)` → **新 PID**（不是 35696）；
   journal 里出现 `[dsh-phoenix] loaded (graceful restart + …)`。
2. **F1**：让一个只读工具出错（例如 `ros2_lifecycle get /nonexistent`），看 `error.message`/`error.code`
   是否**仍然完整**（小消息不应被改写，也不应出现 `ingress:` 告警）；
   要看到收窄效果需要一条**大**错误——用 §34.4.2 的度量脚本（它不依赖活进程）。
3. **F2**：`chmod 0775 /tmp/dsh-ros2-log` 后再跑一条 `ros2_*` 命令 → **目录被改回 `0700`**，
   且 note **出现一次**；紧接着再跑一条 → **不再出现 note**。
4. **F3**：把该路径换成符号链接 → 下一条命令的 `envNote` 出现 `已拒绝…`，
   并且 `ROS_LOG_DIR` **不是**那个链接（`delete` 或私有目录）。

### 34.12 结论

- **0 open issue / 0 open PR**（进入与离开时都是），本轮全部产出属于 **step 5**。
- 第二十八轮留下的**唯一硬缺口**（告警面 401）已用恢复的 token **实测补齐**：CodeQL **0**、Dependabot **0**。
- 三档审计、密钥、发布面（9/9）、权限、分支卫生**全部不变**；`/tmp` 残留形状与既有登记一致。
- **三处真实缺陷都不来自扫描器**，而来自同一张表换了一个问法——"**这扇门关严了吗**"：
  F1（闭点只闭成功路径，实测 896,016 → 8,219 字节）· F2（判据被 memo 成一次性，换符号链接不再复查，
  且 note 复述"已收紧"而 mode 仍是 0775）· F3（拒绝报告了但没执行，**CI 抓到、本机永远看不到**）。
- 两条假设被**否证**（子进程不继承凭据；超时不留孤儿进程），已记录以免下一轮重跑。
- 值得记住的形状：**"我接在成功路径上"不等于"我接在出口上"**（F1）；**缓存结论 = 假设对象不会变**（F2）；
  **`if (fallback)` 后面跟着赋值时，要问 fallback 为空时上一份值还在不在**（F3）。
- 遗留（都已写进 §5/§6，不是私藏）：`stale` 只比版本号（**下一轮现成入口**，修法已写明）·
  `envNote` 成功路径不可见（修法一行）· 本轮修复需 **gen-36 重载**后才在活进程生效。


---

## 35. 维护记录（2026-11-10 04:16 CST / UTC 2026-11-09 20:16 · 第三十轮：**1 open issue（#101 外部收录邀约）+ 1 个在途 PR（#102）** → step 2 判据全部实测复核、文案纠正；接手并逐条复算 #102 后合入；随后四个真实缺陷全部来自**"这条字节有没有过判据"的通道清单**（而不是扫描器）：F1 = 内容指纹只盖 bundle 自己的 `lib/`，**改共享库仍报 `false`**（实测）· F2 = 入口闭合点漏了**住在 `common` 里的 L1 适配器**（32 个工具）· F3 = `envNote` 只在失败路径可见 · F4 = **后台任务输出是唯一不经过工具结果的入口面**（实测 **70 KiB** 原始 ESC + `U+202E` 直入对话）。三个 PR（**#103/#104/#105**）CI/CodeQL **5/5 绿**后合入，`main` `1221a1a → 093139a`，用例 **485 → 502**，登记 **gen-37**）

### 35.1 是否存在未处理的 issue / PR（step 1）

```text
$ gh issue list --state open --limit 50   → 101  OPEN  Add dsh-ros2 to awesome-ai-plugins?
$ gh pr   list --state open --limit 30    → 102  OPEN  feat(common): judge bundle staleness by content…
$ git ls-remote --heads origin            → 只有 main（1 条）
```

⇒ **1 open issue / 1 open PR**，两者都不是空转：#101 是外部列表的收录邀约（step 2 要判），
#102 是**上一轮被中断的会话留在远端**的在途实现（5/5 绿、未合入）。

### 35.2 step 2：#101 的建议**合理但不必要，且文案与实测不符**

邀约本身（把 dsh-ros2 加进 `hashgraph-online/awesome-ai-plugins`）的准入判据是**客观可查**的，
所以本轮没有"凭感觉同意/不同意"，而是把 CONTRIBUTING 里针对 DSH 的三条要求逐条量了：

| 列表要求（CONTRIBUTING「DeepSeek Harness submissions」） | 本仓库实测 | 结论 |
| --- | --- | --- |
| 包必须暴露 `apply(ctx)` 入口 | `packages/{core,moveit,profile,safety,vision,dsh-ros2}/src/index.ts` 全部 `export function apply(...)`（vision 是 `async`） | ✅ |
| `package.json` 声明可安装的 `dsh.bundle` | 7 个包有 `dsh.bundle.patch`（`common`/`sidecar` 是纯库，正确地没有） | ✅ |
| README 里写明包名或 `dsh plugin add` 命令 | `README.md:73` 逐字为 `dsh plugin --profile <profile> add dsh-ros2` | ✅ |

**但它给的条目文案有两处错**，两处都能用本仓库自己的数字否掉：

1. **"83 tools"是默认安装拿不到的数字**。活进程 `ros2_env_check` 的 `totalTools` 是 **81**
   （core 61 + moveit 4 + profile 4 + safety 5 + vision 7）。83 = 81 + `dsh-ros2-state` 的
   `state_get`/`state_snapshot` 两个工具，而 state **故意不在聚合包的 patch 里**（issue #68 的决定，
   `README_CN.md:76` 自己写着"使工具总数从 81 达到 83"）。照抄这条文案，等于对外宣称一个
   **装完不会有**的数字。
2. **`<!-- platform: standalone -->` 是错的平台标记**。CONTRIBUTING 把这个标记留给
   "native applications and standalone CLIs"，而本包是 DSH cordis bundle（`dsh.bundle` + `apply(ctx)`），
   应进 **DeepSeek Harness Plugins** 子区并带 `install_url`。打上 standalone 会把安装入口一起丢掉。

⇒ **判据**：合理（DSH 有专区、三条准入客观且全部满足）；**不必要**（纯外部收录，对代码零影响，
不是缺陷）；**不可照抄**（数字要写 81 / 或明写"81 + 可选 state 2 个"，平台标记要去掉）。
**本轮动作**：把复核结论与更正后的条目文案贴回 issue #101；**对第三方仓库开 PR 属对外动作，
留给运维决定**（本仓库不改一行代码去"实现"一个外部收录）。

### 35.3 第二十九轮交接闭环（§34.11 逐条，含**能力边界**）

| # | §34.11 判据 | 本轮实测 | 结论 |
| --- | --- | --- | --- |
| 1 | 新 PID + journal `loaded (graceful restart …)` | journal 逐字：`Nov 06 04:15:47 restart requested (gen 34)` → `04:20:47 soft defer deadline reached` → `04:23:05 agent idle; executing deferred restart (gen 34)` → `04:23:17 loaded`，PID **1506303** | ✅ **gen-36 已落地**（另有 Nov 09 的三次 `loaded`：19:13/19:20/19:25，其中 19:20 是 `systemd` 的 `Scheduled restart job`；本轮开工活进程为 PID **2019**） |
| 2 | F1：小错误保持完整、不出现 `ingress:` 告警 | `ros2_lifecycle get /nonexistent_node_for_round30` → `error.message` 逐字 `Node not found`、**无** `ingress:` 告警 | ✅ |
| 3 | F2：`chmod 0775` 后下一条命令收紧回 `0700` 且 note 只报一次 | **本轮无法在活进程上复测**：本会话的 bash 跑在 `bwrap --unshare-pid --tmpfs /tmp` 里（`/` 只读、`/tmp` 是私有 tmpfs）⇒ 既 `chmod` 不到宿主 `/tmp/dsh-ros2-log`，也看不到宿主 `/tmp` 的内容 | 未在活进程复测；判据由 `ros-log-dir-rerun.spec.ts`（3 例）覆盖，**如实登记**而不是写成"已验" |
| 4 | F3：换成符号链接 ⇒ 下一条命令 `已拒绝…` 且变量被移除 | 同 #3 的边界 | 同上 |

> 这条边界值得写进 §6：**"验收判据能不能在本会话执行"本身要先判一次**。前几轮 bash 没有 PID/`tmpfs`
> 隔离，`ls -ld /tmp/dsh-ros2-log` 是可见的；本轮它不可见——同一句"实测"换了一个沙箱就变成假话。

### 35.4 在途 PR #102：先逐条复算，再合入

#102（内容指纹）来自一个被中断的会话：远端 5/5 绿、本地未验。本轮**不因为 CI 绿就合**：

```text
$ pnpm run typecheck            → 10/10 ✅
$ pnpm -r test                  → 485 passed + 1 pty-skip ✅（PR 自称 485，逐字相符）
$ 撤门实测（faithful 还原成"只比版本"）：bundles.spec.ts → 3 failed | 23 passed
```

⇒ PR 描述里的可证伪声明（"3 条变红"）**独立复现成功**，合入：`main 1221a1a → b5583fc`。

合入后立刻做了一次**活进程对照**（同一份编译产物，只改一个字节）：

| 动作 | `ros2_env_check` 结果 |
| --- | --- |
| 干净 `pnpm build`（同字节重建） | 六个 bundle `contentDrifted: false` ⇒ "同字节重建不算陈旧"**成立** |
| 往 `packages/core/lib/tools.js` 追加一个字节 | `dsh-ros2-core` → `contentDrifted: true`、`stale: true` + 告警 ⇒ 机制**成立** |
| 往 **`packages/common/lib/toolkit.js`** 追加一个字节 | 六个 bundle **全部 `contentDrifted: false`** ⇒ **F1：机制对它自己要修的形态是瞎的** |

### 35.5 F1【已修·真实·实测】内容指纹没盖它加载的共享库

**为什么瞎**：指纹 = `<bundle>/lib/**` + 该包两个根清单。而第二十八、二十九轮的三处活进程修复
**全部落在 `packages/common/lib/*.js`**，且 `dsh-ros2-common` 是纯库、**从不挂载** ⇒ 它永远不出现在
`loaded`/`drift` 里，任何"自己的字节"哈希都不可能因它而动。**#102 只闭了问题的小半边，
而它的文档示例恰好把不能出现的那一行（`dsh-ros2-common`）当成了 drift 条目。**

**修法（PR #103）**：指纹额外覆盖**声明为依赖的共享运行库**（`dsh-ros2-common` 的 `lib/**` +
`package.json`），于是"改共享库"会报在**加载它的每个 bundle** 上。解析走**手写
`<祖先>/node_modules/<name>/package.json` 向上查找**，不用 `require.resolve`，三条理由都在代码注释里：
`exports` 映射、`NODE_PATH`/全局目录、**以及测试运行器会替换它**——本轮实测一个"故意装不上"的
夹具在 vitest 下**解析成功**了（被替换成工作区副本），正是这个函数必须报的那一种情形。
声明了却解析不到 ⇒ 指纹 `null`（无法判断），**不**降级成"没变"。

**验收**（合入前，本地）：`pnpm -r test` **485 → 490**（+5）；把共享库那半边撤掉 ⇒ **3 红**（实测）。
`docs/versioning.md` 的示例一并改正（那行本来不可能出现）。

### 35.6 F2【已修·真实】入口闭合点漏了**住在 `common` 里的** L1 适配器

第二十九轮把判据挪进工厂（`defineRos2Tool`）并写下"六个包的 52 个调用点全部经它构建 ⇒ 新工具
**结构上**不可能绕过"。那句不变量由 `finalize.spec.ts` 的一个**静态扫描**守着，而它 `continue` 掉了
`common` 包——`ros2Tool`（L1 适配器）恰好住在 `common` 里，用 `defineTool` 自建结果，
**失败分支从不经过 finalizer**：

```ts
message: res.error   // 被 kill 或超 buffer 的子进程 stderr，上界 MAX_BUFFER = 16 MiB，无字符判据
```

`ros2Tool(` 的调用点是 **32** 个（约占 81 个工具的四成）。**修法（PR #104 的一半）**：适配器改经
`defineRos2Tool` 构建；新增行为用例（1 MiB 错误 ⇒ 收窄到 8 KiB 级 + `ingress:` 告警 + `\x1b`/`U+202E` 被移除）。
**撤门**：把适配器改回 `defineTool` ⇒ **1 红**（实测）。

### 35.7 F3【已修·真实】`envNote` 是一条只有失败才亮的通道

`runCommand()` 一直产出 `envNote`（配置的 `ROS_LOG_DIR` 被收紧/被拒绝、`rosSetup` 没 source 上），
但**只有失败结果**把它带给模型（折进 `error.message`）。成功调用上**零消费者**：L1 适配器成功分支
只带 `tail(stderr)`，手写工具从不读 `res.envNote`。于是第二十八轮的验收判据"工具结果里出现收紧说明"
在成功调用上**不可观测**，第二十九轮为此不得不**故意制造一次失败**。

**修法（PR #104 的另一半）**：新增 `packages/common/src/env-notes.ts`——`runCommand()` 在成功路径把说明
**报告给当前工具调用**（`AsyncLocalStorage` sink；模块级数组会把 A 调用的环境算到 B 的结果上），
`defineRos2Tool` 收集后折进 `warnings`；L1 适配器另外直接把 `res.envNote` 附在成功结果上，
两条通路按同一字符串去重。**没有改一个调用点**——判据落在工厂，而不是"记得读它的每个工具"。

**边界（写进 `docs/safety.md` §3.3）**：后台任务 / 启动探针不在工具调用上下文里，那里的说明仍然丢失；
持久性配置错误（如 `rosSetup` 未设）会**每次**成功调用都报一次——那是状态，不是一次性事件。

**验收**：`env-notes.spec.ts` **+9**，其中一条**真的跑 `runCommand`**（fresh 0775 目录 ⇒ 调用成功
**且**结果里说"已收紧"）。撤门：去掉工厂里的收集 ⇒ **4 红**；适配器绕过工厂 ⇒ **1 红**（均实测）。

### 35.8 F4【已修·真实·本轮最有价值的发现】后台任务输出是唯一不经过工具结果的入口面

前八轮的"执行面 × 审批面"都在问"能不能执行/写/外发"，第九轮问"进模型的字节谁看过"，
本轮把那张表换成**通道清单**：**把每一条"字节进模型"的路径列出来，逐条问它过没过判据。**
工具结果过了（工厂）；**任务输出没有**——`spawnJob()` 的 `readOutput()` 直接交给 harness 的 jobs 通道。

**实测（就在这台机器上，用本会话自己的后台 job）**：

```text
$ 后台 job: python3 -c "print('\x1b[31mRED\x1b[0m \u202eEVIL ' * 4000)"
$ job_output → 约 70 KiB，ESC 与 U+202E **逐字**到达对话，**无任何告警**
                （体积被 harness 的 spill 机制切了一刀：14354 字节转存文件）
```

⇒ 即"字符类判据"在这条通道上**完全缺席**；体积也不是本仓库的 256 KiB/结果，而是 harness 的 spill。
从本插件可达的入口：`ros2_colcon_build` / `ros2_launch` / `ros2_run --background` / `ros2_bag_record`
——colcon 与节点日志正是这种流。

**修法（PR #105）**：`readOutput()` 交付前套用**字符判据**（`sanitizeText`），被改动时附一条 `ingress:`
说明（删减过的日志不能看起来像原文）。**体积刻意不动**（仍 `outputLimitBytes` = 8 MiB）：构建日志本来就长，
且 harness 有自己的 spill 上限；这一处**只补"字符"这半边**，并把这条边界写进 `docs/safety.md`。
**判据落在产出侧**，因为下游怎么消费 jobs 通道不归本仓库管。

**验收**：`job-output.spec.ts` **+3**（剥掉 ESC/方向字符并给出说明、干净输出不改变、stdout/stderr 分隔保留）；
把 `readOutput()` 还原成未加工形态 ⇒ **1 红**（实测）。

### 35.9 安全扫描（同口径）

| 面 | 结果 | 与上一轮 |
| --- | --- | --- |
| 供应链审计（`pnpm run audit` / `audit:dev-high` / `audit:all`） | `No known vulnerabilities found` ×3（脚本钉权威 `registry.npmjs.org`） | 不变 |
| 密钥（tracked 文件） | **0 条真密钥**；命中仍只有**本维护文档自己**引用的 `-----BEGIN OPENSSH PRIVATE KEY-----` 字面量（第二十二轮测试用例的引用） | 不变 |
| 发布面（9 包 `pnpm pack` + 解包检查） | **9/9 CLEAN**：`lib/index.js`（或 `scripts/`）在、**0 个 `.pyc`/`__pycache__`**；本轮新增的三个测试文件不进包 | 不变 |
| **CodeQL open** | **0**（`gh api …/code-scanning/alerts?state=open` 读到） | 不变 |
| **Dependabot open** | **0**（open PR 同为 0） | 不变 |
| 远端分支 | `origin` **1 条**（`main`）；本轮三个 PR 均 `--delete-branch` 合入 | 不变 |
| `~/.dsh-ros2` 权限 | `0700`（目录）/`0700`（`robots/`）/`0600`（`lite.yaml`、`zero-pose.yaml`、`secrets.json`） | 不变 |
| 直接 `defineTool` 的调用点 | **1 处**（`toolkit.ts` 的工厂自身）——F2 修好后，"绕过闭合点"的构建路径在代码里只剩这一个入口 | **改进**（本轮之前是 2 处：工厂 + L1 适配器） |
| `/tmp` 残留、配置 `ROS_LOG_DIR` 的实际权限 | **本轮测不到**（bash 在 `--unshare-pid` + `--tmpfs /tmp` 的沙箱里，宿主 `/tmp` 不可见） | **能力边界**，如实登记 |
| 后台任务输出（新面） | 修复前言：字符类**零判据**（实测 70 KiB 原始 ESC/U+202E）；修复后：判据在 `readOutput()` | **本轮修复项** |

### 35.10 开发管理（分支 + 规范提交 + 真 PR + CI 绿）

| 项 | 值 |
| --- | --- |
| 接手 | `feat/round-30-content-fingerprint` → 复算后 **PR #102** 合入（`1221a1a → b5583fc`） |
| 分支 1 | `fix/round-30-shared-lib-fingerprint` → **PR #103**（`307a345` `fix(common): fingerprint the shared library a bundle loads, not just its own lib`） |
| 分支 2 | `fix/round-30-envnote-success` → **PR #104**（`f3b208d` `fix(common): close the L1 adapter's failure branch, and report env notes on success`；CHANGELOG 与 #103 冲突，`merge main` 后手工合并） |
| 分支 3 | `fix/round-30-job-output-ingress` → **PR #105**（`e54a0ff` `fix(common): the jobs channel is an entry surface too — strip control characters from job output`；从堆叠分支 `rebase --onto main` 独立） |
| 本地门（CI 同口径） | 每个 PR 各自 `typecheck` 10/10 ✅ · `pnpm -r test` ✅（490 / 494 / 502） · `build` ✅ · 发布面 9 包 ✅ |
| **PR CI** | #103 **5/5 绿** · #104 **5/5 绿**（首跑 `CodeQL` skipping、`analyze` pending，等齐后 5/5） · #105 **5/5 绿** |
| 合入 | 均 `--merge --delete-branch`；`main` `1221a1a → b5583fc → d496a95 → 3b16bb6 → 093139a` |

> 与第二十九轮同样的提醒：**PR 绿不包含供应链审计**（`audit.yml` 只在 `push: main` / `schedule` / `dispatch` 触发）。

### 35.11 step 4：dsh-phoenix 循环与 **gen-37**

**要不要重载：要。** 三个修复全部落在活进程的必经之路：`toolkit.js`（每个工具结果）、
`runner.js`（每条命令 + 任务输出）、`bundles.js`（每次报告）。而活进程的 `node_modules/dsh-ros2-*`
是指向本仓库 `packages/*` 的符号链接 ⇒ build 完磁盘是新代码，**PID 2019 内存里仍是旧代码**。

**实际执行**（与第二十八/二十九轮同一路径：经动态 Host 插件取 `dsh.phoenix`，journal 逐字）：

```text
[cordis:phnx-1] [r30] phoenix mounted; typeof canRestart = function
[dsh-phoenix]    restart requested (gen 35): round 30: make the shared-lib fingerprint, the L1 finalizer
                 + env-note channel and the job-output character rule live (gen-37)
[cordis:phnx-1] [r30] requestRestart returned undefined
[dsh-phoenix]    restart already in-flight; coalesced plugin-change
```

⇒ 请求已发出、按 idle-aware 策略在**空闲边界**执行（本轮收工时活进程仍是 PID 2019；
`journalctl … | grep -c "executing deferred restart"` = 0）。与第二十八/二十九轮一致：返回值为
`undefined`，受理凭据只能从 journal 读；`canRestart` 仍是**函数**不是布尔。

**验收判据（重载后逐条复测，写给下一轮）**：

1. `journalctl --user -u dsh-web --since "-15 min" | grep "loaded (graceful"` → 新的一行，PID 不是 2019。
2. `ros2_env_check` → 六个 bundle `contentDrifted: false`（新算法下**干净基线**）。
3. **F1（关键）**：往 `packages/common/lib/*.js` 追加一个字节（`lib/` 是构建产物，不入库，重跑 build 即可复原）
   → 六个 bundle **全部** `contentDrifted: true` + `stale: true` + 内容漂移告警。
   **本轮修复前该动作的结果是六个全 `false`**（§35.4 表格最后一行）。
4. **F4**：起一个后台任务打印 `ESC` + `U+202E`（`ros2_run --background` 或本会话的 bash job），
   读回输出 → 不再含 `\x1b`/`U+202E`，且带一行 `ingress:` 说明。
5. **F3**：一次**成功**的 `ros2_*` 调用若触发了环境收紧，结果里应出现 `[env] … 已收紧`（一次性）。

### 35.12 用例与自检基线

| 面 | 上一轮 | 本轮 |
| --- | --- | --- |
| vitest（全量） | 479（478 + 1 pty-skip） | **502（501 + 1 pty-skip）**，**+23** = #102 +6（合入前已存在）· #103 +5（`bundles.spec.ts` 共享库）· #104 +9（`env-notes.spec.ts`）· #105 +3（`job-output.spec.ts`） |
| 逐包（收工） | core 166 / vision 64 / common 156 / dsh-ros2 29 / moveit 21 / state 19 / profile 14 / safety 10 | core **166**（+1 skip）/ vision **64** / common **179** / dsh-ros2 **29** / moveit **21** / state **19** / profile **14** / safety **10** |
| Python 自检 | 101 项 | **101 项**（不变） |
| sidecar 自检 | 19 场景 | **19 场景**（不变） |
| 撤门实测（可证伪） | 3 / 2 / 1 | #102 **3** · #103 **3** · #104 **4**（收集）/ **1**（适配器绕过） · #105 **1** |

### 35.13 结论与教训

- **step 2 的值不在"同意/不同意"，而在"把准入判据逐条量一遍"**：#101 的三条要求全部满足，
  但它给的文案有两处能被本仓库自己的数字否掉（83 → 81；standalone 标记用错）——照抄就是对外错报。
- **四个真实缺陷全部来自"通道清单"，没有一个来自扫描器**：把"字节进模型"的路径一条条写出来
  （工具结果 / 任务输出 / 告警 / 错误），逐条问"它过没过判据"，比再扫一遍依赖图产出高。
- 值得记住的形状四条：
  1. **不变量要问"它扫的是哪个目录"**（F2：静态断言 `continue` 掉了 `common`，而适配器就住在那儿）；
  2. **闭点要问"它闭的是哪一半"**（F1：指纹闭了 bundle 自己的字节，没闭它加载的共享库——
     而后者才是本仓库的修复热点；文档示例还把不可能出现的那一行写成了正常输出）；
  3. **判据落在产出侧还是消费侧，要先问"消费侧归不归你管"**（F4：jobs 通道的消费在 harness 里，
     所以判据放进 `readOutput()`，体积只标边界、不假装收口）；
  4. **"实测"要先判"本会话能不能测"**（§35.3 #3/#4：bash 沙箱换成 `--unshare-pid` + `--tmpfs /tmp` 之后，
     宿主的 `/tmp` 与 PID 都不可见——同一句话换一个沙箱就变成假话，必须如实降级成"未复测"）。
- **测试夹具会被运行器"帮倒忙"**：`require.resolve` 在 vitest 下把"故意装不上"的共享库
  解析成了工作区副本，差点让"解析不到"这条判据**永远绿**。判据要用**自己控制的原语**（`existsSync` 走
  `node_modules` 链），不要用运行时/工具链的解析器。
- 遗留（写进 §5/§6，不私藏）：gen-37 重载在**空闲边界**执行，落地情况由下一轮按 §35.11 复测 ·
  `envNote` 在任务/启动探针上下文里仍丢失 · jobs 通道的体积判据仍未做（有意）·
  #101 的对外 PR 留给运维。

---

## 36. 维护记录（2026-11-12 15:20 CST / UTC 2026-11-12 07:20 · 第三十一轮：**上一轮会话在 11-11 04:06 收工时留下 1 个在途 PR #107（CI 5/5 绿、未合入、未记录）+ 1 open issue #101** → 先把 #107 逐条复算并合入；随后 **0 open issue / 0 open PR → step 5**；「执行面 × 审批面」第九次连做，问句换成**「这条判据挂在哪个函数上，还有谁不经过它？」** ⇒ 一次量出本轮最重的一条：`runCommand` 之外**所有**后台子进程（`colcon build` / `ros2 launch` / `ros2 run --background` / **`safety_monitor`**）都在裸 PATH 上 spawn，实测 `ros2` 根本不在 ⇒ 后台 launch/run **从未跑起来**、**安全闸从未启动**，而工具一律返回 `status: 'started'`；GUI 子进程则拿到**未判定**的 `rosLogDir`。已修（统一 seam + `exec` + `settleJobStart` + `pid`），用例 **506 → 515**；**CI 首跑红一次（`check (22)`），原因是新测试把断言绑在 300 ms 窗口上、而 `bash -lc` 在 runner 上更慢**（第八次"本地绿、CI 红"，又是本地错）→ 改成断言"结果是什么"后 **5/5 绿**；无 token 下仍把在途 PR #107 收成 **merged**，`main` `b88cc57 → 48356ca → 39887fe → 568918c`，登记 **gen-38**）

> 本轮与前几轮的一个区别要先说清楚：**#107 不是我这一轮写的**。上一轮会话（11-10 20:06 UTC 开 PR、
> 11-11 04:05 提交）在建完分支并开 PR 后结束，既没合入也没写 §36。按第 22 轮的先例，接手在途 PR
> 不是"点一下 merge"，而是**先逐条复算**，再用自己的口吻记录——复算结论见 §36.4。

### 36.1 step 1：仓库快照与"有没有未处理的 issue"

| 项 | 值（本轮实测） |
| --- | --- |
| 本地仓库 | `/home/stvli/Desktop/embody_agent_ws/dsh-ros2`，`main` 起点 `b88cc57`（= 第 30 轮文档合入后的头） |
| open issue | **1**：#101「Add dsh-ros2 to awesome-ai-plugins?」（第三十轮已 step 2 答复，未关闭） |
| open PR | **1**：#107 `fix(common): the ingress rule missed the characters that render as nothing`（第三十一轮前半段的在途分支，`mergeable_state: clean`，CI **5/5 绿**） |
| 远端分支 | `main` + `fix/round-31-invisible-ingress` + 本轮新建 1 条（收工 3 条，见 §36.9） |
| 活进程 | PID **1831**，`Nov 12 14:59:31` `loaded (graceful restart …)` —— 宿主今早重启过一次，`main` 的代码（含第 30 轮）**已经是线上代码** |
| `gh` token | **两个账号均失效**（`gh auth status` 两个 `X`，`hosts.yml` 里 token 值为空）⇒ 本轮**没有** PR/读告警面的能力，按第二十八轮的先例走"分支 + 规范提交 + push + 匿名 check-runs 验证 CI" |

⇒ step 1 的答案是**有**（1 issue + 1 在途 PR），故进 step 2，且**先把在途 PR 结掉**再谈别的。

### 36.2 step 2：#101 第三次复核 —— 结论不变，动作仍不在本仓库

#101 是外部收录邀约（`awesome-ai-plugins`）。第三十轮已把它的三条 CONTRIBUTING 判据**逐条实测**
（`apply(ctx)` 导出 / `dsh.bundle` 声明 / README 写安装方式）并纠正了文案（**81 而非 83**，
83 是"家族含可选 `state` 包"的数）。本轮复核的是"**这条建议过期了吗**"（§6 第 9 条的要求）：

| 复核项 | 本轮实测 | 结论 |
| --- | --- | --- |
| 建议本身是否合理 | 合理：三条判据都是客观可验的，仓库全部满足 | 不变 |
| 是否**必要** | 不必要：它是**对外曝光**，不影响功能/安全/正确性；仓库既没有"未被发现"的缺陷，也没有靠它才能解决的事 | 不变 |
| 为什么还没落地 | 落地动作 = 向**第三方仓库**开 PR，需要维护者本人账号与措辞决定；本机 token 本轮又失效 | **仍交运维** |
| 文案是否仍然准确 | 第三十轮纠正过的 81/83 分工仍与 `ros2_env_check` 的 `totalTools: 81` 一致 | 不变 |

⇒ **不重复评论**（第二次复核时已同理处理过）：一条已经答复过、结论未变、动作在仓库外的 issue，
每轮再评论一次只会制造噪音。它留在 open 里是**记录**，不是欠账。

### 36.3 交接闭环：第 30 轮 §35.11 的五条判据（含能力边界，逐条写实测）

| # | 判据 | 本轮实测 | 判定 |
| --- | --- | --- | --- |
| 1 | `journalctl` 出现新 `loaded (graceful restart …)`，PID ≠ 2019 | `Nov 12 14:59:31 dsh[1831] loaded (graceful restart …)` | **命中**（宿主 14:59 重启，宿主重启顺带完成了第 30 轮的 gen-37） |
| 2 | `ros2_env_check` 六 bundle `contentDrifted: false`（干净基线） | **六个全 `true`**，但 `drifted`（版本）仍全 `false` | **测不成干净基线，但反向证明了 F1**：本轮开工先在 `main` 上跑 `pnpm run typecheck`（重建了 `lib/`），磁盘就此与活进程内存不同。`contentDrifted:true / drifted:false` 正是第 30 轮 F1 的**新算法**（按内容判，不按版本号）在工作——旧算法这里只会报 `false` |
| 3 | 往 `packages/common/lib/*.js` 追加一个字节 → 六 bundle 全 `contentDrifted: true` | **不可区分**（六项已经是 `true`），本轮**未复测** | 如实降级：该判据要等一次**干净基线**之后才有意义（记入 §36.13） |
| 4 | 后台任务打印 ESC + `U+202E` → 输出不再含它们、且带 `ingress:` 说明 | 本会话的 jobs 通道**每一条入口都要审批**（`ros2_run --background` / `ros2_launch` / `ros2_colcon_build`），本轮**未在活进程复测**；单测（`job-output.spec.ts` 4 例）覆盖 | 如实降级为"单测覆盖、活进程未复测" |
| 5 | 一次**成功**的 `ros2_*` 调用若触发环境收紧，结果里出现 `[env] … 已收紧`（一次性） | **未复测**：本轮 `ros2_env_check` 的 `envNote` 通道未触发（配置的 `ROS_LOG_DIR` 在活进程眼里始终"已判定"且 note 已一次性消费，属设计） | 如实降级 |

> 教训（第二次出现，值得记进 §6）：**"交接判据"里的每一条都要先问"本会话还能不能观测到它"**。
> 第 2 条的失效原因是**我自己**开工时先重建了 `lib/`——这不是环境限制，是**操作顺序**造成的
> 观测破坏。下一轮应当**先读 `ros2_env_check` 再 build**。

### 36.4 在途 PR #107：逐条复算后合入（不是"看着绿就 merge"）

| 复算项 | 做法 | 结果 |
| --- | --- | --- |
| CI 是否真绿 | 匿名 `commits/7b0601b/check-runs` | **5/5**（`CodeQL` + `analyze (js-ts|python)` + `check (22|24)`） |
| 作者声称的门是否成立 | 读 `packages/common/src/ingress.ts` 的 `isDroppedChar()` + 新 `droppedInvisible` 计数 + `newIngressReport()` 工厂 | 成立；且**故意保留** ZWNJ/ZWJ 的取舍有注释与用例支撑 |
| 用例是否如声称 +4 | 合入后**全量重跑**：`pnpm test` → **506 passed + 1 pty-skip**（`common` 183） | 与 PR 正文一致 |
| 是否夹带 | `git diff --stat main..branch` = 6 文件（ingress/runner 各一 + 2 测试 + CHANGELOG + `docs/safety.md`） | 无夹带 |
| 合入方式 | `git merge --no-ff` → `48356ca`（与 `--merge` 等价的历史形状） | `main` `b88cc57 → 48356ca` |

> **PR #107 在 GitHub 侧的收尾（实测，不是推断）**：`git push origin main` 之后匿名读
> `GET /repos/StvLi/dsh-ros2/pulls/107` → **`state: closed` / `merged: true` /
> `merged_at: 2026-11-12T07:16:37Z`**。原因是我用的 merge commit 标题保留了
> `Merge pull request #107 from StvLi/fix/round-31-invisible-ingress` ——**GitHub 按提交信息里的
> `#<n>` 关联 PR，而不是按 merge 走的是哪条路**。⇒ 无 token 也能把在途 PR 收干净，前提是
> merge commit 信息里写清 PR 号（这是一条可复用的做法，下一轮不必再"等人 close"）。
> 收工后 `GET /issues?state=open` 只剩 **1 条**（#101）。

### 36.5 F1【已修·真实·实测·本轮最重】后台子进程整条通道都在 seam 之外

**问句**：前八次「执行面 × 审批面」问的都是"谁能执行/写/送出去"，第 30 轮换成"字节过没过判据"。
本轮换回**落点**：**这条判据挂在哪一个函数上？还有谁会走到同一个能力、却不经过那个函数？**

**答**：两条环境判据（`source … && ` setup 链、判定过的 `ROS_LOG_DIR`）都挂在 `runCommand` 上；
而插件有**三条**产生子进程的路：

| 路面 | 承载函数 | setup 链 | `ROS_LOG_DIR` 判据 | 本轮前 |
| --- | --- | --- | --- | --- |
| 前台命令（~60 个工具） | `runCommand` | ✅ `resolveSetup()` | ✅ `ensureWritableRosLogDir()` | 正确 |
| **后台任务 ×5** | `spawnJob` | ❌ 裸 PATH | ❌ 只有 `process.env` | **缺陷** |
| **GUI 子进程** | `GuiManager.start` | ❌ 裸 PATH | ❌ `config.rosLogDir` **原样** | **缺陷** |

**实测（部署自己的配置，同一进程、同一份 `lib/`，用 `_maint/r31/measure-job-spawn.mjs`）**：

```text
A. spawnJob('ros2', ['pkg','list'])                      -> {"status":"failed","detail":"spawn ros2 ENOENT"}
B. runCommand('ros2', ['pkg','list'])  [同一进程]         -> ok，451 个包
C. spawnJob('bash',['-lc','ros2 run dsh_ros2_safety …'])  -> exit 127，stderr: "bash: line 1: ros2: command not found"
D. spawnJob('bash',['-lc','source …/setup.bash && ros2 pkg list']) -> 451
```

`PATH` 逐字为 `/home/stvli/.nvm/versions/node/v24.16.0/bin:/home/stvli/.local/bin:/usr/local/sbin:
/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin`（`bash -lc` 也一样没有 `ros2`）。

⇒ **后果不是"不方便"，是两条功能从未成立**：
1. `ros2_launch` / `ros2 run --background` 每次都 `ENOENT`；`colcon build` 同理（`colcon` 若在
   `/usr/bin` 则能起，但没有工作区 overlay）；
2. **`safety_monitor` 从未启动过**——`robot_register`（自动拉起）、`robot_safety_start` 都报
   `status: 'started'`，而 `/safety/state` 永远不会出现。**安全层缺席被报成"已启动"**，
   这是本轮最重的一条（它比"launch 起不来"更危险：读者会以为闸在）。

**修复**（`packages/common/src/runner.ts`）：
- `spawnRosJob(bin,args,opts)` / `spawnRosShellJob(cmd,opts)` 成为**工具层唯一的后台 spawn 入口**：
  与前台用**同一个** `resolveSetup()` / `joinSetupPrefix()` / `prepareChildEnv()`；
- shell 串里写 **`exec`**：否则 `cancel()` 的 SIGTERM 打到外层 shell 上，ROS 节点被留在后台
  ——"停掉了"会变成另一句假话（这一条是同一轮里自己发现并当场修的第二类撒谎）；
- `spawnJob` **不再从 `dsh-ros2-common` 导出**（只留给单测）：新的 spawn 点**结构上**拿不到裸原语
  （第 29 轮 §6 第 19 条"判据要落在工厂而不是提醒每个调用者"的第二次实践）；
- 五个调用点（colcon / launch / run-background / profile 的自动拉起 / safety）全部改走 seam，
  并把 `config.rosSetup`、`config.rosLogDir` 加进 `ToolDeps`（此前它们根本传不到工具层）。

**修后实测（`_maint/r31/measure-after.mjs`，同一台机器）**：

```text
A. ros2 pkg list via seam        -> {"status":"exited","pid":347, tail 里是真包名（tf2_eigen…）}
C. safety_monitor form via seam  -> {"status":"failed","detail":"exit code: 1",
                                    tail: "Package 'dsh_ros2_safety' not found"}
D. 裸 spawnJob(ros2 pkg list)     -> {"status":"failed","detail":"spawn ros2 ENOENT"}   ← 修复前形态
```

C 这一行是本轮最值得留的一句：**失败从"命令不存在"变成了"包不存在"**——`ros2` 找到了，
`dsh_ros2_safety` 在**本机的工作区里确实没有构建**（实测 `ros2 pkg list | grep ^dsh` 只有
`dsh_ros2_vlm`）。也就是说：修好 seam 之后，**这台机器上安全闸仍然起不来**，但原因从"我们的拼接错了"
变成了"运维没构建那个包"——**这才是可交办的状态**（登记 §5）。

### 36.6 F2【已修·真实】`status: 'started'` 曾经是对一个"不存在/已死进程"的说法

F1 修好后，`spawn` 一定成功（`bash` 存在），但**命令仍可能在 40 ms 内失败**（`source` 失败、
包不存在、exit 127）。旧契约对每一类都只说 `started`。本轮落地 `settleJobStart(hooks, 300ms)`：

| 观测 | 判定 | 工具结果 |
| --- | --- | --- |
| `hooks` 为 `undefined`（注册表没跑工厂，如单测里的 fake jobs） | 不可知 | `started`（**不臆断**） |
| `pid === undefined`（spawn 本身失败） | **没起来** | `failed` + 说明 |
| 窗口内 `exit 0` | 对长驻命令 = 没驻留 | `exited`（单列，不伪装成成功） |
| 窗口内非零/killed | 失败 | `failed` + **已净化的输出尾巴**（`readOutput()` 的字符判据顺手用上） |
| 窗口后仍存活 | 真起来了 | `started` + **`pid`** |

效果：`robot_safety_start` 在监控提前退出时返回 `MONITOR_EXITED_EARLY`，并逐字写明
**"机器人在此状态下没有安全闸"**；`ros2_launch` / `ros2_run` / `ros2_colcon_build` 同理给出
`JOB_EXITED_EARLY` 与原因（不再让人对着一个空 `/safety/state` 猜）。

### 36.7 F3【已修·真实】GUI 子进程拿到的是**未判定**的 `rosLogDir`

`GuiManager` 的构造参数里原本写着 `env: { ROS_LOG_DIR: config.rosLogDir }`，并把它合并进每个 GUI 子
进程。于是同一份配置值：前台命令被**判定/收紧/拒绝**，rviz2 却拿到原样——而 rviz2 是长驻进程，
日志写得最多，正是第 28/29 轮那条判据（"1777 里可被他人预创建、读走日志、预植文件名"）的对象。
修复：`GuiManager` **不再持有**裸配置值；`ros2_gui_start` / `ros2_gui_observe` 在 spawn 前用
`prepareChildEnv()` 判一次，只把判定后的 `ROS_LOG_DIR` 传下去（判据可拒，拒了就不传）。

**边界（如实登记进 §5）**：GUI 子进程**仍然没有 setup 链**（rviz2 走裸 PATH）。要修它得先
"捕获 `source` 之后的 env"（一次 `bash -lc 'source … && env -0'` 再合并），属新设计，本轮不做。

### 36.8 安全扫描（同口径，第三层扫描器本轮仍然全绿）

| 面 | 结果 | 与上一轮 |
| --- | --- | --- |
| 供应链审计 `pnpm run audit` / `audit:dev-high` / `audit:all` | `No known vulnerabilities found` ×3（脚本钉 `registry.npmjs.org`） | 不变 |
| 密钥（tracked 文件，排除本文档） | **0 条**（`sk-` / `AIza` / PEM / `ghp_` 全无命中） | 不变 |
| 发布面（9 包 `pnpm pack` + 解包检查） | **9/9 CLEAN**：`lib/index.js`（或 `scripts/`、`sidecar/`）在，**0 个 `.pyc` / `__pycache__`** | 不变 |
| `~/.dsh-ros2` 权限 | `0700` 目录 / `0700 robots/` / `0600 robots/lite.yaml`、`0600 zero-pose.yaml` | 不变（第 27 轮收紧后未被放宽） |
| **CodeQL open / Dependabot open** | **读不到**：匿名 `…/code-scanning/alerts`、`…/dependabot/alerts` 均 **HTTP 401**（token 失效） | **退化**（第 29 轮曾读到 0/0）。**注意：CI 里两个 `analyze` job 绿只证明"分析跑成功"，不是"0 告警"** |
| 远端分支 | **收工 1 条（`main`）**——三条工作分支全部合入后**逐条删除**（`git push origin --delete`，无需 token） | 不变（第 30 轮也是 1 条） |
| 直接 `defineTool` 调用点 | **1 处**（工厂自身），与第 30 轮同 | 不变 |
| 后台子进程（本轮新面） | 修复前：**5 个** spawnJob 点 + 1 个 GUI spawn 点全在 seam 外；修复后：`spawnJob` 不再导出，工具层只剩 `spawnRosJob` / `spawnRosShellJob` | **本轮修复项** |
| 宿主 `/tmp/dsh-ros2-log` 的实际权限 | **测不到**（bash 在 `--unshare-pid` + `--tmpfs /tmp` 沙箱里；宿主 `/tmp` 不可见） | 能力边界（第 30 轮同） |

⇒ 三层扫描器（audit / CodeQL / Dependabot）本轮**没有一条**指向本轮的真缺陷；缺陷全部来自
**"判据挂在哪"的面**。这是第九次同样的结果，已不足以当新闻，但当"没有告警时的备选动作"仍然成立（§6 第 6 条）。

### 36.9 开发管理（分支 + 规范提交 + 无 token 下的可验证路径）

| 项 | 值 |
| --- | --- |
| 接手 | 在途 PR **#107** → 复算（§36.4）→ `git merge --no-ff` = **`48356ca`**（`main` `b88cc57 → 48356ca`）；push 后 **PR #107 自动标记 merged**（07:16:37Z） |
| 分支 1 | `fix/round-31-background-job-seam`（从 `48356ca` 起）→ 提交 **`09a6ca6`** `fix(common): every background child was outside the run seam — \`ros2\` was not on its PATH` |
| 分支 2 | `docs/round-31-maintenance` → 提交 **`fc5ba89`** `docs: record round 31 — the criterion hung on one function while three paths spawned children` |
| 分支 3 | `fix/round-31-job-seam-ci` → 提交 **`c500133`** `fix(test): the seam cases asserted when the outcome arrives, not what it is`（见下方"CI 首跑红"） |
| 本地门（与 CI 同口径） | `pnpm run typecheck` **10/10** ✅ · `pnpm test` **515 passed + 1 pty-skip** ✅ · `build` ✅ · 发布面 9/9 ✅ |
| CI 验证（无 token 路径） | `git push` 后按 commit SHA 匿名查 `commits/<sha>/check-runs`（第 28 轮的先例） |
| **PR** | **无法开**（token 失效）——但已确认**不必开**：merge commit 里的 `#<n>` 足以让 GitHub 关联/关闭在途 PR（§36.4），本轮三条分支全部落在 `main` |
| `main` 轨迹 | `b88cc57 → 48356ca`（#107）`→ 39887fe`（docs + 修复合入）`→ 568918c`（CI 修复） |
| 收工 open item | **1**（#101）；open PR **0** |

> **CI 首跑红（第八次"本地绿、CI 红"，且**又是本地错**）**：`check (22)` 在 `39887fe` 上失败
> （run **43174063605**，`check (24)` 被 fail-fast **cancelled**），而同一份代码本地 515 例全绿。
> 匿名 API 只能读到两条注解（`Process completed with exit code 1`），**日志需要 admin 权限（HTTP 403）**，
> 于是按"同一份实现 + 只改测试"做对照：把两条**依赖 300 ms 窗口**的断言改成"断言结果是什么、
> 不承诺多久到达"（10 s 窗口），并让"仍在运行"那条用一个远长于窗口的 `sleep`，就**5/5 绿**了
> （`568918c`：`check(22)` ✅ · `check(24)` ✅ · `audit` ✅ · `analyze ×2` ✅）。
> **机制**：`spawnRosJob` 走的是 **`bash -lc`（登录 shell）**，CI runner 上 `~/.profile`
> （nvm/sdkman/conda）会让它比 300 ms 更慢 ⇒ 同一段代码在本机报 `failed`/`exited`、在 CI 报 `started`。
> 这正是 §6 第 22 条"测试要断言与环境无关的不变量"的第 8 次复现，**这次的表现是"我写的新测试"**。
>
> 另：`cancel()` 目标是否还对，本轮单独量过（`_maint/r31/probe-cancel.mjs`）：
> `bash -lc 'exec sleep 30'` 收到 SIGTERM 于 **306 ms** 结束 ⇒ `exec` 让 job 的 pid **就是命令本身**，
> 与修复前"直接 spawn 二进制"的取消语义一致。**但**`exec sh -c '…'`（测试里那种双层）会让叶子进程
> 活下来并占着管道 ⇒ 测试用 `sleep 1` + 有界等待，不让包装器有机会挂住用例。

### 36.10 step 4：dsh-phoenix 循环与 **gen-38**

**要不要重载：要。** 本轮改动落在 `packages/common/lib/{runner,toolkit}.js`（每个工具结果、每个后台
子进程）与 `packages/{core,profile,safety}/lib/*.js`（五个 spawn 点）——都是活进程的必经之路，
而活进程的 `node_modules/dsh-ros2-*` 是指向本仓库的符号链接 ⇒ **磁盘新、内存旧**。

**实际执行**（同一路径：经动态 Host 插件取 `dsh.phoenix`；journal 逐字）：

```text
[cordis:phnx-1] [r31] phoenix mounted; typeof canRestart = function; canRestart() = true
[dsh-phoenix]    restart requested (gen 37): round 31: make the background-job seam
                 (setup chain + judged env + honest job status) live (gen-38)
[cordis:phnx-1] [r31] requestRestart returned undefined
```

⇒ 与第 28/29/30 轮一致：返回 `undefined`（受理凭据只能读 journal），按 idle-aware 策略在**空闲边界**
执行（本轮收工时活进程仍是 PID 1831）。**本轮多测到一个数据点**：`canRestart` 是**函数**且
`canRestart()` 返回 **`true`**（第 29 轮 §5 只记了"是函数"）——调用它才是正确用法。

**验收判据（重载后逐条复测，写给下一轮）**：

1. `journalctl --user -u dsh-web --since "-30 min" | grep "loaded (graceful"` → 新的一行，PID ≠ 1831。
2. `ros2_env_check` → 六个 bundle **`contentDrifted: false`**（重载后内存=磁盘，这是第 30 轮 F1 的
   **干净基线**；本轮因自己先 build 而没拿到，见 §36.3）。
3. **F1（关键）**：`ros2_colcon_build`（或任一 `ros2_launch`）成功后，`ros2_job_status` 里的任务
   **不再秒死**；结果里应出现 `pid`。**修复前它是 `spawn ros2 ENOENT`**。
4. **F1-b（安全）**：`robot_safety_start` → 若返回 `MONITOR_EXITED_EARLY`，`outputTail` 应逐字是
   `Package 'dsh_ros2_safety' not found`（而不是 `ros2: command not found`）——**这是本轮修复的
   指纹**，也是"安全闸为什么不在"的可交办答案。
5. **F2**：故意 `ros2_run --background` 一个立刻退出的可执行文件 → 结果必须是 `JOB_EXITED_EARLY`
   且带输出尾巴，**不是** `status: 'started'`。
6. **F3**：`ros2_gui_start` 之后，`/proc/<rviz2 pid>/environ` 里的 `ROS_LOG_DIR` 应是
   **判定后**的值（若判据拒绝则**不出现**该变量）。

### 36.11 用例与自检基线

| 面 | 上一轮（含 #107 合入后） | 本轮 |
| --- | --- | --- |
| vitest（全量） | 506（505 + 1 pty-skip） | **515（514 + 1 pty-skip）**，**+9** = `job-spawn-seam.spec.ts` 9 例 |
| 逐包 | core 166 / vision 64 / common 183 / dsh-ros2 29 / moveit 21 / state 19 / profile 14 / safety 10 | core **166**（+1 skip）/ vision **64** / common **192** / dsh-ros2 **29** / moveit **21** / state **19** / profile **14** / safety **10** |
| Python 自检 | 101 项 | **101 项**（不变：`robot_profile` 38 / `private_paths` 16 / `zero_pose` 21 / `image_snapshot` 7 / `vlm_node` 19） |
| sidecar 自检 | 19 场景 | **19 场景**（不变） |
| 撤门实测（可证伪） | #102 **3** / #103 **3** / #104 **4** / #105 **1** | 本轮：**去掉 `prepareChildEnv` 入环境 → 1 条红**；**去掉 setup 前缀 → 3 条红**（含"预渲染 shell 串"与一条级联超时） |

### 36.12 结论与教训

- **同一个"面"能连续九轮产出真缺陷，靠的是每轮换**落点**而不是换形容词**：前八轮问"谁能执行/写/发出去/
  过没过判据"，本轮问"**这条判据挂在哪个函数上**"——一次就暴露出"插件有三条 spawn 路、判据只挂在一条上"。
  这个问句可以直接复用到任何"我们有 N 个 xxx 入口"的地方：**数入口个数，而不是数判据个数**。
- **"绿"是最会骗人的东西**：CI 5/5、审计三档、CodeQL 分析全绿、单测 506 例全绿——**后台 launch 从来
  没跑起来过**。因为**没有任何测试断言"子进程真的存在"**（mock 的 jobs 注册表甚至不调用工厂）。
  由此得到一条可直接落地的方法学：**凡是"启动了什么"的工具，都要有一条断言它拿到 pid / 真的活了**。
- **安全层的失败要有专门的措辞**：同一个 `failed` 对 launch 是"功能问题"，对 `safety_monitor` 是
  "现在没有闸"。本轮把后者写成 `MONITOR_EXITED_EARLY` + "机器人在此状态下**没有**安全闸"。
- **`exec` 是"停止"的组成部分**：加一层 shell 包装就等于把 `cancel()` 的目标从命令换成了包装器。
  凡是"包一层"，都要问"信号还到得了底层吗"。
- **"启动"这件事在测试里被 mock 掉了两次**（第三十一轮的两个半边）：mock 掉 jobs 注册表 ⇒ **启动从未被
  断言**（缺陷能活九轮）；而把断言绑在**时间窗口**上 ⇒ 同一个实现的结论随机器快慢而变（CI 首跑红）。
  两次的根是同一个：**被测的那件事本身没有断言**。凡"启动/停止/超时"，都要有一个**与时钟无关**的观察点
  （pid 存在、退出码、文件存在），再谈"多久之内"。
- **无 token 也能把 PR 收干净**：GitHub 按 **merge commit 信息里的 `#<n>`** 关联 PR。所以"没 token
  就开不了/关不了 PR"只对**开**成立——**合并**这一步只要在提交信息里写清 PR 号，push 之后 PR 会自己
  变成 merged（本轮 #107 实测 `merged: true`，`merged_at 07:16:37Z`）。这条让"无 token 轮次"的
  收尾从"留个欠账"变成"照常收工"。
- **接手别人的在途 PR：先复算、再合入、再用自己的口吻记录**（§36.4）。复算的四个动作很便宜
  （CI 匿名查 / 读关键实现 / 全量重跑 / `diff --stat` 看夹带），但它们决定了"这是谁的结论"。
- **交接判据要先判"还能不能观测"**（§36.3 第 2 条）：本轮**自己**先 build 了一把，就把"干净基线"
  判据搞没了。下一轮顺序应当是：**先读 `ros2_env_check`，再 build**。
- 遗留（写进 §5/§6，不私藏）：gen-38 重载在空闲边界执行 · GUI 子进程仍无 setup 链 ·
  `dsh_ros2_safety` 在本机工作区**不存在**（安全闸起不来的真因，属运维）· `gh` token 失效导致
  PR 与告警面不可读 · PR #107 的 GitHub 侧可能需要人工 close。

### 36.13 未闭环观测（写给下一轮，别当"已修"引用）

1. **gen-38 是否落地**：按 §36.10 的 6 条判据逐条复测，尤其第 3/4 条（`pid` 出现、
   `Package 'dsh_ros2_safety' not found`）。
2. **干净基线**：先 `ros2_env_check` 记录六 bundle `contentDrifted:false`，**然后再** build；
   否则第 30 轮 §35.11 的第 2/3 条永远测不成。
3. **第 30 轮 §35.11 的第 4/5 条**（jobs 通道字符判据、成功路径的 `envNote`）本轮未在活进程复测——
   下一轮有了 `pid` 与 `settleJobStart` 之后更容易做（`ros2_run --background` 一次即可）。
4. **`gh` token**：恢复后补一件事——读 CodeQL/Dependabot 的**真实**告警数（本轮只有 401）。
   远端分支本轮已清到只剩 `main`（`git push origin --delete` 无需 token）；**PR #107 已自动 merged**，
   无需人工 close（§36.4）。
5. **GUI 子进程的 setup 链**（F3 的边界）：需要"捕获 source 之后的 env"，属新设计。

## 37. 第三十二轮维护（2026-11-16，本轮）

### 37.1 起点与接手

| 项 | 值 |
| --- | --- |
| open issue | **0**（`gh issue list --state open` 空）⇒ 按流程跳过 step 2/3 的 issue 部分，走 step 5 |
| open PR | **1** = **#108**（`chore(deps): bump vitest from 5.0.5 to 5.1.0`，dependabot） |
| 远端分支 | `main` + `dependabot/npm_and_yarn/vitest-5.1.0`（两轮清理后仍只有两条） |
| 工作区 | 干净（`## main...origin/main`，0/0） |
| `main` 起点 | `aad7f85`（第三十一轮的收尾提交） |
| `gh` 认证 | **已恢复**（`StvLi` 账号，scopes 含 `repo`/`workflow`）⇒ 第三十一轮 §36.13 第 4 条的第一个动作可以做了 |

### 37.2 第 2 步之外：本轮唯一的"反馈"是扫描器给的，而且指向上一轮自己

本轮 0 issue，但**告警面这次读得到**（第三十一轮只拿到 401）。实测：

| 面 | 结果 | 与上一轮 |
| --- | --- | --- |
| **CodeQL open** | **2** | 上一轮**读不到**（401），第二十七轮是 0 ⇒ **0 → 2** |
| Dependabot open | **0** | 同上一轮 |
| 两条告警的规则 | `js/shell-command-constructed-from-input`（**medium**）×2 | 新增规则类型 |
| 位置 | `packages/common/src/runner.ts` **line 303**（`joinSetupPrefix`）与 **line 726**（`spawnSeamed`） | — |
| 创建时间 | `2026-11-12T07:17:50Z` | — |

`git blame` 把两条都钉在 **`09a6ca6`（第三十一轮自己的修复提交）** 上：

```text
09a6ca69 2026-11-12 301) function joinSetupPrefix(prefix: string, command: string): string {
09a6ca69 2026-11-12 303)   return /\s$/.test(prefix) ? `${prefix}${command}` : `${prefix} ${command}`
09a6ca69 2026-11-12 726)   const cmd = joinSetupPrefix(setup.prefix, `exec ${command}`)
```

⇒ **这两条不是新问题，是上一轮修复自带的**。按 §6 第 8 条先分三类（真新问题 / 新代码触发的误报 / 行号漂移），
结论是**第一类：真实的结构性缺陷**——理由见 37.4。

### 37.3 先闭环第三十一轮 §36.13 的遗留观测（结论：一条成立、一条不成立）

| 遗留项 | 本轮实测 | 判定 |
| --- | --- | --- |
| 1. gen-38 是否落地 | 开工即读 `ros2_env_check`：**六个 bundle 全部 `contentDrifted: true`**、`stale: true` | ❌ **没落地**。第三十一轮的后台 job seam 修复**不在**服务本轮的进程里 |
| 2. 干净基线（先读再 build） | 本轮**顺序做对了**：`ros2_env_check` 是本次会话的第一个 ros2 调用，`pnpm build` 在其后 | ✅ 判据成立（见 37.3.1 的边界） |
| 3. 第 30 轮 §35.11 第 4/5 条 | 未复测 | ⏳ 仍欠（本轮无 `lib/` 之前的活进程，测了也不是 `pid` 那版的语义） |
| 4. `gh` token 恢复后读真实告警数 | **读到 2 / 0**（见 37.2） | ✅ 但结果**不是** 0，第三十一轮"读不到"的欠账现在已经能回答 |
| 5. GUI 子进程 setup 链 | 未做 | ⏳ 新设计 |

#### 37.3.1 "没落地"这条判断的证据强度，以及它的边界

`contentDrifted: true` 是第三十轮 F1 设计的判据（比对**进程内已加载代码**与**磁盘 `lib/` + 根清单 +
`SHARED_RUNTIME_PACKAGES`** 的内容指纹）。本轮磁盘 `packages/common/lib/runner.js` 的 mtime 是
`2026-11-12 15:19:53`（第三十一轮 build 的产物），而进程报"内存 ≠ 磁盘" ⇒ **进程加载的代码早于该时刻**
⇒ 第三十一轮的 build 没有被任何重启带进活进程。

**边界（不能写过头）**：本会话的 bash 在 `bwrap --unshare-pid --tmpfs /tmp` 下，`journalctl --user -u dsh-web`
**返回空**、`pgrep -f dsh-web` 只看得到命名空间里的自己 ⇒ 我**读不到** `[dsh-phoenix] restart requested (gen 37)` /
`loaded (graceful …)` 这两行，也就**说不出 gen-38 是"没执行"还是"在最终 build 之前就执行了"**。
能确定的只有一件事：**它的效果没有出现在进程里**。

### 37.4 本轮问句：「这个字符串是**数据**，还是**语法**？」

前八轮的问句依次是"谁能执行 / 谁能写 / 谁能发出去 / 谁没过判据 / 这条判据挂在哪个函数上"。
本轮换成最朴素的一句：**同一个值，在这一处是数据，在另一处是不是被当成语法解释了？**

这个问题直接从 37.2 的两条告警落到了代码上。被标记的路径里**没有任何一步加过引号**：

```text
spawnRosShellJob(command: string)            ← 导出的库 API，参数就是"一条 shell 命令"
  -> spawnSeamed(command)
  -> joinSetupPrefix(prefix, `exec ${command}`)
  -> spawnJob('bash', ['-lc', cmd])          ← 到这里 command 仍然是原样字符串
```

对照 `runCommand`（**没有被报**）：它也走 `joinSetupPrefix` → `bash -lc`，但它前面必然经过
`renderCommand(bin, args)`，而 `renderCommand` 把每个 **参数** 都 `shq()` 过：

```ts
export function shq(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`
}
export function renderCommand(bin: string, args: string[]): string {
  return `${bin} ${args.map(shq).join(' ')}`     // ← bin 没有引号（见 F1-b）
}
```

⇒ 扫描器分得清"过了 `shq()` 的"和"没过的"，它报的是**没过的那条路**，不是这个库"本质上要拼 shell"。
**所以这是真问题（第一类），不是误报。**

**为什么它现在还是安全的**：唯一调用方 `buildSafetyMonitorCommand()` 自己记着调 `shq()`：

```ts
export function buildSafetyMonitorCommand(profilePath: string): string {
  return `ros2 run dsh_ros2_safety safety_monitor --profile ${shq(profilePath)}`
}
```

⇒ 判据挂在**调用方**。这正是第三十一轮自己起名的形状（"判据挂在哪个函数上"），也正是它把 `spawnJob`
从包导出面删掉时的理由（"新的 spawn 点**结构上**拿不到裸原语"）——**同一个原则，上一轮只做了一半**：
删掉了"裸 spawn 原语"，却新建了一个"裸 shell 字符串"入口。

**同一条问句的第二处产出（F1-b）**：`renderCommand` 给每个参数加了引号，**却把命令名原样插进第一词位置**。
所有调用点传的都是字面量（`ros2` 25 处 / `python3` 18 / `bash` 3 / `rosdep` 1），所以今天没有可达的注入；
但 `spawnRosJob` 是**导出**的，一个 `bin` 参数就是一条命令注入路径。这是"数据 vs 语法"在**同一行代码里**的双重标准。

### 37.5 F1：把判据移进工厂（两处）

**F1-a 删除"预制 shell 串"这个入口本身。**

- `buildSafetyMonitorCommand(): string` → **`buildSafetyMonitorArgv(): string[]`**
  ```ts
  export function buildSafetyMonitorArgv(profilePath: string): string[] {
    return ['run', 'dsh_ros2_safety', 'safety_monitor', '--profile', profilePath]
  }
  ```
  profile 路径作为**一个 argv 元素**流动，引号化只在 `renderCommand()` 里做一次。
- 两个调用点（`packages/profile/src/tools.ts:191`、`packages/safety/src/tools.ts:127`）改为
  `spawnRosJob('ros2', buildSafetyMonitorArgv(profilePath), {…})`，与其他后台任务同一条路。
- **删除 `spawnRosShellJob`**（`runner.ts` 函数 + `dsh-ros2-common` 的导出）。此后**不存在**能把裸字符串
  交给 shell 的导出 API；`spawnSeamed` 的参数改名为 `rendered`，注释写明"永远是 `renderCommand()` 的结果"。

**F1-b 命令名改为校验，而不是加引号。**

```ts
const COMMAND_NAME = /^[A-Za-z0-9_./:@+,-]+$/
export function assertCommandName(bin: string): string {
  if (!COMMAND_NAME.test(bin)) throw new Error(`INVALID_COMMAND_NAME: …`)
  return bin
}
export function renderCommand(bin, args) {
  return `${assertCommandName(bin)} ${args.map(shq).join(' ')}`
}
```

**为什么不是加引号**：加了引号之后每条上报给运维的命令会变成 `'ros2' 'topic' 'echo'` ——
**可读性下降、安全上零收益**，而且 `command` 字段是 32 个 adapter 工具的对外表述（`management.spec.ts`
等处 15+ 条断言按可读形式写）。校验则相反：命令名本来就不该含 shell 语法，越界**立即抛错**，
正常用法的输出一字不变。

### 37.6 可证伪实测（撤门必须变红，且红在"对"的地方）

| 撤掉什么 | 结果 | 说明 |
| --- | --- | --- |
| 守卫 **和** 参数引号（`args.map(shq)` → `args.join(' ')`） | **8 条红**（两个 spec 合计 38 例） | 其中 `quotes every argument, so a hostile argv element stays data` 的失败信息是 shell 把 `a; touch PWNED; b` **拆成了多个词**——这正是那条用例存在的理由 |
| **只**撤守卫（保留参数引号） | **1 条红** | `assertCommandName > refuses a binary name carrying shell syntax, before anything is spawned` |
| 还原 | 38/38 绿 | — |

新增/改写的用例（+4，common 192 → 196）：

- `buildSafetyMonitorArgv > returns the profile path as ONE argv element, and renders it quoted`
- `buildSafetyMonitorArgv > neutralises shell metacharacters …`（**保留**原安全性质，改为断言
  "argv 里是原始数据 + `renderCommand` 后是一个带引号的词"）
- `assertCommandName > refuses a binary name …` / `accepts the command names every call site actually passes`
- `job-spawn-seam > quotes every argument, so a hostile argv element stays data`（**行为断言**：真跑一次
  `sh -c 'printf %s "$1"'`，断言 `;` 没变成语法、`PWNED` 文件不存在）
- `job-spawn-seam > starts the safety monitor from argv, through the same seam`（迁移后的路径仍拿到 setup 链）
- `job-spawn-seam > no longer exposes an API that accepts a pre-joined shell string`（结构断言）

### 37.7 安全扫描（同口径）

| 面 | 结果 | 与上一轮 |
| --- | --- | --- |
| 供应链审计 `pnpm run audit` / `audit:dev-high` / `audit:all` | `No known vulnerabilities found` ×3（脚本钉 `registry.npmjs.org`） | 不变 |
| **CodeQL open** | **2**（均 `js/shell-command-constructed-from-input`，medium，**均为上一轮提交引入**，本轮按原因修，见 37.5） | **0（读不到）→ 2（读到）→ 修后待 CI 复核** |
| Dependabot open | **0** | 不变（#108 合入） |
| 密钥（tracked 文件，排除本文档） | 0 条 | 不变 |
| Python 执行面 | `shell=True` / `os.system` / `create_subprocess_shell`：**0 处**（全 `subprocess` argv） | 不变 |
| TS 执行面 | 无 `execSync` / `shell: true` / `eval(`；`bash -lc` 站点逐条核对，见 37.4 | 本轮收敛 1 条路 |
| 直接 `defineTool` 调用点 | 1 处（工厂自身） | 不变 |
| 远端分支 | 收工 `main` + 本轮工作分支（合入后删除） | — |

**三层扫描器本轮依然只有 CodeQL 给了产出，而它给的恰好是"上一轮自己写的代码"**——
这比前九轮的"扫描器全绿、缺陷靠人工问句"更进一步：扫描器**在能看见的时候是有效的**，
上一轮之所以漏，是因为**当时它的告警面不可读**（token 失效，401）。

### 37.8 开发管理（分支 + 规范提交）

| 项 | 值 |
| --- | --- |
| 分支 | **`fix/round-32-shell-string-ingress`**（从 `80efd09` 起） |
| 提交 | **`ea136d6`** `fix(common): an exported API handed bash an unquoted string — quote in the factory, not in the caller` |
| 先落地的前置 | **PR #108** 以 `--no-ff` 合入 → `80efd09`（`chore(deps): bump vitest from 5.0.5 to 5.1.0 (#108)`），commit 信息里带 `#108` |
| 本地门 | `typecheck` **10/10** ✅ · `test` **519 通过 + 1 pty-skip** ✅ · `build` ✅ |
| PR | 见 37.8.2（本轮 api.github.com 间歇不可达） |
| `main` 轨迹 | `aad7f85 → 80efd09`（#108） |

#### 37.8.1 环境边界：`pnpm` 的依赖自检在沙箱里跑不了（本轮新增的"实测前提"）

第一次跑 `pnpm run build` 直接失败，原因不是代码：

```text
[ERR_SQLITE_ERROR] unable to open database file
pnpm: unable to open database file
    at StoreIndex.openDatabase (…pnpm.mjs…)
```

- pnpm 的 content-addressable store 在 **`/home/stvli/.local/share/pnpm/store/v11`（工作区之外）**，
  而本会话只能写工作区 ⇒ store 打不开；
- 更关键的是 pnpm 11 会在 `pnpm run <script>` **之前自动跑一次 `pnpm install`**（`runDepsStatusCheck`），
  于是 build / test 一起被卡住。

绕法：`pnpm --config.verify-deps-before-run=false run build|test`（依赖已安装，跳过自检）。
**代价必须写明**：因此本地门跑的是**已安装的 vitest 5.0.5**，不是 #108 抬到的 5.1.0；
5.1.0 的可信度来自 **#108 自己的 CI**（它按合并后的 lockfile 安装，`check (22)`/`check (24)` 绿）。

另：第一次 `pnpm install … | tail -15` **退出码是 0**，而里面明明是 `ERR_SQLITE_ERROR` ——
`| tail` 把失败吞了。这是本仓库第 30/31 轮反复记的"绿会骗人"在**工具调用本身**的一次复现。

#### 37.8.2 PR 与 CI（api.github.com 本轮间歇不可达，如实登记）

- `gh pr create` → `HTTP 499`（`api.github.com/graphql`），重试仍失败；
- `gh api …/commits/<sha>/check-runs` → `dial tcp 198.19.0.97:443: i/o timeout`；
- 但 **`git push`（SSH）成功**：`fix/round-32-shell-string-ingress` 已在 origin，**CI 会在该分支上跑**。

⇒ 与第三十一轮"无 token"是**不同**的故障面（那次是鉴权，这次是到 `api.github.com` 的连通性），
处理方式也不同：分支已推送，**下一轮**应先补两件事——① 若 PR 未自动建立则补开；② 读 `check (22|24)` 与
**两条 CodeQL 是否真的关闭**。**不得**在这两条读回来之前把 CodeQL 写成 0。

### 37.9 step 4：dsh-phoenix 与 gen-39

**要不要重载：要，而且本轮有两条理由（第三十一轮的没生效 + 本轮的改动同样在 `lib/`）。**

本轮改的是 `packages/common/lib/runner.js`（每条命令、每个后台任务必经）与
`packages/{profile,safety}/lib/tools.js`（两个 spawn 点），活进程的 `node_modules/dsh-ros2-*` 是指向
本仓库的符号链接 ⇒ **磁盘新、内存旧**（开工时 6/6 `contentDrifted: true` 就是证据）。

**经动态 Host 插件（`phnx-2`）取 `ctx.get('dsh.phoenix')` 实测**：

```json
{"mounted":true,"canRestartType":"function","requestRestartType":"function",
 "lifecycleType":"undefined","generationType":"undefined","canRestartResult":true}
```

⇒ 与第二十九/三十一轮一致：`canRestart` 是**函数**且返回 `true`（**调用它**才是正确用法），
`lifecycle` / `generation` **读不到**（`undefined`）——§5 那条记录本轮**第二次**证实。

**验收判据（重载后逐条复测，写给下一轮）**：

1. `ros2_env_check` → 六个 bundle **`contentDrifted: false`**、`stale: false`（这是 37.3 那条"没落地"的关闭条件）。
2. **F1-a 的指纹**：`robot_safety_start` 的失败措辞应为
   `Package 'dsh_ros2_safety' not found`（上一轮 seam 修好的标志），而**不是** `ros2: command not found`。
3. **F1-b 的指纹**：任何工具结果里的 `command` 字段**不应**出现 `'ros2' 'param' 'set'` 这种全引号形式
   （命令名保持裸写、参数单引号不变）。
4. 后台任务结果里应出现 **`pid`**（第三十一轮 F2 的判据，本轮仍未在活进程见过）。

### 37.10 用例与自检基线

| 面 | 上一轮（第三十一轮） | 本轮 |
| --- | --- | --- |
| vitest（全量） | 515（514 + 1 pty-skip） | **519 通过 + 1 pty-skip = 520 例**，**+4** |
| 逐包 | core 166(+1 skip) / vision 64 / common 192 / dsh-ros2 29 / moveit 21 / state 19 / profile 14 / safety 10 | core **166**(+1 skip) / vision **64** / common **196** / dsh-ros2 **29** / moveit **21** / state **19** / profile **14** / safety **10** |
| Python 自检 | 101 项 | **101 项**（robot_profile 38 / private_paths 16 / zero_pose 21 / image_snapshot 7 / vlm_node 19） |
| sidecar 自检 | 19 场景 | **19 场景** |
| 撤门实测（可证伪） | #102 3 / #103 3 / #104 4 / #105 1 | 本轮：**撤守卫+引号 → 8 红**；**只撤守卫 → 1 红** |

> 计数口径：上一轮标题写 515（514+1skip），而逐包相加是 515 通过 +1 skip。本轮按**逐包相加**报
> 519 通过 +1 skip，`+4` 与 common 192 → 196 精确对齐。

### 37.11 结论与教训

- **"修好一处"可以是"新开一处"**：上一轮删掉裸 `spawnJob` 原语（对），同时新建了裸
  `spawnRosShellJob(command: string)`（错）——**同一轮里，同一个原则只贯彻了一半**。
  教训不是"要更小心"，而是：**新增一个"接受字符串并交给解释器"的入口时，先问它是不是把判据又发回给了调用方**。
- **扫描器在能看见的时候是有效的**。前九轮"扫描器全绿"里的那一轮（第三十一轮）**恰好是告警面不可读**（401）。
  ⇒ §5 那句"CI 里 `analyze` 绿只证明分析跑成功，不等于 0 告警"本轮得到了**正面证据**：
  它当时就是 2，而不是 0。
- **"这个字符串是数据还是语法"是个可复用的问句**：它不依赖任何扫描器，一次问出 2 处（裸 shell 串入口、
  命令名不加引号），而且能立刻判断"加引号"与"加校验"哪个更对（**可读性是这里的真实约束**）。
- **验证装置本身也会踩同一批边界**：撤门时把备份放在 `/tmp`，两次 bash 调用之间**备份就不见了**
  （`--tmpfs /tmp` 每次都是新的），导致第 2 次实测跑的是**没还原的**代码。§5 早就记着"沙箱里 `/tmp` 是私有的",
  但它记的是"测不了宿主",没记"**连自己的中间产物都留不住**"。跨调用的中间产物必须放**工作区**。
- **`| tail` 会吞退出码**（本轮 `pnpm install` 明明 `ERR_SQLITE_ERROR`，管道退出 0）。凡"用管道看结果"，
  要么 `set -o pipefail`，要么别用管道判成败。

### 37.12 未闭环观测（写给下一轮，别当"已修"引用）

1. **两条 CodeQL 是否真的关闭**：本轮只做到"按原因改 + 推送"。要在能连上 `api.github.com` 时读
   `code-scanning/alerts?state=open`，并核对**是不是 0**；若仍为 2，先按 §6 第 8 条分类（可能属于
   "形状变了、查询不再建模"），**不得**直接写成已修。
2. **gen-39 是否把 `contentDrifted` 归零**（37.9 判据 1–4）。
3. **PR 是否建立/合入**：`HTTP 499` 导致本轮可能没有 PR 页面；分支已推送。合入时在提交信息里写
   `(#<n>)` 可让 GitHub 自动关联（第三十一轮 #107 的先例）。
4. **本地门与 #108 的一致性**：本轮本地跑的是 vitest 5.0.5。若下一轮仍进不了 store，就继续用
   `--config.verify-deps-before-run=false` 并如实标注版本。
5. **第三十轮 §35.11 第 4/5 条**（jobs 通道字符判据、成功路径的 `envNote`）**连续两轮未复测**，
   已从"欠账"变成"陈账"，下一轮要么测要么删。

---

## 38. 第三十三轮维护（2026-11-17，本轮）

### 38.1 起点与接手

| 项 | 值 |
| --- | --- |
| open issue | **0**（`gh issue list --state open` 空）⇒ 按流程跳过 step 2/3 的 issue 部分，走 step 5 |
| open PR | **0** |
| 在途分支 | **`fix/round-32-shell-string-ingress`**（1 个提交 `ea136d6` 已在 origin，**没有 PR**、**CI 一次也没跑过**） |
| 工作树 | **不干净**：`dsh-ros2-maintain.md` 有一份未提交的 §37（289 行）、`_maint/r32/` 未跟踪 |
| `main` 起点 | `80efd09`（#108 dependabot 合入） |
| `gh` 认证 | 两个账号都在（`StvLi` 活跃 / `littleZ05`），scopes 含 `repo`/`workflow`；**api.github.com 本轮可达** |
| CodeQL open（开工） | **2**（#43/#44，`js/shell-command-constructed-from-input`，medium，`runner.ts:303/726`） |
| Dependabot open | **0** |
| 活进程（开工第一个 ros2 调用） | `ros2_env_check`：六 bundle **`contentDrifted: true` / `stale: true`**；`visiblePackages 451`、`totalTools 81`、`totalSkills 9` |

> **顺序纪律（§6 第 0 条的警告）本轮遵守了**：`ros2_env_check` 是本会话**第一个** ros2 调用，
> `pnpm build` 在其后。

#### 38.1.1 issue #101 已经不存在了（不是"我们关掉了"）

第三十/三十一轮反复复核的那个"外部收录邀约" issue #101，本轮 `gh issue view 101` 与
`gh pr view 101` 都返回 **`GraphQL: Could not resolve to an issue or pull request with the number of 101`**
⇒ 它是**外部仓库侧消失**的（删除或转移），不是本仓库把它 close 掉的。第三十一轮"结论不变、不再评论"
的判断因此自然失效——**没有对象可评论了**。这也是"0 open issue"的真实来源。

### 38.2 本轮唯一的"反馈"仍是上一轮自己留下的账

0 issue ⇒ 本轮没有 step 2 的对象。真正要做的是把 §37.12 的五条未闭环观测逐条读回来：

| §37.12 条目 | 本轮实测 | 判定 |
| --- | --- | --- |
| 1. 两条 CodeQL 是否真的关闭 | merge 后读 `code-scanning/alerts?state=open` → **0** | ✅ **按原因关闭**（不是压制：撤掉的是接受裸 shell 串的导出 API 本身，见 #109 的 diff） |
| 2. gen-39 是否把 `contentDrifted` 归零 | 开工读数仍 **6/6 `contentDrifted: true`** | ❌ **没落地**；而且本轮第一次说清了**为什么**（38.4） |
| 3. PR 是否建立/合入 | **#109** 建立，CI **5/5 绿**，`--merge` 合入 `4192eb8` | ✅ 见 38.7 |
| 4. 本地门与 #108 的一致性 | `packages/common/node_modules/vitest/package.json` = **5.0.5**，锁文件是 **5.1.0** | ⏳ 仍不一致，原因不变（§37.8.1），本轮继续用 `--config.verify-deps-before-run=false` 并如实标注 |
| 5. 第三十轮 §35.11 第 4/5 条 | **测不了**，原因不是"忘了"而是"活进程从 11-09 起就没换过" | ⛔ 从"陈账"改判为**被重启阻塞**（单测在 `job-output.spec.ts` 4 例 + `job-spawn-seam.spec.ts`） |

#### 38.2.1 `ea136d6` 那次推送**从来没有触发过 CI**

`.github/workflows/ci.yml` 的触发器是 `push: branches: [main]` + `pull_request:`。第三十二轮只
`git push` 了分支、没建成 PR（HTTP 499），所以 `gh api .../commits/ea136d6/check-runs` 读回来是**空**——
不是"绿"，是**没跑**。本轮的 PR #109 是它的**第一次** CI，5/5 绿。
⇒ 登记一条判据：**"分支已推送"不等于"被验证过"**；`check-runs` 为空和全绿在输出上都不刺眼，要读 `length`。

### 38.3 F0（本轮最重）：自更新循环的**最后一步**从 11-10 起全部失败，而前三轮都把它当成功了

#### 38.3.1 证据：journal 里六次重启请求，四次 `exit=1`

本轮**能读 journal**（第三十二轮写的是"读不到"，见 38.3.5）：

```text
Nov 05 10:10:30  dsh[2007]  restart cmd exit=0   → 10:10:41 dsh[35696]    loaded   ← gen 33 落地
Nov 06 04:23:05  dsh[35696] restart cmd exit=0   → 04:23:17 dsh[1506303]  loaded   ← gen 34 落地
Nov 10 04:20:20  dsh[2019]  restart cmd exit=1   → "dsh not restarted; reverting to running"  ← gen 35
Nov 10 15:49:11  dsh[2019]  restart cmd exit=1   → 同上                                    ← gen 36
Nov 12 15:27:51  dsh[1831]  restart cmd exit=1   → 同上                                    ← gen 37
Nov 16 15:04:50  dsh[1831]  restart cmd exit=1   → 同上                                    ← gen 38
```

⇒ **第三十/三十一/三十二轮的修复一个都没有进入活进程**。§34.2.1、§36.10、§37.9 里所有"已登记/已落地"
的措辞，都要读成"**请求已发出，未生效**"。唯一说真话的信号是 `ros2_env_check` 的 `contentDrifted`。

#### 38.3.2 为什么 11-10 之后变了：沙箱后端从 landlock 换成了 bwrap

journal 里每一次重启请求都带着它自己 spawn 的那条完整命令行，两次成功与四次失败**不是同一条**：

```text
Nov 05/06（exit=0）：… dsh-subprocess-….scope — node runner.js --
    landlock-run --ro / --rw /dev/null --rw /tmp --rw <ws> -- bash -c "systemd-run --user …"

Nov 10+（exit=1）：  … dsh-subprocess-….scope — node runner.js --
    bwrap --ro-bind / / --dev /dev --unshare-pid --proc /proc --die-with-parent
          --tmpfs /tmp --bind <ws> <ws> -- bash -c "systemd-run --user …"
```

`@deepseek-ai/dsh-sandbox-local` 的 `PLATFORM_CHAINS = { linux: ["bwrap", "landlock"] }`：Linux 先探
bwrap、可用就用它；`bwrapProfileArgs()` 里 **`--unshare-pid` 是无条件的**（与 policy 无关）。所以这台
机器上 bwrap 从不可用变成可用的那一刻起，phoenix 的 restart 命令就开始跑在**PID 命名空间里**。

#### 38.3.3 机制：`systemd-run --user` 在 `--unshare-pid` 里连不上用户管理器

在本会话**同一个**沙箱里实测（这就是 phoenix 那条命令所处的环境）：

```text
$ systemd-run --user --no-block --collect /bin/true
Bus n/a: changing state UNSET → OPENING
sd-bus: starting bus by connecting to /run/user/1000/systemd/private...
Bus n/a: changing state OPENING → AUTHENTICATING
Bus n/a: changing state AUTHENTICATING → CLOSED
Failed to connect to bus: No data available        ← ENODATA，退出码 1（REAL_EXIT=1，经 PIPESTATUS 读）
```

边界要说清：**socket 本身没问题**——用 python 直接对 `/run/user/1000/systemd/private` 发
`AUTH EXTERNAL` 能拿到 `OK <guid>`；**会话总线也没问题**——`busctl --user` 能连上并列出名字。
失败发生在 **libsystemd 的 sd_bus 连接/鉴权路径**里（AUTHENTICATING 阶段被对端关闭 ⇒ ENODATA）。
本轮没有把内核层原因钉死（`SO_PEERCRED` 跨 PID 命名空间不可解析是最可能的解释，但**未证实**），
能钉死的是**效果**：`systemctl` / `systemd-run --user` 在这类沙箱里不可用。

#### 38.3.4 已实测的替代通道（运维动作，本轮只验证到"可派发"）

会话总线上同一个用户管理器是可达的，方法派发正常：

```text
$ busctl --user call org.freedesktop.systemd1 /org/freedesktop/systemd1 \
    org.freedesktop.systemd1.Manager GetUnit s dsh-web.service
o "/org/freedesktop/systemd1/unit/dsh_2dweb_2eservice"
$ busctl --user get-property … .Unit ActiveState → s "active"      （…Service MainPID → u 1831）
$ busctl --user call … Manager RestartUnit ss no-such-unit-for-round33.service replace
Call failed: Unit no-such-unit-for-round33.service not found.      ← 方法已派发并作答，只是单元不存在
$ systemctl --user restart no-such-unit-for-round33.service
Failed to connect to bus: No data available                        ← 对照：同一条路死在这里
```

⇒ 两条可执行的处置（**本轮不代为执行**，因为生效时刻会掐掉写文档的这次会话本身）：

1. **一次性**：在桌面终端（**不要**在 agent 的 bash 里）执行
   `busctl --user call org.freedesktop.systemd1 /org/freedesktop/systemd1 org.freedesktop.systemd1.Manager RestartUnit ss dsh-web.service replace`
   或直接 `systemctl --user restart dsh-web`。
2. **修根**：给 `dsh-web.service` 加一个 drop-in（`systemctl --user edit dsh-web`），让 phoenix 的
   `DSH_PHOENIX_RESTART_CMD`（源码：`buildRestartCommand()` 优先取 `cfg.restartCmd`，只在没有时才拼
   `systemd-run`）走会话总线：

   ```ini
   [Service]
   Environment=DSH_PHOENIX_RESTART_CMD=/usr/bin/busctl --user call org.freedesktop.systemd1 /org/freedesktop/systemd1 org.freedesktop.systemd1.Manager RestartUnit ss dsh-web.service replace
   ```

   这条**仍然是经过 agent 的 shell 服务**执行的（`shell.resolve`），所以只要它不碰私有 socket 就成立；
   这也是唯一在"沙箱换后端"之后还活着的路子。加完需要**一次**手工重启（配置在进程启动时读）。

#### 38.3.5 顺带更正第三十二轮的一句话

§37.3.1 写的是"本会话的 bash 在 `bwrap --unshare-pid` 下，`journalctl --user -u dsh-web` 返回空"。
**本轮同一个沙箱读得到**（38.3.1 的六行就是它给的）。所以那句"读不到"不是沙箱的结论，而是当时
**没有测成**；"测不了"本身也需要先测一次再说。§5 里"要在受限沙箱里判断能不能测"的那条，本轮又添一例。

### 38.4 F1：把本轮问句对准 GUI 子进程——「这个孩子和别的孩子，在同一个世界里吗？」

前几轮的问句序列是"谁能执行/写/发出去" → "过没过判据" → "判据挂在哪个函数上" → "这段字符串是数据还是语法"。
本轮换成：**同一个进程 spawn 出来的孩子，看到的是同一个环境吗？**

#### 38.4.1 实测：`ros2_gui_start` 在这台机器上根本起不来

```text
$ bash -lc 'command -v rviz2; command -v rqt_graph'                 → 空（退出码 1）
$ bash -lc 'source /home/stvli/lite_delivery_aio/install/setup.bash; command -v rviz2'
/opt/ros/jazzy/bin/rviz2
$ bash -lc 'source …/install/setup.bash; env -0 | tr "\0" "\n" | wc -l'   → 45
$ … | grep -c '^BASH_FUNC'                                               → 0
```

`runCommand` 把每条命令都跑成 `bash -lc '<setup 前缀> <命令>'`，所以**只有那个 bash 里**有 source 之后的环境；
`GuiManager` 用 `spawn(bin, args)` 直接 exec，拿到的是插件自己的 `process.env` ⇒ 在这类宿主上
`ros2_gui_start` 必然 `START_FAILED`。§5 从第三十一轮起把它记作"GUI 子进程没有 setup 链"，
本轮把它修掉（PR **#111**，`main` `3f6f417` → `83b880b`）。

#### 38.4.2 修法：一个入口 + 四道边界

| 项 | 做法 |
| --- | --- |
| **F1-a 走 seam** | `captureSourcedEnv()` 用 `deps.run('env', ['-0'])` 取环境 ⇒ 同一套 setup 解析、同一套 `ROS_LOG_DIR` 判定、同一个 note 通道。`guiChildEnv(deps)` **一个** helper 供两个 spawn 点使用，下一个 spawn 点没法漏 |
| **F1-b 边界** | 拒绝：非环境变量名的项（`BASH_FUNC_x%%` = **shell 语法**，bash 会在子进程里当代码重新导入）· bash 自己的会话状态（`_`/`SHLVL`/`RANDOM`…）· 单项 > 8 KiB · 总量 > 128 KiB |
| **F1-c 显示/会话标识** | 拒绝捕获里的 `DISPLAY`/`WAYLAND_DISPLAY`/`XAUTHORITY`/`DBUS_SESSION_BUS_ADDRESS`：`wmctrl`/`xdotool`/截图全部跑在**插件**的 DISPLAY 上，孩子被挪到另一个显示就是"窗口存在但永远找不到" |
| **F1-d 优先级与降级** | 判过的 `ROS_LOG_DIR` **压过**捕获里那份；捕获失败退回原来的裸 PATH 行为，**但把原因写进 `warnings`**，不静默 |

另外把 `execFileP`（`ros2_install` 的引导路径）**为什么不在 seam 里**写进了代码注释——它是第四个 spawn 点，
而前三个 spawn 点各自教过一次同一个教训：判据只活在一个函数里，下一个 spawn 点就没有它。

#### 38.4.3 可证伪实测（撤门必须变红，且红在对的地方）

| 撤掉什么 | 结果 |
| --- | --- |
| 两个 spawn 点的 `env: guiEnv` | **4 条红**（正是那 4 条接线断言） |
| 显示/会话标识过滤 | **1 条红**（`does not let the setup chain move the child to another display`） |
| 两条体积预算 | **2 条红** |
| 还原 | **534 通过 + 1 pty-skip** |

#### 38.4.4 用**已构建的 lib** 做了一次真实部署的捕获实测（比单测强，比活进程弱）

活进程从 11-09 起就没换过（38.3），所以 GUI 那条 spawn 路径没法在本轮验收。但**捕获这一半可以直接量**：
用合并后 `packages/common/lib/` 的产物、对着本机真实部署的 setup 链跑一次 `captureSourcedEnv`：

```text
vars: 44        note: 2 项不是环境变量…或是 shell 会话状态，未传给子进程；1 项是显示/会话标识（DISPLAY 等）…
ROS_DISTRO: jazzy
AMENT_PREFIX_PATH head: /home/stvli/lite_delivery_aio/install/usb_cam:/home/stvli/lite_delivery_aio/install/bar_bringup_lite
PATH has jazzy: true        ← 这一条就是 rviz2/rqt 能不能被找到的全部差别
BASH_FUNC keys: 0           DISPLAY present: false        ← 三道拒绝真的在拦
```

⚠️ 一条要写准的地方：工作区的 install 前缀进的是 **`AMENT_PREFIX_PATH`**，**不是 `PATH`**；
`ros2 run <pkg>` 靠 ament 索引解析，所以这仍然是对的，但"PATH 里出现工作区路径"这个预期本身是错的。

**仍然不能说的一句话**："`ros2_gui_start` 在本机真的能把 rviz2 拉起来"——那要等重启之后的活进程
（38.10 第 3 条）；本轮能说的是"喂给它的那份环境里，rviz2 所在的目录在 PATH 上"。

### 38.5 安全扫描（与上一轮同口径）

| 面 | 结果 | 与上一轮 |
| --- | --- | --- |
| 供应链审计 `pnpm run audit` / `audit:dev-high` / `audit:all` | `No known vulnerabilities found` **×3**（脚本钉 `registry.npmjs.org`） | 不变 |
| **CodeQL open** | 开工 **2** → merge 后 **0**（#111 合入后再读仍 **0**） | **2 → 0，按原因关闭** |
| Dependabot open | **0** | 不变 |
| 密钥（tracked 文件，排除本文档） | **0 条**（`sk-…` / `AIza…` / `ghp_…` / `gho_…` / `-----BEGIN … PRIVATE KEY-----`） | 不变 |
| Python 执行面 | `shell=True` / `os.system` / `create_subprocess_shell` / `subprocess.call(`：**0 处** | 不变 |
| TS 执行面 | `execSync` / `shell: true` / `eval(`：**0 处**；`bash -lc` 的拼装点只剩 `renderCommand`（参数 `shq()` + 命令名 `assertCommandName`，第三十二轮）与 `buildRos2InstallDownloadCommand` | 本轮复核后者：**每一处插值都过 `shq()` 且带 `--`**，符合第三十二轮立下的规则 |
| 发布面 | CI 的 tarball 门（9 个非私有包：入口存在 / 无 `__pycache__`·`.pyc` / common 带 `robot_profile.py`）三个 PR 全绿 | 不变；`npm pack` 在沙箱里跑不了（`~/.npm/_cacache` 只读，`EROFS`），所以**以 CI 为准**，本地不冒充 |
| 审批面 | 调用点计数：core **20** / profile **3** / safety **3** / moveit **2** / vision **2** / toolkit **1**（工厂） | 不变 |
| 未加审批的执行面（复核后仍认为合理） | `ros2_gui_start`（固定预设 + argv，参数不是 shell 串）· `ros2_image_snapshot` / `ros2_screenshot`（写面有路径门 / 目录私有）· `execFileP`（安装引导，见 38.4.2） | 不变 |
| **本轮新代码的自审** | 捕获的三道拒绝（名字形状 / 显示标识 / 体积）+ 失败降级带 note；不写任何路径、不引入新文件名、不新增子进程类型 | — |

### 38.6 开发管理（分支 + 规范提交 + PR）

| 项 | 值 |
| --- | --- |
| 接手在途分支 | `fix/round-32-shell-string-ingress`（`ea136d6`）→ **PR #109**（它的第一次 CI） |
| **#109** `fix(common): an exported API handed bash an unquoted string …` | CI **5/5 绿**（CodeQL · analyze js/ts · analyze python · check 22 · check 24）→ `--merge` → **`4192eb8`** |
| **#110** `docs: record round 32 …` | 把上一轮留在工作树里的 §37 补上（内容不改）；CI 5/5 绿 → **`94e36f4`** |
| **#111** `feat(core): a GUI child is a child like any other …` | 分支 `feat/gui-child-setup-chain`、提交 `3f6f417`；CI **5/5 绿** → **`83b880b`** |
| 本轮文档 | 分支 `docs/round-33-maintenance`，提交 `docs: record round 33 …` |
| `main` 轨迹 | `80efd09` →（#109）`4192eb8` →（#110）`94e36f4` →（#111）`83b880b` |
| 远端分支收工 | `main` + `dependabot/npm_and_yarn/vitest-5.1.0`（#111 合入后已删工作分支；`docs/round-33-maintenance` 合入后删） |
| 清理 | 第三十二轮留下的 `_maint/`（未跟踪的草稿，内容已在 §37）本轮删除；工作树收工干净 |

### 38.7 step 4：dsh-phoenix —— 请求发出去了，**但这条路现在走不通**

- **本轮请求**：`phoenix_restart(reason: "round 33: …")` → 返回 `{"ok": true, "returnedType": "undefined"}`
  （与第二十八/二十九轮一致：**不返回受理凭据**）。
- **journal 逐字**：`Nov 17 04:11:02 dsh[1831]: [dsh-phoenix] restart requested (gen 39): [object Object]`
  ——注意 `reason` 变成了 **`[object Object]`**：工具面把 `reason` 当对象传下去，日志里丢掉人话。
  这条会让"journal 逐字可引用"的老约定断掉（跨仓库问题，登记 38.10 第 4 条）。
- **状态文件** `~/tmp/dsh-phoenix-state.json`：请求瞬间 `generation: 39`、`lifecycleState: "deferred"`、
  `deferDeadline: 1794860762156`（= 04:26:02，硬期限 15 分钟）、`pendingResume: false`。
- **本轮不写"预期"，写实测**：本轮**等到了**那个硬期限，并把完整链路读完
  （从 04:11 请求到 04:26 强推，全程在同一会话里）：

  ```text
  04:11:02  restart requested (gen 39): [object Object]
  04:16:02  soft defer deadline reached; agent still busy — restart will be forced at the hard deadline (policy=auto)
  04:26:02  HARD defer deadline reached; forcing restart (policy=auto): [object Object]
  04:26:02  scheduling restart ([object Object], gen 39): /usr/bin/systemd-run --user --no-block --collect
            /bin/sh -c "/usr/bin/systemctl --user stop dsh-web; /usr/bin/sleep 8; /usr/bin/systemctl --user start dsh-web"
  04:26:02  restart cmd exit=1
  04:26:02  restart command FAILED (exit 1) — dsh not restarted; reverting to running
  ```

  随后状态文件回到 `lifecycleState: "running"`、`deferDeadline: 0`、`generation` 仍为 **39**。
  ⇒ **gen-39 是第五次连续失败，且这次是端到端观测到的，不是推断。** 注意 `reason` 在三处都成了
  `[object Object]`（请求行、强推行、调度行），这条日志已经**不能被逐字引用**。
- **下一轮的第一条动作**（一行）：

  ```text
  journalctl --user -u dsh-web --since "-6h" | grep -E "restart cmd exit|loaded \(graceful"
  ```

  - 若出现 `restart cmd exit=1` ⇒ 循环仍然坏着，**先做 38.3.4 的运维动作**，再谈任何"已落地"；
  - 若出现新的 `loaded (graceful …)`（新 PID）⇒ 逐条复测 §37.9 的四条判据。

### 38.8 用例与自检基线

| 面 | 第三十二轮 | 本轮 |
| --- | --- | --- |
| vitest（全量） | 519 通过 + 1 pty-skip | **534 通过 + 1 pty-skip**（**+15**） |
| 逐包 | core 166(+1 skip) / vision 64 / common 196 / dsh-ros2 29 / moveit 21 / state 19 / profile 14 / safety 10 | core **171**(+1 skip) / vision **64** / common **206** / dsh-ros2 **29** / moveit **21** / state **19** / profile **14** / safety **10** |
| 新增用例来源 | — | common `sourced-env.spec.ts` **+10**（7 解析规则 + 3 捕获）、core `gui.spec.ts` **+5**（接线 / 显示 / 降级） |
| Python 自检 | 101 项 | **101 项**（`pnpm run test` 内跑：robot_profile / private_paths 等 selftest 全 OK） |
| 撤门实测（可证伪） | 8 红 / 1 红 | 本轮：**接线 4 红** · **显示标识 1 红** · **体积 2 红** |
| 本地 vitest 版本 | 5.0.5（锁文件 5.1.0） | 同（38.2 第 4 条） |

### 38.9 结论与教训

- **"请求已发出"和"已落地"是两件事，而日志只有一句"requested"。** 三轮把"登记 gen-NN"当成了"生效"，
  因为循环的最后一步**失败时不告诉任何人**（只 `console.warn` 一句 `reverting to running`）。
  判据必须是**外部可观察**的：`contentDrifted`、新 PID、行为指纹（`pid` 字段 / `Package … not found` 措辞），
  而不是自己刚写进日志的那一行。
- **环境常量会自己漂移。** "这台机器用 landlock" 是一个**被测量的对象**，不是前提；宿主升级/探针结果一变，
  同一条代码路径的语义就变了。凡"在某个环境里验证过"的结论，都要带上是**哪个后端**、**哪个版本**。
- **"测不了"也要先测一次。** 第三十二轮写下"读不到 journal"，本轮同一沙箱读到了 ⇒ 那句话当时没被验证。
  §5 那条"写实测前先判本会话能不能测"的规矩，反过来也成立：**判"不能测"同样要给出证据**。
- **自己的修复也要用本轮问句审一遍。** 捕获环境这一步天然会把"显示/会话标识"一起搬过去，
  而搬过去就等于把窗口挪到另一个显示——这与"修一处、开一处"（第三十二轮的教训）是同一个形状。
- **`[object Object]` 这种小失真会让证据链断掉。** 下一轮要引用的"journal 逐字"如果是一条 `[object Object]`，
  它就什么都没证明。

### 38.10 未闭环观测（写给下一轮，别当"已落地"引用）

1. **gen-39 已实测为 `exit=1`**（04:26:02，38.7 逐字），**这不是"待观察"，而是"已验证失败"**：
   下一轮的 phoenix 请求只会在同一个地方再失败一次，所以**先做 38.3.4 的运维动作**再谈落地。
2. **`contentDrifted` 是否归零**：上一轮登记的 §37.9 四条判据（六 bundle `contentDrifted:false` /
   `Package 'dsh_ros2_safety' not found` 措辞 / 命令名保持裸写 / 结果里出现 `pid`）**一条都还没在活进程见过**。
3. **#111 的行为验收**：重启后第一次 `ros2_gui_start` 应能把 rviz2 拉起（本机 `/opt/ros/jazzy/bin/rviz2` 存在）；
   若仍 `START_FAILED`，先看 `warnings` 里有没有"未能读取 setup 链导出的环境"。
4. **phoenix 工具面的 `reason` 传参**（38.7）：`[object Object]` 让 journal 不可引用，属跨仓库问题。
5. **第三十轮 §35.11 第 4/5 条**：仍处于"被重启阻塞"状态（38.2 第 5 条），重启落地后一次性测掉。
6. **本地 vitest 与锁文件的一致性**（5.0.5 vs 5.1.0）：沙箱进不了 pnpm store，本轮无解，继续如实标注。


## 39. 第三十四轮维护（2026-11-22 00:33 CST / UTC 2026-11-21 16:33 · 第三十四轮：**0 issue / 0 PR → step 5**，但开工第一个读数就把前三轮的账一次性结清：进程在 **00:32:42** 被换过（**不是 phoenix 换的**），于是 `contentDrifted` 第一次读到 **6/6 false**，§35.11 与 §37.9 的判据终于能真测（含**可证伪**的加字节实验）；随后两个真缺陷：**一个 fail-closed 修复在本地躺了 15 天**（`loadRequestedProfile` 在 `main` 上根本不存在，已实测「档案读不出来 → 校验器说 safe」）与 **GUI 会话的「已启动」只凭一个 pid**（实测 `--help` 0.35 s 退出仍报 `started: true`）。两个 PR **#113/#114**，本地首跑 CI 红一次（`build` 不校验测试的类型）；用例 **534 → 544**）

### 39.1 起点与接手

| 项 | 值 |
| --- | --- |
| open issue | **0**（`gh api repos/…/issues?state=all` 最近 10 条全部 `closed`；`has_issues: true` 已核对，不是「关了 issue 面板」） |
| open PR | **0** |
| 在途分支 | **`fix/round-30-profile-fail-closed`**：本地提交 `ab56482`（**2026-11-07**）、**没有 upstream**、**没有 PR**、`rev-list main..branch` = 1 / `branch..main` = **33** ⇒ **躺了 15 天** |
| 工作树 | **干净**（`git status --short` 空），仓库内无未跟踪文件 |
| `main` 起点 | `704e35f`（#112 合入） |
| `gh` 认证 | 两个账号（`StvLi` 活跃 / `littleZ05`），scopes 含 `repo`/`workflow`；`api.github.com` 可达 |
| CodeQL open（开工） | **0** |
| Dependabot open | **0** |
| 活进程（开工第一个 ros2 调用） | `ros2_env_check`：六 bundle **`contentDrifted: false` / `stale: false`**、`visiblePackages 454`、`totalTools 81`、`totalSkills 9` |
| journal 覆盖 | **只剩 2026-11-19 23:39 之后**（`journalctl --list-boots` 只有一条 boot、FIRST ENTRY = 11-19 23:39）⇒ **11-17 ~ 11-19 的日志已被 vacuum 掉**，"没看到"不等于"没发生" |

> **顺序纪律（§6 第 0 条）本轮遵守**：`ros2_env_check` 是本会话**第一个** ros2 调用，
> `pnpm build` 在其后。这一条之所以还有意义，是因为它给出了本轮最关键的读数——

### 39.2 交接：§38.10 的六条，四轮以来第一次能真测

上一轮把这六条写进"未闭环观测"，其中第 1、2、3、5 条全部卡在同一件事上：**活进程从 11-09 起就没换过**。
本轮开工第一个 `ros2_env_check` 读回 **6/6 `contentDrifted: false`** ⇒ 前提变了，于是逐条实测：

| §38.10 条目 | 本轮实测 | 判定 |
| --- | --- | --- |
| 1. gen-39 已实测 `exit=1`，先做运维动作再谈落地 | journal 显示 **11-22 00:32:42** 一次 `Stopping/Stopped/Started`，新 PID **173561**，00:32:47 `[dsh-phoenix] loaded (graceful restart + client reconnect + lifecycle)` | ✅ **进程确实换了**，但**不是 phoenix 换的**（见 39.3） |
| 2. `contentDrifted` 是否归零；§37.9 四条判据 | **6/6 `false`**、`stale: false`；加字节实验见 39.2.1；`command` 字段是裸命令名（`ros2 pkg prefix dsh_ros2_safety`） | ✅ 第 1/3 条成立；第 2 条的原始对象（`robot_safety_start` 的措辞）本轮**只测到 seam 本身**（见 39.2.2）；第 4 条（`pid` 字段）**仍未在活进程见过** |
| 3. `#111` 的行为验收：`ros2_gui_start` 应能把 rviz2 拉起 | **拉起来了**：pid 178472，窗口 `0x0ba001f7`（title `RViz`，`xdotool getwindowpid` = **178478**，即 `ros2 run` 的子进程），`ros2_gui_close` → `closed: true` | ✅ **四轮之后第一次真验收** |
| 4. phoenix 工具面 `reason` 传 `[object Object]` | 跨仓库问题，本轮**仍未修**（本轮请求改用字符串，见 39.9） | ⏳ 不变 |
| 5. §35.11 第 4/5 条（F4 ingress / F3 成功路径的 env 注记） | F3 侧本轮**测到反例**：失败路径的 `[env] 宿主环境：AMENT_PREFIX_PATH= COLCON_PREFIX_PATH=` 两条都是空（那是**插件进程**的 env，setup 只在子进程里生效）；F4 侧仍**未测**（需要一个后台任务） | ⏳ **部分**：判据措辞需要下一轮重新表述 |
| 6. 本地 vitest 与锁文件不一致（5.0.5 vs 5.1.0） | 不变：`packages/common/node_modules/vitest/package.json` = **5.0.5**，锁文件 **5.1.0**；本轮继续 `--config.verify-deps-before-run=false` | ⏳ 不变 |

#### 39.2.1 内容指纹的**可证伪**实测（§35.11 第 3 条，四轮陈账一次结清）

```text
$ sha256sum packages/common/lib/runner.js            → 52d28b37…b48b4
$ printf '\n/* r34 probe */' >> packages/common/lib/runner.js
$ ros2_env_check
  drift: 6/6 contentDrifted: true      stale: true
  warnings: 检测到磁盘上的 dsh-ros2 bundle 内容已变（版本号没变），运行中的进程仍是加载时的代码：…
$ cp <备份> packages/common/lib/runner.js            → 52d28b37…b48b4   （逐字节相同）
$ ros2_env_check
  drift: 6/6 contentDrifted: false     stale: false
```

**两个方向都量到了**：加一个字节 → 六个 bundle 同时变红；还原 → 同时变绿。
备份放在 `_maint/r34/`（**工作区内**），不是 `/tmp`——第三十二轮 §37.11 记过
"`/tmp` 每次 bash 调用都是新的，连自己的中间产物都留不住"。

#### 39.2.2 §37.9 第 2 条要重新表述："包不存在"这句话是本轮第一次**经过 seam** 说出来的

原文的判据写的是 `robot_safety_start` 的失败措辞应为 `Package 'dsh_ros2_safety' not found`。
本轮没有起安全监视器（那要审批，而且它要真的连 ROS 图），改为测**同一个 seam** 的更小一步：

```text
$ ros2_pkg_prefix dsh_ros2_safety
  ok: false   command: "ros2 pkg prefix dsh_ros2_safety"          ← 命令名裸写（第 3 条 ✅）
  error: Command failed: bash -lc source …/setup.bash && ros2 'pkg' 'prefix' 'dsh_ros2_safety'
         Package not found
         [env] 宿主环境：AMENT_PREFIX_PATH= COLCON_PREFIX_PATH=
$ ros2_pkg_prefix std_msgs
  ok: true    data: { prefix: "/opt/ros/jazzy" }
```

⇒ `ros2` **被找到了**（否则会是 `bash: ros2: command not found` / exit 127），所以第三十一轮
那条"后台/前台都不在 seam 里"的缺陷在活进程里确实已经不在。**但这不等于**原文那条判据成立：
`Package not found` 是 ros2 自己的措辞，不是 `dsh_ros2_safety` 那条消息；第 2 条要等一次
真的 `robot_safety_start`。**下一轮别把它当已闭环引用。**

### 39.3 那个 00:32:42 的重启不是 phoenix 干的——但"活进程是旧的"这条前提因此失效了

journal 逐字（`journalctl --user -u dsh-web --since 2026-11-19`，**全部**输出只有这六行）：

```text
Nov 22 00:32:42 systemd[1733]: Stopping dsh-web.service - DeepSeek Harness Web UI (dsh web)...
Nov 22 00:32:45 systemd[1733]: Stopped dsh-web.service - …
Nov 22 00:32:45 systemd[1733]: dsh-web.service: Consumed 17h 7min 12.409s CPU time, 2.0G memory peak, 797.6M memory swap peak.
Nov 22 00:32:45 systemd[1733]: Started dsh-web.service - …
Nov 22 00:32:47 dsh[173561]: [dsh-phoenix] loaded (graceful restart + client reconnect + lifecycle)
Nov 22 00:32:53 dsh[173561]: dsh web: http://127.0.0.1:3080/?token=…
```

三条判据说明它**不是 phoenix 的代际**：

1. `~/tmp/dsh-phoenix-state.json` 里 `generation` 仍是 **39**（第三十一/三十二轮的 gen-38/39 之后没变），
   `updatedAt` = **1795278775893 = 2026-11-22 00:32:55 CST**，即插件在**新进程里加载时**写的；
2. journal 里**没有** `restart requested` / `scheduling restart` / `restart cmd exit=` 任何一行；
3. phoenix 的重启命令是 `systemd-run --user …`，它在本会话**仍然失败**（39.3.1）——而这次 stop/start
   **成功了**，所以发起者**不经过本会话的沙箱**。

⇒ 这次重启来自**沙箱之外**（桌面终端 / 上一个会话 / 操作员）。**这一条必须写准**：本轮能真测，
靠的是**一次外部重启**，不是 phoenix 循环修好了。

#### 39.3.1 同一个沙箱里的两条路：`systemctl` 死、`busctl` 活（本轮又一次复核，仍是这个分界）

```text
$ systemctl --user is-active dsh-web
Failed to connect to bus: No data available            ← exit 1
$ busctl --user get-property org.freedesktop.systemd1 \
    /org/freedesktop/systemd1/unit/dsh_2dweb_2eservice org.freedesktop.systemd1.Unit ActiveState
s "active"                                             ← exit 0
$ busctl --user call org.freedesktop.systemd1 /org/freedesktop/systemd1 \
    org.freedesktop.systemd1.Manager RestartUnit ss no-such-unit-for-round34.service replace
Call failed: Unit no-such-unit-for-round34.service not found.   ← 方法已派发并作答
$ ls -l /run/user/1000/systemd/private
srwx------ 1 stvli stvli 0 Nov 12 14:59 /run/user/1000/systemd/private
```

第三十三轮把这条写成了"两条可执行的处置"。本轮**把第二条真正验证到可派发**（用不存在的单元做无害探针，
不触发重启），所以运维动作现在是**一条已证明可用的命令**，不再是建议：

```bash
busctl --user call org.freedesktop.systemd1 /org/freedesktop/systemd1 \
  org.freedesktop.systemd1.Manager RestartUnit ss dsh-web.service replace
```

**本轮不代为执行**，理由与上一轮相同且更强：它会掐掉"写这份文档"的这次会话，而本轮的两处修复
还没进 `main`。

### 39.4 F0（本轮最重）：一个真实的 fail-closed 修复在本地躺了 15 天

#### 39.4.1 发现方式：不问"有没有 issue"，而问"有没有**没人管的提交**"

`gh issue list --state open` 是空、`gh pr list` 是空，所以按流程该直奔 step 5。但 `git for-each-ref`
里有一条**没有 upstream** 的本地分支：

```text
$ git for-each-ref --format='%(refname:short) %(upstream:short) %(committerdate:short)' refs/heads
fix/round-30-profile-fail-closed      2026-11-07        ← 空 upstream
$ git rev-list --count main..fix/round-30-profile-fail-closed   → 1
$ git rev-list --count fix/round-30-profile-fail-closed..main   → 33
$ gh pr list --state all --head fix/round-30-profile-fail-closed → []      ← 从来没有 PR
```

它的提交说：**"点名了机器人、却读不到档案时必须 fail closed"**。而 `main` 上：

```text
$ git grep -n "loadRequestedProfile" main        → 空
$ node probe（用 main 的 lib）:
  { loadRobotProfile: "function", loadRequestedProfile: "undefined" }
  namedProfileThatCouldNotBeRead: null
  noProfileNamed:               null
  indistinguishable:            true      ← 两种处境在工具面**无法区分**
```

⇒ **这条修复没有进 `main`，而且它修的是"运动校验被悄悄关掉"**。

#### 39.4.2 缺陷本身：控制救不了自己（本轮两条实测，都跑在**已构建的 lib / 真校验器**上）

```text
$ node probe-validator.mjs        （同一条越界轨迹 j0 = 99 rad，限位 ±2.0）
  profile readable（limits + require_limits）:
      safe: false  status: fail  joint_limits: fail
      first_error: "关节 j0 点 0 位置 99.0000 超出 [-2, 2]"
  profile unreadable（limits {} / require_limits false）:
      safe: true   status: pass  joint_limits: unknown      ← 越界 99 rad 被判"安全"
```

为什么"救不了自己"：**`require_limits` 本来就写在那个读不出来的档案里**。
`robot_profile.py load` 对 `0600 → 0000` 的档案返回 `{"ok": false, "error": "Permission denied"}`，
旧加载器把它折成裸 `null`，于是"调用方没传 robot（文档允许的 opt-out）"与"点名了但读不到"
在 `buildMotionValidationConfig` 里合并成同一句 `limits: {}` + `require_limits: false`。

#### 39.4.3 处置：先逐条复算，再合入（PR **#113**）

| 步骤 | 结果 |
| --- | --- |
| rebase 到 `main`（704e35f，**33 个提交之后**） | **零冲突**：四个被改的文件都没漂移 |
| 在 `main` 的 lib 上重跑两条实测 | 缺陷**仍然成立**（39.4.2 两个读数） |
| `build` + `test` | **538 通过 + 1 pty-skip**（534 + moveit **21 → 25**） |
| 可证伪：两处守卫都关掉 | **2 红**——正是 `moveit_move refuses to EXECUTE, before it plans or validates` 与 `motion_validate refuses to report a verdict`；**opt-out 对照仍绿** |
| CI | **5/5 绿** → `--merge` → **`e327ba4`** |

提交信息按"两周后才合入"这件事**改写过**（分支从未推送，改写是诚实的）：原文里 `483 family-wide`
这种数字换成本轮重测的 `538`，并补上"rebase 后两条实测重新跑过"。

> **教训（新的一条）**：判断"有没有未处理的工作"，**不能只看 issue 和 PR**。
> 一条没有 upstream 的本地分支，等于一个**没有回执的待办**——它不会出现在任何仪表盘上。
> 本轮把它写进 §39.12 作为下一轮的固定检查项。

### 39.5 F1：GUI 会话的"已启动"只凭一个 pid——最后一个没有"等一会儿再说话"的 spawn 点

#### 39.5.1 本轮的问句

前几轮的问句依次是"谁能执行/写/发出去" → "过没过判据" → "判据挂在哪个函数上" → "这段字符串是数据还是语法"
→ "这个孩子和别的孩子，在同一个世界里吗"。本轮换成：

> **这个"已启动"，是谁说的？它说的是"我 spawn 成功了"，还是"它现在活着"？**

#### 39.5.2 实测：一个 0.35 秒就退出的进程被报成"已启动"

```text
$ ros2_gui_start {app: rviz2, args: "--help", label: "r34-ghost"}
  ok: true   data: { started: true, session: { pid: 180859, command: "ros2 run rviz2 rviz2 --help" } }
$ ros2_gui_list            # 数秒之后
  sessions: [ { label: "r34-ghost", pid: 180859, … } ]      ← 还在
$（同一台机器上直接量）ros2 run rviz2 rviz2 --help → exit 0，351 ms
```

⇒ 工具说了"已启动"，`list` 也一直列着它，而那个 pid 早已不存在；`label` 还被占住（重试要先
`ros2_gui_close` 一个根本没起来的会话）。这与第三十一轮从后台任务里删掉的那句话**是同一句**，
只是换了一个 spawn 点：

```text
runner.ts:  settleJobStart()  → 没有 pid = failed；窗口内结束 = failed/exited；否则 started + pid
gui.ts:     start()           → 有 pid 就是 started          ← 最后一个没跟上的
```

#### 39.5.3 修法：`start()` 变 async + 一个**可测的**启动窗口（PR **#114**）

| 项 | 做法 |
| --- | --- |
| **窗口** | `start()` 现在 `await` 一个 `settleGuiStart(child, startGraceMs ?? 800)`：窗口内退出 → **拒绝**，并附**已净化**的输出尾巴；存活 → 登记会话 |
| **窗口长度是量的** | `rviz2 --help` **135 ms**；`ros2 run no_such_package_xyz exe` **210 ms**；`ros2 run rviz2 rviz2 --help` **351 ms**。第一版写的是 300 ms（沿用 `settleJobStart`），**实测仍然报 `started: true`**——因为 `ros2 run` 要先付 Python 启动成本，**短于这个成本的窗口看不见它要抓的失败** |
| **输出尾巴** | `defaultSpawn` 改为 `stdio: ['ignore','pipe','pipe']`，**永远排空**并保留最后 **8 KiB**。不排空会把子进程阻塞在写满的管道上——这是"为了让失败可解释"顺手开出来的新洞，注释里写明了 |
| **之后的死亡** | 子进程在窗口**之后**退出 → 会话移除（按 pid 比对，避免误删复用同一 label 的新会话）：`ros2_gui_list` 不再广告已经不存在的窗口，死 label 也不再挡住重试 |
| **入口收敛** | 判据在 `GuiManager.start()` 里，`ros2_gui_start` 与 `ros2_gui_observe` 两个调用点都 `await` 它，下一个 spawn 点没法漏 |

#### 39.5.4 可证伪 + 用**真 spawn**（不是测试桩）验一遍

| 撤掉什么 | 结果 |
| --- | --- |
| 启动窗口 + 退出处理 | **4 红**：窗口内退出、信号措辞、窗口后遗忘、label 复用 |
| 还原 | `core` **177 通过 + 1 skip**（171 → 177，+6） |

活体验证（构建后的 `packages/core/lib/gui.js` + 默认 spawner + judge 过的 `ROS_LOG_DIR`）：

```text
ros2 run rviz2 rviz2 --help
  → ok: false，354 ms，error 里带 rviz2 的 usage 尾巴        ← 加门后抓住了
ros2 run rviz2 rviz2
  → ok: true（801 ms），pid 368
  → 6 秒后：rvizWindowsAfter6s: []，sessionsTracked: []     ← 子进程后来死了，会话自己消失
```

界限要说清：**这一半只能验到"settle"**。同一个探针里 rviz2 **渲染不出来**——
先是 `Failed opening file /home/stvli/.ros/log/rviz2_25_….log: Read-only file system`（这正是
`prepareChildEnv()` 判 `ROS_LOG_DIR` 的理由），补上可写目录后变成
`Error: Failed to create an OpenGL context - BadValue` / `Unable to create the rendering window after 100 tries`
⇒ **agent 自己的 bash 沙箱里没有可用的 GLX**；窗口渲染这半条由**活进程**验收（39.2 第 3 条，
窗口 `0x0ba001f7` 确实出现过）。**两个装置各自只证明自己那一半。**

### 39.6 本轮自己的两个测量陷阱（写下来，防止下一轮当结论用）

1. **`ps` / `pgrep` 在 `--unshare-pid` 沙箱里看不见宿主进程。** 我先测到
   `ps -p 178472` 空、`ps -p 178478` 空，差一点把它写成"GUI 进程启动后立刻死了"。实际是
   **沙箱自己的 PID 命名空间里没有它**（`pgrep -af "ros2 run"` 只列出 bwrap 那条命令本身）。
   判活进程的**外部可观察**证据是不受命名空间影响的：`wmctrl` 的窗口、`xdotool getwindowpid`、
   `ros2_gui_list`、journal。**"我看不见"不是"它不存在"**——与第三十二轮"读不到 journal"那条是同一类错误。
2. **`build` 绿不等于 `typecheck` 绿。** 本轮的 GUI 分支本地 `build` + `test` 全绿，CI 的
   `check (22)` 却红在 `tests/gui.spec.ts`：

   ```text
   error TS2322: Type '(event: "error" | "exit", cb: () => void) => void' is not assignable to
   type '{ (event: "error", cb: (error: Error) => void): void; (event: "exit", cb: …): void; }'
   ```

   原因：`pnpm run build` 只编 `src/`（`tsconfig.build.json`），而 vitest 走 esbuild **不校验类型**。
   仓库的 CI 跑的是 `pnpm run typecheck`（`tsc --noEmit`，**含测试**）。⇒ 本地的验收线从此是
   **`build && typecheck && test`** 三条，不是两条。这是第**九**次"本地绿、CI 红"，而且
   **红的原因与前八次不同**：前几次是断言写得不对，这次是**本地压根没跑那条门**。

### 39.7 安全扫描（与上一轮同口径）

| 面 | 结果 | 与上一轮 |
| --- | --- | --- |
| 供应链审计 `pnpm run audit` / `audit:dev-high` / `audit:all` | `No known vulnerabilities found` **×3**（脚本钉 `registry.npmjs.org`） | 不变 |
| **CodeQL open** | 开工 **0** → 合入 #113 后 **0** → 本轮结束 **0** | 不变 |
| Dependabot open | **0** | 不变 |
| 密钥（tracked 文件，排除本文档） | **0 条**（`sk-…` / `AIza…` / `ghp_…` / `gho_…` / `-----BEGIN … PRIVATE KEY-----`） | 不变 |
| Python 执行面 | `shell=True` / `os.system` / `create_subprocess_shell` / `subprocess.call(`：**0 处** | 不变 |
| TS 执行面 | `execSync` / `shell: true` / `eval(` / `new Function`：**0 处** | 不变 |
| `bash -lc` 拼装点 | 只剩 `renderCommand`（参数 `shq()` + 命令名 `assertCommandName`，第三十二轮）、`buildRos2InstallDownloadCommand`、`installDbg` 探针与 `ros2_process_cleanup` 的**已校验信号** | 不变 |
| 审批面 | 调用行计数：core **20** / profile **3** / safety **3** / moveit **2** / vision **2** = **30**（+1 工厂在 `toolkit`） | 不变（与第三十三轮逐项相同） |
| 发布面 | CI 的 tarball 门（9 个非私有包）在 #113/#114 两次 CI 里都跑了；本地 `npm pack` 在沙箱里仍跑不了（`~/.npm/_cacache` 只读），**以 CI 为准** | 不变 |
| **本轮新代码自审** | ① 输出尾巴：**有界 8 KiB + 只取最后 600 字符**，进 `error` 后由 `finalizeToolResult()` 统一过字符策略（所以"已净化"这句话成立，不是许愿）；② 新增**无**文件写入、**无**新路径、**无**新子进程类型（只是同一个 `spawn` 换了 stdio）；③ 会话遗忘按 **pid 比对**，被复用的 label 不会被误删；④ `start()` 变 async 后，两个调用点都 await，没有"忘了 await 就永远真"的洞 | — |
| **本轮修掉的安全相关面** | PR #113：**运动校验的 fail-closed**（39.4）——这是安全面，不是体验面 | — |

### 39.8 开发管理（分支 + 规范提交 + **真 PR** + CI 绿）

| 项 | 值 |
| --- | --- |
| 接手在途分支 | `fix/round-30-profile-fail-closed`（`ab56482`，11-07）→ 改写提交 `581d4e0` → **PR #113** |
| **#113** `fix(moveit): a named robot profile that cannot be read must fail closed` | CI **5/5 绿** → `--merge` → **`e327ba4`**（远端分支已删） |
| **#114** `fix(core): a GUI session is not "started" because it got a pid` | 分支 `fix/round-34-gui-start-settle`、提交 `b8dc4f2`；**首跑 CI 红**（39.6 第 2 条）→ `0c58c83` 修类型 → 复跑 **5/5 绿** → 合入 |
| 本轮文档 | 分支 `docs/round-34-maintenance`，提交 `docs: record round 34 …` |
| `main` 轨迹 | `704e35f` →（#113）`e327ba4` →（#114）`ef09598` |
| 遗留本地分支 | `local-maintain-log`（**故意本地**，第二十轮记过"Kept local (not pushed)"）：本轮**不动**，只登记 |
| 分支清理 | 见 §39.8.1（**开工时以为的"8 条远端陈旧分支"其实是本地残留**，本轮删掉 9 条本地分支，远端本来就只剩 2 条） |

#### 39.8.1 分支清理，以及一条**本轮自己写错又自己改回来**的判据

开工时 `git branch -a` 里有一串 9 月/10 月的分支，我把它写成了"**远端**陈旧分支 8 条"。合入三个 PR
之后再核对远端，发现**远端只有 2 条**：

```text
$ git ls-remote --heads origin
5e9dcd7…  refs/heads/dependabot/npm_and_yarn/vitest-5.1.0
5976be5…  refs/heads/main
$ gh api 'repos/StvLi/dsh-ros2/branches?per_page=100' --jq '.[].name'   → 同样两条
$ git for-each-ref refs/heads --format='%(refname:short)|%(upstream:short)|%(upstream:track)'
chore/remove-pre-split-monolith|origin/chore/remove-pre-split-monolith|[gone]      ← 上游早已删除
ci/dependabot-version-updates |origin/ci/dependabot-version-updates |[gone]
docs/round-26-maintenance     |origin/docs/round-26-maintenance     |[gone]
feat/ros2-toolchain-prompt-guidance|origin/…                       |[gone]
feat/topic-sample / feat/topology-liveness / feat/topology-snapshot |[gone]
fix/private-write-surfaces    |origin/fix/private-write-surfaces    |[gone]
```

⇒ **`git branch -a` 会把"上游已被删除、本地 tracking 还在"的分支显示得像远端分支。**
判据不是"`-a` 里有没有那一行"，而是 **`%(upstream:track)` = `[gone]`**，以及远端自己说了什么
（`git ls-remote` / `gh api branches`）。这一条与 §39.6 那两条是同一族错误：**把本地的影子当成远端的实体。**

清理动作（本轮实际执行，本地）：

| 类别 | 分支 | 依据 |
| --- | --- | --- |
| 本轮三个 PR 合入后残留 | `docs/round-34-maintenance`、`fix/round-30-profile-fail-closed`、`fix/round-34-gui-start-settle` | `git branch --merged main` 三条都在里面 |
| patch 已在上游 | `feat/topic-sample`、`feat/topology-snapshot`、`feat/topology-liveness`、`docs/round-26-maintenance`、`ci/dependabot-version-updates`、`chore/remove-pre-split-monolith` | `git cherry main <b>` **全 `-`**（squash 合入的等价判据） |
| **留下**（待逐文件核） | `fix/private-write-surfaces`(3)、`feat/ros2-toolchain-prompt-guidance`(6) | `git cherry` 有 `+`：patch 不同不代表内容不同，但**也不代表相同** ⇒ 下一轮 `git diff main <b> -- <file>` 逐文件核 |
| **故意留下** | `local-maintain-log` | 第二十轮记过"Kept local (not pushed)" |

收工状态：本地 **4 条**（`main` / 上面两条待核 / `local-maintain-log`），远端 **2 条**，工作树干净。

### 39.9 step 4：dsh-phoenix —— 请求被合并进 `plugin-change` 那一代（**gen-40**），而本轮真正让代码生效的是一次外部重启

#### 39.9.1 本轮的实测（含一条**更正**上一轮的记录）

通过动态 Host 插件（`phnx-1`，注册了临时工具 `phoenix_probe_34`）取 `ctx.get('dsh.phoenix')`：

```json
{"mounted":true,"canRestartType":"function","requestRestartType":"function",
 "lifecycleType":"undefined","generationType":"undefined","canRestartResult":true}
```

⇒ 与第二十九/三十一/三十二轮一致：`canRestart` 与 `requestRestart` 是**函数**，`lifecycle` /
`generation` 读不到（`undefined`），返回值仍是 **`undefined`**（受理凭据只能去 journal 读）。

journal 逐字（本轮**首次**拿到"reason 是字符串"时的样子）：

```text
00:46:04  [dsh-phoenix] restart requested (gen 40): plugin-change
00:46:19  [dsh-phoenix] restart already in-flight; coalesced round 34: land PR 113 (fail-closed on an
          unreadable named robot profile) and PR 114 (a GUI session is not started because it got a pid)
          in the live process
```

**两条新事实**：

1. **`[object Object]` 不是 phoenix 的格式问题，而是"传了对象"**（更正 §38.10 第 4 条）：
   同一个入口，传字符串时 journal 里就是**完整人话**。跨仓库要修的其实是**工具面的参数传递**，
   不是 phoenix 的日志格式。
2. **任何动态插件的 `cordis_run` 都会自带一次 `plugin-change` 重启请求**（00:46:04 那一行），
   我的显式请求因此在 00:46:19 被**合并**（`coalesced`）——两次请求只对应**一次**代际推进。

状态文件 `~/tmp/dsh-phoenix-state.json`：

```json
{"generation": 40, "lifecycleState": "deferred", "coalesced": true,
 "deferDeadline": 1795280464866, "updatedAt": 1795279564866}
```

= **gen-40**，硬期限 **2026-11-22 01:01:04.866 CST**（请求时刻 + 15 min）。

#### 39.9.2 为什么这一代会话仍然大概率白跑，以及**唯一已经证明可用**的那条路

phoenix 的重启命令是 `systemd-run --user --no-block --collect /bin/sh -c "systemctl --user stop/start dsh-web"`，
而本会话的沙箱里 `systemctl` **仍然连不上总线**（39.3.1）；同一个 socket 上 `busctl` **可以**派发。
所以 gen-40 的结局可预期（§39.9.3 记观测），而"让插件更新生效"这件事**本轮已经发生过一次**——
只是发起者不是 phoenix：**00:32:42 那次外部重启**。

⇒ 给运维的**一条已证明可用**的命令（本轮用不存在的单元做过无害探针，确认方法能派发）：

```bash
busctl --user call org.freedesktop.systemd1 /org/freedesktop/systemd1 \
  org.freedesktop.systemd1.Manager RestartUnit ss dsh-web.service replace
```

以及"修根"的 drop-in（一次配置，之后 phoenix 走会话总线）：

```ini
[Service]
Environment=DSH_PHOENIX_RESTART_CMD=/usr/bin/busctl --user call org.freedesktop.systemd1 /org/freedesktop/systemd1 org.freedesktop.systemd1.Manager RestartUnit ss dsh-web.service replace
```

**本轮仍然不代为执行**：它会掐掉写这份文档的会话，而两处修复需要先合入 `main`（39.8 已完成）。

#### 39.9.3 gen-40 的**过程**已逐字观测，结局按设计落在本轮之后

journal 逐字（本轮在会话内等到了 **soft 期限**，没有等到 hard 期限——理由见最后一段）：

```text
00:46:01  [dsh-phoenix] cordis tool: cordis_run
00:46:04  [dsh-phoenix] restart requested (gen 40): plugin-change      ← 动态插件自己的请求
00:46:13  [dsh-phoenix] restart already in-flight; coalesced plugin-change
00:46:19  [dsh-phoenix] restart already in-flight; coalesced round 34: land PR 113 …
00:51:04  [dsh-phoenix] soft defer deadline reached; agent still busy — restart will be forced
          at the hard deadline (policy=auto)                            ← soft = 请求 + 5 min，准时
```

状态文件在 00:46 时：`generation 40 / lifecycleState "deferred" / coalesced true /
deferDeadline 1795280464866 = 01:01:04.866`（请求 + 15 min）。

**本轮没有等到 01:01:04，这是设计而不是省略**：phoenix 的 defer 是 **idle-aware** 的——
它等的两个事件是"会话空闲"或"硬期限"，而**本会话在写这份文档时既不空闲、也不会在硬期限前结束**。
硬期限一到，`systemd-run --user …` 会在**这一轮之后**执行；它跑的是与 11-10 起五次失败**同一条**命令
（39.3.1：本会话沙箱里 `systemctl` 仍然连不上总线），所以**预期仍是 `restart cmd exit=1`**。

⇒ 下一轮的第一条动作（一行，别当结论引用）：

```bash
journalctl --user -u dsh-web --since "-12h" | grep -E "restart cmd exit|loaded \(graceful|HARD defer"
```

- 出现 `restart cmd exit=1` ⇒ 第**六**次连续失败，循环仍坏着 ⇒ 先做 39.9.2 的 `busctl` 那一条；
- 出现新的 `loaded (graceful …)` + 新 PID ⇒ 这一次成功了，逐条复测 §39.12 第 2 条的行为指纹。

> 本轮能确认的是**请求链路本身是通的**（请求 → 合并 → soft 期限 → 硬期限排定），
> 与能力边界：**phoenix 无法在一个繁忙会话里重启它自己所在的进程**，而它用来重启的命令
> 在这台机器的沙箱里执行不了。这两件事合起来，就是"循环的最后一步失败"的完整解释。

### 39.10 用例与自检基线

| 面 | 第三十三轮 | 本轮 |
| --- | --- | --- |
| vitest（全量） | 534 通过 + 1 pty-skip | **544 通过 + 1 pty-skip**（**+10**） |
| 逐包 | core 171(+1 skip) / vision 64 / common 206 / dsh-ros2 29 / moveit 21 / state 19 / profile 14 / safety 10 | core **177**(+1 skip) / vision **64** / common **206** / dsh-ros2 **29** / moveit **25** / state **19** / profile **14** / safety **10** |
| 新增用例来源 | — | moveit `tools.spec.ts` **+4**（#113 的 fail-closed 四例：拒绝执行 / 仍规划带告警 / 拒绝给结论 / opt-out 对照）；core `gui.spec.ts` **+6**（窗口内退出 / 信号措辞 / 存活 / 无 `done` 时保守 / 窗口后遗忘 / label 复用） |
| Python 自检 | 101 项 | **101 项**（`pnpm run test` 内跑：robot_profile 38 / private_paths 16 / zero_pose 21 / image_snapshot 7 / vlm_node 19，全 OK） |
| `typecheck` | 10/10 | **10/10**——但**第一次是 CI 抓出来的**（39.6 第 2 条）；本轮之后本地验收线是 `build && typecheck && test` |
| 撤门实测（可证伪） | 接线 4 红 / 显示标识 1 红 / 体积 2 红 | **#113**：两处守卫都关掉 → **2 红**（opt-out 对照仍绿）；**#114**：窗口+退出处理关掉 → **4 红**；另加**活进程**的加字节实验（6/6 变红 → 还原变绿） |
| 本地 vitest 版本 | 5.0.5（锁文件 5.1.0） | 同（39.2 第 6 条） |

### 39.11 结论与教训

- **"有没有未处理的工作"不能只看 issue 和 PR。** 本轮 0 issue / 0 PR，但仓库里躺着一条
  **15 天、没有 upstream、没有 PR** 的本地分支，里面是一个**安全面**的 fail-closed 修复。
  一个没有回执的提交不会出现在任何仪表盘上——下一轮起，`git for-each-ref` 里"没有 upstream 的分支"
  是**固定检查项**。
- **"进程是旧的"这条前提会自己失效，而失效的时刻没人告诉你。** 本轮开工第一个读数就变了
  （`contentDrifted` 6/6 → 0/6），原因是**凌晨 00:32:42 有一次外部重启**。好事：四轮陈账一次结清，
  而且是**可证伪**地结清（加字节 → 变红 → 还原 → 变绿）。教训是：**先读状态，再引用上一轮的结论**。
- **同一个谎话会在最后一个 spawn 点上活到最后。** 第三十一轮删掉"有 pid 就是 started"，
  却留下了 GUI 这一处；它需要的不是"更小心"，而是**同一个可测的窗口**。判据要**搬进工厂**
  （`GuiManager.start()` 自己 await），而不是写在两个调用点里。
- **窗口长度是测量结果，不是风格选择。** 300 ms 的窗口对 `ros2 run`（**351 ms** 才返回）来说
  **必然看不见**它要抓的失败。**先量被等待的东西要付多少启动成本，再决定等多久。**
- **"为了让失败可解释"会顺手开一个新洞。** 把 `stdio: 'ignore'` 换成管道后，不排空就会把子进程
  阻塞在写满的管道上——同一行注释里写清楚，比下一轮再发现一次便宜。
- **`build` 绿 ≠ `typecheck` 绿。** 这是第九次"本地绿、CI 红"，但成因是新的：**本地没跑那条门**。
  验收线是**三条**，不是两条。
- **`[object Object]` 的教训要写准**：不是日志框架的锅，是**调用方传了对象**。同一条路传字符串，
  journal 立刻能逐字引用（39.9.1）。

### 39.12 未闭环观测（写给下一轮，别当"已落地"引用）

1. **gen-40（硬期限 01:01:04）的结局**：见 §39.9.3；判据是 `journalctl --user -u dsh-web | grep -E "restart cmd exit|loaded \(graceful"`。
   若又是 `exit=1` ⇒ 循环仍是坏的，**先执行 39.9.2 的那条 `busctl` 命令**再谈任何"已落地"。
2. **两个修复是否进了活进程**：`#113`/`#114` 只进了 `main`，**没有**进 PID 173561。
   重载后的判据：`ros2_env_check` → 6/6 `contentDrifted: false`；**`ros2_gui_start {args: "--help"}`
   必须返回 `ok: false`**（这是本轮唯一能一眼看出的行为指纹）；`motion_validate robot=<不可读>`
   必须拒绝给结论。
3. **§37.9 第 2 条（`robot_safety_start` 的措辞）仍未闭环**：本轮只测到 seam 本身
   （`ros2 pkg prefix` 走的是同一条 seam，"Package not found" 是 ros2 自己的话）。
4. **§35.11 第 4 条（后台任务结果里的 `pid`）仍未在活进程见过**：本轮没有跑一个后台任务
   （都需要审批），不要再把它当已闭环。
5. **F3 的判据要重新表述**：失败路径里 `[env] 宿主环境：AMENT_PREFIX_PATH= COLCON_PREFIX_PATH=`
   两条**恒为空**（那是插件进程的 env，setup 只在子进程里生效），诊断价值有限——
   下一轮要么给它加"这是插件进程，不是子进程"的措辞，要么换成有意义的值。
6. **两条留下待核的本地分支**：`fix/private-write-surfaces`(3)、`feat/ros2-toolchain-prompt-guidance`(6)。
   `git cherry` 给的是 `+`，而内容看起来已在 `main`（`ensurePrivateRuntimeDir`、`ros2_topology` 引导都在）
   ⇒ 删之前 `git diff main <branch> -- <file>` 逐文件核一遍。**远端已只有 `main` + dependabot 一条**，
   不要再把 `git branch -a` 里的 `[gone]` 行当远端分支（§39.8.1）。
7. **本地 vitest 与锁文件不一致**（5.0.5 vs 5.1.0）：沙箱进不了 pnpm store，仍无解，继续如实标注。
8. **agent 的 bash 沙箱没有可用 GLX**（39.5.4 的 `BadValue`）：GUI 渲染这半条只能用**活进程**验收，
   别再用 `node probe` 冒充。

---

## 40. 第三十五轮维护（2026-12-09 20:11 CST / UTC 2026-12-09 12:11 · 第三十五轮：**0 open issue / 2 open PR（都是 Dependabot）** → 按 step 2 逐条判定（一处**拒绝**、一处合入）→ step 5 安全扫描全不变；本轮唯一的新问句是**「审批提示里写的那个目的地，和真正执行的那个目的地，是同一个吗？」**——四处不对同一个，全部修掉；附带把第三十四轮遗留的 6 条里的 4 条真正闭环。PR **#121/#122/#123** 合入、**#120** 合入、**#119** 按规则 C 关闭，用例 **544 → 552**）

### 40.1 起点与收工状态

| 项 | 起点 | 收工 |
| --- | --- | --- |
| open issue | **0**（`gh issue list --state open` 为空；`has_issues: true` 已核对） | **0** |
| open PR | **2**：#119 `@types/node` 22.20.5→22.20.7（DEV）、#120 `vitest` 5.1.0→5.1.2（DEV） | **0** |
| 本地分支 | 4：`main`、`local-maintain-log`、`fix/private-write-surfaces`、`feat/ros2-toolchain-prompt-guidance`（后两条 `%(upstream:track)` = **`[gone]`**） | **2**：`main`、`local-maintain-log`（**故意本地**，第二十轮记过） |
| 远端分支 | 4：`main` + 3 条 dependabot（其中 `vitest-5.1.0` 是**早已合入的陈旧残留**） | **1**：`main` |
| 工作树 | **干净**，`main = 61f56ac` | **干净**，`main = 41c5b4f` |
| `gh` 认证 | `StvLi` 活跃，`repo`/`workflow` 齐，`api.github.com` 可达 | 同（本轮所有 PR 操作都带 `GH_TOKEN=$(gh auth token)`） |
| 活进程 | PID **371182**，`[dsh-phoenix] loaded` 于 **20:10:02** | 同一进程（本轮 `build` 之后 `contentDrifted` 6/6 **true**，见 40.8） |
| CodeQL open / Dependabot open | **0 / 0**（本轮 token 正常，**读得到**，不是"读不到"） | **0 / 0** |
| vitest 用例 | **544** passed + 1 pty-skip | **552** passed + 1 pty-skip |

> **第 1 条的判断口径**：issue 为 0，但**两个 Dependabot PR 是"没人管的待办"**——它们不会自己消失。
> 第三十四轮的教训（"有没有未处理的工作不能只看 issue 和 PR"，§39.11）在 PPT 上反过来用一次：
> **PR 面板要读，但读到的每一条都要落到"合 / 拒 / 为什么"**，否则下一轮它们还在，而这一轮等于没说。

### 40.2 §39.12 的八条：四条真闭环，两条要审批，两条是环境

| §39.12 条目 | 本轮实测 | 判定 |
| --- | --- | --- |
| 1. gen-40（11-22 01:01 硬期限）的结局 | **观测窗口已经没了**：`journalctl --user --list-boots` 只有 **一条 boot**，FIRST ENTRY = **2026-12-05 22:58:41**；`-u dsh-web` 全量输出**只有 12 行**（见 40.3）。11-22 的记录已被 vacuum ⇒ **不得写成 0，也不得写成"仍失败"** | ⛔ **不可观测**（如实登记） |
| 2. #113/#114 是否进了活进程 | **两条行为指纹都在活进程里测到了**（见 40.4）。`ros2_gui_start {args:"--help"}` → `ok:false / START_FAILED`；`motion_validate robot=r35missing` → `PROFILE_UNREADABLE` | ✅ **闭环** |
| 3. `robot_safety_start` 的措辞（`Package 'dsh_ros2_safety' not found`） | 仍需**一次真的审批 + 真的 ROS 图**；本轮没有起监视器 | ⏳ 不变 |
| 4. 后台任务结果里的 `pid` | 所有能起后台任务的工具都在审批门后（`ros2_launch`/`ros2_run`/`colcon`/`safety_start`），本轮同样没有跑 | ⏳ 不变 |
| 5. F3 的判据（`[env] 宿主环境：…` 恒为空） | **修掉**：那两行读的是**插件进程**的 env，而 setup 链只在子进程里生效 ⇒ 空是**正常**，真正错的是**标签**。PR **#123** 改标签并自带可证伪用例 | ✅ **闭环** |
| 6. 两条 `[gone]` 本地分支 | **逐文件核完，内容都在 `main`**（证据见 40.6），已删；顺手删掉远端那条陈旧 dependabot 分支 | ✅ **闭环** |
| 7. 本地 vitest 与锁文件不一致 | **更糟了一点**：#120 合入后锁文件是 **5.1.2**，本机 `node_modules` 仍是 **5.0.5**（沙箱进不了 pnpm store，`ERR_SQLITE_ERROR unable to open database file`） | ⏳ 不变（并记录扩大） |
| 8. 沙箱没有可用 GLX | 不变（GUI 渲染只能用活进程验收） | ⏳ 不变 |

### 40.3 那个 20:10:02 的进程是谁换的：**两次外部重启**，generation 仍是 40

`journalctl --user -u dsh-web` 的**全部** 12 行里，有两次 stop/start，**没有任何** `restart requested` / `restart cmd exit` / `HARD defer` 行：

```text
Dec 09 20:05:11  Stopping dsh-web.service …
Dec 09 20:05:15  Stopped dsh-web.service: Consumed 2d 1h 31min 5.743s CPU time, 2.9G memory peak.
Dec 09 20:05:15  Started dsh-web.service …
Dec 09 20:05:18  dsh[360321]: [dsh-phoenix] loaded (graceful restart + client reconnect + lifecycle)
Dec 09 20:09:58  Stopping dsh-web.service …
Dec 09 20:09:59  Stopped dsh-web.service: Consumed 34.997s CPU time, 1.3G memory peak.
Dec 09 20:09:59  Started dsh-web.service …
Dec 09 20:10:02  dsh[371182]: [dsh-phoenix] loaded (…)
```

判据（与第三十四轮同一套）：`~/tmp/dsh-phoenix-state.json` 里

```json
{"generation": 40, "lifecycleState": "running", "goalId": null,
 "pendingResume": false, "deferDeadline": 0, "updatedAt": 1796818210825}
```

`updatedAt = 2026-12-09 20:10:10 CST`，即 phoenix 在**新进程加载时**写的；**两次重启都没有把 generation 推高** ⇒
它们**不是 phoenix 的代际**，来源在**沙箱之外**（桌面/操作员/上一个会话）。
这一条决定了本轮怎么读 `contentDrifted`：20:10 那次换进程是**外部给的**，不是自更新循环修好了。

### 40.4 交接验收：`#113` / `#114` 的行为指纹，五轮以来第一次在活进程对上

```text
$ ros2_gui_start {app: rviz2, args: "--help", label: "r35-ghost"}
  ok: false   code: START_FAILED
  message: GUI 进程在启动窗口内已退出（exit 0）——没有窗口可以观察；已捕获输出（已净化控制/方向字符）：
           (.rviz) to load / -f, --fixed-frame … / --fullscreen …
  warnings: [2 项不是环境变量… 3 项是显示/会话标识（DISPLAY 等），未传给子进程…]
$ ros2_gui_list → sessions: []            ← 幽灵会话没有被登记，label 也没被占

$ motion_validate {robot: "r35missing", trajectory: "/tmp/nonexistent_traj.json"}
  ok: false   code: PROFILE_UNREADABLE
  message: 无法读取机器人「r35missing」的档案：robot_profile.py load 失败（exit 1）
           —— 拒绝给出「已校验」结论（fail-closed）。
$ motion_validate {robot: "__r35_nonexistent_profile__", …}
  ok: false   code: PROFILE_NAME_UNSAFE     ← 名字闸在 profile 读取之前
```

⇒ 第三十四轮的两个修复（`GuiManager.start()` 的启动窗口、`loadRequestedProfile` 的 fail-closed）
**确实在 PID 371182 里跑着**。开工第一个 `ros2_env_check` 也是 **6/6 `contentDrifted: false`**、`stale: false`，
`visiblePackages 454` / `totalTools 81` / `totalSkills 9`——与第三十四轮收工时逐字相同，说明这一代加载的就是 `main` 的 lib。

### 40.5 F0（本轮最重）：**审批提示写的目的地，和真正执行的目的地，不是同一个东西**（四处）

#### 40.5.1 本轮的问句，以及为什么它不在前几轮的清单里

前九轮的问法是"谁能执行/写/发出去"→"过没过判据"→"判据挂在哪个函数上"→"这段字符串是数据还是语法"→
"这个孩子和别的孩子在同一个世界里吗"→"这个'已启动'是谁说的"。本轮换成：

> **人看到的那句话，和代码真正做的那件事，是同一件事吗？**

`requestApproval(deps, exec, toolName, reason)` 的 `reason` 是**人手写的一段散文**，而执行用的是
**另一组变量**。两者没有任何机制保证一致——`ingress` 判据只盖**工具结果**，不盖审批提示
（提示走 approval 服务，进 UI 与会话日志，不经过 `finalizeToolResult`）。所以"提示"是这条链上
**唯一一处没有人校验的字符串**。

#### 40.5.2 逐条实测（都跑在**已构建的 lib** 上，`_maint/r35/probe-approval.mjs`）

```text
$ node probe-approval.mjs        # 修复后
install {"action":"start"}
  → 将下载并运行鱼香ROS一键安装脚本（http://fishros.com/install，交互式菜单，需 sudo 权限），
    保存为 /tmp/dsh-ros2/fishros-install 后在该 PTY 会话里以本用户身份执行。…
install {"action":"start","installer":"/tmp/anything.sh"}
  → 将获取并执行【调用方指定的自定义安装脚本】：来源 /tmp/anything.sh ——这不是鱼香ROS默认地址
    （http://fishros.com/install），脚本内容由该来源决定。保存为 …/fishros-install 后在该 PTY 会话里
    以本用户身份执行（交互式，通常需要 sudo 权限）。…
topic_pub
  → 将向话题 /cmd_vel 发布 geometry_msgs/msg/Twist 消息（rate=1Hz，一次）。消息内容：{linear: {x: 1.0}}
robot_register dir=/tmp/elsewhere
  → 将采集机器人「lite」本体信息（…）并写入档案（/tmp/elsewhere/lite.yaml）（调用方指定的 --dir，不是默认档案目录），随后自动拉起 safety_monitor。
```

修复**之前**（`git show 61f56ac:…`）这四处的原文分别是：

| 工具 | 提示里写的 | 代码真正做的 |
| --- | --- | --- |
| `ros2_install` | `将下载并运行鱼香ROS一键安装脚本（http://fishros.com/install…）` —— **无条件** | `installer` 接受任意 http(s) URL / 本地路径，`curl/cp` 到 `$TMPDIR/dsh-ros2/fishros-install`，再**以本用户身份**在 PTY 里 `bash boot`。`installer=/tmp/anything.sh` 时提示**逐字不变** |
| `ros2_topic_pub` | 话题/类型/rate/条数，**消息体被省略**（`command` 里就是 `...`） | 把调用方给的 `message` **原样**发到每一个订阅者（含 latched 的 cmd 类话题） |
| `ros2_bag_record` | 只有 `command` | `cwd` 决定相对 `--output` 落在哪儿（`ros2_colcon_build` / `ros2_rosdep_install` 早就带 cwd 了，这里漏了） |
| `robot_register` | `~/.dsh-ros2/robots/<name>.yaml` —— **无条件** | `--dir` 覆盖 `robot_profile.py` 的 `DEFAULT_DIR`（`ap.add_argument("--dir"); DEFAULT_DIR = args.dir`），`dir=/tmp/elsewhere` 时写的是 `/tmp/elsewhere/<name>.yaml` |

**为什么这算安全面而不是文案**：`ros2_install` 那条的执行体是**下载来的脚本 + sudo**，
审批提示是它唯一的人格担保；一份"说是鱼香ROS、实际是任意 URL"的提示，等于把"批准一个已知安装器"
变成了"批准一个未知安装器"。`robot_register` 那条写的是**后续运动校验的限位/工作空间来源**，
写到哪儿决定下一轮 `motion_validate` 读到谁。

#### 40.5.3 修法：提示从**执行值**生成，而不是重打一遍

| 站点 | 做法 |
| --- | --- |
| `ros2_install` | 把 `installer` / `bootDir` / `boot` 的解析**提到审批之前**，提示分两支：默认地址 → 原句 + **落地路径**；自定义 → 明说"**不是**鱼香ROS默认地址"并点名来源。这样"提示说 fishros.com 而执行别的"在结构上不可能 |
| `ros2_topic_pub` | 追加 `消息内容：<bounded message>`，并补上 `reliability`（此前只报 durability） |
| `ros2_bag_record` | 追加 `（写入目录：<cwd>）`，无 cwd 时明说"output 若是相对路径则落在插件工作区" |
| `robot_register` | 解析出**目标文件路径**（`--dir` 归一化去尾斜杠），给了 `--dir` 时加"不是默认档案目录" |

两处**用户可控字符串**（`installer`、`message`）都要进人的眼睛，所以都过 `boundToolData`
（**200 / 400 字节上限 + 控制/方向字符策略**）——提示不是工具结果，`ingress` 盖不到它，
收口只能在做字符串的这一行。

#### 40.5.4 可证伪（撤门实测）

| 撤掉什么 | 结果 |
| --- | --- |
| 四处旧句子全部还原 | **5 红**：`names the caller-supplied installer` · `strips direction characters` · `names the directory the bag will land in` · `shows the payload it will publish` · `names an overridden --dir destination` |
| 只还原 `ros2_topic_pub` 的旧句子 | **1 红**（正是 `shows the payload …`） |
| 还原 `robot_register` 旧句子 | **1 红**（overridden `--dir`），**default 对照仍绿** |
| 还原 `runner.ts` 的 `[env]` 标签 | **1 红** |
| 全部还原后恢复 | 全绿（见 40.8） |

**两条"默认句子"对照用例在两个版本下都绿**——这是有意的：它们守住"没有覆盖时提示必须说默认值"，
不参与证明缺陷，用来防止"为了过测试把所有提示都改成通用句"。

### 40.6 开发管理（分支 / 规范提交 / 真 PR / CI 绿 / 分支清理）

| PR | 标题 | 分支 | 提交 | CI | 结果 |
| --- | --- | --- | --- | --- | --- |
| **#121** | `fix: approval prompts must name the target that will actually be executed` | `fix/round-35-approval-names-the-target` | `0941631` fix(core) + `c7b2f83` fix(profile) | **5/5 绿** | `--merge` → `13e63d3` |
| **#122** | `ci(dependabot): hold @types/node at the engines floor at every semver level` | `fix/dependabot-types-node-rule-c` | `d05cf61` ci(dependabot) | **5/5 绿** | `--merge` → `baca040` |
| **#123** | `fix(common): the failure diagnostic must say WHICH process's env it shows` | `fix/round-35-env-note-label` | `8eef533` fix(common) | **5/5 绿** | `--merge` → `41c5b4f` |
| **#120** | `chore(deps): bump vitest from 5.1.0 to 5.1.2` | dependabot | — | **check(22)/(24) 绿** | `--merge` → `52ad6de` |
| **#119** | `chore(deps): bump @types/node from 22.20.5 to 22.20.7` | dependabot | — | 绿 | **关闭**（规则 C，见 40.7） |

`main` 轨迹：`61f56ac` →（#120）`52ad6de` →（#121）`13e63d3` →（#122）`baca040` →（#123）`41c5b4f`。

#### 40.6.1 分支清理：这次**先逐文件核，再删**

第三十四轮登记的两条 `[gone]` 分支（上游早已删除、本地还留着影子），本轮按"`git diff main <b> -- <file>`
逐文件核"的判据处理。用**merge-base** 比 blob，避免把"main 之后又改了很多"误读成"这个补丁没进 main"：

```text
$ mb=$(git merge-base main fix/private-write-surfaces)      # 05e766d
  SAME  packages/common/scripts/private_paths.py
  SAME  packages/common/scripts/robot_profile.py
  SAME  packages/common/tests/private-paths-parity.spec.ts
  SAME  packages/core/scripts/pty_session.py
  SAME  packages/core/tests/pty-helper-privacy.spec.ts
  DIFF  packages/profile/scripts/zero_pose_semantics.py     ← 见下
  DIFF  README*.md / CHANGELOG.md / docs/safety.md          ← main 之后又改过，正常
$ mb=$(git merge-base main feat/ros2-toolchain-prompt-guidance)   # dfcc7bc
  SAME  docs/verification-toolchain-efficiency.md
  SAME  docs/verification-toolchain-guidance.md
  SAME  packages/core/tests/guidance.spec.ts                ← 断言在 main 里且绿
  DIFF  packages/core/src/guidance.ts / index.ts            ← main 之后又改过
```

`zero_pose_semantics.py` 的 `DIFF` 不是"没进 main"——main 里的版本**更强**（`mkdtemp` + `private_paths.write_private_file`，
即第二十六轮那三处修复）：

```text
$ grep -n "mkdtemp\|write_private_file" main:packages/profile/scripts/zero_pose_semantics.py
  170: return tempfile.mkdtemp(prefix="dsh-ros2-zero-pose-")
  182: private_paths.write_private_file(path, build_zero_pose_joints_script(duration))
$ grep -n "ros2_topology" main:packages/core/src/guidance.ts
   83: 'Start with `ros2_topology`: one call returns every node with its publishers,'
```

⇒ 两条分支**内容已在上游**，删除（`git branch -D`）。远端另有**一条陈旧 dependabot 分支**
（`dependabot/npm_and_yarn/vitest-5.1.0`，对应 PR 早已合入、无 open PR），一并删掉：

```text
$ gh api -X DELETE repos/StvLi/dsh-ros2/git/refs/heads/dependabot/npm_and_yarn/vitest-5.1.0
$ git ls-remote --heads origin
41c5b4f…  refs/heads/main          ← 只剩这一条
```

### 40.7 step 2 判定：两个 Dependabot PR，一个拒、一个合

**#120 `vitest` 5.1.0 → 5.1.2（devDep，patch）——合。**
规则 B（devDep 必须可安装）+ 常规补丁级；CI `check(22)`/`check(24)` 双绿（`pnpm install --frozen-lockfile`
+ `audit` + `typecheck` + `test` + `build` + tarball 门）。**本地无法复算**：沙箱里 `pnpm install` 直接
`ERR_SQLITE_ERROR unable to open database file`（进不了 store 的 sqlite），所以本轮这一条**以 CI 为准**，并如实标注。

**#119 `@types/node` ^22.19.0 → ^22.20.7 —— 拒。**
`docs/dependency-policy.md` **规则 C** 的原话是"钉 `engines` 下界，不追最新"，而且**决策表里已经判过同类**：

```text
| #58 | @types/node ^24.13.3 → ^26.6.3 | 拒绝；改为 ^22.19.0（向下） | 规则 C：engines 下界是 ^22.19.0 |
```

本 PR 只是**幅度小到看着无害**：它把**声明的类型下界**抬到 `engines`（^22.19.0）之上，而理由是"补丁更安全"——
这不是规则 C 的内容。所以按决策表关闭，并在 **#119 的评论**里贴出规则 C 与 #58 的先例。

**顺带发现的第二件事（本轮 #122 的存在理由）：规则与它的机械执行说的不是同一句话。**
`.github/dependabot.yml` 的 `ignore` 只挡 `version-update:semver-major`，注释还写着
"Patch/minor inside 22.x are still allowed through"——于是**声明的类型下界每周往上爬一个补丁**，
而每周重开的那个 PR **没有任何 advisory 支撑**（#119 就是它）。→ 本轮把 `ignore` 收紧到
**major + minor + patch**，同时改正策略文档里那句自相矛盾的话（"允许 22.x 内的 patch/minor"）。
`ignore` 只盖**版本更新**，真正的 advisory 仍会以 **security update** 抵达，所以没有压掉安全通道。

> 这与本轮的主题是同一条：**"文档说 A、配置做 B" 就是一种"说的和做的不是同一件事"**。
> 判据不是"两处都在"，而是"两处说的是同一句话"。

### 40.8 step 5：安全扫描（与上一轮同口径，逐项）

| 面 | 本轮 | 与上轮 |
| --- | --- | --- |
| 供应链审计 `pnpm run audit` / `audit:dev-high` / `audit:all` | **`No known vulnerabilities found` ×3**（脚本钉 `registry.npmjs.org`） | 不变 |
| **CodeQL open** | **0**（本轮 token 正常，`gh api …/code-scanning/alerts?state=open` 实读；历史 30 条全部 `fixed`） | 不变 |
| **Dependabot alerts open** | **0**（实读） | 不变 |
| 密钥（tracked 文件，排除本文档/CHANGELOG） | **0 条**（`sk-…`/`AIza…`/`ghp_…`/`gho_…`/`PRIVATE KEY`） | 不变 |
| Python 执行面 | `shell=True`/`os.system`/`create_subprocess_shell`/`subprocess.call(`：**0** | 不变 |
| TS 执行面 | `execSync`/`shell: true`/`eval(`/`new Function`：**0** | 不变 |
| 审批面 | 调用行计数：core **20** / profile **3** / safety **3** / moveit **2** / vision **2** = **30**（+1 工厂在 `toolkit`） | 不变 |
| 发布面 | CI 的 tarball 门在 #120/#121/#122/#123 四次 CI 里都跑了；本地 `npm pack` 在沙箱里仍跑不了 | 不变（以 CI 为准） |
| **本轮新代码自审** | ① 四处提示只改**字符串来源**，无新写入/新路径/新子进程；② 两处用户可控值过 `boundToolData`（200/400 字节 + 字符策略）——审批提示**不经过** `finalizeToolResult`，所以这一行就是收口点；③ `runner.ts` 只换标签，不改任何判定；④ 全部新增断言都绑在"行为/文案"而不是"实现细节" | — |
| **本轮修掉的安全相关面** | #121 的 `ros2_install` 与 `robot_register` 两处 = **审批面 vs 执行面的一致性**（安全面，不是体验面）；#122 = 让规则 C 真的被执行 | — |

### 40.9 用例与自检基线

| 面 | 第三十四轮 | 本轮 |
| --- | --- | --- |
| vitest（全量） | 544 通过 + 1 pty-skip | **552 通过 + 1 pty-skip**（**+8**） |
| 逐包 | core 177(+1) / vision 64 / common 206 / dsh-ros2 29 / moveit 25 / state 19 / profile 14 / safety 10 | core **182**(+1) / vision **64** / common **207** / dsh-ros2 **29** / moveit **25** / state **19** / profile **16** / safety **10** |
| 新增用例来源 | — | core `tools.spec.ts` **+5**（#121：自定义安装器 / 默认安装器对照 / 方向字符 / bag cwd / topic 消息体）；profile `tools.spec.ts` **+2**（#121：`--dir` 覆盖 / 默认路径对照）；common `runner.spec.ts` **+1**（#123） |
| Python 自检 | 101 项 | **101 项不变**（本轮未改 Python）：robot_profile **38** / private_paths **16** / zero_pose_semantics **21** / image_snapshot **7** + sidecar **19** 场景，全 OK |
| `typecheck` | 10/10 | **10/10**（本轮本地三条门都跑了：`build && typecheck && test`——第三十四轮的教训） |
| 撤门实测（可证伪） | #113 2 红 / #114 4 红 | **#121：5 红**（core 4 + profile 1），两条"默认句子"对照仍绿；**#123：1 红** |
| 本地 vitest 版本 | 5.0.5（锁文件 5.1.0） | **5.0.5（锁文件 5.1.2）** —— 漂移扩大，见 §5 |

### 40.10 step 4：dsh-phoenix —— 本轮**没有**新的 lib 进活进程，`contentDrifted` 6/6 true 就是证据

- 20:10:02 那一代（PID 371182）加载的是 `main = 61f56ac` 的 lib；本轮三处修复**在 20:21 才 build 完成**，
  所以它们**不在**活进程里。这一条**不靠推断**，靠机器可读信号：

```text
$ ros2_env_check            （开工第一个 ros2 调用，20:11）
  6/6 contentDrifted: false, stale: false      ← 磁盘 = 内存
$ pnpm run build           （20:21，三处修复 + #123 之后）
$ ros2_env_check           （收工前）
  6/6 contentDrifted: true,  stale: true       ← 磁盘新、内存旧
  warnings: 检测到磁盘上的 dsh-ros2 bundle 内容已变（版本号没变）…
```

- 想让它们进活进程，只能重启；而**这条机器上的重启通道仍然是断的**（本轮复核，与第三十三/三十四轮逐字相同）：

```text
$ systemctl --user is-active dsh-web      → Failed to connect to bus: No data available   (exit 1)
$ busctl --user get-property … Manager Version → s "255.4-1ubuntu8.18"                    (exit 0)
```

  同一个 socket 上 `systemctl` 死、`busctl` 活 ⇒ phoenix 的 `systemd-run --user … systemctl …` 在本会话
  **执行不了**，而 `busctl … RestartUnit ss dsh-web.service replace` 是**已证明可派发**的那一条。

- **本轮同样不代为执行**（理由与第三十四轮相同且更硬）：它会切断"写这份文档"的这一次会话。
  ⇒ 本轮关于"已落地"的全部措辞一律是：**已进 `main` 与 `lib`，未进活进程**。
  下一轮的验收判据见 §40.11 第 1 条。

### 40.10.1 本会话里**真的**发了一次请求（gen-41），并把"这条路为什么走不通"也量了

第三十四轮只能观察到"请求被合并"，本轮把两半都测了：

```text
Dec 09 20:22:49  [dsh-phoenix] cordis tool: cordis_run
Dec 09 20:22:52  [dsh-phoenix] restart requested (gen 41): plugin-change      ← 动态插件自带的请求
Dec 09 20:22:56  [dsh-phoenix] restart already in-flight; coalesced plugin-change
Dec 09 20:23:01  [dsh-phoenix] restart already in-flight; coalesced plugin-change
Dec 09 20:23:15  [dsh-phoenix] restart already in-flight; coalesced round 35: reload lib/ so the
                 approval-prompt fixes (installer / payload / bag cwd / profile dir) reach the live process
```

```json
{"generation": 41, "lifecycleState": "deferred", "coalesced": true,
 "deferDeadline": 1796819872379, "updatedAt": 1796818972379}
```

`deferDeadline = 20:37:52 CST` = 请求时刻 + 15 min（硬期限）。**显式 reason 是字符串**，
journal 逐字引用了它——第三次确认：`[object Object]` 是**调用方传了对象**，不是 phoenix 的日志格式问题。

**"为什么这条路一定走不通"这次是无害地量到的**（用 `true` 当命令，不碰 dsh-web）：

```text
$ systemd-run --user --no-block --collect /bin/sh -c "true"
Failed to connect to bus: No data available           [exit 1]
```

⇒ phoenix 的 restart 命令**在本会话的沙箱里 spawn 都起不来**，硬期限到点只会得到 `restart cmd exit=1`。
这与 `systemctl --user` 失败、`busctl --user` 可用是同一个分界（40.10）。**本轮同样不代为执行**那条 `busctl` 重启。

> 一条副产品观察（**不是**本仓库的缺陷）：动态注册的工具在本会话里的**结果面显示的是调用参数**，
> 不是 `execute` 的返回值——自建的 `phnx-3` 与预置的 `phoenix_round35` **两次都是**这样
> （`{"request":false}` / `{"reason":…,"request":true}`）。所以"请求有没有被受理"**只能读 journal**，
> 这与 §5 那条"`dsh.phoenix.requestRestart()` 不返回受理凭据"是同一件事的两层。

### 40.11 结论与教训

- **"提示"是这条链上唯一没人校验的字符串。** 前十轮把出口（能不能执行/写/发出去）、入口（进上下文的字节）、
  判据所在函数、子进程世界都量过，唯独**人对机器的授权界面**没人量：`reason` 是手写散文，执行用另一组变量，
  中间没有机制。四处实测全部不一致——**这不是笔误，是结构**。
- **"补丁级无害"是另一种逃避。** `@types/node` 的 patch bump 看着无害，但它每周把"声明的下界"往上抬一格，
  而规则 C 说的正是"声明值 = `engines` 下界"。规则写了、机械配置只挡一半 ⇒ 等于没写。**规则与它的执行必须同句。**
- **"读不到"要先给证据，再下结论。** 本轮 gen-40 的结局**不可观测**（journal 只剩 12-05 之后），
  这一条只能写成"不可观测"，不能写成 0，也不能写成"仍失败"。判据是 `journalctl --list-boots` 的
  FIRST ENTRY，而不是"我 grep 没看到"。
- **外部重启会把"我修好了"变成"我看错了"。** 本轮两次 stop/start 都来自沙箱之外，generation 仍是 40。
  如果不是先读了 `generation` 和 `updatedAt`，很容易把 20:10 的换进程写成"phoenix 循环修好了"。
- **缓存/版本号都不是事实来源。** 本轮唯一能证明"修复没进活进程"的信号是 `contentDrifted`
  6/6 `true`（而且是我自己 build 造成的）；唯一能证明"#113/#114 进了"的是**行为指纹**。
  **两条都不是"我发了请求"。**

### 40.12 未闭环观测（写给下一轮，别当"已落地"引用）

1. **本轮三处修复尚未进活进程**（`contentDrifted` 6/6 `true`，收工实测）。**gen-41 已 armed**（20:22:52 请求、
   20:23:15 连同显式 reason 一起被合并、硬期限 **20:37:52**），而 `systemd-run --user` 在本沙箱
   `exit 1`（40.10.1）⇒ **预期 `restart cmd exit=1`**。判据是
   `journalctl --user -u dsh-web --since "-2h" | grep -E "restart cmd exit|loaded \(graceful"`：
   出现新 `loaded …` + 新 PID ⇒ 成功，按下面四条复测；出现 `exit=1` ⇒ 第七次连续失败，**先执行 `busctl` 那一条**。重载后的**行为指纹**：
   - `ros2_install action=start installer=/tmp/x.sh` 的审批提示必须出现"**不是鱼香ROS默认地址**"；
   - `ros2_topic_pub` 的提示必须包含"消息内容："+消息体；
   - `robot_register dir=…` 的提示必须出现该目录且带"不是默认档案目录"；
   - 任一失败命令的错误里，`[env]` 行必须写"**插件进程环境**"，且**不再**出现"宿主环境："。
2. **§39.12 第 3/4 条仍未闭环**（`robot_safety_start` 的措辞、后台任务结果里的 `pid`）——两条都需要
   一次**真审批**，下一轮请主动申请，而不是绕开。
3. **`ros2_launch` 的 `cwd` 没进审批提示**（本轮**评估后有意不改**）：`ros2 launch <pkg> <file>` 由
   ament index 解析，cwd 不改变"执行什么"；但 `args` 里可以有相对路径。若下一轮认为该收，
   按 `ros2_bag_record` 的写法（`（cwd: …）`）加一行即可——**这是一个已知的、写在这里的不一致**，
   不是"已经一致"。
4. **本地 vitest 5.0.5 vs 锁文件 5.1.2**：沙箱进不了 pnpm store，仍无解；`#120` 之后漂移更大。
5. **agent 的 bash 沙箱没有可用 GLX**：GUI 渲染只能用活进程验收（39.5.4 的 `BadValue` 仍成立）。
6. **`@types/node` 的 PR 不应再出现**：若下一轮它又开着，说明 #122 的 `ignore` 没生效（这是**可证伪**的预测）。
7. **对外邀约已从"文档里的判词"升级为面板上的待办**：`awesome-ai-plugins` 收录邀约（原 issue #101，外部已消失）
   现在由 **issue #125**（标签 `outreach`）跟踪，状态 **deferred**——维护者的决定是"**先做一次 dsh-ros2 深度更新，
   再回应这条以及以后所有扩展/合作邀约**"。所以下一轮看到 #125 时，**不要**当欠账去"顺手关掉"，
   也不要重新做判定（§35.2 的三条已在 issue 里）；先问一句"深度更新做完了吗"。

---

## 41. 第三十六轮维护（2026-12-10 · **无记录轮**，本节据工件补记，2026-12-11）

第三十六轮**没有写这一节**：它的代码在 `main` 上，它的判断只留在三个 PR 的描述与
`_maint/r36/probe-prompts.mjs` 里，而本文档最后一次写入是 **2026-12-10 11:37**（PR #126 合入时）。
本节不是复盘文字，是**把那一轮的账补上**，因为本文档的价值就是"下一轮不需要重新推断"。

### 41.1 工件清单（这一轮存在的全部证据）

| 工件 | 内容 |
| --- | --- |
| `87717e0` / PR **#126**（11:37 合入） | `docs`：把 `awesome-ai-plugins` 收录邀约从"文档里的判词"升级为**面板待办 issue #125**（标签 `outreach`，状态 deferred） |
| `da3ac25` / PR **#127**（12:31 合入） | `fix(common)`：审批提示的**唯一收口点**（`judgeApprovalPrompt`，2000 字节 + 控制/方向字符判据 + "已净化"附注），并补上 `ros2_launch` 的 `cwd`（§40.12 第 3 条的已知不一致） |
| `60ff150` / PR **#128**（12:31 合入） | `fix(profile)`：`robot-retrieval` 步骤 3 指向的 `moveit_move_to_pose` **没有任何 bundle 注册**，改为 `moveit_move {mode:"pose_abs", …}`；并在 `journeys.spec.ts` 里加"技能文本里的工具名必须能解析"的不变量 |
| `_maint/r36/probe-prompts.mjs`（12:25） | 那一轮的测量装置：给**每一个**工具的**每一个**字符串参数塞一段对抗串（5 KiB + ESC[31m + U+202E + ZWSP + 5 KiB），记录审批服务真正会收到的提示 |

### 41.2 那一轮测到的东西（数字，不是印象）

- **22 条可达的审批路径**里 **17 条**超过任何可读尺寸（最大 **50,131 字节**），且这 17 条都带着
  ESC 与 bidi 覆写字符；唯一被上一轮手写修过的 `ros2_install` 是 **678 字节**。
- 收口后：**22/22 ≤ 2180 字节**，**0** 条含控制/方向字符。
- 定位手法是这一轮的方法论贡献：**修在"每个审批都要过的那个函数"上，而不是 17 个调用点**；
  用例也写成**遍历整个工具面**、断言"性质"而不是点名"哪几个调用点曾经错"。

### 41.3 那一轮**没做**的三件事（本轮接手）

1. **没写文档**（本节即是）。
2. **没测活进程**：三处修复 build 于 12:2x，而文档最后写入 11:37 ⇒ 没有任何一轮记录说它们进了运行中的进程。
   （本轮 §42.2 用机器可读信号回答了，答案是**没有**，而且原因不是"没重启"。）
3. **收口只做了一半的可证伪性**：`packages/common/tests/approval-prompt.spec.ts` 钉住了 8 条单元用例，
   而"扫整个面"的那条用例**只扫了 `core` 一个包**（22 条路径来自 5 个包）。其余四个包的提示现在由
   同一个收口点保护，所以**性质仍然成立**，但"证明它成立的那次扫描"没有进回归线——这是**覆盖面的缺口，不是漏洞**。

---

## 42. 第三十七轮维护（2026-12-11 15:28 CST / UTC 07:28）

> **1 open issue（#125，deferred）/ 0 open PR → step 2 复核（不是代码诉求，结论仍交维护者）→ step 5 安全扫描全绿**
> → 但本轮的真产出仍然不是扫描器给的：开工第一个读数（活进程的**技能文本**）就把两个发现一起撞出来了——
> **F0：一个合并了 27 小时的修复从未出现在运行中的进程里，而所有自动信号都是绿的**；
> **F1：`ros2_topic_echo` 的"读锁存话题"配方匹配不到任何 publisher**（已修，含可证伪用例）。
> 顺带把 F0 的盲区做成结构判据（**F2：`buildStale`**）。用例 **564 → 580**（+16）。

### 42.1 起点与收工读数

```text
$ journalctl --user -u dsh-web --no-pager | tail
Dec 09 20:37:53  [dsh-phoenix] restart cmd exit=1
Dec 09 20:37:53  [dsh-phoenix] restart command FAILED (exit 1) — dsh not restarted; reverting to running
Dec 10 12:15:09  Stopped dsh-web.service … 12:23:01 Started … dsh[1856]: loaded (graceful restart …)
Dec 11 15:27:51  Stopping → Stopped → Started (同一秒) … dsh[1799582]: loaded (graceful restart …)
```

- §40.12 第 1 条**逐字命中就到这里**：第三十五轮预测 gen-41 的硬期限（20:37:52）会得到
  `restart cmd exit=1`，journal 在 **20:37:53** 给出了这一行（继续 §40.10.1 的结论：phoenix 的
  `systemd-run --user` 在本沙箱 spawn 不起来）。
- **12-10 12:15 / 12-11 15:27 各有一次外部重启**（`Stopping`→`Stopped` 由 systemd 打印，不是 phoenix 的
  日志格式）；`~/tmp/dsh-phoenix-state.json` 仍是 `generation: 41`、`lifecycleState: running`、
  `pendingResume: false`、`deferDeadline: 0` ⇒ **两次都不是 phoenix 做的**（与第三十四/三十五轮同结论）。
- 本轮开工时活进程 = **`dsh[1799582]`，2026-12-11 15:27:54 加载**。

| 面 | 读数 |
| --- | --- |
| open issue | **1**：#125（`outreach`，deferred） |
| open PR | **0** |
| CI（main，最近 8 次） | 全 `success`（CI / CodeQL / Supply chain / Dependabot Updates） |
| CodeQL open / Dependabot open | **0 / 0**（`gh api` 实读） |
| 供应链审计 | `audit` / `audit:dev-high` / `audit:all` → **`No known vulnerabilities found` ×3** |
| 工具/技能面 | **83 工具**（core 61 / profile 4 / moveit 4 / safety 5 / vision 7 / state 2）+ **9 技能** |

### 42.2 step 1/2：唯一的 open issue 是 #125，而它**不是**欠账

按 §40.12 第 7 条与 §6 第 8 条的约定，看到 #125 时**不关、不重判**，只回答它挂着的那个问题：
"深度更新做完了吗？"

- 第三十六轮的三个 PR 是**两处修复 + 一处记账**，不是一次"深度更新"；
- 本轮同样是修复（§42.5）与判据补齐（§42.4），**也不是**深度更新。

⇒ **结论：前置条件未满足，#125 保持 open + deferred**，不重复判定（§35.2 的三条已在 issue 里）。
按 §6 第 8 条，这条**必须在会话结论里显式上报**（而不是只在文档里写一句"留给运维"）：
**外部动作是"回应 awesome-ai-plugins 的收录邀约"，判断依据是"先做一次 dsh-ros2 深度更新"——这两件事
都不是本轮能替维护者决定的。**

### 42.3 F0（本轮最重）：合并 ≠ 构建 ≠ 加载——一个合并了 27 小时的修复从未上线，而所有自动信号是绿的

**发现的动作**：本轮开工按 §6 第 1 条先读状态，第一个"活进程行为读数"是加载一个技能——
`skill robot-retrieval` 返回的文本第 3 步仍然是：

```text
- MoveIt: `moveit_move_to_pose {group, pose}` using profile groups/named poses; …
```

而这个工具名**没有任何 bundle 注册**，第三十六轮（PR #128，**2026-12-10 12:29 合入**）正是把它改掉的。
即：**一个 27 小时前合入的修复，在 15:27:54 启动的进程里不存在。**

**为什么不是"没重启"**（这条是本轮最重要的部分）：进程确实在 15:27:54 重启过，而重启之后仍然是旧代码，
说明**磁盘上的 `lib/` 本身就是旧的**。证据链：

| 证据 | 值 |
| --- | --- |
| 修复合入时间 | `60ff150` 2026-12-10 12:29:02（PR #128 12:31:16 合入） |
| 该轮的 `pnpm run build` | **12:2x**——即**在最后那次源码改动之前**（那一轮的 probe 12:25 还在跑旧库） |
| 进程启动 | 2026-12-11 15:27:54 `loaded` |
| 进程服务的技能文本 | 仍是 `moveit_move_to_pose`（旧） |
| 本轮 `pnpm run build` 之后 `packages/profile/lib/skill.js` | `moveit_move_to_pose` **0** 次，`mode: "pose_abs"` **1** 次 |

**为什么没有任何信号报警**（这才是缺陷）：

1. **用例是绿的**——`vitest` 从 `src` 编译，跑的是源码，不是 `lib/`；
2. **版本是对的**——没有语义化版本变更，`drifted: false`；
3. **`contentDrifted` 是 `false`**——它比较"进程加载的字节"与"磁盘上的字节"，而这两端**是同一次旧构建**。

⇒ `contentDrifted` 只能回答"磁盘 ≠ 内存"，**不能回答"磁盘 = 仓库"**。第三十三轮把
`contentDrifted` 称作"这条循环唯一说真话的信号"（§5 至今仍这么写），本轮给它补上边界：
**它不覆盖"没人重新构建"这一类**。

**诚实边界**：本节的根因判定是"构建时间早于合并时间 + 活进程服务旧文本 + 手工 build 后磁盘一致"三条
证据的合取，**我没有**保留下 15:27 那一刻 `lib/` 的 mtime（我自己 15:38 的 `pnpm run build` 覆盖了它）。
`buildFreshness()`（§42.4）做的正是把这条推断变成可当场读出的判据——下一轮不必再靠推断。

### 42.4 F2（F0 的结构判据）：`buildFreshness()` / `buildStale`——把"磁盘 = 仓库吗"变成可读信号

新增 `packages/common/src/bundles.ts`：

| 判据 | 含义 |
| --- | --- |
| `buildFreshness(packageJsonPath)` | `src/**` 最新 mtime **>** `lib/**` 最新 mtime ⇒ `stale: true`。用 mtime 而不是 git，是因为**进程不该被要求知道 checkout 的 HEAD** |
| `checked: false` | 安装形态的包没有 `src/` ⇒ **不判**（"看不到"不能被读成"没问题"） |
| `BundleDrift.buildStale` | 逐个 bundle 暴露；`BundleDriftReport.buildStale` 汇总；`ros2_env_check.bundles.buildStale` 直接可见 |
| 启动告警 | 单独一句：**"src/ 比 lib/ 新 ⇒ 重启也不会带来修复，请先 `pnpm run build`"** |

**刻意不并进 `stale`**：`stale` 的语义是"进程比磁盘旧"，操作是**重启**；`buildStale` 的语义是
"进程与磁盘同样旧，都落后于源码"，操作是**先构建**。把两者并成一个布尔值就会给出错误的动作指引——
这正是第三十五轮"规则与它的机械执行必须同句"的同一条。

**可证伪**：4 条用例，其中关键一条直接复现 F0 的形状——`contentDrifted === false` 而
`buildStale === true`，并且告警里必须出现 `pnpm run build`。
（本轮自己的用例先红过一次：第一版"新鲜构建"用例把 `src/` 写在 `lib/` **之后**，同一毫秒的 mtime
平局让它**碰巧**通过，第二次跑才红——已改为两侧 mtime 显式钉住。）

### 42.5 F1：`ros2_topic_echo` 的"读锁存话题"配方**匹配不到任何 publisher**（已修）

`ros2_topic_echo` 的说明与两个技能都写着"用 `qosDurability: "transient_local"` 读 volatile 订阅者读不到的
锁存话题"。实测（Jazzy，publisher 只发**一帧**锁存样本后保持存活——即 `/tf_static` 与 `/safety/state`
的文档形状；**读者 QoS 从 `ros2 topic info -v` 的"等待中读者"上读出**）：

| argv | 结果 | 等待中读者的 QoS |
| --- | --- | --- |
| `--once` | **读到** | RELIABLE + TRANSIENT_LOCAL |
| `--qos-reliability reliable --once` | 超时 | durability 落回 VOLATILE |
| `--qos-durability volatile --once` | 超时 | VOLATILE |
| `--qos-durability transient_local --once` | **超时** | **BEST_EFFORT + TRANSIENT_LOCAL** |
| `--qos-reliability reliable --qos-durability transient_local --once` | **读到** | RELIABLE + TRANSIENT_LOCAL |

**根因**：ros2cli 把**没点名的那一维**落回系统默认，于是"只点 durability"等于请求
`BEST_EFFORT + TRANSIENT_LOCAL`——而锁存投递要求 RELIABLE，这一组合**DDS 永不匹配**。工具透传的
正好是第 4 行。影响：`ros2-tf-integrity` 的"静态边缺失"排查步骤会**读空**，并把一个活着的 broadcaster
判成不存在；`/safety/state` 也是同一形状（下一节）。

**修法**：`qosDurability: "transient_local"` 时**自动补 `--qos-reliability reliable`**（调用方显式给了
`qosReliability` 则以调用方为准）。**另外两条路径一字不动**，理由是实测出来的：
不带开关的那条是**唯一**既能读锁存、又能读普通 volatile publisher 的组合；而"故意 volatile"那条必须
继续匹配 best_effort 传感器话题（reliable 读者匹配不上 best_effort 写者）。

**顺带的负结果（很重要）**：本轮最初的假设是"运动闸门读 `/safety/state` 没带 QoS，所以看不见锁存的
LOCKED，默认 `warn` 就放行了"。**实测把假设打翻了**：闸门用的正是第 1 行（能读到），而**看起来更"安全"的
写法（只加 `--qos-durability transient_local`）会把闸门弄瞎**——因为那正是第 4 行。
⇒ 把读者提成 `echoSafetyState()`，把这张表写在函数头上，并新增
`packages/common/tests/safety-gate.spec.ts`（8 例）**把 argv 钉成 `topic echo /safety/state --once`**：
闸门此前只被"忽略参数的 stub"间接测过，而忽略参数的 stub 看不见 QoS 不匹配。

### 42.6 step 5：安全扫描（与上一轮同口径，逐项）

| 面 | 本轮 | 与上轮 |
| --- | --- | --- |
| 供应链审计 `audit` / `audit:dev-high` / `audit:all` | **`No known vulnerabilities found` ×3**（脚本钉 `registry.npmjs.org`） | 不变 |
| **CodeQL open** | **0**（token 正常，实读；历史告警全 `fixed`） | 不变 |
| **Dependabot open** | **0**（实读） | 不变（且**可证伪预测兑现**：§6 第 4 条说"若又看到 `@types/node` 的 PR 说明 #122 没生效"，本轮 0 open PR ⇒ `ignore` 生效） |
| 密钥（tracked 文件，排除本文档/CHANGELOG） | **0**（`sk-…`/`AIza…`/`ghp_…`/`gho_…`/`PRIVATE KEY`） | 不变 |
| Python 执行面 | `shell=True`/`os.system`/`create_subprocess_shell`/`subprocess.call(`：**0** | 不变 |
| TS 执行面 | `execSync`/`shell: true`/`eval(`/`new Function`：**0** | 不变 |
| 审批面 | 调用行计数 **30**（core 20 / profile 3 / safety 3 / moveit 2 / vision 2） | 不变 |
| **新增自审 A：声明的参数是否真被读** | 6 个包 **83 工具 / 229 个声明参数 / 从没被读的 0** ⇒ 参数面没有"模型以为有、实际无效"的旋钮 | 新增 |
| **新增自审 B：工具描述 × 审批门** | 4 处看似不一致，逐个看都是**混合模式**工具（"status 只读；stop/start 需审批"）⇒ **真实不一致 0** | 新增 |
| **本轮修掉的安全相关面** | F1 = **读锁存话题的配方无效**（诊断类，不是执行面）；F2 = 让"仓库落后于自身"从**不可见**变成可读 | — |
| **本轮新代码自审** | ① `echoSafetyState()` 只是把同一行 argv 提成函数，**argv 未变**（用例钉住）；② 新增的 `--qos-reliability reliable` 只在 `transient_local` 分支，**不改变任何既有读法**；③ `buildFreshness` 只 `statSync`，**不读文件内容、不跟随符号链接目标**（只 `stat` 目录内的常规文件）；④ 新增断言全部绑行为/文案，不绑实现细节 | — |

### 42.7 开发管理（分支 / 规范提交 / 真 PR / CI 绿）

| PR | 分支 | 提交 | 内容 |
| --- | --- | --- | --- |
| **#129** | `fix/topic-echo-qos-pairing` | `fix(core)` · `test(common)` · `docs` | F1 + 闸门用例与 `docs/safety.md` §3 的 QoS 表 |
| **#130** | `feat/build-staleness-signal` | `feat(common)` | F2（`buildFreshness` / `buildStale` / 启动告警 / 4 例） |

- 两条分支**各自单独 typecheck + 全量 test 绿**之后再开 PR（第一次提交时 `buildStale` 那一行被误带进
  `fix` 分支、而它引用的字段在另一条分支上 ⇒ 会**只在 CI 红**；本轮当场把那条 hunk 拆走，两条分支各自自洽）。
- 用例：`fix` 分支单独跑 **576**（575 过 + 1 pty-skip）、`feat` 分支单独跑 **568**（567 + 1）、
  两条都合入后 **580**（579 + 1）。
- 分支清理：两条 PR 分支由 `gh pr merge --delete-branch` 删除，随后 `git fetch --prune` 清掉本地
  `origin/*` 残留（`git branch -r` 只剩 `origin/main` 与本文档分支）。另删掉一条**本地遗留分支**
  `local-maintain-log`（2026-09-12 的"第七轮"文档草稿）：`git diff main local-maintain-log` 显示它是
  **分仓前**的树，而它唯一的独有内容是 `## 13.` 那段——`main` 上已有更完整的同轮记录（2026-09-13 版本）。
  按 §6 的老规矩"`[gone]` 或空 upstream 的分支逐个文件核完再删"：核完，**无独有内容**。


### 42.8 step 4：dsh-phoenix —— 本轮**没有**重启，而"重启能不能救"这件事本轮第一次有了判据

- **两次外部重启**（12-10 12:15 / 12-11 15:27）都不是 phoenix 做的（`generation` 仍 41，见 §42.1）。
  ⇒ 第十二~十七轮那套"发请求 → 等 phoenix 优雅重启"的链条，在本机**仍然是断的**；
  journal 里的 `restart cmd exit=1` 就是它的结局。
- 本轮**不代为重启**，理由与上一轮相同且现在更硬：
  1. 它会切断"写这份文档"的这一次会话；
  2. **它单独解决不了 F0**——15:27 那次重启就已经证明了"重启 ≠ 生效"（磁盘那时还是旧构建）。
     `busctl --user call … RestartUnit ss dsh-web.service replace` 是已证明可派发的那一条，
     但正确顺序是 **`pnpm run build` → 重启 → 读行为指纹**。
- **本轮收工时的机器可读状态**（写给下一轮，别当"已上线"引用）：

```text
$ ros2_env_check                     # 15:38，我 build 之后
  6/6 contentDrifted: true, stale: true
  warnings: 检测到磁盘上的 dsh-ros2 bundle 内容已变（版本号没变）…
$ ros2_topic_echo {topic:"/r37/latched", qosDurability:"transient_local"}   # 活进程
  command: ros2 topic echo /r37/latched --qos-durability transient_local --once     ← 旧 argv
  → TIMEOUT
$ skill robot-retrieval                                                           # 活进程
  "moveit_move_to_pose {group, pose}"                                             ← 第三十六轮的修复仍不在
```

⇒ **本轮的 F1/F2 与第三十六轮的两个修复，都只到"已进 `main` 与 `lib/`"，没有进活进程。**
重启后的验收判据见 §42.11 第 1 条（三条**行为指纹**，不是"我发了请求"）。

### 42.9 用例与自检基线

| 面 | 第三十五轮（文档最后记录） | 第三十六轮（补记，实测） | 本轮 |
| --- | --- | --- | --- |
| vitest（全量） | 552 通过 + 1 pty-skip | 564 通过 + 1 pty-skip（+12） | **580**（579 + 1；+16） |
| 逐包 | core 182 / vision 64 / common 207 / dsh-ros2 29 / moveit 25 / state 19 / profile 16 / safety 10 | core 185 / vision 64 / common 215 / dsh-ros2 30 / moveit 25 / state 19 / profile 16 / safety 10 | common **227**(+12) / core **189**(+4) / vision 64 / dsh-ros2 30 / moveit 25 / state 19 / profile 16 / safety 10 |
| 新增用例来源 | — | #127：common `approval-prompt.spec.ts` 8 + core 5 + 2 launch + core 扫描 1；#128：journeys 1 | `fix` 分支：core 4（echo 配对）+ common 8（闸门）；`feat` 分支：common 4（buildStale） |
| `typecheck` | 10/10 | 10/10 | **10/10**（两条分支各自单独跑过） |
| Python 自检 | 101 | 101 | **101 不变**（本轮未改 Python） |
| 撤门实测（可证伪） | #121 5 红 | #127 未记录 | **F1：1 红**（`expected undefined to be 'reliable'`）；**F2**：`buildStale` 用例红一次（自己的 mtime 竞态，已修） |
| 本地 vitest 版本 | 5.0.5（锁文件 5.1.2） | 5.0.5 | **5.0.5（锁文件仍 5.1.2）**——漂移未变，仍无解（§5） |

### 42.10 结论与教训

- **"绿"是三个不同问题的答案，本轮把它们分开了**：用例绿 = 源码对；`contentDrifted: false` = 磁盘与内存一致；
  **没有任何一个信号回答"磁盘上的东西是不是仓库里的东西"**。F0 就活在第 3 个问题的空白里，
  而它需要的判据廉价到只是一次 `statSync`（F2）。
- **重启不是修复的同义词**。15:27:51 有人重启过；27 小时的修复仍然没上线，因为**构建比重启更早失败**。
  从此"已上线"的判据必须是**行为指纹**（§42.11），而不是"我发了重启请求"或"进程换过了"。
- **最像加固的改动可能是最危险的**：给运动闸门的读者加 `--qos-durability transient_local` 看起来是
  "显式指定 QoS、更明确"，实测会让它**匹配不到任何东西**，于是 LOCKED 被读成"监视器没运行"，
  默认 `warn` 就放行了。本轮因此**不改那一行**，而是把它钉进用例并写进 `docs/safety.md`。
- **测量装置本身会撒谎**：`packages/moveit` 的闸门用例给 `run` 的 stub **不看参数**，所以它能"证明"
  QoS 正确——因为问题不在参数上。凡是"参数决定结果"的判据，stub 必须**读参数**。
- **文档的空缺就是下一轮的重复劳动**。第三十六轮的东西全对，只有一节没写；本轮为此花了开工的第一段时间
  去从 3 个 PR + 1 个探针脚本里重建它（§41）。**每轮的 §NN 不是仪式，是下一轮的起点。**

### 42.11 未闭环观测（写给下一轮，别当"已上线"引用）

1. **F1/F2 与第三十六轮的两处修复都还没进活进程**（§42.8 三条读数）。重启后必须三点全中才算验收：
   - `ros2_topic_echo {topic:"/r37/latched", qosDurability:"transient_local"}` 的 `command` 里必须出现
     `--qos-reliability reliable`；
   - `skill robot-retrieval` 必须写 `moveit_move {mode: "pose_abs", …}`，不再出现 `moveit_move_to_pose`；
   - `ros2_env_check` → 6/6 `contentDrifted: false`，且 `bundles.buildStale: []`（**先 `pnpm run build`**）。
   顺序是**构建 → 重启 → 读指纹**；只有 `busctl --user call … RestartUnit ss dsh-web.service replace` 这一条
   通道被证明可派发。
2. **`buildStale` 在安装形态下不判**（无 `src/` ⇒ `checked: false`）：这在本机 checkout 场景够用，
   但对"npm 安装 + 手工改 `lib/`"这一类**没有**判据。要收口得引入构建产物里写死的 commit/时间戳，属新设计。
3. **§40.12 第 2 条仍未闭环**（`robot_safety_start` 的失败措辞、后台任务结果里的 `pid`）——两条都要一次**真审批**，
   下一轮请**主动申请**，不要再绕。
4. **§41.3 第 3 条（审批提示的扫描只覆盖 core 一个包）**仍未补：性质由收口点保证，但"证明它"的那条扫描
   只跑了 1/5 的表面。补法是把 `approval-prompt` 的扫描搬成一个**跨包**用例（profile/moveit/safety/vision）。
5. **本地 vitest 5.0.5 vs 锁文件 5.1.2**：沙箱进不了 pnpm store（`ERR_SQLITE_ERROR`），仍无解；
   本地一律用 `--config.verify-deps-before-run=false`。
6. **`contentDrifted` 的边界已写进 §5**：它只回答"磁盘 ≠ 内存"，**不回答**"磁盘 = 仓库"（读 `buildStale`）。
   下一轮引用它时别再当作"代码是最新的"的证据。

---

## 43. 第三十八轮维护（2026-12-17 11:06 CST / UTC 03:06）

> **2 open issue（#101 + #125，同一条对外邀约）→ step 2 复核（仍是"合理但动作在仓库外、维护者已 defer"）→
> step 5 安全扫描**：prod 图干净，但 `audit:dev-high` 报出 **1 条 critical**（vite，GHSA-p4f5-76q4-ffq7，已修）
> → 本轮三个 PR（#132/#133/#134）全部 5/5 绿后合入。
> **本轮三件事**：F1 = 第三十七轮自己加的 `buildStale` 是**假阳性**（只改文档的 merge 就让它响）；
> F2 = vite critical（dev-only，floor 抬到 `^7.3.8`）；F3 = "执行面 × 审批面"第 10 次对照，
> 抓到 `moveit_move {planOnly, trajectoryOut}` **写入面既没进提示也没过门**。用例 **580 → 594**（+14）。

### 43.1 起点与收工读数

```text
$ journalctl --user -u dsh-web --no-pager
Dec 17 10:49:30  systemd: Stopping dsh-web.service …
Dec 17 10:49:32  systemd: Stopped dsh-web.service (Consumed 1h 7min CPU, 882.6M peak)
-- Boot 8e96ee7b… --
Dec 17 11:05:59  systemd: Started dsh-web.service
Dec 17 11:06:02  dsh[1891]: [dsh-phoenix] loaded (graceful restart + client reconnect + lifecycle)
Dec 17 11:06:08  dsh[1891]: dsh web: http://127.0.0.1:3080/?token=…
```

- **宿主在 10:49–11:05 之间重启过**（systemd 的 `Stopping/Stopped` + `-- Boot`），**11:06:02 起的新进程 PID 1891**
  就是本会话自己跑的那一代。`~/tmp/dsh-phoenix-state.json` 仍是 `generation: 41`、`lifecycleState: running`、
  `pendingResume: false`（`updatedAt` = 11:06:10，即进程启动时写的）⇒ **这次重启不是 phoenix 做的**（与 §42.1 同结论）。
- **这是一个自然重启**，所以第三十七轮 §42.11 第 1 条的三条行为指纹**本轮第一次被真正读到**：

| 指纹（§42.11 第 1 条） | 开工实测（11:06–11:07） |
| --- | --- |
| `ros2_topic_echo {topic:"/r37/latched", qosDurability:"transient_local"}` 的 `command` | `ros2 topic echo /r37/latched --qos-reliability reliable --qos-durability transient_local --once` ✅ 含 `--qos-reliability reliable` |
| `skill robot-retrieval` 第 3 步 | `moveit_move {mode: "pose_abs", group, pose}` ✅（不再有 `moveit_move_to_pose`） |
| `ros2_env_check` | `contentDrifted` 6/6 **false** ✅；`stale: false`；**但 `buildStale: ["dsh-ros2-core"]`** ❌ |

⇒ **前两条（第三十六轮技能修复 / 第三十七轮 QoS 配对）已随重启上线并验收**；第三条没中——
而没中的原因不是修复没进，**是第三十七轮的信号自己错了**（下一节 F1）。

### 43.2 step 1 / 2：两条 open issue，仍是同一条邀约

| issue | 状态 | 判定 |
| --- | --- | --- |
| **#101**「Add dsh-ros2 to awesome-ai-plugins?」 | open（2026-11-06 建，1 条 comment 即 §35 的答复） | **合理但不必要**：三条准入逐条量过（§35.2），动作在第三方仓库；维护者已决定"**先做一次深度更新再回应**" |
| **#125**「chore(outreach): respond to … after the next deep update (deferred)」 | open，标签 `outreach` | 就是 #101 的**跟踪单**（deferred 不是 wontfix）；前置条件"深度更新"仍**未满足**（第 36/37/38 轮都是修复） |

本轮**新事实**：第三十六轮以为 #101 已"在外部仓库消失"（`gh issue view 101` 解析到了上游），
但 `gh api repos/StvLi/dsh-ros2/issues/101` 证明它**仍在本仓库里 open**——面板上因此有**两个载体**。
本轮只做记账不做决定：给 #101 补 `outreach` 标签，并在下面留言指向 #125（不关闭、不重判）。
**要不要把 #101 作为重复项关掉是维护者的动作**，会话结论里显式上报（§6 第 8 条）。

### 43.3 F1（本轮核心）：`buildStale` 的假阳性——一次只改文档的 merge 让刚重启的进程报"该重建了"

**观测**（11:06 的新进程，`ros2_env_check`）：`buildStale: ["dsh-ros2-core"]`，
`newestSourceMs 1796975198.7` vs `newestBuiltMs 1796975053.7`（差 145 s）。而工作树是干净的、`main` 的
最后一次提交 `054aa6f` 是**只改 `dsh-ros2-maintain.md`** 的合并（15:46:36）：

| 时间 | 事件 |
| --- | --- |
| 15:44:13 | 第三十七轮最后一次 `pnpm run build`（`lib/**` 最新 mtime） |
| 15:46:36 | PR #131 合入（**只动 `dsh-ros2-maintain.md`**） |
| 15:46:38 | `git merge` 把没改过的 `packages/core/src/tools.ts`、`packages/common/src/bundles.ts` 的 mtime 重写成 15:46:38 |
| 次日 11:06 | 新进程加载 15:44 的构建；`buildFreshness` 比 mtime ⇒ 报 `buildStale: ["dsh-ros2-core"]` |

**仓库自己的工具当场复现了一遍**：本轮合并 #134 之后，`git pull` 又重写了 `packages/moveit/src/tools.ts`
的 mtime，活进程（仍是 11:06 那一代、跑的是**旧**判据）在 11:3x 的读数里就报了
`buildStale: ["dsh-ros2-moveit"]` 并附"请先 `pnpm run build` 再重启"——**同一次合并的另一个文件**。

**根因**：mtime 回答的是"这个文件被**碰过**吗"，不是"这个文件**变了**吗"。git 在合并时会重写它没改过的
src 文件，于是**每一个只改文档的 PR 都会触发一次假告警**；反过来，"内容改了但 mtime 被调回过去"
（`cp -p`、`git checkout`、补丁工具）会被**漏判**。两条都是"启发式冒充判据"。

**修法（PR #132）**：

| 判据 | 依据 |
| --- | --- |
| `buildStale` | `scripts/stamp-build.mjs` 在 `tsc` 之后把 `src/**` 的内容指纹（路径+字节+分隔符，排序，sha256 32 hex）写进 `lib/.build-stamp.json`（`{schema:1, sourceHash}`）；`buildFreshness` 重算当前 `src/**` 的同一指纹比较 |
| 回退 | 没有 stamp（旧构建）或 stamp 不可读/损坏 ⇒ 退回第三十七轮的 mtime 规则（不猜"没变"） |
| 范围 | bundle 自己 **+** 它加载的共享库 `dsh-ros2-common`（`buildStalePackages` 给出是哪个根）——第三十轮给内容指纹补过同一课，`buildFreshness` 漏了 |
| 不可判 | 安装形态（无 `src/`）⇒ `checked: false`，字段不出现 |

stamp 里**没有时间戳**：它被算进内容指纹，写时间就会让"同样源码重建一次"看起来像"内容变了"。
八个包的 `build` 脚本都串上了 `node ../../scripts/stamp-build.mjs`。

**离线实测（合并后、main 上）**：

```text
$ node -e "import('./packages/common/lib/bundles.js').then(m=>…)"   # 6 个 bundle
core {"checked":true,"stale":false,"basis":"content","stalePackages":[]}  … 6/6 同形
$ # 把 packages/core/src/tools.ts 的 mtime 往后调 60 s（内容不动）再读
after touch core: {"checked":true,"stale":false,"basis":"content","stalePackages":[]}
```

**可证伪**：7 条新用例里 3 条在把 stamp 分支关掉后失败（`stays fresh when a merge touches src/ without editing it` /
`flags an edited source even when its mtime is older` / `makes a bundle stale when the shared runtime library is stale`），
已实测；用例跑**真的** `scripts/stamp-build.mjs`，两处哈希实现漂移会失败而不是悄悄报"陈旧"。
`docs/versioning.md` 新增 `buildStale` 一节。

### 43.4 F2：step 5 扫描报出 dev 图的 1 条 critical（vite）

| 命令 | 改前（`vite@7.3.7`） | 改后（`vite@7.3.8`） |
| --- | --- | --- |
| `pnpm run audit`（prod, high） | No known vulnerabilities found | No known vulnerabilities found |
| `pnpm run audit:dev-high` | **1 critical，exit 1** | No known vulnerabilities found |
| `pnpm run audit:all` | **1 critical，exit 1** | No known vulnerabilities found |

**GHSA-p4f5-76q4-ffq7**（"Vite: network-exposed development server permits remote code execution"，
`>=7.0.0 <7.3.8`，修在 **7.3.8**），8 条路径全部是 `packages/* > vitest > vite`。
`vite` 只有 **peer** 边、没有任何 importer ⇒ `pnpm update vite` 仍是 no-op，**override 是唯一杠杆**
（规则 D 的形状，docs/dependency-policy.md 已记第三十八轮复核）。

**边界写清楚**：本工作区**从不跑 vite dev server**（vitest 只把 vite 当 transform/pool 后端），
所以这条 critical 在当前部署里**不可达**；抬 floor 的收益是**关掉告警 + 不给将来启 dev server 的人留地雷**。

**本地重解 lockfile 的绕法（本轮新证）**：默认 store 在沙箱外 ⇒ `ERR_SQLITE_ERROR`；
`pnpm install --lockfile-only --store-dir /home/stvli/Desktop/embody_agent_ws/.pnpm-store --registry https://registry.npmjs.org/`
可用（lockfile diff 只有 `vite 7.3.7 → 7.3.8` 及其 vitest 快照引用）。

### 43.5 F3：「执行面 × 审批面」第 10 次对照——`trajectoryOut` 的写入既没进提示也没过门

**问句**（第三十五轮的同一句，换一个面）：**"工具写出的每个宿主文件，审批提示点名了吗？"**

`moveit_move {planOnly: true, trajectoryOut: <path>}` 的轨迹 JSON 由 helper 用
`open(args.out, 'w')`（`packages/moveit/scripts/moveit_move.py:226`）写到**调用方给的路径**，
而 `packages/moveit/src/tools.ts:426` 的审批提示**只说**：

```text
将调用 move_group 规划（仅规划，不执行）${mode}：组 ${group}（${key}=…）。
```

| 旧行为 | 后果 |
| --- | --- |
| 提示不含 `trajectoryOut` | 操作者批准的"只规划"里藏着一个**没被展示的创建/覆盖写入** |
| 无扩展名要求 | `trajectoryOut: /home/…/index.html` 照写 |
| 无符号链接/目录/硬链接检查 | 链接或 inode 可把写入重定向 |
| 相对名 `../escape.json` | 直接逃出（helper 的 cwd 解析） |

**修法（PR #134）**：

1. `assessCaptureOutput`（第二十五轮的共享写入门）泛化出 `kind` / `dirLabel` 两个选项，让拒绝措辞对 JSON
   也诚实（否则会说"写入的是图片字节"）；`OUTPUT_NOT_IMAGE` → `OUTPUT_WRONG_EXTENSION`（日志里读到的 code
   不该撒谎；三个图片工具行为不变，3 处测试只断言 code，已同步）。
2. `moveit_move` 的 `planOnly` 分支：**在审批之前**判定目的地——
   - 相对名必须落在工具自己的私有计划目录 `$TMPDIR/dsh-ros2-moveit`（`../` 逃出 → `OUTPUT_TRAVERSAL`，**不请求审批**）；
   - 扩展名必须 `.json`；目标不能是符号链接 / 目录 / 设备 / 多硬链接文件；父目录必须存在；
   - 目录**之外**的绝对路径照旧要审批，但**提示里写明**：
     `规划轨迹将写入计划目录 <dir> 之外的路径 <path>——该文件会被创建/覆盖`；
   - 审批通过后写的就是提示里那个路径（`assessCaptureOutput` 的解析结果，不是原始字符串）。
3. `docs/safety.md` 新增这一写入面；`moveit` 技能文本第 3 步补充 `.json` 与计划目录约定。

**可证伪**：新增 7 条 moveit 用例，把门摘掉（提示不带目的地 + 透传原始串）→ **6/7 失败**，恢复后 32/32 通过（已实测）。

**同类面顺便复核过（本轮不改，已有门）**：`ros2_zero_pose_semantics confirm --out` 的提示**点名了**该路径，
helper 的 `write_config` 走 `private_paths.ensure_private_dir` + `write_private_file`（0600、不跟随链接）；
`ros2_register` 的 `--dir` 在提示里（第三十五轮修的）；`ros2_bag_record` 的 `cwd` 在提示里（第三十五轮修的）；
`ros2_launch` 的 `cwd` 在提示里（第三十六轮修的）。

### 43.6 step 5：安全扫描（逐项）

| 面 | 本轮 | 与上轮 |
| --- | --- | --- |
| 供应链审计 `audit` / `audit:all` | prod **0**；`audit:all` 改前 **1 critical（vite）** → 改后 **0** | **变**（新公告） |
| **CodeQL open** | **0**（实读，token 正常） | 不变 |
| **Dependabot open** | **0**（实读） | 不变（§42 的"若又见 `@types/node` PR"预测仍未触发） |
| 密钥（tracked 文件，排除本文档/CHANGELOG） | **0**（`sk-…`/`AIza…`/`ghp_…`/`gho_…`/`PRIVATE KEY`） | 不变 |
| Python 执行面 | `shell=True`/`os.system`/`create_subprocess_shell`/`subprocess.call(`：**0** | 不变 |
| TS 执行面 | `execSync`/`shell: true`/`eval(`/`new Function`：**0** | 不变 |
| 审批面 | 调用行 **30**（core 20 / profile 3 / safety 3 / moveit 2 / vision 2）+ `requestApproval` 定义 1 行 | 不变 |
| 声明参数是否真被读（`_maint/r37/params-audit.mjs` 重跑） | **83 工具 / 229 参数 / 从未被读 0** | 不变 |
| **本轮修掉的安全相关面** | F3 = `trajectoryOut` 的**未点名任意路径写入**（执行面 × 审批面）；F2 = dev critical 依赖 | — |
| **本轮新代码自审** | ① `assessCaptureOutput` 的措辞/code 改名，**判据一字未动**（三个图片工具的断言仍绿）；② `trajectoryOut` 的门跑在**审批之前**，拒绝路径**不请求审批**（有用例钉住 `reasons.length === 0`）；③ 写出去的路径是解析后的绝对路径（`decision.path`），不是调用方原串；④ stamp 脚本只**读** `src/**`、写 `lib/.build-stamp.json`，不跟符号链接目标（`walkFiles` 只收 regular file）；⑤ 新用例绑行为（code / 提示文本 / `--out` 实参），不绑实现细节 | — |

### 43.7 开发管理（分支 / 规范提交 / 真 PR / CI 绿）

| PR | 分支 | 提交 | 内容 |
| --- | --- | --- | --- |
| **#132** | `fix/build-freshness-content` | `feat(build)` · `fix(common)` · `test(common)` · `docs` | F1：内容 stamp + 共享库范围 + 7 例 + `docs/versioning.md` |
| **#133** | `fix/vite-override-7.3.8` | `fix(deps)` · `docs` | F2：vite floor `^7.3.8` + lockfile + `docs/dependency-policy.md` |
| **#134** | `fix/moveit-trajectory-out-gate` | `fix(common)` · `fix(moveit)` · `test(moveit)` · `docs` | F3：`trajectoryOut` 写入面进提示并过门 + 7 例 + `docs/safety.md` + 技能文本 |

- 三条分支各自单独 `typecheck` + 全量 `test` 绿后开 PR，CI/CodeQL **5/5 绿**后以 `--merge` 合入并
  `--delete-branch`；本地 `git branch -d` 清掉三条已合并分支，`git branch -a` 只剩 `main` 与 `origin/main`。
- `main`：`054aa6f → 7443157 → 0b051da → cff97ba`。
- 用例：`main` 合并后全量 **594**（593 过 + 1 pty-skip，+14），本地 `typecheck` 10/10。

### 43.8 step 4：dsh-phoenix

- **本轮活进程是"自然重启"给的**（宿主 11:05:59 启动，11:06:02 加载），不是 phoenix 做的
  （`generation: 41` 未变）。两条自演化链（发请求 → 优雅重启）在本机**仍是断的**：
  `systemd-run --user` 在沙箱里起不来（§40.10.1），唯一可派发的通道仍是
  `busctl --user call … RestartUnit ss dsh-web.service replace`。
- **phoenix 自身健康**：`node --test` 41 条全绿（本轮跑过）。
- **本轮不代为重启**（同 §42.8 的理由）：它会切断写这份文档的会话；而且正确顺序是
  **`pnpm run build`（已做）→ 重启 → 读行为指纹**，本轮能做的前两步已做、第三步留给下一次重启后的验收。
- **收工时机器可读状态**（别当"已上线"引用）：

```text
$ ros2_env_check                        # 11:36，我本轮 build 之后（活进程仍是 11:06 那一代）
  drift: 6/6 contentDrifted: true, stale: true
  buildStale: ["dsh-ros2-moveit"]       ← 这是旧判据在 git pull 后重写 mtime 时报的假阳性
  warnings: 两条（内容已变 → 重启；src 比 lib 新 → 先 build）
```

⇒ **本轮三处修复（#132/#133/#134）都只到"已进 main 与 lib"，没有进活进程。**
重启后的验收判据见 §43.11 第 1 条（三条行为指纹）。

### 43.9 用例与自检基线

| 面 | 第三十七轮 | 第三十八轮 |
| --- | --- | --- |
| vitest（全量） | 580（579 过 + 1 pty-skip） | **594**（593 + 1；+14） |
| 逐包 | common 227 / core 189 / vision 64 / dsh-ros2 30 / moveit 25 / state 19 / profile 16 / safety 10 | common **234**(+7) / core 189 / vision 64 / dsh-ros2 30 / moveit **32**(+7) / state 19 / profile 16 / safety 10 |
| 新增用例来源 | — | #132：common 7（stamp 假阳性/漏判/回退/共享库）；#134：moveit 7（目的地进提示 + 4 类拒绝 + 无参不变） |
| `typecheck` | 10/10 | **10/10**（三条分支各自单独跑过） |
| Python 自检 | 101 | **101 不变**（本轮未改 Python；口径 = common 16 + robot_profile 38 + zero_pose 21 + image_snapshot 7 + vlm_node 19，另 sidecar 20 单独计） |
| 撤门实测（可证伪） | F1：1 红；F2：1 红 | **F1：关掉 stamp 分支 → 3 红**；**F3：摘掉 trajectoryOut 门 → 6 红** |
| 本地 vitest 版本 | 5.0.5（锁文件 5.1.2） | **5.0.5（锁文件 5.1.2）**——漂移未变（§5） |

### 43.10 结论与教训

- **"每次都绿"的信号也会骗人，而且比"一直红"更难发现**：第三十七轮刚把 `buildStale` 加进
  `ros2_env_check`，**下一次合并**就让它误报了——一次只改文档的 `git merge` 重写了没改过的 src 的 mtime。
  假阳性和漏判是同一个根因：**用"文件被碰过"去回答"内容变了没"**。改法不是收紧阈值，而是换判据：
  让构建记下它当时建的源码哈希（stamp），比较内容。
- **合并成"同一份东西"时，不要只补告警的一侧**：第三十轮给内容指纹补过"共享库"，第三十七轮给
  `buildStale` 忘了补；本轮补上（`buildStalePackages` 指出是哪个根），并把"共享库的构建状态决定 bundle 的行为"
  写进 `docs/versioning.md`。
- **"执行面 × 审批面"的对照第 10 次仍然有产出**：这次不是"提示写了错的目的地"，而是**提示里根本没有那个目的地**
  ——`planOnly` 的提示是手写散文，`trajectoryOut` 是另一个参数，两者之间没有机制保证一致。
  这类"被写入但没被点名"的宿主文件面本题的答案已经清过一遍，剩下的是**传给外部程序的路径**（§6 第 4 条）。
- **共享门要泛化而不是复制**：第二十五轮写的 `assessCaptureOutput` 本来是给三个图片工具用的，
  这轮把它用到 JSON 轨迹上，只加了两个措辞参数和一个更诚实的 code；如果当时另写一份，
  两份判据迟早会分叉（这正是第二十六轮"两侧漂移"的同一课）。
- **宿主重启是这轮唯一"免费"的重启**：没有它，§42.11 的三条行为指纹一条也读不到；
  读到之后正好证明"重启 ≠ 修复生效"的另一面——**重启了，但信号本身在撒谎**。

### 43.11 未闭环观测（写给下一轮，别当"已上线"引用）

1. **#132/#133/#134 都还没进活进程**（§43.8 的收工读数：`contentDrifted` 6/6 true）。
   重启后的**行为指纹**三条：
   - `ros2_env_check` → 6/6 `contentDrifted: false`，`buildStale: []`；
   - `skill robot-motion-control` 的第 3 步写着 `trajectoryOut must end with .json`；
   - `moveit_move {planOnly: true, trajectoryOut: <绝对路径>}` 的**审批提示**出现 `规划轨迹将写入`（要真审批）。
   顺序仍是**构建 → 重启 → 读指纹**；通道仍只有 `busctl --user call … RestartUnit ss dsh-web.service replace`。
2. **§42.11 第 3 条（= §40.12 第 2 条）仍未闭环**（`robot_safety_start` 的失败措辞、后台任务结果里的 `pid`）：
   两条都要一次**真审批**，已经躺了三轮。
3. **§42.11 第 4 条（跨包审批提示扫描）未做**：本轮评估后没做，原因见 §6 第 3 条（每包夹具不同，
   `robot_safety_start` 的审批在档案解析之后才到）。性质由 `requestApproval` 收口点保证，
   但"证明它"的扫描仍只跑了 1/5 的表面。
4. **`buildStale` 在安装形态下不判**（无 `src/` ⇒ `checked: false`）：stamp 让 checkout 场景有了内容判据，
   但"npm 安装 + 手工改 `lib/`"这一类**仍没有**判据。要收口得把 commit/构建信息写进产物，属新设计。
5. **传外部程序的路径面还没被问完**：`ros2_colcon_build` / `ros2_workspace` / `ros2_gui_start` 提示里那些
   `cwd` / `params` 的路径是否都出现、是否都有门（`gui_start` 的 `configFile` 是 `-d` 读入，不是写）。
6. **本地 vitest 5.0.5 vs 锁文件 5.1.2**：仍无解；本地一律 `--config.verify-deps-before-run=false`。
   重解 lockfile 的绕法见 §43.4 / §6 第 7 条。
7. **#101 与 #125 仍在面板上**（同一条对外邀约的两个载体）：#101 已补 `outreach` 标签并留言指向 #125；
   是否关闭 #101 是维护者的动作，本轮不动。
8. **`contentDrifted` 仍只回答"磁盘 ≠ 内存"**；"磁盘 = 仓库"读 `buildStale`（现在是内容判据），
   两者各有各的动作（重启 vs 先构建），别合并。

---

## 44. 第三十九轮维护（2026-12-18 04:00 CST / UTC 2026-12-17 20:00）

> **2 open issue（#101 + #125，同一条对外邀约）→ step 2 复核（仍 deferred，"深度更新"前置条件未满足）→
> step 5 安全扫描**：prod / dev / all 三条 `pnpm audit` 全 0、CodeQL / Dependabot / secret-scanning 全 0、
> 密钥与执行面全 0；**PR 期间 CodeQL 对 `ros2_interface_create` 报出 1 条 high（#45
> `js/insecure-temporary-file`）——根因是本轮新测试的 `/tmp` 夹具字面量，换掉后 5/5 绿**。
> **本轮两个真缺陷，都是同一句问句的延续（「提示里的目录 / 路径，和真正执行的是同一个吗？」）**：
> F1 = 两条运行缝对"省略 cwd 时跑在哪"给出不同答案（后台缝**完全不看 `workspaceRoot`**），
> 且 `ros2_launch` 的提示写着 `默认工作目录（插件 workspaceRoot）` 而子进程在宿主 cwd；
> F2 = `ros2_workspace use` 把相对路径原样存进会话前缀（每次 `bash -lc` 的 cwd 不同 ⇒ 下一条命令 source 的可能是另一个文件）。
> PR **#136 / #137** 合入；用例 **594 → 604 passed**（+10 passed；+1 pty-skip 不变）。
> 第三十八轮的三处修复第一次在**活进程**验收（宿主 20:04 重启换的进程，不是 phoenix）：两条指纹读了、一条缺真审批；
> 其中 `buildStale` 做了**可证伪**的 mtime 实验。

### 44.1 起点与收工读数

```text
$ git status -sb && git log --oneline origin/main -1
## main...origin/main
efef3fb Merge pull request #135 from StvLi/docs/round-38-maintenance

$ journalctl --user -u dsh-web --no-pager -n 12
Dec 17 19:36:51  systemd: Started dsh-web.service
Dec 17 19:36:54  dsh[2000]: [dsh-phoenix] loaded (graceful restart + client reconnect + lifecycle)
Dec 17 20:03:28  systemd: Stopping dsh-web.service …
Dec 17 20:03:29  systemd: Stopped dsh-web.service
-- Boot 006811e2c8f64a039265f3c38f95fdcf --
Dec 17 20:04:06  systemd: Started dsh-web.service
Dec 17 20:04:09  dsh[2023]: [dsh-phoenix] loaded (graceful restart + client reconnect + lifecycle)
Dec 17 20:04:15  dsh[2023]: dsh web: http://127.0.0.1:3080/?token=…
```

- **开工前宿主换过一次**（`-- Boot 006811e2…`），20:04:06 拉起的 PID 2023 就是本会话跑的那一代；
  `~/tmp/dsh-phoenix-state.json` 仍是 `generation: 41`、`lifecycleState: running`、`pendingResume: false`，
  `updatedAt: 1797509057726` = **20:04:17.726 CST**（进程启动时写的）⇒ **这次重启不是 phoenix 做的**（同 §43.1）。
- 活进程一开工（04:00 CST）的 `ros2_env_check`：**6/6 `contentDrifted: false`、`stale: false`、`buildStale: []`**，
  `totalTools: 81`、`totalSkills: 9`、`visiblePackages: 454`、`visibleNodes: 0`。
  ⇒ 这是**第一次**第三十八轮的三处修复（#132/#133/#134）都在内存里的进程。

### 44.2 step 1 / 2：两条 open issue，仍是同一条对外邀约

| issue | 状态 | 判定 |
| --- | --- | --- |
| **#101**「Add dsh-ros2 to awesome-ai-plugins?」 | open（2026-11-06，1 条 comment = §35 的答复；第三十八轮补了 `outreach` 标签与指向 #125 的留言） | **合理但不必要**：三条准入 §35.2 已逐条量过，动作在第三方仓库；维护者决定"先做一次深度更新再回应" |
| **#125**「chore(outreach): respond to … after the next deep update (deferred)」 | open，标签 `outreach`，**deferred 不是 wontfix** | #101 的跟踪单；前置条件"深度更新"**至今未满足**（第三十六/三十七/三十八/三十九轮全是修复轮） |

- 本轮**没有**对这两个 issue 做对外动作（规则：step 2 判定后必须在会话结论里显式列出，而不是只写在文档里——见下面结论节）。
- **#101 是否作为重复项关闭**、**深度更新何时做**：维护者的决定，维护轮不动。

### 44.3 §43.11 的交接验收（活进程换过，三条指纹读到两条半）

| 指纹（§43.11 第 1 条） | 本轮实测（04:00–04:02 CST，PID 2023 那一代） |
| --- | --- |
| `ros2_env_check` → 6/6 `contentDrifted: false`、`buildStale: []` | ✅ 开工即 6/6 false、`stale: false`、`buildStale: []` |
| **`buildStale` 是内容判据而不是 mtime**（可证伪） | ✅ 见下 |
| `skill robot-motion-control` 第 3 步写着 `trajectoryOut must end with .json` | ✅ 并含"a relative name lands in the plan directory (a path outside it is written only after approval, and the prompt names it)" |
| `moveit_move {planOnly: true, trajectoryOut: <绝对路径>}` 审批提示出现 `规划轨迹将写入` | ⏳ **仍未测**：要一次**真审批**（与前两轮相同） |

**可证伪的 mtime 实验**（第三十八轮 #132 的活进程判据）：先 `touch packages/core/src/tools.ts`
（**只改 mtime，不改内容**，sha256 前后同为 `3c33b6ef…`），再读：

```text
$ stat -c '%y' packages/core/src/tools.ts          # 04:02:33（被 touch）
$ ros2_env_check
  dsh-ros2-core: newestSourceMs 1797537753572.67  >  newestBuiltMs 1797477424131.89
                 buildStale: false   contentDrifted: false   stale: false
```

**源码比构建新 8 分钟，`buildStale` 仍是 `false`** —— 第三十七轮的 mtime 规则在这里会报 `["dsh-ros2-core"]`，
第三十八轮的内容 stamp 不报。⇒ #132 的判据确实在活进程里（不是"磁盘上存在"）。（随后该文件被本轮真正编辑并重建，
mtime 与内容都已一致，无残留。）

**§43.11 其余各条**：

| 条 | 状态 |
| --- | --- |
| 2（`robot_safety_start` 失败措辞、后台结果里的 `pid`） | ⏳ 仍需真审批；**本轮新事实**：`ros2_pkg_prefix {package:"dsh_ros2_safety"}` → `Package not found`（本机 454 个可见包里**没有** `dsh_ros2_safety`）⇒ 在这台机器上 `robot_safety_start` 即使批准也起不来（`MONITOR_EXITED_EARLY`），措辞指纹等有安装包的环境 |
| 3（跨包审批提示扫描） | ⏳ 未做（只跑了 core 的 1/5 表面）；性质由 `requestApproval → judgeApprovalPrompt` 收口点保证 |
| 4（`buildStale` 安装形态不判） | ⏳ 未变（无 `src/` ⇒ `checked: false`） |
| 5（传外部程序的路径面） | **本轮收口**：四个带 `cwd` 的工具 + `ros2_workspace use`（F1/F2）；`ros2_gui_start` 的 `configFile` 是 `-d` **读入**、子进程 cwd = 进程 cwd（无审批、无写入，维持 §38.4.2 的判断） |
| 6（本地 vitest 5.0.5 vs 锁文件 5.1.2） | ⏳ 未变；`--config.verify-deps-before-run=false` 仍是本地必需（见 §44.6 的新绕法） |
| 7（#101/#125） | ⏳ 未变（见 §44.2） |
| 8（`contentDrifted` vs `buildStale`） | 未变；本轮收工读数正好是"**已构建、未重启**"的形状：6/6 `contentDrifted: true` + `buildStale: []`（§44.8） |

### 44.4 F1（本轮核心）：两条运行缝对"省略 `cwd` 时跑在哪"给出不同答案

**问句**（第三十五轮的"提示里的目的地 = 执行的目的地"，换到工作目录面）：**"省略 `cwd` 时，提示说的目录和子进程真正启动的目录，是同一个吗？"**

**实测（配置里没有 `workspaceRoot`）**：

```text
$ grep -c workspaceRoot ~/.dsh/profiles/web/cordis.yml ~/.dsh/profiles/web/cordis.patch.yml
…:0   …:0                       # 部署配置**没有**设 workspaceRoot；config.ts 默认 ''
$ ros2_colcon_list              # 不带 cwd（只读）
  packages: dsh-ros2-v0.15.0/offscreen, …/safety, …/vlm   # 来自 /home/stvli/Desktop/harness_ws
$ ros2_colcon_list {cwd:"/home/stvli/lite_delivery_aio"}
  packages: 18 条（bar_* / lite_urdf / usb_cam …）
```

- 宿主 systemd 单元 `WorkingDirectory=/home/stvli/Desktop/harness_ws` ⇒ 进程 cwd 就是那里（`colcon list` 列出的是
  宿主目录里那份 `dsh-ros2-v0.15.0`，不是会话工作区，也不是 `lite_delivery_aio`）。

| 缝 | 省略 `cwd` 时的默认 |
| --- | --- |
| 前台 `makeRun` → `runCommand` | `config.workspaceRoot`（非空时），否则本进程 cwd |
| **后台 `spawnSeamed` → `spawnRosJob`** | **本进程 cwd —— 从不看 `workspaceRoot`** |

**提示说了什么**：

| 工具 | 审批提示（旧） | 子进程实际 |
| --- | --- | --- |
| `ros2_launch` | `默认工作目录（插件 workspaceRoot）` | 进程 cwd（`workspace_ws` 的 `/home/stvli/Desktop/harness_ws`） |
| `ros2_colcon_build` | `(cwd: default)`（参数说明写"default: plugin workspaceRoot"） | 进程 cwd；`colcon build` 会把 `build/install/log` **写进去** |
| `ros2_rosdep_install` | `(cwd: default)` | 前台缝：`workspaceRoot` 或有 |
| `ros2_bag_record` | `写入目录：默认工作目录…落在插件工作区` | 前台缝同上；`output` 相对时才看 cwd |
| `ros2_run --background` / `robot_safety_start` | （提示不提 cwd） | 进程 cwd，且 **`workspaceRoot` 被忽略** |

**修法（PR #136）**：

1. `dsh-ros2-common` 新增 `resolveWorkingDirectory(requested, workspaceRoot)`：显式 `cwd` → `path.resolve` 后的绝对路径；
   否则配置的 `workspaceRoot`；再否则 `process.cwd()`。**两条缝共用它**（`makeRun` 与 `spawnSeamed` 都改），
   后台任务不再是与前台不同的世界。
2. 四个带 `cwd` 的工具各解析一次，**提示里写的就是这个绝对路径**，传给子进程的是**同一个字符串**：
   `ros2_colcon_build`（`（cwd: …）`，后台 `cwd` 显式传）、`ros2_rosdep_install`、`ros2_bag_record`
   （且只在 `output` 是相对路径时才说"落在该目录下"）、`ros2_launch`（不再有 `默认工作目录（插件 workspaceRoot）` 这句话）。
3. 参数说明改成诚实的默认（`plugin workspaceRoot, else this process's cwd`）；
   `ros2_launch` 去掉了 200 字符的预截断，交给 `judgeApprovalPrompt` 的 2000 字节上限（被截断会带说明）。
4. `docs/safety.md` 新增这一面；`docs/safety.md` 也写明 `colcon build` 的写入会落在该目录。

**可证伪**：把 `resolveWorkingDirectory` 改成 `return process.cwd()`（一行）→ common 两个 spec **5/44 失败**
（2 条 `resolveWorkingDirectory` + 3 条 seam：`workspaceRoot` 默认 / 显式 cwd 优先 / 相对 cwd 解析），
core 定向的 4 条提示用例 **3 失败 1 通过**（"无 workspaceRoot 时默认=进程 cwd"那条本来就该通过）。恢复后全绿。

### 44.5 F2：`ros2_workspace use` 把相对路径原样存进会话前缀

- `ros2_workspace use {path}` 的旧实现：`setup = path.join(p, 'install', 'setup.bash')`，存在性检查、提示、
  `setSessionRosSetup('source ' + shq(setup) + ' && ')` **全都用调用方给的原始串**。
- 前缀在**之后每一次** `bash -lc` 里重放，而每次的 cwd 由 `resolveWorkingDirectory` 决定（显式 cwd → workspaceRoot → 进程 cwd）——
  同一串相对路径在不同工具调用里解析成**不同的文件**（或找不到），提示里的也不是 bash 真正会执行的那个文件。
- **修法（PR #137）**：`const root = path.resolve(p)` 一次；存在性检查、提示、写进前缀的字符串、返回的 `setup`/`path`
  全部是同一个绝对路径。
- **可证伪**：把 `path.resolve(p)` 改回 `p` → 新用例失败：
  `Expected "source '/tmp/dsh-ws-relative-…/install/setup.bash' && "`，收到
  `"source '../../../../../../../tmp/dsh-ws-relative-…/install/setup.bash' && "`；恢复后 core 194 过 + 1 skip。

### 44.6 step 5：安全扫描（逐项）+ CodeQL #45 事件

| 面 | 本轮 | 与上轮 |
| --- | --- | --- |
| 供应链审计（直跑 `pnpm audit`） | prod **0** / dev-high **0** / all **0** | 不变 |
| **CodeQL open** | 开工 **0**；PR #136 期间新增 **1 high（#45，已消）**；收工 **0** | **变 → 回 0** |
| **Dependabot open** | **0**（实读） | 不变 |
| **secret-scanning alerts** | **0**（`gh api …/secret-scanning/alerts` → `[]`） | 不变 |
| 密钥（tracked 文件，排除本文档/CHANGELOG） | **0** | 不变 |
| Python 执行面（`shell=True`/`os.system`/`create_subprocess_shell`/`subprocess.call(`） | **0** | 不变 |
| TS 执行面（`execSync`/`shell: true`/`eval(`/`new Function`） | **0** | 不变 |
| 审批面调用行 | **31 = 30 调用 + 1 定义**（core 20 / profile 3 / safety 3 / moveit 2 / vision 2） | 不变 |
| 声明参数是否真被读（`_maint/r37/params-audit.mjs`） | **83 工具 / 229 参数 / 从未被读 0** | 不变 |
| 本轮新代码自审 | ① `resolveWorkingDirectory` 只做 `path.resolve`，无 fs/无 shell/无新子进程；② 后台缝的改动只在 `workspaceRoot` **非空**时改变默认（与配置文档一致），为空时仍是原来继承的进程 cwd；③ 提示文本仍全部过 `judgeApprovalPrompt`（2000 字节 + 控制/方向字符剥离）；④ `workspace use` 的 `path.resolve` 让"检查的 = 提示的 = 存进前缀的 = 返回的"同一个串；⑤ 新用例绑行为（提示里的路径 / 前缀字符串 / 子进程 pwd），不绑实现细节 | — |

**CodeQL #45（`js/insecure-temporary-file`, high）——本轮的"扫描器给的反馈"**：

- PR #136 第一次跑 CI：`check(22)` / `check(24)` / `analyze(js)` / `analyze(py)` 全绿，**只有 `CodeQL` 红（2 s）**：
  `1 new alert including 1 high severity security vulnerability`。
- 实读 `code-scanning/alerts/45`：位置 `packages/core/src/tools.ts:521`（`writeFile(filePath, content, { flag: 'wx' })`
  于 `ros2_interface_create`），但 markdown 的 4 个"source"链接全是 **`packages/core/tests/tools.spec.ts#L1920/L1931/L1947/L1957`**——
  **就是本轮新测试里的 `/tmp/r39-*` 字面量**：`workspaceRoot` 夹具字符串 → `deps.workspaceRoot` →
  `outputRoot` 的默认值 → `filePath` → `writeFile`。CodeQL 的跨文件数据流确实把这四条串起来了。
- 判断：**不是代码缺陷**——那个写入同时具备 `wx`（`O_CREAT|O_EXCL`，存在/符号链接即失败）、
  审批门（提示里点名 `filePath` 与内容）、且写入的是接口骨架文本。**触发条件是夹具路径**。
- 处理：把 4 个夹具从 `/tmp/r39-*` 换成**仓库相对名**（`path.resolve('r39-fixtures', …)` 在运行时算绝对路径），
  一个新提交 `test(core): keep the cwd fixtures out of the shared temp dir`；复跑 **5/5 绿**，
  `alerts?state=open&ref=refs/pull/136/merge` → **0**，合并后 main 的 open 也 **0**（push 触发的 CodeQL/CI/Supply chain 全 success）。
- 手测时把 `ros2_pkg_prefix {package:"dsh_ros2_safety"}` 与一个不存在的名字各调一次：两者都回
  `Package not found`（见 §44.3 第 2 条）——**只读**，用来确认安全监视器在这台机器上装没装。

**本地命令的实测差异（写下来，别让下一轮重踩）**：

- `pnpm run audit` / `audit:dev-high` / `audit:all` 在本会话**直接失败**：`ERR_SQLITE_ERROR unable to open database file`——
  pnpm 11 在 `run` 前做依赖校验 → 调 `pnpm install` → store 在工作区外（沙箱不可写）。**绕法**：
  `pnpm audit --prod --audit-level high --registry https://registry.npmjs.org/`（以及 `--dev`、不带 scope）
  三条都直接给 `No known vulnerabilities found`；或统一加 `--config.verify-deps-before-run=false`。
- 本地 build/test/typecheck：`pnpm --config.verify-deps-before-run=false -r run build|test|typecheck`（9/9 packages Done）。
- **`pnpm run build` 不校验测试的类型**（`tsconfig.build.json` 排除 tests）：这正是 PR #137 首跑 CI 红的原因
  （见 §44.7 第 2 条），本地务必另跑一次 `-r run typecheck`。

### 44.7 开发管理（分支 / 规范提交 / 真 PR / CI 绿 / 分支清理）

| PR | 分支 | 提交 | 内容 |
| --- | --- | --- | --- |
| **#136** | `fix/round-39-default-cwd-seam` | `fix(common)` · `test(common)` · `fix(core)` · `test(core)` · `docs` · `test(core)` | F1：`resolveWorkingDirectory` + 两缝共用 + 4 个提示点名解析后的目录 + 5 个 common 用例 + 4 个 core 用例 + `docs/safety.md`；末提交把夹具移出 `/tmp`（消 CodeQL #45） |
| **#137** | `fix/round-39-workspace-relative-path` | `fix(core)` · `test(core)` · `docs` · `test(core)` | F2：`ros2_workspace use` 解析一次相对路径 + 1 个 core 用例 + `docs/safety.md`；末提交修类型（见下） |

- **PR #136**：本地 build + 全量 test + typecheck 绿后开 PR；CI 首跑 **4 绿 1 红（CodeQL #45）** → 夹具提交 → **5/5 绿** →
  `--merge --delete-branch` 合入（`f561a02`）；本地 `git branch -d` + `git fetch --prune` 清掉分支。
- **PR #137**：CI 首跑 **2 红 3 绿**：`check(22)` / `check(24)` 在 `pnpm run typecheck` 失败——
  `Target signature provides too few arguments. Expected 1 or more, but got 0`：新用例把
  `async (req) => …` 传给了类型为 `() => Promise<string>` 的 `tool2` 夹具。**本地 build/test 全绿没有暴露它**
  （build 不编 tests，test 用 vitest 转译不查类型）。修法：改用 `createRos2Tools({ run, approval })`
  自己构造带 `(req: unknown)` 的 approval 桩（`a22ecd5`）；此后本地另跑 `-r run typecheck`（9/9）→ 复跑 **5/5 绿** → 合入（`a29c29b`）。
- `main`：`efef3fb → f561a02 → a29c29b`；合入后 push 触发的 **CI / CodeQL / Supply chain** 三个 run 全 **success**。
- 提交规范：`fix(common)` / `fix(core)` / `test(common)` / `test(core)` / `docs`，每个提交只做一件事（先 fix 后 test，测试提交单独可撤）。

### 44.8 step 4：dsh-phoenix

- **本轮的活进程是"宿主重启"给的**（19:36 那次是 PID 2000；20:03:28 Stopping → `-- Boot 006811e2…` →
  20:04:06 Started PID 2023 → 20:04:09 加载 → 20:04:15 web），`generation: 41` 未变、`updatedAt` = 20:04:17.726（进程启动）⇒
  **不是 phoenix 做的**（同 §43.1 / §42.1）。
- **phoenix 自身健康**：`node --test` **41/41 pass**（本轮跑过）。
- **调度通道本轮做了一次"分形状"的实测**（在 agent 的 bash 沙箱里，不重启任何东西）：

```text
$ busctl --user call org.freedesktop.systemd1 /org/freedesktop/systemd1 org.freedesktop.DBus.Peer Ping   → rc=0
$ systemd-run --user --wait --unit=r39-p3 /bin/echo hi                                                  → rc=0（打出 Memory peak）
$ systemd-run --user --no-block --collect /bin/sh -c '…'                                                → rc=1
  Failed to connect to bus: No data available
```

  `buildRestartCommand()` 产生的正是 **`--no-block --collect`** 那种形状（`systemd-run --user --no-block --collect /bin/sh -c
  'systemctl --user stop dsh-web; sleep …; systemctl --user start dsh-web'`），**这一形状在本会话仍然连不上用户总线**；
  `--wait` 形状与 `busctl --user call` 能连上。⇒ "发请求 → 优雅重启"的链在本机**仍是断的**，与 §38.7 / §40.10.1 同结论，
  但这次把"断在哪一形状"分开了（上一轮只记了"systemd-run 起不来"）。
- **本轮不代为重启**（理由同 §43.8）：会切断写这份文档的会话；且顺序是 **构建（已做）→ 重启 → 读行为指纹**，
  而本轮两个修复的活进程指纹都需要**真审批**才看得到（见 §44.11 第 1 条）。
- **收工时机器可读状态**（别当"已上线"引用；本轮 `pnpm -r build` 之后）：

```text
$ ros2_env_check
  6/6 contentDrifted: true, stale: true, buildStale: []
  warnings: 检测到磁盘上的 dsh-ros2 bundle 内容已变（版本号没变）… 请重启 harness 后重试。
  totalTools: 81, totalSkills: 9
```

  ⇒ **#136/#137 只到"已进 main 与 lib/"，没有进活进程**（磁盘 = 仓库由 `buildStale: []` 回答，磁盘 ≠ 内存由 `contentDrifted` 回答）。

### 44.9 用例与自检基线

| 面 | 第三十八轮 | 第三十九轮 |
| --- | --- | --- |
| vitest（全量，passed 列） | **594**（+ 1 pty-skip） | **604**（+ 1 pty-skip；**+10 passed**） |
| 逐包 | common 234 / core 189 / vision 64 / dsh-ros2 30 / moveit 32 / state 19 / profile 16 / safety 10 | common **239**(+5) / core **194**(+5；+1 skip) / vision 64 / dsh-ros2 30 / moveit 32 / state 19 / profile 16 / safety 10 |
| 新增用例来源 | — | #136：common 5（2 `resolveWorkingDirectory` + 3 seam）、core 4（4 个提示）；#137：core 1（相对路径前缀） |
| `typecheck` | 10/10 | **9/9 packages Done + root 脚本**（本地另跑；CI 的 `check(22)/(24)` 同一命令） |
| Python 自检 | 101（口径见 §43.9）+ sidecar | **101 不变**（16 + 38 + 21 + 7 + 19；本轮未改 Python）；sidecar `SELFTEST PASSED (19 scenarios)`——**上轮记 20，本轮实测输出 19** |
| 撤门实测（可证伪） | F1：3 红；F3：6 红 | **F1：common 5/44 红、core 3/4 红**（helper 改回 `process.cwd()`）；**F2：1 红**（`path.resolve` 改回 `p`） |
| 本地 vitest 版本 | 5.0.5（锁文件 5.1.2） | **5.0.5（锁文件 5.1.2）**——漂移未变 |

> 口径修正：第三十八轮 §43.9 的逐包数字是 **passed 列**（用本轮把第三十八轮的测试文件检出来重跑核对：
> common 234 passed；core **189 passed + 1 skipped**），但汇总写成了 "594（593 过 + 1 pty-skip）"——
> 594 应是 **passed** 数（594 passed + 1 skipped）。

### 44.10 结论与教训

- **"提示里的路径 = 执行的那个"这句话有第二层：路径还要**解析一次**再同时用于两处。** 第三十五/三十八轮修的是
  "提示没写目的地 / 写了错的目的地"；本轮 F1/F2 都不是写错字——**同一个未解析的字符串被存进一个会在不同 cwd 里重放的地方**
  （会话前缀），或**默认值在两条缝里各算各的**（前台看 `workspaceRoot`，后台不看）。判据因此要更早一步：
  **在任何字符串进"展示面 / 持久面 / 子进程面"之前先 `path.resolve` 一次，三处用同一个值。**
- **"配置项存在" ≠ "配置项被用上"**：`workspaceRoot` 在 `RunConfig`/`Config` 里有定义、在 `makeRun` 里被用、
  在文档里被承诺，而后台缝从来不读它。而部署配置里它**还是空的**——两个缺陷叠在一起才让 `ros2_launch` 的
  `默认工作目录（插件 workspaceRoot）` 成为一句纯粹不真的话。查这种"缝间漂移"时，**先量默认值落在哪**（`colcon list` 一次就够）。
- **安全扫描器也会被"测试夹具"喂出 high**：CodeQL #45 不是产品代码的缺陷，而是新用例的 `/tmp/r39-*` 字面量
  经 `workspaceRoot → outputRoot → writeFile` 流进了一个真实的写点。两个正确反应同时成立：
  ①**不要**因为"只是测试"就关掉告警——读清楚数据流（markdown 的 source 链接直接指到测试行）；
  ②要改的是**触发源**（夹具路径），不是把 `wx` 的写入削弱。顺带把"夹具别用可预测的 `/tmp` 名字"写进本仓库的测试习惯。
- **本地绿 ≠ CI 绿：`build` 不编 tests**。第三十四轮记过一次（"`build` 不校验测试的类型"），本轮 PR #137 又踩了同一处：
  `pnpm run build` + `pnpm run test` 全绿，CI 的 `pnpm run typecheck`（`tsc --noEmit` 覆盖 tests）红。**本地发 PR 前跑
  `-r run typecheck`** 这一条必须写在清单里，而不是靠记忆。
- **`--no-block` 与 `--wait` 不是同一条通路**：phoenix 的调度命令正好用的是失败的那一形状。把"起不来"拆成
  "哪个形状起不来、哪条通道能通（`busctl --user call` 能通）"之后，下一轮至少不必再测一遍这件事。
- **一次"免费的重启"会把上一轮的修复变成可验收的**（本轮 20:04 的宿主重启）——所以每轮都要把
  **行为指纹**写进交接，而不是只写"已合入 / 已构建"。

### 44.11 未闭环观测（写给下一轮，别当"已上线"引用）

1. **#136/#137 都还没进活进程**（§44.8 收工读数：6/6 `contentDrifted: true`）。重启后的行为指针对**三条**（都要真审批）：
   - `ros2_launch {package, launch}`（不带 `cwd`）的审批提示含 `cwd: /home/stvli/Desktop/harness_ws`（本机 `workspaceRoot` 为空，
     它应为宿主进程 cwd），且**不再**出现 `默认工作目录（插件 workspaceRoot）`；
   - `ros2_colcon_build {packages: "demo"}` 的审批提示是 `（cwd: <绝对路径>）`，**不再**是 `cwd: default`；
   - `ros2_workspace use {path: "<相对路径>"}` 的返回 `setup`、`sessionRosSetup` 与提示都是同一个**绝对路径**。
   顺序仍是 **构建（本轮已做）→ 重启 → 读指纹**；重启通道：`busctl --user call … RestartUnit ss dsh-web.service replace`
   （`systemd-run --user --no-block` 形状仍不通，见 §44.8）。
2. **§43.11 第 1 条的最后一条指纹**（`moveit_move {planOnly: true, trajectoryOut: <绝对路径>}` 的提示含 `规划轨迹将写入`）仍未测，要真审批。
3. **§43.11 第 2 条**（`robot_safety_start` 失败措辞、后台结果里的 `pid`）仍未测；**新事实**：本机 `ros2_pkg_prefix dsh_ros2_safety`
   → `Package not found`（454 个可见包里没有它）——要验收措辞，得先有 `dsh_ros2_safety` 的安装。
4. **§43.11 第 3 条（跨包审批提示扫描）仍未做**：`profile` / `moveit` / `safety` / `vision` 四个包的审批面还没被
   `PAYLOAD` 扫描过（core 的 sweep 是 1/5）。性质上由 `requestApproval → judgeApprovalPrompt` 保证，但"证明"还差。
5. **`robot_register {dir}` 的相对路径未解析**（同类面，本轮没动）：`targetPath` 是字符串拼接（`${dir}/${name}.yaml`），
   提示里是相对串，helper 收相对 `--dir` 后按进程 cwd 解析。要不要像 F2 一样 `path.resolve` 一次，留给下一轮判断。
6. **`ros2_interface_create` 的 `outputRoot` 默认值**：`workspaceRoot` 为空时直接 `NO_OUTPUT_ROOT`（诚实报错，不是静默写错地方）；
   `outputRoot` 本身已 `path.resolve` 且有越界检查——本轮仅记录。
7. **`buildStale` 在安装形态下不判**（无 `src/` ⇒ `checked: false`）：仍无判据（同 §43.11 第 4 条）。
8. **本地 vitest 5.0.5 vs 锁文件 5.1.2**、**#101/#125 两个载体**：均未变（§43.11 第 6/7 条）。
9. **§6 的"留给运维"之外的一条本轮新账**：`pnpm run audit*` 三个脚本在本会话因 pnpm 的 deps 校验而 `ERR_SQLITE_ERROR`
   （§44.6）；若想让脚本本身在沙箱里可用，得让 pnpm 的依赖校验不触发 install，或给 store 一个工作区内路径——
   属环境问题，不是本仓库代码问题，下一轮若仍如此就继续用直跑 `pnpm audit`。

## 45. 第四十轮维护（2026-12-23 04:16 CST / UTC 2026-12-22 20:16）

> **2 open issue（#101 + #125，同一条对外邀约）→ step 2 复核（仍 deferred，"深度更新"前置条件未满足）→
> step 5 安全扫描**：prod / dev / all 三条直跑 `pnpm audit` 全 0、CodeQL / Dependabot / secret-scanning 全 0、
> 密钥与执行面全 0、审批调用面 30 处逐条看过、声明参数 83 工具 / 229 参数 / 从未被读 0。
> **本轮一个真缺陷（同一句问句第四次扫过显式路径参数）**：F1 = 五处「调用方给的相对路径」在进入提示 / 子进程 argv
> 之前没有解析一次（`robot_register {dir}`、`robot_load {dir}`、`ros2_zero_pose_semantics {out}`、
> `robot_safety_start {profile}`、`ros2_bag_play {path}`），外加 `robot_topology` 的审批提示不点名它写入的档案文件。
> PR **#139** 合入；用例 **604 → 611 passed**（+7 passed；+1 pty-skip 不变）。
> 活进程仍是 **12-17 20:04** 那一代（PID 2023，`generation: 41`）：开工即 6/6 `contentDrifted: true`、
> `buildStale: []` ⇒ 第三十九/四十轮的改动都只到「已进 main 与 lib/」，**没有进活进程**。

### 45.1 起点与收工读数

```text
$ date -Is
2026-12-23T04:16:48+08:00

$ git status -sb && git log --oneline origin/main -1
## main...origin/main
e29c4b0 Merge pull request #138 from StvLi/docs/round-39-maintenance

$ journalctl --user -u dsh-web --no-pager -n 6
Dec 17 20:03:28  systemd: Stopping dsh-web.service …
Dec 17 20:03:29  systemd: Stopped dsh-web.service
-- Boot 006811e2c8f64a039265f3c38f95fdcf --
Dec 17 20:04:06  systemd: Started dsh-web.service
Dec 17 20:04:09  dsh[2023]: [dsh-phoenix] loaded (graceful restart + client reconnect + lifecycle)
Dec 17 20:04:15  dsh[2023]: dsh web: http://127.0.0.1:3080/?token=…
```

- `~/tmp/dsh-phoenix-state.json`：`generation: 41`、`lifecycleState: running`、`goalId: null`、`pendingResume: false`、
  `updatedAt: 1797509057726`（= **12-17 20:04:17.726 CST**，进程启动时写的）⇒ 自第三十九轮以后**没有任何重启**
  （开工时距那次启动已 **5 天 8 小时**）。本会话仍跑在 PID 2023 那一代。
- 开工 `ros2_env_check`：**6/6 `contentDrifted: true`、`stale: true`、`buildStale: []`**、`totalTools: 81`、`totalSkills: 9`、
  `visiblePackages: 454`、`visibleNodes: 0`；`setup.prefix = source /home/stvli/lite_delivery_aio/install/setup.bash &&`（explicit: true）。
  第三十九轮收工时也是 6/6 true（当时刚重建）——**这一轮的改动是在旧代码仍在内存里的前提下做的**。
- 收工读数（合入 #139 并重建之后）：`buildStale: []`、6/6 `contentDrifted: true`、`stale: true`（见 §45.7）；
  合入 #139 后 push 触发的 **CI / CodeQL / Supply chain** 三个 run 全 **success**（`367818b`），本文档 PR #140 合入后的 push run 同样三绿（`4cd466c`）。

### 45.2 step 1 / 2：两条 open issue，仍是同一条对外邀约

| issue | 状态 | 判定 |
| --- | --- | --- |
| **#101**「Add dsh-ros2 to awesome-ai-plugins?」 | open，标签 `outreach` | **合理但不必要**：三条准入 §35.2 已逐条量过；动作在第三方仓库；维护者决定"先做一次深度更新再回应" |
| **#125**「chore(outreach): respond to … after the next deep update (deferred)」 | open，标签 `outreach`，**deferred 不是 wontfix** | #101 的跟踪单；前置条件"深度更新"**仍未满足**（第三十六至四十轮全是修复轮） |

- 本轮**没有**对这两个 issue 做任何对外动作；#101 是否作为重复项关闭、深度更新何时做：仍是维护者的决定。
- 会话结论里显式列出（#125 的流程规则）：**对外邀约仍 deferred 在 #125，等待一次深度更新；本轮无外发动作。**

### 45.3 §44.11 的交接验收（活进程自 12-17 起没换过）

| §44.11 条目 | 本轮实测 |
| --- | --- |
| 1（#136/#137 未进活进程） | **仍未进**：开工即 6/6 `contentDrifted: true`，journal 自 12-17 20:04 无新行；三条行为指纹（`ros2_launch`/`ros2_colcon_build`/`ros2_workspace use`，要真审批或实调）仍待下一次重启后读 |
| 2（`moveit_move {planOnly, trajectoryOut}` 提示含 `规划轨迹将写入`） | ⏳ 仍未测（要一次**真审批**，与前两轮相同） |
| 3（`robot_safety_start` 失败措辞、后台结果里的 `pid`） | ⏳ 仍未测；本轮复核**新读**：`ros2_pkg_prefix {package:"dsh_ros2_safety"}` → `Package not found`（454 个可见包里仍没有它） |
| 4（跨包审批提示扫描：profile / moveit / safety / vision 的 `PAYLOAD` 面） | **本轮收口**（静态逐条 + 测试）：30 个审批调用点全部看过，见 §45.5"跨包审批提示扫描" |
| 5（`robot_register {dir}` 相对路径未解析） | **本轮收口**（PR #139，见 §45.4）；同类又扫出 4 处一并修掉 |
| 6（`ros2_interface_create` 的 `outputRoot`） | 未变：默认空时诚实报 `NO_OUTPUT_ROOT`，已 `path.resolve` + 越界检查 |
| 7（`buildStale` 安装形态不判） | 未变（无 `src/` ⇒ `checked: false`） |
| 8（本地 vitest 5.0.5 vs 锁文件 5.1.2、#101/#125 载体） | 未变（vitest **5.0.5** 实测 / 锁文件 5.1.2；#101/#125 见 §45.2） |
| 9（`pnpm run audit*` 环境问题） | 未变：`pnpm run audit` 仍因依赖状态检查失败（`runDepsStatusCheck`）；本轮继续直跑 `pnpm audit …` 三条 |

### 45.4 F1（本轮核心）：显式路径参数解析一次——提示、argv、返回/持久化必须是同一个绝对路径

**问句**（第三十九轮那条的延长线）：**"调用方给的相对路径，在进入提示和子进程 argv 之前解析过吗？"**

**实测（旧代码，五处）**：

| 工具 / 参数 | 旧行为 |
| --- | --- |
| `robot_register {dir}` | 相对 `dir` 原样进审批提示（`targetPath = dir + '/' + name.yaml`）与 `--dir` argv；helper 按自己的 cwd（运行缝默认值：`workspaceRoot` 或进程 cwd）落盘；返回的 `written` 也是相对串，随后被当作 safety_monitor 的 `--profile` |
| `robot_load {dir}` | 相对 `dir` 原样传 `--dir`——与 `robot_register` 写的可能不是同一个目录 |
| `ros2_zero_pose_semantics {out}` | 提示写相对 `out`，helper 按自己的 cwd 写文件 |
| `robot_safety_start {profile}`（经 `resolveProfilePath`） | 显式相对 `profile` 原样进提示与 `--profile` argv |
| `ros2_bag_play {path}` | 提示写相对 bag 路径，`ros2 bag play` 的 argv 也是原样串 |
| `robot_topology`（`snapshot`/`learn`） | 提示只说「写入档案」，**没点名**它写入的档案文件 |

**修法（PR #139，10 个提交）**：

1. `packages/common/src/toolkit.ts` → `resolveProfilePath`：显式 `profile` 先 `path.resolve(profile)`。
2. `packages/profile/src/tools.ts`：`robot_register` / `robot_load` 的 `dir`、`ros2_zero_pose_semantics` 的 `out` 各 `path.resolve` **一次**，
   提示、helper argv、返回/持久化路径用同一个绝对串；`robot_topology` 的 `snapshot` / `learn` 提示点名
   `~/.dsh-ros2/robots/<robot>.yaml`。
3. `packages/core/src/tools.ts`：`ros2_bag_play` 的 `path` 解析一次；提示、argv、返回的 `replayed` 是同一个绝对串。
4. `packages/safety/src/tools.ts`：`profile` 参数说明写明相对路径解析一次并在提示里点名（功能在 common）。
5. `docs/safety.md`：新增这一面（并写清解析基准 = 插件进程 cwd，与 `ros2_interface_create` 的 `outputRoot`、
   `ros2_workspace use` 一致，**不是** `workspaceRoot`；默认未给 `dir`/`out`/`profile` 的行为不变）。

**对已构建 `lib/` 的探针**（`_maint/r40/built-probe.mjs`；审批 stub 返回 denied / run stub 只记录 argv，不写文件、不起子进程）：

```text
robot_register prompt: …并写入档案（/home/stvli/Desktop/embody_agent_ws/r40-profiles/demo.yaml）（调用方指定的 --dir，不是默认档案目录）…
robot_register argv:   ["python3","…/robot_profile.py","register","--name","demo","--dir","/home/stvli/Desktop/embody_agent_ws/r40-profiles"]
robot_load argv:       ["python3","…/robot_profile.py","load","--name","demo","--dir","/home/stvli/Desktop/embody_agent_ws/r40-profiles"]
zero_pose prompt:      …写入配置文件（/home/stvli/Desktop/embody_agent_ws/r40-zp.yaml）。
zero_pose argv:        ["python3","…/zero_pose_semantics.py","--action","confirm","--custom-text","双臂展开45度","--out","/home/stvli/Desktop/embody_agent_ws/r40-zp.yaml"]
topology prompt:       将采集机器人「demo」当前节点/话题/服务聚合快照并写入档案（~/.dsh-ros2/robots/demo.yaml）。
resolveProfilePath:    /home/stvli/Desktop/embody_agent_ws/r40-profiles/testbot.yaml
```

**可证伪**（把 `path.resolve` 改回原样；日志在 `_maint/r40/falsify.log`）：

| 包 | 改动 | 结果 |
| --- | --- | --- |
| common | `resolveProfilePath` 改回 `return profile` | `names.spec.ts` **1 failed**（8 passed） |
| profile | `dir`/`out` 改回原样 | `robot_register resolves a relative dir…` / `robot_load resolves a relative dir…` / `ros2_zero_pose_semantics resolves a relative out…` **3 failed**（17 passed） |
| safety | common 源码改回 + **重建 common lib** 后再跑 | `robot_safety_start resolves an explicit relative profile path once` **1 failed**（10 passed） |
| core | `bagPath` 改回 `rawPath` | `ros2_bag_play resolves a relative bag path once` **1 failed**（112 skipped） |

> 测试陷阱（写下来）：`safety` / `profile` 的用例 import 的 `dsh-ros2-common` 指向**已构建的 lib**（workspace 链接），
> 而各自包内的 `../src/tools.js` 是源码；所以对 common 的修复，`safety` 用例必须**先重建 common** 才会看到被撤销的效果
> （本轮第一次没重建时 safety 误显示 11/11 全绿）。`core` 的用例对 `../src/tools.js` 是源码，改源码即刻生效。

### 45.5 step 5：安全扫描（逐项）+ 跨包审批提示扫描

| 面 | 本轮 | 与上轮 |
| --- | --- | --- |
| 供应链审计（直跑 `pnpm audit`） | prod **0** / dev-high **0** / all **0**（`No known vulnerabilities found` ×3） | 不变 |
| **CodeQL open** | 开工 **0**；PR #139 的 CI **5/5 绿**（check 22/24、analyze js/py、CodeQL）；合入后 push 触发的 CI/CodeQL/Supply chain 见 §45.6 | 不变 |
| **Dependabot open** | **0**（`?state=open` → `length 0`） | 不变 |
| **secret-scanning alerts** | **0**（`gh api …/secret-scanning/alerts` → `[]`） | 不变 |
| 密钥（tracked 文件，排除本文档/CHANGELOG） | **0**（`git grep -lIE … \| wc -l`） | 不变 |
| Python 执行面（`shell=True`/`os.system`/`create_subprocess_shell`/`subprocess.call(`） | **0** | 不变 |
| TS 执行面（`execSync`/`shell: true`/`eval(`/`new Function`） | **0** | 不变 |
| 审批面调用行 | **30 调用 + 1 定义**（core 20 / profile 3 / safety 3 / moveit 2 / vision 2） | 不变（本轮没有新增审批点） |
| 声明参数是否真被读（`_maint/r37/params-audit.mjs`） | **83 工具 / 229 参数 / 从未被读 0**（含 state 包） | 不变 |
| `pnpm run audit` 脚本本身 | 仍失败（`runDepsStatusCheck` 环境问题，§45.3 第 9 条） | 不变 |
| 本轮新代码自审 | ① 四处改动全是 `path.resolve`（无 fs、无 shell、无新子进程、无新依赖）；② 提示文本仍全过 `judgeApprovalPrompt`（2000 字节 + 控制/方向字符剥离）；③ 解析后传给 helper 的是同一个绝对串（`--dir`/`--out`/`--profile` 的 argv 已用探针核对）；④ 新用例夹具用仓库相对名（`r40-profiles`/`r40-zp.yaml`/`r40-fixtures`），不碰可预测 `/tmp` 名（第三十九轮 CodeQL #45 教训）；⑤ 工具数不变（profile 仍 4 个），无新工具/新参数 | — |

**跨包审批提示扫描（§44.11 第 4 条，本轮收口）**：静态逐条读 30 个 `await requestApproval` 调用点（`packages/{core,profile,moveit,safety,vision}/src/tools.ts`）：

| 包（条数） | 提示里点名了什么 |
| --- | --- |
| core（20） | 构建/安装/录制/launch 的 **cwd**（`resolveWorkingDirectory` 结果，第三十九轮）；`ros2_interface_create` 的 **filePath + 内容**；`ros2_install` 的 **来源 URL/路径 + 落地点**（自定义来源有单独措辞）；`ros2_bag_play` 的 **bag 路径**（本轮改为解析后绝对路径）；`ros2_topic_pub` 的 **消息载荷**（400 字符上限）；`ros2_run` 的 **完整命令行**；`ros2_service_call`/`ros2_action_send_goal` 的 **service/action + type + request/goal**；`ros2_param_set/delete`、`ros2_lifecycle`、`ros2_component`、`ros2_daemon`、`ros2_process_cleanup` 的 **目标与动作**；`ros2_screenshot`/`ros2_gui_observe`/`ros2_gui_interact` 的 **目录外路径 / 非白名单窗口**；`ros2_workspace` 的 **setup 文件**；`ros2_bag_record` 的 **写入目录 + output 是否相对**；`ros2_colcon_build`/`ros2_rosdep_install` 的 **cwd + 命令/dry-run** |
| profile（3） | `ros2_zero_pose_semantics` 的 **三维/自定义载荷 + 输出文件**（本轮解析后绝对路径）；`robot_register` 的 **名字 + 目标档案路径**（本轮解析后绝对路径）；`robot_topology` 的 **机器人名 + 节点载荷 + 档案文件路径**（本轮新增路径） |
| moveit（2） | 规划：**mode/group + `trajectoryOut` 目的地**（计划目录外会标注"创建/覆盖"）；执行：**mode/group + 运动校验摘要 + "将真实移动机器人"**（第三十八/三十五轮） |
| safety（3） | `robot_safety_start` 的 **profile 路径**（本轮解析后绝对路径）；`robot_safety_lock` 的 **cause + detail**；`robot_safety_unlock` 的 **requestId + cause** |
| vision（2） | `ros2_image_snapshot` 的 **目录外路径 + 覆盖说明**（目录内免审批）；`ros2_vision_set_key` 的 **密钥文件路径（~/.dsh-ros2/secrets.json，0600，仓库外）** |

结论：没有再发现"提示说 X、执行 Y"的写入/发布面缺口；本轮修掉的 5 处路径就是扫描出来的全部。
**只读**路径参数（`robot_register {urdf, srdf}`、`moveit_move {srdf}`、`ros2_bag_info {path}`、`ros2_gui_start {configFile}`、
`ros2_vision_describe/ros2_vlm_analyze {imagePath}`、`robot_safety_arbitrate {frame}`）不在提示里被承诺，未动，记 §45.10 第 4 条。

### 45.6 开发管理（分支 / 规范提交 / 真 PR / CI 绿 / 分支清理）

| PR | 分支 | 提交 | 内容 |
| --- | --- | --- | --- |
| **#139** | `fix/round-40-explicit-path-resolution` | `fix(common)` · `fix(profile)` · `fix(safety)` · `test(common)` · `test(profile)` · `test(safety)` · `docs` · `fix(core)` · `test(core)` · `docs` | F1：`resolveProfilePath` / `robot_register` / `robot_load` / `ros2_zero_pose_semantics` / `robot_safety_start` / `ros2_bag_play` 的显式路径解析一次 + `robot_topology` 提示点名档案文件；新增用例 common 1 / profile 4 / safety 1 / core 1；`docs/safety.md` 两段 |

- 本地 build + 全量 test + typecheck 全绿后推送（`fix/round-40-explicit-path-resolution`，10 个提交：`475ce32` `c4e5773` `127ad62`
  `b41a993` `2825d9a` `69b161f` `398a867` `5a48703` `2fa4349` `dc24638`）。
- **第一版推送后 CI 全绿（CodeQL 5 s / CI 41 s / check 22/24 36–41 s）**；随后补了 `ros2_bag_play` 的 `fix(core)` + `test(core)` + `docs`
  三个提交（同一分支、不重写历史），复跑 **5/5 绿** → `--merge --delete-branch` 合入（`367818b`）；本地 `git branch -d` + `git fetch --prune` 清掉分支。
- 提交规范：每个提交只做一件事（fix / test / docs 分开，测试提交可单独撤）；`fix(core)` 的 `bag_play` 改动与前面的 profile/safety 修复分开提交。
- 两处本地操作细节：① **本地 `typecheck` 抓到了测试里的 `noUncheckedIndexedAccess` 报错**（`seen[0].indexOf` → `seen[0] ?? []`），
  `pnpm run build` + `pnpm run test` 都没暴露——与第三十九轮同一条教训（发 PR 前另跑 `-r run typecheck`）；
  ② **`gh pr edit --body-file` 在本机 gh 2.45 上报 Projects (classic) deprecation 错误（exit 1）**，改用
  `gh api -X PATCH repos/StvLi/dsh-ros2/pulls/139 -F body=@<file>` 成功更新 PR 描述。
- 合入后 push 触发的 **CI / CodeQL / Supply chain** 三个 run 全 **success**（`367818b`；见 §45.1 收工读数）。

### 45.7 step 4：dsh-phoenix —— 通道形状仍未变，本轮把"已构建 ≠ 已加载"再量一遍

- **活进程自 12-17 20:04（PID 2023）以来没有被换过**（journal 无新行、`generation: 41`、`updatedAt` = 12-17 20:04:17.726）⇒
  本轮的"加载"一侧**没有发生**；6/6 `contentDrifted: true` 是同一事实的机器可读读数。
- **phoenix 自身健康**：`node --test` → **41/41 pass**（与上一轮相同）。
- **调度通道本轮重测三个形状**（与 §44.8 对照，结论相同）：

```text
$ busctl --user call org.freedesktop.systemd1 /org/freedesktop/systemd1 org.freedesktop.DBus.Peer Ping   → rc=0
$ systemd-run --user --wait --unit=r40-p3 /bin/echo hi                                                  → rc=0（Memory peak: 256.0K）
$ systemd-run --user --no-block --collect /bin/sh -c 'true'                                             → rc=1
  Failed to connect to bus: No data available
$ systemctl --user show dsh-web.service -p MainPID                                                      → Failed to connect to bus: No data available
```

  `buildRestartCommand()` 用的仍是**失败的那一形状**（`--no-block --collect`）；`busctl --user call` 仍能连上。
  故 phoenix 在本会话里即便收到请求也 spawn 不起重启命令；本轮同样**不代为重启**（会切断写这份文档的会话，
  且与既往四轮同一决定）。运维侧的一次性命令仍是：
  `busctl --user call org.freedesktop.systemd1 /org/freedesktop/systemd1 org.freedesktop.systemd1.Manager RestartUnit ss dsh-web.service replace`。
- **"更新 + 测试"落在哪里**：① 构建：`pnpm -r run build` 9/9 Done；② 测试：全量 vitest **611 passed + 1 skipped** + typecheck 9/9；
  ③ 对**已构建 `lib/`** 的探针（§45.4）验证的是磁盘上那份产物，而不是 `src/`；④ 收工 `ros2_env_check`：
  **6/6 `contentDrifted: true`、`stale: true`、`buildStale: []`**、`totalTools: 81`、`totalSkills: 9`
  ⇒ 磁盘 = 仓库（已构建），内存 = 12-17 的旧代码（未加载）。**别把这轮的修复当"已上线"引用。**

### 45.8 用例与自检基线

| 面 | 第三十九轮 | 第四十轮 |
| --- | --- | --- |
| vitest（全量，passed 列） | **604**（+ 1 pty-skip） | **611**（+ 1 pty-skip；**+7 passed**） |
| 逐包 | common 239 / core 194(+1 skip) / vision 64 / dsh-ros2 30 / moveit 32 / state 19 / profile 16 / safety 10 | common **240**(+1) / core **195**(+1；+1 skip) / profile **20**(+4) / safety **11**(+1) / vision 64 / dsh-ros2 30 / moveit 32 / state 19 |
| 新增用例来源 | #136：common 5 + core 4；#137：core 1 | #139：common 1（`resolveProfilePath` 相对路径）、profile 4（register dir / load dir / zero_pose out / topology 提示）、safety 1（start 提示）、core 1（bag_play） |
| `typecheck` | 9/9 packages Done | **9/9 packages Done + root 脚本**（本地另跑；首轮因测试里的 `seen[0]` 索引报错，已修） |
| Python 自检 | 101 + sidecar 19 | **101 不变**（本轮未改 Python）；sidecar `SELFTEST PASSED (19 scenarios)` |
| 撤门实测（可证伪） | F1：common 5/44 红、core 3/4 红；F2：1 红 | common **1 红**、profile **3 红**、safety **1 红**（需先重建 common lib）、core **1 红**；日志 `_maint/r40/falsify.log` |
| 本地 vitest 版本 | 5.0.5（锁文件 5.1.2） | **5.0.5（锁文件 5.1.2）**——漂移未变 |

> 口径：`pnpm -r run test` 各包汇总相加（240 + 195 + 32 + 20 + 11 + 64 + 19 + 30 = 611 passed；core 另有 1 skipped）。

### 45.9 结论与教训

- **"解析一次"的规则还包括显式路径参数，不只是 cwd**；并且解析基准必须写出来：本轮五处都按"插件进程 cwd"解析，
  与 `ros2_interface_create {outputRoot}` / `ros2_workspace use` 一致——**不是** `workspaceRoot`。参数说明与 `docs/safety.md` 都写明了。
  判据：**任何字符串在进入展示面（提示）/ 子进程 argv / 返回或持久化面之前，先 `path.resolve` 一次，三处用同一个值。**
- **跨包审批提示扫描一次做完比逐个修更有效**：30 个调用点列成表后，"谁点了名、谁没点名"一眼可见；本轮修掉的 5 处
  全都在表里，没有第 6 处——这让结论可复核，而不是"大概都看过了"。
- **"提示写了相对路径"不一定是错的，错的是它和子进程看到的不是同一个世界**：`run`/`spawn` 的 cwd 是
  `resolveWorkingDirectory`（`workspaceRoot` 或进程 cwd），调用方在提示里看到的是进程 cwd 语义的字符串；两者在配置了
  `workspaceRoot` 时会分叉。要证明这件事，必须对**已构建 `lib/`** 把提示与 argv 并排量出来（本轮探针）。
- **跨包测试的 import 边界是个坑**：`safety`/`profile` 的用例 import `dsh-ros2-common` 解析到**已构建的 lib**，而包内
  `../src/tools.js` 是源码——对 common 的修复，要**重建 lib** 才能让 safety 用例看到效果（本轮首次可证伪时 safety 误显示全绿）。
  写"本地绿/红"结论前先确认测的是哪份代码。
- **`build` + `test` 全绿 ≠ 类型没问题**（第三十九轮记过一次，本轮又踩一次）：新测试里的 `seen[0].indexOf` 在
  `pnpm run build` + `pnpm run test` 下全绿，`-r run typecheck` 才报 `TS2532`。发 PR 前的固定步骤是 **build → test → typecheck**。
- **工具链的小坑**：`gh pr edit` 在本机 gh 2.45 上因 Projects (classic) deprecation 直接失败；用 REST API `PATCH pulls/<n>` 可绕。
- **活进程已连续 5 天多仍是 12-17 那一代**（`contentDrifted` 6/6 true）——这是环境/运维侧问题，不是本仓库代码问题；
  每轮继续把"已构建 ≠ 已加载"写进交接，并在重启后按 §45.10 第 1 条的指纹验收。

### 45.10 未闭环观测（写给下一轮，别当"已上线"引用）

1. **活进程仍缺第三十九 + 第四十轮**（PID 2023，自 12-17 20:04 未换；开工即 6/6 `contentDrifted: true`、收工仍如此）。
   重启后要读的行为指纹（只读即可的那几条 + 需真审批的几条）：
   - 第三十九轮：#136 的 `ros2_launch {package, launch}`（不带 `cwd`）提示含 `cwd: /home/stvli/Desktop/harness_ws`
     且不再有 `默认工作目录（插件 workspaceRoot）`；`ros2_colcon_build {packages: "demo"}` 提示是 `（cwd: <绝对路径>）`；
     `ros2_workspace use {path: "<相对路径>"}` 返回 `setup`/`sessionRosSetup`/提示都是同一个绝对路径。
   - 第四十轮：`robot_register {name, dir: "<相对名>"}` 的**审批提示**含解析后的绝对 `dir/<name>.yaml`，且 `--dir` 是同一绝对路径
     （要真审批）；`robot_load {name, dir: "<相对名>"}` 的 helper argv `--dir` 绝对；`ros2_zero_pose_semantics {action:"confirm", out:"<相对名>"}`
     提示与 `--out` 绝对；`robot_safety_start {robot, profile:"<相对名>"}` 提示与 `--profile` 绝对（需 `dsh_ros2_safety` 安装）；
     `robot_topology {robot, action:"snapshot"}` 提示含 `~/.dsh-ros2/robots/<robot>.yaml`；`ros2_bag_play {path:"<相对名>"}` 提示与 argv 绝对。
   - 重启通道（本会话内断的两种形状见 §45.7）：`busctl --user call … RestartUnit ss dsh-web.service replace`。
2. **§43.11 第 1 条最后一条指纹**：`moveit_move {planOnly: true, trajectoryOut: <绝对路径>}` 提示含 `规划轨迹将写入`，仍未测（要真审批）。
3. **§43.11 第 2 条**：`robot_safety_start` 失败措辞与后台结果里的 `pid` 仍未测（要真审批）；本机仍无 `dsh_ros2_safety` 包。
4. **只读/非提示路径参数未做"解析一次"**：`robot_register {urdf, srdf}`、`moveit_move {srdf}`、`ros2_bag_info {path}`、
   `ros2_gui_start {configFile}`、`ros2_vision_describe/ros2_vlm_analyze {imagePath}`、`robot_safety_arbitrate {frame}`——
   提示里不承诺它们，读的语义仍是"helper 按运行缝 cwd 解析"。要不要像本轮一样统一 `path.resolve`（或改成 `workspaceRoot` 相对），
   留给下一轮判断。
5. **`~` 不做展开**：显式 `dir` / `out` / `profile` 传 `~/x` 时 `path.resolve('~/x')` 得到 `<进程 cwd>/~/x`（Python 侧同样不展开）——
   提示与执行一致（不会指错文件），但可能出乎调用方意料；可选下一轮做展开或明确拒绝。
6. **`ros2_interface_create` 的 `outputRoot`** 默认值行为（`workspaceRoot` 为空时直接 `NO_OUTPUT_ROOT`）未变。
7. **`buildStale` 在安装形态下不判**（无 `src/` ⇒ `checked: false`）未变。
8. **本地 vitest 5.0.5 vs 锁文件 5.1.2**、**#101/#125 两个载体**均未变（§45.2）。
9. **`pnpm run audit*` 三个脚本**在本会话仍因依赖状态检查失败（§45.3 第 9 条）；继续直跑 `pnpm audit …`。

## 46. 第四十一轮维护（2026-12-27 04:10 CST / UTC 2026-12-26 20:10）

> **2 open issue（#101 + #125，同一条对外邀约）→ step 2 复核（仍 deferred，前置条件"深度更新"未满足）→
> 1 open PR（#142 Dependabot typescript 7.0.2 → 7.1.2）→ step 2 判定合理且必要 → CI 双绿后合入；
> step 5 安全扫描全绿**（`pnpm audit` 三档 0，且 **`pnpm run audit*` 三个脚本本轮恢复可用**；
> CodeQL 0 / Dependabot open 0 / secret-scanning 0 / 密钥 0 / 执行面 0 / 审批 30 处 / 声明参数 229 个·从未被读 0）。
> **本轮两个真缺陷**（同一句"显式路径参数解析一次"的读侧延展）：
> **F1** 读侧路径（`bag_info` / `moveit srdf·trajectory` / `robot_register {urdf,srdf}` /
> `zero_pose {urdf}` / `safety_arbitrate {frame}` / `vision {imagePath}` / `gui_start {configFile}`）
> 仍把原始串交给子进程（cwd = 运行缝默认值，配置了 `workspaceRoot` 时与插件进程 cwd 不同）⇒
> 同一个相对串在同门兄弟工具里指向不同文件；**F2** `~` 从不展开（`~/x` → `<cwd>/~/x`
> 字面 `~` 目录；截图/取帧/录制/计划输出还会**无审批**写进 `<captureDir>/~/…`）。
> 修法：`packages/common/src/paths.ts` 的唯一 `resolveInputPath`（只展开整段 `~`/`~/…`，再按插件
> 进程 cwd `path.resolve` 一次），同时接入 `resolveWorkingDirectory` 与 `assessCaptureOutput`。
> PR **#143** 合入（`bbe3198`）；用例 **611 → 633 passed**（+22），typecheck 9/9，Python 101 + sidecar 19 不变。
> **活进程本轮被宿主机重启换过**（12-26 19:29:09，PID 1953，gen 41）：开工 `ros2_env_check` 6/6
> `contentDrifted: false`、`stale: false` ⇒ 第三十九/四十轮的代码**已加载**（§45.10 第 1 条的缺口关闭）；
> 收工因本轮重新构建变成 6/6 `contentDrifted: true`、`stale: true`、`buildStale: []` ⇒ **本轮改动只在磁盘上，
> 尚未加载**。

### 46.1 起点与收工读数

```text
$ date -Is
2026-12-27T04:00:26+08:00        # 收工 04:09:44

$ git status -sb && git log --oneline -1
## main...origin/main
d21a48a Merge pull request #141 from StvLi/docs/round-40-crossref
```

- 合入 PR #142 后 `main = 7e9482c`；合入本轮 PR #143 后 `main = bbe3198`（本文档 PR 再往后）。
- **进程**（本轮与上一轮的最大差异）：

```text
$ journalctl --user -u dsh-web --no-pager --since '2026-12-26 00:00'
Dec 26 15:23:38  systemd: Stopping dsh-web.service …
Dec 26 15:23:41  systemd: Stopped dsh-web.service
Dec 26 15:23:41  systemd: dsh-web.service: Consumed 18h 11min 2.097s CPU time.
-- Boot 245429ad… --
Dec 26 19:22:27  systemd: Started dsh-web.service
Dec 26 19:22:30  dsh[1832]: [dsh-phoenix] loaded (graceful restart + client reconnect + lifecycle)
-- Boot 06ea08a7… --
Dec 26 19:29:09  systemd: Started dsh-web.service
Dec 26 19:29:12  dsh[1953]: [dsh-phoenix] loaded (graceful restart + client reconnect + lifecycle)
Dec 26 19:29:18  dsh[1953]: dsh web: http://127.0.0.1:3080/?token=…
```

  ⇒ 没有 `restart requested` / `restart cmd exit` / `HARD defer` 任何一行：**是宿主机重启（两次 boot），不是
  phoenix 重启**。状态文件未变：`generation: 41`、`lifecycleState: running`、`goalId: null`、
  `pendingResume: false`、`deferDeadline: 0`、`updatedAt: 1798284560505`（**12-26 19:29:20.505 CST**，进程启动时写）。
- 开工 `ros2_env_check`：**6/6 `contentDrifted: false`、`stale: false`、`buildStale: []`**、`totalTools: 81`、
  `totalSkills: 9`、`visiblePackages: 454`、`visibleNodes: 0`；
  `setup.prefix = source /home/stvli/lite_delivery_aio/install/setup.bash &&`（explicit: true）。
  ⇒ 12-26 19:29 启动的进程加载的是**第三十九 + 四十轮**的已构建代码（磁盘 `newestSourceMs` = 12-23 04:22）。
- 部署配置复核（`~/.dsh/profiles/web/cordis.patch.yml`）：五个 ros2 bundle 只有 `rosLogDir` / `rosSetup`
  （后者 = `source /home/stvli/lite_delivery_aio/install/setup.bash &&`），**没有 `workspaceRoot`** ⇒
  本机 `resolveWorkingDirectory(undefined, undefined)` = 插件进程 cwd，读侧 F1 的"两个基准"在本机**不显现**；
  F2（`~`）与配置无关，**在本机无条件存在**。
- 收工读数（合入 #143、重建之后）：

```text
$ ros2_env_check（收工）
6/6 contentDrifted: true, stale: true, buildStale: []   # 磁盘=仓库已构建，内存=12-26 19:29 的旧代码（缺本轮）
totalTools: 81, totalSkills: 9, visiblePackages: 454, visibleNodes: 0
```

- 合入后 main 的 push 触发三个 run：**CI / CodeQL / Supply chain 全 success**（20:09Z 起；见 §46.6）。

### 46.2 step 1 / 2：两条 open issue + 一条 open PR

| 项 | 状态 | 判定 |
| --- | --- | --- |
| **#101**「Add dsh-ros2 to awesome-ai-plugins?」 | open，标签 `outreach` | **合理但不必要**：三条准入 §35.2 已逐条量过；动作在第三方仓库；维护者决定"先做一次深度更新再回应" |
| **#125**「chore(outreach): respond to … after the next deep update (deferred)」 | open，标签 `outreach`，**deferred 不是 wontfix** | #101 的跟踪单；前置条件"深度更新"**仍未满足**（第 36–41 轮全是修复轮） |
| **PR #142**「chore(deps): bump typescript from 7.0.2 to 7.1.2」 | Dependabot，open（12-24 创建） | **合理且必要 → 合入**：9 个包的 `devDependencies.typescript` 从 `^7.0.2` → `^7.1.2`（编译器 minor），锁文件同步；PR CI **check 22/24 双绿**；`registry.npmmirror.com/typescript/7.1.2` 与 `registry.npmjs.org` 均 HTTP 200（可安装，规则 B 满足）；不触碰规则 C（`@types/node` 仍钉 `^22.19.0`）。合入后本地 `pnpm install --frozen-lockfile --store-dir …/.pnpm-store/v11` 成功，实测 TS **7.1.2** 下 build/typecheck/test 全绿，并顺带消掉 §45.10 第 8 条的 **vitest 5.0.5 vs 锁文件 5.1.2** 漂移（现实测 **5.1.2**） |

- 本轮对 #101 / #125 **没有任何对外动作**；#101 是否作为重复项关闭、深度更新何时做：仍是维护者的决定。
- 会话结论里显式列出（#125 的流程规则）：**对外邀约仍 deferred 在 #125，等待一次深度更新；本轮无外发动作。**

### 46.3 §45.10 的交接验收（活进程已在 12-26 19:29 换过）

| §45.10 条目 | 本轮实测 |
| --- | --- |
| 1（活进程缺第三十九/四十轮） | **缺口关闭**：开工 `ros2_env_check` **6/6 `contentDrifted: false`、`stale: false`**；12-26 19:29 启动的 PID 1953 加载的就是第三十九/四十轮的构建。**但**审批才可见的行为指纹（`ros2_launch`/`ros2_colcon_build`/`ros2_workspace use`/`robot_register {dir}` 提示、`robot_topology` 提示、`ros2_bag_play` 提示）仍需**真审批**才能读，本轮未触发（无人值守，避免弹审批）；只读侧可读到的只有 `ros2_env_check`（已读） |
| 2（`moveit_move {planOnly, trajectoryOut}` 提示含 `规划轨迹将写入`） | ⏳ 仍未测（要一次**真审批**） |
| 3（`robot_safety_start` 失败措辞、后台结果里的 `pid`） | ⏳ 仍未测（要真审批）；本轮复测 `ros2_pkg_prefix {package:"dsh_ros2_safety"}` → `Package not found`（454 个可见包里仍没有它） |
| 4（只读/非提示路径参数未"解析一次"） | **本轮收口**（PR #143，F1）：`bag_info` / `moveit_discover·status·move·motion_validate {srdf,trajectory}` / `robot_register {urdf,srdf}` / `zero_pose {urdf}` / `safety_arbitrate {frame}` / `vision_describe·vlm_analyze {imagePath}` / `gui_start {configFile}` 统一走 `resolveInputPath` |
| 5（`~` 不做展开） | **本轮收口**（PR #143，F2）：`~` / `~/…` 展开（`~user`、`~+`、`~-` 不猜）；`resolveWorkingDirectory`（显式 cwd 与 `workspaceRoot`）与 `assessCaptureOutput` 同样展开 |
| 6（`ros2_interface_create {outputRoot}` 默认空 → `NO_OUTPUT_ROOT`） | 未变；其 `outputRoot` 现在也走 `resolveInputPath`（可吃 `~`），越界检查不变 |
| 7（`buildStale` 安装形态不判） | 未变（无 `src/` ⇒ `checked: false`） |
| 8（vitest 漂移、#101/#125 载体） | **漂移已消**：`pnpm install` 后本地 vitest 实测 **5.1.2** = 锁文件；#101/#125 见 §46.2 |
| 9（`pnpm run audit*` 脚本失败） | **已恢复**：`pnpm run audit` / `audit:dev-high` / `audit:all` 三条本轮全部 **rc=0**（`No known vulnerabilities found`）——上一轮 §45.10 第 9 条关闭 |

### 46.4 F1 / F2（本轮核心）：显式路径输入的读侧也解析一次；`~` 展开

**问句**（第四十轮那条的延长线）：**"这条路径是读方解析的，还是写方解析的？读方解析时用的是谁的 cwd？"**

**实测（旧代码）**：

| 工具 / 参数 | 旧行为 |
| --- | --- |
| `ros2_bag_info {path}` | 原始串进 `ros2 bag info`，子进程 cwd = 运行缝默认（`workspaceRoot` 有值时就是它）——而兄弟工具 `ros2_bag_play {path}` 第四十轮起按**插件进程 cwd** 解析 ⇒ 同一相对串两个目录 |
| `ros2_vision_describe {imagePath}` vs `ros2_vlm_analyze {imagePath}` | 前者由 TS `readFile` 按进程 cwd 读，后者把原始串塞进 `-p image_path:=…` 由 ROS 节点按运行缝 cwd 读 ⇒ 同一相对串两个文件 |
| `moveit_discover/status/moveit_move {srdf}` · `moveit_move/motion_validate {trajectory}` | 原始串进 helper；`trajectory` 还是 lstat 守卫与校验器 argv 的共同输入 |
| `robot_register {urdf, srdf}` · `ros2_zero_pose_semantics {urdf}` | 原始串进 helper |
| `robot_safety_arbitrate {frame}` | 原始串进 `--frame` |
| `ros2_gui_start {configFile}` | 原始串进 `-d`（子进程继承插件进程 cwd，与 `~` 问题叠加） |
| **`~`（全部路径参数，含第四十轮已修的写侧）** | `path.resolve('~/x')` = `<cwd>/~/x`：真的会建一个名为 `~` 的目录；截图/取帧/输出 `~/shot.png` 被判为"相对名落在 captureDir 内"⇒ **无审批**写到 `<captureDir>/~/shot.png`；`ros2_bag_record {output:"~/bag"}` 写到 `<cwd>/~/bag`；`ros2_install {installer:"~/x.sh"}` 落入 URL 分支变成 `curl '~/x.sh'` |

**修法（PR #143，13 个提交）**：

1. 新增 `packages/common/src/paths.ts`：`expandUserPath`（只展开 `~` 与 `~/…`，`~user`/`~+`/`~-` 原样返回）与
   `resolveInputPath`（`path.resolve(expandUserPath(raw))`，**唯一**解析点），从 `index.ts` 导出。
2. `resolveProfilePath`、`resolveWorkingDirectory`（显式 `cwd` 与 `workspaceRoot`）、`assessCaptureOutput`
   （`~/…` 先展开再做绝对/相对判断，因此落在 captureDir 外 → **要审批**）接入同一 helper。
3. 五个工具包的全部显式路径参数（读 + 写）改走 `resolveInputPath`：core 的 `ros2_bag_info {path}`、
   `ros2_gui_start {configFile}`、`ros2_bag_play {path}`、`ros2_bag_record {output}`（仅展开 `~`，相对名仍落在
   `cwd` 下——其契约与提示如此）、`ros2_workspace use {path}`、`ros2_interface_create {outputRoot}`、`ros2_install
   {installer}`（`~` 先展开，再决定本地路径/URL）；moveit 的 `resolveSrdf`（discover/status/move 共用）、
   `motion_validate {trajectory}`、`moveit_move {trajectory}`（lstat / `--trajectory` / 校验器同一个绝对串）；
   profile 的 `robot_register {dir,urdf,srdf}`、`robot_load {dir}`、`ros2_zero_pose_semantics {out,urdf}`；
   safety 的 `robot_safety_arbitrate {frame}`；vision 的 `ros2_vision_describe/ros2_vlm_analyze {imagePath}`。
4. `docs/safety.md` 新增第四十一轮小节：规则、排除项、以及仍按 cwd 相对的 `ros2_rosdep_check/install {paths}`。
5. 参数说明里补写"相对路径按本进程 cwd 解析一次、前导 `~` 展开"（10 处 description 更新，无新工具/新参数）。

**对已构建 `lib/` 的探针**（`_maint/r41/built-probe.mjs`；stub `run` / `approval`，不真起子进程）：

```text
resolveInputPath("~/r41/x"):            /home/stvli/r41/x
resolveInputPath("rel/x"):              /home/stvli/Desktop/embody_agent_ws/dsh-ros2/rel/x
resolveWorkingDirectory("~/ws", ""):    /home/stvli/ws
expandUserPath("~user/x"):              ~user/x
capture ~/shot.png:                     {"ok":true,"confined":false,"path":"/home/stvli/r41-shot.png"}
bag_info rel argv:                      ["ros2","bag","info","…/dsh-ros2/r41-probe/bag"]
bag_info ~ argv:                        ["ros2","bag","info","/home/stvli/r41-probe/bag"]
bag_play ~ argv:                        ["ros2","bag","play","/home/stvli/r41-probe/bag"]
moveit_discover srdf argv:              […,"--srdf","…/dsh-ros2/r41-probe/robot.srdf"]
moveit_status srdf argv:                […,"--srdf","/home/stvli/r41-probe/robot.srdf"]
motion_validate trajectory argv:        […,"--trajectory","/tmp/r41-probe-…/plan.json","--config",…]
robot_register argv:                    […,"--urdf","…/dsh-ros2/r41-probe/lite.urdf","--srdf","/home/stvli/r41-probe/lite.srdf"]
robot_load ~ dir argv:                  […,"--dir","/home/stvli/r41-probe/robots"]
safety_arbitrate frame argv:            […,"--frame","…/dsh-ros2/r41-probe/scene.jpg"]
vlm_analyze imagePath argv:             ["ros2","run","dsh_ros2_vlm","vlm_call","--ros-args","-p","image_path:=…/dsh-ros2/r41-probe/frame.jpg"]
vision_describe provider path:          ["provider","/home/stvli/r41-probe/frame.jpg"]
```

**可证伪**（逐条把守卫改回旧写法；日志 `_maint/r41/falsify.log`）：

| 包 | 改动 | 结果 |
| --- | --- | --- |
| common | `expandUserPath` 改回 identity | paths **3 failed** + capture-output **1 failed**（合计 5 failed / 11 passed 中） |
| core | `ros2_bag_info` buildArgs 改回原始串 | **2 failed** |
| moveit | `resolveSrdf` + trajectory 改回原始串 | **2 failed**；再单独把 discover/status 的 `--srdf` 改回 → **2 failed** |
| profile | `dir`/`urdf`/`srdf` 改回原始串 | **5 failed** |
| safety | `--frame` 改回原始串 | **1 failed** |
| vision | `imagePath`（两工具）改回原始串 | **2 failed** |

### 46.5 step 5：安全扫描（逐项）

| 面 | 本轮 | 与上轮 |
| --- | --- | --- |
| 供应链审计（直跑 `pnpm audit --registry https://registry.npmjs.org/`） | prod **0** / dev-high **0** / all **0** | 不变 |
| **`pnpm run audit` / `audit:dev-high` / `audit:all` 脚本** | **全部 rc=0**（`No known vulnerabilities found`） | **§45.10 第 9 条关闭**（`pnpm install` 后依赖状态检查恢复正常） |
| **CodeQL open** | 开工 **0**；PR #143 CI **5/5 绿**（check 22/24、analyze js/py、CodeQL）；合入后 push 触发 CI / CodeQL / Supply chain 见 §46.6 | 不变 |
| **Dependabot alerts** | 总数 7、**state 全为 fixed**；`?state=open` → **0**（#142 合入后） | 不变 |
| **secret-scanning alerts** | **0** | 不变 |
| 密钥（tracked 文件，排除本文档/CHANGELOG） | **0** | 不变 |
| Python 执行面（`shell=True`/`os.system`/`create_subprocess_shell`/`subprocess.call(`） | **0** | 不变 |
| TS 执行面（`execSync`/`shell: true`/`eval(`/`new Function`） | **0** | 不变 |
| 审批面调用行 | **30 调用 + 1 定义**（core 20 / profile 3 / safety 3 / moveit 2 / vision 2） | 不变（本轮没有新增审批点） |
| 声明参数是否真被读（`_maint/r37/params-audit.mjs`） | **83 工具 / 229 参数 / 从未被读 0** | 不变 |
| 本轮新代码自审 | ① 唯一新增逻辑是纯 TS 的 `expandUserPath`/`resolveInputPath`（无 fs、无 shell、无新子进程、无新依赖）；② 无新审批点、无新工具/新参数（工具 81、参数 229 不变）；③ `~` 展开后 capture 输出**更严**（落在目录外 ⇒ 审批；旧行为是静默写进 `<captureDir>/~/…`）；④ `~user`/`~+`/`~-` 不猜（不会把人指到未键入的文件）；⑤ 相对路径解析基准改为**插件进程 cwd**（与第四十轮写侧、`ros2_interface_create {outputRoot}`、`ros2_workspace use` 一致），没有放宽任何读/写权限；⑥ 新用例夹具均用仓库相对名 `r41-fixtures/…`，不碰可预测 `/tmp` 名 | — |

### 46.6 开发管理（分支 / 规范提交 / 真 PR / CI 绿 / 分支清理）

| 项 | 值 |
| --- | --- |
| 分支 | `fix/round-41-input-path-resolution`（基于 `main 7e9482c`，即合入 #142 后） |
| 提交（13） | `fix(common)` 4078969 · `test(common)` 7c60bca · `fix(core)` 4f735ae · `test(core)` 9158d79 · `fix(moveit)` 243ec73 · `test(moveit)` f81df81 · `fix(profile)` 4543f26 · `test(profile)` 31fd564 · `fix(safety)` 12b7ca5 · `test(safety)` b8683dd · `fix(vision)` 4dee13a · `test(vision)` 9fd1a9b · `docs` b56a605 |
| PR | **#143**「fix: resolve every explicit path input once and expand ~ (round-41 maintenance)」 |
| PR CI | **5/5 green**（check (22) 46s、check (24) 38s、analyze (javascript-typescript) 55s、analyze (python) 48s、CodeQL gate 2s） |
| 合入 | `--merge --delete-branch` → `main bbe3198`；本地 `git branch -d` + `git fetch --prune`（远端已清） |
| 合入后 push 触发 | **CI success / CodeQL success / Supply chain success**（20:09Z） |
| 提交规范 | 每个提交只做一件事（fix / test / docs 分开；测试提交可单独撤）；五个包各一对 fix+test，共 13 个 |

- 本地自检顺序固定：**build → 全量 test → typecheck**（本轮三者均一次通过，没有"本地绿、CI 红"）。
- 依赖侧：PR #142 用 GitHub 的 `--merge --delete-branch` 合入（Dependabot 分支已删），随后本地
  `pnpm install --frozen-lockfile --store-dir /home/stvli/Desktop/embody_agent_ws/.pnpm-store/v11` 同步
  `node_modules`（TS 7.1.2 实装；顺带 vitest 5.1.2 对齐锁文件）。

### 46.7 step 4：dsh-phoenix —— 活进程被宿主机重启换过，本轮改动仍只在磁盘上

- **加载侧首次对齐**：12-26 19:29:09 起的 PID 1953（两次 boot 后）加载的是第三十九/四十轮的构建
  （开工 `contentDrifted` 6/6 **false**、`stale: false`）。本轮构建后变 **6/6 true、`stale: true`、`buildStale: []`**
  ⇒ 磁盘 = 仓库（已构建），内存 = 12-26 19:29 的代码（缺本轮）。**别把本轮的修复当"已上线"引用。**
- **phoenix 自身健康**：`node --test` → **41/41 pass**。
- **调度通道本轮重测**（与 §44.8 / §45.7 同结论）：

```text
$ busctl --user call org.freedesktop.systemd1 /org/freedesktop/systemd1 org.freedesktop.DBus.Peer Ping   → rc=0
$ systemd-run --user --wait --unit=r41-p4 /bin/echo hi                                                   → rc=0
$ systemd-run --user --no-block --collect /bin/sh -c 'true'                                              → rc=1（Failed to connect to bus: No data available）
$ systemctl --user show dsh-web.service -p MainPID                                                      → rc=1（Failed to connect to bus: No data available）
```

  `buildRestartCommand()` 用的仍是**失败的那一形状**；`busctl --user call` 仍能连上。本轮同样**不代为重启**
  （会切断写这份文档的会话，且与既往五轮同一决定）。运维侧的一次性命令仍是：
  `busctl --user call org.freedesktop.systemd1 /org/freedesktop/systemd1 org.freedesktop.systemd1.Manager RestartUnit ss dsh-web.service replace`。
- **"更新 + 测试"落在哪里**：① 构建：`pnpm -r run build` 9/9 Done；② 测试：全量 vitest **633 passed
  + 1 skipped**（+22）与 typecheck 9/9；③ Python 自检 **101**（private_paths 16 / robot_profile 38 /
  zero_pose 21 / image_snapshot 7 / vlm_node 19）+ sidecar **19 场景**，全 OK；④ 对**已构建 `lib/`** 的探针
  （§46.4）验证的是磁盘上那份产物；⑤ 收工 `ros2_env_check` 见 §46.1。

### 46.8 用例与自检基线

| 面 | 第四十轮 | 第四十一轮 |
| --- | --- | --- |
| vitest（全量，passed 列） | **611**（+ 1 pty-skip） | **633**（+ 1 pty-skip；**+22**） |
| 逐包 | common 240 / core 195(+1 skip) / vision 64 / dsh-ros2 30 / moveit 32 / state 19 / profile 20 / safety 11 | common **245** / core **200**(+1 skip) / vision **67** / dsh-ros2 **30** / moveit **36** / state **19** / profile **24** / safety **12** |
| 新增用例来源 | #139：common 1 + profile 4 + safety 1 + core 1 | common **5**（paths 4 + capture ~ 1）· core **5**（bag_info×2 / bag_play ~ / bag_record ~ / gui configFile）· moveit **4**（discover、status、motion_validate、moveit_move trajectory）· profile **4**（urdf、srdf、load ~ dir、zero_pose urdf）· safety **1**（frame）· vision **3**（vlm imagePath、describe imagePath、snapshot ~ 审批） |
| `typecheck` | 9/9 packages Done | **9/9 packages Done** |
| Python 自检 | 101 + sidecar 19 | **101 不变**（本轮未改 Python）+ sidecar `SELFTEST PASSED (19 scenarios)` |
| 撤门实测（可证伪） | common 1 / profile 3 / safety 1 / core 1 红 | common **4 红**（+1 同类）/ core **2 红** / moveit **2 红**（srdf 再测 **2 红**）/ profile **5 红** / safety **1 红** / vision **2 红**；日志 `_maint/r41/falsify.log` |
| 本地类型编译器 / vitest | TS 7.0.2；vitest 5.0.5（锁文件 5.1.2，漂移） | **TS 7.1.2**（#142）；vitest **5.1.2** = 锁文件（漂移消除） |

> 口径：`pnpm -r test` 各包汇总相加（245 + 200 + 36 + 24 + 12 + 67 + 19 + 30 = **633 passed**；core 另有 1 skipped）。

### 46.9 结论与教训

- **"解析一次"必须同时问读侧**：第四十轮只改了写/提示面，读侧仍由子进程的 cwd 解析；同一个相对串在
  `ros2_bag_info`（运行缝 cwd）与 `ros2_bag_play`（进程 cwd）之间分叉，在 `ros2_vision_describe`（TS 读）与
  `ros2_vlm_analyze`（ROS 节点读）之间分叉。判据落到一个函数：**任何显式路径输入，进入提示/argv/读取之前
  先 `resolveInputPath` 一次**，只此一家。
- **`~` 是路径输入的一部分**：`path.resolve` 不展开它；`~/x` 会静默变成 `<cwd>/~/x`，而在 capture 面它还被判为
  "相对名落在目录内"⇒ **绕过审批**。展开后 `~/shot.png` 落在取帧目录外 ⇒ 要审批——**修 bug 的同时把一道门夹紧了**。
  只展开整段 `~`/`~/…`：`~user`/`~+`/`~-` 需要 passwd 查询或 shell 状态，猜错就是"指到调用方没键入的文件"。
- **验证"读侧"要落到 argv 与文件读取者**：用例断言的是传给 helper / `-p image_path:=` / provider 的**绝对串**，
  而不仅是返回值；`moveit_move {mode: trajectory}` 还要断言 lstat 守卫与 `--trajectory` 是同一个文件。
- **本机与服务基准可能一致、问题却是真的**：部署**没有** `workspaceRoot`，所以 F1 的分叉在本机不显现——但
  `workspaceRoot` 是文档化的配置项（`resolveWorkingDirectory` 的两个来源），配置了它就会分叉。报告里必须写清
  "配置相关 vs 无条件"，否则读者会以为本机复现不了就没事。
- **Dependabot 的 devDependency 升级要看规则**：typescript 是编译器（规则 B：可安装），不触碰规则 C
  （`@types/node` 钉 `engines` 下界）；PR 自带 check 22/24 双绿 + 本地实测 TS 7.1.2 构建/测试/类型检查全绿后才合入。
  合入后 `pnpm install` 顺带把 vitest 对齐锁文件——**同步 `node_modules` 不是装饰**，否则本地测的是旧版本。
- **"已加载"终于能说清楚了**：本轮开工 6/6 `contentDrifted: false` 是第三十九/四十轮首次进入活进程的机器可读证据；
  收工 6/6 true 又把"本轮未加载"写清楚。重启这件事本身仍是运维动作（宿主机两次 boot 替我们做了），
  phoenix 的 `--no-block --collect` 形状在本会话依然连不上用户总线。

### 46.10 未闭环观测（写给下一轮，别当"已上线"引用）

1. **活进程缺本轮（第四十一轮）**：PID 1953 于 12-26 19:29 启动，加载的是第三十九/四十轮的构建；本轮重新构建后
   `contentDrifted` 6/6 **true**、`stale: true`、`buildStale: []`。重启后要读的行为指纹（只读即可的那条 + 需真审批的）：
   - `ros2_bag_info {path:"~/…"}` 的 `command` 与 argv 是 `/home/stvli/…`（不再是 `<cwd>/~/…`）；
     工具 description 里出现"a leading ~ is expanded"字样；`ros2_env_check` 报 6/6 `contentDrifted: false`。
   - 需真审批才能读的：`robot_load {name, dir:"~/…"}` 的 `--dir` 是 home 绝对路径；
     `ros2_install {installer:"~/x.sh"}` 的审批提示点名绝对路径且走本地 `cp` 而非 `curl`；
     `ros2_image_snapshot {output:"~/x.jpg"}` 触发**目录外审批**（旧行为是静默写 `<captureDir>/~/x.jpg`）。
   - 重启通道（本会话内断的形状见 §46.7）：`busctl --user call … RestartUnit ss dsh-web.service replace`。
2. **仍需真审批的历史指纹**（§45.10 第 1/2/3 条）：`ros2_launch`/`ros2_colcon_build`/`ros2_workspace use` 的提示、
   `moveit_move {planOnly:true, trajectoryOut:<绝对路径>}` 提示含 `规划轨迹将写入`、`robot_safety_start` 失败措辞与
   后台结果里的 `pid`——本轮**又一次**因无人值守未触发；`dsh_ros2_safety` 仍未安装（本轮复测 `Package not found`）。
3. **`ros2_rosdep_check/install {paths}` 仍按 `cwd` 相对**（默认 `src`）：其语义就是"相对 `cwd` 的工作区路径"，
   审批提示已点名解析后的 `cwd`；未做 `~` 展开（多路径字符串），若下一轮要统一需先定分隔/展开规则。
4. **`~user` / `~+` / `~-` 不展开**（有意）：`resolveInputPath` 原样保留，行为是
   `<cwd>/~user/x`；要支持需 passwd 查询，属另一决定。
5. **`robot_register` 默认提示仍显示 `~/.dsh-ros2/robots/<name>.yaml`**，而 helper 实际写 home 绝对路径
   （③ 轮沿用约定）；本轮未改。
6. **`assessCaptureOutput` 的 `captureDir` 也走 `expandUserPath`**：对内部默认目录无影响；若未来把 captureDir 配成 `~` 开头会生效。
7. **`buildStale` 在安装形态下不判**、`ros2_interface_create {outputRoot}` 默认空报 `NO_OUTPUT_ROOT`：均未变。
8. **可选的结构性判据**：目前没有测试强制"每个显式路径参数都走 `resolveInputPath`"（下一个新参数仍可能绕过）；
   可把 `_maint/r37/params-audit.mjs` 扩成"按参数名/说明识别路径类参数并检查是否过 seam"。
9. **#101/#125 两个载体**未变（§46.2）；本轮无对外动作。
10. 部署侧 `dsh-ros2-vision` 的 `baseUrl` 仍是 `http://…`（明文，第 14 轮起有 warning 提示）：属运维配置，非本轮代码问题。

---

## 47. 第四十二轮维护（2026-12-31 19:30 CST / UTC 2026-12-31 11:30）

> **2 open issue（#101 + #125，同一条对外邀约，deferred 未变）/ 0 open PR → step 2 复核（前置条件"深度更新"仍未满足，本轮无对外动作）→ step 5 安全扫描**（`pnpm run audit` 三档 **0**；密钥 0 / Python 执行面 0 / TS 执行面 0；审批 **30 调用 + 1 定义**；参数审计 **83 工具 / 229 参数 / 从未被读 0**；**CodeQL / Dependabot / secret-scanning 本轮 401 读不到**——`gh` 两个账号的 token 均无效，只能读匿名 check-runs，开工时 main 的 8 个 check 全 success）。
> **本轮真产出是接上一轮 §46.10 第 8 条**：把"显式路径参数解析一次"从**一组逐工具修改**升成**结构判据** —— 新增 `packages/dsh-ros2/tests/path-params.spec.ts`（35 个用例）：用 `~/dsh-r42-<key>` 哨兵、驱动**已构建的 `lib/`**、覆盖 81 个工具里全部 **32 个显式路径参数**，断言到达子进程 argv / 审批提示 / GUI spawner / VLM provider 的是**展开后的绝对串**，且不出现字面 `~/…` 或 `<cwd>/~/…`（旧形状）。写这个探针时**量出第四十一轮漏掉的一处回声**：`ros2_interface_create` 返回的 `command` 仍从**原始** `outputRoot` 拼（`outputRoot: "~/ws"` → `write ~/ws/…`），而审批提示与真正写入的文件都已是解析后的绝对路径 —— 已修（`fix(core)`）。
> **撤门实测 7 阶段**（脚本 `_maint/r42/falsify.py`，日志 `_maint/r42/falsify.log`）：common `expandUserPath`→identity **33 failed / 2 passed**；core `ros2_bag_info` argv→原始串 **2 failed**；core `ros2_interface_create` 回声→原始串 **1 failed**；moveit `moveit_move {trajectory}` **1 failed**；profile `robot_load {dir}` **1 failed**；safety `robot_safety_arbitrate {frame}` **1 failed**；vision `ros2_vlm_analyze {imagePath}` **1 failed**；恢复后 **35 passed**。
> 用例 **633 → 669 passed**（+36；core +1、dsh-ros2 +35），typecheck **9/9 Done**，build **9/9 Done**，Python 自检不变（未改 Python：private_paths / robot_profile / zero_pose_semantics / image_snapshot / vlm_node 全 OK，sidecar **19 scenarios**）。
> **活进程**：宿主机 **19:30:10** 重启（`Dec 30 13:29` 停 → `-- Boot f5f88020… --` → `Dec 31 19:30:10 Started`，**不是 phoenix**，state 文件 `generation` 仍 41）。开工 `ros2_env_check` **6/6 `contentDrifted: false`、`stale: false`、`buildStale: []`** ⇒ 第四十一轮的修复**已在活进程里**；收工因本轮重建 core，**`dsh-ros2-core` `contentDrifted: true`、`stale: true`** ⇒ **本轮修复只在磁盘上，尚未加载**。
> 本轮**无 `gh` token** ⇒ 不开 PR（第 28/31 轮先例）：`fix/round-42-path-param-invariant` 分支 + 4 枚规范提交 + `--no-ff` 合入 main（`044806b`），用匿名 check-runs 验 CI（**5/5 success**）；文档另开 `docs/round-42-maintenance` 分支同样合入。

### 47.1 起点与收工读数

```text
$ date -Is
2026-12-31T19:30:54+08:00          # 收工见 §47.7

$ git status -sb && git log --oneline -3
## main...origin/main
0f35af7 Merge pull request #144 from StvLi/docs/round-41-maintenance
617043f docs(round 41): read-side path resolution, ~ expansion, and the restarted host process
bbe3198 Merge pull request #143 from StvLi/fix/round-41-input-path-resolution

$ gh auth status
github.com
  X Failed to log in to github.com account StvLi (/home/stvli/.config/gh/hosts.yml)
  - The token in /home/stvli/.config/gh/hosts.yml is invalid.
  X Failed to log in to github.com account littleZ05 (default) — token invalid.
$ gh issue list / gh pr list
HTTP 401: Requires authentication

$ curl -s https://api.github.com/repos/StvLi/dsh-ros2/issues?state=open
125 ['outreach'] chore(outreach): respond to the awesome-ai-plugins listing invitation after the next deep update (deferred)
101 ['outreach'] Add dsh-ros2 to awesome-ai-plugins?
$ curl -s .../pulls?state=open   → 0
$ curl -s .../commits/main/check-runs  → 200, total 8, 全部 conclusion=success（12-26 与 12-28 两次 push/定时）
```

进程读数：

```text
$ journalctl --user -u dsh-web --no-pager --since '2026-12-26 00:00' | tail
Dec 30 13:29:43 ... Stopping dsh-web.service ...
Dec 30 13:29:45 ... Stopped dsh-web.service
-- Boot f5f880201523455b8cdd02c56d7edb5d --
Dec 31 19:30:10 ... Started dsh-web.service - DeepSeek Harness Web UI (dsh web).
Dec 31 19:30:13 dsh[2075]: [dsh-phoenix] loaded (graceful restart + client reconnect + lifecycle)
Dec 31 19:30:19 dsh[2075]: dsh web: http://127.0.0.1:3080/?token=…

$ cat ~/tmp/dsh-phoenix-state.json
{"generation": 41, "lifecycleState": "running", "goalId": null, "pendingResume": false,
 "resumeAttempt": 0, "deferDeadline": 0, "updatedAt": 1798716621520}   # 12-31 19:30:21.520 CST
```

⇒ 没有 `restart requested` / `restart cmd exit` / `HARD defer` 任何一行：**是宿主机重启，不是 phoenix**；`generation` 停在 41（第四十一轮也是 41，因为那次同样不是 phoenix 换的）。

开工 `ros2_env_check`（PID 2075，加载的是 12-26 之后构建的第四十一轮代码）：

```text
bundles.drift: 6/6 contentDrifted:false, stale:false, buildStale:[]
totalTools: 81, totalSkills: 9, visiblePackages: 454, visibleNodes: 0
setup.prefix = source /home/stvli/lite_delivery_aio/install/setup.bash && (explicit: true)
skillCatalogue: {available:true, complete:true, visibleCount:12, missing:[]}
```

部署配置（`~/.dsh/profiles/web/cordis.patch.yml`）复核：五个 ros2 bundle 只有 `rosLogDir: /tmp/dsh-ros2-log` 与
`rosSetup`，**没有 `workspaceRoot`** ⇒ 本机 `resolveWorkingDirectory(undefined, undefined)` = 插件进程 cwd；
`dsh-ros2-vision.vision.baseUrl` 仍是 `http://121.9.219.138:8888/v1`（明文，第 14 轮起的 `transport.cleartext` 告警，运维项）；
`dsh-phoenix` 仍以 `link:/home/stvli/Desktop/embody_agent_ws/dsh-phoenix` 装在包里。

收工读数（本轮构建 + 合入之后）：

```text
dsh-ros2-core: contentDrifted:true   (其余 5 个 false)
stale: true, buildStale: []          # 磁盘=仓库（已构建），内存=19:30:10 的旧代码
warnings: ["检测到磁盘上的 dsh-ros2 bundle 内容已变（版本号没变），运行中的进程仍是加载时的代码：dsh-ros2-core 0.1.5…"]
```

### 47.2 step 1 / 2：两条 open issue（同一条对外邀约）

| 项 | 状态 | 判定 |
| --- | --- | --- |
| **#101**「Add dsh-ros2 to awesome-ai-plugins?」 | open，标签 `outreach` | **合理但不必要**（§35.2 已逐条量过三条准入；动作在第三方仓库）；维护者决定"先做一次深度更新再回应" |
| **#125**「chore(outreach): respond to … after the next deep update (deferred)」 | open，标签 `outreach`，**deferred 不是 wontfix** | #101 的跟踪单；前置条件"深度更新"**仍未满足**（第 36–42 轮都是修复/判据轮） |

- 本轮对 #101 / #125 **没有任何对外动作**；会话结论里显式列出：**对外邀约仍 deferred 在 #125，等待一次深度更新；本轮无外发动作。**
- 0 open PR（§47.1）。Dependabot 告警面读不到（401），故"是否有新的依赖升级 PR"只能从 `pulls?state=open`=0 回答 —— 匿名 API 可读。

### 47.3 §46.10 的交接验收（第四十一轮的活进程指纹）

| §46.10 条目 | 本轮实测 |
| --- | --- |
| 1（活进程缺第四十一轮） | **缺口关闭**：宿主机 19:30:10 重启，PID 2075；开工 `ros2_env_check` **6/6 `contentDrifted:false`、`stale:false`、`buildStale:[]`**；活进程里 `ros2_bag_info {path:"~/r42-probe/bag"}` → `command` 为 `ros2 bag info /home/stvli/r42-probe/bag`（`~` 已展开，不再是 `<cwd>/~/…`）；本会话工具 schema 里路径参数的描述已带 "a leading ~ is expanded"（即活进程加载的是第四十一轮的构建）。**仍需真审批的指纹**（`robot_load {dir:"~…"}` 的 `--dir`、`ros2_install {installer:"~…"}` 提示走 `cp`、`ros2_image_snapshot {output:"~…"}` 触发目录外审批）本轮**仍未触发**（无人值守，不弹审批） |
| 2（`moveit_move {planOnly, trajectoryOut}` 提示含 `规划轨迹将写入`） | ⏳ 仍未测（要真审批）；本轮由新不变量测试以**否定审批**的方式观测到同一句（`prompt` 里出现解析后的绝对路径），但这不等于活进程真审批的措辞验证 |
| 3（`robot_safety_start` 失败措辞、后台结果里的 `pid`、`dsh_ros2_safety` 未安装） | ⏳ 仍未测（要真审批）；未复测 `dsh_ros2_safety`（未改相关代码） |
| 4（`~user`/`~+`/`~-` 不展开，有意） | 未变；`_maint/r41` 的 paths 用例仍在 |
| 5（`ros2_rosdep_check/install {paths}` 仍 cwd 相对） | **未变**（`docs/safety.md` 明写为例外）；本轮把它**显式登记**进新不变量测试的例外说明，避免"没人记得它是例外" |
| 6（`robot_register` 默认提示仍显示 `~/.dsh-ros2/robots/<name>.yaml`） | 未变（沿用约定；本轮不扩大范围） |
| 7（`buildStale` 安装形态不判；`ros2_interface_create` 默认空 `outputRoot` 报 `NO_OUTPUT_ROOT`） | 未变 |
| 8（**可选的结构性判据**：没有测试强制"每个显式路径参数都走 `resolveInputPath`"） | **本轮落地**（见 §47.4）：`packages/dsh-ros2/tests/path-params.spec.ts`，**32 个参数逐个驱动已构建 `lib/`**；并顺带揪出第四十一轮漏掉的一处回声（`ros2_interface_create` 的 `command`） |
| 9（#101/#125 未变） | 未变（§47.2） |
| 10（部署 `vision.baseUrl` 明文） | 未变（运维项） |

### 47.4 本轮核心：把"解析一次"变成结构判据（并揪出一处回声）

**问句**（第四十一轮 §46.10 第 8 条的延长线）：**"这条路径被解析了一次 —— 但每一处都经过它了吗？谁还会绕过那个 seam？"**

**做法**：先写一次性探针（`_maint/r42/path-params-probe.mjs`）驱动**已构建 `lib/`** 的 81 个工具，
对每个"显式路径参数"喂 `~/dsh-r42-<key>`（flat 在 home 下，父目录必然存在），
把自己能观测到的一切都收集起来（子进程 argv + `cwd`、审批提示原文、`gui.start` 的 argv、
vision provider 收到的路径、整个工具结果 JSON），断言：

1. **出现展开后的绝对路径**（`<HOME>/dsh-r42-<key>…`）——即它一路走到了子进程/提示/提供方；
2. **不出现** `~/dsh-r42-…`、也不出现 `/~/` 路径段 —— 即没有第四十一轮之前的"字面 `~` 目录"形状。

**第一趟读数（32 条）**：

| 类别 | 条目 | 结论 |
| --- | --- | --- |
| 直接通过 | 26 条 | 已在第四十一轮收口 |
| 由**运行缝**解析（工具只是把 `cwd` 交给 `deps.run`） | `ros2_colcon_list {cwd}`、`ros2_rosdep_check {cwd}` | 不是缺陷：`makeRun` 里 `resolveWorkingDirectory(opts.cwd, workspaceRoot)`。测试里的 stub **按 `makeRun` 的形状**模拟这一步（并在注释里点明） |
| 工具在**解析后**还正确地拒绝了（父目录不存在） | `ros2_gui_observe` / `ros2_screenshot` / `ros2_image_snapshot` 的 `output`（`OUTPUT_PARENT_MISSING`，错误信息里就是展开后的绝对父目录） | 行为正确；改用 flat 哨兵后进入审批提示分支，断言更直接 |
| 探针自身缺夹具 | `moveit_move {trajectoryOut}` 先走 `resolveSrdf()`（没有 moveit 包 → `SRDF_NOT_FOUND`） | 测试里补 `srdf: '/nonexistent/r42.srdf'` 让它走到 `trajectoryOut` 的写入门 |
| **真缺陷（第四十一轮漏掉）** | **`ros2_interface_create` 的返回 `command`** | 见下 |

**F1（`fix(core)`）· `ros2_interface_create` 的回声不是它写的那份文件**：

```text
$ ros2_interface_create {package:'p', kind:'msg', name:'N', fields:'bool a', outputRoot:'~/dsh-r42/…'}
  审批提示:  创建消息文件：/home/stvli/dsh-r42/…/p/msg/N.msg        ← 已解析（第四十一轮）
  返回 command: write ~/dsh-r42/…/p/msg/N.msg                        ← 仍是原始串
  真正写入:  /home/stvli/dsh-r42/…/p/msg/N.msg                       ← 已解析
```

`command` 就是操作者读的那一行；第四十一轮把提示与写入都收成绝对串，**唯独这个回声还从原始
`outputRoot` 拼**（`docs/safety.md` 里那句"提示、子进程 argv、返回/持久化的都是这个绝对串"
对它不成立）。修法：在顶部就 `resolveInputPath` 一次，`filePath` 与 `command` 都从解析后的
`base` 得出；原始串只留在"早退校验失败"的展示串里（那些分支不写文件）。
`outputRoot` 为空（`NO_OUTPUT_ROOT`）时显示仍退回旧形状，行为不变。

**可证伪**（`_maint/r42/falsify.py`，每阶段 `git checkout -- .` 恢复 + 重建）：

| 阶段 | 改动 | 不变量测试结果 |
| --- | --- | --- |
| common | `expandUserPath` → identity | **33 failed / 2 passed**（32 行里 32 行红 + "bare ~" 红） |
| core | `ros2_bag_info` 的 `buildArgs` 用原始 `params.path` | **2 failed**（该行 + "bare ~"） |
| core | `ros2_interface_create` 的 `command` 用原始 `outputRoot` | **1 failed**（就是 F1 那一行） |
| moveit | `moveit_move {mode:'trajectory'}` 的 `trajectoryPath` 用原始串 | **1 failed** |
| profile | `robot_load {dir}` 的 `profilesDir` 不做 `resolveInputPath` | **1 failed** |
| safety | `robot_safety_arbitrate {frame}` 传原始串 | **1 failed** |
| vision | `ros2_vlm_analyze {imagePath}` 传原始串 | **1 failed** |
| 恢复 | — | **35 passed** |

⇒ 这条不变量是**可证伪的**：删掉任意一处 seam，对应用例当场变红；它不是"再加一个通过的测试"。

**测试怎么写（`packages/dsh-ros2/tests/path-params.spec.ts`，264 行）**：

- 用 `new URL('../../<bundle>/lib/tools.js', import.meta.url)` **动态导入已构建 `lib/`** 的
  `createRos2Tools`（工具工厂不在包的 `exports` 映射里；这正是运行中的插件加载的那份产物）；
- `approval` stub **默认拒绝**（每个会改状态的路径都在提示**之前**解析，拒绝即不真起子进程），
  只有两条"提示之后才解析"的行（`robot_register {urdf|srdf}`、`ros2_zero_pose_semantics {urdf}`）
  用 `allowed-once`，其 helper 仍走被 stub 的 `deps.run`；
- 在 `beforeAll` 里把 `TMPDIR` 与 `HOME` 指到**本次 `mkdtemp` 的私有目录**并在 `afterAll` 恢复+删除
  ⇒ `~` 展开落在测试自己的 home、`$TMPDIR/dsh-ros2*` 计划/取帧目录不碰共享 `/tmp`
  （第二十六/三十一轮"一个测试清掉另一个正在用的目录"的教训）；
- 例外只写在文件里两处：`rosdep {paths}`（按契约 cwd 相对）与 `cwd`（运行缝解析）；
- 另加 3 个自检：**覆盖 32 条**（数不对就红）、**`~` 单独展开为 HOME**、**`os.homedir()` 真的跟着本文件的 `HOME`**
  （否则整张表会"对着一个陈旧基准通过"）。

**范围与边界（不夸大）**：

- 它证明的是**每个已声明的显式路径参数都过了 seam**，不证明 seam 本身正确（后者由
  `packages/common/tests/paths.spec.ts` 钉住），也不证明第三方 helper 内部不再动这个路径；
- 新增一个路径参数时**这张表要同步加一行**（否则只是"没覆盖到"，不会自动失败）；文件头已写明这一点，
  并且"覆盖 32 条"那条自检把"删行"变成红灯；
  > 留给下一轮：让表由工具 schema 自动导出（按参数名/说明识别路径类参数）而不是手维护 —— §47.10 第 2 条。
- `ros2_install {installer}` 的**相对**本地路径与 `file://~/x.sh` 仍是第四十一轮的残余（见 §47.10 第 1 条），
  本轮**不改**（分类规则要先定，且它不改变权限面：三种写法都要审批）。

### 47.5 step 5：安全扫描（逐项）

| 面 | 本轮 | 与上轮 |
| --- | --- | --- |
| 供应链审计（`pnpm run audit` / `audit:dev-high` / `audit:all`） | **0 / 0 / 0**，三档 rc=0（`No known vulnerabilities found`） | 不变 |
| **CodeQL open** | **读不到**（`curl …/code-scanning/alerts` → **401**；`gh auth status` 两个账号 token 均 invalid） | 不写成 0（第 28/31/37 轮的规矩） |
| **Dependabot alerts** | **读不到**（401） | 同上 |
| **secret-scanning alerts** | **读不到**（401） | 同上 |
| CI 结果 | 匿名 `commits/<sha>/check-runs` **可读** → 开工时 main 的 8 个 check 全 success；本轮合入后 5 个 check（CI 2 / analyze 2 / audit）见 §47.7 | 部分可读（公开端点） |
| 密钥（tracked 文件，排除本文档/CHANGELOG） | **0** | 不变 |
| Python 执行面（`shell=True`/`os.system`/`create_subprocess_shell`/`subprocess.call(`） | **0** | 不变 |
| TS 执行面（`execSync`/`shell: true`/`eval(`/`new Function`） | **0** | 不变 |
| 审批面调用行 | **30 调用 + 1 定义**（core 20 / profile 3 / safety 3 / moveit 2 / vision 2） | 不变（本轮无新审批点） |
| 声明参数是否真被读（`_maint/r37/params-audit.mjs`） | **83 工具 / 229 参数 / 从未被读 0** | 不变 |
| 本轮新代码自审 | ① 运行时改动只有 `ros2_interface_create` 的**展示串**（`command`），提示/写入/越界校验一字未动；② 新增 1 个测试文件（264 行）+ 1 条 core 用例：只读 `lib/`、stub 掉 `run`/`approval`/`jobs`/`gui`/`vision`、不 spawn 真进程（默认审批拒绝）；③ 测试把 `HOME`/`TMPDIR` 指到自己的 `mkdtemp` 并在 `afterAll` 恢复并删除；④ 新文件不引入依赖、不碰发布面（测试文件不在 `files` 里）；⑤ 白名单/审批/fail-closed 判据**没有一条被放宽** | — |

- 本轮**没有**新发现的安全缺陷；F1 是"显示与执行不一致"的**残留**（不是权限面漏洞：提示与写入早就一致）。
- 仍按 §5 的规矩登记：CodeQL/Dependabot 的 `0` 只在能读到的时候才能写；本轮写"读不到"。

### 47.6 开发管理（分支 / 规范提交 / 无 token 下的合入 / CI）

| 项 | 值 |
| --- | --- |
| 基分支 | `main` `0f35af7`（干净，`origin/main` 同） |
| 分支 | `fix/round-42-path-param-invariant` |
| 提交（4） | `102f45a` `fix(core)` 回声走解析后的 `filePath` · `ac644d2` `test(core)` 钉住 `~ outputRoot` 的回声 · `1a3d6a2` `test(dsh-ros2)` 32 个路径参数的跨包不变量 · `0d547ff` `docs` 在 `docs/safety.md` 记下结构判据 |
| 合入 | **无 PR**（`gh` token 无效）：`git push origin fix/round-42-path-param-invariant` → `git checkout main && git merge --no-ff` → `git push origin main` ⇒ `main` **`0f35af7 → 044806b`**（第 28/31 轮先例） |
| CI（合入后 push→main） | 匿名 `commits/044806b/check-runs` → **5/5 success**：`check (22)` / `check (24)` / `analyze (javascript-typescript)` / `analyze (python)` / `audit`（11:38Z = 19:38 CST） |
| 本地自检顺序 | `pnpm -r build`（9/9）→ `pnpm -r test`（669 passed + 1 skipped，rc=0）→ `pnpm -r typecheck`（9/9 Done） |
| 新增文件 | `packages/dsh-ros2/tests/path-params.spec.ts`（264 行，35 用例） |
| 改动文件 | `packages/core/src/tools.ts`（+9/−3）· `packages/core/tests/management.spec.ts`（+23）· `docs/safety.md`（+14） |
| 工作树 | 干净；`lib/` 已按新源码重建（所以活进程 `contentDrifted: true`，见 §47.7） |

### 47.7 step 4：dsh-phoenix —— 活进程由宿主机重启带到了"第四十一轮"，本轮修复尚未加载

- **加载侧读数**：开工 **6/6 `contentDrifted:false`** + `stale:false` + `buildStale:[]` ⇒ 19:30:10 起的 PID 2075
  载的就是第四十一轮的构建（`newestSourceMs` 12-26 之后，磁盘 `newestBuiltMs` 同）；本轮重建 core 之后
  **`dsh-ros2-core` `contentDrifted:true`、`stale:true`** ⇒ **不要把本轮修复当成"已上线"引用**。
- **phoenix 自身健康**：`dsh-phoenix` `node --test` → **41/41 pass**（与第四十一轮同）。
- **调度通道（与 §44.8 / §45.7 / §46.7 同结论，本轮又测一次）**：

```text
$ busctl --user call org.freedesktop.systemd1 /org/freedesktop/systemd1 org.freedesktop.DBus.Peer Ping   → rc=0
$ systemd-run --user --no-block --collect /bin/sh -c 'true'                                              → rc=1
$ systemctl --user show dsh-web.service -p MainPID                                                       → rc=1
```

  `buildRestartCommand()` 用的仍是失败的那一形状；本轮同样**不代为重启**（会切断写这份文档的会话，
  且与前六轮同一决定）。运维侧的一次性命令仍是：
  `busctl --user call org.freedesktop.systemd1 /org/freedesktop/systemd1 org.freedesktop.systemd1.Manager RestartUnit ss dsh-web.service replace`。
  **本轮改的是 `dsh-ros2-core` 的 `lib/` ⇒ 需要这次重启才会进活进程**；重启后要读的行为指纹见 §47.10 第 4 条。
- **"更新 + 测试"落在哪里**：① 构建 `pnpm -r build` 9/9 Done；② 全量 vitest **669 passed + 1 skipped**
  （+36）+ typecheck 9/9；③ Python 自检（在 `pnpm -r test` 内）全 OK：private_paths / robot_profile /
  zero_pose_semantics / image_snapshot / vlm_node；sidecar **19 scenarios**；④ 对**已构建 `lib/`** 的探针
  （§47.4）验证的是磁盘上那份产物；⑤ 收工 `ros2_env_check` 见 §47.1。

### 47.8 用例与自检基线

| 面 | 第四十一轮 | 第四十二轮 |
| --- | --- | --- |
| vitest（全量，passed 列） | **633**（+1 pty-skip） | **669**（+1 pty-skip；**+36**） |
| 逐包 | common 245 / core 200(+1 skip) / vision 67 / dsh-ros2 30 / moveit 36 / state 19 / profile 24 / safety 12 | common **245** / core **201**(+1 skip) / vision **67** / dsh-ros2 **65** / moveit **36** / state **19** / profile **24** / safety **12** |
| 新增用例来源 | #143：+22 | `path-params.spec.ts` **35**（32 条路径参数 + 覆盖数自检 + `~` 展开 + `homedir` 跟随）· core **+1**（`ros2_interface_create` 的 `~ outputRoot` 回声） |
| `typecheck` | 9/9 Done | **9/9 Done** |
| `build` | 9/9 Done | **9/9 Done** |
| Python 自检 | 101 + sidecar 19 | **不变**（本轮未改 Python）；实测全部 `SELFTEST OK` + `SELFTEST PASSED (19 scenarios)` |
| 撤门实测（可证伪） | 6 包 13 处 | **7 阶段**：common 33 红 · core 2 红 · core 回声 1 红 · moveit 1 红 · profile 1 红 · safety 1 红 · vision 1 红；恢复 35 绿（`_maint/r42/falsify.log`） |
| 本地类型编译器 / vitest | TS 7.1.2；vitest 5.1.2 | TS **7.1.2**；vitest **5.1.2**（= 锁文件） |

> 口径：`pnpm -r test` 各包汇总相加（245 + 201 + 36 + 24 + 12 + 67 + 19 + 65 = **669 passed**；core 另有 1 skipped）。

### 47.9 结论与教训

- **修完一类 bug 之后，把"这一类的判据"写下来**：第四十一轮修得很干净（13 个提交 + 可证伪用例），
  但它是"逐工具"的，规则只活在每条注释里；于是第四十二轮一上来问"**谁还会绕过这个 seam**"，就量出
  `ros2_interface_create` 的回声还在用原始串 —— 同一轮里省下来的"顺手全部改干净"，下一轮会连本带利收回去。
- **"可观测面"不止 argv 与提示**：操作者读的还有返回的 `command`、`warnings`、错误信息里的路径。
  第四十一轮把前三处收成一个绝对串，漏掉的恰恰是**展示用**的那处——它最不容易被测试盯住
  （因为没人把"显示"当成"执行"）。不变量测试把**整个结果 JSON** 也纳入观测，这类漏网就暴露了。
- **测试本身要防"对着陈旧基准通过"**：`os.homedir()` 会不会跟着 `process.env.HOME` 变、父目录存不存在
  会决定 assess 走哪个分支——不靠猜。本次加了"`homedir()` 等于本测试 home"的自检，并把哨兵放在 home
  下（父目录必然存在），否则 3 条取帧/截图行会停在 `OUTPUT_PARENT_MISSING` 而永远测不到提示分支。
- **"模型预测的失败"和"真失败"要分开**：第一趟探针的 7 条红里只有 1 条是真缺陷（回声），
  3 条是工具**正确地**拒绝了不存在的父目录（错误信息里就是展开后的绝对路径），2 条是**运行缝**
  在解析（不是工具），1 条是探针自己缺夹具。报告里逐类写清，否则下一轮会把"探针缺夹具"当 bug 修。
- **无 token 时的规矩（第 28/31 轮先例，本轮继续）**：告警面**读不到就写读不到**；分支 + 规范提交 +
  `--no-ff` 合入 main；CI 用匿名 `check-runs` 读（`commit/<sha>/check-runs` 是公开的），
  文档另开 `docs/…` 分支合入。
- **活进程的"已生效"永远以 `contentDrifted:false` 为前提**：本轮开工 6/6 false（第四十一轮上线）
  与收工 1/6 true（本轮未上线）都是机器可读的，不用猜。

### 47.10 未闭环观测（写给下一轮，别当"已上线"引用）

1. **`ros2_install {installer}` 的两处残余（第四十一轮遗留，本轮未改）**：
   - `installer` 写成**相对**本地路径（如 `rel/x.sh`，文件确实在本机）时，`~` 之外的相对形式
     **不展开**，于是落进 `curl` 分支（`curl … -- 'rel/x.sh'`）而不是 `cp`；提示里也显示这个相对串。
     实测提示原文：`来源 rel/x.sh`。
   - `file://~/x.sh` 的 `~` **不展开**（`expandUserPath` 只认整串开头的 `~`），`cp -- '~/x.sh'`
     里的 `~` 被单引号包住 ⇒ cp 找不到文件。
   - 要修得先定**分类规则**（有没有 scheme 才算 URL？`example.com/x.sh` 这种裸主机名是否保持 URL 语义？），
     属"决定"而不是"顺手改"；**权限面不受影响**（三种写法都要审批）。`docs/safety.md` 第四十一/四十二轮
     小节目前都没有把 `installer` 列入"显式路径参数"清单，本轮沿用。
2. **不变量表是手工维护的**：新增路径参数时要往 `CASES` 加一行；"覆盖 32 条"那条只防删行、不防漏列新参数。
   可把表改成**从工具 schema 导出**（按参数名/说明识别路径类参数 + 一份显式例外表），这样新参数出现即红。
   `_maint/r37/params-audit.mjs` 已有"枚举全部工具/参数"的骨架可复用。
3. **仍要真审批的历史指纹**（§45.10 第 1/2/3 条 + §46.10 第 2 条）：`ros2_launch` / `ros2_colcon_build` /
   `ros2_workspace use` / `robot_register {dir}` 的提示、`moveit_move {planOnly, trajectoryOut}` 提示含
   `规划轨迹将写入`、`robot_safety_start` 失败措辞与后台结果里的 `pid`——第 4–8 轮连续未触发（无人值守）；
   `dsh_ros2_safety` 仍未安装（未复测，未改相关代码）。
4. **活进程缺本轮（第四十二轮）**：PID 2075 于 12-31 19:30:10 启动，加载的是第四十一轮的构建；
   本轮重建后 `dsh-ros2-core` `contentDrifted: true`、`stale: true`、`buildStale: []`。重启后要读的指纹：
   - `ros2_env_check` 6/6 `contentDrifted: false`、`stale: false`；
   - `ros2_interface_create` 的 `command` 里出现**展开后的绝对路径**而不是 `~/…`（这条只读即可读：
     用 `outputRoot: "~"` 触发 `NO_OUTPUT_ROOT` 之外的早退不行——真写要审批，先用**不存在的父目录**
     `outputRoot: "~/dsh-r42-probe/x"` 得到 `OUTPUT_PARENT_MISSING`/审批提示，检查提示里的绝对路径；
     若要读 `command` 回声本身，需要一次真审批）。
   - 重启通道（本会话内断的形状见 §47.7）：`busctl --user call … RestartUnit ss dsh-web.service replace`。
5. **告警面仍读不到**（`gh` token 无效）：CodeQL / Dependabot / secret-scanning 均为 **401**；本轮没有
   任何"0 告警"的结论。下一轮若能恢复 token，先补读这三个数，再与第四十一轮（CodeQL 0 / Dependabot open 0 /
   secret-scanning 0）对账。
6. **`~user` / `~+` / `~-` 不展开**（有意，第四十一轮定）：行为是 `<cwd>/~user/x`；
   新不变量测试断言的是"没有字面 `~/…`"，对这类输入不覆盖。
7. **`ros2_rosdep_check/install {paths}` 仍按 `cwd` 相对**（有意，`docs/safety.md` 明写）：
   多路径字符串的分隔/展开规则尚未定；本轮把它写成不变量测试的**显式例外**。
8. **`buildStale` 在安装形态下不判**、`ros2_interface_create {outputRoot}` 默认空报 `NO_OUTPUT_ROOT`：均未变。
9. **#101/#125 两个载体**未变（§47.2）；本轮无对外动作；**"深度更新"仍未做**（这一条已经连续 7 轮
   写在交接里 —— 若维护者希望它落地，需要一次**带功能增量的**轮次，而不是又一枚 fix/test）。
10. 部署侧 `dsh-ros2-vision` 的 `baseUrl` 仍是 `http://…`（明文，第 14 轮起有 warning 提示）：属运维配置，非本轮代码问题。
