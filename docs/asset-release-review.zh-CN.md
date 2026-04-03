# 资源释放机制代码审查报告

> 关联 Spec：`docs/asset-release-spec.zh-CN.md`
> 关联 Plan：`docs/asset-release-implementation-plan.zh-CN.md`
> 审查日期：2026-03-31
> 审查范围：
> - `src/asset/fl-asset-module.ts`
> - `src/asset/i-fl-asset-module.ts`
> - `src/asset/runtime/fl-asset-record.ts`
> - `src/asset/runtime/fl-bundle-record.ts`
> - `src/asset/interface/i-asset-record-info.ts`
> - `src/asset/interface/i-bundle-record-info.ts`
> - `adapter/cocos/asset/cocos-asset-helper.ts`
> - `adapter/cocos/asset/cocos-asset-release-backend.ts`
> - `adapter/unity/asset/unity-asset-release-backend.ts`
> - `adapter/godot/asset/godot-asset-release-backend.ts`
> - `tests/regression/index.ts`

## 审查总结

本轮按 `spec -> plan -> task 实施结果` 对资源释放机制进行了完整复核。结论是：当前计划范围内未发现新的 `P0 / P1` 阻塞问题，`Task 1 - Task 8` 与后续 `TODO-BP1 - TODO-BP5` 已形成闭环，代码、回归测试、构建链路与文档状态已经能支撑本计划判定为完成。

本次复核额外确认了以下补充点已经落地：
- bundle policy 已经成为 core 公开能力，而不再停留在内部约定层
- `dumpBundleGraph()` / `getBundleRecordInfo()` 已补齐 `policy / isUnloadable / activeAssetKeys / retainedAssetKeys`
- 诊断快照 `dumpDiagnosticsSnapshot()` 已可输出聚合视图
- Unity / Godot release backend 已具备标准注入点与回归保护
- 运行时资产替换后的陈旧对象引用问题已修复并有回归覆盖

## P0 - 必须修复

本轮未发现阻塞本计划收口的 `P0` 问题。

## P1 - 建议修复

本轮未发现阻塞本计划验收的 `P1` 问题。

## P2 - 可选优化

本轮未发现需要立即纳入本计划的 `P2` 代码整改项。

## 观察项

以下内容建议继续推进，但它们属于后续工程化验证，而不是本计划未完成项：
- `Unity / Godot` 适配层仍需在真实项目中验证资源加载、引用保持、释放节奏与项目接入约束
- 诊断接口已经够用，但项目侧如果需要更直观的资源面板，后续可继续上收为更完整的可视化诊断层
- 框架级 `bug / leak review` 应持续进行，但不再作为本计划完成判定的阻塞条件

## 验收标准覆盖检查

| AC 编号 | 描述 | 状态 |
|---------|------|------|
| AC-1 | acquire/release 基础引用计数正确 | 通过 |
| AC-2 | 多个 scope 持有同一资源不会误释放 | 通过 |
| AC-3 | UI close 不误释放 pooled prefab | 通过 |
| AC-4 | 对象池淘汰实例后 prefab 正确释放 | 通过 |
| AC-5 | Entity hide / destroy 释放路径正确 | 通过 |
| AC-6 | 动态换图替换旧资源后旧资源可释放 | 通过 |
| AC-7 | remote `ImageAsset -> SpriteFrame` 派生资源可正确释放 | 通过 |
| AC-8 | bundle 仅在满足卸载条件时释放 | 通过 |
| AC-9 | `Persistent / IdleUnload / ManualOnly` 策略语义完整且自动/手动释放边界正确 | 通过 |
| AC-10 | 调试信息可展示 owner 链、bundle 视图与聚合诊断快照 | 通过 |

## TODO 完成度检查

| TODO | 描述 | 状态 |
|------|------|------|
| Task 1 | `AssetRecord / AssetScope / AssetLease / BundleRecord` 核心类型 | 完成 |
| Task 2 | `FLAssetModule` ownership 与 backend 接口 | 完成 |
| Task 3 | Cocos release backend | 完成 |
| Task 4 | UI `session scope / instance scope` | 完成 |
| Task 5 | Entity `session scope / instance scope` | 完成 |
| Task 6 | 对象池淘汰接入 `instance scope dispose` | 完成 |
| Task 7 | 动态资源与 remote 派生资源管理 | 完成 |
| Task 8 | bundle idle unload / 调试接口 / 文档 / 回归收尾 | 完成 |
| TODO-BP1 | bundle policy 枚举与公开导出 | 完成 |
| TODO-BP2 | `BundleRecord / IBundleRecordInfo` 策略与调试字段扩展 | 完成 |
| TODO-BP3 | `IFLAssetModule` bundle policy 公开 API | 完成 |
| TODO-BP4 | `FLAssetModule` bundle policy 运行时逻辑 | 完成 |
| TODO-BP5 | bundle policy 回归测试与文档补齐 | 完成 |
| Bundle Debug | `activeAssetKeys / retainedAssetKeys` 调试视图补充 | 完成 |
| Diagnostics Snapshot | 聚合诊断快照导出与适配层透传 | 完成 |
| Cross-Engine Backend | Unity / Godot release backend 注入点与回归保护 | 完成 |
| Stale Object Fix | 运行时资产替换后的陈旧对象引用修复 | 完成 |

## 结论

按当前 `spec` 与 `plan` 的任务边界判断，这一轮资源释放机制实现已经完成，可以结束本计划。后续如果继续推进真实项目验证、跨引擎收口或资源面板增强，建议单独立新 spec / plan 继续演进。
