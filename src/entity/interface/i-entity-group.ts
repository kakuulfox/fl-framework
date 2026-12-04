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

/**
 * 实体分组接口。
 */
export interface IEntityGroup {
                            /**
     * 获取name。
     * @returns 字符串结果。
     */
    get name(): string;
                            /**
     * 获取entity数量。
     * @returns 数值结果。
     */
    get entityCount(): number;

                        /**
     * 获取instanceautorelease间隔。
     * @returns 数值结果。
     */
    get instanceAutoReleaseInterval(): number;
                            /**
     * 设置instanceautorelease间隔。
     * @param value 文本值。
     */
    set instanceAutoReleaseInterval(value: number);
                        /**
     * 获取instancecapacity。
     * @returns 数值结果。
     */
    get instanceCapacity(): number;
                            /**
     * 设置instancecapacity。
     * @param value 文本值。
     */
    set instanceCapacity(value: number);

                        /**
     * 获取instanceexpire时间。
     * @returns 数值结果。
     */
    get instanceExpireTime(): number;
                            /**
     * 设置instanceexpire时间。
     * @param value 文本值。
     */
    set instanceExpireTime(value: number);

                        /**
     * 获取instance优先级。
     * @returns 数值结果。
     */
    get instancePriority(): number;
                            /**
     * 设置instance优先级。
     * @param value 文本值。
     */
    set instancePriority(value: number);

                            /**
     * 获取helper。
     * @returns 结果对象。
     */
    get helper(): IEntityGroupHelper;

                        /**
     * 检查是否存在实体。
     * @param entityId 实体编号。
     * @returns 检查结果。
     */
    hasEntity(entityId: number): boolean;
                            /**
     * 检查是否存在实体。
     * @param entityAssetName 实体资源名称。
     * @returns 检查结果。
     */
    hasEntity(entityAssetName: string): boolean;

                        /**
     * 获取实体。
     * @param entityId 实体编号。
     * @returns 结果对象。
     */
    getEntity(entityId: number): IEntity | null;
                            /**
     * 获取实体。
     * @param entityAssetName 实体资源名称。
     * @returns 结果对象。
     */
    getEntity(entityAssetName: string): IEntity | null;

                        /**
     * 获取实体列表。
     * @param entityId 实体编号。
     * @param outList 输出列表，传入后会复用该列表。
     * @returns 结果列表。
     */
    getEntities(entityId: number, outList?: IEntity[]): IEntity[];
                            /**
     * 获取实体列表。
     * @param entityAssetName 实体资源名称。
     * @param outList 输出列表，传入后会复用该列表。
     * @returns 结果列表。
     */
    getEntities(entityAssetName: string, outList?: IEntity[]): IEntity[];

                        /**
     * 获取all实体列表。
     * @param outList 输出列表，传入后会复用该列表。
     * @returns 结果列表。
     */
    getAllEntities(outList?: IEntity[]): IEntity[];

                        /**
     * 设置实体instancelocked。
     * @param entityInstance entityinstance。
     * @param locked 是否锁定。
     */
    setEntityInstanceLocked(entityInstance: Object, locked: boolean): void;

                        /**
     * 设置实体instance优先级。
     * @param entityInstance entityinstance。
     * @param priority 优先级。
     */
    setEntityInstancePriority(entityInstance: Object, priority: number): void;
}
