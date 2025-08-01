

/*
 * @Author: Feeling
 * @Date: 2025-03-24 18:28:50
 * @LastEditTime: 2025-04-30 14:16:42
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\asset\event-args\load-asset-agent-helper-update-event-args.ts
 * @Description: 加载资源代理辅助器更新事件。
*/

import { FlFrameworkEventArgs } from "../../base/framework/core/fl-framework-event-args";
import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { FLLoadAssetProgressType } from "../enum/fl-load-asset-progress-type";
export class LoadAssetAgentHelperUpdateEventArgs extends FlFrameworkEventArgs {
    private _type: FLLoadAssetProgressType;
    private _progress: number;

    /**
     * 资源类型
    */
    public get type(): FLLoadAssetProgressType { return this._type; }

    /**
     * 进度
    */
    public get progress(): number { return this._progress; }

    constructor() {
        super();
        this.clear();
    }


    override clear(): void {
        this._progress = 0;
        this._type = FLLoadAssetProgressType.Unknown;
    }

    /**
     * 创建加载资源代理辅助器更新事件。
     * @param type 进度类型。
     * @param progress 进度。
     * @returns 创建的加载资源代理辅助器更新事件。
    */
    static create(type: FLLoadAssetProgressType, progress: number): LoadAssetAgentHelperUpdateEventArgs {
        let eventArgs = ReferencePool.acquire(LoadAssetAgentHelperUpdateEventArgs);
        eventArgs._type = type;
        eventArgs._progress = progress;
        return eventArgs;
    }
}