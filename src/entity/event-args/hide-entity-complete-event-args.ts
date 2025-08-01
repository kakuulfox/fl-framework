

/*
 * @Author: Feeling
 * @Date: 2025-03-29 20:44:47
 * @LastEditTime: 2025-03-31 16:52:28
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\entity\event-args\hide-entity-complete-event-args.ts
 * @Description: 
*/
import { FlFrameworkEventArgs } from "../../base/framework/core/fl-framework-event-args";
import { ReferencePool } from "../../base/index";
import { IEntityGroup } from "../interface/i-entity-group";
export class HideEntityCompleteEventArgs extends FlFrameworkEventArgs {

    private _entityId: number;
    private _entityAssetName: string;
    private _entityGroup: IEntityGroup;
    private _userData: Object;
    constructor() {
        super();
        this.clear();
    }

    get entityId(): number {
        return this._entityId;
    }

    get entityAssetName(): string {
        return this._entityAssetName;
    }

    get entityGroup(): IEntityGroup {
        return this._entityGroup;
    }

    get userData(): Object {
        return this._userData;
    }

    /**
     * 创建隐藏实体完成事件。
     * @param entityId 实体编号。
     * @param entityAssetName 实体资源名称。
     * @param entityGroup 实体所属的实体组。
     * @param userData 用户自定义数据。
     * @returns 创建的隐藏实体完成事件。
    */
    static create(entityId: number, entityAssetName: string, entityGroup: IEntityGroup, userData: Object): HideEntityCompleteEventArgs {
        let eventArgs = ReferencePool.acquire(HideEntityCompleteEventArgs);
        eventArgs._entityId = entityId;
        eventArgs._entityAssetName = entityAssetName;
        eventArgs._entityGroup = entityGroup;
        eventArgs._userData = userData;
        return eventArgs;
    }

    override clear(): void {
        this._entityId = 0;
        this._entityAssetName = null;
        this._entityGroup = null;
        this._userData = null;
    }

}