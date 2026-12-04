import { FlFrameworkException } from "../../base/framework/core/fl-framework-exception";
import { IResponseMessage } from "../interface/message/i-response-message";
import { INetRpcRequest } from "../interface/i-net-rpc-request";

/**
 * 网络层内部使用的 RPC 请求句柄实现。
 */
export class NetRpcRequest<TResult extends IResponseMessage = IResponseMessage> implements INetRpcRequest<TResult> {
    private readonly _task: Promise<TResult>;
    private _resolve: ((value: TResult) => void) | null = null;
    private _reject: ((reason?: unknown) => void) | null = null;
    private _isCompleted = false;
    private _isCancelled = false;
    private _timeoutTimer: ReturnType<typeof setTimeout> | null = null;
    private _cleanup: (() => void) | null;

    /**
     * 当前 RPC 请求序号。
     */
    readonly sequence: number;

    constructor(sequence: number, timeout: number, cleanup: () => void) {
        this.sequence = sequence;
        this._cleanup = cleanup;
        this._task = new Promise<TResult>((resolve, reject) => {
            this._resolve = resolve;
            this._reject = reject;
        });

        if (timeout > 0 && typeof globalThis.setTimeout === "function") {
            this._timeoutTimer = globalThis.setTimeout(() => {
                this._timeoutTimer = null;
                this.reject(new Error("Async task timeout."));
            }, timeout);
        }
    }

    /**
     * 获取当前 RPC 的异步结果。
     * @returns RPC 完成后返回的响应结果 Promise。
     */
    get task(): Promise<TResult> {
        return this._task;
    }

    /**
     * 获取当前 RPC 是否已经结束。
     * @returns 已完成、失败、超时或取消后返回 `true`。
     */
    get isCompleted(): boolean {
        return this._isCompleted;
    }

    /**
     * 获取当前 RPC 是否由业务层主动取消。
     * @returns 业务主动调用 `cancel` 后返回 `true`。
     */
    get isCancelled(): boolean {
        return this._isCancelled;
    }

    /**
     * 成功结束当前 RPC。
     * @param data 响应消息。
     * @returns 是否成功结束。
     */
    resolve(data: TResult): boolean {
        if (this._isCompleted) {
            return false;
        }

        this._isCompleted = true;
        const resolveFn = this._resolve;
        this._finalize();
        resolveFn?.(data);
        return true;
    }

    /**
     * 失败结束当前 RPC。
     * @param reason 失败原因。
     * @returns 是否成功结束。
     */
    reject(reason?: unknown): boolean {
        if (this._isCompleted) {
            return false;
        }

        this._isCompleted = true;
        const rejectFn = this._reject;
        this._finalize();
        rejectFn?.(reason ?? new Error("Async task failed."));
        return true;
    }

    /**
     * 主动取消当前 RPC 请求。
     * @param reason 可选取消原因。
     * @returns 本次调用是否成功触发取消。
     */
    cancel(reason?: unknown): boolean {
        if (this._isCompleted) {
            return false;
        }

        this._isCancelled = true;
        return this.reject(reason ?? new FlFrameworkException("RPC request cancelled."));
    }

    private _finalize(): void {
        this._clearTimer();
        const cleanupFn = this._cleanup;
        this._cleanup = null;
        this._resolve = null;
        this._reject = null;
        cleanupFn?.();
    }

    private _clearTimer(): void {
        if (this._timeoutTimer && typeof globalThis.clearTimeout === "function") {
            globalThis.clearTimeout(this._timeoutTimer);
            this._timeoutTimer = null;
        }
    }
}
