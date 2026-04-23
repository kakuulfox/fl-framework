---
feature: runtime-profiler-auto-instrumentation
created: 2026-04-23
optional_steps:
  - design_doc
  - adr
  - api_change_doc
  - code_review
---

## 任务清单

- [x] 补充 change 设计、ADR 和 API 变更说明。
- [x] 新增 base 层 RuntimeProfiler trace sink 注册与安全分发能力。
- [x] RuntimeProfilerModule 注册/注销 trace sink，并复用现有 Timeline 与资源归因 API。
- [x] 为 FLAssetModule 自动记录资源加载、运行时资源注册、引用变化和释放归因。
- [x] 为 UIModule 自动记录 UI 打开、加载成功/失败、关闭、freeze 事件。
- [x] 为 EntityModule 自动记录实体显示、加载成功/失败、隐藏和层级变化事件。
- [x] 为 ProcedureModule 自动记录初始化与启动事件。
- [x] 为 NetworkModule 自动记录通道创建、销毁、连接、关闭、心跳丢失、错误和重连事件。
- [x] 为 FLObjectPoolModule 自动记录对象池创建与销毁事件。
- [x] 更新相关模块 `SKILL.md` 与 `SKILL.index.json`。
- [x] 补充/更新回归测试。
- [x] 执行验证并更新 `verification.md` 与 `review.md`。