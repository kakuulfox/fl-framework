import { asset, Entity, net, objectPool, ui } from "../../src/fl-framework-core";
import { CocosAssetReleaseBackend, CocosAssetReleaseBackendOptions, CocosBundleReleaseMode } from "./asset/cocos-asset-release-backend";
import { CocosAssetScopeComponent } from "./asset/cocos-asset-scope-component";
import { CocosAssetHelper, CocosBundleResolver, CocosNodeAssetBindingOptions, CocosRenderAssetBindingOptions } from "./asset/cocos-asset-helper";
import { CocosFrameworkBootstrapOptions, CocosFrameworkContext, CocosFrameworkDriver, bootstrapCocosFramework } from "./bootstrap/cocos-framework-bootstrap";
import { CocosEntity } from "./entity/cocos-entity";
import { CocosEntityGroupHelper } from "./entity/cocos-entity-group-helper";
import { CocosEntityHelper, EntityPrefabConfig, EntityPrefabRegistry } from "./entity/cocos-entity-helper";
import { CocosNetworkChannelHelper, EncodedPacket, JsonNetworkCodec, NetworkCodec } from "./network/cocos-network-channel-helper";
import { CocosUICtrl } from "./ui/cocos-ui-ctrl";
import { CocosUICtrlHelper, UIShowConfigRegistry } from "./ui/cocos-ui-ctrl-helper";
import { CocosUIGroupHelper } from "./ui/cocos-ui-group-helper";

/**
 * Cocos 适配器命名空间。
 * 方便项目侧通过单一对象快速拿到常用启动与辅助类型。
 */
export const cocosAdapter = {
    bootstrapCocosFramework,
    CocosFrameworkDriver,
    CocosAssetHelper,
    CocosAssetReleaseBackend,
    CocosAssetScopeComponent,
    CocosUICtrl,
    CocosUICtrlHelper,
    CocosUIGroupHelper,
    CocosEntity,
    CocosEntityHelper,
    CocosEntityGroupHelper,
    CocosNetworkChannelHelper,
    JsonNetworkCodec
};

export { LogicalAssetAddressResolver } from "../common/asset-address-resolver";

export type {
    CocosFrameworkBootstrapOptions,
    CocosFrameworkContext,
    CocosBundleResolver,
    CocosNodeAssetBindingOptions,
    CocosRenderAssetBindingOptions,
    CocosAssetReleaseBackendOptions,
    CocosBundleReleaseMode,
    UIShowConfigRegistry,
    EntityPrefabConfig,
    EntityPrefabRegistry,
    NetworkCodec,
    EncodedPacket
};

export {
    asset,
    objectPool,
    ui,
    Entity,
    net
};

export * from "./bootstrap/cocos-framework-bootstrap";
export * from "./asset/cocos-asset-release-backend";
export * from "./asset/cocos-asset-scope-component";
export * from "./asset/cocos-asset-helper";
export * from "./ui/cocos-ui-ctrl";
export * from "./ui/cocos-ui-ctrl-helper";
export * from "./ui/cocos-ui-group-helper";
export * from "./entity/cocos-entity";
export * from "./entity/cocos-entity-helper";
export * from "./entity/cocos-entity-group-helper";
export * from "./network/cocos-network-channel-helper";
export * from "../common/asset-address-resolver";
