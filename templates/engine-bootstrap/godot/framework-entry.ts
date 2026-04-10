import {
    GodotAssetHelper,
    GodotEntityHelper,
    GodotFrameworkDriver,
    GodotUICtrlHelper,
    asset,
    godotAdapter,
    localization,
    net,
    objectPool,
    type GodotAssetAddressResolver,
    type GodotAssetBridge,
    type GodotEntityHandle,
    type GodotEntityPrefabRegistry,
    type GodotFrameworkAdapterOptions,
    type GodotFrameworkContext as DriverGodotFrameworkContext,
    type GodotNetworkCodec,
    type GodotUIHandle,
    type GodotUIShowConfigRegistry
} from "fl-framework";

/**
 * Godot 项目侧的最小宿主参数。
 * 用于把 GDScript/C#/Native 宿主桥接能力装配到框架中。
 */
export interface GodotFrameworkHost {
    /** UI 主分组根节点。 */
    uiRoot: Object;

    /** 弹窗分组根节点；未传时默认复用 `uiRoot`。 */
    popupRoot?: Object;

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

    /** 本地化帮助器。 */
    localizationHelper?: localization.ILocalizationHelper;

    /** 主 UI 分组名称。 */
    uiGroupName?: string;

    /** 弹窗分组名称。 */
    popupGroupName?: string;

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

/**
 * Godot 启动完成后的上下文。
 * 方便项目侧继续访问模块实例或调试辅助器。
 */
export interface GodotFrameworkContext {
    /** 资源辅助器。 */
    assetHelper: GodotAssetHelper;

    /** UI 控制器辅助器。 */
    uiCtrlHelper: GodotUICtrlHelper;

    /** 实体辅助器。 */
    entityHelper: GodotEntityHelper;

    /** 框架驱动器。 */
    driver: GodotFrameworkDriver;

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
}

let frameworkDriver: GodotFrameworkDriver | null = null;

/**
 * 创建 Godot UI 配置表示例。
 * 项目侧应将这里替换为自己的 UI 注册表。
 * @returns UI 配置表示例。
 */
export function createSampleGodotUIConfigs(): GodotUIShowConfigRegistry {
    return {
        1001: {
            bundleName: "ui",
            prefabPath: "main/main-ui"
        }
    };
}

/**
 * 创建 Godot 实体预制体配置表示例。
 * 项目侧应将这里替换为自己的实体注册表。
 * @returns 实体配置表示例。
 */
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
 * 项目组可以直接复制该类并替换为 PackedScene、ResourceLoader 或自定义加载逻辑。
 */
export class GodotAssetBridgeStub implements GodotAssetBridge {
    /**
     * 加载普通资源。
     * @param address 解析后的资源地址。
     * @param assetType 资源类型。
     * @returns 资源对象。
     */
    async loadAsset<T>(address: { resourceKey: string }, assetType: new (...args: any[]) => T): Promise<T> {
        void assetType;
        throw new Error(`请在项目侧实现 GodotAssetBridgeStub.loadAsset: ${address.resourceKey}`);
    }

    /**
     * 加载场景或预制体资源。
     * @param address 解析后的资源地址。
     * @returns 资源对象。
     */
    async loadPrefab(address: { resourceKey: string }): Promise<Object> {
        throw new Error(`请在项目侧实现 GodotAssetBridgeStub.loadPrefab: ${address.resourceKey}`);
    }

    /**
     * 加载资源包或资源分组。
     * @param address 解析后的资源地址。
     * @returns 资源包对象。
     */
    async loadBundle<T>(address: { resourceKey: string }): Promise<T> {
        throw new Error(`请在项目侧实现 GodotAssetBridgeStub.loadBundle: ${address.resourceKey}`);
    }

    /**
     * 加载远程资源。
     * @param url 远程 URL。
     * @returns 远程资源对象。
     */
    async loadRemote<T>(url: string): Promise<T> {
        throw new Error(`请在项目侧实现 GodotAssetBridgeStub.loadRemote: ${url}`);
    }
}

/**
 * 启动 Godot 版本的 `fl-framework`。
 * @param host 项目侧宿主对象。
 * @returns 启动完成后的上下文。
 */
export function bootstrapGodotFramework(host: GodotFrameworkHost): GodotFrameworkContext {
    frameworkDriver = frameworkDriver ?? new GodotFrameworkDriver();

    const assetHelper = new godotAdapter.GodotAssetHelper({
        bridge: host.assetBridge,
        addressResolver: host.assetAddressResolver
    });
    const uiCtrlHelper = new godotAdapter.GodotUICtrlHelper(host.uiConfigs, host.instantiateUI);
    const entityHelper = new godotAdapter.GodotEntityHelper(host.entityPrefabs, host.instantiateEntity);

    const bindOptions: GodotFrameworkAdapterOptions = {
        assetHelper,
        uiCtrlHelper,
        entityHelper,
        localizationHelper: host.localizationHelper
    };
    const context = frameworkDriver.bootstrap({
        ...bindOptions,
        uiGroupName: host.uiGroupName ?? "UI",
        popupGroupName: host.popupGroupName ?? "Popup",
        entityGroupName: host.entityGroupName ?? "Entity",
        uiGroupOptions: { hostRoot: host.uiRoot },
        popupGroupOptions: { hostRoot: host.popupRoot ?? host.uiRoot },
        entityGroupRoot: host.entityRoot,
        networkChannelId: host.networkChannelId,
        networkRpcTimeout: host.networkRpcTimeout,
        networkChannelHelper: host.networkHelper ?? (
            host.networkCodec != null
                ? new godotAdapter.GodotNetworkChannelHelper(host.networkCodec)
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
        networkModule: context.networkModule
    };
}

/**
 * 在 Godot 的 `_process(delta)` 或等价驱动中调用。
 * @param deltaTime 帧间隔时间，单位秒。
 */
export function updateGodotFramework(deltaTime: number): void {
    frameworkDriver?.update(deltaTime);
}

/**
 * 在 Godot 场景销毁或宿主退出时调用。
 */
export function shutdownGodotFramework(): void {
    try {
        frameworkDriver?.shutdown();
    } finally {
        frameworkDriver = null;
    }
}
