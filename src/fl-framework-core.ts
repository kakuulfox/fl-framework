/*
 * @Author: Feeling
 * @Date: 2026-03-27
 * @LastEditTime: 2026-03-27
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\fl-framework-core.ts
 * @Description: 框架核心公开导出，不包含引擎适配器。
 */

export * from "./base/index";
export * from "./util/queue";
export * from "./util/stack";
export * from "./util/linked-list";
export * from "./util/uuid-generator";

export * as fsm from "./fsm/index";
export * as event from "./event/index";
export * as asset from "./asset/index";
export * as objectPool from "./object-pool/index";
export * as ui from "./ui/index";
export * as Entity from "./entity/index";
export * as procedure from "./procedure/index";
export * as http from "./http/index";
export * as net from "./network/index";
export * as localization from "./localization/index";
export * as diagnostics from "./diagnostics/index";
export * as storage from "./storage/index";
export * as redDot from "./red-dot/index";
export * as guide from "./guide/index";
export * as hotUpdate from "./hot-update/index";

export * as helper from "./helper/index";

export * as mvvm from "./mvvm/index";
export * as task from "./task/index";
export * as taskInfra from "./task/task-infra";

export { FsmModule } from "./fsm/fsm-module";
export { ProcedureModule } from "./procedure/procedure-module";
export { RuntimeDiagnosticsModule } from "./diagnostics/runtime-diagnostics-module";
export { RuntimeProfilerModule } from "./diagnostics/runtime-profiler-module";
export { StorageModule } from "./storage/storage-module";
export { RedDotModule } from "./red-dot/red-dot-module";
export { GuideModule } from "./guide/guide-module";
export { FLHotUpdateService } from "./hot-update/fl-hot-update-service";
export {
    RuntimeProfilerFileDiagnosticBundleSink,
    RuntimeProfilerMemoryDiagnosticBundleSink,
    RuntimeProfilerRemoteQueuedDiagnosticBundleSink,
    createRuntimeProfilerDefaultDiagnosticBundleSinks,
    registerRuntimeProfilerDefaultDiagnosticBundleSinks
} from "./diagnostics/runtime-profiler-default-sinks";
export {
    createRuntimeProfilerInspectorView,
    findRuntimeProfilerInspectorPanel
} from "./diagnostics/runtime-profiler-inspector-view";
export {
    VirtualListController,
    calculateVirtualListRange
} from "./ui/virtual-list";
export {
    UIKind,
    UILayerName,
    UINavigationIntent,
    UIDuplicateOpenPolicy,
    getUILayerGroupName,
    parseUILayerName
} from "./ui/ui-show-config";
export type {
    VirtualListDataSource,
    VirtualListItemKey,
    VirtualListItemView,
    VirtualListRange,
    VirtualListRenderFrame,
    VirtualListViewport
} from "./ui/virtual-list";
