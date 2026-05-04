---
feature: improve-storage-scope-api
created: 2026-05-04
status: verifying
optional_steps: []
passed_optional_steps: []
---

## 自动验证

- [x] TypeScript 编译：`npx tsc --noEmit`
- [x] 回归测试：`npm run test:regression`
- [x] API 文档生成：`npm run docs:api`
- [x] Release profile 构建：`npm run build-script:release`
- [x] Release profile 包检查：`npm run check:release-profiles`
- [x] Godot 模板集成检查：`npm run check:godot-template`
- [x] OSpec 验证：`ospec verify changes/active/improve-storage-scope-api`
- [x] OSpec 归档：`ospec finalize changes/active/improve-storage-scope-api`
- [x] 索引已重新生成：`ospec index build .`

## 需求验收

- [x] `StorageModule` 读写、删除、清理和 key 解析接口接受 `StorageScopeType` / 字符串 scope。
- [x] `StorageScopes` 提供全局、账号、角色、会话和自定义层级便捷工厂。
- [x] 保留 `StorageScopeContext` 完整表达能力。
- [x] 新增回归测试覆盖 enum 直传和工厂构造上下文。

## 结果

- [x] 可以归档。
