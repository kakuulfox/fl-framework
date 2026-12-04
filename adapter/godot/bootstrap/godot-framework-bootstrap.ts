import * as fl from "../../../src/fl-framework-core";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import {
    IBootstrappedRuntimeProfiler,
    resolveBootstrappedRuntimeProfiler
} from "../../../src/base/fl-runtime-profiler-trace";
import { GodotAssetReleaseBackend, GodotAssetReleaseBackendOptions } from "../asset/godot-asset-release-backend";
import { GodotEntityGroupHelper } from "../entity/godot-entity-group-helper";
import { configureGodotHostBindings, GodotHostBindings } from "../runtime/godot-host-registry";
import { GodotUIGroupHelper, GodotUIGroupHelperOptions } from "../ui/godot-ui-group-helper";

/**
 * Godot 适配层绑定参数。
 * 只负责把项目侧实现的资源、UI、Entity、网络传输、HTTP 与本地化桥接能力装配到 fl-framework。
 */
export interface GodotFrameworkAdapterOptions {
    /** 资源加载辅助器实现。 */
    assetHelper: fl.asset.IFLLoadAssetAgentHelper;

    /** UI 控制器辅助器实现。 */
    uiCtrlHelper: fl.ui.IUICtrlHelper;

    /** 实体辅助器实现。 */
    entityHelper: fl.Entity.IEntityHelper;

    /** 可选的纯 JS Godot 引擎宿主绑定（适用于自研类 GodotJS 或无 `import "godot"` 环境）。 */
    hostBindings?: GodotHostBindings;

    /** 本地化辅助器实现。 */
    localizationHelper?: fl.localization.ILocalizationHelper;

    /**
     * 资源释放后端实例。
     * 传入 `null` 表示显式禁用默认 Godot 释放后端。
     */
    assetReleaseBackend?: fl.asset.IAssetReleaseBackend | null;

    /** 未直接传入 `assetReleaseBackend` 时，用于创建默认 Godot 释放后端的参数。 */
    assetReleaseBackendOptions?: GodotAssetReleaseBackendOptions;

    /** 分级本地存储后端。 */
    storageBackend?: fl.storage.IStorageBackend;

    /** 可选音频宿主播放后端（如 `GodotAudioBackend` 或自定义 `HookAudioBackend`）。 */
    audioBackend?: fl.audio.IAudioBackend;

    /** 是否自动将 `AudioModule` 音量/静音偏好绑定到 `StorageModule` 持久化，默认 `false`。 */
    bindAudioStorage?: boolean | fl.audio.AudioStorageBindingOptions;

    /** 可选跨宿主 HTTP 传输后端（用于注入小游戏 `wx.request` 或 Godot HTTP 桥接）。 */
    httpTransportBackend?: fl.http.IHttpTransportBackend;

    /** 可选全局默认网络 Socket 工厂（用于注入 GodotJS WebSocket / TCP / KCP 或小游戏 Socket）。 */
    networkSocketFactory?: fl.net.NetSocketFactory;
}

/** Godot 实体分组启动描述。 */
export interface GodotEntityGroupBootstrapOptions {
    /** 实体分组名称。 */
    name: string;

    /** 当前实体分组宿主根节点。 */
    root?: Object;

    /** 当前实体分组自定义辅助器。 */
    helper?: fl.Entity.IEntityGroupHelper;

    /** 实体实例对象池自动释放间隔。 */
    instanceAutoReleaseInterval?: number;

    /** 实体实例对象池容量。 */
    instanceCapacity?: number;

    /** 实体实例对象池过期时间。 */
    instanceExpireTime?: number;

    /** 实体实例对象池优先级。 */
    instancePriority?: number;
}

/**
 * Godot 一键 bootstrap 参数。
 * 在 helper 绑定基础上，补齐商业 UI 五层、实体分组、可选按需 RuntimeProfiler 与可选网络通道。
 */
export interface GodotFrameworkBootstrapOptions<
    TProfiler extends IBootstrappedRuntimeProfiler = IBootstrappedRuntimeProfiler
> extends GodotFrameworkAdapterOptions {
    /** 兼容旧版的 UI 根，等同于 PageRoot。 */
    uiRoot?: Object;

    /** Page 层宿主根。 */
    pageRoot?: Object;

    /** HUD 层宿主根。未传时复用 PageRoot。 */
    hudRoot?: Object;

    /** Popup 层宿主根。未传时复用 PageRoot。 */
    popupRoot?: Object;

    /** Overlay 层宿主根。未传时复用 PopupRoot。 */
    overlayRoot?: Object;

    /** Toast 层宿主根。未传时复用 OverlayRoot。 */
    toastRoot?: Object;

    /** 兼容旧版的默认 UI 分组名称，等同于 Page 分组。 */
    uiGroupName?: string;

    /** Page 分组名称。 */
    pageGroupName?: string;

    /** HUD 分组名称。 */
    hudGroupName?: string;

    /** Popup 分组名称。 */
    popupGroupName?: string;

    /** Overlay 分组名称。 */
    overlayGroupName?: string;

    /** Toast 分组名称。 */
    toastGroupName?: string;

    /** Entity 分组名称。 */
    entityGroupName?: string;

    /** 兼容旧版的 Page 分组 helper。 */
    uiGroupHelper?: fl.ui.IUIGroupHelper;

    /** Page 分组 helper。 */
    pageGroupHelper?: fl.ui.IUIGroupHelper;

    /** HUD 分组 helper。 */
    hudGroupHelper?: fl.ui.IUIGroupHelper;

    /** Popup 分组 helper。 */
    popupGroupHelper?: fl.ui.IUIGroupHelper;

    /** Overlay 分组 helper。 */
    overlayGroupHelper?: fl.ui.IUIGroupHelper;

    /** Toast 分组 helper。 */
    toastGroupHelper?: fl.ui.IUIGroupHelper;

    /** 兼容旧版的 Page 分组构造参数。 */
    uiGroupOptions?: Object | GodotUIGroupHelperOptions;

    /** Page 分组构造参数。 */
    pageGroupOptions?: Object | GodotUIGroupHelperOptions;

    /** HUD 分组构造参数。 */
    hudGroupOptions?: Object | GodotUIGroupHelperOptions;

    /** Popup 分组构造参数。 */
    popupGroupOptions?: Object | GodotUIGroupHelperOptions;

    /** Overlay 分组构造参数。 */
    overlayGroupOptions?: Object | GodotUIGroupHelperOptions;

    /** Toast 分组构造参数。 */
    toastGroupOptions?: Object | GodotUIGroupHelperOptions;

    /** Entity 分组 helper。未传时使用 `GodotEntityGroupHelper`。 */
    entityGroupHelper?: fl.Entity.IEntityGroupHelper;

    /** 默认实体分组宿主根对象。 */
    entityGroupRoot?: Object;

    /** Entity 分组列表。未传时使用兼容旧版的单默认分组。 */
    entityGroups?: GodotEntityGroupBootstrapOptions[];

    /** 网络通道辅助器。未传时不自动创建网络通道。 */
    networkChannelHelper?: fl.net.INetChannelHelper;

    /** 网络通道编号。 */
    networkChannelId?: number;

    /** RPC 超时时间，单位毫秒。 */
    networkRpcTimeout?: number;

    /** 网络通道底层传输配置（支持 `"packet"` / `"stream"` 粘包拆包模式及通道级 `socketFactory`）。 */
    networkChannelOptions?: fl.net.NetChannelCreateOptions;

    /**
     * 可选按需挂载的 RuntimeProfiler 实例或工厂（来自 `fl-framework/profiler`）。
     * 小游戏精简包未加载 `fl-framework/profiler` 时保持为 `null`，避免把重型调试器打进首包。
     */
    profilerModule?: TProfiler | (() => TProfiler | null) | false | null;

    /** 实体对象池自动释放间隔。 */
    entityInstanceAutoReleaseInterval?: number;

    /** 实体对象池容量。 */
    entityInstanceCapacity?: number;

    /** 实体对象池过期时间。 */
    entityInstanceExpireTime?: number;

    /** 实体对象池优先级。 */
    entityInstancePriority?: number;
}

/** Godot bootstrap 完成后的框架上下文。 */
export interface GodotFrameworkContext<
    TProfiler extends IBootstrappedRuntimeProfiler = IBootstrappedRuntimeProfiler
> {
    /** 资源模块。 */
    assetModule: fl.asset.FLAssetModule;

    /** 对象池模块。 */
    objectPoolModule: fl.objectPool.FLObjectPoolModule;

    /** UI 模块。 */
    uiModule: fl.ui.UIModule;

    /** 实体模块。 */
    entityModule: fl.Entity.EntityModule;

    /** 网络模块。 */
    networkModule: fl.net.NetworkModule;

    /** HTTP 模块。 */
    httpModule: fl.http.HttpModule;

    /**
     * 按需挂载的 RuntimeProfiler 模块；在未引入 `fl-framework/profiler` 的精简构建中为 `null`。
     */
    profilerModule: TProfiler | null;

    /** 分级本地存储模块。 */
    storageModule: fl.storage.StorageModule;

    /** 受控帧定时器模块。 */
    timerModule: fl.timer.TimerModule;

    /** 跨引擎音频管理模块。 */
    audioModule: fl.audio.AudioModule;
}

/**
 * Godot 运行时框架驱动器。
 * 用于把 bootstrap / update / shutdown 封装成统一生命周期入口。
 */
export class GodotFrameworkDriver<
    TProfiler extends IBootstrappedRuntimeProfiler = IBootstrappedRuntimeProfiler
> {
    private _context: GodotFrameworkContext<TProfiler> | null = null;

    /** 当前驱动器持有的框架上下文。 */
    public get context(): GodotFrameworkContext<TProfiler> | null {
        return this._context;
    }

    /** 是否已经完成 bootstrap。 */
    public get hasBootstrapped(): boolean {
        return this._context != null;
    }

    /**
     * 启动 Godot 版本框架。
     * @param options Godot bootstrap 参数。
     * @returns 启动后的框架上下文。
     */
    public bootstrap(options: GodotFrameworkBootstrapOptions<TProfiler>): GodotFrameworkContext<TProfiler> {
        this._context = bootstrapGodotFramework(options);
        return this._context;
    }

    /**
     * 驱动框架更新。
     * @param elapseSeconds 逻辑流逝时间，单位秒。
     * @param realElapseSeconds 真实流逝时间，单位秒；未传时等于 `elapseSeconds`。
     */
    public update(elapseSeconds: number, realElapseSeconds = elapseSeconds): void {
        fl.FLFrameworkLaunch.update(elapseSeconds, realElapseSeconds);
    }

    /** 关闭框架并清空驱动器上下文。 */
    public shutdown(): void {
        try {
            fl.FLFrameworkLaunch.shutdown();
        } finally {
            this._context = null;
        }
    }
}

/**
 * 绑定 Godot 适配层辅助器到框架模块。
 * 该接口只负责宿主桥接装配，不负责 UI 分组、实体分组或网络通道创建。
 * @param options Godot 宿主桥接参数。
 */
export function bindGodotFrameworkAdapters(options: GodotFrameworkAdapterOptions): void {
    if (options.hostBindings) {
        configureGodotHostBindings(options.hostBindings);
    }

    const assetModule = fl.FLFrameworkLaunch.getModule(fl.asset.FLAssetModule);
    const uiModule = fl.FLFrameworkLaunch.getModule(fl.ui.UIModule);
    const entityModule = fl.FLFrameworkLaunch.getModule(fl.Entity.EntityModule);
    const objectPoolModule = fl.FLFrameworkLaunch.getModule(fl.objectPool.FLObjectPoolModule);

    assetModule.addLoadAssetAgentHelper(options.assetHelper);
    const maybeBindableAssetHelper = options.assetHelper as unknown as {
        bindAssetModule?: (mod: fl.asset.IFLAssetModule) => void;
    };
    if (typeof maybeBindableAssetHelper.bindAssetModule === "function") {
        maybeBindableAssetHelper.bindAssetModule(assetModule);
    }
    if (options.assetReleaseBackend !== undefined) {
        assetModule.setReleaseBackend(options.assetReleaseBackend);
    } else {
        assetModule.setReleaseBackend(new GodotAssetReleaseBackend(options.assetReleaseBackendOptions));
    }

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule);
    uiModule.setUICtrlHelper(options.uiCtrlHelper);

    entityModule.setObjectPoolManager(objectPoolModule);
    entityModule.setFLAssetManager(assetModule);
    entityModule.setEntityHelper(options.entityHelper);

    if (options.localizationHelper) {
        const localizationModule = fl.FLFrameworkLaunch.getModule(fl.localization.LocalizationModule);
        localizationModule.setLocalizationHelper(options.localizationHelper);
    }

    if (options.storageBackend) {
        const storageModule = fl.FLFrameworkLaunch.getModule(fl.storage.StorageModule);
        storageModule.setBackend(options.storageBackend);
    }

    if (options.audioBackend) {
        const audioModule = fl.FLFrameworkLaunch.getModule(fl.audio.AudioModule);
        audioModule.setBackend(options.audioBackend);
    }

    if (options.bindAudioStorage) {
        const storageModule = fl.FLFrameworkLaunch.getModule(fl.storage.StorageModule);
        const audioModule = fl.FLFrameworkLaunch.getModule(fl.audio.AudioModule);
        audioModule.bindStorage(
            storageModule,
            typeof options.bindAudioStorage === "object" ? options.bindAudioStorage : undefined
        );
    }

    if (options.httpTransportBackend) {
        const httpModule = fl.FLFrameworkLaunch.getModule(fl.http.HttpModule);
        httpModule.setTransportBackend(options.httpTransportBackend);
    }

    if (options.networkSocketFactory) {
        const networkModule = fl.FLFrameworkLaunch.getModule(fl.net.NetworkModule);
        networkModule.setSocketFactory(options.networkSocketFactory);
    }
}

/**
 * 使用 Godot 适配层一键完成框架启动与模块装配。
 * @param options Godot bootstrap 参数。
 * @returns 启动后的模块上下文。
 */
export function bootstrapGodotFramework<
    TProfiler extends IBootstrappedRuntimeProfiler = IBootstrappedRuntimeProfiler
>(options: GodotFrameworkBootstrapOptions<TProfiler>): GodotFrameworkContext<TProfiler> {
    validateGodotFrameworkAdapterOptions(options);

    const assetModule = fl.FLFrameworkLaunch.getModule(fl.asset.FLAssetModule);
    const objectPoolModule = fl.FLFrameworkLaunch.getModule(fl.objectPool.FLObjectPoolModule);
    const uiModule = fl.FLFrameworkLaunch.getModule(fl.ui.UIModule);
    const entityModule = fl.FLFrameworkLaunch.getModule(fl.Entity.EntityModule);
    const networkModule = fl.FLFrameworkLaunch.getModule(fl.net.NetworkModule);
    const httpModule = fl.FLFrameworkLaunch.getModule(fl.http.HttpModule);
    const storageModule = fl.FLFrameworkLaunch.getModule(fl.storage.StorageModule);
    const timerModule = fl.FLFrameworkLaunch.getModule(fl.timer.TimerModule);
    const audioModule = fl.FLFrameworkLaunch.getModule(fl.audio.AudioModule);
    const profilerModule = resolveBootstrappedRuntimeProfiler<TProfiler>(options.profilerModule);

    const hasBootstrappedState = uiModule.uiGroupCount > 0
        || entityModule.entityGroupCount > 0
        || networkModule.channelCount > 0
        || assetModule.hasLoadAssetAgentHelper();
    if (hasBootstrappedState) {
        throw new FlFrameworkException("Godot framework has already been bootstrapped. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.");
    }

    const pageRoot = options.pageRoot
        ?? options.uiRoot
        ?? resolveGroupHostRoot(options.pageGroupOptions ?? options.uiGroupOptions);
    const hudRoot = options.hudRoot
        ?? resolveGroupHostRoot(options.hudGroupOptions)
        ?? pageRoot;
    const popupRoot = options.popupRoot
        ?? resolveGroupHostRoot(options.popupGroupOptions)
        ?? pageRoot;
    const overlayRoot = options.overlayRoot
        ?? resolveGroupHostRoot(options.overlayGroupOptions)
        ?? popupRoot;
    const toastRoot = options.toastRoot
        ?? resolveGroupHostRoot(options.toastGroupOptions)
        ?? overlayRoot;

    const pageGroupName = options.pageGroupName ?? options.uiGroupName ?? "Page";
    const hudGroupName = options.hudGroupName ?? "HUD";
    const popupGroupName = options.popupGroupName ?? "Popup";
    const overlayGroupName = options.overlayGroupName ?? "Overlay";
    const toastGroupName = options.toastGroupName ?? "Toast";

    const uiGroupDefinitions = [
        {
            name: pageGroupName,
            helper: options.pageGroupHelper ?? options.uiGroupHelper,
            options: options.pageGroupOptions ?? options.uiGroupOptions,
            root: pageRoot,
            depth: 0
        },
        {
            name: hudGroupName,
            helper: options.hudGroupHelper,
            options: options.hudGroupOptions,
            root: hudRoot,
            depth: 100
        },
        {
            name: popupGroupName,
            helper: options.popupGroupHelper,
            options: options.popupGroupOptions,
            root: popupRoot,
            depth: 200
        },
        {
            name: overlayGroupName,
            helper: options.overlayGroupHelper,
            options: options.overlayGroupOptions,
            root: overlayRoot,
            depth: 300
        },
        {
            name: toastGroupName,
            helper: options.toastGroupHelper,
            options: options.toastGroupOptions,
            root: toastRoot,
            depth: 400
        }
    ];

    const uniqueGroupNames = new Set(uiGroupDefinitions.map((item) => item.name));
    if (uniqueGroupNames.size !== uiGroupDefinitions.length) {
        throw new FlFrameworkException("Godot UI group names must be unique across Page, HUD, Popup, Overlay and Toast layers.");
    }

    const entityGroupDefinitions = resolveEntityGroupDefinitions(options);
    const uniqueEntityGroupNames = new Set(entityGroupDefinitions.map((item) => item.name));
    if (uniqueEntityGroupNames.size !== entityGroupDefinitions.length) {
        throw new FlFrameworkException("Godot entity group names must be unique.");
    }

    const networkChannelId = options.networkChannelId ?? 1;
    const networkRpcTimeout = options.networkRpcTimeout ?? 10000;
    if (options.networkChannelHelper && networkModule.hasNetChannel(networkChannelId)) {
        throw new FlFrameworkException(`Godot network channel ${networkChannelId} already exists. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.`);
    }

    bindGodotFrameworkAdapters(options);

    for (const group of uiGroupDefinitions) {
        const helper = group.helper ?? new GodotUIGroupHelper(resolveGroupOptions(group.options, group.root));
        if (!uiModule.addUIGroup(group.name, helper, group.depth)) {
            throw new FlFrameworkException(`Godot UI group ${group.name} already exists. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.`);
        }
    }

    for (const group of entityGroupDefinitions) {
        if (!entityModule.addEntityGroup(
            group.name,
            group.instanceAutoReleaseInterval ?? options.entityInstanceAutoReleaseInterval ?? 60,
            group.instanceCapacity ?? options.entityInstanceCapacity ?? 64,
            group.instanceExpireTime ?? options.entityInstanceExpireTime ?? 120,
            group.instancePriority ?? options.entityInstancePriority ?? 0,
            group.helper ?? new GodotEntityGroupHelper(group.root)
        )) {
            throw new FlFrameworkException(`Godot entity group ${group.name} already exists. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.`);
        }
    }

    if (options.networkChannelHelper) {
        networkModule.createNetChannel(
            networkChannelId,
            options.networkChannelHelper,
            networkRpcTimeout,
            options.networkChannelOptions
        );
    }

    return {
        assetModule,
        objectPoolModule,
        uiModule,
        entityModule,
        networkModule,
        httpModule,
        profilerModule,
        storageModule,
        timerModule,
        audioModule
    };
}

function validateGodotFrameworkAdapterOptions(options: GodotFrameworkAdapterOptions): void {
    if (!options.assetHelper) {
        throw new FlFrameworkException("Godot assetHelper is invalid.");
    }
    if (!options.uiCtrlHelper) {
        throw new FlFrameworkException("Godot uiCtrlHelper is invalid.");
    }
    if (!options.entityHelper) {
        throw new FlFrameworkException("Godot entityHelper is invalid.");
    }
}

function resolveEntityGroupDefinitions(options: GodotFrameworkBootstrapOptions): GodotEntityGroupBootstrapOptions[] {
    if (options.entityGroups?.length) {
        return options.entityGroups;
    }

    return [{
        name: options.entityGroupName ?? "Entity",
        root: options.entityGroupRoot,
        helper: options.entityGroupHelper,
        instanceAutoReleaseInterval: options.entityInstanceAutoReleaseInterval,
        instanceCapacity: options.entityInstanceCapacity,
        instanceExpireTime: options.entityInstanceExpireTime,
        instancePriority: options.entityInstancePriority
    }];
}

function resolveGroupHostRoot(options?: Object | GodotUIGroupHelperOptions): Object | undefined {
    if (isGodotUIGroupHelperOptions(options)) {
        return options.hostRoot;
    }

    return options;
}

function resolveGroupOptions(options: Object | GodotUIGroupHelperOptions | undefined, root: Object | undefined): Object | GodotUIGroupHelperOptions | undefined {
    if (isGodotUIGroupHelperOptions(options)) {
        return {
            ...options,
            hostRoot: options.hostRoot ?? root
        };
    }

    if (options) {
        return options;
    }

    return root ? { hostRoot: root } : undefined;
}

function isGodotUIGroupHelperOptions(value: unknown): value is GodotUIGroupHelperOptions {
    return typeof value === "object"
        && value != null
        && ("hostRoot" in value || "setDepth" in value);
}
