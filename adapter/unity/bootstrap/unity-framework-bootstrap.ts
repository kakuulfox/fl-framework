import * as fl from "../../../src/fl-framework-core";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import { UnityAssetReleaseBackend, UnityAssetReleaseBackendOptions } from "../asset/unity-asset-release-backend";
import { UnityEntityGroupHelper } from "../entity/unity-entity-group-helper";
import { UnityUIGroupHelper, UnityUIGroupHelperOptions } from "../ui/unity-ui-group-helper";

/**
 * Unity 适配层绑定参数。
 * 负责把项目侧实现的资源、 UI、Entity 与本地化桥接能力装配到 `fl-framework`。
 */
export interface UnityFrameworkAdapterOptions {
    /**
     * 资源加载辅助器实现。
     */
    assetHelper: fl.asset.IFLLoadAssetAgentHelper;

    /**
     * UI 控制器辅助器实现。
     */
    uiCtrlHelper: fl.ui.IUICtrlHelper;

    /**
     * 实体辅助器实现。
     */
    entityHelper: fl.Entity.IEntityHelper;

    /**
     * 本地化辅助器实现。
     */
    localizationHelper?: fl.localization.ILocalizationHelper;

    /**
     * 资源释放后端实例。
     * 传入 `null` 表示显式禁用默认后端。
     */
    assetReleaseBackend?: fl.asset.IAssetReleaseBackend | null;

    /**
     * Unity 资源释放后端构建参数。
     * 当未直接传入 `assetReleaseBackend` 时生效。
     */
    assetReleaseBackendOptions?: UnityAssetReleaseBackendOptions;

    /**
     * 分级本地存储后端。
     */
    storageBackend?: fl.storage.IStorageBackend;
}

/**
 * Unity 一键 bootstrap 参数。
 * 在 helper 绑定基础上，额外负责 UI 分组、实体分组与可选网络通道创建。
 */
export interface UnityFrameworkBootstrapOptions extends UnityFrameworkAdapterOptions {
    /**
     * UI 主分组名称。
     */
    uiGroupName?: string;

    /**
     * UI 弹窗分组名称。
     */
    popupGroupName?: string;

    /**
     * 实体分组名称。
     */
    entityGroupName?: string;

    /**
     * 主 UI 分组帮助器。
     * 未传时使用默认 `UnityUIGroupHelper`。
     */
    uiGroupHelper?: fl.ui.IUIGroupHelper;

    /**
     * 弹窗 UI 分组帮助器。
     * 未传时使用默认 `UnityUIGroupHelper`。
     */
    popupGroupHelper?: fl.ui.IUIGroupHelper;

    /**
     * 主 UI 分组默认构造参数。
     */
    uiGroupOptions?: Object | UnityUIGroupHelperOptions;

    /**
     * 弹窗 UI 分组默认构造参数。
     */
    popupGroupOptions?: Object | UnityUIGroupHelperOptions;

    /**
     * 实体分组帮助器。
     * 未传时使用默认 `UnityEntityGroupHelper`。
     */
    entityGroupHelper?: fl.Entity.IEntityGroupHelper;

    /**
     * 默认实体分组宿主根对象。
     */
    entityGroupRoot?: Object;

    /**
     * 网络通道帮助器。
     * 未传时不自动创建网络通道。
     */
    networkChannelHelper?: fl.net.INetChannelHelper;

    /**
     * 网络通道编号。
     */
    networkChannelId?: number;

    /**
     * RPC 超时时间，单位毫秒。
     */
    networkRpcTimeout?: number;

    /**
     * 实体对象池自动释放间隔。
     */
    entityInstanceAutoReleaseInterval?: number;

    /**
     * 实体对象池容量。
     */
    entityInstanceCapacity?: number;

    /**
     * 实体对象池过期时间。
     */
    entityInstanceExpireTime?: number;

    /**
     * 实体对象池优先级。
     */
    entityInstancePriority?: number;
}

/**
 * Unity bootstrap 完成后的框架上下文。
 */
export interface UnityFrameworkContext {
    /**
     * 资源模块。
     */
    assetModule: fl.asset.FLAssetModule;

    /**
     * 对象池模块。
     */
    objectPoolModule: fl.objectPool.FLObjectPoolModule;

    /**
     * UI 模块。
     */
    uiModule: fl.ui.UIModule;

    /**
     * 实体模块。
     */
    entityModule: fl.Entity.EntityModule;

    /**
     * 网络模块。
     */
    networkModule: fl.net.NetworkModule;

    /**
     * 分级本地存储模块。
     */
    storageModule: fl.storage.StorageModule;
}

/**
 * Unity 运行时框架驱动器。
 * 用于把 `bootstrap / update / shutdown` 封装成统一生命周期入口，
 * 方便 Puerts、MonoBehaviour 代理或其它宿主桥接层直接复用。
 */
export class UnityFrameworkDriver {
    private _context: UnityFrameworkContext | null = null;

    /**
     * 当前驱动器持有的框架上下文。
     */
    public get context(): UnityFrameworkContext | null {
        return this._context;
    }

    /**
     * 是否已经完成 bootstrap。
     */
    public get hasBootstrapped(): boolean {
        return this._context != null;
    }

    /**
     * 启动 Unity 版本框架。
     * @param options Unity bootstrap 参数。
     * @returns 启动后的框架上下文。
     */
    public bootstrap(options: UnityFrameworkBootstrapOptions): UnityFrameworkContext {
        this._context = bootstrapUnityFramework(options);
        return this._context;
    }

    /**
     * 驱动框架更新。
     * @param elapseSeconds 逻辑流逝时间，单位秒。
     * @param realElapseSeconds 真实流逝时间，单位秒；未传时默认等于 `elapseSeconds`。
     */
    public update(elapseSeconds: number, realElapseSeconds = elapseSeconds): void {
        fl.FLFrameworkLaunch.update(elapseSeconds, realElapseSeconds);
    }

    /**
     * 关闭框架并清空驱动器上下文。
     */
    public shutdown(): void {
        try {
            fl.FLFrameworkLaunch.shutdown();
        } finally {
            this._context = null;
        }
    }
}

/**
 * 绑定 Unity 适配层辅助器到框架模块。
 * 该接口只负责宿主桥接装配，不负责 UI 分组、实体分组或网络通道创建。
 * @param options Unity 宿主桥接参数。
 */
export function bindUnityFrameworkAdapters(options: UnityFrameworkAdapterOptions): void {
    const assetModule = fl.FLFrameworkLaunch.getModule(fl.asset.FLAssetModule);
    const uiModule = fl.FLFrameworkLaunch.getModule(fl.ui.UIModule);
    const entityModule = fl.FLFrameworkLaunch.getModule(fl.Entity.EntityModule);
    const objectPoolModule = fl.FLFrameworkLaunch.getModule(fl.objectPool.FLObjectPoolModule);
    const localizationModule = fl.FLFrameworkLaunch.getModule(fl.localization.LocalizationModule);
    const storageModule = fl.FLFrameworkLaunch.getModule(fl.storage.StorageModule);

    assetModule.addLoadAssetAgentHelper(options.assetHelper);
    if (options.assetReleaseBackend !== undefined) {
        assetModule.setReleaseBackend(options.assetReleaseBackend);
    } else if (options.assetReleaseBackendOptions) {
        assetModule.setReleaseBackend(new UnityAssetReleaseBackend(options.assetReleaseBackendOptions));
    }

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule);
    uiModule.setUICtrlHelper(options.uiCtrlHelper);

    entityModule.setObjectPoolManager(objectPoolModule);
    entityModule.setFLAssetManager(assetModule);
    entityModule.setEntityHelper(options.entityHelper);

    if (options.localizationHelper) {
        localizationModule.setLocalizationHelper(options.localizationHelper);
    }

    if (options.storageBackend) {
        storageModule.setBackend(options.storageBackend);
    }
}

/**
 * 使用 Unity 适配层一键完成框架装配。
 * 在 `bindUnityFrameworkAdapters()` 的基础上，补齐默认 UI 分组、实体分组与可选网络通道创建。
 * @param options Unity bootstrap 参数。
 * @returns 启动后的框架上下文。
 */
export function bootstrapUnityFramework(options: UnityFrameworkBootstrapOptions): UnityFrameworkContext {
    validateUnityFrameworkAdapterOptions(options);

    const assetModule = fl.FLFrameworkLaunch.getModule(fl.asset.FLAssetModule);
    const objectPoolModule = fl.FLFrameworkLaunch.getModule(fl.objectPool.FLObjectPoolModule);
    const uiModule = fl.FLFrameworkLaunch.getModule(fl.ui.UIModule);
    const entityModule = fl.FLFrameworkLaunch.getModule(fl.Entity.EntityModule);
    const networkModule = fl.FLFrameworkLaunch.getModule(fl.net.NetworkModule);
    const storageModule = fl.FLFrameworkLaunch.getModule(fl.storage.StorageModule);
    const uiGroupName = options.uiGroupName ?? "UI";
    const popupGroupName = options.popupGroupName ?? "Popup";
    const entityGroupName = options.entityGroupName ?? "Entity";

    const hasBootstrappedState = uiModule.uiGroupCount > 0
        || entityModule.entityGroupCount > 0
        || networkModule.channelCount > 0
        || assetModule.hasLoadAssetAgentHelper();
    if (hasBootstrappedState) {
        throw new FlFrameworkException("Unity framework has already been bootstrapped. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.");
    }
    if (uiGroupName === popupGroupName) {
        throw new FlFrameworkException("Unity UI group name and popup group name must be different.");
    }

    const uiGroupHelper = options.uiGroupHelper ?? new UnityUIGroupHelper(options.uiGroupOptions);
    const popupGroupHelper = options.popupGroupHelper ?? new UnityUIGroupHelper(options.popupGroupOptions);
    const entityGroupHelper = options.entityGroupHelper ?? new UnityEntityGroupHelper(options.entityGroupRoot);
    const networkChannelId = options.networkChannelId ?? 1;
    const networkRpcTimeout = options.networkRpcTimeout ?? 10000;

    if (options.networkChannelHelper && networkModule.hasNetChannel(networkChannelId)) {
        throw new FlFrameworkException(`Unity network channel ${networkChannelId} already exists. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.`);
    }

    bindUnityFrameworkAdapters(options);

    if (!uiModule.addUIGroup(uiGroupName, uiGroupHelper, 0)) {
        throw new FlFrameworkException(`Unity UI group ${uiGroupName} already exists. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.`);
    }
    if (!uiModule.addUIGroup(popupGroupName, popupGroupHelper, 100)) {
        throw new FlFrameworkException(`Unity UI group ${popupGroupName} already exists. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.`);
    }
    if (!entityModule.addEntityGroup(
        entityGroupName,
        options.entityInstanceAutoReleaseInterval ?? 60,
        options.entityInstanceCapacity ?? 64,
        options.entityInstanceExpireTime ?? 120,
        options.entityInstancePriority ?? 0,
        entityGroupHelper
    )) {
        throw new FlFrameworkException(`Unity entity group ${entityGroupName} already exists. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.`);
    }

    if (options.networkChannelHelper) {
        networkModule.createNetChannel(networkChannelId, options.networkChannelHelper, networkRpcTimeout);
    }

    return {
        assetModule,
        objectPoolModule,
        uiModule,
        entityModule,
        networkModule,
        storageModule
    };
}

function validateUnityFrameworkAdapterOptions(options: UnityFrameworkAdapterOptions): void {
    if (!options.assetHelper) {
        throw new FlFrameworkException("Unity assetHelper is invalid.");
    }
    if (!options.uiCtrlHelper) {
        throw new FlFrameworkException("Unity uiCtrlHelper is invalid.");
    }
    if (!options.entityHelper) {
        throw new FlFrameworkException("Unity entityHelper is invalid.");
    }
}
