# FL-Framework Entry / Bootstrap 审阅报告

> 审阅日期：2026-04-07
> 最近更新：2026-04-07
> 审阅范围：
> - `src/base/fl-framework-launch.ts`
> - `src/fl-framework.ts`
> - `src/fl-framework-core.ts`
> - `src/entries/fl-framework.cocos.ts`
> - `src/entries/fl-framework.unity.ts`
> - `src/entries/fl-framework.godot.ts`
> - `adapter/cocos/bootstrap/cocos-framework-bootstrap.ts`
> - `adapter/unity/bootstrap/unity-framework-bootstrap.ts`
> - `adapter/godot/bootstrap/godot-framework-bootstrap.ts`
> - `adapter/cocos/index.ts`
> - `adapter/unity/index.ts`
> - `adapter/godot/index.ts`
> - `docs/design/default-entry-governance.zh-CN.md`

## 审阅结论

本轮未发现新的 P0 阻塞问题。

本轮确认并修复了 2 个 P1 级问题：
- `FLFrameworkLaunch.createModule()` 初始化失败后会残留半初始化模块。
- `bootstrapCocosFramework()` 在无效 UI 分组命名场景下会留下脏启动状态。

当前状态：
- 默认入口策略与治理文档一致。
- `src/fl-framework.ts` 继续导出 Cocos entry，属于已接受的兼容策略，不是新增问题。
- `unity/godot` 适配层与 `cocos` 在 bootstrap 能力面上仍不对齐，但当前属于设计现状，不是运行时 bug。

## 已修复问题

### [Fixed-P1-1] 模块初始化失败会污染 `FLFrameworkLaunch` 内部模块表

- 位置：
  - `src/base/fl-framework-launch.ts:77`
  - `src/base/fl-framework-launch.ts:92`
- 原问题：
  - `createModule()` 先把模块插入 `_frameworkModuleList`，再调用 `module.init()`。
  - 一旦 `init()` 抛错，`getModule()` 后续会拿到这个半初始化实例，导致运行时进入不可预期状态。
- 修复方式：
  - 初始化失败时从模块表移除该模块。
  - 追加一次 `destroy()` 回滚，保证模块自身有机会清理半初始化资源。
  - 回滚阶段使用 `FLErrorCollector`，优先保留首个初始化错误。
- 当前状态：已修复。
- 对应验证：
  - `tests/regression/index.ts:3768`
  - 用例名：`framework launch create module rolls back on init failure`

### [Fixed-P1-2] Cocos bootstrap 对重复 UI 分组名缺少前置校验，失败后会留下脏状态

- 位置：
  - `adapter/cocos/bootstrap/cocos-framework-bootstrap.ts:94`
  - `adapter/cocos/bootstrap/cocos-framework-bootstrap.ts:106`
  - `adapter/cocos/bootstrap/cocos-framework-bootstrap.ts:150`
- 原问题：
  - 旧实现会先绑定 `assetHelper` 并设置 `CocosAssetScopeComponent.defaultAssetHelper`。
  - 如果 `uiGroupName` 与 `popupGroupName` 相同，第二个 `addUIGroup()` 失败时，资源模块与默认 helper 已经被污染。
  - 此时虽然 bootstrap 抛错，但运行时已经不再是“未启动”状态。
- 修复方式：
  - 增加 `uiGroupName` 与 `popupGroupName` 的前置校验。
  - 把 `CocosAssetScopeComponent.setDefaultAssetHelper(assetHelper)` 延后到全部模块装配成功之后执行。
  - 使用 `assetModule.hasLoadAssetAgentHelper()` 代替私有字段探测，消除对内部实现的脆弱依赖。
- 当前状态：已修复。
- 对应验证：
  - `tests/regression/index.ts:6343`
  - 用例名：`bootstrap cocos framework rejects duplicate ui group names without dirty state`

## 已确认不是问题的点

### 默认入口继续导出 Cocos profile 不是架构回退

- 位置：
  - `src/fl-framework.ts:9`
  - `docs/design/default-entry-governance.zh-CN.md`
- 结论：
  - 这是兼容已有项目的发布策略，不等于框架重新与 Cocos 深绑定。
  - 真正的跨引擎收敛点仍然是 `fl-framework-core + profile entry + adapter facade` 这套结构。

### 适配器内部使用相对路径导入不是对外契约问题

- 位置：
  - `adapter/cocos/*`
  - `adapter/unity/*`
  - `adapter/godot/*`
- 结论：
  - 对外项目侧仍然通过 `import { xxx } from "fl-framework"` 使用。
  - 适配器内部相对路径属于实现细节，不影响发布后的单入口消费方式。

## 残余风险与后续建议

### [R1] Unity / Godot 的 bootstrap 仍然只是“桥接绑定”，不是完整启动器

- 位置：
  - `adapter/unity/bootstrap/unity-framework-bootstrap.ts:43`
  - `adapter/godot/bootstrap/godot-framework-bootstrap.ts:43`
  - `adapter/cocos/bootstrap/cocos-framework-bootstrap.ts:88`
- 说明：
  - `cocos` 提供完整 bootstrap，负责模块装配、分组创建、网络通道创建与默认 asset scope helper 注册。
  - `unity/godot` 当前只负责 helper 绑定，UI group / entity group / network channel 仍要项目侧分别创建。
  - 这不是 bug，但能力面对项目组来说不够对齐。
- 建议：
  - 后续收敛时要么给 `unity/godot` 增补完整 bootstrap，上层做到“同名能力”；
  - 要么在文档中明确三者差异，避免项目组误以为三个 adapter 启动体验完全一致。

### [R2] Adapter index 的 facade 风格仍不完全统一

- 位置：
  - `adapter/cocos/index.ts:16`
  - `adapter/unity/index.ts:16`
  - `adapter/godot/index.ts:18`
- 说明：
  - `cocosAdapter` 采用显式列举；`unityAdapter/godotAdapter` 采用模块展开。
  - 当前不构成运行时问题，但会提升后续治理和 diff 审阅成本。
- 建议：
  - 后续在“对外导出面治理”阶段统一 adapter facade 风格。

## 本轮修改摘要

- 修复 `FLFrameworkLaunch.createModule()` 初始化失败回滚。
- 修复 Cocos bootstrap 在重复 UI 分组命名场景下的脏状态问题。
- 补齐 `Unity / Godot bootstrap` 的中文 JSDoc，明确其职责边界是“桥接绑定”，不是完整启动器。

## 验证记录

- 已执行：
  - `npx gulp regressionTest`
- 结果：
  - 全量回归通过。
- 本轮新增验证点：
  - `framework launch create module rolls back on init failure`
  - `bootstrap cocos framework rejects duplicate ui group names without dirty state`
