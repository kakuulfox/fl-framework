import * as fl from "../../../src/fl-framework-core";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import { UnityEntity, UnityEntityHandle } from "./unity-entity";

/**
 * Unity 实体预制体注册配置。
 */
export interface UnityEntityPrefabConfig extends fl.Entity.IEntityPrefabLoadConfig {
    /**
     * 自定义实体创建工厂。
     * @param handle Unity 侧实体句柄。
     * @param entityGroup 目标实体分组。
     * @param userData 打开实体时传入的业务参数。
     * @returns 返回业务自定义实体实例。
     */
    entityFactory?: (handle: UnityEntityHandle, entityGroup: fl.Entity.IEntityGroup, userData: Object) => fl.Entity.IEntity;
}

export type UnityEntityPrefabRegistry = Record<string, UnityEntityPrefabConfig>;

export class UnityEntityHelper implements fl.Entity.IEntityHelper {
    constructor(
        private readonly _registry: UnityEntityPrefabRegistry,
        private readonly _instantiate: (entityAsset: Object) => UnityEntityHandle
    ) {
    }

    instantiateEntity(entityAsset: Object): Object {
        return this._instantiate(entityAsset);
    }

    createEntity(entityInstance: Object, entityGroup: fl.Entity.IEntityGroup, userData: Object, context?: fl.Entity.IEntityCreateContext): fl.Entity.IEntity {
        const handle = entityInstance as UnityEntityHandle;
        const assetName = context?.entityAssetName
            ?? (userData as { entityAssetName?: string } | undefined)?.entityAssetName
            ?? "";
        const config = this._registry[assetName];
        const entity = config?.entityFactory?.(handle, entityGroup, userData);
        handle.setParent?.((entityGroup.helper as { hostRoot?: Object }).hostRoot ?? null);
        return entity ?? new UnityEntity(handle);
    }

    releaseEntity(entityAsset: Object, entityInstance: Object): void {
        void entityAsset;
        (entityInstance as UnityEntityHandle).removeFromParent?.();
        (entityInstance as UnityEntityHandle).setActive?.(false);
    }

    getConfigByAssetName(assetName: string): UnityEntityPrefabConfig {
        const config = this._registry[assetName];
        if (!config) {
            throw new FlFrameworkException(`Missing Unity entity config for ${assetName}.`);
        }
        return config;
    }
}