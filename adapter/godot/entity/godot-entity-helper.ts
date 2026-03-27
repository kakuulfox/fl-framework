import * as fl from "../../../src/fl-framework-core";
import { GodotEntity, GodotEntityHandle } from "./godot-entity";

export interface GodotEntityPrefabConfig extends fl.Entity.IEntityPrefabLoadConfig {
    entityFactory?: (handle: GodotEntityHandle, entityGroup: fl.Entity.IEntityGroup, userData: Object) => fl.Entity.IEntity;
}

export type GodotEntityPrefabRegistry = Record<string, GodotEntityPrefabConfig>;

export class GodotEntityHelper implements fl.Entity.IEntityHelper {
    constructor(
        private readonly _registry: GodotEntityPrefabRegistry,
        private readonly _instantiate: (entityAsset: Object) => GodotEntityHandle
    ) {
    }

    instantiateEntity(entityAsset: Object): Object {
        return this._instantiate(entityAsset);
    }

    createEntity(entityInstance: Object, entityGroup: fl.Entity.IEntityGroup, userData: Object, context?: fl.Entity.IEntityCreateContext): fl.Entity.IEntity {
        const handle = entityInstance as GodotEntityHandle;
        const assetName = context?.entityAssetName
            ?? (userData as { entityAssetName?: string } | undefined)?.entityAssetName
            ?? "";
        const config = this._registry[assetName];
        const entity = config?.entityFactory?.(handle, entityGroup, userData);
        handle.reparent?.((entityGroup.helper as { hostRoot?: Object }).hostRoot ?? null);
        return entity ?? new GodotEntity(handle);
    }

    releaseEntity(entityAsset: Object, entityInstance: Object): void {
        void entityAsset;
        (entityInstance as GodotEntityHandle).reparent?.(null);
        (entityInstance as GodotEntityHandle).setVisible?.(false);
    }

    getConfigByAssetName(assetName: string): GodotEntityPrefabConfig {
        const config = this._registry[assetName];
        if (!config) {
            throw new Error(`Missing Godot entity config for ${assetName}.`);
        }
        return config;
    }
}

