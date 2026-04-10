import { asset, Entity, net, objectPool, ui } from "../../src/fl-framework-core";
import { LogicalAssetAddressResolver } from "../common/asset-address-resolver";
import {
    ConfigurableGodotAssetBridge,
    DefaultGodotAssetAddressResolver,
    GodotAssetAddressResolver,
    GodotAssetBridge,
    GodotAssetBridgeHooks,
    GodotAssetHelper,
    GodotAssetHelperOptions,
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
import {
    bindGodotFrameworkAdapters,
    bootstrapGodotFramework,
    GodotFrameworkDriver,
    GodotFrameworkAdapterOptions,
    GodotFrameworkBootstrapOptions,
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

/**
 * Godot adapter function facade.
 * Keep only directly callable bridge functions here.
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
    GodotAssetReleaseBridge,
    GodotAssetReleaseBridgeHooks,
    GodotAssetReleaseBackendOptions,
    GodotFrameworkAdapterOptions,
    GodotFrameworkBootstrapOptions,
    GodotFrameworkContext,
    GodotEntityHandle,
    GodotEntityPrefabConfig,
    GodotEntityPrefabRegistry,
    GodotEncodedPacket,
    GodotNetworkCodec,
    GodotUIHandle,
    GodotUIShowConfigRegistry,
    GodotUIGroupHelperOptions
};

export {
    asset,
    objectPool,
    ui,
    Entity,
    net
};

export * from "./bootstrap/godot-framework-bootstrap";
export * from "./asset/godot-asset-helper";
export * from "./asset/godot-asset-release-backend";
export * from "./ui/godot-ui-ctrl";
export * from "./ui/godot-ui-ctrl-helper";
export * from "./ui/godot-ui-group-helper";
export * from "./entity/godot-entity";
export * from "./entity/godot-entity-helper";
export * from "./entity/godot-entity-group-helper";
export * from "./network/godot-network-channel-helper";
export * from "./network/godot-network-bootstrap";
export * from "../common/asset-address-resolver";
