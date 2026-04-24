---
feature: runtime-profiler-default-diagnostic-sinks
created: 2026-04-24
status: passed
optional_steps:
  - code_review
  - design_doc
  - api_change_doc
---

# Review

## 结论

自检通过，未发现阻塞问题。

## 检查点

- [x] 默认 sink 实现位于 `src/diagnostics/runtime-profiler-default-sinks.ts`，核心分发模块没有反向依赖默认 sink，边界干净。
- [x] Memory sink 只保留 bundle 引用和有限数量记录，超过上限从队首裁剪，避免无限增长。
- [x] File payload sink 只生成跨平台载荷，不伪造已经写入本地文件；平台保存或浏览器下载由 adapter/业务层处理。
- [x] Remote queued sink 只负责同步入队，真实 HTTP、鉴权、重试和离线上报由业务网络层 dequeue 后执行。
- [x] helper 注册走 `RuntimeProfilerModule.addDiagnosticBundleSink()`，不会绕过既有 sink 管理与 dispatch action。
- [x] 新增接口成员均有中文 JSDoc，`npm run check:jsdoc` 已通过。

## 设计记录

- [x] 默认创建 memory/file/remoteQueue 三个 sink，业务可用 `false` 关闭任一 sink。
- [x] 文件载荷默认生成 pretty JSON，远程队列默认生成紧凑 JSON，兼顾可读性与上传体积。
- [x] `RemoteQueued` 队列返回克隆后的 metadata，避免调用方误改内部队列元数据。
- [x] 顶层导出常用类和 helper，完整类型仍可通过 `diagnostics` namespace 获取。

## 后续建议

- [x] Cocos 示例可把 `template-debug` 的导出按钮接到 file payload / remote queue，展示“复制 JSON / 下载 / 上报队列”。
- [x] Godot 接入时复用同一套默认 sink，只补 Godot 平台保存和网络上传 adapter。