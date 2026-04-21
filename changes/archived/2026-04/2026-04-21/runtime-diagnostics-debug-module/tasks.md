---
feature: runtime-diagnostics-debug-module
created: 2026-04-21
optional_steps:
  - code_review
  - design_doc
  - api_change_doc
---

## 任务清单

- [x] 审视当前运行时诊断缺口，确认 `getModule()` 探测会产生自动创建副作用。
- [x] 为 `FLFrameworkLaunch` 增加无副作用模块探测和模块链快照。
- [x] 新增 `RuntimeDiagnosticsModule`、诊断 provider、统一快照类型和内存采样。
- [x] 为 Asset / UI / Entity / Network / ObjectPool 接入默认诊断区块。
- [x] 为 UI / Entity / Network / ObjectPool 补齐模块级诊断快照 API。
- [x] 补充回归测试：无副作用探测、默认采集、已创建模块采集、provider 失败隔离。
- [x] 更新运行时诊断说明、排障 playbook、项目模块地图和 API 总览。
- [x] 更新 `SKILL.md`、`src/SKILL.md`、`docs/SKILL.md`、`tests/SKILL.md`，新增 diagnostics 模块 skill。
- [x] 重新生成 API 文档和 `SKILL.index.json`。
- [x] 执行 OSpec 验证并归档。

## 产出

- 新增 `src/diagnostics/**`。
- 新增 `docs/runtime-diagnostics-debug-module.zh-CN.md`。
- 更新 `docs/runtime-diagnostics-playbook.zh-CN.md`。
- 更新 UI / Entity / Network / ObjectPool 诊断快照接口。
- 更新 `tests/regression/index.ts`。
