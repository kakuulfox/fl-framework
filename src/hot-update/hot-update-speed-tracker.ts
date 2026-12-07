/**
 * 热更新实时网速与预计剩余时间采样快照。
 */
export interface HotUpdateSpeedSampleResult {
    /**
     * 滑动窗口实时下载速度（字节/秒，四舍五入整数）。
     */
    readonly bytesPerSecond: number;

    /**
     * 本次会话平均下载速度（字节/秒，不含断点续传已落盘历史字节）。
     */
    readonly averageBytesPerSecond: number;

    /**
     * 预计剩余下载秒数；剩余字节为 `0` 时返回 `0`，速度为 `0` 无法估算时返回 `null`。
     */
    readonly etaSeconds: number | null;
}

/**
 * 滑动窗口配置项。
 */
export interface HotUpdateSpeedTrackerOptions {
    /**
     * 环形采样缓冲容量（默认 `16`）。
     */
    readonly maxSamples?: number;

    /**
     * 计算瞬时网速的最大滑动时间窗口毫秒数（默认 `3000` 毫秒）。
     */
    readonly windowMs?: number;
}

/**
 * 零堆分配的热更新滑动窗口网速与剩余时间（ETA）统计器。
 * 自动扣除断点续传已存在于本地的基线字节，避免续传启动瞬间出现虚高网速。
 */
export class HotUpdateSpeedTracker {
    private readonly _capacity: number;
    private readonly _windowMs: number;
    private readonly _sampleBytes: Float64Array;
    private readonly _sampleTimes: Float64Array;
    private _head = 0;
    private _count = 0;
    private _started = false;
    private _hasProgressSample = false;
    private _sessionStartMs = 0;
    private _baselineBytes = 0;
    private _lastObservedBytes = 0;

    /**
     * 创建滑动窗口网速统计器。
     * @param options 窗口大小与容量配置。
     */
    public constructor(options: HotUpdateSpeedTrackerOptions = {}) {
        this._capacity = Math.max(4, Math.floor(options.maxSamples ?? 16));
        this._windowMs = Math.max(250, Math.floor(options.windowMs ?? 3000));
        this._sampleBytes = new Float64Array(this._capacity);
        this._sampleTimes = new Float64Array(this._capacity);
    }

    /**
     * 重置统计器状态（在开始新一轮下载会话时调用）。
     * @param nowMs 当前毫秒时间戳。
     */
    public reset(nowMs = Date.now()): void {
        this._head = 0;
        this._count = 0;
        this._started = true;
        this._hasProgressSample = false;
        this._sessionStartMs = nowMs;
        this._baselineBytes = 0;
        this._lastObservedBytes = 0;
        this.pushSample(0, nowMs);
    }

    /**
     * 记录断点续传本地命中跳过的文件字节（计入基线，不计入实时网络带宽）。
     * @param cachedTotalBytes 当前累计已跳过的本地缓存字节数。
     * @param totalBytes 总目标字节数。
     * @param nowMs 当前毫秒时间戳。
     * @returns 当前网速与 ETA 快照。
     */
    public recordResumedBaseline(cachedTotalBytes: number, totalBytes: number, nowMs = Date.now()): HotUpdateSpeedSampleResult {
        const clamped = Math.max(0, cachedTotalBytes);
        this._started = true;
        this._sessionStartMs = nowMs;
        if (clamped > this._baselineBytes) {
            this._baselineBytes = clamped;
        }
        if (clamped > this._lastObservedBytes) {
            this._lastObservedBytes = clamped;
        }
        this._head = 0;
        this._count = 0;
        this.pushSample(0, nowMs);
        const remaining = Math.max(0, totalBytes - clamped);
        return {
            bytesPerSecond: 0,
            averageBytesPerSecond: 0,
            etaSeconds: remaining === 0 ? 0 : null
        };
    }

    /**
     * 采样最新累计已下载字节数并计算瞬时网速、平均网速与预计剩余秒数。
     * @param downloadedBytes 当前总已就绪字节数。
     * @param totalBytes 本次更新总字节数。
     * @param nowMs 当前毫秒时间戳。
     * @param isResumingFirstSample 若当前采样来自续传恢复首包，将其增量为基线处理。
     * @returns 网速与 ETA 计算结果。
     */
    public sample(
        downloadedBytes: number,
        totalBytes: number,
        nowMs = Date.now(),
        isResumingFirstSample = false
    ): HotUpdateSpeedSampleResult {
        const safeDownloaded = Math.max(0, downloadedBytes);
        const safeTotal = Math.max(safeDownloaded, totalBytes);
        const remainingBytes = Math.max(0, safeTotal - safeDownloaded);

        if (!this._started) {
            this.reset(nowMs);
        }

        if (!this._hasProgressSample) {
            this._hasProgressSample = true;
            if (isResumingFirstSample && safeDownloaded > 0 && this._baselineBytes === 0) {
                this._baselineBytes = safeDownloaded;
                this._sessionStartMs = nowMs;
                this._head = 0;
                this._count = 0;
                this.pushSample(0, nowMs);
            }
        }

        this._lastObservedBytes = safeDownloaded;
        const netBytes = Math.max(0, safeDownloaded - this._baselineBytes);
        this.pushSample(netBytes, nowMs);

        const sessionElapsedSec = (nowMs - this._sessionStartMs) / 1000;
        const averageBytesPerSecond = netBytes > 0 && sessionElapsedSec > 0
            ? Math.round(netBytes / Math.max(0.001, sessionElapsedSec))
            : 0;

        let windowSpeed = 0;
        if (this._count >= 2) {
            const newestIdx = (this._head + this._count - 1) % this._capacity;
            const newestBytes = this._sampleBytes[newestIdx];
            const newestTime = this._sampleTimes[newestIdx];

            let anchorIdx = this._head;
            for (let i = 0; i < this._count - 1; i++) {
                const idx = (this._head + i) % this._capacity;
                anchorIdx = idx;
                if (newestTime - this._sampleTimes[idx] <= this._windowMs) {
                    break;
                }
            }

            const dtSec = (newestTime - this._sampleTimes[anchorIdx]) / 1000;
            const dBytes = newestBytes - this._sampleBytes[anchorIdx];
            if (dtSec > 0 && dBytes >= 0) {
                windowSpeed = Math.round(dBytes / dtSec);
            }
        }

        const bytesPerSecond = windowSpeed > 0 ? windowSpeed : averageBytesPerSecond;
        const etaSeconds = remainingBytes === 0
            ? 0
            : (bytesPerSecond > 0 ? Math.ceil(remainingBytes / bytesPerSecond) : null);

        return {
            bytesPerSecond,
            averageBytesPerSecond,
            etaSeconds
        };
    }

    private pushSample(netBytes: number, nowMs: number): void {
        if (this._count > 0) {
            const lastIdx = (this._head + this._count - 1) % this._capacity;
            // 同一毫秒内的多次高频回调直接合并更新最新采样点
            if (nowMs <= this._sampleTimes[lastIdx]) {
                this._sampleBytes[lastIdx] = netBytes;
                return;
            }
        }

        if (this._count < this._capacity) {
            const writeIdx = (this._head + this._count) % this._capacity;
            this._sampleBytes[writeIdx] = netBytes;
            this._sampleTimes[writeIdx] = nowMs;
            this._count++;
        } else {
            this._sampleBytes[this._head] = netBytes;
            this._sampleTimes[this._head] = nowMs;
            this._head = (this._head + 1) % this._capacity;
        }
    }
}

/**
 * 将字节每秒网速格式化为适合热更进度条展示的可读文本（如 `"2.45 MB/s"`、`"512 KB/s"`）。
 * @param bytesPerSecond 字节每秒数值。
 * @returns 可读网速字符串。
 */
export function formatHotUpdateSpeed(bytesPerSecond: number): string {
    if (!Number.isFinite(bytesPerSecond) || bytesPerSecond <= 0) {
        return "0 B/s";
    }
    if (bytesPerSecond < 1024) {
        return `${Math.round(bytesPerSecond)} B/s`;
    }
    const kb = bytesPerSecond / 1024;
    if (kb < 1024) {
        return kb >= 100 ? `${Math.round(kb)} KB/s` : `${kb.toFixed(1)} KB/s`;
    }
    const mb = kb / 1024;
    if (mb < 1024) {
        return `${mb.toFixed(2)} MB/s`;
    }
    const gb = mb / 1024;
    return `${gb.toFixed(2)} GB/s`;
}

/**
 * 将预计剩余秒数格式化为 `MM:SS` 或 `HH:MM:SS` 文本；未知时返回 `"--:--"`。
 * @param etaSeconds 预计剩余秒数。
 * @returns 格式化倒计时字符串。
 */
export function formatHotUpdateEta(etaSeconds: number | null | undefined): string {
    if (etaSeconds == null || !Number.isFinite(etaSeconds) || etaSeconds < 0) {
        return "--:--";
    }
    const total = Math.ceil(etaSeconds);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    const mm = String(minutes).padStart(2, "0");
    const ss = String(seconds).padStart(2, "0");
    if (hours > 0) {
        const hh = String(hours).padStart(2, "0");
        return `${hh}:${mm}:${ss}`;
    }
    return `${mm}:${ss}`;
}
