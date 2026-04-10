import { Component, Node } from "cc";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import { asset, Entity, FLFrameworkLaunch, net, objectPool, ui } from "../../../src/fl-framework-core";
import { CocosAssetReleaseBackend, CocosAssetReleaseBackendOptions } from "../asset/cocos-asset-release-backend";
import { CocosAssetScopeComponent } from "../asset/cocos-asset-scope-component";
import { CocosAssetAddressResolver, CocosAssetHelper, CocosBundleResolver } from "../asset/cocos-asset-helper";
import { CocosEntityGroupHelper } from "../entity/cocos-entity-group-helper";
import { CocosEntityHelper, EntityPrefabRegistry } from "../entity/cocos-entity-helper";
import { CocosNetworkChannelHelper, NetworkCodec } from "../network/cocos-network-channel-helper";
import { CocosUIFreezeBackend, CocosUIFreezeBackendOptions } from "../ui/cocos-ui-freeze-backend";
import { CocosUICtrlHelper, UIShowConfigRegistry } from "../ui/cocos-ui-ctrl-helper";
import { CocosUIGroupHelper } from "../ui/cocos-ui-group-helper";

/**
 * Cocos 框架启动参数。
 */
export interface CocosFrameworkBootstrapOptions {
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

    /** UI 显示配置表。 */
    uiConfigs: UIShowConfigRegistry;

    /** 实体预制体配置表。 */
    entityPrefabs: EntityPrefabRegistry;

    /** 自定义网络编解码器。 */
    networkCodec?: NetworkCodec;

    /** 网络通道编号。 */
    networkChannelId?: number;

    /** RPC 超时时间，单位毫秒。 */
    networkRpcTimeout?: number;

    /** bundle 解析函数。 */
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
export interface CocosFrameworkContext {
    /** 资源模块。 */
    assetModule: asset.FLAssetModule;

    /** Cocos 资源辅助器。 */
    assetHelper: CocosAssetHelper;

    /** 对象池模块。 */
    objectPoolModule: objectPool.FLObjectPoolModule;

    /** UI 模块。 */
    uiModule: ui.UIModule;

    /** 实体模块。 */
    entityModule: Entity.EntityModule;

    /** 网络模块。 */
    networkModule: net.NetworkModule;
}

/**
 * 使用 Cocos 适配器完成框架启动与模块装配。
 * @param options 启动参数。
 * @returns 启动后的模块上下文。
 */
export function bootstrapCocosFramework(options: CocosFrameworkBootstrapOptions): CocosFrameworkContext {
    const assetModule = FLFrameworkLaunch.getModule(asset.FLAssetModule);
    const objectPoolModule = FLFrameworkLaunch.getModule(objectPool.FLObjectPoolModule);
    const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
    const entityModule = FLFrameworkLaunch.getModule(Entity.EntityModule);
    const networkModule = FLFrameworkLaunch.getModule(net.NetworkModule);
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
        throw new FlFrameworkException("Cocos UI group names must be unique across Page, HUD, Popup, Overlay and Toast layers.");
    }

    const assetReleaseBackend = options.assetReleaseBackend === undefined
        ? new CocosAssetReleaseBackend(options.assetReleaseBackendOptions)
        : options.assetReleaseBackend;
    assetModule.setReleaseBackend(assetReleaseBackend);

    const assetHelper = new CocosAssetHelper({
        bundleResolver: options.bundleResolver,
        addressResolver: options.assetAddressResolver,
        assetModule
    });
    assetModule.addLoadAssetAgentHelper(assetHelper);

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
    for (const group of uiGroupDefinitions) {
        if (!uiModule.addUIGroup(group.name, new CocosUIGroupHelper(group.root), group.depth)) {
            throw new FlFrameworkException(`Cocos UI group ${group.name} already exists. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.`);
        }
    }

    entityModule.setObjectPoolManager(objectPoolModule);
    entityModule.setFLAssetManager(assetModule);
    entityModule.setEntityHelper(new CocosEntityHelper(options.entityPrefabs));
    if (!entityModule.addEntityGroup(entityGroupName, 60, 64, 120, 0, new CocosEntityGroupHelper(options.entityRoot))) {
        throw new FlFrameworkException(`Cocos entity group ${entityGroupName} already exists. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.`);
    }

    const networkChannelId = options.networkChannelId ?? 1;
    const networkRpcTimeout = options.networkRpcTimeout ?? 10000;
    if (networkModule.hasNetChannel(networkChannelId)) {
        throw new FlFrameworkException(`Cocos network channel ${networkChannelId} already exists. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.`);
    }

    networkModule.createNetChannel(
        networkChannelId,
        new CocosNetworkChannelHelper(options.networkCodec),
        networkRpcTimeout
    );
    CocosAssetScopeComponent.setDefaultAssetHelper(assetHelper);

    return {
        assetModule,
        assetHelper,
        objectPoolModule,
        uiModule,
        entityModule,
        networkModule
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
    public bootstrap(options: CocosFrameworkBootstrapOptions): CocosFrameworkContext {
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
