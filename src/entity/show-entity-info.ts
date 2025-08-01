/*
 * @Author: Feeling
 * @Date: 2025-03-30 17:21:40
 * @LastEditTime: 2025-03-31 16:51:10
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\entity\show-entity-info.ts
 * @Description: 
 */

import { IReference, ReferencePool } from "../base/index";
import { EntityGroup } from "./entity-group";
export class ShowEntityInfo implements IReference {
    private _serialId: number;
    private _entityId: number;
    private _entityGroup: EntityGroup;
    private _userData: Object;

    constructor() {
        this.clear();
    }

    get serialId(): number { return this._serialId; }
    get entityId(): number { return this._entityId; }
    get entityGroup(): EntityGroup { return this._entityGroup; }
    get userData(): Object { return this._userData; }

    /**
     * 创建显示实体信息。
     * @param serialId 实体序列号。
     * @param entityId 实体ID。
     * @param entityGroup 实体组。
     * @param userData 用户数据。
     * @returns 显示实体信息。
    */
    static create(serialId: number, entityId: number, entityGroup: EntityGroup, userData?: Object): ShowEntityInfo {
        let info = ReferencePool.acquire(ShowEntityInfo);
        info._serialId = serialId;
        info._entityId = entityId;
        info._entityGroup = entityGroup;
        info._userData = userData;
        return info;
    }

    clear(): void {
        this._serialId = 0;
        this._entityId = 0;
        this._entityGroup = null;
        this._userData = null;
    }

}