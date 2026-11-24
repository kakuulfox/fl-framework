import { asset, audio, Entity, net, objectPool, storage, timer, ui } from "../../src/fl-framework-core";
import { CocosAudioBackendOptions } from "./audio/cocos-audio-backend";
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
import { CocosLocalStorageBackendOptions } from "./storage/cocos-local-storage-backend";
import { CocosUICtrl } from "./ui/cocos-ui-ctrl";
import { closeTopmostResponsiveCocosUI, findTopmostResponsiveCocosUI, resolveCocosUIClosePolicy } from "./ui/cocos-ui-close-helper";
import { CocosUIFreezeBackend, CocosUIFreezeBackendOptions, CocosUIFreezeDisplay, CocosUIFreezeDisplayFactory } from "./ui/cocos-ui-freeze-backend";
import { CocosUICtrlHelper, UIShowConfigRegistry } from "./ui/cocos-ui-ctrl-helper";
import { CocosUIGroupHelper } from "./ui/cocos-ui-group-helper";
import { applyMaskVisual, bindMaskClose, ensureMaskNode } from "./ui/cocos-ui-mask-helper";

/**
 * Cocos 适配器函数门面。
 * 这里只保留可直接调用的桥接函数；热更新相关实现已拆分至按需子路径 `fl-framework/hot-update`。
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
    CocosUIFreezeDisplayFactory,
    CocosLocalStorageBackendOptions,
    CocosAudioBackendOptions
};

export {
    asset,
    audio,
    objectPool,
    ui,
    Entity,
    net,
    storage,
    timer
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
export * from "./ui/cocos-virtual-list-adapter";
export * from "./entity/cocos-entity";
export * from "./entity/cocos-entity-helper";
export * from "./entity/cocos-entity-group-helper";
export * from "./network/cocos-network-channel-helper";
export * from "./storage/cocos-local-storage-backend";
export * from "./audio/cocos-audio-backend";
export * from "../common/asset-address-resolver";
