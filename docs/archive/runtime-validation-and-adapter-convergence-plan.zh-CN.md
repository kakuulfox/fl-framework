# 真实项目验证与跨引擎适配收口实施计划

> 关联 Spec：`docs/runtime-validation-and-adapter-convergence-spec.zh-CN.md`
> 创建日期：2026-03-31
> 状态：已确认

## 1. 技术方案概述

这一轮不再以“新增核心模块”为目标，而是以“验证现有架构能否稳定落地到真实项目”和“收敛多引擎适配器的公开能力语义”为目标。

技术上分成两条并行主线：
- 一条是以 Cocos 为主链路，建立真实项目验证基线、验证产出和缺陷回流机制。
- 一条是以 Unity / Godot 为跟随链路，建立适配器能力矩阵、补齐收口边界，并确保对外 API 语义不漂移。

最终交付物不是单一代码提交，而是一组可持续迭代的工程化资产：验证清单、能力矩阵、缺口台账、必要的框架修正与回归覆盖。

## 2. 技术决策

### 2.1 方案选型

方案 A：继续在现有 `asset-release` 计划下追加后续任务
- 优点：文档少
- 缺点：计划边界混乱，已完成与未完成内容混在一起，不利于交接

方案 B：将真实项目验证与适配收口拆成新的独立工作面
- 优点：边界清晰，适合分阶段推进和多轮 review
- 缺点：需要新增 spec / plan 文档

最终选择：方案 B。

### 2.2 外部依赖
- Cocos 真实项目接入环境
- Unity / Godot 示例工程或后续项目接入环境
- 现有 `gulp` 构建链路

### 2.3 内部依赖
- `docs/asset-release-spec.zh-CN.md`
- `docs/asset-release-implementation-plan.zh-CN.md`
- `docs/asset-runtime-validation-checklist.zh-CN.md`
- `docs/adapter-architecture-convergence.zh-CN.md`
- `docs/framework-handoff.zh-CN.md`
- `docs/project-usage-guide.zh-CN.md`
- `adapter/cocos/**`
- `adapter/unity/**`
- `adapter/godot/**`
- `src/entries/**`
- `tests/regression/index.ts`

## 3. 任务拆解

### 3.1 Runtime / 核心验证主线

- [x] **TODO-S1: 建立 Cocos 真实项目验证基线与缺陷分类标准**
  - **描述**：基于当前资源、UI、Entity、网络、bootstrap 主链路，整理真实项目验证范围、验证步骤、缺陷等级和输出模板。
  - **涉及模块**：`docs`、`adapter/cocos`、`src/asset`、`src/ui`、`src/entity`、`src/network`
  - **涉及文件**：`docs/cocos-runtime-validation-baseline.zh-CN.md`、`docs/cocos-runtime-validation-report-template.zh-CN.md`
  - **依赖**：无
  - **验收标准**：Cocos 项目组拿到文档后，能按统一步骤做验证并产出可回放问题记录。

- [x] **TODO-S2: 梳理主链路诊断入口与最小排障闭环**
  - **描述**：明确资源、UI、Entity、网络当前哪些调试接口可直接用于真实项目排查，哪些仍需补最小观测面。
  - **涉及模块**：`src/asset`、`src/network`、`adapter/cocos`、`docs`
  - **涉及文件**：`docs/project-usage-guide.zh-CN.md`、`docs/framework-handoff.zh-CN.md`、`docs/runtime-diagnostics-playbook.zh-CN.md`
  - **依赖**：`TODO-S1`
  - **验收标准**：至少形成“出问题时先看什么、再看什么、如何判断是框架问题还是项目接入问题”的标准顺序。

- [x] **TODO-S3: 将真实项目验证结果回流为框架缺口台账**
  - **描述**：建立统一记录方式，把验证中发现的问题归类为框架缺陷、接入约束缺失、文档缺失或适配器缺口。
  - **涉及模块**：`docs`
  - **涉及文件**：`docs/framework-gap-backlog.zh-CN.md`，并在 `docs/framework-handoff.zh-CN.md` 中补充引用
  - **依赖**：`TODO-S1`、`TODO-S2`
  - **验收标准**：问题不再零散存在于聊天记录中，而是能沉淀为下一轮明确实现项。

### 3.2 适配器收口主线

- [x] **TODO-C1: 建立三套适配器能力矩阵与公开语义基线**
  - **描述**：按资源、UI、Entity、网络、bootstrap、构建导出六个维度，对 Cocos / Unity / Godot 当前能力进行并列对照，标明“已完成 / 部分完成 / 缺失”。
  - **涉及模块**：`adapter/cocos`、`adapter/unity`、`adapter/godot`、`src/entries`、`docs`
  - **涉及文件**：`docs/adapter-capability-matrix.zh-CN.md`，并更新 `docs/framework-handoff.zh-CN.md`
  - **依赖**：无
  - **验收标准**：后续维护者可以一眼看出哪一层缺口最大，避免重复探索。

- [x] **TODO-C2: 收敛 bootstrap 与公开入口的适配器导出面**
  - **描述**：核对根入口、适配器入口和 bootstrap 能力，明确哪些是稳定对外 API，哪些是内部桥接实现。
  - **涉及模块**：`src/entries`、`adapter/cocos`、`adapter/unity`、`adapter/godot`
  - **涉及文件**：`src/fl-framework.ts`、`src/entries/**`、`docs/project-usage-guide.zh-CN.md`、`docs/framework-handoff.zh-CN.md`、`docs/adapter-public-export-surface.zh-CN.md`
  - **依赖**：`TODO-C1`
  - **验收标准**：对外推荐导入方式稳定，文档与导出面一致，不引入深路径依赖回退。

- [x] **TODO-C3: 定义 Unity / Godot 最小可用收口标准**
  - **描述**：明确 Unity / Godot 不需要一步到位达到 Cocos 完整度，但至少要在哪些能力点上与 Cocos 语义对齐，哪些缺口允许继续保留。
  - **涉及模块**：`adapter/unity`、`adapter/godot`、`docs`
  - **涉及文件**：`docs/adapter-minimum-viable-standard.zh-CN.md`，并补充到能力矩阵与 handoff 文档
  - **依赖**：`TODO-C1`
  - **验收标准**：后续实现时可以清楚判断“这是必须补的基础能力”还是“可以延后做的增强项”。

### 3.3 通用与验证资产

- [x] **TODO-G1: 建立验证交付物模板与版本化规则**
  - **描述**：规范真实项目验证报告、缺陷台账、能力矩阵、阶段总结的文件命名与使用方式，方便后续 AI / 维护者接手。
  - **涉及文件**：`docs/validation-deliverable-governance.zh-CN.md`，并同步 `docs/framework-handoff.zh-CN.md`
  - **依赖**：`TODO-S1`、`TODO-C1`
  - **验收标准**：后续每轮验证都能沉淀为稳定文档，而不是只留在对话里。

- [x] **TODO-G2: 为后续实现阶段补齐自动化验证入口规划**
  - **描述**：区分哪些验证适合继续进入 `tests/regression`，哪些只能保留为项目级手工或半自动验证，并形成固定规则。
  - **涉及文件**：`tests/regression/index.ts`、`docs/runtime-validation-and-adapter-convergence-spec.zh-CN.md`、`docs/automation-validation-strategy.zh-CN.md`
  - **依赖**：`TODO-S2`、`TODO-C3`
  - **验收标准**：后续新增问题时可以快速判断应补自动化回归还是补项目验证清单。

## 4. 依赖关系与执行顺序

建议顺序：
- `TODO-S1` 与 `TODO-C1` 可并行开始
- `TODO-S2` 依赖 `TODO-S1`
- `TODO-C2`、`TODO-C3` 依赖 `TODO-C1`
- `TODO-S3` 依赖 `TODO-S1`、`TODO-S2`
- `TODO-G1` 依赖 `TODO-S1`、`TODO-C1`
- `TODO-G2` 依赖 `TODO-S2`、`TODO-C3`

推荐推进节奏：
1. 先把 Cocos 验证基线和三引擎能力矩阵建立起来
2. 再收敛导出面、bootstrap 语义和 Unity / Godot 最小可用标准
3. 最后把真实项目验证产出物、缺口台账和自动化归类规则固定下来

## 5. 测试标准

### 5.1 单元 / 回归测试标准
- 对已有框架能力的修正，优先补进 `tests/regression/index.ts`
- 对导出面、JSDoc、乱码、构建链路相关变更，必须继续通过 `npm run build-script:cocos`
- 对适配器公开语义收口相关变更，至少要有一类自动化保护：回归测试、导出检查或文档生成检查

### 5.2 集成 / 场景验证标准
- Cocos 真实项目至少覆盖：
  - UI 高频打开关闭
  - Entity 高频创建隐藏回收
  - 动态换图与 remote 派生资源
  - bundle 反复进出场景
  - 网络连接、RPC、重连、超时、心跳
- Unity / Godot 至少覆盖：
  - bootstrap 是否可装配
  - 资源 helper / release backend 是否可接入
  - 公开导出是否可从单入口使用
- 每轮验证都应产出：
  - 验证记录
  - 缺口台账
  - 结论摘要

## 6. 风险与缓解

| 风险 | 影响 | 缓解措施 |
|------|------|---------|
| 继续把新工作挂在旧计划下 | 文档边界混乱，后续接手困难 | 独立 spec / plan，并单独沉淀验证产物 |
| Unity / Godot 过早追求与 Cocos 同等完整度 | 开发成本高，容易返工 | 先建立能力矩阵与最小可用标准 |
| 真实项目验证只留在聊天记录里 | 问题无法复盘，难以持续推进 | 固定验证报告与缺口台账模板 |
| 自动化与手工验证边界不清 | 该补的回归没补，不该自动化的又投入过多 | 明确回归规则与项目验证规则 |

## 7. 开放问题
- 当前不需要新增开放问题，后续验证中发现的新分歧再单独沉淀。





