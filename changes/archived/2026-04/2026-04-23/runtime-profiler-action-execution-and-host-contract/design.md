---
title: Runtime Profiler Action Execution 与 Host Adapter 设计
status: active
created: 2026-04-23
---

## 设计原则

- 协议优先：动作请求、结果和宿主上下文先在核心层稳定，再让示例 UI 和 adapter 消费。
- 向后兼容：保留 `setRenderSampler()` / `setMemorySampler()`，避免旧工程被新的 host adapter contract 强制打断。
- UI 去语义化：示例层不再直接修改 profiler 内部状态，只调用 `executeInspectorAction()`。
- 宿主诚实采样：host adapter 只补自己真实可见的数据和动作，未知能力返回未处理，不伪造结果。

## 核心协议

新增公开类型：

- `RuntimeProfilerActionExecutionRequest`
- `RuntimeProfilerActionExecutionContext`
- `RuntimeProfilerActionExecutionResult`
- `IRuntimeProfilerHostAdapter`

扩展 `RuntimeProfilerInspectorAction`：

- `targetKey`
- `requiresValue`
- `description`

## 模块行为

- `setHostAdapter()`：注册 unified host adapter。
- `executeInspectorAction()`：统一执行 toggle、configure、remote upload、clear logs、copy report，并把未知动作转交给 host adapter。
- `updateControlValue()`：为 GM 工具、自动化脚本和未来输入控件提供直接设置 control item 的入口。
- `captureRenderStats()` / `captureMemoryStats()`：优先消费 host adapter；没有时回退到旧 sampler。

## 示例层接线

- `bootstrapCocosFramework()` 改为 `setHostAdapter(new CocosRuntimeProfilerRenderSampler())`。
- `template-debug` 保留自己的分页/过滤/搜索行为，但真正的 profiler 动作通过 `executeInspectorAction()` 执行。
- toolbar 的上下文动作按当前 panel.actions 推导，证明 panel-driven UI 可以直接消费核心协议。

## 风险与边界

- 本轮不实现真实远程上传，只提供开关和动作执行协议。
- `filter` / `search` / `page` 仍然是 UI 本地交互，不进入核心状态机。
- host adapter 目前主要用于 Cocos 采样；Godot 接入时只需实现同一 contract。
