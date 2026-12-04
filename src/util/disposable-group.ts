import { FLLogger } from "../base/fl-logger";

/**
 * 具备 `dispose()` 释放方法的对象契约。
 */
export interface IDisposableObject {
    /**
     * 释放所持有的资源或监听。
     */
    dispose(): void;
}

/**
 * 具备 `cancel()` 取消方法的对象契约（如定时器句柄 `ITimerHandle` 或可取消 RPC 请求）。
 */
export interface ICancelableObject {
    /**
     * 取消当前挂起任务或定时器。
     * @returns 可选取消状态。
     */
    cancel(): unknown;
}

/**
 * 可注册到 `DisposableGroup` 统一托管释放的条目类型。
 * 同时兼容解绑函数 `() => void`、`{ dispose() }`、`{ cancel() }` 以及空值安全透传。
 */
export type DisposableEntry = (() => void) | IDisposableObject | ICancelableObject | null | undefined;

/**
 * 跨引擎通用的订阅与资源释放收集器。
 * 适用于在 UI 控制器、Entity 实体、Procedure 流程或业务管理器中集中收集事件监听、定时器句柄与响应式订阅，
 * 并在界面关闭（`onClose`）、实体隐藏（`onHide`）或脚本热重载时一键幂等释放，支持对象池复用周期反复注册与清空。
 */
export class DisposableGroup implements IDisposableObject {
    private readonly _entries: Array<() => void> = [];

    /**
     * 当前已托管且尚未释放的条目数量。
     */
    public get count(): number {
        return this._entries.length;
    }

    /**
     * 注册一个可释放条目并返回原条目，便于内联链式书写。
     * @param entry 解绑函数、`{ dispose() }` 或 `{ cancel() }` 对象。
     * @returns 原样返回传入的 `entry`。
     */
    public add<T extends DisposableEntry>(entry: T): T {
        if (!entry) {
            return entry;
        }

        if (typeof entry === "function") {
            this._entries.push(entry);
            return entry;
        }

        if (typeof (entry as IDisposableObject).dispose === "function") {
            this._entries.push(() => {
                (entry as IDisposableObject).dispose();
            });
            return entry;
        }

        if (typeof (entry as ICancelableObject).cancel === "function") {
            this._entries.push(() => {
                (entry as ICancelableObject).cancel();
            });
        }

        return entry;
    }

    /**
     * 按后进先出（LIFO）顺序安全执行全部已注册的释放回调并清空列表。
     * 单个回调抛错会被捕获记录而不阻断其余条目的清理，清空后实例可在对象池下一轮生命周期继续复用。
     */
    public dispose(): void {
        if (this._entries.length === 0) {
            return;
        }

        const snapshot = this._entries.splice(0, this._entries.length);
        for (let i = snapshot.length - 1; i >= 0; i -= 1) {
            try {
                snapshot[i]();
            } catch (error) {
                FLLogger.warn("[framework][disposable] error while disposing entry", error);
            }
        }
    }

    /**
     * `dispose()` 的语义别名，便于在池化 UI / Entity 的 `onClose` / `onHide` 中直观调用。
     */
    public clear(): void {
        this.dispose();
    }
}
