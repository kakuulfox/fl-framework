# Unity / Godot 真实项目验证闭环 Follow-up 实施计划

> 关联 Spec：[adapter-real-project-validation-follow-up-spec.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/adapter-real-project-validation-follow-up-spec.zh-CN.md)
> 创建日期：2026-04-03
> 状态：已确认

## 1. 技术方案概述
本计划不继续扩写旧计划，而是把当前真实未闭环的工作单独收口为“验证执行层 follow-up”。核心思路是：先补统一的验证执行规则和交付骨架，再分别承接 Unity 与 Godot 的真实项目验证，最后把结果稳定回流到缺口台账与 handoff。

这能解决当前的两个实际问题：一是 readiness 报告已经存在，但真实项目验证还没发生；二是即使后续拿到项目输入，如果没有单独计划，也容易再次把新问题混回已经完成的旧计划中。

## 2. 技术决策

### 2.1 方案选型
方案 A：继续沿用旧的 `runtime-validation-and-adapter-convergence-plan`
- 优点：不需要新增文档
- 缺点：旧计划已完成，继续往里塞 follow-up 会让“已完成”和“待继续”混在一起，不利于交接

方案 B：单独建立新的 follow-up spec / plan
- 优点：边界清晰，适合后续多轮真实项目验证复用
- 缺点：文档数量增加

最终选择：方案 B

### 2.2 外部依赖
- Unity 真实项目样本
- Godot 真实项目样本
- Unity 项目运行桥能力，例如 `puerts`
- 各引擎宿主侧 bridge 实现

### 2.3 内部依赖
- [unity-runtime-validation-baseline.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/unity-runtime-validation-baseline.zh-CN.md)
- [godot-runtime-validation-baseline.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/godot-runtime-validation-baseline.zh-CN.md)
- [unity-runtime-validation-report-template.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/unity-runtime-validation-report-template.zh-CN.md)
- [godot-runtime-validation-report-template.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/godot-runtime-validation-report-template.zh-CN.md)
- [framework-gap-backlog.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/framework-gap-backlog.zh-CN.md)
- [validation-deliverable-governance.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/validation-deliverable-governance.zh-CN.md)
- [framework-handoff.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/framework-handoff.zh-CN.md)

## 3. 任务拆解

### 3.1 核心验证与运行时闭环

- [x] **TODO-S1: 固化 Unity / Godot 真实项目验证执行清单**
  - **描述**：把基线、模板、readiness 报告和当前阻塞项收敛成一份统一的执行清单，明确每个引擎真实项目验证时需要确认的输入、步骤、输出和阻塞表达。
  - **涉及模块**：`docs` 验证治理层
  - **涉及文件**：`docs/unity-runtime-validation-baseline.zh-CN.md`、`docs/godot-runtime-validation-baseline.zh-CN.md`、`docs/adapter-real-project-validation-checklist.zh-CN.md`
  - **依赖**：无
  - **验收标准**：后续执行者不看聊天记录，也能按文档知道“项目输入准备好后先做什么、缺什么时怎么记录阻塞”。

- [ ] **TODO-S2: 产出首份 Unity 真实项目验证报告**
  - **描述**：在获得 Unity 真实项目路径后，按基线与模板执行验证，覆盖启动、资源、UI、Entity、Network、资源释放与桥接输入，形成独立命名的结果报告。
  - **涉及模块**：Unity 项目接入验证
  - **涉及文件**：新增 `docs/unity-runtime-validation-report-YYYY-MM-DD.zh-CN.md`
  - **依赖**：`TODO-S1`
  - **验收标准**：报告中明确写出已验证项、失败项、阻塞项、证据与结论；不能只写“待继续”。

- [ ] **TODO-S3: 产出首份 Godot 真实项目验证报告**
  - **描述**：在获得 Godot 真实项目路径后，按基线与模板执行验证，覆盖启动、资源、UI、Entity、Network、资源释放与桥接输入，形成独立命名的结果报告。
  - **涉及模块**：Godot 项目接入验证
  - **涉及文件**：新增 `docs/godot-runtime-validation-report-YYYY-MM-DD.zh-CN.md`
  - **依赖**：`TODO-S1`
  - **验收标准**：报告中明确写出已验证项、失败项、阻塞项、证据与结论；不能只写“待继续”。

### 3.2 文档回流与治理

- [ ] **TODO-C1: 把 Unity / Godot 验证结论回流到缺口台账**
  - **描述**：根据首轮真实项目验证结论更新 `framework-gap-backlog`，新增、关闭或调整 Unity / Godot 相关缺口条目，避免台账停留在 readiness 阶段的旧表述。
  - **涉及模块**：文档治理 / 问题回流
  - **涉及文件**：`docs/framework-gap-backlog.zh-CN.md`
  - **依赖**：`TODO-S2`、`TODO-S3`
  - **验收标准**：台账中的 Unity / Godot 条目状态、当前判断、建议动作与最新验证结论一致。

- [ ] **TODO-C2: 同步更新 handoff 的适配器状态结论**
  - **描述**：如果 Unity / Godot 的真实项目验证改变了当前仓库对适配器可用性的判断，需要更新 handoff 中的维护重点、阅读顺序和风险提示。
  - **涉及模块**：交接治理
  - **涉及文件**：`docs/framework-handoff.zh-CN.md`
  - **依赖**：`TODO-C1`
  - **验收标准**：后续接手者打开 handoff 时，看到的是最新适配器状态，而不是 readiness 阶段的旧结论。

### 3.3 通用支撑

- [x] **TODO-G1: 为“缺少真实项目输入”建立标准阻塞记录模板**
  - **描述**：补一份统一规则，规定没有 Unity / Godot 项目路径时如何在报告或执行记录里表达阻塞，避免只留下“等待项目”这种不可执行描述。
  - **涉及文件**：`docs/runtime-validation-blocker-template.zh-CN.md`
  - **依赖**：无
  - **验收标准**：任何一次因项目输入缺失而无法推进的验证，都能留下结构化阻塞记录。

- [x] **TODO-G2: 规定验证结果触发新 spec / plan 的判断门槛**
  - **描述**：补充一条通用规则，明确哪些验证问题可以直接进 backlog，哪些必须升格为新的 spec / plan，避免后续再次把新问题混回已完成旧计划。
  - **涉及文件**：`docs/framework-gap-backlog.zh-CN.md`、`docs/validation-deliverable-governance.zh-CN.md`
  - **依赖**：`TODO-C1`
  - **验收标准**：后续验证发现问题时，维护者能基于文档判断“补台账即可”还是“必须新开 spec / plan”。

## 4. 依赖关系与执行顺序

- `TODO-S1` 与 `TODO-G1` 可并行开始
- `TODO-S2` 依赖 `TODO-S1`
- `TODO-S3` 依赖 `TODO-S1`
- `TODO-C1` 依赖 `TODO-S2`、`TODO-S3`
- `TODO-C2` 依赖 `TODO-C1`
- `TODO-G2` 依赖 `TODO-C1`

推荐顺序：
1. 先完成 `TODO-S1`、`TODO-G1`
2. 拿到 Unity / Godot 真实项目输入后分别执行 `TODO-S2`、`TODO-S3`
3. 验证结束后统一做 `TODO-C1`
4. 最后收口 `TODO-C2`、`TODO-G2`

## 5. 测试标准

### 5.1 单元测试标准
本计划以文档与项目验证流程为主，不新增框架单元测试作为强制前置项。若真实项目验证发现框架问题，再由新的实现计划补充自动化回归。

### 5.2 集成 / 场景验证标准
- 场景 1：Unity 首轮真实项目验证
  - 前置条件：提供 Unity 项目路径与运行桥前提
  - 操作步骤：按 Unity baseline 与模板执行
  - 期望结果：产出独立验证报告，并记录通过项、失败项、阻塞项

- 场景 2：Godot 首轮真实项目验证
  - 前置条件：提供 Godot 项目路径与宿主 bridge
  - 操作步骤：按 Godot baseline 与模板执行
  - 期望结果：产出独立验证报告，并记录通过项、失败项、阻塞项

- 场景 3：验证结论回流
  - 前置条件：至少完成一轮真实项目验证
  - 操作步骤：更新 backlog，并在必要时更新 handoff
  - 期望结果：仓库中的常驻结论文档与最新验证状态一致

## 6. 风险与缓解

| 风险 | 影响 | 缓解措施 |
|------|------|---------|
| 没有 Unity / Godot 真实项目输入 | 无法完成核心验证任务 | 使用 `TODO-G1` 的阻塞模板留下结构化阻塞记录，并明确缺失输入 |
| 项目侧 bridge 差异过大 | 报告难以直接对比 | 强制在报告中记录宿主 bridge 前提与差异项 |
| 新问题重新混回旧计划 | 状态混乱、难以交接 | 通过 `TODO-G2` 固化“何时新开 spec / plan”的门槛 |
| 真实项目验证只留下结论，不留证据 | 后续无法复核 | 报告模板中必须包含步骤、日志摘要、证据和当前判断 |

## 7. 开放问题
- Unity 首个真实项目路径何时可提供：待用户后续执行阶段给出
- Godot 首个真实项目路径何时可提供：待用户后续执行阶段给出
- 统一 checklist 文档是否需要单独存在：已解决，使用 `docs/adapter-real-project-validation-checklist.zh-CN.md`
