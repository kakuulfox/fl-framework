---
feature: runtime-profiler-default-diagnostic-sinks
created: 2026-04-24
status: ready_to_archive
optional_steps:
  - code_review
  - design_doc
  - api_change_doc
passed_optional_steps:
  - code_review
  - design_doc
  - api_change_doc
---

## 自动验证

- [x] `npx tsc --noEmit --pretty false`
- [x] `npm run check:jsdoc`
- [x] `npm run test:regression -- --grep "runtime profiler"`
- [x] `npm run build-script:cocos`
- [x] `Copy-Item -Force dist\* examples\cocos\cocos-start-template\libs\fl-framework\`
- [x] `npm run check:cocos-template`
- [x] `ospec index build .`
- [x] `git diff --check`

## 验收结果

- [x] `RuntimeProfilerMemoryDiagnosticBundleSink` 可保留最近 N 个诊断包，并支持 `getBundles()`、`getLatestBundle()`、`getBundle()`、`getBundleCount()`、`clearBundles()`。
- [x] `RuntimeProfilerFileDiagnosticBundleSink` 可生成 JSON 文件载荷，包含建议文件名、MIME、文本、UTF-8 字节数与创建时间。
- [x] `RuntimeProfilerRemoteQueuedDiagnosticBundleSink` 可把诊断包入队，支持 `peekQueue()`、`dequeue()`、`removeQueuedItem()`、`getQueueLength()`、`clearQueue()`。
- [x] `createRuntimeProfilerDefaultDiagnosticBundleSinks()` 和 `registerRuntimeProfilerDefaultDiagnosticBundleSinks()` 可创建/注册默认 sink 套件。
- [x] 新增 API 已从 diagnostics namespace 和 `fl-framework-core` 顶层导出。
- [x] 回归测试覆盖三类 sink、注册 helper、队列裁剪、文件载荷、内存裁剪和 action dispatch。
- [x] 文档说明同步到 Runtime Profiler 文档和 diagnostics skill。

## 可选步骤验收

- [x] code_review：自检通过，详见 `review.md`。
- [x] design_doc：核心边界清晰，默认 sink 不引入 HTTP/文件系统/浏览器下载依赖。
- [x] api_change_doc：公开 API 已写入文档和技能说明，Typedoc 已由 `npm run build-script:cocos` 生成。

## 剩余边界

- 真实 HTTP 上传、平台落盘、浏览器下载、鉴权、压缩和重试仍由业务层或 adapter 消费 sink 产物后实现。
- 后续 Cocos/Godot 示例 UI 可增加“复制/保存/上传”按钮，但不应绕过该 sink 协议。