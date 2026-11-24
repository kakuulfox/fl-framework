import type { IFLAssetModule } from "../asset/i-fl-asset-module";
import type { IAudioModule } from "../audio/audio-types";
import { FLFrameworkLaunch } from "../base/fl-framework-launch";
import type { FLFrameworkModule } from "../base/framework/fl-framework-module";
import type { IEntityModule } from "../entity/interface/i-entity-module";
import type { INetworkModule } from "../network/interface/i-network-module";
import type { IObjectPoolModule } from "../object-pool/i-object-pool-module";
import type { IProcedureModule } from "../procedure/i-procedure-module";
import type { ITimerModule } from "../timer/timer-types";
import type { IUIModule } from "../ui/i-ui-module";
import { IRuntimeDiagnosticsProvider } from "./i-runtime-diagnostics-provider";
import { RuntimeDiagnosticsCaptureContext, RuntimeDiagnosticsIssue, RuntimeDiagnosticsMetric, RuntimeDiagnosticsSection } from "./runtime-diagnostics-types";

type MissingModuleData = {
    initialized: false;
    moduleName: string;
};

function createMissingModuleSection(context: RuntimeDiagnosticsCaptureContext, id: string, title: string, moduleName: string): RuntimeDiagnosticsSection<MissingModuleData> {
    return {
        capturedAt: context.capturedAt,
        data: {
            initialized: false,
            moduleName
        },
        id,
        metrics: [
            { label: "已初始化", name: "initialized", value: false }
        ],
        title
    };
}

function createSection<TData>(
    context: RuntimeDiagnosticsCaptureContext,
    id: string,
    title: string,
    metrics: RuntimeDiagnosticsMetric[],
    data: TData,
    issues: RuntimeDiagnosticsIssue[] = []
): RuntimeDiagnosticsSection<TData> {
    return {
        capturedAt: context.capturedAt,
        data,
        id,
        issues: issues.length > 0 ? issues : undefined,
        metrics,
        title
    };
}

function createIssue(
    context: RuntimeDiagnosticsCaptureContext,
    id: string,
    source: string,
    severity: RuntimeDiagnosticsIssue["severity"],
    message: string,
    details?: unknown
): RuntimeDiagnosticsIssue {
    return {
        details,
        id,
        message,
        severity,
        source,
        timestamp: context.capturedAt
    };
}

export function createFrameworkDiagnosticsProvider(): IRuntimeDiagnosticsProvider {
    return {
        id: "framework",
        title: "Framework",
        capture(context) {
            const snapshot = FLFrameworkLaunch.dumpModuleDiagnosticsSnapshot();
            return createSection(context, "framework", "Framework", [
                { label: "模块数量", name: "moduleCount", value: snapshot.moduleCount }
            ], snapshot);
        }
    };
}

export function createAssetDiagnosticsProvider(): IRuntimeDiagnosticsProvider {
    return {
        id: "asset",
        title: "Asset",
        capture(context) {
            const assetModule = FLFrameworkLaunch.tryGetModuleByDiagnosticId<FLFrameworkModule & IFLAssetModule>("asset");
            if (!assetModule) {
                return createMissingModuleSection(context, "asset", "Asset", "FLAssetModule");
            }

            const snapshot = assetModule.dumpDiagnosticsSnapshot({
                activeOnly: context.options.activeAssetsOnly,
                includeHistorySummary: true,
                includeReleasedHistory: context.options.includeAssetHistory
            });
            const issues: RuntimeDiagnosticsIssue[] = [];
            if (snapshot.backendRetainedIdleAssetKeys.length > 0) {
                issues.push(createIssue(
                    context,
                    "asset.backend_retained_idle",
                    "Asset",
                    "warning",
                    "Some assets have no logical owners but are still retained by the engine backend.",
                    { assetKeys: snapshot.backendRetainedIdleAssetKeys.slice(0, 16), count: snapshot.backendRetainedIdleAssetKeys.length }
                ));
            }
            if (snapshot.unloadBlockedBundleNames.length > 0) {
                issues.push(createIssue(
                    context,
                    "asset.bundle_unload_blocked",
                    "Asset",
                    "warning",
                    "Some loaded bundles cannot be unloaded because retained asset records still exist.",
                    { bundleNames: snapshot.unloadBlockedBundleNames.slice(0, 16), count: snapshot.unloadBlockedBundleNames.length }
                ));
            }
            return createSection(context, "asset", "Asset", [
                { label: "资源记录", name: "assetCount", value: snapshot.summary.assetCount },
                { label: "当前记录", name: "currentRecordCount", value: snapshot.summary.currentRecordCount },
                { label: "历史记录", name: "historyRecordCount", value: snapshot.summary.historyRecordCount },
                { label: "持有资源", name: "retainedAssetCount", value: snapshot.summary.retainedAssetCount },
                { label: "空闲资源", name: "idleAssetCount", value: snapshot.summary.idleAssetCount },
                { label: "Bundle", name: "bundleCount", value: snapshot.summary.bundleCount },
                { label: "作用域", name: "scopeCount", value: snapshot.summary.scopeCount },
                { label: "卸载阻塞 Bundle", name: "unloadBlockedBundleCount", value: snapshot.unloadBlockedBundleNames.length }
            ], snapshot, issues);
        }
    };
}

export function createUIDiagnosticsProvider(): IRuntimeDiagnosticsProvider {
    return {
        id: "ui",
        title: "UI",
        capture(context) {
            const uiModule = FLFrameworkLaunch.tryGetModuleByDiagnosticId<FLFrameworkModule & IUIModule>("ui");
            if (!uiModule) {
                return createMissingModuleSection(context, "ui", "UI", "UIModule");
            }

            const snapshot = uiModule.dumpDiagnosticsSnapshot();
            const issues: RuntimeDiagnosticsIssue[] = [];
            if (snapshot.releaseOnLoadUICtrlCount > 0) {
                issues.push(createIssue(
                    context,
                    "ui.release_on_load_pending",
                    "UI",
                    "warning",
                    "Some UI controls are queued to close immediately after their async load completes.",
                    { uiIds: snapshot.releaseOnLoadUIIds.slice(0, 16), count: snapshot.releaseOnLoadUICtrlCount }
                ));
            }
            return createSection(context, "ui", "UI", [
                { label: "UI 分组", name: "uiGroupCount", value: snapshot.uiGroupCount },
                { label: "已加载 UI", name: "loadedUICtrlCount", value: snapshot.loadedUICtrlCount },
                { label: "加载中 UI", name: "loadingUICtrlCount", value: snapshot.loadingUICtrlCount },
                { label: "待加载后关闭", name: "releaseOnLoadUICtrlCount", value: snapshot.releaseOnLoadUICtrlCount },
                { label: "Freeze 后端", name: "freezeBackendReady", value: snapshot.freezeBackendReady }
            ], snapshot, issues);
        }
    };
}

export function createEntityDiagnosticsProvider(): IRuntimeDiagnosticsProvider {
    return {
        id: "entity",
        title: "Entity",
        capture(context) {
            const entityModule = FLFrameworkLaunch.tryGetModuleByDiagnosticId<FLFrameworkModule & IEntityModule>("entity");
            if (!entityModule) {
                return createMissingModuleSection(context, "entity", "Entity", "EntityModule");
            }

            const snapshot = entityModule.dumpDiagnosticsSnapshot();
            const issues: RuntimeDiagnosticsIssue[] = [];
            if (snapshot.releaseOnLoadEntityCount > 0) {
                issues.push(createIssue(
                    context,
                    "entity.release_on_load_pending",
                    "Entity",
                    "warning",
                    "Some entities are queued to hide immediately after their async load completes.",
                    { entityIds: snapshot.releaseOnLoadEntityIds.slice(0, 16), count: snapshot.releaseOnLoadEntityCount }
                ));
            }
            const entityIdSet = new Set(snapshot.entities.map((entity) => entity.entityId));
            const orphanEntityIds = snapshot.entities
                .filter((entity) => entity.parentEntityId != null && !entityIdSet.has(entity.parentEntityId))
                .map((entity) => entity.entityId);
            const brokenChildEntityIds = snapshot.entities
                .filter((entity) => entity.childEntityIds.some((childId) => !entityIdSet.has(childId)))
                .map((entity) => entity.entityId);
            if (orphanEntityIds.length > 0) {
                issues.push(createIssue(
                    context,
                    "entity.parent_missing",
                    "Entity",
                    "warning",
                    "Some entities reference a parent entity that is not loaded.",
                    { entityIds: orphanEntityIds.slice(0, 16), count: orphanEntityIds.length }
                ));
            }
            if (brokenChildEntityIds.length > 0) {
                issues.push(createIssue(
                    context,
                    "entity.child_missing",
                    "Entity",
                    "warning",
                    "Some entities reference child entities that are not loaded.",
                    { entityIds: brokenChildEntityIds.slice(0, 16), count: brokenChildEntityIds.length }
                ));
            }
            return createSection(context, "entity", "Entity", [
                { label: "实体分组", name: "entityGroupCount", value: snapshot.entityGroupCount },
                { label: "已加载实体", name: "entityCount", value: snapshot.entityCount },
                { label: "加载中实体", name: "loadingEntityCount", value: snapshot.loadingEntityCount },
                { label: "待加载后隐藏", name: "releaseOnLoadEntityCount", value: snapshot.releaseOnLoadEntityCount }
            ], snapshot, issues);
        }
    };
}

export function createProcedureDiagnosticsProvider(): IRuntimeDiagnosticsProvider {
    return {
        id: "procedure",
        title: "Procedure",
        capture(context) {
            const procedureModule = FLFrameworkLaunch.tryGetModuleByDiagnosticId<FLFrameworkModule & IProcedureModule>("procedure");
            if (!procedureModule) {
                return createMissingModuleSection(context, "procedure", "Procedure", "ProcedureModule");
            }

            const snapshot = procedureModule.dumpDiagnosticsSnapshot();
            const issues: RuntimeDiagnosticsIssue[] = [];
            if (!snapshot.initialized) {
                issues.push(createIssue(
                    context,
                    "procedure.not_initialized",
                    "Procedure",
                    "warning",
                    "ProcedureModule is created but has not been initialized with any procedure states."
                ));
            } else if (!snapshot.running) {
                issues.push(createIssue(
                    context,
                    "procedure.not_running",
                    "Procedure",
                    "warning",
                    "ProcedureModule is initialized but the procedure FSM is not running."
                ));
            } else if (!snapshot.currentProcedureName) {
                issues.push(createIssue(
                    context,
                    "procedure.current_missing",
                    "Procedure",
                    "error",
                    "ProcedureModule is running but no current procedure is reported."
                ));
            }
            return createSection(context, "procedure", "Procedure", [
                { label: "已初始化", name: "initialized", value: snapshot.initialized },
                { label: "运行中", name: "running", value: snapshot.running },
                { label: "流程数量", name: "procedureCount", value: snapshot.procedureCount },
                { label: "当前流程", name: "currentProcedureName", value: snapshot.currentProcedureName ?? "-" },
                { label: "停留时间", name: "currentProcedureStayTime", unit: "s", value: Number(snapshot.currentProcedureStayTime.toFixed(2)) }
            ], snapshot, issues);
        }
    };
}

export function createNetworkDiagnosticsProvider(): IRuntimeDiagnosticsProvider {
    return {
        id: "network",
        title: "Network",
        capture(context) {
            const networkModule = FLFrameworkLaunch.tryGetModuleByDiagnosticId<FLFrameworkModule & INetworkModule>("network");
            if (!networkModule) {
                return createMissingModuleSection(context, "network", "Network", "NetworkModule");
            }

            const snapshot = networkModule.dumpDiagnosticsSnapshot();
            const issues: RuntimeDiagnosticsIssue[] = [];
            if (snapshot.pendingReconnectCount > 0) {
                issues.push(createIssue(
                    context,
                    "network.pending_reconnect",
                    "Network",
                    "warning",
                    "Some network channels are waiting for reconnect.",
                    { reconnects: snapshot.pendingReconnects.slice(0, 8), count: snapshot.pendingReconnectCount }
                ));
            }
            const erroredChannels = snapshot.channels.filter((channel) => channel.lastErrorCode != null);
            if (erroredChannels.length > 0) {
                issues.push(createIssue(
                    context,
                    "network.channel_error",
                    "Network",
                    "warning",
                    "Some network channels have recorded errors.",
                    {
                        channels: erroredChannels.slice(0, 8).map((channel) => ({
                            channelId: channel.channelId,
                            errorCode: channel.lastErrorCode,
                            errorMessage: channel.lastErrorMessage
                        })),
                        count: erroredChannels.length
                    }
                ));
            }
            const inactiveActiveChannels = snapshot.channels
                .filter((channel) => channel.active && !channel.isConnected && !channel.isConnecting && !channel.pendingReconnect)
                .map((channel) => channel.channelId);
            if (inactiveActiveChannels.length > 0) {
                issues.push(createIssue(
                    context,
                    "network.active_channel_disconnected",
                    "Network",
                    "warning",
                    "Some active network channels are disconnected and not currently reconnecting.",
                    { channelIds: inactiveActiveChannels.slice(0, 16), count: inactiveActiveChannels.length }
                ));
            }
            return createSection(context, "network", "Network", [
                { label: "通道数量", name: "channelCount", value: snapshot.channelCount },
                { label: "待重连", name: "pendingReconnectCount", value: snapshot.pendingReconnectCount },
                { label: "重连策略", name: "reconnectPolicyEnabled", value: snapshot.reconnectPolicyEnabled }
            ], snapshot, issues);
        }
    };
}

export function createObjectPoolDiagnosticsProvider(): IRuntimeDiagnosticsProvider {
    return {
        id: "objectPool",
        title: "Object Pool",
        capture(context) {
            const objectPoolModule = FLFrameworkLaunch.tryGetModuleByDiagnosticId<FLFrameworkModule & IObjectPoolModule>("objectPool");
            if (!objectPoolModule) {
                return createMissingModuleSection(context, "objectPool", "Object Pool", "FLObjectPoolModule");
            }

            const snapshot = objectPoolModule.dumpDiagnosticsSnapshot();
            const issues: RuntimeDiagnosticsIssue[] = [];
            const overCapacityPools = snapshot.pools.filter((pool) => pool.capacity > 0 && pool.count > pool.capacity);
            if (overCapacityPools.length > 0) {
                issues.push(createIssue(
                    context,
                    "object_pool.over_capacity",
                    "ObjectPool",
                    "warning",
                    "Some object pools contain more objects than their configured capacity.",
                    {
                        pools: overCapacityPools.slice(0, 8).map((pool) => ({
                            capacity: pool.capacity,
                            count: pool.count,
                            fullName: pool.fullName
                        })),
                        count: overCapacityPools.length
                    }
                ));
            }
            return createSection(context, "objectPool", "Object Pool", [
                { label: "对象池", name: "poolCount", value: snapshot.poolCount },
                { label: "对象总数", name: "objectCount", value: snapshot.objectCount },
                { label: "可释放对象", name: "canReleaseObjectCount", value: snapshot.canReleaseObjectCount }
            ], snapshot, issues);
        }
    };
}

export function createTimerDiagnosticsProvider(): IRuntimeDiagnosticsProvider {
    return {
        id: "timer",
        title: "Timer",
        capture(context) {
            const timerModule = FLFrameworkLaunch.tryGetModuleByDiagnosticId<FLFrameworkModule & ITimerModule>("timer");
            if (!timerModule) {
                return createMissingModuleSection(context, "timer", "Timer", "TimerModule");
            }

            const snapshot = timerModule.dumpDiagnosticsSnapshot();
            return createSection(context, "timer", "Timer", [
                { label: "活动定时器", name: "activeCount", value: snapshot.activeCount },
                { label: "对象池节点", name: "pooledNodeCount", value: snapshot.pooledNodeCount },
                { label: "全局暂停", name: "isPaused", value: snapshot.isPaused },
                { label: "全局倍率", name: "timeScale", value: snapshot.timeScale }
            ], snapshot);
        }
    };
}

export function createAudioDiagnosticsProvider(): IRuntimeDiagnosticsProvider {
    return {
        id: "audio",
        title: "Audio",
        capture(context) {
            const audioModule = FLFrameworkLaunch.tryGetModuleByDiagnosticId<FLFrameworkModule & IAudioModule>("audio");
            if (!audioModule) {
                return createMissingModuleSection(context, "audio", "Audio", "AudioModule");
            }

            const snapshot = audioModule.dumpDiagnosticsSnapshot();
            return createSection(context, "audio", "Audio", [
                { label: "后端", name: "backendName", value: snapshot.backendName },
                { label: "活动实例", name: "activeInstanceCount", value: snapshot.activeInstanceCount },
                { label: "当前 BGM", name: "activeBgmKey", value: snapshot.activeBgmKey ?? "-" },
                { label: "BGM 栈深", name: "bgmStackDepth", value: snapshot.bgmStackDepth }
            ], snapshot);
        }
    };
}

export function createDefaultRuntimeDiagnosticsProviders(): IRuntimeDiagnosticsProvider[] {
    return [
        createFrameworkDiagnosticsProvider(),
        createAssetDiagnosticsProvider(),
        createUIDiagnosticsProvider(),
        createEntityDiagnosticsProvider(),
        createProcedureDiagnosticsProvider(),
        createNetworkDiagnosticsProvider(),
        createObjectPoolDiagnosticsProvider()
    ];
}
