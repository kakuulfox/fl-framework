import { FLFrameworkLaunch } from "../base/fl-framework-launch";
import {
    addRuntimeProfilerTraceSink,
    removeRuntimeProfilerTraceSink,
    RuntimeProfilerTraceSink
} from "../base/fl-runtime-profiler-trace";
import { FLFrameworkModule } from "../base/framework/fl-framework-module";
import { FLLogEntry, FLLogger, FLLogLevel, IFLLogSink } from "../base/fl-logger";
import { RuntimeMemorySnapshot } from "./runtime-diagnostics-types";
import { captureRuntimeMemorySnapshot } from "./runtime-memory-sampler";
import { RuntimeDiagnosticsModule } from "./runtime-diagnostics-module";
import {
    IRuntimeProfilerRenderSampler,
    IRuntimeProfilerMemorySampler,
    RuntimeProfilerCaptureOptions,
    RuntimeProfilerFrameSample,
    RuntimeProfilerFrameStats,
    RuntimeProfilerHealthAlert,
    RuntimeProfilerHealthSummary,
    RuntimeProfilerHealthThresholdOptions,
    RuntimeProfilerHealthThresholds,
    RuntimeProfilerCounter,
    RuntimeProfilerLogQueryOptions,
    RuntimeProfilerLogSummary,
    RuntimeProfilerOptions,
    RuntimeProfilerReport,
    RuntimeProfilerReportOptions,
    RuntimeProfilerRenderStats,
    RuntimeProfilerResourceAttribution,
    RuntimeProfilerResourceAttributionInput,
    RuntimeProfilerResourceGroupSummary,
    RuntimeProfilerResourceQueryOptions,
    RuntimeProfilerResourceSummary,
    RuntimeProfilerSettings,
    RuntimeProfilerSnapshot,
    RuntimeProfilerTimelineCategorySummary,
    RuntimeProfilerTimelineEvent,
    RuntimeProfilerTimelineEventInput,
    RuntimeProfilerTimelineQueryOptions,
    RuntimeProfilerTimelineSummary,
    RuntimeProfilerTrendSample
} from "./runtime-profiler-types";

const DEFAULT_MAX_FRAME_SAMPLES = 120;
const DEFAULT_MAX_TREND_SAMPLES = 120;
const DEFAULT_MAX_LOG_ENTRIES = 300;
const DEFAULT_MAX_TIMELINE_EVENTS = 300;
const DEFAULT_MAX_RESOURCE_ATTRIBUTIONS = 500;
const DEFAULT_SLOW_FRAME_THRESHOLD_MS = 50;
const DEFAULT_WARN_AVERAGE_FPS = 50;
const DEFAULT_ERROR_AVERAGE_FPS = 25;
const DEFAULT_WARN_SLOW_FRAME_RATIO = 0.15;
const DEFAULT_ERROR_SLOW_FRAME_RATIO = 0.3;
const DEFAULT_WARN_DRAW_CALLS = 300;
const DEFAULT_WARN_TRIANGLES = 150000;
const DEFAULT_WARN_GPU_MEMORY_BYTES = 256 * 1024 * 1024;
const DEFAULT_ERROR_GPU_MEMORY_BYTES = 512 * 1024 * 1024;
const DEFAULT_WARN_MEMORY_GROWTH_BYTES = 24 * 1024 * 1024;
const DEFAULT_ERROR_MEMORY_GROWTH_BYTES = 96 * 1024 * 1024;

const LOG_LEVEL_WEIGHT: Record<FLLogLevel, number> = {
    debug: 0,
    info: 1,
    group: 1,
    groupEnd: 1,
    warn: 2,
    error: 3
};

/**
 * 运行时 Profiler 模块。
 * 聚合帧时间采样、慢帧统计、内存摘要、诊断快照和移动端日志缓冲。
 */
export class RuntimeProfilerModule extends FLFrameworkModule implements IFLLogSink, RuntimeProfilerTraceSink {
    private _settings: RuntimeProfilerSettings = RuntimeProfilerModule.createDefaultSettings();
    private _renderSampler: IRuntimeProfilerRenderSampler | null = null;
    private _memorySampler: IRuntimeProfilerMemorySampler | null = null;
    private readonly _frameSamples: RuntimeProfilerFrameSample[] = [];
    private readonly _trendSamples: RuntimeProfilerTrendSample[] = [];
    private readonly _logs: FLLogEntry[] = [];
    private readonly _timelineEvents: RuntimeProfilerTimelineEvent[] = [];
    private readonly _resourceAttributions = new Map<string, RuntimeProfilerResourceAttribution>();
    private _sequence = 0;
    private _timelineSequence = 0;
    private _startTime = Date.now();

    public override init(): void {
        this._settings = RuntimeProfilerModule.createDefaultSettings();
        this._frameSamples.length = 0;
        this._trendSamples.length = 0;
        this._logs.length = 0;
        this._timelineEvents.length = 0;
        this._resourceAttributions.clear();
        this._sequence = 0;
        this._timelineSequence = 0;
        this._startTime = Date.now();
        FLLogger.addLogSink(this);
        addRuntimeProfilerTraceSink(this);
    }

    public override destroy(): void {
        FLLogger.removeLogSink(this);
        removeRuntimeProfilerTraceSink(this);
        this._renderSampler = null;
        this._memorySampler = null;
        this._frameSamples.length = 0;
        this._trendSamples.length = 0;
        this._logs.length = 0;
        this._timelineEvents.length = 0;
        this._resourceAttributions.clear();
    }

    public override update(elapseSeconds: number, realElapseSec: number): void {
        this.recordFrame(realElapseSec || elapseSeconds);
    }

    /**
     * 更新 Profiler 配置。
     * @param options 配置项。
     */
    public configure(options: RuntimeProfilerOptions): void {
        this._settings = {
            healthThresholds: this.resolveHealthThresholds(options.healthThresholds, this._settings.healthThresholds),
            maxFrameSamples: this.resolvePositiveInteger(options.maxFrameSamples, this._settings.maxFrameSamples),
            maxLogEntries: this.resolvePositiveInteger(options.maxLogEntries, this._settings.maxLogEntries),
            maxResourceAttributions: this.resolvePositiveInteger(options.maxResourceAttributions, this._settings.maxResourceAttributions),
            maxTimelineEvents: this.resolvePositiveInteger(options.maxTimelineEvents, this._settings.maxTimelineEvents),
            maxTrendSamples: this.resolvePositiveInteger(options.maxTrendSamples, this._settings.maxTrendSamples),
            slowFrameThresholdMs: this.resolvePositiveNumber(options.slowFrameThresholdMs, this._settings.slowFrameThresholdMs)
        };
        this.trimFrameSamples();
        this.trimTrendSamples();
        this.trimLogs();
        this.trimTimelineEvents();
        this.trimResourceAttributions();
    }

    /**
     * 设置引擎渲染采样器。
     * @param sampler 渲染采样器；传入 null 可禁用渲染统计。
     */
    public setRenderSampler(sampler: IRuntimeProfilerRenderSampler | null): void {
        this._renderSampler = sampler;
    }

    /**
     * 设置宿主内存采样器。
     * @param sampler 内存采样器；传入 null 可禁用宿主内存统计。
     */
    public setMemorySampler(sampler: IRuntimeProfilerMemorySampler | null): void {
        this._memorySampler = sampler;
    }

    /**
     * 按名称查找渲染计数器。
     * @param source Profiler 快照或渲染统计。
     * @param name 计数器稳定名称。
     * @returns 匹配的计数器；不存在时返回 null。
     */
    public static findRenderCounter(source: RuntimeProfilerSnapshot | RuntimeProfilerRenderStats, name: string): RuntimeProfilerCounter | null {
        if (!name) {
            return null;
        }

        const render = "render" in source ? source.render : source;
        return render.counterMap?.[name] ?? render.counters?.find((counter) => counter.name === name) ?? null;
    }

    /**
     * 记录一帧耗时。
     * @param deltaSeconds 帧间隔，单位秒。
     */
    public recordFrame(deltaSeconds: number): void {
        if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) {
            return;
        }

        const deltaMs = deltaSeconds * 1000;
        this._frameSamples.push({
            deltaMs,
            fps: deltaMs > 0 ? 1000 / deltaMs : 0,
            timestamp: Date.now()
        });
        this.trimFrameSamples();
    }

    /**
     * 接收 `FLLogger` 旁路日志。
     * @param entry 日志条目。
     */
    public log(entry: FLLogEntry): void {
        this._logs.push({
            level: entry.level,
            message: entry.message,
            optionalParams: [...entry.optionalParams],
            sequence: entry.sequence,
            text: entry.text,
            timestamp: entry.timestamp
        });
        this.trimLogs();
        if (entry.level === "warn" || entry.level === "error") {
            this.recordTimelineEvent({
                category: "log",
                data: {
                    sequence: entry.sequence,
                    text: entry.text
                },
                name: entry.level,
                severity: entry.level === "error" ? "error" : "warning",
                source: "FLLogger",
                timestamp: entry.timestamp
            });
        }
    }

    /**
     * 查询最近日志。
     * @param options 查询条件。
     */
    public getRecentLogs(options?: RuntimeProfilerLogQueryOptions): FLLogEntry[] {
        const filtered = this.filterLogs(options);
        const limit = this.resolvePositiveInteger(options?.limit, filtered.length);
        const limited = options?.reverse
            ? filtered.slice().reverse().slice(0, limit)
            : filtered.slice(Math.max(0, filtered.length - limit));
        return limited.map((entry) => ({
            level: entry.level,
            message: entry.message,
            optionalParams: [...entry.optionalParams],
            sequence: entry.sequence,
            text: entry.text,
            timestamp: entry.timestamp
        }));
    }

    /**
     * 清空日志缓冲。
     */
    public clearLogs(): void {
        this._logs.length = 0;
    }

    /**
     * 记录运行时 Timeline 事件。
     * @param input Timeline 事件输入。
     * @returns 已写入的事件；输入无效时返回 null。
     */
    public recordTimelineEvent(input: RuntimeProfilerTimelineEventInput): RuntimeProfilerTimelineEvent | null {
        const category = input.category?.trim();
        const name = input.name?.trim();
        if (!category || !name) {
            return null;
        }

        const event: RuntimeProfilerTimelineEvent = {
            category,
            correlationId: input.correlationId,
            data: input.data ? { ...input.data } : undefined,
            durationMs: this.resolveOptionalNonNegativeNumber(input.durationMs),
            name,
            ownerId: input.ownerId,
            ownerType: input.ownerType,
            sequence: ++this._timelineSequence,
            severity: input.severity ?? "info",
            source: input.source,
            tags: input.tags ? [...input.tags] : undefined,
            timestamp: this.resolveTimestamp(input.timestamp)
        };
        this._timelineEvents.push(event);
        this.trimTimelineEvents();
        return this.cloneTimelineEvent(event);
    }

    /**
     * 查询 Timeline 事件。
     * @param options 查询参数。
     */
    public getTimelineEvents(options?: RuntimeProfilerTimelineQueryOptions): RuntimeProfilerTimelineEvent[] {
        const filtered = this.filterTimelineEvents(options);
        const limit = this.resolvePositiveInteger(options?.limit, filtered.length);
        const limited = options?.reverse
            ? filtered.slice().reverse().slice(0, limit)
            : filtered.slice(Math.max(0, filtered.length - limit));
        return limited.map((event) => this.cloneTimelineEvent(event));
    }

    /**
     * 清空 Timeline 事件。
     */
    public clearTimelineEvents(): void {
        this._timelineEvents.length = 0;
    }

    /**
     * 写入或更新资源归因记录。
     * @param input 资源归因输入。
     * @returns 已写入的资源归因记录；输入无效时返回 null。
     */
    public upsertResourceAttribution(input: RuntimeProfilerResourceAttributionInput): RuntimeProfilerResourceAttribution | null {
        const id = input.id?.trim();
        const kind = input.kind?.trim();
        const key = input.key?.trim();
        if (!id || !kind || !key) {
            return null;
        }

        const attribution: RuntimeProfilerResourceAttribution = {
            data: input.data ? { ...input.data } : undefined,
            dependencies: input.dependencies ? [...input.dependencies] : undefined,
            gpuMemoryBytes: this.resolveOptionalNonNegativeNumber(input.gpuMemoryBytes),
            id,
            kind,
            key,
            lastUpdated: Date.now(),
            ownerId: input.ownerId,
            ownerName: input.ownerName,
            ownerType: input.ownerType,
            refCount: this.resolveOptionalNonNegativeNumber(input.refCount),
            sizeBytes: this.resolveOptionalNonNegativeNumber(input.sizeBytes),
            source: input.source,
            tags: input.tags ? [...input.tags] : undefined
        };
        this._resourceAttributions.delete(id);
        this._resourceAttributions.set(id, attribution);
        this.trimResourceAttributions();
        return this.cloneResourceAttribution(attribution);
    }

    /**
     * 删除资源归因记录。
     * @param id 资源归因 id。
     */
    public removeResourceAttribution(id: string): boolean {
        return this._resourceAttributions.delete(id);
    }

    /**
     * 查询资源归因记录。
     * @param options 查询参数。
     */
    public getResourceAttributions(options?: RuntimeProfilerResourceQueryOptions): RuntimeProfilerResourceAttribution[] {
        const filtered = this.filterResourceAttributions(options);
        const limit = this.resolvePositiveInteger(options?.limit, filtered.length);
        const limited = options?.reverse
            ? filtered.slice().reverse().slice(0, limit)
            : filtered.slice(Math.max(0, filtered.length - limit));
        return limited.map((attribution) => this.cloneResourceAttribution(attribution));
    }

    /**
     * 清空资源归因记录。
     */
    public clearResourceAttributions(): void {
        this._resourceAttributions.clear();
    }

    /**
     * 采集当前 Profiler 快照。
     * @param options 采集选项。
     */
    public captureSnapshot(options?: RuntimeProfilerCaptureOptions): RuntimeProfilerSnapshot {
        const capturedAt = Date.now();
        const logs = this.getRecentLogs(options?.logOptions);
        const logSummary = this.buildLogSummary(logs);
        const frame = this.buildFrameStats();
        const render = this.captureRenderStats();
        const memory = this.captureMemoryStats(capturedAt, render);
        const timeline = this.getTimelineEvents(options?.timelineOptions);
        const resources = this.getResourceAttributions(options?.resourceOptions);
        this.recordTrendSample(capturedAt, memory, render);
        return {
            capturedAt,
            diagnostics: options?.includeDiagnostics ? this.captureDiagnosticsSnapshot(options) : null,
            frame,
            health: this.buildHealthSummary(frame, render, memory, logSummary),
            logs,
            logSummary,
            memory,
            render,
            resources,
            resourceSummary: this.buildResourceSummary(resources),
            sequence: ++this._sequence,
            settings: { ...this._settings },
            timeline,
            timelineSummary: this.buildTimelineSummary(timeline),
            trends: this._trendSamples.map((sample) => ({ ...sample })),
            uptimeMs: Math.max(0, capturedAt - this._startTime)
        };
    }

    /**
     * 创建一份可导出的 Profiler 诊断报告。
     * @param options 报告导出选项。
     * @returns 结构化报告和纯文本报告。
     */
    public createReport(options?: RuntimeProfilerReportOptions): RuntimeProfilerReport {
        const snapshot = this.captureSnapshot(options);
        const title = options?.title?.trim() || "Runtime Profiler Report";
        const summaryLines = this.buildReportSummaryLines(snapshot, options);
        return {
            generatedAt: snapshot.capturedAt,
            snapshot,
            summaryLines,
            text: [title, `Generated: ${new Date(snapshot.capturedAt).toISOString()}`, "", ...summaryLines].join("\n"),
            title
        };
    }

    /**
     * 导出一份纯文本 Profiler 诊断报告。
     * @param options 报告导出选项。
     * @returns 可复制或上传的纯文本报告。
     */
    public exportReportText(options?: RuntimeProfilerReportOptions): string {
        return this.createReport(options).text;
    }

    private captureDiagnosticsSnapshot(options?: RuntimeProfilerCaptureOptions) {
        const diagnosticsModule =
            FLFrameworkLaunch.tryGetModule(RuntimeDiagnosticsModule)
            ?? FLFrameworkLaunch.getModule(RuntimeDiagnosticsModule);
        return diagnosticsModule.captureSnapshot(options?.diagnosticsOptions);
    }

    private captureRenderStats(): RuntimeProfilerRenderStats {
        if (!this._renderSampler) {
            return {
                supported: false,
                source: "none",
                notes: ["No render sampler registered."]
            };
        }

        try {
            return this._renderSampler.captureRenderStats();
        } catch (error) {
            return {
                supported: false,
                source: "render-sampler-error",
                notes: [error instanceof Error ? error.message : String(error)]
            };
        }
    }

    private captureMemoryStats(capturedAt: number, render: RuntimeProfilerRenderStats): RuntimeMemorySnapshot {
        const baseMemory = captureRuntimeMemorySnapshot();
        const renderMemory = this.createRenderMemorySnapshot(render);
        if (!this._memorySampler) {
            return this.normalizeMemorySnapshot(this.mergeMemorySnapshots(baseMemory, renderMemory));
        }

        try {
            const hostMemory = this._memorySampler.captureMemoryStats({
                baseMemory,
                capturedAt,
                render
            });
            return this.normalizeMemorySnapshot(this.mergeMemorySnapshots(baseMemory, renderMemory, hostMemory));
        } catch (error) {
            return this.normalizeMemorySnapshot(this.mergeMemorySnapshots(baseMemory, renderMemory, {
                notes: [`Memory sampler failed: ${error instanceof Error ? error.message : String(error)}`],
                source: "memory-sampler-error",
                supported: false
            }));
        }
    }

    private createRenderMemorySnapshot(render: RuntimeProfilerRenderStats): RuntimeMemorySnapshot {
        const textureMemoryBytes = render.textureMemoryBytes;
        const bufferMemoryBytes = render.bufferMemoryBytes;
        const gpuMemoryBytes = this.resolveGpuMemoryBytes(render);
        if (!render.supported && textureMemoryBytes == null && bufferMemoryBytes == null && gpuMemoryBytes <= 0) {
            return {
                source: "render-memory",
                supported: false
            };
        }

        return {
            bufferMemoryBytes,
            gpuMemoryBytes: gpuMemoryBytes > 0 ? gpuMemoryBytes : undefined,
            notes: render.notes,
            source: render.source ? `${render.source}:memory` : "render-memory",
            supported: render.supported,
            textureMemoryBytes
        };
    }

    private mergeMemorySnapshots(...snapshots: readonly RuntimeMemorySnapshot[]): RuntimeMemorySnapshot {
        const sources: string[] = [];
        const notes: string[] = [];
        const metrics: NonNullable<RuntimeMemorySnapshot["metrics"]>[number][] = [];
        let merged: RuntimeMemorySnapshot = {
            source: "unsupported",
            supported: false
        };

        for (const snapshot of snapshots) {
            if (!snapshot) {
                continue;
            }
            if (snapshot.source && !sources.includes(snapshot.source)) {
                sources.push(snapshot.source);
            }
            if (snapshot.notes) {
                notes.push(...snapshot.notes);
            }
            if (snapshot.metrics) {
                metrics.push(...snapshot.metrics);
            }
            merged = {
                ...merged,
                ...snapshot,
                supported: merged.supported || snapshot.supported
            };
        }

        return {
            ...merged,
            metrics: metrics.length > 0 ? metrics : undefined,
            notes: notes.length > 0 ? notes : undefined,
            source: sources.length > 0 ? sources.join("+") : "unsupported"
        };
    }

    private normalizeMemorySnapshot(memory: RuntimeMemorySnapshot): RuntimeMemorySnapshot {
        const textureMemoryBytes = this.resolveOptionalNonNegativeNumber(memory.textureMemoryBytes);
        const bufferMemoryBytes = this.resolveOptionalNonNegativeNumber(memory.bufferMemoryBytes);
        const gpuMemoryBytes = this.resolveOptionalNonNegativeNumber(memory.gpuMemoryBytes)
            ?? this.sumOptionalNumbers(textureMemoryBytes, bufferMemoryBytes);
        const jsMemoryBytes = this.resolveOptionalNonNegativeNumber(memory.usedJSHeapSize)
            ?? this.resolveOptionalNonNegativeNumber(memory.heapUsed)
            ?? this.resolveOptionalNonNegativeNumber(memory.rss);
        const usedMemoryBytes = this.resolveOptionalNonNegativeNumber(memory.usedMemoryBytes)
            ?? this.sumOptionalNumbers(jsMemoryBytes, gpuMemoryBytes, memory.nativeMemoryBytes, memory.audioMemoryBytes);
        const totalMemoryBytes = this.resolveOptionalNonNegativeNumber(memory.totalMemoryBytes)
            ?? this.sumOptionalNumbers(memory.jsHeapSizeLimit, gpuMemoryBytes, memory.nativeMemoryBytes, memory.audioMemoryBytes);
        const freeMemoryBytes = this.resolveOptionalNonNegativeNumber(memory.freeMemoryBytes)
            ?? (
                totalMemoryBytes != null && usedMemoryBytes != null
                    ? Math.max(0, totalMemoryBytes - usedMemoryBytes)
                    : undefined
            );

        return {
            ...memory,
            audioMemoryBytes: this.resolveOptionalNonNegativeNumber(memory.audioMemoryBytes),
            bufferMemoryBytes,
            freeMemoryBytes,
            gpuMemoryBytes,
            managedMemoryBytes: this.resolveOptionalNonNegativeNumber(memory.managedMemoryBytes),
            nativeMemoryBytes: this.resolveOptionalNonNegativeNumber(memory.nativeMemoryBytes),
            textureMemoryBytes,
            totalMemoryBytes,
            usedMemoryBytes
        };
    }

    private buildFrameStats(): RuntimeProfilerFrameStats {
        if (this._frameSamples.length === 0) {
            return {
                averageFps: 0,
                averageFrameMs: 0,
                currentFps: 0,
                currentFrameMs: 0,
                maxFps: 0,
                maxFrameMs: 0,
                minFps: 0,
                minFrameMs: 0,
                sampleCount: 0,
                samples: [],
                slowFrameCount: 0,
                slowFrameRatio: 0
            };
        }

        const latest = this._frameSamples[this._frameSamples.length - 1];
        let totalFrameMs = 0;
        let minFrameMs = Number.POSITIVE_INFINITY;
        let maxFrameMs = 0;
        let slowFrameCount = 0;
        for (const sample of this._frameSamples) {
            totalFrameMs += sample.deltaMs;
            minFrameMs = Math.min(minFrameMs, sample.deltaMs);
            maxFrameMs = Math.max(maxFrameMs, sample.deltaMs);
            if (sample.deltaMs >= this._settings.slowFrameThresholdMs) {
                slowFrameCount++;
            }
        }

        const averageFrameMs = totalFrameMs / this._frameSamples.length;
        return {
            averageFps: averageFrameMs > 0 ? 1000 / averageFrameMs : 0,
            averageFrameMs,
            currentFps: latest.fps,
            currentFrameMs: latest.deltaMs,
            maxFps: minFrameMs > 0 ? 1000 / minFrameMs : 0,
            maxFrameMs,
            minFps: maxFrameMs > 0 ? 1000 / maxFrameMs : 0,
            minFrameMs,
            sampleCount: this._frameSamples.length,
            samples: this._frameSamples.map((sample) => ({ ...sample })),
            slowFrameCount,
            slowFrameRatio: slowFrameCount / this._frameSamples.length
        };
    }

    private filterLogs(options?: RuntimeProfilerLogQueryOptions): FLLogEntry[] {
        const levelSet = options?.levels ? new Set(options.levels) : null;
        const minWeight = options?.minLevel ? LOG_LEVEL_WEIGHT[options.minLevel] : null;
        const searchText = options?.searchText?.trim().toLowerCase() ?? "";

        return this._logs.filter((entry) => {
            if (levelSet && !levelSet.has(entry.level)) {
                return false;
            }
            if (minWeight != null && LOG_LEVEL_WEIGHT[entry.level] < minWeight) {
                return false;
            }
            if (options?.sinceSequence != null && entry.sequence <= options.sinceSequence) {
                return false;
            }
            if (searchText && !entry.text.toLowerCase().includes(searchText)) {
                return false;
            }
            return true;
        });
    }

    private buildLogSummary(visibleLogs: readonly FLLogEntry[]): RuntimeProfilerLogSummary {
        let debugCount = 0;
        let infoCount = 0;
        let warnCount = 0;
        let errorCount = 0;
        let groupCount = 0;
        let groupEndCount = 0;
        for (const entry of this._logs) {
            switch (entry.level) {
                case "debug":
                    debugCount++;
                    break;
                case "info":
                    infoCount++;
                    break;
                case "warn":
                    warnCount++;
                    break;
                case "error":
                    errorCount++;
                    break;
                case "group":
                    groupCount++;
                    break;
                case "groupEnd":
                    groupEndCount++;
                    break;
            }
        }

        return {
            debugCount,
            errorCount,
            groupCount,
            groupEndCount,
            infoCount,
            totalCount: this._logs.length,
            visibleCount: visibleLogs.length,
            warnCount
        };
    }

    private filterTimelineEvents(options?: RuntimeProfilerTimelineQueryOptions): RuntimeProfilerTimelineEvent[] {
        const categorySet = options?.categories ? new Set(options.categories) : null;
        const severitySet = options?.severities ? new Set(options.severities) : null;
        const sourceSet = options?.sources ? new Set(options.sources) : null;
        const searchText = options?.searchText?.trim().toLowerCase() ?? "";

        return this._timelineEvents.filter((event) => {
            if (categorySet && !categorySet.has(event.category)) {
                return false;
            }
            if (severitySet && !severitySet.has(event.severity)) {
                return false;
            }
            if (sourceSet && (!event.source || !sourceSet.has(event.source))) {
                return false;
            }
            if (options?.sinceSequence != null && event.sequence <= options.sinceSequence) {
                return false;
            }
            if (searchText && !this.timelineEventMatchesSearch(event, searchText)) {
                return false;
            }
            return true;
        });
    }

    private buildTimelineSummary(visibleEvents: readonly RuntimeProfilerTimelineEvent[]): RuntimeProfilerTimelineSummary {
        const byCategory = new Map<string, RuntimeProfilerTimelineCategorySummary>();
        let warningCount = 0;
        let errorCount = 0;

        for (const event of this._timelineEvents) {
            if (event.severity === "warning") {
                warningCount++;
            } else if (event.severity === "error") {
                errorCount++;
            }

            const current = byCategory.get(event.category) ?? {
                category: event.category,
                count: 0,
                errorCount: 0,
                warningCount: 0
            };
            byCategory.set(event.category, {
                category: current.category,
                count: current.count + 1,
                errorCount: current.errorCount + (event.severity === "error" ? 1 : 0),
                warningCount: current.warningCount + (event.severity === "warning" ? 1 : 0)
            });
        }

        return {
            categories: [...byCategory.values()],
            errorCount,
            totalCount: this._timelineEvents.length,
            visibleCount: visibleEvents.length,
            warningCount
        };
    }

    private filterResourceAttributions(options?: RuntimeProfilerResourceQueryOptions): RuntimeProfilerResourceAttribution[] {
        const kindSet = options?.kinds ? new Set(options.kinds) : null;
        const ownerTypeSet = options?.ownerTypes ? new Set(options.ownerTypes) : null;
        const sourceSet = options?.sources ? new Set(options.sources) : null;
        const searchText = options?.searchText?.trim().toLowerCase() ?? "";

        return [...this._resourceAttributions.values()].filter((attribution) => {
            if (kindSet && !kindSet.has(attribution.kind)) {
                return false;
            }
            if (ownerTypeSet && (!attribution.ownerType || !ownerTypeSet.has(attribution.ownerType))) {
                return false;
            }
            if (sourceSet && (!attribution.source || !sourceSet.has(attribution.source))) {
                return false;
            }
            if (searchText && !this.resourceAttributionMatchesSearch(attribution, searchText)) {
                return false;
            }
            return true;
        });
    }

    private buildResourceSummary(visibleResources: readonly RuntimeProfilerResourceAttribution[]): RuntimeProfilerResourceSummary {
        let totalSizeBytes = 0;
        let totalGpuMemoryBytes = 0;
        let dependencyCount = 0;
        const byKind = new Map<string, RuntimeProfilerResourceGroupSummary>();
        const byOwnerType = new Map<string, RuntimeProfilerResourceGroupSummary>();

        for (const attribution of visibleResources) {
            const sizeBytes = attribution.sizeBytes ?? 0;
            const gpuMemoryBytes = attribution.gpuMemoryBytes ?? 0;
            totalSizeBytes += sizeBytes;
            totalGpuMemoryBytes += gpuMemoryBytes;
            dependencyCount += attribution.dependencies?.length ?? 0;
            this.addResourceGroupSummary(byKind, attribution.kind, sizeBytes, gpuMemoryBytes);
            this.addResourceGroupSummary(byOwnerType, attribution.ownerType ?? "none", sizeBytes, gpuMemoryBytes);
        }

        return {
            byKind: [...byKind.values()],
            byOwnerType: [...byOwnerType.values()],
            dependencyCount,
            totalCount: this._resourceAttributions.size,
            totalGpuMemoryBytes,
            totalSizeBytes,
            visibleCount: visibleResources.length
        };
    }

    private buildReportSummaryLines(snapshot: RuntimeProfilerSnapshot, options?: RuntimeProfilerReportOptions): string[] {
        const maxLogLines = this.resolvePositiveInteger(options?.maxLogLines, 12);
        const maxResourceLines = this.resolvePositiveInteger(options?.maxResourceLines, 8);
        const maxTimelineCategoryLines = this.resolvePositiveInteger(options?.maxTimelineCategoryLines, 8);
        const lines: string[] = [
            `Health: ${snapshot.health.severity} (warnings=${snapshot.health.warningCount}, errors=${snapshot.health.errorCount})`,
            `Uptime: ${this.formatDuration(snapshot.uptimeMs)} | Snapshot: #${snapshot.sequence}`,
            `Frame: FPS ${snapshot.frame.currentFps.toFixed(0)} / AVG ${snapshot.frame.averageFps.toFixed(0)} / ${snapshot.frame.currentFrameMs.toFixed(1)}ms`,
            `Render: DC ${this.formatCount(snapshot.render.drawCalls ?? 0)} / Tri ${this.formatCount(snapshot.render.triangles ?? 0)} / Vtx ${this.formatCount(snapshot.render.vertices ?? 0)}`,
            `Memory: ${this.formatMemoryReportLine(snapshot.memory)}`,
            `Logs: total=${snapshot.logSummary.totalCount}, warn=${snapshot.logSummary.warnCount}, error=${snapshot.logSummary.errorCount}`,
            `Timeline: total=${snapshot.timelineSummary.totalCount}, warn=${snapshot.timelineSummary.warningCount}, error=${snapshot.timelineSummary.errorCount}`,
            `Resources: total=${snapshot.resourceSummary.totalCount}, CPU=${this.formatBytes(snapshot.resourceSummary.totalSizeBytes)}, GPU=${this.formatBytes(snapshot.resourceSummary.totalGpuMemoryBytes)}`
        ];

        if (snapshot.health.alerts.length > 0) {
            lines.push("", "Alerts:");
            for (const alert of snapshot.health.alerts) {
                lines.push(`- [${alert.severity}] ${alert.source}: ${alert.message}`);
            }
        }

        if (snapshot.timelineSummary.categories.length > 0) {
            lines.push("", "Timeline Categories:");
            for (const category of snapshot.timelineSummary.categories.slice(0, maxTimelineCategoryLines)) {
                lines.push(`- ${category.category}: ${category.count} (W${category.warningCount}/E${category.errorCount})`);
            }
        }

        if (snapshot.resourceSummary.byKind.length > 0) {
            lines.push("", "Resource By Kind:");
            for (const group of snapshot.resourceSummary.byKind.slice(0, maxResourceLines)) {
                lines.push(`- ${group.key}: ${group.count}, CPU ${this.formatBytes(group.sizeBytes)}, GPU ${this.formatBytes(group.gpuMemoryBytes)}`);
            }
        }

        if (snapshot.resources.length > 0) {
            lines.push("", "Resource Records:");
            for (const resource of snapshot.resources.slice(0, maxResourceLines)) {
                lines.push(`- ${resource.id}: ${resource.kind} ${resource.key}, CPU ${this.formatBytes(resource.sizeBytes)}, GPU ${this.formatBytes(resource.gpuMemoryBytes)}`);
            }
        }

        if (snapshot.logs.length > 0) {
            lines.push("", "Recent Logs:");
            for (const entry of snapshot.logs.slice(-maxLogLines)) {
                lines.push(`- ${new Date(entry.timestamp).toISOString()} [${entry.level}] ${entry.text}`);
            }
        }

        if (snapshot.memory.notes && snapshot.memory.notes.length > 0) {
            lines.push("", "Memory Notes:", ...snapshot.memory.notes.map((note) => `- ${note}`));
        }

        return lines;
    }

    private formatMemoryReportLine(memory: RuntimeMemorySnapshot): string {
        const parts = [
            `Used ${this.formatBytes(memory.usedMemoryBytes)}`,
            `Total ${this.formatBytes(memory.totalMemoryBytes)}`,
            `JS ${this.formatBytes(memory.usedJSHeapSize ?? memory.heapUsed)}`,
            `GPU ${this.formatBytes(memory.gpuMemoryBytes)}`,
            `Texture ${this.formatBytes(memory.textureMemoryBytes)}`,
            `Buffer ${this.formatBytes(memory.bufferMemoryBytes)}`
        ];
        return `${parts.join(" / ")} / source=${memory.source}`;
    }

    private addResourceGroupSummary(
        target: Map<string, RuntimeProfilerResourceGroupSummary>,
        key: string,
        sizeBytes: number,
        gpuMemoryBytes: number
    ): void {
        const current = target.get(key) ?? {
            count: 0,
            gpuMemoryBytes: 0,
            key,
            sizeBytes: 0
        };
        target.set(key, {
            count: current.count + 1,
            gpuMemoryBytes: current.gpuMemoryBytes + gpuMemoryBytes,
            key,
            sizeBytes: current.sizeBytes + sizeBytes
        });
    }

    private timelineEventMatchesSearch(event: RuntimeProfilerTimelineEvent, searchText: string): boolean {
        const fields = [
            event.category,
            event.name,
            event.source,
            event.severity,
            event.ownerType,
            event.ownerId,
            event.correlationId,
            ...(event.tags ?? [])
        ];
        return fields.some((field) => field?.toLowerCase().includes(searchText));
    }

    private resourceAttributionMatchesSearch(attribution: RuntimeProfilerResourceAttribution, searchText: string): boolean {
        const fields = [
            attribution.id,
            attribution.kind,
            attribution.key,
            attribution.source,
            attribution.ownerType,
            attribution.ownerId,
            attribution.ownerName,
            ...(attribution.dependencies ?? []),
            ...(attribution.tags ?? [])
        ];
        return fields.some((field) => field?.toLowerCase().includes(searchText));
    }

    private recordTrendSample(capturedAt: number, memory: RuntimeMemorySnapshot, render: RuntimeProfilerRenderStats): void {
        const jsMemoryBytes = memory.usedMemoryBytes ?? memory.usedJSHeapSize ?? memory.heapUsed ?? memory.rss;
        const gpuMemoryBytes = memory.gpuMemoryBytes ?? (render.supported ? this.resolveGpuMemoryBytes(render) : undefined);
        this._trendSamples.push({
            gpuMemoryBytes,
            jsMemoryBytes,
            timestamp: capturedAt
        });
        this.trimTrendSamples();
    }

    private buildHealthSummary(
        frame: RuntimeProfilerFrameStats,
        render: RuntimeProfilerRenderStats,
        memory: RuntimeMemorySnapshot,
        logSummary: RuntimeProfilerLogSummary
    ): RuntimeProfilerHealthSummary {
        const thresholds = this._settings.healthThresholds;
        const alerts: RuntimeProfilerHealthAlert[] = [];

        if (frame.averageFps > 0 && frame.averageFps < thresholds.errorAverageFps) {
            alerts.push({
                severity: "error",
                source: "FPS",
                message: `Average FPS ${frame.averageFps.toFixed(0)} is below ${thresholds.errorAverageFps}.`
            });
        } else if (frame.averageFps > 0 && frame.averageFps < thresholds.warnAverageFps) {
            alerts.push({
                severity: "warning",
                source: "FPS",
                message: `Average FPS ${frame.averageFps.toFixed(0)} is below ${thresholds.warnAverageFps}.`
            });
        }

        if (frame.slowFrameRatio >= thresholds.errorSlowFrameRatio) {
            alerts.push({
                severity: "error",
                source: "Frame",
                message: `Slow frame ratio ${(frame.slowFrameRatio * 100).toFixed(0)}% exceeds ${(thresholds.errorSlowFrameRatio * 100).toFixed(0)}%.`
            });
        } else if (frame.slowFrameRatio >= thresholds.warnSlowFrameRatio) {
            alerts.push({
                severity: "warning",
                source: "Frame",
                message: `Slow frame ratio ${(frame.slowFrameRatio * 100).toFixed(0)}% exceeds ${(thresholds.warnSlowFrameRatio * 100).toFixed(0)}%.`
            });
        }

        if (render.supported || memory.gpuMemoryBytes != null) {
            const drawCalls = render.drawCalls ?? 0;
            const triangles = render.triangles ?? 0;
            const gpuMemoryBytes = memory.gpuMemoryBytes ?? this.resolveGpuMemoryBytes(render);
            if (drawCalls >= thresholds.warnDrawCalls) {
                alerts.push({
                    severity: "warning",
                    source: "Render",
                    message: `DrawCall ${this.formatCount(drawCalls)} exceeds ${this.formatCount(thresholds.warnDrawCalls)}.`
                });
            }
            if (triangles >= thresholds.warnTriangles) {
                alerts.push({
                    severity: "warning",
                    source: "Render",
                    message: `Triangles ${this.formatCount(triangles)} exceeds ${this.formatCount(thresholds.warnTriangles)}.`
                });
            }
            if (gpuMemoryBytes >= thresholds.errorGpuMemoryBytes) {
                alerts.push({
                    severity: "error",
                    source: "Memory",
                    message: `GPU memory ${this.formatBytes(gpuMemoryBytes)} exceeds ${this.formatBytes(thresholds.errorGpuMemoryBytes)}.`
                });
            } else if (gpuMemoryBytes >= thresholds.warnGpuMemoryBytes) {
                alerts.push({
                    severity: "warning",
                    source: "Memory",
                    message: `GPU memory ${this.formatBytes(gpuMemoryBytes)} exceeds ${this.formatBytes(thresholds.warnGpuMemoryBytes)}.`
                });
            }
        }

        const memoryGrowthBytes = this.resolveMemoryGrowthBytes();
        if (memoryGrowthBytes >= thresholds.errorMemoryGrowthBytes) {
            alerts.push({
                severity: "error",
                source: "MemoryTrend",
                message: `Recent memory trend increased by ${this.formatBytes(memoryGrowthBytes)}.`
            });
        } else if (memoryGrowthBytes >= thresholds.warnMemoryGrowthBytes) {
            alerts.push({
                severity: "warning",
                source: "MemoryTrend",
                message: `Recent memory trend increased by ${this.formatBytes(memoryGrowthBytes)}.`
            });
        }

        if (logSummary.errorCount > 0) {
            alerts.push({
                severity: "error",
                source: "Log",
                message: `${logSummary.errorCount} error logs captured.`
            });
        } else if (logSummary.warnCount > 0) {
            alerts.push({
                severity: "warning",
                source: "Log",
                message: `${logSummary.warnCount} warning logs captured.`
            });
        }

        const errorCount = alerts.filter((alert) => alert.severity === "error").length;
        const warningCount = alerts.filter((alert) => alert.severity === "warning").length;
        return {
            alerts,
            errorCount,
            severity: errorCount > 0 ? "error" : warningCount > 0 ? "warning" : "ok",
            warningCount
        };
    }

    private resolveGpuMemoryBytes(render: RuntimeProfilerRenderStats): number {
        return (render.textureMemoryBytes ?? 0) + (render.bufferMemoryBytes ?? 0);
    }

    private resolveMemoryGrowthBytes(): number {
        if (this._trendSamples.length < 6) {
            return 0;
        }

        const first = this._trendSamples[0];
        const latest = this._trendSamples[this._trendSamples.length - 1];
        const firstTotal = (first.jsMemoryBytes ?? 0) + (first.gpuMemoryBytes ?? 0);
        const latestTotal = (latest.jsMemoryBytes ?? 0) + (latest.gpuMemoryBytes ?? 0);
        return Math.max(0, latestTotal - firstTotal);
    }

    private formatBytes(value: number | undefined): string {
        if (value == null || !Number.isFinite(value)) {
            return "-";
        }
        if (value >= 1024 * 1024) {
            return `${(value / 1024 / 1024).toFixed(1)} MB`;
        }
        if (value >= 1024) {
            return `${(value / 1024).toFixed(1)} KB`;
        }
        return `${Math.round(value)} B`;
    }

    private formatCount(value: number): string {
        if (value >= 1000000) {
            return `${(value / 1000000).toFixed(2)}m`;
        }
        if (value >= 1000) {
            return `${(value / 1000).toFixed(1)}k`;
        }
        return String(Math.round(value));
    }

    private formatDuration(valueMs: number): string {
        const totalSeconds = Math.max(0, Math.floor(valueMs / 1000));
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        if (minutes <= 0) {
            return `${seconds}s`;
        }
        return `${minutes}m ${seconds}s`;
    }

    private trimFrameSamples(): void {
        const overflow = this._frameSamples.length - this._settings.maxFrameSamples;
        if (overflow > 0) {
            this._frameSamples.splice(0, overflow);
        }
    }

    private trimTrendSamples(): void {
        const overflow = this._trendSamples.length - this._settings.maxTrendSamples;
        if (overflow > 0) {
            this._trendSamples.splice(0, overflow);
        }
    }

    private trimLogs(): void {
        const overflow = this._logs.length - this._settings.maxLogEntries;
        if (overflow > 0) {
            this._logs.splice(0, overflow);
        }
    }

    private trimTimelineEvents(): void {
        const overflow = this._timelineEvents.length - this._settings.maxTimelineEvents;
        if (overflow > 0) {
            this._timelineEvents.splice(0, overflow);
        }
    }

    private trimResourceAttributions(): void {
        while (this._resourceAttributions.size > this._settings.maxResourceAttributions) {
            const firstKey = this._resourceAttributions.keys().next().value;
            if (firstKey == null) {
                return;
            }
            this._resourceAttributions.delete(firstKey);
        }
    }

    private cloneTimelineEvent(event: RuntimeProfilerTimelineEvent): RuntimeProfilerTimelineEvent {
        return {
            ...event,
            data: event.data ? { ...event.data } : undefined,
            tags: event.tags ? [...event.tags] : undefined
        };
    }

    private cloneResourceAttribution(attribution: RuntimeProfilerResourceAttribution): RuntimeProfilerResourceAttribution {
        return {
            ...attribution,
            data: attribution.data ? { ...attribution.data } : undefined,
            dependencies: attribution.dependencies ? [...attribution.dependencies] : undefined,
            tags: attribution.tags ? [...attribution.tags] : undefined
        };
    }

    private resolveTimestamp(value: number | undefined): number {
        if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
            return Date.now();
        }

        return value;
    }

    private resolveOptionalNonNegativeNumber(value: number | undefined): number | undefined {
        if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
            return undefined;
        }

        return value;
    }

    private sumOptionalNumbers(...values: readonly (number | undefined)[]): number | undefined {
        let total = 0;
        let hasValue = false;
        for (const value of values) {
            const normalized = this.resolveOptionalNonNegativeNumber(value);
            if (normalized == null) {
                continue;
            }
            total += normalized;
            hasValue = true;
        }

        return hasValue ? total : undefined;
    }

    private resolvePositiveInteger(value: number | undefined, fallback: number): number {
        if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
            return fallback;
        }

        return Math.max(1, Math.floor(value));
    }

    private resolvePositiveNumber(value: number | undefined, fallback: number): number {
        if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
            return fallback;
        }

        return value;
    }

    private resolveHealthThresholds(
        value: RuntimeProfilerHealthThresholdOptions | undefined,
        fallback: RuntimeProfilerHealthThresholds
    ): RuntimeProfilerHealthThresholds {
        return {
            errorAverageFps: this.resolvePositiveNumber(value?.errorAverageFps, fallback.errorAverageFps),
            errorGpuMemoryBytes: this.resolvePositiveNumber(value?.errorGpuMemoryBytes, fallback.errorGpuMemoryBytes),
            errorMemoryGrowthBytes: this.resolvePositiveNumber(value?.errorMemoryGrowthBytes, fallback.errorMemoryGrowthBytes),
            errorSlowFrameRatio: this.resolvePositiveNumber(value?.errorSlowFrameRatio, fallback.errorSlowFrameRatio),
            warnAverageFps: this.resolvePositiveNumber(value?.warnAverageFps, fallback.warnAverageFps),
            warnDrawCalls: this.resolvePositiveNumber(value?.warnDrawCalls, fallback.warnDrawCalls),
            warnGpuMemoryBytes: this.resolvePositiveNumber(value?.warnGpuMemoryBytes, fallback.warnGpuMemoryBytes),
            warnMemoryGrowthBytes: this.resolvePositiveNumber(value?.warnMemoryGrowthBytes, fallback.warnMemoryGrowthBytes),
            warnSlowFrameRatio: this.resolvePositiveNumber(value?.warnSlowFrameRatio, fallback.warnSlowFrameRatio),
            warnTriangles: this.resolvePositiveNumber(value?.warnTriangles, fallback.warnTriangles)
        };
    }

    private static createDefaultSettings(): RuntimeProfilerSettings {
        return {
            healthThresholds: RuntimeProfilerModule.createDefaultHealthThresholds(),
            maxFrameSamples: DEFAULT_MAX_FRAME_SAMPLES,
            maxLogEntries: DEFAULT_MAX_LOG_ENTRIES,
            maxResourceAttributions: DEFAULT_MAX_RESOURCE_ATTRIBUTIONS,
            maxTimelineEvents: DEFAULT_MAX_TIMELINE_EVENTS,
            maxTrendSamples: DEFAULT_MAX_TREND_SAMPLES,
            slowFrameThresholdMs: DEFAULT_SLOW_FRAME_THRESHOLD_MS
        };
    }

    private static createDefaultHealthThresholds(): RuntimeProfilerHealthThresholds {
        return {
            errorAverageFps: DEFAULT_ERROR_AVERAGE_FPS,
            errorGpuMemoryBytes: DEFAULT_ERROR_GPU_MEMORY_BYTES,
            errorMemoryGrowthBytes: DEFAULT_ERROR_MEMORY_GROWTH_BYTES,
            errorSlowFrameRatio: DEFAULT_ERROR_SLOW_FRAME_RATIO,
            warnAverageFps: DEFAULT_WARN_AVERAGE_FPS,
            warnDrawCalls: DEFAULT_WARN_DRAW_CALLS,
            warnGpuMemoryBytes: DEFAULT_WARN_GPU_MEMORY_BYTES,
            warnMemoryGrowthBytes: DEFAULT_WARN_MEMORY_GROWTH_BYTES,
            warnSlowFrameRatio: DEFAULT_WARN_SLOW_FRAME_RATIO,
            warnTriangles: DEFAULT_WARN_TRIANGLES
        };
    }
}
