/*
 * @Author: Feeling
 * @Date: 2025-04-30 14:05:01
 * @LastEditTime: 2025-04-30 14:16:23
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\asset\event-args\load-asset-agent-helper-error-event-args.ts
 * @Description: 
*/
import { FlFrameworkEventArgs } from "../../base/framework/core/fl-framework-event-args";
import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { FLLoadAssetStatus } from "../enum/fl-load-asset-status";
export class LoadAssetAgentHelperErrorEventArgs extends FlFrameworkEventArgs {
    private _status: FLLoadAssetStatus;
    private _errorMessage: string;

    /**
     * 获取加载资源状态。
    */
    public get status(): FLLoadAssetStatus { return this._status; }

    /**
     * 获取错误信息。
    */
    public get errorMessage(): string { return this._errorMessage; }

    constructor() {
        super();
        this.clear();
    }


    override clear(): void {
        this._status = FLLoadAssetStatus.Success;
        this._errorMessage = null;
    }

    /**
     * 创建加载资源代理辅助器错误事件。
     * @param status 加载资源状态。
     * @param errorMessage 错误信息。
     * @returns 创建的加载资源代理辅助器错误事件。
    */
    static create(status: FLLoadAssetStatus, errorMessage: string): LoadAssetAgentHelperErrorEventArgs {
        let eventArgs = ReferencePool.acquire(LoadAssetAgentHelperErrorEventArgs);
        eventArgs._status = status;
        eventArgs._errorMessage = errorMessage;
        return eventArgs;
    }
}
