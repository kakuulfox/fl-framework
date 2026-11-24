import {
    GodotAssetHelper,
    GodotEntityHelper,
    GodotFrameworkDriver,
    GodotUICtrlHelper,
    asset,
    localization,
    net,
    objectPool,
    ui,
    type GodotAssetAddressResolver,
    type GodotAssetBridge,
    type GodotAssetReleaseBackendOptions,
    type GodotEntityHandle,
    type GodotEntityPrefabRegistry,
    type GodotFrameworkAdapterOptions,
    type GodotFrameworkContext as DriverGodotFrameworkContext,
    GodotNetworkChannelHelper,
    type GodotNetworkCodec,
    type GodotUIHandle,
    type GodotUIShowConfigRegistry
} from "fl-framework";
import { installRuntimeProfiler, type RuntimeProfilerModule } from "fl-framework/profiler";

/**
 * Godot 项目侧最小宿主参数。
 * 项目侧负责把 Godot 原生节点、资源加载、实例化和协议能力桥接给框架。
 */
export interface GodotFrameworkHost {
    /** 兼容旧版的 UI 根，等同于 PageRoot。 */
    uiRoot?: Object;

    /** Page 层根节点。 */
    pageRoot: Object;

    /** HUD 层根节点。未传时复用 PageRoot。 */
    hudRoot?: Object;

    /** Popup 层根节点。未传时复用 PageRoot。 */
    popupRoot?: Object;

    /** Overlay 层根节点。未传时复用 PopupRoot。 */
    overlayRoot?: Object;

    /** Toast 层根节点。未传时复用 OverlayRoot。 */
    toastRoot?: Object;

    /** 实体分组根节点。 */
    entityRoot: Object;

    /** UI 配置注册表。 */
    uiConfigs: GodotUIShowConfigRegistry;

    /** 实体预制体注册表。 */
    entityPrefabs: GodotEntityPrefabRegistry;

    /** 资源桥接层。 */
    assetBridge: GodotAssetBridge;

    /** UI 实例化函数。 */
    instantiateUI: (uiCtrlAsset: Object) => GodotUIHandle;

    /** 实体实例化函数。 */
    instantiateEntity: (entityAsset: Object) => GodotEntityHandle;

    /** 统一资源地址解析器。 */
    assetAddressResolver?: GodotAssetAddressResolver;

    /** Godot 资源释放后端配置。 */
    assetReleaseBackendOptions?: GodotAssetReleaseBackendOptions;

    /** 本地化帮助器。 */
    localizationHelper?: localization.ILocalizationHelper;

    /** 兼容旧版的主 UI 分组名称，等同于 Page 分组。 */
    uiGroupName?: string;

    /** Page 分组名称。 */
    pageGroupName?: string;

    /** HUD 分组名称。 */
    hudGroupName?: string;

    /** 弹窗分组名称。 */
    popupGroupName?: string;

    /** Overlay 分组名称。 */
    overlayGroupName?: string;

    /** Toast 分组名称。 */
    toastGroupName?: string;

    /** 实体分组名称。 */
    entityGroupName?: string;

    /** 网络通道编号。 */
    networkChannelId?: number;

    /** RPC 超时时间，单位毫秒。 */
    networkRpcTimeout?: number;

    /** 自定义网络通道帮助器；传入后优先使用。 */
    networkHelper?: net.INetChannelHelper;

    /** 网络编解码器；未传 `networkHelper` 时可用它构建默认帮助器。 */
    networkCodec?: GodotNetworkCodec;
}

/** Godot 启动完成后的上下文。 */
export interface GodotFrameworkContext {
    /** 资源辅助器。 */
    assetHelper: GodotAssetHelper;

    /** UI 控制器辅助器。 */
    uiCtrlHelper: GodotUICtrlHelper;

    /** 实体辅助器。 */
    entityHelper: GodotEntityHelper;

    /** 框架驱动器。 */
    driver: GodotFrameworkDriver<RuntimeProfilerModule>;

    /** 资源模块。 */
    assetModule: asset.FLAssetModule;

    /** 对象池模块。 */
    objectPoolModule: objectPool.FLObjectPoolModule;

    /** UI 模块。 */
    uiModule: DriverGodotFrameworkContext["uiModule"];

    /** 实体模块。 */
    entityModule: DriverGodotFrameworkContext["entityModule"];

    /** 网络模块。 */
    networkModule: DriverGodotFrameworkContext["networkModule"];

    /** 运行时 Profiler 模块。 */
    profilerModule: RuntimeProfilerModule;
}

let frameworkDriver: GodotFrameworkDriver<RuntimeProfilerModule> | null = null;

/** 创建 Godot UI 配置表示例。项目侧应替换为自己的 UI 注册表。 */
export function createSampleGodotUIConfigs(): GodotUIShowConfigRegistry {
    return {
        1001: {
            bundleName: "ui",
            prefabPath: "main/splash",
            uiKind: ui.UIKind.Page
        },
        1002: {
            bundleName: "ui",
            prefabPath: "main/home",
            uiKind: ui.UIKind.Page
        },
        1003: {
            bundleName: "ui",
            prefabPath: "main/profiler-hud",
            uiKind: ui.UIKind.HUD
        },
        1004: {
            bundleName: "ui",
            prefabPath: "main/guide-overlay",
            uiKind: ui.UIKind.Overlay
        }
    };
}

/** 创建 Godot 实体预制体配置表示例。项目侧应替换为自己的实体注册表。 */
export function createSampleGodotEntityPrefabs(): GodotEntityPrefabRegistry {
    return {
        player_main: {
            bundleName: "entity",
            prefabPath: "player/player-main"
        }
    };
}

/**
 * Godot 资源桥接占位实现。
 * 项目组可以复制该类并替换为 PackedScene、ResourceLoader 或自定义加载逻辑。
 */
export class GodotAssetBridgeStub implements GodotAssetBridge {
    async loadAsset<T>(address: { resourceKey: string }, assetType: new (...args: any[]) => T): Promise<T> {
        void assetType;
        throw new Error(`请在项目侧实现 GodotAssetBridgeStub.loadAsset: ${address.resourceKey}`);
    }

    async loadPrefab(address: { resourceKey: string }): Promise<Object> {
        throw new Error(`请在项目侧实现 GodotAssetBridgeStub.loadPrefab: ${address.resourceKey}`);
    }

    async loadBundle<T>(address: { resourceKey: string }): Promise<T> {
        throw new Error(`请在项目侧实现 GodotAssetBridgeStub.loadBundle: ${address.resourceKey}`);
    }

    async loadRemote<T>(url: string): Promise<T> {
        throw new Error(`请在项目侧实现 GodotAssetBridgeStub.loadRemote: ${url}`);
    }
}

/**
 * 启动 Godot 版本的 fl-framework。
 * @param host 项目侧宿主对象。
 * @returns 启动完成后的上下文。
 */
export function bootstrapGodotFramework(host: GodotFrameworkHost): GodotFrameworkContext {
    frameworkDriver = frameworkDriver ?? new GodotFrameworkDriver();

    const assetHelper = new GodotAssetHelper({
        bridge: host.assetBridge,
        addressResolver: host.assetAddressResolver
    });
    const uiCtrlHelper = new GodotUICtrlHelper(host.uiConfigs, host.instantiateUI);
    const entityHelper = new GodotEntityHelper(host.entityPrefabs, host.instantiateEntity);

    const bindOptions: GodotFrameworkAdapterOptions<RuntimeProfilerModule> = {
        assetHelper,
        uiCtrlHelper,
        entityHelper,
        localizationHelper: host.localizationHelper,
        assetReleaseBackendOptions: host.assetReleaseBackendOptions,
        profilerModule: installRuntimeProfiler
    };
    const context = frameworkDriver.bootstrap({
        ...bindOptions,
        uiRoot: host.uiRoot ?? host.pageRoot,
        pageRoot: host.pageRoot,
        hudRoot: host.hudRoot ?? host.pageRoot,
        popupRoot: host.popupRoot ?? host.pageRoot,
        overlayRoot: host.overlayRoot ?? host.popupRoot ?? host.pageRoot,
        toastRoot: host.toastRoot ?? host.overlayRoot ?? host.popupRoot ?? host.pageRoot,
        entityGroupRoot: host.entityRoot,
        uiGroupName: host.uiGroupName,
        pageGroupName: host.pageGroupName ?? "Page",
        hudGroupName: host.hudGroupName ?? "HUD",
        popupGroupName: host.popupGroupName ?? "Popup",
        overlayGroupName: host.overlayGroupName ?? "Overlay",
        toastGroupName: host.toastGroupName ?? "Toast",
        entityGroupName: host.entityGroupName ?? "Entity",
        networkChannelId: host.networkChannelId,
        networkRpcTimeout: host.networkRpcTimeout,
        networkChannelHelper: host.networkHelper ?? (
            host.networkCodec != null
                ? new GodotNetworkChannelHelper(host.networkCodec)
                : undefined
        )
    });

    return {
        assetHelper,
        uiCtrlHelper,
        entityHelper,
        driver: frameworkDriver,
        assetModule: context.assetModule,
        objectPoolModule: context.objectPoolModule,
        uiModule: context.uiModule,
        entityModule: context.entityModule,
        networkModule: context.networkModule,
        profilerModule: context.profilerModule
    };
}

/** 在 Godot 的 `_process(delta)` 或等价驱动中调用。 */
export function updateGodotFramework(deltaTime: number): void {
    frameworkDriver?.update(deltaTime);
}

/** 在 Godot 场景销毁或宿主退出时调用。 */
export function shutdownGodotFramework(): void {
    try {
        frameworkDriver?.shutdown();
    } finally {
        frameworkDriver = null;
    }
}
