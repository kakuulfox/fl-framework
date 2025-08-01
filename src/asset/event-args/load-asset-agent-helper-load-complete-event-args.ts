/*
 * @Author: Feeling
 * @Date: 2025-04-30 14:00:44
 * @LastEditTime: 2025-04-30 14:03:18
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\asset\event-args\load-asset-agent-helper-load-complete-event-args.ts
 * @Description: 
*/
import { FlFrameworkEventArgs } from "../../base/framework/core/fl-framework-event-args";
import { ReferencePool } from "../../base/reference-pool/reference-pool";
export class LoadAssetAgentHelperLoadCompleteEventArgs extends FlFrameworkEventArgs {

    /**
     * 资源类型
    */
    private _asset: Object;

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
        this._asset = null;
    }

    /**
     * 创建加载资源代理辅助器更新事件。
     * @param type 进度类型。
     * @param progress 进度。
     * @returns 创建的加载资源代理辅助器更新事件。
    */
    static create(asset: Object): LoadAssetAgentHelperLoadCompleteEventArgs {
        let eventArgs = ReferencePool.acquire(LoadAssetAgentHelperLoadCompleteEventArgs);
        eventArgs.asset = asset;
        return eventArgs;
    }
}