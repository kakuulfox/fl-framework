# FL-Framework 生命周期与模块收口审阅报告

> 审阅日期：2026-04-07
> 最近更新：2026-04-07
> 审阅范围：
> - `src/asset/fl-asset-module.ts`
> - `src/procedure/procedure-module.ts`
> - `src/fsm/fsm-module.ts`
> - `src/task/task-module.ts`

## 审阅总结

本轮识别出的生命周期问题已经全部完成收口，并补入回归测试。

当前结论是：
- 未发现新的 P0 阻塞问题
- `asset.destroy()` 的异常收口问题已修复
- `procedure.initialize()` 的旧 FSM 替换失败路径问题已修复
- `TaskManager.init()` 的静默清空风险已修复

## 已修复问题

### [Fixed-P1-1] `FLAssetModule.destroy()` 异常时会停在半销毁状态

- 原位置：
  - `src/asset/fl-asset-module.ts:84`
  - `src/asset/fl-asset-module.ts:98`
  - `src/asset/fl-asset-module.ts:947`
- 原问题：
  - `destroy()` 直接串行执行 `scope.dispose()`、destroy flush、runtime binding 清理和 release callback
  - 任何一步抛错都会导致后续 map 清理、helper 解绑和 backend 重置被跳过
- 修复方式：
  - 引入 `FLErrorCollector`
  - 改成“继续清理 + finally 收口 + 最后抛首个错误”模式
- 当前状态：已修复
- 对应验证：
  - `tests/regression/index.ts` 中 `asset module destroy failure still clears internal state`
  - 已验证 release callback 抛错时，模块内部状态仍会被清空

### [Fixed-P1-2] `ProcedureModule.initialize()` 在替换旧 FSM 时可能留下悬空旧引用

- 原位置：
  - `src/procedure/procedure-module.ts:94`
  - `src/procedure/procedure-module.ts:99`
  - `src/fsm/fsm-module.ts:185`
  - `src/fsm/fsm-module.ts:192`
- 原问题：
  - `destroyFsm(oldFsm)` 抛错时，旧 FSM 可能已经从 `FsmModule` 注册表中移除
  - 但 `ProcedureModule` 仍可能继续持有旧 `_procedureFsm`
  - 造成 `ProcedureModule` 与 `FsmModule` 状态脱节
- 修复方式：
  - 在替换旧 FSM 时显式区分两种失败情况：
    - 旧 FSM 仍注册：保留旧引用
    - 旧 FSM 已移除：清空 `ProcedureModule` 内部引用
- 当前状态：已修复
- 对应验证：
  - `tests/regression/index.ts` 中 `procedure reinitialize destroy failure clears removed fsm state`
  - 已验证“旧 FSM 已移除但 destroy 抛错”时，`ProcedureModule` 不会保留悬挂旧引用

### [Fixed-P2-1] `TaskManager.init()` 直接清空任务链表的静默风险

- 原位置：
  - `src/task/task-module.ts:188`
- 原问题：
  - `init()` 之前会直接 `_taskList.clear()`，如果未来发生模块复用或外部重复调用 `init()`，可能把已有任务静默丢掉
- 修复方式：
  - 收紧语义为：`TaskManager.init()` 仅允许在空模块上调用
  - 当任务管理器中仍有任务时，直接抛出框架异常，而不是隐式清空状态
- 当前状态：已修复
- 对应验证：
  - `tests/regression/index.ts` 中 `task manager init requires empty manager`
  - 已验证失败时不会把已有任务清掉

## 已检查但暂未定为问题

- `TaskManager.destroy()` 没有调用 `super.destroy()`，但基类当前为空实现，不构成实际问题。
- `FsmModule.shutdown()` 当前已具备“继续销毁其余 FSM 并在最后抛出首个错误”的容错模式，这条主线成立。
- `ProcedureModule.destroy()` 当前会在销毁失败时仍把 `_procedureFsm / _fsmManager` 置空，这条收口逻辑正确。

## 验证记录

- 已执行：
  - `npx gulp regressionTest`
- 结果：
  - 全量回归通过
- 本轮新增验证点：
  - `asset.destroy()` 在 release callback 抛错时仍清空内部状态
  - `procedure reinitialize` 在旧 FSM 已移除但 destroy 抛错时不会保留悬挂引用
  - `TaskManager.init()` 在非空状态下会拒绝重置并保留已有任务
