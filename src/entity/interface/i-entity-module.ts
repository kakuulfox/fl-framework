import { IFLAssetModule } from "../../asset/i-fl-asset-module";
import { FLEventHandlerType } from "../../base/data-struct/type";
import { IObjectPoolModule } from "../../object-pool/i-object-pool-module";
import { HideEntityCompleteEventArgs } from "../event-args/hide-entity-complete-event-args";
import { ShowEntityDependencyAssetEventArgs } from "../event-args/show-entity-dependency-event-args";
import { ShowEntityFailureEventArgs } from "../event-args/show-entity-failure-event-args";
import { ShowEntitySuccessEventArgs } from "../event-args/show-entity-success-event-args";
import { ShowEntityUpdateEventArgs } from "../event-args/show-entity-update-event-args";
import { IEntity } from "./i-entity";
import { IEntityGroup } from "./i-entity-group";
import { IEntityGroupHelper } from "./i-entity-group-helper";
import { IEntityHelper } from "./i-entity-helper";

/*
 * @Author: Feeling
 * @Date: 2025-03-29 20:41:31
 * @LastEditTime: 2025-03-30 15:47:18
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\entity\i-entity-manager.ts
 * @Description: 
 */
export interface IEntityModule {

    /**
     * 获取实体数量。
    */
    get entityCount(): number;
    /**
     * 获取实体组数量。
    */
    get entityGroupCount(): number;

    /**
     * 显示实体成功事件。
    */
    showEntitySuccess: FLEventHandlerType<ShowEntitySuccessEventArgs>;
    /**
     * 显示实体失败事件。
    */
    showEntityFailure: FLEventHandlerType<ShowEntityFailureEventArgs>;
    /**
     * 显示实体更新事件
    */
    showEntityUpdate: FLEventHandlerType<ShowEntityUpdateEventArgs>;
    /**
     * 显示实体依赖资源事件
    */
    showEntityDependencyAsset: FLEventHandlerType<ShowEntityDependencyAssetEventArgs>;
    /**
     * 隐藏实体完成事件。
    */
    hideEntityComplete: FLEventHandlerType<HideEntityCompleteEventArgs>;

    /**
     * 设置对象池管理器。
     * @param objectPoolManager 对象池管理器。
    */
    setObjectPoolManager(objectPoolManager: IObjectPoolModule): void;

    /**
     * 设置资源管理器。
     * @param flAssetManager 资源管理器。
    */
    setFLAssetManager(assetManager: IFLAssetModule): void;


    /**
     * 设置实体辅助器。
     * @param entityHelper 实体辅助器。
     * @returns 实体辅助器。
    */
    setEntityHelper(entityHelper: IEntityHelper): void;

    /**
     * 是否存在实体组。
     * @param entityGroupName 实体组名称。
     * @returns 实体组是否存在。
    */
    hasEntityGroup(entityGroupName: string): boolean;

    /**
     * 获取实体组。
     * @param entityGroupName 实体组名称。
     * @returns 实体组。
     * @remarks 如果不存在实体组，则返回 null。
    */
    getEntityGroup(entityGroupName: string): IEntityGroup;

    /**
     * 获取所有实体组。
     * @param outList 
     * @returns 
    */
    getAllEntityGroups(outList?: IEntityGroup[]): IEntityGroup[];

    /**
     * 增加实体组。
     * @param entityGroupName 实体组名称。
     * @param instanceAutoReleaseInterval 实体实例对象池自动释放可释放对象的间隔秒数。
     * @param instanceCapacity 实体实例对象池容量。
     * @param instanceExpireTime 实体实例对象池对象过期秒数。
     * @param instancePriority 实体实例对象池的优先级。
     * @param entityGroupHelper 实体组辅助器。
     * @remarks 如果实体组已经存在，则不增加实体组。
     * @returns 是否增加实体组成功。
    */
    addEntityGroup(entityGroupName: string, instanceAutoReleaseInterval: number, instanceCapacity: number, instanceExpireTime: number, instancePriority: number, entityGroupHelper: IEntityGroupHelper): boolean;

    /**
     * 是否存在实体。
     * @param entityId 实体编号。
     * @returns 实体是否存在。
    */
    hasEntity(entityId: number): boolean;
    hasEntity(entityAssetName: string): boolean;

    /**
     * 获取实体。
     * @param entityId 实体编号。
     * @returns 实体。
     * @remarks 如果不存在实体，则返回 null。
    */
    getEntity(entityId: number): IEntity;
    getEntity(entityAssetName: string): IEntity;

    /**
     * 获取所有实体。
     * @param outList 输出实体列表。
     * @returns 所有实体。
     * @remarks 如果 outList 不为 null，则将所有实体添加到 outList 中。
    */
    getEntities(entityAssetName: string, outList?: IEntity[]): IEntity[];

    /**
     * 获取所有已加载的实体。
     * @param outList 
     * @returns
    */
    getAllLoadedEntities(outList?: IEntity[]): IEntity[];

    /**
     * 获取所有正在加载实体的编号。
     * @param outList
     * @returns
    */
    getAllLoadingEntityIds(outList?: number[]): number[];

    /**
     * 是否正在加载实体。
     * @param entityId 实体编号。
    */
    isLoadingEntity(entityId: number): boolean;

    /**
     * 是否是有效的实体。
     * @param entity 实体。
     * @returns 是否是有效的实体。
    */
    isValidEntity(entity: IEntity): boolean;

    /**
     * 显示实体。
     * @param entityId 实体编号。
     * @param entityAssetName 实体资源名称。
     * @param entityGroupName 实体组名称。
     * @param priority 加载实体资源的优先级。
     * @param userData 用户自定义数据。
    */
    showEntity(entityId: number, entityAssetName: string, entityGroupName: string, priority?: number, userData?: Object): void;

    /**
     * 隐藏实体。
     * @param entityId 实体编号。
     * @param userData 用户自定义数据。
    */
    hideEntity(entityId: number, userData?: Object): void;

    /**
     * 隐藏实体。
     * @param entityId 实体编号。
     * @param userData 用户自定义数据。
    */
    hideEntity(entity: IEntity, userData?: Object): void;

    /**
     * 隐藏所有已加载的实体。
     * @param userData 用户自定义数据。
    */
    hideAllLoadedEntities(userData?: Object): void;

    /**
     * 获取父实体。
     * @param entityId 要获取父实体的子实体的实体编号。
     * @returns 父实体。
    */
    getParentEntity(entityId: number): IEntity;

    /**
     * 获取父实体。
     * @param childEntity 要获取父实体的子实体。
     * @returns 父实体。
    */
    getParentEntity(childEntity: IEntity): IEntity;

    /**
     * 获取子实体数量。
     * @param parentEntityId 要获取子实体数量的父实体的实体编号。
     * @returns 子实体数量。
    */
    getChildEntityCount(parentEntityId: number): number;

    /**
     * 获取子实体。
     * @param parentEntity 要获取子实体的父实体的实体编号。
    */
    getChildEntity(parentEntity: number): IEntity;
    /**
     * 获取子实体。
     * @param parentEntity 要获取子实体的父实体。
    */
    getChildEntity(parentEntity: IEntity): IEntity;

    /**
     * 获取所有子实体。
     * @param parentEntity 要获取所有子实体的父实体的实体编号。
     * @param outList 
    */
    getChildEntities(parentEntity: number, outList?: IEntity[]): IEntity[];
    /**
     * 获取所有子实体。
     * @param parentEntity 要获取所有子实体的父实体。
     * @param outList 
    */
    getChildEntities(parentEntity: IEntity, outList?: IEntity[]): IEntity[];

    /**
     * 
     * @param childEntity 要附加的子实体的实体编号。
     * @param parentEntity 被附加的父实体的实体编号。
     * @param userData 用户自定义数据。
    */
    attachEntity(childEntity: number | IEntity, parentEntity: number | IEntity, userData?: Object): void;

    /**
     * 解除子实体。
     * @param childEntity 要解除的子实体。
     * @param userData 用户自定义数据。
    */
    detachEntity(childEntity: number | IEntity, userData?: Object): void;

    /**
     * 解除所有子实体。
     * @param parentEntity 被解除的父实体。
     * @param userData 用户自定义数据。
    */
    detachChildEntities(parentEntity: number | IEntity, userData?: Object): void;
}