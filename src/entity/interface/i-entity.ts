import { IEntityGroup } from "./i-entity-group";

/*
 * @Author: Feeling
 * @Date: 2025-03-29 19:44:02
 * @LastEditTime: 2025-03-29 20:32:41
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\entity\i-entity.ts
 * @Description: 
 */
export interface IEntity {
    /**
     * 实体的唯一标识。
    */
    get id(): number;
    /**
     * bundle名称
    */
    get bundleName(): string;
    /**
     * 实体的资源名称。
    */
    get entityAssetName(): string;

    /**
     * 获取实体实例。
    */
    get handle(): Object;

    get entityGroup(): IEntityGroup;
    /**
     * 实体初始化。
     * @param entityId 实体的唯一标识。
     * @param entityAssetName  实体的资源名称。
     * @param entityGroup  实体组。
     * @param isNewInstance  是否是新实例。
     * @param userData  用户数据。
    */
    onInit(entityId: number, entityAssetName: string, entityGroup: IEntityGroup, isNewInstance: boolean, userData: Object): void;

    /**
     * 实体回收。
    */
    onRecycle(): void;

    /**
     * 实体显示。
     * @param userData 用户数据。
    */
    onShow(userData?: Object): void;

    /**
     * 实体隐藏。
     * @param isShutdown 是否是关闭。
     * @param userData 用户数据。
    */
    onHide(isShutdown: boolean, userData: Object): void;

    /**
     * 实体附加子实体。
     * @param childEntity 附加的子实体。
     * @param userData 用户自定义数据。
    */
    onAttached(childEntity: IEntity, userData: Object): void;
    /**
     * 实体解除子实体。
     * @param childEntity 解除的子实体。
     * @param userData 用户自定义数据。
    */
    onDetached(childEntity: IEntity, userData: Object): void;

    /**
     * 实体附加子实体。
     * @param parentEntity 被附加的父实体。
     * @param userData 用户自定义数据。
    */
    onAttachTo(parentEntity: IEntity, userData: Object): void;

    /**
     * 实体解除子实体。
     * @param parentEntity 被解除的父实体。
     * @param userData 用户自定义数据。
    */
    onDetachFrom(parentEntity: IEntity, userData: Object): void;

    /**
     * 实体轮询。
     * @param elapseSeconds 逻辑流逝时间，以秒为单位。
     * @param realElapseSeconds 真实流逝时间，以秒为单位。
    */
    onUpdate(elapseSeconds: number, realElapseSeconds: number): void;
}