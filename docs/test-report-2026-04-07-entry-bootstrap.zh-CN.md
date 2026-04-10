# FL-Framework Entry / Bootstrap 测试报告

> 测试日期：2026-04-07
> 测试范围：entry / bootstrap / launch failure rollback

## 测试目标

验证本轮修复后的两个核心问题已经被回归用例锁定：
- `FLFrameworkLaunch` 在模块初始化失败时不会残留半初始化模块。
- `bootstrapCocosFramework` 在无效 UI 分组命名下不会污染运行时状态。

## 执行命令

```bash
npx gulp regressionTest
```

## 执行结果

- 结果：通过
- 退出码：`0`
- 总体结论：全量回归通过，本轮新增用例通过，未引入已知回归。

## 本轮新增验证点

### 1. framework launch create module rolls back on init failure

- 代码位置：`tests/regression/index.ts:3768`
- 验证内容：
  - `FLFrameworkLaunch.getModule()` 遇到 `init()` 抛错时会抛出原始异常。
  - 失败模块不会残留在内部模块表中。
  - 二次调用会重新构造模块，而不是复用脏实例。
  - 失败回滚过程中会执行一次 `destroy()`。
- 结果：通过

### 2. bootstrap cocos framework rejects duplicate ui group names without dirty state

- 代码位置：`tests/regression/index.ts:6343`
- 验证内容：
  - `uiGroupName === popupGroupName` 时，bootstrap 直接拒绝。
  - `FLAssetModule` 不会残留 `assetHelper`。
  - `UIModule / EntityModule / NetworkModule` 不会留下已注册状态。
  - `CocosAssetScopeComponent.defaultAssetHelper` 保持为 `null`。
- 结果：通过

## 相关存量回归点

本轮同时确认以下相关存量用例仍然通过：
- `framework launch update continues after module failure`
- `framework launch shutdown continues after module failure`
- `bootstrap cocos framework rejects duplicate bootstrap without shutdown`
- `bind godot framework adapters wires framework modules`
- `bind unity framework adapters installs asset release backend`

## 风险说明

- 当前测试已覆盖本轮修复的失败路径与兼容路径。
- `unity/godot` 仍缺少与 `cocos` 等价的完整 bootstrap 行为验证，这属于后续能力收敛项，不属于本轮回归失败。

## 测试结论

本轮 entry / bootstrap / launch 回归闭环完成，可以作为后续继续推进 adapter bootstrap 收敛的稳定基线。
