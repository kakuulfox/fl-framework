import * as godotAsset from "./asset/godot-asset-helper";
import * as godotAssetReleaseBackend from "./asset/godot-asset-release-backend";
import * as godotBootstrap from "./bootstrap/godot-framework-bootstrap";
import * as godotEntity from "./entity/godot-entity";
import * as godotEntityGroup from "./entity/godot-entity-group-helper";
import * as godotEntityHelper from "./entity/godot-entity-helper";
import * as godotNetworkBootstrap from "./network/godot-network-bootstrap";
import * as godotNetworkHelper from "./network/godot-network-channel-helper";
import * as godotUI from "./ui/godot-ui-ctrl";
import * as godotUIGroup from "./ui/godot-ui-group-helper";
import * as godotUIHelper from "./ui/godot-ui-ctrl-helper";
import { LogicalAssetAddressResolver } from "../common/asset-address-resolver";

/**
 * Godot 适配器命名空间。
 * 供项目侧通过 `import { godotAdapter } from "fl-framework"` 统一访问宿主桥接能力。
 */
export const godotAdapter = {
    ...godotAsset,
    ...godotAssetReleaseBackend,
    ...godotBootstrap,
    ...godotEntity,
    ...godotEntityGroup,
    ...godotEntityHelper,
    ...godotNetworkBootstrap,
    ...godotNetworkHelper,
    ...godotUI,
    ...godotUIGroup,
    ...godotUIHelper,
    LogicalAssetAddressResolver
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
