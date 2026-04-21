---
feature: runtime-diagnostics-debug-module
created: 2026-04-21
status: reviewing
---

## 评审范围

- Change: `runtime-diagnostics-debug-module`
- 范围：运行时诊断数据层、模块快照 API、回归测试、文档和 API 文档。
- 不评审：Cocos 可视化预制体实现、调试面板视觉设计、网络协议重构。

## Review Checklist

- [x] 诊断采集是否避免自动创建业务模块。
- [x] Provider 失败是否隔离为 issue。
- [x] 新增公共 API 是否有中文 JSDoc。
- [x] 快照数据是否可序列化，避免暴露必须被业务直接操作的内部可变结构。
- [x] 现有 Cocos / Unity / Godot 适配回归是否仍通过。

## Findings

- [x] 原框架缺少 `tryGetModule()`，调试探测只能走 `getModule()`，存在无意创建模块的副作用；本轮已修复。
- [x] 原 UI / Entity / Network / ObjectPool 缺统一快照接口，项目调试面板只能拼凑 live object；本轮已补齐只读诊断快照。
- [x] 资源模块已有成熟 `dumpDiagnosticsSnapshot()`，本轮复用为默认 Asset provider。
- [x] `RuntimeDiagnosticsModule` 默认 provider 使用无副作用探测，模块未初始化时返回 missing section，不创建模块。
- [x] Provider 捕获异常会写入 `RuntimeDiagnosticsIssue`，不会中断整次采集。

## 残留风险

- [ ] Cocos 示例工程还未接入玩家可见 Debug UI，本轮只完成框架数据层。
- [ ] 浏览器或小游戏环境不暴露内存 API 时，`memory.supported` 会是 `false`，面板需按能力降级展示。

## Decision

- [x] 代码和文档可以进入验证阶段。
