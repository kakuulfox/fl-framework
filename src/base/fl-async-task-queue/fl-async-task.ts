

/*
 * @Author: Feeling
 * @Date: 2025-06-26 10:54:40
 * @LastEditTime: 2025-06-26 11:14:28
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\fl-async-task-queue\fl-async-task.ts
 * @Description: 封装 promise，防止重复调用 resolve 函数报错以及添加超时功能，可重复使用
*/

import { IReference } from "../reference-pool/i-reference";
import { ReferencePool } from "../reference-pool/reference-pool";

export class FLAsyncTask<T = any> implements IReference {

    private _task: Promise<T>;
    private _isFinished: boolean = false;
    private _finishCallback: (data: T) => void;
    private _rejectCallback: (reason?: unknown) => void;
    private _timeout: number = 0;

    private _timeoutTimer: ReturnType<typeof setTimeout> = null;

    clear(): void {
        this._task = null;
        this._isFinished = false;
        this._finishCallback = null;
        this._rejectCallback = null;
        this._timeout = 0;
        if (this._timeoutTimer) {
            clearTimeout(this._timeoutTimer);
            this._timeoutTimer = null;
        }
    }

    get task() {
        return this._task;
    }

    static create<T = any>(finishStatus: boolean, timeout?: number): FLAsyncTask<T> {
        const task = ReferencePool.acquire(FLAsyncTask<T>);
        task._isFinished = finishStatus;
        task._timeout = timeout;
        if (finishStatus) {
            task._task = new Promise<T>((resolve) => {
                resolve(null);
            });
        } else {
            task._reset();
        }

        return task;
    }

    finish(finishStatus: boolean, data?: T, reason?: unknown) {
        if (this._isFinished) {
            return;
        }
        if (finishStatus) {
            this._finishCallback(data);
        } else {
            this._isFinished = true;
            this._rejectCallback(reason ?? new Error("Async task failed."));
            this._finishCallback = null;
            this._rejectCallback = null;
            if (this._timeoutTimer) {
                clearTimeout(this._timeoutTimer);
                this._timeoutTimer = null;
            }
        }
    }

    private _reset() {
        this._isFinished = false;
        this._task = new Promise<T>((resolve, reject) => {
            this._finishCallback = (data) => {
                resolve(data);
                this._isFinished = true;
                this._finishCallback = null;
                this._rejectCallback = null;

                if (this._timeoutTimer) {
                    clearTimeout(this._timeoutTimer);
                    this._timeoutTimer = null;
                }
            }
            this._rejectCallback = (reason) => {
                reject(reason);
            };

            if (this._timeout) {
                if (this._timeoutTimer) {
                    clearTimeout(this._timeoutTimer);
                    this._timeoutTimer = null;
                }
                this._timeoutTimer = setTimeout(() => {
                    this._timeoutTimer = null;
                    this.finish(false, undefined, new Error("Async task timeout."));
                }, this._timeout);
            }
        });
    }
}
