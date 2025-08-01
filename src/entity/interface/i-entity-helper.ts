import { IEntity } from "./i-entity";
import { IEntityGroup } from "./i-entity-group";

/*
 * @Author: Feeling
 * @Date: 2025-03-29 20:34:13
 * @LastEditTime: 2025-03-29 20:40:40
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\entity\i-entity-helper.ts
 * @Description: 
*/
export interface IEntityHelper {
    /**
     * 实例化实体。
     * @param entityAsset 实体资源。
     * @returns 实体实例。
    */
    instantiateEntity(entityAsset: Object): Object;

    /**
     * 创建实体。
     * @param entityInstance 实体实例。
     * @param entityGroup 实体组。
     * @param userData 用户数据。
     * @returns 实体。
    */
    createEntity(entityInstance: Object, entityGroup: IEntityGroup, userData: Object): IEntity;

    /**
     * 释放实体。
     * @param entityAsset 要释放的实体资源。
     * @param entityInstance 要释放的实体实例。
    */
    releaseEntity(entityAsset: Object, entityInstance: Object): void;
}