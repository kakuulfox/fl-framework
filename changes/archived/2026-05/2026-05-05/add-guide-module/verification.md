---
feature: add-guide-module
created: 2026-05-05
status: pending
optional_steps:
  - design_doc
  - api_change_doc
  - adr
  - code_review
passed_optional_steps:
  - design_doc
  - api_change_doc
  - adr
  - code_review
---

## 自动验证

- [x] TypeScript 编译：`npx tsc --noEmit`
- [x] JSDoc 检查：`npm run check:jsdoc`
- [x] 回归测试：`npm run test:regression`
- [x] API 文档生成：`npm run docs:api`
- [x] Release profile 构建：`npm run build-script:release`
- [x] OSpec 验证：`ospec verify changes/active/add-guide-module`
- [x] 索引已重新生成

## 需求验收

- [x] 强类型 `GuideKey` 和声明式引导树可用。
- [x] 重复 key/tree 注册被拒绝。
- [x] flow 可以顺序执行 action、推进 step 并完成。
- [x] `notifyEvent()` 可以推进等待业务事件的引导。
- [x] 锁在完成、跳过、失败和 destroy 时都释放。
- [x] progress adapter 可以跳过已完成 flow。
- [x] 框架公开导出已对齐。

## 结果

- [x] 可以归档。
