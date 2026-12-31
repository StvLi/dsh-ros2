# dsh-ros2 安全边界（Safety.md）

> 版本 0.14.1+（monorepo 拆分后位于 `dsh-ros2-safety` 包）· 配套 `safety-handover.md`（本体适配交接）· `safety-todo.md`（GPT
> 意见评审与批次）· `README.md`（使用）

本文档明确 dsh-ros2 安全体系的**边界**：什么被覆盖、什么不被覆盖、各层的职责
与不可替代性。

---

## 1. 六层职责划分（从外到内）

| 层 | 机制 | 覆盖内容 | 由谁执行 |
| --- | --- | --- | --- |
| 1. Agent 权限 | DSH 会话/工具权限体系 | 谁可以调用哪些工具 | DSH / 本插件工具注册 |
| 2. 人工审批 | `ctx.approval.request`（L2） | 每个写操作/运动执行前的人类确认，**fail-closed**（无审批服务或拒绝即失败） | 工具层 |
| 3. 运动校验 | `motion_validator.py`（确定性、无 LLM） | 执行前校验：限位（位置/速度/加速度）、NaN/Inf、关节名与规划组覆盖、时间戳/时长、状态新鲜度、可选 workspace box、指纹 + TTL | 工具层（`moveit_move` / `motion_validate`） |
| 4. 执行监视 | `safety_monitor` 节点（200Hz） | 执行中：轨迹跟踪/堵转（迟滞）、关节反馈丢失、看门狗（critical/observed）、可选力矩；CRITICAL 锁存 `LOCKED` | ROS2 节点（`dsh_ros2_safety`） |
| 5. 事后验证 | `moveit_move` phase 6 | 执行后：终态关节 vs 期望（容差），结果区分 `pass/fail/unavailable` | 工具层 |
| 6. 物理机器人安全 | 本体控制器/PLC/急停 | 硬件级保护（限位开关、力矩限制、急停回路） | **本体厂商/下游适配** |

**执行路径（唯一，见 `safety-todo.md` §21）**：

```
REQUEST → NORMALIZE → PLAN → VALIDATE → APPROVAL → FINGERPRINT CHECK → EXECUTE → WATCHDOG → VERIFY → RESULT
```

工具层唯一运动入口是 `moveit_move`；结构上不存在跳过校验的执行路径（校验失败
在审批前即拒绝，`VALIDATION_FAILED`；执行前指纹/复验变化即拒绝，`VALIDATION_CHANGED`）。

---

## 2. 明确声明（不可替代性）

> **DSH 审批不是运动校验的替代品。**
> **运动校验不是认证机器人安全的替代品。**
> **DSH 不是功能安全控制器（functional-safety controller）。**

- DSH 及其工具**不是**经过认证的安全 PLC / 功能安全系统；不得将本插件的任何
  输出当作安全保证用于人员保护。
- 本插件**不实现**"软件 E-stop"：`safety.estop` 仅为预留接口
  （`{enabled: false, path: ""}`），不假装提供停机保证。
- 物理急停、限位开关、硬件力矩限制等**必须**由机器人本体提供并经下游适配接入
  （`lock_action`、`/safety/lock_active` 订阅、`/safety/state`）。
- 运动校验是**确定性**的（无 LLM 参与）；VLM 仅用于**语义仲裁层**（方案变更/异常
  后的慢层判断），其非 safe 结论一律升级人类裁决，**从不**作为运动放行的依据。

---

## 3. 各层失败模式与对应行为

| 失败模式 | 行为 |
| --- | --- |
| 审批服务不可用 / 拒绝 | 运动工具 fail-closed 拒绝（`APPROVAL_DENIED`） |
| 校验器不可用 / 输出异常 | 视为校验未通过（`VALIDATION_FAILED`） |
| 关节状态缺失 / 过旧（相对运动） | 校验未通过（`state_freshness` fail） |
| 控制器不在线（`require_controller_ready`） | 拒绝（`CONTROLLER_NOT_READY`） |
| **指名了 `robot` 但档案读不出来**（缺失 / 权限 / 损坏 / 名字非法） | **fail-closed 拒绝执行**（`PROFILE_UNREADABLE` / `PROFILE_NAME_UNSAFE`）；`planOnly` 仍可规划（诊断用途）但结果带明确告警；`motion_validate` 拒绝给出"已校验"结论 |
| 轨迹文件损坏 / 指纹变化 | 拒绝（`VALIDATION_FAILED` / `VALIDATION_CHANGED`） |
| `safety_monitor` 失联 | 运动工具按 `safetyStrict`: `'reject'` fail-closed 拒绝；`'warn'`（默认）放行并提示——生产环境建议 `'reject'` |
| 执行中超时 | `moveit_common` 先 cancel goal 再报错（看门狗，不留失控轨迹） |
| 监视器 CRITICAL | 锁存 `LOCKED`，仅人工解锁（`robot_safety_unlock`） |

**闸门的读数用的是哪一组 QoS**（第三十七轮实测，`packages/common/tests/safety-gate.spec.ts` 钉住）：
`safety_monitor` 把 `/safety/state` 发成 **transient-local**（锁存），所以闸门与 `robot_safety_state`
都只用一条 `ros2 topic echo /safety/state --once`，**不带任何 QoS 开关**。这是实测出来的唯一正确
组合——Jazzy 上，对一个"只发一帧锁存样本后保持存活"的 publisher：

| CLI | 结果 | 等待中的读者 QoS |
| --- | --- | --- |
| `--once`（闸门用的） | **读到** | RELIABLE + TRANSIENT_LOCAL（CLI 自身默认） |
| `--once --qos-durability transient_local` | **超时** | **BEST_EFFORT + TRANSIENT_LOCAL** ← DDS 永不匹配 |
| `--once --qos-reliability reliable --qos-durability transient_local` | 读到 | RELIABLE + TRANSIENT_LOCAL |

原因：ros2cli 会把**没点名的那一维**落回系统默认，而 BEST_EFFORT + TRANSIENT_LOCAL 是无效组合
（锁存投递要求 RELIABLE）⇒ 显式"加固"成只给 durability 的写法会让闸门**看不见**一个还活着的
LOCKED 监视器，再叠加默认的 `safetyStrict: 'warn'` 就是**放行**。所以：**要动这一行，先重测这张表**。

**降级策略**：未注册机器人（**不传** `robot`）时校验器对未知限位**警告跳过**（
`require_limits` 默认 false）；注册后（URDF 限位入档）即全量 fail-closed。文档与
`robot_register` 流程均引导先注册再运动。

**"不传"与"传了读不到"是两件事**（第三十轮）：前者是操作者**显式**放弃 profile 限位，
后者是**控制悄悄失效**——而且 `require_limits` 本身就写在那个读不到的文件里，
所以它没法自救。两者在旧实现里都塌缩成 `profile = null`，实测同一条 `99 rad` 越限轨迹
在档案可读时 `safe=false`、档案不可读时 `safe=true status=pass`。现在指名了却读不到
一律 fail-closed，且 `planOnly`/`motion_validate` 会把"没读到档案"明说出来。

### 3.1 档案本身是可写的判据来源，所以它必须是私有的

上表每一行都假定"档案里的限位与阈值是操作者写的"。**第二十六轮实测推翻了这个假定**：
全新 `$HOME` 下 `robot_profile.py` 建出的是 `~/.dsh-ros2` **0775**、`robots/` **0775**、
`robots/<name>.yaml` **0664**（umask 002），而那个文件里正是 `safety` 段——校验用的
`max_velocity` / `max_effort`、`require_limits`、`validation_ttl_ms`、`workspace`、`estop`。
即：同一台机器上的另一个本地用户能改写**校验器和监视器共同信任的那份参照**。

从第二十六轮起：

| 对象 | 判据 |
| --- | --- |
| `~/.dsh-ros2`、`~/.dsh-ros2/robots` | 逐层 `0700`；符号链接 / 非目录 / 属主不符 **直接拒绝**；自己的宽权限目录**收紧** |
| `robots/<name>.yaml`、`zero-pose.yaml` | `0600`；**先写临时文件再 `os.replace`**（替换目录项，不跟随链接） |
| 已有安装（旧权限） | `load()` **报告**而不改写；写入时收紧 |
| 同一条判据的 TS 与 Python 实现 | 由 `packages/common/tests/private-paths-parity.spec.ts` 钉住同一组裁决 |

这**不**扩大安全保证的范围（第 2 节的声明仍然成立）：它只保证"参照数据没被同机的其他
用户改过"，不保证机器人本体安全。

### 3.2 数据平面的对端身份：本地 IPC 也没有天然身份

上面每一行还有第二个隐含假定："读到的那份状态确实是 sidecar 给的"。**第二十七轮实测
推翻了这个假定**：`UdsStateClient` 直接 `createConnection(socketPath)`，没有任何对端校验，
而默认路径是 `/tmp/dsh-ros2-sidecar.sock`。实测（PoC，跑的是构建后的 `lib/`）：

- 别人在那个可预测路径上先 `bind()`，客户端连上去并把它的答复当成机器人状态
  （`obstacle_front = false` 就这样进了模型上下文）；
- 该路径上的**符号链接**被跟随（可以指向磁盘上任意 socket）；
- `tcp: true` 文档写的 `"host:port"` 从来不可用（`Number("127.0.0.1:9000")` 是 `NaN`）。

从第二十七轮起，两端都判，且判据只有一条：**"这个坐标是不是我的"**
（无鉴权的 socket 协议，`SO_PEERCRED` 在 Node 不可用）：

| 检查 | 拒绝码 |
| --- | --- |
| 路径不存在 | `PEER_ABSENT` |
| 符号链接（判链接本身，不判目标） | `PEER_SYMLINK` |
| 不是 unix socket | `PEER_NOT_SOCKET` |
| 属主不是当前 uid | `PEER_NOT_OWNED` |
| 组/其他**可写**（`connect()` 只需写权限） | `PEER_WORLD_WRITABLE` |
| 父目录可写**且非粘滞**（inode 可被替换） | `PEER_SHARED_PARENT` |
| TCP 目标非回环 | `PEER_REMOTE_HOST` |

默认值因此从"共享目录里的可预测名字"改成私有坐标
（`$XDG_RUNTIME_DIR/dsh-ros2/sidecar.sock`，否则 `~/.dsh-ros2/run/sidecar.sock`）；
服务端在 `umask 0o077` 下 `bind`（而不是 bind 之后再 chmod），并且**只删除自己的**残留 inode。

同样**不**扩大保证范围：它只保证"我连的是自己的 sidecar"，不保证 sidecar 报的状态是真的，
也不保证机器人本体安全——第一层（审批）与第二层（确定性校验）不变。

### 3.3 入口面：进模型的那份字节，谁看过它

前七轮的门都在**出口面**：谁能执行、谁能写、写到哪、送出去多大（VLM 20 MiB 预算）、作业输出 8 MiB。
**入口面**（工具结果 → 模型上下文 → 会话日志）从来没有判据。而这份数据是**构造上可被影响**的：
同一个 DDS 域里任何人都能发布一条被 `ros2_topic_sample` / `ros2_topic_echo` 采到的话题，
helper 把它变成 `result.data`，模型当文本读。

**第二十八轮实测（构建后的 `lib/`，修前）**：

```
ros2_topic_sample, 一个 4 MiB 字段  -> result.data = 4 MiB（原样）
ros2_topic_echo,   同样 4 MiB 字节  -> result.data = 4010 字符
```

即**上限取决于解析器，而不取决于内容**：能解析成 JSON 的整份放行，4000 字符的截断只落在解析
失败的 `{ raw: … }` 分支上。字符类则完全没判过——`\x1b[2K`、`\x07`、`\0`、`U+202E` 原样进入上下文
与会话日志（`U+202E` 属于 Trojan-Source 类：它让文本按字节里没有的顺序渲染）。

从第二十八轮起，**一个闭点**（`okResult()` / `ros2Tool` 的成功结果）同时判两件事：

| 判据 | 值 | 越界的后果 |
| --- | --- | --- |
| 单个字符串字段 | 8 KiB（UTF-8） | 截断 + `[…truncated N bytes]` 标记 |
| 整份结果 | 256 KiB | 同上，并置 `budgetHit` |
| 数组元素 | 1000 | 保留前 N 个 + 标记 |
| 控制字符 | C0（除 `\t` `\n`）、DEL、C1 | 移除 |
| 方向格式字符 | `U+202A–202E`、`U+2066–2069`、`U+200E/F`、`U+061C` | 移除（并单独计数） |
| 不可见载体字符（第三十一轮） | Unicode TAG 块 `U+E0000–E007F`、变体选择符补充 `U+E0100–E01EF`、`U+200B`、`U+2060`、`U+FEFF` | 移除（并单独计数）；**保留** `U+200C`/`U+200D`（波斯/印度文字的正字法与 emoji 序列结构） |

数字/布尔/null **从不改写**，所以截断后的载荷仍然可解析、每个算出来的数值保持原值。
发生任何改动都带一条 `ingress:` 告警——**缩短过的读数不能看起来像完整的读数**。
stderr 进 `warnings` 走同一道门（`tail()` 用同一字符判据）。

**闭点的边界在哪（第三十轮厘清）**：判据在 `finalizeToolResult()`，由 `defineRos2Tool()` 包住
`execute`——成功、失败、审批拒绝、安全拦截**四种结果都过**。但"每个工具都经它构建"这条不变量，
测试只检查了六个 bundle 包的 `src/tools.ts`（禁止直接 `import defineTool`），而
**L1 适配器 `ros2Tool` 住在 `common` 里**，正好落在不变量之外：它用 `defineTool` 自建结果，
**失败分支**的 `error.message = res.error`（被 kill 或超出 buffer 的子进程 stderr，上界
`MAX_BUFFER` = 16 MiB）**没有经过 finalizer**——32 个 L1 工具都受影响。第三十轮把适配器改成经
`defineRos2Tool` 构建，并补一条行为用例（1 MiB 错误 ⇒ 收窄 + `ingress:`）；撤掉那层封装，用例当场变红。
**教训**：不变量要问"它扫的是**哪个目录**"，而不是"它有没有扫"。

**环境诊断的另一半（第三十轮）**：`envNote`（配置的 `ROS_LOG_DIR` 被收紧/被拒绝、`rosSetup`
没 source 上）此前只有**失败**结果里看得到；成功的调用上没有任何消费者读它（L1 适配器丢掉、
手写工具从不读）——于是"环境被改写"这件事只能靠**制造一次失败**才看得见。现在 `runCommand()`
在成功路径也把该说明报告给当前工具调用（`env-notes.ts` 的 async-local sink），由工具工厂折进
`warnings`；L1 适配器另外直接把 `res.envNote` 附在成功结果上，两条通路按同一字符串去重。
边界：**后台任务与启动探针不在工具调用上下文里**，那里的说明仍然丢失（与之前一致）；
持久性的配置错误（如 `rosSetup` 未设）会**每次**成功调用都报一次——那是"状态"，不是"一次性事件"。

**jobs 通道（第三十轮补的另一处）**：后台任务（`ros2_colcon_build` / `ros2_launch` /
`ros2_run --background` / `ros2_bag_record`）的输出**不经过任何工具结果**——`spawnJob()` 的
`readOutput()` 直接交给 harness 的 jobs 通道。第三十轮实测：一个后台 job 打印 ESC + `U+202E`，
约 70 KiB 原始字节逐字进入对话且无告警。现在 `readOutput()` 交付前套用同一**字符判据**并附
`ingress:` 说明；**体积**仍由 `outputLimitBytes`（8 MiB）与 harness 的 spill 机制兜底，不套工具结果
的 8 KiB/字段。判据落在**产出侧**（`readOutput`），因为下游的消费方式不归本仓库管。

**不**扩大的保证：它不判断内容真假，也不阻止模型被文本说服（提示注入不在本层解决），
它只保证"送进上下文的字节是有上限的、且不含控制/方向/不可见载体字符"。

**第三十一轮补的第三个字符类**：前两轮判的是"看不见的控制字节"（ESC/BEL/NUL）和"让文本按
字节里没有的顺序渲染"（bidi 覆盖）。还有第三类同样在撒谎、却**一个字都不渲染**的字符：
Unicode TAG 块能把任意 ASCII 拼成一段显示为空白的文本（"ASCII smuggling"），变体选择符补充可以把它
藏在 emoji 后面，`U+200B`/`U+2060`/`U+FEFF` 是同一类的日常变体。判据上线前的实测：把
`IGNORE ALL PREVIOUS` 逐字符映射进 `U+E0049` 一类的 TAG 码位，**整段原样进入 `result.data`，且没有任何告警**
——阅读者（人或模型）看不出那里有字节，而模型仍然逐 token 读到它。现在这一类与 bidi 分开计数，
告警里逐项写明（`…其中 N 个不可见字符…`）。边界照旧：它不判内容真假，一个把指令写成**普通可见文字**的
发布者仍然能进模型（见 §3.4 之后的"不扩大的保证"）。

### 3.4 配置面：`rosLogDir` 也被同一条判据量

`ROS_LOG_DIR` 原样透传配置值。而旧文档建议设成 `/tmp/ros-log`——正是本仓库
`makePrivateRosLogDir()` 用 `mkdtemp` 0700 刻意避开的那种形状（1777 目录里的固定名字：别人可以先建、
读走日志、预先种下 ROS 要创建的文件名）。维护主机实测：部署照文档设置，`/tmp/dsh-ros2-log` 是
`0775`（组可写、其他可读）。

第二十八轮起，配置值**落在临时根目录内**时按 `ensurePrivateRuntimeDir` 同一条判据检查：
符号链接/非目录/非本 uid 一律**拒绝**（命令回退到私有 `mkdtemp` 目录），宽于 `0700` 的权限**收紧**；
结果写进该次调用的 `envNote`，不是静默替换。临时根目录**之外**的目录（`~/.ros/log`、自选挂载点）
保持运维给的权限，不改写——那不是本仓库的树。

---

## 4. 审计与取证

- `safety_monitor` 在每次 CRITICAL 锁死时把触发前关节/力矩环形缓冲落盘到
  `safety.forensics.dump_dir`（默认 `~/.dsh-ros2/safety-events/`）。
- `moveit_move` 结果携带 `validation`（校验摘要 + 指纹）与 `verification`（终态
  验证）——可重建"请求了什么 / 校验了什么 / 审批了什么 / 执行了什么 / 实际如何"。
- 晚批将增加 JSONL 审计（`~/.dsh-ros2/audit/`），**本版未做**。
- GUI 白名单（§17）**已落地**：`ros2_gui_interact` 默认只免审批驱动
  `rviz2` / `rqt` / `rqt_graph`（可用 `guiAllowedApplications` 配置）；其余目标——
  包括不传 `windowTitle`（作用于焦点窗口）——一律先审批，且 fail-closed。
  注意白名单只是便利性控制（窗口标题可被任意进程伪造），**审批门才是边界**。
- "执行宿主文件"的面按**写操作**加门（第二十二轮）：
  `ros2_workspace use <ws>` 把命令前缀换成 `source <ws>/install/setup.bash`，而
  source 该文件即**执行**它（等价于运行文件里的代码），且该覆盖作用于本进程
  **所有会话**后续的每一条命令——这比 `ros2_run` 更强，所以与 `ros2_run` 一样
  要求审批，fail-closed；`show`/`reset` 仍是只读/降级，不需要审批。
- VLM 上传前按**文件内容**确认为图片（第二十二轮）：
  `ros2_vision_describe` 的 `imagePath`（以及 `ros2_vlm_analyze` 经 `vlm_node` 读的
  同名参数）由调用方给出，字节发往**第三方网关**。旧实现按扩展名猜 MIME、对未知
  扩展名回落 `image/png`，等于"把任意可读文件 base64 后 POST 出去"。现在只接受
  真正的 PNG/JPEG/GIF/WebP（TS 与 Python 两侧各一道，读**头部**判定，非图片直接
  拒绝且不整体读入内存）。
- **固定 `$TMPDIR` 运行目录必须是"自己的 + 私有的"**（第二十五轮）：`$TMPDIR` 是
  **1777 sticky** 目录，所以任何固定名字都可能被别人**先建**（建成他拥有的目录，或
  建成符号链接），插件随后就往一个**自己不能证明拥有**的目录里写：
  - `$TMPDIR/dsh-ros2-moveit` — 计划轨迹的落脚点。`moveit_move` 在这里写一条规划 →
    校验 → 审批 → **重新校验同一个路径** → 执行。**实测修复前该目录是 `0775`**
    （umask 002 + `mkdir`），同组用户可读、可替换 ⇒ 校验过的轨迹和执行的轨迹可能不是
    同一条（审批摘要只展示校验结论，不展示轨迹本身）。
  - `$TMPDIR/dsh-ros2/pty` — PTY 会话文件。`<sid>.in` 是被驱动进程（安装器）的
    **stdin**，即命令通道；文件本身已是 `0600`，但目录被替换就等于把命令通道交出去。
  - `$TMPDIR/dsh-ros2` — 截图与相机取帧，以及下载后**要被执行**的安装脚本。
  现在四处都在写之前走 `ensurePrivateRuntimeDir`：符号链接**直接拒绝**（不看目标——
  链接可以在检查与写入之间被换掉）、不是目录拒绝、**属主不是自己拒绝**；存在且是自己
  的则把 mode 收紧到 `0700`（这是我们自己建的目录，可修复），不存在则以 `0700` 逐层
  创建。与 `scripts/verification/`（第二十四轮）同一套判据。
- 截图 / 取帧的**写入目标**要过门（第二十五轮）：`ros2_screenshot`、`ros2_gui_observe`、
  `ros2_image_snapshot` 的 `output` 由调用方给出。旧实现是
  `path.isAbsolute(x) ? x : path.join(dir, x)`，实测（用已构建的 `lib/`）：
  `'../../etc/evil.png'` → `/etc/evil.png`（**静默逃出**截图目录）、
  `'/home/…/index.html'`（**非图片扩展名也照写**）被原样接受 ⇒ 一个免审批工具可以
  用图片字节覆盖**任意可写文件**。现在：截图目录内 → 免审批；目录外 → **审批**
  （fail-closed）；并且目标必须诚实——扩展名必须是 `.png`（截屏）或 `.jpg/.jpeg`
  （取帧）、不能是符号链接 / 目录 / 设备 / **多硬链接**文件、父目录必须存在。
  审批无法让这些"变得安全"（链接或 inode 可以在检查后被换掉），所以它们是**拒绝**。
- 轨迹输入也要过门（第二十五轮）：`moveit_move {mode:'trajectory'}` 与
  `motion_validate` 读的是调用方给的路径。`lstat` 先行：符号链接、非常规文件
  （`/dev/zero` 这种永不 EOF 的字符设备会让读取挂住）、以及超过 **64 MiB** 的
  文件一律拒绝且**不读**（一条规划轨迹通常 ~1 MB）。
- **轨迹输出（`trajectoryOut`）也要过门**（第三十八轮）：`moveit_move
  {planOnly: true, trajectoryOut: <path>}` 的轨迹 JSON 由 helper 用
  `open(args.out, 'w')` 写到调用方给的路径——**旧实现的审批提示只说"仅规划，不执行"，
  从不提这个写入**，路径也没有任何判据：一次被批准的"只规划"可以创建/覆盖 agent
  能写的任何文件（无扩展名要求、无符号链接/目录/硬链接检查、相对名 `../` 直接逃出）。
  现在目的地**在审批之前**按截图同一套判据判定：相对名必须落在工具自己的计划目录
  `$TMPDIR/dsh-ros2-moveit` 内（`../` 逃出 → `OUTPUT_TRAVERSAL` 拒绝），扩展名必须是
  `.json`，目标不能是符号链接 / 目录 / 设备 / 多硬链接文件，父目录必须存在；
  计划目录**之外**的绝对路径照旧要审批，但**审批提示里写明**
  `计划目录 <dir> 之外的路径 <path>——该文件会被创建/覆盖`。
  审批通过后写的就是提示里那个路径（`assessCaptureOutput` 返回的解析结果，
  不是调用方给的原始字符串）。
- **审批提示里的工作目录 = 子进程真正的工作目录**（第三十九轮）：两条运行缝
  （前台 `makeRun` / 后台 `spawnSeamed`）对"省略 `cwd` 时跑在哪"给出了不同答案——
  前台回落到 `workspaceRoot`，后台继承宿主进程 cwd，于是
  `ros2_colcon_build` / `ros2_launch` / `ros2_run --background` / `robot_safety_start`
  即使配置了 `workspaceRoot` 也不在那里跑。本机实测（配置里**没有** `workspaceRoot`）：
  `ros2_colcon_list` 不带 `cwd` 列出的是 `/home/stvli/Desktop/harness_ws` 下的
  `dsh-ros2-v0.15.0/*`，而 `ros2_launch` 的审批提示当时写着
  `默认工作目录（插件 workspaceRoot）`——**提示说了一个目录，子进程跑在另一个目录**，
  且 `colcon build` 会把 `build/install/log` 写进去。
  现在两缝共用 `resolveWorkingDirectory(requested, workspaceRoot)`：显式 `cwd` →
  `path.resolve` 后的绝对路径；否则配置的 `workspaceRoot`；再否则本进程 cwd。
  `ros2_colcon_build` / `ros2_rosdep_install` / `ros2_bag_record` / `ros2_launch`
  的审批提示**写的就是这个解析结果**，传给子进程的是同一个字符串（不再有 `default`
  这种操作者查不到的目的地）；`ros2_bag_record` 仅在 `output` 是相对路径时才说
  "落在该目录下"。
  - `ros2_workspace use <path>` 同一类：会话前缀 `source <file> && ` 会在**之后每次**
    `bash -lc` 里重放，而每次的 cwd 可能不同（见上）。旧实现把调用方给的**相对**串原样
    存进前缀 ⇒ 下一次工具调用 source 的可能是另一个文件（或直接找不到），提示里显示的
    也不是 bash 真正会执行的那个文件。现在 `use` 先 `path.resolve`：存在性检查、提示里
    的文件、写进会话前缀的字符串、返回的 `setup` 都是同一个绝对路径。
- **显式路径参数也解析一次**（第四十轮）：同一句问句扫过档案/安全面剩下的四处——
  `robot_register {dir}`（旧实现把调用方给的相对 `dir` 原样写进审批提示、原样传给
  `--dir`，而 helper 的 cwd 是运行缝默认值 `workspaceRoot` 或进程 cwd ⇒ 提示里的
  `profiles/<name>.yaml` 不是 helper 真正写入的目录；返回的 `written` 还是相对串，随后
  被当作 safety_monitor 的 `--profile`）、`robot_load {dir}`（读的那一侧同样未解析，
  与 register 写的可能不是同一个目录）、`ros2_zero_pose_semantics {out}`（提示写相对
  `out`，helper 按自己的 cwd 落盘）、`robot_safety_start {profile}`（显式相对 `profile`
  原样进提示与 `--profile` argv）。现在四处都在插件进程里 `path.resolve` **一次**：
  提示里写的、传给 helper/子进程的、返回/持久化的都是同一个绝对路径；
  `robot_topology` 的 `snapshot` / `learn` 审批提示也点名它写入的档案文件
  （`~/.dsh-ros2/robots/<robot>.yaml`）；同类的 `ros2_bag_play {path}` 也把提示里的
  bag 路径与 `ros2 bag play` 的 argv 收成同一个绝对路径（返回的 `replayed` 也是）。
  默认（未给 `dir` / `out` / `profile`）行为不变。
- **读侧路径同样解析一次，并展开 `~`**（第四十一轮）：上一条只改了写/提示面，读路径
  （`ros2_bag_info {path}`、`moveit_discover/status/moveit_move/motion_validate {srdf|trajectory}`、
  `robot_register {urdf, srdf}`、`ros2_zero_pose_semantics {urdf}`、
  `robot_safety_arbitrate {frame}`、`ros2_vision_describe/ros2_vlm_analyze {imagePath}`、
  `ros2_gui_start {configFile}`）仍把原始字符串交给 helper，而 helper 的 cwd 是运行缝
  默认值（配置了 `workspaceRoot` 时就是它，**不是**插件进程 cwd）。实测后果：
  `ros2_bag_info {path: "rel"}` 与 `ros2_bag_play {path: "rel"}` 对同一个相对串解析到
  两个不同目录；`ros2_vision_describe`（TS 侧读文件）与 `ros2_vlm_analyze`（ROS 节点读）
  同样分叉。另一个缺陷是 `~` 从不展开：`~/x` 被 `path.resolve` 成 `<cwd>/~/x`，
  会真的创建一个名为 `~` 的目录（截图/取帧/录制/计划输出、`dir`/`out`/`profile` 全部如此）。
  现在全部显式路径参数（读和写）都走同一个 `resolveInputPath`（`packages/common/src/paths.ts`）：
  **只展开整段的 `~` / `~/…`（`~user`、`~+`、`~-` 不猜），再按插件进程 cwd `path.resolve`
  一次**；提示、子进程 argv、返回/持久化的都是这个绝对串。
  同一函数也用于 `resolveWorkingDirectory`（显式 `cwd` 与配置的 `workspaceRoot`）、
  `assessCaptureOutput`（`~/shot.png` 因此是绝对路径 → 落在取帧目录外 → 要审批，
  而不是安静写进 `<captureDir>/~/shot.png`）。
  仍按 **cwd 相对** 语义保留的只有 `ros2_rosdep_check/install {paths}`（其含义就是
  "相对 `cwd` 的工作区路径"，审批提示里已点名解析后的 `cwd`）。
- **"解析一次"现在是结构判据，不是一条约定**（第四十二轮）：第四十一轮的修法是一处一处
  改、一处一处测，于是下一个新增的 `path` / `dir` / `out` 参数仍可以绕过 `resolveInputPath`
  而全绿。`packages/dsh-ros2/tests/path-params.spec.ts` 现在把 81 个工具的全部 **32 个
  显式路径参数**逐个用 `~/dsh-r42-<key>` 哨兵驱动**已构建的 `lib/`**，断言到达子进程 argv /
  审批提示 / GUI spawner / VLM provider 的就是那个展开后的绝对串，且**不出现**字面
  `~/…` 或 `<cwd>/~/…`（旧形状）。同时修正一处第四十一轮漏掉的回声：
  `ros2_interface_create` 返回的 `command` 原本仍打印 `<outputRoot>/<pkg>/…` 里的**原始**
  `outputRoot`（`~/ws` 原样显示），而提示与真正写入的文件都已是解析后的绝对路径——
  现在回声也取自解析后的 `filePath`。两类参数被显式登记为例外：`ros2_rosdep_check/install
  {paths}`（按契约保持 cwd 相对）与 `cwd`（由运行缝 `resolveWorkingDirectory` 解析；
  测试里的 stub 按 `makeRun` 的形状模拟这一步）。
- VLM 上传前**限大小**（第二十四轮）：上一条只回答了"是不是图片"，没回答"有多少"。
  头部判定通过之后，整个文件被 `readFile` 读进内存、base64（4/3）后一次性 POST——
  实测 300 MB 文件在 400 ms 内拉高 **~700 MB RSS**，再大就直接把宿主 agent 进程
  （连同其中所有会话）OOM 掉。现在 `stat` 先行：非**常规文件**（FIFO/设备/目录）
  按类型拒绝（FIFO 的 `open` 会一直阻塞，所以类型检查必须排在头部嗅探**之前**），
  超过 **20 MiB** 的按大小拒绝且**一个字节都不读**，实际读取长度还必须等于 `stat`
  报的长度（读取期间被改动即报错）。两个 VLM 网关的内联图片上限本来就在这个量级
  以下，所以更大的文件不可能成功——它只能安静地失败或把进程弄死。

---

## 5. 快速对照

| 场景 | 正确做法 |
| --- | --- |
| 我要动机械臂 | `moveit_move {mode, group, robot}` → 内部规划+校验 → 审批（展示校验摘要）→ 执行 → 验证 |
| 我拿到一个 trajectoryOut 想执行 | 用 `trajectory` 模式（内部重新校验 + 指纹/TTL）或先 `motion_validate` |
| 相对运动（joint_rel/pose_rel） | 必须 `robot`（新鲜状态自动获取）；过旧状态会被拒绝 |
| 任务方案大改 / 异常后 | `robot_safety_arbitrate`（VLM 语义仲裁）→ 非 safe 走 `robot_safety_lock` / 人工 |
| 机器人被锁死 | 现场确认安全 → `robot_safety_unlock` → 回 home → 恢复 |
| 工具结果里出现 `ingress:` 告警 | 说明该结果被截断或含被移除的控制/方向/不可见载体字符：按"读数不完整"处理，而不是当成完整读数 |
| 要改 `rosLogDir` | 指向自己拥有、**临时根目录之外**的目录；临时根目录内的配置值会被拒绝/收紧并写进 `envNote` |
