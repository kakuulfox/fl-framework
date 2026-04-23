---
feature: runtime-profiler-auto-instrumentation
created: 2026-04-23
status: passed
---

## 评审范围

- base trace registry 的依赖方向与异常隔离。
- RuntimeProfilerModule sink 注册/注销生命周期。
- 资源、UI、实体、流程、网络、对象池自动采集点是否改变业务行为。
- 测试、API 文档、模块 SKILL 和 Cocos 示例产物是否同步。

## Findings

- 未发现阻断问题。

## Residual Risks

- 当前框架核心已提供跨模块自动埋点；不同引擎的 DC、Tri、Vtx、GPU/Texture/Buffer 内存和设备信息仍需要对应 adapter 持续补齐。
- Timeline 事件量会随商业项目规模增长，后续需要根据真实项目压测结果评估采样窗口、过滤器和远端上报策略。

## Decision

- 通过，允许提交与归档准备。