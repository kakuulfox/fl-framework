# 真实项目验证与跨引擎适配收口需求规格说明

> 状态：已确认
> 创建日期：2026-03-31
> 所属里程碑：无

## 1. 概述

### 1.1 功能简述
在资源释放机制已完成的基础上，为 `fl-framework` 补一轮面向真实项目接入的验证与跨引擎适配收口规范，明确下一阶段应该验证什么、补齐什么、什么算完成。

### 1.2 所属模块
- `docs`
- `adapter/cocos`
- `adapter/unity`
- `adapter/godot`
- `src/entries`
- `src/asset`
- `src/network`
- `src/ui`
- `src/entity`

### 1.3 关联文档
- [asset-release-spec.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/asset-release-spec.zh-CN.md)
- [asset-release-implementation-plan.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/asset-release-implementation-plan.zh-CN.md)
- [asset-runtime-validation-checklist.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/asset-runtime-validation-checklist.zh-CN.md)
- [adapter-architecture-convergence.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/adapter-architecture-convergence.zh-CN.md)
- [framework-handoff.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/framework-handoff.zh-CN.md)
- [project-usage-guide.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/project-usage-guide.zh-CN.md)

## 2. 用户故事与场景

### 2.1 目标用户
- 维护 `fl-framework` 的框架开发者
- 将框架接入具体 Cocos / Unity / Godot 项目的项目组
- 在新电脑或新对话中继续接手优化的 AI / 维护同学

### 2.2 用户故事
- 作为框架维护者，我希望下一轮工作有独立 spec 和 plan，以便不再把后续验证项混在已完成的资源释放计划里。
- 作为项目接入方，我希望知道 Cocos 当前哪些能力已可用、哪些场景必须在真实项目里验证、哪些问题不应该在业务层自己兜底。
- 作为后续适配开发者，我希望 Unity / Godot 要对齐到什么能力面、收口顺序是什么、什么情况下才能认为适配层进入“可用”状态。

### 2.3 使用场景

场景 1：Cocos 项目进入真实接入验证阶段
- 前置条件：框架构建产物可用，Cocos 适配层已接入启动、资源、UI、实体、网络主链路。
- 期望结果：项目组能按统一清单验证资源释放、场景切换、对象池、网络和调试接口，不再凭经验零散排查。

场景 2：Unity / Godot 适配层继续补齐
- 前置条件：当前仓库已有 Unity / Godot 基础适配结构和部分资源/网络桥接。
- 期望结果：后续补齐工作以统一能力矩阵为目标，而不是各自演化出不同的接口语义。

场景 3：新维护者接手下一轮优化
- 前置条件：上一轮 asset-release 计划已结束。
- 期望结果：新接手者能直接知道“下一轮是工程化验证与适配收口”，而不是误以为旧计划尚未完成。

## 3. 功能需求

### 3.1 输入
- 当前仓库现状与已完成文档
- Cocos 作为主验证链路的现状
- Unity / Godot 适配层的当前能力面
- 真实项目验证中高风险的资源、UI、Entity、网络、构建场景

### 3.2 输出
- 一份新的独立 spec，定义本轮目标边界、验收口径与后续问题边界
- 一份新的独立 plan，定义具体任务拆解、执行顺序、测试标准与风险控制
- 明确的适配器能力收口范围与真实项目验证范围

### 3.3 核心行为描述
- 系统应把“真实项目验证”和“跨引擎适配收口”定义为新的独立工作面，不再继续附着在旧的资源释放计划上。
- 系统应明确 Cocos 是当前主验证链路，Unity / Godot 是跟随公共抽象逐步补齐的次级链路。
- 系统应明确下一轮工作的核心目标不是新增大模块，而是验证现有能力在真实项目中的稳定性，并收敛三套适配器的公开能力语义。
- 系统应明确需要验证的主链路至少包括：资源、UI、Entity、网络、bootstrap、单入口导出、构建产物。
- 系统应明确区分“自动化回归可覆盖的内容”和“必须在真实项目中人工或半自动验证的内容”。
- 系统应为后续实现提供统一的任务基线，包括能力矩阵、验证清单、缺口分级和交付物标准。

### 3.4 业务规则与约束
- 后续工作必须保持单入口导出策略，不允许把项目使用方式退化为深路径导入。
- 后续适配收口必须优先保证公开语义一致，再考虑引擎内部实现差异。
- Cocos 适配层要作为真实项目验证基线；Unity / Godot 不要求一次性达到同等成熟度，但必须有明确对齐目标。
- 资源相关验证必须继续沿用 ownership、scope、bundle policy、diagnostics 的统一语义。
- 网络相关验证必须基于当前已支持的 channel lifecycle、RPC、timeout、heartbeat、reconnect 语义，不允许适配层自行分叉协议语义。
- 文档应优先使用中文，并作为后续 AI / 维护者接手的直接输入。

## 4. 非功能需求

### 4.1 性能要求
无特殊新增性能指标。本轮重点是验证与收口，不新增高负载运行时代码。

### 4.2 安全要求
- 不引入绕开当前错误模型和日志模型的特殊分支。
- 不在验证辅助能力中暴露项目不应直接依赖的内部实现细节。

### 4.3 兼容性要求
- 保持 `import { xxx } from "fl-framework"` 的对外使用方式不变。
- 不破坏现有 `gulp` 构建链路、`.d.ts` 生成和 `docs/api` 生成。
- 不破坏当前 Cocos 主链路可用状态。

## 5. 边界与限制

### 5.1 明确包含（In Scope）
- 下一轮工作的独立 spec / plan 建立
- Cocos 真实项目验证范围定义
- Unity / Godot 适配能力对齐目标定义
- 公开 API、能力矩阵、验证清单、交付物要求的规范化
- 后续任务的优先级、依赖和验收标准定义

### 5.2 明确排除（Out of Scope）
- 本轮直接重写 Unity / Godot 全部适配实现
- 本轮直接新增大型下载、热更新、资源面板系统
- 本轮直接替换现有核心架构或导出策略
- 本轮直接实现真实项目业务逻辑

### 5.3 已知约束
- 当前只有 Cocos 链路具备较完整的工程级验证基础。
- Unity / Godot 当前更接近“结构已搭好、能力仍需验证和补齐”。
- 用户后续会在新电脑、新对话中继续推进，因此文档必须足够清晰、独立、可接手。

## 6. 验收标准（Acceptance Criteria）

- **Given** 资源释放计划已经完成，**When** 新接手者阅读本轮 spec，**Then** 能明确知道下一轮工作是“真实项目验证与跨引擎适配收口”，而不是继续追旧计划尾项。
- **Given** Cocos 是当前主验证链路，**When** 项目组按照本轮规范推进验证，**Then** 能明确知道需要验证的主场景、产出物和通过口径。
- **Given** Unity / Godot 仍在补齐阶段，**When** 后续维护者阅读本轮规范，**Then** 能明确知道应对齐的能力面与优先级，而不是各自扩展不同接口语义。
- **Given** 框架坚持单入口导出，**When** 本轮工作继续推进，**Then** 不会引入深路径导入作为项目侧正式依赖方式。
- **Given** 后续会继续实现和验证，**When** 本轮 spec 对应的 plan 被创建，**Then** 任务拆解、依赖、测试标准和风险控制应足够明确，可直接进入实施。

## 7. 开放问题（Open Questions）
- 无。

## 8. 变更记录

| 日期 | 变更内容 | 变更人 |
|------|---------|--------|
| 2026-03-31 | 初版，定义下一轮真实项目验证与跨引擎适配收口范围 | Codex |
