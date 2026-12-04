import { FlFrameworkEventArgs } from "../../base/framework/core/fl-framework-event-args";
import { ReferencePool } from "../../base/index";

export class ShowEntityDependencyAssetEventArgs extends FlFrameworkEventArgs {
    private _entityId: number = 0;
    private _entityAssetName: string = null!;
    private _entityGroupName: string = null!;
    private _dependencyAssetName: string = null!;
    private _loadedCount: number = 0;
    private _totalCount: number = 0;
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

    get entityGroupName(): string {
        return this._entityGroupName;
    }

    get dependencyAssetName(): string {
        return this._dependencyAssetName;
    }

    get loadedCount(): number {
        return this._loadedCount;
    }

    get totalCount(): number {
        return this._totalCount;
    }

    get userData(): Object | null {
        return this._userData;
    }

    /**
     * 创建显示实体时加载依赖资源事件。
     * @param entityId 实体编号。
     * @param entityAssetName 实体资源名称。
     * @param entityGroupName 实体组名称。
     * @param dependencyAssetName 被加载的依赖资源名称。
     * @param loadedCount 当前已加载依赖资源数量。
     * @param totalCount 总共加载依赖资源数量。
     * @param userData 用户自定义数据。
     * @returns 创建的显示实体时加载依赖资源事件。
     */
    static create(entityId: number, entityAssetName: string, entityGroupName: string, dependencyAssetName: string, loadedCount: number, totalCount: number, userData?: Object | null): ShowEntityDependencyAssetEventArgs {
        const eventArgs = ReferencePool.acquire(ShowEntityDependencyAssetEventArgs);
        eventArgs._entityId = entityId;
        eventArgs._entityAssetName = entityAssetName;
        eventArgs._entityGroupName = entityGroupName;
        eventArgs._dependencyAssetName = dependencyAssetName;
        eventArgs._loadedCount = loadedCount;
        eventArgs._totalCount = totalCount;
        eventArgs._userData = userData ?? null;
        return eventArgs;
    }

    override clear(): void {
        this._entityId = 0;
        this._entityAssetName = null!;
        this._entityGroupName = null!;
        this._dependencyAssetName = null!;
        this._loadedCount = 0;
        this._totalCount = 0;
        this._userData = null;
    }
}
