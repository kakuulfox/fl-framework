---
feature: runtime-profiler-diagnostic-bundle-sinks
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
- [x] `npm run test:regression -- --grep "runtime profiler"`
- [x] `npm run build-script:cocos`
- [x] `Copy-Item -Force dist\* examples\cocos\cocos-start-template\libs\fl-framework\`
- [x] `npm run check:cocos-template`
- [x] `ospec index build .`
- [x] `git diff --check`

## 验收结果

- [x] 核心模块暴露 `addDiagnosticBundleSink()` / `removeDiagnosticBundleSink()` / `clearDiagnosticBundleSinks()` / `getDiagnosticBundleSinkIds()`。
- [x] `dispatchDiagnosticBundle()` 可生成一次诊断包并分发到指定或全部启用 sink。
- [x] 分发结果能表达成功、失败、未处理、路径、URL、文本和元数据。
- [x] `dispatchBundle` inspector action 可通过统一 action 协议触发。
- [x] 回归测试覆盖 sink 注册、指定 sink、缺失 sink、禁用 sink、无 sink 失败和 action 分发场景。
- [x] 文档说明同步到移动端日志/Profiler 文档和 diagnostics 技能。
- [x] API 文档和 Cocos 示例本地 dist 已通过 `build-script:cocos` 与复制步骤同步。

## 可选步骤验收

- [x] code_review：自检通过，详见 `review.md`。
- [x] design_doc：架构边界已记录，核心保持跨引擎同步协议，传输实现由 sink/adapter/业务层承担。
- [x] api_change_doc：公开 API 已写入 `docs/runtime-profiler-mobile-console.zh-CN.md` 与 `src/modules/diagnostics/SKILL.md`，Typedoc 已由构建生成。

## 剩余边界

- 本 change 不实现真实 HTTP 上传、文件落盘、压缩、鉴权或重试队列。
- 异步远程上传建议由业务 sink 内部入队，核心保持同步和跨引擎无依赖。