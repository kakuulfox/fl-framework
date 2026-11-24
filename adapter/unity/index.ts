import { asset, audio, Entity, net, objectPool, storage, timer, ui } from "../../src/fl-framework-core";
import { LogicalAssetAddressResolver } from "../common/asset-address-resolver";
import {
    ConfigurableUnityAssetBridge,
    DefaultUnityAssetAddressResolver,
    UnityAssetAddressResolver,
    UnityAssetBridge,
    UnityAssetBridgeHooks,
    UnityAssetHelper,
    UnityAssetHelperOptions,
    UnityMissingAssetBridgeContext,
    UnityMissingAssetBridgeMessageFactory,
    UnityResolvedAssetAddress
} from "./asset/unity-asset-helper";
import {
    UnityAssetReleaseBackend,
    UnityAssetReleaseBackendOptions,
    UnityAssetReleaseBridge,
    UnityAssetReleaseBridgeHooks
} from "./asset/unity-asset-release-backend";
import {
    bindUnityFrameworkAdapters,
    bootstrapUnityFramework,
    UnityFrameworkDriver,
    UnityFrameworkAdapterOptions,
    UnityFrameworkBootstrapOptions,
    UnityFrameworkContext
} from "./bootstrap/unity-framework-bootstrap";
import { UnityEntity, UnityEntityHandle } from "./entity/unity-entity";
import { UnityEntityGroupHelper } from "./entity/unity-entity-group-helper";
import { UnityEntityHelper, UnityEntityPrefabConfig, UnityEntityPrefabRegistry } from "./entity/unity-entity-helper";
import { createUnityNetworkChannel } from "./network/unity-network-bootstrap";
import {
    UnityEncodedPacket,
    UnityJsonNetworkCodec,
    UnityNetworkChannelHelper,
    UnityNetworkCodec
} from "./network/unity-network-channel-helper";
import { UnityUICtrl, UnityUIHandle } from "./ui/unity-ui-ctrl";
import { UnityUICtrlHelper, UnityUIShowConfigRegistry } from "./ui/unity-ui-ctrl-helper";
import { UnityUIGroupHelper, UnityUIGroupHelperOptions } from "./ui/unity-ui-group-helper";
import { UnityStorageBackendHooks, UnityStorageBackendOptions } from "./storage/unity-storage-backend";

/**
 * Unity 适配器函数门面。
 * 这里只保留可直接调用的桥接函数。
 */
export const unityAdapter = {
    bindUnityFrameworkAdapters,
    bootstrapUnityFramework,
    createUnityNetworkChannel
};

export { LogicalAssetAddressResolver };

export type {
    UnityResolvedAssetAddress,
    UnityAssetAddressResolver,
    UnityAssetBridge,
    UnityAssetBridgeHooks,
    UnityMissingAssetBridgeContext,
    UnityMissingAssetBridgeMessageFactory,
    UnityAssetHelperOptions,
    UnityAssetReleaseBridge,
    UnityAssetReleaseBridgeHooks,
    UnityAssetReleaseBackendOptions,
    UnityFrameworkAdapterOptions,
    UnityFrameworkBootstrapOptions,
    UnityFrameworkContext,
    UnityEntityHandle,
    UnityEntityPrefabConfig,
    UnityEntityPrefabRegistry,
    UnityEncodedPacket,
    UnityNetworkCodec,
    UnityUIHandle,
    UnityUIShowConfigRegistry,
    UnityUIGroupHelperOptions,
    UnityStorageBackendHooks,
    UnityStorageBackendOptions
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

export * from "./bootstrap/unity-framework-bootstrap";
export * from "./asset/unity-asset-helper";
export * from "./asset/unity-asset-release-backend";
export * from "./ui/unity-ui-ctrl";
export * from "./ui/unity-ui-ctrl-helper";
export * from "./ui/unity-ui-group-helper";
export * from "./entity/unity-entity";
export * from "./entity/unity-entity-helper";
export * from "./entity/unity-entity-group-helper";
export * from "./network/unity-network-channel-helper";
export * from "./network/unity-network-bootstrap";
export * from "./storage/unity-storage-backend";
export * from "../common/asset-address-resolver";
