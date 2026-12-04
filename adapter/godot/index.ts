import { asset, audio, entity, Entity, http, net, objectPool, storage, timer, ui } from "../../src/fl-framework-core";
import { LogicalAssetAddressResolver } from "../common/asset-address-resolver";
import {
    ConfigurableGodotAssetBridge,
    DefaultGodotAssetAddressResolver,
    GodotAssetAddressResolver,
    GodotAssetBridge,
    GodotAssetBridgeHooks,
    GodotAssetHelper,
    GodotAssetHelperOptions,
    GodotNodeAssetBindingOptions,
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
import {
    applyGodotMaskVisual,
    bindGodotMaskClose,
    ensureGodotMaskNode
} from "./ui/godot-ui-mask-helper";
import {
    closeTopmostResponsiveGodotUI,
    DEFAULT_GODOT_UI_CLOSE_SCAN_ORDER,
    findTopmostResponsiveGodotUI,
    GodotTopmostResponsiveUIResult,
    GodotUICloseConfigRegistry,
    GodotUIInputCloseTrigger,
    resolveGodotUIClosePolicy
} from "./ui/godot-ui-close-helper";
import { GodotStorageBackendHooks, GodotStorageBackendOptions } from "./storage/godot-storage-backend";
import type {
    GodotAudioBackendHooks,
    GodotAudioParentNodeLike,
    GodotAudioPlayerBackendOptions,
    GodotAudioStreamPlayerLike
} from "./audio/godot-audio-backend";
import {
    configureGodotHostBindings,
    getGodotHostBindings,
    GodotHostBindings,
    GodotHostColorRectLike,
    GodotHostControlLike,
    GodotHostNodeLike,
    GodotHostPackedSceneLike,
    GodotMaskHostBindings,
    GodotResourceLoaderHost
} from "./runtime/godot-host-registry";
import type {
    GodotNativeNodeHandleOptions
} from "./runtime/godot-native-node-handle";

/**
 * Godot 适配器函数门面。
 * 汇总宿主桥接装配、UI 遮罩与顶层返回键关闭助手等可直接调用的桥接函数。
 */
export const godotAdapter = {
    bindGodotFrameworkAdapters,
    bootstrapGodotFramework,
    createGodotNetworkChannel,
    configureGodotHostBindings,
    getGodotHostBindings,
    ensureGodotMaskNode,
    applyGodotMaskVisual,
    bindGodotMaskClose,
    resolveGodotUIClosePolicy,
    findTopmostResponsiveGodotUI,
    closeTopmostResponsiveGodotUI
};

export { LogicalAssetAddressResolver, DEFAULT_GODOT_UI_CLOSE_SCAN_ORDER };

export type {
    GodotResolvedAssetAddress,
    GodotAssetAddressResolver,
    GodotAssetBridge,
    GodotAssetBridgeHooks,
    GodotNodeAssetBindingOptions,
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
    GodotHostNodeLike,
    GodotHostControlLike,
    GodotHostColorRectLike,
    GodotHostPackedSceneLike,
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
    GodotUIInputCloseTrigger,
    GodotUICloseConfigRegistry,
    GodotTopmostResponsiveUIResult,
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
    entity,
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
export * from "./ui/godot-ui-close-helper";
export * from "./ui/godot-virtual-list-adapter";
export * from "./entity/godot-entity";
export * from "./entity/godot-entity-helper";
export * from "./entity/godot-entity-group-helper";
export * from "./network/godot-network-channel-helper";
export * from "./network/godot-network-bootstrap";
export * from "./storage/godot-storage-backend";
export * from "./audio/godot-audio-backend";
export * from "../common/asset-address-resolver";
