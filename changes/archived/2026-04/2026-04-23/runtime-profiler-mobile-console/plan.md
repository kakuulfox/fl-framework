# Runtime Profiler 与移动日志控制台实施计划

## 阶段一：核心能力

- 修改 `src/base/fl-logger.ts`：增加 `FLLogLevel`、`FLLogEntry`、`IFLLogSink` 与 sink 注册/注销/清理 API。
- 新增 `src/diagnostics/runtime-profiler-types.ts`：定义 Profiler 配置、帧统计、日志摘要、快照类型。
- 新增 `src/diagnostics/runtime-profiler-module.ts`：实现帧采样、日志缓冲、快照聚合。
- 更新 `src/diagnostics/index.ts`、`src/fl-framework-core.ts` 公开导出。

## 阶段二：Cocos 接入

- 在 Cocos bootstrap 中默认创建 `RuntimeProfilerModule`。
- 更新 `template-profiler-ui-ctrl.ts` 使用 `RuntimeProfilerModule.captureSnapshot()`。
- 更新 `template-debug-ui-ctrl.ts` 增加 `logs` 页签，展示移动端最近日志。

## 阶段三：测试与文档

- 在 `tests/regression/index.ts` 增加 logger sink 与 profiler 模块测试。
- 更新 `docs/runtime-diagnostics-debug-module.zh-CN.md` 或新增 Profiler 文档。
- 更新 `src/modules/base/SKILL.md`、`src/modules/diagnostics/SKILL.md`、`examples/SKILL.md`。
- 重建 `SKILL.index.json`。
- 执行 `npm run check:cocos-template`、`npm run build-script:cocos`。

## 风险控制

- 不让 profiler sink 反向调用 `FLLogger`，避免递归。
- 环形缓冲必须有上限，避免移动端长时间运行内存增长。
- `captureSnapshot({ includeDiagnostics: true })` 才聚合重型诊断快照，HUD 默认应使用轻量数据。
- UI 不依赖 `RuntimeDiagnosticsModule` 内部字段，只消费公开快照结构。
