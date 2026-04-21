---
name: diagnostics
title: "运行时诊断模块"
tags: ["src", "diagnostics", "runtime", "debug"]
---

# 运行时诊断模块

> 真实源码目录：`src/diagnostics`

## 职责

- 提供 `RuntimeDiagnosticsModule`，聚合框架模块链、资源、UI、Entity、Network、ObjectPool 和内存状态。
- 提供 `IRuntimeDiagnosticsProvider` 扩展点，允许项目或适配器追加自定义指标。
- 保证默认 provider 使用 `FLFrameworkLaunch.tryGetModule()` 探测状态，不因诊断采集创建业务模块。
- 将 provider 采集异常转为 `RuntimeDiagnosticsIssue`，避免调试面板因单个区块失败而不可用。

## 关键文件

- `src/diagnostics/runtime-diagnostics-module.ts`
- `src/diagnostics/runtime-diagnostics-default-providers.ts`
- `src/diagnostics/runtime-diagnostics-types.ts`
- `src/diagnostics/runtime-memory-sampler.ts`

## 使用入口

```ts
import { FLFrameworkLaunch, RuntimeDiagnosticsModule } from "fl-framework";

const diagnostics = FLFrameworkLaunch.getModule(RuntimeDiagnosticsModule);
const snapshot = diagnostics.captureSnapshot({
  activeAssetsOnly: true,
  includeAssetHistory: false
});
```

## 注意事项

- 调试面板不要用 `getModule()` 判断模块是否存在，应使用 `tryGetModule()` 或诊断模块默认 provider。
- Cocos / Unity / Godot 的可视化面板应消费 `RuntimeDiagnosticsSnapshot`，不要直接依赖各模块内部字段。
- 长时间运行或压测面板建议关闭资源 released history 展示。
