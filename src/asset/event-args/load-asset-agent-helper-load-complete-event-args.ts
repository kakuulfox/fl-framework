import { FlFrameworkEventArgs } from "../../base/framework/core/fl-framework-event-args";
import { ReferencePool } from "../../base/reference-pool/reference-pool";

export class LoadAssetAgentHelperLoadCompleteEventArgs extends FlFrameworkEventArgs {
    private _asset: Object = null!;

    /**
     * 获取加载的资源。
     * @returns 资源。
     */
    public get asset(): Object {
        return this._asset;
    }

    private set asset(value: Object) {
        this._asset = value;
    }

    constructor() {
        super();
        this.clear();
    }

    override clear(): void {
        this._asset = null!;
    }

    /**
     * 创建加载资源代理辅助器更新事件。
     * @param asset 加载完成的资源对象。
     * @returns 创建的加载资源代理辅助器更新事件。
     */
    static create(asset: Object): LoadAssetAgentHelperLoadCompleteEventArgs {
        const eventArgs = ReferencePool.acquire(LoadAssetAgentHelperLoadCompleteEventArgs);
        eventArgs.asset = asset;
        return eventArgs;
    }
}
