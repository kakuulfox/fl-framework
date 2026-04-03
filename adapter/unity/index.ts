import * as unityAsset from "./asset/unity-asset-helper";
import * as unityAssetReleaseBackend from "./asset/unity-asset-release-backend";
import * as unityBootstrap from "./bootstrap/unity-framework-bootstrap";
import * as unityEntity from "./entity/unity-entity";
import * as unityEntityGroup from "./entity/unity-entity-group-helper";
import * as unityEntityHelper from "./entity/unity-entity-helper";
import * as unityNetworkBootstrap from "./network/unity-network-bootstrap";
import * as unityNetworkHelper from "./network/unity-network-channel-helper";
import * as unityUI from "./ui/unity-ui-ctrl";
import * as unityUIGroup from "./ui/unity-ui-group-helper";
import * as unityUIHelper from "./ui/unity-ui-ctrl-helper";
import { LogicalAssetAddressResolver } from "../common/asset-address-resolver";

/**
 * Unity 适配器命名空间。 */
export const unityAdapter = {
    ...unityAsset,
    ...unityAssetReleaseBackend,
    ...unityBootstrap,
    ...unityEntity,
    ...unityEntityGroup,
    ...unityEntityHelper,
    ...unityNetworkBootstrap,
    ...unityNetworkHelper,
    ...unityUI,
    ...unityUIGroup,
    ...unityUIHelper,
    LogicalAssetAddressResolver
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
export * from "../common/asset-address-resolver";
