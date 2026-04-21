---
name: tests
title: "fl-framework 测试说明"
tags: ["tests", "quality", "verification"]
---

# 测试说明

## 测试策略

- 单元测试：待补充。
- 集成测试：`npm run test:regression` 覆盖核心模块与 Cocos adapter 的关键运行时行为。
- 运行时诊断：回归入口覆盖 `FLFrameworkLaunch.tryGetModule()` 无副作用探测、`RuntimeDiagnosticsModule` 默认采集和 provider 失败隔离。
- 接入静态门禁：`npm run check:adapter` 检查 adapter 导出，`npm run check:cocos-template` 检查 Cocos 启动模板与框架发布产物、import-map、启动入口和 UI 配置是否闭环。
- 测试治理方向：`tests/regression/index.ts` 当前是单文件回归入口，后续优先拆成按模块组织的回归套件，并保留 `runAllRegressionTests()` 兼容入口。
- 端到端测试：待补充。
