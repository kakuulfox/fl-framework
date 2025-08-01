/*
 * @Author: Feeling
 * @Date: 2025-03-29 19:58:14
 * @LastEditTime: 2025-03-31 10:14:25
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\entity\interface\i-entity-group.ts
 * @Description: 
*/

import { IEntity } from "./i-entity";
import { IEntityGroupHelper } from "./i-entity-group-helper";

export interface IEntityGroup {
    get name(): string;
    get entityCount(): number;

    /**
     * 获取或设置实体组实例对象池自动释放可释放对象的间隔秒数。
    */
    get instanceAutoReleaseInterval(): number;
    set instanceAutoReleaseInterval(value: number);
    /**
     * 获取或设置实体组实例对象池的容量。
    */
    get instanceCapacity(): number;
    set instanceCapacity(value: number);

    /**
     * 获取或设置实体组实例对象池对象过期秒数。
    */
    get instanceExpireTime(): number;
    set instanceExpireTime(value: number);

    /**
     * 获取或设置实体组实例对象池的优先级。
    */
    get instancePriority(): number;
    set instancePriority(value: number);

    get helper(): IEntityGroupHelper;

    /**
     * 实体组中是否存在实体。
     * @param entityId 实体的唯一标识。
     */
    hasEntity(entityId: number): boolean;
    hasEntity(entityAssetName: string): boolean;

    /**
     * 获取实体。
     * @param entityId 实体的唯一标识。
     * @returns 实体。
    */
    getEntity(entityId: number): IEntity;
    getEntity(entityAssetName: string): IEntity;

    /**
     * 获取实体。
     * @param entityId 实体的唯一标识。
     * @param outList 实体列表。
     * @returns 实体列表。
    */
    getEntities(entityId: number, outList?: IEntity[]): IEntity[];
    getEntities(entityAssetName: string, outList?: IEntity[]): IEntity[];

    /**
     * 从实体组中获取所有实体。
     * @param outList 实体列表。
     * @returns 实体列表。
     */
    getAllEntities(outList?: IEntity[]): IEntity[];

    /**
     * 设置实体实例是否被加锁。
     * @param entityInstance 实体实例。
     * @param locked 实体实例是否被加锁。
    */
    setEntityInstanceLocked(entityInstance: Object, locked: boolean): void;

    /**
     * 设置实体实例的优先级。
     * @param entityInstance 实体实例。
     * @param priority 实体实例优先级。
    */
    setEntityInstancePriority(entityInstance: Object, priority: number): void;
}
