import { FLAssetModule } from "../asset/fl-asset-module";
import { FLFrameworkLaunch } from "../base/fl-framework-launch";
import { EntityModule } from "../entity/entity-module";
import { NetworkModule } from "../network/impl/network-module";
import { FLObjectPoolModule } from "../object-pool/fl-object-pool-module";
import { UIModule } from "../ui/ui-module";
import { IRuntimeDiagnosticsProvider } from "./i-runtime-diagnostics-provider";
import { RuntimeDiagnosticsCaptureContext, RuntimeDiagnosticsMetric, RuntimeDiagnosticsSection } from "./runtime-diagnostics-types";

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
    data: TData
): RuntimeDiagnosticsSection<TData> {
    return {
        capturedAt: context.capturedAt,
        data,
        id,
        metrics,
        title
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
            const assetModule = FLFrameworkLaunch.tryGetModule(FLAssetModule);
            if (!assetModule) {
                return createMissingModuleSection(context, "asset", "Asset", FLAssetModule.name);
            }

            const snapshot = assetModule.dumpDiagnosticsSnapshot({
                activeOnly: context.options.activeAssetsOnly,
                includeHistorySummary: true,
                includeReleasedHistory: context.options.includeAssetHistory
            });
            return createSection(context, "asset", "Asset", [
                { label: "资源记录", name: "assetCount", value: snapshot.summary.assetCount },
                { label: "当前记录", name: "currentRecordCount", value: snapshot.summary.currentRecordCount },
                { label: "历史记录", name: "historyRecordCount", value: snapshot.summary.historyRecordCount },
                { label: "持有资源", name: "retainedAssetCount", value: snapshot.summary.retainedAssetCount },
                { label: "空闲资源", name: "idleAssetCount", value: snapshot.summary.idleAssetCount },
                { label: "Bundle", name: "bundleCount", value: snapshot.summary.bundleCount },
                { label: "作用域", name: "scopeCount", value: snapshot.summary.scopeCount },
                { label: "卸载阻塞 Bundle", name: "unloadBlockedBundleCount", value: snapshot.unloadBlockedBundleNames.length }
            ], snapshot);
        }
    };
}

export function createUIDiagnosticsProvider(): IRuntimeDiagnosticsProvider {
    return {
        id: "ui",
        title: "UI",
        capture(context) {
            const uiModule = FLFrameworkLaunch.tryGetModule(UIModule);
            if (!uiModule) {
                return createMissingModuleSection(context, "ui", "UI", UIModule.name);
            }

            const snapshot = uiModule.dumpDiagnosticsSnapshot();
            return createSection(context, "ui", "UI", [
                { label: "UI 分组", name: "uiGroupCount", value: snapshot.uiGroupCount },
                { label: "已加载 UI", name: "loadedUICtrlCount", value: snapshot.loadedUICtrlCount },
                { label: "加载中 UI", name: "loadingUICtrlCount", value: snapshot.loadingUICtrlCount },
                { label: "待加载后关闭", name: "releaseOnLoadUICtrlCount", value: snapshot.releaseOnLoadUICtrlCount },
                { label: "Freeze 后端", name: "freezeBackendReady", value: snapshot.freezeBackendReady }
            ], snapshot);
        }
    };
}

export function createEntityDiagnosticsProvider(): IRuntimeDiagnosticsProvider {
    return {
        id: "entity",
        title: "Entity",
        capture(context) {
            const entityModule = FLFrameworkLaunch.tryGetModule(EntityModule);
            if (!entityModule) {
                return createMissingModuleSection(context, "entity", "Entity", EntityModule.name);
            }

            const snapshot = entityModule.dumpDiagnosticsSnapshot();
            return createSection(context, "entity", "Entity", [
                { label: "实体分组", name: "entityGroupCount", value: snapshot.entityGroupCount },
                { label: "已加载实体", name: "entityCount", value: snapshot.entityCount },
                { label: "加载中实体", name: "loadingEntityCount", value: snapshot.loadingEntityCount },
                { label: "待加载后隐藏", name: "releaseOnLoadEntityCount", value: snapshot.releaseOnLoadEntityCount }
            ], snapshot);
        }
    };
}

export function createNetworkDiagnosticsProvider(): IRuntimeDiagnosticsProvider {
    return {
        id: "network",
        title: "Network",
        capture(context) {
            const networkModule = FLFrameworkLaunch.tryGetModule(NetworkModule);
            if (!networkModule) {
                return createMissingModuleSection(context, "network", "Network", NetworkModule.name);
            }

            const snapshot = networkModule.dumpDiagnosticsSnapshot();
            return createSection(context, "network", "Network", [
                { label: "通道数量", name: "channelCount", value: snapshot.channelCount },
                { label: "待重连", name: "pendingReconnectCount", value: snapshot.pendingReconnectCount },
                { label: "重连策略", name: "reconnectPolicyEnabled", value: snapshot.reconnectPolicyEnabled }
            ], snapshot);
        }
    };
}

export function createObjectPoolDiagnosticsProvider(): IRuntimeDiagnosticsProvider {
    return {
        id: "objectPool",
        title: "Object Pool",
        capture(context) {
            const objectPoolModule = FLFrameworkLaunch.tryGetModule(FLObjectPoolModule);
            if (!objectPoolModule) {
                return createMissingModuleSection(context, "objectPool", "Object Pool", FLObjectPoolModule.name);
            }

            const snapshot = objectPoolModule.dumpDiagnosticsSnapshot();
            return createSection(context, "objectPool", "Object Pool", [
                { label: "对象池", name: "poolCount", value: snapshot.poolCount },
                { label: "对象总数", name: "objectCount", value: snapshot.objectCount },
                { label: "可释放对象", name: "canReleaseObjectCount", value: snapshot.canReleaseObjectCount }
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
        createNetworkDiagnosticsProvider(),
        createObjectPoolDiagnosticsProvider()
    ];
}
