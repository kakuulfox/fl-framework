# Unity / Godot 真实项目验证闭环 Follow-up 需求规格说明
> 状态：已确认
> 创建日期：2026-04-03
> 所属里程碑：无

## 1. 概述

### 1.1 功能简述
把当前已经具备仓库级就绪度的 Unity / Godot 适配器，继续推进到“真实项目已验证、结果可追溯、缺口可回流”的闭环状态。

### 1.2 所属模块
本需求属于跨引擎适配治理与项目接入验证层，覆盖 `adapter/unity`、`adapter/godot` 以及 `docs` 下的验证基线、报告模板、缺口台账和交接文档。

### 1.3 关联文档
- [runtime-validation-and-adapter-convergence-spec.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/runtime-validation-and-adapter-convergence-spec.zh-CN.md)
- [runtime-validation-and-adapter-convergence-plan.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/runtime-validation-and-adapter-convergence-plan.zh-CN.md)
- [unity-runtime-validation-baseline.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/unity-runtime-validation-baseline.zh-CN.md)
- [godot-runtime-validation-baseline.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/godot-runtime-validation-baseline.zh-CN.md)
- [unity-runtime-validation-report-template.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/unity-runtime-validation-report-template.zh-CN.md)
- [godot-runtime-validation-report-template.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/godot-runtime-validation-report-template.zh-CN.md)
- [framework-gap-backlog.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/framework-gap-backlog.zh-CN.md)
- [validation-deliverable-governance.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/validation-deliverable-governance.zh-CN.md)
- [framework-handoff.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/framework-handoff.zh-CN.md)

## 2. 用户故事与场景

### 2.1 目标用户
- 框架维护者
- 接入 Unity 项目的客户端开发者
- 接入 Godot 项目的客户端开发者
- 后续接手本仓库的新 AI 或新同事

### 2.2 用户故事
- 作为框架维护者，我希望 Unity / Godot 适配器不仅在仓库里能构建通过，还能在真实项目中完成首轮验证，以便我能确认这些适配器是真的可落地。
- 作为项目接入者，我希望每个引擎都有稳定的真实项目验证基线、报告和缺口回流方式，以便我能快速定位当前问题属于框架缺陷、接入问题还是文档缺失。
- 作为后续接手者，我希望仓库里能直接看到“哪些验证已经做完、还缺什么输入、下一步怎么做”，以便我不用重新翻聊天记录。

### 2.3 使用场景
场景 1：Unity 项目接入验证
- 前置条件：已有可运行的 Unity 项目，且项目具备 `puerts` 或等价 TypeScript 托管运行前提。
- 期望结果：按基线完成启动、资源、UI、Entity、Network、资源释放验证，产出首份 Unity 真实项目验证报告。

场景 2：Godot 项目接入验证
- 前置条件：已有可运行的 Godot 项目，且能够接入仓库提供的 bootstrap、bridge 和 helper。
- 期望结果：按基线完成启动、资源、UI、Entity、Network、资源释放验证，产出首份 Godot 真实项目验证报告。

场景 3：验证结果回流
- 前置条件：真实项目验证已完成，无论结果通过还是失败。
- 期望结果：验证结论同步回写缺口台账，必要时更新 handoff，并为后续新的 spec / plan 提供稳定输入。

## 3. 功能需求

### 3.1 输入
- Unity 真实项目路径或最小可运行样本
- Godot 真实项目路径或最小可运行样本
- 现有验证基线文档
- 现有验证报告模板
- 当前缺口台账与交接文档

### 3.2 输出
- 一份 Unity 真实项目验证报告
- 一份 Godot 真实项目验证报告
- 一次缺口台账更新
- 如验证结论发生明显变化，对 `framework-handoff.zh-CN.md` 的同步更新
- 如发现新问题，对应的新缺口条目或新的独立 spec / plan 输入

### 3.3 核心行为描述
1. 系统需要把 Unity 与 Godot 的“仓库级就绪度”与“真实项目已验证”明确区分，避免继续把 readiness 报告误当成最终可用结论。
2. 当真实项目输入存在时，维护流程需要按各自基线逐项执行验证，不允许跳过启动、资源、UI、Entity、Network 和资源释放这些核心链路。
3. 每轮验证都必须使用固定命名规则产出独立结果文件，而不是覆盖历史报告。
4. 每轮验证发现的问题都必须进入缺口台账，且要明确分类、严重级别、影响范围、当前判断和建议动作。
5. 如果验证证明某项缺口已经关闭，应更新台账状态，而不是继续保留模糊表述。
6. 如果验证结果改变了当前“适配器是否可用于项目接入”的总体判断，需要同步更新 handoff，确保后续接手者看到的是最新状态。
7. 如果缺少真实项目路径，流程仍需产出明确阻塞说明，说明当前无法完成哪一部分，不允许只停留在“继续等待输入”的模糊状态。

### 3.4 业务规则与约束
1. Unity 验证依赖真实 Unity 工程输入；当前仓库内没有可直接执行的 Unity 项目样本。
2. Godot 验证依赖真实 Godot 工程输入；当前仓库内没有可直接执行的 Godot 项目样本。
3. Unity 项目验证应考虑用户已确认的运行前提：项目侧通常需要接入 `puerts`。
4. 本需求的目标是“验证闭环”，不是继续扩写适配器实现，也不是在没有项目输入时伪造通过结论。
5. 新发现的问题如果明显超出当前文档闭环范围，应转入新的独立 spec / plan，而不是继续塞回已完成的旧计划。
6. 文档命名、关联和归档规则必须遵守 [validation-deliverable-governance.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/validation-deliverable-governance.zh-CN.md)。

## 4. 非功能需求

### 4.1 性能要求
无特殊性能指标要求，本需求以验证流程完整、结论可追溯为主。

### 4.2 安全要求
验证过程中不应要求框架仓库保存外部项目的敏感业务资源、账号信息或私有协议内容。报告中只保留验证结论、关键日志摘要和必要的结构性信息。

### 4.3 兼容性要求
1. 不能破坏当前已有的 Cocos 构建链路、Typedoc 生成和回归测试。
2. 不能把 Unity / Godot 项目特有规则硬编码进 core 层。
3. 报告与台账应兼容当前已有的文档体系和文件命名规则。

## 5. 边界与限制

### 5.1 明确包含（In Scope）
- Unity 真实项目验证闭环定义
- Godot 真实项目验证闭环定义
- 验证报告、缺口台账、handoff 的回流规则
- 对“缺少项目输入时如何表达阻塞”的规范

### 5.2 明确排除（Out of Scope）
- 直接新增或重写 Unity / Godot 适配器大功能
- 没有真实项目输入时伪造验证结果
- 继续把已关闭的乱码治理作为独立计划主线推进
- 重新定义已经完成的 `asset-release`、`asset-diagnostics-retention`、`network-rpc-sequence-and-proto` 计划边界

### 5.3 已知约束
- 当前仓库无 Unity / Godot 可直接运行工程
- Unity 真实项目接入前提受 `puerts` 或同类运行桥约束
- 外部项目路径和运行环境不一定长期稳定，需要允许“输入缺失但阻塞原因清晰”的状态表达

## 6. 验收标准（Acceptance Criteria）

- **Given** 当前仓库内仅存在 Unity / Godot readiness 报告且无真实项目结果  
  **When** 本需求完成  
  **Then** 仓库中应新增一套专门面向 Unity / Godot 真实项目验证 follow-up 的规范文档，清楚定义输入、输出、阻塞表达与回流规则。

- **Given** 后续拿到 Unity 真实项目路径  
  **When** 按本需求对应流程执行验证  
  **Then** 应能产出一份独立命名的 Unity 真实项目验证报告，并把结果回流到缺口台账。

- **Given** 后续拿到 Godot 真实项目路径  
  **When** 按本需求对应流程执行验证  
  **Then** 应能产出一份独立命名的 Godot 真实项目验证报告，并把结果回流到缺口台账。

- **Given** 某轮真实项目验证发现新问题  
  **When** 验证轮次结束  
  **Then** 台账中应新增或更新对应条目，并明确是否需要新的 spec / plan。

- **Given** 某轮真实项目验证明显改变了适配器可用性结论  
  **When** 验证结果沉淀  
  **Then** `framework-handoff.zh-CN.md` 应同步更新，不能继续保留旧结论。

## 7. 开放问题（Open Questions）
- Unity 首个真实项目路径：待用户在后续执行阶段提供
- Godot 首个真实项目路径：待用户在后续执行阶段提供
- Unity 真实项目使用的宿主 bridge 细节：待项目侧确定
- Godot 真实项目使用的宿主 bridge 细节：待项目侧确定

## 8. 变更记录

| 日期 | 变更内容 | 变更人 |
|------|---------|--------|
| 2026-04-03 | 初版，收口 Unity / Godot 真实项目验证 follow-up 的需求边界 | Codex |
