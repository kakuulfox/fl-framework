import { FlFrameworkEventArgs } from "../../base/framework/core/fl-framework-event-args";
import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { FLLoadAssetStatus } from "../enum/fl-load-asset-status";

export class LoadAssetAgentHelperErrorEventArgs extends FlFrameworkEventArgs {
    private _status: FLLoadAssetStatus = FLLoadAssetStatus.Success;
    private _errorMessage: string = null!;

    /**
     * 获取加载资源状态。
     */
    public get status(): FLLoadAssetStatus {
        return this._status;
    }

    /**
     * 获取错误信息。
     */
    public get errorMessage(): string {
        return this._errorMessage;
    }

    constructor() {
        super();
        this.clear();
    }

    override clear(): void {
        this._status = FLLoadAssetStatus.Success;
        this._errorMessage = null!;
    }

    /**
     * 创建加载资源代理辅助器错误事件。
     * @param status 加载资源状态。
     * @param errorMessage 错误信息。
     * @returns 创建的加载资源代理辅助器错误事件。
     */
    static create(status: FLLoadAssetStatus, errorMessage: string): LoadAssetAgentHelperErrorEventArgs {
        const eventArgs = ReferencePool.acquire(LoadAssetAgentHelperErrorEventArgs);
        eventArgs._status = status;
        eventArgs._errorMessage = errorMessage;
        return eventArgs;
    }
}
