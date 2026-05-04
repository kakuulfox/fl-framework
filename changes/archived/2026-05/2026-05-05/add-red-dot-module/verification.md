---
feature: add-red-dot-module
created: 2026-05-05
status: verifying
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
- [x] OSpec 验证：`ospec verify changes/active/add-red-dot-module`
- [x] 索引已重新生成

## 需求验收

- [x] 强类型 `RedDotKey` 和声明式红点树可用。
- [x] 重复 key/tree 注册被拒绝。
- [x] dirty 队列只刷新受影响节点，并向父链传播变化。
- [x] 数据标签、登录、定时、直接写入和首次查看触发可用。
- [x] 订阅只在状态变化时通知。

## 结果

- [x] 可以归档。
