import { IEntity } from "./i-entity";
import { IEntityGroup } from "./i-entity-group";

/*
 * @Author: Feeling
 * @Date: 2025-03-29 20:34:13
 * @LastEditTime: 2026-03-27 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\entity\i-entity-helper.ts
 * @Description: 实体辅助器接口。
 */

/**
 * 实体创建上下文。
 */
export interface IEntityCreateContext {
    /**
     * 业务层实体资源键。
     */
    entityAssetName: string;

    /**
     * 资源所属 bundle 名称。
     */
    bundleName: string;

    /**
     * 预制体路径。
     */
    prefabPath: string;
}

/**
 * 实体资源定位配置。
 */
export interface IEntityPrefabLoadConfig {
    /**
     * 资源所属 bundle 名称。
     */
    bundleName: string;

    /**
     * 预制体路径。
     */
    prefabPath: string;
}

/**
 * 实体辅助器接口。
 */
export interface IEntityHelper {
    /**
     * 执行 instantiate 实体。
     * @param entityAsset 实体资源对象。
     * @returns 创建后的实例对象。
     */
    instantiateEntity(entityAsset: Object): Object;

    /**
     * 创建实体。
     * @param entityInstance 实体实例对象。
     * @param entityGroup 实体分组。
     * @param userData 用户自定义数据。
     * @param context 创建上下文，包含实体键与资源定位信息。
     * @returns 创建完成的实体对象。
     */
    createEntity(entityInstance: Object, entityGroup: IEntityGroup, userData: Object, context?: IEntityCreateContext): IEntity;

    /**
     * 执行 release 实体。
     * @param entityAsset 实体资源对象。
     * @param entityInstance 实体实例对象。
     */
    releaseEntity(entityAsset: Object, entityInstance: Object): void;

    /**
     * 根据业务资源键查询实体资源定位配置。
     * @param assetName 业务实体资源键。
     * @returns 资源定位配置；未实现或未命中时可返回空。
     */
    getConfigByAssetName?(assetName: string): IEntityPrefabLoadConfig | null;
}
