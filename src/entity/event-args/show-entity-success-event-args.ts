/*
 * @Author: Feeling
 * @Date: 2025-03-29 20:44:47
 * @LastEditTime: 2025-03-31 16:34:00
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\entity\event-args\show-entity-success-event-args.ts
 * @Description: 
*/

import { FlFrameworkEventArgs } from "../../base/framework/core/fl-framework-event-args";
import { ReferencePool } from "../../base/index";
import { IEntity } from "../interface/i-entity";

export class ShowEntitySuccessEventArgs extends FlFrameworkEventArgs {

    private _entity: IEntity;
    private _duration: number;
    private _userData: Object;
    constructor() {
        super();
        this.clear();
    }

    get entity(): IEntity {
        return this._entity;
    }

    get duration(): number {
        return this._duration;
    }

    get userData(): Object {
        return this._userData;
    }

    /**
     * 创建隐藏实体完成事件。
     * @param entity 实体。
     * @param entityAssetName 实体资源名称。
     * @param entityGroup 实体所属的实体组。
     * @param userData 用户自定义数据。
     * @returns 创建的隐藏实体完成事件。
    */
    static create(entity: IEntity, duration: number, userData: Object): ShowEntitySuccessEventArgs {
        let eventArgs = ReferencePool.acquire(ShowEntitySuccessEventArgs);
        eventArgs._entity = entity;
        eventArgs._duration = duration;
        eventArgs._userData = userData;
        return eventArgs;
    }

    override clear(): void {
        this._entity = null;
        this._duration
        this._userData = null;
    }

}