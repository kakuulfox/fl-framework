import { FlFrameworkEventArgs } from "../../base/framework/core/fl-framework-event-args";
import { ReferencePool } from "../../base/index";

export class ShowEntityUpdateEventArgs extends FlFrameworkEventArgs {
    private _entityId: number = 0;
    private _entityAssetName: string = null!;
    private _entityGroupName: string = null!;
    private _userData: Object | null = null;
    private _progress: number = 0;

    constructor() {
        super();
        this.clear();
    }

    get entityId(): number {
        return this._entityId;
    }

    get progress(): number {
        return this._progress;
    }

    get userData(): Object | null {
        return this._userData;
    }

    get entityGroupName(): string {
        return this._entityGroupName;
    }

    get entityAssetName(): string {
        return this._entityAssetName;
    }

    /**
     * 创建显示实体进度更新事件。
     * @param entityId 实体编号。
     * @param entityAssetName 实体资源名称。
     * @param entityGroupName 实体所属的实体组名称。
     * @param progress 显示实体进度。
     * @param userData 用户自定义数据。
     * @returns 创建的显示实体进度更新事件。
     */
    static create(entityId: number, entityAssetName: string, entityGroupName: string, progress: number, userData?: Object | null): ShowEntityUpdateEventArgs {
        const eventArgs = ReferencePool.acquire(ShowEntityUpdateEventArgs);
        eventArgs._entityId = entityId;
        eventArgs._entityAssetName = entityAssetName;
        eventArgs._entityGroupName = entityGroupName;
        eventArgs._progress = progress;
        eventArgs._userData = userData ?? null;
        return eventArgs;
    }

    override clear(): void {
        this._entityId = 0;
        this._entityAssetName = null!;
        this._entityGroupName = null!;
        this._userData = null;
        this._progress = 0;
    }
}
