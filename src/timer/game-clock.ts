import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;

/**
 * 星期枚举值（`0` = 周日，`1` = 周一，...，`6` = 周六）。
 */
export type DayOfWeekIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/**
 * 纯客户端跨日/跨周/跨月结算规则参数。
 * 框架不内置具体游戏的运营刷新点或时区策略，统一由业务侧按需传入。
 */
export interface ResetScheduleOptions {
    /**
     * 每日结算刷新小时（整数 `0` ~ `23`），默认 `0`（例如凌晨 5 点刷新传 `5`）。
     */
    readonly resetHour?: number;

    /**
     * 每日结算刷新分钟（整数 `0` ~ `59`），默认 `0`。
     */
    readonly resetMinute?: number;

    /**
     * 固定结算时区相对 UTC 的偏移分钟数（例如锁定 `UTC+8` 传 `480`，`UTC+0` 传 `0`）。
     * 未传时默认读取运行设备当前本地时区偏移。
     */
    readonly utcOffsetMinutes?: number;

    /**
     * 每周结算起始星期（`1` 表示周一，`0` 表示周日），默认 `1`（周一）。
     */
    readonly weekStartDay?: DayOfWeekIndex;
}

/**
 * 时钟时间源提供器（便于测试环境注入受控时钟）。
 */
export interface GameClockProviders {
    /**
     * 返回当前挂钟毫秒时间戳（默认 `Date.now`）。
     */
    readonly wallNowMs?: () => number;

    /**
     * 返回单调递增毫秒计时（默认优先使用 `performance.now`，不可用时回退至 `wallNowMs`）。
     */
    readonly monotonicNowMs?: () => number;
}

/**
 * 归一化后的结算规则内部结构。
 */
interface NormalizedResetOptions {
    /** 每日刷新偏移毫秒数。 */
    readonly resetOffsetMs: number;
    /** 显式指定的时区偏移分钟数（未指定时为 `undefined`）。 */
    readonly fixedUtcOffsetMinutes: number | undefined;
    /** 每周起始日（0~6）。 */
    readonly weekStartDay: DayOfWeekIndex;
}

function defaultMonotonicNowMs(): number {
    if (typeof performance !== "undefined" && typeof performance.now === "function") {
        return performance.now();
    }
    return Date.now();
}

function normalizeResetOptions(options?: ResetScheduleOptions): NormalizedResetOptions {
    const resetHour = options?.resetHour ?? 0;
    const resetMinute = options?.resetMinute ?? 0;
    const weekStartDay = options?.weekStartDay ?? 1;

    if (!Number.isInteger(resetHour) || resetHour < 0 || resetHour > 23) {
        throw new FlFrameworkException(`[GameClock] Invalid resetHour "${resetHour}". Expected integer in [0, 23].`);
    }
    if (!Number.isInteger(resetMinute) || resetMinute < 0 || resetMinute > 59) {
        throw new FlFrameworkException(`[GameClock] Invalid resetMinute "${resetMinute}". Expected integer in [0, 59].`);
    }
    if (!Number.isInteger(weekStartDay) || weekStartDay < 0 || weekStartDay > 6) {
        throw new FlFrameworkException(`[GameClock] Invalid weekStartDay "${weekStartDay}". Expected integer in [0, 6].`);
    }

    const fixedUtcOffsetMinutes = options?.utcOffsetMinutes;
    if (fixedUtcOffsetMinutes !== undefined && (!Number.isFinite(fixedUtcOffsetMinutes) || fixedUtcOffsetMinutes < -840 || fixedUtcOffsetMinutes > 840)) {
        throw new FlFrameworkException(`[GameClock] Invalid utcOffsetMinutes "${fixedUtcOffsetMinutes}". Expected finite minutes in [-840, 840].`);
    }

    return {
        resetOffsetMs: (resetHour * 60 + resetMinute) * MS_PER_MINUTE,
        fixedUtcOffsetMinutes,
        weekStartDay: weekStartDay as DayOfWeekIndex
    };
}

function resolveUtcOffsetMinutes(timestampMs: number, fixedOffsetMinutes: number | undefined): number {
    if (fixedOffsetMinutes !== undefined) {
        return fixedOffsetMinutes;
    }
    return -new Date(timestampMs).getTimezoneOffset();
}

function toLogicalWallMs(timestampMs: number, norm: NormalizedResetOptions): number {
    const offsetMin = resolveUtcOffsetMinutes(timestampMs, norm.fixedUtcOffsetMinutes);
    return timestampMs + offsetMin * MS_PER_MINUTE - norm.resetOffsetMs;
}

function getLogicalDayIndex(timestampMs: number, norm: NormalizedResetOptions): number {
    return Math.floor(toLogicalWallMs(timestampMs, norm) / MS_PER_DAY);
}

function getLogicalWeekIndex(dayIndex: number, weekStartDay: DayOfWeekIndex): number {
    // 1970-01-01 (dayIndex = 0) 为星期四 (4)
    const epochOffset = (4 - weekStartDay + 7) % 7;
    return Math.floor((dayIndex + epochOffset) / 7);
}

/**
 * 判断两个毫秒时间戳是否处于同一个逻辑结算日内。
 * @param timeMsA 第一个毫秒时间戳。
 * @param timeMsB 第二个毫秒时间戳。
 * @param options 结算刷新点与时区规则。
 * @returns 同一结算日返回 `true`。
 */
export function isSameResetDay(timeMsA: number, timeMsB: number, options?: ResetScheduleOptions): boolean {
    const norm = normalizeResetOptions(options);
    return getLogicalDayIndex(timeMsA, norm) === getLogicalDayIndex(timeMsB, norm);
}

/**
 * 计算从 `startMs` 到 `endMs` 跨越了多少个每日结算刷新点（若 `endMs < startMs` 则返回负数）。
 * @param startMs 起始毫秒时间戳。
 * @param endMs 结束毫秒时间戳。
 * @param options 结算刷新点与时区规则。
 * @returns 跨越的结算日数量。
 */
export function getCrossedResetDays(startMs: number, endMs: number, options?: ResetScheduleOptions): number {
    const norm = normalizeResetOptions(options);
    return getLogicalDayIndex(endMs, norm) - getLogicalDayIndex(startMs, norm);
}

/**
 * 判断两个毫秒时间戳是否处于同一个逻辑结算周内。
 * @param timeMsA 第一个毫秒时间戳。
 * @param timeMsB 第二个毫秒时间戳。
 * @param options 结算刷新点、时区与周起始日规则。
 * @returns 同一结算周返回 `true`。
 */
export function isSameResetWeek(timeMsA: number, timeMsB: number, options?: ResetScheduleOptions): boolean {
    const norm = normalizeResetOptions(options);
    const weekA = getLogicalWeekIndex(getLogicalDayIndex(timeMsA, norm), norm.weekStartDay);
    const weekB = getLogicalWeekIndex(getLogicalDayIndex(timeMsB, norm), norm.weekStartDay);
    return weekA === weekB;
}

/**
 * 计算从 `startMs` 到 `endMs` 跨越了多少个每周结算刷新点。
 * @param startMs 起始毫秒时间戳。
 * @param endMs 结束毫秒时间戳。
 * @param options 结算刷新点、时区与周起始日规则。
 * @returns 跨越的结算周数量。
 */
export function getCrossedResetWeeks(startMs: number, endMs: number, options?: ResetScheduleOptions): number {
    const norm = normalizeResetOptions(options);
    const weekA = getLogicalWeekIndex(getLogicalDayIndex(startMs, norm), norm.weekStartDay);
    const weekB = getLogicalWeekIndex(getLogicalDayIndex(endMs, norm), norm.weekStartDay);
    return weekB - weekA;
}

/**
 * 判断两个毫秒时间戳是否处于同一个逻辑结算自然月内（每月 1 日的 `resetHour:resetMinute` 为月界）。
 * @param timeMsA 第一个毫秒时间戳。
 * @param timeMsB 第二个毫秒时间戳。
 * @param options 结算刷新点与时区规则。
 * @returns 同一结算月返回 `true`。
 */
export function isSameResetMonth(timeMsA: number, timeMsB: number, options?: ResetScheduleOptions): boolean {
    const norm = normalizeResetOptions(options);
    const dateA = new Date(toLogicalWallMs(timeMsA, norm));
    const dateB = new Date(toLogicalWallMs(timeMsB, norm));
    return dateA.getUTCFullYear() === dateB.getUTCFullYear() && dateA.getUTCMonth() === dateB.getUTCMonth();
}

/**
 * 计算自 `fromMs` 起下一次每日结算刷新的精确毫秒时间戳（若 `fromMs` 恰好落在刷新整点，则返回下一天的刷新点）。
 * @param fromMs 基准毫秒时间戳。
 * @param options 结算刷新点与时区规则。
 * @returns 下一次每日刷新毫秒时间戳。
 */
export function getNextDailyResetMs(fromMs: number, options?: ResetScheduleOptions): number {
    const norm = normalizeResetOptions(options);
    const nextDayIndex = getLogicalDayIndex(fromMs, norm) + 1;
    const offsetMin = resolveUtcOffsetMinutes(fromMs, norm.fixedUtcOffsetMinutes);
    return nextDayIndex * MS_PER_DAY + norm.resetOffsetMs - offsetMin * MS_PER_MINUTE;
}

/**
 * 计算距离下一次每日结算刷新的剩余秒数（向上取整至非负秒数，或精确浮点秒数）。
 * @param fromMs 基准毫秒时间戳。
 * @param options 结算刷新点与时区规则。
 * @returns 剩余秒数（浮点数，`>= 0`）。
 */
export function getSecondsUntilNextDailyReset(fromMs: number, options?: ResetScheduleOptions): number {
    return Math.max(0, (getNextDailyResetMs(fromMs, options) - fromMs) / 1000);
}

/**
 * 计算自 `fromMs` 起下一次每周结算刷新的精确毫秒时间戳。
 * @param fromMs 基准毫秒时间戳。
 * @param options 结算刷新点、时区与周起始日规则。
 * @returns 下一次每周刷新毫秒时间戳。
 */
export function getNextWeeklyResetMs(fromMs: number, options?: ResetScheduleOptions): number {
    const norm = normalizeResetOptions(options);
    const dayIndex = getLogicalDayIndex(fromMs, norm);
    const currentWeekIndex = getLogicalWeekIndex(dayIndex, norm.weekStartDay);
    const epochOffset = (4 - norm.weekStartDay + 7) % 7;
    const nextWeekStartDayIndex = (currentWeekIndex + 1) * 7 - epochOffset;
    const offsetMin = resolveUtcOffsetMinutes(fromMs, norm.fixedUtcOffsetMinutes);
    return nextWeekStartDayIndex * MS_PER_DAY + norm.resetOffsetMs - offsetMin * MS_PER_MINUTE;
}

/**
 * 计算距离下一次每周结算刷新的剩余秒数。
 * @param fromMs 基准毫秒时间戳。
 * @param options 结算刷新点、时区与周起始日规则。
 * @returns 剩余秒数（浮点数，`>= 0`）。
 */
export function getSecondsUntilNextWeeklyReset(fromMs: number, options?: ResetScheduleOptions): number {
    return Math.max(0, (getNextWeeklyResetMs(fromMs, options) - fromMs) / 1000);
}

/**
 * 纯客户端被动基准时钟（不发起任何网络请求）。
 * 默认使用本地时间；若联网项目由业务层被动注入一次基准时间戳（`syncTimeMs`），内部将基于单调时钟锚定推进，防止运行中途修改系统时间导致时间跳变。
 */
export class GameClock {
    private readonly _wallNowMs: () => number;
    private readonly _monotonicNowMs: () => number;
    private _defaultSchedule: ResetScheduleOptions;
    private _syncedBaseTimeMs: number | null = null;
    private _syncedAtMonotonicMs = 0;

    /**
     * 创建客户端游戏时钟实例。
     * @param defaultSchedule 可选默认结算规则。
     * @param providers 可选时钟源注入（用于测试）。
     */
    public constructor(defaultSchedule: ResetScheduleOptions = {}, providers: GameClockProviders = {}) {
        normalizeResetOptions(defaultSchedule);
        this._defaultSchedule = { ...defaultSchedule };
        this._wallNowMs = providers.wallNowMs ?? (() => Date.now());
        this._monotonicNowMs = providers.monotonicNowMs ?? defaultMonotonicNowMs;
    }

    /**
     * 当前是否已注入外部基准时间。
     * @returns 已注入时返回 `true`。
     */
    public get isSynced(): boolean {
        return this._syncedBaseTimeMs !== null;
    }

    /**
     * 获取当前实例的默认结算规则。
     * @returns 默认结算规则。
     */
    public get defaultSchedule(): ResetScheduleOptions {
        return this._defaultSchedule;
    }

    /**
     * 更新当前实例的默认结算规则。
     * @param schedule 新的默认结算规则。
     */
    public setDefaultSchedule(schedule: ResetScheduleOptions): void {
        normalizeResetOptions(schedule);
        this._defaultSchedule = { ...schedule };
    }

    /**
     * 被动注入外部基准毫秒时间戳（如登录/心跳回包携带的时间戳），并以单调时钟锚定后续流逝时间。
     * @param referenceTimestampMs 外部基准毫秒时间戳。
     */
    public syncTimeMs(referenceTimestampMs: number): void {
        if (!Number.isFinite(referenceTimestampMs)) {
            throw new FlFrameworkException(`[GameClock] Invalid referenceTimestampMs "${referenceTimestampMs}".`);
        }
        this._syncedBaseTimeMs = referenceTimestampMs;
        this._syncedAtMonotonicMs = this._monotonicNowMs();
    }

    /**
     * 被动注入外部基准秒级时间戳。
     * @param referenceTimestampSeconds 外部基准秒级时间戳。
     */
    public syncTimeSeconds(referenceTimestampSeconds: number): void {
        this.syncTimeMs(referenceTimestampSeconds * 1000);
    }

    /**
     * 清除已注入的基准锚点，恢复使用本地挂钟时间。
     */
    public resetSync(): void {
        this._syncedBaseTimeMs = null;
        this._syncedAtMonotonicMs = 0;
    }

    /**
     * 获取当前毫秒时间戳（若已调用 `syncTimeMs` 则返回单调推进后的基准时间，否则返回本地当前时间）。
     * @returns 当前毫秒时间戳。
     */
    public nowMs(): number {
        if (this._syncedBaseTimeMs === null) {
            return this._wallNowMs();
        }
        const elapsed = Math.max(0, this._monotonicNowMs() - this._syncedAtMonotonicMs);
        return Math.round(this._syncedBaseTimeMs + elapsed);
    }

    /**
     * 获取当前秒级时间戳（向下取整）。
     * @returns 当前秒级时间戳。
     */
    public nowSeconds(): number {
        return Math.floor(this.nowMs() / 1000);
    }

    /**
     * 判断给定历史时间戳与当前时钟时刻是否处于同一逻辑结算日。
     * @param timestampMs 历史毫秒时间戳。
     * @param overrideOptions 可选覆盖结算规则。
     * @returns 同一结算日返回 `true`。
     */
    public isSameResetDayAsNow(timestampMs: number, overrideOptions?: ResetScheduleOptions): boolean {
        return isSameResetDay(timestampMs, this.nowMs(), overrideOptions ?? this._defaultSchedule);
    }

    /**
     * 计算从给定历史时间戳到当前时钟时刻跨越的结算天数。
     * @param startMs 起始毫秒时间戳。
     * @param overrideOptions 可选覆盖结算规则。
     * @returns 跨越的结算天数。
     */
    public getCrossedResetDaysToNow(startMs: number, overrideOptions?: ResetScheduleOptions): number {
        return getCrossedResetDays(startMs, this.nowMs(), overrideOptions ?? this._defaultSchedule);
    }

    /**
     * 获取自当前时钟时刻起距离下一次每日刷新的剩余秒数。
     * @param overrideOptions 可选覆盖结算规则。
     * @returns 剩余秒数。
     */
    public getSecondsUntilDailyReset(overrideOptions?: ResetScheduleOptions): number {
        return getSecondsUntilNextDailyReset(this.nowMs(), overrideOptions ?? this._defaultSchedule);
    }

    /**
     * 获取自当前时钟时刻起距离下一次每周刷新的剩余秒数。
     * @param overrideOptions 可选覆盖结算规则。
     * @returns 剩余秒数。
     */
    public getSecondsUntilWeeklyReset(overrideOptions?: ResetScheduleOptions): number {
        return getSecondsUntilNextWeeklyReset(this.nowMs(), overrideOptions ?? this._defaultSchedule);
    }
}
