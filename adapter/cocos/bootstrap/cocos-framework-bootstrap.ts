import { Component, Node } from "cc";
import { asset, Entity, FLFrameworkLaunch, net, objectPool, ui } from "../../../src/fl-framework-core";
import { CocosAssetAddressResolver, CocosAssetHelper, CocosBundleResolver } from "../asset/cocos-asset-helper";
import { CocosEntityGroupHelper } from "../entity/cocos-entity-group-helper";
import { CocosEntityHelper, EntityPrefabRegistry } from "../entity/cocos-entity-helper";
import { CocosNetworkChannelHelper, NetworkCodec } from "../network/cocos-network-channel-helper";
import { CocosUICtrlHelper, UIShowConfigRegistry } from "../ui/cocos-ui-ctrl-helper";
import { CocosUIGroupHelper } from "../ui/cocos-ui-group-helper";

/**
 * Cocos 框架启动参数。
 */
export interface CocosFrameworkBootstrapOptions {
    /** UI 根节点。 */
    uiRoot: Node;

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

    /** 默认 UI 分组名称。 */
    uiGroupName?: string;

    /** 默认弹窗分组名称。 */
    popupGroupName?: string;

    /** 默认实体分组名称。 */
    entityGroupName?: string;
}

/**
 * Cocos 框架上下文。
 */
export interface CocosFrameworkContext {
    /** 资源模块。 */
    assetModule: asset.FLAssetModule;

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

    assetModule.addLoadAssetAgentHelper(new CocosAssetHelper({
        bundleResolver: options.bundleResolver,
        addressResolver: options.assetAddressResolver
    }));

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule);
    uiModule.setUICtrlHelper(new CocosUICtrlHelper(options.uiConfigs));
    uiModule.addUIGroup(options.uiGroupName ?? "UI", new CocosUIGroupHelper(options.uiRoot), 0);
    uiModule.addUIGroup(options.popupGroupName ?? "Popup", new CocosUIGroupHelper(options.uiRoot), 100);

    entityModule.setObjectPoolManager(objectPoolModule);
    entityModule.setFLAssetManager(assetModule);
    entityModule.setEntityHelper(new CocosEntityHelper(options.entityPrefabs));
    entityModule.addEntityGroup(options.entityGroupName ?? "Entity", 60, 64, 120, 0, new CocosEntityGroupHelper(options.entityRoot));

    const networkChannelId = options.networkChannelId ?? 1;
    const networkRpcTimeout = options.networkRpcTimeout ?? 10000;
    if (!networkModule.hasNetChannel(networkChannelId)) {
        networkModule.createNetChannel(
            networkChannelId,
            new CocosNetworkChannelHelper(options.networkCodec),
            networkRpcTimeout
        );
    }

    return {
        assetModule,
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

