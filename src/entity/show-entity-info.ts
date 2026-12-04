/*
 * @Author: Feeling
 * @Date: 2025-03-30 17:21:40
 * @LastEditTime: 2026-03-27 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\entity\show-entity-info.ts
 * @Description: 实体显示请求上下文。
 */

import { IReference, ReferencePool } from "../base/index";
import { IEntityPrefabLoadConfig } from "./interface/i-entity-helper";
import { EntityGroup } from "./entity-group";

/**
 * 实体显示请求上下文。
 */
export class ShowEntityInfo implements IReference {
    private _serialId: number = 0;
    private _entityId: number = 0;
    private _entityGroup: EntityGroup = null!;
    private _userData: Object | null = null;
    private _entityAssetName: string = "";
    private _prefabLoadConfig: IEntityPrefabLoadConfig | null = null;

    constructor() {
        this.clear();
    }

    /**
     * 获取加载流水号。
     */
    get serialId(): number { return this._serialId; }

    /**
     * 获取实体编号。
     */
    get entityId(): number { return this._entityId; }

    /**
     * 获取目标实体分组。
     */
    get entityGroup(): EntityGroup { return this._entityGroup; }

    /**
     * 获取用户数据。
     */
    get userData(): Object | null { return this._userData; }

    /**
     * 获取业务实体资源名。
     */
    get entityAssetName(): string { return this._entityAssetName; }

    /**
     * 获取资源加载配置。
     */
    get prefabLoadConfig(): IEntityPrefabLoadConfig | null { return this._prefabLoadConfig; }

    /**
     * 创建显示实体信息。
     * @param serialId 实体加载流水号。
     * @param entityId 实体编号。
     * @param entityGroup 实体分组。
     * @param userData 用户数据。
     * @param entityAssetName 业务实体资源名。
     * @param prefabLoadConfig 资源加载配置。
     * @returns 显示实体信息对象。
     */
    static create(serialId: number, entityId: number, entityGroup: EntityGroup, userData?: Object | null, entityAssetName?: string, prefabLoadConfig?: IEntityPrefabLoadConfig | null): ShowEntityInfo {
        let info = ReferencePool.acquire(ShowEntityInfo);
        info._serialId = serialId;
        info._entityId = entityId;
        info._entityGroup = entityGroup;
        info._userData = userData ?? null;
        info._entityAssetName = entityAssetName ?? "";
        info._prefabLoadConfig = prefabLoadConfig ?? null;
        return info;
    }

    /**
     * 清理引用数据。
     */
    clear(): void {
        this._serialId = 0;
        this._entityId = 0;
        this._entityGroup = null!;
        this._userData = null;
        this._entityAssetName = "";
        this._prefabLoadConfig = null;
    }
}
