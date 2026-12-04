import { FlFrameworkEventArgs } from "../../base/framework/core/fl-framework-event-args";
import { ReferencePool } from "../../base/index";
import { IEntityGroup } from "../interface/i-entity-group";

export class HideEntityCompleteEventArgs extends FlFrameworkEventArgs {
    private _entityId: number = 0;
    private _entityAssetName: string = null!;
    private _entityGroup: IEntityGroup = null!;
    private _userData: Object | null = null;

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

    get userData(): Object | null {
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
    static create(entityId: number, entityAssetName: string, entityGroup: IEntityGroup, userData?: Object | null): HideEntityCompleteEventArgs {
        const eventArgs = ReferencePool.acquire(HideEntityCompleteEventArgs);
        eventArgs._entityId = entityId;
        eventArgs._entityAssetName = entityAssetName;
        eventArgs._entityGroup = entityGroup;
        eventArgs._userData = userData ?? null;
        return eventArgs;
    }

    override clear(): void {
        this._entityId = 0;
        this._entityAssetName = null!;
        this._entityGroup = null!;
        this._userData = null;
    }
}
