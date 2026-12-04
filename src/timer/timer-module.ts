import { FLFrameworkModule } from "../base/framework/fl-framework-module";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import {
    CountdownTickCallback,
    ITimerHandle,
    ITimerModule,
    TimerCallback,
    TimerCancelledException,
    TimerCountdownOptions,
    TimerDiagnosticsSnapshot,
    TimerEntryDiagnosticsInfo,
    TimerEveryFrameOptions,
    TimerGroupSnapshot,
    TimerIntervalOptions,
    TimerMode,
    TimerScheduleOptions,
    TimerTickInfo,
    TimerWaitOptions
} from "./timer-types";

const DEFAULT_GROUP_NAME = "default";
const DEFAULT_MAX_TICKS_PER_FRAME = 10;
const MAX_POOLED_TIMER_NODES = 256;

type TimerGroupState = {
    name: string;
    isPaused: boolean;
    timeScale: number;
    activeCount: number;
};

class MutableTimerTickInfo implements TimerTickInfo {
    public id = 0;
    public deltaSeconds = 0;
    public elapsedSeconds = 0;
    public tickCount = 0;
}

class TimerNode {
    public id = 0;
    public mode: TimerMode = TimerMode.Once;
    public group = DEFAULT_GROUP_NAME;
    public groupState: TimerGroupState | null = null;
    public owner: object | string | null = null;
    public tag: string | undefined = undefined;
    public useUnscaledTime = false;
    public isPaused = false;
    public timeScale = 1;

    public delayOrInterval = 0;
    public durationSeconds = 0;
    public remainingRepeats = 1;
    public maxTicksPerFrame = DEFAULT_MAX_TICKS_PER_FRAME;
    public immediatePending = false;

    public accumulator = 0;
    public elapsedSeconds = 0;
    public tickCount = 0;
    public spawnEpoch = 0;
    public inUse = false;

    public callback: TimerCallback | null = null;
    public countdownTick: CountdownTickCallback | null = null;
    public onComplete: (() => void) | null = null;
    public onCancelInternal: ((timerId: number) => void) | null = null;

    public readonly tickInfo = new MutableTimerTickInfo();
    public prev: TimerNode | null = null;
    public next: TimerNode | null = null;

    public reset(): void {
        this.id = 0;
        this.mode = TimerMode.Once;
        this.group = DEFAULT_GROUP_NAME;
        this.groupState = null;
        this.owner = null;
        this.tag = undefined;
        this.useUnscaledTime = false;
        this.isPaused = false;
        this.timeScale = 1;
        this.delayOrInterval = 0;
        this.durationSeconds = 0;
        this.remainingRepeats = 1;
        this.maxTicksPerFrame = DEFAULT_MAX_TICKS_PER_FRAME;
        this.immediatePending = false;
        this.accumulator = 0;
        this.elapsedSeconds = 0;
        this.tickCount = 0;
        this.spawnEpoch = 0;
        this.inUse = false;
        this.callback = null;
        this.countdownTick = null;
        this.onComplete = null;
        this.onCancelInternal = null;
        this.tickInfo.id = 0;
        this.tickInfo.deltaSeconds = 0;
        this.tickInfo.elapsedSeconds = 0;
        this.tickInfo.tickCount = 0;
        this.prev = null;
        this.next = null;
    }
}

class TimerHandleImpl implements ITimerHandle {
    constructor(
        private readonly _module: TimerModule,
        public readonly id: number
    ) {
    }

    public get isActive(): boolean {
        return this._module.hasTimer(this.id);
    }

    public get isPaused(): boolean {
        return this._module.isTimerPaused(this.id);
    }

    public pause(): void {
        this._module.pauseTimer(this.id);
    }

    public resume(): void {
        this._module.resumeTimer(this.id);
    }

    public cancel(): boolean {
        return this._module.cancel(this.id);
    }
}

const INACTIVE_HANDLE: ITimerHandle = Object.freeze({
    id: 0,
    isActive: false,
    isPaused: false,
    pause(): void {
    },
    resume(): void {
    },
    cancel(): boolean {
        return false;
    }
});

/**
 * 受控帧驱动定时器模块。
 * 挂载在 `FLFrameworkLaunch.update` 下，支持全局与分组级暂停/倍速缩放、真实时钟模式、宿主作用域批量解绑及每帧零临时分配轮询。
 */
export class TimerModule extends FLFrameworkModule implements ITimerModule {
    private readonly _activeById = new Map<number, TimerNode>();
    private readonly _nodesByOwner = new Map<object | string, Set<TimerNode>>();
    private readonly _groups = new Map<string, TimerGroupState>();
    private readonly _nodePool: TimerNode[] = [];

    private _head: TimerNode | null = null;
    private _tail: TimerNode | null = null;
    private _cursorNext: TimerNode | null = null;

    private _nextId = 1;
    private _tickEpoch = 0;
    private _isUpdating = false;
    private _isPaused = false;
    private _timeScale = 1;

    /**
     * 模块轮询优先级（高于 UIModule/EntityModule/ProcedureModule，保证帧定时回调先于同帧 UI 刷新，且在 shutdown 时晚于业务层销毁）。
     * @returns 模块优先级数值。
     */
    public override get priority(): number {
        return 30;
    }

    /**
     * 模块诊断标识，供诊断系统松耦合发现。
     * @returns 诊断标识字符串。
     */
    public override get diagnosticModuleId(): string {
        return "timer";
    }

    /**
     * 当前活动定时器总数。
     * @returns 活动定时器数量。
     */
    public get activeCount(): number {
        return this._activeById.size;
    }

    /**
     * 全局缩放时钟是否处于暂停状态。
     * @returns 暂停时返回 `true`。
     */
    public get isPaused(): boolean {
        return this._isPaused;
    }

    /**
     * 获取全局时间缩放倍率。
     * @returns 当前全局时间倍率。
     */
    public get timeScale(): number {
        return this._timeScale;
    }

    /**
     * 设置全局时间缩放倍率（`>= 0`）。
     * @param value 目标时间倍率。
     */
    public set timeScale(value: number) {
        this._timeScale = this.sanitizeScale(value, "Global timer timeScale must be a finite number >= 0.");
    }

    /**
     * 初始化定时器模块。
     */
    public override init(): void {
        super.init();
        this._isPaused = false;
        this._timeScale = 1;
        this.ensureGroup(DEFAULT_GROUP_NAME);
    }

    /**
     * 每帧推进全部活动定时器（空队列或常规推进零临时对象分配）。
     * @param elapseSeconds 逻辑流逝时间（秒）。
     * @param realElapseSeconds 真实流逝时间（秒）。
     */
    public override update(elapseSeconds: number, realElapseSeconds: number): void {
        if (this._head === null) {
            return;
        }

        const safeScaledBase = elapseSeconds > 0 && Number.isFinite(elapseSeconds) ? elapseSeconds : 0;
        const safeRealBase = realElapseSeconds > 0 && Number.isFinite(realElapseSeconds) ? realElapseSeconds : 0;

        const currentEpoch = ++this._tickEpoch;
        const prevUpdating = this._isUpdating;
        const prevCursorNext = this._cursorNext;
        this._isUpdating = true;

        let firstError: unknown = null;
        try {
            let current: TimerNode | null = this._head;
            while (current !== null) {
                this._cursorNext = current.next;

                if (current.inUse && current.spawnEpoch !== currentEpoch && !current.isPaused) {
                    try {
                        this.stepNode(current, safeScaledBase, safeRealBase);
                    } catch (error) {
                        firstError ??= error;
                    }
                }

                current = this._cursorNext;
            }
        } finally {
            this._cursorNext = prevCursorNext;
            this._isUpdating = prevUpdating;
        }

        if (firstError !== null) {
            throw firstError;
        }
    }

    /**
     * 销毁模块并取消全部未完成定时器。
     */
    public override destroy(): void {
        this.cancelAll();
        this._groups.clear();
        this._nodePool.length = 0;
        this._isPaused = false;
        this._timeScale = 1;
        this._isUpdating = false;
        this._cursorNext = null;
    }

    /**
     * 暂停全局缩放时钟定时器（不影响 `useUnscaledTime: true` 的定时器）。
     */
    public pause(): void {
        this._isPaused = true;
    }

    /**
     * 恢复全局缩放时钟定时器。
     */
    public resume(): void {
        this._isPaused = false;
    }

    /**
     * 判断指定编号的定时器是否仍处于活动状态。
     * @param timerId 定时器编号。
     * @returns 活动时返回 `true`。
     */
    public hasTimer(timerId: number): boolean {
        return this._activeById.has(timerId);
    }

    /**
     * 判断指定编号的定时器自身是否暂停。
     * @param timerId 定时器编号。
     * @returns 暂停时返回 `true`。
     */
    public isTimerPaused(timerId: number): boolean {
        return this._activeById.get(timerId)?.isPaused ?? false;
    }

    /**
     * 暂停指定编号的定时器。
     * @param timerId 定时器编号。
     * @returns 若找到活动定时器则返回 `true`。
     */
    public pauseTimer(timerId: number): boolean {
        const node = this._activeById.get(timerId);
        if (!node) {
            return false;
        }
        node.isPaused = true;
        return true;
    }

    /**
     * 恢复指定编号的定时器。
     * @param timerId 定时器编号。
     * @returns 若找到活动定时器则返回 `true`。
     */
    public resumeTimer(timerId: number): boolean {
        const node = this._activeById.get(timerId);
        if (!node) {
            return false;
        }
        node.isPaused = false;
        return true;
    }

    /**
     * 注册单次延迟定时器。
     * @param delaySeconds 延迟秒数（`<= 0` 时在下一帧触发）。
     * @param callback 到期回调。
     * @param options 调度选项。
     * @returns 定时器控制句柄。
     */
    public once(delaySeconds: number, callback: TimerCallback, options?: TimerScheduleOptions): ITimerHandle {
        this.assertCallback(callback);
        const node = this.acquireNode(TimerMode.Once, options);
        node.delayOrInterval = this.sanitizeNonNegative(delaySeconds);
        node.remainingRepeats = 1;
        node.callback = callback;
        this.linkNode(node);
        return new TimerHandleImpl(this, node.id);
    }

    /**
     * 注册无限循环间隔定时器。
     * @param intervalSeconds 间隔秒数（`<= 0` 时每帧触发一次）。
     * @param callback 触发回调。
     * @param options 循环调度选项。
     * @returns 定时器控制句柄。
     */
    public loop(intervalSeconds: number, callback: TimerCallback, options?: TimerIntervalOptions): ITimerHandle {
        return this.repeat(intervalSeconds, Number.POSITIVE_INFINITY, callback, options);
    }

    /**
     * 注册指定次数的循环间隔定时器。
     * @param intervalSeconds 间隔秒数（`<= 0` 时每帧触发一次）。
     * @param repeatCount 总触发次数（`<= 0` 时直接返回非活动句柄）。
     * @param callback 触发回调。
     * @param options 循环调度选项。
     * @returns 定时器控制句柄。
     */
    public repeat(
        intervalSeconds: number,
        repeatCount: number,
        callback: TimerCallback,
        options?: TimerIntervalOptions
    ): ITimerHandle {
        this.assertCallback(callback);
        if (Number.isNaN(repeatCount) || repeatCount <= 0) {
            return INACTIVE_HANDLE;
        }

        const totalRepeats = repeatCount === Number.POSITIVE_INFINITY
            ? Number.POSITIVE_INFINITY
            : Math.floor(repeatCount);
        if (totalRepeats <= 0) {
            return INACTIVE_HANDLE;
        }

        const node = this.acquireNode(TimerMode.Interval, options);
        node.delayOrInterval = this.sanitizeNonNegative(intervalSeconds);
        node.remainingRepeats = totalRepeats;
        node.maxTicksPerFrame = this.sanitizeMaxTicks(options?.maxTicksPerFrame);
        node.immediatePending = Boolean(options?.immediate);
        node.callback = callback;
        this.linkNode(node);
        return new TimerHandleImpl(this, node.id);
    }

    /**
     * 注册每帧回调定时器。
     * @param callback 每帧触发回调。
     * @param options 每帧调度选项。
     * @returns 定时器控制句柄。
     */
    public everyFrame(callback: TimerCallback, options?: TimerEveryFrameOptions): ITimerHandle {
        this.assertCallback(callback);
        const node = this.acquireNode(TimerMode.EveryFrame, options);
        node.durationSeconds = options?.durationSeconds !== undefined && options.durationSeconds > 0 && Number.isFinite(options.durationSeconds)
            ? options.durationSeconds
            : 0;
        node.callback = callback;
        node.onComplete = options?.onComplete ?? null;
        this.linkNode(node);
        return new TimerHandleImpl(this, node.id);
    }

    /**
     * 注册倒计时定时器。
     * @param durationSeconds 倒计时总时长（秒）。
     * @param stepSeconds 每次步进回调间隔（秒，`<= 0` 表示每帧回调）。
     * @param onTick 步进回调，传入剩余秒数与 `[0, 1]` 进度。
     * @param onComplete 倒计时归零完成回调。
     * @param options 倒计时调度选项。
     * @returns 定时器控制句柄。
     */
    public countdown(
        durationSeconds: number,
        stepSeconds: number,
        onTick: CountdownTickCallback,
        onComplete?: () => void,
        options?: TimerCountdownOptions
    ): ITimerHandle {
        this.assertCallback(onTick);
        const safeDuration = this.sanitizeNonNegative(durationSeconds);
        if (safeDuration <= 0) {
            const immediateInfo: TimerTickInfo = {
                id: 0,
                deltaSeconds: 0,
                elapsedSeconds: 0,
                tickCount: 1
            };
            onTick(0, 1, immediateInfo);
            onComplete?.();
            return INACTIVE_HANDLE;
        }

        const node = this.acquireNode(TimerMode.Countdown, options);
        node.durationSeconds = safeDuration;
        node.delayOrInterval = this.sanitizeNonNegative(stepSeconds);
        node.maxTicksPerFrame = this.sanitizeMaxTicks(options?.maxTicksPerFrame);
        node.countdownTick = onTick;
        node.onComplete = onComplete ?? null;
        this.linkNode(node);

        if (options?.emitInitial ?? true) {
            node.tickInfo.id = node.id;
            node.tickInfo.deltaSeconds = 0;
            node.tickInfo.elapsedSeconds = 0;
            node.tickInfo.tickCount = 0;
            onTick(safeDuration, 0, node.tickInfo);
            if (!node.inUse) {
                return INACTIVE_HANDLE;
            }
        }

        return new TimerHandleImpl(this, node.id);
    }

    /**
     * 基于受控帧时钟异步等待指定秒数。
     * @param delaySeconds 等待秒数。
     * @param options 等待与取消配置。
     * @returns 正常到期时返回 `true`；配置 `resolveOnCancel: true` 且被取消时返回 `false`。
     */
    public waitSeconds(delaySeconds: number, options?: TimerWaitOptions): Promise<boolean> {
        const signal = options?.signal;
        const resolveOnCancel = Boolean(options?.resolveOnCancel);

        if (signal?.aborted) {
            return resolveOnCancel
                ? Promise.resolve(false)
                : Promise.reject(new TimerCancelledException(0, "Timer wait aborted before start."));
        }

        return new Promise<boolean>((resolve, reject) => {
            let settled = false;
            let handle: ITimerHandle | null = null;

            const cleanupAbort = (): void => {
                if (signal?.removeEventListener) {
                    signal.removeEventListener("abort", onAbort);
                }
            };

            const settleCancelled = (timerId: number): void => {
                if (settled) {
                    return;
                }
                settled = true;
                cleanupAbort();
                if (resolveOnCancel) {
                    resolve(false);
                } else {
                    reject(new TimerCancelledException(timerId));
                }
            };

            const onAbort = (): void => {
                if (handle) {
                    handle.cancel();
                } else {
                    settleCancelled(0);
                }
            };

            const node = this.acquireNode(TimerMode.Once, options);
            node.delayOrInterval = this.sanitizeNonNegative(delaySeconds);
            node.remainingRepeats = 1;
            node.callback = () => {
                if (settled) {
                    return;
                }
                settled = true;
                cleanupAbort();
                resolve(true);
            };
            node.onCancelInternal = settleCancelled;
            this.linkNode(node);

            if (signal?.addEventListener) {
                handle = new TimerHandleImpl(this, node.id);
                signal.addEventListener("abort", onAbort, { once: true });
            }
        });
    }

    /**
     * 按编号取消定时器。
     * @param timerId 定时器编号。
     * @returns 成功取消活动定时器时返回 `true`。
     */
    public cancel(timerId: number): boolean {
        const node = this._activeById.get(timerId);
        if (!node) {
            return false;
        }
        this.unlinkAndRecycle(node, true);
        return true;
    }

    /**
     * 取消绑定到指定宿主对象或业务标识的全部定时器。
     * @param owner 宿主对象或标识。
     * @returns 实际取消的定时器数量。
     */
    public cancelByOwner(owner: object | string): number {
        if (owner == null || this._head === null) {
            return 0;
        }

        const ownerSet = this._nodesByOwner.get(owner);
        if (!ownerSet || ownerSet.size === 0) {
            return 0;
        }

        const snapshot = Array.from(ownerSet);
        let cancelled = 0;
        for (let i = 0; i < snapshot.length; i++) {
            const node = snapshot[i];
            if (node.inUse && node.owner === owner) {
                this.unlinkAndRecycle(node, true);
                cancelled += 1;
            }
        }
        return cancelled;
    }

    /**
     * 取消指定分组内的全部定时器。
     * @param group 分组名称。
     * @returns 实际取消的定时器数量。
     */
    public cancelGroup(group: string): number {
        const groupName = this.normalizeGroupName(group);
        if (this._head === null) {
            return 0;
        }

        let cancelled = 0;
        let current: TimerNode | null = this._head;
        while (current !== null) {
            const nextNode: TimerNode | null = current.next;
            if (current.inUse && current.group === groupName) {
                this.unlinkAndRecycle(current, true);
                cancelled += 1;
            }
            current = nextNode;
        }
        return cancelled;
    }

    /**
     * 取消当前全部活动定时器。
     * @returns 实际取消的定时器数量。
     */
    public cancelAll(): number {
        let cancelled = 0;
        let current = this._head;
        while (current !== null) {
            const next = current.next;
            if (current.inUse) {
                this.unlinkAndRecycle(current, true);
                cancelled += 1;
            }
            current = next;
        }
        return cancelled;
    }

    /**
     * 暂停指定分组。
     * @param group 分组名称。
     */
    public pauseGroup(group: string): void {
        this.ensureGroup(this.normalizeGroupName(group)).isPaused = true;
    }

    /**
     * 恢复指定分组。
     * @param group 分组名称。
     */
    public resumeGroup(group: string): void {
        this.ensureGroup(this.normalizeGroupName(group)).isPaused = false;
    }

    /**
     * 设置指定分组的时间缩放倍率（`>= 0`）。
     * @param group 分组名称。
     * @param timeScale 分组时间倍率。
     */
    public setGroupTimeScale(group: string, timeScale: number): void {
        const safeScale = this.sanitizeScale(timeScale, `Timer group "${group}" timeScale must be a finite number >= 0.`);
        this.ensureGroup(this.normalizeGroupName(group)).timeScale = safeScale;
    }

    /**
     * 获取指定分组的时间缩放倍率。
     * @param group 分组名称。
     * @returns 分组时间倍率。
     */
    public getGroupTimeScale(group: string): number {
        return this._groups.get(this.normalizeGroupName(group))?.timeScale ?? 1;
    }

    /**
     * 判断指定分组是否处于暂停状态。
     * @param group 分组名称。
     * @returns 分组暂停时返回 `true`。
     */
    public isGroupPaused(group: string): boolean {
        return this._groups.get(this.normalizeGroupName(group))?.isPaused ?? false;
    }

    /**
     * 导出定时器模块运行时诊断快照。
     * @param maxSampleCount 最大采样活动定时器条数，默认 `16`。
     * @returns 只读诊断快照。
     */
    public dumpDiagnosticsSnapshot(maxSampleCount = 16): TimerDiagnosticsSnapshot {
        const groups: TimerGroupSnapshot[] = [];
        for (const group of this._groups.values()) {
            groups.push({
                name: group.name,
                isPaused: group.isPaused,
                timeScale: group.timeScale,
                activeCount: group.activeCount
            });
        }

        const limit = Math.max(0, Math.floor(maxSampleCount));
        const sampleTimers: TimerEntryDiagnosticsInfo[] = [];
        let current = this._head;
        while (current !== null && sampleTimers.length < limit) {
            if (current.inUse) {
                sampleTimers.push({
                    id: current.id,
                    mode: current.mode,
                    group: current.group,
                    useUnscaledTime: current.useUnscaledTime,
                    isPaused: current.isPaused,
                    elapsedSeconds: current.elapsedSeconds,
                    tickCount: current.tickCount,
                    tag: current.tag
                });
            }
            current = current.next;
        }

        return {
            activeCount: this._activeById.size,
            pooledNodeCount: this._nodePool.length,
            isPaused: this._isPaused,
            timeScale: this._timeScale,
            groups,
            sampleTimers
        };
    }

    private stepNode(node: TimerNode, scaledBase: number, realBase: number): void {
        const groupState = node.groupState;
        let delta: number;
        if (node.useUnscaledTime) {
            if (groupState?.isPaused) {
                return;
            }
            delta = realBase * node.timeScale;
        } else {
            if (this._isPaused || groupState?.isPaused) {
                return;
            }
            const groupScale = groupState ? groupState.timeScale : 1;
            delta = scaledBase * this._timeScale * groupScale * node.timeScale;
        }

        if (node.mode === TimerMode.Once) {
            node.elapsedSeconds += delta;
            node.accumulator += delta;
            if (node.accumulator >= node.delayOrInterval) {
                const cb = node.callback;
                node.tickCount = 1;
                node.tickInfo.id = node.id;
                node.tickInfo.deltaSeconds = node.elapsedSeconds;
                node.tickInfo.elapsedSeconds = node.elapsedSeconds;
                node.tickInfo.tickCount = 1;
                this.unlinkAndRecycle(node, false);
                cb?.(node.tickInfo);
            }
            return;
        }

        if (node.mode === TimerMode.EveryFrame) {
            if (delta <= 0 && node.durationSeconds > 0) {
                return;
            }
            let effectiveDelta = delta;
            let reachedDuration = false;
            if (node.durationSeconds > 0 && node.elapsedSeconds + delta >= node.durationSeconds) {
                effectiveDelta = Math.max(0, node.durationSeconds - node.elapsedSeconds);
                node.elapsedSeconds = node.durationSeconds;
                reachedDuration = true;
            } else {
                node.elapsedSeconds += delta;
            }

            node.tickCount += 1;
            node.tickInfo.id = node.id;
            node.tickInfo.deltaSeconds = effectiveDelta;
            node.tickInfo.elapsedSeconds = node.elapsedSeconds;
            node.tickInfo.tickCount = node.tickCount;

            const cb = node.callback;
            const onComplete = node.onComplete;
            if (reachedDuration) {
                this.unlinkAndRecycle(node, false);
                cb?.(node.tickInfo);
                onComplete?.();
            } else {
                cb?.(node.tickInfo);
            }
            return;
        }

        if (node.mode === TimerMode.Interval) {
            if (node.immediatePending) {
                node.immediatePending = false;
                this.fireIntervalTick(node, 0);
                if (!node.inUse) {
                    return;
                }
            }

            if (delta <= 0 && node.delayOrInterval > 0) {
                return;
            }

            node.elapsedSeconds += delta;
            if (node.delayOrInterval <= 0) {
                this.fireIntervalTick(node, delta);
                return;
            }

            node.accumulator += delta;
            let ticksThisFrame = 0;
            while (node.inUse && node.accumulator >= node.delayOrInterval && ticksThisFrame < node.maxTicksPerFrame) {
                node.accumulator -= node.delayOrInterval;
                ticksThisFrame += 1;
                this.fireIntervalTick(node, node.delayOrInterval);
            }

            if (node.inUse && node.accumulator >= node.delayOrInterval) {
                node.accumulator %= node.delayOrInterval;
            }
            return;
        }

        if (node.mode === TimerMode.Countdown) {
            if (delta <= 0) {
                return;
            }

            const prevElapsed = node.elapsedSeconds;
            const targetElapsed = Math.min(node.durationSeconds, prevElapsed + delta);
            const actualDelta = targetElapsed - prevElapsed;
            const completed = targetElapsed >= node.durationSeconds;

            if (node.delayOrInterval <= 0) {
                node.elapsedSeconds = targetElapsed;
                this.fireCountdownTick(node, actualDelta, completed);
                return;
            }

            const stepBase = prevElapsed - node.accumulator;
            node.accumulator += actualDelta;
            let stepsThisFrame = 0;
            let steppedElapsed = stepBase;
            while (node.inUse && node.accumulator >= node.delayOrInterval && stepsThisFrame < node.maxTicksPerFrame) {
                node.accumulator -= node.delayOrInterval;
                stepsThisFrame += 1;
                steppedElapsed = Math.min(node.durationSeconds, steppedElapsed + node.delayOrInterval);
                node.elapsedSeconds = steppedElapsed;
                const isFinalStep = completed && node.accumulator <= 1e-9 && steppedElapsed >= node.durationSeconds;
                this.fireCountdownTick(node, node.delayOrInterval, isFinalStep);
            }

            if (node.inUse) {
                node.elapsedSeconds = targetElapsed;
                if (completed) {
                    const tailDelta = node.accumulator;
                    node.accumulator = 0;
                    this.fireCountdownTick(node, tailDelta, true);
                } else if (node.accumulator >= node.delayOrInterval) {
                    node.accumulator %= node.delayOrInterval;
                }
            }
        }
    }

    private fireIntervalTick(node: TimerNode, stepDelta: number): void {
        node.tickCount += 1;
        if (node.remainingRepeats !== Number.POSITIVE_INFINITY) {
            node.remainingRepeats -= 1;
        }
        const finished = node.remainingRepeats <= 0;
        const cb = node.callback;
        node.tickInfo.id = node.id;
        node.tickInfo.deltaSeconds = stepDelta;
        node.tickInfo.elapsedSeconds = node.elapsedSeconds;
        node.tickInfo.tickCount = node.tickCount;

        if (finished) {
            this.unlinkAndRecycle(node, false);
        }
        cb?.(node.tickInfo);
    }

    private fireCountdownTick(node: TimerNode, stepDelta: number, completed: boolean): void {
        const remaining = completed ? 0 : Math.max(0, node.durationSeconds - node.elapsedSeconds);
        const progress = completed ? 1 : Math.min(1, Math.max(0, node.elapsedSeconds / node.durationSeconds));

        node.tickCount += 1;
        node.tickInfo.id = node.id;
        node.tickInfo.deltaSeconds = stepDelta;
        node.tickInfo.elapsedSeconds = node.elapsedSeconds;
        node.tickInfo.tickCount = node.tickCount;

        const onTick = node.countdownTick;
        const onComplete = node.onComplete;
        if (completed) {
            this.unlinkAndRecycle(node, false);
            onTick?.(0, 1, node.tickInfo);
            onComplete?.();
        } else {
            onTick?.(remaining, progress, node.tickInfo);
        }
    }

    private acquireNode(mode: TimerMode, options?: TimerScheduleOptions): TimerNode {
        const node = this._nodePool.pop() ?? new TimerNode();
        const id = this.allocateTimerId();
        const groupName = this.normalizeGroupName(options?.group);
        const groupState = this.ensureGroup(groupName);

        node.id = id;
        node.mode = mode;
        node.group = groupName;
        node.groupState = groupState;
        node.owner = options?.owner ?? null;
        node.tag = options?.tag;
        node.useUnscaledTime = Boolean(options?.useUnscaledTime);
        node.timeScale = options?.timeScale !== undefined
            ? this.sanitizeScale(options.timeScale, "Timer option timeScale must be a finite number >= 0.")
            : 1;
        node.spawnEpoch = this._isUpdating ? this._tickEpoch : 0;
        node.inUse = true;
        return node;
    }

    private linkNode(node: TimerNode): void {
        if (this._tail === null) {
            this._head = node;
            this._tail = node;
        } else {
            node.prev = this._tail;
            this._tail.next = node;
            this._tail = node;
        }

        this._activeById.set(node.id, node);
        if (node.owner !== null) {
            let ownerSet = this._nodesByOwner.get(node.owner);
            if (!ownerSet) {
                ownerSet = new Set<TimerNode>();
                this._nodesByOwner.set(node.owner, ownerSet);
            }
            ownerSet.add(node);
        }
        if (node.groupState) {
            node.groupState.activeCount += 1;
        }
    }

    private unlinkAndRecycle(node: TimerNode, notifyCancel: boolean): void {
        if (!node.inUse) {
            return;
        }

        const timerId = node.id;
        const nodeOwner = node.owner;
        const cancelHook = notifyCancel ? node.onCancelInternal : null;

        if (this._cursorNext === node) {
            this._cursorNext = node.next;
        }

        if (node.prev !== null) {
            node.prev.next = node.next;
        } else {
            this._head = node.next;
        }

        if (node.next !== null) {
            node.next.prev = node.prev;
        } else {
            this._tail = node.prev;
        }

        this._activeById.delete(timerId);
        if (nodeOwner !== null) {
            const ownerSet = this._nodesByOwner.get(nodeOwner);
            if (ownerSet) {
                ownerSet.delete(node);
                if (ownerSet.size === 0) {
                    this._nodesByOwner.delete(nodeOwner);
                }
            }
        }
        if (node.groupState && node.groupState.activeCount > 0) {
            node.groupState.activeCount -= 1;
        }

        node.reset();
        if (this._nodePool.length < MAX_POOLED_TIMER_NODES) {
            this._nodePool.push(node);
        }

        cancelHook?.(timerId);
    }

    private allocateTimerId(): number {
        let id = this._nextId;
        this._nextId = id >= 0x7fffffff ? 1 : id + 1;
        while (this._activeById.has(id)) {
            id = this._nextId;
            this._nextId = id >= 0x7fffffff ? 1 : id + 1;
        }
        return id;
    }

    private ensureGroup(groupName: string): TimerGroupState {
        let state = this._groups.get(groupName);
        if (!state) {
            state = {
                name: groupName,
                isPaused: false,
                timeScale: 1,
                activeCount: 0
            };
            this._groups.set(groupName, state);
        }
        return state;
    }

    private normalizeGroupName(group?: string): string {
        if (group === undefined) {
            return DEFAULT_GROUP_NAME;
        }
        const trimmed = String(group).trim();
        if (!trimmed) {
            throw new FlFrameworkException("Timer group name cannot be empty.");
        }
        return trimmed;
    }

    private sanitizeNonNegative(value: number): number {
        if (typeof value !== "number" || Number.isNaN(value) || value <= 0) {
            return 0;
        }
        return value;
    }

    private sanitizeScale(value: number, errorMessage: string): number {
        if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
            throw new FlFrameworkException(errorMessage);
        }
        return value;
    }

    private sanitizeMaxTicks(value?: number): number {
        if (value === undefined) {
            return DEFAULT_MAX_TICKS_PER_FRAME;
        }
        if (typeof value !== "number" || !Number.isFinite(value) || value < 1) {
            return 1;
        }
        return Math.floor(value);
    }

    private assertCallback(callback: unknown): void {
        if (typeof callback !== "function") {
            throw new FlFrameworkException("Timer callback must be a function.");
        }
    }
}
