import { IEntityGroup } from "./i-entity-group";

/*
 * @Author: Feeling
 * @Date: 2025-03-29 19:44:02
 * @LastEditTime: 2025-03-29 20:32:41
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\entity\i-entity.ts
 * @Description: 
 */
/**
 * 实体接口。
 */
export interface IEntity {
                        /**
     * 获取编号。
     * @returns 数值结果。
     */
    get id(): number;
                        /**
     * 获取bundle名称。
     * @returns 字符串结果。
     */
    get bundleName(): string;
                        /**
     * 获取entity资源名称。
     * @returns 字符串结果。
     */
    get entityAssetName(): string;

                        /**
     * 获取handle。
     * @returns 结果对象。
     */
    get handle(): Object;

                            /**
     * 获取entity分组。
     * @returns 结果对象。
     */
    get entityGroup(): IEntityGroup;
                        /**
     * 执行oninit。
     * @param entityId 实体编号。
     * @param entityAssetName 实体资源名称。
     * @param entityGroup entity分组。
     * @param isNewInstance 是否newinstance。
     * @param userData 用户自定义数据。
     */
    onInit(entityId: number, entityAssetName: string, entityGroup: IEntityGroup, isNewInstance: boolean, userData: Object): void;

                        /**
     * 执行onrecycle。
     */
    onRecycle(): void;

                        /**
     * 执行onshow。
     * @param userData 用户自定义数据。
     */
    onShow(userData?: Object): void;

                        /**
     * 执行onhide。
     * @param isShutdown 是否shutdown。
     * @param userData 用户自定义数据。
     */
    onHide(isShutdown: boolean, userData: Object): void;

                        /**
     * 执行onattached。
     * @param childEntity 子实体或子实体编号。
     * @param userData 用户自定义数据。
     */
    onAttached(childEntity: IEntity, userData: Object): void;
                        /**
     * 执行ondetached。
     * @param childEntity 子实体或子实体编号。
     * @param userData 用户自定义数据。
     */
    onDetached(childEntity: IEntity, userData: Object): void;

                        /**
     * 执行onattachto。
     * @param parentEntity 父实体或父实体编号。
     * @param userData 用户自定义数据。
     */
    onAttachTo(parentEntity: IEntity, userData: Object): void;

                        /**
     * 执行ondetachfrom。
     * @param parentEntity 父实体或父实体编号。
     * @param userData 用户自定义数据。
     */
    onDetachFrom(parentEntity: IEntity, userData: Object): void;

                        /**
     * 执行onupdate。
     * @param elapseSeconds 逻辑流逝秒数。
     * @param realElapseSeconds 真实流逝秒数。
     */
    onUpdate(elapseSeconds: number, realElapseSeconds: number): void;
}