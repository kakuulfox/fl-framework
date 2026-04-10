import {
    UnityAssetHelper,
    UnityEntityHelper,
    UnityFrameworkDriver,
    UnityUICtrlHelper,
    asset,
    localization,
    net,
    objectPool,
    unityAdapter,
    type UnityAssetAddressResolver,
    type UnityAssetBridge,
    type UnityEntityHandle,
    type UnityEntityPrefabRegistry,
    type UnityFrameworkAdapterOptions,
    type UnityFrameworkContext as DriverUnityFrameworkContext,
    type UnityNetworkCodec,
    type UnityUIHandle,
    type UnityUIShowConfigRegistry
} from "fl-framework";

/**
 * Unity 项目侧的最小宿主参数。
 * 项目组只需要把真实引擎桥接能力填进来即可完成接入。
 */
export interface UnityFrameworkHost {
    /** UI 主分组根节点。 */
    uiRoot: Object;

    /** 弹窗分组根节点；未传时默认复用 `uiRoot`。 */
    popupRoot?: Object;

    /** 实体分组根节点。 */
    entityRoot: Object;

    /** UI 配置注册表。 */
    uiConfigs: UnityUIShowConfigRegistry;

    /** 实体预制体注册表。 */
    entityPrefabs: UnityEntityPrefabRegistry;

    /** 资源桥接层。 */
    assetBridge: UnityAssetBridge;

    /** UI 实例化函数。 */
    instantiateUI: (uiCtrlAsset: Object) => UnityUIHandle;

    /** 实体实例化函数。 */
    instantiateEntity: (entityAsset: Object) => UnityEntityHandle;

    /** 统一资源地址解析器。 */
    assetAddressResolver?: UnityAssetAddressResolver;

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
    networkCodec?: UnityNetworkCodec;
}

/**
 * Unity 启动完成后的上下文。
 * 方便项目侧继续访问模块实例或调试辅助器。
 */
export interface UnityFrameworkContext {
    /** 资源辅助器。 */
    assetHelper: UnityAssetHelper;

    /** UI 控制器辅助器。 */
    uiCtrlHelper: UnityUICtrlHelper;

    /** 实体辅助器。 */
    entityHelper: UnityEntityHelper;

    /** 框架驱动器。 */
    driver: UnityFrameworkDriver;

    /** 资源模块。 */
    assetModule: asset.FLAssetModule;

    /** 对象池模块。 */
    objectPoolModule: objectPool.FLObjectPoolModule;

    /** UI 模块。 */
    uiModule: DriverUnityFrameworkContext["uiModule"];

    /** 实体模块。 */
    entityModule: DriverUnityFrameworkContext["entityModule"];

    /** 网络模块。 */
    networkModule: DriverUnityFrameworkContext["networkModule"];
}

let frameworkDriver: UnityFrameworkDriver | null = null;

/**
 * 创建 Unity UI 配置表示例。
 * 项目侧应将这里替换为自己的 UI 注册表。
 * @returns UI 配置表示例。
 */
export function createSampleUnityUIConfigs(): UnityUIShowConfigRegistry {
    return {
        1001: {
            bundleName: "ui",
            prefabPath: "main/main-ui"
        }
    };
}

/**
 * 创建 Unity 实体预制体配置表示例。
 * 项目侧应将这里替换为自己的实体注册表。
 * @returns 实体配置表示例。
 */
export function createSampleUnityEntityPrefabs(): UnityEntityPrefabRegistry {
    return {
        player_main: {
            bundleName: "entity",
            prefabPath: "player/player-main"
        }
    };
}

/**
 * Unity 资源桥接占位实现。
 * 项目组可以直接复制该类并替换为 Addressables、AssetBundle 或 Resources 加载逻辑。
 */
export class UnityAssetBridgeStub implements UnityAssetBridge {
    /**
     * 加载普通资源。
     * @param address 解析后的资源地址。
     * @param assetType 资源类型。
     * @returns 资源对象。
     */
    async loadAsset<T>(address: { addressKey: string }, assetType: new (...args: any[]) => T): Promise<T> {
        void assetType;
        throw new Error(`请在项目侧实现 UnityAssetBridgeStub.loadAsset: ${address.addressKey}`);
    }

    /**
     * 加载预制体资源。
     * @param address 解析后的资源地址。
     * @returns 预制体资源对象。
     */
    async loadPrefab(address: { addressKey: string }): Promise<Object> {
        throw new Error(`请在项目侧实现 UnityAssetBridgeStub.loadPrefab: ${address.addressKey}`);
    }

    /**
     * 加载资源包或资源分组。
     * @param address 解析后的资源地址。
     * @returns 资源包对象。
     */
    async loadBundle<T>(address: { addressKey: string }): Promise<T> {
        throw new Error(`请在项目侧实现 UnityAssetBridgeStub.loadBundle: ${address.addressKey}`);
    }

    /**
     * 加载远程资源。
     * @param url 远程 URL。
     * @returns 远程资源对象。
     */
    async loadRemote<T>(url: string): Promise<T> {
        throw new Error(`请在项目侧实现 UnityAssetBridgeStub.loadRemote: ${url}`);
    }
}

/**
 * 启动 Unity 版本的 `fl-framework`。
 * @param host 项目侧宿主对象。
 * @returns 启动完成后的上下文。
 */
export function bootstrapUnityFramework(host: UnityFrameworkHost): UnityFrameworkContext {
    frameworkDriver = frameworkDriver ?? new UnityFrameworkDriver();

    const assetHelper = new unityAdapter.UnityAssetHelper({
        bridge: host.assetBridge,
        addressResolver: host.assetAddressResolver
    });
    const uiCtrlHelper = new unityAdapter.UnityUICtrlHelper(host.uiConfigs, host.instantiateUI);
    const entityHelper = new unityAdapter.UnityEntityHelper(host.entityPrefabs, host.instantiateEntity);

    const bindOptions: UnityFrameworkAdapterOptions = {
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
                ? new unityAdapter.UnityNetworkChannelHelper(host.networkCodec)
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
 * 在 Unity 的 Update/LateUpdate 驱动里调用。
 * @param deltaTime 帧间隔时间，单位秒。
 */
export function updateUnityFramework(deltaTime: number): void {
    frameworkDriver?.update(deltaTime);
}

/**
 * 在 Unity 宿主退出或场景销毁时调用。
 */
export function shutdownUnityFramework(): void {
    try {
        frameworkDriver?.shutdown();
    } finally {
        frameworkDriver = null;
    }
}
