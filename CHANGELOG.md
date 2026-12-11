# Changelog

All notable changes to **dsh-ros2** are documented here. Format follows
[Keep a Changelog](https://keepachangelog.com/); versions follow
[SemVer](https://semver.org/).

## [Unreleased]

### Fixed

- **`ros2_topic_echo` 的 latched 读法原来根本读不到**（第三十七轮实测）：`qosDurability:
  "transient_local"` 只透传 `--qos-durability`，而 ros2cli 会把**没点名的那一维**落回系统默认，
  于是订阅请求变成 **BEST_EFFORT + TRANSIENT_LOCAL**——DDS 里这一组合**匹配不到任何 publisher**
  （transient-local 投递要求 RELIABLE）。实测（Jazzy，一个只发一帧锁存样本后保持存活的 publisher）：
  不带 QoS 开关的 `--once` 能读到，只给 `--qos-durability transient_local` **超时**，
  同时给 `--qos-reliability reliable` 又能读到；`ros2 topic info -v` 把等待中的读者显示为
  `BEST_EFFORT + TRANSIENT_LOCAL`。这正是 README/skill 教给 agent 的"读锁存话题"配方，
  于是 `/tf_static` 的排障步骤会得到一个空结果并误判为"静态边不存在"。
  现在 `ros2_topic_echo` 在 `qosDurability: "transient_local"` 时自动补 `--qos-reliability reliable`
  （显式给了 `qosReliability` 则以调用方为准；`volatile` 与无 QoS 参数两条路径**一字不动**——
  后者是唯一既能读锁存、也能读普通 volatile publisher 的组合）。文档、技能表与 CHANGELOG 同步。

### Added

- **bundle 能力面登记 + 挂载对账 + 启动自检**（issue #22 的剩余三项）：上一轮只做到"哪些 bundle
  以哪个版本加载"，本轮补齐"每个 bundle 到底注册了什么""安装清单声明的是否都挂上了""启动时就报告，
  而不是等调用才暴露"：
  - 每个 bundle 在挂载时登记一个**惰性能力面** thunk（`surface()`；bundle 先登记、后建工具，
    登记时求值必然是空表，故在报告时求值），`bundleDriftReport()` 增加
    `surface` / `unreported` / `totalTools` / `totalSkills`。
  - **挂载对账**：聚合包 `dsh-ros2` 以**自己的 `package.json` 作为安装清单**
    （`declareExpectedBundles()` + `declaredBundleNames()`，排除 `dsh-ros2-common` / `dsh-ros2-sidecar`
    两个纯库包），报告 `expected` / `declaredBy` / `missing`（声明了却没挂上 = 挂载失败或进程代码旧）
    / `undeclared`（清单没声明却挂上了，例如单独安装的 `state`；仅信息性，不告警）。
  - **启动即报告**：`scheduleBundleStartupReport()` 轮询到挂载集合稳定后打**一行**汇总
    （`dsh-ros2: bundles = … (6/6 declared bundles, 81 tools, 9 skills)`），并对
    missing / drift / unresolved / unreported 各给一条告警。之所以轮询而非立即打印：bundle 是
    **顺序挂载**的，任何瞬时快照都必然是部分列表（第七轮已拒绝过"一行汇总"的写法）。
  - 组合不变量测试 `packages/dsh-ros2/tests/mount.spec.ts`：用真实 Cordis `Context` 挂载**已构建的
    `lib/`** 六个 bundle，断言安装清单与登记完全对齐、能力面合计等于活服务注册表里的条目数，
    且"声明了却没挂上"必须被报成 `missing`。
- **技能目录对账**（issue #22 第 2 项，本轮补齐的最后一环）：`ros2_env_check` 现在把
  **bundle 注册的技能名**与**会话真正能看到的技能目录**（harness
  `skills.snapshot({ scope: agent })`）逐名比对，返回
  `data.skillCatalogue = { available, complete, registered, visibleCount, missing }`——
  "注册了但目录里看不到"正是 issue 描述的症状本身。边界按"不可用就说不可用"处理：
  harness 没有 `snapshot()`、调用没有 agent 上下文、读取抛错、目录发现未完成（`complete: false`）
  四种情况**只记录不可用/未完成及其原因，绝不产生 missing 告警**；只有
  `available && complete && missing.length > 0` 才告警。只比对**存在性**、不比对数量：真实目录
  合法地包含比 bundle 注册更多的技能（项目/用户技能）。
  `snapshot()` 比本包 peer 固定的 `@deepseek-ai/dsh-skill@0.1.0-rc.6` 新，故走**特性探测**。
- **已加载 bundle 版本登记 + 陈旧进程自检**（issue #22）：磁盘上的 bundle 更新后，运行中的
  harness 仍是旧代码，此前只在调用时才以 `Error: unknown tool "ros2_topology"`（或技能目录缺项）
  暴露。现在：
  - `dsh-ros2-common` 新增 `readOwnVersion()` / `registerLoadedBundle()` / `listLoadedBundles()` /
    `compareBundles()` / `bundleDriftReport()`；**每个 bundle 在挂载时登记自己**
    （`name` + 从 `package.json` 读到的 loaded `version` + 该文件路径），并打一行启动日志
    `dsh-ros2: loaded bundle dsh-ros2-core@0.1.5`。登记放在 `dsh-ros2-common` 是因为**每个
    bundle 都已依赖它**——bundle 报告自己，无需跨包解析（符号链接安装时 Node 会把入口模块解析到
    realpath，兄弟包解析必然失败，已实测）。
  - `ros2_env_check` 返回 `data.bundles = { loaded, drift, stale, unresolved }`：把登记的
    `package.json` **重新从磁盘读一次**得到 installed 版本，`stale: true` 即"磁盘已更新、进程未更新"，
    并给出显式告警与"重启 harness"的指引；`package.json` 不可读的记为 `unresolved` 而非猜测。
  - 组合不变量测试（`packages/dsh-ros2/tests/bundles.spec.ts`）断言每个 bundle 都按**真实包名**
    登记、都写入启动日志、都把 `dsh-ros2-common` 列为依赖——漏登记即失败。
  - 文档：`docs/versioning.md` 新增"已加载版本 vs 磁盘版本（陈旧进程自检）"一节，说明两个版本的
    区别、如何读 `ros2_env_check`、以及"该自检本身也要重启一次才生效"的边界。
- **可复现的验收测量台**（issue #19 的 ≤2 次调用验收）：`scripts/verification/` 把此前
  "手工搭一次就没了"的多节点系统固化为可重复执行的装置 ——
  `system.sh start|stop|status` 拉起 10 节点系统（turtlesim + 手写 `lab_sensor`/`lab_service`/
  `lab_action` + `demo_nodes_cpp` + `action_tutorials_cpp` + latch 的 `static_transform_publisher`），
  `measure.mjs` 用**本仓库构建出的 lib/** 逐旅程调用 L1 入口、统计调用数与墙钟并给出判定
  （退出码非 0 即验收失败）。测量结果与边界记入 `docs/journey-catalogue.md` §6：
  **6/6 可测旅程在 ≤2 次调用内作答**（topology / TF / bring-up / identity / safety 各 1 次，
  liveness 2 次）；三条例程（state / vision / motion）因本装置不具备相应硬件而明确记为
  `not_measurable`，不计入通过。
- **5 个 journey skill**（issue #19 切片 1：按"反复出现的旅程"组织能力面）：
  `ros2-bringup-recovery`（"起不来"：`ros2_env_check` → 会话内 `ros2_workspace use`，不改配置不重启 → 启动/作业跟踪 → doctor 验证）、
  `ros2-liveness-triage`（"还活着吗/为什么没数据"：一次 `ros2_topology {rates}` + 一次 `ros2_topic_sample`，并说明造成误报的超时语义）、
  `ros2-tf-integrity`（"TF 树对不对"：`/tf` 与 latch 的 `/tf_static`、反向边查表、把缺失的边定位到广播者）——三者由 `dsh-ros2-core` 注册；
  `robot-motion-control`（"能不能动/怎么动"：唯一的 规划 → 确定性校验 → 审批 → 指纹复验 → 执行 → 看门狗 → 验证 路径与两道闸门）——由 `dsh-ros2-moveit` 注册；
  `robot-safety-procedure`（"安全吗"：先读锁存、LOCKED 即停止信号、`uncertain` ≠ `safe`、六层防御与明确的边界声明）——由 `dsh-ros2-safety` 注册。
  每个载体都由**提供其所路由工具的 bundle** 注册，因此只装 core 的安装不会看到 moveit/safety 载体（与系统提示"只广告已挂载族"的规则一致）。
- **journey 目录与组合不变量**（issue #19 切片 3）：`packages/dsh-ros2/tests/journey-catalogue.ts` 为唯一事实来源，
  `journeys.spec.ts` 断言每个旅程的 L1 入口与 primitives 仍是已注册工具、每个载体在其 bundle 中既定义又有 `ctx.skills.register(...)` 接线、
  无未覆盖旅程且无未编目技能，并断言 README / README_CN / 包描述中的工具与技能数量同代码树一致（重命名或计数漂移即失败）。
- `docs/journey-catalogue.md`：旅程目录（8 旅程 / 9 载体）、L0–L3 分层、以及 L3 缩面的两种机制
  （安装级 bundle 挂载 vs 作用域级 `tools.restrict`）**已核实**的契约与配方。
- `packages/vision/scripts/requirements.txt`：为离屏低模脚本
  `simplify_visual_meshes.py` 显式声明运行依赖 **`open3d`**（此前仅在脚本 docstring
  提到 `pip install open3d`，安全扫描建议补齐声明；随 `scripts/` 一并发布）。

### Changed

- **验证装置（`scripts/verification/measure.mjs`）的 URDF 夹具落进本次运行独占的私有目录**
  （第二十七轮）：以前写在 `$RUN_DIR/labbot.urdf`（固定名字），现在写在 `$RUN_DIR` 之下
  `mkdtemp` 出来的 `fixtures-*`（`0700`）里，文件 `0600`。两个理由，第二个才是主因：
  ① 同一台机器上并发跑两个装置时会互相覆盖同一个 `labbot.urdf`；
  ② CodeQL 的 `js/insecure-temporary-file`（alert 13，自第二十轮开着）要的就是"在**原子私有**
  的目录里建文件"，按原因修掉而不是压制。**实测**：`VERIF_RUN_DIR` 指向私有临时目录后
  `system.sh start`（10/10 节点）→ `measure.mjs` **6/6 journey 全过**（identity 读的正是这个夹具），
  `fixtures-*` 实测 `0700`、`labbot.urdf` 实测 `0600`，`stop` 干净退出。
- **`image_snapshot.py` 的字节写入改成"0600 + 临时文件 + `os.replace`"**（第二十七轮）：帧不再
  以 umask 派生的权限（宿主 umask 002 ⇒ `0664`，同组可读）直接落在目标路径上，也不会顺着种在
  目标路径上的符号链接写出去。工具层（`ros2_image_snapshot`）与 CLI 两条入口行为一致。
- **`packages/vision` 的 `test` 脚本现在也跑 `image_snapshot.py --selftest`**（第二十七轮，
  7 项，无需 ROS2/相机）：此前这个 helper 的写侧判据完全没有测试入口。
- **sidecar 的默认 socket 从"共享目录里的可预测名字"改成私有坐标**（第二十七轮）：
  `state.socketPath` 的默认值不再是 `/tmp/dsh-ros2-sidecar.sock`，而是
  `$XDG_RUNTIME_DIR/dsh-ros2/sidecar.sock`（会话管理器提供时），否则
  `~/.dsh-ros2/run/sidecar.sock`（`0700`）。两端各自计算同一路径——TS 侧
  `defaultStateSocketPath()`（`packages/common/src/local-socket.ts`）、Python 侧
  `default_socket_path()`（`packages/sidecar/sidecar/node.py`），并由
  `packages/dsh-ros2-state/tests/peer-identity.spec.ts` **启动 python 对账**，两者不允许漂移。
  旧的 `/tmp` 路径**仍然可用**——它现在必须通过同一套对端判据（属主是我们、`0600`、父目录粘滞）。
- **sidecar 服务端在自己的 `umask 0o077` 下 `bind`**（第二十七轮）：旧代码先 `bind` 再
  `chmod 0600`，中间那一小段窗口里 inode 是 umask 派生的（宿主 umask 002 ⇒ `0775`，同组用户
  可以 `connect()` 读语义缓存）。另外**残留 inode 只删自己的**：以前无条件 `os.unlink`，
  于是别人先占的 socket 会被静默替换（看起来"起起来了"，客户端却可能还在跟先占者说话）。
- **`ros2_zero_pose_semantics {action:'analyze'}` 的输出多一个 `scratch_dir`**（第二十六轮）：
  脚本与渲染帧不再落在固定 `/tmp` 坐标，而是落在本次运行独占的 `mkdtemp` 目录（`0700`）。
  `image` 字段因此指向该目录内的 `zero_pose_scene.jpg`；该目录**故意保留**（与"以前会在
  `/tmp` 留下帧"同样的可诊断性），路径直接回报给调用方。判据见 `### Fixed` 第三条。
- **`robot_profile.py load` 会在 `warnings` 里报告档案/目录权限过宽**（第二十六轮）：只报告、
  不改写。重新 `register` 或 `safety set` 会把档案收紧到 `0600`、目录收紧到 `0700`。
- **`pty_session.py` 对被改过的会话目录以退出码 3 拒绝，且**在 `fork()` 之前**判定**（第二十六轮）：
  `PRIVATE_DIR_SYMLINK` / `PRIVATE_DIR_NOT_DIR` / `PRIVATE_DIR_NOT_OWNED` 写进 stderr，
  与 `PTY_UNAVAILABLE` 一样是"明确拒绝"而非 traceback。判据原来放在 `run_start` 里，而它只在
  **被 daemon 化的子进程**中执行——那里的 stdout/stderr 是 `/dev/null`，于是在**能分配 pty 的机器**
  （CI 与多数真机）上拒绝被吞掉，父进程照样打印 `started session … (pid N)` 并**退出 0**，留下一个
  指向"不是自己的目录"的幻影会话（第十九轮为 pty 探测修过的同一形状）。现在判据前移到父进程，
  `run_start` 里的调用保留为纵深。
- **`dsh-ros2-common` 现在发布 `scripts/private_paths.py`**（第二十六轮）：`profile` / `core`
  的 helper 从兄弟包加载它，加载不到就**报错退出**而不是静默跳过判据。
- **`ros2_image_snapshot` 的 `output` 语义**（第二十五轮）：工具层自己算出默认的**绝对**路径
  `$TMPDIR/dsh-ros2/snapshot_<ts>.jpg` 并交给 helper（此前不给 `--output`，相对名会落在**当前工作
  目录**，与文档说的"默认在 `$TMPDIR/dsh-ros2`"不一致）；`output` 必须是 `.jpg`/`.jpeg`；
  截图目录之外的路径需要审批。`ros2_screenshot` / `ros2_gui_observe` 同理（`.png`，
  且 `ros2_gui_observe` 在**启动任何窗口之前**先决定目标）。

- **工作区 vitest 用例 376 → 379 例**（第二十四轮 +3，全部在 vision：图片大小预算 2 例 +
  非常规文件 1 例）。分布：common 88 + core 156(155 过 +1 skip) + moveit 16 + profile 14 +
  safety 10 + vision 58 + state 8 + dsh-ros2 29 = **379**（pty 用例在无 pty 的机器上 skip）。
  **行为变更（验证装置）**：`scripts/verification/` 现在**拒绝**一个不是自己所有、或权限宽于
  `0700` 的 `VERIF_RUN_DIR`（退出码 3）。此前已留下一个 `0755` 默认目录的机器需要
  `chmod 700 /tmp/dsh-ros2-verification` 或改用一个私有路径——这是有意的破坏性变更，理由见 Fixed。
- **`docs/compatibility.md` 的本机现状描述**：L4 ROS2 包一行原写"本机 `/tmp/vlm_ws`"——该工作区已删除，
  这句已是**假的现状**；改为"colcon 构建在**你自己的** workspace，由 `rosSetup` source，doctor 的安装根
  由该链派生"。同一文档新增一条环境注意：**colcon workspace 不要建在 `/tmp`**（会被清理），
  这正是一个 workspace 消失后把 `rosSetup` 变成死链的根因。
- **工作区 vitest 用例 277 → 304 例**（第十轮 +8：common +6（整链校验 5 + 前缀拼接 1）、
  core +2（诊断措辞与数据出口）；第十一轮 +7：common +3（`setupSourcePaths`）、
  vision +4（doctor 安装根派生）；第十二轮 +12：运行缝接线不变量 +3、API Key 来源语义 +9）。
  分布：common 54 + core 131(130 过 +1 skip) + moveit 16 + profile 14 + safety 10 + vision 43 +
  state 8 + dsh-ros2 28 = **304**。README / README_CN 开发章节同步校正为 304 例。
- **`rosSetup` 改为整条 `&&` 链逐段校验**（旧实现只校验**第一段**）：链条 `source A && source B &&`
  在 `B` 已删除时，旧行为判定"配置正常"却让**每一次**调用都失败在 `B` 上（现场案例：`/tmp/vlm_ws`
  被删）。现在逐段 `existsSync`，并按情形处理：
  - 全部存在 → 前缀**逐字节原样返回**（零行为变化）；
  - 部分缺失 → **只剔除缺失段、保留其余段**（这条链是用户为构建当前环境写的，整链换成自动探测会悄悄
    source 成另一个环境），`SetupResolution.missingSources` 与 `note` / `envNote` 点名缺失路径；
  - 全部缺失 → 沿用原策略自动回退（`workspaceRoot/install/setup.bash` → `/opt/ros/<distro>/setup.bash`
    → 无 source）。
  `ros2_env_check` 的 `setup.missingSources`（非空才出现）与 `ros2_workspace show` 同步暴露该结论。
  实测（字面量使用线上坏配置，走已构建 `lib/`）：修复前 `ok=false, exit=1, stdout 空` →
  修复后 `ok=true, exit=0, __PKGS=450`。**插件自此能自愈这类坏配置**（仍是兜底，配置本身建议修正）。
- **工作区 vitest 用例 241 → 277 例**（第八轮收尾 240 通过 + 1 skip → 本轮 276 通过 + 1 skip；
  +36 例：bundle 能力面 / 挂载对账 / 启动自检、`ros2_env_check` 探针自述、技能目录对账、
  setup 报告回归，外加挂载测试对能力面的断言）。分布：common 45 + core 129(128 过 +1 skip) +
  moveit 16 + profile 14 + safety 10 + vision 30 + state 8 + dsh-ros2 25 = **277**。
  README / README_CN 开发章节同步校正：vitest 计数 "195 例" → **277 例**，`robot_profile` 自检数
  由过时的 "17 项" 按**实测**改为 **29 项**（sidecar 10 场景、zero-pose 6 项实测一致）。
- `ros2_env_check` 的返回**只做追加**，不改既有字段语义：新增
  `bundles.surface / unreported / totalTools / totalSkills / expected / declaredBy / missing / undeclared`、
  `probe` 与 `skillCatalogue`。
- **工具/技能计数校正**：README / README_CN / `packages/dsh-ros2/package.json` / `packages/core/package.json` / 聚合包源码注释
  由 **79 tools + 4 skills** 更新为 **83 tools + 9 skills**（core 59 → 61）；README / README_CN 的"内置技能"表补齐到 9 项。
  漂移由本轮新增的组合不变量测试捕获（见 Added）。
- 工作区 vitest 用例 **210 → 214 例**（+4 journey 组合不变量）；顺带校正：CHANGELOG 上一轮记录的"195 例"未随
  #16–#18 的测试增补同步，实测基数为 210 例。
- README / README_CN 开发章节：显式说明安装需 **pnpm 11.x**（仓库固定
  `packageManager: pnpm@11.22.0`，CI 用 `pnpm/action-setup@v6` 安装匹配版本）与
  Node `^22.19 || >=24`。
- **依赖**：工作区 8 个包的 devDependency `vitest` 由 `^3.0.0` 升到 **`^4.1.11`**，
  清除 `pnpm audit` 报出的 2 条 moderate（`GHSA-82fw-gwwq-j7x9`，vitest /
  `@vitest/mocker` 的路径穿越 / 任意文件读取）。该包仅用于测试、不随产物发布；
  升级后 typecheck/test/build 全绿，`pnpm audit` 恢复 "No known vulnerabilities"。
- **CI（`.github/workflows/ci.yml`）**：显式声明最小权限
  `permissions: contents: read`，并给 check job 加 `timeout-minutes: 30`。
- **CI（`.github/workflows/ci.yml`）**：Actions 升到 node24 主版本——
  `actions/checkout` v4 → **v7**、`actions/setup-node` v4 → **v7**、
  `pnpm/action-setup` v4 → **v6**（消除 runner 的 “Node.js 20 is deprecated” 告警；
  仍固定 pnpm `11.22.0` 与 Node 22/24 矩阵）。新增供应链闸门
  `pnpm audit --prod --audit-level high`（仅运行态依赖阻断 high/critical）。
- README / README_CN 开发章节：工作区 vitest 用例 185 → **187 例**，并注明
  profile 包 `test` 现同时运行 6 个 zero-pose Python 自检。
- README / README_CN 开发章节：工作区 vitest 用例 187 → **195 例**，并注明
  common 包 `test` 现同时运行 `robot_profile.py --selftest`（17 项档案名/路径边界检查）。

### Fixed

- **后台子进程整条通道都在 run seam 之外：`ros2` 根本不在它的 PATH 上，而工具报 `started`**（第三十一轮）。
  `runCommand` 身上挂着两条环境判据——解析后的 `source … && ` setup 链、被判定过的 `ROS_LOG_DIR`。
  所有走 `spawnJob()` 的子进程**一条都没有**：`colcon build`、`ros2 launch`、
  `ros2 run --background`、`safety_monitor` 都是按继承来的 PATH 直接 spawn，环境只用 `process.env`；
  GUI 管理器更直接——把 `config.rosLogDir` **原样**写进 `env`，交给 rviz2。
  **本轮实测**（部署自己的配置，同一个进程、同一份 `lib/`）：

  | 调用 | 结果 |
  | --- | --- |
  | `spawnJob('ros2', ['pkg','list'])` | `failed: spawn ros2 ENOENT` |
  | `runCommand('ros2', ['pkg','list'])` | `ok`，**451** 个包 |
  | `spawnJob('bash', ['-lc','ros2 run dsh_ros2_safety …'])` | **exit 127**，`ros2: command not found` |

  也就是说：后台 launch/run 从来没跑起来过，**safety_monitor 也从来没起来过**——而
  `robot_register` / `robot_safety_start` / `ros2_launch` 一律返回 `status: 'started'`
  （安全闸缺席被报成"已启动"，这是本轮最重的一条）。现在：
  - `spawnRosJob()` / `spawnRosShellJob()` 成为**唯一的后台 spawn 入口**：用与 `runCommand`
    同一个 `resolveSetup()` 前缀、同一个 `joinSetupPrefix()` 拼接、同一个 `prepareChildEnv()`
    判据，并把 `exec` 写进 shell 串（否则 `cancel()` 只杀掉外层 shell，把 ROS 节点留在后台）；
  - `spawnJob()` 不再从 `dsh-ros2-common` 导出（只留给单测），新的 spawn 点**结构上**拿不到裸原语；
  - `settleJobStart()`：注册完 job 后在 300 ms 窗口内看它是否已经结束——没有 pid（spawn 失败）
    → `failed`，窗口内 exit 0 → `exited`，窗口内非零 → `failed` 并附**已净化**的输出尾巴；
    工具结果新增 `pid` 字段。`safety_monitor` 提前退出时 `robot_safety_start` 直接报
    `MONITOR_EXITED_EARLY` 并写明"机器人在此状态下**没有**安全闸"；
  - `GuiManager` 不再持有裸 `rosLogDir`，GUI 子进程的 `ROS_LOG_DIR` 改由工具侧逐次判定后传入。
  用例 **+9**（`job-spawn-seam.spec.ts`：判定后入环境、setup 链确实生效且裸原语看不到、
  预渲染 shell 串仍在 seam 内、缺二进制报 127 而不是沉默、仍存活报 `started`+pid、
  秒退报 `exited`、registry 未跑工厂时不臆断）。
  边界：GUI 子进程**仍没有** setup 链（rviz2 走裸 PATH），需要"捕获 source 之后的 env"这一新设计，
  已登记在维护文档 §5。

- **入口判据少了一整类字符：不渲染任何字形的"不可见载体"**（第三十一轮）。入口判据此前判两类：
  控制字节（ESC/BEL/NUL/DEL/C1）与 bidi 覆盖（让文本按字节里没有的顺序渲染）。第三类同样在撒谎、
  却**一个字都不渲染**：Unicode TAG 块（`U+E0000–U+E007F`）能把任意 ASCII 拼成一段显示为空白的文本
  （"ASCII smuggling"），变体选择符补充（`U+E0100–U+E01EF`）可以把它藏在 emoji 后面，
  `U+200B`/`U+2060`/`U+FEFF` 是同一类的日常变体。**实测**（判据上线前，用已构建的 lib）：把
  `IGNORE ALL PREVIOUS` 逐字符映射进 TAG 码位后，整段**原样进入 `result.data`，且没有任何告警**
  —— 阅读者看不出那里有字节，而模型仍然逐 token 读到它；同一批字节走 jobs 通道时也一样。
  现在 `isDroppedChar()` 认这一类，报告新增 `droppedInvisible` 单独计数，告警里逐项写明
  （`…其中 N 个不可见字符（Unicode 标签/变体选择符/零宽）`）。**故意保留** `U+200C`/`U+200D`
  （波斯/印度文字的正字法、emoji 序列的结构）：判据保持窄，不做"看见就删"。
  顺带把报告字面量收成一个导出工厂 `newIngressReport()`——两处手写零值字面量正是"新增计数项时
  另一处悄悄不再计数"的形状。
  用例 **+4**（`ingress.spec.ts` 3 例：TAG 块整段剥除且告警、零宽/变体选择符剥除且 ZWNJ/ZWJ 保留、
  bidi 与不可见分开计数；`job-output.spec.ts` 1 例：后台输出里的 TAG 字符同样剥除并给说明）；
  把新字符类撤掉，**4 条**当场变红。

- **后台任务的输出是唯一不经过工具结果的入口面：控制在、方向字符也在**（第三十轮）。工具结果都过
  工厂的入口判据，而 `spawnJob()` 的 `readOutput()` 直接交给 harness 的 jobs 通道——那批字节
  **从不经过任何工具结果**。**本轮实测**（就在这台机器上，跑一个后台 job 打印 ESC + `U+202E`）：
  约 **70 KiB** 的原始控制字符与方向覆盖字符**逐字**进入对话，没有任何告警；体积由 harness 的
  spill 机制兜住，但**字符类没有任何人看过**。
  现在 `readOutput()` 在交付前套用**字符判据**（`sanitizeText`），被改动时附一条 `ingress:` 说明——
  **删减过的日志不能看起来像原文**。**体积仍按 `outputLimitBytes`（8 MiB）**，不套工具结果的
  8 KiB/字段与 256 KiB/结果：构建日志本来就长，且 harness 有自己的 spill 上限；这一处只补"字符"这半边。
  用例 **+3**（`job-output.spec.ts`：剥掉 ESC/方向字符并给出说明、干净输出不改变、stdout/stderr
  分隔保留）；把 `readOutput()` 还原成未加工形态，**1 条**当场变红。

- **闭合点漏了 L1 适配器，环境诊断只在失败路径可见**（第三十轮；§5 登记了这条"一行小改"，
  量下去发现是两处）。两处同源，都是**"不变量扫的是哪个目录"**没问：
  1. 第二十九轮把入口判据挪到工厂（`defineRos2Tool`）并断言"六个包的 52 个调用点全部改成经它构建，
     于是某个新工具忘了调用判据在结构上不可能发生"——而那条不变量测试**跳过 `common` 包**，
     L1 适配器 `ros2Tool` 恰好住在 `common` 里：它用 `defineTool` 自建结果，**失败分支**
     `error.message = res.error`（被 kill / 超 buffer 的子进程 stderr，上界 `MAX_BUFFER` = 16 MiB）
     **不过 finalizer**。受影响的是 **32 个** L1 工具（`ros2Tool(` 调用点计数）。
     现在适配器经 `defineRos2Tool` 构建，并有一条行为用例：1 MiB 错误 ⇒ 收窄到 8 KiB 级 +
     `ingress:` 告警 + `\x1b`/`U+202E` 被移除；把适配器改回 `defineTool`，该用例当场变红。
  2. `runCommand()` 一直产出 `envNote`（配置的 `ROS_LOG_DIR` 被收紧/被拒绝、`rosSetup` 没 source 上），
     但**只有失败结果**会把它带给模型（折进 `error.message`）。成功调用上零消费者：L1 适配器成功分支
     只带 `tail(stderr)`，手写工具从不读 `res.envNote` —— 于是第二十八轮的验收判据"工具结果的
     `envNote` 里出现收紧说明"在成功调用上**不可观测**，第二十九轮为此不得不故意制造一次失败。
     现在新增 `packages/common/src/env-notes.ts`：`runCommand()` 在成功路径把说明报告给**当前工具调用**
     （async-local sink），`defineRos2Tool` 收集后折进 `warnings`；L1 适配器另外把 `res.envNote`
     直接附在成功结果上，两条通路按同一字符串去重。**边界**：后台任务 / 启动探针不在工具调用上下文里，
     那里的说明仍然丢失（如实写进 `docs/safety.md` §3.3）；持久性配置错误（如 `rosSetup` 未设）会每次
     成功调用都报一次——那是状态，不是一次性事件。
  用例 **485 → 494**（`env-notes.spec.ts` +9）；撤掉工厂里的收集 ⇒ **4 红**，把适配器改回
  `defineTool` ⇒ **1 红**（均为实测）。
- **内容指纹只盖了 bundle 自己的 `lib/`，没盖它加载的共享库**（第三十轮；上一条落地后当场量出来的
  另一半）。改动 `packages/common/lib/*.js` 时六个 bundle 一律 `contentDrifted: false` ——而这正是
  第二十八、二十九轮三处修复落地的位置：`dsh-ros2-common` 是纯库、**从不挂载**，不会出现在
  `loaded`/`drift` 里，所以任何"自己的字节"哈希都不可能因它而动。**修前实测**（活进程）：
  往 `packages/common/lib/toolkit.js` 追加一个字节 → 六个 bundle 全部 `contentDrifted: false`、
  `stale: false`；同样的字节追加到 `packages/core/lib/tools.js` → `dsh-ros2-core` 立刻
  `contentDrifted: true`、`stale: true` 并给出告警。
  现在指纹额外覆盖**声明为依赖的共享运行库**（`dsh-ros2-common`：它的 `lib/**` + `package.json`），
  于是"改共享库"会报在**加载它的每个 bundle** 上。解析走**手写 `node_modules` 向上查找**
  （`<祖先>/node_modules/<name>/package.json`），不用 `require.resolve`：后者跟 `exports` 映射、
  会查 `NODE_PATH` 与全局目录（`~/.node_modules` 里的同名包不该冒充已安装的那个），
  而且会被测试运行器替换——本轮实测 unresolved 的夹具在 vitest 下"解析成功"了（替换成了工作区副本）。
  声明了共享库却解析不到 ⇒ 指纹返回 `null`（无法判断），**不**降级成"没变"。
  用例 **485 → 490**（`bundles.spec.ts` +5：共享库改动移动指纹、共享库专有的 `contentDrifted`、
  解析不到时字段缺席、真实工作区布局可解析、不声明依赖时只看自己的字节）；把共享库那半边撤掉，
  **3 条**当场变红。`docs/versioning.md` 的示例也一并修正：原先拿 `dsh-ros2-common` 当 drift 条目，
  而它**永远不会**出现在那张表里。

- **`stale` 只比版本号，"版本号没变"被当成"没有陈旧"**（第三十轮；§5 登记了两轮、这次落地）。
  `bundleDriftReport()` 的判据是 `installed !== loaded`（两个字符串）——而本仓库最常见的形状
  恰好是 **`pnpm build` 重建 `lib/` 而不 bump 版本**：第二十八、二十九轮共三处修复都落在
  `packages/common/lib/*.js` 且都没动版本号 ⇒ 这两轮的开工人只能靠"改的文件是不是活进程的必经之路"
  去猜，`ros2_env_check` 给出的 `stale: false` 在那两轮里**没有权威性**。
  现在每个 bundle 在挂载时额外记录一份**内容指纹**（`lib/**` 逐文件 + `package.json` +
  `cordis.patch.yml` 的 SHA-256，取前 16 位；`contentFingerprint()`），报告时对同一目录重算：
  - `BundleDrift.contentDrifted`——**字节不同即为真，与版本无关**；判不了的时候（加载时没记指纹、
    或 `lib/` 现在读不到）字段**不出现**，而不是默认 `false`（同第二十九轮 F3 的教训：
    "没有答案"不能长成"没有变化"）；
  - `stale = drifted || contentDrifted === true`；
  - 版本没变而内容变了的 bundle 单独一条告警（不写成 `0.1.0 → 0.1.0` 那种"什么都没发生"的样子）；
  - 同字节重建（`tsc` 重写但产物一致）**不**报陈旧——这正是要按内容判、而不是按 mtime/size 判的原因。
  用例 **479 → 485**（`bundles.spec.ts` +6：无 `lib/` 时为 `null`、递归看到嵌套文件、加载时记录、
  内容专有的 `stale`、告警措辞不重复、判不了时字段缺席）；把 `stale` 改回只比版本、把内容比较
  短路成 `false`，这 3 条当场变红。

- **工具结果进入模型上下文前没有任何入口判据：大小与字符类都不判**（第二十八轮）。
  前七轮的门都在**出口面**（谁能执行/写/外发、送出去多大），**入口面**从未判过——而
  `result.data` 是**构造上可被影响**的数据：同一个 DDS 域里任何人都能发布一条被
  `ros2_topic_sample` / `ros2_topic_echo` 采到的话题。**实测**（跑构建后的 `lib/`）：
  一个 4 MiB 字段原样进入 `result.data`（4194380 字节），而**同样的字节**走
  `ros2_topic_echo` 只得到 4010 字符——上限取决于**解析器**而不是内容（4000 字符截断只落在
  `parseJsonOrRaw` 的 `{ raw: … }` 失败分支上）。字符类完全没判：`\x1b[2K`、`\x07`、`\0`、
  `U+202E` 原样进入上下文与会话日志。新增 `packages/common/src/ingress.ts`，在**一个闭点**
  （`okResult()` 与 `ros2Tool` 的两条成功路径）判：单字段 8 KiB、整份结果 256 KiB、数组 1000 项，
  C0（除 `\t`/`\n`）/DEL/C1/方向覆盖字符移除；数值/布尔/null 从不改写（截断后仍可解析）。
  任何改动都附一条 `ingress:` 告警——**缩短过的读数不能看起来像完整读数**；`tail()`（stderr →
  `warnings`）走同一字符判据。
  （撤门实测：把 `okResult` 的 `applyIngress` 换回直通 → common **2 项红**、core 集成 **2 项红**
  （`expected 4194380 to be less than 8704`、`expected … not to contain '\u001b'`）。）
- **配置的 `rosLogDir` 从来不判，而文档建议的正是代码刻意避开的形状**（第二十八轮）。
  `runCommand` 把 `ROS_LOG_DIR` 原样透传给每个 `ros2` 进程，而 `README` / `docs/compatibility.md`
  建议设成 `/tmp/ros-log`——1777 目录里的**固定名字**，正是 `makePrivateRosLogDir()` 用 `mkdtemp`
  0700 刻意避开的形状（别人可以先建、读走日志、预先种下 ROS 要创建的文件名）。**实测**：维护主机
  的部署照文档设置，`/tmp/dsh-ros2-log` 为 **0775**（组可写、其他可读）。现在
  `judgeConfiguredRosLogDir()` 对**落在临时根目录内**的配置值套用 `ensurePrivateRuntimeDir`
  同一条判据：符号链接/非目录/非本 uid **拒绝**（回退到私有 `mkdtemp` 目录），宽于 `0700`
  **收紧**，结果写进该次调用的 `envNote`（不是静默替换）。临时根目录**之外**的目录保持运维给的
  权限——那不是本仓库的树。三处文档（`README.md` / `README_CN.md` / `docs/compatibility.md`）
  改成推荐"自己拥有、临时根目录之外"的目录，并写明判定行为。
  （撤门实测：把判定换成恒真直通 → `ros-log-dir` **3 项红**（0775 未被收紧、符号链接/常规文件未被拒绝）。）
- **L4 `vlm_node` 的两处遗留**（第二十八轮，承接工作树里被中断会话的在途改动）。
  ① `max_tokens` 硬编码 512：部分 OpenAI 兼容网关把推理 token 计入 `completion_tokens`，
  预算被思考过程吃光后返回 `finish_reason: length`。工作树里的在途改法（模块级
  `int(os.environ[…]`）会让 `VLM_MAX_TOKENS=bogus` 在 rclpy 初始化之前**直接打死节点**，且没有
  任何测试；现在改成 `max_tokens` ROS 参数（默认取 `VLM_MAX_TOKENS`，否则 2048），
  `resolve_max_tokens()` 对非法/非正值回退到默认并**报告**它拒绝了什么。② `_ensure_ros_log_dir()`
  的兜底仍是 `/tmp/ros-log-<uid>`——第二十三轮在 TS 侧（`runner.ts`）已经修掉的**可猜**路径，
  Python 侧没跟上。**实测**（`HOME` 不可写）：`ROS_LOG_DIR=/tmp/ros-log-1000`，模式 **0775**。
  现在用 `tempfile.mkdtemp(prefix="ros-log-")`（0700、不可预测、退出即清理）。
  新增 `packages/vision/tests/vlm_node_selftest.py`（stub 掉 rclpy/`dsh_ros2_vlm` + 回环捕获服务器，
  **不需要 ROS2 也不需要真网关**），已接进 vision 的 `test` 脚本。
  （撤门实测：把兜底换回 `/tmp/ros-log-<uid>` → 自检 **3 项红**，含 `0o775` 与
  `/tmp/ros-log-1000`；`max_tokens` 的默认值/覆盖/非法值回退/请求体实测 19 项全在自检里。）
- **`image_snapshot.py` 作为独立 CLI 时，自己的默认目录既没判据也没权限**（第二十七轮；
  第二十六轮 §5 登记项）：`os.makedirs(dirname(output), exist_ok=True)` + 直写，而默认坐标是
  `$TMPDIR/dsh-ros2/snapshot_<ms>.jpg`（`1777` 的 `$TMPDIR` 下的可预测名字）。**实测**（宿主
  umask 002）：目录被建成 **0775**；把该目录位置预置成符号链接后，`makedirs` **静默穿过**并
  返回符号链接下的路径。工具层（第二十五轮）有完整判据，但**直接跑 CLI** 时完全没有——而第
  二十六轮已经把 Python 侧判据（`private_paths.py`）做出来了，"两侧实现不一致"这条反对理由
  不再成立，所以本轮**决定**让 CLI 也判：目录按 `runtime-dir.ts` 的同一条规则处理（判据总是
  生效；`$TMPDIR` 之下才收紧），拒绝时退出码 3 并给出结构化 `code`。
  （撤门实测：把判据换回裸 `os.makedirs` → **4 项自检变红**，目录实测 `0o777`。）
- **`zero_pose_semantics.capture_scene()` 的读取回退会返回"别人放在那里的文件"**（第二十七轮；
  第二十六轮 §5 登记项）：抓帧子进程没产出文件时，它 `glob("/tmp/dsh-ros2/snapshot_*.jpg")`
  并取最后一个匹配——那是**本次运行从未写过的路径**。**实测**（`ros2` 在 PATH 上、抓帧包未安装
  的真实情形）：在该目录放一个文件后，`capture_scene()` 返回的就是它，而它的返回值正是要送进
  VLM 上传路径的 `image`。现在只接受"本次运行写、位于本次 `mkdtemp` 私有目录内、是我们自己的
  常规文件（非符号链接）"，否则返回空串——**写侧有门、读侧没门**的同一族缺口到此闭环。
  （撤门实测：换回 glob → "capture_scene no longer globs the shared temp root" 变红。）
- **state 客户端不验证 socket 的对端是谁，于是在可预测路径上"谁先 bind 谁就是数据平面"**
  （第二十七轮）：`UdsStateClient` 直接 `createConnection(socketPath)`，没有任何校验，而默认路径
  在 `1777` 的 `/tmp` 里。**实测**（跑构建后的 `lib/`，PoC 见维护文档 §32）：别人在该路径上
  `bind()` 一个假 sidecar，客户端连上去并把它答复的 `obstacle_front = false` 当作机器人状态交给
  模型；该路径上的**符号链接被跟随**（可指向磁盘任意 socket）。协议本身没有鉴权，Node 也不暴露
  `SO_PEERCRED`，所以唯一可判的是**坐标归属**：新增
  `packages/common/src/local-socket.ts` 的 `checkLocalSocketPeer()`，在 `connect` **之前**拒绝
  符号链接 / 非 socket / 属主不符 / 组或其他可写 / 父目录可写且非粘滞（`PEER_*` 结构化错误码）。
  服务端同步补上 bind 目录判据（`$HOME` 下走 `private_paths`，其他位置要求"属主私有或粘滞"）。
- **`state.tcp` 文档写的 `"host:port"` 形式从来不可用**（第二十七轮）：旧代码是
  `createConnection({ host: '127.0.0.1', port: Number(socketPath) })`，把 `"127.0.0.1:9000"`
  喂给 `Number()` 得到 `NaN` ⇒ `ERR_SOCKET_BAD_PORT`（实测）。现在由 `parseTcpTarget()` 解析
  `"9000"` / `"127.0.0.1:9000"` / `"[::1]:9000"`，并且**只接受回环**——无鉴权的 socket 协议无法
  验证远端对端，非回环主机直接拒绝（`PEER_REMOTE_HOST`）。
- **机器人档案（含 `safety` 段）被写成了"其他用户可改"**（第二十六轮）：`robot_profile.py` 的四处
  写入（`register` / `safety set` / `topology snapshot` / `topology learn`）都是
  `os.makedirs(dir)` + `open(path, "w")`，权限完全由 umask 决定。**在一个全新 `$HOME` 里实测**
  （宿主 umask 002）：`~/.dsh-ros2` **0775**、`robots/` **0775**、`robots/<name>.yaml` **0664**。
  那个文件里正是 `safety` 段——`motion_validate` 校验轨迹用的限位、`safety_monitor` 判定的
  阈值，以及 `require_limits` / `validation_ttl_ms` / `workspace` / `estop` 全在其中，于是同一台
  机器上的另一个本地用户可以改写**安全包络**。`~/.dsh-ros2` 在多数机器上是 `0700` 只是因为
  `secrets.ts` 顺手 chmod 了它自己写入的那一个目录——**没配 VLM Key 的机器上，第一次
  `robot_register` 就会建出一条 0775 链**。现在新增
  `packages/common/scripts/private_paths.py`（TS 侧 `runtime-dir.ts` 的 Python 对应实现），
  四处写入统一走 `ensure_profile_dir()` + `write_private_file()`：逐层 `0700`、符号链接 /
  非目录 / 属主不符直接拒绝、自己的宽权限目录收紧、文件 `0600`，且**先写临时文件再
  `os.replace`**——替换的是目录项，所以种在档案路径上的符号链接会被**换掉而不是被跟随**。
  `load()` 只在读取时**报告**旧权限（不改写），让升级前装好的机器可见。
- **`ros2_zero_pose_semantics` 把脚本写到固定 `/tmp` 路径、然后执行那个路径**（第二十六轮）：
  `publish_zero_joints()` 写 `/tmp/zero_pose_joints.py`（`open(…, "w")`）再
  `Popen(["python3", "/tmp/zero_pose_joints.py"])`。**实测**：在该路径预置一个指向受害文件的
  符号链接后调用**真函数**，受害文件被生成脚本覆写（`ORIGINAL` → 脚本内容），子进程接着执行
  该路径——写入与执行解析的是同一个可预测坐标，攻击者只要在 close 与 exec 之间换掉链接，
  就能决定受害者执行的代码。现在每次运行 `mkdtemp` 一个私有目录（`0700`），脚本 `0600` 写入
  并执行该目录内的**真实路径**；渲染帧也落在同一目录（不再用
  `/tmp/zero_pose_scene_<ts>.jpg`）；`confirm` 写 `~/.dsh-ros2/zero-pose.yaml` 同样收紧为 `0600`。
- **`pty_session.py` 的"这是不是自己的目录"判据与 TS 侧不一致**（第二十六轮；第二十五轮 §5
  登记项）：工具层已用 `ensurePrivateRuntimeDir` 门住 `$TMPDIR/dsh-ros2/pty`，但 helper 被**直接
  当 CLI 跑**时只强制了模式——`os.makedirs(exist_ok=True)` 会**穿过**符号链接、会安静地写进别人的
  目录，`_chmod_quietly` 还把 chmod 失败吞掉，而 `<sid>.in` 是被驱动进程的 stdin（命令通道）。
  现在两侧共用同一套判据（Python 侧 `private_paths.ensure_private_dir`，拒绝时退出码 3），
  并新增 `packages/common/tests/private-paths-parity.spec.ts`：**把同一组磁盘形状同时喂给 TS 与
  Python，要求两者给出完全相同的裁决与拒绝码**（缺链自建 / 自己的 0775 收紧 / 叶子与中间层
  符号链接 / 普通文件 / 属主不符（uid 注入）/ 锚点之外不改模式）。"同一判据两份实现"由此从
  "事故源"变成"被测试钉住的纵深"。
- **用例 425 → 450 例**（第二十七轮 **+25**：common +14 对端判据矩阵、state +11 客户端拒绝 / TCP /
  两端默认路径对账），Python 自检另 **69 → 82 项**（`zero_pose` 15 → 21 读侧、新增 `image_snapshot`
  7 项并接进 vision 的 `test` 脚本），sidecar 自检 **11 → 19 场景**（bind 目录判据 / 残留 inode /
  默认路径）。撤门实测：客户端删掉对端判据 → **5 例红**（含"假数据平面一次连接都没收到"）；
  `image_snapshot` 换回裸 `os.makedirs` → **4 项红**（目录实测 `0o777`）；`capture_scene` 换回
  `glob` → **1 项红**。
- **用例 415 → 425 例**（第二十六轮 +10：common +7 一致性、core +3 helper 拒绝），Python 自检
  另 **+34** 项（`robot_profile` 29 → 38、`zero_pose_semantics` 6 → 15、新增 `private_paths` 16）。
  撤门实测：档案写入改回 `open(path, "w")` → **4 例变红且文件实测 `0o666`**；
  `publish_zero_joints` 改回固定 `/tmp` → **3 例变红**；helper 判据改回"只 chmod" → **3 例变红**。
- **固定 `$TMPDIR` 运行目录从来不是"自己的目录"**（第二十五轮）：`$TMPDIR` 是 1777 sticky
  目录，所以**任何固定名字都可能被别人先建**——建成他拥有的目录，或建成符号链接。而这三处固定
  路径此前都是直接 `mkdir -p` 后开写：`$TMPDIR/dsh-ros2-moveit`（**计划轨迹**）、
  `$TMPDIR/dsh-ros2/pty`（**PTY 会话文件**，`<sid>.in` 就是被驱动进程的 stdin，即命令通道）、
  `$TMPDIR/dsh-ros2`（截图、相机取帧，以及下载后**要被执行**的安装脚本）。
  **实测修复前** `ls -ld /tmp/dsh-ros2-moveit` = `drwxrwxr-x`（umask 002 + `mkdir`）——
  同组用户可读、可替换。这条落在运动路径上：`moveit_move` 写一条规划 → 校验 → 审批 →
  **重新校验同一个路径** → 执行，而审批摘要展示的是校验结论、不是轨迹本身，于是"校验过的轨迹"
  与"执行的轨迹"可以不是同一条（另一条仍然限位合法）。现在四处写之前统一走
  `ensurePrivateRuntimeDir`：符号链接**直接拒绝**（不看目标——链接可在检查与写入之间被换掉）、
  不是目录拒绝、属主不是自己拒绝、存在且是自己的则收紧到 `0700`、不存在则以 `0700` **逐层**
  创建（每一层都 lstat 复核，递归 mkdir 不会穿过别人的目录）。判据与 `scripts/verification/`
  同一套。新增 8 例测试（含"符号链接中间层不得被 mkdir 穿过"与"属主不是自己"的 uid 注入）。
- **截图 / 取帧的 `output` 是免审批的任意路径写入**（第二十五轮）：`ros2_screenshot`、
  `ros2_gui_observe`、`ros2_image_snapshot` 的写入目标是调用方给的，旧实现是
  `path.isAbsolute(x) ? x : path.join(dir, x)`。用**已构建的 `lib/`** 实测：
  `'shot.png'` → `/tmp/dsh-ros2/shot.png`（正常）；`'../../etc/evil.png'` → **`/etc/evil.png`**
  （相对名静默逃出截图目录）；`'/home/…/index.html'` → **原样接受，`.html` 也照写**。
  也就是说一个免审批工具可以用图片字节覆盖**任意可写文件**。现在目标先判：扩展名必须是
  `.png`（截屏）/ `.jpg|.jpeg`（取帧）、不能是符号链接 / 目录 / 设备 / 多硬链接文件、父目录
  必须存在；截图目录内免审批，**目录外需要审批**（fail-closed，`APPROVAL_DENIED`）。
  这些"拒绝"不能由审批替代：链接或 inode 可以在检查之后被换掉。新增 6 例测试（core）+
  6 例（vision），撤门实测分别 9 例 / 5 例变红。
- **轨迹输入没有类型与大小门**（第二十五轮）：`moveit_move {mode:'trajectory'}` 与
  `motion_validate` 读调用方给的路径。`/dev/zero` 这种**永不 EOF 的字符设备**会被直接
  交给 `readFile` 与 helper 的 `open().read()`，一个符号链接会被跟随，任意大文件会被整体读入。
  现在 `lstat` 先行：符号链接（`TRAJECTORY_SYMLINK`）、非常规文件
  （`TRAJECTORY_NOT_REGULAR_FILE`）、超过 **64 MiB**（`TRAJECTORY_TOO_LARGE`，一条规划轨迹
  通常 ~1 MB）一律拒绝且**不读**。新增 5 例测试（不存在 / 设备 / 符号链接 / 超预算 / 计划目录私有）。

- **VLM 上传面只查了"是不是图片"，没查"有多大"**（第二十四轮）：第二十二轮把
  `ros2_vision_describe` 的 `imagePath` 改为**按文件内容**判定（扩展名不再可信），但头部嗅探通过之后
  仍是一句 `readFile` 把**整个文件**读进内存、base64（4/3）后一次性 POST 到第三方网关。实测
  300 MB、头部为合法 PNG 签名的文件：通过校验、耗时 400 ms、RSS **59 MB → 759 MB**（+701 MB，
  即缓冲区 + base64 字符串）。再往上就是宿主 agent 进程（连同其中**所有会话**）被 OOM 杀掉；
  外发量同时是文件的 4/3 且**无审批**。讽刺的是 `readHead` 的注释（同文件上方十余行）已经写下了
  这条规则——"多 GB 的视频、或者 `/dev/zero` 这种永不 EOF 的字符设备，都必须在不整体读入内存的
  前提下被拒绝"——**有界读取被用在了嗅探上，没有用在加载上**。
  现在 `stat` 先判：必须是**常规文件**（FIFO/设备/目录按类型拒绝）、大小 ≤ **20 MiB**（两个网关
  文档化的内联图片上限量级），符合才进入有界流读取，且**实际读到的长度必须等于 `stat` 报的长度**
  （读取期间被改动即报错）。顺序是**有意义的**：`detectImageMime` 要开流，而对 FIFO 开流会阻塞到
  有写者出现，所以类型检查必须排在嗅探**之前**，否则永远到不了。新增 3 例测试（`/图片过大/` 断言
  + 拒绝时 RSS 不得按预算量级增长 + 恰好等于上限仍为图片 + `/dev/null` 与目录按非常规文件拒绝），
  分别删掉两道门各有 2 例 / 1 例立即变红。**边界**：这条只限住 TS 侧的外发路径；
  `ros2_vlm_analyze` 把路径交给仓库外的 `dsh_ros2_vlm` 节点。
- **验证装置的固定 `/tmp` 运行目录可被他人预置**（第二十四轮）：`scripts/verification/measure.mjs`
  与 `system.sh` 必须指向**同一个**运行目录，所以它不是测试 fixture、不能换成 `mkdtemp`。代价就是
  固定路径的老问题：它在一个 1777 的目录里，本机任何用户都能先建 `/tmp/dsh-ros2-verification`
  （或做成符号链接），装置随后把 URDF / 机器人档案写进这个**不属于自己**的目录，并 `spawnSync`
  一个 helper 把它们读回来。两侧现在**同一套拒绝**（同一判据、同一顺序、同一句措辞、退出码 3，
  并提示改 `VERIF_RUN_DIR`）：符号链接**直接拒绝**（不按目标判定——链接可在检查与写入之间被换掉，
  而"指向真实路径"正是 `VERIF_RUN_DIR` 的用途）；不是目录拒绝；属主不是自己拒绝；权限宽于 `0700`
  拒绝；不存在则以 `0700` 创建。实测五种情形（`0755` / root 所有 / 普通文件 / 符号链接 / 全新路径）
  两侧给出**逐字相同**的结论。**边界**：这是"拒绝"，不是沙箱——它对一个本来就能写该路径的用户无效，
  预置目录那一类残留竞态由属主校验兜住。

- **`ros2_vision_doctor` 的 API Key 报告按"形状"判断，于是自己说反话**：`apiKeyPlaintext` 只看 key 是否
  `startsWith('sk-')`，`source` 则从**已经被折叠成单个字符串**的 key 重新推断。两个后果都在本机现场成立：
  ①进程用 `${VLM_API_KEY}` 注入（报告里 `source: env`、`fromEnv: VLM_API_KEY`），却同时给出
  `plaintext: true` 并警告"建议改用环境变量注入（${VLM_API_KEY}）"——**建议的正是它已经在用的做法**；
  ②`apply` 阶段已把密钥文件里的 key 折进 `meta.apiKey`，`resolveApiKey` 再也分不清三个来源，于是
  **来自 0600 密钥文件的 key 被报成 `config`**（若配置了 `${VAR}` 而该变量为空，则被报成 `env`），
  把用户引去检查 profile 配置，而 key 其实在仓库外的密钥文件里；`source: 'secrets'` 仅剩
  "挂载之后才用 `ros2_vision_set_key` 写入"这一种情形才可能出现。
  修复＝**在三个来源还没合并时就把来源定下来**：`secrets.ts` 新增 `resolveApiKeyOrigin()`，`apply` 调用一次，
  经 `VisionMeta.apiKeySource` 下传，doctor 优先采用它。`plaintext` 从此只表示"**字面量写在插件配置里**"
  ——那份会被复制/分享/入库的文件；告警文案同步写明这一点（不再把环境变量注入说成问题）。
  新增 9 例测试：`secrets.spec.ts` 用**旧表达式并排求值**证明"用哪个 key"未变、只是来源报得准；
  `vision/tests/index.spec.ts` 用真实 Cordis `Context` 挂载 vision bundle，分别以**环境变量 / 配置字面量 /
  临时密钥文件**（`DSH_ROS2_SECRETS`）三种来源读活报告。撤掉修复后 3 例立即失败
  （`expected true to be false`、两处 `expected 'config' to be 'secrets'`）。
- **`ros2_vision_doctor` 的安装根派生在运行期拿不到配置的 `rosSetup`（接线缺口）**：上一轮把候选安装根改为
  **从 `deps.rosSetup` 派生**，但 `packages/vision/src/index.ts` 组装 `VisionToolDeps` 时**没有把这个字段转交进去**
  （core 在第十轮已转交，vision 漏了）。后果不是"少一个候选"，而是**派生永远看不到配置的链**：tool 回退到自动探测的
  `/opt/ros/<distro>/setup.bash`，而 `/opt/ros/<distro>` 按设计**不是** colcon 安装空间，于是 `installDirs` 恒为 `[]`、
  `built` **恒为 false**——正是 `ToolDeps.rosSetup` 文档注释警告的那种"报的是自动探测前缀、命令却按配置跑"的错位。
  运行期实测（重启后的活进程）：`ros2_vision_doctor` 返回 `workspace.installDirs: []`，同一时刻 `ros2_env_check`
  报的 `setup.prefix` 却是配置里那条 `lite_delivery_aio` 链 ⇒ **doctor 与命令缝在回答两个不同的环境**，
  而"两者回答同一个已解析前缀"恰是上一轮那条修复自己声称的性质。
  修复＝一行的转交，加一组**类不变量**测试 `packages/dsh-ros2/tests/run-seam-wiring.spec.ts`：
  ①**静态**——凡在 `tools.ts` 里读 `deps.rosSetup` 的 bundle，其 `index.ts` 必须出现 `rosSetup:`（下个 bundle 漏传
  即失败；本类缺陷已出现两次：core 第十轮、vision 第十一轮，故不再只钉单个事故）；②**行为**——用真实 Cordis
  `Context` 挂载 vision bundle 并执行 doctor，断言安装根来自**配置的链**（多工作区链的两段都要在，且不得出现
  `/opt/ros/<distro>/…`）。撤掉那一行后 3 项新测试**全部失败**，报错为
  `expected [] to include '/tmp/dsh-runseam-…/install'`——与线上报告 `installDirs: []` 逐字同形。
- **`ros2_vision_doctor` 探测一个写死的、早已不存在的安装根**：候选目录里硬编码了 `/tmp/vlm_ws/install`
  （一台历史本机的 colcon 工作区，目录已被删除），于是**每一份**报告都会列出一个不可能存在的构建位置。
  现在安装根**从运行缝真正 source 的环境派生**：`workspaceRoot/install` 加上 `rosSetup` 全链中每个
  colcon 工作区的 `…/install`（新增 `dsh-ros2-common` 的 `setupSourcePaths()` 读取**所有** `source` 段，
  而非只看第一段）。这样两点同时成立：目录已消失的工作区**不会被当成构建位置广告出去**；`built` 也
  **不可能声称一个运行期 source 不到的东西**——doctor 与命令缝回答的是同一个已解析前缀。`/opt/ros/<distro>`
  刻意**不**当作安装根（它是发行版前缀，不是 colcon 安装空间）。回归测试（vision +4）断言"已删除的工作区
  被剔除""旧字面量不再出现"，并验证**撤掉实现后新测试立即失败**。
- **`runCommand` 把 setup 前缀与命令直接拼接**：前缀以 `&&` 结尾且无尾空格时（线上部署配置正是如此，
  见上面的"整链校验"），真正执行与**回显**的字符串是 `… source /tmp/vlm_ws/install/setup.bash &&ros2 'node' 'list'`。
  shell 对 `&&ros2` 与 `&& ros2` 的解析**完全一致**，因此这**不是**功能缺陷；但每一条失败信息里回显的都是
  这个样子，本轮诊断真故障时它确实先把人引向"命令拼错了"。修复在**构建 shell 字符串处**插入分隔符，
  `data.setup.prefix` 仍逐字节等于配置（配置的忠实回显不因此改变）。
  回归测试已验证有效性：**撤掉修复后新测试立即失败**（`expected 'Command failed: bash -lc source … &&bash…'`）。
- **`ros2_env_check` 在探针失败时无条件否认 rosSetup 有问题**：告警文案写死"这通常说明探针命令在该进程
  环境里失败，**而非 rosSetup 路径无效**"——在"链尾被删"的现场，同一行的 stderr 恰恰就是
  `bash: line 1: /tmp/vlm_ws/install/setup.bash: No such file or directory`，诊断在自相矛盾。
  现在该判断来自**环境解析本身**：有缺失段时告警点名缺失路径（并说明该段已被剔除，失败原因仍以 stderr
  为准；若无可回退 setup 则直接指出失败点是配置），只有在没有任何缺失段时才保留原文案。
- **根脚本 `typecheck` / `test` 在"干净 clone"（CI）上必然失败**（第九轮的在途分支从未开 PR，
  故这条首次由 CI 抓出）：`packages/dsh-ros2/tests/mount.spec.ts` 按**真实包名**导入 6 个 bundle，
  而 TypeScript 与 vite 依据各包 `package.json` 的 `types` / `main` 解析到 `lib/`；旧脚本却只在
  类型检查前构建 **`dsh-ros2-common` 一个包**，其余包的 `lib/` 在 CI 里并不存在 —— 于是该测试文件
  报 6 条 `TS2307: Cannot find module 'dsh-ros2-…'`，类型检查直接失败（`test` 步骤同因，只是还没跑到）。
  本地全绿的原因正是工作区里**留着上一轮构建的 `lib/`**：典型的"本地绿、CI 红"。
  修复：根 `typecheck` / `test` 改为先 `pnpm run build`（`pnpm -r build` 按拓扑序构建：common →
  各域 bundle → 聚合包）再 `pnpm -r typecheck` / `pnpm -r test`，使每个根脚本在干净 clone 上自足。
  实测从"删掉全部 `lib/`"起：`typecheck` 8.3s 全绿、`test` 8.0s 全绿（277 例）。
- **`ros2_env_check` 把探针自身的失败怪到环境头上**：探针超时 / 退出码非 0 / 有输出但没有包计数标记时，
  旧实现一律报"未检测到可见 ROS2 包——环境可能未 source 或 rosSetup 路径无效"。现在返回
  `data.probe = { exitCode, timedOut, durationMs, stdoutBytes, stderrTail }`，并按形状分别措辞
  （超时 / 输出不可解析 / 缺少标记 / 真的 0 可见包），**只有最后一种才指向 sourcing**。
  触发场景是实测的：一个有 source 的环境因 `ros2 pkg list` 在该进程里挂住，被误报成"未 source"。
- **`robot_profile.py` 的 `find_tf_root()` 在 ROS2 Jazzy 上解析失败**（issue #21，与 issue #14
  同一根因——当时只修了 TS 侧的 TF 工具，漏了 profile 脚本）：
  - `/tf_static` 有数据时，`--field transforms` 输出的是**单行 Python repr**
    （`child_frame_id='chest'`，字段用 `=` 而非 `:`），旧实现按行 `split(":", 1)[1]`
    直接抛未捕获的 `IndexError`，使 `robot_register` **以异常结束**；
  - `/tf_static` 静默时旧实现**静默写入空 `tf_root`**，下游（离屏渲染 Fixed Frame、
    TF 完整性基线）因此拿到空根帧。
  修复：
  - 新增与输出格式解耦的纯函数 `parse_tf_edges()`（同时接受 YAML 与 repr 两种形状）、
    `tf_root_from_edges()` 与 `urdf_root_link()`；`find_tf_root()` 改为**不带 `--field`**
    采样（默认 YAML 可解析），并返回 `{root, source}`（`tf_static` / `urdf` / `unresolved`）。
  - **语义修正**：`tf_root` 取"只作父、不作子"的帧（真正的根），而不是旧实现的
    "第一条边的 child"（那是叶子）；无 TF 可采样时回退为 URDF 根 link。
  - **不再静默**：`register` 写入 `tf_root_source`，并在根帧为空或回退时返回显式
    `warnings`；`robot_load` 遇到空 `tf_root` 也会在结果里给出可操作的告警。
  - 新增 13 项离线自检（含 issue 原文的 Jazzy repr 样本——旧实现在该样本上必抛
    `IndexError`），随 `dsh-ros2-common` 的 `test` 脚本进入 CI。
  - 已在**真实 ROS2 Jazzy + `static_transform_publisher`** 上端到端复核：
    `find_tf_root` → `{root: base_link, source: tf_static}`；停止广播者后 →
    `{root: base_link, source: urdf}`；旧实现在同一份 live 输入上复现 `IndexError`。
- **`parseJsonOrRaw()` 被 ROS2 中间件的 stdout 日志击穿**（本轮验收测量时现场发现）：
  FastDDS 在 `/dev/shm` 不可用等情况下会把 shared-memory 传输错误写到 **stdout**（不是 stderr），
  于是"把整个缓冲区当作文档 `JSON.parse`"必然失败，所有 helper 支撑的工具**静默降级为
  `{ raw: … }`**——实测在健康的 10 节点系统上 `ros2_topology` 报 **`nodes: 0`**。
  修复：用**字符串感知的括号配对**（候选数有上限）在缓冲区中定位那个 JSON 文档再解析；
  日志噪声本身含方括号（`[RTPS_TRANSPORT_SHM Error]`）算不出结果，因此候选必须
  "找到匹配闭括号**且**能解析"才成立；完全不含 JSON 的文本仍回退 `{ raw }`。新增 4 例回归测试。
- `ros2-diagnostics` 技能内容**截断**（`2ebe3a4` 引入）：`## MoveIt2 motions` 小节头与其首句在替换时被删除，却留下了残句
  （`s \`srdf\` for a direct path), returns …`）。该残句还**无条件**介绍 `moveit_discover` / `moveit_move`——技能内容是静态的
  （不同于按已注册工具重建的系统提示），所以只装 core 的安装会被引导去移动它根本没有挂载的机器人。已删除残句；
  运动引导改由 `dsh-ros2-moveit` 的 `robot-motion-control` 载体承担。
- `ros2_process_cleanup` 的 `signal` 参数（安全扫描发现）：该值此前**未加引号**直接
  插进 `bash -lc` 清理脚本（`kill -${signal} $pids`），传入 `"TERM; echo pwned"` 之类
  的值即可在批准后、存在匹配进程时**执行任意 shell 命令**。现只接受合法信号名
  （`TERM`/`SIGKILL`…）或 1–2 位数字，其余在**批准之前**即以 `INVALID_PARAM` 拒绝，
  且通过校验的值在拼接处再做 `shq()` 引用（纵深防御）。新增 2 例回归测试（core）。
- 机器人档案名**路径越界**（安全扫描发现）：档案名被直接当作文件名拼接
  （`~/.dsh-ros2/robots/<name>.yaml`），`robot_register` / `robot_load` /
  `robot_topology` 传入 `../..` 之类的名字即可在档案目录**之外读写 `.yaml`**（已复现
  写入工作区）。修复分三层：
  - `robot_profile.py` 新增 `safe_name()`（单个安全路径分量）并在 `main()`、
    `register()`、`load()`、`read_profile_yaml()`、`_profile_path()` 统一强制；新增
    离线 `--selftest`（17 项检查，无需 ROS2/PyYAML）并接入 `dsh-ros2-common` 的
    `test` 脚本，CI 每次回归。
  - `dsh-ros2-common` 新增共享判定 `isSafeProfileName()`；`resolveProfilePath()` /
    `loadRobotProfile()` 对不安全的档案名**直接失败关闭**，不再产生子进程。
  - profile 工具 `robot_register` / `robot_load` / `robot_topology` 在**批准提示与
    子进程之前**返回 `INVALID_NAME`。新增 5+1 例回归测试（common + profile）。

- `ros2_zero_pose_semantics` 的 Python 助手 `zero_pose_semantics.py`（安全扫描发现，
  三处注入面）：
  - `ensure_rsp()` 把 **URDF 文件内容**单引号插值进 `bash -lc` 字符串——URDF 含
    单引号即可逃逸执行 shell。改为**纯 argv 列表**启动
    `robot_state_publisher`（新增可单测的 `build_rsp_args()`），URDF XML 作为
    单个 argv 元素，彻底不经 shell。
  - `publish_zero_joints()` 把 URDF 里的**关节名**格式化进生成的 Python 源码
    （`'''…'''`），含 `'''` 的名字可逃逸。改为把关节名以 **单个 argv 元素（JSON）**
    传入，子脚本用 `sys.argv[1]` 解析，源码不再包含任何名字。
  - `write_config()` 把自由文本 description 用裸双引号写入 YAML，含 `"`/换行可
    **注入额外 YAML 键**。改用 `json.dumps()`（JSON 字符串即合法 YAML 双引号标量）。
  - 新增 `--selftest`（6 项检查，无需 ROS / PyYAML），并接入 `dsh-ros2-profile`
    的 `test` 脚本（对齐 sidecar selftest 模式），CI 每次运行都会回归验证。
- `robot_register`（自动拉起）与 `robot_safety_start`：启动 `safety_monitor` 的命令
  改为经 `shq()` 转义 profile 路径（提取共享纯函数
  `buildSafetyMonitorCommand()` 到 `dsh-ros2-common`）。此前手动单引号包裹
  （`--profile '${profilePath}'`）在路径含内嵌单引号时可逃逸进 `bash -lc`，含空格
  路径也不稳。新增 2 例回归测试（common）。
- `ros2_install {action: "start"}`：把下载命令里的**安装源 URL/路径**（用户传入的
  `installer`）与 `bootDir`/`boot` 改为 `shq()` 单引号转义（提取为可单测的
  `buildRos2InstallDownloadCommand()`）。此前 `curl -fsSL ${installer}` 直接把
  用户输入原样拼进 `bash -lc` 字符串，`installer` 含 `;`/`&`/`$(...)` 等元字符可
  **逃逸注入**，含空格的本地路径也会使下载失败。新增 1 例回归测试（断言下载命令
  把 `installer` 作为单个 `shq()` shell 词输出）。
- `ros2_workspace {action: "use", path}`：把 `source <path>` 前缀中的工作区
  **路径做单引号 shell 转义**（`shq()`），不再把用户路径原样插进 `bash -lc`
  字符串。既修复**注入面**（路径含 `;`/`&`/`$(...)` 等元字符可逃逸），也修复
  **含空格路径**（如 `my workspace` 之前 source 会失败）。同步让
  `extractSourcePath()` 能反解析单/双引号包裹的路径（de-quote），使存在性检查
  与 `show` 展示仍对真实路径生效。新增 2 例回归测试（common +1、core +1）。
- `ros2_install` PTY 交互测试：在无法分配 pty 的无头/容器环境（devpts 以
  `ptmxmode=000` 挂载，非 root 无法 `pty.openpty()`，报 "out of pty devices"）
  改为 **skip**（`it.skipIf` 探测，CI/有 pty 环境仍完整运行），不再让整个
  测试套件在该类环境红掉。
- 对齐工具数量元数据到实际注册集：`dsh-ros2-core` 描述 tools **(33)→(59)**、
  `dsh-ros2-vision` **(5)→(7)**、`dsh-ros2` 聚合包 "75 tools"→"79 tools"；同步
  两个 inventory 测试标题（core (37)→(59)、vision (5)→(7)）与 README 包树。
- 修正工作区 vitest 用例计数：README/README_CN "166 例"→**182 例**（CI 环境下
  含 PTY 测试全量通过；本机无 pty 时那 1 例 skip）。

### Fixed

- **命令名不再原样插进 `bash -lc`，且唯一接受"预制 shell 串"的入口被删除**（第三十二轮）：
  上一轮把后台子进程接回 run seam 时新增了 `spawnRosShellJob(command: string)`，它把一个
  **未加引号的字符串**直接拼进 `bash -lc`；唯一调用方 `buildSafetyMonitorCommand()` 之所以安全，
  只因为它自己记得调 `shq()`。CodeQL 因此报出 2 条 `js/shell-command-constructed-from-input`
  （`packages/common/src/runner.ts`，medium）——判据挂在**调用方**而不是工厂，正是上一轮自己命名的形状。
  - `buildSafetyMonitorCommand(): string` → **`buildSafetyMonitorArgv(): string[]`**：profile 路径
    作为一个 argv 元素流动，引号化只在 `renderCommand()` 里做一次（`robot_register` /
    `robot_safety_start` 两处调用点改为 `spawnRosJob('ros2', buildSafetyMonitorArgv(p), …)`）。
  - **删除 `spawnRosShellJob`**（含 `dsh-ros2-common` 的导出面）：结构上不再存在"把裸字符串交给 shell"的 API。
  - 新增 **`assertCommandName()`**：`renderCommand()` 过去给每个**参数**加引号、却把**命令名**原样插入，
    于是 `spawnRosJob('payload; rm -rf ~', …)` 这种调用会把 shell 语法当命令名执行。现在命令名按
    `[A-Za-z0-9_./:@+,-]` 校验、越界直接抛 `INVALID_COMMAND_NAME`（所有调用点传的都是字面量，
    因此这拦的是契约违规，而不是正常用法）。没有改用加引号：那会让每条上报的命令变成
    `'ros2' 'topic' 'echo'`，可读性下降而没有额外安全收益。
- **`pnpm` 的依赖状态自检把 `pnpm run build` / `test` 卡在沙箱里**（本轮环境观察，非代码缺陷）：
  本机 content-addressable store 在 `~/.local/share/pnpm/store`（工作区之外），只读沙箱里
  `pnpm audit` / `pnpm install` 会以 `ERR_SQLITE_ERROR` 失败，且 `pnpm run` 会**自动**先跑 `pnpm install`。
  本轮的验收线因此用 `pnpm --config.verify-deps-before-run=false run build|test` 跑（依赖已安装）。

### Fixed

- **点名了机器人、却读不到它的档案时，限位校验整条消失**（第三十轮开的分支，第三十四轮合入）：
  `loadRobotProfile` 用一个裸 `null` 同时表示两种互不相同的处境——「调用方没传 `robot`」
  （profile 驱动的限位按文档**有意**不启用）与「调用方**点名**了机器人、但档案读不出来」
  （它携带的限位 / 工作空间 / 新鲜度 / `require_limits` **悄悄停止生效**）。两者都以
  `limits: {}` + `require_limits: false` 进入 `buildMotionValidationConfig`，即「没有限位要检查」。
  **实测**（同一个 Python 校验器、同一条越界轨迹 `j0 = 99 rad`、限位 `±2.0`）：

  | 档案状态 | 校验器结论 |
  | --- | --- |
  | 可读 | `safe: false` · `status: fail` · `关节 j0 点 0 位置 99.0000 超出 [-2, 2]` |
  | 读不出来 | **`safe: true`** · **`status: pass`** · `joint_limits: unknown` |

  这个控制救不了自己：`require_limits` 本身就写在**读不出来的那个档案里**；而
  `robot_profile.py load` 对 `0600 → 0000` 的档案返回 `{"ok": false, "error": "Permission denied"}`，
  旧加载器把它折成 `null`，于是「读到空」与「没要求读」在工具面无法区分。
  - **common**：新增 `loadRequestedProfile()`，保留失败原因
    （`PROFILE_UNREADABLE` / `PROFILE_NAME_UNSAFE`）；`loadRobotProfile()` 改为委托它，
    并**保持原有返回形状**（老调用方行为不变）。
  - **moveit**：`moveit_move` 在**规划 / 校验 / 审批之前**拒绝执行模式（`planOnly` 仍可规划用于诊断，
    但结果带明确告警）；`motion_validate` 拒绝给出它没能建立的「已校验」结论。
  - 用例 **+4**（moveit 21 → 25）；撤掉守卫 **3 红**，「不传 robot」的 opt-out 对照仍绿。
    顺带修掉两个**因为写错而一直是绿的**旧桩：`args.includes('file.py')` 对**完整路径**做精确比较，
    永远不匹配。
- **GUI 会话的「已启动」只凭一个 pid**（第三十四轮）：`GuiManager.start()` 过去只检查 `spawn()`
  是否给出了 pid，于是一个**立刻退出的子进程**也会被报成 `started: true` 并登记为活跃会话。
  这与第三十一轮修掉的后台任务谎话是同一句，只是换了一个 spawn 点——而 GUI 是**最后一个**
  没有「等一会儿再说话」的 spawn 点。**本机实测**：`ros2_gui_start {app: rviz2, args: "--help"}`
  → rviz2 打印 usage、**0.35 s** 后退出，工具返回 `started: true`，`ros2_gui_list` 继续列出那个 pid，
  label 也被占了。
  - `start()` 现在是 **async**，并有一个**可测的启动窗口**（默认 **800 ms**）：窗口内退出 → 拒绝，
    并附**已净化**的输出尾巴（「为什么死」只在那一刻存在）；存活 → 登记会话。
  - 窗口长度来自实测而不是喜好：`rviz2 --help` **135 ms**、`ros2 run no_such_package_xyz exe`
    **210 ms**、`ros2 run rviz2 rviz2 --help` **351 ms**。`ros2 run` 要先付 Python 启动成本，
    **短于这个成本的窗口看不见它要抓的失败**——第一版写 300 ms 时，351 ms 那一例仍然是
    `started: true`（本轮实测记录在案）。
  - 子进程改为 `stdio: ['ignore', 'pipe', 'pipe']` 并有界排空（保留最后 8 KiB）：不排空会把
    子进程阻塞在写满的管道上，这是「为了让失败可解释」顺手开出来的新洞。
  - 子进程在窗口**之后**退出时，会话会被移除：`ros2_gui_list` 不再广告已经不存在的窗口，
    死 label 也不再挡住重试。
  - 用例 **+6**（core 171 → 177）；撤掉启动窗口与退出处理 → **4 红**，正是那 4 条断言。

## [dsh-ros2-vision 0.1.3] - 2026-09-02

### Fixed

- `image_snapshot.py`：话题（compressed/raw）与 `--v4l` 路径现在从 JPEG 头部
  解析真实宽高（Pillow），不再恒报 `width:0,height:0`——在三路 USB 相机实战
  调试中发现（`{"ok":true,...,"width":640,"height":480}`）。

## [dsh-ros2-vision 0.1.2] - 2026-09-02

### Added

- **API Key 拉起提示 + 单独存储（不落仓库、不上传）**：
  - **无 Key 时先拉起提示**：Key 解析链（config `apiKey` → `${ENV}` 引用 →
    本地密钥文件）全部为空时，key 消费工具返回明确 `VLM_API_KEY_REQUIRED`，
    指引 Agent **先向用户询问获取 API Key**。
  - **`ros2_vision_set_key`**（L2，需批准）：把用户提供的 Key 写入
    `~/.dsh-ros2/secrets.json`（0600 权限、0700 目录，**仓库外**）——永不
    提交 git、永不打包进 npm、永不参与任何上传、结果永不回显 Key。
  - **惰性解析**：工具在每次调用时按解析链重新取 Key，会话中途
    `ros2_vision_set_key` 后无需重启即可生效；apply 时亦会回落到密钥文件。
  - **`ros2_vision_doctor` 增强**：apiKey 状态含 `source`
    （config/env/secrets/missing）、密钥文件元信息（路径/存在/权限/是否有
    key）；`missing` 时告警并给"拉起提示 → set_key"指引。
  - 密钥文件路径可用 `DSH_ROS2_SECRETS` 覆盖；`.gitignore` 增加
    `secrets.json` / `*.secrets.json` / `.dsh-ros2/` 兜底，npm `files` 白名单
    不含密钥文件。
  - skill 新增 "API key: prompt → store locally" 一节。

### Changed

- vision 0.1.1 → **0.1.2**；vision 工具 6 → **7**（+ros2_vision_set_key），
  全集 78 → **79**；vision 测试 16 → **30**（新增 secrets 单测）。

## [dsh-ros2-vision 0.1.1] - 2026-09-01

### Added

- **视觉管线反馈落实**（取图与分析解耦、密钥不落盘、自检、降级提示）：
  - **`ros2_image_snapshot` 解耦**：改用独立脚本 `scripts/image_snapshot.py`（仅用发行版
    rclpy + Pillow/numpy），**无需构建 dsh_ros2_vlm 包**即可从话题取帧存 JPEG；新增
    `v4l` 参数（topic 静默时经 ffmpeg 从摄像头设备抓帧）。多模态 Agent 取图后可直接
    用自身模型看图（read_image）。
  - **`ros2_vlm_analyze` / `ros2_vision_analyze` 降级契约**：管线不可用时返回明确的
    `VLM_UNAVAILABLE` + 降级提示（取帧后 Agent 直接看图），不再静默空/失败。
  - **`ros2_vision_doctor`**（L1）：一次报告 vlm 工作区是否构建、vlm_node/vision_bringup
    是否运行、网关是否可达、可见图像话题、apiKey 状态（env 引用 / 明文告警），并给出
    构建与拉起指引。
  - **API Key 不落盘**：支持 `apiKey: ${VLM_API_KEY}` 环境变量引用（apply 时解析）；
    doctor 检测明文 `sk-` key 并告警。仓库配置示例改为 `${VLM_API_KEY}`。
  - skill `robot-state-vision-analysis` 新增 "Decoupled acquisition & degradation"。

### Changed

- vision 0.1.0 → **0.1.1**；vision 工具 5 → **6**（+ros2_vision_doctor），全集 77 → **78**；
  vision 测试 11 → **16**。

## [dsh-ros2-common 0.1.1 / dsh-ros2-core 0.1.5] - 2026-09-01

### Added

- **环境自愈 + 会话级工作区切换**（反馈：多工作区 ROS2 仓库环境配置痛点）：
  - **setup 回退链**（common `runCommand`）：会话覆盖 → 配置 `rosSetup` →
    `workspaceRoot/install/setup.bash` → `/opt/ros/<distro>/setup.bash` → 无 source。
    显式 source 路径不存在时**自动回退到链上可用项**，并在结果/错误中给出可操作诊断
    （`sourceOk` / `envNote`：缺失路径、已回退项、宿主 `AMENT_PREFIX_PATH`/`COLCON_PREFIX_PATH`）。
  - **`ros2_env_check`**（L1）：一次报告当前 source 哪个 overlay、路径是否存在、
    可见包/节点数——"环境没配好"一眼可见。
  - **`ros2_workspace`**（L1）：`use <ws>` 校验并设置会话级 source 前缀（**不改配置、
    不重启 DSH**）；`show` 查看生效 setup；`reset` 清除覆盖回到回退链。
  - **P2 技能**：`ros2-diagnostics` 新增"Environment recovery"章节——环境报错时的
    在会话内修复路径（env_check → workspace use → 回退链），不再默认工具可用。

### Changed

- common 0.1.0 → **0.1.1**；core 0.1.4 → **0.1.5**；core 工具 57 → **59**，全集 75 → **77**；
  common 测试 10 → **13**，core 测试 89 → **94**。

## [docs/build-fixes] - 2026-09-01

### Fixed

- **pnpm 11 build break**（issue #2）：`pnpm-workspace.yaml` 的
  `allowBuilds.esbuild` 是未解析占位符（`set this to true or false`），pnpm 11 报
  `ERR_PNPM_IGNORED_BUILDS`。改为合法值 `esbuild: true`（pnpm 11 格式），保留
  `onlyBuiltDependencies`（pnpm 10 兼容），并在根 package.json 声明
  `"packageManager": "pnpm@11.22.0"`。已用全新克隆 + pnpm 11.22.0 验证
  install/build 通过。
- **计数陈旧**（issue #3）：state/sidecar 拆分后文档仍写 7 个包 / 51 工具 /
  115 测试。统一更新为 **9 个包 / 75 工具 / 158 vitest + 10 sidecar Python
  场景**（README 双语、根 package.json description、聚合包 description）。

## [dsh-ros2-core 0.1.4] - 2026-09-01

### Added

- **补齐 ros2 CLI 子命令最后几个只读工具（3 个，core 54 → 57，全集 72 → 75）**：
  `ros2_service_type`（服务类型）、`ros2_service_find`（按类型找服务）、`ros2_action_type`（动作类型）。
- **覆盖度**：至此 ros2 CLI 全部日常子命令均有工具——枚举（pkg/colcon/rosdep/node/topic/
  service/action/param/interface/tf/graph）、采样与测量（echo+QoS/hz/bw/delay）、
  操作（pub/run/service_call/action_send_goal/param set·delete/lifecycle/component/
  daemon/bag/launch/install）、清理（process_cleanup）。日常调试不再需要绕 bash。

### Changed

- `dsh-ros2-core` 0.1.3 → **0.1.4**；core 测试 86 → **89**。

## [dsh-ros2-core 0.1.3] - 2026-09-01

### Added

- **日常调试批量 3（6 个工具，core 48 → 54，全集 66 → 72）**：
  - L1 只读：`ros2_topic_find`（按消息类型找话题）、`ros2_action_info`（动作类型与状态）、
    `ros2_param_dump`（转储节点参数）；
  - L2 审批：`ros2_param_delete`（删参数）、`ros2_lifecycle`（get/list L1 / set L2，
    管理生命周期节点状态）、`ros2_component`（list L1 / load L2，组件容器管理）。

### Changed

- `dsh-ros2-core` 0.1.2 → **0.1.3**；core 测试 77 → **86**。

## [dsh-ros2-core 0.1.2] - 2026-09-01

### Added

- **日常调试批量 2（11 个工具，core 37 → 48，全集 55 → 66）**：
  - L1 只读：`ros2_param_get`（读参数）、`ros2_interface_list` / `ros2_interface_prototype` /
    `ros2_interface_package`（接口枚举/原型/包成员）、`ros2_pkg_prefix` / `ros2_pkg_executables`
    （安装前缀/可执行文件）、`ros2_topic_bw` / `ros2_topic_delay`（带宽/延迟测量，超时终止按成功返回）；
  - L2 审批：`ros2_service_call`（调用服务，响应 repr 解析）、`ros2_action_send_goal`
    （发送动作目标，返回 goal id + 状态，支持 --feedback）、`ros2_daemon`（status L1 /
    stop·start L2，刷新过期图发现）。
- 至此覆盖：枚举、采样、测量（hz/bw/delay）、发布、通用执行、服务调用、动作目标、
  daemon 控制——日常 ROS2 调试调用需求基本不再需要绕 bash。

### Changed

- `dsh-ros2-core` 0.1.1 → **0.1.2**；core 测试 66 → **77**。

## [dsh-ros2-core 0.1.1] - 2026-09-01

### Added

- **补齐"运行/测量/发布"能力缺口**（此前只能绕到 bash 的四项）：
  - **`ros2_topic_hz`**（L1）：测量话题发布频率（`ros2 topic hz`，窗口均值/最小/最大/标准差/消息数；自然终止 = 测量超时，按成功结果返回）；
  - **`ros2_topic_pub`**（L2 审批）：发布消息（`ros2 topic pub <topic> <type> "<yaml>"`），支持 `-r` 频率、`-n` 限量 / `--once` / `-t` 限时，以及 `--qos-reliability` / `--qos-durability` 透传（可写 TRANSIENT_LOCAL 锁存话题）；
  - **`ros2_run`**（L2 审批）：运行任意已安装 ROS2 可执行文件（`ros2 run <pkg> <exec> [args]`）——前台（限时）或后台任务（jobId，DSH job 控制停止）；
  - **`ros2_process_cleanup`**（L2 审批）：按模式清理残留 ROS2 进程（`pgrep -f '[p]attern'` 自安全技巧，绝不杀掉工具自身进程）；
  - **`ros2_topic_echo` QoS 透传**：新增 `--qos-reliability` / `--qos-durability` 参数——读 TRANSIENT_LOCAL 锁存话题（如 `/safety_status`）不再需要绕到 bash。
- 工具数：core 33 → **37**；全集 51 → **55**。

### Changed

- `dsh-ros2-core` 版本 0.1.0 → **0.1.1**。

## [monorepo split] - 2026-08-26

### Changed

- **dsh-ros2 拆分为 7 包 pnpm monorepo**（`docs/plugin-split-plan.md`，ISP 收紧版）：
  `dsh-ros2-common`（共享库 + robot_profile.py 零复制）/ `dsh-ros2-core`（33 工具：
  L1 诊断 + L2 管理 + L3 GUI + ros2-diagnostics skill）/ `dsh-ros2-profile`（4 工具 +
  注册/检索 skills）/ `dsh-ros2-moveit`（4 工具）/ `dsh-ros2-safety`（5 工具 +
  safety/ ROS2 包 + safetyStrict）/ `dsh-ros2-vision`（5 工具 + vlm/+offscreen/
  修复 npm 发布缺陷 + vision provider 服务 + 状态视觉 skill）/ `dsh-ros2`（聚合包，
  空 apply，向后兼容）。51 工具 + 4 skills 保留、名称与行为不变。
- 根目录改为私有 pnpm 工作区；测试按包拆分（common 10 / core 58 / profile 11 /
  moveit 16 / safety 8 / vision 14 = 117 全绿）；各包独立版本（0.1.0 起）。
- profile web 集成：5 个域 bundle 以 link: 依赖 + bundles 列表 + patch config
  精确映射（run 配置逐包、vision{} 归 vision 包）；`dsh --profile web --dump-config`
  确认 6 个 provider 组合、三既有插件（mcp-mermaid / dsh-deepcybo-lite / archify）
  原样保留；51 工具零重复注册验证通过。
- 发布：7 包 0.1.0 全部发布 npm（registry.npmjs.org，依赖序，`workspace:` 自动
  重写为 `^0.1.0`）；GitHub tag+release `v0.1.0-plugins`。
- CI 修复（云端双矩阵绿）：根 typecheck/test 先构建 common（否则新 checkout 下
  `Cannot find module 'dsh-ros2-common'`）；pack 校验改用 pnpm pack 实际输出路径
  （聚合包 tarball 名是 `dsh-ros2-0.1.0.tgz` 而非 `dsh-ros2-dsh-ros2-*`）；聚合包
  补冒烟测试（消除 "No test files found"）。
- 文档全量同步：README 安装/配置章节改为按包形态、architecture.md 头部与路径、
  safety 文档路径/状态、PUBLISH.md 重写为 monorepo 发布流程、plugin-split-plan
  标记已执行。

## [0.15.0] - 2026-08-24

### Added

- **知识增强诊断（knowledge-augmented diagnosis）**——让"使用中渐进学习"的机器人通信
  知识档案（`robot_topology`：已学节点 + 聚合快照）在诊断流程中**被主动消费**，而非
  只存不读：
  - **`robot_topology diagnose`**（L1 只读，`robot_profile.py topo_diagnose`）：
    载入知识库，与实时 ROS2 图交叉比对——
    - `missing`：已学但当前不在线的节点（控制器/发布者掉线？）——最高优先级；
    - `new`：在线但未入知识库的节点（`learn` 候选）；
    - `matched[].drift`：每个已学节点的期望 pub/sub/srv/act vs 实时连接差异
      （缺 = 连接消失，多 = 节点已变化）；
    - `topic_drift`：聚合快照话题 vs 实时话题差异；
    - 附带角色/描述标注解读与诊断顺序提示（missing → new → drift → topic_drift）。
  - `robot_profile.py` 新增 `_live_node_info`（兼容现代 `ros2 node info`
    Publishers/Subscribers/Service Servers/Action Servers + `name: type` 输出格式）。
  - **技能整合**：`ros2-diagnostics` 与 `robot-retrieval` 技能新增
    "知识驱动诊断"路径——**先从知识档案检索参考**（search），再用 diagnose
    交叉比对实时图，标准工具下钻，以 `learn` 记录重要 `new` 节点收尾
    （闭环：知识库每会话变好，诊断一次比一次快）。
  - **`robot_topology search`**（L1 只读，`robot_profile.py topo_search`）——
    **知识库高效检索**（Agent debug 时取参考信息）：
    - 按 `topic` 反查："谁在发/订阅/服务 `/joint_states`？"——返回命中已学节点
      及其角色/描述/连接（pub/sub/srv/act 任一包含即命中）；
    - 按 `query` + `field`（name|role|description|pub|sub|srv|act|all）关键字
      匹配，大小写不敏感；
    - 结构化命中（含 matched 字段说明），一次调用替代全量 show 后人工过滤。
  - README 双语拓扑章节同步（"知识库是被消费的，而非只存不读"）。

### Changed

- 工具数 51 → 51（`robot_topology` 扩展 action=diagnose/search）；测试 113 →
  **115**（diagnose 交叉比对 + search 检索断言）；typecheck/test/build 全绿。

## [0.14.1] - 2026-08-23

### Added

- **确定性运动校验（pre-execution motion validation，51 工具）**——把运动执行升级为
  `PLAN → VALIDATE → APPROVE → EXECUTE → VERIFY` 单一路径（docs/safety-todo.md 早批，
  基于 GPT 意见评审，版本按约定留在 0.14.x 系列）：
  - **`scripts/motion_validator.py`**（纯 Python 确定性、无 rclpy、无 LLM）：
    限位（位置/速度/加速度，URDF 入档）、NaN/Inf、关节名与规划组覆盖、时间戳单调/
    时长上限、相对运动绝对目标（基于新鲜状态）、状态新鲜度 `max_state_age_ms`、
    pose 目标 workspace box（可配置）、轨迹指纹（sha256，TOCTOU 绑定）、TTL；
    `--selftest` 24 个故障注入场景全绿。**不做** collision/singularity 二次校验
    （与 MoveIt 规划冗余）。
  - **`moveit_move` 重构**：执行模式 = 内部规划（不额外审批）→ 校验（fail-closed，
    `VALIDATION_FAILED`）→ 控制器就绪探测（复用 moveit_status）→ 人工审批
    （展示校验摘要）→ 执行前复验（指纹一致，`VALIDATION_CHANGED`）→ 经 trajectory
    模式执行已校验轨迹 → 终态关节 vs 期望验证。新增 `robot` 参数启用完整校验；
    `planOnly` 显式模式行为不变。
  - **`motion_validate` 工具（L1，只读）**：校验任意已规划轨迹 / trajectoryOut /
    运动提议，返回结构化 JSON。
  - **`robot_profile.py`**：parse_urdf 将每关节 URDF 限位写入档案（
    `joints[].limits`）；`safety` 段新增 `max_state_age_ms`（500）、
    `validation_ttl_ms`（2000）、`workspace`、`execution.max_duration_ms`（30000）、
    `require_controller_ready` / `require_post_execution_verification` /
    `require_limits`；safety set/validate 同步。
  - **执行看门狗**：`moveit_common.py` 动作超时先 `cancel_goal_async()` 再报错，
    不留失控轨迹。
  - **`docs/safety.md`**：六层边界（agent 权限 / 人工审批 / 运动校验 / 执行监视 /
    事后验证 / 物理机器人安全）+ "DSH 非功能安全系统 / 不造假 E-stop" 声明 +
    失败模式与降级策略表。

### Changed

- 工具数 50 → 51；测试 109 → 113（新流程：校验失败拒绝、TOCTOU 指纹、控制器
  未就绪、motion_validate、审批在验证后）；README/README_CN 双语同步
  （moveit_move 流程、motion_validate、safety.md 链接、配置示例）。
- `resolveSrdf` 空输出健壮性修复。

## [0.14.0] - 2026-08-23

### Added

- **通用实时安全框架（50 工具）**——分层防御 + 事件驱动慢层，接口契约见
  `docs/safety-handover.md`（本体适配交接文档，职能边界：通用框架/接口归本仓库，
  本体数据源/方案/算法归下游 agent）：
  - **`safety/` ROS2 包（`dsh_ros2_safety`，与 `vlm/` 同模式构建）**：
    - 接口：`msg/SafetyState`、`msg/SafetyEvent`、`srv/GetSafetyState`、
      `srv/Unlock`、`srv/SetLock`；
    - `scripts/safety_core.py`：**纯逻辑无 rclpy**——锁存状态机（NORMAL/LOCKED，
      条件消失不自动恢复，仅人工解锁）、motion 检查器（tracking_error/stall +
      M-of-K 迟滞，单帧噪声不锁）、feedback_loss（关节反馈静默）、watchdog
      （critical 掉线即锁 / observed 仅 WARNING 不锁，避免非关键进程拖垮整机）、
      torque 检查器（突变 + 持续超限，无反馈时自动禁用）、取证环形缓冲（触发落盘）；
      `--selftest` 跑 12 个故障注入场景；
    - `scripts/safety_monitor`：rclpy 节点——控制频率定时器（非阻塞、响应 ≤100ms）、
      订阅关节/可选指令/力矩流、慢速 watchdog 扫描（`ros2 node list` + 话题 echo）、
      发布 `/safety/state`（transient-local 锁存）/`/safety/heartbeat`/
      `/safety/lock_active`、三个服务；
    - `scripts/safety_vlm_arbitrate`：**固定格式化**安全裁决（缺省 prompt 见
      handover §5，槽位由脚本填充、LLM 不参与拼装）+ 既有 `/vlm/describe` 网关，
      输出 `{verdict: safe|unsafe|uncertain, reason, evidence}`，非 safe 一律人工裁决。
  - **profile `safety` 段**（`robot_profile.py`）：register 自动写入
    （URDF 限位派生每关节 max_velocity/abs_limit）、`safety show/set` 子命令
    （点路径更新 + schema 校验）；阈值/话题/名单/锁动作全部可注册可修改（L2 审批）。
  - **工具集成（+5，共 50）**：
    - `robot_safety_start`（L2）：按 profile 后台拉起监视器；
    - `robot_safety_state`（L1）：读锁存状态（监视器离线时明示）；
    - `robot_safety_arbitrate`：VLM 语义仲裁（任务方案大改 / 2/3 异常后拉起），
      非 safe 返回警告提示人工裁决；
    - `robot_safety_lock` / `robot_safety_unlock`（L2 人工门）：显式锁存/解锁，
      恢复流程 解锁→回 home→恢复；
    - `moveit_move` 执行前查锁：LOCKED 恒拒绝（`SAFETY_LOCKED`）；监视器失联时
      `safetyStrict: 'reject'`（fail-closed）拒绝 / `'warn'`（默认，兼容）放行并提示；
    - `robot_register` 成功后自动拉起 safety_monitor（`startSafety: false` 可关）。
  - **测试**：109 例全绿（+13：安全门拒绝/警告/fail-closed、状态解析、启动任务、
    人工门服务、VLM 裁决映射、register 自动拉起）；`safety_core --selftest` 12 场景；
    实机 ROS2 链路验证（发布→NORMAL→停发→LOCKED(feedback_loss)→解锁→恢复，
    取证落盘）。
  - 新增配置 `safetyStrict: 'warn' | 'reject'`（默认 warn，生产建议 reject）。

### Changed

- 工具数 45 → 50；测试 96 → 109；README/README_CN 同步安全章节（双语）；
  `package.json` files 包含 `safety/` 包。

## [0.13.9] - 2026-08-23

### Changed

- **MoveIt 运动接口统一抽象（非新功能，属 0.13 系列内部重构）**（`moveit_move`，45 工具）：原四个命名不一的运动
  工具（`moveit_move_to_pose` / `moveit_cartesian` / `moveit_plan` /
  `moveit_trajectory`）合并为**一个工具 + `mode` 参数**，对应五种本质模式：
  1. `joint_abs` 关节角绝对位置模式规划执行（joints "j1:=v1 j2:=v2"）；
  2. `joint_rel` 关节角相对增量模式规划执行（deltaJoints "j1:=dv1 ..." = 当前 + 增量；
     **新增**，此前缺失）；
  3. `pose_abs` 末端位姿绝对模式规划执行（pose "x y z rx ry rz" 规划帧，RPY）；
     **新增**，此前只有命名姿态；
  4. `pose_rel` 末端位姿相对增量规划执行（deltaPose "dx dy dz drx dry drz"，
     frame ee/world——ee 系含旋转增量四元数合成）；**替代**原笛卡尔平移并支持旋转；
  5. `trajectory` 轨迹执行（`planOnly` + `trajectoryOut` 保存的 JSON）。
- 统一 helper `scripts/moveit_move.py`（mode 分派）+ `moveit_common.py` 扩展
  （位姿目标构造 PositionConstraint/OrientationConstraint、RPY/四元数工具）；
  删除旧三个 helper。
- skill `ros2-diagnostics` MoveIt 章节、README/README_CN 同步为五模式表述。
- 测试：96 例全绿（五模式参数/审批/结果 + 模式特定参数校验）。

## [0.13.8] - 2026-08-23

### Added

- **机器人通信拓扑（`robot_topology`，48 工具）**——回答"注册是否含通信逻辑"：
  之前的注册只有 URDF/关节/相机/MoveIt/零位，不含节点间通信。现按
  **"聚合层快照 + 使用中渐进学习"** 的取舍实现（不全量冗杂、非一无所知）：
  - `snapshot`（L2）：记录当前节点/话题/服务**聚合清单**（轻量，不逐节点深挖）；
  - `learn`（L2）：**使用中逐步记录重要节点**——固定 schema
    `{name, role, description, pub[], sub[], srv[], act[], learned_at}`，
    幂等合并；机器人复杂后保持档案"有意义而非详尽"；
  - `show`（L1）：读回已学习节点（含功能）与快照概要；
  - 严格结构化写入 `~/.dsh-ros2/robots/<name>.yaml`（yaml.safe_dump）。
- skill 更新：`robot-registration` 增加拓扑基线快照步骤；`robot-retrieval`
  新增"通信拓扑（渐进式、严格结构化）"章节（show 读取 / learn 记录 / 定期
  snapshot 刷新）。
- 测试：104 例全绿。实测：learn 记录 rsp/controller_manager 节点、snapshot
  采集 18 节点/32 话题/160 服务、show 读回。

## [0.13.7] - 2026-08-23

### Added

- **机器人本体注册与读取**（47 工具 + 4 技能）：
  - `robot_register`（L2 审批）：首次接触机器人时采集本体信息（URDF link/joint、
    TF 根、相机话题、MoveIt SRDF 规划组、**零位语义自动联动校准文件**）写入
    `~/.dsh-ros2/robots/<name>.yaml`；
  - `robot_load`（L1）：按名加载档案为结构化 JSON（快速路径，无需重新发现）；
    name 为空列出全部；helper 用 `yaml.safe_load` 健壮解析（含 datetime 归一化）；
  - **skill `robot-registration`**：首接触流程（询问名称/URDF → 采集 → 注册 →
    校验），强调零位语义必校准；
  - **skill `robot-retrieval`**：按名即时读取档案并用其拉起渲染/分析/运动
    （URDF 路径、TF 根、相机、MoveIt 组、零位语义），替代重复发现。
- 测试：102 例全绿。端到端验证（lite）：register（24 links/23 joints/3 cameras/
  4 groups）→ load 快速读回 → 零位校准文件自动纳入档案。

## [0.13.6] - 2026-08-23

### Fixed

- **`ros2_zero_pose_semantics` analyze 链路修复**：`ensure_rsp` 之前只发布 URDF
  描述（供 RobotModel 加载 mesh），缺少 `robot_state_publisher` 生成 TF——离屏
  渲染无法摆放姿态。改为拉起完整的 `robot_state_publisher`（内联 URDF + remap
  描述话题，订阅 `/joint_states` 生成零位 TF）。

### Verified（lite 静态链路，不带真机）

- `analyze` 全链路：发布全零关节角 → rsp 生成 TF → 离屏渲染 /rviz/scene →
  VLM 描述 → 三维推断，**端到端可用**：
  - VLM：*"T-pose, arms raised horizontally to the sides (lateral raise)"*
  - 推断：`{arm: lateral_raise, elbow: forward, palm: up}`（与 lite 零位=侧平举一致）
  - 12 组合候选完整输出；
  - 渲染帧像素与零位基准一致（fg 73331 / red 3508 / orange 3329）；
- `confirm` 三维组合写入 `zero-pose.yaml` 结构化字段验证通过。

## [0.13.5] - 2026-08-23

### Changed

- **零位语义细化为三维排列组合**（`ros2_zero_pose_semantics`）：
  - 三维度：臂（lateral_raise 侧平举 / hanging 下垂）、肘（forward 向前 /
    upward 向上）、手掌/相机支架（up / forward / down）——2×2×3 = **12 种常用
    组合**，`analyze` 输出全部候选供确认；
  - `confirm` 记录三维组合（arm+elbow+palm）或 **`customText` 自定义文字描述**
    （不含组合时兜底）；写入 `~/.dsh-ros2/zero-pose.yaml` 结构化字段；
  - VLM prompt 改为分别描述三维度，输出推断的三维组合；
  - skill 引用同步更新（先校准、勿假设；三方面确认或自定义）。
- 测试：100 例全绿（confirm 三维 + 自定义路径实测写文件验证）。

## [0.13.4] - 2026-08-23

### Changed

- **零位语义改为通用交互校准**（不绑定任何机器人）：新增
  `ros2_zero_pose_semantics`（L2 审批，第 45 个工具）——
  - `analyze`：发布全零关节角 → 抓取离屏渲染帧（/rviz/scene）→ VLM 描述姿态 →
    输出候选语义（`lateral_raise` / `arms_hanging` / `other`）+ 描述，交使用者确认；
  - `confirm`：把使用者确认的选择 + 描述写入 `~/.dsh-ros2/zero-pose.yaml`
    （可 `--out` 指定），skill/agent 读取使用；
  - 通用：URDF 可指定或复用在线描述；零位关节名从 URDF 提取，无任何机器人专有名称。
- skill `robot-state-vision-analysis`：零位语义章节改为"先校准、勿假设"，引用
  `ros2_zero_pose_semantics` 流程，不再硬编码 DeepCybo Lite。
- 测试：100 例全绿；confirm 实测写入 YAML 验证通过。

## [0.13.3] - 2026-08-23

### Added

- **`ros2_bag_play`（L2 审批）**：回放 rosbag 到其话题（`--topics` 过滤、`--rate`、
  `--loop`、`--start-offset`；前台运行可配 `timeoutMs`，超时返回已启动提示）。
- **`ros2_launch`（L2 审批）**：以后台任务启动 `ros2 launch <pkg> <launch_file>`
  （返回 jobId，`ros2_job_status` 查询、DSH job 控制停止）。
- **skill `robot-state-vision-analysis` 零位语义补充**：明确"全零关节 ≠ 双臂下垂"，
  DeepCybo Lite 零位 = 侧平举/肘窝向前，当前非零 = 双臂下垂；VLM 不能从 TF 骨架
  推断关节角，以 `joint_states` 为准。
- 测试：98 例全绿（bag_play/launch 参数、审批、后台 job 路径）。工具总数 44。

## [0.13.2] - 2026-08-23

### Added

- **MoveIt 更多工具（42 个工具）**，全部通用（标准 moveit_msgs + SRDF，不绑定包）：
  - `moveit_status`（L1 只读）：在线探测标准接口 + 当前关节状态采样 + SRDF 规划帧；
  - `moveit_plan`（L2 审批）：规划（可执行）任意关节目标 `"j1:=v1 j2:=v2"`；
    `planOnly` + `trajectoryOut` 把规划轨迹存为 JSON；
  - `moveit_trajectory`（L2 审批）：通过 `/execute_trajectory` 执行 `moveit_plan`
    保存的轨迹 JSON——实现"规划→执行"分离。
- 共享库 `scripts/moveit_common.py`（SRDF 加载/命名姿态/规划帧/goal 构造/客户端）。
- 测试：96 例全绿（新增三个工具的解析/参数/审批/结果路径）。

## [0.13.1] - 2026-08-23

### Fixed

- **`vision_bringup` 轮询/刷新发现**：原一次性发现会漏掉晚出现的图像话题（实测
  2/4 路）。现在每 `--refresh` 秒（默认 10，`--refresh 0` 保持一次性）重新发现——
  新出现的话题自动补桥、消失的话题自动停桥；实测相机话题陆续出现时逐一补桥、
  发布器停止后自动停桥、Ctrl-C 干净退出。

## [0.13.0] - 2026-08-23

### Changed

- **合并 L3 交互工具为 `ros2_gui_interact`**（41 → 39 个工具）：`ros2_gui_click` /
  `ros2_gui_drag` / `ros2_gui_key` 三个工具合并为一个，用 `action=click|drag|key`
  区分（参数并集，行为不变：窗口激活/相对坐标、按钮、拖拽 orbit/pan/zoom、
  组合键/文本）。README/README_CN 交互配方同步更新。

## [0.12.0] - 2026-08-23

### Added

- **`moveit_cartesian`（第 41 个工具，L2 审批）**——沿笛卡尔路径平移规划组末端
  (dx, dy, dz) 米，通用（不绑定具体 moveit 包）：
  - 仅用标准 moveit_msgs（`/compute_cartesian_path` 服务 + `/execute_trajectory`
    action）+ SRDF；**规划帧取自 `virtual_joint` 的 parent_frame、EE link 取自
    组 chain 的 tip_link**（均可参数覆盖）；
  - `frame=ee`（末端系偏移，默认）/ `frame=world`（规划帧）；长平移按段拆分
    （默认 0.02m/段）逐段规划执行，任一段 fraction 低于 `minFraction` 即中止；
  - `planOnly` 仅规划不执行、`avoidCollisions`、`eefStep`、`jumpThreshold`、
    `timeout` 等参数。
- `moveit_discover` 增强：规划组解析输出 chain 的 base/tip（EE link 来源）。
- 测试：91 例全绿（新增 moveit_cartesian 参数校验/审批 fail-closed/结果解析）。
  本机 smoke：discover 输出 right_arm chain tip；cartesian 在 move_group 未运行时
  明确报"接口不可用"。
- 文档：README/README_CN L2 表、CHANGELOG。

## [0.11.0] - 2026-08-23

### Added

- **MoveIt2 通用接口（第 39/40 个工具，不绑定具体 moveit 包）**——通过**读取
  moveit 包内容**（SRDF）动态配置可快速调用的接口：
  - `moveit_discover`（L1 只读）：扫描宿主上任意**带 SRDF 的 MoveIt 配置包**
    （share/*/config/*.srdf）或直接解析指定 `srdf` 文件，输出规划组（groups）、
    每组命名姿态（named states），并探测标准 move_group 接口在线状态
    （/move_action、/execute_trajectory、/compute_cartesian_path、
    /controller_manager）；
  - `moveit_move_to_pose`（L2 审批）：将规划组移动到 SRDF 命名姿态——**仅用
    标准 moveit_msgs**（move_group action + ExecuteTrajectory）+ SRDF 命名姿态，
    不 import 任何具体 moveit 包；支持 `planOnly` 仅规划、`timeout`、速度缩放。
- 助手脚本：`scripts/moveit_discover.py`（SRDF 解析 + 接口探测）、
  `scripts/moveit_move.py`（通用 move_group 客户端）；`moveit_msgs` 为系统
  Jazzy 标准包，无需 moveit_ws 构建即可发现。
- 测试：87 例全绿（新增 moveit_discover 解析、move 参数校验/审批 fail-closed/
  结果解析）。本机 smoke：`moveit_discover --srdf <lite_moveit2 srdf>` 正确输出
  4 个规划组 + 命名姿态 + 接口在线状态。
- 文档：README/README_CN 工具表、CHANGELOG。

## [0.10.0] - 2026-08-21

### Added

- **`ros2_install` — 鱼香ROS一键安装（第 38 个工具，L2 审批）**：主设备未安装
  ROS2 时，经用户确认后拉起鱼香ROS一键安装（http://fishros.com/install）并以
  **交互式方式**完成：
  - `check`：探测 ROS2 状态——可用 / **已装但未 source**（检测 `/opt/ros/*/setup.bash`，
    提示配置 `rosSetup`，避免重复安装）/ 未装；
  - `start`（审批）：启动安装器于 **PTY 交互会话**（`scripts/pty_session.py`，
    纯 stdlib pty；支持 sudo 密码提示与菜单）；
  - `send` / `status` / `stop`：驱动菜单（数字选择）、观察进度、随时取消；
  - 内置保护：本机已装（含未 source）时 `start` 拒绝，防止误装；`installer`
    参数可指向本地脚本/镜像（测试与离线场景）。
- 端到端测试：mock 安装器完整菜单交互（start→send→status→stop）通过（83 例全绿）；
  本机 smoke：check/start 对"已装未 source"正确拒绝。
- 文档：README/README_CN L2 表、`ros2-diagnostics` skill 新增"ROS2 缺失时一键安装"
  章节、CHANGELOG。

## [0.9.3] - 2026-08-21

### Added

- **GPU 直通渲染验证通过（30 Hz 满帧）**：实测 NVIDIA RTX 4060 Ti + Xorg GLX，
  `rviz_offscreen_node` 30 Hz 请求帧率从 llvmpipe 的 ~22 Hz 提升到 **30.0 Hz
  （满 rate）**；onUpdate（含渲染）30 → 9 ms，且链路开支不增（GPU→CPU 回读
  1–2 ms，远小于渲染节省）。完整测试报告：`docs/test-gpu-passthrough.md`。

### Fixed

- **NVIDIA GLX context 创建失败**（`BadValue`）：rviz 默认 FSAA=4 使 OGRE 选中
  32-bit ARGB visual 的 fbconfig，而 NVIDIA GLX 拒绝在其上创建 GL 3.0 core
  context（实测仅 24-bit / samples=0 配置可创建）。修复：离屏渲染节点调用
  `rviz_rendering::RenderSystem::disableAntiAliasing()`——llvmpipe 回归无劣化
  （22.4 Hz，AA 对离屏渲染无视觉损失）。

### Changed

- 文档：新增 `docs/test-gpu-passthrough.md`（硬件/排查/结果/使用方式）；
  `docs/architecture.md` §5.2 补充 GPU 直通结论。

## [0.9.2] - 2026-08-21

### Fixed / Performance

- **消除"双重渲染"（30 Hz 请求帧率翻倍，11.1 → ~22 Hz）**：`VisualizationManager::onUpdate()`
  内部已 `renderOneFrame()` 渲染场景（受 `render_requested_`/10ms 门控），主循环此前
  又调 `win->render()` 造成**每帧第二次渲染**（+31ms/帧）。去掉冗余渲染后每帧 ~33ms，
  TF 全帧率刷新（onUpdate 每帧）；`onUpdate/2`（v0.9.1 的折中）不再需要。
- 实测（38.7 万面低模，1000×750，rate=30）：静止 22.9 Hz、运动 21.5–24.2 Hz
  （400+ 帧稳态）；10 Hz 请求仍达上限（10.3 Hz）；画面像素与之前一致。
- 代码注释明确"不要在 onUpdate 后再 win->render()"的成因与验证。
- 文档：`docs/architecture.md` §5.2、`docs/test-robot-state-vision.md` §8.4 更新为
  双重渲染发现与新数据。

## [0.9.1] - 2026-08-20

### Performance

- **30 Hz 请求实测与循环开销优化**（详见 `docs/architecture.md` §5.2、
  `docs/test-robot-state-vision.md` §8.4）：
  1. **events 节流**：`app.processEvents()` 每 5 帧调用（headless 下 Qt 事件少；
     每帧处理会触发 Qt paint → OGRE 双重渲染 ~30ms/帧），events 30ms → 0ms；
  2. **onUpdate/2**：`onUpdate` 每 2 帧调用（渲染仍每帧；TF 位置刷新 15Hz，
     FrameManager transformer 缓冲不丢数据），display update 摊销减半；
- 30 Hz 请求实际帧率 **11.1 → 16.2 Hz**（+46%）；运动场景 15.6 Hz；800×600 仅
  17.1 Hz（render 由三角形数决定，分辨率影响小）；10 Hz 请求仍达上限（10.3 Hz）。
- **结论**：llvmpipe 软件光栅化（render 27–31ms/帧，与分辨率无关）为硬成本，
  **达 30 Hz 需 GPU 直通（非 llvmpipe）**。
- 节点 `loop-timing` 日志升级：onupdate/events/spin/frame/sleep 分段可观测。

## [0.9.0] - 2026-08-20

### Performance

- **离屏渲染"动作渲染"提速 5.4×（1.9 → 10.2 Hz）**，两个关键手段（实测，详见
  `docs/architecture.md` §5.1 与 `docs/test-robot-state-vision.md` §8）：
  1. **渲染低模 mesh**：新增 `scripts/simplify_visual_meshes.py`（**open3d** quadric
     decimation，大 STL → 25k/15k 面；实测 276 万 → 38.7 万面），帧率 1.9 → 7.1 Hz、
     内存 962 → 386 MB、mesh 加载 ~90s → ~40s、渲染内容保留 99.7%；
  2. **OGRE 直接读像素**：`rviz_offscreen_node` 用 `copyContentsToMemory` 直读帧
     缓冲，替代 `captureScreenShot`（PNG 写盘）+ libpng 解码——capture 38ms →
     1-2ms/帧，帧率 7.1 → 10.2 Hz（达 rate 上限）。
- 节点每 100 帧打印 `frame-timing: total/render/capture/pub`（~10s @10Hz），
  每帧预算可观测。

### Fixed / Notes

- **不要用 fast_simplification 生成渲染低模**：实测其输出在 OGRE 中渲染丢失 ~70%
  内容（open3d 输出完整；工具脚本已内置结论）；
- OGRE vendor 头 include 规范（`<OgreRoot.h>` 不带 `OGRE/` 前缀）+ CMake
  `find_package(rviz_ogre_vendor)` + `include_directories(BEFORE ${OGRE_INCLUDE_DIRS})`。

### Added

- 文档：`docs/architecture.md` §5.1（性能优化）、`docs/test-robot-state-vision.md`
  §8（动作渲染优化验证）；README 特性栏更新。

## [0.8.2] - 2026-08-20

### Added

- **彩色 URDF 渲染验证**（`lite_urdf` 最新生产描述包）：URDF 内 `<material>` 材质
  颜色被 RobotModel 正确应用——白基座/躯干 + 橙上臂 + 红前臂 + 黑关节，不再是白模；
  `docs/images/robot_mesh_full.jpg` 更新为彩色渲染图。
- **静态演示渲染流程**（真机下线时）：`robot_state_publisher` 加载带 `file://` mesh
  的 URDF 并 remap 描述话题，配合 `/joint_states` 发布器即可离屏渲染任意 URDF；
  记录于 `docs/test-robot-state-vision.md` §7。

### Changed

- **文档**：`docs/architecture.md` §4.4 补充材质颜色、相机焦点高度（`Focal Point Z`
  应对准主体高度，避免高基座柱遮挡/裁切）、大 mesh 首次加载耗时特征；
  `docs/test-robot-state-vision.md` 新增 §7（彩色渲染验证 + 静态渲染流程 +
  视角/多进程踩坑）；README 截图说明更新。

## [0.8.1] - 2026-08-20

### Fixed

- **RViz2 离屏渲染"零件堆叠在原点"问题**：根因是发布给 RobotModel 的 URDF link 名
  与实时 TF 帧名不匹配（`_link` 后缀旧文件 vs 真机裸名），导致所有 link 变换查找失败、
  mesh 全部渲染到固定坐标系原点。修复方式：直接抓取真机 `/robot_description`
  （link 名与 TF 帧名一一对应）+ `file://` mesh 路径改写后常驻发布。
- **删除自建 `rclcpp::spin(raw_node)` 线程**：`VisualizationManager` 内部持有
  `SingleThreadedExecutor`（`onUpdate()` 已 `spin_some`），自行 spin 触发
  "node already added to an executor" 崩溃（exit 250）。
- **新增 FrameManager 诊断**：启动 ~3s 后打印 transformer 类型、帧数、全帧名与
  `transformHasProblems(...)` 判定，之后每 20s 打印一行帧数——mesh 是否正确绑定 TF
  可直接从日志判定。

### Changed

- **相机视距修正**：Orbit `Distance` ≈ 1.5–2.0 m 得到 RViz 式近景全身视角（误设 8 时
  机器人缩成画面中心小点）。
- **skill `robot-state-vision-analysis` 更新**：离屏渲染步骤补充 Jazzy
  `Description Source/Topic`、URDF↔TF 帧名必须一致（否则堆叠原点）、`file://` mesh
  路径、视距 1.5–2.0 m 与 `FM frames` 判定信号；交叉验证新增"全渲染在原点"的排查路径。
- **文档**：`docs/architecture.md` §4.4 与 `docs/test-robot-state-vision.md` §6
  记录根因、修复与验证；`docs/images/robot_mesh_full.jpg` 更新为修复后正确渲染图，
  并补充三路相机实拍图（`camera_head.jpg` / `camera_wrist_left.jpg` /
  `camera_wrist_right.jpg`）嵌入联合分析 §5.2。

## [0.8.0] - 2026-08-20

### Changed / Fixed

- **RViz2 离屏渲染支持机器人本体 mesh 渲染**：实测定位并解决三个根因——
  ① Jazzy RobotModel 需 `Description Source/Topic` 属性（旧 `Robot Description:` 被忽略）；
  ② URDF mesh 路径需绝对路径或 `file://` 前缀（裸路径 `resource_retriever` fopen 失败）；
  ③ 视距需适配 mesh 尺度。详见 `docs/architecture.md` §4.4。
- **联合分析验证**：RViz2 场景（mesh 渲染）+ 头部相机 + 左右手眼相机 4 路并行分析，
  状态正常；记录于 `docs/test-robot-state-vision.md` §5。
- **文档**：新增 mesh 渲染图 `docs/images/robot_mesh_full.jpg`；记录 `vision_bringup`
  发现不完整（2/4 路）与 transient-local 发布者需常驻的局限。

## [0.7.0] - 2026-08-20

### Added

- **新 skill `robot-state-vision-analysis`**：封装「状态读取 → 离屏渲染 → 传 VLM → 交叉验证」
  的无头机器人状态分析流水线（L1 状态工具 + L4 视觉链路组合；含最小 `.rviz` 配方、
  零位构型下 TF 轴共线属预期的交叉验证指导）。
- **测试**：79 用例（新增 skill 结构/内容断言）；真机端到端验证——19 节点链路下
  关节零位读取、离屏渲染 `/rviz/scene`、bridge VLM 分析 5.7s 全部通过，
  结果记录于 `docs/architecture.md` §6.5。
- **文档**：`docs/robot-camera-analysis.md` 更名为 `docs/test-robot-state-vision.md`
  （机器人状态视觉分析测试与实时性）：双臂自由下垂构型分析（关节 ±77° 外展 + VLM 视觉 +
  零位语义标定交叉验证）、单轮流水线实时性（稳态 ~7.1s，VLM 推理主导）、链路演进对比；
  附当前状态离屏渲染图 `docs/images/robot_scene.jpg`。

## [0.6.0] - 2026-08-19

### Added

- **视觉链路自动建立（vision pipeline）**：自动发现当前 ROS2 全部图像话题
  （`sensor_msgs/Image` / `CompressedImage`），为每路自动拉起
  `vlm_bridge_node`（参数化 `id`：节点名、service/trigger/result 按话题唯一化），
  LLM/harness 按话题直接分析最新帧。
  - `vision_bringup`：发现话题 → 批量 spawn bridge → 打印 topic↔bridge_service 映射；
    Ctrl-C 统一关闭；
  - `vlm_bridge_node` 支持 `id` 参数（多路并存）；`vlm_bridge_call` 支持 `service` 参数；
  - 新工具 **`ros2_vision_topics`**（列出图像话题 + 桥接 service 名）、
    **`ros2_vision_analyze {topic, prompt}`**（按话题路由到对应 bridge service，内存直传）。
  - **实测**（左右手腕相机）：bringup 自动发现 3 路并建链；wrist_left / wrist_right
    经各自 bridge 分析成功（service 5.5s / 3.9s），VLM 发现手腕处胶带卷边/面板污损等细节。
- **测试**：77 用例（vision_topics 过滤+映射、vision_analyze 路由、工具清单 37）。

### Changed（文档维护）

- **文档合并精简**：`docs/vlm-ros2-architecture.md` 并入 `docs/architecture.md`（全景架构：
  L1–L4 分层、执行缝隙、实时视觉架构、**架构演进性能对比**、安全模型、兼容性）；
  删除 `docs/turtlesim-test-report.md`（早期 X11 截图链路过程记录）与无引用图片；
  README L4 工具表补全（vision_topics / vision_analyze）、`compatibility.md` 补 L4 依赖。

## [0.5.0] - 2026-08-19

### Added

- **常驻图像→VLM 桥接节点（`vlm_bridge_node`）**：持续订阅一路图像话题（raw /
  CompressedImage）并**仅缓存最新帧字节**；只有在被 LLM 触发时才把帧转发给
  `vlm_node` 分析——平时零开销、无进程冷启动。
  - service `/vlm_bridge/analyze_latest`（同步请求-响应，`VlmBridgeAnalyze.srv`）；
  - topic `/vlm_bridge/trigger`（JSON `{prompt, model}`）→ `/vlm_bridge/result`
    （`VlmDescription.msg`，transient-local 缓存，异步）；
  - **内存字节直传**（`image_bytes_b64`）：compressed JPEG 话题免解重编、免磁盘中转。
- **`ros2_vlm_analyze` 新增 `useBridge` 模式**：走 `/vlm_bridge/analyze_latest` 分析
  桥接最新帧（无需先取帧文件）。
- **并发设计**：VLM client 由**专用 spin 线程**服务（executor 回调内等待自己的 client
  响应会死锁；本环境 coroutine 回调亦不可用——已实测排除），service/trigger 回调仅等待。
- **实测效率**：bridge 链路开销（冷启动 + 转发）~0.7s vs 旧链路（取帧+分析两次冷启动
  + 磁盘中转）~2s；VLM HTTP 3.0~4.2s 为主导；trigger→result 5.4s。
- **测试**：73 用例（`ros2_vlm_analyze` useBridge 命令构造）。

### Fixed

- **`ros2_vlm_analyze` useBridge 模式传空 `-p model:=` 导致 rclpy 解析失败**：
  空值参数不再下发（74 用例）。

### Changed

- **文档**：`docs/robot-camera-analysis.md` 更新至 v0.5.0——最新三路相机分析
  （head 走 bridge）+ 优化历程性能参数对比（bash 串行 17s → 插件并行 6.6s → bridge
  链路开销 ~0.7s）。

## [0.4.0] - 2026-08-19

### Added

- **RViz2 离屏渲染节点（`offscreen/`，C++ 包 `dsh_ros2_rviz_offscreen`）**：
  驱动真实 rviz 渲染栈（`rviz_common::VisualizationManager` + OGRE + `rviz_default_plugins`），
  在虚拟 X（Xvfb，无物理屏、无窗口层级）上**离屏渲染** .rviz 场景（Grid/TF/RobotModel/
  PointCloud2/Marker 等），读渲染内核输出发布 `/rviz/scene`（`sensor_msgs/Image`）。
  修复链路上的坑：render window 需先 `initialize()`（建 OGRE scene manager）、
  `RenderPanel::initialize(&vm)`（建 viewport/相机）、`vm.load()` 需传
  `Visualization Manager` 子段、主循环用 `QMetaObject::invokeMethod(vm,"onUpdate")`
  显式驱动 Display 数据流（rviz 默认 QTimer 依赖 Qt 事件循环，无头下不触发）。
- **实测验证**：Grid+TF（static TF map→odom→base_link）渲染出网格与双坐标轴，
  VLM 正确解读（「网格地面、红绿蓝三轴、Orbit 视角」）；相机话题 `/camera/image`
  直取帧 → VLM 识别画面内容。图像全程走话题，零显示器依赖。
- **文档**：`docs/vlm-ros2-architecture.md` §7.5（方案/实测/构建启动/已知限制）。

### Known limitations

- `rviz_default_plugins/Image`（相机贴图面板）无头下内嵌面板崩溃——相机图直接用
  `ros2_image_snapshot` 从话题取帧（更直接，已实测）；
- 每帧经 PNG 编解码，5Hz 足够 VLM；高帧率可改直接 readPixels。

### Removed

- **移除 `turtle_render_node`（自绘简化图渲染器）及其产物**：早期用于验证通道的
  OpenCV 自绘渲染不符合真实需求（图像应来自真实数据源：相机话题 / RViz2 离屏渲染），
  已删除代码、`docs/images/e2e_*.jpg` 与相关文档段落；
  `ros2_image_snapshot` 默认 topic 改为 `/camera/image`。

### Changed

- **`ros2_image_snapshot` 支持 `CompressedImage` 话题**（真机相机常见 `image_raw/compressed`）：
  新增 `compressed` 参数，脚本端 `cv2.imdecode` 解码 jpeg/png；
  实测对机器人三路相机（head/wrist_left/wrist_right，1280×720）取帧 + VLM 分析全部成功。
- **配置提示**：web profile 的 dsh-ros2 配置新增 `rosSetup: source /tmp/vlm_ws/install/setup.bash &&`
  （让插件工具直接找到 `dsh_ros2_vlm` 包；本机演示用，真机按实际 workspace 调整）。

## [0.3.0] - 2026-08-19

### Added

- **L4 实时视觉（并行 VLM + 无头图像通道）**：
  - **ROS2 包 `dsh_ros2_vlm`（`vlm/`）**：`vlm_node`（独立进程的 VLM 分析节点：
    service `/vlm/describe` + transient-local 缓存 topic `/vlm/description`，MultiThreadedExecutor
    并行处理，API key 走参数/`VLM_API_KEY`）、`turtle_render_node`（无头渲染器：`/turtle1/pose`
    → `/turtle1/render` 图像话题，OpenCV，无 X11）、`image_snapshot`（话题取最新帧存 JPEG）、
    `vlm_call`（service 客户端，输出 JSON）。接口 `VlmDescribe.srv` / `VlmDescription.msg`。
  - **插件新工具（35 个）**：`ros2_image_snapshot`（从 `sensor_msgs/Image` 话题取帧，彻底替代
    X11 截图通道）、`ros2_vlm_analyze`（调 `/vlm/describe`，最新结果缓存秒读）。
  - **`runCommand` 自动 ROS_LOG_DIR 回退**：`~/.ros/log` 不可写时自动用 `/tmp/ros-log-<uid>`，
    锁定的无头主机开箱即用（ROS2 Python CLI 不再因日志目录崩溃）。
- **文档**：`docs/vlm-ros2-architecture.md`（架构/组件/启动/实时性对比/端到端验证）；
  turtlesim 端到端闭环实测：直线/圆弧两帧经话题取帧 + VLM 解读与 pose 数据逐项互证，
  service 单次分析 1.6~2.0s，latest 缓存 0 等待。
- **测试**：71 个 vitest 用例（新增 `ros2_image_snapshot` / `ros2_vlm_analyze` 命令构造与解析、
  `ensureWritableRosLogDir` 三分支）。

## [0.2.0] - 2026-08-17

### Added

- **L3 交互（P4「能看也能动」，3 个工具）**：`ros2_gui_click`（xdotool 点击/滚动，窗口激活 + 坐标移动 + `--repeat`）、
  `ros2_gui_drag`（按下-拖动-释放，RViz2 视点操控：左键旋转/中键平移/右键缩放，支持窗口相对坐标与步进插值）、
  `ros2_gui_key`（按键组合如 `ctrl+shift+r` 重载显示配置 / 文本输入，可先激活窗口）。
- **`GuiManager` 交互原语**：新增可注入 `InteractFn` 缝隙（`activateWindow` 含 `windowfocus` 回退、
  `click` / `drag` / `key`），默认走 `xdotool`（15s 超时，ENOENT 给出安装提示），全走测试 fake。
- **测试**：新增 13 个交互用例（管理器原语 + 工具层），共 62 个 vitest 用例全绿。

### Fixed

- **wmctrl `-lG` 解析字段顺序错误**（真机冒烟发现）：真实列序为 `id desktop x y w h host title`
  （几何在 host 之前，desktop 可为 -1、字段间空白不定），旧正则按 `id desktop host x y w h title`
  解析导致本机枚举 0 窗口——「窗口级截图/交互优雅降级」的真正根因；已修复并补真实输出回归用例，
  窗口级截图与本机窗口匹配随之恢复可用。
- **GUI 进程未透传 `rosLogDir`**：`GuiManager.start` 只注入 `DISPLAY`，`~/.ros/log` 不可写时
  rviz2 因 spdlog 致命错误直接 Abort；新增 `GuiManager env` 注入缝隙，入口将 `rosLogDir` 映射为
  `ROS_LOG_DIR` 传给 GUI 进程。
- **`mousemove_relative` 负坐标被 xdotool 当选项**：负增量需 `--` 分隔（`mousemove_relative -- -3 -6`），
  拖拽步进已加 `--`。
- **`ros2_gui_close` 关不掉通过 `ros2 run` 启动的 GUI**（真机验收发现）：SIGTERM 只发给包装进程，
  rqt_graph 等派生的 python/Qt 进程残留、窗口仍在；且 PyQt 应用会忽略 SIGTERM。现改为
  **进程组 SIGTERM → 轮询等待（默认 3s）→ 进程组 SIGKILL**（`close` 变异步，`groupAlive` 可注入），
  真机验证窗口彻底关闭、无残留进程。

### Changed

- 工具总数 30 → 33；`docs/architecture.md` / `docs/compatibility.md` / `README.md` 同步更新
  （交互依赖 `xdotool`；rviz2 需要 GLX 上下文的环境注意；wmctrl 解析修复后窗口匹配可用）。

## [0.1.0] - 2025-08-17

### Added

- **L1 只读诊断工具集（17 个）**：`ros2_pkg_list`（子串过滤）、`ros2_colcon_list`、
  `ros2_rosdep_check`（缺依赖=诊断发现）、`ros2_node_list`、`ros2_node_info`（结构化解析）、
  `ros2_topic_list` / `ros2_topic_info` / `ros2_topic_echo`（JSON 采样）、
  `ros2_service_list` / `ros2_action_list` / `ros2_param_list` / `ros2_interface_show`、
  `ros2_graph`（节点-话题聚合 JSON 图）、`ros2_tf_list` / `ros2_tf_echo`（含反查）、
  `ros2_doctor`（60s 超时）、`ros2_bag_info`。
- **`ros2-diagnostics` skill**：模型侧调试工作流指导（先广后窄、无数据/消息不匹配/TF 排障）。
- **L2 审批门控管理工具（5 个）**：`ros2_colcon_build`（`ctx.jobs` 后台任务）、
  `ros2_rosdep_install`（dry-run 预览）、`ros2_interface_create`（msg/srv/action 骨架，不覆盖既有文件）、
  `ros2_param_set`（JSON 值类型化）、`ros2_bag_record`（限时录制）；配套只读
  `ros2_jobs_list` / `ros2_job_status`。全部写操作经 `ctx.approval.request`，fail-closed。
- **L3 可视化（6 个）**：`ros2_gui_start`（rviz2/rqt_graph/rqt 预设 + 会话跟踪）、
  `ros2_gui_list` / `ros2_gui_close`（wmctrl 窗口枚举）、`ros2_screenshot`（X11 Pillow 截屏，支持窗口裁剪）、
  `ros2_vision_describe`（Gemini/OpenAI/mock 可插拔视觉）、`ros2_gui_observe`（启动→截图→描述闭环）。
- **测试**：48 个 vitest 用例（解析器、工具行为、审批两分支、后台任务、文件写入、GUI 生命周期、视觉 Provider）。
- **文档**：README（L1/L2/L3 工具表、配置）、`docs/architecture.md`、`docs/compatibility.md`、
  CI 工作流（Node 22/24）、`cordis.patch.yml` 补丁层、MIT License。

[0.2.0]: https://github.com/StvLi/dsh-ros2/releases/tag/v0.2.0
[0.1.0]: https://github.com/StvLi/dsh-ros2/releases/tag/v0.1.0