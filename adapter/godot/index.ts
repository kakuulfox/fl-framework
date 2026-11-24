import { asset, audio, Entity, http, net, objectPool, storage, timer, ui } from "../../src/fl-framework-core";
import { LogicalAssetAddressResolver } from "../common/asset-address-resolver";
import {
    ConfigurableGodotAssetBridge,
    DefaultGodotAssetAddressResolver,
    GodotAssetAddressResolver,
    GodotAssetBridge,
    GodotAssetBridgeHooks,
    GodotAssetHelper,
    GodotAssetHelperOptions,
    DefaultGodotAssetAddressResolverOptions,
    GodotMissingAssetBridgeContext,
    GodotMissingAssetBridgeMessageFactory,
    GodotResolvedAssetAddress
} from "./asset/godot-asset-helper";
import {
    GodotAssetReleaseBackend,
    GodotAssetReleaseBackendOptions,
    GodotAssetReleaseBridge,
    GodotAssetReleaseBridgeHooks
} from "./asset/godot-asset-release-backend";
import type {
    GodotResourceLoaderAssetBridgeOptions,
    GodotResourceLoaderBundleResolver,
    GodotResourceLoaderRemoteLoader,
    GodotResourceTypeHintResolver
} from "./asset/godot-resource-loader-asset-bridge";
import {
    bindGodotFrameworkAdapters,
    bootstrapGodotFramework,
    GodotFrameworkDriver,
    GodotFrameworkAdapterOptions,
    GodotFrameworkBootstrapOptions,
    GodotEntityGroupBootstrapOptions,
    GodotFrameworkContext
} from "./bootstrap/godot-framework-bootstrap";
import { GodotEntity, GodotEntityHandle } from "./entity/godot-entity";
import { GodotEntityGroupHelper } from "./entity/godot-entity-group-helper";
import { GodotEntityHelper, GodotEntityPrefabConfig, GodotEntityPrefabRegistry } from "./entity/godot-entity-helper";
import { createGodotNetworkChannel } from "./network/godot-network-bootstrap";
import {
    GodotEncodedPacket,
    GodotJsonNetworkCodec,
    GodotNetworkChannelHelper,
    GodotNetworkCodec
} from "./network/godot-network-channel-helper";
import { GodotUICtrl, GodotUIHandle } from "./ui/godot-ui-ctrl";
import { GodotUICtrlHelper, GodotUIShowConfigRegistry } from "./ui/godot-ui-ctrl-helper";
import { GodotUIGroupHelper, GodotUIGroupHelperOptions } from "./ui/godot-ui-group-helper";
import { GodotStorageBackendHooks, GodotStorageBackendOptions } from "./storage/godot-storage-backend";
import type {
    GodotAudioBackendHooks,
    GodotAudioParentNodeLike,
    GodotAudioPlayerBackendOptions,
    GodotAudioStreamPlayerLike
} from "./audio/godot-audio-backend";
import type {
    GodotHostBindings,
    GodotMaskHostBindings,
    GodotResourceLoaderHost
} from "./runtime/godot-host-registry";
import type {
    GodotNativeNodeHandleOptions
} from "./runtime/godot-native-node-handle";

/**
 * Godot 适配器函数门面。
 * 这里只保留可直接调用的桥接函数。
 */
export const godotAdapter = {
    bindGodotFrameworkAdapters,
    bootstrapGodotFramework,
    createGodotNetworkChannel
};

export { LogicalAssetAddressResolver };

export type {
    GodotResolvedAssetAddress,
    GodotAssetAddressResolver,
    GodotAssetBridge,
    GodotAssetBridgeHooks,
    GodotMissingAssetBridgeContext,
    GodotMissingAssetBridgeMessageFactory,
    GodotAssetHelperOptions,
    DefaultGodotAssetAddressResolverOptions,
    GodotAssetReleaseBridge,
    GodotAssetReleaseBridgeHooks,
    GodotAssetReleaseBackendOptions,
    GodotResourceLoaderAssetBridgeOptions,
    GodotResourceLoaderBundleResolver,
    GodotResourceLoaderRemoteLoader,
    GodotResourceTypeHintResolver,
    GodotFrameworkAdapterOptions,
    GodotFrameworkBootstrapOptions,
    GodotEntityGroupBootstrapOptions,
    GodotFrameworkContext,
    GodotHostBindings,
    GodotMaskHostBindings,
    GodotResourceLoaderHost,
    GodotNativeNodeHandleOptions,
    GodotEntityHandle,
    GodotEntityPrefabConfig,
    GodotEntityPrefabRegistry,
    GodotEncodedPacket,
    GodotNetworkCodec,
    GodotUIHandle,
    GodotUIShowConfigRegistry,
    GodotUIGroupHelperOptions,
    GodotStorageBackendHooks,
    GodotStorageBackendOptions,
    GodotAudioBackendHooks,
    GodotAudioParentNodeLike,
    GodotAudioPlayerBackendOptions,
    GodotAudioStreamPlayerLike
};

export {
    asset,
    audio,
    objectPool,
    ui,
    Entity,
    net,
    http,
    storage,
    timer
};

export * from "./bootstrap/godot-framework-bootstrap";
export * from "./asset/godot-asset-helper";
export * from "./asset/godot-asset-release-backend";
export * from "./asset/godot-resource-loader-asset-bridge";
export * from "./runtime/godot-host-registry";
export * from "./runtime/godot-native-node-handle";
export * from "./ui/godot-ui-ctrl";
export * from "./ui/godot-ui-ctrl-helper";
export * from "./ui/godot-ui-group-helper";
export * from "./ui/godot-ui-mask-helper";
export * from "./ui/godot-virtual-list-adapter";
export * from "./entity/godot-entity";
export * from "./entity/godot-entity-helper";
export * from "./entity/godot-entity-group-helper";
export * from "./network/godot-network-channel-helper";
export * from "./network/godot-network-bootstrap";
export * from "./storage/godot-storage-backend";
export * from "./audio/godot-audio-backend";
export * from "../common/asset-address-resolver";
