


/*
 * @Author: Feeling
 * @Date: 2025-03-29 20:44:47
 * @LastEditTime: 2025-03-31 16:51:34
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\entity\event-args\show-entity-failure-event-args.ts
 * @Description: 
*/

import { FlFrameworkEventArgs } from "../../base/framework/core/fl-framework-event-args";
import { ReferencePool } from "../../base/index";
export class ShowEntityFailureEventArgs extends FlFrameworkEventArgs {

    private _entityId: number;
    private _entityAssetName: string;
    private _entityGroupName: string;
    private _userData: Object;
    private _errorMessage: string;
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

    get entityGroupName(): string {
        return this._entityGroupName;
    }

    get errorMessage(): string {
        return this._errorMessage;
    }

    get userData(): Object {
        return this._userData;
    }

    /**
     * 创建隐藏实体完成事件。
     * @param entityId 实体编号。
     * @param entityAssetName 实体资源名称。
     * @param entityGroupName 实体所属的实体组名称。
     * @param errorMessage 错误信息。
     * @param userData 用户自定义数据。
     * @returns 创建的隐藏实体完成事件。
    */
    static create(entityId: number, entityAssetName: string, entityGroupName: string, errorMessage: string, userData: Object): ShowEntityFailureEventArgs {
        let eventArgs = ReferencePool.acquire(ShowEntityFailureEventArgs);
        eventArgs._entityId = entityId;
        eventArgs._entityAssetName = entityAssetName;
        eventArgs._entityGroupName = entityGroupName;
        eventArgs._errorMessage = errorMessage;
        eventArgs._userData = userData;
        return eventArgs;
    }

    override clear(): void {
        this._entityId = 0;
        this._entityAssetName = null;
        this._entityGroupName = null;
        this._userData = null;
        this._errorMessage = null;

    }

}