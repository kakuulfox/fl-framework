import * as fl from "../../../src/fl-framework-core";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import { disposeGodotNativeNodeLike, instantiateGodotNativeNode } from "../runtime/godot-native-node-handle";
import { GodotEntity, GodotEntityHandle } from "./godot-entity";

/**
 * Godot 实体预制体配置。
 */
export interface GodotEntityPrefabConfig extends fl.Entity.IEntityPrefabLoadConfig {
    /**
     * 自定义实体创建工厂。
     * @param handle 宿主实体句柄。
     * @param entityGroup 实体分组。
     * @param userData 创建实体时传入的业务参数。
     * @returns 自定义实体实例。
     */
    entityFactory?: (handle: GodotEntityHandle, entityGroup: fl.Entity.IEntityGroup, userData: Object) => fl.Entity.IEntity;
}

/**
 * Godot 实体预制体注册表。
 */
export type GodotEntityPrefabRegistry = Record<string, GodotEntityPrefabConfig>;

/**
 * Godot 实体帮助器。
 * 负责实体配置查询、宿主实例化与默认父节点挂接。
 */
export class GodotEntityHelper implements fl.Entity.IEntityHelper {
    /**
     * 创建 Godot 实体帮助器。
     * @param _registry 实体预制体注册表。
     * @param _instantiate 宿主实体实例化函数。
     */
    constructor(
        private readonly _registry: GodotEntityPrefabRegistry,
        private readonly _instantiate: (entityAsset: Object) => GodotEntityHandle = instantiateGodotNativeNode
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
        const resolvedBundleName = context?.bundleName ?? config?.bundleName ?? "";
        const entity = config?.entityFactory?.(handle, entityGroup, userData) ?? new GodotEntity(handle, resolvedBundleName);
        if (entity instanceof GodotEntity && resolvedBundleName) {
            entity.setRuntimeBundleName(resolvedBundleName);
        }
        const groupHelper = entityGroup.helper as { getHostRoot?: (groupName?: string) => Object | undefined; hostRoot?: Object };
        handle.reparent?.(groupHelper.getHostRoot?.(entityGroup.name) ?? groupHelper.hostRoot ?? null);
        return entity;
    }

    releaseEntity(entityAsset: Object, entityInstance: Object): void {
        void entityAsset;
        if (disposeGodotNativeNodeLike(entityInstance)) {
            return;
        }

        const handle = entityInstance as GodotEntityHandle;
        handle.reparent?.(null);
        handle.setVisible?.(false);
    }

    getConfigByAssetName(assetName: string): GodotEntityPrefabConfig {
        const config = this._registry[assetName];
        if (!config) {
            throw new FlFrameworkException(`Missing Godot entity config for ${assetName}.`);
        }
        return config;
    }
}
