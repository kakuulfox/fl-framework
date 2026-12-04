import { IReference } from "../reference-pool/i-reference";
import { ReferencePool } from "../reference-pool/reference-pool";

export class FLAsyncTask<T = any> implements IReference {
    private _task: Promise<T> = null!;
    private _isFinished: boolean = false;
    private _finishCallback: ((data: T) => void) | null = null;
    private _rejectCallback: ((reason?: unknown) => void) | null = null;
    private _timeout: number = 0;
    private _timeoutTimer: ReturnType<typeof setTimeout> | null = null;

    clear(): void {
        this._task = null!;
        this._isFinished = false;
        this._finishCallback = null;
        this._rejectCallback = null;
        this._timeout = 0;
        this._clearTimer();
    }

    get task(): Promise<T> {
        return this._task;
    }

    static create<T = any>(finishStatus: boolean, timeout?: number): FLAsyncTask<T> {
        const task = ReferencePool.acquire(FLAsyncTask<T>);
        task._isFinished = finishStatus;
        task._timeout = timeout ?? 0;
        if (finishStatus) {
            task._task = Promise.resolve(null as T);
        } else {
            task._reset();
        }

        return task;
    }

    finish(finishStatus: boolean, data?: T, reason?: unknown): void {
        if (this._isFinished) {
            return;
        }
        if (finishStatus) {
            this._finishCallback?.(data as T);
        } else {
            this._isFinished = true;
            const rejectFn = this._rejectCallback;
            this._finishCallback = null;
            this._rejectCallback = null;
            this._clearTimer();
            rejectFn?.(reason ?? new Error("Async task failed."));
        }
    }

    private _reset(): void {
        this._isFinished = false;
        this._task = new Promise<T>((resolve, reject) => {
            this._finishCallback = (data) => {
                this._isFinished = true;
                this._finishCallback = null;
                this._rejectCallback = null;
                this._clearTimer();
                resolve(data);
            };
            this._rejectCallback = (reason) => {
                reject(reason);
            };

            if (this._timeout > 0 && typeof globalThis.setTimeout === "function") {
                this._clearTimer();
                this._timeoutTimer = globalThis.setTimeout(() => {
                    this._timeoutTimer = null;
                    this.finish(false, undefined, new Error("Async task timeout."));
                }, this._timeout);
            }
        });
    }

    private _clearTimer(): void {
        if (this._timeoutTimer !== null && typeof globalThis.clearTimeout === "function") {
            globalThis.clearTimeout(this._timeoutTimer);
        }
        this._timeoutTimer = null;
    }
}
