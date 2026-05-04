---
name: improve-storage-scope-api
status: archived
created: 2026-05-04T00:00:00.000Z
affects:
  - src/storage
  - tests/regression
  - docs/api/module-storage.md
flags: []
---

## 背景

`storage` 模块已经支持 `StorageScopeContext` 来表达全局、账号、角色、会话和自定义层级，但项目侧反馈：简单读写时每次都传对象偏重，尤其全局级或已设置默认账号上下文后，直接传 `StorageScopeType` 更符合使用直觉。

同时，账号级、角色级等层级仍需要携带 `accountId`、`roleId`、`sessionId` 等身份信息。完全删除 context 会让网游账号/角色隔离能力退化，因此需要在保留完整上下文模型的基础上提供更轻的调用入口。

## 目标

- 允许 `StorageModule` 的读写、删除、清理和 key 解析接口直接接收 `StorageScopeType` 或自定义 scope 字符串。
- 提供 `StorageScopes` 便捷工厂，减少账号、角色、会话上下文的手写对象样板。
- 保持现有 `StorageScopeContext` API 兼容，继续支持 namespace、segments 和自定义层级。
- 用回归测试覆盖直传 enum 与便捷工厂的 key 隔离行为。

## 范围

**涉及：**
- `src/storage/storage-scope.ts`
- `src/storage/storage-module.ts`
- `tests/regression/index.ts`
- `docs/api/module-storage.md`
- `src/modules/storage/SKILL.md`

**不涉及：**
- 变更存储 key 的既有层级格式。
- 替换 Cocos/Godot/Unity 后端实现。
- 引入异步或加密存储能力。

## 验收标准

- [ ] `setString/getString/setJson/getJson/removeItem/clearScope/resolveKey` 支持 `StorageScopeType` 直传。
- [ ] `StorageScopes.account/role/character/session/custom/named` 可构造常用上下文。
- [ ] 既有 `StorageScopeContext` 调用方式不破坏。
- [ ] TypeScript 编译和回归测试通过。
