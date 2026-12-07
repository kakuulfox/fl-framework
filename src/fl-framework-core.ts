/*
 * @Author: Feeling
 * @Date: 2026-03-27
 * @LastEditTime: 2026-11-24
 * @LastEditors: Antigravity
 * @FilePath: \fl-framework\src\fl-framework-core.ts
 * @Description: 框架精简核心公开导出（不包含引擎适配器，也不捆绑 mvvm / protobuf / profiler / hot-update 重型扩展）。
 */

export * from "./base/index";
export * from "./util/queue";
export * from "./util/stack";
export * from "./util/linked-list";
export * from "./util/uuid-generator";
export * from "./util/utf8-codec";
export * from "./util/disposable-group";

export * as fsm from "./fsm/index";
export * as event from "./event/index";
export * as asset from "./asset/index";
export * as objectPool from "./object-pool/index";
export * as ui from "./ui/index";
export * as entity from "./entity/index";
export * as Entity from "./entity/index";
export * as procedure from "./procedure/index";
export * as http from "./http/index";
export * as net from "./network/index";
export * as localization from "./localization/index";
export * as diagnostics from "./diagnostics/index";
export * as storage from "./storage/index";
export * as redDot from "./red-dot/index";
export * as guide from "./guide/index";
export * as timer from "./timer/index";
export * as audio from "./audio/index";

export * as helper from "./helper/index";

export * as task from "./task/index";
export * as taskInfra from "./task/task-infra";

export { FsmModule } from "./fsm/fsm-module";
export { ProcedureModule } from "./procedure/procedure-module";
export { RuntimeDiagnosticsModule } from "./diagnostics/runtime-diagnostics-module";
export { StorageModule } from "./storage/storage-module";
export { RedDotModule } from "./red-dot/red-dot-module";
export { GuideModule } from "./guide/guide-module";
export { TimerModule } from "./timer/timer-module";
export { GameClock } from "./timer/game-clock";
export { AudioModule } from "./audio/audio-module";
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
    VirtualListScrollTargetOptions,
    VirtualListViewport
} from "./ui/virtual-list";
