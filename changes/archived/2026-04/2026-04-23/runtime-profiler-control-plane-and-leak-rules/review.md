---
feature: runtime-profiler-control-plane-and-leak-rules
created: 2026-04-23
status: passed
optional_steps:
  - adr
  - design_doc
  - api_change_doc
  - code_review
---

## Review 范围

- `RuntimeProfilerModule` 是否继续保持跨引擎、无 UI 依赖。
- control plane 与 sustained-growth rules 是否落在框架核心层，而不是示例层拼装。
- 新 public API 是否已经同步 TypeDoc 与 diagnostics `SKILL.md`。
- Cocos 示例是否只承担协议消费和调试入口，不反向定义 profiler 核心协议。

## Findings

- 未发现阻塞问题。

## Decision

- 通过。本次 change 把 profiler 再向“框架能力”推进了一步：控制面板协议、持续增长规则和趋势证据都沉到核心层，Cocos 示例只暴露入口和消费结果。

## Residual Risks

- Cocos `template-debug` 仍然是“静态 topic 顺序 + panel 内容消费”，还没有完全改成按 inspector panels 动态生成导航；这属于下一轮 UI 协议收敛，不影响当前 control plane/rule slice 交付。
- sustained-growth 目前仍依赖本地趋势窗口首尾差值，长时间运行场景的更复杂泄漏判定仍需要下一轮规则集和远程上报闭环。
- 更细的引擎级指标（例如更深的 GPU breakdown、纹理池/材质池细分）仍取决于 adapter 能拿到的宿主公开数据，不在本次核心协议变更里伪造。