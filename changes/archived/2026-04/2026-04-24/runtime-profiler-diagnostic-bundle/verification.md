---
feature: runtime-profiler-diagnostic-bundle
created: 2026-04-24
status: passed
optional_steps:
  - code_review
passed_optional_steps:
  - code_review
---

## 自动验证

- [x] `npx tsc --noEmit --pretty false`
- [x] `npm run test:regression -- --grep "runtime profiler"`
- [x] `npm run build-script:cocos`
- [x] `Copy-Item -Force dist\* examples\cocos\cocos-start-template\libs\fl-framework\`
- [x] `ospec index build .`
- [x] `npm run check:cocos-template`
- [x] `git diff --check`

## 验收结果

- [x] 核心层公开 `RuntimeProfilerDiagnosticBundle` / `RuntimeProfilerDiagnosticBundleOptions` / `RuntimeProfilerEnvironmentInfo` 类型。
- [x] `RuntimeProfilerModule.createDiagnosticBundle()` 返回稳定 schema version、bundle id、环境信息、controls、inspector、report 和文本摘要。
- [x] `RuntimeProfilerModule.exportDiagnosticBundleJson()` 返回可解析 JSON，并复用 profiler 日志脱敏策略。
- [x] `copyBundle` action 能通过 `executeInspectorAction()` 返回 JSON 文本和 bundle 对象。
- [x] Cocos `CocosRuntimeProfilerRenderSampler` 实现 `captureEnvironmentInfo()`。
- [x] 回归测试覆盖 bundle 生成、JSON 导出、host 环境采样和 action 执行。
- [x] 文档说明该 bundle 是 Cocos/Godot/Unity 共享的 profiler 现场包协议。

## 备注

- 本轮没有实现真实网络上传，只提供稳定 JSON 现场包和 action protocol；上传服务应由业务或后续 remote uploader adapter 承接。
- `build-script:cocos` 输出中的异常栈来自回归测试故意覆盖失败路径，最终命令结果为通过。