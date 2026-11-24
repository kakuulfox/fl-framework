import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";

/**
 * 定时器取消异常，在 `waitSeconds` 被主动取消或模块销毁时抛出。
 */
export class TimerCancelledException extends FlFrameworkException {
    /**
     * 被取消的定时器唯一编号。
     */
    public readonly timerId: number;

    constructor(timerId: number, message = `Timer ${timerId} was cancelled.`) {
        super(message);
        this.name = "TimerCancelledException";
        this.timerId = timerId;
    }
}

/**
 * 定时器运行模式枚举。
 */
export enum TimerMode {
    /** 单次延迟触发。 */
    Once = "once",
    /** 固定间隔循环触发（无限或有限次数）。 */
    Interval = "interval",
    /** 每帧触发。 */
    EveryFrame = "every-frame",
    /** 倒计时步进触发。 */
    Countdown = "countdown"
}

/**
 * 定时器触发上下文信息。
 */
export interface TimerTickInfo {
    /**
     * 定时器唯一编号。
     */
    readonly id: number;

    /**
     * 本次触发对应的有效推进时间（秒）。
     */
    readonly deltaSeconds: number;

    /**
     * 自定时器创建以来累计推进的有效时间（秒）。
     */
    readonly elapsedSeconds: number;

    /**
     * 当前已完成触发次数（从 1 开始计数）。
     */
    readonly tickCount: number;
}

/**
 * 定时器通用回调签名。
 */
export type TimerCallback = (info: TimerTickInfo) => void;

/**
 * 倒计时步进回调签名。
 */
export type CountdownTickCallback = (remainingSeconds: number, progress: number, info: TimerTickInfo) => void;

/**
 * 通用定时器创建参数。
 */
export interface TimerScheduleOptions {
    /**
     * 所属定时器分组名称，默认 `"default"`。
     * 可按分组统一暂停、恢复、缩放倍速或批量清理（如 `"battle"`、`"ui"`）。
     */
    group?: string;

    /**
     * 绑定的宿主对象或业务标识（如 UI 控制器、实体、流程实例）。
     * 宿主销毁时可通过 `cancelByOwner(owner)` 一键清理关联定时器。
     */
    owner?: object | string;

    /**
     * 是否使用不受全局/分组暂停与倍速影响的真实流逝时间（`realElapseSeconds`），默认 `false`。
     */
    useUnscaledTime?: boolean;

    /**
     * 单个定时器独立的时间缩放倍率，默认 `1`（仅在 `useUnscaledTime` 为 `false` 时参与缩放，或直接缩放自身步进）。
     */
    timeScale?: number;

    /**
     * 可选调试标签，便于运行时诊断面板排查慢回调或残留定时器。
     */
    tag?: string;
}

/**
 * 间隔循环定时器创建参数。
 */
export interface TimerIntervalOptions extends TimerScheduleOptions {
    /**
     * 是否在下一帧轮询到来前先立即触发首次回调，默认 `false`。
     */
    immediate?: boolean;

    /**
     * 单帧内最大追帧触发次数上限（防止长卡顿帧引发死亡螺旋），默认 `10`。
     */
    maxTicksPerFrame?: number;
}

/**
 * 每帧定时器创建参数。
 */
export interface TimerEveryFrameOptions extends TimerScheduleOptions {
    /**
     * 可选持续总时长（秒）；达到后自动结束。未传或 `<= 0` 表示持续每帧运行直至手动取消。
     */
    durationSeconds?: number;

    /**
     * 自动达到 `durationSeconds` 正常结束时的完成回调。
     */
    onComplete?: () => void;
}

/**
 * 倒计时定时器创建参数。
 */
export interface TimerCountdownOptions extends TimerScheduleOptions {
    /**
     * 是否在注册时立即同步回调一次初始剩余时间（`progress = 0`），默认 `true`。
     */
    emitInitial?: boolean;

    /**
     * 单帧最大步进次数上限，默认 `10`。
     */
    maxTicksPerFrame?: number;
}

/**
 * 异步等待 `waitSeconds` 参数。
 */
export interface TimerWaitOptions extends TimerScheduleOptions {
    /**
     * 可选外部取消信号（兼容标准 `AbortSignal` 或带 `aborted` / `addEventListener` 的轻量信号对象）。
     */
    signal?: {
        readonly aborted: boolean;
        addEventListener?(type: "abort", listener: () => void, options?: { once?: boolean }): void;
        removeEventListener?(type: "abort", listener: () => void): void;
    };

    /**
     * 当定时器被取消时是否静默 `resolve(false)` 而非抛出 `TimerCancelledException`，默认 `false`。
     */
    resolveOnCancel?: boolean;
}

/**
 * 轻量定时器控制句柄。
 */
export interface ITimerHandle {
    /**
     * 定时器唯一编号。
     */
    readonly id: number;

    /**
     * 当前定时器是否仍处于活动状态（未完成且未取消）。
     */
    readonly isActive: boolean;

    /**
     * 当前定时器自身是否处于暂停状态。
     */
    readonly isPaused: boolean;

    /**
     * 暂停该定时器。
     */
    pause(): void;

    /**
     * 恢复该定时器。
     */
    resume(): void;

    /**
     * 取消该定时器。
     * @returns 若取消前仍处于活动状态则返回 `true`。
     */
    cancel(): boolean;
}

/**
 * 定时器分组快照信息。
 */
export interface TimerGroupSnapshot {
    /**
     * 分组名称。
     */
    readonly name: string;

    /**
     * 分组是否暂停。
     */
    readonly isPaused: boolean;

    /**
     * 分组时间倍率。
     */
    readonly timeScale: number;

    /**
     * 分组内当前活动定时器数量。
     */
    readonly activeCount: number;
}

/**
 * 单个活动定时器诊断快照。
 */
export interface TimerEntryDiagnosticsInfo {
    /**
     * 定时器编号。
     */
    readonly id: number;

    /**
     * 定时器模式。
     */
    readonly mode: TimerMode;

    /**
     * 所属分组。
     */
    readonly group: string;

    /**
     * 是否采用非缩放真实时间。
     */
    readonly useUnscaledTime: boolean;

    /**
     * 自身是否暂停。
     */
    readonly isPaused: boolean;

    /**
     * 累计运行秒数。
     */
    readonly elapsedSeconds: number;

    /**
     * 已触发次数。
     */
    readonly tickCount: number;

    /**
     * 调试标签。
     */
    readonly tag?: string;
}

/**
 * 定时器模块诊断快照。
 */
export interface TimerDiagnosticsSnapshot {
    /**
     * 当前活动定时器总数。
     */
    readonly activeCount: number;

    /**
     * 内部空闲池复用节点数。
     */
    readonly pooledNodeCount: number;

    /**
     * 全局是否暂停。
     */
    readonly isPaused: boolean;

    /**
     * 全局时间倍率。
     */
    readonly timeScale: number;

    /**
     * 各分组快照列表。
     */
    readonly groups: TimerGroupSnapshot[];

    /**
     * 当前活动定时器摘要（最多采样前若干条）。
     */
    readonly sampleTimers: TimerEntryDiagnosticsInfo[];
}

/**
 * 帧定时器模块公共接口。
 */
export interface ITimerModule {
    /**
     * 当前活动定时器总数。
     */
    readonly activeCount: number;

    /**
     * 全局是否处于暂停状态。
     */
    readonly isPaused: boolean;

    /**
     * 全局时间倍率。
     */
    timeScale: number;

    /**
     * 暂停全局缩放时钟定时器（不影响 `useUnscaledTime: true` 的定时器）。
     */
    pause(): void;

    /**
     * 恢复全局缩放时钟定时器。
     */
    resume(): void;

    /**
     * 注册单次延迟定时器。
     * @param delaySeconds 延迟秒数（`<= 0` 时在下一帧触发）。
     * @param callback 到期回调。
     * @param options 调度选项。
     * @returns 定时器句柄。
     */
    once(delaySeconds: number, callback: TimerCallback, options?: TimerScheduleOptions): ITimerHandle;

    /**
     * 注册无限循环间隔定时器。
     * @param intervalSeconds 间隔秒数。
     * @param callback 触发回调。
     * @param options 循环调度选项。
     * @returns 定时器句柄。
     */
    loop(intervalSeconds: number, callback: TimerCallback, options?: TimerIntervalOptions): ITimerHandle;

    /**
     * 注册指定次数的循环间隔定时器。
     * @param intervalSeconds 间隔秒数。
     * @param repeatCount 总触发次数（`<= 0` 时不创建活动定时器并返回已完成句柄）。
     * @param callback 触发回调。
     * @param options 循环调度选项。
     * @returns 定时器句柄。
     */
    repeat(intervalSeconds: number, repeatCount: number, callback: TimerCallback, options?: TimerIntervalOptions): ITimerHandle;

    /**
     * 注册每帧回调定时器。
     * @param callback 每帧触发回调。
     * @param options 每帧调度选项。
     * @returns 定时器句柄。
     */
    everyFrame(callback: TimerCallback, options?: TimerEveryFrameOptions): ITimerHandle;

    /**
     * 注册倒计时定时器。
     * @param durationSeconds 倒计时总时长（秒）。
     * @param stepSeconds 每次步进回调间隔（秒，`<= 0` 表示每帧回调）。
     * @param onTick 步进回调，传入剩余秒数与 `[0, 1]` 进度。
     * @param onComplete 倒计时归零完成回调。
     * @param options 倒计时调度选项。
     * @returns 定时器句柄。
     */
    countdown(
        durationSeconds: number,
        stepSeconds: number,
        onTick: CountdownTickCallback,
        onComplete?: () => void,
        options?: TimerCountdownOptions
    ): ITimerHandle;

    /**
     * 基于受控帧时钟异步等待指定秒数。
     * @param delaySeconds 等待秒数。
     * @param options 等待与取消配置。
     * @returns 若正常到期返回 `true`；若配置 `resolveOnCancel: true` 且被取消则返回 `false`。
     */
    waitSeconds(delaySeconds: number, options?: TimerWaitOptions): Promise<boolean>;

    /**
     * 按编号取消定时器。
     * @param timerId 定时器编号。
     * @returns 若成功取消活动定时器则返回 `true`。
     */
    cancel(timerId: number): boolean;

    /**
     * 取消绑定到指定宿主对象或标识的全部定时器。
     * @param owner 宿主对象或业务标识。
     * @returns 实际取消的定时器数量。
     */
    cancelByOwner(owner: object | string): number;

    /**
     * 取消指定分组内的全部定时器。
     * @param group 分组名称。
     * @returns 实际取消的定时器数量。
     */
    cancelGroup(group: string): number;

    /**
     * 取消当前全部活动定时器。
     * @returns 实际取消的定时器数量。
     */
    cancelAll(): number;

    /**
     * 暂停指定分组。
     * @param group 分组名称。
     */
    pauseGroup(group: string): void;

    /**
     * 恢复指定分组。
     * @param group 分组名称。
     */
    resumeGroup(group: string): void;

    /**
     * 设置指定分组的时间倍率。
     * @param group 分组名称。
     * @param timeScale 分组时间倍率（`>= 0`）。
     */
    setGroupTimeScale(group: string, timeScale: number): void;

    /**
     * 获取指定分组的时间倍率。
     * @param group 分组名称。
     * @returns 分组时间倍率。
     */
    getGroupTimeScale(group: string): number;

    /**
     * 判断指定分组是否处于暂停状态。
     * @param group 分组名称。
     * @returns 分组暂停时返回 `true`。
     */
    isGroupPaused(group: string): boolean;

    /**
     * 导出运行时诊断快照。
     * @param maxSampleCount 最大采样条目数。
     * @returns 诊断快照。
     */
    dumpDiagnosticsSnapshot(maxSampleCount?: number): TimerDiagnosticsSnapshot;
}
