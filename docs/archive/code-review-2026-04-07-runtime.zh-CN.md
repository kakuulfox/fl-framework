# FL-Framework 运行时代码审阅报告

> 审阅日期：2026-04-07
> 最近更新：2026-04-07
> 审阅范围：
> - `src/ui/ui-module.ts`
> - `src/entity/entity-module.ts`
> - `src/mvvm/mvvm.ts`
> - `src/network/impl/network-module.ts`
> - `src/network/impl/net-channel-base.ts`
> - `src/network/impl/websocket/websocket-channel.ts`

## 审阅结论

本轮最初发现的 2 个运行时失败路径问题已经完成修复，并补入回归测试。

当前结论是：
- 未发现新的 P0 阻塞问题
- 本轮识别出的 2 个 P1 问题已修复
- 网络层仍有 1 条需要通过协议文档与测试持续约束的残余风险
- MVVM DevTools 仍有 1 条非阻塞可优化项

## 已修复问题

### [Fixed-P1-1] UI 打开失败时 `OpenUICtrlInfo` 泄漏

- 原位置：
  - `src/ui/ui-module.ts:647`
  - `src/ui/ui-module.ts:676`
- 原问题：
  - `loadAssetSuccessCallback()` 在调用 `internalOpenUICtrl(...)` 之后才释放 `OpenUICtrlInfo`
  - 当 `createUICtrl / onInit / onShow` 抛错时，这份加载上下文不会释放
- 修复方式：
  - 改为 `try/finally`，保证 `OpenUICtrlInfo` 总会释放
- 当前状态：已修复
- 对应验证：
  - `tests/regression/index.ts` 中 `ui open failure rolls back pooled instance`
  - 已补充 `ReferencePool` 计数断言，确认 `OpenUICtrlInfo` 不残留

### [Fixed-P1-2] 实体显示失败时 `ShowEntityInfo` 泄漏

- 原位置：
  - `src/entity/entity-module.ts:630`
  - `src/entity/entity-module.ts:659`
- 原问题：
  - `loadAssetSuccessCallback()` 在调用 `internalShowEntity(...)` 之后才释放 `ShowEntityInfo`
  - 当 `createEntity / onInit / onShow` 抛错时，这份显示上下文不会释放
- 修复方式：
  - 改为 `try/finally`，保证 `ShowEntityInfo` 总会释放
- 当前状态：已修复
- 对应验证：
  - `tests/regression/index.ts` 中 `entity show failure rolls back pooled instance`
  - 已补充 `ReferencePool` 计数断言，确认 `ShowEntityInfo` 不残留

## 已确认不是问题的点

### `unspawn + releaseObject` 不是双重释放

- 位置：
  - `src/ui/ui-module.ts:824`
  - `src/entity/entity-group.ts:221`
  - `src/object-pool/object-pool.ts:210`
  - `src/object-pool/object-pool.ts:267`
- 结论：
  - `unspawn()` 负责把对象从使用中切回池内空闲态
  - `releaseObject()` 负责把已空闲对象真正从池中移除
  - 因此这不是双重释放，而是合法释放序列

### UI / Entity 回收队列只做 `unspawn` 是复用策略

- 位置：
  - `src/ui/ui-module.ts:833`
  - `src/entity/entity-module.ts:714`
- 结论：
  - 当前语义是“回收到实例池等待复用”
  - 不属于立即释放缺陷

## 残余风险与后续建议

### [R1] 带 sequence 但无等待项的响应会被静默丢弃

- 位置：
  - `src/network/impl/net-channel-base.ts:627`
  - `src/network/impl/net-channel-base.ts:754`
- 说明：
  - 当前实现认为：如果消息带 `sequence`，且消息类型为 `Response` 或兼容 `Unknown`，但本地不存在待完成请求，则按“过期 RPC 响应”直接丢弃
  - 这不是当前实现 bug，而是协议兼容策略
  - 风险点在于：如果服务端错误地给推送消息附带了这类字段，消息会被静默吞掉，不会落到业务 handler
- 当前处置：
  - 已在网络 RPC spec 中补充协议约束：`Push` 必须使用 `Push` 类型，且 `sequence / rpcCallId = 0`
  - 已补充回归测试，锁定“过期 RPC 响应不会下沉到业务 handler”的行为
- 建议：
  - 后续项目接入时继续沿用这条协议约束，不要让服务端发送带歧义的 push 消息

### [R2] MVVM DevTools 当前只暴露单实例全局入口

- 位置：
  - `src/mvvm/mvvm.ts:817`
- 说明：
  - `integrateDevTools()` 直接覆盖 `window.__MVVM_DEBUG__`
  - 多个 MVVM 实例同时启用时，后注册实例会覆盖前一个实例
- 建议：
  - 后续可演进为实例表或命名空间映射
  - 当前不是阻塞问题

## 验证记录

- 已执行：
  - `npx gulp regressionTest`
- 结果：
  - 全量回归通过
- 本轮新增验证点：
  - UI 打开失败时 `OpenUICtrlInfo` 释放
  - 实体显示失败时 `ShowEntityInfo` 释放
  - 过期 RPC 响应不会误下沉到业务 handler
