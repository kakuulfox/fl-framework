---
feature: cocos-native-hot-update
created: 2026-05-16
optional_steps:
  - design_doc
  - plan_doc
  - adr
  - api_change_doc
  - security_review
  - code_review
---

## 上下文引用

**项目文档:**
- 项目概览: `docs/project/overview.md`
- 技术栈: `docs/project/tech-stack.md`
- 架构说明: `docs/project/architecture.md`
- 模块地图: `docs/project/module-map.md`
- API 总览: `docs/project/api-overview.md`

**关联模块 / 适配器:**
- `src/hot-update/*`
- `adapter/cocos/hot-update/*`
- `adapter/cocos/README.md`
- `adapter/cocos/index.ts`
- `src/entries/fl-framework.cocos.ts`
- `src/modules/hot-update/SKILL.md`
- `src/modules/diagnostics/SKILL.md`

## 任务清单

- [x] 1. 明确需求边界: 资源对比、增量更新、回滚、预更新、进度条、断点续传。
- [x] 2. 完成设计文档 `design.md`。
- [x] 3. 完成公共 API 草案 `api-change.md`。
- [x] 4. 完成架构决策记录 `adr.md`。
- [x] 5. 完成安全与发布约束审查 `security-review.md`。
- [x] 6. 完成后续实现路线 `plan.md`。
- [x] 7. 实现框架协议层与 `adapter/cocos/hot-update`。
- [x] 8. 导出 Cocos profile API。
- [x] 9. 接入 Runtime Profiler 诊断事件。
- [x] 10. 补充示例和文档: Cocos README、接入指南、checklist、API docs。
- [x] 11. 补充单元/回归验证: 预下载、激活、健康确认、回滚、稳定候选槽 ID、Cocos boot 自动回滚。
- [x] 12. 完成代码评审并更新 `review.md`。
- [x] 13. 更新涉及模块的 `SKILL.md`。
- [x] 14. 重新生成 `SKILL.index.json`。
- [x] 15. 执行验证并更新 `verification.md`。
- [x] 16. 补充服务端发布门控 / 激活策略: `preload`、`activate`、`force_activate`、`rollback`、`rollback_to_embedded`。
- [x] 17. 接入 Cocos start template 示例: bootstrap config、native executor、mock executor、README、接入指南、checklist。
- [x] 18. 跑脚本 CLI 构建与示例本地测试:
  - `npm run build-script:cocos`
  - `node examples/cocos/cocos-start-template/scripts/sync-framework.js`
  - `npm run check:cocos-template`
  - `npm run check:cocos-native-hot-update -- --suite full --timeout-ms 300000`
- [x] 19. 补齐框架侧热更新文档:
  - `docs/hot-update-framework-design.zh-CN.md`
  - `docs/hot-update-integration-guide.zh-CN.md`
  - `docs/hot-update-commercial-readiness.zh-CN.md`
- [x] 20. 在框架总览和 API 文档中增加热更新文档入口。
- [x] 21. 按主流网络游戏热更新模块标准复核当前实现，并将 P0/P1/P2 优化清单写入文档。
- [x] 22. 根据商业化能力差距判断当前功能已可冻结验收，后续产品级 hardening 作为独立 change 处理。
- [x] 23. 用户验收当前热更能力，确认本 change 可归档保留。
