import { asset, Entity, net, objectPool, ui } from "../../src/fl-framework-core";
import { LogicalAssetAddressResolver } from "../common/asset-address-resolver";
import {
    CocosAssetReleaseBackend,
    CocosAssetReleaseBackendOptions,
    CocosBundleReleaseMode
} from "./asset/cocos-asset-release-backend";
import { CocosAssetScopeComponent } from "./asset/cocos-asset-scope-component";
import {
    CocosAssetAddressResolver,
    CocosAssetHelper,
    CocosBundleResolver,
    CocosNodeAssetBindingOptions,
    CocosRenderAssetBindingOptions
} from "./asset/cocos-asset-helper";
import {
    bootstrapCocosFramework,
    getCocosFrameworkUICamera,
    CocosUICameraOptions,
    CocosFrameworkBootstrapOptions,
    CocosFrameworkContext,
    CocosFrameworkDriver
} from "./bootstrap/cocos-framework-bootstrap";
import { CocosEntity } from "./entity/cocos-entity";
import { CocosEntityGroupHelper } from "./entity/cocos-entity-group-helper";
import { CocosEntityHelper, EntityPrefabConfig, EntityPrefabRegistry } from "./entity/cocos-entity-helper";
import {
    CocosNetworkChannelHelper,
    EncodedPacket,
    JsonNetworkCodec,
    NetworkCodec
} from "./network/cocos-network-channel-helper";
import { CocosUICtrl } from "./ui/cocos-ui-ctrl";
import { closeTopmostResponsiveCocosUI, findTopmostResponsiveCocosUI, resolveCocosUIClosePolicy } from "./ui/cocos-ui-close-helper";
import { CocosUIFreezeBackend, CocosUIFreezeBackendOptions, CocosUIFreezeDisplay, CocosUIFreezeDisplayFactory } from "./ui/cocos-ui-freeze-backend";
import { CocosUICtrlHelper, UIShowConfigRegistry } from "./ui/cocos-ui-ctrl-helper";
import { CocosUIGroupHelper } from "./ui/cocos-ui-group-helper";
import { applyMaskVisual, bindMaskClose, ensureMaskNode } from "./ui/cocos-ui-mask-helper";

/**
 * Cocos adapter function facade.
 * Keep only directly callable bridge functions here.
 */
export const cocosAdapter = {
    bootstrapCocosFramework,
    getCocosFrameworkUICamera,
    resolveCocosUIClosePolicy,
    findTopmostResponsiveCocosUI,
    closeTopmostResponsiveCocosUI,
    ensureMaskNode,
    applyMaskVisual,
    bindMaskClose
};

export { LogicalAssetAddressResolver };

export type {
    CocosUICameraOptions,
    CocosFrameworkBootstrapOptions,
    CocosFrameworkContext,
    CocosBundleResolver,
    CocosAssetAddressResolver,
    CocosNodeAssetBindingOptions,
    CocosRenderAssetBindingOptions,
    CocosAssetReleaseBackendOptions,
    CocosBundleReleaseMode,
    UIShowConfigRegistry,
    EntityPrefabConfig,
    EntityPrefabRegistry,
    NetworkCodec,
    EncodedPacket,
    CocosUIFreezeBackendOptions,
    CocosUIFreezeDisplay,
    CocosUIFreezeDisplayFactory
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
export * from "./diagnostics/cocos-runtime-profiler-sampler";
export * from "./ui/cocos-ui-ctrl";
export * from "./ui/cocos-ui-close-helper";
export * from "./ui/cocos-ui-freeze-backend";
export * from "./ui/cocos-ui-ctrl-helper";
export * from "./ui/cocos-ui-group-helper";
export * from "./ui/cocos-ui-mask-helper";
export * from "./entity/cocos-entity";
export * from "./entity/cocos-entity-helper";
export * from "./entity/cocos-entity-group-helper";
export * from "./network/cocos-network-channel-helper";
export * from "../common/asset-address-resolver";
