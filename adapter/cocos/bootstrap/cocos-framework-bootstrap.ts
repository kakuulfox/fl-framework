import { Camera, Canvas, Component, Layers, Node, UITransform, view } from "cc";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import { FLLogger } from "../../../src/base/fl-logger";
import {
    IBootstrappedRuntimeProfiler,
    resolveBootstrappedRuntimeProfiler
} from "../../../src/base/fl-runtime-profiler-trace";
import { asset, audio, Entity, FLFrameworkLaunch, http, net, objectPool, storage, timer, ui } from "../../../src/fl-framework-core";
import { CocosAudioBackend, CocosAudioBackendOptions } from "../audio/cocos-audio-backend";
import { CocosAssetReleaseBackend, CocosAssetReleaseBackendOptions } from "../asset/cocos-asset-release-backend";
import { CocosAssetScopeComponent } from "../asset/cocos-asset-scope-component";
import { CocosAssetAddressResolver, CocosAssetHelper, CocosBundleResolver } from "../asset/cocos-asset-helper";
import { CocosEntityGroupHelper } from "../entity/cocos-entity-group-helper";
import { CocosEntityHelper, EntityPrefabRegistry } from "../entity/cocos-entity-helper";
import { CocosRuntimeProfilerRenderSampler } from "../diagnostics/cocos-runtime-profiler-sampler";
import { CocosNetworkChannelHelper, NetworkCodec } from "../network/cocos-network-channel-helper";
import { CocosLocalStorageBackend } from "../storage/cocos-local-storage-backend";
import { CocosUIFreezeBackend, CocosUIFreezeBackendOptions } from "../ui/cocos-ui-freeze-backend";
import { CocosUICtrlHelper, UIShowConfigRegistry } from "../ui/cocos-ui-ctrl-helper";
import { CocosUIGroupHelper } from "../ui/cocos-ui-group-helper";

/**
 * Cocos UI 相机默认配置。
 */
export interface CocosUICameraOptions {
    /** UI 相机挂载父节点。未传入时优先使用 Canvas 父节点，否则回退到 Canvas 自身。 */
    hostRoot?: Node;

    /** UI 相机节点名称。用于复用或自动创建默认 UICamera 节点。 */
    nodeName?: string;

    /** UI 相机节点的默认 Z 轴位置。 */
    zPosition?: number;

    /** UI 相机渲染优先级。 */
    priority?: number;

    /** UI 相机可见层掩码。 */
    visibility?: number;

    /** UI 相机清屏标记。 */
    clearFlags?: number;

    /** UI 相机正交高度。未传入时按 Canvas 或设计分辨率自动推导。 */
    orthoHeight?: number;

    /** UI 相机近裁剪面。 */
    near?: number;

    /** UI 相机远裁剪面。 */
    far?: number;
}

/**
 * Cocos 框架启动参数。
 */
export interface CocosFrameworkBootstrapOptions<
    TProfiler extends IBootstrappedRuntimeProfiler = IBootstrappedRuntimeProfiler
> {
    /** 兼容旧版的 UI 根节点，等同于 PageRoot。 */
    uiRoot: Node;

    /** Page 层根节点。未传入时默认复用 `uiRoot`。 */
    pageRoot?: Node;

    /** HUD 层根节点。未传入时默认复用 `pageRoot`。 */
    hudRoot?: Node;

    /** 弹窗根节点。未传入时默认复用 `pageRoot`。 */
    popupRoot?: Node;

    /** Overlay 层根节点。未传入时默认复用 `popupRoot`。 */
    overlayRoot?: Node;

    /** Toast 层根节点。未传入时默认复用 `overlayRoot`。 */
    toastRoot?: Node;

    /** Freeze 替身根节点。未传入时由 Cocos freeze backend 挂到 `overlayRoot` 之下。 */
    uiFreezeRoot?: Node;

    /** 实体根节点。 */
    entityRoot: Node;

    /** UI 控制器显示配置表。 */
    uiConfigs: UIShowConfigRegistry;

    /** 实体预制体注册表。 */
    entityPrefabs: EntityPrefabRegistry;

    /** 自定义网络编解码器。 */
    networkCodec?: NetworkCodec;

    /** 网络通道编号。 */
    networkChannelId?: number;

    /** RPC 超时时间，单位毫秒。 */
    networkRpcTimeout?: number;

    /** 网络通道底层传输配置（如小游戏 `wx.connectSocket` 或流式 TCP/KCP 分帧）。 */
    networkChannelOptions?: net.NetChannelCreateOptions;

    /** 全局默认网络 Socket 工厂。 */
    networkSocketFactory?: net.NetSocketFactory;

    /** 可选跨宿主 HTTP 传输后端（如小游戏 `wx.request` / `tt.request`）。 */
    httpTransportBackend?: http.IHttpTransportBackend;

    /**
     * 可选按需挂载的 RuntimeProfiler 实例或工厂（来自 `fl-framework/profiler`）。
     * 未传入且未开启全局默认解析器时保持为 `null`，避免把 250KB+ 调试器打入小游戏主包。
     */
    profilerModule?: TProfiler | (() => TProfiler | null) | false | null;

    /** Bundle 解析函数。 */
    bundleResolver?: CocosBundleResolver;

    /** 统一资源地址解析器。 */
    assetAddressResolver?: CocosAssetAddressResolver;

    /** 自定义资源释放后端。传入 `null` 表示禁用默认 Cocos 引用计数后端。 */
    assetReleaseBackend?: asset.IAssetReleaseBackend | null;

    /** 默认 Cocos 资源释放后端配置。 */
    assetReleaseBackendOptions?: CocosAssetReleaseBackendOptions;

    /** 自定义 UI freeze 后端。传入 `null` 表示禁用默认 Cocos freeze backend。 */
    uiFreezeBackend?: ui.IUIFreezeBackend | null;

    /** 默认 Cocos UI freeze 后端配置。 */
    uiFreezeBackendOptions?: CocosUIFreezeBackendOptions;

    /** 自定义本地存储后端。未传时使用 Cocos sys.localStorage；传入 null 表示保留模块默认后端。 */
    storageBackend?: storage.IStorageBackend | null;

    /** 自定义音频后端。传入 `null` 表示保留默认 `NullAudioBackend`；未传时默认挂载 `CocosAudioBackend`。 */
    audioBackend?: audio.IAudioBackend | null;

    /** 默认 `CocosAudioBackend` 创建参数。 */
    audioBackendOptions?: CocosAudioBackendOptions;

    /** 是否自动将 `AudioModule` 音量/静音设置绑定到 `StorageModule`，默认 `false`。 */
    bindAudioStorage?: boolean | audio.AudioStorageBindingOptions;

    /** 业务侧显式提供的 UI 相机。传入 `null` 表示禁用框架自动接管。 */
    uiCamera?: Camera | null;

    /** 是否在检测到 Canvas 时自动创建并绑定 UI 相机。默认开启。 */
    autoCreateUICamera?: boolean;

    /** 默认 UI 相机创建配置。 */
    uiCameraOptions?: CocosUICameraOptions;

    /** 兼容旧版的默认 UI 分组名称，等同于 Page 组。 */
    uiGroupName?: string;

    /** 默认 Page 分组名称。 */
    pageGroupName?: string;

    /** 默认 HUD 分组名称。 */
    hudGroupName?: string;

    /** 默认弹窗分组名称。 */
    popupGroupName?: string;

    /** 默认 Overlay 分组名称。 */
    overlayGroupName?: string;

    /** 默认 Toast 分组名称。 */
    toastGroupName?: string;

    /** 默认实体分组名称。 */
    entityGroupName?: string;
}

/**
 * Cocos 框架上下文。
 */
export interface CocosFrameworkContext<
    TProfiler extends IBootstrappedRuntimeProfiler = IBootstrappedRuntimeProfiler
> {
    /** 资源模块实例。 */
    assetModule: asset.FLAssetModule;

    /** Cocos 资源辅助器实例。 */
    assetHelper: CocosAssetHelper;

    /** 对象池模块实例。 */
    objectPoolModule: objectPool.FLObjectPoolModule;

    /** UI 模块实例。 */
    uiModule: ui.UIModule;

    /** 当前框架上下文绑定的 UI 相机。 */
    uiCamera: Camera | null;

    /** 实体模块实例。 */
    entityModule: Entity.EntityModule;

    /** 网络模块实例。 */
    networkModule: net.NetworkModule;

    /** HTTP 模块实例。 */
    httpModule: http.HttpModule;

    /**
     * 按需挂载的运行时 Profiler 模块实例；未启用 `fl-framework/profiler` 时为 `null`。
     */
    profilerModule: TProfiler | null;

    /** 分级本地存储模块实例。 */
    storageModule: storage.StorageModule;

    /** 受控帧定时器模块实例。 */
    timerModule: timer.TimerModule;

    /** 跨引擎音频管理模块实例。 */
    audioModule: audio.AudioModule;
}

function tryGetComponent<T>(node: unknown, componentType: new (...args: any[]) => T): T | null {
    if (!node || typeof (node as { getComponent?: unknown }).getComponent !== "function") {
        return null;
    }

    return ((node as { getComponent(type: new (...args: any[]) => T): T | null }).getComponent(componentType)) ?? null;
}

function tryAddComponent<T>(node: unknown, componentType: new (...args: any[]) => T): T | null {
    if (!node || typeof (node as { addComponent?: unknown }).addComponent !== "function") {
        return null;
    }

    return ((node as { addComponent(type: new (...args: any[]) => T): T }).addComponent(componentType)) ?? null;
}

function resolveCanvasFromNode(startNode: Node | null | undefined): Canvas | null {
    let current: unknown = startNode ?? null;
    while (current) {
        const canvas = tryGetComponent(current, Canvas);
        if (canvas) {
            return canvas;
        }
        current = (current as { parent?: unknown }).parent ?? null;
    }

    return null;
}

function resolveUICameraOrthoHeight(canvas: Canvas, explicitOrthoHeight?: number): number {
    if (typeof explicitOrthoHeight === "number" && explicitOrthoHeight > 0) {
        return explicitOrthoHeight;
    }

    const transform = tryGetComponent(canvas.node, UITransform);
    const canvasHeight = transform?.contentSize?.height;
    if (typeof canvasHeight === "number" && canvasHeight > 0) {
        return canvasHeight * 0.5;
    }

    const designSize = view.getDesignResolutionSize();
    if (designSize.height > 0) {
        return designSize.height * 0.5;
    }

    return view.getVisibleSize().height * 0.5;
}

function createOrBindUICamera(canvas: Canvas | null, options: CocosFrameworkBootstrapOptions<any>): Camera | null {
    if (Object.prototype.hasOwnProperty.call(options, "uiCamera")) {
        const explicitCamera = options.uiCamera ?? null;
        if (canvas) {
            canvas.cameraComponent = explicitCamera;
        }

        if (explicitCamera) {
            FLLogger.info("[framework][cocos] ui camera provided by caller");
        } else {
            FLLogger.info("[framework][cocos] ui camera explicitly disabled by caller");
        }
        return explicitCamera;
    }

    if (!canvas) {
        FLLogger.warn("[framework][cocos] ui camera skipped because no Canvas was found from ui roots");
        return null;
    }

    if (options.autoCreateUICamera === false) {
        FLLogger.info("[framework][cocos] ui camera auto creation disabled");
        return canvas.cameraComponent ?? null;
    }

    if (canvas.cameraComponent) {
        FLLogger.info("[framework][cocos] reuse existing canvas ui camera");
        return canvas.cameraComponent;
    }

    const cameraOptions = options.uiCameraOptions;
    const hostRoot = cameraOptions?.hostRoot ?? canvas.node.parent ?? canvas.node;
    const nodeName = cameraOptions?.nodeName ?? "UICamera";
    const cameraNode = hostRoot.getChildByName(nodeName) ?? new Node(nodeName);
    if (!cameraNode.parent) {
        hostRoot.addChild(cameraNode);
    }

    cameraNode.layer = Layers.Enum.UI_2D;
    cameraNode.setPosition(0, 0, cameraOptions?.zPosition ?? 1000);

    const camera = tryGetComponent(cameraNode, Camera) ?? tryAddComponent(cameraNode, Camera);
    if (!camera) {
        FLLogger.warn("[framework][cocos] ui camera skipped because camera component could not be created");
        return null;
    }

    camera.priority = cameraOptions?.priority ?? 100;
    camera.visibility = cameraOptions?.visibility ?? Layers.BitMask.UI_2D;
    camera.clearFlags = cameraOptions?.clearFlags ?? Camera.ClearFlag.DEPTH_ONLY;
    camera.projection = Camera.ProjectionType.ORTHO;
    camera.orthoHeight = resolveUICameraOrthoHeight(canvas, cameraOptions?.orthoHeight);
    camera.near = cameraOptions?.near ?? 1;
    camera.far = cameraOptions?.far ?? 2000;

    canvas.cameraComponent = camera;
    FLLogger.info("[framework][cocos] ui camera ready");
    return camera;
}

/**
 * 从 Cocos 框架上下文中读取 UI 相机。
 */
export function getCocosFrameworkUICamera(context: CocosFrameworkContext<any> | null | undefined): Camera | null {
    return context?.uiCamera ?? null;
}

/**
 * 使用 Cocos 适配器完成框架启动与模块装配。
 * @param options 启动参数。
 * @returns 启动后的模块上下文。
 */
export function bootstrapCocosFramework<
    TProfiler extends IBootstrappedRuntimeProfiler = IBootstrappedRuntimeProfiler
>(options: CocosFrameworkBootstrapOptions<TProfiler>): CocosFrameworkContext<TProfiler> {
    FLLogger.info("[framework][cocos] bootstrap begin");
    const assetModule = FLFrameworkLaunch.getModule(asset.FLAssetModule);
    const objectPoolModule = FLFrameworkLaunch.getModule(objectPool.FLObjectPoolModule);
    const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
    const entityModule = FLFrameworkLaunch.getModule(Entity.EntityModule);
    const networkModule = FLFrameworkLaunch.getModule(net.NetworkModule);
    const httpModule = FLFrameworkLaunch.getModule(http.HttpModule);
    const storageModule = FLFrameworkLaunch.getModule(storage.StorageModule);
    const timerModule = FLFrameworkLaunch.getModule(timer.TimerModule);
    const audioModule = FLFrameworkLaunch.getModule(audio.AudioModule);
    const profilerModule = resolveBootstrappedRuntimeProfiler<TProfiler>(options.profilerModule);
    if (profilerModule) {
        const profilerSampler = new CocosRuntimeProfilerRenderSampler();
        profilerModule.setHostAdapter(profilerSampler);
    }

    const pageRoot = options.pageRoot ?? options.uiRoot;
    const hudRoot = options.hudRoot ?? pageRoot;
    const popupRoot = options.popupRoot ?? pageRoot;
    const overlayRoot = options.overlayRoot ?? popupRoot;
    const toastRoot = options.toastRoot ?? overlayRoot;
    const pageGroupName = options.pageGroupName ?? options.uiGroupName ?? "Page";
    const hudGroupName = options.hudGroupName ?? "HUD";
    const popupGroupName = options.popupGroupName ?? "Popup";
    const overlayGroupName = options.overlayGroupName ?? "Overlay";
    const toastGroupName = options.toastGroupName ?? "Toast";
    const entityGroupName = options.entityGroupName ?? "Entity";
    const hasBootstrappedState = uiModule.uiGroupCount > 0
        || entityModule.entityGroupCount > 0
        || networkModule.channelCount > 0
        || assetModule.hasLoadAssetAgentHelper();

    if (hasBootstrappedState) {
        FLLogger.error("[framework][cocos] bootstrap rejected because framework state is already initialized");
        throw new FlFrameworkException("Cocos framework has already been bootstrapped. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.");
    }

    const uiGroupDefinitions = [
        { name: pageGroupName, root: pageRoot, depth: 0 },
        { name: hudGroupName, root: hudRoot, depth: 100 },
        { name: popupGroupName, root: popupRoot, depth: 200 },
        { name: overlayGroupName, root: overlayRoot, depth: 300 },
        { name: toastGroupName, root: toastRoot, depth: 400 }
    ];
    const uniqueGroupNames = new Set(uiGroupDefinitions.map((item) => item.name));
    if (uniqueGroupNames.size !== uiGroupDefinitions.length) {
        FLLogger.error("[framework][cocos] bootstrap rejected because ui group names are duplicated");
        throw new FlFrameworkException("Cocos UI group names must be unique across Page, HUD, Popup, Overlay and Toast layers.");
    }

    const canvas = resolveCanvasFromNode(pageRoot)
        ?? resolveCanvasFromNode(hudRoot)
        ?? resolveCanvasFromNode(popupRoot)
        ?? resolveCanvasFromNode(overlayRoot)
        ?? resolveCanvasFromNode(toastRoot)
        ?? resolveCanvasFromNode(options.uiRoot);
    const uiCamera = createOrBindUICamera(canvas, options);

    const assetReleaseBackend = options.assetReleaseBackend === undefined
        ? new CocosAssetReleaseBackend(options.assetReleaseBackendOptions)
        : options.assetReleaseBackend;
    assetModule.setReleaseBackend(assetReleaseBackend);
    FLLogger.info("[framework][cocos] asset release backend configured");

    if (options.storageBackend !== null) {
        storageModule.setBackend(options.storageBackend ?? new CocosLocalStorageBackend());
        FLLogger.info("[framework][cocos] storage backend configured");
    }

    if (options.audioBackend !== null) {
        audioModule.setBackend(options.audioBackend ?? new CocosAudioBackend({
            hostRoot: options.audioBackendOptions?.hostRoot ?? pageRoot,
            rootNodeName: options.audioBackendOptions?.rootNodeName,
            maxIdleSources: options.audioBackendOptions?.maxIdleSources
        }));
    }

    if (options.bindAudioStorage) {
        audioModule.bindStorage(
            storageModule,
            typeof options.bindAudioStorage === "object" ? options.bindAudioStorage : undefined
        );
    }

    if (options.httpTransportBackend) {
        httpModule.setTransportBackend(options.httpTransportBackend);
    }

    if (options.networkSocketFactory) {
        networkModule.setSocketFactory(options.networkSocketFactory);
    }

    const assetHelper = new CocosAssetHelper({
        bundleResolver: options.bundleResolver,
        addressResolver: options.assetAddressResolver,
        assetModule
    });
    assetModule.addLoadAssetAgentHelper(assetHelper);
    FLLogger.info("[framework][cocos] asset helper registered");

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule);
    uiModule.setUICtrlHelper(new CocosUICtrlHelper(options.uiConfigs));
    const uiFreezeBackend = options.uiFreezeBackend === undefined
        ? new CocosUIFreezeBackend({
            hostParent: options.uiFreezeBackendOptions?.hostParent ?? overlayRoot,
            freezeRoot: options.uiFreezeRoot ?? options.uiFreezeBackendOptions?.freezeRoot ?? null,
            freezeRootName: options.uiFreezeBackendOptions?.freezeRootName,
            displayFactory: options.uiFreezeBackendOptions?.displayFactory,
            destroyDisplayNodeOnRelease: options.uiFreezeBackendOptions?.destroyDisplayNodeOnRelease
        })
        : options.uiFreezeBackend;
    uiModule.setFreezeBackend(uiFreezeBackend);
    FLLogger.info("[framework][cocos] ui freeze backend configured");
    for (const group of uiGroupDefinitions) {
        if (!uiModule.addUIGroup(group.name, new CocosUIGroupHelper(group.root), group.depth)) {
            FLLogger.error(`[framework][cocos] add ui group failed: ${group.name}`);
            throw new FlFrameworkException(`Cocos UI group ${group.name} already exists. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.`);
        }
        FLLogger.info(`[framework][cocos] ui group ready: ${group.name} (depth=${group.depth})`);
    }

    entityModule.setObjectPoolManager(objectPoolModule);
    entityModule.setFLAssetManager(assetModule);
    entityModule.setEntityHelper(new CocosEntityHelper(options.entityPrefabs));
    if (!entityModule.addEntityGroup(entityGroupName, 60, 64, 120, 0, new CocosEntityGroupHelper(options.entityRoot))) {
        FLLogger.error(`[framework][cocos] add entity group failed: ${entityGroupName}`);
        throw new FlFrameworkException(`Cocos entity group ${entityGroupName} already exists. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.`);
    }
    FLLogger.info(`[framework][cocos] entity group ready: ${entityGroupName}`);

    const networkChannelId = options.networkChannelId ?? 1;
    const networkRpcTimeout = options.networkRpcTimeout ?? 10000;
    if (networkModule.hasNetChannel(networkChannelId)) {
        FLLogger.error(`[framework][cocos] add network channel failed: ${networkChannelId}`);
        throw new FlFrameworkException(`Cocos network channel ${networkChannelId} already exists. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.`);
    }

    networkModule.createNetChannel(
        networkChannelId,
        new CocosNetworkChannelHelper(options.networkCodec),
        networkRpcTimeout,
        options.networkChannelOptions
    );
    CocosAssetScopeComponent.setDefaultAssetHelper(assetHelper);
    FLLogger.info(`[framework][cocos] network channel ready: ${networkChannelId}, rpcTimeout=${networkRpcTimeout}`);
    FLLogger.info("[framework][cocos] bootstrap complete");

    return {
        assetModule,
        assetHelper,
        objectPoolModule,
        uiModule,
        uiCamera,
        entityModule,
        networkModule,
        httpModule,
        profilerModule,
        storageModule,
        timerModule,
        audioModule
    };
}

/**
 * Cocos 场景组件驱动器。
 * 用于把框架 update / shutdown 生命周期接入到 Cocos 组件生命周期。
 */
export class CocosFrameworkDriver extends Component {
    /**
     * 初始化框架。
     * @param options 启动参数。
     * @returns 启动后的模块上下文。
     */
    public bootstrap<TProfiler extends IBootstrappedRuntimeProfiler = IBootstrappedRuntimeProfiler>(
        options: CocosFrameworkBootstrapOptions<TProfiler>
    ): CocosFrameworkContext<TProfiler> {
        return bootstrapCocosFramework(options);
    }

    /**
     * 每帧驱动框架更新。
     * @param deltaTime 帧间隔时间，单位秒。
     */
    override update(deltaTime: number): void {
        FLFrameworkLaunch.update(deltaTime, deltaTime);
    }

    /**
     * 场景销毁时关闭框架。
     */
    protected override onDestroy(): void {
        FLFrameworkLaunch.shutdown();
    }
}
