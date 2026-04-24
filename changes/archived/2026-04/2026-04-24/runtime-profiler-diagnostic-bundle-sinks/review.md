---
feature: runtime-profiler-diagnostic-bundle-sinks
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

- [x] 核心接口仍保持跨引擎：新增 sink/dispatch 协议不依赖 Cocos、浏览器、文件系统或 HTTP 客户端。
- [x] `remoteUploadEnabled` 只作为运行策略/按钮可用性开关，不阻断业务代码直接调用 `dispatchDiagnosticBundle()`，便于自动化和 QA 留档。
- [x] 分发流程只生成一次 bundle，多个 sink 共享同一份诊断数据，避免各 sink 重复采样导致结果不一致。
- [x] sink 异常会被转换为失败结果，不会打断其他 sink 或 UI action 返回。
- [x] 元数据仍走 `cloneMetadata()` 过滤，避免 NaN/Infinity/对象等不可控数据进入分发摘要。

## 设计记录

- [x] 核心提供同步 sink 协议；异步远程上传由 sink 内部入队并同步返回 queued/success/failure 结果。
- [x] 默认分发只选择 `enabled !== false` 的 sink；指定 `sinkIds` 时会对缺失 sink 返回失败项，便于远程面板精确提示。
- [x] `dispatchBundle` action 与 `copyBundle` action 并存：前者用于上报/落盘管道，后者用于复制 JSON 附件。

## 风险与后续

- [x] 真实远程上传、文件落盘、压缩、重试、上传开关持久化仍需要业务或 adapter sink 继续实现。
- [x] 后续 Godot 接入时应优先实现 host adapter metrics 和可选 diagnostic sink，而不是复制 Cocos UI 逻辑。