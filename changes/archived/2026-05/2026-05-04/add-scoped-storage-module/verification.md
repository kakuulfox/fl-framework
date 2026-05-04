---
feature: add-scoped-storage-module
created: 2026-05-04
status: passed
optional_steps: []
passed_optional_steps: []
---

## 自动验证

- [x] `npx tsc --noEmit`
- [x] `npm run test:regression`
- [x] `npm run build-script:release`
- [x] `node build-index-auto.cjs`

## 项目联动检查

- [x] `src/fl-framework-core.ts` 已导出 `storage` 命名空间和 `StorageModule`。
- [x] `adapter/cocos` 已提供 `CocosLocalStorageBackend` 并在 bootstrap 默认接入 `sys.localStorage`。
- [x] `adapter/godot` 已提供 `GodotStorageBackend` hook 后端和 bootstrap 注入点。
- [x] `adapter/unity` 已提供 `UnityStorageBackend` hook 后端和 bootstrap 注入点。
- [x] `src/modules/storage/SKILL.md` 已新增。
- [x] `docs/project/module-map.md` 与 `docs/project/api-overview.md` 已补充 storage 模块。
- [x] `docs/api/module-storage.md` 已新增，TypeDoc HTML 产物已由 release build 生成。
- [x] `SKILL.index.json` 已重建。

## 需求验收

- [x] 框架可按 global/account/character/session/custom scope 存取数据。
- [x] Cocos backend 可代理 `sys.localStorage`。
- [x] Browser backend 可代理 `localStorage` 或回退到内存。
- [x] Godot/Unity backend 可通过 hooks 接入项目侧持久化能力。
- [x] 回归测试覆盖 scope 隔离、JSON、清理、非法 key 和 adapter backend。

## 结果

- [x] 可以进入归档检查。
